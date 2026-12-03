import { db } from '@/lib/db';
import type { EstadoOrden, EstadoProveedor } from '@/types/almacen';

export interface ProveedorCompra {
  idProveedor: number;
  ruc: string;
  razonSocial: string;
  telefono: string | null;
  correo: string | null;
  estado: EstadoProveedor;
}
export interface ProductoCatalogoCompra {
  idProducto: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  stockDisponible: number;
  stockMinimo: number;
}

export interface DetalleOrdenResumen {
  idDetalleOC: number;
  idProducto: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  cantidadSolicitada: number;
  cantidadRecibida: number;
  cantidadDanada: number;
  cantidadFaltante: number;
  precioUnitario: number;
  subtotal: number;
}

export interface PrecioProveedor {
  idProveedor: number;
  idProducto: number;
  precioUnitario: number;
}

export interface OrdenCompraResumen {
  idOrdenCompra: number;
  numeroOrden: string;
  fechaEmision: string;
  montoTotal: number;
  estado: EstadoOrden;
  razonSocialProveedor: string;
  rucProveedor: string;
  encargadoInventario: string;
  items: DetalleOrdenResumen[];
}

interface FilaProveedor {
  proveedor_id: number;
  ruc: string;
  razon_social: string;
  telefono: string | null;
  correo: string | null;
  estado: EstadoProveedor;
}

interface FilaProductoCompra {
  producto_id: number;
  codigo_sku: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  stock_disponible: number;
  stock_minimo: number;
}

interface FilaOrdenCompra {
  orden_compra_id: number;
  numero_orden: string;
  fecha_emision: Date;
  monto_total: string;
  estado: EstadoOrden;
  razon_social: string;
  ruc: string;
  encargado_inv: string;
}

interface FilaDetalleOC {
  detalle_oc_id: number;
  orden_compra_id: number;
  producto_id: number;
  codigo_sku: string;
  marca: string;
  modelo: string;
  talla: string;
  cantidad_solicitada: number;
  cantidad_recibida: number;
  cantidad_danada: number;
  cantidad_faltante: number;
  precio_unitario: string;
  subtotal: string;
}

export async function obtenerDatosCompras(): Promise<{
  proveedores: ProveedorCompra[];
  productos: ProductoCatalogoCompra[];
  preciosProveedor: PrecioProveedor[];
  ordenes: OrdenCompraResumen[];
}> {
  const [provRes, prodRes, precioRes, ocRes, detRes] = await Promise.all([
    db.query<FilaProveedor>(
      `SELECT proveedor_id, ruc, razon_social, telefono, correo, estado
         FROM proveedor
        ORDER BY estado ASC, razon_social ASC`,
    ),
    db.query<FilaProductoCompra>(
      `SELECT producto_id, codigo_sku, marca, modelo, talla, color,
              stock_disponible, stock_minimo
         FROM producto
        WHERE activo = TRUE
        ORDER BY (stock_disponible < stock_minimo) DESC, marca, modelo, LENGTH(talla), talla`,
    ),
    db.query<{ proveedor_id: number; producto_id: number; precio_unitario: string }>(
      `SELECT proveedor_id, producto_id, precio_unitario FROM precio_proveedor`,
    ),
    db.query<FilaOrdenCompra>(
      `SELECT oc.orden_compra_id,
              oc.numero_orden,
              oc.fecha_emision,
              oc.monto_total,
              oc.estado,
              pr.razon_social,
              pr.ruc,
              u.nombre_completo AS encargado_inv
         FROM orden_compra oc
         JOIN proveedor pr ON pr.proveedor_id = oc.proveedor_id
         JOIN usuario u ON u.usuario_id = oc.encargado_inv_id
        ORDER BY (oc.estado = 'PARCIAL') DESC,
                 (oc.estado = 'PENDIENTE') DESC,
                 oc.fecha_emision DESC,
                 oc.orden_compra_id DESC`,
    ),
    db.query<FilaDetalleOC>(
      `SELECT doc.detalle_oc_id,
              doc.orden_compra_id,
              doc.producto_id,
              p.codigo_sku,
              p.marca,
              p.modelo,
              p.talla,
              doc.cantidad_solicitada,
              COALESCE(rec.cantidad_recibida, 0)::int AS cantidad_recibida,
              COALESCE(rec.cantidad_danada, 0)::int AS cantidad_danada,
              COALESCE(rec.cantidad_faltante, 0)::int AS cantidad_faltante,
              doc.precio_unitario,
              doc.subtotal
         FROM detalle_orden_compra doc
         JOIN producto p ON p.producto_id = doc.producto_id
         LEFT JOIN (
           SELECT ir.orden_compra_id, dr.producto_id,
                  SUM(dr.cantidad_recibida)::int AS cantidad_recibida,
                  SUM(dr.cantidad_danada)::int AS cantidad_danada,
                  SUM(dr.cantidad_faltante)::int AS cantidad_faltante
             FROM informe_recepcion ir
             JOIN detalle_recepcion dr ON dr.recepcion_id = ir.recepcion_id
            GROUP BY ir.orden_compra_id, dr.producto_id
         ) rec ON rec.orden_compra_id = doc.orden_compra_id AND rec.producto_id = doc.producto_id
        ORDER BY doc.detalle_oc_id`,
    ),
  ]);

  const detallesPorOrden = new Map<number, DetalleOrdenResumen[]>();
  for (const d of detRes.rows) {
    const lista = detallesPorOrden.get(d.orden_compra_id) ?? [];
    lista.push({
      idDetalleOC: d.detalle_oc_id,
      idProducto: d.producto_id,
      codigoSKU: d.codigo_sku,
      marca: d.marca,
      modelo: d.modelo,
      talla: d.talla,
      cantidadSolicitada: d.cantidad_solicitada,
      cantidadRecibida: d.cantidad_recibida,
      cantidadDanada: d.cantidad_danada,
      cantidadFaltante: d.cantidad_faltante,
      precioUnitario: Number(d.precio_unitario),
      subtotal: Number(d.subtotal),
    });
    detallesPorOrden.set(d.orden_compra_id, lista);
  }

  return {
    proveedores: provRes.rows.map((p) => ({
      idProveedor: p.proveedor_id,
      ruc: p.ruc,
      razonSocial: p.razon_social,
      telefono: p.telefono,
      correo: p.correo,
      estado: p.estado,
    })),
    productos: prodRes.rows.map((p) => ({
      idProducto: p.producto_id,
      codigoSKU: p.codigo_sku,
      marca: p.marca,
      modelo: p.modelo,
      talla: p.talla,
      color: p.color,
      stockDisponible: p.stock_disponible,
      stockMinimo: p.stock_minimo,
    })),
    preciosProveedor: precioRes.rows.map((p) => ({
      idProveedor: p.proveedor_id,
      idProducto: p.producto_id,
      precioUnitario: Number(p.precio_unitario),
    })),
    ordenes: ocRes.rows.map((o) => ({
      idOrdenCompra: o.orden_compra_id,
      numeroOrden: o.numero_orden,
      fechaEmision:
        o.fecha_emision instanceof Date
          ? o.fecha_emision.toISOString()
          : String(o.fecha_emision),
      montoTotal: Number(o.monto_total),
      estado: o.estado,
      razonSocialProveedor: o.razon_social,
      rucProveedor: o.ruc,
      encargadoInventario: o.encargado_inv,
      items: detallesPorOrden.get(o.orden_compra_id) ?? [],
    })),
  };
}

export interface ItemNuevaOrden {
  idProducto: number;
  cantidadSolicitada: number;
  precioUnitario: number;
}

export interface ResultadoNuevaOrden {
  ok: boolean;
  message: string;
  numeroOrden?: string;
}

export async function crearOrdenCompra(entrada: {
  idProveedor: number;
  idEncargadoInv: number;
  items: ItemNuevaOrden[];
}): Promise<ResultadoNuevaOrden> {
  if (!Number.isInteger(entrada.idProveedor) || entrada.idProveedor <= 0) {
    return { ok: false, message: 'Selecciona un proveedor válido.' };
  }
  if (entrada.items.length === 0) {
    return { ok: false, message: 'Agrega al menos un producto al detalle de la orden.' };
  }

  const vistos = new Set<number>();
  for (const item of entrada.items) {
    if (vistos.has(item.idProducto)) {
      return { ok: false, message: 'No repitas el mismo producto en el detalle de la orden.' };
    }
    vistos.add(item.idProducto);

    if (!Number.isInteger(item.cantidadSolicitada) || item.cantidadSolicitada <= 0) {
      return { ok: false, message: 'La cantidad solicitada debe ser un entero mayor a 0.' };
    }
    if (Number.isNaN(item.precioUnitario) || item.precioUnitario < 0) {
      return { ok: false, message: 'El precio unitario debe ser mayor o igual a 0.' };
    }
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const provRes = await client.query<{ estado: EstadoProveedor }>(
      `SELECT estado FROM proveedor WHERE proveedor_id = $1`,
      [entrada.idProveedor],
    );
    const proveedor = provRes.rows[0];
    if (!proveedor) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Proveedor no encontrado.' };
    }
    if (proveedor.estado !== 'ACTIVO') {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Proveedor inhabilitado. Selecciona un proveedor activo.' };
    }

    const encRes = await client.query<{ usuario_id: number }>(
      `SELECT usuario_id FROM encargado_inventario WHERE usuario_id = $1`,
      [entrada.idEncargadoInv],
    );
    if (encRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo un Encargado de Inventario puede generar órdenes de compra.' };
    }

    for (const item of entrada.items) {
      const tarifaRes = await client.query<{ precio_unitario: string }>(
        `SELECT pp.precio_unitario
           FROM precio_proveedor pp
           JOIN producto p ON p.producto_id = pp.producto_id
          WHERE pp.proveedor_id = $1 AND pp.producto_id = $2 AND p.activo = TRUE
          FOR SHARE OF pp`,
        [entrada.idProveedor, item.idProducto],
      );
      if (!tarifaRes.rows[0]) {
        await client.query('ROLLBACK');
        return { ok: false, message: 'Uno de los productos no tiene una tarifa registrada para este proveedor.' };
      }
      const precioVigente = Number(tarifaRes.rows[0].precio_unitario);
      if (Math.round(precioVigente * 100) !== Math.round(item.precioUnitario * 100)) {
        await client.query('ROLLBACK');
        return { ok: false, message: 'La tarifa del proveedor cambió. Actualiza el precio antes de emitir la orden.' };
      }
    }

    const año = new Date().getFullYear();
    await client.query(
      `SELECT pg_advisory_xact_lock(hashtext('future_visions'), hashtext('orden_compra_numero'))`,
    );
    const seqRes = await client.query<{ siguiente: number }>(
      `SELECT COALESCE(
                MAX(SUBSTRING(numero_orden FROM char_length($1) + 2)::int),
                0
              ) + 1 AS siguiente
         FROM orden_compra
        WHERE numero_orden LIKE $1 || '-%'
          AND SUBSTRING(numero_orden FROM char_length($1) + 2) ~ '^[0-9]+$'`,
      [`OC-${año}`],
    );
    const numeroOrden = `OC-${año}-${String(seqRes.rows[0].siguiente).padStart(3, '0')}`;

    const montoTotal = entrada.items.reduce(
      (sum, it) => sum + Number((it.cantidadSolicitada * it.precioUnitario).toFixed(2)),
      0,
    );

    const ocRes = await client.query<{ orden_compra_id: number }>(
      `INSERT INTO orden_compra (
         proveedor_id, encargado_inv_id, numero_orden, fecha_emision, monto_total, estado
       ) VALUES ($1, $2, $3, NOW(), $4, 'PENDIENTE')
       RETURNING orden_compra_id`,
      [entrada.idProveedor, entrada.idEncargadoInv, numeroOrden, montoTotal],
    );
    const idOrdenCompra = ocRes.rows[0].orden_compra_id;

    for (const it of entrada.items) {
      const subtotal = Number((it.cantidadSolicitada * it.precioUnitario).toFixed(2));
      await client.query(
        `INSERT INTO detalle_orden_compra (
           orden_compra_id, producto_id, cantidad_solicitada, precio_unitario, subtotal
         ) VALUES ($1, $2, $3, $4, $5)`,
        [idOrdenCompra, it.idProducto, it.cantidadSolicitada, it.precioUnitario, subtotal],
      );
    }

    await client.query('COMMIT');
    return {
      ok: true,
      message: `Orden de compra ${numeroOrden} generada exitosamente.`,
      numeroOrden,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    return { ok: false, message: `No se pudo generar la orden: ${msg}` };
  } finally {
    client.release();
  }
}
