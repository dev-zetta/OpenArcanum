// SPDX-License-Identifier: GPL-3.0-or-later
// Owned source-shaped records exercise interoperability, not retail-world AI.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { authorityActivityWorld } = require('./fixtures/authority-activity-world.cts') as {
  authorityActivityWorld: (api: any, t: import('node:test').TestContext, options?: any) => Promise<any>
}
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export {default as Adapter} from './server/authority/AuthorityOriginalNpcAi';
    export {captureOriginalNpcCopySource,stageOriginalNpcCopyEcs} from './server/authority/OriginalNpcCopyEcs';
    export {default as Ai, captureAuthorityAiActivity, readAuthorityAiActivity, readAuthorityAiOriginalFollowMainGoal} from './server/authority/AuthorityAi';
    export {default as Combat} from './server/authority/AuthorityCombat'; export {parseCombatRules} from './shared/combat/Combat';
    export {default as Manager} from './shared/entity/Manager'; export {default as Progression} from './server/authority/CharacterProgression';
    export {default as Ownership} from './server/authority/InventoryOwnership'; export {default as Equipment} from './server/authority/AuthorityEquipment';
    export * as formats from '@openarcanum/original-formats';
    export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';
    export * as social from './server/dialogue/OriginalSocialCatalog';
    export {parseEquipmentRules} from './shared/equipment/Equipment'; export {default as Engine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-ai-activity.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0].text, m.filename)
  api = m.exports
})
const sourceId = 'ActivityWorld/source/Npc/seed.json',
  observerId = 'ActivityWorld/owned/Npc/observer.json',
  targetId = 'ActivityWorld/source/Npc/practice.json'
const sourceChildren = [
  '8FE23E52-A582-4716-9C6D-434145336DF5',
  '682E3D0E-6735-4928-B74C-BAF3C745961C',
  '41637B00-C67E-4907-A0BD-FDF498C931CA',
  '66884969-57A0-4896-B591-DD6C406999D7',
  '9B562A7C-D649-40A1-AD9D-AD410989EF66',
  '46EB886B-4FF6-4881-AEC8-4D0D63536D68',
  'EA7A7968-B92E-4485-B437-8CFA854AB735',
]
function objectId(id: string) {
  const raw = Buffer.alloc(24),
    [a, b, c, d, e] = id.split('-')
  raw.writeInt16LE(2)
  raw.writeUInt32LE(parseInt(a, 16), 8)
  raw.writeUInt16LE(parseInt(b, 16), 12)
  raw.writeUInt16LE(parseInt(c, 16), 14)
  Buffer.from(d + e, 'hex').copy(raw, 16)
  return { kind: 'guid', id, raw: raw.toString('hex') }
}
function sparse(values: any[], size = 4) {
  return {
    kind: 'sparse-array',
    elementSize: size,
    serializedBitsetId: 0,
    mask: [(2 ** values.length - 1) >>> 0],
    entries: values.map((value, slot) => {
      const raw = Buffer.alloc(size)
      if (typeof value === 'number') raw.writeInt32LE(value)
      const bytes = typeof value === 'number' ? raw.toString('hex') : value.raw
      return { slot, bytes, value: typeof value === 'number' ? bytes : value }
    }),
  }
}
function ownedSource() {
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
    NPC_FACTION: 0,
    NPC_GENERATOR_DATA: -1200603008,
    NPC_WAIT: 2,
    HP_DAMAGE: 0,
    CRITTER_FATIGUE_DAMAGE: 2,
    CRITTER_INVENTORY_NUM: 7,
    CRITTER_INVENTORY_SOURCE: 0,
    CRITTER_INVENTORY_LIST_IDX: sparse(sourceChildren.map(objectId), 24),
    CRITTER_STAT_BASE_IDX: sparse(stats),
    CRITTER_EFFECTS_IDX: sparse([79, 330, 66]),
    CRITTER_EFFECT_CAUSE_IDX: sparse([2, 9, 0]),
    HP_PTS: 0,
    HP_ADJ: 5,
  }
  const types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
    prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = sourceChildren.map((id, slot) => `ActivityWorld/source/${types[slot]}/${id}.json`)
  const refs = [
    { field: 'NPC_SUBSTITUTE_INVENTORY', slot: null, target: 'ActivityWorld/Box.json' },
    { field: 'NPC_LEADER', slot: null, target: null },
    { field: 'CRITTER_GOLD', slot: null, target: null },
    { field: 'CRITTER_ARROWS', slot: null, target: children[6] },
    ...children.map((target, slot) => ({ field: 'CRITTER_INVENTORY_LIST_IDX', slot, target })),
  ]
  const raw: any = {
    Base: {
      type: 'Npc',
      prototype: 17139,
      flags: ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'],
      location: [8, 8],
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
      substituteInventoryId: 'ActivityWorld/Box.json',
      standpointDay: [8, 8],
      standpointNight: [8, 8],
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
  const members = children.map((childSourceId, slot) => ({
    sourceId: childSourceId,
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
      Item: { parent: sourceId, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2, flags: [] },
      [types[slot]!]: { flags: [], ...(slot === 6 ? { type: 0, quantity: 12 } : {}) },
    },
  }))
  const effects = [
    [79, 'in +1, pe +2, wp +2, ch +2'],
    [330, 'st -1, cn +1'],
    [66, 'wp +1, dx +1, be +1, cn -2, st -1, repair -2, firearms -2, picklock -2, armtrap -2, magicpts +3, age +180'],
  ] as const
  const targetFields = {
    ...fields,
    NAME: 6402,
    DESCRIPTION: 0,
    CURRENT_AID: 0,
    NPC_FLAGS: 2,
    NPC_SOCIAL_CLASS: 7,
    NPC_FACTION: 48,
    NPC_GENERATOR_DATA: 0,
    HP_DAMAGE: 0,
    CRITTER_BASIC_SKILL_IDX: null,
    CRITTER_TECH_SKILL_IDX: null,
    CRITTER_SPELL_TECH_IDX: null,
    CRITTER_EFFECTS_IDX: null,
    CRITTER_EFFECT_CAUSE_IDX: null,
    NPC_REACTION_PC_IDX: null,
    NPC_REACTION_LEVEL_IDX: null,
    NPC_REACTION_TIME_IDX: null,
    NPC_SHIT_LIST_IDX: null,
  }
  const catalog: any = {
    actors: [
      {
        sourcePath: sourceId,
        mapId: 'ActivityWorld',
        type: 'Npc',
        prototype: 17139,
        role: 'source',
        fields,
        references: refs,
      },
      {
        sourcePath: targetId,
        mapId: 'ActivityWorld',
        type: 'Npc',
        prototype: 17102,
        role: 'source',
        fields: targetFields,
        references: [{ field: 'NPC_LEADER', slot: null, target: null }],
      },
    ],
    aiPackets: { rows: [{ id: 4, values: [50, 20, 3, 20, 20, 20, 20, 20, 2, 0, 0, 2001, 100, 15, 100, 0, 1] }] },
    effectRules: {
      rows: effects.map(([id, text]) => ({ id, text, textSha256: createHash('sha256').update(text).digest('hex') })),
    },
  }
  return { raw, fields, catalog, members }
}
function controlledPcSource(name = 6000) {
  // Reuse the actual source-AID fixture's encoded/parsed PC16086 and real
  // Social projection shape, rather than relabeling the owned901001 actor.
  const schema = api.formats.ORIGINAL_OBJECT_SCHEMAS[15],
    fields: any = {}
  for (const section of schema.sections)
    for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(fields, {
    NAME: name,
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    CRITTER_STAT_BASE_IDX: sparse([
      8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0,
    ]),
    CRITTER_EFFECTS_IDX: sparse([64]),
    CRITTER_EFFECT_CAUSE_IDX: sparse([0]),
    CRITTER_BASIC_SKILL_IDX: sparse(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: sparse(Array(4).fill(0)),
  })
  const oid = (tag: number, value = 0) => {
      const bytes = Buffer.alloc(24)
      bytes.writeInt16LE(tag)
      bytes.writeUInt32LE(value, 8)
      return api.formats.decodeOriginalObjectId(bytes)
    },
    sections = schema.sections.map((section: any) => ({
      name: section.name,
      mask: section.fields.reduce((mask: number[], _: unknown, index: number) => {
        mask[index >>> 5] = ((mask[index >>> 5] ?? 0) | (2 ** (index & 31))) >>> 0
        return mask
      }, []),
      source: { offset: 0, length: 0 },
    })),
    input = {
      format: 'openarcanum-original-object',
      storage: 'prototype',
      version: 119,
      sourceEntry: 'owned/native-ai/16086.pro',
      sourceSha256: '',
      source: { offset: 0, length: 0 },
      prototype: 16086,
      type: 'Pc',
      typeId: 15,
      prototypeId: oid(-1),
      serializedId: oid(1, 16086),
      fieldCount: null,
      sections,
      fields,
      fieldSpans: {},
    },
    record = api.formats.parseOriginalPrototype(api.formats.encodeOriginalObject(input), input.sourceEntry),
    registry = [
      {
        sourcePath: '16086.json',
        mapId: 'ActivityWorld',
        type: 'Pc',
        prototype: 16086,
        role: 'controlled-prototype',
        originalId: record.serializedId,
      },
    ],
    projected = api.converter.prepareOriginalSocialCatalog({
      sourceProfile: 'owned-native-ai-controlled-pc',
      registry,
      actors: [{ sourcePath: '16086.json', mapId: 'ActivityWorld', record, prototype: record }],
      aiPackets: {
        sourceEntry: 'owned/ai.mes',
        bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
      },
      effectRules: { sourceEntry: 'owned/effects.mes', bytes: Buffer.from('{64}{}\n') },
    }),
    catalog = api.social.readOriginalSocialCatalog(
      projected.bytes,
      projected.descriptor,
      registry.map(({ originalId, ...row }: any) => row),
    ),
    doc = api.formats.projectOriginalEntity(record, record, {
      mapName: 'ActivityWorld',
      prototype: true,
      resolveArt: (raw: number) =>
        api.formats.resolveOriginalVisualArt(raw, { mes: new Map(), missingArt: Buffer.alloc(332) }).visual,
    }).document
  doc.Base.location = [4, 5]
  Object.assign(doc.Critter, {
    flags: [],
    inventory: [],
    inventoryIndex: 0,
    inventorySource: 0,
    progressionSupported: true,
    equipmentSupported: true,
    combatSupported: true,
  })
  return { record, doc, row: catalog.actors[0] }
}
async function fixture(
  t: import('node:test').TestContext,
  options: {
    perception?: boolean
    moving?: boolean
    bystander?: boolean
    bindLater?: boolean
    observerLocation?: readonly [number, number]
    selectedPc?: boolean
    pcName?: number
    scriptDefinitions?: readonly any[]
  } = {},
) {
  const source = ownedSource(),
    pcSource = options.selectedPc ? controlledPcSource(options.pcName) : null
  if (pcSource) source.catalog.actors.push(pcSource.row)
  // This authored placement is fixed before any actual Manager/owner capture.
  if (options.observerLocation) {
    source.raw.Base.location = [...options.observerLocation]
    source.raw.Npc.standpointDay = [...options.observerLocation]
    source.raw.Npc.standpointNight = [...options.observerLocation]
  }
  const copySource = api.captureOriginalNpcCopySource({
    profile: 'source-gaylin-generator-copy-v1',
    npc: { sourceId, sourceSha256: 'a'.repeat(64), raw: source.raw, slots: {} },
    children: source.members,
  })
  const f = await authorityActivityWorld(api, t, {
    ...(pcSource ? { pcDocument: pcSource.doc } : {}),
    ...(options.scriptDefinitions ? { scriptDefinitions: options.scriptDefinitions } : {}),
    npcId: targetId,
    npcPrototype: 17102,
    perception: options.perception,
    waypoints: options.moving ? [[7, 5]] : undefined,
    observer: { sourcePath: observerId, source: copySource },
    ...(options.bystander
      ? {
          bystander: {
            sourcePath: 'ActivityWorld/owned/Scenery/bystander.json',
            raw: {
              Base: { type: 'Scenery', prototype: 901003, location: [40, 40], offset: [0, 0], flags: ['Dynamic'] },
            },
          },
        }
      : {}),
  })
  const observer = f.observer,
    graph = f.observerGraph
  const ais = new Map(options.bindLater ? [] : [[f.map.id, f.ai]]),
    ownedActivity = { ais, combat: f.combat },
    relations = new Set<string>(),
    calendar = { snapshot: () => ({ clockGameMs: 0, milliseconds: 54000000 }), hour: () => 15 }
  const readFlags = () => 0x700002,
    scripts = { clockMs: 0, engine: f.engine },
    reaction = { value: 33 }
  const service = new api.Adapter({
    content: {
      profile: 'source-gaylin-generator-copy-v1',
      mapId: f.map.id,
      birthTileWading: false,
      definition: { location: [...source.raw.Base.location] },
      copySource,
      effectiveFields: { [sourceId]: source.fields },
    },
    map: f.map,
    player: f.player,
    scripts,
    calendar,
    sourceCatalog: source.catalog,
    ownership: f.ownership,
    ...(options.bindLater ? {} : { ownedActivity }),
    lifecycle(entity: any) {
      const id = entity === f.player ? '0' : entity.sourcePath,
        life = f.resources.has(id) ? f.resources.readCurrent(id).life : 'conscious'
      return {
        dead: life === 'dead',
        unconscious: life === 'unconscious',
        dialogue: false,
        busy: f.combat.isBusy(id),
        turnBased: false,
      }
    },
    hasNavigation(entity: any) {
      if (entity === f.player) return false
      const owner = ais.get(entity.map.id)
      if (!owner) return false
      const state = api.readAuthorityAiActivity(api.captureAuthorityAiActivity(owner, entity), owner)
      return state.managed && (!!state.movement || state.pendingDoor || state.originalFollowActive)
    },
    hasFollowers(entity: any) {
      return relations.has(entity.sourcePath)
    },
    critterFlags2() {
      return 0
    },
    readNpcFlags: readFlags,
    stageNpcFlags(_graph: any, before: number, after: number, draft: any) {
      f.engine.assertDraft(draft)
      assert.equal(before, after)
      assert.equal(before, readFlags())
    },
    pcReaction() {
      return reaction.value
    },
  })
  const prepare = (before?: (draft: any) => void) => {
    let host: any
    const tx = f.prepare((draft: any) => {
      before?.(draft)
      host = service.host(graph, draft)
      host.assertPeacefulTargets()
      host.prepareNpcFlags(readFlags(), readFlags())
      draft.enlist({
        preflightApply: () => host.assertCurrent(),
        apply: () => host.assertCurrent(),
        rollback() {},
        publish: () => host.assertCurrent(),
      })
    })
    return { tx, host }
  }
  return {
    ...f,
    service,
    graph,
    observer,
    ais,
    ownedActivity,
    relations,
    reaction,
    pcSource,
    prepareProof: prepare,
    source,
  }
}
function commit(proof: any) {
  proof.tx.commit()
  proof.tx.flushEffects()
  proof.host.assertCurrent()
}

test('source-neutral managed idle target is observed with genuine owners through revoked-draft commit', async t => {
  const f = await fixture(t),
    before = f.resources.publicView(),
    state = api.readAuthorityAiActivity(api.captureAuthorityAiActivity(f.ai, f.npc), f.ai)
  assert.equal(state.managed, true)
  assert.equal(state.movement, null)
  assert.equal(f.combat.isBusy(targetId), false)
  commit(f.prepareProof())
  assert.equal(f.npc.npc.flags.has('Fighting'), false)
  assert.equal(f.observer.npc.flags.has('Fighting'), false)
  assert.equal(f.resources.publicView().sequence, before.sequence)
})
test('Follow main-goal observation requires the genuine activity receipt and actual AI owner', async t => {
  const f = await authorityActivityWorld(api, t),
    receipt = api.captureAuthorityAiActivity(f.ai, f.npc)
  let traps = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        traps++
        throw Error('foreign activity')
      },
      getPrototypeOf() {
        traps++
        throw Error('foreign activity prototype')
      },
    },
  )
  assert.equal(api.readAuthorityAiOriginalFollowMainGoal(receipt, f.ai), false)
  assert.throws(() => api.readAuthorityAiOriginalFollowMainGoal(foreign, f.ai), /genuine same-owner/)
  assert.throws(() => api.readAuthorityAiOriginalFollowMainGoal(receipt, foreign), /genuine same-owner/)
  assert.throws(() => api.readAuthorityAiOriginalFollowMainGoal({ ...receipt }, f.ai), /genuine same-owner/)
  assert.equal(traps, 0)
})
test('Follow main-goal metadata rechecks the current activity even when its captured result is false', async t => {
  const f = await authorityActivityWorld(api, t),
    receipt = api.captureAuthorityAiActivity(f.ai, f.npc)
  assert.equal(api.readAuthorityAiOriginalFollowMainGoal(receipt, f.ai), false)
  f.ai.tick(1, () => true, null)
  assert.throws(() => api.readAuthorityAiOriginalFollowMainGoal(receipt, f.ai), /stale|changed/)
})
test('genuine patrol movement remains navigation rather than a fabricated native danger mode', async t => {
  const f = await fixture(t, { moving: true })
  f.ai.tick(100, () => true, null)
  const state = api.readAuthorityAiActivity(api.captureAuthorityAiActivity(f.ai, f.npc), f.ai)
  assert.equal(state.selection.intentId, 'patrol')
  assert.notEqual(state.movement, null)
  assert.equal(f.combat.isBusy(targetId), false)
  commit(f.prepareProof())
  assert.equal(f.npc.npc.flags.has('Fighting'), false)
})
test('actual selected fight and committed PC attack preserve the proved zero-protection branch', async t => {
  const f = await fixture(t, { perception: true })
  f.ai.tick(100, () => true, null)
  const first = api.readAuthorityAiActivity(api.captureAuthorityAiActivity(f.ai, f.npc), f.ai),
    action = f.combat.snapshot().actors.find((row: any) => row.id === targetId).action
  // A successful strike finishes its behavior tree and clears the selection;
  // the committed Combat action remains a separate genuine focus witness.
  assert.equal(first.selection, null)
  assert.equal(action.targetId, '0')
  commit(f.prepareProof())
  // The next real think sees that same attack still busy. The actual fight
  // tree returns running, retaining the selected fight without a second hit.
  f.ai.tick(180, () => true, null)
  const state = api.readAuthorityAiActivity(api.captureAuthorityAiActivity(f.ai, f.npc), f.ai)
  assert.equal(state.selection.intentId, 'fight')
  assert.equal(state.combatTargetId, '0')
  assert.equal(f.resources.readCurrent(targetId).hitPoints > 0, true)
  commit(f.prepareProof())
  assert.equal(f.combat.snapshot().actors.find((row: any) => row.id === targetId).action.id, action.id)
  assert.equal(f.npc.npc.flags.has('Fighting'), false)
})
test('same-valued combat restore, AI advancement, resource changes and owner replacement revoke prepared observations', async t => {
  for (const mode of ['combat-restore', 'ai-clock', 'resources', 'owner'] as const) {
    const f = await fixture(t),
      proof = f.prepareProof()
    if (mode === 'combat-restore') f.restoreCombat(f.combat.snapshot())
    if (mode === 'ai-clock') f.ai.tick(1, () => true, null)
    if (mode === 'resources') f.wound(targetId, 1)
    if (mode === 'owner') f.ais.set(f.map.id, f.makeAi())
    assert.throws(() => proof.tx.commit(), /activity|changed|stale|world|context/i)
    assert.equal(f.observer.npc.flags.has('WaypointsBed'), false)
  }
})
test('positive or changed observer faction, class, control and party facts cannot become a peaceful proof', async t => {
  for (const mode of ['faction', 'class', 'control', 'party', 'target-party'] as const) {
    const f = await fixture(t),
      proof = f.prepareProof()
    if (mode === 'faction') f.observer.npc.faction = 48
    if (mode === 'class') f.observer.npc.socialClass = 5
    if (mode === 'control') f.observer.spell.flags.add('MindControlled')
    if (mode === 'party') f.relations.add(observerId)
    if (mode === 'target-party') f.relations.add(targetId)
    assert.throws(() => proof.tx.commit(), /changed|protection|context|source/i)
    assert.equal(f.observer.npc.flags.has('WaypointsBed'), false)
  }
})
test('canonical zero-HP target cannot use the living-target focus shortcut', async t => {
  const f = await fixture(t),
    maximum = f.resources.readCurrent(targetId).maxHitPoints
  f.wound(targetId, maximum)
  assert.equal(f.resources.readCurrent(targetId).hitPoints, 0)
  assert.throws(() => f.prepareProof(), /target life|canonical life|nearby native NPC/)
})
test('late progression reviewers cannot advance genuine AI past immediate or final publication review', async t => {
  for (const phase of ['immediate', 'publish'] as const) {
    const f = await fixture(t),
      proof = f.prepareProof(),
      before = f.resources.publicView(),
      location = [f.npc.base.location.x, f.npc.base.location.y],
      nextClock = f.ai.snapshot().clockMs + 1
    if (phase === 'publish') proof.tx.commit()
    const original = f.progression.validateCurrent
    let armed = true,
      advanced = false
    // Arm only after the proof exists. The real Combat resource review calls
    // this provider after its earlier AI receipt check; no actor pose or
    // canonical resource value changes when this idle brain genuinely ticks.
    f.progression.validateCurrent = function (...args: any[]) {
      const result = Reflect.apply(original, this, args)
      if (armed) {
        armed = false
        f.ai.tick(nextClock, () => true, null)
        advanced = true
      }
      return result
    }
    try {
      if (phase === 'immediate') assert.throws(() => proof.host.assertCurrent(), /AI activity|stale/i)
      else {
        proof.tx.flushEffects()
        assert.equal(proof.tx.publicationErrors.length, 1)
        assert.equal(proof.tx.publicationErrors[0].code, 'PUBLICATION_FAILED')
        assert.match(proof.tx.publicationErrors[0].message, /AI activity|stale/i)
      }
      assert.equal(advanced, true)
    } finally {
      f.progression.validateCurrent = original
    }
    assert.equal(f.ai.snapshot().clockMs, nextClock)
    assert.deepEqual([f.npc.base.location.x, f.npc.base.location.y], location)
    assert.equal(f.resources.publicView().sequence, before.sequence)
    assert.equal(
      f.resources.readCurrent(targetId).hitPoints,
      before.actors.find((row: any) => row.id === targetId).hitPoints,
    )
    assert.equal(f.observer.npc.flags.has('WaypointsBed'), false)
  }
})
test('late activity providers cannot change observer protection or the negative world census', async t => {
  for (const mode of ['faction', 'bystander'] as const)
    for (const phase of ['immediate', 'publish'] as const) {
      const f = await fixture(t, { bystander: mode === 'bystander' }),
        proof = f.prepareProof(),
        clock = f.ai.snapshot().clockMs,
        observerLocation = [f.observer.base.location.x, f.observer.base.location.y],
        targetLocation = [f.npc.base.location.x, f.npc.base.location.y],
        registry = [...f.manager.entities]
      if (phase === 'publish') proof.tx.commit()
      const original = f.progression.validateCurrent
      let armed = true,
        changed = false
      f.progression.validateCurrent = function (...args: any[]) {
        const result = Reflect.apply(original, this, args)
        if (armed) {
          armed = false
          if (mode === 'faction') f.observer.npc.faction = 1
          else {
            f.bystander.base.location.x = 8
            f.bystander.base.location.y = 9
          }
          changed = true
        }
        return result
      }
      const expected =
        mode === 'faction' ? /native protection.*not proved zero/ : /negative\/positive query census changed/
      try {
        if (phase === 'immediate') assert.throws(() => proof.host.assertCurrent(), expected)
        else {
          proof.tx.flushEffects()
          assert.equal(proof.tx.publicationErrors.length, 1)
          assert.equal(proof.tx.publicationErrors[0].code, 'PUBLICATION_FAILED')
          assert.match(proof.tx.publicationErrors[0].message, expected)
        }
        assert.equal(changed, true)
      } finally {
        f.progression.validateCurrent = original
      }
      assert.equal(f.ai.snapshot().clockMs, clock)
      assert.equal(f.manager.entities.size, registry.length)
      for (const [id, entity] of registry)
        assert.equal(f.manager.entities.get(id) === entity, true, `registered allocation ${id} changed`)
      assert.deepEqual([f.observer.base.location.x, f.observer.base.location.y], observerLocation)
      assert.deepEqual([f.npc.base.location.x, f.npc.base.location.y], targetLocation)
    }
})
test('owned activity binds its ready service owners once before the stable AI registry is populated', async t => {
  const f = await fixture(t, { bindLater: true })
  assert.equal(f.ais.size, 0)
  assert.throws(() => f.prepareProof(), /owned target requires its genuine AI and combat owners/)
  assert.throws(() => f.service.bindOwnedActivity(null), /ready AI and combat owners/)
  assert.throws(() => f.service.bindOwnedActivity({ ais: f.ais, combat: null }), /ready AI and combat owners/)
  f.service.bindOwnedActivity(f.ownedActivity)
  assert.throws(() => f.prepareProof(), /owned target requires its genuine AI and combat owners/)
  f.ais.set(f.map.id, f.ai)
  const proof = f.prepareProof()
  // The caller-owned input is no longer a provider for any phase. Its values
  // may change without replacing the exact private captured service pair.
  f.ownedActivity.ais = new Map()
  f.ownedActivity.combat = null
  commit(proof)
  assert.throws(() => f.service.bindOwnedActivity({ ais: f.ais, combat: f.combat }), /already bound/)
  assert.throws(() => f.service.bindOwnedActivity({ ais: new Map(), combat: f.combat }), /already bound/)
  const eager = await fixture(t)
  assert.throws(() => eager.service.bindOwnedActivity(eager.ownedActivity), /already bound/)
  commit(eager.prepareProof())
})

test('living selected NPC keeps zero assistance when its outside-radius PC focus becomes canonically unconscious', async t => {
  const f = await fixture(t, { observerLocation: [15, 15], perception: true }),
    pc = f.resources.readCurrent('0'),
    target = f.resources.readCurrent(targetId)
  const separation = (a: any, b: any) =>
    Math.max(Math.abs(a.base.location.x - b.base.location.x), Math.abs(a.base.location.y - b.base.location.y))
  assert.equal(separation(f.observer, f.npc), 10)
  assert.equal(separation(f.observer, f.player), 11)
  // Actual owned strikes create the focus; no native flags or private brain
  // are fabricated. The second think retains its genuine selected fight.
  f.ai.tick(100, () => true, null)
  f.ai.tick(180, () => true, null)
  const action = f.combat.snapshot().actors.find((row: any) => row.id === targetId).action,
    activity = api.readAuthorityAiActivity(api.captureAuthorityAiActivity(f.ai, f.npc), f.ai)
  assert.equal(f.calls.strike, 1)
  assert.equal(action.targetId, '0')
  assert.equal(activity.selection.intentId, 'fight')
  assert.equal(activity.combatTargetId, '0')
  const fatigue = f.prepare((draft: any) => f.resources.healFatigue('0', -pc.maxFatigue, draft))
  fatigue.commit()
  fatigue.flushEffects()
  assert.equal(fatigue.publicationErrors.length, 0)
  assert.equal(f.resources.readCurrent('0').hitPoints, pc.hitPoints)
  assert.equal(f.resources.readCurrent('0').life, 'unconscious')
  assert.equal(f.resources.readCurrent('0').fatiguePoints, 0)
  assert.equal(f.resources.readCurrent(targetId).life, 'conscious')
  assert.equal(f.resources.readCurrent(targetId).hitPoints, target.hitPoints)
  // Both possible native4AB990 focus-eligibility results converge to the
  // same zero-assist tail in this proved relation; no delegate is guessed.
  const proof = f.prepareProof()
  commit(proof)
  assert.equal(proof.tx.publicationErrors.length, 0)
  assert.equal(f.combat.snapshot().actors.find((row: any) => row.id === targetId).action.id, action.id)
  assert.equal(api.readAuthorityAiActivity(api.captureAuthorityAiActivity(f.ai, f.npc), f.ai).combatTargetId, '0')
  assert.equal(f.resources.readCurrent('0').fatiguePoints, 0)
  assert.equal(f.resources.readCurrent('0').life, 'unconscious')
  assert.equal(f.npc.npc.flags.has('Fighting'), false)
  assert.equal(f.observer.npc.flags.has('Fighting'), false)
})

test('direct unconscious PC and unconscious NPC candidates retain their native lifecycle refusal', async t => {
  for (const id of ['0', targetId]) {
    const f = await fixture(t),
      before = f.resources.readCurrent(id),
      fatigue = f.prepare((draft: any) => {
        f.resources.healFatigue(id, -before.maxFatigue, draft)
      })
    fatigue.commit()
    fatigue.flushEffects()
    assert.equal(fatigue.publicationErrors.length, 0)
    assert.equal(f.resources.readCurrent(id).life, 'unconscious')
    assert.equal(f.resources.readCurrent(id).fatiguePoints, 0)
    const actor = id === '0' ? f.player : f.npc,
      distance = Math.max(
        Math.abs(f.observer.base.location.x - actor.base.location.x),
        Math.abs(f.observer.base.location.y - actor.base.location.y),
      )
    assert.throws(
      () => f.prepareProof(),
      (error: Error) => {
        assert.match(error.message, /target life\/effects\/alignment needs native processing; failed=unconscious=true;/)
        assert.equal(error.message.includes('"targetId":' + JSON.stringify(actor.id)), true)
        assert.equal(error.message.includes('"type":' + JSON.stringify(actor.base.type)), true)
        assert.equal(error.message.includes('"distance":' + distance), true)
        assert.equal(error.message.includes('"canonicalHpFt":"not-captured"'), true)
        assert.equal(error.message.length < 2200, true, 'bounded primitive target diagnostics only')
        return true
      },
    )
  }
})

test('owned target diagnostics retain a bounded actual AI fault reason without treating it as a peaceful mode', async t => {
  const f = await fixture(t, { perception: true }),
    original = f.combat.attack,
    message = 'controlled strike failure ' + 'x'.repeat(600)
  f.combat.attack = () => {
    throw Error(message)
  }
  try {
    f.ai.tick(100, () => true, null)
  } finally {
    f.combat.attack = original
  }
  const state = api.readAuthorityAiActivity(api.captureAuthorityAiActivity(f.ai, f.npc), f.ai)
  assert.equal(state.managed, true)
  assert.equal(state.fault, message)
  assert.throws(
    () => f.prepareProof(),
    (error: Error) => {
      assert.equal(error.message.includes('owned target activity fault=' + message.slice(0, 512) + ';'), true)
      assert.equal(error.message.includes(message), false, 'full arbitrary fault text is not copied')
      assert.match(error.message, /targetLife=conscious/)
      assert.equal(error.message.length < 2048, true)
      return true
    },
  )
  assert.equal(f.observer.npc.flags.has('Fighting'), false)
})

function exhaustPc(f: any, dead = false) {
  if (dead) f.wound('0', f.resources.readCurrent('0').maxHitPoints)
  else {
    const tx = f.prepare((draft: any) => {
      f.resources.healFatigue('0', -f.resources.readCurrent('0').maxFatigue, draft)
    })
    tx.commit()
    tx.flushEffects()
    assert.equal(tx.publicationErrors.length, 0)
  }
}
test('selected source PC16086 keeps zero native target result for genuine unconscious and dead Resource transitions', async t => {
  for (const dead of [false, true]) {
    const f = await fixture(t, { selectedPc: true }),
      before = f.resources.readCurrent('0')
    assert.equal(f.player.prototype === undefined, true, 'genuine Manager default alias is absent')
    assert.equal(f.player.base.prototype, 16086)
    assert.equal(f.player.base.nameIndex, 6000)
    assert.equal(f.pcSource.row.fields.NAME, 6000)
    assert.equal(f.pcSource.row.role, 'controlled-prototype')
    assert.equal(f.pcSource.record.storage, 'prototype')
    const rawFatigue = [
      f.player.critter.fatigue.points,
      f.player.critter.fatigue.adjustment,
      f.player.critter.fatigue.damage,
    ]
    exhaustPc(f, dead)
    assert.equal(f.resources.readCurrent('0').life, dead ? 'dead' : 'unconscious')
    if (!dead) {
      assert.equal(f.resources.readCurrent('0').hitPoints, before.hitPoints)
      assert.equal(f.resources.readCurrent('0').fatiguePoints, 0)
    }
    const proof = f.prepareProof()
    commit(proof)
    assert.equal(proof.tx.publicationErrors.length, 0)
    assert.deepEqual(
      [f.player.critter.fatigue.points, f.player.critter.fatigue.adjustment, f.player.critter.fatigue.damage],
      rawFatigue,
    )
    assert.equal(f.player.critter.flags.size ?? [...f.player.critter.flags].length, 0)
    assert.equal(f.observer.npc.flags.has('Fighting'), false)
  }
})
test('controlled PC decoy NAME6719, changed current NAME and foreign source identity cannot use the zero-target exception', async t => {
  for (const mode of ['source-name', 'current-name', 'foreign-source', 'foreign-alias'] as const) {
    const f = await fixture(t, { selectedPc: true, pcName: mode === 'source-name' ? 6719 : 6000 })
    exhaustPc(f)
    if (mode === 'current-name') f.player.base.nameIndex = 6719
    if (mode === 'foreign-source') f.player.sourcePath = 'foreign/16086.json'
    if (mode === 'foreign-alias') f.player.prototype = f.manager.prototypes.get('17102')
    assert.throws(() => f.prepareProof(), /source|NAME|registered|canonical prototype/i)
  }
})
test('controlled PC zero-target refuses actual live and staged WillKos22 before invoking the bound handler', async t => {
  for (const staged of [false, true]) {
    let calls = 0
    const bound = {
        id: 'owned:bound-will-kos',
        realm: 'server',
        name: 'Bound WillKos',
        entryPoints: {
          0() {
            calls++
            return { kind: 'run-default' }
          },
        },
      },
      install = {
        id: 'owned:install-will-kos',
        realm: 'server',
        name: 'Install WillKos',
        entryPoints: {
          0(ctx: any) {
            ctx.game.changeScript(ctx.attachee, 22, bound.id)
            return { kind: 'run-default' }
          },
        },
      },
      f = await fixture(t, { selectedPc: true, scriptDefinitions: [bound, install] })
    exhaustPc(f)
    if (!staged) f.engine.registerAttachment(`${observerId}#22`, { scriptId: bound.id })
    assert.throws(
      () =>
        f.prepareProof(
          staged
            ? (draft: any) => {
                draft.invoke({ scriptId: install.id, attacheeId: observerId, playerId: '0' })
              }
            : undefined,
        ),
      /requires unbound attachment/,
    )
    assert.equal(calls, 0)
    if (staged) assert.equal(f.engine.binding(`${observerId}#22`) === undefined, true)
  }
})
test('controlled PC zero-target source NAME, party, reaction and late live hook context are reviewed after preparation', async t => {
  for (const mode of ['name', 'party', 'reaction', 'hook'] as const) {
    const bound = {
        id: 'owned:late-will-kos',
        realm: 'server',
        name: 'Late WillKos',
        entryPoints: {
          0() {
            throw Error('unreached WillKos')
          },
        },
      },
      f = await fixture(t, { selectedPc: true, scriptDefinitions: [bound] })
    exhaustPc(f)
    const proof = f.prepareProof()
    if (mode === 'name') f.player.base.nameIndex = 6719
    if (mode === 'party') f.relations.add('16086.json')
    if (mode === 'reaction') f.reaction.value = 0
    if (mode === 'hook') f.engine.registerAttachment(`${observerId}#22`, { scriptId: bound.id })
    assert.throws(() => proof.host.assertCurrent(), /NAME|party|reaction|hook binding|quiet hook/i)
    assert.throws(() => proof.tx.commit(), /NAME|party|reaction|hook binding|quiet hook|stale|current/i)
  }
})

test('controlled PC zero-target rejects WillKos22 installed later in the same draft after its flags proof', async t => {
  let calls = 0
  const bound = {
      id: 'owned:late-draft-will-kos',
      realm: 'server',
      name: 'Late draft WillKos',
      entryPoints: {
        0() {
          calls++
          return { kind: 'run-default' }
        },
      },
    },
    install = {
      id: 'owned:late-draft-install',
      realm: 'server',
      name: 'Late draft install',
      entryPoints: {
        0(ctx: any) {
          ctx.game.changeScript(ctx.attachee, 22, bound.id)
          return { kind: 'run-default' }
        },
      },
    },
    f = await fixture(t, { selectedPc: true, scriptDefinitions: [bound, install] })
  exhaustPc(f)
  const before = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        const host = f.service.host(f.graph, draft)
        host.assertPeacefulTargets()
        host.prepareNpcFlags(0x700002, 0x700002)
        draft.invoke({ scriptId: install.id, attacheeId: observerId, playerId: '0' })
      }),
    /requires unbound attachment/,
  )
  assert.equal(calls, 0)
  assert.equal(f.engine.binding(`${observerId}#22`) === undefined, true)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.observer.npc.flags.has('Fighting'), false)
})
