// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Spec-compliant FlatBuffers wire codec for OpenArcanum UDP Authority packets
 * (`authority_packets.fbs`, file_identifier `"OANP"`).
 *
 * Encodes hot multiplayer packets (MoveCommand, MoveAck with packed Vec2i path,
 * ChatCommand, ChatBroadcast, PositionEvent) directly into zero-copy FlatBuffers
 * binary buffers, while wrapping complex/rare payloads cleanly in JsonFallback
 * inside the same versioned NetworkEnvelope schema.
 */
import { FlatBufferArena, FlatBufferReader } from '../cache/RuntimeFlatBufferCache'

export const FB_NET_IDENTIFIER = 'OANP' as const

export const EnvelopeKind = {
  Event: 0,
  Ack: 1,
} as const
export type EnvelopeKind = (typeof EnvelopeKind)[keyof typeof EnvelopeKind]

export const PayloadCodec = {
  MoveCommand: 1,
  ChatCommand: 2,
  MoveAck: 3,
  ChatBroadcast: 4,
  PositionEvent: 5,
  JsonFallback: 255,
} as const
export type PayloadCodec = (typeof PayloadCodec)[keyof typeof PayloadCodec]

export interface DecodedWireEnvelope {
  readonly k: 'e' | 'a'
  readonly n?: string
  readonly i?: number
  readonly d?: unknown
  readonly codec: PayloadCodec
}

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isSimpleMoveCommand(eventName: string | undefined, d: unknown): d is {
  version: number
  id: number
  actorId: string
  mapEpoch: number
  type: 'move'
  target: readonly [number, number]
} {
  if (eventName !== 'authority:command' || !isPlainRecord(d)) return false
  if (d.type !== 'move') return false
  const keys = Object.keys(d)
  if (keys.length !== 6) return false
  return (
    typeof d.version === 'number' &&
    typeof d.id === 'number' &&
    typeof d.actorId === 'string' &&
    typeof d.mapEpoch === 'number' &&
    Array.isArray(d.target) &&
    d.target.length === 2 &&
    Number.isInteger(d.target[0]) &&
    Number.isInteger(d.target[1])
  )
}

function isSimpleChatCommand(eventName: string | undefined, d: unknown): d is {
  version: number
  id: number
  actorId: string
  mapEpoch: number
  type: 'chat'
  channel: string
  text: string
} {
  if (eventName !== 'authority:command' || !isPlainRecord(d)) return false
  if (d.type !== 'chat') return false
  const keys = Object.keys(d)
  if (keys.length !== 7) return false
  return (
    typeof d.version === 'number' &&
    typeof d.id === 'number' &&
    typeof d.actorId === 'string' &&
    typeof d.mapEpoch === 'number' &&
    typeof d.channel === 'string' &&
    typeof d.text === 'string'
  )
}

function isSimpleMoveAck(kind: 'e' | 'a', d: unknown): d is {
  ok: true
  version: number
  id: number
  actorId: string
  status: string
  path: readonly (readonly [number, number])[]
  revision: number
} {
  if (kind !== 'a' || !isPlainRecord(d)) return false
  if (d.ok !== true || !Array.isArray(d.path)) return false
  const keys = Object.keys(d)
  if (keys.length !== 7) return false
  if (
    typeof d.version !== 'number' ||
    typeof d.id !== 'number' ||
    typeof d.actorId !== 'string' ||
    typeof d.status !== 'string' ||
    typeof d.revision !== 'number'
  ) {
    return false
  }
  for (let i = 0; i < d.path.length; i++) {
    const pt = d.path[i]
    if (!Array.isArray(pt) || pt.length !== 2 || !Number.isInteger(pt[0]) || !Number.isInteger(pt[1])) return false
  }
  return true
}

function isChatBroadcast(eventName: string | undefined, d: unknown): d is {
  version: number
  message: {
    id: string
    senderId: string
    senderName: string
    channel: string
    text: string
    sentAtMs: number
    revision: number
  }
} {
  if (eventName !== 'authority:chat' || !isPlainRecord(d)) return false
  if (Object.keys(d).length !== 2 || typeof d.version !== 'number' || !isPlainRecord(d.message)) return false
  const m = d.message
  if (Object.keys(m).length !== 7) return false
  return (
    typeof m.id === 'string' &&
    typeof m.senderId === 'string' &&
    typeof m.senderName === 'string' &&
    typeof m.channel === 'string' &&
    typeof m.text === 'string' &&
    typeof m.sentAtMs === 'number' &&
    typeof m.revision === 'number'
  )
}

function isSimplePositionEvent(eventName: string | undefined, d: unknown): d is {
  version: number
  actorId: string
  x: number
  y: number
  revision: number
  mapId: string
} {
  if (eventName !== 'authority:position' || !isPlainRecord(d)) return false
  if (Object.keys(d).length !== 6) return false
  return (
    typeof d.version === 'number' &&
    typeof d.actorId === 'string' &&
    Number.isInteger(d.x) &&
    Number.isInteger(d.y) &&
    typeof d.revision === 'number' &&
    typeof d.mapId === 'string'
  )
}

function encodeMoveCommandPayload(cmd: {
  version: number
  id: number
  actorId: string
  mapEpoch: number
  target: readonly [number, number]
}): Uint8Array {
  const arena = new FlatBufferArena(96)
  arena.writeHeader(FB_NET_IDENTIFIER)
  // slots: 0=version(u32), 1=id(u32), 2=actor_id(uoff), 3=map_epoch(u32), 4=target_x(i32), 5=target_y(i32)
  const tbl = arena.writeTable([4, 4, 4, 4, 4, 4])
  tbl.view.setUint32(tbl.fieldOffsets[0]!, cmd.version >>> 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[1]!, cmd.id >>> 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[3]!, cmd.mapEpoch >>> 0, true)
  tbl.view.setInt32(tbl.fieldOffsets[4]!, cmd.target[0] | 0, true)
  tbl.view.setInt32(tbl.fieldOffsets[5]!, cmd.target[1] | 0, true)
  const actorStr = arena.writeString(cmd.actorId)
  arena.patchUOffset(tbl.fieldOffsets[2]!, actorStr)
  arena.patchRootTable(tbl.tablePos)
  return arena.finish()
}

function decodeMoveCommandPayload(bytes: Uint8Array): Record<string, unknown> {
  const r = new FlatBufferReader(bytes)
  const root = r.rootTableOffset()
  return {
    version: r.readUint32Field(root, 0),
    id: r.readUint32Field(root, 1),
    actorId: r.readStringField(root, 2),
    mapEpoch: r.readUint32Field(root, 3),
    type: 'move',
    target: [r.readInt32Field(root, 4), r.readInt32Field(root, 5)],
  }
}

function encodeChatCommandPayload(cmd: {
  version: number
  id: number
  actorId: string
  mapEpoch: number
  channel: string
  text: string
}): Uint8Array {
  const arena = new FlatBufferArena(128 + cmd.text.length)
  arena.writeHeader(FB_NET_IDENTIFIER)
  // slots: 0=version(u32), 1=id(u32), 2=actor_id(uoff), 3=map_epoch(u32), 4=channel(uoff), 5=text(uoff)
  const tbl = arena.writeTable([4, 4, 4, 4, 4, 4])
  tbl.view.setUint32(tbl.fieldOffsets[0]!, cmd.version >>> 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[1]!, cmd.id >>> 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[3]!, cmd.mapEpoch >>> 0, true)
  const actorStr = arena.writeString(cmd.actorId)
  const chanStr = arena.writeString(cmd.channel)
  const textStr = arena.writeString(cmd.text)
  arena.patchUOffset(tbl.fieldOffsets[2]!, actorStr)
  arena.patchUOffset(tbl.fieldOffsets[4]!, chanStr)
  arena.patchUOffset(tbl.fieldOffsets[5]!, textStr)
  arena.patchRootTable(tbl.tablePos)
  return arena.finish()
}

function decodeChatCommandPayload(bytes: Uint8Array): Record<string, unknown> {
  const r = new FlatBufferReader(bytes)
  const root = r.rootTableOffset()
  return {
    version: r.readUint32Field(root, 0),
    id: r.readUint32Field(root, 1),
    actorId: r.readStringField(root, 2),
    mapEpoch: r.readUint32Field(root, 3),
    type: 'chat',
    channel: r.readStringField(root, 4),
    text: r.readStringField(root, 5),
  }
}

function encodeMoveAckPayload(ack: {
  ok: true
  version: number
  id: number
  actorId: string
  status: string
  revision: number
  path: readonly (readonly [number, number])[]
}): Uint8Array {
  const arena = new FlatBufferArena(128 + ack.path.length * 8)
  arena.writeHeader(FB_NET_IDENTIFIER)
  // slots: 0=ok(u8), 1=version(u32), 2=id(u32), 3=actor_id(uoff), 4=status(uoff), 5=revision(u32), 6=path(uoff)
  const tbl = arena.writeTable([1, 4, 4, 4, 4, 4, 4])
  tbl.view.setUint8(tbl.fieldOffsets[0]!, 1)
  tbl.view.setUint32(tbl.fieldOffsets[1]!, ack.version >>> 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[2]!, ack.id >>> 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[5]!, ack.revision >>> 0, true)
  const actorStr = arena.writeString(ack.actorId)
  const statusStr = arena.writeString(ack.status)
  const pathVec = arena.writeStructVector(ack.path.length, 8, (view, byteOffset, i) => {
    const pt = ack.path[i]!
    view.setInt32(byteOffset, pt[0] | 0, true)
    view.setInt32(byteOffset + 4, pt[1] | 0, true)
  })
  arena.patchUOffset(tbl.fieldOffsets[3]!, actorStr)
  arena.patchUOffset(tbl.fieldOffsets[4]!, statusStr)
  arena.patchUOffset(tbl.fieldOffsets[6]!, pathVec)
  arena.patchRootTable(tbl.tablePos)
  return arena.finish()
}

function decodeMoveAckPayload(bytes: Uint8Array): Record<string, unknown> {
  const r = new FlatBufferReader(bytes)
  const root = r.rootTableOffset()
  const pathOff = r.fieldOffset(root, 6)
  const path: [number, number][] = []
  if (pathOff !== 0) {
    const count = r.vectorLength(pathOff)
    const start = r.vectorDataStart(pathOff)
    for (let i = 0; i < count; i++) {
      const off = start + i * 8
      path.push([r.view.getInt32(off, true), r.view.getInt32(off + 4, true)])
    }
  }
  return {
    ok: r.readUint8Field(root, 0) === 1,
    version: r.readUint32Field(root, 1),
    id: r.readUint32Field(root, 2),
    actorId: r.readStringField(root, 3),
    status: r.readStringField(root, 4),
    revision: r.readUint32Field(root, 5),
    path,
  }
}

function encodeChatBroadcastPayload(msg: {
  version: number
  message: {
    id: string
    senderId: string
    senderName: string
    channel: string
    text: string
    sentAtMs: number
    revision: number
  }
}): Uint8Array {
  const m = msg.message
  const arena = new FlatBufferArena(192 + m.text.length)
  arena.writeHeader(FB_NET_IDENTIFIER)
  // slots: 0=version(u32), 1=msg_id, 2=sender_id, 3=sender_name, 4=channel, 5=text, 6=sent_at_ms(f64), 7=revision(u32)
  const tbl = arena.writeTable([4, 4, 4, 4, 4, 4, 8, 4])
  tbl.view.setUint32(tbl.fieldOffsets[0]!, msg.version >>> 0, true)
  tbl.view.setFloat64(tbl.fieldOffsets[6]!, m.sentAtMs, true)
  tbl.view.setUint32(tbl.fieldOffsets[7]!, m.revision >>> 0, true)
  const idStr = arena.writeString(m.id)
  const senderIdStr = arena.writeString(m.senderId)
  const senderNameStr = arena.writeString(m.senderName)
  const chanStr = arena.writeString(m.channel)
  const textStr = arena.writeString(m.text)
  arena.patchUOffset(tbl.fieldOffsets[1]!, idStr)
  arena.patchUOffset(tbl.fieldOffsets[2]!, senderIdStr)
  arena.patchUOffset(tbl.fieldOffsets[3]!, senderNameStr)
  arena.patchUOffset(tbl.fieldOffsets[4]!, chanStr)
  arena.patchUOffset(tbl.fieldOffsets[5]!, textStr)
  arena.patchRootTable(tbl.tablePos)
  return arena.finish()
}

function decodeChatBroadcastPayload(bytes: Uint8Array): Record<string, unknown> {
  const r = new FlatBufferReader(bytes)
  const root = r.rootTableOffset()
  return {
    version: r.readUint32Field(root, 0),
    message: {
      id: r.readStringField(root, 1),
      senderId: r.readStringField(root, 2),
      senderName: r.readStringField(root, 3),
      channel: r.readStringField(root, 4),
      text: r.readStringField(root, 5),
      sentAtMs: r.readFloat64Field(root, 6),
      revision: r.readUint32Field(root, 7),
    },
  }
}

function encodePositionEventPayload(pos: {
  version: number
  actorId: string
  x: number
  y: number
  revision: number
  mapId: string
}): Uint8Array {
  const arena = new FlatBufferArena(96 + pos.mapId.length)
  arena.writeHeader(FB_NET_IDENTIFIER)
  // slots: 0=version(u32), 1=actor_id, 2=x(i32), 3=y(i32), 4=revision(u32), 5=map_id
  const tbl = arena.writeTable([4, 4, 4, 4, 4, 4])
  tbl.view.setUint32(tbl.fieldOffsets[0]!, pos.version >>> 0, true)
  tbl.view.setInt32(tbl.fieldOffsets[2]!, pos.x | 0, true)
  tbl.view.setInt32(tbl.fieldOffsets[3]!, pos.y | 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[4]!, pos.revision >>> 0, true)
  const actorStr = arena.writeString(pos.actorId)
  const mapStr = arena.writeString(pos.mapId)
  arena.patchUOffset(tbl.fieldOffsets[1]!, actorStr)
  arena.patchUOffset(tbl.fieldOffsets[5]!, mapStr)
  arena.patchRootTable(tbl.tablePos)
  return arena.finish()
}

function decodePositionEventPayload(bytes: Uint8Array): Record<string, unknown> {
  const r = new FlatBufferReader(bytes)
  const root = r.rootTableOffset()
  return {
    version: r.readUint32Field(root, 0),
    actorId: r.readStringField(root, 1),
    x: r.readInt32Field(root, 2),
    y: r.readInt32Field(root, 3),
    revision: r.readUint32Field(root, 4),
    mapId: r.readStringField(root, 5),
  }
}

/**
 * Encodes a UDP authority envelope into a FlatBuffers `"OANP"` binary buffer.
 * Hot multiplayer payloads use compact binary FlatBuffers tables/structs;
 * arbitrary/complex payloads fall back to UTF-8 JSON bytes inside `payload_bytes`.
 */
export function encodeFlatBufferEnvelope(input: {
  readonly k: 'e' | 'a'
  readonly n?: string
  readonly i?: number
  readonly d?: unknown
}): { readonly buffer: Buffer; readonly codec: PayloadCodec } {
  let codec: PayloadCodec = PayloadCodec.JsonFallback
  let payloadBytes: Uint8Array

  if (input.k === 'e' && isSimpleMoveCommand(input.n, input.d)) {
    codec = PayloadCodec.MoveCommand
    payloadBytes = encodeMoveCommandPayload(input.d)
  } else if (input.k === 'e' && isSimpleChatCommand(input.n, input.d)) {
    codec = PayloadCodec.ChatCommand
    payloadBytes = encodeChatCommandPayload(input.d)
  } else if (input.k === 'a' && isSimpleMoveAck(input.k, input.d)) {
    codec = PayloadCodec.MoveAck
    payloadBytes = encodeMoveAckPayload(input.d)
  } else if (input.k === 'e' && isChatBroadcast(input.n, input.d)) {
    codec = PayloadCodec.ChatBroadcast
    payloadBytes = encodeChatBroadcastPayload(input.d)
  } else if (input.k === 'e' && isSimplePositionEvent(input.n, input.d)) {
    codec = PayloadCodec.PositionEvent
    payloadBytes = encodePositionEventPayload(input.d)
  } else {
    codec = PayloadCodec.JsonFallback
    payloadBytes = input.d === undefined ? new Uint8Array(0) : textEncoder.encode(JSON.stringify(input.d))
  }

  const arena = new FlatBufferArena(96 + payloadBytes.byteLength)
  arena.writeHeader(FB_NET_IDENTIFIER)
  // slots: 0=kind(u8), 1=rpc_id(u32), 2=event_name(uoff), 3=payload_codec(u8), 4=payload_bytes(uoff)
  const tbl = arena.writeTable([1, 4, input.n ? 4 : 0, 1, 4])
  tbl.view.setUint8(tbl.fieldOffsets[0]!, input.k === 'a' ? EnvelopeKind.Ack : EnvelopeKind.Event)
  tbl.view.setUint32(tbl.fieldOffsets[1]!, (input.i ?? 0) >>> 0, true)
  tbl.view.setUint8(tbl.fieldOffsets[3]!, codec)
  if (input.n) {
    const eventStr = arena.writeString(input.n)
    arena.patchUOffset(tbl.fieldOffsets[2]!, eventStr)
  }
  const payloadVec = arena.writeBytesVector(payloadBytes)
  arena.patchUOffset(tbl.fieldOffsets[4]!, payloadVec)
  arena.patchRootTable(tbl.tablePos)

  const finished = arena.finish()
  return {
    buffer: Buffer.from(finished.buffer, finished.byteOffset, finished.byteLength),
    codec,
  }
}

/** Decodes a FlatBuffers `"OANP"` binary envelope back into the authority wire envelope. */
export function decodeFlatBufferEnvelope(raw: Uint8Array): DecodedWireEnvelope | null {
  if (raw.byteLength < 12) return null
  const r = new FlatBufferReader(raw)
  if (r.fileIdentifier() !== FB_NET_IDENTIFIER) return null
  const root = r.rootTableOffset()
  const kindNum = r.readUint8Field(root, 0, EnvelopeKind.Event)
  const rpcId = r.readUint32Field(root, 1, 0)
  const eventName = r.readStringField(root, 2, '')
  const codec = r.readUint8Field(root, 3, PayloadCodec.JsonFallback) as PayloadCodec
  const payloadBytes = r.readByteVectorField(root, 4)

  let d: unknown
  if (payloadBytes && payloadBytes.byteLength > 0) {
    switch (codec) {
      case PayloadCodec.MoveCommand:
        d = decodeMoveCommandPayload(payloadBytes)
        break
      case PayloadCodec.ChatCommand:
        d = decodeChatCommandPayload(payloadBytes)
        break
      case PayloadCodec.MoveAck:
        d = decodeMoveAckPayload(payloadBytes)
        break
      case PayloadCodec.ChatBroadcast:
        d = decodeChatBroadcastPayload(payloadBytes)
        break
      case PayloadCodec.PositionEvent:
        d = decodePositionEventPayload(payloadBytes)
        break
      default:
        d = JSON.parse(textDecoder.decode(payloadBytes))
        break
    }
  }

  return {
    k: kindNum === EnvelopeKind.Ack ? 'a' : 'e',
    ...(eventName ? { n: eventName } : {}),
    ...(rpcId > 0 ? { i: rpcId } : {}),
    ...(d !== undefined ? { d } : {}),
    codec,
  }
}
