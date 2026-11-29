"use client";

import { useEffect, useRef, useCallback } from "react";

interface UseExamTimerOptions {
  tiempoRestante: number;
  onTick?: (segundos: number) => void;
  onTimeUp: () => void;
  enabled: boolean;
}

/**
 * Temporizador descendente basado en timestamp objetivo para evitar deriva en el navegador.
 */
export function useExamTimer({
  tiempoRestante,
  onTick,
  onTimeUp,
  enabled,
}: UseExamTimerOptions) {
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const endAtRef = useRef<number>(0);
  const lastReportedRef = useRef<number>(Math.max(0, tiempoRestante));
  const timeUpFiredRef = useRef(false);
  const onTimeUpRef = useRef(onTimeUp);
  const onTickRef = useRef(onTick);

  useEffect(() => {
    onTimeUpRef.current = onTimeUp;
  }, [onTimeUp]);

  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);

  const stop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startLoop = useCallback((initialSeconds: number) => {
    stop();
    const clamped = Math.max(0, initialSeconds);
    endAtRef.current = Date.now() + clamped * 1000;
    lastReportedRef.current = clamped;
    timeUpFiredRef.current = false;

    if (clamped <= 0) {
      timeUpFiredRef.current = true;
      onTickRef.current?.(0);
      onTimeUpRef.current();
      return;
    }

    intervalRef.current = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      if (remaining !== lastReportedRef.current) {
        lastReportedRef.current = remaining;
        onTickRef.current?.(remaining);
      }
      if (remaining <= 0 && !timeUpFiredRef.current) {
        timeUpFiredRef.current = true;
        stop();
        onTimeUpRef.current();
      }
    }, 250);
  }, [stop]);

  useEffect(() => {
    if (!enabled) {
      stop();
      return;
    }
    startLoop(tiempoRestante);
    return stop;
  }, [enabled, tiempoRestante, startLoop, stop]);

  const reset = useCallback(
    (nuevoTiempo: number) => {
      if (!enabled) return;
      startLoop(nuevoTiempo);
    },
    [enabled, startLoop]
  );

  return { reset };
}
