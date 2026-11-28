-- Configuración de políticas a nivel de grupo (aplica a todas las evaluaciones del grupo)
CREATE TABLE grupo_configuracion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grupo_id UUID NOT NULL REFERENCES grupo(id) ON DELETE CASCADE,
  permitir_revision BOOLEAN DEFAULT true,
  permitir_autoinscripcion BOOLEAN DEFAULT false,
  nivel_estricto TEXT DEFAULT 'permisivo' CHECK (nivel_estricto IN ('desactivado','permisivo','estricto')),
  creado_en TIMESTAMPTZ DEFAULT now(),
  actualizado_en TIMESTAMPTZ DEFAULT now(),
  UNIQUE (grupo_id)
);

-- RLS
ALTER TABLE grupo_configuracion ENABLE ROW LEVEL SECURITY;

-- Docente del grupo: CRUD en la configuración de su grupo
CREATE POLICY "Docente gestiona config de su grupo"
  ON grupo_configuracion FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM grupo g
      JOIN docente d ON d.id = g.docente_id
      WHERE g.id = grupo_configuracion.grupo_id
      AND d.usuario_id = auth.uid()::text
    )
  );

-- Admin: acceso total
CREATE POLICY "Admin gestiona toda configuracion de grupos"
  ON grupo_configuracion FOR ALL
  USING (
    EXISTS (SELECT 1 FROM administrador WHERE usuario_id = auth.uid()::text)
  );

-- Alumno: solo lectura (para conocer defaults al entrar a examen)
CREATE POLICY "Alumno lee config de su grupo"
  ON grupo_configuracion FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM grupo_estudiante ge
      JOIN grupo g ON g.id = ge.grupo_id
      WHERE g.id = grupo_configuracion.grupo_id
      AND ge.alumno_id = auth.uid()::text
      AND ge.activo = true
    )
  );

-- Trigger para actualizado_en
CREATE TRIGGER update_grupo_configuracion_actualizado_en
  BEFORE UPDATE ON grupo_configuracion
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();