export type DocType = 'cotizacion' | 'factura';
export type DocStatus = 'borrador' | 'emitida' | 'anulada';
export type CurrencyCode = 'DOP' | 'USD';
export type SaleCondition = 'contado' | 'deposito' | 'credito' | null;
export type RowType = 'item' | 'divider' | 'detail';
export type WarrantyUnit = 'dias' | 'meses' | 'anos';

export interface NcfSequenceConfig {
  type: string;
  label: string;
  prefix: string;
  current: number;
  max: number;
  expiration_date: string;
}

export interface InvoiceSettings {
  id: string;
  business_name: string;
  default_subtitle: string;
  logo_url: string | null;
  rnc: string;
  phone: string;
  address: string;
  default_currency: CurrencyCode;
  itbis_rate: number;
  next_doc_number: number;
  doc_number_padding: number;
  ncf_sequences: NcfSequenceConfig[];
  note_top_default: string;
  show_note_top_default: boolean;
  note_warranty_template: string;
  default_finance_category_id: string | null;
}

export interface ClientRecord {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  rnc?: string | null;
}

export interface CatalogItem {
  id: string;
  code: string;
  description: string;
  default_price: number;
  default_itbis: boolean;
  row_type: 'item' | 'detail';
}

export interface FinanceCategory {
  id: string;
  name: string;
  type: string;
}

export interface InvoiceRow {
  id: string;
  rowType: RowType;
  code: string;
  description: string;
  quantity: number;
  unitPrice: number;
  zeroPriceLabel: 'included' | 'zero';
  itbisApplicable: boolean;
}

export interface InvoiceDraft {
  id?: string;
  docNumber: string;
  docType: DocType;
  status: DocStatus;
  docTitle: string;
  issueDate: string;
  clientId: string | null;
  clientName: string;
  clientAddress: string;
  clientRnc: string;
  clientPhone: string;
  currency: CurrencyCode;
  itbisEnabled: boolean;
  ncfEnabled: boolean;
  ncfType: string;
  ncfNumber: string;
  ncfExpiration: string;
  saleCondition: SaleCondition;
  saleRef: string;
  depositAmount: number;
  warrantyValue: number;
  warrantyUnit: WarrantyUnit;
  showNoteTop: boolean;
  noteTopText: string;
  noteWarrantyTemplate: string;
  syncedToFinance: boolean;
  items: InvoiceRow[];
}

export interface SavedInvoice extends InvoiceDraft {
  id: string;
  subtotal: number;
  itbisTotal: number;
  grandTotal: number;
  createdAt: string;
}