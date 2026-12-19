// SPDX-License-Identifier: GPL-3.0-or-later
// Independent owned raw source catalog plus genuine runtime owners. The
// mandatory combat modifier supplier is controlled observation in these tests;
// this is not a claim about the separate live Backstab/AI implementation.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {default as HealContext} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Resources} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {default as Social} from './@openarcanum/agate/src/server/authority/OriginalConversationState'",
        "export {default as Ownership} from './@openarcanum/agate/src/server/authority/InventoryOwnership'",
        "export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as social from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-spell-heal-context-tests.ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const SOGG = '66666666-7777-4888-8999-AAAAAAAAAAAA',
  SOGG_PATH = `Owned/Sector/0/0/Npc/${SOGG}.json`
const NPC = '11111111-2222-4333-8444-555555555555',
  NPC_PATH = `Owned/Sector/0/0/Npc/${NPC}.json`
const attributes = () =>
  Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
function id(kind: 'prototype' | 'blocked' | 'guid', value: number | string) {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : 2)
  if (kind === 'prototype') bytes.writeUInt32LE(value as number, 8)
  if (kind === 'guid') {
    const [a, b, c, d, e] = (value as string).split('-')
    bytes.writeUInt32LE(parseInt(a!, 16), 8)
    bytes.writeUInt16LE(parseInt(b!, 16), 12)
    bytes.writeUInt16LE(parseInt(c!, 16), 14)
    Buffer.from(d! + e!, 'hex').copy(bytes, 16)
  }
  return api.objects.decodeOriginalObjectId(bytes)
}
function integers(values: readonly number[]) {
  const mask: number[] = [],
    entries = values.map((value, slot) => {
      while (mask.length <= slot >>> 5) mask.push(0)
      mask[slot >>> 5] = (mask[slot >>> 5]! | (2 ** (slot & 31))) >>> 0
      const bytes = Buffer.alloc(4)
      bytes.writeInt32LE(value)
      return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
    })
  return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 17, mask, entries }
}
function sourceObject(
  typeId: 15 | 16,
  storage: 'prototype' | 'mobile',
  fields: Record<string, unknown>,
  selectedPrototype?: number,
  guid = NPC,
) {
  const schema = api.objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    prototype = selectedPrototype ?? (typeId === 15 ? 16086 : 17190),
    all: any = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(all, fields)
  const sections = schema.sections.map((section: any) => {
    const mask = Array.from({ length: Math.ceil(section.fields.length / 32) }, () => 0)
    section.fields.forEach((field: any, index: number) => {
      if (Object.hasOwn(all, field.name)) mask[index >>> 5] = (mask[index >>> 5]! | (2 ** (index & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const record = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry: `owned/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type: schema.name,
    typeId,
    prototypeId: storage === 'prototype' ? id('blocked', 0) : id('prototype', prototype),
    serializedId: storage === 'prototype' ? id('prototype', prototype) : id('guid', guid),
    fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
    sections,
    fields: all,
    fieldSpans: {},
  }
  return api.objects.parseOriginalObject(api.objects.encodeOriginalObject(record), {
    storage,
    sourceEntry: record.sourceEntry,
  })
}
function catalog(sourceLeader = false) {
  const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0],
    npcStats = [...pcStats]
  npcStats[17] = 12
  npcStats[27] = 4
  const common = {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    CRITTER_BASIC_SKILL_IDX: integers(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: integers(Array(4).fill(0)),
  }
  const player = sourceObject(15, 'prototype', {
    ...common,
    CRITTER_STAT_BASE_IDX: integers(pcStats),
    CRITTER_EFFECTS_IDX: integers([64]),
    CRITTER_EFFECT_CAUSE_IDX: integers([0]),
  })
  const prototype = sourceObject(16, 'prototype', {
    ...common,
    NPC_AI_DATA: 31,
    HP_ADJ: 2,
    CRITTER_STAT_BASE_IDX: integers(npcStats),
    CRITTER_EFFECTS_IDX: integers([82, 68]),
    CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
  })
  const mobile = sourceObject(16, 'mobile', {
    LOCATION: { kind: 'int64', low: 4, high: 5 },
    HP_DAMAGE: 3,
    ...(sourceLeader ? { NPC_LEADER: id('guid', SOGG) } : {}),
  })
  const soggStats = [...pcStats]
  soggStats[0] = 10
  soggStats[1] = 10
  soggStats[17] = 2
  soggStats[18] = 2100
  soggStats[19] = 100
  soggStats[21] = 0
  soggStats[27] = 7
  const soggPrototype = sourceObject(
    16,
    'prototype',
    {
      ...common,
      CRITTER_STAT_BASE_IDX: integers(soggStats),
      CRITTER_FLAGS: 0x08000000,
      NPC_FLAGS: 2,
      NPC_AI_DATA: 31,
      NPC_REACTION_BASE: 50,
      NPC_SOCIAL_CLASS: 7,
      NPC_WAIT: 2,
      CRITTER_EFFECTS_IDX: integers([82, 71]),
      CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
    },
    17256,
  )
  const follower = id('guid', NPC)
  const sogg = sourceObject(
    16,
    'mobile',
    {
      LOCATION: { kind: 'int64', low: 6, high: 5 },
      ...(sourceLeader
        ? {
            CRITTER_FOLLOWER_IDX: {
              kind: 'sparse-array',
              elementSize: 24,
              serializedBitsetId: 17,
              mask: [1],
              entries: [{ slot: 0, bytes: follower.raw, value: follower }],
            },
          }
        : {}),
    },
    17256,
    SOGG,
  )
  const registry = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: player.serializedId,
    },
    {
      sourcePath: NPC_PATH,
      mapId: 'Owned',
      type: 'Npc',
      prototype: 17190,
      role: 'source',
      originalId: mobile.serializedId,
    },
    {
      sourcePath: SOGG_PATH,
      mapId: 'Owned',
      type: 'Npc',
      prototype: 17256,
      role: 'source',
      originalId: sogg.serializedId,
    },
  ]
  const output = api.converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-resource-source-v1',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player },
      { sourcePath: NPC_PATH, mapId: 'Owned', record: mobile, prototype },
      { sourcePath: SOGG_PATH, mapId: 'Owned', record: sogg, prototype: soggPrototype },
    ],
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    },
    effectRules: {
      sourceEntry: 'owned/effect.mes',
      bytes: Buffer.from(
        '{64}{}\n{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{82}{st +1, in -1}\n{68}{wp +2, haggle +2, badreactionadj +10, cn -2, age +70}\n',
      ),
    },
  })
  return api.social.readOriginalSocialCatalog(
    output.bytes,
    output.descriptor,
    registry.map(({ originalId, ...row }: any) => row),
  )
}
async function fixture(
  t: import('node:test').TestContext,
  options: {
    invLocation?: number
    slots?: readonly number[]
    sourceLeader?: boolean
    modifier?: (parent: any, target: any, draft: any) => unknown
  } = {},
) {
  const gearIds = ['Owned/Sector/0/0/Generic/gear-a.json', 'Owned/Sector/0/0/Generic/gear-b.json'],
    slots = options.slots ?? [0, 1]
  const docs: any = {
    16086: {
      Base: {
        type: 'Pc',
        prototype: 16086,
        location: [3, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 0, adjustment: 0, damage: 0 },
      },
      Critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: [],
        progressionSupported: true,
        fatigue: { points: 0, adjustment: 0, damage: 0 },
        stats: { ...attributes(), level: 1, poisonLevel: 0, race: 'Human', magicPoints: 0, techPoints: 0 },
      },
      Pc: { background: 0, flags: [] },
      Spell: { flags: [] },
      Visual: { classes: { current: { type: 'Critter', armor: 'Underwear' } } },
    },
    17190: {
      Base: {
        type: 'Npc',
        prototype: 17190,
        location: [4, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 0, adjustment: 2, damage: 3 },
      },
      Critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: [],
        fatigue: { points: 0, adjustment: 0, damage: 0 },
        stats: { ...attributes(), level: 12, poisonLevel: 0, race: 'Gnome' },
      },
      Npc: { flags: [] },
      Spell: { flags: [] },
    },
    17256: {
      Base: { type: 'Npc', prototype: 17256, location: [5, 6], offset: [0, 0], flags: ['Dynamic'] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: ['NonLethalCombat'] },
      Npc: { flags: ['WaypointsDay'] },
    },
    900001: {
      Base: { type: 'Generic', prototype: 900001, location: [3, 5], offset: [0, 0], flags: ['Inventory'] },
      Item: { parent: null, invLocation: 20, flags: [], groundTransferSupported: true, weight: 1, magicWeightAdj: 0 },
    },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(docs[id])
        },
      },
    })
  for (const id of Object.keys(docs)) await manager.loadPrototype(id, id)
  const tiles = new Map<string, { type: string }>()
  const map: any = {
    id: 'Owned',
    width: 64,
    height: 64,
    entityManager: manager,
    getTile(x: number, y: number) {
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'Grass' })
      return tiles.get(key)
    },
    world: { events },
  }
  const player = await manager.newEntity('0', {
      Base: { prototype: 16086 },
      Critter: { inventory: gearIds.map((id, index) => ({ id, slot: slots[index] })), inventoryIndex: 2 },
    }),
    npc = await manager.newEntity('npc', { Base: { prototype: 17190 } }),
    sogg = await manager.newEntity('sogg', { Base: { prototype: 17256 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = NPC_PATH
  sogg.sourcePath = SOGG_PATH
  for (const entity of [player, npc, sogg]) entity.map = map
  const gear: any[] = []
  for (let index = 0; index < gearIds.length; index++) {
    const item = await manager.newEntity('gear-' + index, {
      Base: { prototype: 900001 },
      Item: { parent: player.sourcePath, invLocation: index === 0 ? (options.invLocation ?? 20) : 21 },
    })
    item.sourcePath = gearIds[index]
    item.map = map
    gear.push(item)
    const tile = map.getTile(item.base.location.x, item.base.location.y)
    tile.Generic ??= Object.create(null)
    tile.Generic[item.id] = item
  }
  const progression = new api.Progression(player, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
  })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const source = catalog(options.sourceLeader),
    ownership = new api.Ownership(map, player),
    published: any[] = [],
    modifiers: any[] = []
  let resources: any, social: any
  const engine = new api.Engine({
    host: {
      getObject(id: string) {
        const actor = [...manager.entities.values()].find((row: any) => row.id === id || row.sourcePath === id) as any
        return actor
          ? {
              id,
              type: actor.base.type,
              prototype: actor.base.prototype,
              mapId: map.id,
              location: [actor.base.location.x, actor.base.location.y],
            }
          : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: any) {
        ownership.finalizeDraft(draft)
        resources.finalizeDraft(draft)
        social.finalizeDraft(draft)
      },
    },
    resolver: { contentIdentity: 'owned-spell-heal-context-fixture', resolve: () => undefined },
  })
  social = new api.Social({
    map,
    player,
    catalog: source,
    progression,
    targetIds: [SOGG_PATH],
    clockMs: () => engine.clockMs,
    areaId: () => 1,
    npcName: () => 'Owned speaker',
    prepareFollowers() {
      throw Error('Owned fixture does not implement a follower update')
    },
  })
  social.bindScriptEngine(engine)
  resources = new api.Resources({
    map,
    player,
    progression,
    ownedRules: null,
    retail: { catalog: source, actorIds: ['0', NPC_PATH], realtime: true },
    assertDraft: (draft: any) => engine.assertDraft(draft),
    publishVitals: (rows: unknown[]) => {
      published.push(...rows)
    },
  })
  const serviceOptions = (overrides = {}) => ({
    manager,
    map,
    player,
    engine,
    resources,
    ownership,
    catalog: source,
    social,
    readContextModifiers(parent: any, target: any, draft: any) {
      engine.assertDraft(draft)
      assert.equal(parent === player && target === npc, true)
      modifiers.push('modifier-read')
      return options.modifier ? options.modifier(parent, target, draft) : { flags: 0 }
    },
    ...overrides,
  })
  const context = new api.HealContext(serviceOptions())
  t.after(() => {
    context.dispose()
    engine.dispose()
    resources.clear()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    events.removeAllListeners()
  })
  return {
    manager,
    map,
    player,
    npc,
    gear,
    progression,
    source,
    ownership,
    resources,
    social,
    engine,
    context,
    published,
    modifiers,
    serviceOptions,
    prepare: (action: (draft: any) => void) => engine.prepareDraft(action),
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function stageHeal(f: Awaited<ReturnType<typeof fixture>>, draft: any) {
  const context = f.context.prepare(f.player, f.npc, draft)
  f.resources.healHp(NPC_PATH, 20, draft)
  f.context.assertLivingTargetTail(f.npc, draft)
  return context
}

test('genuine current unarmed PC inventory and source-null NPC leader permit one staged canonical Heal', async t => {
  const f = await fixture(t, { slots: [1, 0] }),
    before = f.resources.snapshot()
  let context: any
  const tx = f.prepare(draft => {
    context = stageHeal(f, draft)
    assert.equal(f.resources.readResources(NPC_PATH, draft).hitPoints, 58)
  })
  assert.deepEqual(context, { flags: 0, weapon: null, skill: 2, range: 1, targetLocation: { low: 5, high: 4 } })
  assert.equal(Object.isFrozen(context) && Object.isFrozen(context.targetLocation), true)
  assert.deepEqual(f.modifiers, ['modifier-read'])
  assert.deepEqual(f.resources.snapshot(), before)
  commit(tx)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
  assert.equal(f.npc.base.health.damage, 3)
  assert.equal(f.published.length, 1)
  assert.equal(f.social.leaderId(NPC_PATH), null)
})
test('native count holes and actual wield location1004 fault instead of inventing no weapon', async t => {
  for (const options of [{ slots: [0, 2] }, { invLocation: 1004 }]) {
    const f = await fixture(t, options),
      before = f.resources.snapshot()
    assert.throws(
      () =>
        f.prepare(draft => {
          stageHeal(f, draft)
        }),
      /repair|weapon context/,
    )
    assert.deepEqual(f.resources.snapshot(), before)
    assert.equal(f.modifiers.length, 0)
  }
})
test('an independent native count remains authoritative and is never replaced with list length', async t => {
  const f = await fixture(t),
    before = f.resources.snapshot()
  f.player.critter.inventoryIndex = 3
  assert.throws(
    () =>
      f.prepare(draft => {
        stageHeal(f, draft)
      }),
    /repair/,
  )
  assert.deepEqual(f.resources.snapshot(), before)
  assert.equal(f.modifiers.length, 0)
})
test('missing, asynchronous and malformed mandatory modifier readers cannot authorize the context', async t => {
  const f = await fixture(t)
  assert.throws(
    () => new api.HealContext(f.serviceOptions({ readContextModifiers: undefined })),
    /mandatory context modifier/,
  )
  for (const modifier of [
    () => Promise.resolve({ flags: 0 }),
    () => ({ flags: 0x8000 }),
    () => ({
      get flags() {
        throw Error('must not invoke getter')
      },
    }),
  ]) {
    const q = await fixture(t, { modifier }),
      before = q.resources.snapshot()
    assert.throws(
      () =>
        q.prepare(draft => {
          stageHeal(q, draft)
        }),
      /modifiers|modifier flags/,
    )
    assert.deepEqual(q.resources.snapshot(), before)
    assert.equal(q.published.length, 0)
  }
})
test('source nonnull NPC leader cannot bypass the reached follower callback after a staged HP write', async t => {
  const f = await fixture(t, { sourceLeader: true }),
    before = f.resources.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        stageHeal(f, draft)
      }),
    /source NPC leader/,
  )
  assert.deepEqual(f.resources.snapshot(), before)
  assert.equal(f.published.length, 0)
})
test('current social leader changes invalidate a prepared source-null tail before resource installation', async t => {
  const f = await fixture(t),
    before = f.resources.snapshot(),
    tx = f.prepare(draft => {
      stageHeal(f, draft)
    }),
    party = structuredClone(f.social.party.snapshot())
  party.members.find((row: any) => row.id === NPC_PATH).leaderId = '0'
  party.members.find((row: any) => row.id === NPC_PATH).state = 'following'
  party.leaders.find((row: any) => row.id === '0').followers.push(NPC_PATH)
  const change = f.social.party.prepareRestore(party)
  change.apply()
  assert.throws(() => tx.commit(), /leader context|party.*changed|superseded|stale|generation/)
  assert.deepEqual(f.resources.snapshot(), before)
  assert.equal(f.published.length, 0)
})
test('same-draft genuine destruction selects the staged unarmed list and rolls back atomically on a later fault', async t => {
  const f = await fixture(t, { invLocation: 1004, slots: [1, 0] }),
    before = f.resources.snapshot(),
    ownership = f.ownership.checkpointStates()
  f.ownership.bindDestructionProfile((item: any) => f.gear.includes(item))
  const tx = f.prepare(draft => {
    const drop = f.ownership.removeForDestruction(f.gear[0].sourcePath, draft)
    f.ownership.finishDestruction(f.gear[0].sourcePath, drop, draft)
    stageHeal(f, draft)
    draft.enlist({
      apply() {
        throw Error('controlled late Heal context fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /controlled late Heal context fault/)
  assert.deepEqual(f.resources.snapshot(), before)
  assert.deepEqual(f.ownership.checkpointStates(), ownership)
  assert.equal(f.published.length, 0)
  commit(
    f.prepare(draft => {
      const drop = f.ownership.removeForDestruction(f.gear[0].sourcePath, draft)
      f.ownership.finishDestruction(f.gear[0].sourcePath, drop, draft)
      stageHeal(f, draft)
    }),
  )
  assert.equal(f.ownership.isDestroyed(f.gear[0].sourcePath), true)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
})
test('foreign source actors, pooled item replacement and disposed context receipts remain revoked', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    before = f.resources.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        f.context.prepare(f.player, other.npc, draft)
      }),
    /allocation|profile/,
  )
  assert.throws(
    () =>
      f.prepare(draft => {
        f.context.prepare(f.npc, f.npc, draft)
      }),
    /controlled player/,
  )
  const foreignSocial = new api.HealContext(f.serviceOptions({ social: other.social }))
  t.after(() => foreignSocial.dispose())
  assert.throws(
    () =>
      f.prepare(draft => {
        foreignSocial.prepare(f.player, f.npc, draft)
        f.resources.healHp(NPC_PATH, 20, draft)
        foreignSocial.assertLivingTargetTail(f.npc, draft)
      }),
    /registered player|registered instance|actor/,
  )
  const foreignEngine = new api.HealContext(f.serviceOptions({ engine: other.engine }))
  t.after(() => foreignEngine.dispose())
  assert.throws(
    () =>
      f.prepare(draft => {
        foreignEngine.prepare(f.player, f.npc, draft)
      }),
    /draft|active|foreign/,
  )
  const tx = f.prepare(draft => {
      stageHeal(f, draft)
    }),
    sourcePath = f.gear[0].sourcePath
  f.manager.removeEntity(f.gear[0])
  const next = await f.manager.newEntity('gear-0', {
    Base: { prototype: 900001 },
    Item: { parent: f.player.sourcePath, invLocation: 20 },
  })
  next.sourcePath = sourcePath
  next.map = f.map
  assert.equal(next === f.gear[0], true)
  assert.throws(() => tx.commit(), /allocation|changed|retired/)
  assert.deepEqual(f.resources.snapshot(), before)
  const q = await fixture(t),
    pending = q.prepare(draft => {
      stageHeal(q, draft)
    }),
    baseline = q.resources.snapshot()
  q.context.dispose()
  assert.throws(() => pending.commit(), /disposed/)
  assert.deepEqual(q.resources.snapshot(), baseline)
})
