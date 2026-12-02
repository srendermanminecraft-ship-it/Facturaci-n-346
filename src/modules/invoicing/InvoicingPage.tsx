import React, { useEffect, useState } from 'react';
import { BookOpen, Eye, FileDown, FileEdit, FilePlus2, FileSpreadsheet, History, Printer, Save, Settings } from 'lucide-react';
import { InvoiceEditor } from './components/InvoiceEditor';
import { InvoiceLivePreview } from './components/InvoiceLivePreview';
import { CatalogModal, HistoryModal, SettingsModal } from './components/Modals';
import { useCatalog, useClients, useFinanceCategories, useInvoicesHistory, useInvoiceSettings, useSaveInvoice } from './hooks/useInvoicingData';
import { exportInvoiceToExcel } from './services/excelGenerator';
import { exportInvoiceToPdf } from './services/pdfGenerator';
import { useInvoiceStore } from './store/useInvoiceStore';

export const InvoicingPage: React.FC = () => {
  const { data: settings } = useInvoiceSettings();
  const { data: clients = [] } = useClients();
  const { data: catalog = [] } = useCatalog();
  const { data: invoices = [] } = useInvoicesHistory();
  const { data: categories = [] } = useFinanceCategories();
  const { draft, updateField, setDocType, toggleNcf, resetNewDraft } = useInvoiceStore();
  const saveInvoice = useSaveInvoice();

  const [initialized, setInitialized] = useState(false);
  const [autoSaveClient, setAutoSaveClient] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<'settings' | 'catalog' | 'history' | null>(null);
  const [mobileTab, setMobileTab] = useState<'editor' | 'preview'>('editor');

  useEffect(() => {
    if (settings && !initialized) {
      resetNewDraft(settings);
      setInitialized(true);
    }
  }, [settings, initialized, resetNewDraft]);

  if (!settings) return <div className="min-h-screen flex items-center justify-center text-sm text-slate-600">Cargando módulo...</div>;

  const validateDraft = (): boolean => {
    if (!draft.clientName.trim()) {
      setValidationError('El nombre del cliente es obligatorio antes de guardar o exportar.');
      setMobileTab('editor');
      return false;
    }
    const invalidPrice = draft.items.some((r) => r.rowType !== 'divider' && (r.unitPrice === null || r.unitPrice === undefined || Number.isNaN(r.unitPrice)));
    if (invalidPrice) {
      setValidationError('Ningún precio puede quedar vacío. Usa 0 para servicios incluidos.');
      setMobileTab('editor');
      return false;
    }
    setValidationError(null);
    return true;
  };

  const handleSave = async () => {
    if (!validateDraft()) return;
    const saved = await saveInvoice.mutateAsync({ draft, settings, autoSaveClient });
    useInvoiceStore.getState().setDraft(saved);
    setStatusBanner(`Documento #${saved.docNumber} guardado correctamente.`);
    setTimeout(() => setStatusBanner(null), 3000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <header className="no-print sticky top-0 z-30 bg-slate-900 text-white px-3 sm:px-4 py-2.5 shadow-md">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
              <button type="button" onClick={() => setDocType('cotizacion', settings)} className={`px-3 py-1.5 text-xs font-bold rounded-md ${draft.docType === 'cotizacion' ? 'bg-white text-slate-900' : 'text-slate-300'}`}>Cotización</button>
              <button type="button" onClick={() => setDocType('factura', settings)} className={`px-3 py-1.5 text-xs font-bold rounded-md ${draft.docType === 'factura' ? 'bg-[#E60000] text-white' : 'text-slate-300'}`}>Factura</button>
            </div>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-xs cursor-pointer">
              <input type="checkbox" checked={draft.itbisEnabled} onChange={(e) => updateField('itbisEnabled', e.target.checked)} /><span className="font-semibold">ITBIS</span>
            </label>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-xs cursor-pointer">
              <input type="checkbox" checked={draft.ncfEnabled} onChange={(e) => toggleNcf(e.target.checked, settings)} /><span className="font-semibold">NCF</span>
            </label>
            <select value={draft.currency} onChange={(e) => updateField('currency', e.target.value as 'DOP' | 'USD')} className="px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-xs font-bold text-white">
              <option value="DOP">DOP</option>
              <option value="USD">USD</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
            <button type="button" onClick={() => { setValidationError(null); resetNewDraft(settings); setMobileTab('editor'); }} className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md font-medium"><FilePlus2 className="w-3.5 h-3.5 text-emerald-400" /><span>Nuevo</span></button>
            <button type="button" onClick={() => setActiveModal('history')} className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md font-medium"><History className="w-3.5 h-3.5 text-blue-400" /><span>Historial ({invoices.length})</span></button>
            <button type="button" onClick={() => setActiveModal('catalog')} className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md font-medium"><BookOpen className="w-3.5 h-3.5 text-amber-400" /><span>Catálogo</span></button>
            <button type="button" onClick={() => setActiveModal('settings')} className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md font-medium"><Settings className="w-3.5 h-3.5 text-slate-300" /><span className="hidden sm:inline">Configuración</span></button>
          </div>
        </div>

        {/* Selector rápido de vista solo en móviles/tablets (< 1024px) */}
        <div className="lg:hidden grid grid-cols-2 gap-2 mt-2.5 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => setMobileTab('editor')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-bold transition ${mobileTab === 'editor' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            <FileEdit className="w-4 h-4" />
            <span>1. Editar Datos</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-bold transition ${mobileTab === 'preview' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            <Eye className="w-4 h-4" />
            <span>2. Ver Hoja / Exportar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-4">
        <div className={`no-print lg:col-span-5 ${mobileTab === 'editor' ? 'block' : 'hidden lg:block'}`}>
          <InvoiceEditor settings={settings} clients={clients} catalog={catalog} autoSaveClient={autoSaveClient} setAutoSaveClient={setAutoSaveClient} validationError={validationError} />
        </div>
        <div className={`lg:col-span-7 flex flex-col ${mobileTab === 'preview' ? 'block' : 'hidden lg:flex'}`}>
          <div className="no-print mb-3 bg-white p-2.5 rounded-lg border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">Vista Previa (Carta 8.5" x 11")</span>
            <div className="grid grid-cols-2 sm:flex flex-wrap items-center gap-2 w-full sm:w-auto text-xs">
              <button type="button" onClick={handleSave} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded"><Save className="w-3.5 h-3.5" /><span>Guardar</span></button>
              <button type="button" onClick={() => { if (validateDraft()) exportInvoiceToPdf(draft, settings); }} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 bg-[#E60000] hover:bg-red-700 text-white font-semibold rounded"><FileDown className="w-3.5 h-3.5" /><span>PDF Final</span></button>
              <button type="button" onClick={() => { if (validateDraft()) exportInvoiceToExcel(draft, settings); }} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 bg-green-700 hover:bg-green-800 text-white font-semibold rounded"><FileSpreadsheet className="w-3.5 h-3.5" /><span>Excel (.xlsx)</span></button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded"><Printer className="w-3.5 h-3.5" /><span>Imprimir</span></button>
            </div>
          </div>
          {statusBanner && <div className="no-print mb-3 p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold rounded-lg">{statusBanner}</div>}
          <div className="overflow-x-auto pb-8" style={{ WebkitOverflowScrolling: 'touch' }}>
            <InvoiceLivePreview draft={draft} settings={settings} />
          </div>
        </div>
      </main>

      {activeModal === 'settings' && <SettingsModal settings={settings} categories={categories} onClose={() => setActiveModal(null)} />}
      {activeModal === 'catalog' && <CatalogModal catalog={catalog} onClose={() => setActiveModal(null)} />}
      {activeModal === 'history' && <HistoryModal invoices={invoices} settings={settings} onClose={() => setActiveModal(null)} />}
    </div>
  );
};