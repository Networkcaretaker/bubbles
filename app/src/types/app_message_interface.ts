import type { CreatedBy } from './shared_interface';

// Laundry app Messages (James, 2026-12-06): a test of the standalone app's messages, separate from the admin
// Messages. Conversations are between staff members, and "you" is the staff member picked in the app, so picking
// Jimmy shows what Jimmy would see. Stored in `app-conversations/{id}` and `app-conversations/{id}/messages`.
// Topics are seen by every staff member; a private conversation only by its members. The login that did it is kept
// too (signedIn), as the app trusts whoever picked the staff member.
export type AppConversationKind = 'topic' | 'private';

export interface StaffRef {
  staffId: string;
  name: string;
}

export interface AppConversation {
  id: string;
  kind: AppConversationKind;
  title: string; // Required for topics; '' for a private conversation (its members' names show instead)
  memberIds: string[]; // Private: the staff members in it. Topics: [] (everyone)
  memberNames: Record<string, string>; // staffId → name when it was started
  startedBy: StaffRef;
  createdBy: CreatedBy; // The login
  createdAt: string;
  lastMessage: { text: string; author: StaffRef } | null;
  lastMessageAt: string; // When the last message was sent (createdAt until the first one)
  readBy: Record<string, string>; // staffId → when they last read it
  messageCount: number;
}

export interface AppMessage {
  id: string;
  text: string;
  author: StaffRef;
  signedIn: CreatedBy; // The login it was sent from
  createdAt: string;
}
