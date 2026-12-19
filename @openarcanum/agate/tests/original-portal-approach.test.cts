// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored source-shaped objects; no original game payloads.
import type {
  AuthorityEntity,
  AuthorityMap,
  PendingUse,
  VisualFrame,
} from '../dist-types/server/authority/AuthorityTypes'
import type { ScriptDefinition, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
import type Entity from '../dist-types/shared/entity/Entity'
import type { RawEntityDocument } from '../dist-types/shared/entity/EntityData'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { EventEmitter } = require('node:events') as typeof import('node:events')
let Doors: typeof import('../dist-types/server/authority/DoorInteractions').default
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let Location: typeof import('../dist-types/shared/Location').default
let Flags: typeof import('../dist-types/shared/Flags').default
let Manager: typeof import('../dist-types/shared/entity/Manager').default
let bindWorld: typeof import('../dist-types/server/authority/AuthorityWorldScope').bindAuthorityWorld
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {default as Doors} from './server/authority/DoorInteractions';",
        "export {default as Engine} from './shared/scripting/ScriptEngine';",
        "export {default as Location} from './shared/Location';",
        "export {default as Flags} from './shared/Flags';",
        "export {default as Manager} from './shared/entity/Manager';",
        "export {bindAuthorityWorld as bindWorld} from './server/authority/AuthorityWorldScope';",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-portal-approach.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ Doors, Engine, Location, Flags, Manager, bindWorld } = compiled.exports)
})
const SOURCE = 'Owned/Sector/0/0/Portal/door.json'
function flags(names: string[] = []) {
  const result = new Flags()
  result.set(names)
  return result
}
function fixture(
  names: string[] = [],
  {
    legacy = false,
    enabled = false,
    open = false,
    unadmittedFrames = [],
  }: { legacy?: boolean; enabled?: boolean; open?: boolean; unadmittedFrames?: readonly number[] } = {},
) {
  const entities = new Map<string, AuthorityEntity>()
  const map = {
    id: 'Owned',
    width: 10,
    height: 10,
    entityManager: { entities },
    getTile: () => undefined,
    pathFind: { findPath: () => [] },
    isTileBlocked: () => false,
  } as unknown as AuthorityMap
  const art: VisualFrame = legacy
    ? { type: 'Portal', category: 'Door', side: 2, stage: open ? 3 : 0 }
    : { type: 'Portal', artIdentityVersion: 1, rawId: (0x30001400 | (open ? 3 << 14 : 0)) >>> 0, rotation: 0, frame: 0 }
  const door = {
    id: 'door-runtime',
    sourcePath: SOURCE,
    map,
    base: { type: 'Portal', prototype: 2028, location: new Location(3, 3), flags: flags() },
    portal: { flags: flags(names), keyID: 77 },
    visual: { getCurrent: () => art },
  } as AuthorityEntity
  const actor = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, location: new Location(2, 3), flags: flags() },
  } as AuthorityEntity
  entities.set(door.id, door)
  entities.set(actor.id, actor)
  const unadmitted = unadmittedFrames.map((frame, index) => {
    const visual: VisualFrame = { type: 'Portal', artIdentityVersion: 1, rawId: (0x30001400 | (frame << 14)) >>> 0 }
    const entity: AuthorityEntity = {
      id: 'unadmitted-' + frame,
      sourcePath: `Owned/Sector/0/0/Portal/unadmitted-${frame}.json`,
      map,
      base: { type: 'Portal', prototype: 2028, location: new Location(5, index + 5), flags: flags() },
      portal: { flags: flags(), keyID: 0 },
      visual: { getCurrent: () => visual },
    }
    entities.set(entity.id, entity)
    return entity
  })
  const doors = new Doors(map)
  if (enabled) doors.enableOriginalActions()
  const definition: ScriptDefinition = {
    id: 'owned:unlock',
    name: 'Owned Unlock',
    realm: 'server',
    entryPoints: {
      0(ctx) {
        ctx.shared.variable(0).value++
        ctx.game.random(1, 100000)
        return { kind: 'skip-default' }
      },
    },
  }
  const engine = new Engine({
    seed: 123,
    resolver: {
      contentIdentity: 'owned-portal-approach',
      resolve: id => (id === definition.id ? definition : undefined),
    },
    host: {
      getObject: id => (id === '0' ? { id, type: 'Pc' } : id === SOURCE ? { id, type: 'Portal' } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
  })
  engine.registerAttachment(SOURCE + '#3', { scriptId: definition.id, counters: [0, 0, 0, 0] })
  const pending = (): PendingUse => ({
    targetId: SOURCE,
    entity: door,
    location: [3, 3],
    expectedOpen: doors.states.get(SOURCE)!.open,
  })
  const stage = (draft: ScriptTransactionDraft, open: boolean, request = pending()) =>
    doors.stageGoalFrame(request, actor, map, open, draft)
  return { entities, map, door, actor, art, unadmitted, doors, engine, pending, stage }
}

async function wrappedFixture(t: import('node:test').TestContext, extra: Record<string, unknown> = {}) {
  const events = new EventEmitter()
  const prototypeArt = {
    type: 'Portal',
    artIdentityVersion: 1,
    rawId: 0x30000400,
    resourcePath: 'Original/portal/owned-prototype',
    frame: 0,
    stage: 'North',
    rotation: 0,
    palette: 1,
    variant: 1,
    flipped: true,
    originalFlags: 1,
  }
  const documents = new Map<string, RawEntityDocument>([
    [
      '2028',
      {
        Base: { type: 'Portal', prototype: 2028, location: [3, 3], offset: [0, 0], flags: [] },
        Portal: { flags: ['Locked', 'NeverLocked'], keyID: 0 },
        Visual: { classes: { current: prototypeArt } },
      },
    ],
    ['16086', { Base: { type: 'Pc', prototype: 16086, location: [2, 3], offset: [0, 0], flags: [] } }],
  ])
  const manager = new Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(id: string) {
        const raw = documents.get(id)
        if (!raw) throw new Error('Missing owned wrapped prototype ' + id)
        return structuredClone(raw)
      },
    },
  } as unknown as ConstructorParameters<typeof Manager>[0])
  const map = {
    id: 'Owned',
    width: 10,
    height: 10,
    entityManager: manager,
    world: { events },
    pathFind: { findPath: () => [] },
    getTile: () => undefined,
    isTileBlocked: () => false,
  } as unknown as AuthorityMap
  await manager.loadPrototype('2028', '2028')
  await manager.loadPrototype('16086', '16086')
  const entity = await manager.newEntity('wrapped-door', {
    Base: { prototype: 2028 },
    Visual: {
      classes: {
        current: {
          type: 'Portal',
          artIdentityVersion: 1,
          rawId: 0x30001400,
          resourcePath: 'Original/portal/owned-instance',
          frame: 0,
          stage: 'North',
          rotation: 0,
          variant: 0,
          flipped: false,
          originalFlags: 0,
          ...extra,
          // Palette intentionally inherits the distinct prototype value.
        },
      },
    },
  })
  entity.sourcePath = SOURCE
  entity.map = map as unknown as Entity['map']
  const actorEntity = await manager.newEntity('0', { Base: { prototype: 16086 } })
  actorEntity.sourcePath = '16086.json'
  actorEntity.map = map as unknown as Entity['map']
  const door = entity as unknown as AuthorityEntity,
    actor = actorEntity as unknown as AuthorityEntity
  const doors = new Doors(map)
  doors.enableOriginalActions()
  const engine = new Engine({
    resolver: { contentIdentity: 'owned-real-wrapped-portal', resolve: () => undefined },
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
  })
  t.after(() => {
    doors.clear()
    engine.dispose()
    for (const current of [...manager.entities.values()]) manager.removeEntity(current)
  })
  const art = entity.visual!.getCurrent()!,
    inherited = manager.prototypes.get('2028')!.visual!.getCurrent()!
  const pending = (): PendingUse => ({
    targetId: SOURCE,
    entity: door,
    location: [3, 3],
    expectedOpen: doors.states.get(SOURCE)!.open,
  })
  const prepare = () => engine.prepareDraft(draft => doors.stageGoalFrame(pending(), actor, map, true, draft))
  return { manager, documents, map, door, actor, art, inherited, doors, engine, prepare }
}

test('real Manager and Prototype wrappers admit exact effective instance ART and reversible source frames', async t => {
  const f = await wrappedFixture(t),
    source = f.doors.sourcePortal(SOURCE)
  assert.equal(!!source, true)
  assert.equal(source!.rawId, 0x30001400)
  assert.equal(source!.rotation, 2)
  assert.equal(source!.openFrame, 3)
  assert.equal(f.inherited.rawId === 0x30000400, true, 'the different prototype AID is retained')
  assert.equal(f.art.resourcePath === 'Original/portal/owned-instance', true)
  assert.equal(f.art.palette === 1, true)
  assert.equal(Object.hasOwn(f.art, 'palette'), false, 'effective inherited scalar is source-pinned')
  assert.equal(Object.getOwnPropertyDescriptor(f.art, '_prototype')!.value === f.inherited, true)
  assert.equal(typeof Object.getOwnPropertyDescriptor(f.art, '_parent')!.value, 'object')
  assert.equal('pending' in f.doors.prepareApproach(SOURCE, f.actor), true)
  assert.equal('candidate' in f.doors.validateCheckpoint([{ id: SOURCE, open: true }]), true)
  const prepared = f.prepare()
  assert.equal(f.door.portalOpen, false)
  prepared.commit()
  assert.equal(f.door.portalOpen, true)
  prepared.preflightRollback()
  prepared.rollback()
  assert.equal(f.door.portalOpen, false)
  assert.equal(f.art.rawId === 0x30001400, true)
  assert.equal(f.inherited.rawId === 0x30000400, true)
  assert.deepEqual([...f.door.portal!.flags], ['Locked', 'NeverLocked'])
})

test('real wrapped source proof rejects effective inherited ART, wrapper links and original-data drift', async t => {
  const mutations: ((f: Awaited<ReturnType<typeof wrappedFixture>>) => void)[] = [
    f => {
      Reflect.set(f.inherited, 'palette', 2)
    },
    f => {
      Reflect.set(f.art, '_prototype', {})
    },
    f => {
      Reflect.set(f.art, '_parent', {})
    },
    f => {
      Reflect.set(Reflect.get(f.door.visual!, 'classes'), '_parent', {})
    },
    f => {
      const raw: unknown = Reflect.get(f.inherited, '_originalData')
      if (!raw || typeof raw !== 'object') throw new Error('Owned prototype ART raw record is absent')
      Reflect.set(raw, 'palette', 2)
    },
    f => {
      Reflect.set(f.door.visual!, '_prototype', {})
    },
  ]
  for (const mutate of mutations) {
    const f = await wrappedFixture(t)
    assert.equal(!!f.doors.sourcePortal(SOURCE), true)
    mutate(f)
    assert.equal(f.doors.sourcePortal(SOURCE) === null, true)
    assert.equal(f.doors.validateCheckpoint([{ id: SOURCE, open: false }]).code, 'CHECKPOINT_INVALID')
    assert.throws(f.prepare, /changed/)
    assert.equal(f.door.portalOpen, false)
  }
})

test('late real wrapped source changes reject prepared frames before writes without traversing parent cycles', async t => {
  for (const mutate of [
    (f: Awaited<ReturnType<typeof wrappedFixture>>) => {
      Reflect.set(f.art, 'rawId', 0x30000400)
    },
    (f: Awaited<ReturnType<typeof wrappedFixture>>) => {
      const descriptor = Object.getOwnPropertyDescriptor(f.art, '_parent')!
      Object.defineProperty(f.art, '_parent', { ...descriptor, enumerable: false })
    },
    (f: Awaited<ReturnType<typeof wrappedFixture>>) => {
      Reflect.set(f.art, '_parent', f.art)
    },
  ]) {
    const f = await wrappedFixture(t),
      prepared = f.prepare()
    mutate(f)
    assert.throws(() => prepared.commit(), /changed/)
    assert.equal(f.door.portalOpen, false)
    assert.equal(f.doors.states.get(SOURCE)!.open, false)
  }
})

test('wrapped ART never admits unknown object fields or arbitrary underscore metadata', async t => {
  for (const name of ['unexpectedSourceObject', '_unreviewedWrapper']) {
    const f = await wrappedFixture(t, { [name]: { permitted: true } })
    assert.equal(f.doors.sourcePortal(SOURCE) === null, true)
    assert.equal(f.doors.prepareApproach(SOURCE, f.actor).code, 'UNKNOWN_TARGET')
    assert.equal(f.doors.snapshots()[0]!.usable, false)
    assert.throws(f.prepare, /changed/)
  }
})

test('source approach reaches Unlock before lock, Jam, Held or time denial; normal veto retains real hook effects', () => {
  for (const name of ['Locked', 'Jammed', 'MagicallyHeld', 'LockedDay', 'LockedNight', 'AlwaysLocked', 'Sticky']) {
    const f = fixture([name], { enabled: true }),
      oldRng = f.engine.snapshot().rng
    const prepared = f.doors.prepareApproach(SOURCE, f.actor)
    assert.equal('pending' in prepared, true, name)
    assert.equal(f.doors.snapshots()[0]!.usable, true, name)
    if (!('pending' in prepared)) throw new Error('Owned approach was denied')
    const transaction = f.engine.prepareDraft(draft => {
      f.doors.validateApproach(prepared.pending, f.actor)
      assert.equal(
        draft.invoke({
          scriptId: 'owned:unlock',
          attachmentId: SOURCE + '#3',
          attachmentPoint: 3,
          triggererId: '0',
          attacheeId: SOURCE,
          extraId: null,
          playerId: '0',
        }),
        false,
      )
      // Native goal traversal, tested separately, decides whether to stage a frame.
      return false
    })
    assert.equal(f.engine.snapshot().shared.variables['owned:0'] ?? 0, 0)
    transaction.commit()
    assert.equal(f.engine.snapshot().shared.variables['owned:0'], 1)
    assert.notEqual(f.engine.snapshot().rng, oldRng)
    assert.equal(f.door.portalOpen, false)
    transaction.rollback()
    assert.equal(f.engine.snapshot().shared.variables['owned:0'] ?? 0, 0)
    assert.equal(f.engine.snapshot().rng, oldRng)
  }
})

test('source mode is explicit and checkpoint frame admission does not depend on current key possession', () => {
  for (const name of ['Locked', 'Jammed', 'MagicallyHeld', 'LockedDay', 'AlwaysLocked']) {
    const f = fixture([name])
    assert.equal(f.doors.snapshots()[0]!.usable, false)
    assert.equal(f.doors.validateCheckpoint([{ id: SOURCE, open: true }]).code, 'CHECKPOINT_INVALID')
    f.doors.enableOriginalActions()
    f.doors.enableOriginalActions()
    assert.equal(f.doors.snapshots()[0]!.usable, true)
    const checked = f.doors.validateCheckpoint([{ id: SOURCE, open: true }])
    assert.equal('candidate' in checked, true)
    if (!('candidate' in checked)) throw new Error('Owned source checkpoint denied')
    f.doors.applyCheckpoint(checked.candidate)
    assert.equal(f.door.portalOpen, true)
    assert.deepEqual([...f.door.portal!.flags], [name])
  }
  const legacy = fixture(['Jammed'], { legacy: true, enabled: true })
  assert.equal(legacy.doors.sourcePortal(SOURCE) === null, true)
  assert.equal(legacy.doors.snapshots()[0]!.usable, false)
  assert.equal(legacy.doors.validateCheckpoint([{ id: SOURCE, open: true }]).code, 'CHECKPOINT_INVALID')
})

test('Busted is admitted to approach and permission, but never grants a changed damaged-art frame', () => {
  const f = fixture(['Busted'], { enabled: true })
  assert.equal(f.doors.sourcePortal(SOURCE)!.finalFrameSupported, false)
  assert.equal('pending' in f.doors.prepareApproach(SOURCE, f.actor), true)
  assert.equal(f.doors.snapshots()[0]!.usable, true)
  assert.equal('candidate' in f.doors.validateCheckpoint(f.doors.checkpointStates()), true)
  assert.equal(f.doors.validateCheckpoint([{ id: SOURCE, open: true }]).code, 'CHECKPOINT_INVALID')
  assert.throws(() => f.engine.prepareDraft(draft => f.stage(draft, true)), /damaged door/)
  assert.equal(f.door.portalOpen, false)
})

test('mixed source checkpoints retain never-admitted ART frames without allowing changes or captured-source drift', () => {
  const f = fixture(['Locked'], { enabled: true, unadmittedFrames: [7, 31] }),
    initial = f.doors.checkpointStates()
  assert.equal(initial.length, 3)
  assert.equal(
    'candidate' in f.doors.validateCheckpoint(initial),
    true,
    'the complete unchanged imported world can restore',
  )
  for (const entity of f.unadmitted) {
    assert.equal(f.doors.sourcePortal(entity.sourcePath) === null, true)
    assert.equal(f.doors.prepareApproach(entity.sourcePath, f.actor).code, 'UNKNOWN_TARGET')
    assert.equal(f.doors.prepare(entity.sourcePath, f.actor).code, 'UNKNOWN_TARGET', 'no legacy action fallback')
    const changed = initial.map(row => (row.id === entity.sourcePath ? { ...row, open: !row.open } : row))
    assert.equal(f.doors.validateCheckpoint(changed).code, 'CHECKPOINT_INVALID')
  }
  const validChanged = initial.map(row => (row.id === SOURCE ? { ...row, open: true } : row))
  const checked = f.doors.validateCheckpoint(validChanged)
  assert.equal('candidate' in checked, true, 'admitted source frame can change alongside unchanged unsupported frames')
  if (!('candidate' in checked)) throw new Error('Owned mixed checkpoint denied')
  f.doors.applyCheckpoint(checked.candidate)
  assert.equal(f.door.portalOpen, true)
  for (const entity of f.unadmitted) assert.equal(entity.portalOpen === undefined, true)
  f.art.rawId = 0x30000400
  assert.equal(
    f.doors.validateCheckpoint(initial).code,
    'CHECKPOINT_INVALID',
    'captured ART drift fails even at its imported initial frame',
  )
  f.art.rawId = 0x30001400
  const captured = f.doors.states.get(SOURCE)!
  f.doors.states.set(SOURCE, { ...captured })
  assert.equal(
    f.doors.validateCheckpoint(initial).code,
    'CHECKPOINT_INVALID',
    'a replaced captured row is not a never-admitted source',
  )
})

test('clear releases captured source tokens and admission indexes as well as live door states', () => {
  const f = fixture([], { enabled: true, unadmittedFrames: [31] })
  assert.equal(Reflect.get(f.doors, 'sourceTokens').size, 1)
  assert.equal(Reflect.get(f.doors, 'sourceIds').size, 2)
  assert.equal(Reflect.get(f.doors, 'capturedSourceIds').size, 1)
  f.doors.clear()
  f.doors.clear()
  assert.equal(f.doors.states.size, 0)
  for (const key of ['sourceTokens', 'sourceIds', 'capturedSourceIds'])
    assert.equal(Reflect.get(f.doors, key).size, 0, key)
  assert.equal(f.doors.sourcePortal(SOURCE) === null, true)
  assert.equal(f.doors.snapshots().length, 0)
  assert.equal('candidate' in f.doors.validateCheckpoint([]), true)
})

test('source final frame stages no live writes and commits/rolls back exact own state without changing source ART', () => {
  const f = fixture(['NeverLocked'], { enabled: true }),
    originalArt = { ...f.art }
  const descriptor = Object.getOwnPropertyDescriptor(f.door, 'portalOpen')!
  let revoked: ScriptTransactionDraft | undefined
  const transaction = f.engine.prepareDraft(draft => {
    revoked = draft
    f.stage(draft, true)
  })
  assert.equal(f.door.portalOpen, false)
  assert.throws(() => revoked!.guard(() => {}), /draft|revoked|scope/i)
  transaction.commit()
  assert.equal(f.door.portalOpen, true)
  assert.equal(f.doors.states.get(SOURCE)!.open, true)
  transaction.preflightRollback()
  transaction.rollback()
  assert.equal(f.door.portalOpen, false)
  assert.equal(f.doors.states.get(SOURCE)!.open, false)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.door, 'portalOpen'), descriptor)
  assert.deepEqual(f.art, originalArt)
  assert.deepEqual([...f.door.portal!.flags], ['NeverLocked'])
  const direct = f.doors.prepareApply(f.pending(), f.actor)
  assert.equal(direct.code, 'UNSUPPORTED_DOOR', 'source opt-in cannot bypass hooks through the legacy final toggle')
})

test('plain NPC requests validate exact retained map membership and cardinal arrival independently of active geometry', () => {
  const f = fixture(['Locked']),
    other = { ...f.map, id: 'Other' } as AuthorityMap
  bindWorld(
    new Map([
      ['Owned', f.map],
      ['Other', other],
    ]),
    other,
  )
  f.actor.base.type = 'Npc'
  f.actor.id = 'npc'
  f.entities.delete('0')
  f.entities.set('npc', f.actor)
  assert.equal('pending' in f.doors.prepareApproach(SOURCE, f.actor), true)
  f.doors.validateApproach(f.pending(), f.actor, f.map)
  assert.throws(() => f.doors.validateApproach(f.pending(), f.actor), /changed/)
  f.actor.base.location.x = 1
  assert.throws(() => f.doors.validateApproach(f.pending(), f.actor, f.map), /cardinal/)
  const foreign = { ...f.map, authorityWorld: undefined } as AuthorityMap
  assert.equal(f.doors.sourcePortal(SOURCE, foreign) === null, true)
})

test('constructor source allocation, ART metadata and pending identity changes fail before frame writes', () => {
  const mutations: ((f: ReturnType<typeof fixture>, request: PendingUse) => void)[] = [
    f => {
      f.entities.set(f.door.id, { ...f.door })
    },
    f => {
      f.door.portal = { ...f.door.portal! }
    },
    f => {
      f.art.rawId = 0x30000400
    },
    f => {
      f.door.visual = { getCurrent: () => f.art }
    },
    f => {
      f.door.portal!.keyID++
    },
    f => {
      f.door.base.location.x++
    },
    (f, request) => {
      request.entity = { ...f.door }
    },
    (_f, request) => {
      request.expectedOpen = true
    },
  ]
  for (const mutate of mutations) {
    const f = fixture(),
      request = f.pending()
    mutate(f, request)
    assert.throws(() => f.engine.prepareDraft(draft => f.stage(draft, true, request)), /changed/)
    assert.equal(f.door.portalOpen, false)
  }
})

test('constructor Portal flags reject recognized additions, equal-content storage replacement and descriptor drift', () => {
  const mutations: ((f: ReturnType<typeof fixture>) => void)[] = [
    f => {
      Reflect.get(f.door.portal!.flags, '_set').add('NeverLocked')
    },
    f => {
      Reflect.set(f.door.portal!.flags, '_set', new Set([...f.door.portal!.flags]))
    },
    f => {
      const original = Object.getOwnPropertyDescriptor(f.door.portal!.flags, '_set')!
      Object.defineProperty(f.door.portal!.flags, '_set', { ...original, writable: false })
    },
    f => {
      const original = Object.getOwnPropertyDescriptor(f.door.portal!, 'flags')!
      Object.defineProperty(f.door.portal!, 'flags', { ...original, writable: false })
    },
  ]
  for (const mutate of mutations) {
    const f = fixture(['Locked'], { enabled: true })
    mutate(f)
    assert.equal(f.doors.sourcePortal(SOURCE) === null, true, 'drift revokes source permission before approach')
    assert.equal(f.doors.prepareApproach(SOURCE, f.actor).code, 'UNKNOWN_TARGET')
    assert.equal(f.doors.snapshots()[0]!.usable, false)
    assert.equal(f.doors.validateCheckpoint([{ id: SOURCE, open: true }]).code, 'CHECKPOINT_INVALID')
    assert.throws(() => f.engine.prepareDraft(draft => f.stage(draft, true)), /changed/)
    assert.equal(f.door.portalOpen, false)
  }
  for (const mutate of mutations) {
    const f = fixture(['Locked'], { enabled: true }),
      transaction = f.engine.prepareDraft(draft => f.stage(draft, true))
    mutate(f)
    assert.throws(() => transaction.commit(), /changed/)
    assert.equal(f.door.portalOpen, false)
    assert.equal(f.doors.states.get(SOURCE)!.open, false)
  }
})

test('late actor, source flag and geometry changes reject commit; exact membership permits a legitimate new registry Map', () => {
  const mutations: ((f: ReturnType<typeof fixture>) => void)[] = [
    f => {
      f.entities.set(f.actor.id, { ...f.actor })
    },
    f => {
      f.actor.base.location.y++
    },
    f => {
      f.door.portal!.flags = flags(['Jammed'])
    },
    f => {
      f.map.width++
    },
    f => {
      f.art.rotation = 4
    },
  ]
  for (const mutate of mutations) {
    const f = fixture(),
      transaction = f.engine.prepareDraft(draft => f.stage(draft, true))
    mutate(f)
    assert.throws(() => transaction.commit(), /changed/)
    assert.equal(f.door.portalOpen, false)
  }
  const f = fixture(),
    transaction = f.engine.prepareDraft(draft => f.stage(draft, true))
  f.map.entityManager.entities = new Map(f.entities)
  transaction.commit()
  assert.equal(f.door.portalOpen, true)
  transaction.rollback()
  assert.equal(f.door.portalOpen, false)
})

test('late participant fault restores real script RNG/state and frame; rollback preflight detects a superseded source', () => {
  const f = fixture(),
    oldRng = f.engine.snapshot().rng
  const failed = f.engine.prepareDraft(draft => {
    draft.invoke({
      scriptId: 'owned:unlock',
      attachmentId: SOURCE + '#3',
      attachmentPoint: 3,
      triggererId: '0',
      attacheeId: SOURCE,
      playerId: '0',
    })
    f.stage(draft, true)
    draft.enlist({
      apply() {
        assert.equal(f.door.portalOpen, true)
        throw new Error('Owned late frame fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /Owned late frame fault/)
  assert.equal(f.door.portalOpen, false)
  assert.equal(f.doors.states.get(SOURCE)!.open, false)
  assert.equal(f.engine.snapshot().rng, oldRng)
  assert.equal(f.engine.snapshot().shared.variables['owned:0'] ?? 0, 0)
  const transaction = f.engine.prepareDraft(draft => f.stage(draft, true))
  transaction.commit()
  f.art.rawId = 0x30000400
  assert.throws(() => transaction.preflightRollback(), /changed/)
  assert.throws(() => transaction.rollback(), /changed/)
  assert.equal(f.door.portalOpen, true)
  f.art.rawId = 0x30001400
  transaction.rollback()
  assert.equal(f.door.portalOpen, false)
})
