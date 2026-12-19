// SPDX-License-Identifier: GPL-3.0-or-later
// Real Source-shaped Social + Campaign + Progression + Conversations owners.
// Only the external Gold boundary below is an owned unit provider; no retail Gold/World claim.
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
function socialSource(withUntargetedNpc = false) {
  // Reuse the owned original-format construction helpers, with a normal
  // reviewed ordinary NPC rather than introducing a merchant birth shortcut.
  const h = originalMerchantFixture({ objects, converter, runtime }),
    player = h.fixture().player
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
) {
  const source = socialSource(withUntargetedNpc),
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
    feePromise = false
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
    apprenticeTraining: {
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
            { id: 800, text: 'Owned forget' },
          ],
        },
        {
          sourceEntry: 'mes/gd_cls_pc2' + gender + '.mes',
          sha256: 'd'.repeat(64),
          entries: [{ id: 1350, text: 'Owned Thanks' }],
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
      ] as const
    ).map(([id, text]) => ({ ...npc(id), text, femaleText: text })),
  ]
}
function openTraining(f: ReturnType<typeof fixture>) {
  const first = page(f.talk())
  return page(f.reply(first))
}

test('real Social apprentice adapter probes and resets Campaign before quote, then pays and trains in one exact draft', t => {
  const f = fixture(trainingRecords())
  t.after(() => f.close())
  f.buy('heal')
  const menu = openTraining(f)
  assert.deepEqual(
    menu.options!.map(x => x.id),
    ['training:0', 'forget'],
  )
  const quote = page(f.reply(menu, 'training:0'))
  assert.match(quote.text!, /^Owned fee [0-9]+$/)
  const amount = Number(quote.text!.split(' ').at(-1))
  assert.ok(amount > 0 && amount <= 400)
  assert.equal(f.campaign.skillTraining('0', 10), 0)
  assert.deepEqual(
    f.training.map(x => [x.skill, x.tier]),
    [
      [10, 1],
      [10, 0],
    ],
  )
  assert.deepEqual(f.money(), { pc: 400, npc: 0 })
  assert.equal(f.feeRows.length, 0)
  const ack = page(f.reply(quote, 'yes'))
  assert.equal(f.campaign.skillTraining('0', 10), 1)
  assert.deepEqual(f.money(), { pc: 400 - amount, npc: amount })
  assert.equal(f.feeRows.length, 1)
  assert.equal(f.feeRows[0]!.id, f.id)
  assert.equal(
    f.providerDrafts.every(x => x === f.feeRows[0]!.draft),
    true,
    'funds and fee consume one actual reply draft',
  )
  assert.equal(f.training.at(-1)!.draft === f.feeRows[0]!.draft, true, 'real setter follows fee in that same draft')
  assert.equal(f.campaign.player('0').skills[10], 0x41, 'canonical point and actual apprentice tier both persist')
  assert.equal(f.reply(quote, 'yes').code, 'CONVERSATION_EXPIRED')
  assert.equal(f.feeRows.length, 1)
  assert.equal(page(f.reply(ack, 'acknowledge')).nodeId, '82')
})

test('real Social adapter uses pending reaction and all12 basic indices without granting a zero-point skill', t => {
  const f = fixture(trainingRecords())
  t.after(() => f.close())
  f.buy('bow')
  let captured: ReturnType<NonNullable<ReturnType<typeof f.world.draft>['serviceHost']>> | undefined
  const tx = f.direct((social, script) => {
    social.begin(f.id)
    const before = social.facts(f.id, 0).reaction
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
    captured = social.serviceHost!(f.id)
    assert.equal(captured.effectiveReaction(), social.facts(f.id, 0).reaction)
    assert.equal(captured.effectiveReaction(), before + 5)
    for (let skill = 0; skill < 12; skill++) {
      assert.equal(captured.basicSkillName(skill), 'Owned ' + skills.CHARACTER_SKILL_IDS[skill])
      assert.equal(captured.pcTraining(skill), 0)
      assert.equal(captured.setPcTraining.call({ wrongReceiver: true }, skill, 1), skill === 0 ? 1 : 0)
    }
    assert.equal(f.campaign.skillTraining('0', 0, script), 1)
    assert.equal(f.campaign.skillTraining('0', 10, script), 0)
  })
  tx.commit()
  assert.equal(f.campaign.skillTraining('0', 0), 1)
  assert.equal(f.campaign.skillTraining('0', 10), 0)
  assert.throws(() => captured!.pcTraining(0), /expired/)
  assert.equal(f.feeRows.length, 0)
  assert.deepEqual(f.money(), { pc: 400, npc: 0 })
})

test('real Social apprentice fee and final apply faults restore Campaign Gold boundary reaction RNG and offered cursor before retry', t => {
  for (const mode of ['fee', 'promise', 'late'] as const) {
    const f = fixture(trainingRecords())
    t.after(() => f.close())
    f.buy('heal')
    const quote = page(f.reply(openTraining(f), 'training:0')),
      campaign = f.campaign.snapshot(),
      social = f.world.snapshot(),
      engine = f.engine.snapshot(),
      active = f.conversations.active,
      money = f.money()
    if (mode === 'fee') f.setFeeFault(true)
    if (mode === 'promise') f.setFeePromise(true)
    if (mode === 'late') f.lateFault = true
    const failed = f.reply(quote, 'yes')
    assert.equal(failed.code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.deepEqual(f.campaign.snapshot(), campaign)
    assert.deepEqual(f.world.snapshot(), social)
    assert.deepEqual(f.engine.snapshot(), engine)
    assert.deepEqual(f.money(), money)
    assert.equal(f.conversations.active === active, true)
    assert.equal(f.campaign.skillTraining('0', 10), 0)
    f.setFeeFault(false)
    f.setFeePromise(false)
    f.lateFault = false
    const done = page(f.reply(quote, 'yes'))
    assert.equal(f.campaign.skillTraining('0', 10), 1)
    assert.ok(f.money().npc > 0)
    assert.equal(f.reply(quote, 'yes').code, 'CONVERSATION_EXPIRED')
    assert.equal(page(f.reply(done, 'acknowledge')).nodeId, '82')
  }
})

test('real Social apprentice prerequisites funds and reached unsupported services remain guarded', t => {
  const owner = fixture(trainingRecords()),
    foreign = fixture(trainingRecords())
  t.after(() => owner.close())
  t.after(() => foreign.close())
  const ownerBefore = owner.engine.snapshot(),
    ownerCampaign = owner.campaign.snapshot()
  assert.throws(
    () =>
      foreign.direct((_social, script) => {
        owner.world.draft(owner.player, script)
      }),
    /foreign|active|expired|draft/,
  )
  assert.deepEqual(owner.engine.snapshot(), ownerBefore)
  assert.deepEqual(owner.campaign.snapshot(), ownerCampaign)
  const low = fixture(trainingRecords())
  t.after(() => low.close())
  const refused = page(low.reply(openTraining(low), 'training:0'))
  assert.equal(refused.text, 'Owned NPC5000')
  assert.equal(low.campaign.skillTraining('0', 10), 0)
  assert.equal(low.feeRows.length, 0)
  const funds = fixture(trainingRecords())
  t.after(() => funds.close())
  funds.buy('heal')
  const quote = page(funds.reply(openTraining(funds), 'training:0'))
  funds.setFunds(0)
  const poor = page(funds.reply(quote, 'yes'))
  assert.equal(poor.text, 'Owned NPC2000')
  assert.equal(funds.feeRows.length, 0)
  assert.equal(funds.campaign.skillTraining('0', 10), 0)
  for (const method of ['npcHealingCollege', 'storyState', 'queueHealingSkill'] as const) {
    const f = fixture(trainingRecords())
    t.after(() => f.close())
    const before = f.engine.snapshot(),
      campaign = f.campaign.snapshot()
    assert.throws(
      () =>
        f.direct(social => {
          const host = social.serviceHost!(f.id)
          try {
            if (method === 'queueHealingSkill') host[method](null, 0)
            else host[method]()
          } catch {}
        }),
      /not implemented/,
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.campaign.snapshot(), campaign)
    assert.equal(f.feeRows.length, 0)
  }
})
