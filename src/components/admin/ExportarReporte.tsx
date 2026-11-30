'use client';

import { useState } from 'react';
import { ChevronDown, Download, FileText } from 'lucide-react';

export default function ExportarReporte({
  onExcel,
  onPdf,
}: {
  onExcel: () => void;
  onPdf: () => void;
}) {
  const [abierto, setAbierto] = useState(false);

  const ejecutar = (accion: () => void) => {
    setAbierto(false);
    accion();
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setAbierto((actual) => !actual)}
        aria-haspopup="menu"
        aria-expanded={abierto}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800"
      >
        <Download className="h-4 w-4" />
        Exportar en Excel
        <ChevronDown className={`h-4 w-4 transition-transform ${abierto ? 'rotate-180' : ''}`} />
      </button>
      {abierto && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-2 min-w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          <button
            type="button"
            role="menuitem"
            onClick={() => ejecutar(onExcel)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
          >
            <Download className="h-4 w-4" /> Excel (.xlsx) <span className="ml-auto text-xs text-emerald-700">Predeterminado</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => ejecutar(onPdf)}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-4 w-4" /> PDF (.pdf)
          </button>
        </div>
      )}
    </div>
  );
}
