import type { EstadoStock, ModeloStock, TallaStock } from '@/types/stock';


export function stockTotal(modelo: ModeloStock): number {
  return modelo.tallas.reduce((suma, t) => suma + t.stock, 0);
}

/** Estado de una talla (equivale a Producto.estaBajoStock() del diagrama de clases). */
export function estadoTalla(talla: TallaStock): EstadoStock {
  if (talla.stock === 0) return 'AGOTADO';
  return talla.stock < talla.stockMinimo ? 'STOCK_BAJO' : 'EN_STOCK';
}

/** Estado de un modelo: agotado si no queda nada, stock bajo si alguna talla está bajo su mínimo. */
export function estadoModelo(modelo: ModeloStock): EstadoStock {
  if (stockTotal(modelo) === 0) return 'AGOTADO';
  return modelo.tallas.some((t) => t.stock < t.stockMinimo) ? 'STOCK_BAJO' : 'EN_STOCK';
}

/** Cantidad de tallas (productos) por debajo de su stock mínimo. */
export function contarTallasBajas(modelos: ModeloStock[]): number {
  return modelos.flatMap((m) => m.tallas).filter((t) => t.stock < t.stockMinimo).length;
}