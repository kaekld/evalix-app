-- Añadir columna editor_editable a la tabla pregunta
-- Permite que el alumno edite el código inicial y lo envíe junto con su respuesta

ALTER TABLE pregunta 
ADD COLUMN IF NOT EXISTS editor_editable BOOLEAN NOT NULL DEFAULT FALSE;

-- Comentario para documentación
COMMENT ON COLUMN pregunta.editor_editable IS 'Si true, el alumno puede editar el código inicial y enviarlo junto con su respuesta (opción única o texto libre)';