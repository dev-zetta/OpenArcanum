// SPDX-License-Identifier: GPL-3.0-or-later
// Owned version119 source records; no retail objects, dialogue or key data.
import type * as Objects from '../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type * as Converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as Social from '../dist-types/server/dialogue/OriginalSocialCatalog'
import type OriginalConversationState from '../dist-types/server/authority/OriginalConversationState'
import type CharacterProgression from '../dist-types/server/authority/CharacterProgression'
import type ScriptEngine from '../dist-types/shared/scripting/ScriptEngine'
import type Flags from '../dist-types/shared/Flags'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
import type { AuthorityMap, AuthorityEntity, ActorEntity } from '../dist-types/server/authority/AuthorityTypes'
import type { DialogueEffect } from '../dist-types/server/dialogue/OriginalDialogueSyntax'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let objects: typeof Objects,
  converter: typeof Converter,
  social: typeof Social,
  State: typeof OriginalConversationState,
  Progression: typeof CharacterProgression,
  Engine: typeof ScriptEngine,
  FlagSet: typeof Flags
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts';",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts';",
        "export * as social from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog.ts';",
        "export { default as State } from './@openarcanum/agate/src/server/authority/OriginalConversationState.ts';",
        "export { default as Progression } from './@openarcanum/agate/src/server/authority/CharacterProgression.ts';",
        "export { default as Engine } from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts';",
        "export { default as FlagSet } from './@openarcanum/agate/src/shared/Flags.ts';",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-party-key-queries.ts',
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
  ;({ objects, converter, social, State, Progression, Engine, FlagSet } = compiled.exports)
})

const GUIDS = [
  '11111111-2222-4333-8444-555555555555',
  '22222222-3333-4444-8555-666666666666',
  '33333333-4444-4555-8666-777777777777',
  '44444444-5555-4666-8777-888888888888',
] as const
const IDS = GUIDS.map(guid => `Owned/Sector/0/0/Npc/${guid}.json`)
const [A, B, C, D] = IDS as [string, string, string, string]
function objectId(kind: 'prototype' | 'blocked' | 'guid', value: number | string = 0): Objects.OriginalObjectId {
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
  return objects.decodeOriginalObjectId(bytes)
}
function sparse(
  size: number,
  rows: readonly { slot: number; value: number | Objects.OriginalObjectId }[],
): Objects.OriginalSparseArray {
  const mask: number[] = []
  const entries = rows.map(row => {
    while (mask.length <= row.slot >>> 5) mask.push(0)
    mask[row.slot >>> 5] = (mask[row.slot >>> 5]! | (2 ** (row.slot & 31))) >>> 0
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
const ints = (values: readonly number[]) =>
  sparse(
    4,
    values.map((value, slot) => ({ slot, value })),
  )
function record(
  typeId: 15 | 16,
  storage: 'prototype' | 'mobile',
  fields: Record<string, Objects.OriginalFieldValue>,
  guid: string = GUIDS[0],
): Objects.OriginalObjectRecord {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId]!,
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
      if (Object.hasOwn(all, field.name)) mask[index >>> 5] = (mask[index >>> 5]! | (2 ** (index & 31))) >>> 0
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
    prototypeId: storage === 'prototype' ? objectId('blocked') : objectId('prototype', prototype),
    serializedId: storage === 'prototype' ? objectId('prototype', prototype) : objectId('guid', guid),
    fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
    sections,
    fields: all,
    fieldSpans: {},
  }
  return objects.parseOriginalObject(objects.encodeOriginalObject(original), { storage, sourceEntry })
}
function fixture(t: import('node:test').TestContext, options: { nested?: boolean; bound?: boolean } = {}) {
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
    CRITTER_BASIC_SKILL_IDX: ints(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: ints(Array(4).fill(0)),
  }
  const name = 'Owned player',
    pcSource = record(15, 'prototype', {
      ...common,
      NAME: 100,
      DESCRIPTION: 200,
      PC_PLAYER_NAME: { kind: 'string', text: name, bytes: Buffer.from(name).toString('hex') },
      CRITTER_STAT_BASE_IDX: ints(pcStats),
      CRITTER_EFFECTS_IDX: ints([64]),
      CRITTER_EFFECT_CAUSE_IDX: ints([0]),
    })
  const npcPrototype = record(16, 'prototype', {
    ...common,
    NAME: 300,
    DESCRIPTION: 400,
    CRITTER_STAT_BASE_IDX: ints(npcStats),
    CRITTER_FLAGS: 0x08000000,
    NPC_FLAGS: 2,
    NPC_AI_DATA: 31,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 7,
    NPC_WAIT: 2,
    CRITTER_EFFECTS_IDX: ints([82, 71]),
    CRITTER_EFFECT_CAUSE_IDX: ints([2, 0]),
  })
  const mobiles = GUIDS.map((guid, index) =>
    record(
      16,
      'mobile',
      {
        LOCATION: { kind: 'int64', low: index + 1, high: 2 },
        ...(options.nested && index === 0
          ? {
              CRITTER_FOLLOWER_IDX: sparse(24, [
                { slot: 0, value: objectId('guid', GUIDS[2]) },
                { slot: 1, value: objectId('guid', GUIDS[1]) },
              ]),
            }
          : {}),
        ...(options.nested && (index === 1 || index === 2) ? { NPC_LEADER: objectId('guid', GUIDS[0]) } : {}),
      },
      guid,
    ),
  )
  const registry: Converter.OriginalSocialRegistryEntry[] = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: pcSource.serializedId,
    },
    ...mobiles.map((mobile, index) => ({
      sourcePath: IDS[index]!,
      mapId: 'Owned',
      type: 'Npc' as const,
      prototype: 17256,
      role: 'source' as const,
      originalId: mobile.serializedId,
    })),
  ]
  const actors: Converter.OriginalSocialActorInput[] = [
    { sourcePath: '16086.json', mapId: 'Owned', record: pcSource, prototype: pcSource },
    ...mobiles.map((mobile, index) => ({
      sourcePath: IDS[index]!,
      mapId: 'Owned',
      record: mobile,
      prototype: npcPrototype,
    })),
  ]
  const output = converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-party-key-v1',
    registry,
    actors,
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    },
    effectRules: {
      sourceEntry: 'owned/effect.mes',
      bytes: Buffer.from('{64}{}\n{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{82}{st +1, in -1}\n'),
    },
  })
  const catalog = social.readOriginalSocialCatalog(
    output.bytes,
    output.descriptor,
    registry.map(({ originalId, ...row }) => row),
  )
  const entities = new Map<string, AuthorityEntity>(),
    map = { id: 'Owned', entityManager: { entities } } as unknown as AuthorityMap
  const inventory = () => ({ inventory: [], inventoryIndex: 0, inventorySource: 0 })
  const player = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, flags: new FlagSet(), location: { x: 1, y: 2 } },
    critter: {
      ...inventory(),
      flags: new FlagSet(),
      progressionSupported: true,
      stats: { magicPoints: 0, techPoints: 0 },
    },
    pc: { background: 0 },
    spell: { flags: new FlagSet() },
    visual: { getCurrent: () => ({ armor: 'Underwear' }) },
  } as unknown as ActorEntity
  const npcs = GUIDS.map(
    (guid, index) =>
      ({
        id: guid,
        sourcePath: IDS[index]!,
        map,
        base: { type: 'Npc', prototype: 17256, flags: new FlagSet(), location: { x: index + 1, y: 1 } },
        critter: { ...inventory(), flags: new FlagSet() },
        npc: { flags: new FlagSet() },
      }) as unknown as AuthorityEntity,
  )
  entities.set(player.id, player)
  for (const npc of npcs) entities.set(npc.id, npc)
  const attributes = Object.fromEntries(
    ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
      id => [id, 8],
    ),
  )
  const progression = new Progression(player, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
  })
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  let publishedFollowers = 0
  const state = new State({
    map,
    player,
    catalog,
    progression,
    targetIds: IDS,
    clockMs: () => engine.clockMs,
    areaId: () => 1,
    npcName: () => 'Owned speaker',
    prepareFollowers: candidate => {
      const before = publishedFollowers,
        next = candidate.leaders.find(row => row.id === '0')!.followers.length
      return [
        {
          apply() {
            publishedFollowers = next
          },
          rollback() {
            publishedFollowers = before
          },
        },
      ]
    },
  })
  const bySource = new Map<string, AuthorityEntity>([['0', player], ...npcs.map(npc => [npc.sourcePath, npc] as const)])
  const engine = new Engine({
    host: {
      getObject: id => {
        const entity = bySource.get(id)
        return entity ? { id, type: entity.base.type } : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: script => state.finalizeDraft(script),
    },
    resolver: { contentIdentity: 'owned-party-key-queries', resolve: () => undefined },
  })
  if (options.bound !== false) state.bindScriptEngine(engine)
  t.after(() => engine.dispose())
  return { state, engine, player, npcs, publishedFollowers: () => publishedFollowers }
}
const diagnostic = {
  dialogueId: 1,
  sourceEntry: 'owned/party.dlg',
  sourceProfile: 'owned-party-key-v1',
  sourceSha256: 'a'.repeat(64),
  recordId: 1,
  source: { offset: 0, line: 1, column: 1 },
  fieldIndex: 6,
  fieldOffset: 0,
}
function effect(kind: 'join' | 'unwait' | 'wait' | 'dismiss'): DialogueEffect {
  return kind === 'join' || kind === 'unwait'
    ? { kind, ignoreCapacity: false, successLine: 2, diagnostic }
    : { kind, diagnostic }
}

test('candidate direct followers share join, wait, unwait and dismissal with the cached social draft', t => {
  const f = fixture(t),
    beforeRng = f.engine.snapshot().rng
  const transaction = f.engine.prepareDraft(script => {
    assert.equal(f.state.leaderId(B, script), null, 'key lookup first resolves the guarded cached party root')
    assert.equal(f.state.pcLeaderId(B, script), null)
    assert.equal(f.state.activeFollowers('0', script).length, 0)
    const first = f.state.draft(f.player, script),
      nested = f.state.draft(f.player, script)
    assert.equal(first === nested, true)
    const joinedB = first.effect(B, effect('join')),
      joinedA = nested.effect(A, effect('join'))
    assert.equal(joinedB ? joinedB.kind : undefined, 'admitted')
    assert.equal(joinedA ? joinedA.kind : undefined, 'admitted')
    assert.equal(f.state.activeFollowers('0', script).join('|'), [B, A].join('|'))
    assert.equal(first.activeFollowers!('0').join('|'), [B, A].join('|'))
    assert.equal(f.state.activeFollowers('0').length, 0, 'candidate membership stays private before commit')
    first.effect(B, effect('wait'))
    assert.equal(f.state.activeFollowers('0', script).join('|'), A)
    assert.equal(f.state.leaderId(B, script), '0', 'waiting preserves the leader but removes active membership')
    nested.effect(B, effect('unwait'))
    assert.equal(
      f.state.activeFollowers('0', script).join('|'),
      [A, B].join('|'),
      'unwait appends in native direct order',
    )
    first.effect(A, effect('dismiss'))
    assert.equal(f.state.activeFollowers('0', script).join('|'), B)
    assert.equal(f.state.leaderId(A, script), null)
    script.random(1, 100)
  })
  transaction.commit()
  assert.equal(f.state.activeFollowers('0').join('|'), B)
  assert.equal(f.publishedFollowers(), 1)
  transaction.rollback()
  assert.equal(f.state.activeFollowers('0').length, 0)
  assert.equal(f.publishedFollowers(), 0)
  assert.equal(f.engine.snapshot().rng, beforeRng)
})

test('source nesting preserves direct sibling order and never filters Off, dead or distant members', t => {
  const f = fixture(t, { nested: true })
  f.npcs[1]!.scriptOff = true
  f.npcs[2]!.base.health = { points: 1, adjustment: 0, damage: 1 }
  f.npcs[2]!.base.location.x = 10000
  assert.equal(f.state.activeFollowers(A).join('|'), [C, B].join('|'))
  const transaction = f.engine.prepareDraft(script => {
    const pending = f.state.draft(f.player, script)
    const joinedD = pending.effect(D, effect('join')),
      joinedA = pending.effect(A, effect('join'))
    assert.equal(joinedD ? joinedD.kind : undefined, 'admitted')
    assert.equal(joinedA ? joinedA.kind : undefined, 'admitted')
    assert.equal(f.state.activeFollowers('0', script).join('|'), [D, A].join('|'), 'root query excludes grandchildren')
    assert.equal(f.state.activeFollowers(A, script).join('|'), [C, B].join('|'))
    assert.equal(f.state.activeFollowers(C, script).length, 0)
  })
  transaction.commit()
  assert.equal(f.state.activeFollowers('0').join('|'), [D, A].join('|'))
  assert.equal(f.state.activeFollowers(A).join('|'), [C, B].join('|'))
  transaction.rollback()
  assert.equal(f.state.activeFollowers('0').length, 0)
  assert.equal(f.state.activeFollowers(A).join('|'), [C, B].join('|'))
})

test('candidate follower queries require the bound engine and reject foreign or revoked drafts', t => {
  const unbound = fixture(t, { bound: false })
  assert.throws(
    () =>
      unbound.engine.prepareDraft(script => {
        unbound.state.activeFollowers('0', script)
      }),
    /bound script engine/,
  )
  const f = fixture(t),
    other = fixture(t)
  assert.throws(
    () =>
      other.engine.prepareDraft(script => {
        f.state.activeFollowers('0', script)
      }),
    /this engine's active draft/,
  )
  let retained!: ScriptTransactionDraft
  let retainedApi!: ReturnType<OriginalConversationState['draft']>
  const transaction = f.engine.prepareDraft(script => {
    retained = script
    f.state.activeFollowers('0', script)
    retainedApi = f.state.draft(f.player, script)
  })
  assert.throws(() => f.state.activeFollowers('0', retained), /no longer active|expired|active draft/)
  assert.throws(() => retainedApi.activeFollowers!('0'), /expired/)
  transaction.rollback()
  assert.equal(f.state.activeFollowers('0').length, 0)
  assert.equal(other.state.activeFollowers('0').length, 0)
})

test('follower queries and social effects remain isolated between real world services', t => {
  const f = fixture(t),
    other = fixture(t)
  const transaction = f.engine.prepareDraft(script => {
    f.state.draft(f.player, script).effect(A, effect('join'))
    assert.equal(f.state.activeFollowers('0', script).join('|'), A)
    assert.equal(other.state.activeFollowers('0').length, 0)
  })
  transaction.commit()
  assert.equal(f.state.activeFollowers('0').join('|'), A)
  assert.equal(other.state.activeFollowers('0').length, 0)
  transaction.rollback()
  assert.equal(f.state.activeFollowers('0').length, 0)
  assert.equal(other.state.activeFollowers('0').length, 0)
})

test('late default faults roll back the queried party, instance flags, follower effects and RNG together', t => {
  const f = fixture(t),
    beforeRng = f.engine.snapshot().rng,
    beforeFlags = f.state.readFlags(A).npcFlags
  const transaction = f.engine.prepareDraft(script => {
    f.state.activeFollowers('0', script)
    f.state.draft(f.player, script).effect(A, effect('join'))
    assert.equal(f.state.activeFollowers('0', script).join('|'), A)
    script.random(1, 100)
    script.enlist({
      apply() {
        throw new Error('Owned late portal default failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => transaction.commit(), /Owned late portal default failure/)
  assert.equal(f.state.activeFollowers('0').length, 0)
  assert.equal(f.publishedFollowers(), 0)
  assert.equal(f.state.readFlags(A).npcFlags, beforeFlags)
  assert.equal(f.engine.snapshot().rng, beforeRng)
})

test('each read-only-first party query guards party generation through the later commit', t => {
  for (const query of ['followers', 'leader', 'pc-leader'] as const) {
    const f = fixture(t)
    const transaction = f.engine.prepareDraft(script => {
      if (query === 'followers') assert.equal(f.state.activeFollowers('0', script).length, 0)
      else if (query === 'leader') assert.equal(f.state.leaderId(A, script), null)
      else assert.equal(f.state.pcLeaderId(A, script), null)
    })
    const before = f.state.party.snapshot()
    const external = f.state.party.prepareRestore({
      version: 1,
      leaders: before.leaders.map(row => (row.id === '0' ? { ...row, followers: [A] } : row)),
      members: before.members.map(row => (row.id === A ? { ...row, leaderId: '0', state: 'following' } : row)),
    })
    external.apply()
    assert.throws(() => transaction.commit(), /Stale prepared party transition/, query)
    assert.equal(f.state.activeFollowers('0').join('|'), A, 'failed read transaction cannot overwrite a newer party')
    assert.equal(f.publishedFollowers(), 0)
    external.rollback()
    assert.equal(f.state.activeFollowers('0').length, 0)
  }
})
