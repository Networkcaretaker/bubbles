import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useParams } from 'react-router-dom';
import { MessagesSquare, SendHorizontal } from 'lucide-react';
import { BackButton, TouchButton } from '../../../components/apps/Touch';
import { PageHeader } from '../../../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../../../components/ui/States';
import { appMessageHooks } from '../../../hooks/appMessageHooks';
import { staffHooks } from '../../../hooks/staffHooks';
import { appMessageService, APP_MAX_TEXT, APP_MESSAGE_LIMIT } from '../../../services/app_message_service';
import { appConversationTitle, isAppUnread } from '../../../functions/app_message_functions';
import { messageTime } from '../../../functions/message_functions';
import { formatDay } from '../../../functions/shared_functions';
import type { AppConversation, StaffRef } from '../../../types/app_message_interface';

// /laundry-app/{staffId}/messages/{conversationId} (James, 2026-12-06): one conversation, oldest first (newest at the
// bottom), live, with the message box underneath. Opening it marks it read for the staff member.
export default function AppConversationPage() {
  const { staffId, conversationId } = useParams<{ staffId: string; conversationId: string }>();
  const back = `/laundry-app/${staffId}/messages`;
  const { data: member } = staffHooks.useOneNamed(staffId);
  const { data: conversation, isLoading, error, refetch } = appMessageHooks.useConversation(staffId, conversationId);

  const unread = conversation ? isAppUnread(conversation, staffId) : false;
  useEffect(() => {
    if (conversationId && staffId && unread) appMessageService.markRead(conversationId, staffId);
  }, [conversationId, staffId, unread]);

  const title = conversation ? appConversationTitle(conversation, staffId) : 'Conversation';
  const subtitle = conversation && (
    <p className="truncate text-xs font-medium text-accent-300">
      {conversation.kind === 'topic'
        ? 'Topic · everyone'
        : `Private · ${conversation.memberIds.map((id) => (id === staffId ? 'you' : conversation.memberNames[id] ?? 'someone')).join(', ')}`}
    </p>
  );

  return (
    <div className="flex h-full flex-col">
      <PageHeader title={title} icon={MessagesSquare} subtitle={subtitle} />
      <div className="border-b border-accent-500/40 p-3">
        <BackButton back={back} />
      </div>
      {isLoading ? (
        <LoadingState />
      ) : error || !conversation ? (
        <ErrorState message={error?.message ?? 'This conversation no longer exists.'} onRetry={() => refetch()} />
      ) : (
        <>
          <MessageList conversation={conversation} staffId={staffId} />
          {member && <Composer conversationId={conversation.id} me={{ staffId: member.id, name: member.name }} />}
        </>
      )}
    </div>
  );
}

const dayOf = (iso: string) => iso.slice(0, 10);

function MessageList({ conversation, staffId }: { conversation: AppConversation; staffId: string | undefined }) {
  const { data: messages, isLoading, error } = appMessageHooks.useMessages(conversation.id);
  const bottom = useRef<HTMLDivElement>(null);
  const count = messages?.length ?? 0;

  // New messages (and opening it) scroll to the newest
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [count]);

  if (isLoading) return <div className="flex-1"><LoadingState /></div>;
  if (error) return <div className="flex-1"><ErrorState message={error.message} /></div>;

  return (
    <div className="no-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
      <div className="mx-auto max-w-6xl space-y-1">
        {count >= APP_MESSAGE_LIMIT && <p className="pb-2 text-center text-xs text-muted-300">Showing the newest {APP_MESSAGE_LIMIT} messages</p>}
        {count === 0 && <p className="py-12 text-center text-muted-300">No messages yet. Say something below.</p>}
        {messages?.map((message, index) => {
          const previous = messages[index - 1];
          const mine = message.author.staffId === staffId;
          const newDay = !previous || dayOf(previous.createdAt) !== dayOf(message.createdAt);
          const showName = !mine && (newDay || previous.author.staffId !== message.author.staffId);
          return (
            <div key={message.id}>
              {newDay && <p className="py-2 text-center text-xs font-medium text-accent-400">{formatDay(dayOf(message.createdAt))}</p>}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'} ${showName && !newDay ? 'pt-2' : ''}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2 md:max-w-[70%] ${
                    mine ? 'rounded-br-sm bg-accent-700/80 text-white' : 'rounded-bl-sm border border-accent-500/50 bg-brand-800/80 text-accent-50'
                  }`}
                >
                  {showName && <p className="mb-0.5 text-sm font-semibold text-accent-300">{message.author.name}</p>}
                  <p className="whitespace-pre-wrap break-words">{message.text}</p>
                  <p className={`mt-0.5 text-right text-[11px] ${mine ? 'text-accent-200' : 'text-muted-300'}`}>{messageTime(message.createdAt)}</p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
    </div>
  );
}

// A mouse and keyboard (not a phone or tablet): Enter sends, Shift+Enter starts a new line. On touch the Send button sends.
const enterSends = () => window.matchMedia('(pointer: fine)').matches;

function Composer({ conversationId, me }: { conversationId: string; me: StaffRef }) {
  const send = appMessageHooks.useSend();
  const [text, setText] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);

  // The box grows with the text, up to about 6 lines
  useEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 160)}px`;
  }, [text]);

  const submit = async () => {
    if (!text.trim() || send.isPending) return;
    try {
      await send.mutateAsync({ conversationId, me, text });
    } catch {
      return; // Keep what was written
    }
    setText('');
    input.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && enterSends()) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="shrink-0 border-t border-accent-500/40 bg-brand-900/60 p-3">
      <div className="mx-auto flex max-w-6xl items-end gap-2">
        <textarea
          ref={input}
          rows={1}
          value={text}
          maxLength={APP_MAX_TEXT}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Message"
          aria-label="Message"
          className="min-h-12 w-full resize-none rounded-2xl border border-accent-500 bg-brand-800/70 px-4 py-3 text-accent-50 placeholder:text-muted-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <TouchButton icon={SendHorizontal} onClick={submit} disabled={send.isPending || !text.trim()}>
          Send
        </TouchButton>
      </div>
    </div>
  );
}
