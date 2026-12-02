import React, { useState } from 'react';
import { UserCheck, UserPlus } from 'lucide-react';
import { useCreateClient } from '../hooks/useInvoicingData';
import { useInvoiceStore } from '../store/useInvoiceStore';
import { CatalogItem, ClientRecord, InvoiceSettings, SaleCondition, WarrantyUnit } from '../types/invoice';
import { calculateInvoiceTotals, formatMoney } from '../utils/formatters';
import { InvoiceItemsTable } from './InvoiceItemsTable';

export const InvoiceEditor: React.FC<{
  settings: InvoiceSettings; clients: ClientRecord[]; catalog: CatalogItem[]; autoSaveClient: boolean; setAutoSaveClient: (v: boolean) => void; validationError: string | null;
}> = ({ settings, clients, catalog, autoSaveClient, setAutoSaveClient, validationError }) => {
  const { draft, updateField, setNcfType, updateWarranty } = useInvoiceStore();
  const createClient = useCreateClient();
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const totals = calculateInvoiceTotals(draft.items, draft.itbisEnabled, settings.itbis_rate);
  const matchingClients = clients.filter((c) => c.name.toLowerCase().includes(draft.clientName.toLowerCase().trim())).slice(0, 6);

  const handleConditionClick = (cond: Exclude<SaleCondition, null>) => {
    updateField('saleCondition', draft.saleCondition === cond ? null : cond);
  };

  const handleQuickCreateClient = async () => {
    if (!draft.clientName.trim()) return;
    const created = await createClient.mutateAsync({ name: draft.clientName.trim(), address: draft.clientAddress.trim() || 'N/A', rnc: draft.clientRnc.trim() || null, phone: draft.clientPhone.trim() || null });
    updateField('clientId', created.id);
  };

  return (
    <div className="space-y-4 pb-8">
      {validationError && <div className="p-3 bg-red-50 border border-red-300 text-red-800 text-xs font-medium rounded-lg">{validationError}</div>}
      <section className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">1. Datos del Documento</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Número</label>
            <input type="text" value={draft.docNumber} onChange={(e) => updateField('docNumber', e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded" />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fecha</label>
            <input type="date" value={draft.issueDate} onChange={(e) => updateField('issueDate', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded" />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Título en Encabezado</label>
            <input type="text" value={draft.docTitle} onChange={(e) => updateField('docTitle', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded" />
          </div>
        </div>
        {draft.ncfEnabled && (
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-medium text-blue-800 mb-0.5">Tipo Comprobante (NCF)</label>
              <select value={draft.ncfType} onChange={(e) => setNcfType(e.target.value, settings)} className="w-full px-2.5 py-1.5 text-xs border border-blue-300 bg-blue-50/40 rounded">
                {settings.ncf_sequences.map((seq) => <option key={seq.type} value={seq.type}>{seq.type} - {seq.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-blue-800 mb-0.5">Secuencia NCF</label>
              <input type="text" value={draft.ncfNumber} onChange={(e) => updateField('ncfNumber', e.target.value)} className="w-full px-2.5 py-1.5 text-xs font-mono font-bold border border-blue-300 bg-blue-50/40 rounded" />
            </div>
          </div>
        )}
      </section>

      <section className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">2. Cliente y Condición de Venta</h2>
          {draft.clientId ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-medium"><UserCheck className="w-3 h-3" />Cliente vinculado</span>
          ) : draft.clientName.trim() !== '' && (
            <button type="button" onClick={handleQuickCreateClient} className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:bg-blue-50 px-2 py-0.5 rounded font-medium"><UserPlus className="w-3 h-3" />Guardar en Clientes</button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="relative">
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Nombre/s <span className="text-red-500">*</span></label>
            <input type="text" value={draft.clientName} onFocus={() => setShowClientDropdown(true)} onBlur={() => setTimeout(() => setShowClientDropdown(false), 180)} onChange={(e) => { updateField('clientName', e.target.value); updateField('clientId', null); setShowClientDropdown(true); }} placeholder="Obligatorio" className="w-full px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded" />
            {showClientDropdown && draft.clientName.trim().length > 0 && matchingClients.length > 0 && (
              <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-md shadow-lg max-h-40 overflow-y-auto">
                {matchingClients.map((c) => (
                  <button key={c.id} type="button" onMouseDown={() => { updateField('clientId', c.id); updateField('clientName', c.name); updateField('clientAddress', c.address || ''); updateField('clientRnc', c.rnc || ''); updateField('clientPhone', c.phone || ''); setShowClientDropdown(false); }} className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-blue-50 border-b last:border-b-0">
                    <div className="font-bold text-slate-800">{c.name}</div>
                    <div className="text-[10px] text-slate-500">{c.address || 'N/A'}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Dirección (Vacío = N/A)</label>
            <input type="text" value={draft.clientAddress} onChange={(e) => updateField('clientAddress', e.target.value)} placeholder="N/A" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded" />
          </div>
          {(draft.ncfEnabled || draft.clientRnc || draft.clientPhone) && (
            <>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">RNC / Cédula</label>
                <input type="text" value={draft.clientRnc} onChange={(e) => updateField('clientRnc', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded" />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Teléfono</label>
                <input type="text" value={draft.clientPhone} onChange={(e) => updateField('clientPhone', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded" />
              </div>
            </>
          )}
        </div>
        {!draft.clientId && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
            <input type="checkbox" checked={autoSaveClient} onChange={(e) => setAutoSaveClient(e.target.checked)} />
            <span>Registrar automáticamente como cliente nuevo al guardar</span>
          </label>
        )}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <span className="text-[11px] font-medium text-slate-600">Condición de Venta (clic de nuevo para dejar vacío / lápiz):</span>
          <div className="grid grid-cols-4 gap-2">
            {(['contado', 'deposito', 'credito'] as const).map((cond) => (
              <button key={cond} type="button" onClick={() => handleConditionClick(cond)} className={`py-1.5 px-2 text-xs font-semibold rounded border ${draft.saleCondition === cond ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-300'}`}>
                {cond === 'deposito' ? 'Depósito' : cond === 'credito' ? 'Crédito' : 'Contado'}
              </button>
            ))}
            <input type="text" value={draft.saleRef} onChange={(e) => updateField('saleRef', e.target.value)} placeholder="Ref / No:" className="w-full px-2 py-1 text-xs border border-slate-300 rounded" />
          </div>
          {draft.saleCondition === 'deposito' && (
            <div className="p-2.5 bg-blue-50 border border-blue-200 rounded flex items-center justify-between gap-3">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-blue-900">Abono inicial ({draft.currency})</label>
                <span className="text-[10px] text-blue-700">Restante deuda: <strong>{formatMoney(Math.max(0, totals.grandTotal - (Number(draft.depositAmount) || 0)), draft.currency)}</strong></span>
              </div>
              <input type="number" min="0" step="0.01" value={draft.depositAmount} onChange={(e) => updateField('depositAmount', Math.max(0, Number(e.target.value)))} className="w-32 px-2.5 py-1.5 text-xs font-bold border border-blue-300 rounded bg-white text-right" />
            </div>
          )}
        </div>
      </section>

      <section className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
        <InvoiceItemsTable itbisRate={settings.itbis_rate} catalog={catalog} />
      </section>

      <section className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">4. Garantía y Notas Legales</h2>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Tiempo de Garantía</label>
            <input type="number" min="0" value={draft.warrantyValue} onChange={(e) => updateWarranty(Number(e.target.value), draft.warrantyUnit)} className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded" />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Unidad</label>
            <select value={draft.warrantyUnit} onChange={(e) => updateWarranty(draft.warrantyValue, e.target.value as WarrantyUnit)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white">
              <option value="dias">{draft.warrantyValue === 1 ? 'Día (1 día)' : 'Días'}</option>
              <option value="meses">{draft.warrantyValue === 1 ? 'Mes (1 mes)' : 'Meses'}</option>
              <option value="anos">{draft.warrantyValue === 1 ? 'Año (1 año)' : 'Años'}</option>
            </select>
          </div>
        </div>
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input type="checkbox" checked={draft.showNoteTop} onChange={(e) => updateField('showNoteTop', e.target.checked)} />
            <span>Mostrar nota superior ("Artículos NUEVOS...")</span>
          </label>
          {draft.showNoteTop && <input type="text" value={draft.noteTopText} onChange={(e) => updateField('noteTopText', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded" />}
        </div>
      </section>
    </div>
  );
};