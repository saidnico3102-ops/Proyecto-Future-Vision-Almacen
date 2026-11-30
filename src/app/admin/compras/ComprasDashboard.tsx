'use client';

import { useState, useMemo } from 'react';
import {
  ShoppingCart,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  Search,
  FileText,
} from 'lucide-react';
import type { Rol } from '@/types/auth';
import type { EstadoOrden } from '@/types/almacen';
import type {
  ProveedorCompra,
  ProductoCatalogoCompra,
  PrecioProveedor,
  OrdenCompraResumen,
} from '@/lib/compras';
import { crearOrdenCompraAction } from './actions';
import { ToastContainer, useToast } from '@/components/admin/Toast';

interface LineaBorrador {
  producto: ProductoCatalogoCompra;
  cantidadSolicitada: number;
  precioUnitario: number;
}

function formatMoney(v: number): string {
  return `S/ ${v.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function EstadoOrdenBadge({ estado }: { estado: EstadoOrden }) {
  if (estado === 'ATENDIDA') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700">
        Atendida
      </span>
    );
  }
  if (estado === 'PARCIAL') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">
        Parcial
      </span>
    );
  }
  if (estado === 'CERRADA') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-700">
        Cerrada
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700">
      Pendiente
    </span>
  );
}

export default function ComprasDashboard({
  rol,
  proveedores,
  productos,
  preciosProveedor,
  ordenes,
}: {
  rol: Rol;
  proveedores: ProveedorCompra[];
  productos: ProductoCatalogoCompra[];
  preciosProveedor: PrecioProveedor[];
  ordenes: OrdenCompraResumen[];
}) {
  const esEncargadoInventario = rol === 'ENCARGADO_INVENTARIO';

  const [idProveedor, setIdProveedor] = useState<string>('');
  const [busquedaProducto, setBusquedaProducto] = useState('');
  const [mostrarResultadosProducto, setMostrarResultadosProducto] = useState(false);
  const [idProductoSel, setIdProductoSel] = useState<string>('');
  const [cantidadStr, setCantidadStr] = useState('10');
  const [lineas, setLineas] = useState<LineaBorrador[]>([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [ordenSeleccionadaId, setOrdenSeleccionadaId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const { toasts, addToast, removeToast } = useToast();

  const proveedorSeleccionado = useMemo(
    () => proveedores.find((p) => String(p.idProveedor) === idProveedor) ?? null,
    [proveedores, idProveedor],
  );

  const proveedorInhabilitado =
    proveedorSeleccionado !== null && proveedorSeleccionado.estado !== 'ACTIVO';

  const productosFiltrados = useMemo(() => {
    const q = busquedaProducto.trim().toLowerCase();
    return productos.filter(
      (p) =>
        !q ||
        p.codigoSKU.toLowerCase().includes(q) ||
        p.marca.toLowerCase().includes(q) ||
        p.modelo.toLowerCase().includes(q) ||
        p.talla.toLowerCase().includes(q) ||
        p.color.toLowerCase().includes(q),
    );
  }, [productos, busquedaProducto]);

  const productoSeleccionado = useMemo(
    () => productos.find((p) => String(p.idProducto) === idProductoSel) ?? null,
    [productos, idProductoSel],
  );

  const tarifaSeleccionada = useMemo(
    () => preciosProveedor.find((tarifa) =>
      tarifa.idProveedor === Number(idProveedor) && tarifa.idProducto === Number(idProductoSel),
    ) ?? null,
    [preciosProveedor, idProveedor, idProductoSel],
  );

  const ordenSeleccionada = useMemo(
    () => ordenes.find((orden) => orden.idOrdenCompra === ordenSeleccionadaId) ?? null,
    [ordenes, ordenSeleccionadaId],
  );

  const montoTotal = useMemo(
    () =>
      lineas.reduce(
        (sum, l) => sum + Number((l.cantidadSolicitada * l.precioUnitario).toFixed(2)),
        0,
      ),
    [lineas],
  );

  const handleAgregarLinea = () => {
    if (!proveedorSeleccionado) {
      addToast('error', 'Selecciona proveedor', 'Elige un proveedor antes de agregar productos.');
      return;
    }
    if (proveedorInhabilitado) {
      addToast('error', 'Proveedor inhabilitado', 'El proveedor seleccionado está inhabilitado.');
      return;
    }
    if (!productoSeleccionado) {
      addToast('error', 'Producto no encontrado', 'Selecciona un producto del catálogo.');
      return;
    }

    const cantidad = Number(cantidadStr);

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      addToast('error', 'Cantidad inválida', 'La cantidad solicitada debe ser un entero mayor a 0.');
      return;
    }
    if (!tarifaSeleccionada) {
      addToast('error', 'Tarifa no registrada', 'Registra primero la tarifa vigente declarada por el proveedor.');
      return;
    }
    if (lineas.some((l) => l.producto.idProducto === productoSeleccionado.idProducto)) {
      addToast('warning', 'Producto ya agregado', 'Ese SKU ya está en el resumen de la orden.');
      return;
    }

    setLineas((prev) => [
      ...prev,
      {
        producto: productoSeleccionado,
        cantidadSolicitada: cantidad,
        precioUnitario: tarifaSeleccionada.precioUnitario,
      },
    ]);
    setIdProductoSel('');
    setBusquedaProducto('');
  };

  const handleQuitarLinea = (idProducto: number) => {
    setLineas((prev) => prev.filter((l) => l.producto.idProducto !== idProducto));
  };

  const handleEmitir = async () => {
    if (!proveedorSeleccionado || proveedorInhabilitado || lineas.length === 0) return;
    setIsSaving(true);
    try {
      const res = await crearOrdenCompraAction({
        idProveedor: proveedorSeleccionado.idProveedor,
        items: lineas.map((l) => ({
          idProducto: l.producto.idProducto,
          cantidadSolicitada: l.cantidadSolicitada,
          precioUnitario: l.precioUnitario,
        })),
      });

      if (!res.ok) {
        addToast('error', 'No se pudo generar', res.message);
        setShowConfirmModal(false);
        return;
      }

      addToast('success', 'Orden generada', res.message);
      setShowConfirmModal(false);
      setLineas([]);
      setIdProveedor('');
      setIdProductoSel('');
      setBusquedaProducto('');
      setMostrarResultadosProducto(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modulo-interactivo flex-1 flex flex-col">
      {/* Header */}
      <div className="px-8 pt-8 pb-6 border-b border-slate-200 bg-white">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Órdenes de Compra</h1>
      </div>

      <div className="flex-1 p-8 grid grid-cols-2 gap-8 overflow-auto">
        {/* Left: Existing Orders */}
        <div className="flex flex-col">
          <h2 className="text-base font-bold text-slate-900 mb-4">
            Órdenes Emitidas ({ordenes.length})
          </h2>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex-1 overflow-y-auto divide-y divide-slate-100">
            {ordenes.length === 0 ? (
              <div className="py-16 text-center">
                <ShoppingCart className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                <p className="text-slate-500 font-semibold">Sin órdenes registradas</p>
              </div>
            ) : (
              ordenes.map((oc) => (
                <button
                  key={oc.idOrdenCompra}
                  type="button"
                  onClick={() => setOrdenSeleccionadaId(oc.idOrdenCompra)}
                  className="w-full p-5 text-left transition-colors hover:bg-slate-50"
                  aria-label={`Ver detalle de la orden ${oc.numeroOrden}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-slate-900">
                        {oc.numeroOrden}
                      </p>
                      <p className="text-sm font-semibold text-slate-900 mt-0.5">
                        {oc.razonSocialProveedor}
                      </p>
                      <p className="text-xs text-slate-400">
                        RUC {oc.rucProveedor} · {formatFecha(oc.fechaEmision)} ·{' '}
                        {oc.encargadoInventario}
                      </p>
                    </div>
                    <div className="text-right">
                      <EstadoOrdenBadge estado={oc.estado} />
                      {oc.estado === 'PARCIAL' && (
                        <p className="text-[10px] font-semibold text-blue-700 mt-1">
                          Recepción pendiente de completar
                        </p>
                      )}
                      <p className="text-sm font-black text-slate-900 mt-1">
                        {formatMoney(oc.montoTotal)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {oc.items.map((it) => (
                      <span
                        key={it.idDetalleOC}
                        className="text-[11px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded"
                      >
                        {it.codigoSKU} ×{it.cantidadSolicitada}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 flex items-center gap-1 text-xs font-semibold text-blue-700"><FileText className="h-3.5 w-3.5" /> Ver detalle de recepción y saldo pendiente</p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right: Generate Purchase Order (CU05) */}
        <div className="flex flex-col">
          <h2 className="text-base font-bold text-slate-900 mb-4">Generar Orden de Compra</h2>
          {!esEncargadoInventario ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
              <CheckCircle2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-700">Solo lectura</p>
              <p className="text-xs text-slate-400 mt-1">
                Solo el Encargado de Inventario puede generar nuevas órdenes de compra.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
              {/* Proveedor */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Proveedor *
                </label>
                <select
                  value={idProveedor}
                  onChange={(e) => { setIdProveedor(e.target.value); setIdProductoSel(''); setBusquedaProducto(''); setMostrarResultadosProducto(false); }}
                  disabled={lineas.length > 0}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 bg-white disabled:bg-slate-50"
                >
                  <option value="">Selecciona un proveedor...</option>
                  {proveedores.map((p) => (
                    <option key={p.idProveedor} value={p.idProveedor}>
                      {p.razonSocial} (RUC {p.ruc}) — {p.estado}
                    </option>
                  ))}
                </select>
                {lineas.length > 0 && <p className="mt-1 text-[10px] text-slate-500">Quita los productos de la orden para cambiar de proveedor y evitar mezclar cotizaciones.</p>}
                {proveedorInhabilitado && (
                  <div className="mt-2 flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Proveedor inhabilitado. Selecciona un proveedor con estado ACTIVO.
                  </div>
                )}
              </div>

              {/* Buscar y seleccionar producto */}
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <label className="block text-xs font-semibold text-slate-600">
                  Buscar y agregar producto (priorizando stock bajo)
                </label>
                <div
                  className="relative"
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setMostrarResultadosProducto(false);
                    }
                  }}
                >
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={busquedaProducto}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={mostrarResultadosProducto && busquedaProducto.trim().length > 0}
                    aria-controls="productos-orden-compra-lista"
                    onFocus={() => setMostrarResultadosProducto(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setMostrarResultadosProducto(false);
                    }}
                    onChange={(e) => {
                      setBusquedaProducto(e.target.value);
                      setIdProductoSel('');
                      setMostrarResultadosProducto(true);
                    }}
                    placeholder="Buscar por SKU, marca, modelo, talla o color..."
                    disabled={!proveedorSeleccionado || proveedorInhabilitado}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
                  />
                  {mostrarResultadosProducto && busquedaProducto.trim() && proveedorSeleccionado && !proveedorInhabilitado && (
                    <div id="productos-orden-compra-lista" role="listbox" aria-label="Productos coincidentes" className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                      {productosFiltrados.length > 0 ? productosFiltrados.slice(0, 8).map((p) => {
                        const bajo = p.stockDisponible < p.stockMinimo;
                        return (
                          <button
                            key={p.idProducto}
                            type="button"
                            role="option"
                            aria-selected={String(p.idProducto) === idProductoSel}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setIdProductoSel(String(p.idProducto));
                              setBusquedaProducto(p.codigoSKU);
                              setMostrarResultadosProducto(false);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
                          >
                            <span>
                              <span className="block text-sm font-semibold text-slate-800">{p.codigoSKU} · {p.marca} {p.modelo}</span>
                              <span className="block text-xs text-slate-500">Talla {p.talla} · {p.color} · Stock {p.stockDisponible} / mínimo {p.stockMinimo}</span>
                            </span>
                            <span className={`ml-3 shrink-0 text-[10px] font-semibold ${bajo ? 'text-amber-700' : 'text-slate-400'}`}>{bajo ? 'Stock bajo' : 'En stock'}</span>
                          </button>
                        );
                      }) : (
                        <p className="px-3 py-3 text-sm text-slate-500">No se encontraron productos con esa búsqueda.</p>
                      )}
                      {productosFiltrados.length > 8 && <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-400">Hay {productosFiltrados.length} coincidencias. Escribe más para precisar la búsqueda.</p>}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Cantidad *
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={cantidadStr}
                      onChange={(e) => setCantidadStr(e.target.value)}
                      disabled={!productoSeleccionado}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Tarifa fija del proveedor</label>
                    <div className={`flex min-h-10 items-center rounded-xl border px-3 py-2 text-sm font-bold ${tarifaSeleccionada ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
                      {!productoSeleccionado ? 'Selecciona producto' : tarifaSeleccionada ? formatMoney(tarifaSeleccionada.precioUnitario) : 'Sin tarifa registrada'}
                    </div>
                    {tarifaSeleccionada && <p className="mt-1 text-[10px] leading-relaxed text-slate-500">Precio fijado por el proveedor; se guardará como histórico en la orden.</p>}
                    {productoSeleccionado && !tarifaSeleccionada && <p className="mt-1 text-[10px] leading-relaxed text-amber-700">Este proveedor no tiene una tarifa fija registrada para el producto. No se puede agregar a la orden.</p>}
                  </div>
                  <button
                    type="button"
                    onClick={handleAgregarLinea}
                    disabled={!productoSeleccionado || !tarifaSeleccionada || proveedorInhabilitado}
                    className="flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-100 text-slate-800 text-sm font-semibold rounded-xl hover:bg-slate-200 disabled:opacity-40 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Agregar
                  </button>
                </div>
              </div>

              {/* Resumen del detalle */}
              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-slate-600 uppercase">
                    Detalle de la Orden ({lineas.length})
                  </p>
                  <p className="text-sm font-black text-slate-900">
                    Total: {formatMoney(montoTotal)}
                  </p>
                </div>
                {lineas.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl">
                    Agrega productos para armar la orden de compra.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                    {lineas.map((l) => (
                      <div
                        key={l.producto.idProducto}
                        className="flex items-center justify-between px-3 py-2.5 text-xs bg-white"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {l.producto.marca} {l.producto.modelo} (Talla {l.producto.talla})
                          </p>
                          <p className="font-mono text-slate-400">
                            {l.producto.codigoSKU} · {l.cantidadSolicitada} ×{' '}
                            {formatMoney(l.precioUnitario)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900">
                            {formatMoney(l.cantidadSolicitada * l.precioUnitario)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuitarLinea(l.producto.idProducto)}
                            className="text-slate-400 hover:text-red-500"
                            aria-label="Quitar ítem"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                disabled={!proveedorSeleccionado || proveedorInhabilitado || lineas.length === 0}
                className="w-full flex items-center justify-center gap-2 py-3 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 disabled:opacity-40 transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                Generar Orden de Compra
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal (DA_CU05) */}
      {showConfirmModal && proveedorSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isSaving && setShowConfirmModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-slate-900">Confirmar Emisión</h3>
              <button
                onClick={() => setShowConfirmModal(false)}
                disabled={isSaving}
                className="p-1.5 hover:bg-slate-100 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-slate-600 mb-5">
              <p>
                Proveedor:{' '}
                <strong className="text-slate-900">{proveedorSeleccionado.razonSocial}</strong>
              </p>
              <p>
                Ítems: <strong className="text-slate-900">{lineas.length}</strong>
              </p>
              <p>
                Monto Total: <strong className="text-slate-900">{formatMoney(montoTotal)}</strong>
              </p>
              <p className="text-xs text-slate-400">Estado inicial: PENDIENTE</p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleEmitir}
                disabled={isSaving}
                className="px-5 py-2 text-sm font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-700 disabled:opacity-50"
              >
                {isSaving ? 'Emitiendo...' : 'Confirmar Emisión'}
              </button>
            </div>
          </div>
        </div>
      )}

      {ordenSeleccionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Cerrar detalle de orden" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setOrdenSeleccionadaId(null)} />
          <div role="dialog" aria-modal="true" aria-labelledby="titulo-detalle-orden" className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Detalle de orden de compra</p>
                <h2 id="titulo-detalle-orden" className="mt-1 text-xl font-black text-slate-900">{ordenSeleccionada.numeroOrden}</h2>
                <p className="mt-1 text-sm text-slate-500">{ordenSeleccionada.razonSocialProveedor} · RUC {ordenSeleccionada.rucProveedor}</p>
              </div>
              <div className="flex items-center gap-3">
                <EstadoOrdenBadge estado={ordenSeleccionada.estado} />
                <button type="button" onClick={() => setOrdenSeleccionadaId(null)} aria-label="Cerrar" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-b border-slate-100 bg-slate-50 p-5 sm:grid-cols-4">
              <div><p className="text-[10px] font-semibold uppercase text-slate-400">Fecha de emisión</p><p className="mt-1 text-sm font-semibold text-slate-800">{formatFecha(ordenSeleccionada.fechaEmision)}</p></div>
              <div><p className="text-[10px] font-semibold uppercase text-slate-400">Encargado</p><p className="mt-1 text-sm font-semibold text-slate-800">{ordenSeleccionada.encargadoInventario}</p></div>
              <div><p className="text-[10px] font-semibold uppercase text-slate-400">Productos</p><p className="mt-1 text-sm font-semibold text-slate-800">{ordenSeleccionada.items.length} SKU</p></div>
              <div><p className="text-[10px] font-semibold uppercase text-slate-400">Monto de orden</p><p className="mt-1 text-sm font-black text-slate-900">{formatMoney(ordenSeleccionada.montoTotal)}</p></div>
            </div>
            {ordenSeleccionada.estado === 'PARCIAL' && <div className="border-b border-blue-100 bg-blue-50 px-5 py-3 text-sm font-semibold text-blue-800">Esta orden tiene cantidades aún pendientes de recibir. El estado no se cierra hasta completar la recepción.</div>}
            <div className="flex-1 overflow-auto p-5">
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[850px] text-left text-xs">
                  <thead className="bg-slate-100 text-[10px] uppercase text-slate-500"><tr>
                    <th className="px-3 py-3">Producto / SKU</th><th className="px-3 py-3 text-right">Solicitado</th><th className="px-3 py-3 text-right">Recibido conforme</th><th className="px-3 py-3 text-right">Dañado</th><th className="px-3 py-3 text-right">Faltante reportado</th><th className="px-3 py-3 text-right">Pendiente</th><th className="px-3 py-3 text-right">Precio unitario</th><th className="px-3 py-3 text-right">Subtotal</th>
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">{ordenSeleccionada.items.map((item) => {
                    const recibidaConforme = Math.max(item.cantidadRecibida - item.cantidadDanada, 0);
                    const pendiente = Math.max(item.cantidadSolicitada - recibidaConforme, 0);
                    return <tr key={item.idDetalleOC}>
                      <td className="px-3 py-3"><p className="font-semibold text-slate-800">{item.marca} {item.modelo} · Talla {item.talla}</p><p className="mt-0.5 font-mono text-slate-500">{item.codigoSKU}</p></td>
                      <td className="px-3 py-3 text-right font-semibold">{item.cantidadSolicitada}</td><td className="px-3 py-3 text-right text-emerald-700">{recibidaConforme}</td><td className="px-3 py-3 text-right text-red-600">{item.cantidadDanada}</td><td className="px-3 py-3 text-right">{item.cantidadFaltante}</td><td className={`px-3 py-3 text-right font-bold ${pendiente ? 'text-amber-700' : 'text-emerald-700'}`}>{pendiente}</td><td className="px-3 py-3 text-right">{formatMoney(item.precioUnitario)}</td><td className="px-3 py-3 text-right font-semibold">{formatMoney(item.subtotal)}</td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
            </div>
            <div className="flex justify-end border-t border-slate-100 p-4"><button type="button" onClick={() => setOrdenSeleccionadaId(null)} className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">Cerrar detalle</button></div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}
