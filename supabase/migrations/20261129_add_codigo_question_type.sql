-- Añadir tipo 'codigo' a la tabla pregunta
-- Permite preguntas de solo código (respuesta mediante Monaco Editor)

ALTER TABLE pregunta 
DROP CONSTRAINT IF EXISTS pregunta_tipo_check;

ALTER TABLE pregunta 
ADD CONSTRAINT pregunta_tipo_check 
CHECK (tipo IN ('cerrada', 'abierta', 'codigo'));

-- Comentario para documentación
COMMENT ON COLUMN pregunta.tipo IS 'Tipo de pregunta: cerrada (opción única), abierta (texto libre), codigo (solo código via Monaco Editor)';