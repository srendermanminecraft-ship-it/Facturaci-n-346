import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { InvoiceDraft, InvoiceSettings } from '../types/invoice';
import { buildExportFileName, buildWarrantyFootnote, calculateInvoiceTotals, calculateRowValues, formatDisplayDate, getPrintableRows } from '../utils/formatters';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

export async function exportInvoiceToExcel(draft: InvoiceDraft, settings: InvoiceSettings): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(draft.docType === 'factura' ? 'Factura' : 'Cotización', {
    pageSetup: {
      paperSize: 1 as ExcelJS.PaperSize,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 1.15, right: 1.15, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });
  const hasItbis = draft.itbisEnabled;
  const lastColLetter = hasItbis ? 'F' : 'E';
  const currencyFmt = draft.currency === 'USD' ? '"US$"#,##0.00' : '"$"#,##0.00';

  ws.columns = hasItbis
    ? [{ width: 12 }, { width: 31 }, { width: 9 }, { width: 12 }, { width: 13 }, { width: 12 }]
    : [{ width: 12 }, { width: 34 }, { width: 9 }, { width: 13 }, { width: 14 }];

  ws.mergeCells('B1:D1');
  ws.getCell('B1').value = settings.business_name;
  ws.getCell('B1').font = { name: 'Century Gothic', size: 15, bold: true };
  ws.getCell('B1').alignment = { horizontal: 'center', vertical: 'middle' };

  ws.mergeCells('B2:D2');
  ws.getCell('B2').value = draft.docTitle;
  ws.getCell('B2').font = { name: 'Times New Roman', size: 11 };
  ws.getCell('B2').alignment = { horizontal: 'center', vertical: 'middle' };

  const metaCol = hasItbis ? 'F' : 'E';
  ws.getCell(`${metaCol}1`).value = `Fecha: ${formatDisplayDate(draft.issueDate)}`;
  ws.getCell(`${metaCol}1`).font = { name: 'Times New Roman', size: 10, bold: true };
  ws.getCell(`${metaCol}1`).alignment = { horizontal: 'right' };

  ws.getCell(`${metaCol}3`).value = `No: ${draft.docNumber}`;
  ws.getCell(`${metaCol}3`).font = { name: 'Times New Roman', size: 10, bold: true };
  ws.getCell(`${metaCol}3`).alignment = { horizontal: 'right' };

  if (draft.ncfEnabled) {
    ws.getCell(`${metaCol}4`).value = `NCF: ${draft.ncfNumber}`;
    ws.getCell(`${metaCol}4`).font = { name: 'Times New Roman', size: 9, bold: true };
    ws.getCell(`${metaCol}4`).alignment = { horizontal: 'right' };
  }

  let currentRow = 5;
  ws.getRow(currentRow).height = 35;
  ws.mergeCells(`A${currentRow}:B${currentRow}`);
  ws.getCell(`A${currentRow}`).value = `Nombre/s: ${draft.clientName}`;
  ws.getCell(`A${currentRow}`).font = { name: 'Times New Roman', size: 10, bold: true };
  ws.getCell(`A${currentRow}`).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  ws.mergeCells(`C${currentRow}:${lastColLetter}${currentRow}`);
  ws.getCell(`C${currentRow}`).value = `Dirección: ${draft.clientAddress.trim() || 'N/A'}`;
  ws.getCell(`C${currentRow}`).font = { name: 'Times New Roman', size: 10, bold: true };
  ws.getCell(`C${currentRow}`).alignment = { horizontal: 'left', vertical: 'top', wrapText: true };
  for (let c = 1; c <= (hasItbis ? 6 : 5); c++) ws.getRow(currentRow).getCell(c).border = THIN_BORDER;

  currentRow++;
  const cMark = draft.saleCondition === 'contado' ? '☑' : '☐';
  const dMark = draft.saleCondition === 'deposito' ? '☑' : '☐';
  const crMark = draft.saleCondition === 'credito' ? '☑' : '☐';
  ws.getCell(`A${currentRow}`).value = 'Cond. De venta';
  ws.getCell(`A${currentRow}`).font = { name: 'Times New Roman', size: 10, bold: true };
  ws.getCell(`B${currentRow}`).value = `Contado ${cMark}    Depósito ${dMark}    Crédito ${crMark}`;
  ws.getCell(`B${currentRow}`).font = { name: 'Times New Roman', size: 10, bold: true };
  ws.mergeCells(`C${currentRow}:${lastColLetter}${currentRow}`);
  ws.getCell(`C${currentRow}`).value = `No: ${draft.saleRef || ''}`;
  ws.getCell(`C${currentRow}`).font = { name: 'Times New Roman', size: 10, bold: true };
  for (let c = 1; c <= (hasItbis ? 6 : 5); c++) ws.getRow(currentRow).getCell(c).border = THIN_BORDER;

  currentRow += 2;
  ws.mergeCells(`A${currentRow}:${lastColLetter}${currentRow}`);
  ws.getCell(`A${currentRow}`).value = `Precios en ${draft.currency} $`;
  ws.getCell(`A${currentRow}`).font = { name: 'Times New Roman', size: 10 };
  ws.getCell(`A${currentRow}`).alignment = { horizontal: 'center' };

  currentRow++;
  const headers = hasItbis ? ['Código:', 'Descripción:', 'Cant.', 'Precio:', 'Subtotal:', 'ITBIS'] : ['Código:', 'Descripción:', 'Cant.', 'Precio:', 'Subtotal:'];
  const headerRow = ws.getRow(currentRow);
  headerRow.height = 24;
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: 'Times New Roman', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC0C0C0' } };
    cell.border = THIN_BORDER;
  });

  const rows = getPrintableRows(draft.items);
  const firstDataRow = currentRow + 1;
  for (const item of rows) {
    currentRow++;
    const r = ws.getRow(currentRow);
    const isDetail = item.rowType === 'detail';
    r.height = isDetail ? 18 : 26;
    if (item.rowType === 'divider') {
      ws.mergeCells(`A${currentRow}:${lastColLetter}${currentRow}`);
      r.height = 9.5;
      for (let c = 1; c <= (hasItbis ? 6 : 5); c++) {
        r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };
        r.getCell(c).border = THIN_BORDER;
      }
      continue;
    }
    const isBlank = item.description.trim() === '' && item.code.trim() === '' && item.unitPrice === 0;
    const vals = calculateRowValues(item, hasItbis, settings.itbis_rate);
    r.getCell(1).value = item.code || '';
    r.getCell(1).font = { name: 'Times New Roman', size: 10 };
    r.getCell(2).value = item.description || '';
    r.getCell(2).font = { name: 'Times New Roman', size: 10, bold: !isDetail };
    if (!isBlank && !isDetail) {
      r.getCell(3).value = item.quantity;
      r.getCell(3).font = { name: 'Times New Roman', size: 10 };
      r.getCell(4).value = item.unitPrice;
      r.getCell(4).font = { name: 'Times New Roman', size: 10 };
      r.getCell(4).numFmt = currencyFmt;
      r.getCell(5).value = { formula: `C${currentRow}*D${currentRow}`, result: vals.subtotal };
      r.getCell(5).font = { name: 'Times New Roman', size: 10 };
      r.getCell(5).numFmt = currencyFmt;
      if (hasItbis) {
        r.getCell(6).value = item.itbisApplicable ? { formula: `ROUND(E${currentRow}*${settings.itbis_rate},2)`, result: vals.itbis } : 0;
        r.getCell(6).font = { name: 'Times New Roman', size: 10 };
        r.getCell(6).numFmt = currencyFmt;
      }
    } else if (isDetail && !isBlank) {
      r.getCell(5).value = item.unitPrice === 0 && item.zeroPriceLabel === 'included' ? 'Incluido' : vals.subtotal;
      r.getCell(5).font = { name: 'Times New Roman', size: 10 };
    }
    for (let c = 1; c <= (hasItbis ? 6 : 5); c++) {
      r.getCell(c).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      r.getCell(c).border = THIN_BORDER;
    }
  }

  const lastDataRow = currentRow;
  const totals = calculateInvoiceTotals(draft.items, hasItbis, settings.itbis_rate);

  if (draft.showNoteTop) {
    currentRow++;
    ws.mergeCells(`A${currentRow}:B${currentRow}`);
    ws.getCell(`A${currentRow}`).value = draft.noteTopText;
    ws.getCell(`A${currentRow}`).font = { name: 'Times New Roman', size: 9, bold: true };
    for (let c = 1; c <= (hasItbis ? 6 : 5); c++) ws.getRow(currentRow).getCell(c).border = THIN_BORDER;
  }

  if (hasItbis) {
    currentRow++;
    const subRow = currentRow;
    ws.getCell(`E${subRow}`).value = { formula: `SUM(E${firstDataRow}:E${lastDataRow})`, result: totals.subtotalSum };
    ws.getCell(`E${subRow}`).numFmt = currencyFmt;
    ws.getCell(`E${subRow}`).font = { name: 'Times New Roman', size: 10, bold: true };
    ws.getCell(`F${subRow}`).value = { formula: `SUM(F${firstDataRow}:F${lastDataRow})`, result: totals.itbisSum };
    ws.getCell(`F${subRow}`).numFmt = currencyFmt;
    ws.getCell(`F${subRow}`).font = { name: 'Times New Roman', size: 10, bold: true };
    for (let c = 1; c <= 6; c++) {
      ws.getRow(subRow).getCell(c).alignment = { horizontal: 'center', vertical: 'middle' };
      ws.getRow(subRow).getCell(c).border = THIN_BORDER;
    }
  }

  currentRow += 2;
  const totalHeaderRow = currentRow;
  const totalValueRow = currentRow + 1;

  const noteStartCol = 'A';
  const noteEndCol = hasItbis ? 'D' : 'C';
  ws.mergeCells(`${noteStartCol}${totalHeaderRow}:${noteEndCol}${totalValueRow}`);
  const noteCell = ws.getCell(`${noteStartCol}${totalHeaderRow}`);
  noteCell.value = buildWarrantyFootnote(draft.noteWarrantyTemplate, draft.warrantyValue, draft.warrantyUnit);
  noteCell.font = { name: 'Times New Roman', size: 9, bold: true };
  noteCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

  if (hasItbis) {
    ws.mergeCells(`E${totalHeaderRow}:F${totalHeaderRow}`);
    ws.mergeCells(`E${totalValueRow}:F${totalValueRow}`);
  }
  const hdrCell = ws.getCell(`E${totalHeaderRow}`);
  hdrCell.value = 'Total:';
  hdrCell.font = { name: 'Times New Roman', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  hdrCell.alignment = { horizontal: 'center', vertical: 'middle' };
  hdrCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4472C4' } };

  const valCell = ws.getCell(`E${totalValueRow}`);
  valCell.value = hasItbis ? { formula: `E${lastDataRow + 1}+F${lastDataRow + 1}`, result: totals.grandTotal } : { formula: `SUM(E${firstDataRow}:E${lastDataRow})`, result: totals.grandTotal };
  valCell.numFmt = currencyFmt;
  valCell.font = { name: 'Times New Roman', size: 11, bold: true };
  valCell.alignment = { horizontal: 'center', vertical: 'middle' };

  for (const colIdx of hasItbis ? [5, 6] : [5]) {
    ws.getRow(totalHeaderRow).getCell(colIdx).border = THIN_BORDER;
    ws.getRow(totalValueRow).getCell(colIdx).border = THIN_BORDER;
  }

  const buffer = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buffer]), buildExportFileName(draft, 'xlsx'));
}