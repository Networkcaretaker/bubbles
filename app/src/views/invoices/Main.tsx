import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Search } from 'lucide-react';
import type { Invoice } from '../../types/invoice_interface';
import { Page } from '../../components/ui/Page';
import { Panel } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/IconButton';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { formatEuro } from '../../functions/catalog_functions';
import { formatDay } from '../../functions/shared_functions';
import { invoiceHooks } from '../../hooks/invoiceHooks';
import { PAYMENT_STATUS_LABELS, PAYMENT_STATUS_TONES, invoiceCredit, invoiceDue, invoicePaymentStatus, isPayable } from '../../functions/payment_functions';

const SERIES_OPTIONS = [
  { value: 'F', label: 'Full invoices (F)' },
  { value: 'T', label: 'Simplified / tickets (T)' },
  { value: 'R', label: 'Corrective (R)' },
];

const PAYMENT_FILTER_OPTIONS = [
  { value: 'due', label: 'Unpaid or part paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'credit', label: 'Credit to move or refund' },
];

const matchesPayment = (invoice: Invoice, filter: string) =>
  !filter || (filter === 'due' ? invoiceDue(invoice) > 0 : filter === 'paid' ? isPayable(invoice) && invoiceDue(invoice) === 0 : invoiceCredit(invoice) > 0);

// Every invoice issued, newest first. Invoices are issued from their work order; they're never edited or deleted.
export default function Main() {
  const invoices = invoiceHooks.useList();
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [series, setSeries] = useState('');
  const [year, setYear] = useState('');
  const [payment, setPayment] = useState('');

  const years = [...new Set((invoices.data ?? []).map((invoice) => String(invoice.year)))].sort().reverse();

  const toggleFilter = () => {
    if (showFilter) {
      setSearch('');
      setSeries('');
      setYear('');
      setPayment('');
    }
    setShowFilter(!showFilter);
  };

  return (
    <Page title="Invoices" icon={Receipt} actions={<IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}>
      {showFilter && (
        <Panel>
          <div className="space-y-3">
            <Field label="Search">
              <Input type="search" placeholder="Number, client or tax number…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
            </Field>
            <FieldRow>
              <Field label="Series">
                <Select placeholder="All" options={SERIES_OPTIONS} value={series} onChange={(e) => setSeries(e.target.value)} />
              </Field>
              <Field label="Payment">
                <Select placeholder="All" options={PAYMENT_FILTER_OPTIONS} value={payment} onChange={(e) => setPayment(e.target.value)} />
              </Field>
              <Field label="Year">
                <Select placeholder="All" options={years.map((value) => ({ value, label: value }))} value={year} onChange={(e) => setYear(e.target.value)} />
              </Field>
            </FieldRow>
          </div>
        </Panel>
      )}

      <DataList
        query={invoices}
        getKey={(invoice) => invoice.id}
        filter={(invoice) =>
          matchesSearch(search, invoice.code, invoice.customer.name, invoice.customer.taxId) && (!series || invoice.series === series) && (!year || String(invoice.year) === year) && matchesPayment(invoice, payment)
        }
        empty={<EmptyState icon={Receipt} title="No invoices yet" message="Invoices are issued from a work order once its charges are confirmed." />}
        noMatchMessage="No invoices match your search or filters."
        renderItem={(invoice) => <InvoiceRow invoice={invoice} />}
      />
    </Page>
  );
}

export function InvoiceRow({ invoice }: { invoice: Invoice }) {
  return (
    <Link
      to={`/invoices/${invoice.id}`}
      className={`flex items-center gap-2 rounded-lg border border-accent-500/40 bg-brand-900/60 px-3 py-2 text-sm hover:border-accent-300 ${invoice.status === 'corrected' ? 'opacity-70' : ''}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold text-white">
          {invoice.code} · {invoice.customer.name}
        </span>
        <span className="block text-xs text-muted-300">
          {formatDay(invoice.issueDate)}
          {invoice.correctsCode && ` · cancels ${invoice.correctsCode}`}
          {invoice.correctedByCode && ` · cancelled by ${invoice.correctedByCode}`}
        </span>
      </span>
      {isPayable(invoice) && <Badge tone={PAYMENT_STATUS_TONES[invoicePaymentStatus(invoice)]}>{PAYMENT_STATUS_LABELS[invoicePaymentStatus(invoice)]}</Badge>}
      {invoiceCredit(invoice) > 0 && <Badge tone="warning">Credit {formatEuro(invoiceCredit(invoice))}</Badge>}
      {invoice.correctsId && <Badge tone="warning">Corrective</Badge>}
      {invoice.status === 'corrected' && <Badge tone="muted">Corrected</Badge>}
      <span className={`shrink-0 font-bold ${invoice.total < 0 ? 'text-warning-300' : 'text-accent-100'}`}>{formatEuro(invoice.total)}</span>
    </Link>
  );
}
