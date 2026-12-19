// SPDX-License-Identifier: GPL-3.0-or-later
// Actual native SEC/aggregate -> RegionWriter -> genuine GroundSources, with
// real GameMap/Manager classes. No actor/light-node or native pixel claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalMapLightingContent';
    export * from './server/authority/OriginalGroundSources';
    export {default as Manager} from './shared/entity/Manager';export {default as GameMap} from './shared/map/GameMap';
    export * as formats from '@openarcanum/original-formats';
    export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap';
    export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate';
    export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-map-lighting-content.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
const RGB = (r: number, g: number, b: number) => r * 65536 + g * 256 + b
function scheme(anchors: Record<number, string>): Buffer {
  return Buffer.from(Array.from({ length: 24 }, (_, hour) => `{${hour}}{${anchors[hour] ?? ''}}`).join('\n'))
}
function retailDefault(): Buffer {
  return scheme({
    0: '74,80,98,74,80,98',
    4: '74,80,98,74,80,98',
    6: '213,182,222,74,80,98',
    9: '255,255,246,74,80,98',
    12: '255,255,255,74,80,98',
    15: '255,255,246,74,80,98',
    18: '246,186,148,74,80,98',
    20: '74,80,98,74,80,98',
    23: '74,80,98,74,80,98',
  })
}
function dwords(rows: readonly number[]): Buffer {
  const b = Buffer.alloc(rows.length * 4)
  rows.forEach((v, i) => b.writeUInt32LE(v >>> 0, i * 4))
  return b
}
async function fixture(options: { absentMetadata?: boolean } = {}) {
  const files = new Map<string, Buffer>(),
    put = (name: string, input: Uint8Array | unknown) => {
      const b = input instanceof Uint8Array ? Buffer.from(input) : Buffer.from(JSON.stringify(input))
      files.set(name, b)
      return { path: name, sha256: hash(b) }
    },
    manager = new api.Manager({
      options: { headless: true },
      events: new (require('node:events').EventEmitter)(),
      assetLoader: {
        async loadJsonFile(name: string) {
          const b = files.get(name)
          return b && JSON.parse(b.toString())
        },
      },
    }),
    world = { entityManager: manager },
    maps = new Map<string, any>(),
    groundMaps: any[] = [],
    regions = new Map<string, any>(),
    definitions = [
      { id: 'Outside', x: 2, y: 3, width: 2, overrides: [0, 2] },
      { id: 'Temple', x: 0, y: 0, width: 1, overrides: [0] },
    ]
  for (const [ordinal, row] of definitions.entries()) {
    const props = Buffer.alloc(24)
    props.writeBigInt64LE(256n, 8)
    props.writeBigInt64LE(256n, 16)
    const tileAid = api.formats.encodeOriginalGroundArtId({
        type: 0,
        base: 0,
        transition: 0,
        points: 15,
        random: 0,
        outdoor: ordinal === 0 ? 1 : 0,
        flippableBase: 1,
        flippableTransition: 1,
        palette: 0,
        opaque: 0,
        flip: 0,
      }),
      sectors = row.overrides.map((override, index) => ({
        sourceEntry: `authored/maps/${row.id}/${BigInt(row.y) + (BigInt(row.x + index) << 26n)}.sec`,
        bytes: Buffer.concat([
          dwords([0]),
          dwords(Array(4096).fill(tileAid)),
          dwords([1, options.absentMetadata ? 0xaa0000 : 0xaa0003]),
          ...(options.absentMetadata ? [] : [dwords([0]), dwords([0, 0, 0]), dwords([0, 0, override, 0, 0, 0])]),
          dwords([0]),
        ]),
      })),
      aggregate = {
        sourceEntry: `authored/maps/${api.originalMobileAggregateBasename(row.id)}`,
        bytes: Buffer.alloc(16),
      },
      output = api.writer.prepareOriginalNativeAggregateRegion({
        sourceProfile: 'independently-authored-map-lighting',
        mapName: row.id,
        registry: api.parseOriginalMapList(
          `{5000}{${row.id},${row.y * 64 + 2},${row.x * 64 + 2},Type:START_MAP}`,
          'authored/rules/MapList.mes',
        ),
        propertiesSource: { sourceEntry: `authored/maps/${row.id}/map.prp`, bytes: props },
        sectorSources: sectors,
        aggregateSource: aggregate,
        prototypes: new Map(),
        loadedSectorRegion: { x: row.x, y: row.y, width: row.width, height: 1 },
        startLocation: [row.x * 64 + 2, row.y * 64 + 2],
        tileNames: api.formats.parseOriginalTileNames('{0}{aaa/n 0}{200}{bbb/n 0}'),
        facadeNames: api.formats.parseOriginalFacadeNames('{0}{FixtureFacade}'),
        resolveArt: (aid: number) =>
          api.formats.resolveOriginalVisualArt(aid, { mes: new Map(), missingArt: Buffer.alloc(332) }),
      })
    for (const [name, b] of output.files) files.set(name, Buffer.from(b))
    const map = new api.GameMap(world, row.id)
    map.width = 4
    map.height = 4
    map.loadedSectorRegion = output.groundCensus.loadedSectorRegion
    maps.set(row.id, map)
    regions.set(row.id, output.groundCensus.loadedSectorRegion)
    groundMaps.push({
      mapId: row.id,
      census: put(`${row.id}/OriginalGroundCensus.json`, output.groundCensus),
      sources: [...sectors, aggregate].map((input, index) => ({
        ...put(`source/${row.id}/${index}.bin`, input.bytes),
        sourceEntry: input.sourceEntry,
      })),
    })
  }
  const sources = await api.loadOriginalGroundSources(
      { format: 'openarcanum-original-ground-sources', version: 2, maps: groundMaps },
      {
        world: () => [],
        region: (id: string) => regions.get(id),
        readBytes: async (name: string) => files.get(name),
        readJson: async (name: string) => {
          const b = files.get(name)
          return b && JSON.parse(b.toString())
        },
      },
    ),
    ref = (name: string, sourceEntry: string, b: Buffer) => ({ ...put(name, b), sourceEntry }),
    document = {
      format: 'openarcanum-original-map-lighting',
      version: 1,
      profile: 'native-hourly-map-lighting-v1',
      registry: ref(
        'source/lighting/registry.mes',
        'Rules/Lighting Schemes.mes',
        Buffer.from('{0}{<map default>}{1}{Lighting Default}{2}{Lighting Dungeon}'),
      ),
      schemes: [
        { id: 1, source: ref('source/lighting/default.mes', 'Rules/Lighting Default.mes', retailDefault()) },
        {
          id: 2,
          source: ref(
            'source/lighting/dungeon.mes',
            'Rules/Lighting Dungeon.mes',
            scheme({ 0: '0,0,0,74,80,98', 23: '0,0,0,74,80,98' }),
          ),
        },
      ],
      maps: [
        {
          mapId: 'Outside',
          mapInfo: ref(
            'source/lighting/outside.txt',
            'maps/Outside/mapinfo.txt',
            Buffer.from('LightScheme:1\r\nSoundScheme:1,40'),
          ),
        },
        {
          mapId: 'Temple',
          mapInfo: ref(
            'source/lighting/temple.txt',
            'maps/Temple/mapinfo.txt',
            Buffer.from('LightScheme:2\r\nSoundScheme:11,39'),
          ),
        },
      ],
    },
    reader = { readBytes: async (name: string) => files.get(name) },
    load = (doc: unknown = document, read = reader) => api.loadOriginalMapLightingContent(doc, read, { maps, sources })
  return { files, document, maps, manager, sources, reader, load }
}
test('native hourly table uses signed IDIV steps before repeated addition and preserves exact explicit endpoints', () => {
  const table = api.parseOriginalLightingScheme(retailDefault())
  assert.equal(table.length, 24)
  assert.deepEqual(table[15], { indoor: RGB(74, 80, 98), outdoor: RGB(255, 255, 246) })
  assert.equal(table[7].outdoor, RGB(227, 206, 230))
  assert.equal(table[8].outdoor, RGB(241, 230, 238))
  assert.equal(table[13].outdoor, RGB(255, 255, 252))
  assert.equal(table[14].outdoor, RGB(255, 255, 249))
  assert.equal(table[19].outdoor, RGB(160, 133, 123))
  assert.equal(Object.isFrozen(table) && table.every(Object.isFrozen), true)
})
test('unsafe missing endpoints, duplicate hours and malformed RGB are refused instead of synthesizing native uninitialized data', () => {
  const valid = retailDefault().toString()
  for (const source of [
    valid.replace('{0}{74,80,98,74,80,98}', '{0}{}'),
    valid.replace('{23}{74,80,98,74,80,98}', '{23}{}'),
    valid + '\n{1}{}',
    valid.replace('{1}{}', '{1}{256,0,0,0,0,0}'),
    valid.replace('{1}{}', '{1}{1.5,0,0,0,0,0}'),
  ])
    assert.throws(() => api.parseOriginalLightingScheme(Buffer.from(source)), /Original (map lighting|MES)/)
  assert.throws(() => api.parseOriginalLightingScheme(Buffer.alloc(65537)), /65536/)
})
test('shared native MES lexer keeps braces in apparent comments and refuses nested or incomplete fields', () => {
  const withoutOne = retailDefault().toString().replace('{1}{}', ''),
    commented = Buffer.from(withoutOne + '\n// {1}{1,2,3,4,5,6}')
  assert.deepEqual(api.parseOriginalLightingScheme(commented)[1], { indoor: RGB(4, 5, 6), outdoor: RGB(1, 2, 3) })
  for (const suffix of ['\n// {1}{0,0,0,0,0,0}', '\n// {99}{nested {field}}', '\n{99}{incomplete'])
    assert.throws(
      () => api.parseOriginalLightingScheme(Buffer.from(retailDefault().toString() + suffix)),
      /Original MES/,
    )
})
test('mapinfo requires one explicit positive scheme and does not infer it from missing converted lighting', () => {
  assert.equal(api.parseOriginalLightingMapInfo(Buffer.from('SoundScheme:1,40\r\nLightScheme:2')), 2)
  for (const text of ['', 'SoundScheme:1,40', 'LightScheme:0', 'LightScheme:-1', 'LightScheme:1\nLightScheme:2'])
    assert.throws(() => api.parseOriginalLightingMapInfo(Buffer.from(text)), /Original map lighting/)
})
test('genuine native SEC GroundSources and real GameMaps select per-map default, sector override and runtime transposed axes', async () => {
  const f = await fixture(),
    content = await f.load()
  api.assertOriginalMapLightingContent(content)
  content.assertWorld(f.maps, f.sources)
  assert.equal(f.maps.get('Outside').lighting, undefined)
  assert.deepEqual(content.colors('Outside', [2, 3], 15), { indoor: RGB(74, 80, 98), outdoor: RGB(255, 255, 246) })
  assert.deepEqual(content.colors('Outside', [3, 3], 15), { indoor: RGB(74, 80, 98), outdoor: 0 })
  assert.deepEqual(content.colors('Temple', [0, 0], 0), content.colors('Temple', [0, 0], 23))
  assert.equal(content.colors('Outside', [2, 3], 13).outdoor, RGB(255, 255, 252))
  assert.throws(() => content.colors('Outside', [3, 2], 15), /sector/)
  assert.throws(() => content.colors('Temple', [0, 0], 24), /hour/)
})
test('copied content, forged source capability and foreign receiver fail without running forged content methods', async () => {
  const f = await fixture(),
    content = await f.load()
  let calls = 0
  const fake = {
    ...content,
    assertWorld() {
      calls++
    },
    colors() {
      calls++
    },
  }
  assert.throws(() => api.assertOriginalMapLightingContent(fake), /unminted/)
  assert.throws(() => content.colors.call(fake, 'Outside', [2, 3], 15), /unminted/)
  await assert.rejects(
    () => api.loadOriginalMapLightingContent(f.document, f.reader, { maps: f.maps, sources: { ...f.sources } }),
    /Original ground sources/,
  )
  assert.equal(calls, 0)
})
test('raw supplier hash, native registry name, mapinfo name and complete selected scheme closure are independently checked', async () => {
  const f = await fixture()
  for (const mutate of [
    (d: any) => {
      d.schemes[0].source.sha256 = '0'.repeat(64)
    },
    (d: any) => {
      d.schemes[0].source.sourceEntry = 'Rules/Lighting Dungeon.mes'
    },
    (d: any) => {
      d.maps[0].mapInfo.sourceEntry = 'maps/Temple/mapinfo.txt'
    },
    (d: any) => {
      d.schemes.pop()
    },
    (d: any) => {
      d.maps.pop()
    },
  ]) {
    const d = structuredClone(f.document)
    mutate(d)
    await assert.rejects(() => f.load(d), /Original map lighting/)
  }
})
test('an older SEC with genuinely absent metadata cannot silently supply a default override', async () => {
  const f = await fixture({ absentMetadata: true })
  await assert.rejects(() => f.load(), /explicit native sector lighting metadata/)
})
test('same-content foreign world and replaced map or Manager cannot borrow the captured source lighting facade', async () => {
  const f = await fixture(),
    other = await fixture(),
    content = await f.load(),
    map = f.maps.get('Outside')
  assert.throws(() => content.assertWorld(other.maps, other.sources), /foreign/)
  f.maps.set('Outside', other.maps.get('Outside'))
  try {
    assert.throws(() => content.colors('Outside', [2, 3], 15), /map allocation/)
  } finally {
    f.maps.set('Outside', map)
  }
  const manager = map.world.entityManager
  map.world.entityManager = other.manager
  try {
    assert.throws(() => content.colors('Outside', [2, 3], 15), /map allocation/)
  } finally {
    map.world.entityManager = manager
  }
  f.maps.clear()
  assert.throws(() => content.colors('Outside', [2, 3], 15), /registry/)
})
test('provider await cannot hide a changed map registry before content is minted; pending null remains an ordinary no-op', async () => {
  const f = await fixture()
  let changed = false
  await assert.rejects(
    () =>
      f.load(f.document, {
        async readBytes(name: string) {
          const b = f.files.get(name)
          if (!changed) {
            changed = true
            f.maps.delete('Temple')
          }
          return b
        },
      }),
    /Original map lighting/,
  )
  assert.equal(
    await api.loadOriginalMapLightingContent(
      null,
      { readBytes: async () => undefined },
      { maps: new Map(), sources: null },
    ),
    null,
  )
})
export type {}
