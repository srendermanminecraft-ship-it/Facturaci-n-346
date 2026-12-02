import React, { useState } from 'react';
import { DndContext, DragEndEvent, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, BookmarkPlus, GripVertical, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { useSaveCatalogItem } from '../hooks/useInvoicingData';
import { useInvoiceStore } from '../store/useInvoiceStore';
import { CatalogItem, InvoiceRow } from '../types/invoice';
import { calculateRowValues, formatMoney, MAX_TABLE_ROWS } from '../utils/formatters';

const SortableItemRow: React.FC<{
  row: InvoiceRow; index: number; totalRows: number; itbisEnabled: boolean; itbisRate: number; currency: 'DOP' | 'USD'; catalog: CatalogItem[]; onSaveToCatalog: (row: InvoiceRow) => void;
}> = ({ row, index, totalRows, itbisEnabled, itbisRate, currency, catalog, onSaveToCatalog }) => {
  const { updateRow, removeRow, moveRow } = useInvoiceStore();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.id });
  const style: React.CSSProperties = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 };

  if (row.rowType === 'divider') {
    return (
      <div ref={setNodeRef} style={style} className="flex items-center gap-2 bg-[#4472C4]/15 border border-[#4472C4] rounded-md px-2 py-1.5">
        <button type="button" {...attributes} {...listeners} className="cursor-grab text-[#4472C4]"><GripVertical className="w-4 h-4" /></button>
        <div className="flex-1 h-2.5 bg-[#4472C4] rounded-sm" />
        <span className="text-[11px] font-semibold text-[#4472C4] uppercase">Separador</span>
        <button type="button" disabled={index === 0} onClick={() => moveRow(index, index - 1)} className="p-1 text-slate-600 disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
        <button type="button" disabled={index === totalRows - 1} onClick={() => moveRow(index, index + 1)} className="p-1 text-slate-600 disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => removeRow(row.id)} className="p-1 text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
      </div>
    );
  }

  const vals = calculateRowValues(row, itbisEnabled, itbisRate);
  const filteredCatalog = catalog.filter((c) => c.description.toLowerCase().includes(row.description.toLowerCase().trim())).slice(0, 6);

  return (
    <div ref={setNodeRef} style={style} className={`p-2 rounded-md border ${row.rowType === 'detail' ? 'bg-amber-50/60 border-amber-200' : 'bg-white border-slate-200'}`}>
      <div className="flex items-start gap-1.5">
        <button type="button" {...attributes} {...listeners} className="mt-2 cursor-grab text-slate-400"><GripVertical className="w-4 h-4" /></button>
        <div className="flex-1 grid grid-cols-12 gap-1.5">
          <div className="col-span-3 sm:col-span-2">
            <label className="block text-[10px] font-medium text-slate-500">Código</label>
            <input type="text" value={row.code} onChange={(e) => updateRow(row.id, { code: e.target.value })} className="w-full px-2 py-1 text-xs border border-slate-300 rounded" />
          </div>
          <div className="col-span-9 sm:col-span-10 relative">
            <label className="block text-[10px] font-medium text-slate-500">{row.rowType === 'detail' ? 'Detalle del Pedido' : 'Descripción'}</label>
            <div className="relative">
              <input type="text" value={row.description} onFocus={() => setShowSuggestions(true)} onBlur={() => setTimeout(() => setShowSuggestions(false), 180)} onChange={(e) => { updateRow(row.id, { description: e.target.value }); setShowSuggestions(true); }} placeholder="Escribe o busca en catálogo..." className="w-full pl-2 pr-7 py-1 text-xs font-medium border border-slate-300 rounded" />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1.5" />
            </div>
            {showSuggestions && filteredCatalog.length > 0 && (
              <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-md shadow-lg max-h-44 overflow-y-auto">
                {filteredCatalog.map((item) => (
                  <button key={item.id} type="button" onMouseDown={() => { updateRow(row.id, { code: item.code, description: item.description, unitPrice: Number(item.default_price), itbisApplicable: item.default_itbis, rowType: item.row_type, zeroPriceLabel: Number(item.default_price) === 0 ? 'included' : 'zero' }); setShowSuggestions(false); }} className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-blue-50 flex items-center justify-between border-b last:border-b-0">
                    <span className="font-medium text-slate-800">{item.description}</span>
                    <span className="text-slate-500 font-mono">{formatMoney(Number(item.default_price), currency)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="col-span-3">
            <label className="block text-[10px] font-medium text-slate-500">Cant.</label>
            <input type="number" min="0" step="1" value={row.quantity} onChange={(e) => updateRow(row.id, { quantity: Math.max(0, Number(e.target.value)) })} className="w-full px-2 py-1 text-xs border border-slate-300 rounded" />
          </div>
          <div className="col-span-4">
            <label className="block text-[10px] font-medium text-slate-500">Precio</label>
            <input type="number" min="0" step="0.01" value={row.unitPrice} onChange={(e) => { const num = e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)); updateRow(row.id, { unitPrice: num, zeroPriceLabel: num === 0 ? 'included' : 'zero' }); }} className="w-full px-2 py-1 text-xs border border-slate-300 rounded" />
          </div>
          <div className="col-span-5">
            <label className="block text-[10px] font-medium text-slate-500">Subtotal</label>
            <div className="px-2 py-1 text-xs font-semibold bg-slate-100 border border-slate-200 rounded text-slate-700 truncate">
              {vals.subtotal === 0 && row.zeroPriceLabel === 'included' ? 'Incluido ($0.00)' : formatMoney(vals.subtotal, currency)}
            </div>
          </div>
          <div className="col-span-12 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px]">
            <div className="flex items-center gap-3">
              {row.unitPrice === 0 && (
                <label className="inline-flex items-center gap-1 text-slate-600 cursor-pointer">
                  <input type="checkbox" checked={row.zeroPriceLabel === 'included'} onChange={(e) => updateRow(row.id, { zeroPriceLabel: e.target.checked ? 'included' : 'zero' })} />
                  <span>Mostrar "Incluido"</span>
                </label>
              )}
              {itbisEnabled && row.rowType === 'item' && (
                <label className="inline-flex items-center gap-1 text-blue-700 font-medium cursor-pointer">
                  <input type="checkbox" checked={row.itbisApplicable} onChange={(e) => updateRow(row.id, { itbisApplicable: e.target.checked })} />
                  <span>ITBIS 18% ({formatMoney(vals.itbis, currency)})</span>
                </label>
              )}
            </div>
            <div className="flex items-center gap-1">
              {row.description.trim() !== '' && (
                <button type="button" onClick={() => onSaveToCatalog(row)} className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-slate-600 hover:text-blue-700 rounded">
                  <BookmarkPlus className="w-3 h-3" /><span>Guardar</span>
                </button>
              )}
              <button type="button" disabled={index === 0} onClick={() => moveRow(index, index - 1)} className="p-1 text-slate-500 disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
              <button type="button" disabled={index === totalRows - 1} onClick={() => moveRow(index, index + 1)} className="p-1 text-slate-500 disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => removeRow(row.id)} className="p-1 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const InvoiceItemsTable: React.FC<{ itbisRate: number; catalog: CatalogItem[] }> = ({ itbisRate, catalog }) => {
  const { draft, addRow, moveRow } = useInvoiceStore();
  const saveCatalogItem = useSaveCatalogItem();
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = draft.items.findIndex((i) => i.id === active.id);
    const newIndex = draft.items.findIndex((i) => i.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) moveRow(oldIndex, newIndex);
  };

  const handleSaveToCatalog = async (row: InvoiceRow) => {
    await saveCatalogItem.mutateAsync({ code: row.code, description: row.description.trim(), default_price: Number(row.unitPrice) || 0, default_itbis: row.itbisApplicable, row_type: row.rowType === 'detail' ? 'detail' : 'item' });
    setSavedToast(`"${row.description}" añadido al catálogo`);
    setTimeout(() => setSavedToast(null), 2500);
  };

  const remaining = MAX_TABLE_ROWS - draft.items.length;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">Filas ({draft.items.length}/{MAX_TABLE_ROWS})</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={remaining <= 0} onClick={() => addRow('item')} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-900 text-white rounded disabled:opacity-40"><Plus className="w-3.5 h-3.5" /><span>Producto/Servicio</span></button>
          <button type="button" disabled={remaining <= 0} onClick={() => addRow('divider')} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#4472C4] text-white rounded disabled:opacity-40"><Minus className="w-3.5 h-3.5" /><span>Separador Azul</span></button>
          <button type="button" disabled={remaining <= 0} onClick={() => addRow('detail')} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-amber-600 text-white rounded disabled:opacity-40"><Plus className="w-3.5 h-3.5" /><span>Detalle</span></button>
        </div>
      </div>
      {savedToast && <div className="text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded">{savedToast}</div>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={draft.items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {draft.items.map((row, idx) => (
              <SortableItemRow key={row.id} row={row} index={idx} totalRows={draft.items.length} itbisEnabled={draft.itbisEnabled} itbisRate={itbisRate} currency={draft.currency} catalog={catalog} onSaveToCatalog={handleSaveToCatalog} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
};