import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function escaparHtml(texto: string): string {
  return texto.replace(/[&<>"']/g, (caracter) => {
    const entidades: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entidades[caracter];
  });
}

function obtenerUrlBase(): string {
  const configurada = process.env.APP_URL;
  if (configurada) return configurada.replace(/\/$/, '');

  const urlVercel = process.env.VERCEL_URL;
  if (urlVercel) return `https://${urlVercel}`;

  if (process.env.NODE_ENV !== 'production') return 'http://localhost:3001';
  throw new Error('APP_URL debe configurarse para enviar enlaces de recuperación.');
}

async function enviarCorreoRecuperacion(
  correo: string,
  nombre: string,
  enlace: string,
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const remitente = process.env.EMAIL_FROM;
  if (!apiKey || !remitente) {
    throw new Error('Falta configurar RESEND_API_KEY o EMAIL_FROM.');
  }

  const respuesta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: remitente,
      to: [correo],
      subject: 'Recupera tu contraseña | Future Visions',
      html: `
        <div style="font-family:Arial,sans-serif;color:#0f172a;line-height:1.6;max-width:560px;margin:0 auto">
          <h1 style="font-size:22px">Restablecer contraseña</h1>
          <p>Hola ${escaparHtml(nombre)},</p>
          <p>Recibimos una solicitud para cambiar la contraseña de tu cuenta de Future Visions.</p>
          <p style="margin:28px 0"><a href="${enlace}" style="background:#0f172a;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Crear nueva contraseña</a></p>
          <p>El enlace vence en 30 minutos y solo puede utilizarse una vez. Si no solicitaste este cambio, ignora este correo.</p>
          <p style="font-size:12px;color:#64748b">Si el botón no funciona, copia este enlace en tu navegador:<br><a href="${enlace}">${enlace}</a></p>
        </div>`,
    }),
    cache: 'no-store',
  });

  if (!respuesta.ok) {
    throw new Error(`El proveedor de correo respondió con estado ${respuesta.status}.`);
  }
}

export async function solicitarRecuperacion(correoIngresado: string): Promise<void> {
  const correo = correoIngresado.trim().toLowerCase();
  if (correo.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return;

  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const cliente = await db.connect();
  let usuario: { usuario_id: number; nombre_completo: string; correo: string } | undefined;
  let debeEnviar = false;

  try {
    await cliente.query('BEGIN');
    const resultadoUsuario = await cliente.query<{
      usuario_id: number;
      nombre_completo: string;
      correo: string;
    }>(
      `SELECT usuario_id, nombre_completo, correo
         FROM usuario
        WHERE LOWER(correo) = LOWER($1) AND activo = TRUE
        FOR UPDATE`,
      [correo],
    );
    usuario = resultadoUsuario.rows[0];

    if (usuario) {
      await cliente.query(
        `DELETE FROM recuperacion_contrasena
          WHERE usuario_id = $1
            AND (fecha_uso IS NOT NULL OR fecha_expiracion <= NOW())`,
        [usuario.usuario_id],
      );
      const solicitudActiva = await cliente.query(
        `SELECT recuperacion_id
           FROM recuperacion_contrasena
          WHERE usuario_id = $1
            AND fecha_uso IS NULL
            AND fecha_expiracion > NOW()
          LIMIT 1
          FOR UPDATE`,
        [usuario.usuario_id],
      );

      if (solicitudActiva.rowCount === 0) {
        await cliente.query(
          `INSERT INTO recuperacion_contrasena (usuario_id, token_hash, fecha_expiracion)
           VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
          [usuario.usuario_id, tokenHash],
        );
        debeEnviar = true;
      }
    }

    await cliente.query('COMMIT');
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }

  // La respuesta de la acción no revela si el correo está registrado.
  if (!usuario || !debeEnviar) return;

  try {
    const enlace = `${obtenerUrlBase()}/login/restablecer?token=${encodeURIComponent(token)}`;

    if (process.env.NODE_ENV !== 'production') {
      console.info(`[RECUPERACIÓN LOCAL] Enlace de prueba para ${usuario.correo}: ${enlace}`);
      if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return;
    }

    await enviarCorreoRecuperacion(usuario.correo, usuario.nombre_completo, enlace);
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('No se pudo enviar el correo de prueba; usa el enlace local mostrado arriba.', error);
      return;
    }
    await db.query('DELETE FROM recuperacion_contrasena WHERE token_hash = $1', [tokenHash]);
    console.error('No se pudo enviar el correo de recuperación.', error);
  }
}

export async function restablecerContrasena(
  token: string,
  nuevaContrasena: string,
): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || Buffer.byteLength(nuevaContrasena, 'utf8') > 72) {
    return false;
  }

  const tokenHash = hashToken(token);
  const tokenValido = await db.query(
    `SELECT 1
       FROM recuperacion_contrasena
      WHERE token_hash = $1 AND fecha_uso IS NULL AND fecha_expiracion > NOW()`,
    [tokenHash],
  );
  if (tokenValido.rowCount !== 1) return false;

  const hashContrasena = await bcrypt.hash(nuevaContrasena, 12);
  const cliente = await db.connect();

  try {
    await cliente.query('BEGIN');
    const solicitud = await cliente.query<{ recuperacion_id: number; usuario_id: number }>(
      `SELECT recuperacion_id, usuario_id
         FROM recuperacion_contrasena
        WHERE token_hash = $1
          AND fecha_uso IS NULL
          AND fecha_expiracion > NOW()
        FOR UPDATE`,
      [tokenHash],
    );
    const fila = solicitud.rows[0];
    if (!fila) {
      await cliente.query('ROLLBACK');
      return false;
    }

    const actualizacion = await cliente.query(
      `UPDATE usuario SET password_hash = $1
        WHERE usuario_id = $2 AND activo = TRUE`,
      [hashContrasena, fila.usuario_id],
    );
    if (actualizacion.rowCount !== 1) {
      await cliente.query('ROLLBACK');
      return false;
    }

    await cliente.query(
      `UPDATE recuperacion_contrasena SET fecha_uso = NOW()
        WHERE recuperacion_id = $1`,
      [fila.recuperacion_id],
    );
    await cliente.query('COMMIT');
    return true;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}
