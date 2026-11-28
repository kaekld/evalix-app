"use client";

import { useState, useEffect } from "react";
import { Modal, ModalFooter } from "@/components/ui";
import { Button } from "@/components/ui";
import { CheckCircle, AlertCircle, Clock, Award, Star, MessageSquare, X, Send } from "lucide-react";
import { EvaluacionWithIntento } from "./types";

interface CalificacionResumen {
  intento_id: string;
  alumno_id: string;
  evaluacion_id: string;
  puntaje_total: number;
  max_puntaje_total: number;
  porcentaje: number;
  preguntas_calificadas: number;
  partes_calificadas: number;
}

interface CalificacionDetalle {
  id: string;
  pregunta_id: string;
  pregunta_parte_id: string | null;
  puntaje: number;
  max_puntaje: number;
  comentario: string | null;
  creado_en: string;
  pregunta: {
    id: string;
    enunciado: string;
    tipo: string;
    orden: number;
  };
  pregunta_parte: {
    id: string;
    tipo: string;
    enunciado: string | null;
    orden: number;
  } | null;
}

interface CalificacionesResponse {
  resumen: CalificacionResumen[];
  detalle: CalificacionDetalle[] | null;
  publicada: boolean;
}

interface ResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: EvaluacionWithIntento;
}

export default function ResultModal({
  isOpen,
  onClose,
  exam,
}: ResultModalProps) {
  const { evaluacion, intento } = exam;
  const [calificacionesPublicadas, setCalificacionesPublicadas] = useState(false);
  const [calificaciones, setCalificaciones] = useState<CalificacionesResponse | null>(null);
  const [loadingCalificaciones, setLoadingCalificaciones] = useState(false);
  const [revisionRequest, setRevisionRequest] = useState<{
    open: boolean;
    preguntaId: string;
    preguntaParteId: string | null;
    preguntaEnunciado: string;
    parteEnunciado: string | null;
    tipo: string;
  } | null>(null);
  const [revisionMessage, setRevisionMessage] = useState("");
  const [sendingRevision, setSendingRevision] = useState(false);

  const formatDateTime = (iso: string | null | undefined) => {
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

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const getPorcentajeColor = (porcentaje: number) => {
    if (porcentaje >= 70) return "text-green-600 bg-green-50";
    if (porcentaje >= 50) return "text-amber-600 bg-amber-50";
    return "text-red-600 bg-red-50";
  };

  const getEstadoColor = (puntaje: number, maxPuntaje: number) => {
    const pct = maxPuntaje > 0 ? (puntaje / maxPuntaje) * 100 : 0;
    if (pct >= 70) return "bg-green-100 text-green-700";
    if (pct >= 50) return "bg-amber-100 text-amber-700";
    return "bg-red-100 text-red-700";
  };

  const handleOpenRevisionRequest = (
    preguntaId: string,
    preguntaParteId: string | null,
    preguntaEnunciado: string,
    parteEnunciado: string | null,
    tipo: string
  ) => {
    setRevisionRequest({
      open: true,
      preguntaId,
      preguntaParteId,
      preguntaEnunciado,
      parteEnunciado,
      tipo,
    });
    setRevisionMessage("");
  };

  const handleCloseRevisionRequest = () => {
    setRevisionRequest(null);
    setRevisionMessage("");
  };

  const handleSendRevisionRequest = async () => {
    if (!revisionRequest || !revisionMessage.trim() || !intento) return;
    setSendingRevision(true);
    try {
      const res = await fetch(`/api/alumno/examenes/${evaluacion.id}/solicitud-revision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intento_id: intento.id,
          pregunta_id: revisionRequest.preguntaId,
          pregunta_parte_id: revisionRequest.preguntaParteId,
          mensaje: revisionMessage.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al enviar solicitud");
      }
      alert("Solicitud de revisión enviada correctamente. El docente la revisará pronto.");
      handleCloseRevisionRequest();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      alert(message);
    } finally {
      setSendingRevision(false);
    }
  };

  // Fetch publication status and grades when modal opens
  useEffect(() => {
    if (!isOpen || !intento) return;

    const fetchData = async () => {
      setLoadingCalificaciones(true);
      try {
        // Check if grades are published for this evaluation
        const pubRes = await fetch(`/api/alumno/calificaciones?evaluacion_id=${evaluacion.id}&intento_id=${intento.id}`);
        const pubData: CalificacionesResponse = await pubRes.json();
        setCalificacionesPublicadas(pubData.publicada || false);
        if (pubData.publicada) {
          setCalificaciones(pubData);
        }
      } catch (err) {
        console.error(err);
        setCalificacionesPublicadas(false);
      } finally {
        setLoadingCalificaciones(false);
      }
    };

    fetchData();
  }, [isOpen, evaluacion.id, intento?.id]);

  if (!isOpen) return null;

  const resumen = calificaciones?.resumen?.[0];
  const detalle = calificaciones?.detalle || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="Resultado de evaluación"
      description={evaluacion.titulo}
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      }
    >
      <div className="px-6 pb-6 space-y-5 max-h-[70vh] overflow-y-auto">
        {evaluacion.descripcion && (
          <div className="bg-[var(--color-background)] rounded-lg p-4 border border-[#dedee8]">
            <p className="font-normal text-sm text-[#747487]">{evaluacion.descripcion}</p>
          </div>
        )}

        <div className="bg-white border border-[#dedee8] rounded-xl p-5 space-y-4">
          <h4 className="font-semibold text-base text-[#232334] flex items-center gap-2">
            <svg className="w-5 h-5 text-[#336647]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Información del intento
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="bg-[#f6f6fa] rounded-lg p-4">
              <p className="text-[#747487] mb-1">Estado</p>
              <p className="font-semibold text-[#336647">Completado</p>
            </div>
            <div className="bg-[#f6f6fa] rounded-lg p-4">
              <p className="text-[#747487] mb-1">Iniciado</p>
              <p className="font-medium text-[#232334]">{formatDateTime(intento?.iniciado_en)}</p>
            </div>
            <div className="bg-[#f6f6fa] rounded-lg p-4">
              <p className="text-[#747487] mb-1">Finalizado</p>
              <p className="font-medium text-[#232334]">{formatDateTime(intento?.completado_en)}</p>
            </div>
            <div className="bg-[#f6f6fa] rounded-lg p-4">
              <p className="text-[#747487] mb-1">Duración configurada</p>
              <p className="font-medium text-[#232334]">{evaluacion.tiempo_examen} minutos</p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#dedee8] rounded-xl p-5 space-y-4">
          <h4 className="font-semibold text-base text-[#232334] flex items-center gap-2">
            <svg className="w-5 h-5 text-[#6543ab]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Detalles de la evaluación
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[#747487] mb-1">Período</p>
              <p className="font-medium text-[#232334]">
                {formatDate(evaluacion.fecha_inicio)} - {formatDate(evaluacion.fecha_fin)}
              </p>
            </div>
            <div>
              <p className="text-[#747487] mb-1">Tipo de orden</p>
              <p className="font-medium text-[#232334]">{evaluacion.orden_aleatorio ? "Aleatorio" : "Secuencial"}</p>
            </div>
          </div>
        </div>

        {/* Calificación Section */}
        <div className="bg-white border border-[#dedee8] rounded-xl p-5 space-y-4">
          <h4 className="font-semibold text-base text-[#232334] flex items-center gap-2">
            <Award className="w-5 h-5 text-[#6543ab]" />
            Calificación
          </h4>

          {loadingCalificaciones && (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6543ab]" />
              <span className="ml-3 text-[#747487]">Cargando calificación...</span>
            </div>
          )}

          {!loadingCalificaciones && !calificacionesPublicadas && (
            <div className="bg-[#fef3f2] border border-[#f5c6c6] rounded-xl p-5">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0" />
                <div>
                  <p className="font-medium text-red-700">Calificación no publicada aún</p>
                  <p className="text-sm text-red-600 mt-1">
                    El docente aún no ha publicado las calificaciones de esta evaluación.
                    Recibirás una notificación cuando estén disponibles.
                  </p>
                </div>
              </div>
            </div>
          )}

          {!loadingCalificaciones && calificacionesPublicadas && resumen && (
            <div className="space-y-5">
              {/* Total Score Card */}
              <div className={`rounded-xl p-6 border ${getPorcentajeColor(resumen.porcentaje)}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium opacity-80">Puntuación total</p>
                    <p className="text-3xl font-bold mt-1">
                      {resumen.puntaje_total.toFixed(1)} / {resumen.max_puntaje_total.toFixed(1)}
                    </p>
                    <p className="text-lg font-semibold mt-1">
                      {resumen.porcentaje.toFixed(1)}%
                    </p>
                  </div>
                  <div className="text-right">
                    <Star className="w-10 h-10 opacity-50" fill="currentColor" />
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-4 text-center text-sm">
                  <div>
                    <p className="font-semibold opacity-90">{resumen.preguntas_calificadas}</p>
                    <p className="opacity-70">Preguntas calificadas</p>
                  </div>
                  <div>
                    <p className="font-semibold opacity-90">{resumen.partes_calificadas}</p>
                    <p className="opacity-70">Partes evaluadas</p>
                  </div>
                  <div>
                    <p className="font-semibold opacity-90">
                      {resumen.max_puntaje_total > 0 
                        ? ((resumen.puntaje_total / resumen.max_puntaje_total) * 10).toFixed(1)
                        : "—"}
                    </p>
                    <p className="opacity-70">Nota sobre 10</p>
                  </div>
                </div>
              </div>

              {/* Breakdown by question */}
              {detalle.length > 0 && (
                <div>
                  <h5 className="font-medium text-sm text-[#232334] mb-3 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-[#6543ab]" />
                    Desglose por pregunta
                  </h5>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {detalle.map((calif) => {
                      const pct = calif.max_puntaje > 0 ? (calif.puntaje / calif.max_puntaje) * 100 : 0;
                      const isParte = calif.pregunta_parte !== null;
                      const preguntaTipo = calif.pregunta.tipo;
                      const esAbierta = preguntaTipo === "abierta" || preguntaTipo === "texto" || preguntaTipo === "explicacion" || preguntaTipo === "codigo";
                      const yaEsCorrecta = pct >= 100;
                      return (
                        <div
                          key={`${calif.pregunta_id}-${calif.pregunta_parte_id || 'total'}`}
                          className="bg-[#fafafa] border border-[#dedee8] rounded-lg p-3"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 bg-[#6543ab] text-white text-xs font-medium rounded">
                                P{calif.pregunta.orden}
                              </span>
                              <span className="font-medium text-sm text-[#232334]">
                                {isParte ? `${calif.pregunta.enunciado} - ${calif.pregunta_parte?.enunciado || calif.pregunta_parte?.tipo || ""}` : calif.pregunta.enunciado}
                              </span>
                              {esAbierta && (
                                <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded">Abierta</span>
                              )}
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getEstadoColor(calif.puntaje, calif.max_puntaje)}`}>
                              {calif.puntaje.toFixed(1)} / {calif.max_puntaje.toFixed(1)} ({pct.toFixed(0)}%)
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            {calif.comentario && (
                              <p className="text-xs text-[#747487] italic">"{calif.comentario}"</p>
                            )}
                            {esAbierta && !yaEsCorrecta && (
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={<MessageSquare className="h-3.5 w-3.5" />}
                                onClick={() => handleOpenRevisionRequest(
                                  calif.pregunta_id,
                                  calif.pregunta_parte_id,
                                  calif.pregunta.enunciado,
                                  calif.pregunta_parte?.enunciado || null,
                                  preguntaTipo
                                )}
                                className="text-[#6543ab] hover:bg-[#f0f0f5]"
                              >
                                Solicitar revisión
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal Solicitud de Revisión */}
      {revisionRequest && (
        <Modal
          isOpen={true}
          onClose={handleCloseRevisionRequest}
          size="sm"
          title="Solicitar revisión de respuesta"
          description={`Pregunta P${revisionRequest.preguntaEnunciado.includes("P") ? revisionRequest.preguntaEnunciado.match(/P\d+/)?.[0] || revisionRequest.preguntaEnunciado : "Pregunta"} ${revisionRequest.tipo}`}
        >
          <ModalFooter>
            <Button variant="ghost" onClick={handleCloseRevisionRequest}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              disabled={sendingRevision}
              onClick={handleSendRevisionRequest}
            >
              {sendingRevision ? "Enviando..." : "Enviar solicitud"}
            </Button>
          </ModalFooter>
          <div className="px-6 pb-6 space-y-4">
            <p className="text-sm text-[#232334] mb-4">
              El docente revisará tu solicitud y actualizará la calificación si considera pertinente. Por favor, explica por qué crees que tu respuesta merece una revisión.
            </p>
            <textarea
              rows={4}
              placeholder="Escribe tu justificación..."
              className="w-full px-3 py-2 border border-[#dedee8] rounded-lg text-sm text-[#232334] focus:outline-none focus:ring-2 focus:ring-[#6543ab] resize-y"
              value={revisionMessage}
              onChange={(e) => setRevisionMessage(e.target.value)}
            ></textarea>
            {revisionMessage.trim().length > 0 && (
              <p className="text-xs text-[#6543ab]">
                {revisionMessage.length} caracteres
              </p>
            )}
          </div>
        </Modal>
      )}
    </Modal>
  );
}
