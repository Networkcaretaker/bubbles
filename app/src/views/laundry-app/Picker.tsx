import { WashingMachine } from 'lucide-react';
import { AppPage, TouchCard, TouchGrid } from '../../components/apps/Touch';
import { Avatar, Badge } from '../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { staffHooks } from '../../hooks/staffHooks';
import { useAuthStore } from '../../stores/authStore';
import { ROLE_TONES, roleLabel } from '../../functions/user_functions';

// Apps → Laundry App (Feature Phase 9): pick the staff member to open the app as. Active staff, you first.
// When the laundry app has its own logins, a staff login skips this and opens its own staff member.
export default function StaffPicker() {
  const uid = useAuthStore((state) => state.user?.uid);
  const { data: staff, isLoading, error, refetch } = staffHooks.useNamed();

  const shown = (staff ?? [])
    .filter((member) => member.status === 'active')
    .sort((a, b) => Number(b.userId === uid) - Number(a.userId === uid) || a.name.localeCompare(b.name));

  return (
    <AppPage title="Laundry app" icon={WashingMachine} subtitle={<p className="truncate text-xs font-medium text-accent-300">Who’s using the app?</p>}>
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !shown.length ? (
        <EmptyState icon={WashingMachine} title="No staff yet" message="Active staff members (Staff → Staff) show here." />
      ) : (
        <TouchGrid>
          {shown.map((member) => (
            <TouchCard
              key={member.id}
              to={`/laundry-app/${member.id}`}
              title={member.userId === uid ? `${member.name} (you)` : member.name}
              avatar={<Avatar name={member.name} />}
              subtitle={member.role ? <Badge tone={ROLE_TONES[member.role]}>{roleLabel(member.role)}</Badge> : undefined}
            />
          ))}
        </TouchGrid>
      )}
    </AppPage>
  );
}
