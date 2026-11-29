"use client";

import { useEffect, useRef, useState } from "react";
import { formatTime } from "./QuestionTimer";

interface QuestionCountdownProps {
  duracion: number;
  disabled?: boolean;
  onExpire: () => void;
}

/**
 * Cuenta regresiva en tiempo real para responder la pregunta actual.
 * Se reinicia al remontarse con key={pregunta.id} en QuestionView.
 */
export function QuestionCountdown({ duracion, disabled = false, onExpire }: QuestionCountdownProps) {
  const duracionSegura = duracion > 0 ? duracion : 60;
  const [restante, setRestante] = useState(duracionSegura);
  const onExpireRef = useRef(onExpire);
  const expiredRef = useRef(false);

  // Ref para no reiniciar el intervalo cuando el padre re-renderiza
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (disabled) return;
    expiredRef.current = false;
    const endAt = Date.now() + duracionSegura * 1000;

    const interval = setInterval(() => {
      const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setRestante(next);
      if (next <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        clearInterval(interval);
        onExpireRef.current();
      }
    }, 250);

    return () => clearInterval(interval);
  }, [duracionSegura, disabled]);

  const isDanger = restante <= 10;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-sm font-semibold tabular-nums ${
        isDanger
          ? "bg-[var(--color-danger-bg)] text-[var(--color-danger)] animate-pulse"
          : "bg-[var(--color-primary-light)] text-[var(--color-primary)]"
      }`}
      aria-live="polite"
      aria-label={`Tiempo restante de la pregunta: ${formatTime(Math.max(0, restante))}`}
    >
      {formatTime(Math.max(0, restante))}
    </span>
  );
}
