// Tipos y enumeraciones del dominio alineados 1:1 con el Diagrama de Clases (DC)
// y el Modelo de Datos (MD / PostgreSQL) de Almacén Future Visions.

import type { Rol } from '@/types/auth';

// ─── Enumeraciones (DC) ───────────────────────────────────────────────────────

export type EstadoOrden = 'PENDIENTE' | 'PARCIAL' | 'ATENDIDA' | 'CERRADA';

export type EstadoAjuste = 'PENDIENTE' | 'APROBADO' | 'ANULADO' | 'RECHAZADO';

export type EstadoSolicitud = 'PENDIENTE' | 'PARCIAL' | 'ATENDIDA' | 'CERRADA' | 'RECHAZADA';

export type EstadoProveedor = 'ACTIVO' | 'INHABILITADO';

export type TipoMovimiento =
  | 'INGRESO'
  | 'SALIDA'
  | 'AJUSTE_POSITIVO'
  | 'AJUSTE_NEGATIVO';

// ─── Usuarios y Roles ─────────────────────────────────────────────────────────

export interface Usuario {
  idUsuario: number;
  nombreCompleto: string;
  correo: string;
  rol: Rol;
  activo: boolean;
}

export interface EncargadoInventario extends Usuario {
  codigoEmpleado: string;
  turno: string;
}

export interface EncargadoRecepcion extends Usuario {
  codigoEmpleado: string;
  areaRecepcion: string;
}

export interface ResponsableDespacho extends Usuario {
  codigoEmpleado: string;
  zonaDespacho: string;
}

export interface Administrador extends Usuario {
  nivelAutorizacion: string;
}

// ─── Catálogo e Inventario ────────────────────────────────────────────────────

export interface Categoria {
  idCategoria: number;
  nombre: string;
  descripcion: string | null;
}

export interface Producto {
  idProducto: number;
  idCategoria: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  stockDisponible: number;
  stockMinimo: number;
  activo: boolean;
}

export interface RegistroDeInventario {
  idMovimiento: number;
  idProducto: number;
  fechaHora: string;
  tipoMovimiento: TipoMovimiento;
  cantidad: number;
  stockAnterior: number;
  stockResultante: number;
  documentoReferencia: string;
}

// ─── Compras y Proveedores ────────────────────────────────────────────────────

export interface Proveedor {
  idProveedor: number;
  ruc: string;
  razonSocial: string;
  telefono: string | null;
  correo: string | null;
  estado: EstadoProveedor;
}

export interface OrdenCompra {
  idOrdenCompra: number;
  idProveedor: number;
  idEncargadoInv: number;
  numeroOrden: string;
  fechaEmision: string;
  montoTotal: number;
  estado: EstadoOrden;
}

export interface DetalleOrdenCompra {
  idDetalleOC: number;
  idOrdenCompra: number;
  idProducto: number;
  cantidadSolicitada: number;
  precioUnitario: number;
  subtotal: number;
}

// ─── Recepción de Mercadería ──────────────────────────────────────────────────

export interface Factura {
  idFactura: number;
  numeroFactura: string;
  fechaEmision: string;
  montoTotal: number;
}

export interface GuiaDeRemision {
  idGuia: number;
  numeroGuia: string;
  fechaTraslado: string;
  transportista: string;
}

export interface InformeDeRecepcion {
  idRecepcion: number;
  idOrdenCompra: number;
  idEncargadoRec: number;
  idFactura: number;
  idGuia: number;
  numeroInforme: string;
  fechaRecepcion: string;
  tieneIncidencia: boolean;
  observaciones: string | null;
}

export interface DetalleRecepcion {
  idDetalleRec: number;
  idRecepcion: number;
  idProducto: number;
  cantidadRecibida: number;
  cantidadDanada: number;
  cantidadFaltante: number;
  conforme: boolean;
}

// ─── Conteos Físicos y Ajustes ────────────────────────────────────────────────

export interface RegistroDeConteo {
  idConteo: number;
  idProducto: number;
  idEncargadoInv: number;
  fechaConteo: string;
  stockLogicoSistema: number;
  stockFisicoContado: number;
  discrepancia: number;
}

export interface AjusteDeInventario {
  idAjuste: number;
  idConteo: number;
  idEncargadoInv: number;
  /** En PostgreSQL la columna se llama `resuelto_por_admin_id`. */
  resueltoPorAdminId: number | null;
  fechaPropuesta: string;
  cantidadAjustar: number;
  motivo: string;
  observaciones: string | null;
  estado: EstadoAjuste;
  fechaResolucion: string | null;
}

// ─── Ventas, Solicitudes y Despacho ───────────────────────────────────────────

export interface AreaDeVentas {
  idArea: number;
  nombreArea: string;
  responsableVentas: string;
}

export interface SolicitudDeSalida {
  idSolicitud: number;
  idArea: number;
  numeroSolicitud: string;
  fechaSolicitud: string;
  estado: EstadoSolicitud;
  motivoRechazo: string | null;
}

export interface DetalleSolicitudSalida {
  idDetalleSol: number;
  idSolicitud: number;
  idProducto: number;
  cantidadSolicitada: number;
}

export interface RegistroDeSalida {
  idSalida: number;
  idSolicitud: number;
  idResponsableDesp: number;
  numeroSalida: string;
  fechaDespacho: string;
  datosTraslado: string;
}

export interface DetalleSalida {
  idDetalleSal: number;
  idSalida: number;
  idProducto: number;
  cantidadDespachada: number;
}
