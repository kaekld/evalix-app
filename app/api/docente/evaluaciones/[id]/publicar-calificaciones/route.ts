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
    .select('id')
    .eq('id', evaluacionId)
    .eq('docente_id', docenteId)
    .maybeSingle();

  return { evaluacion, error };
}

interface Pregunta {
  id: string;
  tipo: string;
}

interface RespuestaGuardada {
  respuesta?: string;
  correcta?: boolean;
  codigo_respuesta?: string | null;
}

interface Intento {
  id: string;
  respuestas: Record<string, RespuestaGuardada> | null;
}

interface CalificacionFila {
  intento_id: string;
  pregunta_id: string;
  pregunta_parte_id: null;
  docente_id: string;
  puntaje: number;
  max_puntaje: number;
  comentario: null;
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
    const { evaluacion, error } = await verifyEvaluacionOwnership(evaluacionId, docenteId);
    if (error || !evaluacion) {
      return NextResponse.json({ message: 'Evaluación no encontrada' }, { status: 404 });
    }

    const { data } = await supabase
      .from('evaluacion_calificacion')
      .select('id, evaluacion_id, publicada, publicada_en')
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    return NextResponse.json({ evaluacion_calificacion: data || { publicada: false } });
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

    const { id: evaluacionId } = await params;
    const { evaluacion, error } = await verifyEvaluacionOwnership(evaluacionId, docenteId);
    if (error || !evaluacion) {
      return NextResponse.json({ message: 'Evaluación no encontrada' }, { status: 404 });
    }

    const { data: preguntas } = await supabase
      .from('pregunta')
      .select('id, tipo')
      .eq('evaluacion_id', evaluacionId)
      .order('orden', { ascending: true });

    const { data: intentos } = await supabase
      .from('examen_intento')
      .select('id, respuestas')
      .eq('evaluacion_id', evaluacionId)
      .eq('estado', 'completado');

    const intentosTyped = (intentos || []) as Intento[];

    if (intentosTyped.length === 0) {
      return NextResponse.json(
        { message: 'No hay intentos completados para publicar calificaciones' },
        { status: 400 }
      );
    }

    const intentoIds = intentosTyped.map((i) => i.id);

    const { data: manuales } = await supabase
      .from('calificacion_manual')
      .select('intento_id, pregunta_id, estado')
      .in('intento_id', intentoIds);

    const manualMap = new Map<string, string>(
      (manuales || []).map((m) => [`${m.intento_id}:${m.pregunta_id}`, m.estado])
    );

    const filas: CalificacionFila[] = [];
    let pendientes = 0;

    // shortcut: una nota por pregunta (sin pregunta_parte); agregar partes cuando se usen.
    for (const intento of intentosTyped) {
      for (const pregunta of (preguntas || []) as Pregunta[]) {
        const manual = manualMap.get(`${intento.id}:${pregunta.id}`);
        const respuesta = intento.respuestas?.[pregunta.id];

        let estado: 'correcta' | 'incorrecta' | 'pendiente';
        if (manual === 'correcta' || manual === 'incorrecta') {
          estado = manual;
        } else if (manual === 'pendiente') {
          estado = 'pendiente';
        } else if (pregunta.tipo === 'cerrada') {
          estado = respuesta?.correcta ? 'correcta' : 'incorrecta';
        } else if (!respuesta || (!respuesta.respuesta?.trim() && !respuesta.codigo_respuesta?.trim())) {
          // Sin respuesta no hay nada que revisar: cuenta como incorrecta.
          estado = 'incorrecta';
        } else {
          estado = 'pendiente';
        }

        if (estado === 'pendiente') {
          pendientes++;
          continue;
        }

        filas.push({
          intento_id: intento.id,
          pregunta_id: pregunta.id,
          pregunta_parte_id: null,
          docente_id: docenteId,
          puntaje: estado === 'correcta' ? 1 : 0,
          max_puntaje: 1,
          comentario: null,
        });
      }
    }

    if (pendientes > 0) {
      return NextResponse.json(
        { message: `Hay ${pendientes} respuesta(s) sin revisar. Califícalas antes de publicar los resultados.` },
        { status: 400 }
      );
    }

    // Reemplaza las notas previas para que republicar refleje los últimos cambios.
    const { error: deleteError } = await supabase
      .from('calificacion')
      .delete()
      .in('intento_id', intentoIds);
    if (deleteError) {
      return NextResponse.json({ message: deleteError.message }, { status: 400 });
    }

    if (filas.length) {
      const { error: insertError } = await supabase.from('calificacion').insert(filas);
      if (insertError) {
        return NextResponse.json({ message: insertError.message }, { status: 400 });
      }
    }

    const { data: califPub, error: publishError } = await supabase
      .from('evaluacion_calificacion')
      .upsert(
        {
          evaluacion_id: evaluacionId,
          docente_id: docenteId,
          publicada: true,
          publicada_en: new Date().toISOString(),
        },
        { onConflict: 'evaluacion_id' }
      )
      .select('id, evaluacion_id, publicada, publicada_en')
      .single();

    if (publishError) {
      return NextResponse.json({ message: publishError.message }, { status: 400 });
    }

    return NextResponse.json({ evaluacion_calificacion: califPub });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
