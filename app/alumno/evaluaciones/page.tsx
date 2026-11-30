"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import GroupSelector from "../components/exams/GroupSelector";
import SubjectHeader from "../components/exams/SubjectHeader";
import ExamSection from "../components/exams/ExamSection";
import ExamStartModal from "../components/exams/ExamStartModal";
import ExamAlreadyAnsweredModal from "../components/exams/ExamAlreadyAnsweredModal";
import ResultModal from "../components/exams/ResultModal";
import { useAlumnoGrupos, type AlumnoGrupo } from "@/lib/hooks/useAlumnoGrupos";
import { EvaluacionWithIntento } from "../components/exams/types";

interface GroupWithExams extends AlumnoGrupo {
  examSummaries: ExamSummary[];
}

interface ExamSummary {
  id: string;
  titulo: string;
  fecha_inicio: string;
  estado: 'programada' | 'publicada' | 'en_curso' | 'finalizada' | 'cancelada';
}

export default function AlumnoExamenesPage() {
  const { grupos, fetchGrupos, loading: gruposLoading } = useAlumnoGrupos();
  const [selectedYear, setSelectedYear] = useState(2026);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [evaluaciones, setEvaluaciones] = useState<EvaluacionWithIntento[]>([]);
  const [evaluacionesLoading, setEvaluacionesLoading] = useState(false);
  const [selectedExam, setSelectedExam] = useState<EvaluacionWithIntento | null>(null);
  const [selectedResult, setSelectedResult] = useState<EvaluacionWithIntento | null>(null);
  const [showAlreadyAnsweredModal, setShowAlreadyAnsweredModal] = useState(false);
  const router = useRouter();
  const initialFetchDone = useRef(false);

  useEffect(() => {
    fetchGrupos();
  }, [fetchGrupos]);

  const fetchEvaluaciones = useCallback(async (grupoId: string) => {
    setEvaluacionesLoading(true);
    try {
      const res = await fetch(`/api/alumno/grupos/${grupoId}/evaluaciones`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al cargar exámenes");
      }
      const data = await res.json();
      setEvaluaciones(data);
      setSelectedGroupId(grupoId);
      setSelectedExam(null);
      setSelectedResult(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      console.error(message);
      setEvaluaciones([]);
    } finally {
      setEvaluacionesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (grupos.length > 0 && !selectedGroupId && !initialFetchDone.current) {
      initialFetchDone.current = true;
      fetchEvaluaciones(grupos[0].id);
    }
  }, [grupos, selectedGroupId, fetchEvaluaciones]);

  const pendingExams = useMemo(
    () => evaluaciones.filter((e) => e.status === "pending"),
    [evaluaciones]
  );
  const cancelledExams = useMemo(
    () => evaluaciones.filter((e) => e.status === "cancelled"),
    [evaluaciones]
  );
  const completedExams = useMemo(
    () => evaluaciones.filter((e) => e.status === "completed"),
    [evaluaciones]
  );

  const selectedGroup = useMemo(
    () => grupos.find((g) => g.id === selectedGroupId),
    [grupos, selectedGroupId]
  );

  const handleExamClick = (exam: EvaluacionWithIntento) => {
    setSelectedExam(exam);
    // Check if exam is already completed
    if (exam.status === "completed" || exam.intento?.estado === "completado") {
      setShowAlreadyAnsweredModal(true);
    }
  };

  const handleStartExam = async (evaluacionId: string) => {
    try {
      const res = await fetch(`/api/alumno/examenes/${evaluacionId}/iniciar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.message || "Error al iniciar evaluación");
        return;
      }
      setSelectedExam(null);
      router.push(`/alumno/examenes/${evaluacionId}/rendir`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      alert(message);
    }
  };

  const handleViewResult = (evaluacionId: string) => {
    const exam = evaluaciones.find((e) => e.evaluacion.id === evaluacionId);
    if (exam) {
      setSelectedResult(exam);
    }
  };

  const years = [2026, 2025, 2024, 2023];

  if (gruposLoading) {
    return (
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8 flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full max-w-3xl">
          <div className="h-8 bg-[var(--color-border)] rounded w-3/4" />
          <div className="h-4 bg-[var(--color-border)] rounded w-1/2" />
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">
      <div className="mb-8">
        <h1 className="font-semibold text-4xl leading-relaxed text-[var(--color-text-primary)] tracking-tight">
          Mis Evaluaciones
        </h1>
        <p className="font-normal text-base leading-relaxed text-[var(--color-text-secondary)] mt-1">
          Consulta tus evaluaciones pendientes, en curso y realizadas por grupo
        </p>
      </div>

      <div className="flex gap-6">
        <GroupSelector
          groups={grupos as GroupWithExams[]}
          selectedGroupId={selectedGroupId}
          onSelectGroup={fetchEvaluaciones}
          selectedYear={selectedYear}
          onSelectYear={setSelectedYear}
          years={years}
        />

        <div className="flex-1 min-w-0 space-y-6">
          <SubjectHeader
            subject={selectedGroup ? {
              id: Number(selectedGroup.id) || 1,
              name: selectedGroup.nombre,
              code: selectedGroup.codigo,
              categoria: selectedGroup.categoria,
            } : undefined}
            completedCount={completedExams.length}
            pendingCount={pendingExams.length}
            cancelledCount={cancelledExams.length}
          />

          {evaluacionesLoading && (
            <div className="space-y-3" role="status" aria-label="Cargando evaluaciones">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse bg-white border border-[#dedee8] rounded-xl p-5">
                  <div className="h-5 bg-[#dedee8] rounded w-1/3 mb-3" />
                  <div className="h-4 bg-[#dedee8] rounded w-1/2" />
                  <div className="h-4 bg-[#dedee8] rounded w-1/4 mt-2" />
                </div>
              ))}
            </div>
          )}

          {!evaluacionesLoading && (
            <div className="space-y-6">
              <ExamSection
                title="Evaluaciones pendientes"
                exams={pendingExams}
                emptyMessage="No hay evaluaciones pendientes en este grupo."
                onExamClick={handleExamClick}
                onStartExam={handleStartExam}
                onViewResult={handleViewResult}
                showActions={true}
              />
              <ExamSection
                title="Evaluaciones realizadas"
                exams={completedExams}
                emptyMessage="No hay evaluaciones realizadas en este grupo."
                onExamClick={handleExamClick}
                onStartExam={handleStartExam}
                onViewResult={handleViewResult}
                showActions={true}
              />
              <ExamSection
                title="Evaluaciones canceladas"
                exams={cancelledExams}
                emptyMessage="No hay evaluaciones canceladas en este grupo."
                onExamClick={handleExamClick}
                onStartExam={handleStartExam}
                onViewResult={handleViewResult}
                showActions={false}
              />
            </div>
          )}
        </div>
      </div>

      {selectedExam && (
        <ExamStartModal
          isOpen={true}
          onClose={() => setSelectedExam(null)}
          exam={selectedExam.evaluacion}
          onStart={handleStartExam}
        />
      )}

      {showAlreadyAnsweredModal && selectedExam && (
        <ExamAlreadyAnsweredModal
          isOpen={true}
          onClose={() => {
            setShowAlreadyAnsweredModal(false);
            setSelectedExam(null);
          }}
          exam={{
            id: selectedExam.evaluacion.id,
            titulo: selectedExam.evaluacion.titulo,
            fecha_inicio: selectedExam.evaluacion.fecha_inicio,
            fecha_fin: selectedExam.evaluacion.fecha_fin,
            tiempo_examen: selectedExam.evaluacion.tiempo_examen,
          }}
        />
      )}

      {selectedResult && (
        <ResultModal
          isOpen={true}
          onClose={() => setSelectedResult(null)}
          exam={selectedResult}
        />
      )}
    </main>
  );
}