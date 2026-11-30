"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import UnirseGrupoModal from "../components/modals/UnirseGrupoModal";
import { GroupCard, type AlumnoGroup, type Exam } from "@/components/ui";
import UpcomingExamCard from "../components/exams/UpcomingExamCard";
import ExamsSidebar from "../components/exams/ExamsSidebar";
import ExamConfirmModal from "../components/exams/ExamConfirmModal";
import ExamAlreadyAnsweredModal from "../components/exams/ExamAlreadyAnsweredModal";
import GroupDetailModal from "../components/exams/GroupDetailModal";
import { useAlumnoGrupos, type AlumnoGrupo, type AlumnoExamen } from "@/lib/hooks/useAlumnoGrupos";

function mapGrupoToAlumnoGroup(grupo: AlumnoGrupo): AlumnoGroup {
  return {
    id: grupo.id,
    nombre: grupo.nombre,
    codigo: grupo.codigo,
    categoria: grupo.categoria,
    estudiantes_count: 0,
    exams: grupo.examenes.map((e) => ({
      id: e.id,
      unit: e.titulo,
      date: new Date(e.fecha_inicio).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).toUpperCase(),
      time: new Date(e.fecha_inicio).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      status: mapEstadoToStatus(e.estado, e.intento_estado),
      fecha_inicio_iso: e.fecha_inicio,
      fecha_fin: e.fecha_fin,
      tiempo_examen: e.tiempo_examen,
    })),
    expanded: false,
  };
}

function mapEstadoToStatus(
  estado: AlumnoExamen['estado'],
  intentoEstado?: AlumnoExamen['intento_estado']
): Exam['status'] {
  if (intentoEstado === 'completado') return 'completed';
  if (intentoEstado === 'cancelado') return 'cancelled';
  switch (estado) {
    case 'programada':
    case 'publicada':
      return 'upcoming';
    case 'en_curso':
      return 'upcoming';
    case 'finalizada':
      return 'completed';
    case 'cancelada':
      return 'cancelled';
    default:
      return 'upcoming';
  }
}

export default function AlumnoInicioPage() {
  const { grupos, loading: gruposLoading, error: gruposError, fetchGrupos } = useAlumnoGrupos();
  const [showUnirseModal, setShowUnirseModal] = useState(false);
  const [selectedExam, setSelectedExam] = useState<{
    id: string;
    titulo: string;
    fecha_inicio: string;
    fecha_fin: string;
    tiempo_examen: number;
    calificacion?: number;
  } | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showAlreadyAnsweredModal, setShowAlreadyAnsweredModal] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [showGroupDetailModal, setShowGroupDetailModal] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetchGrupos();
  }, [fetchGrupos]);

  useEffect(() => {
    const handleGroupsUpdated = () => fetchGrupos();
    window.addEventListener("groups-updated", handleGroupsUpdated);
    return () => window.removeEventListener("groups-updated", handleGroupsUpdated);
  }, [fetchGrupos]);

  const getSortedExams = useCallback((exams: Exam[]) => {
    return [...exams].sort((a, b) => {
      if (a.status === "upcoming" && b.status === "completed") return -1;
      if (a.status === "completed" && b.status === "upcoming") return 1;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, []);

  const handleExamClick = (exam: Exam) => {
    const grupo = groups.find(g => g.exams.some(e => e.id === exam.id));
    const examenOriginal = grupo?.exams.find(e => e.id === exam.id);
    if (examenOriginal) {
      const grupoOriginal = grupos.find(g => g.id === grupo?.id);
      const evalOriginal = grupoOriginal?.examenes.find(e => e.id === exam.id);
      if (evalOriginal) {
        const examData = {
          id: evalOriginal.id,
          titulo: evalOriginal.titulo,
          fecha_inicio: evalOriginal.fecha_inicio,
          fecha_fin: evalOriginal.fecha_fin,
          tiempo_examen: evalOriginal.tiempo_examen,
          calificacion: evalOriginal.calificacion,
        };
        setSelectedExam(examData);
        // Check if exam is already completed
        if (exam.status === "completed" || evalOriginal.intento_estado === "completado") {
          setShowAlreadyAnsweredModal(true);
        } else {
          setShowConfirmModal(true);
        }
      }
    }
  };

  const handleConfirmExam = async () => {
    if (!selectedExam) return;
    try {
      const res = await fetch(`/api/alumno/examenes/${selectedExam.id}/iniciar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.message || "Error al iniciar evaluación");
        return;
      }
      setShowConfirmModal(false);
      setSelectedExam(null);
      router.push(`/alumno/examenes/${selectedExam.id}/rendir`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      alert(message);
    }
  };

  const handleViewGroupDetail = (grupoId: string) => {
    setSelectedGroupId(grupoId);
    setShowGroupDetailModal(true);
  };

  const handleCloseGroupDetail = () => {
    setShowGroupDetailModal(false);
    setSelectedGroupId(null);
  };

  const groups = grupos.map(mapGrupoToAlumnoGroup);
  const allExams = groups.flatMap(g => g.exams);
  const ONE_HOUR_MS = 60 * 60 * 1000;
  const nowMs = new Date().getTime();
  const nextUpcomingExam = allExams
    .filter((e) => {
      if (e.status !== "upcoming" || !e.fecha_inicio_iso) return false;
      const inicioMs = new Date(e.fecha_inicio_iso).getTime();
      const finMs = e.fecha_fin ? new Date(e.fecha_fin).getTime() : Infinity;
      return inicioMs - nowMs <= ONE_HOUR_MS && finMs >= nowMs;
    })
    .sort((a, b) => new Date(a.fecha_inicio_iso || a.date).getTime() - new Date(b.fecha_inicio_iso || b.date).getTime())[0];

  if (gruposLoading) {
    return (
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 flex items-center justify-center">
        <div className="animate-pulse space-y-4 w-full max-w-3xl">
          <div className="h-8 bg-[var(--color-border)] rounded w-3/4" />
          <div className="h-4 bg-[var(--color-border)] rounded w-1/2" />
          <div className="h-4 bg-[var(--color-border)] rounded w-1/3" />
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2].map(i => (
              <div key={i} className="h-40 bg-[var(--color-border)] rounded" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  if (gruposError) {
    return (
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8 flex items-center justify-center">
        <div className="text-center text-[var(--color-danger)]">
          <p>Error al cargar grupos: {gruposError}</p>
          <Button size="sm" className="mt-4" onClick={() => fetchGrupos()}>
            Reintentar
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
      <div className="mb-8">
        <h1 className="font-semibold text-4xl leading-relaxed text-[var(--color-text-primary)] tracking-tight">
          Tu espacio de aprendizaje
        </h1>
      </div>

      <div className="flex gap-6">
        <ExamsSidebar exams={allExams} />

        <div className="flex-1 min-w-0 space-y-6">
          {nextUpcomingExam && (
            <UpcomingExamCard
              subject={groups.find(g => g.exams.some(e => e.id === nextUpcomingExam.id))?.nombre || "Materia"}
              unit={nextUpcomingExam.unit}
              fecha_inicio={nextUpcomingExam.fecha_inicio_iso || ""}
              fecha_fin={nextUpcomingExam.fecha_fin || ""}
              tiempo_examen={nextUpcomingExam.tiempo_examen || 0}
              questionCount={25}
              onEnter={() => handleExamClick(nextUpcomingExam)}
              onViewDetails={() => {
                const group = groups.find(g => g.exams.some(e => e.id === nextUpcomingExam.id));
                if (group) {
                  const element = document.getElementById(`group-content-${group.id}`);
                  element?.scrollIntoView({ behavior: "smooth", block: "center" });
                }
              }}
            />
          )}

          <section>
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="font-semibold text-lg leading-relaxed text-[var(--color-text-primary)]">
                Grupos
              </h2>
              <Button size="sm" onClick={() => setShowUnirseModal(true)}>
                Unirse a grupo
              </Button>
            </div>
            {groups.length === 0 ? (
              <div className="bg-white border border-[var(--color-border)] rounded-xl p-8 text-center">
                <p className="font-normal text-sm leading-normal text-[var(--color-text-secondary)]">
                  No estás inscrito en ningún grupo aún.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
                {groups.map((group) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    variant="alumno"
                    getSortedExams={getSortedExams}
                    onExamClick={handleExamClick}
                    onViewDetails={handleViewGroupDetail}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <ExamConfirmModal
        isOpen={showConfirmModal}
        onClose={() => {
          setShowConfirmModal(false);
          setSelectedExam(null);
        }}
        exam={selectedExam!}
        onConfirm={handleConfirmExam}
      />
      <ExamAlreadyAnsweredModal
        isOpen={showAlreadyAnsweredModal}
        onClose={() => {
          setShowAlreadyAnsweredModal(false);
          setSelectedExam(null);
        }}
        exam={selectedExam!}
      />
      <GroupDetailModal
        isOpen={showGroupDetailModal}
        onClose={handleCloseGroupDetail}
        grupoId={selectedGroupId!}
        onExamClick={handleExamClick}
      />
      <UnirseGrupoModal
        isOpen={showUnirseModal}
        onClose={() => setShowUnirseModal(false)}
        onJoined={() => {
          setShowUnirseModal(false);
          void fetchGrupos();
        }}
      />
    </main>
  );
}