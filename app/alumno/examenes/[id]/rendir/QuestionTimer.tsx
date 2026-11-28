"use client";

import { useState, useEffect, useCallback, useRef } from "react";

interface QuestionTimerProps {
  preguntaId: string;
  tiempoInicial?: number;
  habilitado?: boolean;
  onTick?: (segundos: number) => void;
  children: (tiempoActual: number, reset: (nuevoTiempo?: number) => void) => React.ReactNode;
}

export function QuestionTimer({ 
  preguntaId, 
  tiempoInicial = 0, 
  habilitado = true, 
  onTick, 
  children 
}: QuestionTimerProps) {
  const [tiempoActual, setTiempoActual] = useState(tiempoInicial);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const tiempoRef = useRef(tiempoActual);
  const habilitadoRef = useRef(habilitado);
  const onTickRef = useRef(onTick);

  useEffect(() => {
    tiempoRef.current = tiempoActual;
  }, [tiempoActual]);

  useEffect(() => {
    habilitadoRef.current = habilitado;
  }, [habilitado]);

  useEffect(() => {
    onTickRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    if (!habilitadoRef.current) return;

    const tick = () => {
      tiempoRef.current += 1;
      setTiempoActual(tiempoRef.current);
      onTickRef.current?.(tiempoRef.current);
    };

    intervalRef.current = setInterval(tick, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [habilitado, preguntaId, onTickRef]);

  const reset = useCallback((nuevoTiempo: number = 0) => {
    tiempoRef.current = nuevoTiempo;
    setTiempoActual(nuevoTiempo);
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (habilitadoRef.current && nuevoTiempo >= 0) {
      intervalRef.current = setInterval(() => {
        tiempoRef.current += 1;
        setTiempoActual(tiempoRef.current);
        onTickRef.current?.(tiempoRef.current);
      }, 1000);
    }
  }, []);

  return <>{children(tiempoActual, reset)}</>;
}

export function formatTime(segundos: number): string {
  const mins = Math.floor(segundos / 60);
  const secs = segundos % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}