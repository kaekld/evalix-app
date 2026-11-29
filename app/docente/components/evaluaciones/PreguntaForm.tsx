"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Modal, Input, Textarea, Button, Select } from "@/components/ui";
import { Trash2, Plus, Code } from "lucide-react";
import { Pregunta, PreguntaInput } from "./types";

interface PreguntaFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (pregunta: PreguntaInput) => void;
  initialData?: Pregunta | null;
  isLoading?: boolean;
}

type OpcionForm = { id?: string; texto: string; es_correcta: boolean };

function getInitialOpciones(initialData?: Pregunta | null): OpcionForm[] {
  if (initialData?.opciones) {
    return initialData.opciones.map((o) => ({ id: o.id, texto: o.texto, es_correcta: o.esCorrecta }));
  }
  return [
    { texto: "", es_correcta: false },
    { texto: "", es_correcta: false },
    { texto: "", es_correcta: false },
    { texto: "", es_correcta: false },
  ];
}

export default function PreguntaForm({
  isOpen,
  onClose,
  onSave,
  initialData,
  isLoading = false,
}: PreguntaFormProps) {
  const [tipo, setTipo] = useState<"cerrada" | "abierta">("cerrada");
  const [enunciado, setEnunciado] = useState("");
  const [tiempoSegundos, setTiempoSegundos] = useState(60);
  const [imagenUrl, setImagenUrl] = useState("");
  const [codigoInicial, setCodigoInicial] = useState("");
  const [conEditor, setConEditor] = useState(false);
  const [editorEditable, setEditorEditable] = useState(false);
  const [opciones, setOpciones] = useState<OpcionForm[]>(() => getInitialOpciones(initialData));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState("");

  // Use ref to store initialData for handleSubmit without adding to dependency array
  const initialDataRef = useRef(initialData);
  useEffect(() => {
    initialDataRef.current = initialData;
  }, [initialData]);

  // Reset form when opening/closing
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      const hasEditor = !!initialData.codigoInicial || !!initialData.editorEditable;
      setTipo(initialData.tipo);
      setEnunciado(initialData.enunciado);
      setTiempoSegundos(initialData.tiempoSegundos ?? 60);
      setImagenUrl(initialData.imagenUrl || "");
      setCodigoInicial(initialData.codigoInicial || "");
      setConEditor(hasEditor);
      setEditorEditable(hasEditor && !!initialData.editorEditable);
      setOpciones(getInitialOpciones(initialData));
    } else {
      setTipo("cerrada");
      setEnunciado("");
      setTiempoSegundos(60);
      setImagenUrl("");
      setCodigoInicial("");
      setConEditor(false);
      setEditorEditable(false);
      setOpciones(getInitialOpciones(null));
    }
    setErrors({});
    setApiError("");
  }, [isOpen, initialData]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Disable editorEditable when conEditor is unchecked by user
  const handleConEditorChange = useCallback((checked: boolean) => {
    setConEditor(checked);
    if (!checked) {
      setEditorEditable(false);
    }
  }, []);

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
        prev.map((o, i) => {
          if (i === index) {
            return { ...o, [field]: value };
          }
          if (field === "es_correcta" && value === true) {
            return { ...o, es_correcta: false };
          }
          return o;
        })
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

    if (conEditor && codigoInicial.length > 50000) {
      newErrors.codigoInicial = "El código inicial no puede exceder 50,000 caracteres";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [enunciado, tiempoSegundos, opciones, tipo, conEditor, codigoInicial]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!validate()) return;

      const currentInitialData = initialDataRef.current;
      setApiError("");
      try {
        await onSave({
          tipo,
          enunciado: enunciado.trim(),
          imagen_url: imagenUrl.trim(),
          tiempo_segundos: tiempoSegundos,
          orden: currentInitialData?.orden || 0,
          opciones: tipo === "cerrada"
            ? opciones.map((o) => ({
                id: o.id ?? "",
                pregunta_id: currentInitialData?.id || "",
                texto: o.texto.trim(),
                es_correcta: o.es_correcta,
              }))
            : [],
          codigo_inicial: conEditor ? codigoInicial.trim() : "",
          editor_editable: conEditor && editorEditable,
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Error al guardar la pregunta. Intenta de nuevo.";
        setApiError(message);
      }
    },
    [enunciado, tiempoSegundos, imagenUrl, opciones, tipo, conEditor, editorEditable, codigoInicial, onSave, validate]
  );

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const isEditing = !!initialData;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? "EDITAR PREGUNTA" : "NUEVA PREGUNTA"}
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
            onChange={(e) => setTipo(e.target.value as "cerrada" | "abierta")}
            disabled={isLoading}
            options={[
              { value: "cerrada", label: "Opción única (calificación automática)" },
              { value: "abierta", label: "Respuesta abierta (revisión manual)" },
            ]}
          />
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={conEditor}
              onChange={(e) => handleConEditorChange(e.target.checked)}
              disabled={isLoading}
              className="h-4 w-4 rounded border-[#dedee8] text-[#6543ab] focus:ring-[#6543ab]"
            />
            <span className="text-sm font-medium text-[#232334]">Incluir editor de código</span>
            <Code className="h-4 w-4 text-[#747487]" />
          </label>
          <p className="text-xs text-[#747487] ml-6">
            El docente puede proporcionar código inicial que el alumno verá. Telemetría: paste, typing, copy.
          </p>

          {conEditor && (
            <>
              <Textarea
                label="Código inicial (opcional)"
                id="codigoInicial"
                rows={10}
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

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editorEditable}
                  onChange={(e) => setEditorEditable(e.target.checked)}
                  disabled={isLoading}
                  className="h-4 w-4 rounded border-[#dedee8] text-[#6543ab] focus:ring-[#6543ab]"
                />
                <span className="text-sm font-medium text-[#232334]">Editable por el alumno</span>
              </label>
              <p className="text-xs text-[#747487] ml-6">
                Si está activo, el alumno podrá modificar el código y enviarlo junto con su respuesta (opción única o texto libre).
              </p>
            </>
          )}
        </div>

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
      </form>
    </Modal>
  );
}