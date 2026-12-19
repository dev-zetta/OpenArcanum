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
import type * as Syntax from '../dist-types/server/dialogue/OriginalDialogueSyntax'
import type * as Text from '../dist-types/server/dialogue/OriginalDialogueText'
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptTransactionDraft,
  ServerHandler,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let Conversations: typeof OriginalConversations,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let api: typeof import('../dist-types/shared/scripting/ScriptApi'), syntax: typeof Syntax, textApi: typeof Text
let Reaction: typeof import('../dist-types/server/authority/OriginalReaction').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Conversations} from './server/authority/OriginalConversations.ts'; export {default as Reaction} from './server/authority/OriginalReaction.ts'; export {default as Engine} from './shared/scripting/ScriptEngine.ts'; export * as api from './shared/scripting/ScriptApi.ts'; export * as syntax from './server/dialogue/OriginalDialogueSyntax.ts'; export * as textApi from './server/dialogue/OriginalDialogueText.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-conversation-tests.ts',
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
  ;({ Conversations, Engine, Reaction, api, syntax, textApi } = compiled.exports)
})
const NPC = 'Owned/Sector/0_0/Npc/speaker.json',
  SCRIPT = 'owned:123'
const located = (id: number) => ({ offset: id * 30, line: id + 1, column: 1 })
const npc = (id: number, effects = '', text = 'Owned speaker'): Syntax.OriginalDialogueInputRecord => ({
  kind: 'npc',
  id,
  iq: 0,
  text,
  femaleText: 'Owned female speaker',
  speechIdText: '',
  effects,
  target: 0,
  source: located(id),
})
const pc = (
  id: number,
  conditions = '',
  effects = '',
  target = 0,
  text = 'Owned response',
): Syntax.OriginalDialogueInputRecord => ({
  kind: 'pc',
  id,
  iq: 1,
  gender: null,
  text,
  conditions,
  effects,
  target,
  source: located(id),
})
const program = (records: readonly Syntax.OriginalDialogueInputRecord[], id = 123) =>
  syntax.compileOriginalDialogue({
    format: 'openarcanum-original-dialogue',
    version: 1,
    id,
    sourceEntry: `owned/${id}.dlg`,
    sourceProfile: 'owned-integration-v1',
    sha256: 'a'.repeat(64),
    records,
  })
function flags() {
  const set = new Set<string>()
  return {
    has: (id: string) => set.has(id),
    hasAny: (ids: string[]) => ids.some(id => set.has(id)),
    add: (id: string) => set.add(id),
    [Symbol.iterator]: () => set.values(),
  }
}
interface Social {
  reaction: number
  met: boolean
  talking: boolean
  leader: string | null
  waiting: boolean
  begins: number
  closes: number
  effects: string[]
}
function fixture(
  records: readonly Syntax.OriginalDialogueInputRecord[] = [npc(1), pc(2)],
  handlers: Record<number, ServerHandler> = {},
  openMerchant?: ConstructorParameters<typeof OriginalConversations>[0]['openMerchant'],
  approachProbe?: ConstructorParameters<typeof OriginalConversations>[0]['approachProbe'],
  realReaction = false,
) {
  const entities = new Map<string, AuthorityEntity>(),
    map = {
      id: 'owned',
      width: 1,
      height: 1,
      entityManager: { entities },
      getTile: () => ({ type: 'Ground' }),
      pathFind: { findPath: (from: unknown, to: unknown) => [from, to] },
    } as unknown as AuthorityMap
  const entity = (id: string, sourcePath: string, type: string, x: number): AuthorityEntity =>
    ({
      id,
      sourcePath,
      map,
      base: { type, prototype: type === 'Npc' ? 17256 : 16086, location: { x, y: 2 }, flags: flags() },
      critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
      ...(type === 'Npc' ? { npc: {} } : {}),
    }) as unknown as AuthorityEntity
  const actor = entity('0', '16086.json', 'Pc', 2),
    speaker = entity('source-speaker', NPC, 'Npc', 3),
    other = entity('1', 'other-player', 'Pc', 2)
  entities.set(actor.id, actor)
  entities.set(speaker.id, speaker)
  entities.set(other.id, other)
  const socket = {},
    foreignSocket = {},
    messages: string[] = [],
    events: string[] = [],
    automaticPages: OriginalConversationPage[] = []
  let epoch = 1,
    revision = 1,
    social: Social = {
      reaction: 43,
      met: false,
      talking: false,
      leader: null,
      waiting: false,
      begins: 0,
      closes: 0,
      effects: [],
    }
  const reaction = realReaction
    ? new Reaction([
        { id: actor.id, type: 'Pc' },
        { id: NPC, type: 'Npc', baseReaction: 50 },
      ])
    : null
  let reactionDraft: ReturnType<InstanceType<typeof Reaction>['draft']> | undefined,
    latestScript: ScriptTransactionDraft | undefined
  const controls = {
    failApply: false,
    failAfterSessionApply: false,
    failPublication: false,
    automaticOwner: true,
    automaticCurrent: true,
    admission: 'admitted' as 'admitted' | 'refused',
    rejectEffect: '',
    beforeNpcClose: null as ((script: ScriptTransactionDraft) => void) | null,
    lifecycle: undefined as
      | import('../dist-types/server/authority/OriginalConversations').OriginalScriptedDialogueLifecycle
      | undefined,
    pcGender: 1 as 0 | 1,
    canContinue: true,
    pcCurrentAid: 0x28002000,
    npcClass: 7,
    requestedSocket: undefined as object | undefined,
    resolvedSocket: undefined as object | undefined,
    expireBeforeApply: false,
  }
  const world: OriginalConversationWorld = {
    leaderId: id => (id === NPC ? social.leader : null),
    isJilted: () => false,
    draft: (_actor, script) => {
      const nativeReaction = reaction?.draft()
      reactionDraft = nativeReaction
      latestScript = script
      const prior = structuredClone(social),
        candidate = structuredClone(social)
      let open = true
      const check = (id: string) => {
        assert.equal(id, NPC)
        assert.ok(open)
      }
      const draft: OriginalConversationWorldDraft = {
        begin(id) {
          check(id)
          nativeReaction?.begin(id, actor.id, { clockMilliseconds: engine.clockMs, forceGoodReaction: false })
          candidate.talking = true
          candidate.begins++
          events.push('stage.begin')
        },
        close(id) {
          check(id)
          controls.beforeNpcClose?.(script)
          nativeReaction?.close(id, actor.id, { clockMilliseconds: engine.clockMs })
          candidate.talking = false
          candidate.met = true
          candidate.closes++
          events.push('stage.close')
        },
        facts(id, dialogueFlags) {
          check(id)
          events.push(`facts:${candidate.reaction}:${dialogueFlags}`)
          return {
            intelligence: 8,
            gender: controls.pcGender,
            charisma: 9,
            reaction: candidate.reaction,
            dialogueFlags,
            met: candidate.met,
            waiting: candidate.waiting,
            raceIndex: 0,
            areaId: 1,
            pcAndFollowerItemNames: [],
            npcAndSubstituteItemNames: [],
            activeFollowers: [],
          }
        },
        greeting(id) {
          check(id)
          return {
            pcGender: controls.pcGender,
            npcGender: 1,
            pcDumb: false,
            npcDumb: false,
            npcSocialClass: controls.npcClass,
            pcRace: 0,
            npcRace: 7,
            npcDead: false,
            npcSurrendered: false,
            pcBadAssociates: false,
            pcSpellFlags: 0,
            pcCurrentAid: controls.pcCurrentAid,
            reaction: candidate.reaction,
            metBefore: candidate.met,
            reputation: 'none',
          }
        },
        effect(id, effect) {
          check(id)
          events.push(`stage.effect:${effect.kind}`)
          candidate.effects.push(effect.kind)
          if (controls.rejectEffect === effect.kind) throw new Error(`Owned rejected ${effect.kind}`)
          if (effect.kind === 'reaction-delta') candidate.reaction += effect.delta
          if (effect.kind === 'join' || effect.kind === 'unwait') {
            if (controls.admission === 'refused') return { kind: 'refused', code: 5 }
            candidate.leader = actor.id
            candidate.waiting = false
            return { kind: 'admitted' }
          }
          if (effect.kind === 'wait') candidate.waiting = true
          if (effect.kind === 'dismiss') {
            candidate.leader = null
            candidate.waiting = false
          }
        },
        leaderId: id => (id === NPC ? candidate.leader : null),
        isJilted: () => false,
        prepare() {
          assert.ok(open)
          open = false
          let applied = false
          return [
            ...(nativeReaction ? [nativeReaction.prepare()] : []),
            {
              apply() {
                social = structuredClone(candidate)
                applied = true
                events.push('social.apply')
                if (controls.failApply) throw new Error('Owned social apply failure')
              },
              rollback() {
                if (applied) social = structuredClone(prior)
                events.push('social.rollback')
              },
              publish() {
                events.push('social.publish')
                if (controls.failPublication) throw new Error('Owned publisher failure')
              },
            },
          ]
        },
        discard() {
          open = false
          nativeReaction?.discard()
          events.push('social.discard')
        },
      }
      return draft
    },
  }
  const definition: ScriptDefinition = {
    id: SCRIPT,
    name: 'Owned source hook',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        ctx.game.startDialogue(1)
        return api.flow.skipDefault()
      },
      ...handlers,
    },
  }
  let conversations: OriginalConversations
  const host: ScriptHost = {
    getObject: id => {
      const value = id === NPC ? speaker : entities.get(id)
      return value ? { id, type: value.base.type, prototype: value.base.prototype } : null
    },
    party: {
      leaderId: id => (conversations ? conversations.leaderId(id) : world.leaderId(id)),
      isJilted: id => conversations?.isJilted(id) ?? false,
    },
    isOff: id => id === NPC && !!speaker.scriptOff,
    prepareObjectWrites: writes => {
      const before = speaker.scriptOff
      return {
        apply() {
          for (const write of writes) {
            assert.equal(write.targetId, NPC)
            speaker.scriptOff = write.off
          }
        },
        rollback() {
          speaker.scriptOff = before
        },
      }
    },
    prepareDialogues: (requests, draft) => conversations.prepareDialogues(requests, draft!),
    prepareFinalizedWorld: () => {
      if (controls.expireBeforeApply) controls.automaticCurrent = false
      return controls.failAfterSessionApply
        ? {
            apply() {
              throw Error('Owned failure after session application')
            },
            rollback() {},
          }
        : undefined
    },
    dialogueState: {
      npcInterlocutor: (id, draft) => {
        assert.equal(id, NPC)
        assert.ok(reaction)
        return latestScript === draft ? reactionDraft!.current(NPC) : reaction.current(NPC)
      },
      applicationState: (_id, draft) => conversations.readNativeApplicationDialogue(draft),
    },
    emitPresentation: effect => {
      assert.ok(effect.type === 'message')
      messages.push(effect.text)
    },
    reportPublicationError: () => events.push('publication.error'),
  }
  const definitions = new Map([[SCRIPT, definition]])
  const engine = new Engine({
    host,
    seed: 123,
    resolver: { contentIdentity: 'owned-original-conversation-integration-v1', resolve: id => definitions.get(id) },
  })
  engine.registerAttachment(`${NPC}#9`, { scriptId: SCRIPT, flags: 0, counters: [0, 0, 0, 0] })
  const text = textApi.createOriginalDialogueTextResolver({
    format: 'openarcanum-original-dialogue-text',
    version: 1,
    sourceProfile: 'owned-integration-v1',
    mes: [
      {
        sourceEntry: 'mes/gd_pc2m.mes',
        sha256: 'b'.repeat(64),
        entries: [
          { id: 300, text: 'Owned barter' },
          { id: 400, text: 'Owned close' },
          { id: 600, text: 'Owned acknowledgement' },
        ],
      },
      { sourceEntry: 'mes/gd_npc_m2m.mes', sha256: 'c'.repeat(64), entries: [{ id: 2700, text: 'Owned full party' }] },
      {
        sourceEntry: 'mes/gd_cls_m2m.mes',
        sha256: 'd'.repeat(64),
        entries: [
          { id: 10350, text: 'Owned greeting one' },
          { id: 10351, text: 'Owned greeting two' },
          { id: 10400, text: 'Owned other class one' },
          { id: 10401, text: 'Owned other class two' },
          { id: 10402, text: 'Owned other class three' },
        ],
      },
    ],
  })
  const programs = new Map([[SCRIPT, program(records)]])
  conversations = new Conversations({
    map,
    scripts: { engine } as AuthorityScripts,
    world,
    definitions: [{ id: NPC, label: 'Owned source speaker', scriptId: SCRIPT }],
    programs,
    text,
    scriptedOwner: (playerId, _draft, _request, requestedSocket) => {
      controls.requestedSocket = requestedSocket
      assert.equal(playerId, actor.id)
      if (!controls.automaticOwner) return null
      return {
        actor,
        socket: controls.resolvedSocket ?? socket,
        ...(controls.lifecycle ? { lifecycle: controls.lifecycle } : {}),
        validate() {
          if (!controls.automaticCurrent) throw Error('Owned automatic owner expired')
        },
        publish(page) {
          automaticPages.push(structuredClone(page))
        },
      }
    },
    mapEpoch: () => epoch,
    mutationRevision: () => revision,
    currentRevision: value => value === revision,
    ...(openMerchant ? { openMerchant } : {}),
    ...(approachProbe ? { approachProbe } : {}),
  })
  return {
    conversations,
    engine,
    actor,
    speaker,
    other,
    map,
    socket,
    foreignSocket,
    controls,
    messages,
    events,
    automaticPages,
    definition,
    definitions,
    programs,
    social: () => structuredClone(social),
    currentInterlocutor: () => reaction?.current(NPC),
    candidateInterlocutor: () => reactionDraft?.current(NPC),
    reactionSnapshot: () => reaction?.snapshot(),
    latestScript: () => latestScript,
    setRevision(value: number) {
      revision = value
    },
    setEpoch(value: number) {
      epoch = value
    },
    talk: () => conversations.talk(NPC, socket, actor),
    reply: (page: OriginalConversationPage, optionId = page.options![0]!.id, owner = socket, player = actor) =>
      conversations.reply(
        { targetId: NPC, conversationId: page.conversationId!, optionId, expectedRevision: revision },
        owner,
        player,
      ),
    close: (page: OriginalConversationPage, owner = socket) =>
      conversations.closeConversation({ targetId: NPC, conversationId: page.conversationId! }, owner, actor),
  }
}
function page(outcome: Outcome<{ result: OriginalConversationResult; changed: true }>): OriginalConversationPage {
  if (!('result' in outcome)) assert.fail(`${outcome.code}: ${outcome.message}`)
  if (outcome.result.kind !== 'conversation') assert.fail('Expected a conversation page')
  return outcome.result
}

function applicationDialogue(f: ReturnType<typeof fixture>): boolean {
  let value: boolean | undefined
  const tx = f.engine.prepareHostDraft(draft => {
    value = f.conversations.readNativeApplicationDialogue(draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(typeof value, 'boolean')
  return value!
}
function openNativeOffer(f: ReturnType<typeof fixture>): OriginalConversationPage {
  f.controls.lifecycle = {
    canContinue() {
      return f.controls.canContinue
    },
    beforeBegin() {
      return true
    },
    afterBegin() {},
    prepareActors() {},
    prepareSpeech() {},
  }
  const tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  return f.automaticPages[0]!
}

test('normal Talk runs its actual Dialog9 hook before native admission and returns one ACK page without automatic publication', () => {
  const steps: string[] = [],
    f = fixture(
      [npc(1, 'lf1 1'), pc(2)],
      {
        0: ctx => {
          steps.push('Dialog9')
          ctx.game.startDialogue(1)
          return api.flow.skipDefault()
        },
      },
      undefined,
      undefined,
      true,
    )
  f.controls.lifecycle = {
    beforeBegin(draft) {
      steps.push('admission')
      assert.equal(f.conversations.readNativeApplicationDialogue(draft), false)
      return true
    },
    afterBegin() {
      steps.push('hostility')
      assert.equal(f.candidateInterlocutor(), f.actor.id)
    },
    prepareActors(draft) {
      steps.push('actors')
      assert.equal(f.conversations.readNativeApplicationDialogue(draft), false)
    },
    prepareSpeech(draft) {
      steps.push('speech')
      assert.equal(f.conversations.readNativeApplicationDialogue(draft), true)
    },
  }
  const opened = page(f.talk())
  assert.deepEqual(steps, ['Dialog9', 'admission', 'hostility', 'actors', 'speech'])
  assert.equal(opened.sourceReplyRevalidation, true)
  assert.equal(f.controls.requestedSocket === f.socket, true)
  assert.equal(f.automaticPages.length, 0)
  assert.equal(f.social().begins, 1)
  page(f.close(opened))
})

test('normal Talk refuses a different resolved socket and rolls back its hook effects', () => {
  const f = fixture(
      [npc(1), pc(2)],
      {
        0: ctx => {
          ctx.shared.variable(4).value++
          ctx.game.startDialogue(1)
          return api.flow.skipDefault()
        },
      },
      undefined,
      undefined,
      true,
    ),
    before = f.engine.snapshot()
  f.controls.resolvedSocket = f.foreignSocket
  assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.conversations.active, null)
  assert.equal(f.automaticPages.length, 0)
})

test('normal Talk retains upstream hook effects when its actual presentation owner is explicitly unavailable', () => {
  const f = fixture(
    [npc(1), pc(2)],
    {
      0: ctx => {
        ctx.shared.variable(4).value++
        ctx.game.startDialogue(1)
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  f.controls.automaticOwner = false
  assert.equal(page(f.talk()).closed, true)
  assert.equal(f.engine.snapshot().shared.variables['owned:4'], 1)
  assert.equal(f.social().begins, 0)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.conversations.active, null)
  assert.equal(f.automaticPages.length, 0)
})

test('normal Talk owner retirement before apply rejects the complete hook, reaction and session transaction', () => {
  const f = fixture([npc(1, 'lf1 1'), pc(2)], {}, undefined, undefined, true),
    before = f.engine.snapshot()
  f.controls.expireBeforeApply = true
  assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.conversations.active, null)
  assert.equal(f.automaticPages.length, 0)
})

test('normal Talk source offers retain Talk distance while supporting fresh frame revalidation', () => {
  const f = fixture([npc(1), pc(2, '', '', 10), npc(10), pc(11)], {}, undefined, undefined, true)
  f.controls.lifecycle = {
    beforeBegin() {
      return true
    },
    afterBegin() {},
    prepareActors() {},
    prepareSpeech() {},
  }
  const opened = page(f.talk())
  f.setRevision(2)
  const next = page(f.reply(opened))
  assert.equal(next.nodeId, '10')
  f.speaker.base.location.x = 30
  assert.equal(f.reply(next).code, 'TARGET_CHANGED')
  f.speaker.base.location.x = 3
  page(f.close(next))
})

test('a fresh native reply revalidates identical displayed source after a world revision without replaying entry effects', () => {
  const f = fixture([npc(1, 'lf1 1'), pc(2, '', '', 10), npc(10), pc(11)], {}, undefined, undefined, true),
    opened = openNativeOffer(f)
  f.setRevision(2)
  const next = page(f.reply(opened))
  assert.equal(next.nodeId, '10')
  assert.equal(f.social().begins, 1)
  assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 2)
  assert.equal(f.automaticPages.length, 1)
  page(f.close(next))
})

test('offer revalidation cannot admit a stale, missing or future client revision', () => {
  for (const expectedRevision of [undefined, 1, 3]) {
    const f = fixture(undefined, {}, undefined, undefined, true),
      opened = openNativeOffer(f),
      before = f.engine.snapshot(),
      active = f.conversations.active
    f.setRevision(2)
    const result = f.conversations.reply(
      {
        targetId: NPC,
        conversationId: opened.conversationId!,
        optionId: opened.options![0]!.id,
        ...(expectedRevision === undefined ? {} : { expectedRevision }),
      },
      f.socket,
      f.actor,
    )
    assert.equal(result.code, 'CONVERSATION_EXPIRED')
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.conversations.active === active, true)
    page(f.close(opened))
  }
})

test('a newly eligible unselected source response expires the whole offer without effects', () => {
  const f = fixture([npc(1), pc(2, '', 'lf1 1'), pc(3, 'gf42 1')], {}, undefined, undefined, true),
    opened = openNativeOffer(f)
  assert.deepEqual(
    opened.options!.map(row => row.id),
    ['2'],
  )
  const change = f.engine.prepareHostDraft(draft => {
    draft.setSharedFlag('owned', 42, 1)
  })
  change.commit()
  change.flushEffects()
  f.setRevision(2)
  const before = f.engine.snapshot(),
    active = f.conversations.active,
    reaction = f.reactionSnapshot()
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.reactionSnapshot(), reaction)
  assert.equal(f.conversations.active === active, true)
  assert.equal(f.social().begins, 1)
  page(f.close(opened))
})

test('changed displayed NPC text expires a native offer even if option identities still match', () => {
  const f = fixture(undefined, {}, undefined, undefined, true),
    opened = openNativeOffer(f),
    before = f.engine.snapshot()
  f.controls.pcGender = 0
  f.setRevision(2)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.social().begins, 1)
  page(f.close(opened))
})

test('generated-close revalidation reuses its original text draw without consuming current world RNG', () => {
  const f = fixture([npc(1)], {}, undefined, undefined, true),
    opened = openNativeOffer(f),
    change = f.engine.prepareHostDraft(draft => {
      for (let i = 0; i < 7; i++) draft.random(0, 1000)
    })
  change.commit()
  change.flushEffects()
  f.setRevision(2)
  const before = f.engine.snapshot().rng
  assert.equal(page(f.reply(opened)).closed, true)
  assert.deepEqual(f.engine.snapshot().rng, before)
  assert.equal(f.social().begins, 1)
  assert.equal(f.social().closes, 1)
})

test('native offer revalidation retains current owner, epoch and position guards', () => {
  for (const change of ['owner', 'epoch', 'position'] as const) {
    const f = fixture(undefined, {}, undefined, undefined, true),
      opened = openNativeOffer(f),
      before = f.engine.snapshot(),
      active = f.conversations.active
    f.setRevision(2)
    if (change === 'owner') f.controls.automaticCurrent = false
    if (change === 'epoch') f.setEpoch(2)
    if (change === 'position') f.speaker.base.location.x++
    assert.equal(
      f.reply(opened).code,
      change === 'owner' ? 'ORIGINAL_DIALOGUE_FAULT' : change === 'epoch' ? 'CONVERSATION_EXPIRED' : 'TARGET_CHANGED',
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.conversations.active === active, true)
    f.controls.automaticCurrent = true
    f.setEpoch(1)
    if (change === 'position') f.speaker.base.location.x--
    page(f.close(opened))
  }
})

test('failure after a revalidated native reply restores the old offer and permits a fresh retry', () => {
  const f = fixture([npc(1), pc(2, '', 'lf1 1', 10), npc(10), pc(11)], {}, undefined, undefined, true),
    opened = openNativeOffer(f),
    before = f.engine.snapshot(),
    active = f.conversations.active
  f.setRevision(2)
  f.controls.failAfterSessionApply = true
  assert.equal(f.reply(opened).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.conversations.active === active, true)
  assert.equal(f.currentInterlocutor(), f.actor.id)
  f.controls.failAfterSessionApply = false
  const next = page(f.reply(opened))
  assert.equal(next.nodeId, '10')
  page(f.close(next))
})

test('an unavailable native continuation expires an unchanged page without repeating admission or effects', () => {
  const f = fixture([npc(1), pc(2, '', 'lf1 1')], {}, undefined, undefined, true),
    opened = openNativeOffer(f),
    before = f.engine.snapshot()
  f.setRevision(2)
  f.controls.canContinue = false
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.social().begins, 1)
  assert.equal(f.social().closes, 0)
  page(f.close(opened))
})

test('random greeting revalidation preserves the offered draw after unrelated world RNG advances', () => {
  const f = fixture([npc(1, '', 'G:'), pc(2)], {}, undefined, undefined, true)
  f.controls.pcCurrentAid = 0x28102000
  const opened = openNativeOffer(f)
  assert.match(opened.text!, /^Owned greeting /)
  const change = f.engine.prepareHostDraft(draft => {
    for (let i = 0; i < 7; i++) draft.random(0, 1000)
  })
  change.commit()
  change.flushEffects()
  f.setRevision(2)
  const before = f.engine.snapshot().rng
  assert.equal(page(f.reply(opened)).closed, true)
  assert.deepEqual(f.engine.snapshot().rng, before)
})

test('a changed random greeting range expires without poisoning the draft or consuming another draw', () => {
  const f = fixture([npc(1, '', 'G:'), pc(2)], {}, undefined, undefined, true)
  f.controls.pcCurrentAid = 0x28102000
  const opened = openNativeOffer(f),
    before = f.engine.snapshot()
  f.controls.npcClass = 8
  f.setRevision(2)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.social().closes, 0)
  page(f.close(opened))
})

test('automatic native lifecycle orders reaction, entry effects, actor preparation and application flag before speech', () => {
  const f = fixture([npc(1, 'lf1 1'), pc(2)], {}, undefined, undefined, true),
    seen: string[] = []
  const observe = (name: string, draft: ScriptTransactionDraft, app: boolean, npcTalking: boolean) => {
    seen.push(name)
    assert.equal(f.conversations.readNativeApplicationDialogue(draft), app)
    assert.equal(f.candidateInterlocutor() === f.actor.id, npcTalking)
  }
  f.controls.lifecycle = {
    beforeBegin(draft) {
      observe('admission', draft, false, false)
      return true
    },
    afterBegin(draft) {
      observe('hostility', draft, false, true)
      assert.equal(draft.attachmentFlag({ id: `${NPC}#9`, scriptId: SCRIPT }, 1), 0)
    },
    prepareActors(draft) {
      observe('actors', draft, false, true)
      assert.equal(draft.attachmentFlag({ id: `${NPC}#9`, scriptId: SCRIPT }, 1), 1)
    },
    prepareSpeech(draft, id) {
      observe('speech', draft, true, true)
      assert.equal(id, -1)
    },
  }
  const tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  assert.deepEqual(seen, ['admission', 'hostility', 'actors', 'speech'])
  assert.equal(f.conversations.active, null)
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(applicationDialogue(f), true)
  assert.equal(f.automaticPages.length, 1)
  assert.equal(page(f.reply(f.automaticPages[0]!)).closed, true)
})

test('scripted dialogue replies retain action4 range and use a fresh speech draft, while Talk and movement checks remain', () => {
  const f = fixture([npc(1), pc(2, '', '', 10), npc(10), pc(11)], {}, undefined, undefined, true),
    drafts: ScriptTransactionDraft[] = []
  f.speaker.base.location.x = 30
  assert.equal(f.talk().code, 'UNKNOWN_TARGET')
  f.controls.lifecycle = {
    beforeBegin() {
      return true
    },
    afterBegin() {},
    prepareActors() {},
    prepareSpeech(draft) {
      drafts.push(draft)
    },
  }
  const tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  tx.commit()
  tx.flushEffects()
  const next = page(f.reply(f.automaticPages[0]!))
  assert.equal(next.nodeId, '10')
  assert.equal(drafts.length, 2)
  assert.equal(drafts[0] === drafts[1], false)
  assert.equal(f.currentInterlocutor(), f.actor.id)
  f.speaker.base.location.x++
  assert.equal(f.reply(next).code, 'TARGET_CHANGED')
  f.speaker.base.location.x--
  assert.equal(page(f.reply(next)).closed, true)
})

test('automatic speech preparation faults and late apply failure undo entry flags, reaction and session effects', () => {
  const f = fixture([npc(1, 'lf1 1'), pc(2)], {}, undefined, undefined, true),
    before = f.engine.snapshot(),
    reaction = f.reactionSnapshot()
  let fail = true
  f.controls.lifecycle = {
    beforeBegin() {
      return true
    },
    afterBegin() {},
    prepareActors() {},
    prepareSpeech() {
      if (fail) throw Error('Owned unsupported speech audio')
    },
  }
  const invocation = { scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id }
  assert.throws(() => f.engine.prepare(invocation), /unsupported speech audio/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.reactionSnapshot(), reaction)
  assert.equal(f.conversations.active, null)
  assert.equal(f.automaticPages.length, 0)
  fail = false
  f.controls.failAfterSessionApply = true
  const late = f.engine.prepare(invocation)
  assert.throws(() => late.commit(), /after session application/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.reactionSnapshot(), reaction)
  assert.equal(f.conversations.active, null)
  assert.equal(f.automaticPages.length, 0)
})

test('retained native speech rejects an expired owner without advancing the offered reply', () => {
  const f = fixture([npc(1), pc(2, '', 'lf1 1', 10), npc(10), pc(11)], {}, undefined, undefined, true)
  f.controls.lifecycle = {
    beforeBegin() {
      return true
    },
    afterBegin() {},
    prepareActors() {},
    prepareSpeech() {},
  }
  const tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  tx.commit()
  tx.flushEffects()
  const opened = f.automaticPages[0]!,
    before = f.engine.snapshot(),
    active = f.conversations.active
  f.controls.automaticCurrent = false
  assert.equal(f.reply(opened).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.conversations.active === active, true)
  f.controls.automaticCurrent = true
  const next = page(f.reply(opened))
  assert.equal(next.nodeId, '10')
  page(f.close(next))
})

test('repeated native admission refusal creates no reaction, entry effects or application session', () => {
  const f = fixture([npc(1, 'lf1 1'), pc(2)], {}, undefined, undefined, true),
    seen: string[] = []
  f.controls.lifecycle = {
    beforeBegin() {
      seen.push('admission')
      return false
    },
    afterBegin() {
      assert.fail('refused hostility')
    },
    prepareActors() {
      assert.fail('refused actors')
    },
    prepareSpeech() {
      assert.fail('refused speech')
    },
  }
  const tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(seen, ['admission'])
  assert.equal(f.social().begins, 0)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 0)
  assert.equal(applicationDialogue(f), false)
  assert.equal(f.automaticPages.length, 1)
  assert.equal(f.automaticPages[0]!.closed, true)
})

test('native lifecycle rejects asynchronous admissions and effects before any committed page', () => {
  for (const name of ['beforeBegin', 'afterBegin', 'prepareActors', 'prepareSpeech'] as const) {
    const f = fixture([npc(1, 'lf1 1'), pc(2)], {}, undefined, undefined, true),
      before = f.engine.snapshot()
    f.controls.lifecycle = {
      beforeBegin() {
        return true
      },
      afterBegin() {},
      prepareActors() {},
      prepareSpeech() {},
      [name]: () => Promise.resolve(true),
    } as unknown as NonNullable<typeof f.controls.lifecycle>
    assert.throws(
      () => f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id }),
      /synchronous/,
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.currentInterlocutor(), null)
    assert.equal(f.conversations.active, null)
    assert.equal(f.automaticPages.length, 0)
  }
})

test('native reopening repeats admission after closing the old slot and preserves application ordering', () => {
  const observed: boolean[] = [],
    f = fixture(
      [npc(1), pc(2, '', '', -11), npc(20), pc(21)],
      {
        11: ctx => {
          ctx.game.startDialogue(20)
          return api.flow.skipDefault()
        },
      },
      undefined,
      undefined,
      true,
    )
  f.controls.lifecycle = {
    beforeBegin(draft, reopening) {
      observed.push(reopening)
      assert.equal(f.candidateInterlocutor(), null)
      assert.equal(f.conversations.readNativeApplicationDialogue(draft), false)
      return true
    },
    afterBegin() {
      assert.equal(f.candidateInterlocutor(), f.actor.id)
    },
    prepareActors(draft) {
      assert.equal(f.conversations.readNativeApplicationDialogue(draft), false)
    },
    prepareSpeech(draft) {
      assert.equal(f.conversations.readNativeApplicationDialogue(draft), true)
    },
  }
  const tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  tx.commit()
  tx.flushEffects()
  const next = page(f.reply(f.automaticPages[0]!))
  assert.equal(next.nodeId, '20')
  assert.deepEqual(observed, [false, true])
  page(f.close(next))
})

test('source speech identity reaches the native presentation owner instead of being discarded', () => {
  const voiced = { ...npc(1), speechIdText: '15' },
    f = fixture([voiced, pc(2)], {}, undefined, undefined, true),
    seen: number[] = []
  f.controls.lifecycle = {
    beforeBegin() {
      return true
    },
    afterBegin() {},
    prepareActors() {},
    prepareSpeech(_draft, id) {
      seen.push(id)
      throw Error('Owned missing speech asset owner')
    },
  }
  const before = f.engine.snapshot()
  assert.throws(
    () => f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id }),
    /missing speech asset/,
  )
  assert.deepEqual(seen, [8060943])
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.automaticPages.length, 0)
})

test('a nested Heartbeat-origin Dialog opens atomically without fabricating a Talk attachment', () => {
  const f = fixture([npc(1, 'lf1 1'), pc(2)], {}, undefined, undefined, true)
  f.definitions.set('owned:heartbeat', {
    id: 'owned:heartbeat',
    name: 'Owned heartbeat',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        ctx.game.call(SCRIPT, 0, { triggererId: f.actor.id, attacheeId: NPC })
        return api.flow.skipDefault()
      },
    },
  })
  const before = f.engine.snapshot(),
    tx = f.engine.prepare({
      scriptId: 'owned:heartbeat',
      attachmentPoint: 19,
      triggererId: f.actor.id,
      attacheeId: NPC,
      playerId: f.actor.id,
    })
  assert.equal(tx.dialogueRequests.length, 1)
  assert.equal(tx.dialogueRequests[0].attachmentId, undefined)
  assert.equal(tx.dialogueRequests[0].attachmentPoint, 19)
  assert.equal(f.conversations.active, null)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.automaticPages.length, 0)
  tx.commit()
  assert.equal(f.automaticPages.length, 0)
  assert.equal(f.currentInterlocutor(), f.actor.id)
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(f.automaticPages.length, 1)
  assert.equal(applicationDialogue(f), true)
  assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 2)
  assert.notDeepEqual(f.engine.snapshot(), before)
  const closed = page(f.reply(f.automaticPages[0]!))
  assert.equal(closed.closed, true)
})

test('automatic dialogue applied undo and later apply failure restore session, reaction and script state without publication', () => {
  const f = fixture([npc(1, 'lf1 1'), pc(2)], {}, undefined, undefined, true),
    before = f.engine.snapshot()
  const invocation = {
    scriptId: SCRIPT,
    attachmentPoint: 19,
    triggererId: f.actor.id,
    attacheeId: NPC,
    playerId: f.actor.id,
  }
  const tx = f.engine.prepare(invocation)
  tx.commit()
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.conversations.active, null)
  assert.equal(f.currentInterlocutor(), null)
  assert.deepEqual(f.automaticPages, [])
  f.controls.failAfterSessionApply = true
  const late = f.engine.prepare(invocation)
  assert.throws(() => late.commit(), /after session application/)
  f.controls.failAfterSessionApply = false
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.conversations.active, null)
  assert.equal(f.currentInterlocutor(), null)
  assert.deepEqual(f.automaticPages, [])
})

test('post-commit delivery requires the genuine private session and exact recipient capability', () => {
  const f = fixture(undefined, {}, undefined, undefined, true),
    tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  tx.commit()
  tx.flushEffects()
  const delivered = f.automaticPages[0]!
  assert.equal(f.conversations.ownsScriptedPage(f.socket, f.actor, delivered), true)
  assert.equal(f.conversations.ownsScriptedPage(f.foreignSocket, f.actor, delivered), false)
  assert.equal(f.conversations.ownsScriptedPage(f.socket, f.other, delivered), false)
  assert.equal(f.conversations.ownsScriptedPage(f.socket, f.actor, { ...delivered, conversationId: 'forged' }), false)
  const actual = f.conversations.active
  try {
    f.conversations.active = { ...actual! }
    assert.equal(f.conversations.ownsScriptedPage(f.socket, f.actor, delivered), false)
  } finally {
    f.conversations.active = actual
  }
  assert.throws(() =>
    Conversations.prototype.ownsScriptedPage.call(Object.create(Conversations.prototype), f.socket, f.actor, delivered),
  )
})

test('automatic owner expiry between preparation and apply rejects the entire transaction', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  f.controls.automaticCurrent = false
  assert.throws(() => tx.commit(), /owner expired/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.conversations.active, null)
  assert.deepEqual(f.automaticPages, [])
})

test('an explicit absent automatic presentation owner performs no dialogue or reaction writes', () => {
  const f = fixture(undefined, {}, undefined, undefined, true)
  f.controls.automaticOwner = false
  const tx = f.engine.prepare({ scriptId: SCRIPT, triggererId: f.actor.id, attacheeId: NPC, playerId: f.actor.id })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.equal(f.conversations.active, null)
  assert.equal(f.currentInterlocutor(), null)
  assert.deepEqual(f.automaticPages, [])
})

test('forged automatic requests cannot acquire an owner session through a genuine idle host draft', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  assert.throws(
    () =>
      f.engine.prepareHostDraft(draft => {
        f.conversations.prepareDialogues(
          [
            {
              dialogueId: SCRIPT,
              entryLine: 1,
              npcId: NPC,
              playerId: f.actor.id,
              source: { scriptId: SCRIPT, line: 0 },
            },
          ],
          draft,
        )
      }),
    /actual action4/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.conversations.active, null)
  assert.deepEqual(f.automaticPages, [])
})

test('native application dialogue follows the actual session open close and separate world lifetimes', () => {
  const f = fixture(),
    other = fixture()
  assert.equal(applicationDialogue(f), false)
  assert.equal(applicationDialogue(other), false)
  const opened = page(f.talk())
  assert.equal(applicationDialogue(f), true)
  assert.equal(applicationDialogue(other), false)
  page(f.close(opened))
  assert.equal(applicationDialogue(f), false)
  f.conversations.dispose()
  assert.throws(
    () =>
      f.engine.prepareHostDraft(draft => {
        f.conversations.readNativeApplicationDialogue(draft)
      }),
    /live session owner/,
  )
})

test('condition26 sees the real application and NPC slots closed before a negative continuation and can reopen', () => {
  const readings: boolean[][] = []
  const f = fixture(
    [npc(1), pc(2, '', '', -11), npc(20), pc(21)],
    {
      11: ctx => {
        readings.push([ctx.game.isInDialogue(ctx.triggerer), ctx.game.conditions.objIsInDialog(ctx.attachee)])
        ctx.game.startDialogue(20)
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const opened = page(f.talk())
  assert.equal(applicationDialogue(f), true)
  const next = page(f.reply(opened))
  assert.equal(next.nodeId, '20')
  assert.deepEqual(readings, [[false, false]])
  assert.equal(applicationDialogue(f), true)
  assert.equal(f.currentInterlocutor(), f.actor.id)
})

test('failed closing continuation restores the actual application flag and reaction memory before retry', () => {
  let fail = true
  const readings: boolean[] = []
  const f = fixture(
    [npc(1), pc(2, '', '', -11)],
    {
      11: ctx => {
        readings.push(ctx.game.isInDialogue(ctx.triggerer))
        ctx.shared.variable(4).value++
        if (fail) throw Error('owned dialogue state failure')
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const opened = page(f.talk()),
    before = f.engine.snapshot(),
    cursor = f.conversations.active
  assert.equal(f.reply(opened).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.conversations.active === cursor, true)
  assert.equal(applicationDialogue(f), true)
  assert.equal(f.currentInterlocutor(), f.actor.id)
  fail = false
  const closed = page(f.reply(opened))
  assert.equal(closed.closed, true)
  assert.deepEqual(readings, [false, false])
  assert.equal(applicationDialogue(f), false)
  assert.equal(f.currentInterlocutor(), null)
})

test('native application reader rejects copied owners foreign drafts and ambient active replacement', () => {
  const f = fixture(),
    other = fixture(),
    read = Conversations.prototype.readNativeApplicationDialogue
  const copied = Object.create(Conversations.prototype)
  let suppliers = 0
  Object.defineProperty(copied, 'options', {
    get() {
      suppliers++
      throw Error('copied options')
    },
  })
  assert.throws(() =>
    read.call(copied, {
      get guard() {
        suppliers++
        throw Error('copied draft')
      },
    } as unknown as ScriptTransactionDraft),
  )
  assert.equal(suppliers, 0)
  const foreign = other.engine.prepareHostDraft(draft => {
    assert.throws(() => read.call(f.conversations, draft))
  })
  foreign.commit()
  foreign.flushEffects()
  const opened = page(f.talk()),
    active = f.conversations.active
  f.conversations.active = null
  assert.throws(() => applicationDialogue(f), /live session owner/)
  f.conversations.active = active
  assert.equal(applicationDialogue(f), true)
  page(f.close(opened))
})

test('a later world apply failure rewinds the applied session flag for both opening and closing', () => {
  const f = fixture([npc(1), pc(2)], {}, undefined, undefined, true)
  const initial = f.engine.snapshot()
  f.controls.failAfterSessionApply = true
  assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT')
  f.controls.failAfterSessionApply = false
  assert.deepEqual(f.engine.snapshot(), initial)
  assert.equal(applicationDialogue(f), false)
  assert.equal(f.currentInterlocutor(), null)
  const opened = page(f.talk()),
    before = f.engine.snapshot(),
    active = f.conversations.active
  f.controls.failAfterSessionApply = true
  assert.equal(f.reply(opened).code, 'ORIGINAL_DIALOGUE_FAULT')
  f.controls.failAfterSessionApply = false
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.conversations.active === active, true)
  assert.equal(applicationDialogue(f), true)
  assert.equal(f.currentInterlocutor(), f.actor.id)
  const closed = page(f.reply(opened))
  assert.equal(closed.closed, true)
  assert.equal(applicationDialogue(f), false)
  assert.equal(f.currentInterlocutor(), null)
})

test('native close clears the application flag before the defining NPC cleanup callback', () => {
  const observed: boolean[][] = []
  const f = fixture(
    [npc(1), pc(2)],
    {
      12: ctx => {
        observed.push([ctx.game.isInDialogue(ctx.triggerer), ctx.game.isInDialogue(ctx.attachee)])
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const opened = page(f.talk())
  f.controls.beforeNpcClose = script => {
    script.invoke({
      scriptId: SCRIPT,
      attachmentId: `${NPC}#9`,
      attachmentPoint: 9,
      entryLine: 12,
      triggererId: f.actor.id,
      attacheeId: NPC,
      playerId: f.actor.id,
    })
  }
  const closed = page(f.reply(opened))
  assert.equal(closed.closed, true)
  assert.deepEqual(observed, [[false, true]])
  assert.equal(applicationDialogue(f), false)
  assert.equal(f.currentInterlocutor(), null)
})

test('offered B hands the same draft and owner to merchant opening, closes dialogue once, and never resumes82', () => {
  let calls = 0,
    target: string | undefined
  const f = fixture(
    [npc(1), pc(2, '', 're +3', 82, 'B:'), npc(82, 're +50'), pc(83)],
    {},
    (socket, actor, merchant, speaker, draft, close) => {
      calls++
      assert.equal(socket === f.socket, true)
      assert.equal(actor === f.actor, true)
      assert.equal(merchant === f.speaker, true)
      target = merchant.sourcePath
      assert.equal(speaker, 'Owned source speaker')
      assert.equal(draft.gameClockMs(), 0)
      close()
      return {
        kind: 'merchant',
        closed: false,
        targetId: merchant.sourcePath,
        sessionId: 'owned:merchant:1',
        stockId: 'owned:stock',
        speaker,
        items: [],
        merchantGold: 123,
      }
    },
  )
  const opened = page(f.talk()),
    outcome = f.reply(opened)
  assert.equal(outcome.code, undefined)
  if (!('result' in outcome)) assert.fail('Merchant handoff failed')
  assert.equal(outcome.result.kind, 'merchant')
  assert.equal(calls, 1)
  assert.equal(target, NPC)
  assert.equal(f.conversations.active, null)
  assert.equal(f.social().talking, false)
  assert.equal(f.social().closes, 1)
  assert.equal(f.social().reaction, 46)
  assert.equal(f.social().met, true)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.equal(calls, 1)
})

test('late merchant opening failure rolls back source effects, dialogue close and offered cursor', () => {
  const f = fixture(
    [npc(1), pc(2, '', 're +3', 82, 'B:'), npc(82), pc(83)],
    {},
    (_socket, _actor, _merchant, _speaker, _draft, close) => {
      close()
      throw Error('Owned late merchant failure')
    },
  )
  const opened = page(f.talk()),
    before = f.social(),
    script = f.engine.snapshot(),
    cursor = f.conversations.active
  assert.equal(f.reply(opened).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.social(), before)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.equal(f.conversations.active === cursor, true)
  assert.equal(f.social().closes, 0)
})

test('opening SCR and NPC LF/RE effects commit once before response gates; close marks met once', () => {
  const f = fixture([npc(1, 'lf1 1, re +5'), pc(2, 'lf1 1, re 48', '', 0), pc(3, 'lf1 0')], {
    0: ctx => {
      ctx.localNumber(0).value = 91
      ctx.shared.variable(0).value++
      ctx.game.startDialogue(1)
      return api.flow.skipDefault()
    },
  })
  const opened = page(f.talk())
  assert.deepEqual(
    opened.options!.map(row => row.id),
    ['2'],
  )
  assert.equal(f.social().reaction, 48)
  assert.equal(f.social().met, false)
  assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 2)
  assert.equal(f.engine.snapshot().shared.variables['owned:0'], 1)
  assert.deepEqual(f.social().effects, ['reaction-delta'])
  assert.equal(f.social().begins, 1)
  assert.equal(page(f.reply(opened)).closed, true)
  assert.equal(f.social().met, true)
  assert.equal(f.social().closes, 1)
  assert.equal(f.conversations.active, null)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.social().closes, 1)
})

test('NPC entry and PC reply GF/LC effects filter offered pages from the same guarded candidate', () => {
  const f = fixture([
    npc(1, 'gf2363 1, lc1 7'),
    pc(2, 'gf2363 1, lc1 7', 'gf2363 0, gf1014 1, lc1 9', 20),
    pc(3, 'gf2363 0, lc1 0'),
    npc(20, 'gf2363 1, lc1 10, lc2 255'),
    pc(21, 'gf2363 1, gf1014 1, lc1 10, lc2 255'),
    pc(22, 'gf2363 0, lc1 9'),
  ])
  const first = page(f.talk())
  assert.equal(first.options!.map(row => row.id).join(','), '2')
  assert.equal(f.engine.snapshot().shared.flags['owned:2363'], 1)
  assert.equal(f.engine.binding(`${NPC}#9`)!.counters[1], 7)
  const next = page(f.reply(first, '2'))
  assert.equal(next.nodeId, '20')
  assert.equal(next.options!.map(row => row.id).join(','), '21')
  const state = f.engine.snapshot()
  assert.equal(state.shared.flags['owned:2363'], 1)
  assert.equal(state.shared.flags['owned:1014'], 1)
  assert.equal(state.attachments[`${NPC}#9`]!.counters.join(','), '0,10,255,0')
  assert.equal(
    f.social().effects.length,
    0,
    'GF/LC use actual ScriptDraft state rather than the social fixture adapter',
  )
  assert.equal(f.reply(first, '2').code, 'CONVERSATION_EXPIRED')
  assert.equal(page(f.reply(next, '21')).closed, true)
  assert.equal(f.engine.binding(`${NPC}#9`)!.counters[1], 10)
})

test('reply GF/LC changes reach a negative SCR continuation and its next source page without a second state draft', () => {
  let continuationCalls = 0
  const f = fixture([npc(1), pc(2, '', 'gf1014 1, lc1 9', -11), npc(20), pc(21, 'gf1014 1, lc1 10'), pc(22, 'lc1 9')], {
    11: ctx => {
      continuationCalls++
      assert.equal(ctx.shared.flag(1014).value, 1)
      assert.equal(ctx.attachment.counter(1).value, 9)
      ctx.attachment.counter(1).value++
      ctx.game.startDialogue(20)
      return api.flow.skipDefault()
    },
  })
  const first = page(f.talk()),
    next = page(f.reply(first))
  assert.equal(continuationCalls, 1)
  assert.equal(next.nodeId, '20')
  assert.equal(next.options!.map(row => row.id).join(','), '21')
  assert.equal(f.engine.snapshot().shared.flags['owned:1014'], 1)
  assert.equal(f.engine.binding(`${NPC}#9`)!.counters[1], 10)
  assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
  assert.equal(continuationCalls, 1)
})

test('late private page presentation failure rolls back GF/LC, RNG, timers, messages and source cursor', () => {
  // The original field bound permits513 characters; the private response DTO
  // permits512. Fail after entry effects and response filtering, not in import.
  const f = fixture(
    [
      npc(1),
      pc(2, '', 'gf1014 1, lc1 9, re +3', -11),
      npc(20, 'gf2363 1, lc2 255, re +5'),
      pc(21, 'gf1014 1, gf2363 1, lc1 9, lc2 255', '', 0, 'x'.repeat(513)),
    ],
    {
      11: ctx => {
        ctx.game.random(0, 100)
        ctx.game.schedule(SCRIPT, 5, 30, { attacheeId: ctx.attachee!.id })
        ctx.ui.message('Owned pending private message')
        ctx.game.startDialogue(20)
        return api.flow.skipDefault()
      },
      30: () => api.flow.skipDefault(),
    },
  )
  const first = page(f.talk()),
    before = f.engine.snapshot(),
    priorSocial = f.social(),
    cursor = f.conversations.active
  const result = f.reply(first)
  assert.equal(result.code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.equal(result.message?.includes('source page exceeds supported private UI bounds'), true)
  const after = f.engine.snapshot()
  assert.equal(after.shared.flags['owned:1014'], before.shared.flags['owned:1014'])
  assert.equal(after.shared.flags['owned:2363'], before.shared.flags['owned:2363'])
  assert.equal(after.attachments[`${NPC}#9`]!.counters.join(','), before.attachments[`${NPC}#9`]!.counters.join(','))
  assert.equal(after.rng, before.rng)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, before.scheduled.length)
  assert.equal(f.messages.length, 0)
  assert.equal(f.social().reaction, priorSocial.reaction)
  assert.equal(f.social().talking, priorSocial.talking)
  assert.equal(f.social().effects.length, priorSocial.effects.length)
  assert.equal(f.conversations.active === cursor, true)
  assert.equal(f.conversations.active?.conversationId, first.conversationId)
  assert.equal(
    page(f.close(first)).closed,
    true,
    'failed next-page creation leaves the exact old close capability usable',
  )
})

test('late participant failure restores GF/LC and preserves one retry of the offered source reply', () => {
  const f = fixture([
    npc(1),
    pc(2, '', 'gf1014 1, lc1 9, re +3', 20),
    npc(20, 'gf2363 1, lc2 255'),
    pc(21, 'gf1014 1, gf2363 1, lc1 9, lc2 255'),
  ])
  const first = page(f.talk()),
    before = f.engine.snapshot(),
    cursor = f.conversations.active
  f.controls.failApply = true
  assert.equal(f.reply(first).code, 'ORIGINAL_DIALOGUE_FAULT')
  const after = f.engine.snapshot()
  assert.equal(after.shared.flags['owned:1014'], before.shared.flags['owned:1014'])
  assert.equal(after.shared.flags['owned:2363'], before.shared.flags['owned:2363'])
  assert.equal(after.attachments[`${NPC}#9`]!.counters.join(','), before.attachments[`${NPC}#9`]!.counters.join(','))
  assert.equal(f.social().reaction, 43)
  assert.equal(f.conversations.active === cursor, true)
  f.controls.failApply = false
  const next = page(f.reply(first))
  assert.equal(next.nodeId, '20')
  assert.equal(next.options!.map(row => row.id).join(','), '21')
  assert.equal(f.engine.snapshot().shared.flags['owned:1014'], 1)
  assert.equal(f.engine.snapshot().shared.flags['owned:2363'], 1)
  assert.equal(f.engine.binding(`${NPC}#9`)!.counters.join(','), '0,9,255,0')
  assert.equal(f.social().reaction, 46)
  assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.social().reaction, 46)
})

test('GF and Dialog9 counters survive fresh script restore and rewind through actual Talk filtering', () => {
  const records = [
    npc(1),
    pc(2, 'gf2363 0, lc1 0', 'gf2363 1, lc1 254', 20),
    pc(3, 'gf2363 1, lc1 254, lc2 255'),
    npc(20, 'lc2 255'),
    pc(21),
  ]
  const f = fixture(records),
    initial = f.engine.snapshot()
  const first = page(f.talk()),
    next = page(f.reply(first, '2'))
  assert.equal(next.nodeId, '20')
  assert.equal(page(f.close(next)).closed, true)
  const saved = f.engine.snapshot()
  assert.equal(saved.shared.flags['owned:2363'], 1)
  assert.equal(saved.attachments[`${NPC}#9`]!.counters.join(','), '0,254,255,0')
  const fresh = fixture(records),
    restore = fresh.engine.prepareRestore(saved)
  restore.commit()
  restore.flushEffects()
  const freshPage = page(fresh.talk())
  assert.equal(freshPage.options!.map(row => row.id).join(','), '3')
  assert.equal(fresh.engine.binding(`${NPC}#9`)!.counters.join(','), '0,254,255,0')
  assert.equal(page(fresh.close(freshPage)).closed, true)
  const rewind = f.engine.prepareRestore(initial)
  rewind.commit()
  rewind.flushEffects()
  const rewound = page(f.talk())
  assert.equal(rewound.options!.map(row => row.id).join(','), '2')
  assert.equal(f.engine.snapshot().shared.flags['owned:2363'], undefined)
  assert.equal(f.engine.binding(`${NPC}#9`)!.counters.join(','), '0,0,0,0')
  assert.equal(
    fresh.engine.snapshot().shared.flags['owned:2363'],
    1,
    'rewinding one world cannot change the restored world',
  )
  assert.equal(fresh.engine.binding(`${NPC}#9`)!.counters.join(','), '0,254,255,0')
  assert.equal(page(f.close(rewound)).closed, true)
})

test('offered pages belong to one socket and actor and reject forged or stale choices without effects', () => {
  const f = fixture([npc(1), pc(2, '', 're +3', 0)]),
    opened = page(f.talk()),
    state = f.engine.snapshot(),
    social = f.social()
  assert.equal(f.reply(opened, '2', f.foreignSocket).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.reply(opened, '2', f.socket, f.other).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.reply(opened, '999').code, 'INVALID_OPTION')
  assert.equal(f.conversations.talk(NPC, f.foreignSocket, f.other).code, 'CONVERSATION_BUSY')
  assert.equal(
    f.conversations.reply(
      { targetId: NPC, conversationId: opened.conversationId! + '-forged', optionId: '2' },
      f.socket,
      f.actor,
    ).code,
    'CONVERSATION_EXPIRED',
  )
  assert.deepEqual(f.engine.snapshot(), state)
  assert.deepEqual(f.social(), social)
  f.setRevision(2)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  f.conversations.recordRevision(2)
  f.setEpoch(2)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  f.setEpoch(1)
  f.actor.base.location.x++
  assert.equal(f.reply(opened).code, 'TARGET_CHANGED')
  assert.deepEqual(f.engine.snapshot(), state)
  assert.deepEqual(f.social(), social)
})

test('NPC effect faults discard opening script flags/shared/RNG/presentation and social drafts', () => {
  const f = fixture([npc(1, 'lf31 1, re +5, co'), pc(2)], {
    0: ctx => {
      ctx.shared.variable(0).value = 9
      ctx.game.random(0, 100)
      ctx.ui.message('Owned discarded')
      ctx.game.startDialogue(1)
      return api.flow.skipDefault()
    },
  })
  f.controls.rejectEffect = 'combat'
  const before = f.engine.snapshot(),
    social = f.social()
  assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.social(), social)
  assert.equal(f.conversations.active, null)
  assert.deepEqual(f.messages, [])
})

test('RunDefault without a dialogue page cannot commit staged LF/shared/RNG/Off or a private message', () => {
  const f = fixture(undefined, {
    0: ctx => {
      ctx.attachment.flag(31).value = 1
      ctx.shared.variable(0).value = 7
      ctx.game.random(0, 100)
      ctx.game.toggleOff(ctx.attachee!, true)
      ctx.ui.message('Owned discarded')
      return api.flow.runDefault()
    },
  })
  const before = f.engine.snapshot(),
    social = f.social()
  assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.social(), social)
  assert.equal(f.speaker.scriptOff, undefined)
  assert.deepEqual(f.messages, [])
  assert.equal(f.conversations.active, null)
})

test('negative SCR continuation shares LF/RNG/social transaction and receives fresh invocation locals', () => {
  const f = fixture([npc(1), pc(2, '', 'lf31 1, re +5', -11), npc(20, 're +2'), pc(21, 're 50')], {
    0: ctx => {
      ctx.localNumber(0).value = 91
      ctx.localObject(0).value = ctx.attachee
      ctx.game.startDialogue(1)
      return api.flow.skipDefault()
    },
    11: ctx => {
      assert.equal(ctx.localNumber(0).value, 0)
      assert.equal(ctx.localObject(0).value, null)
      assert.equal(ctx.attachment.flag(31).value, 1)
      assert.equal(ctx.attachee!.id, NPC)
      assert.equal(ctx.triggerer!.id, '0')
      assert.equal(ctx.playerObject!.id, '0')
      assert.equal(ctx.source.line, 11)
      ctx.attachment.counter(1).value++
      ctx.shared.variable(1).value = ctx.game.random(0, 100)
      ctx.ui.message('Owned continuation accepted')
      ctx.game.startDialogue(20)
      return api.flow.skipDefault()
    },
  })
  const first = page(f.talk()),
    before = f.engine.snapshot(),
    next = page(f.reply(first))
  assert.equal(next.nodeId, '20')
  assert.deepEqual(
    next.options!.map(row => row.id),
    ['21'],
  )
  assert.notEqual(next.conversationId, first.conversationId)
  assert.equal(f.social().reaction, 50)
  assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 0x80000000)
  assert.equal(f.engine.binding(`${NPC}#9`)!.counters[1], 1)
  assert.notEqual(f.engine.snapshot().rng, before.rng)
  assert.deepEqual(f.messages, ['Owned continuation accepted'])
  assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
})

test('negative SCR failure retains the original page and permits one later successful reply', () => {
  let fail = true
  const f = fixture([npc(1), pc(2, '', 'lf31 1, re +5', -11), npc(20), pc(21)], {
    11: ctx => {
      ctx.shared.variable(0).value++
      ctx.game.random(0, 100)
      ctx.ui.message('Owned once')
      if (fail) throw new Error('Owned negative fault')
      ctx.game.startDialogue(20)
      return api.flow.skipDefault()
    },
  })
  const first = page(f.talk()),
    before = f.engine.snapshot(),
    social = f.social(),
    active = f.conversations.active
  assert.equal(f.reply(first).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.social(), social)
  assert.strictEqual(f.conversations.active, active)
  assert.deepEqual(f.messages, [])
  fail = false
  assert.equal(page(f.reply(first)).nodeId, '20')
  assert.equal(f.social().reaction, 48)
  assert.equal(f.engine.snapshot().shared.variables['owned:0'], 1)
  assert.deepEqual(f.messages, ['Owned once'])
})

test('join success enters its source success line and wait/dismiss remain authoritative candidate effects', () => {
  const f = fixture([npc(1), pc(2, '', 'jo 0 20', 0), npc(20), pc(21, '', 'wa', 30), npc(30), pc(31, 'wa 1', 'lv', 0)])
  const first = page(f.talk()),
    joined = page(f.reply(first))
  assert.equal(joined.nodeId, '20')
  assert.equal(f.social().leader, '0')
  const waiting = page(f.reply(joined))
  assert.equal(waiting.nodeId, '30')
  assert.equal(f.social().waiting, true)
  assert.equal(f.social().leader, '0')
  assert.equal(page(f.reply(waiting)).closed, true)
  assert.equal(f.social().waiting, false)
  assert.equal(f.social().leader, null)
  assert.deepEqual(f.social().effects, ['join', 'wait', 'dismiss'])
})

test('dismissal before a negative SCR preserves candidate null leader in original following predicates', () => {
  const f = fixture([npc(1), pc(2, '', 'jo 0 20'), npc(20), pc(21, '', 'lv', -11), npc(30), pc(31)], {
    11: ctx => {
      assert.equal(f.conversations.leaderId(NPC), null, 'draft dismissal removed the retained leader')
      assert.equal(
        ctx.game.conditions.objFollowingPc(ctx.attachee, ctx.triggerer),
        false,
        'null draft result must not fall back to the committed leader',
      )
      ctx.game.startDialogue(30)
      return api.flow.skipDefault()
    },
  })
  const joined = page(f.reply(page(f.talk())))
  assert.equal(f.social().leader, '0')
  assert.equal(page(f.reply(joined)).nodeId, '30')
  assert.equal(f.social().leader, null)
})

test('capacity refusal uses source override and one generated acknowledgement before the ordinary continuation', () => {
  const f = fixture([npc(1), pc(2, '', 'jo 0 20', 30), npc(20), pc(21), npc(30), pc(31)])
  f.controls.admission = 'refused'
  const override = 'owned:2102'
  f.programs.set(override, program([npc(12026, '', 'Owned capacity override')], 2102))
  f.definitions.set(override, {
    id: override,
    name: 'Owned text override',
    realm: 'server',
    entryPoints: { 0: () => api.flow.skipDefault() },
  })
  f.engine.registerAttachment(`${NPC}#31`, { scriptId: override })
  const first = page(f.talk()),
    refused = page(f.reply(first))
  assert.equal(refused.text, 'Owned capacity override')
  assert.deepEqual(refused.options, [{ id: 'generated:acknowledge', text: 'Owned acknowledgement' }])
  assert.equal(f.social().leader, null)
  const acknowledged = page(f.reply(refused))
  assert.equal(acknowledged.nodeId, '30')
  assert.equal(f.social().leader, null)
  assert.deepEqual(f.social().effects, ['join'])
  assert.equal(f.reply(refused).code, 'CONVERSATION_EXPIRED')
})

test('zero eligible replies produces a generated close page without synthesizing a source option or repeating entry effects', () => {
  const f = fixture([npc(1, 'lf1 1, re +5'), pc(2, 'ch 20', 're +99')]),
    first = page(f.talk())
  assert.deepEqual(first.options, [{ id: 'generated:close', text: 'Owned close' }])
  assert.equal(f.social().reaction, 48)
  assert.equal(f.reply(first, '2').code, 'INVALID_OPTION')
  assert.equal(page(f.reply(first)).closed, true)
  assert.equal(f.social().reaction, 48)
  assert.deepEqual(f.social().effects, ['reaction-delta'])
  assert.equal(f.social().met, true)
})

test('late participant apply failure rolls back script/social/session and leaves an accepted page usable', () => {
  const f = fixture([npc(1), pc(2, '', 'lf31 1, re +5', 20), npc(20), pc(21)]),
    first = page(f.talk()),
    state = f.engine.snapshot(),
    social = f.social(),
    active = f.conversations.active
  f.controls.failApply = true
  assert.equal(f.reply(first).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), state)
  assert.deepEqual(f.social(), social)
  assert.strictEqual(f.conversations.active, active)
  assert.deepEqual(f.messages, [])
  f.controls.failApply = false
  assert.equal(page(f.reply(first)).nodeId, '20')
  assert.equal(f.social().reaction, 48)
})

test('publication errors do not undo committed membership or turn a successful page into a replayable fault', () => {
  const f = fixture([npc(1), pc(2, '', 'jo 0 20'), npc(20), pc(21)]),
    first = page(f.talk())
  f.controls.failPublication = true
  const accepted = page(f.reply(first))
  assert.equal(accepted.nodeId, '20')
  assert.equal(f.social().leader, '0')
  assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
  assert.ok(f.events.includes('publication.error'))
  assert.equal(f.conversations.active!.conversationId, accepted.conversationId)
})

test('explicit close and invalidation use the owning session and mark met exactly once', () => {
  const f = fixture(),
    first = page(f.talk())
  assert.equal(f.close(first, f.foreignSocket).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.conversations.invalidate(f.foreignSocket), false)
  assert.equal(f.social().met, false)
  assert.equal(f.conversations.invalidate(f.socket), true)
  assert.equal(f.social().met, true)
  assert.equal(f.social().closes, 1)
  assert.equal(f.conversations.invalidate(), false)
  assert.equal(f.close(first).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.social().closes, 1)
})

test('whole-world disposal revokes private offers after script teardown without starting another transaction', () => {
  const f = fixture(),
    first = page(f.talk()),
    state = f.engine.snapshot(),
    social = f.social()
  f.engine.dispose()
  f.conversations.dispose()
  assert.equal(f.conversations.active, null)
  assert.equal(f.conversations.targets.size, 0)
  assert.deepEqual(f.social(), social)
  assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.conversations.invalidate(), false)
  f.conversations.dispose()
  assert.deepEqual(f.social(), social)
  assert.equal(state.attachments[`${NPC}#9`]!.flags, 0)
})

// Owned source-service fixtures: actual OriginalConversations + ScriptEngine;
// geometry is an explicit typed host capability, not a source-world claim.
const clearTalkApproach = () => ({ targetBlocked: false, cost: 0, blockerPresent: false, blockerType: -1 })
function farTalkFixture(probe?: ConstructorParameters<typeof OriginalConversations>[0]['approachProbe']) {
  const f = fixture(undefined, {}, undefined, probe)
  f.actor.base.location.x = 0
  f.speaker.base.location.x = 8
  return f
}
function plannedTalk(f: ReturnType<typeof fixture>) {
  const value = f.conversations.prepare(NPC, f.actor)
  if (!('path' in value)) assert.fail(`${value.code}: ${value.message}`)
  return value
}
function arriveTalk(f: ReturnType<typeof fixture>, path: readonly (readonly [number, number])[]) {
  const endpoint = path.at(-1)!
  f.actor.base.location.x = endpoint[0]
  f.actor.base.location.y = endpoint[1]
}

test('already-near PC Talk preserves distance4 path1 without geometry or an approach marker', () => {
  const f = fixture()
  f.actor.base.location.x = 0
  f.speaker.base.location.x = 4
  f.map.pathFind.findPath = () => {
    throw Error('Immediate Talk must not plan a path')
  }
  const prepared = plannedTalk(f)
  assert.deepEqual(prepared.path, [[0, 2]])
  assert.equal(prepared.pending.originalTalkApproach, undefined)
  assert.equal(f.conversations.apply(prepared.pending, f.actor).code, undefined)
  assert.equal(f.events.length, 0)
  assert.equal(f.social().begins, 0)
})

test('distant Talk without native geometry refuses before planning instead of using distance4 fallback', () => {
  const f = farTalkFixture()
  let paths = 0
  f.map.pathFind.findPath = () => {
    paths++
    throw Error('Unsupported approach must not plan')
  }
  assert.equal(f.conversations.prepare(NPC, f.actor).code, 'ORIGINAL_TALK_APPROACH_UNSUPPORTED')
  assert.equal(paths, 0)
  assert.equal(f.events.length, 0)
  assert.equal(f.conversations.active, null)
})

test('distant Talk plans only Near1 endpoints without probes and requires actual lazy Near1 at arrival', () => {
  let calls = 0,
    actualActor: AuthorityEntity | undefined,
    actualTarget: AuthorityEntity | undefined
  const f = farTalkFixture((actor, target) => {
    calls++
    actualActor = actor
    actualTarget = target
    return clearTalkApproach()
  })
  const paths: [number, number][] = []
  f.map.pathFind.findPath = (from, to) => {
    paths.push([to.x, to.y])
    return [from, to]
  }
  const prepared = plannedTalk(f)
  assert.equal(prepared.pending.originalTalkApproach, true)
  assert.equal(paths.length, 9)
  assert.equal(
    paths.every(([x, y]) => Math.max(Math.abs(x - 8), Math.abs(y - 2)) <= 1),
    true,
  )
  assert.equal(calls, 0, 'No speculative endpoint invokes permission/Unlock')
  assert.deepEqual(prepared.path, [
    [0, 2],
    [7, 1],
  ])
  f.actor.base.location.x = 4
  assert.equal(f.conversations.apply(prepared.pending, f.actor).code, 'OUT_OF_RANGE')
  assert.equal(calls, 0, 'Distance4 immediate Talk cannot complete a marked Near1 child')
  arriveTalk(f, prepared.path)
  assert.equal(f.conversations.apply(prepared.pending, f.actor).code, undefined)
  assert.equal(calls, 1)
  assert.equal(actualActor === f.actor, true)
  assert.equal(actualTarget === f.speaker, true)
  assert.equal(f.events.length, 0)
  assert.equal(f.social().begins, 0, 'Approach does not silently issue Talk')
})

test('actual Talk arrival retains target-floor and first-Wall rejection while admitting a nonwall blocker', () => {
  let result = clearTalkApproach(),
    calls = 0
  const f = farTalkFixture(() => {
      calls++
      return result
    }),
    prepared = plannedTalk(f)
  arriveTalk(f, prepared.path)
  result = { ...result, targetBlocked: true }
  assert.equal(f.conversations.apply(prepared.pending, f.actor).code, 'OUT_OF_RANGE')
  result = { targetBlocked: false, cost: 1, blockerPresent: true, blockerType: 0 }
  assert.equal(f.conversations.apply(prepared.pending, f.actor).code, 'OUT_OF_RANGE')
  result = { ...result, cost: 50, blockerType: 16 }
  assert.equal(f.conversations.apply(prepared.pending, f.actor).code, undefined)
  assert.equal(calls, 3)
  assert.equal(f.conversations.active, null)
})

test('Talk rejects unavailable or moved targets before geometry and rechecks actor/target state after permission', () => {
  const mutations: ((f: ReturnType<typeof fixture>) => void)[] = [
    f => {
      f.speaker.scriptOff = true
    },
    f => {
      f.speaker.base.location.x++
    },
    f => {
      ;(f.map.entityManager.entities as typeof f.map.entityManager.entities & Map<string, unknown>).delete(f.speaker.id)
    },
    f => {
      f.conversations.targets.delete(NPC)
    },
  ]
  for (const mutate of mutations) {
    let calls = 0
    const f = farTalkFixture(() => {
        calls++
        return clearTalkApproach()
      }),
      prepared = plannedTalk(f)
    arriveTalk(f, prepared.path)
    mutate(f)
    assert.equal(f.conversations.apply(prepared.pending, f.actor).code, 'TARGET_CHANGED')
    assert.equal(calls, 0)
  }
  for (const mutate of [
    ...mutations,
    (f: ReturnType<typeof fixture>) => {
      f.actor.base.location.x++
    },
  ]) {
    let calls = 0
    const f = farTalkFixture(() => {
        calls++
        mutate(f)
        return clearTalkApproach()
      }),
      prepared = plannedTalk(f)
    arriveTalk(f, prepared.path)
    assert.equal(f.conversations.apply(prepared.pending, f.actor).code, 'TARGET_CHANGED')
    assert.equal(calls, 1)
    assert.equal(f.events.length, 0)
    assert.equal(f.conversations.active, null)
  }
})

test('unsupported or faulting actual Near geometry cannot complete Talk or open a source page', () => {
  const f = farTalkFixture(() => {
      throw Error('Owned unsupported portal permission')
    }),
    prepared = plannedTalk(f)
  arriveTalk(f, prepared.path)
  assert.throws(() => f.conversations.apply(prepared.pending, f.actor), /Owned unsupported portal permission/)
  assert.equal(f.conversations.active, null)
  assert.equal(f.social().begins, 0)
  assert.equal(f.events.length, 0)
})

// Real OriginalConversations + ScriptEngine + OriginalReaction. Other social
// facts remain this file's explicitly owned adapter, not a retail actor grant.
test('negative SCR closes the genuine temporary reaction slot in the same draft before a closing continuation', () => {
  let calls = 0
  const f = fixture(
    [npc(1), pc(2, '', 'lf1 1', -11)],
    {
      11: ctx => {
        calls++
        assert.equal(f.candidateInterlocutor(), null)
        assert.equal(f.currentInterlocutor(), '0', 'live reaction remains unchanged during preparation')
        assert.equal(f.engine.hasPendingDialogueRequests(f.latestScript()!), false)
        ctx.shared.variable(7).value++
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const opened = page(f.talk())
  assert.equal(f.currentInterlocutor(), '0')
  assert.throws(() => f.engine.hasPendingDialogueRequests(f.latestScript()!), /active draft/)
  const closed = page(f.reply(opened))
  assert.equal(closed.closed, true)
  assert.equal(calls, 1)
  assert.equal(f.conversations.active, null)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.social().closes, 1)
  assert.equal(f.social().met, true)
  assert.equal(f.engine.snapshot().shared.variables['owned:7'], 1)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.equal(calls, 1)
})

test('late closing-continuation failure restores the exact active page and genuine reaction memory before retry', () => {
  let calls = 0
  const f = fixture(
    [npc(1), pc(2, '', 'lf1 1', -11)],
    {
      11: ctx => {
        calls++
        assert.equal(f.candidateInterlocutor(), null)
        assert.equal(f.currentInterlocutor(), '0')
        ctx.shared.variable(7).value++
        ctx.game.random(0, 100)
        ctx.ui.message('Owned closing continuation')
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const opened = page(f.talk()),
    before = f.engine.snapshot(),
    reaction = f.reactionSnapshot(),
    social = f.social(),
    active = f.conversations.active
  f.controls.failApply = true
  assert.equal(f.reply(opened).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.reactionSnapshot(), reaction)
  assert.deepEqual(f.social(), social)
  assert.equal(f.currentInterlocutor(), '0')
  assert.equal(f.conversations.active === active, true)
  assert.deepEqual(f.messages, [])
  assert.equal(calls, 1)
  f.controls.failApply = false
  assert.equal(page(f.reply(opened)).closed, true)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.social().closes, 1)
  assert.equal(f.engine.snapshot().shared.variables['owned:7'], 1)
  assert.deepEqual(f.messages, ['Owned closing continuation'])
  assert.equal(calls, 2)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
})

test('negative SCR can reopen a replacement dialogue after closing the genuine old reaction slot exactly once', () => {
  let calls = 0
  const f = fixture(
    [npc(1), pc(2, '', '', -11), npc(20), pc(21)],
    {
      11: ctx => {
        calls++
        assert.equal(f.candidateInterlocutor(), null)
        assert.equal(f.currentInterlocutor(), '0')
        ctx.game.startDialogue(20)
        assert.equal(f.engine.hasPendingDialogueRequests(f.latestScript()!), true)
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const opened = page(f.talk()),
    next = page(f.reply(opened))
  assert.equal(next.closed, false)
  assert.equal(next.nodeId, '20')
  assert.notEqual(next.conversationId, opened.conversationId)
  assert.equal(calls, 1)
  assert.equal(f.currentInterlocutor(), '0')
  assert.equal(f.social().begins, 2)
  assert.equal(f.social().closes, 1)
  assert.equal(f.reactionSnapshot()!.npcs[0]!.slots[0]!.pcId, '0')
  assert.equal(
    f
      .reactionSnapshot()!
      .npcs[0]!.slots.slice(1)
      .some(slot => slot.pcId === '0'),
    true,
  )
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.equal(calls, 1)
  assert.equal(page(f.close(next)).closed, true)
  assert.equal(f.currentInterlocutor(), null)
  assert.equal(f.social().closes, 2)
})

test('Dialog9 SkipDefault can commit effects without creating reaction memory or a dialogue page', () => {
  let calls = 0
  const f = fixture(
    undefined,
    {
      0: ctx => {
        calls++
        assert.equal(f.candidateInterlocutor(), null)
        assert.equal(f.currentInterlocutor(), null)
        ctx.shared.variable(7).value++
        ctx.game.random(0, 100)
        ctx.ui.message('Owned interaction completed')
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const reaction = f.reactionSnapshot(),
    social = f.social(),
    before = f.engine.snapshot()
  const result = page(f.talk())
  assert.equal(result.closed, true)
  assert.equal(result.conversationId, undefined)
  assert.equal(result.text, undefined)
  assert.equal(f.conversations.active, null)
  assert.equal(f.currentInterlocutor(), null)
  assert.deepEqual(f.reactionSnapshot(), reaction)
  assert.deepEqual(f.social(), social)
  assert.equal(f.engine.snapshot().shared.variables['owned:7'], 1)
  assert.notEqual(f.engine.snapshot().rng, before.rng)
  assert.deepEqual(f.messages, ['Owned interaction completed'])
  assert.equal(f.events.includes('stage.begin'), false)
  assert.equal(f.events.includes('stage.close'), false)
  assert.equal(page(f.talk()).closed, true)
  assert.equal(calls, 2)
  assert.equal(f.engine.snapshot().shared.variables['owned:7'], 2)
  assert.deepEqual(f.reactionSnapshot(), reaction)
  assert.deepEqual(f.social(), social)
})

test('interaction-only Talk rolls back script effects, RNG and publication when a host participant fails', () => {
  const f = fixture(
    undefined,
    {
      0: ctx => {
        assert.equal(f.candidateInterlocutor(), null)
        ctx.shared.variable(7).value++
        ctx.game.random(0, 100)
        ctx.game.toggleOff(ctx.attachee!)
        ctx.ui.message('Owned interaction publication')
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const before = f.engine.snapshot(),
    reaction = f.reactionSnapshot(),
    social = f.social()
  f.controls.failApply = true
  assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.reactionSnapshot(), reaction)
  assert.deepEqual(f.social(), social)
  assert.equal(f.speaker.scriptOff, undefined)
  assert.equal(f.conversations.active, null)
  assert.deepEqual(f.messages, [])
  assert.equal(f.events.includes('stage.begin'), false)
  assert.equal(f.events.includes('stage.close'), false)
  f.controls.failApply = false
  assert.equal(page(f.talk()).closed, true)
  assert.equal(f.speaker.scriptOff, true)
  assert.equal(f.engine.snapshot().shared.variables['owned:7'], 1)
  assert.deepEqual(f.messages, ['Owned interaction publication'])
  assert.deepEqual(f.reactionSnapshot(), reaction)
})

test('a real Dialog request begins reaction only after the original Talk script returns', () => {
  const f = fixture(
    [npc(1, 're +2'), pc(2)],
    {
      0: ctx => {
        assert.equal(f.candidateInterlocutor(), null)
        assert.equal(f.social().begins, 0)
        f.events.push('owned.hook.before')
        ctx.game.startDialogue(1)
        assert.equal(f.candidateInterlocutor(), null)
        f.events.push('owned.hook.after')
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const opened = page(f.talk())
  assert.equal(opened.closed, false)
  assert.equal(f.currentInterlocutor(), f.actor.id)
  assert.equal(f.social().begins, 1)
  assert.equal(f.social().closes, 0)
  assert.ok(f.events.indexOf('owned.hook.after') < f.events.indexOf('stage.begin'))
  assert.ok(f.events.indexOf('stage.begin') < f.events.indexOf('stage.effect:reaction-delta'))
})

test('unimplemented RunDefault Talk routing faults and discards even an already requested Dialog page', () => {
  for (const requestDialogue of [false, true]) {
    const f = fixture(
      undefined,
      {
        0: ctx => {
          ctx.shared.variable(7).value++
          ctx.game.random(0, 100)
          ctx.ui.message('Owned default route')
          if (requestDialogue) ctx.game.startDialogue(1)
          return api.flow.runDefault()
        },
      },
      undefined,
      undefined,
      true,
    )
    const before = f.engine.snapshot(),
      reaction = f.reactionSnapshot(),
      social = f.social(),
      result = f.talk()
    assert.equal(result.code, 'ORIGINAL_DIALOGUE_FAULT')
    if ('message' in result) assert.match(result.message, /native default Talk routing/)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.reactionSnapshot(), reaction)
    assert.deepEqual(f.social(), social)
    assert.equal(f.conversations.active, null)
    assert.deepEqual(f.messages, [])
    assert.equal(f.events.includes('stage.begin'), false)
    assert.equal(f.events.includes('stage.close'), false)
  }
})

test('Talk admission preserves an existing page and reaction slot instead of closing it implicitly', () => {
  let calls = 0
  const f = fixture(
    undefined,
    {
      0: ctx => {
        calls++
        ctx.game.startDialogue(1)
        return api.flow.skipDefault()
      },
    },
    undefined,
    undefined,
    true,
  )
  const opened = page(f.talk()),
    before = f.engine.snapshot(),
    reaction = f.reactionSnapshot(),
    social = f.social(),
    active = f.conversations.active
  assert.equal(f.talk().code, 'CONVERSATION_BUSY')
  assert.equal(calls, 1)
  assert.equal(f.conversations.active === active, true)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.reactionSnapshot(), reaction)
  assert.deepEqual(f.social(), social)
  assert.equal(page(f.close(opened)).closed, true)
})
