type ValorExcel = string | number;

function escaparXml(valor: string): string {
  return valor.replace(/[&<>"']/g, (caracter) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  })[caracter] ?? caracter);
}

function referenciaColumna(numero: number): string {
  let resultado = '';
  for (let n = numero; n > 0; n = Math.floor((n - 1) / 26)) {
    resultado = String.fromCharCode(65 + ((n - 1) % 26)) + resultado;
  }
  return resultado;
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function unirBytes(partes: Uint8Array[]): Uint8Array {
  const resultado = new Uint8Array(partes.reduce((total, parte) => total + parte.length, 0));
  let offset = 0;
  for (const parte of partes) {
    resultado.set(parte, offset);
    offset += parte.length;
  }
  return resultado;
}

function crearZip(archivos: { nombre: string; contenido: string }[]): Blob {
  const encoder = new TextEncoder();
  const locales: Uint8Array[] = [];
  const centrales: Uint8Array[] = [];
  let offset = 0;
  const fecha = new Date();
  const horaZip = (fecha.getHours() << 11) | (fecha.getMinutes() << 5) | Math.floor(fecha.getSeconds() / 2);
  const fechaZip = ((fecha.getFullYear() - 1980) << 9) | ((fecha.getMonth() + 1) << 5) | fecha.getDate();

  for (const archivo of archivos) {
    const nombre = encoder.encode(archivo.nombre);
    const contenido = encoder.encode(archivo.contenido);
    const crc = crc32(contenido);
    const local = new Uint8Array(30 + nombre.length + contenido.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint16(10, horaZip, true); lv.setUint16(12, fechaZip, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, contenido.length, true); lv.setUint32(22, contenido.length, true);
    lv.setUint16(26, nombre.length, true); lv.setUint16(28, 0, true);
    local.set(nombre, 30); local.set(contenido, 30 + nombre.length);
    locales.push(local);

    const central = new Uint8Array(46 + nombre.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, horaZip, true);
    cv.setUint16(14, fechaZip, true); cv.setUint32(16, crc, true); cv.setUint32(20, contenido.length, true);
    cv.setUint32(24, contenido.length, true); cv.setUint16(28, nombre.length, true); cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true); cv.setUint16(34, 0, true); cv.setUint32(36, 0, true); cv.setUint32(42, offset, true);
    central.set(nombre, 46); centrales.push(central);
    offset += local.length;
  }

  const directorio = unirBytes(centrales);
  const fin = new Uint8Array(22);
  const fv = new DataView(fin.buffer);
  fv.setUint32(0, 0x06054b50, true); fv.setUint16(8, archivos.length, true); fv.setUint16(10, archivos.length, true);
  fv.setUint32(12, directorio.length, true); fv.setUint32(16, offset, true); fv.setUint16(20, 0, true);
  const bytes = unirBytes([...locales, directorio, fin]);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function crearCelda(valor: ValorExcel, fila: number, columna: number): string {
  const ref = `${referenciaColumna(columna)}${fila}`;
  const esNumero = typeof valor === 'number' && Number.isFinite(valor);
  const estilo = fila === 5 ? 1 : esNumero ? (fila % 2 === 0 ? 4 : 3) : (fila % 2 === 0 ? 3 : 2);
  if (esNumero) return `<c r="${ref}" s="${estilo}"><v>${valor}</v></c>`;
  return `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escaparXml(String(valor ?? ''))}</t></is></c>`;
}

export function descargarExcel(
  nombreBase: string,
  titulo: string,
  subtitulo: string,
  filtros: string,
  encabezados: string[],
  filas: ValorExcel[][],
): void {
  const columnas = encabezados.length;
  const ultimaColumna = referenciaColumna(columnas);
  const filasXml = [
    `<row r="1" ht="30" customHeight="1"><c r="A1" s="5" t="inlineStr"><is><t>${escaparXml(titulo)}</t></is></c></row>`,
    `<row r="2" ht="22" customHeight="1"><c r="A2" s="6" t="inlineStr"><is><t>${escaparXml(subtitulo)}</t></is></c></row>`,
    `<row r="3"><c r="A3" s="7" t="inlineStr"><is><t>${escaparXml(`Generado: ${fechaReporte()} | Filtros: ${filtros} | Registros: ${filas.length}`)}</t></is></c></row>`,
    '<row r="4"/>',
    `<row r="5" ht="28" customHeight="1">${encabezados.map((valor, indice) => crearCelda(valor, 5, indice + 1)).join('')}</row>`,
    ...filas.map((fila, indice) => `<row r="${indice + 6}">${fila.map((valor, columna) => crearCelda(valor, indice + 6, columna + 1)).join('')}</row>`),
  ].join('');
  const anchos = encabezados.map((tituloColumna, indice) => {
    const maximo = Math.max(tituloColumna.length, ...filas.slice(0, 100).map((fila) => String(fila[indice] ?? '').length));
    return `<col min="${indice + 1}" max="${indice + 1}" width="${Math.min(Math.max(maximo + 3, 12), 34)}" customWidth="1"/>`;
  }).join('');
  const xmlSheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><dimension ref="A1:${ultimaColumna}${filas.length + 5}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos}</cols><sheetData>${filasXml}</sheetData><autoFilter ref="A5:${ultimaColumna}${filas.length + 5}"/><mergeCells count="3"><mergeCell ref="A1:${ultimaColumna}1"/><mergeCell ref="A2:${ultimaColumna}2"/><mergeCell ref="A3:${ultimaColumna}3"/></mergeCells><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="10"/><name val="Aptos"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Aptos"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="18"/><name val="Aptos Display"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFD7DEE8"/></left><right style="thin"><color rgb="FFD7DEE8"/></right><top style="thin"><color rgb="FFD7DEE8"/></top><bottom style="thin"><color rgb="FFD7DEE8"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="4" borderId="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs></styleSheet>`;
  const libro = crearZip([
    { nombre: '[Content_Types].xml', contenido: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { nombre: '_rels/.rels', contenido: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { nombre: 'xl/workbook.xml', contenido: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Reporte" sheetId="1" r:id="rId1"/></sheets></workbook>' },
    { nombre: 'xl/_rels/workbook.xml.rels', contenido: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { nombre: 'xl/worksheets/sheet1.xml', contenido: xmlSheet },
    { nombre: 'xl/styles.xml', contenido: estilos },
  ]);
  const url = URL.createObjectURL(libro);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${nombreBase}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  enlace.click();
  URL.revokeObjectURL(url);
}

export function fechaReporte(): string {
  return new Date().toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
}

function textoWinAnsi(texto: string): string {
  const bytes: number[] = [];
  for (const caracter of texto) {
    const codigo = caracter.codePointAt(0) ?? 63;
    if (codigo <= 0xff) bytes.push(codigo);
    else if (codigo === 0x20ac) bytes.push(0x80);
    else if (codigo === 0x201a) bytes.push(0x82);
    else if (codigo === 0x201e) bytes.push(0x84);
    else if (codigo === 0x2026) bytes.push(0x85);
    else if (codigo === 0x2018) bytes.push(0x91);
    else if (codigo === 0x2019) bytes.push(0x92);
    else if (codigo === 0x201c) bytes.push(0x93);
    else if (codigo === 0x201d) bytes.push(0x94);
    else if (codigo === 0x2022) bytes.push(0x95);
    else if (codigo === 0x2013) bytes.push(0x96);
    else if (codigo === 0x2014) bytes.push(0x97);
    else bytes.push(63);
  }
  return bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function limitarTexto(texto: string, maximo: number): string {
  const limpio = texto.replace(/[\r\n\t]+/g, ' ');
  return limpio.length > maximo ? `${limpio.slice(0, maximo - 1)}…` : limpio;
}

export function descargarPdf(
  nombreBase: string,
  titulo: string,
  subtitulo: string,
  filtros: string,
  encabezados: string[],
  filas: ValorExcel[][],
): void {
  const anchoPagina = 842;
  const altoPagina = 595;
  const margen = 28;
  const anchoTabla = anchoPagina - margen * 2;
  const pesos = encabezados.map((encabezado, indice) => Math.max(
    encabezado.length,
    ...filas.slice(0, 100).map((fila) => String(fila[indice] ?? '').length),
  ));
  const sumaPesos = pesos.reduce((total, peso) => total + Math.min(peso, 34), 0);
  const anchos = pesos.map((peso) => (Math.min(peso, 34) / sumaPesos) * anchoTabla);
  const altoFila = 21;
  const filasPorPagina = 19;
  const paginas = Math.max(1, Math.ceil(filas.length / filasPorPagina));
  const streams: string[] = [];

  for (let pagina = 0; pagina < paginas; pagina += 1) {
    const comandos: string[] = [];
    const dibujarTexto = (x: number, y: number, texto: string, tamano: number, color: string) => {
      comandos.push(`BT /F1 ${tamano} Tf ${color} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm <${textoWinAnsi(texto)}> Tj ET`);
    };
    const dibujarRect = (x: number, y: number, ancho: number, alto: number, color: string) => {
      comandos.push(`${color} rg ${x.toFixed(2)} ${y.toFixed(2)} ${ancho.toFixed(2)} ${alto.toFixed(2)} re f`);
    };

    dibujarRect(0, 0, anchoPagina, altoPagina, '1 1 1');
    dibujarRect(0, altoPagina - 74, anchoPagina, 74, '0.09 0.21 0.36');
    dibujarTexto(margen, altoPagina - 34, limitarTexto(titulo, 74), 18, '1 1 1');
    dibujarTexto(margen, altoPagina - 55, limitarTexto(subtitulo, 110), 9, '0.88 0.92 0.97');
    dibujarTexto(margen, altoPagina - 92, limitarTexto(`Generado: ${fechaReporte()}  |  Registros: ${filas.length}`, 120), 8, '0.2 0.25 0.32');
    dibujarTexto(margen, altoPagina - 106, limitarTexto(`Filtros: ${filtros}`, 145), 8, '0.2 0.25 0.32');
    dibujarTexto(anchoPagina - 84, altoPagina - 92, `Página ${pagina + 1} de ${paginas}`, 8, '0.2 0.25 0.32');

    let x = margen;
    const yEncabezado = altoPagina - 142;
    for (let columna = 0; columna < encabezados.length; columna += 1) {
      dibujarRect(x, yEncabezado, anchos[columna], altoFila, '0.12 0.31 0.52');
      dibujarTexto(x + 4, yEncabezado + 7, limitarTexto(encabezados[columna], Math.max(8, Math.floor(anchos[columna] / 4.6))), 7, '1 1 1');
      x += anchos[columna];
    }

    const inicio = pagina * filasPorPagina;
    const filasPagina = filas.slice(inicio, inicio + filasPorPagina);
    filasPagina.forEach((fila, indiceFila) => {
      const y = yEncabezado - (indiceFila + 1) * altoFila;
      dibujarRect(margen, y, anchoTabla, altoFila, indiceFila % 2 === 0 ? '0.95 0.97 0.99' : '1 1 1');
      let xCelda = margen;
      fila.forEach((valor, indiceColumna) => {
        const maxCaracteres = Math.max(5, Math.floor((anchos[indiceColumna] - 8) / 4.4));
        dibujarTexto(xCelda + 4, y + 7, limitarTexto(String(valor ?? ''), maxCaracteres), 7, '0.12 0.16 0.22');
        comandos.push(`0.82 0.86 0.90 RG 0.35 w ${xCelda.toFixed(2)} ${y.toFixed(2)} m ${(xCelda + anchos[indiceColumna]).toFixed(2)} ${y.toFixed(2)} l S`);
        xCelda += anchos[indiceColumna];
      });
    });
    dibujarTexto(margen, 20, 'Future Visions  |  Reporte generado desde el sistema de almacén', 7, '0.4 0.45 0.52');
    streams.push(comandos.join('\n'));
  }

  const objetos: string[] = [];
  const paginasRefs = streams.map((_, indice) => `${4 + indice * 2} 0 R`).join(' ');
  objetos.push('<< /Type /Catalog /Pages 2 0 R >>');
  objetos.push(`<< /Type /Pages /Kids [${paginasRefs}] /Count ${streams.length} >>`);
  objetos.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  streams.forEach((stream, indice) => {
    const idPagina = 4 + indice * 2;
    const idStream = idPagina + 1;
    const contenido = `${stream}\n`;
    objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${anchoPagina} ${altoPagina}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${idStream} 0 R >>`);
    objetos.push(`<< /Length ${new TextEncoder().encode(contenido).length} >>\nstream\n${contenido}endstream`);
  });

  let documento = '%PDF-1.4\n';
  const offsets = [0];
  objetos.forEach((objeto, indice) => {
    offsets.push(new TextEncoder().encode(documento).length);
    documento += `${indice + 1} 0 obj\n${objeto}\nendobj\n`;
  });
  const xref = new TextEncoder().encode(documento).length;
  documento += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) documento += `${String(offset).padStart(10, '0')} 00000 n \n`;
  documento += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  const archivo = new Blob([documento], { type: 'application/pdf' });
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${nombreBase}-${new Date().toISOString().slice(0, 10)}.pdf`;
  enlace.click();
  URL.revokeObjectURL(url);
}
