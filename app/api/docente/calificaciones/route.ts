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

function getEvaluacionId(evaluacion: unknown): string | null {
  if (!evaluacion) return null;
  const arr = Array.isArray(evaluacion) ? evaluacion : [evaluacion];
  const first = arr[0] as { id?: string } | undefined;
  return first?.id ?? null;
}

export async function GET(req: Request) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const url = new URL(req.url);
    const intentoId = url.searchParams.get('intento_id');
    const preguntaId = url.searchParams.get('pregunta_id');

    if (!intentoId) {
      return NextResponse.json({ message: 'intento_id es requerido' }, { status: 400 });
    }

    const { data: intento, error: intentoError } = await supabase
      .from('examen_intento')
      .select(`
        id,
        evaluacion:evaluacion_id (id, docente_id)
      `)
      .eq('id', intentoId)
      .maybeSingle();

    if (intentoError || !intento) {
      return NextResponse.json({ message: 'Intento no encontrado' }, { status: 404 });
    }

    const evaluacionDocenteId = getEvaluacionDocenteId(intento.evaluacion);
    if (!evaluacionDocenteId || evaluacionDocenteId !== docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 403 });
    }

    let query = supabase
      .from('calificacion')
      .select(`
        id,
        pregunta_id,
        pregunta_parte_id,
        puntaje,
        max_puntaje,
        comentario,
        creado_en,
        actualizado_en,
        pregunta:pregunta_id (id, enunciado, tipo, orden),
        pregunta_parte:pregunta_parte_id (id, tipo, enunciado, orden)
      `)
      .eq('intento_id', intentoId)
      .order('creado_en', { ascending: true });

    if (preguntaId) {
      query = query.eq('pregunta_id', preguntaId);
    }

    const { data: calificaciones, error } = await query;

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ calificaciones: calificaciones || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const { intento_id, pregunta_id, pregunta_parte_id, puntaje, max_puntaje, comentario } = body;

    if (!intento_id || !pregunta_id || puntaje === undefined || max_puntaje === undefined) {
      return NextResponse.json({ message: 'intento_id, pregunta_id, puntaje y max_puntaje son requeridos' }, { status: 400 });
    }

    if (puntaje < 0 || max_puntaje <= 0 || puntaje > max_puntaje) {
      return NextResponse.json({ message: 'Puntaje inválido: 0 <= puntaje <= max_puntaje' }, { status: 400 });
    }

    const { data: intento, error: intentoError } = await supabase
      .from('examen_intento')
      .select(`
        id,
        evaluacion:evaluacion_id (id, docente_id)
      `)
      .eq('id', intento_id)
      .maybeSingle();

    if (intentoError || !intento) {
      return NextResponse.json({ message: 'Intento no encontrado' }, { status: 404 });
    }

    const evaluacionDocenteId = getEvaluacionDocenteId(intento.evaluacion);
    if (!evaluacionDocenteId || evaluacionDocenteId !== docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 403 });
    }

    const evaluacionId = getEvaluacionId(intento.evaluacion);

    const { data: pregunta, error: pregError } = await supabase
      .from('pregunta')
      .select('id')
      .eq('id', pregunta_id)
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    if (pregError || !pregunta) {
      return NextResponse.json({ message: 'Pregunta no encontrada en esta evaluación' }, { status: 404 });
    }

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

    const { data: calificacion, error } = await supabase
      .from('calificacion')
      .upsert({
        intento_id,
        pregunta_id,
        pregunta_parte_id: pregunta_parte_id ?? null,
        docente_id: docenteId,
        puntaje,
        max_puntaje,
        comentario: comentario?.trim() ?? null,
      }, {
        onConflict: 'intento_id,pregunta_id,pregunta_parte_id',
      })
      .select('id, pregunta_id, pregunta_parte_id, puntaje, max_puntaje, comentario, creado_en, actualizado_en')
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    await supabase
      .from('solicitud_revision')
      .update({ 
        estado: 'resuelta', 
        resuelto_en: new Date().toISOString(),
        resuelto_por: docenteId 
      })
      .eq('intento_id', intento_id)
      .eq('pregunta_id', pregunta_id)
      .eq('pregunta_parte_id', pregunta_parte_id ?? null)
      .in('estado', ['pendiente', 'en_revision']);

    return NextResponse.json({ calificacion });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const { id, puntaje, max_puntaje, comentario } = body;

    if (!id || puntaje === undefined || max_puntaje === undefined) {
      return NextResponse.json({ message: 'id, puntaje y max_puntaje son requeridos' }, { status: 400 });
    }

    if (puntaje < 0 || max_puntaje <= 0 || puntaje > max_puntaje) {
      return NextResponse.json({ message: 'Puntaje inválido: 0 <= puntaje <= max_puntaje' }, { status: 400 });
    }

    const { data: calif, error: califError } = await supabase
      .from('calificacion')
      .select(`
        id,
        intento:intento_id (evaluacion:evaluacion_id (docente_id))
      `)
      .eq('id', id)
      .maybeSingle();

    if (califError || !calif) {
      return NextResponse.json({ message: 'Calificación no encontrada' }, { status: 404 });
    }

    const intento = (calif as { intento?: unknown }).intento;
    const evaluacionDocenteId = getEvaluacionDocenteId((intento as { evaluacion?: unknown })?.evaluacion);
    if (!evaluacionDocenteId || evaluacionDocenteId !== docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 403 });
    }

    const { data: calificacion, error } = await supabase
      .from('calificacion')
      .update({
        puntaje,
        max_puntaje,
        comentario: comentario?.trim() ?? null,
      })
      .eq('id', id)
      .select('id, pregunta_id, pregunta_parte_id, puntaje, max_puntaje, comentario, creado_en, actualizado_en')
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ calificacion });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
