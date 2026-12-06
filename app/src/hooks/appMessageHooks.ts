import { useEffect } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appMessageService, appMessagesQuery, appPrivateQuery, appTopicsQuery, toAppConversation, toAppMessage } from '../services/app_message_service';
import type { NewAppConversation } from '../services/app_message_service';
import type { AppConversation, AppMessage, StaffRef } from '../types/app_message_interface';
import { isAppUnread, unreadThenNewest } from '../functions/app_message_functions';

const conversationsKey = (staffId: string) => ['app-conversations', staffId] as const;
const messagesKey = (conversationId: string) => ['app-conversations', 'messages', conversationId] as const;

// Live listeners per staff member (topics + their private ones), started by the first component showing them and
// stopped with the last
const listeners = new Map<string, { count: number; stop: () => void }>();

export const appMessageHooks = {
  // A staff member's conversations (every topic and their private ones), unread first, live while anything shows them
  useConversations(staffId: string | undefined) {
    const queryClient = useQueryClient();
    useEffect(() => {
      if (!staffId) return;
      const running = listeners.get(staffId);
      if (running) {
        running.count++;
      } else {
        const parts = { topics: [] as AppConversation[], mine: [] as AppConversation[] };
        const publish = () => queryClient.setQueryData(conversationsKey(staffId), unreadThenNewest([...parts.topics, ...parts.mine], staffId));
        const fallback = () => queryClient.invalidateQueries({ queryKey: conversationsKey(staffId) });
        const stopTopics = onSnapshot(
          appTopicsQuery(),
          (snapshot) => {
            parts.topics = snapshot.docs.map((snap) => toAppConversation(snap.id, snap.data()));
            publish();
          },
          fallback,
        );
        const stopMine = onSnapshot(
          appPrivateQuery(staffId),
          (snapshot) => {
            parts.mine = snapshot.docs.map((snap) => toAppConversation(snap.id, snap.data()));
            publish();
          },
          fallback,
        );
        listeners.set(staffId, { count: 1, stop: () => (stopTopics(), stopMine()) });
      }
      return () => {
        const current = listeners.get(staffId);
        if (!current) return;
        current.count--;
        if (current.count === 0) {
          current.stop();
          listeners.delete(staffId);
        }
      };
    }, [queryClient, staffId]);
    return useQuery({
      queryKey: conversationsKey(staffId ?? ''),
      queryFn: async () => unreadThenNewest(await appMessageService.getConversations(staffId as string), staffId),
      enabled: Boolean(staffId),
      staleTime: Infinity,
    });
  },

  // How many conversations have messages the staff member hasn't read
  useUnreadCount(staffId: string | undefined) {
    const { data } = appMessageHooks.useConversations(staffId);
    return (data ?? []).filter((conversation) => isAppUnread(conversation, staffId)).length;
  },

  // One conversation, from the live list (or loaded on its own)
  useConversation(staffId: string | undefined, id: string | undefined) {
    const { data: list } = appMessageHooks.useConversations(staffId);
    const fromList = list?.find((conversation) => conversation.id === id);
    const single = useQuery({
      queryKey: ['app-conversations', 'one', id ?? ''],
      queryFn: () => appMessageService.getConversation(id as string),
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
        appMessagesQuery(conversationId),
        (snapshot) => queryClient.setQueryData(messagesKey(conversationId), snapshot.docs.map((snap) => toAppMessage(snap.id, snap.data()))),
        () => queryClient.invalidateQueries({ queryKey: messagesKey(conversationId) }),
      );
    }, [queryClient, conversationId]);
    return useQuery<AppMessage[]>({
      queryKey: messagesKey(conversationId ?? ''),
      queryFn: () => appMessageService.getMessages(conversationId as string),
      enabled: Boolean(conversationId),
      staleTime: Infinity,
    });
  },

  // The lists above update themselves, so the mutations don't need to refresh anything
  useCreate() {
    return useMutation({ mutationFn: (input: NewAppConversation) => appMessageService.create(input) });
  },
  useSend() {
    return useMutation({
      mutationFn: ({ conversationId, me, text }: { conversationId: string; me: StaffRef; text: string }) => appMessageService.send(conversationId, me, text),
    });
  },
};
