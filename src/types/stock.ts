export type EstadoStock = 'EN_STOCK' | 'STOCK_BAJO' | 'AGOTADO';

export interface TallaStock {
  productoId: number;
  sku: string;
  talla: string;
  stock: number;
  stockMinimo: number;
}

export interface ModeloStock {
  id: string;
  marca: string;
  modelo: string;
  color: string;
  categoria: string;
  tallas: TallaStock[];
}