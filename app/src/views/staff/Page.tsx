import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, CalendarDays, Clock, Euro, IdCard, Lock, Mail, Phone, StickyNote, Trash2, UserRound, UserRoundCog } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState, NotSet } from '../../components/ui/States';
import { RecordSection } from '../../components/ui/RecordSection';
import { staffHooks } from '../../hooks/staffHooks';
import { useCurrentUser } from '../../hooks/userHooks';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import { canManageStaff, staffStatusInfo, workDates } from '../../functions/staff_functions';
import { ROLE_TONES, roleLabel } from '../../functions/user_functions';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import type { NamedStaff, StaffPrivate, StaffValues } from '../../types/staff_interface';
import { PrivateForm, StaffForm } from './Form';

// /staff/:id: one staff member: their user (name, phone, email), work details, private details (managers and themselves) and a link to their hours
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const query = staffHooks.useOneNamed(id);
  const backButton = <IconButton icon={ArrowLeft} label="Back to staff" onClick={() => navigate('/staff')} />;

  if (query.isLoading) {
    return (
      <BasePage title="Staff member" icon={UserRoundCog} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (query.error || !query.data) {
    return (
      <BasePage title="Staff member" icon={UserRoundCog} actions={backButton}>
        <ErrorState message={query.error?.message ?? 'Staff member not found.'} onRetry={() => query.refetch()} />
      </BasePage>
    );
  }
  return <StaffView member={query.data} backButton={backButton} />;
}

function StaffView({ member, backButton }: { member: NamedStaff; backButton: ReactNode }) {
  const navigate = useNavigate();
  const { data: me } = useCurrentUser();
  const update = staffHooks.useUpdate();
  const remove = staffHooks.useRemove();
  const { editing, setEditing, editButton } = useSectionEditing<'details' | 'private'>();
  const canManage = canManageStaff(me);
  const isMe = Boolean(me) && member.userId === me?.id;
  const status = staffStatusInfo(member.status);

  const save = async (values: StaffValues) => {
    try {
      await update.mutateAsync({ id: member.id, changes: values });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success('Saved');
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${member.name}?`,
      message: 'Only for someone added by mistake. Someone who has stopped working here should be set to Left instead, so their hours stay linked to them. This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(member.id);
    } catch {
      return;
    }
    toast.success(`${member.name} deleted`);
    navigate('/staff');
  };

  const initial: StaffValues = {
    userId: member.userId,
    status: member.status,
    startDate: member.startDate ?? null,
    finishDate: member.finishDate ?? null,
    contractHours: member.contractHours ?? null,
  };

  return (
    <BasePage
      title={member.name}
      icon={UserRoundCog}
      actions={
        <>
          <IconButton icon={CalendarClock} label="Hours" onClick={() => navigate(canManage ? `/hours?person=${member.id}` : '/hours')} />
          {canManage && <IconButton icon={Trash2} label="Delete staff member" onClick={handleDelete} disabled={remove.isPending} />}
          {backButton}
        </>
      }
    >
      <Panel>
        <div className="flex items-center gap-3">
          <Avatar name={member.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-white">
              {member.name}
              {isMe && <span className="text-sm font-normal text-accent-300"> (you)</span>}
            </p>
            <p className="truncate text-xs font-medium text-accent-300">{workDates(member) || 'Staff member'}</p>
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
      </Panel>

      <Section title="Details" actions={canManage && editButton('details', 'Edit details')}>
        {editing === 'details' ? (
          <StaffForm initial={initial} staffId={member.id} onSubmit={save} onCancel={() => setEditing(null)} submitting={update.isPending} />
        ) : (
          <>
            <DetailRow icon={UserRound}>
              <Link to={`/users/${member.userId}`} className="font-bold hover:text-accent-300">
                {member.name}
              </Link>
              {member.role && (
                <span className="ml-2">
                  <Badge tone={ROLE_TONES[member.role]}>{roleLabel(member.role)}</Badge>
                </span>
              )}
            </DetailRow>
            <DetailRow icon={Phone}>{member.phone || <NotSet>No phone</NotSet>}</DetailRow>
            <DetailRow icon={Mail}>{member.email || <NotSet>No email</NotSet>}</DetailRow>
            <DetailRow icon={CalendarDays}>{workDates(member) || <NotSet>Start date not set</NotSet>}</DetailRow>
            <DetailRow icon={Clock}>{member.contractHours ? `${member.contractHours} hours a week` : <NotSet>Contracted hours not set</NotSet>}</DetailRow>
          </>
        )}
      </Section>

      {(canManage || isMe) && (
        <PrivateSection member={member} canEdit={canManage} editing={editing === 'private'} editButton={editButton('private', 'Edit private details')} onDone={() => setEditing(null)} />
      )}

      <RecordSection timestamp={member.timestamp} createdBy={member.createdBy} updatedBy={member.updatedBy} />
    </BasePage>
  );
}

function PrivateSection({ member, canEdit, editing, editButton, onDone }: {
  member: NamedStaff;
  canEdit: boolean;
  editing: boolean;
  editButton: ReactNode;
  onDone: () => void;
}) {
  const { data: details, isLoading, error } = staffHooks.usePrivate(member.id);
  const save = staffHooks.useSavePrivate();

  const handleSave = async (values: StaffPrivate) => {
    try {
      await save.mutateAsync({ id: member.id, details: values });
    } catch {
      return;
    }
    toast.success('Private details saved');
    onDone();
  };

  return (
    <Section title="Private details" actions={canEdit && details && editButton}>
      <p className="flex items-center gap-1 text-muted-300">
        <Lock className="h-3 w-3" /> Only owners, managers and {member.name} can see these
      </p>
      {isLoading ? (
        <LoadingState />
      ) : error || !details ? (
        <p className="text-danger-300">{error?.message ?? 'Couldn’t load the private details.'}</p>
      ) : editing ? (
        <PrivateForm initial={details} onSubmit={handleSave} onCancel={onDone} submitting={save.isPending} />
      ) : (
        <>
          <DetailRow icon={Euro}>{details.hourlyRate !== null ? `€${details.hourlyRate.toFixed(2)} an hour` : <NotSet>Hourly rate not set</NotSet>}</DetailRow>
          <DetailRow icon={IdCard}>{details.idNumber ? `DNI / NIE ${details.idNumber}` : <NotSet>No ID number</NotSet>}</DetailRow>
          <DetailRow icon={IdCard}>{details.socialSecurityNumber ? `NSS ${details.socialSecurityNumber}` : <NotSet>No social security number</NotSet>}</DetailRow>
          <DetailRow icon={StickyNote}>{details.notes ? <span className="whitespace-pre-wrap">{details.notes}</span> : <NotSet>No notes</NotSet>}</DetailRow>
        </>
      )}
    </Section>
  );
}
