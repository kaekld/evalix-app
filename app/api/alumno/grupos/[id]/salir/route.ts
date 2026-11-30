import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { jwtVerify } from 'jose';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'evalix_secret_key_2026');

async function getAlumnoIdFromToken(req: Request): Promise<string | null> {
  const cookieHeader = req.headers.get('cookie') || '';
  const authCookie = cookieHeader
    .split('; ')
    .find((c) => c.startsWith('auth_token='));
  const token = authCookie ? authCookie.slice('auth_token='.length) : null;

  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    if (payload.rol !== 'ALUMNO') return null;
    return payload.sub as string;
  } catch {
    return null;
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const alumnoId = await getAlumnoIdFromToken(req);
    if (!alumnoId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id } = await params;

    // Verificar que el alumno esté inscrito en el grupo
    const { data: inscripcion, error: inscripcionError } = await supabase
      .from('grupo_estudiante')
      .select('id, activo')
      .eq('grupo_id', id)
      .eq('alumno_id', alumnoId)
      .maybeSingle();

    if (inscripcionError || !inscripcion) {
      return NextResponse.json({ message: 'No estás inscrito en este grupo' }, { status: 404 });
    }

    if (!inscripcion.activo) {
      return NextResponse.json({ message: 'Ya no estás activo en este grupo' }, { status: 400 });
    }

    // Soft delete: marcar como inactivo
    const { error: updateError } = await supabase
      .from('grupo_estudiante')
      .update({ activo: false })
      .eq('id', inscripcion.id);

    if (updateError) {
      return NextResponse.json({ message: updateError.message }, { status: 400 });
    }

    return NextResponse.json({ message: 'Has salido del grupo correctamente' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}