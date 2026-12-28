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
  WorldFastTick: 6,
  SnapshotDelta: 7,
  BetaSnapshotDelta: 8,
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

function isUint32(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 0xffffffff
}

function isInt32(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
}

const UNSAFE_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function safeJsonParse(raw: string): unknown {
  return JSON.parse(raw, (key, value) => (UNSAFE_JSON_KEYS.has(key) ? undefined : value))
}

function isSimpleMoveCommand(
  eventName: string | undefined,
  d: unknown,
): d is {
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
    isUint32(d.version) &&
    isUint32(d.id) &&
    typeof d.actorId === 'string' &&
    isUint32(d.mapEpoch) &&
    Array.isArray(d.target) &&
    d.target.length === 2 &&
    isInt32(d.target[0]) &&
    isInt32(d.target[1])
  )
}

function isSimpleChatCommand(
  eventName: string | undefined,
  d: unknown,
): d is {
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
    isUint32(d.version) &&
    isUint32(d.id) &&
    typeof d.actorId === 'string' &&
    isUint32(d.mapEpoch) &&
    typeof d.channel === 'string' &&
    typeof d.text === 'string'
  )
}

function isSimpleMoveAck(
  kind: 'e' | 'a',
  d: unknown,
): d is {
  ok: true
  version: number
  id: number
  actorId: string
  status: string
  path: readonly (readonly [number, number])[]
  revision: number
} {
  if (kind !== 'a' || !isPlainRecord(d)) return false
  if (d.ok !== true || !Array.isArray(d.path) || d.path.length > 4096) return false
  const keys = Object.keys(d)
  if (keys.length !== 7) return false
  if (
    !isUint32(d.version) ||
    !isUint32(d.id) ||
    typeof d.actorId !== 'string' ||
    typeof d.status !== 'string' ||
    !isUint32(d.revision)
  ) {
    return false
  }
  for (let i = 0; i < d.path.length; i++) {
    const pt = d.path[i]
    if (!Array.isArray(pt) || pt.length !== 2 || !isInt32(pt[0]) || !isInt32(pt[1])) return false
  }
  return true
}

function isChatBroadcast(
  eventName: string | undefined,
  d: unknown,
): d is {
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
  if (Object.keys(d).length !== 2 || !isUint32(d.version) || !isPlainRecord(d.message)) return false
  const m = d.message
  if (Object.keys(m).length !== 7) return false
  return (
    typeof m.id === 'string' &&
    typeof m.senderId === 'string' &&
    typeof m.senderName === 'string' &&
    typeof m.channel === 'string' &&
    typeof m.text === 'string' &&
    typeof m.sentAtMs === 'number' &&
    Number.isFinite(m.sentAtMs) &&
    isUint32(m.revision)
  )
}

function isSimplePositionEvent(
  eventName: string | undefined,
  d: unknown,
): d is {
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
    isUint32(d.version) &&
    typeof d.actorId === 'string' &&
    isInt32(d.x) &&
    isInt32(d.y) &&
    isUint32(d.revision) &&
    typeof d.mapId === 'string'
  )
}

interface FastTickWireActor {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly progressQ8: number
  readonly facing: number
  readonly flags: number
  readonly hp: number
  readonly maxHp: number
  readonly fatigue: number
  readonly maxFatigue: number
}

interface WorldFastTickWirePayload {
  readonly version: number
  readonly mapId: string
  readonly mapEpoch: number
  readonly revision: number
  readonly serverTimeMs: number
  readonly entries: readonly FastTickWireActor[]
}

const MAX_FAST_TICK_ENTRIES = 256
const MAX_FAST_TICK_STRING_BYTES = 65_536

function isWorldFastTickEvent(eventName: string | undefined, d: unknown): d is WorldFastTickWirePayload {
  if (eventName !== 'authority:fast-tick' || !isPlainRecord(d)) return false
  if (
    !isUint32(d.version) ||
    typeof d.mapId !== 'string' ||
    !isUint32(d.mapEpoch) ||
    !isUint32(d.revision) ||
    typeof d.serverTimeMs !== 'number' ||
    !Number.isFinite(d.serverTimeMs) ||
    !Array.isArray(d.entries) ||
    d.entries.length > MAX_FAST_TICK_ENTRIES
  ) {
    return false
  }
  for (let i = 0; i < d.entries.length; i++) {
    const e = d.entries[i]
    if (
      !isPlainRecord(e) ||
      typeof e.id !== 'string' ||
      !isInt32(e.x) ||
      !isInt32(e.y) ||
      typeof e.progressQ8 !== 'number' ||
      typeof e.facing !== 'number' ||
      typeof e.flags !== 'number' ||
      typeof e.hp !== 'number' ||
      typeof e.maxHp !== 'number' ||
      typeof e.fatigue !== 'number' ||
      typeof e.maxFatigue !== 'number'
    ) {
      return false
    }
  }
  return true
}

function isSnapshotWireFrame(eventName: string | undefined, d: unknown): boolean {
  return (
    eventName === 'authority:snapshot' &&
    isPlainRecord(d) &&
    typeof d.version === 'number' &&
    (d.kind === 'delta' || d.kind === 'baseline')
  )
}

function isBetaSnapshotWireFrame(eventName: string | undefined, d: unknown): boolean {
  return (
    eventName === 'authority:beta-snapshot' &&
    isPlainRecord(d) &&
    typeof d.version === 'number' &&
    (d.kind === 'delta' || d.kind === 'baseline')
  )
}

const FAST_TICK_STRUCT_BYTES = 20

function clampInt16(n: number): number {
  const v = Math.trunc(n) || 0
  return v < -32768 ? -32768 : v > 32767 ? 32767 : v
}

function encodeWorldFastTickPayload(tick: WorldFastTickWirePayload): Uint8Array {
  const count = tick.entries.length
  const arena = new FlatBufferArena(128 + tick.mapId.length + count * 36)
  arena.writeHeader(FB_NET_IDENTIFIER)
  // slots: 0=version(u32), 1=map_id(uoff), 2=map_epoch(u32), 3=revision(u32), 4=server_time_ms(f64), 5=actor_ids(uoff), 6=entries(uoff)
  const tbl = arena.writeTable([4, 4, 4, 4, 8, 4, 4])
  tbl.view.setUint32(tbl.fieldOffsets[0]!, tick.version >>> 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[2]!, tick.mapEpoch >>> 0, true)
  tbl.view.setUint32(tbl.fieldOffsets[3]!, tick.revision >>> 0, true)
  tbl.view.setFloat64(tbl.fieldOffsets[4]!, tick.serverTimeMs, true)
  const mapStr = arena.writeString(tick.mapId)
  const idsVec = arena.writeStringVector(tick.entries.map(e => e.id))
  const entriesVec = arena.writeStructVector(count, FAST_TICK_STRUCT_BYTES, (view, off, i) => {
    const e = tick.entries[i]!
    view.setInt32(off, e.x | 0, true)
    view.setInt32(off + 4, e.y | 0, true)
    view.setUint16(off + 8, Math.max(0, Math.min(65535, Math.trunc(e.progressQ8) || 0)), true)
    view.setUint8(off + 10, (e.facing & 0xff) >>> 0)
    view.setUint8(off + 11, (e.flags & 0xff) >>> 0)
    view.setInt16(off + 12, clampInt16(e.hp), true)
    view.setInt16(off + 14, clampInt16(e.maxHp), true)
    view.setInt16(off + 16, clampInt16(e.fatigue), true)
    view.setInt16(off + 18, clampInt16(e.maxFatigue), true)
  })
  arena.patchUOffset(tbl.fieldOffsets[1]!, mapStr)
  arena.patchUOffset(tbl.fieldOffsets[5]!, idsVec)
  arena.patchUOffset(tbl.fieldOffsets[6]!, entriesVec)
  arena.patchRootTable(tbl.tablePos)
  return arena.finish()
}

function decodeWorldFastTickPayload(bytes: Uint8Array): WorldFastTickWirePayload {
  const r = new FlatBufferReader(bytes)
  const root = r.rootTableOffset()
  const idsOff = r.fieldOffset(root, 5)
  const entriesOff = r.fieldOffset(root, 6)
  const ids: string[] = []
  let totalStrBytes = 0
  if (idsOff !== 0) {
    const n = r.vectorLength(idsOff)
    if (n > MAX_FAST_TICK_ENTRIES) throw new RangeError('WorldFastTick actor_ids count exceeds limit')
    const start = r.vectorDataStart(idsOff)
    if (start + n * 4 > bytes.byteLength) throw new RangeError('WorldFastTick actor_ids vector out of bounds')
    for (let i = 0; i < n; i++) {
      const s = r.readStringAt(start + i * 4)
      totalStrBytes += s.length
      if (totalStrBytes > MAX_FAST_TICK_STRING_BYTES) {
        throw new RangeError('WorldFastTick decoded string bytes exceed cap')
      }
      ids.push(s)
    }
  }
  const entries: FastTickWireActor[] = []
  if (entriesOff !== 0) {
    const vecLen = r.vectorLength(entriesOff)
    if (vecLen > MAX_FAST_TICK_ENTRIES) throw new RangeError('WorldFastTick entries count exceeds limit')
    const n = Math.min(ids.length, vecLen)
    const start = r.vectorDataStart(entriesOff)
    if (start + n * FAST_TICK_STRUCT_BYTES > bytes.byteLength) {
      throw new RangeError('WorldFastTick entries struct vector out of bounds')
    }
    for (let i = 0; i < n; i++) {
      const off = start + i * FAST_TICK_STRUCT_BYTES
      entries.push({
        id: ids[i]!,
        x: r.view.getInt32(off, true),
        y: r.view.getInt32(off + 4, true),
        progressQ8: r.view.getUint16(off + 8, true),
        facing: r.view.getUint8(off + 10),
        flags: r.view.getUint8(off + 11),
        hp: r.view.getInt16(off + 12, true),
        maxHp: r.view.getInt16(off + 14, true),
        fatigue: r.view.getInt16(off + 16, true),
        maxFatigue: r.view.getInt16(off + 18, true),
      })
    }
  }
  return {
    version: r.readUint32Field(root, 0),
    mapId: r.readStringField(root, 1),
    mapEpoch: r.readUint32Field(root, 2),
    revision: r.readUint32Field(root, 3),
    serverTimeMs: r.readFloat64Field(root, 4),
    entries,
  }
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
    if (count > 4096) throw new RangeError('MoveAck path count exceeds limit')
    const start = r.vectorDataStart(pathOff)
    if (start + count * 8 > bytes.byteLength) throw new RangeError('MoveAck path vector out of bounds')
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
  } else if (input.k === 'e' && isWorldFastTickEvent(input.n, input.d)) {
    codec = PayloadCodec.WorldFastTick
    payloadBytes = encodeWorldFastTickPayload(input.d)
  } else if (input.k === 'e' && isSnapshotWireFrame(input.n, input.d)) {
    codec = PayloadCodec.SnapshotDelta
    payloadBytes = textEncoder.encode(JSON.stringify(input.d))
  } else if (input.k === 'e' && isBetaSnapshotWireFrame(input.n, input.d)) {
    codec = PayloadCodec.BetaSnapshotDelta
    payloadBytes = textEncoder.encode(JSON.stringify(input.d))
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
  try {
    const r = new FlatBufferReader(raw)
    if (r.fileIdentifier() !== FB_NET_IDENTIFIER) return null
    const root = r.rootTableOffset()
    const kindNum = r.readUint8Field(root, 0, EnvelopeKind.Event)
    if (kindNum !== EnvelopeKind.Event && kindNum !== EnvelopeKind.Ack) return null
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
        case PayloadCodec.WorldFastTick:
          d = decodeWorldFastTickPayload(payloadBytes)
          break
        case PayloadCodec.SnapshotDelta:
        case PayloadCodec.BetaSnapshotDelta:
        case PayloadCodec.JsonFallback:
          d = safeJsonParse(textDecoder.decode(payloadBytes))
          break
        default:
          return null
      }
    }

    return {
      k: kindNum === EnvelopeKind.Ack ? 'a' : 'e',
      ...(eventName ? { n: eventName } : {}),
      ...(rpcId > 0 ? { i: rpcId } : {}),
      ...(d !== undefined ? { d } : {}),
      codec,
    }
  } catch {
    return null
  }
}
