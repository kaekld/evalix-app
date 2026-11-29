-- Tabla de calificaciones manuales por docente
-- Permite sobreescribir la calificación automática de preguntas cerradas y calificar abiertas

CREATE TABLE calificacion_manual (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intento_id UUID NOT NULL REFERENCES examen_intento(id) ON DELETE CASCADE,
  pregunta_id UUID NOT NULL REFERENCES pregunta(id) ON DELETE CASCADE,
  docente_id UUID NOT NULL REFERENCES docente(id) ON DELETE CASCADE,
  estado TEXT NOT NULL CHECK (estado IN ('correcta','incorrecta','pendiente')),
  observaciones TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (intento_id, pregunta_id)
);

-- Índices para consultas típicas
CREATE INDEX idx_calificacion_manual_intento ON calificacion_manual (intento_id);
CREATE INDEX idx_calificacion_manual_pregunta ON calificacion_manual (pregunta_id);
CREATE INDEX idx_calificacion_manual_docente ON calificacion_manual (docente_id);

-- RLS
ALTER TABLE calificacion_manual ENABLE ROW LEVEL SECURITY;

-- Docente del grupo puede ver/insertar/actualizar sus calificaciones
CREATE POLICY "Docente gestiona calificaciones de su grupo"
  ON calificacion_manual FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM examen_intento ei
      JOIN evaluacion e ON e.id = ei.evaluacion_id
      JOIN grupo g ON g.id = e.grupo_id
      JOIN docente d ON d.id = g.docente_id
      WHERE ei.id = calificacion_manual.intento_id
      AND d.usuario_id = auth.uid()::text
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM examen_intento ei
      JOIN evaluacion e ON e.id = ei.evaluacion_id
      JOIN grupo g ON g.id = e.grupo_id
      JOIN docente d ON d.id = g.docente_id
      WHERE ei.id = calificacion_manual.intento_id
      AND d.usuario_id = auth.uid()::text
    )
  );

-- Admin ve todo
CREATE POLICY "Admin ve todas las calificaciones"
  ON calificacion_manual FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM administrador WHERE usuario_id = auth.uid()::text
    )
  );

-- Trigger para actualizar actualizado_en
CREATE OR REPLACE FUNCTION update_calificacion_manual_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.actualizado_en = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_calificacion_manual_timestamp
  BEFORE UPDATE ON calificacion_manual
  FOR EACH ROW
  EXECUTE FUNCTION update_calificacion_manual_timestamp();