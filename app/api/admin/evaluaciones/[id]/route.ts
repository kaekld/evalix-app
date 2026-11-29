import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const {
      titulo,
      descripcion,
      fecha_inicio,
      fecha_fin,
      tiempo_examen,
      orden_aleatorio,
      grupo_id,
      docente_id,
    } = body;

    if (!titulo?.trim()) {
      return NextResponse.json({ message: 'El título es obligatorio' }, { status: 400 });
    }
    if (fecha_inicio !== undefined && fecha_fin !== undefined && fecha_inicio >= fecha_fin) {
      return NextResponse.json({ message: 'La fecha de fin debe ser posterior a la de inicio' }, { status: 400 });
    }
    if (tiempo_examen !== undefined && tiempo_examen < 1) {
      return NextResponse.json({ message: 'Tiempo de examen debe ser mayor a 0' }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {
      titulo: titulo.trim(),
    };
    if (fecha_inicio !== undefined) updateData.fecha_inicio = fecha_inicio;
    if (fecha_fin !== undefined) updateData.fecha_fin = fecha_fin;
    if (tiempo_examen !== undefined) updateData.tiempo_examen = tiempo_examen;
    if (grupo_id !== undefined) updateData.grupo_id = grupo_id;
    if (descripcion !== undefined) updateData.descripcion = descripcion?.trim() || null;
    if (orden_aleatorio !== undefined) updateData.orden_aleatorio = orden_aleatorio;
    if (docente_id !== undefined) updateData.docente_id = docente_id;

    const { data: evaluacion, error } = await supabase
      .from('evaluacion')
      .update(updateData)
      .eq('id', id)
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
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const { error } = await supabase.from('evaluacion').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}