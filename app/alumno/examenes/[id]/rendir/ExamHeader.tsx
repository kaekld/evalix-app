"use client";

import { useExamContext } from "./ExamRendirClient";
import { formatTime } from "./QuestionTimer";

export function ExamHeader() {
  const { evaluacion, tiempoRestante, currentIndex, preguntas, isFinalizing, finalizarExamen } =
    useExamContext();

  const totalSegundos = Math.max(1, (evaluacion.tiempo_examen || 0) * 60);
  const porcentajeRestante = Math.min(100, Math.max(0, (tiempoRestante / totalSegundos) * 100));
  const isWarning = tiempoRestante <= 60 * 5;
  const isDanger = tiempoRestante <= 60;

  return (
    <header className="bg-white border border-[var(--color-border)] rounded-xl p-4 mb-6 sticky top-4 z-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="font-semibold text-xl text-[var(--color-text-primary)] truncate">
            {evaluacion.titulo}
          </h1>
          <p className="font-normal text-sm text-[var(--color-text-secondary)] mt-1">
            {evaluacion.grupo_nombre} · {preguntas.length} preguntas
          </p>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
          <div
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-lg font-semibold tabular-nums ${
              isDanger
                ? "bg-[var(--color-danger-bg)] text-[var(--color-danger)] animate-pulse"
                : isWarning
                ? "bg-[var(--color-warning-bg)] text-[var(--color-warning)]"
                : "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
            }`}
            aria-live="polite"
            aria-label={`Tiempo restante del examen: ${formatTime(Math.max(0, tiempoRestante))}`}
          >
            <span className="font-sans text-xs font-medium opacity-80">Examen:</span>
            <span>{formatTime(Math.max(0, tiempoRestante))}</span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            Pregunta <span className="font-medium">{currentIndex + 1}</span> de {preguntas.length}
          </div>

          <button
            onClick={finalizarExamen}
            disabled={isFinalizing}
            className="px-4 py-2 bg-[var(--color-danger)] text-white rounded-lg font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
          >
            {isFinalizing ? "Finalizando..." : "Finalizar evaluación"}
          </button>
        </div>
      </div>

      <div className="mt-4 h-2 bg-[var(--color-border)] rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${
            isDanger
              ? "bg-[var(--color-danger)]"
              : isWarning
              ? "bg-[var(--color-warning)]"
              : "bg-[var(--color-primary)]"
          }`}
          style={{ width: `${porcentajeRestante}%` }}
        />
      </div>
    </header>
  );
}
