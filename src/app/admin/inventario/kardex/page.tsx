import { exigirAcceso } from '@/lib/auth';
import { obtenerHistorialMovimientos } from '@/lib/kardex';
import KardexDashboard from './KardexDashboard';

export const dynamic = 'force-dynamic';

export default async function KardexPage() {
  await exigirAcceso('/admin/inventario/kardex');
  const movimientos = await obtenerHistorialMovimientos();
  return <KardexDashboard movimientos={movimientos} />;
}
