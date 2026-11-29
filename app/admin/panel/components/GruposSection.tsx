"use client";

import { useState, useEffect } from "react";
import { Loader2, AlertCircle, Search, Users, FolderOpen, FileText } from "lucide-react";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui";
import { Badge, StatusBadge } from "@/components/ui";
import { Button } from "@/components/ui";
import { Input } from "@/components/ui";
import { Select } from "@/components/ui";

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

export default function GruposSection() {
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [instituciones, setInstituciones] = useState<InstitucionSimple[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [institucionFilter, setInstitucionFilter] = useState<string>("all");

  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const [groupsRes, instsRes] = await Promise.all([
        fetch(`/api/admin/grupos?search=${encodeURIComponent(search)}&institucion_id=${institucionFilter}`),
        fetch("/api/admin/instituciones-simple"),
      ]);
      if (!groupsRes.ok) {
        const data = await groupsRes.json();
        throw new Error(data.message || "Error al cargar grupos");
      }
      if (!instsRes.ok) {
        const data = await instsRes.json();
        throw new Error(data.message || "Error al cargar instituciones");
      }
      const groupsData = await groupsRes.json();
      const instsData = await instsRes.json();
      setGrupos(Array.isArray(groupsData) ? groupsData : []);
      setInstituciones(Array.isArray(instsData) ? instsData : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error al cargar datos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [search, institucionFilter]);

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
            </TableRow>
          </TableHeader>
          <TableBody>
            {grupos.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="px-6 py-12 text-center text-[var(--color-text-secondary)]">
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
                  <TableCell className="font-mono text-sm text-[var(--color-text-secondary)]">{g.codigo}</TableCell>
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
                  <TableCell className="text-[var(--color-text-secondary)] text-sm">
                    {new Date(g.creado_en).toLocaleDateString("es-ES")}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}