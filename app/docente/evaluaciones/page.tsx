"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { Plus } from "lucide-react";
import GrupoSelector from "../components/evaluaciones/GrupoSelector";
import EvaluacionHeader from "../components/evaluaciones/EvaluacionHeader";
import EvaluacionSection from "../components/evaluaciones/EvaluacionSection";
import CrearEvaluacionModal from "../components/modals/CrearEvaluacionModal";
import { useGrupos } from "@/lib/hooks/useGrupos";
import {
  Evaluacion,
  Grupo,
} from "../components/evaluaciones/types";

interface ApiEvaluacion {
  id: string;
  titulo: string;
  descripcion: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  estado: "pendiente" | "publicada" | "finalizada";
  tiempo_examen: number;
  orden_aleatorio: boolean;
  creado_en: string;
  actualizado_en: string;
  grupo_id: string;
  grupoNombre: string;
  grupoCodigo: string;
  preguntas: Array<{
    id: string;
    tipo: string;
    enunciado: string;
    imagen_url: string | null;
    tiempo_segundos: number;
    orden: number;
    opciones: Array<{ id: string; texto: string; es_correcta: boolean; orden: number }>;
  }>;
};

export default function DocenteEvaluacionesPage() {
  const [selectedGrupoId, setSelectedGrupoId] = useState<string | null>("all");
  const [showCrearEvaluacionModal, setShowCrearEvaluacionModal] = useState(false);
  const [evaluaciones, setEvaluaciones] = useState<ApiEvaluacion[]>([]);
  const [evaluacionesLoading, setEvaluacionesLoading] = useState(true);
  const [evaluacionesError, setEvaluacionesError] = useState<string | null>(null);
  const router = useRouter();

  const {
    grupos,
    error: gruposError,
    fetchGrupos,
  } = useGrupos();

  const gruposForSelector: Grupo[] = grupos.map((g) => ({
    id: g.id,
    nombre: g.nombre,
    codigo: g.codigo,
  })) as Grupo[];

  const transformEvaluacion = (e: ApiEvaluacion): Evaluacion => ({
    id: e.id,
    titulo: e.titulo,
    fecha: e.fecha_inicio ? new Date(e.fecha_inicio).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" }) : "",
    hora: e.fecha_inicio ? new Date(e.fecha_inicio).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : "",
    status: e.estado,
    grupoId: e.grupo_id,
    grupoNombre: e.grupoNombre,
    tiempoExamen: e.tiempo_examen,
  });

  const filteredEvaluaciones = selectedGrupoId === "all" || selectedGrupoId === null
    ? evaluaciones
    : evaluaciones.filter((e) => e.grupo_id === selectedGrupoId);

  const pendientesEvaluaciones = filteredEvaluaciones.filter((e) => e.estado === "pendiente").map(transformEvaluacion);
  const publicadasEvaluaciones = filteredEvaluaciones.filter((e) => e.estado === "publicada").map(transformEvaluacion);
  const finalizadasEvaluaciones = filteredEvaluaciones.filter((e) => e.estado === "finalizada").map(transformEvaluacion);

  useEffect(() => {
    fetchGrupos();
  }, [fetchGrupos]);

  const fetchEvaluaciones = useCallback(async () => {
    setEvaluacionesLoading(true);
    setEvaluacionesError(null);
    try {
      const res = await fetch("/api/docente/evaluaciones");
      if (res.ok) {
        const data = await res.json();
        setEvaluaciones(data);
      } else {
        const err = await res.json();
        setEvaluacionesError(err.message || "Error al cargar evaluaciones");
      }
    } catch {
      setEvaluacionesError("Error de conexión");
    } finally {
      setEvaluacionesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvaluaciones();
  }, [fetchEvaluaciones]);

  const handleCreateEvaluacion = async (data: { titulo: string; grupoId: string; fecha: string; hora: string; descripcion?: string }) => {
    try {
      const fechaInicio = `${data.fecha}T${data.hora}:00`;
      const fechaFin = new Date(fechaInicio);
      fechaFin.setHours(fechaFin.getHours() + 2);

      const requestBody = {
        titulo: data.titulo,
        grupo_id: data.grupoId,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin.toISOString(),
        descripcion: data.descripcion,
      };

      const res = await fetch("/api/docente/evaluaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      const responseData = await res.json();

      if (res.ok) {
        setShowCrearEvaluacionModal(false);
        fetchEvaluaciones();
      } else {
        throw new Error(responseData.message || "Error al crear evaluación");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al crear evaluación";
      alert(message);
    }
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-semibold text-4xl leading-relaxed text-[var(--color-text-primary)] tracking-tight">
            Evaluaciones
          </h1>
          <p className="mt-1 font-normal text-base leading-relaxed text-[var(--color-text-secondary)]">
            Gestiona las evaluaciones de tus grupos
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setShowCrearEvaluacionModal(true)}
          icon={<Plus className="h-4 w-4" />}
        >
          Crear evaluación
        </Button>
      </div>

      {(gruposError || evaluacionesError) && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700">
          {gruposError || evaluacionesError}
        </div>
      )}

      <div className="flex gap-6">
        <GrupoSelector
          grupos={gruposForSelector}
          selectedGrupoId={selectedGrupoId}
          onSelectGrupo={setSelectedGrupoId}
        />

        <div className="flex-1 min-w-0 space-y-6">
          <EvaluacionHeader
            grupoNombre={selectedGrupoId === "all" || selectedGrupoId === null ? null : 
              gruposForSelector.find((g) => g.id === selectedGrupoId)?.nombre || null}
            pendientesCount={pendientesEvaluaciones.length}
            publicadasCount={publicadasEvaluaciones.length}
            finalizadasCount={finalizadasEvaluaciones.length}
          />

          {evaluacionesLoading ? (
            <div className="space-y-6">
              <div className="animate-pulse space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 bg-[#f6f6fa] border border-[#dedee8] rounded-lg" />
                ))}
              </div>
              <div className="animate-pulse space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-20 bg-[#e0f2fe] border border-[#dedee8] rounded-lg" />
                ))}
              </div>
              <div className="animate-pulse space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-20 bg-[#f6f6fa] border border-[#dedee8] rounded-lg" />
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <EvaluacionSection
                title="Evaluaciones pendientes"
                evaluaciones={pendientesEvaluaciones}
                emptyMessage="No hay evaluaciones pendientes."
              />
              <EvaluacionSection
                title="Evaluaciones publicadas"
                evaluaciones={publicadasEvaluaciones}
                emptyMessage="No hay evaluaciones publicadas."
              />
              <EvaluacionSection
                title="Evaluaciones finalizadas"
                evaluaciones={finalizadasEvaluaciones}
                emptyMessage="No hay evaluaciones finalizadas."
              />
            </div>
          )}
        </div>
      </div>

      <CrearEvaluacionModal
        isOpen={showCrearEvaluacionModal}
        onClose={() => setShowCrearEvaluacionModal(false)}
        onCreate={handleCreateEvaluacion}
        grupos={gruposForSelector}
      />
    </main>
  );
}