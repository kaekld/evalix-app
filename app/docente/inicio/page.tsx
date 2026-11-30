"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import CrearGrupoModal from "../components/modals/CrearGrupoModal";
import EditarGrupoModal from "../components/modals/EditarGrupoModal";
import { GroupCard, type DocenteGroup } from "@/components/ui";
import AddGroupCard from "../components/groups/AddGroupCard";
import EmptyState from "../components/groups/EmptyState";
import { useGrupos, Grupo } from "@/lib/hooks/useGrupos";
import { Skeleton, CardGridSkeleton } from "@/components/ui";

export default function DocenteInicioPage() {
  const [showCrearGrupoModal, setShowCrearGrupoModal] = useState(false);
  const [grupoToEdit, setGrupoToEdit] = useState<DocenteGroup | null>(null);
  const [showEditarGrupoModal, setShowEditarGrupoModal] = useState(false);
  const router = useRouter();

  const {
    grupos,
    loading,
    error,
    fetchGrupos,
    createGrupo,
    updateGrupo,
    deleteGrupo,
  } = useGrupos();

  useEffect(() => {
    fetchGrupos();
  }, [fetchGrupos]);

  const handleCreateGroup = async (data: { nombre: string; codigo: string; categoria: string; descripcion?: string }) => {
    try {
      await createGrupo(data);
      setShowCrearGrupoModal(false);
    } catch {
      // Error ya manejado en el hook
    }
  };

  const handleEditGroup = (grupo: DocenteGroup) => {
    setGrupoToEdit(grupo);
    setShowEditarGrupoModal(true);
  };

  const handleUpdateGroup = async (id: string, data: { nombre: string; descripcion: string; activo: boolean }) => {
    try {
      await updateGrupo(id, data);
      setShowEditarGrupoModal(false);
      setGrupoToEdit(null);
    } catch {
      // Error ya manejado en el hook
    }
  };

  const handleDeleteGroup = async (groupId: string | number) => {
    if (confirm("¿Estás seguro de que quieres eliminar este grupo? Esta acción no se puede deshacer.")) {
      try {
        await deleteGrupo(String(groupId));
      } catch {
        // Error ya manejado en el hook
      }
    }
  };

  const handleViewGroup = (groupId: string | number) => {
    router.push(`/docente/grupos/${groupId}`);
  };

  const handleViewStudents = (groupId: string | number) => {
    router.push(`/docente/grupos/${groupId}/estudiantes`);
  };

  const handleViewEvaluaciones = (groupId: string | number) => {
    router.push(`/docente/grupos/${groupId}/evaluaciones`);
  };

  const handleViewConfiguracion = (groupId: string | number) => {
    router.push(`/docente/grupos/${groupId}/configuracion`);
  };

  const mapToDocenteGroup = (g: Grupo): DocenteGroup => ({
    id: g.id,
    nombre: g.nombre,
    codigo: g.codigo,
    categoria: g.categoria,
    descripcion: g.descripcion,
    creado_en: g.creado_en,
    estudiantes_count: g.estudiantes_count,
    expanded: g.expanded,
    evaluaciones_count: 0,
  });

  return (
    <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">
      <div className="mb-8">
        <h1 className="font-semibold text-4xl leading-relaxed text-[var(--color-text-primary)] tracking-tight">
          Mis Grupos
        </h1>
        <p className="mt-1 font-normal text-base leading-relaxed text-[var(--color-text-secondary)]">
          Gestiona tus grupos y categorías
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700">
          {error}
        </div>
      )}

      <section>
        {loading ? (
          <CardGridSkeleton count={3} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {grupos.map((group) => (
              <GroupCard
                key={group.id}
                group={mapToDocenteGroup(group)}
                variant="docente"
                onEdit={(g) => handleEditGroup(g)}
                onDelete={(id) => handleDeleteGroup(id)}
                onViewGroup={(id) => handleViewGroup(id)}
                onViewStudents={(id) => handleViewStudents(id)}
                onViewEvaluaciones={(id) => handleViewEvaluaciones(id)}
                onViewConfiguracion={(id) => handleViewConfiguracion(id)}
              />
            ))}

            {grupos.length === 0 ? (
              <EmptyState onCreateClick={() => setShowCrearGrupoModal(true)} />
            ) : (
              <AddGroupCard onClick={() => setShowCrearGrupoModal(true)} />
            )}
          </div>
        )}
      </section>

      <CrearGrupoModal
        isOpen={showCrearGrupoModal}
        onClose={() => setShowCrearGrupoModal(false)}
        onCreate={handleCreateGroup}
      />
      <EditarGrupoModal
        isOpen={showEditarGrupoModal}
        onClose={() => {
          setShowEditarGrupoModal(false);
          setGrupoToEdit(null);
        }}
        onUpdate={handleUpdateGroup}
        grupo={grupoToEdit}
      />
    </main>
  );
}