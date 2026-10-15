// SPDX-License-Identifier: GPL-3.0-or-later
import type OriginalConversations from '../dist-types/server/authority/OriginalConversations'
import type { OriginalConversationWorld, OriginalConversationWorldDraft, OriginalConversationPage } from '../dist-types/server/authority/OriginalConversations'
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type { AuthorityEntity, AuthorityMap, Outcome } from '../dist-types/server/authority/AuthorityTypes'
import type * as Syntax from '../dist-types/server/dialogue/OriginalDialogueSyntax'
import type * as Text from '../dist-types/server/dialogue/OriginalDialogueText'
import type { ScriptDefinition, ScriptHost, ServerHandler } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let Conversations: typeof OriginalConversations, Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let api: typeof import('../dist-types/shared/scripting/ScriptApi'), syntax: typeof Syntax, textApi: typeof Text
before(async () => {
  const { build } = await import('esbuild'), root = path.resolve(__dirname, '../../..')
  const result = await build({ stdin: { contents: "export {default as Conversations} from './server/authority/OriginalConversations.ts'; export {default as Engine} from './shared/scripting/ScriptEngine.ts'; export * as api from './shared/scripting/ScriptApi.ts'; export * as syntax from './server/dialogue/OriginalDialogueSyntax.ts'; export * as textApi from './server/dialogue/OriginalDialogueText.ts';", resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'original-conversation-tests.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & { _compile(source: string, filename: string): void }
  compiled.filename = __filename + '.bundle.cjs'; compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename); ({ Conversations, Engine, api, syntax, textApi } = compiled.exports)
})
const NPC = 'Owned/Sector/0_0/Npc/speaker.json', SCRIPT = 'owned:123'
const located = (id: number) => ({ offset: id * 30, line: id + 1, column: 1 })
const npc = (id: number, effects = '', text = 'Owned speaker'): Syntax.OriginalDialogueInputRecord => ({ kind: 'npc', id, iq: 0, text, femaleText: 'Owned female speaker', speechIdText: '', effects, target: 0, source: located(id) })
const pc = (id: number, conditions = '', effects = '', target = 0, text = 'Owned response'): Syntax.OriginalDialogueInputRecord => ({ kind: 'pc', id, iq: 1, gender: null, text, conditions, effects, target, source: located(id) })
const program = (records: readonly Syntax.OriginalDialogueInputRecord[], id = 123) => syntax.compileOriginalDialogue({ format: 'openarcanum-original-dialogue', version: 1, id, sourceEntry: `owned/${id}.dlg`, sourceProfile: 'owned-integration-v1', sha256: 'a'.repeat(64), records })
function flags() { const set = new Set<string>(); return { has: (id: string) => set.has(id), hasAny: (ids: string[]) => ids.some(id => set.has(id)), add: (id: string) => set.add(id), [Symbol.iterator]: () => set.values() } }
interface Social { reaction: number; met: boolean; talking: boolean; leader: string | null; waiting: boolean; begins: number; closes: number; effects: string[] }
function fixture(records: readonly Syntax.OriginalDialogueInputRecord[] = [npc(1), pc(2)], handlers: Record<number, ServerHandler> = {}) {
  const entities = new Map<string, AuthorityEntity>(), map = { id: 'owned', width: 1, height: 1, entityManager: { entities }, getTile: () => ({ type: 'Ground' }),
    pathFind: { findPath: (from: unknown, to: unknown) => [from, to] } } as unknown as AuthorityMap
  const entity = (id: string, sourcePath: string, type: string, x: number): AuthorityEntity => ({ id, sourcePath, map,
    base: { type, prototype: type === 'Npc' ? 17256 : 16086, location: { x, y: 2 }, flags: flags() },
    critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 }, ...(type === 'Npc' ? { npc: {} } : {}) } as unknown as AuthorityEntity)
  const actor = entity('0', '16086.json', 'Pc', 2), speaker = entity('source-speaker', NPC, 'Npc', 3), other = entity('1', 'other-player', 'Pc', 2)
  entities.set(actor.id, actor); entities.set(speaker.id, speaker); entities.set(other.id, other)
  const socket = {}, foreignSocket = {}, messages: string[] = [], events: string[] = []
  let epoch = 1, revision = 1, social: Social = { reaction: 43, met: false, talking: false, leader: null, waiting: false, begins: 0, closes: 0, effects: [] }
  const controls = { failApply: false, failPublication: false, admission: 'admitted' as 'admitted' | 'refused', rejectEffect: '' }
  const world: OriginalConversationWorld = {
    leaderId: id => id === NPC ? social.leader : null, isJilted: () => false,
    draft: () => {
      const prior = structuredClone(social), candidate = structuredClone(social); let open = true
      const check = (id: string) => { assert.equal(id, NPC); assert.ok(open) }
      const draft: OriginalConversationWorldDraft = {
        begin(id) { check(id); candidate.talking = true; candidate.begins++; events.push('stage.begin') },
        close(id) { check(id); candidate.talking = false; candidate.met = true; candidate.closes++; events.push('stage.close') },
        facts(id, dialogueFlags) { check(id); events.push(`facts:${candidate.reaction}:${dialogueFlags}`); return { intelligence: 8, gender: 1, charisma: 9, reaction: candidate.reaction, dialogueFlags,
          met: candidate.met, waiting: candidate.waiting, raceIndex: 0, areaId: 1, pcAndFollowerItemNames: [], npcAndSubstituteItemNames: [], activeFollowers: [] } },
        greeting(id) { check(id); return { pcGender: 1, npcGender: 1, pcDumb: false, npcDumb: false, npcSocialClass: 7, pcRace: 0, npcRace: 7,
          npcDead: false, npcSurrendered: false, pcBadAssociates: false, pcSpellFlags: 0, pcCurrentAid: 0x28002000, reaction: candidate.reaction, metBefore: candidate.met, reputation: 'none' } },
        effect(id, effect) { check(id); events.push(`stage.effect:${effect.kind}`); candidate.effects.push(effect.kind)
          if (controls.rejectEffect === effect.kind) throw new Error(`Owned rejected ${effect.kind}`)
          if (effect.kind === 'reaction-delta') candidate.reaction += effect.delta
          if (effect.kind === 'join' || effect.kind === 'unwait') {
            if (controls.admission === 'refused') return { kind: 'refused', code: 5 }
            candidate.leader = actor.id; candidate.waiting = false; return { kind: 'admitted' }
          }
          if (effect.kind === 'wait') candidate.waiting = true
          if (effect.kind === 'dismiss') { candidate.leader = null; candidate.waiting = false }
        },
        leaderId: id => id === NPC ? candidate.leader : null, isJilted: () => false,
        prepare() { assert.ok(open); open = false; let applied = false; return [{ apply() { social = structuredClone(candidate); applied = true; events.push('social.apply'); if (controls.failApply) throw new Error('Owned social apply failure') },
          rollback() { if (applied) social = structuredClone(prior); events.push('social.rollback') }, publish() { events.push('social.publish'); if (controls.failPublication) throw new Error('Owned publisher failure') } }] },
        discard() { open = false; events.push('social.discard') },
      }
      return draft
    },
  }
  const definition: ScriptDefinition = { id: SCRIPT, name: 'Owned source hook', realm: 'server', entryPoints: { 0: ctx => { ctx.game.startDialogue(1); return api.flow.skipDefault() }, ...handlers } }
  let conversations: OriginalConversations
  const host: ScriptHost = { getObject: id => { const value = id === NPC ? speaker : entities.get(id); return value ? { id, type: value.base.type, prototype: value.base.prototype } : null },
    party: { leaderId: id => conversations ? conversations.leaderId(id) : world.leaderId(id), isJilted: id => conversations?.isJilted(id) ?? false },
    isOff: id => id === NPC && !!speaker.scriptOff,
    prepareObjectWrites: writes => { const before = speaker.scriptOff; return { apply() { for (const write of writes) { assert.equal(write.targetId, NPC); speaker.scriptOff = write.off } }, rollback() { speaker.scriptOff = before } } },
    prepareDialogues: (requests, draft) => conversations.prepareDialogues(requests, draft!),
    emitPresentation: effect => messages.push(effect.text), reportPublicationError: () => events.push('publication.error'),
  }
  const definitions = new Map([[SCRIPT, definition]])
  const engine = new Engine({ host, seed: 123, resolver: { contentIdentity: 'owned-original-conversation-integration-v1', resolve: id => definitions.get(id) } })
  engine.registerAttachment(`${NPC}#9`, { scriptId: SCRIPT, flags: 0, counters: [0, 0, 0, 0] })
  const text = textApi.createOriginalDialogueTextResolver({ format: 'openarcanum-original-dialogue-text', version: 1, sourceProfile: 'owned-integration-v1', mes: [
    { sourceEntry: 'mes/gd_pc2m.mes', sha256: 'b'.repeat(64), entries: [{ id: 400, text: 'Owned close' }, { id: 600, text: 'Owned acknowledgement' }] },
    { sourceEntry: 'mes/gd_npc_m2m.mes', sha256: 'c'.repeat(64), entries: [{ id: 2700, text: 'Owned full party' }] },
  ] })
  const programs = new Map([[SCRIPT, program(records)]])
  conversations = new Conversations({ map, scripts: { engine } as AuthorityScripts, world, definitions: [{ id: NPC, label: 'Owned source speaker', scriptId: SCRIPT }], programs, text,
    mapEpoch: () => epoch, mutationRevision: () => revision })
  return { conversations, engine, actor, speaker, other, map, socket, foreignSocket, controls, messages, events, definition, definitions, programs,
    social: () => structuredClone(social), setRevision(value: number) { revision = value }, setEpoch(value: number) { epoch = value },
    talk: () => conversations.talk(NPC, socket, actor), reply: (page: OriginalConversationPage, optionId = page.options![0]!.id, owner = socket, player = actor) =>
      conversations.reply({ targetId: NPC, conversationId: page.conversationId!, optionId }, owner, player),
    close: (page: OriginalConversationPage, owner = socket) => conversations.closeConversation({ targetId: NPC, conversationId: page.conversationId! }, owner, actor) }
}
function page(outcome: Outcome<{ result: OriginalConversationPage; changed: true }>): OriginalConversationPage {
  if (!('result' in outcome)) assert.fail(`${outcome.code}: ${outcome.message}`)
  return outcome.result
}

test('opening SCR and NPC LF/RE effects commit once before response gates; close marks met once', () => {
  const f = fixture([npc(1, 'lf1 1, re +5'), pc(2, 'lf1 1, re 48', '', 0), pc(3, 'lf1 0')], {
    0: ctx => { ctx.localNumber(0).value = 91; ctx.shared.variable(0).value++; ctx.game.startDialogue(1); return api.flow.skipDefault() },
  })
  const opened = page(f.talk())
  assert.deepEqual(opened.options!.map(row => row.id), ['2']); assert.equal(f.social().reaction, 48); assert.equal(f.social().met, false)
  assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 2); assert.equal(f.engine.snapshot().shared.variables['owned:0'], 1)
  assert.deepEqual(f.social().effects, ['reaction-delta']); assert.equal(f.social().begins, 1)
  assert.equal(page(f.reply(opened)).closed, true); assert.equal(f.social().met, true); assert.equal(f.social().closes, 1); assert.equal(f.conversations.active, null)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED'); assert.equal(f.social().closes, 1)
})

test('offered pages belong to one socket and actor and reject forged or stale choices without effects', () => {
  const f = fixture([npc(1), pc(2, '', 're +3', 0)]), opened = page(f.talk()), state = f.engine.snapshot(), social = f.social()
  assert.equal(f.reply(opened, '2', f.foreignSocket).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.reply(opened, '2', f.socket, f.other).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.reply(opened, '999').code, 'INVALID_OPTION')
  assert.equal(f.conversations.talk(NPC, f.foreignSocket, f.other).code, 'CONVERSATION_BUSY')
  assert.equal(f.conversations.reply({ targetId: NPC, conversationId: opened.conversationId! + '-forged', optionId: '2' }, f.socket, f.actor).code, 'CONVERSATION_EXPIRED')
  assert.deepEqual(f.engine.snapshot(), state); assert.deepEqual(f.social(), social)
  f.setRevision(2); assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  f.conversations.recordRevision(2); f.setEpoch(2); assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  f.setEpoch(1); f.actor.base.location.x++; assert.equal(f.reply(opened).code, 'TARGET_CHANGED')
  assert.deepEqual(f.engine.snapshot(), state); assert.deepEqual(f.social(), social)
})

test('NPC effect faults discard opening script flags/shared/RNG/presentation and social drafts', () => {
  const f = fixture([npc(1, 'lf31 1, re +5, co'), pc(2)], { 0: ctx => { ctx.shared.variable(0).value = 9; ctx.game.random(0, 100); ctx.ui.message('Owned discarded'); ctx.game.startDialogue(1); return api.flow.skipDefault() } })
  f.controls.rejectEffect = 'combat'; const before = f.engine.snapshot(), social = f.social()
  assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT'); assert.deepEqual(f.engine.snapshot(), before); assert.deepEqual(f.social(), social)
  assert.equal(f.conversations.active, null); assert.deepEqual(f.messages, [])
})

test('RunDefault without a dialogue page cannot commit staged LF/shared/RNG/Off or a private message', () => {
  const f = fixture(undefined, { 0: ctx => { ctx.attachment.flag(31).value = 1; ctx.shared.variable(0).value = 7; ctx.game.random(0, 100); ctx.game.toggleOff(ctx.attachee!, true); ctx.ui.message('Owned discarded'); return api.flow.runDefault() } })
  const before = f.engine.snapshot(), social = f.social()
  assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT'); assert.deepEqual(f.engine.snapshot(), before); assert.deepEqual(f.social(), social)
  assert.equal(f.speaker.scriptOff, undefined); assert.deepEqual(f.messages, []); assert.equal(f.conversations.active, null)
})

test('negative SCR continuation shares LF/RNG/social transaction and receives fresh invocation locals', () => {
  const f = fixture([npc(1), pc(2, '', 'lf31 1, re +5', -11), npc(20, 're +2'), pc(21, 're 50')], {
    0: ctx => { ctx.localNumber(0).value = 91; ctx.localObject(0).value = ctx.attachee; ctx.game.startDialogue(1); return api.flow.skipDefault() },
    11: ctx => { assert.equal(ctx.localNumber(0).value, 0); assert.equal(ctx.localObject(0).value, null); assert.equal(ctx.attachment.flag(31).value, 1)
      assert.equal(ctx.attachee!.id, NPC); assert.equal(ctx.triggerer!.id, '0'); assert.equal(ctx.playerObject!.id, '0'); assert.equal(ctx.source.line, 11)
      ctx.attachment.counter(1).value++; ctx.shared.variable(1).value = ctx.game.random(0, 100); ctx.ui.message('Owned continuation accepted'); ctx.game.startDialogue(20); return api.flow.skipDefault() },
  })
  const first = page(f.talk()), before = f.engine.snapshot(), next = page(f.reply(first))
  assert.equal(next.nodeId, '20'); assert.deepEqual(next.options!.map(row => row.id), ['21']); assert.notEqual(next.conversationId, first.conversationId)
  assert.equal(f.social().reaction, 50); assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 0x80000000); assert.equal(f.engine.binding(`${NPC}#9`)!.counters[1], 1)
  assert.notEqual(f.engine.snapshot().rng, before.rng); assert.deepEqual(f.messages, ['Owned continuation accepted']); assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
})

test('negative SCR failure retains the original page and permits one later successful reply', () => {
  let fail = true
  const f = fixture([npc(1), pc(2, '', 'lf31 1, re +5', -11), npc(20), pc(21)], { 11: ctx => {
    ctx.shared.variable(0).value++; ctx.game.random(0, 100); ctx.ui.message('Owned once'); if (fail) throw new Error('Owned negative fault')
    ctx.game.startDialogue(20); return api.flow.skipDefault()
  } })
  const first = page(f.talk()), before = f.engine.snapshot(), social = f.social(), active = f.conversations.active
  assert.equal(f.reply(first).code, 'ORIGINAL_DIALOGUE_FAULT'); assert.deepEqual(f.engine.snapshot(), before); assert.deepEqual(f.social(), social)
  assert.strictEqual(f.conversations.active, active); assert.deepEqual(f.messages, [])
  fail = false; assert.equal(page(f.reply(first)).nodeId, '20'); assert.equal(f.social().reaction, 48); assert.equal(f.engine.snapshot().shared.variables['owned:0'], 1); assert.deepEqual(f.messages, ['Owned once'])
})

test('join success enters its source success line and wait/dismiss remain authoritative candidate effects', () => {
  const f = fixture([npc(1), pc(2, '', 'jo 0 20', 0), npc(20), pc(21, '', 'wa', 30), npc(30), pc(31, 'wa 1', 'lv', 0)])
  const first = page(f.talk()), joined = page(f.reply(first)); assert.equal(joined.nodeId, '20'); assert.equal(f.social().leader, '0')
  const waiting = page(f.reply(joined)); assert.equal(waiting.nodeId, '30'); assert.equal(f.social().waiting, true); assert.equal(f.social().leader, '0')
  assert.equal(page(f.reply(waiting)).closed, true); assert.equal(f.social().waiting, false); assert.equal(f.social().leader, null)
  assert.deepEqual(f.social().effects, ['join', 'wait', 'dismiss'])
})

test('dismissal before a negative SCR preserves candidate null leader in original following predicates', () => {
  const f = fixture([npc(1), pc(2, '', 'jo 0 20'), npc(20), pc(21, '', 'lv', -11), npc(30), pc(31)], {
    11: ctx => {
      assert.equal(f.conversations.leaderId(NPC), null, 'draft dismissal removed the retained leader')
      assert.equal(ctx.game.conditions.objFollowingPc(ctx.attachee, ctx.triggerer), false, 'null draft result must not fall back to the committed leader')
      ctx.game.startDialogue(30); return api.flow.skipDefault()
    },
  })
  const joined = page(f.reply(page(f.talk())))
  assert.equal(f.social().leader, '0')
  assert.equal(page(f.reply(joined)).nodeId, '30'); assert.equal(f.social().leader, null)
})

test('capacity refusal uses source override and one generated acknowledgement before the ordinary continuation', () => {
  const f = fixture([npc(1), pc(2, '', 'jo 0 20', 30), npc(20), pc(21), npc(30), pc(31)])
  f.controls.admission = 'refused'; const override = 'owned:2102'
  f.programs.set(override, program([npc(12026, '', 'Owned capacity override')], 2102)); f.definitions.set(override, { id: override, name: 'Owned text override', realm: 'server', entryPoints: { 0: () => api.flow.skipDefault() } }); f.engine.registerAttachment(`${NPC}#31`, { scriptId: override })
  const first = page(f.talk()), refused = page(f.reply(first))
  assert.equal(refused.text, 'Owned capacity override'); assert.deepEqual(refused.options, [{ id: 'generated:acknowledge', text: 'Owned acknowledgement' }]); assert.equal(f.social().leader, null)
  const acknowledged = page(f.reply(refused)); assert.equal(acknowledged.nodeId, '30'); assert.equal(f.social().leader, null); assert.deepEqual(f.social().effects, ['join'])
  assert.equal(f.reply(refused).code, 'CONVERSATION_EXPIRED')
})

test('zero eligible replies produces a generated close page without synthesizing a source option or repeating entry effects', () => {
  const f = fixture([npc(1, 'lf1 1, re +5'), pc(2, 'ch 20', 're +99')]), first = page(f.talk())
  assert.deepEqual(first.options, [{ id: 'generated:close', text: 'Owned close' }]); assert.equal(f.social().reaction, 48)
  assert.equal(f.reply(first, '2').code, 'INVALID_OPTION'); assert.equal(page(f.reply(first)).closed, true)
  assert.equal(f.social().reaction, 48); assert.deepEqual(f.social().effects, ['reaction-delta']); assert.equal(f.social().met, true)
})

test('late participant apply failure rolls back script/social/session and leaves an accepted page usable', () => {
  const f = fixture([npc(1), pc(2, '', 'lf31 1, re +5', 20), npc(20), pc(21)]), first = page(f.talk()), state = f.engine.snapshot(), social = f.social(), active = f.conversations.active
  f.controls.failApply = true; assert.equal(f.reply(first).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), state); assert.deepEqual(f.social(), social); assert.strictEqual(f.conversations.active, active); assert.deepEqual(f.messages, [])
  f.controls.failApply = false; assert.equal(page(f.reply(first)).nodeId, '20'); assert.equal(f.social().reaction, 48)
})

test('publication errors do not undo committed membership or turn a successful page into a replayable fault', () => {
  const f = fixture([npc(1), pc(2, '', 'jo 0 20'), npc(20), pc(21)]), first = page(f.talk())
  f.controls.failPublication = true; const accepted = page(f.reply(first))
  assert.equal(accepted.nodeId, '20'); assert.equal(f.social().leader, '0'); assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
  assert.ok(f.events.includes('publication.error')); assert.equal(f.conversations.active!.conversationId, accepted.conversationId)
})

test('explicit close and invalidation use the owning session and mark met exactly once', () => {
  const f = fixture(), first = page(f.talk()); assert.equal(f.close(first, f.foreignSocket).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.conversations.invalidate(f.foreignSocket), false); assert.equal(f.social().met, false)
  assert.equal(f.conversations.invalidate(f.socket), true); assert.equal(f.social().met, true); assert.equal(f.social().closes, 1)
  assert.equal(f.conversations.invalidate(), false); assert.equal(f.close(first).code, 'CONVERSATION_EXPIRED'); assert.equal(f.social().closes, 1)
})

test('whole-world disposal revokes private offers after script teardown without starting another transaction', () => {
  const f = fixture(), first = page(f.talk()), state = f.engine.snapshot(), social = f.social()
  f.engine.dispose(); f.conversations.dispose()
  assert.equal(f.conversations.active, null); assert.equal(f.conversations.targets.size, 0); assert.deepEqual(f.social(), social)
  assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED'); assert.equal(f.conversations.invalidate(), false)
  f.conversations.dispose(); assert.deepEqual(f.social(), social)
  assert.equal(state.attachments[`${NPC}#9`]!.flags, 0)
})
