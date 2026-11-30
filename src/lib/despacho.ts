import { db } from '@/lib/db';
import type { EstadoSolicitud } from '@/types/almacen';

export interface ItemSolicitudDespacho {
  idDetalleSol: number;
  idProducto: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  cantidadSolicitada: number;
  stockDisponible: number;
  cantidadDespachada: number;
}

export interface SolicitudDespacho {
  idSolicitud: number;
  numeroSolicitud: string;
  fechaSolicitud: string;
  estado: EstadoSolicitud;
  motivoRechazo: string | null;
  idArea: number;
  nombreArea: string;
  responsableVentas: string;
  numeroSalida: string | null;
  fechaDespacho: string | null;
  datosTraslado: string | null;
  responsableDespacho: string | null;
  items: ItemSolicitudDespacho[];
}

interface FilaSolicitud {
  solicitud_id: number;
  numero_solicitud: string;
  fecha_solicitud: Date;
  estado: EstadoSolicitud;
  motivo_rechazo: string | null;
  area_id: number;
  nombre_area: string;
  responsable_ventas: string;
  numero_salida: string | null;
  fecha_despacho: Date | null;
  datos_traslado: string | null;
  responsable_despacho: string | null;
}

interface FilaDetalleSolicitud {
  detalle_sol_id: number;
  solicitud_id: number;
  producto_id: number;
  codigo_sku: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  cantidad_solicitada: number;
  stock_disponible: number;
  cantidad_despachada: number;
}

function toIso(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : String(v);
}

export async function obtenerSolicitudesDespacho(): Promise<SolicitudDespacho[]> {
  const [solRes, detRes] = await Promise.all([
    db.query<FilaSolicitud>(
      `SELECT s.solicitud_id,
              s.numero_solicitud,
              s.fecha_solicitud,
              s.estado,
              s.motivo_rechazo,
              a.area_id,
              a.nombre_area,
              a.responsable_ventas,
              rs.numero_salida,
              rs.fecha_despacho,
              rs.datos_traslado,
              u.nombre_completo AS responsable_despacho
         FROM solicitud_salida s
         JOIN area_ventas a ON a.area_id = s.area_id
         LEFT JOIN registro_salida rs ON rs.solicitud_id = s.solicitud_id
         LEFT JOIN usuario u ON u.usuario_id = rs.responsable_desp_id
        ORDER BY (s.estado IN ('PENDIENTE', 'PARCIAL')) DESC, s.fecha_solicitud DESC, s.solicitud_id DESC`,
    ),
    db.query<FilaDetalleSolicitud>(
      `SELECT dss.detalle_sol_id,
              dss.solicitud_id,
              dss.producto_id,
              p.codigo_sku,
              p.marca,
              p.modelo,
              p.talla,
              p.color,
              dss.cantidad_solicitada,
              p.stock_disponible,
              COALESCE(ds.cantidad_despachada, 0)::int AS cantidad_despachada
         FROM detalle_solicitud_salida dss
         JOIN producto p ON p.producto_id = dss.producto_id
         LEFT JOIN registro_salida rs ON rs.solicitud_id = dss.solicitud_id
         LEFT JOIN detalle_salida ds
                ON ds.salida_id = rs.salida_id AND ds.producto_id = dss.producto_id
        ORDER BY dss.detalle_sol_id`,
    ),
  ]);

  const detallesPorSol = new Map<number, ItemSolicitudDespacho[]>();
  for (const d of detRes.rows) {
    const lista = detallesPorSol.get(d.solicitud_id) ?? [];
    lista.push({
      idDetalleSol: d.detalle_sol_id,
      idProducto: d.producto_id,
      codigoSKU: d.codigo_sku,
      marca: d.marca,
      modelo: d.modelo,
      talla: d.talla,
      color: d.color,
      cantidadSolicitada: d.cantidad_solicitada,
      stockDisponible: d.stock_disponible,
      cantidadDespachada: d.cantidad_despachada,
    });
    detallesPorSol.set(d.solicitud_id, lista);
  }

  return solRes.rows.map((s) => ({
    idSolicitud: s.solicitud_id,
    numeroSolicitud: s.numero_solicitud,
    fechaSolicitud: toIso(s.fecha_solicitud),
    estado: s.estado,
    motivoRechazo: s.motivo_rechazo,
    idArea: s.area_id,
    nombreArea: s.nombre_area,
    responsableVentas: s.responsable_ventas,
    numeroSalida: s.numero_salida,
    fechaDespacho: s.fecha_despacho ? toIso(s.fecha_despacho) : null,
    datosTraslado: s.datos_traslado,
    responsableDespacho: s.responsable_despacho,
    items: detallesPorSol.get(s.solicitud_id) ?? [],
  }));
}

export async function verificarDisponibilidadSolicitud(idSolicitud: number): Promise<{
  ok: boolean;
  message: string;
  items: { idProducto: number; stockDisponible: number; suficiente: boolean }[];
}> {
  const solicitudRes = await db.query<{ estado: EstadoSolicitud }>(
    `SELECT estado FROM solicitud_salida WHERE solicitud_id = $1`,
    [idSolicitud],
  );
  if (!solicitudRes.rows[0] || !['PENDIENTE', 'PARCIAL'].includes(solicitudRes.rows[0].estado)) {
    return { ok: false, message: 'La solicitud no existe o ya fue procesada.', items: [] };
  }

  const { rows } = await db.query<{
    producto_id: number;
    stock_disponible: number;
    cantidad_solicitada: number;
    cantidad_despachada: number;
  }>(
    `SELECT d.producto_id,
            p.stock_disponible,
            d.cantidad_solicitada,
            COALESCE(ds.cantidad_despachada, 0)::int AS cantidad_despachada
       FROM detalle_solicitud_salida d
       JOIN producto p ON p.producto_id = d.producto_id
       LEFT JOIN registro_salida rs ON rs.solicitud_id = d.solicitud_id
       LEFT JOIN detalle_salida ds
              ON ds.salida_id = rs.salida_id AND ds.producto_id = d.producto_id
      WHERE d.solicitud_id = $1`,
    [idSolicitud],
  );

  if (rows.length === 0) {
    return { ok: false, message: 'No se encontraron ítems en la solicitud.', items: [] };
  }

  const items = rows.map((r) => ({
    idProducto: r.producto_id,
    stockDisponible: r.stock_disponible,
    suficiente: r.stock_disponible >= Math.max(r.cantidad_solicitada - r.cantidad_despachada, 0),
  }));

  const todosOk = items.every((i) => i.suficiente);
  return {
    ok: true,
    message: todosOk
      ? 'Todos los artículos cuentan con stock suficiente.'
      : 'Stock insuficiente en uno o más artículos.',
    items,
  };
}

export interface ResultadoDespacho {
  ok: boolean;
  message: string;
  numeroSalida?: string;
}

export async function confirmarDespachoSolicitud(entrada: {
  idSolicitud: number;
  idResponsableDesp: number;
  datosTraslado: string;
  items: { idProducto: number; cantidadDespachada: number }[];
  ventasConfirmoParcial?: boolean;
  autorizadoPorVentas?: string;
  observacionParcial?: string;
}): Promise<ResultadoDespacho> {
  const datosTraslado = entrada.datosTraslado.trim();
  if (!datosTraslado) {
    return { ok: false, message: 'Ingresa los datos de traslado antes de confirmar.' };
  }
  if (entrada.items.length === 0 || entrada.items.some((it) =>
    !Number.isInteger(it.cantidadDespachada) || it.cantidadDespachada < 0,
  )) {
    return { ok: false, message: 'Las cantidades deben ser enteros mayores o iguales a 0.' };
  }
  if (!entrada.items.some((it) => it.cantidadDespachada > 0)) {
    return { ok: false, message: 'No hay productos para despachar.' };
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const solRes = await client.query<{ estado: EstadoSolicitud }>(
      `SELECT estado FROM solicitud_salida WHERE solicitud_id = $1 FOR UPDATE`,
      [entrada.idSolicitud],
    );
    const solicitud = solRes.rows[0];
    if (!solicitud) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'La solicitud no existe.' };
    }
    if (solicitud.estado !== 'PENDIENTE' && solicitud.estado !== 'PARCIAL') {
      await client.query('ROLLBACK');
      return { ok: false, message: 'La solicitud ya fue procesada anteriormente.' };
    }

    const detalleRes = await client.query<{
      producto_id: number;
      cantidad_solicitada: number;
      cantidad_despachada: number;
    }>(
      `SELECT d.producto_id,
              d.cantidad_solicitada,
              COALESCE(ds.cantidad_despachada, 0)::int AS cantidad_despachada
         FROM detalle_solicitud_salida d
         LEFT JOIN registro_salida rs ON rs.solicitud_id = d.solicitud_id
         LEFT JOIN detalle_salida ds
                ON ds.salida_id = rs.salida_id AND ds.producto_id = d.producto_id
        WHERE d.solicitud_id = $1
        FOR UPDATE OF d`,
      [entrada.idSolicitud],
    );
    if (detalleRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'La solicitud no tiene productos registrados.' };
    }

    const cantidades = new Map<number, number>();
    for (const item of entrada.items) {
      if (cantidades.has(item.idProducto)) {
        await client.query('ROLLBACK');
        return { ok: false, message: 'No repitas el mismo producto en el despacho.' };
      }
      cantidades.set(item.idProducto, item.cantidadDespachada);
    }

    const idsSolicitados = new Set(detalleRes.rows.map((row) => row.producto_id));
    if ([...cantidades.keys()].some((idProducto) => !idsSolicitados.has(idProducto))) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'El despacho contiene un producto ajeno a la solicitud.' };
    }

    const filas = detalleRes.rows.map((row) => {
      const pendiente = Math.max(row.cantidad_solicitada - row.cantidad_despachada, 0);
      return {
        ...row,
        pendiente,
        cantidadAhora: cantidades.get(row.producto_id) ?? 0,
      };
    });
    const excedido = filas.find((row) => row.cantidadAhora > row.pendiente);
    if (excedido) {
      await client.query('ROLLBACK');
      return {
        ok: false,
        message: `No puedes despachar más de lo pendiente para el producto ${excedido.producto_id}.`,
      };
    }

    const quedaraPendiente = filas.some((row) => row.pendiente - row.cantidadAhora > 0);
    const autorizadoPor = entrada.autorizadoPorVentas?.trim() ?? '';
    const observacion = entrada.observacionParcial?.trim() ?? '';
    if (quedaraPendiente && (!entrada.ventasConfirmoParcial || !autorizadoPor || !observacion)) {
      await client.query('ROLLBACK');
      return {
        ok: false,
        message: 'Para un despacho parcial confirma la autorización de Ventas e ingresa quién autorizó y la observación.',
      };
    }

    const respRes = await client.query<{ usuario_id: number }>(
      `SELECT usuario_id FROM responsable_despacho WHERE usuario_id = $1`,
      [entrada.idResponsableDesp],
    );
    if (respRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Tu usuario no está registrado como Responsable de Despacho.' };
    }

    const salidaExistente = await client.query<{ salida_id: number; numero_salida: string }>(
      `SELECT salida_id, numero_salida
         FROM registro_salida
        WHERE solicitud_id = $1
        FOR UPDATE`,
      [entrada.idSolicitud],
    );
    let idSalida: number;
    let numeroSalida: string;
    const notaDespacho = quedaraPendiente
      ? `${datosTraslado}\nAutorización parcial de Ventas: ${autorizadoPor}. Observación: ${observacion}`
      : datosTraslado;

    if (salidaExistente.rows[0]) {
      idSalida = salidaExistente.rows[0].salida_id;
      numeroSalida = salidaExistente.rows[0].numero_salida;
      await client.query(
        `UPDATE registro_salida
            SET datos_traslado = CONCAT(datos_traslado, E'\\n---\\n', $1)
          WHERE salida_id = $2`,
        [notaDespacho, idSalida],
      );
    } else {
      const seqRes = await client.query<{ siguiente: number }>(
        `SELECT COALESCE(MAX(salida_id), 0) + 1 AS siguiente FROM registro_salida`,
      );
      numeroSalida = `SAL-${String(seqRes.rows[0].siguiente).padStart(3, '0')}`;
      const salRes = await client.query<{ salida_id: number }>(
        `INSERT INTO registro_salida (
           solicitud_id, responsable_desp_id, numero_salida, fecha_despacho, datos_traslado
         ) VALUES ($1, $2, $3, NOW(), $4)
         RETURNING salida_id`,
        [entrada.idSolicitud, entrada.idResponsableDesp, numeroSalida, notaDespacho],
      );
      idSalida = salRes.rows[0].salida_id;
    }

    for (const it of entrada.items.filter((item) => item.cantidadDespachada > 0)) {
      const prodRes = await client.query<{ stock_disponible: number; codigo_sku: string }>(
        `SELECT stock_disponible, codigo_sku FROM producto WHERE producto_id = $1 FOR UPDATE`,
        [it.idProducto],
      );
      const prod = prodRes.rows[0];
      if (!prod) {
        throw new Error(`Producto ${it.idProducto} no encontrado.`);
      }
      if (prod.stock_disponible < it.cantidadDespachada) {
        await client.query('ROLLBACK');
        return {
          ok: false,
          message: `Stock insuficiente para ${prod.codigo_sku} (disponible: ${prod.stock_disponible}, solicitado: ${it.cantidadDespachada}).`,
        };
      }

      const stockAnterior = prod.stock_disponible;
      const stockResultante = stockAnterior - it.cantidadDespachada;

      await client.query(
        `INSERT INTO detalle_salida (salida_id, producto_id, cantidad_despachada)
         VALUES ($1, $2, $3)
         ON CONFLICT (salida_id, producto_id)
         DO UPDATE SET cantidad_despachada = detalle_salida.cantidad_despachada + EXCLUDED.cantidad_despachada`,
        [idSalida, it.idProducto, it.cantidadDespachada],
      );
      await client.query(
        `UPDATE producto SET stock_disponible = $1 WHERE producto_id = $2`,
        [stockResultante, it.idProducto],
      );
      await client.query(
        `INSERT INTO registro_inventario (
           producto_id, fecha_hora, tipo_movimiento, cantidad,
           stock_anterior, stock_resultante, documento_referencia
         ) VALUES ($1, NOW(), 'SALIDA', $2, $3, $4, $5)`,
        [it.idProducto, it.cantidadDespachada, stockAnterior, stockResultante, numeroSalida],
      );
    }

    await client.query(
      `UPDATE solicitud_salida SET estado = $1 WHERE solicitud_id = $2`,
      [quedaraPendiente ? 'PARCIAL' : 'ATENDIDA', entrada.idSolicitud],
    );

    await client.query('COMMIT');
    return {
      ok: true,
      message: quedaraPendiente
        ? `Despacho parcial ${numeroSalida} registrado. La solicitud queda PARCIAL con saldo pendiente.`
        : `Despacho ${numeroSalida} registrado correctamente. Solicitud atendida y stock descontado.`,
      numeroSalida,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    return { ok: false, message: `No se pudo confirmar el despacho: ${msg}` };
  } finally {
    client.release();
  }
}

export async function rechazarSolicitudSalida(entrada: {
  idSolicitud: number;
  motivoRechazo: string;
}): Promise<ResultadoDespacho> {
  const motivo = entrada.motivoRechazo.trim();
  if (!motivo) {
    return { ok: false, message: 'Debes ingresar el motivo de rechazo.' };
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const solRes = await client.query<{ estado: EstadoSolicitud }>(
      `SELECT estado FROM solicitud_salida WHERE solicitud_id = $1 FOR UPDATE`,
      [entrada.idSolicitud],
    );
    const solicitud = solRes.rows[0];
    if (!solicitud) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'La solicitud no existe.' };
    }
    if (solicitud.estado !== 'PENDIENTE') {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo se pueden rechazar solicitudes en estado PENDIENTE.' };
    }

    await client.query(
      `UPDATE solicitud_salida
          SET estado = 'RECHAZADA', motivo_rechazo = $1
        WHERE solicitud_id = $2`,
      [motivo, entrada.idSolicitud],
    );

    await client.query('COMMIT');
    return {
      ok: true,
      message: 'Solicitud rechazada y notificada al área de Ventas.',
    };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    return { ok: false, message: `No se pudo rechazar la solicitud: ${msg}` };
  } finally {
    client.release();
  }
}
