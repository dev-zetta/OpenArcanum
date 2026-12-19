const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const art = require('../../dist/src/art/BinaryArt.cjs') as typeof import('../../dist/src/art/BinaryArt.cjs')
type DecodedArt = import('../src/art/BinaryArt.cjs').DecodedArt

interface OwnedFrame {
  width: number
  height: number
  payload: number[]
  hotspot?: [number, number]
  motion?: [number, number]
}
function ownedArt(frames: OwnedFrame[], slots = [0], flags = 1): Buffer {
  const rotations = flags & 1 ? 1 : 8
  assert.equal(frames.length % rotations, 0)
  const header = Buffer.alloc(132)
  for (let word = 0; word < 33; word++) header.writeUInt32LE(0x20000000 + word, word * 4)
  header.writeUInt32LE(flags, 0)
  header.writeUInt32LE(8, 4)
  header.writeUInt32LE(8, 8)
  for (let slot = 0; slot < 4; slot++) header.writeUInt32LE(slots.includes(slot) ? 0x1000 + slot : 0, 12 + slot * 4)
  header.writeUInt32LE(0, 28)
  header.writeUInt32LE(frames.length / rotations, 32)
  const palettes = slots.map(slot => {
    const bytes = Buffer.alloc(1024)
    for (let index = 0; index < 256; index++) bytes.writeUInt32LE((0xaabbccdd ^ (slot << 8) ^ index) >>> 0, index * 4)
    return bytes
  })
  const table = frames.map(value => {
    const bytes = Buffer.alloc(28),
      hotspot = value.hotspot || [0, 0],
      motion = value.motion || [0, 0]
    bytes.writeUInt32LE(value.width, 0)
    bytes.writeUInt32LE(value.height, 4)
    bytes.writeUInt32LE(value.payload.length, 8)
    bytes.writeInt32LE(hotspot[0], 12)
    bytes.writeInt32LE(hotspot[1], 16)
    bytes.writeInt32LE(motion[0], 20)
    bytes.writeInt32LE(motion[1], 24)
    return bytes
  })
  return Buffer.concat([header, ...palettes, ...table, ...frames.map(value => Buffer.from(value.payload))])
}
function sourceBytes(decoded: DecodedArt): Buffer {
  const words = (values: readonly number[]) => {
    const buffer = Buffer.alloc(values.length * 4)
    values.forEach((value, index) => buffer.writeUInt32LE(value, index * 4))
    return buffer
  }
  return Buffer.concat([
    words(decoded.header.rawWords),
    ...decoded.palettes.map(value => Buffer.from(value.bytes)),
    ...decoded.frames.map(value => words(value.rawHeaderWords)),
    ...decoded.frames.map(value => Buffer.from(value.encodedPixels)),
    ...(decoded.trailer === null ? [] : [Buffer.from(decoded.trailer.bytes)]),
  ])
}
function expectError(bytes: Buffer, code: import('../src/art/BinaryArt.cjs').ArtDecodeErrorCode, detail: RegExp) {
  assert.throws(
    () => art.parseArt(bytes, 'owned/broken.ART'),
    (error: unknown) => {
      assert.ok(error instanceof art.ArtDecodeError)
      assert.equal(error.code, code)
      assert.equal(error.context.sourceEntry, 'owned/broken.ART')
      assert.ok(Number.isInteger(error.context.offset))
      assert.match(error.message, detail)
      return true
    },
  )
}
const rawFrame: OwnedFrame = { width: 3, height: 1, payload: [0, 128, 255], hotspot: [-95, 700], motion: [-4, 3] }

test('binary ART retains sparse palette IDs, all color bytes, raw metadata, signed offsets and original encoding', () => {
  const bytes = ownedArt([rawFrame], [0, 2, 3]),
    decoded = art.parseArt(bytes, 'owned/sparse.ART')
  assert.equal(decoded.storedRotations, 1)
  assert.equal(decoded.header.bitsPerPixel, 8)
  assert.equal(decoded.header.rawWords.length, 33)
  assert.equal(decoded.header.frameInfoWords[0], 0x20000009)
  assert.deepEqual(
    decoded.palettes.map(value => value.slot),
    [0, 2, 3],
  )
  assert.equal(decoded.palettes[2].words[0], (0xaabbccdd ^ (3 << 8)) >>> 0)
  assert.equal(decoded.palettes[0].bytes[3], 0xaa, 'Fourth palette byte is retained without alpha interpretation')
  assert.deepEqual(decoded.frames[0].hotspot, { x: -95, y: 700 })
  assert.deepEqual(decoded.frames[0].motion, { x: -4, y: 3 })
  assert.equal(decoded.frames[0].encoding, 'raw', 'Raw size has precedence even when bytes look like invalid RLE')
  assert.deepEqual([...decoded.frames[0].indices], [0, 128, 255])
  assert.equal(decoded.decodedBytes, 3)
  assert.deepEqual(sourceBytes(decoded), bytes)
  assert.equal(decoded.sha256, crypto.createHash('sha256').update(bytes).digest('hex'))
  bytes.fill(0)
  assert.deepEqual([...decoded.frames[0].indices], [0, 128, 255], 'Output owns its source copy')
})

test('single-rotation flag controls storage; offset8 is bpp, and normal records retain all eight rotations', () => {
  const bytes = ownedArt(
    Array.from({ length: 8 }, (_, rotation) => ({ width: 1, height: 1, payload: [rotation] })),
    [0],
    2,
  )
  const decoded = art.parseArt(bytes, 'owned/rotations.ART')
  assert.equal(decoded.storedRotations, 8)
  assert.equal(decoded.header.flags, 2)
  assert.equal(decoded.header.framesPerRotation, 1)
  assert.deepEqual(
    decoded.frames.map(value => [value.rotation, value.frame, ...value.indices]),
    Array.from({ length: 8 }, (_, rotation) => [rotation, 0, rotation]),
  )
  assert.deepEqual(sourceBytes(decoded), bytes)
  bytes.writeUInt32LE(32, 8)
  expectError(bytes, 'ART_UNSUPPORTED', /32-bpp/)
})

test('RLE expands literal and repeated runs while retaining compressed source bytes', () => {
  const bytes = ownedArt([{ width: 6, height: 1, payload: [0x82, 1, 2, 4, 7] }]),
    decoded = art.parseArt(bytes, 'owned/rle.ART')
  assert.equal(decoded.frames[0].encoding, 'rle')
  assert.deepEqual([...decoded.frames[0].indices], [1, 2, 7, 7, 7, 7])
  assert.deepEqual([...decoded.frames[0].encodedPixels], [0x82, 1, 2, 4, 7])
  assert.deepEqual(sourceBytes(decoded), bytes)
})

test('action-frame metadata is preserved even when outside the physically stored frame range', () => {
  const bytes = ownedArt([rawFrame])
  bytes.writeUInt32LE(4, 28)
  assert.equal(art.parseArt(bytes, 'owned/action-metadata.ART').header.actionFrame, 4)
  bytes.writeInt32LE(-1, 28)
  bytes.writeInt32LE(-7, 4)
  const decoded = art.parseArt(bytes, 'owned/signed-metadata.ART')
  assert.equal(decoded.header.actionFrame, -1)
  assert.equal(decoded.header.fps, -7)
  assert.equal(decoded.header.rawWords[7], 0xffffffff)
  assert.deepEqual(sourceBytes(decoded), bytes)
})

test('truncated headers, palettes, frame tables and payloads fail with contextual byte offsets', () => {
  const bytes = ownedArt([rawFrame])
  for (const cut of [0, 131, 132, 1155, 1156, 1183, bytes.length - 1])
    expectError(bytes.subarray(0, cut), 'ART_TRUNCATED', /Truncated/)
  expectError(Buffer.concat([bytes, Buffer.from([0])]), 'ART_UNSUPPORTED', /Unclassified trailing/)
})

test('opaque trailing data requires explicit preservation and round-trips with its exact boundary and digest', () => {
  const prefix = ownedArt([{ width: 6, height: 1, payload: [0x82, 1, 2, 4, 7] }], [0, 2, 3])
  const opaque = Buffer.from([0, 255, 128, 1, 0, 17, 99, 255]),
    bytes = Buffer.concat([prefix, opaque])
  for (const options of [{}, { trailingData: 'reject' as const }]) {
    assert.throws(
      () => art.parseArt(bytes, 'owned/opaque.ART', options),
      (error: unknown) => {
        assert.ok(error instanceof art.ArtDecodeError)
        assert.equal(error.code, 'ART_UNSUPPORTED')
        assert.equal(error.context.offset, prefix.length)
        assert.equal(error.context.operation, 'record boundary')
        return true
      },
    )
  }
  const decoded = art.parseArt(bytes, 'owned/opaque.ART', { trailingData: 'preserve' })
  assert.ok(decoded.trailer)
  assert.equal(decoded.trailer.sourceOffset, prefix.length)
  assert.equal(decoded.trailer.byteLength, opaque.length)
  assert.equal(decoded.trailer.sha256, crypto.createHash('sha256').update(opaque).digest('hex'))
  assert.deepEqual(Buffer.from(decoded.trailer.bytes), opaque)
  assert.deepEqual(sourceBytes(decoded), bytes, 'Preserving unclassified bytes makes the entire record lossless')
  assert.equal(decoded.sha256, crypto.createHash('sha256').update(bytes).digest('hex'))
  assert.equal(decoded.byteLength, bytes.length)
  const strictPrefix = art.parseArt(prefix, 'owned/prefix.ART')
  assert.deepEqual(decoded.frames, strictPrefix.frames, 'No trailer bytes become frame pixels')
  assert.deepEqual(decoded.palettes, strictPrefix.palettes)
  bytes.fill(0)
  assert.deepEqual(Buffer.from(decoded.trailer.bytes), opaque, 'Opaque output owns a copy independent of caller memory')
  assert.deepEqual([...decoded.frames[0].indices], [1, 2, 7, 7, 7, 7])
})

test('preserve policy without a trailer has the same decoded result as strict mode', () => {
  const bytes = ownedArt([rawFrame]),
    strict = art.parseArt(bytes, 'owned/no-trailer.ART')
  assert.equal(strict.trailer, null)
  assert.deepEqual(art.parseArt(bytes, 'owned/no-trailer.ART', { trailingData: 'preserve' }), strict)
  assert.deepEqual(art.parseArt(bytes, 'owned/no-trailer.ART', { trailingData: 'reject' }), strict)
  assert.deepEqual(art.parseArt(bytes, 'owned/no-trailer.ART', { trailingData: undefined }), strict)
})

test('invalid decode options and trailing-data policies reject explicitly', () => {
  const bytes = ownedArt([rawFrame])
  for (const options of [
    null,
    [],
    1,
    'preserve',
    () => {},
    new Date(),
    { extra: true },
    { trailingData: true },
    { trailingData: null },
    { trailingData: 'ignore' },
    { [Symbol('trailingData')]: 'preserve' },
    Object.create({ trailingData: 'preserve' }),
  ]) {
    assert.throws(
      () => art.parseArt(bytes, 'owned/options.ART', options as import('../src/art/BinaryArt.cjs').ArtDecodeOptions),
      (error: unknown) => {
        assert.ok(error instanceof art.ArtDecodeError)
        assert.equal(error.code, 'ART_INVALID')
        assert.equal(error.context.operation, 'decode options')
        return true
      },
    )
  }
})

test('preservation never relaxes declared frame, RLE or allocation bounds', () => {
  const malformed: [Buffer, import('../src/art/BinaryArt.cjs').ArtDecodeErrorCode, RegExp][] = [
    [ownedArt([{ width: 3, height: 1, payload: [0, 5] }]), 'ART_INVALID', /Zero-length RLE/],
    [ownedArt([{ width: 5, height: 1, payload: [0x83, 1] }]), 'ART_TRUNCATED', /literal/],
    [ownedArt([{ width: 3, height: 1, payload: [3] }]), 'ART_TRUNCATED', /repeat/],
    [ownedArt([{ width: 3, height: 1, payload: [4, 7] }]), 'ART_INVALID', /exceeds frame/],
    [ownedArt([{ width: 3, height: 1, payload: [1, 7] }]), 'ART_INVALID', /does not fill/],
    [ownedArt([{ width: 8192, height: 8192, payload: [1] }]), 'ART_LIMIT', /pixel count/],
  ]
  for (const [prefix, code, message] of malformed) {
    assert.throws(
      () =>
        art.parseArt(Buffer.concat([prefix, Buffer.from([255, 0, 99])]), 'owned/invalid-with-tail.ART', {
          trailingData: 'preserve',
        }),
      (error: unknown) => {
        assert.ok(error instanceof art.ArtDecodeError)
        assert.equal(error.code, code)
        assert.match(error.message, message)
        return true
      },
    )
  }
  const truncated = ownedArt([rawFrame])
  truncated.writeUInt32LE(0xffffffff, 132 + 1024 + 8)
  assert.throws(() => art.parseArt(truncated, 'owned/stored-size.ART', { trailingData: 'preserve' }), {
    code: 'ART_TRUNCATED',
  })
  const unknownFlags = ownedArt([rawFrame])
  unknownFlags.writeUInt32LE(0x80000001, 0)
  assert.throws(() => art.parseArt(unknownFlags, 'owned/flags.ART', { trailingData: 'preserve' }), {
    code: 'ART_UNSUPPORTED',
  })
  const oversized = Buffer.allocUnsafe(art.ART_DECODE_LIMITS.maxFileBytes + 1)
  assert.throws(
    () => art.parseArt(oversized, 'owned/oversized-with-tail.ART', { trailingData: 'preserve' }),
    (error: unknown) => {
      assert.ok(error instanceof art.ArtDecodeError)
      assert.equal(error.code, 'ART_LIMIT')
      assert.equal(error.context.operation, 'input')
      return true
    },
  )
})

test('zero runs, literal/repeat truncation, output overflow and incomplete RLE output reject', () => {
  for (const payload of [
    [0, 5],
    [128, 5],
  ])
    expectError(ownedArt([{ width: 3, height: 1, payload }]), 'ART_INVALID', /Zero-length RLE/)
  expectError(ownedArt([{ width: 5, height: 1, payload: [0x83, 1] }]), 'ART_TRUNCATED', /literal/)
  expectError(ownedArt([{ width: 3, height: 1, payload: [3] }]), 'ART_TRUNCATED', /repeat/)
  expectError(ownedArt([{ width: 3, height: 1, payload: [4, 7] }]), 'ART_INVALID', /exceeds frame/)
  expectError(ownedArt([{ width: 3, height: 1, payload: [1, 7] }]), 'ART_INVALID', /does not fill/)
})

test('unknown format flags and missing palettes reject without discarding their diagnostic identity', () => {
  const bytes = ownedArt([rawFrame])
  bytes.writeUInt32LE(0x80000001, 0)
  assert.throws(
    () => art.parseArt(bytes, 'owned/unknown-flags.ART'),
    (error: unknown) => {
      assert.ok(error instanceof art.ArtDecodeError)
      assert.equal(error.code, 'ART_UNSUPPORTED')
      assert.equal(error.context.flags, 0x80000001)
      return true
    },
  )
  expectError(ownedArt([rawFrame], []), 'ART_INVALID', /No palettes/)
})

test('bad counts, dimensions, stored sizes and aggregate expansion are bounded before pixel allocation', () => {
  const frameOffset = 132 + 1024
  const changed = (offset: number, value: number) => {
    const bytes = ownedArt([rawFrame])
    bytes.writeUInt32LE(value, offset)
    return bytes
  }
  expectError(changed(32, 0), 'ART_INVALID', /count must be positive/)
  expectError(changed(32, 0xffffffff), 'ART_INVALID', /count must be positive/)
  expectError(changed(32, 0x7fffffff), 'ART_LIMIT', /Frame count/)
  expectError(changed(frameOffset, 0), 'ART_INVALID', /dimensions must be positive/)
  expectError(changed(frameOffset + 4, 0), 'ART_INVALID', /dimensions must be positive/)
  expectError(changed(frameOffset, 0xffffffff), 'ART_LIMIT', /dimension exceeds/)
  expectError(changed(frameOffset + 8, 0), 'ART_INVALID', /no encoded pixels/)
  expectError(changed(frameOffset + 8, 0xffffffff), 'ART_TRUNCATED', /payload/)
  const tooManyPixels = ownedArt([{ width: 8192, height: 8192, payload: [1] }])
  expectError(tooManyPixels, 'ART_LIMIT', /pixel count exceeds/)
  const expanded = ownedArt(Array.from({ length: 5 }, () => ({ width: 4096, height: 4096, payload: [1] })))
  expectError(expanded, 'ART_LIMIT', /Aggregate decoded/)
})

test('five local original ART witnesses retain every palette and match independently audited index hashes', async t => {
  const root = path.resolve(__dirname, '../../../../'),
    archivePath = path.join(root, 'local-data/unpacked_data.zip')
  const auditPath = path.join(root, 'local-data/research/original-headers/art-check.json')
  try {
    await fs.access(archivePath)
    await fs.access(auditPath)
  } catch {
    t.skip('Private original artwork/audit is unavailable')
    return
  }
  const samples = (
    JSON.parse(await fs.readFile(auditPath, 'utf8')) as {
      samples: {
        entry: string
        sha256: string
        paletteSlots: number[]
        decodedIndexSha256: string
        frameCount: number
        decodedPixels: number
      }[]
    }
  ).samples
  assert.equal(samples.length, 5)
  const zip = new StreamZip.async({ file: archivePath })
  t.after(() => zip.close())
  for (const sample of samples) {
    const bytes = await zip.entryData(sample.entry),
      decoded = art.parseArt(bytes, sample.entry)
    assert.equal(decoded.sha256, sample.sha256)
    assert.equal(decoded.frames.length, sample.frameCount)
    assert.equal(decoded.decodedBytes, sample.decodedPixels)
    assert.deepEqual(
      decoded.palettes.map(value => value.slot),
      sample.paletteSlots,
    )
    const indices = crypto.createHash('sha256')
    for (const frame of decoded.frames) indices.update(frame.indices)
    assert.equal(indices.digest('hex'), sample.decodedIndexSha256)
    assert.deepEqual(
      sourceBytes(decoded),
      bytes,
      'All source words, palette slots and encoded payloads round-trip exactly',
    )
  }
})

test('local original sparse palette witness keeps slots0,2,3 and exact source bytes', async t => {
  const archivePath = path.resolve(__dirname, '../../../../local-data/unpacked_data.zip')
  try {
    await fs.access(archivePath)
  } catch {
    t.skip('Private original artwork is unavailable')
    return
  }
  const zip = new StreamZip.async({ file: archivePath })
  t.after(() => zip.close())
  const entry = 'art/critter/hgm/hgmuwxna.ART',
    bytes = await zip.entryData(entry),
    decoded = art.parseArt(bytes, entry)
  assert.deepEqual(
    decoded.palettes.map(palette => palette.slot),
    [0, 2, 3],
  )
  assert.equal(decoded.header.palettePresenceWords[1], 0)
  assert.deepEqual(sourceBytes(decoded), bytes)
})
