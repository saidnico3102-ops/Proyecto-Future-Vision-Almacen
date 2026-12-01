import type { Metadata } from 'next';
import RestablecerForm from './RestablecerForm';

export const metadata: Metadata = {
  title: 'Crear nueva contraseña — Future Visions',
};

export default async function RestablecerPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <RestablecerForm token={token ?? ''} />;
}
