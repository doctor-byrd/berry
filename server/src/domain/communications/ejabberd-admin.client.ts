import { Injectable, Logger } from '@nestjs/common';
import { ReceiptCardPayload } from '@project/domain-communications';
import { environment } from '../../common/environment';
import { BffException } from '../../bff';

@Injectable()
export class EjabberdAdminClient {
  private readonly logger = new Logger(EjabberdAdminClient.name);

  private get apiUrl(): string {
    return environment.EJABBERD_API_URL.replace(/\/+$/, '');
  }

  get xmppDomain(): string {
    return environment.EJABBERD_XMPP_DOMAIN || 'chat.superapp.local';
  }

  get conferenceDomain(): string {
    return (
      environment.EJABBERD_CONFERENCE_DOMAIN ||
      `conference.${this.xmppDomain}`
    );
  }

  async registerUser(username: string, password: string): Promise<void> {
    await this.callCommand('register', {
      user: username,
      host: this.xmppDomain,
      password,
    });
  }

  async createMucRoom(params: {
    roomName: string;
    title: string;
    memberJids: string[];
  }): Promise<string> {
    const roomJid = `${params.roomName}@${this.conferenceDomain}`;

    await this.callCommand('create_room', {
      name: params.roomName,
      service: this.conferenceDomain,
      host: this.xmppDomain,
    });

    const roomOptions: Array<{ option: string; value: string }> = [
      { option: 'title', value: String(params.title) },
      { option: 'persistent', value: 'true' },
      { option: 'members_only', value: 'true' },
      { option: 'mam', value: 'true' },
    ];

    for (const opt of roomOptions) {
      await this.callCommand('change_room_option', {
        name: params.roomName,
        service: this.conferenceDomain,
        option: opt.option,
        value: opt.value,
      }).catch(() => undefined);
    }

    for (const jid of params.memberJids) {
      const [localUser, userHost] = jid.split('@');
      await this.callCommand('set_room_affiliation', {
        room: params.roomName,
        service: this.conferenceDomain,
        user: localUser,
        host: userHost || this.xmppDomain,
        affiliation: 'member',
      }).catch(() => undefined);
    }

    return roomJid;
  }

  async addMucMember(roomName: string, memberJid: string): Promise<void> {
    const [localUser, userHost] = memberJid.split('@');
    await this.callCommand('set_room_affiliation', {
      room: roomName,
      service: this.conferenceDomain,
      user: localUser,
      host: userHost || this.xmppDomain,
      affiliation: 'member',
    }).catch(() => undefined);
  }

  /**
   * Injects a structured SuperApp system/receipt stanza into a MUC room so
   * `@xmpp/client` renders an interactive Finance or Commerce card inline.
   */
  async sendReceiptCardToRoom(
    roomJid: string,
    card: ReceiptCardPayload,
  ): Promise<void> {
    const escapedJson = JSON.stringify(card)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const stanza = `<message from="system@${this.xmppDomain}" to="${roomJid}" type="groupchat"><body>${card.title}</body><superapp-card xmlns="urn:superapp:receipt:0">${escapedJson}</superapp-card></message>`;

    await this.callCommand('send_stanza', {
      from: `system@${this.xmppDomain}`,
      to: roomJid,
      stanza,
    }).catch((err) => {
      this.logger.warn(
        `Failed to inject receipt card into MUC [${roomJid}]: ${
          err instanceof Error ? err.message : err
        }`,
      );
    });
  }

  private async callCommand(
    command: string,
    payload: Record<string, unknown>,
  ): Promise<unknown> {
    const response = await fetch(`${this.apiUrl}/${command}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${environment.EJABBERD_ADMIN_TOKEN}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      this.logger.error(
        `ejabberd command [${command}] failed (${response.status}): ${text}`,
      );
      throw new BffException(
        'XMPP_UPSTREAM_ERROR',
        `Messaging server command "${command}" failed`,
        502,
      );
    }

    return response.json().catch(() => ({}));
  }
}
