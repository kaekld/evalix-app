"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
  ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useExamTimer } from "./hooks/useExamTimer";
import { useAutoSave } from "./hooks/useAutoSave";
import { guardarRespuestaPregunta, finalizarEvaluacionApi } from "./examApi";
import type { IniciarResponse, Pregunta, Intento, TelemetryEvent } from "./types";

export interface ExamContextValue {
  evaluacionId: string;
  evaluacion: IniciarResponse["evaluacion"];
  preguntas: Pregunta[];
  intento: Intento;
  setIntento: React.Dispatch<React.SetStateAction<Intento>>;
  tiempoRestante: number;
  currentIndex: number;
  isFinalizing: boolean;
  addTelemetryEvent: (event: TelemetryEvent) => void;
  avanzarSiguientePregunta: () => void;
  finalizarExamen: () => Promise<void>;
}

const ExamContext = createContext<ExamContextValue | null>(null);

export function useExamContext() {
  const ctx = useContext(ExamContext);
  if (!ctx) throw new Error("useExamContext must be used within ExamProvider");
  return ctx;
}

interface ExamProviderProps {
  children: ReactNode;
  evaluacionId: string;
  evaluacion: IniciarResponse["evaluacion"];
  preguntas: Pregunta[];
  initialIntento: Intento;
  initialTiempoRestante: number;
}

export function ExamProvider({
  children,
  evaluacionId,
  evaluacion,
  preguntas,
  initialIntento,
  initialTiempoRestante,
}: ExamProviderProps) {
  const initialIdx = Math.min(
    Math.max(0, initialIntento.pregunta_actual_idx || 0),
    Math.max(0, preguntas.length - 1)
  );
  const [intento, setIntento] = useState<Intento>({
    ...initialIntento,
    pregunta_actual_idx: initialIdx,
  });
  const [tiempoRestante, setTiempoRestante] = useState(Math.max(0, initialTiempoRestante));
  const [currentIndex, setCurrentIndex] = useState(initialIdx);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const router = useRouter();

  const intentoRef = useRef(intento);
  const currentIndexRef = useRef(currentIndex);
  const isFinalizingRef = useRef(isFinalizing);

  useEffect(() => {
    intentoRef.current = intento;
  }, [intento]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    isFinalizingRef.current = isFinalizing;
  }, [isFinalizing]);

  const questionEnteredAtRef = useRef<number>(0);
  const questionBaseTiempoRef = useRef<number>(
    initialIntento.respuestas[preguntas[initialIdx]?.id || ""]?.tiempo_segundos || 0
  );

  useEffect(() => {
    if (questionEnteredAtRef.current === 0) {
      questionEnteredAtRef.current = Date.now();
    }
  }, []);

  const getTiempoPreguntaActual = useCallback(() => {
    if (questionEnteredAtRef.current === 0) return questionBaseTiempoRef.current;
    const elapsed = Math.max(0, Math.floor((Date.now() - questionEnteredAtRef.current) / 1000));
    return questionBaseTiempoRef.current + elapsed;
  }, []);

  const currentQuestion = preguntas[currentIndex];

  const { cancel: cancelAutoSave } = useAutoSave({
    evaluacionId,
    preguntaId: currentQuestion?.id,
    getRespuesta: () => intentoRef.current.respuestas[currentQuestion?.id || ""]?.respuesta || "",
    getCodigoRespuesta: () =>
      intentoRef.current.respuestas[currentQuestion?.id || ""]?.codigo_respuesta,
    getTiempoSegundos: getTiempoPreguntaActual,
    getEventos: () => intentoRef.current.respuestas[currentQuestion?.id || ""]?.eventos || [],
  });

  const finalizarExamen = useCallback(async () => {
    if (isFinalizingRef.current) return;
    isFinalizingRef.current = true;
    setIsFinalizing(true);
    cancelAutoSave();

    // Salir de pantalla completa antes de navegar
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }

    try {
      const respuestasActualizadas = { ...intentoRef.current.respuestas };
      const preguntaActual = preguntas[currentIndexRef.current];
      if (preguntaActual) {
        const previa = respuestasActualizadas[preguntaActual.id];
        respuestasActualizadas[preguntaActual.id] = {
          ...previa,
          respuesta: previa?.respuesta || "",
          tiempo_segundos: getTiempoPreguntaActual(),
          eventos: previa?.eventos || [],
          respondida_en: previa?.respondida_en || new Date().toISOString(),
        };
      }

      await finalizarEvaluacionApi(evaluacionId, respuestasActualizadas);
      router.push("/alumno/evaluaciones");
      router.refresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      alert(message);
      isFinalizingRef.current = false;
      setIsFinalizing(false);
    }
  }, [evaluacionId, preguntas, cancelAutoSave, getTiempoPreguntaActual, router]);

  const finalizarExamenRef = useRef(finalizarExamen);
  useEffect(() => {
    finalizarExamenRef.current = finalizarExamen;
  }, [finalizarExamen]);

  // Reloj global del examen en tiempo real; al agotarse finaliza automáticamente
  useExamTimer({
    tiempoRestante: initialTiempoRestante,
    onTick: setTiempoRestante,
    onTimeUp: () => {
      void finalizarExamenRef.current();
    },
    enabled: preguntas.length > 0,
  });

  const avanzarSiguientePregunta = useCallback(() => {
    if (isFinalizingRef.current) return;
    const idx = currentIndexRef.current;
    if (idx >= preguntas.length - 1) {
      void finalizarExamenRef.current();
      return;
    }

    const nextIdx = idx + 1;
    const preguntaActual = preguntas[idx];
    const tiempoSegundos = getTiempoPreguntaActual();
    cancelAutoSave();

    if (preguntaActual) {
      const previa = intentoRef.current.respuestas[preguntaActual.id];
      const respuesta = previa?.respuesta || "";
      const codigoRespuesta = previa?.codigo_respuesta;
      const eventos = previa?.eventos || [];

      const siguienteIntento: Intento = {
        ...intentoRef.current,
        respuestas: {
          ...intentoRef.current.respuestas,
          [preguntaActual.id]: {
            ...previa,
            respuesta,
            codigo_respuesta: codigoRespuesta,
            tiempo_segundos: tiempoSegundos,
            eventos,
            respondida_en: previa?.respondida_en || new Date().toISOString(),
          },
        },
        pregunta_actual_idx: nextIdx,
      };
      intentoRef.current = siguienteIntento;
      setIntento(siguienteIntento);

      void guardarRespuestaPregunta({
        evaluacionId,
        preguntaId: preguntaActual.id,
        respuesta,
        codigoRespuesta,
        tiempoSegundos,
        eventos,
        siguienteIndice: nextIdx,
      }).catch(() => {});
    }

    currentIndexRef.current = nextIdx;
    questionEnteredAtRef.current = Date.now();
    questionBaseTiempoRef.current =
      intentoRef.current.respuestas[preguntas[nextIdx]?.id || ""]?.tiempo_segundos || 0;
    setCurrentIndex(nextIdx);
  }, [evaluacionId, preguntas, cancelAutoSave, getTiempoPreguntaActual]);

  const addTelemetryEvent = useCallback(() => {}, []);

  return (
    <ExamContext.Provider
      value={{
        evaluacionId,
        evaluacion,
        preguntas,
        intento,
        setIntento,
        tiempoRestante,
        currentIndex,
        isFinalizing,
        addTelemetryEvent,
        avanzarSiguientePregunta,
        finalizarExamen,
      }}
    >
      {children}
    </ExamContext.Provider>
  );
}
