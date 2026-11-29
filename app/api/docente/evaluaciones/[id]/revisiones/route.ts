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

    const url = new URL(req.url);
    const estado = url.searchParams.get('estado'); // pendiente, en_revision, resuelta, rechazada
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '20', 10), 100);
    const offset = (page - 1) * limit;

    // Get all attempts for this evaluation with their responses
    const { data: intentos } = await supabase
      .from('examen_intento')
      .select('id, alumno_id, estado, respuestas')
      .eq('evaluacion_id', evaluacionId);

    if (!intentos || intentos.length === 0) {
      return NextResponse.json({ revisiones: [], pagination: { page, limit, total: 0, total_pages: 0 } });
    }

    const intentoIds = intentos.map(i => i.id);
    const intentoRespuestasMap = new Map(intentos.map(i => [i.id, i.respuestas || {}]));

    let query = supabase
      .from('solicitud_revision')
      .select(`
        id,
        intento_id,
        pregunta_id,
        pregunta_parte_id,
        mensaje,
        estado,
        creado_en,
        resuelto_en,
        alumno:alumno_id (id, usuario!inner(nombre_completo, correo)),
        pregunta:pregunta_id (id, enunciado, tipo, orden, codigo_inicial, editor_editable),
        pregunta_parte:pregunta_parte_id (id, tipo, enunciado, orden)
      `, { count: 'exact' })
      .in('intento_id', intentoIds)
      .order('creado_en', { ascending: false });

    if (estado) {
      query = query.eq('estado', estado);
    }

    const { data: revisiones, error, count } = await query.range(offset, offset + limit - 1);

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    // Enhance revisiones with student response and code
    const revisionesConRespuesta = (revisiones || []).map((rev: any) => {
      const intentoRespuestas = intentoRespuestasMap.get(rev.intento_id) || {};
      const respuestaGuardada = intentoRespuestas[rev.pregunta_id];
      let codigoRespuesta = null;
      let respuestaTexto = null;

      if (rev.pregunta_parte_id && respuestaGuardada?.partes) {
        // Multi-parte legacy
        const parteRespuesta = respuestaGuardada.partes[rev.pregunta_parte_id];
        respuestaTexto = parteRespuesta?.respuesta || null;
      } else if (respuestaGuardada) {
        // Pregunta simple
        respuestaTexto = respuestaGuardada?.respuesta || null;
        codigoRespuesta = respuestaGuardada?.codigo_respuesta || null;
      }

      return {
        ...rev,
        respuesta_alumno: respuestaTexto,
        codigo_respuesta: codigoRespuesta,
      };
    });

    return NextResponse.json({
      revisiones: revisionesConRespuesta,
      pagination: {
        page,
        limit,
        total: count || 0,
        total_pages: count ? Math.ceil(count / limit) : 0,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
