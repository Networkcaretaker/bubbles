import { useMemo, useState } from 'react';
import { Map as MapIcon, Plus, Search } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { Panel } from '../../components/ui/Card';
import { DataList } from '../../components/ui/DataList';
import { EmptyState } from '../../components/ui/States';
import { Field, FieldRow, Input, Select } from '../../components/ui/Form';
import { matchesSearch } from '../../lib/search';
import { STATUS_OPTIONS } from '../../functions/catalog_functions';
import { NEW_DELIVERY_ZONE, ZONE_PRICING_OPTIONS } from '../../functions/delivery_functions';
import { deliveryZoneHooks } from '../../hooks/deliveryHooks';
import { clientJobHooks } from '../../hooks/clientHooks';
import { toast } from '../../stores/toastStore';
import Card from './Card';
import { DeliveryZoneForm } from './Form';
import type { DeliveryZoneValues } from './Form';

export default function Main() {
  const zones = deliveryZoneHooks.useList();
  const { data: jobs = [] } = clientJobHooks.useList();
  const createZone = deliveryZoneHooks.useCreate();

  const [adding, setAdding] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState('');
  const [pricing, setPricing] = useState('');
  const [status, setStatus] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const jobCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of jobs) if (job.deliveryZoneId) counts.set(job.deliveryZoneId, (counts.get(job.deliveryZoneId) ?? 0) + 1);
    return counts;
  }, [jobs]);

  const toggleFilter = () => {
    // Closing the filter also clears it, so nothing stays hidden by accident
    if (showFilter) {
      setSearch('');
      setPricing('');
      setStatus('');
    }
    setShowFilter(!showFilter);
  };

  const handleAdd = async (values: DeliveryZoneValues) => {
    try {
      await createZone.mutateAsync({ ...values, notes: [] });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${values.name} added`);
    setAdding(false);
  };

  return (
    <Page
      title="Delivery Zones"
      icon={MapIcon}
      actions={
        <>
          <IconButton icon={Plus} label="Add delivery zone" active={adding} onClick={() => setAdding(!adding)} />
          {!adding && <IconButton icon={Search} label="Search and filter" active={showFilter} onClick={toggleFilter} />}
        </>
      }
    >
      {adding && (
        <Panel>
          <div className="space-y-3">
            <p className="text-lg font-bold text-white">New delivery zone</p>
            <DeliveryZoneForm
              initial={NEW_DELIVERY_ZONE}
              onSubmit={handleAdd}
              onCancel={() => setAdding(false)}
              submitLabel="Add delivery zone"
              submitting={createZone.isPending}
            />
          </div>
        </Panel>
      )}

      {!adding && showFilter && (
        <Panel>
          <div className="space-y-3">
            <Field label="Search">
              <Input type="search" placeholder="Name, port or town…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
            </Field>
            <FieldRow>
              <Field label="Price">
                <Select placeholder="All" options={ZONE_PRICING_OPTIONS} value={pricing} onChange={(e) => setPricing(e.target.value)} />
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
          query={zones}
          getKey={(zone) => zone.id}
          filter={(zone) =>
            matchesSearch(search, zone.name, ...zone.places) && (!pricing || zone.pricing === pricing) && (!status || zone.status === status)
          }
          empty={
            <EmptyState
              icon={MapIcon}
              title="No delivery zones yet"
              message="Add zones with the + button, e.g. Free (regular ports), Zone 1 €30, Zone 2 €40, Distance €2/km."
            />
          }
          noMatchMessage="No delivery zones match your search or filters."
          renderItem={(zone) => (
            <Card
              zone={zone}
              jobCount={jobCounts.get(zone.id) ?? 0}
              expanded={expandedId === zone.id}
              onToggle={() => setExpandedId((current) => (current === zone.id ? null : zone.id))}
            />
          )}
        />
      )}
    </Page>
  );
}
