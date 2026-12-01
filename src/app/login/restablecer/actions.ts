'use server';

import { restablecerContrasena } from '@/lib/recuperacion-contrasena';

export async function restablecerContrasenaAction(
  token: string,
  nuevaContrasena: string,
): Promise<{ success: boolean; message?: string }> {
  if (typeof token !== 'string' || typeof nuevaContrasena !== 'string') {
    return { success: false, message: 'El enlace no es válido o ya venció.' };
  }
  if (nuevaContrasena.length < 8) {
    return { success: false, message: 'La contraseña debe tener al menos 8 caracteres.' };
  }
  if (Buffer.byteLength(nuevaContrasena, 'utf8') > 72) {
    return { success: false, message: 'La contraseña supera el máximo permitido.' };
  }

  const success = await restablecerContrasena(token, nuevaContrasena);
  return success
    ? { success: true }
    : { success: false, message: 'El enlace no es válido, ya fue utilizado o venció. Solicita uno nuevo.' };
}
