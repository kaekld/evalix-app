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

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: evaluacionId } = await params;

    // Verificar que la evaluación pertenece al docente
    const { data: evaluacion, error: evalError } = await supabase
      .from('evaluacion')
      .select('id, docente_id')
      .eq('id', evaluacionId)
      .eq('docente_id', docenteId)
      .maybeSingle();

    if (evalError || !evaluacion) {
      return NextResponse.json({ message: 'Evaluación no encontrada' }, { status: 404 });
    }

    // Verificar que hay intentos completados
    const { data: intentos, error: intentosError } = await supabase
      .from('examen_intento')
      .select('id')
      .eq('evaluacion_id', evaluacionId)
      .eq('estado', 'completado');

    if (intentosError) {
      return NextResponse.json({ message: 'Error al verificar intentos' }, { status: 400 });
    }

    if (!intentos || intentos.length === 0) {
      return NextResponse.json(
        { message: 'No hay intentos completados para publicar calificaciones' },
        { status: 400 }
      );
    }

    // Upsert en evaluacion_calificacion
    const { data: califPub, error: pubError } = await supabase
      .from('evaluacion_calificacion')
      .upsert({
        evaluacion_id: evaluacionId,
        docente_id: docenteId,
        publicada: true,
        publicada_en: new Date().toISOString(),
      }, {
        onConflict: 'evaluacion_id',
      })
      .select('id, evaluacion_id, publicada, publicada_en')
      .single();

    if (pubError) {
      return NextResponse.json({ message: pubError.message }, { status: 400 });
    }

    return NextResponse.json({ evaluacion_calificacion: califPub });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const docenteId = await getDocenteIdFromToken(req);
    if (!docenteId) {
      return NextResponse.json({ message: 'No autorizado' }, { status: 401 });
    }

    const { id: evaluacionId } = await params;

    const { data: califPub, error } = await supabase
      .from('evaluacion_calificacion')
      .select('id, evaluacion_id, publicada, publicada_en')
      .eq('evaluacion_id', evaluacionId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ evaluacion_calificacion: califPub || { publicada: false } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}
