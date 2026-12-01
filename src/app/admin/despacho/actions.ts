'use server';

import { revalidatePath } from 'next/cache';
import { exigirAcceso } from '@/lib/auth';
import {
  verificarDisponibilidadSolicitud,
  confirmarDespachoSolicitud,
  rechazarSolicitudSalida,
  cerrarSolicitudParcial,
  type ResultadoDespacho,
} from '@/lib/despacho';

export async function verificarStockSolicitudAction(idSolicitud: number) {
  await exigirAcceso('/admin/despacho');
  return verificarDisponibilidadSolicitud(idSolicitud);
}

export async function confirmarDespachoAction(payload: {
  idSolicitud: number;
  datosTraslado: string;
  items: { idProducto: number; cantidadDespachada: number }[];
  ventasConfirmoParcial?: boolean;
  autorizadoPorVentas?: string;
  observacionParcial?: string;
}): Promise<ResultadoDespacho> {
  const session = await exigirAcceso('/admin/despacho');

  const res = await confirmarDespachoSolicitud({
    idSolicitud: payload.idSolicitud,
    idResponsableDesp: session.usuarioId,
    datosTraslado: payload.datosTraslado,
    items: payload.items,
    ventasConfirmoParcial: payload.ventasConfirmoParcial,
    autorizadoPorVentas: payload.autorizadoPorVentas,
    observacionParcial: payload.observacionParcial,
  });

  if (res.ok) {
    revalidatePath('/admin/despacho');
    revalidatePath('/admin/inventario');
    revalidatePath('/admin/inventario/kardex');
  }

  return res;
}

export async function rechazarSolicitudAction(payload: {
  idSolicitud: number;
  motivoRechazo: string;
}): Promise<ResultadoDespacho> {
  await exigirAcceso('/admin/despacho');

  const res = await rechazarSolicitudSalida(payload);
  if (res.ok) {
    revalidatePath('/admin/despacho');
  }
  return res;
}

export async function cerrarSolicitudParcialAction(payload: {
  idSolicitud: number;
  motivoCierre: string;
}): Promise<ResultadoDespacho> {
  const session = await exigirAcceso('/admin/despacho');

  const res = await cerrarSolicitudParcial({
    idSolicitud: payload.idSolicitud,
    idResponsableDesp: session.usuarioId,
    motivoCierre: payload.motivoCierre,
  });
  if (res.ok) {
    revalidatePath('/admin/despacho');
  }
  return res;
}
