import type { Invoice, InvoiceParty } from '../../types/invoice_interface';
import { formatEuro, pricingUnitLabel } from '../../functions/catalog_functions';
import { formatAddress } from '../../functions/shared_functions';
import { ivaRateLabel } from '../../functions/invoice_functions';

// The invoice as printed (Phase 10a): white A4, Spanish / English labels. Shown on the invoice page and printed with
// the browser (only this part prints). The VeriFactu QR code is added in 10c.
export function InvoiceDocument({ invoice }: { invoice: Invoice }) {
  const corrective = Boolean(invoice.correctsId);
  const title = corrective ? 'Factura rectificativa / Corrective invoice' : invoice.kind === 'simplified' ? 'Factura simplificada / Simplified invoice' : 'Factura / Invoice';
  const day = new Date(`${invoice.issueDate}T12:00:00`).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

  return (
    <div className="print-area rounded-lg bg-white p-6 text-sm text-neutral-900 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Party party={invoice.issuer} />
        <div className="text-right">
          <p className="text-lg font-bold">{title}</p>
          <p className="text-base font-bold">{invoice.code}</p>
          <p>Fecha / Date: {day}</p>
          {corrective && (
            <p className="mt-1 max-w-xs text-xs">
              Rectifica la factura / Corrects invoice <span className="font-bold">{invoice.correctsCode}</span>
              {invoice.correctionReason && <> · Motivo / Reason: {invoice.correctionReason}</>}
            </p>
          )}
        </div>
      </div>

      {(invoice.kind === 'full' || invoice.customer.taxId || invoice.customer.name) && (
        <div className="mt-5 rounded border border-neutral-300 p-3">
          <p className="text-xs uppercase text-neutral-500">Cliente / Client</p>
          <Party party={invoice.customer} />
        </div>
      )}

      <table className="mt-5 w-full border-collapse text-left">
        <thead>
          <tr className="border-b-2 border-neutral-800 text-xs uppercase text-neutral-600">
            <th className="py-1 pr-2 font-medium">Concepto / Description</th>
            <th className="py-1 pr-2 text-right font-medium">Cant. / Qty</th>
            <th className="py-1 pr-2 text-right font-medium">Precio / Price</th>
            <th className="py-1 text-right font-medium">Importe / Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line, index) => (
            <tr key={index} className="border-b border-neutral-200 align-top">
              <td className="py-1 pr-2">{line.description}</td>
              <td className="whitespace-nowrap py-1 pr-2 text-right">
                {line.quantity}
                {line.unit !== 'fixed' && line.unit !== 'per_item' && <span className="text-xs text-neutral-500"> {pricingUnitLabel(line.unit).replace(/^per /i, '')}</span>}
              </td>
              <td className="whitespace-nowrap py-1 pr-2 text-right">{formatEuro(line.unitPrice)}</td>
              <td className="whitespace-nowrap py-1 text-right">{formatEuro(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end">
        <table className="text-right">
          <tbody>
            {invoice.ivaLines.map((line) => (
              <tr key={line.rate}>
                <td className="pr-4 text-neutral-600">Base imponible / Taxable base ({ivaRateLabel(line.rate)})</td>
                <td>{formatEuro(line.base)}</td>
              </tr>
            ))}
            {invoice.ivaLines.map((line) => (
              <tr key={`iva-${line.rate}`}>
                <td className="pr-4 text-neutral-600">Cuota IVA / IVA ({ivaRateLabel(line.rate)})</td>
                <td>{formatEuro(line.iva)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-neutral-800 text-base font-bold">
              <td className="pr-4 pt-1">Total</td>
              <td className="pt-1">{formatEuro(invoice.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {invoice.footer && <p className="mt-6 whitespace-pre-line border-t border-neutral-300 pt-2 text-xs text-neutral-600">{invoice.footer}</p>}
    </div>
  );
}

function Party({ party }: { party: InvoiceParty }) {
  const hasAddress = Object.values(party.address ?? {}).some(Boolean);
  return (
    <div>
      <p className="font-bold">{party.name}</p>
      {party.taxId && <p>NIF: {party.taxId}</p>}
      {hasAddress && <p className="max-w-xs">{formatAddress(party.address)}</p>}
    </div>
  );
}
