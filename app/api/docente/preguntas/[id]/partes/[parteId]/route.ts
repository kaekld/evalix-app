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

async function verifyPreguntaOwnership(preguntaId: string, docenteId: string) {
  const { data: pregunta, error } = await supabase
    .from('pregunta')
    .select(`
      id,
      evaluacion:evaluacion_id (id, docente_id)
    `)
    .eq('id', preguntaId)
    .maybeSingle();

  if (error || !pregunta) return { error: 'Pregunta no encontrada', status: 404 };

  const evaluacion = Array.isArray(pregunta.evaluacion) ? pregunta.evaluacion[0] : pregunta.evaluacion;
  if (!evaluacion || evaluacion.docente_id !== docenteId) {
    return { error: 'No autorizado', status: 403 };
  }

  return { pregunta, error: null, status: 200 };
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; parteId: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: preguntaId, parteId } = await params;
    const body = await req.json();
    const { tipo, orden, enunciado, requerido } = body;

    const { error: verifyError, status } = await verifyPreguntaOwnership(preguntaId, docenteId);
    if (verifyError) {
      return NextResponse.json({ message: verifyError }, { status });
    }

    // Verify parte belongs to this pregunta
    const { data: parteExistente, error: parteError } = await supabase
      .from('pregunta_parte')
      .select('id')
      .eq('id', parteId)
      .eq('pregunta_id', preguntaId)
      .maybeSingle();

    if (parteError || !parteExistente) {
      return NextResponse.json({ message: 'Parte no encontrada' }, { status: 404 });
    }

    const updateData: Record<string, any> = {};
    if (tipo !== undefined) updateData.tipo = tipo;
    if (orden !== undefined) updateData.orden = orden;
    if (enunciado !== undefined) updateData.enunciado = enunciado ?? null;
    if (requerido !== undefined) updateData.requerido = requerido;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ message: 'No hay datos para actualizar' }, { status: 400 });
    }

    const { data: parte, error } = await supabase
      .from('pregunta_parte')
      .update(updateData)
      .eq('id', parteId)
      .select('id, tipo, orden, enunciado, requerido')
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ parte });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; parteId: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: preguntaId, parteId } = await params;

    const { error: verifyError, status } = await verifyPreguntaOwnership(preguntaId, docenteId);
    if (verifyError) {
      return NextResponse.json({ message: verifyError }, { status });
    }

    // Verify parte belongs to this pregunta
    const { data: parteExistente, error: parteError } = await supabase
      .from('pregunta_parte')
      .select('id')
      .eq('id', parteId)
      .eq('pregunta_id', preguntaId)
      .maybeSingle();

    if (parteError || !parteExistente) {
      return NextResponse.json({ message: 'Parte no encontrada' }, { status: 404 });
    }

    const { error } = await supabase
      .from('pregunta_parte')
      .delete()
      .eq('id', parteId);

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}