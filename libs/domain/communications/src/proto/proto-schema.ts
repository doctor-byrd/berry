import {
  create,
  fromBinary,
  toBinary,
  createFileRegistry,
  type DescMessage,
  type MessageInitShape,
  type MessageShape,
} from '@bufbuild/protobuf';
import {
  FileDescriptorSetSchema,
  FileDescriptorProtoSchema,
  DescriptorProtoSchema,
  FieldDescriptorProtoSchema,
  FieldDescriptorProto_Label,
  FieldDescriptorProto_Type,
} from '@bufbuild/protobuf/wkt';

const f = (
  name: string,
  number: number,
  type: FieldDescriptorProto_Type,
  label = FieldDescriptorProto_Label.OPTIONAL,
) => create(FieldDescriptorProtoSchema, { name, number, type, label });

const commFile = create(FileDescriptorProtoSchema, {
  name: 'comm.proto',
  package: 'app.comm.v1',
  syntax: 'proto3',
  messageType: [
    create(DescriptorProtoSchema, {
      name: 'DataPacket',
      field: [
        f('topic', 1, FieldDescriptorProto_Type.STRING),
        f('schema_id', 2, FieldDescriptorProto_Type.STRING),
        f('sender_id', 3, FieldDescriptorProto_Type.STRING),
        f('is_authoritative', 4, FieldDescriptorProto_Type.BOOL),
        f('sequence', 5, FieldDescriptorProto_Type.UINT64),
        f('payload', 6, FieldDescriptorProto_Type.BYTES),
      ],
    }),
  ],
});

const miniappFile = create(FileDescriptorProtoSchema, {
  name: 'miniapp.proto',
  package: 'app.miniapp.v1',
  syntax: 'proto3',
  messageType: [
    create(DescriptorProtoSchema, {
      name: 'HookRequest',
      field: [
        f('app_id', 1, FieldDescriptorProto_Type.STRING),
        f('handler', 2, FieldDescriptorProto_Type.STRING),
        f('trigger_type', 3, FieldDescriptorProto_Type.STRING),
        f('subject', 4, FieldDescriptorProto_Type.STRING),
        f('user_id', 5, FieldDescriptorProto_Type.STRING),
        f('granted_scopes', 6, FieldDescriptorProto_Type.STRING, FieldDescriptorProto_Label.REPEATED),
        f('causation_depth', 7, FieldDescriptorProto_Type.UINT32),
        f('payload', 8, FieldDescriptorProto_Type.BYTES),
      ],
    }),
    create(DescriptorProtoSchema, {
      name: 'HookResponse',
      field: [
        f('status_code', 1, FieldDescriptorProto_Type.INT32),
        f('outbound_packets', 2, FieldDescriptorProto_Type.BYTES, FieldDescriptorProto_Label.REPEATED),
        f('error_message', 3, FieldDescriptorProto_Type.STRING),
      ],
    }),
    create(DescriptorProtoSchema, {
      name: 'HostCallRequest',
      field: [
        f('action', 1, FieldDescriptorProto_Type.STRING),
        f('payload', 2, FieldDescriptorProto_Type.BYTES),
      ],
    }),
    create(DescriptorProtoSchema, {
      name: 'HostCallResponse',
      field: [
        f('status_code', 1, FieldDescriptorProto_Type.INT32),
        f('payload', 2, FieldDescriptorProto_Type.BYTES),
        f('error_message', 3, FieldDescriptorProto_Type.STRING),
      ],
    }),
  ],
});

const fileDescriptorSet = create(FileDescriptorSetSchema, {
  file: [commFile, miniappFile],
});

const registry = createFileRegistry(fileDescriptorSet);

export const DataPacketSchema = registry.getMessage('app.comm.v1.DataPacket') as DescMessage;
export const HookRequestSchema = registry.getMessage('app.miniapp.v1.HookRequest') as DescMessage;
export const HookResponseSchema = registry.getMessage('app.miniapp.v1.HookResponse') as DescMessage;
export const HostCallRequestSchema = registry.getMessage('app.miniapp.v1.HostCallRequest') as DescMessage;
export const HostCallResponseSchema = registry.getMessage('app.miniapp.v1.HostCallResponse') as DescMessage;

export interface DataPacketInit {
  topic: string;
  schemaId?: string;
  senderId: string;
  isAuthoritative?: boolean;
  sequence: bigint;
  payload: Uint8Array;
}

export type DataPacketMessage = MessageShape<typeof DataPacketSchema> & DataPacketInit;

export function encodeDataPacket(input: DataPacketInit): Uint8Array {
  const msg = create(DataPacketSchema, input as unknown as MessageInitShape<typeof DataPacketSchema>);
  return toBinary(DataPacketSchema, msg);
}

export function decodeDataPacket(bytes: Uint8Array): DataPacketMessage {
  return fromBinary(DataPacketSchema, bytes) as unknown as DataPacketMessage;
}
