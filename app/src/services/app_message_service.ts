import { collection, doc, getDoc, getDocs, increment, limitToLast, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase/config';
import { AppError, currentUserStamp, friendlyError } from './firebase/crud';
import type { AppConversation, AppConversationKind, AppMessage, StaffRef } from '../types/app_message_interface';

// Laundry app Messages (types/app_message_interface.ts): conversations between staff members, "you" being the staff
// member picked in the app. Separate from the admin Messages (message_service.ts), which stay as they are.

const CONVERSATIONS = 'app-conversations';
export const APP_MESSAGE_LIMIT = 300; // The newest this many show in a conversation
export const APP_MAX_TEXT = 5000;

// Every topic, and the private conversations a staff member is in
export const appTopicsQuery = () => query(collection(db, CONVERSATIONS), where('kind', '==', 'topic'));
export const appPrivateQuery = (staffId: string) => query(collection(db, CONVERSATIONS), where('memberIds', 'array-contains', staffId));
export const appMessagesQuery = (conversationId: string) =>
  query(collection(db, CONVERSATIONS, conversationId, 'messages'), orderBy('createdAt'), limitToLast(APP_MESSAGE_LIMIT));

export const toAppConversation = (id: string, data: Record<string, unknown>) =>
  ({ memberIds: [], memberNames: {}, readBy: {}, lastMessage: null, messageCount: 0, title: '', ...data, id }) as unknown as AppConversation;
export const toAppMessage = (id: string, data: Record<string, unknown>) => ({ ...data, id }) as unknown as AppMessage;

async function signedIn() {
  const me = await currentUserStamp();
  if (!me) throw new AppError('Sign in to use messages.', 'permission-denied');
  return me;
}

async function getConversations(staffId: string): Promise<AppConversation[]> {
  try {
    const [topics, mine] = await Promise.all([getDocs(appTopicsQuery()), getDocs(appPrivateQuery(staffId))]);
    return [...topics.docs, ...mine.docs].map((snap) => toAppConversation(snap.id, snap.data()));
  } catch (error) {
    throw friendlyError('load the messages', error);
  }
}

async function getConversation(id: string): Promise<AppConversation> {
  try {
    const snap = await getDoc(doc(db, CONVERSATIONS, id));
    if (!snap.exists()) throw new AppError('This conversation no longer exists.', 'not-found');
    return toAppConversation(snap.id, snap.data());
  } catch (error) {
    throw friendlyError('load the conversation', error);
  }
}

async function getMessages(conversationId: string): Promise<AppMessage[]> {
  try {
    return (await getDocs(appMessagesQuery(conversationId))).docs.map((snap) => toAppMessage(snap.id, snap.data()));
  } catch (error) {
    throw friendlyError('load the messages', error);
  }
}

export interface NewAppConversation {
  kind: AppConversationKind;
  title: string;
  me: StaffRef;
  members: StaffRef[]; // Private only: the other staff members (I'm added)
  text: string; // The first message (optional)
}

// Starts a conversation, with its first message when there is one. Returns its id.
async function create(input: NewAppConversation): Promise<string> {
  const login = await signedIn();
  const isPrivate = input.kind === 'private';
  if (!isPrivate && !input.title.trim()) throw new AppError('Give the topic a title.', 'invalid-argument');
  const members = isPrivate ? [input.me, ...input.members.filter((member) => member.staffId !== input.me.staffId)] : [];
  if (isPrivate && members.length < 2) throw new AppError('Pick at least one person.', 'invalid-argument');
  const now = new Date().toISOString();
  const text = input.text.trim().slice(0, APP_MAX_TEXT);
  const ref = doc(collection(db, CONVERSATIONS));
  const conversation: Omit<AppConversation, 'id'> = {
    kind: input.kind,
    title: input.title.trim().slice(0, 120),
    memberIds: members.map((member) => member.staffId),
    memberNames: Object.fromEntries(members.map((member) => [member.staffId, member.name])),
    startedBy: input.me,
    createdBy: login,
    createdAt: now,
    lastMessage: text ? { text: text.slice(0, 200), author: input.me } : null,
    lastMessageAt: now,
    readBy: { [input.me.staffId]: now },
    messageCount: text ? 1 : 0,
  };
  try {
    const batch = writeBatch(db);
    batch.set(ref, conversation);
    if (text) batch.set(doc(collection(ref, 'messages')), { text, author: input.me, signedIn: login, createdAt: now });
    await batch.commit();
  } catch (error) {
    throw friendlyError('start the conversation', error);
  }
  return ref.id;
}

// Sends a message as the staff member, and moves the conversation to the top for everyone
async function send(conversationId: string, me: StaffRef, text: string): Promise<void> {
  const login = await signedIn();
  const trimmed = text.trim().slice(0, APP_MAX_TEXT);
  if (!trimmed) return;
  const now = new Date().toISOString();
  const conversationRef = doc(db, CONVERSATIONS, conversationId);
  try {
    const batch = writeBatch(db);
    batch.set(doc(collection(conversationRef, 'messages')), { text: trimmed, author: me, signedIn: login, createdAt: now });
    batch.update(conversationRef, {
      lastMessage: { text: trimmed.slice(0, 200), author: me },
      lastMessageAt: now,
      messageCount: increment(1),
      [`readBy.${me.staffId}`]: now,
    });
    await batch.commit();
  } catch (error) {
    throw friendlyError('send the message', error);
  }
}

// The staff member has read it up to now
async function markRead(conversationId: string, staffId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, CONVERSATIONS, conversationId), { [`readBy.${staffId}`]: new Date().toISOString() });
    await batch.commit();
  } catch {
    // Not critical: it stays unread
  }
}

export const appMessageService = { getConversations, getConversation, getMessages, create, send, markRead };
