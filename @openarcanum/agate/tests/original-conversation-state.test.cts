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
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const {before, test} = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'), crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & {_nodeModulePaths(root: string): string[]}
let converter: typeof Converter, objects: typeof Objects, runtime: typeof Runtime, State: typeof OriginalConversationState,
  Progression: typeof CharacterProgression, Engine: typeof ScriptEngine, FlagSet: typeof Flags
let writes: typeof import('../dist-types/server/authority/InventoryOwnership')['prepareOwnWrites']
before(async () => {
  const root=path.resolve(__dirname,'../../..'),{build}=await import('esbuild')
  const result=await build({stdin:{contents:[
    "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
    "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
    "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog.ts'",
    "export {default as State} from './@openarcanum/agate/src/server/authority/OriginalConversationState.ts'",
    "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression.ts'",
    "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts'",
    "export {default as FlagSet} from './@openarcanum/agate/src/shared/Flags.ts'",
    "export {prepareOwnWrites as writes} from './@openarcanum/agate/src/server/authority/InventoryOwnership.ts'",
  ].join('\n'),resolveDir:root,sourcefile:'owned-social-state.ts'},bundle:true,platform:'node',format:'cjs',target:'node24',write:false})
  const compiled=new Module(__filename+'.bundle.cjs',module) as InstanceType<typeof Module>&{_compile(source:string,file:string):void}
  compiled.filename=__filename+'.bundle.cjs';compiled.paths=Module._nodeModulePaths(root);compiled._compile(result.outputFiles[0]!.text,compiled.filename)
  ;({converter,objects,runtime,State,Progression,Engine,FlagSet,writes}=compiled.exports)
})
const NPC = '11111111-2222-4333-8444-555555555555', PC = '66666666-7777-4888-8999-AAAAAAAAAAAA', OUTSIDE = 'BBBBBBBB-CCCC-4DDD-8EEE-FFFFFFFFFFFF'
const npcPath = `Owned/Sector/0/0/Npc/${NPC}.json`, sourcePcPath = `Owned/Sector/0/0/Pc/${PC}.json`
const hash = (value: Uint8Array) => crypto.createHash('sha256').update(value).digest('hex')
function id(kind: 'prototype' | 'blocked' | 'null' | 'guid', value?: number | string): Objects.OriginalObjectId {
  const bytes = Buffer.alloc(24); bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : kind === 'guid' ? 2 : 0)
  if (kind === 'prototype') bytes.writeUInt32LE(value as number, 8)
  if (kind === 'guid') {const [a, b, c, d, e] = (value as string).split('-'); bytes.writeUInt32LE(parseInt(a, 16), 8); bytes.writeUInt16LE(parseInt(b, 16), 12); bytes.writeUInt16LE(parseInt(c, 16), 14); Buffer.from(d + e, 'hex').copy(bytes, 16)}
  return objects.decodeOriginalObjectId(bytes)
}
function sparse(size: number, values: readonly {slot: number; value: number | Objects.OriginalObjectId}[]): Objects.OriginalSparseArray {
  const mask: number[] = [], entries = [...values].sort((a, b) => a.slot - b.slot).map(row => {
    while (mask.length <= row.slot >>> 5) mask.push(0)
    mask[row.slot >>> 5] = (mask[row.slot >>> 5] | 2 ** (row.slot & 31)) >>> 0
    const bytes = typeof row.value === 'number' ? Buffer.alloc(size) : objects.encodeOriginalObjectId(row.value)
    if (typeof row.value === 'number') bytes.writeInt32LE(row.value)
    return {slot: row.slot, bytes: bytes.toString('hex'), value: typeof row.value === 'number' ? bytes.toString('hex') : row.value}
  })
  return {kind: 'sparse-array', elementSize: size, serializedBitsetId: 17, mask, entries}
}
function integers(values: readonly number[]): Objects.OriginalSparseArray {return sparse(4, values.map((value, slot) => ({slot, value})))}
function object(typeId: 15 | 16, storage: 'prototype' | 'mobile', fields: Record<string, Objects.OriginalFieldValue>, guid = NPC): Objects.OriginalObjectRecord {
  const schema = objects.ORIGINAL_OBJECT_SCHEMAS[typeId], all: Record<string, Objects.OriginalFieldValue> = {}
  if (storage === 'prototype') for (const section of schema.sections) for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
  Object.assign(all, fields)
  const prototype = typeId === 15 ? 16086 : 17256, sourceEntry = `owned/${storage === 'prototype' ? prototype + '.pro' : guid + '.mob'}`
  const sections = schema.sections.map(section => {const mask = Array.from({length: Math.ceil(section.fields.length / 32)}, () => 0); section.fields.forEach((field, index) => {if (Object.hasOwn(all, field.name)) mask[index >>> 5] = (mask[index >>> 5] | 2 ** (index & 31)) >>> 0}); return {name: section.name, mask, source: {offset: 0, length: 0}}})
  const original: Objects.OriginalObjectRecord = {format: 'openarcanum-original-object', storage, version: 119, sourceEntry, sourceSha256: '', source: {offset: 0, length: 0}, prototype, type: schema.name, typeId,
    prototypeId: storage === 'prototype' ? id('blocked') : id('prototype', prototype), serializedId: storage === 'prototype' ? id('prototype', prototype) : id('guid', guid), fieldCount: storage === 'prototype' ? null : Object.keys(all).length, sections, fields: all, fieldSpans: {}}
  return objects.parseOriginalObject(objects.encodeOriginalObject(original), {storage, sourceEntry})
}
function fixture(options: {npc?: Record<string, Objects.OriginalFieldValue>; npcPrototype?: Record<string, Objects.OriginalFieldValue>; pc?: Record<string, Objects.OriginalFieldValue>; sourcePc?: Record<string, Objects.OriginalFieldValue>} = {}) {
  const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0], npcStats = [...pcStats]
  npcStats[0] = 10; npcStats[1] = 10; npcStats[17] = 2; npcStats[18] = 2100; npcStats[19] = 100; npcStats[21] = 0; npcStats[27] = 7
  const common = {FLAGS: 16432, CURRENT_AID: 0x28002000, CRITTER_BASIC_SKILL_IDX: integers(Array(12).fill(0)), CRITTER_TECH_SKILL_IDX: integers(Array(4).fill(0))}
  const player = object(15, 'prototype', {...common, NAME: 100, DESCRIPTION: 200, CRITTER_STAT_BASE_IDX: integers(pcStats), CRITTER_EFFECTS_IDX: integers([64]), CRITTER_EFFECT_CAUSE_IDX: integers([0]), ...options.pc})
  const prototype = object(16, 'prototype', {...common, NAME: 300, DESCRIPTION: 400, CRITTER_STAT_BASE_IDX: integers(npcStats), CRITTER_FLAGS: 0x08000000, NPC_FLAGS: 2, NPC_AI_DATA: 31, NPC_REACTION_BASE: 50, NPC_SOCIAL_CLASS: 7, NPC_WAIT: 2,
    CRITTER_EFFECTS_IDX: integers([82, 71]), CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]), ...options.npcPrototype})
  const mobile = object(16, 'mobile', {LOCATION: {kind: 'int64', low: 1, high: 2}, ...options.npc})
  const registry: Converter.OriginalSocialRegistryEntry[] = [{sourcePath: '16086.json', mapId: 'Owned', type: 'Pc', prototype: 16086, role: 'controlled-prototype', originalId: player.serializedId},
    {sourcePath: npcPath, mapId: 'Owned', type: 'Npc', prototype: 17256, role: 'source', originalId: mobile.serializedId}]
  const actors: Converter.OriginalSocialActorInput[] = [{sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player}, {sourcePath: npcPath, mapId: 'Owned', record: mobile, prototype}]
  if (options.sourcePc) {const pc = object(15, 'mobile', {LOCATION: {kind: 'int64', low: 3, high: 4}, ...options.sourcePc}, PC); registry.push({sourcePath: sourcePcPath, mapId: 'Owned', type: 'Pc', prototype: 16086, role: 'source', originalId: pc.serializedId}); actors.push({sourcePath: sourcePcPath, mapId: 'Owned', record: pc, prototype: player})}
  const rule = (terms: readonly (readonly [string, number])[]) => terms.map(([key, value]) => `${key} ${value >= 0 ? '+' : ''}${value}`).join(', ')
  const effectRules = {sourceEntry: 'owned/effect.mes', bytes: Buffer.from(`{64}{}\n{71}{${rule([['st', 4], ['resistdamage', 10], ['be', -1], ['in', -4], ['prowling', -2]])}}\n{82}{${rule([['st', 1], ['in', -1]])}}\n`)}
  const aiPackets = {sourceEntry: 'owned/ai.mes', bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n')}
  const input = {sourceProfile: 'owned-social-v1', registry, actors, aiPackets, effectRules}
  return {input, player, mobile, prototype, world: registry.map(({originalId, ...row}) => row)}
}
function prepared(options: Parameters<typeof fixture>[0] = {}) {const f = fixture(options), output = converter.prepareOriginalSocialCatalog(f.input), catalog = runtime.readOriginalSocialCatalog(output.bytes, output.descriptor, f.world); return {...f, output, catalog}}
function repack(catalog: Converter.OriginalSocialCatalog | Runtime.OriginalSocialCatalog, descriptor: Converter.OriginalSocialDescriptor) {const bytes = Buffer.from(converter.canonicalOriginalSocialJson(catalog)); return {bytes, descriptor: {...descriptor, sha256: hash(bytes)}}}
function bindings(catalog: Runtime.OriginalSocialCatalog) {return catalog.actors.map(actor => ({sourcePath: actor.sourcePath, id: actor.sourcePath === '16086.json' ? '0' : actor.type === 'Pc' ? 'pc-extra' : 'npc-a'}))}

function stateFixture() {
  const name = 'Owned player', f = prepared({pc: {PC_PLAYER_NAME: {kind: 'string', text: name, bytes: Buffer.from(name).toString('hex')}}})
  const entities = new Map<string, AuthorityEntity>(), map = {id: 'Owned', entityManager: {entities}} as unknown as AuthorityMap
  const emptyInventory = () => ({inventory: [], inventoryIndex: 0, inventorySource: 0})
  const player = {id: '0', sourcePath: '16086.json', map, base: {type: 'Pc', prototype: 16086, flags: new FlagSet(), location: {x: 1, y: 2}},
    critter: {...emptyInventory(), flags: new FlagSet(), progressionSupported: true}, visual: {getCurrent: () => ({armor: 'Underwear'})}} as unknown as AuthorityEntity
  const npc = {id: NPC, sourcePath: npcPath, map, base: {type: 'Npc', prototype: 17256, flags: new FlagSet(), location: {x: 1, y: 1}},
    critter: {...emptyInventory(), flags: new FlagSet()}, npc: {flags: new FlagSet()}} as unknown as AuthorityEntity
  entities.set(player.id, player); entities.set(npc.id, npc)
  const attributes = Object.fromEntries(['strength','dexterity','constitution','beauty','intelligence','perception','willpower','charisma'].map(id => [id,8]))
  const progression = new Progression(player as any, {version: 2, actorId: '16086.json', profile: 'neutral-human', baseline: {experiencePoints: 0, level: 1, unspentPoints: 5, attributes}})
  progression.bindQuests(new Map()); progression.bindEncounters({}, () => [])
  let followerState: unknown = null
  let orderBatches: readonly (readonly unknown[])[] = []
  const state = new State({map, player, catalog: f.catalog, progression, targetIds: [npcPath], clockMs: () => engine.clockMs,
    areaId: () => 1, npcName: () => 'Owned speaker', prepareFollowers: (candidate, _script, orders) => {
      const before = followerState, previousOrders = orderBatches
      return [{apply() {followerState = candidate; orderBatches = [...previousOrders, structuredClone(orders)]},
        rollback() {followerState = before; orderBatches = previousOrders}}]
    }})
  const engine = new Engine({host: {getObject: id => id === '0' ? {id, type: 'Pc'} : id === npcPath ? {id, type: 'Npc'} : null,
    isOff: () => false, prepareObjectWrites: () => ({apply() {}, rollback() {}}), finalizeDraft: draft => state.finalizeDraft(draft), emitPresentation() {}},
    resolver: {contentIdentity: 'owned-source-social-state', resolve: () => undefined}})
  const transaction = (action: (draft: ReturnType<OriginalConversationState['draft']>, script: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => void) =>
    engine.prepareDraft(script => {const draft = state.draft(player, script); action(draft, script); for (const participant of draft.prepare()) script.enlist(participant)})
  return {...f, state, engine, progression, player, npc, entities, transaction, follower: () => followerState, orders: () => orderBatches}
}
const diagnostic = {dialogueId: 1, sourceEntry: 'owned/test.dlg', sourceProfile: 'owned-social-v1', sourceSha256: 'a'.repeat(64),
  recordId: 1, source: {offset: 0, line: 1, column: 1}, fieldIndex: 6, fieldOffset: 0}
const effect = (kind: 'join' | 'wait' | 'dismiss' | 'combat' | 'reaction-delta' | 'spread-out' | 'stay-close', delta = 0): DialogueEffect => kind === 'join' ?
  {kind, ignoreCapacity: false, successLine: 2, diagnostic} : kind === 'reaction-delta' ? {kind, delta, diagnostic} : {kind, diagnostic}

test('item maintenance and dialogue flags share one candidate even after social participants prepare', () => {
  const f = stateFixture(), before = f.state.snapshot(), originalSet = (f.npc.npc as any).flags._set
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
  const f = stateFixture(), before = f.state.snapshot(), originalSet = (f.npc.npc as any).flags._set
  const transaction = f.engine.prepareDraft(script => {
    f.state.stageNpcCheckWield(npcPath, script)
    const social = f.state.draft(f.player, script)
    social.effect(npcPath, effect('spread-out'))
    for (const participant of social.prepare()) script.enlist(participant)
    script.enlist({apply() {throw new Error('late item failure')}, rollback() {}})
  })
  assert.throws(() => transaction.commit(), /late item failure/)
  assert.deepEqual(f.state.snapshot(), before)
  assert.strictEqual((f.npc.npc as any).flags._set, originalSet)
})

test('source social facts use normal purchased CH, keep computed reaction43 and recruit the same owned NPC', () => {
  const f = stateFixture(), before = f.state.snapshot(), transaction = f.transaction(draft => {
    draft.begin(npcPath); const facts = draft.facts(npcPath,0)
    assert.equal(facts.charisma,8); assert.equal(facts.reaction,43); assert.equal(facts.met,false)
    assert.equal(draft.greeting(npcPath).npcDumb,true)
  })
  transaction.commit(); assert.equal(f.state.reaction.met(npcPath,'0'),false)
  f.transaction(draft => draft.close(npcPath)).commit(); assert.equal(f.state.reaction.met(npcPath,'0'),true)
  const purchase = writes(f.progression.purchaseWrites('charisma')); purchase.apply()
  assert.equal(f.progression.view().attributes!.find(row => row.id==='charisma')!.value,9); assert.equal(f.progression.view().unspentPoints,4)
  f.transaction(draft => {assert.equal(draft.facts(npcPath,0).charisma,9); assert.equal(draft.facts(npcPath,0).reaction,43)
    assert.deepEqual(draft.effect(npcPath,effect('join')),{kind:'admitted'}); assert.equal(draft.leaderId(npcPath),'0')}).commit()
  assert.equal(f.state.party.leaderId(npcPath),'0'); assert.strictEqual(f.entities.get(NPC),f.npc); assert.notDeepEqual(f.state.snapshot(),before)
})

test('SO stages its flag before one scheduling request and repeated SO cannot retry until SC clears it', () => {
  const f = stateFixture(), flags = (f.npc.npc as any).flags
  f.transaction(draft => draft.effect(npcPath, effect('join'))).commit()
  const before = f.orders().length, pending = f.transaction(draft => draft.effect(npcPath, effect('spread-out')))
  assert.equal(flags.has('AiSpreadOut'), false, 'preparation cannot change the live source flag')
  assert.equal(f.orders().length, before)
  pending.commit()
  assert.equal(flags.has('AiSpreadOut'), true)
  assert.deepEqual(f.orders().at(-1), [{id: npcPath, kind: 'spread-out', leaderId: '0'}])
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
  assert.deepEqual(f.orders().at(-1), [{id: npcPath, kind: 'spread-out', leaderId: null}, {id: npcPath, kind: 'spread-out', leaderId: '0'}])
  assert.equal((f.npc.npc as any).flags.has('AiSpreadOut'), true)
  const unaffiliated = stateFixture()
  unaffiliated.transaction(draft => draft.effect(npcPath, effect('spread-out'))).commit()
  assert.equal(unaffiliated.state.party.leaderId(npcPath), null)
  assert.equal((unaffiliated.npc.npc as any).flags.has('AiSpreadOut'), true)
  unaffiliated.transaction(draft => draft.effect(npcPath, effect('spread-out'))).commit()
  assert.equal(unaffiliated.orders().length, 1)
})

test('late source-order faults roll back flag descriptors, requests, party state and world RNG together', () => {
  const f = stateFixture(), before = f.state.snapshot(), scriptBefore = f.engine.snapshot(), flags = (f.npc.npc as any).flags._set
  const pending = f.engine.prepareDraft(script => {
    const draft = f.state.draft(f.player, script)
    script.random(1, 100); draft.effect(npcPath, effect('join')); draft.effect(npcPath, effect('spread-out'))
    for (const participant of draft.prepare()) script.enlist(participant)
    script.enlist({apply() {throw new Error('Owned late order fault')}, rollback() {}})
  })
  assert.throws(() => pending.commit(), /Owned late order fault/)
  assert.deepEqual(f.state.snapshot(), before); assert.deepEqual(f.engine.snapshot(), scriptBefore)
  assert.strictEqual((f.npc.npc as any).flags._set, flags); assert.deepEqual(f.orders(), [])
})

test('the spread flag restores independently of a queued AI goal, including a failed scheduling attempt', () => {
  const f = stateFixture(), clean = f.state.snapshot()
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
  const f = stateFixture(), before = f.state.snapshot(), npcFlags = (f.npc.npc as any).flags._set
  const transaction = f.engine.prepareDraft(script => {
    const draft = f.state.draft(f.player,script); draft.begin(npcPath); draft.effect(npcPath,effect('join')); draft.effect(npcPath,effect('reaction-delta',-5))
    for(const participant of draft.prepare())script.enlist(participant)
    script.enlist({apply() {throw new Error('Owned later authority fault')},rollback() {}})
  })
  assert.throws(()=>transaction.commit(),/Owned later authority fault/)
  assert.deepEqual(f.state.snapshot(),before); assert.strictEqual((f.npc.npc as any).flags._set,npcFlags); assert.equal(f.follower(),null)
  assert.equal(f.state.reaction.current(npcPath),null)
})

test('Wait and dismissal project only instance membership flags and preserve ordinary source flags', () => {
  const f=stateFixture(); (f.npc.npc as any).flags.add('WaypointsDay')
  f.transaction(draft=>{draft.effect(npcPath,effect('join'));draft.effect(npcPath,effect('wait'))}).commit()
  assert.equal(f.state.party.member(npcPath)!.state,'waiting');assert.ok((f.npc.npc as any).flags.has('AiWaitHere'))
  assert.ok((f.npc.npc as any).flags.has('WaypointsDay'));assert.equal(f.state.party.activeFollowers('0').length,0)
  f.transaction(draft=>draft.effect(npcPath,effect('dismiss'))).commit()
  assert.equal(f.state.party.leaderId(npcPath),null);assert.equal((f.npc.npc as any).flags.has('AiWaitHere'),false)
  assert.ok((f.npc.npc as any).flags.has('WaypointsDay'))
})

test('checkpoint rejects open private memory and inconsistent party/flags, then restores ledgers reversibly', () => {
  const f=stateFixture(), before=f.state.snapshot()
  f.transaction(draft=>draft.begin(npcPath)).commit()
  assert.throws(()=>f.state.prepareRestore(f.state.snapshot()),/unclosed/)
  f.transaction(draft=>{draft.close(npcPath);draft.effect(npcPath,effect('join'));draft.effect(npcPath,effect('wait'))}).commit()
  const saved=f.state.snapshot(), malformed=structuredClone(saved) as any
  malformed.flags[0].npcFlags&=~8;assert.throws(()=>f.state.prepareRestore(malformed),/disagreement/)
  const restore=f.state.prepareRestore(before); for(const participant of restore.participants)participant.apply()
  assert.deepEqual(f.state.snapshot(),before)
  for(const participant of [...restore.participants].reverse())participant.rollback()
  assert.deepEqual(f.state.snapshot(),saved)
})

test('unwritable ECS flag state fails preparation before any source memory or party state commits', () => {
  const f=stateFixture(), before=f.state.snapshot(), flags=(f.npc.npc as any).flags
  Object.defineProperty(flags,'_set',{value:flags._set,writable:false,configurable:true,enumerable:true})
  assert.throws(()=>f.transaction(draft=>{draft.begin(npcPath);draft.effect(npcPath,effect('join'))}),/not writable/)
  assert.deepEqual(f.state.snapshot(),before);assert.equal(f.follower(),null)
})

test('catching an unsupported social operation cannot commit earlier candidate memory or membership', () => {
  const f=stateFixture(), before=f.state.snapshot()
  assert.throws(()=>f.engine.prepareDraft(script=>{
    const draft=f.state.draft(f.player,script);draft.begin(npcPath);draft.effect(npcPath,effect('join'))
    assert.throws(()=>draft.effect(npcPath,effect('combat')),/operation combat/)
    assert.throws(()=>draft.facts(npcPath,0),/operation combat/)
    for(const participant of draft.prepare())script.enlist(participant)
  }),/operation combat/)
  assert.deepEqual(f.state.snapshot(),before);assert.equal(f.follower(),null);assert.equal(f.state.reaction.current(npcPath),null)
})

test('replaced pooled entities, components and flag containers invalidate source preparation', () => {
  const replace: readonly ((f: ReturnType<typeof stateFixture>)=>void)[]=[
    f=>f.entities.set(NPC,{...f.npc} as AuthorityEntity),
    f=>{(f.npc as any).base={...f.npc.base}},
    f=>{(f.npc as any).npc={...f.npc.npc}},
    f=>{(f.npc as any).critter={...f.npc.critter}},
    f=>{(f.npc.npc as any).flags=new FlagSet()},
    f=>{(f.npc.critter as any).flags=new FlagSet()},
  ]
  for(const mutate of replace){
    const f=stateFixture(), before=f.state.snapshot()
    assert.throws(()=>f.engine.prepareDraft(script=>{
      const draft=f.state.draft(f.player,script);draft.begin(npcPath);draft.effect(npcPath,effect('join'));mutate(f)
      for(const participant of draft.prepare())script.enlist(participant)
    }),/registered instance or component changed/)
    assert.deepEqual(f.state.snapshot(),before);assert.equal(f.follower(),null)
  }
})
