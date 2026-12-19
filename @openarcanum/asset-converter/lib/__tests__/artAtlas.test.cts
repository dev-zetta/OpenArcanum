const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const zlib = require('node:zlib') as typeof import('node:zlib')
const crypto = require('node:crypto') as typeof import('node:crypto')
const atlas = require('../../dist/src/art/ArtAtlas.cjs') as typeof import('../../dist/src/art/ArtAtlas.cjs')
const binary = require('../../dist/src/art/BinaryArt.cjs') as typeof import('../../dist/src/art/BinaryArt.cjs')
type Sheet = import('../src/art/ArtAtlas.cjs').ArtAtlasSheet

interface OwnedFrame {
  width: number
  height: number
  payload: Uint8Array
  hotspot?: [number, number]
  motion?: [number, number]
}
function repeated(pixels: number, value = 1): Buffer {
  const bytes = Buffer.alloc(Math.ceil(pixels / 127) * 2)
  let remaining = pixels
  for (let at = 0; at < bytes.length; at += 2) {
    const count = Math.min(127, remaining)
    bytes[at] = count
    bytes[at + 1] = value
    remaining -= count
  }
  return bytes
}
function ownedArt(frames: OwnedFrame[], slots = [0], flags = 1): Buffer {
  const header = Buffer.alloc(132),
    rotations = flags & 1 ? 1 : 8
  assert.equal(frames.length % rotations, 0)
  header.writeUInt32LE(flags, 0)
  header.writeUInt32LE(8, 4)
  header.writeUInt32LE(8, 8)
  for (const slot of slots) header.writeUInt32LE(slot + 1, 12 + slot * 4)
  header.writeUInt32LE(frames.length / rotations, 32)
  const palettes = slots.map(slot => {
    const bytes = Buffer.alloc(1024)
    for (let index = 0; index < 256; index++)
      bytes.writeUInt32LE(
        (0x99000000 |
          (((index + slot * 17) & 255) << 16) |
          (((index * 3 + slot * 11) & 255) << 8) |
          ((index * 5 + slot * 7) & 255)) >>>
          0,
        index * 4,
      )
    bytes.writeUInt32LE(0xd000ff00, 0)
    bytes.writeUInt32LE(0xe000ff00, 7 * 4)
    bytes.writeUInt32LE(slot === 0 ? 0xa0112233 : slot === 2 ? 0xaa556677 : 0x00aabbcc, 4)
    return bytes
  })
  const headers = frames.map(frame => {
    const bytes = Buffer.alloc(28),
      hotspot = frame.hotspot || [0, 0],
      motion = frame.motion || [0, 0]
    bytes.writeUInt32LE(frame.width, 0)
    bytes.writeUInt32LE(frame.height, 4)
    bytes.writeUInt32LE(frame.payload.length, 8)
    bytes.writeInt32LE(hotspot[0], 12)
    bytes.writeInt32LE(hotspot[1], 16)
    bytes.writeInt32LE(motion[0], 20)
    bytes.writeInt32LE(motion[1], 24)
    return bytes
  })
  return Buffer.concat([header, ...palettes, ...headers, ...frames.map(frame => Buffer.from(frame.payload))])
}
function readPng(sheet: Sheet) {
  const bytes = Buffer.from(sheet.png)
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  const chunks = new Map<string, Buffer[]>(),
    names = []
  let offset = 8
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset),
      name = bytes.toString('ascii', offset + 4, offset + 8)
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    assert.equal(
      zlib.crc32(bytes.subarray(offset + 4, offset + 8 + length)),
      bytes.readUInt32BE(offset + 8 + length),
      name,
    )
    chunks.set(name, [...(chunks.get(name) || []), data])
    names.push(name)
    offset += length + 12
  }
  assert.equal(offset, bytes.length)
  assert.deepEqual(names, ['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'])
  const header = chunks.get('IHDR')![0],
    palette = chunks.get('PLTE')![0],
    alpha = chunks.get('tRNS')![0]
  const width = header.readUInt32BE(0),
    height = header.readUInt32BE(4)
  assert.deepEqual([...header.subarray(8)], [8, 3, 0, 0, 0])
  assert.equal(palette.length, 768)
  assert.equal(alpha.length, 256)
  const rows = zlib.inflateSync(Buffer.concat(chunks.get('IDAT')!))
  assert.equal(rows.length, (width + 1) * height)
  for (let y = 0; y < height; y++) assert.equal(rows[y * (width + 1)], 0)
  return {
    width,
    height,
    chunks,
    rows,
    index: (x: number, y: number) => rows[y * (width + 1) + 1 + x],
    rgba(x: number, y: number) {
      const index = rows[y * (width + 1) + 1 + x]
      return [...palette.subarray(index * 3, index * 3 + 3), alpha[index]]
    },
  }
}
function expectAtlasError(bytes: Buffer, code: import('../src/art/ArtAtlas.cjs').ArtAtlasErrorCode, message: RegExp) {
  assert.throws(
    () => atlas.buildArtAtlases(bytes, 'owned/bounded.ART', 'Critter/Owned/Test'),
    (error: unknown) => {
      assert.ok(error instanceof atlas.ArtAtlasError)
      assert.equal(error.code, code)
      assert.match(error.message, message)
      assert.equal(error.context.sourceEntry, 'owned/bounded.ART')
      return true
    },
  )
}

test('indexed PNG exports every sparse palette with exact source indices, opaque colors and transparent index0', () => {
  const bytes = ownedArt([{ width: 4, height: 1, payload: Uint8Array.from([0, 1, 7, 255]) }], [0, 2, 3])
  const result = atlas.buildArtAtlases(bytes, 'owned/colors.ART', 'Critter/Owned/Test')
  assert.deepEqual(result.meta.paletteSlots, [0, 2, 3])
  assert.equal(result.meta.imageExtension, 'png')
  assert.deepEqual(
    result.sheets.map(sheet => [sheet.paletteSlot, sheet.direction]),
    [
      [0, 'North'],
      [2, 'North'],
      [3, 'North'],
    ],
  )
  const colors = [
    [17, 34, 51, 255],
    [85, 102, 119, 255],
    [170, 187, 204, 255],
  ]
  for (const [ordinal, sheet] of result.sheets.entries()) {
    const png = readPng(sheet),
      frame = sheet.stage.frames[`Critter/Owned/Test/${sheet.paletteSlot}/North/0`].frame
    assert.deepEqual(
      Array.from({ length: 4 }, (_, x) => png.index(frame.x + x, frame.y)),
      [0, 1, 7, 255],
    )
    assert.deepEqual(png.rgba(frame.x, frame.y), [0, 255, 0, 0])
    assert.deepEqual(png.rgba(frame.x + 1, frame.y), colors[ordinal])
    assert.deepEqual(
      png.rgba(frame.x + 2, frame.y),
      [0, 255, 0, 255],
      'An opaque index sharing index0 RGB remains opaque',
    )
  }
  assert.deepEqual(
    readPng(result.sheets[0]).chunks.get('IDAT'),
    readPng(result.sheets[2]).chunks.get('IDAT'),
    'Palette copies share encoded index data',
  )
  assert.equal(result.source.sha256, crypto.createHash('sha256').update(bytes).digest('hex'))
})

test('stage geometry retains each frame size and signed hotspot/motion without trimming or rotation', () => {
  const result = atlas.buildArtAtlases(
    ownedArt([
      { width: 3, height: 2, payload: repeated(6, 4), hotspot: [-95, 80], motion: [7, -4] },
      { width: 1, height: 3, payload: repeated(3, 5), hotspot: [1000, -3], motion: [-8, 9] },
    ]),
    'owned/geometry.ART',
    'Scenery/Owned/Geometry',
  )
  const sheet = result.sheets[0],
    values = Object.values(sheet.stage.frames),
    png = readPng(sheet)
  assert.deepEqual(
    values.map(value => value.center),
    [
      { x: -95, y: 80 },
      { x: 1000, y: -3 },
    ],
  )
  assert.deepEqual(
    values.map(value => value.delta),
    [
      { x: 7, y: -4 },
      { x: -8, y: 9 },
    ],
  )
  assert.deepEqual(
    values.map(value => value.sourceSize),
    [
      { w: 3, h: 2 },
      { w: 1, h: 3 },
    ],
  )
  for (const [index, value] of values.entries()) {
    assert.equal(value.trimmed, false)
    assert.equal(value.rotated, false)
    for (let y = 0; y < value.frame.h; y++)
      for (let x = 0; x < value.frame.w; x++) assert.equal(png.index(value.frame.x + x, value.frame.y + y), index + 4)
  }
  assert.deepEqual(sheet.stage.meta.size, { w: png.width, h: png.height })
})

test('multi-rotation exports use original direction order and keep one-past action metadata', () => {
  const bytes = ownedArt(
    Array.from({ length: 8 }, (_, rotation) => ({ width: 1, height: 1, payload: Uint8Array.from([rotation + 1]) })),
    [0, 2],
    2,
  )
  bytes.writeInt32LE(1, 28)
  const result = atlas.buildArtAtlases(bytes, 'owned/directions.ART', 'Monster/Owned/Turn')
  assert.equal(result.meta.animated, true)
  assert.equal(result.meta.frameRate, 8)
  assert.equal(result.meta.triggerFrame, 1)
  assert.equal(result.meta.frameCount, 1)
  assert.equal(result.meta.stageCount, 8)
  assert.deepEqual(
    result.sheets.slice(0, 8).map(sheet => sheet.direction),
    [...atlas.ART_ATLAS_DIRECTIONS],
  )
  assert.deepEqual(
    result.sheets.slice(8).map(sheet => sheet.direction),
    [...atlas.ART_ATLAS_DIRECTIONS],
  )
  for (const [index, sheet] of result.sheets.entries()) {
    const frame = Object.values(sheet.stage.frames)[0].frame
    assert.equal(readPng(sheet).index(frame.x, frame.y), (index % 8) + 1)
  }
})

test('fixed inputs produce byte-identical PNGs, frame placement and metadata', () => {
  const bytes = ownedArt(
    [
      { width: 5, height: 3, payload: repeated(15, 2) },
      { width: 2, height: 2, payload: repeated(4, 3) },
    ],
    [0, 3],
  )
  const first = atlas.buildArtAtlases(bytes, 'owned/deterministic.ART', 'Item/Owned/Art')
  const second = atlas.buildArtAtlases(bytes, 'owned/deterministic.ART', 'Item/Owned/Art')
  assert.deepEqual(first, second)
  assert.deepEqual([...bytes.subarray(0, 4)], [1, 0, 0, 0], 'Input is not modified')
})

test('opaque preserved trailers change source provenance but leave every atlas pixel and placement identical', () => {
  const prefix = ownedArt(
    Array.from({ length: 8 }, (_, rotation) => ({
      width: 6,
      height: 2,
      payload: repeated(12, rotation + 1),
      hotspot: [-3, rotation],
      motion: [rotation, -2],
    })),
    [0, 2, 3],
    2,
  )
  const opaque = Buffer.from([255, 0, 128, 55, 99, 0]),
    bytes = Buffer.concat([prefix, opaque])
  const strict = atlas.buildArtAtlases(prefix, 'owned/opaque-atlas.ART', 'Critter/Owned/Opaque')
  assert.equal(strict.trailer, null)
  assert.equal(Object.hasOwn(strict.source, 'trailingData'), false)
  assert.deepEqual(
    atlas.buildArtAtlases(prefix, 'owned/opaque-atlas.ART', 'Critter/Owned/Opaque', { trailingData: 'preserve' }),
    strict,
    'No-tail output does not gain preservation provenance',
  )
  assert.throws(() => atlas.buildArtAtlases(bytes, 'owned/opaque-atlas.ART', 'Critter/Owned/Opaque'), {
    code: 'ART_UNSUPPORTED',
  })
  const preserved = atlas.buildArtAtlases(bytes, 'owned/opaque-atlas.ART', 'Critter/Owned/Opaque', {
    trailingData: 'preserve',
  })
  assert.deepEqual(
    preserved.sheets,
    strict.sheets,
    'All palette and rotation PNGs and frame maps remain byte-identical',
  )
  assert.deepEqual(preserved.meta, strict.meta)
  assert.ok(preserved.trailer)
  assert.deepEqual(preserved.source.trailingData, {
    policy: 'preserve',
    sourceOffset: prefix.length,
    byteLength: opaque.length,
    sha256: crypto.createHash('sha256').update(opaque).digest('hex'),
  })
  assert.deepEqual(Buffer.from(preserved.trailer.bytes), opaque)
  assert.equal(preserved.trailer.sourceOffset, prefix.length)
  assert.equal(preserved.source.sha256, crypto.createHash('sha256').update(bytes).digest('hex'))
  assert.equal(preserved.source.byteLength, bytes.length)
  bytes.fill(0)
  assert.deepEqual(Buffer.from(preserved.trailer.bytes), opaque)
  assert.deepEqual(preserved.sheets, strict.sheets)
})

test('atlas preservation passes strict options and malformed pixel validation through to the decoder', () => {
  const malformed = ownedArt([{ width: 6, height: 1, payload: Buffer.from([0x84, 1]) }])
  assert.throws(
    () =>
      atlas.buildArtAtlases(
        Buffer.concat([malformed, Buffer.from([2, 3, 4])]),
        'owned/truncated-rle-with-tail.ART',
        'Owned/Art',
        { trailingData: 'preserve' },
      ),
    (error: unknown) => {
      assert.ok(error instanceof binary.ArtDecodeError)
      assert.equal(error.code, 'ART_TRUNCATED')
      assert.equal(error.context.operation, 'RLE pixels')
      return true
    },
  )
  const valid = ownedArt([{ width: 1, height: 1, payload: Buffer.from([1]) }])
  assert.throws(
    () =>
      atlas.buildArtAtlases(valid, 'owned/options.ART', 'Owned/Art', {
        trailingData: 'ignore',
      } as unknown as import('../src/art/BinaryArt.cjs').ArtDecodeOptions),
    { code: 'ART_INVALID' },
  )
})

test('explicit missing-palette fallback records slot zero without duplicating sparse palette atlases', () => {
  const bytes = ownedArt(
    Array.from({ length: 8 }, (_, rotation) => ({
      width: 2,
      height: 1,
      payload: Buffer.from([rotation, rotation + 1]),
    })),
    [0, 2, 3],
    2,
  )
  const strict = atlas.buildArtAtlases(bytes, 'owned/sparse-fallback.ART', 'Critter/Owned/Sparse')
  assert.equal(Object.hasOwn(strict.meta, 'paletteFallback'), false)
  assert.deepEqual(
    atlas.buildArtAtlases(bytes, 'owned/sparse-fallback.ART', 'Critter/Owned/Sparse', { missingPalette: 'reject' }),
    strict,
  )
  const projected = atlas.buildArtAtlases(bytes, 'owned/sparse-fallback.ART', 'Critter/Owned/Sparse', {
    missingPalette: 'fallback-zero',
  })
  assert.deepEqual(projected.meta, { ...strict.meta, paletteFallback: 'zero' })
  assert.deepEqual(projected.source, strict.source)
  assert.deepEqual(projected.sheets, strict.sheets, 'Fallback is metadata, never a copied or renumbered PNG')
  assert.deepEqual(projected.meta.paletteSlots, [0, 2, 3])
  assert.equal(projected.sheets.length, 24)
  assert.equal(
    projected.sheets.some(sheet => sheet.paletteSlot === 1),
    false,
  )
})

test('full-palette fallback is inert and sparse fallback never substitutes a nonzero first stored slot', () => {
  const frame = { width: 1, height: 1, payload: Buffer.from([1]) }
  const all = ownedArt([frame], [0, 1, 2, 3])
  const strict = atlas.buildArtAtlases(all, 'owned/full-palettes.ART', 'Owned/Full')
  assert.deepEqual(
    atlas.buildArtAtlases(all, 'owned/full-palettes.ART', 'Owned/Full', { missingPalette: 'fallback-zero' }),
    strict,
  )
  for (const slots of [[2], [1, 2, 3]]) {
    const sparse = ownedArt([frame], slots)
    assert.deepEqual(atlas.buildArtAtlases(sparse, 'owned/no-zero.ART', 'Owned/NoZero').meta.paletteSlots, slots)
    assert.throws(
      () => atlas.buildArtAtlases(sparse, 'owned/no-zero.ART', 'Owned/NoZero', { missingPalette: 'fallback-zero' }),
      (error: unknown) => {
        assert.ok(error instanceof atlas.ArtAtlasError)
        assert.equal(error.code, 'ART_ATLAS_UNSUPPORTED')
        assert.match(error.message, /requires stored palette slot 0/)
        return true
      },
    )
  }
})

test('atlas policies validate their bounded shape and forward only binary decode options', () => {
  const prefix = ownedArt([{ width: 2, height: 1, payload: Buffer.from([1, 2]) }], [0, 3])
  const bytes = Buffer.concat([prefix, Buffer.from([17, 99, 0])])
  const result = atlas.buildArtAtlases(bytes, 'owned/both-policies.ART', 'Owned/Both', {
    trailingData: 'preserve',
    missingPalette: 'fallback-zero',
  })
  assert.equal(result.meta.paletteFallback, 'zero')
  assert.equal(result.trailer?.sourceOffset, prefix.length)
  assert.throws(
    () =>
      binary.parseArt(prefix, 'owned/decoder-policy.ART', {
        missingPalette: 'fallback-zero',
      } as unknown as import('../src/art/BinaryArt.cjs').ArtDecodeOptions),
    { code: 'ART_INVALID' },
  )
  for (const options of [
    null,
    [],
    1,
    'fallback-zero',
    new Date(),
    { extra: true },
    { missingPalette: null },
    { missingPalette: true },
    { missingPalette: 'first' },
    { missingPalette: 'zero' },
    { missingPalette: 'fallback-zero', trailingData: 'ignore' },
    { [Symbol('missingPalette')]: 'fallback-zero' },
    Object.create({ missingPalette: 'fallback-zero' }),
  ]) {
    assert.throws(
      () =>
        atlas.buildArtAtlases(
          prefix,
          'owned/options.ART',
          'Owned/Art',
          options as import('../src/art/ArtAtlas.cjs').ArtAtlasOptions,
        ),
      { code: 'ART_INVALID' },
    )
  }
})

test('real rectangle packing avoids max-size uniform-cell explosion and leaves gutters transparent', () => {
  const frames = Array.from({ length: 200 }, () => [
    { width: 1000, height: 1, payload: repeated(1000, 3) },
    { width: 1, height: 1000, payload: repeated(1000, 5) },
  ]).flat()
  const result = atlas.buildArtAtlases(ownedArt(frames), 'owned/unequal.ART', 'EyeCandy/Owned/Mixed'),
    sheet = result.sheets[0]
  const size = sheet.stage.meta.size
  assert.ok(size.w * size.h < 2 * 1024 * 1024, '400 max-size cells would incorrectly request400 million pixels')
  const png = readPng(sheet),
    occupied = new Set<number>()
  for (const value of Object.values(sheet.stage.frames)) {
    for (let y = 0; y < value.frame.h; y++)
      for (let x = 0; x < value.frame.w; x++) occupied.add((value.frame.y + y) * png.width + value.frame.x + x)
  }
  assert.equal(occupied.size, 400000, 'Packed source rectangles never overlap')
  let empty = 0
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++)
      if (!occupied.has(y * png.width + x)) {
        assert.equal(png.index(x, y), 0)
        empty++
      }
  assert.ok(empty > 0)
})

test('malformed binary inputs and unsafe resource paths fail before publication', () => {
  const bytes = ownedArt([{ width: 1, height: 1, payload: Uint8Array.from([1]) }])
  assert.throws(
    () => atlas.buildArtAtlases(bytes.subarray(0, 130), 'owned/truncated.ART', 'Owned/Art'),
    binary.ArtDecodeError,
  )
  for (const invalid of ['', '/', '../Art', 'A/../B', '/absolute', 'A//B', 'A/./B', 'A\\B', 'C:/Art', 'A\0B', 'A/']) {
    assert.throws(() => atlas.buildArtAtlases(bytes, 'owned/path.ART', invalid), { code: 'ART_ATLAS_PATH' })
  }
  const negativeRate = Buffer.from(bytes)
  negativeRate.writeInt32LE(-1, 4)
  expectAtlasError(negativeRate, 'ART_ATLAS_UNSUPPORTED', /Negative playback metadata/)
  const negativeAction = Buffer.from(bytes)
  negativeAction.writeInt32LE(-1, 28)
  expectAtlasError(negativeAction, 'ART_ATLAS_UNSUPPORTED', /Negative playback metadata/)
})

test('oversized frames, impossible bounded packing and palette-expanded budgets reject before canvas creation', () => {
  expectAtlasError(
    ownedArt([{ width: 4097, height: 1, payload: repeated(4097) }]),
    'ART_ATLAS_LIMIT',
    /dimension limit/,
  )
  expectAtlasError(
    ownedArt([
      { width: 4096, height: 1, payload: repeated(4096) },
      { width: 1, height: 4096, payload: repeated(4096) },
    ]),
    'ART_ATLAS_LIMIT',
    /cannot fit/,
  )
  const frames = Array.from({ length: 8 }, () => ({ width: 2048, height: 2048, payload: repeated(2048 * 2048) }))
  expectAtlasError(ownedArt(frames, [0, 1, 2, 3], 0), 'ART_ATLAS_LIMIT', /Aggregate palette/)
})
