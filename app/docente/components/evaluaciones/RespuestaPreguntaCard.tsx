"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, CheckCircle, XCircle, Clock, Code, FileText, RefreshCw, Terminal } from "lucide-react";
import { Button } from "@/components/ui";
import { ESTADO_COLORS, ESTADO_ICONS, ESTADO_LABELS } from "./types";
import type { RespuestaCalificada, TelemetriaEvento, EstadoRespuesta } from "./types";

interface RespuestaPreguntaCardProps {
  respuesta: RespuestaCalificada;
  eventos: TelemetriaEvento[];
  onActualizarEstado: (preguntaId: string, estado: EstadoRespuesta) => Promise<void>;
  isUpdating?: boolean;
}

const TIPO_LABELS: Record<string, string> = {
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

const SEVERIDAD_COLORS: Record<string, string> = {
  alta: "bg-red-100 text-red-700 border-red-200",
  media: "bg-amber-100 text-amber-700 border-amber-200",
  baja: "bg-gray-100 text-gray-700 border-gray-200",
};

const ESTADO_OPCIONES: { value: EstadoRespuesta; label: string }[] = [
  { value: "correcta", label: "Correcta" },
  { value: "incorrecta", label: "Incorrecta" },
  { value: "pendiente", label: "Pendiente" },
];

const ESTADO_BG: Record<EstadoRespuesta, string> = {
  correcta: "bg-green-50 border-green-200",
  incorrecta: "bg-red-50 border-red-200",
  pendiente: "bg-amber-50 border-amber-200",
};

const ESTADO_THEME: Record<EstadoRespuesta, {
  headerBg: string;
  headerBorder: string;
  answerBg: string;
  answerBorder: string;
  expandBg: string;
  expandHover: string;
  expandBorder: string;
  textPrimary: string;
  textSecondary: string;
}> = {
  correcta: {
    headerBg: "bg-green-50",
    headerBorder: "border-green-200",
    answerBg: "bg-green-25",
    answerBorder: "border-green-100",
    expandBg: "bg-green-50",
    expandHover: "hover:bg-green-100",
    expandBorder: "border-green-200",
    textPrimary: "text-green-800",
    textSecondary: "text-green-600",
  },
  incorrecta: {
    headerBg: "bg-red-50",
    headerBorder: "border-red-200",
    answerBg: "bg-red-25",
    answerBorder: "border-red-100",
    expandBg: "bg-red-50",
    expandHover: "hover:bg-red-100",
    expandBorder: "border-red-200",
    textPrimary: "text-red-800",
    textSecondary: "text-red-600",
  },
  pendiente: {
    headerBg: "bg-amber-50",
    headerBorder: "border-amber-200",
    answerBg: "bg-amber-25",
    answerBorder: "border-amber-100",
    expandBg: "bg-amber-50",
    expandHover: "hover:bg-amber-100",
    expandBorder: "border-amber-200",
    textPrimary: "text-amber-800",
    textSecondary: "text-amber-600",
  },
};

export function RespuestaPreguntaCard({ respuesta, eventos, onActualizarEstado, isUpdating }: RespuestaPreguntaCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [localEstado, setLocalEstado] = useState<EstadoRespuesta>(respuesta.estado);

  const handleEstadoChange = async (nuevoEstado: EstadoRespuesta) => {
    if (nuevoEstado === respuesta.estado) return;
    setLocalEstado(nuevoEstado);
    try {
      await onActualizarEstado(respuesta.pregunta_id, nuevoEstado);
    } catch {
      setLocalEstado(respuesta.estado); // Revert on error
    }
  };

  const formatoTiempo = (segundos: number) => {
    if (!segundos) return "—";
    const m = Math.floor(segundos / 60);
    const s = segundos % 60;
    return `${m}m ${s}s`;
  };

  const eventosPregunta = eventos.filter(e => e.pregunta_id === respuesta.pregunta_id);
  const alertasAltas = eventosPregunta.filter(e => e.severidad === "alta").length;
  const alertasMedias = eventosPregunta.filter(e => e.severidad === "media").length;
  const alertasBajas = eventosPregunta.filter(e => e.severidad === "baja").length;

  const maxSeveridad = alertasAltas > 0 ? "alta" : alertasMedias > 0 ? "media" : "baja";
  const theme = ESTADO_THEME[localEstado];

  return (
    <div className={`rounded-xl overflow-hidden border ${ESTADO_BG[localEstado]}`}>
      {/* Header de la pregunta */}
      <div className={`p-4 ${theme.headerBg} border-b ${theme.headerBorder}`}>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <div className="flex items-center gap-3 flex-wrap mb-2">
              <span className="px-2 py-1 bg-[#6543ab] text-white text-xs font-medium rounded">
                P{respuesta.pregunta_orden}
              </span>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${maxSeveridad === "alta" ? "bg-red-50 border-red-200 text-red-700" : maxSeveridad === "media" ? "bg-amber-50 border-amber-200 text-amber-700" : "bg-gray-50 border-gray-200 text-gray-700"}`}>
                {alertasAltas > 0 && <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-red-500" />{alertasAltas} alta</span>}
                {alertasMedias > 0 && <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" />{alertasMedias} media</span>}
                {alertasBajas > 0 && <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-gray-400" />{alertasBajas} baja</span>}
                {eventosPregunta.length === 0 && <span className="text-gray-500">Sin eventos</span>}
              </span>
              {respuesta.fue_modificada && (
                <span title="Calificación modificada manualmente" className="text-[#6543ab]">
                  <RefreshCw className="h-3.5 w-3.5" />
                </span>
              )}
              {respuesta.es_auto_calificada && !respuesta.fue_modificada && (
                <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded">Auto</span>
              )}
            </div>
            <p className="font-medium text-sm text-[#232334]">{respuesta.pregunta_enunciado}</p>
            <p className="text-xs text-[#747487] mt-1">
              Tipo: {respuesta.pregunta_tipo === "cerrada" ? "Opción única" : respuesta.pregunta_tipo === "codigo" ? "Solo código" : "Abierta"} • Tiempo: {formatoTiempo(respuesta.tiempo_segundos)}
            </p>
          </div>

          {/* Selector de estado */}
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={localEstado}
              onChange={(e) => handleEstadoChange(e.target.value as EstadoRespuesta)}
              disabled={isUpdating}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg border focus:outline-none focus:ring-2 focus:ring-[#6543ab] focus:border-transparent transition-shadow appearance-none bg-white cursor-pointer ${
                localEstado === "correcta" ? "border-green-300 text-green-700" :
                localEstado === "incorrecta" ? "border-red-300 text-red-700" :
                "border-amber-300 text-amber-700"
              }`}
            >
              {ESTADO_OPCIONES.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Respuesta del alumno */}
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs">
          <span className={`font-medium ${theme.textPrimary}`}>Respuesta:</span>
          {respuesta.respondida_en && (
            <span className={theme.textSecondary}>{new Date(respuesta.respondida_en).toLocaleString("es-ES")}</span>
          )}
        </div>

        {respuesta.pregunta_tipo === "cerrada" ? (
          <div className="space-y-3">
            <div className={`p-3 ${theme.answerBg} border ${theme.answerBorder} rounded-lg`}>
              {respuesta.opcion_seleccionada_id ? (
                <div className="space-y-2">
                  <p className={`text-sm font-medium ${theme.textPrimary}`}>
                    Opción seleccionada:{" "}
                    <span className="font-normal">
                      {respuesta.opcion_seleccionada_texto || respuesta.opcion_seleccionada_id}
                    </span>
                  </p>
                  {respuesta.opciones && respuesta.opciones.length > 0 && (
                    <ul className="space-y-1 pt-1">
                      {respuesta.opciones.map((op) => {
                        const elegida = op.id === respuesta.opcion_seleccionada_id;
                        return (
                          <li
                            key={op.id}
                            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-xs border ${
                              elegida
                                ? op.es_correcta
                                  ? "bg-green-100/70 border-green-300 text-green-900 font-medium"
                                  : "bg-red-100/70 border-red-300 text-red-900 font-medium"
                                : op.es_correcta
                                ? "bg-white/80 border-green-200 text-green-800"
                                : "bg-white/50 border-transparent text-[#747487]"
                            }`}
                          >
                            <span>{op.texto}</span>
                            <span className="shrink-0 flex items-center gap-1.5">
                              {elegida && (
                                <span className="px-1.5 py-0.5 rounded bg-white/80 text-[11px]">
                                  Elegida
                                </span>
                              )}
                              {op.es_correcta && (
                                <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 text-[11px]">
                                  Correcta
                                </span>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[#747487] italic">No respondida</p>
              )}
            </div>
            {respuesta.codigo_respuesta && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <Terminal className="h-3 w-3 text-[#747487]" />
                  <span className="font-medium text-[#747487]">Código enviado por el alumno:</span>
                </div>
                <pre className={`p-3 bg-[#f6f6fa] text-[#232334] border border-[#dedee8] rounded-lg text-sm overflow-x-auto font-mono whitespace-pre-wrap max-h-64`}>
                  {respuesta.codigo_respuesta}
                </pre>
              </div>
            )}
          </div>
        ) : respuesta.pregunta_tipo === "codigo" ? (
          <div className="space-y-3">
            <div className={`p-3 ${theme.answerBg} border ${theme.answerBorder} rounded-lg min-h-[60px]`}>
              {respuesta.codigo_respuesta ? (
                <pre className={`text-sm whitespace-pre-wrap font-mono ${theme.textPrimary}`}>{respuesta.codigo_respuesta}</pre>
              ) : (
                <p className={`text-sm italic ${theme.textSecondary}`}>No respondida</p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className={`p-3 ${theme.answerBg} border ${theme.answerBorder} rounded-lg min-h-[60px]`}>
              {respuesta.respuesta_alumno ? (
                <pre className={`text-sm whitespace-pre-wrap font-sans ${theme.textPrimary}`}>{respuesta.respuesta_alumno}</pre>
              ) : (
                <p className={`text-sm italic ${theme.textSecondary}`}>No respondida</p>
              )}
            </div>
            {respuesta.codigo_respuesta && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <Terminal className="h-3 w-3 text-[#747487]" />
                  <span className="font-medium text-[#747487]">Código enviado por el alumno:</span>
                </div>
                <pre className={`p-3 bg-[#f6f6fa] text-[#232334] border border-[#dedee8] rounded-lg text-sm overflow-x-auto font-mono whitespace-pre-wrap max-h-64`}>
                  {respuesta.codigo_respuesta}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Telemetría expandible */}
      {eventosPregunta.length > 0 && (
        <div className={`border-t ${theme.expandBorder}`}>
          <button
            onClick={() => setExpanded(!expanded)}
            className={`w-full px-4 py-3 ${theme.expandBg} ${theme.expandHover} flex items-center justify-between text-sm font-medium transition-colors ${theme.textPrimary}`}
            aria-expanded={expanded}
          >
            <span className="flex items-center gap-2">
              <Code className="h-4 w-4" />
              Ver timeline de telemetría ({eventosPregunta.length} eventos)
            </span>
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {expanded && (
            <div className="p-4 space-y-2 max-h-60 overflow-y-auto">
              {eventosPregunta.map((e) => (
                <div
                  key={e.id}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg border ${SEVERIDAD_COLORS[e.severidad]}`}
                >
                  <span className="text-xs font-mono text-[#747487] w-20 shrink-0">
                    {new Date(e.creado_en).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </span>
                  <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-white/50">
                    {TIPO_LABELS[e.evento_type] || e.evento_type}
                  </span>
                  <span className="text-xs text-[#232334] flex-1 truncate">
                    {e.payload?.preview ? `Preview: ${e.payload.preview}` : e.payload?.longitud ? `Longitud: ${e.payload.longitud} chars` : JSON.stringify(e.payload).slice(0, 100)}
                  </span>
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${SEVERIDAD_COLORS[e.severidad]}`}>
                    {e.severidad}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}