"use client";

import { useExamContext } from "./ExamRendirClient";
import { useTelemetryContext } from "./TelemetryProvider";
import type { Pregunta, Intento, TelemetryEvent } from "./types";

interface RadioQuestionProps {
  pregunta: Pregunta;
  respuestaActual: string;
  // Optional props for multi-part integration
  parteId?: string;
  onSave?: (parteId: string, respuesta: string, tiempoSegundos: number, eventos: TelemetryEvent[]) => void;
  onTelemetryEvent?: (event: TelemetryEvent) => void;
  namePrefix?: string; // For unique radio group names in multi-part
}

export function RadioQuestion({ 
  pregunta, 
  respuestaActual, 
  parteId,
  onSave,
  onTelemetryEvent,
  namePrefix = "pregunta"
}: RadioQuestionProps) {
  const { setIntento } = useExamContext();
  const { monacoHandlers } = useTelemetryContext();

  const telemetryPreguntaId = parteId || pregunta.id;

  const handleChange = (opcionId: string) => {
    if (parteId && onSave) {
      onSave(parteId, opcionId, 0, []);
    } else {
      setIntento((prev: Intento) => ({
        ...prev,
        respuestas: {
          ...prev.respuestas,
          [pregunta.id]: {
            ...prev.respuestas[pregunta.id],
            respuesta: opcionId,
            tiempo_segundos: prev.respuestas[pregunta.id]?.tiempo_segundos || 0,
            eventos: prev.respuestas[pregunta.id]?.eventos || [],
            respondida_en: new Date().toISOString(),
          },
        },
      }));
    }
  };

  return (
    <div className="space-y-3">
      {pregunta.opciones
        .sort((a: { orden: number }, b: { orden: number }) => a.orden - b.orden)
        .map((opcion) => (
          <label
            key={opcion.id}
            className={`flex items-center gap-3 p-4 rounded-lg border transition-all ${
              respuestaActual === opcion.id
                ? "border-[var(--color-primary)] bg-[var(--color-primary-light)]"
                : "border-[var(--color-border)] hover:border-[var(--color-primary)] hover:bg-[var(--color-background)]"
            }`}
          >
            <input
              type="radio"
              name={`${namePrefix}-${parteId || pregunta.id}`}
              value={opcion.id}
              checked={respuestaActual === opcion.id}
              onChange={() => handleChange(opcion.id)}
              className="h-4 w-4 text-[var(--color-primary)] focus:ring-[var(--color-primary)] border-[var(--color-border)]"
            />
            <span className="font-normal text-base text-[var(--color-text-primary)] flex-1">
              {opcion.texto}
            </span>
          </label>
        ))}
    </div>
  );
}