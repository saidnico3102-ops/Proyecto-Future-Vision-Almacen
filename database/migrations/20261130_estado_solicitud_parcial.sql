BEGIN;

ALTER TABLE solicitud_salida
  DROP CONSTRAINT IF EXISTS solicitud_salida_estado_check;

ALTER TABLE solicitud_salida
  ADD CONSTRAINT solicitud_salida_estado_check
  CHECK (estado IN ('PENDIENTE', 'PARCIAL', 'ATENDIDA', 'RECHAZADA'));

COMMIT;
