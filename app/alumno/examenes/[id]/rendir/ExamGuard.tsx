"use client";

import { useCallback, useEffect, useRef, useState, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useExamContext } from "./ExamContext";
import { useTelemetryContext } from "./TelemetryProvider";
import type { TelemetryEvent } from "./types";

// Margen para regresos accidentales (alt-tab, notificación, etc.).
const GRACE_MS = 3000;

interface ExamGuardProps {
  evaluacionId: string;
  baneoAutomatico?: boolean;
  children: ReactNode;
}

function esDispositivoMovil(): boolean {
  const ua = navigator.userAgent.toLowerCase();
  const mobileKeywords = [
    "android",
    "iphone",
    "ipad",
    "ipod",
    "blackberry",
    "windows phone",
    "mobile",
    "tablet",
  ];
  return mobileKeywords.some((kw) => ua.includes(kw)) || (navigator.maxTouchPoints > 0 && !navigator.userAgent.includes("Macintosh"));
}

export function ExamGuard({ evaluacionId, baneoAutomatico = false, children }: ExamGuardProps) {
  const router = useRouter();
  const { isFinalizing, currentIndex, preguntas } = useExamContext();
  const { addEvent: addTelemetryEvent } = useTelemetryContext();

  const [started, setStarted] = useState(false);
  const [expulsado, setExpulsado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [bloqueadoMovil, setBloqueadoMovil] = useState(false);

  const expulsadoRef = useRef(false);
  const graceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const motivoPendienteRef = useRef<string | null>(null);
  const devtoolsRef = useRef<{ abierto: boolean; lastCheck: number }>({ abierto: false, lastCheck: 0 });

  const preguntaId = preguntas[currentIndex]?.id;

  const enviarCancelacion = useCallback(async () => {
    const motivo = motivoPendienteRef.current;
    if (!motivo) return;
    try {
      const res = await fetch(`/api/alumno/examenes/${evaluacionId}/cancelar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo }),
        keepalive: true,
      });
      if (res.ok) motivoPendienteRef.current = null;
    } catch {
      // Sin conexión: se reintenta cuando el navegador vuelve a estar online.
    }
  }, [evaluacionId]);

  const expulsar = useCallback(
    (motivo: string) => {
      if (expulsadoRef.current) return;
      expulsadoRef.current = true;
      motivoPendienteRef.current = motivo;
      setAviso(null);
      setExpulsado(motivo);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      void enviarCancelacion();
    },
    [enviarCancelacion]
  );

  const comenzar = async () => {
    if (esDispositivoMovil()) {
      setBloqueadoMovil(true);
      return;
    }
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      expulsar("El navegador no permite pantalla completa. El examen requiere pantalla completa obligatoria.");
      return;
    }
    setStarted(true);
  };

  useEffect(() => {
    if (!started || isFinalizing || bloqueadoMovil) return;

    const cancelarAviso = () => {
      if (graceRef.current) {
        clearTimeout(graceRef.current);
        graceRef.current = null;
      }
      setAviso(null);
    };

    const programar = (motivo: string, telemetryType?: TelemetryEvent["type"]) => {
      if (expulsadoRef.current) return;
      
      // Si el baneo automático está activado, expulsar inmediatamente sin periodo de gracia
      if (baneoAutomatico) {
        if (telemetryType && preguntaId) {
          addTelemetryEvent({ type: telemetryType, timestamp: new Date().toISOString(), pregunta_id: preguntaId });
        }
        expulsar(motivo);
        return;
      }
      
      // Baneo automático DESACTIVADO: solo registrar telemetría, NO cancelar examen
      if (telemetryType && preguntaId) {
        addTelemetryEvent({ type: telemetryType, timestamp: new Date().toISOString(), pregunta_id: preguntaId });
      }
      // Opcional: mostrar aviso visual sin consecuencias (para que el alumno sepa que se detectó)
      setAviso(motivo);
      // NO programar expulsión
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        programar("Cambiaste de pestaña o ventana durante el examen.", "focus_lost");
      } else {
        cancelarAviso();
        if (preguntaId) addTelemetryEvent({ type: "tab_switch", timestamp: new Date().toISOString(), pregunta_id: preguntaId });
      }
    };

    const onBlur = () => programar("La ventana del examen perdió el foco.", "focus_lost");
    const onFocus = () => cancelarAviso();

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        programar("Saliste de la pantalla completa del examen.", "fullscreen_exit");
      } else {
        cancelarAviso();
      }
    };

    const onOffline = () => {
      if (preguntaId) addTelemetryEvent({ type: "connection_lost", timestamp: new Date().toISOString(), pregunta_id: preguntaId });
      if (baneoAutomatico) {
        expulsar("Se perdió la conexión a internet durante el examen.");
      } else {
        setAviso("Se perdió la conexión a internet. Se registró el evento.");
      }
    };
    const onOnline = () => {
      if (preguntaId) addTelemetryEvent({ type: "network_error", timestamp: new Date().toISOString(), pregunta_id: preguntaId, data: { online: true } });
      if (baneoAutomatico) {
        void enviarCancelacion();
      }
    };

    // Bloquear atajos de teclado peligrosos
    const onKeyDown = (e: KeyboardEvent) => {
      // F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U, Ctrl+S, Ctrl+P, Ctrl+Shift+C
      const blocked =
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "J" || e.key === "C")) ||
        (e.ctrlKey && e.key === "u") ||
        (e.ctrlKey && e.key === "s") ||
        (e.ctrlKey && e.key === "p") ||
        (e.metaKey && (e.key === "s" || e.key === "p" || e.key === "u")) ||
        (e.ctrlKey && e.shiftKey && e.key === "Delete");
      if (blocked) {
        e.preventDefault();
        e.stopPropagation();
        programar("Se detectó un atajo de teclado no permitido (herramientas de desarrollador, impresión, guardar, etc.).", "copy_attempt");
      }
    };

    // Detección de DevTools (heurística por dimensiones)
    const checkDevTools = () => {
      const now = Date.now();
      if (now - devtoolsRef.current.lastCheck < 1000) return;
      devtoolsRef.current.lastCheck = now;

      const widthThreshold = window.outerWidth - window.innerWidth > 160;
      const heightThreshold = window.outerHeight - window.innerHeight > 160;
      const abierto = widthThreshold || heightThreshold;

      if (abierto && !devtoolsRef.current.abierto) {
        devtoolsRef.current.abierto = true;
        programar("Se detectaron herramientas de desarrollador abiertas.", "devtools_open");
      } else if (!abierto) {
        devtoolsRef.current.abierto = false;
        cancelarAviso();
      }
    };

    // Detección de Print Screen / captura de pantalla
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen" || (e.ctrlKey && e.key === "PrintScreen")) {
        programar("Se detectó intento de captura de pantalla.", "screenshot_attempt");
      }
    };

    // Bloquear clic derecho / menú contextual
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      programar("Se detectó intento de abrir menú contextual (clic derecho).", "right_click");
    };

    const devtoolsInterval = setInterval(checkDevTools, 1000);

    // Polling de respaldo: detecta ventana/pestaña oculta aunque visibilitychange no dispare
    const visibilityPollInterval = setInterval(() => {
      if (!started || isFinalizing || expulsadoRef.current || bloqueadoMovil) return;
      if (document.hidden || !document.hasFocus()) {
        programar("Cambiaste de pestaña o ventana durante el examen.", "focus_lost");
      }
    }, 500);

    // Cerrar o abandonar la página también cancela el intento.
    const onPageHide = () => {
      if (expulsadoRef.current) return;
      if (preguntaId) addTelemetryEvent({ type: "connection_lost", timestamp: new Date().toISOString(), pregunta_id: preguntaId, data: { pagehide: true } });
      if (baneoAutomatico) {
        navigator.sendBeacon(
          `/api/alumno/examenes/${evaluacionId}/cancelar`,
          new Blob([JSON.stringify({ motivo: "El alumno abandonó el examen." })], {
            type: "application/json",
          })
        );
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("contextmenu", onContextMenu, true);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      clearInterval(devtoolsInterval);
      clearInterval(visibilityPollInterval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("contextmenu", onContextMenu, true);
      window.removeEventListener("pagehide", onPageHide);
      cancelarAviso();
    };
  }, [started, isFinalizing, expulsar, enviarCancelacion, evaluacionId, bloqueadoMovil, baneoAutomatico, preguntaId]);

  if (expulsado) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-background)] p-6">
        <div className="w-full max-w-lg rounded-2xl border border-[var(--color-border)] bg-white p-8 text-center space-y-4">
          <h2 className="text-xl font-semibold text-[var(--color-danger)]">Examen cancelado</h2>
          <p className="text-sm text-[var(--color-text-primary)]">{expulsado}</p>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Se notificó al docente. Contacta con tu docente para solicitar la reapertura del examen.
          </p>
          <button
            onClick={() => {
              router.push("/alumno/evaluaciones");
              router.refresh();
            }}
            className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-lg font-medium hover:opacity-90"
          >
            Volver a Evaluaciones
          </button>
        </div>
      </div>
    );
  }

  if (bloqueadoMovil) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-background)] p-6">
        <div className="w-full max-w-lg rounded-2xl border border-[var(--color-border)] bg-white p-8 text-center space-y-4">
          <h2 className="text-xl font-semibold text-[var(--color-danger)]">Dispositivo no permitido</h2>
          <p className="text-sm text-[var(--color-text-primary)]">
            El motor de examen es exclusivo para computadoras de escritorio o laptops (PC).
          </p>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Accede desde un navegador de escritorio para poder rendir la evaluación.
          </p>
          <button
            onClick={() => {
              router.push("/alumno/evaluaciones");
              router.refresh();
            }}
            className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-lg font-medium hover:opacity-90"
          >
            Volver a Evaluaciones
          </button>
        </div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-background)] p-6">
        <div className="w-full max-w-lg rounded-2xl border border-[var(--color-border)] bg-white p-8 space-y-4">
          <h2 className="text-xl font-semibold text-[var(--color-text-primary)]">Antes de comenzar</h2>
          <ul className="space-y-2 text-sm text-[var(--color-text-secondary)] list-disc pl-5">
            <li>El examen se abrirá en <strong>pantalla completa obligatoria</strong>.</li>
            <li>No cambies de pestaña ni de ventana durante el examen.</li>
            <li>No salgas de la pantalla completa.</li>
            <li>No abras herramientas de desarrollador (F12, Ctrl+Shift+I, etc.).</li>
            <li>No uses atajos de teclado: imprimir (Ctrl+P), guardar (Ctrl+S), ver código (Ctrl+U).</li>
            <li>No hagas capturas de pantalla (Print Screen).</li>
            <li>No uses clic derecho / menú contextual.</li>
            <li>El examen es <strong>solo para PC/escritorio</strong> (no móviles ni tablets).</li>
            {baneoAutomatico && (
              <li>
                Si incumples alguna regla por más de {GRACE_MS / 1000} segundos o pierdes la conexión, el examen se
                cancelará y se notificará al docente.
              </li>
            )}
            {!baneoAutomatico && (
              <li>
                Las infracciones se registrarán en la telemetría pero <strong>no cancelarán el examen</strong>
                (baneo automático desactivado).
              </li>
            )}
          </ul>
          <button
            onClick={comenzar}
            className="w-full px-4 py-2.5 bg-[var(--color-primary)] text-white rounded-lg font-medium hover:opacity-90"
          >
            Comenzar examen en pantalla completa
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {aviso && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-lg w-[calc(100%-2rem)] rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger)] shadow-lg"
        >
          {aviso}
          {baneoAutomatico ? ` Regresa al examen antes de {GRACE_MS / 1000} segundos o se cancelará.` : ' Evento registrado en telemetría.'}
        </div>
      )}
      {children}
    </>
  );
}
