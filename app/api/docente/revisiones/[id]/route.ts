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

function getEvaluacionDocenteId(evaluacion: unknown): string | null {
  if (!evaluacion) return null;
  const arr = Array.isArray(evaluacion) ? evaluacion : [evaluacion];
  const first = arr[0] as { docente_id?: string } | undefined;
  return first?.docente_id ?? null;
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { estado } = body;

    if (!['pendiente', 'en_revision', 'resuelta', 'rechazada'].includes(estado)) {
      return NextResponse.json({ message: 'Estado inválido' }, { status: 400 });
    }

    const { data: revision, error: revError } = await supabase
      .from('solicitud_revision')
      .select(`
        id,
        intento:intento_id (evaluacion:evaluacion_id (docente_id))
      `)
      .eq('id', id)
      .maybeSingle();

    if (revError || !revision) {
      return NextResponse.json({ message: 'Solicitud no encontrada' }, { status: 404 });
    }

    const intento = (revision as { intento?: unknown }).intento;
    const evaluacionDocenteId = getEvaluacionDocenteId((intento as { evaluacion?: unknown })?.evaluacion);
    if (!evaluacionDocenteId || evaluacionDocenteId !== docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 403 });
    }

    const updateData: Record<string, any> = { estado };
    if (estado === 'resuelta' || estado === 'rechazada') {
      updateData.resuelto_en = new Date().toISOString();
      updateData.resuelto_por = docenteId;
    }

    const { data: updated, error } = await supabase
      .from('solicitud_revision')
      .update(updateData)
      .eq('id', id)
      .select('id, estado, resuelto_en, resuelto_por')
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ solicitud: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
