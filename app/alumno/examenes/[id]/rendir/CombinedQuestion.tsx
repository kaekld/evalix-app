"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useExamContext } from "./ExamRendirClient";
import { useTelemetryContext } from "./TelemetryProvider";
import { RadioQuestion } from "./RadioQuestion";
import { TextareaQuestion } from "./TextareaQuestion";
import type { Pregunta, TelemetryEvent } from "./types";

const Editor = dynamic(
  () => import("@monaco-editor/react").then((mod) => mod.Editor),
  { ssr: false, loading: () => <div className="h-[300px] bg-[var(--color-background)] rounded-lg animate-pulse" /> }
);

interface CombinedQuestionProps {
  pregunta: Pregunta;
  respuestaActual: string;
  codigoActual: string;
}

export function CombinedQuestion({ pregunta, respuestaActual, codigoActual }: CombinedQuestionProps) {
  const { setIntento, intento } = useExamContext();
  const { monacoHandlers, addEvent } = useTelemetryContext();
  const [code, setCode] = useState(codigoActual);
  const [tiempoSegundos, setTiempoSegundos] = useState(0);
  const [language, setLanguage] = useState("plaintext");
  const editorRef = useRef<any>(null);
  const lastContentRef = useRef(codigoActual);

  useEffect(() => {
    const ext = pregunta.enunciado?.match(/\.(py|js|ts|java|cpp|c|cs|go|rs|rb|php|sql|html|css|json|xml|yaml|yml|sh|bash|ps1|bat|md|txt)$/i);
    if (ext) {
      const langMap: Record<string, string> = {
        py: "python", js: "javascript", ts: "typescript", java: "java", cpp: "cpp",
        c: "c", cs: "csharp", go: "go", rs: "rust", rb: "ruby", php: "php",
        sql: "sql", html: "html", css: "css", json: "json", xml: "xml",
        yaml: "yaml", yml: "yaml", sh: "shell", bash: "shell", ps1: "powershell",
        bat: "bat", md: "markdown", txt: "plaintext",
      };
      setLanguage(langMap[ext[1].toLowerCase()] || "plaintext");
    }
  }, [pregunta.enunciado]);

  useEffect(() => {
    setCode(codigoActual);
    lastContentRef.current = codigoActual;
  }, [codigoActual]);

  // Timer
  useEffect(() => {
    const interval = setInterval(() => setTiempoSegundos((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const handleBlur = useCallback(() => {
    // Save both code and answer
    const newRespuestas = { ...intento.respuestas };
    newRespuestas[pregunta.id] = {
      ...intento.respuestas[pregunta.id],
      respuesta: respuestaActual,
      codigo_respuesta: code,
      tiempo_segundos: tiempoSegundos,
      eventos: [],
      respondida_en: new Date().toISOString(),
    };
    setIntento((prev) => ({ ...prev, respuestas: newRespuestas }));
  }, [pregunta.id, respuestaActual, code, tiempoSegundos, setIntento, intento]);

  const handleEditorMount = useCallback((editor: any) => {
    editorRef.current = editor;

    editor.onDidChangeModelContent((e: any) => {
      const model = editor.getModel();
      const newContent = model.getValue();
      const changes = e.changes;

      for (const change of changes) {
        if (change.text && change.text.length > 1 && change.text.includes("\n")) {
          monacoHandlers.onPaste?.(change.text.join("\n"));
        }
      }

      if (newContent.length > lastContentRef.current.length + 50) {
        monacoHandlers.onPaste?.(newContent.slice(lastContentRef.current.length));
      }

      lastContentRef.current = newContent;
      monacoHandlers.onDidChangeModelContent?.();
    });

    editor.onKeyDown((e: any) => {
      if ((e.ctrlKey || e.metaKey) && e.keyCode === 67) {
        const event = {
          type: "copy_attempt" as const,
          timestamp: new Date().toISOString(),
          pregunta_id: pregunta.id,
        };
        addEvent(event);
      }
    });

    // Handle blur via editor's onBlur
    editor.onDidBlurEditorWidget(() => {
      handleBlur();
    });
  }, [pregunta.id, monacoHandlers, addEvent, handleBlur]);

  const handleChange = useCallback((value: string | undefined) => {
    if (value !== undefined) {
      setCode(value);
    }
  }, []);

  // Render answer component based on question type
  const renderAnswer = () => {
    if (pregunta.tipo === "cerrada") {
      return <RadioQuestion pregunta={pregunta} respuestaActual={respuestaActual} />;
    }
    return <TextareaQuestion pregunta={pregunta} respuestaActual={respuestaActual} />;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-2 py-1 text-xs font-medium bg-[var(--color-background)] border border-[var(--color-border)] rounded">
            {language} (editable)
          </span>
          <span className="px-2 py-1 text-xs font-medium bg-[var(--color-success-bg)] text-[var(--color-success)] border border-[var(--color-success)] rounded">
            Se envía código + respuesta
          </span>
        </div>
        <p className="font-normal text-xs text-[var(--color-text-muted)]">
          Tiempo: {Math.floor(tiempoSegundos / 60)}:{String(tiempoSegundos % 60).padStart(2, "0")}
        </p>
      </div>

      {/* Editor de código (arriba) */}
      <div className="border border-[var(--color-border)] rounded-lg overflow-hidden">
        <Editor
          height="250px"
          language={language}
          theme="vs-dark"
          value={code}
          onChange={handleChange}
          onMount={handleEditorMount}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            insertSpaces: true,
            wordWrap: "on",
            contextmenu: false,
            readOnly: false,
          }}
        />
      </div>

      {/* Separador */}
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[var(--color-border)]" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="bg-white px-2 text-[var(--color-text-muted)]">Tu respuesta</span>
        </div>
      </div>

      {/* Respuesta (abajo) */}
      <div className="pt-2">
        {renderAnswer()}
      </div>
    </div>
  );
}