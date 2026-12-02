import { CurrencyCode, InvoiceRow, WarrantyUnit } from '../types/invoice';

export const MAX_TABLE_ROWS = 20;

export function round2(num: number): number {
  return Math.round((Number(num) || 0) * 100) / 100;
}

export function formatDocNumber(num: number, padding = 5): string {
  const safe = Math.max(1, Math.floor(Number(num) || 1));
  return String(safe).padStart(padding, '0');
}

export function formatNcfNumber(prefix: string, current: number): string {
  const seq = Math.max(1, Math.floor(Number(current) || 1));
  return `${prefix}${String(seq).padStart(8, '0')}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parseInt(parts[2], 10)}/${parseInt(parts[1], 10)}/${parts[0]}`;
}

export function formatMoney(amount: number, currency: CurrencyCode = 'DOP'): string {
  const safe = round2(amount);
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === 'USD' ? `US$${formatted}` : `$${formatted}`;
}

export function formatWarrantyLabel(value: number, unit: WarrantyUnit): string {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  const singularMap: Record<WarrantyUnit, string> = { dias: 'día', meses: 'mes', anos: 'año' };
  const pluralMap: Record<WarrantyUnit, string> = { dias: 'días', meses: 'meses', anos: 'años' };
  return `${n} ${n === 1 ? singularMap[unit] : pluralMap[unit]}`;
}

export function buildWarrantyFootnote(template: string, value: number, unit: WarrantyUnit): string {
  const label = formatWarrantyLabel(value, unit);
  if (template.includes('{warranty}')) return template.replace('{warranty}', label);
  return `Nota: Articulos con un tiempo de garantía de ${label} desde el momento de la entrega, no cubre maltrato, humedad o sobrecarga.`;
}

export function calculateRowValues(row: InvoiceRow, itbisEnabled: boolean, itbisRate = 0.18) {
  if (row.rowType === 'divider' || row.rowType === 'detail') return { subtotal: 0, itbis: 0 };
  const subtotal = round2((Number(row.quantity) || 0) * (Number(row.unitPrice) || 0));
  const itbis = itbisEnabled && row.itbisApplicable ? round2(subtotal * itbisRate) : 0;
  return { subtotal, itbis };
}

export function calculateInvoiceTotals(items: InvoiceRow[], itbisEnabled: boolean, itbisRate = 0.18) {
  let subtotalSum = 0;
  let itbisSum = 0;
  for (const row of items) {
    const vals = calculateRowValues(row, itbisEnabled, itbisRate);
    subtotalSum = round2(subtotalSum + vals.subtotal);
    itbisSum = round2(itbisSum + vals.itbis);
  }
  const grandTotal = itbisEnabled ? round2(subtotalSum + itbisSum) : subtotalSum;
  return { subtotalSum, itbisSum, grandTotal };
}

export function getPrintableRows(items: InvoiceRow[]): InvoiceRow[] {
  const capped = items.slice(0, MAX_TABLE_ROWS);
  let lastMeaningfulIdx = -1;
  for (let i = 0; i < capped.length; i++) {
    const r = capped[i];
    if (r.rowType === 'divider' || r.description.trim() !== '' || r.code.trim() !== '' || r.unitPrice > 0) {
      lastMeaningfulIdx = i;
    }
  }
  if (lastMeaningfulIdx === -1) return capped.slice(0, 6);
  return capped.slice(0, Math.min(MAX_TABLE_ROWS, lastMeaningfulIdx + 3));
}

export function buildExportFileName(
  draft: { docNumber: string; docType: 'cotizacion' | 'factura'; clientName: string; issueDate: string },
  ext: 'pdf' | 'xlsx'
): string {
  const typeLabel = draft.docType === 'factura' ? 'Factura' : 'Cotización';
  const cleanClient = (draft.clientName || 'Cliente').replace(/[/\\:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
  const dateParts = draft.issueDate.split('-');
  const fileDate = dateParts.length === 3
    ? `${parseInt(dateParts[2], 10)}-${parseInt(dateParts[1], 10)}-${dateParts[0]}`
    : draft.issueDate;
  return `${draft.docNumber} ${typeLabel} ${cleanClient} ${fileDate}.${ext}`;
}