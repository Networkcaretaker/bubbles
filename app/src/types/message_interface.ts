import type { CreatedBy } from './shared_interface';

// Messages (Feature Phase 7, James 2026-12-02): the team talks about the app inside the app instead of WhatsApp.
// A topic has a title and everyone with a login sees it; a private conversation is seen only by its members.
// The client app will add its own kind later.
export type ConversationKind = 'topic' | 'private';

// A topic's place on the Board, like a simple kanban. null = a plain chat, not on the Board
export type TopicStatus = 'idea' | 'planned' | 'doing' | 'done';

// A link to a record in the app, shown as a chip that opens it. The label is copied when the message is sent.
export interface RecordLink {
  collection: string; // Also the page's path: /work-orders/{id}
  id: string;
  label: string; // "WO-0142", "B12.1 Sheets", "Lavafast"
}

export interface Conversation {
  id: string;
  kind: ConversationKind;
  title: string; // Required for topics; '' for a private conversation (its members' names show instead)
  status: TopicStatus | null;
  memberIds: string[]; // Private: the people in it (uids). Topics: [] (everyone)
  memberNames: Record<string, string>; // Private: names when it was started, for the list. Topics: {}
  createdBy: CreatedBy;
  createdAt: string;
  lastMessage: { text: string; author: CreatedBy } | null;
  lastMessageAt: string; // When the last message was sent (createdAt until the first one)
  readBy: Record<string, string>; // uid → when they last read it
  messageCount: number;
}

export interface Message {
  id: string;
  text: string;
  author: CreatedBy;
  createdAt: string;
  links: RecordLink[];
}
