import type * as Kernel from '../src/shared/ai/index'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let ai: typeof Kernel
before(async () => {
  const { build } = await import('esbuild')
  const root = path.resolve(__dirname, '../../..')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/shared/ai/index.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ai = compiled.exports
})
const policy = { switchMargin: 0.1, minCommitmentMs: 500 }
function candidate(intentId: string, score: number, targetKey = 'self', allowed = true) {
  return {
    intentId,
    targetKey,
    target: { id: targetKey },
    gates: [{ id: 'allowed', reason: 'Actor is controlled by a script', allows: () => allowed }],
    considerations: [{ id: 'preference', weight: 1, score: () => score }],
  }
}
function evaluate(...rows) {
  return ai.evaluateUtility(rows, {})
}
const context = (nowMs = 0, host: string[] = []) => ({ nowMs, facts: {}, host })
const action = (id: string, fn) => ({ kind: 'action' as const, id, tick: fn })
function actionState(memory: Kernel.BehaviorTreeMemory, id: string): Kernel.AiJson {
  const row = memory.active[id]
  assert.equal(row.kind, 'action')
  if (row.kind !== 'action') throw new Error('Expected action memory')
  return row.state
}

test('utility uses a named normalized weighted mean and keeps stable ties', () => {
  const a = candidate('patrol', 0)
  a.considerations = [
    { id: 'distance', weight: 3, score: () => 0.8 },
    { id: 'schedule', weight: 1, score: () => 0.2 },
  ]
  const rows = evaluate(a, candidate('idle', 0.65))
  assert.ok(Math.abs(rows[0].score - 0.65) < 1e-12)
  assert.deepEqual(
    rows[0].considerations.map(row => row.id),
    ['distance', 'schedule'],
  )
  const equal = evaluate(candidate('patrol', 0.5), candidate('idle', 0.5))
  assert.equal(ai.selectUtility(equal, null, 0, policy).selected.intentId, 'patrol')
})
test('utility response curves and compensated-product combiner preserve 0-veto without collapsing scores', () => {
  assert.equal(ai.clamp01(-0.5), 0)
  assert.equal(ai.clamp01(1.5), 1)
  assert.equal(ai.inverseLerp01(5, 0, 10), 0.5)
  assert.equal(ai.inverseLerp01(2, 10, 0), 0.8)
  assert.ok(ai.sigmoid01(0.5, 8, 0.5) === 0.5)
  assert.ok(ai.polynomial01(0.5, 2) === 0.25)
  assert.equal(ai.compensateUtility(0, 3), 0)
  assert.ok(ai.compensateUtility(0.512, 3) > 0.512)

  const compensated = {
    intentId: 'tactical-cast',
    targetKey: 'enemy-1',
    target: { id: 'enemy-1' },
    combiner: 'compensated-product' as const,
    considerations: [
      { id: 'dist', weight: 1, score: () => 0.8 },
      { id: 'fatigue', weight: 1, score: () => 0.8 },
      { id: 'hp', weight: 1, score: () => 0.8 },
    ],
  }
  const vetoed = {
    intentId: 'vetoed-cast',
    targetKey: 'enemy-1',
    target: { id: 'enemy-1' },
    combiner: 'compensated-product' as const,
    considerations: [
      { id: 'dist', weight: 1, score: () => 0.9 },
      { id: 'fatigue', weight: 1, score: () => 0 },
    ],
  }
  const rows = ai.evaluateUtility([compensated, vetoed], {})
  assert.ok(rows[0].score! > 0.65 && rows[0].score! <= 1)
  assert.equal(rows[1].score, 0)
})
test('hard gates exclude candidates before their scoring callbacks and retain rejection reasons', () => {
  const blocked = candidate('attack', 1, 'enemy', false)
  blocked.considerations[0].score = () => {
    throw new Error('must not dereference invalid target')
  }
  const rows = evaluate(blocked, candidate('idle', 0))
  assert.equal(rows[0].score, null)
  assert.deepEqual(rows[0].considerations, [])
  assert.deepEqual(rows[0].blockedBy, [{ id: 'allowed', reason: 'Actor is controlled by a script' }])
  assert.equal(ai.selectUtility(rows, null, 0, policy).selected.intentId, 'idle')
})
test('utility rejects nonfinite/out-of-range scores, invalid weights and ambiguous identities', () => {
  for (const value of [NaN, Infinity, -0.1, 1.1])
    assert.throws(() => evaluate(candidate('idle', value)), { code: 'AI_INVALID' })
  for (const weight of [0, -1, NaN, Infinity]) {
    const row = candidate('idle', 1)
    row.considerations[0].weight = weight
    assert.throws(() => evaluate(row), { code: 'AI_INVALID' })
  }
  assert.throws(() => evaluate(candidate('idle', 1), candidate('idle', 0)), /Duplicate utility candidate/)
  const row = candidate('idle', 1)
  row.considerations.push(row.considerations[0])
  assert.throws(() => evaluate(row), /Duplicate consideration/)
  const badGate = candidate('idle', 1)
  badGate.gates[0].allows = () => 'yes' as unknown as boolean
  assert.throws(() => evaluate(badGate), /boolean/)
})
test('current intent uses its current score, retains its original selection time and observes commitment', () => {
  const first = ai.selectUtility(evaluate(candidate('patrol', 0.9), candidate('follow', 0.2)), null, 100, policy)
  const early = ai.selectUtility(
    evaluate(candidate('patrol', 0.1), candidate('follow', 1)),
    first.selection,
    599,
    policy,
  )
  assert.equal(early.reason, 'commitment')
  assert.equal(early.selection.selectedAtMs, 100)
  const later = ai.selectUtility(
    evaluate(candidate('patrol', 0.1), candidate('follow', 0.3)),
    early.selection,
    600,
    policy,
  )
  assert.equal(later.reason, 'switched')
  assert.equal(later.selection.intentId, 'follow')
  assert.equal(later.selection.selectedAtMs, 600)
  const unchanged = ai.selectUtility(evaluate(candidate('follow', 0.8)), later.selection, 2000, policy)
  assert.equal(unchanged.switched, false)
  assert.equal(unchanged.selection.selectedAtMs, 600)
})
test('switch margin retains the current target on ties and small preference changes', () => {
  const previous = { intentId: 'follow', targetKey: 'companion', selectedAtMs: 0 }
  const tied = ai.selectUtility(
    evaluate(candidate('follow', 0.5, 'other'), candidate('follow', 0.5, 'companion')),
    previous,
    1000,
    policy,
  )
  assert.equal(tied.reason, 'margin')
  assert.equal(tied.selection.targetKey, 'companion')
  const small = ai.selectUtility(
    evaluate(candidate('follow', 0.59, 'other'), candidate('follow', 0.5, 'companion')),
    previous,
    1000,
    policy,
  )
  assert.equal(small.selection.targetKey, 'companion')
  const changed = ai.selectUtility(
    evaluate(candidate('follow', 0.7, 'other'), candidate('follow', 0.5, 'companion')),
    previous,
    1000,
    policy,
  )
  assert.equal(changed.selection.targetKey, 'other')
  assert.equal(changed.selection.selectedAtMs, 1000)
})
test('invalid current intent cancels immediately despite minimum commitment or an empty candidate list', () => {
  const previous = { intentId: 'follow', targetKey: 'ally', selectedAtMs: 100 }
  const changed = ai.selectUtility(
    evaluate(candidate('follow', 1, 'ally', false), candidate('idle', 0)),
    previous,
    101,
    policy,
  )
  assert.equal(changed.previousInvalid, true)
  assert.equal(changed.selection.intentId, 'idle')
  const stopped = ai.selectUtility([], previous, 101, policy)
  assert.equal(stopped.selection, null)
  assert.equal(stopped.reason, 'no-eligible')
  assert.equal(stopped.switched, true)
  assert.throws(() => ai.selectUtility([], previous, 99, policy), /after the current/)
  assert.throws(() => ai.validateUtilitySelection({ ...previous, score: 0.5 }), /unknown fields/)
})
test('sequences preserve running action progress and execute each completed step once', () => {
  const tree = ai.compileBehaviorTree({
    id: 'routine',
    kind: 'sequence',
    children: [
      action('start', ctx => {
        ctx.host.push('start')
        return { status: 'success' }
      }),
      action('approach', (ctx, state) => {
        const progress = Number(state ?? 0) + 1
        ctx.host.push(`approach:${progress}`)
        return { status: progress < 2 ? 'running' : 'success', state: progress }
      }),
      action('finish', ctx => {
        ctx.host.push('finish')
        return { status: 'success' }
      }),
    ],
  })
  const memory = ai.createTreeMemory(),
    host: string[] = []
  assert.equal(ai.tickBehaviorTree(tree, memory, context(0, host)).status, 'running')
  assert.deepEqual(memory.active.approach, { kind: 'action', state: 1 })
  assert.equal(ai.tickBehaviorTree(tree, memory, context(20, host)).status, 'success')
  assert.deepEqual(host, ['start', 'approach:1', 'approach:2', 'finish'])
  assert.deepEqual(memory, ai.createTreeMemory())
})
test('selectors fall back on failure and retain the running branch without retrying previous failures', () => {
  const host: string[] = []
  const tree = ai.compileBehaviorTree({
    id: 'choose',
    kind: 'selector',
    children: [
      action('blocked', ctx => {
        ctx.host.push('blocked')
        return { status: 'failure' }
      }),
      action('alternate', (ctx, state) => {
        ctx.host.push('alternate')
        return { status: state ? 'success' : 'running', state: true }
      }),
      action('unused', ctx => {
        ctx.host.push('unused')
        return { status: 'success' }
      }),
    ],
  })
  const memory = ai.createTreeMemory()
  assert.equal(ai.tickBehaviorTree(tree, memory, context(0, host)).status, 'running')
  assert.equal(ai.tickBehaviorTree(tree, memory, context(1, host)).status, 'success')
  assert.deepEqual(host, ['blocked', 'alternate', 'alternate'])
})
test('conditions gate sequences and wait nodes respect exact simulation-time boundaries', () => {
  const tree = ai.compileBehaviorTree<{ allowed: boolean }, null>({
    id: 'wait-routine',
    kind: 'sequence',
    children: [
      { id: 'allowed', kind: 'condition', test: ctx => !!ctx.facts.allowed },
      { id: 'settle', kind: 'wait', durationMs: 100 },
    ],
  })
  const memory = ai.createTreeMemory()
  assert.equal(ai.tickBehaviorTree(tree, memory, { nowMs: 0, facts: { allowed: false }, host: null }).status, 'failure')
  assert.equal(ai.tickBehaviorTree(tree, memory, { nowMs: 10, facts: { allowed: true }, host: null }).status, 'running')
  assert.equal(
    ai.tickBehaviorTree(tree, memory, { nowMs: 109, facts: { allowed: true }, host: null }).status,
    'running',
  )
  assert.equal(
    ai.tickBehaviorTree(tree, memory, { nowMs: 110, facts: { allowed: true }, host: null }).status,
    'success',
  )
  const instant = ai.compileBehaviorTree({ id: 'instant', kind: 'wait', durationMs: 0 })
  assert.equal(ai.tickBehaviorTree(instant, ai.createTreeMemory(), context()).status, 'success')
})
test('node budgets stop before additional effects and resume without duplicating completed effects', () => {
  const tree = ai.compileBehaviorTree({
    id: 'routine',
    kind: 'sequence',
    children: ['a', 'b', 'c'].map(id =>
      action(id, ctx => {
        ctx.host.push(id)
        return { status: 'success' }
      }),
    ),
  })
  const memory = ai.createTreeMemory(),
    host: string[] = []
  const first = ai.tickBehaviorTree(tree, memory, context(0, host), { nodeBudget: 2 })
  assert.deepEqual(first, { status: 'running', nodesVisited: 2, budgetExhausted: true })
  assert.deepEqual(host, ['a'])
  ai.tickBehaviorTree(tree, memory, context(1, host), { nodeBudget: 2 })
  assert.equal(ai.tickBehaviorTree(tree, memory, context(2, host), { nodeBudget: 2 }).status, 'success')
  assert.deepEqual(host, ['a', 'b', 'c'])
  assert.throws(() => ai.tickBehaviorTree(tree, memory, context(), { nodeBudget: 0 }), /Node budget/)
})
test('abort stages one task cancellation and clears cursors, action state and waits', () => {
  const tree = ai.compileBehaviorTree<{}, string[]>({
    id: 'routine',
    kind: 'sequence',
    children: [
      {
        id: 'move',
        kind: 'action',
        tick: () => ({ status: 'running', state: { movementId: 'move-1' } }),
        abort: (ctx, state, reason) => {
          ctx.host.push(`${(state as Record<string, Kernel.AiJson>).movementId}:${reason}`)
        },
      },
      { id: 'settle', kind: 'wait', durationMs: 10 },
    ],
  })
  const memory = ai.createTreeMemory(),
    host: string[] = []
  ai.tickBehaviorTree(tree, memory, context(0, host))
  ai.abortBehaviorTree(tree, memory, context(1, host), 'target-invalid')
  ai.abortBehaviorTree(tree, memory, context(2, host), 'again')
  assert.deepEqual(host, ['move-1:target-invalid'])
  assert.deepEqual(memory, ai.createTreeMemory())
  const failing = ai.compileBehaviorTree({
    id: 'fault',
    kind: 'action',
    tick: () => ({ status: 'running' }),
    abort: () => {
      throw new Error('host failed')
    },
  })
  ai.tickBehaviorTree(failing, memory, context())
  assert.throws(() => ai.abortBehaviorTree(failing, memory, context()), /host failed/)
  assert.deepEqual(memory, ai.createTreeMemory())
})
test('saved running actions and wait timestamps round-trip with detached JSON state', () => {
  const tree = ai.compileBehaviorTree(
    action('walk', (_ctx, state) => ({
      status: 'running',
      state: state ?? { destination: [4, 5], objectId: 'npc-7' },
    })),
  )
  const memory = ai.createTreeMemory()
  ai.tickBehaviorTree(tree, memory, context(100))
  const restored = ai.validateTreeMemory(tree, JSON.parse(JSON.stringify(memory)), 100)
  const restoredState = actionState(restored, 'walk') as { destination: number[] }
  restoredState.destination[0] = 9
  assert.equal((actionState(memory, 'walk') as { destination: number[] }).destination[0], 4)
  const wait = ai.compileBehaviorTree({ id: 'wait', kind: 'wait', durationMs: 100 })
  const waiting = ai.createTreeMemory()
  ai.tickBehaviorTree(wait, waiting, context(20))
  const saved = ai.validateTreeMemory(wait, JSON.parse(JSON.stringify(waiting)), 80)
  assert.equal(ai.tickBehaviorTree(wait, saved, context(120)).status, 'success')
})
test('saved nodes reject stale identities, wrong kinds, bad cursors, disconnected branches and future waits', () => {
  const tree = ai.compileBehaviorTree({
    id: 'root',
    kind: 'selector',
    children: [action('first', () => ({ status: 'running' })), { id: 'wait', kind: 'wait', durationMs: 5 }],
  })
  for (const active of [
    { deleted: { kind: 'action', state: null } },
    { root: { kind: 'wait', startedAtMs: 0 } },
    { root: { kind: 'selector', cursor: 2 } },
    { first: { kind: 'action', state: null } },
    { root: { kind: 'selector', cursor: 0 }, wait: { kind: 'wait', startedAtMs: 0 } },
    { root: { kind: 'selector', cursor: 1 }, wait: { kind: 'wait', startedAtMs: 11 } },
  ])
    assert.throws(() => ai.validateTreeMemory(tree, { version: 1, active }, 10), { code: 'AI_INVALID' })
})
test('tree definitions reject duplicate IDs and invalid waits and detach later definition edits', () => {
  assert.throws(
    () =>
      ai.compileBehaviorTree({
        id: 'root',
        kind: 'sequence',
        children: [action('same', () => ({ status: 'success' })), action('same', () => ({ status: 'success' }))],
      }),
    /Duplicate/,
  )
  assert.throws(() => ai.compileBehaviorTree({ id: 'wait', kind: 'wait', durationMs: NaN }), /durationMs/)
  const source = { id: 'wait', kind: 'wait' as const, durationMs: 100 }
  const tree = ai.compileBehaviorTree(source)
  source.durationMs = 0
  assert.equal(ai.tickBehaviorTree(tree, ai.createTreeMemory(), context()).status, 'running')
})
test('action JSON rejects cycles, accessors, sparse arrays and nonfinite payloads', () => {
  const cycle: Record<string, unknown> = {}
  cycle.self = cycle
  const getter = {}
  Object.defineProperty(getter, 'value', {
    get() {
      throw new Error('must not invoke accessor')
    },
    enumerable: true,
  })
  for (const state of [cycle, getter, [, 1], { number: Infinity }, new Date(), { unsupported: undefined }]) {
    const tree = ai.compileBehaviorTree(action('bad', () => ({ status: 'running', state })))
    assert.throws(() => ai.tickBehaviorTree(tree, ai.createTreeMemory(), context()), { code: 'AI_INVALID' })
  }
})
test('kernel state stays isolated between actors and caller-owned working copies', () => {
  const tree = ai.compileBehaviorTree(
    action('count', (_ctx, state) => ({ status: 'running', state: Number(state ?? 0) + 1 })),
  )
  const actorA = ai.createTreeMemory(),
    actorB = ai.createTreeMemory()
  ai.tickBehaviorTree(tree, actorA, context())
  ai.tickBehaviorTree(tree, actorA, context())
  ai.tickBehaviorTree(tree, actorB, context())
  assert.equal(actionState(actorA, 'count'), 2)
  assert.equal(actionState(actorB, 'count'), 1)
  const transaction = ai.validateTreeMemory(tree, actorA)
  ai.tickBehaviorTree(tree, transaction, context())
  assert.equal(actionState(actorA, 'count'), 2)
  assert.equal(actionState(transaction, 'count'), 3)
})
