// SPDX-License-Identifier: GPL-3.0-or-later
// Owned original-format numeric fixtures; no original object bytes or narrative.
import type * as Converter from '../src/maps/OriginalSocialCatalog.cjs'
import type * as Objects from '../src/maps/OriginalObject.cjs'
import type * as Runtime from '../../../agate/dist-types/server/dialogue/OriginalSocialCatalog'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module'),
  crypto = require('node:crypto') as typeof import('node:crypto')
let converter: typeof Converter, objects: typeof Objects, runtime: typeof Runtime
before(async () => {
  const root = path.resolve(__dirname, '../../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-original-social-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ converter, objects, runtime } = compiled.exports)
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
): Objects.OriginalObjectRecord {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    all: Record<string, Objects.OriginalFieldValue> = {}
  if (storage === 'prototype')
    for (const section of schema.sections)
      for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(all, fields)
  const prototype = typeId === 15 ? 16086 : 17256,
    sourceEntry = `owned/${storage === 'prototype' ? prototype + '.pro' : guid + '.mob'}`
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
function fixture(
  options: {
    npc?: Record<string, Objects.OriginalFieldValue>
    npcPrototype?: Record<string, Objects.OriginalFieldValue>
    pc?: Record<string, Objects.OriginalFieldValue>
    sourcePc?: Record<string, Objects.OriginalFieldValue>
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
  const prototype = object(16, 'prototype', {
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
    ...options.npcPrototype,
  })
  const mobile = object(16, 'mobile', { LOCATION: { kind: 'int64', low: 1, high: 2 }, ...options.npc })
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
      prototype: 17256,
      role: 'source',
      originalId: mobile.serializedId,
    },
  ]
  const actors: Converter.OriginalSocialActorInput[] = [
    { sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player },
    { sourcePath: npcPath, mapId: 'Owned', record: mobile, prototype },
  ]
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
      ])}}\n`,
    ),
  }
  const aiPackets = {
    sourceEntry: 'owned/ai.mes',
    bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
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

test('catalog retains complete resolved source fields, exact spans and null/empty/sparse distinctions', () => {
  const f = prepared({
    npcPrototype: { NPC_WAIT: 5, CRITTER_TECH_SKILL_IDX: integers([2]) },
    npc: {
      NPC_WAIT: 0,
      CRITTER_TECH_SKILL_IDX: sparse(4, []),
      NPC_REACTION_PC_IDX: null,
      NPC_REACTION_LEVEL_IDX: sparse(4, [{ slot: 3, value: 44 }]),
    },
  })
  const actor = runtime.originalSocialActor(f.catalog, npcPath)
  assert.equal(actor.schema.length, 94)
  assert.equal(Object.keys(actor.fields).length, 94)
  assert.equal(Object.keys(actor.fieldOrigins).length, 94)
  assert.equal(actor.fields.NPC_WAIT, 0)
  assert.equal(actor.fieldOrigins.NPC_WAIT.from, 'instance')
  assert.equal(actor.fieldOrigins.NPC_AI_DATA.from, 'prototype')
  assert.equal(runtime.originalSocialIntCell(actor, 'NPC_REACTION_PC_IDX', 0).kind, 'null-array')
  assert.equal(runtime.originalSocialIntCell(actor, 'CRITTER_TECH_SKILL_IDX', 0).kind, 'empty-array')
  assert.equal(runtime.originalSocialIntCell(actor, 'NPC_REACTION_LEVEL_IDX', 0).kind, 'absent-slot')
  assert.deepEqual(runtime.originalSocialIntCell(actor, 'NPC_REACTION_LEVEL_IDX', 3), { kind: 'value', value: 44 })
  assert.ok(Object.isFrozen(actor.fields) && Object.isFrozen(actor.fieldOrigins) && Object.isFrozen(actor.references))
  assert.throws(() => runtime.originalSocialInt(actor, 'NOT_PRESENT'), runtime.OriginalSocialError)
})

test('canonical bytes/hash are deterministic across actor and registry input order without mutating source', () => {
  const f = fixture(),
    before = JSON.stringify(f.input),
    a = converter.prepareOriginalSocialCatalog(f.input)
  const b = converter.prepareOriginalSocialCatalog({
    ...f.input,
    registry: [...f.input.registry].reverse(),
    actors: [...f.input.actors].reverse(),
  })
  assert.deepEqual(a.bytes, b.bytes)
  assert.deepEqual(a.descriptor, b.descriptor)
  assert.equal(JSON.stringify(f.input), before)
  assert.equal(hash(a.bytes), a.descriptor.sha256)
  assert.ok(Object.isFrozen(a.catalog.actors[0].fields))
})

test('source hash/spans/prototype identity cannot drift or silently lose a field', () => {
  const f = fixture(),
    bad = structuredClone(f.mobile) as unknown as { fields: Record<string, unknown> }
  bad.fields.LOCATION = { kind: 'int64', low: 9, high: 2 }
  assert.throws(
    () =>
      converter.prepareOriginalSocialCatalog({
        ...f.input,
        actors: [f.input.actors[0], { ...f.input.actors[1], record: bad as unknown as Objects.OriginalObjectRecord }],
      }),
    /source bytes/,
  )
  const span = structuredClone(f.mobile) as unknown as { fieldSpans: Record<string, { offset: number }> }
  span.fieldSpans.LOCATION.offset++
  assert.throws(
    () =>
      converter.prepareOriginalSocialCatalog({
        ...f.input,
        actors: [f.input.actors[0], { ...f.input.actors[1], record: span as unknown as Objects.OriginalObjectRecord }],
      }),
    /source bytes/,
  )
  assert.throws(
    () =>
      converter.prepareOriginalSocialCatalog({
        ...f.input,
        actors: [{ ...f.input.actors[0], prototype: f.prototype }, f.input.actors[1]],
      }),
    /prototype|identity/i,
  )
})

test('unregistered GUID references and omitted/duplicate actors or world objects fail closed', () => {
  const f = fixture({ npc: { NPC_LEADER: id('guid', OUTSIDE) } })
  assert.throws(() => converter.prepareOriginalSocialCatalog(f.input), /outside the registered world/)
  const valid = fixture()
  assert.throws(
    () => converter.prepareOriginalSocialCatalog({ ...valid.input, actors: valid.input.actors.slice(0, 1) }),
    /Every registered/,
  )
  assert.throws(
    () =>
      converter.prepareOriginalSocialCatalog({
        ...valid.input,
        actors: [...valid.input.actors, valid.input.actors[1]],
      }),
    /registered source identity/,
  )
  assert.throws(
    () =>
      converter.prepareOriginalSocialCatalog({
        ...valid.input,
        registry: [...valid.input.registry, valid.input.registry[1]],
      }),
    /duplicate/,
  )
  assert.throws(
    () =>
      converter.prepareOriginalSocialCatalog({
        ...valid.input,
        registry: [{ ...valid.input.registry[0], sourcePath: '../16086.json' }, valid.input.registry[1]],
      }),
    /registered/,
  )
})

test('runtime requires exact catalog hash and independently matching complete loaded world', () => {
  const f = prepared(),
    bytes = Buffer.from(f.output.bytes)
  bytes[10] ^= 1
  assert.throws(
    () => runtime.readOriginalSocialCatalog(bytes, f.output.descriptor, f.world),
    error => error instanceof runtime.OriginalSocialError && error.code === 'INCOMPATIBLE_SOCIAL_CATALOG',
  )
  assert.throws(
    () => runtime.readOriginalSocialCatalog(f.output.bytes, f.output.descriptor, f.world.slice(0, 1)),
    /world registry/,
  )
  assert.throws(
    () =>
      runtime.readOriginalSocialCatalog(
        f.output.bytes,
        f.output.descriptor,
        f.world.map(row => ({ ...row, mapId: 'Other' })),
      ),
    /Loaded object/,
  )
  assert.throws(
    () =>
      runtime.readOriginalSocialCatalog(f.output.bytes, { ...f.output.descriptor, catalog: '../escape.json' }, f.world),
    /descriptor/,
  )
})

test('runtime validates schema completeness, raw sparse bytes/presence and canonical references after hash checking', () => {
  const f = prepared({ npc: { NPC_REACTION_LEVEL_IDX: sparse(4, [{ slot: 3, value: 44 }]) } })
  const mutations: ((x: any) => void)[] = [
    x => delete x.actors[0].fields.NAME,
    x => (x.actors[0].schema[0].name = 'GUESS'),
    x => (x.actors.find((a: any) => a.type === 'Npc').fieldOrigins.NPC_REACTION_PC_IDX.presence = 1),
    x => (x.actors.find((a: any) => a.type === 'Npc').fields.NPC_REACTION_LEVEL_IDX.mask = [1]),
    x => (x.actors.find((a: any) => a.type === 'Npc').references[0].target = 'Missing.json'),
    x => (x.registry.find((a: any) => a.type === 'Npc').originalId.raw = '00'.repeat(24)),
  ]
  for (const mutate of mutations) {
    const body = structuredClone(f.catalog)
    mutate(body)
    const altered = repack(body, f.output.descriptor)
    assert.throws(
      () => runtime.readOriginalSocialCatalog(altered.bytes, altered.descriptor, f.world),
      runtime.OriginalSocialError,
    )
  }
})

test('AI packets require all17 source values and used effect rows retain source hash/text', () => {
  const f = fixture()
  assert.throws(
    () =>
      converter.prepareOriginalSocialCatalog({
        ...f.input,
        aiPackets: { sourceEntry: 'owned/ai.mes', bytes: Buffer.from('{31}{1 2}') },
      }),
    /all17/,
  )
  assert.throws(
    () =>
      converter.prepareOriginalSocialCatalog({
        ...f.input,
        effectRules: { sourceEntry: 'owned/effect.mes', bytes: Buffer.from('{64}{}') },
      }),
    /Missing source effect/,
  )
  const good = prepared(),
    actor = runtime.originalSocialActorView(good.catalog, npcPath)
  assert.equal(actor.nameId, 300)
  assert.equal(actor.descriptionId, 400)
  assert.equal(actor.currentArtId, 0x28002000)
  assert.equal(actor.controller.kind, 'not-mind-controlled')
  assert.ok('aiPacket' in actor)
  assert.equal(actor.aiPacket!.values[5], 15)
  assert.equal(actor.aiPacket!.values[8], 2)
  assert.deepEqual(
    good.catalog.effectRules.rows.map(row => row.id),
    [64, 71, 82],
  )
})

test('reviewed ordinary effects derive source stats while raw baselines remain untouched', () => {
  const f = prepared(),
    before = JSON.stringify(f.catalog),
    pc = runtime.deriveReviewedOriginalOrdinaryStats(f.catalog, '16086.json'),
    npc = runtime.deriveReviewedOriginalOrdinaryStats(f.catalog, npcPath)
  assert.equal(pc.stats[7], 8)
  assert.equal(pc.stats[14], -7)
  assert.equal(pc.stats[15], 2)
  assert.equal(npc.stats[0], 15)
  assert.equal(npc.stats[4], 3)
  assert.equal(npc.stats[3], 7)
  assert.equal(npc.stats[7], 8)
  assert.equal(npc.stats[17], 2)
  assert.equal(npc.stats[19], 100)
  assert.deepEqual(npc.effectIds, [82, 71])
  assert.equal(JSON.stringify(f.catalog), before)
  assert.equal(
    runtime.originalSocialIntCell(runtime.originalSocialActor(f.catalog, npcPath), 'CRITTER_STAT_BASE_IDX', 4).kind,
    'value',
  )
})

test('ordinary helper rejects unreviewed flags, missing stats, changed effect cause/rows and extraordinary Beauty', () => {
  const variants: Parameters<typeof fixture>[0][] = [
    { npc: { SPELL_FLAGS: 1 } },
    { npc: { CRITTER_EFFECT_CAUSE_IDX: integers([0, 0]) } },
    { npc: { CRITTER_STAT_BASE_IDX: sparse(4, [{ slot: 4, value: 8 }]) } },
  ]
  for (const options of variants) {
    const f = prepared(options)
    assert.throws(
      () => runtime.deriveReviewedOriginalOrdinaryStats(f.catalog, npcPath),
      error => error instanceof runtime.OriginalSocialError && error.code === 'UNSUPPORTED_SOCIAL_PROFILE',
    )
  }
  const f = prepared(),
    body = structuredClone(f.catalog) as any
  body.effectRules.rows.find((row: any) => row.id === 82).text = 'st +99'
  body.effectRules.rows.find((row: any) => row.id === 82).textSha256 = hash(Buffer.from('st +99'))
  const changed = repack(body, f.output.descriptor),
    loaded = runtime.readOriginalSocialCatalog(changed.bytes, changed.descriptor, f.world)
  assert.throws(() => runtime.deriveReviewedOriginalOrdinaryStats(loaded, npcPath), /reviewed operation/)
  const stats = Array(28).fill(8)
  stats[3] = 20
  stats[17] = 1
  stats[19] = 0
  stats[26] = 1
  stats[27] = 0
  const extraordinary = prepared({ pc: { CRITTER_STAT_BASE_IDX: integers(stats) } })
  assert.throws(
    () => runtime.deriveReviewedOriginalOrdinaryStats(extraordinary.catalog, '16086.json'),
    /Extraordinary Beauty/,
  )
})

test('packed Persuasion training reads source bits6–7 only from an explicit stored slot', () => {
  const skills = Array(12).fill(0)
  skills[11] = 0xc0 | 23
  const f = prepared({ pc: { CRITTER_BASIC_SKILL_IDX: integers(skills) } })
  assert.equal(runtime.originalSourcePersuasionTraining(runtime.originalSocialActor(f.catalog, '16086.json')), 3)
  const absent = prepared({ pc: { CRITTER_BASIC_SKILL_IDX: null } })
  assert.throws(
    () => runtime.originalSourcePersuasionTraining(runtime.originalSocialActor(absent.catalog, '16086.json')),
    /explicitly stored/,
  )
})

test('initial snapshots bind source PC template to runtime0 and preserve explicit null-array accessors', () => {
  const f = prepared(),
    initial = runtime.initialOriginalSocialState(f.catalog, bindings(f.catalog))
  assert.deepEqual(initial.party.leaders, [
    { id: '0', followers: [] },
    { id: 'npc-a', followers: [] },
  ])
  assert.deepEqual(initial.party.members, [
    {
      id: 'npc-a',
      leaderId: null,
      state: 'unaffiliated',
      forcedFollower: false,
      jilted: false,
      waitDeadlineGameMs: null,
    },
  ])
  assert.equal(initial.reaction.npcs[0].slots.length, 10)
  assert.deepEqual(initial.reaction.npcs[0].slots[0], { pcId: null, level: 0, time: 0 })
  assert.equal(initial.reactionActors.find(row => row.type === 'Npc')!.baseReaction, 50)
  assert.throws(
    () =>
      runtime.initialOriginalSocialState(
        f.catalog,
        bindings(f.catalog).map(row => ({ ...row, id: '0' })),
      ),
    /binding/,
  )
})

test('source reaction sparse slots retain canonical PC identity, signed level and original timestamp', () => {
  const f = prepared({
    sourcePc: {},
    npc: {
      NPC_REACTION_PC_IDX: sparse(24, [
        { slot: 0, value: id('guid', PC) },
        { slot: 3, value: id('guid', PC) },
      ]),
      NPC_REACTION_LEVEL_IDX: sparse(4, [
        { slot: 0, value: -5 },
        { slot: 3, value: 72 },
      ]),
      NPC_REACTION_TIME_IDX: sparse(4, [
        { slot: 0, value: 59 },
        { slot: 3, value: 0 },
      ]),
    },
  })
  const initial = runtime.initialOriginalSocialState(f.catalog, bindings(f.catalog)),
    slots = initial.reaction.npcs[0].slots
  assert.deepEqual(slots[0], { pcId: 'pc-extra', level: -5, time: 59 })
  assert.deepEqual(slots[3], { pcId: 'pc-extra', level: 72, time: 0 })
  assert.deepEqual(slots[2], { pcId: null, level: 0, time: 0 })
})

test('reciprocal following, retained waiting leader and explicit source deadlines validate together', () => {
  const following = prepared({
    sourcePc: { CRITTER_FOLLOWER_IDX: sparse(24, [{ slot: 0, value: id('guid', NPC) }]) },
    npc: { NPC_LEADER: id('guid', PC) },
  })
  const joined = runtime.initialOriginalSocialState(following.catalog, bindings(following.catalog))
  assert.equal(joined.party.members[0].state, 'following')
  assert.equal(joined.party.members[0].leaderId, 'pc-extra')
  const waiting = prepared({ sourcePc: {}, npc: { NPC_LEADER: id('guid', PC), NPC_FLAGS: 2 | 8 } })
  assert.throws(
    () => runtime.initialOriginalSocialState(waiting.catalog, bindings(waiting.catalog)),
    /original wait event/,
  )
  const state = runtime.initialOriginalSocialState(waiting.catalog, bindings(waiting.catalog), [
    { sourcePath: npcPath, deadlineGameMs: 7200000 },
  ])
  assert.equal(state.party.members[0].state, 'waiting')
  assert.equal(state.party.members[0].leaderId, 'pc-extra')
  assert.equal(state.party.members[0].waitDeadlineGameMs, 7200000)
  const corrupt = prepared({ sourcePc: {}, npc: { NPC_LEADER: id('guid', PC) } })
  assert.throws(
    () => runtime.initialOriginalSocialState(corrupt.catalog, bindings(corrupt.catalog)),
    /reciprocal|party/i,
  )
})

test('sparse active follower slots are explicitly unsupported instead of silently compacted', () => {
  const f = prepared({
    sourcePc: { CRITTER_FOLLOWER_IDX: sparse(24, [{ slot: 3, value: id('guid', NPC) }]) },
    npc: { NPC_LEADER: id('guid', PC) },
  })
  assert.throws(
    () => runtime.initialOriginalSocialState(f.catalog, bindings(f.catalog)),
    /Sparse active follower slots/,
  )
})
