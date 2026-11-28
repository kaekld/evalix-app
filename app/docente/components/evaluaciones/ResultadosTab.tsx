"use client";

import { useState, useEffect, useCallback } from "react";
import { ArrowLeft, CheckCircle, AlertTriangle, XCircle, Clock, Download, Search, Filter, ChevronDown, ChevronUp, FileText, Send, CheckCheck, MoreHorizontal, Eye, RotateCcw } from "lucide-react";
import { Button, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem, DropdownSeparator } from "@/components/ui";
import type { Pregunta } from "./types";
import { RespuestaPreguntaCard } from "./RespuestaPreguntaCard";
import type { RespuestaCalificada, TelemetriaEvento, TelemetriaResponse, EstadoRespuesta } from "./types";

interface IntentoResumen {
  id: string;
  alumno_id: string;
  alumno_nombre: string;
  alumno_correo: string;
  estado: "en_curso" | "completado" | "incidencia" | "cancelado";
  iniciado_en: string;
  finalizado_en: string | null;
  respuestas: Record<string, RespuestaGuardada>;
  tiempo_total_segundos?: number;
  auto_calificadas?: number;
  total_cerradas?: number;
  puntaje?: number;
  total_eventos_telemetria?: number;
  alertas_altas?: number;
}

interface RespuestaGuardada {
  respuesta: string;
  tiempo_segundos: number;
  auto_calificada?: boolean;
  correcta?: boolean;
}

interface ResultadosTabProps {
  evaluacionId: string;
  preguntas: Pregunta[];
  isLoading?: boolean;
}

const ESTADO_LABELS: Record<IntentoResumen["estado"], string> = {
  en_curso: "En curso",
  completado: "Completado",
  incidencia: "Incidencia",
  cancelado: "Cancelado",
};

const ESTADO_COLORS: Record<IntentoResumen["estado"], string> = {
  en_curso: "bg-blue-100 text-blue-700",
  completado: "bg-green-100 text-green-700",
  incidencia: "bg-amber-100 text-amber-700",
  cancelado: "bg-red-100 text-red-700",
};

const ESTADO_ICONS: Record<IntentoResumen["estado"], React.ReactNode> = {
  en_curso: <Clock className="h-3.5 w-3.5" />,
  completado: <CheckCircle className="h-3.5 w-3.5" />,
  incidencia: <AlertTriangle className="h-3.5 w-3.5" />,
  cancelado: <XCircle className="h-3.5 w-3.5" />,
};

export default function ResultadosTab({ evaluacionId, preguntas, isLoading = false }: ResultadosTabProps) {
  const [intentos, setIntentos] = useState<IntentoResumen[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [estadoFilter, setEstadoFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<keyof IntentoResumen>("iniciado_en");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [selectedIntento, setSelectedIntento] = useState<IntentoResumen | null>(null);
  const [calificacionesPublicadas, setCalificacionesPublicadas] = useState(false);
  const [publicandoCalificaciones, setPublicandoCalificaciones] = useState(false);
  const [actionMenuOpen, setActionMenuOpen] = useState<string | null>(null);

  const fetchIntentos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/docente/evaluaciones/${evaluacionId}/intentos`);
      if (!res.ok) throw new Error("Error al cargar intentos");
      const data = await res.json();
      setIntentos(data.intentos || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [evaluacionId]);

  useEffect(() => {
    fetchIntentos();
  }, [fetchIntentos]);

  // Fetch publication status
  const fetchPublicacionStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/docente/evaluaciones/${evaluacionId}/publicar-calificaciones`);
      if (!res.ok) throw new Error("Error al verificar estado de publicaci\u00f3n");
      const data = await res.json();
      setCalificacionesPublicadas(data.evaluacion_calificacion?.publicada || false);
    } catch (err) {
      console.error(err);
    }
  }, [evaluacionId]);

  // Publish grades
  const handlePublicarCalificaciones = useCallback(async () => {
    setPublicandoCalificaciones(true);
    try {
      const res = await fetch(`/api/docente/evaluaciones/${evaluacionId}/publicar-calificaciones`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al publicar calificaciones");
      }
      await fetchPublicacionStatus();
      alert("Calificaciones publicadas correctamente. Los alumnos ya pueden ver sus notas.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      alert(message);
    } finally {
      setPublicandoCalificaciones(false);
    }
  }, [evaluacionId, fetchPublicacionStatus]);

  useEffect(() => {
    fetchPublicacionStatus();
  }, [fetchPublicacionStatus]);

  // Compute scores and telemetry summary per intento
  const enrichedIntentos = intentos.map((intento) => {
    let autoCorrectas = 0;
    let totalCerradas = 0;
    let totalEventos = 0;
    let alertasAltas = 0;

    // Count auto-graded correct answers
    for (const pregunta of preguntas) {
      if (pregunta.tipo === "cerrada") {
        totalCerradas++;
        const resp = intento.respuestas[pregunta.id];
        if (resp?.auto_calificada && resp.correcta) {
          autoCorrectas++;
        }
      }
    }

    const puntaje = totalCerradas > 0 ? Math.round((autoCorrectas / totalCerradas) * 100) / 10 : 0;

    return {
      ...intento,
      auto_calificadas: autoCorrectas,
      total_cerradas: totalCerradas,
      puntaje,
      // These would come from a separate telemetry summary call or be computed client-side
      // For now we'll fetch on demand when viewing details
    };
  });

  // Filter and sort
  const filteredIntentos = enrichedIntentos
    .filter((i) => {
      if (estadoFilter !== "all" && i.estado !== estadoFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        return (
          i.alumno_nombre.toLowerCase().includes(s) ||
          i.alumno_correo.toLowerCase().includes(s)
        );
      }
      return true;
    })
    .sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (aVal === undefined || aVal === null || bVal === undefined || bVal === null) return 0;
      const cmp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      return sortDir === "asc" ? cmp : -cmp;
    });

  const handleSort = (field: keyof IntentoResumen) => {
    if (sortField === field) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const formatDateTime = (iso: string | null) => {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDuration = (segundos?: number) => {
    if (!segundos) return "—";
    const m = Math.floor(segundos / 60);
    const s = segundos % 60;
    return `${m}m ${s}s`;
  };

  const getEstadoBadge = (estado: IntentoResumen["estado"]) => (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${ESTADO_COLORS[estado]}`}>
      {ESTADO_ICONS[estado]} {ESTADO_LABELS[estado]}
    </span>
  );

  const handleViewTelemetria = (intento: IntentoResumen) => {
    setSelectedIntento(intento);
    setActionMenuOpen(null);
    // El modal maneja su propio estado de carga internamente
  };

  const handleCancelarIntento = async (intentoId: string, alumnoNombre: string) => {
    setActionMenuOpen(null);
    const motivo = prompt(`Cancelar intento de ${alumnoNombre}. Motivo (opcional):`);
    if (motivo === null) return; // User cancelled prompt
    try {
      const res = await fetch(`/api/docente/evaluaciones/${evaluacionId}/intentos/${intentoId}/cancelar`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo: motivo || undefined }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al cancelar intento");
      }
      await fetchIntentos();
      alert("Intento cancelado correctamente");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      alert(message);
    }
  };

  const handleReabrirIntento = async (intentoId: string, alumnoNombre: string) => {
    setActionMenuOpen(null);
    if (!confirm(`¿Reabrir intento de ${alumnoNombre}? El alumno podrá continuar el examen.`)) return;
    try {
      const res = await fetch(`/api/docente/evaluaciones/${evaluacionId}/intentos/${intentoId}/reabrir`, {
        method: "PATCH",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al reabrir intento");
      }
      await fetchIntentos();
      alert("Intento reabierto correctamente. El alumno fue notificado.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      alert(message);
    }
  };

  if (loading || isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label="Cargando resultados">
        <div className="animate-pulse space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-[#dedee8] rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1 max-w-md">
          <label htmlFor="search-intentos" className="sr-only">Buscar alumno</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#747487]" />
            <input
              id="search-intentos"
              type="text"
              placeholder="Buscar por nombre o correo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-[#dedee8] rounded-xl text-sm text-[#232334] placeholder-[#747487] focus:outline-none focus:ring-2 focus:ring-[#6543ab] focus:border-transparent transition-shadow"
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-[#dedee8] rounded-xl text-sm text-[#232334] focus:outline-none focus:ring-2 focus:ring-[#6543ab] focus:border-transparent transition-shadow"
            aria-label="Filtrar por estado"
          >
            <option value="all">Todos los estados</option>
            <option value="completado">Completados</option>
            <option value="incidencia">Con incidencias</option>
            <option value="en_curso">En curso</option>
            <option value="cancelado">Cancelados</option>
          </select>
          <Button variant="ghost" size="sm" icon={<Download className="h-4 w-4" />}>
            Exportar CSV
          </Button>
          {!calificacionesPublicadas && enrichedIntentos.filter(i => i.estado === "completado").length > 0 && (
            <Button 
              variant="primary" 
              size="sm" 
              icon={<Send className="h-4 w-4" />}
              onClick={handlePublicarCalificaciones}
              disabled={publicandoCalificaciones}
            >
              {publicandoCalificaciones ? "Publicando..." : "Publicar calificaciones"}
            </Button>
          )}
          {calificacionesPublicadas && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-green-50 text-green-700 border border-green-200">
              <CheckCheck className="h-4 w-4" />
              Calificaciones publicadas
            </span>
          )}
        </div>
      </div>

      {/* Stats summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatCard label="Total intentos" value={enrichedIntentos.length} icon={<Clock className="h-5 w-5" />} color="blue" />
        <StatCard
          label="Completados"
          value={enrichedIntentos.filter(i => i.estado === "completado").length}
          icon={<CheckCircle className="h-5 w-5" />}
          color="green"
        />
        <StatCard
          label="Con incidencias"
          value={enrichedIntentos.filter(i => i.estado === "incidencia").length}
          icon={<AlertTriangle className="h-5 w-5" />}
          color="amber"
        />
        <StatCard
          label="En curso"
          value={enrichedIntentos.filter(i => i.estado === "en_curso").length}
          icon={<Clock className="h-5 w-5" />}
          color="blue"
        />
        <StatCard
          label="Prom. auto-calif."
          value={
            enrichedIntentos.filter(i => i.estado === "completado").length > 0
              ? (
                  enrichedIntentos
                    .filter(i => i.estado === "completado")
                    .reduce((sum, i) => sum + (i.puntaje || 0), 0) /
                  enrichedIntentos.filter(i => i.estado === "completado").length
                ).toFixed(1)
              : "—"
          }
          icon={<CheckCircle className="h-5 w-5" />}
          color="purple"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-[#dedee8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" role="table">
            <thead className="bg-[#f6f6fa] border-b border-[#dedee8]">
              <tr>
                {[
                  { key: "alumno_nombre", label: "Alumno", sortable: true },
                  { key: "estado", label: "Estado", sortable: true },
                  { key: "puntaje", label: "Auto-calificación", sortable: true },
                  { key: "iniciado_en", label: "Inicio", sortable: true },
                  { key: "finalizado_en", label: "Fin", sortable: true },
                  { key: "tiempo_total_segundos", label: "Duración", sortable: true },
                  { key: "actions", label: "Acciones", sortable: false },
                ].map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-4 py-3 text-left text-xs font-semibold text-[#747487] uppercase tracking-wider ${col.sortable ? "cursor-pointer hover:text-[#6543ab] select-none" : ""}`}
                    onClick={() => col.sortable && handleSort(col.key as keyof IntentoResumen)}
                    style={{ width: col.key === "alumno_nombre" ? "280px" : col.key === "actions" ? "140px" : undefined }}
                  >
                    <div className="flex items-center gap-1">
                      {col.label}
                      {col.sortable && sortField === col.key && (
                        sortDir === "asc" ? <ChevronUp className="h-3.5 w-3.5 text-[#6543ab]" /> : <ChevronDown className="h-3.5 w-3.5 text-[#6543ab]" />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dedee8]">
              {filteredIntentos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-[#747487]">
                    No hay intentos que coincidan con los filtros.
                  </td>
                </tr>
              ) : (
                filteredIntentos.map((intento) => (
                  <tr key={intento.id} className="hover:bg-[#fafafa] transition-colors">
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-sm text-[#232334]">{intento.alumno_nombre}</p>
                        <p className="text-xs text-[#747487]">{intento.alumno_correo}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">{getEstadoBadge(intento.estado)}</td>
                    <td className="px-4 py-3">
                      {intento.estado === "completado" && intento.total_cerradas !== undefined ? (
                        <span className="font-medium text-sm text-[#232334]">
                          {intento.puntaje !== undefined ? `${intento.puntaje}/10` : "—"}
                          <span className="text-xs text-[#747487] ml-1">({intento.auto_calificadas}/{intento.total_cerradas})</span>
                        </span>
                      ) : (
                        <span className="text-sm text-[#747487]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#232334]">{formatDateTime(intento.iniciado_en)}</td>
                    <td className="px-4 py-3 text-sm text-[#232334]">{formatDateTime(intento.finalizado_en)}</td>
                    <td className="px-4 py-3 text-sm text-[#232334]">{formatDuration(intento.tiempo_total_segundos)}</td>
                    <td className="px-4 py-3">
                      <Dropdown
                        open={actionMenuOpen === intento.id}
                        onOpenChange={(open) => setActionMenuOpen(open ? intento.id : null)}
                        trigger={
                          <DropdownTrigger className="p-1.5 rounded-lg hover:bg-[#f0f0f0] transition-colors">
                            <Button variant="ghost" size="sm" className="p-2">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownTrigger>
                        }
                        items={
                          <DropdownMenu>
                            <DropdownItem onClick={() => handleViewTelemetria(intento)}>
                              <Eye className="h-3.5 w-3.5 mr-2" /> Ver detalle
                            </DropdownItem>
                            {intento.estado === "incidencia" || intento.estado === "cancelado" ? (
                              <DropdownItem onClick={() => handleReabrirIntento(intento.id, intento.alumno_nombre)}>
                                <RotateCcw className="h-3.5 w-3.5 mr-2" /> Devolver acceso
                              </DropdownItem>
                            ) : (
                              <DropdownItem onClick={() => handleCancelarIntento(intento.id, intento.alumno_nombre)} danger>
                                <XCircle className="h-3.5 w-3.5 mr-2" /> Cancelar intento
                              </DropdownItem>
                            )}
                          </DropdownMenu>
                        }
                        align="right"
                        width={180}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filteredIntentos.length > 0 && (
          <div className="px-4 py-3 border-t border-[#dedee8] flex items-center justify-between text-sm text-[#747487]">
            <span>Mostrando {filteredIntentos.length} de {enrichedIntentos.length} intentos</span>
          </div>
        )}
      </div>

      {/* Telemetry Detail Modal */}
      {selectedIntento && (
        <TelemetryDetailModal
          isOpen={true}
          onClose={() => setSelectedIntento(null)}
          evaluacionId={evaluacionId}
          intento={selectedIntento}
          preguntas={preguntas}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: number | string; icon: React.ReactNode; color: string }) {
  const colorClasses: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    amber: "bg-amber-50 text-amber-600",
    purple: "bg-purple-50 text-purple-600",
  };
  return (
    <div className="p-4 bg-white border border-[#dedee8] rounded-xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-[#747487]">{label}</p>
          <p className="font-semibold text-2xl leading-tight text-[#232334] mt-0.5">{value}</p>
        </div>
        <div className={`p-2.5 rounded-xl ${colorClasses[color]}`}>{icon}</div>
      </div>
    </div>
  );
}

// Telemetry Detail Modal Component
interface TelemetryDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  evaluacionId: string;
  intento: IntentoResumen;
  preguntas: Pregunta[];
}

function TelemetryDetailModal({ isOpen, onClose, evaluacionId, intento, preguntas }: TelemetryDetailModalProps) {
  const [telemetria, setTelemetria] = useState<TelemetriaResponse | null>(null);
  const [activeTab, setActiveTab] = useState<"resumen" | "timeline" | "eventos" | "respuestas">("resumen");
  const [filters, setFilters] = useState({ tipo: "all", severidad: "all", pregunta: "all" });
  const [updatingEstado, setUpdatingEstado] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchTelemetria();
    }
  }, [isOpen, evaluacionId, intento.id]);

  const fetchTelemetria = async () => {
    try {
      const res = await fetch(`/api/docente/evaluaciones/${evaluacionId}/telemetria?intento_id=${intento.id}&limit=500`);
      if (!res.ok) throw new Error("Error al cargar telemetría");
      const data = await res.json();
      setTelemetria(data);
    } catch (err) {
      console.error(err);
    } finally {
      // The parent component manages isLoading
    }
  };

  const handleActualizarEstado = async (preguntaId: string, estado: EstadoRespuesta) => {
    setUpdatingEstado(preguntaId);
    try {
      const res = await fetch(`/api/docente/evaluaciones/${evaluacionId}/respuestas/${preguntaId}/estado`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intento_id: intento.id, estado }),
      });
      if (!res.ok) throw new Error("Error al actualizar estado");
      // Refresh telemetria to get updated state
      await fetchTelemetria();
    } catch (err) {
      console.error(err);
      throw err;
    } finally {
      setUpdatingEstado(null);
    }
  };

  if (!isOpen) return null;

  const eventos = telemetria?.eventos || [];
  const resumen = telemetria?.resumen || { total_eventos: 0, por_tipo: {}, por_severidad: {}, preguntas_con_alertas: [] };

  // Filter eventos
  const filteredEventos = eventos.filter((e) => {
    if (filters.tipo !== "all" && e.evento_type !== filters.tipo) return false;
    if (filters.severidad !== "all" && e.severidad !== filters.severidad) return false;
    if (filters.pregunta !== "all" && e.pregunta_id !== filters.pregunta) return false;
    return true;
  });

  const formatTime = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  const severidadColors: Record<string, string> = {
    alta: "bg-red-100 text-red-700 border-red-200",
    media: "bg-amber-100 text-amber-700 border-amber-200",
    baja: "bg-gray-100 text-gray-700 border-gray-200",
  };

  const tipoLabels: Record<string, string> = {
    paste: "Pegado",
    focus_lost: "Pérdida de foco",
    tab_switch: "Cambio de pestaña",
    typing_anomaly: "Anomalía de escritura",
    fullscreen_exit: "Salida de pantalla completa",
    connection_lost: "Pérdida de conexión",
    copy_attempt: "Intento de copiar",
    right_click: "Clic derecho",
    devtools_open: "DevTools abiertos",
    screenshot_attempt: "Intento de captura",
    network_error: "Error de red",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="telemetry-modal-title">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#dedee8] bg-[#fafafa] sticky top-0">
          <div>
            <h2 id="telemetry-modal-title" className="font-semibold text-lg text-[#232334]">
              Telemetría: {intento.alumno_nombre}
            </h2>
            <p className="text-sm text-[#747487]">{intento.alumno_correo} • {ESTADO_LABELS[intento.estado]}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} icon={<ArrowLeft className="h-4 w-4" />} aria-label="Cerrar" />
        </div>

        {/* Tabs */}
        <div className="border-b border-[#dedee8] px-4">
          <nav className="flex gap-1" aria-label="Pestañas de telemetría">
            {[
              { id: "resumen", label: "Resumen", icon: <AlertTriangle className="h-4 w-4" /> },
              { id: "timeline", label: "Timeline", icon: <Clock className="h-4 w-4" /> },
              { id: "eventos", label: "Eventos", icon: <Search className="h-4 w-4" /> },
              { id: "respuestas", label: "Respuestas", icon: <FileText className="h-4 w-4" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
                  activeTab === tab.id
                    ? "border-[#6543ab] text-[#6543ab]"
                    : "border-transparent text-[#747487] hover:text-[#232334] hover:bg-[#f6f6fa]"
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!telemetria && (
            <div className="animate-pulse space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-8 bg-[#dedee8] rounded" />
              ))}
            </div>
          )}

          {telemetria && activeTab === "resumen" && (
            <div className="space-y-4">
              {/* Summary cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <SummaryCard label="Total eventos" value={resumen.total_eventos} color="blue" />
                <SummaryCard label="Severidad alta" value={resumen.por_severidad?.alta || 0} color="red" />
                <SummaryCard label="Severidad media" value={resumen.por_severidad?.media || 0} color="amber" />
                <SummaryCard label="Severidad baja" value={resumen.por_severidad?.baja || 0} color="gray" />
              </div>

              {/* Eventos por tipo */}
              <div className="bg-[#fafafa] border border-[#dedee8] rounded-xl p-4">
                <h3 className="font-medium text-sm text-[#232334] mb-3">Eventos por tipo</h3>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(resumen.por_tipo || {}).map(([tipo, count]) => (
                    <span key={tipo} className="px-3 py-1 bg-white border border-[#dedee8] rounded-full text-xs font-medium text-[#232334]">
                      {tipoLabels[tipo] || tipo}: <span className="font-semibold">{count}</span>
                    </span>
                  ))}
                  {Object.keys(resumen.por_tipo || {}).length === 0 && (
                    <span className="text-sm text-[#747487]">No hay eventos registrados</span>
                  )}
                </div>
              </div>

              {/* Preguntas con alertas */}
              {resumen.preguntas_con_alertas && resumen.preguntas_con_alertas.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <h3 className="font-medium text-sm text-red-700 mb-2 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" /> Preguntas con alertas de severidad alta
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {resumen.preguntas_con_alertas.map((pid) => {
                      const p = preguntas.find((q) => q.id === pid);
                      return (
                        <span key={pid} className="px-3 py-1 bg-white border border-red-200 rounded-full text-xs font-medium text-red-700">
                          P{p?.orden ?? "?"}: {p?.enunciado?.slice(0, 50)}...
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {telemetria && activeTab === "timeline" && (
            <div className="space-y-4">
              {preguntas.map((pregunta) => {
                const eventosPregunta = filteredEventos.filter((e) => e.pregunta_id === pregunta.id);
                if (eventosPregunta.length === 0) return null;

                const alertasAltas = eventosPregunta.filter((e) => e.severidad === "alta").length;
                const alertasMedias = eventosPregunta.filter((e) => e.severidad === "media").length;

                return (
                  <div key={pregunta.id} className="bg-white border border-[#dedee8] rounded-xl overflow-hidden">
                    <div className="p-4 bg-[#fafafa] border-b border-[#dedee8] flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-3">
                        <span className="px-2 py-1 bg-[#6543ab] text-white text-xs font-medium rounded">P{pregunta.orden}</span>
                        <span className="font-medium text-sm text-[#232334] max-w-[400px] truncate">{pregunta.enunciado}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded">{alertasAltas} alta</span>
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded">{alertasMedias} media</span>
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded">{eventosPregunta.length - alertasAltas - alertasMedias} baja</span>
                      </div>
                    </div>
                    <div className="p-4 space-y-2 max-h-60 overflow-y-auto">
                      {eventosPregunta.map((e) => (
                        <div
                          key={e.id}
                          className={`flex items-center gap-3 px-3 py-2 rounded-lg border ${severidadColors[e.severidad]}`}
                        >
                          <span className="text-xs font-mono text-[#747487] w-20 shrink-0">{formatTime(e.creado_en)}</span>
                          <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-white/50">
                            {tipoLabels[e.evento_type] || e.evento_type}
                          </span>
                          <span className="text-xs text-[#232334] flex-1 truncate">
                            {e.payload?.preview ? `Preview: ${e.payload.preview}` : e.payload?.longitud ? `Longitud: ${e.payload.longitud} chars` : JSON.stringify(e.payload).slice(0, 100)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
              {filteredEventos.length === 0 && (
                <div className="text-center py-12 text-[#747487]">No hay eventos para mostrar con los filtros actuales</div>
              )}
            </div>
          )}

          {telemetria && activeTab === "eventos" && (
            <div className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap gap-3 p-4 bg-[#fafafa] border border-[#dedee8] rounded-xl">
                <select
                  value={filters.tipo}
                  onChange={(e) => setFilters({ ...filters, tipo: e.target.value })}
                  className="px-3 py-2 bg-white border border-[#dedee8] rounded-lg text-sm text-[#232334] focus:outline-none focus:ring-2 focus:ring-[#6543ab]"
                >
                  <option value="all">Todos los tipos</option>
                  {Object.entries(tipoLabels).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
                <select
                  value={filters.severidad}
                  onChange={(e) => setFilters({ ...filters, severidad: e.target.value })}
                  className="px-3 py-2 bg-white border border-[#dedee8] rounded-lg text-sm text-[#232334] focus:outline-none focus:ring-2 focus:ring-[#6543ab]"
                >
                  <option value="all">Todas las severidades</option>
                  <option value="alta">Alta</option>
                  <option value="media">Media</option>
                  <option value="baja">Baja</option>
                </select>
                <select
                  value={filters.pregunta}
                  onChange={(e) => setFilters({ ...filters, pregunta: e.target.value })}
                  className="px-3 py-2 bg-white border border-[#dedee8] rounded-lg text-sm text-[#232334] focus:outline-none focus:ring-2 focus:ring-[#6543ab]"
                >
                  <option value="all">Todas las preguntas</option>
                  {preguntas.map((p) => (
                    <option key={p.id} value={p.id}>P{p.orden}: {p.enunciado.slice(0, 40)}...</option>
                  ))}
                </select>
              </div>

              {/* Events table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#f6f6fa] border-b border-[#dedee8]">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-[#747487] uppercase">Hora</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-[#747487] uppercase">Pregunta</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-[#747487] uppercase">Tipo</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-[#747487] uppercase">Severidad</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-[#747487] uppercase">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#dedee8]">
                    {filteredEventos.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-8 text-center text-[#747487]">No hay eventos</td>
                      </tr>
                    ) : (
                      filteredEventos.map((e) => {
                        const p = preguntas.find((q) => q.id === e.pregunta_id);
                        return (
                          <tr key={e.id} className="hover:bg-[#fafafa]">
                            <td className="px-3 py-2 font-mono text-xs text-[#747487]">{formatTime(e.creado_en)}</td>
                            <td className="px-3 py-2 text-xs text-[#232334]">P{p?.orden ?? "?"}</td>
                            <td className="px-3 py-2">
                              <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-[#f0f0f0] text-[#232334]">
                                {tipoLabels[e.evento_type] || e.evento_type}
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${severidadColors[e.severidad]}`}>
                                {e.severidad}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-xs text-[#747487] max-w-xs truncate">
                              {e.payload?.preview ? `Preview: ${e.payload.preview}` : e.payload?.longitud ? `${e.payload.longitud} chars` : JSON.stringify(e.payload).slice(0, 80)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {telemetria && activeTab === "respuestas" && (
            <div className="space-y-4">
              {/* Filtro por estado */}
              <div className="flex flex-wrap gap-2 p-4 bg-[#fafafa] border border-[#dedee8] rounded-xl">
                <label className="flex items-center gap-2 text-sm font-medium text-[#232334]">
                  Filtrar:
                  <select
                    value={filters.pregunta}
                    onChange={(e) => setFilters({ ...filters, pregunta: e.target.value })}
                    className="px-3 py-2 bg-white border border-[#dedee8] rounded-lg text-sm text-[#232334] focus:outline-none focus:ring-2 focus:ring-[#6543ab]"
                  >
                    <option value="all">Todas</option>
                    <option value="correcta">Correctas</option>
                    <option value="incorrecta">Incorrectas</option>
                    <option value="pendiente">Pendientes</option>
                  </select>
                </label>
              </div>

              {/* Lista de respuestas */}
              <div className="space-y-3">
                {telemetria.respuestas
                  .filter((r) => filters.pregunta === "all" || r.estado === filters.pregunta)
                  .map((respuesta) => (
                    <RespuestaPreguntaCard
                      key={respuesta.pregunta_id}
                      respuesta={respuesta}
                      eventos={telemetria.eventos}
                      onActualizarEstado={handleActualizarEstado}
                      isUpdating={updatingEstado === respuesta.pregunta_id}
                    />
                  ))}
                {telemetria.respuestas.filter((r) => filters.pregunta === "all" || r.estado === filters.pregunta).length === 0 && (
                  <div className="text-center py-12 text-[#747487]">
                    No hay respuestas que coincidan con el filtro.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  const colorClasses: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600",
    gray: "bg-gray-50 text-gray-600",
    green: "bg-green-50 text-green-600",
    purple: "bg-purple-50 text-purple-600",
  };
  const iconMap: Record<string, React.ReactNode> = {
    blue: <AlertTriangle className="h-5 w-5" />,
    red: <AlertTriangle className="h-5 w-5" />,
    amber: <AlertTriangle className="h-5 w-5" />,
    gray: <AlertTriangle className="h-5 w-5" />,
    green: <CheckCircle className="h-5 w-5" />,
    purple: <Clock className="h-5 w-5" />,
  };
  return (
    <div className="p-4 bg-white border border-[#dedee8] rounded-xl">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-[#747487]">{label}</p>
          <p className="font-semibold text-2xl leading-tight text-[#232334] mt-0.5">{value}</p>
        </div>
        <div className={`p-2.5 rounded-xl ${colorClasses[color]}`}>{iconMap[color]}</div>
      </div>
    </div>
  );
}