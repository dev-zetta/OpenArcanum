// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Dual-channel UDP (`node:dgram`) transport for OpenArcanum Authority Server & Client.
 *
 * Designed to scale beyond 4 players (up to 16+ players) without TCP head-of-line
 * blocking or WebSocket/HTTP framing overhead:
 *  - Reliable ordered channel: 32-bit sequence + cumulative ACK + 32-bit SACK bitmask,
 *    automatic MTU fragmentation/reassembly (1150B chunks), RTT-adaptive retransmission.
 *  - Unreliable latest-wins channel: zero-HOL-blocking datagrams for high-frequency
 *    position/audio/eyecandy updates; stale out-of-order packets are dropped immediately.
 *  - LAN server discovery (`LAN_DISCOVER` / `LAN_INFO`) and heartbeat (`PING` / `PONG`).
 *  - Exposes a Socket.IO-compatible event + RPC `emitWithAck` surface so `AuthorityServer`
 *    and `AuthorityClient` work seamlessly over native UDP.
 */
import crypto from 'node:crypto'
import dgram from 'node:dgram'
import { EventEmitter } from 'node:events'
import { performance } from 'node:perf_hooks'
import zlib from 'node:zlib'
import { decodeFlatBufferEnvelope, encodeFlatBufferEnvelope, PayloadCodec, safeJsonParse } from './UdpFlatBuffersCodec'
import { BetaSnapshotDeltaDecoder, freezeBaselineStaticCatalogs, SnapshotDeltaDecoder } from './SnapshotDeltaCodec'
import { authorityNetworkTracker } from '../profiler/runtime'
import {
  NetworkImpairment,
  parseNetworkImpairmentFromEnv,
  resolveNetworkImpairmentConfig,
  type NetworkImpairmentConfig,
  type NetworkImpairmentPresetName,
  type NetworkImpairmentStats,
} from './NetworkImpairment'

function toBuffer(bytes: Uint8Array): Buffer {
  return Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}

function buildInitialImpairment(
  explicit: NetworkImpairmentConfig | NetworkImpairmentPresetName | null | undefined,
  simulateDropRate: number | undefined,
  side: 'client' | 'server',
): NetworkImpairment {
  if (explicit !== undefined) {
    return new NetworkImpairment(resolveNetworkImpairmentConfig(explicit))
  }
  if (simulateDropRate && simulateDropRate > 0) {
    return new NetworkImpairment({
      enabled: true,
      uplink: { latencyMs: 0, jitterMs: 0, lossRate: simulateDropRate },
      downlink: { latencyMs: 0, jitterMs: 0, lossRate: 0 },
    })
  }
  const env = typeof process !== 'undefined' && process?.env ? process.env : {}
  return new NetworkImpairment(parseNetworkImpairmentFromEnv(env, side))
}

export const UDP_MAGIC = 0x4f41 // 'OA'
export const UDP_HEADER_BYTES = 24
export const UDP_MAX_FRAGMENT_PAYLOAD = 1150
export const UDP_COMPRESS_THRESHOLD = 1150
export const MAX_UDP_DECOMPRESSED_BYTES = 4 * 1024 * 1024
export const MAX_UDP_FRAGMENTS = 4096
export const MAX_UDP_RECV_RELIABLE_QUEUE = 1024
export const MAX_UDP_UNRELIABLE_ASSEMBLIES = 64
const MAX_RETRANSMITS_PER_TICK = 32
const FLAG_COMPRESSED = 0x01
export const FLAG_FLATBUFFERS = 0x02
const UDP_SOCKET_BUFFER_BYTES = 4 * 1024 * 1024

function unrefTimer(timer: unknown): void {
  if (timer && typeof (timer as { unref?: () => void }).unref === 'function') {
    ;(timer as { unref: () => void }).unref()
  }
}

function maybeCompressEnvelope(raw: Buffer, baseFlags = 0): { data: Buffer; flags: number } {
  if (raw.length < UDP_COMPRESS_THRESHOLD) return { data: raw, flags: baseFlags }
  const compressed = zlib.deflateRawSync(raw, { level: 1 })
  if (compressed.length + 16 < raw.length) {
    return { data: compressed, flags: baseFlags | FLAG_COMPRESSED }
  }
  return { data: raw, flags: baseFlags }
}

function encodeWireEnvelope(env: WireEnvelope): { data: Buffer; flags: number; codec: PayloadCodec } {
  const { buffer, codec } = encodeFlatBufferEnvelope(env)
  const compressed = maybeCompressEnvelope(buffer, FLAG_FLATBUFFERS)
  return { ...compressed, codec }
}

function decodeWireEnvelope(raw: Buffer, flags: number): WireEnvelope | null {
  const decoded = maybeDecompressEnvelope(raw, flags)
  if ((flags & FLAG_FLATBUFFERS) !== 0) {
    return decodeFlatBufferEnvelope(decoded)
  }
  const parsed = safeJsonParse(decoded.toString('utf8'))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  return parsed as WireEnvelope
}

function maybeDecompressEnvelope(raw: Buffer, flags: number): Buffer {
  if ((flags & FLAG_COMPRESSED) === 0) {
    if (raw.length > MAX_UDP_DECOMPRESSED_BYTES) {
      throw new Error('UDP uncompressed payload exceeds MAX_UDP_DECOMPRESSED_BYTES')
    }
    return raw
  }
  return zlib.inflateRawSync(raw, { maxOutputLength: MAX_UDP_DECOMPRESSED_BYTES })
}
export const UDP_DEFAULT_HEARTBEAT_MS = 2000
export const UDP_DEFAULT_TIMEOUT_MS = 15000
export const UDP_RETRANSMIT_TICK_MS = 20

const PacketType = {
  ConnectReq: 1,
  ConnectAck: 2,
  Disconnect: 3,
  Reliable: 4,
  Unreliable: 5,
  Ack: 6,
  Ping: 7,
  Pong: 8,
  LanDiscover: 9,
  LanInfo: 10,
} as const
type PacketType = (typeof PacketType)[keyof typeof PacketType]

interface PacketHeader {
  readonly type: PacketType
  readonly flags: number
  readonly sessionId: number
  readonly seq: number
  readonly ack: number
  readonly ackBits: number
  readonly fragIndex: number
  readonly fragCount: number
  readonly payload: Buffer
}

function encodePacket(
  type: PacketType,
  sessionId: number,
  seq: number,
  ack: number,
  ackBits: number,
  fragIndex: number,
  fragCount: number,
  payload: Buffer,
  flags = 0,
): Buffer {
  const buf = Buffer.allocUnsafe(UDP_HEADER_BYTES + payload.length)
  buf.writeUInt16LE(UDP_MAGIC, 0)
  buf.writeUInt8(type, 2)
  buf.writeUInt8(flags, 3)
  buf.writeUInt32LE(sessionId >>> 0, 4)
  buf.writeUInt32LE(seq >>> 0, 8)
  buf.writeUInt32LE(ack >>> 0, 12)
  buf.writeUInt32LE(ackBits >>> 0, 16)
  buf.writeUInt16LE(fragIndex & 0xffff, 20)
  buf.writeUInt16LE(fragCount & 0xffff, 22)
  if (payload.length > 0) payload.copy(buf, UDP_HEADER_BYTES)
  return buf
}

function decodePacket(raw: Buffer): PacketHeader | null {
  if (raw.length < UDP_HEADER_BYTES) return null
  if (raw.readUInt16LE(0) !== UDP_MAGIC) return null
  return {
    type: raw.readUInt8(2) as PacketType,
    flags: raw.readUInt8(3),
    sessionId: raw.readUInt32LE(4),
    seq: raw.readUInt32LE(8),
    ack: raw.readUInt32LE(12),
    ackBits: raw.readUInt32LE(16),
    fragIndex: raw.readUInt16LE(20),
    fragCount: raw.readUInt16LE(22),
    payload: raw.subarray(UDP_HEADER_BYTES),
  }
}

interface WireEnvelope {
  /** 'e' = event, 'a' = ack reply */
  readonly k: 'e' | 'a'
  /** event name (when k === 'e') */
  readonly n?: string
  /** rpc ack id (optional on 'e', required on 'a') */
  readonly i?: number
  /** payload */
  readonly d?: unknown
}

interface SentReliablePacket {
  readonly seq: number
  readonly packet: Buffer
  sentAtMs: number
  firstSentAtMs: number
  retries: number
}

interface PendingUnreliableAssembly {
  readonly fragCount: number
  readonly createdAtMs: number
  readonly parts: (Buffer | undefined)[]
  received: number
}

export interface UdpTransportStats {
  readonly rttMs: number
  readonly sentPackets: number
  readonly recvPackets: number
  readonly wireBytesSent: number
  readonly wireBytesRecv: number
  readonly retransmits: number
  readonly unreliableDropped: number
  readonly flatbuffersPackets: number
  readonly jsonFallbackPackets: number
}

const DEFAULT_UNRELIABLE_EVENTS = new Set<string>([
  'authority:fast-tick',
  'authority:position',
  'authority:audio',
  'authority:script-eye-candy',
  'authority:spell-eye-candy',
  'authority:overlay-eye-candy',
  'authority:original-floating-speech',
])

/**
 * Shared reliable + unreliable framing state machine used by both server peers
 * (`UdpPeerSocket`) and client sockets (`UdpClientSocket`).
 */
class UdpChannelState {
  nextReliableSeq = 1
  nextUnreliableSeq = 1
  nextExpectedReliableSeq = 1
  highestRecvReliableSeq = 0
  recvAckBits = 0
  lastUnreliableDeliveredSeq = 0
  rttMs = 20
  sentPackets = 0
  recvPackets = 0
  wireBytesSent = 0
  wireBytesRecv = 0
  retransmits = 0
  unreliableDropped = 0
  flatbuffersPackets = 0
  jsonFallbackPackets = 0
  lastRecvAtMs = performance.now()
  lastPingSentAtMs = 0
  ackDirty = false

  readonly sentReliable = new Map<number, SentReliablePacket>()
  readonly recvReliable = new Map<number, { fragIndex: number; fragCount: number; flags: number; payload: Buffer }>()
  readonly reliableAssembly: Buffer[] = []
  reliableAssemblyExpected = 0
  reliableAssemblyFlags = 0
  readonly unreliableAssemblies = new Map<number, PendingUnreliableAssembly & { readonly flags: number }>()

  buildAckState(): { ack: number; ackBits: number } {
    return { ack: this.highestRecvReliableSeq, ackBits: this.recvAckBits }
  }

  recordIncomingReliable(
    seq: number,
    fragIndex: number,
    fragCount: number,
    flags: number,
    payload: Buffer,
  ): { data: Buffer; flags: number }[] {
    if (fragCount < 1 || fragCount > MAX_UDP_FRAGMENTS || fragIndex >= fragCount) {
      return []
    }
    if (seq >= this.nextExpectedReliableSeq + MAX_UDP_RECV_RELIABLE_QUEUE) {
      return []
    }
    this.ackDirty = true
    if (seq > this.highestRecvReliableSeq) {
      const shift = seq - this.highestRecvReliableSeq
      if (shift >= 32) {
        this.recvAckBits = 0
      } else {
        this.recvAckBits = ((this.recvAckBits << shift) | (1 << (shift - 1))) >>> 0
      }
      this.highestRecvReliableSeq = seq
    } else if (seq < this.highestRecvReliableSeq) {
      const diff = this.highestRecvReliableSeq - seq
      if (diff >= 1 && diff <= 32) {
        this.recvAckBits = (this.recvAckBits | (1 << (diff - 1))) >>> 0
      }
    }

    // Duplicate of an already-delivered sequence
    if (seq < this.nextExpectedReliableSeq) return []
    if (!this.recvReliable.has(seq)) {
      this.recvReliable.set(seq, { fragIndex, fragCount, flags, payload: Buffer.from(payload) })
    }

    const completed: { data: Buffer; flags: number }[] = []
    while (this.recvReliable.has(this.nextExpectedReliableSeq)) {
      const entry = this.recvReliable.get(this.nextExpectedReliableSeq)!
      this.recvReliable.delete(this.nextExpectedReliableSeq)
      this.nextExpectedReliableSeq++

      if (entry.fragCount <= 1) {
        this.reliableAssembly.length = 0
        this.reliableAssemblyExpected = 0
        completed.push({ data: entry.payload, flags: entry.flags })
      } else {
        if (entry.fragIndex === 0) {
          this.reliableAssembly.length = 0
          this.reliableAssemblyExpected = entry.fragCount
          this.reliableAssemblyFlags = entry.flags
        }
        if (entry.fragIndex === this.reliableAssembly.length && entry.fragCount === this.reliableAssemblyExpected) {
          this.reliableAssembly.push(entry.payload)
          if (this.reliableAssembly.length === this.reliableAssemblyExpected) {
            completed.push({ data: Buffer.concat(this.reliableAssembly), flags: this.reliableAssemblyFlags })
            this.reliableAssembly.length = 0
            this.reliableAssemblyExpected = 0
          }
        }
      }
    }
    return completed
  }

  recordIncomingUnreliable(
    seq: number,
    fragIndex: number,
    fragCount: number,
    flags: number,
    payload: Buffer,
  ): { data: Buffer; flags: number } | null {
    if (fragCount < 1 || fragCount > MAX_UDP_FRAGMENTS || fragIndex >= fragCount) {
      this.unreliableDropped++
      return null
    }
    if (seq <= this.lastUnreliableDeliveredSeq) {
      this.unreliableDropped++
      return null
    }
    if (fragCount <= 1) {
      this.lastUnreliableDeliveredSeq = seq
      this.pruneUnreliable(seq)
      return { data: payload, flags }
    }
    let assembly = this.unreliableAssemblies.get(seq)
    if (!assembly) {
      if (this.unreliableAssemblies.size >= MAX_UDP_UNRELIABLE_ASSEMBLIES) {
        const oldestKey = this.unreliableAssemblies.keys().next().value
        if (oldestKey !== undefined) {
          this.unreliableAssemblies.delete(oldestKey)
          this.unreliableDropped++
        }
      }
      assembly = {
        fragCount,
        flags,
        createdAtMs: performance.now(),
        parts: new Array<Buffer | undefined>(fragCount),
        received: 0,
      }
      this.unreliableAssemblies.set(seq, assembly)
    } else if (fragCount !== assembly.fragCount || flags !== assembly.flags) {
      this.unreliableDropped++
      return null
    }
    if (fragIndex < assembly.fragCount && !assembly.parts[fragIndex]) {
      assembly.parts[fragIndex] = Buffer.from(payload)
      assembly.received++
    }
    if (assembly.received === assembly.fragCount) {
      this.unreliableAssemblies.delete(seq)
      this.lastUnreliableDeliveredSeq = seq
      this.pruneUnreliable(seq)
      return { data: Buffer.concat(assembly.parts as Buffer[]), flags: assembly.flags }
    }
    return null
  }

  pruneExpiredUnreliable(nowMs = performance.now()): void {
    for (const [id, item] of this.unreliableAssemblies) {
      if (nowMs - item.createdAtMs > 250) {
        this.unreliableAssemblies.delete(id)
        this.unreliableDropped++
      }
    }
  }

  private pruneUnreliable(deliveredSeq: number): void {
    const now = performance.now()
    for (const [id, item] of this.unreliableAssemblies) {
      if (id <= deliveredSeq || now - item.createdAtMs > 250) {
        this.unreliableAssemblies.delete(id)
        this.unreliableDropped++
      }
    }
  }

  processAck(ack: number, ackBits: number, nowMs: number): void {
    if (ack === 0) return
    const acknowledgeSeq = (s: number) => {
      const entry = this.sentReliable.get(s)
      if (!entry) return
      const sample = Math.max(1, nowMs - entry.firstSentAtMs)
      this.rttMs = this.rttMs * 0.8 + sample * 0.2
      this.sentReliable.delete(s)
    }
    acknowledgeSeq(ack)
    for (let bit = 0; bit < 32; bit++) {
      if ((ackBits & (1 << bit)) !== 0) {
        const s = ack - 1 - bit
        if (s > 0) acknowledgeSeq(s)
      }
    }
    // Also retire anything older than ack - 32 if already acknowledged cumulatively
    // (Wait: only retire sequences explicitly covered by ack or ackBits so out-of-order gaps retransmit!)
  }

  getStats(): UdpTransportStats {
    return {
      rttMs: Number(this.rttMs.toFixed(2)),
      sentPackets: this.sentPackets,
      recvPackets: this.recvPackets,
      wireBytesSent: this.wireBytesSent,
      wireBytesRecv: this.wireBytesRecv,
      retransmits: this.retransmits,
      unreliableDropped: this.unreliableDropped,
      flatbuffersPackets: this.flatbuffersPackets,
      jsonFallbackPackets: this.jsonFallbackPackets,
    }
  }
}

export class UdpPeerSocket extends EventEmitter {
  readonly id: string
  readonly transport = 'udp' as const
  readonly sessionId: number
  readonly remoteAddress: string
  readonly remotePort: number
  readonly handshake: { readonly auth: Record<string, unknown> }
  readonly data: Record<string, unknown> = {}
  readonly rooms = new Set<string>()
  connected = true

  join(room: string): void {
    this.rooms.add(room)
  }

  leave(room: string): void {
    this.rooms.delete(room)
  }

  /** @internal */
  readonly _channel = new UdpChannelState()
  private readonly _sendRaw: (buf: Buffer, port: number, address: string) => void
  private readonly _onDisconnect: (peer: UdpPeerSocket, reason: string) => void
  private readonly _unreliableEvents: ReadonlySet<string>
  private _nextRpcId = 1
  private readonly _pendingAcks = new Map<
    number,
    { resolve: (val: unknown) => void; timer: ReturnType<typeof setTimeout> }
  >()

  constructor(options: {
    sessionId: number
    remoteAddress: string
    remotePort: number
    auth: Record<string, unknown>
    sendRaw: (buf: Buffer, port: number, address: string) => void
    onDisconnect: (peer: UdpPeerSocket, reason: string) => void
    unreliableEvents?: ReadonlySet<string>
  }) {
    super()
    this.sessionId = options.sessionId
    this.id = `udp-${options.sessionId.toString(16)}`
    this.remoteAddress = options.remoteAddress
    this.remotePort = options.remotePort
    this.handshake = { auth: options.auth }
    this._sendRaw = options.sendRaw
    this._onDisconnect = options.onDisconnect
    this._unreliableEvents = options.unreliableEvents ?? DEFAULT_UNRELIABLE_EVENTS
  }

  override emit(event: string | symbol, ...args: unknown[]): boolean {
    if (typeof event === 'string' && event.startsWith('authority:')) {
      const payload = args[0]
      if (this._unreliableEvents.has(event)) {
        this.emitUnreliable(event, payload)
      } else {
        this.emitReliable(event, payload)
      }
      return true
    }
    return super.emit(event, ...args)
  }

  /** @internal Deliver an incoming event to local server listeners without re-sending over UDP. */
  _dispatchLocal(event: string, ...args: unknown[]): void {
    super.emit(event, ...args)
  }

  emitReliable(event: string, payload?: unknown, rpcAckId?: number): void {
    if (!this.connected) return
    const env: WireEnvelope =
      rpcAckId !== undefined ? { k: 'e', n: event, i: rpcAckId, d: payload } : { k: 'e', n: event, d: payload }
    this._sendReliableEnvelope(env)
  }

  emitUnreliable(event: string, payload?: unknown): void {
    if (!this.connected) return
    const env: WireEnvelope = { k: 'e', n: event, d: payload }
    this._sendUnreliableEnvelope(env)
  }

  /** @internal */
  _sendRpcReply(rpcId: number, payload: unknown): void {
    if (!this.connected) return
    const env: WireEnvelope = { k: 'a', i: rpcId, d: payload }
    this._sendReliableEnvelope(env)
  }

  /** @internal */
  _sendPreencodedReliable(data: Buffer, flags: number): void {
    if (!this.connected) return
    const fragCount = Math.max(1, Math.ceil(data.length / UDP_MAX_FRAGMENT_PAYLOAD))
    if (fragCount > MAX_UDP_FRAGMENTS) {
      throw new RangeError(`UDP reliable payload exceeds MAX_UDP_FRAGMENTS (${fragCount} > ${MAX_UDP_FRAGMENTS})`)
    }
    const { ack, ackBits } = this._channel.buildAckState()
    this._channel.ackDirty = false
    const now = performance.now()
    for (let f = 0; f < fragCount; f++) {
      const chunk = data.subarray(f * UDP_MAX_FRAGMENT_PAYLOAD, (f + 1) * UDP_MAX_FRAGMENT_PAYLOAD)
      const seq = this._channel.nextReliableSeq++
      const pkt = encodePacket(PacketType.Reliable, this.sessionId, seq, ack, ackBits, f, fragCount, chunk, flags)
      this._channel.sentReliable.set(seq, {
        seq,
        packet: pkt,
        sentAtMs: now,
        firstSentAtMs: now,
        retries: 0,
      })
      this._channel.sentPackets++
      this._channel.wireBytesSent += pkt.length
      this._sendRaw(pkt, this.remotePort, this.remoteAddress)
    }
  }

  /** @internal */
  _sendPreencodedUnreliable(data: Buffer, flags: number): void {
    if (!this.connected) return
    const fragCount = Math.max(1, Math.ceil(data.length / UDP_MAX_FRAGMENT_PAYLOAD))
    if (fragCount > MAX_UDP_FRAGMENTS) {
      this._channel.unreliableDropped++
      return
    }
    const { ack, ackBits } = this._channel.buildAckState()
    const seq = this._channel.nextUnreliableSeq++
    for (let f = 0; f < fragCount; f++) {
      const chunk = data.subarray(f * UDP_MAX_FRAGMENT_PAYLOAD, (f + 1) * UDP_MAX_FRAGMENT_PAYLOAD)
      const pkt = encodePacket(PacketType.Unreliable, this.sessionId, seq, ack, ackBits, f, fragCount, chunk, flags)
      this._channel.sentPackets++
      this._channel.wireBytesSent += pkt.length
      this._sendRaw(pkt, this.remotePort, this.remoteAddress)
    }
  }

  private _sendReliableEnvelope(env: WireEnvelope): void {
    const { data, flags, codec } = encodeWireEnvelope(env)
    const isJson = codec === PayloadCodec.JsonFallback
    if (isJson) this._channel.jsonFallbackPackets++
    else this._channel.flatbuffersPackets++
    const fragCount = Math.max(1, Math.ceil(data.length / UDP_MAX_FRAGMENT_PAYLOAD))
    const frameKind =
      env.d && typeof env.d === 'object' && !Array.isArray(env.d) ? (env.d as { kind?: unknown }).kind : undefined
    authorityNetworkTracker.recordOutgoingPacket(data.length + fragCount * UDP_HEADER_BYTES, {
      fragments: fragCount,
      isJsonFallback: isJson,
      isBinaryCodec: !isJson,
      isBaseline: frameKind === 'baseline',
      isDelta: frameKind === 'delta',
    })
    this._sendPreencodedReliable(data, flags)
  }

  private _sendUnreliableEnvelope(env: WireEnvelope): void {
    const { data, flags, codec } = encodeWireEnvelope(env)
    const isJson = codec === PayloadCodec.JsonFallback
    if (isJson) this._channel.jsonFallbackPackets++
    else this._channel.flatbuffersPackets++
    const fragCount = Math.max(1, Math.ceil(data.length / UDP_MAX_FRAGMENT_PAYLOAD))
    authorityNetworkTracker.recordOutgoingPacket(data.length + fragCount * UDP_HEADER_BYTES, {
      fragments: fragCount,
      isJsonFallback: isJson,
      isBinaryCodec: !isJson,
    })
    this._sendPreencodedUnreliable(data, flags)
  }

  /** @internal */
  _handleEnvelope(raw: Buffer, flags = 0): void {
    let env: WireEnvelope | null
    try {
      env = decodeWireEnvelope(raw, flags)
    } catch {
      return
    }
    if (!env) return
    if (env.k === 'a' && typeof env.i === 'number') {
      const pending = this._pendingAcks.get(env.i)
      if (pending) {
        clearTimeout(pending.timer)
        this._pendingAcks.delete(env.i)
        pending.resolve(env.d)
      }
      return
    }
    if (env.k === 'e' && typeof env.n === 'string' && env.n.startsWith('authority:')) {
      if (typeof env.i === 'number') {
        const rpcId = env.i
        let replied = false
        const ackCb = (reply: unknown) => {
          if (replied) return
          replied = true
          this._sendRpcReply(rpcId, reply)
        }
        this._dispatchLocal(env.n, env.d, ackCb)
      } else {
        this._dispatchLocal(env.n, env.d)
      }
    }
  }

  /** @internal */
  _flushAck(): void {
    if (!this.connected || !this._channel.ackDirty) return
    this._channel.ackDirty = false
    const { ack, ackBits } = this._channel.buildAckState()
    const pkt = encodePacket(PacketType.Ack, this.sessionId, 0, ack, ackBits, 0, 1, Buffer.alloc(0))
    this._channel.sentPackets++
    this._sendRaw(pkt, this.remotePort, this.remoteAddress)
  }

  getStats(): UdpTransportStats {
    return this._channel.getStats()
  }

  disconnect(_close?: boolean): this {
    if (!this.connected) return this
    this.connected = false
    const pkt = encodePacket(
      PacketType.Disconnect,
      this.sessionId,
      0,
      this._channel.highestRecvReliableSeq,
      this._channel.recvAckBits,
      0,
      1,
      Buffer.from('server disconnect', 'utf8'),
    )
    try {
      this._sendRaw(pkt, this.remotePort, this.remoteAddress)
    } catch {
      /* ignore */
    }
    for (const [, pending] of this._pendingAcks) clearTimeout(pending.timer)
    this._pendingAcks.clear()
    this._onDisconnect(this, 'server namespace disconnect')
    this._dispatchLocal('disconnect', 'server namespace disconnect')
    return this
  }

  /** @internal */
  _forceDisconnect(reason: string): void {
    if (!this.connected) return
    this.connected = false
    for (const [, pending] of this._pendingAcks) clearTimeout(pending.timer)
    this._pendingAcks.clear()
    this._onDisconnect(this, reason)
    this._dispatchLocal('disconnect', reason)
  }
}

export type UdpAuthMiddleware = (
  socket: UdpPeerSocket,
  next: (error?: Error & { data?: { code?: string } }) => void,
) => void

export interface UdpServerOptions {
  readonly timeoutMs?: number
  readonly simulateDropRate?: number
  readonly impairment?: NetworkImpairmentConfig | NetworkImpairmentPresetName | null
  readonly lanInfoProvider?: () => Record<string, unknown>
  readonly unreliableEvents?: ReadonlySet<string>
}

export class UdpAuthorityServer extends EventEmitter {
  private socket: dgram.Socket | null = null
  private readonly middlewares: UdpAuthMiddleware[] = []
  private readonly peersBySession = new Map<number, UdpPeerSocket>()
  private readonly peersById = new Map<string, UdpPeerSocket>()
  private readonly peersByEndpoint = new Map<string, UdpPeerSocket>()
  private readonly pendingHandshakes = new Set<string>()
  private lastLanInfoAtMs = 0
  private tickTimer: ReturnType<typeof setInterval> | null = null
  private readonly timeoutMs: number
  private readonly impairment: NetworkImpairment
  private readonly lanInfoProvider?: () => Record<string, unknown>
  private readonly unreliableEvents?: ReadonlySet<string>
  private boundPort = 0
  private boundHost = '127.0.0.1'
  private closed = false

  constructor(options: UdpServerOptions = {}) {
    super()
    this.timeoutMs = options.timeoutMs ?? UDP_DEFAULT_TIMEOUT_MS
    this.impairment = buildInitialImpairment(options.impairment, options.simulateDropRate, 'server')
    this.lanInfoProvider = options.lanInfoProvider
    this.unreliableEvents = options.unreliableEvents
  }

  setNetworkImpairmentPreset(preset: NetworkImpairmentPresetName, seed?: number): void {
    this.impairment.clear()
    this.impairment.setPreset(preset, seed)
    this.impairment.resetStats()
  }

  setNetworkImpairmentConfig(config: NetworkImpairmentConfig): void {
    this.impairment.clear()
    this.impairment.setConfig(config)
    this.impairment.resetStats()
  }

  getNetworkImpairmentConfig(): NetworkImpairmentConfig {
    return this.impairment.getConfig()
  }

  getNetworkImpairmentStats(): NetworkImpairmentStats {
    return this.impairment.getStats()
  }

  use(middleware: UdpAuthMiddleware): this {
    this.middlewares.push(middleware)
    return this
  }

  get peerCount(): number {
    return this.peersBySession.size
  }

  getSocket(id: string): UdpPeerSocket | undefined {
    return this.peersById.get(id)
  }

  getSockets(): IterableIterator<UdpPeerSocket> {
    return this.peersById.values()
  }

  to(room: string): { emit: (event: string, payload?: unknown) => void } {
    return {
      emit: (event: string, payload?: unknown) => {
        const recipients: UdpPeerSocket[] = []
        for (const peer of this.peersById.values()) {
          if (peer.connected && peer.rooms.has(room)) recipients.push(peer)
        }
        if (recipients.length === 0) return
        const env: WireEnvelope = { k: 'e', n: event, d: payload }
        const { data, flags, codec } = encodeWireEnvelope(env)
        const isJson = codec === PayloadCodec.JsonFallback
        const fragCount = Math.max(1, Math.ceil(data.length / UDP_MAX_FRAGMENT_PAYLOAD))
        const unreliable = (this.unreliableEvents ?? DEFAULT_UNRELIABLE_EVENTS).has(event)
        for (const peer of recipients) {
          try {
            if (isJson) peer._channel.jsonFallbackPackets++
            else peer._channel.flatbuffersPackets++
            authorityNetworkTracker.recordOutgoingPacket(data.length + fragCount * UDP_HEADER_BYTES, {
              fragments: fragCount,
              isJsonFallback: isJson,
              isBinaryCodec: !isJson,
            })
            if (unreliable) peer._sendPreencodedUnreliable(data, flags)
            else peer._sendPreencodedReliable(data, flags)
          } catch {
            /* ignore disconnected peer */
          }
        }
      },
    }
  }

  get port(): number {
    return this.boundPort
  }

  async listen(port: number, host = '127.0.0.1'): Promise<{ host: string; port: number; url: string }> {
    if (this.socket) throw new Error('UdpAuthorityServer is already listening')
    const udpType = host.includes(':') ? 'udp6' : 'udp4'
    const sock = dgram.createSocket({
      type: udpType,
      reuseAddr: true,
      recvBufferSize: UDP_SOCKET_BUFFER_BYTES,
      sendBufferSize: UDP_SOCKET_BUFFER_BYTES,
    })
    this.socket = sock

    sock.on('message', (msg, rinfo) => {
      if (
        msg.length >= UDP_HEADER_BYTES &&
        msg.readUInt16LE(0) === UDP_MAGIC &&
        msg.readUInt8(2) === PacketType.LanDiscover
      ) {
        this.handleDatagram(msg, rinfo)
        return
      }
      this.impairment.receive(msg, bytes => {
        if (this.closed) return
        this.handleDatagram(toBuffer(bytes), rinfo)
      })
    })

    await new Promise<void>((resolve, reject) => {
      const onError = (err: Error) => {
        sock.off('listening', onListening)
        reject(err)
      }
      const onListening = () => {
        sock.off('error', onError)
        sock.on('error', () => {
          /* prevent unhandled error crash after bind */
        })
        resolve()
      }
      sock.once('error', onError)
      sock.once('listening', onListening)
      sock.bind(port, host)
    })

    const addr = sock.address()
    this.boundPort = addr.port
    this.boundHost = host
    const connectHost = host === '0.0.0.0' ? '127.0.0.1' : host === '::' ? '[::1]' : host
    const url = `udp://${connectHost}:${this.boundPort}`

    this.tickTimer = setInterval(() => this.maintenanceTick(), UDP_RETRANSMIT_TICK_MS)
    unrefTimer(this.tickTimer)

    return { host: this.boundHost, port: this.boundPort, url }
  }

  private sendRaw(buf: Buffer, port: number, address: string, bypassImpairment = false): void {
    if (this.closed || !this.socket) return
    if (bypassImpairment) {
      try {
        this.socket.send(buf, port, address)
      } catch {
        /* ignore closed socket */
      }
      return
    }
    this.impairment.send(buf, bytes => {
      if (this.closed || !this.socket) return
      try {
        this.socket.send(bytes, port, address)
      } catch {
        /* ignore closed socket */
      }
    })
  }

  private handleDatagram(raw: Buffer, rinfo: dgram.RemoteInfo): void {
    const pkt = decodePacket(raw)
    if (!pkt) return
    const now = performance.now()
    const endpointKey = `${rinfo.address}:${rinfo.port}`

    if (pkt.type === PacketType.LanDiscover) {
      if (now - this.lastLanInfoAtMs < 25) return
      this.lastLanInfoAtMs = now
      const info = {
        protocol: 'openarcanum-udp',
        port: this.boundPort,
        peers: this.peersBySession.size,
        ...(this.lanInfoProvider ? this.lanInfoProvider() : {}),
      }
      const reply = encodePacket(PacketType.LanInfo, 0, pkt.seq, 0, 0, 0, 1, Buffer.from(JSON.stringify(info), 'utf8'))
      this.sendRaw(reply, rinfo.port, rinfo.address, true)
      return
    }

    if (pkt.type === PacketType.ConnectReq) {
      // Idempotent CONNECT_REQ retry from an already-connected or in-flight endpoint
      const existing = this.peersByEndpoint.get(endpointKey)
      if (existing && existing.connected) {
        const ackPayload = Buffer.from(JSON.stringify({ ok: true, sessionId: existing.sessionId }), 'utf8')
        this.sendRaw(
          encodePacket(PacketType.ConnectAck, existing.sessionId, 0, 0, 0, 0, 1, ackPayload),
          rinfo.port,
          rinfo.address,
        )
        return
      }
      if (this.pendingHandshakes.has(endpointKey)) {
        return
      }
      let auth: Record<string, unknown> = {}
      try {
        const parsed = safeJsonParse(pkt.payload.toString('utf8')) as { auth?: Record<string, unknown> } | null
        if (
          parsed &&
          typeof parsed === 'object' &&
          typeof parsed.auth === 'object' &&
          parsed.auth !== null &&
          !Array.isArray(parsed.auth)
        ) {
          auth = parsed.auth
        }
      } catch {
        const rejectPayload = Buffer.from(
          JSON.stringify({ ok: false, code: 'BAD_HANDSHAKE', message: 'Invalid UDP handshake' }),
          'utf8',
        )
        this.sendRaw(encodePacket(PacketType.ConnectAck, 0, 0, 0, 0, 0, 1, rejectPayload), rinfo.port, rinfo.address)
        return
      }

      let sessionId = crypto.randomBytes(4).readUInt32LE(0) || 1
      while (this.peersBySession.has(sessionId)) {
        sessionId = crypto.randomBytes(4).readUInt32LE(0) || 1
      }
      this.pendingHandshakes.add(endpointKey)
      const peer = new UdpPeerSocket({
        sessionId,
        remoteAddress: rinfo.address,
        remotePort: rinfo.port,
        auth,
        sendRaw: (buf, port, address) => this.sendRaw(buf, port, address),
        onDisconnect: p => {
          this.peersBySession.delete(p.sessionId)
          this.peersById.delete(p.id)
          if (this.peersByEndpoint.get(endpointKey) === p) this.peersByEndpoint.delete(endpointKey)
        },
        unreliableEvents: this.unreliableEvents,
      })

      this.runMiddlewares(peer, err => {
        this.pendingHandshakes.delete(endpointKey)
        if (this.closed) return
        if (err) {
          const code = err.data?.code ?? 'UNAUTHORIZED'
          const rejectPayload = Buffer.from(JSON.stringify({ ok: false, code, message: err.message }), 'utf8')
          this.sendRaw(encodePacket(PacketType.ConnectAck, 0, 0, 0, 0, 0, 1, rejectPayload), rinfo.port, rinfo.address)
          return
        }
        this.peersBySession.set(sessionId, peer)
        this.peersById.set(peer.id, peer)
        this.peersByEndpoint.set(endpointKey, peer)
        const ackPayload = Buffer.from(JSON.stringify({ ok: true, sessionId }), 'utf8')
        this.sendRaw(
          encodePacket(PacketType.ConnectAck, sessionId, 0, 0, 0, 0, 1, ackPayload),
          rinfo.port,
          rinfo.address,
        )
        this.emit('connection', peer)
      })
      return
    }

    const peer = this.peersBySession.get(pkt.sessionId)
    if (!peer || !peer.connected) return
    if (peer.remoteAddress !== rinfo.address || peer.remotePort !== rinfo.port) return

    peer._channel.recvPackets++
    peer._channel.wireBytesRecv += raw.length
    authorityNetworkTracker.recordIncomingPacket(raw.length, {
      fragments: 1,
      isBinaryCodec: (pkt.flags & FLAG_FLATBUFFERS) !== 0,
      isJsonFallback: (pkt.flags & FLAG_FLATBUFFERS) === 0,
    })
    peer._channel.lastRecvAtMs = now
    peer._channel.processAck(pkt.ack, pkt.ackBits, now)

    switch (pkt.type) {
      case PacketType.Disconnect:
        peer._forceDisconnect('client disconnect')
        return
      case PacketType.Ping: {
        const { ack, ackBits } = peer._channel.buildAckState()
        const pong = encodePacket(PacketType.Pong, peer.sessionId, pkt.seq, ack, ackBits, 0, 1, Buffer.alloc(0))
        this.sendRaw(pong, peer.remotePort, peer.remoteAddress)
        return
      }
      case PacketType.Pong:
      case PacketType.Ack:
        return
      case PacketType.Reliable: {
        const completed = peer._channel.recordIncomingReliable(
          pkt.seq,
          pkt.fragIndex,
          pkt.fragCount,
          pkt.flags,
          pkt.payload,
        )
        for (const msgBuf of completed) peer._handleEnvelope(msgBuf.data, msgBuf.flags)
        peer._flushAck()
        return
      }
      case PacketType.Unreliable: {
        const completed = peer._channel.recordIncomingUnreliable(
          pkt.seq,
          pkt.fragIndex,
          pkt.fragCount,
          pkt.flags,
          pkt.payload,
        )
        if (completed) peer._handleEnvelope(completed.data, completed.flags)
        return
      }
    }
  }

  private runMiddlewares(peer: UdpPeerSocket, done: (err?: Error & { data?: { code?: string } }) => void): void {
    let idx = 0
    const next = (err?: Error & { data?: { code?: string } }) => {
      if (err) {
        done(err)
        return
      }
      if (idx >= this.middlewares.length) {
        done()
        return
      }
      const mw = this.middlewares[idx++]!
      try {
        mw(peer, next)
      } catch (thrown) {
        done(thrown instanceof Error ? (thrown as Error & { data?: { code?: string } }) : new Error(String(thrown)))
      }
    }
    next()
  }

  private maintenanceTick(): void {
    const now = performance.now()
    for (const peer of [...this.peersBySession.values()]) {
      if (!peer.connected) continue
      if (now - peer._channel.lastRecvAtMs > this.timeoutMs) {
        peer._forceDisconnect('ping timeout')
        continue
      }
      peer._channel.pruneExpiredUnreliable(now)
      const baseRto = Math.max(40, Math.min(400, peer._channel.rttMs * 2.2))
      let sentThisTick = 0
      for (const entry of peer._channel.sentReliable.values()) {
        if (sentThisTick >= MAX_RETRANSMITS_PER_TICK) break
        const backoffRto = Math.min(1200, baseRto * Math.min(4, 1 << Math.min(2, entry.retries)))
        if (now - entry.sentAtMs >= backoffRto) {
          if (entry.retries >= 25) {
            peer._forceDisconnect('transport error')
            break
          }
          entry.retries++
          entry.sentAtMs = now
          sentThisTick++
          peer._channel.retransmits++
          peer._channel.sentPackets++
          authorityNetworkTracker.recordRetransmit(1)
          this.sendRaw(entry.packet, peer.remotePort, peer.remoteAddress)
        }
      }
      peer._flushAck()
    }
  }

  async close(): Promise<void> {
    if (this.closed) return
    this.closed = true
    this.impairment.clear()
    if (this.tickTimer) {
      clearInterval(this.tickTimer)
      this.tickTimer = null
    }
    for (const peer of [...this.peersBySession.values()]) {
      peer.disconnect(true)
    }
    this.peersBySession.clear()
    this.peersById.clear()
    this.peersByEndpoint.clear()
    const sock = this.socket
    this.socket = null
    if (sock) {
      await new Promise<void>(resolve => {
        try {
          sock.close(() => resolve())
        } catch {
          resolve()
        }
      })
    }
  }
}

export interface UdpClientOptions {
  readonly auth?: Record<string, unknown>
  readonly timeout?: number
  readonly simulateDropRate?: number
  readonly impairment?: NetworkImpairmentConfig | NetworkImpairmentPresetName | null
  readonly unreliableEvents?: ReadonlySet<string>
}

export class UdpClientSocket extends EventEmitter {
  readonly transport = 'udp' as const
  readonly __v53DeltaInstalled = true as const
  private readonly host: string
  private readonly port: number
  private readonly auth: Record<string, unknown>
  private readonly connectTimeoutMs: number
  private readonly impairment: NetworkImpairment
  private readonly unreliableEvents: ReadonlySet<string>
  private socket: dgram.Socket | null = null
  private sessionId = 0
  private connected = false
  private closed = false
  private readonly channel = new UdpChannelState()
  private readonly snapshotDecoder = new SnapshotDeltaDecoder()
  private readonly betaDecoder = new BetaSnapshotDeltaDecoder()
  private tickTimer: ReturnType<typeof setInterval> | null = null
  private connectTimer: ReturnType<typeof setTimeout> | null = null
  private connectRetryTimer: ReturnType<typeof setInterval> | null = null
  private nextRpcId = 1
  private readonly pendingAcks = new Map<
    number,
    {
      event: string
      resolve: (val: unknown) => void
      reject: (err: Error) => void
      timer: ReturnType<typeof setTimeout>
    }
  >()

  constructor(url: string, options: UdpClientOptions = {}) {
    super()
    const parsed = new URL(url)
    if (parsed.protocol !== 'udp:') throw new Error(`UdpClientSocket requires a udp:// URL, got ${url}`)
    this.host = parsed.hostname.replace(/^\[|\]$/g, '')
    this.port = Number(parsed.port)
    if (!Number.isInteger(this.port) || this.port <= 0) throw new Error(`Invalid UDP port in ${url}`)
    this.auth = options.auth ?? {}
    this.connectTimeoutMs = options.timeout ?? 10000
    this.impairment = buildInitialImpairment(options.impairment, options.simulateDropRate, 'client')
    this.unreliableEvents = options.unreliableEvents ?? DEFAULT_UNRELIABLE_EVENTS
  }

  setNetworkImpairmentPreset(preset: NetworkImpairmentPresetName, seed?: number): void {
    this.impairment.clear()
    this.impairment.setPreset(preset, seed)
    this.impairment.resetStats()
  }

  setNetworkImpairmentConfig(config: NetworkImpairmentConfig): void {
    this.impairment.clear()
    this.impairment.setConfig(config)
    this.impairment.resetStats()
  }

  getNetworkImpairmentConfig(): NetworkImpairmentConfig {
    return this.impairment.getConfig()
  }

  getNetworkImpairmentStats(): NetworkImpairmentStats {
    return this.impairment.getStats()
  }

  connect(): this {
    if (this.socket || this.closed) return this
    const udpType = this.host.includes(':') ? 'udp6' : 'udp4'
    const sock = dgram.createSocket({
      type: udpType,
      recvBufferSize: UDP_SOCKET_BUFFER_BYTES,
      sendBufferSize: UDP_SOCKET_BUFFER_BYTES,
    })
    this.socket = sock

    sock.on('message', raw => {
      this.impairment.receive(raw, bytes => {
        if (this.closed) return
        this.handleDatagram(toBuffer(bytes))
      })
    })
    sock.on('error', err => {
      if (!this.connected) {
        this.failConnect(err)
      } else {
        this.forceDisconnect(`udp error: ${err.message}`)
      }
    })

    const sendConnectReq = () => {
      if (this.connected || this.closed || !this.socket) return
      const payload = Buffer.from(JSON.stringify({ auth: this.auth }), 'utf8')
      const pkt = encodePacket(PacketType.ConnectReq, 0, 0, 0, 0, 0, 1, payload)
      this.sendRaw(pkt)
    }

    sock.bind(0, () => {
      if (this.closed || !this.socket || this.connected) return
      sendConnectReq()
      this.connectRetryTimer = setInterval(sendConnectReq, 150)
      unrefTimer(this.connectRetryTimer)
      this.connectTimer = setTimeout(() => {
        if (!this.connected) this.failConnect(new Error('UDP connection timed out'))
      }, this.connectTimeoutMs)
      unrefTimer(this.connectTimer)
    })

    return this
  }

  private failConnect(err: Error): void {
    this.clearConnectTimers()
    this.closeSocketOnly()
    super.emit('connect_error', err)
  }

  private clearConnectTimers(): void {
    if (this.connectTimer) {
      clearTimeout(this.connectTimer)
      this.connectTimer = null
    }
    if (this.connectRetryTimer) {
      clearInterval(this.connectRetryTimer)
      this.connectRetryTimer = null
    }
  }

  private sendRaw(buf: Buffer): void {
    if (this.closed || !this.socket) return
    this.impairment.send(buf, bytes => {
      if (this.closed || !this.socket) return
      try {
        this.socket.send(bytes, this.port, this.host)
      } catch {
        /* ignore closed socket */
      }
    })
  }

  private handleDatagram(raw: Buffer): void {
    const pkt = decodePacket(raw)
    if (!pkt) return
    const now = performance.now()

    if (!this.connected && pkt.type === PacketType.ConnectAck) {
      this.clearConnectTimers()
      let reply: { ok?: boolean; sessionId?: number; code?: string; message?: string }
      try {
        reply = JSON.parse(pkt.payload.toString('utf8')) as typeof reply
      } catch {
        this.failConnect(new Error('Invalid UDP CONNECT_ACK'))
        return
      }
      if (!reply.ok || typeof reply.sessionId !== 'number') {
        const err = Object.assign(new Error(reply.message || 'UDP connection rejected'), {
          data: { code: reply.code ?? 'UNAUTHORIZED' },
        })
        this.failConnect(err)
        return
      }
      this.sessionId = reply.sessionId
      this.connected = true
      this.channel.lastRecvAtMs = now
      this.tickTimer = setInterval(() => this.maintenanceTick(), UDP_RETRANSMIT_TICK_MS)
      unrefTimer(this.tickTimer)
      super.emit('connect')
      return
    }

    if (!this.connected || pkt.sessionId !== this.sessionId) return
    this.channel.recvPackets++
    this.channel.wireBytesRecv += raw.length
    this.channel.lastRecvAtMs = now
    this.channel.processAck(pkt.ack, pkt.ackBits, now)

    switch (pkt.type) {
      case PacketType.Disconnect:
        this.forceDisconnect('io server disconnect')
        return
      case PacketType.Pong:
        if (this.channel.lastPingSentAtMs > 0) {
          const sample = Math.max(1, now - this.channel.lastPingSentAtMs)
          this.channel.rttMs = this.channel.rttMs * 0.8 + sample * 0.2
        }
        return
      case PacketType.Ping: {
        const { ack, ackBits } = this.channel.buildAckState()
        this.sendRaw(encodePacket(PacketType.Pong, this.sessionId, pkt.seq, ack, ackBits, 0, 1, Buffer.alloc(0)))
        return
      }
      case PacketType.Ack:
        return
      case PacketType.Reliable: {
        const completed = this.channel.recordIncomingReliable(
          pkt.seq,
          pkt.fragIndex,
          pkt.fragCount,
          pkt.flags,
          pkt.payload,
        )
        for (const msgBuf of completed) this.handleEnvelope(msgBuf.data, msgBuf.flags)
        this.flushAck()
        return
      }
      case PacketType.Unreliable: {
        const completed = this.channel.recordIncomingUnreliable(
          pkt.seq,
          pkt.fragIndex,
          pkt.fragCount,
          pkt.flags,
          pkt.payload,
        )
        if (completed) this.handleEnvelope(completed.data, completed.flags)
        return
      }
    }
  }

  private handleEnvelope(raw: Buffer, flags = 0): void {
    let env: WireEnvelope | null
    try {
      env = decodeWireEnvelope(raw, flags)
    } catch {
      return
    }
    if (!env) return
    if (env.k === 'a' && typeof env.i === 'number') {
      const pending = this.pendingAcks.get(env.i)
      if (pending) {
        clearTimeout(pending.timer)
        this.pendingAcks.delete(env.i)
        if (
          pending.event === 'authority:join' &&
          env.d &&
          typeof env.d === 'object' &&
          !Array.isArray(env.d) &&
          (env.d as { snapshot?: unknown }).snapshot &&
          typeof (env.d as { snapshot?: unknown }).snapshot === 'object'
        ) {
          const snap = (env.d as { snapshot: Record<string, unknown> }).snapshot
          freezeBaselineStaticCatalogs(snap)
          this.snapshotDecoder.seedBaseline(snap)
        }
        pending.resolve(env.d)
      }
      return
    }
    if (env.k === 'e' && typeof env.n === 'string' && env.n.startsWith('authority:')) {
      if (env.n === 'authority:snapshot') {
        let decoded: Record<string, unknown> | null = null
        try {
          decoded = this.snapshotDecoder.decode(env.d)
        } catch {
          this.snapshotDecoder.reset()
          decoded = null
        }
        if (!decoded) {
          this.emitReliable('authority:resync-request')
          return
        }
        super.emit('authority:snapshot', decoded)
        return
      }
      if (env.n === 'authority:beta-snapshot') {
        let decoded: ReturnType<BetaSnapshotDeltaDecoder['decode']> = null
        try {
          decoded = this.betaDecoder.decode(env.d)
        } catch {
          this.betaDecoder.reset()
          decoded = null
        }
        if (!decoded) {
          this.emitReliable('authority:resync-request')
          return
        }
        super.emit('authority:beta-snapshot', decoded)
        return
      }
      super.emit(env.n, env.d)
    }
  }

  override emit(event: string | symbol, ...args: unknown[]): boolean {
    if (typeof event === 'string' && event.startsWith('authority:')) {
      const payload = args[0]
      const maybeAck =
        args.length > 1 && typeof args[args.length - 1] === 'function'
          ? (args[args.length - 1] as (reply: unknown) => void)
          : undefined
      if (maybeAck) {
        void this.emitWithAckInternal(event, payload, 10000)
          .then(reply => maybeAck(reply))
          .catch(() => {})
      } else if (this.unreliableEvents.has(event)) {
        this.emitUnreliable(event, payload)
      } else {
        this.emitReliable(event, payload)
      }
      return true
    }
    return super.emit(event, ...args)
  }

  timeout(ms: number): { emitWithAck: (event: string, payload?: unknown) => Promise<unknown> } {
    return {
      emitWithAck: (event: string, payload?: unknown) => this.emitWithAckInternal(event, payload, ms),
    }
  }

  private emitWithAckInternal(event: string, payload: unknown, timeoutMs: number): Promise<unknown> {
    if (!this.connected || this.closed) {
      return Promise.reject(new Error('UDP socket is not connected'))
    }
    const rpcId = this.nextRpcId++
    return new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingAcks.delete(rpcId)
        reject(new Error(`operation has timed out (${event})`))
      }, timeoutMs)
      unrefTimer(timer)
      this.pendingAcks.set(rpcId, { event, resolve, reject, timer })
      const env: WireEnvelope = { k: 'e', n: event, i: rpcId, d: payload }
      this.sendReliableEnvelope(env)
    })
  }

  emitReliable(event: string, payload?: unknown): void {
    if (!this.connected || this.closed) return
    const env: WireEnvelope = { k: 'e', n: event, d: payload }
    this.sendReliableEnvelope(env)
  }

  emitUnreliable(event: string, payload?: unknown): void {
    if (!this.connected || this.closed) return
    const env: WireEnvelope = { k: 'e', n: event, d: payload }
    this.sendUnreliableEnvelope(env)
  }

  private sendReliableEnvelope(env: WireEnvelope): void {
    const { data, flags, codec } = encodeWireEnvelope(env)
    if (codec === PayloadCodec.JsonFallback) this.channel.jsonFallbackPackets++
    else this.channel.flatbuffersPackets++
    const fragCount = Math.max(1, Math.ceil(data.length / UDP_MAX_FRAGMENT_PAYLOAD))
    if (fragCount > MAX_UDP_FRAGMENTS) {
      throw new RangeError(
        `UDP client reliable payload exceeds MAX_UDP_FRAGMENTS (${fragCount} > ${MAX_UDP_FRAGMENTS})`,
      )
    }
    const { ack, ackBits } = this.channel.buildAckState()
    this.channel.ackDirty = false
    const now = performance.now()
    for (let f = 0; f < fragCount; f++) {
      const chunk = data.subarray(f * UDP_MAX_FRAGMENT_PAYLOAD, (f + 1) * UDP_MAX_FRAGMENT_PAYLOAD)
      const seq = this.channel.nextReliableSeq++
      const pkt = encodePacket(PacketType.Reliable, this.sessionId, seq, ack, ackBits, f, fragCount, chunk, flags)
      this.channel.sentReliable.set(seq, {
        seq,
        packet: pkt,
        sentAtMs: now,
        firstSentAtMs: now,
        retries: 0,
      })
      this.channel.sentPackets++
      this.channel.wireBytesSent += pkt.length
      this.sendRaw(pkt)
    }
  }

  private sendUnreliableEnvelope(env: WireEnvelope): void {
    const { data, flags, codec } = encodeWireEnvelope(env)
    if (codec === PayloadCodec.JsonFallback) this.channel.jsonFallbackPackets++
    else this.channel.flatbuffersPackets++
    const fragCount = Math.max(1, Math.ceil(data.length / UDP_MAX_FRAGMENT_PAYLOAD))
    if (fragCount > MAX_UDP_FRAGMENTS) {
      this.channel.unreliableDropped++
      return
    }
    const { ack, ackBits } = this.channel.buildAckState()
    const seq = this.channel.nextUnreliableSeq++
    for (let f = 0; f < fragCount; f++) {
      const chunk = data.subarray(f * UDP_MAX_FRAGMENT_PAYLOAD, (f + 1) * UDP_MAX_FRAGMENT_PAYLOAD)
      const pkt = encodePacket(PacketType.Unreliable, this.sessionId, seq, ack, ackBits, f, fragCount, chunk, flags)
      this.channel.sentPackets++
      this.channel.wireBytesSent += pkt.length
      this.sendRaw(pkt)
    }
  }

  private flushAck(): void {
    if (!this.connected || !this.channel.ackDirty) return
    this.channel.ackDirty = false
    const { ack, ackBits } = this.channel.buildAckState()
    this.channel.sentPackets++
    this.sendRaw(encodePacket(PacketType.Ack, this.sessionId, 0, ack, ackBits, 0, 1, Buffer.alloc(0)))
  }

  private maintenanceTick(): void {
    if (!this.connected || this.closed) return
    const now = performance.now()
    if (now - this.channel.lastRecvAtMs > UDP_DEFAULT_TIMEOUT_MS) {
      this.forceDisconnect('ping timeout')
      return
    }
    if (now - this.channel.lastPingSentAtMs >= UDP_DEFAULT_HEARTBEAT_MS) {
      this.channel.lastPingSentAtMs = now
      const { ack, ackBits } = this.channel.buildAckState()
      this.channel.sentPackets++
      this.sendRaw(encodePacket(PacketType.Ping, this.sessionId, 0, ack, ackBits, 0, 1, Buffer.alloc(0)))
    }
    this.channel.pruneExpiredUnreliable(now)
    const baseRto = Math.max(40, Math.min(400, this.channel.rttMs * 2.2))
    let sentThisTick = 0
    for (const entry of this.channel.sentReliable.values()) {
      if (sentThisTick >= MAX_RETRANSMITS_PER_TICK) break
      const backoffRto = Math.min(1200, baseRto * Math.min(4, 1 << Math.min(2, entry.retries)))
      if (now - entry.sentAtMs >= backoffRto) {
        if (entry.retries >= 25) {
          this.forceDisconnect('transport error')
          return
        }
        entry.retries++
        entry.sentAtMs = now
        sentThisTick++
        this.channel.retransmits++
        this.channel.sentPackets++
        this.sendRaw(entry.packet)
      }
    }
    this.flushAck()
  }

  getStats(): UdpTransportStats {
    return this.channel.getStats()
  }

  private forceDisconnect(reason: string): void {
    if (this.closed) return
    this.closed = true
    this.connected = false
    this.impairment.clear()
    this.clearConnectTimers()
    if (this.tickTimer) {
      clearInterval(this.tickTimer)
      this.tickTimer = null
    }
    for (const [, pending] of this.pendingAcks) {
      clearTimeout(pending.timer)
      pending.reject(new Error(`UDP disconnected: ${reason}`))
    }
    this.pendingAcks.clear()
    this.closeSocketOnly()
    super.emit('disconnect', reason)
  }

  private closeSocketOnly(): void {
    const sock = this.socket
    this.socket = null
    if (sock) {
      try {
        sock.close()
      } catch {
        /* ignore */
      }
    }
  }

  disconnect(): this {
    if (this.closed) return this
    if (this.connected && this.socket) {
      const pkt = encodePacket(
        PacketType.Disconnect,
        this.sessionId,
        0,
        this.channel.highestRecvReliableSeq,
        this.channel.recvAckBits,
        0,
        1,
        Buffer.from('client disconnect', 'utf8'),
      )
      try {
        this.sendRaw(pkt)
      } catch {
        /* ignore */
      }
    }
    this.forceDisconnect('io client disconnect')
    return this
  }

  close(): this {
    return this.disconnect()
  }
}

export function createUdpAuthoritySocket(url: string, options?: UdpClientOptions): UdpClientSocket {
  return new UdpClientSocket(url, options)
}

/** Sends a UDP LAN discovery probe to `address:port` and collects responses within `timeoutMs`. */
export async function discoverUdpServers(
  port: number,
  options: { readonly address?: string; readonly timeoutMs?: number } = {},
): Promise<readonly { readonly address: string; readonly port: number; readonly info: Record<string, unknown> }[]> {
  const address = options.address ?? '127.0.0.1'
  const timeoutMs = options.timeoutMs ?? 400
  const sock = dgram.createSocket('udp4')
  const results: { address: string; port: number; info: Record<string, unknown> }[] = []
  const seen = new Set<string>()
  return new Promise((resolve, reject) => {
    let retryTimer: ReturnType<typeof setInterval> | null = null
    let doneTimer: ReturnType<typeof setTimeout> | null = null
    const cleanup = () => {
      if (retryTimer) {
        clearInterval(retryTimer)
        retryTimer = null
      }
      if (doneTimer) {
        clearTimeout(doneTimer)
        doneTimer = null
      }
      try {
        sock.close()
      } catch {
        /* ignore */
      }
    }
    sock.on('error', err => {
      cleanup()
      reject(err)
    })
    sock.on('message', (raw, rinfo) => {
      const pkt = decodePacket(raw)
      if (!pkt || pkt.type !== PacketType.LanInfo) return
      const key = `${rinfo.address}:${rinfo.port}`
      if (seen.has(key)) return
      try {
        const info = safeJsonParse(pkt.payload.toString('utf8')) as Record<string, unknown> | null
        if (info && typeof info === 'object' && !Array.isArray(info)) {
          seen.add(key)
          results.push({ address: rinfo.address, port: rinfo.port, info })
        }
      } catch {
        /* ignore malformed reply */
      }
    })
    sock.bind(0, () => {
      if (address === '255.255.255.255' || address.endsWith('.255')) {
        try {
          sock.setBroadcast(true)
        } catch {
          /* ignore */
        }
      }
      const probe = encodePacket(PacketType.LanDiscover, 0, 1, 0, 0, 0, 1, Buffer.alloc(0))
      const sendProbe = () => {
        try {
          sock.send(probe, port, address)
        } catch {
          /* ignore */
        }
      }
      sendProbe()
      retryTimer = setInterval(sendProbe, 80)
      unrefTimer(retryTimer)
      doneTimer = setTimeout(() => {
        cleanup()
        resolve(results)
      }, timeoutMs)
      unrefTimer(doneTimer)
    })
  })
}
