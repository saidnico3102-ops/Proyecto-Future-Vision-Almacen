import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { RUTA_INICIAL } from '@/lib/permisos';

export default async function AdminHome() {
  const session = await getSession();
  redirect(session ? RUTA_INICIAL[session.rol] : '/login');
}