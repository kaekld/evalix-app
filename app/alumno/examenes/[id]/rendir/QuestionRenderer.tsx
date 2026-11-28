"use client";

import { RadioQuestion } from "./RadioQuestion";
import { TextareaQuestion } from "./TextareaQuestion";
import { MonacoEditorQuestion } from "./MonacoEditorQuestion";
import { MultiPartQuestion } from "./MultiPartQuestion";
import { useExamContext } from "./ExamRendirClient";
import type { Pregunta } from "./types";

interface QuestionRendererProps {
  pregunta: Pregunta;
  respuestaActual: string;
}

export function QuestionRenderer({ pregunta, respuestaActual }: QuestionRendererProps) {
  const { intento } = useExamContext();
  const partesRespondidas = intento.respuestas[pregunta.id]?.partes || {};

  // Pregunta multi-parte (código + explicación, etc.)
  if (pregunta.tipo === "multi_parte" && pregunta.partes && pregunta.partes.length > 0) {
    return <MultiPartQuestion pregunta={pregunta} respuestaActual={respuestaActual} partesRespondidas={partesRespondidas} />;
  }

  // Preguntas simples (compatibilidad hacia atrás)
  switch (pregunta.tipo) {
    case "cerrada":
      return <RadioQuestion pregunta={pregunta} respuestaActual={respuestaActual} />;
    case "abierta_texto":
      return <TextareaQuestion pregunta={pregunta} respuestaActual={respuestaActual} />;
    case "abierta_codigo":
      return <MonacoEditorQuestion pregunta={pregunta} respuestaActual={respuestaActual} />;
    default:
      return (
        <div className="text-[var(--color-danger)] text-sm">
          Tipo de pregunta no soportado: {(pregunta as any).tipo}
        </div>
      );
  }
}