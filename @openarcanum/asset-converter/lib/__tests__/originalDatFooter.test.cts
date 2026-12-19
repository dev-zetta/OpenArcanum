// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const footer =
  require('../../dist/src/maps/OriginalDatFooter.cjs') as typeof import('../src/maps/OriginalDatFooter.cjs')
function tail(dat1 = true) {
  const bytes = Buffer.from('00112233445566778899aabb31544144110000003c000000', 'hex')
  if (dat1) return bytes
  const legacy = bytes.subarray(12)
  legacy.writeUInt32LE(0x44415420)
  return legacy
}
test('DAT1 GUID occupies EOF-24 through EOF-8 and overlaps the tag at EOF-12', () => {
  const bytes = tail(),
    parsed = footer.parseOriginalDatFooter(bytes, 100, 'owned/module.dat')
  assert.equal(parsed.variant, 'DAT1')
  assert.equal(parsed.archiveByteLength, 100)
  assert.equal(parsed.guid.rawHex, '00112233445566778899aabb31544144')
  assert.deepEqual(parsed.guid.source, { offset: 76, length: 16 })
  assert.equal(parsed.guid.implicit, false)
  assert.deepEqual(parsed.marker, { value: 0x44415431, rawHex: '31544144', source: { offset: 88, length: 4 } })
  assert.equal(parsed.nameTableByteLength, 17)
  assert.equal(parsed.directoryOffsetFromEnd, 60)
  assert.equal(parsed.directoryTableOffset, 36)
  assert.deepEqual(parsed.source, { offset: 76, length: 24 })
  assert.equal(parsed.tailSha256, createHash('sha256').update(bytes).digest('hex'))
  bytes.fill(0)
  assert.equal(parsed.guid.rawHex, '00112233445566778899aabb31544144')
  assert.equal(Object.isFrozen(parsed), true)
  assert.equal(Object.isFrozen(parsed.guid), true)
})
test('legacy DAT has an implicit zero GUID independent of preceding bytes', () => {
  const bytes = tail(false),
    parsed = footer.parseOriginalDatFooter(bytes, 100)
  assert.equal(parsed.variant, 'DAT')
  assert.deepEqual(parsed.guid, { rawHex: '0'.repeat(32), source: null, implicit: true })
  const prefixed = footer.parseOriginalDatFooter(Buffer.concat([Buffer.alloc(12, 0xf3), bytes]), 100)
  assert.deepEqual(prefixed.guid, parsed.guid)
  assert.deepEqual(prefixed.marker, parsed.marker)
  assert.notEqual(prefixed.tailSha256, parsed.tailSha256)
})
test('retention requires matching complete nonzero GUID bytes, including the DAT1 tag', () => {
  const guid = tail().subarray(0, 16),
    same = Buffer.from(guid)
  assert.equal(footer.originalMobileAggregateRetention(guid, same), true)
  same[15] ^= 1
  assert.equal(footer.originalMobileAggregateRetention(guid, same), false)
  assert.equal(footer.originalMobileAggregateRetention(Buffer.alloc(16), Buffer.alloc(16)), false)
  assert.equal(footer.originalMobileAggregateRetention(Buffer.alloc(16), guid), false)
  assert.equal(footer.originalMobileAggregateRetention(guid, Buffer.alloc(16)), false)
  assert.throws(() => footer.originalMobileAggregateRetention(tail(), guid), /16-byte/)
})
test('tail and retention readers respect exact typed-array views without reading overridden properties', () => {
  const bytes = tail(),
    parent = Buffer.concat([Buffer.alloc(9, 0xf1), bytes, Buffer.alloc(5, 0xf2)])
  const view = new Uint8Array(parent.buffer, parent.byteOffset + 9, bytes.length)
  let traps = 0
  for (const key of ['byteLength', 'byteOffset', 'buffer', 'length'])
    Object.defineProperty(view, key, {
      get() {
        traps++
        throw new Error('no getters')
      },
    })
  assert.equal(footer.parseOriginalDatFooter(view, 100).guid.rawHex, bytes.subarray(0, 16).toString('hex'))
  assert.equal(traps, 0)
  const proxy = new Proxy(bytes, {
    get() {
      traps++
      throw new Error('no traps')
    },
    getPrototypeOf() {
      traps++
      throw new Error('no prototype traps')
    },
  })
  assert.throws(() => footer.parseOriginalDatFooter(proxy, 100))
  assert.equal(traps, 0)
})
test('unknown/truncated tails and directory metadata outside the data region reject', () => {
  const bytes = tail()
  for (let size = 0; size < 24; size++) assert.throws(() => footer.parseOriginalDatFooter(bytes.subarray(0, size), 100))
  const change = (offset: number, value: number) => {
    const copy = Buffer.from(bytes)
    copy.writeUInt32LE(value, offset)
    return copy
  }
  for (const candidate of [change(12, 0), change(20, 0), change(20, 1000), change(16, 101)])
    assert.throws(() => footer.parseOriginalDatFooter(candidate, 100))
  for (const size of [-1, 23, 1.5, NaN, 0x80000000]) assert.throws(() => footer.parseOriginalDatFooter(bytes, size))
  for (const name of ['', 'x'.repeat(1025), 'owned\0module'])
    assert.throws(() => footer.parseOriginalDatFooter(bytes, 100, name))
})
