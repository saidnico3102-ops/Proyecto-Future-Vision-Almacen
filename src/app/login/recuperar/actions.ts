'use server';

import { solicitarRecuperacion } from '@/lib/recuperacion-contrasena';

export async function solicitarRecuperacionAction(correo: string): Promise<void> {
  if (typeof correo !== 'string') return;
  await solicitarRecuperacion(correo);
}
