"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Modal, Input, Textarea, Button, Select } from "@/components/ui";
import { Trash2, Plus, Code, GripVertical, ChevronUp, ChevronDown, Edit } from "lucide-react";
import { Pregunta, Opcion, OpcionInput, PreguntaInput, PreguntaParte, PreguntaParteInput } from "./types";

interface PreguntaFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (pregunta: PreguntaInput) => void;
  onSaveMultiParte?: (pregunta: PreguntaInput, partes: PreguntaParteInput[]) => void;
  initialData?: Pregunta | null;
  isLoading?: boolean;
}

function getInitialOpciones(initialData?: Pregunta | null): Omit<OpcionInput, "id" | "pregunta_id">[] {
  if (initialData?.opciones) {
    return initialData.opciones.map((o) => ({ texto: o.texto, es_correcta: o.esCorrecta }));
  }
  return [
    { texto: "", es_correcta: false },
    { texto: "", es_correcta: false },
    { texto: "", es_correcta: false },
    { texto: "", es_correcta: false },
  ];
}

const PARTE_TIPO_LABELS: Record<PreguntaParte["tipo"], string> = {
  codigo: "Código (Monaco Editor)",
  explicacion: "Explicación (Textarea)",
  texto: "Texto libre (Textarea)",
  opcion_unica: "Opción única (Radio)",
};

export default function PreguntaForm({
  isOpen,
  onClose,
  onSave,
  onSaveMultiParte,
  initialData,
  isLoading = false,
}: PreguntaFormProps) {
  const [tipo, setTipo] = useState<"cerrada" | "abierta" | "multi_parte">("cerrada");
  const [enunciado, setEnunciado] = useState("");
  const [tiempoSegundos, setTiempoSegundos] = useState(60);
  const [imagenUrl, setImagenUrl] = useState("");
  const [codigoInicial, setCodigoInicial] = useState("");
  const [conEditor, setConEditor] = useState(false);
  const [opciones, setOpciones] = useState<Omit<OpcionInput, "id" | "pregunta_id">[]>(() => getInitialOpciones(initialData));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState("");

  // Partes state (only for "abierta" questions when editing)
  const [partes, setPartes] = useState<PreguntaParte[]>([]);
  const [partesLoading, setPartesLoading] = useState(false);
  const [showPartesModal, setShowPartesModal] = useState(false);
  const [editingParte, setEditingParte] = useState<PreguntaParte | null>(null);
  const [parteFormData, setParteFormData] = useState<{
    tipo: PreguntaParteInput["tipo"];
    orden: number;
    enunciado: string;
    requerido: boolean;
  }>({
    tipo: "codigo",
    orden: 0,
    enunciado: "",
    requerido: true,
  });
  const [parteFormErrors, setParteFormErrors] = useState<Record<string, string>>({});

  // Use ref to store initialData for handleSubmit without adding to dependency array
  const initialDataRef = useRef(initialData);
  useEffect(() => {
    initialDataRef.current = initialData;
  }, [initialData]);

  // Fetch partes when editing an "abierta" question
  useEffect(() => {
    if (isOpen && initialData?.id && tipo === "abierta") {
      fetchPartes();
    } else {
      setPartes([]);
    }
  }, [isOpen, initialData?.id, tipo]);

  const fetchPartes = useCallback(async () => {
    if (!initialData?.id) return;
    setPartesLoading(true);
    try {
      const res = await fetch(`/api/docente/preguntas/${initialData.id}/partes`);
      if (res.ok) {
        const data = await res.json();
        setPartes(data.partes || []);
      }
    } catch {
      // Silently fail, partes will be empty
    } finally {
      setPartesLoading(false);
    }
  }, [initialData?.id]);

  // Reset form when opening/closing
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setTipo(initialData.tipo || "cerrada");
      setEnunciado(initialData.enunciado);
      setTiempoSegundos(initialData.tiempoSegundos);
      setImagenUrl(initialData.imagenUrl || "");
      setCodigoInicial(initialData.codigoInicial || "");
      setConEditor(!!initialData.codigoInicial);
      setOpciones(getInitialOpciones(initialData));
    } else {
      setTipo("cerrada");
      setEnunciado("");
      setTiempoSegundos(60);
      setImagenUrl("");
      setCodigoInicial("");
      setConEditor(false);
      setOpciones(getInitialOpciones(null));
    }
    setErrors({});
    setApiError("");
    setPartes([]);
    setEditingParte(null);
    setShowPartesModal(false);
  }, [isOpen, initialData]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const clearError = useCallback((field: string) => {
    setErrors((prev) => {
      if (prev[field]) {
        const next = { ...prev };
        delete next[field];
        return next;
      }
      return prev;
    });
    setApiError("");
  }, []);

  const handleOpcionChange = useCallback(
    (index: number, field: "texto" | "es_correcta", value: string | boolean) => {
      setOpciones((prev) =>
        prev.map((o, i) => (i === index ? { ...o, [field]: value } : o))
      );
      clearError(`opcion-${index}`);
    },
    [clearError]
  );

  const addOpcion = useCallback(() => {
    if (opciones.length < 6) {
      setOpciones((prev) => [...prev, { texto: "", es_correcta: false }]);
    }
  }, [opciones.length]);

  const removeOpcion = useCallback((index: number) => {
    if (opciones.length > 2) {
      setOpciones((prev) => prev.filter((_, i) => i !== index));
    }
  }, [opciones.length]);

  // Partes functions
  const handleParteFormChange = useCallback((field: keyof Omit<PreguntaParteInput, "pregunta_id">, value: any) => {
    setParteFormData((prev) => ({ ...prev, [field]: value }));
    setParteFormErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const validateParteForm = useCallback(() => {
    const newErrors: Record<string, string> = {};
    if (!parteFormData.tipo) newErrors.tipo = "Tipo es requerido";
    if (parteFormData.orden < 0) newErrors.orden = "Orden debe ser >= 0";
    setParteFormErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [parteFormData]);

  const openAddParte = useCallback(() => {
    const nextOrden = partes.length > 0 ? Math.max(...partes.map(p => p.orden)) + 1 : 0;
    setEditingParte(null);
    setParteFormData({
      tipo: "codigo",
      orden: nextOrden,
      enunciado: "",
      requerido: true,
    });
    setParteFormErrors({});
    setShowPartesModal(true);
  }, [partes.length]);

  const openEditParte = useCallback((parte: PreguntaParte) => {
    setEditingParte(parte);
    setParteFormData({
      tipo: parte.tipo,
      orden: parte.orden,
      enunciado: parte.enunciado || "",
      requerido: parte.requerido,
    });
    setParteFormErrors({});
    setShowPartesModal(true);
  }, []);

  const handleSaveParte = useCallback(async () => {
    if (!validateParteForm() || !initialData?.id) return;

    const isEdit = !!editingParte;
    const url = isEdit
      ? `/api/docente/preguntas/${initialData.id}/partes/${editingParte.id}`
      : `/api/docente/preguntas/${initialData.id}/partes`;
    const method = isEdit ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parteFormData),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al guardar parte");
      }
      await fetchPartes();
      setShowPartesModal(false);
      setEditingParte(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al guardar parte";
      setParteFormErrors({ submit: message });
    }
  }, [editingParte, initialData?.id, parteFormData, validateParteForm, fetchPartes]);

  const handleDeleteParte = useCallback(async (parteId: string) => {
    if (!initialData?.id) return;
    if (!confirm("¿Eliminar esta parte? Esta acción no se puede deshacer.")) return;

    try {
      const res = await fetch(`/api/docente/preguntas/${initialData.id}/partes/${parteId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Error al eliminar parte");
      await fetchPartes();
    } catch {
      alert("Error al eliminar parte");
    }
  }, [initialData?.id, fetchPartes]);

  const handleReorderParte = useCallback(
    async (parteId: string, direction: "up" | "down") => {
      if (!initialData?.id) return;
      const parte = partes.find(p => p.id === parteId);
      if (!parte) return;

      const newOrden = direction === "up" ? parte.orden - 1 : parte.orden + 1;
      if (newOrden < 0) return;

      try {
        const res = await fetch(`/api/docente/preguntas/${initialData.id}/partes/${parteId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...parte, orden: newOrden }),
        });
        if (!res.ok) throw new Error("Error al reordenar");
        await fetchPartes();
      } catch {
        alert("Error al reordenar parte");
      }
    },
    [initialData?.id, partes, fetchPartes]
  );

  const validate = useCallback(() => {
    const newErrors: Record<string, string> = {};
    if (!enunciado.trim()) newErrors.enunciado = "El enunciado es requerido";
    if (tiempoSegundos < 10) newErrors.tiempo = "Mínimo 10 segundos";

    if (tipo === "cerrada") {
      let correctCount = 0;
      opciones.forEach((o, i) => {
        if (!o.texto.trim()) newErrors[`opcion-${i}`] = "Texto requerido";
        if (o.es_correcta) correctCount++;
      });
      if (correctCount === 0) newErrors.correcta = "Debe haber al menos una respuesta correcta";
      if (correctCount > 1) newErrors.correcta = "Solo una respuesta correcta permitida";
    }

    if (tipo === "abierta" && conEditor && codigoInicial.length > 50000) {
      newErrors.codigoInicial = "El código inicial no puede exceder 50,000 caracteres";
    }

    if (tipo === "multi_parte" && partes.length === 0) {
      newErrors.partes = "Debe añadir al menos una parte para preguntas multi-parte";
    }

    if (tipo === "multi_parte") {
      const requiredPartes = partes.filter(p => p.requerido).length;
      if (requiredPartes === 0) {
        newErrors.partes = "Debe haber al menos una parte requerida";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [enunciado, tiempoSegundos, opciones, tipo, conEditor, codigoInicial, partes]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!validate()) return;

      const currentInitialData = initialDataRef.current;
      setApiError("");
      try {
        if (tipo === "multi_parte" && onSaveMultiParte) {
          // For multi-parte, save question first then partes
          await onSaveMultiParte(
            {
              tipo: "abierta", // Store as "abierta" in DB, will be transformed to "multi_parte" when fetching
              enunciado: enunciado.trim(),
              imagen_url: imagenUrl.trim() || undefined,
              tiempo_segundos: tiempoSegundos,
              orden: currentInitialData?.orden || 0,
              opciones: [],
              codigo_inicial: undefined,
            },
            partes.map(p => ({
              tipo: p.tipo,
              orden: p.orden,
              enunciado: p.enunciado || null,
              requerido: p.requerido,
            }))
          );
        } else {
          await onSave({
            tipo,
            enunciado: enunciado.trim(),
            imagen_url: imagenUrl.trim() || undefined,
            tiempo_segundos: tiempoSegundos,
            orden: currentInitialData?.orden || 0,
            opciones: tipo === "cerrada"
              ? opciones.map((o, i) => ({
                  id: currentInitialData?.opciones?.[i]?.id || `opt-${Date.now()}-${i}`,
                  pregunta_id: currentInitialData?.id || "",
                  texto: o.texto.trim(),
                  es_correcta: o.es_correcta,
                }))
              : [],
            codigo_inicial: tipo === "abierta" && conEditor ? codigoInicial.trim() : undefined,
          });
        }
      } catch {
        setApiError("Error al guardar la pregunta. Intenta de nuevo.");
      }
    },
    [enunciado, tiempoSegundos, imagenUrl, opciones, tipo, conEditor, codigoInicial, onSave, onSaveMultiParte, validate, partes]
  );

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const isEditing = !!initialData;
  const canManagePartes = (isEditing || tipo === "multi_parte") && (tipo === "abierta" || tipo === "multi_parte");

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? "EDITAR PREGUNTA" : "NUEVA PREGUNTA CERRADA"}
      description="Configura la pregunta y sus opciones"
      size="lg"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button type="submit" form="pregunta-form" loading={isLoading} disabled={isLoading}>
            {isLoading ? "Guardando..." : isEditing ? "Actualizar" : "Crear pregunta"}
          </Button>
        </>
      }
    >
      <form id="pregunta-form" onSubmit={handleSubmit} className="space-y-4">
        {apiError && (
          <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm text-center" role="alert">
            {apiError}
          </div>
        )}

        <Textarea
          label="Enunciado"
          id="enunciado"
          rows={3}
          placeholder="Escribe el enunciado de la pregunta..."
          value={enunciado}
          onChange={(e) => {
            setEnunciado(e.target.value);
            clearError("enunciado");
          }}
          disabled={isLoading}
          error={errors.enunciado}
        />

        <Input
          label="URL de imagen de referencia (opcional)"
          id="imagenUrl"
          type="url"
          placeholder="https://ejemplo.com/imagen.png"
          value={imagenUrl}
          onChange={(e) => setImagenUrl(e.target.value)}
          disabled={isLoading}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Tipo de pregunta"
            id="tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as "cerrada" | "abierta" | "multi_parte")}
            disabled={isLoading}
            options={[
              { value: "cerrada", label: "Opción única (calificación automática)" },
              { value: "abierta", label: "Respuesta abierta (revisión manual)" },
              { value: "multi_parte", label: "Multi-parte (código + explicación/opción/texto)" },
            ]}
          />
        </div>

        {tipo === "abierta" && (
          <div className="space-y-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={conEditor}
                onChange={(e) => setConEditor(e.target.checked)}
                disabled={isLoading}
                className="h-4 w-4 rounded border-[#dedee8] text-[#6543ab] focus:ring-[#6543ab]"
              />
              <span className="text-sm font-medium text-[#232334]">Incluir editor de código</span>
              <Code className="h-4 w-4 text-[#747487]" />
            </label>
            <p className="text-xs text-[#747487] ml-6">
              El alumno podrá editar el código durante la pregunta. Telemetría: paste, typing, copy.
            </p>

            {conEditor && (
              <Textarea
                label="Código inicial (opcional)"
                id="codigoInicial"
                rows={12}
                placeholder="// Escribe aquí el código inicial que verá el alumno\n// Ejemplo:\nfunction suma(a, b) {\n  // TODO: implementar\n  return a + b;\n}"
                value={codigoInicial}
                onChange={(e) => {
                  setCodigoInicial(e.target.value);
                  clearError("codigoInicial");
                }}
                disabled={isLoading}
                error={errors.codigoInicial}
                className="font-mono text-sm"
              />
            )}

            {isEditing && (
              <div className="border-t border-[#dedee8] pt-4 mt-4">
                <p className="text-xs text-[#747487] text-center py-4">
                  Las partes se pueden gestionar después de guardar la pregunta.
                </p>
              </div>
            )}

            {!isEditing && (
              <div className="border-t border-[#dedee8] pt-4 mt-4">
                <p className="text-xs text-[#747487] text-center py-4">
                  Las partes se pueden añadir después de crear la pregunta.
                </p>
              </div>
            )}
          </div>
        )}

        {tipo === "multi_parte" && (
          <div className="space-y-3">
            <p className="text-sm text-[#747487]">
              Las preguntas multi-parte permiten combinar código, explicación, texto libre y opción única en una sola pregunta.
              El alumno ve cada parte en pestañas y no puede volver a partes anteriores.
            </p>

            {canManagePartes && (
              <div className="border-t border-[#dedee8] pt-4 mt-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-sm text-[#232334]">Partes de la pregunta</h4>
                  <Button type="button" variant="primary" size="sm" onClick={openAddParte} disabled={isLoading || partesLoading}>
                    <Plus className="h-4 w-4 mr-1" />
                    Añadir parte
                  </Button>
                </div>
                <p className="text-xs text-[#747487] mb-3">
                  Cada parte se presenta al alumno en orden. El alumno no puede volver a partes anteriores.
                </p>

                {partesLoading ? (
                  <div className="animate-pulse space-y-2">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-12 bg-[#dedee8] rounded-lg" />
                    ))}
                  </div>
                ) : partes.length === 0 ? (
                  <div className="bg-[#fafafa] border border-[#dedee8] rounded-lg p-6 text-center">
                    <p className="text-sm text-[#747487] mb-3">No hay partes configuradas. Añade al menos una parte.</p>
                    <Button type="button" variant="primary" size="sm" onClick={openAddParte} disabled={isLoading}>
                      <Plus className="h-4 w-4 mr-1" />
                      Crear primera parte
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {partes.map((parte, index) => (
                      <div
                        key={parte.id}
                        className="bg-white border border-[#dedee8] rounded-lg p-3 flex items-center gap-3"
                      >
                        <span className="px-2 py-0.5 text-xs bg-[#e0e0e0] text-[#232334] rounded font-mono">
                          {index + 1}
                        </span>
                        <span
                          className="px-2 py-0.5 text-xs bg-[#f0eafb] text-[#6543ab] rounded"
                        >
                          {PARTE_TIPO_LABELS[parte.tipo]}
                        </span>
                        {parte.enunciado && (
                          <span className="text-sm text-[#747487] truncate max-w-[300px]">
                            {parte.enunciado}
                          </span>
                        )}
                        <span className="px-2 py-0.5 text-xs bg-[#f6f6fa] text-[#747487] rounded">
                          {parte.requerido ? "Requerida" : "Opcional"}
                        </span>
                        <div className="flex-1" />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleReorderParte(parte.id, "up")}
                          disabled={index === 0 || isLoading}
                          className="p-1 text-[#747487] hover:text-[#232334]"
                          aria-label="Subir"
                        >
                          <ChevronUp className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleReorderParte(parte.id, "down")}
                          disabled={index === partes.length - 1 || isLoading}
                          className="p-1 text-[#747487] hover:text-[#232334]"
                          aria-label="Bajar"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditParte(parte)}
                          disabled={isLoading}
                          className="p-1 text-[#6543ab] hover:text-[#533a92]"
                          aria-label="Editar"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteParte(parte.id)}
                          disabled={isLoading}
                          className="p-1 text-red-500 hover:text-red-700"
                          aria-label="Eliminar"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Tiempo por pregunta (segundos)"
            id="tiempoSegundos"
            type="number"
            min="10"
            max="3600"
            value={tiempoSegundos}
            onChange={(e) => {
              setTiempoSegundos(Number(e.target.value) || 0);
              clearError("tiempo");
            }}
            disabled={isLoading}
            error={errors.tiempo}
          />
        </div>

        {tipo === "cerrada" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm text-[#232334]">Opciones de respuesta</h4>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={addOpcion}
                disabled={isLoading || opciones.length >= 6}
              >
                <Plus className="h-4 w-4 mr-1" />
                Añadir opción
              </Button>
            </div>

            {opciones.map((opcion, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correcta"
                  checked={opcion.es_correcta}
                  onChange={() => handleOpcionChange(index, "es_correcta", true)}
                  className="h-4 w-4 text-[#6543ab] focus:ring-[#6543ab] cursor-pointer"
                  disabled={isLoading}
                />
                <Input
                  label=""
                  id={`opcion-${index}`}
                  type="text"
                  placeholder={`Opción ${index + 1}`}
                  value={opcion.texto}
                  onChange={(e) => handleOpcionChange(index, "texto", e.target.value)}
                  disabled={isLoading}
                  error={errors[`opcion-${index}`]}
                  className="flex-1"
                />
                {opciones.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeOpcion(index)}
                    disabled={isLoading}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}

            {errors.correcta && (
              <p className="text-sm text-red-600 ml-6">{errors.correcta}</p>
            )}
          </div>
        )}

        {/* Partes modal */}
        {showPartesModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-labelledby="parte-modal-title">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-4">
              <h3 id="parte-modal-title" className="font-semibold text-lg text-[#232334]">
                {editingParte ? "EDITAR PARTE" : "NUEVA PARTE"}
              </h3>

              <div className="space-y-3">
                <Select
                  label="Tipo de parte"
                  id="parte-tipo"
                  value={parteFormData.tipo}
                  onChange={(e) => handleParteFormChange("tipo", e.target.value)}
                  options={[
                    { value: "codigo", label: "Código (Monaco Editor)" },
                    { value: "explicacion", label: "Explicación (Textarea)" },
                    { value: "texto", label: "Texto libre (Textarea)" },
                    { value: "opcion_unica", label: "Opción única (Radio)" },
                  ]}
                  error={parteFormErrors.tipo}
                />

                <Input
                  label="Orden"
                  id="parte-orden"
                  type="number"
                  min="0"
                  value={parteFormData.orden}
                  onChange={(e) => handleParteFormChange("orden", Number(e.target.value) || 0)}
                  error={parteFormErrors.orden}
                />

                <Textarea
                  label="Enunciado específico (opcional)"
                  id="parte-enunciado"
                  rows={3}
                  placeholder="Ej: Explique su solución..."
                  value={parteFormData.enunciado}
                  onChange={(e) => handleParteFormChange("enunciado", e.target.value)}
                />

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={parteFormData.requerido}
                    onChange={(e) => handleParteFormChange("requerido", e.target.checked)}
                    className="h-4 w-4 rounded border-[#dedee8] text-[#6543ab] focus:ring-[#6543ab]"
                  />
                  <span className="text-sm font-medium text-[#232334]">Parte requerida</span>
                </label>
              </div>

              {parteFormErrors.submit && (
                <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm text-center" role="alert">
                  {parteFormErrors.submit}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowPartesModal(false)} disabled={isLoading}>
                  Cancelar
                </Button>
                <Button type="button" onClick={handleSaveParte} disabled={isLoading} loading={isLoading}>
                  {editingParte ? "Actualizar" : "Crear"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}