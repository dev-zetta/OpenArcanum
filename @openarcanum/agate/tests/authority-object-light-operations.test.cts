// SPDX-License-Identifier: GPL-3.0-or-later
// Producer DTO translation only. These actors/maps deliberately grant no ECS,
// source or candidate authority; the population host authenticates that later.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
type Actor = import('../dist-types/server/authority/AuthorityTypes').AuthorityEntity
type MapType = import('../dist-types/server/authority/AuthorityTypes').AuthorityMap
type State = import('../dist-types/server/authority/AuthorityItemSpatialOperations').AuthorityItemSpatialState
type Input = import('../dist-types/server/authority/AuthorityObjectLightOperations').AuthorityObjectLightOperationInput
let objectLightOperations: typeof import('../dist-types/server/authority/AuthorityObjectLightOperations').objectLightOperations
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    entryPoints: ['@openarcanum/agate/src/server/authority/AuthorityObjectLightOperations.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'object-light-operations-bundle.cjs'), module) as InstanceType<
    typeof Module
  > & { _compile(source: string, filename: string): void }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  ;({ objectLightOperations } = compiled.exports)
})
const actor = { id: 'owned-A' } as Actor,
  other = { id: 'owned-B' } as Actor
const map = { id: 'Owned camp' } as MapType,
  annex = { id: 'Owned annex' } as MapType
function state(
  location: [number, number] = [3, 4],
  offset: [number, number] = [0, 0],
  parent: string | null = null,
  baseFlags = parent ? 0x1000 : 0,
  world = map,
): State {
  return {
    map: world,
    location,
    offset,
    parent,
    facts: { id: 'untrusted-display-id', type: 14, baseFlags, screenOffset: offset, currentArtId: null },
  }
}
const spatialPose = (value: State) => ({ map: value.map, location: value.location, offset: value.offset })
function scalar(rows: ReturnType<typeof objectLightOperations>) {
  return rows.map(row => ({
    kind: row.kind,
    actor: row.actor === actor ? 'A' : row.actor === other ? 'B' : '?',
    ...('mapId' in row ? { mapId: row.mapId, location: row.location } : {}),
    ...('offset' in row ? { offset: row.offset } : {}),
    ...('word' in row ? { word: row.word } : {}),
    ...('mask' in row ? { mask: row.mask } : {}),
  }))
}

test('copy allocation, Find, world-entry and later move remain separate reached phases', () => {
  const birth = state(),
    dynamic = state([3, 4], [0, 0], null, 0x2000),
    moved = state([5, 6], [-2, 3], null, 0x2000)
  const input: Input[] = [
    { kind: 'admit', actor, from: null, to: birth },
    { kind: 'find-attach', actor, from: birth, to: birth },
    { kind: 'facts', actor, from: birth, to: dynamic },
    { kind: 'world-entry', actor, from: dynamic, to: dynamic, loadedAt: { map, location: [3, 4] } },
    { kind: 'move', movement: { actor, from: spatialPose(dynamic), to: spatialPose(moved), reason: 'npc-step' } },
  ]
  assert.deepEqual(scalar(objectLightOperations(input)), [
    { kind: 'admit', actor: 'A' },
    { kind: 'synchronize', actor: 'A', mapId: 'Owned camp', location: [3, 4], offset: [0, 0] },
    { kind: 'move', actor: 'A', mapId: 'Owned camp', location: [5, 6], offset: [-2, 3] },
  ])
})
test('ground pickup captures current node fields before removal while cleanup does not capture', () => {
  const before = state(),
    held = state([3, 4], [0, 0], 'holder')
  const pickup = objectLightOperations([{ kind: 'pickup', actor, from: before, to: held }])
  const destroy = objectLightOperations([{ kind: 'destroy', actor, from: before, to: state([3, 4], [0, 0], null, 1) }])
  assert.deepEqual(scalar(pickup), [
    { kind: 'capture', actor: 'A' },
    { kind: 'remove', actor: 'A' },
  ])
  assert.deepEqual(scalar(destroy), [
    { kind: 'remove', actor: 'A' },
    { kind: 'mask-render', actor: 'A', mask: 0x89ffffff },
  ])
  assert.equal(
    destroy.some(row => row.kind === 'retire'),
    false,
    'logical Destroyed keeps its active allocation binding',
  )
})
test('drop resets the full render word before synchronizing at captured current pose', () => {
  const to = state([11, 7], [0, 0], null, 0x2000, annex)
  assert.deepEqual(
    scalar(objectLightOperations([{ kind: 'drop', actor, from: state([3, 4], [5, -2], 'holder'), to }])),
    [
      { kind: 'render', actor: 'A', word: 0 },
      { kind: 'synchronize', actor: 'A', mapId: 'Owned annex', location: [11, 7], offset: [0, 0] },
    ],
  )
})
test('held destruction preserves its explicit drop-sync then cleanup-remove prefix', () => {
  const held = state([3, 4], [8, 9], 'holder'),
    dropped = state([7, 8]),
    destroyed = state([7, 8], [0, 0], null, 1)
  assert.deepEqual(
    scalar(
      objectLightOperations([
        { kind: 'drop', actor, from: held, to: dropped },
        { kind: 'destroy', actor, from: dropped, to: destroyed },
      ]),
    ),
    [
      { kind: 'render', actor: 'A', word: 0 },
      { kind: 'synchronize', actor: 'A', mapId: 'Owned camp', location: [7, 8], offset: [0, 0] },
      { kind: 'remove', actor: 'A' },
      { kind: 'mask-render', actor: 'A', mask: 0x89ffffff },
    ],
  )
})
test('Find, facts and ordinary held insertion do not invent light sync, movement or removal', () => {
  const before = state(),
    held = state([3, 4], [0, 0], 'holder')
  assert.deepEqual(
    objectLightOperations([
      { kind: 'find-attach', actor, from: before, to: before },
      { kind: 'facts', actor, from: before, to: before },
      { kind: 'held-insert', actor, from: before, to: held },
    ]),
    [],
  )
})
test('world-entry sync uses actor LOCATION and offset rather than the sector-lock request', () => {
  const to = state([5, 6], [-7, 8], null, 0x2000)
  assert.deepEqual(
    scalar(
      objectLightOperations([
        { kind: 'world-entry', actor, from: to, to, loadedAt: { map: annex, location: [65, 66] } },
      ]),
    ),
    [{ kind: 'synchronize', actor: 'A', mapId: 'Owned camp', location: [5, 6], offset: [-7, 8] }],
  )
})
test('move selects equal-LOCATION offset only and preserves source order without adding a later mode2 sync', () => {
  const a = state(),
    b = state([3, 4], [4, -3]),
    c = state([70, 4], [0, 0]),
    d = state([7, 8], [0, 0], null, 0, annex)
  const move = (who: Actor, from: State, to: State): Input => ({
    kind: 'move',
    movement: { actor: who, from: spatialPose(from), to: spatialPose(to), reason: 'party-travel' },
  })
  assert.deepEqual(scalar(objectLightOperations([move(actor, a, b), move(other, a, c), move(actor, b, d)])), [
    { kind: 'offset', actor: 'A', offset: [4, -3] },
    { kind: 'move', actor: 'B', mapId: 'Owned camp', location: [70, 4], offset: [0, 0] },
    { kind: 'move', actor: 'A', mapId: 'Owned annex', location: [7, 8], offset: [0, 0] },
  ])
})
test('an explicit equal owner-pose request still reaches offset-only movement for independently animated nodes', () => {
  const current = state()
  assert.deepEqual(
    scalar(
      objectLightOperations([
        {
          kind: 'move',
          movement: { actor, from: spatialPose(current), to: spatialPose(current), reason: 'original-center' },
        },
      ]),
    ),
    [{ kind: 'offset', actor: 'A', offset: [0, 0] }],
  )
})
test('compatibility birth requires an explicit modern policy and admits without world-entry inference', () => {
  const rows: Input[] = [{ kind: 'birth', actor, from: null, to: state() }]
  assert.throws(() => objectLightOperations(rows), /explicit modern admission/)
  assert.deepEqual(scalar(objectLightOperations(rows, { modernBirthAdmission: true })), [{ kind: 'admit', actor: 'A' }])
  assert.throws(() => objectLightOperations(rows, { modernBirthAdmission: false }), /explicit modern admission/)
})
test('copied output is immutable and detached from later producer-coordinate edits', () => {
  const location: [number, number] = [3, 4],
    offset: [number, number] = [0, 0],
    to = state(location, offset),
    rows = objectLightOperations([{ kind: 'drop', actor, from: state([1, 1], [0, 0], 'holder'), to }])
  location[0] = 99
  offset[0] = 88
  assert.equal(Object.isFrozen(rows) && rows.every(Object.isFrozen), true)
  const sync = rows[1]!
  assert.equal(sync.actor === actor, true)
  assert.equal('location' in sync && Object.isFrozen(sync.location) && Object.isFrozen(sync.offset), true)
  assert.deepEqual(scalar(rows)[1], {
    kind: 'synchronize',
    actor: 'A',
    mapId: 'Owned camp',
    location: [3, 4],
    offset: [0, 0],
  })
})
test('drop rejects invented nonzero offsets, retained parent and Inventory-set destination facts', () => {
  for (const to of [state([3, 4], [1, 0]), state([3, 4], [0, 0], 'holder'), state([3, 4], [0, 0], null, 0x1000)]) {
    assert.throws(
      () => objectLightOperations([{ kind: 'drop', actor, from: state([3, 4], [0, 0], 'holder'), to }]),
      /native drop/,
    )
  }
})
test('unknown operations, sparse plans, proxies and accessors fail before executing producer callbacks', () => {
  let reads = 0
  const bad: unknown[] = [
    [{ kind: 'invent-sync', actor, from: state(), to: state() }],
    Array(1),
    [
      new Proxy(
        {},
        {
          get() {
            reads++
            throw Error('unreachable')
          },
        },
      ),
    ],
    [
      {
        get kind() {
          reads++
          throw Error('unreachable')
        },
        actor,
        from: null,
        to: state(),
      },
    ],
  ]
  const point = [3, 4]
  Object.defineProperty(point, '0', {
    get() {
      reads++
      throw Error('unreachable')
    },
  })
  bad.push([
    {
      kind: 'move',
      movement: {
        actor,
        from: spatialPose(state()),
        to: { ...spatialPose(state()), location: point },
        reason: 'pc-step',
      },
    },
  ])
  for (const value of bad) assert.throws(() => objectLightOperations(value as Input[]), /operation|sequence|point/)
  const options = {
    get modernBirthAdmission() {
      reads++
      throw Error('unreachable')
    },
  }
  assert.throws(() => Reflect.apply(objectLightOperations, undefined, [[], options]), /Boolean/)
  assert.equal(reads, 0)
})
module.exports = {}
