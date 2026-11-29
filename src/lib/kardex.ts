import { db } from '@/lib/db';
import type { RegistroDeInventario, TipoMovimiento } from '@/types/almacen';
import { CircleCheckBig } from 'lucide-react';

export interface MovimientoKardex extends RegistroDeInventario {
  codigoSKU: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
}

interface FilaMovimientoKardex {
  movimiento_id: number;
  producto_id: number;
  fecha_hora: Date;
  tipo_movimiento: TipoMovimiento;
  cantidad: number;
  stock_anterior: number;
  stock_resultante: number;
  documento_referencia: string;
  codigo_sku: string;
  marca: string;
  modelo: string;
  talla: string;
  color: string;
}

/**
 * Consulta el historial completo de movimientos (equivale a RegistroDeInventario.consultarHistorial()).
 */
export async function obtenerHistorialMovimientos(): Promise<MovimientoKardex[]> {
  const { rows } = await db.query<FilaMovimientoKardex>(
    `SELECT r.movimiento_id,
            r.producto_id,
            r.fecha_hora,
            r.tipo_movimiento,
            r.cantidad,
            r.stock_anterior,
            r.stock_resultante,
            r.documento_referencia,
            p.codigo_sku,
            p.marca,
            p.modelo,
            p.talla,
            p.color
       FROM registro_inventario r
       JOIN producto p ON p.producto_id = r.producto_id
      ORDER BY r.fecha_hora DESC, r.movimiento_id DESC`,
  );

  return rows.map((fila) => ({
    idMovimiento: fila.movimiento_id,
    idProducto: fila.producto_id,
    fechaHora:
      fila.fecha_hora instanceof Date
        ? fila.fecha_hora.toISOString()
        : String(fila.fecha_hora),
    tipoMovimiento: fila.tipo_movimiento,
    cantidad: fila.cantidad,
    stockAnterior: fila.stock_anterior,
    stockResultante: fila.stock_resultante,
    documentoReferencia: fila.documento_referencia,
    codigoSKU: fila.codigo_sku,
    marca: fila.marca,
    modelo: fila.modelo,
    talla: fila.talla,
    color: fila.color,
  }));
}