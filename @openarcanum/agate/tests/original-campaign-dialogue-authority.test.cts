// SPDX-License-Identifier: GPL-3.0-or-later
// Owned source-format actors and dialogue through the real authority services.
import type * as Objects from '../../asset-converter/lib/src/maps/OriginalObject.cjs'
import type * as Converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cjs'
import type * as Runtime from '../dist-types/server/dialogue/OriginalSocialCatalog'
import type * as Syntax from '../dist-types/server/dialogue/OriginalDialogueSyntax'
import type { OriginalCampaignDefinition } from '../dist-types/server/dialogue/OriginalCampaignContent'
import type { OriginalCampaignHost } from '../dist-types/server/authority/OriginalCampaignState'
import type {
  OriginalConversationPage,
  OriginalConversationResult,
} from '../dist-types/server/authority/OriginalConversations'
import type { AuthorityEntity, AuthorityMap, Outcome } from '../dist-types/server/authority/AuthorityTypes'
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type { ScriptDefinition, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalMerchantFixture } = require('./fixtures/original-merchant.cts') as {
  originalMerchantFixture: import('./fixtures/original-merchant.cts').OwnedOriginalMerchantFixture
}
let objects: typeof Objects,
  converter: typeof Converter,
  runtime: typeof Runtime,
  State: typeof import('../dist-types/server/authority/OriginalConversationState').default,
  Campaign: typeof import('../dist-types/server/authority/OriginalCampaignState').default,
  Progression: typeof import('../dist-types/server/authority/CharacterProgression').default,
  Conversations: typeof import('../dist-types/server/authority/OriginalConversations').default,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default,
  FlagSet: typeof import('../dist-types/shared/Flags').default,
  api: typeof import('../dist-types/shared/scripting/ScriptApi'),
  syntax: typeof Syntax,
  textApi: typeof import('../dist-types/server/dialogue/OriginalDialogueText'),
  prepareWrites: typeof import('../dist-types/server/authority/InventoryOwnership').prepareExactWrites
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: [
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as runtime from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog.ts'",
        "export {default as State} from './@openarcanum/agate/src/server/authority/OriginalConversationState.ts'",
        "export {default as Campaign} from './@openarcanum/agate/src/server/authority/OriginalCampaignState.ts'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression.ts'",
        "export {default as Conversations} from './@openarcanum/agate/src/server/authority/OriginalConversations.ts'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts'",
        "export {default as FlagSet} from './@openarcanum/agate/src/shared/Flags.ts'",
        "export * as api from './@openarcanum/agate/src/shared/scripting/ScriptApi.ts'",
        "export * as syntax from './@openarcanum/agate/src/server/dialogue/OriginalDialogueSyntax.ts'",
        "export * as textApi from './@openarcanum/agate/src/server/dialogue/OriginalDialogueText.ts'",
        "export {prepareExactWrites as prepareWrites} from './@openarcanum/agate/src/server/authority/InventoryOwnership.ts'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-campaign-dialogue-authority.ts',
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
    objects,
    converter,
    runtime,
    State,
    Campaign,
    Progression,
    Conversations,
    Engine,
    FlagSet,
    api,
    syntax,
    textApi,
    prepareWrites,
  } = compiled.exports)
})
const SCRIPT = 'owned:123',
  located = (id: number) => ({ offset: id * 20, line: id + 1, column: 1 })
const npc = (id: number, effects = ''): Syntax.OriginalDialogueInputRecord => ({
  kind: 'npc',
  id,
  iq: 0,
  text: 'Owned campaign speaker',
  femaleText: 'Owned speaker',
  speechIdText: '',
  effects,
  target: 0,
  source: located(id),
})
const pc = (id: number, conditions = '', effects = '', target = 0): Syntax.OriginalDialogueInputRecord => ({
  kind: 'pc',
  id,
  iq: 1,
  gender: null,
  text: 'Owned response',
  conditions,
  effects,
  target,
  source: located(id),
})
type TechnologySource = {
  readonly cells?: readonly { readonly slot: number; readonly value: number }[] | null
  readonly skillRules?: boolean
}
function socialSource(withUntargetedNpc = false, technology?: TechnologySource) {
  // Reuse the owned original-format construction helpers, with a normal
  // reviewed ordinary NPC rather than introducing a merchant birth shortcut.
  const h = originalMerchantFixture({ objects, converter, runtime }),
    baselinePlayer = h.fixture().player,
    player =
      technology && Object.hasOwn(technology, 'cells')
        ? objects.parseOriginalObject(
            objects.encodeOriginalObject({
              ...baselinePlayer,
              fields: {
                ...baselinePlayer.fields,
                CRITTER_TECH_SKILL_IDX: technology.cells === null ? null : h.sparse(4, technology.cells!),
              },
            }),
            { storage: 'prototype', sourceEntry: baselinePlayer.sourceEntry },
          )
        : baselinePlayer
  const stats = [10, 10, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2100, 100, 0, 0, 0, 0, 0, 20, 1, 7]
  const packed = h.object(16, 'prototype', {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    CRITTER_STAT_BASE_IDX: h.integers(stats),
    CRITTER_BASIC_SKILL_IDX: h.integers(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: h.integers(Array(4).fill(0)),
    CRITTER_FLAGS: 0x08000000,
    CRITTER_EFFECTS_IDX: h.integers([82, 71]),
    CRITTER_EFFECT_CAUSE_IDX: h.integers([2, 0]),
    NAME: 300,
    DESCRIPTION: 400,
    NPC_FLAGS: 2,
    NPC_AI_DATA: 31,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 7,
    NPC_WAIT: 2,
  })
  const prototype = objects.parseOriginalObject(
    objects.encodeOriginalObject({ ...packed, prototype: 17256, serializedId: h.id('prototype', 17256) }),
    { storage: 'prototype', sourceEntry: 'owned/speaker.pro' },
  )
  const mob = h.object(16, 'mobile', { LOCATION: { kind: 'int64', low: 2, high: 3 } })
  const mobile = objects.parseOriginalObject(
    objects.encodeOriginalObject({ ...mob, prototype: 17256, prototypeId: h.id('prototype', 17256) }),
    { storage: 'mobile', sourceEntry: 'owned/speaker.mob' },
  )
  const untargetedId = `Owned/Sector/0/0/Npc/${h.OUTSIDE}.json`
  const other = h.object(16, 'mobile', { LOCATION: { kind: 'int64', low: 4, high: 3 } }, h.OUTSIDE)
  const untargeted = objects.parseOriginalObject(
    objects.encodeOriginalObject({ ...other, prototype: 17256, prototypeId: h.id('prototype', 17256) }),
    { storage: 'mobile', sourceEntry: 'owned/untargeted.mob' },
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
      sourcePath: h.npcPath,
      mapId: 'Owned',
      type: 'Npc',
      prototype: 17256,
      role: 'source',
      originalId: mobile.serializedId,
    },
    ...(withUntargetedNpc
      ? [
          {
            sourcePath: untargetedId,
            mapId: 'Owned',
            type: 'Npc' as const,
            prototype: 17256,
            role: 'source' as const,
            originalId: untargeted.serializedId,
          },
        ]
      : []),
  ]
  const output = converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-campaign-social',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player },
      { sourcePath: h.npcPath, mapId: 'Owned', record: mobile, prototype },
      ...(withUntargetedNpc ? [{ sourcePath: untargetedId, mapId: 'Owned', record: untargeted, prototype }] : []),
    ],
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}'),
    },
    effectRules: {
      sourceEntry: 'owned/effect.mes',
      bytes: Buffer.from('{64}{}\n{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{82}{st +1, in -1}'),
    },
  })
  return {
    id: h.npcPath,
    guid: h.NPC,
    untargetedId,
    untargetedGuid: h.OUTSIDE,
    catalog: runtime.readOriginalSocialCatalog(
      output.bytes,
      output.descriptor,
      registry.map(({ originalId, ...row }) => row),
    ),
  }
}
function fixture(
  records: readonly Syntax.OriginalDialogueInputRecord[],
  withCampaign = true,
  withUntargetedNpc = false,
  technology?: TechnologySource,
  nativeAlignment = false,
) {
  const source = socialSource(withUntargetedNpc, technology),
    entities = new Map<string, AuthorityEntity>(),
    map = {
      id: 'Owned',
      width: 1,
      height: 1,
      entityManager: { entities },
      getTile: () => ({ type: 'Ground' }),
    } as unknown as AuthorityMap
  const inventory = () => ({ inventory: [], inventoryIndex: 0, inventorySource: 0, flags: new FlagSet() })
  const player = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, flags: new FlagSet(), location: { x: 2, y: 2 } },
    critter: { ...inventory(), progressionSupported: true },
    visual: { getCurrent: () => ({ armor: 'Underwear' }) },
  } as unknown as AuthorityEntity
  const npcFlags = new FlagSet()
  npcFlags.add('WaypointsDay')
  const speaker = {
    id: source.guid,
    sourcePath: source.id,
    map,
    base: { type: 'Npc', prototype: 17256, flags: new FlagSet(), location: { x: 3, y: 2 } },
    critter: inventory(),
    npc: { flags: npcFlags },
  } as unknown as AuthorityEntity
  entities.set(player.id, player)
  entities.set(speaker.id, speaker)
  if (withUntargetedNpc)
    entities.set(source.untargetedGuid, {
      id: source.untargetedGuid,
      sourcePath: source.untargetedId,
      map,
      base: { type: 'Npc', prototype: 17256, flags: new FlagSet(), location: { x: 4, y: 3 } },
      critter: inventory(),
      npc: { flags: new FlagSet() },
    } as unknown as AuthorityEntity)
  const attributes = {
    strength: 8,
    dexterity: 8,
    constitution: 8,
    beauty: 8,
    intelligence: 8,
    perception: 8,
    willpower: 8,
    charisma: 8,
  }
  const progression = new Progression(
    player as any,
    {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes },
    },
    null,
    technology?.skillRules
      ? {
          format: 'openarcanum-character-skills',
          version: 1,
          profile: 'original-skill-points-v1',
          actorId: '16086.json',
          baseline: { points: Array(16).fill(0), technologyPoints: 0 },
        }
      : null,
  )
  progression.bindQuests(new Map())
  progression.bindEncounters({}, () => [])
  const definition: OriginalCampaignDefinition = {
    contentIdentity: 'a'.repeat(64),
    statePolicy: 'world-module-shared-v1',
    difficulty: 1,
    storyState: 0,
    players: [{ id: '0', alignment: 0, skills: Array(12).fill(0) }],
    quests: [
      { id: 1000, experience: 2100, alignmentAdjustment: 0 },
      { id: 1001, experience: 2500, alignmentAdjustment: 5 },
      { id: 1002, experience: 100, alignmentAdjustment: -10 },
    ],
    rumorIds: [1000],
    areas: [
      { id: 0, flags: 0 },
      { id: 1, flags: 0 },
    ],
  }
  const campaign = new Campaign(definition),
    notifications: unknown[] = [],
    messages: string[] = [],
    effectiveReads: number[] = []
  if (withCampaign)
    progression.bindOriginalQuests(Object.fromEntries(definition.quests.map(q => [q.id, q.experience])), () =>
      campaign.rewardedQuestIds('0'),
    )
  let conversations: InstanceType<typeof Conversations>,
    engine: InstanceType<typeof Engine>,
    lateFault = false
  const services: Omit<OriginalCampaignHost, 'reaction' | 'adjustReaction'> = {
    dateTime: () => ({ days: 7, milliseconds: 25 }),
    awardQuestExperience(id, questId, amount, completed, script) {
      assert.equal(id, '0')
      assert.equal(amount, definition.quests.find(q => q.id === questId)!.experience)
      progression.stageOriginalQuestAwards(script, [questId], completed)
    },
    adjustAlignment(id, previous, delta, script) {
      assert.equal(id, '0')
      return nativeAlignment
        ? world.adjustCampaignAlignment(id, previous, delta, script)
        : Math.max(-1000, Math.min(1000, previous + delta))
    },
    effectiveBasicSkill(id, _skill, packed, script) {
      assert.equal(id, '0')
      assert.equal(packed & 0x3f, 0, 'this source fixture invests no skill points')
      effectiveReads.push(progression.stateForDraft(script)!.level)
      return 0
    },
    trainingChanged() {
      assert.fail('zero invested source skill cannot gain training')
    },
    notify(notification, script) {
      script.enlist({
        apply() {
          notifications.push(notification)
        },
        rollback() {
          assert.strictEqual(notifications.pop(), notification)
        },
      })
    },
  }
  const world = new State({
    map,
    player,
    catalog: source.catalog,
    progression,
    targetIds: [source.id],
    clockMs: () => engine.clockMs,
    areaId: () => 1,
    npcName: () => 'Owned campaign speaker',
    inventoryNames: () => [],
    prepareFollowers: () => [],
    ...(withCampaign ? { campaign, campaignServices: services } : {}),
  })
  const definitionScript: ScriptDefinition = {
    id: SCRIPT,
    name: 'Owned campaign dialogue',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        ctx.shared.variable(0).value++
        ctx.game.random(1, 100)
        ctx.ui.message('Owned prepared message')
        ctx.game.startDialogue(1)
        return api.flow.skipDefault()
      },
    },
  }
  engine = new Engine({
    host: {
      getObject: id => {
        const object = id === source.id ? speaker : entities.get(id)
        return object ? { id, type: object.base.type, prototype: object.base.prototype } : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      prepareDialogues: (requests, script) => conversations.prepareDialogues(requests, script!),
      finalizeDraft: script => {
        world.finalizeDraft(script)
        campaign.finalizeDraft(script)
        progression.finalizeDraft(script)
      },
      emitPresentation: effect => {
        assert.ok(effect.type === 'message')
        messages.push(effect.text)
      },
    },
    seed: 22,
    resolver: {
      contentIdentity: 'owned-campaign-dialogue-authority',
      resolve: id => (id === SCRIPT ? definitionScript : undefined),
    },
  })
  if (nativeAlignment) world.bindScriptEngine(engine)
  engine.registerAttachment(`${source.id}#9`, { scriptId: SCRIPT })
  const program = syntax.compileOriginalDialogue({
    format: 'openarcanum-original-dialogue',
    version: 1,
    id: 123,
    sourceEntry: 'owned/campaign.dlg',
    sourceProfile: 'owned-campaign-dialogue',
    sha256: 'b'.repeat(64),
    records,
  })
  const text = textApi.createOriginalDialogueTextResolver({
    format: 'openarcanum-original-dialogue-text',
    version: 1,
    sourceProfile: 'owned-campaign-dialogue',
    mes: [
      {
        sourceEntry: 'mes/gd_pc2m.mes',
        sha256: 'c'.repeat(64),
        entries: [
          { id: 400, text: 'Owned close' },
          { id: 600, text: 'Owned acknowledge' },
        ],
      },
    ],
  })
  conversations = new Conversations({
    map,
    scripts: { engine } as AuthorityScripts,
    world: {
      ...world,
      leaderId: id => world.leaderId(id),
      isJilted: id => world.isJilted(id),
      draft: (actor, script) => {
        const actual = world.draft(actor, script)
        return {
          ...actual,
          prepare() {
            const participants = actual.prepare()
            return lateFault
              ? [
                  ...participants,
                  {
                    apply() {
                      throw new Error('Owned late campaign dialogue failure')
                    },
                    rollback() {},
                  },
                ]
              : participants
          },
        }
      },
    },
    definitions: [{ id: source.id, label: 'Owned campaign speaker', scriptId: SCRIPT }],
    programs: new Map([[SCRIPT, program]]),
    text,
    mapEpoch: () => 1,
    mutationRevision: () => 1,
  })
  const socket = {},
    talk = () => conversations.talk(source.id, socket, player)
  const reply = (page: OriginalConversationPage, optionId = page.options![0]!.id) =>
    conversations.reply({ targetId: source.id, conversationId: page.conversationId!, optionId }, socket, player)
  return {
    ...source,
    world,
    campaign,
    progression,
    engine,
    conversations,
    player,
    speaker,
    notifications,
    messages,
    effectiveReads,
    talk,
    reply,
    get lateFault() {
      return lateFault
    },
    set lateFault(value: boolean) {
      lateFault = value
    },
    direct(action: (social: ReturnType<InstanceType<typeof State>['draft']>, script: ScriptTransactionDraft) => void) {
      return engine.prepareDraft(script => {
        const social = world.draft(player, script)
        action(social, script)
        for (const participant of social.prepare()) script.enlist(participant)
      })
    },
  }
}
function page(outcome: Outcome<{ result: OriginalConversationResult; changed: true }>): OriginalConversationPage {
  if (!('result' in outcome)) assert.fail(`${outcome.code}: ${outcome.message}`)
  if (outcome.result.kind !== 'conversation') assert.fail('Expected a conversation page')
  return outcome.result
}

test('native current interlocutor reads pending begin and close rather than live reaction slot0', () => {
  const f = fixture([npc(1), pc(2)])
  f.world.bindScriptEngine(f.engine)
  const opening = f.engine.prepareDraft(script => {
    assert.equal(f.world.currentInterlocutor(f.id, script), null)
    f.world.draft(f.player, script).begin(f.id)
    assert.equal(f.world.currentInterlocutor(f.id, script), '0')
    assert.equal(f.world.reaction.current(f.id), null)
  })
  opening.commit()
  opening.flushEffects()
  assert.equal(f.world.reaction.current(f.id), '0')
  const before = f.world.snapshot()
  const closing = f.engine.prepareDraft(script => {
    f.world.draft(f.player, script).close(f.id)
    assert.equal(f.world.currentInterlocutor(f.id, script), null)
    assert.equal(f.world.reaction.current(f.id), '0')
  })
  closing.commit()
  assert.equal(f.world.reaction.current(f.id), null)
  closing.rollback()
  assert.deepEqual(f.world.snapshot(), before)
  const retry = f.engine.prepareDraft(script => {
    f.world.draft(f.player, script).close(f.id)
    assert.equal(f.world.currentInterlocutor(f.id, script), null)
  })
  retry.commit()
  retry.flushEffects()
  assert.equal(f.world.reaction.current(f.id), null)
  assert.equal(f.world.reaction.met(f.id, '0'), true)
})

test('late departure failure restores the current interlocutor and poisons no later draft', () => {
  const f = fixture([npc(1), pc(2)])
  f.world.bindScriptEngine(f.engine)
  const opening = f.engine.prepareDraft(script => f.world.draft(f.player, script).begin(f.id))
  opening.commit()
  opening.flushEffects()
  const before = f.world.snapshot(),
    scriptBefore = f.engine.snapshot()
  const closing = f.engine.prepareDraft(script => {
    f.world.draft(f.player, script).close(f.id)
    assert.equal(f.world.currentInterlocutor(f.id, script), null)
    script.enlist({
      apply() {
        throw Error('Owned departure failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => closing.commit(), /Owned departure failure/)
  assert.deepEqual(f.world.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
  const read = f.engine.prepareDraft(script => assert.equal(f.world.currentInterlocutor(f.id, script), '0'))
  read.commit()
  read.flushEffects()
  assert.equal(f.world.reaction.current(f.id), '0')
})

test('current interlocutor requires its bound active draft and current registered source identity', () => {
  const f = fixture([npc(1), pc(2)]),
    foreign = fixture([npc(1), pc(2)])
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        f.world.currentInterlocutor(f.id, script)
      }),
    /bound script engine/,
  )
  f.world.bindScriptEngine(f.engine)
  const before = f.world.snapshot()
  assert.throws(
    () =>
      foreign.engine.prepareDraft(script => {
        f.world.currentInterlocutor(f.id, script)
      }),
    /draft|engine/i,
  )
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        f.world.currentInterlocutor('unknown', script)
      }),
    /registered instance/,
  )
  let expired: ScriptTransactionDraft | undefined
  const read = f.engine.prepareDraft(script => {
    expired = script
    assert.equal(f.world.currentInterlocutor(f.id, script), null)
  })
  assert.throws(() => f.world.currentInterlocutor(f.id, expired!), /draft/i)
  read.rollback()
  const entities = f.player.map.entityManager.entities,
    original = entities.get(f.speaker.id)!
  ;(entities as typeof entities & Map<string, unknown>).delete(f.speaker.id)
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        f.world.currentInterlocutor(f.id, script)
      }),
    /registered instance/,
  )
  ;(entities as typeof entities & Map<string, unknown>).set(f.speaker.id, original)
  assert.deepEqual(f.world.snapshot(), before)
})

test('current interlocutor reads an untargeted source NPC without granting dialogue or stat admission', () => {
  const f = fixture([npc(1), pc(2)], true, true)
  f.world.bindScriptEngine(f.engine)
  const read = f.engine.prepareDraft(script => {
    assert.equal(f.world.currentInterlocutor(f.untargetedId, script), null)
    assert.equal(f.world.currentInterlocutor('0', script), null)
  })
  read.commit()
  read.flushEffects()
  assert.throws(
    () => f.engine.prepareDraft(script => f.world.draft(f.player, script).begin(f.untargetedId)),
    /unreviewed target/,
  )
})

test('native SCR quest giver uses the same pending social reaction and campaign/progression transaction', () => {
  const f = fixture([npc(1), pc(2)])
  f.world.bindScriptEngine(f.engine)
  const campaign = f.campaign.snapshot(),
    social = f.world.snapshot(),
    history = f.progression.state!.history
  const transaction = f.engine.prepareDraft(script => {
    const pending = f.world.draft(f.player, script),
      initialReaction = pending.facts(f.id, 0).reaction!
    f.world.advanceScriptQuest('0', 1000, 2, f.id, script)
    assert.equal(f.campaign.questState('0', 1000, script), 2)
    assert.equal(pending.facts(f.id, 0).reaction, Math.max(41, initialReaction))
    f.world.advanceScriptQuest('0', 1000, 4, f.id, script)
    assert.equal(pending.facts(f.id, 0).reaction, Math.max(41, initialReaction) + 10)
    assert.equal(f.progression.stateForDraft(script)!.experiencePoints, 2100)
  })
  assert.deepEqual(f.campaign.snapshot(), campaign)
  assert.deepEqual(f.world.snapshot(), social)
  transaction.commit()
  assert.equal(f.campaign.questState('0', 1000), 4)
  assert.equal(f.progression.state!.experiencePoints, 2100)
  transaction.rollback()
  assert.deepEqual(f.campaign.snapshot(), campaign)
  assert.deepEqual(f.world.snapshot(), social)
  assert.strictEqual(f.progression.state!.history, history)
  assert.deepEqual(f.notifications, [])
})

test('native SCR quest late failure rolls back giver reaction, quest reward, journal and shared state together', () => {
  const f = fixture([npc(1), pc(2)])
  f.world.bindScriptEngine(f.engine)
  const campaign = f.campaign.snapshot(),
    social = f.world.snapshot(),
    scriptState = f.engine.snapshot(),
    history = f.progression.state!.history
  const transaction = f.engine.prepareDraft(script => {
    f.world.advanceScriptQuest('0', 1000, 4, f.id, script)
    script.setSharedFlag('owned', 5, 1)
    script.enlist({
      apply() {
        throw Error('Owned native quest late failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => transaction.commit(), /Owned native quest late failure/)
  assert.deepEqual(f.campaign.snapshot(), campaign)
  assert.deepEqual(f.world.snapshot(), social)
  assert.deepEqual(f.engine.snapshot(), scriptState)
  assert.strictEqual(f.progression.state!.history, history)
  assert.deepEqual(f.notifications, [])
})

test('native SCR quest refuses unbound, foreign or expired drafts and an unreviewed giver without candidate leakage', () => {
  const f = fixture([npc(1), pc(2)]),
    foreign = fixture([npc(1), pc(2)])
  assert.throws(
    () => f.engine.prepareDraft(script => f.world.advanceScriptQuest('0', 1000, 4, f.id, script)),
    /bound PC and engine/,
  )
  f.world.bindScriptEngine(f.engine)
  const campaign = f.campaign.snapshot(),
    social = f.world.snapshot()
  assert.throws(
    () => foreign.engine.prepareDraft(script => f.world.advanceScriptQuest('0', 1000, 4, f.id, script)),
    /draft|engine/i,
  )
  assert.throws(
    () => f.engine.prepareDraft(script => f.world.advanceScriptQuest('0', 1000, 4, 'unreviewed-giver', script)),
    /unreviewed target/,
  )
  let expired: ScriptTransactionDraft | undefined
  f.engine.prepareDraft(script => {
    expired = script
  })
  assert.throws(() => f.world.advanceScriptQuest('0', 1000, 4, f.id, expired!), /draft/i)
  assert.deepEqual(f.campaign.snapshot(), campaign)
  assert.deepEqual(f.world.snapshot(), social)
  assert.equal(f.progression.state!.experiencePoints, 0)
  assert.deepEqual(f.notifications, [])
})

test('actual campaign entry effects update quest, XP, giver reaction and offered gates in one source turn', () => {
  const f = fixture([npc(1, 're -10, qu1000 2, qu1000 4'), pc(2, 'qu1000 4, re51'), pc(3, 'qu1000 0'), pc(4, 're -50')])
  const opened = page(f.talk())
  assert.deepEqual(
    opened.options!.map(row => row.id),
    ['2'],
  )
  assert.equal(f.campaign.questState('0', 1000), 4)
  assert.equal(f.campaign.questState(null, 1000), 4)
  assert.equal(f.progression.state!.experiencePoints, 2100)
  assert.equal(f.progression.state!.level, 2)
  assert.deepEqual(f.progression.state!.history, [{ kind: 'original-quest', questId: 1000 }])
  assert.ok(f.effectiveReads.includes(2), 'response facts read staged XP-derived level before progression applies')
  assert.equal(f.world.reaction.met(f.id, '0'), false)
  assert.deepEqual(f.messages, ['Owned prepared message'])
  assert.deepEqual(
    f.notifications.map(value => (value as { completed: boolean }).completed),
    [false, true],
  )
  assert.equal(page(f.reply(opened)).closed, true)
  assert.equal(f.world.reaction.met(f.id, '0'), true)
  assert.equal(f.reply(opened).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.progression.state!.experiencePoints, 2100)
})

test('multiple quest awards and alignment share one draft and later facts see current level/history', () => {
  const f = fixture([npc(1, 'qu1000 4, qu1001 4'), pc(2, 'qu1000 4, qu1001 4, re63')])
  assert.deepEqual(
    page(f.talk()).options!.map(row => row.id),
    ['2'],
  )
  assert.equal(f.progression.state!.experiencePoints, 4600)
  assert.equal(f.progression.state!.level, 3)
  assert.deepEqual(f.progression.state!.history, [
    { kind: 'original-quest', questId: 1000 },
    { kind: 'original-quest', questId: 1001 },
  ])
  assert.equal(f.campaign.player('0').alignment, 5)
  assert.ok(f.effectiveReads.includes(3))
})

test('story, rumor, area and refused TR remain current source facts without inventing skill points or training', () => {
  const f = fixture([npc(1, 'ss3, ru1000, mm1, tr10 1'), pc(2, 'ss3, ss-3, tr10 -0, sk10 -0'), pc(3, 'tr10 1')])
  assert.deepEqual(
    page(f.talk()).options!.map(row => row.id),
    ['2'],
  )
  assert.equal(f.campaign.storyState(), 3)
  assert.equal(f.campaign.knowsRumor('0', 1000), true)
  assert.equal(f.campaign.areaKnown('0', 1), true)
  assert.equal(f.campaign.skillTraining('0', 10), 0)
  assert.equal(f.campaign.player('0').skills[10], 0)
  assert.deepEqual(f.notifications, [{ kind: 'area', playerId: '0', areaId: 1 }])
  assert.equal(f.progression.state!.experiencePoints, 0)
})

test('same-draft campaign reads compose through real social draft and rollback exact live state', () => {
  const f = fixture([npc(1), pc(2)]),
    campaign = f.campaign.snapshot(),
    social = f.world.snapshot(),
    progression = f.progression.state!.history
  const diagnostic = {
    dialogueId: 123,
    sourceEntry: 'owned/campaign.dlg',
    sourceProfile: 'owned-campaign-dialogue',
    sourceSha256: 'b'.repeat(64),
    recordId: 1,
    source: located(1),
    fieldIndex: 6,
    fieldOffset: 0,
  }
  const prepared = f.direct((draft, script) => {
    draft.begin(f.id)
    draft.effect(f.id, { kind: 'set-quest-state', questId: 1000, state: 4, diagnostic })
    draft.effect(f.id, { kind: 'set-story-state', value: 8, diagnostic })
    assert.equal(draft.facts(f.id, 0).questStates![1000], 4)
    assert.equal(draft.facts(f.id, 0).storyState, 8)
    assert.equal(draft.facts(f.id, 0).reaction, 53)
    assert.equal(f.progression.stateForDraft(script)!.level, 2)
  })
  assert.strictEqual(f.campaign.snapshot(), campaign)
  assert.strictEqual(f.progression.state!.history, progression)
  prepared.commit()
  prepared.rollback()
  assert.strictEqual(f.campaign.snapshot(), campaign)
  assert.deepEqual(f.world.snapshot(), social)
  assert.strictEqual(f.progression.state!.history, progression)
})

test('unbound native gift or money after campaign writes rejects opening with no shared, private, RNG, XP or social leakage', () => {
  for (const unsupported of ['in9007', '$$-10', '$$10']) {
    const f = fixture([npc(1, `lf31 1, qu1000 4, ss8, ru1000, mm1, ${unsupported}`), pc(2)]),
      campaign = f.campaign.snapshot(),
      social = f.world.snapshot(),
      script = f.engine.snapshot(),
      progression = f.progression.state!.history
    const result = f.talk()
    assert.equal(result.code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.match(
      result.message!,
      unsupported === 'in9007' ? /row1 native item gift is unavailable/ : /row1 native dialogue money is unavailable/,
    )
    assert.strictEqual(f.campaign.snapshot(), campaign)
    assert.deepEqual(f.world.snapshot(), social)
    assert.deepEqual(f.engine.snapshot(), script)
    assert.strictEqual(f.progression.state!.history, progression)
    assert.equal(f.progression.state!.experiencePoints, 0)
    assert.deepEqual(f.notifications, [])
    assert.deepEqual(f.messages, [])
    assert.equal(f.conversations.active, null)
  }
})

test('unsupported reply preserves the exact offered page while rolling back all earlier campaign effects', () => {
  const f = fixture([npc(1), pc(2, '', 'qu1000 4, ss9, in9007'), pc(3)]),
    offered = page(f.talk()),
    active = f.conversations.active,
    campaign = f.campaign.snapshot(),
    social = f.world.snapshot(),
    script = f.engine.snapshot()
  assert.equal(f.reply(offered, '2').code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.strictEqual(f.conversations.active, active)
  assert.strictEqual(f.campaign.snapshot(), campaign)
  assert.deepEqual(f.world.snapshot(), social)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.equal(f.progression.state!.experiencePoints, 0)
  assert.deepEqual(f.notifications, [])
  assert.equal(page(f.reply(offered, '3')).closed, true)
})

test('late social participant failure rolls back campaign, progression, notifications, script and conversation together', () => {
  const f = fixture([npc(1), pc(2, '', 'qu1000 4, ss9, ru1000, mm1', 10), npc(10), pc(11)]),
    offered = page(f.talk()),
    active = f.conversations.active,
    campaign = f.campaign.snapshot(),
    social = f.world.snapshot(),
    script = f.engine.snapshot(),
    history = f.progression.state!.history
  f.lateFault = true
  assert.equal(f.reply(offered).code, 'ORIGINAL_DIALOGUE_FAULT')
  assert.strictEqual(f.campaign.snapshot(), campaign)
  assert.deepEqual(f.world.snapshot(), social)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.strictEqual(f.progression.state!.history, history)
  assert.equal(f.progression.state!.experiencePoints, 0)
  assert.deepEqual(f.notifications, [])
  assert.strictEqual(f.conversations.active, active)
  f.lateFault = false
  assert.equal(page(f.reply(offered)).nodeId, '10')
  assert.equal(f.progression.state!.experiencePoints, 2100)
})

test('campaign opt-in is required even though full source syntax compiles; absent host never fabricates facts or effects', () => {
  for (const records of [
    [npc(1, 'ss2'), pc(2)],
    [npc(1), pc(2, 'qu1000 0')],
  ]) {
    const f = fixture(records, false),
      state = f.world.snapshot(),
      script = f.engine.snapshot()
    assert.equal(f.talk().code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.deepEqual(f.world.snapshot(), state)
    assert.deepEqual(f.engine.snapshot(), script)
    assert.equal(f.progression.state!.experiencePoints, 0)
    assert.equal(f.campaign.storyState(), 0)
  }
})

test('dialogue TR facts preserve native technology IDs and zero-fill actual null empty and absent Source cells', () => {
  for (const cells of [null, [], [{ slot: 0, value: 0x40 }]] as const) {
    const f = fixture([npc(1), pc(2)], true, false, { cells }),
      campaign = f.campaign.snapshot(),
      scripts = f.engine.snapshot()
    const read = f.direct(social => {
      const tiers = social.facts(f.id, 0).skillTraining!
      assert.deepEqual(
        Object.keys(tiers).map(Number),
        Array.from({ length: 16 }, (_, id) => id),
      )
      assert.deepEqual([tiers[12], tiers[13], tiers[14], tiers[15]], [cells?.length ? 1 : 0, 0, 0, 0])
      assert.equal(Object.isFrozen(tiers), true)
      assert.equal(f.campaign.player('0').skills.length, 12)
    })
    read.rollback()
    assert.deepEqual(f.campaign.snapshot(), campaign)
    assert.deepEqual(f.engine.snapshot(), scripts)
  }
  const f = fixture([npc(1), pc(2)], true, false, {
    cells: [
      { slot: 0, value: 0x41 },
      { slot: 1, value: 0x80000080 | 0 },
      { slot: 2, value: 0x400000c5 },
      { slot: 3, value: 63 },
    ],
  })
  const read = f.direct(social => {
    const tiers = social.facts(f.id, 0).skillTraining!
    assert.deepEqual([tiers[12], tiers[13], tiers[14], tiers[15]], [1, 2, 3, 0])
    assert.deepEqual(
      Array.from({ length: 12 }, (_, id) => tiers[id]),
      Array(12).fill(0),
    )
  })
  read.rollback()
})

test('a genuine canonical Firearms point purchase changes low bits but never the Source technology training tier', () => {
  const f = fixture([npc(1), pc(2)], true, false, { cells: [{ slot: 1, value: 0x80 }], skillRules: true }),
    campaign = f.campaign.snapshot(),
    before = structuredClone(f.progression.state!)
  const initial = f.direct(social => {
    assert.equal(social.facts(f.id, 0).skillTraining![13], 2)
    assert.equal(f.progression.stateForDraft()!.skills!.points[13], 0)
  })
  initial.rollback()
  const expected = {
    ...before,
    skills: {
      points: before.skills!.points.map((value, index) => (index === 13 ? value + 1 : value)),
      technologyPoints: before.skills!.technologyPoints + 1,
    },
    unspentPoints: before.unspentPoints - 1,
    history: [...before.history, { kind: 'skill' as const, skillId: 'firearms' as const }],
  }
  const purchase = prepareWrites(
    f.progression.skillPurchaseWrites('firearms'),
    () => {
      f.progression.validateCurrent()
      assert.deepEqual(f.progression.state, before)
      assert.deepEqual(f.campaign.snapshot(), campaign)
    },
    () => {
      f.progression.validateCurrent()
      assert.deepEqual(f.progression.state, expected)
      assert.deepEqual(f.campaign.snapshot(), campaign)
    },
  )
  purchase.preflight(false)
  purchase.apply()
  purchase.preflight(true)
  try {
    assert.equal(f.progression.stateForDraft()!.skills!.points[13], 1)
    assert.equal(f.progression.stateForDraft()!.skills!.technologyPoints, 1)
    const read = f.direct(social => {
      assert.equal(social.facts(f.id, 0).skillTraining![13], 2)
      assert.equal(social.facts(f.id, 0).skillTraining![1], 0)
    })
    read.rollback()
    assert.deepEqual(f.campaign.snapshot(), campaign)
    assert.throws(
      () =>
        f.engine.prepareDraft(draft => {
          f.campaign.train('0', 13, 1, draft, {
            effectiveBasicSkill: () => 0,
            trainingChanged() {
              assert.fail('technology writer must remain unsupported')
            },
          })
        }),
      /unknown basic skill/,
    )
  } finally {
    purchase.rollback()
  }
  assert.deepEqual(f.progression.state, before)
  assert.deepEqual(f.campaign.snapshot(), campaign)
})

const alignmentDiagnostic: Syntax.DialogueDiagnostic = {
  dialogueId: 1,
  sourceEntry: 'owned/alignment.dlg',
  sourceProfile: 'owned-campaign',
  sourceSha256: 'a'.repeat(64),
  recordId: 1,
  source: located(1),
  fieldIndex: 6,
  fieldOffset: 0,
}
function joinedAlignmentFixture() {
  const f = fixture([npc(1), pc(2)], true, true, undefined, true)
  const join = f.direct(social => {
    social.effect(f.id, { kind: 'join', ignoreCapacity: false, successLine: 2, diagnostic: alignmentDiagnostic })
  })
  join.commit()
  join.flushEffects()
  assert.equal(f.world.leaderId(f.id), '0')
  return f
}
test('native quest alignment changes only current direct followers and composes both direction flags with reaction effects', () => {
  const f = joinedAlignmentFixture(),
    before = f.world.snapshot(),
    baseline = before.flags.find(row => row.id === f.id)!
  const reward = f.direct((social, script) => {
    f.world.advanceScriptQuest('0', 1001, 4, null, script)
    assert.equal(f.campaign.player('0', script).alignment, 5)
    assert.equal(f.campaign.player('0').alignment, 0)
    social.effect(f.id, { kind: 'reaction-delta', delta: -1, diagnostic: alignmentDiagnostic })
    f.world.advanceScriptQuest('0', 1002, 4, null, script)
    assert.equal(f.campaign.player('0', script).alignment, -5)
  })
  reward.commit()
  reward.flushEffects()
  const flags = f.world.readFlags(f.id)
  assert.equal(flags.npcFlags, (baseline.npcFlags | 0x10000) >>> 0)
  assert.equal(flags.critterFlags2, (baseline.critterFlags2 | 0x07000000) >>> 0)
  assert.equal(f.speaker.critter!.flags.has('CheckAlignGood'), true)
  assert.equal(f.speaker.critter!.flags.has('CheckAlignBad'), true)
  assert.deepEqual(
    f.world.readFlags(f.untargetedId),
    before.flags.find(row => row.id === f.untargetedId) && {
      npcFlags: before.flags.find(row => row.id === f.untargetedId)!.npcFlags,
      critterFlags2: before.flags.find(row => row.id === f.untargetedId)!.critterFlags2,
    },
  )
  const repeated = f.direct((_social, script) => f.world.advanceScriptQuest('0', 1001, 4, null, script))
  repeated.commit()
  repeated.flushEffects()
  assert.equal(f.campaign.player('0').alignment, -5)
})
test('native alignment and follower flags roll back with quest XP after committed undo and a late failure', () => {
  const f = joinedAlignmentFixture(),
    before = {
      social: f.world.snapshot(),
      campaign: f.campaign.snapshot(),
      progression: structuredClone(f.progression.state),
      scripts: f.engine.snapshot(),
    }
  const prepare = (fault = false) =>
    f.direct((_social, script) => {
      f.world.advanceScriptQuest('0', 1001, 4, null, script)
      if (fault)
        script.enlist({
          apply() {
            throw Error('owned alignment late failure')
          },
          rollback() {},
        })
    })
  const undo = prepare()
  undo.commit()
  assert.equal(f.campaign.player('0').alignment, 5)
  undo.preflightRollback()
  undo.rollback()
  const current = () => ({
    social: f.world.snapshot(),
    campaign: f.campaign.snapshot(),
    progression: f.progression.state,
    scripts: f.engine.snapshot(),
  })
  assert.deepEqual(current(), before)
  assert.equal(f.speaker.critter!.flags.has('CheckAlignGood'), false)
  const failed = prepare(true)
  assert.throws(() => failed.commit(), /owned alignment late failure/)
  assert.deepEqual(current(), before)
  const success = prepare()
  success.commit()
  success.flushEffects()
  assert.equal(f.campaign.player('0').alignment, 5)
  const saved = f.world.snapshot(),
    fresh = fixture([npc(1), pc(2)], true, true, undefined, true)
  const restored = fresh.world.prepareRestore(saved)
  for (const p of restored.participants) p.apply()
  assert.deepEqual(fresh.world.snapshot(), saved)
  assert.equal(fresh.speaker.critter!.flags.has('CheckAlignGood'), true)
  for (const p of [...restored.participants].reverse()) p.rollback()
})
test('alignment requires the genuine bound PC campaign prefix and rejects a foreign draft without state changes', () => {
  const f = joinedAlignmentFixture(),
    foreign = joinedAlignmentFixture(),
    before = f.world.snapshot()
  assert.throws(
    () =>
      foreign.engine.prepareDraft(script => {
        f.world.adjustCampaignAlignment('0', 0, 5, script)
      }),
    /draft|engine/i,
  )
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        f.world.adjustCampaignAlignment('another-player', 0, 5, script)
      }),
    /bound campaign PC/,
  )
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        f.world.adjustCampaignAlignment('0', 1, 5, script)
      }),
    /alignment prefix/,
  )
  assert.deepEqual(f.world.snapshot(), before)
  assert.equal(f.campaign.player('0').alignment, 0)
})

test('unchanged native alignment does not create a follower flag transaction or replace physical Sets', () => {
  const f = joinedAlignmentFixture(),
    before = f.world.snapshot(),
    npc = (f.speaker.npc!.flags as unknown as { _set: Set<string> })._set,
    critter = (f.speaker.critter!.flags as unknown as { _set: Set<string> })._set
  const noop = f.engine.prepareDraft(script => assert.equal(f.world.adjustCampaignAlignment('0', 0, 0, script), 0))
  noop.commit()
  noop.flushEffects()
  assert.deepEqual(f.world.snapshot(), before)
  assert.equal((f.speaker.npc!.flags as unknown as { _set: Set<string> })._set === npc, true)
  assert.equal((f.speaker.critter!.flags as unknown as { _set: Set<string> })._set === critter, true)
})

test('native leader warning consumes pending reaction and alignment markers with current reaction memory', () => {
  const f = joinedAlignmentFixture(),
    before = f.world.snapshot()
  const tx = f.direct((social, script) => {
    f.world.advanceScriptQuest('0', 1001, 4, null, script)
    f.world.advanceScriptQuest('0', 1002, 4, null, script)
    social.effect(f.id, { kind: 'reaction-delta', delta: -20, diagnostic: alignmentDiagnostic })
    assert.equal(f.world.readFlags(f.id, script).critterFlags2 & 0x07000000, 0x07000000)
    assert.equal(f.world.stageFollowerLeaderCheck(f.id, script), 3)
    assert.equal(f.world.readFlags(f.id, script).critterFlags2 & 0x07000000, 0)
    assert.equal(f.world.stageFollowerLeaderCheck(f.id, script), 0, 'consumed reaction marker cannot warn twice')
    assert.equal(f.world.readFlags(f.id, script).npcFlags & 0x10000, 0x10000, 'the caller owns NPC CheckLeader')
    assert.deepEqual(f.world.snapshot(), before, 'candidate remains uncommitted')
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.world.readFlags(f.id).critterFlags2 & 0x07000000, 0)
  assert.equal(f.world.leaderId(f.id), '0', 'warning is not dismissal')
  assert.equal(f.speaker.critter!.flags.has('CheckReactionBad'), false)
  assert.equal(f.speaker.critter!.flags.has('CheckAlignGood'), false)
  assert.equal(f.speaker.critter!.flags.has('CheckAlignBad'), false)
  assert.deepEqual(
    f.world.readFlags(f.untargetedId),
    before.flags.find(row => row.id === f.untargetedId) && {
      npcFlags: before.flags.find(row => row.id === f.untargetedId)!.npcFlags,
      critterFlags2: before.flags.find(row => row.id === f.untargetedId)!.critterFlags2,
    },
  )
})
test('leader warning committed undo and late faults restore campaign party reaction scripts and physical markers', () => {
  const f = joinedAlignmentFixture(),
    capture = () => ({
      social: f.world.snapshot(),
      campaign: f.campaign.snapshot(),
      progression: structuredClone(f.progression.state),
      scripts: f.engine.snapshot(),
    })
  const mark = f.direct((social, script) => {
    f.world.advanceScriptQuest('0', 1001, 4, null, script)
    social.effect(f.id, { kind: 'reaction-delta', delta: -20, diagnostic: alignmentDiagnostic })
  })
  mark.commit()
  mark.flushEffects()
  const before = capture(),
    prepare = (fault = false) =>
      f.direct((_social, script) => {
        assert.equal(f.world.stageFollowerLeaderCheck(f.id, script), 3)
        if (fault)
          script.enlist({
            apply() {
              throw Error('owned leader check late fault')
            },
            rollback() {},
          })
      })
  const undo = prepare()
  undo.commit()
  assert.equal(f.speaker.critter!.flags.has('CheckReactionBad'), false)
  undo.preflightRollback()
  undo.rollback()
  assert.deepEqual(capture(), before)
  assert.equal(f.speaker.critter!.flags.has('CheckReactionBad'), true)
  const fail = prepare(true)
  assert.throws(() => fail.commit(), /owned leader check late fault/)
  assert.deepEqual(capture(), before)
  const success = prepare()
  success.commit()
  success.flushEffects()
  assert.equal(f.world.leaderId(f.id), '0')
})
test('leader warning authenticates its draft and actual pending follower membership', () => {
  const f = joinedAlignmentFixture(),
    foreign = joinedAlignmentFixture(),
    before = f.world.snapshot()
  assert.throws(
    () =>
      foreign.engine.prepareDraft(script => {
        f.world.stageFollowerLeaderCheck(f.id, script)
      }),
    /draft|engine/i,
  )
  assert.throws(
    () =>
      f.engine.prepareDraft(script => {
        f.world.stageFollowerLeaderCheck(f.untargetedId, script)
      }),
    /reviewed direct active follower/,
  )
  assert.deepEqual(f.world.snapshot(), before)
  assert.throws(
    () =>
      f.direct((social, script) => {
        social.effect(f.id, { kind: 'dismiss', diagnostic: alignmentDiagnostic })
        assert.throws(() => f.world.stageFollowerLeaderCheck(f.id, script), /reviewed direct active follower/)
      }),
    /reviewed direct active follower/,
  )
  assert.deepEqual(f.world.snapshot(), before)
})
test('a later negative reaction re-arms a consumed leader check while a positive one does not', () => {
  for (const delta of [-1, 1]) {
    const f = joinedAlignmentFixture(),
      tx = f.direct((social, script) => {
        social.effect(f.id, { kind: 'reaction-delta', delta: -20, diagnostic: alignmentDiagnostic })
        assert.equal(f.world.stageFollowerLeaderCheck(f.id, script), 3)
        social.effect(f.id, { kind: 'reaction-delta', delta, diagnostic: alignmentDiagnostic })
        assert.equal(f.world.readFlags(f.id, script).critterFlags2 & 0x01000000, delta < 0 ? 0x01000000 : 0)
      })
    tx.commit()
    tx.flushEffects()
    assert.equal(f.world.readFlags(f.id).critterFlags2 & 0x01000000, delta < 0 ? 0x01000000 : 0)
  }
})
test('a cleared leader warning cannot leak across worlds or consume markers from an expired draft', () => {
  const left = joinedAlignmentFixture(),
    right = joinedAlignmentFixture()
  for (const f of [left, right]) {
    const mark = f.direct(social => {
      social.effect(f.id, { kind: 'reaction-delta', delta: -20, diagnostic: alignmentDiagnostic })
    })
    mark.commit()
    mark.flushEffects()
  }
  let expired: ScriptTransactionDraft | undefined
  const tx = left.direct((_social, script) => {
    expired = script
    assert.equal(left.world.stageFollowerLeaderCheck(left.id, script), 3)
  })
  tx.commit()
  tx.flushEffects()
  const before = left.world.snapshot()
  assert.equal(right.world.readFlags(right.id).critterFlags2 & 0x01000000, 0x01000000)
  assert.throws(() => left.world.stageFollowerLeaderCheck(left.id, expired!), /draft|expired|inactive/i)
  assert.deepEqual(left.world.snapshot(), before)
})
test('nested party operations expose forced and wait flags immediately to native follower checks', () => {
  const f = fixture([npc(1), pc(2)], true, true, undefined, true)
  const tx = f.direct((social, script) => {
    social.effect(f.id, { kind: 'join', ignoreCapacity: true, successLine: 2, diagnostic: alignmentDiagnostic })
    assert.equal(f.world.readFlags(f.id, script).npcFlags & 0x400, 0x400)
    social.effect(f.id, { kind: 'reaction-delta', delta: -100, diagnostic: alignmentDiagnostic })
    assert.equal(f.world.readFollowerAdmission(f.id, script), 0, 'forced prefix bypasses low reaction')
    assert.equal(
      f.world.stageFollowerLeaderCheck(f.id, script),
      0,
      'forced prefix bypasses warning after marker consumption',
    )
    social.effect(f.id, { kind: 'wait', diagnostic: alignmentDiagnostic })
    assert.equal(f.world.readFlags(f.id, script).npcFlags & 0x408, 8, 'waiting removes the forced flag')
    social.effect(f.id, { kind: 'dismiss', diagnostic: alignmentDiagnostic })
    assert.equal(f.world.readFlags(f.id, script).npcFlags & 0x408, 0)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.world.leaderId(f.id), null)
})
test('source voluntary departure shares pending reaction party flags and rollback without a timeout penalty', () => {
  const f = joinedAlignmentFixture(),
    capture = () => ({
      social: f.world.snapshot(),
      scripts: f.engine.snapshot(),
      campaign: f.campaign.snapshot(),
      progression: structuredClone(f.progression.state),
    })
  const mark = f.direct(social => {
    social.effect(f.id, { kind: 'reaction-delta', delta: -40, diagnostic: alignmentDiagnostic })
  })
  mark.commit()
  mark.flushEffects()
  const before = capture(),
    prepare = (fault = false) =>
      f.direct((social, script) => {
        const reaction = social.facts(f.id, 0).reaction
        assert.equal(f.world.readFollowerAdmission(f.id, script), 3)
        assert.equal(f.world.stageFollowerDeparture(f.id, script), true)
        assert.equal(social.leaderId(f.id), null)
        assert.equal(social.isJilted(f.id), true)
        assert.equal(f.world.readFlags(f.id, script).npcFlags & 0x428, 0x20)
        assert.equal(social.facts(f.id, 0).reaction, reaction, 'no waiting-timeout reaction adjustment')
        if (fault)
          script.enlist({
            apply() {
              throw Error('owned late departure apply')
            },
            rollback() {},
          })
      })
  const undo = prepare()
  undo.commit()
  assert.equal(f.world.isJilted(f.id), true)
  undo.preflightRollback()
  undo.rollback()
  assert.deepEqual(capture(), before)
  const fail = prepare(true)
  assert.throws(() => fail.commit(), /owned late departure apply/)
  assert.deepEqual(capture(), before)
  const tx = prepare()
  tx.commit()
  tx.flushEffects()
  assert.equal(f.world.leaderId(f.id), null)
  assert.equal(f.speaker.npc!.flags.has('Jilted'), true)
})
test('follower admission and departure reject foreign and expired drafts and pending dismissal', () => {
  const f = joinedAlignmentFixture(),
    foreign = joinedAlignmentFixture(),
    before = f.world.snapshot()
  for (const method of ['readFollowerAdmission', 'stageFollowerDeparture'] as const) {
    assert.throws(
      () =>
        foreign.engine.prepareDraft(d => {
          f.world[method](f.id, d)
        }),
      /draft|engine/i,
    )
    assert.throws(
      () =>
        f.engine.prepareDraft(d => {
          f.world[method](f.untargetedId, d)
        }),
      /reviewed direct active follower/,
    )
    assert.throws(
      () =>
        f.direct((social, d) => {
          social.effect(f.id, { kind: 'dismiss', diagnostic: alignmentDiagnostic })
          f.world[method](f.id, d)
        }),
      /reviewed direct active follower/,
    )
  }
  assert.deepEqual(f.world.snapshot(), before)
})

test('noncombat flags permit only a fresh CheckLeader clear and roll back with the common draft', () => {
  const f = joinedAlignmentFixture(),
    mark = f.direct(social =>
      social.effect(f.id, { kind: 'reaction-delta', delta: -1, diagnostic: alignmentDiagnostic }),
    )
  mark.commit()
  mark.flushEffects()
  const before = f.world.snapshot()
  const tx = f.direct((_social, script) => {
    const word = f.world.readFlags(f.id, script).npcFlags
    assert.equal(word & 0x10000, 0x10000)
    f.world.stageFollowerNoncombatFlags(f.id, word, word & ~0x10000, script)
    assert.equal(f.world.readFlags(f.id, script).npcFlags & 0x10000, 0)
  })
  tx.commit()
  assert.equal(f.world.readFlags(f.id).npcFlags & 0x10000, 0)
  tx.rollback()
  assert.deepEqual(f.world.snapshot(), before)
  for (const [from, to] of [
    [before.flags.find(row => row.id === f.id)!.npcFlags ^ 2, 0],
    [before.flags.find(row => row.id === f.id)!.npcFlags, 0],
  ]) {
    assert.throws(
      () => f.direct((_social, script) => f.world.stageFollowerNoncombatFlags(f.id, from!, to!, script)),
      /fresh reviewed|only clear CheckLeader/,
    )
    assert.deepEqual(f.world.snapshot(), before)
  }
  const other = joinedAlignmentFixture()
  assert.throws(
    () => other.direct((_social, script) => f.world.stageFollowerNoncombatFlags(f.id, 0, 0, script)),
    /draft|engine/i,
  )
})
