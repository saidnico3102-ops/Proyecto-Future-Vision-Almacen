export const FORMATO_NUMERO_FACTURA = /^F\d{3}-\d{6}$/;
export const FORMATO_NUMERO_GUIA = /^T\d{3}-\d{6}$/;
export const FORMATO_MONTO_FACTURA = /^\d{1,8}(?:\.\d{1,2})?$/;
export const MONTO_FACTURA_MAXIMO = 99_999_999.99;

export function normalizarNumeroDocumento(numero: string): string {
  return numero.trim().toUpperCase();
}

export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const fechaParseada = new Date(`${fecha}T00:00:00.000Z`);
  return Number.isFinite(fechaParseada.getTime()) && fechaParseada.toISOString().slice(0, 10) === fecha;
}

export function esFechaNoFutura(fecha: string): boolean {
  return esFechaValida(fecha) && fecha <= new Date().toISOString().slice(0, 10);
}

export function esMontoFacturaValido(monto: number): boolean {
  if (!Number.isFinite(monto) || monto < 0 || monto > MONTO_FACTURA_MAXIMO) return false;
  return Math.abs(monto * 100 - Math.round(monto * 100)) < 1e-7;
}

export function esTransportistaValido(transportista: string): boolean {
  const valor = transportista.trim();
  return (
    valor.length >= 2 &&
    valor.length <= 120 &&
    /\p{L}/u.test(valor) &&
    !/[\u0000-\u001F\u007F]/.test(valor)
  );
}
