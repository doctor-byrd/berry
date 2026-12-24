import { z } from 'zod';
import { createPagedSchema, PageOptsSchema } from '@project/sdk-core';

// ============================================================================
// ENUMS & VALUE SCHEMAS
// ============================================================================

export const RoomKindSchema = z.enum(['dm', 'group', 'order', 'support', 'data']);
export type RoomKind = z.infer<typeof RoomKindSchema>;

export const RoomMemberRoleSchema = z.enum(['owner', 'admin', 'member', 'spectator']);
export type RoomMemberRole = z.infer<typeof RoomMemberRoleSchema>;

export const CallKindSchema = z.enum(['audio', 'video']);
export type CallKind = z.infer<typeof CallKindSchema>;

export const CallStatusSchema = z.enum(['ringing', 'active', 'ended']);
export type CallStatus = z.infer<typeof CallStatusSchema>;

// ============================================================================
// XMPP CONNECTION CREDENTIALS (FOR @xmpp/client ON MOBILE)
// ============================================================================

export const CommCredentialsSchema = z.object({
  userId: z.string().uuid(),
  /** Full XMPP bare JID, e.g. "u_9a8b7c@chat.superapp.local" */
  jid: z.string(),
  /** App-scoped XMPP password (never the user's OIDC password) */
  password: z.string(),
  /** WebSocket endpoint for @xmpp/client, e.g. "wss://chat.superapp.local/ws" */
  websocketUrl: z.string(),
  /** Multi-User Chat (MUC) conference domain, e.g. "conference.chat.superapp.local" */
  conferenceDomain: z.string(),
});
export type CommCredentials = z.infer<typeof CommCredentialsSchema>;

// ============================================================================
// ROOMS & MEMBERSHIPS
// ============================================================================

export const RoomMemberSchema = z.object({
  userId: z.string().uuid(),
  jid: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  role: RoomMemberRoleSchema,
  joinedAt: z.string(),
});
export type RoomMember = z.infer<typeof RoomMemberSchema>;

export const RoomSchema = z.object({
  id: z.string().uuid(),
  /** XMPP MUC room JID, e.g. "room_1234@conference.chat.superapp.local" */
  roomJid: z.string(),
  kind: RoomKindSchema,
  title: z.string().nullable(),
  /** Optional linked Commerce order ID for order/support threads */
  linkedOrderId: z.string().uuid().nullable(),
  members: z.array(RoomMemberSchema),
  lastActivityAt: z.string(),
  createdAt: z.string(),
});
export type Room = z.infer<typeof RoomSchema>;

export const PagedRoomsSchema = createPagedSchema(RoomSchema);

export const CreateDmInputSchema = z.object({
  peerUserId: z.string().uuid(),
});
export type CreateDmInput = z.infer<typeof CreateDmInputSchema>;

export const CreateGroupRoomInputSchema = z.object({
  title: z.string().min(1).max(120),
  memberUserIds: z.array(z.string().uuid()).min(1).max(100),
});
export type CreateGroupRoomInput = z.infer<typeof CreateGroupRoomInputSchema>;

export const AddRoomMembersInputSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1).max(50),
});
export type AddRoomMembersInput = z.infer<typeof AddRoomMembersInputSchema>;

// ============================================================================
// STRUCTURED SYSTEM / RECEIPT STANZA PAYLOADS
// ============================================================================

export const ReceiptCardTypeSchema = z.enum([
  'payment_receipt',
  'order_placed',
  'order_shipped',
  'dispute_opened',
  'miniapp_card',
]);
export type ReceiptCardType = z.infer<typeof ReceiptCardTypeSchema>;

export const ReceiptCardPayloadSchema = z.object({
  cardType: ReceiptCardTypeSchema,
  referenceId: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  amountMinor: z.string().nullable(),
  currency: z.string().nullable(),
  deepLink: z.string(),
  timestamp: z.string(),
});
export type ReceiptCardPayload = z.infer<typeof ReceiptCardPayloadSchema>;

// ============================================================================
// STICKERS & USER STICKER TRAY
// ============================================================================

export const StickerItemSchema = z.object({
  id: z.string().uuid(),
  packId: z.string().uuid(),
  assetId: z.string().uuid(),
  assetUrl: z.string(),
  altText: z.string().max(120),
  emojiTags: z.array(z.string()),
  sortOrder: z.number().int().nonnegative(),
});
export type StickerItem = z.infer<typeof StickerItemSchema>;

export const StickerPackSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(100),
  author: z.string().min(1).max(100),
  thumbnailUrl: z.string(),
  isAnimated: z.boolean(),
  isFree: z.boolean(),
  priceCents: z.number().int().nonnegative(),
  stickers: z.array(StickerItemSchema),
});
export type StickerPackSummary = z.infer<typeof StickerPackSummarySchema>;

export const CreateStickerPackInputSchema = z.object({
  title: z.string().min(1).max(100),
  author: z.string().min(1).max(100),
  thumbnailAssetId: z.string().uuid(),
  isAnimated: z.boolean().default(false),
  isFree: z.boolean().default(true),
  priceCents: z.number().int().nonnegative().default(0),
});
export type CreateStickerPackInput = z.infer<typeof CreateStickerPackInputSchema>;

export const CreateStickerUploadInputSchema = z.object({
  packId: z.string().uuid(),
  filename: z.string().min(1).max(255),
  mimeType: z.enum(['image/webp', 'image/png', 'application/json']),
  fileSize: z.number().int().positive(),
  altText: z.string().max(120).default(''),
  emojiTags: z.array(z.string()).default([]),
  sortOrder: z.number().int().nonnegative().default(0),
});
export type CreateStickerUploadInput = z.infer<
  typeof CreateStickerUploadInputSchema
>;

export const StickerUploadResponseSchema = z.object({
  sticker: StickerItemSchema,
  uploadUrl: z.string(),
  expiresAt: z.string(),
});
export type StickerUploadResponse = z.infer<typeof StickerUploadResponseSchema>;

export const ReorderStickerPacksInputSchema = z.object({
  orderedPackIds: z.array(z.string().uuid()).min(1).max(100),
});
export type ReorderStickerPacksInput = z.infer<
  typeof ReorderStickerPacksInputSchema
>;

// ============================================================================
// STRUCTURED STICKER XMPP STANZA PAYLOAD
// ============================================================================

export const StickerStanzaPayloadSchema = z.object({
  packId: z.string().uuid(),
  stickerId: z.string().uuid(),
  assetUrl: z.string(),
  isAnimated: z.boolean(),
  altText: z.string(),
});
export type StickerStanzaPayload = z.infer<typeof StickerStanzaPayloadSchema>;

// ============================================================================
// LIVEKIT AUDIO / VIDEO CALLS
// ============================================================================

export const StartCallInputSchema = z.object({
  roomId: z.string().uuid(),
  kind: CallKindSchema.default('audio'),
});
export type StartCallInput = z.infer<typeof StartCallInputSchema>;

export const CallSessionSchema = z.object({
  id: z.string().uuid(),
  roomId: z.string().uuid(),
  livekitRoomName: z.string(),
  kind: CallKindSchema,
  status: CallStatusSchema,
  initiatedBy: z.string().uuid(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
});
export type CallSession = z.infer<typeof CallSessionSchema>;

export const CallTokenResponseSchema = z.object({
  session: CallSessionSchema,
  /** LiveKit server WebSocket URL */
  serverUrl: z.string(),
  /** Short-lived participant JWT for @livekit/react-native */
  token: z.string(),
});
export type CallTokenResponse = z.infer<typeof CallTokenResponseSchema>;

// ============================================================================
// LIVEKIT DATA ROOMS & PROTOBUF STREAMING
// ============================================================================

export const DataRoomModeSchema = z.enum(['p2p', 'authoritative']);
export type DataRoomMode = z.infer<typeof DataRoomModeSchema>;

export const DataRoomVisibilitySchema = z.enum(['public', 'private']);
export type DataRoomVisibility = z.infer<typeof DataRoomVisibilitySchema>;

export const DataRoomRoleSchema = z.enum(['host', 'player', 'spectator', 'system']);
export type DataRoomRole = z.infer<typeof DataRoomRoleSchema>;

export const CreateDataRoomInputSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  mode: DataRoomModeSchema.default('p2p'),
  visibility: DataRoomVisibilitySchema.default('private'),
  ownerAppId: z.string().uuid().optional(),
  maxParticipants: z.number().int().min(2).max(100).default(16),
  idleTtlSeconds: z.number().int().min(30).max(86400).default(900),
});
export type CreateDataRoomInput = z.infer<typeof CreateDataRoomInputSchema>;

export const DataRoomQuerySchema = PageOptsSchema.extend({
  ownerAppId: z.string().uuid().optional(),
  mode: DataRoomModeSchema.optional(),
});
export type DataRoomQuery = z.infer<typeof DataRoomQuerySchema>;

export const DataRoomSessionSchema = z.object({
  room: RoomSchema,
  /** LiveKit server WebSocket URL */
  serverUrl: z.string(),
  /** Short-lived data-scoped JWT (canPublish=false, canSubscribe=true, canPublishData=role !== 'spectator') */
  token: z.string(),
  participantIdentity: z.string(),
  role: DataRoomRoleSchema,
});
export type DataRoomSession = z.infer<typeof DataRoomSessionSchema>;

export const DataPacketEnvelopeSchema = z.object({
  topic: z.string().min(1),
  schemaId: z.string().optional(),
  senderId: z.string().min(1),
  isAuthoritative: z.boolean().default(false),
  sequence: z.string().regex(/^\d+$/),
  payloadBase64: z.string(),
});
export type DataPacketEnvelope = z.infer<typeof DataPacketEnvelopeSchema>;
