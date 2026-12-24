import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import {
  AssetCategory,
  CommCallKind,
  CommCallSession,
  CommCallStatus,
  CommIdentity,
  CommMemberRole,
  CommRoom,
  CommRoomKind,
  CommRoomMember,
  CommStickerPack,
  CommSticker,
  CommUserStickerPack,
  User,
  DomainCommunicationEvents,
} from '@project/shared-types';
import { Paged, PageOpts } from '@project/sdk-core';
import {
  AddRoomMembersInput,
  CallSession,
  CallTokenResponse,
  CommCredentials,
  CreateDmInput,
  CreateGroupRoomInput,
  Room,
  StartCallInput,
  StickerPackSummary,
  CreateStickerUploadInput,
  CreateStickerPackInput,
  StickerItem,
  StickerUploadResponse,
  CreateDataRoomInput,
  DataRoomQuery,
  DataRoomRole,
  DataRoomSession,
} from '@project/domain-communications';
import { EncryptionService } from '../../core/encryption.service';
import { EventBusService } from '../../core/event-bus.service';
import { GraphService } from '../../core/graph.service';
import { BffException } from '../../bff';
import { environment } from '../../common/environment';
import { EjabberdAdminClient } from './ejabberd-admin.client';
import { LivekitTokenService } from './livekit-token.service';
import { StorageService } from '../../storage/storage.service';

@Injectable()
export class CommunicationsService {
  private readonly logger = new Logger(CommunicationsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly ejabberdClient: EjabberdAdminClient,
    private readonly livekitService: LivekitTokenService,
    private readonly encryptionService: EncryptionService,
    private readonly eventBus: EventBusService,
    private readonly graphService: GraphService,
    private readonly storageService: StorageService,
    @InjectRepository(CommIdentity)
    private readonly identityRepo: Repository<CommIdentity>,
    @InjectRepository(CommRoom)
    private readonly roomRepo: Repository<CommRoom>,
    @InjectRepository(CommRoomMember)
    private readonly memberRepo: Repository<CommRoomMember>,
    @InjectRepository(CommCallSession)
    private readonly callRepo: Repository<CommCallSession>,
    @InjectRepository(CommStickerPack)
    private readonly stickerPackRepo: Repository<CommStickerPack>,
    @InjectRepository(CommSticker)
    private readonly stickerRepo: Repository<CommSticker>,
    @InjectRepository(CommUserStickerPack)
    private readonly userStickerPackRepo: Repository<CommUserStickerPack>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  // ==========================================================================
  // XMPP CREDENTIALS & ROOM LISTING
  // ==========================================================================

  async getCredentials(userId: string): Promise<CommCredentials> {
    const identity = await this.getIdentityOrThrow(userId);
    const password = this.encryptionService.decryptPii(
      identity.passwordEncrypted,
    );

    return {
      userId: identity.userId,
      jid: identity.jid,
      password,
      websocketUrl:
        environment.EJABBERD_WS_URL ||
        `wss://${this.ejabberdClient.xmppDomain}/ws`,
      conferenceDomain: this.ejabberdClient.conferenceDomain,
    };
  }

  async listRooms(userId: string, q?: PageOpts): Promise<Paged<Room>> {
    const limit = Math.min(q?.limit ?? 20, 100);
    const memberships = await this.memberRepo.find({ where: { userId } });

    if (memberships.length === 0) {
      return { items: [], nextCursor: null, hasMore: false };
    }

    const roomIds = memberships.map((m) => m.roomId);
    const qb = this.roomRepo
      .createQueryBuilder('r')
      .where('r.id IN (:...roomIds)', { roomIds })
      .andWhere('r.kind != :dataKind', { dataKind: CommRoomKind.DATA })
      .orderBy('r.lastActivityAt', 'DESC')
      .limit(limit + 1);

    if (q?.cursor) {
      qb.andWhere('r.lastActivityAt < :cursorDate', {
        cursorDate: new Date(q.cursor),
      });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    const items = await this.hydrateRooms(pageRows);
    return {
      items,
      nextCursor: hasMore
        ? pageRows[pageRows.length - 1].lastActivityAt.toISOString()
        : null,
      hasMore,
    };
  }

  async getRoom(userId: string, roomId: string): Promise<Room> {
    await this.assertMembership(userId, roomId);
    const room = await this.roomRepo.findOne({ where: { id: roomId } });
    if (!room) {
      throw new BffException('ROOM_NOT_FOUND', 'Chat room not found', 404);
    }
    const [hydrated] = await this.hydrateRooms([room]);
    return hydrated;
  }

  async createOrGetDm(
    actorUserId: string,
    input: CreateDmInput,
    traceId?: string,
  ): Promise<Room> {
    if (actorUserId === input.peerUserId) {
      throw new BffException(
        'SELF_DM_NOT_ALLOWED',
        'Cannot create a direct message room with yourself',
        400,
      );
    }

    await this.assertNotBlockedInGraph(actorUserId, input.peerUserId);

    const [a, b] = [actorUserId, input.peerUserId].sort();
    const dmPairKey = `dm:${a}:${b}`;

    const existing = await this.roomRepo.findOne({ where: { dmPairKey } });
    if (existing) {
      const [hydrated] = await this.hydrateRooms([existing]);
      return hydrated;
    }

    const actorIdentity = await this.getIdentityOrThrow(actorUserId);
    const peerIdentity = await this.getIdentityOrThrow(input.peerUserId);

    const roomSlug = `dm_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const roomJid = await this.ejabberdClient.createMucRoom({
      roomName: roomSlug,
      title: 'Direct Message',
      memberJids: [actorIdentity.jid, peerIdentity.jid],
    });

    const savedRoom = await this.dataSource.transaction(async (manager) => {
      const room = manager.create(CommRoom, {
        roomJid,
        kind: CommRoomKind.DM,
        dmPairKey,
        title: null,
        lastActivityAt: new Date(),
      });
      const persisted = await manager.save(CommRoom, room);

      await manager.save(CommRoomMember, [
        manager.create(CommRoomMember, {
          roomId: persisted.id,
          userId: actorUserId,
          role: CommMemberRole.MEMBER,
        }),
        manager.create(CommRoomMember, {
          roomId: persisted.id,
          userId: input.peerUserId,
          role: CommMemberRole.MEMBER,
        }),
      ]);

      await this.eventBus.enqueue(manager, {
        type: DomainCommunicationEvents.ROOM_CREATED,
        domain: 'communications',
        aggregateId: persisted.id,
        actorId: actorUserId,
        traceId,
        payload: {
          roomId: persisted.id,
          roomJid: persisted.roomJid,
          kind: persisted.kind,
          memberIds: [actorUserId, input.peerUserId],
        },
      });

      return persisted;
    });

    const [hydrated] = await this.hydrateRooms([savedRoom]);
    return hydrated;
  }

  async createGroupRoom(
    actorUserId: string,
    input: CreateGroupRoomInput,
    traceId?: string,
  ): Promise<Room> {
    const allMemberIds = [...new Set([actorUserId, ...input.memberUserIds])];
    const identities = await this.identityRepo.find({
      where: { userId: In(allMemberIds) },
    });

    if (identities.length !== allMemberIds.length) {
      throw new BffException(
        'MEMBER_COMM_NOT_PROVISIONED',
        'One or more invited users do not have active messaging accounts',
        400,
      );
    }

    const roomSlug = `grp_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const roomJid = await this.ejabberdClient.createMucRoom({
      roomName: roomSlug,
      title: input.title,
      memberJids: identities.map((i) => i.jid),
    });

    const savedRoom = await this.dataSource.transaction(async (manager) => {
      const room = manager.create(CommRoom, {
        roomJid,
        kind: CommRoomKind.GROUP,
        title: input.title,
        lastActivityAt: new Date(),
      });
      const persisted = await manager.save(CommRoom, room);

      const members = allMemberIds.map((uid) =>
        manager.create(CommRoomMember, {
          roomId: persisted.id,
          userId: uid,
          role: uid === actorUserId ? CommMemberRole.OWNER : CommMemberRole.MEMBER,
        }),
      );
      await manager.save(CommRoomMember, members);

      await this.eventBus.enqueue(manager, {
        type: DomainCommunicationEvents.ROOM_CREATED,
        domain: 'communications',
        aggregateId: persisted.id,
        actorId: actorUserId,
        traceId,
        payload: {
          roomId: persisted.id,
          roomJid: persisted.roomJid,
          kind: persisted.kind,
          memberIds: allMemberIds,
        },
      });

      return persisted;
    });

    const [hydrated] = await this.hydrateRooms([savedRoom]);
    return hydrated;
  }

  async addRoomMembers(
    actorUserId: string,
    roomId: string,
    input: AddRoomMembersInput,
  ): Promise<Room> {
    const actorMember = await this.assertMembership(actorUserId, roomId);
    const room = await this.roomRepo.findOne({ where: { id: roomId } });
    if (!room) {
      throw new BffException('ROOM_NOT_FOUND', 'Chat room not found', 404);
    }

    if (room.kind === CommRoomKind.DM) {
      throw new BffException(
        'CANNOT_ADD_TO_DM',
        'Cannot add members to a 1:1 direct message room',
        400,
      );
    }

    if (
      actorMember.role !== CommMemberRole.OWNER &&
      actorMember.role !== CommMemberRole.ADMIN
    ) {
      throw new BffException(
        'FORBIDDEN',
        'Only room owners or admins can add members',
        403,
      );
    }

    const existingMembers = await this.memberRepo.find({ where: { roomId } });
    const existingSet = new Set(existingMembers.map((m) => m.userId));
    const newUserIds = [...new Set(input.userIds)].filter(
      (id) => !existingSet.has(id),
    );

    if (newUserIds.length > 0) {
      const identities = await this.identityRepo.find({
        where: { userId: In(newUserIds) },
      });
      const roomLocalName = room.roomJid.split('@')[0];

      for (const ident of identities) {
        await this.ejabberdClient.addMucMember(roomLocalName, ident.jid);
      }

      await this.memberRepo.save(
        identities.map((ident) =>
          this.memberRepo.create({
            roomId,
            userId: ident.userId,
            role: CommMemberRole.MEMBER,
          }),
        ),
      );
    }

    const [hydrated] = await this.hydrateRooms([room]);
    return hydrated;
  }

  async leaveRoom(actorUserId: string, roomId: string): Promise<void> {
    await this.assertMembership(actorUserId, roomId);
    await this.memberRepo.delete({ roomId, userId: actorUserId });
  }

  /**
   * Used by CommReceiptProjectorService to create or fetch a dedicated
   * buyer <-> seller thread linked to a Commerce order.
   */
  async ensureLinkedOrderRoom(params: {
    orderId: string;
    orderCode: string;
    buyerId: string;
    sellerUserId: string;
    sellerName: string;
  }): Promise<CommRoom> {
    const existing = await this.roomRepo.findOne({
      where: { linkedOrderId: params.orderId },
    });
    if (existing) {
      return existing;
    }

    const buyerIdent = await this.getIdentityOrThrow(params.buyerId);
    const sellerIdent = await this.getIdentityOrThrow(params.sellerUserId);

    const title = `Order #${params.orderCode} • ${params.sellerName}`;
    const roomSlug = `ord_${params.orderId.replace(/-/g, '').slice(0, 16)}`;
    const roomJid = await this.ejabberdClient.createMucRoom({
      roomName: roomSlug,
      title,
      memberJids: [buyerIdent.jid, sellerIdent.jid],
    });

    return this.dataSource.transaction(async (manager) => {
      const room = manager.create(CommRoom, {
        roomJid,
        kind: CommRoomKind.ORDER,
        title,
        linkedOrderId: params.orderId,
        lastActivityAt: new Date(),
      });
      const persisted = await manager.save(CommRoom, room);

      await manager.save(CommRoomMember, [
        manager.create(CommRoomMember, {
          roomId: persisted.id,
          userId: params.buyerId,
          role: CommMemberRole.MEMBER,
        }),
        manager.create(CommRoomMember, {
          roomId: persisted.id,
          userId: params.sellerUserId,
          role: CommMemberRole.OWNER,
        }),
      ]);

      return persisted;
    });
  }

  // ==========================================================================
  // LIVEKIT AUDIO / VIDEO CALLS
  // ==========================================================================

  async startCall(
    actorUserId: string,
    input: StartCallInput,
    traceId?: string,
  ): Promise<CallTokenResponse> {
    await this.assertMembership(actorUserId, input.roomId);

    // Reuse an already-active call in this room if one exists
    let session = await this.callRepo.findOne({
      where: { roomId: input.roomId, status: CommCallStatus.ACTIVE },
    });

    if (!session) {
      const livekitRoomName = `lk_${input.roomId.replace(/-/g, '').slice(0, 12)}_${randomUUID().slice(0, 8)}`;
      session = await this.dataSource.transaction(async (manager) => {
        const created = manager.create(CommCallSession, {
          roomId: input.roomId,
          livekitRoomName,
          kind: (input.kind as CommCallKind) ?? CommCallKind.AUDIO,
          status: CommCallStatus.ACTIVE,
          initiatedBy: actorUserId,
        });
        const persisted = await manager.save(CommCallSession, created);

        await this.eventBus.enqueue(manager, {
          type: DomainCommunicationEvents.CALL_STARTED,
          domain: 'communications',
          aggregateId: persisted.id,
          actorId: actorUserId,
          traceId,
          payload: {
            callId: persisted.id,
            roomId: persisted.roomId,
            kind: persisted.kind,
            initiatedBy: actorUserId,
          },
        });

        return persisted;
      });
    }

    const user = await this.userRepo.findOne({ where: { id: actorUserId } });
    const token = await this.livekitService.mintParticipantToken({
      roomName: session.livekitRoomName,
      participantIdentity: actorUserId,
      participantName: user?.displayName || actorUserId.slice(0, 8),
      canPublishVideo: session.kind === CommCallKind.VIDEO,
    });

    return {
      session: this.toCallSessionDto(session),
      serverUrl: this.livekitService.serverUrl,
      token,
    };
  }

  async joinCall(
    actorUserId: string,
    callId: string,
  ): Promise<CallTokenResponse> {
    const session = await this.callRepo.findOne({ where: { id: callId } });
    if (!session || session.status === CommCallStatus.ENDED) {
      throw new BffException(
        'CALL_NOT_ACTIVE',
        'Call session not found or has already ended',
        404,
      );
    }

    await this.assertMembership(actorUserId, session.roomId);

    const user = await this.userRepo.findOne({ where: { id: actorUserId } });
    const token = await this.livekitService.mintParticipantToken({
      roomName: session.livekitRoomName,
      participantIdentity: actorUserId,
      participantName: user?.displayName || actorUserId.slice(0, 8),
      canPublishVideo: session.kind === CommCallKind.VIDEO,
    });

    return {
      session: this.toCallSessionDto(session),
      serverUrl: this.livekitService.serverUrl,
      token,
    };
  }

  async endCall(
    actorUserId: string,
    callId: string,
    traceId?: string,
  ): Promise<CallSession> {
    const session = await this.callRepo.findOne({ where: { id: callId } });
    if (!session) {
      throw new BffException('CALL_NOT_FOUND', 'Call session not found', 404);
    }

    await this.assertMembership(actorUserId, session.roomId);

    if (session.status !== CommCallStatus.ENDED) {
      await this.dataSource.transaction(async (manager) => {
        session.status = CommCallStatus.ENDED;
        session.endedAt = new Date();
        await manager.save(CommCallSession, session);

        await this.eventBus.enqueue(manager, {
          type: DomainCommunicationEvents.CALL_ENDED,
          domain: 'communications',
          aggregateId: session.id,
          actorId: actorUserId,
          traceId,
          payload: {
            callId: session.id,
            roomId: session.roomId,
            endedBy: actorUserId,
          },
        });
      });
    }

    return this.toCallSessionDto(session);
  }

  // ==========================================================================
  // LIVEKIT DATA ROOMS (BINARY PROTOBUF DATA CHANNELS)
  // ==========================================================================

  async createDataRoom(
    actorUserId: string,
    input: CreateDataRoomInput,
    traceId?: string,
  ): Promise<DataRoomSession> {
    const livekitRoomName = `data_${randomUUID().replace(/-/g, '')}`;
    const maxParticipants = input.maxParticipants ?? 16;
    const idleTtlSeconds = input.idleTtlSeconds ?? 900;

    await this.livekitService.createDataRoomOnSfu({
      roomName: livekitRoomName,
      maxParticipants,
      emptyTimeoutSeconds: idleTtlSeconds,
    });

    const savedRoom = await this.dataSource.transaction(async (manager) => {
      const room = manager.create(CommRoom, {
        roomJid: null,
        livekitRoomName,
        kind: CommRoomKind.DATA,
        title: input.title ?? null,
        ownerAppId: input.ownerAppId ?? null,
        dataMode: input.mode ?? 'p2p',
        visibility: input.visibility ?? 'private',
        maxParticipants,
        status: 'active',
        lastActivityAt: new Date(),
      });
      const persisted = await manager.save(CommRoom, room);

      await manager.save(
        CommRoomMember,
        manager.create(CommRoomMember, {
          roomId: persisted.id,
          userId: actorUserId,
          role: CommMemberRole.OWNER,
        }),
      );

      await this.eventBus.enqueue(manager, {
        type: 'communications.dataroom.created',
        domain: 'communications',
        aggregateId: persisted.id,
        actorId: actorUserId,
        traceId,
        payload: {
          roomId: persisted.id,
          livekitRoomName,
          ownerAppId: persisted.ownerAppId,
          mode: persisted.dataMode,
          visibility: persisted.visibility,
        },
      });

      return persisted;
    });

    const user = await this.userRepo.findOne({ where: { id: actorUserId } });
    const role: DataRoomRole = 'host';
    const token = await this.livekitService.mintDataRoomToken({
      roomName: livekitRoomName,
      participantIdentity: actorUserId,
      participantName: user?.displayName || actorUserId.slice(0, 8),
      canPublishData: true,
    });

    const [hydrated] = await this.hydrateRooms([savedRoom]);
    return {
      room: hydrated,
      serverUrl: this.livekitService.serverUrl,
      token,
      participantIdentity: actorUserId,
      role,
    };
  }

  async listDataRooms(
    actorUserId: string,
    q?: DataRoomQuery,
  ): Promise<Paged<Room>> {
    const limit = Math.min(q?.limit ?? 20, 100);
    const memberships = await this.memberRepo.find({
      where: { userId: actorUserId },
    });
    const memberRoomIds = memberships.map((m) => m.roomId);

    const qb = this.roomRepo
      .createQueryBuilder('r')
      .where('r.kind = :kind', { kind: CommRoomKind.DATA })
      .andWhere('r.status = :status', { status: 'active' })
      .orderBy('r.lastActivityAt', 'DESC')
      .limit(limit + 1);

    if (memberRoomIds.length > 0) {
      qb.andWhere('(r.visibility = :pub OR r.id IN (:...memberRoomIds))', {
        pub: 'public',
        memberRoomIds,
      });
    } else {
      qb.andWhere('r.visibility = :pub', { pub: 'public' });
    }

    if (q?.ownerAppId) {
      qb.andWhere('r.ownerAppId = :ownerAppId', { ownerAppId: q.ownerAppId });
    }
    if (q?.mode) {
      qb.andWhere('r.dataMode = :mode', { mode: q.mode });
    }
    if (q?.cursor) {
      qb.andWhere('r.lastActivityAt < :cursorDate', {
        cursorDate: new Date(q.cursor),
      });
    }

    const rows = await qb.getMany();
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const items = await this.hydrateRooms(pageRows);

    return {
      items,
      nextCursor: hasMore
        ? pageRows[pageRows.length - 1].lastActivityAt.toISOString()
        : null,
      hasMore,
    };
  }

  async joinDataRoom(
    actorUserId: string,
    roomId: string,
  ): Promise<DataRoomSession> {
    const room = await this.roomRepo.findOne({
      where: { id: roomId, kind: CommRoomKind.DATA },
    });
    if (!room || room.status !== 'active' || !room.livekitRoomName) {
      throw new BffException(
        'DATA_ROOM_NOT_ACTIVE',
        'Data room not found or has already closed',
        404,
      );
    }

    const existingMembers = await this.memberRepo.find({ where: { roomId } });
    let member = existingMembers.find((m) => m.userId === actorUserId);

    if (!member) {
      if (existingMembers.length >= room.maxParticipants) {
        throw new BffException(
          'DATA_ROOM_FULL',
          'Data room has reached its maximum participant capacity',
          409,
        );
      }

      member = await this.memberRepo.save(
        this.memberRepo.create({
          roomId,
          userId: actorUserId,
          role: CommMemberRole.MEMBER,
        }),
      );
    }

    room.lastActivityAt = new Date();
    await this.roomRepo.save(room);

    const role: DataRoomRole =
      member.role === CommMemberRole.OWNER
        ? 'host'
        : member.role === CommMemberRole.SPECTATOR
          ? 'spectator'
          : 'player';

    const user = await this.userRepo.findOne({ where: { id: actorUserId } });
    const token = await this.livekitService.mintDataRoomToken({
      roomName: room.livekitRoomName,
      participantIdentity: actorUserId,
      participantName: user?.displayName || actorUserId.slice(0, 8),
      canPublishData: role !== 'spectator',
    });

    const [hydrated] = await this.hydrateRooms([room]);
    return {
      room: hydrated,
      serverUrl: this.livekitService.serverUrl,
      token,
      participantIdentity: actorUserId,
      role,
    };
  }

  async closeDataRoom(
    actorUserId: string,
    roomId: string,
    traceId?: string,
  ): Promise<void> {
    const room = await this.roomRepo.findOne({
      where: { id: roomId, kind: CommRoomKind.DATA },
    });
    if (!room) {
      throw new BffException('DATA_ROOM_NOT_FOUND', 'Data room not found', 404);
    }

    const member = await this.assertMembership(actorUserId, roomId);
    if (
      member.role !== CommMemberRole.OWNER &&
      member.role !== CommMemberRole.ADMIN
    ) {
      throw new BffException(
        'FORBIDDEN',
        'Only the Data Room host can close this room',
        403,
      );
    }

    if (room.livekitRoomName) {
      await this.livekitService.deleteRoomOnSfu(room.livekitRoomName);
    }

    if (room.status !== 'closed') {
      await this.dataSource.transaction(async (manager) => {
        room.status = 'closed';
        await manager.save(CommRoom, room);

        await this.eventBus.enqueue(manager, {
          type: 'communications.dataroom.closed',
          domain: 'communications',
          aggregateId: room.id,
          actorId: actorUserId,
          traceId,
          payload: {
            roomId: room.id,
            ownerAppId: room.ownerAppId,
            closedBy: actorUserId,
          },
        });
      });
    }
  }

  // ==========================================================================
  // STICKER PACKS & USER TRAY
  // ==========================================================================

  async listStickerCatalog(): Promise<StickerPackSummary[]> {
    const packs = await this.stickerPackRepo.find({
      where: { isPublished: true },
      relations: { stickers: true },
      order: { createdAt: 'DESC' },
    });
    return packs.map((p) => this.mapStickerPack(p));
  }

  async getUserStickerTray(userId: string): Promise<StickerPackSummary[]> {
    const owned = await this.userStickerPackRepo.find({
      where: { userId },
      relations: {
        pack: {
          stickers: true,
        },
      },
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
    });

    return owned.map((entry) => this.mapStickerPack(entry.pack));
  }

  async claimStickerPack(userId: string, packId: string): Promise<void> {
    const pack = await this.stickerPackRepo.findOne({ where: { id: packId } });
    if (!pack || !pack.isPublished) {
      throw new BffException('STICKER_PACK_NOT_FOUND', 'Sticker pack not found', 404);
    }

    const existing = await this.userStickerPackRepo.findOne({
      where: { userId, packId },
    });
    if (existing) return;

    if (!pack.isFree && pack.priceCents > 0) {
      throw new BffException(
        'STICKER_PACK_PAYMENT_REQUIRED',
        'Paid sticker pack requires ledger settlement first',
        402,
      );
    }

    const count = await this.userStickerPackRepo.count({ where: { userId } });
    await this.userStickerPackRepo.save(
      this.userStickerPackRepo.create({ userId, packId, sortOrder: count }),
    );
  }

  async reorderUserStickerPacks(
    userId: string,
    orderedPackIds: string[],
  ): Promise<void> {
    const rows = await this.userStickerPackRepo.find({
      where: { userId, packId: In(orderedPackIds) },
    });

    const orderMap = new Map(orderedPackIds.map((id, idx) => [id, idx]));
    for (const row of rows) {
      const next = orderMap.get(row.packId);
      if (next !== undefined) row.sortOrder = next;
    }

    await this.userStickerPackRepo.save(rows);
  }

  async suggestStickersByEmoji(
    userId: string,
    emoji: string,
  ): Promise<StickerItem[]> {
    const owned = await this.userStickerPackRepo.find({
      where: { userId },
      select: { packId: true },
    });
    const packIds = owned.map((o) => o.packId);
    if (packIds.length === 0) return [];

    const matches = await this.stickerRepo
      .createQueryBuilder('s')
      .where('s.pack_id IN (:...packIds)', { packIds })
      .andWhere(':emoji = ANY(s.emoji_tags)', { emoji })
      .limit(12)
      .getMany();

    return matches.map((s) => ({
      id: s.id,
      packId: s.packId,
      assetId: s.assetId,
      assetUrl: s.assetUrl,
      altText: s.altText,
      emojiTags: s.emojiTags,
      sortOrder: s.sortOrder,
    }));
  }

  async createStickerPack(
    input: CreateStickerPackInput,
  ): Promise<StickerPackSummary> {
    const asset = await this.storageService.getAssetMetadata(
      input.thumbnailAssetId,
    );

    const pack = await this.stickerPackRepo.save(
      this.stickerPackRepo.create({
        title: input.title,
        author: input.author,
        thumbnailAssetId: asset.id,
        thumbnailUrl: asset.url,
        isAnimated: input.isAnimated ?? false,
        isFree: input.isFree ?? true,
        priceCents: input.priceCents ?? 0,
      }),
    );

    pack.stickers = [];
    return this.mapStickerPack(pack);
  }

  async createStickerWithUpload(
    input: CreateStickerUploadInput,
  ): Promise<StickerUploadResponse> {
    const pack = await this.stickerPackRepo.findOne({
      where: { id: input.packId },
    });
    if (!pack) {
      throw new BffException('STICKER_PACK_NOT_FOUND', 'Sticker pack not found', 404);
    }

    // Delegate S3 presigned URL + AssetMetadata creation to StorageService
    const presigned = await this.storageService.generatePresignedUploadUrl({
      category: AssetCategory.COMM,
      subPath: `stickers/${pack.id}`,
      filename: input.filename,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
    });

    const sticker = await this.stickerRepo.save(
      this.stickerRepo.create({
        packId: pack.id,
        assetId: presigned.assetId,
        assetUrl: presigned.accessUrl,
        altText: input.altText,
        emojiTags: input.emojiTags ?? [],
        sortOrder: input.sortOrder ?? 0,
      }),
    );

    return {
      sticker: {
        id: sticker.id,
        packId: sticker.packId,
        assetId: sticker.assetId,
        assetUrl: sticker.assetUrl,
        altText: sticker.altText,
        emojiTags: sticker.emojiTags,
        sortOrder: sticker.sortOrder,
      },
      uploadUrl: presigned.uploadUrl,
      expiresAt: presigned.expiresAt,
    };
  }

  private mapStickerPack(pack: CommStickerPack): StickerPackSummary {
    const sorted = [...(pack.stickers ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );

    return {
      id: pack.id,
      title: pack.title,
      author: pack.author,
      thumbnailUrl: pack.thumbnailUrl,
      isAnimated: pack.isAnimated,
      isFree: pack.isFree,
      priceCents: pack.priceCents,
      stickers: sorted.map((s) => ({
        id: s.id,
        packId: s.packId,
        assetId: s.assetId,
        assetUrl: s.assetUrl,
        altText: s.altText,
        emojiTags: s.emojiTags,
        sortOrder: s.sortOrder,
      })),
    };
  }


  // ==========================================================================
  // PRIVATE HELPERS
  // ==========================================================================

  private async getIdentityOrThrow(userId: string): Promise<CommIdentity> {
    const identity = await this.identityRepo.findOne({ where: { userId } });
    if (!identity) {
      throw new BffException(
        'COMM_IDENTITY_NOT_READY',
        'Messaging profile is still provisioning or unavailable',
        404,
      );
    }
    return identity;
  }

  private async assertMembership(
    userId: string,
    roomId: string,
  ): Promise<CommRoomMember> {
    const member = await this.memberRepo.findOne({
      where: { roomId, userId },
    });
    if (!member) {
      throw new BffException(
        'ROOM_ACCESS_DENIED',
        'You are not a member of this chat room',
        403,
      );
    }
    return member;
  }

  private async assertNotBlockedInGraph(
    userA: string,
    userB: string,
  ): Promise<void> {
    try {
      const res = await this.graphService.readQuery<{ blocked: boolean }>(
        `
        MATCH (a:User {id: $userA})-[:BLOCKED]-(b:User {id: $userB})
        RETURN true AS blocked
        LIMIT 1
        `,
        { userA, userB },
      );
      if (res && res.length > 0) {
        throw new BffException(
          'USER_BLOCKED',
          'Direct messaging is unavailable between these accounts',
          403,
        );
      }
    } catch (err) {
      if (err instanceof BffException) throw err;
      // Non-blocking if FalkorDB is temporarily unreachable
    }
  }

  private async hydrateRooms(rooms: CommRoom[]): Promise<Room[]> {
    if (rooms.length === 0) return [];
    const roomIds = rooms.map((r) => r.id);

    const allMembers = await this.memberRepo.find({
      where: { roomId: In(roomIds) },
    });
    const userIds = [...new Set(allMembers.map((m) => m.userId))];

    const [identities, users] = await Promise.all([
      userIds.length > 0
        ? this.identityRepo.find({ where: { userId: In(userIds) } })
        : Promise.resolve([]),
      userIds.length > 0
        ? this.userRepo.find({ where: { id: In(userIds) } })
        : Promise.resolve([]),
    ]);

    const identByUser = new Map(identities.map((i) => [i.userId, i]));
    const userById = new Map(users.map((u) => [u.id, u]));

    return rooms.map((r) => {
      const roomMembers = allMembers
        .filter((m) => m.roomId === r.id)
        .map((m) => {
          const ident = identByUser.get(m.userId);
          const u = userById.get(m.userId);
          return {
            userId: m.userId,
            jid: ident?.jid ?? `${m.userId}@${this.ejabberdClient.xmppDomain}`,
            displayName: u?.displayName || ident?.xmppUsername || 'Member',
            avatarUrl: u?.avatarUrl ?? null,
            role: m.role,
            joinedAt: m.createdAt.toISOString(),
          };
        });

      return {
        id: r.id,
        roomJid: r.roomJid ?? r.livekitRoomName ?? '',
        kind: r.kind,
        title: r.title ?? null,
        linkedOrderId: r.linkedOrderId ?? null,
        members: roomMembers,
        lastActivityAt: r.lastActivityAt.toISOString(),
        createdAt: r.createdAt.toISOString(),
      };
    });
  }

  private toCallSessionDto(session: CommCallSession): CallSession {
    return {
      id: session.id,
      roomId: session.roomId,
      livekitRoomName: session.livekitRoomName,
      kind: session.kind,
      status: session.status,
      initiatedBy: session.initiatedBy,
      startedAt: session.createdAt.toISOString(),
      endedAt: session.endedAt ? session.endedAt.toISOString() : null,
    };
  }
}