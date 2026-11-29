import { redirect } from 'next/navigation';
import { RUTA_INICIAL } from '@/lib/permisos';
import { getSession } from '@/lib/auth';

export default async function Home() {
  const session = await getSession();
  redirect(session ? RUTA_INICIAL[session.rol] : '/login');
}