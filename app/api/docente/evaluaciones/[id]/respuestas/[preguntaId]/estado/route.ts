import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'evalix_secret_key_2026');

async function getDocenteIdFromToken(req: Request): Promise<string | null> {
  const cookieHeader = req.headers.get('cookie') || '';
  const authCookie = cookieHeader
    .split('; ')
    .find((c) => c.startsWith('auth_token='));
  const token = authCookie ? authCookie.slice('auth_token='.length) : null;

  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    if (payload.rol !== 'DOCENTE') return null;
    return payload.sub as string;
  } catch {
    return null;
  }
}

async function verifyEvaluacionOwnership(evaluacionId: string, docenteId: string) {
  const { data: evaluacion, error } = await supabase
    .from('evaluacion')
    .select('id, grupo_id')
    .eq('id', evaluacionId)
    .eq('docente_id', docenteId)
    .maybeSingle();

  return { evaluacion, error };
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; preguntaId: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: evaluacionId, preguntaId } = await params;
    const { evaluacion, error: evalError } = await verifyEvaluacionOwnership(evaluacionId, docenteId);

    if (evalError || !evaluacion) {
      return NextResponse.json({ message: 'Evaluación no encontrada' }, { status: 404 });
    }

    const body = await req.json();
    const { intento_id, estado } = body;

    if (!intento_id || !estado) {
      return NextResponse.json({ message: 'intento_id y estado son requeridos' }, { status: 400 });
    }

    if (!['correcta', 'incorrecta', 'pendiente'].includes(estado)) {
      return NextResponse.json({ message: 'Estado inválido' }, { status: 400 });
    }

    // Verify the attempt belongs to this evaluation
    const { data: intento, error: intentoError } = await supabase
      .from('examen_intento')
      .select('id, alumno_id, evaluacion_id')
      .eq('id', intento_id)
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    if (intentoError || !intento) {
      return NextResponse.json({ message: 'Intento no encontrado' }, { status: 404 });
    }

    // Verify question belongs to this evaluation
    const { data: pregunta, error: preguntaError } = await supabase
      .from('pregunta')
      .select('id, evaluacion_id')
      .eq('id', preguntaId)
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    if (preguntaError || !pregunta) {
      return NextResponse.json({ message: 'Pregunta no encontrada' }, { status: 404 });
    }

    // Upsert manual grade
    const { data: calificacion, error: califError } = await supabase
      .from('calificacion_manual')
      .upsert({
        intento_id,
        pregunta_id: preguntaId,
        docente_id: docenteId,
        estado,
      }, {
        onConflict: 'intento_id,pregunta_id',
      })
      .select()
      .single();

    if (califError) {
      console.error('Error guardando calificación:', califError);
      return NextResponse.json({ message: 'Error al guardar calificación' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, calificacion });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}