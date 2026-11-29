-- Eliminar columna permitir_revision de grupo_configuracion (no se usa)
ALTER TABLE grupo_configuracion DROP COLUMN IF EXISTS permitir_revision;