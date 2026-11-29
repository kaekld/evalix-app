"use client";

import { useEffect, useState } from "react";
import { Users, Building2, UserCheck, GraduationCap, FolderOpen, FileText, AlertTriangle, TrendingUp, Clock, Shield } from "lucide-react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui";
import { Badge } from "@/components/ui";
import { Card } from "@/components/ui";

interface StatsData {
  usuarios: {
    total: number;
    administradores: number;
    docentes: number;
    alumnos: number;
  };
  instituciones: number;
  grupos: number;
  evaluaciones: number;
  intentos: {
    total: number;
    porEstado: Record<string, number>;
  };
  evaluacionesEstado: {
    programada: number;
    activa: number;
    finalizada: number;
  };
  telemetria: {
    totalEventos: number;
    alertasAltas: number;
    porTipo: Record<string, number>;
    porSeveridad: Record<string, number>;
  };
  topInstituciones: { nombre: string; count: number }[];
}

const TIPO_LABELS: Record<string, string> = {
  paste: "Pegado",
  focus_lost: "Pérdida de foco",
  tab_switch: "Cambio de pestaña",
  typing_anomaly: "Anomalía de escritura",
  fullscreen_exit: "Salida pantalla completa",
  connection_lost: "Pérdida conexión",
  copy_attempt: "Intento copiar",
  right_click: "Clic derecho",
  devtools_open: "DevTools abiertos",
  screenshot_attempt: "Intento captura",
  network_error: "Error de red",
};

const SEVERIDAD_COLORS: Record<string, string> = {
  alta: "bg-red-100 text-red-700",
  media: "bg-amber-100 text-amber-700",
  baja: "bg-gray-100 text-gray-700",
};

export default function StatsDashboard() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchStats() {
      setLoading(true);
      try {
        const res = await fetch("/api/admin/stats");
        if (!res.ok) throw new Error("Error al cargar estadísticas");
        const data = await res.json();
        // Ensure nested objects have defaults
        setStats({
          ...data,
          usuarios: data.usuarios || { total: 0, administradores: 0, docentes: 0, alumnos: 0 },
          intentos: data.intentos || { total: 0, porEstado: {} },
          evaluacionesEstado: data.evaluacionesEstado || { programada: 0, activa: 0, finalizada: 0 },
          telemetria: data.telemetria || { totalEventos: 0, alertasAltas: 0, porTipo: {}, porSeveridad: {} },
          topInstituciones: data.topInstituciones || [],
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error al cargar");
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="animate-pulse h-24 bg-[#dedee8] rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="animate-pulse h-64 bg-[#dedee8] rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700 text-center">
        {error}
      </div>
    );
  }

  if (!stats) return null;

  const statCards = [
    { label: "Total Usuarios", value: stats.usuarios.total, icon: Users, color: "bg-blue-50 text-blue-600", iconColor: "text-blue-600" },
    { label: "Administradores", value: stats.usuarios.administradores, icon: Shield, color: "bg-purple-50 text-purple-600", iconColor: "text-purple-600" },
    { label: "Docentes", value: stats.usuarios.docentes, icon: GraduationCap, color: "bg-green-50 text-green-600", iconColor: "text-green-600" },
    { label: "Alumnos", value: stats.usuarios.alumnos, icon: UserCheck, color: "bg-orange-50 text-orange-600", iconColor: "text-orange-600" },
    { label: "Instituciones", value: stats.instituciones, icon: Building2, color: "bg-indigo-50 text-indigo-600", iconColor: "text-indigo-600" },
    { label: "Grupos", value: stats.grupos, icon: FolderOpen, color: "bg-pink-50 text-pink-600", iconColor: "text-pink-600" },
    { label: "Evaluaciones", value: stats.evaluaciones, icon: FileText, color: "bg-teal-50 text-teal-600", iconColor: "text-teal-600" },
    { label: "Intentos de Examen", value: stats.intentos.total, icon: TrendingUp, color: "bg-cyan-50 text-cyan-600", iconColor: "text-cyan-600" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-[var(--color-text-primary)]">Dashboard Global</h2>
        <p className="text-[var(--color-text-secondary)] mt-1">Visión general del sistema</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <Card key={card.label} className="p-4" variant="default">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[var(--color-text-secondary)]">{card.label}</p>
                <p className="font-bold text-2xl leading-tight text-[var(--color-text-primary)] mt-0.5">{card.value}</p>
              </div>
              <div className={`p-2.5 rounded-xl ${card.color}`}>
                <card.icon className={`w-5 h-5 ${card.iconColor}`} />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Charts / Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Evaluaciones por estado */}
        <Card className="p-4" variant="default">
          <h3 className="font-semibold text-[var(--color-text-primary)] mb-4">Evaluaciones por Estado</h3>
          <div className="space-y-3">
            {[
              { key: "programada", label: "Programadas", value: stats.evaluacionesEstado.programada, color: "bg-blue-100 text-blue-700" },
              { key: "activa", label: "Activas", value: stats.evaluacionesEstado.activa, color: "bg-green-100 text-green-700" },
              { key: "finalizada", label: "Finalizadas", value: stats.evaluacionesEstado.finalizada, color: "bg-gray-100 text-gray-700" },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between">
                <span className="text-sm text-[var(--color-text-secondary)]">{item.label}</span>
                <div className="flex items-center gap-2">
                  <Badge variant="default" className={item.color}>
                    {item.value}
                  </Badge>
                  <div className="w-32 h-2 bg-[var(--color-border)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600"
                      style={{ width: `${stats.evaluaciones > 0 ? (item.value / stats.evaluaciones) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Intentos por estado */}
        <Card className="p-4" variant="default">
          <h3 className="font-semibold text-[var(--color-text-primary)] mb-4">Intentos de Examen</h3>
          <div className="space-y-3">
            {Object.entries(stats.intentos.porEstado).map(([estado, count]) => (
              <div key={estado} className="flex items-center justify-between">
                <span className="text-sm text-[var(--color-text-secondary)] capitalize">{estado.replace("_", " ")}</span>
                <Badge variant="default" className="bg-blue-100 text-blue-700">
                  {count}
                </Badge>
              </div>
            ))}
            {Object.keys(stats.intentos.porEstado).length === 0 && (
              <div className="text-center py-4 text-[var(--color-text-secondary)]">Sin datos</div>
            )}
          </div>
        </Card>

        {/* Telemetría - Alertas por severidad */}
        <Card className="p-4" variant="default">
          <h3 className="font-semibold text-[var(--color-text-primary)] mb-4">Telemetría (7 días)</h3>
          <div className="space-y-2 mb-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--color-text-secondary)]">Total eventos</span>
              <span className="font-medium text-[var(--color-text-primary)]">{stats.telemetria.totalEventos}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--color-text-secondary)]">Alertas severidad alta</span>
              <Badge variant="default" className="bg-red-100 text-red-700">
                {stats.telemetria.alertasAltas}
              </Badge>
            </div>
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-medium text-[var(--color-text-secondary)] uppercase">Por severidad</h4>
            {Object.entries(stats.telemetria.porSeveridad).map(([sev, count]) => (
              <div key={sev} className="flex items-center justify-between">
                <Badge variant="default" className={SEVERIDAD_COLORS[sev] || SEVERIDAD_COLORS.baja}>
                  {sev} {count}
                </Badge>
              </div>
            ))}
            {Object.keys(stats.telemetria.porSeveridad).length === 0 && (
              <div className="text-center py-2 text-[var(--color-text-secondary)] text-sm">Sin eventos</div>
            )}
          </div>
        </Card>

        {/* Top Instituciones */}
        <Card className="p-4" variant="default">
          <h3 className="font-semibold text-[var(--color-text-primary)] mb-4">Top Instituciones por Usuarios</h3>
          {stats.topInstituciones.length > 0 ? (
            <Table striped hoverable>
              <TableHeader>
                <TableRow>
                  <TableHead>Institución</TableHead>
                  <TableHead className="text-right">Usuarios</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.topInstituciones.map((inst) => (
                  <TableRow key={inst.nombre}>
                    <TableCell className="font-medium text-[var(--color-text-primary)]">{inst.nombre}</TableCell>
                    <TableCell className="text-right text-[var(--color-text-secondary)]">{inst.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-4 text-[var(--color-text-secondary)]">Sin datos</div>
          )}
        </Card>
      </div>

      {/* Telemetría por tipo - Full width */}
      <Card className="p-4" variant="default">
        <h3 className="font-semibold text-[var(--color-text-primary)] mb-4">Eventos de Telemetría por Tipo (7 días)</h3>
        {Object.keys(stats.telemetria.porTipo).length > 0 ? (
          <div className="overflow-x-auto">
            <Table striped hoverable>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo de Evento</TableHead>
                  <TableHead>Cantidad</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(stats.telemetria.porTipo)
                  .sort(([, a], [, b]) => b - a)
                  .map(([tipo, count]) => (
                    <TableRow key={tipo}>
                      <TableCell className="font-mono text-sm text-[var(--color-text-primary)]">{TIPO_LABELS[tipo] || tipo}</TableCell>
                      <TableCell className="text-[var(--color-text-secondary)]">{count}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-4 text-[var(--color-text-secondary)]">Sin eventos registrados en los últimos 7 días</div>
        )}
      </Card>
    </div>
  );
}