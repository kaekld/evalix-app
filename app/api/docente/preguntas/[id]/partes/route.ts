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

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: preguntaId } = await params;

    const { data: pregunta, error: pregError } = await supabase
      .from('pregunta')
      .select(`
        id,
        evaluacion:evaluacion_id (id, docente_id)
      `)
      .eq('id', preguntaId)
      .single();

    if (pregError || !pregunta) {
      return NextResponse.json({ message: 'Pregunta no encontrada' }, { status: 404 });
    }

    const evaluacion = Array.isArray(pregunta.evaluacion) ? pregunta.evaluacion[0] : pregunta.evaluacion;
    if (!evaluacion || evaluacion.docente_id !== docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 403 });
    }

    const { data: partes, error } = await supabase
      .from('pregunta_parte')
      .select('id, tipo, orden, enunciado, requerido')
      .eq('pregunta_id', preguntaId)
      .order('orden', { ascending: true });

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ partes: partes || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: preguntaId } = await params;
    const body = await req.json();
    const { tipo, orden, enunciado, requerido } = body;

    const { data: pregunta, error: pregError } = await supabase
      .from('pregunta')
      .select(`
        id,
        evaluacion:evaluacion_id (id, docente_id)
      `)
      .eq('id', preguntaId)
      .single();

    if (pregError || !pregunta) {
      return NextResponse.json({ message: 'Pregunta no encontrada' }, { status: 404 });
    }

    const evaluacion = Array.isArray(pregunta.evaluacion) ? pregunta.evaluacion[0] : pregunta.evaluacion;
    if (!evaluacion || evaluacion.docente_id !== docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 403 });
    }

    const { data: parte, error } = await supabase
      .from('pregunta_parte')
      .insert({
        pregunta_id: preguntaId,
        tipo,
        orden: orden ?? 0,
        enunciado: enunciado ?? null,
        requerido: requerido ?? true,
      })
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
