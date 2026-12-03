import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ellipsis, Flag, Link2, MessagesSquare, Pencil, SendHorizontal, Trash2 } from 'lucide-react';
import { Page as BasePage } from '../../components/ui/Page';
import { PageHeader } from '../../components/ui/PageHeader';
import { IconButton } from '../../components/ui/IconButton';
import { MenuButton } from '../../components/ui/MenuButton';
import type { MenuOption } from '../../components/ui/MenuButton';
import { Input } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { messageHooks } from '../../hooks/messageHooks';
import { messageService, MAX_TEXT, MESSAGE_LIMIT } from '../../services/message_service';
import { useAuthStore } from '../../stores/authStore';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';
import { conversationTitle, isUnread, mergeLinks, messageTime, statusInfo, TOPIC_STATUSES } from '../../functions/message_functions';
import { formatDay } from '../../functions/shared_functions';
import type { Conversation, Message, RecordLink } from '../../types/message_interface';
import { LinkChip, LinkPicker } from './RecordLinks';

// One conversation: messages oldest first (newest at the bottom), live, with the message box underneath
export default function ConversationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const uid = useAuthStore((state) => state.user?.uid);
  const { data: conversation, isLoading, error, refetch } = messageHooks.useConversation(id);
  const backButton = <IconButton icon={ArrowLeft} label="Back to messages" onClick={() => navigate('/messages')} />;

  // Opening it (and new messages arriving while it's open) marks it read
  const unread = conversation ? isUnread(conversation, uid) : false;
  useEffect(() => {
    if (id && unread) messageService.markRead(id);
  }, [id, unread]);

  if (isLoading) {
    return (
      <BasePage title="Conversation" icon={MessagesSquare} actions={backButton}>
        <LoadingState />
      </BasePage>
    );
  }
  if (error || !conversation) {
    return (
      <BasePage title="Conversation" icon={MessagesSquare} actions={backButton}>
        <ErrorState message={error?.message ?? 'This conversation no longer exists. It may have been deleted.'} onRetry={() => refetch()} />
      </BasePage>
    );
  }
  return <ConversationView conversation={conversation} backButton={backButton} />;
}

function ConversationView({ conversation, backButton }: { conversation: Conversation; backButton: ReactNode }) {
  const navigate = useNavigate();
  const uid = useAuthStore((state) => state.user?.uid);
  const { data: messages, isLoading, error } = messageHooks.useMessages(conversation.id);
  const update = messageHooks.useUpdate();
  const remove = messageHooks.useRemove();
  const [renaming, setRenaming] = useState(false);
  const status = statusInfo(conversation.status);
  const isTopic = conversation.kind === 'topic';

  const subtitle = (
    <p className="truncate text-xs font-medium text-accent-300">
      {isTopic
        ? status
          ? `Topic · ${status.label}`
          : 'Topic · everyone'
        : `Private · ${conversation.memberIds.map((member) => (member === uid ? 'you' : conversation.memberNames[member] ?? 'someone')).join(', ')}`}
    </p>
  );

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: 'Delete this conversation?',
      message: `It and all ${conversation.messageCount} of its messages are deleted for everyone. This can’t be undone.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return;
    try {
      await remove.mutateAsync(conversation);
    } catch {
      return;
    }
    toast.success('Conversation deleted');
    navigate('/messages');
  };

  const moreOptions: MenuOption[] = [
    { key: 'rename', label: isTopic ? 'Rename' : 'Name it', icon: Pencil, onSelect: () => setRenaming(true) },
    ...(conversation.createdBy.uid === uid ? [{ key: 'delete', label: 'Delete', icon: Trash2, onSelect: handleDelete }] : []),
  ];

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title={conversationTitle(conversation, uid)}
        icon={MessagesSquare}
        subtitle={subtitle}
        actions={
          <>
            {isTopic && (
              <MenuButton
                icon={Flag}
                label={`Status: ${status?.label ?? 'none'}`}
                menuLabel="Status"
                radio
                options={[
                  ...TOPIC_STATUSES.map((entry) => ({
                    key: entry.value,
                    label: entry.label,
                    icon: Flag,
                    checked: conversation.status === entry.value,
                    onSelect: () => update.mutate({ id: conversation.id, changes: { status: entry.value } }),
                  })),
                  {
                    key: 'none',
                    label: 'No status',
                    icon: Flag,
                    checked: !conversation.status,
                    onSelect: () => update.mutate({ id: conversation.id, changes: { status: null } }),
                  },
                ]}
              />
            )}
            <MenuButton icon={Ellipsis} label="More" menuLabel="Conversation" options={moreOptions} />
            {backButton}
          </>
        }
      />
      {renaming && <RenameBar conversation={conversation} onDone={() => setRenaming(false)} />}
      <MessageList conversation={conversation} messages={messages} isLoading={isLoading} error={error} />
      <Composer conversationId={conversation.id} />
    </div>
  );
}

function RenameBar({ conversation, onDone }: { conversation: Conversation; onDone: () => void }) {
  const update = messageHooks.useUpdate();
  const [title, setTitle] = useState(conversation.title);
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (conversation.kind === 'topic' && !title.trim()) return toast.error('A topic needs a title');
    try {
      await update.mutateAsync({ id: conversation.id, changes: { title: title.trim() } });
    } catch {
      return;
    }
    onDone();
  };
  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 border-b border-accent-500/40 bg-brand-800/60 px-3 py-2">
      <Input compact value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus aria-label="Title" />
      <Button variant="secondary" className="py-1" onClick={onDone}>
        Cancel
      </Button>
      <Button type="submit" className="py-1" loading={update.isPending}>
        Save
      </Button>
    </form>
  );
}

const dayOf = (iso: string) => iso.slice(0, 10);

function MessageList({ conversation, messages, isLoading, error }: {
  conversation: Conversation;
  messages: Message[] | undefined;
  isLoading: boolean;
  error: Error | null;
}) {
  const uid = useAuthStore((state) => state.user?.uid);
  const removeMessage = messageHooks.useRemoveMessage();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const count = messages?.length ?? 0;

  // New messages (and opening it) scroll to the newest
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [count]);

  const handleDelete = async (message: Message) => {
    const confirmed = await confirmDialog({ title: 'Delete this message?', message: 'It’s deleted for everyone. This can’t be undone.', confirmLabel: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      await removeMessage.mutateAsync({ conversationId: conversation.id, message });
    } catch {
      return;
    }
    setSelectedId(null);
  };

  if (isLoading) return <div className="flex-1"><LoadingState /></div>;
  if (error) return <div className="flex-1"><ErrorState message={error.message} /></div>;

  return (
    <div className="no-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
      {count >= MESSAGE_LIMIT && <p className="pb-2 text-center text-xs text-muted-300">Showing the newest {MESSAGE_LIMIT} messages</p>}
      {count === 0 && <p className="py-12 text-center text-sm text-muted-300">No messages yet. Say something below.</p>}
      {messages?.map((message, index) => {
        const previous = messages[index - 1];
        const mine = message.author.uid === uid;
        const newDay = !previous || dayOf(previous.createdAt) !== dayOf(message.createdAt);
        const showName = !mine && (newDay || previous.author.uid !== message.author.uid);
        const selected = selectedId === message.id;
        return (
          <div key={message.id}>
            {newDay && <p className="py-2 text-center text-xs font-medium text-accent-400">{formatDay(dayOf(message.createdAt))}</p>}
            <div className={`group flex items-end gap-1 ${mine ? 'justify-end' : 'justify-start'} ${showName && !newDay ? 'pt-2' : ''}`}>
              {mine && (
                <IconButton
                  icon={Trash2}
                  label="Delete message"
                  onClick={() => handleDelete(message)}
                  disabled={removeMessage.isPending}
                  className={`shrink-0 ${selected ? '' : 'hidden md:invisible md:block md:group-hover:visible'}`}
                />
              )}
              <div
                onClick={() => mine && setSelectedId(selected ? null : message.id)}
                className={`max-w-[85%] rounded-xl px-3 py-2 md:max-w-[70%] ${
                  mine ? 'rounded-br-sm bg-accent-700/80 text-white' : 'rounded-bl-sm border border-accent-500/50 bg-brand-800/80 text-accent-50'
                }`}
              >
                {showName && <p className="mb-0.5 text-xs font-semibold text-accent-300">{message.author.name}</p>}
                {message.text && <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>}
                {message.links.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {message.links.map((link) => (
                      <LinkChip key={`${link.collection}/${link.id}`} link={link} />
                    ))}
                  </div>
                )}
                <p className={`mt-0.5 text-right text-[10px] ${mine ? 'text-accent-200' : 'text-muted-300'}`}>{messageTime(message.createdAt)}</p>
              </div>
            </div>
          </div>
        );
      })}
      <div ref={bottom} />
    </div>
  );
}

// A mouse and keyboard (not a phone): Enter sends, Shift+Enter starts a new line. On phones the Send button sends.
const enterSends = () => window.matchMedia('(pointer: fine)').matches;

function Composer({ conversationId }: { conversationId: string }) {
  const send = messageHooks.useSend();
  const [text, setText] = useState('');
  const [links, setLinks] = useState<RecordLink[]>([]);
  const [picking, setPicking] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);

  // The box grows with the text, up to about 8 lines
  useEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 200)}px`;
  }, [text]);

  const submit = async () => {
    if ((!text.trim() && !links.length) || send.isPending) return;
    try {
      await send.mutateAsync({ conversationId, text, links });
    } catch {
      return; // Keep what was written
    }
    setText('');
    setLinks([]);
    setPicking(false);
    input.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && enterSends()) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="shrink-0 space-y-2 border-t border-accent-500/40 bg-brand-900/60 p-2">
      {picking && (
        <LinkPicker
          onPick={(link) => {
            setLinks((current) => mergeLinks(current, [link]));
            input.current?.focus();
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {links.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {links.map((link) => (
            <LinkChip key={`${link.collection}/${link.id}`} link={link} onRemove={() => setLinks((current) => current.filter((entry) => entry !== link))} />
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <IconButton icon={Link2} label="Link a record" active={picking} onClick={() => setPicking(!picking)} />
        <textarea
          ref={input}
          rows={1}
          value={text}
          maxLength={MAX_TEXT}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message"
          aria-label="Message"
          className="min-h-[38px] w-full resize-none rounded border border-accent-500 bg-brand-800/70 px-3 py-2 text-sm text-accent-50 placeholder:text-muted-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <IconButton icon={SendHorizontal} label="Send" onClick={submit} disabled={send.isPending || (!text.trim() && !links.length)} />
      </div>
    </div>
  );
}
