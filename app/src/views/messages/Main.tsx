import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Columns3, Hash, List, Lock, MessagesSquare, Plus } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Panel } from '../../components/ui/Card';
import { Avatar, Badge } from '../../components/ui/Badge';
import { MenuButton } from '../../components/ui/MenuButton';
import { CheckChip, Choice, Field, FormActions, Input, Textarea } from '../../components/ui/Form';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { messageHooks } from '../../hooks/messageHooks';
import { userHooks } from '../../hooks/userHooks';
import { useAuthStore } from '../../stores/authStore';
import { toast } from '../../stores/toastStore';
import { conversationTitle, isUnread, messageTime, statusInfo, TOPIC_STATUSES } from '../../functions/message_functions';
import type { Conversation, ConversationKind, TopicStatus } from '../../types/message_interface';

type View = 'list' | 'board';

// Messages (Feature Phase 7): conversations for the team. List: everything, newest first. Board: topics by status.
export default function Messages() {
  const [params, setParams] = useSearchParams();
  const view: View = params.get('view') === 'board' ? 'board' : 'list';
  const [starting, setStarting] = useState<ConversationKind | null>(null);
  const { data: conversations, isLoading, error, refetch } = messageHooks.useConversations();

  const setView = (next: View) =>
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next === 'list') updated.delete('view');
      else updated.set('view', next);
      return updated;
    }, { replace: true });

  return (
    <Page
      title="Messages"
      icon={MessagesSquare}
      actions={
        <>
          <MenuButton
            icon={view === 'board' ? Columns3 : List}
            label={`Show as: ${view === 'board' ? 'Board' : 'List'}`}
            menuLabel="Show as"
            radio
            options={[
              { key: 'list', label: 'List', icon: List, checked: view === 'list', onSelect: () => setView('list') },
              { key: 'board', label: 'Board', icon: Columns3, checked: view === 'board', onSelect: () => setView('board') },
            ]}
          />
          <MenuButton
            icon={Plus}
            label="Start a conversation"
            menuLabel="Start"
            active={Boolean(starting)}
            options={[
              { key: 'topic', label: 'New topic', icon: Hash, onSelect: () => setStarting('topic') },
              { key: 'private', label: 'Private', icon: Lock, onSelect: () => setStarting('private') },
            ]}
          />
        </>
      }
    >
      {starting && <NewConversationForm key={starting} kind={starting} onCancel={() => setStarting(null)} />}

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !conversations?.length ? (
        !starting && (
          <EmptyState
            icon={MessagesSquare}
            title="No conversations yet"
            message="Start a topic for an idea everyone can join, or a private conversation with someone. Use the +."
          />
        )
      ) : view === 'board' ? (
        <Board conversations={conversations} />
      ) : (
        <div className="space-y-2">
          {conversations.map((conversation) => (
            <ConversationRow key={conversation.id} conversation={conversation} />
          ))}
        </div>
      )}
    </Page>
  );
}

function UnreadDot() {
  return <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent-300" aria-label="New messages" />;
}

function ConversationRow({ conversation }: { conversation: Conversation }) {
  const uid = useAuthStore((state) => state.user?.uid);
  const unread = isUnread(conversation, uid);
  const title = conversationTitle(conversation, uid);
  const status = statusInfo(conversation.status);
  const last = conversation.lastMessage;
  return (
    <Link
      to={`/messages/${conversation.id}`}
      className="flex items-center gap-3 rounded-xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-3 transition-colors hover:border-accent-300"
    >
      {conversation.kind === 'topic' ? (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-600 text-accent-50">
          <Hash className="h-6 w-6" />
        </div>
      ) : (
        <Avatar name={title} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className={`min-w-0 flex-1 truncate text-white ${unread ? 'font-bold' : 'font-medium'}`}>{title}</p>
          <span className="shrink-0 text-xs text-muted-300">{messageTime(conversation.lastMessageAt)}</span>
        </div>
        <div className="flex items-center gap-2">
          <p className={`min-w-0 flex-1 truncate text-xs ${unread ? 'text-accent-100' : 'text-accent-300'}`}>
            {last ? `${last.author.uid === uid ? 'You' : last.author.name}: ${last.text}` : 'No messages yet'}
          </p>
          {conversation.kind === 'private' && <Lock className="h-3.5 w-3.5 shrink-0 text-muted-300" aria-label="Private" />}
          {status && <Badge tone={status.tone}>{status.label}</Badge>}
          {unread && <UnreadDot />}
        </div>
      </div>
    </Link>
  );
}

// Topics by status, one column each. Plain chats (no status) and private conversations stay in the List.
function Board({ conversations }: { conversations: Conversation[] }) {
  const uid = useAuthStore((state) => state.user?.uid);
  const topics = conversations.filter((conversation) => conversation.kind === 'topic' && conversation.status);
  if (!topics.length) {
    return <EmptyState icon={Columns3} title="Nothing on the board yet" message="Topics with a status (Idea, Planned, In progress, Done) show here." />;
  }
  return (
    <div className="no-scrollbar -mx-3 flex snap-x gap-2 overflow-x-auto px-3 md:grid md:grid-cols-4 md:overflow-visible">
      {TOPIC_STATUSES.map((status) => {
        const column = topics.filter((topic) => topic.status === status.value);
        return (
          <div key={status.value} className="w-64 shrink-0 snap-start space-y-2 md:w-auto">
            <div className="flex items-center justify-between px-1">
              <Badge tone={status.tone}>{status.label}</Badge>
              <span className="text-xs text-muted-300">{column.length}</span>
            </div>
            {column.map((topic) => (
              <Link
                key={topic.id}
                to={`/messages/${topic.id}`}
                className="block rounded-xl border border-accent-500 bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-3 transition-colors hover:border-accent-300"
              >
                <div className="flex items-start gap-2">
                  <p className={`min-w-0 flex-1 break-words text-sm text-white ${isUnread(topic, uid) ? 'font-bold' : 'font-medium'}`}>{topic.title}</p>
                  {isUnread(topic, uid) && <UnreadDot />}
                </div>
                <p className="mt-1 text-xs text-muted-300">
                  {topic.messageCount} message{topic.messageCount === 1 ? '' : 's'} · {messageTime(topic.lastMessageAt)}
                </p>
              </Link>
            ))}
          </div>
        );
      })}
    </div>
  );
}

const STATUS_CHOICES: { value: TopicStatus | 'none'; label: string }[] = [
  ...TOPIC_STATUSES.map(({ value, label }) => ({ value, label })),
  { value: 'none', label: 'None' },
];

// Starts a topic (title, status) or a private conversation (people), with an optional first message
function NewConversationForm({ kind, onCancel }: { kind: ConversationKind; onCancel: () => void }) {
  const navigate = useNavigate();
  const uid = useAuthStore((state) => state.user?.uid);
  const { data: users } = userHooks.useList({ enabled: kind === 'private' });
  const create = messageHooks.useCreate();
  const send = messageHooks.useSend();
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<TopicStatus | 'none'>('idea');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();

  const people = (users ?? [])
    .filter((user) => user.id !== uid && user.role !== 'client' && user.status !== 'disabled')
    .sort((a, b) => a.name.localeCompare(b.name));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (kind === 'topic' && !title.trim()) return setError('Give the topic a title');
    if (kind === 'private' && !memberIds.length) return setError('Pick at least one person');
    setError(undefined);
    let id: string;
    try {
      id = await create.mutateAsync({
        kind,
        title,
        status: status === 'none' ? null : status,
        members: people.filter((person) => memberIds.includes(person.id)).map((person) => ({ uid: person.id, name: person.name })),
      });
    } catch {
      return; // The error message is shown automatically
    }
    if (text.trim()) {
      try {
        await send.mutateAsync({ conversationId: id, text, links: [] });
      } catch {
        // Started but the message wasn't sent: open it so it can be sent again
      }
    }
    toast.success(kind === 'topic' ? 'Topic started' : 'Conversation started');
    navigate(`/messages/${id}`);
  };

  return (
    <Panel>
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <p className="font-medium text-white">{kind === 'topic' ? 'New topic' : 'New private conversation'}</p>
        {kind === 'topic' ? (
          <>
            <Field label="Title" required error={error}>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Photos on issues" maxLength={120} autoFocus />
            </Field>
            <Choice label="Status" options={STATUS_CHOICES} value={status} onChange={setStatus} hint="Topics with a status show on the Board. None: just a chat." />
          </>
        ) : (
          <>
            <fieldset>
              <legend className="mb-1 block text-xs font-medium text-accent-400">
                People <span className="text-danger-400">*</span>
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {people.map((person) => (
                  <CheckChip
                    key={person.id}
                    checked={memberIds.includes(person.id)}
                    onChange={() => setMemberIds((ids) => (ids.includes(person.id) ? ids.filter((id) => id !== person.id) : [...ids, person.id]))}
                  >
                    {person.name}
                  </CheckChip>
                ))}
              </div>
              {error && <span className="mt-1 block text-xs text-danger-300">{error}</span>}
            </fieldset>
            <Field label="Title" hint="Optional. Without one, it shows the people's names.">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
            </Field>
          </>
        )}
        <Field label="First message" hint="Optional">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <FormActions onCancel={onCancel} submitting={create.isPending || send.isPending} submitLabel="Start" />
      </form>
    </Panel>
  );
}
