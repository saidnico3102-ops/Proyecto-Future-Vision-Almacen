'use client';

import { useState, useMemo } from 'react';
import {
  Scale,
  ArrowUp,
  ArrowDown,
  Minus,
  Send,
  Check,
  X,
  Ban,
  AlertTriangle,
  Search,
  ClipboardCheck,
} from 'lucide-react';
import type { Rol } from '@/types/auth';
import type { EstadoAjuste } from '@/types/almacen';
import type {
  ProductoParaConteo,
  ConteoResumen,
  AjusteResumen,
} from '@/lib/ajustes';
import {
  registrarConteoAction,
  proponerAjusteAction,
  anularAjusteAction,
  resolverAjusteAction,
} from './actions';
import { ToastContainer, useToast } from '@/components/admin/Toast';

const MOTIVOS_AJUSTE = [
  'Diferencia de conteo',
  'Merma',
  'Producto dañado',
  'Error de registro',
  'Sobrante no registrado',
];

function DiscrepancyBadge({ diff }: { diff: number }) {
  if (diff < 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
        <ArrowDown className="w-3 h-3" />
        Faltante ({diff})
      </span>
    );
  }
  if (diff > 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
        <ArrowUp className="w-3 h-3" />
        Sobrante (+{diff})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
      <Minus className="w-3 h-3" />
      Cuadre Exacto
    </span>
  );
}

function EstadoAjusteBadge({ estado }: { estado: EstadoAjuste }) {
  const styles: Record<EstadoAjuste, { label: string; cls: string }> = {
    PENDIENTE: { label: 'Pendiente', cls: 'bg-amber-100 text-amber-700' },
    APROBADO: { label: 'Aprobado', cls: 'bg-green-100 text-green-700' },
    ANULADO: { label: 'Anulado', cls: 'bg-slate-200 text-slate-600' },
    RECHAZADO: { label: 'Rechazado', cls: 'bg-red-100 text-red-700' },
  };
  const { label, cls } = styles[estado];
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}`}>{label}</span>;
}

function formatFecha(iso: string): string {
  return new Date(iso).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AjustesDashboard({
  rol,
  productos,
  conteos,
  ajustes,
}: {
  rol: Rol;
  productos: ProductoParaConteo[];
  conteos: ConteoResumen[];
  ajustes: AjusteResumen[];
}) {
  const esEncargadoInv = rol === 'ENCARGADO_INVENTARIO';
  const esAdmin = rol === 'ADMINISTRADOR';

  const [tabLista, setTabLista] = useState<'ajustes' | 'conteos'>('ajustes');
  const [modoFormulario, setModoFormulario] = useState<'conteo' | 'ajuste'>('conteo');

  // CU02: Registrar conteo físico
  const [busquedaProd, setBusquedaProd] = useState('');
  const [mostrarResultadosProducto, setMostrarResultadosProducto] = useState(false);
  const [idProductoSel, setIdProductoSel] = useState('');
  const [conteoFisicoStr, setConteoFisicoStr] = useState('');
  const [confirmConteoModal, setConfirmConteoModal] = useState(false);

  // CU03: Registrar ajuste de inventario
  const [idConteoSel, setIdConteoSel] = useState('');
  const [cantidadAjustarStr, setCantidadAjustarStr] = useState('');
  const [motivo, setMotivo] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [confirmAjusteModal, setConfirmAjusteModal] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const { toasts, addToast, removeToast } = useToast();

  const productosFiltrados = useMemo(() => {
    const q = busquedaProd.trim().toLowerCase();
    return productos.filter(
      (p) =>
        !q ||
        p.codigoSKU.toLowerCase().includes(q) ||
        p.marca.toLowerCase().includes(q) ||
        p.modelo.toLowerCase().includes(q) ||
        p.talla.toLowerCase().includes(q),
    );
  }, [productos, busquedaProd]);

  const productoSeleccionado = useMemo(
    () => productos.find((p) => String(p.idProducto) === idProductoSel) ?? null,
    [productos, idProductoSel],
  );

  const conteoFisicoNum =
    conteoFisicoStr === '' ? null : Number(conteoFisicoStr);
  const discrepanciaPreview =
    conteoFisicoNum !== null &&
    Number.isInteger(conteoFisicoNum) &&
    conteoFisicoNum >= 0 &&
    productoSeleccionado
      ? conteoFisicoNum - productoSeleccionado.stockDisponible
      : null;

  const conteosConDiscrepanciaPendiente = useMemo(
    () => conteos.filter((c) => c.discrepancia !== 0 && !c.tieneAjuste),
    [conteos],
  );

  const conteoSeleccionado = useMemo(
    () =>
      conteosConDiscrepanciaPendiente.find(
        (c) => String(c.idConteo) === idConteoSel,
      ) ?? null,
    [conteosConDiscrepanciaPendiente, idConteoSel],
  );

  const variacionPosterior =
    conteoSeleccionado !== null &&
    conteoSeleccionado.stockActualSistema !== conteoSeleccionado.stockLogicoSistema;

  const discrepanciaRecalculada = conteoSeleccionado
    ? conteoSeleccionado.stockFisicoContado - conteoSeleccionado.stockActualSistema
    : 0;

  const handleSelectConteoParaAjuste = (valor: string) => {
    setIdConteoSel(valor);
    const c = conteosConDiscrepanciaPendiente.find((x) => String(x.idConteo) === valor);
    if (c) {
      const rec = c.stockFisicoContado - c.stockActualSistema;
      setCantidadAjustarStr(String(rec !== 0 ? rec : c.discrepancia));
    } else {
      setCantidadAjustarStr('');
    }
  };

  const handleValidarConteo = () => {
    if (!productoSeleccionado) {
      addToast('error', 'Producto requerido', 'Selecciona un producto del catálogo.');
      return;
    }
    if (
      conteoFisicoStr === '' ||
      conteoFisicoNum === null ||
      !Number.isInteger(conteoFisicoNum) ||
      conteoFisicoNum < 0
    ) {
      addToast('error', 'Cantidad inválida', 'Ingresa un número entero mayor o igual a 0.');
      return;
    }
    setConfirmConteoModal(true);
  };

  const handleGuardarConteo = async () => {
    if (!productoSeleccionado || conteoFisicoNum === null) return;
    setIsSaving(true);
    try {
      const res = await registrarConteoAction({
        idProducto: productoSeleccionado.idProducto,
        stockFisicoContado: conteoFisicoNum,
      });
      if (!res.ok) {
        addToast('error', 'Error al guardar', res.message);
        setConfirmConteoModal(false);
        return;
      }
      addToast('success', 'Conteo registrado correctamente', res.message);
      setConfirmConteoModal(false);
      setIdProductoSel('');
      setBusquedaProd('');
      setConteoFisicoStr('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleValidarAjuste = () => {
    if (!conteoSeleccionado) {
      addToast('error', 'Conteo requerido', 'Selecciona un conteo con discrepancia pendiente.');
      return;
    }
    const cant = Number(cantidadAjustarStr);
    if (!Number.isInteger(cant) || cant === 0 || cant !== discrepanciaRecalculada) {
      addToast('error', 'Discrepancia actualizada', 'El ajuste debe coincidir con la discrepancia calculada del conteo y el stock vigente.');
      return;
    }
    if (conteoSeleccionado.stockActualSistema + cant < 0) {
      addToast(
        'error',
        'Coherencia lógica',
        `El stock actual (${conteoSeleccionado.stockActualSistema}) no permite restar ${Math.abs(cant)}.`,
      );
      return;
    }
    if (!motivo.trim()) {
      addToast('error', 'Motivo requerido', 'Selecciona un motivo para el ajuste.');
      return;
    }
    setConfirmAjusteModal(true);
  };

  const handleGuardarAjuste = async () => {
    if (!conteoSeleccionado) return;
    setIsSaving(true);
    try {
      const res = await proponerAjusteAction({
        idConteo: conteoSeleccionado.idConteo,
        cantidadAjustar: Number(cantidadAjustarStr),
        motivo,
        observaciones,
      });
      if (!res.ok) {
        addToast('error', 'No se pudo proponer', res.message);
        setConfirmAjusteModal(false);
        return;
      }
      addToast('success', 'Ajuste enviado a revisión', res.message);
      setConfirmAjusteModal(false);
      setIdConteoSel('');
      setCantidadAjustarStr('');
      setMotivo('');
      setObservaciones('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAnular = async (idAjuste: number) => {
    setIsSaving(true);
    try {
      const res = await anularAjusteAction({ idAjuste });
      if (!res.ok) {
        addToast('error', 'Error', res.message);
        return;
      }
      addToast('info', 'Ajuste anulado', res.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleResolverAdmin = async (
    idAjuste: number,
    decision: 'APROBADO' | 'RECHAZADO',
  ) => {
    setIsSaving(true);
    try {
      const res = await resolverAjusteAction({ idAjuste, decision });
      if (!res.ok) {
        addToast('error', 'Error', res.message);
        return;
      }
      addToast(
        decision === 'APROBADO' ? 'success' : 'info',
        decision === 'APROBADO' ? 'Ajuste aprobado' : 'Ajuste rechazado',
        res.message,
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modulo-interactivo flex-1 flex flex-col">
      {/* Header */}
      <div className="px-8 pt-8 pb-6 border-b border-slate-200 bg-white">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">
          Conteos Físicos y Ajustes
        </h1>
      </div>

      <div className={`flex-1 p-8 grid ${esAdmin ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-2'} gap-8 overflow-auto`}>
        {/* Left: Ajustes & Conteos */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex gap-2">
              <button
                onClick={() => setTabLista('ajustes')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  tabLista === 'ajustes'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Ajustes de Inventario ({ajustes.length})
              </button>
              <button
                onClick={() => setTabLista('conteos')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  tabLista === 'conteos'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Registros de Conteo ({conteos.length})
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex-1 overflow-hidden flex flex-col">
            <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
              {tabLista === 'ajustes' ? (
                ajustes.length === 0 ? (
                  <div className="py-16 text-center">
                    <Scale className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-500 font-semibold">Sin propuestas de ajuste</p>
                  </div>
                ) : (
                  ajustes.map((aj) => (
                    <div key={aj.idAjuste} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {aj.marca} {aj.modelo}
                          </p>
                          <p className="text-xs font-mono text-slate-400">
                            {aj.codigoSKU} · Talla {aj.talla} · {aj.color}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Propuesto: {formatFecha(aj.fechaPropuesta)} · {aj.encargadoInventario}
                          </p>
                        </div>
                        <EstadoAjusteBadge estado={aj.estado} />
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          Ajuste:{' '}
                          <span
                            className={
                              aj.cantidadAjustar > 0 ? 'text-blue-700' : 'text-red-600'
                            }
                          >
                            {aj.cantidadAjustar > 0
                              ? `+${aj.cantidadAjustar}`
                              : aj.cantidadAjustar}
                          </span>
                        </span>
                        <span className="text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                          Motivo: {aj.motivo}
                        </span>
                        <span className="text-slate-400">
                          Conteo #{aj.idConteo} ({aj.stockLogicoConteo} → {aj.stockFisicoContado})
                        </span>
                      </div>

                      {aj.observaciones && (
                        <p className="text-xs text-slate-500 italic">{aj.observaciones}</p>
                      )}

                      {aj.resueltoPorAdmin && aj.fechaResolucion && (
                        <p className="text-[11px] text-slate-400">
                          Resuelto por {aj.resueltoPorAdmin} el {formatFecha(aj.fechaResolucion)}
                        </p>
                      )}

                      {aj.estado === 'PENDIENTE' && (
                        <div className="flex gap-2 pt-1">
                          {esAdmin && (
                            <>
                              <button
                                onClick={() => handleResolverAdmin(aj.idAjuste, 'APROBADO')}
                                disabled={isSaving}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Aprobar
                              </button>
                              <button
                                onClick={() => handleResolverAdmin(aj.idAjuste, 'RECHAZADO')}
                                disabled={isSaving}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" />
                                Rechazar
                              </button>
                            </>
                          )}
                          {esEncargadoInv && (
                            <button
                              onClick={() => handleAnular(aj.idAjuste)}
                              disabled={isSaving}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:opacity-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Anular propuesta
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )
              ) : conteos.length === 0 ? (
                <div className="py-16 text-center">
                  <ClipboardCheck className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                  <p className="text-slate-500 font-semibold">Sin conteos registrados</p>
                </div>
              ) : (
                conteos.map((c) => (
                  <div key={c.idConteo} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-slate-900">
                          {c.marca} {c.modelo}
                        </p>
                        <p className="text-xs font-mono text-slate-400">
                          Conteo #{c.idConteo} · {c.codigoSKU} · Talla {c.talla}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {formatFecha(c.fechaConteo)} · {c.encargadoInventario}
                        </p>
                      </div>
                      <DiscrepancyBadge diff={c.discrepancia} />
                    </div>
                    <div className="flex items-center gap-4 mt-2.5 text-xs text-slate-600">
                      <span>
                        Lógico conteo: <strong>{c.stockLogicoSistema}</strong>
                      </span>
                      <span>
                        Físico contado: <strong>{c.stockFisicoContado}</strong>
                      </span>
                      {c.discrepancia !== 0 && (
                        <span
                          className={`ml-auto text-[11px] font-semibold ${
                            c.tieneAjuste ? 'text-green-600' : 'text-amber-600'
                          }`}
                        >
                          {c.tieneAjuste ? 'Ajuste originado' : 'Pendiente de ajuste'}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: CU02 / CU03 or Admin Summary */}
        <div className={esAdmin ? 'hidden' : ''}>
          {esAdmin ? (
            <div className="space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                Revisión del Administrador
              </h2>
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
                <p className="text-sm text-slate-600">
                  Revisa las propuestas enviadas por el Encargado de Inventario. Al{' '}
                  <strong>aprobar</strong> un ajuste, el stock del producto y el Kardex se
                  actualizan automáticamente.
                </p>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-100">
                    <p className="text-2xl font-black text-amber-700">
                      {ajustes.filter((a) => a.estado === 'PENDIENTE').length}
                    </p>
                    <p className="text-xs font-semibold text-amber-800">Pendientes</p>
                  </div>
                  <div className="p-4 rounded-xl bg-green-50 border border-green-100">
                    <p className="text-2xl font-black text-green-700">
                      {ajustes.filter((a) => a.estado === 'APROBADO').length}
                    </p>
                    <p className="text-xs font-semibold text-green-800">Aprobados</p>
                  </div>
                  <div className="p-4 rounded-xl bg-red-50 border border-red-100">
                    <p className="text-2xl font-black text-red-700">
                      {ajustes.filter((a) => a.estado === 'RECHAZADO').length}
                    </p>
                    <p className="text-xs font-semibold text-red-800">Rechazados</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-100 border border-slate-200">
                    <p className="text-2xl font-black text-slate-700">
                      {ajustes.filter((a) => a.estado === 'ANULADO').length}
                    </p>
                    <p className="text-xs font-semibold text-slate-600">Anulados</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <button
                  onClick={() => setModoFormulario('conteo')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    modoFormulario === 'conteo'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  1. Registrar Conteo Físico
                </button>
                <button
                  onClick={() => setModoFormulario('ajuste')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    modoFormulario === 'ajuste'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  2. Proponer Ajuste ({conteosConDiscrepanciaPendiente.length})
                </button>
              </div>

              {modoFormulario === 'conteo' ? (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Buscar producto (código SKU / marca / modelo / talla)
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
                        value={busquedaProd}
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={mostrarResultadosProducto && busquedaProd.trim().length > 0}
                        aria-controls="productos-conteo-lista"
                        onFocus={() => setMostrarResultadosProducto(true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setMostrarResultadosProducto(false);
                        }}
                        onChange={(e) => {
                          setBusquedaProd(e.target.value);
                          setIdProductoSel('');
                          setConteoFisicoStr('');
                          setMostrarResultadosProducto(true);
                        }}
                        placeholder="Ej: AF1-43, Samba, 42..."
                        className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                      />
                      {mostrarResultadosProducto && busquedaProd.trim() && (
                        <div
                          id="productos-conteo-lista"
                          role="listbox"
                          aria-label="Productos coincidentes"
                          className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
                        >
                          {productosFiltrados.length > 0 ? productosFiltrados.slice(0, 8).map((p) => (
                            <button
                              key={p.idProducto}
                              type="button"
                              role="option"
                              aria-selected={String(p.idProducto) === idProductoSel}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setIdProductoSel(String(p.idProducto));
                                setBusquedaProd(p.codigoSKU);
                                setConteoFisicoStr('');
                                setMostrarResultadosProducto(false);
                              }}
                              className="flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
                            >
                              <span className="text-sm font-semibold text-slate-800">
                                {p.codigoSKU} · {p.marca} {p.modelo}
                              </span>
                              <span className="text-xs text-slate-500">Talla {p.talla} · {p.color} · Stock: {p.stockDisponible}</span>
                            </button>
                          )) : (
                            <p className="px-3 py-3 text-sm text-slate-500">No se encontraron productos con esa búsqueda.</p>
                          )}
                          {productosFiltrados.length > 8 && (
                            <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-400">
                              Hay {productosFiltrados.length} coincidencias. Escribe más para precisar la búsqueda.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {productoSeleccionado && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
                        <p className="text-xs text-slate-400 mb-1">Stock Lógico (Sistema)</p>
                        <p className="text-2xl font-black text-slate-900">
                          {productoSeleccionado.stockDisponible}
                        </p>
                        <p className="text-xs text-slate-400">pares</p>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                          Stock Físico Contado *
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={conteoFisicoStr}
                          onChange={(e) => setConteoFisicoStr(e.target.value)}
                          placeholder="0"
                          className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 text-center font-bold text-lg"
                        />
                      </div>
                    </div>
                  )}

                  {discrepanciaPreview !== null && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-xs font-semibold text-slate-600">
                        Discrepancia calculada:
                      </span>
                      <DiscrepancyBadge diff={discrepanciaPreview} />
                    </div>
                  )}

                  <button
                    onClick={handleValidarConteo}
                    disabled={!productoSeleccionado || conteoFisicoStr === ''}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors disabled:opacity-40"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    Guardar Conteo Físico
                  </button>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
                  {conteosConDiscrepanciaPendiente.length === 0 ? (
                    <div className="py-8 text-center">
                      <Scale className="w-10 h-10 text-slate-200 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-600">
                        No existen discrepancias pendientes
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Registra primero un conteo físico con diferencia de stock.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                          Conteo con Discrepancia Pendiente *
                        </label>
                        <select
                          value={idConteoSel}
                          onChange={(e) => handleSelectConteoParaAjuste(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 bg-white"
                        >
                          <option value="">Selecciona un conteo...</option>
                          {conteosConDiscrepanciaPendiente.map((c) => (
                            <option key={c.idConteo} value={c.idConteo}>
                              Conteo #{c.idConteo} — {c.codigoSKU} ({c.marca} {c.modelo} Talla{' '}
                              {c.talla}) · Dif:{' '}
                              {c.discrepancia > 0 ? `+${c.discrepancia}` : c.discrepancia}
                            </option>
                          ))}
                        </select>
                      </div>

                      {conteoSeleccionado && (
                        <>
                          {variacionPosterior && (
                            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-bold">
                                  El stock del sistema varió después del conteo
                                </p>
                                <p>
                                  Lógico al contar: {conteoSeleccionado.stockLogicoSistema} · Stock
                                  actual: {conteoSeleccionado.stockActualSistema}. Discrepancia
                                  recalculada:{' '}
                                  <strong>
                                    {discrepanciaRecalculada > 0
                                      ? `+${discrepanciaRecalculada}`
                                      : discrepanciaRecalculada}
                                  </strong>
                                  .
                                </p>
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                                Cantidad a Ajustar *
                              </label>
                              <input
                                type="number"
                                value={cantidadAjustarStr}
                                readOnly
                                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 font-bold text-center"
                              />
                              <p className="text-[11px] text-slate-400 mt-1">
                                Positivo (+) suma, negativo (-) resta
                              </p>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                                Motivo *
                              </label>
                              <select
                                value={motivo}
                                onChange={(e) => setMotivo(e.target.value)}
                                className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 bg-white"
                              >
                                <option value="">Selecciona motivo...</option>
                                {MOTIVOS_AJUSTE.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                              Observaciones
                            </label>
                            <textarea
                              value={observaciones}
                              onChange={(e) => setObservaciones(e.target.value)}
                              placeholder="Justificación o detalle del hallazgo..."
                              rows={2}
                              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 resize-none"
                            />
                          </div>

                          <button
                            onClick={handleValidarAjuste}
                            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors"
                          >
                            <Send className="w-4 h-4" />
                            Enviar Propuesta de Ajuste
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Confirm Conteo Modal (DA_CU02) */}
      {confirmConteoModal && productoSeleccionado && discrepanciaPreview !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isSaving && setConfirmConteoModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-black text-slate-900 mb-3">
              Confirmar Registro de Conteo
            </h3>
            <div className="space-y-2 text-sm text-slate-600 mb-5">
              <p>
                Producto:{' '}
                <strong className="text-slate-900">
                  {productoSeleccionado.codigoSKU} — {productoSeleccionado.marca}{' '}
                  {productoSeleccionado.modelo} (Talla {productoSeleccionado.talla})
                </strong>
              </p>
              <p>
                Stock Lógico: <strong>{productoSeleccionado.stockDisponible}</strong> · Físico
                Contado: <strong>{conteoFisicoNum}</strong>
              </p>
              <div className="pt-1">
                <DiscrepancyBadge diff={discrepanciaPreview} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmConteoModal(false)}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl"
              >
                Cancelar
              </button>
              <button
                onClick={handleGuardarConteo}
                disabled={isSaving}
                className="px-5 py-2 text-sm font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-700 disabled:opacity-50"
              >
                {isSaving ? 'Guardando...' : 'Confirmar Registro'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Ajuste Modal (DA_CU03) */}
      {confirmAjusteModal && conteoSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !isSaving && setConfirmAjusteModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-black text-slate-900 mb-3">
              Confirmar Propuesta de Ajuste
            </h3>
            <div className="space-y-2 text-sm text-slate-600 mb-5">
              <p>
                Conteo #{conteoSeleccionado.idConteo}:{' '}
                <strong className="text-slate-900">{conteoSeleccionado.codigoSKU}</strong>
              </p>
              <p>
                Cantidad a ajustar: <strong className="text-slate-900">{cantidadAjustarStr}</strong>
              </p>
              <p>
                Motivo: <strong className="text-slate-900">{motivo}</strong>
              </p>
              <p className="text-xs text-slate-400">
                Se generará en estado PENDIENTE para revisión del Administrador.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmAjusteModal(false)}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl"
              >
                Cancelar
              </button>
              <button
                onClick={handleGuardarAjuste}
                disabled={isSaving}
                className="px-5 py-2 text-sm font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-700 disabled:opacity-50"
              >
                {isSaving ? 'Enviando...' : 'Confirmar y Enviar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}
