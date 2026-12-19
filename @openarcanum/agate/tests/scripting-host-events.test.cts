// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft, ServerScriptContext } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Event = { kind: 'original-stock-refresh'; nativeType: 22; holderId: string | null }
type Draft = ScriptTransactionDraft & {
  enqueueHostEvent(event: Event, delay: number): string
  cancelHostEvents(kind: Event['kind'], holderId: string): number
}
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {default as ScriptEngine,assertScriptHostEventDispatch,readScriptFinalizingFatigueEvents,readScriptFinalizingCombatFocusEvents} from './shared/scripting/ScriptEngine';export * from './shared/scripting/ScriptApi';export * from './shared/scripting/OriginalRandom';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-typed-host-events.ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const event = (holderId: string | null = 'stock'): Event => ({
  kind: 'original-stock-refresh',
  nativeType: 22,
  holderId,
})
function fixture(options: { randomProfile?: string; seed?: number; maxSteps?: number; missing?: boolean } = {}) {
  const rows = new Map<string, any>([
    ['stock', { id: 'stock', type: 'Container' }],
    ['npc', { id: 'npc', type: 'Npc' }],
    ['pc', { id: 'pc', type: 'Pc' }],
    ['door', { id: 'door', type: 'Portal' }],
  ])
  let ledger: readonly { tag: string; value: number; clock: number }[] = [],
    dispatch: ((value: Readonly<Event>, draft: Draft) => unknown) | undefined,
    lifecycle: ((id: string, draft: Draft) => boolean) | undefined
  const pending = new WeakMap<object, { rows: { tag: string; value: number; clock: number }[] }>(),
    published: string[] = [],
    destroyed = new Set<string>()
  const stage = (tag: string, draft: Draft, value = 0) => {
    let candidate = pending.get(draft)
    if (!candidate) {
      const before = ledger
      candidate = { rows: [...before] }
      pending.set(draft, candidate)
      const captured = candidate
      let applied = false
      draft.enlist({
        apply() {
          assert.equal(ledger, before)
          ledger = captured.rows
          applied = true
        },
        rollback() {
          if (applied) {
            assert.equal(ledger, captured.rows)
            ledger = before
            applied = false
          }
        },
        publish() {
          published.push(...captured.rows.slice(before.length).map(row => row.tag))
        },
      })
    }
    candidate.rows.push({ tag, value, clock: draft.gameClockMs() })
  }
  const defs = new Map<string, any>()
  defs.set(
    'events:seed',
    api.defineScript({
      id: 'events:seed',
      name: 'owned queue',
      realm: 'server',
      entryPoints: {
        0(ctx: ServerScriptContext) {
          ctx.game.schedule('events:script', 0.001, 0, { attacheeId: 'npc' })
        },
      },
    }),
  )
  defs.set(
    'events:script',
    api.defineScript({
      id: 'events:script',
      name: 'owned script callback',
      realm: 'server',
      entryPoints: {
        0(ctx: ServerScriptContext) {
          const value = ctx.game.random(1, 100)
          ctx.shared.variable(1).value = value
          ctx.game.goldAmount(ctx.attachee!)
        },
      },
    }),
  )
  defs.set(
    'events:immediate',
    api.defineScript({
      id: 'events:immediate',
      name: 'owned immediate',
      realm: 'server',
      entryPoints: {
        0(ctx: ServerScriptContext) {
          ctx.shared.variable(2).value++
          ctx.localNumber(0).value = 7
        },
      },
    }),
  )
  defs.set(
    'events:cancel',
    api.defineScript({
      id: 'events:cancel',
      name: 'owned callback cancellation',
      realm: 'server',
      entryPoints: {
        0(ctx: ServerScriptContext) {
          ctx.game.cancelScheduled('call:1')
          ctx.game.cancelScheduled('call:2')
          ctx.game.cancelScheduled('call:3')
        },
      },
    }),
  )
  defs.set(
    'events:travel',
    api.defineScript({
      id: 'events:travel',
      name: 'owned mixed travel',
      realm: 'server',
      entryPoints: {
        0(ctx: ServerScriptContext) {
          ctx.game.teleport(ctx.attachee!, 'map-b', [7, 9])
        },
      },
    }),
  )
  const host: any = {
    getObject: (id: string) => rows.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation() {},
    items: { isDestroyed: (id: string, draft: Draft) => (lifecycle ? lifecycle(id, draft) : destroyed.has(id)) },
    // Authored test callback observer only; not a currency implementation.
    currency: {
      amount(_id: string, draft: Draft) {
        stage('script', draft)
        return 0
      },
    },
  }
  if (!options.missing)
    host.dispatchHostEvent = (value: Readonly<Event>, draft: Draft) => {
      assert.equal(Object.isFrozen(value), true)
      if (dispatch) return dispatch(value, draft)
      stage(`host:${value.holderId}`, draft, draft.random(1, 100))
      draft.invoke({ scriptId: 'events:immediate' })
    }
  const engine = new api.ScriptEngine({
    host,
    resolver: { contentIdentity: 'owned-host-events', resolve: (id: string) => defs.get(id) },
    ...options,
  })
  const prepare = (action: (draft: Draft) => void) => engine.prepareDraft(action)
  return {
    engine,
    host,
    rows,
    stage,
    destroyed,
    published,
    prepare,
    ledger: () => ledger,
    setDispatch(fn: typeof dispatch) {
      dispatch = fn
    },
    setLifecycle(fn: typeof lifecycle) {
      lifecycle = fn
    },
  }
}

test('combat-focus26 persists duplicate native timers and rolls back a late dispatch failure before an idle-clock retry', () => {
  const f = fixture(),
    value = {
      kind: 'original-combat-focus' as const,
      nativeType: 26 as const,
      holderId: 'npc',
      scheduledAtSeconds: -2147483648,
    }
  f.prepare(draft => {
    draft.enqueueHostEvent(value, 600000)
    draft.enqueueHostEvent(value, 600000)
  }).commit()
  for (let step = 0; step < 299; step++) f.engine.prepareAdvance(250).commit()
  const before = f.engine.snapshot()
  assert.equal(before.scheduled.length, 2)
  assert.deepEqual(
    before.scheduled.map((r: any) => r.event),
    [value, value],
  )
  assert.deepEqual(
    before.scheduled.map((r: any) => r.dueMs),
    [600000, 600000],
  )
  const restored = fixture()
  restored.engine.prepareRestore(before).commit()
  assert.deepEqual(restored.engine.snapshot(), before)
  let fail = true,
    count = 0
  f.setDispatch((event, draft) => {
    api.assertScriptHostEventDispatch(f.engine, draft, event)
    assert.deepEqual(event, value)
    f.stage('focus26', draft)
    if (fail && ++count === 2)
      draft.enlist({
        apply() {
          throw Error('owned late focus timer fault')
        },
        rollback() {},
      })
  })
  const pending = f.engine.prepareAdvance(250)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.ledger(), [])
  assert.throws(() => pending.commit())
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.ledger(), [])
  fail = false
  const retry = f.engine.prepareAdvance(250)
  retry.commit()
  retry.flushEffects()
  assert.equal(f.engine.clockMs, 600000)
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  assert.deepEqual(
    f.ledger().map(row => [row.tag, row.clock]),
    [
      ['focus26', 600000],
      ['focus26', 600000],
    ],
  )
})
test('combat-focus26 admits only its NPC identity and signed timestamp and supports explicit per-owner cancellation', () => {
  const value = {
    kind: 'original-combat-focus' as const,
    nativeType: 26 as const,
    holderId: 'npc',
    scheduledAtSeconds: 2147483647,
  }
  for (const change of [
    { nativeType: 24 },
    { holderId: 'pc' },
    { holderId: 'stock' },
    { scheduledAtSeconds: 2147483648 },
    { scheduledAtSeconds: 1.5 },
    { extra: true },
  ]) {
    const f = fixture(),
      before = f.engine.snapshot()
    assert.throws(() =>
      f.prepare(draft => {
        draft.enqueueHostEvent({ ...value, ...change } as any, 600000)
      }),
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
  const f = fixture()
  f.prepare(draft => {
    draft.enqueueHostEvent(value, 600000)
  }).commit()
  f.prepare(draft => {
    assert.equal(draft.cancelHostEvents('original-combat-focus', 'npc'), 1)
  }).commit()
  assert.equal(f.engine.snapshot().scheduled.length, 0)
})
test('combat-focus26 queue observations are detached and expire outside the defining finalizer', () => {
  const f = fixture(),
    value = {
      kind: 'original-combat-focus' as const,
      nativeType: 26 as const,
      holderId: 'npc',
      scheduledAtSeconds: 54000,
    }
  let captured: Draft | undefined, observed: unknown
  f.host.finalizeDraft = (draft: Draft) => {
    captured = draft
    observed = api.readScriptFinalizingCombatFocusEvents(f.engine, draft)
    assert.deepEqual(observed, [{ dueMs: 600000, event: value }])
    assert.ok(Object.isFrozen(observed))
    assert.ok(Object.isFrozen((observed as any)[0].event))
  }
  f.prepare(draft => {
    draft.enqueueHostEvent(value, 600000)
  }).commit()
  assert.throws(() => api.readScriptFinalizingCombatFocusEvents(f.engine, captured))
  let calls = 0
  const untrusted = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('untrusted supplier')
      },
    },
  )
  assert.throws(() => api.readScriptFinalizingCombatFocusEvents(untrusted, untrusted))
  assert.equal(calls, 0)
})

test('native stationary pose is detached, expires with its draft, and rejects mixed pending travel', () => {
  const f = fixture(),
    pc = f.rows.get('pc')
  pc.mapId = 'map-a'
  pc.location = [2, 3]
  let retained: Draft | undefined
  const tx = f.prepare(draft => {
    retained = draft
    f.engine.assertDraft(draft)
    assert.throws(() => fixture().engine.assertDraft(draft), /this engine's active draft/)
    const pose = draft.stationaryObjectPose('pc')
    assert.deepEqual(pose, { mapId: 'map-a', location: [2, 3] })
    assert.equal(Object.isFrozen(pose.location), true)
    assert.equal(pose.location === pc.location, false)
  })
  assert.throws(() => retained!.stationaryObjectPose('pc'), /no longer active/)
  assert.throws(() => f.engine.assertDraft(retained!), /this engine's active draft/)
  tx.commit()
  const before = f.engine.snapshot()
  f.host.prepareTeleports = () => {
    assert.fail('mixed stationary service must reject before travel preparation')
  }
  assert.throws(
    () =>
      f.prepare(draft => {
        draft.invoke({ scriptId: 'events:travel', attacheeId: 'pc', playerId: 'pc' })
        draft.stationaryObjectPose('pc')
      }),
    /without pending travel/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.throws(
    () =>
      f.prepare(draft => {
        draft.stationaryObjectPose('npc')
      }),
    /current pose/,
  )
})

test('host clock systems can observe scheduled travel without poisoning its commit or undo', () => {
  const f = fixture(),
    pc = f.rows.get('pc')
  pc.mapId = 'map-a'
  pc.location = [2, 3]
  f.host.prepareTeleports = (writes: readonly any[]) => {
    assert.deepEqual(writes, [{ targetId: 'pc', mapId: 'map-b', location: [7, 9], coordinates: 'runtime' }])
    const before = { mapId: pc.mapId, location: pc.location }
    return {
      apply() {
        pc.mapId = 'map-b'
        pc.location = [7, 9]
      },
      rollback() {
        pc.mapId = before.mapId
        pc.location = before.location
      },
    }
  }
  f.setDispatch((_event, draft) => {
    assert.equal(f.engine.hasPendingTravel(draft, 'pc'), false)
    draft.invoke({ scriptId: 'events:travel', attacheeId: 'pc', playerId: 'pc' })
    assert.equal(f.engine.hasPendingTravel(draft, 'pc'), true)
  })
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 1)
  }).commit()
  const before = f.engine.snapshot()
  const advance = (draft: Draft) => {
    assert.equal(f.engine.hasPendingTravel(draft, 'pc'), true)
    assert.equal(f.engine.hasPendingTravel(draft, 'npc'), false)
    assert.equal(draft.gameClockMs(), 8, 'the valid pending-travel read leaves the clock draft healthy')
    f.stage('cancel-motion-for-travel', draft)
  }
  const tick = f.engine.prepareAdvance(1, advance)
  assert.deepEqual([pc.mapId, pc.location], ['map-a', [2, 3]])
  tick.commit()
  assert.deepEqual([pc.mapId, pc.location], ['map-b', [7, 9]])
  assert.equal(f.engine.clockMs, 8)
  assert.deepEqual(
    f.ledger().map(row => row.tag),
    ['cancel-motion-for-travel'],
  )
  assert.deepEqual(f.published, [])
  tick.rollback()
  assert.deepEqual([pc.mapId, pc.location], ['map-a', [2, 3]])
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.ledger(), [])
  const retry = f.engine.prepareAdvance(1, advance)
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.published, ['cancel-motion-for-travel'])
})

test('pending-travel observations require the exact active world draft and valid object', () => {
  const f = fixture(),
    foreign = fixture()
  let retained: Draft | undefined
  const tx = f.prepare(draft => {
    retained = draft
    assert.equal(f.engine.hasPendingTravel(draft, 'pc'), false)
    assert.throws(() => foreign.engine.hasPendingTravel(draft, 'pc'), { code: 'INVALID_INVOCATION' })
    assert.throws(() => f.engine.hasPendingTravel({ ...draft }, 'pc'), { code: 'INVALID_INVOCATION' })
    assert.equal(draft.gameClockMs(), 0)
  })
  assert.throws(() => f.engine.hasPendingTravel(retained!, 'pc'), { code: 'INVALID_INVOCATION' })
  tx.commit()
  const before = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        assert.throws(() => f.engine.hasPendingTravel(draft, 'missing'), { code: 'OBJECT_NOT_FOUND' })
        assert.throws(() => draft.gameClockMs(), { code: 'OBJECT_NOT_FOUND' })
      }),
    { code: 'OBJECT_NOT_FOUND' },
  )
  assert.deepEqual(f.engine.snapshot(), before)
})

test('typed host events and SCR calls share global sequence, candidate clock and transactional RNG order', () => {
  const f = fixture({ randomProfile: 'original-lcg15-v1', seed: 0 })
  f.prepare(draft => {
    assert.equal(draft.enqueueHostEvent(event(), 1), 'call:1')
    draft.invoke({ scriptId: 'events:seed' })
    assert.equal(draft.enqueueHostEvent(event('npc'), 1), 'call:3')
  }).commit()
  const saved = f.engine.snapshot()
  assert.equal(saved.version, 2)
  assert.equal(saved.randomProfile, 'original-lcg15-v1')
  assert.equal(saved.rng, 0)
  const due = f.engine.prepareAdvance(1)
  assert.deepEqual(f.ledger(), [])
  assert.deepEqual(f.engine.snapshot(), saved)
  due.commit()
  assert.deepEqual(
    f.ledger().map(row => row.tag),
    ['host:npc', 'script', 'host:stock'],
  )
  assert.ok(f.ledger().every(row => row.clock === 8))
  assert.equal(f.published.length, 0)
  let next = api.originalRandomBetween(0, 1, 100)
  assert.equal(f.ledger()[0]!.value, next.value)
  next = api.originalRandomBetween(next.seed, 1, 100)
  assert.equal(f.engine.snapshot().shared.variables['events:1'], next.value)
  next = api.originalRandomBetween(next.seed, 1, 100)
  assert.equal(f.ledger()[2]!.value, next.value)
  assert.equal(f.engine.snapshot().rng, next.seed)
  assert.equal(f.engine.snapshot().shared.variables['events:2'], 2)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  due.rollback()
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.deepEqual(f.ledger(), [])
  const retry = f.engine.prepareAdvance(1)
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.published, ['host:npc', 'script', 'host:stock'])
})

test('idle world systems join scheduled scripts and clock in one reversible transaction', () => {
  const f = fixture()
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 1)
  }).commit()
  const before = f.engine.snapshot()
  let captured: Draft | undefined
  const tick = f.engine.prepareAdvance(1, (draft: Draft) => {
    f.engine.assertDraft(draft)
    captured = draft
    assert.equal(draft.gameClockMs(), 8)
    f.stage('idle-casting', draft)
  })
  assert.deepEqual(f.ledger(), [])
  assert.throws(() => captured!.gameClockMs(), /no longer active/)
  tick.commit()
  assert.deepEqual(
    f.ledger().map(row => row.tag),
    ['host:stock', 'idle-casting'],
  )
  tick.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.ledger(), [])
  assert.throws(
    () =>
      f.engine.prepareAdvance(1, (draft: Draft) => {
        f.stage('failed-idle', draft)
        throw Error('idle effect failed')
      }),
    /idle effect failed/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.ledger(), [])
  const retry = f.engine.prepareAdvance(1, (draft: Draft) => {
    f.stage('idle-casting', draft)
  })
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.published, ['host:stock', 'idle-casting'])
})

test('cancel removes all matching kind/holder without touching SCR or other holder rows, and restores on rollback', () => {
  const f = fixture()
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 100)
    draft.invoke({ scriptId: 'events:seed' })
    draft.enqueueHostEvent(event('npc'), 100)
    draft.enqueueHostEvent(event(), 200)
  }).commit()
  const saved = f.engine.snapshot(),
    tx = f.prepare(draft => {
      assert.equal(draft.cancelHostEvents('original-stock-refresh', 'stock'), 2)
      assert.equal(draft.cancelHostEvents('original-stock-refresh', 'stock'), 0)
    })
  tx.commit()
  assert.deepEqual(
    f.engine.snapshot().scheduled.map((row: any) => row.id),
    ['call:2', 'call:3'],
  )
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), saved)
})

test('authored cancellation cannot remove trusted events by guessing their shared call IDs', () => {
  const f = fixture()
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 1)
    draft.invoke({ scriptId: 'events:seed' })
    draft.enqueueHostEvent(event('npc'), 1)
  }).commit()
  const saved = f.engine.snapshot(),
    tx = f.prepare(draft => {
      draft.invoke({ scriptId: 'events:cancel' })
    })
  tx.commit()
  assert.deepEqual(
    f.engine.snapshot().scheduled.map((row: any) => row.id),
    ['call:1', 'call:3'],
  )
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), saved)
  f.prepare(draft => {
    draft.invoke({ scriptId: 'events:cancel' })
  }).commit()
  f.engine.prepareAdvance(1).commit()
  assert.deepEqual(
    f.ledger().map(row => row.tag),
    ['host:npc', 'host:stock'],
  )
})

test('enqueue freezes caller data and queue stays paused until explicit game-clock advancement', () => {
  const f = fixture(),
    input = event(),
    tx = f.prepare(draft => draft.enqueueHostEvent(input, 16) && undefined)
  input.holderId = 'npc'
  tx.commit()
  assert.equal(f.engine.snapshot().scheduled[0].event.holderId, 'stock')
  const before = f.engine.snapshot()
  assert.deepEqual(f.engine.snapshot(), before, 'reading without advancing cannot deliver a paused timer')
  f.engine.prepareAdvance(1).commit()
  assert.deepEqual(f.ledger(), [])
  f.engine.prepareAdvance(1).commit()
  assert.equal(f.ledger()[0]!.tag, 'host:stock')
})

test('native RNG profile permits zero seed/equal no-draw/reversed bounds while the default behavior remains unchanged', () => {
  const native = fixture({ randomProfile: 'original-lcg15-v1', seed: 0 })
  let value = 0
  native
    .prepare(draft => {
      value = draft.random(-7, -7)
    })
    .commit()
  assert.equal(value, -7)
  assert.equal(native.engine.snapshot().rng, 0)
  native
    .prepare(draft => {
      value = draft.random(100, 1)
    })
    .commit()
  assert.deepEqual({ seed: native.engine.snapshot().rng, value }, api.originalRandomBetween(0, 1, 100))
  const owned = fixture({ seed: 123 })
  owned
    .prepare(draft => {
      value = draft.random(7, 7)
    })
    .commit()
  assert.equal(value, 7)
  assert.equal(owned.engine.snapshot().rng, 31682556)
  assert.throws(() => fixture({ seed: 0 }), /Invalid integer/)
  assert.throws(() => fixture({ randomProfile: 'invented' }), /random profile/)
  const before = native.engine.snapshot()
  assert.throws(
    () =>
      native.prepare(draft => {
        try {
          draft.random(-0x80000000, 0)
        } catch {}
      }),
    /interval overflow/,
  )
  assert.deepEqual(native.engine.snapshot(), before)
})

test('trusted original seed writes share the draft, reject other profiles and are revoked after preparation', () => {
  const f = fixture({ randomProfile: 'original-lcg15-v1', seed: 123 }),
    before = f.engine.snapshot()
  let captured: Draft | undefined,
    value = 0
  const tx = f.prepare(draft => {
    captured = draft
    assert.equal(draft.randomProfile(), 'original-lcg15-v1')
    draft.seedOriginalRandom(0)
    value = draft.random(1, 100)
    f.stage('seeded', draft)
  })
  assert.deepEqual(f.engine.snapshot(), before)
  tx.commit()
  assert.deepEqual({ seed: f.engine.snapshot().rng, value }, api.originalRandomBetween(0, 1, 100))
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.ledger(), [])
  assert.throws(() => captured!.seedOriginalRandom(77))
  assert.throws(() => captured!.randomProfile())
  for (const seed of [-1, 0x100000000, 1.5, NaN]) {
    assert.throws(() =>
      f.prepare(draft => {
        try {
          draft.seedOriginalRandom(seed)
        } catch {}
      }),
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
  const owned = fixture({ seed: 123 }),
    ownedBefore = owned.engine.snapshot()
  assert.throws(
    () =>
      owned.prepare(draft => {
        try {
          draft.seedOriginalRandom(0)
        } catch {}
      }),
    /original random profile/,
  )
  assert.deepEqual(owned.engine.snapshot(), ownedBefore)
})

test('typed events restore onto candidate NPC identities before registration, with strict profile and target checks', () => {
  const first = fixture({ randomProfile: 'original-lcg15-v1', seed: 0 })
  first.prepare(draft => draft.enqueueHostEvent(event('npc'), 16) && undefined).commit()
  const saved = first.engine.snapshot()
  const fresh = fixture({ randomProfile: 'original-lcg15-v1', seed: 9 }),
    npc = fresh.rows.get('npc')
  fresh.rows.delete('npc')
  const restored = fresh.engine.prepareRestore(saved, (id: string) =>
    id === 'npc' ? npc : (fresh.rows.get(id) ?? null),
  )
  assert.equal(fresh.engine.snapshot().scheduled.length, 0)
  fresh.rows.set('npc', npc)
  restored.commit()
  fresh.engine.prepareAdvance(2).commit()
  assert.equal(fresh.ledger()[0]!.tag, 'host:npc')
  for (const mutate of [
    (value: any) => {
      value.version = 1
    },
    (value: any) => {
      value.randomProfile = 'xorshift32-v1'
    },
    (value: any) => {
      value.scheduled[0].event.nativeType = 4
    },
    (value: any) => {
      value.scheduled[0].event.holderId = 'door'
    },
    (value: any) => {
      value.scheduled[0].event.holderId = 'unknown'
    },
    (value: any) => {
      value.scheduled[0].invocation = { scriptId: 'events:script' }
    },
  ]) {
    const candidate = structuredClone(saved)
    mutate(candidate)
    assert.throws(() => fresh.engine.prepareRestore(candidate))
  }
  assert.throws(() => fresh.engine.prepareRestore(saved, () => null), /unavailable/)
})

test('destroyed-at-enqueue and destroyed-later targets are consumed without dispatch, leaving later callbacks live', () => {
  for (const enqueueFirst of [false, true]) {
    const f = fixture()
    if (!enqueueFirst) f.destroyed.add('stock')
    f.prepare(draft => {
      draft.enqueueHostEvent(event(), 1)
      draft.enqueueHostEvent(event('npc'), 1)
    }).commit()
    const saved = f.engine.snapshot()
    assert.equal(saved.scheduled[0].event.holderId, enqueueFirst ? 'stock' : null)
    f.destroyed.add('stock')
    const fresh = fixture()
    fresh.destroyed.add('stock')
    fresh.engine.prepareRestore(saved).commit()
    fresh.engine.prepareAdvance(1).commit()
    assert.deepEqual(
      fresh.ledger().map(row => row.tag),
      ['host:npc'],
    )
    assert.deepEqual(fresh.engine.snapshot().scheduled, [])
  }
})

test('a newer equal-deadline callback can destroy the earlier-enqueued target in the same draft', () => {
  const f = fixture(),
    pendingDestroyed = new WeakMap<Draft, Set<string>>()
  f.setLifecycle((id, draft) => f.destroyed.has(id) || pendingDestroyed.get(draft)?.has(id) === true)
  f.setDispatch((_value, draft) => {
    f.stage('first', draft)
    pendingDestroyed.set(draft, new Set(['npc']))
    draft.enlist({
      apply() {
        f.destroyed.add('npc')
      },
      rollback() {
        f.destroyed.delete('npc')
      },
    })
  })
  f.prepare(draft => {
    draft.enqueueHostEvent(event('npc'), 0)
    draft.enqueueHostEvent(event(), 0)
  }).commit()
  f.engine.prepareAdvance(0).commit()
  assert.deepEqual(
    f.ledger().map(row => row.tag),
    ['first'],
  )
  assert.deepEqual(f.engine.snapshot().scheduled, [])
})

test('a destroyed holder hidden from object lookup is consumed before target resolution', () => {
  const f = fixture()
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 1)
    draft.enqueueHostEvent(event('npc'), 1)
  }).commit()
  f.destroyed.add('stock')
  f.rows.delete('stock')
  f.engine.prepareAdvance(1).commit()
  assert.deepEqual(
    f.ledger().map(row => row.tag),
    ['host:npc'],
  )
  assert.deepEqual(f.engine.snapshot().scheduled, [])
})

test('enqueue normalizes an already-destroyed holder hidden from object lookup before checkpointing', () => {
  const f = fixture()
  f.destroyed.add('stock')
  f.rows.delete('stock')
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 1)
    draft.enqueueHostEvent(event('npc'), 1)
  }).commit()
  const saved = f.engine.snapshot()
  assert.equal(saved.scheduled[0].event.holderId, null)
  const fresh = fixture()
  fresh.destroyed.add('stock')
  fresh.rows.delete('stock')
  fresh.engine.prepareRestore(saved).commit()
  fresh.engine.prepareAdvance(1).commit()
  assert.deepEqual(
    fresh.ledger().map(row => row.tag),
    ['host:npc'],
  )
  assert.deepEqual(fresh.engine.snapshot().scheduled, [])
})

test('a trusted due callback can cancel later matching events without cancelling an intervening SCR callback', () => {
  const f = fixture()
  f.setDispatch((value, draft) => {
    f.stage(value.holderId!, draft)
    assert.equal(draft.cancelHostEvents('original-stock-refresh', 'npc'), 2)
  })
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 0)
    draft.invoke({ scriptId: 'events:seed' })
    draft.enqueueHostEvent(event('npc'), 1)
    draft.enqueueHostEvent(event('npc'), 8)
  }).commit()
  const saved = f.engine.snapshot(),
    tx = f.engine.prepareAdvance(1)
  tx.commit()
  assert.deepEqual(
    f.ledger().map(row => row.tag),
    ['stock', 'script'],
  )
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.deepEqual(f.ledger(), [])
})

test('a saved null holder is consumed without requiring a dispatcher or object lookup', () => {
  const f = fixture({ missing: true })
  f.prepare(draft => {
    draft.enqueueHostEvent(event(null), 1)
  }).commit()
  const saved = f.engine.snapshot(),
    fresh = fixture({ missing: true })
  fresh.engine.prepareRestore(saved).commit()
  fresh.engine.prepareAdvance(1).commit()
  assert.deepEqual(fresh.engine.snapshot().scheduled, [])
  assert.deepEqual(fresh.ledger(), [])
})

test('SDK zero-delay recursion uses newest-first ordering in the same draft and obeys its instruction budget', () => {
  const f = fixture(),
    seen: string[] = []
  f.rows.set('queued-now', { id: 'queued-now', type: 'Container' })
  f.setDispatch((value, draft) => {
    seen.push(value.holderId!)
    f.stage(value.holderId!, draft)
    if (seen.length === 1) draft.enqueueHostEvent(event('queued-now'), 0)
  })
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 0)
    draft.enqueueHostEvent(event('npc'), 0)
  }).commit()
  f.engine.prepareAdvance(0).commit()
  assert.deepEqual(seen, ['npc', 'queued-now', 'stock'])
  const loop = fixture({ maxSteps: 12 })
  loop.setDispatch((_value, draft) => {
    draft.random(1, 100)
    draft.enqueueHostEvent(event(), 0)
  })
  loop.prepare(draft => draft.enqueueHostEvent(event(), 0) && undefined).commit()
  const before = loop.engine.snapshot()
  assert.throws(
    () => loop.engine.prepareAdvance(0),
    (error: any) => error.code === 'SCRIPT_BUDGET',
  )
  assert.deepEqual(loop.engine.snapshot(), before)
})

test('unsupported/thenable dispatcher and lifecycle faults poison queue, RNG, clock and prior effects', async t => {
  for (const kind of ['missing', 'async', 'nonvoid', 'caught', 'lifecycle'] as const)
    await t.test(kind, async () => {
      const f = fixture({ missing: kind === 'missing' })
      f.prepare(draft => {
        draft.enqueueHostEvent(event(), 1)
        draft.enqueueHostEvent(event('npc'), 1)
      }).commit()
      if (kind === 'async')
        f.setDispatch((_event, draft) => {
          f.stage('pending', draft)
          draft.random(1, 100)
          return Promise.reject(Error('async dispatch'))
        })
      if (kind === 'nonvoid')
        f.setDispatch((_event, draft) => {
          f.stage('pending', draft)
          draft.random(1, 100)
          return 7
        })
      if (kind === 'caught')
        f.setDispatch((_event, draft) => {
          f.stage('pending', draft)
          try {
            draft.cancelHostEvents('invented' as any, 'stock')
          } catch {}
        })
      if (kind === 'lifecycle')
        f.setLifecycle(id => {
          if (id === 'npc') throw Error('lifecycle failure')
          return false
        })
      const before = f.engine.snapshot()
      assert.throws(() => f.engine.prepareAdvance(1))
      assert.deepEqual(f.engine.snapshot(), before)
      assert.deepEqual(f.ledger(), [])
      assert.deepEqual(f.published, [])
      await Promise.resolve()
    })
})

test('invalid enqueue/cancel, queue bounds and shared sequence overflow poison even caught failures', () => {
  const f = fixture()
  for (const action of [
    (draft: Draft) => draft.enqueueHostEvent({ ...event(), nativeType: 4 } as any, 0),
    (draft: Draft) => draft.enqueueHostEvent(event('door'), 0),
    (draft: Draft) => draft.enqueueHostEvent(event('unknown'), 0),
    (draft: Draft) => draft.enqueueHostEvent(event(), -1),
    (draft: Draft) => draft.cancelHostEvents('bad' as any, 'stock'),
  ]) {
    assert.throws(() =>
      f.prepare(draft => {
        try {
          action(draft)
        } catch {}
      }),
    )
    assert.deepEqual(f.engine.snapshot().scheduled, [])
  }
  const large = fixture({ maxSteps: 10000 }),
    empty = large.engine.snapshot()
  assert.throws(
    () =>
      large.prepare(draft => {
        for (let index = 0; index < 4096; index++) draft.enqueueHostEvent(event(), 1000)
        try {
          draft.enqueueHostEvent(event(), 0)
        } catch {}
      }),
    /Too many scheduled/,
  )
  assert.deepEqual(large.engine.snapshot(), empty)
  const ceiling = f.engine.snapshot()
  ceiling.nextCall = Number.MAX_SAFE_INTEGER
  f.engine.prepareRestore(ceiling).commit()
  const before = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        try {
          draft.enqueueHostEvent(event(), 0)
        } catch {}
      }),
    /Invalid integer/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.throws(
    () =>
      f.prepare(draft => {
        try {
          draft.invoke({ scriptId: 'events:seed' })
        } catch {}
      }),
    /Invalid integer/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  ceiling.nextCall = Number.MAX_SAFE_INTEGER - 1
  f.engine.prepareRestore(ceiling).commit()
  f.prepare(draft => {
    assert.equal(draft.enqueueHostEvent(event(), 0), `call:${Number.MAX_SAFE_INTEGER - 1}`)
  }).commit()
  assert.equal(f.engine.snapshot().nextCall, Number.MAX_SAFE_INTEGER)
  const time = fixture(),
    end = time.engine.snapshot()
  end.clockMs = Number.MAX_SAFE_INTEGER
  time.engine.prepareRestore(end).commit()
  assert.throws(
    () =>
      time.prepare(draft => {
        try {
          draft.enqueueHostEvent(event(), 1)
        } catch {}
      }),
    /Invalid integer/,
  )
  assert.throws(() => time.engine.prepareAdvance(1), /Invalid integer/)
  assert.deepEqual(time.engine.snapshot(), end)
})

test('saved event rows reject extra fields, duplicate or malformed sequence IDs and mismatched target identity', () => {
  const f = fixture()
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 1)
  }).commit()
  const saved = f.engine.snapshot()
  for (const mutate of [
    (value: any) => {
      value.scheduled[0].unexpected = true
    },
    (value: any) => {
      value.scheduled[0].event.unexpected = true
    },
    (value: any) => {
      value.scheduled.push(structuredClone(value.scheduled[0]))
    },
    (value: any) => {
      value.scheduled[0].id = 'call:01'
    },
    (value: any) => {
      value.scheduled[0].id = 'call:2'
    },
    (value: any) => {
      value.scheduled[0].dueMs = -1
    },
    (value: any) => {
      value.scheduled[0].dueMs = Number.MAX_SAFE_INTEGER + 1
    },
  ]) {
    const candidate = structuredClone(saved)
    mutate(candidate)
    assert.throws(() => f.engine.prepareRestore(candidate))
    assert.deepEqual(f.engine.snapshot(), saved)
  }
  assert.throws(() => f.engine.prepareRestore(saved, () => ({ id: 'npc', type: 'Npc' })), /unavailable/)
  assert.deepEqual(f.engine.snapshot(), saved)
})

test('superseded event preparations cannot commit or rewind another committed queue', () => {
  const f = fixture(),
    first = f.prepare(draft => {
      draft.enqueueHostEvent(event(), 1)
    }),
    second = f.prepare(draft => {
      draft.enqueueHostEvent(event('npc'), 2)
    })
  second.commit()
  const saved = f.engine.snapshot()
  assert.throws(
    () => first.commit(),
    (error: any) => error.code === 'STALE_TRANSACTION',
  )
  first.rollback()
  assert.deepEqual(f.engine.snapshot(), saved)
  const due = f.engine.prepareAdvance(1)
  f.prepare(draft => {
    draft.enqueueHostEvent(event(), 10)
  }).commit()
  const newer = f.engine.snapshot()
  assert.throws(
    () => due.commit(),
    (error: any) => error.code === 'STALE_TRANSACTION',
  )
  due.rollback()
  assert.deepEqual(f.engine.snapshot(), newer)
  assert.deepEqual(f.ledger(), [])
})

test('retained queue capabilities expire, unused preparations cannot leak, and teardown clears both event kinds', () => {
  const f = fixture()
  let retained!: Draft
  const tx = f.prepare(draft => {
    retained = draft
    draft.enqueueHostEvent(event(), 0)
    draft.invoke({ scriptId: 'events:seed' })
  })
  tx.rollback()
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  assert.throws(() => retained.enqueueHostEvent(event(), 0), /no longer active/)
  assert.throws(() => retained.cancelHostEvents('original-stock-refresh', 'stock'), /no longer active/)
  const pending = f.prepare(draft => draft.enqueueHostEvent(event(), 0) && undefined)
  f.engine.dispose()
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  assert.throws(() => pending.commit(), /disposed/)
  assert.throws(() => f.engine.prepareAdvance(0), /disposed/)
})

test('Resting typed queue coalesces before sequence allocation and dispatches exactly at its retained game-hour deadline', () => {
  const f = fixture(),
    value = { kind: 'original-resting', nativeType: 7, holderId: '0', scheduledAtSeconds: -2147483648 }
  f.rows.set('0', { id: '0', type: 'Pc' })
  let calls = 0
  f.setDispatch((actual, draft) => {
    f.engine.assertDraft(draft)
    assert.deepEqual(actual, value)
    calls++
  })
  f.prepare((draft: any) => {
    assert.equal(draft.enqueueHostEvent(value, 3600000), 'call:1')
  }).commit()
  const saved = f.engine.snapshot()
  assert.deepEqual(saved.scheduled, [{ id: 'call:1', dueMs: 3600000, event: value }])
  const ceiling = structuredClone(saved)
  ceiling.nextCall = Number.MAX_SAFE_INTEGER
  f.engine.prepareRestore(ceiling).commit()
  const duplicate = f.prepare((draft: any) => {
    assert.equal(draft.enqueueHostEvent({ ...value, scheduledAtSeconds: 123 }, 3600000), 'call:1')
  })
  duplicate.commit()
  assert.deepEqual(f.engine.snapshot(), ceiling)
  duplicate.rollback()
  assert.deepEqual(f.engine.snapshot(), ceiling)
  const boundary = structuredClone(ceiling)
  boundary.clockMs = 3599992
  f.engine.prepareRestore(boundary).commit()
  const before = f.engine.snapshot(),
    rng = before.rng,
    due = f.engine.prepareAdvance(1)
  due.commit()
  assert.equal(calls, 1)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  assert.equal(f.engine.snapshot().rng, rng)
  assert.equal(f.engine.snapshot().nextCall, Number.MAX_SAFE_INTEGER)
  due.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.engine.prepareAdvance(1)
  retry.commit()
  retry.flushEffects()
  assert.equal(calls, 2)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  assert.deepEqual(f.ledger(), [])
})

test('Resting typed restore rejects copied extra fields, duplicate holders and unsupported targets without touching the queue', () => {
  const f = fixture()
  f.rows.set('0', { id: '0', type: 'Pc' })
  const value = { kind: 'original-resting', nativeType: 7, holderId: '0', scheduledAtSeconds: 2147483647 }
  f.prepare((draft: any) => {
    draft.enqueueHostEvent(value, 3600000)
  }).commit()
  const saved = f.engine.snapshot()
  const fresh = fixture()
  fresh.rows.set('0', { id: '0', type: 'Pc' })
  fresh.engine.prepareRestore(saved).commit()
  assert.deepEqual(fresh.engine.snapshot(), saved)
  for (const mutate of [
    (row: any) => {
      row.scheduled[0].event.nativeType = 22
    },
    (row: any) => {
      row.scheduled[0].event.holderId = 'door'
    },
    (row: any) => {
      row.scheduled[0].event.holderId = null
    },
    (row: any) => {
      row.scheduled[0].event.scheduledAtSeconds = 2147483648
    },
    (row: any) => {
      row.scheduled[0].event.extra = true
    },
    (row: any) => {
      delete row.scheduled[0].event.scheduledAtSeconds
    },
    (row: any) => {
      row.nextCall = 3
      row.scheduled.push({ ...structuredClone(row.scheduled[0]), id: 'call:2' })
    },
  ]) {
    const candidate = structuredClone(saved)
    mutate(candidate)
    assert.throws(() => fresh.engine.prepareRestore(candidate))
    assert.deepEqual(fresh.engine.snapshot(), saved)
  }
  for (const action of [
    (draft: any) => draft.enqueueHostEvent(value, 3599999),
    (draft: any) => draft.enqueueHostEvent({ ...value, holderId: 'door' }, 3600000),
    (draft: any) => draft.enqueueHostEvent({ ...value, scheduledAtSeconds: 1.5 }, 3600000),
  ]) {
    assert.throws(() =>
      fresh.prepare((draft: any) => {
        try {
          action(draft)
        } catch {}
      }),
    )
    assert.deepEqual(fresh.engine.snapshot(), saved)
  }
  fresh.rows.set('0', { id: '0', type: 'Portal' })
  assert.throws(() => fresh.engine.prepareRestore(saved))
  fresh.rows.set('0', { id: '0', type: 'Pc' })
  assert.deepEqual(fresh.engine.snapshot(), saved)
})

test('Resting preserves actual NPC identities and independent PC timers with per-holder coalescence and rollback', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    value = (holderId: string) => ({ kind: 'original-resting', nativeType: 7, holderId, scheduledAtSeconds: 54000 })
  f.prepare((draft: any) => {
    draft.enqueueHostEvent(value('npc'), 3600000)
    draft.enqueueHostEvent(value('pc'), 3600000)
    draft.enqueueHostEvent({ ...value('npc'), scheduledAtSeconds: 54001 }, 3600000)
  }).commit()
  const saved = f.engine.snapshot()
  assert.deepEqual(
    saved.scheduled.map((r: any) => [r.id, r.event.holderId, r.event.scheduledAtSeconds]),
    [
      ['call:1', 'npc', 54000],
      ['call:2', 'pc', 54000],
    ],
  )
  const fresh = fixture()
  fresh.engine.prepareRestore(saved).commit()
  assert.deepEqual(fresh.engine.snapshot(), saved)
  const boundary = structuredClone(saved)
  boundary.clockMs = 3599992
  fresh.engine.prepareRestore(boundary).commit()
  let calls = 0
  fresh.setDispatch((event: any, draft: any) => {
    api.assertScriptHostEventDispatch(fresh.engine, draft, event)
    calls++
    fresh.stage('resting', draft)
  })
  const initial = fresh.engine.snapshot(),
    due = fresh.engine.prepareAdvance(1)
  due.commit()
  assert.equal(calls, 2)
  assert.deepEqual(fresh.engine.snapshot().scheduled, [])
  due.rollback()
  assert.deepEqual(fresh.engine.snapshot(), initial)
  const retry = fresh.engine.prepareAdvance(1)
  retry.commit()
  retry.flushEffects()
  assert.equal(calls, 4)
  assert.deepEqual(
    fresh.ledger().map((r: any) => r.tag),
    ['resting', 'resting'],
  )
  assert.deepEqual(before.scheduled, [])
})

test('Fatigue8 coalesces actor/subtype without consuming sequence and expires its genuine dispatch identity after return', () => {
  const f = fixture()
  f.rows.set('0', { id: '0', type: 'Pc' })
  const value = { kind: 'original-fatigue', nativeType: 8, holderId: '0', subtype: 0, scheduledAtSeconds: 54000 }
  let retained: any,
    activeDraft: any,
    calls = 0,
    touches = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('foreign event getter')
      },
    },
  )
  f.setDispatch((actual: any, draft: any) => {
    calls++
    retained = actual
    activeDraft = draft
    api.assertScriptHostEventDispatch(f.engine, draft, actual)
    assert.throws(() => api.assertScriptHostEventDispatch(f.engine, draft, { ...actual }), /exact currently/)
    assert.throws(() => api.assertScriptHostEventDispatch(f.engine, draft, foreign), /exact currently/)
    assert.throws(() => api.assertScriptHostEventDispatch(Object.create(f.engine), draft, foreign))
    f.stage('recovery', draft)
  })
  f.prepare((draft: any) => {
    assert.equal(draft.enqueueHostEvent(value, 80000), 'call:1')
    assert.equal(draft.enqueueHostEvent({ ...value, scheduledAtSeconds: 54010 }, 80000), 'call:1')
  }).commit()
  const saved = f.engine.snapshot()
  assert.equal(saved.nextCall, 2)
  assert.deepEqual(saved.scheduled, [{ id: 'call:1', dueMs: 80000, event: value }])
  const due = structuredClone(saved)
  due.clockMs = 79992
  f.engine.prepareRestore(due).commit()
  const before = f.engine.snapshot(),
    tx = f.engine.prepareAdvance(1)
  tx.commit()
  assert.equal(calls, 1)
  assert.equal(touches, 0)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  assert.throws(() => api.assertScriptHostEventDispatch(f.engine, activeDraft, retained), /exact currently/)
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.ledger(), [])
  const retry = f.engine.prepareAdvance(1)
  retry.commit()
  retry.flushEffects()
  assert.equal(calls, 2)
  assert.equal(f.ledger().length, 1)
})
test('Fatigue8 dispatch scope clears on a callback fault and finalizing queue reads admit only the real finalizer', () => {
  const f = fixture()
  f.rows.set('0', { id: '0', type: 'Pc' })
  const value = { kind: 'original-fatigue', nativeType: 8, holderId: '0', subtype: 0, scheduledAtSeconds: 54000 }
  let eventData: any, draftData: any, observed: any
  f.host.finalizeDraft = (draft: any) => {
    observed = api.readScriptFinalizingFatigueEvents(f.engine, draft)
    assert.throws(() => api.readScriptFinalizingFatigueEvents(Object.create(f.engine), draft))
  }
  f.prepare((draft: any) => {
    assert.throws(() => api.readScriptFinalizingFatigueEvents(f.engine, draft), /finalizing/)
    draft.enqueueHostEvent(value, 80000)
  }).commit()
  assert.deepEqual(observed, [{ dueMs: 80000, event: value }])
  assert.equal(Object.isFrozen(observed[0].event), true)
  const saved = f.engine.snapshot()
  saved.clockMs = 79992
  f.engine.prepareRestore(saved).commit()
  f.setDispatch((event: any, draft: any) => {
    eventData = event
    draftData = draft
    api.assertScriptHostEventDispatch(f.engine, draft, event)
    throw Error('owned fatigue fault')
  })
  assert.throws(() => f.engine.prepareAdvance(1), /owned fatigue fault/)
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.throws(() => api.assertScriptHostEventDispatch(f.engine, draftData, eventData), /exact currently/)
  f.setDispatch(() => {})
  const retry = f.engine.prepareAdvance(1)
  retry.commit()
  assert.deepEqual(observed, [])
})
test('Fatigue8 restore refuses wrong subtype targets timestamps and duplicate native recovery slots', () => {
  const f = fixture()
  f.rows.set('0', { id: '0', type: 'Pc' })
  const value = { kind: 'original-fatigue', nativeType: 8, holderId: '0', subtype: 0, scheduledAtSeconds: -2147483648 }
  f.prepare((draft: any) => {
    draft.enqueueHostEvent(value, 80000)
  }).commit()
  const saved = f.engine.snapshot()
  for (const mutate of [
    (s: any) => {
      s.scheduled[0].event.subtype = 1
    },
    (s: any) => {
      s.scheduled[0].event.holderId = 'door'
    },
    (s: any) => {
      s.scheduled[0].event.scheduledAtSeconds = 2147483648
    },
    (s: any) => {
      s.scheduled[0].event.extra = true
    },
    (s: any) => {
      s.nextCall = 3
      s.scheduled.push({ ...structuredClone(s.scheduled[0]), id: 'call:2' })
    },
  ]) {
    const next = structuredClone(saved)
    mutate(next)
    assert.throws(() => f.engine.prepareRestore(next))
    assert.deepEqual(f.engine.snapshot(), saved)
  }
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        draft.enqueueHostEvent(value, 79999)
      }),
    /80000/,
  )
  assert.deepEqual(f.engine.snapshot(), saved)
  const restored = fixture()
  restored.rows.set('0', { id: '0', type: 'Pc' })
  restored.engine.prepareRestore(saved).commit()
  assert.deepEqual(restored.engine.snapshot(), saved)
  restored.engine.dispose()
  assert.deepEqual(restored.engine.snapshot().scheduled, [])
})

test('corpse24 retains signed param1 through queue restore, dispatch authentication and full clock undo', () => {
  const f = fixture(),
    value: any = { kind: 'original-corpse-decay', nativeType: 24, holderId: 'blood', scheduledAtSeconds: -2147483648 }
  f.rows.set('blood', { id: 'blood', type: 'Scenery' })
  let count = 0
  f.setDispatch((event, draft) => {
    api.assertScriptHostEventDispatch(f.engine, draft, event)
    assert.equal(event.kind, 'original-corpse-decay')
    assert.equal((event as any).scheduledAtSeconds, -2147483648)
    count++
    f.stage('corpse24', draft)
  })
  f.prepare(d => {
    d.enqueueHostEvent(value, 172800000)
  }).commit()
  const image = f.engine.snapshot()
  assert.equal(image.scheduled[0].dueMs, 172800000)
  image.clockMs = 172799992
  const loaded = f.engine.prepareRestore(image)
  loaded.commit()
  loaded.flushEffects()
  const before = f.engine.snapshot(),
    tick = f.engine.prepareAdvance(1)
  tick.commit()
  assert.equal(count, 1)
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  assert.equal(f.ledger().length, 1)
  tick.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.ledger().length, 0)
  const retry = f.engine.prepareAdvance(1)
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.published, ['corpse24'])
  for (const bad of [
    { ...value, nativeType: 25 },
    { ...value, scheduledAtSeconds: 0x80000000 },
    { ...value, extra: true },
  ])
    assert.throws(
      () =>
        f.prepare(d => {
          d.enqueueHostEvent(bad, 1)
        }),
      /host event|integer|range/,
    )
})
