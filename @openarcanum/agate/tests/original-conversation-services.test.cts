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
import type * as Syntax from '../src/server/dialogue/OriginalDialogueSyntax'
import type * as Text from '../src/server/dialogue/OriginalDialogueText'
import type { OriginalDialogueServiceHost } from '../src/server/dialogue/OriginalDialogueService'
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
  const output = await build({
    stdin: {
      contents:
        "export {default as Conversations} from './server/authority/OriginalConversations.ts'; export {default as Engine} from './shared/scripting/ScriptEngine.ts'; export * as api from './shared/scripting/ScriptApi.ts'; export * as syntax from './server/dialogue/OriginalDialogueSyntax.ts'; export * as textApi from './server/dialogue/OriginalDialogueText.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-conversation-service-tests.ts',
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
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  ;({ Conversations, Engine, api, syntax, textApi } = compiled.exports)
})
const NPC = 'Owned/Sector/0_0/Npc/service.json',
  SCRIPT = 'owned:123'
const source = (id: number) => ({ offset: id * 20, line: id + 1, column: 1 })
const npc = (
  id: number,
  effects = '',
  value = `Owned NPC${id}`,
): Extract<Syntax.OriginalDialogueInputRecord, { kind: 'npc' }> => ({
  kind: 'npc',
  id,
  iq: 0,
  text: value,
  femaleText: value,
  speechIdText: '',
  effects,
  target: 0,
  source: source(id),
})
const pc = (id: number, value = 'Owned response', target = 0, effects = ''): Syntax.OriginalDialogueInputRecord => ({
  kind: 'pc',
  id,
  iq: 1,
  gender: null,
  text: value,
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
    sourceProfile: 'owned-service-v1',
    sha256: 'a'.repeat(64),
    records,
  })
const table = (name: string, entries: readonly (readonly [number, string])[]) => ({
  sourceEntry: `mes/${name}.mes`,
  sha256: 'b'.repeat(64),
  entries: entries.map(([id, text]) => ({ id, text })),
})
const document = (mes: Text.OriginalDialogueTextCatalogDocument['mes']): Text.OriginalDialogueTextCatalogDocument => ({
  format: 'openarcanum-original-dialogue-text',
  version: 1,
  sourceProfile: 'owned-service-v1',
  mes,
})
const greeting = (changes: Partial<Text.OriginalDialogueGreetingFacts> = {}): Text.OriginalDialogueGreetingFacts => ({
  pcGender: 1,
  npcGender: 1,
  pcDumb: false,
  npcDumb: false,
  npcSocialClass: 7,
  pcRace: 0,
  npcRace: 5,
  storyState: 0,
  npcDead: false,
  npcSurrendered: false,
  pcBadAssociates: false,
  pcSpellFlags: 0,
  pcCurrentAid: 0x28102000,
  reaction: 33,
  metBefore: false,
  reputation: 'none',
  pcName: 'Owned PC',
  npcName: 'Owned healer',
  ...changes,
})
const serviceTables = () => [
  table('gd_pc2m', [
    [1, 'Owned Yes'],
    [100, 'Owned No'],
    [400, 'Owned Close'],
    [500, 'Owned Train'],
    [600, 'Owned Ack'],
    [700, 'Owned Heal'],
    [800, 'Owned Forget'],
    [900, 'Owned use %s'],
    [1000, 'Owned cast %s'],
    [1100, 'Owned Minor'],
    [1200, 'Owned Major'],
    [1700, 'Owned story0'],
    [1709, 'Owned story9'],
  ]),
  table('gd_cls_m2m', [
    [1350, 'Owned fee %d'],
    [2350, 'Owned funds'],
    [3350, 'Owned skills'],
    [4350, 'Owned already'],
    [5350, 'Owned too low'],
    [6350, 'Owned trained'],
    [14350, 'Owned healing'],
    [15350, 'Owned queued'],
  ]),
  table('gd_cls_pc2m', [[1350, 'Owned Thanks']]),
  table('gd_sto_m2m', [
    [5, 'Owned zero story'],
    [905, 'Owned ninth story'],
  ]),
]
type Saved = {
  gold: number
  npcGold: number
  tier: number
  story: number
  reaction: number
  met: boolean
  talking: boolean
  closes: number
  queued: { kind: 'skill' | 'spell'; value: number | string | null; flags: number }[]
}
function fixture(macro = 'T:10', effects = 'lf31 1', customTables = serviceTables()) {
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
        prototype: type === 'Pc' ? 16086 : 17139,
        location: { x, y: 2 },
        flags: { has: () => false, hasAny: () => false },
      },
      critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
      ...(type === 'Npc' ? { npc: {} } : {}),
    }) as unknown as AuthorityEntity
  const actor = make('0', '16086.json', 'Pc', 2),
    speaker = make('service', NPC, 'Npc', 3)
  entities.set(actor.id, actor)
  entities.set(speaker.id, speaker)
  const socket = {},
    foreign = {},
    calls: unknown[][] = []
  let saved: Saved = {
      gold: 400,
      npcGold: 0,
      tier: 0,
      story: 0,
      reaction: 33,
      met: false,
      talking: false,
      closes: 0,
      queued: [],
    },
    epoch = 1,
    revision = 1,
    conversations: OriginalConversations
  const controls = {
    noFactory: false,
    asyncFactory: false,
    missing: '',
    asyncRead: false,
    failApply: false,
    failFee: false,
    failQueue: false,
    probeAllowed: true,
    immediate: false,
    pcLeader: false,
    college: 3,
    kit: false,
    factoryCount: 0,
    closeFail: false,
  }
  const world: OriginalConversationWorld = {
    leaderId: () => null,
    isJilted: () => false,
    draft: (_actor, script) => {
      const before = saved,
        candidate: Saved = structuredClone(before)
      let open = true
      const check = () => {
        assert.ok(open, 'service capability escaped its preparation lifetime')
      }
      const capabilities: Omit<OriginalDialogueServiceHost, 'guard' | 'text'> = {
        basicSkillName(skill) {
          check()
          calls.push(['skill-name', skill])
          return 'Owned Healing'
        },
        spellName(spell) {
          check()
          calls.push(['spell-name', spell])
          return `Owned spell${spell}`
        },
        pcTraining(skill) {
          check()
          calls.push(['tier', skill])
          return controls.asyncRead ? (Promise.resolve(candidate.tier) as any) : candidate.tier
        },
        setPcTraining(skill, tier) {
          check()
          calls.push(['train', skill, tier])
          if (tier && !controls.probeAllowed) return 0
          candidate.tier = tier
          return tier
        },
        npcHealingCollege() {
          check()
          return controls.college
        },
        healingSupplementary() {
          check()
          return controls.kit ? { id: 'owned:kit', type: 14, genericFlags: 8 } : null
        },
        healingPermission(item) {
          check()
          return item === null ? 1 : 0
        },
        npcHealingLevel() {
          check()
          return 8
        },
        npcHealingTraining() {
          check()
          return 2
        },
        npcIsImmediatePcFollower() {
          check()
          return controls.immediate
        },
        npcHasPcLeader() {
          check()
          return controls.pcLeader
        },
        effectiveReaction() {
          check()
          return candidate.reaction
        },
        pcGold() {
          check()
          return candidate.gold
        },
        transferFee(amount) {
          check()
          calls.push(['fee', amount])
          candidate.gold -= amount
          candidate.npcGold += amount
          if (controls.failFee) throw new Error('Owned fee rejection')
        },
        queueHealingSkill(item, flags) {
          check()
          candidate.queued.push({ kind: 'skill', value: item, flags })
          if (controls.failQueue) throw new Error('Owned queue rejection')
        },
        queueHealingSpell(spell, flags) {
          check()
          candidate.queued.push({ kind: 'spell', value: spell, flags })
          if (controls.failQueue) throw new Error('Owned queue rejection')
        },
        storyState() {
          check()
          calls.push(['story', candidate.story])
          return candidate.story
        },
      }
      const draft: OriginalConversationWorldDraft & { serviceHost?: (npcId: string) => typeof capabilities } = {
        begin(id) {
          check()
          assert.equal(id, NPC)
          candidate.talking = true
        },
        close(id) {
          check()
          assert.equal(id, NPC)
          candidate.talking = false
          candidate.met = true
          candidate.closes++
          if (controls.closeFail) throw new Error('Owned close rejection')
        },
        facts(id, dialogueFlags) {
          check()
          assert.equal(id, NPC)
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
            storyState: candidate.story,
            pcAndFollowerItemNames: [],
            npcAndSubstituteItemNames: [],
            activeFollowers: [],
          }
        },
        greeting(id) {
          check()
          assert.equal(id, NPC)
          return greeting({ reaction: candidate.reaction, metBefore: candidate.met, storyState: candidate.story })
        },
        effect(id, effect) {
          check()
          assert.equal(id, NPC)
          if (effect.kind === 'set-story-state') candidate.story = Math.max(candidate.story, effect.value)
          else if (effect.kind === 'reaction-delta') candidate.reaction += effect.delta
          else throw new Error(`Owned effect unsupported:${effect.kind}`)
        },
        leaderId: () => null,
        isJilted: () => false,
        serviceHost(id) {
          check()
          assert.equal(id, NPC)
          controls.factoryCount++
          calls.push(['factory', script.gameClockMs()])
          if (controls.asyncFactory) return Promise.resolve(capabilities) as any
          if (controls.missing) (capabilities as any)[controls.missing] = undefined
          return capabilities
        },
        prepare() {
          check()
          open = false
          let applied = false
          return [
            {
              apply() {
                if (saved !== before) throw new Error('Owned saved state superseded')
                saved = candidate
                applied = true
                if (controls.failApply) throw new Error('Owned late apply rejection')
              },
              rollback() {
                if (applied) {
                  assert.strictEqual(saved, candidate)
                  saved = before
                  applied = false
                }
              },
            },
          ]
        },
        discard() {
          open = false
        },
      }
      if (controls.noFactory) delete draft.serviceHost
      return draft
    },
  }
  const definitions = new Map<string, ScriptDefinition>([
    [
      SCRIPT,
      {
        id: SCRIPT,
        name: 'Owned service hook',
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
    resolver: { contentIdentity: 'owned-conversation-services-v1', resolve: id => definitions.get(id) },
  })
  engine.registerAttachment(`${NPC}#9`, { scriptId: SCRIPT, flags: 0, counters: [0, 0, 0, 0] })
  const programs = new Map([
    [SCRIPT, program([npc(1), pc(2, macro, 82, effects), npc(82, 're +1'), pc(83, 'E:'), npc(102), pc(103)])],
  ])
  const text = textApi.createOriginalDialogueTextResolver(document(customTables))
  conversations = new Conversations({
    map,
    scripts: { engine } as AuthorityScripts,
    world,
    definitions: [{ id: NPC, label: 'Owned healer', scriptId: SCRIPT }],
    programs,
    text,
    mapEpoch: () => epoch,
    mutationRevision: () => revision,
  })
  return {
    conversations,
    actor,
    speaker,
    engine,
    socket,
    foreign,
    calls,
    controls,
    programs,
    saved: () => structuredClone(saved),
    changeSaved(change: Partial<Saved>) {
      saved = { ...saved, ...change }
    },
    epoch() {
      epoch++
    },
    revision() {
      revision++
      conversations.recordRevision(revision)
    },
    staleRevision() {
      revision++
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

test('T traverses real text/probe/payment/training and acknowledges exact source82 once without repeating LF', () => {
  const f = fixture(),
    first = page(f.talk()),
    menu = page(f.reply(first))
  f.revision()
  assert.equal(menu.text, 'Owned skills')
  assert.deepEqual(menu.options, [
    { id: 'training:0', text: 'Owned Healing' },
    { id: 'forget', text: 'Owned Forget' },
  ])
  assert.equal(menu.nodeId, '1')
  assert.equal(f.saved().tier, 0)
  assert.equal(f.engine.binding(`${NPC}#9`)!.flags, 0x80000000)
  assert.equal(f.reply(first).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.reply(menu, '82').code, 'INVALID_OPTION')
  const payment = page(f.reply(menu, 'training:0'))
  assert.equal(payment.text, 'Owned fee 134')
  assert.equal(f.saved().tier, 0)
  assert.deepEqual(
    f.calls.filter(row => row[0] === 'train'),
    [
      ['train', 10, 1],
      ['train', 10, 0],
    ],
  )
  const acknowledgement = page(f.reply(payment, 'yes'))
  assert.equal(acknowledgement.text, 'Owned trained')
  assert.equal(acknowledgement.options![0]!.text, 'Owned Thanks')
  assert.equal(f.saved().gold, 266)
  assert.equal(f.saved().npcGold, 134)
  assert.equal(f.saved().tier, 1)
  assert.equal(f.reply(payment).code, 'CONVERSATION_EXPIRED')
  const continued = page(f.reply(acknowledgement))
  assert.equal(continued.nodeId, '82')
  assert.equal(f.saved().reaction, 34)
  assert.equal(f.controls.factoryCount, 4)
  assert.equal(f.reply(acknowledgement).code, 'CONVERSATION_EXPIRED')
  assert.equal(page(f.reply(continued)).closed, true)
  assert.equal(f.saved().met, true)
  assert.equal(f.saved().closes, 1)
})

test('T no/forget and current insufficient-funds/already-trained/probe-refusal retain ordinary continuation', () => {
  for (const path of ['forget', 'no', 'funds', 'already', 'probe'] as const) {
    const f = fixture(),
      menu = page(f.reply(page(f.talk())))
    if (path === 'forget') {
      assert.equal(page(f.reply(menu, 'forget')).nodeId, '82')
      continue
    }
    if (path === 'already') f.changeSaved({ tier: 1 })
    if (path === 'probe') f.controls.probeAllowed = false
    const next = page(f.reply(menu, 'training:0'))
    if (path === 'already' || path === 'probe') {
      assert.equal(next.text, path === 'already' ? 'Owned already' : 'Owned too low')
      assert.equal(page(f.reply(next)).nodeId, '82')
    } else if (path === 'no') assert.equal(page(f.reply(next, 'no')).nodeId, '82')
    else {
      f.changeSaved({ gold: 10 })
      const refused = page(f.reply(next, 'yes'))
      assert.equal(refused.text, 'Owned funds')
      assert.equal(page(f.reply(refused)).nodeId, '82')
    }
    assert.equal(f.saved().npcGold, 0)
    assert.equal(f.saved().tier, path === 'already' ? 1 : 0)
  }
})

test('H college3 exposes actual minor/major menus, quoted spell, staged queue and source82 acknowledgement', () => {
  const f = fixture('H:'),
    healing = page(f.reply(page(f.talk())))
  assert.deepEqual(
    healing.options!.map(row => row.id),
    ['minor-magic', 'major-magic', 'forget'],
  )
  const minor = page(f.reply(healing, 'minor-magic'))
  assert.deepEqual(
    minor.options!.map(row => row.id),
    ['spell:60', 'spell:62', 'forget'],
  )
  assert.equal(minor.options![1]!.text, 'Owned cast Owned spell62')
  const payment = page(f.reply(minor, 'spell:62'))
  assert.equal(payment.text, 'Owned fee 134')
  assert.deepEqual(f.saved().queued, [])
  const acknowledgement = page(f.reply(payment, 'yes'))
  assert.equal(acknowledgement.text, 'Owned queued')
  assert.deepEqual(f.saved().queued, [{ kind: 'spell', value: 62, flags: 2 }])
  assert.equal(f.saved().gold, 266)
  assert.equal(page(f.reply(acknowledgement)).nodeId, '82')
})

test('H real skill option requires kit; immediate follower is free while queue ancestor flag is distinct', () => {
  const f = fixture('H:')
  f.controls.kit = true
  f.controls.immediate = true
  f.controls.pcLeader = true
  const healing = page(f.reply(page(f.talk())))
  assert.equal(healing.options![0]!.text, 'Owned use Owned Healing')
  const acknowledgement = page(f.reply(healing, 'skill:10'))
  assert.equal(acknowledgement.text, 'Owned queued')
  assert.equal(f.saved().gold, 400)
  assert.deepEqual(f.saved().queued, [{ kind: 'skill', value: 'owned:kit', flags: 0 }])
  assert.equal(
    f.calls.some(row => row[0] === 'fee'),
    false,
  )
  assert.equal(page(f.reply(acknowledgement)).nodeId, '82')
})

test('C reads same-draft SS before the exact NPC story row and retains ordinary82', () => {
  const f = fixture('C:', 'ss9, lf31 1'),
    story = page(f.reply(page(f.talk())))
  assert.equal(story.text, 'Owned ninth story')
  assert.equal(story.options![0]!.text, 'Owned Thanks')
  assert.equal(f.saved().story, 9)
  assert.deepEqual(
    f.calls.filter(row => row[0] === 'story'),
    [['story', 9]],
  )
  assert.equal(page(f.reply(story)).nodeId, '82')
  assert.equal(f.saved().story, 9)
})

test('service replies obey socket, epoch, revision, position, offered-option and replay acceptance', () => {
  const f = fixture(),
    menu = page(f.reply(page(f.talk())))
  assert.equal(f.reply(menu, 'training:0', f.foreign).code, 'CONVERSATION_EXPIRED')
  assert.equal(f.reply(menu, 'yes').code, 'INVALID_OPTION')
  f.staleRevision()
  assert.equal(f.reply(menu).code, 'CONVERSATION_EXPIRED')
  const travel = fixture(),
    travelled = page(travel.reply(page(travel.talk())))
  travel.epoch()
  assert.equal(travel.reply(travelled).code, 'CONVERSATION_EXPIRED')
  const moved = fixture(),
    moving = page(moved.reply(page(moved.talk())))
  moved.actor.base.location.x++
  assert.equal(moved.reply(moving).code, 'TARGET_CHANGED')
})

test('missing/asynchronous source capabilities fault atomically and keep the last issued page', async () => {
  for (const kind of ['absent', 'factory', 'missing', 'read'] as const) {
    const f = fixture(),
      initial = page(f.talk())
    let current = initial
    if (kind === 'read') {
      current = page(f.reply(initial))
      f.controls.asyncRead = true
    }
    if (kind === 'absent') f.controls.noFactory = true
    if (kind === 'factory') f.controls.asyncFactory = true
    if (kind === 'missing') f.controls.missing = 'transferFee'
    const saved = f.saved(),
      script = f.engine.snapshot(),
      active = f.conversations.active
    const result = f.reply(current)
    assert.equal(result.code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.match(result.message!, /serviceHost|synchronously/)
    assert.deepEqual(f.saved(), saved)
    assert.deepEqual(f.engine.snapshot(), script)
    assert.strictEqual(f.conversations.active, active)
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('late apply, fee and queued-action faults restore LF, service cursor, money, training, RNG and effects', () => {
  for (const kind of ['apply', 'fee', 'queue', 'text'] as const) {
    const tables = serviceTables()
    if (kind === 'text')
      tables.find(row => row.sourceEntry === 'mes/gd_cls_m2m.mes')!.entries.find(row => row.id === 6350)!.text =
        'Owned broken @missing@'
    const f = fixture(kind === 'queue' ? 'H:' : 'T:10', 'lf31 1', tables),
      menu = page(f.reply(page(f.talk())))
    const payment =
      kind === 'queue'
        ? page(f.reply(page(f.reply(menu, 'major-magic')), 'spell:61'))
        : page(f.reply(menu, 'training:0'))
    const saved = f.saved(),
      script = f.engine.snapshot(),
      active = f.conversations.active
    f.controls.failApply = kind === 'apply'
    f.controls.failFee = kind === 'fee'
    f.controls.failQueue = kind === 'queue'
    assert.equal(f.reply(payment, 'yes').code, 'ORIGINAL_DIALOGUE_FAULT')
    assert.deepEqual(f.saved(), saved)
    assert.deepEqual(f.engine.snapshot(), script)
    assert.strictEqual(f.conversations.active, active)
    if (kind !== 'text') {
      f.controls.failApply = false
      f.controls.failFee = false
      f.controls.failQueue = false
      assert.equal(page(f.reply(payment, 'yes')).text, kind === 'queue' ? 'Owned queued' : 'Owned trained')
    }
  }
})

test('close/invalidate/dispose revoke service pages and failed close preserves the issued cursor', () => {
  const f = fixture(),
    menu = page(f.reply(page(f.talk()))),
    before = f.saved(),
    active = f.conversations.active
  f.controls.closeFail = true
  assert.throws(() => f.conversations.invalidate(), /Owned close rejection/)
  assert.deepEqual(f.saved(), before)
  assert.strictEqual(f.conversations.active, active)
  f.controls.closeFail = false
  assert.equal(f.conversations.invalidate(f.foreign), false)
  assert.equal(f.conversations.invalidate(f.socket), true)
  assert.equal(f.saved().met, true)
  assert.equal(f.reply(menu).code, 'CONVERSATION_EXPIRED')
  const g = fixture(),
    stale = page(g.reply(page(g.talk())))
  g.conversations.dispose()
  assert.equal(g.reply(stale).code, 'CONVERSATION_EXPIRED')
})

test('generated service text keeps class/dumb/gender offsets, exact story selection and source override speech', () => {
  const resolver = textApi.createOriginalDialogueTextResolver(
      document([
        table('gd_cls_dumb_f2m', [[1000, 'Owned dumb fee %d%%']]),
        table('gd_cls_dumb_pc2f', [[1350, 'Owned dumb thanks']]),
        table('gd_dumb_pc2f', [
          [900, 'Owned dumb use %s'],
          [1000, 'Owned dumb cast %s'],
        ]),
        ...(['m2m', 'm2f', 'f2f', 'f2m'] as const).map((gender, index) =>
          table(`gd_sto_${gender}`, [
            [905, `Owned directed${index} @pcname@`],
            [906, 'Wrong neighboring race'],
          ]),
        ),
      ]),
    ),
    draws: number[][] = [],
    random = (min: number, max: number) => {
      draws.push([min, max])
      return max
    }
  assert.equal(
    resolver.service(
      { kind: 'npc-price', base: 1000, amount: 134 },
      greeting({ npcGender: 0, npcDumb: true }),
      null,
      random,
    ).text,
    'Owned dumb fee 134%',
  )
  assert.equal(
    resolver.service({ kind: 'pc-class', base: 1000 }, greeting({ npcGender: 0, pcDumb: true }), null, random).text,
    'Owned dumb thanks',
  )
  assert.equal(
    resolver.service(
      { kind: 'pc-skill', start: 900, end: 999, skillId: 10, skillName: 'Owned 100% Healing' },
      greeting({ npcGender: 0, pcDumb: true }),
      null,
      random,
    ).text,
    'Owned dumb use Owned 100% Healing',
  )
  assert.equal(
    resolver.service(
      { kind: 'pc-spell', start: 1000, end: 1099, spellId: 60, spellName: 'Owned spell' },
      greeting({ npcGender: 0, pcDumb: true }),
      null,
      random,
    ).text,
    'Owned dumb cast Owned spell',
  )
  const before = draws.length
  for (const [npcGender, pcGender, index] of [
    [1, 1, 0],
    [1, 0, 1],
    [0, 0, 2],
    [0, 1, 3],
  ] as const) {
    const resolved = resolver.service(
      { kind: 'npc-story', storyState: 9 },
      greeting({ npcGender, pcGender }),
      null,
      random,
    )
    assert.equal(resolved.text, `Owned directed${index} Owned PC`)
    assert.equal(resolved.provenance.recordId, 905)
    assert.equal(resolved.provenance.range, undefined)
  }
  assert.equal(draws.length, before, 'exact NPC story lookup consumes no RNG')
  const override = program(
    [
      { ...npc(10000, '', 'Owned fee override %d'), speechIdText: '7' },
      { ...npc(10009, '', 'Owned story override'), speechIdText: '8' },
    ],
    31,
  )
  const rejectRandom = () => {
    throw new Error('Override must not draw')
  }
  assert.equal(
    resolver.service({ kind: 'npc-price', base: 1000, amount: 2 }, greeting(), override, rejectRandom).speechId,
    (31 << 16) | 7,
  )
  assert.equal(
    resolver.service({ kind: 'npc-story', storyState: 9 }, greeting(), override, rejectRandom).speechId,
    (31 << 16) | 8,
  )
})

test('missing service tables, sparse ranges, wrong formats and missing exact story rows reject without fabricated text', () => {
  for (const value of ['Owned %s', 'Owned %d and %d', 'Owned %04d', 'Owned trailing%']) {
    const resolver = textApi.createOriginalDialogueTextResolver(document([table('gd_cls_m2m', [[1350, value]])]))
    assert.throws(
      () => resolver.service({ kind: 'npc-price', base: 1000, amount: 2 }, greeting(), null, () => 0),
      /single-argument format/,
    )
  }
  const resolver = textApi.createOriginalDialogueTextResolver(
    document([
      table('gd_sto_m2m', [[906, 'Owned neighbor']]),
      table('gd_pc2m', [
        [900, 'Owned %s'],
        [902, 'Owned sparse %s'],
      ]),
    ]),
  )
  assert.throws(
    () => resolver.service({ kind: 'npc-story', storyState: 9 }, greeting(), null, () => 0),
    /Missing exact/,
  )
  assert.throws(
    () =>
      resolver.service(
        { kind: 'pc-skill', start: 900, end: 999, skillId: 10, skillName: 'Owned Healing' },
        greeting(),
        null,
        () => 0,
      ),
    /noncontiguous/,
  )
  assert.throws(
    () => resolver.service({ kind: 'npc-class', base: 3000 }, greeting(), null, () => 0),
    /Missing declared/,
  )
  assert.throws(
    () => resolver.service({ kind: 'npc-story', storyState: 0x7fffffff - 10000 }, greeting(), null, () => 0),
    /native signed arithmetic/,
  )
})
