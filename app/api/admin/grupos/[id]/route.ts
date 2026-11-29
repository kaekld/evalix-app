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
    const { nombre, codigo, categoria, descripcion, docente_id, institucion_id, activo } = body;

    if (!nombre?.trim()) {
      return NextResponse.json({ message: 'El nombre es obligatorio' }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {
      nombre: nombre.trim(),
    };
    if (codigo !== undefined) updateData.codigo = codigo?.trim() || null;
    if (categoria !== undefined) updateData.categoria = categoria?.trim() || null;
    if (descripcion !== undefined) updateData.descripcion = descripcion?.trim() || null;
    if (docente_id !== undefined) updateData.docente_id = docente_id;
    if (institucion_id !== undefined) updateData.institucion_id = institucion_id;
    if (activo !== undefined) updateData.activo = activo;

    const { data: grupo, error } = await supabase
      .from('grupo')
      .update(updateData)
      .eq('id', id)
      .select(`
        id,
        nombre,
        codigo,
        categoria,
        descripcion,
        docente_id,
        docente:docente_id(usuario(nombre_completo, correo)),
        institucion_id,
        institucion:institucion_id(nombre),
        activo,
        creado_en,
        estudiante:grupo_estudiante(count),
        evaluacion:evaluacion(count)
      `)
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({
      id: grupo.id,
      nombre: grupo.nombre,
      codigo: grupo.codigo,
      categoria: grupo.categoria,
      descripcion: grupo.descripcion,
      docente: grupo.docente,
      institucion: grupo.institucion,
      activo: grupo.activo,
      creado_en: grupo.creado_en,
      estudiantes_count: grupo.estudiante?.[0]?.count ?? 0,
      evaluaciones_count: grupo.evaluacion?.[0]?.count ?? 0,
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

    const { error } = await supabase.from('grupo').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}