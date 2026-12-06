import type { AppConversation } from '../types/app_message_interface';

// Laundry app Messages: the same rules as the admin Messages (message_functions.ts), for a staff member

// A topic's title, or the other people in a private one ("Janet, Jimmy")
export function appConversationTitle(conversation: AppConversation, staffId: string | undefined): string {
  if (conversation.kind === 'topic') return conversation.title || 'Untitled topic';
  if (conversation.title) return conversation.title;
  const others = conversation.memberIds.filter((id) => id !== staffId).map((id) => conversation.memberNames[id] ?? 'Someone');
  return others.length ? others.join(', ') : 'Just you';
}

// New messages since the staff member last opened it (their own never count)
export function isAppUnread(conversation: AppConversation, staffId: string | undefined): boolean {
  if (!staffId || !conversation.lastMessage || conversation.lastMessage.author.staffId === staffId) return false;
  return conversation.lastMessageAt > (conversation.readBy[staffId] ?? '');
}

// Unread first, then newest first
export const unreadThenNewest = (conversations: AppConversation[], staffId: string | undefined) =>
  [...conversations].sort(
    (a, b) => Number(isAppUnread(b, staffId)) - Number(isAppUnread(a, staffId)) || b.lastMessageAt.localeCompare(a.lastMessageAt),
  );
