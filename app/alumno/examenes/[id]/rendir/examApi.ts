import type { Intento, TelemetryEvent } from "./types";

interface SaveAnswerPayload {
  evaluacionId: string;
  preguntaId: string;
  respuesta: string;
  codigoRespuesta?: string;
  tiempoSegundos: number;
  eventos: TelemetryEvent[];
  siguienteIndice?: number;
}

type RespuestaFinalSerializable = {
  respuesta?: string;
  codigo_respuesta?: string;
  partes?: Record<string, { respuesta: string; tiempo_segundos: number; eventos: TelemetryEvent[] }>;
  tiempo_segundos: number;
  eventos: TelemetryEvent[];
};

/**
 * Envía la respuesta actual y opcionalmente el siguiente índice de pregunta al servidor.
 */
export async function guardarRespuestaPregunta({
  evaluacionId,
  preguntaId,
  respuesta,
  codigoRespuesta,
  tiempoSegundos,
  eventos,
  siguienteIndice,
}: SaveAnswerPayload): Promise<void> {
  const res = await fetch(`/api/alumno/examenes/${evaluacionId}/respuesta`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      pregunta_id: preguntaId,
      respuesta,
      codigo_respuesta: codigoRespuesta,
      tiempo_segundos: tiempoSegundos,
      eventos,
      ...(typeof siguienteIndice === "number" ? { siguiente_indice: siguienteIndice } : {}),
    }),
  });

  if (!res.ok) {
    throw new Error("Error al guardar respuesta");
  }
}

export function serializarRespuestasFinales(
  respuestas: Intento["respuestas"]
): Record<string, RespuestaFinalSerializable> {
  const respuestasFinales: Record<string, RespuestaFinalSerializable> = {};

  for (const [pid, r] of Object.entries(respuestas)) {
    if (!r || typeof r !== "object") continue;

    if ("partes" in r && r.partes && typeof r.partes === "object") {
      const partes: Record<string, { respuesta: string; tiempo_segundos: number; eventos: TelemetryEvent[] }> = {};
      for (const [parteId, parteData] of Object.entries(
        r.partes as Record<string, { respuesta?: string; tiempo_segundos?: number; eventos?: TelemetryEvent[] }>
      )) {
        if (parteData && typeof parteData === "object" && "respuesta" in parteData) {
          partes[parteId] = {
            respuesta: parteData.respuesta || "",
            tiempo_segundos: parteData.tiempo_segundos || 0,
            eventos: parteData.eventos || [],
          };
        }
      }
      respuestasFinales[pid] = {
        partes,
        tiempo_segundos: r.tiempo_segundos || 0,
        eventos: r.eventos || [],
      };
    } else {
      respuestasFinales[pid] = {
        respuesta: r.respuesta || "",
        codigo_respuesta: r.codigo_respuesta,
        tiempo_segundos: r.tiempo_segundos || 0,
        eventos: r.eventos || [],
      };
    }
  }

  return respuestasFinales;
}

export async function finalizarEvaluacionApi(
  evaluacionId: string,
  respuestas: Intento["respuestas"]
): Promise<void> {
  const respuestasFinales = serializarRespuestasFinales(respuestas);
  const res = await fetch(`/api/alumno/examenes/${evaluacionId}/finalizar`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ respuestas_finales: respuestasFinales }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "Error al finalizar");
  }
}
