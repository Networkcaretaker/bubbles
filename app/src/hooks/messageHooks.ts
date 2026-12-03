import { useEffect } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { messageService, messagesQuery, myPrivateQuery, toConversation, toMessage, topicsQuery } from '../services/message_service';
import type { NewConversation } from '../services/message_service';
import type { Conversation, Message, RecordLink, TopicStatus } from '../types/message_interface';
import { isUnread, newestFirst } from '../functions/message_functions';
import { useAuthStore } from '../stores/authStore';

const CONVERSATIONS_KEY = ['conversations'] as const;
const messagesKey = (conversationId: string) => ['conversations', conversationId, 'messages'] as const;

// The two live lists (topics, my private ones) are kept apart and joined, so each listener replaces only its own half
let halves: { topics: Conversation[]; mine: Conversation[] } = { topics: [], mine: [] };
const publish = (queryClient: QueryClient) =>
  queryClient.setQueryData(CONVERSATIONS_KEY, newestFirst([...halves.topics, ...halves.mine]));

export const messageHooks = {
  // Keeps the conversation list live for the whole app (new messages, unread counts). Called once, in the AppShell.
  useLiveConversations() {
    const queryClient = useQueryClient();
    const uid = useAuthStore((state) => state.user?.uid);
    useEffect(() => {
      if (!uid) return;
      halves = { topics: [], mine: [] };
      const fallback = () => queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY }); // Listener failed: load it instead
      const stopTopics = onSnapshot(
        topicsQuery(),
        (snapshot) => {
          halves.topics = snapshot.docs.map((snap) => toConversation(snap.id, snap.data()));
          publish(queryClient);
        },
        fallback,
      );
      const stopMine = onSnapshot(
        myPrivateQuery(uid),
        (snapshot) => {
          halves.mine = snapshot.docs.map((snap) => toConversation(snap.id, snap.data()));
          publish(queryClient);
        },
        fallback,
      );
      return () => {
        stopTopics();
        stopMine();
      };
    }, [queryClient, uid]);
  },

  // Every conversation I can see, newest first (live while the AppShell is showing)
  useConversations() {
    return useQuery({ queryKey: CONVERSATIONS_KEY, queryFn: async () => newestFirst(await messageService.getConversations()), staleTime: Infinity });
  },

  // How many conversations have messages I haven't read
  useUnreadCount() {
    const uid = useAuthStore((state) => state.user?.uid);
    const { data } = messageHooks.useConversations();
    return (data ?? []).filter((conversation) => isUnread(conversation, uid)).length;
  },

  // One conversation, from the live list (or loaded on its own if the list isn't there yet)
  useConversation(id: string | undefined) {
    const { data: list } = messageHooks.useConversations();
    const fromList = list?.find((conversation) => conversation.id === id);
    const single = useQuery({
      queryKey: ['conversations', 'one', id ?? ''],
      queryFn: () => messageService.getConversation(id as string),
      enabled: Boolean(id) && !fromList,
    });
    return { data: fromList ?? single.data, isLoading: !fromList && single.isLoading, error: fromList ? null : single.error, refetch: single.refetch };
  },

  // A conversation's messages, oldest first, live while it's open
  useMessages(conversationId: string | undefined) {
    const queryClient = useQueryClient();
    useEffect(() => {
      if (!conversationId) return;
      return onSnapshot(
        messagesQuery(conversationId),
        (snapshot) => {
          queryClient.setQueryData(messagesKey(conversationId), snapshot.docs.map((snap) => toMessage(snap.id, snap.data())));
        },
        () => queryClient.invalidateQueries({ queryKey: messagesKey(conversationId) }),
      );
    }, [queryClient, conversationId]);
    return useQuery<Message[]>({
      queryKey: messagesKey(conversationId ?? ''),
      queryFn: () => messageService.getMessages(conversationId as string),
      enabled: Boolean(conversationId),
      staleTime: Infinity,
    });
  },

  // Records of one kind to link to (the Link picker)
  useLinkOptions(collectionName: string | undefined) {
    return useQuery({
      queryKey: ['link-options', collectionName ?? ''],
      queryFn: () => messageService.getLinkOptions(collectionName as string),
      enabled: Boolean(collectionName),
    });
  },

  // The lists above update themselves, so the mutations don't need to refresh anything
  useCreate() {
    return useMutation({ mutationFn: (input: NewConversation) => messageService.create(input) });
  },
  useSend() {
    return useMutation({
      mutationFn: ({ conversationId, text, links }: { conversationId: string; text: string; links: RecordLink[] }) =>
        messageService.send(conversationId, text, links),
    });
  },
  useRemoveMessage() {
    return useMutation({
      mutationFn: ({ conversationId, message }: { conversationId: string; message: Message }) => messageService.removeMessage(conversationId, message),
    });
  },
  useUpdate() {
    return useMutation({
      mutationFn: ({ id, changes }: { id: string; changes: { title?: string; status?: TopicStatus | null } }) => messageService.update(id, changes),
    });
  },
  useRemove() {
    return useMutation({ mutationFn: (conversation: Conversation) => messageService.remove(conversation) });
  },
};
