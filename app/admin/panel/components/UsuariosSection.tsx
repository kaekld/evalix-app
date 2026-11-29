"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Loader2, AlertCircle, Search, UserCog, User, GraduationCap, Shield } from "lucide-react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableFooter } from "@/components/ui";
import { Badge, StatusBadge } from "@/components/ui";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui";
import { Modal } from "@/components/ui";
import { Select } from "@/components/ui";

interface Usuario {
  id: string;
  nombre_completo: string;
  correo: string;
  rol: "ADMINISTRADOR" | "DOCENTE" | "ALUMNO";
  activo: boolean;
  institucion_id: string | null;
  institucion_nombre: string | null;
  creado_en: string;
  tiene_perfil_admin: boolean;
  tiene_perfil_docente: boolean;
  tiene_perfil_alumno: boolean;
}

interface InstitucionSimple {
  id: string;
  nombre: string;
}

export default function UsuariosSection() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [instituciones, setInstituciones] = useState<InstitucionSimple[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [rolFilter, setRolFilter] = useState<string>("all");
  const [institucionFilter, setInstitucionFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingUsuario, setEditingUsuario] = useState<Usuario | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [formError, setFormError] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [usersRes, instsRes] = await Promise.all([
        fetch(`/api/admin/usuarios?search=${encodeURIComponent(search)}&rol=${rolFilter}&institucion_id=${institucionFilter}`),
        fetch("/api/admin/instituciones-simple"),
      ]);
      if (!usersRes.ok) {
        const data = await usersRes.json();
        throw new Error(data.message || "Error al cargar usuarios");
      }
      if (!instsRes.ok) {
        const data = await instsRes.json();
        throw new Error(data.message || "Error al cargar instituciones");
      }
      const usersData = await usersRes.json();
      const instsData = await instsRes.json();
      setUsuarios(Array.isArray(usersData) ? usersData : []);
      setInstituciones(Array.isArray(instsData) ? instsData : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al cargar datos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [search, rolFilter, institucionFilter]);

  const handleCreate = async (formData: { nombre_completo: string; correo: string; password?: string; rol: string; institucion_id: string; activo: boolean }) => {
    setFormError("");
    try {
      const res = await fetch("/api/admin/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al crear usuario");
      }
      setShowForm(false);
      fetchData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error al crear usuario");
    }
  };

  const handleUpdate = async (formData: { nombre_completo: string; correo: string; rol: string; institucion_id: string; activo: boolean; password?: string }) => {
    if (!editingUsuario) return;
    setFormError("");
    try {
      const res = await fetch(`/api/admin/usuarios/${editingUsuario.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al actualizar usuario");
      }
      setEditingUsuario(null);
      fetchData();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Error al actualizar usuario");
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setDeleteError("");
    try {
      const res = await fetch(`/api/admin/usuarios/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Error al eliminar usuario");
      }
      fetchData();
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "Error al eliminar usuario");
    } finally {
      setDeletingId(null);
    }
  };

  const getRolIcon = (rol: string) => {
    switch (rol) {
      case "ADMINISTRADOR": return <Shield className="w-4 h-4 text-purple-600" />;
      case "DOCENTE": return <GraduationCap className="w-4 h-4 text-green-600" />;
      case "ALUMNO": return <User className="w-4 h-4 text-blue-600" />;
      default: return <UserCog className="w-4 h-4 text-gray-600" />;
    }
  };

  const getRolBadge = (rol: string) => {
    switch (rol) {
      case "ADMINISTRADOR": return <Badge variant="default" className="bg-purple-100 text-purple-700">{rol}</Badge>;
      case "DOCENTE": return <Badge variant="default" className="bg-green-100 text-green-700">{rol}</Badge>;
      case "ALUMNO": return <Badge variant="default" className="bg-blue-100 text-blue-700">{rol}</Badge>;
      default: return <Badge variant="default">{rol}</Badge>;
    }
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
      {/* Header with filters and create button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[var(--color-text-primary)]">Usuarios</h2>
          <p className="text-[var(--color-text-secondary)] mt-1">Gestiona administradores, docentes y alumnos del sistema</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <div className="flex gap-2">
            <Select
              value={rolFilter}
              onValueChange={setRolFilter}
              options={[
                { value: "all", label: "Todos los roles" },
                { value: "ADMINISTRADOR", label: "Administradores" },
                { value: "DOCENTE", label: "Docentes" },
                { value: "ALUMNO", label: "Alumnos" },
              ]}
              className="w-48"
            />
            <Select
              value={institucionFilter}
              onValueChange={setInstitucionFilter}
              options={[{ value: "all", label: "Todas las instituciones" }, ...instituciones.map((i) => ({ value: i.id, label: i.nombre }))]}
              className="w-56"
            />
          </div>
          <Button onClick={() => { setEditingUsuario(null); setShowForm(true); setFormError(""); }} icon={<Plus className="w-4 h-4" />}>
            Nuevo usuario
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Users table */}
      <div className="bg-white rounded-xl border border-[var(--color-border)] overflow-hidden">
        <Table striped hoverable>
          <TableHeader>
            <TableRow>
              <TableHead>Usuario</TableHead>
              <TableHead>Correo</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Institución</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Creado</TableHead>
              <TableHead align="right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="px-6 py-12 text-center text-[var(--color-text-secondary)]">
                  No hay usuarios registrados
                </TableCell>
              </TableRow>
            ) : (
              usuarios.map((usr) => (
                <TableRow key={usr.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
                        {getRolIcon(usr.rol)}
                      </div>
                      <span className="font-medium text-[var(--color-text-primary)]">{usr.nombre_completo}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-sm text-[var(--color-text-secondary)]">{usr.correo}</TableCell>
                  <TableCell>{getRolBadge(usr.rol)}</TableCell>
                  <TableCell className="text-[var(--color-text-secondary)]">{usr.institucion_nombre || "—"}</TableCell>
                  <TableCell>
                    <StatusBadge status={usr.activo ? "active" : "inactive"} />
                  </TableCell>
                  <TableCell className="text-[var(--color-text-secondary)] text-sm">
                    {new Date(usr.creado_en).toLocaleDateString("es-ES")}
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setEditingUsuario(usr)}
                        disabled={deletingId === usr.id}
                        className="p-2 text-[var(--color-text-muted)] hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors disabled:opacity-50"
                        title="Editar"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDelete(usr.id)}
                        disabled={deletingId === usr.id}
                        className={`p-2 transition-colors rounded-lg ${
                          deletingId === usr.id
                            ? "text-[var(--color-text-muted)]"
                            : "text-[var(--color-text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
                        }`}
                        title="Eliminar"
                      >
                        {deletingId === usr.id ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Trash2 className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {deleteError && (
          <TableFooter>
            <div className="p-4 border-t border-[var(--color-border)] bg-red-50 text-red-700 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              {deleteError}
            </div>
          </TableFooter>
        )}
      </div>

      {/* Create/Edit Modal */}
      {(showForm || editingUsuario) && (
        <UsuarioForm
          isOpen
          onClose={() => { setShowForm(false); setEditingUsuario(null); setFormError(""); }}
          onSubmit={editingUsuario ? handleUpdate : handleCreate}
          initialData={editingUsuario || null}
          instituciones={instituciones}
          isLoading={deletingId !== null}
          title={editingUsuario ? "Editar usuario" : "Nuevo usuario"}
          error={formError}
        />
      )}
    </div>
  );
}

interface UsuarioFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { nombre_completo: string; correo: string; password?: string; rol: string; institucion_id: string; activo: boolean }) => void;
  initialData: Usuario | null;
  instituciones: InstitucionSimple[];
  isLoading: boolean;
  title: string;
  error?: string;
}

function UsuarioForm({ isOpen, onClose, onSubmit, initialData, instituciones, isLoading, title, error }: UsuarioFormProps) {
  const [nombre_completo, setNombreCompleto] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState<"ADMINISTRADOR" | "DOCENTE" | "ALUMNO">("ALUMNO");
  const handleRolChange = (value: string) => setRol(value as "ADMINISTRADOR" | "DOCENTE" | "ALUMNO");
  const [institucion_id, setInstitucionId] = useState("");
  const [activo, setActivo] = useState(true);

  useEffect(() => {
    if (initialData) {
      setNombreCompleto(initialData.nombre_completo);
      setCorreo(initialData.correo);
      setRol(initialData.rol);
      setInstitucionId(initialData.institucion_id || "");
      setActivo(initialData.activo);
      setPassword("");
    } else {
      setNombreCompleto("");
      setCorreo("");
      setPassword("");
      setRol("ALUMNO");
      setInstitucionId("");
      setActivo(true);
    }
  }, [initialData, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pwd = password.trim();
    if (!nombre_completo.trim() || !correo.trim() || (!initialData && !pwd) || !rol) {
      return;
    }
    onSubmit({ nombre_completo: nombre_completo.trim(), correo: correo.trim(), password: pwd || undefined, rol, institucion_id: institucion_id || "", activo });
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
            <label htmlFor="nombre_completo" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Nombre completo *
            </label>
            <Input
              id="nombre_completo"
              value={nombre_completo}
              onChange={(e) => setNombreCompleto(e.target.value)}
              placeholder="Juan Pérez García"
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="correo" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Correo electrónico *
            </label>
            <Input
              id="correo"
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="juan@ejemplo.com"
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Contraseña {initialData ? "(dejar vacío para no cambiar)" : "*"}
            </label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={initialData ? "••••••••" : "Mínimo 8 caracteres"}
              required={!initialData}
              minLength={8}
            />
          </div>

          <div>
            <label htmlFor="rol" className="block text-sm font-medium text-[var(--color-text-secondary)] mb-1">
              Rol *
            </label>
            <Select
              id="rol"
              value={rol}
              onValueChange={handleRolChange}
              options={[
                { value: "ADMINISTRADOR", label: "Administrador" },
                { value: "DOCENTE", label: "Docente" },
                { value: "ALUMNO", label: "Alumno" },
              ]}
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
              <span className="text-sm text-[var(--color-text-primary)]">Usuario activo</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? "Guardando..." : initialData ? "Actualizar" : "Crear"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}