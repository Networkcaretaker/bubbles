import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, Map as MapIcon, MapPin, Trash2 } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { NotesSection } from '../../components/notes/NotesSection';
import { formatZonePrice, zonePricingLabel } from '../../functions/delivery_functions';
import { deliveryZoneHooks } from '../../hooks/deliveryHooks';
import { clientJobHooks } from '../../hooks/clientHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { DeliveryZoneForm } from './Form';
import type { DeliveryZoneValues } from './Form';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const zoneQuery = deliveryZoneHooks.useOne(id);
  const zone = zoneQuery.data;
  const { data: jobs = [] } = clientJobHooks.useList();
  const updateZone = deliveryZoneHooks.useUpdate();
  const removeZone = deliveryZoneHooks.useRemove();
  const { editing, setEditing, editButton } = useSectionEditing<'details'>();

  const backButton = <IconButton icon={ArrowLeft} label="Back to delivery zones" onClick={() => navigate('/delivery-zones')} />;

  if (zoneQuery.isLoading) {
    return (
      <BasePage title="Delivery Zone" icon={MapIcon} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (zoneQuery.error || !zone) {
    return (
      <BasePage title="Delivery Zone" icon={MapIcon} actions={backButton}>
        <ErrorState message={zoneQuery.error?.message ?? 'Delivery zone not found.'} onRetry={() => zoneQuery.refetch()} />
      </BasePage>
    );
  }

  const zoneJobs = jobs.filter((job) => job.deliveryZoneId === zone.id);
  const active = zone.status === 'active';

  const save = async (values: DeliveryZoneValues) => {
    try {
      await updateZone.mutateAsync({ id: zone.id, changes: values });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success('Delivery zone saved');
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${zone.name}?`,
      message: 'This can’t be undone. To stop offering it but keep its history, set it to Inactive instead.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeZone.mutateAsync(zone.id);
    } catch {
      return;
    }
    toast.success(`${zone.name} deleted`);
    navigate('/delivery-zones');
  };

  return (
    <BasePage
      title={zone.name}
      icon={MapIcon}
      actions={
        <>
          <IconButton icon={Trash2} label="Delete delivery zone" onClick={handleDelete} disabled={removeZone.isPending} />
          {backButton}
        </>
      }
    >
      <Panel>
        <div className="flex items-center gap-2">
          <Avatar name={zone.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">{zone.name}</p>
            <p className="truncate text-xs font-medium text-accent-300">Delivery zone · {formatZonePrice(zone)}</p>
          </div>
          <Badge tone={active ? 'success' : 'muted'}>{active ? 'Active' : 'Inactive'}</Badge>
        </div>
      </Panel>

      <Section title="Details" actions={editButton('details', 'Edit delivery zone')}>
        {editing === 'details' ? (
          <DeliveryZoneForm
            initial={{ name: zone.name, status: zone.status, pricing: zone.pricing, price: zone.price, places: zone.places }}
            onSubmit={save}
            onCancel={() => setEditing(null)}
            submitting={updateZone.isPending}
          />
        ) : (
          <>
            <p>
              <span className="text-muted-300">Price:</span> {zonePricingLabel(zone.pricing)}
              {zone.pricing !== 'free' && <> · {formatZonePrice(zone)}</>}
            </p>
            <DetailRow icon={MapPin}>{zone.places.length ? zone.places.join(', ') : <span className="text-muted-300">No ports or towns listed</span>}</DetailRow>
            <p className="text-muted-300">Each collection or delivery trip in this zone adds this charge to the work order.</p>
          </>
        )}
      </Section>

      <Section title={`Client Jobs${zoneJobs.length ? ` (${zoneJobs.length})` : ''}`}>
        {zoneJobs.length === 0 ? (
          <p className="text-muted-300">No Client Job has this as its usual zone. Set it on the Client Job, under Location.</p>
        ) : (
          zoneJobs.map((job) => (
            <Link key={job.id} to={`/client-jobs/${job.id}`} className="flex items-center gap-2 hover:text-accent-300">
              <Briefcase className="h-3 w-3 shrink-0" />
              <span className="font-bold">{job.name}</span>
            </Link>
          ))
        )}
      </Section>

      <NotesSection collection="delivery-zones" record={zone} placeholder="e.g. Ask the driver before quoting Formentor" />

      <RecordSection timestamp={zone.timestamp} createdBy={zone.createdBy} updatedBy={zone.updatedBy} />
    </BasePage>
  );
}
