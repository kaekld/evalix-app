"use client";

import { useState, useEffect } from "react";
import { Loader2, AlertCircle, Search, FolderOpen, FileText, Clock, Users, AlertTriangle, Edit, Trash2, Plus, Calendar } from "lucide-react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui";
import { Badge, StatusBadge } from "@/components/ui";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui";
import { Select } from "@/components/ui";
import { Modal } from "@/components/ui";

interface Evaluacion {
  id: string;
  titulo: string;
  descripcion: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  tiempo_examen: number;
  orden_aleatorio: boolean;
  grupo: { nombre: string; id: string; docente_id: string; docente: { usuario: { nombre_completo: string }[] }[]; institucion_id: string; institucion: { nombre: string }[] }[] | null;
  docente: { usuario: { nombre_completo: string }[] } | null;
  institucion: { nombre: string }[] | null;
  creado_en: string;
  preguntas_count: number;
  intentos_count: number;
  estado: "programada" | "activa" | "finalizada";
}

interface InstitucionSimple {
  id: string;
  nombre: string;
}

interface GrupoSimple {
  id: string;
  nombre: string;
  docente_id: string;
  institucion_id: string;
}

interface DocenteSimple {
  id: string;
  nombre_completo: string;
}

const ESTADO_LABELS: Record<string, string> = {
  programada: "Programada",
  activa: "Activa",
  finalizada: "Finalizada",
};

const ESTADO_COLORS: Record<string, string> = {
  programada: "bg-blue-100 text-blue-700",
  activa: "bg-green-100 text-green-700",
  finalizada: "bg-gray-100 text-gray-700",
};

interface EvaluacionFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { titulo: string; descripcion: string; fecha_inicio: string; fecha_fin: string; tiempo_examen: number; orden_aleatorio: boolean; grupo_id: string; docente_id: string }) => void;
  initialData: Evaluacion | null;
  grupos: GrupoSimple[];
  docentes: DocenteSimple[];
  isLoading: boolean;
  title: string;
  error?: string;
}

function EvaluacionForm({ isOpen, onClose, onSubmit, initialData, grupos, docentes, isLoading, title, error }: EvaluacionFormProps) {
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [fecha_inicio, setFechaInicio] = useState("");
  const [fecha_fin, setFechaFin] = useState("");
  const [tiempo_examen, setTiempoExamen] = useState(60);
  const [orden_aleatorio, setOrdenAleatorio] = useState(false);
  const [grupo_id, setGrupoId] = useState("");
  const [docente_id, setDocenteId] = useState("");

  useEffect(() => {
    if (initialData) {
      setTitulo(initialData.titulo);
      setDescripcion(initialData.descripcion || "");
      // Format datetime-local input (YYYY-MM-DDTHH:MM)
      setFechaInicio(initialData.fecha_inicio.slice(0, 16));
      setFechaFin(initialData.fecha_fin.slice(0, 16));
      setTiempoExamen(initialData.tiempo_examen);
      setOrdenAleatorio(initialData.orden_aleatorio);
      setGrupoId(initialData.grupo?.[0]?.id || "");
      setDocenteId(initialData.docente?.usuario?.[0]?.nombre_completo ? "" : "");
    } else {
      setTitulo("");
      setDescripcion("");
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      const later = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      setFechaInicio(now.toISOString().slice(0, 16));
      setFechaFin(later.toISOString().slice(0, 16));
      setTiempoExamen(60);
      setOrdenAleatorio(false);
      setGrupoId("");
      setDocenteId("");
    }
  }, [initialData, isOpen, grupos, docentes]);

  // Find grupo_id and docente_id from initialData
  useEffect(() => {
    if (initialData && grupos.length > 0) {
      const grupoId = initialData.grupo?.[0]?.id;
      if (grupoId) {
        const found = grupos.find(g => g.id === grupoId);
        if (found) setGrupoId(found.id);
      }
    }
    if (initialData && docentes.length > 0) {
      const docenteNombre = initialData.docente?.usuario?.[0]?.nombre_completo;
      if (docenteNombre) {
        const found = docentes.find(d => d.nombre_completo === docenteNombre);
        if (found) setDocenteId(found.id);
      }
    }
  }, [initialData, grupos, docentes]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !fecha_inicio || !fecha_fin || !tiempo_examen || !grupo_id) return;
    onSubmit({
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      fecha_inicio,
      fecha_fin,
      tiempo_examen,
      orden_aleatorio,
      grupo_id,
      docente_id,
    });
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
            <label htmlFor="titulo" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Título *
            </label>
            <Input
              id="titulo"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej: Examen parcial Unidad 1"
              required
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
              placeholder="Descripción opcional"
              className="w-full px-3 py-2 bg-white border border-[var(--color-border)] rounded-lg text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent transition-shadow"
              rows={3}
            />
          </div>

          <div>
            <label htmlFor="fecha_inicio" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Fecha y hora de inicio *
            </label>
            <Input
              id="fecha_inicio"
              type="datetime-local"
              value={fecha_inicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="fecha_fin" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Fecha y hora de fin *
            </label>
            <Input
              id="fecha_fin"
              type="datetime-local"
              value={fecha_fin}
              onChange={(e) => setFechaFin(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="tiempo_examen" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Duración (minutos) *
            </label>
            <Input
              id="tiempo_examen"
              type="number"
              min="1"
              max="480"
              value={tiempo_examen}
              onChange={(e) => setTiempoExamen(parseInt(e.target.value) || 60)}
              required
            />
          </div>

          <div>
            <label htmlFor="grupo_id" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Grupo *
            </label>
            <Select
              id="grupo_id"
              value={grupo_id}
              onValueChange={setGrupoId}
              options={[{ value: "", label: "Seleccionar grupo" }, ...grupos.map((g) => ({ value: g.id, label: g.nombre }))]}
              className="w-full"
              required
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
              options={[{ value: "", label: "Usar docente del grupo" }, ...docentes.map((d) => ({ value: d.id, label: d.nombre_completo }))]}
              className="w-full"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={orden_aleatorio}
                onChange={(e) => setOrdenAleatorio(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--color-border)] text-orange-600 focus:ring-orange-500"
              />
              <span className="text-sm text-[var(--color-text-primary)]">Orden aleatorio de preguntas</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isLoading || !titulo.trim() || !fecha_inicio || !fecha_fin || !grupo_id}>
            {isLoading ? "Guardando..." : initialData ? "Actualizar" : "Crear"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function EvaluacionesSection() {
  const [evaluaciones, setEvaluaciones] = useState<Evaluacion[]>([]);
  const [instituciones, setInstituciones] = useState<InstitucionSimple[]>([]);
  const [grupos, setGrupos] = useState<GrupoSimple[]>([]);
  const [docentes, setDocentes] = useState<DocenteSimple[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [institucionFilter, setInstitucionFilter] = useState<string>("all");
  const [estadoFilter, setEstadoFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingEvaluacion, setEditingEvaluacion] = useState<Evaluacion | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [formError, setFormError] = useState("");
  const [formLoading, setFormLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [evalsRes, instsRes, groupsRes, usersRes] = await Promise.all([
        fetch(`/api/admin/evaluaciones?search=${encodeURIComponent(search)}&institucion_id=${institucionFilter}`),
        fetch("/api/admin/instituciones-simple"),
        fetch("/api/admin/grupos"),
        fetch("/api/admin/usuarios?rol=DOCENTE"),
      ]);
      if (!evalsRes.ok) {
        const data = await evalsRes.json();
        throw new Error(data.message || "Error al cargar evaluaciones");
      }
      if (!instsRes.ok) {
        const data = await instsRes.json();
        throw new Error(data.message || "Error al cargar instituciones");
      }
      if (!groupsRes.ok) {
        const data = await groupsRes.json();
        throw new Error(data.message || "Error al cargar grupos");
      }
      if (!usersRes.ok) {
        const data = await usersRes.json();
        throw new Error(data.message || "Error al cargar docentes");
      }
      const evalsData = await evalsRes.json();
      const instsData = await instsRes.json();
      const groupsData = await groupsRes.json();
      const usersData = await usersRes.json();
      setEvaluaciones(Array.isArray(evalsData) ? evalsData : []);
      setInstituciones(Array.isArray(instsData) ? instsData : []);
      setGrupos(Array.isArray(groupsData) ? groupsData.map(g => ({ id: g.id, nombre: g.nombre, docente_id: g.docente?.[0]?.usuario?.[0]?.correo || "", institucion_id: g.institucion?.[0]?.nombre || "" })) : []);
      setDocentes(Array.isArray(usersData) ? usersData.map(u => ({ id: u.id, nombre_completo: u.nombre_completo })) : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al cargar datos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [search, institucionFilter]);

  const handleCreate = async (formData: { titulo: string; descripcion: string; fecha_inicio: string; fecha_fin: string; tiempo_examen: number; orden_aleatorio: boolean; grupo_id: string; docente_id: string }) => {
    setFormError("");
    setFormLoading(true);
    try {
      const res = await fetch("/api/admin/evaluaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al crear evaluación");
      }
      setShowForm(false);
      fetchData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error al crear evaluación");
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdate = async (formData: { titulo: string; descripcion: string; fecha_inicio: string; fecha_fin: string; tiempo_examen: number; orden_aleatorio: boolean; grupo_id: string; docente_id: string }) => {
    if (!editingEvaluacion) return;
    setFormError("");
    setFormLoading(true);
    try {
      const res = await fetch(`/api/admin/evaluaciones/${editingEvaluacion.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al actualizar evaluación");
      }
      setEditingEvaluacion(null);
      fetchData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error al actualizar evaluación");
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setDeleteError("");
    try {
      const res = await fetch(`/api/admin/evaluaciones/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al eliminar evaluación");
      }
      fetchData();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "Error al eliminar evaluación");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredEvaluaciones = evaluaciones.filter((e) => {
    if (estadoFilter !== "all" && e.estado !== estadoFilter) return false;
    return true;
  });

  const formatDateTime = (iso: string) => {
    return new Date(iso).toLocaleString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDuration = (minutos: number) => {
    if (minutos < 60) return `${minutos} min`;
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return m > 0 ? `${h}h ${m}min` : `${h}h`;
  };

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
          <h2 className="text-2xl font-bold text-[var(--color-text-primary)]">Evaluaciones</h2>
          <p className="text-[var(--color-text-secondary)] mt-1">Vista global de todos los exámenes del sistema</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <div className="flex gap-2 flex-wrap">
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-text-muted)]" />
              <Input
                placeholder="Buscar por título..."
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
            <Select
              value={estadoFilter}
              onValueChange={setEstadoFilter}
              options={[
                { value: "all", label: "Todos los estados" },
                { value: "programada", label: "Programadas" },
                { value: "activa", label: "Activas" },
                { value: "finalizada", label: "Finalizadas" },
              ]}
              className="w-40"
            />
          </div>
          <Button onClick={() => { setEditingEvaluacion(null); setShowForm(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Nueva evaluación
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Evaluaciones table */}
      <div className="bg-white rounded-xl border border-[var(--color-border)] overflow-hidden">
        <Table striped hoverable>
          <TableHeader>
            <TableRow>
              <TableHead style={{ width: "300px" }}>Evaluación</TableHead>
              <TableHead>Grupo / Docente</TableHead>
              <TableHead>Institución</TableHead>
              <TableHead>Fechas</TableHead>
              <TableHead>Duración</TableHead>
              <TableHead>Preguntas</TableHead>
              <TableHead>Intentos</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-32">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEvaluaciones.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="px-6 py-12 text-center text-[var(--color-text-secondary)]">
                  No hay evaluaciones registradas
                </TableCell>
              </TableRow>
            ) : (
              filteredEvaluaciones.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium text-[var(--color-text-primary)] truncate max-w-xs" title={e.titulo}>{e.titulo}</p>
                      {e.descripcion && (
                        <p className="text-sm text-[var(--color-text-secondary)] truncate max-w-xs" title={e.descripcion}>{e.descripcion}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium text-[var(--color-text-primary)]">{e.grupo?.[0]?.nombre ?? "—"}</p>
                      <p className="text-sm text-[var(--color-text-secondary)]">{e.docente?.usuario?.[0]?.nombre_completo ?? "—"}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-[var(--color-text-secondary)]">{e.institucion?.[0]?.nombre ?? "—"}</TableCell>
                  <TableCell className="text-[var(--color-text-secondary)] text-sm">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                        <span>Inicio: {formatDateTime(e.fecha_inicio)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                        <span>Fin: {formatDateTime(e.fecha_fin)}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-[var(--color-text-secondary)]">{formatDuration(e.tiempo_examen)}</TableCell>
                  <TableCell className="text-[var(--color-text-secondary)]">{e.preguntas_count}</TableCell>
                  <TableCell className="text-[var(--color-text-secondary)]">{e.intentos_count}</TableCell>
                  <TableCell>
                    <Badge variant="default" className={ESTADO_COLORS[e.estado]}>
                      {ESTADO_LABELS[e.estado]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { setEditingEvaluacion(e); setShowForm(true); }}
                        disabled={deletingId === e.id}
                        className="h-8 w-8 p-0"
                        aria-label="Editar evaluación"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(e.id)}
                        disabled={deletingId === e.id}
                        className="h-8 w-8 p-0 text-red-600 hover:bg-red-50"
                        aria-label="Eliminar evaluación"
                      >
                        {deletingId === e.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <EvaluacionForm
        isOpen={showForm}
        onClose={() => { setShowForm(false); setEditingEvaluacion(null); setFormError(""); }}
        onSubmit={editingEvaluacion ? handleUpdate : handleCreate}
        initialData={editingEvaluacion}
        grupos={grupos}
        docentes={docentes}
        isLoading={formLoading}
        title={editingEvaluacion ? "Editar evaluación" : "Nueva evaluación"}
        error={formError}
      />
    </div>
  );
}