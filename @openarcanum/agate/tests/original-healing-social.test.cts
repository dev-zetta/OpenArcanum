// SPDX-License-Identifier: GPL-3.0-or-later
// Real Source-shaped Social + Campaign + Progression + Conversations owners.
// External healing readers, Gold and queue below are owned unit providers.
// No retail healer, kit owner, animation, HP write or production queue claim.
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
  skills: typeof import('../dist-types/shared/character/CharacterSkills'),
  prepareOwnWrites: typeof import('../dist-types/server/authority/InventoryOwnership').prepareOwnWrites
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
        "export * as skills from './@openarcanum/agate/src/shared/character/CharacterSkills.ts'",
        "export {prepareOwnWrites} from './@openarcanum/agate/src/server/authority/InventoryOwnership.ts'",
        "export * as textApi from './@openarcanum/agate/src/server/dialogue/OriginalDialogueText.ts'",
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
    skills,
    prepareOwnWrites,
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
function socialSource(withUntargetedNpc = false, effectCause = 5) {
  // Reuse the owned original-format construction helpers, with a normal
  // reviewed ordinary NPC rather than introducing a merchant birth shortcut.
  const h = originalMerchantFixture({ objects, converter, runtime }),
    player = h.fixture().player
  const stats = [8, 12, 10, 8, 19, 18, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 356800, 350, 0, 0, 0, 5, 0, 20, 1, 0]
  const packed = h.object(16, 'prototype', {
    FLAGS: 16432,
    CURRENT_AID: 0x28002000,
    CRITTER_STAT_BASE_IDX: h.integers(stats),
    CRITTER_BASIC_SKILL_IDX: h.integers(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: h.integers(Array(4).fill(0)),
    CRITTER_FLAGS: 0,
    CRITTER_EFFECTS_IDX: h.integers([82, 158, 64]),
    CRITTER_EFFECT_CAUSE_IDX: h.integers([2, effectCause, 0]),
    NAME: 6560,
    DESCRIPTION: 31065,
    NPC_FLAGS: 66,
    NPC_AI_DATA: 0,
    NPC_REACTION_BASE: 50,
    NPC_SOCIAL_CLASS: 5,
    NPC_WAIT: 2,
  })
  const prototype = objects.parseOriginalObject(
    objects.encodeOriginalObject({ ...packed, prototype: 17102, serializedId: h.id('prototype', 17102) }),
    { storage: 'prototype', sourceEntry: 'owned/speaker.pro' },
  )
  const mob = h.object(16, 'mobile', { LOCATION: { kind: 'int64', low: 2, high: 3 } })
  const mobile = objects.parseOriginalObject(
    objects.encodeOriginalObject({ ...mob, prototype: 17102, prototypeId: h.id('prototype', 17102) }),
    { storage: 'mobile', sourceEntry: 'owned/speaker.mob' },
  )
  const untargetedId = `Owned/Sector/0/0/Npc/${h.OUTSIDE}.json`
  const other = h.object(16, 'mobile', { LOCATION: { kind: 'int64', low: 4, high: 3 } }, h.OUTSIDE)
  const untargeted = objects.parseOriginalObject(
    objects.encodeOriginalObject({ ...other, prototype: 17102, prototypeId: h.id('prototype', 17102) }),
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
      prototype: 17102,
      role: 'source',
      originalId: mobile.serializedId,
    },
    ...(withUntargetedNpc
      ? [
          {
            sourcePath: untargetedId,
            mapId: 'Owned',
            type: 'Npc' as const,
            prototype: 17102,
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
      bytes: Buffer.from('{0}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}'),
    },
    effectRules: { sourceEntry: 'owned/effect.mes', bytes: Buffer.from('{64}{}\n{82}{st +1, in -1}\n{158}{speed -2}') },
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
  healingMode: 'only' | 'both' = 'only',
  effectCause = 5,
) {
  const source = socialSource(withUntargetedNpc, effectCause),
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
  npcFlags.add('CheckWield')
  const speaker = {
    id: source.guid,
    sourcePath: source.id,
    map,
    base: { type: 'Npc', prototype: 17102, flags: new FlagSet(), location: { x: 3, y: 2 } },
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
      base: { type: 'Npc', prototype: 17102, flags: new FlagSet(), location: { x: 4, y: 3 } },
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
    skills.parseCharacterSkillsRules({
      format: 'openarcanum-character-skills',
      version: 1,
      profile: 'original-skill-points-v1',
      actorId: '16086.json',
      baseline: { points: Array(16).fill(0), technologyPoints: 0 },
    }),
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
  campaign.bindSkillPoints('0', script => progression.stateForDraft(script)!.skills!.points.slice(0, 12))
  if (withCampaign)
    progression.bindOriginalQuests(Object.fromEntries(definition.quests.map(q => [q.id, q.experience])), () =>
      campaign.rewardedQuestIds('0'),
    )
  let conversations: InstanceType<typeof Conversations>,
    engine: InstanceType<typeof Engine>,
    lateFault = false
  type Money = { pc: number; npc: number }
  let money: Money = { pc: 400, npc: 0 },
    feeFault = false,
    feePromise = false,
    queueFault = false,
    queuePromise = false,
    college = 0
  let currentKit: { id: string; type: number; genericFlags: number } | null = {
    id: 'owned:kit',
    type: 14,
    genericFlags: 8,
  }
  const queueRows: { id: string; itemId: string | null; flags: number; draft: ScriptTransactionDraft }[] = [],
    healingReads: { name: string; draft: ScriptTransactionDraft }[] = []
  const pendingMoney = new WeakMap<ScriptTransactionDraft, { before: Money; after: Money }>(),
    feeRows: { id: string; amount: number; draft: ScriptTransactionDraft }[] = [],
    providerDrafts: ScriptTransactionDraft[] = [],
    training: { skill: number; tier: number; draft: ScriptTransactionDraft }[] = []
  const currency = (script: ScriptTransactionDraft) => pendingMoney.get(script)?.after ?? money
  const services: Omit<OriginalCampaignHost, 'reaction' | 'adjustReaction'> = {
    dateTime: () => ({ days: 7, milliseconds: 25 }),
    awardQuestExperience(id, questId, amount, completed, script) {
      assert.equal(id, '0')
      assert.equal(amount, definition.quests.find(q => q.id === questId)!.experience)
      progression.stageOriginalQuestAwards(script, [questId], completed)
    },
    adjustAlignment(id, previous, delta) {
      assert.equal(id, '0')
      return Math.max(-1000, Math.min(1000, previous + delta))
    },
    effectiveBasicSkill(id, skill, packed, script) {
      assert.equal(id, '0')
      assert.equal(packed & 0x3f, progression.stateForDraft(script)!.skills!.points[skill])
      effectiveReads.push(skill)
      return progression.effectiveSkill(skills.CHARACTER_SKILL_IDS[skill]!, progression.stateForDraft(script))!
    },
    trainingChanged(id, skill, script) {
      assert.equal(id, '0')
      training.push({ skill, tier: campaign.skillTraining(id, skill, script), draft: script })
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
  const common = {
    basicSkillName(skill) {
      return 'Owned ' + skills.CHARACTER_SKILL_IDS[skill]!
    },
    pcGold(script) {
      engine.assertDraft(script)
      providerDrafts.push(script)
      return currency(script).pc
    },
    transferFee(id, amount, script) {
      engine.assertDraft(script)
      assert.equal(id, source.id)
      providerDrafts.push(script)
      feeRows.push({ id, amount, draft: script })
      let row = pendingMoney.get(script)
      if (!row) {
        row = { before: money, after: { ...money } }
        pendingMoney.set(script, row)
        const actual = row
        let applied = false
        script.enlist({
          apply() {
            assert.equal(money === actual.before, true)
            money = actual.after
            applied = true
          },
          rollback() {
            if (applied) {
              assert.equal(money === actual.after, true)
              money = actual.before
              applied = false
            }
          },
        })
      }
      assert.ok(amount >= 0 && amount <= row.after.pc)
      row.after.pc -= amount
      row.after.npc += amount
      if (feeFault) throw Error('Owned external fee fault')
      if (feePromise) return Promise.resolve() as unknown as void
    },
  }
  const healingRead = (name: string, script: ScriptTransactionDraft) => {
    engine.assertDraft(script)
    healingReads.push({ name, draft: script })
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
    ...(healingMode === 'both' ? { apprenticeTraining: common } : {}),
    originalHealing: {
      ...common,
      npcHealingCollege(id, script) {
        assert.equal(id, source.id)
        healingRead('college', script)
        return college
      },
      healingSupplementary(id, script) {
        assert.equal(id, source.id)
        healingRead('kit', script)
        return currentKit
      },
      healingPermission(id, item, script) {
        assert.equal(id, source.id)
        healingRead('permission', script)
        return item && item.type === 14 && (item.genericFlags & 8) !== 0 ? 0 : 1
      },
      npcHealingLevel(id, script) {
        assert.equal(id, source.id)
        healingRead('level', script)
        return 20
      },
      npcHealingTraining(id, script) {
        assert.equal(id, source.id)
        healingRead('training', script)
        return 3
      },
      queueHealingSkill(id, itemId, flags, script) {
        assert.equal(id, source.id)
        healingRead('queue', script)
        const before = queueRows.length,
          row = { id, itemId, flags, draft: script }
        let applied = false
        script.enlist({
          apply() {
            assert.equal(queueRows.length, before)
            queueRows.push(row)
            applied = true
          },
          rollback() {
            if (applied) {
              assert.equal(queueRows.at(-1) === row, true)
              queueRows.pop()
              applied = false
            }
          },
        })
        if (queueFault) throw Error('Owned healing queue fault')
        if (queuePromise) return Promise.resolve() as unknown as void
      },
    },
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
  world.bindScriptEngine(engine)
  engine.registerAttachment(`${source.id}#9`, { scriptId: SCRIPT })
  engine.registerAttachment(`${source.id}#31`, { scriptId: SCRIPT })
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
      ...['m', 'f'].flatMap(gender => [
        {
          sourceEntry: 'mes/gd_pc2' + gender + '.mes',
          sha256: 'c'.repeat(64),
          entries: [
            { id: 1, text: 'Owned Yes' },
            { id: 100, text: 'Owned No' },
            { id: 400, text: 'Owned close' },
            { id: 500, text: 'Owned Train' },
            { id: 600, text: 'Owned acknowledge' },
            { id: 700, text: 'Owned healing' },
            { id: 800, text: 'Owned forget' },
            { id: 900, text: 'Owned %s service' },
            { id: 1000, text: 'Owned %s magic' },
            { id: 1100, text: 'Owned minor magic' },
            { id: 1200, text: 'Owned major magic' },
            { id: 1500, text: 'Owned return' },
          ],
        },
        {
          sourceEntry: 'mes/gd_cls_pc2' + gender + '.mes',
          sha256: 'd'.repeat(64),
          entries: [
            { id: 1250, text: 'Owned Thanks' },
            { id: 1350, text: 'Owned Thanks' },
          ],
        },
      ]),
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
    training,
    feeRows,
    providerDrafts,
    money: () => ({ ...money }),
    currency,
    setFunds(value: number) {
      money = { ...money, pc: value }
    },
    setFeeFault(value: boolean) {
      feeFault = value
    },
    setFeePromise(value: boolean) {
      feePromise = value
    },
    queueRows,
    healingReads,
    setQueueFault(value: boolean) {
      queueFault = value
    },
    setQueuePromise(value: boolean) {
      queuePromise = value
    },
    setCollege(value: number) {
      college = value
    },
    setKit(value: typeof currentKit) {
      currentKit = value
    },
    buy(skill: import('../dist-types/shared/character/CharacterSkills').CharacterSkillId) {
      const purchase = prepareOwnWrites(progression.skillPurchaseWrites(skill))
      purchase.apply()
    },
    close() {
      conversations.dispose()
      engine.dispose()
      campaign.dispose()
    },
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

function trainingRecords(macro = 'T:10') {
  return [
    npc(1),
    { ...pc(2), text: macro, target: 82 },
    npc(82),
    pc(83),
    ...(
      [
        [10000, 'Owned fee %d'],
        [10001, 'Owned NPC2000'],
        [10002, 'Owned skills'],
        [10003, 'Owned already'],
        [10004, 'Owned NPC5000'],
        [10005, 'Owned trained'],
        [10013, 'Owned healing services'],
        [10014, 'Owned healing queued'],
      ] as const
    ).map(([id, text]) => ({ ...npc(id), text, femaleText: text })),
  ]
}
function openTraining(f: ReturnType<typeof fixture>) {
  const first = page(f.talk())
  return page(f.reply(first))
}

test('reviewed NPC17102 social stats use exact Human effects without inventing a Speed getter', () => {
  const source = socialSource(),
    profile = runtime.deriveReviewedOriginalOrdinaryStats(source.catalog, source.id)
  assert.equal(profile.profile, 'source-human-npc17102-82-158-64')
  assert.deepEqual(profile.effectIds, [82, 158, 64])
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 17, 19, 26, 27].map(id => profile.stats[id]),
    [9, 12, 10, 8, 18, 18, 8, 8, 30, 350, 1, 0],
  )
  assert.equal(Object.hasOwn(profile.stats, 11), false, 'Speed11 is outside this selected social-stat projection')
  const wrongCause = socialSource(false, 4)
  assert.throws(() => runtime.deriveReviewedOriginalOrdinaryStats(wrongCause.catalog, wrongCause.id), /effect\/cause/)
  assert.throws(() => runtime.assertOriginalSocialCatalog({ ...source.catalog }), /Uncaptured/)
})

test('real Social healing-only H bridge pays then queues the freshly selected kit in the same reply draft', t => {
  const f = fixture(trainingRecords('H:'), false)
  t.after(() => f.close())
  const menu = openTraining(f)
  assert.deepEqual(
    menu.options!.map(row => row.id),
    ['skill:10', 'forget'],
  )
  assert.match(menu.options![0]!.text, /Owned heal/)
  const quote = page(f.reply(menu, 'skill:10')),
    amount = Number(quote.text!.split(' ').at(-1))
  assert.ok(amount > 0 && amount <= 400)
  assert.equal(f.money().pc, 400)
  assert.equal(f.queueRows.length, 0)
  assert.equal(f.healingReads.filter(row => row.name === 'level').length, 1)
  assert.equal(f.healingReads.filter(row => row.name === 'training').length, 1)
  f.setKit({ id: 'owned:reselected-kit', type: 14, genericFlags: 8 })
  const acknowledgement = page(f.reply(quote, 'yes'))
  assert.deepEqual(f.money(), { pc: 400 - amount, npc: amount })
  assert.equal(f.feeRows.length, 1)
  assert.equal(f.queueRows.length, 1)
  assert.deepEqual(
    f.queueRows.map(row => ({ id: row.id, itemId: row.itemId, flags: row.flags })),
    [{ id: f.id, itemId: 'owned:reselected-kit', flags: 0x2000 }],
  )
  assert.equal(
    f.queueRows[0]!.draft === f.feeRows[0]!.draft,
    true,
    'queue and real reply fee use one actual ScriptDraft',
  )
  assert.equal(
    f.healingReads.filter(row => row.name === 'kit').length,
    2,
    'acceptance re-reads the current kit after the quote',
  )
  assert.equal(f.campaign.skillTraining('0', 10), 0, 'H does not grant apprentice training')
  assert.equal(f.reply(quote, 'yes').code, 'CONVERSATION_EXPIRED')
  assert.equal(f.queueRows.length, 1)
  assert.equal(page(f.reply(acknowledgement, 'acknowledge')).nodeId, '82')
})

test('healing fee queue and late finalizer faults restore actual Social Engine fee and cursor state before retry', t => {
  for (const mode of ['fee', 'queue', 'promise', 'late'] as const) {
    const f = fixture(trainingRecords('H:'), false)
    t.after(() => f.close())
    const quote = page(f.reply(openTraining(f), 'skill:10')),
      before = { social: f.world.snapshot(), engine: f.engine.snapshot(), money: f.money() },
      active = f.conversations.active
    if (mode === 'fee') f.setFeeFault(true)
    if (mode === 'queue') f.setQueueFault(true)
    if (mode === 'promise') f.setQueuePromise(true)
    if (mode === 'late') f.lateFault = true
    assert.equal(f.reply(quote, 'yes').code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.deepEqual(f.world.snapshot(), before.social)
    assert.deepEqual(f.engine.snapshot(), before.engine)
    assert.deepEqual(f.money(), before.money)
    assert.equal(f.queueRows.length, 0)
    assert.equal(f.conversations.active === active, true)
    f.setFeeFault(false)
    f.setQueueFault(false)
    f.setQueuePromise(false)
    f.lateFault = false
    const acknowledgement = page(f.reply(quote, 'yes'))
    assert.equal(f.queueRows.length, 1)
    assert.ok(f.money().npc > 0)
    assert.equal(page(f.reply(acknowledgement, 'acknowledge')).nodeId, '82')
  }
})

test('healing bridge retains actual party reaction draft and unsupported service boundaries', t => {
  const f = fixture(trainingRecords('H:'), false),
    other = fixture(trainingRecords('H:'), false)
  t.after(() => f.close())
  t.after(() => other.close())
  let captured: ReturnType<NonNullable<ReturnType<typeof f.world.draft>['serviceHost']>> | undefined
  const tx = f.direct((social, script) => {
    social.begin(f.id)
    captured = social.serviceHost!(f.id)
    assert.equal(captured.npcIsImmediatePcFollower(), false)
    assert.equal(captured.npcHasPcLeader(), false)
    assert.equal(captured.effectiveReaction(), social.facts(f.id, 0).reaction)
    social.effect(f.id, {
      kind: 'reaction-delta',
      delta: 5,
      diagnostic: {
        dialogueId: 123,
        sourceEntry: 'owned/campaign.dlg',
        sourceProfile: 'owned-campaign-dialogue',
        sourceSha256: 'b'.repeat(64),
        recordId: 1,
        source: located(1),
        fieldIndex: 6,
        fieldOffset: 0,
      },
    })
    assert.equal(captured.effectiveReaction(), social.facts(f.id, 0).reaction)
    assert.equal(f.healingReads.length, 0)
  })
  tx.commit()
  assert.throws(() => captured!.npcHealingLevel(), /expired/)
  assert.throws(
    () =>
      other.direct((_social, script) => {
        f.world.draft(f.player, script)
      }),
    /foreign|active|draft/,
  )
  for (const method of ['spellName', 'queueHealingSpell', 'storyState', 'pcTraining'] as const) {
    const before = f.engine.snapshot()
    assert.throws(
      () =>
        f.direct(social => {
          const host = social.serviceHost!(f.id)
          try {
            if (method === 'spellName') host.spellName(60)
            else if (method === 'queueHealingSpell') host.queueHealingSpell(60, 2)
            else if (method === 'pcTraining') host.pcTraining(10)
            else host.storyState()
          } catch {}
        }),
      /not implemented|requires its actual campaign/,
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
  assert.equal(f.queueRows.length, 0)
  assert.equal(f.feeRows.length, 0)
})

test('healing bridge preserves apprentice behavior when both explicit adapters are present', t => {
  const f = fixture(trainingRecords(), true, false, 'both')
  t.after(() => f.close())
  f.buy('heal')
  const menu = openTraining(f),
    quote = page(f.reply(menu, 'training:0')),
    ack = page(f.reply(quote, 'yes'))
  assert.equal(f.campaign.skillTraining('0', 10), 1)
  assert.equal(f.feeRows.length, 1)
  assert.equal(f.queueRows.length, 0)
  assert.equal(f.healingReads.length, 0)
  assert.equal(page(f.reply(ack, 'acknowledge')).nodeId, '82')
})
