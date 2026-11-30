import { exigirAcceso } from '@/lib/auth';
import { obtenerDatosCompras } from '@/lib/compras';
import ComprasDashboard from './ComprasDashboard';

export const dynamic = 'force-dynamic';

export default async function ComprasPage() {
  const session = await exigirAcceso('/admin/compras');
  const { proveedores, productos, preciosProveedor, ordenes } = await obtenerDatosCompras();
  return (
    <ComprasDashboard
      rol={session.rol}
      proveedores={proveedores}
      productos={productos}
      preciosProveedor={preciosProveedor}
      ordenes={ordenes}
    />
  );
}
