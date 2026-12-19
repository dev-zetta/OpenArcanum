// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored native source records, the real branded campaign
// loader and genuine Manager/Resources/Social/ScriptEngine participants.
// No retail payloads or owned Combat admission. Optional skill advancement
// uses the real parser/ledger with an explicit zero-rank authored baseline.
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
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers, readAuthorityOriginalSourcePcDodge,readAuthorityOriginalSourcePcMelee,readAuthorityOriginalSourcePcLockpick,performAuthorityOriginalSourcePcFate,assertAuthorityOriginalSourcePcFateCheckpointable} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {parseCharacterSkillsRules} from './@openarcanum/agate/src/shared/character/CharacterSkills'",
        "export {default as Campaign} from './@openarcanum/agate/src/server/authority/OriginalCampaignState'",
        "export * from './@openarcanum/agate/src/server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './@openarcanum/agate/src/server/authority/OriginalCalendar'",
        "export {prepareOwnWrites} from './@openarcanum/agate/src/server/authority/InventoryOwnership'",
        "export {default as Resources, readAuthorityResourceRevision} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export {default as Social} from './@openarcanum/agate/src/server/authority/OriginalConversationState'",
        "export {default as Ownership} from './@openarcanum/agate/src/server/authority/InventoryOwnership'",
        "export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        "export {bindAuthorityWorld} from './@openarcanum/agate/src/server/authority/AuthorityWorldScope'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as social from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'source-spell-backstab-tests.ts',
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
function catalog(packedBackstab = 0, packedLockpick: number | null = 0, packedMelee = 0) {
  const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0],
    npcStats = [...pcStats]
  npcStats[17] = 12
  npcStats[27] = 4
  const common = {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    CRITTER_BASIC_SKILL_IDX: integers(
      Array.from({ length: 12 }, (_, index) => (index === 4 ? packedBackstab : index === 2 ? packedMelee : 0)),
    ),
    CRITTER_TECH_SKILL_IDX: packedLockpick === null ? null : integers([0, 0, packedLockpick, 0]),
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
  const mobile = sourceObject(16, 'mobile', { LOCATION: { kind: 'int64', low: 4, high: 5 }, HP_DAMAGE: 3 })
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
  const sogg = sourceObject(16, 'mobile', { LOCATION: { kind: 'int64', low: 6, high: 5 } }, 17256, SOGG)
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
  const world = registry.map(({ originalId, ...row }: any) => row)
  return { output, world, value: api.social.readOriginalSocialCatalog(output.bytes, output.descriptor, world) }
}

const hash = (bytes: Uint8Array | string) => require('node:crypto').createHash('sha256').update(bytes).digest('hex')
async function campaignContent(source: ReturnType<typeof catalog>, difficulty: 0 | 1 | 2 = 1) {
  const files = new Map<string, Buffer>(),
    put = (name: string, value: unknown) => {
      const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
      files.set(name, bytes)
      return { path: name, sha256: hash(bytes) }
    }
  const calendarSource = put('source/calendar.mes', Buffer.from('{4}{1885}{5}{15}'))
  const calendar = await api.loadOriginalCalendar(
    {
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: 'rules/gameinit.mes',
      source: calendarSource,
    },
    { readBytes: async (name: string) => files.get(name) },
  )
  files.set('source/catalog.json', Buffer.from(source.output.bytes))
  const socialModule = put('source/social-module.json', {
      ...source.output.descriptor,
      catalog: 'source/catalog.json',
    }),
    mes = (entry: string, text: string) => ({ sourceEntry: entry, ...put('source/' + entry, Buffer.from(text)) })
  const words = [1, 0, ...Array(21).fill(-1)].join(' ')
  const descriptor = {
    format: 'openarcanum-original-campaign',
    version: 1,
    profile: 'source-arcanum-neutral-pc-campaign-v1',
    statePolicy: 'world-module-shared-v1',
    difficulty,
    calendarIdentity: calendar.identity,
    socialModule,
    sources: {
      quests: mes('rules/gamequest.mes', `{0001}{${words}}`),
      questExperience: mes('rules/xp_quest.mes', '{1}{0}'),
      areas: mes('mes/gamearea.mes', '{0}{1, 2, 0, 0 /Owned Origin/Owned description.}'),
      story: mes('mes/storystate.mes', '{0}{Owned initial story}'),
      rumors: ['m2m', 'm2f', 'f2f', 'f2m', 'm2m_dumb'].map(name =>
        mes(`mes/game_rd_npc_${name}.mes`, '{20020}{Owned log entry}'),
      ),
    },
  }
  return api.loadOriginalCampaignContent(descriptor, {
    world: source.world,
    calendar,
    difficulty,
    readBytes: async (name: string) => files.get(name),
    readJson: async (name: string) => {
      const bytes = files.get(name)
      return bytes && JSON.parse(bytes.toString('utf8'))
    },
  })
}
async function fixture(
  t: import('node:test').TestContext,
  options: {
    packedBackstab?: number
    packedLockpick?: number | null
    packedMelee?: number
    authorityWorld?: boolean
    skills?: boolean
    difficulty?: 0 | 1 | 2
    fate?: boolean
  } = {},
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
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          return structuredClone(docs[name])
        },
      },
    })
  for (const name of Object.keys(docs)) await manager.loadPrototype(name, name)
  const tiles = new Map<string, object>(),
    map: any = {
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
  if (options.authorityWorld) api.bindAuthorityWorld(new Map([[map.id, map]]), map)
  const player = await manager.newEntity('0', { Base: { prototype: 16086 } }),
    npc = await manager.newEntity('npc', { Base: { prototype: 17190 } }),
    sogg = await manager.newEntity('sogg', { Base: { prototype: 17256 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = NPC_PATH
  sogg.sourcePath = SOGG_PATH
  for (const actor of [player, npc, sogg]) actor.map = map
  const skillRules = options.skills
    ? api.parseCharacterSkillsRules({
        format: 'openarcanum-character-skills',
        version: 1,
        profile: 'original-skill-points-v1',
        actorId: '16086.json',
        baseline: { points: Array(16).fill(0), technologyPoints: 0 },
      })
    : null
  const progression = new api.Progression(
    player,
    {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
    },
    null,
    skillRules,
  )
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const source = catalog(options.packedBackstab, options.packedLockpick, options.packedMelee),
    content = await campaignContent(source, options.difficulty),
    campaign = new api.Campaign(content)
  let skillReadHook: (() => void) | undefined
  if (skillRules)
    campaign.bindSkillPoints(player.id, (draft: any) => {
      skillReadHook?.()
      return api.Progression.prototype.stateForDraft.call(progression, draft).skills.points.slice(0, 12)
    })
  const readCampaignPlayer = api.Campaign.prototype.player
  progression.bindOriginalQuests(Object.fromEntries(content.quests.map((row: any) => [row.id, row.experience])), () =>
    readCampaignPlayer
      .call(campaign, player.id)
      .quests.filter((row: any) => row.rewarded)
      .map((row: any) => row.id),
  )
  if (options.fate) progression.bindOriginalDialogueRewards(content)
  const ownership = new api.Ownership(map, player),
    published: any[] = []
  let resources: any, social: any
  const engine = new api.Engine({
    host: {
      getObject(name: string) {
        const actor = [...manager.entities.values()].find(
          (row: any) => row.id === name || row.sourcePath === name,
        ) as any
        return actor
          ? {
              id: name,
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
        campaign.finalizeDraft(draft)
        progression.finalizeDraft(draft)
      },
    },
    resolver: { contentIdentity: 'source-spell-backstab-tests', resolve: () => undefined },
  })
  const services = {
    dateTime: () => ({ days: 0, milliseconds: 0 }),
    awardQuestExperience() {
      throw Error('no XP effect in this fixture')
    },
    adjustAlignment() {
      throw Error('no alignment effect in this fixture')
    },
    effectiveBasicSkill(id: string, skill: number, packed: number, draft: any) {
      return api.originalCampaignBasicSkill(content, id, skill, packed, social.campaignPrimaryStats(draft))
    },
    trainingChanged() {},
    notify() {
      throw Error('no notification in this fixture')
    },
  }
  social = new api.Social({
    map,
    player,
    catalog: source.value,
    progression,
    campaign,
    campaignServices: services,
    targetIds: [SOGG_PATH],
    clockMs: () => engine.clockMs,
    areaId: () => 1,
    npcName: () => 'Owned speaker',
    prepareFollowers() {
      throw Error('no follower update in this fixture')
    },
  })
  social.bindScriptEngine(engine)
  resources = new api.Resources({
    map,
    player,
    progression,
    ownedRules: null,
    retail: { catalog: source.value, actorIds: ['0', NPC_PATH], realtime: true },
    assertDraft: (draft: any) => engine.assertDraft(draft),
    publishVitals: (changes: unknown[]) => {
      published.push(...changes)
    },
  })
  const ownerOptions = (extra = {}) => ({
      manager,
      map,
      player,
      engine,
      resources,
      progression,
      social,
      campaign,
      content,
      catalog: source.value,
      ...extra,
    }),
    modifiers = new api.Modifiers(ownerOptions())
  const context = new api.HealContext({
    manager,
    map,
    player,
    engine,
    resources,
    ownership,
    catalog: source.value,
    social,
    readContextModifiers: (parent: any, target: any, draft: any) =>
      api.readAuthorityOriginalSpellHealModifiers(modifiers, parent, target, draft),
  })
  const boundCounts = new WeakMap<object, { before: readonly number[]; after: readonly number[] }>()
  let currentCounts: readonly number[] | null = null
  const bindPoints = (onRead?: () => void) => {
    currentCounts = Object.freeze(Array(12).fill(0))
    campaign.bindSkillPoints(player.id, (draft: any) => {
      onRead?.()
      return draft ? (boundCounts.get(draft)?.after ?? currentCounts) : currentCounts
    })
  }
  const counts = (backstab: number) => Object.freeze(Array.from({ length: 12 }, (_, i) => (i === 4 ? backstab : 0)))
  t.after(() => {
    context.dispose()
    modifiers.dispose()
    engine.dispose()
    campaign.dispose()
    resources.clear()
    for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
    events.removeAllListeners()
  })
  return {
    manager,
    map,
    player,
    npc,
    sogg,
    progression,
    resources,
    ownership,
    social,
    campaign,
    content,
    source,
    engine,
    services,
    modifiers,
    context,
    published,
    ownerOptions,
    setSkillReadHook(fn: (() => void) | undefined) {
      skillReadHook = fn
    },
    prepare: (action: (draft: any) => void) => engine.prepareDraft(action),
    bindPoints,
    installPoints: (value: number) => {
      currentCounts = counts(value)
    },
    stagePoints(draft: any, value: number) {
      assert.equal(currentCounts !== null, true)
      const row = { before: currentCounts!, after: counts(value) }
      boundCounts.set(draft, row)
      let applied = false
      draft.enlist({
        apply() {
          assert.equal(currentCounts === row.before, true)
          currentCounts = row.after
          applied = true
        },
        rollback() {
          if (applied) currentCounts = row.before
        },
      })
    },
    heal(draft: any) {
      context.prepare(player, npc, draft)
      resources.healHp(NPC_PATH, 20, draft)
      context.assertLivingTargetTail(npc, draft)
    },
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('Source Fate cannot adopt a forged projectile registration or active nonfinalizing draft', async t => {
  const f = await fixture(t, { fate: true }),
    before = f.progression.checkpointState()
  let touches = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('supplier')
      },
      ownKeys() {
        touches++
        throw Error('supplier')
      },
    },
  )
  assert.throws(
    () =>
      f.prepare(draft => {
        f.progression.stageOriginalFatePoint(draft)
        api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'select', draft)
        f.modifiers.prepareRestoreBinding(supplier, f.npc, supplier, { world: supplier, grant: supplier, draft })
      }),
    /finaliz|draft|capability/i,
  )
  assert.equal(touches, 0)
  assert.deepEqual(f.progression.checkpointState(), before)
  api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers)
  commit(
    f.prepare(draft => {
      f.progression.stageOriginalFatePoint(draft)
      api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'select', draft)
      api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', draft)
    }),
  )
  api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers)
})
test('Source modifier registration rejects executable native context without inspecting supplied generation', async t => {
  const f = await fixture(t)
  let touches = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('supplier')
      },
      ownKeys() {
        touches++
        throw Error('supplier')
      },
    },
  )
  const context = { grant: supplier, draft: supplier }
  Object.defineProperty(context, 'world', {
    enumerable: true,
    get() {
      touches++
      throw Error('getter')
    },
  })
  for (const native of [supplier, context])
    assert.throws(() => f.modifiers.prepareRestoreBinding(supplier, f.npc, supplier, native), /exact DATA|own DATA/)
  assert.equal(touches, 0)
  assert.deepEqual(f.modifiers.readCurrent(f.player, f.npc), { flags: 0 })
})

test('Source Fate reads its actual initial flag word and refuses selecting without a bound bank', async t => {
  const f = await fixture(t)
  let reading: any
  commit(
    f.prepare(draft => {
      reading = api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', draft)
    }),
  )
  assert.deepEqual(reading, {
    choice: 3,
    nativeReturn: 0,
    beforeFlags: 0,
    afterFlags: 0,
    bankBefore: null,
    bankAfter: null,
    notification: 'headless-no-legacy-callback',
  })
  assert.throws(
    () => f.prepare(draft => api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 2, 'select', draft)),
    /bank is not bound/,
  )
  api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers)
})
test('genuine Source Fate grants selection consumption and cancellation share one authoritative draft and undo together', async t => {
  const f = await fixture(t, { fate: true }),
    seen: any[] = [],
    act = (draft: any, choice: number, operation: string) => {
      const r = api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, choice, operation, draft)
      seen.push(r)
      return r
    }
  const tx = f.prepare(draft => {
    f.progression.stageOriginalFatePoint(draft)
    f.progression.stageOriginalFatePoint(draft)
    assert.equal(act(draft, 2, 'select').nativeReturn, 1)
    assert.equal(act(draft, 2, 'select').nativeReturn, 0)
    assert.equal(act(draft, 3, 'select').nativeReturn, 1)
    assert.deepEqual([act(draft, 2, 'use').afterFlags, seen.at(-1).bankAfter], [4, 0])
    assert.equal(act(draft, 2, 'use').nativeReturn, 0)
    assert.deepEqual([act(draft, 3, 'cancel').afterFlags, seen.at(-1).bankAfter], [0, 1])
    assert.equal(f.progression.state.fatePoints, 0)
  })
  assert.throws(() => api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers), /checkpoint/)
  tx.commit()
  assert.equal(f.progression.state.fatePoints, 1)
  assert.deepEqual(
    f.progression.state.history.map((r: any) => r.kind),
    ['original-fate', 'original-fate', 'original-fate-reserve', 'original-fate-reserve', 'original-fate-refund'],
  )
  assert.throws(
    () => api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers),
    /checkpoint/,
    'unpublished receipt is not quiescent',
  )
  tx.rollback()
  assert.equal(f.progression.state.fatePoints, 0)
  assert.deepEqual(f.progression.state.history, [])
  api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers)
  commit(f.prepare(draft => assert.equal(act(draft, 3, 'use').nativeReturn, 0)))
})
test('committed selected Source Fate survives a fresh invocation and is consumed exactly once without another debit', async t => {
  const f = await fixture(t, { fate: true })
  commit(
    f.prepare(draft => {
      f.progression.stageOriginalFatePoint(draft)
      assert.equal(api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'select', draft).afterFlags, 4)
    }),
  )
  assert.equal(f.progression.state.fatePoints, 0)
  assert.throws(() => api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers), /selected Fate/)
  let consumed: any
  const tx = f.prepare(draft => {
    consumed = api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', draft)
  })
  assert.deepEqual(
    [consumed.nativeReturn, consumed.beforeFlags, consumed.afterFlags, consumed.bankBefore, consumed.bankAfter],
    [1, 4, 0, 0, 0],
  )
  tx.commit()
  assert.throws(() => api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers), /checkpoint/)
  tx.rollback()
  assert.throws(() => api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers), /selected Fate/)
  commit(
    f.prepare(draft =>
      assert.equal(api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', draft).nativeReturn, 1),
    ),
  )
  commit(
    f.prepare(draft =>
      assert.equal(api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', draft).nativeReturn, 0),
    ),
  )
  assert.equal(f.progression.state.fatePoints, 0)
  api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers)
})
test('Source Fate faults undo reservations and flags including the unimplemented immediate healing branch', async t => {
  const f = await fixture(t, { fate: true }),
    before = f.progression.checkpointState()
  assert.throws(
    () =>
      f.prepare(draft => {
        f.progression.stageOriginalFatePoint(draft)
        api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 2, 'select', draft)
        throw Error('late native fault')
      }),
    /late native fault/,
  )
  assert.deepEqual(f.progression.checkpointState(), before)
  api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers)
  assert.throws(
    () =>
      f.prepare(draft => {
        f.progression.stageOriginalFatePoint(draft)
        api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 0, 'select', draft)
      }),
    /complete healing/,
  )
  assert.deepEqual(f.progression.checkpointState(), before)
  api.assertAuthorityOriginalSourcePcFateCheckpointable(f.modifiers)
})
test('Source Fate refunds clamp the canonical bank at100 and completed reservation history replays into a fresh ledger', async t => {
  const f = await fixture(t, { fate: true })
  commit(
    f.prepare(draft => {
      f.progression.stageOriginalFatePoint(draft)
      api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 2, 'select', draft)
      for (let i = 0; i < 100; i++) f.progression.stageOriginalFatePoint(draft)
      const refunded = api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 2, 'cancel', draft)
      assert.deepEqual(
        [refunded.nativeReturn, refunded.beforeFlags, refunded.afterFlags, refunded.bankBefore, refunded.bankAfter],
        [1, 2, 0, 100, 100],
      )
    }),
  )
  const saved = f.progression.checkpointState(),
    fresh = await fixture(t, { fate: true }),
    restore = api.prepareOwnWrites(
      fresh.progression.checkpointWrites(saved, [], [], []),
      () => fresh.progression.validateCurrent(),
      () => fresh.progression.validateCurrent(),
    )
  restore.apply()
  assert.deepEqual(fresh.progression.checkpointState(), saved)
  api.assertAuthorityOriginalSourcePcFateCheckpointable(fresh.modifiers)
  commit(
    fresh.prepare(draft => {
      const r = api.performAuthorityOriginalSourcePcFate(fresh.modifiers, fresh.player, 2, 'use', draft)
      assert.deepEqual([r.nativeReturn, r.bankBefore, r.bankAfter], [0, 100, 100])
    }),
  )
})
test('Source Fate rejects copied owners foreign actors drafts invalid choices and canonical callback reentry', async t => {
  const f = await fixture(t, { fate: true, skills: true }),
    other = await fixture(t, { fate: true })
  assert.throws(
    () => f.prepare(draft => api.performAuthorityOriginalSourcePcFate({ ...f.modifiers }, f.player, 3, 'use', draft)),
    /genuine/,
  )
  assert.throws(
    () => f.prepare(draft => api.performAuthorityOriginalSourcePcFate(f.modifiers, other.player, 3, 'use', draft)),
    /controlled/,
  )
  assert.throws(
    () => other.prepare(draft => api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', draft)),
    /draft/,
  )
  assert.throws(
    () => f.prepare(draft => api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 12, 'use', draft)),
    /choice/,
  )
  let active: any
  f.setSkillReadHook(() => {
    if (active) api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', active)
  })
  assert.throws(
    () =>
      f.prepare(draft => {
        active = draft
        api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', draft)
      }),
    /active Fate/,
  )
  f.setSkillReadHook(undefined)
  commit(
    f.prepare(draft =>
      assert.equal(api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'use', draft).nativeReturn, 0),
    ),
  )
})

test('Source PC Dodge reads genuine campaign zero ranks without a purchase ledger', async t => {
  const f = await fixture(t)
  let reading: any, captured: any
  const tx = f.prepare(draft => {
    captured = draft
    reading = api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft)
  })
  assert.deepEqual(reading, {
    skill: 1,
    packed: 0,
    level: 0,
    training: 0,
    intelligenceBonus: false,
    difficulty: 1,
    chance: 0,
  })
  assert.equal(Object.isFrozen(reading), true)
  commit(tx)
  assert.throws(() => api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, captured), /draft/)
})
test('Source PC Lockpick zero-fills its actual missing technical array without granting item-use ownership', async t => {
  const f = await fixture(t, { packedLockpick: null })
  let reading: any, captured: any
  const tx = f.prepare(draft => {
    captured = draft
    reading = api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft)
  })
  assert.deepEqual(reading, {
    skill: 14,
    technicalIndex: 2,
    packed: 0,
    level: 0,
    training: 0,
    intelligenceBonus: false,
    difficulty: 1,
    chance: 0,
  })
  assert.equal(Object.isFrozen(reading), true)
  commit(tx)
  assert.throws(() => api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, captured), /draft/)
  assert.equal(f.campaign.player('0').skills.length, 12, 'technical reads do not widen campaign save/train ownership')
})
test('Source PC Lockpick purchases use canonical technical ranks while retaining immutable training and high bits', async t => {
  const f = await fixture(t, { skills: true, packedLockpick: 0x800000c0 | 0 }),
    read = () => {
      let result: any
      commit(
        f.prepare(draft => {
          result = api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft)
        }),
      )
      return result
    },
    purchase = (writes: any) => {
      const tx = api.prepareOwnWrites(
        writes,
        () => f.progression.validateCurrent(),
        () => f.progression.validateCurrent(),
      )
      tx.apply()
      return tx
    }
  assert.deepEqual([read().packed, read().training, read().chance], [0x800000c0, 3, 0])
  purchase(f.progression.skillPurchaseWrites('pick-locks'))
  assert.deepEqual([read().packed, read().level, read().chance], [0x800000c1, 4, 24])
  assert.throws(() => f.progression.skillPurchaseWrites('pick-locks'), /Governing attribute/)
  purchase(f.progression.purchaseWrites('dexterity'))
  const second = purchase(f.progression.skillPurchaseWrites('pick-locks'))
  assert.deepEqual([read().packed, read().level, read().training, read().chance], [0x800000c2, 8, 3, 48])
  second.rollback()
  assert.equal(read().chance, 24)
  assert.equal(f.campaign.player('0').skills.length, 12)
})
test('Source PC Lockpick native ranks are Dexterity capped even without a canonical purchase ledger', async t => {
  const f = await fixture(t, { packedLockpick: 0xc2 })
  commit(
    f.prepare(draft => {
      const reading = api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft)
      assert.deepEqual([reading.packed, reading.level, reading.training, reading.chance], [0xc2, 7, 3, 42])
    }),
  )
})
test('Source PC Lockpick retains module difficulty without claiming the legacy local-PC identity', async t => {
  const f = await fixture(t, { skills: true, difficulty: 2 }),
    purchase = api.prepareOwnWrites(
      f.progression.skillPurchaseWrites('pick-locks'),
      () => f.progression.validateCurrent(),
      () => f.progression.validateCurrent(),
    )
  purchase.apply()
  commit(
    f.prepare(draft => {
      const r = api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft)
      assert.deepEqual([r.level, r.difficulty, r.chance], [4, 2, 24])
    }),
  )
})
test('Source PC Lockpick refuses copied owners foreign actors drafts retired allocations and disposal', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcLockpick({ ...f.modifiers }, f.player, draft)),
    /genuine/,
  )
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcLockpick(f.modifiers, other.player, draft)),
    /controlled/,
  )
  assert.throws(
    () => other.prepare(draft => api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft)),
    /draft/,
  )
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 16086 } })
  replacement.sourcePath = '16086.json'
  replacement.map = f.map
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcLockpick(f.modifiers, replacement, draft)),
    /source|binding|allocation|current/i,
  )
  other.modifiers.dispose()
  assert.throws(
    () => other.prepare(draft => api.readAuthorityOriginalSourcePcLockpick(other.modifiers, other.player, draft)),
    /genuine/,
  )
})
test('Source PC Lockpick rejects primary-stat changes from the last canonical point provider', async t => {
  const f = await fixture(t, { skills: true })
  let calls = 0
  const mutation = api.prepareOwnWrites(
    f.progression.purchaseWrites('dexterity'),
    () => {},
    () => {},
  )
  f.setSkillReadHook(() => {
    if (++calls === 2) mutation.apply()
  })
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft)),
    /prefix changed/,
  )
  f.setSkillReadHook(undefined)
  mutation.rollback()
  commit(
    f.prepare(draft => assert.equal(api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft).chance, 0)),
  )
})
test('Source PC Lockpick rejects canonical-provider reentry without retaining a poisoned read', async t => {
  const f = await fixture(t, { skills: true })
  let active: any
  f.setSkillReadHook(() => {
    if (active) api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, active)
  })
  const before = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        active = draft
        api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft)
      }),
    /active skill/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  active = null
  f.setSkillReadHook(undefined)
  commit(
    f.prepare(draft => assert.equal(api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, draft).chance, 0)),
  )
})
test('Source PC Dodge follows purchased ranks governing Dexterity and same-draft campaign training with rollback', async t => {
  const f = await fixture(t, { skills: true }),
    read = () => {
      let result: any
      commit(
        f.prepare(draft => {
          result = api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft)
        }),
      )
      return result
    },
    purchase = (writes: any) => {
      const tx = api.prepareOwnWrites(
        writes,
        () => f.progression.validateCurrent(),
        () => f.progression.validateCurrent(),
      )
      tx.apply()
      return tx
    }
  purchase(f.progression.skillPurchaseWrites('dodge'))
  assert.deepEqual([read().packed, read().level, read().chance], [1, 4, 8])
  assert.throws(() => f.progression.skillPurchaseWrites('dodge'), /Governing attribute/)
  purchase(f.progression.purchaseWrites('dexterity'))
  const second = purchase(f.progression.skillPurchaseWrites('dodge'))
  assert.deepEqual([read().packed, read().level, read().chance], [2, 8, 16])
  second.rollback()
  assert.equal(read().chance, 8)
  purchase(f.progression.skillPurchaseWrites('dodge'))
  let staged: any
  const tx = f.prepare(draft => {
    assert.equal(f.campaign.train('0', 1, 1, draft, f.services), 1)
    staged = api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft)
    assert.equal(f.campaign.player('0').skills[1], 2)
  })
  assert.deepEqual([staged.packed, staged.level, staged.training, staged.chance], [0x42, 8, 1, 16])
  tx.commit()
  assert.equal(f.campaign.skillTraining('0', 1), 1)
  tx.rollback()
  assert.equal(read().training, 0)
  commit(
    f.prepare(draft => {
      f.campaign.train('0', 1, 1, draft, f.services)
      assert.equal(api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft).training, 1)
    }),
  )
  assert.equal(read().training, 1)
})
test('Source PC Dodge retains module difficulty without assuming a legacy local-player handle', async t => {
  const f = await fixture(t, { skills: true, difficulty: 2 }),
    writes = api.prepareOwnWrites(
      f.progression.skillPurchaseWrites('dodge'),
      () => f.progression.validateCurrent(),
      () => f.progression.validateCurrent(),
    )
  writes.apply()
  commit(
    f.prepare(draft => {
      const reading = api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft)
      assert.deepEqual([reading.level, reading.difficulty, reading.chance], [4, 2, 8])
    }),
  )
})
test('Source PC Dodge refuses foreign owners actors drafts recycled allocations and disposal', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcDodge({ ...f.modifiers }, f.player, draft)),
    /genuine/,
  )
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcDodge(f.modifiers, other.player, draft)),
    /controlled/,
  )
  assert.throws(
    () => other.prepare(draft => api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft)),
    /draft/,
  )
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 16086 } })
  replacement.sourcePath = '16086.json'
  replacement.map = f.map
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcDodge(f.modifiers, replacement, draft)),
    /source|binding|allocation|current/i,
  )
  other.modifiers.dispose()
  assert.throws(
    () => other.prepare(draft => api.readAuthorityOriginalSourcePcDodge(other.modifiers, other.player, draft)),
    /genuine/,
  )
})
test('Source PC Dodge closes canonical point callbacks before accepting its stat prefix', async t => {
  const f = await fixture(t, { skills: true })
  let calls = 0
  // Prepare a legitimate purchase before entering the point callback. The
  // hostile callback installs it without running campaign providers again.
  const mutation = api.prepareOwnWrites(
    f.progression.purchaseWrites('dexterity'),
    () => {},
    () => {},
  )
  f.setSkillReadHook(() => {
    if (++calls === 2) mutation.apply()
  })
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft)),
    /prefix changed/,
  )
  f.setSkillReadHook(undefined)
  mutation.rollback()
  commit(
    f.prepare(draft => assert.equal(api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft).chance, 0)),
  )
})
test('Source PC Dodge cannot turn an unrelated point callback into purchased progression ranks', async t => {
  const f = await fixture(t)
  let points = Array(12).fill(0)
  f.campaign.bindSkillPoints('0', () => points)
  points = points.map((value, index) => (index === 1 ? 1 : value))
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft)),
    /prefix changed/,
  )
  points = Array(12).fill(0)
  commit(
    f.prepare(draft => assert.equal(api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, draft).level, 0)),
  )
})

test('Source PC Melee reads original zero-rank chance without borrowing NPC skills or local-PC difficulty', async t => {
  const f = await fixture(t, { difficulty: 2 })
  let reading: any, expired: any
  commit(
    f.prepare(draft => {
      expired = draft
      reading = api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft)
    }),
  )
  assert.deepEqual(reading, {
    skill: 2,
    packed: 0,
    level: 0,
    training: 0,
    intelligenceBonus: false,
    difficulty: 2,
    chance: 25,
  })
  assert.equal(Object.isFrozen(reading), true)
  assert.throws(() => api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, expired), /draft/)
})
test('Source PC Melee observes purchased points Dexterity and same-draft training with rollback', async t => {
  const f = await fixture(t, { skills: true }),
    read = () => {
      let result: any
      commit(
        f.prepare(draft => {
          result = api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft)
        }),
      )
      return result
    },
    purchase = (writes: any) => {
      const tx = api.prepareOwnWrites(
        writes,
        () => f.progression.validateCurrent(),
        () => f.progression.validateCurrent(),
      )
      tx.apply()
      return tx
    }
  purchase(f.progression.skillPurchaseWrites('melee'))
  assert.deepEqual([read().packed, read().level, read().chance], [1, 4, 45])
  assert.throws(() => f.progression.skillPurchaseWrites('melee'), /Governing attribute/)
  purchase(f.progression.purchaseWrites('dexterity'))
  const second = purchase(f.progression.skillPurchaseWrites('melee'))
  assert.deepEqual([read().packed, read().level, read().chance], [2, 8, 65])
  second.rollback()
  assert.equal(read().chance, 45)
  purchase(f.progression.skillPurchaseWrites('melee'))
  let staged: any
  const tx = f.prepare(draft => {
    assert.equal(f.campaign.train('0', 2, 1, draft, f.services), 1)
    staged = api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft)
  })
  assert.deepEqual([staged.packed, staged.level, staged.training, staged.chance], [0x42, 8, 1, 65])
  tx.commit()
  tx.rollback()
  assert.equal(read().training, 0)
})
test('Source PC Melee retains original training and high bits independently of rank investment', async t => {
  const packed = 0x800000c1 | 0,
    f = await fixture(t, { packedMelee: packed })
  commit(
    f.prepare(draft => {
      const r = api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft)
      assert.deepEqual([r.packed, r.level, r.training, r.chance], [packed, 4, 3, 45])
    }),
  )
})
test('Source PC Melee refuses foreign owners actors drafts recycled allocations and disposal', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcMelee({ ...f.modifiers }, f.player, draft)),
    /genuine/,
  )
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcMelee(f.modifiers, other.player, draft)),
    /controlled/,
  )
  assert.throws(
    () => other.prepare(draft => api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft)),
    /draft/,
  )
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 16086 } })
  replacement.sourcePath = '16086.json'
  replacement.map = f.map
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcMelee(f.modifiers, replacement, draft)),
    /source|binding|allocation|current/i,
  )
  other.modifiers.dispose()
  assert.throws(
    () => other.prepare(draft => api.readAuthorityOriginalSourcePcMelee(other.modifiers, other.player, draft)),
    /genuine/,
  )
})
test('Source PC Melee closes canonical point callbacks before accepting its stat prefix', async t => {
  const f = await fixture(t, { skills: true })
  let calls = 0
  const mutation = api.prepareOwnWrites(
    f.progression.purchaseWrites('dexterity'),
    () => {},
    () => {},
  )
  f.setSkillReadHook(() => {
    if (++calls === 2) mutation.apply()
  })
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft)),
    /prefix changed/,
  )
  f.setSkillReadHook(undefined)
  mutation.rollback()
  commit(
    f.prepare(draft => assert.equal(api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft).chance, 25)),
  )
})
test('Source PC Melee rejects recursive skill and Fate providers and releases the reader after failure', async t => {
  const f = await fixture(t, { skills: true, fate: true })
  let active: any
  for (const query of [
    () => api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, active),
    () => api.readAuthorityOriginalSourcePcDodge(f.modifiers, f.player, active),
    () => api.readAuthorityOriginalSourcePcLockpick(f.modifiers, f.player, active),
    () => api.performAuthorityOriginalSourcePcFate(f.modifiers, f.player, 3, 'select', active),
  ]) {
    const before = f.engine.snapshot()
    f.setSkillReadHook(() => {
      if (active) query()
    })
    assert.throws(
      () =>
        f.prepare(draft => {
          active = draft
          api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft)
        }),
      /active.*skill|skill.*active/,
    )
    active = undefined
    f.setSkillReadHook(undefined)
    assert.deepEqual(f.engine.snapshot(), before)
    commit(
      f.prepare(draft => assert.equal(api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft).chance, 25)),
    )
  }
})
test('Source PC Melee cannot turn a detached point callback into purchased progression', async t => {
  const f = await fixture(t)
  let points = Array(12).fill(0)
  f.campaign.bindSkillPoints('0', () => points)
  points[2] = 1
  assert.throws(
    () => f.prepare(draft => api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft)),
    /prefix changed/,
  )
  points = Array(12).fill(0)
  commit(
    f.prepare(draft => assert.equal(api.readAuthorityOriginalSourcePcMelee(f.modifiers, f.player, draft).level, 0)),
  )
})

test('actual branded campaign and source social stats establish Backstab0 without a Skills rule and heal55 to58', async t => {
  const f = await fixture(t)
  assert.equal(f.progression.effectiveSkill('backstab'), null)
  assert.deepEqual(f.modifiers.readCurrent(f.player, f.npc), { flags: 0 })
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  let captured: any
  const tx = f.prepare(draft => {
    captured = draft
    // Casting facts can create this real participant before context/modifiers.
    // Its publish retires the private Resource candidate first; the modifier
    // still reviews current profile plus the staged Campaign/stat semantics.
    assert.equal(f.resources.readResources(NPC_PATH, draft).hitPoints, 55)
    f.heal(draft)
  })
  assert.throws(
    () => f.engine.assertDraft(captured),
    /active draft/,
    'public invocation is revoked before finalizer preflight/apply/publish',
  )
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  commit(tx)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
  assert.equal(f.npc.base.health.damage, 3)
  assert.equal(f.published.length, 1)
})
test('packed training is not invested skill and a genuine staged Campaign tier change is read through its journal', async t => {
  const f = await fixture(t, { packedBackstab: 0x40 })
  assert.equal(f.campaign.player('0').skills[4], 0x40)
  const tx = f.prepare(draft => {
    assert.equal(f.campaign.train('0', 4, 0, draft, f.services), 0)
    assert.equal(f.campaign.player('0', draft).skills[4], 0)
    assert.equal(f.campaign.player('0').skills[4], 0x40)
    assert.deepEqual(f.modifiers.read(f.player, f.npc, draft), { flags: 0 })
  })
  tx.commit()
  assert.equal(f.campaign.player('0').skills[4], 0)
  tx.rollback()
  assert.equal(f.campaign.player('0').skills[4], 0x40)
})
test('source nonzero points and actual bound current canonical points require the native nonzero branch', async t => {
  const source = await fixture(t, { packedBackstab: 1 })
  assert.throws(() => source.modifiers.readCurrent(source.player, source.npc), /nonzero effective Backstab/)
  const f = await fixture(t)
  f.bindPoints()
  f.installPoints(1)
  assert.throws(() => f.modifiers.readCurrent(f.player, f.npc), /nonzero effective Backstab/)
  f.installPoints(0)
  assert.deepEqual(f.modifiers.readCurrent(f.player, f.npc), { flags: 0 })
})
test('same-draft canonical point changes before or after capture cannot authorize zero-branch healing', async t => {
  for (const before of [true, false]) {
    const f = await fixture(t)
    f.bindPoints()
    const baseline = f.resources.snapshot()
    const prepare = () =>
      f.prepare(draft => {
        if (before) f.stagePoints(draft, 1)
        f.modifiers.read(f.player, f.npc, draft)
        if (!before) f.stagePoints(draft, 1)
        f.resources.healHp(NPC_PATH, 20, draft)
      })
    if (before) assert.throws(prepare, /nonzero effective Backstab/)
    else {
      const tx = prepare()
      assert.throws(() => tx.commit(), /nonzero effective Backstab|social progression/)
    }
    assert.equal(f.campaign.player('0').skills[4], 0)
    assert.deepEqual(f.resources.snapshot(), baseline)
    assert.equal(f.published.length, 0)
  }
})
test('foreign Social or Campaign owners, copied content and counterfeit Social instances cannot mint the source pairing', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  for (const extra of [
    { social: other.social },
    { campaign: other.campaign },
    { campaign: new api.Campaign(f.content) },
    { content: structuredClone(f.content) },
    { social: Object.create(api.Social.prototype) },
  ])
    assert.throws(
      () => new api.Modifiers(f.ownerOptions(extra)),
      /another social|genuine campaign social|uncaptured neutral PC/,
    )
  assert.throws(
    () => api.readAuthorityOriginalSpellHealModifiers(Object.create(api.Modifiers.prototype), f.player, f.npc),
    /genuine modifier/,
  )
  assert.throws(() => f.modifiers.readCurrent(other.player, other.npc), /controlled source parent/)
})
test('a genuine stat provider changing canonical resources or effective stats during the read is fenced', async t => {
  for (const kind of ['resource', 'stat']) {
    const f = await fixture(t),
      read = f.campaign.player.bind(f.campaign)
    let armed = true,
      restore: any
    f.campaign.player = (id: string, draft: any) => {
      const result = read(id, draft)
      if (armed) {
        armed = false
        if (kind === 'resource') {
          restore = f.resources.prepareRestore(f.resources.snapshot(), 0)
          restore.apply()
        } else api.prepareOwnWrites(f.progression.purchaseWrites('dexterity')).apply()
      }
      return result
    }
    assert.throws(() => f.modifiers.readCurrent(f.player, f.npc), /provider changed/)
    if (restore) {
      restore.rollback()
      restore.discard()
    }
    f.campaign.player = read
    assert.deepEqual(f.modifiers.readCurrent(f.player, f.npc), { flags: 0 })
  }
})
test('a last packed-word provider cannot change the genuine primary ledger after the Social snapshot', async t => {
  const f = await fixture(t),
    write = api.prepareOwnWrites(f.progression.purchaseWrites('dexterity'))
  let reads = 0,
    armed = false,
    applied = false
  f.bindPoints(() => {
    // The fixed current route reaches the bound quest-point read, then two
    // Social alignment and two direct packed reads. Inject at the last one;
    // assert the resulting state fence, never a validator-call count.
    reads++
    if (armed && reads === 5) {
      write.apply()
      applied = true
    }
  })
  reads = 0
  armed = true
  const resourcesBefore = api.readAuthorityResourceRevision(f.resources)
  assert.throws(
    () => f.modifiers.readCurrent(f.player, f.npc),
    /primary state changed after the final campaign provider/,
  )
  armed = false
  assert.equal(applied, true, 'genuine precomputed attribute purchase applied in the last point-provider callback')
  assert.equal(f.progression.stateForDraft().attributes.dexterity, 9)
  assert.equal(
    api.readAuthorityResourceRevision(f.resources),
    resourcesBefore,
    'the resource epoch/revision did not change',
  )
  write.rollback()
  assert.deepEqual(f.modifiers.readCurrent(f.player, f.npc), { flags: 0 })
})

test('a genuine point provider cannot inject registry or world-map getters before either allocation seam', async t => {
  for (const at of [1, 5])
    for (const kind of ['entity-get', 'world-values']) {
      const f = await fixture(t, { authorityWorld: true }),
        object = kind === 'entity-get' ? f.manager.entities : f.map.authorityWorld.maps,
        key = kind === 'entity-get' ? 'get' : 'values',
        before = Object.getOwnPropertyDescriptor(object, key),
        method = object[key]
      let reads = 0,
        armed = false,
        injected = false,
        getterCalls = 0
      f.bindPoints(() => {
        reads++
        // Inject at the genuine initial quest-point provider or the final packed
        // provider. Install an own Map shadow without calling that shadow.
        if (armed && reads === at) {
          Object.defineProperty(object, key, {
            configurable: true,
            get() {
              getterCalls++
              return method
            },
          })
          injected = true
        }
      })
      reads = 0
      armed = true
      try {
        assert.throws(() => f.modifiers.readCurrent(f.player, f.npc), /source binding dependency changed/)
        assert.equal(injected, true, 'genuine point provider installed the own Map getter')
        assert.equal(getterCalls, 0, 'descriptor fence rejects before the lease or world helper invokes the getter')
      } finally {
        armed = false
        if (before) Object.defineProperty(object, key, before)
        else Reflect.deleteProperty(object, key)
      }
      assert.deepEqual(f.modifiers.readCurrent(f.player, f.npc), { flags: 0 })
    }
})

test('a late genuine ScriptEngine fault undoes HP and modifier work without publication and allows a healthy retry', async t => {
  const f = await fixture(t),
    before = f.resources.snapshot(),
    tx = f.prepare(draft => {
      f.heal(draft)
      draft.enlist({
        apply() {
          throw Error('source late fault')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /source late fault/)
  assert.deepEqual(f.resources.snapshot(), before)
  assert.equal(f.published.length, 0)
  commit(f.prepare(draft => f.heal(draft)))
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
  assert.equal(f.published.length, 1)
})
test('expired draft, modifier disposal, actual source lease reuse and current profile drift remain rejected', async t => {
  const f = await fixture(t)
  let captured: any
  const tx = f.prepare(draft => {
    captured = draft
    f.modifiers.read(f.player, f.npc, draft)
  })
  assert.throws(() => f.modifiers.read(f.player, f.npc, captured), /draft|capability|active/i)
  tx.rollback()
  const pending = f.prepare(draft => {
    f.modifiers.read(f.player, f.npc, draft)
  })
  f.modifiers.dispose()
  assert.throws(() => pending.commit(), /disposed/)
  const other = await fixture(t)
  other.manager.removeEntity(other.npc)
  const replacement = await other.manager.newEntity('npc', { Base: { prototype: 17190 } })
  replacement.sourcePath = NPC_PATH
  replacement.map = other.map
  assert.equal(Boolean(replacement === other.npc), true, 'genuine pool reused the removed source actor')
  assert.throws(() => other.modifiers.readCurrent(other.player, replacement), /allocation|superseded|admitted/)
})

test('a retained disposed modifier does not retain its genuine source world', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('run this bounded lifetime case with --expose-gc')
    return
  }
  let retained: any,
    weak: WeakRef<object>[] = []
  await (async () => {
    const cleanup: (() => void)[] = [],
      lifecycle = {
        after(action: () => void) {
          cleanup.push(action)
        },
      } as unknown as import('node:test').TestContext
    const f = await fixture(lifecycle)
    retained = f.modifiers
    weak = [f.manager, f.map, f.player, f.npc, f.progression, f.resources, f.social, f.campaign, f.engine].map(
      value => new WeakRef<object>(value),
    )
    assert.deepEqual(retained.readCurrent(f.player, f.npc), { flags: 0 })
    // Invoke the real fixture teardown and drop its test-owned closures too.
    while (cleanup.length) cleanup.pop()!()
    assert.throws(() => retained.readCurrent(null, null), /disposed/)
  })()
  // WeakRef's current-job keepalive must end before each bounded collection.
  for (let attempt = 0; attempt < 4; attempt++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    Reflect.apply(collect, globalThis, [])
  }
  assert.equal(
    weak.every(reference => reference.deref() === undefined),
    true,
    'disposed modifier releases Manager/map/actors and source owners',
  )
  assert.throws(() => api.readAuthorityOriginalSpellHealModifiers(retained, null, null), /genuine modifier owner/)
})
