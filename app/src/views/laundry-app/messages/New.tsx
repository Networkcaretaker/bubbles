import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Hash, MessageSquarePlus, SendHorizontal } from 'lucide-react';
import { AppPage, TouchButton } from '../../../components/apps/Touch';
import { CheckChip, Field, Input, Textarea } from '../../../components/ui/Form';
import { ErrorState, LoadingState } from '../../../components/ui/States';
import { appMessageHooks } from '../../../hooks/appMessageHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { byName } from '../../../functions/staff_functions';
import { toggleIn } from '../../../functions/shared_functions';
import { APP_MAX_TEXT } from '../../../services/app_message_service';

// /laundry-app/{staffId}/messages/new?kind=topic|private (James, 2026-12-06): start a topic (a title everyone sees)
// or message other staff members, with an optional first message. Then opens the conversation.
export default function NewAppConversation() {
  const { staffId } = useParams<{ staffId: string }>();
  const [params] = useSearchParams();
  const kind = params.get('kind') === 'private' ? 'private' : 'topic';
  const navigate = useNavigate();
  const base = `/laundry-app/${staffId}`;
  const { data: allStaff, isLoading, error, refetch } = staffHooks.useNamed();
  const create = appMessageHooks.useCreate();
  const [title, setTitle] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string>();

  const me = allStaff?.find((member) => member.id === staffId);
  const people = (allStaff ?? []).filter((member) => member.id !== staffId && member.status !== 'left').sort(byName);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!me) return;
    if (kind === 'topic' && !title.trim()) return setProblem('Give the topic a title');
    if (kind === 'private' && !memberIds.length) return setProblem('Pick at least one person');
    setProblem(undefined);
    let id: string;
    try {
      id = await create.mutateAsync({
        kind,
        title,
        me: { staffId: me.id, name: me.name },
        members: people.filter((person) => memberIds.includes(person.id)).map((person) => ({ staffId: person.id, name: person.name })),
        text,
      });
    } catch {
      return; // The error message is shown automatically; keep what was written
    }
    navigate(`${base}/messages/${id}`, { replace: true });
  };

  return (
    <AppPage title={kind === 'topic' ? 'New topic' : 'Message someone'} icon={kind === 'topic' ? Hash : MessageSquarePlus} back={`${base}/messages`}>
      {isLoading ? (
        <LoadingState />
      ) : error || !me ? (
        <ErrorState message={error?.message ?? 'Staff member not found.'} onRetry={() => refetch()} />
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 rounded-2xl border border-accent-500 bg-brand-900/70 p-4">
          {kind === 'topic' ? (
            <Field label="Title" required error={problem}>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ironing room rota" maxLength={120} autoFocus />
            </Field>
          ) : (
            <fieldset>
              <legend className="mb-1 block text-xs font-medium text-accent-400">
                Who to <span className="text-danger-400">*</span>
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {people.map((person) => (
                  <CheckChip key={person.id} checked={memberIds.includes(person.id)} onChange={() => setMemberIds((ids) => toggleIn(ids, person.id))}>
                    {person.name}
                  </CheckChip>
                ))}
              </div>
              {problem && <span className="mt-1 block text-xs text-danger-300">{problem}</span>}
            </fieldset>
          )}
          <Field label="Message" hint={kind === 'topic' ? 'Optional' : undefined}>
            <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} maxLength={APP_MAX_TEXT} />
          </Field>
          <TouchButton type="submit" icon={SendHorizontal} wide disabled={create.isPending}>
            Start
          </TouchButton>
        </form>
      )}
    </AppPage>
  );
}
