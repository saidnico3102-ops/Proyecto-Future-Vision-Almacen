'use server';

import { revalidatePath } from 'next/cache';
import { exigirAcceso } from '@/lib/auth';
import {
  crearOrdenCompra,
  type ItemNuevaOrden,
  type ResultadoNuevaOrden,
} from '@/lib/compras';

export async function crearOrdenCompraAction(payload: {
  idProveedor: number;
  items: ItemNuevaOrden[];
}): Promise<ResultadoNuevaOrden> {
  const session = await exigirAcceso('/admin/compras');

  if (session.rol !== 'ENCARGADO_INVENTARIO') {
    return {
      ok: false,
      message: 'Solo el Encargado de Inventario puede emitir órdenes de compra.',
    };
  }

  const resultado = await crearOrdenCompra({
    idProveedor: payload.idProveedor,
    idEncargadoInv: session.usuarioId,
    items: payload.items,
  });

  if (resultado.ok) {
    revalidatePath('/admin/compras');
    revalidatePath('/admin/recepcion');
  }

  return resultado;
}
