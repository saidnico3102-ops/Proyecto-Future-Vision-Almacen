import { obtenerStock } from '@/lib/stock';
import InventarioDashboard from './InventarioDashboard';

// Siempre leer de la base de datos (no guardar la página en caché).
export const dynamic = 'force-dynamic';

export default async function InventarioPage() {
  const { modelos, movimientosHoy } = await obtenerStock();
  return (
    <InventarioDashboard modelos={modelos} movimientosHoy={movimientosHoy} />
  );
}