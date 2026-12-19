// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored records exercise the native-host transaction boundary.
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module'),
  { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {default as Adapter} from './server/authority/AuthorityOriginalNpcAi';export {default as Flags} from './shared/Flags';export {default as Manager} from './shared/entity/Manager';export {captureOriginalNpcCopySource,stageOriginalNpcCopyEcs} from './server/authority/OriginalNpcCopyEcs';export {default as Kernel} from './server/authority/OriginalNpcAi';export {default as ScriptEngine} from './shared/scripting/ScriptEngine';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-native-ai-host.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module)
  m.filename = __filename + '.bundle.cjs'
  m.paths = (Module as any)._nodeModulePaths(root)
  ;(m as any)._compile(built.outputFiles[0].text, m.filename)
  api = m.exports
})
const ids = [
  '8FE23E52-A582-4716-9C6D-434145336DF5',
  '682E3D0E-6735-4928-B74C-BAF3C745961C',
  '41637B00-C67E-4907-A0BD-FDF498C931CA',
  '66884969-57A0-4896-B591-DD6C406999D7',
  '9B562A7C-D649-40A1-AD9D-AD410989EF66',
  '46EB886B-4FF6-4881-AEC8-4D0D63536D68',
  'EA7A7968-B92E-4485-B437-8CFA854AB735',
]
function oid(id: string) {
  const b = Buffer.alloc(24)
  b.writeInt16LE(2)
  const [a, c, d, e, f] = id.split('-')
  b.writeUInt32LE(parseInt(a, 16), 8)
  b.writeUInt16LE(parseInt(c, 16), 12)
  b.writeUInt16LE(parseInt(d, 16), 14)
  Buffer.from(e + f, 'hex').copy(b, 16)
  return { kind: 'guid', id, raw: b.toString('hex') }
}
function sparse(values: (number | ReturnType<typeof oid>)[], size = 4) {
  return {
    kind: 'sparse-array',
    elementSize: size,
    serializedBitsetId: 0,
    mask: [(2 ** values.length - 1) >>> 0],
    entries: values.map((value, slot) => {
      const b = Buffer.alloc(size)
      if (typeof value === 'number') b.writeInt32LE(value)
      const bytes = typeof value === 'number' ? b.toString('hex') : value.raw
      return { slot, bytes, value: typeof value === 'number' ? bytes : value }
    }),
  }
}
async function fixture(t: import('node:test').TestContext) {
  const source = 'Owned/Sector/0/0/Npc/seed.json',
    copy = 'Owned/Sector/0/0/Npc/copy.json'
  const types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
    prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = ids.map((id, index) => `Owned/source/${types[index]}/${id}.json`)
  const stats = [10, 8, 8, 8, 12, 14, 9, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 24, 0, 250, 0, 0, 3, 3, 0, 60, 0, 2]
  const fields: any = {
    NAME: 6623,
    FLAGS: 0x404032,
    SPELL_FLAGS: 0,
    CRITTER_FLAGS: 0,
    CRITTER_FLAGS2: 0,
    NPC_FLAGS: 0x680042,
    NPC_AI_DATA: 4,
    NPC_RETAIL_PRICE_MULTIPLIER: 90,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 4,
    NPC_GENERATOR_DATA: -1200603008,
    NPC_WAIT: 2,
    HP_DAMAGE: 0,
    CRITTER_FATIGUE_DAMAGE: 2,
    CRITTER_INVENTORY_NUM: 7,
    CRITTER_INVENTORY_SOURCE: 0,
    CRITTER_INVENTORY_LIST_IDX: sparse(ids.map(oid), 24),
    CRITTER_STAT_BASE_IDX: sparse(stats),
    CRITTER_EFFECTS_IDX: sparse([79, 330, 66]),
    CRITTER_EFFECT_CAUSE_IDX: sparse([2, 9, 0]),
    HP_PTS: 0,
    HP_ADJ: 5,
  }
  const references = [
    { field: 'NPC_SUBSTITUTE_INVENTORY', slot: null, target: 'Owned/Box.json' },
    { field: 'NPC_LEADER', slot: null, target: null },
    { field: 'CRITTER_GOLD', slot: null, target: null },
    { field: 'CRITTER_ARROWS', slot: null, target: children[6] },
    ...children.map((target, slot) => ({ field: 'CRITTER_INVENTORY_LIST_IDX', slot, target })),
  ]
  const effects = [
    [79, 'in +1, pe +2, wp +2, ch +2'],
    [330, 'st -1, cn +1'],
    [66, 'wp +1, dx +1, be +1, cn -2, st -1, repair -2, firearms -2, picklock -2, armtrap -2, magicpts +3, age +180'],
  ] as const
  const catalog: any = {
    actors: [{ sourcePath: source, mapId: 'Owned', type: 'Npc', prototype: 17139, role: 'source', fields, references }],
    aiPackets: { rows: [{ id: 4, values: [50, 20, 3, 20, 20, 20, 20, 20, 2, 0, 0, 2001, 100, 15, 100, 0, 1] }] },
    effectRules: {
      rows: effects.map(([id, text]) => ({ id, text, textSha256: createHash('sha256').update(text).digest('hex') })),
    },
  }
  const raw = {
    Base: {
      type: 'Npc',
      prototype: 17139,
      flags: ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'],
      location: [10, 10],
      offset: [0, 0],
      health: { points: 0, adjustment: 5, damage: 0 },
    },
    Critter: {
      flags: [],
      inventory: children.map((id, slot) => ({ id, slot })),
      inventoryIndex: 7,
      inventorySource: 0,
      goldId: null,
      fatigue: { points: 0, adjustment: 0, damage: 2 },
      arrowsId: children[6],
      stats: { poisonLevel: 0, alignment: 250 },
    },
    Npc: {
      flags: ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'],
      generatorData: -1200603008,
      substituteInventoryId: 'Owned/Box.json',
      standpointDay: [10, 10],
      standpointNight: [10, 10],
      waypoints: [],
      currentWaypoint: null,
      aiData: 4,
      faction: 0,
      socialClass: 4,
      origin: 1,
    },
    Spell: { flags: [] },
    Visual: { render: { flags: [] }, classes: { current: { rawId: 0x24802020 } } },
  }
  const members = children.map((sourceId, slot) => ({
    sourceId,
    sourceSha256: String(slot + 1).repeat(64),
    slots: {},
    raw: {
      Base: {
        type: types[slot],
        prototype: prototypes[slot],
        location: [40, 40],
        offset: [0, 0],
        flags: ['Inventory', 'Flat', 'NoBlock'],
      },
      Item: { parent: source, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2, flags: [] },
      [types[slot]!]: { flags: [], ...(slot === 6 ? { type: 0, quantity: 12 } : {}) },
    },
  }))
  const sourceImage = api.captureOriginalNpcCopySource({
    profile: 'source-gaylin-generator-copy-v1',
    npc: { sourceId: source, sourceSha256: 'a'.repeat(64), slots: {}, raw },
    children: members,
  })
  const documents = new Map<string, unknown>([
    ...members.map(member => [String(member.raw.Base.prototype), member.raw] as const),
    ['17139', raw],
    [
      '16086',
      { Base: { type: 'Pc', prototype: 16086, location: [20, 20] }, Critter: { flags: [], stats: { alignment: 0 } } },
    ],
    ['1', { Base: { type: 'Scenery', prototype: 1, location: [10, 10] }, Scenery: {} }],
  ])
  const messenger = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events: messenger,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents.get(id))
        },
      },
    })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  const map = { id: 'Owned', width: 1, height: 1, entityManager: manager, world: { events: messenger } }
  const allocate = async (id: string, document: any) => {
    const entity = await manager.newEntity(id, structuredClone(document))
    entity.sourcePath = id
    entity.map = map
    return entity
  }
  const player = await allocate('0', documents.get('16086'))
  player.sourcePath = '16086.json'
  const seed = await allocate(source, raw)
  const sourceItems = []
  for (const member of members) sourceItems.push(await allocate(member.sourceId, member.raw))
  const graph = api.stageOriginalNpcCopyEcs({
    source: sourceImage,
    map,
    manager,
    npc: seed,
    children: sourceItems,
    id: copy,
    birthTileWading: false,
    reviewSource: () => true,
  })
  const registration = manager.prepareStagedEntities(graph.allocations),
    npc = graph.npc
  registration.apply()
  registration.publish()
  t.after(() => {
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    messenger.removeAllListeners()
  })
  let binding: string | null = 'owned:hook',
    candidateBinding: string | null | undefined,
    onInvoke: (() => void) | undefined
  const liveHooks = new Map<string, string | null>(),
    candidateHooks = new Map<string, string | null>(),
    lookup = (id: string, candidate = false) =>
      candidate && candidateHooks.has(id)
        ? candidateHooks.get(id)!
        : liveHooks.has(id)
          ? liveHooks.get(id)!
          : candidate && candidateBinding !== undefined
            ? candidateBinding
            : binding
  const calendar = { snapshot: () => ({ clockGameMs: 0, milliseconds: 54000000 }), hour: () => 15 },
    scripts = {
      clockMs: 0,
      engine: {
        binding: (id: string) => {
          const current = lookup(id)
          return current ? { scriptId: current } : undefined
        },
      },
    },
    content: any = {
      profile: 'source-gaylin-generator-copy-v1',
      mapId: 'Owned',
      birthTileWading: false,
      definition: { location: [10, 10] },
      copySource: sourceImage,
      effectiveFields: { [source]: fields },
    }
  let followers = false,
    navigation = false,
    flags2 = 0,
    revoked = false,
    reaction = 33,
    ledger = 0x700042,
    pending: number | undefined
  const off = new Map<string, boolean>([[source, true]]),
    events: any[] = []
  const draft: any = {
    objectIsOff(id: string) {
      assert.equal(revoked, false)
      return off.get(id) ?? false
    },
    attachmentBinding(id: string) {
      assert.equal(revoked, false)
      const current = lookup(id, true)
      return current ? { id, scriptId: current } : null
    },
    invoke(invocation: any) {
      assert.equal(revoked, false)
      events.push(invocation)
      onInvoke?.()
      return true
    },
    random(min: number, max: number) {
      assert.equal(revoked, false)
      return max
    },
  }
  let currentDraft: ScriptTransactionDraft = draft
  const service = new api.Adapter({
    content,
    map,
    player,
    scripts,
    calendar,
    sourceCatalog: catalog,
    ownership: {},
    lifecycle: () => ({ dead: false, unconscious: false, dialogue: false, busy: false, turnBased: false }),
    hasNavigation: () => navigation,
    hasFollowers: () => followers,
    critterFlags2: () => flags2,
    readNpcFlags: (_graph: any, activeDraft?: ScriptTransactionDraft) => {
      if (activeDraft) assert.equal(revoked, false)
      return activeDraft ? (pending ?? ledger) : ledger
    },
    stageNpcFlags: (_graph: any, before: number, after: number, activeDraft: ScriptTransactionDraft) => {
      assert.equal(activeDraft === currentDraft, true, 'native flags use their current draft')
      assert.equal(revoked, false)
      assert.equal(before, pending ?? ledger)
      pending = after
    },
    pcReaction: (_graph: any, activeDraft?: ScriptTransactionDraft) => {
      if (activeDraft) assert.equal(revoked, false)
      return reaction
    },
  })
  return {
    service,
    graph,
    npc,
    player,
    map,
    get entities() {
      return manager.entities
    },
    calendar,
    scripts,
    draft: draft as ScriptTransactionDraft,
    events,
    off,
    set revoked(value: boolean) {
      revoked = value
    },
    set followers(value: boolean) {
      followers = value
    },
    set navigation(value: boolean) {
      navigation = value
    },
    set flags2(value: number) {
      flags2 = value
    },
    set reaction(value: number) {
      reaction = value
    },
    get pendingFlags() {
      return pending
    },
    set ledger(value: number) {
      ledger = value
    },
    set binding(value: string | null) {
      binding = value
    },
    set candidateBinding(value: string | null | undefined) {
      candidateBinding = value
    },
    insertNearbyScenery: () => allocate('new', documents.get('1')),
    useDraft(value: ScriptTransactionDraft) {
      currentDraft = value
    },
    setHook(point: number, live: string | null, candidate?: string | null) {
      const id = `${copy}#${point}`
      liveHooks.set(id, live)
      if (candidate === undefined) candidateHooks.delete(id)
      else candidateHooks.set(id, candidate)
    },
    set onInvoke(value: (() => void) | undefined) {
      onInvoke = value
    },
  }
}
test('native heartbeat is self/self with actual player audience; frozen callback checks never reuse revoked draft', async t => {
  const f = await fixture(t),
    host = f.service.host(f.graph, f.draft)
  host.heartbeat()
  assert.equal(f.events[0].triggererId, f.npc.sourcePath)
  assert.equal(f.events[0].attacheeId, f.npc.sourcePath)
  assert.equal(f.events[0].playerId, '0')
  host.prepareNpcFlags(0x700042, 0x700042)
  f.revoked = true
  host.assertCurrent()
})
test('native host stages flags in the shared ledger without replacing the physical set', async t => {
  const f = await fixture(t),
    flags = f.npc.npc.flags,
    original = flags._set,
    descriptor = Object.getOwnPropertyDescriptor(flags, '_set'),
    host = f.service.host(f.graph, f.draft)
  const tx = host.prepareNpcFlags(0x700042, 0x700202)
  assert.equal(f.pendingFlags, 0x700202)
  assert.equal(flags._set, original)
  assert.deepEqual(Object.getOwnPropertyDescriptor(flags, '_set'), descriptor)
  assert.equal(f.service.runtime(f.graph, f.draft).npcFlags, 0x700202)
  tx.apply()
  assert.equal(flags._set, original, 'only social finalization writes the physical flags')
  f.revoked = true
  host.assertCurrent()
  tx.rollback()
  assert.equal(flags._set, original)
})
test('native runtime rejects a live ledger/physical disagreement and reads later inventory flag changes', async t => {
  const f = await fixture(t)
  f.ledger = 0x700002
  assert.throws(() => f.service.runtime(f.graph), /social ledger and physical/)
  f.npc.npc.flags.remove('CheckWield')
  assert.equal(f.service.runtime(f.graph).npcFlags, 0x700002)
  f.npc.npc.flags.add('CheckWeapon')
  f.ledger = 0x700082
  assert.equal(f.service.context(f.graph, 0).npcFlags, 0x700082)
})
for (const change of ['insert', 'move', 'off', 'cache', 'standpoint', 'pc', 'party', 'navigation', 'flags2'] as const)
  test(`native positive/negative world proof rejects late ${change} before flag mutation`, async t => {
    const f = await fixture(t),
      host = f.service.host(f.graph, f.draft)
    host.assertNoPickup()
    host.assertNoOverlap()
    host.prepareNpcFlags(0x700042, 0x700042)
    f.revoked = true
    if (change === 'insert') await f.insertNearbyScenery()
    if (change === 'move') f.player.base.location.x = 10
    if (change === 'off') f.player.scriptOff = true
    if (change === 'cache') f.npc.critter.arrowsId = null
    if (change === 'standpoint') f.npc.npc.standpointDay.x = 11
    if (change === 'pc') f.player.base.prototype = 16087
    if (change === 'party') f.followers = true
    if (change === 'navigation') f.navigation = true
    if (change === 'flags2') f.flags2 = 2
    assert.throws(() => host.assertCurrent(), /Original NPC AI/)
    assert.equal(f.npc.npc.flags.has('CheckWield'), true)
    assert.equal(f.npc.npc.flags.has('WaypointsBed'), false)
  })
test('standpoint is checked even with native bed-attempt bit already set and no bed scan', async t => {
  const f = await fixture(t)
  f.npc.npc.flags.remove('CheckWield')
  f.npc.npc.flags.add('WaypointsBed')
  const host = f.service.host(f.graph, f.draft)
  host.assertStandpoint()
  f.npc.base.location.x = 11
  assert.throws(() => host.assertStandpoint(), /standpoint/)
})
test('pristine native source profile rejects changed aliases before capturing a new baseline', async t => {
  for (const change of ['stats', 'race', 'art', 'cache'] as const) {
    const f = await fixture(t)
    if (change === 'stats') f.npc.critter.stats.poisonLevel = 1
    if (change === 'race') f.npc.critter.flags.add('Animal')
    if (change === 'art') f.npc.visual.classes.current.rawId = 1
    if (change === 'cache') f.npc.critter.arrowsId = null
    assert.throws(() => f.service.host(f.graph, f.draft), /source-profile/)
  }
})

test('queried PC derived reaction is rechecked without a revoked draft before flags commit', async t => {
  for (const reaction of [32, -1]) {
    const f = await fixture(t),
      host = f.service.host(f.graph, f.draft)
    host.assertPeacefulTargets()
    host.prepareNpcFlags(0x700042, 0x700042)
    f.revoked = true
    host.assertCurrent()
    f.reaction = reaction
    assert.throws(() => host.assertCurrent(), /queried PC derived reaction changed/)
    assert.equal(f.npc.npc.flags.has('CheckWield'), true)
    assert.equal(f.npc.npc.flags.has('WaypointsBed'), false)
  }
})

test('unbound heartbeat receipt proves both live and candidate absence and pins it after draft revocation', async t => {
  const f = await fixture(t)
  f.binding = null
  const host = f.service.host(f.graph, f.draft)
  assert.equal(host.heartbeatUnbound(), true)
  assert.equal(host.heartbeat(), true)
  assert.equal(f.events.length, 0)
  assert.equal(host.heartbeatUnbound(), true)
  host.prepareNpcFlags(0x700042, 0x700042)
  f.revoked = true
  host.assertCurrent()
  f.binding = 'owned:late-hook'
  assert.throws(() => host.assertCurrent(), /proved absent Heartbeat19 binding changed/)
  f.binding = null
  host.assertCurrent()
})
test('pending removal or replacement cannot manufacture an unbound heartbeat proof', async t => {
  const removed = await fixture(t)
  removed.candidateBinding = null
  const liveHook = removed.service.host(removed.graph, removed.draft)
  assert.equal(liveHook.heartbeatUnbound(), false)
  assert.equal(liveHook.heartbeat(), true)
  assert.equal(removed.events.length, 0)
  const added = await fixture(t)
  added.binding = null
  added.candidateBinding = 'owned:pending-hook'
  const pendingHook = added.service.host(added.graph, added.draft)
  assert.equal(pendingHook.heartbeatUnbound(), false)
  pendingHook.heartbeat()
  assert.equal(added.events.length, 1)
  assert.equal(added.events[0].scriptId, 'owned:pending-hook')
})
test('quiet physical adapter pins every reached absent hook after revocation and rejects owner replacement', async t => {
  for (const mutation of ['heartbeat', 'will-kos', 'engine'] as const) {
    const f = await fixture(t)
    f.binding = null
    const host = f.service.host(f.graph, f.draft)
    host.heartbeat()
    host.assertHealthyNoFollowers()
    host.assertPeacefulTargets()
    host.assertStandpoint()
    host.assertNoAutoAnimates()
    host.assertNoOverlap()
    host.assertNoPickup()
    host.prepareNpcFlags(0x700042, 0x700042)
    assert.equal(host.quietPhysical(), true)
    assert.equal(f.events.length, 0)
    f.revoked = true
    host.assertCurrent()
    if (mutation === 'engine') f.scripts.engine = { binding: () => undefined }
    else f.setHook(mutation === 'heartbeat' ? 19 : 22, 'owned:late-hook')
    assert.throws(() => host.assertCurrent(), /proved absent|quiet hook engine/)
  }
})
test('a reached live or candidate Heartbeat or WillKos hook remains dirty after its invocation removes every binding', async t => {
  for (const point of [19, 22])
    for (const live of [false, true]) {
      const f = await fixture(t)
      f.binding = null
      f.setHook(point, live ? 'owned:reached-hook' : null, 'owned:reached-hook')
      f.onInvoke = () => {
        f.setHook(point, null, null)
      }
      const host = f.service.host(f.graph, f.draft)
      assert.equal(host.heartbeatUnbound(), point !== 19)
      host.heartbeat()
      host.assertPeacefulTargets()
      host.prepareNpcFlags(0x700042, 0x700042)
      assert.equal(f.events.length, 1)
      assert.equal(f.events[0].attachmentPoint, point)
      assert.equal(
        host.quietPhysical(),
        false,
        'an invoked hook cannot launder its earlier effects through later absence',
      )
    }
  const f = await fixture(t)
  f.binding = null
  f.setHook(22, 'owned:removed', null)
  const host = f.service.host(f.graph, f.draft)
  host.heartbeat()
  host.assertPeacefulTargets()
  assert.equal(f.events.length, 0)
  assert.equal(host.quietPhysical(), false, 'a pending removal cannot prove live absence')
})
test('real adapter and ScriptDraft keep bound WillKos Gold and shared effects mutating while quiet near callbacks retain RNG', async t => {
  for (const bound of [false, true]) {
    const f = await fixture(t)
    f.binding = null
    f.npc.npc.flags.remove('CheckWield')
    f.npc.npc.flags.add('WaypointsBed')
    f.ledger = 0x700202
    let gold = 10,
      queuedGold = 0
    const script = {
      id: 'owned:will-kos',
      realm: 'server',
      name: 'Owned WillKos effects',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(5).value++
          ctx.game.adjustGold(ctx.attachee, 3)
          return { kind: 'run-default' }
        },
      },
    }
    const engine = new api.ScriptEngine({
      seed: 123,
      resolver: {
        contentIdentity: 'owned-real-quiet-adapter',
        resolve(id: string) {
          return id === script.id ? script : undefined
        },
      },
      host: {
        getObject(id: string) {
          const actor = f.entities.get(id) ?? [...f.entities.values()].find((row: any) => row.sourcePath === id)
          return actor ? { id, type: actor.base.type } : null
        },
        isOff(id: string) {
          return f.off.get(id) ?? false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        currency: {
          amount() {
            return gold
          },
          adjust(_id: string, delta: number, draft: ScriptTransactionDraft) {
            queuedGold++
            const before = gold
            draft.enlist({
              apply() {
                gold = before + delta
              },
              rollback() {
                gold = before
              },
            })
          },
          transfer() {
            throw new Error('unreached Gold transfer')
          },
        },
      },
    })
    if (bound) engine.registerAttachment(`${f.npc.sourcePath}#22`, { scriptId: script.id })
    const clock = engine.prepareAdvance(250)
    clock.commit()
    clock.flushEffects()
    f.scripts.clockMs = 250
    f.calendar.snapshot = () => ({ clockGameMs: 250, milliseconds: 54000000 })
    f.scripts.engine = engine
    const definition = {
      contentIdentity: 'a'.repeat(64),
      objectId: f.npc.sourcePath,
      sourceId: 'Owned/Sector/0/0/Npc/seed.json',
      profile: 'source-gaylin79-330-66',
    }
    const kernel = new api.Kernel(definition, { clockGameMs: 0, nextDueGameMs: 250 }),
      before = engine.snapshot(),
      npcBefore = kernel.snapshot()
    let schedulingOnly: boolean | undefined
    const transaction = engine.prepareDraft((draft: ScriptTransactionDraft) => {
      f.useDraft(draft)
      const host = f.service.host(f.graph, draft),
        pending = kernel.prepare(f.service.context(f.graph, 250), host)
      schedulingOnly = pending.schedulingOnly
      draft.enlist(pending)
    })
    assert.equal(schedulingOnly, !bound)
    assert.equal(queuedGold, bound ? 1 : 0)
    assert.equal(gold, 10, 'the real hook only stages its currency participant')
    transaction.commit()
    assert.equal(gold, bound ? 13 : 10)
    assert.equal(engine.snapshot().shared.variables['owned:5'], bound ? 1 : undefined)
    assert.notEqual(engine.snapshot().rng, before.rng)
    assert.equal(kernel.snapshot().callbacks, 1)
    transaction.rollback()
    assert.equal(gold, 10)
    assert.deepEqual(engine.snapshot(), before)
    assert.deepEqual(kernel.snapshot(), npcBefore)
    engine.dispose()
  }
})
