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

interface PreguntaWithEvaluacion {
  id: string;
  evaluacion_id: string;
  evaluacion: { id: string; docente_id: string }[];
  tipo?: string;
  editor_editable?: boolean;
}

async function verifyPreguntaOwnership(preguntaId: string, evaluacionId: string, docenteId: string) {
  const { data: pregunta, error } = await supabase
    .from('pregunta')
    .select(`
      id,
      evaluacion_id,
      tipo,
      editor_editable,
      evaluacion:evaluacion_id!inner (id, docente_id)
    `)
    .eq('id', preguntaId)
    .eq('evaluacion_id', evaluacionId)
    .eq('evaluacion.docente_id', docenteId)
    .maybeSingle();

  return { pregunta: pregunta as PreguntaWithEvaluacion | null, error };
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string; qid: string }> }) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id, qid } = await params;
    const { pregunta, error } = await verifyPreguntaOwnership(qid, id, docenteId);
    if (error || !pregunta) {
      return NextResponse.json({ message: 'Pregunta no encontrada' }, { status: 404 });
    }

    const body = await req.json();
    const { tipo, enunciado, imagen_url, tiempo_segundos, orden, opciones, codigo_inicial, editor_editable } = body;

    interface OpcionInput {
      id?: string;
      texto: string;
      es_correcta?: boolean;
      orden?: number;
    }

    // If tipo is being changed to cerrada, validate options
    const finalTipo = tipo || pregunta.tipo;
    if (finalTipo === 'cerrada' && opciones && Array.isArray(opciones)) {
      const correctCount = (opciones as OpcionInput[]).filter((o) => o.es_correcta).length;
      if (correctCount !== 1) {
        return NextResponse.json({ message: 'Debe haber exactamente una respuesta correcta' }, { status: 400 });
      }
    }

    const updates: Record<string, string | number | boolean | null> = {};
    if (tipo !== undefined) updates.tipo = tipo;
    if (enunciado !== undefined) updates.enunciado = enunciado.trim();
    if (imagen_url !== undefined) updates.imagen_url = imagen_url?.trim() || null;
    if (tiempo_segundos !== undefined) updates.tiempo_segundos = tiempo_segundos;
    if (orden !== undefined) updates.orden = orden;
    if (codigo_inicial !== undefined) updates.codigo_inicial = codigo_inicial ? codigo_inicial.trim() : null;
    if (editor_editable !== undefined) updates.editor_editable = editor_editable;

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await supabase
        .from('pregunta')
        .update(updates)
        .eq('id', qid);

      if (updateError) {
        return NextResponse.json({ message: updateError.message }, { status: 400 });
      }
    }

    // Update options if provided, preserving existing IDs so student answers stay valid
    if (opciones && Array.isArray(opciones)) {
      const { data: existentes, error: existentesError } = await supabase
        .from('opcion')
        .select('id')
        .eq('pregunta_id', qid);

      if (existentesError) {
        return NextResponse.json({ message: existentesError.message }, { status: 400 });
      }

      const existentesIds = new Set((existentes || []).map((o: { id: string }) => o.id));

      const aActualizar: { id: string; texto: string; es_correcta: boolean; orden: number }[] = [];
      const aInsertar: { pregunta_id: string; texto: string; es_correcta: boolean; orden: number }[] = [];

      (opciones as OpcionInput[]).forEach((o, index) => {
        const texto = o.texto.trim();
        const es_correcta = o.es_correcta || false;
        const orden = o.orden ?? index;

        if (o.id && existentesIds.has(o.id)) {
          aActualizar.push({ id: o.id, texto, es_correcta, orden });
        } else {
          aInsertar.push({ pregunta_id: qid, texto, es_correcta, orden });
        }
      });

      for (const op of aActualizar) {
        const { error: updateOptError } = await supabase
          .from('opcion')
          .update({ texto: op.texto, es_correcta: op.es_correcta, orden: op.orden })
          .eq('id', op.id)
          .eq('pregunta_id', qid);

        if (updateOptError) {
          return NextResponse.json({ message: updateOptError.message }, { status: 400 });
        }
      }

      if (aInsertar.length > 0) {
        const { error: insertOptError } = await supabase
          .from('opcion')
          .insert(aInsertar);

        if (insertOptError) {
          return NextResponse.json({ message: insertOptError.message }, { status: 400 });
        }
      }

      const idsConservar = new Set(aActualizar.map((o) => o.id));
      const idsEliminar = [...existentesIds].filter((id) => !idsConservar.has(id));

      if (idsEliminar.length > 0) {
        const { error: deleteOptError } = await supabase
          .from('opcion')
          .delete()
          .eq('pregunta_id', qid)
          .in('id', idsEliminar);

        if (deleteOptError) {
          return NextResponse.json({ message: deleteOptError.message }, { status: 400 });
        }
      }
    }

    // Fetch updated question with options
    const { data: preguntaActualizada, error: fetchError } = await supabase
      .from('pregunta')
      .select(`
        id,
        evaluacion_id,
        tipo,
        enunciado,
        imagen_url,
        tiempo_segundos,
        orden,
        codigo_inicial,
        editor_editable,
        opciones:opcion (
          id,
          texto,
          es_correcta,
          orden
        )
      `)
      .eq('id', qid)
      .single();

    if (fetchError) {
      return NextResponse.json({ message: fetchError.message }, { status: 400 });
    }

    return NextResponse.json(preguntaActualizada);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string; qid: string }> }) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id, qid } = await params;
    const { pregunta, error } = await verifyPreguntaOwnership(qid, id, docenteId);
    if (error || !pregunta) {
      return NextResponse.json({ message: 'Pregunta no encontrada' }, { status: 404 });
    }

    const { error: deleteError } = await supabase.from('pregunta').delete().eq('id', qid);

    if (deleteError) {
      return NextResponse.json({ message: deleteError.message }, { status: 400 });
    }

    return NextResponse.json({ message: 'Pregunta eliminada correctamente' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}