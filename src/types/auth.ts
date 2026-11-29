export type Rol =
  | 'ENCARGADO_RECEPCION'
  | 'RESPONSABLE_DESPACHO'
  | 'ENCARGADO_INVENTARIO'
  | 'ADMINISTRADOR';

export const ETIQUETAS_ROL: Readonly<Record<Rol, string>> = {
  ENCARGADO_RECEPCION: 'Encargado de Recepción',
  RESPONSABLE_DESPACHO: 'Responsable de Despacho',
  ENCARGADO_INVENTARIO: 'Encargado de Inventario',
  ADMINISTRADOR: 'Administrador',
};

export interface AuthSession {
  usuarioId: number;
  nombre: string;
  correo: string;
  rol: Rol;
}