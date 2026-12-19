// SPDX-License-Identifier: GPL-3.0-or-later
// Owned encoded SEC/MES sources only; this content capsule grants no retail route.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../dist-types/server/authority/OriginalItemBirthTerrain')
type Point = [number, number]
interface FileRef {
  path: string
  sourceEntry: string
  sha256: string
}
interface EncodedSector {
  ref: FileRef
  x: number
  y: number
  packed: string
  groundOffset: number
  maskOffset: number | null
}
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain';",
      resolveDir: root,
      sourcefile: 'owned-route-terrain.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (value: string | Uint8Array): string => createHash('sha256').update(value).digest('hex')
const MAP = 'Owned',
  DRY = 0x180,
  BLOCKED = 0x00400180,
  WET = 0x00800180,
  WET_BLOCKED = 0x00c00180,
  FACADE_WALKABLE_BLOCKING_METADATA = 0xb6000801,
  FACADE_NONWALKABLE_DRY_METADATA = 0xb6000000
const routeError = { code: 'UNSUPPORTED_ORIGINAL_ROUTE_TERRAIN' }
function tile(base: number, transition = 0, outdoor = 1, flippableBase = 1, flippableTransition = 0): number {
  return ((base << 22) | (transition << 16) | (outdoor << 8) | (flippableBase << 7) | (flippableTransition << 6)) >>> 0
}
function point(sector: EncodedSector, ordinal: number): Point {
  // Independently apply native4D7090: highlocal*64+lowlocal, then Source[high,low].
  return [sector.y * 64 + Math.floor(ordinal / 64), sector.x * 64 + (ordinal % 64)]
}
function fixture() {
  const files = new Map<string, Buffer>(),
    reads = new Map<string, number>()
  const namesBytes = Buffer.from(
    '{0}{dry 0}\n{1}{blk/b 0}\n{2}{wet/s 0}\n{3}{mar/bs 0}\n' +
      '{100}{onb/b 0}\n{101}{onp 0}\n{200}{ifp 0}\n{201}{ifb/b 0}\n{300}{inb/b 0}\n{301}{inp 0}\n',
  )
  const names: FileRef = { path: 'source/tilename.mes', sourceEntry: 'art/tile/tilename.mes', sha256: hash(namesBytes) }
  files.set(names.path, namesBytes)
  function sector(
    options: {
      x?: number
      y?: number
      version?: number
      lights?: number
      roof?: boolean
      changes?: readonly (readonly [number, number])[]
      masks?: readonly number[]
      aptitude?: number
    } = {},
  ): EncodedSector {
    const x = options.x ?? 3,
      y = options.y ?? 2,
      version = options.version ?? 0xaa0004,
      lights = options.lights ?? 0,
      packed = ((BigInt(y) << 26n) | BigInt(x)).toString(),
      header = Buffer.alloc(4 + lights * 48),
      ground = Buffer.alloc(4096 * 4)
    header.writeUInt32LE(lights)
    for (let index = 0; index < 4096; index++) ground.writeUInt32LE(DRY, index * 4)
    for (const [index, aid] of options.changes ?? []) ground.writeUInt32LE(aid, index * 4)
    const roof = Buffer.alloc(4 + (options.roof ? 1024 : 0))
    roof.writeUInt32LE(options.roof ? 0 : 1)
    const marker = Buffer.alloc(4)
    marker.writeUInt32LE(version)
    const sections = [header, ground, roof, marker]
    if (version >= 0xaa0001) sections.push(Buffer.alloc(4)) // genuine empty tile-script list
    if (version >= 0xaa0002) {
      const script = Buffer.alloc(12)
      script.writeInt32LE(-1, 8)
      sections.push(script)
    }
    if (version >= 0xaa0003) {
      const meta = Buffer.alloc(24)
      meta.writeInt32LE(options.aptitude ?? 0, 4)
      sections.push(meta)
    } // all six real metadata DWORDs
    let maskOffset: number | null = null
    if (version >= 0xaa0004) {
      maskOffset = sections.reduce((total, bytes) => total + bytes.length, 0)
      const masks = Buffer.alloc(512)
      for (const ordinal of options.masks ?? []) {
        assert.equal(Number.isInteger(ordinal) && ordinal >= 0 && ordinal < 4096, true)
        const offset = (ordinal >>> 5) * 4
        masks.writeUInt32LE((masks.readUInt32LE(offset) | (1 << (ordinal & 31))) >>> 0, offset)
      }
      sections.push(masks)
    }
    sections.push(Buffer.alloc(4)) // actual empty object footer, not a fake parsed source
    const bytes = Buffer.concat(sections),
      ref = { path: 'source/' + packed + '.sec', sourceEntry: 'maps/owned/' + packed + '.sec', sha256: hash(bytes) }
    files.set(ref.path, bytes)
    return { ref, x, y, packed, groundOffset: header.length, maskOffset }
  }
  const descriptor = (sectors: readonly EncodedSector[], mapId = MAP) => ({
    format: 'openarcanum-original-item-birth-terrain',
    version: 2,
    profile: 'original-sec-tile-metadata-v1',
    sectors: sectors.map(row => ({ mapId, sector: row.ref, tileNames: names })),
  })
  const reader = {
    async readBytes(name: string) {
      reads.set(name, (reads.get(name) ?? 0) + 1)
      const bytes = files.get(name)
      return bytes && Buffer.from(bytes)
    },
  }
  return { files, reads, names, namesBytes, sector, descriptor, reader }
}
async function load(f: ReturnType<typeof fixture>, sectors: readonly EncodedSector[], mapId = MAP) {
  const birth = await api.loadOriginalItemBirthTerrains(f.descriptor(sectors, mapId), f.reader)
  assert.ok(birth)
  return { birth, route: api.captureOriginalRouteTerrainCatalog(birth) }
}

test('native SEC mask wins before art and ignore mode with nonsymmetric axes and DWORD boundary bits', async () => {
  const f = fixture(),
    s = f.sector({
      changes: [
        [31, FACADE_WALKABLE_BLOCKING_METADATA],
        [4095, WET],
      ],
      masks: [31, 32, 459, 4095],
    }),
    { route } = await load(f, [s])
  assert.deepEqual(point(s, 459), [135, 203])
  for (const index of [31, 32, 459, 4095])
    for (const ignore of [0, 1] as const)
      assert.equal(api.readOriginalRouteTerrainBlocked(route, MAP, point(s, index), ignore), 1)
  // A transposed LOCAL ordinal remains in the same SEC and must not borrow bit459.
  for (const index of [0, 30, 33, 711, 4094])
    assert.equal(api.readOriginalRouteTerrainBlocked(route, MAP, point(s, index), 0), 0)
  assert.deepEqual(route.sectors[0]!.sector, { x: 3, y: 2 })
  assert.deepEqual(route.sectors[0]!.blockMaskSpan, { offset: s.maskOffset, length: 512 })
  assert.equal(route.sectors[0]!.sectionMarker, 0xaa0004)
})

test('planning window materializes exact native low/high cells and keeps missing sectors absent', async () => {
  const f = fixture(),
    s = f.sector({
      masks: [459],
      changes: [
        [460, BLOCKED],
        [462, FACADE_NONWALKABLE_DRY_METADATA],
      ],
    }),
    { route } = await load(f, [s]),
    cells = api.captureOriginalRouteTerrainPlanningCells(route, MAP, [203, 135], [206, 135])
  assert.equal(cells.length, 45 * 39)
  assert.equal(
    Object.isFrozen(cells) && cells.every(cell => Object.isFrozen(cell) && Object.isFrozen(cell.location)),
    true,
  )
  for (const cell of cells) {
    const [low, high] = cell.location
    assert.equal(
      low >= 192 && low < 237 && high >= 128 && high < 167,
      true,
      'only captured portions of the native64x64 envelope',
    )
    assert.equal(cell.blocked, api.readOriginalRouteTerrainBlocked(route, MAP, [high, low], 0))
    assert.equal(cell.ignoreBlocked, api.readOriginalRouteTerrainBlocked(route, MAP, [high, low], 1))
  }
  assert.deepEqual(
    cells.find(cell => cell.location[0] === 203 && cell.location[1] === 135),
    { location: [203, 135], blocked: 1, ignoreBlocked: 1 },
  )
  assert.deepEqual(
    cells.find(cell => cell.location[0] === 204 && cell.location[1] === 135),
    { location: [204, 135], blocked: 1, ignoreBlocked: 0 },
  )
  assert.deepEqual(
    cells.find(cell => cell.location[0] === 206 && cell.location[1] === 135),
    { location: [206, 135], blocked: 1, ignoreBlocked: 1 },
  )
  assert.deepEqual(api.captureOriginalRouteTerrainPlanningCells(route, MAP, [203, 135], [203, 135]), [])
  assert.deepEqual(
    api.captureOriginalRouteTerrainPlanningCells(route, MAP, [170, 135], [204, 135]),
    [{ location: [204, 135], blocked: 1, ignoreBlocked: 0 }],
    'distant dispatcher destination remains checked before both native distance returns',
  )
  assert.deepEqual(api.captureOriginalRouteTerrainPlanningCells(route, 'Foreign', [203, 135], [206, 135]), [])
})

test('planning terrain capture invokes no Map lookup or inherited JSON suppliers and refuses forged DATA', async () => {
  const f = fixture(),
    s = f.sector(),
    { route } = await load(f, [s]),
    mapGet = Map.prototype.get,
    weakGet = WeakMap.prototype.get,
    json = Object.getOwnPropertyDescriptor(Array.prototype, 'toJSON')
  let calls = 0,
    cells: readonly unknown[] = []
  try {
    Map.prototype.get = function () {
      calls++
      throw Error('mutable Map provider')
    }
    WeakMap.prototype.get = function () {
      calls++
      throw Error('mutable WeakMap provider')
    }
    Object.defineProperty(Array.prototype, 'toJSON', {
      configurable: true,
      value() {
        calls++
        throw Error('inherited JSON provider')
      },
    })
    cells = api.captureOriginalRouteTerrainPlanningCells(route, MAP, [203, 135], [206, 135])
  } finally {
    Map.prototype.get = mapGet
    WeakMap.prototype.get = weakGet
    if (json) Object.defineProperty(Array.prototype, 'toJSON', json)
    else Reflect.deleteProperty(Array.prototype, 'toJSON')
  }
  assert.equal(calls, 0)
  assert.equal(cells.length > 0, true)
  const getter = [203, 135]
  Object.defineProperty(getter, '0', {
    get() {
      calls++
      return 203
    },
  })
  for (const from of [
    getter,
    new Proxy([203, 135], {
      get() {
        calls++
        return 203
      },
    }),
    [-1, 135],
    [203.5, 135],
  ])
    assert.throws(() => api.captureOriginalRouteTerrainPlanningCells(route, MAP, from as any, [206, 135]), routeError)
  assert.throws(
    () => api.captureOriginalRouteTerrainPlanningCells({ ...route }, MAP, [203, 135], [206, 135]),
    routeError,
  )
  assert.equal(calls, 0)
})

test('ordinary blocking uses base metadata in all four native groups and leaves Wading distinct', async () => {
  const f = fixture(),
    words = [
      DRY,
      BLOCKED,
      WET,
      WET_BLOCKED,
      tile(0, 0, 1, 0),
      tile(0, 0, 0, 1),
      tile(0, 0, 0, 0),
      tile(0, 1, 1, 1, 1),
      tile(1, 0, 1, 1, 1),
    ],
    s = f.sector({ changes: words.map((word, index) => [index, word] as const) }),
    { birth, route } = await load(f, [s])
  assert.deepEqual(
    words.map((_, index) => birth.terrainAt(MAP, point(s, index)).metadata),
    [0, 1, 2, 3, 1, 0, 1, 0, 1],
  )
  assert.deepEqual(
    words.map((_, index) => api.readOriginalRouteTerrainBlocked(route, MAP, point(s, index), 0)),
    [0, 1, 0, 1, 1, 0, 1, 0, 1],
  )
  assert.deepEqual(
    words.map((_, index) => api.readOriginalRouteTerrainBlocked(route, MAP, point(s, index), 1)),
    words.map(() => 0),
  )
  assert.deepEqual([birth.terrainAt(MAP, point(s, 2)).wading, birth.terrainAt(MAP, point(s, 3)).wading], [true, true])
  assert.equal(
    api.readOriginalRouteTerrainBlocked(route, MAP, point(s, 7), 0),
    0,
    'blocking transition does not replace passable base',
  )
  assert.equal(
    api.readOriginalRouteTerrainBlocked(route, MAP, point(s, 8), 0),
    1,
    'passable transition does not replace blocking base',
  )
})

test('facade raw walkable bit returns before ignore and overrides unrelated associated tile blocking', async () => {
  const f = fixture(),
    s = f.sector({
      changes: [
        [0, FACADE_WALKABLE_BLOCKING_METADATA],
        [1, FACADE_NONWALKABLE_DRY_METADATA],
        [2, FACADE_WALKABLE_BLOCKING_METADATA],
      ],
      masks: [2],
    }),
    { birth, route } = await load(f, [s])
  assert.deepEqual([birth.terrainAt(MAP, point(s, 0)).metadata, birth.terrainAt(MAP, point(s, 1)).metadata], [1, 0])
  for (const ignore of [0, 1] as const) {
    assert.equal(api.readOriginalRouteTerrainBlocked(route, MAP, point(s, 0), ignore), 0)
    assert.equal(api.readOriginalRouteTerrainBlocked(route, MAP, point(s, 1), ignore), 1)
    assert.equal(
      api.readOriginalRouteTerrainBlocked(route, MAP, point(s, 2), ignore),
      1,
      'mask wins before walkable facade',
    )
  }
})

test('only genuine capsules and own-DATA bounded coordinates can read exact captured map coverage', async () => {
  const f = fixture(),
    s = f.sector(),
    { birth, route } = await load(f, [s])
  let getters = 0
  const bad = Object.defineProperty({}, 'profile', {
    get() {
      getters++
      throw Error('caller getter must not run')
    },
  })
  const proxy = new Proxy(route, {
    get() {
      getters++
      throw Error('proxy getter must not run')
    },
  })
  for (const value of [null, {}, { ...route }, Object.create(route), structuredClone(route), bad, proxy]) {
    assert.throws(() => api.assertOriginalRouteTerrainCatalog(value), routeError)
    assert.throws(() => api.readOriginalRouteTerrainBlocked(value as any, MAP, point(s, 0), 0), routeError)
  }
  for (const value of [
    { ...birth },
    Object.create(birth),
    new Proxy(birth, {
      get() {
        getters++
        throw Error('source proxy getter')
      },
    }),
    bad,
  ])
    assert.throws(() => api.captureOriginalRouteTerrainCatalog(value as any), routeError)
  const accessor = point(s, 0)
  Object.defineProperty(accessor, '0', {
    get() {
      getters++
      throw Error('coordinate getter must not run')
    },
  })
  const sparse = new Array(2)
  sparse[1] = 203
  for (const value of [
    accessor,
    sparse,
    new Proxy(point(s, 0), {
      get() {
        getters++
        throw Error('coordinate proxy')
      },
    }),
    [-1, 203],
    [135.5, 203],
    [135, 203, 0],
    new Uint32Array([135, 203]),
  ])
    assert.throws(() => api.readOriginalRouteTerrainBlocked(route, MAP, value as any, 0), routeError)
  assert.throws(() => api.readOriginalRouteTerrainBlocked(route, 'Foreign', point(s, 0), 0), routeError)
  assert.throws(() => api.readOriginalRouteTerrainBlocked(route, MAP, [192, 203], 0), routeError)
  assert.throws(() => api.readOriginalRouteTerrainBlocked(route, MAP, point(s, 0), 2 as any), routeError)
  assert.equal(getters, 0)
  assert.equal(api.readOriginalRouteTerrainBlocked(route, MAP, point(s, 0), 0), 0)
})

test('old-version and v1 catalogs keep birth semantics while refusing route scope; sentinel intake stays strict', async () => {
  for (const version of [0xaa0000, 0xaa0003]) {
    const f = fixture(),
      s = f.sector({ version }),
      birth = await api.loadOriginalItemBirthTerrains(f.descriptor([s]), f.reader)
    assert.ok(birth)
    assert.equal(birth.terrainAt(MAP, point(s, 0)).wading, false)
    assert.throws(() => api.captureOriginalRouteTerrainCatalog(birth), routeError)
    assert.equal(birth.terrainAt(MAP, point(s, 1)).metadata, 0)
  }
  const f = fixture(),
    s = f.sector(),
    v1 = {
      format: 'openarcanum-original-item-birth-terrain',
      version: 1,
      profile: 'original-sec-tile-metadata-v1',
      tiles: [{ mapId: MAP, location: point(s, 0), sector: s.ref, tileNames: f.names }],
    },
    birth = await api.loadOriginalItemBirthTerrains(v1, f.reader)
  assert.ok(birth)
  assert.equal(birth.terrainAt(MAP, point(s, 0)).metadata, 0)
  assert.throws(() => api.captureOriginalRouteTerrainCatalog(birth), routeError)
  assert.throws(() => birth.terrainAt(MAP, point(s, 1)), /no captured terrain witness/)
  //4EBAB0's FFFFFFFF branch exists in the reader, but it must not weaken the
  // preexisting whole-catalog ART admission just to construct a test capsule.
  const sentinel = f.sector({ changes: [[0, 0xffffffff]] })
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(f.descriptor([sentinel]), f.reader),
    /Unsupported ground family 15/,
  )
})

test('capsule owns detached immutable content and no arrays or caller methods escape', async () => {
  const f = fixture(),
    s = f.sector({ masks: [0], changes: [[1, BLOCKED]] }),
    { birth, route } = await load(f, [s]),
    identity = route.identity
  assert.equal(api.captureOriginalRouteTerrainCatalog(birth) === route, true)
  assert.deepEqual(Object.keys(route).sort(), ['identity', 'profile', 'sectors', 'sourceTerrainIdentity'])
  const visit = (value: unknown): void => {
    assert.equal(ArrayBuffer.isView(value), false, 'private source arrays never escape')
    if (value && typeof value === 'object') {
      assert.equal(Object.isFrozen(value), true)
      for (const child of Object.values(value)) visit(child)
    }
  }
  visit(route)
  assert.equal(Reflect.set(route.sectors[0]!.blockMaskSpan, 'offset', -1), false)
  for (const bytes of f.files.values()) bytes.fill(0)
  assert.deepEqual(
    [0, 1, 2].map(index => api.readOriginalRouteTerrainBlocked(route, MAP, point(s, index), 0)),
    [1, 1, 0],
  )
  assert.equal(api.readOriginalRouteTerrainBlocked(route, MAP, point(s, 1), 1), 0)
  assert.equal(route.identity, identity)
  assert.equal(api.captureOriginalRouteTerrainCatalog(birth) === route, true)
  assert.equal(birth.terrainAt(MAP, point(s, 1)).metadata, 1)
})

test('route identity binds mask and native source but ignores packaging and declaration order', async () => {
  const f = fixture(),
    first = f.sector({ masks: [31] }),
    second = f.sector({ x: 4, masks: [32] }),
    original = await load(f, [first, second]),
    reversed = await load(f, [second, first])
  assert.equal(original.route.identity, reversed.route.identity)
  assert.deepEqual(
    original.route.sectors.map(row => row.sector),
    [
      { x: 3, y: 2 },
      { x: 4, y: 2 },
    ],
  )
  const relocated = f.descriptor([first, second])
  for (const [index, row] of relocated.sectors.entries()) {
    f.files.set('moved/' + index + '.sec', f.files.get(row.sector.path)!)
    row.sector = { ...row.sector, path: 'moved/' + index + '.sec' }
    row.tileNames = { ...row.tileNames, path: 'moved/tilename.mes' }
  }
  f.files.set('moved/tilename.mes', f.namesBytes)
  const moved = await api.loadOriginalItemBirthTerrains(relocated, f.reader)
  assert.ok(moved)
  assert.equal(api.captureOriginalRouteTerrainCatalog(moved).identity, original.route.identity)
  const elsewhere = await load(f, [first, second], 'Elsewhere')
  assert.notEqual(elsewhere.route.identity, original.route.identity)
  assert.equal(api.readOriginalRouteTerrainBlocked(elsewhere.route, 'Elsewhere', point(first, 31), 0), 1)
  assert.throws(() => api.readOriginalRouteTerrainBlocked(elsewhere.route, MAP, point(first, 31), 0), routeError)
  const altered = f.sector({ masks: [32] }),
    changed = await load(f, [altered, second])
  assert.notEqual(changed.birth.identity, original.birth.identity)
  assert.notEqual(changed.route.identity, original.route.identity)
  assert.deepEqual(
    [31, 32].map(index => api.readOriginalRouteTerrainBlocked(original.route, MAP, point(first, index), 0)),
    [1, 0],
  )
  assert.deepEqual(
    [31, 32].map(index => api.readOriginalRouteTerrainBlocked(changed.route, MAP, point(altered, index), 0)),
    [0, 1],
  )
})

test('route capture preserves exact prior birth identities, witness shape and source-read reuse', async () => {
  const f = fixture(),
    s = f.sector({ lights: 2, roof: true }),
    birth = await api.loadOriginalItemBirthTerrains(f.descriptor([s]), f.reader)
  assert.ok(birth)
  const before = JSON.stringify(birth),
    at: Point = [135, 203],
    witness = birth.terrainAt(MAP, at),
    index = 7 * 64 + 11,
    expectedWitness = hash(
      JSON.stringify([
        'original-item-birth-terrain-v1',
        MAP,
        at,
        s.ref.sha256,
        s.ref.sourceEntry,
        s.groundOffset + index * 4,
        DRY,
        f.names.sha256,
        f.names.sourceEntry,
        0,
        0,
      ]),
    ),
    oldSectorTuple = [
      MAP,
      3,
      2,
      s.packed,
      s.ref.sha256,
      s.ref.sourceEntry,
      s.groundOffset,
      16384,
      f.names.sha256,
      f.names.sourceEntry,
    ],
    expectedSector = hash(JSON.stringify(['original-item-birth-terrain-sector-v2', oldSectorTuple])),
    expectedCatalog = hash(JSON.stringify(['original-item-birth-terrains-v2', [expectedSector]]))
  assert.equal(witness.identity, expectedWitness)
  assert.equal(birth.identity, expectedCatalog)
  const route = api.captureOriginalRouteTerrainCatalog(birth)
  assert.equal(route.sourceTerrainIdentity, expectedCatalog)
  assert.equal(api.readOriginalRouteTerrainBlocked(route, MAP, at, 0), 0)
  assert.equal(birth.terrainAt(MAP, at) === witness, true)
  assert.equal(JSON.stringify(birth), before)
  assert.deepEqual(Object.keys(birth).sort(), ['identity', 'sectors', 'terrainAt', 'tiles'])
  assert.deepEqual(Object.keys(witness).sort(), [
    'aptitudeAdjustment',
    'groundSpan',
    'identity',
    'location',
    'mapId',
    'mesId',
    'mesSourceOffset',
    'metadata',
    'rawId',
    'sectorSha256',
    'sectorSourceEntry',
    'tileIndex',
    'tileNamesSha256',
    'tileNamesSourceEntry',
    'wading',
  ])
  assert.deepEqual(route.sectors[0]!.groundSpan, { offset: s.groundOffset, length: 16384 })
  assert.deepEqual(route.sectors[0]!.blockMaskSpan, { offset: s.maskOffset, length: 512 })
  assert.equal(f.reads.get(s.ref.path), 1)
  assert.equal(f.reads.get(f.names.path), 1)
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(
      { ...f.descriptor([s]), sectors: [...f.descriptor([s]).sectors, ...f.descriptor([s]).sectors] },
      f.reader,
    ),
    /duplicate or conflicting/,
  )
  await assert.rejects(
    api.loadOriginalItemBirthTerrains(
      {
        ...f.descriptor([s]),
        sectors: [{ ...f.descriptor([s]).sectors[0], sector: { ...s.ref, sha256: '0'.repeat(64) } }],
      },
      f.reader,
    ),
    /hash differs/,
  )
})
export type {}

test('native aptitude uses the captured loaded SEC value with nonsymmetric axes and refuses uncaptured sectors and accessor coordinates', async () => {
  const f = fixture(),
    a = f.sector({ aptitude: 37 }),
    b = f.sector({ x: 4, y: 2, aptitude: -15 }),
    { route } = await load(f, [a, b]),
    identity = route.identity,
    read = (catalog: any = route, location: any = point(a, 459)) =>
      api.readOriginalRouteTerrainAptitudeAdjustment(catalog, MAP, location),
    counts = [...f.reads]
  assert.equal(read(), 37)
  assert.equal(read(route, point(b, 459)), -15)
  assert.equal(route.identity, identity)
  assert.deepEqual([...f.reads], counts, 'cached sector query performs no new asset I/O')
  assert.throws(() => read({ ...route }), routeError)
  assert.throws(() => read(route, [0, 0]), routeError)
  let calls = 0
  const bad = [135, 203]
  Object.defineProperty(bad, '0', {
    get() {
      calls++
      throw Error('unreached')
    },
  })
  assert.throws(() => read(route, bad), routeError)
  assert.equal(calls, 0)
})
