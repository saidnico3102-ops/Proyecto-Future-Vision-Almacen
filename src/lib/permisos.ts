import type { Rol } from '@/types/auth';

export const RUTA_INICIAL: Readonly<Record<Rol, string>> = {
  ENCARGADO_INVENTARIO: '/admin/inventario',
  ADMINISTRADOR: '/admin/inventario',
  ENCARGADO_RECEPCION: '/admin/recepcion',
  RESPONSABLE_DESPACHO: '/admin/despacho',
};

const ROLES_POR_RUTA: ReadonlyArray<{ ruta: string; roles: readonly Rol[] }> = [
  { ruta: '/admin/inventario', roles: ['ENCARGADO_INVENTARIO', 'ADMINISTRADOR'] },
  { ruta: '/admin/compras', roles: ['ENCARGADO_INVENTARIO', 'ADMINISTRADOR'] },
  { ruta: '/admin/ajustes', roles: ['ENCARGADO_INVENTARIO', 'ADMINISTRADOR'] },
  { ruta: '/admin/recepcion', roles: ['ENCARGADO_RECEPCION'] },
  { ruta: '/admin/despacho', roles: ['RESPONSABLE_DESPACHO'] },
];

export function puedeAcceder(rol: Rol, pathname: string): boolean {
  const regla = ROLES_POR_RUTA.find(
    (r) => pathname === r.ruta || pathname.startsWith(`${r.ruta}/`),
  );
  // Una ruta que no está en la lista (por ejemplo /admin) se permite a cualquier rol con sesión.
  return regla ? regla.roles.includes(rol) : true;
}