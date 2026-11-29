"use client";

import { useCallback } from "react";
import { useExamContext } from "./ExamRendirClient";
import { QuestionRenderer } from "./QuestionRenderer";
import { QuestionCountdown } from "./QuestionCountdown";
import type { Pregunta, RespuestaGuardada } from "./types";

function estaRespondida(pregunta: Pregunta, respuestaGuardada: RespuestaGuardada | undefined): boolean {
  if (!respuestaGuardada) return false;

  if (pregunta.editor_editable) {
    const tieneRespuesta = Boolean(respuestaGuardada.respuesta && respuestaGuardada.respuesta.trim() !== "");
    const tieneCodigo = Boolean(
      respuestaGuardada.codigo_respuesta && respuestaGuardada.codigo_respuesta.trim() !== ""
    );
    return tieneRespuesta || tieneCodigo;
  }

  return Boolean(respuestaGuardada.respuesta && respuestaGuardada.respuesta.trim() !== "");
}

export function QuestionView() {
  const {
    preguntas,
    currentIndex,
    avanzarSiguientePregunta,
    finalizarExamen,
    isFinalizing,
    intento,
  } = useExamContext();
  const pregunta = preguntas[currentIndex];

  // Al agotarse el tiempo de la pregunta avanza automáticamente; en la última finaliza
  const handleExpire = useCallback(() => {
    if (currentIndex < preguntas.length - 1) {
      avanzarSiguientePregunta();
    } else {
      void finalizarExamen();
    }
  }, [currentIndex, preguntas.length, avanzarSiguientePregunta, finalizarExamen]);

  if (!pregunta) {
    return (
      <div className="bg-white border border-[var(--color-border)] rounded-xl p-8 text-center">
        <p className="text-[var(--color-text-secondary)]">No hay preguntas disponibles</p>
      </div>
    );
  }

  const respuestaGuardada = intento.respuestas[pregunta.id];
  const yaRespondida = estaRespondida(pregunta, respuestaGuardada);

  return (
    <div className="bg-white border border-[var(--color-border)] rounded-xl overflow-hidden">
      {pregunta.imagen_url && (
        <div className="relative aspect-video bg-[var(--color-background)]">
          <img
            src={pregunta.imagen_url}
            alt={`Imagen de la pregunta ${currentIndex + 1}`}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className="p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-lg text-[var(--color-text-primary)]">
              Pregunta {currentIndex + 1} de {preguntas.length}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="font-normal text-sm text-[var(--color-text-secondary)]">
                Tiempo para responder:
              </span>
              <QuestionCountdown
                key={pregunta.id}
                duracion={pregunta.tiempo_segundos}
                disabled={isFinalizing}
                onExpire={handleExpire}
              />
            </div>
          </div>
          {yaRespondida && (
            <span className="flex-shrink-0 inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[var(--color-success-bg)] text-[var(--color-success)]">
              Respondida
            </span>
          )}
        </div>

        <div className="prose prose-[var(--color-text-primary)] max-w-none">
          <p className="whitespace-pre-wrap">{pregunta.enunciado}</p>
        </div>

        <QuestionRenderer pregunta={pregunta} respuestaActual={respuestaGuardada?.respuesta || ""} />
      </div>
    </div>
  );
}
