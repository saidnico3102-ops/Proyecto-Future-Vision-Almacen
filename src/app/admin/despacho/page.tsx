import { exigirAcceso } from '@/lib/auth';
import { obtenerSolicitudesDespacho } from '@/lib/despacho';
import DespachoDashboard from './DespachoDashboard';

export const dynamic = 'force-dynamic';

export default async function DespachoPage() {
  await exigirAcceso('/admin/despacho');
  const solicitudes = await obtenerSolicitudesDespacho();
  return <DespachoDashboard solicitudes={solicitudes} />;
}
