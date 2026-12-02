import { create } from 'zustand';
import { DocType, InvoiceDraft, InvoiceRow, InvoiceSettings, WarrantyUnit } from '../types/invoice';
import { formatDocNumber, formatNcfNumber, formatWarrantyLabel, getTodayIsoDate, MAX_TABLE_ROWS } from '../utils/formatters';

function uid(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
}

export function createInitialRows(warrantyValue = 60, warrantyUnit: WarrantyUnit = 'dias'): InvoiceRow[] {
  const warrantyLabel = formatWarrantyLabel(warrantyValue, warrantyUnit);
  return [
    { id: uid(), rowType: 'item', code: '', description: '', quantity: 1, unitPrice: 0, zeroPriceLabel: 'zero', itbisApplicable: true },
    { id: uid(), rowType: 'divider', code: '', description: '', quantity: 0, unitPrice: 0, zeroPriceLabel: 'included', itbisApplicable: false },
    { id: uid(), rowType: 'detail', code: '', description: `Garantía ${warrantyLabel} en piezas y servicios`, quantity: 1, unitPrice: 0, zeroPriceLabel: 'included', itbisApplicable: false },
    { id: uid(), rowType: 'detail', code: '', description: 'Instalación Incluida', quantity: 1, unitPrice: 0, zeroPriceLabel: 'included', itbisApplicable: false },
  ];
}

export function buildNewDraft(settings: InvoiceSettings): InvoiceDraft {
  const defaultSeq = settings.ncf_sequences[0] || { type: 'B01', prefix: 'B01', current: 1, expiration_date: '2026-12-31' };
  return {
    docNumber: formatDocNumber(settings.next_doc_number, settings.doc_number_padding),
    docType: 'cotizacion',
    status: 'borrador',
    docTitle: settings.default_subtitle || 'Cotización de productos y/o servicios',
    issueDate: getTodayIsoDate(),
    clientId: null,
    clientName: '',
    clientAddress: '',
    clientRnc: '',
    clientPhone: '',
    currency: settings.default_currency || 'DOP',
    itbisEnabled: false,
    ncfEnabled: false,
    ncfType: defaultSeq.type,
    ncfNumber: formatNcfNumber(defaultSeq.prefix, defaultSeq.current),
    ncfExpiration: defaultSeq.expiration_date,
    saleCondition: null,
    saleRef: '',
    depositAmount: 0,
    warrantyValue: 60,
    warrantyUnit: 'dias',
    showNoteTop: settings.show_note_top_default,
    noteTopText: settings.note_top_default,
    noteWarrantyTemplate: settings.note_warranty_template,
    syncedToFinance: false,
    items: createInitialRows(60, 'dias'),
  };
}

interface InvoiceStoreState {
  draft: InvoiceDraft;
  setDraft: (draft: InvoiceDraft) => void;
  updateField: <K extends keyof InvoiceDraft>(key: K, value: InvoiceDraft[K]) => void;
  setDocType: (docType: DocType, settings: InvoiceSettings) => void;
  toggleNcf: (enabled: boolean, settings: InvoiceSettings) => void;
  setNcfType: (ncfType: string, settings: InvoiceSettings) => void;
  updateWarranty: (value: number, unit: WarrantyUnit) => void;
  addRow: (rowType: 'item' | 'divider' | 'detail', preset?: Partial<InvoiceRow>) => void;
  updateRow: (id: string, patch: Partial<InvoiceRow>) => void;
  removeRow: (id: string) => void;
  moveRow: (fromIndex: number, toIndex: number) => void;
  resetNewDraft: (settings: InvoiceSettings) => void;
}

export const useInvoiceStore = create<InvoiceStoreState>((set) => ({
  draft: buildNewDraft({
    id: 'local',
    business_name: 'DJV TECH',
    default_subtitle: 'Cotización de productos y/o servicios',
    logo_url: null,
    rnc: '',
    phone: '',
    address: '',
    default_currency: 'DOP',
    itbis_rate: 0.18,
    next_doc_number: 369,
    doc_number_padding: 5,
    ncf_sequences: [
      { type: 'B01', label: 'Crédito Fiscal', prefix: 'B01', current: 1, max: 100, expiration_date: '2026-12-31' },
      { type: 'B02', label: 'Consumidor Final', prefix: 'B02', current: 1, max: 500, expiration_date: '2026-12-31' },
    ],
    note_top_default: 'Nota: Todos Los articulos se entregan NUEVOS, se ofrece la prueba en la entrega.',
    show_note_top_default: false,
    note_warranty_template: 'Nota: Articulos con un tiempo de garantía de {warranty} desde el momento de la entrega, no cubre maltrato, humedad o sobrecarga.',
    default_finance_category_id: null,
  }),
  setDraft: (draft) => set({ draft }),
  updateField: (key, value) => set((state) => ({ draft: { ...state.draft, [key]: value } })),
  setDocType: (docType, settings) => set((state) => ({
    draft: {
      ...state.draft,
      docType,
      docTitle: docType === 'factura' ? 'Factura de venta' : settings.default_subtitle || 'Cotización de productos y/o servicios',
    },
  })),
  toggleNcf: (enabled, settings) => set((state) => {
    const seq = settings.ncf_sequences.find((s) => s.type === state.draft.ncfType) || settings.ncf_sequences[0];
    return {
      draft: {
        ...state.draft,
        ncfEnabled: enabled,
        docType: enabled ? 'factura' : state.draft.docType,
        docTitle: enabled ? 'Factura con Comprobante Fiscal' : state.draft.docTitle,
        ncfType: seq ? seq.type : 'B01',
        ncfNumber: seq ? formatNcfNumber(seq.prefix, seq.current) : 'B0100000001',
        ncfExpiration: seq ? seq.expiration_date : '2026-12-31',
      },
    };
  }),
  setNcfType: (ncfType, settings) => set((state) => {
    const seq = settings.ncf_sequences.find((s) => s.type === ncfType);
    if (!seq) return state;
    return {
      draft: {
        ...state.draft,
        ncfType,
        ncfNumber: formatNcfNumber(seq.prefix, seq.current),
        ncfExpiration: seq.expiration_date,
      },
    };
  }),
  updateWarranty: (value, unit) => set((state) => {
    const safeVal = Math.max(0, Math.floor(Number(value) || 0));
    const newLabel = formatWarrantyLabel(safeVal, unit);
    const updatedItems = state.draft.items.map((row) =>
      row.rowType === 'detail' && /^Garant[ií]a\s+/i.test(row.description.trim())
        ? { ...row, description: `Garantía ${newLabel} en piezas y servicios` }
        : row
    );
    return { draft: { ...state.draft, warrantyValue: safeVal, warrantyUnit: unit, items: updatedItems } };
  }),
  addRow: (rowType, preset) => set((state) => {
    if (state.draft.items.length >= MAX_TABLE_ROWS) return state;
    const newRow: InvoiceRow = {
      id: uid(),
      rowType,
      code: preset?.code ?? '',
      description: preset?.description ?? '',
      quantity: rowType === 'divider' ? 0 : preset?.quantity ?? 1,
      unitPrice: rowType === 'divider' ? 0 : preset?.unitPrice ?? 0,
      zeroPriceLabel: preset?.zeroPriceLabel ?? (rowType === 'detail' ? 'included' : 'zero'),
      itbisApplicable: preset?.itbisApplicable ?? (rowType === 'item'),
    };
    const items = [...state.draft.items];
    const dividerIndex = items.findIndex((r) => r.rowType === 'divider');
    if (rowType === 'item' && dividerIndex !== -1) items.splice(dividerIndex, 0, newRow);
    else items.push(newRow);
    return { draft: { ...state.draft, items } };
  }),
  updateRow: (id, patch) => set((state) => ({
    draft: { ...state.draft, items: state.draft.items.map((r) => (r.id === id ? { ...r, ...patch } : r)) },
  })),
  removeRow: (id) => set((state) => ({
    draft: { ...state.draft, items: state.draft.items.filter((r) => r.id !== id) },
  })),
  moveRow: (fromIndex, toIndex) => set((state) => {
    const items = [...state.draft.items];
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length) return state;
    const [moved] = items.splice(fromIndex, 1);
    items.splice(toIndex, 0, moved);
    return { draft: { ...state.draft, items } };
  }),
  resetNewDraft: (settings) => set({ draft: buildNewDraft(settings) }),
}));