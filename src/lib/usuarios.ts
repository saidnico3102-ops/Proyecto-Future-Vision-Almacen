import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import type { AuthSession, Rol } from '@/types/auth';

interface FilaUsuario {
  usuario_id: number;
  nombre_completo: string;
  correo: string;
  password_hash: string;
  rol: Rol;
  activo: boolean;
}

const HASH_DE_RELLENO = bcrypt.hashSync('contraseña-que-no-existe', 10);

export async function verificarCredenciales(
  correo: string,
  contraseña: string,
): Promise<AuthSession | null> {
  const { rows } = await db.query<FilaUsuario>(
    `SELECT usuario_id, nombre_completo, correo, password_hash, rol, activo
       FROM usuario
      WHERE LOWER(correo) = LOWER($1)`,
    [correo.trim()],
  );

  const usuario = rows[0];
  const coincide = await bcrypt.compare(
    contraseña,
    usuario?.password_hash ?? HASH_DE_RELLENO,
  );

  if (!usuario || !coincide || !usuario.activo) return null;

  return {
    usuarioId: usuario.usuario_id,
    nombre: usuario.nombre_completo,
    correo: usuario.correo,
    rol: usuario.rol,
  };
}