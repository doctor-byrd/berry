import { useEffect, useState } from 'react';
import { xmppSession, type NormalizedChatMessage } from './xmpp-client';

type Listener = (counts: Record<string, number>) => void;

class ChatUnreadStore {
  private counts: Record<string, number> = {};
  private listeners = new Set<Listener>();
  private initialized = false;

  ensureSubscribed() {
    if (this.initialized) return;
    this.initialized = true;

    xmppSession.subscribeMessages((msg: NormalizedChatMessage) => {
      const myJid = xmppSession.getCredentials()?.jid;
      if (myJid && msg.senderJid === myJid) return;

      this.counts = {
        ...this.counts,
        [msg.roomJid]: (this.counts[msg.roomJid] ?? 0) + 1,
      };
      this.emit();
    });
  }

  getCounts(): Record<string, number> {
    return this.counts;
  }

  getTotalCount(): number {
    return Object.values(this.counts).reduce((sum, n) => sum + n, 0);
  }

  clearRoom(roomJid: string) {
    if (!this.counts[roomJid]) return;
    const next = { ...this.counts };
    delete next[roomJid];
    this.counts = next;
    this.emit();
  }

  subscribe(listener: Listener): () => void {
    this.ensureSubscribed();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    for (const listener of this.listeners) {
      listener(this.counts);
    }
  }
}

export const chatUnreadStore = new ChatUnreadStore();

export function useChatUnreadCounts() {
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    chatUnreadStore.getCounts(),
  );

  useEffect(() => {
    return chatUnreadStore.subscribe(setCounts);
  }, []);

  const totalUnread = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return {
    unreadByRoom: counts,
    totalUnread,
    clearRoomUnread: (roomJid: string) => chatUnreadStore.clearRoom(roomJid),
  };
}
