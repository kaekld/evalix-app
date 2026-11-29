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

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; intentoId: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: evaluacionId, intentoId } = await params;
    const body = await req.json();
    const { motivo } = body;

    // Verificar que la evaluación pertenece al docente
    const { data: evaluacion, error: evalError } = await supabase
      .from('evaluacion')
      .select('id, docente_id')
      .eq('id', evaluacionId)
      .eq('docente_id', docenteId)
      .maybeSingle();

    if (evalError || !evaluacion) {
      return NextResponse.json({ message: 'Evaluación no encontrada' }, { status: 404 });
    }

    // Verificar intento existe
    const { data: intento, error: intentoError } = await supabase
      .from('examen_intento')
      .select('id, estado, evaluacion_id')
      .eq('id', intentoId)
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    if (intentoError || !intento) {
      return NextResponse.json({ message: 'Intento no encontrado' }, { status: 404 });
    }

    if (intento.estado === 'cancelado') {
      return NextResponse.json({ message: 'El intento ya está cancelado' }, { status: 400 });
    }

    // Cancelar: cambiar estado a cancelado, registrar quién y por qué
    const { data: updated, error: updateError } = await supabase
      .from('examen_intento')
      .update({
        estado: 'cancelado',
        cancelado_por: docenteId,
        cancelado_en: new Date().toISOString(),
        motivo_cancelacion: motivo?.trim() || null,
      })
      .eq('id', intentoId)
      .select('id, estado, cancelado_por, cancelado_en, motivo_cancelacion')
      .single();

    if (updateError) {
      return NextResponse.json({ message: updateError.message }, { status: 400 });
    }

    return NextResponse.json({ intento: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
