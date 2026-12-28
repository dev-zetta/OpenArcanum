const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const maps = require('../../dist/src/maps/OriginalMap.cjs') as typeof import('../src/maps/OriginalMap.cjs')

function jumps() {
  const bytes = Buffer.alloc(36)
  bytes.writeInt32LE(1)
  bytes.writeUInt32LE(0x80000001, 4)
  bytes.writeUInt32LE(0xdeadbeef, 8)
  bytes.writeUInt32LE(101, 12)
  bytes.writeUInt32LE(92, 16)
  bytes.writeInt32LE(13, 20)
  bytes.writeUInt32LE(0x12345678, 24)
  bytes.writeUInt32LE(99, 28)
  bytes.writeUInt32LE(91, 32)
  return bytes
}
test('original jump records preserve opaque words, signed map IDs and axis conversion byte-exactly', () => {
  const bytes = jumps(),
    parsed = maps.parseOriginalJumpPoints(bytes, 'owned/map.jmp'),
    row = parsed.points[0]
  assert.equal(row.destinationRuntimeMapId, 13)
  assert.deepEqual(row.location, [92, 101])
  assert.deepEqual(row.destinationLocation, [91, 99])
  assert.equal(row.opaquePadding4, 0xdeadbeef)
  assert.equal(row.flags, 0x80000001)
  assert.deepEqual(maps.encodeOriginalJumpPoints(parsed.points), bytes)
  assert.equal(Object.isFrozen(parsed.points), true)
  assert.equal(Object.isFrozen(row.location), true)
  const shifted = Buffer.concat([Buffer.alloc(7), bytes, Buffer.alloc(4)]).subarray(7, 43)
  assert.deepEqual(maps.encodeOriginalJumpPoints(maps.parseOriginalJumpPoints(shifted).points), bytes)
  bytes.writeInt32LE(-1, 20)
  assert.equal(maps.parseOriginalJumpPoints(bytes).points[0].destinationRuntimeMapId, -1)
  assert.equal(maps.parseOriginalJumpPoints(Buffer.alloc(4)).points.length, 0)
})
test('original jump parser rejects truncation, tails and hostile count before materializing records', () => {
  const bytes = jumps()
  for (const candidate of [
    Buffer.alloc(0),
    Buffer.alloc(3),
    bytes.subarray(0, 35),
    Buffer.concat([bytes, Buffer.alloc(1)]),
    Buffer.from('ffffffff', 'hex'),
    Buffer.from('01000100', 'hex'),
  ])
    assert.throws(() => maps.parseOriginalJumpPoints(candidate), /Original map/)
})
test('map registry distinguishes original MES keys from one-based runtime IDs and converts coordinates once', () => {
  const parsed = maps.parseOriginalMapList(
    '// owned\n{10}{ignored}\n{5001}{Upper level,99,91,Area:21}\n{5000}{Lower level,104,92,Type:START_MAP,WorldMap:0}',
  )
  assert.equal(parsed.maps[0].registryKey, 5000)
  assert.equal(parsed.maps[0].runtimeMapId, 1)
  assert.deepEqual(parsed.maps[0].location, [92, 104])
  assert.equal(parsed.maps[1].runtimeMapId, 2)
  assert.equal(parsed.maps[1].worldMap, -1)
  assert.equal(parsed.maps[1].area, 21)
  assert.equal(Object.isFrozen(parsed.maps[1]), true)
  for (const value of [
    '',
    '{5001}{No first,1,2}',
    '{5000}{a,1,2}{5000}{b,1,2}',
    '{5000}{../a,1,2}',
    '{5000}{a,-1,2}',
    '{5000}{a,1,2,Area:3,Area:4}',
    '{5000}{a,1,2,Type:invented}',
    '{5000}{a,1,2,Future:1}',
    '{5000}{a,1,2}{5001}{A,3,4}',
  ])
    assert.throws(() => maps.parseOriginalMapList(value), /Original map/)
})
test('map properties preserve nonzero padding and reverse rectangular sector dimensions once', () => {
  const bytes = Buffer.alloc(24)
  bytes.writeInt32LE(2)
  bytes.writeUInt32LE(0xaabbccdd, 4)
  bytes.writeBigInt64LE(320n, 8)
  bytes.writeBigInt64LE(192n, 16)
  const parsed = maps.parseOriginalMapProperties(bytes)
  assert.equal(parsed.opaquePadding4, 0xaabbccdd)
  assert.equal(parsed.terrain, 2)
  assert.equal(parsed.width, 3)
  assert.equal(parsed.height, 5)
  for (const candidate of [bytes.subarray(0, 23), Buffer.concat([bytes, Buffer.alloc(1)]), Buffer.alloc(24)])
    assert.throws(() => maps.parseOriginalMapProperties(candidate), /Original map/)
  bytes.writeBigInt64LE(193n, 16)
  assert.throws(() => maps.parseOriginalMapProperties(bytes), /dimensions/)
})
test('mapinfo.txt, terrain.tdf and map.sbf parsers decode Ghidra-verified layouts and reject malformed inputs', () => {
  const info = maps.parseOriginalMapInfo('LightScheme:1\r\nSoundScheme:1,40\r\n')
  assert.equal(info.lightScheme, 1)
  assert.deepEqual(info.soundScheme, { music: 1, ambient: 40 })
  assert.throws(() => maps.parseOriginalMapInfo('SoundScheme:1\n'), /SoundScheme/)

  const tdf = Buffer.alloc(32 + 2 * 3 * 2)
  tdf.writeUInt32LE(0x3f99999a, 0)
  tdf.writeUInt32LE(0, 4)
  tdf.writeBigInt64LE(2n, 8)
  tdf.writeBigInt64LE(3n, 16)
  tdf.writeInt32LE(2, 24)
  tdf.writeUInt32LE(0, 28)
  const parsedTdf = maps.parseOriginalTerrainDefinition(tdf)
  assert.equal(parsedTdf.compressed, false)
  assert.equal(parsedTdf.widthSectors, 2)
  assert.equal(parsedTdf.heightSectors, 3)
  assert.equal(parsedTdf.baseTerrain, 2)
  assert.equal(parsedTdf.payloadByteLength, 12)
  assert.throws(() => maps.parseOriginalTerrainDefinition(tdf.subarray(0, 31)), /truncated/)

  const { deflateSync } = require('node:zlib') as typeof import('node:zlib')
  const row0 = Buffer.alloc(4)
  row0.writeUInt16LE(0x0102, 0)
  row0.writeUInt16LE(0x0304, 2)
  const row1 = Buffer.alloc(4)
  row1.writeUInt16LE(0x0506, 0)
  row1.writeUInt16LE(0x0708, 2)
  const z0 = deflateSync(row0)
  const z1 = deflateSync(row1)
  const hdr = Buffer.alloc(32)
  hdr.writeUInt32LE(0x3f99999a, 0)
  hdr.writeUInt32LE(1, 4)
  hdr.writeBigInt64LE(2n, 8)
  hdr.writeBigInt64LE(2n, 16)
  hdr.writeInt32LE(2, 24)
  const len0 = Buffer.alloc(4)
  len0.writeUInt32LE(z0.length, 0)
  const len1 = Buffer.alloc(4)
  len1.writeUInt32LE(z1.length, 0)
  const compTdf = Buffer.concat([hdr, len0, z0, len1, z1])
  const decoded = maps.decodeOriginalTerrainGrid(compTdf)
  assert.equal(decoded.definition.compressed, true)
  assert.deepEqual([...decoded.grid], [0x0102, 0x0304, 0x0506, 0x0708])

  const sbf = Buffer.alloc(4 + 2 * 8)
  sbf.writeUInt32LE(2, 0)
  sbf.writeBigUInt64LE((5n << 26n) | 7n, 4)
  sbf.writeBigUInt64LE((12n << 26n) | 3n, 12)
  const parsedSbf = maps.parseOriginalSectorBlockingFile(sbf)
  assert.equal(parsedSbf.sectors.length, 2)
  assert.deepEqual(parsedSbf.sectors[0]!.originalSector, [7, 5])
  assert.deepEqual(parsedSbf.sectors[0]!.sector, [5, 7])
  assert.deepEqual(parsedSbf.sectors[1]!.sector, [12, 3])
  assert.throws(() => maps.parseOriginalSectorBlockingFile(sbf.subarray(0, 19)), /exact size/)
})
