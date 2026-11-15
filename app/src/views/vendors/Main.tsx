import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Handshake, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { VENDOR_TYPE_OPTIONS, vendorTypeLabel } from '../../functions/vendor_functions';
import { vendorHooks } from '../../hooks/vendorHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { VendorDetailsForm } from './Form';
import type { VendorDetailsValues } from './Form';

export default function Main() {
  const navigate = useNavigate();
  const vendors = vendorHooks.useList();
  const createVendor = vendorHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setType('');
      setStatus('');
    }
    setShowFilter(!showFilter);
  };

  // New vendors start with their details; contact and arrangements are added on their page
  const handleAdd = async (details: VendorDetailsValues) => {
    let created;
    try {
      created = await createVendor.mutateAsync({
        ...details,
        contactPerson: '',
        phone: '',
        email: '',
        address: {},
        goingOut: null,
        comingBack: null,
        turnaroundDays: null,
        paymentMethod: null,
        notes: '',
      });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${details.name} added. Add their contact details below.`);
    navigate(`/vendors/${created.id}`);
  };

  return (
    <Page
      title="Vendors"
      icon={Handshake}
      actions={
        <>
          <IconButton icon={Plus} label="Add vendor" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New vendor</p>
            <VendorDetailsForm
              initial={{ name: '', type: 'carpet-cleaner', status: 'active', taxId: '' }}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add vendor"
              submitting={createVendor.isPending}
            />
          </div>
        </Panel>
      )}

      {/* While adding, only the form is shown */}
      {!adding && showFilter && (
        <Panel>
          <div className="space-y-3">
            <Field label="Search">
              <Input
                type="search"
                placeholder="Name, contact, phone, email or NIF…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </Field>
            <FieldRow>
              <Field label="Type">
                <Select placeholder="All" options={VENDOR_TYPE_OPTIONS} value={type} onChange={(e) => setType(e.target.value)} />
              </Field>
              <Field label="Status">
                <Select placeholder="All" options={STATUS_OPTIONS} value={status} onChange={(e) => setStatus(e.target.value)} />
              </Field>
            </FieldRow>
          </div>
        </Panel>
      )}

      {!adding && (
        <DataList
          query={vendors}
          getKey={(vendor) => vendor.id}
          filter={(vendor) =>
            matchesSearch(search, vendor.name, vendor.contactPerson, vendor.phone, vendor.email, vendor.taxId, vendorTypeLabel(vendor.type)) &&
            (!type || vendor.type === type) &&
            (!status || vendor.status === status)
          }
          empty={<EmptyState icon={Handshake} title="No vendors yet" message="Add a vendor with the + button at the top." />}
          noMatchMessage="No vendors match your search or filters."
          renderItem={(vendor) => (
            <Card
              vendor={vendor}
              expanded={expandedId === vendor.id}
              onToggle={() => setExpandedId((current) => (current === vendor.id ? null : vendor.id))}
            />
          )}
        />
      )}
    </Page>
  );
}
