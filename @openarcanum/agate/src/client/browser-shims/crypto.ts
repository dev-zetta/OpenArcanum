// SPDX-License-Identifier: GPL-3.0-or-later
import { BrowserBuffer } from './buffer'

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
])

const H0 = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
])

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n))
}

class Sha256Hash {
  private readonly h = new Uint32Array(H0)
  private readonly block = new Uint8Array(64)
  private readonly w = new Uint32Array(64)
  private blockLen = 0
  private totalBytes = 0n
  private finalized = false

  private compress(chunk: Uint8Array, offset: number): void {
    const w = this.w
    for (let i = 0; i < 16; i++) {
      const base = offset + i * 4
      w[i] = ((chunk[base]! << 24) | (chunk[base + 1]! << 16) | (chunk[base + 2]! << 8) | chunk[base + 3]!) >>> 0
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3)
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10)
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, h] = this.h
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e!, 6) ^ rotr(e!, 11) ^ rotr(e!, 25)
      const ch = (e! & f!) ^ (~e! & g!)
      const temp1 = (h! + S1 + ch + K[i]! + w[i]!) >>> 0
      const S0 = rotr(a!, 2) ^ rotr(a!, 13) ^ rotr(a!, 22)
      const maj = (a! & b!) ^ (a! & c!) ^ (b! & c!)
      const temp2 = (S0 + maj) >>> 0
      h = g
      g = f
      f = e
      e = (d! + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }
    this.h[0] = (this.h[0]! + a!) >>> 0
    this.h[1] = (this.h[1]! + b!) >>> 0
    this.h[2] = (this.h[2]! + c!) >>> 0
    this.h[3] = (this.h[3]! + d!) >>> 0
    this.h[4] = (this.h[4]! + e!) >>> 0
    this.h[5] = (this.h[5]! + f!) >>> 0
    this.h[6] = (this.h[6]! + g!) >>> 0
    this.h[7] = (this.h[7]! + h!) >>> 0
  }

  update(data: string | ArrayBufferView, encoding?: string): this {
    if (this.finalized) throw new Error('Digest already called')
    const bytes =
      typeof data === 'string'
        ? BrowserBuffer.from(data, encoding)
        : new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    this.totalBytes += BigInt(bytes.byteLength)
    let offset = 0
    if (this.blockLen > 0) {
      const take = Math.min(64 - this.blockLen, bytes.byteLength)
      this.block.set(bytes.subarray(0, take), this.blockLen)
      this.blockLen += take
      offset += take
      if (this.blockLen === 64) {
        this.compress(this.block, 0)
        this.blockLen = 0
      }
    }
    while (offset + 64 <= bytes.byteLength) {
      this.compress(bytes, offset)
      offset += 64
    }
    if (offset < bytes.byteLength) {
      this.block.set(bytes.subarray(offset), 0)
      this.blockLen = bytes.byteLength - offset
    }
    return this
  }

  digest(): BrowserBuffer
  digest(encoding: 'hex' | 'base64' | 'latin1'): string
  digest(encoding?: 'hex' | 'base64' | 'latin1'): BrowserBuffer | string {
    if (this.finalized) throw new Error('Digest already called')
    this.finalized = true
    const totalBits = this.totalBytes * 8n
    this.block[this.blockLen++] = 0x80
    if (this.blockLen > 56) {
      this.block.fill(0, this.blockLen, 64)
      this.compress(this.block, 0)
      this.blockLen = 0
    }
    this.block.fill(0, this.blockLen, 56)
    const lenView = new DataView(this.block.buffer, this.block.byteOffset, 64)
    lenView.setUint32(56, Number((totalBits >> 32n) & 0xffffffffn), false)
    lenView.setUint32(60, Number(totalBits & 0xffffffffn), false)
    this.compress(this.block, 0)

    const out = new BrowserBuffer(32)
    const outView = new DataView(out.buffer, out.byteOffset, 32)
    for (let i = 0; i < 8; i++) outView.setUint32(i * 4, this.h[i]!, false)
    return encoding ? out.toString(encoding) : out
  }
}

export function createHash(algorithm: string): Sha256Hash {
  const normalized = algorithm.toLowerCase().replaceAll('-', '')
  if (normalized !== 'sha256') throw new Error(`Unsupported browser hash algorithm: ${algorithm}`)
  return new Sha256Hash()
}

export default { createHash }
