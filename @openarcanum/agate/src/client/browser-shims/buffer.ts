// SPDX-License-Identifier: GPL-3.0-or-later
const utf8Encoder = new TextEncoder()
const utf8Decoder = new TextDecoder('utf-8')

function decodeHex(input: string): Uint8Array {
  const clean = input.length % 2 === 0 ? input : input.slice(0, input.length - 1)
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    const byte = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16)
    if (Number.isNaN(byte)) return out.subarray(0, i)
    out[i] = byte
  }
  return out
}

function encodeHex(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i++) out += bytes[i]!.toString(16).padStart(2, '0')
  return out
}

function decodeBase64(input: string): Uint8Array {
  const binary = atob(input.replace(/\s+/g, ''))
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

function encodeBase64(bytes: Uint8Array): string {
  const chunk = 0x8000
  const parts: string[] = []
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length))))
  }
  return btoa(parts.join(''))
}

function decodeLatin1(input: string): Uint8Array {
  const out = new Uint8Array(input.length)
  for (let i = 0; i < input.length; i++) out[i] = input.charCodeAt(i) & 0xff
  return out
}

function encodeLatin1(bytes: Uint8Array): string {
  const chunk = 0x8000
  const parts: string[] = []
  for (let i = 0; i < bytes.length; i += chunk) {
    parts.push(String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length))))
  }
  return parts.join('')
}

function normalizeEncoding(encoding?: string): 'utf8' | 'hex' | 'base64' | 'latin1' {
  const lower = (encoding ?? 'utf8').toLowerCase()
  if (lower === 'utf8' || lower === 'utf-8') return 'utf8'
  if (lower === 'hex') return 'hex'
  if (lower === 'base64') return 'base64'
  if (lower === 'latin1' || lower === 'binary' || lower === 'ascii') return 'latin1'
  throw new TypeError(`Unsupported Buffer encoding: ${encoding}`)
}

export class BrowserBuffer extends Uint8Array {
  private view(): DataView {
    return new DataView(this.buffer, this.byteOffset, this.byteLength)
  }

  static isBuffer(value: unknown): value is BrowserBuffer {
    return value instanceof BrowserBuffer
  }

  static alloc(size: number, fill?: number | string | Uint8Array, encoding?: string): BrowserBuffer {
    if (!Number.isInteger(size) || size < 0) throw new RangeError('Invalid Buffer size')
    const out = new BrowserBuffer(size)
    if (fill !== undefined && size > 0) {
      if (typeof fill === 'number') out.fill(fill & 0xff)
      else {
        const pattern = typeof fill === 'string' ? BrowserBuffer.from(fill, encoding) : fill
        if (pattern.length > 0) {
          for (let i = 0; i < size; i++) out[i] = pattern[i % pattern.length]!
        }
      }
    }
    return out
  }

  static allocUnsafe(size: number): BrowserBuffer {
    return BrowserBuffer.alloc(size)
  }

  static byteLength(input: string | ArrayBufferView | ArrayBuffer, encoding?: string): number {
    if (typeof input === 'string') {
      const enc = normalizeEncoding(encoding)
      if (enc === 'utf8') return utf8Encoder.encode(input).byteLength
      if (enc === 'hex') return Math.floor(input.length / 2)
      if (enc === 'latin1') return input.length
      return decodeBase64(input).byteLength
    }
    return input.byteLength
  }

  static concat(list: readonly Uint8Array[], totalLength?: number): BrowserBuffer {
    const length = totalLength ?? list.reduce((sum, item) => sum + item.byteLength, 0)
    const out = new BrowserBuffer(length)
    let offset = 0
    for (const item of list) {
      if (offset >= length) break
      const slice = offset + item.byteLength > length ? item.subarray(0, length - offset) : item
      out.set(slice, offset)
      offset += slice.byteLength
    }
    return out
  }

  static override from(arrayLike: ArrayLike<number>): BrowserBuffer
  static override from<T>(arrayLike: ArrayLike<T>, mapfn: (v: T, k: number) => number, thisArg?: unknown): BrowserBuffer
  static override from(elements: Iterable<number>): BrowserBuffer
  static override from<T>(elements: Iterable<T>, mapfn?: (v: T, k: number) => number, thisArg?: unknown): BrowserBuffer
  static override from(input: string, encoding?: string): BrowserBuffer
  static override from(input: ArrayBuffer, byteOffset?: number, length?: number): BrowserBuffer
  static override from(input: ArrayBufferView): BrowserBuffer
  static override from(
    input: string | ArrayBuffer | ArrayBufferView | ArrayLike<unknown> | Iterable<unknown>,
    encodingOrOffset?: string | number | ((v: never, k: number) => number),
    lengthOrThisArg?: number | unknown,
  ): BrowserBuffer {
    if (typeof input === 'string') {
      const enc = normalizeEncoding(typeof encodingOrOffset === 'string' ? encodingOrOffset : 'utf8')
      const bytes =
        enc === 'utf8'
          ? utf8Encoder.encode(input)
          : enc === 'hex'
            ? decodeHex(input)
            : enc === 'base64'
              ? decodeBase64(input)
              : decodeLatin1(input)
      const out = new BrowserBuffer(bytes.byteLength)
      out.set(bytes)
      return out
    }
    if (input instanceof ArrayBuffer) {
      const byteOffset = typeof encodingOrOffset === 'number' ? encodingOrOffset : 0
      const byteLength = typeof lengthOrThisArg === 'number' ? lengthOrThisArg : input.byteLength - byteOffset
      return new BrowserBuffer(input, byteOffset, byteLength)
    }
    if (ArrayBuffer.isView(input) && typeof encodingOrOffset !== 'function') {
      const out = new BrowserBuffer(input.byteLength)
      out.set(new Uint8Array(input.buffer, input.byteOffset, input.byteLength))
      return out
    }
    const items =
      typeof encodingOrOffset === 'function'
        ? Array.from(input as Iterable<never>, encodingOrOffset, lengthOrThisArg)
        : Array.from(input as Iterable<number>)
    const out = new BrowserBuffer(items.length)
    for (let i = 0; i < items.length; i++) out[i] = Number(items[i]) & 0xff
    return out
  }

  override subarray(start?: number, end?: number): BrowserBuffer {
    const view = super.subarray(start, end)
    return new BrowserBuffer(view.buffer, view.byteOffset, view.byteLength)
  }

  override slice(start?: number, end?: number): BrowserBuffer {
    return this.subarray(start, end)
  }

  override toString(encoding?: string, start = 0, end = this.byteLength): string {
    const slice = start === 0 && end === this.byteLength ? this : super.subarray(start, end)
    const enc = normalizeEncoding(encoding)
    if (enc === 'utf8') return utf8Decoder.decode(slice)
    if (enc === 'hex') return encodeHex(slice)
    if (enc === 'base64') return encodeBase64(slice)
    return encodeLatin1(slice)
  }

  copy(target: Uint8Array, targetStart = 0, sourceStart = 0, sourceEnd = this.byteLength): number {
    const slice = super.subarray(
      sourceStart,
      Math.min(sourceEnd, sourceStart + Math.max(0, target.byteLength - targetStart)),
    )
    target.set(slice, targetStart)
    return slice.byteLength
  }

  equals(other: Uint8Array): boolean {
    if (this.byteLength !== other.byteLength) return false
    for (let i = 0; i < this.byteLength; i++) if (this[i] !== other[i]) return false
    return true
  }

  readInt8(offset = 0): number {
    return this.view().getInt8(offset)
  }
  readUInt8(offset = 0): number {
    return this.view().getUint8(offset)
  }
  readInt16LE(offset = 0): number {
    return this.view().getInt16(offset, true)
  }
  readUInt16LE(offset = 0): number {
    return this.view().getUint16(offset, true)
  }
  readInt32LE(offset = 0): number {
    return this.view().getInt32(offset, true)
  }
  readUInt32LE(offset = 0): number {
    return this.view().getUint32(offset, true)
  }
  readBigInt64LE(offset = 0): bigint {
    return this.view().getBigInt64(offset, true)
  }
  readBigUInt64LE(offset = 0): bigint {
    return this.view().getBigUint64(offset, true)
  }
  readFloatLE(offset = 0): number {
    return this.view().getFloat32(offset, true)
  }
  readDoubleLE(offset = 0): number {
    return this.view().getFloat64(offset, true)
  }

  writeInt8(value: number, offset = 0): number {
    this.view().setInt8(offset, value)
    return offset + 1
  }
  writeUInt8(value: number, offset = 0): number {
    this.view().setUint8(offset, value)
    return offset + 1
  }
  writeInt16LE(value: number, offset = 0): number {
    this.view().setInt16(offset, value, true)
    return offset + 2
  }
  writeUInt16LE(value: number, offset = 0): number {
    this.view().setUint16(offset, value, true)
    return offset + 2
  }
  writeInt32LE(value: number, offset = 0): number {
    this.view().setInt32(offset, value, true)
    return offset + 4
  }
  writeUInt32LE(value: number, offset = 0): number {
    this.view().setUint32(offset, value, true)
    return offset + 4
  }
  writeBigInt64LE(value: bigint, offset = 0): number {
    this.view().setBigInt64(offset, value, true)
    return offset + 8
  }
  writeFloatLE(value: number, offset = 0): number {
    this.view().setFloat32(offset, value, true)
    return offset + 4
  }
  writeDoubleLE(value: number, offset = 0): number {
    this.view().setFloat64(offset, value, true)
    return offset + 8
  }
}

export const Buffer = BrowserBuffer
if (typeof (globalThis as Record<string, unknown>).Buffer === 'undefined') {
  ;(globalThis as Record<string, unknown>).Buffer = BrowserBuffer
}
