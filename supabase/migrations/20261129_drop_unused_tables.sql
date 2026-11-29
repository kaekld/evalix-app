-- Drop unused examen_incidente table (never SELECTed, only INSERTed for backward compat)
-- The "incidencia" state is tracked on examen_intento.estado instead

DROP TABLE IF EXISTS examen_incidente;

-- Drop notification system (no INSERT logic exists, only GET/PATCH APIs)
DROP TABLE IF EXISTS notificacion;