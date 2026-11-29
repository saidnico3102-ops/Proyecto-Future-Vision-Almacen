'use server';

import { login, logout, refreshSession } from '@/lib/auth';
import { RUTA_INICIAL } from '@/lib/permisos';
import { redirect } from 'next/navigation';

export type LoginActionResult =
  | { success: true; destino: string }
  | { success: false; message: string };

export async function loginAction(
  correo: string,
  contraseña: string,
): Promise<LoginActionResult> {
  if (
    typeof correo !== 'string' ||
    typeof contraseña !== 'string' ||
    !correo.trim() ||
    !contraseña
  ) {
    return { success: false, message: 'Completa todos los campos' };
  }

  const session = await login(correo, contraseña);
  if (!session) {
    return { success: false, message: 'Correo o contraseña incorrectos' };
  }

  return { success: true, destino: RUTA_INICIAL[session.rol] };
}

export async function logoutAction(): Promise<void> {
  await logout();
  redirect('/login');
}

export async function refreshSessionAction(): Promise<boolean> {
  return refreshSession();
}

export async function expireSessionAction(): Promise<void> {
  await logout();
  redirect('/login?motivo=inactividad');
}