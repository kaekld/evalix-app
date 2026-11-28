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

export async function GET(req: Request) {
  try {
    const alumnoId = await getAlumnoIdFromToken(req);
    if (!alumnoId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const url = new URL(req.url);
    const evaluacionId = url.searchParams.get('evaluacion_id');
    const intentoId = url.searchParams.get('intento_id');

    // If specific evaluation, check if grades are published
    if (evaluacionId) {
      const { data: pubStatus, error: pubError } = await supabase
        .from('evaluacion_calificacion')
        .select('publicada')
        .eq('evaluacion_id', evaluacionId)
        .maybeSingle();

      if (pubError) {
        return NextResponse.json({ message: pubError.message }, { status: 400 });
      }

      // If not published, return empty (student can't see grades yet)
      if (!pubStatus?.publicada) {
        return NextResponse.json({ 
          resumen: [], 
          detalle: null,
          publicada: false 
        });
      }
    }

    let query = supabase
      .from('vista_calificacion_intento')
      .select('*')
      .eq('alumno_id', alumnoId);

    if (evaluacionId) {
      query = query.eq('evaluacion_id', evaluacionId);
    }
    if (intentoId) {
      query = query.eq('intento_id', intentoId);
    }

    const { data: resumen, error } = await query.order('intento_id', { ascending: false });

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    // If specific intento, get detailed calificaciones
    let detalle = null;
    if (intentoId) {
      const { data: calificaciones, error: califError } = await supabase
        .from('calificacion')
        .select(`
          id,
          pregunta_id,
          pregunta_parte_id,
          puntaje,
          max_puntaje,
          comentario,
          creado_en,
          pregunta:pregunta_id (id, enunciado, tipo, orden),
          pregunta_parte:pregunta_parte_id (id, tipo, enunciado, orden)
        `)
        .eq('intento_id', intentoId)
        .order('creado_en', { ascending: true });

      if (!califError) {
        detalle = calificaciones || [];
      }
    }

    return NextResponse.json({ 
      resumen: resumen || [], 
      detalle,
      publicada: true 
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
