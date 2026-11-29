import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { nombre_completo, correo, rol, institucion_id, activo, password } = body;

    // Verificar que el usuario existe
    const { data: existing } = await supabase
      .from('usuario')
      .select('id, rol')
      .eq('id', id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ message: 'Usuario no encontrado' }, { status: 404 });
    }

    const updateData: Record<string, any> = {};
    if (nombre_completo) updateData.nombre_completo = nombre_completo.trim();
    if (correo) updateData.correo = correo.trim().toLowerCase();
    if (rol) {
      const validRoles = ['ADMINISTRADOR', 'DOCENTE', 'ALUMNO'];
      if (!validRoles.includes(rol)) {
        return NextResponse.json({ message: 'Rol inválido' }, { status: 400 });
      }
      updateData.rol = rol;
    }
    if (institucion_id !== undefined) updateData.institucion_id = institucion_id || null;
    if (activo !== undefined) updateData.activo = activo;
    if (password) {
      const bcrypt = await import('bcryptjs');
      updateData.password_hash = await bcrypt.hash(password, 12);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ message: 'No hay datos para actualizar' }, { status: 400 });
    }

    // Verificar correo duplicado si se cambia
    if (correo) {
      const { data: dup } = await supabase
        .from('usuario')
        .select('id')
        .eq('correo', correo.trim().toLowerCase())
        .neq('id', id)
        .maybeSingle();

      if (dup) {
        return NextResponse.json({ message: 'El correo ya está en uso' }, { status: 409 });
      }
    }

    const { data: usuario, error } = await supabase
      .from('usuario')
      .update(updateData)
      .eq('id', id)
      .select('id, nombre_completo, correo, rol, activo, institucion_id, creado_en')
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    // Si cambió el rol, sincronizar tablas de perfil
    if (rol && rol !== existing.rol) {
      // Eliminar de tabla anterior
      if (existing.rol === 'ADMINISTRADOR') await supabase.from('administrador').delete().eq('id', id);
      if (existing.rol === 'DOCENTE') await supabase.from('docente').delete().eq('id', id);
      if (existing.rol === 'ALUMNO') await supabase.from('alumno').delete().eq('id', id);

      // Insertar en nueva tabla
      if (rol === 'ADMINISTRADOR') await supabase.from('administrador').insert({ id });
      else if (rol === 'DOCENTE') await supabase.from('docente').insert({ id });
      else if (rol === 'ALUMNO') await supabase.from('alumno').insert({ id });
    }

    return NextResponse.json(usuario);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    // Verificar que existe
    const { data: existing } = await supabase
      .from('usuario')
      .select('id, rol')
      .eq('id', id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ message: 'Usuario no encontrado' }, { status: 404 });
    }

    // Eliminar de tabla de perfil según rol
    if (existing.rol === 'ADMINISTRADOR') await supabase.from('administrador').delete().eq('id', id);
    else if (existing.rol === 'DOCENTE') await supabase.from('docente').delete().eq('id', id);
    else if (existing.rol === 'ALUMNO') await supabase.from('alumno').delete().eq('id', id);

    // Eliminar usuario (cascade elimina dependencias por FK)
    const { error } = await supabase.from('usuario').delete().eq('id', id);

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}