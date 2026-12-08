import PDFDocument from 'pdfkit';

const COLUMNAS = [
  ['Código', 'codigo', 70], ['Cliente', 'cliente', 110], ['Ruta', 'ruta', 130],
  ['Estado', 'estado', 80], ['ETA', 'eta', 90], ['Alertas', 'alertas', 40],
];

const fmt = (v) => (v instanceof Date ? v.toISOString().slice(0, 16).replace('T', ' ') : v == null ? '—' : String(v));

/** Genera el PDF del informe (AC-39) y devuelve un Buffer. */
export function generarPdf(informe) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: 'Informe TraceCore' } });
    const partes = [];
    doc.on('data', (p) => partes.push(p));
    doc.on('end', () => resolve(Buffer.concat(partes)));
    doc.on('error', reject);

    doc.fontSize(18).text('Informe de envíos · TraceCore');
    doc.moveDown(0.3).fontSize(9).fillColor('#555').text(`Generado: ${informe.generado_en}`);
    const f = informe.filtros;
    doc.text(`Filtros: desde ${f.desde ?? '—'} · hasta ${f.hasta ?? '—'} · ruta ${f.ruta ?? 'todas'} · cliente ${f.cliente ?? 'todos'}`);
    doc.fillColor('#000').moveDown();

    const r = informe.resumen;
    doc.fontSize(12).text('Resumen');
    doc.fontSize(10)
      .text(`Total de envíos: ${r.total_envios}`)
      .text(`Entregados: ${r.entregados}`)
      .text(`Alertas: ${r.total_alertas}`);
    for (const [estado, n] of Object.entries(r.por_estado)) doc.text(`  ${estado}: ${n}`);
    doc.moveDown();

    const x0 = doc.page.margins.left;
    const fila = (valores, negrita) => {
      if (doc.y > doc.page.height - 70) doc.addPage();
      const y = doc.y;
      let x = x0;
      doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
      valores.forEach((v, i) => {
        doc.text(v, x, y, { width: COLUMNAS[i][2] - 4, lineBreak: false, ellipsis: true });
        x += COLUMNAS[i][2];
      });
      doc.y = y + 14;
      doc.x = x0;
    };
    fila(COLUMNAS.map((c) => c[0]), true);
    for (const e of informe.envios) fila(COLUMNAS.map((c) => fmt(e[c[1]])), false);
    if (informe.envios.length === 0) doc.font('Helvetica').text('Sin envíos para los filtros indicados.');
    doc.end();
  });
}
