"use client";

import { useEffect, useRef, useCallback } from "react";
import type { TelemetryEvent } from "../types";

interface UseAutoSaveOptions {
  evaluacionId: string;
  preguntaId: string | undefined;
  getRespuesta: () => string;
  getCodigoRespuesta?: () => string | undefined;
  getTiempoSegundos: () => number;
  getEventos: () => TelemetryEvent[];
  debounceMs?: number;
}

export function useAutoSave({
  evaluacionId,
  preguntaId,
  getRespuesta,
  getCodigoRespuesta,
  getTiempoSegundos,
  getEventos,
  debounceMs = 2000,
}: UseAutoSaveOptions) {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSavedRef = useRef<string>("");
  const savingRef = useRef(false);
  const retryCountRef = useRef(0);
  const saveRef = useRef<() => Promise<void>>(async () => {});

  // Getters en ref: evita reiniciar el debounce en cada tick del reloj del examen.
  const gettersRef = useRef({ getRespuesta, getCodigoRespuesta, getTiempoSegundos, getEventos });
  useEffect(() => {
    gettersRef.current = { getRespuesta, getCodigoRespuesta, getTiempoSegundos, getEventos };
  });

  useEffect(() => {
    lastSavedRef.current = "";
    retryCountRef.current = 0;
  }, [preguntaId]);

  // Firma de la respuesta: único disparador del guardado automático
  const firma = `${getRespuesta()}\u0000${getCodigoRespuesta?.() ?? ""}`;

  const save = useCallback(async () => {
    if (!preguntaId || savingRef.current) return;

    const getters = gettersRef.current;
    const respuesta = getters.getRespuesta();
    const codigoRespuesta = getters.getCodigoRespuesta?.();
    const tiempo_segundos = getters.getTiempoSegundos();
    const eventos = getters.getEventos();

    const firmaActual = `${respuesta}\u0000${codigoRespuesta ?? ""}`;
    if (firmaActual === lastSavedRef.current && eventos.length === 0) return;

    savingRef.current = true;

    try {
      const res = await fetch(`/api/alumno/examenes/${evaluacionId}/respuesta`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pregunta_id: preguntaId,
          respuesta,
          codigo_respuesta: codigoRespuesta,
          tiempo_segundos,
          eventos,
        }),
      });

      if (!res.ok) {
        throw new Error("Error al guardar");
      }

      lastSavedRef.current = firmaActual;
      retryCountRef.current = 0;
    } catch {
      retryCountRef.current += 1;
      if (retryCountRef.current < 3) {
        setTimeout(() => void saveRef.current(), 1000 * retryCountRef.current);
      }
    } finally {
      savingRef.current = false;
    }
  }, [evaluacionId, preguntaId]);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (!preguntaId) return;
    timeoutRef.current = setTimeout(() => void save(), debounceMs);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [firma, preguntaId, save, debounceMs]);

  const cancel = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const flush = useCallback(() => {
    cancel();
    return save();
  }, [cancel, save]);

  return { flush, save, cancel };
}
