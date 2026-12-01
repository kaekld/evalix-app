-- Eliminar columna legacy nivel_estricto de grupo_configuracion
ALTER TABLE grupo_configuracion
DROP COLUMN IF EXISTS nivel_estricto;