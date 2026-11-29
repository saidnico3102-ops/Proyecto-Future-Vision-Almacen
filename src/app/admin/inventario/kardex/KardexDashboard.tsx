'use client';

import { useState, useMemo } from 'react';
import { Search, Download, FileText, X, ArrowRight } from 'lucide-react';
import type { TipoMovimiento } from '@/types/almacen';
import type { MovimientoKardex } from '@/lib/kardex';
import { ToastContainer, useToast } from '@/components/admin/Toast';

const MOVEMENT_LABELS: Record<TipoMovimiento, { label: string; cls: string; sign: string }> = {
  INGRESO: { label: 'Ingreso', cls: 'bg-blue-100 text-blue-700', sign: '+' },
  SALIDA: { label: 'Salida', cls: 'bg-red-100 text-red-700', sign: '-' },
  AJUSTE_POSITIVO: { label: 'Ajuste +', cls: 'bg-green-100 text-green-700', sign: '+' },
  AJUSTE_NEGATIVO: { label: 'Ajuste -', cls: 'bg-orange-100 text-orange-700', sign: '-' },
};

const MOVEMENT_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Todos los movimientos' },
  { value: 'INGRESO', label: 'Ingresos' },
  { value: 'SALIDA', label: 'Salidas' },
  { value: 'AJUSTE_POSITIVO', label: 'Ajustes Positivos' },
  { value: 'AJUSTE_NEGATIVO', label: 'Ajustes Negativos' },
];

function formatearFechaHora(iso: string): string {
  return new Date(iso).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escaparCsv(valor: string | number): string {
  const texto = String(valor ?? '');
  if (/[",\n\r]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

export default function KardexDashboard({
  movimientos,
}: {
  movimientos: MovimientoKardex[];
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const { toasts, addToast, removeToast } = useToast();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movimientos.filter((m) => {
      const matchSearch =
        !q ||
        m.codigoSKU.toLowerCase().includes(q) ||
        m.modelo.toLowerCase().includes(q) ||
        m.marca.toLowerCase().includes(q) ||
        m.documentoReferencia.toLowerCase().includes(q);
      const matchType = !typeFilter || m.tipoMovimiento === typeFilter;
      return matchSearch && matchType;
    });
  }, [movimientos, search, typeFilter]);

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      addToast('warning', 'Sin datos', 'No hay movimientos filtrados para exportar.');
      return;
    }

    const encabezados = [
      'ID Movimiento',
      'Fecha y Hora',
      'SKU',
      'Marca',
      'Modelo',
      'Color',
      'Talla',
      'Tipo de Movimiento',
      'Cantidad',
      'Stock Anterior',
      'Stock Resultante',
      'Documento Referencia',
    ];

    const filas = filtered.map((m) => [
      m.idMovimiento,
      formatearFechaHora(m.fechaHora),
      m.codigoSKU,
      m.marca,
      m.modelo,
      m.color,
      m.talla,
      MOVEMENT_LABELS[m.tipoMovimiento].label,
      m.cantidad,
      m.stockAnterior,
      m.stockResultante,
      m.documentoReferencia,
    ]);

    const contenido = [
      encabezados.map(escaparCsv).join(','),
      ...filas.map((f) => f.map(escaparCsv).join(',')),
    ].join('\r\n');

    const blob = new Blob([`\uFEFF${contenido}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `kardex-inventario-${new Date().toISOString().slice(0, 10)}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);

    addToast('success', 'CSV descargado', `Se exportaron ${filtered.length} movimiento(s).`);
  };

  return (
    <div className="flex-1 p-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Kardex de Inventario</h1>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-50 transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors"
          >
            <FileText className="w-4 h-4" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Summary Chips */}
      <div className="flex flex-wrap gap-3 mb-6">
        {(['INGRESO', 'SALIDA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO'] as TipoMovimiento[]).map(
          (type) => {
            const count = movimientos.filter((m) => m.tipoMovimiento === type).length;
            const { label, cls } = MOVEMENT_LABELS[type];
            return (
              <div
                key={type}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${cls}`}
              >
                <span>{label}</span>
                <span className="font-black">{count}</span>
              </div>
            );
          },
        )}
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
        {/* Filters */}
        <div className="flex items-center gap-3 p-5 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar SKU, modelo, marca o documento..."
              className="w-full pl-9 pr-8 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filtrar por tipo de movimiento"
            className="px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 bg-white text-slate-700 cursor-pointer"
          >
            {MOVEMENT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <div className="ml-auto text-xs text-slate-400">{filtered.length} registros</div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3 whitespace-nowrap">
                  Fecha
                </th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">
                  SKU / Producto
                </th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">
                  Talla
                </th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">
                  Tipo
                </th>
                <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">
                  Cantidad
                </th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">
                  Stock
                </th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">
                  Documento
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => {
                const { label, cls, sign } = MOVEMENT_LABELS[m.tipoMovimiento];
                const isPositive = sign === '+';
                return (
                  <tr key={m.idMovimiento} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 text-xs text-slate-500 whitespace-nowrap">
                      {formatearFechaHora(m.fechaHora)}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-sm text-slate-900">
                        {m.marca} {m.modelo}
                      </p>
                      <p className="text-xs font-mono text-slate-400">
                        {m.codigoSKU} · {m.color}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-600 whitespace-nowrap">
                      Talla {m.talla}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cls}`}
                      >
                        {label}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-4 text-right font-black text-sm ${
                        isPositive ? 'text-green-600' : 'text-red-500'
                      }`}
                    >
                      {sign}
                      {m.cantidad}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5 text-sm text-slate-600">
                        <span className="text-slate-400">{m.stockAnterior}</span>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span
                          className={`font-bold ${
                            isPositive ? 'text-green-600' : 'text-red-500'
                          }`}
                        >
                          {m.stockResultante}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">
                        {m.documentoReferencia}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="py-16 text-center">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-semibold">Sin registros</p>
            <p className="text-slate-400 text-sm mt-1">Ajusta los filtros de búsqueda</p>
          </div>
        )}
      </div>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}
