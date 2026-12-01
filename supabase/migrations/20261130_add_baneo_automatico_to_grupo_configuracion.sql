-- Agregar columna baneo_automatico a grupo_configuracion
ALTER TABLE grupo_configuracion
ADD COLUMN baneo_automatico TEXT DEFAULT 'desactivado' CHECK (baneo_automatico IN ('activado', 'desactivado'));