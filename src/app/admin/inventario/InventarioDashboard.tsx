'use client';

import { useState } from 'react';
import {
  Search, Package, AlertTriangle, Layers, Activity,
  X, Eye, TrendingDown,
} from 'lucide-react';
import type { ModeloStock } from '@/types/stock';
import {
  stockTotal, estadoModelo, estadoTalla, contarTallasBajas,
} from '@/lib/stock-utils';
import { ToastContainer, useToast } from '@/components/admin/Toast';
import ExportarReporte from '@/components/admin/ExportarReporte';
import { descargarExcel, descargarPdf } from '@/lib/exportacion';

function StatusBadge({ status }: { status: 'EN_STOCK' | 'STOCK_BAJO' | 'AGOTADO' }) {
  const map = {
    EN_STOCK: { label: 'En Stock', cls: 'bg-green-100 text-green-700' },
    STOCK_BAJO: { label: 'Stock Bajo', cls: 'bg-amber-100 text-amber-700' },
    AGOTADO: { label: 'Agotado', cls: 'bg-red-100 text-red-700' },
  };
  const { label, cls } = map[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}

function FilterSelect({
  label,
  allLabel,
  value,
  onChange,
  options,
}: {
  label: string;
  allLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={`Filtrar por ${label}`}
      className="px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
    >
      <option value="">{allLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function KpiCard({ icon: Icon, label, value, sub, color }: {
  icon: React.ElementType; label: string; value: string | number; sub?: string; color: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500 font-medium">{label}</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
        </div>
        <div className={`p-2.5 rounded-lg ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

interface VariantModalProps {
  product: ModeloStock;
  onClose: () => void;
}

function VariantModal({ product, onClose }: VariantModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-400">{product.categoria}</p>
            <h2 className="text-lg font-black text-slate-900">{product.modelo}</h2>
            <p className="text-sm text-slate-500">{product.marca} · {product.color}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-6">
          <div>
            <p className="text-xs text-slate-400">Stock Total</p>
            <p className="font-bold text-slate-900">{stockTotal(product)} pares</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Tallas</p>
            <p className="font-bold text-slate-900">{product.tallas.length}</p>
          </div>
          <div className="ml-auto">
            <StatusBadge status={estadoModelo(product)} />
          </div>
        </div>

        {/* Tallas */}
        <div className="overflow-y-auto flex-1">
          <table className="w-full">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">Talla</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">SKU</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Stock</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Mín.</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {product.tallas.map((t) => {
                const ts = estadoTalla(t);
                return (
                  <tr key={t.productoId} className={`hover:bg-slate-50/50 ${t.stock === 0 ? 'opacity-60' : ''}`}>
                    <td className="px-6 py-3 font-bold text-slate-900 text-sm">{t.talla}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-500">{t.sku}</td>
                    <td className={`px-4 py-3 font-black text-sm ${t.stock === 0 ? 'text-red-500' : t.stock < t.stockMinimo ? 'text-amber-600' : 'text-green-600'}`}>
                      {t.stock}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-400">{t.stockMinimo}</td>
                    <td className="px-4 py-3"><StatusBadge status={ts} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

interface InventarioDashboardProps {
  modelos: ModeloStock[];
  movimientosHoy: number;
}

export default function InventarioDashboard({
  modelos,
  movimientosHoy,
}: InventarioDashboardProps) {
  const [search, setSearch] = useState('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [brandFilter, setBrandFilter] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sizeFilter, setSizeFilter] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<ModeloStock | null>(null);
  const { toasts, addToast, removeToast } = useToast();

  const totalStock = modelos.reduce((s, m) => s + stockTotal(m), 0);
  const tallasBajas = contarTallasBajas(modelos);

  const brands = [...new Set(modelos.map((m) => m.marca))].sort();
  const models = [...new Set(modelos.map((m) => m.modelo))].sort();
  const categories = [...new Set(modelos.map((m) => m.categoria))].sort();
  const sizes = [...new Set(modelos.flatMap((m) => m.tallas.map((t) => t.talla)))].sort(
    (a, b) => Number(a) - Number(b),
  );

  const filtered = modelos.filter((m) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      m.modelo.toLowerCase().includes(q) ||
      m.marca.toLowerCase().includes(q) ||
      m.tallas.some((t) => t.sku.toLowerCase().includes(q));
    const status = estadoModelo(m);
    const matchLow =
      !showLowStockOnly || status === 'STOCK_BAJO' || status === 'AGOTADO';
    const matchBrand = !brandFilter || m.marca === brandFilter;
    const matchModel = !modelFilter || m.modelo === modelFilter;
    const matchCategory = !categoryFilter || m.categoria === categoryFilter;
    const matchSize = !sizeFilter || m.tallas.some((t) => t.talla === sizeFilter);
    return (
      matchSearch && matchLow && matchBrand && matchModel && matchCategory && matchSize
    );
  });

  const filasReporte = filtered.flatMap((m) => m.tallas.map((t) => ({
    marca: m.marca,
    modelo: m.modelo,
    color: m.color,
    categoria: m.categoria,
    sku: t.sku,
    talla: t.talla,
    stock: t.stock,
    minimo: t.stockMinimo,
    estado: estadoTalla(t) === 'EN_STOCK' ? 'En stock' : estadoTalla(t) === 'AGOTADO' ? 'Agotado' : 'Stock bajo',
  })));
  const filtrosReporte = [
    search && `Búsqueda: ${search}`,
    brandFilter && `Marca: ${brandFilter}`,
    modelFilter && `Modelo: ${modelFilter}`,
    categoryFilter && `Categoría: ${categoryFilter}`,
    sizeFilter && `Talla: ${sizeFilter}`,
    showLowStockOnly && 'Solo stock bajo y agotado',
  ].filter(Boolean).join(' · ') || 'Sin filtros';

  const handleExportarExcel = () => {
    if (filasReporte.length === 0) {
      addToast('warning', 'Sin datos', 'No hay productos filtrados para exportar.');
      return;
    }
    descargarExcel('reporte-inventario', 'Future Visions | Reporte de inventario', 'Existencias actuales detalladas por SKU y talla', filtrosReporte,
      encabezadosReporte, filasReporteExcel);
    addToast('success', 'Reporte Excel descargado', `Se exportaron ${filasReporte.length} producto(s) en formato XLSX.`);
  };

  const encabezadosReporte = ['Marca', 'Modelo', 'Color', 'Categoría', 'SKU', 'Talla', 'Stock disponible', 'Stock mínimo', 'Estado'];
  const filasReporteExcel = filasReporte.map((f) => [f.marca, f.modelo, f.color, f.categoria, f.sku, f.talla, f.stock, f.minimo, f.estado]);

  const handleExportarPdf = () => {
    if (filasReporte.length === 0) {
      addToast('warning', 'Sin datos', 'No hay productos filtrados para generar el reporte.');
      return;
    }
    descargarPdf('reporte-inventario', 'Future Visions | Reporte de inventario', 'Existencias actuales detalladas por SKU y talla', filtrosReporte,
      encabezadosReporte, filasReporteExcel);
    addToast('success', 'Reporte PDF descargado', `Se exportaron ${filasReporte.length} producto(s) en formato PDF.`);
  };

  return (
    <div className="modulo-interactivo flex-1 p-8">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Stock Central</h1>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <KpiCard
          icon={Package}
          label="Stock Total"
          value={totalStock}
          sub="Pares en todos los modelos"
          color="bg-blue-50 text-blue-500"
        />
        <KpiCard
          icon={AlertTriangle}
          label="Stock Bajo / Agotado"
          value={tallasBajas}
          sub="Tallas por debajo del mínimo"
          color="bg-amber-50 text-amber-500"
        />
        <KpiCard
          icon={Layers}
          label="Modelos"
          value={modelos.length}
          sub="Modelos distintos en inventario"
          color="bg-green-50 text-green-500"
        />
        <KpiCard
          icon={Activity}
          label="Movimientos Hoy"
          value={movimientosHoy}
          sub="Ingresos, salidas y ajustes del día"
          color="bg-purple-50 text-purple-500"
        />
      </div>

      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <p className="text-sm font-bold text-slate-900">Exportar reporte</p>
          <p className="mt-0.5 text-xs text-slate-500">Se exportarán los productos y tallas que coinciden con los filtros actuales.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportarReporte onExcel={handleExportarExcel} onPdf={handleExportarPdf} />
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
        {/* Toolbar */}
        <div className="flex items-center gap-3 p-5 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por SKU, producto o marca..."
              className="w-full pl-9 pr-8 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            onClick={() => setShowLowStockOnly(!showLowStockOnly)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border transition-all ${
              showLowStockOnly
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <TrendingDown className="w-4 h-4" />
            Solo Stock Bajo
          </button>

          <div className="ml-auto text-xs text-slate-400">
            {filtered.length} modelo{filtered.length !== 1 ? 's' : ''}
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50/50">
          <FilterSelect
            label="marca"
            allLabel="Todas las marcas"
            value={brandFilter}
            onChange={setBrandFilter}
            options={brands.map((b) => ({ value: b, label: b }))}
          />
          <FilterSelect
            label="modelo"
            allLabel="Todos los modelos"
            value={modelFilter}
            onChange={setModelFilter}
            options={models.map((m) => ({ value: m, label: m }))}
          />
          <FilterSelect
            label="categoría"
            allLabel="Todas las categorías"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={categories.map((c) => ({ value: c, label: c }))}
          />
          <FilterSelect
            label="talla"
            allLabel="Todas las tallas"
            value={sizeFilter}
            onChange={setSizeFilter}
            options={sizes.map((s) => ({ value: s, label: `Talla ${s}` }))}
          />
        </div>

        {/* Table */}
        {filtered.length > 0 ? (
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">Producto</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Marca</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Color</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Categoría</th>
                <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Stock Total</th>
                <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider px-4 py-3">Estado</th>
                <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wider px-6 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((product) => {
                const stock = stockTotal(product);
                const status = estadoModelo(product);
                return (
                  <tr key={product.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-sm text-slate-900">{product.modelo}</p>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-600">{product.marca}</td>
                    <td className="px-4 py-4 text-sm text-slate-500">{product.color}</td>
                    <td className="px-4 py-4 text-sm text-slate-500">{product.categoria}</td>
                    <td className="px-4 py-4 text-right">
                      <span className={`font-black text-sm ${
                        status === 'AGOTADO' ? 'text-red-500' : status === 'STOCK_BAJO' ? 'text-amber-600' : 'text-slate-900'
                      }`}>
                        {stock}
                      </span>
                    </td>
                    <td className="px-4 py-4"><StatusBadge status={status} /></td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setSelectedProduct(product)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Ver detalle
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="py-16 text-center">
            <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 font-semibold">No se encontraron productos</p>
            <p className="text-slate-400 text-sm mt-1">Ajusta los filtros de búsqueda</p>
          </div>
        )}
      </div>

      {/* Modal */}
      {selectedProduct && (
        <VariantModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
}
