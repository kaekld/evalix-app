"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui";
import { Search, Filter, ChevronLeft, ChevronRight, Clock, AlertCircle, CheckCircle, XCircle, Loader2, MessageSquare, Eye, Terminal } from "lucide-react";

interface SolicitudRevision {
  id: string;
  intento_id: string;
  pregunta_id: string;
  pregunta_parte_id: string | null;
  mensaje: string;
  estado: "pendiente" | "en_revision" | "resuelta" | "rechazada";
  creado_en: string;
  resuelto_en: string | null;
  alumno: {
    id: string;
    usuario: {
      nombre_completo: string;
      correo: string;
    };
  };
  pregunta: {
    id: string;
    enunciado: string;
    tipo: string;
    orden: number;
    codigo_inicial?: string | null;
    editor_editable?: boolean;
  };
  pregunta_parte: {
    id: string;
    tipo: string;
    enunciado: string | null;
    orden: number;
  } | null;
  respuesta_alumno?: string | null;
  codigo_respuesta?: string | null;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

interface RevisionesTabProps {
  evaluacionId: string;
  isLoading?: boolean;
}

const ESTADO_LABELS: Record<SolicitudRevision["estado"], string> = {
  pendiente: "Pendiente",
  en_revision: "En revisión",
  resuelta: "Resuelta",
  rechazada: "Rechazada",
};

const ESTADO_COLORS: Record<SolicitudRevision["estado"], string> = {
  pendiente: "bg-amber-100 text-amber-700 border-amber-200",
  en_revision: "bg-blue-100 text-blue-700 border-blue-200",
  resuelta: "bg-green-100 text-green-700 border-green-200",
  rechazada: "bg-red-100 text-red-700 border-red-200",
};

const ESTADO_ICONS: Record<SolicitudRevision["estado"], React.ReactNode> = {
  pendiente: <Clock className="h-3.5 w-3.5" />,
  en_revision: <AlertCircle className="h-3.5 w-3.5" />,
  resuelta: <CheckCircle className="h-3.5 w-3.5" />,
  rechazada: <XCircle className="h-3.5 w-3.5" />,
};

const PARTE_TIPO_LABELS: Record<string, string> = {
  codigo: "Código",
  explicacion: "Explicación",
  texto: "Texto",
  opcion_unica: "Opción única",
};

export default function RevisionesTab({ evaluacionId, isLoading = false }: RevisionesTabProps) {
  const [revisiones, setRevisiones] = useState<SolicitudRevision[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    total_pages: 0,
  });
  const [filters, setFilters] = useState({
    estado: "all",
    search: "",
  });
  const [selectedRevision, setSelectedRevision] = useState<SolicitudRevision | null>(null);

  const fetchRevisiones = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });
      if (filters.estado !== "all") {
        params.set("estado", filters.estado);
      }
      const res = await fetch(
        `/api/docente/evaluaciones/${evaluacionId}/revisiones?${params.toString()}`
      );
      if (res.ok) {
        const data = await res.json();
        setRevisiones(data.revisiones || []);
        setPagination((prev) => ({ ...prev, ...data.pagination }));
      }
    } catch (err) {
      console.error("Error fetching revisiones:", err);
    } finally {
      setLoading(false);
    }
  }, [evaluacionId, pagination.page, pagination.limit, filters.estado]);

  const handleEstadoChange = async (solicitudId: string, nuevoEstado: SolicitudRevision["estado"]) => {
    try {
      const res = await fetch(`/api/docente/revisiones/${solicitudId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al actualizar");
      }
      // Update local state optimistically
      setRevisiones((prev) =>
        prev.map((r) => (r.id === solicitudId ? { ...r, estado: nuevoEstado, resuelto_en: nuevoEstado === "resuelta" || nuevoEstado === "rechazada" ? new Date().toISOString() : r.resuelto_en } : r))
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al actualizar estado";
      alert(message);
    }
  };

  const formatDateTime = (iso: string | null) => {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  useEffect(() => {
    fetchRevisiones();
  }, [fetchRevisiones]);

  const getNextEstados = (estado: SolicitudRevision["estado"]): SolicitudRevision["estado"][] => {
    switch (estado) {
      case "pendiente":
        return ["en_revision", "rechazada"];
      case "en_revision":
        return ["resuelta", "rechazada"];
      default:
        return [];
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label="Cargando revisiones">
        <div className="animate-pulse space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-[#dedee8] rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
      {/* Header with filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1 max-w-md">
          <label htmlFor="search-revisiones" className="sr-only">Buscar solicitud</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#747487]" />
            <input
              id="search-revisiones"
              type="text"
              placeholder="Buscar por alumno, pregunta o mensaje..."
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              className="w-full pl-10 pr-4 py-2 bg-white border border-[#dedee8] rounded-xl text-sm text-[#232334] placeholder-[#747487] focus:outline-none focus:ring-2 focus:ring-[#6543ab] focus:border-transparent transition-shadow"
            />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={filters.estado}
            onChange={(e) => setFilters((prev) => ({ ...prev, estado: e.target.value }))}
            className="px-3 py-2 bg-white border border-[#dedee8] rounded-xl text-sm text-[#232334] focus:outline-none focus:ring-2 focus:ring-[#6543ab] focus:border-transparent transition-shadow"
            aria-label="Filtrar por estado"
          >
            <option value="all">Todos los estados</option>
            <option value="pendiente">Pendientes</option>
            <option value="en_revision">En revisión</option>
            <option value="resuelta">Resueltas</option>
            <option value="rechazada">Rechazadas</option>
          </select>
        </div>
      </div>

      {/* Stats summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          label="Total"
          value={pagination.total}
          icon={<MessageSquare className="h-5 w-5" />}
          color="blue"
        />
        <StatCard
          label="Pendientes"
          value={revisiones.filter((r) => r.estado === "pendiente").length}
          icon={<Clock className="h-5 w-5" />}
          color="amber"
        />
        <StatCard
          label="En revisión"
          value={revisiones.filter((r) => r.estado === "en_revision").length}
          icon={<AlertCircle className="h-5 w-5" />}
          color="blue"
        />
        <StatCard
          label="Resueltas"
          value={revisiones.filter((r) => r.estado === "resuelta").length}
          icon={<CheckCircle className="h-5 w-5" />}
          color="green"
        />
      </div>

      {/* Revisiones List */}
      <div className="bg-white border border-[#dedee8] rounded-xl overflow-hidden">
        {revisiones.length === 0 ? (
          <div className="p-8 text-center">
            <MessageSquare className="h-12 w-12 text-[#747487] mx-auto mb-3" />
            <p className="font-medium text-[#232334] mb-1">No hay solicitudes de revisión</p>
            <p className="text-sm text-[#747487]">
              {filters.estado !== "all" ? "Prueba cambiando el filtro de estado." : "Los alumnos podrán solicitar revisión una vez calificada su evaluación."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-[#f6f6fa] border-b border-[#dedee8]">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-[#747487] uppercase tracking-wider w-40">
                      Alumno
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-[#747487] uppercase tracking-wider">
                      Pregunta / Parte
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-[#747487] uppercase tracking-wider w-48">
                      Estado
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-[#747487] uppercase tracking-wider w-40">
                      Creado
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-[#747487] uppercase tracking-wider w-40">
                      Resuelto
                    </th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-[#747487] uppercase tracking-wider w-56">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dedee8]">
                  {revisiones
                    .filter((r) => {
                      if (filters.search) {
                        const s = filters.search.toLowerCase();
                        return (
                          r.alumno.usuario.nombre_completo.toLowerCase().includes(s) ||
                          r.alumno.usuario.correo.toLowerCase().includes(s) ||
                          r.pregunta.enunciado.toLowerCase().includes(s) ||
                          r.mensaje.toLowerCase().includes(s)
                        );
                      }
                      return true;
                    })
                    .map((revision) => (
                      <tr key={revision.id} className="hover:bg-[#fafafa] transition-colors">
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium text-sm text-[#232334]">
                              {revision.alumno.usuario.nombre_completo}
                            </p>
                            <p className="text-xs text-[#747487]">{revision.alumno.usuario.correo}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium text-sm text-[#232334] truncate max-w-[300px]">
                              P{revision.pregunta.orden}: {revision.pregunta.enunciado.slice(0, 60)}
                              {revision.pregunta.enunciado.length > 60 && "..."}
                            </p>
                            {revision.pregunta_parte && (
                              <p className="text-xs text-[#747487] flex items-center gap-1 mt-0.5">
                                <span className="px-1.5 py-0.5 text-[10px] bg-[#e0e0e0] rounded">
                                  {PARTE_TIPO_LABELS[revision.pregunta_parte.tipo] || revision.pregunta_parte.tipo}
                                </span>
                                {revision.pregunta_parte.enunciado && (
                                  <span className="truncate max-w-[250px]">
                                    — {revision.pregunta_parte.enunciado.slice(0, 40)}
                                    {revision.pregunta_parte.enunciado.length > 40 && "..."}
                                  </span>
                                )}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${ESTADO_COLORS[revision.estado]}`}>
                            {ESTADO_ICONS[revision.estado]} {ESTADO_LABELS[revision.estado]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-[#232334]">{formatDateTime(revision.creado_en)}</td>
                        <td className="px-4 py-3 text-sm text-[#232334]">{formatDateTime(revision.resuelto_en)}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {/* View message button */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => alert(`Mensaje del alumno:\n\n${revision.mensaje}`)}
                              className="text-[#6543ab] hover:text-[#533a92] hover:bg-[#f0eafb]"
                              aria-label="Ver mensaje"
                            >
                              <MessageSquare className="h-4 w-4" />
                            </Button>
                            {/* View response button */}
                            {(revision.respuesta_alumno || revision.codigo_respuesta) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedRevision(revision)}
                                className="text-[#6543ab] hover:text-[#533a92] hover:bg-[#f0eafb]"
                                aria-label="Ver respuesta"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            )}
                            {/* Estado transitions */}
                            {getNextEstados(revision.estado).length > 0 && (
                              <div className="flex items-center gap-1">
                                {getNextEstados(revision.estado).map((nextEstado) => (
                                  <Button
                                    key={nextEstado}
                                    variant={nextEstado === "resuelta" ? "primary" : nextEstado === "rechazada" ? "danger" : "secondary"}
                                    size="sm"
                                    onClick={() => handleEstadoChange(revision.id, nextEstado)}
                                    disabled={loading}
                                    className="text-xs"
                                  >
                                    {nextEstado === "en_revision" && "En revisión"}
                                    {nextEstado === "resuelta" && "Resolver"}
                                    {nextEstado === "rechazada" && "Rechazar"}
                                  </Button>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.total_pages > 1 && (
              <div className="px-4 py-3 border-t border-[#dedee8] flex items-center justify-between">
                <p className="text-sm text-[#747487]">
                  Mostrando {(pagination.page - 1) * pagination.limit + 1} - {Math.min(pagination.page * pagination.limit, pagination.total)} de {pagination.total}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}
                    disabled={pagination.page === 1 || loading}
                    icon={<ChevronLeft className="h-4 w-4" />}
                    aria-label="Página anterior"
                  />
                  <span className="px-3 py-1 text-sm font-medium text-[#232334] bg-white border border-[#dedee8] rounded-lg">
                    Página {pagination.page} de {pagination.total_pages}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}
                    disabled={pagination.page >= pagination.total_pages || loading}
                    icon={<ChevronRight className="h-4 w-4" />}
                    aria-label="Página siguiente"
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>

    {/* Response Detail Modal */}
    {selectedRevision && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="revision-detail-title">
        <div className="w-full max-w-3xl max-h-[80vh] bg-white rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-[#dedee8] bg-[#fafafa] sticky top-0">
            <div>
              <h2 id="revision-detail-title" className="font-semibold text-lg text-[#232334]">
                Respuesta: {selectedRevision.alumno.usuario.nombre_completo}
              </h2>
              <p className="text-sm text-[#747487]">P{selectedRevision.pregunta.orden} · {selectedRevision.pregunta.tipo === "cerrada" ? "Opción única" : "Respuesta abierta"}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedRevision(null)} aria-label="Cerrar">
              <XCircle className="h-5 w-5" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Pregunta */}
            <div className="bg-[#f6f6fa] border border-[#dedee8] rounded-xl p-4">
              <p className="font-medium text-sm text-[#232334] mb-1">Enunciado:</p>
              <p className="text-sm text-[#232334] whitespace-pre-wrap">{selectedRevision.pregunta.enunciado}</p>
              {selectedRevision.pregunta.codigo_inicial && (
                <div className="mt-3 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <Terminal className="h-3 w-3 text-[#747487]" />
                    <span className="font-medium text-[#747487]">Código inicial del docente:</span>
                    {selectedRevision.pregunta.editor_editable && (
                      <span className="px-1.5 py-0.5 text-[10px] bg-[#fef3c7] text-[#b45309] rounded">Editable por alumno</span>
                    )}
                  </div>
                  <pre className="p-3 bg-[#1e1e1e] text-[#d4d4d4] rounded-lg text-sm overflow-x-auto font-mono whitespace-pre-wrap max-h-48">
                    {selectedRevision.pregunta.codigo_inicial}
                  </pre>
                </div>
              )}
            </div>

            {/* Respuesta del alumno */}
            {selectedRevision.respuesta_alumno && (
              <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs mb-2">
                  <CheckCircle className="h-3 w-3 text-green-600" />
                  <span className="font-medium text-green-700">Respuesta de texto</span>
                </div>
                <pre className="text-sm whitespace-pre-wrap font-sans text-[#166534]">{selectedRevision.respuesta_alumno}</pre>
              </div>
            )}

            {/* Código del alumno */}
            {selectedRevision.codigo_respuesta && (
              <div className="bg-[#fef3c7] border border-[#fde68a] rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs mb-2">
                  <Terminal className="h-3 w-3 text-[#b45309]" />
                  <span className="font-medium text-[#b45309]">Código enviado por el alumno</span>
                </div>
                <pre className="p-3 bg-[#1e1e1e] text-[#d4d4d4] rounded-lg text-sm overflow-x-auto font-mono whitespace-pre-wrap max-h-80">
                  {selectedRevision.codigo_respuesta}
                </pre>
              </div>
            )}

            {(!selectedRevision.respuesta_alumno && !selectedRevision.codigo_respuesta) && (
              <div className="bg-[#fef2f2] border border-[#fecaca] rounded-xl p-4 text-center">
                <p className="text-sm text-red-700">El alumno no ha respondido a esta pregunta.</p>
              </div>
            )}

            {/* Mensaje de la solicitud */}
            <div className="bg-[#fafafa] border border-[#dedee8] rounded-xl p-4">
              <p className="font-medium text-sm text-[#232334] mb-1">Mensaje del alumno:</p>
              <p className="text-sm text-[#747487] whitespace-pre-wrap">{selectedRevision.mensaje}</p>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  const colorClasses: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600",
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