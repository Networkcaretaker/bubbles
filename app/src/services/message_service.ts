import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limitToLast,
  orderBy,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase/config';
import { AppError, currentUserStamp, friendlyError, recordLabel } from './firebase/crud';
import type { Conversation, ConversationKind, Message, RecordLink, TopicStatus } from '../types/message_interface';
import { linkSection, linksInText, mergeLinks } from '../functions/message_functions';

// Messages (Feature Phase 7). Conversations in `conversations`, their messages in `conversations/{id}/messages`.
// Rules (firestore.rules): topics are seen by all staff, private conversations only by their members.

const CONVERSATIONS = 'conversations';
export const MESSAGE_LIMIT = 300; // The newest this many show in a conversation
export const MAX_TEXT = 5000;

const myUid = () => auth.currentUser?.uid;

// The two queries the rules allow: every topic, and private conversations I'm in
export function topicsQuery() {
  return query(collection(db, CONVERSATIONS), where('kind', '==', 'topic'));
}
export function myPrivateQuery(uid: string) {
  return query(collection(db, CONVERSATIONS), where('memberIds', 'array-contains', uid));
}
export function messagesQuery(conversationId: string) {
  return query(collection(db, CONVERSATIONS, conversationId, 'messages'), orderBy('createdAt'), limitToLast(MESSAGE_LIMIT));
}

export const toConversation = (id: string, data: Record<string, unknown>) =>
  ({ memberIds: [], memberNames: {}, readBy: {}, status: null, lastMessage: null, messageCount: 0, title: '', ...data, id }) as unknown as Conversation;
export const toMessage = (id: string, data: Record<string, unknown>) => ({ links: [], ...data, id }) as unknown as Message;

async function getConversations(): Promise<Conversation[]> {
  const uid = myUid();
  if (!uid) return [];
  try {
    const [topics, mine] = await Promise.all([getDocs(topicsQuery()), getDocs(myPrivateQuery(uid))]);
    return [...topics.docs, ...mine.docs].map((snap) => toConversation(snap.id, snap.data()));
  } catch (error) {
    throw friendlyError('load the messages', error);
  }
}

async function getConversation(id: string): Promise<Conversation> {
  try {
    const snap = await getDoc(doc(db, CONVERSATIONS, id));
    if (!snap.exists()) throw new AppError('This conversation no longer exists. It may have been deleted.', 'not-found');
    return toConversation(snap.id, snap.data());
  } catch (error) {
    throw friendlyError('load the conversation', error);
  }
}

async function getMessages(conversationId: string): Promise<Message[]> {
  try {
    return (await getDocs(messagesQuery(conversationId))).docs.map((snap) => toMessage(snap.id, snap.data()));
  } catch (error) {
    throw friendlyError('load the messages', error);
  }
}

export interface NewConversation {
  kind: ConversationKind;
  title: string;
  status: TopicStatus | null;
  members: { uid: string; name: string }[]; // Private only: the other people (I'm added)
}

// Starts a conversation; returns its id. Its first message is sent separately.
async function create(input: NewConversation): Promise<string> {
  const me = await currentUserStamp();
  if (!me) throw new AppError('Sign in to start a conversation.', 'permission-denied');
  const isPrivate = input.kind === 'private';
  const members = isPrivate ? [{ uid: me.uid, name: me.name }, ...input.members.filter((member) => member.uid !== me.uid)] : [];
  if (isPrivate && members.length < 2) throw new AppError('Pick at least one person to message.', 'invalid-argument');
  if (!isPrivate && !input.title.trim()) throw new AppError('Give the topic a title.', 'invalid-argument');
  const now = new Date().toISOString();
  const ref = doc(collection(db, CONVERSATIONS));
  const conversation: Omit<Conversation, 'id'> = {
    kind: input.kind,
    title: input.title.trim(),
    status: isPrivate ? null : input.status,
    memberIds: members.map((member) => member.uid),
    memberNames: Object.fromEntries(members.map((member) => [member.uid, member.name])),
    createdBy: me,
    createdAt: now,
    lastMessage: null,
    lastMessageAt: now,
    readBy: { [me.uid]: now },
    messageCount: 0,
  };
  try {
    const batch = writeBatch(db);
    batch.set(ref, conversation);
    await batch.commit();
  } catch (error) {
    throw friendlyError('start the conversation', error);
  }
  return ref.id;
}

// The label each linked record shows, read when the message is sent. Records that can't be found are left out.
async function resolveLinks(links: Omit<RecordLink, 'label'>[]): Promise<RecordLink[]> {
  const resolved = await Promise.all(
    links.map(async (link) => {
      const section = linkSection(link.collection);
      if (!section) return null;
      try {
        const snap = await getDoc(doc(db, link.collection, link.id));
        if (!snap.exists()) return null;
        const data = snap.data();
        return { ...link, label: section.label(data) ?? recordLabel(data) ?? section.name };
      } catch {
        return null;
      }
    }),
  );
  return resolved.filter((link): link is RecordLink => link !== null);
}

// The records of one kind, for the Link picker: numbered ones (work orders, batches, quotes, invoices) newest first,
// the rest by name
async function getLinkOptions(collectionName: string): Promise<RecordLink[]> {
  const section = linkSection(collectionName);
  if (!section) return [];
  try {
    const records = (await getDocs(collection(db, collectionName))).docs.map((snap) => ({ id: snap.id, data: snap.data() }));
    const numbered = records.some((record) => typeof record.data.number === 'number');
    if (numbered) {
      records.sort((a, b) => (Number(b.data.number) || 0) - (Number(a.data.number) || 0) || (Number(b.data.subNumber) || 0) - (Number(a.data.subNumber) || 0));
    }
    const options = records.map((record) => ({
      collection: collectionName,
      id: record.id,
      label: section.label(record.data) ?? recordLabel(record.data) ?? section.name,
    }));
    return numbered ? options : options.sort((a, b) => a.label.localeCompare(b.label));
  } catch (error) {
    throw friendlyError(`load the ${section.plural.toLowerCase()}`, error);
  }
}

// Sends a message: saves it and updates the conversation's last message in one write. App addresses in the text
// (…/work-orders/abc) become links as well as the ones picked.
async function send(conversationId: string, text: string, picked: RecordLink[]): Promise<void> {
  const author = await currentUserStamp();
  if (!author) throw new AppError('Sign in to send a message.', 'permission-denied');
  const trimmed = text.trim();
  if (!trimmed && picked.length === 0) throw new AppError('Write something first.', 'invalid-argument');
  if (trimmed.length > MAX_TEXT) throw new AppError(`Messages can be up to ${MAX_TEXT} characters.`, 'invalid-argument');
  const fromText = await resolveLinks(linksInText(trimmed));
  const links = mergeLinks(picked, fromText).slice(0, 10);
  const now = new Date().toISOString();
  const conversationRef = doc(db, CONVERSATIONS, conversationId);
  const messageRef = doc(collection(conversationRef, 'messages'));
  const preview = trimmed || links.map((link) => link.label).join(', ');
  try {
    const batch = writeBatch(db);
    batch.set(messageRef, { text: trimmed, author, createdAt: now, links } satisfies Omit<Message, 'id'>);
    batch.update(conversationRef, {
      lastMessage: { text: preview.slice(0, 200), author },
      lastMessageAt: now,
      [`readBy.${author.uid}`]: now,
      messageCount: increment(1),
    });
    await batch.commit();
  } catch (error) {
    throw friendlyError('send the message', error);
  }
}

// Deletes one of my messages. If it was the last one, the conversation shows the one before it.
async function removeMessage(conversationId: string, message: Message): Promise<void> {
  if (message.author.uid !== myUid()) throw new AppError('You can only delete your own messages.', 'permission-denied');
  const conversationRef = doc(db, CONVERSATIONS, conversationId);
  try {
    const conversation = await getConversation(conversationId);
    const batch = writeBatch(db);
    batch.delete(doc(conversationRef, 'messages', message.id));
    const changes: Record<string, unknown> = { messageCount: increment(-1) };
    if (conversation.lastMessageAt === message.createdAt) {
      const recent = (await getDocs(query(collection(conversationRef, 'messages'), orderBy('createdAt'), limitToLast(2)))).docs
        .map((snap) => toMessage(snap.id, snap.data()))
        .filter((entry) => entry.id !== message.id);
      const before = recent[recent.length - 1];
      changes.lastMessage = before
        ? { text: (before.text || before.links.map((link) => link.label).join(', ')).slice(0, 200), author: before.author }
        : null;
      changes.lastMessageAt = before?.createdAt ?? conversation.createdAt;
    }
    batch.update(conversationRef, changes);
    await batch.commit();
  } catch (error) {
    throw friendlyError('delete the message', error);
  }
}

// Marks the conversation read up to now
async function markRead(conversationId: string): Promise<void> {
  const uid = myUid();
  if (!uid) return;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, CONVERSATIONS, conversationId), { [`readBy.${uid}`]: new Date().toISOString() });
    await batch.commit();
  } catch {
    // Not critical: it just stays unread
  }
}

async function update(conversationId: string, changes: { title?: string; status?: TopicStatus | null }): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, CONVERSATIONS, conversationId), changes);
    await batch.commit();
  } catch (error) {
    throw friendlyError('save the conversation', error);
  }
}

// Deletes a conversation and all its messages (only whoever started it; the rules check too)
async function remove(conversation: Conversation): Promise<void> {
  if (conversation.createdBy.uid !== myUid()) {
    throw new AppError('Only the person who started this conversation can delete it.', 'permission-denied');
  }
  try {
    const ref = doc(db, CONVERSATIONS, conversation.id);
    const messages = (await getDocs(collection(ref, 'messages'))).docs;
    for (let start = 0; start < messages.length; start += 400) {
      const batch = writeBatch(db);
      messages.slice(start, start + 400).forEach((snap) => batch.delete(snap.ref));
      await batch.commit();
    }
    const batch = writeBatch(db);
    batch.delete(ref);
    await batch.commit();
  } catch (error) {
    throw friendlyError('delete the conversation', error);
  }
}

export const messageService = { getConversations, getConversation, getMessages, getLinkOptions, create, send, removeMessage, markRead, update, remove };
