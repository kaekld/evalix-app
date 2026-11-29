"use client";

import { useState, useEffect, useCallback } from "react";
import { useExamContext } from "./ExamRendirClient";
import { useTelemetryContext } from "./TelemetryProvider";
import type { Pregunta, Intento, TelemetryEvent } from "./types";

interface TextareaQuestionProps {
  pregunta: Pregunta;
  respuestaActual: string;
  // Optional props for multi-part integration
  parteId?: string;
  onSave?: (parteId: string, respuesta: string, tiempoSegundos: number, eventos: TelemetryEvent[]) => void;
  onTelemetryEvent?: (event: TelemetryEvent) => void;
  tiempoInicial?: number;
  placeholder?: string;
  rows?: number;
  minHeight?: string;
}

export function TextareaQuestion({ 
  pregunta, 
  respuestaActual, 
  parteId,
  onSave,
  onTelemetryEvent,
  tiempoInicial = 0,
  placeholder = "Escribe tu respuesta aquí...",
  rows = 8,
  minHeight = "150px"
}: TextareaQuestionProps) {
  const { setIntento, intento } = useExamContext();
  const { monacoHandlers } = useTelemetryContext();
  const [localValue, setLocalValue] = useState(respuestaActual);
  const [tiempoSegundos, setTiempoSegundos] = useState(tiempoInicial);

  // Determine preguntaId for telemetry
  const telemetryPreguntaId = parteId || pregunta.id;

  useEffect(() => {
    setLocalValue(respuestaActual);
  }, [respuestaActual]);

  useEffect(() => {
    const interval = setInterval(() => setTiempoSegundos((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value;
      setLocalValue(value);
    },
    []
  );

  const handleBlur = useCallback(() => {
    if (parteId && onSave) {
      onSave(parteId, localValue, tiempoSegundos, []);
    } else {
      const newRespuestas = { ...intento.respuestas };
      newRespuestas[pregunta.id] = {
        ...intento.respuestas[pregunta.id],
        respuesta: localValue,
        tiempo_segundos: tiempoSegundos,
        eventos: [],
        respondida_en: new Date().toISOString(),
      };
      setIntento((prev: Intento) => ({ ...prev, respuestas: newRespuestas }));
    }
  }, [parteId, onSave, pregunta.id, localValue, tiempoSegundos, setIntento, intento]);

  return (
    <div className="space-y-3">
      <textarea
        value={localValue}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        className="w-full p-4 border border-[var(--color-border)] rounded-lg bg-white text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent resize-y font-sans"
        rows={rows}
        style={{ minHeight }}
      />
      <p className="font-normal text-xs text-[var(--color-text-muted)] text-right">
        Tiempo: {Math.floor(tiempoSegundos / 60)}:{String(tiempoSegundos % 60).padStart(2, "0")}
      </p>
    </div>
  );
}