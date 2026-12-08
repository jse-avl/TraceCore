import ExcelJS from 'exceljs';

/** Genera el .xlsx con los mismos datos que el PDF (AC-40) y devuelve un Buffer. */
export async function generarExcel(informe) {
  const wb = new ExcelJS.Workbook();
  wb.created = new Date(informe.generado_en);

  const resumen = wb.addWorksheet('Resumen');
  resumen.columns = [{ header: 'Indicador', key: 'k', width: 28 }, { header: 'Valor', key: 'v', width: 16 }];
  resumen.addRows([
    { k: 'Total de envíos', v: informe.resumen.total_envios },
    { k: 'Entregados', v: informe.resumen.entregados },
    { k: 'Alertas', v: informe.resumen.total_alertas },
    ...Object.entries(informe.resumen.por_estado).map(([k, v]) => ({ k: `Estado ${k}`, v })),
  ]);
  resumen.getRow(1).font = { bold: true };

  const hoja = wb.addWorksheet('Envíos');
  hoja.columns = [
    { header: 'Código', key: 'codigo', width: 14 },
    { header: 'Cliente', key: 'cliente', width: 26 },
    { header: 'Ruta', key: 'ruta', width: 34 },
    { header: 'Estado', key: 'estado', width: 18 },
    { header: 'ETA', key: 'eta', width: 20, style: { numFmt: 'yyyy-mm-dd hh:mm' } },
    { header: 'Creado', key: 'creado_en', width: 20, style: { numFmt: 'yyyy-mm-dd hh:mm' } },
    { header: 'Alertas', key: 'alertas', width: 10 },
  ];
  hoja.addRows(informe.envios);
  hoja.getRow(1).font = { bold: true };
  hoja.views = [{ state: 'frozen', ySplit: 1 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
