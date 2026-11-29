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

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: evaluacionId } = await params;
    const { evaluacion, error: evalError } = await verifyEvaluacionOwnership(evaluacionId, docenteId);

    if (evalError || !evaluacion) {
      return NextResponse.json({ message: 'Evaluación no encontrada' }, { status: 404 });
    }

    // Fetch all attempts for this evaluation
    const { data: intentos, error: intentosError } = await supabase
      .from('examen_intento')
      .select(`
        id,
        alumno_id,
        estado,
        pregunta_actual_idx,
        respuestas,
        iniciado_en,
        finalizado_en,
        tiempo_total_segundos,
        evaluacion_id,
        motivo_cancelacion
      `)
      .eq('evaluacion_id', evaluacionId)
      .order('iniciado_en', { ascending: false });

    if (intentosError) {
      return NextResponse.json({ message: intentosError.message }, { status: 400 });
    }

    // Get alumno info for all attempts
    const alumnoIds = [...new Set(intentos?.map(i => i.alumno_id) || [])];
    const { data: alumnos } = await supabase
      .from('alumno')
      .select('id, usuario!inner(nombre_completo, correo)')
      .in('id', alumnoIds);

    const alumnoMap = new Map(
      (alumnos || []).map((a: any) => [
        a.id,
        {
          nombre_completo: a.usuario?.nombre_completo || 'Desconocido',
          correo: a.usuario?.correo || '',
        },
      ])
    );

    const formattedIntentos = (intentos || []).map((intento) => {
      const alumnoInfo = alumnoMap.get(intento.alumno_id) || { nombre_completo: 'Desconocido', correo: '' };
      return {
        ...intento,
        alumno_nombre: alumnoInfo.nombre_completo,
        alumno_correo: alumnoInfo.correo,
      };
    });

    return NextResponse.json({ intentos: formattedIntentos });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}