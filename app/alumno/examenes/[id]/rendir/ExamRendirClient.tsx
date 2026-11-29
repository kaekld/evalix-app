"use client";

import { useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { BaseHeader } from "@/components/ui";
import { ExamProvider } from "./ExamContext";
import { ExamHeader } from "./ExamHeader";
import { QuestionView } from "./QuestionView";
import { NavigationBar } from "./NavigationBar";
import { TelemetryProvider } from "./TelemetryProvider";
import type { IniciarResponse } from "./types";

export { useExamContext } from "./ExamContext";

interface ExamRendirClientProps {
  initialData: IniciarResponse | null;
  error: string | null;
  evaluacionId: string;
}

export function ExamRendirClient({ initialData, error, evaluacionId }: ExamRendirClientProps) {
  const router = useRouter();

  const handleBeforeUnload = useCallback(
    (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
      if (initialData) {
        navigator.sendBeacon(
          `/api/alumno/examenes/${evaluacionId}/telemetria`,
          JSON.stringify({
            eventos: [
              {
                type: "connection_lost",
                timestamp: new Date().toISOString(),
                pregunta_id: initialData.preguntas[initialData.intento.pregunta_actual_idx]?.id || "",
              },
            ],
          })
        );
      }
    },
    [evaluacionId, initialData]
  );

  useEffect(() => {
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [handleBeforeUnload]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const navLinks = [
    { href: "/alumno/inicio", label: "Inicio" },
    { href: "/alumno/evaluaciones", label: "Evaluaciones", active: true },
  ];

  if (error) {
    return (
      <div className="min-h-screen bg-[var(--color-background)] flex flex-col font-sans">
        <BaseHeader
          user={null}
          role="ALUMNO"
          navigationLinks={navLinks}
          onProfile={() => {}}
          onChangePassword={() => {}}
          onLogout={handleLogout}
          brandColor="purple"
          isLoading={false}
        />
        <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 flex items-center justify-center">
          <div className="text-center text-[var(--color-danger)]">
            <p className="font-medium text-lg mb-4">Error al cargar la evaluación</p>
            <p className="text-sm text-[var(--color-text-secondary)] mb-6">{error}</p>
            <button
              onClick={() => router.push("/alumno/evaluaciones")}
              className="px-4 py-2 bg-[var(--color-primary)] text-white rounded-lg hover:opacity-90"
            >
              Volver a Evaluaciones
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!initialData) {
    return (
      <div className="min-h-screen bg-[var(--color-background)] flex flex-col font-sans">
        <BaseHeader
          user={null}
          role="ALUMNO"
          navigationLinks={navLinks}
          onProfile={() => {}}
          onChangePassword={() => {}}
          onLogout={handleLogout}
          brandColor="purple"
          isLoading={true}
        />
        <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 flex items-center justify-center">
          <div className="animate-pulse space-y-4 w-full max-w-3xl">
            <div className="h-8 bg-[var(--color-border)] rounded w-3/4" />
            <div className="h-4 bg-[var(--color-border)] rounded w-1/2" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <ExamProvider
      evaluacionId={evaluacionId}
      evaluacion={initialData.evaluacion}
      preguntas={initialData.preguntas}
      initialIntento={initialData.intento}
      initialTiempoRestante={initialData.tiempo_restante_segundos}
    >
      <TelemetryProvider evaluacionId={evaluacionId}>
        <div className="min-h-screen bg-[var(--color-background)] flex flex-col font-sans">
          <BaseHeader
            user={null}
            role="ALUMNO"
            navigationLinks={navLinks}
            onProfile={() => {}}
            onChangePassword={() => {}}
            onLogout={handleLogout}
            brandColor="purple"
            isLoading={false}
          />
          <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">
            <ExamHeader />
            <QuestionView />
            <NavigationBar />
          </main>
        </div>
      </TelemetryProvider>
    </ExamProvider>
  );
}
