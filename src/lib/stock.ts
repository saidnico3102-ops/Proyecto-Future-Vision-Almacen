import { db } from '@/lib/db';
import type { ModeloStock } from '@/types/stock';

interface FilaProducto {
  producto_id: number;
  codigo_sku: string;
  marca: string;
  modelo: string;
  color: string;
  talla: string;
  stock_disponible: number;
  stock_minimo: number;
  categoria: string;
}

export async function obtenerStock(): Promise<{
  modelos: ModeloStock[];
  movimientosHoy: number;
}> {
  const [productos, movimientos] = await Promise.all([
    db.query<FilaProducto>(
      `SELECT p.producto_id, p.codigo_sku, p.marca, p.modelo, p.color, p.talla,
              p.stock_disponible, p.stock_minimo, c.nombre AS categoria
         FROM producto p
         JOIN categoria c ON c.categoria_id = p.categoria_id
        WHERE p.activo = TRUE
        ORDER BY p.marca, p.modelo, p.color, LENGTH(p.talla), p.talla`,
    ),
    db.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
         FROM registro_inventario
        WHERE fecha_hora::date = CURRENT_DATE`,
    ),
  ]);

  const grupos = new Map<string, ModeloStock>();
  for (const fila of productos.rows) {
    const id = `${fila.marca}|${fila.modelo}|${fila.color}`;
    let modelo = grupos.get(id);
    if (!modelo) {
      modelo = {
        id,
        marca: fila.marca,
        modelo: fila.modelo,
        color: fila.color,
        categoria: fila.categoria,
        tallas: [],
      };
      grupos.set(id, modelo);
    }
    modelo.tallas.push({
      productoId: fila.producto_id,
      sku: fila.codigo_sku,
      talla: fila.talla,
      stock: fila.stock_disponible,
      stockMinimo: fila.stock_minimo,
    });
  }

  return {
    modelos: [...grupos.values()],
    movimientosHoy: movimientos.rows[0].total,
  };
}