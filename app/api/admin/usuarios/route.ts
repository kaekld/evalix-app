import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const rol = searchParams.get('rol');
    const institucion_id = searchParams.get('institucion_id');
    const search = searchParams.get('search');

    // Build base query - use created_at as the timestamp column (creado_en doesn't exist in usuario table)
    let query = supabase
      .from('usuario')
      .select(`
        id,
        nombre_completo,
        correo,
        rol,
        activo,
        institucion_id,
        institucion:institucion_id(nombre),
        created_at,
        administrador:administrador(id),
        docente:docente(id),
        alumno:alumno(id)
      `)
      .order('created_at', { ascending: false });

    if (rol && rol !== 'all') {
      query = query.eq('rol', rol);
    }
    if (institucion_id && institucion_id !== 'all') {
      query = query.eq('institucion_id', institucion_id);
    }
    if (search) {
      query = query.or(`nombre_completo.ilike.%${search}%,correo.ilike.%${search}%`);
    }

    const { data: usuarios, error } = await query;

    if (error) {
      // Fallback: try without created_at if column doesn't exist
      if (error.message.includes('created_at') || error.message.includes('creado_en')) {
        return fetchUsuariosFallback(rol, institucion_id, search);
      }
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    interface UsuarioRow {
      id: string;
      nombre_completo: string;
      correo: string;
      rol: string;
      activo: boolean;
      institucion_id: string | null;
      institucion: { nombre: string }[] | null;
      created_at: string;
      administrador: { id: string }[];
      docente: { id: string }[];
      alumno: { id: string }[];
    }

    const formatted = (usuarios || []).map((u: UsuarioRow) => ({
      id: u.id,
      nombre_completo: u.nombre_completo,
      correo: u.correo,
      rol: u.rol,
      activo: u.activo,
      institucion_id: u.institucion_id,
      institucion_nombre: u.institucion?.[0]?.nombre ?? null,
      creado_en: u.created_at,
      tiene_perfil_admin: (u.administrador?.length ?? 0) > 0,
      tiene_perfil_docente: (u.docente?.length ?? 0) > 0,
      tiene_perfil_alumno: (u.alumno?.length ?? 0) > 0,
    }));

    return NextResponse.json(formatted);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

async function fetchUsuariosFallback(rol: string | null, institucion_id: string | null, search: string | null) {
  try {
    let query = supabase
      .from('usuario')
      .select(`
        id,
        nombre_completo,
        correo,
        rol,
        activo,
        institucion_id,
        institucion:institucion_id(nombre),
        administrador:administrador(id),
        docente:docente(id),
        alumno:alumno(id)
      `);

    if (rol && rol !== 'all') {
      query = query.eq('rol', rol);
    }
    if (institucion_id && institucion_id !== 'all') {
      query = query.eq('institucion_id', institucion_id);
    }
    if (search) {
      query = query.or(`nombre_completo.ilike.%${search}%,correo.ilike.%${search}%`);
    }

    const { data: usuarios, error } = await query;

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    interface UsuarioRow {
      id: string;
      nombre_completo: string;
      correo: string;
      rol: string;
      activo: boolean;
      institucion_id: string | null;
      institucion: { nombre: string }[] | null;
      administrador: { id: string }[];
      docente: { id: string }[];
      alumno: { id: string }[];
    }

    const formatted = (usuarios || []).map((u: UsuarioRow) => ({
      id: u.id,
      nombre_completo: u.nombre_completo,
      correo: u.correo,
      rol: u.rol,
      activo: u.activo,
      institucion_id: u.institucion_id,
      institucion_nombre: u.institucion?.[0]?.nombre ?? null,
      creado_en: new Date().toISOString(), // fallback
      tiene_perfil_admin: (u.administrador?.length ?? 0) > 0,
      tiene_perfil_docente: (u.docente?.length ?? 0) > 0,
      tiene_perfil_alumno: (u.alumno?.length ?? 0) > 0,
    }));

    return NextResponse.json(formatted);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { nombre_completo, correo, password, rol, institucion_id, activo = true } = body;

    if (!nombre_completo || !correo || !password || !rol) {
      return NextResponse.json({ message: 'Todos los campos son obligatorios' }, { status: 400 });
    }

    const validRoles = ['ADMINISTRADOR', 'DOCENTE', 'ALUMNO'];
    if (!validRoles.includes(rol)) {
      return NextResponse.json({ message: 'Rol inválido' }, { status: 400 });
    }

    const correoNormalizado = correo.trim().toLowerCase();

    // Verificar duplicado
    const { data: existing } = await supabase
      .from('usuario')
      .select('id')
      .eq('correo', correoNormalizado)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ message: 'El correo ya está registrado' }, { status: 409 });
    }

    // Hash password
    const bcrypt = await import('bcryptjs');
    const password_hash = await bcrypt.hash(password, 12);

    // Crear usuario
    const { data: usuario, error: userError } = await supabase
      .from('usuario')
      .insert({
        nombre_completo: nombre_completo.trim(),
        correo: correoNormalizado,
        password_hash,
        rol,
        institucion_id: institucion_id || null,
        activo,
      })
      .select('id, nombre_completo, correo, rol, activo, institucion_id, created_at')
      .single();

    if (userError) {
      return NextResponse.json({ message: userError.message }, { status: 400 });
    }

    // Crear perfil en tabla específica según rol
    if (rol === 'ADMINISTRADOR') {
      await supabase.from('administrador').insert({ id: usuario.id });
    } else if (rol === 'DOCENTE') {
      await supabase.from('docente').insert({ id: usuario.id });
    } else if (rol === 'ALUMNO') {
      await supabase.from('alumno').insert({ id: usuario.id });
    }

    return NextResponse.json({
      ...usuario,
      creado_en: usuario.created_at,
    }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}