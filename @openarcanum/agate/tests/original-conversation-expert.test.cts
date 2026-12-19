// SPDX-License-Identifier: GPL-3.0-or-later
import type OriginalConversations from '../dist-types/server/authority/OriginalConversations'
import type {
  OriginalConversationWorld,
  OriginalConversationWorldDraft,
  OriginalConversationPage,
  OriginalConversationResult,
} from '../dist-types/server/authority/OriginalConversations'
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type { AuthorityEntity, AuthorityMap, Outcome } from '../dist-types/server/authority/AuthorityTypes'
import type { ScriptDefinition, ScriptHost } from '../dist-types/shared/scripting/ScriptApi'
import type * as Syntax from '../dist-types/server/dialogue/OriginalDialogueSyntax'
import type * as Text from '../dist-types/server/dialogue/OriginalDialogueText'
import type { OriginalDialogueFacts } from '../dist-types/server/dialogue/OriginalDialogueRuntime'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let Conversations: typeof OriginalConversations,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let api: typeof import('../dist-types/shared/scripting/ScriptApi'), syntax: typeof Syntax, textApi: typeof Text
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {default as Conversations} from './server/authority/OriginalConversations.ts'; export {default as Engine} from './shared/scripting/ScriptEngine.ts'; export * as api from './shared/scripting/ScriptApi.ts'; export * as syntax from './server/dialogue/OriginalDialogueSyntax.ts'; export * as textApi from './server/dialogue/OriginalDialogueText.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-expert-conversation-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ Conversations, Engine, api, syntax, textApi } = compiled.exports)
})
const NPC = 'Owned/Sector/0_0/Npc/expert.json',
  SCRIPT = 'owned:123'
const source = (id: number) => ({ offset: id * 20, line: id + 1, column: 1 })
const npc = (id: number, effects = '', text = `Owned NPC${id}`): Syntax.OriginalDialogueInputRecord => ({
  kind: 'npc',
  id,
  iq: 0,
  text,
  femaleText: text,
  speechIdText: '',
  effects,
  target: 0,
  source: source(id),
})
const pc = (id: number, effects = '', target = 0, text = 'Owned answer'): Syntax.OriginalDialogueInputRecord => ({
  kind: 'pc',
  id,
  iq: 1,
  gender: null,
  text,
  conditions: '',
  effects,
  target,
  source: source(id),
})
const program = (records: readonly Syntax.OriginalDialogueInputRecord[], id = 123) =>
  syntax.compileOriginalDialogue({
    format: 'openarcanum-original-dialogue',
    version: 1,
    id,
    sourceEntry: `owned/${id}.dlg`,
    sourceProfile: 'owned-expert-v1',
    sha256: 'a'.repeat(64),
    records,
  })
const expertRows = () => [
  npc(1),
  pc(2, 'lf31 1, re +5, et10 102', 82),
  npc(82, 're +1'),
  pc(83),
  npc(102),
  pc(103, '', 108),
  npc(108, 'tr10 2'),
  pc(109),
]
function fixture(level: number | undefined, tier: number | undefined, rows = expertRows()) {
  const entities = new Map<string, AuthorityEntity>(),
    map = {
      id: 'owned',
      width: 1,
      height: 1,
      entityManager: { entities },
      getTile: () => ({ type: 'Ground' }),
    } as unknown as AuthorityMap
  const make = (id: string, sourcePath: string, type: string, x: number) =>
    ({
      id,
      sourcePath,
      map,
      base: {
        type,
        prototype: type === 'Pc' ? 16086 : 17256,
        location: { x, y: 2 },
        flags: { has: () => false, hasAny: () => false },
      },
      critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
      ...(type === 'Npc' ? { npc: {} } : {}),
    }) as unknown as AuthorityEntity
  const actor = make('0', '16086.json', 'Pc', 2),
    speaker = make('expert', NPC, 'Npc', 3)
  entities.set(actor.id, actor)
  entities.set(speaker.id, speaker)
  const socket = {},
    foreign = {},
    worldEffects: string[] = []
  let saved = { reaction: 43, met: false, talking: false, closes: 0, tier },
    currentLevel = level
  const controls = {
    failApply: false,
    rejectTraining: false,
    levelAfterReaction: undefined as number | undefined,
    inheritedSkill: false,
    missingSkill: false,
    missingTraining: false,
  }
  const world: OriginalConversationWorld = {
    leaderId: () => null,
    isJilted: () => false,
    draft: () => {
      const previous = { ...saved },
        candidate = { ...saved }
      let candidateLevel = currentLevel,
        open = true
      const check = (id: string) => {
        assert.equal(id, NPC)
        assert.ok(open)
      }
      const draft: OriginalConversationWorldDraft = {
        begin(id) {
          check(id)
          candidate.talking = true
        },
        close(id) {
          check(id)
          candidate.talking = false
          candidate.met = true
          candidate.closes++
        },
        facts(id, dialogueFlags): OriginalDialogueFacts {
          check(id)
          return {
            intelligence: 8,
            gender: 1,
            charisma: 9,
            reaction: candidate.reaction,
            dialogueFlags,
            met: candidate.met,
            waiting: false,
            raceIndex: 0,
            areaId: 1,
            pcAndFollowerItemNames: [],
            npcAndSubstituteItemNames: [],
            activeFollowers: [],
            ...(candidateLevel === undefined || controls.missingSkill
              ? {}
              : {
                  skillLevels: controls.inheritedSkill ? Object.create({ 10: candidateLevel }) : { 10: candidateLevel },
                }),
            ...(candidate.tier === undefined || controls.missingTraining
              ? {}
              : { skillTraining: { 10: candidate.tier } }),
          }
        },
        greeting(id) {
          check(id)
          return {
            pcGender: 1,
            npcGender: 1,
            pcDumb: false,
            npcDumb: false,
            npcSocialClass: 7,
            pcRace: 0,
            npcRace: 7,
            storyState: 0,
            npcDead: false,
            npcSurrendered: false,
            pcBadAssociates: false,
            pcSpellFlags: 0,
            pcCurrentAid: 0x28002000,
            reaction: candidate.reaction,
            metBefore: candidate.met,
            reputation: 'none',
          }
        },
        effect(id, effect: Syntax.DialogueEffect) {
          check(id)
          worldEffects.push(effect.kind)
          assert.notEqual(
            effect.kind,
            'expert-training',
            'pure ET admission must not be delegated as a mutable world effect',
          )
          if (effect.kind === 'reaction-delta') {
            candidate.reaction += effect.delta
            if (controls.levelAfterReaction !== undefined) candidateLevel = controls.levelAfterReaction
          }
          if (effect.kind === 'set-skill-training') {
            if (controls.rejectTraining) throw new Error('Owned late TR fault')
            candidate.tier = effect.training
          }
        },
        leaderId: () => null,
        isJilted: () => false,
        prepare() {
          assert.ok(open)
          open = false
          let applied = false
          return [
            {
              apply() {
                saved = { ...candidate }
                applied = true
                if (controls.failApply) throw new Error('Owned expert participant apply fault')
              },
              rollback() {
                if (applied) saved = { ...previous }
              },
            },
          ]
        },
        discard() {
          open = false
        },
      }
      return draft
    },
  }
  let conversations: OriginalConversations
  const definitions = new Map<string, ScriptDefinition>([
    [
      SCRIPT,
      {
        id: SCRIPT,
        name: 'Owned expert hook',
        realm: 'server',
        entryPoints: {
          0: ctx => {
            ctx.game.startDialogue(1)
            return api.flow.skipDefault()
          },
        },
      },
    ],
  ])
  const host: ScriptHost = {
    getObject: id => {
      const entity = id === NPC ? speaker : entities.get(id)
      return entity ? { id, type: entity.base.type, prototype: entity.base.prototype } : null
    },
    isOff: () => false,
    prepareObjectWrites: writes => {
      assert.equal(writes.length, 0)
      return { apply() {}, rollback() {} }
    },
    prepareDialogues: (requests, draft) => conversations.prepareDialogues(requests, draft!),
  }
  const engine = new Engine({
    host,
    seed: 123,
    resolver: { contentIdentity: 'owned-expert-conversations-v1', resolve: id => definitions.get(id) },
  })
  engine.registerAttachment(`${NPC}#9`, { scriptId: SCRIPT, flags: 0, counters: [0, 0, 0, 0] })
  const programs = new Map([[SCRIPT, program(rows)]])
  const text = textApi.createOriginalDialogueTextResolver({
    format: 'openarcanum-original-dialogue-text',
    version: 1,
    sourceProfile: 'owned-expert-v1',
    mes: [
      {
        sourceEntry: 'mes/gd_pc2m.mes',
        sha256: 'b'.repeat(64),
        entries: [
          [300, 'Owned barter'],
          [400, 'Owned close'],
          [500, 'Owned training'],
          [600, 'Owned ack0'],
          [601, 'Owned ack1'],
          [700, 'Owned healing'],
          [1700, 'Owned story'],
        ].map(([id, text]) => ({ id: id as number, text: text as string })),
      },
      {
        sourceEntry: 'mes/gd_npc_m2m.mes',
        sha256: 'c'.repeat(64),
        entries: [
          [6200, 'Owned insufficient0'],
          [6201, 'Owned insufficient1'],
          [6300, 'Owned apprentice0'],
          [6301, 'Owned apprentice1'],
        ].map(([id, text]) => ({ id: id as number, text: text as string })),
      },
    ],
  })
  conversations = new Conversations({
    map,
    scripts: { engine } as AuthorityScripts,
    world,
    definitions: [{ id: NPC, label: 'Owned expert', scriptId: SCRIPT }],
    programs,
    text,
    mapEpoch: () => 1,
    mutationRevision: () => 1,
  })
  return {
    conversations,
    engine,
    actor,
    speaker,
    controls,
    programs,
    definitions,
    worldEffects,
    socket,
    foreign,
    saved: () => ({ ...saved }),
    setLevel(value: number) {
      currentLevel = value
    },
    talk: () => conversations.talk(NPC, socket, actor),
    reply: (page: OriginalConversationPage, optionId = page.options![0]!.id, owner = socket) =>
      conversations.reply({ targetId: NPC, conversationId: page.conversationId!, optionId }, owner, actor),
  }
}
function page(result: Outcome<{ result: OriginalConversationResult; changed: true }>): OriginalConversationPage {
  if (!('result' in result)) assert.fail(`${result.code}: ${result.message}`)
  if (result.result.kind !== 'conversation') assert.fail('Expected a conversation page')
  return result.result
}

test('expert9/apprentice1 enters source102 without changing tier; actual later TR entry changes it', () => {
  const f = fixture(9, 1),
    first = page(f.talk()),
    expert = page(f.reply(first))
  assert.equal(expert.nodeId, '102')
  assert.deepEqual(
    expert.options!.map(row => row.id),
    ['103'],
  )
  assert.equal(f.saved().tier, 1)
  assert.equal(f.saved().reaction, 48)
  assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 0x80000000)
  assert.deepEqual(f.worldEffects, ['reaction-delta'])
  assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
  assert.equal(page(f.reply(expert)).nodeId, '108')
  assert.equal(f.saved().tier, 2)
  assert.deepEqual(f.worldEffects, ['reaction-delta', 'set-skill-training'])
})

test('expert refusals distinguish skill-first6200 from missing-apprentice6300 and acknowledge ordinary82 once', () => {
  for (const [level, tier, prefix] of [
    [8, 0, 'Owned insufficient'],
    [9, 0, 'Owned apprentice'],
  ] as const) {
    const f = fixture(level, tier),
      first = page(f.talk()),
      before = f.engine.snapshot(),
      refused = page(f.reply(first))
    assert.ok(refused.text!.startsWith(prefix))
    assert.equal(refused.nodeId, '1')
    assert.equal(refused.options!.length, 1)
    assert.equal(refused.options![0]!.id, 'generated:acknowledge')
    assert.equal(f.saved().tier, tier)
    assert.equal(f.saved().reaction, 48)
    assert.notEqual(f.engine.snapshot().rng, before.rng)
    assert.equal(f.reply(refused, 'generated:acknowledge', f.foreign).code, 'CONVERSATION_EXPIRED')
    assert.equal(f.reply(refused, '102').code, 'INVALID_OPTION')
    const acknowledged = page(f.reply(refused))
    assert.equal(acknowledged.nodeId, '82')
    assert.equal(f.saved().reaction, 49)
    assert.equal(f.saved().tier, tier)
    assert.equal(f.reply(refused).code, 'CONVERSATION_EXPIRED')
    assert.deepEqual(f.worldEffects, ['reaction-delta', 'reaction-delta'])
  }
})

test('expert admission reads current and preceding same-draft effects, never cached offered-page facts', () => {
  const lowered = fixture(9, 1),
    first = page(lowered.talk())
  lowered.setLevel(8)
  assert.ok(page(lowered.reply(first)).text!.startsWith('Owned insufficient'))
  const raised = fixture(0, 1)
  raised.controls.levelAfterReaction = 9
  assert.equal(page(raised.reply(page(raised.talk()))).nodeId, '102', 'preceding world effect must be visible to ET')
})

test('missing, inherited and out-of-range expert facts fault atomically and preserve the issued source page', () => {
  for (const change of [
    (f: ReturnType<typeof fixture>) => {
      f.controls.missingSkill = true
    },
    (f: ReturnType<typeof fixture>) => {
      f.controls.missingTraining = true
    },
    (f: ReturnType<typeof fixture>) => {
      f.controls.inheritedSkill = true
    },
    (f: ReturnType<typeof fixture>) => {
      f.setLevel(21)
    },
  ]) {
    const f = fixture(9, 1),
      first = page(f.talk()),
      saved = f.saved(),
      script = f.engine.snapshot(),
      active = f.conversations.active
    change(f)
    const fault = f.reply(first)
    assert.equal(fault.code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.match(fault.message!, /row2 field6\+15/)
    assert.deepEqual(f.saved(), saved)
    assert.deepEqual(f.engine.snapshot(), script)
    assert.strictEqual(f.conversations.active, active)
  }
  const noTraining = fixture(8, undefined),
    first = page(noTraining.talk())
  assert.equal(
    noTraining.reply(first).code,
    'ORIGINAL_DIALOGUE_FAULT',
    'native reads both values even when skill fails first',
  )
})

test('late refusal participant failure rolls back LF/social/RNG/session and allows one successful retry', () => {
  const f = fixture(8, 0),
    first = page(f.talk()),
    saved = f.saved(),
    script = f.engine.snapshot(),
    active = f.conversations.active
  f.controls.failApply = true
  assert.equal(f.reply(first).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.saved(), saved)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.strictEqual(f.conversations.active, active)
  f.controls.failApply = false
  const refused = page(f.reply(first))
  assert.ok(refused.text!.startsWith('Owned insufficient'))
  assert.equal(f.saved().reaction, 48)
  assert.equal(page(f.reply(refused)).nodeId, '82')
  assert.equal(f.saved().reaction, 49)
})

test('late actual TR failure after expert success preserves the prior page and all committed state', () => {
  const f = fixture(9, 1),
    expert = page(f.reply(page(f.talk()))),
    saved = f.saved(),
    script = f.engine.snapshot(),
    active = f.conversations.active
  f.controls.rejectTraining = true
  assert.equal(f.reply(expert).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.saved(), saved)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.strictEqual(f.conversations.active, active)
  f.controls.rejectTraining = false
  assert.equal(page(f.reply(expert)).nodeId, '108')
  assert.equal(f.saved().tier, 2)
})

test('expert refusal respects the real override attachment and retains the same acknowledgement target', () => {
  for (const [level, line] of [
    [8, 12061],
    [9, 12062],
  ]) {
    const f = fixture(level, 0),
      override = 'owned:2102'
    f.programs.set(override, program([npc(line, '', `Owned override${line}`)], 2102))
    f.definitions.set(override, {
      id: override,
      name: 'Owned expert override',
      realm: 'server',
      entryPoints: { 0: () => api.flow.skipDefault() },
    })
    f.engine.registerAttachment(`${NPC}#31`, { scriptId: override })
    const refused = page(f.reply(page(f.talk())))
    assert.equal(refused.text, `Owned override${line}`)
    assert.equal(page(f.reply(refused)).nodeId, '82')
  }
})

test('generated T/H/C trees without authoritative services fault without consuming the source page', () => {
  for (const macro of ['T:10', 'H:', 'C:']) {
    const f = fixture(9, 1, [npc(1), pc(2, 'lf31 1, re +5', 82, macro), npc(82), pc(83)]),
      first = page(f.talk()),
      saved = f.saved(),
      script = f.engine.snapshot(),
      active = f.conversations.active
    const result = f.reply(first)
    assert.equal(result.code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.match(result.message!, /authoritative T\/H\/C serviceHost is unavailable/)
    assert.deepEqual(f.saved(), saved)
    assert.deepEqual(f.engine.snapshot(), script)
    assert.strictEqual(f.conversations.active, active)
  }
})
