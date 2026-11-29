"use client";

import { useState, useCallback } from "react";
import { useExamContext } from "./ExamRendirClient";
import { useTelemetryContext } from "./TelemetryProvider";
import { MonacoEditorQuestion } from "./MonacoEditorQuestion";
import { TextareaQuestion } from "./TextareaQuestion";
import { RadioQuestion } from "./RadioQuestion";
import { formatTime } from "./QuestionTimer";
import type { Intento, TelemetryEvent, RespuestaGuardada } from "./types";

// Legacy response structure with partes
interface RespuestaGuardadaLegacy extends RespuestaGuardada {
  partes?: Record<string, RespuestaParteLegacy>;
}

// Legacy types for backward compatibility with existing multi_parte questions
interface PreguntaParteLegacy {
  id: string;
  tipo: "codigo" | "explicacion" | "texto" | "opcion_unica";
  orden: number;
  enunciado?: string;
  requerido: boolean;
  opciones?: { id: string; texto: string; orden: number }[];
}

interface PreguntaLegacy {
  id: string;
  tipo: "multi_parte";
  enunciado: string;
  imagen_url: string | null;
  tiempo_segundos: number;
  orden: number;
  opciones: { id: string; texto: string; orden: number }[];
  partes?: PreguntaParteLegacy[];
}

interface RespuestaParteLegacy {
  respuesta: string;
  tiempo_segundos: number;
  eventos: TelemetryEvent[];
  respondida_en: string;
}

interface MultiPartQuestionProps {
  pregunta: PreguntaLegacy;
  respuestaActual: string;
  partesRespondidas?: Record<string, { respuesta: string; tiempo_segundos: number; eventos: TelemetryEvent[] }>;
}

interface ParteRendererProps {
  parte: PreguntaParteLegacy;
  preguntaId: string;
  respuestaActual: string;
  tiempoInicial: number;
  onSave: (parteId: string, respuesta: string, tiempoSegundos: number, eventos: TelemetryEvent[]) => void;
  onTelemetryEvent: (event: TelemetryEvent) => void;
  activeTab: number;
  parteIndex: number;
}

function ParteRenderer({ 
  parte, 
  preguntaId, 
  respuestaActual, 
  tiempoInicial, 
  onSave, 
  onTelemetryEvent,
  activeTab,
  parteIndex
}: ParteRendererProps) {
  const { addEvent } = useTelemetryContext();

  // Para telemetría, usamos el preguntaId de la pregunta principal
  const telemetryEvent = useCallback((event: TelemetryEvent) => {
    addEvent({ ...event, pregunta_id: preguntaId });
    onTelemetryEvent(event);
  }, [addEvent, onTelemetryEvent, preguntaId]);

  // No renderizar si no es la tab activa
  if (activeTab !== parteIndex) {
    return null;
  }

  if (parte.tipo === "codigo") {
    return (
      <MonacoEditorQuestion
        pregunta={{ ...parte, enunciado: parte.enunciado || "", tipo: "abierta_codigo" } as any}
        respuestaActual={respuestaActual}
        parteId={parte.id}
        onSave={onSave}
        onTelemetryEvent={telemetryEvent}
        tiempoInicial={tiempoInicial}
      />
    );
  }

  if (parte.tipo === "explicacion" || parte.tipo === "texto") {
    return (
      <TextareaQuestion
        pregunta={{ ...parte, enunciado: parte.enunciado || "", tipo: "abierta_texto" } as any}
        respuestaActual={respuestaActual}
        parteId={parte.id}
        onSave={onSave}
        onTelemetryEvent={telemetryEvent}
        tiempoInicial={tiempoInicial}
        placeholder={parte.enunciado || "Escribe tu respuesta aquí..."}
        rows={6}
        minHeight="120px"
      />
    );
  }

  if (parte.tipo === "opcion_unica" && parte.opciones) {
    return (
      <RadioQuestion
        pregunta={{ ...parte, opciones: parte.opciones, tipo: "cerrada" } as any}
        respuestaActual={respuestaActual}
        parteId={parte.id}
        onSave={onSave}
        onTelemetryEvent={telemetryEvent}
        namePrefix={`parte-${parte.id}`}
      />
    );
  }

  return <div className="text-[var(--color-danger)] text-sm">Tipo de parte no soportado: {parte.tipo}</div>;
}

export function MultiPartQuestion({ pregunta, respuestaActual, partesRespondidas = {} }: MultiPartQuestionProps) {
  const { setIntento, intento } = useExamContext();
  const { addEvent } = useTelemetryContext();
  const [activeTab, setActiveTab] = useState(0);
  const [tiempoTotal, setTiempoTotal] = useState(0);

  const partes = pregunta.partes || [];
  const totalPartes = partes.length;

  // Calcular tiempo total de todas las partes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const calculateTotalTime = useCallback(() => {
    let total = 0;
    for (const parte of partes) {
      const respuestaGuardada = intento.respuestas[pregunta.id] as RespuestaGuardadaLegacy | undefined;
      const saved = partesRespondidas[parte.id] || respuestaGuardada?.partes?.[parte.id];
      total += saved?.tiempo_segundos || 0;
    }
    setTiempoTotal(total);
  }, [partesRespondidas, intento.respuestas[pregunta.id], partes]);

  calculateTotalTime();

  const handleSaveParte = useCallback((parteId: string, respuesta: string, tiempoSegundos: number, eventos: TelemetryEvent[]) => {
    const newRespuestas = { ...intento.respuestas };
    const respuestaGuardada = newRespuestas[pregunta.id] as RespuestaGuardadaLegacy | undefined;
    const preguntaRespuesta = respuestaGuardada || { 
      partes: {}, 
      tiempo_segundos: 0, 
      eventos: [], 
      respondida_en: new Date().toISOString() 
    };
    
    preguntaRespuesta.partes = {
      ...preguntaRespuesta.partes,
      [parteId]: { respuesta, tiempo_segundos: tiempoSegundos, eventos, respondida_en: new Date().toISOString() }
    };
    
    // Recalcular tiempo total
    preguntaRespuesta.tiempo_segundos = Object.values(preguntaRespuesta.partes).reduce((sum, p) => sum + p.tiempo_segundos, 0);
    preguntaRespuesta.eventos = Object.values(preguntaRespuesta.partes).flatMap(p => p.eventos);
    preguntaRespuesta.respondida_en = new Date().toISOString();

    newRespuestas[pregunta.id] = preguntaRespuesta;
    setIntento((prev: Intento) => ({ ...prev, respuestas: newRespuestas }));
  }, [pregunta.id, intento.respuestas, setIntento]);

  const handleTelemetryEvent = useCallback((event: TelemetryEvent) => {
    addEvent({ ...event, pregunta_id: pregunta.id });
  }, [addEvent, pregunta.id]);

  const yaRespondida = partes.every(p => {
    const respuestaGuardada = intento.respuestas[pregunta.id] as RespuestaGuardadaLegacy | undefined;
    const saved = partesRespondidas[p.id] || respuestaGuardada?.partes?.[p.id];
    return saved?.respuesta && saved.respuesta.trim() !== "";
  });

  return (
    <div className="space-y-4">
      {/* Tabs de partes */}
      <div className="flex gap-1 border-b border-[var(--color-border)]" role="tablist">
        {partes.map((parte, idx) => {
          const respuestaGuardada = intento.respuestas[pregunta.id] as RespuestaGuardadaLegacy | undefined;
          const saved = partesRespondidas[parte.id] || respuestaGuardada?.partes?.[parte.id];
          const respondida = saved?.respuesta && saved.respuesta.trim() !== "";
          const label = parte.enunciado || (parte.tipo === "codigo" ? "Código" : parte.tipo === "explicacion" ? "Explicación" : "Respuesta");
          
          return (
            <button
              key={parte.id}
              onClick={() => setActiveTab(idx)}
              role="tab"
              aria-selected={activeTab === idx}
              className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-all ${
                activeTab === idx
                  ? "bg-white text-[var(--color-primary)] border-b-2 border-[var(--color-primary)]"
                  : respondida
                  ? "text-[var(--color-success)] hover:bg-[var(--color-success-bg)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-background)]"
              }`}
            >
              {idx + 1}. {label}
              {respondida && <span className="ml-1 text-xs text-[var(--color-success)]">✓</span>}
            </button>
          );
        })}
      </div>

      {/* Contenido de la parte activa */}
      <div className="p-4 bg-[var(--color-background)] rounded-b-lg" role="tabpanel">
        {partes.map((parte, idx) => {
            const respuestaGuardada = intento.respuestas[pregunta.id] as RespuestaGuardadaLegacy | undefined;
            return (
              <ParteRenderer
                key={parte.id}
                parte={parte}
                preguntaId={pregunta.id}
                respuestaActual={partesRespondidas[parte.id]?.respuesta || respuestaGuardada?.partes?.[parte.id]?.respuesta || ""}
                tiempoInicial={partesRespondidas[parte.id]?.tiempo_segundos || respuestaGuardada?.partes?.[parte.id]?.tiempo_segundos || 0}
                onSave={handleSaveParte}
                onTelemetryEvent={handleTelemetryEvent}
                activeTab={activeTab}
                parteIndex={idx}
              />
            );
          })}
      </div>

      {/* Indicador de tiempo total */}
      <p className="font-normal text-xs text-[var(--color-text-muted)] text-right">
        Tiempo total en esta pregunta: {formatTime(tiempoTotal)}
      </p>

      {/* Navegación entre partes */}
      {totalPartes > 1 && (
        <div className="flex justify-between pt-2">
          <button
            onClick={() => setActiveTab(prev => Math.max(0, prev - 1))}
            disabled={activeTab === 0}
            className="px-3 py-1 text-sm border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] hover:bg-[var(--color-background)] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ← Parte anterior
          </button>
          <button
            onClick={() => setActiveTab(prev => Math.min(totalPartes - 1, prev + 1))}
            disabled={activeTab === totalPartes - 1}
            className="px-3 py-1 text-sm border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] hover:bg-[var(--color-background)] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Siguiente parte →
          </button>
        </div>
      )}
    </div>
  );
}