import { db } from '@/lib/db';
import type { EstadoAjuste } from '@/types/almacen';

export interface ProductoParaConteo {
  idProducto: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  stockDisponible: number;
}

export interface ConteoResumen {
  idConteo: number;
  idProducto: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  stockActualSistema: number;
  encargadoInventario: string;
  fechaConteo: string;
  stockLogicoSistema: number;
  stockFisicoContado: number;
  discrepancia: number;
  tieneAjuste: boolean;
}

export interface AjusteResumen {
  idAjuste: number;
  idConteo: number;
  idProducto: number;
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  encargadoInventario: string;
  resueltoPorAdmin: string | null;
  fechaPropuesta: string;
  cantidadAjustar: number;
  motivo: string;
  observaciones: string | null;
  estado: EstadoAjuste;
  fechaResolucion: string | null;
  stockLogicoConteo: number;
  stockFisicoContado: number;
  stockActualSistema: number;
}

interface FilaConteo {
  conteo_id: number;
  producto_id: number;
  codigo_sku: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  stock_actual: number;
  encargado_inv: string;
  fecha_conteo: Date;
  stock_logico_sistema: number;
  stock_fisico_contado: number;
  discrepancia: number;
  tiene_ajuste: boolean;
}

interface FilaAjuste {
  ajuste_id: number;
  conteo_id: number;
  producto_id: number;
  codigo_sku: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
  encargado_inv: string;
  admin_nombre: string | null;
  fecha_propuesta: Date;
  cantidad_ajustar: number;
  motivo: string;
  observaciones: string | null;
  estado: EstadoAjuste;
  fecha_resolucion: Date | null;
  stock_logico_sistema: number;
  stock_fisico_contado: number;
  stock_actual: number;
}

function toIso(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : String(v);
}

export async function obtenerDatosAjustes(): Promise<{
  productos: ProductoParaConteo[];
  conteos: ConteoResumen[];
  ajustes: AjusteResumen[];
}> {
  const [prodRes, conteoRes, ajusteRes] = await Promise.all([
    db.query<{
      producto_id: number;
      codigo_sku: string;
      marca: string;
      modelo: string;
      talla: string;
      color: string;
      stock_disponible: number;
    }>(
      `SELECT producto_id, codigo_sku, marca, modelo, talla, color, stock_disponible
         FROM producto
        WHERE activo = TRUE
        ORDER BY marca, modelo, LENGTH(talla), talla`,
    ),
    db.query<FilaConteo>(
      `SELECT rc.conteo_id,
              rc.producto_id,
              p.codigo_sku,
              p.marca,
              p.modelo,
              p.talla,
              p.color,
              p.stock_disponible AS stock_actual,
              u.nombre_completo AS encargado_inv,
              rc.fecha_conteo,
              rc.stock_logico_sistema,
              rc.stock_fisico_contado,
              rc.discrepancia,
              EXISTS(SELECT 1 FROM ajuste_inventario a WHERE a.conteo_id = rc.conteo_id) AS tiene_ajuste
         FROM registro_conteo rc
         JOIN producto p ON p.producto_id = rc.producto_id
         JOIN usuario u ON u.usuario_id = rc.encargado_inv_id
        ORDER BY rc.fecha_conteo DESC, rc.conteo_id DESC`,
    ),
    db.query<FilaAjuste>(
      `SELECT a.ajuste_id,
              a.conteo_id,
              rc.producto_id,
              p.codigo_sku,
              p.marca,
              p.modelo,
              p.talla,
              p.color,
              u_enc.nombre_completo AS encargado_inv,
              u_adm.nombre_completo AS admin_nombre,
              a.fecha_propuesta,
              a.cantidad_ajustar,
              a.motivo,
              a.observaciones,
              a.estado,
              a.fecha_resolucion,
              rc.stock_logico_sistema,
              rc.stock_fisico_contado,
              p.stock_disponible AS stock_actual
         FROM ajuste_inventario a
         JOIN registro_conteo rc ON rc.conteo_id = a.conteo_id
         JOIN producto p ON p.producto_id = rc.producto_id
         JOIN usuario u_enc ON u_enc.usuario_id = a.encargado_inv_id
         LEFT JOIN usuario u_adm ON u_adm.usuario_id = a.resuelto_por_admin_id
        ORDER BY (a.estado = 'PENDIENTE') DESC, a.fecha_propuesta DESC, a.ajuste_id DESC`,
    ),
  ]);

  return {
    productos: prodRes.rows.map((p) => ({
      idProducto: p.producto_id,
      codigoSKU: p.codigo_sku,
      marca: p.marca,
      modelo: p.modelo,
      talla: p.talla,
      color: p.color,
      stockDisponible: p.stock_disponible,
    })),
    conteos: conteoRes.rows.map((c) => ({
      idConteo: c.conteo_id,
      idProducto: c.producto_id,
      codigoSKU: c.codigo_sku,
      marca: c.marca,
      modelo: c.modelo,
      talla: c.talla,
      color: c.color,
      stockActualSistema: c.stock_actual,
      encargadoInventario: c.encargado_inv,
      fechaConteo: toIso(c.fecha_conteo),
      stockLogicoSistema: c.stock_logico_sistema,
      stockFisicoContado: c.stock_fisico_contado,
      discrepancia: c.discrepancia,
      tieneAjuste: c.tiene_ajuste,
    })),
    ajustes: ajusteRes.rows.map((a) => ({
      idAjuste: a.ajuste_id,
      idConteo: a.conteo_id,
      idProducto: a.producto_id,
      codigoSKU: a.codigo_sku,
      marca: a.marca,
      modelo: a.modelo,
      talla: a.talla,
      color: a.color,
      encargadoInventario: a.encargado_inv,
      resueltoPorAdmin: a.admin_nombre,
      fechaPropuesta: toIso(a.fecha_propuesta),
      cantidadAjustar: a.cantidad_ajustar,
      motivo: a.motivo,
      observaciones: a.observaciones,
      estado: a.estado,
      fechaResolucion: a.fecha_resolucion ? toIso(a.fecha_resolucion) : null,
      stockLogicoConteo: a.stock_logico_sistema,
      stockFisicoContado: a.stock_fisico_contado,
      stockActualSistema: a.stock_actual,
    })),
  };
}

export interface ResultadoOperacionAjuste {
  ok: boolean;
  message: string;
}

export async function registrarConteoFisico(entrada: {
  idProducto: number;
  idEncargadoInv: number;
  stockFisicoContado: number;
}): Promise<ResultadoOperacionAjuste> {
  if (!Number.isInteger(entrada.stockFisicoContado) || entrada.stockFisicoContado < 0) {
    return { ok: false, message: 'El conteo físico debe ser un número entero >= 0.' };
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const encRes = await client.query<{ usuario_id: number }>(
      `SELECT usuario_id FROM encargado_inventario WHERE usuario_id = $1`,
      [entrada.idEncargadoInv],
    );
    if (encRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo un Encargado de Inventario puede registrar conteos.' };
    }

    const prodRes = await client.query<{ stock_disponible: number }>(
      `SELECT stock_disponible FROM producto WHERE producto_id = $1 FOR UPDATE`,
      [entrada.idProducto],
    );
    const prod = prodRes.rows[0];
    if (!prod) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Producto no encontrado.' };
    }

    const stockLogico = prod.stock_disponible;
    const discrepancia = entrada.stockFisicoContado - stockLogico;

    await client.query(
      `INSERT INTO registro_conteo (
         producto_id, encargado_inv_id, fecha_conteo,
         stock_logico_sistema, stock_fisico_contado, discrepancia
       ) VALUES ($1, $2, NOW(), $3, $4, $5)`,
      [entrada.idProducto, entrada.idEncargadoInv, stockLogico, entrada.stockFisicoContado, discrepancia],
    );

    await client.query('COMMIT');
    return {
      ok: true,
      message:
        discrepancia === 0
          ? 'Conteo registrado correctamente (cuadre exacto).'
          : `Conteo registrado con discrepancia de ${discrepancia > 0 ? `+${discrepancia}` : discrepancia} par(es).`,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    return { ok: false, message: `No se pudo registrar el conteo: ${msg}` };
  } finally {
    client.release();
  }
}

export async function proponerAjusteInventario(entrada: {
  idConteo: number;
  idEncargadoInv: number;
  cantidadAjustar: number;
  motivo: string;
  observaciones: string;
}): Promise<ResultadoOperacionAjuste> {
  const motivo = entrada.motivo.trim();
  const observaciones = entrada.observaciones.trim();

  if (!Number.isInteger(entrada.cantidadAjustar) || entrada.cantidadAjustar === 0) {
    return { ok: false, message: 'La cantidad a ajustar debe ser un entero distinto de 0.' };
  }
  if (!motivo) {
    return { ok: false, message: 'Selecciona o ingresa el motivo del ajuste.' };
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const encRes = await client.query<{ usuario_id: number }>(
      `SELECT usuario_id FROM encargado_inventario WHERE usuario_id = $1`,
      [entrada.idEncargadoInv],
    );
    if (encRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo un Encargado de Inventario puede proponer ajustes.' };
    }

    const conteoRes = await client.query<{
      conteo_id: number;
      producto_id: number;
      stock_fisico_contado: number;
      stock_disponible: number;
    }>(
      `SELECT rc.conteo_id, rc.producto_id, rc.stock_fisico_contado, p.stock_disponible
         FROM registro_conteo rc
         JOIN producto p ON p.producto_id = rc.producto_id
        WHERE rc.conteo_id = $1
        FOR UPDATE`,
      [entrada.idConteo],
    );
    const conteo = conteoRes.rows[0];
    if (!conteo) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'El conteo seleccionado no existe.' };
    }
    const cantidadAjustar = conteo.stock_fisico_contado - conteo.stock_disponible;
    if (cantidadAjustar === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'El stock actual ya coincide con el conteo. Registra un nuevo conteo si detectas otra diferencia.' };
    }
    if (conteo.stock_disponible + cantidadAjustar < 0) {
      await client.query('ROLLBACK');
      return {
        ok: false,
        message: `El ajuste dejaría el stock en negativo (stock actual: ${conteo.stock_disponible}).`,
      };
    }

    const existeRes = await client.query<{ ajuste_id: number }>(
      `SELECT ajuste_id FROM ajuste_inventario WHERE conteo_id = $1`,
      [entrada.idConteo],
    );
    if (existeRes.rows.length > 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Este conteo ya generó una propuesta de ajuste.' };
    }

    await client.query(
      `INSERT INTO ajuste_inventario (
         conteo_id, encargado_inv_id, resuelto_por_admin_id,
         fecha_propuesta, cantidad_ajustar, motivo, observaciones, estado, fecha_resolucion
       ) VALUES ($1, $2, NULL, NOW(), $3, $4, $5, 'PENDIENTE', NULL)`,
      [
        entrada.idConteo,
        entrada.idEncargadoInv,
        cantidadAjustar,
        motivo,
        observaciones || null,
      ],
    );

    await client.query('COMMIT');
    return {
      ok: true,
      message: 'Ajuste registrado en estado PENDIENTE y enviado a revisión del Administrador.',
    };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    return { ok: false, message: `No se pudo registrar el ajuste: ${msg}` };
  } finally {
    client.release();
  }
}

export async function anularPropuestaAjuste(entrada: {
  idAjuste: number;
  idEncargadoInv: number;
  observaciones?: string;
}): Promise<ResultadoOperacionAjuste> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const encRes = await client.query<{ usuario_id: number }>(
      `SELECT usuario_id FROM encargado_inventario WHERE usuario_id = $1`,
      [entrada.idEncargadoInv],
    );
    if (encRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo un Encargado de Inventario puede anular propuestas.' };
    }

    const ajuRes = await client.query<{ estado: EstadoAjuste; encargado_inv_id: number }>(
      `SELECT estado, encargado_inv_id FROM ajuste_inventario WHERE ajuste_id = $1 FOR UPDATE`,
      [entrada.idAjuste],
    );
    const aju = ajuRes.rows[0];
    if (!aju) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'El ajuste que intentas anular no existe.' };
    }
    if (aju.encargado_inv_id !== entrada.idEncargadoInv) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo quien propuso el ajuste puede anularlo.' };
    }
    if (aju.estado !== 'PENDIENTE') {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo se pueden anular ajustes en estado PENDIENTE.' };
    }

    const obs = entrada.observaciones?.trim();
    await client.query(
      `UPDATE ajuste_inventario
          SET estado = 'ANULADO',
              fecha_resolucion = NOW(),
              observaciones = COALESCE($1, observaciones)
        WHERE ajuste_id = $2`,
      [obs || null, entrada.idAjuste],
    );

    await client.query('COMMIT');
    return { ok: true, message: 'Propuesta de ajuste anulada correctamente.' };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    return { ok: false, message: `No se pudo anular el ajuste: ${msg}` };
  } finally {
    client.release();
  }
}

export async function resolverAjusteAdministrador(entrada: {
  idAjuste: number;
  idAdmin: number;
  decision: 'APROBADO' | 'RECHAZADO';
}): Promise<ResultadoOperacionAjuste> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const admRes = await client.query<{ usuario_id: number }>(
      `SELECT usuario_id FROM administrador WHERE usuario_id = $1`,
      [entrada.idAdmin],
    );
    if (admRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Solo un Administrador puede aprobar o rechazar ajustes.' };
    }

    const ajuRes = await client.query<{
      ajuste_id: number;
      estado: EstadoAjuste;
      cantidad_ajustar: number;
      producto_id: number;
    }>(
      `SELECT a.ajuste_id, a.estado, a.cantidad_ajustar, rc.producto_id
         FROM ajuste_inventario a
         JOIN registro_conteo rc ON rc.conteo_id = a.conteo_id
        WHERE a.ajuste_id = $1
        FOR UPDATE`,
      [entrada.idAjuste],
    );
    const aju = ajuRes.rows[0];
    if (!aju) {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Ajuste no encontrado.' };
    }
    if (aju.estado !== 'PENDIENTE') {
      await client.query('ROLLBACK');
      return { ok: false, message: 'Este ajuste ya fue resuelto anteriormente.' };
    }

    if (entrada.decision === 'APROBADO') {
      const prodRes = await client.query<{ stock_disponible: number; codigo_sku: string }>(
        `SELECT stock_disponible, codigo_sku FROM producto WHERE producto_id = $1 FOR UPDATE`,
        [aju.producto_id],
      );
      const prod = prodRes.rows[0];
      if (!prod) {
        throw new Error('Producto no encontrado.');
      }
      const stockAnterior = prod.stock_disponible;
      const stockResultante = stockAnterior + aju.cantidad_ajustar;

      if (stockResultante < 0) {
        await client.query('ROLLBACK');
        return {
          ok: false,
          message: `No se puede aprobar: ${prod.codigo_sku} tiene ${stockAnterior} en stock y el ajuste resta ${Math.abs(aju.cantidad_ajustar)}.`,
        };
      }

      await client.query(
        `UPDATE producto SET stock_disponible = $1 WHERE producto_id = $2`,
        [stockResultante, aju.producto_id],
      );

      const tipoMovimiento =
        aju.cantidad_ajustar > 0 ? 'AJUSTE_POSITIVO' : 'AJUSTE_NEGATIVO';
      const docRef = `AJU-${String(aju.ajuste_id).padStart(3, '0')}`;

      await client.query(
        `INSERT INTO registro_inventario (
           producto_id, fecha_hora, tipo_movimiento, cantidad,
           stock_anterior, stock_resultante, documento_referencia
         ) VALUES ($1, NOW(), $2, $3, $4, $5, $6)`,
        [
          aju.producto_id,
          tipoMovimiento,
          Math.abs(aju.cantidad_ajustar),
          stockAnterior,
          stockResultante,
          docRef,
        ],
      );
    }

    await client.query(
      `UPDATE ajuste_inventario
          SET estado = $1,
              resuelto_por_admin_id = $2,
              fecha_resolucion = NOW()
        WHERE ajuste_id = $3`,
      [entrada.decision, entrada.idAdmin, entrada.idAjuste],
    );

    await client.query('COMMIT');
    return {
      ok: true,
      message:
        entrada.decision === 'APROBADO'
          ? 'Ajuste aprobado. Stock y Kardex actualizados correctamente.'
          : 'Ajuste rechazado. No se modificó el stock.',
    };
  } catch (error) {
    await client.query('ROLLBACK');
    const msg = error instanceof Error ? error.message : 'Error inesperado';
    return { ok: false, message: `No se pudo resolver el ajuste: ${msg}` };
  } finally {
    client.release();
  }
}
