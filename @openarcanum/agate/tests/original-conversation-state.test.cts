// SPDX-License-Identifier: GPL-3.0-or-later
// Owned version119 schema fixtures; no retail objects or dialogue text.
import type * as Objects from '../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type * as Converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as Runtime from '../dist-types/server/dialogue/OriginalSocialCatalog'
import type OriginalConversationState from '../dist-types/server/authority/OriginalConversationState'
import type CharacterProgression from '../dist-types/server/authority/CharacterProgression'
import type ScriptEngine from '../dist-types/shared/scripting/ScriptEngine'
import type Flags from '../dist-types/shared/Flags'
import type { AuthorityMap, AuthorityEntity } from '../dist-types/server/authority/AuthorityTypes'
import type { DialogueEffect } from '../dist-types/server/dialogue/OriginalDialogueSyntax'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let converter: typeof Converter,
  objects: typeof Objects,
  runtime: typeof Runtime,
  State: typeof OriginalConversationState,
  Progression: typeof CharacterProgression,
  Engine: typeof ScriptEngine,
  FlagSet: typeof Flags
let writes: typeof import('../dist-types/server/authority/InventoryOwnership')['prepareOwnWrites']
let terrainApi: typeof import('../dist-types/server/authority/OriginalItemBirthTerrain')
let dialogueRuntime: typeof import('../dist-types/server/dialogue/OriginalDialogueRuntime')
let dialogueSyntax: typeof import('../dist-types/server/dialogue/OriginalDialogueSyntax')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog.ts'",
        "export {default as State} from './@openarcanum/agate/src/server/authority/OriginalConversationState.ts'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression.ts'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts'",
        "export {default as FlagSet} from './@openarcanum/agate/src/shared/Flags.ts'",
        "export {prepareOwnWrites as writes} from './@openarcanum/agate/src/server/authority/InventoryOwnership.ts'",
        "export * as terrainApi from './@openarcanum/agate/src/server/authority/OriginalItemBirthTerrain.ts'",
        "export * as dialogueRuntime from './@openarcanum/agate/src/server/dialogue/OriginalDialogueRuntime.ts'",
        "export * as dialogueSyntax from './@openarcanum/agate/src/server/dialogue/OriginalDialogueSyntax.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-social-state.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({
    converter,
    objects,
    runtime,
    State,
    Progression,
    Engine,
    FlagSet,
    writes,
    terrainApi,
    dialogueRuntime,
    dialogueSyntax,
  } = compiled.exports)
})
const NPC = '11111111-2222-4333-8444-555555555555',
  PC = '66666666-7777-4888-8999-AAAAAAAAAAAA',
  OUTSIDE = 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF'
const npcPath = `Owned/Sector/0/0/Npc/${NPC}.json`,
  sourcePcPath = `Owned/Sector/0/0/Pc/${PC}.json`
const hash = (value: Uint8Array) => crypto.createHash('sha256').update(value).digest('hex')
function id(kind: 'prototype' | 'blocked' | 'null' | 'guid', value?: number | string): Objects.OriginalObjectId {
  const bytes = Buffer.alloc(24)
  bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : kind === 'guid' ? 2 : 0)
  if (kind === 'prototype') bytes.writeUInt32LE(value as number, 8)
  if (kind === 'guid') {
    const [a, b, c, d, e] = (value as string).split('-')
    bytes.writeUInt32LE(parseInt(a, 16), 8)
    bytes.writeUInt16LE(parseInt(b, 16), 12)
    bytes.writeUInt16LE(parseInt(c, 16), 14)
    Buffer.from(d + e, 'hex').copy(bytes, 16)
  }
  return objects.decodeOriginalObjectId(bytes)
}
function sparse(
  size: number,
  values: readonly { slot: number; value: number | Objects.OriginalObjectId }[],
): Objects.OriginalSparseArray {
  const mask: number[] = [],
    entries = [...values]
      .sort((a, b) => a.slot - b.slot)
      .map(row => {
        while (mask.length <= row.slot >>> 5) mask.push(0)
        mask[row.slot >>> 5] = (mask[row.slot >>> 5] | (2 ** (row.slot & 31))) >>> 0
        const bytes = typeof row.value === 'number' ? Buffer.alloc(size) : objects.encodeOriginalObjectId(row.value)
        if (typeof row.value === 'number') bytes.writeInt32LE(row.value)
        return {
          slot: row.slot,
          bytes: bytes.toString('hex'),
          value: typeof row.value === 'number' ? bytes.toString('hex') : row.value,
        }
      })
  return { kind: 'sparse-array', elementSize: size, serializedBitsetId: 17, mask, entries }
}
function integers(values: readonly number[]): Objects.OriginalSparseArray {
  return sparse(
    4,
    values.map((value, slot) => ({ slot, value })),
  )
}
function object(
  typeId: 15 | 16,
  storage: 'prototype' | 'mobile',
  fields: Record<string, Objects.OriginalFieldValue>,
  guid = NPC,
  prototype = typeId === 15 ? 16086 : 17256,
): Objects.OriginalObjectRecord {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    all: Record<string, Objects.OriginalFieldValue> = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(all, fields)
  const sourceEntry = `owned/${storage === 'prototype' ? prototype + '.pro' : guid + '.mob'}`
  const sections = schema.sections.map(section => {
    const mask = Array.from({ length: Math.ceil(section.fields.length / 32) }, () => 0)
    section.fields.forEach((field, index) => {
      if (Object.hasOwn(all, field.name)) mask[index >>> 5] = (mask[index >>> 5] | (2 ** (index & 31))) >>> 0
    })
    return { name: section.name, mask, source: { offset: 0, length: 0 } }
  })
  const original: Objects.OriginalObjectRecord = {
    format: 'openarcanum-original-object',
    storage,
    version: 119,
    sourceEntry,
    sourceSha256: '',
    source: { offset: 0, length: 0 },
    prototype,
    type: schema.name,
    typeId,
    prototypeId: storage === 'prototype' ? id('blocked') : id('prototype', prototype),
    serializedId: storage === 'prototype' ? id('prototype', prototype) : id('guid', guid),
    fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
    sections,
    fields: all,
    fieldSpans: {},
  }
  return objects.parseOriginalObject(objects.encodeOriginalObject(original), { storage, sourceEntry })
}
interface AdditionalNpc {
  readonly guid: string
  readonly fields?: Record<string, Objects.OriginalFieldValue>
}
function fixture(
  options: {
    lukan?: boolean
    npc?: Record<string, Objects.OriginalFieldValue>
    npcPrototype?: Record<string, Objects.OriginalFieldValue>
    pc?: Record<string, Objects.OriginalFieldValue>
    sourcePc?: Record<string, Objects.OriginalFieldValue>
    additionalNpcs?: readonly AdditionalNpc[]
  } = {},
) {
  const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0],
    npcStats = [...pcStats]
  npcStats[0] = 10
  npcStats[1] = 10
  npcStats[17] = 2
  npcStats[18] = 2100
  npcStats[19] = 100
  npcStats[21] = 0
  npcStats[27] = 7
  if (options.lukan) {
    npcStats[0] = 10
    npcStats[1] = 8
    npcStats[2] = 9
    npcStats[17] = 3
    npcStats[18] = 4600
    npcStats[19] = -300
    npcStats[27] = 0
  }
  const npcPrototypeId = options.lukan ? 17106 : 17256
  const common = {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    CRITTER_BASIC_SKILL_IDX: integers(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: integers(Array(4).fill(0)),
  }
  const player = object(15, 'prototype', {
    ...common,
    NAME: 100,
    DESCRIPTION: 200,
    CRITTER_STAT_BASE_IDX: integers(pcStats),
    CRITTER_EFFECTS_IDX: integers([64]),
    CRITTER_EFFECT_CAUSE_IDX: integers([0]),
    ...options.pc,
  })
  const prototype = object(
    16,
    'prototype',
    {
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
      ...(options.lukan
        ? {
            NAME: 6428,
            DESCRIPTION: 30040,
            CRITTER_FLAGS: 0,
            NPC_FLAGS: 66,
            NPC_AI_DATA: 2,
            NPC_SOCIAL_CLASS: 9,
            CRITTER_EFFECTS_IDX: integers([84, 64]),
            CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
          }
        : {}),
      ...options.npcPrototype,
    },
    NPC,
    npcPrototypeId,
  )
  const mobile = object(
    16,
    'mobile',
    { LOCATION: { kind: 'int64', low: 1, high: 2 }, ...options.npc },
    NPC,
    npcPrototypeId,
  )
  const registry: Converter.OriginalSocialRegistryEntry[] = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: player.serializedId,
    },
    {
      sourcePath: npcPath,
      mapId: 'Owned',
      type: 'Npc',
      prototype: npcPrototypeId,
      role: 'source',
      originalId: mobile.serializedId,
    },
  ]
  const actors: Converter.OriginalSocialActorInput[] = [
    { sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player },
    { sourcePath: npcPath, mapId: 'Owned', record: mobile, prototype },
  ]
  for (const row of options.additionalNpcs ?? []) {
    const sourcePath = `Owned/Sector/0/0/Npc/${row.guid}.json`,
      record = object(16, 'mobile', { LOCATION: { kind: 'int64', low: 3, high: 2 }, ...row.fields }, row.guid)
    registry.push({
      sourcePath,
      mapId: 'Owned',
      type: 'Npc',
      prototype: 17256,
      role: 'source',
      originalId: record.serializedId,
    })
    actors.push({ sourcePath, mapId: 'Owned', record, prototype })
  }
  if (options.sourcePc) {
    const pc = object(15, 'mobile', { LOCATION: { kind: 'int64', low: 3, high: 4 }, ...options.sourcePc }, PC)
    registry.push({
      sourcePath: sourcePcPath,
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'source',
      originalId: pc.serializedId,
    })
    actors.push({ sourcePath: sourcePcPath, mapId: 'Owned', record: pc, prototype: player })
  }
  const rule = (terms: readonly (readonly [string, number])[]) =>
    terms.map(([key, value]) => `${key} ${value >= 0 ? '+' : ''}${value}`).join(', ')
  const effectRules = {
    sourceEntry: 'owned/effect.mes',
    bytes: Buffer.from(
      `{64}{}\n{71}{${rule([
        ['st', 4],
        ['resistdamage', 10],
        ['be', -1],
        ['in', -4],
        ['prowling', -2],
      ])}}\n{82}{${rule([
        ['st', 1],
        ['in', -1],
      ])}}\n{84}{dx +2, in +1, pe +2}\n`,
    ),
  }
  const aiPackets = {
    sourceEntry: 'owned/ai.mes',
    bytes: Buffer.from(
      '{2}{0 1000 1000 101 1 20 1001 1000 2 0 0 2001 100 50 100 0 1}\n{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n',
    ),
  }
  const input = { sourceProfile: 'owned-social-v1', registry, actors, aiPackets, effectRules }
  return { input, player, mobile, prototype, world: registry.map(({ originalId, ...row }) => row) }
}
function prepared(options: Parameters<typeof fixture>[0] = {}) {
  const f = fixture(options),
    output = converter.prepareOriginalSocialCatalog(f.input),
    catalog = runtime.readOriginalSocialCatalog(output.bytes, output.descriptor, f.world)
  return { ...f, output, catalog }
}
function repack(
  catalog: Converter.OriginalSocialCatalog | Runtime.OriginalSocialCatalog,
  descriptor: Converter.OriginalSocialDescriptor,
) {
  const bytes = Buffer.from(converter.canonicalOriginalSocialJson(catalog))
  return { bytes, descriptor: { ...descriptor, sha256: hash(bytes) } }
}
function bindings(catalog: Runtime.OriginalSocialCatalog) {
  return catalog.actors.map(actor => ({
    sourcePath: actor.sourcePath,
    id: actor.sourcePath === '16086.json' ? '0' : actor.type === 'Pc' ? 'pc-extra' : 'npc-a',
  }))
}

function stateFixture(
  options: {
    lukan?: boolean
    pc?: Record<string, Objects.OriginalFieldValue>
    aptitude?: () => number | undefined
    npc?: Record<string, Objects.OriginalFieldValue>
    npcPrototype?: Record<string, Objects.OriginalFieldValue>
    additionalNpcs?: readonly AdditionalNpc[]
    findItemByName?: ConstructorParameters<typeof OriginalConversationState>[0]['findItemByName']
    transferDialogueItem?: ConstructorParameters<typeof OriginalConversationState>[0]['transferDialogueItem']
    adjustDialogueMoney?: ConstructorParameters<typeof OriginalConversationState>[0]['adjustDialogueMoney']
    inventoryNames?: ConstructorParameters<typeof OriginalConversationState>[0]['inventoryNames']
  } = {},
) {
  const name = 'Owned player',
    f = prepared({
      pc: { PC_PLAYER_NAME: { kind: 'string', text: name, bytes: Buffer.from(name).toString('hex') }, ...options.pc },
      lukan: options.lukan,
      npc: options.npc,
      npcPrototype: options.npcPrototype,
      additionalNpcs: options.additionalNpcs,
    })
  const entities = new Map<string, AuthorityEntity>(),
    map = { id: 'Owned', entityManager: { entities } } as unknown as AuthorityMap
  const emptyInventory = () => ({ inventory: [], inventoryIndex: 0, inventorySource: 0 })
  const player = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, flags: new FlagSet(), location: { x: 1, y: 2 } },
    critter: {
      ...emptyInventory(),
      flags: new FlagSet(),
      progressionSupported: true,
      stats: { magicPoints: 0, techPoints: 0 },
    },
    pc: { background: 0 },
    spell: { flags: new FlagSet() },
    visual: { getCurrent: () => ({ armor: 'Underwear' }) },
  } as unknown as AuthorityEntity
  const npc = {
    id: NPC,
    sourcePath: npcPath,
    map,
    base: { type: 'Npc', prototype: options.lukan ? 17106 : 17256, flags: new FlagSet(), location: { x: 1, y: 1 } },
    critter: { ...emptyInventory(), flags: new FlagSet() },
    npc: { flags: new FlagSet() },
  } as unknown as AuthorityEntity
  if (options.lukan) (npc.npc!.flags as Flags).add('CheckWield')
  entities.set(player.id, player)
  entities.set(npc.id, npc)
  const extraNpcs = (options.additionalNpcs ?? []).map(row => {
    const entity = {
      id: row.guid,
      sourcePath: `Owned/Sector/0/0/Npc/${row.guid}.json`,
      map,
      base: { type: 'Npc', prototype: 17256, flags: new FlagSet(), location: { x: 3, y: 1 } },
      critter: { ...emptyInventory(), flags: new FlagSet() },
      npc: { flags: new FlagSet() },
    } as unknown as AuthorityEntity
    entities.set(entity.id, entity)
    return entity
  })
  const attributes = Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
  const progression = new Progression(player as any, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
  })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  let followerState: unknown = null
  let orderBatches: readonly (readonly unknown[])[] = []
  const state = new State({
    map,
    player,
    catalog: f.catalog,
    progression,
    targetIds: [npcPath, ...extraNpcs.map(entity => entity.sourcePath)],
    clockMs: () => engine.clockMs,
    areaId: () => 1,
    npcName: () => 'Owned speaker',
    originalMagicTechAptitude: options.aptitude,
    ...(options.findItemByName ? { findItemByName: options.findItemByName } : {}),
    ...(options.inventoryNames ? { inventoryNames: options.inventoryNames } : {}),
    ...(options.transferDialogueItem ? { transferDialogueItem: options.transferDialogueItem } : {}),
    ...(options.adjustDialogueMoney ? { adjustDialogueMoney: options.adjustDialogueMoney } : {}),
    prepareFollowers: (candidate, _script, orders) => {
      const before = followerState,
        previousOrders = orderBatches
      return [
        {
          apply() {
            followerState = candidate
            orderBatches = [...previousOrders, structuredClone(orders)]
          },
          rollback() {
            followerState = before
            orderBatches = previousOrders
          },
        },
      ]
    },
  })
  const bySource = new Map<string, AuthorityEntity>([
    ['0', player],
    [npcPath, npc],
    ...extraNpcs.map(entity => [entity.sourcePath, entity] as const),
  ])
  const engine = new Engine({
    host: {
      getObject: id => {
        const entity = bySource.get(id)
        return entity ? { id, type: entity.base.type } : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: draft => state.finalizeDraft(draft),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-source-social-state', resolve: () => undefined },
  })
  const transaction = (
    action: (
      draft: ReturnType<OriginalConversationState['draft']>,
      script: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft,
    ) => void,
  ) =>
    engine.prepareDraft(script => {
      const draft = state.draft(player, script)
      action(draft, script)
      for (const participant of draft.prepare()) script.enlist(participant)
    })
  return {
    ...f,
    state,
    engine,
    progression,
    player,
    npc,
    extraNpcs,
    entities,
    transaction,
    follower: () => followerState,
    orders: () => orderBatches,
  }
}
const diagnostic = {
  dialogueId: 1,
  sourceEntry: 'owned/test.dlg',
  sourceProfile: 'owned-social-v1',
  sourceSha256: 'a'.repeat(64),
  recordId: 1,
  source: { offset: 0, line: 1, column: 1 },
  fieldIndex: 6,
  fieldOffset: 0,
}
test('read-only social transactions preserve exact instance flag allocations through commit undo and publication', () => {
  const f = stateFixture(),
    npc = (f.npc.npc!.flags as Flags)._set,
    critter = (f.npc.critter!.flags as Flags)._set,
    before = f.state.snapshot()
  try {
    const tx = f.transaction(() => {})
    tx.commit()
    assert.equal((f.npc.npc!.flags as Flags)._set === npc, true)
    assert.equal((f.npc.critter!.flags as Flags)._set === critter, true)
    tx.rollback()
    assert.deepEqual(f.state.snapshot(), before)
    assert.equal((f.npc.npc!.flags as Flags)._set === npc, true)
    assert.equal((f.npc.critter!.flags as Flags)._set === critter, true)
    const published = f.transaction(() => {})
    published.commit()
    published.flushEffects()
    assert.equal((f.npc.npc!.flags as Flags)._set === npc, true)
    assert.equal((f.npc.critter!.flags as Flags)._set === critter, true)
  } finally {
    f.engine.dispose()
  }
})
const effect = (
  kind: 'join' | 'unwait' | 'wait' | 'dismiss' | 'combat' | 'reaction-delta' | 'spread-out' | 'stay-close',
  delta = 0,
): DialogueEffect =>
  kind === 'join' || kind === 'unwait'
    ? { kind, ignoreCapacity: false, successLine: 2, diagnostic }
    : kind === 'reaction-delta'
      ? { kind, delta, diagnostic }
      : { kind, diagnostic }

const LOOKUP_GUIDS = [
  '22222222-3333-4444-8555-666666666666',
  '33333333-4444-4555-8666-777777777777',
  '44444444-5555-4666-8777-888888888888',
] as const
const LOOKUP_PATHS = LOOKUP_GUIDS.map(guid => `Owned/Sector/0/0/Npc/${guid}.json`)
function nameLookupFixture(t: import('node:test').TestContext, nested = false) {
  // This explicitly owned NAME-capability seam tests State composition. The
  // native inventory count/logical-slot service has independent integration
  // tests; neither party membership nor substitute eligibility is invented.
  const inventories = new Map<string, readonly { readonly id: string; readonly nameId: number }[]>(),
    calls: { ownerId: string; nameId: number; script: ScriptTransactionDraft }[] = []
  let eagerReads = 0
  const f = stateFixture({
    ...(nested
      ? {
          npc: {
            CRITTER_FOLLOWER_IDX: sparse(24, [
              { slot: 0, value: id('guid', LOOKUP_GUIDS[1]) },
              { slot: 1, value: id('guid', LOOKUP_GUIDS[0]) },
            ]),
          },
        }
      : {}),
    additionalNpcs: LOOKUP_GUIDS.map((guid, index) => ({
      guid,
      ...(nested && index < 2 ? { fields: { NPC_LEADER: id('guid', NPC) } } : {}),
    })),
    inventoryNames: () => {
      eagerReads++
      throw Error('Owned eager inventory enumeration must not run')
    },
    findItemByName: (ownerId, nameId, script) => {
      calls.push({ ownerId, nameId, script })
      return inventories.get(ownerId)?.find(item => item.nameId === nameId)?.id ?? null
    },
  })
  f.state.bindScriptEngine(f.engine)
  t.after(() => f.engine.dispose())
  return { ...f, inventories, calls, eagerReads: () => eagerReads }
}
const inventoryCondition = (nameId: number, present = true) => [
  {
    kind: 'inventory-name' as const,
    scope: nameId < 0 ? ('npc-and-substitute' as const) : ('pc-and-followers' as const),
    nameId: Math.abs(nameId),
    present,
    diagnostic,
  },
]

test('native NAME facts avoid eager inventories and defer PC/NPC searches until an IN/NI gate is reached', t => {
  const f = nameLookupFixture(t)
  f.inventories.set('0', [{ id: 'owned/items/pc-key.json', nameId: 4402 }])
  f.inventories.set(npcPath, [{ id: 'owned/items/npc-key.json', nameId: 4409 }])
  const transaction = f.engine.prepareDraft(script => {
    const facts = f.state.draft(f.player, script).facts(npcPath, 0)
    assert.equal(typeof facts.inventoryHasName, 'function')
    assert.equal(f.calls.length, 0)
    assert.equal(facts.pcAndFollowerItemNames.length, 0)
    assert.equal(facts.npcAndSubstituteItemNames.length, 0)
    assert.equal(dialogueRuntime.evaluateOriginalDialogueConditions([], facts), true)
    assert.equal(f.calls.length, 0)
    assert.equal(dialogueRuntime.evaluateOriginalDialogueConditions(inventoryCondition(4402), facts), true)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), '0')
    assert.equal(dialogueRuntime.evaluateOriginalDialogueConditions(inventoryCondition(-4409), facts), true)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), ['0', npcPath].join('|'))
    assert.equal(dialogueRuntime.evaluateOriginalDialogueConditions(inventoryCondition(9999, false), facts), true)
    assert.equal(f.calls.map(row => row.nameId).join(','), '4402,4409,9999')
    assert.equal(
      f.calls.every(row => row.script === script),
      true,
      'all reached lookups retain this exact engine draft',
    )
    assert.equal(f.eagerReads(), 0)
  })
  transaction.commit()
  assert.equal(f.eagerReads(), 0)
  transaction.rollback()
})

test('candidate NAME search tries PC then direct followers in membership order and never nested descendants', t => {
  const f = nameLookupFixture(t, true),
    [b, c, d] = LOOKUP_PATHS as [string, string, string]
  f.inventories.set(c, [{ id: 'owned/items/grandchild-only.json', nameId: 4402 }])
  f.inventories.set(npcPath, [{ id: 'owned/items/parent-key.json', nameId: 4409 }])
  f.inventories.set(d, [{ id: 'owned/items/direct-first.json', nameId: 4410 }])
  const transaction = f.engine.prepareDraft(script => {
    const social = f.state.draft(f.player, script)
    const joinedD = social.effect(d, effect('join')),
      joinedNpc = social.effect(npcPath, effect('join'))
    assert.equal(joinedD && joinedD.kind, 'admitted')
    assert.equal(joinedNpc && joinedNpc.kind, 'admitted')
    assert.equal(social.activeFollowers!('0').join('|'), [d, npcPath].join('|'))
    assert.equal(social.activeFollowers!(npcPath).join('|'), [c, b].join('|'))
    const facts = social.facts(npcPath, 0),
      lookup = facts.inventoryHasName!
    assert.equal(lookup(4402), false)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), ['0', d, npcPath].join('|'))
    f.calls.length = 0
    assert.equal(lookup(4409), true)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), ['0', d, npcPath].join('|'))
    f.calls.length = 0
    assert.equal(lookup(4410), true)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), ['0', d].join('|'))
    assert.equal(
      f.calls.every(row => row.script === script),
      true,
    )
    assert.equal(f.eagerReads(), 0)
  })
  assert.equal(f.state.party.activeFollowers('0').length, 0)
  transaction.commit()
  assert.equal(f.state.party.activeFollowers('0').join('|'), [d, npcPath].join('|'))
  transaction.rollback()
  assert.equal(f.state.party.activeFollowers('0').length, 0)
  assert.equal(f.state.party.activeFollowers(npcPath).join('|'), [c, b].join('|'))
})

test('one retained lazy NAME callback observes nested join, wait, unwait and dismiss candidates', t => {
  const f = nameLookupFixture(t)
  f.inventories.set(npcPath, [{ id: 'owned/items/follower-key.json', nameId: 4402 }])
  const transaction = f.engine.prepareDraft(script => {
    const first = f.state.draft(f.player, script),
      lookup = first.facts(npcPath, 0).inventoryHasName!,
      nested = f.state.draft(f.player, script)
    assert.equal(first === nested, true)
    assert.equal(lookup(4402), false)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), '0')
    f.calls.length = 0
    const joined = nested.effect(npcPath, effect('join'))
    assert.equal(joined && joined.kind, 'admitted')
    assert.equal(lookup(4402), true)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), ['0', npcPath].join('|'))
    f.calls.length = 0
    nested.effect(npcPath, effect('wait'))
    assert.equal(first.leaderId(npcPath), '0')
    assert.equal(lookup(4402), false)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), '0')
    f.calls.length = 0
    const unwaited = first.effect(npcPath, effect('unwait'))
    assert.equal(unwaited && unwaited.kind, 'admitted')
    assert.equal(lookup(4402), true)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), ['0', npcPath].join('|'))
    f.calls.length = 0
    nested.effect(npcPath, effect('dismiss'))
    assert.equal(first.leaderId(npcPath), null)
    assert.equal(lookup(4402), false)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), '0')
    assert.equal(f.eagerReads(), 0)
  })
  transaction.commit()
  assert.equal(f.state.party.activeFollowers('0').length, 0)
  assert.equal(f.state.party.leaderId(npcPath), null)
  transaction.rollback()
  assert.equal(f.state.party.leaderId(npcPath), null)
})

test('NPC own NAME match precedes substitution eligibility and an actual null substitute remains absent', t => {
  const f = nameLookupFixture(t)
  f.inventories.set(npcPath, [{ id: 'owned/items/npc-owned.json', nameId: 4402 }])
  const transaction = f.engine.prepareDraft(script => {
    const social = f.state.draft(f.player, script)
    const joined = social.effect(npcPath, effect('join'))
    assert.equal(joined && joined.kind, 'admitted')
    const lookup = social.facts(npcPath, 0).inventoryHasName!
    assert.equal(social.leaderId(npcPath), '0')
    assert.equal(lookup(-4402), true)
    assert.equal(f.calls.map(row => row.ownerId).join('|'), npcPath)
    f.calls.length = 0
    social.effect(npcPath, effect('dismiss'))
    assert.equal(social.leaderId(npcPath), null)
    assert.equal(lookup(-9999), false)
    assert.equal(
      f.calls.map(row => row.ownerId).join('|'),
      npcPath,
      'reviewed Sogg source has no NPC_SUBSTITUTE_INVENTORY',
    )
    assert.equal(f.eagerReads(), 0)
  })
  transaction.commit()
  transaction.rollback()
})

test('lazy NAME capability expires after preparation and rejects foreign engine drafts without inventory reads', t => {
  const f = nameLookupFixture(t),
    other = nameLookupFixture(t)
  f.inventories.set('0', [{ id: 'owned/items/current.json', nameId: 4402 }])
  let retained: ((signedName: number) => boolean) | undefined
  const transaction = f.engine.prepareDraft(script => {
    retained = f.state.draft(f.player, script).facts(npcPath, 0).inventoryHasName!
    assert.equal(retained(4402), true)
  })
  const calls = f.calls.length
  assert.throws(() => retained!(4402), /expired draft/)
  transaction.commit()
  assert.throws(() => retained!(4402), /expired draft/)
  transaction.rollback()
  assert.throws(() => retained!(4402), /expired draft/)
  assert.equal(f.calls.length, calls)
  assert.throws(
    () =>
      other.engine.prepareDraft(script => {
        f.state.draft(f.player, script).facts(npcPath, 0)
      }),
    /active.*draft|owned.*draft|world|foreign/i,
  )
  assert.equal(f.calls.length, calls)
  assert.equal(other.calls.length, 0)
  assert.equal(f.state.party.activeFollowers('0').length, 0)
  assert.equal(other.state.party.activeFollowers('0').length, 0)
})

test('caught native NAME lookup faults poison earlier membership and RNG in the same social transaction', t => {
  const f = stateFixture({
    findItemByName: () => {
      throw Error('Owned native NAME source failure')
    },
  })
  f.state.bindScriptEngine(f.engine)
  t.after(() => f.engine.dispose())
  const beforeRng = f.engine.snapshot().rng,
    flags = Reflect.get(Reflect.get(f.npc.npc!, 'flags'), '_set')
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        const first = f.state.draft(f.player, script),
          nested = f.state.draft(f.player, script)
        first.effect(npcPath, effect('join'))
        script.random(1, 100)
        const lookup = nested.facts(npcPath, 0).inventoryHasName!
        assert.throws(() => lookup(4402), /Owned native NAME source failure/)
        assert.throws(() => first.facts(npcPath, 0), /Owned native NAME source failure/)
      }),
    /Owned native NAME source failure/,
  )
  assert.equal(f.state.party.leaderId(npcPath), null)
  assert.equal(f.state.party.activeFollowers('0').length, 0)
  assert.equal(f.engine.snapshot().rng, beforeRng)
  assert.equal(Reflect.get(Reflect.get(f.npc.npc!, 'flags'), '_set') === flags, true)
  assert.equal(f.follower() === null, true)
})

test('caught and repaired player component failure in lazy NAME validation still poisons the active social draft', t => {
  const f = nameLookupFixture(t),
    originalCritter = f.player.critter!,
    beforeRng = f.engine.snapshot().rng,
    beforeNpcFlags = f.state.readFlags(npcPath).npcFlags
  f.inventories.set('0', [{ id: 'owned/items/player-key.json', nameId: 4402 }])
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        const social = f.state.draft(f.player, script)
        const joined = social.effect(npcPath, effect('join'))
        assert.equal(joined && joined.kind, 'admitted')
        script.random(1, 100)
        const lookup = social.facts(npcPath, 0).inventoryHasName!
        Reflect.set(f.player, 'critter', { ...originalCritter })
        try {
          assert.throws(() => lookup(4402), /registered instance or component changed/)
        } finally {
          Reflect.set(f.player, 'critter', originalCritter)
        }
        // Deliberately make no later guarded call: a second social/script method
        // could independently poison preparation and hide this escaped fault.
      }),
    /registered instance or component changed/,
  )
  assert.equal(f.player.critter === originalCritter, true)
  assert.equal(f.calls.length, 0, 'failed player validation precedes the native inventory lookup')
  assert.equal(f.state.party.leaderId(npcPath), null)
  assert.equal(f.state.party.activeFollowers('0').length, 0)
  assert.equal(f.state.readFlags(npcPath).npcFlags, beforeNpcFlags)
  assert.equal(f.engine.snapshot().rng, beforeRng)
  assert.equal(f.follower() === null, true)
})

test('malformed and asynchronous native NAME results cannot fall back to eager inventories or commit social effects', t => {
  for (const result of [undefined, '', 1, Promise.resolve('owned/items/async.json')]) {
    let eagerReads = 0
    const lookup = (() => result) as unknown as NonNullable<
      ConstructorParameters<typeof OriginalConversationState>[0]['findItemByName']
    >
    const f = stateFixture({
      findItemByName: lookup,
      inventoryNames: () => {
        eagerReads++
        return [4402]
      },
    })
    f.state.bindScriptEngine(f.engine)
    t.after(() => f.engine.dispose())
    const beforeRng = f.engine.snapshot().rng
    assert.throws(
      () =>
        f.engine.prepareDraft(script => {
          const social = f.state.draft(f.player, script)
          social.effect(npcPath, effect('join'))
          script.random(1, 100)
          assert.throws(
            () => social.facts(npcPath, 0).inventoryHasName!(4402),
            /retained object identity|synchronously/,
          )
        }),
      /retained object identity|synchronously/,
    )
    assert.equal(eagerReads, 0)
    assert.equal(f.state.party.leaderId(npcPath), null)
    assert.equal(f.engine.snapshot().rng, beforeRng)
  }
})

/** Authored SEC metadata, independent of the item-terrain fixture's defaults. */
function aptitudeTerrain(adjustment: number | null = 0, mapId = 'Owned', location: [number, number] = [1, 2]) {
  const ground = Buffer.alloc(4096 * 4)
  for (let index = 0; index < 4096; index++) ground.writeUInt32LE(0x80, index * 4)
  const sections = Buffer.alloc(adjustment === null ? 8 : 8 + 4 + 12 + 24)
  sections.writeUInt32LE(1)
  sections.writeUInt32LE(adjustment === null ? 0xaa0000 : 0xaa0003, 4)
  if (adjustment !== null) sections.writeInt32LE(adjustment, 8 + 4 + 12 + 4)
  const bytes = Buffer.concat([Buffer.alloc(4), ground, sections, Buffer.alloc(4)]),
    names = Buffer.from('{0}{owned 5}\n{200}{owned 5}\n')
  return terrainApi.captureOriginalItemBirthTerrain({
    mapId,
    location,
    sector: { bytes, sourceEntry: 'owned/0.sec', sha256: hash(bytes) },
    tileNames: { bytes: names, sourceEntry: 'art/tile/tilename.mes', sha256: hash(names) },
  })
}

test('neutral MA/TA requires branded current-tile SEC zero adjustment and explicit source22/23 zero cells', () => {
  const f = stateFixture(),
    terrain = aptitudeTerrain()
  assert.equal(terrain.aptitudeAdjustment, 0)
  assert.equal(f.state.readReviewedNeutralMagicTechAptitude(terrain), 0)
  assert.throws(() => f.state.readReviewedNeutralMagicTechAptitude(structuredClone(terrain)), /uncaptured/)
  for (const other of [
    aptitudeTerrain(1),
    aptitudeTerrain(-1),
    aptitudeTerrain(null),
    aptitudeTerrain(0, 'Other'),
    aptitudeTerrain(0, 'Owned', [2, 1]),
  ])
    assert.throws(() => f.state.readReviewedNeutralMagicTechAptitude(other), /stat16\/source\/current-sector/)
  const sourceStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0]
  for (const slot of [22, 23]) {
    const changed = [...sourceStats]
    changed[slot] = 1
    const nonzero = stateFixture({ pc: { CRITTER_STAT_BASE_IDX: integers(changed) } })
    assert.throws(() => nonzero.state.readReviewedNeutralMagicTechAptitude(terrain), /stat16\/source\/current-sector/)
    const missing = stateFixture({
      pc: {
        CRITTER_STAT_BASE_IDX: sparse(
          4,
          sourceStats.map((value, slot) => ({ slot, value })).filter(row => row.slot !== slot),
        ),
      },
    })
    assert.throws(() => missing.state.readReviewedNeutralMagicTechAptitude(terrain), /stat16\/source\/current-sector/)
  }
  const options = Reflect.get(f.state, 'options')
  Reflect.set(options, 'catalog', structuredClone(f.catalog))
  assert.throws(() => f.state.readReviewedNeutralMagicTechAptitude(terrain), /Uncaptured original social catalog/)
})

test('neutral MA/TA rejects changed physical stats, backgrounds, spells and component identities', () => {
  const changes: readonly ((f: ReturnType<typeof stateFixture>) => void)[] = [
    f => {
      Reflect.get(f.player.critter!, 'stats').magicPoints = 1
    },
    f => {
      Reflect.get(f.player.critter!, 'stats').techPoints = 1
    },
    f => {
      Reflect.get(f.player, 'pc').background = 1
    },
    f => {
      ;(f.player.spell!.flags as Flags).add('Invisible')
    },
    f => {
      ;(f.player.critter!.flags as Flags).add('FatigueLimiting')
    },
    f => {
      Reflect.set(f.player.critter!, 'stats', { magicPoints: 0, techPoints: 0 })
    },
    f => {
      Reflect.set(f.player, 'pc', { background: 0 })
    },
    f => {
      Reflect.set(f.player, 'spell', { flags: new FlagSet() })
    },
    f => {
      Reflect.set(f.player.spell!, 'flags', new FlagSet())
    },
  ]
  for (const change of changes) {
    const f = stateFixture(),
      before = f.state.snapshot(),
      script = f.engine.snapshot()
    change(f)
    assert.throws(
      () => f.state.readReviewedNeutralMagicTechAptitude(aptitudeTerrain()),
      /stat16\/source\/current-sector/,
    )
    assert.deepEqual(f.state.snapshot(), before)
    assert.deepEqual(f.engine.snapshot(), script)
  }
  for (const pc of [{ PC_BACKGROUND: 1 }, { SPELL_FLAGS: 1 }, { CRITTER_EFFECT_CAUSE_IDX: integers([1]) }])
    assert.throws(
      () => stateFixture({ pc }),
      /Unsupported original social state|Source effect\/cause|ordinary source profiles/,
    )
})

test('unavailable optional aptitude remains absent and faults only when a MA/TA condition uses it', () => {
  for (const callback of [undefined, () => undefined, () => 0]) {
    const f = stateFixture({ aptitude: callback })
    let facts: import('../dist-types/server/dialogue/OriginalDialogueRuntime').OriginalDialogueFacts
    const transaction = f.engine.prepareDraft(script => {
      facts = f.state.draft(f.player, script).facts(npcPath, 0)
    })
    transaction.rollback()
    assert.equal(facts!.magicTechAptitude, callback ? callback() : undefined)
    assert.equal(dialogueRuntime.evaluateOriginalDialogueConditions([], facts!), true)
    for (const kind of ['magic-aptitude', 'tech-aptitude'] as const) {
      const conditions = [{ kind, comparison: 'at-least' as const, value: 0, diagnostic }]
      if (facts!.magicTechAptitude === undefined)
        assert.throws(
          () => dialogueRuntime.evaluateOriginalDialogueConditions(conditions, facts!),
          /MA\/TA requires reviewed effective original stat16/,
        )
      else assert.equal(dialogueRuntime.evaluateOriginalDialogueConditions(conditions, facts!), true)
    }
  }
})

test('item maintenance and dialogue flags share one candidate even after social participants prepare', () => {
  const f = stateFixture(),
    before = f.state.snapshot(),
    originalSet = (f.npc.npc as any).flags._set
  const transaction = f.engine.prepareDraft(script => {
    const social = f.state.draft(f.player, script)
    social.effect(npcPath, effect('spread-out'))
    for (const participant of social.prepare()) script.enlist(participant)
    f.state.stageNpcCheckWield(npcPath, script)
  })
  assert.strictEqual((f.npc.npc as any).flags._set, originalSet)
  transaction.commit()
  assert.equal(f.state.snapshot().flags[0]!.npcFlags & (16 | 64), 16 | 64)
  assert.equal((f.npc.npc as any).flags.has('AiSpreadOut'), true)
  assert.equal((f.npc.npc as any).flags.has('CheckWield'), true)
  assert.throws(() => f.state.prepareRestore(f.state.snapshot(), new Map([[npcPath, false]])), /CheckWield/)
  const restore = f.state.prepareRestore(before, new Map([[npcPath, false]]))
  for (const participant of restore.participants) participant.apply()
  assert.equal((f.npc.npc as any).flags.has('CheckWield'), false)
  for (const participant of [...restore.participants].reverse()) participant.rollback()
  assert.equal((f.npc.npc as any).flags.has('CheckWield'), true)
})

test('a late failure rolls back merged item maintenance and social flag references', () => {
  const f = stateFixture(),
    before = f.state.snapshot(),
    originalSet = (f.npc.npc as any).flags._set
  const transaction = f.engine.prepareDraft(script => {
    f.state.stageNpcCheckWield(npcPath, script)
    const social = f.state.draft(f.player, script)
    social.effect(npcPath, effect('spread-out'))
    for (const participant of social.prepare()) script.enlist(participant)
    script.enlist({
      apply() {
        throw new Error('late item failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => transaction.commit(), /late item failure/)
  assert.deepEqual(f.state.snapshot(), before)
  assert.strictEqual((f.npc.npc as any).flags._set, originalSet)
})

test('source social facts use normal purchased CH, keep computed reaction43 and recruit the same owned NPC', () => {
  const f = stateFixture(),
    before = f.state.snapshot(),
    transaction = f.transaction(draft => {
      draft.begin(npcPath)
      const facts = draft.facts(npcPath, 0)
      assert.equal(facts.charisma, 8)
      assert.equal(facts.reaction, 43)
      assert.equal(facts.met, false)
      assert.equal(draft.greeting(npcPath).npcDumb, true)
    })
  transaction.commit()
  assert.equal(f.state.reaction.met(npcPath, '0'), false)
  f.transaction(draft => draft.close(npcPath)).commit()
  assert.equal(f.state.reaction.met(npcPath, '0'), true)
  const purchase = writes(f.progression.purchaseWrites('charisma'))
  purchase.apply()
  assert.equal(f.progression.view().attributes!.find(row => row.id === 'charisma')!.value, 9)
  assert.equal(f.progression.view().unspentPoints, 4)
  f.transaction(draft => {
    assert.equal(draft.facts(npcPath, 0).charisma, 9)
    assert.equal(draft.facts(npcPath, 0).reaction, 43)
    assert.deepEqual(draft.effect(npcPath, effect('join')), { kind: 'admitted' })
    assert.equal(draft.leaderId(npcPath), '0')
  }).commit()
  assert.equal(f.state.party.leaderId(npcPath), '0')
  assert.strictEqual(f.entities.get(NPC), f.npc)
  assert.notDeepEqual(f.state.snapshot(), before)
})

test('SO stages its flag before one scheduling request and repeated SO cannot retry until SC clears it', () => {
  const f = stateFixture(),
    flags = (f.npc.npc as any).flags
  f.transaction(draft => draft.effect(npcPath, effect('join'))).commit()
  const before = f.orders().length,
    pending = f.transaction(draft => draft.effect(npcPath, effect('spread-out')))
  assert.equal(flags.has('AiSpreadOut'), false, 'preparation cannot change the live source flag')
  assert.equal(f.orders().length, before)
  pending.commit()
  assert.equal(flags.has('AiSpreadOut'), true)
  assert.deepEqual(f.orders().at(-1), [{ id: npcPath, kind: 'spread-out', leaderId: '0' }])
  f.transaction(draft => draft.effect(npcPath, effect('spread-out'))).commit()
  assert.equal(f.orders().length, before + 1)
  f.transaction(draft => draft.effect(npcPath, effect('stay-close'))).commit()
  assert.equal(flags.has('AiSpreadOut'), false)
  assert.equal(f.orders().length, before + 1, 'SC cannot replace or cancel a previously scheduled goal')
  f.transaction(draft => draft.effect(npcPath, effect('spread-out'))).commit()
  assert.equal(f.orders().length, before + 2)
})

test('source orders capture the leader at the effect, keep ordered requests and retain a failed no-leader flag', () => {
  const f = stateFixture()
  f.transaction(draft => {
    draft.effect(npcPath, effect('spread-out'))
    draft.effect(npcPath, effect('stay-close'))
    draft.effect(npcPath, effect('join'))
    draft.effect(npcPath, effect('spread-out'))
  }).commit()
  assert.deepEqual(f.orders().at(-1), [
    { id: npcPath, kind: 'spread-out', leaderId: null },
    { id: npcPath, kind: 'spread-out', leaderId: '0' },
  ])
  assert.equal((f.npc.npc as any).flags.has('AiSpreadOut'), true)
  const unaffiliated = stateFixture()
  unaffiliated.transaction(draft => draft.effect(npcPath, effect('spread-out'))).commit()
  assert.equal(unaffiliated.state.party.leaderId(npcPath), null)
  assert.equal((unaffiliated.npc.npc as any).flags.has('AiSpreadOut'), true)
  unaffiliated.transaction(draft => draft.effect(npcPath, effect('spread-out'))).commit()
  assert.equal(unaffiliated.orders().length, 1)
})

test('late source-order faults roll back flag descriptors, requests, party state and world RNG together', () => {
  const f = stateFixture(),
    before = f.state.snapshot(),
    scriptBefore = f.engine.snapshot(),
    flags = (f.npc.npc as any).flags._set
  const pending = f.engine.prepareDraft(script => {
    const draft = f.state.draft(f.player, script)
    script.random(1, 100)
    draft.effect(npcPath, effect('join'))
    draft.effect(npcPath, effect('spread-out'))
    for (const participant of draft.prepare()) script.enlist(participant)
    script.enlist({
      apply() {
        throw new Error('Owned late order fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => pending.commit(), /Owned late order fault/)
  assert.deepEqual(f.state.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
  assert.strictEqual((f.npc.npc as any).flags._set, flags)
  assert.deepEqual(f.orders(), [])
})

test('the spread flag restores independently of a queued AI goal, including a failed scheduling attempt', () => {
  const f = stateFixture(),
    clean = f.state.snapshot()
  f.transaction(draft => draft.effect(npcPath, effect('spread-out'))).commit()
  const saved = f.state.snapshot()
  assert.equal(saved.flags[0]!.npcFlags & 16, 16)
  for (const participant of f.state.prepareRestore(clean).participants) participant.apply()
  assert.equal((f.npc.npc as any).flags.has('AiSpreadOut'), false)
  const restored = f.state.prepareRestore(saved)
  for (const participant of restored.participants) participant.apply()
  assert.equal((f.npc.npc as any).flags.has('AiSpreadOut'), true)
  for (const participant of [...restored.participants].reverse()) participant.rollback()
  assert.deepEqual(f.state.snapshot(), clean)
})

test('social effects, membership flags, RE and follower participant roll back with a later authority fault', () => {
  const f = stateFixture(),
    before = f.state.snapshot(),
    npcFlags = (f.npc.npc as any).flags._set
  const transaction = f.engine.prepareDraft(script => {
    const draft = f.state.draft(f.player, script)
    draft.begin(npcPath)
    draft.effect(npcPath, effect('join'))
    draft.effect(npcPath, effect('reaction-delta', -5))
    for (const participant of draft.prepare()) script.enlist(participant)
    script.enlist({
      apply() {
        throw new Error('Owned later authority fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => transaction.commit(), /Owned later authority fault/)
  assert.deepEqual(f.state.snapshot(), before)
  assert.strictEqual((f.npc.npc as any).flags._set, npcFlags)
  assert.equal(f.follower(), null)
  assert.equal(f.state.reaction.current(npcPath), null)
})

test('Wait and dismissal project only instance membership flags and preserve ordinary source flags', () => {
  const f = stateFixture()
  ;(f.npc.npc as any).flags.add('WaypointsDay')
  f.transaction(draft => {
    draft.effect(npcPath, effect('join'))
    draft.effect(npcPath, effect('wait'))
  }).commit()
  assert.equal(f.state.party.member(npcPath)!.state, 'waiting')
  assert.ok((f.npc.npc as any).flags.has('AiWaitHere'))
  assert.ok((f.npc.npc as any).flags.has('WaypointsDay'))
  assert.equal(f.state.party.activeFollowers('0').length, 0)
  f.transaction(draft => draft.effect(npcPath, effect('dismiss'))).commit()
  assert.equal(f.state.party.leaderId(npcPath), null)
  assert.equal((f.npc.npc as any).flags.has('AiWaitHere'), false)
  assert.ok((f.npc.npc as any).flags.has('WaypointsDay'))
})

test('checkpoint rejects open private memory and inconsistent party/flags, then restores ledgers reversibly', () => {
  const f = stateFixture(),
    before = f.state.snapshot()
  f.transaction(draft => draft.begin(npcPath)).commit()
  assert.throws(() => f.state.prepareRestore(f.state.snapshot()), /unclosed/)
  f.transaction(draft => {
    draft.close(npcPath)
    draft.effect(npcPath, effect('join'))
    draft.effect(npcPath, effect('wait'))
  }).commit()
  const saved = f.state.snapshot(),
    malformed = structuredClone(saved) as any
  malformed.flags[0].npcFlags &= ~8
  assert.throws(() => f.state.prepareRestore(malformed), /disagreement/)
  const restore = f.state.prepareRestore(before)
  for (const participant of restore.participants) participant.apply()
  assert.deepEqual(f.state.snapshot(), before)
  for (const participant of [...restore.participants].reverse()) participant.rollback()
  assert.deepEqual(f.state.snapshot(), saved)
})

test('unwritable ECS flag state fails preparation before any source memory or party state commits', () => {
  const f = stateFixture(),
    before = f.state.snapshot(),
    flags = (f.npc.npc as any).flags
  Object.defineProperty(flags, '_set', { value: flags._set, writable: false, configurable: true, enumerable: true })
  assert.throws(
    () =>
      f.transaction(draft => {
        draft.begin(npcPath)
        draft.effect(npcPath, effect('join'))
      }),
    /not writable/,
  )
  assert.deepEqual(f.state.snapshot(), before)
  assert.equal(f.follower(), null)
})

test('catching an unsupported social operation cannot commit earlier candidate memory or membership', () => {
  const f = stateFixture(),
    before = f.state.snapshot()
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        const draft = f.state.draft(f.player, script)
        draft.begin(npcPath)
        draft.effect(npcPath, effect('join'))
        assert.throws(() => draft.effect(npcPath, effect('combat')), /operation combat/)
        assert.throws(() => draft.facts(npcPath, 0), /operation combat/)
        for (const participant of draft.prepare()) script.enlist(participant)
      }),
    /operation combat/,
  )
  assert.deepEqual(f.state.snapshot(), before)
  assert.equal(f.follower(), null)
  assert.equal(f.state.reaction.current(npcPath), null)
})

test('replaced pooled entities, components and flag containers invalidate source preparation', () => {
  const replace: readonly ((f: ReturnType<typeof stateFixture>) => void)[] = [
    f => f.entities.set(NPC, { ...f.npc } as AuthorityEntity),
    f => {
      ;(f.npc as any).base = { ...f.npc.base }
    },
    f => {
      ;(f.npc as any).npc = { ...f.npc.npc }
    },
    f => {
      ;(f.npc as any).critter = { ...f.npc.critter }
    },
    f => {
      ;(f.npc.npc as any).flags = new FlagSet()
    },
    f => {
      ;(f.npc.critter as any).flags = new FlagSet()
    },
  ]
  for (const mutate of replace) {
    const f = stateFixture(),
      before = f.state.snapshot()
    assert.throws(
      () =>
        f.engine.prepareDraft(script => {
          const draft = f.state.draft(f.player, script)
          draft.begin(npcPath)
          draft.effect(npcPath, effect('join'))
          mutate(f)
          for (const participant of draft.prepare()) script.enlist(participant)
        }),
      /registered instance or component changed/,
    )
    assert.deepEqual(f.state.snapshot(), before)
    assert.equal(f.follower(), null)
  }
})

test('bound nested social calls share party/reaction and remain writable after prepare requests', () => {
  const f = stateFixture(),
    before = f.state.snapshot(),
    scriptBefore = f.engine.snapshot()
  f.state.bindScriptEngine(f.engine)
  const tx = f.engine.prepareDraft(script => {
    const first = f.state.draft(f.player, script),
      nested = f.state.draft(f.player, script)
    assert.ok(first === nested, 'nested caller receives the same social capability')
    first.effect(npcPath, effect('join'))
    assert.equal(nested.pcLeaderId!(npcPath), '0')
    assert.equal(f.state.leaderId(npcPath, script), '0')
    assert.equal(f.state.pcLeaderId(npcPath, script), '0')
    assert.deepEqual(first.prepare(), [], 'bound host owns the single final seal')
    assert.deepEqual(f.state.stageTradeReaction(npcPath, '0', -100, script), { delta: -1 })
    assert.equal(first.facts(npcPath, 0).reaction, 42)
    assert.equal(f.state.party.leaderId(npcPath), null)
  })
  tx.commit()
  assert.equal(f.state.party.leaderId(npcPath), '0')
  assert.equal(f.state.reaction.stored(npcPath, '0'), 49)
  assert.equal(f.state.readFlags(npcPath).npcFlags & 65536, 65536)
  assert.equal(f.state.readFlags(npcPath).critterFlags2 & 16777216, 16777216)
  const dismissal = f.engine.prepareDraft(script => {
    f.state.draft(f.player, script).effect(npcPath, effect('dismiss'))
    assert.equal(f.state.leaderId(npcPath, script), null, 'pending null leader does not fall back to live membership')
    assert.equal(f.state.pcLeaderId(npcPath, script), null)
    assert.equal(f.state.leaderId(npcPath), '0')
  })
  dismissal.rollback()
  tx.rollback()
  assert.deepEqual(f.state.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
})

test('trade reaction uses candidate reaction for source no-op, positive and negative adjustments', () => {
  const f = stateFixture(),
    before = f.state.snapshot()
  f.state.bindScriptEngine(f.engine)
  const tx = f.engine.prepareDraft(script => {
    const social = f.state.draft(f.player, script)
    assert.deepEqual(f.state.stageTradeReaction(npcPath, '0', 50, script), { delta: 0 })
    assert.deepEqual(
      f.state.stageTradeReaction(npcPath, '0', 200, script),
      { delta: 0 },
      'reaction43 cannot grant a positive profit bonus',
    )
    social.effect(npcPath, effect('reaction-delta', 80))
    assert.deepEqual(f.state.stageTradeReaction(npcPath, '0', 200, script), { delta: 5 })
    assert.deepEqual(f.state.stageTradeReaction(npcPath, '0', -1, script), { delta: -2 })
    assert.equal(social.facts(npcPath, 0).reaction, 126)
  })
  tx.commit()
  assert.equal(f.state.reaction.stored(npcPath, '0'), 133)
  tx.rollback()
  assert.deepEqual(f.state.snapshot(), before)
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        try {
          f.state.stageTradeReaction(npcPath, 'foreign-pc', -1, script)
        } catch {}
      }),
    /registered PC/,
  )
  assert.deepEqual(f.state.snapshot(), before)
})

test('legacy unbound prepare still supplies directly reversible participants without a finalizer', () => {
  const f = stateFixture(),
    before = f.state.snapshot()
  delete f.engine.host.finalizeDraft
  let participants: readonly import('../dist-types/shared/scripting/ScriptApi').PreparedScriptParticipant[] = []
  const tx = f.engine.prepareDraft(script => {
    const social = f.state.draft(f.player, script)
    social.effect(npcPath, effect('reaction-delta', 5))
    participants = social.prepare()
  })
  tx.rollback()
  assert.ok(participants.length >= 2, 'legacy driver receives party and reaction participants')
  for (const participant of participants) participant.apply()
  assert.equal(f.state.reaction.stored(npcPath, '0'), 55)
  for (const participant of [...participants].reverse()) participant.rollback()
  assert.deepEqual(f.state.snapshot(), before)
})

// Owned encoded v119 records exercise the exact reviewed Lukan profile. These
// cases do not enroll a retail dialogue target or claim a playable encounter.
test('Lukan class84 applies the original DX1 IN4 PE5 slots and preserves Human64 source identity', () => {
  const f = prepared({ lukan: true }),
    reviewed = runtime.deriveReviewedOriginalOrdinaryStats(f.catalog, npcPath)
  assert.equal(reviewed.profile, 'source-human-lukan84-64')
  assert.deepEqual(reviewed.effectIds, [84, 64])
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map(slot => reviewed.stats[slot]),
    [10, 10, 9, 8, 9, 10, 8, 8],
  )
  assert.deepEqual(
    [14, 15, 17, 19, 26, 27].map(slot => reviewed.stats[slot]),
    [-7, 2, 3, -300, 1, 0],
  )
  assert.equal(Object.isFrozen(reviewed.stats), true)
  const changedEffects: readonly Record<string, Objects.OriginalFieldValue>[] = [
    { CRITTER_EFFECT_CAUSE_IDX: integers([0, 2]) },
    { CRITTER_EFFECTS_IDX: integers([64, 84]) },
    { CRITTER_EFFECTS_IDX: integers([84]) },
  ]
  for (const fields of changedEffects) {
    const changed = prepared({ lukan: true, npcPrototype: fields })
    assert.throws(
      () => runtime.deriveReviewedOriginalOrdinaryStats(changed.catalog, npcPath),
      /Source effect\/cause identity changed/,
    )
  }
  const changed = fixture({ lukan: true })
  changed.input.effectRules.bytes = Buffer.from(
    changed.input.effectRules.bytes.toString('utf8').replace('dx +2, in +1, pe +2', 'dx +3, in +1, pe +2'),
  )
  const output = converter.prepareOriginalSocialCatalog(changed.input),
    catalog = runtime.readOriginalSocialCatalog(output.bytes, output.descriptor, changed.world)
  assert.throws(() => runtime.deriveReviewedOriginalOrdinaryStats(catalog, npcPath), /Source effect row differs/)
})

test('reviewed Lukan greeting uses actual class9 Human facts and retains CheckWield and meeting memory', t => {
  const f = stateFixture({ lukan: true })
  t.after(() => f.engine.dispose())
  assert.equal((f.npc.npc!.flags as Flags).has('CheckWield'), true)
  const before = f.state.snapshot()
  const tx = f.transaction(social => {
    social.begin(npcPath)
    const facts = social.facts(npcPath, 0),
      greeting = social.greeting(npcPath)
    assert.deepEqual(
      [facts.intelligence, facts.charisma, facts.raceIndex, facts.reaction, facts.met],
      [8, 8, 0, 43, false],
    )
    assert.deepEqual(
      [
        greeting.pcRace,
        greeting.npcRace,
        greeting.npcSocialClass,
        greeting.npcGender,
        greeting.npcDumb,
        greeting.pcDumb,
        greeting.reaction,
      ],
      [0, 0, 9, 1, false, false, 43],
    )
    assert.equal(greeting.reputation, 'none')
    assert.equal(social.leaderId(npcPath), null)
    social.close(npcPath)
  })
  assert.deepEqual(f.state.snapshot(), before, 'preparation leaves live reaction and party state untouched')
  tx.commit()
  assert.equal(f.state.reaction.met(npcPath, '0'), true)
  assert.equal(f.state.party.leaderId(npcPath), null)
  assert.equal((f.state.snapshot().flags.find(row => row.id === npcPath)!.npcFlags & 64) !== 0, true)
  assert.equal((f.npc.npc!.flags as Flags).has('CheckWield'), true)
})

test('Lukan source admission refuses unreviewed identity effects AI race life and substituted ownership', () => {
  const wrongRace = Array(28).fill(0)
  for (const [slot, value] of [
    [0, 10],
    [1, 8],
    [2, 9],
    [3, 8],
    [4, 8],
    [5, 8],
    [6, 8],
    [7, 8],
    [17, 3],
    [19, -300],
    [26, 1],
    [27, 7],
  ])
    wrongRace[slot!] = value!
  const changedSources: readonly Record<string, Objects.OriginalFieldValue>[] = [
    { NAME: 6429 },
    { DESCRIPTION: 30041 },
    { NPC_SOCIAL_CLASS: 8 },
    { NPC_REACTION_BASE: 49 },
    { NPC_WAIT: 3 },
    { NPC_AI_DATA: 31 },
    { NPC_FLAGS: 2 },
    { CRITTER_FLAGS: 0x08000000 },
    { CRITTER_FLAGS2: 1 },
    { SPELL_FLAGS: 1 },
    { HP_DAMAGE: 1 },
    { CRITTER_FATIGUE_DAMAGE: 1 },
    { CRITTER_STAT_BASE_IDX: integers(wrongRace) },
    { NPC_SUBSTITUTE_INVENTORY: id('guid', NPC) },
  ]
  for (const fields of changedSources)
    assert.throws(
      () => stateFixture({ lukan: true, npcPrototype: fields }),
      /ordinary source profiles|race\/gender profile|speaker lifecycle or substituted inventory/,
    )
  assert.throws(() => stateFixture({ lukan: true, npcPrototype: { NPC_LEADER: id('guid', NPC) } }), /checkpoint member/)
  const f = stateFixture({
    lukan: true,
    npcPrototype: { NPC_SHIT_LIST_IDX: sparse(24, [{ slot: 0, value: id('guid', NPC) }]) },
  })
  try {
    assert.throws(() => f.transaction(social => social.greeting(npcPath)), /controller or hostility effects/)
  } finally {
    f.engine.dispose()
  }
})

test('Lukan reaction checkpoint and late identity fault retain exact prior state and source CheckWield', t => {
  const f = stateFixture({ lukan: true })
  t.after(() => f.engine.dispose())
  f.transaction(social => {
    social.begin(npcPath)
    social.effect(npcPath, effect('reaction-delta', -3))
    social.close(npcPath)
  }).commit()
  const saved = f.state.snapshot()
  f.transaction(social => {
    social.begin(npcPath)
    social.effect(npcPath, effect('reaction-delta', 10))
    social.close(npcPath)
  }).commit()
  const later = f.state.snapshot(),
    restored = f.state.prepareRestore(saved)
  for (const participant of restored.participants) participant.apply()
  assert.deepEqual(f.state.snapshot(), saved)
  assert.equal((f.npc.npc!.flags as Flags).has('CheckWield'), true)
  for (const participant of [...restored.participants].reverse()) participant.rollback()
  assert.deepEqual(f.state.snapshot(), later)
  const changed = structuredClone(saved) as unknown as {
    flags: { id: string; npcFlags: number; critterFlags2: number }[]
  }
  changed.flags.find(row => row.id === npcPath)!.npcFlags &= ~64
  assert.throws(() => f.state.prepareRestore(changed), /checkpoint flag profile/)
  const tx = f.transaction(social => {
    social.begin(npcPath)
    social.effect(npcPath, effect('reaction-delta', 1))
    social.close(npcPath)
  })
  f.npc.base.prototype = 17256
  assert.throws(() => tx.commit(), /registered instance or component changed/)
  f.npc.base.prototype = 17106
  assert.deepEqual(f.state.snapshot(), later)
  f.transaction(social => {
    social.begin(npcPath)
    social.close(npcPath)
  }).commit()
  assert.equal(f.entities.get(NPC) === f.npc, true, 'the reviewed speaker allocation is retained')
})

// These tests prove the optional State bridge, not the separately tested
// native item/Gold services or a retail dialogue encounter.
const bridgeGift: Extract<DialogueEffect, { kind: 'transfer-item-name' }> = {
  kind: 'transfer-item-name',
  nameId: 4402,
  direction: 'npc-and-substitute-to-pc',
  diagnostic,
}
const bridgeMoney: Extract<DialogueEffect, { kind: 'adjust-party-money' }> = {
  kind: 'adjust-party-money',
  amount: 200,
  diagnostic,
}

test('DLG gift and money bridges share the genuine active script and exact pending direct-follower order', t => {
  const [b, c, d] = LOOKUP_PATHS as [string, string, string],
    calls: string[] = []
  let current: ScriptTransactionDraft | undefined,
    giftReads: (() => readonly string[]) | undefined,
    moneyReads: (() => readonly string[]) | undefined
  const f = stateFixture({
    npc: {
      CRITTER_FOLLOWER_IDX: sparse(24, [
        { slot: 0, value: id('guid', LOOKUP_GUIDS[1]) },
        { slot: 1, value: id('guid', LOOKUP_GUIDS[0]) },
      ]),
    },
    additionalNpcs: LOOKUP_GUIDS.map((guid, index) => ({
      guid,
      ...(index < 2 ? { fields: { NPC_LEADER: id('guid', NPC) } } : {}),
    })),
    transferDialogueItem(npcId, selected, script, party) {
      f.engine.assertDraft(script)
      assert.equal(script === current, true)
      assert.equal(npcId, npcPath)
      assert.deepEqual([selected.nameId, selected.direction], [4402, 'npc-and-substitute-to-pc'])
      assert.equal(selected.diagnostic.recordId, diagnostic.recordId)
      assert.deepEqual(party.directFollowers('0'), [d, npcPath])
      assert.deepEqual(party.directFollowers(npcPath), [c, b])
      assert.equal(party.leaderId(npcPath), '0')
      assert.equal(party.pcLeaderId(b), '0')
      assert.equal(party.substituteInventory(npcPath), null)
      giftReads = () => party.directFollowers('0')
      calls.push('gift')
      script.setSharedFlag('owned', 101, 1)
    },
    adjustDialogueMoney(npcId, amount, script, directFollowers) {
      f.engine.assertDraft(script)
      assert.equal(script === current, true)
      assert.equal(npcId, npcPath)
      assert.equal(amount, 200)
      assert.deepEqual(directFollowers('0'), [d, npcPath])
      assert.deepEqual(directFollowers(npcPath), [c, b])
      moneyReads = () => directFollowers('0')
      calls.push('money')
      script.setSharedFlag('owned', 102, 1)
    },
  })
  f.state.bindScriptEngine(f.engine)
  t.after(() => f.engine.dispose())
  const before = f.state.snapshot(),
    scriptBefore = f.engine.snapshot(),
    tx = f.transaction((social, script) => {
      current = script
      for (const id of [d, npcPath]) {
        const joined = social.effect(id, effect('join'))
        assert.equal(joined && joined.kind, 'admitted')
      }
      social.begin(npcPath)
      social.effect(npcPath, bridgeGift)
      social.effect(npcPath, bridgeMoney)
      social.close(npcPath)
      assert.deepEqual(
        f.state.party.activeFollowers('0'),
        [],
        'callbacks read the pending membership rather than live State',
      )
    })
  assert.deepEqual(calls, ['gift', 'money'])
  assert.deepEqual(f.state.snapshot(), before)
  assert.throws(() => giftReads!(), /expired draft/)
  assert.throws(() => moneyReads!(), /expired draft/)
  tx.commit()
  assert.deepEqual(f.state.party.activeFollowers('0'), [d, npcPath])
  assert.equal(f.engine.snapshot().shared.flags['owned:101'], 1)
  assert.equal(f.engine.snapshot().shared.flags['owned:102'], 1)
  tx.rollback()
  assert.deepEqual(f.state.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
})

test('missing DLG bridge capabilities fail explicitly and caught faults poison all earlier candidate effects', t => {
  for (const selected of [bridgeGift, bridgeMoney]) {
    const f = stateFixture()
    f.state.bindScriptEngine(f.engine)
    t.after(() => f.engine.dispose())
    const before = f.state.snapshot(),
      scriptBefore = f.engine.snapshot()
    let caught = false
    assert.throws(
      () =>
        f.transaction((social, script) => {
          social.begin(npcPath)
          script.setSharedFlag('owned', 103, 1)
          script.random(1, 100)
          try {
            social.effect(npcPath, selected)
          } catch (error) {
            caught = true
            assert.match(String(error), /unavailable/)
          }
        }),
      /unavailable/,
    )
    assert.equal(caught, true)
    assert.deepEqual(f.state.snapshot(), before)
    assert.deepEqual(f.engine.snapshot(), scriptBefore)
  }
})

test('DLG bridges reject synchronous result values and promises in the same script fault boundary', t => {
  for (const kind of ['gift', 'money'] as const)
    for (const asynchronous of [false, true]) {
      const callback = () => (asynchronous ? Promise.resolve(undefined) : false)
      const f = stateFixture(kind === 'gift' ? { transferDialogueItem: callback } : { adjustDialogueMoney: callback })
      f.state.bindScriptEngine(f.engine)
      t.after(() => f.engine.dispose())
      const before = f.state.snapshot(),
        scriptBefore = f.engine.snapshot()
      let caught = false
      assert.throws(
        () =>
          f.transaction((social, script) => {
            script.setSharedFlag('owned', 104, 1)
            try {
              social.effect(npcPath, kind === 'gift' ? bridgeGift : bridgeMoney)
            } catch (error) {
              caught = true
              assert.match(String(error), /synchronously without a result/)
            }
          }),
        /synchronously without a result/,
      )
      assert.equal(caught, true)
      assert.deepEqual(f.state.snapshot(), before)
      assert.deepEqual(f.engine.snapshot(), scriptBefore)
    }
})

test('late common failure rolls back delegated host effects together with social state script flags and RNG', t => {
  let stagedHost = 0
  const stage = (script: ScriptTransactionDraft) => {
    const before = stagedHost
    script.enlist({
      apply() {
        stagedHost = before + 1
      },
      rollback() {
        stagedHost = before
      },
    })
  }
  const f = stateFixture({
    transferDialogueItem(_id, _effect, script) {
      stage(script)
    },
    adjustDialogueMoney(_id, _amount, script) {
      stage(script)
    },
  })
  f.state.bindScriptEngine(f.engine)
  t.after(() => f.engine.dispose())
  const before = f.state.snapshot(),
    scriptBefore = f.engine.snapshot(),
    tx = f.transaction((social, script) => {
      social.begin(npcPath)
      social.effect(npcPath, effect('reaction-delta', 2))
      social.effect(npcPath, bridgeGift)
      social.effect(npcPath, bridgeMoney)
      script.random(1, 100)
      script.setSharedFlag('owned', 105, 1)
      social.close(npcPath)
      script.enlist({
        apply() {
          throw Error('owned bridge late fault')
        },
        rollback() {},
      })
    })
  assert.equal(stagedHost, 0)
  assert.throws(() => tx.commit(), /owned bridge late fault/)
  assert.equal(stagedHost, 0)
  assert.deepEqual(f.state.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
})

test('known native Doc campaign effects compile but unsupported reached writers poison and roll back the real Social draft', t => {
  const f = stateFixture()
  f.state.bindScriptEngine(f.engine)
  t.after(() => f.engine.dispose())
  for (const expression of ['re50', 'al+15', 'rp1049', 'rq2182']) {
    const program = dialogueSyntax.compileOriginalDialogue({
      format: 'openarcanum-original-dialogue',
      version: 1,
      id: 123,
      sourceEntry: 'owned/native-doc-effects.dlg',
      sourceProfile: 'owned-native-doc-effects',
      sha256: 'b'.repeat(64),
      records: [
        {
          kind: 'npc',
          id: 1,
          iq: 0,
          text: 'Owned NPC',
          femaleText: 'Owned NPC',
          speechIdText: '',
          target: 0,
          effects: '',
          source: { offset: 0, line: 1, column: 1 },
        },
        {
          kind: 'pc',
          id: 2,
          iq: 1,
          gender: null,
          text: 'Owned PC',
          conditions: '',
          target: 0,
          effects: 're+1, ' + expression,
          source: { offset: 1, line: 2, column: 1 },
        },
      ],
    })
    const before = f.state.snapshot(),
      scriptBefore = f.engine.snapshot(),
      requests = program.records[1]!.effects
    let caught = false
    assert.throws(
      () =>
        f.transaction(draft => {
          draft.effect(npcPath, requests[0]!)
          try {
            draft.effect(npcPath, requests[1]!)
          } catch {
            caught = true
          }
        }),
      (error: any) => error.code === 'SCRIPT_FAILED' && /operation/.test(error.message),
    )
    assert.equal(caught, true)
    assert.deepEqual(f.state.snapshot(), before)
    assert.deepEqual(f.engine.snapshot(), scriptBefore)
    f.transaction(() => {}).commit()
    assert.deepEqual(f.state.snapshot(), before)
  }
})

test('native meeting memory reads the genuine pending Social reaction slots and actual PC aliases with rollback and fresh retry', t => {
  const f = stateFixture()
  f.state.bindScriptEngine(f.engine)
  t.after(() => f.engine.dispose())
  const before = f.state.snapshot(),
    read = (left: string | null, right: string | null, draft: ScriptTransactionDraft) =>
      f.state.readNativeMetBefore(left, right, draft)
  const planned = f.engine.prepareDraft(script => {
    const social = f.state.draft(f.player, script)
    assert.equal(read(npcPath, '0', script), false)
    assert.equal(read('16086.json', '0', script), true, 'Source alias resolves the same actual controlled allocation')
    assert.equal(read('0', '16086.json', script), true)
    assert.equal(read(npcPath, npcPath, script), true, 'physical equality precedes right-PC and left-NPC type gates')
    assert.equal(read(null, null, script), true)
    assert.equal(read('0', npcPath, script), false, 'wrong right type short-circuits')
    assert.equal(
      read(null, npcPath, script),
      false,
      'a real non-PC right never reaches the unresolved left-NULL type read',
    )
    social.begin(npcPath)
    assert.equal(f.state.readNativeCurrentInterlocutor(npcPath, script), '0')
    assert.equal(read(npcPath, '0', script), false, 'the current slot0 is not persistent meeting memory')
    social.close(npcPath)
    assert.equal(
      read(npcPath, '0', script),
      true,
      'the same actual close writes persistent slots before native SCR continuation',
    )
    assert.deepEqual(f.state.snapshot(), before, 'read/preparation never publishes the pending memory')
  })
  planned.rollback()
  assert.deepEqual(f.state.snapshot(), before)
  const late = f.engine.prepareDraft(script => {
    const social = f.state.draft(f.player, script)
    social.begin(npcPath)
    social.close(npcPath)
    assert.equal(read(npcPath, '0', script), true)
    script.enlist({
      apply() {
        throw undefined
      },
      rollback() {},
    })
  })
  let caught = false,
    observed: unknown = 1
  try {
    late.commit()
  } catch (error) {
    caught = true
    observed = error
  }
  assert.equal(caught, true)
  assert.equal(observed, undefined)
  assert.deepEqual(f.state.snapshot(), before)
  const retry = f.engine.prepareDraft(script => {
    assert.equal(read(npcPath, '0', script), false)
    const social = f.state.draft(f.player, script)
    social.begin(npcPath)
    social.close(npcPath)
    assert.equal(read(npcPath, '16086.json', script), true)
  })
  retry.commit()
  retry.flushEffects()
  assert.equal(retry.publicationErrors.length, 0)
  const committed = f.state.snapshot(),
    npc = committed.reaction.npcs.find(row => row.id === npcPath)!
  assert.equal(npc.slots[0]!.pcId, null)
  assert.equal(
    npc.slots.some((row, index) => index > 0 && row.pcId === '0'),
    true,
  )
  let expired: ScriptTransactionDraft | undefined
  const query = f.engine.prepareDraft(script => {
    expired = script
    assert.equal(read(npcPath, '0', script), true)
  })
  query.rollback()
  assert.deepEqual(f.state.snapshot(), committed)
  assert.throws(() => read(npcPath, '0', expired!), { code: 'INVALID_INVOCATION' })
  // A genuine later Source provider can retire the previously checked left
  // allocation without changing its scalar/component fields. The final pure
  // membership close must refuse before a true memory result escapes.
  const flags = Object.getOwnPropertyDescriptor(f.player.critter!, 'flags')!,
    originalFlags = f.player.critter!.flags
  let rightReviews = 0
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        f.state.draft(f.player, script)
        Object.defineProperty(f.player.critter!, 'flags', {
          configurable: true,
          enumerable: true,
          get() {
            if (++rightReviews === 2) f.entities.delete(f.npc.id)
            return originalFlags
          },
        })
        try {
          read(npcPath, '0', script)
        } finally {
          Object.defineProperty(f.player.critter!, 'flags', flags)
          f.entities.set(f.npc.id, f.npc)
        }
      }),
    (error: unknown) => {
      const value = error as { code?: unknown; message?: unknown }
      return (
        value.code === 'SCRIPT_FAILED' &&
        typeof value.message === 'string' &&
        value.message.startsWith(
          'Unsupported original social state: native meeting allocation retired during Source review',
        )
      )
    },
  )
  assert.equal(rightReviews, 2)
  assert.deepEqual(f.state.snapshot(), committed)
  const other = stateFixture()
  other.state.bindScriptEngine(other.engine)
  t.after(() => other.engine.dispose())
  assert.throws(
    () =>
      other.engine.prepareDraft(script => {
        read(npcPath, '0', script)
      }),
    { code: 'INVALID_INVOCATION' },
  )
  for (const [left, right] of [
    [npcPath, null],
    [null, '0'],
    ['foreign-source', '0'],
  ] as const) {
    assert.throws(
      () =>
        f.engine.prepareDraft(script => {
          try {
            read(left, right, script)
          } catch {}
        }),
      { code: 'SCRIPT_FAILED' },
    )
    assert.deepEqual(f.state.snapshot(), committed)
  }
})
