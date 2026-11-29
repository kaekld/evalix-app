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
      .from('grupo')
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
      .order('creado_en', { ascending: false });

    if (institucion_id && institucion_id !== 'all') {
      query = query.eq('institucion_id', institucion_id);
    }
    if (search) {
      query = query.or(`nombre.ilike.%${search}%,codigo.ilike.%${search}%`);
    }

    const { data: grupos, error } = await query;

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    interface GrupoRow {
      id: string;
      nombre: string;
      codigo: string;
      categoria: string | null;
      descripcion: string | null;
      docente_id: string;
      docente: { usuario: { nombre_completo: string; correo: string }[] }[];
      institucion_id: string;
      institucion: { nombre: string }[] | null;
      activo: boolean;
      creado_en: string;
      estudiante: { count: number }[];
      evaluacion: { count: number }[];
    }

    const formatted = (grupos || []).map((g: GrupoRow) => {
      const docente = g.docente?.[0];
      return {
        id: g.id,
        nombre: g.nombre,
        codigo: g.codigo,
        categoria: g.categoria,
        descripcion: g.descripcion,
        docente: g.docente,
        institucion: g.institucion,
        activo: g.activo,
        creado_en: g.creado_en,
        estudiantes_count: g.estudiante?.[0]?.count ?? 0,
        evaluaciones_count: g.evaluacion?.[0]?.count ?? 0,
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
    const { nombre, codigo, categoria, descripcion, docente_id, institucion_id, activo } = body;

    if (!nombre?.trim()) {
      return NextResponse.json({ message: 'El nombre es obligatorio' }, { status: 400 });
    }
    if (!docente_id) {
      return NextResponse.json({ message: 'El docente es obligatorio' }, { status: 400 });
    }
    if (!institucion_id) {
      return NextResponse.json({ message: 'La institución es obligatoria' }, { status: 400 });
    }

    const { data: grupo, error } = await supabase
      .from('grupo')
      .insert({
        nombre: nombre.trim(),
        codigo: codigo?.trim() || null,
        categoria: categoria?.trim() || null,
        descripcion: descripcion?.trim() || null,
        docente_id,
        institucion_id: institucion_id || null,
        activo: activo ?? true,
      })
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
    }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}