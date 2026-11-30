'use server';

import { revalidatePath } from 'next/cache';
import { exigirAcceso } from '@/lib/auth';
import {
  registrarInformeRecepcion,
  cerrarOrdenParcial,
  type EntradaDetalleRecepcion,
  type ResultadoRecepcion,
} from '@/lib/recepcion';

export async function cerrarOrdenParcialAction(idOrdenCompra: number): Promise<ResultadoRecepcion> {
  const session = await exigirAcceso('/admin/recepcion');
  const resultado = await cerrarOrdenParcial({
    idOrdenCompra,
    idEncargadoRec: session.usuarioId,
  });

  if (resultado.ok) {
    revalidatePath('/admin/recepcion');
    revalidatePath('/admin/compras');
  }

  return resultado;
}

export async function registrarRecepcionAction(payload: {
  idOrdenCompra: number;
  numeroFactura: string;
  fechaEmisionFactura: string;
  montoTotalFactura: number;
  numeroGuia: string;
  fechaTrasladoGuia: string;
  transportistaGuia: string;
  observaciones: string;
  items: EntradaDetalleRecepcion[];
}): Promise<ResultadoRecepcion> {
  const session = await exigirAcceso('/admin/recepcion');

  const resultado = await registrarInformeRecepcion({
    ...payload,
    idEncargadoRec: session.usuarioId,
  });

  if (resultado.ok) {
    revalidatePath('/admin/recepcion');
    revalidatePath('/admin/inventario');
    revalidatePath('/admin/inventario/kardex');
  }

  return resultado;
}
