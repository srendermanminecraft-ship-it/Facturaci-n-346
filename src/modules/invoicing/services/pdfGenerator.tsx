import React from 'react';
import { Document, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import { saveAs } from 'file-saver';
import { InvoiceDraft, InvoiceSettings } from '../types/invoice';
import { buildExportFileName, buildWarrantyFootnote, calculateInvoiceTotals, calculateRowValues, formatDisplayDate, formatMoney, getPrintableRows } from '../utils/formatters';

const styles = StyleSheet.create({
  page: {
    size: 'LETTER',
    paddingTop: 34,
    paddingBottom: 34,
    paddingHorizontal: 82,
    fontFamily: 'Times-Roman',
    fontSize: 9,
    color: '#000000',
    backgroundColor: '#FFFFFF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  logoBox: { width: '24%', alignItems: 'flex-start', justifyContent: 'flex-start', paddingTop: 1 },
  logoImg: { maxHeight: 62, maxWidth: 135, objectFit: 'contain' },
  titleBox: { width: '50%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingTop: 3 },
  businessName: {
    fontSize: 15.5,
    fontFamily: 'Helvetica-Bold',
    letterSpacing: 0.4,
    textAlign: 'center',
    marginBottom: 4,
  },
  docSubtitle: {
    fontSize: 9.5,
    fontFamily: 'Times-Roman',
    textAlign: 'center',
  },
  rncText: { fontSize: 8.5, fontFamily: 'Times-Roman', marginTop: 2, textAlign: 'center' },
  metaBox: { width: '26%', alignItems: 'flex-end', justifyContent: 'flex-start', paddingTop: 3 },
  metaDateLine: { fontSize: 9, fontFamily: 'Times-Bold', textAlign: 'right' },
  metaNoLine: { fontSize: 9, fontFamily: 'Times-Bold', marginTop: 14, textAlign: 'right' },
  bold: { fontFamily: 'Times-Bold' },
  clientBox: { borderWidth: 1, borderColor: '#000000', marginBottom: 10 },
  clientRowTall: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#000000', minHeight: 35 },
  clientRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#000000' },
  clientRowLast: { flexDirection: 'row' },
  clientHalfLeft: { width: '50%', paddingTop: 4, paddingBottom: 6, paddingHorizontal: 6, borderRightWidth: 1, borderRightColor: '#000000' },
  clientHalfRight: { width: '50%', paddingTop: 4, paddingBottom: 6, paddingHorizontal: 6 },
  condTitle: { width: '23%', paddingVertical: 3, paddingHorizontal: 4, borderRightWidth: 1, borderRightColor: '#000000', textAlign: 'center', fontFamily: 'Times-Bold' },
  condOption: { width: '18%', paddingVertical: 3, paddingHorizontal: 3, borderRightWidth: 1, borderRightColor: '#000000', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  checkbox: { width: 9, height: 9, borderWidth: 1, borderColor: '#000000', marginLeft: 3, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { width: 5, height: 5, backgroundColor: '#000000' },
  condRef: { width: '23%', paddingVertical: 3, paddingHorizontal: 6 },
  currencyBanner: { textAlign: 'center', fontSize: 9, fontFamily: 'Times-Roman', marginBottom: 5 },
  tableContainer: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: '#000000' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#C0C0C0', borderBottomWidth: 1, borderBottomColor: '#000000', minHeight: 22, alignItems: 'center' },
  thCell: { paddingVertical: 4.5, paddingHorizontal: 3, borderRightWidth: 1, borderRightColor: '#000000', fontFamily: 'Times-Bold', textAlign: 'center', fontSize: 8.5 },
  trItemRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#000000', minHeight: 25 },
  trDetailRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#000000', minHeight: 16.5 },
  tdCell: { paddingVertical: 3, paddingHorizontal: 3, borderRightWidth: 1, borderRightColor: '#000000', textAlign: 'center', justifyContent: 'center', fontSize: 8.5, fontFamily: 'Times-Roman' },
  dividerRow: { height: 8.5, backgroundColor: '#4472C4', borderBottomWidth: 1, borderRightWidth: 1, borderColor: '#000000' },
  footerRow: { flexDirection: 'row', minHeight: 18 },
  noteCell: { paddingVertical: 3, paddingHorizontal: 5, borderRightWidth: 1, borderBottomWidth: 1, borderColor: '#000000', fontFamily: 'Times-Bold', textAlign: 'center', fontSize: 8 },
  bottomFloatingRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginTop: 10, gap: 12 },
  floatingWarranty: { width: '62%', paddingTop: 3, fontFamily: 'Times-Bold', fontSize: 8, textAlign: 'center', lineHeight: 1.25 },
  totalBox: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: '#000000' },
  totalHeader: { backgroundColor: '#4472C4', color: '#FFFFFF', fontFamily: 'Times-Bold', textAlign: 'center', paddingVertical: 2.5, borderRightWidth: 1, borderBottomWidth: 1, borderColor: '#000000', fontSize: 9 },
  totalValue: { fontFamily: 'Times-Bold', textAlign: 'center', paddingVertical: 4, borderRightWidth: 1, borderBottomWidth: 1, borderColor: '#000000', fontSize: 9.5 },
});

const InvoicePdfDocument: React.FC<{ draft: InvoiceDraft; settings: InvoiceSettings }> = ({ draft, settings }) => {
  const rows = getPrintableRows(draft.items);
  const totals = calculateInvoiceTotals(draft.items, draft.itbisEnabled, settings.itbis_rate);
  const warrantyText = buildWarrantyFootnote(draft.noteWarrantyTemplate, draft.warrantyValue, draft.warrantyUnit);
  const cols = draft.itbisEnabled
    ? { code: '14%', desc: '35%', qty: '11%', price: '13%', sub: '14%', itbis: '13%' }
    : { code: '16%', desc: '38%', qty: '12%', price: '17%', sub: '17%', itbis: '0%' };
  const rightTotalWidth = draft.itbisEnabled ? '28%' : '34%';

  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.headerRow}>
          <View style={styles.logoBox}>{settings.logo_url ? <Image src={settings.logo_url} style={styles.logoImg} /> : null}</View>
          <View style={styles.titleBox}>
            <Text style={styles.businessName}>{settings.business_name}</Text>
            <Text style={styles.docSubtitle}>{draft.docTitle}</Text>
            {draft.ncfEnabled && settings.rnc ? <Text style={styles.rncText}>RNC: {settings.rnc}</Text> : null}
          </View>
          <View style={styles.metaBox}>
            <Text style={styles.metaDateLine}>Fecha: {formatDisplayDate(draft.issueDate)}</Text>
            <Text style={styles.metaNoLine}>No: {draft.docNumber}</Text>
            {draft.ncfEnabled ? (
              <>
                <Text style={{ fontSize: 8.5, fontFamily: 'Times-Bold', marginTop: 6, textAlign: 'right' }}>NCF: {draft.ncfNumber}</Text>
                <Text style={{ fontSize: 7.5, fontFamily: 'Times-Roman', textAlign: 'right' }}>Venc. Sec.: {formatDisplayDate(draft.ncfExpiration)}</Text>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.clientBox}>
          <View style={styles.clientRowTall}>
            <View style={styles.clientHalfLeft}><Text><Text style={styles.bold}>Nombre/s: {draft.clientName}</Text></Text></View>
            <View style={styles.clientHalfRight}><Text><Text style={styles.bold}>Dirección: {draft.clientAddress.trim() || 'N/A'}</Text></Text></View>
          </View>
          {(draft.ncfEnabled || draft.clientRnc.trim() || draft.clientPhone.trim()) && (
            <View style={styles.clientRow}>
              <View style={styles.clientHalfLeft}><Text><Text style={styles.bold}>RNC / Cédula: </Text>{draft.clientRnc.trim() || 'N/A'}</Text></View>
              <View style={styles.clientHalfRight}><Text><Text style={styles.bold}>Teléfono: </Text>{draft.clientPhone.trim() || 'N/A'}</Text></View>
            </View>
          )}
          <View style={styles.clientRowLast}>
            <Text style={styles.condTitle}>Cond. De venta</Text>
            <View style={styles.condOption}><Text style={styles.bold}>Contado</Text><View style={styles.checkbox}>{draft.saleCondition === 'contado' && <View style={styles.checkboxChecked} />}</View></View>
            <View style={styles.condOption}><Text style={styles.bold}>Depósito</Text><View style={styles.checkbox}>{draft.saleCondition === 'deposito' && <View style={styles.checkboxChecked} />}</View></View>
            <View style={styles.condOption}><Text style={styles.bold}>Crédito</Text><View style={styles.checkbox}>{draft.saleCondition === 'credito' && <View style={styles.checkboxChecked} />}</View></View>
            <View style={styles.condRef}><Text style={styles.bold}>No: {draft.saleRef}</Text></View>
          </View>
        </View>

        <Text style={styles.currencyBanner}>Precios en {draft.currency} $</Text>

        <View style={styles.tableContainer}>
          <View style={styles.tableHeader}>
            <Text style={[styles.thCell, { width: cols.code }]}>Código:</Text>
            <Text style={[styles.thCell, { width: cols.desc }]}>Descripción:</Text>
            <Text style={[styles.thCell, { width: cols.qty }]}>Cant.</Text>
            <Text style={[styles.thCell, { width: cols.price }]}>Precio:</Text>
            <Text style={[styles.thCell, { width: cols.sub }]}>Subtotal:</Text>
            {draft.itbisEnabled && <Text style={[styles.thCell, { width: cols.itbis }]}>ITBIS</Text>}
          </View>
          {rows.map((row) => {
            if (row.rowType === 'divider') return <View key={row.id} style={styles.dividerRow} />;
            const isBlank = row.description.trim() === '' && row.code.trim() === '' && row.unitPrice === 0;
            const vals = calculateRowValues(row, draft.itbisEnabled, settings.itbis_rate);
            const isDetail = row.rowType === 'detail';
            return (
              <View key={row.id} style={isDetail ? styles.trDetailRow : styles.trItemRow}>
                <Text style={[styles.tdCell, { width: cols.code }]}>{row.code}</Text>
                <Text style={[styles.tdCell, { width: cols.desc }, !isDetail ? styles.bold : {}]}>{row.description}</Text>
                <Text style={[styles.tdCell, { width: cols.qty }]}>{isBlank || isDetail ? '' : row.quantity}</Text>
                <Text style={[styles.tdCell, { width: cols.price }]}>{isBlank || isDetail ? '' : row.unitPrice === 0 && row.zeroPriceLabel === 'included' ? 'Incluido' : formatMoney(row.unitPrice, draft.currency)}</Text>
                <Text style={[styles.tdCell, { width: cols.sub }]}>{isBlank ? '' : vals.subtotal === 0 && row.zeroPriceLabel === 'included' ? 'Incluido' : formatMoney(vals.subtotal, draft.currency)}</Text>
                {draft.itbisEnabled && <Text style={[styles.tdCell, { width: cols.itbis }]}>{isBlank || isDetail ? '' : formatMoney(vals.itbis, draft.currency)}</Text>}
              </View>
            );
          })}
          {draft.showNoteTop && (
            <View style={styles.footerRow}>
              <Text style={[styles.noteCell, { width: draft.itbisEnabled ? '49%' : '54%' }]}>{draft.noteTopText}</Text>
              <Text style={[styles.tdCell, { width: draft.itbisEnabled ? '24%' : '29%' }]} />
              <Text style={[styles.tdCell, { width: cols.sub }]} />
              {draft.itbisEnabled && <Text style={[styles.tdCell, { width: cols.itbis }]} />}
            </View>
          )}
          {draft.itbisEnabled && (
            <View style={styles.footerRow}>
              <Text style={[styles.tdCell, { width: '60%', borderBottomWidth: 1 }]} />
              <Text style={[styles.tdCell, styles.bold, { width: cols.sub, borderBottomWidth: 1 }]}>{formatMoney(totals.subtotalSum, draft.currency)}</Text>
              <Text style={[styles.tdCell, styles.bold, { width: cols.itbis, borderBottomWidth: 1 }]}>{formatMoney(totals.itbisSum, draft.currency)}</Text>
            </View>
          )}
        </View>

        <View style={styles.bottomFloatingRow}>
          <Text style={styles.floatingWarranty}>{warrantyText}</Text>
          <View style={[styles.totalBox, { width: rightTotalWidth }]}>
            <Text style={styles.totalHeader}>Total:</Text>
            <Text style={styles.totalValue}>{formatMoney(totals.grandTotal, draft.currency)}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
};

export async function exportInvoiceToPdf(draft: InvoiceDraft, settings: InvoiceSettings): Promise<void> {
  const blob = await pdf(<InvoicePdfDocument draft={draft} settings={settings} />).toBlob();
  saveAs(blob, buildExportFileName(draft, 'pdf'));
}