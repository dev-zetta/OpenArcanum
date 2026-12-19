// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored TMI/SEC/BMP bytes; no retail assets or native execution.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../dist-types/server/authority/OriginalTownmapContent')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalTownmapContent';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-townmap.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (raw: Uint8Array) => createHash('sha256').update(raw).digest('hex')
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
function tmi(
  settings: { id?: number; width?: number; height?: number; columns?: number; rows?: number; scale?: number } = {},
) {
  const words = [
    2,
    0x1020304,
    settings.id ?? 31,
    settings.width ?? 1280,
    settings.height ?? 640,
    settings.columns ?? 10,
    settings.rows ?? 10,
    0xaabbccdd,
    300,
    200,
    settings.scale ?? 0x3e800000,
    0x87654321,
  ]
  const raw = Buffer.alloc(48)
  words.forEach((word, index) => raw.writeUInt32LE(word >>> 0, index * 4))
  return raw
}
function sector(id = 31, marker = 0xaa0003) {
  const raw = Buffer.alloc(
    4 +
      4096 * 4 +
      4 +
      4 +
      (marker >= 0xaa0001 ? 4 : 0) +
      (marker >= 0xaa0002 ? 12 : 0) +
      (marker >= 0xaa0003 ? 24 : 0) +
      4,
  )
  let offset = 4 + 4096 * 4
  raw.writeUInt32LE(1, offset)
  offset += 4
  raw.writeUInt32LE(marker, offset)
  offset += 4
  if (marker >= 0xaa0001) offset += 4
  if (marker >= 0xaa0002) {
    raw.writeUInt32LE(0x12345678, offset)
    raw.writeUInt32LE(0x44332211, offset + 4)
    raw.writeInt32LE(-7, offset + 8)
    offset += 12
  }
  if (marker >= 0xaa0003) {
    ;[id, -3, 19, 0x80000001, -1, 8].forEach((word, index) => raw.writeUInt32LE(word >>> 0, offset + index * 4))
  }
  return raw
}
function bmp(width = 32, height = 16) {
  const stride = Math.ceil((width * 24) / 32) * 4,
    raw = Buffer.alloc(54 + stride * Math.abs(height))
  raw.write('BM')
  raw.writeUInt32LE(raw.length, 2)
  raw.writeUInt32LE(54, 10)
  raw.writeUInt32LE(40, 14)
  raw.writeInt32LE(width, 18)
  raw.writeInt32LE(height, 22)
  raw.writeUInt16LE(1, 26)
  raw.writeUInt16LE(24, 28)
  raw.writeUInt32LE(stride * Math.abs(height), 34)
  return raw
}
function fixture(settings: { id?: number; cacheId?: number; marker?: number; tiles?: boolean; mes?: string } = {}) {
  const files = new Map<string, Buffer>(),
    put = (name: string, sourceEntry: string, raw: Buffer) => {
      files.set(name, raw)
      return { path: name, sourceEntry, sha256: hash(raw) }
    }
  const id = settings.id ?? 31,
    townmapMes = put(
      'Original/Townmaps/townmap.mes',
      'rules/townmap.mes',
      Buffer.from(
        settings.mes ?? `// owned catalog\n{0}{<none>}\n{31}{Owned Observatory [w:1]}\n{-31}{Owned Basement [W: 0]}\n`,
        'latin1',
      ),
    )
  const stem = id === -31 ? 'Owned Basement' : 'Owned Observatory'
  const info = put(
    'Original/Townmaps/observatory.tmi',
    `townmap/${stem}/${stem}.tmi`,
    tmi({ id: settings.cacheId ?? id }),
  )
  const sec = put(
    'Original/Townmaps/sector.bin',
    'maps/Owned Town/201326596.sec',
    sector(id, settings.marker ?? 0xaa0003),
  )
  const image = put('Townmap/Owned/000055.bmp', 'townmap/Owned Observatory/Owned Observatory000055.bmp', bmp())
  const document: any = {
    format: 'openarcanum-original-townmaps',
    version: 1,
    profile: 'native-isometric-townmap-v1',
    townmapMes,
    townmaps:
      id === 0
        ? []
        : [{ townmapId: id, tmi: info, ...(settings.tiles ? { tiles: [{ index: 55, bitmap: image }] } : {}) }],
    sectors: [{ mapId: 'Owned Town', sector: sec }],
  }
  return {
    files,
    document,
    info,
    sec,
    image,
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  }
}
const unsupported = (error: unknown) =>
  !!error && typeof error === 'object' && Reflect.get(error, 'code') === 'UNSUPPORTED_ORIGINAL_TOWNMAP_CONTENT'

test('version 2 TMI preserves all 48 bytes, opaque words, cache ID and source span', () => {
  const raw = tmi(),
    original = raw.toString('hex'),
    info = api.parseOriginalTownmapInfo(raw, 'townmap/Owned/Owned.tmi')
  assert.deepEqual([info.width, info.height, info.columns, info.rows, info.nativeCacheMapId], [1280, 640, 10, 10, 31])
  assert.deepEqual(info.center, { x: 300, y: 200 })
  assert.deepEqual(
    [info.opaque04, info.opaque1c, info.opaque2c, info.scale.bits, info.scale.value],
    [0x1020304, 0xaabbccdd, 0x87654321, 0x3e800000, 0.25],
  )
  assert.equal(info.rawHex, original)
  assert.equal(info.sourceSha256, hash(raw))
  assert.deepEqual(info.source, { offset: 0, length: 48 })
  raw.fill(0)
  assert.equal(info.rawHex, original)
  for (const object of [info, info.center, info.scale, info.source]) assert.equal(Object.isFrozen(object), true)
  api.assertOriginalTownmapInfo(info)
  assert.throws(() => api.assertOriginalTownmapInfo({ ...info }), unsupported)
})
test('native isometric projection uses exact center, signed translation and exclusive far edges', () => {
  const info = api.parseOriginalTownmapInfo(tmi())
  assert.deepEqual(api.projectOriginalTownmapCell(info, [300, 200]), { column: 5, row: 5, index: 55 })
  assert.deepEqual(api.projectOriginalTownmapCell(info, [301, 200]), { column: 4, row: 5, index: 54 })
  assert.deepEqual(api.projectOriginalTownmapCell(info, [308, 192]), { column: 0, row: 5, index: 50 })
  assert.deepEqual(api.projectOriginalTownmapCell(info, [292, 192]), { column: 5, row: 0, index: 5 })
  assert.equal(api.projectOriginalTownmapCell(info, [292, 208]), null)
  assert.equal(api.projectOriginalTownmapCell(info, [308, 208]), null)
  assert.equal(api.projectOriginalTownmapCell(info, [0xffffffff, 0xffffffff]), null)
})
test('quarter-scale profile rejects invalid version, size, float, dimensions and oversized grids', () => {
  const badVersion = tmi()
  badVersion.writeInt32LE(1)
  for (const raw of [
    Buffer.alloc(47),
    Buffer.alloc(49),
    badVersion,
    tmi({ scale: 0x3f000000 }),
    tmi({ width: 0 }),
    tmi({ columns: 0 }),
    tmi({ width: 1270 }),
    tmi({ columns: 1048576, rows: 2 }),
  ])
    assert.throws(() => api.parseOriginalTownmapInfo(raw), unsupported)
  const proxy = new Proxy(tmi(), {
    get() {
      throw Error('proxy getter reached')
    },
  })
  assert.throws(() => api.parseOriginalTownmapInfo(proxy), unsupported)
  assert.throws(() => api.projectOriginalTownmapCell(api.parseOriginalTownmapInfo(tmi()), [-1, 2]), unsupported)
})
test('MES names preserve case and raw values while parsing only native lower/upper wait markers', () => {
  const rows = api.parseOriginalTownmapNames(
    Buffer.from('{31}{  Owned Name \t[W: 1]}\n{-2}{Cell [w:0] trailing}\n{0}{<none>}', 'latin1'),
    'rules/townmap.mes',
  )
  assert.deepEqual(
    rows.map(row => [row.id, row.name, row.waitable]),
    [
      [31, '  Owned Name', true],
      [-2, 'Cell', false],
      [0, '<none>', false],
    ],
  )
  assert.equal(rows[0]!.rawValue, '  Owned Name \t[W: 1]')
  assert.equal(Object.isFrozen(rows) && rows.every(Object.isFrozen), true)
  assert.throws(() => api.parseOriginalTownmapNames(Buffer.from('{1}{One}\n{1}{Two}')), unsupported)
  assert.throws(() => api.parseOriginalTownmapNames(Buffer.from('{1}{../escape}')), unsupported)
})
test('source loader exposes compact source geometry and sparse safe asset paths without discovery state', async () => {
  const f = fixture({ tiles: true }),
    content = (await api.loadOriginalTownmapContent(f.document, f.reader))!,
    entry = content.townmap(31)!
  api.assertOriginalTownmapContent(content)
  assert.deepEqual(content.summary, { townmaps: 1, sectors: 1, bitmaps: 1 })
  assert.equal(entry.name, 'Owned Observatory')
  assert.deepEqual(entry.geometry, { width: 1280, height: 640, columns: 10, rows: 10, tileWidth: 32, tileHeight: 16 })
  assert.deepEqual(
    entry.tiles.map(row => [row.index, row.assetPath]),
    [[55, 'asset://Townmap/Owned/000055.bmp']],
  )
  assert.equal(content.townmap(999), null)
  const hit = content.lookup('Owned Town', [200, 300])
  assert.equal(hit.covered, true)
  if (!hit.covered) throw Error('owned source coverage missing')
  assert.equal(hit.townmap === entry, true)
  assert.deepEqual(hit.cell, { column: 5, row: 5, index: 55 })
  assert.deepEqual(hit.sector.sector, { x: 4, y: 3 })
  assert.equal(hit.sector.metadata!.townmapInfo, 31)
  assert.equal(hit.sector.metadata!.source.length, 24)
  const span = hit.sector.metadata!.source
  assert.equal(f.files.get(f.sec.path)!.readInt32LE(span.offset), 31)
  assert.equal(Object.hasOwn(hit.sector, 'groundAids'), false)
  assert.equal(Object.hasOwn(content, 'knownCells'), false)
  const shifted = content.lookup('Owned Town', [200, 301])
  assert.equal(shifted.covered && shifted.cell?.index, 54)
  assert.deepEqual(content.lookup('Owned Town', [300, 200]), { covered: false })
  assert.deepEqual(content.lookup('Other', [200, 300]), { covered: false })
  for (const object of [
    content,
    content.summary,
    content.townmaps,
    entry,
    entry.geometry,
    entry.tiles,
    entry.tiles[0]!,
    content.sectors,
    hit.sector,
    hit.sector.metadata!,
    hit.sector.metadata!.source,
  ])
    assert.equal(Object.isFrozen(object), true)
})
test('covered zero, missing metadata and outside projection remain separate states', async () => {
  const zero = fixture({ id: 0 }),
    content = (await api.loadOriginalTownmapContent(zero.document, zero.reader))!
  const found = content.lookup('Owned Town', [200, 300])
  assert.equal(found.covered, true)
  if (found.covered) {
    assert.equal(found.townmap, null)
    assert.equal(found.cell, null)
  }
  const old = fixture({ id: 0, marker: 0xaa0002 }),
    legacy = (await api.loadOriginalTownmapContent(old.document, old.reader))!
  assert.equal(legacy.sectors[0]!.metadata, null)
  assert.throws(() => legacy.lookup('Owned Town', [200, 300]), /no townmap metadata/)
  const normal = fixture(),
    cap = (await api.loadOriginalTownmapContent(normal.document, normal.reader))!,
    outside = cap.lookup('Owned Town', [208, 292])
  assert.equal(outside.covered, true)
  if (outside.covered) {
    assert.equal(outside.townmap?.id, 31)
    assert.equal(outside.cell, null)
  }
})
test('cache map ID zero is preserved, signed IDs work and mismatched nonzero cache IDs reject', async () => {
  const zero = fixture({ cacheId: 0 }),
    cap = (await api.loadOriginalTownmapContent(zero.document, zero.reader))!
  assert.equal(cap.townmap(31)!.info.nativeCacheMapId, 0)
  const negative = fixture({ id: -31 }),
    other = (await api.loadOriginalTownmapContent(negative.document, negative.reader))!
  assert.equal(other.townmap(-31)!.name, 'Owned Basement')
  const wrong = fixture({ cacheId: 32 })
  await assert.rejects(api.loadOriginalTownmapContent(wrong.document, wrong.reader), /cache map ID differs/)
})
test('identity binds exact sources and metadata survives later mutable supplier changes', async () => {
  const a = fixture(),
    b = fixture(),
    first = (await api.loadOriginalTownmapContent(a.document, a.reader))!,
    second = (await api.loadOriginalTownmapContent(b.document, b.reader))!
  assert.equal(first.identity, second.identity)
  const initial = first.townmap(31)!.info.rawHex
  a.files.get(a.info.path)!.fill(0)
  a.files.get(a.sec.path)!.fill(0)
  assert.equal(first.townmap(31)!.info.rawHex, initial)
  assert.equal(first.lookup('Owned Town', [200, 300]).covered, true)
  assert.throws(() => api.assertOriginalTownmapContent({ ...first }), unsupported)
  assert.throws(() => first.assertBindings({} as never), /uncaptured/)
  b.files.get(b.info.path)!.writeUInt32LE(77, 4)
  b.document.townmaps[0].tmi.sha256 = hash(b.files.get(b.info.path)!)
  const changed = (await api.loadOriginalTownmapContent(b.document, b.reader))!
  assert.notEqual(changed.identity, second.identity)
})
test('declaration snapshots precede awaits and reject accessors, proxies, unknown keys and path escapes', async () => {
  const f = fixture({ tiles: true }),
    original = copy(f.document)
  let first = true
  const content = await api.loadOriginalTownmapContent(f.document, {
    async readBytes(name) {
      if (first) {
        first = false
        f.document.townmaps[0].townmapId = 400
        f.document.townmaps[0].tiles[0].bitmap.path = '../escape.bmp'
      }
      return f.files.get(name)
    },
  })
  assert.equal(content!.townmap(31)!.tiles[0]!.assetPath, 'asset://Townmap/Owned/000055.bmp')
  for (const mutate of [
    (v: any) => (v.extra = true),
    (v: any) => (v.townmaps[0].tiles = null),
    (v: any) => (v.townmaps[0].tmi.path = '../source'),
    (v: any) => (v.townmaps[0].tiles[0].bitmap.path = 'Images/a%2fb.bmp'),
    (v: any) => (v.sectors[0].mapId = 'bad/map'),
    (v: any) =>
      Object.defineProperty(v, 'townmaps', {
        get() {
          throw Error('getter reached')
        },
        enumerable: true,
      }),
  ]) {
    const declaration = copy(original)
    mutate(declaration)
    await assert.rejects(api.loadOriginalTownmapContent(declaration, f.reader), unsupported)
  }
  await assert.rejects(
    api.loadOriginalTownmapContent(
      new Proxy(original, {
        get() {
          throw Error('proxy reached')
        },
      }),
      f.reader,
    ),
    unsupported,
  )
})
test('missing, changed, duplicate and undeclared suppliers fail closed', async () => {
  const f = fixture()
  f.files.delete(f.info.path)
  await assert.rejects(api.loadOriginalTownmapContent(f.document, f.reader), /missing source/)
  const changed = fixture()
  changed.files.get(changed.sec.path)![0] = 1
  await assert.rejects(api.loadOriginalTownmapContent(changed.document, changed.reader), /source hash differs/)
  for (const mutate of [
    (v: any) => v.townmaps.push(copy(v.townmaps[0])),
    (v: any) => v.sectors.push(copy(v.sectors[0])),
    (v: any) => (v.townmaps = []),
    (v: any) => (v.townmaps[0].townmapId = 99),
    (v: any) => (v.townmaps[0].tmi.sourceEntry = 'townmap/Other/Other.tmi'),
  ]) {
    const next = fixture()
    mutate(next.document)
    await assert.rejects(api.loadOriginalTownmapContent(next.document, next.reader), unsupported)
  }
})
test('bitmap source dimensions, byte extent, sparse indices and duplicates are guarded', async () => {
  assert.deepEqual(api.parseOriginalTownmapBitmap(bmp(32, -16)), { width: 32, height: 16 })
  const truncated = bmp().subarray(0, 60)
  assert.throws(() => api.parseOriginalTownmapBitmap(truncated), unsupported)
  const wrong = fixture({ tiles: true })
  wrong.files.set(wrong.image.path, bmp(31, 16))
  wrong.document.townmaps[0].tiles[0].bitmap.sha256 = hash(wrong.files.get(wrong.image.path)!)
  await assert.rejects(api.loadOriginalTownmapContent(wrong.document, wrong.reader), /dimensions differ/)
  for (const mutate of [
    (v: any) => (v.townmaps[0].tiles[0].index = 100),
    (v: any) => v.townmaps[0].tiles.push(copy(v.townmaps[0].tiles[0])),
  ]) {
    const f = fixture({ tiles: true })
    mutate(f.document)
    await assert.rejects(api.loadOriginalTownmapContent(f.document, f.reader), unsupported)
  }
  const f = fixture(),
    cap = (await api.loadOriginalTownmapContent(f.document, f.reader))!
  assert.deepEqual(cap.townmap(31)!.tiles, [])
})
test('disabled content performs no reads and lookup validates bounded own coordinates', async () => {
  let reads = 0
  const reader = {
    async readBytes() {
      reads++
      throw Error('unexpected read')
    },
  }
  assert.equal(await api.loadOriginalTownmapContent(null, reader), null)
  assert.equal(await api.loadOriginalTownmapContent(undefined, reader), null)
  assert.equal(reads, 0)
  const f = fixture(),
    cap = (await api.loadOriginalTownmapContent(f.document, f.reader))!
  for (const location of [
    [-1, 0],
    [1.5, 2],
    [0, 0x100000000],
    [0],
    Object.assign([0, 0], { extra: 1 }),
    new Proxy([0, 0], {
      get() {
        throw Error('proxy reached')
      },
    }),
  ])
    assert.throws(() => cap.lookup('Owned Town', location as [number, number]), unsupported)
})
