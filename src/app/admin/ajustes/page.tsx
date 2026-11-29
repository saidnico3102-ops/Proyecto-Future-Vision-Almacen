import { exigirAcceso } from '@/lib/auth';
import { obtenerDatosAjustes } from '@/lib/ajustes';
import AjustesDashboard from './AjustesDashboard';

export const dynamic = 'force-dynamic';

export default async function AjustesPage() {
  const session = await exigirAcceso('/admin/ajustes');
  const { productos, conteos, ajustes } = await obtenerDatosAjustes();
  return (
    <AjustesDashboard
      rol={session.rol}
      productos={productos}
      conteos={conteos}
      ajustes={ajustes}
    />
  );
}
