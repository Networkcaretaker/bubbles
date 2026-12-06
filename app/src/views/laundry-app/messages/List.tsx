import { Link, useParams } from 'react-router-dom';
import { Hash, Lock, MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { AppPage, TouchButton } from '../../../components/apps/Touch';
import { Avatar } from '../../../components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/States';
import { appMessageHooks } from '../../../hooks/appMessageHooks';
import { appConversationTitle, isAppUnread } from '../../../functions/app_message_functions';
import { messageTime } from '../../../functions/message_functions';
import type { AppConversation } from '../../../types/app_message_interface';

// /laundry-app/{staffId}/messages (James, 2026-12-06): the staff member's conversations, unread first. Separate from
// the admin Messages: "you" is the staff member picked in the app (types/app_message_interface.ts).
export default function AppMessages() {
  const { staffId } = useParams<{ staffId: string }>();
  const base = `/laundry-app/${staffId}`;
  const { data: conversations, isLoading, error, refetch } = appMessageHooks.useConversations(staffId);

  return (
    <AppPage
      title="Messages"
      icon={MessagesSquare}
      back={base}
      buttons={
        <>
          <TouchButton to={`${base}/messages/new?kind=topic`} icon={Hash} variant="secondary">
            New topic
          </TouchButton>
          <TouchButton to={`${base}/messages/new?kind=private`} icon={MessageSquarePlus}>
            Message someone
          </TouchButton>
        </>
      }
    >
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !conversations?.length ? (
        <EmptyState icon={MessagesSquare} title="No messages yet" message="Start a topic everyone can join, or message someone." />
      ) : (
        <div className="space-y-3">
          {conversations.map((conversation) => (
            <ConversationCard key={conversation.id} conversation={conversation} staffId={staffId} to={`${base}/messages/${conversation.id}`} />
          ))}
        </div>
      )}
    </AppPage>
  );
}

function ConversationCard({ conversation, staffId, to }: { conversation: AppConversation; staffId: string | undefined; to: string }) {
  const unread = isAppUnread(conversation, staffId);
  const title = appConversationTitle(conversation, staffId);
  const last = conversation.lastMessage;
  return (
    <Link
      to={to}
      className={`flex min-h-[72px] items-center gap-4 rounded-2xl border bg-gradient-to-r from-brand-900/80 to-brand-500/90 p-4 transition active:scale-[0.98] ${
        unread ? 'border-accent-300' : 'border-accent-500 hover:border-accent-300'
      }`}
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
          <p className={`min-w-0 flex-1 truncate text-lg text-white ${unread ? 'font-bold' : 'font-medium'}`}>{title}</p>
          <span className="shrink-0 text-xs text-muted-300">{messageTime(conversation.lastMessageAt)}</span>
        </div>
        <div className="flex items-center gap-2">
          <p className={`min-w-0 flex-1 truncate text-sm ${unread ? 'text-accent-100' : 'text-accent-300'}`}>
            {last ? `${last.author.staffId === staffId ? 'You' : last.author.name}: ${last.text}` : 'No messages yet'}
          </p>
          {conversation.kind === 'private' && <Lock className="h-4 w-4 shrink-0 text-muted-300" aria-label="Private" />}
          {unread && <span className="h-3 w-3 shrink-0 rounded-full bg-accent-300" aria-label="New messages" />}
        </div>
      </div>
    </Link>
  );
}
