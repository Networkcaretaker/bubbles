import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, CircleCheck, CircleSlash, IdCard, Mail, Phone, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { CardAction, CardActions, DetailRow, Panel, Section } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { WhatsApp } from '../../components/ui/IconSets';
import {
  NAME_DISPLAY_OPTIONS,
  ROLE_TONES,
  USER_STATUS_OPTIONS,
  displayNameFrom,
  isTopRole,
  nameParts,
  permissionsFor,
  roleLabel,
  userStatus,
  whatsAppNumber,
} from '../../functions/user_functions';
import { formatDate, labelFrom } from '../../functions/shared_functions';
import { useCurrentUser, userHooks } from '../../hooks/userHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { useSectionEditing } from '../../hooks/useSectionEditing';
import Form from './Form';
import PasswordSection from './PasswordSection';
import StatusForm from './StatusForm';
import { UserActivitySection } from '../../components/activity/ActivitySections';
import type { UserFormValues } from './Form';

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const userQuery = userHooks.useOne(id);
  const { data: me } = useCurrentUser();
  const updateUser = userHooks.useUpdate();
  const removeUser = userHooks.useRemove();
  const { editing, setEditing, editButton } = useSectionEditing<'details' | 'account'>();

  const user = userQuery.data;
  const isMe = Boolean(me && user && me.id === user.id);
  const permissions = me ? permissionsFor(me) : null;
  const canSeeAllUsers = permissions?.canViewUsers ?? false;
  const canEdit = isMe || (permissions?.canEditUsers ?? false);
  const canDelete = !isMe && (permissions?.canDeleteUsers ?? false);
  // Another person's password (checked again in the setUserPassword Cloud Function): only owners and developers for
  // owners and developers
  const canSetPassword =
    !isMe && (permissions?.canEditUsers ?? false) && (!isTopRole(user?.role) || isTopRole(me?.role));
  // Status (checked again in updateUser): same people, never your own
  const canSetStatus = canSetPassword;

  const backButton = canSeeAllUsers && (
    <IconButton icon={ArrowLeft} label="Back to users" onClick={() => navigate('/users')} />
  );

  // Loading, missing, or someone else's page without permission to see users
  if (userQuery.isLoading || (!me && !userQuery.error)) {
    return (
      <BasePage title="User" icon={UserCog}>
        <LoadingState />
      </BasePage>
    );
  }
  if (userQuery.error || !user) {
    return (
      <BasePage title="User" icon={UserCog} actions={backButton}>
        <ErrorState message={userQuery.error?.message ?? 'User not found.'} onRetry={() => userQuery.refetch()} />
      </BasePage>
    );
  }
  if (!isMe && !canSeeAllUsers) {
    return (
      <BasePage title="User" icon={UserCog}>
        <ErrorState message="You don't have permission to see other users." />
      </BasePage>
    );
  }

  const handleSave = async ({ nameFirst, nameLast, nameDisplay, phone, whatsapp, role }: UserFormValues) => {
    const name = displayNameFrom(nameFirst, nameLast, nameDisplay);
    try {
      await updateUser.mutateAsync({ id: user.id, changes: { nameFirst, nameLast, nameDisplay, phone, whatsapp, role } });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(isMe ? 'Your profile has been saved' : `${name} saved`);
    setEditing(null);
  };

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: `Delete ${user.name}?`,
      message: 'Their login will be removed and they won’t be able to sign in. This can’t be undone.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await removeUser.mutateAsync(user.id);
    } catch {
      return;
    }
    toast.success(`${user.name} deleted`);
    navigate('/users');
  };

  const whatsappNumber = whatsAppNumber(user);
  const status = userStatus(user);

  const saveStatus = async (values: { status: typeof status }) => {
    try {
      await updateUser.mutateAsync({ id: user.id, changes: values });
    } catch {
      return; // The error message is shown automatically; keep the form open
    }
    toast.success(`${user.name} is now ${labelFrom(USER_STATUS_OPTIONS, values.status).toLowerCase()}`);
    setEditing(null);
  };

  return (
    <BasePage
      title={isMe ? 'My Profile' : user.name}
      icon={UserCog}
      actions={
        <>
          {canDelete && (
            <IconButton icon={Trash2} label="Delete user" onClick={handleDelete} disabled={removeUser.isPending} />
          )}
          {backButton}
        </>
      }
    >
      {/* Profile */}
      <Panel>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-bold text-white">{user.name}</p>
              <p className="truncate text-xs font-medium text-accent-300">{user.email}</p>
            </div>
            <Badge tone={ROLE_TONES[user.role]}>{roleLabel(user.role)}</Badge>
          </div>
          {!isMe && (
            <CardActions>
              {user.phone && <CardAction icon={Phone} label={`Call ${user.name}`} href={`tel:${user.phone}`} />}
              <CardAction icon={Mail} label={`Email ${user.name}`} href={`mailto:${user.email}`} />
              {whatsappNumber && (
                <CardAction icon={WhatsApp} label={`WhatsApp ${user.name}`} href={`https://wa.me/${whatsappNumber}`} />
              )}
            </CardActions>
          )}
        </div>
      </Panel>

      <Section title="Details" actions={canEdit && editButton('details', isMe ? 'Edit my details' : 'Edit user')}>
        {editing === 'details' ? (
          <Form
            mode="edit"
            initial={user}
            onSubmit={handleSave}
            onCancel={() => setEditing(null)}
            submitting={updateUser.isPending}
            roleLocked={isMe}
          />
        ) : (
          <>
            <DetailRow icon={IdCard}>
              {[nameParts(user).nameFirst, nameParts(user).nameLast].filter(Boolean).join(' ')}
              <span className="text-muted-300"> · shown as {labelFrom(NAME_DISPLAY_OPTIONS, nameParts(user).nameDisplay).toLowerCase()}</span>
            </DetailRow>
            <DetailRow icon={Mail}>{user.email}</DetailRow>
            <DetailRow icon={Phone}>
              {user.phone || 'No phone number'}
              {user.phone && <span className="text-muted-300"> · {user.whatsapp ? 'has WhatsApp' : 'no WhatsApp'}</span>}
            </DetailRow>
            <DetailRow icon={ShieldCheck}>{roleLabel(user.role)}</DetailRow>
          </>
        )}
      </Section>

      {(isMe || canSetPassword) && <PasswordSection user={user} isMe={isMe} />}

      <Section title="Account" actions={canSetStatus && editButton('account', 'Change status')}>
        {editing === 'account' ? (
          <StatusForm initial={{ status }} onSubmit={saveStatus} onCancel={() => setEditing(null)} submitting={updateUser.isPending} />
        ) : (
          <>
            <DetailRow icon={status === 'active' ? CircleCheck : CircleSlash}>
              <Badge tone={status === 'active' ? 'success' : 'muted'}>{labelFrom(USER_STATUS_OPTIONS, status)}</Badge>
            </DetailRow>
            <DetailRow icon={CalendarClock}>Added {formatDate(user.timestamp?.createdAt)}</DetailRow>
            <DetailRow icon={CalendarClock}>Last updated {formatDate(user.timestamp?.updatedAt)}</DetailRow>
          </>
        )}
      </Section>

      <UserActivitySection uid={user.id} isMe={isMe} />
    </BasePage>
  );
}
