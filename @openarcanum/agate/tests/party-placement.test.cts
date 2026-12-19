// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  AuthorityEntity,
  AuthorityMap,
  AuthorityTile,
  Position,
  Transaction,
} from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
interface Row {
  entity: AuthorityEntity
  destination: AuthorityMap
  position: Position
  sourceOffset?: readonly [number, number]
}
let prepare: typeof import('../dist-types/server/authority/AuthorityPartyPlacement').preparePartyPlacement
let readPhysical: typeof import('../dist-types/server/authority/AuthorityPartyPlacement').readAuthorityPartyPlacementPhysical
let bind: (maps: ReadonlyMap<string, AuthorityMap>, active: AuthorityMap) => unknown
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {preparePartyPlacement as prepare,readAuthorityPartyPlacementPhysical as readPhysical} from './server/authority/AuthorityPartyPlacement'; export {bindAuthorityWorld as bind} from './server/authority/AuthorityWorldScope';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'party-placement-tests.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  prepare = compiled.exports.prepare
  bind = compiled.exports.bind
  readPhysical = compiled.exports.readPhysical
})
interface Sector {
  entities: Map<string, AuthorityEntity>
}
interface Captured {
  object: object
  key: PropertyKey
  descriptor: PropertyDescriptor | undefined
}
function capture(object: object, key: PropertyKey): Captured {
  return { object, key, descriptor: Object.getOwnPropertyDescriptor(object, key) }
}
function sameDescriptor(current: PropertyDescriptor | undefined, expected: PropertyDescriptor | undefined) {
  assert.equal(current === undefined, expected === undefined)
  if (!current || !expected) return
  for (const key of ['value', 'get', 'set', 'writable', 'configurable', 'enumerable'] as const)
    assert.strictEqual(current[key], expected[key])
}
function fixture(options: { sectors?: boolean } = {}) {
  const entities = new Map<string, AuthorityEntity>(),
    manager = { entities },
    actors: AuthorityEntity[] = []
  const flags = { has: () => false, hasAny: () => false, [Symbol.iterator]: () => [][Symbol.iterator]() }
  const hooks: string[] = []
  function makeMap(id: string) {
    const tiles = new Map<string, AuthorityTile>(),
      sectors = new Map<string, Sector>(),
      unloaded = new Set<string>()
    const tile = (x: number, y: number) => {
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || x < 0 || y < 0 || x >= 128 || y >= 128)
        return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'Ground' })
      return tiles.get(key)!
    }
    const sector = (x: number, y: number) => {
      const key = `${Math.floor(x / 64)},${Math.floor(y / 64)}`
      if (unloaded.has(key)) return undefined
      if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
      return sectors.get(key)!
    }
    const map = {
      id,
      width: 2,
      height: 2,
      entityManager: manager,
      getTile: tile,
      isTileBlocked() {
        hooks.push('collision')
        throw new Error('Caller owns collision policy')
      },
      moveEntity() {
        hooks.push('moveEntity')
        throw new Error('Legacy movement hook')
      },
      pathFind: {
        findPath() {
          hooks.push('findPath')
          throw new Error('Caller owns formation policy')
        },
      },
      getStartLocation() {
        return { x: 2, y: 2 }
      },
      ...(options.sectors === false
        ? {}
        : {
            getSectorFromLocation(point: { x: number; y: number }) {
              return sector(point.x, point.y)
            },
          }),
    } as unknown as AuthorityMap
    return { map, tiles, sectors, unloaded, tile, sector }
  }
  const a = makeMap('owned-a'),
    b = makeMap('owned-b')
  bind(
    new Map([
      [a.map.id!, a.map],
      [b.map.id!, b.map],
    ]),
    a.map,
  )
  function add(id: string, type: 'Pc' | 'Npc', point: Position, selected = a) {
    const entity = {
      id,
      sourcePath: `owned/${id}`,
      map: selected.map,
      base: { type, prototype: 1, location: { x: point[0], y: point[1] }, offset: { x: 0, y: 0 }, flags },
    } as unknown as AuthorityEntity
    entities.set(id, entity)
    actors.push(entity)
    const tile = selected.tile(...point)!
    const bucket = tile[type] as Record<string, AuthorityEntity> | undefined
    if (!bucket) tile[type] = {}
    ;(tile[type] as Record<string, AuthorityEntity>)[id] = entity
    if (options.sectors !== false) selected.sector(...point)!.entities.set(id, entity)
    return entity
  }
  function snapshot() {
    const fields: Captured[] = [],
      contents: { object: object; fields: Captured[]; keys: PropertyKey[] }[] = []
    const registries: { value: Map<string, AuthorityEntity>; entries: [string, AuthorityEntity][] }[] = []
    for (const actor of actors) {
      for (const key of ['map', 'base', 'npc', 'critter']) fields.push(capture(actor, key))
      for (const key of ['type', 'prototype', 'flags', 'location', 'offset']) fields.push(capture(actor.base, key))
      fields.push(capture(actor.base.location, 'x'), capture(actor.base.location, 'y'))
    }
    for (const selected of [a, b]) {
      for (const tile of selected.tiles.values())
        for (const key of ['Pc', 'Npc'] as const) {
          fields.push(capture(tile, key))
          const value = tile[key]
          if (value && typeof value === 'object')
            contents.push({
              object: value,
              keys: Reflect.ownKeys(value),
              fields: Reflect.ownKeys(value).map(key => capture(value, key)),
            })
        }
      for (const sector of selected.sectors.values()) {
        fields.push(capture(sector, 'entities'))
        registries.push({ value: sector.entities, entries: [...sector.entities] })
      }
    }
    return { fields, contents, registries }
  }
  function unchanged(expected: ReturnType<typeof snapshot>) {
    for (const field of expected.fields)
      sameDescriptor(Object.getOwnPropertyDescriptor(field.object, field.key), field.descriptor)
    for (const content of expected.contents) {
      assert.deepEqual(Reflect.ownKeys(content.object), content.keys)
      for (const field of content.fields)
        sameDescriptor(Object.getOwnPropertyDescriptor(field.object, field.key), field.descriptor)
    }
    for (const registry of expected.registries) {
      const now = [...registry.value]
      assert.equal(now.length, registry.entries.length)
      registry.entries.forEach(([id, entity], index) => {
        assert.strictEqual(now[index][0], id)
        assert.strictEqual(now[index][1], entity)
      })
    }
  }
  return { a, b, entities, actors, add, hooks, snapshot, unchanged }
}
function placed(entity: AuthorityEntity, selected: ReturnType<typeof fixture>['a'], point: Position) {
  assert.strictEqual(entity.map, selected.map)
  assert.deepEqual([entity.base.location.x, entity.base.location.y], point)
  assert.strictEqual((selected.tile(...point)![entity.base.type] as Record<string, AuthorityEntity>)[entity.id], entity)
  assert.strictEqual(selected.sector(...point)!.entities.get(entity.id), entity)
}

test('one PC and two NPCs cross into a shared sector without overwriting batch members or unrelated entries', () => {
  const f = fixture(),
    pc = f.add('0', 'Pc', [61, 3]),
    one = f.add('one', 'Npc', [62, 3]),
    two = f.add('two', 'Npc', [63, 3])
  const foreign = f.add('foreign', 'Npc', [70, 7], f.b),
    oldSource = f.a.sector(61, 3)!.entities,
    oldTarget = f.b.sector(65, 3)!.entities
  const before = f.snapshot(),
    operation = prepare([
      { entity: pc, destination: f.b.map, position: [65, 3] },
      { entity: one, destination: f.b.map, position: [65, 4] },
      { entity: two, destination: f.b.map, position: [65, 5] },
    ])
  f.unchanged(before)
  operation.apply()
  placed(pc, f.b, [65, 3])
  placed(one, f.b, [65, 4])
  placed(two, f.b, [65, 5])
  assert.deepEqual([...f.a.sector(61, 3)!.entities], [])
  assert.strictEqual(f.b.sector(65, 3)!.entities.get(foreign.id), foreign)
  assert.notStrictEqual(f.a.sector(61, 3)!.entities, oldSource)
  assert.notStrictEqual(f.b.sector(65, 3)!.entities, oldTarget)
  assert.deepEqual(f.hooks, [])
  operation.rollback()
  f.unchanged(before)
})

test('party movement plans preserve explicit row order and detached source offsets before any physical write', () => {
  const f = fixture(),
    pc = f.add('0', 'Pc', [2, 2]),
    npc = f.add('npc', 'Npc', [3, 2]),
    sourceOffset: [number, number] = [17, -8],
    first: Row = { entity: pc, destination: f.b.map, position: [65, 3] },
    second: Row = { entity: npc, destination: f.b.map, position: [65, 4], sourceOffset },
    input = [first, second],
    before = f.snapshot(),
    operation = prepare(input)
  sourceOffset[0] = 999
  second.position[1] = 99
  input.reverse()
  assert.deepEqual(
    operation.movementOperations.map(row => [
      row.actor.id,
      row.reason,
      row.from.map.id,
      ...row.from.location,
      ...row.from.offset,
      row.to.map.id,
      ...row.to.location,
      ...row.to.offset,
    ]),
    [
      ['0', 'party-travel', 'owned-a', 2, 2, 0, 0, 'owned-b', 65, 3, 0, 0],
      ['npc', 'party-travel', 'owned-a', 3, 2, 17, -8, 'owned-b', 65, 4, 17, -8],
    ],
  )
  assert.equal(Object.isFrozen(operation.movementOperations), true)
  assert.equal(
    operation.movementOperations.every(
      row => Object.isFrozen(row) && Object.isFrozen(row.from) && Object.isFrozen(row.to.offset),
    ),
    true,
  )
  f.unchanged(before)
  operation.apply()
  placed(pc, f.b, [65, 3])
  placed(npc, f.b, [65, 4])
  operation.rollback()
  f.unchanged(before)
})

test('an explicit same-pose party request remains an operation while checkpoint restore bypass is explicit', () => {
  const f = fixture(),
    pc = f.add('0', 'Pc', [2, 2]),
    rows: Row[] = [{ entity: pc, destination: f.a.map, position: [2, 2] }],
    before = f.snapshot(),
    ordinary = prepare(rows),
    overlap = prepare(rows, 'validated-overlap'),
    checkpoint = prepare(rows, 'validated-overlap', undefined, 'restore')
  assert.equal(ordinary.movementOperations.length, 1)
  assert.equal(overlap.movementOperations.length, 1, 'collision policy is not checkpoint intent')
  assert.deepEqual(ordinary.movementOperations[0].from.location, ordinary.movementOperations[0].to.location)
  assert.deepEqual(checkpoint.movementOperations, [])
  assert.equal(Object.isFrozen(checkpoint.movementOperations), true)
  checkpoint.apply()
  checkpoint.rollback()
  f.unchanged(before)
  assert.throws(() => prepare(rows, 'distinct', undefined, 'unknown' as 'live'), /operation mode/)
})

test('party plans bind the physical offset component even when the source offset is supplied by AI', () => {
  const f = fixture(),
    pc = f.add('0', 'Pc', [2, 2]),
    operation = prepare([{ entity: pc, destination: f.b.map, position: [65, 3], sourceOffset: [4, -2] }]),
    original = pc.base.offset
  pc.base.offset = { x: 0, y: 0 } as typeof pc.base.offset
  assert.throws(operation.apply, /state changed/)
  assert.equal(pc.map === f.a.map, true)
  assert.deepEqual([pc.base.location.x, pc.base.location.y], [2, 2])
  pc.base.offset = original
  assert.throws(
    () => prepare([{ entity: pc, destination: f.b.map, position: [65, 3], sourceOffset: [0, 0x80000000] }]),
    /source offset/,
  )
})

test('same-map PC/NPC swaps remove every origin first and preserve exact sector registry references', () => {
  const f = fixture(),
    pc = f.add('0', 'Pc', [63, 1]),
    npc = f.add('npc', 'Npc', [64, 1]),
    before = f.snapshot()
  const operation = prepare([
    { entity: pc, destination: f.a.map, position: [64, 1] },
    { entity: npc, destination: f.a.map, position: [63, 1] },
  ])
  operation.apply()
  placed(pc, f.a, [64, 1])
  placed(npc, f.a, [63, 1])
  operation.rollback()
  f.unchanged(before)
  assert.deepEqual(f.hooks, [])
})

test('same-type NPC swaps within one shared sector preserve both entries and foreign tile descriptor properties', () => {
  const f = fixture(),
    one = f.add('one', 'Npc', [2, 2]),
    two = f.add('two', 'Npc', [3, 2]),
    foreign = f.add('foreign', 'Npc', [2, 2])
  const marker = Symbol('owned-marker'),
    bucket = f.a.tile(2, 2)!.Npc as object
  Object.defineProperty(bucket, marker, { value: foreign, configurable: false, writable: false, enumerable: false })
  const sectorRef = f.a.sector(2, 2)!.entities,
    before = f.snapshot()
  const operation = prepare([
    { entity: one, destination: f.a.map, position: [3, 2] },
    { entity: two, destination: f.a.map, position: [2, 2] },
  ])
  operation.apply()
  placed(one, f.a, [3, 2])
  placed(two, f.a, [2, 2])
  assert.strictEqual(f.a.sector(2, 2)!.entities, sectorRef)
  const changed = f.a.tile(2, 2)!.Npc as Record<string | symbol, unknown>
  assert.strictEqual(changed.foreign, foreign)
  sameDescriptor(Object.getOwnPropertyDescriptor(changed, marker), Object.getOwnPropertyDescriptor(bucket, marker))
  operation.rollback()
  f.unchanged(before)
})

test('cross-map batches can exchange NPCs in opposite directions while retaining the registered entity instances', () => {
  const f = fixture(),
    one = f.add('one', 'Npc', [5, 5]),
    two = f.add('two', 'Npc', [6, 6], f.b),
    before = f.snapshot()
  const operation = prepare([
    { entity: one, destination: f.b.map, position: [6, 6] },
    { entity: two, destination: f.a.map, position: [5, 5] },
  ])
  operation.apply()
  placed(one, f.b, [6, 6])
  placed(two, f.a, [5, 5])
  assert.strictEqual(f.entities.get('one'), one)
  assert.strictEqual(f.entities.get('two'), two)
  operation.rollback()
  f.unchanged(before)
})

test('explicit validated checkpoint overlap preserves PC and dead/Off NPC membership at one tile and rolls back exact references', () => {
  const f = fixture(),
    pc = f.add('0', 'Pc', [2, 2]),
    corpse = f.add('corpse', 'Npc', [3, 2])
  corpse.combatLife = 'dead'
  corpse.scriptOff = true
  const rows: Row[] = [
    { entity: pc, destination: f.b.map, position: [65, 3] },
    { entity: corpse, destination: f.b.map, position: [65, 3] },
  ]
  const before = f.snapshot()
  assert.throws(() => prepare(rows), /Duplicate party destination/)
  f.unchanged(before)
  const operation = prepare(rows, 'validated-overlap')
  operation.apply()
  placed(pc, f.b, [65, 3])
  placed(corpse, f.b, [65, 3])
  assert.strictEqual(f.b.tile(65, 3)!.Pc!['0'], pc)
  assert.strictEqual((f.b.tile(65, 3)!.Npc as Record<string, AuthorityEntity>).corpse, corpse)
  assert.equal(corpse.combatLife, 'dead')
  assert.equal(corpse.scriptOff, true)
  assert.deepEqual(f.hooks, [])
  operation.rollback()
  f.unchanged(before)
})

test('validated overlap merges two NPCs in the same bucket without losing either identity or unrelated occupants', () => {
  const f = fixture(),
    one = f.add('one', 'Npc', [2, 2]),
    two = f.add('two', 'Npc', [3, 2]),
    foreign = f.add('foreign', 'Npc', [65, 3], f.b)
  one.combatLife = 'dead'
  two.scriptOff = true
  const rows: Row[] = [
    { entity: one, destination: f.b.map, position: [65, 3] },
    { entity: two, destination: f.b.map, position: [65, 3] },
  ]
  const before = f.snapshot()
  assert.throws(() => prepare(rows, 'distinct'), /Duplicate party destination/)
  f.unchanged(before)
  const operation = prepare(rows, 'validated-overlap')
  operation.apply()
  placed(one, f.b, [65, 3])
  placed(two, f.b, [65, 3])
  const bucket = f.b.tile(65, 3)!.Npc as Record<string, AuthorityEntity>
  assert.deepEqual(Object.keys(bucket).sort(), ['foreign', 'one', 'two'])
  assert.strictEqual(bucket.foreign, foreign)
  assert.strictEqual(f.b.sector(65, 3)!.entities.get(foreign.id), foreign)
  assert.deepEqual(f.hooks, [])
  operation.rollback()
  f.unchanged(before)
  assert.throws(
    () =>
      prepare(
        [
          { entity: one, destination: f.b.map, position: [65, 3] },
          { entity: one, destination: f.b.map, position: [65, 3] },
        ],
        'validated-overlap',
      ),
    /Duplicate party entity/,
  )
  f.unchanged(before)
})

test('unknown destination policies fail before inspecting or mutating the placement batch', () => {
  const f = fixture(),
    npc = f.add('npc', 'Npc', [2, 2]),
    before = f.snapshot()
  for (const policy of ['overlap', '', null, false, {}, 1]) {
    assert.throws(
      () => prepare([{ entity: npc, destination: f.b.map, position: [65, 3] }], policy as 'distinct'),
      /Invalid party destination policy/,
    )
    f.unchanged(before)
  }
})

test('same-position rows still validate exact source tile, type bucket and sector membership', () => {
  for (const kind of ['missing-tile', 'wrong-instance', 'wrong-bucket', 'missing-sector', 'replaced-sector'] as const) {
    const f = fixture(),
      npc = f.add('npc', 'Npc', [3, 3]),
      tile = f.a.tile(3, 3)!,
      sector = f.a.sector(3, 3)!
    if (kind === 'missing-tile') delete (tile.Npc as Record<string, AuthorityEntity>)[npc.id]
    if (kind === 'wrong-instance') (tile.Npc as Record<string, AuthorityEntity>)[npc.id] = { ...npc }
    if (kind === 'wrong-bucket') tile.Pc = { [npc.id]: npc }
    if (kind === 'missing-sector') sector.entities.delete(npc.id)
    if (kind === 'replaced-sector') sector.entities.set(npc.id, { ...npc })
    const before = f.snapshot()
    assert.throws(() => prepare([{ entity: npc, destination: f.a.map, position: [3, 3] }]), /Party /, kind)
    f.unchanged(before)
  }
  const f = fixture(),
    npc = f.add('npc', 'Npc', [3, 3]),
    before = f.snapshot()
  const operation = prepare([{ entity: npc, destination: f.a.map, position: [3, 3] }])
  operation.apply()
  f.unchanged(before)
  operation.rollback()
  f.unchanged(before)
})

test('duplicate entities, duplicate destinations, foreign worlds and unregistered clones are rejected before writes', () => {
  for (const kind of ['same-instance', 'same-id', 'destination', 'foreign-world', 'clone', 'type'] as const) {
    const f = fixture(),
      one = f.add('one', 'Npc', [2, 2]),
      two = f.add('two', 'Npc', [3, 2]),
      rows: Row[] = [
        { entity: one, destination: f.b.map, position: [4, 4] },
        { entity: two, destination: f.b.map, position: [5, 4] },
      ]
    if (kind === 'same-instance') rows[1].entity = one
    if (kind === 'same-id') two.id = one.id
    if (kind === 'destination') rows[1].position = [4, 4]
    if (kind === 'foreign-world') rows[1].destination = fixture().b.map
    if (kind === 'clone') rows[1].entity = { ...two }
    if (kind === 'type') two.base.type = 'Container'
    const before = f.snapshot()
    assert.throws(() => prepare(rows), /party|Party|registered|Duplicate|Only/, kind)
    f.unchanged(before)
  }
})

test('missing, corrupt, duplicated, mixed or unloaded sector registries reject the whole batch', () => {
  for (const kind of [
    'missing-source',
    'replaced-source',
    'duplicate-target',
    'unloaded-source',
    'unloaded-target',
    'bad-map',
    'missing-method',
  ] as const) {
    const f = fixture(),
      pc = f.add('0', 'Pc', [2, 2]),
      npc = f.add('npc', 'Npc', [3, 2])
    const source = f.a.sector(3, 2)!,
      target = f.b.sector(65, 3)!
    if (kind === 'missing-source') source.entities.delete(npc.id)
    if (kind === 'replaced-source') source.entities.set(npc.id, { ...npc })
    if (kind === 'duplicate-target') target.entities.set(npc.id, npc)
    if (kind === 'unloaded-source') f.a.unloaded.add('0,0')
    if (kind === 'unloaded-target') f.b.unloaded.add('1,0')
    if (kind === 'bad-map') (target as unknown as { entities: unknown }).entities = {}
    if (kind === 'missing-method')
      delete (f.b.map as unknown as { getSectorFromLocation?: unknown }).getSectorFromLocation
    // A corrupt Map is itself the requested baseline; the snapshot helper only
    // understands proper registries, so retain the other observable fields here.
    if (kind === 'bad-map') {
      const pcPoint = [pc.base.location.x, pc.base.location.y],
        npcPoint = [npc.base.location.x, npc.base.location.y]
      assert.throws(
        () =>
          prepare([
            { entity: pc, destination: f.b.map, position: [65, 2] },
            { entity: npc, destination: f.b.map, position: [65, 3] },
          ]),
        /sector/,
      )
      assert.deepEqual([pc.base.location.x, pc.base.location.y], pcPoint)
      assert.deepEqual([npc.base.location.x, npc.base.location.y], npcPoint)
      continue
    }
    const before = f.snapshot()
    assert.throws(
      () =>
        prepare([
          { entity: pc, destination: f.b.map, position: [65, 2] },
          { entity: npc, destination: f.b.map, position: [65, 3] },
        ]),
      /sector/,
      kind,
    )
    f.unchanged(before)
  }
})

test('a last malformed row, nonwritable coordinate, bucket, map or sector leaves all earlier rows unchanged', () => {
  for (const kind of ['last-row', 'coordinate', 'bucket', 'map', 'sector'] as const) {
    const f = fixture(),
      pc = f.add('0', 'Pc', [2, 2]),
      npc = f.add('npc', 'Npc', [3, 2]),
      destination = f.b.tile(65, 3)!
    if (kind === 'coordinate')
      Object.defineProperty(npc.base.location, 'x', { value: 3, writable: false, configurable: true })
    if (kind === 'bucket')
      Object.defineProperty(destination, 'Npc', { value: undefined, writable: false, configurable: true })
    if (kind === 'map') Object.defineProperty(npc, 'map', { value: f.a.map, writable: false, configurable: true })
    if (kind === 'sector')
      Object.defineProperty(f.b.sector(65, 3)!, 'entities', {
        value: f.b.sector(65, 3)!.entities,
        writable: false,
        configurable: true,
      })
    const before = f.snapshot()
    assert.throws(
      () =>
        prepare([
          { entity: pc, destination: f.b.map, position: [65, 2] },
          { entity: npc, destination: f.b.map, position: kind === 'last-row' ? [65, 0.5] : [65, 3] },
        ]),
      /Invalid|not writable/,
      kind,
    )
    f.unchanged(before)
  }
})

test('preparation copies caller rows and coordinates, and caller mutations cannot redirect the transaction', () => {
  const f = fixture(),
    npc = f.add('npc', 'Npc', [2, 2]),
    row: Row = { entity: npc, destination: f.b.map, position: [65, 3] },
    input = [row]
  const operation = prepare(input)
  row.position[0] = 66
  row.position = [67, 4]
  row.destination = f.a.map
  row.entity = { ...npc }
  input.length = 0
  operation.apply()
  placed(npc, f.b, [65, 3])
  assert.deepEqual(f.hooks, [])
})

test('stale exact entity, component, origin, destination, world or lookup state rejects apply before any write', () => {
  for (const kind of [
    'entity-registration',
    'base',
    'location',
    'origin-entry',
    'origin-descriptor',
    'origin-bucket',
    'target-entry',
    'target-tile',
    'getTile',
    'sector-entry',
    'sector-map',
    'sector-lookup',
    'world-registry',
    'world-map',
    'nonextensible-target',
  ] as const) {
    const f = fixture(),
      pc = f.add('0', 'Pc', [2, 2]),
      npc = f.add('npc', 'Npc', [3, 2]),
      destination = f.b.tile(65, 3)!
    const operation = prepare([
      { entity: pc, destination: f.b.map, position: [65, 2] },
      { entity: npc, destination: f.b.map, position: [65, 3] },
    ])
    if (kind === 'entity-registration') f.entities.set(npc.id, { ...npc })
    if (kind === 'base') npc.base = { ...npc.base }
    if (kind === 'location')
      npc.base.location = Object.assign(Object.create(Object.getPrototypeOf(npc.base.location)), npc.base.location)
    if (kind === 'origin-entry') (f.a.tile(3, 2)!.Npc as Record<string, AuthorityEntity>)[npc.id] = { ...npc }
    if (kind === 'origin-descriptor')
      Object.defineProperty(npc.base.location, 'x', { value: 3, enumerable: false, writable: true, configurable: true })
    if (kind === 'origin-bucket') f.a.tile(3, 2)!.Npc = { npc }
    if (kind === 'target-entry') destination.Npc = { foreign: npc }
    if (kind === 'target-tile') f.b.tiles.set('65,3', { type: 'Ground' })
    if (kind === 'getTile') {
      const previous = f.b.map.getTile
      f.b.map.getTile = (x, y) => previous(x, y)
    }
    if (kind === 'sector-entry') f.a.sector(3, 2)!.entities.set('foreign', pc)
    if (kind === 'sector-map') f.a.sector(3, 2)!.entities = new Map(f.a.sector(3, 2)!.entities)
    if (kind === 'sector-lookup') {
      const map = f.b.map as unknown as { getSectorFromLocation(point: object): Sector }
      const previous = map.getSectorFromLocation
      map.getSectorFromLocation = point => previous(point)
    }
    if (kind === 'world-registry') (f.a.map.authorityWorld!.maps as Map<string, AuthorityMap>).set('extra', f.b.map)
    if (kind === 'world-map')
      Object.defineProperty(f.b.map, 'authorityWorld', { value: { ...f.a.map.authorityWorld }, configurable: true })
    if (kind === 'nonextensible-target') Object.preventExtensions(destination)
    const before = f.snapshot()
    assert.throws(() => operation.apply(), /changed|extensible/, kind)
    f.unchanged(before)
    assert.throws(() => operation.apply(), /already been used/, kind)
    operation.rollback()
    f.unchanged(before)
  }
})

test('rollback preflights superseded fields and detached input/output contents without undoing any later state', () => {
  for (const kind of [
    'coordinate',
    'target-bucket',
    'target-contents',
    'old-contents',
    'sector-contents',
    'old-sector-contents',
    'sector-reference',
  ] as const) {
    const f = fixture(),
      pc = f.add('0', 'Pc', [2, 2]),
      npc = f.add('npc', 'Npc', [3, 2]),
      oldBucket = f.a.tile(3, 2)!.Npc as Record<string, AuthorityEntity>,
      oldSector = f.a.sector(3, 2)!.entities
    const operation = prepare([
      { entity: pc, destination: f.b.map, position: [65, 2] },
      { entity: npc, destination: f.b.map, position: [65, 3] },
    ])
    operation.apply()
    if (kind === 'coordinate') npc.base.location.x = 66
    if (kind === 'target-bucket') f.b.tile(65, 3)!.Npc = { npc }
    if (kind === 'target-contents') (f.b.tile(65, 3)!.Npc as Record<string, AuthorityEntity>).foreign = pc
    if (kind === 'old-contents') oldBucket.foreign = pc
    if (kind === 'sector-contents') f.b.sector(65, 3)!.entities.set('foreign', pc)
    if (kind === 'old-sector-contents') oldSector.set('foreign', pc)
    if (kind === 'sector-reference') f.b.sector(65, 3)!.entities = new Map(f.b.sector(65, 3)!.entities)
    const before = f.snapshot()
    assert.throws(() => operation.rollback(), /changed/, kind)
    f.unchanged(before)
    assert.throws(() => operation.apply(), /already been used/, kind)
  }
})

test('prototype, flag and optional ECS component identity changes reject apply and superseded rollback atomically', () => {
  for (const phase of ['apply', 'rollback'] as const)
    for (const kind of [
      'prototype',
      'prototype-descriptor',
      'flags',
      'npc-replaced',
      'critter-replaced',
      'npc-added',
      'critter-added',
      'npc-removed',
      'critter-removed',
    ] as const) {
      const f = fixture(),
        pc = f.add('0', 'Pc', [2, 2]),
        npc = f.add('npc', 'Npc', [3, 2])
      if (kind === 'npc-replaced' || kind === 'npc-removed') npc.npc = { conversationSupported: true }
      if (kind === 'critter-replaced' || kind === 'critter-removed')
        npc.critter = { inventory: [], inventoryIndex: 0, inventorySource: 0 }
      const operation = prepare([
        { entity: pc, destination: f.b.map, position: [65, 2] },
        { entity: npc, destination: f.b.map, position: [65, 3] },
      ])
      if (phase === 'rollback') operation.apply()
      if (kind === 'prototype') npc.base.prototype++
      if (kind === 'prototype-descriptor')
        Object.defineProperty(npc.base, 'prototype', {
          value: npc.base.prototype,
          writable: true,
          configurable: true,
          enumerable: false,
        })
      if (kind === 'flags') npc.base.flags = { ...npc.base.flags }
      if (kind === 'npc-replaced' || kind === 'npc-added') npc.npc = { ...npc.npc }
      if (kind === 'critter-replaced' || kind === 'critter-added')
        npc.critter = { inventory: [], inventoryIndex: 0, inventorySource: 0 }
      if (kind === 'npc-removed') delete npc.npc
      if (kind === 'critter-removed') delete npc.critter
      const before = f.snapshot()
      assert.throws(() => (phase === 'apply' ? operation.apply() : operation.rollback()), /changed/, `${phase}/${kind}`)
      f.unchanged(before)
      assert.deepEqual(f.hooks, [])
    }
})

test('replay is rejected, rollback is idempotent and rollback before apply revokes an unused transaction', () => {
  const f = fixture(),
    npc = f.add('npc', 'Npc', [2, 2]),
    before = f.snapshot()
  const operation = prepare([{ entity: npc, destination: f.b.map, position: [65, 3] }])
  operation.apply()
  assert.throws(() => operation.apply(), /already been used/)
  operation.rollback()
  f.unchanged(before)
  operation.rollback()
  f.unchanged(before)
  assert.throws(() => operation.apply(), /already been used/)
  const unused = prepare([{ entity: npc, destination: f.b.map, position: [65, 3] }])
  unused.rollback()
  assert.throws(() => unused.apply(), /already been used/)
  f.unchanged(before)
})

test('owned mocks can omit sectors on both maps, and independent worlds never leak placement state', () => {
  const f = fixture({ sectors: false }),
    isolated = fixture({ sectors: false }),
    npc = f.add('npc', 'Npc', [2, 2]),
    other = isolated.add('npc', 'Npc', [2, 2]),
    untouched = isolated.snapshot()
  const operation = prepare([{ entity: npc, destination: f.b.map, position: [65, 3] }])
  operation.apply()
  assert.strictEqual(npc.map, f.b.map)
  assert.strictEqual((f.b.tile(65, 3)!.Npc as Record<string, AuthorityEntity>).npc, npc)
  isolated.unchanged(untouched)
  assert.strictEqual(other.map, isolated.a.map)
  operation.rollback()
  isolated.unchanged(untouched)
  assert.deepEqual(f.hooks, [])
  const different = isolated.add('different', 'Npc', [7, 7]),
    independent = isolated.snapshot(),
    baseline = f.snapshot()
  assert.throws(
    () =>
      prepare([
        { entity: npc, destination: f.a.map, position: [3, 3] },
        { entity: different, destination: isolated.a.map, position: [4, 4] },
      ]),
    /worlds/,
  )
  isolated.unchanged(independent)
  f.unchanged(baseline)
})

test('invalid batch sizes, fractional points and unavailable geometry have no effects', () => {
  const f = fixture(),
    npc = f.add('npc', 'Npc', [2, 2]),
    before = f.snapshot()
  assert.throws(() => prepare([]), /batch/)
  assert.throws(
    () => prepare(Array(65538).fill({ entity: npc, destination: f.b.map, position: [65, 3] as Position })),
    /batch/,
  )
  assert.throws(() => prepare([{ entity: npc, destination: f.b.map, position: [65, Number.NaN] }]), /row/)
  assert.throws(() => prepare([{ entity: npc, destination: f.b.map, position: [128, 3] }]), /geometry/)
  const getTile = f.b.map.getTile
  f.b.map.getTile = (x, y) => (x === 128 ? getTile(127, y) : getTile(x, y))
  assert.throws(() => prepare([{ entity: npc, destination: f.b.map, position: [128, 3] }]), /geometry/)
  f.unchanged(before)
})

test('genuine party physical phase metadata preserves selected rows through apply undo and counterfeit refusal', () => {
  const f = fixture(),
    actor = f.add('phase', 'Npc', [63, 1]),
    before = f.snapshot(),
    input: Row = { entity: actor, destination: f.a.map, position: [64, 2] },
    operation = prepare([input]),
    image = readPhysical(operation),
    row = image.rows[0]!
  assert.equal(image.phase, 'prepared')
  assert.equal(image.rows.length, 1)
  assert.equal(row.entity === actor, true)
  assert.equal(row.source === f.a.map, true)
  assert.equal(row.destination === f.a.map, true)
  assert.deepEqual(row.origin, [63, 1])
  assert.deepEqual(row.position, [64, 2])
  assert.equal(Object.isFrozen(image) && Object.isFrozen(image.rows) && Object.isFrozen(row), true)
  input.position[0] = 70
  f.unchanged(before)
  let calls = 0
  const forged = new Proxy(
    {},
    {
      get() {
        calls++
        throw new Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw new Error('supplier')
      },
    },
  )
  for (const value of [{}, { ...operation }, Object.create(operation), forged])
    assert.throws(() => readPhysical(value as typeof operation), /Genuine prepared party physical producer/)
  assert.equal(calls, 0)
  operation.preflightApply()
  operation.apply()
  assert.equal(readPhysical(operation).phase, 'applied')
  assert.equal(readPhysical(operation).rows === image.rows, true)
  placed(actor, f.a, [64, 2])
  assert.equal(image.phase, 'prepared', 'earlier snapshot is immutable DATA, not a mutable phase capability')
  const point = actor.base.location,
    x = Object.getOwnPropertyDescriptor(point, 'x')!
  Object.defineProperty(point, 'x', { ...x, value: 65 })
  assert.throws(() => readPhysical(operation), /physical placement DATA differs/)
  Object.defineProperty(point, 'x', x)
  operation.preflightRollback()
  operation.rollback()
  assert.equal(readPhysical(operation).phase, 'rolled-back')
  f.unchanged(before)
  assert.throws(() => operation.apply(), /already been used/)
})

test('party physical phase metadata reports failed before-world apply without inventing a successful pose', () => {
  const f = fixture(),
    actor = f.add('failed-phase', 'Npc', [2, 2]),
    before = f.snapshot(),
    operation = prepare([{ entity: actor, destination: f.a.map, position: [3, 2] }]),
    type = Object.getOwnPropertyDescriptor(actor.base, 'type')!
  Object.defineProperty(actor.base, 'type', { ...type, value: 'Pc' })
  assert.throws(() => operation.apply(), /state changed/)
  Object.defineProperty(actor.base, 'type', type)
  const image = readPhysical(operation)
  assert.equal(image.phase, 'failed')
  assert.deepEqual(image.rows[0]!.origin, [2, 2])
  assert.deepEqual(image.rows[0]!.position, [3, 2])
  f.unchanged(before)
})
