BEGIN;

-- Solicitudes temporales para restablecer el acceso de un usuario.
-- Se guarda el hash del token, nunca el token enviado por correo.
CREATE TABLE IF NOT EXISTS recuperacion_contrasena (
    recuperacion_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id INT NOT NULL REFERENCES usuario(usuario_id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    fecha_expiracion TIMESTAMPTZ NOT NULL,
    fecha_uso TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS recuperacion_contrasena_usuario_idx
  ON recuperacion_contrasena (usuario_id);

COMMIT;
