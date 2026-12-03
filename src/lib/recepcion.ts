import { db } from '@/lib/db';
import type { EstadoOrden } from '@/types/almacen';
import {
  esFechaNoFutura,
  esMontoFacturaValido,
  esTransportistaValido,
  FORMATO_NUMERO_FACTURA,
  FORMATO_NUMERO_GUIA,
  normalizarNumeroDocumento,
} from '@/lib/validacion-recepcion';

export interface ItemOrdenParaRecepcion {
  idDetalleOC: number;
  idProducto: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  cantidadSolicitada: number;
  precioUnitario: number;
  subtotal: number;
  cantidadPreviaIngresada: number;
  cantidadPendiente: number;
}

export interface OrdenCompraRecepcion {
  idOrdenCompra: number;
  numeroOrden: string;
  fechaEmision: string;
  montoTotal: number;
  estado: EstadoOrden;
  razonSocialProveedor: string;
  rucProveedor: string;
  encargadoInventario: string;
  items: ItemOrdenParaRecepcion[];
}

export interface ItemInformeRecepcion {
  idDetalleRec: number;
  idProducto: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  cantidadRecibida: number;
  cantidadDanada: number;
  cantidadFaltante: number;
  conforme: boolean;
}

export interface InformeRecepcionResumen {
  idRecepcion: number;
  numeroInforme: string;
  fechaRecepcion: string;
  tieneIncidencia: boolean;
  observaciones: string | null;
  numeroOrden: string;
  estadoOrden: EstadoOrden;
  razonSocialProveedor: string;
  encargadoRecepcion: string;
  numeroFactura: string;
  fechaFactura: string;
  montoFactura: number;
  numeroGuia: string;
  fechaTraslado: string;
  transportista: string;
  items: ItemInformeRecepcion[];
}

interface FilaOrden {
  orden_compra_id: number;
  numero_orden: string;
  fecha_emision: Date;
  monto_total: string;
  estado: EstadoOrden;
  razon_social: string;
  ruc: string;
  encargado_inv: string;
}

interface FilaDetalleOrden {
  detalle_oc_id: number;
  orden_compra_id: number;
  producto_id: number;
  codigo_sku: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  cantidad_solicitada: number;
  precio_unitario: string;
  subtotal: string;
  cantidad_previa: number;
}

interface FilaInforme {
  recepcion_id: number;
  numero_informe: string;
  fecha_recepcion: Date;
  tiene_incidencia: boolean;
  observaciones: string | null;
  numero_orden: string;
  estado_orden: EstadoOrden;
  razon_social: string;
  encargado_rec: string;
  numero_factura: string;
  fecha_factura: Date;
  monto_factura: string;
  numero_guia: string;
  fecha_traslado: Date;
  transportista: string;
}

interface FilaDetalleInforme {
  detalle_rec_id: number;
  recepcion_id: number;
  producto_id: number;
  codigo_sku: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  cantidad_recibida: number;
  cantidad_danada: number;
  cantidad_faltante: number;
  conforme: boolean;
}

function toIso(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : String(v);
}

function toDateOnly(v: Date | string): string {
  return toIso(v).slice(0, 10);
}

export async function obtenerDatosRecepcion(): Promise<{
  ordenesPorRecibir: OrdenCompraRecepcion[];
  informesRegistrados: InformeRecepcionResumen[];
}> {
  const [ordenesRes, detallesRes, informesRes, detallesInfRes] = await Promise.all([
    db.query<FilaOrden>(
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
        WHERE oc.estado IN ('PENDIENTE', 'PARCIAL')
        ORDER BY oc.fecha_emision DESC, oc.orden_compra_id DESC`,
    ),
    db.query<FilaDetalleOrden>(
      `SELECT doc.detalle_oc_id,
              doc.orden_compra_id,
              doc.producto_id,
              p.codigo_sku,
              p.marca,
              p.modelo,
              p.talla,
              p.color,
              doc.cantidad_solicitada,
              doc.precio_unitario,
              doc.subtotal,
              COALESCE((
                SELECT SUM(dr.cantidad_recibida - dr.cantidad_danada)
                  FROM detalle_recepcion dr
                  JOIN informe_recepcion ir ON ir.recepcion_id = dr.recepcion_id
                 WHERE ir.orden_compra_id = doc.orden_compra_id
                   AND dr.producto_id = doc.producto_id
              ), 0)::int AS cantidad_previa
         FROM detalle_orden_compra doc
         JOIN orden_compra oc ON oc.orden_compra_id = doc.orden_compra_id
         JOIN producto p ON p.producto_id = doc.producto_id
        WHERE oc.estado IN ('PENDIENTE', 'PARCIAL')
        ORDER BY p.marca, p.modelo, LENGTH(p.talla), p.talla`,
    ),
    db.query<FilaInforme>(
      `SELECT ir.recepcion_id,
              ir.numero_informe,
              ir.fecha_recepcion,
              ir.tiene_incidencia,
              ir.observaciones,
              oc.numero_orden,
              oc.estado AS estado_orden,
              pr.razon_social,
              u.nombre_completo AS encargado_rec,
              f.numero_factura,
              f.fecha_emision AS fecha_factura,
              f.monto_total AS monto_factura,
              g.numero_guia,
              g.fecha_traslado,
              g.transportista
         FROM informe_recepcion ir
         JOIN orden_compra oc ON oc.orden_compra_id = ir.orden_compra_id
         JOIN proveedor pr ON pr.proveedor_id = oc.proveedor_id
         JOIN usuario u ON u.usuario_id = ir.encargado_rec_id
         JOIN factura f ON f.factura_id = ir.factura_id
         JOIN guia_remision g ON g.guia_remision_id = ir.guia_remision_id
        ORDER BY ir.fecha_recepcion DESC, ir.recepcion_id DESC`,
    ),
    db.query<FilaDetalleInforme>(
      `SELECT dr.detalle_rec_id,
              dr.recepcion_id,
              dr.producto_id,
              p.codigo_sku,
              p.marca,
              p.modelo,
              p.talla,
              p.color,
              dr.cantidad_recibida,
              dr.cantidad_danada,
              dr.cantidad_faltante,
              dr.conforme
         FROM detalle_recepcion dr
         JOIN producto p ON p.producto_id = dr.producto_id
        ORDER BY dr.detalle_rec_id`,
    ),
  ]);

  const detallesPorOrden = new Map<number, ItemOrdenParaRecepcion[]>();
  for (const d of detallesRes.rows) {
    const lista = detallesPorOrden.get(d.orden_compra_id) ?? [];
    const pendiente = Math.max(0, d.cantidad_solicitada - d.cantidad_previa);
    lista.push({
      idDetalleOC: d.detalle_oc_id,
      idProducto: d.producto_id,
      codigoSKU: d.codigo_sku,
      marca: d.marca,
      modelo: d.modelo,
      talla: d.talla,
      color: d.color,
      cantidadSolicitada: d.cantidad_solicitada,
      precioUnitario: Number(d.precio_unitario),
      subtotal: Number(d.subtotal),
      cantidadPreviaIngresada: d.cantidad_previa,
      cantidadPendiente: pendiente,
    });
    detallesPorOrden.set(d.orden_compra_id, lista);
  }

  const detallesPorInforme = new Map<number, ItemInformeRecepcion[]>();
  for (const d of detallesInfRes.rows) {
    const lista = detallesPorInforme.get(d.recepcion_id) ?? [];
    lista.push({
      idDetalleRec: d.detalle_rec_id,
      idProducto: d.producto_id,
      codigoSKU: d.codigo_sku,
      marca: d.marca,
      modelo: d.modelo,
      talla: d.talla,
      color: d.color,
      cantidadRecibida: d.cantidad_recibida,
      cantidadDanada: d.cantidad_danada,
      cantidadFaltante: d.cantidad_faltante,
      conforme: d.conforme,
    });
    detallesPorInforme.set(d.recepcion_id, lista);
  }

  const ordenesPorRecibir: OrdenCompraRecepcion[] = ordenesRes.rows.map((o) => ({
    idOrdenCompra: o.orden_compra_id,
    numeroOrden: o.numero_orden,
    fechaEmision: toIso(o.fecha_emision),
    montoTotal: Number(o.monto_total),
    estado: o.estado,
    razonSocialProveedor: o.razon_social,
    rucProveedor: o.ruc,
    encargadoInventario: o.encargado_inv,
    items: detallesPorOrden.get(o.orden_compra_id) ?? [],
  }));

  const informesRegistrados: InformeRecepcionResumen[] = informesRes.rows.map((i) => ({
    idRecepcion: i.recepcion_id,
    numeroInforme: i.numero_informe,
    fechaRecepcion: toIso(i.fecha_recepcion),
    tieneIncidencia: i.tiene_incidencia,
    observaciones: i.observaciones,
    numeroOrden: i.numero_orden,
    estadoOrden: i.estado_orden,
    razonSocialProveedor: i.razon_social,
    encargadoRecepcion: i.encargado_rec,
    numeroFactura: i.numero_factura,
    fechaFactura: toDateOnly(i.fecha_factura),
    montoFactura: Number(i.monto_factura),
    numeroGuia: i.numero_guia,
    fechaTraslado: toDateOnly(i.fecha_traslado),
    transportista: i.transportista,
    items: detallesPorInforme.get(i.recepcion_id) ?? [],
  }));

  return { ordenesPorRecibir, informesRegistrados };
}

export interface EntradaDetalleRecepcion {
  idProducto: number;
  cantidadRecibida: number;
  cantidadDanada: number;
  cantidadFaltante: number;
  conforme: boolean;
}

export interface EntradaRegistrarRecepcion {
  idOrdenCompra: number;
  idEncargadoRec: number;
  numeroFactura: string;
  fechaEmisionFactura: string;
  montoTotalFactura: number;
  numeroGuia: string;
  fechaTrasladoGuia: string;
  transportistaGuia: string;
  observaciones: string;
  items: EntradaDetalleRecepcion[];
}

export interface ResultadoRecepcion {
  ok: boolean;
  message: string;
  numeroInforme?: string;
  nuevoEstadoOrden?: EstadoOrden;
}

export async function registrarInformeRecepcion(
  entrada: EntradaRegistrarRecepcion,
): Promise<ResultadoRecepcion> {
  const numFactura = typeof entrada.numeroFactura === 'string'
    ? normalizarNumeroDocumento(entrada.numeroFactura)
    : '';
  const numGuia = typeof entrada.numeroGuia === 'string'
    ? normalizarNumeroDocumento(entrada.numeroGuia)
    : '';
  const transportista = typeof entrada.transportistaGuia === 'string'
    ? entrada.transportistaGuia.trim()
    : '';
  const observaciones = typeof entrada.observaciones === 'string'
    ? entrada.observaciones.trim()
    : '';

  if (!numFactura || !entrada.fechaEmisionFactura || !Number.isFinite(entrada.montoTotalFactura) || entrada.montoTotalFactura < 0) {
    return { ok: false, message: 'Completa todos los datos válidos de la factura.' };
  }
  if (!numGuia || !entrada.fechaTrasladoGuia || !transportista) {
    return { ok: false, message: 'Completa todos los datos válidos de la guía de remisión.' };
  }
  if (!FORMATO_NUMERO_FACTURA.test(numFactura)) {
    return { ok: false, message: 'El numero de factura debe tener el formato F001-000001.' };
  }
  if (!esFechaNoFutura(entrada.fechaEmisionFactura)) {
    return { ok: false, message: 'La fecha de emision de la factura no es valida.' };
  }
  if (!esMontoFacturaValido(entrada.montoTotalFactura)) {
    return { ok: false, message: 'El monto de la factura debe ser >= 0 y tener como maximo dos decimales.' };
  }
  if (!FORMATO_NUMERO_GUIA.test(numGuia)) {
    return { ok: false, message: 'El numero de guia debe tener el formato T001-000001.' };
  }
  if (!esFechaNoFutura(entrada.fechaTrasladoGuia)) {
    return { ok: false, message: 'La fecha de traslado de la guia no es valida.' };
  }
  if (!esTransportistaValido(transportista)) {
    return { ok: false, message: 'El transportista debe tener entre 2 y 120 caracteres e incluir letras.' };
  }
  if (!Array.isArray(entrada.items) || entrada.items.length === 0) {
    return { ok: false, message: 'No hay productos en el detalle de recepción.' };
  }

  for (const item of entrada.items) {
    if (
      !item ||
      !Number.isInteger(item.idProducto) ||
      item.idProducto <= 0 ||
      typeof item.conforme !== 'boolean'
    ) {
      return { ok: false, message: 'El detalle de recepcion contiene datos invalidos.' };
    }
    if (
      !Number.isInteger(item.cantidadRecibida) ||
      !Number.isInteger(item.cantidadDanada) ||
      !Number.isInteger(item.cantidadFaltante) ||
      item.cantidadRecibida < 0 ||
      item.cantidadDanada < 0 ||
      item.cantidadFaltante < 0
    ) {
      return { ok: false, message: 'Las cantidades recibidas, dañadas y faltantes deben ser enteros >= 0.' };
    }
    if (item.cantidadDanada > item.cantidadRecibida) {
      return { ok: false, message: 'La cantidad dañada no puede superar a la cantidad recibida.' };
    }
  }

  const tieneIncidencia = entrada.items.some(
    (i) => !i.conforme || i.cantidadDanada > 0 || i.cantidadFaltante > 0,
  );
  if (tieneIncidencia && !observaciones) {
    return {
      ok: false,
      message: 'Ingresa observaciones detallando la incidencia detectada.',
    };
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const ocRes = await client.query<{ estado: EstadoOrden }>(
      `SELECT estado FROM orden_compra WHERE orden_compra_id = $1 FOR UPDATE`,
      [entrada.idOrdenCompra],
    );
    const orden = ocRes.rows[0];
    if (!orden) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'La orden de compra seleccionada no existe.' };
    }
    if (orden.estado === 'ATENDIDA') {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Esta orden de compra ya fue atendida por completo.' };
    }
    if (orden.estado === 'CERRADA') {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Esta orden fue cerrada y ya no admite nuevas recepciones.' };
    }

    const detalleOrdenRes = await client.query<{
      producto_id: number;
      cantidad_solicitada: number;
      precio_unitario: string;
      cantidad_buena_acumulada: number;
    }>(
      `SELECT doc.producto_id,
              doc.cantidad_solicitada,
              doc.precio_unitario,
              COALESCE(SUM(dr.cantidad_recibida - dr.cantidad_danada), 0)::int AS cantidad_buena_acumulada
         FROM detalle_orden_compra doc
         LEFT JOIN informe_recepcion ir ON ir.orden_compra_id = doc.orden_compra_id
         LEFT JOIN detalle_recepcion dr
                ON dr.recepcion_id = ir.recepcion_id AND dr.producto_id = doc.producto_id
        WHERE doc.orden_compra_id = $1
        GROUP BY doc.producto_id, doc.cantidad_solicitada, doc.precio_unitario`,
      [entrada.idOrdenCompra],
    );
    if (detalleOrdenRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'La orden no tiene productos registrados.' };
    }

    const facturaDuplicada = await client.query<{ existe: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM factura
          WHERE LOWER(BTRIM(numero_factura)) = LOWER($1)
       ) AS existe`,
      [numFactura],
    );
    if (facturaDuplicada.rows[0]?.existe) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Ese número de factura ya fue registrado anteriormente.' };
    }

    const guiaDuplicada = await client.query<{ existe: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM guia_remision
          WHERE LOWER(BTRIM(numero_guia)) = LOWER($1)
       ) AS existe`,
      [numGuia],
    );
    if (guiaDuplicada.rows[0]?.existe) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Ese número de guía de remisión ya fue registrado anteriormente.' };
    }

    const detallePorProducto = new Map(
      detalleOrdenRes.rows.map((row) => [row.producto_id, row]),
    );
    const montoMaximoCentimos = entrada.items.reduce((total, item) => {
      const detalle = detallePorProducto.get(item.idProducto);
      if (!detalle) return total;
      return total + Math.round(Number(detalle.precio_unitario) * 100) * item.cantidadRecibida;
    }, 0);
    const montoFacturaCentimos = Math.round(entrada.montoTotalFactura * 100);
    if (montoFacturaCentimos > montoMaximoCentimos) {
      await client.query('ROLLBACK');
      return {
        ok: false,
        message: `El monto de la factura supera el máximo para los productos recibidos (S/ ${(montoMaximoCentimos / 100).toFixed(2)}).`,
      };
    }

    const cantidadesRecibidas = new Map<number, EntradaDetalleRecepcion>();
    for (const item of entrada.items) {
      if (cantidadesRecibidas.has(item.idProducto)) {
        await client.query('ROLLBACK');
        return { ok: false, message: 'No repitas el mismo producto en una recepción.' };
      }
      cantidadesRecibidas.set(item.idProducto, item);
    }
    const detalleIds = new Set(detalleOrdenRes.rows.map((row) => row.producto_id));
    if ([...cantidadesRecibidas.keys()].some((idProducto) => !detalleIds.has(idProducto))) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'La recepción incluye un producto que no pertenece a esta orden.' };
    }
    for (const row of detalleOrdenRes.rows) {
      const item = cantidadesRecibidas.get(row.producto_id);
      if (!item) {
        await client.query('ROLLBACK');
        return {
          ok: false,
          message: 'Incluye todos los productos de la orden en el detalle de recepción.',
        };
      }
      const pendiente = Math.max(row.cantidad_solicitada - row.cantidad_buena_acumulada, 0);
      const unidadesContabilizadas = item.cantidadRecibida + item.cantidadFaltante;
      if (unidadesContabilizadas !== pendiente) {
        await client.query('ROLLBACK');
        return {
          ok: false,
          message: `Clasifica las ${pendiente} unidades pendientes de cada producto entre recibidas y faltantes.`,
        };
      }
    }

    const recUser = await client.query<{ usuario_id: number }>(
      `SELECT usuario_id FROM encargado_recepcion WHERE usuario_id = $1`,
      [entrada.idEncargadoRec],
    );
    if (recUser.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Tu usuario no está registrado como Encargado de Recepción.' };
    }

    const facturaRes = await client.query<{ factura_id: number }>(
      `INSERT INTO factura (numero_factura, fecha_emision, monto_total)
       VALUES ($1, $2, $3)
       RETURNING factura_id`,
      [numFactura, entrada.fechaEmisionFactura, entrada.montoTotalFactura],
    );
    const idFactura = facturaRes.rows[0].factura_id;

    const guiaRes = await client.query<{ guia_remision_id: number }>(
      `INSERT INTO guia_remision (numero_guia, fecha_traslado, transportista)
       VALUES ($1, $2, $3)
       RETURNING guia_remision_id`,
      [numGuia, entrada.fechaTrasladoGuia, transportista],
    );
    const idGuia = guiaRes.rows[0].guia_remision_id;

    const seqRes = await client.query<{ siguiente: number }>(
      `SELECT COALESCE(MAX(recepcion_id), 0) + 1 AS siguiente FROM informe_recepcion`,
    );
    const numeroInforme = `REC-${String(seqRes.rows[0].siguiente).padStart(3, '0')}`;

    const infRes = await client.query<{ recepcion_id: number }>(
      `INSERT INTO informe_recepcion (
         orden_compra_id, encargado_rec_id, factura_id, guia_remision_id,
         numero_informe, fecha_recepcion, tiene_incidencia, observaciones
       ) VALUES ($1, $2, $3, $4, $5, NOW(), $6, $7)
       RETURNING recepcion_id`,
      [
        entrada.idOrdenCompra,
        entrada.idEncargadoRec,
        idFactura,
        idGuia,
        numeroInforme,
        tieneIncidencia,
        observaciones || null,
      ],
    );
    const idRecepcion = infRes.rows[0].recepcion_id;

    for (const item of entrada.items) {
      await client.query(
        `INSERT INTO detalle_recepcion (
           recepcion_id, producto_id, cantidad_recibida, cantidad_danada, cantidad_faltante, conforme
         ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          idRecepcion,
          item.idProducto,
          item.cantidadRecibida,
          item.cantidadDanada,
          item.cantidadFaltante,
          item.conforme && item.cantidadDanada === 0 && item.cantidadFaltante === 0,
        ],
      );

      const ingresoNeto = item.cantidadRecibida - item.cantidadDanada;
      if (ingresoNeto > 0) {
        const prodRes = await client.query<{ stock_disponible: number }>(
          `SELECT stock_disponible FROM producto WHERE producto_id = $1 FOR UPDATE`,
          [item.idProducto],
        );
        if (prodRes.rows.length === 0) {
          throw new Error(`Producto ${item.idProducto} no encontrado.`);
        }
        const stockAnterior = prodRes.rows[0].stock_disponible;
        const stockResultante = stockAnterior + ingresoNeto;

        await client.query(
          `UPDATE producto SET stock_disponible = $1 WHERE producto_id = $2`,
          [stockResultante, item.idProducto],
        );
        await client.query(
          `INSERT INTO registro_inventario (
             producto_id, fecha_hora, tipo_movimiento, cantidad,
             stock_anterior, stock_resultante, documento_referencia
           ) VALUES ($1, NOW(), 'INGRESO', $2, $3, $4, $5)`,
          [item.idProducto, ingresoNeto, stockAnterior, stockResultante, numeroInforme],
        );
      }
    }

    const compRes = await client.query<{ completo: boolean }>(
      `SELECT BOOL_AND(COALESCE(rec.total_bueno, 0) >= doc.cantidad_solicitada) AS completo
         FROM detalle_orden_compra doc
         LEFT JOIN (
           SELECT dr.producto_id,
                  SUM(dr.cantidad_recibida - dr.cantidad_danada) AS total_bueno
             FROM detalle_recepcion dr
             JOIN informe_recepcion ir ON ir.recepcion_id = dr.recepcion_id
            WHERE ir.orden_compra_id = $1
            GROUP BY dr.producto_id
         ) rec ON rec.producto_id = doc.producto_id
        WHERE doc.orden_compra_id = $1`,
      [entrada.idOrdenCompra],
    );

    const nuevoEstadoOrden: EstadoOrden = compRes.rows[0]?.completo ? 'ATENDIDA' : 'PARCIAL';

    await client.query(
      `UPDATE orden_compra SET estado = $1 WHERE orden_compra_id = $2`,
      [nuevoEstadoOrden, entrada.idOrdenCompra],
    );

    await client.query('COMMIT');
    return {
      ok: true,
      message: `Informe ${numeroInforme} registrado. Stock actualizado y orden marcada como ${nuevoEstadoOrden}.`,
      numeroInforme,
      nuevoEstadoOrden,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    const pgError = error as { constraint?: string };
    if (pgError.constraint === 'factura_numero_factura_key' || msg.includes('factura_numero_factura_key')) {
      return { ok: false, message: 'Ese número de factura ya fue registrado anteriormente.' };
    }
    if (pgError.constraint === 'guia_remision_numero_guia_key' || msg.includes('guia_remision_numero_guia_key')) {
      return { ok: false, message: 'Ese número de guía de remisión ya fue registrado anteriormente.' };
    }
    return { ok: false, message: `No se pudo registrar la recepción: ${msg}` };
  } finally {
    client.release();
  }
}

export async function cerrarOrdenParcial(entrada: {
  idOrdenCompra: number;
  idEncargadoRec: number;
}): Promise<ResultadoRecepcion> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const recUser = await client.query<{ usuario_id: number }>(
      `SELECT usuario_id FROM encargado_recepcion WHERE usuario_id = $1`,
      [entrada.idEncargadoRec],
    );
    if (recUser.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo un Encargado de Recepción puede cerrar órdenes parciales.' };
    }

    const ordenRes = await client.query<{ estado: EstadoOrden }>(
      `SELECT estado FROM orden_compra WHERE orden_compra_id = $1 FOR UPDATE`,
      [entrada.idOrdenCompra],
    );
    const orden = ordenRes.rows[0];
    if (!orden) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'La orden de compra no existe.' };
    }
    if (orden.estado !== 'PARCIAL') {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo se pueden cerrar órdenes que estén en estado PARCIAL.' };
    }

    const informeRes = await client.query<{ recepcion_id: number }>(
      `SELECT recepcion_id
         FROM informe_recepcion
        WHERE orden_compra_id = $1
        LIMIT 1`,
      [entrada.idOrdenCompra],
    );
    if (informeRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return {
        ok: false,
        message: 'No se puede cerrar: primero registra un informe de recepción para esta orden.',
      };
    }

    await client.query(
      `UPDATE orden_compra SET estado = 'CERRADA' WHERE orden_compra_id = $1`,
      [entrada.idOrdenCompra],
    );
    await client.query('COMMIT');

    return {
      ok: true,
      message: 'Orden cerrada con incidencia. El saldo no recibido se conserva en el historial y no se modifica el stock.',
    };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    const pgError = error as { code?: string };
    if (
      (pgError.code === '23514' || pgError.code === '22P02') &&
      msg.toUpperCase().includes('CERRADA')
    ) {
      return {
        ok: false,
        message: 'La base de datos aún no admite el estado CERRADA. Ejecuta en Neon la migración database/migrations/20261130_estado_orden_compra_cerrada.sql y vuelve a intentarlo.',
      };
    }
    return { ok: false, message: `No se pudo cerrar la orden: ${msg}` };
  } finally {
    client.release();
  }
}
