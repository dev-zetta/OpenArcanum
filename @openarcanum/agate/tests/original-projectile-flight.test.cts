// SPDX-License-Identifier: GPL-3.0-or-later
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
        contents:
          "export * from './server/authority/OriginalProjectileGoalRun'; export * from './server/combat/OriginalProjectileMove'; export * from './server/authority/OriginalSpellGeometry'; export * from './server/authority/OriginalActorGoalData'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'projectile-flight-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function goal() {
  const data = api.patchOriginalProjectileGoalOperands(
    api.initializeOriginalActorGoalData({ low: 1, high: 1 }, 36),
    { low: 2, high: 1 },
    { low: 3, high: 1 },
    { low: 10, high: 11 },
    0x40081000,
  )
  let state = api.createOriginalProjectileGoalRun('p', api.patchOriginalProjectileGoalWeaponValue(data, 0), 0, 0),
    ready = false,
    delay: number | null = null
  const calls: string[] = [],
    host: any = {
      guard: (body: () => unknown) => body(),
      validateActor: () => {},
      validate: () => {},
      recover: () => 1,
      atGoalLocation: () => 0,
      orientTowardTarget: () => 1,
      pathReady: () => Number(ready),
      preparePath: () => {
        calls.push('path')
        ready = true
        return 1
      },
      beginMove: (c: any) => {
        calls.push('begin')
        c.state.flags |= 0x10
        c.state.frameIntervalMs = 125
        return 1
      },
      updateMove: () => {
        calls.push('update')
        delay = 35
        return 1
      },
      defaultDelayMs: () => {
        assert.equal(delay, 35)
        return delay
      },
      cleanupRoot: () => {
        calls.push('cleanup')
        return 1
      },
      resetPathOnPop: () => {
        calls.push('reset')
      },
      goalRemoved: () => {
        calls.push('remove')
      },
      rawInterruptMode: () => {
        calls.push('mode')
        return 0
      },
      cancelAnimationEvents: () => {
        calls.push('cancel')
      },
      freeSlot: () => {
        calls.push('free')
      },
      afterInterrupt: () => {
        calls.push('post')
      },
      budgetInterrupt: () => {
        throw Error('unexpected budget')
      },
    }
  const step = (clock = state.dueNative, base = 'current') => {
    const r = api.stepOriginalProjectileGoalRun(state, clock, base, host)
    state = r.state
    return r
  }
  const event = (clock = state.dueNative, base = 'current') => {
    const rows: any[] = []
    for (let i = 0; i < 40; i++) {
      const r = step(clock, base)
      rows.push(r)
      if (r.status !== 'continued') return rows
    }
    throw Error('event did not finish')
  }
  return {
    host,
    calls,
    step,
    event,
    get state() {
      return state
    },
  }
}
const geometry = { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 1000n, y: 1000n }, zoom: 40 }
function motion() {
  const state: any = {
    location: { low: 10, high: 10 },
    offset: { x: 0, y: 0 },
    aid: 0x40081000,
    flags: 1,
    interval: 0,
    aux: 9,
    start: { low: 0, high: 0 },
    goal: { low: 10, high: 11 },
    speed: 0,
    defaultDelay: null,
    path: {
      flags: 1,
      directions: Array(200).fill(77),
      index: 0,
      count: 0,
      ownerDepth: -1,
      from: { low: 0, high: 0 },
      target: { low: 0, high: 0 },
      maximumSteps: 0,
      maximumLimit: 0,
      capacity: 200,
    },
  }
  const calls: any[] = [],
    locations: any = { a: { low: 10, high: 9 }, t: { low: 10, high: 11 } },
    host: any = {
      guard: (body: () => unknown) => body(),
      sourceId: () => 'p',
      targetId: () => 't',
      parentId: () => 'a',
      originalTargetId: () => 't',
      goalLocation: () => state.goal,
      setGoalLocation: (v: any) => {
        state.goal = v
      },
      startLocation: () => state.start,
      setStartLocation: (v: any) => {
        state.start = v
      },
      setGoalAux88: (v: number) => {
        state.aux = v
      },
      weaponValue: () => state.speed,
      location: (id: string) => (id === 'p' ? state.location : locations[id]),
      offset: () => state.offset,
      currentAid: () => state.aid,
      artInfo: () => ({ status: 0, fps: 8 }),
      reportArtFailure: (aid: number) => {
        calls.push(['art-failure', aid])
      },
      slotFlags: () => state.flags,
      setSlotFlags: (v: number) => {
        state.flags = v
      },
      setFrameIntervalMs: (v: number) => {
        state.interval = v
      },
      path: () => state.path,
      setPath: (v: any) => {
        state.path = v
      },
      makePath: (from: any, to: any, prior: number[]) => {
        const raw = api.originalSpellStraightPath(from, to, geometry),
          bytes = [...prior]
        bytes.splice(0, raw.length, ...raw)
        return { bytes, count: raw.length }
      },
      trajectoryDirection: () => 10,
      orientAid: (aid: number, d: number) => {
        calls.push(['orient', aid, d])
        return 0x1234
      },
      setDefaultDelayMs: (v: number) => {
        state.defaultDelay = v
        calls.push(['delay', v])
      },
      nextArtFrame: (aid: number) => aid,
      installAid: (_id: string, aid: number) => {
        calls.push(['aid', aid])
        state.aid = aid
      },
      locationXY: (at: any) => api.originalSpellLocationXY(at, geometry),
      locationAt: (at: any) => api.originalSpellLocationAt(at, geometry),
      locationInDirection: (at: any, d: number) => api.originalSpellLocationInDirection(at, d, geometry),
      distance: (a: any, b: any) => BigInt(Math.max(Math.abs(a.low - b.low), Math.abs(a.high - b.high))),
      crossing: (request: any) => {
        calls.push([
          'crossing',
          structuredClone(request),
          structuredClone(state.location),
          structuredClone(state.offset),
        ])
      },
      baseFlags: () => 0,
      move: (_id: string, at: any, offset: any) => {
        calls.push(['move', at, offset])
        state.location = at
        state.offset = offset
      },
    }
  return {
    state,
    host,
    calls,
    initialize() {
      assert.equal(api.prepareOriginalProjectilePath(host), 1)
      assert.equal(api.beginOriginalProjectileMove(host), 1)
    },
  }
}
test('goal36 follows original path preparation and begin rows before its first eight native units', () => {
  const f = goal(),
    rows = f.event(5)
  assert.deepEqual(
    rows.filter(r => typeof r.operation === 'number').map(r => r.operation),
    [0x42ca90, 0x424d90, 0x424bc0, 0x425740, 0x4269d0, 0x42f5c0],
  )
  assert.deepEqual(f.calls, ['path', 'begin'])
  assert.equal(f.state.flags, 0x11)
  assert.equal(f.state.frameIntervalMs, 125)
  assert.equal(f.state.dueNative, 13)
  assert.equal(f.state.data.knownWords[17], undefined)
  assert.equal(f.state.data.knownWords[36], 0x40081000)
})
test('goal36 uses the actual global35 delay rather than the ART125 interval and preserves accepted scheduling base', () => {
  const f = goal()
  f.event(5)
  const rows = f.event(40, 'previous-event')
  assert.equal(
    rows.some(r => r.operation === 0x42f6a0),
    true,
  )
  assert.equal(f.state.frameIntervalMs, 125)
  assert.equal(f.state.dueNative, 13 + 35 * 8)
  assert.equal(f.state.process, null)
  assert.equal(f.state.currentState, 0)
})
test('goal36 root pop runs one cleanup and never cleans the removed frame a second time', () => {
  const f = goal()
  f.host.atGoalLocation = () => 1
  const rows = f.event(5)
  assert.equal(rows.at(-1).status, 'ended')
  assert.deepEqual(f.calls, ['cleanup', 'reset', 'remove', 'mode', 'cancel', 'free', 'post'])
  assert.equal(f.state.rootPresent, false)
  assert.equal(f.step(5).status, 'inactive')
})
test('goal36 cannot resume a different clock or serialize a fabricated post-pop callback', () => {
  const f = goal()
  f.step(5)
  assert.throws(() => f.step(6), /accepted native event clock/)
  assert.throws(() => api.readOriginalProjectileGoalState({ ...f.state, rootPresent: false }), /root-pop tail/)
})
test('4269D0 writes ownerDepth before invalid target refusal and preserves partial failure bytes', () => {
  const f = motion()
  f.state.goal = { low: 0, high: 0 }
  assert.equal(api.prepareOriginalProjectilePath(f.host), 0)
  assert.equal(f.state.path.ownerDepth, 0)
  assert.equal(f.state.path.count, 0)
  f.state.goal = { low: 10, high: 11 }
  f.state.path.index = 8
  f.host.makePath = (_a: any, _b: any, prior: number[]) => ({ count: 0, bytes: [99, ...prior.slice(1)] })
  assert.equal(api.prepareOriginalProjectilePath(f.host), 0)
  assert.equal(f.state.path.index, 8)
  assert.equal(f.state.path.directions[0], 99)
})
test('42F5C0 uses source FPS and leaves unrelated path history intact', () => {
  const f = motion()
  f.initialize()
  assert.equal(f.state.interval, 125)
  assert.equal(f.state.path.index, 0)
  assert.equal(f.state.path.flags, 0)
  assert.equal(f.state.path.ownerDepth, 0)
  assert.equal(f.state.path.directions[199], 77)
  assert.deepEqual(f.state.start, { low: 10, high: 10 })
  assert.equal(f.state.aux, 0)
  assert.equal(f.state.flags, 0x11)
})
test('42F5C0 failed ART metadata reports its diagnostic and does not read unused FPS', () => {
  const f = motion()
  let reads = 0
  f.host.artInfo = () =>
    Object.defineProperty({ status: 1 }, 'fps', {
      get() {
        reads++
        throw Error('unused FPS')
      },
    })
  assert.equal(api.beginOriginalProjectileMove(f.host), 1)
  assert.equal(reads, 0)
  assert.equal(f.state.interval, 100)
  assert.deepEqual(f.calls, [['art-failure', 0x40081000]])
})
test('424BC0 computes but does not install an oriented AID', () => {
  const f = motion()
  assert.equal(api.orientOriginalProjectileTowardTarget(f.host), 1)
  assert.equal(f.state.aid, 0x40081000)
  assert.deepEqual(f.calls, [['orient', 0x40081000, 10]])
})
test('42F6A0 advances four native pairs and runs crossing before changing the physical tile', () => {
  const f = motion()
  f.initialize()
  assert.equal(api.updateOriginalProjectileMove(f.host), 1)
  assert.equal(f.state.defaultDelay, 35)
  assert.equal(f.calls.filter(r => r[0] === 'aid').length, 4)
  assert.equal(f.calls.filter(r => r[0] === 'move').length, 4)
  const crossing = f.calls.find(r => r[0] === 'crossing')
  assert.ok(crossing)
  assert.deepEqual(crossing[2], { low: 10, high: 10 })
  assert.equal(crossing[1].travelled, 0)
  assert.deepEqual(f.state.location, { low: 10, high: 11 })
  assert.deepEqual(f.state.offset, { x: -1, y: 0 })
  assert.equal(f.state.path.index, 8)
})
test('42F6A0 checks live slot interruption after crossing and skips physical placement', () => {
  const f = motion()
  f.initialize()
  f.host.crossing = () => {
    f.state.flags |= 2
  }
  assert.equal(api.updateOriginalProjectileMove(f.host), 0)
  assert.equal(f.calls.filter(r => r[0] === 'move').length, 2)
  assert.deepEqual(f.state.location, { low: 10, high: 10 })
  assert.deepEqual(f.state.offset, { x: 19, y: 10 })
})
test('42F6A0 signed negative speed and unavailable path skip frame and movement suppliers', () => {
  for (const negative of [true, false]) {
    const f = motion()
    f.state.speed = negative ? -1 : 4
    f.host.offset = () => {
      throw Error('unreached offset')
    }
    assert.equal(api.updateOriginalProjectileMove(f.host), 1)
    assert.equal(f.state.defaultDelay, 35)
    assert.deepEqual(f.calls, [['delay', 35]])
  }
})
test('42F6A0 rejects asynchronous mutations and path accessors before subsequent suppliers', () => {
  const f = motion()
  f.initialize()
  let reads = 0
  f.host.setDefaultDelayMs = () => Promise.reject(Error('native write failed'))
  f.host.offset = () => {
    reads++
    throw Error('after async')
  }
  assert.throws(() => api.updateOriginalProjectileMove(f.host), /synchronous native result/)
  assert.equal(reads, 0)
  f.host.setDefaultDelayMs = () => {}
  Object.defineProperty(f.state.path, 'index', {
    get() {
      reads++
      return 0
    },
  })
  assert.throws(() => api.updateOriginalProjectileMove(f.host), /own numeric field/)
  assert.equal(reads, 0)
})
export type {}

test('goal36 interruption preserves the native8002 marker and requires actual retained event arbitration', () => {
  const f = goal()
  f.step(5)
  assert.throws(() => api.interruptOriginalProjectileGoalRun(f.state, 5), /arbitration/)
  assert.throws(() => api.interruptOriginalProjectileGoalRun(f.state, 6, true), /arbitration/)
  const interrupted = api.interruptOriginalProjectileGoalRun(f.state, 5, true)
  assert.equal(interrupted.flags & 0x8002, 0x8002)
  assert.equal(interrupted.process.phase, 'cancel-events')
  assert.equal(interrupted.process.origin, 'event')
  assert.equal(interrupted.data.knownWords[10], f.state.data.knownWords[10])
  assert.equal(f.state.flags & 2, 0)
})
test('goal36 can finish an interrupted movement callback without resetting its retired frame state', () => {
  const f = goal()
  f.event(5)
  f.host.updateMove = (c: any) => {
    c.state.flags |= 0x8002
    return 0
  }
  const rows = f.event(13)
  assert.equal(rows.at(-1).status, 'ended')
  assert.equal(f.state.active, false)
  assert.equal(f.state.rootPresent, false)
  assert.equal(f.state.flags, 0)
  assert.equal(f.state.currentState, 1)
  assert.equal(f.state.process, null)
  assert.deepEqual(f.calls.slice(-5), ['mode', 'cancel', 'cleanup', 'free', 'post'])
})
