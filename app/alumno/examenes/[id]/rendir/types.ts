export interface PreguntaParte {
  id: string;
  tipo: "codigo" | "explicacion" | "texto" | "opcion_unica";
  orden: number;
  enunciado?: string;
  requerido: boolean;
  opciones?: Opcion[]; // solo para tipo "opcion_unica"
}

export interface Pregunta {
  id: string;
  tipo: "cerrada" | "abierta_texto" | "abierta_codigo" | "multi_parte";
  enunciado: string;
  imagen_url: string | null;
  tiempo_segundos: number;
  orden: number;
  opciones: Opcion[];
  partes?: PreguntaParte[]; // solo para tipo "multi_parte"
}

export interface Opcion {
  id: string;
  texto: string;
  orden: number;
}

export interface Intento {
  id: string;
  estado: "en_curso" | "completado" | "incidencia" | "cancelado";
  pregunta_actual_idx: number;
  respuestas: Record<string, RespuestaGuardada>;
  iniciado_en: string;
}

export interface RespuestaParte {
  respuesta: string;
  tiempo_segundos: number;
  eventos: TelemetryEvent[];
  respondida_en: string;
}

export interface RespuestaGuardada {
  respuesta?: string; // para preguntas simples (cerrada, abierta_texto, abierta_codigo)
  partes?: Record<string, RespuestaParte>; // para multi_parte, key = parteId
  tiempo_segundos: number; // tiempo total de la pregunta
  eventos: TelemetryEvent[]; // eventos agregados de todas las partes
  respondida_en: string;
  auto_calificada?: boolean;
  correcta?: boolean;
}

export interface EvaluacionRendir {
  id: string;
  titulo: string;
  descripcion: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  tiempo_examen: number;
  orden_aleatorio: boolean;
  grupo_id: string;
  grupo_nombre: string;
}

export interface IniciarResponse {
  intento: Intento;
  evaluacion: EvaluacionRendir;
  preguntas: Pregunta[];
  tiempo_restante_segundos: number;
  tiempo_total_segundos: number;
}

export interface TelemetryEvent {
  type: 
    | "focus_lost" 
    | "paste" 
    | "typing_anomaly" 
    | "fullscreen_exit" 
    | "connection_lost" 
    | "tab_switch" 
    | "copy_attempt" 
    | "right_click" 
    | "devtools_open" 
    | "screenshot_attempt" 
    | "network_error";
  timestamp: string;
  pregunta_id: string;
  data?: Record<string, any>;
}

export interface FinalizarResponse {
  ok: boolean;
  auto_calificadas: number;
  total_cerradas: number;
  tiempo_total_segundos: number;
}