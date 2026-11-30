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
} from 'lucide-react';
import type { Rol } from '@/types/auth';
import type {
  ProveedorCompra,
  ProductoCatalogoCompra,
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

function EstadoOrdenBadge({ estado }: { estado: 'PENDIENTE' | 'PARCIAL' | 'ATENDIDA' }) {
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
  ordenes,
}: {
  rol: Rol;
  proveedores: ProveedorCompra[];
  productos: ProductoCatalogoCompra[];
  ordenes: OrdenCompraResumen[];
}) {
  const esEncargadoInventario = rol === 'ENCARGADO_INVENTARIO';

  const [idProveedor, setIdProveedor] = useState<string>('');
  const [busquedaProducto, setBusquedaProducto] = useState('');
  const [idProductoSel, setIdProductoSel] = useState<string>('');
  const [cantidadStr, setCantidadStr] = useState('10');
  const [precioStr, setPrecioStr] = useState('220');
  const [lineas, setLineas] = useState<LineaBorrador[]>([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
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
        p.modelo.toLowerCase().includes(q),
    );
  }, [productos, busquedaProducto]);

  const productoSeleccionado = useMemo(
    () => productos.find((p) => String(p.idProducto) === idProductoSel) ?? null,
    [productos, idProductoSel],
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
    const precio = Number(precioStr);

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      addToast('error', 'Cantidad inválida', 'La cantidad solicitada debe ser un entero mayor a 0.');
      return;
    }
    if (Number.isNaN(precio) || precio < 0) {
      addToast('error', 'Precio inválido', 'El precio unitario debe ser mayor o igual a 0.');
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
        precioUnitario: precio,
      },
    ]);
    setIdProductoSel('');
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
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col">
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
                <div key={oc.idOrdenCompra} className="p-5">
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
                </div>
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
                  onChange={(e) => setIdProveedor(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 bg-white"
                >
                  <option value="">Selecciona un proveedor...</option>
                  {proveedores.map((p) => (
                    <option key={p.idProveedor} value={p.idProveedor}>
                      {p.razonSocial} (RUC {p.ruc}) — {p.estado}
                    </option>
                  ))}
                </select>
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
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={busquedaProducto}
                    onChange={(e) => setBusquedaProducto(e.target.value)}
                    placeholder="Filtrar por SKU, marca o modelo..."
                    disabled={!proveedorSeleccionado || proveedorInhabilitado}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
                  />
                </div>
                <select
                  value={idProductoSel}
                  onChange={(e) => setIdProductoSel(e.target.value)}
                  disabled={!proveedorSeleccionado || proveedorInhabilitado}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 bg-white disabled:bg-slate-50"
                >
                  <option value="">Selecciona producto / talla...</option>
                  {productosFiltrados.map((p) => {
                    const bajo = p.stockDisponible < p.stockMinimo;
                    return (
                      <option key={p.idProducto} value={p.idProducto}>
                        {bajo ? '⚠ ' : ''}
                        {p.codigoSKU} — {p.marca} {p.modelo} (Talla {p.talla}) · Stock:{' '}
                        {p.stockDisponible}/{p.stockMinimo}
                      </option>
                    );
                  })}
                </select>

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
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Precio Unit. (S/) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={precioStr}
                      onChange={(e) => setPrecioStr(e.target.value)}
                      disabled={!productoSeleccionado}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAgregarLinea}
                    disabled={!productoSeleccionado || proveedorInhabilitado}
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

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}
