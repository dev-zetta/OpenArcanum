// SPDX-License-Identifier: GPL-3.0-or-later
// SDK contract tests with an owned transactional campaign host. Source service
// and reward replay acceptance remain in the original campaign tests.
import type {
  ScriptDefinition,
  ScriptTransactionDraft,
  ScriptHost,
  ServerHandler,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default,
  api: typeof import('../dist-types/shared/scripting/ScriptApi')
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: [
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts'",
        "export * as api from './@openarcanum/agate/src/shared/scripting/ScriptApi.ts'",
      ].join('\n'),
      sourcefile: 'scripting-original-campaign.ts',
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const file = __filename + '.bundle.cjs',
    compiled = new Module(file, module) as InstanceType<typeof Module> & { _compile(text: string, file: string): void }
  compiled.filename = file
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, file)
  ;({ Engine, api } = compiled.exports)
})
interface CampaignState {
  quests: Record<string, number>
  fate: number
  calls: { targetId: string | null; giver: string | null; script: string; questId: number; state: number }[]
}
function fixture(
  handler: ServerHandler,
  options: { missing?: boolean; lateFailure?: boolean; invalidResult?: unknown; child?: ServerHandler } = {},
) {
  let state: CampaignState = { quests: { 'pc:1000': 0, 'module:1000': 2 }, fate: 0, calls: [] }
  const pending = new WeakMap<ScriptTransactionDraft, { before: CampaignState; after: CampaignState }>(),
    messages: string[] = []
  const objects = new Map([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['npc', { id: 'npc', type: 'Npc' }],
    ['other', { id: 'other', type: 'Pc' }],
  ])
  let engine: InstanceType<typeof Engine>
  const current = (draft?: ScriptTransactionDraft) => {
    if (draft) engine.assertDraft(draft)
    return (draft && pending.get(draft)?.after) || state
  }
  const change = (draft: ScriptTransactionDraft) => {
    engine.assertDraft(draft)
    let candidate = pending.get(draft)
    if (!candidate) {
      candidate = { before: state, after: structuredClone(state) }
      pending.set(draft, candidate)
      const captured = candidate
      let applied = false
      draft.enlist({
        preflightApply() {
          assert.ok(state === captured.before, 'owned candidate became stale')
        },
        apply() {
          state = captured.after
          applied = true
        },
        rollback() {
          if (applied) state = captured.before
        },
      })
    }
    return candidate.after
  }
  const unavailable = () => {
    throw Error('Unexpected authored campaign operation')
  }
  const campaign: NonNullable<ScriptHost['campaign']> = {
    storyState: unavailable,
    advanceStory: unavailable,
    questState: (id, quest, draft) => current(draft).quests[`${id ?? 'module'}:${quest}`] ?? 0,
    advanceQuest: unavailable,
    knowsRumor: unavailable,
    learnRumor: unavailable,
    areaKnown: unavailable,
    revealArea: unavailable,
    skillTraining: unavailable,
    train: unavailable,
    ...(!options.missing
      ? {
          setQuestState(
            id: string | null,
            questId: number,
            value: number,
            draft: ScriptTransactionDraft,
            invocation: Readonly<import('../dist-types/shared/scripting/ScriptApi').ScriptInvocation>,
          ) {
            const candidate = change(draft)
            candidate.quests[`${id ?? 'module'}:${questId}`] = value
            candidate.calls.push({
              targetId: id,
              giver: invocation.attacheeId ?? null,
              script: invocation.scriptId,
              questId,
              state: value,
            })
            return options.invalidResult as void
          },
          grantFatePoint(_id: string, draft: ScriptTransactionDraft) {
            change(draft).fate++
            return options.invalidResult as void
          },
        }
      : {}),
  }
  const definitions: ScriptDefinition[] = [
    { id: 'owned:1', name: 'Owned original campaign dispatch', realm: 'server', entryPoints: { 0: handler } },
    ...(options.child
      ? [
          {
            id: 'owned:2',
            name: 'Owned nested campaign dispatch',
            realm: 'server' as const,
            entryPoints: { 0: options.child },
          },
        ]
      : []),
  ]
  engine = new Engine({
    seed: 12,
    resolver: { contentIdentity: 'owned-native-campaign', resolve: id => definitions.find(row => row.id === id) },
    host: {
      getObject: id => objects.get(id) ?? null,
      isOff: () => false,
      select: selector => (selector === 2 || selector === 3 ? [objects.get('pc')!, objects.get('other')!] : []),
      campaign,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation: effect => {
        assert.ok(effect.type === 'message')
        messages.push(effect.text)
      },
      finalizeDraft() {},
      ...(options.lateFailure
        ? {
            prepareFinalizedWorld: () => ({
              apply() {
                throw Error('Owned campaign late failure')
              },
              rollback() {},
            }),
          }
        : {}),
    },
  })
  return {
    engine,
    messages,
    get state() {
      return state
    },
    run: () => engine.prepare({ scriptId: 'owned:1', attacheeId: 'npc', playerId: 'pc' }),
  }
}

test('SCR6/16/117 share pending quest and Fate effects; rollback restores the exact prior host and engine state', () => {
  const f = fixture(ctx => {
      ctx.game.actions.setPcQuestState(ctx.playerObject, 1000, 2)
      assert.equal(ctx.game.conditions.pcQuestState(ctx.playerObject, 1000, 2), true)
      ctx.game.actions.grantOneFatePoint(ctx.playerObject)
      ctx.shared.variable(1).value = 9
      return api.flow.runDefault()
    }),
    before = f.state,
    script = f.engine.snapshot(),
    transaction = f.run()
  assert.ok(f.state === before)
  assert.equal(transaction.runDefault, true)
  transaction.commit()
  assert.equal(f.state.fate, 1)
  assert.equal(f.state.quests['pc:1000'], 2)
  assert.deepEqual(f.state.calls, [{ targetId: 'pc', giver: 'npc', script: 'owned:1', questId: 1000, state: 2 }])
  transaction.rollback()
  assert.ok(f.state === before)
  assert.deepEqual(f.engine.snapshot(), script)
})

test('SCR6 uses the module quest for null/non-PC, preserves any/every nonempty semantics and validates empty operands', () => {
  const f = fixture(ctx => {
    assert.equal(ctx.game.conditions.pcQuestState(null, 1000, 2), true)
    assert.equal(ctx.game.conditions.pcQuestState(ctx.attachee, 1000, 2), true)
    assert.equal(ctx.game.conditions.pcQuestState(ctx.game.select(2), 1000, 0), true)
    ctx.game.setQuestState(ctx.playerObject, 1000, 2)
    assert.equal(ctx.game.conditions.pcQuestState(ctx.game.select(2), 1000, 0), false)
    assert.equal(ctx.game.conditions.pcQuestState(ctx.game.select(3), 1000, 0), true)
    assert.equal(ctx.game.conditions.pcQuestState(ctx.game.select(4), 1000, 0), false)
    assert.throws(() => ctx.game.conditions.pcQuestState(ctx.game.select(4), {} as any, 0), /numeric operand/)
    return api.flow.skipDefault()
  })
  assert.throws(() => f.run(), /numeric operand/)
  assert.equal(f.state.quests['pc:1000'], 0, 'caught operand fault still poisons the whole invocation')
})

test('SCR117 null and non-PC are no-ops without a Fate capability; a PC fault rolls back earlier RNG, state and messages', () => {
  const ignored = fixture(
    ctx => {
      ctx.game.actions.grantOneFatePoint(null)
      ctx.game.grantFatePoint(ctx.attachee)
      return api.flow.runDefault()
    },
    { missing: true },
  )
  ignored.run().commit()
  assert.equal(ignored.state.fate, 0)
  const f = fixture(
    ctx => {
      ctx.shared.variable(1).value = 99
      ctx.game.random(1, 100)
      ctx.ui.message('pending')
      ctx.at(7, 'grantOneFatePoint', 117)
      ctx.game.actions.grantOneFatePoint(ctx.playerObject)
    },
    { missing: true },
  )
  const before = f.engine.snapshot()
  assert.throws(() => f.run(), /Fate awards are unavailable/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.state.fate, 0)
  assert.deepEqual(f.messages, [])
})

test('SCR16 retains captured target order and the nested call actual attachee rather than the outer giver', () => {
  const f = fixture(
    ctx => {
      ctx.game.actions.setPcQuestState(ctx.game.select(2), 1000, 1)
      ctx.game.call('owned:2', 0, { attacheeId: 'other' })
      ctx.game.setQuestState(ctx.playerObject, 1000, 3)
      return api.flow.runDefault()
    },
    {
      child: ctx => {
        ctx.game.setQuestState(ctx.playerObject, 1000, 2)
        return api.flow.runDefault()
      },
    },
  )
  const transaction = f.run()
  transaction.commit()
  transaction.flushEffects()
  assert.deepEqual(
    f.state.calls.map(row => [row.targetId, row.giver, row.script, row.state]),
    [
      ['pc', 'npc', 'owned:1', 1],
      ['other', 'npc', 'owned:1', 1],
      ['pc', 'other', 'owned:2', 2],
      ['pc', 'npc', 'owned:1', 3],
    ],
  )
})

test('SCR16 retains scalar null and nil loop focus while quantified empty producers stay empty', () => {
  const f = fixture(ctx => {
    ctx.game.actions.setPcQuestState(null, 1000, 2)
    ctx.game.actions.setPcQuestState(ctx.game.select(10), 1000, 3)
    ctx.game.actions.setPcQuestState(ctx.game.select(4), 1000, 4)
    return api.flow.runDefault()
  })
  const transaction = f.run()
  transaction.commit()
  transaction.flushEffects()
  assert.deepEqual(
    f.state.calls.map(row => [row.targetId, row.state]),
    [
      [null, 2],
      [null, 3],
    ],
  )
})

test('nonvoid or asynchronous native campaign mutations poison and roll back their staged host effects', async () => {
  for (const value of [true, Promise.resolve()]) {
    const f = fixture(
      ctx => {
        ctx.game.grantFatePoint(ctx.playerObject)
        return api.flow.runDefault()
      },
      { invalidResult: value },
    )
    const before = f.state,
      script = f.engine.snapshot()
    assert.throws(() => f.run(), /Campaign (mutations|services)/)
    assert.ok(f.state === before)
    assert.deepEqual(f.engine.snapshot(), script)
  }
})

test('late participant failure rolls back quest, Fate and script writes together without presentation leakage', () => {
  const f = fixture(
    ctx => {
      ctx.game.grantFatePoint(ctx.playerObject)
      ctx.game.setQuestState(ctx.playerObject, 1000, 6)
      ctx.shared.variable(2).value = 1
      ctx.ui.message('pending')
      return api.flow.runDefault()
    },
    { lateFailure: true },
  )
  const before = f.state,
    script = f.engine.snapshot(),
    transaction = f.run()
  assert.throws(() => transaction.commit(), /Owned campaign late failure/)
  assert.ok(f.state === before)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.deepEqual(f.messages, [])
})

test('real scalar nil selectors read and write the module quest while empty any and every producers make no calls', () => {
  const selectors = [0, 1, 10, 11, 12, 21]
  const f = fixture(ctx => {
      for (const [index, selector] of selectors.entries()) {
        const selected = ctx.game.select(selector),
          state = index
        ctx.game.actions.setPcQuestState(selected, 1000, state)
        assert.equal(ctx.game.conditions.pcQuestState(selected, 1000, state), true, 'scalar selector ' + selector)
      }
      for (const selector of [4, 5]) {
        const empty = ctx.game.select(selector)
        ctx.game.actions.setPcQuestState(empty, 1000, 6)
        assert.equal(ctx.game.conditions.pcQuestState(empty, 1000, 5), false)
      }
      return api.flow.skipDefault()
    }),
    before = f.state,
    script = f.engine.snapshot()
  const tx = f.engine.prepare({
    scriptId: 'owned:1',
    triggererId: null,
    attacheeId: null,
    extraId: null,
    playerId: null,
  })
  assert.equal(f.state === before, true)
  tx.commit()
  assert.deepEqual(
    f.state.calls.map(row => [row.targetId, row.giver, row.state]),
    selectors.map((_, index) => [null, null, index]),
  )
  assert.equal(f.state.quests['module:1000'], 5)
  assert.equal(f.state.quests['pc:1000'], 0)
  tx.rollback()
  assert.equal(f.state === before, true)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.deepEqual(f.messages, [])
})
