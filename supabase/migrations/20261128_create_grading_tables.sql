-- Migración para sistema de calificación manual y solicitudes de revisión
-- Soporta preguntas multi-parte (código + explicación)

-- 1. Tabla de partes de pregunta (para preguntas que requieren múltiples respuestas)
CREATE TABLE pregunta_parte (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pregunta_id UUID NOT NULL REFERENCES pregunta(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('codigo', 'explicacion', 'texto', 'opcion_unica')),
  orden INTEGER NOT NULL DEFAULT 0,
  enunciado TEXT, -- Texto específico para esta parte (ej: "Explique su solución")
  requerido BOOLEAN NOT NULL DEFAULT true,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_pregunta_parte_pregunta ON pregunta_parte (pregunta_id, orden);

-- 2. Solicitudes de revisión (alumno → docente)
CREATE TABLE solicitud_revision (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intento_id UUID NOT NULL REFERENCES examen_intento(id) ON DELETE CASCADE,
  pregunta_id UUID NOT NULL REFERENCES pregunta(id) ON DELETE CASCADE,
  pregunta_parte_id UUID REFERENCES pregunta_parte(id) ON DELETE SET NULL, -- NULL = toda la pregunta
  alumno_id UUID NOT NULL REFERENCES alumno(id) ON DELETE CASCADE,
  mensaje TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'en_revision', 'resuelta', 'rechazada')) DEFAULT 'pendiente',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  resuelto_en TIMESTAMPTZ,
  resuelto_por UUID REFERENCES docente(id)
);

CREATE INDEX idx_solicitud_revision_intento ON solicitud_revision (intento_id);
CREATE INDEX idx_solicitud_revision_estado ON solicitud_revision (estado);
CREATE INDEX idx_solicitud_revision_alumno ON solicitud_revision (alumno_id);

-- 3. Calificaciones manuales (docente → alumno)
-- Una fila por parte de pregunta calificada
CREATE TABLE calificacion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intento_id UUID NOT NULL REFERENCES examen_intento(id) ON DELETE CASCADE,
  pregunta_id UUID NOT NULL REFERENCES pregunta(id) ON DELETE CASCADE,
  pregunta_parte_id UUID REFERENCES pregunta_parte(id) ON DELETE SET NULL, -- NULL = calificación global de la pregunta
  docente_id UUID NOT NULL REFERENCES docente(id) ON DELETE CASCADE,
  puntaje DECIMAL(5,2) NOT NULL CHECK (puntaje >= 0), -- Ej: 0-10, 0-100, etc.
  max_puntaje DECIMAL(5,2) NOT NULL CHECK (max_puntaje > 0), -- Para calcular porcentaje
  comentario TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(intento_id, pregunta_id, pregunta_parte_id)
);

CREATE INDEX idx_calificacion_intento ON calificacion (intento_id);
CREATE INDEX idx_calificacion_docente ON calificacion (docente_id);

-- 4. Trigger para actualizado_en en calificacion
CREATE OR REPLACE FUNCTION update_calificacion_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.actualizado_en = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_calificacion_timestamp
  BEFORE UPDATE ON calificacion
  FOR EACH ROW
  EXECUTE FUNCTION update_calificacion_timestamp();

-- RLS Policies

-- pregunta_parte: visible para docente dueño de la evaluación y alumno en intento
ALTER TABLE pregunta_parte ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Docente ve partes de sus preguntas"
  ON pregunta_parte FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM pregunta p
      JOIN evaluacion e ON e.id = p.evaluacion_id
      WHERE p.id = pregunta_parte.pregunta_id
      AND e.docente_id = auth.uid()
    )
  );

CREATE POLICY "Alumno ve partes en intento activo"
  ON pregunta_parte FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM examen_intento ei
      JOIN evaluacion e ON e.id = ei.evaluacion_id
      JOIN pregunta p ON p.evaluacion_id = e.id
      WHERE ei.alumno_id = auth.uid()::text
      AND p.id = pregunta_parte.pregunta_id
      AND ei.estado IN ('en_curso', 'completado')
    )
  );

-- solicitud_revision
ALTER TABLE solicitud_revision ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alumno crea sus solicitudes"
  ON solicitud_revision FOR INSERT
  WITH CHECK (alumno_id = auth.uid()::text);

CREATE POLICY "Alumno ve sus solicitudes"
  ON solicitud_revision FOR SELECT
  USING (alumno_id = auth.uid()::text);

CREATE POLICY "Docente ve solicitudes de sus evaluaciones"
  ON solicitud_revision FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM examen_intento ei
      JOIN evaluacion e ON e.id = ei.evaluacion_id
      WHERE ei.id = solicitud_revision.intento_id
      AND e.docente_id = auth.uid()
    )
  );

CREATE POLICY "Docente actualiza estado solicitud"
  ON solicitud_revision FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM examen_intento ei
      JOIN evaluacion e ON e.id = ei.evaluacion_id
      WHERE ei.id = solicitud_revision.intento_id
      AND e.docente_id = auth.uid()
    )
  );

-- calificacion
ALTER TABLE calificacion ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Docente inserta/actualiza calificaciones"
  ON calificacion FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM examen_intento ei
      JOIN evaluacion e ON e.id = ei.evaluacion_id
      WHERE ei.id = calificacion.intento_id
      AND e.docente_id = auth.uid()
    )
  );

CREATE POLICY "Alumno ve sus calificaciones"
  ON calificacion FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM examen_intento ei
      WHERE ei.id = calificacion.intento_id
      AND ei.alumno_id = auth.uid()::text
    )
  );

-- Vista útil: calificación total por intento
CREATE VIEW vista_calificacion_intento AS
SELECT
  ei.id as intento_id,
  ei.alumno_id,
  ei.evaluacion_id,
  COALESCE(SUM(c.puntaje), 0) as puntaje_total,
  COALESCE(SUM(c.max_puntaje), 0) as max_puntaje_total,
  CASE 
    WHEN SUM(c.max_puntaje) > 0 
    THEN ROUND((SUM(c.puntaje) / SUM(c.max_puntaje)) * 100, 2)
    ELSE 0 
  END as porcentaje,
  COUNT(DISTINCT c.pregunta_id) as preguntas_calificadas,
  COUNT(DISTINCT c.pregunta_parte_id) as partes_calificadas
FROM examen_intento ei
LEFT JOIN calificacion c ON c.intento_id = ei.id
GROUP BY ei.id, ei.alumno_id, ei.evaluacion_id;
