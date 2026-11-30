export interface Grupo {
  id: string;
  nombre: string;
  codigo: string;
}

export interface Evaluacion {
  id: string;
  titulo: string;
  fecha: string;
  hora?: string;
  status: "pendiente" | "publicada" | "finalizada";
  grupoId: string;
  grupoNombre: string;
  descripcion?: string;
  tiempoExamen?: number; // Total exam time in minutes
  ordenAleatorio?: boolean;
  preguntas?: Pregunta[];
}

export interface PreguntaParte {
  id: string;
  preguntaId: string;
  tipo: "codigo" | "explicacion" | "texto" | "opcion_unica";
  orden: number;
  enunciado: string | null;
  requerido: boolean;
}

export interface Pregunta {
  id: string;
  evaluacionId: string;
  tipo: "cerrada" | "abierta" | "codigo";
  enunciado: string;
  imagenUrl?: string;
  tiempoSegundos: number;
  orden: number;
  opciones?: Opcion[];
  codigoInicial?: string; // Código inicial para editor (opcional)
  editorEditable?: boolean; // Si el alumno puede editar el código y enviarlo junto a la respuesta
}

export interface Opcion {
  id: string;
  preguntaId: string;
  texto: string;
  esCorrecta: boolean;
}

// API payload types (snake_case for backend)
export interface OpcionInput {
  id: string;
  pregunta_id: string;
  texto: string;
  es_correcta: boolean;
}

export interface PreguntaInput {
  tipo: "cerrada" | "abierta" | "codigo";
  enunciado: string;
  imagen_url?: string;
  tiempo_segundos: number;
  orden?: number;
  opciones: OpcionInput[];
  codigo_inicial?: string; // Código inicial para editor (opcional)
  editor_editable?: boolean; // Si el alumno puede editar el código y enviarlo junto a la respuesta
}

export const statuses = [
  { value: "pendiente", label: "Pendientes" },
  { value: "publicada", label: "Publicadas" },
  { value: "finalizada", label: "Finalizadas" },
] as const;

export const getEvaluacionStatusStyles = (status: Evaluacion["status"]) => {
  switch (status) {
    case "pendiente":
      return {
        bg: "bg-slate-100",
        badgeBg: "bg-white",
        badgeText: "text-slate-900",
        badgeLabel: "Pendiente",
        datePrefix: "",
      };
    case "publicada":
      return {
        bg: "bg-[#e0f2fe]",
        badgeBg: "bg-white",
        badgeText: "text-[#0369a1]",
        badgeLabel: "Publicada",
        datePrefix: "Publicada · ",
      };
    case "finalizada":
      return {
        bg: "bg-[#f6f6fa]",
        badgeBg: "bg-[#e5f2e8]",
        badgeText: "text-[#336647]",
        badgeLabel: "Finalizada",
        datePrefix: "Evaluación finalizada · ",
      };
  }
};

export const getSortedEvaluaciones = (evaluaciones: Evaluacion[]) => {
  return [...evaluaciones].sort((a, b) => {
    // Pending first, then published, then completed
    const statusOrder = { pendiente: 0, publicada: 1, finalizada: 2 };
    if (statusOrder[a.status] !== statusOrder[b.status]) {
      return statusOrder[a.status] - statusOrder[b.status];
    }
    // For same status, most recent first
    return new Date(b.fecha).getTime() - new Date(a.fecha).getTime();
  });
};

// Telemetry & Grading types
export type EstadoRespuesta = "correcta" | "incorrecta" | "pendiente";

export interface TelemetriaEvento {
  id: string;
  evento_type: string;
  severidad: "baja" | "media" | "alta";
  pregunta_id: string;
  pregunta_orden: number | null;
  pregunta_enunciado: string | null;
  payload: Record<string, any>;
  creado_en: string;
}

export interface TelemetriaResumen {
  total_eventos: number;
  por_tipo: Record<string, number>;
  por_severidad: Record<string, number>;
  preguntas_con_alertas: string[];
}

export interface TelemetriaResponse {
  intento: {
    id: string;
    alumno_id: string;
    alumno_nombre: string;
    alumno_correo: string;
    estado: string;
    iniciado_en: string;
    finalizado_en: string | null;
  };
  respuestas: RespuestaCalificada[];
  resumen: TelemetriaResumen;
  eventos: TelemetriaEvento[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

export interface OpcionRespuestaCalificada {
  id: string;
  texto: string;
  es_correcta: boolean;
}

export interface RespuestaCalificada {
  pregunta_id: string;
  pregunta_orden: number;
  pregunta_enunciado: string;
  pregunta_tipo: "cerrada" | "abierta" | "codigo";
  respuesta_alumno: string | null;
  codigo_respuesta: string | null;
  opcion_seleccionada_id: string | null;
  opcion_seleccionada_texto?: string | null;
  opciones?: OpcionRespuestaCalificada[];
  estado: EstadoRespuesta;
  es_auto_calificada: boolean;
  fue_modificada: boolean;
  tiempo_segundos: number;
  respondida_en: string | null;
}

export const ESTADO_LABELS: Record<EstadoRespuesta, string> = {
  correcta: "Correcta",
  incorrecta: "Incorrecta",
  pendiente: "Pendiente",
};

export const ESTADO_COLORS: Record<EstadoRespuesta, string> = {
  correcta: "bg-green-100 text-green-700 border-green-200",
  incorrecta: "bg-red-100 text-red-700 border-red-200",
  pendiente: "bg-amber-100 text-amber-700 border-amber-200",
};

export const ESTADO_ICONS: Record<EstadoRespuesta, string> = {
  correcta: "✓",
  incorrecta: "✗",
  pendiente: "⏳",
};