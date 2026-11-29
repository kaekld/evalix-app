import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function GET() {
  try {
    // Estadísticas globales en paralelo
    const [
      { count: totalUsuarios },
      { count: totalAdmins },
      { count: totalDocentes },
      { count: totalAlumnos },
      { count: totalInstituciones },
      { count: totalGrupos },
      { count: totalEvaluaciones },
      { count: totalIntentos },
      { count: totalTelemetria },
      { count: alertasAltas },
    ] = await Promise.all([
      supabase.from('usuario').select('*', { count: 'exact', head: true }),
      supabase.from('usuario').select('*', { count: 'exact', head: true }).eq('rol', 'ADMINISTRADOR'),
      supabase.from('usuario').select('*', { count: 'exact', head: true }).eq('rol', 'DOCENTE'),
      supabase.from('usuario').select('*', { count: 'exact', head: true }).eq('rol', 'ALUMNO'),
      supabase.from('institucion').select('*', { count: 'exact', head: true }),
      supabase.from('grupo').select('*', { count: 'exact', head: true }),
      supabase.from('evaluacion').select('*', { count: 'exact', head: true }),
      supabase.from('examen_intento').select('*', { count: 'exact', head: true }),
      supabase.from('examen_telemetria').select('*', { count: 'exact', head: true }),
      supabase.from('examen_telemetria').select('*', { count: 'exact', head: true }).eq('severidad', 'alta'),
    ]);

    // Intentos por estado
    const { data: intentosPorEstado } = await supabase
      .from('examen_intento')
      .select('estado')
      .then(({ data }) => ({
        data: data?.reduce((acc, i) => {
          acc[i.estado] = (acc[i.estado] || 0) + 1;
          return acc;
        }, {} as Record<string, number>) || {},
      }));

    // Evaluaciones por estado (basado en fechas)
    const now = new Date().toISOString();
    const { data: evalsPorEstado } = await supabase
      .from('evaluacion')
      .select('fecha_inicio, fecha_fin')
      .then(({ data }) => {
        const counts = { programada: 0, activa: 0, finalizada: 0 };
        data?.forEach((e) => {
          if (e.fecha_inicio > now) counts.programada++;
          else if (e.fecha_fin < now) counts.finalizada++;
          else counts.activa++;
        });
        return { data: counts };
      });

    // Top 5 instituciones por usuarios
    const { data: topInstituciones } = await supabase
      .from('usuario')
      .select('institucion_id, institucion:institucion_id(nombre)')
      .then(({ data }) => {
        const counts: Record<string, { nombre: string; count: number }> = {};
        data?.forEach((u) => {
          const inst = u.institucion as { nombre: string }[] | null;
          const nombre = inst?.[0]?.nombre;
          if (nombre) {
            if (!counts[nombre]) counts[nombre] = { nombre, count: 0 };
            counts[nombre].count++;
          }
        });
        return { data: Object.values(counts).sort((a, b) => b.count - a.count).slice(0, 5) };
      });

    // Eventos de telemetría por tipo (últimos 7 días)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data: telemetriaPorTipo } = await supabase
      .from('examen_telemetria')
      .select('evento_type, severidad')
      .gte('creado_en', sevenDaysAgo)
      .then(({ data }) => {
        const porTipo: Record<string, number> = {};
        const porSeveridad: Record<string, number> = {};
        data?.forEach((e) => {
          porTipo[e.evento_type] = (porTipo[e.evento_type] || 0) + 1;
          porSeveridad[e.severidad] = (porSeveridad[e.severidad] || 0) + 1;
        });
        return { data: { porTipo, porSeveridad } };
      });

    return NextResponse.json({
      usuarios: {
        total: totalUsuarios || 0,
        administradores: totalAdmins || 0,
        docentes: totalDocentes || 0,
        alumnos: totalAlumnos || 0,
      },
      instituciones: totalInstituciones || 0,
      grupos: totalGrupos || 0,
      evaluaciones: totalEvaluaciones || 0,
      intentos: {
        total: totalIntentos || 0,
        porEstado: intentosPorEstado || {},
      },
      evaluacionesEstado: evalsPorEstado || { programada: 0, activa: 0, finalizada: 0 },
      telemetria: {
        totalEventos: totalTelemetria || 0,
        alertasAltas: alertasAltas || 0,
        porTipo: telemetriaPorTipo?.porTipo || {},
        porSeveridad: telemetriaPorTipo?.porSeveridad || {},
      },
      topInstituciones: topInstituciones || [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ message }, { status: 500 });
  }
}