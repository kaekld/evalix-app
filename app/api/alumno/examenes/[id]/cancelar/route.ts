import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'evalix_secret_key_2026');

async function getAlumnoIdFromToken(req: Request): Promise<string | null> {
  const cookieHeader = req.headers.get('cookie') || '';
  const authCookie = cookieHeader
    .split('; ')
    .find((c) => c.startsWith('auth_token='));
  const token = authCookie ? authCookie.slice('auth_token='.length) : null;

  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    if (payload.rol !== 'ALUMNO') return null;
    return payload.sub as string;
  } catch {
    return null;
  }
}

// El alumno cancela su propio intento cuando el guardián del examen detecta
// una salida de pestaña/pantalla completa o una desconexión.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const alumnoId = await getAlumnoIdFromToken(req);
    if (!alumnoId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: evaluacionId } = await params;
    const body = await req.json().catch(() => ({}));
    const motivo = typeof body?.motivo === 'string' ? body.motivo.trim().slice(0, 500) : null;

    const { data: intento, error: intentoError } = await supabase
      .from('examen_intento')
      .select('id, estado')
      .eq('evaluacion_id', evaluacionId)
      .eq('alumno_id', alumnoId)
      .maybeSingle();

    if (intentoError || !intento) {
      return NextResponse.json({ message: 'Intento no encontrado' }, { status: 404 });
    }

    // Idempotente: si ya terminó o ya está cancelado, no se toca.
    if (intento.estado === 'completado' || intento.estado === 'cancelado') {
      return NextResponse.json({ ok: true, estado: intento.estado });
    }

    const { error: updateError } = await supabase
      .from('examen_intento')
      .update({
        estado: 'cancelado',
        cancelado_en: new Date().toISOString(),
        motivo_cancelacion: motivo || 'Cancelado automáticamente por el observador del examen.',
      })
      .eq('id', intento.id);

    if (updateError) {
      return NextResponse.json({ message: updateError.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, estado: 'cancelado' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
