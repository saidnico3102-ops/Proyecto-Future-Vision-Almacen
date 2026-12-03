'use client';

import { useMemo, useState } from 'react';
import {
  PackageCheck,
  ChevronRight,
  AlertCircle,
  Check,
  ClipboardList,
  CheckCircle2,
  Printer,
  Search, 
  X,
  FileText,
} from 'lucide-react';
import type {
  OrdenCompraRecepcion,
  InformeRecepcionResumen,
} from '@/lib/recepcion';
import type { EstadoOrden } from '@/types/almacen';
import {
  esFechaNoFutura,
  esTransportistaValido,
  FORMATO_MONTO_FACTURA,
  FORMATO_NUMERO_FACTURA,
  FORMATO_NUMERO_GUIA,
  normalizarNumeroDocumento,
} from '@/lib/validacion-recepcion';
import { cerrarOrdenParcialAction, registrarRecepcionAction } from './actions';
import { ToastContainer, useToast } from '@/components/admin/Toast';

interface ItemFormState {
  cantidadRecibida: number;
  cantidadDanada: number;
  cantidadFaltante: number;
  conforme: boolean;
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

function BadgeEstadoOrden({ estado }: { estado: EstadoOrden }) {
  if (estado === 'PARCIAL') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">
        Parcial
      </span>
    );
  }
  if (estado === 'ATENDIDA') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700">
        Atendida
      </span>
    );
  }
  if (estado === 'CERRADA') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-700">
        Cerrada
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700">
      Pendiente
    </span>
  );
}

export default function RecepcionDashboard({
  ordenesPorRecibir,
  informesRegistrados,
}: {
  ordenesPorRecibir: OrdenCompraRecepcion[];
  informesRegistrados: InformeRecepcionResumen[];
}) {
  const [selectedOC, setSelectedOC] = useState<OrdenCompraRecepcion | null>(null);
  const [selectedInforme, setSelectedInforme] = useState<InformeRecepcionResumen | null>(null);
  const [panelLateral, setPanelLateral] = useState<'ordenes' | 'informes'>('ordenes');
  const [busquedaOrden, setBusquedaOrden] = useState('');
  const [filtroEstadoOrden, setFiltroEstadoOrden] = useState<'PENDIENTE' | 'PARCIAL' | ''>('');

  const hoy = new Date().toISOString().split('T')[0];
  const [numeroFactura, setNumeroFactura] = useState('');
  const [fechaEmisionFactura, setFechaEmisionFactura] = useState(hoy);
  const [montoTotalFactura, setMontoTotalFactura] = useState('');

  const [numeroGuia, setNumeroGuia] = useState('');
  const [fechaTrasladoGuia, setFechaTrasladoGuia] = useState(hoy);
  const [transportistaGuia, setTransportistaGuia] = useState('');

  const [observaciones, setObservaciones] = useState('');
  const [itemStates, setItemStates] = useState<Record<number, ItemFormState>>({});
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showCloseOrderModal, setShowCloseOrderModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isClosingOrder, setIsClosingOrder] = useState(false);

  const { toasts, addToast, removeToast } = useToast();

  const ordenesFiltradas = useMemo(() => {
    const q = busquedaOrden.trim().toLocaleLowerCase('es-PE');
    return ordenesPorRecibir.filter((orden) => {
      if (filtroEstadoOrden && orden.estado !== filtroEstadoOrden) return false;
      if (!q) return true;
      return (
        orden.numeroOrden.toLocaleLowerCase('es-PE').includes(q) ||
        orden.razonSocialProveedor.toLocaleLowerCase('es-PE').includes(q) ||
        orden.rucProveedor.includes(q) ||
        orden.encargadoInventario.toLocaleLowerCase('es-PE').includes(q) ||
        orden.items.some((item) =>
          [item.codigoSKU, item.marca, item.modelo, item.talla].some((valor) =>
            valor.toLocaleLowerCase('es-PE').includes(q),
          ),
        )
      );
    });
  }, [ordenesPorRecibir, busquedaOrden, filtroEstadoOrden]);

  const handleSelectOC = (oc: OrdenCompraRecepcion) => {
    setPanelLateral('ordenes');
    setSelectedInforme(null);
    setSelectedOC(oc);
    setNumeroFactura('F001-');
    setFechaEmisionFactura(hoy);
    setMontoTotalFactura('');
    setNumeroGuia('T001-');
    setFechaTrasladoGuia(hoy);
    setTransportistaGuia('');
    setObservaciones('');

    const inicial: Record<number, ItemFormState> = {};
    for (const item of oc.items) {
      inicial[item.idProducto] = {
        cantidadRecibida: item.cantidadPendiente,
        cantidadDanada: 0,
        cantidadFaltante: 0,
        conforme: true,
      };
    }
    setItemStates(inicial);
  };

  const handleSelectInforme = (inf: InformeRecepcionResumen) => {
    setPanelLateral('informes');
    setSelectedOC(null);
    setSelectedInforme(inf);
  };

  const imprimirInforme = () => {
    const claseImpresion = 'imprimir-informe-recepcion';
    document.body.classList.add(claseImpresion);
    window.addEventListener(
      'afterprint',
      () => document.body.classList.remove(claseImpresion),
      { once: true },
    );
    window.print();
  };

  const updateItem = (
    idProducto: number,
    pendiente: number,
    partial: Partial<ItemFormState>,
  ) => {
    setItemStates((prev) => {
      const actual = prev[idProducto] ?? {
        cantidadRecibida: pendiente,
        cantidadDanada: 0,
        cantidadFaltante: 0,
        conforme: true,
      };
      const next = { ...actual, ...partial };
      if ('cantidadRecibida' in partial && !('cantidadFaltante' in partial)) {
        next.cantidadFaltante = Math.max(0, pendiente - next.cantidadRecibida);
      }
      next.conforme = next.cantidadDanada === 0 && next.cantidadFaltante === 0;
      return { ...prev, [idProducto]: next };
    });
  };

  const tieneIncidencia =
    selectedOC !== null &&
    selectedOC.items.some((item) => {
      const st = itemStates[item.idProducto];
      return st ? !st.conforme || st.cantidadDanada > 0 || st.cantidadFaltante > 0 : false;
    });

  const handleValidateBeforeConfirm = () => {
    if (!selectedOC) return;

    if (numeroFactura.slice('F001-'.length).length !== 6 || !fechaEmisionFactura || montoTotalFactura === '') {
      addToast('error', 'Factura incompleta', 'Ingresa número, fecha de emisión y monto total de la factura.');
      return;
    }
    if (!FORMATO_NUMERO_FACTURA.test(normalizarNumeroDocumento(numeroFactura))) {
      addToast('error', 'Formato de factura invalido', 'Usa el formato F001-000001: F, tres digitos, guion y seis digitos.');
      return;
    }
    if (!esFechaNoFutura(fechaEmisionFactura)) {
      addToast('error', 'Fecha de factura invalida', 'Ingresa una fecha real que no sea futura.');
      return;
    }
    if (!FORMATO_MONTO_FACTURA.test(montoTotalFactura)) {
      addToast('error', 'Formato de monto invalido', 'Ingresa un monto de hasta 8 digitos enteros y 2 decimales.');
      return;
    }
    if (!Number.isFinite(Number(montoTotalFactura)) || Number(montoTotalFactura) < 0) {
      addToast('error', 'Monto inválido', 'El monto total de la factura debe ser mayor o igual a 0.');
      return;
    }
    if (Number(montoTotalFactura) > montoMaximoFactura + 0.001) {
      addToast(
        'error',
        'Monto superior al máximo',
        `El monto no puede superar el saldo disponible de la orden: ${formatMoney(montoMaximoFactura)}.`,
      );
      return;
    }
    if (numeroGuia.slice('T001-'.length).length !== 6 || !fechaTrasladoGuia || !transportistaGuia.trim()) {
      addToast('error', 'Guía incompleta', 'Ingresa número, fecha de traslado y transportista de la guía de remisión.');
      return;
    }

    if (!FORMATO_NUMERO_GUIA.test(normalizarNumeroDocumento(numeroGuia))) {
      addToast('error', 'Formato de guia invalido', 'Usa el formato T001-000001: T, tres digitos, guion y seis digitos.');
      return;
    }
    if (!esFechaNoFutura(fechaTrasladoGuia)) {
      addToast('error', 'Fecha de guia invalida', 'Ingresa una fecha real que no sea futura.');
      return;
    }
    if (!esTransportistaValido(transportistaGuia)) {
      addToast('error', 'Transportista invalido', 'Ingresa un nombre de 2 a 120 caracteres que incluya letras.');
      return;
    }

    for (const item of selectedOC.items) {
      const st = itemStates[item.idProducto];
      if (!st) continue;
      if (
        !Number.isInteger(st.cantidadRecibida) ||
        !Number.isInteger(st.cantidadDanada) ||
        !Number.isInteger(st.cantidadFaltante)
      ) {
        addToast('error', 'Cantidades invalidas', 'Las cantidades deben ser enteros no negativos.');
        return;
      }
      if (st.cantidadRecibida < 0 || st.cantidadDanada < 0 || st.cantidadFaltante < 0) {
        addToast('error', 'Cantidades inválidas', 'Las cantidades no pueden ser negativas.');
        return;
      }
      if (st.cantidadDanada > st.cantidadRecibida) {
        addToast(
          'error',
          'Dato incoherente',
          `En ${item.codigoSKU}, la cantidad dañada (${st.cantidadDanada}) no puede superar a la recibida (${st.cantidadRecibida}).`,
        );
        return;
      }
      if (st.cantidadRecibida + st.cantidadFaltante !== item.cantidadPendiente) {
        addToast(
          'error',
          'Cantidades incompletas',
          `En ${item.codigoSKU}, clasifica las ${item.cantidadPendiente} unidades pendientes entre recibidas y faltantes.`,
        );
        return;
      }
    }

    if (tieneIncidencia && !observaciones.trim()) {
      addToast(
        'warning',
        'Observaciones requeridas',
        'Hay productos dañados o faltantes. Detalla la incidencia en Observaciones.',
      );
      return;
    }

    setShowConfirmModal(true);
  };

  const handleConfirm = async () => {
    if (!selectedOC) return;
    setIsSaving(true);
    try {
      const res = await registrarRecepcionAction({
        idOrdenCompra: selectedOC.idOrdenCompra,
        numeroFactura,
        fechaEmisionFactura,
        montoTotalFactura: Number(montoTotalFactura),
        numeroGuia,
        fechaTrasladoGuia,
        transportistaGuia,
        observaciones,
        items: selectedOC.items.map((item) => {
          const st = itemStates[item.idProducto] ?? {
            cantidadRecibida: item.cantidadPendiente,
            cantidadDanada: 0,
            cantidadFaltante: 0,
            conforme: true,
          };
          return {
            idProducto: item.idProducto,
            cantidadRecibida: st.cantidadRecibida,
            cantidadDanada: st.cantidadDanada,
            cantidadFaltante: st.cantidadFaltante,
            conforme: st.conforme,
          };
        }),
      });

      if (!res.ok) {
        addToast('error', 'No se pudo registrar', res.message);
        setShowConfirmModal(false);
        return;
      }

      addToast('success', 'Informe registrado correctamente', res.message);
      setShowConfirmModal(false);
      setSelectedOC(null);
      setItemStates({});
      setPanelLateral('informes');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClosePartialOrder = async () => {
    if (!selectedOC || selectedOC.estado !== 'PARCIAL') return;
    setIsClosingOrder(true);
    try {
      const res = await cerrarOrdenParcialAction(selectedOC.idOrdenCompra);
      if (!res.ok) {
        addToast('error', 'No se pudo cerrar la orden', res.message);
        return;
      }
      addToast('success', 'Orden cerrada', res.message);
      setShowCloseOrderModal(false);
      setSelectedOC(null);
      setPanelLateral('informes');
    } finally {
      setIsClosingOrder(false);
    }
  };

  const totalUnidadesAIngresar = selectedOC
    ? selectedOC.items.reduce((acc, item) => {
        const st = itemStates[item.idProducto];
        return acc + Math.max(0, (st?.cantidadRecibida ?? 0) - (st?.cantidadDanada ?? 0));
      }, 0)
    : 0;
  const montoMaximoFactura = selectedOC
    ? Math.max(
        0,
        Math.round(
          (selectedOC.montoTotal -
            informesRegistrados
              .filter((informe) => informe.numeroOrden === selectedOC.numeroOrden)
              .reduce((total, informe) => total + informe.montoFactura, 0)) *
            100,
        ) / 100,
      )
    : 0;
  const saldoPendienteCierre = selectedOC
    ? selectedOC.items.reduce((acc, item) => acc + item.cantidadPendiente, 0)
    : 0;

  return (
    <div id="recepcion-dashboard" className="flex-1 flex flex-col">
      {/* Header */}
      <div className="px-8 pt-8 pb-6 border-b border-slate-200 bg-white">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Recepción de Mercadería
        </h1>
      </div>

      <div id="recepcion-contenido" className="flex flex-1 overflow-hidden">
        {/* OC List & History */}
        <div className="w-80 border-r border-slate-200 bg-white flex flex-col shrink-0">
          <div className="grid grid-cols-2 border-b border-slate-200">
            <button
              type="button"
              onClick={() => setPanelLateral('ordenes')}
              aria-pressed={panelLateral === 'ordenes'}
              className={`px-3 py-4 text-xs font-semibold transition-colors ${
                panelLateral === 'ordenes'
                  ? 'border-b-2 border-slate-900 text-slate-900'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              Órdenes ({ordenesPorRecibir.length})
            </button>
            <button
              type="button"
              onClick={() => setPanelLateral('informes')}
              aria-pressed={panelLateral === 'informes'}
              className={`px-3 py-4 text-xs font-semibold transition-colors ${
                panelLateral === 'informes'
                  ? 'border-b-2 border-slate-900 text-slate-900'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              Informes ({informesRegistrados.length})
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-slate-100">
            {panelLateral === 'ordenes' && (
              <div className="sticky top-0 z-10 space-y-2 border-b border-slate-200 bg-white p-3">
                <label className="block text-[11px] font-semibold text-slate-600" htmlFor="buscar-orden-recepcion">
                  Buscar por orden, proveedor, RUC o producto
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="buscar-orden-recepcion"
                    type="search"
                    value={busquedaOrden}
                    onChange={(e) => setBusquedaOrden(e.target.value)}
                    placeholder="Ej.: OC-001, proveedor o SKU"
                    className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                </div>
                <label className="block text-[11px] font-semibold text-slate-600" htmlFor="estado-orden-recepcion">
                  Filtrar por estado
                </label>
                <select
                  id="estado-orden-recepcion"
                  value={filtroEstadoOrden}
                  onChange={(e) => setFiltroEstadoOrden(e.target.value as 'PENDIENTE' | 'PARCIAL' | '')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                >
                  <option value="">Todos los estados</option>
                  <option value="PENDIENTE">Pendiente</option>
                  <option value="PARCIAL">Parcial</option>
                </select>
              </div>
            )}
            {panelLateral === 'ordenes' ? (
              ordenesFiltradas.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  {ordenesPorRecibir.length === 0 ? (
                    <>
                      <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-green-400" />
                      <p className="text-sm font-semibold text-slate-600">Todo al día</p>
                      <p className="text-xs text-slate-400">No hay órdenes pendientes ni parciales</p>
                    </>
                  ) : (
                    <>
                      <Search className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                      <p className="text-sm font-semibold text-slate-600">No hay órdenes coincidentes</p>
                      <button
                        type="button"
                        onClick={() => {
                          setBusquedaOrden('');
                          setFiltroEstadoOrden('');
                        }}
                        className="mt-2 text-xs font-semibold text-blue-700 hover:text-blue-900"
                      >
                        Limpiar filtros
                      </button>
                    </>
                  )}
                </div>
              ) : (
                ordenesFiltradas.map((oc) => (
                  <button
                    key={oc.idOrdenCompra}
                    onClick={() => handleSelectOC(oc)}
                    className={`w-full text-left px-5 py-4 transition-colors hover:bg-slate-50 ${
                      selectedOC?.idOrdenCompra === oc.idOrdenCompra
                        ? 'border-l-2 border-slate-900 bg-slate-50'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {oc.numeroOrden}
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {oc.razonSocialProveedor}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {oc.items.length} ítem(s) · Emisión: {formatFecha(oc.fechaEmision)}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between">
                      <BadgeEstadoOrden estado={oc.estado} />
                      <span className="text-xs font-semibold text-slate-500">
                        {formatMoney(oc.montoTotal)}
                      </span>
                    </div>
                  </button>
                ))
              )
            ) : informesRegistrados.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <FileText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">Sin informes registrados</p>
                <p className="text-xs text-slate-400">Los informes aparecerán aquí al registrar una recepción</p>
              </div>
            ) : (
              <>
                {informesRegistrados.map((inf) => (
                  <button
                    key={inf.idRecepcion}
                    onClick={() => handleSelectInforme(inf)}
                    className={`w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors ${
                      selectedInforme?.idRecepcion === inf.idRecepcion
                        ? 'bg-slate-50 border-l-2 border-slate-900'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {inf.numeroInforme} · {inf.numeroOrden}
                      </span>
                      <span className="flex items-center gap-1">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            inf.tieneIncidencia
                              ? 'bg-orange-100 text-orange-700'
                              : 'bg-green-100 text-green-700'
                          }`}
                        >
                          {inf.tieneIncidencia ? 'Incidencia' : 'Conforme'}
                        </span>
                        {inf.estadoOrden === 'CERRADA' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-700">
                            Cerrada
                          </span>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {inf.razonSocialProveedor} · {formatFecha(inf.fechaRecepcion)}
                    </p>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Right Panel */}
        <div id="panel-recepcion" className="flex-1 overflow-y-auto p-8">
          {!selectedOC && !selectedInforme ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <ClipboardList className="w-14 h-14 text-slate-200 mb-4" />
              <p className="text-slate-500 font-semibold text-lg">
                Selecciona una orden de compra
              </p>
              <p className="text-slate-400 text-sm mt-1">
                Haz clic en una OC pendiente o parcial para registrar su informe de recepción
              </p>
            </div>
          ) : selectedInforme ? (
            <div id="informe-recepcion-imprimible" className="max-w-3xl space-y-6">
              <div className="titulo-impresion-informe">
                <p>Future Vision · Control de almacén</p>
                <h1>Informe de Recepción</h1>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-mono text-slate-400">
                      {selectedInforme.numeroInforme} · {selectedInforme.numeroOrden}
                    </p>
                    <h2 className="text-lg font-black text-slate-900 mt-0.5">
                      {selectedInforme.razonSocialProveedor}
                    </h2>
                    <p className="text-sm text-slate-500">
                      Recibido por {selectedInforme.encargadoRecepcion} ·{' '}
                      {formatFecha(selectedInforme.fechaRecepcion)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                          selectedInforme.tieneIncidencia
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-green-100 text-green-700'
                        }`}
                      >
                        {selectedInforme.tieneIncidencia ? 'Con Incidencia' : 'Conforme'}
                      </span>
                      <BadgeEstadoOrden estado={selectedInforme.estadoOrden} />
                    </div>
                    <button
                      onClick={imprimirInforme}
                      className="print-hide flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-700 transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Imprimir
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t border-slate-100 text-sm">
                  <div className="bg-slate-50 rounded-xl p-4">
                    <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Factura</p>
                    <p className="font-mono font-bold text-slate-900">
                      {selectedInforme.numeroFactura}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Emisión: {selectedInforme.fechaFactura} · Monto facturado:{' '}
                      {formatMoney(selectedInforme.montoFactura)}
                    </p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4">
                    <p className="text-xs font-semibold text-slate-500 uppercase mb-1">
                      Guía de Remisión
                    </p>
                    <p className="font-mono font-bold text-slate-900">
                      {selectedInforme.numeroGuia}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Traslado: {selectedInforme.fechaTraslado} ·{' '}
                      {selectedInforme.transportista}
                    </p>
                  </div>
                </div>

                {selectedInforme.observaciones && (
                  <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200">
                    <p className="text-xs font-semibold text-amber-800 uppercase mb-1">
                      Observaciones
                    </p>
                    <p className="text-sm text-amber-900">{selectedInforme.observaciones}</p>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-400" />
                  <h3 className="font-bold text-slate-900">Detalle de Mercadería Recibida</h3>
                </div>
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="text-left text-xs font-semibold text-slate-500 uppercase px-6 py-3">
                        Producto
                      </th>
                      <th className="text-right text-xs font-semibold text-slate-500 uppercase px-4 py-3">
                        Recibida
                      </th>
                      <th className="text-right text-xs font-semibold text-slate-500 uppercase px-4 py-3">
                        Dañada
                      </th>
                      <th className="text-right text-xs font-semibold text-slate-500 uppercase px-4 py-3">
                        Faltante
                      </th>
                      <th className="text-left text-xs font-semibold text-slate-500 uppercase px-6 py-3">
                        Estado
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInforme.items.map((it) => (
                      <tr key={it.idDetalleRec}>
                        <td className="px-6 py-3.5">
                          <p className="font-semibold text-sm text-slate-900">
                            {it.marca} {it.modelo}
                          </p>
                          <p className="text-xs font-mono text-slate-400">
                            {it.codigoSKU} · Talla {it.talla} · {it.color}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-sm text-slate-800">
                          {it.cantidadRecibida}
                        </td>
                        <td className="px-4 py-3.5 text-right text-sm text-orange-600 font-semibold">
                          {it.cantidadDanada}
                        </td>
                        <td className="px-4 py-3.5 text-right text-sm text-amber-600 font-semibold">
                          {it.cantidadFaltante}
                        </td>
                        <td className="px-6 py-3.5">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              it.conforme
                                ? 'bg-green-100 text-green-700'
                                : 'bg-orange-100 text-orange-700'
                            }`}
                          >
                            {it.conforme ? 'Conforme' : 'Incidencia'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : selectedOC ? (
            <div className="max-w-3xl space-y-6">
              {/* OC Header + Documentos Sustentatorios */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-slate-400 font-mono">
                      {selectedOC.numeroOrden} · Solicitado por {selectedOC.encargadoInventario}
                    </p>
                    <h2 className="text-lg font-black text-slate-900">
                      {selectedOC.razonSocialProveedor}
                    </h2>
                    <p className="text-sm text-slate-500">
                      RUC: {selectedOC.rucProveedor} · Monto OC: {formatMoney(selectedOC.montoTotal)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <BadgeEstadoOrden estado={selectedOC.estado} />
                    {selectedOC.estado === 'PARCIAL' && (
                      <button
                        onClick={() => setShowCloseOrderModal(true)}
                        className="text-xs font-semibold text-slate-600 underline underline-offset-2 hover:text-slate-900"
                      >
                        Cerrar orden parcial
                      </button>
                    )}
                  </div>
                </div>

                {/* Factura */}
                <div className="mt-5 pt-5 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                    Datos de la Factura
                  </p>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                        N° Factura *
                      </label>
                      <div className="flex">
                        <span aria-hidden="true" className="flex shrink-0 items-center rounded-l-xl border border-slate-300 bg-slate-100 px-3 text-sm font-bold text-slate-700">F001-</span>
                        <input
                          type="text"
                          value={numeroFactura.slice('F001-'.length)}
                          onChange={(e) => {
                            const digitos = e.target.value.replace(/^F001-/i, '').replace(/\D/g, '').slice(0, 6);
                            setNumeroFactura(`F001-${digitos}`);
                          }}
                          placeholder="000001"
                          maxLength={6}
                          pattern="[0-9]{6}"
                          inputMode="numeric"
                          required
                          className="w-full rounded-r-xl rounded-l-none border border-l-0 border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                        Fecha Emisión *
                      </label>
                      <input
                        type="date"
                        value={fechaEmisionFactura}
                        onChange={(e) => setFechaEmisionFactura(e.target.value)}
                        max={hoy}
                        required
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                      />
                      <p className="mt-1 text-[11px] text-slate-400">Usa la fecha de emisión que figura en la factura.</p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                        Monto facturado para esta entrega (S/) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        inputMode="decimal"
                        min={0}
                        max={montoMaximoFactura.toFixed(2)}
                        value={montoTotalFactura}
                        onChange={(e) => setMontoTotalFactura(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Saldo máximo disponible de la orden: {formatMoney(montoMaximoFactura)}.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Guía de Remisión */}
                <div className="mt-5 pt-5 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                    Datos de la Guía de Remisión
                  </p>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                        N° Guía de Remisión *
                      </label>
                      <div className="flex">
                        <span aria-hidden="true" className="flex shrink-0 items-center rounded-l-xl border border-slate-300 bg-slate-100 px-3 text-sm font-bold text-slate-700">T001-</span>
                        <input
                          type="text"
                          value={numeroGuia.slice('T001-'.length)}
                          onChange={(e) => {
                            const digitos = e.target.value.replace(/^T001-/i, '').replace(/\D/g, '').slice(0, 6);
                            setNumeroGuia(`T001-${digitos}`);
                          }}
                          placeholder="000001"
                          maxLength={6}
                          pattern="[0-9]{6}"
                          inputMode="numeric"
                          required
                          className="w-full rounded-r-xl rounded-l-none border border-l-0 border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                        Fecha Traslado *
                      </label>
                      <input
                        type="date"
                        value={fechaTrasladoGuia}
                        onChange={(e) => setFechaTrasladoGuia(e.target.value)}
                        max={hoy}
                        required
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                      />
                      <p className="mt-1 text-[11px] text-slate-400">Registra la fecha de traslado indicada en la guía.</p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                        Transportista *
                      </label>
                      <input
                        type="text"
                        value={transportistaGuia}
                        onChange={(e) => setTransportistaGuia(e.target.value)}
                        placeholder="Ej: Transportes Norte SAC"
                        minLength={2}
                        maxLength={120}
                        required
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                      />
                      <p className="mt-1 text-[11px] text-slate-400">Indica la empresa o persona que realizó el traslado, según la guía.</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Products Grid */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
                <div className="px-6 py-4 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900">Productos a Recibir</h3>
                </div>

                <div className="divide-y divide-slate-100">
                  {selectedOC.items.map((item) => {
                    const st = itemStates[item.idProducto] ?? {
                      cantidadRecibida: item.cantidadPendiente,
                      cantidadDanada: 0,
                      cantidadFaltante: 0,
                      conforme: true,
                    };

                    return (
                      <div key={item.idDetalleOC} className="p-5">
                        <div className="flex flex-wrap items-center gap-4">
                          <div className="flex-1 min-w-48">
                            <p className="font-semibold text-sm text-slate-900">
                              {item.marca} {item.modelo}
                            </p>
                            <p className="text-xs font-mono text-slate-400">
                              {item.codigoSKU} · Talla {item.talla} · {item.color}
                            </p>
                            {item.cantidadPreviaIngresada > 0 && (
                              <p className="text-[11px] text-blue-600 mt-0.5">
                                Ingresado previo: {item.cantidadPreviaIngresada} /{' '}
                                {item.cantidadSolicitada}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-center">
                              <p className="text-[10px] text-slate-400 mb-1">Pendiente</p>
                              <span className="font-bold text-slate-700 text-sm">
                                {item.cantidadPendiente}
                              </span>
                            </div>

                            <div className="text-center">
                              <p className="text-[10px] text-slate-400 mb-1">Recibido</p>
                              <input
                                type="number"
                                min={0}
                                max={item.cantidadPendiente}
                                step={1}
                                value={st.cantidadRecibida}
                                onChange={(e) =>
                                  updateItem(item.idProducto, item.cantidadPendiente, {
                                    cantidadRecibida: Math.max(0, Number(e.target.value)),
                                  })
                                }
                                className="w-16 text-center px-2 py-1 text-sm font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                              />
                            </div>

                            <div className="text-center">
                              <p className="text-[10px] text-orange-500 mb-1">Dañado</p>
                              <input
                                type="number"
                                min={0}
                                max={st.cantidadRecibida}
                                step={1}
                                value={st.cantidadDanada}
                                onChange={(e) =>
                                  updateItem(item.idProducto, item.cantidadPendiente, {
                                    cantidadDanada: Math.max(0, Number(e.target.value)),
                                  })
                                }
                                className="w-16 text-center px-2 py-1 text-sm font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                              />
                            </div>

                            <div className="text-center">
                              <p className="text-[10px] text-amber-600 mb-1">Faltante</p>
                              <input
                                type="number"
                                min={0}
                                max={item.cantidadPendiente}
                                step={1}
                                value={st.cantidadFaltante}
                                onChange={(e) =>
                                  updateItem(item.idProducto, item.cantidadPendiente, {
                                    cantidadFaltante: Math.max(0, Number(e.target.value)),
                                  })
                                }
                                className="w-16 text-center px-2 py-1 text-sm font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                              />
                            </div>

                            <div className="pt-3">
                              {st.conforme ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-green-100 text-green-700">
                                  <Check className="w-3.5 h-3.5" />
                                  Conforme
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-orange-100 text-orange-700">
                                  <AlertCircle className="w-3.5 h-3.5" />
                                  Incidencia
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Observaciones del informe */}
                <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Observaciones del Informe {tieneIncidencia ? '*' : '(opcional)'}
                  </label>
                  <textarea
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder={
                      tieneIncidencia
                        ? 'Describe los productos dañados o faltantes para notificar la incidencia...'
                        : 'Notas adicionales de la recepción...'
                    }
                    rows={2}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 resize-none"
                  />
                </div>

                {/* Confirm Button */}
                <div className="px-6 py-5 border-t border-slate-100 flex justify-end gap-3">
                  <button
                    onClick={() => setSelectedOC(null)}
                    className="px-5 py-2.5 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleValidateBeforeConfirm}
                    className="flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors"
                  >
                    <PackageCheck className="w-4 h-4" />
                    Registrar Informe de Recepción
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Confirmation Modal (DA_CU04) */}
      {showConfirmModal && selectedOC && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isSaving && setShowConfirmModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-slate-900">Confirmar Recepción</h3>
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
                Orden: <strong className="text-slate-900">{selectedOC.numeroOrden}</strong>
              </p>
              <p>
                Factura: <strong className="text-slate-900">{numeroFactura}</strong> · Monto facturado:{' '}
                {formatMoney(Number(montoTotalFactura))}
              </p>
              <p>
                Guía: <strong className="text-slate-900">{numeroGuia}</strong> —{' '}
                {transportistaGuia}
              </p>
              <p>
                Unidades en buen estado a ingresar al stock:{' '}
                <strong className="text-green-700">{totalUnidadesAIngresar} pares</strong>
              </p>
              {tieneIncidencia && (
                <p className="text-xs text-orange-700 bg-orange-50 border border-orange-200 rounded-lg p-2.5 mt-2">
                  Este informe se registrará con incidencia y la orden quedará en estado{' '}
                  <strong>PARCIAL</strong> (si aún quedan unidades por cubrir).
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                Volver
              </button>
              <button
                onClick={handleConfirm}
                disabled={isSaving}
                className="px-5 py-2 text-sm font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-700 disabled:opacity-50"
              >
                {isSaving ? 'Guardando...' : 'Confirmar e Ingresar Stock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCloseOrderModal && selectedOC?.estado === 'PARCIAL' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isClosingOrder && setShowCloseOrderModal(false)}
          />
          <div className="relative mx-4 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-black text-slate-900">Cerrar orden parcial</h3>
              <button
                onClick={() => setShowCloseOrderModal(false)}
                disabled={isClosingOrder}
                className="rounded-lg p-1.5 hover:bg-slate-100"
                aria-label="Cerrar ventana"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mb-5 space-y-3 text-sm text-slate-600">
              <p>
                La orden <strong className="text-slate-900">{selectedOC.numeroOrden}</strong> dejará
                de aparecer en «Órdenes por Recibir» y quedará en el historial como <strong>CERRADA</strong>.
              </p>
              <p>
                El saldo faltante y los informes de recepción se conservarán en el historial. Esta acción no ingresa
                unidades ni modifica el stock.
              </p>
              <p>
                Saldo pendiente de recepción: <strong>{saldoPendienteCierre} pares</strong>.
              </p>
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
                Confirma solo si ya se decidió que el proveedor no entregará el saldo pendiente.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowCloseOrderModal(false)}
                disabled={isClosingOrder}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleClosePartialOrder}
                disabled={isClosingOrder}
                className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {isClosingOrder ? 'Cerrando...' : 'Confirmar cierre'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}
