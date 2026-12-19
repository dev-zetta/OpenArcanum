// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored version119 source fixtures; no retail bytes.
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
        "export {default as Resources} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export * from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {prepareOwnWrites as prepareResourcePlanningOwnWrites} from './@openarcanum/agate/src/server/authority/InventoryOwnership'",
        "export * from './@openarcanum/agate/src/server/authority/OriginalSpellActorState'",
        "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        "export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression'",
        "export {parseCombatRules} from './@openarcanum/agate/src/shared/combat/Combat'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as sourceNpcLife from './@openarcanum/agate/src/server/authority/OriginalSourceNpcLife'",
        "export * as social from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-authority-resources-tests.ts',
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
const NPC = '11111111-2222-4333-8444-555555555555',
  NPC_PATH = `Owned/Sector/0/0/Npc/${NPC}.json`
const SIMPLE_NPC = '22222222-3333-4444-8555-666666666666',
  SIMPLE_PATH = `Owned/Sector/0/0/Npc/${SIMPLE_NPC}.json`
const attributes = () =>
  Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
test('collision HP reads readonly Source NPCs without freezing later canonical HP changes', async t => {
  const f = await fixture(t, false, false, 4),
    before = JSON.stringify(f.resources.snapshot())
  let expired: any
  const tx = f.prepare((draft: any) => {
    expired = draft
    assert.equal(api.readAuthorityResourceCollisionHitPoints(f.resources, f.simple, draft), 37)
    assert.equal(api.readAuthorityResourceCollisionHitPoints(f.resources, f.npc, draft), 55)
    f.resources.healHp(NPC_PATH, 20, draft)
    assert.equal(api.readAuthorityResourceCollisionHitPoints(f.resources, f.npc, draft), 58)
    assert.equal(api.readAuthorityResourceCollisionHitPoints(f.resources, f.simple, draft), 37)
  })
  tx.commit()
  tx.preflightRollback()
  tx.rollback()
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  assert.equal(f.resources.has(SIMPLE_PATH), false)
  assert.equal(Object.hasOwn(f.simple, 'combatLife'), false)
  assert.throws(
    () => api.readAuthorityResourceCollisionHitPoints(f.resources, f.simple, expired),
    /draft|expired|transaction/i,
  )
  const retry = f.prepare((draft: any) => {
    assert.equal(api.readAuthorityResourceCollisionHitPoints(f.resources, f.simple, draft), 37)
    f.resources.healHp(NPC_PATH, 20, draft)
  })
  retry.commit()
  retry.flushEffects()
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
})
test('collision HP pins reject changed unbound Source operands before any partial application', async t => {
  const f = await fixture(t, false, false, 4),
    before = JSON.stringify(f.resources.snapshot())
  for (const kind of ['hp', 'projection'] as const) {
    const tx = f.prepare((draft: any) => {
      assert.equal(api.readAuthorityResourceCollisionHitPoints(f.resources, f.simple, draft), 37)
      f.resources.healHp(NPC_PATH, 20, draft)
    })
    const descriptor = Object.getOwnPropertyDescriptor(f.simple, 'combatLife')
    if (kind === 'hp') f.simple.base.health.damage++
    else Object.defineProperty(f.simple, 'combatLife', { value: 'dead', configurable: true })
    assert.throws(() => tx.commit())
    assert.equal(JSON.stringify(f.resources.snapshot()), before)
    if (kind === 'hp') f.simple.base.health.damage--
    else if (descriptor) Object.defineProperty(f.simple, 'combatLife', descriptor)
    else Reflect.deleteProperty(f.simple, 'combatLife')
  }
})
test('collision HP rejects forged owners foreign allocations and unsupported Source actors', async t => {
  let calls = 0
  const supplied = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('supplier')
      },
    },
  )
  assert.throws(() => api.readAuthorityResourceCollisionHitPoints({}, supplied, supplied))
  assert.equal(calls, 0)
  const f = await fixture(t, false, false, 4),
    other = await fixture(t, false, false, 4)
  assert.throws(() =>
    f.prepare((draft: any) => api.readAuthorityResourceCollisionHitPoints(f.resources, other.simple, draft)),
  )
  assert.throws(() => api.readAuthorityResourceCollisionHitPoints(f.resources, f.simple, {}), /draft|transaction/i)
  const extra = await f.manager.newEntity('unadmitted-collision', { Base: { prototype: 17190 } })
  extra.sourcePath = 'Owned/unadmitted-collision.json'
  extra.map = f.map
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceCollisionHitPoints(f.resources, extra, draft)),
    /verified readonly Source HP/,
  )
  assert.equal(f.resources.has(extra.sourcePath), false)
  assert.equal(Object.hasOwn(extra, 'combatLife'), false)
})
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
function integers(values: readonly number[], slots?: readonly number[]) {
  const mask: number[] = [],
    entries = values.map((value, index) => {
      const slot = slots?.[index] ?? index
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
  overridePrototype?: number,
  guid = NPC,
) {
  const schema = api.objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    prototype = overridePrototype ?? (typeId === 15 ? 16086 : 17190),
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
interface SimpleLifeEffects {
  readonly ids: readonly number[]
  readonly causes: readonly number[]
  readonly rows: string
  readonly slots?: readonly number[]
}
function catalog(
  simpleDamage?: number,
  simpleEmptyRule: boolean | SimpleLifeEffects = false,
  armorBase?: number,
  omitSimplePerception = false,
) {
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
    ...(armorBase === undefined ? {} : { AC: armorBase }),
    NPC_AI_DATA: 31,
    HP_ADJ: 2,
    CRITTER_STAT_BASE_IDX: integers(npcStats),
    CRITTER_EFFECTS_IDX: integers([82, 68]),
    CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
  })
  const mobile = sourceObject(16, 'mobile', { LOCATION: { kind: 'int64', low: 4, high: 5 }, HP_DAMAGE: 3 })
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
  ]
  const actors = [
    { sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player },
    { sourcePath: NPC_PATH, mapId: 'Owned', record: mobile, prototype },
  ]
  if (simpleDamage !== undefined) {
    const effects: Pick<SimpleLifeEffects, 'ids' | 'causes' | 'slots'> =
        typeof simpleEmptyRule === 'object'
          ? simpleEmptyRule
          : { ids: simpleEmptyRule ? [64] : [], causes: simpleEmptyRule ? [0] : [] },
      stats = [...pcStats],
      simple = sourceObject(
        16,
        'prototype',
        {
          ...common,
          NPC_AI_DATA: 31,
          HP_PTS: 2,
          HP_ADJ: 3,
          CRITTER_STAT_BASE_IDX: integers(stats),
          CRITTER_EFFECTS_IDX: integers(effects.ids, effects.slots),
          CRITTER_EFFECT_CAUSE_IDX: integers(effects.causes, effects.slots),
        },
        28344,
      ),
      mob = sourceObject(
        16,
        'mobile',
        { LOCATION: { kind: 'int64', low: 4, high: 5 }, HP_DAMAGE: simpleDamage },
        28344,
        SIMPLE_NPC,
      )
    registry.push({
      sourcePath: SIMPLE_PATH,
      mapId: 'Owned',
      type: 'Npc',
      prototype: 28344,
      role: 'source',
      originalId: mob.serializedId,
    })
    actors.push({ sourcePath: SIMPLE_PATH, mapId: 'Owned', record: mob, prototype: simple })
  }
  const output = api.converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-resource-source-v1',
    registry,
    actors,
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    },
    effectRules: {
      sourceEntry: 'owned/effect.mes',
      bytes: Buffer.from(
        '{64}{}\n{82}{st +1, in -1}\n{68}{wp +2, haggle +2, badreactionadj +10, cn -2, age +70}\n' +
          (typeof simpleEmptyRule === 'object' ? simpleEmptyRule.rows : ''),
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
  owned = false,
  noProgression = false,
  simpleDamage?: number,
  omitSelectedNpc = false,
  simpleEmptyRule: boolean | SimpleLifeEffects = false,
  armorBase?: number,
  omitSimplePerception = false,
) {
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
        progressionSupported: !noProgression,
        combatSupported: owned,
        fatigue: { points: 0, adjustment: 0, damage: 0 },
        stats: { ...attributes(), level: 1, poisonLevel: 0, race: 'Human' },
      },
      Pc: { background: 0, flags: [] },
      Spell: { flags: [] },
    },
    17190: {
      Base: {
        type: 'Npc',
        prototype: 17190,
        ...(armorBase === undefined ? {} : { armorClass: armorBase }),
        location: [4, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 0, adjustment: 2, damage: owned ? 0 : 3 },
      },
      Critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: [],
        combatSupported: owned,
        fatigue: { points: 0, adjustment: 0, damage: 0 },
        stats: { ...attributes(), level: 12, poisonLevel: 0, race: 'Gnome' },
      },
      Npc: { flags: [] },
      Spell: { flags: [] },
    },
  }
  if (simpleDamage !== undefined)
    docs[28344] = {
      Base: {
        type: 'Npc',
        prototype: 28344,
        location: [4, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 2, adjustment: 3, damage: simpleDamage },
      },
      Critter: {
        inventory: [],
        flags: ['Animal', 'Mute'],
        fatigue: { points: 0, adjustment: 0, damage: 0 },
        stats: { ...attributes(), level: 1, poisonLevel: 0, race: 'Human' },
      },
      Npc: { flags: [] },
      Spell: { flags: [] },
    }
  if (omitSimplePerception) delete docs[28344].Critter.stats.perception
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
  const map: any = {
    id: 'Owned',
    width: 2,
    height: 2,
    entityManager: manager,
    getTile: () => ({ type: 'Grass' }),
    world: { events },
  }
  const player = await manager.newEntity('0', { Base: { prototype: 16086 } }),
    npc = await manager.newEntity('npc', { Base: { prototype: 17190 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = NPC_PATH
  player.map = map
  npc.map = map
  const simple =
    simpleDamage === undefined ? undefined : await manager.newEntity('simple', { Base: { prototype: 28344 } })
  if (simple) {
    simple.sourcePath = SIMPLE_PATH
    simple.map = map
  }
  const progression = new api.Progression(
    player,
    noProgression
      ? null
      : {
          version: 2,
          actorId: '16086.json',
          profile: 'neutral-human',
          baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
        },
  )
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const published: any[] = []
  let resources: any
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
        resources.finalizeDraft(draft)
      },
    },
    resolver: {
      contentIdentity: 'owned-resource-source-fixture',
      resolve: (id: string) =>
        id === 'owned:resource-off'
          ? api.defineScript({
              id,
              name: id,
              realm: 'server',
              entryPoints: {
                0(ctx: any) {
                  ctx.game.toggleOff(ctx.attachee, true)
                  return api.flow.runDefault()
                },
              },
            })
          : undefined,
    },
  })
  const rules = owned
    ? api.parseCombatRules({
        format: 'openarcanum-combat',
        version: 1,
        actorId: '16086.json',
        seed: 1,
        actors: [
          { id: '0', label: 'Player', side: 'player', meleeSkill: 0, dodgeSkill: 0, normalResistance: 0 },
          {
            id: NPC_PATH,
            label: 'Partner',
            side: 'hostile',
            meleeSkill: 0,
            dodgeSkill: 0,
            normalResistance: 0,
            armorClass: 0,
            attributes: attributes(),
            level: 1,
          },
        ],
        animations: [{ weapon: 'Unarmed', frameCount: 6, actionFrame: 3 }],
        criticalEffects: {
          profile: 'owned-mundane',
          damage: [{ chance: 100, percent: 50 }],
          stunChance: 0,
          stunDurationMs: 1,
          knockdownChance: 0,
          knockdownDurationMs: 1,
          knockoutChance: 0,
        },
        encounters: [],
      })
    : null
  const source = owned ? undefined : catalog(simpleDamage, simpleEmptyRule, armorBase)
  resources = new api.Resources({
    map,
    player,
    progression,
    ownedRules: rules,
    ...(source
      ? { retail: { catalog: source, actorIds: ['0', ...(omitSelectedNpc ? [] : [NPC_PATH])], realtime: true } }
      : {}),
    assertDraft: (draft: any) => engine.assertDraft(draft),
    publishVitals(changes: any[]) {
      for (const change of changes)
        assert.equal(
          resources.readCurrent(change.actorId).hitPoints,
          change.after.hitPoints,
          'publication observes installed canonical resources',
        )
      published.push(...changes)
    },
  })
  const f: any = {
    map,
    manager,
    player,
    npc,
    simple,
    progression,
    resources,
    engine,
    published,
    source,
    docs,
    rules,
    prepare: (action: (draft: any) => void) => engine.prepareDraft(action),
    close() {
      engine.dispose()
      resources.clear()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      for (const key of Object.keys(f)) delete f[key]
    },
  }
  t.after(() => f.close())
  return f
}

test('genuine selected source profiles read PC30/30 and natural NPC58/50,current55 without combat opt-in', async t => {
  const f = await fixture(t)
  assert.deepEqual([f.resources.readCurrent('0').hitPoints, f.resources.readCurrent('0').fatiguePoints], [30, 30])
  assert.deepEqual(
    [
      f.resources.readCurrent(NPC_PATH).hitPoints,
      f.resources.readCurrent(NPC_PATH).maxHitPoints,
      f.resources.readCurrent(NPC_PATH).fatiguePoints,
    ],
    [55, 58, 50],
  )
  assert.equal(f.player.critter.combatSupported, false)
  assert.equal(f.npc.critter.combatSupported, false)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).profile, 'original-npc82-68')
})
test('canonical native effects retain complete ordered seeds and detached immutable reads', async t => {
  const f = await fixture(t),
    saved = f.resources.snapshot()
  assert.equal(saved.version, 2)
  assert.deepEqual(
    saved.actors.map((row: any) => [row.id, row.effects]),
    [
      ['0', [{ id: 64, cause: 0 }]],
      [
        NPC_PATH,
        [
          { id: 82, cause: 2 },
          { id: 68, cause: 0 },
        ],
      ],
    ],
  )
  const read = f.resources.readOriginalEffects(f.npc)
  assert.equal(Object.isFrozen(read), true)
  assert.equal(Object.isFrozen(read[0]), true)
  saved.actors[1].effects[0].cause = 99
  saved.actors[0].effects.push({ id: 168, cause: 6 })
  assert.deepEqual(f.resources.readOriginalEffects(f.npc), [
    { id: 82, cause: 2 },
    { id: 68, cause: 0 },
  ])
  assert.deepEqual(f.resources.readOriginalEffects(f.player), [{ id: 64, cause: 0 }])
  let staged: any
  const tx = f.prepare((draft: any) => {
    staged = f.resources.readOriginalEffects(f.npc, draft)
  })
  assert.deepEqual(staged, read)
  tx.commit()
  tx.rollback()
})
test('canonical native effect restore rejects source drift ungranted effects and accessor words', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot())
  let calls = 0
  for (const alter of [
    (s: any) => (s.version = 1),
    (s: any) => s.actors[1].effects.reverse(),
    (s: any) => (s.actors[0].effects[0].cause = 6),
    (s: any) => s.actors[0].effects.push({ id: 168, cause: 6 }),
    (s: any) => s.actors[1].effects.push({ id: 318, cause: 6 }),
    (s: any) =>
      Object.defineProperty(s.actors[0].effects[0], 'id', {
        get() {
          calls++
          return 64
        },
        enumerable: true,
      }),
  ]) {
    const saved = f.resources.snapshot()
    alter(saved)
    assert.throws(() => f.resources.prepareRestore(saved, 0))
    assert.equal(JSON.stringify(f.resources.snapshot()), before)
  }
  assert.equal(calls, 0)
  const saved = f.resources.snapshot(),
    restore = f.resources.prepareRestore(saved, 0)
  saved.actors[1].effects[0].cause = 77
  assert.deepEqual(f.resources.readOriginalEffects(f.npc, undefined, restore), [
    { id: 82, cause: 2 },
    { id: 68, cause: 0 },
  ])
  restore.preflightApply()
  restore.apply()
  restore.publish()
  restore.discard()
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
})
test('canonical native effect writer refuses forged grants and foreign resource candidates', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    before = JSON.stringify(f.resources.snapshot())
  assert.throws(
    () => f.prepare((draft: any) => f.resources.stageOriginalCritterEffect({}, f.player, 168, 6, draft)),
    /coordinator/,
  )
  assert.throws(
    () => f.prepare((draft: any) => f.resources.stageOriginalCritterEffect({}, f.player, 64, null, draft)),
    /coordinator/,
  )
  assert.throws(() => f.resources.readOriginalEffects(other.player), /allocation/)
  const candidate = other.resources.prepareRestore(other.resources.snapshot(), 0)
  assert.throws(() => f.resources.readOriginalEffects(f.player, undefined, candidate), /foreign/)
  candidate.discard()
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
})
test('owned combat resources cannot restore or expose native effects', async t => {
  const f = await fixture(t, true),
    before = f.resources.snapshot()
  assert.ok(before.actors.every((row: any) => row.effects === null))
  const wrong = structuredClone(before)
  wrong.actors[0].effects = []
  assert.throws(() => f.resources.prepareRestore(wrong, 0), /cannot invent native effects/)
  assert.throws(() => f.resources.readOriginalEffects(f.player), /Source resources/)
  assert.deepEqual(f.resources.snapshot(), before)
})
test('canonical native effect limit counts the immutable source prefix', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot()),
    saved = f.resources.snapshot()
  saved.actors[0].effects.push(...Array.from({ length: 4096 }, () => ({ id: 168, cause: 6 })))
  assert.equal(saved.actors[0].effects.length, 4097)
  assert.throws(() => f.resources.prepareRestore(saved, 0), /bounded complete native effect list/)
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
})
test('Source NPC armor reads admitted raw AC DX race and ordered effects without a PC progression role or writes', async t => {
  const f = await fixture(t, false, true, undefined, false, false, 12),
    before = JSON.stringify(f.resources.snapshot())
  let reading: any
  const tx = f.prepare((draft: any) => {
    reading = api.readAuthorityResourceSourceNpcArmorClass(f.resources, f.npc, draft)
  })
  assert.deepEqual(
    [reading.profile, reading.base, reading.rawDexterity, reading.race],
    ['original-source-npc-armor-class-v1', 12, 8, 4],
  )
  assert.equal(reading.effects.length, 2)
  assert.deepEqual(
    reading.effects.map((r: any) => r.cause),
    [2, 0],
  )
  assert.equal(Object.isFrozen(reading), true)
  tx.commit()
  tx.rollback()
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  assert.equal(f.npc.base.armorClass, 12)
})
test('Source NPC health admission never promotes missing armor data after equal fields appear', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot())
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcArmorClass(f.resources, f.npc, draft)),
    /initial Source NPC armor projection/,
  )
  f.npc.base.armorClass = 0
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcArmorClass(f.resources, f.npc, draft)),
    /initial Source NPC armor projection/,
  )
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
})
test('Source NPC armor rejects late AC or DX descriptor replacement before invoking an accessor', async t => {
  const f = await fixture(t, false, false, undefined, false, false, 0)
  let calls = 0
  for (const [object, key] of [
    [f.npc.base, 'armorClass'],
    [f.npc.critter.stats, 'dexterity'],
  ]) {
    const old = Object.getOwnPropertyDescriptor(object, key)
    try {
      Object.defineProperty(object, key, {
        configurable: true,
        get() {
          calls++
          return key === 'dexterity' ? 8 : 0
        },
      })
      assert.throws(() =>
        f.prepare((draft: any) => api.readAuthorityResourceSourceNpcArmorClass(f.resources, f.npc, draft)),
      )
    } finally {
      if (old) Object.defineProperty(object, key, old)
      else Reflect.deleteProperty(object, key)
    }
  }
  assert.equal(calls, 0)
})
test('Source NPC armor refuses foreign worlds copied drafts PC substitution and disposed Resources', async t => {
  const f = await fixture(t, false, false, undefined, false, false, 0),
    other = await fixture(t, false, false, undefined, false, false, 0)
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcArmorClass(f.resources, other.npc, draft)),
    /binding/,
  )
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcArmorClass(f.resources, f.player, draft)),
    /NPC armor wearer/,
  )
  assert.throws(() => api.readAuthorityResourceSourceNpcArmorClass(f.resources, f.npc, {}), /draft|transaction/i)
  assert.throws(() => api.readAuthorityResourceSourceNpcArmorClass({}, f.npc, {}), TypeError)
  f.resources.clear()
  assert.throws(() =>
    f.prepare((draft: any) => api.readAuthorityResourceSourceNpcArmorClass(f.resources, f.npc, draft)),
  )
})
test('source HP heal has one staged damage owner and required ordered publication while source fields stay unchanged', async t => {
  const f = await fixture(t),
    source = [f.npc.base.health.points, f.npc.base.health.adjustment, f.npc.base.health.damage]
  const tx = f.prepare((draft: any) => {
    f.resources.healHp(NPC_PATH, 20, draft)
    assert.equal(f.resources.readResources(NPC_PATH, draft).hitPoints, 58)
    assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  })
  tx.commit()
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
  assert.equal(f.published.length, 0)
  tx.flushEffects()
  assert.deepEqual(
    f.published.map((row: any) => [row.kind, row.actorId, row.before.hitPoints, row.after.hitPoints, row.sequence]),
    [['hp', NPC_PATH, 55, 58, 1]],
  )
  assert.deepEqual([f.npc.base.health.points, f.npc.base.health.adjustment, f.npc.base.health.damage], source)
  assert.equal(f.resources.readCurrent(NPC_PATH).healthSequence, 1)
})
test('source partial HP still requires its native queue while zero-damage fatigue healing is a no-op', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot())
  assert.throws(() => f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 1, draft)), /Resting/)
  const noop = f.prepare((draft: any) => f.resources.healFatigue(NPC_PATH, 1, draft))
  noop.commit()
  noop.flushEffects()
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  assert.equal(f.published.length, 0)
})
test('healing queue claims reject forged owners and are absent outside the exact private setter', async t => {
  let calls = 0
  const supplied = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
    },
  )
  assert.throws(() => api.isAuthorityResourceHealingRecoveryRequest({}, supplied, supplied, 'fatigue'))
  assert.equal(calls, 0)
  const f = await fixture(t)
  const tx = f.prepare((draft: any) => {
    assert.equal(api.isAuthorityResourceHealingRecoveryRequest(f.resources, f.npc, draft, 'fatigue'), false)
    assert.equal(api.isAuthorityResourceHealingRecoveryRequest(f.resources, f.player, draft, 'hp'), false)
  })
  tx.commit()
  tx.rollback()
})
test('late participant failure restores resources, life and notification sequence without publishing', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot())
  const tx = f.prepare((draft: any) => {
    f.resources.healHp(NPC_PATH, 20, draft)
    draft.enlist({
      apply() {
        throw new Error('late owned fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late owned fault/)
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  assert.equal(f.npc.combatLife, 'conscious')
  assert.equal(f.published.length, 0)
})
test('source checkpoint same-service rewind and fresh-service restore retain one canonical damage table', async t => {
  const f = await fixture(t),
    before = f.resources.snapshot(),
    tx = f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 20, draft))
  tx.commit()
  tx.flushEffects()
  const healed = f.resources.snapshot()
  const rewind = f.resources.prepareRestore(before, 0)
  rewind.preflightApply()
  rewind.apply()
  rewind.publish()
  rewind.discard()
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  const fresh = await fixture(t),
    restore = fresh.resources.prepareRestore(healed, 0)
  restore.preflightApply()
  restore.apply()
  restore.publish()
  restore.discard()
  assert.equal(fresh.resources.readCurrent(NPC_PATH).hitPoints, 58)
  assert.equal(fresh.npc.base.health.damage, 3)
})
test('owned mutable damage and fatigue deadlines share this service and cannot target the retail write path', async t => {
  const f = await fixture(t, true),
    plan = f.resources.beginOwnedTransition(),
    row = f.resources.ownedActor(plan, '0')
  row.healthDamage = 10
  row.fatigueDamage = 2
  row.fatigueRecoveryAtMs = 80000
  const prepared = f.resources.prepareOwnedTransition(plan)
  prepared.preflightApply()
  prepared.apply()
  prepared.publish()
  prepared.discard()
  assert.deepEqual([f.resources.readCurrent('0').hitPoints, f.resources.readCurrent('0').fatiguePoints], [20, 28])
  const tx = f.prepare((draft: any) => f.resources.healFatigue('0', -3, draft))
  tx.commit()
  tx.flushEffects()
  assert.equal(f.resources.snapshot().actors[0].fatigueDamage, 5)
  assert.equal(f.resources.snapshot().actors[0].fatigueRecoveryAtMs, 80000)
  const retail = await fixture(t)
  assert.throws(
    () => retail.resources.ownedActor(retail.resources.beginOwnedTransition(), NPC_PATH),
    /cannot write retail/,
  )
})
test('equal-state rollback and newer transitions invalidate owned candidates and prepared fact readers', async t => {
  const f = await fixture(t),
    stale = f.resources.beginOwnedTransition(),
    first = f.resources.prepareOwnedTransition(f.resources.beginOwnedTransition())
  first.preflightApply()
  first.apply()
  first.preflightRollback()
  first.rollback()
  first.discard()
  assert.throws(() => f.resources.prepareOwnedTransition(stale), /stale/)
  assert.throws(() => api.readAuthorityResourceActor(f.resources, f.npc, undefined, first), /expired/)
})
test('genuine actor reader rejects clone/fake owners, foreign actors, pooled reuse and canonical prototype swaps', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.throws(() => api.readAuthorityResourceActor(Object.create(api.Resources.prototype), f.npc), /genuine/)
  assert.throws(() => api.readAuthorityResourceActor(f.resources, other.npc), /allocation/)
  const prototype = f.manager.prototypes.get('17190')
  f.manager.prototypes.set('17190', f.manager.prototypes.get('16086'))
  assert.throws(() => api.readAuthorityResourceActor(f.resources, f.npc), /prototype|source/)
  f.manager.prototypes.set('17190', prototype)
  f.manager.removeEntity(f.npc)
  assert.throws(() => api.readAuthorityResourceActor(f.resources, f.npc), /allocation|superseded/)
})
test('immutable source baseline drift and forged catalog objects never grant a source resource profile', async t => {
  const f = await fixture(t)
  f.npc.critter.stats.strength++
  assert.throws(() => f.resources.readCurrent(NPC_PATH), /source input|superseded/)
  f.npc.critter.stats.strength--
  assert.throws(
    () =>
      new api.Resources({
        map: f.map,
        player: f.player,
        progression: f.progression,
        ownedRules: null,
        retail: { catalog: structuredClone(f.source), actorIds: ['0'], realtime: true },
        assertDraft() {},
        publishVitals() {
          throw new Error('not reached')
        },
      }),
    /Uncaptured/,
  )
})
test('disposed owners revoke staged participants and detached readers without leaking life projections', async t => {
  const f = await fixture(t),
    tx = f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 20, draft))
  f.resources.clear()
  assert.throws(() => tx.commit(), /ended|expired/)
  assert.throws(() => api.readAuthorityResourceActor(f.resources, f.npc), /genuine/)
  assert.equal(Object.hasOwn(f.npc, 'combatLife'), false)
})

test('unsupported canonical progression uses only the reviewed source PC baseline', async t => {
  const f = await fixture(t, false, true)
  assert.equal(f.progression.combatStats(), null)
  assert.deepEqual([f.resources.readCurrent('0').hitPoints, f.resources.readCurrent('0').fatiguePoints], [30, 30])
  const tx = f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 20, draft))
  tx.commit()
  tx.flushEffects()
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
})
test('snapshot admission rejects proxy and accessor arrays before invoking caller traps', async t => {
  const f = await fixture(t),
    snapshot = f.resources.snapshot()
  let touched = 0
  const accessor = { ...snapshot, actors: [...snapshot.actors] }
  Object.defineProperty(accessor.actors, '0', {
    get() {
      touched++
      throw new Error('accessor executed')
    },
    configurable: true,
  })
  assert.throws(() => f.resources.prepareRestore(accessor, 0), /snapshot/)
  const iterator = { ...snapshot, actors: [...snapshot.actors] }
  Object.defineProperty(iterator.actors, Symbol.iterator, {
    value() {
      touched++
      throw new Error('iterator executed')
    },
  })
  assert.throws(() => f.resources.prepareRestore(iterator, 0), /snapshot/)
  const proxy = new Proxy(snapshot, {
    getPrototypeOf() {
      touched++
      throw new Error('proxy executed')
    },
  })
  assert.throws(() => f.resources.prepareRestore(proxy, 0), /snapshot/)
  assert.equal(touched, 0)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
})

test('owned Manager structs use bounded immutable scalar witnesses without walking linked parents', async t => {
  const f = await fixture(t, true),
    health = f.player.base.health
  // _parent is the proxy's raw component target. It closes the real cycle
  // through its Health field without being identical to the public Base proxy.
  assert.equal(Reflect.get(Reflect.get(health, '_parent'), 'health') === health, true)
  assert.equal(f.resources.readCurrent('0').hitPoints, 30)
  health.damage++
  assert.throws(() => f.resources.readCurrent('0'), /immutable seed changed/)
  health.damage--
  assert.equal(f.resources.readCurrent('0').hitPoints, 30)
})

test('superseded resource participants cannot publish backdated vitals notifications', async t => {
  const f = await fixture(t, true),
    firstPlan = f.resources.beginOwnedTransition()
  f.resources.ownedActor(firstPlan, '0').healthDamage = 2
  const first = f.resources.prepareOwnedTransition(firstPlan)
  first.apply()
  const secondPlan = f.resources.beginOwnedTransition()
  f.resources.ownedActor(secondPlan, '0').healthDamage = 3
  const second = f.resources.prepareOwnedTransition(secondPlan)
  second.apply()
  assert.throws(() => first.publish(), /superseded/)
  assert.equal(f.published.length, 0)
  assert.equal(f.resources.readCurrent('0').hitPoints, 27)
  second.rollback()
  second.discard()
  assert.throws(() => first.publish(), /superseded/)
  assert.equal(f.published.length, 0)
})

test('source restore admits only baseline or complete healing while partial Resting writes remain unsupported', async t => {
  const f = await fixture(t),
    before = f.resources.snapshot()
  for (const damage of [1, 2, 4, -1]) {
    const forged = structuredClone(before)
    forged.actors.find((row: any) => row.id === NPC_PATH).healthDamage = damage
    assert.throws(() => f.resources.prepareRestore(forged, 0), { code: 'RESOURCE_UNAVAILABLE' })
  }
  assert.deepEqual(f.resources.snapshot(), before)
  assert.equal(f.published.length, 0)
  const healed = structuredClone(before)
  healed.actors.find((row: any) => row.id === NPC_PATH).healthDamage = 0
  const candidate = f.resources.prepareRestore(healed, 0)
  candidate.apply()
  candidate.publish()
  candidate.discard()
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
})

test('original spell actor reads canonical staged damage and exact current native flag/location words', async t => {
  const f = await fixture(t),
    before = api.readOriginalSpellActorState(f.resources, f.npc)
  assert.deepEqual(
    [
      before.type,
      before.objectFlags,
      before.hitPointDamage,
      before.spellFlags,
      before.critterFlags,
      before.critterFlags2,
    ],
    [16, 8192, 3, 0, 0, 0],
  )
  assert.deepEqual(before.location, { low: 5, high: 4 })
  const tx = f.prepare((draft: any) => {
    f.resources.healHp(NPC_PATH, 20, draft)
    assert.equal(api.readOriginalSpellActorState(f.resources, f.npc, draft).hitPointDamage, 0)
    assert.equal(api.readOriginalSpellActorState(f.resources, f.npc, draft).objectFlags, 8192)
    draft.invoke({ scriptId: 'owned:resource-off', attacheeId: NPC_PATH, playerId: '0' })
    assert.equal(
      api.readOriginalSpellActorState(f.resources, f.npc, draft).objectFlags,
      8194,
      'spell facts see earlier staged Off writes in the same draft',
    )
    assert.equal(f.npc.base.health.damage, 3)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(api.readOriginalSpellActorState(f.resources, f.npc).hitPointDamage, 0)
  f.npc.base.flags.add('Off')
  assert.equal(api.readOriginalSpellActorState(f.resources, f.npc).objectFlags, 8194)
  f.npc.scriptOff = false
  assert.equal(api.readOriginalSpellActorState(f.resources, f.npc).objectFlags, 8192)
  f.npc.scriptOff = true
  assert.equal(api.readOriginalSpellActorState(f.resources, f.npc).objectFlags, 8194)
})
test('native spell actor reads cannot grant an owned encounter the neutral source context or invent unknown flags', async t => {
  const f = await fixture(t, true)
  assert.throws(() => api.readOriginalSpellActorState(f.resources, f.player), /source resource profile/)
  const source = await fixture(t)
  source.npc.base.flags.add('UnknownNativeBit')
  assert.throws(() => api.readOriginalSpellActorState(source.resources, source.npc), /unknown.*native flag/)
  source.npc.base.flags.remove('UnknownNativeBit')
  source.npc.critter.flags.add('IsConcealed')
  assert.throws(() => api.readOriginalSpellActorState(source.resources, source.npc), /source input|superseded/)
})

// Atomic planning image: real Resource/Manager/Progression candidates, no fake
// Source validators or caller-provided life supplier.
test('planning life image has detached ordered available and unavailable rows across genuine phases', async t => {
  const f = await fixture(t),
    extra = await f.manager.newEntity('unadmitted', { Base: { prototype: 17190 } })
  extra.sourcePath = 'Owned/unadmitted.json'
  extra.map = f.map
  let captured: any, draft: any
  const tx = f.prepare((value: any) => {
    draft = value
    captured = api.captureAuthorityResourcePlanningLife(f.resources, draft, Object.freeze([extra, f.npc, f.player]))
    assert.equal(api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'unsealed')
    assert.equal(
      Object.isFrozen(captured) && Object.isFrozen(captured.rows) && captured.rows.every(Object.isFrozen),
      true,
    )
    assert.deepEqual(
      captured.rows.map((row: any) =>
        row.status === 'unavailable'
          ? [row.index, row.status]
          : [row.index, row.status, row.id, row.hitPoints, row.fatiguePoints, row.life],
      ),
      [
        [0, 'unavailable'],
        [1, 'available', NPC_PATH, 55, 50, 'conscious'],
        [2, 'available', '0', 30, 30, 'conscious'],
      ],
    )
    assert.equal(
      captured.rows.some((row: any) => Object.values(row).includes(f.npc) || Object.values(row).includes(f.player)),
      false,
    )
  })
  assert.throws(() => f.engine.assertDraft(draft), /draft|expired/i)
  assert.equal(api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'prepared')
  assert.equal(api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'prepared')
  tx.commit()
  assert.equal(api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'applied')
  tx.flushEffects()
  assert.equal(api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'published')
  assert.throws(
    () => api.assertAuthorityResourcePlanningLife({ ...captured.proof }, f.resources, draft),
    /unminted|foreign/,
  )
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
  assert.throws(() => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft), /unminted|foreign/)
})

test('planning life phase follows actual staged healing and late common rollback with real retry', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot()),
    revision = api.readAuthorityResourceRevision(f.resources)
  let captured: any,
    draft: any,
    observed = ''
  const tx = f.prepare((value: any) => {
    draft = value
    f.resources.healHp(NPC_PATH, 20, draft)
    captured = api.captureAuthorityResourcePlanningLife(f.resources, draft, [f.npc])
    assert.equal(captured.rows[0].hitPoints, 58)
    draft.enlist({
      apply() {
        throw new Error('owned planning late fault')
      },
      rollback() {
        observed = api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase
      },
    })
  })
  assert.throws(() => tx.commit(), /owned planning late fault/)
  assert.equal(observed, 'applied', 'later participant undo still observes the installed Resources prefix')
  assert.equal(api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'undone')
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  assert.equal(f.published.length, 0)
  assert.notEqual(
    api.readAuthorityResourceRevision(f.resources),
    revision,
    'real Resource mutation revision is monotonic through undo',
  )
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
  let retryProof: any, retryDraft: any
  const retry = f.prepare((value: any) => {
    retryDraft = value
    f.resources.healHp(NPC_PATH, 20, value)
    retryProof = api.captureAuthorityResourcePlanningLife(f.resources, value, [f.npc]).proof
  })
  retry.commit()
  retry.flushEffects()
  assert.equal(api.assertAuthorityResourcePlanningLife(retryProof, f.resources, retryDraft).phase, 'published')
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
  assert.equal(f.published.length, 1)
  api.discardAuthorityResourcePlanningLife(retryProof, f.resources)
})

test('planning candidate drift caught inside the genuine draft guard poisons the transaction', async t => {
  const f = await fixture(t),
    before = JSON.stringify(f.resources.snapshot())
  let captured: any, draft: any
  assert.throws(
    () =>
      f.prepare((value: any) => {
        draft = value
        captured = api.captureAuthorityResourcePlanningLife(f.resources, draft, [f.npc])
        f.resources.healHp(NPC_PATH, 20, draft)
        assert.throws(
          () => draft.guard(() => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft)),
          /prefix|candidate/,
        )
      }),
    /prefix|candidate/,
  )
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  assert.equal(f.published.length, 0)
  // The proof captured an earlier mutable candidate prefix and remains stale.
  assert.throws(() => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft), /prefix|candidate/)
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
})

test('raw planning assertions do not invoke Source callbacks and close drift from the final later-actor callback', async t => {
  const f = await fixture(t)
  let captured: any, draft: any
  const tx = f.prepare((value: any) => {
    draft = value
    captured = api.captureAuthorityResourcePlanningLife(f.resources, value, [f.npc])
  })
  const get = f.manager.prototypes.get,
    getDescriptor = Object.getOwnPropertyDescriptor(f.manager.prototypes, 'get'),
    health = f.player.base.health,
    pointsDescriptor = Object.getOwnPropertyDescriptor(health, 'points'),
    restorePoints = () => {
      if (pointsDescriptor) Object.defineProperty(health, 'points', pointsDescriptor)
      else Reflect.deleteProperty(health, 'points')
    }
  let calls = 0,
    last = '',
    mutateAt = -1
  f.manager.prototypes.get = function (this: Map<string, unknown>, key: string) {
    calls++
    last = key
    if (calls === mutateAt) f.player.base.health.points++
    return get.call(this, key)
  }
  try {
    api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft)
    assert.equal(calls, 0, 'raw check never dispatches Map.get override')
    api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft)
    assert.equal(calls > 1, true)
    assert.equal(last, '17190')
    mutateAt = calls
    calls = 0
    assert.throws(
      () => api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft),
      /Raw planning DATA|raw DATA|seed|source input|superseded/,
    )
    assert.equal(calls, mutateAt, 'the final later NPC lookup drifted the earlier unrequested PC seed')
    restorePoints()
    mutateAt = -1
    calls = 0
    api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft)
    assert.equal(calls, 0)
  } finally {
    restorePoints()
    if (getDescriptor) Object.defineProperty(f.manager.prototypes, 'get', getDescriptor)
    else Reflect.deleteProperty(f.manager.prototypes, 'get')
  }
  tx.rollback()
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
})

test('planning seed recipes accept legitimate equal flag Sets and reject accessors, structural and canonical seed drift', async t => {
  const f = await fixture(t)
  let captured: any,
    draft: any,
    touched = 0
  const flags = f.npc.critter.flags,
    priorSet = flags._set,
    replacement = new Set()
  const tx = f.prepare((value: any) => {
    draft = value
    captured = api.captureAuthorityResourcePlanningLife(f.resources, value, [f.npc])
    // The actual own-DATA writer is also Social.prepareFlagWrites' delegate.
    // Its ordinary common apply replaces the backing Set after image capture.
    value.enlist(api.prepareResourcePlanningOwnWrites([[flags, '_set', replacement]]))
  })
  tx.commit()
  assert.equal(flags._set === priorSet, false)
  assert.equal(flags._set === replacement, true)
  api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft)
  const jsonDescriptor = Object.getOwnPropertyDescriptor(Array.prototype, 'toJSON')
  let jsonCalls = 0
  Object.defineProperty(Array.prototype, 'toJSON', {
    configurable: true,
    value() {
      jsonCalls++
      throw new Error('raw assertion invoked inherited toJSON')
    },
  })
  try {
    api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft)
    assert.equal(jsonCalls, 0)
  } finally {
    if (jsonDescriptor) Object.defineProperty(Array.prototype, 'toJSON', jsonDescriptor)
    else Reflect.deleteProperty(Array.prototype, 'toJSON')
  }
  // Restore the inherited hook before genuine callbackful/full transaction code.
  flags._set.add('IsConcealed')
  assert.throws(
    () => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft),
    /raw native flag|semantic flag/i,
  )
  flags._set.clear()
  api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft)
  const state = Object.getOwnPropertyDescriptor(f.progression, 'state')!
  Object.defineProperty(f.progression, 'state', {
    get() {
      touched++
      throw new Error('getter must not run')
    },
    configurable: true,
  })
  assert.throws(() => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft), /accessor/)
  assert.equal(touched, 0)
  Object.defineProperty(f.progression, 'state', state)
  const candidates = Object.getOwnPropertyDescriptor(f.progression, 'originalQuestCandidates')!
  Object.defineProperty(f.progression, 'originalQuestCandidates', { ...candidates, value: new WeakMap() })
  assert.throws(() => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft), /prefix|candidate/)
  Object.defineProperty(f.progression, 'originalQuestCandidates', candidates)
  const token = f.player.components[0]
  f.player.components[0] = f.npc.components[1]
  assert.throws(() => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft), /DATA edge/)
  f.player.components[0] = token
  const oldLife = Object.getOwnPropertyDescriptor(f.player, 'combatLife')!
  Object.defineProperty(f.player, 'combatLife', { ...oldLife, value: 'dead' })
  assert.throws(() => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft), /life projection/)
  Object.defineProperty(f.player, 'combatLife', oldLife)
  api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft)
  tx.rollback()
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
})

test('all-unavailable image still requires genuine owner, draft, registry and allocation lifetime', async t => {
  const f = await fixture(t),
    foreign = await fixture(t),
    extra = await f.manager.newEntity('unadmitted', { Base: { prototype: 17190 } })
  extra.sourcePath = 'Owned/unadmitted.json'
  extra.map = f.map
  let captured: any, draft: any
  const tx = f.prepare((value: any) => {
    draft = value
    captured = api.captureAuthorityResourcePlanningLife(f.resources, value, [extra])
  })
  assert.deepEqual(captured.rows, [{ index: 0, status: 'unavailable' }])
  assert.throws(
    () => api.assertAuthorityResourcePlanningLife(captured.proof, foreign.resources, draft),
    /unminted|foreign/,
  )
  assert.throws(
    () => foreign.prepare((value: any) => api.captureAuthorityResourcePlanningLife(f.resources, value, [f.player])),
    /draft|transaction/i,
  )
  assert.throws(() => api.captureAuthorityResourcePlanningLife(f.resources, draft, [extra]), /draft|expired/i)
  const oldMap = f.manager.entities
  f.manager.entities = new Map(oldMap)
  assert.throws(
    () => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft),
    /DATA edge|Map|registry/,
  )
  f.manager.entities = oldMap
  f.manager.removeEntity(extra)
  const replacement = await f.manager.newEntity('unadmitted', { Base: { prototype: 17190 } })
  replacement.sourcePath = 'Owned/unadmitted.json'
  replacement.map = f.map
  assert.equal(replacement === extra, true, 'real Manager pool reuses the visible Entity object')
  assert.throws(
    () => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft),
    /allocation|lifetime|DATA edge|expired/,
  )
  tx.rollback()
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
})

test('never-sealed planning proofs observe genuine abandonment and owned source seeds remain fenced', async t => {
  const f = await fixture(t, true),
    before = JSON.stringify(f.resources.snapshot())
  let proof: any, draft: any
  assert.throws(
    () =>
      f.prepare((value: any) => {
        draft = value
        proof = api.captureAuthorityResourcePlanningLife(f.resources, value, []).proof
        throw new Error('abort before finalize')
      }),
    /abort before finalize/,
  )
  assert.equal(api.assertAuthorityResourcePlanningLife(proof, f.resources, draft).phase, 'discarded')
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  f.npc.critter.combatSupported = false
  assert.throws(() => api.assertAuthorityResourcePlanningLife(proof, f.resources, draft), /DATA edge/)
  f.npc.critter.combatSupported = true
  api.discardAuthorityResourcePlanningLife(proof, f.resources)
  let liveProof: any, liveDraft: any
  const tx = f.prepare((value: any) => {
    liveDraft = value
    liveProof = api.captureAuthorityResourcePlanningLife(f.resources, value, [f.player]).proof
  })
  f.resources.clear()
  assert.throws(() => api.assertAuthorityResourcePlanningLife(liveProof, f.resources, liveDraft), /ended|disposed/)
  assert.throws(() => tx.commit(), /ended|disposed|expired/)
  api.discardAuthorityResourcePlanningLife(liveProof, f.resources)
})

test('retained terminal planning proof and detached rows do not retain a disposed Resource world', async t => {
  const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
  if (!gc) {
    t.skip('requires --expose-gc')
    return
  }
  const retained = await (async () => {
    const hooks: (() => void)[] = [],
      f = await fixture({
        after(fn: () => void) {
          hooks.push(fn)
        },
      } as unknown as import('node:test').TestContext)
    let capture: any, draft: any
    const tx = f.prepare((value: any) => {
      draft = value
      capture = api.captureAuthorityResourcePlanningLife(f.resources, value, [f.npc])
    })
    tx.commit()
    tx.flushEffects()
    assert.equal(api.assertAuthorityResourcePlanningLife(capture.proof, f.resources, draft).phase, 'published')
    const weak = {
      resources: new WeakRef(f.resources),
      manager: new WeakRef(f.manager),
      player: new WeakRef(f.player),
      npc: new WeakRef(f.npc),
      draft: new WeakRef(draft),
    }
    for (let i = hooks.length - 1; i >= 0; i--) hooks[i]!()
    hooks.length = 0
    return { weak, proof: capture.proof, rows: capture.rows }
  })()
  for (let i = 0; i < 8; i++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    gc()
  }
  assert.equal(
    Object.values(retained.weak).every(value => value.deref() === undefined),
    true,
    'retained terminal proof has only weak world references',
  )
  assert.deepEqual(
    retained.rows.map((row: any) => [row.index, row.hitPoints, row.life]),
    [[0, 55, 'conscious']],
  )
  assert.equal(retained.proof.profile, 'authority-resource-planning-life-v1')
})

test('owned planning refuses object-valued seed cells even when the legacy owned JSON baseline is consistent', async t => {
  const f = await fixture(t, true)
  f.resources.clear()
  const health = f.player.base.health,
    prior = health.points
  health.points = { value: 0 }
  const resources = new api.Resources({
    map: f.map,
    player: f.player,
    progression: f.progression,
    ownedRules: f.rules,
    assertDraft: (draft: any) => f.engine.assertDraft(draft),
    publishVitals: (changes: any[]) => {
      f.published.push(...changes)
    },
  })
  try {
    assert.equal(resources.readCurrent('0').hitPoints, 30, 'the legacy owned maximum uses declared character stats')
    assert.throws(
      () => f.prepare((draft: any) => api.captureAuthorityResourcePlanningLife(resources, draft, [f.npc])),
      /signed32 resource seed/,
    )
    assert.equal(f.published.length, 0)
  } finally {
    resources.clear()
    health.points = prior
  }
  const source = await fixture(t),
    stats = source.npc.critter.stats,
    strength = stats.strength,
    strengthDescriptor = Object.getOwnPropertyDescriptor(stats, 'strength')
  let toJsonCalls = 0
  Object.defineProperty(stats, 'strength', {
    value: {
      toJSON() {
        toJsonCalls++
        return strength
      },
    },
    writable: true,
    configurable: true,
    enumerable: true,
  })
  try {
    assert.equal(
      source.resources.readCurrent(NPC_PATH).hitPoints,
      55,
      'legacy Source JSON equality can observe a numeric toJSON result',
    )
    assert.equal(toJsonCalls > 0, true)
    assert.throws(
      () =>
        source.prepare((draft: any) =>
          api.captureAuthorityResourcePlanningLife(source.resources, draft, [source.player]),
        ),
      /signed32 Source stat/,
    )
  } finally {
    if (strengthDescriptor) Object.defineProperty(stats, 'strength', strengthDescriptor)
    else Reflect.deleteProperty(stats, 'strength')
  }
})

test('Source PC64 target state uses actual staged Off and canonical resources rather than prototype words', async t => {
  const f = await fixture(t),
    before = f.resources.snapshot(),
    source = [f.player.base.health.damage, f.player.base.location.x, f.player.base.location.y]
  const initial = api.readOriginalSpellActorState(f.resources, f.player)
  assert.deepEqual(
    [initial.type, initial.objectFlags, initial.spellFlags, initial.critterFlags, initial.critterFlags2, initial.dead],
    [15, 8192, 0, 0, 0, false],
  )
  assert.deepEqual(initial.location, { low: 5, high: 3 })
  const pending = f.prepare((draft: any) => {
    draft.invoke({ scriptId: 'owned:resource-off', attacheeId: '0', playerId: '0' })
    const current = api.readOriginalSpellActorState(f.resources, f.player, draft)
    assert.equal(current.objectFlags, 8194, 'target sees the real earlier same-draft Off write')
    assert.deepEqual(current.location, initial.location)
    assert.equal(current.hitPointDamage, 0)
    assert.equal(f.player.scriptOff, undefined, 'no physical Off projection is needed while preparing')
  })
  pending.rollback()
  assert.deepEqual(f.resources.snapshot(), before)
  assert.deepEqual([f.player.base.health.damage, f.player.base.location.x, f.player.base.location.y], source)
  assert.equal(api.readOriginalSpellActorState(f.resources, f.player).objectFlags, initial.objectFlags)
})

test('Source PC64 target cannot substitute owned resources or a changed neutral word context', async t => {
  const owned = await fixture(t, true)
  assert.throws(() => api.readOriginalSpellActorState(owned.resources, owned.player), /source resource profile/)
  const f = await fixture(t),
    before = f.resources.snapshot()
  f.player.critter.flags.add('IsConcealed')
  try {
    assert.throws(() => api.readOriginalSpellActorState(f.resources, f.player), /source|input|context|superseded|flag/i)
  } finally {
    f.player.critter.flags.remove('IsConcealed')
  }
  assert.deepEqual(f.resources.snapshot(), before)
})

test('unbound genuine no-effect Source NPC life uses original HP formula without granting resources', async t => {
  const f = await fixture(t, false, false, 4)
  let captured: any, draft: any
  const before = JSON.stringify(f.resources.snapshot())
  const tx = f.prepare((d: any) => {
    draft = d
    captured = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
  })
  assert.deepEqual(captured.rows, [
    {
      index: 0,
      status: 'source-readonly',
      profile: 'original-source-npc-no-effects-hp-v1',
      sourcePath: SIMPLE_PATH,
      hitPoints: 37,
      maxHitPoints: 41,
      life: 'alive',
    },
  ])
  assert.equal(f.resources.has(SIMPLE_PATH), false)
  assert.equal(Object.hasOwn(f.simple, 'combatLife'), false)
  assert.throws(() => api.readAuthorityResourceActor(f.resources, f.simple), {
    code: 'RESOURCE_UNAVAILABLE',
    message: 'Authority resources: entity is not this resource owner allocation',
  })
  assert.equal(api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'prepared')
  tx.commit()
  assert.equal(api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'applied')
  tx.flushEffects()
  assert.equal(api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'published')
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
  assert.throws(() => f.prepare((d: any) => f.resources.healHp(SIMPLE_PATH, 100, d)), /no admitted canonical/)
})

test('read-only Source NPC life preserves zero and negative current HP death semantics', async t => {
  for (const damage of [40, 41, 42]) {
    const f = await fixture(t, false, false, damage)
    let captured: any, draft: any
    const tx = f.prepare((d: any) => {
      draft = d
      captured = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
    })
    assert.deepEqual([captured.rows[0].hitPoints, captured.rows[0].life], [41 - damage, damage < 41 ? 'alive' : 'dead'])
    tx.rollback()
    assert.equal(api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'discarded')
    api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
  }
})

test('read-only Source NPC HP stat and projection reservations reject late changes before apply', async t => {
  const f = await fixture(t, false, false, 4)
  for (const kind of ['hp', 'stat', 'projection'] as const) {
    const target = kind === 'hp' ? f.simple.base.health : kind === 'stat' ? f.simple.critter.stats : f.simple,
      key = kind === 'hp' ? 'damage' : kind === 'stat' ? 'strength' : 'combatLife',
      descriptor = Object.getOwnPropertyDescriptor(target, key)
    let captured: any, draft: any
    const before = JSON.stringify(f.resources.snapshot()),
      tx = f.prepare((d: any) => {
        draft = d
        captured = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
      })
    if (kind === 'hp') f.simple.base.health.damage++
    if (kind === 'stat') f.simple.critter.stats.strength++
    if (kind === 'projection') Object.defineProperty(f.simple, 'combatLife', { value: 'dead', configurable: true })
    try {
      assert.throws(
        () => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft),
        /Raw planning DATA|raw .*changed/,
      )
    } finally {
      if (descriptor) Object.defineProperty(target, key, descriptor)
      else delete target[key]
    }
    tx.rollback()
    assert.equal(api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'discarded')
    assert.equal(JSON.stringify(f.resources.snapshot()), before)
    api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
    let fresh: any
    const retry = f.prepare((d: any) => {
      fresh = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
    })
    assert.equal(fresh.rows[0].hitPoints, 37)
    retry.rollback()
    api.discardAuthorityResourcePlanningLife(fresh.proof, f.resources)
  }
})

test('Source NPC life policies reject forged tokens and foreign Managers before actor suppliers', async t => {
  const f = await fixture(t, false, false, 4)
  let calls = 0
  const actor = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('prototype supplier')
      },
    },
  )
  for (const token of [
    {},
    Object.create(null),
    new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('token supplier')
        },
      },
    ),
  ])
    assert.throws(
      () => api.sourceNpcLife.captureOriginalSourceNpcLife(token, f.manager, actor, {}),
      /foreign or disposed policy/,
    )
  const token = api.sourceNpcLife.captureOriginalSourceNpcLifePolicy(f.map, f.source)
  assert.throws(
    () => api.sourceNpcLife.captureOriginalSourceNpcLife(token, {}, actor, {}),
    /foreign or expired Manager/,
  )
  assert.throws(() => api.sourceNpcLife.captureOriginalSourceNpcLife(token, f.manager, actor, {}), /genuine allocation/)
  api.sourceNpcLife.disposeOriginalSourceNpcLifePolicy(token)
  assert.throws(
    () => api.sourceNpcLife.captureOriginalSourceNpcLife(token, f.manager, actor, {}),
    /foreign or disposed policy/,
  )
  assert.equal(calls, 0)
})

test('unbound Source NPC effects supply read-only HP beside no-effect and canonical life', async t => {
  const f = await fixture(t, false, false, 4, true)
  let capture: any, draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    capture = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.npc, f.simple, f.player])
  })
  assert.equal(f.resources.has(NPC_PATH), false)
  assert.deepEqual(
    capture.rows.map((r: any) => [r.index, r.status]),
    [
      [0, 'source-readonly'],
      [1, 'source-readonly'],
      [2, 'available'],
    ],
  )
  assert.deepEqual(
    [capture.rows[0].profile, capture.rows[0].hitPoints, capture.rows[0].maxHitPoints],
    ['original-source-npc-effects-hp-v1', 55, 58],
  )
  assert.equal(capture.rows[1].hitPoints, 37)
  assert.equal(Object.hasOwn(f.npc, 'combatLife'), false)
  tx.rollback()
  api.discardAuthorityResourcePlanningLife(capture.proof, f.resources)
})

test('read-only Source HP keeps repeated effects and every innate cause in separate categories', async t => {
  const f = await fixture(t, false, false, 4, false, {
    ids: [90, 90, 91],
    causes: [2, 9, 0],
    rows: '{90}{st +2, wp +1, level +1, maxhps +3, resistdamage +90}\n{91}{maxhps +50%}\n',
  })
  let capture: any, draft: any
  const before = JSON.stringify(f.resources.snapshot()),
    tx = f.prepare((d: any) => {
      draft = d
      capture = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
    })
  // ST12, WP10, LV3: 8+3+10+4+2*(3+12)=55. Native special
  // percentages precede additions: trunc(55*150/100)+6=88, then damage4.
  assert.deepEqual(
    [capture.rows[0].profile, capture.rows[0].maxHitPoints, capture.rows[0].hitPoints, capture.rows[0].life],
    ['original-source-npc-effects-hp-v1', 88, 84, 'alive'],
  )
  assert.equal(f.resources.has(SIMPLE_PATH), false)
  assert.equal(Object.hasOwn(f.simple, 'combatLife'), false)
  tx.commit()
  tx.flushEffects()
  assert.equal(api.reviewAuthorityResourcePlanningLife(capture.proof, f.resources, draft).phase, 'published')
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  api.discardAuthorityResourcePlanningLife(capture.proof, f.resources)
})

test('read-only Source effect HP retains signed zero and negative death verdicts', async t => {
  for (const damage of [87, 88, 89]) {
    const f = await fixture(t, false, false, damage, false, {
      ids: [90, 90, 91],
      causes: [2, 9, 0],
      rows: '{90}{st +2, wp +1, level +1, maxhps +3}\n{91}{maxhps +50%}\n',
    })
    let capture: any
    const tx = f.prepare((d: any) => {
      capture = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
    })
    assert.deepEqual([capture.rows[0].hitPoints, capture.rows[0].life], [88 - damage, damage < 88 ? 'alive' : 'dead'])
    tx.rollback()
    api.discardAuthorityResourcePlanningLife(capture.proof, f.resources)
  }
})

test('unsupported Source effect rows stay unavailable without hiding other actors', async t => {
  const cases: SimpleLifeEffects[] = [
    { ids: [90], causes: [0], rows: '{90}{unknown +1}\n' },
    { ids: [90], causes: [0], rows: '{90}{st /0}\n' },
    { ids: [90], causes: [0], rows: '{90}{maxhps /0}\n' },
    { ids: [90], causes: [0], rows: '{90}{poisonlevel +1}\n' },
    { ids: [90], causes: [], rows: '{90}{st +2}\n' },
    { ids: [90], causes: [0], slots: [3], rows: '{90}{st +2}\n' },
  ]
  for (const input of cases) {
    const f = await fixture(t, false, false, 4, false, input)
    let capture: any
    const tx = f.prepare((d: any) => {
      capture = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple, f.player])
    })
    assert.deepEqual(
      capture.rows.map((row: any) => row.status),
      ['unavailable', 'available'],
    )
    assert.equal(f.resources.has(SIMPLE_PATH), false)
    tx.rollback()
    api.discardAuthorityResourcePlanningLife(capture.proof, f.resources)
  }
})

test('read-only Source life refuses another genuine allocation with matching path and health', async t => {
  const f = await fixture(t, false, false, 4),
    copy = await f.manager.newEntity('copy', { Base: { prototype: 28344 } })
  copy.sourcePath = SIMPLE_PATH
  copy.map = f.map
  assert.throws(
    () => f.prepare((draft: any) => api.captureAuthorityResourcePlanningLife(f.resources, draft, [copy])),
    /not the initial genuine instance/,
  )
  assert.equal(Object.hasOwn(copy, 'combatLife'), false)
  assert.equal(f.resources.has(SIMPLE_PATH), false)
})

test('read-only Source NPC life distinguishes empty effect definitions from active modifiers', async t => {
  const f = await fixture(t, false, false, 4, false, true)
  let captured: any, draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    captured = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
  })
  assert.deepEqual(
    [captured.rows[0].status, captured.rows[0].hitPoints, captured.rows[0].maxHitPoints],
    ['source-readonly', 37, 41],
  )
  assert.equal(f.resources.has(SIMPLE_PATH), false)
  tx.rollback()
  assert.equal(api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'discarded')
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
})

test('read-only Source lifetime survives registry replacement while each body reserves current membership', async t => {
  const f = await fixture(t, false, false, 4),
    initial = f.manager.entities
  f.manager.entities = new Map(initial)
  assert.equal(f.manager.entities === initial, false)
  let captured: any, draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    captured = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
  })
  assert.equal(captured.rows[0].hitPoints, 37)
  const current = f.manager.entities
  f.manager.entities = new Map(current)
  try {
    assert.throws(
      () => api.assertAuthorityResourcePlanningLife(captured.proof, f.resources, draft),
      /Raw planning DATA|registry|prefix/,
    )
  } finally {
    f.manager.entities = current
  }
  tx.rollback()
  assert.equal(api.reviewAuthorityResourcePlanningLife(captured.proof, f.resources, draft).phase, 'discarded')
  api.discardAuthorityResourcePlanningLife(captured.proof, f.resources)
})

test('read-only Source life rejects a recycled initial object even with equal id path and health', async t => {
  const f = await fixture(t, false, false, 4),
    initial = f.simple
  f.manager.removeEntity(initial)
  const replacement = await f.manager.newEntity('simple', { Base: { prototype: 28344 } })
  replacement.sourcePath = SIMPLE_PATH
  replacement.map = f.map
  assert.equal(replacement === initial, true, 'exercise actual pooled-object reuse')
  assert.throws(
    () => f.prepare((draft: any) => api.captureAuthorityResourcePlanningLife(f.resources, draft, [replacement])),
    /Spatial allocation stamp is foreign, retired or replaced/,
  )
  assert.equal(Object.hasOwn(replacement, 'combatLife'), false)
})

test('readonly Source fatigue and Perception share the actual planning reservation without a Resource binding', async t => {
  const f = await fixture(t, false, false, 4)
  let capture: any, draft: any, terms: any
  const before = JSON.stringify(f.resources.snapshot())
  const tx = f.prepare((d: any) => {
    draft = d
    capture = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
    terms = api.readAuthorityResourcePlanningSourcePerception(f.resources, capture.proof, d, f.simple)
  })
  assert.deepEqual(terms, {
    profile: 'original-source-npc-perception-v1',
    sourcePath: SIMPLE_PATH,
    maxFatigue: 30,
    fatiguePoints: 30,
    perception: 8,
    level: 1,
  })
  assert.equal(f.resources.has(SIMPLE_PATH), false)
  assert.equal(Object.hasOwn(f.simple, 'combatLife'), false)
  tx.commit()
  tx.rollback()
  assert.equal(api.reviewAuthorityResourcePlanningLife(capture.proof, f.resources, draft).phase, 'undone')
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  api.discardAuthorityResourcePlanningLife(capture.proof, f.resources)
})
test('readonly Source fatigue and PE retain ordered effects native bounds and separate special modifiers', async t => {
  const f = await fixture(t, false, false, 4, false, {
    ids: [90, 90, 91],
    causes: [2, 9, 0],
    rows: '{90}{cn +2, wp +1, level +1, pe +8, maxfatigue +3}\n{91}{maxfatigue +50%}\n',
  })
  let c: any, value: any
  const tx = f.prepare((d: any) => {
    c = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
    value = api.readAuthorityResourcePlanningSourcePerception(f.resources, c.proof, d, f.simple)
  })
  // CN12/WP10/LV3 ->44FT; percent precedes additions ->66+6=72. PE24 clamps20.
  assert.deepEqual([value.maxFatigue, value.fatiguePoints, value.perception, value.level], [72, 72, 20, 3])
  tx.rollback()
  api.discardAuthorityResourcePlanningLife(c.proof, f.resources)
})
test('readonly Source perception refuses canonical and wrong selected actors', async t => {
  const f = await fixture(t, false, false, 4)
  let c: any
  assert.throws(
    () =>
      f.prepare((d: any) => {
        c = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.player])
        api.readAuthorityResourcePlanningSourcePerception(f.resources, c.proof, d, f.player)
      }),
    /readonly planning actor/,
  )
  api.discardAuthorityResourcePlanningLife(c.proof, f.resources)
  assert.throws(
    () =>
      f.prepare((d: any) => {
        c = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
        api.readAuthorityResourcePlanningSourcePerception(f.resources, c.proof, d, f.npc)
      }),
    /readonly planning actor/,
  )
  api.discardAuthorityResourcePlanningLife(c.proof, f.resources)
})
test('readonly Source fatigue and Perception consumed DATA reject late changes before commit', async t => {
  for (const field of ['constitution', 'perception', 'damage']) {
    const f = await fixture(t, false, false, 4),
      object = field === 'damage' ? f.simple.critter.fatigue : f.simple.critter.stats,
      before = object[field]
    let c: any, draft: any
    const tx = f.prepare((d: any) => {
      draft = d
      c = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
      api.readAuthorityResourcePlanningSourcePerception(f.resources, c.proof, d, f.simple)
    })
    object[field]++
    try {
      assert.throws(
        () => api.assertAuthorityResourcePlanningLife(c.proof, f.resources, draft),
        /Raw planning DATA|raw .*changed/,
      )
    } finally {
      object[field] = before
    }
    tx.rollback()
    api.discardAuthorityResourcePlanningLife(c.proof, f.resources)
  }
})
test('Source perception planning reader rejects forged Resource or proof before actor and draft suppliers', async t => {
  const f = await fixture(t, false, false, 4)
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  assert.throws(() => api.readAuthorityResourcePlanningSourcePerception({}, supplier, supplier, supplier))
  assert.throws(
    () => api.readAuthorityResourcePlanningSourcePerception(f.resources, {}, supplier, supplier),
    /unminted/,
  )
  assert.equal(calls, 0)
})

test('readonly Source perception never promotes a missing initial PE projection after an equal field appears', async t => {
  const f = await fixture(t, false, false, 4, false, false, undefined, true)
  let c: any
  f.simple.critter.stats.perception = 8
  assert.throws(
    () =>
      f.prepare((d: any) => {
        c = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.simple])
        api.readAuthorityResourcePlanningSourcePerception(f.resources, c.proof, d, f.simple)
      }),
    /initial Source fatigue\/Perception projection unavailable/,
  )
  api.discardAuthorityResourcePlanningLife(c.proof, f.resources)
})

test('collision life permits another actor fatigue write without weakening a full planning proof', async t => {
  const f = await fixture(t, true),
    before = JSON.stringify(f.resources.snapshot())
  let collision: any, full: any, draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    collision = api.captureAuthorityResourceCollisionLife(f.resources, d, f.npc)
    full = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.npc])
    assert.equal(collision.dead, false)
    f.resources.healFatigue('0', -3, d)
    f.resources.healFatigue(NPC_PATH, -100, d)
    assert.equal(api.assertAuthorityResourceCollisionLife(collision.proof, f.resources, d).phase, 'unsealed')
    assert.throws(() => api.assertAuthorityResourcePlanningLife(full.proof, f.resources, d), /candidate prefix changed/)
  })
  assert.equal(api.reviewAuthorityResourceCollisionLife(collision.proof, f.resources, draft).phase, 'prepared')
  tx.commit()
  assert.equal(api.reviewAuthorityResourceCollisionLife(collision.proof, f.resources, draft).phase, 'applied')
  assert.equal(f.resources.readCurrent(NPC_PATH).life, 'unconscious')
  tx.rollback()
  assert.equal(api.reviewAuthorityResourceCollisionLife(collision.proof, f.resources, draft).phase, 'undone')
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
  api.discardAuthorityResourceCollisionLife(collision.proof, f.resources)
  api.discardAuthorityResourcePlanningLife(full.proof, f.resources)
})
test('collision life rejects a later selected actor change and cannot masquerade as a full proof', async t => {
  const f = await fixture(t, true)
  let collision: any, draft: any
  const seed = f.resources.beginOwnedTransition()
  f.resources.ownedActor(seed, NPC_PATH).healthDamage = 3
  const seeded = f.resources.prepareOwnedTransition(seed)
  seeded.preflightApply()
  seeded.apply()
  seeded.publish()
  seeded.discard()
  const tx = f.prepare((d: any) => {
    draft = d
    collision = api.captureAuthorityResourceCollisionLife(f.resources, d, f.npc)
    assert.throws(() => api.assertAuthorityResourcePlanningLife(collision.proof, f.resources, d), /unminted|foreign/)
    f.resources.healHp(NPC_PATH, 1, d)
    assert.throws(
      () => api.assertAuthorityResourceCollisionLife(collision.proof, f.resources, d),
      /candidate prefix changed/,
    )
  })
  assert.throws(
    () => api.assertAuthorityResourceCollisionLife(collision.proof, f.resources, draft),
    /candidate prefix changed/,
  )
  tx.rollback()
  api.discardAuthorityResourceCollisionLife(collision.proof, f.resources)
})
test('collision Source corpse life retains exact Source data while other canonical actors heal', async t => {
  const f = await fixture(t, false, false, 41)
  let collision: any, draft: any
  const prepare = () =>
    f.prepare((d: any) => {
      draft = d
      collision = api.captureAuthorityResourceCollisionLife(f.resources, d, f.simple)
      assert.equal(collision.dead, true)
      f.resources.healHp(NPC_PATH, 20, d)
    })
  const invalidated = prepare()
  assert.equal(f.resources.has(SIMPLE_PATH), false)
  assert.equal(Object.hasOwn(f.simple, 'combatLife'), false)
  const before = f.simple.base.health.damage
  f.simple.base.health.damage = before - 1
  try {
    assert.throws(
      () => api.assertAuthorityResourceCollisionLife(collision.proof, f.resources, draft),
      /Raw planning DATA|raw .*changed/,
    )
  } finally {
    f.simple.base.health.damage = before
  }
  assert.throws(
    () => api.assertAuthorityResourceCollisionLife(collision.proof, f.resources, draft),
    /Raw planning DATA|raw .*changed/,
  )
  invalidated.rollback()
  api.discardAuthorityResourceCollisionLife(collision.proof, f.resources)
  const tx = prepare()
  tx.commit()
  tx.flushEffects()
  assert.equal(api.reviewAuthorityResourceCollisionLife(collision.proof, f.resources, draft).phase, 'published')
  api.discardAuthorityResourceCollisionLife(collision.proof, f.resources)
  api.discardAuthorityResourceCollisionLife(collision.proof, f.resources)
  assert.throws(() => api.assertAuthorityResourceCollisionLife(collision.proof, f.resources, draft), /expired|unminted/)
})
test('collision life keeps zero HP death distinct from unconsciousness and refuses unavailable actors', async t => {
  const f = await fixture(t, true)
  let unconscious: any, dead: any
  const tx = f.prepare((d: any) => {
    f.resources.healFatigue('0', -100, d)
    unconscious = api.captureAuthorityResourceCollisionLife(f.resources, d, f.player)
    assert.equal(unconscious.dead, false)
  })
  tx.rollback()
  api.discardAuthorityResourceCollisionLife(unconscious.proof, f.resources)
  const seed = f.resources.beginOwnedTransition()
  f.resources.ownedActor(seed, '0').healthDamage = 30
  const seeded = f.resources.prepareOwnedTransition(seed)
  seeded.preflightApply()
  seeded.apply()
  seeded.publish()
  seeded.discard()
  const killed = f.prepare((d: any) => {
    dead = api.captureAuthorityResourceCollisionLife(f.resources, d, f.player)
    assert.equal(dead.dead, true)
  })
  killed.rollback()
  api.discardAuthorityResourceCollisionLife(dead.proof, f.resources)
  const before = JSON.stringify(f.resources.snapshot()),
    extra = await f.manager.newEntity('unadmitted-life', { Base: { prototype: 17190 } })
  extra.sourcePath = 'Owned/unadmitted-life.json'
  extra.map = f.map
  assert.throws(
    () => f.prepare((d: any) => api.captureAuthorityResourceCollisionLife(f.resources, d, extra)),
    /no canonical or admitted Source life/,
  )
  assert.equal(JSON.stringify(f.resources.snapshot()), before)
})
test('collision life authenticates Resource owners and proof worlds before foreign suppliers', async t => {
  let calls = 0
  const p = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Resources.prototype), p]) {
    assert.throws(() => api.captureAuthorityResourceCollisionLife(owner, p, p))
    for (const fn of [
      api.assertAuthorityResourceCollisionLife,
      api.reviewAuthorityResourceCollisionLife,
      api.discardAuthorityResourceCollisionLife,
    ])
      assert.throws(() => fn(p, owner, p))
  }
  assert.equal(calls, 0)
  const f = await fixture(t, true),
    other = await fixture(t, true)
  let capture: any, draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    capture = api.captureAuthorityResourceCollisionLife(f.resources, d, f.npc)
  })
  assert.throws(() => api.assertAuthorityResourceCollisionLife(capture.proof, other.resources, draft), /foreign/)
  assert.throws(
    () => other.prepare((d: any) => api.assertAuthorityResourceCollisionLife(capture.proof, f.resources, d)),
    /foreign/,
  )
  tx.rollback()
  api.discardAuthorityResourceCollisionLife(capture.proof, f.resources)
})
