import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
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
    const body = await req.json();
    const { intento_id, pregunta_id, pregunta_parte_id, mensaje } = body;

    if (!intento_id || !pregunta_id || !mensaje?.trim()) {
      return NextResponse.json({ message: 'intento_id, pregunta_id y mensaje son requeridos' }, { status: 400 });
    }

    // Verify the attempt belongs to this alumno and evaluation
    const { data: intento, error: intentoError } = await supabase
      .from('examen_intento')
      .select('id, alumno_id, evaluacion_id, estado')
      .eq('id', intento_id)
      .eq('alumno_id', alumnoId)
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    if (intentoError || !intento) {
      return NextResponse.json({ message: 'Intento no encontrado' }, { status: 404 });
    }

    // Verify question belongs to this evaluation
    const { data: pregunta, error: pregError } = await supabase
      .from('pregunta')
      .select('id')
      .eq('id', pregunta_id)
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    if (pregError || !pregunta) {
      return NextResponse.json({ message: 'Pregunta no encontrada en esta evaluación' }, { status: 404 });
    }

    // If parte_id provided, verify it belongs to the question
    if (pregunta_parte_id) {
      const { data: parte, error: parteError } = await supabase
        .from('pregunta_parte')
        .select('id')
        .eq('id', pregunta_parte_id)
        .eq('pregunta_id', pregunta_id)
        .maybeSingle();

      if (parteError || !parte) {
        return NextResponse.json({ message: 'Parte de pregunta no encontrada' }, { status: 404 });
      }
    }

    // Check if there's already a pending request for this question/part
    const { data: existing } = await supabase
      .from('solicitud_revision')
      .select('id, estado')
      .eq('intento_id', intento_id)
      .eq('pregunta_id', pregunta_id)
      .eq('pregunta_parte_id', pregunta_parte_id ?? null)
      .in('estado', ['pendiente', 'en_revision'])
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ message: 'Ya existe una solicitud pendiente para esta pregunta/parte' }, { status: 409 });
    }

    const { data: solicitud, error } = await supabase
      .from('solicitud_revision')
      .insert({
        intento_id,
        pregunta_id,
        pregunta_parte_id: pregunta_parte_id ?? null,
        alumno_id: alumnoId,
        mensaje: mensaje.trim(),
      })
      .select('id, estado, creado_en')
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ solicitud });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const alumnoId = await getAlumnoIdFromToken(req);
    if (!alumnoId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: evaluacionId } = await params;
    const url = new URL(req.url);
    const intentoId = url.searchParams.get('intento_id');

    let query = supabase
      .from('solicitud_revision')
      .select(`
        id,
        pregunta_id,
        pregunta_parte_id,
        mensaje,
        estado,
        creado_en,
        resuelto_en,
        pregunta:pregunta_id (id, enunciado, tipo),
        pregunta_parte:pregunta_parte_id (id, tipo, enunciado)
      `)
      .eq('alumno_id', alumnoId);

    if (intentoId) {
      query = query.eq('intento_id', intentoId);
    } else {
      // Filter by evaluacion via intento
      const { data: intentos } = await supabase
        .from('examen_intento')
        .select('id')
        .eq('alumno_id', alumnoId)
        .eq('evaluacion_id', evaluacionId);
      const intentoIds = (intentos || []).map(i => i.id);
      if (intentoIds.length === 0) {
        return NextResponse.json({ solicitudes: [] });
      }
      query = query.in('intento_id', intentoIds);
    }

    const { data: solicitudes, error } = await query.order('creado_en', { ascending: false });

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ solicitudes: solicitudes || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
