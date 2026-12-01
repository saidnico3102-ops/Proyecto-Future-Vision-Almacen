'use client';

import { useState, useMemo } from 'react';
import {
  PackageMinus,
  ChevronRight,
  CheckCircle,
  XCircle,
  ClipboardList,
  ShieldCheck,
  AlertTriangle,
  X,
  Search,
} from 'lucide-react';
import type { EstadoSolicitud } from '@/types/almacen';
import type { SolicitudDespacho } from '@/lib/despacho';
import {
  verificarStockSolicitudAction,
  confirmarDespachoAction,
  rechazarSolicitudAction,
  cerrarSolicitudParcialAction,
} from './actions';
import { ToastContainer, useToast } from '@/components/admin/Toast';

const STATUS_MAP: Record<EstadoSolicitud, { label: string; cls: string }> = {
  PENDIENTE: { label: 'Pendiente', cls: 'bg-amber-100 text-amber-700' },
  PARCIAL: { label: 'Parcial', cls: 'bg-blue-100 text-blue-700' },
  ATENDIDA: { label: 'Atendida', cls: 'bg-green-100 text-green-700' },
  CERRADA: { label: 'Cerrada', cls: 'bg-slate-200 text-slate-700' },
  RECHAZADA: { label: 'Rechazada', cls: 'bg-red-100 text-red-700' },
};

function formatFechaHora(iso: string): string {
  return new Date(iso).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function saldoPendiente(cantidadSolicitada: number, cantidadDespachada: number): number {
  return Math.max(cantidadSolicitada - cantidadDespachada, 0);
}

export default function DespachoDashboard({
  solicitudes,
}: {
  solicitudes: SolicitudDespacho[];
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [busqueda, setBusqueda] = useState('');

  const [stockVerified, setStockVerified] = useState(false);
  const [stockPorProducto, setStockPorProducto] = useState<
    Record<number, { stockDisponible: number; suficiente: boolean }>
  >({});
  const [cantidadesDespacho, setCantidadesDespacho] = useState<Record<number, number>>({});
  const [datosTraslado, setDatosTraslado] = useState('');

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [ventasConfirmoParcial, setVentasConfirmoParcial] = useState(false);
  const [autorizadoPorVentas, setAutorizadoPorVentas] = useState('');
  const [observacionParcial, setObservacionParcial] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closeReason, setCloseReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const { toasts, addToast, removeToast } = useToast();

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return solicitudes.filter((s) => {
      const matchEstado = !filtroEstado || s.estado === filtroEstado;
      const matchTexto =
        !q ||
        s.numeroSolicitud.toLowerCase().includes(q) ||
        s.nombreArea.toLowerCase().includes(q) ||
        s.responsableVentas.toLowerCase().includes(q);
      return matchEstado && matchTexto;
    });
  }, [solicitudes, filtroEstado, busqueda]);

  const selected = useMemo(
    () => solicitudes.find((s) => s.idSolicitud === selectedId) ?? null,
    [solicitudes, selectedId],
  );

  const handleSelect = (req: SolicitudDespacho) => {
    setSelectedId(req.idSolicitud);
    setStockVerified(false);
    setStockPorProducto({});
    setDatosTraslado('');
    setShowConfirmModal(false);
    setShowRejectModal(false);
    setRejectionReason('');
    setShowCloseModal(false);
    setCloseReason('');
    setVentasConfirmoParcial(false);
    setAutorizadoPorVentas('');
    setObservacionParcial('');

    const inicial: Record<number, number> = {};
    for (const item of req.items) {
      inicial[item.idProducto] = Math.min(
        saldoPendiente(item.cantidadSolicitada, item.cantidadDespachada),
        item.stockDisponible,
      );
    }
    setCantidadesDespacho(inicial);
  };

  const handleVerifyStock = async () => {
    if (!selected) return;
    setIsProcessing(true);
    try {
      const res = await verificarStockSolicitudAction(selected.idSolicitud);
      if (!res.ok) {
        addToast('error', 'Error al verificar', res.message);
        return;
      }

      const mapa: Record<number, { stockDisponible: number; suficiente: boolean }> = {};
      const cants: Record<number, number> = {};
      for (const it of res.items) {
        mapa[it.idProducto] = {
          stockDisponible: it.stockDisponible,
          suficiente: it.suficiente,
        };
        const solItem = selected.items.find((x) => x.idProducto === it.idProducto);
        cants[it.idProducto] = Math.min(
          solItem ? saldoPendiente(solItem.cantidadSolicitada, solItem.cantidadDespachada) : 0,
          it.stockDisponible,
        );
      }
      setStockPorProducto(mapa);
      setCantidadesDespacho(cants);
      setStockVerified(true);

      const todoOk = res.items.every((i) => i.suficiente);
      if (todoOk) {
        addToast('success', 'Stock Verificado', res.message);
      } else {
        addToast('warning', 'Stock Insuficiente', res.message);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const puedeDespachar =
    selected !== null &&
    stockVerified &&
    selected.items.every((it) => {
      const cant = cantidadesDespacho[it.idProducto] ?? 0;
      const stock = stockPorProducto[it.idProducto]?.stockDisponible ?? it.stockDisponible;
      return Number.isInteger(cant) && cant >= 0 && cant <= Math.min(
        saldoPendiente(it.cantidadSolicitada, it.cantidadDespachada),
        stock,
      );
    }) && selected.items.some((it) => (cantidadesDespacho[it.idProducto] ?? 0) > 0);

    // Despacho parcial: se despacha menos de lo que pidió el Área de Ventas
  const totalSolicitado = selected
    ? selected.items.reduce((s, it) => s + saldoPendiente(it.cantidadSolicitada, it.cantidadDespachada), 0)
    : 0;
  const totalADespachar = selected
    ? selected.items.reduce(
        (s, it) => s + (cantidadesDespacho[it.idProducto] ?? 0),
        0,
      )
    : 0;
  const esParcial =
    selected !== null &&
    selected.items.some(
      (it) => saldoPendiente(it.cantidadSolicitada, it.cantidadDespachada) > 0 &&
        (cantidadesDespacho[it.idProducto] ?? 0) < saldoPendiente(it.cantidadSolicitada, it.cantidadDespachada),
    );
  const solicitudAbierta = selected?.estado === 'PENDIENTE' || selected?.estado === 'PARCIAL';

  const handleOpenConfirm = () => {
    if (!selected) return;
    if (!datosTraslado.trim()) {
      addToast('error', 'Campo requerido', 'Ingresa los datos de traslado antes de continuar.');
      return;
    }
    if (!puedeDespachar) {
      addToast(
        'warning',
        'Stock insuficiente',
        'Ajusta las cantidades a despachar o rechaza la solicitud por falta de stock.',
      );
      return;
    }
    setVentasConfirmoParcial(false);
    setShowConfirmModal(true);
  };

  const handleConfirmDispatch = async () => {
    if (!selected) return;
    setIsProcessing(true);
    try {
      const res = await confirmarDespachoAction({
        idSolicitud: selected.idSolicitud,
        datosTraslado,
        ventasConfirmoParcial,
        autorizadoPorVentas,
        observacionParcial,
        items: selected.items.map((it) => ({
          idProducto: it.idProducto,
          cantidadDespachada: cantidadesDespacho[it.idProducto] ?? 0,
        })),
      });

      if (!res.ok) {
        addToast('error', 'No se pudo despachar', res.message);
        setShowConfirmModal(false);
        return;
      }

      addToast('success', 'Despacho registrado correctamente', res.message);
      setShowConfirmModal(false);
      setStockVerified(false);
      setDatosTraslado('');
      setVentasConfirmoParcial(false);
      setAutorizadoPorVentas('');
      setObservacionParcial('');
      setCantidadesDespacho({});
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClosePartial = async () => {
    if (!selected || !closeReason.trim()) {
      addToast('error', 'Campo requerido', 'Ingresa el motivo o acuerdo con Ventas para cerrar el saldo parcial.');
      return;
    }
    setIsProcessing(true);
    try {
      const res = await cerrarSolicitudParcialAction({
        idSolicitud: selected.idSolicitud,
        motivoCierre: closeReason,
      });

      if (!res.ok) {
        addToast('error', 'No se pudo cerrar', res.message);
        return;
      }

      addToast('success', 'Solicitud parcial cerrada', res.message);
      setShowCloseModal(false);
      setCloseReason('');
      setStockVerified(false);
      setDatosTraslado('');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selected || !rejectionReason.trim()) {
      addToast('error', 'Campo requerido', 'Debes ingresar el motivo de rechazo.');
      return;
    }
    setIsProcessing(true);
    try {
      const res = await rechazarSolicitudAction({
        idSolicitud: selected.idSolicitud,
        motivoRechazo: rejectionReason,
      });

      if (!res.ok) {
        addToast('error', 'Error', res.message);
        return;
      }

      addToast('info', 'Solicitud Rechazada', res.message);
      setShowRejectModal(false);
      setRejectionReason('');
      setStockVerified(false);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <div className="px-8 pt-8 pb-6 border-b border-slate-200 bg-white">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Despachos y Salidas</h1>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Requests List */}
        <div className="w-80 border-r border-slate-200 bg-white flex flex-col shrink-0">
          <div className="px-5 py-4 border-b border-slate-100 space-y-3">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Bandeja de Solicitudes
              </p>
              <p className="text-xs text-slate-400 mt-0.5">{filtradas.length} solicitud(es)</p>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar SOL o área..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              aria-label="Filtrar solicitudes por estado"
              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-600 focus:outline-none"
            >
              <option value="">Todos los estados</option>
              <option value="PENDIENTE">Pendientes</option>
              <option value="PARCIAL">Parciales</option>
              <option value="ATENDIDA">Atendidas</option>
              <option value="CERRADA">Cerradas</option>
              <option value="RECHAZADA">Rechazadas</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filtradas.map((req) => {
              const { label, cls } = STATUS_MAP[req.estado];
              return (
                <button
                  key={req.idSolicitud}
                  onClick={() => handleSelect(req)}
                  className={`w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors ${
                    selected?.idSolicitud === req.idSolicitud
                      ? 'bg-slate-50 border-l-2 border-slate-900'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {req.numeroSolicitud}
                    </span>
                    {req.numeroSalida && (
                      <span className="font-mono text-[10px] text-slate-500">
                        {req.numeroSalida}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-slate-700 mt-1">{req.nombreArea}</p>
                  <p className="text-xs text-slate-400">Resp. Ventas: {req.responsableVentas}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}`}
                    >
                      {label}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Detail Panel */}
        <div className="flex-1 overflow-y-auto p-8">
          {!selected ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <ClipboardList className="w-14 h-14 text-slate-200 mb-4" />
              <p className="text-slate-500 font-semibold text-lg">Selecciona una solicitud</p>
              <p className="text-slate-400 text-sm mt-1">
                Haz clic en una solicitud de salida para ver el detalle
              </p>
            </div>
          ) : (
            <div className="max-w-2xl space-y-6">
              {/* Request Header */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-slate-400 font-mono">{selected.numeroSolicitud}</p>
                    <h2 className="text-lg font-black text-slate-900">{selected.nombreArea}</h2>
                    <p className="text-sm text-slate-500">
                      Responsable de Ventas: {selected.responsableVentas}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {formatFechaHora(selected.fechaSolicitud)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${
                        STATUS_MAP[selected.estado].cls
                      }`}
                    >
                      {STATUS_MAP[selected.estado].label}
                    </span>
                    {selected.estado === 'PARCIAL' && (
                      <button
                        type="button"
                        onClick={() => setShowCloseModal(true)}
                        disabled={isProcessing}
                        className="text-xs font-semibold text-slate-600 underline underline-offset-2 hover:text-slate-900 disabled:opacity-50"
                      >
                        Cerrar solicitud parcial
                      </button>
                    )}
                  </div>
                </div>

                {selected.motivoRechazo && (
                  <div className="mt-4 p-3 bg-red-50 rounded-xl border border-red-100">
                    <p className="text-xs font-semibold text-red-700">Motivo de rechazo:</p>
                    <p className="text-sm text-red-600 mt-0.5">{selected.motivoRechazo}</p>
                  </div>
                )}

                {selected.fechaDespacho && (
                  <div className="mt-4 p-3.5 bg-green-50 rounded-xl border border-green-100 space-y-1">
                    <p className="text-xs font-semibold text-green-800">
                      {selected.numeroSalida} · Despachado por {selected.responsableDespacho}
                    </p>
                    <p className="text-xs text-green-700">
                      {formatFechaHora(selected.fechaDespacho)}
                    </p>
                    {selected.datosTraslado && (
                      <p className="text-xs text-green-800 pt-1 whitespace-pre-line">
                        <strong>Traslado:</strong> {selected.datosTraslado}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Items */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
                <div className="px-6 py-4 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900">Artículos Solicitados</h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {selected.items.map((item) => {
                    const infoStock = stockPorProducto[item.idProducto];
                    const stockActual = infoStock?.stockDisponible ?? item.stockDisponible;
                    const pendiente = saldoPendiente(item.cantidadSolicitada, item.cantidadDespachada);
                    const suficiente = pendiente === 0 || (infoStock
                      ? infoStock.suficiente
                      : stockActual >= pendiente);
                    const cantDesp = cantidadesDespacho[item.idProducto] ?? 0;

                    return (
                      <div key={item.idDetalleSol} className="px-6 py-4">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex-1">
                            <p className="font-semibold text-sm text-slate-900">
                              {item.marca} {item.modelo}
                            </p>
                            <p className="text-xs font-mono text-slate-400">
                              {item.codigoSKU} · Talla {item.talla} · {item.color}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              Solicitado:{' '}
                              <span className="font-bold text-slate-700">
                                {item.cantidadSolicitada}
                              </span>
                              {' · '}Despachado: <span className="font-bold text-green-700">{item.cantidadDespachada}</span>
                              {' · '}Pendiente: <span className="font-bold text-amber-700">{pendiente}</span>
                            </p>
                            {stockVerified && (
                              <p className="text-xs text-slate-400 mt-0.5">
                                Stock disponible: <span className="font-bold">{stockActual}</span>
                              </p>
                            )}
                          </div>

                          {stockVerified && solicitudAbierta && pendiente > 0 && (
                            <div className="flex items-center gap-3">
                              <div className="text-center">
                                <p className="text-[10px] text-slate-400 mb-1">Despachar</p>
                                <input
                                  type="number"
                                  min={0}
                                  max={Math.min(pendiente, stockActual)}
                                  step={1}
                                  value={cantDesp}
                                  onChange={(e) => {
                                    const maxPermitido = Math.min(pendiente, stockActual);
                                    const parsed = Number(e.target.value);
                                    const limpio = Number.isFinite(parsed)
                                      ? Math.min(maxPermitido, Math.max(0, Math.trunc(parsed)))
                                      : 0;
                                    setCantidadesDespacho((prev) => ({
                                      ...prev,
                                      [item.idProducto]: limpio,
                                    }));
                                  }}
                                  className="w-16 text-center px-2 py-1 text-sm font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                                />
                              </div>

                              {suficiente ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                                  <CheckCircle className="w-3.5 h-3.5" /> Stock OK
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                                  <XCircle className="w-3.5 h-3.5" /> Insuficiente
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Datos de traslado (DA_CU01) */}
                {solicitudAbierta && stockVerified && (
                  <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50">
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Datos de Traslado *
                    </label>
                    <input
                      type="text"
                      value={datosTraslado}
                      onChange={(e) => setDatosTraslado(e.target.value)}
                      placeholder="Ej: Entrega en Tienda Centro Trujillo - vehículo interno"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                    />
                  </div>
                )}

                {/* Actions */}
                {solicitudAbierta && (
                  <div className="px-6 py-5 border-t border-slate-100 flex flex-wrap gap-3">
                    {!stockVerified ? (
                      <button
                        onClick={handleVerifyStock}
                        disabled={isProcessing}
                        className="flex items-center gap-2 px-5 py-2.5 bg-blue-50 text-blue-700 text-sm font-semibold rounded-xl hover:bg-blue-100 border border-blue-200 transition-colors disabled:opacity-50"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        {isProcessing ? 'Verificando...' : 'Verificar Stock'}
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={handleOpenConfirm}
                          disabled={isProcessing || !puedeDespachar}
                          className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 disabled:opacity-40 transition-colors"
                        >
                          <PackageMinus className="w-4 h-4" />
                          Registrar Despacho
                        </button>
                        {selected.estado === 'PENDIENTE' && (
                          <button
                            onClick={() => setShowRejectModal(true)}
                            disabled={isProcessing}
                            className="flex items-center gap-2 px-5 py-2.5 bg-red-50 text-red-600 text-sm font-semibold rounded-xl hover:bg-red-100 border border-red-200 transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                            Rechazar Solicitud
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Dispatch Modal (DA_CU01) */}
      {showConfirmModal && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isProcessing && setShowConfirmModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-slate-900">Confirmar Despacho</h3>
              <button
                onClick={() => setShowConfirmModal(false)}
                disabled={isProcessing}
                className="p-1.5 hover:bg-slate-100 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-slate-600 mb-5">
              <p>
                Solicitud: <strong className="text-slate-900">{selected.numeroSolicitud}</strong>
              </p>
              <p>
                Área destino: <strong className="text-slate-900">{selected.nombreArea}</strong>
              </p>
              <p>
                Traslado: <strong className="text-slate-900">{datosTraslado}</strong>
              </p>
            </div>
            {esParcial && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 space-y-3">
                <p>El saldo se mantiene en esta solicitud como PARCIAL hasta completarse.</p>
                <label className="block text-xs font-semibold text-amber-900">
                  Persona de Ventas que autorizó *
                  <input
                    value={autorizadoPorVentas}
                    onChange={(e) => setAutorizadoPorVentas(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-normal text-slate-800"
                    placeholder="Nombre de quien confirmó"
                  />
                </label>
                <label className="block text-xs font-semibold text-amber-900">
                  Observación del despacho parcial *
                  <textarea
                    value={observacionParcial}
                    onChange={(e) => setObservacionParcial(e.target.value)}
                    rows={2}
                    className="mt-1 w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-normal text-slate-800"
                    placeholder="Acuerdo con Ventas y motivo de la entrega parcial"
                  />
                </label>
                <p className="font-semibold">
                  Despacho parcial: se enviarán {totalADespachar} de {totalSolicitado}{' '}
                  {selected.estado === 'PARCIAL' ? 'pares pendientes' : 'pares solicitados'}.
                </p>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ventasConfirmoParcial}
                    onChange={(e) => setVentasConfirmoParcial(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Confirmo que el Área de Ventas ({selected.nombreArea}) aceptó el despacho parcial.
                  </span>
                </label>
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmModal(false)}
                disabled={isProcessing}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmDispatch}
                disabled={isProcessing || (esParcial && (!ventasConfirmoParcial || !autorizadoPorVentas.trim() || !observacionParcial.trim()))}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-700 disabled:opacity-50"
              >
                {isProcessing ? 'Despachando...' : 'Confirmar Despacho'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isProcessing && setShowRejectModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-red-50 rounded-lg">
                  <AlertTriangle className="w-5 h-5 text-red-500" />
                </div>
                <h3 className="font-black text-slate-900">Rechazar Solicitud</h3>
              </div>
              <button
                onClick={() => setShowRejectModal(false)}
                disabled={isProcessing}
                className="p-1.5 hover:bg-slate-100 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              Ingresa el motivo del rechazo. Esta información será notificada al área de Ventas.
            </p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Ej: Stock insuficiente para Jordan 1 Retro High OG talla 41..."
              rows={3}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 resize-none mb-4"
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowRejectModal(false)}
                disabled={isProcessing}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleReject}
                disabled={isProcessing}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {isProcessing ? 'Rechazando...' : 'Confirmar Rechazo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close Partial Request Modal */}
      {showCloseModal && selected?.estado === 'PARCIAL' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isProcessing && setShowCloseModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-slate-900">Cerrar solicitud parcial</h3>
              <button
                onClick={() => setShowCloseModal(false)}
                disabled={isProcessing}
                className="p-1.5 hover:bg-slate-100 rounded-lg"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              La solicitud <strong className="text-slate-900">{selected.numeroSolicitud}</strong> pasará a{' '}
              <strong>CERRADA</strong>. Lo ya despachado se conserva en el historial y no se descontará más stock.
            </p>
            <textarea
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
              placeholder="Ej: Ventas confirmó cierre del saldo pendiente por falta de stock del proveedor..."
              rows={3}
              className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 resize-none mb-4"
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowCloseModal(false)}
                disabled={isProcessing}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleClosePartial}
                disabled={isProcessing || !closeReason.trim()}
                className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-700 disabled:opacity-50 transition-colors"
              >
                {isProcessing ? 'Cerrando...' : 'Confirmar cierre'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}
