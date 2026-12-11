
import { client, xml } from '@xmpp/client';
import {
  CommCredentials,
  ReceiptCardPayload,
  ReceiptCardPayloadSchema,
  Room,
  StickerStanzaPayload,
  StickerStanzaPayloadSchema,
} from '@project/platform-sdk';

export interface NormalizedChatMessage {
  id: string;
  roomJid: string;
  senderJid: string;
  senderName: string;
  text: string;
  createdAt: Date;
  receiptCard?: ReceiptCardPayload;
  sticker?: StickerStanzaPayload;
}

export type IncomingMessageListener = (msg: NormalizedChatMessage) => void;
export type ConnectionStateListener = (
  state: 'connecting' | 'online' | 'offline',
) => void;

const APP_STANZA_NS = 'urn:superapp:chat:1';

/**
 * Resolves the display title and avatar for a Room relative to the current user.
 */
export function resolveRoomDisplay(
  room: Room,
  currentUserId: string,
): { title: string; avatarUrl: string | null; isDirect: boolean } {
  if (room.kind === 'dm') {
    const peer =
      room.members.find((m) => m.userId !== currentUserId) ?? room.members[0];
    return {
      title: peer?.displayName ?? room.title ?? 'Direct Message',
      avatarUrl: peer?.avatarUrl ?? null,
      isDirect: true,
    };
  }

  return {
    title:
      room.title ??
      (room.kind === 'order' ? 'Order Discussion' : 'Group Chat'),
    avatarUrl: null,
    isDirect: false,
  };
}

/**
 * Singleton XMPP WebSocket session manager over @xmpp/client.
 */
class AppXmppSession {
  private xmpp: ReturnType<typeof client> | null = null;
  private credentials: CommCredentials | null = null;
  private messageListeners = new Set<IncomingMessageListener>();
  private stateListeners = new Set<ConnectionStateListener>();
  private state: 'connecting' | 'online' | 'offline' = 'offline';

  getConnectionState() {
    return this.state;
  }

  getCredentials() {
    return this.credentials;
  }

  subscribeMessages(listener: IncomingMessageListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  subscribeState(listener: ConnectionStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private setState(next: 'connecting' | 'online' | 'offline') {
    this.state = next;
    for (const listener of this.stateListeners) {
      listener(next);
    }
  }

  async connect(creds: CommCredentials): Promise<void> {
    if (
      this.xmpp &&
      this.credentials?.jid === creds.jid &&
      this.state === 'online'
    ) {
      return;
    }

    await this.disconnect();
    this.credentials = creds;
    this.setState('connecting');

    const [username, domain] = creds.jid.split('@');
    const instance = client({
      service: creds.websocketUrl,
      domain: domain ?? 'chat.superapp.local',
      username,
      password: creds.password,
    });

    instance.on('online', async () => {
      this.setState('online');
      await instance.send(xml('presence'));
    });

    instance.on('offline', () => {
      this.setState('offline');
    });

    instance.on('error', () => {
      this.setState('offline');
    });

    instance.on('stanza', (stanza) => {
      if (!stanza.is('message')) return;

      const body = stanza.getChildText('body') ?? '';
      const fromAttr = stanza.attrs.from ?? '';
      const id =
        stanza.attrs.id ??
        `xmpp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      // MUC messages arrive as "room@conference.domain/sender_nick"
      const [bareFrom, resource] = fromAttr.split('/');
      const senderJid = resource
        ? `${resource}@${domain ?? 'chat.superapp.local'}`
        : bareFrom;

      // Parse optional structured app extension (<ext xmlns="urn:superapp:chat:1">)
      let receiptCard: ReceiptCardPayload | undefined;
      let sticker: StickerStanzaPayload | undefined;

      const extNode = stanza.getChild('ext', APP_STANZA_NS);
      if (extNode) {
        try {
          const parsed = JSON.parse(extNode.text()) as {
            kind?: string;
            payload?: unknown;
          };
          if (parsed.kind === 'receipt') {
            const res = ReceiptCardPayloadSchema.safeParse(parsed.payload);
            if (res.success) receiptCard = res.data;
          } else if (parsed.kind === 'sticker') {
            const res = StickerStanzaPayloadSchema.safeParse(parsed.payload);
            if (res.success) sticker = res.data;
          }
        } catch {
          // Ignore malformed custom extension
        }
      }

      if (!body && !receiptCard && !sticker) return;

      const msg: NormalizedChatMessage = {
        id,
        roomJid: bareFrom,
        senderJid,
        senderName: resource ?? senderJid.split('@')[0] ?? 'Member',
        text: body,
        createdAt: new Date(),
        receiptCard,
        sticker,
      };

      for (const listener of this.messageListeners) {
        listener(msg);
      }
    });

    this.xmpp = instance;
    await instance.start();
  }

  async joinMucRoom(roomJid: string, nickname: string): Promise<void> {
    if (!this.xmpp || this.state !== 'online') return;
    await this.xmpp.send(
      xml(
        'presence',
        { to: `${roomJid}/${nickname}` },
        xml('x', { xmlns: 'http://jabber.org' }),
      ),
    );
  }

  async sendTextMessage(
    toJid: string,
    text: string,
    type: 'chat' | 'groupchat' = 'groupchat',
  ): Promise<string> {
    if (!this.xmpp) {
      throw new Error('XMPP session is not connected');
    }
    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await this.xmpp.send(
      xml('message', { to: toJid, type, id }, xml('body', {}, text)),
    );
    return id;
  }

  async sendStickerMessage(
    toJid: string,
    sticker: StickerStanzaPayload,
    type: 'chat' | 'groupchat' = 'groupchat',
  ): Promise<string> {
    if (!this.xmpp) {
      throw new Error('XMPP session is not connected');
    }
    const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const envelope = JSON.stringify({ kind: 'sticker', payload: sticker });
    await this.xmpp.send(
      xml(
        'message',
        { to: toJid, type, id },
        xml('body', {}, sticker.altText || '[Sticker]'),
        xml('ext', { xmlns: APP_STANZA_NS }, envelope),
      ),
    );
    return id;
  }

  async disconnect(): Promise<void> {
    if (this.xmpp) {
      try {
        await this.xmpp.stop();
      } catch {
        // Ignore close errors
      }
      this.xmpp = null;
    }
    this.setState('offline');
  }
}

export const xmppSession = new AppXmppSession();
