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

async function verifyGrupoOwnership(grupoId: string, docenteId: string) {
  const { data: grupo, error } = await supabase
    .from('grupo')
    .select('id, docente_id, nombre, codigo, categoria, descripcion, activo, creado_en, actualizado_en, institucion_id')
    .eq('id', grupoId)
    .eq('docente_id', docenteId)
    .maybeSingle();

  return { grupo, error };
}

async function getGrupoWithDocente(grupoId: string) {
  const { data: grupo, error } = await supabase
    .from('grupo')
    .select('id, docente_id, nombre, codigo, categoria, descripcion, activo, creado_en, actualizado_en, institucion_id')
    .eq('id', grupoId)
    .maybeSingle();

  return { grupo, error };
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const { grupo, error } = await verifyGrupoOwnership(id, docenteId);
    if (error || !grupo) {
      return NextResponse.json({ message: 'Grupo no encontrado' }, { status: 404 });
    }

    const { count: estudiantesCount } = await supabase
      .from('grupo_estudiante')
      .select('*', { count: 'exact', head: true })
      .eq('grupo_id', id)
      .eq('activo', true);

    return NextResponse.json({
      ...grupo,
      estudiantes_count: estudiantesCount ?? 0,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const {
      // Grupo fields
      nombre,
      codigo,
      categoria,
      descripcion,
      activo,
      // Grupo configuracion fields
      permitir_revision,
      permitir_autoinscripcion,
      nivel_estricto,
    } = body;

    const { grupo, error } = await verifyGrupoOwnership(id, docenteId);
    if (error || !grupo) {
      return NextResponse.json({ message: 'Grupo no encontrado' }, { status: 404 });
    }

    // Fetch full grupo with docente_id for response
    const { grupo: grupoFull } = await getGrupoWithDocente(id);

    // Build grupo updates
    const grupoUpdates: Record<string, string | boolean | null> = {};
    if (nombre !== undefined) grupoUpdates.nombre = nombre.trim();
    if (codigo !== undefined) grupoUpdates.codigo = codigo.trim().toUpperCase();
    if (categoria !== undefined) grupoUpdates.categoria = categoria.trim();
    if (descripcion !== undefined) grupoUpdates.descripcion = descripcion?.trim() || null;
    if (activo !== undefined) grupoUpdates.activo = activo;

    // Validate codigo uniqueness if provided
    if (codigo !== undefined) {
      const { data: existing } = await supabase
        .from('grupo')
        .select('id')
        .eq('docente_id', docenteId)
        .eq('codigo', codigo.trim().toUpperCase())
        .neq('id', id)
        .maybeSingle();

      if (existing) {
        return NextResponse.json({ message: 'Ya existe un grupo con ese código' }, { status: 409 });
      }
    }

    // Update grupo if there are changes
    let grupoActualizado = grupoFull;
    if (Object.keys(grupoUpdates).length > 0) {
      const { data, error: updateError } = await supabase
        .from('grupo')
        .update(grupoUpdates)
        .eq('id', id)
        .select('id, docente_id, nombre, codigo, categoria, descripcion, activo, creado_en, actualizado_en, institucion_id')
        .single();

      if (updateError) {
        return NextResponse.json({ message: updateError.message }, { status: 400 });
      }
      grupoActualizado = data;
    }

    // Upsert grupo_configuracion
    const configUpdates: Record<string, boolean | string | null> = {};
    if (permitir_revision !== undefined) configUpdates.permitir_revision = permitir_revision;
    if (permitir_autoinscripcion !== undefined) configUpdates.permitir_autoinscripcion = permitir_autoinscripcion;
    if (nivel_estricto !== undefined) configUpdates.nivel_estricto = nivel_estricto;

    let configuracion = null;
    if (Object.keys(configUpdates).length > 0) {
      const { data, error: configError } = await supabase
        .from('grupo_configuracion')
        .upsert(
          { grupo_id: id, ...configUpdates },
          { onConflict: 'grupo_id' }
        )
        .select()
        .single();

      if (configError) {
        return NextResponse.json({ message: configError.message }, { status: 400 });
      }
      configuracion = data;
    } else {
      // Fetch existing config if not updated
      const { data } = await supabase
        .from('grupo_configuracion')
        .select('*')
        .eq('grupo_id', id)
        .maybeSingle();
      configuracion = data;
    }

    const { count: estudiantesCount } = await supabase
      .from('grupo_estudiante')
      .select('*', { count: 'exact', head: true })
      .eq('grupo_id', id)
      .eq('activo', true);

    return NextResponse.json({
      ...grupoActualizado,
      estudiantes_count: estudiantesCount ?? 0,
      configuracion,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}