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

export async function POST(req: Request) {
  try {
    const alumnoId = await getAlumnoIdFromToken(req);
    if (!alumnoId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const codigoRaw = typeof body.codigo === 'string' ? body.codigo.trim() : '';
    const codigoNormalizado = codigoRaw.toUpperCase();

    if (!codigoNormalizado) {
      return NextResponse.json(
        { message: 'El código del grupo es obligatorio' },
        { status: 400 }
      );
    }

    const { data: usuario, error: usuarioError } = await supabase
      .from('usuario')
      .select('id, institucion_id, activo')
      .eq('id', alumnoId)
      .maybeSingle();

    if (usuarioError || !usuario || !usuario.activo) {
      return NextResponse.json({ message: 'Cuenta de alumno no válida' }, { status: 401 });
    }

    const { data: alumno } = await supabase
      .from('alumno')
      .select('id')
      .eq('id', alumnoId)
      .maybeSingle();

    if (!alumno) {
      return NextResponse.json({ message: 'Perfil de alumno no encontrado' }, { status: 404 });
    }

    // Buscar grupo por código (insensible a mayúsculas, escapando comodines LIKE) dentro de la institución
    const codigoEscapado = codigoNormalizado.replace(/[\\%_]/g, '\\$&');
    let gruposQuery = supabase
      .from('grupo')
      .select('id, nombre, codigo, categoria, activo, institucion_id')
      .ilike('codigo', codigoEscapado);

    if (usuario.institucion_id) {
      gruposQuery = gruposQuery.eq('institucion_id', usuario.institucion_id);
    }

    const { data: gruposCoincidentes, error: grupoError } = await gruposQuery;

    if (grupoError) {
      return NextResponse.json({ message: grupoError.message }, { status: 400 });
    }

    const activos = (gruposCoincidentes || []).filter(
      (g) => g.activo && g.codigo.trim().toUpperCase() === codigoNormalizado
    );

    if (activos.length === 0) {
      return NextResponse.json(
        { message: 'No se encontró ningún grupo activo con ese código en tu institución' },
        { status: 404 }
      );
    }

    // Consultar configuración de autoinscripción de los grupos coincidentes
    const { data: configs } = await supabase
      .from('grupo_configuracion')
      .select('grupo_id, permitir_autoinscripcion')
      .in('grupo_id', activos.map((g) => g.id));

    const configMap = new Map(
      (configs || []).map((c: { grupo_id: string; permitir_autoinscripcion: boolean | null }) => [
        c.grupo_id,
        Boolean(c.permitir_autoinscripcion),
      ])
    );

    const grupoHabilitado = activos.find((g) => configMap.get(g.id) === true);

    if (!grupoHabilitado) {
      return NextResponse.json(
        { message: 'Este grupo no tiene habilitada la autoinscripción' },
        { status: 403 }
      );
    }

    // Verificar si el alumno ya tiene registro en grupo_estudiante
    const { data: inscripcionExistente } = await supabase
      .from('grupo_estudiante')
      .select('id, activo')
      .eq('grupo_id', grupoHabilitado.id)
      .eq('alumno_id', alumnoId)
      .maybeSingle();

    if (inscripcionExistente?.activo) {
      return NextResponse.json(
        { message: 'Ya estás inscrito en este grupo' },
        { status: 409 }
      );
    }

    if (inscripcionExistente) {
      const { error: reactivateError } = await supabase
        .from('grupo_estudiante')
        .update({ activo: true, inscrito_en: new Date().toISOString() })
        .eq('id', inscripcionExistente.id);

      if (reactivateError) {
        return NextResponse.json({ message: reactivateError.message }, { status: 400 });
      }
    } else {
      const { error: insertError } = await supabase
        .from('grupo_estudiante')
        .insert({
          grupo_id: grupoHabilitado.id,
          alumno_id: alumnoId,
          activo: true,
        });

      if (insertError) {
        return NextResponse.json({ message: insertError.message }, { status: 400 });
      }
    }

    return NextResponse.json(
      {
        message: 'Te has unido al grupo correctamente',
        grupo: {
          id: grupoHabilitado.id,
          nombre: grupoHabilitado.nombre,
          codigo: grupoHabilitado.codigo,
          categoria: grupoHabilitado.categoria,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
