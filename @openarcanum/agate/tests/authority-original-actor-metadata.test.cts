// SPDX-License-Identifier: GPL-3.0-or-later
// Byte-backed owned PC/NPC source facts, real Manager leases, AuthorityScripts
// and ScriptEngine. No retail encounter, movement goal or source asset claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { native } =
  require('./fixtures/original-generators.cts') as import('./fixtures/original-generators.cts').OwnedOriginalGeneratorsFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
    export {default as Metadata} from './server/authority/AuthorityOriginalActorMetadata';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as Manager} from './shared/entity/Manager';
    export {default as Location} from './shared/Location';
    export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';
    export * as socialRuntime from './server/dialogue/OriginalSocialCatalog';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-actor-metadata.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const NPC = 'AA100000-0000-4000-8000-000000000001',
  OTHER = 'AA100000-0000-4000-8000-000000000002'
const npcId = `Owned/Sector/0/0/Npc/${NPC}.json`,
  otherId = `Owned/Sector/0/0/Npc/${OTHER}.json`
function integers(values: readonly number[], slots: readonly number[] = values.map((_, index) => index)) {
  const mask: number[] = [],
    entries = values.map((value, index) => {
      const slot = slots[index]!,
        bytes = Buffer.alloc(4)
      bytes.writeInt32LE(value)
      while (mask.length <= slot >>> 5) mask.push(0)
      mask[slot >>> 5] = (mask[slot >>> 5]! | (2 ** (slot & 31))) >>> 0
      return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
    })
  return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 17, mask, entries }
}
async function fixture(
  t: import('node:test').TestContext,
  options: {
    reputations?: readonly number[]
    slots?: readonly number[]
    missingDay?: boolean
    skipFinalize?: boolean
  } = {},
) {
  const pc = native('Pc', 16086, 'owned/16086.pro', 'prototype', {
      PC_REPUTATION_IDX: options.reputations ? integers(options.reputations, options.slots) : null,
    }),
    npc = native('Npc', 17106, 'owned/17106.pro', 'prototype', {
      NPC_AI_DATA: 0,
      NPC_STANDPOINT_DAY: { kind: 'int64', low: 9, high: 8 },
      NPC_STANDPOINT_NIGHT: { kind: 'int64', low: 11, high: 10 },
    }),
    mobile = native(
      'Npc',
      17106,
      'owned/npc.mob',
      'mobile',
      { LOCATION: { kind: 'int64', low: 4, high: 3 }, ...(options.missingDay ? { NPC_STANDPOINT_DAY: null } : {}) },
      NPC,
    ),
    other = native('Npc', 17106, 'owned/other.mob', 'mobile', { LOCATION: { kind: 'int64', low: 5, high: 3 } }, OTHER)
  const registry = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: pc.record.serializedId,
    },
    ...[
      [npcId, mobile],
      [otherId, other],
    ].map(([sourcePath, value]: any) => ({
      sourcePath,
      mapId: 'Owned',
      type: 'Npc',
      prototype: 17106,
      role: 'source',
      originalId: value.record.serializedId,
    })),
  ]
  const output = api.social.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-actor-metadata-v1',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: 'Owned', record: pc.record, prototype: pc.record },
      { sourcePath: npcId, mapId: 'Owned', record: mobile.record, prototype: npc.record },
      { sourcePath: otherId, mapId: 'Owned', record: other.record, prototype: npc.record },
    ],
    aiPackets: { sourceEntry: 'owned/ai.mes', bytes: Buffer.from('{0}{0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0}\n') },
    effectRules: { sourceEntry: 'owned/effect.mes', bytes: Buffer.from('') },
  })
  const catalog = api.socialRuntime.readOriginalSocialCatalog(
    output.bytes,
    output.descriptor,
    registry.map(({ originalId, ...row }: any) => row),
  )
  // The deliberately small ECS documents exercise metadata only. Exact native
  // source bytes and standpoint words are captured above; no source artwork,
  // social admission, life/AI policy or campaign profile is manufactured here.
  const documents: Record<string, any> = {
    16086: { Base: { type: 'Pc', prototype: 16086, location: [1, 2], flags: [] }, Critter: { flags: [] }, Pc: {} },
    17106: {
      Base: { type: 'Npc', prototype: 17106, location: [3, 4], flags: [] },
      Critter: { flags: [] },
      Npc: { flags: [], standpointDay: [8, 9], standpointNight: [10, 11] },
    },
    1000: { Base: { type: 'Scenery', prototype: 1000, location: [5, 6], flags: [] }, Scenery: { flags: [] } },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of ['16086', '17106', '1000']) await manager.loadPrototype(id, id)
  const player = await manager.newEntity('0', structuredClone(documents[16086])),
    actor = await manager.newEntity(NPC, structuredClone(documents[17106])),
    outside = await manager.newEntity(OTHER, structuredClone(documents[17106])),
    scenery = await manager.newEntity('owned-scenery', structuredClone(documents[1000]))
  const map: any = { id: 'Owned', entityManager: manager, world: { events } }
  for (const [entity, sourcePath] of [
    [player, '16086.json'],
    [actor, npcId],
    [outside, otherId],
    [scenery, 'Owned/Sector/0/0/Scenery/owned-scenery.json'],
  ] as const) {
    entity.map = map
    entity.sourcePath = sourcePath
  }
  let metadata: any
  const scripts: any = Reflect.construct(api.AuthorityScripts, [
    map,
    player,
    { contentIdentity: 'owned-actor-metadata-scripts', resolve: () => undefined },
    {},
    () => {},
    undefined,
    undefined,
    {
      finalizeDraft: (draft: any) => {
        if (!options.skipFinalize) metadata?.finalizeDraft(draft)
      },
    },
  ])
  t.after(() => {
    metadata?.dispose()
    scripts.dispose()
  })
  const settings = { scripts, map, player, catalog, npcIds: [npcId] }
  return {
    pc,
    npc,
    mobile,
    catalog,
    manager,
    map,
    player,
    actor,
    outside,
    scenery,
    scripts,
    settings,
    documents,
    install(extra: any = {}) {
      metadata = new api.Metadata({ ...settings, ...extra })
      return metadata
    },
    transaction(action: (draft: any) => void) {
      return scripts.engine.prepareDraft(action, { scriptId: 'owned:actor-metadata', line: 0 })
    },
  }
}
function publish(transaction: any) {
  transaction.commit()
  transaction.flushEffects()
}
function cells(f: any) {
  return [f.actor.npc.standpointDay, f.actor.npc.standpointNight]
}
function values(f: any) {
  return cells(f).map(cell => [cell.x, cell.y])
}

test('reputation33 reads the authenticated null/dense signed source membership and refuses unadmitted PCs', async t => {
  const f = await fixture(t),
    metadata = f.install()
  publish(
    f.transaction(draft => {
      assert.equal(metadata.hasReputation('0', 1050, draft), false)
      assert.equal(metadata.hasReputation(npcId, 1050, draft), false)
      assert.equal(metadata.hasReputation(f.scenery.id, 1050, draft), false)
    }),
  )
  const p = await fixture(t, { reputations: [1050, -7] }),
    withReputation = p.install()
  publish(
    p.transaction(draft => {
      assert.equal(withReputation.hasReputation('0', 1050, draft), true)
      assert.equal(withReputation.hasReputation('0', -7, draft), true)
      assert.equal(withReputation.hasReputation('0', 7, draft), false)
    }),
  )
  const sparse = await fixture(t, { reputations: [1050], slots: [3] })
  assert.throws(() => sparse.install(), /sparse reputation indexing/)
  const extra = await f.manager.newEntity('owned:other-pc', structuredClone(f.documents[16086]))
  extra.map = f.map
  extra.sourcePath = 'owned:other-pc'
  assert.throws(() => f.transaction(draft => metadata.hasReputation(extra.id, 1050, draft)), /unadmitted PC/)
  assert.equal(metadata.snapshot().standpoints.length, 1)
})

test('native45/46 pack sign-extended words and share one deferred physical writer with same-draft reads', async t => {
  const f = await fixture(t),
    metadata = f.install(),
    [day, night] = cells(f),
    before = metadata.snapshot()
  const tx = f.transaction(draft => {
    metadata.setStandpoint('0', 'day', 17, 22, draft) // genuine non-NPC no-op
    metadata.setStandpoint(f.scenery.id, 'night', 17, 22, draft)
    metadata.setStandpoint(npcId, 'day', 90121, 84168, draft)
    metadata.setStandpoint(npcId, 'night', -3, 17, draft)
    assert.deepEqual(metadata.standpoint(npcId, 'day', draft), [84168, 90121])
    assert.deepEqual(metadata.standpoint(npcId, 'night', draft), [0xffffffff, 0xfffffffd])
    assert.deepEqual(values(f), [
      [8, 9],
      [10, 11],
    ])
  })
  assert.throws(() => metadata.snapshot(), /reserved/)
  tx.commit()
  assert.equal(f.actor.npc.standpointDay === day && f.actor.npc.standpointNight === night, true)
  assert.deepEqual(values(f), [
    [84168, 90121],
    [0xffffffff, 0xfffffffd],
  ])
  tx.rollback()
  assert.deepEqual(metadata.snapshot(), before)
  const again = f.transaction(draft => metadata.setStandpoint(npcId, 'day', 90122, 84169, draft))
  publish(again)
  assert.deepEqual(metadata.standpoint(npcId, 'day'), [84169, 90122])
  assert.equal(f.actor.npc.standpointDay === day, true)
})

test('same/fresh metadata checkpoint restore preserves real cell identity and has reversible reservations', async t => {
  const f = await fixture(t),
    metadata = f.install(),
    initial = metadata.snapshot(),
    [day, night] = cells(f)
  publish(
    f.transaction(draft => {
      metadata.setStandpoint(npcId, 'day', 91, 84, draft)
      metadata.setStandpoint(npcId, 'night', 92, 85, draft)
    }),
  )
  const saved = JSON.parse(JSON.stringify(metadata.snapshot()))
  const restore = metadata.prepareRestore(initial)
  assert.throws(() => metadata.standpoint(npcId, 'day'), /reserved/)
  restore.preflightApply()
  restore.apply()
  assert.deepEqual(values(f), [
    [8, 9],
    [10, 11],
  ])
  restore.preflightRollback()
  restore.rollback()
  restore.discard()
  assert.deepEqual(metadata.snapshot(), saved)
  const same = metadata.prepareRestore(initial)
  same.preflightApply()
  same.apply()
  same.publish()
  assert.deepEqual(metadata.snapshot(), initial)
  assert.equal(f.actor.npc.standpointDay === day && f.actor.npc.standpointNight === night, true)
  const fresh = await fixture(t),
    next = fresh.install(),
    freshDay = fresh.actor.npc.standpointDay
  const loaded = next.prepareRestore(saved)
  loaded.preflightApply()
  loaded.apply()
  loaded.publish()
  assert.deepEqual(next.snapshot(), saved)
  assert.equal(fresh.actor.npc.standpointDay === freshDay, true)
})

test('caught unsupported actors/operands and later participant faults roll back all earlier canonical writes', async t => {
  const f = await fixture(t),
    metadata = f.install(),
    before = metadata.snapshot(),
    engineBefore = f.scripts.engine.snapshot()
  assert.throws(
    () =>
      f.transaction(draft => {
        metadata.setStandpoint(npcId, 'day', 99, 88, draft)
        try {
          metadata.setStandpoint(otherId, 'night', 1, 2, draft)
        } catch {
          /* caller cannot rescue the draft */
        }
      }),
    /NPC is outside|poison|fault|failed/i,
  )
  assert.deepEqual(metadata.snapshot(), before)
  const tx = f.transaction(draft => {
    metadata.setStandpoint(npcId, 'day', 99, 88, draft)
    draft.sharedFlag('owned', 1)
    draft.setSharedFlag('owned', 1, 1)
    draft.random(1, 100)
    draft.enlist({
      apply() {
        throw Error('owned late metadata failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late metadata failure/)
  assert.deepEqual(metadata.snapshot(), before)
  assert.deepEqual(f.scripts.engine.snapshot(), engineBefore)
  assert.throws(
    () =>
      f.transaction(draft => {
        metadata.setStandpoint(npcId, 'day', 3, 4, draft)
        try {
          metadata.setStandpoint('0', 'day', 0x80000000, 0, draft)
        } catch {
          /* operands resolve before TYPE gate */
        }
      }),
    /signed native|poison|fault|failed/i,
  )
  assert.deepEqual(metadata.snapshot(), before)
})

test('source cells, canonical prototypes and leases are freshly fenced; metadata getters and missing raw seeds do not grant admission', async t => {
  const f = await fixture(t),
    metadata = f.install(),
    before = metadata.snapshot(),
    day = f.actor.npc.standpointDay
  assert.throws(
    () => new api.Metadata({ ...f.settings, catalog: structuredClone(f.catalog) }),
    /Uncaptured original social catalog/,
  )
  assert.throws(
    () => api.Metadata.prototype.snapshot.call(Object.create(api.Metadata.prototype)),
    /private|class|declared|member/i,
  )
  const descriptor = Object.getOwnPropertyDescriptor(f.actor.npc, 'standpointDay')!
  Object.defineProperty(f.actor.npc, 'standpointDay', { ...descriptor, value: new api.Location(8, 9) })
  assert.throws(() => metadata.snapshot(), /superseded/)
  Object.defineProperty(f.actor.npc, 'standpointDay', descriptor)
  const original = f.manager.prototypes.get('17106')
  f.manager.prototypes.set('17106', {})
  assert.throws(() => metadata.snapshot(), /superseded/)
  f.manager.prototypes.set('17106', original)
  let calls = 0,
    x = Object.getOwnPropertyDescriptor(day, 'x')!
  Object.defineProperty(day, 'x', {
    get() {
      calls++
      return 8
    },
    configurable: true,
  })
  assert.throws(() => metadata.snapshot(), /own data/)
  assert.equal(calls, 0)
  Object.defineProperty(day, 'x', x)
  assert.deepEqual(metadata.snapshot(), before)
  const noSeed = await fixture(t, { missingDay: true })
  assert.throws(() => noSeed.install(), /explicit NPC_STANDPOINT_DAY/)
  f.manager.removeEntity(f.actor)
  assert.throws(() => metadata.snapshot(), /superseded|registered|allocation|own data/i)
})

test('foreign drafts, missing finalization and malformed checkpoint accessors fail closed without leaked reservations', async t => {
  const f = await fixture(t),
    metadata = f.install(),
    before = metadata.snapshot(),
    foreign = await fixture(t)
  assert.throws(
    () => foreign.transaction(draft => metadata.setStandpoint(npcId, 'day', 1, 2, draft)),
    /draft|engine|active|capability/i,
  )
  assert.deepEqual(metadata.snapshot(), before)
  let reads = 0
  const getter = {
    version: 1,
    contentIdentity: metadata.contentIdentity,
    get standpoints() {
      reads++
      return before.standpoints
    },
  }
  assert.throws(() => metadata.prepareRestore(getter), /checkpoint shape/)
  assert.equal(reads, 0)
  const changed = structuredClone(before)
  changed.standpoints[0].id = otherId
  assert.throws(() => metadata.prepareRestore(changed), /checkpoint ordered/)
  const negativeWord = structuredClone(before)
  negativeWord.standpoints[0].day[0] = -1
  assert.throws(() => metadata.prepareRestore(negativeWord), /checkpoint ordered/)
  assert.deepEqual(metadata.snapshot(), before)
  const unfinished = await fixture(t, { skipFinalize: true }),
    missing = unfinished.install(),
    old = missing.snapshot()
  const tx = unfinished.transaction(draft => missing.setStandpoint(npcId, 'day', 7, 6, draft))
  assert.throws(() => tx.commit(), /unfinalized metadata draft/)
  assert.deepEqual(missing.snapshot(), old)
})

test('a later real allocation-lease registry callback cannot supersede an earlier reviewed standpoint cell', async t => {
  const f = await fixture(t),
    metadata = f.install({ npcIds: [npcId, otherId] }),
    before = metadata.snapshot(),
    registry = f.manager.entities
  let calls = 0,
    armed = true
  Object.defineProperty(registry, 'get', {
    configurable: true,
    value(id: string) {
      if (armed && id === f.outside.id) {
        armed = false
        calls++
        f.actor.npc.standpointDay.x = 777
      }
      return Map.prototype.get.call(registry, id)
    },
  })
  try {
    assert.throws(() => metadata.snapshot(), /superseded/)
  } finally {
    Reflect.deleteProperty(registry, 'get')
    f.actor.npc.standpointDay.x = 8
  }
  assert.equal(calls, 1)
  assert.deepEqual(metadata.snapshot(), before)
  // Legitimate common-world same-allocation registry replacement is allowed;
  // it does not authorize replacement metadata cells or source allocations.
  f.manager.entities = new Map(registry)
  assert.deepEqual(metadata.snapshot(), before)
})

test('registered non-PC/non-NPC query results retain their real allocation and type proof until final commit', async t => {
  const f = await fixture(t),
    metadata = f.install(),
    before = metadata.snapshot()
  const tx = f.transaction(draft => {
    assert.equal(metadata.hasReputation(f.scenery.id, 1050, draft), false)
    metadata.setStandpoint(f.scenery.id, 'day', 1, 2, draft)
    metadata.setStandpoint(npcId, 'day', 91, 84, draft)
  })
  const id = f.scenery.id
  f.manager.removeEntity(f.scenery)
  const next = await f.manager.newEntity(id, structuredClone(f.documents[1000]))
  next.map = f.map
  next.sourcePath = id
  assert.throws(() => tx.commit(), /queried native object allocation|superseded|registered|allocation/i)
  assert.deepEqual(values(f), [
    [8, 9],
    [10, 11],
  ])
  assert.deepEqual(
    metadata.snapshot(),
    before,
    'unused refusal releases its reservation without restoring the removed operand',
  )
  const g = await fixture(t),
    guarded = g.install(),
    old = guarded.snapshot()
  const changed = g.transaction(draft => {
    guarded.hasReputation(g.scenery.id, 1050, draft)
    guarded.setStandpoint(npcId, 'day', 92, 85, draft)
  })
  const base = g.scenery.base,
    descriptor = Object.getOwnPropertyDescriptor(base, 'type')
  Object.defineProperty(base, 'type', { value: 'Npc', writable: true, configurable: true, enumerable: true })
  assert.throws(() => changed.commit(), /queried native object allocation|superseded/)
  if (descriptor) Object.defineProperty(base, 'type', descriptor)
  else Reflect.deleteProperty(base, 'type')
  assert.deepEqual(values(g), [
    [8, 9],
    [10, 11],
  ])
  assert.deepEqual(guarded.snapshot(), old)
})

test('full script paths bind distinct basename allocations, reject aliases and preserve canonical checkpoint keys', async t => {
  const f = await fixture(t),
    metadata = f.install(),
    before = metadata.snapshot()
  assert.equal(f.actor.id, NPC)
  assert.equal(f.actor.sourcePath, npcId)
  assert.equal(f.manager.entities.has(npcId), false)
  assert.equal(f.manager.entities.get(NPC) === f.actor, true)
  publish(
    f.transaction(draft => {
      assert.equal(metadata.hasReputation('16086.json', 1050, draft), false)
      metadata.setStandpoint(f.actor.id, 'day', 91, 84, draft)
    }),
  )
  assert.deepEqual(
    metadata.snapshot().standpoints.map((row: any) => row.id),
    [npcId],
  )
  assert.deepEqual(metadata.standpoint(npcId, 'day'), [84, 91])
  const original = f.outside.sourcePath
  f.outside.sourcePath = npcId
  try {
    assert.throws(() => new api.Metadata(f.settings), /ambiguous/)
    assert.throws(() => f.transaction(draft => metadata.hasReputation(npcId, 1050, draft)), /ambiguous/)
    // A runtime alias for an undeclared NPC cannot redirect its writes to the
    // declared actor merely because a foreign sourcePath was installed.
    assert.throws(
      () => f.transaction(draft => metadata.setStandpoint(f.outside.id, 'day', 92, 85, draft)),
      /outside the explicit source/,
    )
  } finally {
    f.outside.sourcePath = original
  }
  const tx = f.transaction(draft => metadata.setStandpoint(npcId, 'night', 93, 86, draft)),
    id = Object.getOwnPropertyDescriptor(f.actor, 'id')!
  Object.defineProperty(f.actor, 'id', { ...id, value: 'foreign-runtime-id' })
  try {
    assert.throws(() => tx.commit(), /superseded|registered|allocation/)
  } finally {
    Object.defineProperty(f.actor, 'id', id)
  }
  assert.deepEqual(metadata.standpoint(npcId, 'night'), before.standpoints[0].night)
  assert.deepEqual(metadata.standpoint(npcId, 'day'), [84, 91])
})
