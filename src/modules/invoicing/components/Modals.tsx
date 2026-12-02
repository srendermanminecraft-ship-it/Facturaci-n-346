import React, { useState } from 'react';
import { ArrowRightLeft, CheckCircle2, Copy, FileEdit, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { useDeleteCatalogItem, useSaveCatalogItem, useSaveSettings, useSyncToFinanzas346 } from '../hooks/useInvoicingData';
import { useInvoiceStore } from '../store/useInvoiceStore';
import { CatalogItem, FinanceCategory, InvoiceSettings, SavedInvoice } from '../types/invoice';
import { formatDisplayDate, formatDocNumber, formatMoney } from '../utils/formatters';

export const SettingsModal: React.FC<{ settings: InvoiceSettings; categories: FinanceCategory[]; onClose: () => void }> = ({ settings, categories, onClose }) => {
  const [form, setForm] = useState<InvoiceSettings>(settings);
  const saveSettings = useSaveSettings();

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') setForm((prev) => ({ ...prev, logo_url: reader.result as string })); };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSettings.mutateAsync(form);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="px-5 py-3.5 border-b flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Configuración del Negocio</h3>
          <button onClick={onClose} className="p-1 text-slate-500"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="flex items-center gap-4 p-3 bg-slate-50 rounded-lg border">
            <div className="w-28 h-16 bg-white border rounded flex items-center justify-center overflow-hidden">
              {form.logo_url ? <img src={form.logo_url} alt="Logo" className="max-h-14 max-w-24 object-contain" /> : <span className="text-[10px] text-slate-400">Sin logo</span>}
            </div>
            <div className="space-y-1.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded cursor-pointer">
                <Upload className="w-3.5 h-3.5" /><span>Subir / Cambiar Logo</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {form.logo_url && <button type="button" onClick={() => setForm({ ...form, logo_url: null })} className="block text-red-600 text-[11px]">Quitar logo</button>}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="block font-semibold mb-1">Nombre del Negocio</label><input type="text" required value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} className="w-full px-2.5 py-1.5 border rounded" /></div>
            <div><label className="block font-semibold mb-1">Subtítulo Predeterminado</label><input type="text" value={form.default_subtitle} onChange={(e) => setForm({ ...form, default_subtitle: e.target.value })} className="w-full px-2.5 py-1.5 border rounded" /></div>
            <div><label className="block font-semibold mb-1">RNC</label><input type="text" value={form.rnc} onChange={(e) => setForm({ ...form, rnc: e.target.value })} className="w-full px-2.5 py-1.5 border rounded" /></div>
            <div><label className="block font-semibold mb-1">Próximo Número</label><input type="number" min="1" value={form.next_doc_number} onChange={(e) => setForm({ ...form, next_doc_number: Math.max(1, Number(e.target.value)) })} className="w-full px-2.5 py-1.5 border rounded font-mono font-bold" /></div>
            <div>
              <label className="block font-semibold mb-1">Moneda Predeterminada</label>
              <select value={form.default_currency} onChange={(e) => setForm({ ...form, default_currency: e.target.value as 'DOP' | 'USD' })} className="w-full px-2.5 py-1.5 border rounded bg-white">
                <option value="DOP">Pesos Dominicanos (DOP $)</option>
                <option value="USD">Dólares (USD $)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Categoría Ingreso (Finanzas 346)</label>
              <select value={form.default_finance_category_id || ''} onChange={(e) => setForm({ ...form, default_finance_category_id: e.target.value || null })} className="w-full px-2.5 py-1.5 border rounded bg-white">
                <option value="">-- Seleccionar --</option>
                {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-2 pt-2 border-t">
            <h4 className="font-bold text-slate-800">Secuencias NCF</h4>
            {form.ncf_sequences.map((seq, idx) => (
              <div key={seq.type} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded border">
                <span className="col-span-4 font-semibold">{seq.type} - {seq.label}</span>
                <div className="col-span-4"><input type="number" min="1" value={seq.current} onChange={(e) => { const u = [...form.ncf_sequences]; u[idx] = { ...seq, current: Math.max(1, Number(e.target.value)) }; setForm({ ...form, ncf_sequences: u }); }} className="w-full px-2 py-1 border rounded bg-white font-mono" /></div>
                <div className="col-span-4"><input type="date" value={seq.expiration_date} onChange={(e) => { const u = [...form.ncf_sequences]; u[idx] = { ...seq, expiration_date: e.target.value }; setForm({ ...form, ncf_sequences: u }); }} className="w-full px-2 py-1 border rounded bg-white" /></div>
              </div>
            ))}
          </div>
          <div className="space-y-2 pt-2 border-t">
            <div><label className="block font-semibold mb-1">Nota Superior Opcional</label><input type="text" value={form.note_top_default} onChange={(e) => setForm({ ...form, note_top_default: e.target.value })} className="w-full px-2.5 py-1.5 border rounded" /></div>
            <div><label className="block font-semibold mb-1">Plantilla Nota de Garantía ({'{warranty}'})</label><textarea rows={2} value={form.note_warranty_template} onChange={(e) => setForm({ ...form, note_warranty_template: e.target.value })} className="w-full px-2.5 py-1.5 border rounded" /></div>
          </div>
          <div className="pt-3 border-t flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-1.5 border rounded">Cancelar</button>
            <button type="submit" className="px-4 py-1.5 bg-slate-900 text-white font-semibold rounded">Guardar Configuración</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const CatalogModal: React.FC<{ catalog: CatalogItem[]; onClose: () => void }> = ({ catalog, onClose }) => {
  const { addRow } = useInvoiceStore();
  const saveItem = useSaveCatalogItem();
  const deleteItem = useDeleteCatalogItem();
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState(0);
  const [itbis, setItbis] = useState(true);
  const [rowType, setRowType] = useState<'item' | 'detail'>('item');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    await saveItem.mutateAsync({ code: code.trim(), description: description.trim(), default_price: Number(price) || 0, default_itbis: itbis, row_type: rowType });
    setCode(''); setDescription(''); setPrice(0);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">
        <div className="px-5 py-3.5 border-b flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Catálogo Rápido</h3>
          <button onClick={onClose} className="p-1 text-slate-500"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <form onSubmit={handleAdd} className="grid grid-cols-12 gap-2 bg-slate-50 p-3 rounded-lg border">
            <input type="text" placeholder="Código" value={code} onChange={(e) => setCode(e.target.value)} className="col-span-2 px-2 py-1.5 border rounded bg-white" />
            <input type="text" required placeholder="Descripción..." value={description} onChange={(e) => setDescription(e.target.value)} className="col-span-5 px-2 py-1.5 border rounded bg-white" />
            <input type="number" min="0" step="0.01" placeholder="Precio" value={price} onChange={(e) => setPrice(Number(e.target.value))} className="col-span-2 px-2 py-1.5 border rounded bg-white" />
            <select value={rowType} onChange={(e) => setRowType(e.target.value as 'item' | 'detail')} className="col-span-3 px-2 py-1.5 border rounded bg-white">
              <option value="item">Producto/Servicio</option>
              <option value="detail">Detalle Pedido</option>
            </select>
            <div className="col-span-12 flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={itbis} onChange={(e) => setItbis(e.target.checked)} /><span>Aplica ITBIS</span></label>
              <button type="submit" className="inline-flex items-center gap-1 px-3 py-1 bg-slate-900 text-white rounded font-semibold"><Plus className="w-3.5 h-3.5" />Agregar</button>
            </div>
          </form>
          <div className="divide-y border rounded-lg">
            {catalog.map((item) => (
              <div key={item.id} className="p-2.5 flex items-center justify-between">
                <div><div className="font-bold">{item.description}</div><div className="text-[11px] text-slate-500">{formatMoney(item.default_price)}</div></div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => { addRow(item.row_type, { code: item.code, description: item.description, unitPrice: item.default_price, itbisApplicable: item.default_itbis, zeroPriceLabel: item.default_price === 0 ? 'included' : 'zero' }); onClose(); }} className="px-2.5 py-1 bg-blue-600 text-white rounded">Insertar</button>
                  <button type="button" onClick={() => deleteItem.mutate(item.id)} className="p-1 text-red-600"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const HistoryModal: React.FC<{ invoices: SavedInvoice[]; settings: InvoiceSettings; onClose: () => void }> = ({ invoices, settings, onClose }) => {
  const { setDraft } = useInvoiceStore();
  const syncFinance = useSyncToFinanzas346();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'cotizacion' | 'factura'>('all');

  const filtered = invoices.filter((inv) => {
    const matchesType = filterType === 'all' || inv.docType === filterType;
    const q = search.toLowerCase().trim();
    return matchesType && (!q || inv.clientName.toLowerCase().includes(q) || inv.docNumber.toLowerCase().includes(q));
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col">
        <div className="px-5 py-3.5 border-b flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Historial de Documentos</h3>
          <button onClick={onClose} className="p-1 text-slate-500"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-4 border-b bg-slate-50 flex flex-wrap gap-2 items-center justify-between text-xs">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar cliente o número..." className="flex-1 min-w-[220px] px-3 py-1.5 border rounded bg-white" />
          <div className="flex gap-1">
            {(['all', 'cotizacion', 'factura'] as const).map((t) => (
              <button key={t} type="button" onClick={() => setFilterType(t)} className={`px-3 py-1.5 rounded font-medium ${filterType === t ? 'bg-slate-900 text-white' : 'bg-white border'}`}>
                {t === 'all' ? 'Todos' : t === 'cotizacion' ? 'Cotizaciones' : 'Facturas'}
              </button>
            ))}
          </div>
        </div>
        <div className="p-4 overflow-y-auto divide-y text-xs">
          {filtered.length === 0 ? <p className="text-center text-slate-500 py-8">No hay documentos guardados.</p> : filtered.map((inv) => (
            <div key={inv.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm">#{inv.docNumber}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-200">{inv.docType}</span>
                  <span className="font-bold">{inv.clientName}</span>
                  {inv.syncedToFinance && <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold"><CheckCircle2 className="w-3 h-3" />En Finanzas 346</span>}
                </div>
                <div className="text-slate-500 mt-0.5">Fecha: {formatDisplayDate(inv.issueDate)} • Total: <strong>{formatMoney(inv.grandTotal, inv.currency)}</strong></div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => { setDraft({ ...inv }); onClose(); }} className="inline-flex items-center gap-1 px-2.5 py-1 border rounded"><FileEdit className="w-3.5 h-3.5" /><span>Abrir</span></button>
                <button type="button" onClick={() => { setDraft({ ...inv, id: undefined, docNumber: formatDocNumber(settings.next_doc_number, settings.doc_number_padding), status: 'borrador', syncedToFinance: false }); onClose(); }} className="inline-flex items-center gap-1 px-2.5 py-1 border rounded"><Copy className="w-3.5 h-3.5" /><span>Duplicar</span></button>
                {inv.docType === 'cotizacion' && <button type="button" onClick={() => { setDraft({ ...inv, id: undefined, docType: 'factura', docTitle: 'Factura de venta', docNumber: formatDocNumber(settings.next_doc_number, settings.doc_number_padding), status: 'borrador', syncedToFinance: false }); onClose(); }} className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-600 text-white rounded"><ArrowRightLeft className="w-3.5 h-3.5" /><span>Pasar a Factura</span></button>}
                {inv.docType === 'factura' && !inv.syncedToFinance && <button type="button" onClick={() => syncFinance.mutate({ invoice: inv, categoryId: settings.default_finance_category_id })} className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 text-white rounded"><RefreshCw className="w-3.5 h-3.5" /><span>A Finanzas 346</span></button>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};