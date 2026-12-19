// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric Kernel + strict JSON parser only. No Source owner,
// provider, private World grant, common key or restore generation is created.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {readOriginalNpcRunSharedSnapshot,captureOriginalNpcRunSearchBudget,restoreOriginalNpcRunSearchBudget} from './server/authority/AuthorityOriginalNpcRunQueue'",
          "export {createOriginalQueuedRunState,validateOriginalQueuedRunState,createOriginalRunColdScratch,requestOriginalQueuedRun,interruptOriginalQueuedRun,stepOriginalQueuedRun} from './server/authority/OriginalQueuedRun'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const clone = (x: any) => JSON.parse(JSON.stringify(x)),
  policy = {
    version: 1,
    profile: 'selected-source-lukan-native-run-mode0-v1',
    mode: 0,
    executionFlags: 0,
    rawCleanupMode: 0,
    rawInterruptMode: 0,
    actionAccounting: 'source-npc-inactive-action-accounting-v1',
    defaultDelayMs: null,
    npcSearchCountLimit: 10,
    npcSearchElapsedLimit: 250,
  }
function owned() {
  const scratch = api.createOriginalRunColdScratch(),
    state = api.createOriginalQueuedRunState('owned:numeric-parser', scratch.path, 0, null),
    host: any = {
      guard: (body: () => unknown) => body(),
      validateActor: (id: string) => assert.equal(id, state.actorId),
      executionFlags: () => 0,
      mode: () => 0,
      admitRun: () => 1,
      interruptPriority: () => 1,
      encumbrance: () => 0,
      goalAdded() {},
      location: () => ({ low: 40, high: 40 }),
      rawCleanupMode: () => 0,
      rawInterruptMode: () => 0,
      cleanupRoot: () => 1,
      goalRemoved() {},
      cancelAnimationEvents() {},
      freeSlot() {},
      afterInterrupt() {},
    }
  return { state, host, scheduled: api.requestOriginalQueuedRun(state, { low: 40, high: 40 }, 3, 0, host).state }
}
function image(state: any, changes: any = {}) {
  const process = state.process,
    active = Number(state.active),
    generation = 1,
    pump = {
      generation,
      activeCount: active,
      queuedType2: process ? 0 : active,
      scheduled: 1,
      consumed: process ? 1 : 0,
      cancelled: 0,
      cancelCalls: active ? 0 : 1,
      freed: active ? 0 : 1,
      budgetInterrupts: process?.origin === 'budget' ? 1 : 0,
      cancellationGeneration: active ? null : generation,
    }
  return {
    version: 1,
    profile: 'source-npc-run-shared-checkpoint-v1',
    actorId: state.actorId,
    policy: clone(policy),
    state: {
      ...state,
      frames: state.frames.map((f: any) => ({
        ...f,
        rotation: f.rotation ?? null,
        word: f.word ?? null,
        originalWord: f.originalWord ?? null,
      })),
    },
    localGeneration: generation,
    pump,
    budget: { ageMs: null, count: 0, elapsed: 0 },
    partial: 0,
    cell: state.active || process ? { slot: 1, generation: 1, allocationSerial: 7 } : null,
    ...changes,
  }
}
test('actual owned Kernel state and unconsumed frame scratch round-trip as frozen JSON data', () => {
  const f = owned(),
    queued = image(f.scheduled),
    restored = api.readOriginalNpcRunSharedSnapshot(clone(queued))
  assert.deepEqual(clone(restored), queued)
  assert.deepEqual(
    restored.state.frames.map((x: any) => [x.rotation, x.word, x.originalWord]),
    [[-1, 0xffffffff, 0xffffffff]],
  )
  const scratch = structuredClone(f.scheduled)
  Object.assign(scratch.frames[0], { rotation: undefined, word: undefined, originalWord: undefined })
  const undefinedKernel = api.validateOriginalQueuedRunState(scratch),
    normalized = api.readOriginalNpcRunSharedSnapshot(clone(image(undefinedKernel)))
  assert.deepEqual(
    normalized.state.frames.map((x: any) => [x.rotation, x.word, x.originalWord]),
    [[null, null, null]],
  )
  assert.equal(
    Object.isFrozen(restored) &&
      Object.isFrozen(restored.state.path.directions) &&
      Object.isFrozen(restored.state.frames[0]),
    true,
  )
  const begun = api.stepOriginalQueuedRun(f.scheduled, 40, 'current', f.host).state,
    event = image(begun),
    decoded = api.readOriginalNpcRunSharedSnapshot(clone(event))
  assert.deepEqual(decoded.state.process, begun.process)
  assert.deepEqual(
    [decoded.state.process.callbacks, decoded.state.process.animationMs, decoded.state.process.eventMs],
    [1, 40, 5],
  )
  assert.equal(decoded.state.process.phase, 'control')
  assert.equal(decoded.pump.queuedType2, 0)
  // This scalar example is legal across lanes: the actor lifetime can be2
  // while its newly selected physical cell has been allocated only once.
  const reused = clone(queued)
  reused.localGeneration = 2
  Object.assign(reused.pump, { generation: 2, freed: 1, scheduled: 2, consumed: 1 })
  assert.deepEqual([api.readOriginalNpcRunSharedSnapshot(reused).localGeneration, reused.cell.generation], [2, 1])
})
test('external future-deadline cleanup and inactive post-free event tail are preserved distinctly', () => {
  const f = owned(),
    external = api.interruptOriginalQueuedRun(f.scheduled, 0, f.host),
    early = image(external)
  Object.assign(early.pump, { queuedType2: 1, consumed: 0 })
  const parsed = api.readOriginalNpcRunSharedSnapshot(clone(early))
  assert.equal(parsed.state.process.origin, 'external')
  assert.equal(parsed.state.process.eventMs > parsed.state.process.animationMs, true)
  let state = f.scheduled,
    tail: any = null
  for (let i = 0; i < 40; i++) {
    const result = api.stepOriginalQueuedRun(state, 40, 'current', f.host)
    state = result.state
    if (state.process?.phase === 'post-interrupt') {
      tail = state
      break
    }
  }
  assert.equal(tail !== null, true, 'real Kernel reaches the inactive event-owned tail before afterInterrupt')
  const retained = api.readOriginalNpcRunSharedSnapshot(clone(image(tail)))
  assert.equal(retained.state.active, false)
  assert.equal(retained.state.process.origin, 'event')
  assert.equal(retained.cell !== null, true)
  assert.deepEqual(retained.state.frames, [])
  const ended = api.stepOriginalQueuedRun(tail, 40, 'current', f.host).state,
    done = image(ended)
  done.pump.consumed = 1
  assert.equal(api.readOriginalNpcRunSharedSnapshot(clone(done)).cell, null)
})
test('saved budget101 process and the complete path bank survive parser normalization', () => {
  const f = owned(),
    state = structuredClone(api.stepOriginalQueuedRun(f.scheduled, 40, 'current', f.host).state)
  Object.assign(state.process, { origin: 'budget', phase: 'cancel-events', callbacks: 101, cleanupIndex: 0 })
  state.flags |= 2
  state.path.directions[199] = -128
  state.path.directions[198] = 255
  state.path.maximumSteps = 200
  state.path.maximumLimit = 200
  state.frameIntervalMs = 0xffffffff
  const parsed = api.readOriginalNpcRunSharedSnapshot(clone(image(state)))
  assert.deepEqual(parsed.state.process, state.process)
  assert.equal(parsed.pump.budgetInterrupts, 1)
  assert.equal(parsed.state.path.directions.length, 200)
  assert.equal(parsed.state.path.directions[199], -128)
  assert.equal(parsed.state.path.directions[198], 255)
  assert.equal(parsed.state.frameIntervalMs, 0xffffffff)
})
test('hostile saved DATA cannot invoke accessors or smuggle capabilities and sparse frames', () => {
  const source = image(owned().scheduled)
  let calls = 0
  const accessor = clone(source)
  Object.defineProperty(accessor.state.frames[0], 'word', {
    get() {
      calls++
      return 1
    },
    enumerable: true,
  })
  assert.throws(() => api.readOriginalNpcRunSharedSnapshot(accessor), /accessor/)
  assert.equal(calls, 0)
  const proxy = new Proxy(source, {
    ownKeys() {
      calls++
      throw Error('must not inspect proxy')
    },
  })
  assert.throws(() => api.readOriginalNpcRunSharedSnapshot(proxy))
  assert.equal(calls, 0)
  const sparse = clone(source)
  delete sparse.state.path.directions[2]
  assert.throws(() => api.readOriginalNpcRunSharedSnapshot(sparse), /array/)
  const callback = clone(source)
  callback.state.frames[0].callback = () => {}
  assert.throws(() => api.readOriginalNpcRunSharedSnapshot(callback), /DATA record/)
  const extra = clone(source)
  extra.state.process = {
    origin: 'event',
    phase: 'control',
    callbacks: 1,
    animationMs: 40,
    eventMs: 5,
    scheduleBase: 'current',
    control: 2,
    delay: 0,
    yielding: false,
    cleanupIndex: 0,
    reverseChecked: false,
    key: {},
  }
  assert.throws(() => api.readOriginalNpcRunSharedSnapshot(extra), /DATA record/)
})
test('parser refuses mismatched actor, process, cell lifetime, counter and Source action policy', () => {
  const source = image(owned().scheduled),
    mutations = [
      (x: any) => {
        x.actorId = 'another'
      },
      (x: any) => {
        x.cell = null
      },
      (x: any) => {
        x.pump.scheduled++
      },
      (x: any) => {
        x.pump.generation++
      },
      (x: any) => {
        x.policy.actionAccounting = 'active'
      },
      (x: any) => {
        x.state.frames[0].goal = 99
      },
      (x: any) => {
        x.budget = { ageMs: null, count: 1, elapsed: 0 }
      },
      (x: any) => {
        x.state.process = {
          origin: 'event',
          phase: 'post-interrupt',
          callbacks: 1,
          animationMs: 40,
          eventMs: 5,
          scheduleBase: 'current',
          control: 0,
          delay: 0,
          yielding: false,
          cleanupIndex: -1,
          reverseChecked: true,
        }
        Object.assign(x.pump, { queuedType2: 0, consumed: 1 })
      },
    ]
  for (const mutate of mutations) {
    const bad = clone(source)
    mutate(bad)
    assert.throws(() => api.readOriginalNpcRunSharedSnapshot(bad))
  }
})
test('relative search-budget persistence distinguishes exact zero anchor and preserves signed DWORD arithmetic', () => {
  const active = { window: 0, initialized: true, count: 11, elapsed: -2147483648 },
    saved = api.captureOriginalNpcRunSearchBudget(active, 0)
  assert.deepEqual(saved, { ageMs: 0, count: 11, elapsed: -2147483648 })
  assert.deepEqual(api.restoreOriginalNpcRunSearchBudget(saved, 0), active)
  assert.deepEqual(api.restoreOriginalNpcRunSearchBudget({ ageMs: null, count: 0, elapsed: 0 }, 0), {
    window: 0,
    initialized: false,
    count: 0,
    elapsed: 0,
  })
  const wrapped = api.captureOriginalNpcRunSearchBudget(
    { window: 0xfffffff0, initialized: true, count: -1, elapsed: 2147483647 },
    0x10,
  )
  assert.equal(wrapped.ageMs, 32)
  const rebased = api.restoreOriginalNpcRunSearchBudget(wrapped, 0)
  assert.equal(rebased.window, 0xffffffe0)
  assert.deepEqual(api.captureOriginalNpcRunSearchBudget(rebased, 0), wrapped)
  assert.deepEqual(api.restoreOriginalNpcRunSearchBudget({ ageMs: -1, count: 2, elapsed: -1 }, 0), {
    window: 1,
    initialized: true,
    count: 2,
    elapsed: -1,
  })
})
export type {}
