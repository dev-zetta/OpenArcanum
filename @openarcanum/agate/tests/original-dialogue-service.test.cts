// SPDX-License-Identifier: GPL-3.0-or-later
import type * as Service from '../src/server/dialogue/OriginalDialogueService'
import type ScriptEngine from '../dist-types/shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft, ScriptDefinition } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: typeof Service,
  Engine: typeof ScriptEngine,
  flow: typeof import('../dist-types/shared/scripting/ScriptApi').flow
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export * as api from './server/dialogue/OriginalDialogueService.ts';export {default as Engine} from './shared/scripting/ScriptEngine.ts';export {flow} from './shared/scripting/ScriptApi.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-dialogue-service-tests.ts',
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
  ;({ api, Engine, flow } = compiled.exports)
})
const target = Object.freeze({ kind: 'dialogue-line' as const, line: 82 })
function page(
  result: Service.OriginalDialogueServiceResult,
): Extract<Service.OriginalDialogueServiceResult, { kind: 'page' }> {
  assert.equal(result.kind, 'page')
  if (result.kind !== 'page') throw new Error('Expected source service page')
  return result
}
function fixture() {
  let saved = { tier: 0, pcGold: 400, npcGold: 0, trainingWrites: [] as number[], queues: [] as unknown[] }
  const facts = {
    level: 1,
    npcLevel: 12,
    npcTraining: 2,
    college: 3,
    reaction: 33,
    immediate: false,
    pcLeader: false,
    kit: null as Service.OriginalServiceItem | null,
    sourceFlags: 0,
    targetType: 15,
    story: 9,
  }
  const trace: unknown[][] = [],
    candidates = new WeakMap<ScriptTransactionDraft, typeof saved>(),
    controls = { failTextBase: -1, vetoFee: false, failQueue: false }
  const definition: ScriptDefinition = {
    id: 'owned:prior',
    name: 'Owned prior effects',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        ctx.shared.variable(0).value = 99
        ctx.game.random(0, 100)
        return flow.skipDefault()
      },
    },
  }
  const engine = new Engine({
    host: { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
    seed: 123,
    resolver: {
      contentIdentity: 'owned-dialogue-services-v1',
      resolve: id => (id === definition.id ? definition : undefined),
    },
  })
  function current(draft: ScriptTransactionDraft) {
    return candidates.get(draft) ?? saved
  }
  function candidate(draft: ScriptTransactionDraft) {
    let next = candidates.get(draft)
    if (!next) {
      const before = saved,
        after = structuredClone(saved)
      next = after
      candidates.set(draft, after)
      draft.enlist({
        apply() {
          saved = after
        },
        rollback() {
          saved = before
        },
      })
    }
    return next
  }
  function host(draft: ScriptTransactionDraft): Service.OriginalDialogueServiceHost {
    return {
      guard: draft.guard.bind(draft),
      text(request) {
        trace.push(['text', request])
        draft.random(0, 100)
        if ('base' in request && request.base === controls.failTextBase) throw new Error('Owned late source text fault')
        return { text: 'Owned ' + JSON.stringify(request), speechId: -1 }
      },
      basicSkillName(skill) {
        trace.push(['skill-name', skill])
        return `Owned skill${skill}`
      },
      spellName(spell) {
        trace.push(['spell-name', spell])
        return `Owned spell${spell}`
      },
      pcTraining(skill) {
        trace.push(['pc-training', skill])
        return current(draft).tier
      },
      setPcTraining(skill, tier) {
        trace.push(['set-training', skill, tier])
        const row = candidate(draft)
        if (tier === 1 && facts.level < 1) return row.tier
        row.tier = tier
        row.trainingWrites.push(tier)
        return tier
      },
      npcHealingCollege() {
        trace.push(['college'])
        return facts.college
      },
      healingSupplementary() {
        trace.push(['supplementary'])
        return facts.kit
      },
      healingPermission(item) {
        trace.push(['permission', item?.id ?? null])
        return api.originalDialogueHealingPermission(facts.sourceFlags, facts.targetType, item)
      },
      npcHealingLevel() {
        trace.push(['npc-level'])
        return facts.npcLevel
      },
      npcHealingTraining() {
        trace.push(['npc-training'])
        return facts.npcTraining
      },
      npcIsImmediatePcFollower() {
        trace.push(['immediate-leader'])
        return facts.immediate
      },
      npcHasPcLeader() {
        trace.push(['pc-leader'])
        return facts.pcLeader
      },
      effectiveReaction() {
        trace.push(['reaction'])
        return facts.reaction
      },
      pcGold() {
        trace.push(['pc-gold'])
        return current(draft).pcGold
      },
      transferFee(amount) {
        trace.push(['fee', amount])
        if (controls.vetoFee) throw new Error('Owned unsupported fee transfer')
        const row = candidate(draft)
        row.pcGold -= amount
        row.npcGold += amount
      },
      queueHealingSkill(itemId, flags) {
        trace.push(['queue-skill', itemId, flags])
        if (controls.failQueue) throw new Error('Owned unsupported skill queue')
        candidate(draft).queues.push(['skill', itemId, flags])
      },
      queueHealingSpell(spell, flags) {
        trace.push(['queue-spell', spell, flags])
        if (controls.failQueue) throw new Error('Owned unsupported spell queue')
        candidate(draft).queues.push(['spell', spell, flags])
      },
      storyState() {
        trace.push(['story'])
        return facts.story
      },
    }
  }
  function prepare(
    action: (
      value: Service.OriginalDialogueServiceHost,
      draft: ScriptTransactionDraft,
    ) => Service.OriginalDialogueServiceResult,
  ) {
    let result: Service.OriginalDialogueServiceResult | undefined,
      value: Service.OriginalDialogueServiceHost | undefined
    const transaction = engine.prepareDraft(draft => {
      value = host(draft)
      result = action(value, draft)
    })
    return { result: result!, transaction, host: value! }
  }
  function run(action: (value: Service.OriginalDialogueServiceHost) => Service.OriginalDialogueServiceResult) {
    const prepared = prepare(action)
    prepared.transaction.commit()
    return prepared.result
  }
  return {
    facts,
    controls,
    trace,
    engine,
    host,
    prepare,
    get saved() {
      return saved
    },
    begin: (action: Service.OriginalDialogueServiceAction) =>
      page(run(value => api.beginOriginalDialogueService(action, target, value))),
    choose: (state: Service.OriginalDialogueServiceState, id: string) =>
      run(value => api.chooseOriginalDialogueService(state, id, value)),
  }
}

test('training menu, native eligibility probe/reset, reaction-adjusted payment and real setter preserve82', () => {
  const f = fixture(),
    start = f.begin({ action: 'training', skillIds: [10] })
  assert.deepEqual(
    start.page.options.map(row => row.id),
    ['training:0', 'forget'],
  )
  assert.deepEqual(f.trace.slice(0, 3), [
    ['text', { kind: 'npc-class', base: 3000 }],
    ['skill-name', 10],
    ['text', { kind: 'pc-generic', start: 800, end: 899 }],
  ])
  const price = page(f.choose(start.state, 'training:0'))
  assert.equal(price.state.phase, 'payment')
  assert.match(price.page.speech.text, /"amount":134/)
  assert.equal(f.saved.tier, 0)
  assert.deepEqual(f.saved.trainingWrites, [1, 0])
  assert.equal(f.saved.pcGold, 400)
  const done = page(f.choose(price.state, 'yes'))
  assert.match(done.page.speech.text, /"base":6000/)
  assert.match(done.page.options[0]!.text, /"kind":"pc-class"/)
  assert.equal(f.saved.tier, 1)
  assert.equal(f.saved.pcGold, 266)
  assert.equal(f.saved.npcGold, 134)
  assert.deepEqual(f.saved.trainingWrites, [1, 0, 1])
  assert.deepEqual(f.choose(done.state, 'acknowledge'), { kind: 'target', target })
})

test('already-trained and insufficient-skill pages use distinct4000/5000 text with one600 acknowledgement', () => {
  const trained = fixture()
  const t = trained.begin({ action: 'training', skillIds: [10] })
  trained.facts.level = 1
  // Complete one native training first, then ask again.
  const paid = page(trained.choose(t.state, 'training:0'))
  trained.choose(paid.state, 'yes')
  trained.trace.length = 0
  const already = page(trained.choose(t.state, 'training:0'))
  assert.match(already.page.speech.text, /"base":4000/)
  assert.deepEqual(
    trained.trace.filter(row => row[0] === 'set-training'),
    [],
  )
  const novice = fixture()
  novice.facts.level = 0
  const unavailable = page(novice.choose(novice.begin({ action: 'training', skillIds: [10] }).state, 'training:0'))
  assert.match(unavailable.page.speech.text, /"base":5000/)
  assert.match(unavailable.page.options[0]!.text, /"start":600/)
  assert.deepEqual(
    novice.trace.filter(row => row[0] === 'set-training'),
    [['set-training', 10, 1]],
  )
  assert.deepEqual(novice.choose(unavailable.state, 'acknowledge'), { kind: 'target', target })
  assert.equal(novice.saved.pcGold, 400)
})

test('payment rechecks PC-only funds, insufficient funds and No retain82 without granting service', () => {
  const f = fixture(),
    quote = page(f.choose(f.begin({ action: 'training', skillIds: [10] }).state, 'training:0'))
  assert.deepEqual(f.choose(quote.state, 'no'), { kind: 'target', target })
  assert.equal(f.saved.pcGold, 400)
  // Funds can change after the prompt. This is not a party-wallet check.
  f.saved.pcGold = 133
  const noMoney = page(f.choose(quote.state, 'yes'))
  assert.match(noMoney.page.speech.text, /"base":2000/)
  assert.equal(f.saved.tier, 0)
  assert.equal(f.saved.pcGold, 133)
  assert.deepEqual(f.choose(noMoney.state, 'acknowledge'), { kind: 'target', target })
})

test('Healing college3 has native minor/major menus60/62 and61, including speech-before-facts/text order', () => {
  const f = fixture(),
    main = f.begin({ action: 'healing' })
  assert.deepEqual(
    main.page.options.map(row => row.id),
    ['minor-magic', 'major-magic', 'forget'],
  )
  assert.deepEqual(f.trace.slice(0, 4), [
    ['text', { kind: 'npc-class', base: 14000 }],
    ['college'],
    ['supplementary'],
    ['permission', null],
  ])
  const minor = page(f.choose(main.state, 'minor-magic')),
    major = page(f.choose(main.state, 'major-magic'))
  assert.deepEqual(
    minor.page.options.map(row => row.id),
    ['spell:60', 'spell:62', 'forget'],
  )
  assert.deepEqual(
    major.page.options.map(row => row.id),
    ['spell:61', 'forget'],
  )
  assert.equal(f.saved.queues.length, 0, 'offering a spell never changes HP or casts it')
  const quote = page(f.choose(minor.state, 'spell:62'))
  assert.match(quote.page.speech.text, /"amount":134/)
  const queued = page(f.choose(quote.state, 'yes'))
  assert.deepEqual(f.saved.queues, [['spell', 62, 2]])
  assert.match(queued.page.speech.text, /"base":15000/)
  assert.deepEqual(f.choose(queued.state, 'acknowledge'), { kind: 'target', target })
})

test('healing college boundaries preserve native option availability and resurrection only at5', () => {
  for (const college of [0, 1, 2, 3, 4, 5]) {
    const f = fixture()
    f.facts.college = college
    f.facts.kit = { id: 'owned-kit', type: 14, genericFlags: 8 }
    const main = f.begin({ action: 'healing' })
    assert.deepEqual(
      main.page.options.map(row => row.id),
      [
        'skill:10',
        ...(college > 0 ? ['minor-magic'] : []),
        ...(college > 1 ? ['major-magic'] : []),
        ...(college === 5 ? ['spell:64'] : []),
        'forget',
      ],
    )
    if (college > 0)
      assert.deepEqual(
        page(f.choose(main.state, 'minor-magic')).page.options.map(row => row.id),
        ['spell:60', ...(college > 2 ? ['spell:62'] : []), 'forget'],
      )
    if (college > 1)
      assert.deepEqual(
        page(f.choose(main.state, 'major-magic')).page.options.map(row => row.id),
        ['spell:61', 'forget'],
      )
  }
})

test('skill fee uses(level+2)*(tier+1), native price1 becomes2, and free immediate follower differs from PC-leader queue flag', () => {
  assert.equal(api.originalDialogueSkillServicePrice(12, 2), 42)
  for (const [immediate, pcLeader, amount, flags] of [
    [false, false, 56, 0x2000],
    [false, true, 56, 0],
    [true, true, 0, 0],
  ] as const) {
    const f = fixture()
    Object.assign(f.facts, { immediate, pcLeader, kit: { id: 'owned-kit', type: 14, genericFlags: 8 } })
    const selected = page(f.choose(f.begin({ action: 'healing' }).state, 'skill:10'))
    const completed = immediate ? selected : page(f.choose(selected.state, 'yes'))
    assert.deepEqual(f.saved.queues, [['skill', 'owned-kit', flags]])
    assert.equal(f.saved.pcGold, 400 - amount)
    assert.equal(
      f.trace.some(row => row[0] === 'reaction'),
      !immediate,
    )
    assert.equal(
      f.trace.some(row => row[0] === 'pc-gold'),
      !immediate,
    )
    assert.match(completed.page.speech.text, /"base":15000/)
  }
  const minimum = fixture()
  Object.assign(minimum.facts, {
    reaction: 100,
    npcLevel: 0,
    npcTraining: 0,
    kit: { id: 'owned-kit', type: 14, genericFlags: 8 },
  })
  const quote = page(minimum.choose(minimum.begin({ action: 'healing' }).state, 'skill:10'))
  assert.match(quote.page.speech.text, /"amount":2/)
})

test('native Healing permission validates item/target but tests source mechanical/undead flags, not target flags', () => {
  const item = { id: 'owned-kit', type: 14, genericFlags: 8 }
  assert.equal(api.originalDialogueHealingPermission(0, 15, item), 0)
  assert.equal(api.originalDialogueHealingPermission(0, 16, item), 0)
  for (const flags of [4, 0x20000000, 0x20000004])
    assert.equal(api.originalDialogueHealingPermission(flags, 15, item), 2)
  assert.equal(api.originalDialogueHealingPermission(0, null, item), 2)
  assert.equal(api.originalDialogueHealingPermission(0, 14, item), 2)
  assert.equal(api.originalDialogueHealingPermission(0, 15, null), 1)
  assert.equal(api.originalDialogueHealingPermission(0, 15, { ...item, genericFlags: 2 }), 1)
  assert.equal(api.originalDialogueHealingPermission(0, 15, { ...item, type: 7 }), 1)
})

test('story reads actual current state then source story speech and PC-class acknowledgement, preserving82 without effects', () => {
  const f = fixture(),
    story = f.begin({ action: 'story' })
  assert.deepEqual(f.trace, [
    ['story'],
    ['text', { kind: 'npc-story', storyState: 9 }],
    ['text', { kind: 'pc-class', base: 1000 }],
  ])
  assert.deepEqual(
    story.page.options.map(row => row.id),
    ['acknowledge'],
  )
  assert.deepEqual(f.choose(story.state, 'acknowledge'), { kind: 'target', target })
  assert.equal(f.saved.pcGold, 400)
  assert.deepEqual(f.saved.queues, [])
})

test('late text/fee/queue failures roll back real ScriptDraft money/training/RNG and never publish a completed service', () => {
  for (const failure of ['text', 'fee', 'queue']) {
    const f = fixture(),
      action = failure === 'text' ? { action: 'training' as const, skillIds: [10] } : { action: 'healing' as const }
    const initial = f.begin(action),
      selected =
        failure === 'text'
          ? page(f.choose(initial.state, 'training:0'))
          : page(f.choose(page(f.choose(initial.state, 'minor-magic')).state, 'spell:60'))
    const saved = f.saved,
      snapshot = f.engine.snapshot()
    if (failure === 'text') f.controls.failTextBase = 6000
    if (failure === 'fee') f.controls.vetoFee = true
    if (failure === 'queue') f.controls.failQueue = true
    assert.throws(() => f.prepare(host => api.chooseOriginalDialogueService(selected.state, 'yes', host)))
    assert.strictEqual(f.saved, saved)
    assert.deepEqual(f.engine.snapshot(), snapshot)
  }
})

test('missing facts, forged cursors/options and asynchronous providers fail inside the draft fault boundary', async () => {
  const f = fixture(),
    start = f.begin({ action: 'training', skillIds: [10] }),
    before = f.engine.snapshot()
  for (const run of [
    (host: Service.OriginalDialogueServiceHost) =>
      api.chooseOriginalDialogueService(structuredClone(start.state), 'training:0', host),
    (host: Service.OriginalDialogueServiceHost) => api.chooseOriginalDialogueService(start.state, 'forged', host),
    (host: Service.OriginalDialogueServiceHost) => {
      host.pcTraining = () => undefined!
      return api.chooseOriginalDialogueService(start.state, 'training:0', host)
    },
    (host: Service.OriginalDialogueServiceHost) => {
      host.pcTraining = (() => Promise.reject(new Error('Owned async fact'))) as unknown as typeof host.pcTraining
      return api.chooseOriginalDialogueService(start.state, 'training:0', host)
    },
  ]) {
    assert.throws(() =>
      f.engine.prepareDraft(draft => {
        draft.invoke({ scriptId: 'owned:prior' })
        try {
          run(f.host(draft))
        } catch {}
      }),
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
  await new Promise(resolve => setImmediate(resolve))
  const prepared = f.prepare(host => api.chooseOriginalDialogueService(start.state, 'forget', host))
  assert.throws(
    () => api.chooseOriginalDialogueService(start.state, 'forget', prepared.host),
    (error: unknown) => !!error && typeof error === 'object' && 'code' in error && error.code === 'EXPIRED_DRAFT',
  )
  assert.ok(Object.isFrozen(start.state) && Object.isFrozen(start.state.choices) && Object.isFrozen(start.page.options))
})
