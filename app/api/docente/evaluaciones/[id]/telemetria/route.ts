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
    const intentoId = url.searchParams.get('intento_id');
    const preguntaId = url.searchParams.get('pregunta_id');
    const tipo = url.searchParams.get('tipo');
    const severidad = url.searchParams.get('severidad');
    const desde = url.searchParams.get('desde');
    const hasta = url.searchParams.get('hasta');
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '100', 10), 500);
    const offset = (page - 1) * limit;

    if (!intentoId) {
      return NextResponse.json({ message: 'intento_id es requerido' }, { status: 400 });
    }

    // Verify the attempt belongs to this evaluation
    const { data: intento, error: intentoError } = await supabase
      .from('examen_intento')
      .select('id, alumno_id, estado, iniciado_en, finalizado_en, evaluacion_id, respuestas')
      .eq('id', intentoId)
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    if (intentoError || !intento) {
      return NextResponse.json({ message: 'Intento no encontrado' }, { status: 404 });
    }

    // Get alumno info
    const { data: alumno } = await supabase
      .from('alumno')
      .select('id, usuario!inner(nombre_completo, correo)')
      .eq('id', intento.alumno_id)
      .single();

    interface AlumnoWithUsuario {
      id: string;
      usuario: { nombre_completo: string | null; correo: string | null };
    }

    const alumnoTyped = alumno as AlumnoWithUsuario | null;

    // Get all questions (with options) for this evaluation
    interface OpcionRow {
      id: string;
      texto: string;
      es_correcta: boolean;
      orden: number;
    }
    interface PreguntaWithOpciones {
      id: string;
      tipo: 'cerrada' | 'abierta' | 'codigo';
      enunciado: string;
      orden: number;
      opcion?: OpcionRow[] | null;
    }

    const { data: todasPreguntas } = await supabase
      .from('pregunta')
      .select('id, tipo, enunciado, orden, opcion:opcion(id, texto, es_correcta, orden)')
      .eq('evaluacion_id', evaluacionId)
      .order('orden', { ascending: true });

    // Get manual grades for this attempt
    const { data: calificacionesManuales } = await supabase
      .from('calificacion_manual')
      .select('pregunta_id, estado')
      .eq('intento_id', intentoId);

    const manualGradesMap = new Map(
      (calificacionesManuales || []).map(c => [c.pregunta_id, c.estado])
    );

    // Build responses with resolved state (manual > auto)
    const respuestas = ((todasPreguntas as PreguntaWithOpciones[] | null) || []).map(pregunta => {
      const respuestaGuardada = intento.respuestas?.[pregunta.id];
      const manualEstado = manualGradesMap.get(pregunta.id);

      let estadoResuelto: 'correcta' | 'incorrecta' | 'pendiente' = 'pendiente';
      let fueModificada = false;

      if (manualEstado) {
        estadoResuelto = manualEstado;
        fueModificada = true;
      } else if (respuestaGuardada) {
        // Auto-grade for closed questions
        if (pregunta.tipo === 'cerrada') {
          estadoResuelto = respuestaGuardada.correcta ? 'correcta' : 'incorrecta';
        } else {
          estadoResuelto = 'pendiente';
        }
      }

      // En preguntas cerradas, el motor guarda el ID de opción en `respuesta`
      const opcionId =
        pregunta.tipo === 'cerrada'
          ? (respuestaGuardada?.opcion_seleccionada_id ?? (respuestaGuardada?.respuesta || null))
          : null;
      const opcionesOrdenadas = (pregunta.opcion || [])
        .slice()
        .sort((a, b) => a.orden - b.orden);
      const opcionSeleccionada = opcionId
        ? opcionesOrdenadas.find((o) => o.id === opcionId)
        : undefined;

      return {
        pregunta_id: pregunta.id,
        pregunta_orden: pregunta.orden,
        pregunta_enunciado: pregunta.enunciado,
        pregunta_tipo: pregunta.tipo,
        respuesta_alumno: respuestaGuardada?.respuesta ?? null,
        codigo_respuesta: respuestaGuardada?.codigo_respuesta ?? null,
        opcion_seleccionada_id: opcionId,
        opcion_seleccionada_texto: opcionSeleccionada?.texto ?? null,
        opciones:
          pregunta.tipo === 'cerrada'
            ? opcionesOrdenadas.map((o) => ({
                id: o.id,
                texto: o.texto,
                es_correcta: o.es_correcta,
              }))
            : [],
        estado: estadoResuelto,
        es_auto_calificada: pregunta.tipo === 'cerrada' && !manualEstado,
        fue_modificada: fueModificada,
        tiempo_segundos: respuestaGuardada?.tiempo_segundos ?? 0,
        respondida_en: respuestaGuardada?.respondida_en ?? null,
      };
    });

    // Build query for telemetría
    let query = supabase
      .from('examen_telemetria')
      .select('id, evento_type, severidad, pregunta_id, payload, creado_en', { count: 'exact' })
      .eq('intento_id', intentoId)
      .order('creado_en', { ascending: true });

    if (preguntaId) {
      query = query.eq('pregunta_id', preguntaId);
    }
    if (tipo) {
      query = query.eq('evento_type', tipo);
    }
    if (severidad) {
      query = query.eq('severidad', severidad);
    }
    if (desde) {
      query = query.gte('creado_en', desde);
    }
    if (hasta) {
      query = query.lte('creado_en', hasta);
    }

    // Get total count first
    const { count: totalCount, error: countError } = await query;
    if (countError) {
      console.error('Error counting telemetría:', countError);
    }

    // Get paginated events
    const { data: eventos, error: eventosError } = await query.range(offset, offset + limit - 1);

    if (eventosError) {
      return NextResponse.json({ message: eventosError.message }, { status: 400 });
    }

    // Get question info for ordering
    const preguntaIds = [...new Set(eventos?.map(e => e.pregunta_id) || [])];
    const { data: preguntas } = await supabase
      .from('pregunta')
      .select('id, orden, enunciado')
      .in('id', preguntaIds);

    const preguntaMap = new Map(preguntas?.map(p => [p.id, { orden: p.orden, enunciado: p.enunciado }]) || []);

    // Compute summary
    const eventosArray = eventos || [];
    const porTipo: Record<string, number> = {};
    const porSeveridad: Record<string, number> = { baja: 0, media: 0, alta: 0 };
    const preguntasConAlertas = new Set<string>();

    for (const e of eventosArray) {
      porTipo[e.evento_type] = (porTipo[e.evento_type] || 0) + 1;
      porSeveridad[e.severidad] = (porSeveridad[e.severidad] || 0) + 1;
      if (e.severidad === 'alta') {
        preguntasConAlertas.add(e.pregunta_id);
      }
    }

    // Format events with question info
    const eventosFormateados = eventosArray.map(e => {
      const pInfo = preguntaMap.get(e.pregunta_id);
      return {
        id: e.id,
        evento_type: e.evento_type,
        severidad: e.severidad,
        pregunta_id: e.pregunta_id,
        pregunta_orden: pInfo?.orden ?? null,
        pregunta_enunciado: pInfo?.enunciado ?? null,
        payload: e.payload,
        creado_en: e.creado_en,
      };
    });

    return NextResponse.json({
      intento: {
        id: intento.id,
        alumno_id: intento.alumno_id,
        alumno_nombre: alumnoTyped?.usuario?.nombre_completo || 'Desconocido',
        alumno_correo: alumnoTyped?.usuario?.correo || '',
        estado: intento.estado,
        iniciado_en: intento.iniciado_en,
        finalizado_en: intento.finalizado_en,
      },
      respuestas,
      resumen: {
        total_eventos: totalCount || eventosArray.length,
        por_tipo: porTipo,
        por_severidad: porSeveridad,
        preguntas_con_alertas: Array.from(preguntasConAlertas),
      },
      eventos: eventosFormateados,
      pagination: {
        page,
        limit,
        total: totalCount || eventosArray.length,
        total_pages: totalCount ? Math.ceil(totalCount / limit) : 1,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}