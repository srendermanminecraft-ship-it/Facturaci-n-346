import React from 'react';
import { InvoiceDraft, InvoiceSettings } from '../types/invoice';
import { buildWarrantyFootnote, calculateInvoiceTotals, calculateRowValues, formatDisplayDate, formatMoney, getPrintableRows } from '../utils/formatters';

export const InvoiceLivePreview: React.FC<{ draft: InvoiceDraft; settings: InvoiceSettings }> = ({ draft, settings }) => {
  const rows = getPrintableRows(draft.items);
  const totals = calculateInvoiceTotals(draft.items, draft.itbisEnabled, settings.itbis_rate);
  const warrantyFootnote = buildWarrantyFootnote(draft.noteWarrantyTemplate, draft.warrantyValue, draft.warrantyUnit);
  const hasItbis = draft.itbisEnabled;
  const colSpanTotal = hasItbis ? 6 : 5;

  return (
    <div
      className="print-only-container mx-auto bg-white text-black shadow-lg border border-slate-300 select-none"
      style={{
        width: '8.5in',
        minHeight: '11in',
        padding: '0.45in 1.15in',
        fontFamily: '"Times New Roman", Times, serif',
        fontSize: '11px',
      }}
    >
      {/* Encabezado: Logo +25% izq | Título Century Gothic centro | Fecha y No. en negrita der */}
      <div className="flex items-start justify-between mb-4">
        <div className="w-[24%] flex items-center justify-start pt-0.5">
          {settings.logo_url ? (
            <img src={settings.logo_url} alt={settings.business_name} className="max-h-[73px] max-w-[156px] object-contain" />
          ) : (
            <div className="h-[62px] w-[130px] border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400">
              Logo en Ajustes
            </div>
          )}
        </div>

        <div className="w-[50%] text-center px-2 pt-1">
          <h1
            className="text-[19px] font-bold leading-tight tracking-tight"
            style={{ fontFamily: '"Century Gothic", "Tw Cen MT", Arial, sans-serif' }}
          >
            {settings.business_name}
          </h1>
          <p className="text-[11.5px] mt-1" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
            {draft.docTitle}
          </p>
          {draft.ncfEnabled && settings.rnc && (
            <p className="text-[10.5px] mt-0.5 font-medium">RNC: {settings.rnc}</p>
          )}
        </div>

        <div className="w-[26%] text-right text-[11.5px] font-bold pt-1">
          <div>
            <span>Fecha: {formatDisplayDate(draft.issueDate)}</span>
          </div>
          <div className="mt-4">
            <span>No: {draft.docNumber}</span>
          </div>
          {draft.ncfEnabled && (
            <>
              <div className="mt-2">
                <span>NCF: {draft.ncfNumber}</span>
              </div>
              <div className="text-[9.5px] font-normal">Venc. Sec.: {formatDisplayDate(draft.ncfExpiration)}</div>
            </>
          )}
        </div>
      </div>

      {/* Bloque Cliente con mayor altura en Nombre/s y Dirección */}
      <table className="w-full border-collapse border border-black text-[11px] mb-3">
        <tbody>
          <tr className="h-[38px] align-top">
            <td className="border border-black px-2 py-1.5 w-1/2 font-bold">Nombre/s: {draft.clientName}</td>
            <td className="border border-black px-2 py-1.5 w-1/2 font-bold">Dirección: {draft.clientAddress.trim() || 'N/A'}</td>
          </tr>
          {(draft.ncfEnabled || draft.clientRnc.trim() !== '' || draft.clientPhone.trim() !== '') && (
            <tr className="h-[24px]">
              <td className="border border-black px-2 py-1 w-1/2">
                <span className="font-bold">RNC / Cédula: </span>{draft.clientRnc.trim() || 'N/A'}
              </td>
              <td className="border border-black px-2 py-1 w-1/2">
                <span className="font-bold">Teléfono: </span>{draft.clientPhone.trim() || 'N/A'}
              </td>
            </tr>
          )}
          <tr>
            <td colSpan={2} className="p-0">
              <div className="flex items-stretch">
                <div className="w-[23%] border-r border-black px-2 py-1 text-center font-bold">Cond. De venta</div>
                {(['contado', 'deposito', 'credito'] as const).map((cond) => (
                  <div
                    key={cond}
                    className="w-[18%] border-r border-black px-1.5 py-1 flex items-center justify-center gap-1 font-bold"
                  >
                    <span>{cond === 'deposito' ? 'Depósito' : cond === 'credito' ? 'Crédito' : 'Contado'}</span>
                    <span className="inline-flex items-center justify-center w-3.5 h-3.5 border border-black">
                      {draft.saleCondition === cond && <span className="w-2 h-2 bg-black block" />}
                    </span>
                  </div>
                ))}
                <div className="w-[23%] px-2 py-1 font-bold">No: {draft.saleRef}</div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <div className="text-center text-[11px] mb-1.5">Precios en {draft.currency} $</div>

      {/* Tabla principal con celdas más altas y estilo cuadrado */}
      <table className="w-full border-collapse border border-black text-[11px]">
        <thead>
          <tr className="bg-[#C0C0C0] font-bold text-center h-[28px]">
            <th className={`border border-black py-1.5 px-1 ${hasItbis ? 'w-[14%]' : 'w-[16%]'}`}>Código:</th>
            <th className={`border border-black py-1.5 px-1 ${hasItbis ? 'w-[35%]' : 'w-[38%]'}`}>Descripción:</th>
            <th className={`border border-black py-1.5 px-1 ${hasItbis ? 'w-[11%]' : 'w-[12%]'}`}>Cant.</th>
            <th className={`border border-black py-1.5 px-1 ${hasItbis ? 'w-[13%]' : 'w-[17%]'}`}>Precio:</th>
            <th className={`border border-black py-1.5 px-1 ${hasItbis ? 'w-[14%]' : 'w-[17%]'}`}>Subtotal:</th>
            {hasItbis && <th className="border border-black py-1.5 px-1 w-[13%]">ITBIS</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            if (row.rowType === 'divider') {
              return (
                <tr key={row.id}>
                  <td colSpan={colSpanTotal} className="border border-black bg-[#4472C4] h-[11px] p-0" />
                </tr>
              );
            }
            const isBlank = row.description.trim() === '' && row.code.trim() === '' && row.unitPrice === 0;
            const isDetail = row.rowType === 'detail';
            const vals = calculateRowValues(row, draft.itbisEnabled, settings.itbis_rate);
            const rowHeight = isDetail ? 'h-[21px]' : 'h-[32px]';
            return (
              <tr key={row.id} className={`${rowHeight} text-center`}>
                <td className="border border-black px-1 py-1">{row.code}</td>
                <td className={`border border-black px-1.5 py-1 ${!isDetail ? 'font-bold' : ''}`}>{row.description}</td>
                <td className="border border-black px-1 py-1">{isBlank || isDetail ? '' : row.quantity}</td>
                <td className="border border-black px-1 py-1">
                  {isBlank || isDetail ? '' : row.unitPrice === 0 && row.zeroPriceLabel === 'included' ? 'Incluido' : formatMoney(row.unitPrice, draft.currency)}
                </td>
                <td className="border border-black px-1 py-1">
                  {isBlank ? '' : vals.subtotal === 0 && row.zeroPriceLabel === 'included' ? 'Incluido' : formatMoney(vals.subtotal, draft.currency)}
                </td>
                {hasItbis && (
                  <td className="border border-black px-1 py-1">
                    {isBlank || isDetail ? '' : formatMoney(vals.itbis, draft.currency)}
                  </td>
                )}
              </tr>
            );
          })}
          {draft.showNoteTop && (
            <tr className="h-[22px]">
              <td colSpan={2} className="border border-black px-2 py-0.5 text-center font-bold text-[10px]">{draft.noteTopText}</td>
              <td className="border border-black" />
              <td className="border border-black" />
              <td className="border border-black" />
              {hasItbis && <td className="border border-black" />}
            </tr>
          )}
          {hasItbis && (
            <tr className="h-[24px]">
              <td colSpan={4} className="border border-black" />
              <td className="border border-black px-1 py-0.5 text-center font-bold">{formatMoney(totals.subtotalSum, draft.currency)}</td>
              <td className="border border-black px-1 py-0.5 text-center font-bold">{formatMoney(totals.itbisSum, draft.currency)}</td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Garantía flotando afuera a la izquierda, alineada al lado del bloque Total */}
      <div className="flex items-start justify-between gap-4 mt-3">
        <div className="w-[62%] pt-1 text-center font-bold text-[10px] leading-snug">
          {warrantyFootnote}
        </div>
        <table className={`border-collapse border border-black text-center ${hasItbis ? 'w-[28%]' : 'w-[34%]'}`}>
          <tbody>
            <tr>
              <td className="border border-black bg-[#4472C4] text-white font-bold py-0.5 text-[11px]">Total:</td>
            </tr>
            <tr>
              <td className="border border-black font-bold py-1.5 text-[12px]">{formatMoney(totals.grandTotal, draft.currency)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};