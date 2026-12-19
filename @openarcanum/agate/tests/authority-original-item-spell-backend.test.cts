// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored v119 PRO/MOB/SEC bytes through the real projector,
// GroundSources/history/reference/AdmissionWorld, source Resources/Social/
// Campaign/AID, real source light slots and source902 pool. No owned actors,
// retail-world acceptance, ConsumeFood/run/save/restore or native pixels claimed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createSpellEyeCandyFixture } =
  require('./fixtures/original-spell-eye-candy.cts') as import('./fixtures/original-spell-eye-candy.cts').SpellEyeCandyFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as SourceRestore} from './server/authority/AuthorityOriginalSourceRestore'",
        "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {default as Aid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as Campaign} from './server/authority/OriginalCampaignState'",
        "export * from './server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
        "export {default as Resources, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
        "export {default as Social} from './server/authority/OriginalConversationState'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground} from './server/authority/AuthoritySourceGroundOrder'",
        "export * from './server/authority/OriginalGroundSources'",
        "export * from './server/authority/OriginalGroundReferences'",
        "export * from './server/authority/OriginalRuntimeReferences'",
        "export * from './server/authority/OriginalSourceHistory'",
        "export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld'",
        "export {default as Doors} from './server/authority/DoorInteractions'",
        "export {default as ObjectLights} from './server/authority/AuthorityObjectLights'",
        "export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'",
        "export * from './server/authority/OriginalObjectLightContent'",
        "export {default as EyeCandyPool} from './server/authority/AuthorityEyeCandyPool'",
        "export {loadOriginalSpellEyeCandyContent} from './server/authority/OriginalSpellEyeCandyContent'",
        "export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit'",
        "export * as formats from '@openarcanum/original-formats'",
        "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
        "export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'",
        "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export * as social from './server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-item-spell-backend-tests.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const MAP = 'Arcanum1-024-fixed'
const SOGG = '66666666-7777-4888-8999-AAAAAAAAAAAA',
  SOGG_PATH = `${MAP}/Sector/1315/1409/Npc/${SOGG}.json`
const NPC = 'AB557CA0-158F-11D4-8F1D-00E02920220C',
  NPC_PATH = `${MAP}/Sector/1315/1409/Npc/${NPC}.json`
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
      bytes.writeUInt32LE(value >>> 0)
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
function catalog(packedBackstab = 0, initialNpcOverlay?: 'null' | 'zero' | 'occupied') {
  const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0],
    npcStats = [...pcStats]
  npcStats[17] = 12
  npcStats[27] = 4
  const common = {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    AID: 0x28002000,
    LIGHT_AID: -1,
    OVERLAY_FORE: integers(Array(7).fill(0xffffffff)),
    OVERLAY_BACK: integers(Array(7).fill(0xffffffff)),
    UNDERLAY: integers(Array(4).fill(0xffffffff)),
    OVERLAY_LIGHT_AID: integers([0, 0xffffffff, 0xffffffff, 0xffffffff]),
    OVERLAY_LIGHT_FLAGS: integers([0x24, 0, 0, 0]),
    OVERLAY_LIGHT_COLOR: integers([0, 0, 0, 0]),
    CRITTER_BASIC_SKILL_IDX: integers(Array.from({ length: 12 }, (_, index) => (index === 4 ? packedBackstab : 0))),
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
    CURRENT_AID: 0xd0302000 | 0,
    AID: 0xd0302000 | 0,
    NPC_AI_DATA: 31,
    HP_ADJ: 2,
    CRITTER_STAT_BASE_IDX: integers(npcStats),
    CRITTER_EFFECTS_IDX: integers([82, 68]),
    CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
  })
  const mobile = sourceObject(16, 'mobile', {
    LOCATION: { kind: 'int64', low: 90219, high: 84164 },
    HP_DAMAGE: 3,
    ...(initialNpcOverlay
      ? {
          OVERLAY_FORE:
            initialNpcOverlay === 'null'
              ? null
              : integers([initialNpcOverlay === 'zero' ? 0 : 23, ...Array(6).fill(0xffffffff)]),
        }
      : {}),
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
  const sogg = sourceObject(16, 'mobile', { LOCATION: { kind: 'int64', low: 90219, high: 84172 } }, 17256, SOGG)
  const registry = [
    {
      sourcePath: '16086.json',
      mapId: MAP,
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: player.serializedId,
    },
    {
      sourcePath: NPC_PATH,
      mapId: MAP,
      type: 'Npc',
      prototype: 17190,
      role: 'source',
      originalId: mobile.serializedId,
    },
    { sourcePath: SOGG_PATH, mapId: MAP, type: 'Npc', prototype: 17256, role: 'source', originalId: sogg.serializedId },
  ]
  const output = api.converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-resource-source-v1',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: MAP, record: player, prototype: player },
      { sourcePath: NPC_PATH, mapId: MAP, record: mobile, prototype },
      { sourcePath: SOGG_PATH, mapId: MAP, record: sogg, prototype: soggPrototype },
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
  return {
    player,
    prototype,
    mobile,
    soggPrototype,
    sogg,
    output,
    world,
    value: api.social.readOriginalSocialCatalog(output.bytes, output.descriptor, world),
  }
}

const hash = (bytes: Uint8Array | string) => require('node:crypto').createHash('sha256').update(bytes).digest('hex')
async function campaignContent(source: ReturnType<typeof catalog>) {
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
    difficulty: 1,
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
    difficulty: 1,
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
    initialNpcOverlay?: 'null' | 'zero' | 'occupied'
    sourcePool?: boolean
    deferBackend?: boolean
    restoreBindings?: boolean
    ownedRegistry?: boolean
    timedSpell?: boolean
  } = {},
) {
  const source = catalog(options.packedBackstab, options.initialNpcOverlay),
    prototypes = new Map([
      [16086, source.player],
      [17190, source.prototype],
      [17256, source.soggPrototype],
    ]),
    mes = new Map([
      ['art/unique_npc/unique_npc.mes', new Map(Array.from({ length: 40 }, (_, index) => [index, 'fixture' + index]))],
    ]),
    resolveArt = (raw: number) => api.formats.resolveOriginalVisualArt(raw, { mes, missingArt: Buffer.alloc(332) }),
    props = Buffer.alloc(24),
    words = (rows: readonly number[]) => {
      const bytes = Buffer.alloc(rows.length * 4)
      rows.forEach((v, i) => bytes.writeUInt32LE(v >>> 0, i * 4))
      return bytes
    }
  props.writeBigInt64LE(90240n, 8)
  props.writeBigInt64LE(84224n, 16)
  const tileAid = api.formats.encodeOriginalGroundArtId({
      type: 0,
      base: 0,
      transition: 0,
      points: 15,
      random: 0,
      outdoor: 1,
      flippableBase: 1,
      flippableTransition: 1,
      palette: 0,
      opaque: 0,
      flip: 0,
    }),
    sector = {
      sourceEntry: `owned/maps/${MAP}/${1409n + (1315n << 26n)}.sec`,
      bytes: Buffer.concat([words([0]), words(Array(4096).fill(tileAid)), words([1, 0xaa0000]), words([0])]),
    },
    aggregate = {
      sourceEntry: `owned/maps/${api.originalMobileAggregateBasename(MAP)}`,
      bytes: Buffer.concat([
        Buffer.alloc(16),
        api.objects.encodeOriginalObject(source.mobile),
        api.objects.encodeOriginalObject(source.sogg),
      ]),
    },
    output = api.writer.prepareOriginalNativeAggregateRegion({
      sourceProfile: 'independently-authored-source-salve',
      mapName: MAP,
      registry: api.parseOriginalMapList(`{5000}{${MAP},2,1,Type:START_MAP}`, 'owned/rules/MapList.mes'),
      propertiesSource: { sourceEntry: `owned/maps/${MAP}/map.prp`, bytes: props },
      sectorSources: [sector],
      aggregateSource: aggregate,
      prototypes,
      loadedSectorRegion: { x: 1315, y: 1409, width: 1, height: 1 },
      startLocation: [84163, 90219],
      tileNames: api.formats.parseOriginalTileNames('{0}{aaa/n 0}'),
      facadeNames: api.formats.parseOriginalFacadeNames('{0}{FixtureFacade}'),
      resolveArt,
    }),
    files = new Map<string, Buffer>([...output.files].map(([name, bytes]: any) => [name, Buffer.from(bytes)])),
    put = (name: string, value: unknown) => {
      const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
      files.set(name, bytes)
      return { path: name, sha256: hash(bytes) }
    },
    pcDoc = api.formats.projectOriginalEntity(source.player, source.player, {
      mapName: MAP,
      resolveArt: (raw: number) => resolveArt(raw).visual,
      prototype: true,
    }).document
  pcDoc.Critter.progressionSupported = true // explicit neutral-PC ledger policy, no Combat/Skills declaration
  const pcRef = put('Prototypes/Pc/16086.json', pcDoc),
    pcInstance = {
      Base: { prototype: 16086, location: [84163, 90219] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
    },
    controlledRef = put('16086.json', pcInstance)
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(name: string) {
          const bytes = files.get(name)
          return bytes && JSON.parse(bytes.toString())
        },
      },
    })
  for (const row of output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  await manager.loadPrototype('16086', pcRef.path)
  const tileCache = new Map<string, object>(),
    map: any = {
      id: MAP,
      width: 1316,
      height: 1410,
      entityManager: manager,
      loadedSectorRegion: output.groundCensus.loadedSectorRegion,
      getTile(x: number, y: number) {
        const key = `${x},${y}`
        if (!tileCache.has(key)) tileCache.set(key, { type: 'Grass' })
        return tileCache.get(key)
      },
      world: { events },
      engine: { events },
    },
    maps = new Map([[MAP, map]]),
    entries: any[] = []
  for (const [index, row] of output.entities.entities.entries()) {
    const actor = await manager.newEntity('source:' + index, JSON.parse(files.get(row.relativePath)!.toString()))
    actor.sourcePath = row.relativePath
    actor.map = map
    entries.push({ entity: actor, role: 'source' })
  }
  const player = await manager.newEntity('0', pcInstance)
  player.sourcePath = '16086.json'
  player.map = map
  api.bindAuthorityWorld(maps, map)
  if (options.ownedRegistry) manager.enableAuthorityRegistry()
  const npc = entries.find(row => row.entity.sourcePath === NPC_PATH)?.entity,
    sogg = entries.find(row => row.entity.sourcePath === SOGG_PATH)?.entity
  assert.equal(!!npc && !!sogg, true, 'native region selected both genuine source NPC allocations')
  const rawInputs = [
      sector,
      aggregate,
      ...[source.prototype, source.soggPrototype].map(record => ({
        sourceEntry: record.sourceEntry,
        bytes: api.objects.encodeOriginalObject(record),
      })),
    ],
    groundDescriptor = {
      format: 'openarcanum-original-ground-sources',
      version: 2,
      maps: [
        {
          mapId: MAP,
          census: put(`${MAP}/OriginalGroundCensus.json`, output.groundCensus),
          sources: rawInputs.map((row, index) => ({
            ...put(`source/ground/${index}.bin`, row.bytes),
            sourceEntry: row.sourceEntry,
          })),
        },
      ],
    },
    sources = await api.loadOriginalGroundSources(groundDescriptor, {
      world: () => entries,
      region: (id: string) => (id === MAP ? output.groundCensus.loadedSectorRegion : null),
      async readBytes(name: string) {
        return files.get(name)
      },
      async readJson(name: string) {
        const bytes = files.get(name)
        return bytes && JSON.parse(bytes.toString())
      },
    }),
    baseline = api.captureOriginalGroundReferences(
      sources,
      manager,
      entries.map(row => row.entity),
    ),
    initial = api.captureOriginalRuntimeReferences(
      sources,
      baseline,
      manager,
      entries.map(row => row.entity),
    ),
    initialRows = api.captureOriginalRuntimeInitialRows(initial),
    history = api.captureOriginalSourceHistory(sources, initialRows, manager),
    initialWorld = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player,
      sourceRows: initialRows,
      modernInitial: [],
      contentIdentity: 'a'.repeat(64),
    }),
    references = new api.References({
      manager,
      maps,
      universe: api.captureAuthorityReferenceUniverse({ initial: initialWorld }),
      initialRows,
      sourceHistory: history,
      namespace: '7'.repeat(32),
      contentIdentity: 'a'.repeat(64),
      currentMap: () => ({ mapId: MAP, nativeMapId: 1 }),
    }),
    pose = { mapId: MAP, location: [84163, 90219] },
    order = new api.Ground({
      manager,
      maps,
      references,
      history,
      initialRows,
      modernInsertions: [{ actor: player, loaded: pose, find: { mapId: MAP, sector: [1315, 1409] } }],
    }),
    scripts = await api.Scripts.load({ map, player, dataPath: '.', descriptor: null, bindings: null, effects() {} }),
    engine = scripts.engine,
    progression = new api.Progression(player, {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
    })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const content = await campaignContent(source),
    campaign = new api.Campaign(content),
    readCampaignPlayer = api.Campaign.prototype.player
  progression.bindOriginalQuests(Object.fromEntries(content.quests.map((row: any) => [row.id, row.experience])), () =>
    readCampaignPlayer
      .call(campaign, player.id)
      .quests.filter((row: any) => row.rewarded)
      .map((row: any) => row.id),
  )
  const ownership = new api.Ownership(map, player),
    published: any[] = [],
    services: any = {
      dateTime: () => ({ days: 0, milliseconds: 0 }),
      awardQuestExperience() {
        throw Error('XP unsupported')
      },
      adjustAlignment() {
        throw Error('alignment unsupported')
      },
      trainingChanged() {},
      notify() {
        throw Error('notify unsupported')
      },
    }
  let social: any
  engine.host.finalizeDraft = (draft: any) => {
    ownership.finalizeDraft(draft)
    resources.finalizeDraft(draft)
    social.finalizeDraft(draft)
    campaign.finalizeDraft(draft)
    progression.finalizeDraft(draft)
  }
  services.effectiveBasicSkill = (id: string, skill: number, packed: number, draft: any) =>
    api.originalCampaignBasicSkill(content, id, skill, packed, social.campaignPrimaryStats(draft))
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
    npcName: () => 'Fixture source',
    prepareFollowers() {
      throw Error('followers unsupported')
    },
  })
  social.bindScriptEngine(engine)
  const resources = new api.Resources({
      map,
      player,
      progression,
      ownedRules: null,
      retail: { catalog: source.value, actorIds: ['0', NPC_PATH], realtime: true },
      assertDraft: (draft: any) => engine.assertDraft(draft),
      publishVitals(rows: any[]) {
        published.push(...rows)
      },
    }),
    pcSource = {
      ...put('source/16086.pro', api.objects.encodeOriginalObject(source.player)),
      sourceEntry: source.player.sourceEntry,
    },
    extra = await api.loadOriginalObjectLightContent(
      {
        format: 'openarcanum-original-object-lights',
        version: 1,
        profile: 'native-object-light-fields-v1',
        sectors: [],
        art: null,
        prototypes: [{ source: pcSource, converted: pcRef }],
        owners: [
          {
            mapId: MAP,
            sourcePath: '16086.json',
            kind: 'controlled-prototype',
            source: { kind: 'prototype', prototypeId: 16086 },
            converted: controlledRef,
          },
        ],
      },
      { readBytes: async (name: string) => files.get(name) },
    ),
    lightContent = api.captureOriginalObjectLightContent(sources, extra),
    seeds = new api.Seeds({ content: lightContent, manager, maps, references, sourceRows: initialRows }),
    lights = new api.ObjectLights({ manager, maps, player, scripts, content: lightContent, initializeOwners: false })
  const mint = (registration?: any) =>
      api.captureAuthorityReferenceUniverse({ initial: initialWorld, ...(registration ? { registration } : {}) }),
    population = (reference: any, draft?: any) => {
      const rows = api.readAuthorityRuntimeReferenceCandidate(
          reference.allocations,
          references,
          manager,
          manager.entities,
        ),
        active = rows.filter((row: any) => row.row.active && row.actor),
        bindings = active.map((row: any) => ({
          actor: row.actor,
          seed: seeds.capture(row.actor, { allocations: reference.allocations, registry: manager.entities }),
          initialRenderWord: 0,
          mapId: row.actor.map.id,
          location: [row.actor.base.location.x, row.actor.base.location.y],
          offset: [row.actor.base.offset.x, row.actor.base.offset.y],
        })),
        existing = new Set(lights.snapshot().owners.map((row: any) => row.sourcePath)),
        operations = bindings
          .filter((row: any) => !existing.has(row.actor.sourcePath))
          .map((row: any) => ({ kind: 'admit', actor: row.actor }))
      return lights.preparePopulation({
        references,
        allocations: reference.allocations,
        registry: manager.entities,
        bindings,
        operations,
        ...(draft ? { draft } : {}),
      })
    }
  const links = (reference: any) => {
    const token = {}
    order.begin(token, reference.allocations, manager.entities)
    return order.prepare(token)
  }
  const reference = references.prepareUniverse(manager.entities, mint()),
    initialLights = api.prepareAuthorityWorldCommit([reference, links(reference), population(reference)])
  initialLights.preflightApply()
  initialLights.apply()
  initialLights.publish()
  initialLights.discard()
  const refresh = lights.prepareRefresh(player)
  refresh.preflightApply()
  refresh.apply()
  refresh.publish()
  refresh.discard()
  const aid = new api.Aid({
      manager,
      map,
      player,
      scripts,
      resources,
      content: lightContent,
      ...(options.restoreBindings ? { target: npc } : {}),
    }),
    modifiers = new api.Modifiers({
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
    }),
    doors = new api.Doors(map),
    admission = new api.AdmissionWorld({
      manager,
      map,
      player,
      scripts,
      references,
      order,
      history,
      initialRows,
      resources,
      doors,
      geometry: { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 90240n, y: 84224n }, zoom: 1 },
    }),
    ef = createSpellEyeCandyFixture({ castingEntries: true, timed: options.timedSpell }),
    eyeContent = await api.loadOriginalSpellEyeCandyContent(ef.document, ef.reader),
    poolOptions = {
      map,
      actors: [
        { id: '0', entity: player },
        { id: NPC_PATH, entity: npc },
      ],
      spell: eyeContent,
      epoch: () => 1,
      assertDraft: (draft: any) => engine.assertDraft(draft),
    },
    pool = new api.EyeCandyPool({
      ...poolOptions,
      ...(options.sourcePool === false ? {} : { originalEmptyOverlays: lightContent }),
    }),
    retired: number[] = [],
    backendOptions = {
      manager,
      map,
      maps,
      player,
      target: npc,
      scripts,
      resources,
      ownership,
      catalog: source.value,
      social,
      modifiers,
      currentAid: aid,
      admission,
      lightContent,
      overlayLights: lights,
      overlayPool: pool,
      eyeCandyContent: eyeContent,
      realtime: true,
      retired(_parent: any, _target: any, id: number) {
        retired.push(id)
      },
    },
    backend = options.deferBackend ? null : new api.Backend(backendOptions)
  let lateFault = false
  engine.host.prepareFinalizedWorld = (draft: any) => {
    const participants: any[] = []
    if (lights.hasOverlayLightOperations(draft)) {
      const reference = references.prepareUniverse(manager.entities, mint())
      participants.push(reference, links(reference), population(reference, draft))
    }
    if (lateFault)
      participants.push({
        preflightApply() {},
        apply() {
          throw Error('late genuine source backend fault')
        },
        preflightRollback() {},
        rollback() {},
        publish() {},
        discard() {},
      })
    return participants.length ? api.prepareAuthorityWorldCommit(participants) : undefined
  }
  const q: any = {
    manager,
    map,
    maps,
    player,
    npc,
    sogg,
    references,
    mint,
    resources,
    ownership,
    progression,
    social,
    campaign,
    source,
    content,
    services,
    engine,
    scripts,
    backend,
    backendOptions,
    aid,
    modifiers,
    lights,
    lightContent,
    pool,
    poolOptions,
    eyeContent,
    admission,
    published,
    retired,
    sources,
    extra,
    prepare: (action: (draft: any) => void) => engine.prepareDraft(action),
    fault(value = true) {
      lateFault = value
    },
    events: () => pool.drain({ epoch: 1, revision: 1, mapId: MAP }),
    close() {
      backend?.dispose()
      aid.dispose()
      modifiers.dispose()
      pool.clear()
      lights.dispose()
      seeds.dispose()
      admission.dispose()
      scripts.dispose()
      resources.clear()
      campaign.dispose()
      order.dispose()
      references.dispose()
      initialWorld.dispose()
      history.dispose()
      initial.dispose()
      baseline.dispose()
      eyeContent.dispose()
      ef.files.clear()
      files.clear()
      for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
      events.removeAllListeners()
    },
  }
  t.after(() => q.close())
  return q
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('source backend composes real admission, current AID, Campaign, source Heal and902 without owned Combat', async t => {
  const f = await fixture(t)
  assert.equal(f.npc.sourcePath, api.ORIGINAL_SALVE_17190_TARGET)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).profile, 'original-npc82-68')
  assert.equal(f.progression.effectiveSkill('backstab'), null)
  f.pool.assertOriginalEmptyOverlays(f.lightContent)
  for (const id of ['16086.json', NPC_PATH])
    assert.equal(
      [
        ...f.lightContent.owner(id).overlays.words.fore,
        ...f.lightContent.owner(id).overlays.words.back,
        ...f.lightContent.owner(id).overlays.words.underlay,
      ].every((word: number) => word === 0xffffffff),
      true,
      'source7/7/4 words are explicitly empty',
    )
  assert.equal(f.player.critter.combatSupported, undefined, 'source projection carries no owned Combat opt-in')
  assert.deepEqual(f.backend.readUseEligibility(f.npc), { ready: true })
  assert.equal(f.backend.turnBased(), false)
  const input = { parent: f.player, target: f.npc }
  let draft: any
  const tx = f.prepare((d: any) => {
    draft = d
    assert.equal(
      f.resources.readResources(NPC_PATH, d).hitPoints,
      55,
      'a genuine Resource participant is already earlier in this draft',
    )
    f.backend.assertUseReady(f.npc, d)
    assert.equal(f.backend.initialTurnAllows(input, d), true)
    assert.equal(f.backend.initialRangeAllows(input, 10, d), true)
    assert.equal(f.backend.initialRayAllows(input, d), true)
    assert.equal(f.backend.isProne(f.player, d), false)
    assert.equal(f.backend.isConcealed(f.player, d), false)
    assert.equal(f.backend.spendActionPoints(f.player, 4, d), true)
    const facts = f.backend.facts(d)
    assert.equal(facts.hitPointDamage(f.npc), 3)
    f.backend.heal(f.npc, 20, f.player, d)
    assert.equal(facts.hitPointDamage(f.npc), 0)
    f.backend.playSpellEyeCandy(f.npc, 150, 2, d)
    f.backend.notifyRetired(f.player, f.npc, 7, d)
  })
  assert.throws(() => f.engine.assertDraft(draft), /active draft/)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  assert.equal(f.events().length, 0)
  commit(tx)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
  assert.equal(f.npc.base.health.damage, 3)
  assert.equal(f.published.length, 1)
  assert.deepEqual(f.retired, [7])
  const rows = f.events()
  assert.equal(rows.length, 1)
  assert.deepEqual([rows[0].namespace, rows[0].event.definitionId, rows[0].event.actorId], ['spell', 902, NPC_PATH])
  assert.equal(
    f.backend.readUseEligibility(f.npc).ready,
    false,
    'a healed target no longer advertises injury treatment',
  )
})
test('source pre-use readiness alone commits a clean transaction without healing or publishing effects', async t => {
  const f = await fixture(t)
  let draft: any
  const tx = f.prepare((value: any) => {
    draft = value
    f.backend.assertUseReady(f.npc, value)
  })
  assert.throws(() => f.engine.assertDraft(draft), /active draft/)
  commit(tx)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  assert.equal(f.published.length, 0)
  assert.equal(f.events().length, 0)
  assert.equal(f.retired.length, 0)
  assert.deepEqual(f.backend.readUseEligibility(f.npc), { ready: true })
})
test('full-health eligibility is specific to explicit Invigorator content and preserves Salve injury checks', async t => {
  const f = await fixture(t, { timedSpell: true })
  commit(f.prepare((draft: any) => f.backend.heal(f.npc, 20, f.player, draft)))
  assert.equal(f.backend.readUseEligibility(f.npc, 150).ready, false)
  assert.deepEqual(f.backend.readUseEligibility(f.npc, 189), { ready: true })
  commit(f.prepare((draft: any) => f.backend.assertUseReady(f.npc, draft, 189)))
  assert.throws(() => f.prepare((draft: any) => f.backend.assertUseReady(f.npc, draft, 150)), /wounded/)
  assert.equal(f.backend.readUseEligibility(f.npc, 190).ready, false)
})
test('legacy spell content never grants Invigorator readiness even for an injured target', async t => {
  const f = await fixture(t)
  assert.deepEqual(f.backend.readUseEligibility(f.npc, 150), { ready: true })
  assert.equal(f.backend.readUseEligibility(f.npc, 189).ready, false)
  assert.throws(
    () => f.prepare((draft: any) => f.backend.assertUseReady(f.npc, draft, 189)),
    /absent from the explicit content profile/,
  )
})
test('genuine source slot0 cancellation is reversible and a late world fault emits no Heal or902', async t => {
  const f = await fixture(t),
    before = JSON.stringify({ resources: f.resources.snapshot(), lights: f.lights.snapshot() })
  const pc = f.lights.snapshot().owners.find((row: any) => row.sourcePath === '16086.json')
  assert.equal(pc.state.fields[1].aid, 0)
  assert.equal(pc.state.fields[1].flags, 0x24)
  f.fault()
  const tx = f.prepare((draft: any) => {
    f.backend.assertUseReady(f.npc, draft)
    f.backend.heal(f.npc, 20, f.player, draft)
    f.backend.playSpellEyeCandy(f.npc, 150, 2, draft)
    f.backend.removeOverlay(f.player, 6, 0, draft)
    f.backend.removeLight(f.player, 0, draft)
  })
  assert.throws(() => tx.commit(), /late genuine source backend fault/)
  assert.equal(JSON.stringify({ resources: f.resources.snapshot(), lights: f.lights.snapshot() }), before)
  assert.equal(f.published.length, 0)
  assert.equal(f.events().length, 0)
  f.fault(false)
  const clear = f.prepare((draft: any) => {
    f.backend.removeOverlay(f.player, 6, 0, draft)
    f.backend.removeLight(f.player, 0, draft)
  })
  commit(clear)
  const after = f.lights.snapshot().owners.find((row: any) => row.sourcePath === '16086.json')
  assert.equal(after.state.fields[1].aid, 0xffffffff)
  assert.equal(after.state.nodes[1], null)
})
test('source ready checks reject genuine nonzero Backstab and selected world or cleanup owner substitution', async t => {
  const skilled = await fixture(t, { packedBackstab: 1 })
  assert.equal(skilled.backend.readUseEligibility(skilled.npc).ready, false)
  const f = await fixture(t),
    other = await fixture(t),
    foreignPool = new api.EyeCandyPool({
      map: other.map,
      actors: [
        { id: '0', entity: other.player },
        { id: NPC_PATH, entity: other.npc },
      ],
      spell: f.eyeContent,
      epoch: () => 1,
      assertDraft: (draft: any) => other.engine.assertDraft(draft),
    })
  t.after(() => foreignPool.clear())
  for (const extra of [
    { admission: other.admission },
    { resources: other.resources },
    { overlayPool: foreignPool },
    { overlayLights: other.lights },
    { lightContent: { ...f.lightContent } },
    { target: f.sogg },
    { realtime: false },
  ])
    assert.throws(
      () => new api.Backend({ ...f.backendOptions, ...extra }),
      /another source world|resource owner differs|another map|another allocation|source light world|unminted|selected current source world|real-time/,
    )
  assert.throws(() => f.prepare((draft: any) => f.backend.heal(f.npc, 19, f.player, draft)), /Salve20/)
  assert.throws(
    () => f.prepare((draft: any) => f.backend.removeOverlay(f.player, 8, 0, draft)),
    /underlay fields/,
    'unsupported underlay storage is never treated as empty',
  )
})
test('source selector drift and genuine Resource restore revoke the constructor lifetime before effects', async t => {
  const f = await fixture(t),
    before = f.resources.readCurrent(NPC_PATH).hitPoints
  f.player.visual.classes.current.rawId ^= 64
  assert.throws(() => f.backend.validate(), /descriptor changed/)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, before)
  const fresh = await fixture(t),
    restore = fresh.resources.prepareRestore(fresh.resources.snapshot(), 0)
  restore.apply()
  assert.throws(() => fresh.backend.validate(), /resource epoch|restor/)
  restore.rollback()
  restore.discard()
  fresh.backend.dispose()
  assert.throws(() => fresh.backend.validate(), /disposed/)
})

test('a genuine progression provider committing canonical source HP during a readiness read rejects the stale prefix', async t => {
  const f = await fixture(t),
    heal = f.prepare((draft: any) => {
      f.resources.healHp(NPC_PATH, 20, draft)
    }),
    read = f.progression.stateForDraft.bind(f.progression)
  let armed = true,
    mutated = false
  f.progression.stateForDraft = (draft: any) => {
    const value = read(draft)
    if (armed) {
      armed = false
      heal.commit()
      heal.flushEffects()
      mutated = true
    }
    return value
  }
  assert.throws(() => f.backend.readUseEligibility(f.npc), /committed resource prefix changed/)
  assert.equal(mutated, true, 'the genuine canonical provider committed an actual HP mutation')
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 58)
  assert.equal(heal.publicationErrors.length, 0)
  f.progression.stateForDraft = read
  assert.equal(f.backend.readUseEligibility(f.npc).ready, false)
})

test('another genuine same-world Campaign and Social pair cannot provide this backend Backstab permission', async t => {
  const f = await fixture(t),
    campaign = new api.Campaign(f.content),
    services = { ...f.services },
    social = new api.Social({
      map: f.map,
      player: f.player,
      catalog: f.source.value,
      progression: f.progression,
      campaign,
      campaignServices: services,
      targetIds: [SOGG_PATH],
      clockMs: () => f.engine.clockMs,
      areaId: () => 1,
      npcName: () => 'Other source ledger',
      prepareFollowers() {
        throw Error('followers unsupported')
      },
    })
  social.bindScriptEngine(f.engine)
  const modifiers = new api.Modifiers({
    manager: f.manager,
    map: f.map,
    player: f.player,
    engine: f.engine,
    resources: f.resources,
    progression: f.progression,
    social,
    campaign,
    content: f.content,
    catalog: f.source.value,
  })
  try {
    assert.deepEqual(modifiers.readCurrent(f.player, f.npc), { flags: 0 })
    assert.throws(() => new api.Backend({ ...f.backendOptions, modifiers }), /another source owner composition/)
  } finally {
    modifiers.dispose()
    campaign.dispose()
  }
})

test('source backend rejects the default authored-empty pool even when its actors and spell catalog match', async t => {
  const f = await fixture(t, { sourcePool: false, deferBackend: true })
  assert.throws(() => new api.Backend(f.backendOptions), /initial source overlay content belongs to another policy/)
  const paired = new api.EyeCandyPool({ ...f.poolOptions, originalEmptyOverlays: f.lightContent })
  t.after(() => paired.clear())
  const backend = new api.Backend({ ...f.backendOptions, overlayPool: paired })
  t.after(() => backend.dispose())
  backend.validate()
  assert.deepEqual(backend.readUseEligibility(f.npc), { ready: true })
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  assert.equal(paired.drain({ epoch: 1, revision: 1, mapId: MAP }).length, 0)
})

test('source backend cannot replace explicit initial source emptiness with a null zero or occupied MOB field', async t => {
  for (const initialNpcOverlay of ['null', 'zero', 'occupied'] as const) {
    const f = await fixture(t, { initialNpcOverlay, sourcePool: false, deferBackend: true }),
      owner = f.lightContent.owner(NPC_PATH)
    assert.equal(owner.join, 'verified-ground-source')
    assert.equal(owner.overlays.words.fore[0], initialNpcOverlay === 'occupied' ? 23 : 0)
    assert.equal(
      owner.overlays.envelope.fields.OVERLAY_FORE.own.present,
      true,
      'actual encoded MOB field overrides empty native PRO',
    )
    assert.throws(
      () => new api.EyeCandyPool({ ...f.poolOptions, originalEmptyOverlays: f.lightContent }),
      /initial source overlay words are not explicitly empty/,
    )
    assert.throws(() => new api.Backend(f.backendOptions), /initial source overlay content belongs to another policy/)
    assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
    assert.equal(f.events().length, 0)
  }
})

test('source backend rechecks the exact initial overlay content policy and pool teardown', async t => {
  const f = await fixture(t),
    sameSources = api.captureOriginalObjectLightContent(f.sources, f.extra)
  assert.equal(
    sameSources.identity,
    f.lightContent.identity,
    'same raw documents do not replace the admitted policy object',
  )
  assert.equal(sameSources === f.lightContent, false)
  const alternate = new api.EyeCandyPool({ ...f.poolOptions, originalEmptyOverlays: sameSources })
  t.after(() => alternate.clear())
  assert.throws(
    () => new api.Backend({ ...f.backendOptions, overlayPool: alternate }),
    /initial source overlay content belongs to another policy/,
  )
  f.backend.validate()
  f.pool.clear()
  assert.throws(() => f.backend.validate(), /retired/)
  assert.equal(f.resources.readCurrent(NPC_PATH).hitPoints, 55)
  assert.equal(f.published.length, 0)
})

test('genuine providers cannot reenter source Backend or modifier binding preparation and installed transitions', async t => {
  const f = await fixture(t, { restoreBindings: true }),
    registration = f.manager.prepareStagedEntities([]),
    resources = f.resources.prepareRestore(f.resources.snapshot(), 0),
    references = f.references.prepareRestore(
      f.references.snapshot(),
      registration.entityRegistry,
      f.mint(registration),
      registration,
    ),
    generation = new api.SourceRestore({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      preparedResources: resources,
      references: f.references,
      allocations: references.allocations,
      registry: registration.entityRegistry,
      registration,
      scripts: f.scripts,
    }),
    original = f.progression.stateForDraft.bind(f.progression)
  let armed = false,
    attempts = 0,
    kind: 'backend' | 'modifier' = 'backend'
  f.progression.stateForDraft = (draft: any) => {
    const state = original(draft)
    if (armed) {
      armed = false
      attempts++
      assert.throws(
        () =>
          kind === 'backend'
            ? f.backend.prepareRestoreBinding(generation)
            : f.modifiers.prepareRestoreBinding(generation, f.npc, f.scripts),
        /outstanding|quiescent/,
      )
    }
    return state
  }
  armed = true
  const backend = f.backend.prepareRestoreBinding(generation)
  assert.equal(attempts, 1)
  backend.discard()
  f.backend.validate()
  kind = 'modifier'
  armed = true
  const modifier = f.modifiers.prepareRestoreBinding(generation, f.npc, f.scripts)
  assert.equal(attempts, 2)
  modifier.discard()
  f.backend.validate()
  f.progression.stateForDraft = original
  references.discard()
  resources.discard()
  registration.rollback()
  generation.discard()
  // Each selected installed binding is real. The existing source light/pool
  // owners stay untouched and are reviewed after genuine outer undo restores
  // their original reference/registry context; no Pool restore is claimed here.
  for (const selected of ['backend', 'modifier'] as const) {
    const registration = f.manager.prepareStagedEntities([]),
      resources = f.resources.prepareRestore(f.resources.snapshot(), 0),
      references = f.references.prepareRestore(
        f.references.snapshot(),
        registration.entityRegistry,
        f.mint(registration),
        registration,
      ),
      generation = new api.SourceRestore({
        manager: f.manager,
        map: f.map,
        player: f.player,
        target: f.npc,
        resources: f.resources,
        preparedResources: resources,
        references: f.references,
        allocations: references.allocations,
        registry: registration.entityRegistry,
        registration,
        scripts: f.scripts,
      }),
      binding =
        selected === 'backend'
          ? f.backend.prepareRestoreBinding(generation)
          : f.modifiers.prepareRestoreBinding(generation, f.npc, f.scripts)
    resources.preflightApply()
    references.preflightApply()
    generation.preflightApply()
    binding.preflightApply()
    registration.preflight()
    registration.apply()
    resources.apply()
    references.apply()
    generation.apply()
    const review = f.manager.assertStagedRegistration.bind(f.manager)
    let nested = 0
    f.manager.assertStagedRegistration = (candidate: any) => {
      review(candidate)
      nested++
      assert.throws(() => binding.discard(), /nonreentrant/)
      assert.throws(() => binding.rollback(), /nonreentrant/)
      assert.throws(() => (selected === 'backend' ? f.backend.dispose() : f.modifiers.dispose()), /nonreentrant/)
    }
    try {
      binding.apply()
      assert.equal(nested > 0, true, 'actual installed provider reached the owner dispatch and all child review phases')
    } finally {
      f.manager.assertStagedRegistration = review
    }
    binding.preflightRollback()
    generation.preflightRollback()
    binding.rollback()
    generation.rollback()
    binding.discard()
    generation.discard()
    assert.throws(() => f.backend.validate(), /restore|descriptor changed|binding/)
    references.rollback()
    resources.rollback()
    registration.rollback()
    binding.rollbackComplete()
    generation.rollbackComplete()
    binding.discard()
    generation.discard()
    references.discard()
    resources.discard()
    f.backend.validate()
    assert.deepEqual(api.readAuthorityOriginalSpellHealModifiers(f.modifiers, f.player, f.npc), { flags: 0 })
  }
})

test('sealed Source restore and Heal modifier bindings preserve exact getter plus before candidate and undone membership', async t => {
  const f = await fixture(t, { restoreBindings: true, deferBackend: true, ownedRegistry: true }),
    before = f.manager.entities,
    descriptor = Object.getOwnPropertyDescriptor(f.manager, 'entities')!,
    revision = f.manager.registryRevision,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    resources = f.resources.prepareRestore(f.resources.snapshot(), 0),
    references = f.references.prepareRestore(f.references.snapshot(), registry, f.mint(registration), registration),
    expected = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      scripts: f.scripts,
    },
    generation = new api.SourceRestore({
      ...expected,
      preparedResources: resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
    }),
    binding = f.modifiers.prepareRestoreBinding(generation, f.npc, f.scripts)
  assert.equal(before instanceof Map, false)
  assert.equal(registry instanceof Map, false)
  assert.equal(registry === before, false)
  assert.equal(Object.hasOwn(descriptor, 'value'), false)
  assert.equal(typeof descriptor.get, 'function')
  assert.equal(generation.reading(expected, 'before').beforeRegistry === before, true)
  const get = Object.getOwnPropertyDescriptor(f.manager.prototypes, 'get'),
    sourcePath = Object.getOwnPropertyDescriptor(f.player, 'sourcePath')!
  let getters = 0
  try {
    Object.defineProperty(f.manager.prototypes, 'get', {
      get() {
        getters++
        throw Error('unknown prototype get')
      },
      configurable: true,
    })
    assert.throws(() => generation.preflightApply(), /captured source binding edge changed/)
    assert.equal(getters, 0)
  } finally {
    if (get) Object.defineProperty(f.manager.prototypes, 'get', get)
    else Reflect.deleteProperty(f.manager.prototypes, 'get')
  }
  try {
    Object.defineProperty(f.player, 'sourcePath', { ...sourcePath, value: 'changed-source-player' })
    assert.throws(() => generation.preflightApply(), /captured source binding edge changed/)
  } finally {
    Object.defineProperty(f.player, 'sourcePath', sourcePath)
  }
  resources.preflightApply()
  references.preflightApply()
  generation.preflightApply()
  binding.preflightApply()
  registration.preflight()
  registration.apply()
  resources.apply()
  references.apply()
  generation.apply()
  binding.apply()
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.manager.registryRevision, revision + 1)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.manager, 'entities'), descriptor)
  assert.equal(generation.reading(expected, 'installed').registry === registry, true)
  binding.preflightRollback()
  generation.preflightRollback()
  binding.rollback()
  generation.rollback()
  assert.throws(
    () => api.readAuthorityOriginalSpellHealModifiers(f.modifiers, f.player, f.npc),
    /restore|rollback completion/,
  )
  references.rollback()
  resources.rollback()
  registration.rollback()
  binding.rollbackComplete()
  generation.rollbackComplete()
  assert.equal(f.manager.entities === before, true)
  assert.equal(f.manager.registryRevision, revision + 2)
  assert.deepEqual(Object.getOwnPropertyDescriptor(f.manager, 'entities'), descriptor)
  assert.equal(generation.reading(expected, 'rollback-complete').beforeRegistry === before, true)
  assert.deepEqual(api.readAuthorityOriginalSpellHealModifiers(f.modifiers, f.player, f.npc), { flags: 0 })
  binding.discard()
  generation.discard()
  references.discard()
  resources.discard()
})
