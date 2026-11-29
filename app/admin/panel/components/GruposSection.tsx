"use client";

import { useState, useEffect } from "react";
import { Loader2, AlertCircle, Search, Users, FolderOpen, FileText, Edit, Trash2, Plus } from "lucide-react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui";
import { Badge, StatusBadge } from "@/components/ui";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui";
import { Select } from "@/components/ui";
import { Modal } from "@/components/ui";

interface Grupo {
  id: string;
  nombre: string;
  codigo: string;
  categoria?: string;
  descripcion?: string | null;
  docente: { usuario: { nombre_completo: string; correo: string }[] } | null;
  institucion: { nombre: string }[] | null;
  activo: boolean;
  creado_en: string;
  estudiantes_count: number;
  evaluaciones_count: number;
}

interface InstitucionSimple {
  id: string;
  nombre: string;
}

interface DocenteSimple {
  id: string;
  nombre_completo: string;
  correo: string;
}

interface GrupoFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { nombre: string; codigo: string; categoria: string; descripcion: string; docente_id: string; institucion_id: string; activo: boolean }) => void;
  initialData: Grupo | null;
  instituciones: InstitucionSimple[];
  docentes: DocenteSimple[];
  isLoading: boolean;
  title: string;
  error?: string;
}

function GrupoForm({ isOpen, onClose, onSubmit, initialData, instituciones, docentes, isLoading, title, error }: GrupoFormProps) {
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [categoria, setCategoria] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [docente_id, setDocenteId] = useState("");
  const [institucion_id, setInstitucionId] = useState("");
  const [activo, setActivo] = useState(true);

  useEffect(() => {
    if (initialData) {
      setNombre(initialData.nombre);
      setCodigo(initialData.codigo || "");
      setCategoria(initialData.categoria || "");
      setDescripcion(initialData.descripcion || "");
      setDocenteId(initialData.docente?.usuario?.[0]?.correo ? "" : ""); // We need to find docente by email
      setInstitucionId(initialData.institucion?.[0]?.nombre ? "" : "");
      setActivo(initialData.activo);
    } else {
      setNombre("");
      setCodigo("");
      setCategoria("");
      setDescripcion("");
      setDocenteId("");
      setInstitucionId("");
      setActivo(true);
    }
  }, [initialData, isOpen, docentes, instituciones]);

  // Find docente_id and institucion_id from initialData
  useEffect(() => {
    if (initialData && docentes.length > 0) {
      const docenteEmail = initialData.docente?.usuario?.[0]?.correo;
      if (docenteEmail) {
        const found = docentes.find(d => d.correo === docenteEmail);
        if (found) setDocenteId(found.id);
      }
    }
    if (initialData && instituciones.length > 0) {
      const instNombre = initialData.institucion?.[0]?.nombre;
      if (instNombre) {
        const found = instituciones.find(i => i.nombre === instNombre);
        if (found) setInstitucionId(found.id);
      }
    }
  }, [initialData, docentes, instituciones]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    onSubmit({ nombre: nombre.trim(), codigo: codigo.trim(), categoria: categoria.trim(), descripcion: descripcion.trim(), docente_id, institucion_id, activo });
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen onClose={onClose} title={title} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="nombre" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Nombre *
            </label>
            <Input
              id="nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Programación Lineal II"
              required
            />
          </div>

          <div>
            <label htmlFor="codigo" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Código de acceso
            </label>
            <Input
              id="codigo"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="Ej: PROG-2026-A"
            />
          </div>

          <div>
            <label htmlFor="categoria" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Categoría
            </label>
            <Input
              id="categoria"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              placeholder="Ej: Programación"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="descripcion" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Descripción
            </label>
            <textarea
              id="descripcion"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Descripción opcional del grupo"
              className="w-full px-3 py-2 bg-white border border-[var(--color-border)] rounded-lg text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent transition-shadow"
              rows={3}
            />
          </div>

          <div>
            <label htmlFor="docente_id" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Docente (opcional)
            </label>
            <Select
              id="docente_id"
              value={docente_id}
              onValueChange={setDocenteId}
              options={[{ value: "", label: "Sin docente asignado" }, ...docentes.map((d) => ({ value: d.id, label: `${d.nombre_completo} (${d.correo})` }))]}
              className="w-full"
            />
          </div>

          <div>
            <label htmlFor="institucion_id" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Institución (opcional)
            </label>
            <Select
              id="institucion_id"
              value={institucion_id}
              onValueChange={setInstitucionId}
              options={[{ value: "", label: "Sin institución" }, ...instituciones.map((i) => ({ value: i.id, label: i.nombre }))]}
              className="w-full"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--color-border)] text-orange-600 focus:ring-orange-500"
              />
              <span className="text-sm text-[var(--color-text-primary)]">Grupo activo</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isLoading || !nombre.trim()}>
            {isLoading ? "Guardando..." : initialData ? "Actualizar" : "Crear"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function GruposSection() {
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [instituciones, setInstituciones] = useState<InstitucionSimple[]>([]);
  const [docentes, setDocentes] = useState<DocenteSimple[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [institucionFilter, setInstitucionFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingGrupo, setEditingGrupo] = useState<Grupo | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [formError, setFormError] = useState("");
  const [formLoading, setFormLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [groupsRes, instsRes, usersRes] = await Promise.all([
        fetch(`/api/admin/grupos?search=${encodeURIComponent(search)}&institucion_id=${institucionFilter}`),
        fetch("/api/admin/instituciones-simple"),
        fetch("/api/admin/usuarios?rol=DOCENTE"),
      ]);
      if (!groupsRes.ok) {
        const data = await groupsRes.json();
        throw new Error(data.message || "Error al cargar grupos");
      }
      if (!instsRes.ok) {
        const data = await instsRes.json();
        throw new Error(data.message || "Error al cargar instituciones");
      }
      if (!usersRes.ok) {
        const data = await usersRes.json();
        throw new Error(data.message || "Error al cargar docentes");
      }
      const groupsData = await groupsRes.json();
      const instsData = await instsRes.json();
      const usersData = await usersRes.json();
      setGrupos(Array.isArray(groupsData) ? groupsData : []);
      setInstituciones(Array.isArray(instsData) ? instsData : []);
      setDocentes(Array.isArray(usersData) ? usersData.map(u => ({ id: u.id, nombre_completo: u.nombre_completo, correo: u.correo })) : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al cargar datos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [search, institucionFilter]);

  const handleCreate = async (formData: { nombre: string; codigo: string; categoria: string; descripcion: string; docente_id: string; institucion_id: string; activo: boolean }) => {
    setFormError("");
    setFormLoading(true);
    try {
      const res = await fetch("/api/admin/grupos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al crear grupo");
      }
      setShowForm(false);
      fetchData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error al crear grupo");
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdate = async (formData: { nombre: string; codigo: string; categoria: string; descripcion: string; docente_id: string; institucion_id: string; activo: boolean }) => {
    if (!editingGrupo) return;
    setFormError("");
    setFormLoading(true);
    try {
      const res = await fetch(`/api/admin/grupos/${editingGrupo.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al actualizar grupo");
      }
      setEditingGrupo(null);
      fetchData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error al actualizar grupo");
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setDeleteError("");
    try {
      const res = await fetch(`/api/admin/grupos/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al eliminar grupo");
      }
      fetchData();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "Error al eliminar grupo");
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (iso: string) => new Date(iso).toLocaleDateString("es-ES");

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[var(--color-text-primary)]">Grupos</h2>
          <p className="text-[var(--color-text-secondary)] mt-1">Vista global de todos los grupos del sistema</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <div className="flex gap-2">
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-text-muted)]" />
              <Input
                placeholder="Buscar por nombre o código..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select
              value={institucionFilter}
              onValueChange={setInstitucionFilter}
              options={[{ value: "all", label: "Todas las instituciones" }, ...instituciones.map((i) => ({ value: i.id, label: i.nombre }))]}
              className="w-56"
            />
          </div>
          <Button onClick={() => { setEditingGrupo(null); setShowForm(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Nuevo grupo
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Grupos table */}
      <div className="bg-white rounded-xl border border-[var(--color-border)] overflow-hidden">
        <Table striped hoverable>
          <TableHeader>
            <TableRow>
              <TableHead>Grupo</TableHead>
              <TableHead>Código</TableHead>
              <TableHead>Docente</TableHead>
              <TableHead>Institución</TableHead>
              <TableHead>Estudiantes</TableHead>
              <TableHead>Evaluaciones</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Creado</TableHead>
              <TableHead className="w-32">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grupos.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="px-6 py-12 text-center text-[var(--color-text-secondary)]">
                  No hay grupos registrados
                </TableCell>
              </TableRow>
            ) : (
              grupos.map((g) => (
                <TableRow key={g.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                        <FolderOpen className="w-5 h-5 text-blue-600" />
                      </div>
                      <span className="font-medium text-[var(--color-text-primary)]">{g.nombre}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-sm text-[var(--color-text-secondary)]">{g.codigo || "—"}</TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-[var(--color-text-primary)]">{g.docente?.usuario?.[0]?.nombre_completo ?? "—"}</p>
                      <p className="text-sm text-[var(--color-text-secondary)]">{g.docente?.usuario?.[0]?.correo ?? "—"}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-[var(--color-text-secondary)]">{g.institucion?.[0]?.nombre ?? "—"}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
                      <Users className="w-4 h-4 text-[var(--color-text-muted)]" />
                      <span>{g.estudiantes_count}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
                      <FileText className="w-4 h-4 text-[var(--color-text-muted)]" />
                      <span>{g.evaluaciones_count}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={g.activo ? "active" : "inactive"} />
                  </TableCell>
                  <TableCell className="text-[var(--color-text-secondary)] text-sm">{formatDate(g.creado_en)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { setEditingGrupo(g); setShowForm(true); }}
                        disabled={deletingId === g.id}
                        className="h-8 w-8 p-0"
                        aria-label="Editar grupo"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(g.id)}
                        disabled={deletingId === g.id}
                        className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                        aria-label="Eliminar grupo"
                      >
                        {deletingId === g.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <GrupoForm
        isOpen={showForm}
        onClose={() => { setShowForm(false); setEditingGrupo(null); setFormError(""); }}
        onSubmit={editingGrupo ? handleUpdate : handleCreate}
        initialData={editingGrupo}
        instituciones={instituciones}
        docentes={docentes}
        isLoading={formLoading}
        title={editingGrupo ? "Editar grupo" : "Nuevo grupo"}
        error={formError}
      />
    </div>
  );
}