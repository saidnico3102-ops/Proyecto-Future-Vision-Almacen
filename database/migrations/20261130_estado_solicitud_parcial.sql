BEGIN;

-- Agrega PARCIAL (y CERRADA) al estado de solicitud_salida sin cambiar registros existentes.
-- Compatible con columna VARCHAR/TEXT con CHECK o con un tipo ENUM de PostgreSQL.
DO $$
DECLARE
    tipo_estado TEXT;
    esquema_tipo TEXT;
    nombre_tipo TEXT;
    clase_tipo CHAR;
    restriccion RECORD;
BEGIN
    SELECT c.data_type, c.udt_schema, c.udt_name, t.typtype
      INTO tipo_estado, esquema_tipo, nombre_tipo, clase_tipo
      FROM information_schema.columns c
      JOIN pg_type t
        ON t.typname = c.udt_name
       AND t.typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = c.udt_schema)
     WHERE c.table_schema = current_schema()
       AND c.table_name = 'solicitud_salida'
       AND c.column_name = 'estado';

    IF tipo_estado IS NULL THEN
        RAISE EXCEPTION 'No se encontró solicitud_salida.estado en el esquema actual';
    ELSIF clase_tipo = 'e' THEN
        EXECUTE format(
            'ALTER TYPE %I.%I ADD VALUE IF NOT EXISTS %L',
            esquema_tipo,
            nombre_tipo,
            'PARCIAL'
        );
        EXECUTE format(
            'ALTER TYPE %I.%I ADD VALUE IF NOT EXISTS %L',
            esquema_tipo,
            nombre_tipo,
            'CERRADA'
        );
    ELSE
        FOR restriccion IN
            SELECT conname
              FROM pg_constraint
             WHERE conrelid = format('%I.solicitud_salida', current_schema())::regclass
               AND contype = 'c'
               AND pg_get_constraintdef(oid) ILIKE '%estado%'
        LOOP
            EXECUTE format(
                'ALTER TABLE solicitud_salida DROP CONSTRAINT %I',
                restriccion.conname
            );
        END LOOP;

        ALTER TABLE solicitud_salida
          ADD CONSTRAINT solicitud_salida_estado_check
          CHECK (estado IN ('PENDIENTE', 'PARCIAL', 'ATENDIDA', 'CERRADA', 'RECHAZADA'));
    END IF;
END $$;

COMMIT;
