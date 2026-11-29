"use client";

import dynamic from "next/dynamic";
import { useState, useEffect, useCallback, useRef } from "react";
import { useExamContext } from "./ExamRendirClient";
import { useTelemetryContext } from "./TelemetryProvider";
import type { Pregunta, TelemetryEvent } from "./types";

const Editor = dynamic(
  () => import("@monaco-editor/react").then((mod) => mod.Editor),
  { ssr: false, loading: () => <div className="h-[300px] bg-[var(--color-background)] rounded-lg animate-pulse" /> }
);

interface MonacoEditorQuestionProps {
  pregunta: Pregunta;
  respuestaActual: string;
  // Optional props for multi-part integration
  parteId?: string;
  onSave?: (parteId: string, respuesta: string, tiempoSegundos: number, eventos: TelemetryEvent[]) => void;
  onTelemetryEvent?: (event: TelemetryEvent) => void;
  tiempoInicial?: number;
  readOnly?: boolean;
}

export function MonacoEditorQuestion({ 
  pregunta, 
  respuestaActual, 
  parteId,
  onSave,
  onTelemetryEvent,
  tiempoInicial = 0,
  readOnly = false
}: MonacoEditorQuestionProps) {
  const { setIntento, intento } = useExamContext();
  const { monacoHandlers, addEvent } = useTelemetryContext();
  const [code, setCode] = useState(respuestaActual);
  const [tiempoSegundos, setTiempoSegundos] = useState(tiempoInicial);
  const [language, setLanguage] = useState("plaintext");
  const editorRef = useRef<any>(null);
  const lastContentRef = useRef(respuestaActual);

  // Determine preguntaId for telemetry (parteId or pregunta.id)
  const telemetryPreguntaId = parteId || pregunta.id;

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
    setCode(respuestaActual);
    lastContentRef.current = respuestaActual;
  }, [respuestaActual]);

  // Timer
  useEffect(() => {
    const interval = setInterval(() => setTiempoSegundos((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const handleBlur = useCallback(() => {
    // El editor de solo lectura muestra el código del docente: no debe guardar nada
    if (readOnly) return;
    // Save via multi-part callback if provided, otherwise use exam context
    if (parteId && onSave) {
      onSave(parteId, code, tiempoSegundos, []);
    } else {
      // Para preguntas de solo código, el código es la respuesta principal
      const esSoloCodigo = pregunta.tipo === "codigo";
      const newRespuestas = { ...intento.respuestas };
      newRespuestas[pregunta.id] = {
        respuesta: esSoloCodigo ? "" : code,
        codigo_respuesta: esSoloCodigo ? code : undefined,
        tiempo_segundos: tiempoSegundos,
        eventos: [],
        respondida_en: new Date().toISOString(),
      };
      setIntento((prev) => ({ ...prev, respuestas: newRespuestas }));
    }
  }, [readOnly, parteId, onSave, pregunta.id, pregunta.tipo, code, tiempoSegundos, setIntento, intento]);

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
          pregunta_id: telemetryPreguntaId,
        };
        addEvent(event);
        onTelemetryEvent?.(event);
      }
    });

    // Handle blur via editor's onBlur
    editor.onDidBlurEditorWidget(() => {
      handleBlur();
    });
  }, [telemetryPreguntaId, monacoHandlers, addEvent, onTelemetryEvent, handleBlur]);

  const handleChange = useCallback((value: string | undefined) => {
    if (value !== undefined) {
      setCode(value);
    }
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-2 py-1 text-xs font-medium bg-[var(--color-background)] border border-[var(--color-border)] rounded">
            {language}
          </span>
        </div>
        <p className="font-normal text-xs text-[var(--color-text-muted)]">
          Tiempo: {Math.floor(tiempoSegundos / 60)}:{String(tiempoSegundos % 60).padStart(2, "0")}
        </p>
      </div>
      <Editor
        height="300px"
        language={language}
        theme="vs-dark"
        value={code}
        onChange={readOnly ? undefined : handleChange}
        onMount={handleEditorMount}
        options={{
          minimap: { enabled: false },
          fontSize: 14,
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          insertSpaces: true,
          wordWrap: "on",
          contextmenu: false,
          readOnly,
        }}
      />
    </div>
  );
}