"use client";

import { RadioQuestion } from "./RadioQuestion";
import { TextareaQuestion } from "./TextareaQuestion";
import { MonacoEditorQuestion } from "./MonacoEditorQuestion";
import { CombinedQuestion } from "./CombinedQuestion";
import { useExamContext } from "./ExamRendirClient";
import type { Pregunta } from "./types";

interface QuestionRendererProps {
  pregunta: Pregunta;
  respuestaActual: string;
}

export function QuestionRenderer({ pregunta, respuestaActual }: QuestionRendererProps) {
  const { intento } = useExamContext();
  
  // Obtener código guardado si existe
  const codigoGuardado = intento.respuestas[pregunta.id]?.codigo_respuesta;

  // Tipo "codigo": solo editor Monaco, la respuesta ES el código
  if (pregunta.tipo === "codigo") {
    return (
      <MonacoEditorQuestion
        pregunta={pregunta}
        respuestaActual={codigoGuardado || pregunta.codigo_inicial || ""}
      />
    );
  }

  // Si tiene editor de código Y es editable, usar CombinedQuestion
  if (pregunta.has_code_editor && pregunta.editor_editable) {
    return (
      <CombinedQuestion
        pregunta={pregunta}
        respuestaActual={respuestaActual}
        codigoActual={codigoGuardado || pregunta.codigo_inicial || ""}
      />
    );
  }

  // Si tiene editor de código pero NO es editable (solo lectura)
  if (pregunta.has_code_editor && !pregunta.editor_editable) {
    return (
      <div className="space-y-3">
        <MonacoEditorQuestion
          pregunta={pregunta}
          respuestaActual={pregunta.codigo_inicial || ""}
          readOnly={true}
        />
        {pregunta.tipo === "cerrada" && (
          <RadioQuestion pregunta={pregunta} respuestaActual={respuestaActual} />
        )}
        {pregunta.tipo === "abierta" && (
          <TextareaQuestion pregunta={pregunta} respuestaActual={respuestaActual} />
        )}
      </div>
    );
  }

  // Preguntas simples sin editor
  switch (pregunta.tipo) {
    case "cerrada":
      return <RadioQuestion pregunta={pregunta} respuestaActual={respuestaActual} />;
    case "abierta":
      return <TextareaQuestion pregunta={pregunta} respuestaActual={respuestaActual} />;
    default:
      return (
        <div className="text-[var(--color-danger)] text-sm">
          Tipo de pregunta no soportado: {pregunta.tipo}
        </div>
      );
  }
}