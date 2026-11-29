import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const institucion_id = searchParams.get('institucion_id');
    const search = searchParams.get('search');

    let query = supabase
      .from('evaluacion')
      .select(`
        id,
        titulo,
        descripcion,
        fecha_inicio,
        fecha_fin,
        tiempo_examen,
        orden_aleatorio,
        grupo_id,
        grupo:grupo_id(nombre, docente_id, docente:docente_id(usuario(nombre_completo, correo)), institucion_id, institucion:institucion_id(nombre)),
        docente_id,
        docente:docente_id(usuario(nombre_completo, correo)),
        creado_en,
        pregunta:pregunta(count),
        intento:examen_intento(count)
      `)
      .order('creado_en', { ascending: false });

    if (institucion_id && institucion_id !== 'all') {
      query = query.eq('grupo.institucion_id', institucion_id);
    }
    if (search) {
      query = query.or(`titulo.ilike.%${search}%,descripcion.ilike.%${search}%`);
    }

    const { data: evaluaciones, error } = await query;

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    interface EvalRow {
      id: string;
      titulo: string;
      descripcion: string | null;
      fecha_inicio: string;
      fecha_fin: string;
      tiempo_examen: number;
      orden_aleatorio: boolean;
      grupo_id: string;
      grupo: {
        nombre: string;
        docente_id: string;
        docente: { usuario: { nombre_completo: string; correo: string }[] }[];
        institucion_id: string;
        institucion: { nombre: string }[] | null;
      }[] | null;
      docente_id: string;
      docente: { usuario: { nombre_completo: string; correo: string }[] }[] | null;
      creado_en: string;
      pregunta: { count: number }[];
      intento: { count: number }[];
    }

    const now = new Date().toISOString();
    const formatted = (evaluaciones || []).map((e: EvalRow) => {
      let estado: 'programada' | 'activa' | 'finalizada' = 'programada';
      if (e.fecha_inicio <= now && e.fecha_fin >= now) estado = 'activa';
      else if (e.fecha_fin < now) estado = 'finalizada';

      return {
        id: e.id,
        titulo: e.titulo,
        descripcion: e.descripcion,
        fecha_inicio: e.fecha_inicio,
        fecha_fin: e.fecha_fin,
        tiempo_examen: e.tiempo_examen,
        orden_aleatorio: e.orden_aleatorio,
        grupo: e.grupo,
        docente: e.docente,
        institucion: e.grupo?.[0]?.institucion ?? null,
        creado_en: e.creado_en,
        preguntas_count: e.pregunta?.[0]?.count ?? 0,
        intentos_count: e.intento?.[0]?.count ?? 0,
        estado,
      };
    });

    return NextResponse.json(formatted);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { titulo, descripcion, fecha_inicio, fecha_fin, tiempo_examen, orden_aleatorio, grupo_id, docente_id } = body;

    if (!titulo?.trim()) {
      return NextResponse.json({ message: 'El título es obligatorio' }, { status: 400 });
    }
    if (!fecha_inicio || !fecha_fin) {
      return NextResponse.json({ message: 'Fecha de inicio y fin son obligatorias' }, { status: 400 });
    }
    if (!tiempo_examen || tiempo_examen < 1) {
      return NextResponse.json({ message: 'Tiempo de examen debe ser mayor a 0' }, { status: 400 });
    }
    if (!grupo_id) {
      return NextResponse.json({ message: 'El grupo es obligatorio' }, { status: 400 });
    }
    if (!docente_id) {
      return NextResponse.json({ message: 'El docente es obligatorio' }, { status: 400 });
    }
    // Get institucion_id from the grupo
    const { data: grupoData, error: grupoError } = await supabase
      .from('grupo')
      .select('institucion_id')
      .eq('id', grupo_id)
      .single();
    if (grupoError || !grupoData?.institucion_id) {
      return NextResponse.json({ message: 'No se pudo determinar la institución del grupo' }, { status: 400 });
    }
    const institucion_id = grupoData.institucion_id;

    const { data: evaluacion, error } = await supabase
      .from('evaluacion')
      .insert({
        titulo: titulo.trim(),
        descripcion: descripcion?.trim() || null,
        fecha_inicio,
        fecha_fin,
        tiempo_examen,
        orden_aleatorio: orden_aleatorio ?? false,
        grupo_id,
        docente_id,
        institucion_id,
      })
      .select(`
        id,
        titulo,
        descripcion,
        fecha_inicio,
        fecha_fin,
        tiempo_examen,
        orden_aleatorio,
        grupo_id,
        grupo:grupo_id(nombre, docente_id, docente:docente_id(usuario(nombre_completo, correo)), institucion_id, institucion:institucion_id(nombre)),
        docente_id,
        docente:docente_id(usuario(nombre_completo, correo)),
        creado_en,
        pregunta:pregunta(count),
        intento:examen_intento(count)
      `)
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    const now = new Date().toISOString();
    let estado: 'programada' | 'activa' | 'finalizada' = 'programada';
    if (evaluacion.fecha_inicio <= now && evaluacion.fecha_fin >= now) estado = 'activa';
    else if (evaluacion.fecha_fin < now) estado = 'finalizada';

    return NextResponse.json({
      id: evaluacion.id,
      titulo: evaluacion.titulo,
      descripcion: evaluacion.descripcion,
      fecha_inicio: evaluacion.fecha_inicio,
      fecha_fin: evaluacion.fecha_fin,
      tiempo_examen: evaluacion.tiempo_examen,
      orden_aleatorio: evaluacion.orden_aleatorio,
      grupo: evaluacion.grupo,
      docente: evaluacion.docente,
      institucion: evaluacion.grupo?.[0]?.institucion ?? null,
      creado_en: evaluacion.creado_en,
      preguntas_count: evaluacion.pregunta?.[0]?.count ?? 0,
      intentos_count: evaluacion.intento?.[0]?.count ?? 0,
      estado,
    }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}