// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored version119 source records and SEC bytes; no retail data.
import type * as Objects from '../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type { AuthorityEntity, AuthorityMap } from '../dist-types/server/authority/AuthorityTypes'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
import type { CharacterSkillsState } from '../dist-types/shared/character/CharacterSkills'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: {
  objects: typeof Objects
  converter: typeof import('../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs')
  runtime: typeof import('../dist-types/server/dialogue/OriginalSocialCatalog')
  State: typeof import('../dist-types/server/authority/OriginalConversationState').default
  Progression: typeof import('../dist-types/server/authority/CharacterProgression').default
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
  FlagSet: typeof import('../dist-types/shared/Flags').default
  writes: typeof import('../dist-types/server/authority/InventoryOwnership').prepareOwnWrites
  parseSkills: typeof import('../dist-types/shared/character/CharacterSkills').parseCharacterSkillsRules
  captureTerrain: typeof import('../dist-types/server/authority/OriginalItemBirthTerrain').captureOriginalItemBirthTerrain
  assertSkillBaseline: typeof import('../dist-types/server/authority/OriginalCharacterSkillProfile').assertOriginalCharacterSkillBaseline
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `
    export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';
    export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts';
    export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog';
    export {default as State} from './@openarcanum/agate/src/server/authority/OriginalConversationState';
    export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression';
    export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine';
    export {default as FlagSet} from './@openarcanum/agate/src/shared/Flags';
    export {prepareOwnWrites as writes} from './@openarcanum/agate/src/server/authority/InventoryOwnership';
    export {parseCharacterSkillsRules as parseSkills} from './@openarcanum/agate/src/shared/character/CharacterSkills';
    export {captureOriginalItemBirthTerrain as captureTerrain} from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain';
    export {assertOriginalCharacterSkillBaseline as assertSkillBaseline} from './@openarcanum/agate/src/server/authority/OriginalCharacterSkillProfile';
  `,
      resolveDir: root,
      sourcefile: 'original-conversation-skill-aptitude.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const resources = new Set<() => void>()
afterEach(() => {
  for (const close of resources) close()
  resources.clear()
})
const NPC_GUID = '11111111-2222-4333-8444-555555555555'
const NPC_PATH = `Owned/Sector/0/0/Npc/${NPC_GUID}.json`
const hash = (bytes: Uint8Array) => crypto.createHash('sha256').update(bytes).digest('hex')
const attributes = () => ({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
})

function objectId(tag: -1 | 1 | 2, prototype = 0): Objects.OriginalObjectId {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(tag)
  if (tag === 1) bytes.writeUInt32LE(prototype, 8)
  if (tag === 2) {
    bytes.writeUInt32LE(0x11111111, 8)
    bytes.writeUInt16LE(0x2222, 12)
    bytes.writeUInt16LE(0x4333, 14)
    Buffer.from('8444555555555555', 'hex').copy(bytes, 16)
  }
  return api.objects.decodeOriginalObjectId(bytes)
}
function integers(values: readonly number[]): Objects.OriginalSparseArray {
  const mask = Array(Math.ceil(values.length / 32)).fill(0)
  const entries = values.map((value, slot) => {
    mask[slot >>> 5] = (mask[slot >>> 5] | (2 ** (slot & 31))) >>> 0
    const bytes = Buffer.alloc(4)
    bytes.writeInt32LE(value)
    return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
  })
  return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 17, mask, entries }
}
function original(
  typeId: 15 | 16,
  storage: 'prototype' | 'mobile',
  overrides: Record<string, Objects.OriginalFieldValue>,
): Objects.OriginalObjectRecord {
  const schema = api.objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    prototype = typeId === 15 ? 16086 : 17256,
    fields: Record<string, Objects.OriginalFieldValue> = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) fields[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(fields, overrides)
  const sections = schema.sections.map(section => {
    const mask = Array(Math.ceil(section.fields.length / 32)).fill(0)
    section.fields.forEach((field, index) => {
      if (Object.hasOwn(fields, field.name)) mask[index >>> 5] = (mask[index >>> 5] | (2 ** (index & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const sourceEntry = `owned/${storage === 'prototype' ? prototype + '.pro' : NPC_GUID + '.mob'}`
  const record: Objects.OriginalObjectRecord = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type: schema.name,
    typeId,
    prototypeId: storage === 'prototype' ? objectId(-1) : objectId(1, prototype),
    serializedId: storage === 'prototype' ? objectId(1, prototype) : objectId(2),
    fieldCount: storage === 'prototype' ? null : Object.keys(fields).length,
    sections,
    fields,
    fieldSpans: {},
  }
  return api.objects.parseOriginalObject(api.objects.encodeOriginalObject(record), { storage, sourceEntry })
}
function terrain() {
  const ground = Buffer.alloc(4096 * 4)
  for (let index = 0; index < 4096; index++) ground.writeUInt32LE(0x80, index * 4)
  const sections = Buffer.alloc(8 + 4 + 12 + 24)
  sections.writeUInt32LE(1)
  sections.writeUInt32LE(0xaa0003, 4)
  // All metadata words, including the explicit signed aptitude adjustment, are0.
  const bytes = Buffer.concat([Buffer.alloc(4), ground, sections, Buffer.alloc(4)]),
    names = Buffer.from('{0}{owned 5}\n{200}{owned 5}\n')
  return api.captureTerrain({
    mapId: 'Owned',
    location: [1, 2],
    sector: { bytes, sourceEntry: 'owned/0.sec', sha256: hash(bytes) },
    tileNames: { bytes: names, sourceEntry: 'art/tile/tilename.mes', sha256: hash(names) },
  })
}
function fixture(opted = true, pcOverrides: Record<string, Objects.OriginalFieldValue> = {}) {
  const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0],
    npcStats = [...pcStats]
  npcStats[0] = 10
  npcStats[1] = 10
  npcStats[17] = 2
  npcStats[18] = 2100
  npcStats[19] = 100
  npcStats[21] = 0
  npcStats[27] = 7
  const common = {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    CRITTER_BASIC_SKILL_IDX: integers(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: integers(Array(4).fill(0)),
  }
  const pcSource = original(15, 'prototype', {
    ...common,
    NAME: 100,
    DESCRIPTION: 200,
    CRITTER_STAT_BASE_IDX: integers(pcStats),
    PC_PLAYER_NAME: { kind: 'string', text: 'Owned player', bytes: Buffer.from('Owned player').toString('hex') },
    CRITTER_EFFECTS_IDX: integers([64]),
    CRITTER_EFFECT_CAUSE_IDX: integers([0]),
    ...pcOverrides,
  })
  const prototype = original(16, 'prototype', {
    ...common,
    NAME: 300,
    DESCRIPTION: 400,
    CRITTER_STAT_BASE_IDX: integers(npcStats),
    CRITTER_FLAGS: 0x08000000,
    NPC_FLAGS: 2,
    NPC_AI_DATA: 31,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 7,
    NPC_WAIT: 2,
    CRITTER_EFFECTS_IDX: integers([82, 71]),
    CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
  })
  const mobile = original(16, 'mobile', { LOCATION: { kind: 'int64', low: 1, high: 2 } })
  const registry = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc' as const,
      prototype: 16086,
      role: 'controlled-prototype' as const,
      originalId: pcSource.serializedId,
    },
    {
      sourcePath: NPC_PATH,
      mapId: 'Owned',
      type: 'Npc' as const,
      prototype: 17256,
      role: 'source' as const,
      originalId: mobile.serializedId,
    },
  ]
  const prepared = api.converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-social-v1',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: 'Owned', record: pcSource, prototype: pcSource },
      { sourcePath: NPC_PATH, mapId: 'Owned', record: mobile, prototype },
    ],
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    },
    effectRules: {
      sourceEntry: 'owned/effect.mes',
      bytes: Buffer.from('{64}{}\n{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{82}{st +1, in -1}\n'),
    },
  })
  const catalog = api.runtime.readOriginalSocialCatalog(
    prepared.bytes,
    prepared.descriptor,
    registry.map(({ originalId, ...row }) => row),
  )
  const entities = new Map<string, AuthorityEntity>(),
    map = { id: 'Owned', entityManager: { entities } } as unknown as AuthorityMap
  const inventory = () => ({ inventory: [], inventoryIndex: 0, inventorySource: 0 })
  const player = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, flags: new api.FlagSet(), location: { x: 1, y: 2 } },
    critter: {
      ...inventory(),
      flags: new api.FlagSet(),
      progressionSupported: true,
      stats: { magicPoints: 0, techPoints: 0 },
    },
    pc: { background: 0 },
    spell: { flags: new api.FlagSet() },
    visual: { getCurrent: () => ({ armor: 'Underwear' }) },
  } as unknown as AuthorityEntity
  const npc = {
    id: NPC_GUID,
    sourcePath: NPC_PATH,
    map,
    base: { type: 'Npc', prototype: 17256, flags: new api.FlagSet(), location: { x: 1, y: 1 } },
    critter: { ...inventory(), flags: new api.FlagSet() },
    npc: { flags: new api.FlagSet() },
  } as unknown as AuthorityEntity
  entities.set(player.id, player)
  entities.set(npc.id, npc)
  const skillRules = opted
    ? api.parseSkills({
        format: 'openarcanum-character-skills',
        version: 1,
        profile: 'original-skill-points-v1',
        actorId: '16086.json',
        baseline: { points: Array(16).fill(0), technologyPoints: 0 },
      })
    : null
  const progression = new api.Progression(
    player as any,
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
  const currentTerrain = terrain(),
    callbackDrafts: (ScriptTransactionDraft | undefined)[] = []
  let engine: InstanceType<typeof api.Engine>, state: InstanceType<typeof api.State>
  state = new api.State({
    map,
    player,
    catalog,
    progression,
    targetIds: [NPC_PATH],
    clockMs: () => engine.clockMs,
    areaId: () => 1,
    npcName: () => 'Owned speaker',
    prepareFollowers: () => [],
    originalMagicTechAptitude: (_actor, script) => {
      callbackDrafts.push(script)
      return state.readReviewedNeutralMagicTechAptitude(currentTerrain, script)
    },
  })
  engine = new api.Engine({
    host: {
      getObject: id => (id === '0' ? { id, type: 'Pc' } : id === NPC_PATH ? { id, type: 'Npc' } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft: script => {
        state.finalizeDraft(script)
        progression.finalizeDraft(script)
      },
    },
    resolver: { contentIdentity: 'owned-conversation-skill-aptitude', resolve: () => undefined },
  })
  state.bindScriptEngine(engine)
  resources.add(() => engine.dispose())
  const buy = (skill: 'repair' | 'melee') => {
    const pending = api.writes(progression.skillPurchaseWrites(skill))
    pending.apply()
    progression.validateCurrent()
    return pending
  }
  const facts = () => {
    let result: ReturnType<ReturnType<typeof state.draft>['facts']>, captured: ScriptTransactionDraft
    const pending = engine.prepareDraft(script => {
      captured = script
      const social = state.draft(player, script)
      result = social.facts(NPC_PATH, 0)
      for (const participant of social.prepare()) script.enlist(participant)
    })
    pending.rollback()
    return { value: result!, captured: captured! }
  }
  const sourceTechnology = () =>
    api.runtime.originalSocialIntCell(
      api.runtime.originalSocialActor(catalog, '16086.json'),
      'CRITTER_STAT_BASE_IDX',
      23,
    )
  return { state, progression, player, catalog, engine, currentTerrain, callbackDrafts, buy, facts, sourceTechnology }
}

const baselineRules = (points = Array<number>(16).fill(0), technologyPoints = 0) =>
  api.parseSkills({
    format: 'openarcanum-character-skills',
    version: 1,
    profile: 'original-skill-points-v1',
    actorId: '16086.json',
    baseline: { points, technologyPoints },
  })!
test('source skill baseline binds all sixteen retained ranks and the separate technology stat', () => {
  const f = fixture(),
    rules = baselineRules()
  api.assertSkillBaseline(f.catalog, rules)
  for (let index = 0; index < 16; index++) {
    const ranks = Array<number>(16).fill(0)
    ranks[index] = 1
    assert.throws(() => api.assertSkillBaseline(f.catalog, baselineRules(ranks)), /baseline differs/)
  }
  assert.throws(() => api.assertSkillBaseline(f.catalog, baselineRules(undefined, 1)), /STAT_TECH_POINTS/)
  assert.throws(() => api.assertSkillBaseline(structuredClone(f.catalog), rules), /Uncaptured/)
})
test('source skill binding preserves packed training bits and requires explicit source cells', () => {
  const packed = Array<number>(12).fill(0)
  packed[11] = 0xc0
  const trained = fixture(true, { CRITTER_BASIC_SKILL_IDX: integers(packed) })
  api.assertSkillBaseline(trained.catalog, baselineRules())
  const actor = api.runtime.originalSocialActor(trained.catalog, '16086.json')
  assert.deepEqual(api.runtime.originalSocialIntCell(actor, 'CRITTER_BASIC_SKILL_IDX', 11), {
    kind: 'value',
    value: 0xc0,
  })
  for (const overrides of [
    { CRITTER_BASIC_SKILL_IDX: null },
    { CRITTER_TECH_SKILL_IDX: integers([0, 0, 0]) },
    { CRITTER_TECH_SKILL_IDX: null },
  ]) {
    const f = fixture(true, overrides)
    assert.throws(() => api.assertSkillBaseline(f.catalog, baselineRules()), /baseline differs/)
  }
})

test('unopted and zero-counter opted neutral profiles still return source-proved zero aptitude', () => {
  for (const opted of [false, true]) {
    const f = fixture(opted)
    assert.equal(f.state.readReviewedNeutralMagicTechAptitude(f.currentTerrain), 0)
    assert.equal(f.facts().value.magicTechAptitude, 0)
    assert.deepEqual(f.sourceTechnology(), { kind: 'value', value: 0 })
  }
})
test('a real tech purchase invalidates neutral-zero aptitude without mutating source or converted raw fields', () => {
  const f = fixture(),
    before = f.state.snapshot()
  f.buy('repair')
  assert.equal(f.progression.state!.skills!.technologyPoints, 1)
  assert.equal(Reflect.get(f.player.critter!, 'stats').techPoints, 0)
  assert.deepEqual(f.sourceTechnology(), { kind: 'value', value: 0 })
  assert.throws(() => f.state.readReviewedNeutralMagicTechAptitude(f.currentTerrain), /stat16\/source\/current-sector/)
  const scripts = f.engine.snapshot(),
    calls = f.callbackDrafts.length
  assert.throws(() => f.facts(), /stat16\/source\/current-sector/)
  assert.equal(f.callbackDrafts.length, calls + 1)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.deepEqual(f.state.snapshot(), before)
  assert.equal(f.progression.state!.unspentPoints, 4)
  assert.equal(f.progression.state!.skills!.technologyPoints, 1)
})
test('basic rank purchases retain neutral aptitude because they do not change raw technology points', () => {
  const f = fixture()
  f.buy('melee')
  assert.equal(f.progression.state!.skills!.technologyPoints, 0)
  assert.equal(f.state.readReviewedNeutralMagicTechAptitude(f.currentTerrain), 0)
  assert.equal(f.facts().value.magicTechAptitude, 0)
})
test('a real progression checkpoint rewind restores neutral admission and rollback restores the nonzero rejection', () => {
  const f = fixture(),
    saved = f.progression.checkpointState()!
  f.buy('repair')
  const pending = api.writes(f.progression.checkpointWrites(saved, []))
  pending.apply()
  assert.deepEqual(f.progression.checkpointState(), saved)
  assert.equal(f.state.readReviewedNeutralMagicTechAptitude(f.currentTerrain), 0)
  assert.equal(f.facts().value.magicTechAptitude, 0)
  pending.rollback()
  assert.throws(() => f.state.readReviewedNeutralMagicTechAptitude(f.currentTerrain), /stat16\/source\/current-sector/)
  const fresh = fixture()
  api.writes(fresh.progression.checkpointWrites(saved, [])).apply()
  assert.equal(fresh.state.readReviewedNeutralMagicTechAptitude(fresh.currentTerrain), 0)
})
test('invalid canonical raw technology counters and missing opted state never become a zero fallback', () => {
  for (const value of [-1, 211, 0.5, NaN, '0', undefined]) {
    const f = fixture(),
      current = f.progression.state!.skills!
    f.progression.state!.skills = { points: current.points, technologyPoints: value } as unknown as CharacterSkillsState
    assert.throws(() => f.state.readReviewedNeutralMagicTechAptitude(f.currentTerrain), {
      code: 'INVALID_CHARACTER_SKILLS',
    })
  }
  const missing = fixture()
  delete missing.progression.state!.skills
  assert.throws(() => missing.state.readReviewedNeutralMagicTechAptitude(missing.currentTerrain), {
    code: 'INVALID_CHARACTER_SKILLS',
  })
})
test('the real dialogue callback forwards its draft and aptitude inspects a genuine staged progression candidate', () => {
  const zero = fixture(),
    facts = zero.facts()
  assert.equal(zero.callbackDrafts.at(-1) === facts.captured, true)
  const f = fixture()
  f.buy('repair')
  f.progression.bindOriginalQuests({ 9: 2100 }, () => [])
  const original = f.progression.stateForDraft,
    reads: { draft: ScriptTransactionDraft | undefined; experience: number; technology: number }[] = []
  f.progression.stateForDraft = function (draft) {
    const value = original.call(this, draft)
    if (value)
      reads.push({ draft, experience: value.experiencePoints, technology: value.skills?.technologyPoints ?? -1 })
    return value
  }
  let captured: ScriptTransactionDraft | undefined
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        captured = script
        f.progression.stageOriginalQuestAwards(script, [9], [9])
        f.state.readReviewedNeutralMagicTechAptitude(f.currentTerrain, script)
      }),
    /stat16\/source\/current-sector/,
  )
  assert.equal(
    reads.some(row => row.draft === captured && row.experience === 2100 && row.technology === 1),
    true,
  )
  assert.equal(f.progression.state!.experiencePoints, 0)
  assert.equal(f.progression.state!.skills!.technologyPoints, 1)
})
module.exports = {}
