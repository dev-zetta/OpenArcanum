// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft, ScriptObjectLockEvent } from '../dist-types/shared/scripting/ScriptApi'
import type { OriginalObjectLockEventHost } from '../dist-types/server/authority/OriginalObjectLocks'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalObjectLocks';export {default as OwnedObjectLocks} from './server/authority/OwnedObjectLocks';export {default as ScriptEngine,readScriptHostEventDispatch} from './shared/scripting/ScriptEngine';export * from './server/authority/OriginalPortalAnimation';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-object-lock-tests.ts',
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
  api = compiled.exports
})
function kernel(flags = 1, objectType = 1) {
  const trace: unknown[] = [],
    state = { flags, objectType, lockable: true, hour: 12, open: true, frame: 1 }
  const host: OriginalObjectLockEventHost = {
    guard: body => body(),
    isLockable: () => {
      trace.push('lockable')
      return state.lockable
    },
    objectType: () => {
      trace.push('type')
      return state.objectType
    },
    readFlags: t => {
      trace.push(['flags', t])
      return state.flags
    },
    writeFlags: (t, value) => {
      trace.push(['write', t, value])
      state.flags = value
    },
    hour: () => {
      trace.push('hour')
      return state.hour
    },
    enqueueLockEvent: delay => {
      trace.push(['timer21', delay])
    },
    portalIsOpen: () => {
      trace.push('portal-open')
      return state.open
    },
    togglePortal: () => {
      trace.push('toggle')
      state.open = !state.open
    },
    currentArtFrame: () => {
      trace.push('art-frame')
      return state.frame
    },
    decrementCurrentAid: () => {
      trace.push('decrement')
      state.frame--
    },
  }
  return { state, trace, host }
}

test('441D40 shares exact timed lock precedence and lazy clock reads across Portal and Container', () => {
  for (const type of [1, 2])
    for (const flags of [0, 1, 0x21, 0x41, 0x61, 0x81, 9, 0x80000001])
      for (const hour of [0, 6, 7, 12, 21, 22, 23]) {
        const f = kernel(flags, type)
        f.state.hour = hour
        const day = hour >= 7 && hour <= 21
        const wanted = !(flags & 0x88) && (!(flags & 0x20) || day) && (!(flags & 0x40) || !day) && !!(flags & 1) ? 1 : 0
        assert.equal(api.originalObjectLocked(f.host), wanted)
        assert.equal(f.trace.includes('hour'), !(flags & 0x88))
      }
  const f = kernel()
  f.state.lockable = false
  assert.equal(api.originalObjectLocked(f.host), 0)
  assert.deepEqual(f.trace, ['lockable'])
})

test('441DD0 queues before the write and rereads lockability, type, flags and clock afterward', () => {
  const f = kernel(0x80000103, 2)
  api.setOriginalObjectLocked(f.host, 0)
  assert.equal(f.state.flags, 0x80000102)
  assert.deepEqual(f.trace, [
    'lockable',
    'type',
    ['flags', 2],
    ['timer21', 3600000],
    ['write', 2, 0x80000102],
    'lockable',
    'type',
    ['flags', 2],
    'hour',
  ])
  f.trace.length = 0
  api.setOriginalObjectLocked(f.host, 1)
  assert.equal(f.state.flags, 0x80000103)
  assert.equal(
    f.trace.some(v => Array.isArray(v) && v[0] === 'timer21'),
    false,
  )
  for (const value of [-1, 2, 0x7fffffff]) {
    const g = kernel(1)
    api.setOriginalObjectLocked(g.host, value)
    assert.equal(g.state.flags, 0)
    assert.equal(
      g.trace.some(v => Array.isArray(v) && v[0] === 'timer21'),
      false,
    )
  }
})

test('441F10 jams on any nonzero signed value, preserves other bits and never cancels existing timers', () => {
  const f = kernel(0x80000101)
  assert.equal(api.setOriginalObjectJammed(f.host, -1), 1)
  assert.deepEqual(f.trace, ['lockable', 'type', ['flags', 1], ['timer21', 86400000], ['write', 1, 0x80000103]])
  f.trace.length = 0
  api.setOriginalObjectJammed(f.host, 7)
  api.setOriginalObjectJammed(f.host, 0)
  assert.equal(f.state.flags, 0x80000101)
  assert.equal(f.trace.includes('hour'), false)
  assert.equal(
    f.trace.some(v => Array.isArray(v) && v[0] === 'timer21'),
    false,
  )
  const g = kernel()
  g.state.lockable = false
  assert.equal(api.setOriginalObjectJammed(g.host, 1), 0)
  assert.deepEqual(g.trace, ['lockable'])
})

test('441E90 relocks then unjams then closes, regardless of MagicallyHeld or Sticky', () => {
  const f = kernel(0x106)
  assert.equal(api.processOriginalObjectLockEvent(f.host), 1)
  assert.equal(f.state.flags, 0x105)
  assert.equal(f.state.open, false)
  assert.deepEqual(f.trace, [
    'lockable',
    'type',
    ['flags', 1],
    ['write', 1, 0x107],
    'lockable',
    'type',
    ['flags', 1],
    'hour',
    'lockable',
    'type',
    ['flags', 1],
    ['write', 1, 0x105],
    'type',
    'portal-open',
    'toggle',
  ])
  f.trace.length = 0
  api.processOriginalObjectLockEvent(f.host)
  assert.equal(f.trace.includes('toggle'), false)
  for (const frame of [0, 1, 2]) {
    const g = kernel(2, 2)
    g.state.frame = frame
    api.processOriginalObjectLockEvent(g.host)
    assert.equal(g.state.flags, 1)
    assert.equal(g.state.frame, frame === 1 ? 0 : frame)
    assert.equal(g.trace.includes('portal-open'), false)
  }
})

test('native lock ports reject async results, accessors, nonvoid writers and replayed guards', () => {
  for (const change of [
    (f: ReturnType<typeof kernel>) => {
      f.host.hour = (() => Promise.resolve(12)) as any
    },
    (f: ReturnType<typeof kernel>) => {
      Object.defineProperty(f.host, 'readFlags', { get: () => () => 1 })
    },
    (f: ReturnType<typeof kernel>) => {
      f.host.writeFlags = (() => 1) as any
    },
    (f: ReturnType<typeof kernel>) => {
      f.host.guard = body => {
        body()
        return body()
      }
    },
    (f: ReturnType<typeof kernel>) => {
      f.host.guard = (() => 1) as any
    },
  ]) {
    const f = kernel()
    change(f)
    assert.throws(() => api.setOriginalObjectLocked(f.host, 1), { code: 'UNSUPPORTED_ORIGINAL_OBJECT_LOCKS' })
  }
})

function world() {
  const rows = new Map<string, any>([
    ['door', { id: 'door', type: 'Portal' }],
    ['chest', { id: 'chest', type: 'Container' }],
    ['excluded', { id: 'excluded', type: 'Container' }],
    ['npc', { id: 'npc', type: 'Npc' }],
  ])
  const declarations = Object.freeze([
    Object.freeze({ id: 'door', type: 'Portal', flags: 0x101, basicPrototype: 2000 }),
    Object.freeze({ id: 'chest', type: 'Container', flags: 1, basicPrototype: 3000 }),
    Object.freeze({ id: 'excluded', type: 'Container', flags: 1, basicPrototype: 0xbcf }),
  ])
  let locks: any,
    live = true,
    failArt = false,
    art = new Map([
      ['door', 0x30000400 | (6 << 14)],
      ['chest', 1],
      ['excluded', 1],
    ])
  const pending = new WeakMap<ScriptTransactionDraft, Map<string, number>>(),
    dispatched: [string, string][] = []
  const host: any = {
    getObject: (id: string) => rows.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation() {},
    dispatchHostEvent(event: Readonly<ScriptObjectLockEvent>, draft: ScriptTransactionDraft) {
      dispatched.push([api.readScriptHostEventDispatch(engine, draft, event).id, event.holderId!])
      locks.dispatch(event, draft)
    },
  }
  const engine = new api.ScriptEngine({
    host,
    resolver: { contentIdentity: 'owned-lock-world', resolve: () => undefined },
  })
  const artValue = (id: string, draft: ScriptTransactionDraft) => (pending.get(draft) ?? art).get(id)!
  const writeArt = (id: string, value: number, draft: ScriptTransactionDraft) => {
    let after = pending.get(draft)
    if (!after) {
      const before = art
      after = new Map(before)
      const held = after
      pending.set(draft, held)
      draft.enlist({
        apply() {
          assert.equal(art === before, true)
          art = held
        },
        rollback() {
          if (art === held) art = before
        },
        discard() {
          pending.delete(draft)
        },
      })
    }
    after.set(id, value)
  }
  locks = new api.OwnedObjectLocks({
    profile: 'owned-object-locks-v1',
    engine,
    objects: declarations,
    clockIdentity: 'owned-hour12-v1',
    assertObject(id: string, type: string, draft: ScriptTransactionDraft) {
      engine.assertDraft(draft)
      assert.equal(live, true)
      assert.equal(rows.get(id)?.type, type)
    },
    prepareObjectReview(id: string, type: string, draft: ScriptTransactionDraft) {
      engine.assertDraft(draft)
      const allocation = rows.get(id)
      const check = () => {
        assert.equal(live, true, 'owned object lifetime expired')
        assert.equal(rows.get(id) === allocation, true, 'owned object allocation changed')
        assert.equal(allocation.type, type)
      }
      return { preflightApply: check, apply: check, rollback() {} }
    },
    hour: () => 12,
    portalIsOpen: (id: string, draft: ScriptTransactionDraft) => ((artValue(id, draft) >>> 14) & 31) !== 0,
    togglePortal(id: string, draft: ScriptTransactionDraft) {
      api.toggleOriginalPortalFrames({
        guard: (body: () => unknown) => draft.guard(body),
        objectType: () => 1,
        currentAid: () => artValue(id, draft),
        artInfo: () => ({ status: 0, frameCount: 7 }),
        setObjectFlags() {},
        clearObjectFlags() {},
        installAid: (aid: number) => writeArt(id, aid, draft),
      })
      if (failArt) throw new Error('late artwork fault')
    },
    currentArtFrame: artValue,
    decrementCurrentAid(id: string, draft: ScriptTransactionDraft) {
      writeArt(id, artValue(id, draft) - 1, draft)
    },
  })
  const flags = (id: string) => locks.snapshot().objects.find((row: { id: string }) => row.id === id).flags
  const restore = (scripts: any, state = locks.snapshot()) => {
    const tx = engine.prepareRestore(scripts),
      physical = locks.prepareRestore(state, tx.candidate)
    try {
      physical.apply()
      tx.commit()
    } catch (error) {
      physical.rollback()
      tx.rollback()
      throw error
    }
    physical.publish?.()
    tx.flushEffects()
  }
  const near = (clockMs: number) => {
    const saved = engine.snapshot()
    saved.clockMs = clockMs
    restore(saved)
  }
  return {
    engine,
    locks,
    rows,
    host,
    declarations,
    flags,
    restore,
    near,
    dispatched,
    art: (id: string) => art.get(id),
    setLive: (value: boolean) => {
      live = value
    },
    setArtFault: (value: boolean) => {
      failArt = value
    },
  }
}

test('world-owned flags compose in one draft, preserve prototype input and roll back with the saved queue', () => {
  const f = world(),
    before = f.engine.snapshot(),
    state = f.locks.snapshot()
  const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    f.locks.setLocked('door', 0, draft)
    assert.equal(f.locks.locked('door', draft), 0)
    f.locks.setJammed('door', 1, draft)
    f.locks.setJammed('door', 1, draft)
  })
  assert.equal(f.flags('door'), 0x101)
  assert.deepEqual(f.engine.snapshot(), before)
  tx.commit()
  assert.equal(f.flags('door'), 0x102)
  assert.deepEqual(
    f.engine.snapshot().scheduled.map((row: any) => [row.id, row.dueMs, row.event]),
    [
      ['call:1', 3600000, { kind: 'original-object-lock', nativeType: 21, holderId: 'door' }],
      ['call:2', 86400000, { kind: 'original-object-lock', nativeType: 21, holderId: 'door' }],
    ],
  )
  assert.equal(f.declarations[0]!.flags, 0x101)
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.locks.snapshot() === state, true)
})

test('saved Lock21 runs while idle, clears jam and closes the Portal through the native frame kernel', () => {
  const f = world()
  f.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      f.locks.setLocked('door', 0, d)
      f.locks.setJammed('door', 1, d)
    })
    .commit()
  f.near(3599992)
  const before = f.engine.snapshot(),
    flags = f.locks.snapshot(),
    aid = f.art('door')
  const tick = f.engine.prepareAdvance(1)
  assert.equal(f.flags('door'), 0x102)
  assert.equal(f.art('door'), aid)
  tick.commit()
  assert.equal(f.engine.clockMs, 3600000)
  assert.equal(f.flags('door'), 0x101)
  assert.equal((f.art('door')! >>> 14) & 31, 0)
  assert.deepEqual(
    f.engine.snapshot().scheduled.map((row: any) => row.id),
    ['call:2'],
  )
  tick.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.locks.snapshot() === flags, true)
  assert.equal(f.art('door'), aid)
  f.engine.prepareAdvance(1).commit()
  f.near(86399992)
  f.engine.prepareAdvance(1).commit()
  assert.equal(f.flags('door'), 0x101)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
})

test('a one-day jam callback also locks an originally unlocked Container and decrements only frame1', () => {
  const f = world()
  f.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      f.locks.setLocked('chest', 2, d)
      f.locks.setJammed('chest', -1, d)
    })
    .commit()
  assert.equal(f.flags('chest'), 2)
  assert.equal(f.engine.snapshot().scheduled.length, 1)
  f.near(86399992)
  f.engine.prepareAdvance(1).commit()
  assert.equal(f.flags('chest'), 1)
  assert.equal(f.art('chest'), 0)
})

test('repeated unlock/jam cycles retain duplicate timer IDs and deterministic deadline ordering through cold restore', () => {
  const f = world()
  f.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      f.locks.setLocked('door', 0, d)
      f.locks.setLocked('door', 1, d)
      f.locks.setLocked('door', 0, d)
      f.locks.setLocked('chest', 0, d)
    })
    .commit()
  f.near(3599992)
  const saved = { scripts: f.engine.snapshot(), locks: f.locks.snapshot() },
    fresh = world()
  assert.deepEqual(
    saved.scripts.scheduled.map(({ id, dueMs }: { id: string; dueMs: number }) => [id, dueMs]),
    [
      ['call:1', 3600000],
      ['call:2', 3600000],
      ['call:3', 3600000],
    ],
  )
  fresh.restore(saved.scripts, saved.locks)
  assert.deepEqual(fresh.engine.snapshot(), saved.scripts)
  assert.deepEqual(fresh.locks.snapshot(), saved.locks)
  fresh.engine.prepareAdvance(1).commit()
  assert.deepEqual(fresh.dispatched, [
    ['call:3', 'chest'],
    ['call:2', 'door'],
    ['call:1', 'door'],
  ])
  assert.equal(fresh.flags('door'), 0x101)
  assert.equal(fresh.flags('chest'), 1)
  assert.deepEqual(fresh.engine.snapshot().scheduled, [])
})

test('late artwork faults rewind flags, timers, clock and staged native frames without changing another world', () => {
  const f = world(),
    other = world()
  f.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      f.locks.setLocked('door', 0, d)
      f.locks.setJammed('door', 1, d)
    })
    .commit()
  f.near(3599992)
  f.setArtFault(true)
  const before = f.engine.snapshot(),
    state = f.locks.snapshot(),
    aid = f.art('door')
  assert.throws(() => f.engine.prepareAdvance(1), /late artwork fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.locks.snapshot() === state, true)
  assert.equal(f.art('door'), aid)
  assert.equal(other.flags('door'), 0x101)
  assert.equal(other.engine.clockMs, 0)
  f.setArtFault(false)
  f.engine.prepareAdvance(1).commit()
  assert.equal(f.flags('door'), 0x101)
})

test('lock authority rejects foreign drafts, direct dispatch, stale allocations and use after teardown', () => {
  const f = world(),
    other = world(),
    event: ScriptObjectLockEvent = { kind: 'original-object-lock', nativeType: 21, holderId: 'door' }
  other.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      assert.throws(() => f.locks.setLocked('door', 0, d), /this engine/)
    })
    .commit()
  f.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      assert.throws(() => f.locks.dispatch(event, d), /currently dispatched/)
    })
    .commit()
  const before = f.engine.snapshot()
  f.setLive(false)
  assert.throws(
    () =>
      f.engine.prepareDraft((d: ScriptTransactionDraft) => {
        try {
          f.locks.setLocked('door', 0, d)
        } catch {}
      }),
    /false/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  f.setLive(true)
  f.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      assert.equal(f.locks.setJammed('excluded', 1, d), 0)
      f.locks.setLocked('excluded', 0, d)
    })
    .commit()
  assert.equal(f.flags('excluded'), 1)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  f.locks.dispose()
  assert.throws(() => f.locks.snapshot(), /disposed/)
})

test('saved owned lock layouts reject immutable-bit changes, unknown identities and unowned event targets', () => {
  const f = world(),
    saved = f.locks.snapshot(),
    scripts = f.engine.snapshot()
  for (const mutate of [
    (v: any) => {
      v.objects[0].flags ^= 0x100
    },
    (v: any) => {
      v.objects[0].id = 'other'
    },
    (v: any) => {
      v.objects.reverse()
    },
    (v: any) => {
      v.contentIdentity = '0'.repeat(64)
    },
    (v: any) => {
      v.objects.push({ id: 'extra', flags: 0 })
    },
  ]) {
    const candidate = structuredClone(saved)
    mutate(candidate)
    assert.throws(() => f.locks.prepareRestore(candidate, scripts))
    assert.equal(f.locks.snapshot() === saved, true)
  }
  const queue = structuredClone(scripts)
  queue.scheduled.push({
    id: 'call:1',
    dueMs: 3600000,
    event: { kind: 'original-object-lock', nativeType: 21, holderId: 'npc' },
  })
  assert.throws(() => f.locks.prepareRestore(saved, queue), /outside the owned declaration/)
})

test('a removed or replaced allocation after preparation cannot commit stale lock changes', () => {
  for (const invalidate of [
    (f: ReturnType<typeof world>) => f.setLive(false),
    (f: ReturnType<typeof world>) => f.rows.delete('door'),
    (f: ReturnType<typeof world>) => f.rows.set('door', { id: 'door', type: 'Portal' }),
  ]) {
    const f = world(),
      state = f.locks.snapshot(),
      before = f.engine.snapshot()
    const tx = f.engine.prepareDraft((d: ScriptTransactionDraft) => {
      f.locks.setLocked('door', 0, d)
    })
    invalidate(f)
    assert.throws(() => tx.commit(), /owned object (lifetime expired|allocation changed)/)
    assert.equal(f.locks.snapshot() === state, true)
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('Lock21 validates payload, target type and delay without coalescing; NULL and destroyed targets are consumed', () => {
  const f = world()
  for (const event of [
    { kind: 'original-object-lock', nativeType: 22, holderId: 'door' },
    { kind: 'original-object-lock', nativeType: 21, holderId: 'npc' },
    { kind: 'original-object-lock', nativeType: 21, holderId: 'door', origin: 'jam' },
  ])
    assert.throws(
      () => f.engine.prepareDraft((d: ScriptTransactionDraft) => d.enqueueHostEvent(event as any, 3600000)),
      { code: 'INVALID_TIMER' },
    )
  assert.throws(
    () =>
      f.engine.prepareDraft((d: ScriptTransactionDraft) =>
        d.enqueueHostEvent({ kind: 'original-object-lock', nativeType: 21, holderId: 'door' }, 1),
      ),
    { code: 'INVALID_TIMER' },
  )
  f.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      d.enqueueHostEvent({ kind: 'original-object-lock', nativeType: 21, holderId: null }, 3600000)
    })
    .commit()
  f.near(3599992)
  f.engine.prepareAdvance(1).commit()
  assert.deepEqual(f.dispatched, [])
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  const g = world()
  g.host.items = { isDestroyed: () => false }
  g.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      g.locks.setLocked('door', 0, d)
    })
    .commit()
  g.near(3599992)
  g.host.items.isDestroyed = () => true
  g.engine.prepareAdvance(1).commit()
  assert.deepEqual(g.dispatched, [])
  assert.equal(g.flags('door'), 0x100)
})

test('native frame extraction uses each recovered family layout and accepts signed DWORD artwork identities', () => {
  for (const [word, expected] of [
    [0x000fffff, 0],
    [0x100fffff, 0],
    [0x600fffff, 0],
    [0x30018400, 6],
    [0x20004000, 1],
    [0x50007f80, 127],
    [0x8000ff80, 255],
    [0xb0000802, 1],
    [0x9007f800, 127],
    [0xe001f000, 31],
  ] as const) {
    assert.equal(api.originalObjectArtFrame(word), expected)
    assert.equal(api.originalObjectArtFrame(word | 0), expected)
  }
  for (const bad of [NaN, 1.5, -0x80000001, 0x100000000]) assert.throws(() => api.originalObjectArtFrame(bad), /DWORD/)
})

test('planning observes same-draft flags, expires after later changes and never publishes an uncommitted candidate', () => {
  const f = world(),
    initial = f.locks.snapshot()
  let captured: any, draft: ScriptTransactionDraft | undefined
  const tx = f.engine.prepareDraft((d: ScriptTransactionDraft) => {
    draft = d
    f.locks.setLocked('door', 0, d)
    captured = f.locks.planningState(d)
    assert.equal(captured.objects.find((r: any) => r.id === 'door').flags, 0x100)
    assert.equal(f.locks.flags('door', d), 0x100)
    f.locks.assertPlanningState(captured, d)
    f.locks.setJammed('door', 1, d)
    assert.throws(() => f.locks.assertPlanningState(captured, d), /superseded/)
    captured = f.locks.planningState(d)
  })
  assert.equal(f.locks.snapshot() === initial, true)
  assert.throws(() => f.locks.planningState(draft), /active draft/)
  tx.commit()
  f.locks.assertPlanningState(captured, draft)
  tx.rollback()
  assert.throws(() => f.locks.assertPlanningState(captured, draft), /superseded/)
  assert.equal(f.locks.snapshot() === initial, true)
  const other = world()
  other.engine
    .prepareDraft((d: ScriptTransactionDraft) => {
      assert.throws(() => f.locks.planningState(d), /this engine/)
    })
    .commit()
  assert.throws(() => f.locks.assertPlanningState(other.locks.snapshot()), /superseded/)
})
