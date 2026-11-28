"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save, Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { Select } from "@/components/ui";

interface Grupo {
  id: string;
  nombre: string;
  codigo: string;
  categoria: string;
  descripcion: string | null;
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
  institucion_id: string;
}

type NivelEstricto = 'permisivo' | 'estricto' | 'desactivado';

interface Configuracion {
  id: string;
  grupo_id: string;
  permitir_revision: boolean;
  permitir_autoinscripcion: boolean;
  nivel_estricto: NivelEstricto;
  creado_en: string;
  actualizado_en: string;
}

interface GrupoConfiguracionProps {
  grupo: Grupo;
  configuracion: Configuracion | null;
}

const categoriaOptions = [
  { value: "Programación", label: "Programación" },
  { value: "Sistemas", label: "Sistemas" },
  { value: "Estructuras de Datos", label: "Estructuras de Datos" },
  { value: "Bases de Datos", label: "Bases de Datos" },
  { value: "Redes", label: "Redes" },
  { value: "Inteligencia Artificial", label: "Inteligencia Artificial" },
  { value: "Matemáticas", label: "Matemáticas" },
  { value: "Física", label: "Física" },
  { value: "Química", label: "Química" },
  { value: "Otros", label: "Otros" },
];

const defaultConfig: Configuracion = {
  id: "",
  grupo_id: "",
  permitir_revision: true,
  permitir_autoinscripcion: false,
  nivel_estricto: 'permisivo',
  creado_en: "",
  actualizado_en: "",
};

interface FormData {
  // Grupo fields
  nombre: string;
  codigo: string;
  categoria: string;
  descripcion: string;
  activo: boolean;
  // Configuracion fields
  permitir_revision: boolean;
  permitir_autoinscripcion: boolean;
  nivel_estricto: NivelEstricto;
}

export default function GrupoConfiguracion({ grupo, configuracion: serverConfig }: GrupoConfiguracionProps) {
  const router = useRouter();
  const config = serverConfig || { ...defaultConfig, grupo_id: grupo.id };
  const [formData, setFormData] = useState<FormData>({
    // Grupo fields
    nombre: grupo.nombre,
    codigo: grupo.codigo,
    categoria: grupo.categoria,
    descripcion: grupo.descripcion || "",
    activo: grupo.activo,
    // Configuracion fields
    permitir_revision: config.permitir_revision,
    permitir_autoinscripcion: config.permitir_autoinscripcion,
    nivel_estricto: config.nivel_estricto,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      setFormData((prev) => ({ ...prev, [name]: (e.target as HTMLInputElement).checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
    setMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const payload = {
        // Grupo fields
        nombre: formData.nombre.trim(),
        codigo: formData.codigo.trim().toUpperCase(),
        categoria: formData.categoria.trim(),
        descripcion: formData.descripcion.trim() || null,
        activo: formData.activo,
        // Configuracion fields
        permitir_revision: formData.permitir_revision,
        permitir_autoinscripcion: formData.permitir_autoinscripcion,
        nivel_estricto: formData.nivel_estricto,
      };

      const res = await fetch(`/api/docente/grupos/${grupo.id}/configuracion`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al guardar configuración");
      }

      setMessage({ type: "success", text: "Configuración guardada correctamente" });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Error al guardar configuración" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with back button */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="p-2 rounded-lg text-zinc-500 hover:text-zinc-700 hover:bg-white transition-colors"
          aria-label="Volver"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <p className="text-sm text-zinc-500">Grupo / {grupo.nombre}</p>
          <h1 className="font-semibold text-2xl leading-relaxed text-[#232334] tracking-tight">
            Configuración
          </h1>
        </div>
      </div>

      {/* Config form */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#dedee8] rounded-xl overflow-hidden">
        {/* Sección 1: Información del grupo (editable) */}
        <div className="p-4 border-b border-[#dedee8] bg-[#f6f6fa]">
          <h2 className="font-semibold text-zinc-900">Información del grupo</h2>
        </div>
        <div className="p-4 space-y-6">
          {message && (
            <div className={`flex items-center gap-3 p-4 rounded-lg ${
              message.type === "success"
                ? "bg-green-50 border border-green-200 text-green-700"
                : "bg-red-50 border border-red-200 text-red-700"
            }`}>
              {message.type === "success" ? (
                <CheckCircle className="h-5 w-5 flex-shrink-0" />
              ) : (
                <AlertCircle className="h-5 w-5 flex-shrink-0" />
              )}
              <p>{message.text}</p>
            </div>
          )}

          {/* Nombre */}
          <div className="py-3 border-b border-[#dedee8]">
            <label htmlFor="nombre" className="block">
              <p className="font-medium text-zinc-900">Nombre del grupo <span className="text-red-500">*</span></p>
            </label>
            <div className="mt-2">
              <input
                type="text"
                id="nombre"
                name="nombre"
                value={formData.nombre}
                onChange={handleChange}
                required
                maxLength={100}
                className="w-full max-w-md px-3 py-2 rounded-lg border border-[#dedee8] focus:outline-none focus:ring-2 focus:ring-[#6543ab]/20 focus:border-[#6543ab] transition-colors"
              />
            </div>
          </div>

          {/* Código */}
          <div className="py-3 border-b border-[#dedee8]">
            <label htmlFor="codigo" className="block">
              <p className="font-medium text-zinc-900">Código <span className="text-red-500">*</span></p>
              <p className="text-sm text-zinc-500">Identificador único del grupo (se convierte a mayúsculas)</p>
            </label>
            <div className="mt-2">
              <input
                type="text"
                id="codigo"
                name="codigo"
                value={formData.codigo}
                onChange={handleChange}
                required
                maxLength={20}
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-[#dedee8] focus:outline-none focus:ring-2 focus:ring-[#6543ab]/20 focus:border-[#6543ab] transition-colors uppercase"
              />
            </div>
          </div>

          {/* Categoría */}
          <div className="py-3 border-b border-[#dedee8]">
            <Select
              label="Categoría"
              id="categoria"
              name="categoria"
              value={formData.categoria}
              onChange={handleChange}
              required
              placeholder="Selecciona una categoría"
              options={categoriaOptions}
              className="w-full max-w-md"
            />
          </div>

          {/* Descripción */}
          <div className="py-3 border-b border-[#dedee8]">
            <label htmlFor="descripcion" className="block">
              <p className="font-medium text-zinc-900">Descripción</p>
            </label>
            <div className="mt-2">
              <textarea
                id="descripcion"
                name="descripcion"
                value={formData.descripcion}
                onChange={handleChange}
                rows={3}
                className="w-full max-w-2xl px-3 py-2 rounded-lg border border-[#dedee8] focus:outline-none focus:ring-2 focus:ring-[#6543ab]/20 focus:border-[#6543ab] transition-colors resize-y"
                placeholder="Descripción opcional del grupo..."
              />
            </div>
          </div>

          {/* Activo */}
          <div className="flex items-center justify-between py-3">
            <div>
              <p className="font-medium text-zinc-900">Grupo activo</p>
              <p className="text-sm text-zinc-500">
                Los estudiantes solo pueden ver y acceder a grupos activos
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                name="activo"
                checked={formData.activo}
                onChange={handleChange}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#6543ab]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#6543ab]"></div>
            </label>
          </div>
        </div>

        {/* Sección 2: Opciones de evaluación */}
        <div className="p-4 border-b border-[#dedee8] bg-[#f6f6fa]">
          <h2 className="font-semibold text-zinc-900">Opciones de evaluación</h2>
        </div>
        <div className="p-4 space-y-6">
          {/* Permitir revisión */}
          <div className="flex items-center justify-between py-3 border-b border-[#dedee8]">
            <div>
              <p className="font-medium text-zinc-900">Permitir solicitud de revisión</p>
              <p className="text-sm text-zinc-500">
                Los estudiantes pueden solicitar revisión de sus respuestas abiertas después de la calificación
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                name="permitir_revision"
                checked={formData.permitir_revision}
                onChange={handleChange}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#6543ab]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#6543ab]"></div>
            </label>
          </div>

          {/* Permitir autoinscripción */}
          <div className="flex items-center justify-between py-3 border-b border-[#dedee8]">
            <div>
              <p className="font-medium text-zinc-900">Permitir autoinscripción</p>
              <p className="text-sm text-zinc-500">
                Los estudiantes pueden inscribirse al grupo usando el código sin aprobación del docente
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                name="permitir_autoinscripcion"
                checked={formData.permitir_autoinscripcion}
                onChange={handleChange}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#6543ab]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#6543ab]"></div>
            </label>
          </div>

          {/* Nivel de estrictez (antitrampa) */}
          <div className="py-3 border-b border-[#dedee8]">
            <label htmlFor="nivel_estricto" className="block">
              <p className="font-medium text-zinc-900">Nivel de estrictez antitrampa</p>
              <p className="text-sm text-zinc-500">
                Controla la sensibilidad del sistema de detección de conductas sospechosas durante el examen
              </p>
            </label>
            <div className="mt-2">
              <select
                id="nivel_estricto"
                name="nivel_estricto"
                value={formData.nivel_estricto}
                onChange={handleChange}
                className="w-full max-w-xs px-3 py-2 rounded-lg border border-[#dedee8] focus:outline-none focus:ring-2 focus:ring-[#6543ab]/20 focus:border-[#6543ab] transition-colors"
              >
                <option value="permisivo">Permisivo — Solo alertas básicas (cambio de pestaña prolongado)</option>
                <option value="estricto">Estricto — Detección agresiva (patrones de pegado, inactividad, ritmo anómalo)</option>
                <option value="desactivado">Desactivado — Sin monitoreo antifraude</option>
              </select>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#dedee8] bg-[#f6f6fa] flex justify-end gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="h-11 px-6 rounded-lg border border-[#dedee8] font-semibold text-sm text-zinc-700 transition hover:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:ring-offset-2 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-11 px-6 rounded-lg bg-[#6543AB] font-semibold text-sm text-white transition hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:ring-offset-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Guardando...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Guardar cambios
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}