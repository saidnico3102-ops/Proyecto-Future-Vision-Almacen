import { exigirAcceso } from '@/lib/auth';
import { obtenerDatosRecepcion } from '@/lib/recepcion';
import RecepcionDashboard from './RecepcionDashboard';

export const dynamic = 'force-dynamic';

export default async function RecepcionPage() {
  await exigirAcceso('/admin/recepcion');
  const { ordenesPorRecibir, informesRegistrados } = await obtenerDatosRecepcion();
  return (
    <RecepcionDashboard
      ordenesPorRecibir={ordenesPorRecibir}
      informesRegistrados={informesRegistrados}
    />
  );
}
