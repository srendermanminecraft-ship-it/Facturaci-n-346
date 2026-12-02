import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isSupabaseConfigured, supabase } from '../../../lib/supabase';
import { CatalogItem, ClientRecord, FinanceCategory, InvoiceDraft, InvoiceSettings, SavedInvoice } from '../types/invoice';
import { buildWarrantyFootnote, calculateInvoiceTotals, calculateRowValues, round2 } from '../utils/formatters';

const LS_KEYS = {
  SETTINGS: 'f346_inv_settings',
  CLIENTS: 'f346_inv_clients',
  CATALOG: 'f346_inv_catalog',
  INVOICES: 'f346_inv_history',
};

const DEFAULT_SETTINGS: InvoiceSettings = {
  id: 'default-settings',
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
    { type: 'B14', label: 'Regímenes Especiales', prefix: 'B14', current: 1, max: 100, expiration_date: '2026-12-31' },
    { type: 'B15', label: 'Gubernamental', prefix: 'B15', current: 1, max: 100, expiration_date: '2026-12-31' },
  ],
  note_top_default: 'Nota: Todos Los articulos se entregan NUEVOS, se ofrece la prueba en la entrega.',
  show_note_top_default: false,
  note_warranty_template: 'Nota: Articulos con un tiempo de garantía de {warranty} desde el momento de la entrega, no cubre maltrato, humedad o sobrecarga.',
  default_finance_category_id: null,
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeLocal<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function useInvoiceSettings() {
  return useQuery({
    queryKey: ['invoice_settings'],
    queryFn: async (): Promise<InvoiceSettings> => {
      if (!isSupabaseConfigured || !supabase) return readLocal<InvoiceSettings>(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
      const { data, error } = await supabase.from('invoice_settings').select('*').limit(1).single();
      if (error || !data) return readLocal<InvoiceSettings>(LS_KEYS.SETTINGS, DEFAULT_SETTINGS);
      return { ...DEFAULT_SETTINGS, ...data, itbis_rate: Number(data.itbis_rate) || 0.18 };
    },
  });
}

export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (settings: InvoiceSettings) => {
      if (!isSupabaseConfigured || !supabase) {
        writeLocal(LS_KEYS.SETTINGS, settings);
        return settings;
      }
      const { id, ...payload } = settings;
      if (id === 'default-settings') {
        const { data, error } = await supabase.from('invoice_settings').insert(payload).select().single();
        if (error) throw error;
        return data as InvoiceSettings;
      }
      const { data, error } = await supabase.from('invoice_settings').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', id).select().single();
      if (error) throw error;
      return data as InvoiceSettings;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invoice_settings'] }),
  });
}

export function useClients() {
  return useQuery({
    queryKey: ['clients'],
    queryFn: async (): Promise<ClientRecord[]> => {
      if (!isSupabaseConfigured || !supabase) return readLocal<ClientRecord[]>(LS_KEYS.CLIENTS, []);
      const { data, error } = await supabase.from('clients').select('*').order('name', { ascending: true });
      return error ? [] : (data as ClientRecord[]);
    },
  });
}

export function useCreateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (client: Omit<ClientRecord, 'id'>): Promise<ClientRecord> => {
      if (!isSupabaseConfigured || !supabase) {
        const existing = readLocal<ClientRecord[]>(LS_KEYS.CLIENTS, []);
        const created: ClientRecord = { ...client, id: crypto.randomUUID() };
        writeLocal(LS_KEYS.CLIENTS, [...existing, created]);
        return created;
      }
      const { data, error } = await supabase.from('clients').insert(client).select().single();
      if (error) throw error;
      return data as ClientRecord;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clients'] }),
  });
}

export function useCatalog() {
  return useQuery({
    queryKey: ['product_catalog'],
    queryFn: async (): Promise<CatalogItem[]> => {
      if (!isSupabaseConfigured || !supabase) {
        return readLocal<CatalogItem[]>(LS_KEYS.CATALOG, [
          { id: 'c1', code: '', description: 'Mantenimiento Preventivo Full', default_price: 1300, default_itbis: true, row_type: 'item' },
          { id: 'c2', code: '', description: 'Manejo y envío', default_price: 300, default_itbis: false, row_type: 'item' },
          { id: 'c3', code: '', description: 'Diagnóstico Técnico', default_price: 0, default_itbis: false, row_type: 'item' },
          { id: 'c4', code: '', description: 'Instalación Incluida', default_price: 0, default_itbis: false, row_type: 'detail' },
        ]);
      }
      const { data, error } = await supabase.from('product_catalog').select('*').order('description', { ascending: true });
      return error ? [] : (data as CatalogItem[]);
    },
  });
}

export function useSaveCatalogItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (item: Omit<CatalogItem, 'id'>) => {
      if (!isSupabaseConfigured || !supabase) {
        const list = readLocal<CatalogItem[]>(LS_KEYS.CATALOG, []);
        const created: CatalogItem = { ...item, id: crypto.randomUUID() };
        writeLocal(LS_KEYS.CATALOG, [...list, created]);
        return created;
      }
      const { data, error } = await supabase.from('product_catalog').insert(item).select().single();
      if (error) throw error;
      return data as CatalogItem;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['product_catalog'] }),
  });
}

export function useDeleteCatalogItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!isSupabaseConfigured || !supabase) {
        const list = readLocal<CatalogItem[]>(LS_KEYS.CATALOG, []);
        writeLocal(LS_KEYS.CATALOG, list.filter((i) => i.id !== id));
        return;
      }
      const { error } = await supabase.from('product_catalog').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['product_catalog'] }),
  });
}

export function useFinanceCategories() {
  return useQuery({
    queryKey: ['finance_categories'],
    queryFn: async (): Promise<FinanceCategory[]> => {
      if (!isSupabaseConfigured || !supabase) return [{ id: 'cat-ventas', name: 'Ventas / Servicios Tech', type: 'income' }];
      const { data, error } = await supabase.from('categories').select('id, name, type').eq('type', 'income');
      return error ? [] : (data as FinanceCategory[]);
    },
  });
}

export function useInvoicesHistory() {
  return useQuery({
    queryKey: ['invoices_history'],
    queryFn: async (): Promise<SavedInvoice[]> => {
      if (!isSupabaseConfigured || !supabase) return readLocal<SavedInvoice[]>(LS_KEYS.INVOICES, []);
      const { data, error } = await supabase.from('invoices').select('*, invoice_items(*)').order('created_at', { ascending: false });
      if (error || !data) return [];
      return data.map((inv: any) => ({
        id: inv.id,
        docNumber: inv.doc_number,
        docType: inv.doc_type,
        status: inv.status,
        docTitle: inv.doc_title,
        issueDate: inv.issue_date,
        clientId: inv.client_id,
        clientName: inv.client_name,
        clientAddress: inv.client_address || 'N/A',
        clientRnc: inv.client_rnc || '',
        clientPhone: inv.client_phone || '',
        currency: inv.currency,
        itbisEnabled: inv.itbis_enabled,
        ncfEnabled: inv.ncf_enabled,
        ncfType: inv.ncf_type || 'B01',
        ncfNumber: inv.ncf_number || '',
        ncfExpiration: inv.ncf_expiration || '',
        saleCondition: inv.sale_condition,
        saleRef: inv.sale_ref || '',
        depositAmount: Number(inv.deposit_amount) || 0,
        warrantyValue: inv.warranty_value ?? 60,
        warrantyUnit: inv.warranty_unit || 'dias',
        showNoteTop: inv.show_note_top,
        noteTopText: inv.note_top_text || '',
        noteWarrantyTemplate: inv.note_warranty_text || 'Nota: Articulos con un tiempo de garantía de {warranty} desde el momento de la entrega, no cubre maltrato, humedad o sobrecarga.',
        syncedToFinance: inv.synced_to_finance,
        subtotal: Number(inv.subtotal) || 0,
        itbisTotal: Number(inv.itbis_total) || 0,
        grandTotal: Number(inv.grand_total) || 0,
        createdAt: inv.created_at,
        items: (inv.invoice_items || []).sort((a: any, b: any) => a.position - b.position).map((it: any) => ({
          id: it.id,
          rowType: it.row_type,
          code: it.code || '',
          description: it.description || '',
          quantity: Number(it.quantity) || 0,
          unitPrice: Number(it.unit_price) || 0,
          zeroPriceLabel: it.zero_price_label || 'included',
          itbisApplicable: Boolean(it.itbis_applicable),
        })),
      }));
    },
  });
}

export function useSaveInvoice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, settings, autoSaveClient }: { draft: InvoiceDraft; settings: InvoiceSettings; autoSaveClient?: boolean }): Promise<SavedInvoice> => {
      const totals = calculateInvoiceTotals(draft.items, draft.itbisEnabled, settings.itbis_rate);
      const isNew = !draft.id;
      const finalAddress = draft.clientAddress.trim() || 'N/A';
      const warrantyText = buildWarrantyFootnote(draft.noteWarrantyTemplate, draft.warrantyValue, draft.warrantyUnit);

      if (!isSupabaseConfigured || !supabase) {
        let clientId = draft.clientId;
        if (autoSaveClient && !clientId && draft.clientName.trim()) {
          const clients = readLocal<ClientRecord[]>(LS_KEYS.CLIENTS, []);
          const newClient: ClientRecord = { id: crypto.randomUUID(), name: draft.clientName.trim(), address: finalAddress, rnc: draft.clientRnc.trim(), phone: draft.clientPhone.trim() };
          writeLocal(LS_KEYS.CLIENTS, [...clients, newClient]);
          clientId = newClient.id;
        }
        const saved: SavedInvoice = { ...draft, id: draft.id || crypto.randomUUID(), status: 'emitida', clientId, clientAddress: finalAddress, subtotal: totals.subtotalSum, itbisTotal: totals.itbisSum, grandTotal: totals.grandTotal, createdAt: new Date().toISOString() };
        const history = readLocal<SavedInvoice[]>(LS_KEYS.INVOICES, []);
        writeLocal(LS_KEYS.INVOICES, isNew ? [saved, ...history] : history.map((h) => (h.id === saved.id ? saved : h)));
        if (isNew) {
          const updatedSequences = draft.ncfEnabled
            ? settings.ncf_sequences.map((seq) => (seq.type === draft.ncfType ? { ...seq, current: seq.current + 1 } : seq))
            : settings.ncf_sequences;
          writeLocal(LS_KEYS.SETTINGS, { ...settings, next_doc_number: settings.next_doc_number + 1, ncf_sequences: updatedSequences });
        }
        return saved;
      }

      let clientId = draft.clientId;
      if (autoSaveClient && !clientId && draft.clientName.trim()) {
        const { data: newClient } = await supabase.from('clients').insert({ name: draft.clientName.trim(), address: finalAddress, rnc: draft.clientRnc.trim() || null, phone: draft.clientPhone.trim() || null }).select().single();
        if (newClient) clientId = newClient.id;
      }

      const headerPayload = {
        doc_number: draft.docNumber, doc_type: draft.docType, status: 'emitida', doc_title: draft.docTitle, issue_date: draft.issueDate,
        client_id: clientId, client_name: draft.clientName.trim(), client_address: finalAddress, client_rnc: draft.clientRnc.trim() || null, client_phone: draft.clientPhone.trim() || null,
        currency: draft.currency, itbis_enabled: draft.itbisEnabled, ncf_enabled: draft.ncfEnabled, ncf_type: draft.ncfEnabled ? draft.ncfType : null,
        ncf_number: draft.ncfEnabled ? draft.ncfNumber : null, ncf_expiration: draft.ncfEnabled ? draft.ncfExpiration : null, sale_condition: draft.saleCondition,
        sale_ref: draft.saleRef.trim() || null, deposit_amount: Number(draft.depositAmount) || 0, warranty_value: draft.warrantyValue, warranty_unit: draft.warrantyUnit,
        show_note_top: draft.showNoteTop, note_top_text: draft.noteTopText, note_warranty_text: warrantyText, subtotal: totals.subtotalSum, itbis_total: totals.itbisSum,
        grand_total: totals.grandTotal, updated_at: new Date().toISOString(),
      };

      let invoiceId = draft.id;
      if (isNew) {
        const { data: inserted, error } = await supabase.from('invoices').insert(headerPayload).select().single();
        if (error) throw error;
        invoiceId = inserted.id;
      } else {
        const { error } = await supabase.from('invoices').update(headerPayload).eq('id', invoiceId);
        if (error) throw error;
        await supabase.from('invoice_items').delete().eq('invoice_id', invoiceId);
      }

      const itemsPayload = draft.items.map((row, idx) => {
        const vals = calculateRowValues(row, draft.itbisEnabled, settings.itbis_rate);
        return { invoice_id: invoiceId, position: idx, row_type: row.rowType, code: row.code, description: row.description, quantity: row.quantity, unit_price: row.unitPrice, zero_price_label: row.zeroPriceLabel, itbis_applicable: row.itbisApplicable, subtotal: vals.subtotal, itbis_amount: vals.itbis };
      });
      if (itemsPayload.length > 0) {
        const { error: itemsErr } = await supabase.from('invoice_items').insert(itemsPayload);
        if (itemsErr) throw itemsErr;
      }

      if (isNew && settings.id !== 'default-settings') {
        const updatedSequences = draft.ncfEnabled
          ? settings.ncf_sequences.map((seq) => (seq.type === draft.ncfType ? { ...seq, current: seq.current + 1 } : seq))
          : settings.ncf_sequences;
        await supabase.from('invoice_settings').update({ next_doc_number: settings.next_doc_number + 1, ncf_sequences: updatedSequences }).eq('id', settings.id);
      }

      return { ...draft, id: invoiceId!, status: 'emitida', clientId, clientAddress: finalAddress, subtotal: totals.subtotalSum, itbisTotal: totals.itbisSum, grandTotal: totals.grandTotal, createdAt: new Date().toISOString() };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices_history'] });
      qc.invalidateQueries({ queryKey: ['invoice_settings'] });
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}

export function useSyncToFinanzas346() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ invoice, categoryId }: { invoice: SavedInvoice; categoryId: string | null }) => {
      if (invoice.syncedToFinance) throw new Error('Este documento ya fue sincronizado.');
      if (!isSupabaseConfigured || !supabase) {
        const history = readLocal<SavedInvoice[]>(LS_KEYS.INVOICES, []);
        writeLocal(LS_KEYS.INVOICES, history.map((h) => (h.id === invoice.id ? { ...h, syncedToFinance: true } : h)));
        return { mode: 'local' };
      }
      let clientId = invoice.clientId;
      if (!clientId && (invoice.saleCondition === 'deposito' || invoice.saleCondition === 'credito')) {
        const { data: createdClient, error: cErr } = await supabase.from('clients').insert({ name: invoice.clientName, address: invoice.clientAddress, rnc: invoice.clientRnc || null, phone: invoice.clientPhone || null }).select().single();
        if (cErr) throw cErr;
        clientId = createdClient.id;
      }
      const cond = invoice.saleCondition || 'contado';
      const desc = `Fact #${invoice.docNumber} - ${invoice.clientName}`;
      if (cond === 'contado') {
        const { error } = await supabase.from('transactions').insert({ amount: invoice.grandTotal, type: 'income', category_id: categoryId, description: desc, date: invoice.issueDate });
        if (error) throw error;
      } else if (cond === 'deposito') {
        const abono = Math.min(invoice.grandTotal, Math.max(0, Number(invoice.depositAmount) || 0));
        const pendiente = round2(invoice.grandTotal - abono);
        if (abono > 0) await supabase.from('transactions').insert({ amount: abono, type: 'income', category_id: categoryId, description: `Abono ${desc}`, date: invoice.issueDate });
        if (pendiente > 0 && clientId) await supabase.from('debts').insert({ client_id: clientId, description: desc, total_amount: invoice.grandTotal, paid_amount: abono, status: abono > 0 ? 'partial' : 'pending' });
      } else if (cond === 'credito' && clientId) {
        await supabase.from('debts').insert({ client_id: clientId, description: desc, total_amount: invoice.grandTotal, paid_amount: 0, status: 'pending' });
      }
      await supabase.from('invoices').update({ synced_to_finance: true, client_id: clientId }).eq('id', invoice.id);
      return { mode: 'supabase' };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invoices_history'] }),
  });
}