'use server';

import { revalidatePath } from 'next/cache';
import { exigirAcceso } from '@/lib/auth';
import {
  registrarConteoFisico,
  proponerAjusteInventario,
  anularPropuestaAjuste,
  resolverAjusteAdministrador,
  type ResultadoOperacionAjuste,
} from '@/lib/ajustes';

export async function registrarConteoAction(payload: {
  idProducto: number;
  stockFisicoContado: number;
}): Promise<ResultadoOperacionAjuste> {
  const session = await exigirAcceso('/admin/ajustes');
  const res = await registrarConteoFisico({
    idProducto: payload.idProducto,
    idEncargadoInv: session.usuarioId,
    stockFisicoContado: payload.stockFisicoContado,
  });
  if (res.ok) revalidatePath('/admin/ajustes');
  return res;
}

export async function proponerAjusteAction(payload: {
  idConteo: number;
  cantidadAjustar: number;
  motivo: string;
  observaciones: string;
}): Promise<ResultadoOperacionAjuste> {
  const session = await exigirAcceso('/admin/ajustes');
  const res = await proponerAjusteInventario({
    ...payload,
    idEncargadoInv: session.usuarioId,
  });
  if (res.ok) revalidatePath('/admin/ajustes');
  return res;
}

export async function anularAjusteAction(payload: {
  idAjuste: number;
  observaciones?: string;
}): Promise<ResultadoOperacionAjuste> {
  const session = await exigirAcceso('/admin/ajustes');
  const res = await anularPropuestaAjuste({
    idAjuste: payload.idAjuste,
    idEncargadoInv: session.usuarioId,
    observaciones: payload.observaciones,
  });
  if (res.ok) revalidatePath('/admin/ajustes');
  return res;
}

export async function resolverAjusteAction(payload: {
  idAjuste: number;
  decision: 'APROBADO' | 'RECHAZADO';
}): Promise<ResultadoOperacionAjuste> {
  const session = await exigirAcceso('/admin/ajustes');
  const res = await resolverAjusteAdministrador({
    idAjuste: payload.idAjuste,
    idAdmin: session.usuarioId,
    decision: payload.decision,
  });
  if (res.ok) {
    revalidatePath('/admin/ajustes');
    revalidatePath('/admin/inventario');
    revalidatePath('/admin/inventario/kardex');
  }
  return res;
}
