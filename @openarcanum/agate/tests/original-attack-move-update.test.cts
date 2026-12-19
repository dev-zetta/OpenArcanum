// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric ports. These fixtures grant no actual Source/pose/render owner.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/combat/OriginalAttackMoveUpdate'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-move-update.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(result.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture() {
  const events: any[] = [],
    o = {
      present: true,
      flags: 0x70,
      pathFlags: 0,
      index: 0,
      count: 8,
      aid: 0x2a1019a0,
      previousAid: 0x2a102020,
      spell: 0,
      pc: 0,
      at: { low: 20, high: 40 },
      offset: { x: 0, y: 0 },
      directions: [3, 3, 3, 4, 4, 4, 4, 4, 0],
      extra: null as any,
      from: null as any,
      network: 0,
      vertical: 0,
      pause: 37,
      dx: 10,
      roll: 1,
      traps: [] as any[],
      closed: 0,
    },
    h: any = {}
  const methods: any = {
    guard: (body: () => unknown) => body(),
    actorPresent: () => o.present,
    assertionFailed: () => {},
    abortMissingFloatingGoal: () => {
      throw Error('missing floating goal')
    },
    isPc: () => o.pc,
    slotFlags: () => o.flags,
    setSlotFlags: (v: number) => {
      o.flags = v
    },
    location: () => o.at,
    currentAid: () => o.aid,
    animation: (aid: number) => (aid >>> 6) & 31,
    pathByte: (i: number) => o.directions[i],
    pathIndex: () => o.index,
    pathCount: () => o.count,
    setPathIndex: (i: number) => {
      o.index = i
    },
    pathFlags: () => o.pathFlags,
    setPathFlags: (v: number) => {
      o.pathFlags = v
    },
    pathFrom: () => o.from,
    legacyNetworkFlags: () => o.network,
    distance: () => 100n,
    logDesyncDistance: () => {},
    logDesyncPath: () => {},
    pathLocationAt: () => ({ low: 30, high: 50 }),
    logDesyncInterrupt: () => {},
    concealed: () => 0,
    setAnimation: (a: number, v: number) => ((a & ~(31 << 6)) | (v << 6)) >>> 0,
    setFrame: (a: number) => a & ~(31 << 14),
    setDirection: (a: number, v: number) => ((a & ~(7 << 11)) | (v << 11)) >>> 0,
    setCurrentAid: (a: number) => {
      o.aid = a
    },
    teleport: (at: any) => {
      o.at = at
    },
    interrupt: () => {},
    selectMove: (a: number) => ((a & ~(31 << 6)) | (6 << 6)) >>> 0,
    actorSpellFlags: () => o.spell,
    floatingGoalHeight: () => 4,
    setVerticalOffset: (v: number) => {
      o.vertical = v
    },
    advanceArtFrame: () => {
      o.aid = (o.aid + 0x4000) >>> 0
      o.offset = { x: o.offset.x + 8, y: o.offset.y + 4 }
    },
    offsetX: () => o.offset.x,
    offsetY: () => o.offset.y,
    invisible: () => 0,
    clipFramesPerSecond: () => 20,
    artFrame: (a: number) => (a >>> 14) & 31,
    footstepSound: () => 77,
    playFootstep: () => {},
    reachedCenter: () => 0,
    extraTarget: () => o.extra,
    setExtraTarget: (p: any) => {
      o.extra = p
    },
    adjacent: () => ({ low: 21, high: 41 }),
    queryLocation: () => ({ rows: o.traps }),
    handles: (q: any) => q.rows,
    cleanupQuery: () => {
      o.closed++
    },
    invokeTrapUse: () => {},
    actorCritterFlags2: () => 0,
    slipperyTerrain: () => 0,
    effectiveDexterity: () => o.dx,
    random: () => o.roll,
    previousAid: () => o.previousAid,
    resetScreenOffset: () => {
      o.offset = { x: 0, y: 0 }
    },
    fall: () => {},
    stackDepth: () => 1,
    currentFatigue: () => 30,
    requestEffort: () => 1,
    normalizeLocation: (at: any, offset: any) => ({ changed: 0, location: at, offset }),
    setLocation: (at: any, off: any) => {
      o.at = at
      o.offset = off
    },
    replicateMove: () => {},
    cameraCoordinates: () => ({ x: 200n, y: 100n }),
    cameraHorizontalLimit: () => 160,
    cameraVerticalLimit: () => 80,
    panCamera: () => {},
    stopMotion: () => 1,
    clipLookupFailed: () => {},
    setPauseTime: (v: number) => {
      o.pause = v
    },
    pauseTime: () => o.pause,
    actorType: () => 16,
    frameInterval: () => 37,
    setFrameInterval: (v: number) => {
      o.pause = v
    },
  }
  for (const name of Object.keys(methods))
    h[name] = (...args: any[]) => {
      events.push([name, ...args])
      return methods[name](...args)
    }
  const calls = (name: string) => events.filter(e => e[0] === name)
  return { o, h, events, calls, run: () => api.originalAttackUpdateMove(h) }
}
function frameFixture() {
  const events: any[] = [],
    o = { flags: 0, aid: 0x2a1019a0, render: 0xffffffff, offset: { x: 10, y: -7 } },
    h: any = {},
    before = {},
    after = {},
    area = {}
  const m: any = {
    guard: (body: () => unknown) => body(),
    actorFlags: () => o.flags,
    captureRectangle: () => (events.filter(e => e[0] === 'captureRectangle').length === 1 ? before : after),
    currentAid: () => o.aid,
    nextArtFrame: (a: number) => (a + 0x4000) >>> 0,
    storeCurrentAid: (a: number) => {
      o.aid = a
    },
    frameMotion: () => ({ x: 5, y: -3 }),
    offsetX: () => o.offset.x,
    offsetY: () => o.offset.y,
    moveOffset: (p: any) => {
      o.offset = p
    },
    renderFlags: () => o.render,
    setRenderFlags: (v: number) => {
      o.render = v
    },
    unionRectangles: (a: any, b: any) => {
      assert.equal(a === before, true)
      assert.equal(b === after, true)
      return area
    },
    invalidateRectangle: (r: any) => {
      assert.equal(r === area, true)
    },
  }
  for (const name of Object.keys(m))
    h[name] = (...args: any[]) => {
      events.push([name, ...args])
      return m[name](...args)
    }
  return { o, h, events, run: () => api.originalAttackAdvanceArtFrame(h) }
}
test('native4305D0 missing self and Stand preserve the original early-call ordering', () => {
  const absent = fixture()
  absent.o.present = false
  assert.equal(absent.run(), 0)
  assert.deepEqual(
    absent.events.map(e => e[0]),
    ['guard', 'actorPresent', 'assertionFailed'],
  )
  assert.equal(absent.calls('assertionFailed')[0][1], 0x2fec)
  const stand = fixture()
  stand.o.aid &= ~(31 << 6)
  assert.equal(stand.run(), 0)
  assert.equal(stand.o.flags, 0x100070)
  assert.equal(stand.calls('pathByte').length, 0)
  assert.deepEqual(
    stand.events.filter(e => ['isPc', 'location', 'currentAid'].includes(e[0])).map(e => e[0]),
    ['isPc', 'location', 'currentAid'],
  )
})
test('native4305D0 first frame advances actual word but preserves stack word for footsteps', () => {
  const f = fixture()
  assert.equal(f.run(), 1)
  assert.equal(f.o.aid, 0x2a1059a0)
  assert.deepEqual(f.o.offset, { x: 8, y: 4 })
  assert.equal(f.o.flags, 0x100070)
  assert.equal(f.calls('setCurrentAid').length, 0)
  assert.equal(f.calls('artFrame')[0][1], 0x2a1019a0)
  assert.equal(f.calls('playFootstep').length, 0)
  assert.equal(f.calls('stopMotion').length, 0)
  const foot = fixture()
  foot.o.aid += 3 << 14
  assert.equal(foot.run(), 1)
  assert.equal(foot.calls('playFootstep').length, 1)
  assert.deepEqual(foot.calls('playFootstep')[0].slice(1), [77, 1])
  assert.equal((foot.o.aid >>> 14) & 31, 4)
})
test('native4305D0 Run reselection is local and hidden footsteps avoid ART queries', () => {
  const f = fixture()
  f.o.aid = ((f.o.aid & ~(31 << 6)) | (1 << 6)) >>> 0
  const original = f.o.aid
  f.h.invisible = () => 1
  assert.equal(f.run(), 1)
  assert.equal(f.calls('selectMove').length, 1)
  assert.equal(f.o.aid, (original + 0x4000) >>> 0)
  assert.equal(f.calls('clipFramesPerSecond').length, 0)
  assert.equal(f.calls('setCurrentAid').length, 0)
})
test('native4305D0 center mismatch clears phase without advancing cursor or resetting actual offset', () => {
  const f = fixture()
  f.o.pathFlags = 2
  f.o.extra = { low: 99, high: 88 }
  f.h.reachedCenter = () => 1
  assert.equal(f.run(), 1)
  assert.equal(f.o.pathFlags, 0)
  assert.equal(f.o.index, 0)
  assert.deepEqual(f.o.offset, { x: 8, y: 4 })
  assert.equal(f.o.closed, 0)
  assert.equal(f.calls('requestEffort').length, 0)
})
test('native4305D0 center same-direction preserves overshoot and charges fresh Run effort', () => {
  const f = fixture()
  f.o.pathFlags = 2
  f.h.reachedCenter = () => 1
  assert.equal(f.run(), 1)
  assert.equal(f.o.index, 1)
  assert.equal(f.o.pathFlags, 0)
  assert.deepEqual(f.o.offset, { x: 8, y: 4 })
  assert.equal(f.o.closed, 1)
  assert.equal(f.calls('resetScreenOffset').length, 0)
  assert.equal(f.calls('requestEffort')[0][1], 1)
  assert.equal(f.o.flags, 0x100060)
})
test('native4305D0 turn resets before direction setter and neighbor failure keeps original target', () => {
  const f = fixture()
  f.o.pathFlags = 2
  f.o.directions[1] = 2
  f.h.reachedCenter = () => 1
  assert.equal(f.run(), 1)
  assert.deepEqual(f.o.extra, { low: 21, high: 41 })
  assert.deepEqual(f.o.offset, { x: 0, y: 0 })
  assert.equal((f.o.aid >>> 11) & 7, 2)
  assert.equal((f.o.aid >>> 14) & 31, 0)
  assert.equal(
    f.events.findIndex(e => e[0] === 'resetScreenOffset') < f.events.findIndex(e => e[0] === 'setDirection'),
    true,
  )
  const no = fixture()
  no.o.pathFlags = 2
  no.o.directions[1] = 2
  no.o.extra = { ...no.o.at }
  no.h.reachedCenter = () => 1
  no.h.adjacent = () => null
  assert.equal(no.run(), 0)
  assert.equal(no.o.index, 9)
  assert.deepEqual(no.o.extra, { low: 20, high: 40 })
  assert.equal(no.calls('setExtraTarget').length, 0)
})
test('native4305D0 first Trap Use precedes cursor flags and real cleanup before finish', () => {
  const f = fixture()
  f.o.pathFlags = 2
  f.o.traps = [{ id: 'first' }, { id: 'second' }]
  f.h.reachedCenter = () => 1
  assert.equal(f.run(), 0)
  assert.equal(f.calls('invokeTrapUse').length, 1)
  assert.equal(f.calls('invokeTrapUse')[0][1] === f.o.traps[0], true)
  assert.equal(f.o.index, 8)
  assert.equal(f.o.pathFlags, 8)
  assert.equal(f.o.closed, 1)
  assert.equal((f.o.aid >>> 6) & 31, 0)
  assert.deepEqual(f.o.offset, { x: 0, y: 0 })
  const use = f.events.findIndex(e => e[0] === 'invokeTrapUse'),
    close = f.events.findIndex(e => e[0] === 'cleanupQuery')
  assert.equal(
    f.events.slice(use + 1, close).some(e => e[0] === 'setPathFlags' && e[1] === 8),
    true,
  )
  assert.equal(close < f.events.findIndex(e => e[0] === 'previousAid'), true)
})
test('native4305D0 slippery tile uses ordered DX LCG threshold and fall after cleanup', () => {
  const f = fixture()
  f.o.pathFlags = 2
  f.o.dx = 7
  f.o.roll = 20
  f.h.reachedCenter = () => 1
  f.h.slipperyTerrain = () => 1
  assert.equal(f.run(), 0)
  assert.equal(f.o.index, 8)
  assert.deepEqual(f.calls('random')[0].slice(1), [1, 20])
  assert.equal(f.calls('fall').length, 1)
  assert.equal(f.events.findIndex(e => e[0] === 'fall') > f.events.findIndex(e => e[0] === 'resetScreenOffset'), true)
  const sure = fixture()
  sure.o.pathFlags = 2
  sure.o.dx = 20
  sure.h.reachedCenter = () => 1
  sure.h.slipperyTerrain = () => 1
  assert.equal(sure.run(), 1)
  assert.equal(sure.calls('random').length, 0)
})
test('native4305D0 Floating owns vertical offset and excludes reached ground Trap and slip calls', () => {
  const f = fixture()
  f.o.spell = 2
  f.o.pathFlags = 2
  f.h.reachedCenter = () => 1
  assert.equal(f.run(), 1)
  assert.deepEqual(
    f.calls('setVerticalOffset').map(e => e[1]),
    [7, 0],
  )
  assert.equal(f.calls('queryLocation').length, 0)
  assert.equal(f.calls('slipperyTerrain').length, 0)
  assert.deepEqual(f.o.offset, { x: 8, y: 4 })
  const absent = fixture()
  absent.o.spell = 2
  absent.h.floatingGoalHeight = () => null
  assert.throws(absent.run, /missing floating goal/)
  assert.equal(absent.calls('assertionFailed')[0][1], 0x3042)
  assert.equal(absent.calls('advanceArtFrame').length, 0)
})
test('native4305D0 center effort failure interrupts before vertical reset or timing', () => {
  const f = fixture()
  f.o.pathFlags = 2
  f.o.flags |= 0x80
  f.h.reachedCenter = () => 1
  f.h.requestEffort = () => 0
  assert.equal(f.run(), 0)
  assert.equal(f.calls('interrupt')[0][1], 6)
  assert.equal(f.calls('setVerticalOffset').length, 0)
  assert.equal(f.calls('frameInterval').length, 0)
})
test('native4305D0 crossing writes normalized placement then phase and stop before tail', () => {
  const f = fixture()
  f.h.normalizeLocation = () => ({ changed: 1, location: { low: 21, high: 41 }, offset: { x: -12, y: -6 } })
  assert.equal(f.run(), 1)
  assert.deepEqual(f.o.at, { low: 21, high: 41 })
  assert.deepEqual(f.o.offset, { x: -12, y: -6 })
  assert.equal(f.o.pathFlags, 2)
  assert.equal(f.calls('stopMotion').length, 1)
  const stop = fixture()
  stop.h.normalizeLocation = f.h.normalizeLocation
  stop.h.stopMotion = () => 0
  assert.equal(stop.run(), 0)
  assert.equal(stop.calls('setVerticalOffset').length, 0)
})
test('native4305D0 original network desync logs repair before teleport and interrupt2', () => {
  const f = fixture()
  f.o.network = 3
  f.o.index = 1
  f.o.from = { low: 10, high: 30 }
  f.h.concealed = () => 1
  assert.equal(f.run(), 0)
  assert.deepEqual(f.o.at, { low: 30, high: 50 })
  assert.equal((f.o.aid >>> 6) & 31, 5)
  assert.equal((f.o.aid >>> 14) & 31, 0)
  assert.deepEqual(
    f.events
      .filter(e =>
        [
          'logDesyncDistance',
          'logDesyncPath',
          'pathLocationAt',
          'logDesyncInterrupt',
          'setCurrentAid',
          'teleport',
          'interrupt',
        ].includes(e[0]),
      )
      .map(e => e[0]),
    [
      'logDesyncDistance',
      'logDesyncPath',
      'pathLocationAt',
      'logDesyncInterrupt',
      'setCurrentAid',
      'teleport',
      'interrupt',
    ],
  )
  assert.equal(f.calls('interrupt')[0][1], 2)
  assert.equal(f.calls('advanceArtFrame').length, 0)
})
test('native4305D0 replication and PC camera preserve both possible pan calls', () => {
  const f = fixture()
  f.o.network = 3
  f.o.flags |= 0x80000
  f.o.pc = 1
  f.h.normalizeLocation = () => ({ changed: 1, location: { low: 21, high: 41 }, offset: { x: -12, y: -6 } })
  assert.equal(f.run(), 1)
  assert.equal(f.calls('replicateMove').length, 1)
  assert.equal(f.calls('panCamera').length, 2)
  assert.equal(f.calls('isPc').length, 2)
})
test('native4305D0 timing overwrites raw CFC then doubles captured Slow spell', () => {
  const f = fixture()
  f.o.flags |= 0x80
  f.o.spell = 0x80000
  f.h.advanceArtFrame = () => {
    f.o.spell = 0
  }
  assert.equal(f.run(), 1)
  assert.deepEqual(
    f.events.filter(e => ['setPauseTime', 'setFrameInterval'].includes(e[0])),
    [
      ['setPauseTime', 50],
      ['setFrameInterval', 37],
      ['setPauseTime', 74],
    ],
  )
  assert.equal(f.o.pause, 74)
  assert.equal(f.o.flags & 0x80, 0)
  const failed = fixture()
  failed.o.flags |= 0x80
  failed.h.clipFramesPerSecond = () => null
  assert.equal(failed.run(), 1)
  assert.equal(failed.calls('clipLookupFailed').length, 1)
  assert.equal(failed.o.pause, 37)
  const zero = fixture()
  zero.o.flags |= 0x80
  zero.h.clipFramesPerSecond = () => 0
  assert.throws(zero.run, /division by zero/)
})
test('native43F7F0 destroyed and unchanged words skip the direct render-clear and offset operations', () => {
  const f = frameFixture()
  f.o.flags = 1
  f.run()
  assert.deepEqual(
    f.events.map(e => e[0]),
    ['guard', 'actorFlags'],
  )
  const still = frameFixture()
  still.h.nextArtFrame = (a: number) => a
  still.run()
  assert.deepEqual(
    still.events.map(e => e[0]),
    ['guard', 'actorFlags', 'captureRectangle', 'currentAid'],
  )
  assert.equal(still.o.render, 0xffffffff)
})
test('native43F7F0 direct word store precedes signed motion render-bit clear and redraw', () => {
  const f = frameFixture()
  f.run()
  assert.equal(f.o.aid, 0x2a1059a0)
  assert.deepEqual(f.o.offset, { x: 15, y: -10 })
  assert.equal(f.o.render, 0xf7ffffff)
  assert.deepEqual(
    f.events.map(e => e[0]),
    [
      'guard',
      'actorFlags',
      'captureRectangle',
      'currentAid',
      'nextArtFrame',
      'storeCurrentAid',
      'frameMotion',
      'offsetX',
      'offsetY',
      'moveOffset',
      'renderFlags',
      'setRenderFlags',
      'captureRectangle',
      'unionRectangles',
      'invalidateRectangle',
    ],
  )
  const wrap = frameFixture()
  wrap.o.offset.x = 0x7fffffff
  wrap.run()
  assert.equal(wrap.o.offset.x, -2147483644)
})
test('native43F7F0 absent motion still clears render bit while zero motion skips offset suppliers', () => {
  for (const motion of [null, { x: 0, y: 0 }]) {
    const f = frameFixture()
    f.h.frameMotion = () => motion
    f.run()
    assert.equal(
      f.events.some(e => e[0] === 'offsetX'),
      false,
    )
    assert.equal(f.o.render, 0xf7ffffff)
    assert.equal(
      f.events.some(e => e[0] === 'invalidateRectangle'),
      true,
    )
  }
})
test('native43F7F0 rectangle-owned transient cache effects survive the fresh render-bit clear', () => {
  const f = frameFixture()
  f.o.render = 0x08000000
  let captures = 0
  f.h.captureRectangle = () => {
    f.o.render |= ++captures === 1 ? 0x04000000 : 0x10000000
    return {}
  }
  f.h.unionRectangles = () => ({})
  f.h.invalidateRectangle = () => {}
  f.run()
  assert.equal(captures, 2)
  assert.equal(f.o.render, 0x14000000)
})
test('native502BC0 family2 increments and wraps only against actual5030B0 frame count', () => {
  assert.equal(api.originalAttackNextCritterFrame(0x2a1019a0, 12), 0x2a1059a0)
  assert.equal(api.originalAttackNextCritterFrame(0x2a12d9a0, 12), 0x2a1019a0)
  assert.equal(api.originalAttackNextCritterFrame(0x2a1019a0, 1), 0x2a1019a0)
  assert.equal(api.originalAttackNextCritterFrame(0x2a17d9a0, 32), 0x2a1019a0)
  for (const [aid, count] of [
    [0x3a1019a0, 12],
    [0x2a1019a0, 0],
    [0x2a1019a0, 33],
  ])
    assert.throws(() => api.originalAttackNextCritterFrame(aid, count), /family2/)
})
test('native4305D0 Trap and cleanup faults retain both failures and poison real Engine RNG', () => {
  const engine = new api.Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-update',
        resolve() {
          return undefined
        },
      },
      host: {
        getObject(id: string) {
          return { id, type: 'Npc' }
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        prepareDialogues() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
    }),
    before = JSON.stringify(engine.snapshot()),
    state = { effects: 0 }
  assert.throws(
    () =>
      engine.prepareDraft((draft: any) => {
        draft.random(1, 100)
        const f = fixture()
        f.o.pathFlags = 2
        f.o.traps = [{}]
        f.h.reachedCenter = () => 1
        f.h.guard = (body: () => unknown) => draft.guard(body)
        f.h.advanceArtFrame = () =>
          draft.enlist({
            apply() {
              state.effects++
            },
            rollback() {
              state.effects--
            },
          })
        f.h.invokeTrapUse = () => {
          throw Error('reached Trap owner missing')
        }
        try {
          f.run()
        } catch {}
        assert.equal(f.o.closed, 1)
      }),
    /reached Trap owner missing/,
  )
  assert.equal(JSON.stringify(engine.snapshot()), before)
  assert.equal(state.effects, 0)
  const both = fixture()
  both.o.pathFlags = 2
  both.o.traps = [{}]
  both.h.reachedCenter = () => 1
  both.h.invokeTrapUse = () => {
    throw Error('trap')
  }
  both.h.cleanupQuery = () => {
    throw Error('cleanup')
  }
  assert.throws(
    both.run,
    (e: any) => e instanceof AggregateError && e.errors[0].message === 'trap' && e.errors[1].message === 'cleanup',
  )
})
test('native4305D0 and43F7F0 reject accessor services and asynchronous result records', async () => {
  const f = fixture()
  let getters = 0
  Object.defineProperty(f.h, 'advanceArtFrame', {
    get() {
      getters++
      return () => {}
    },
  })
  assert.throws(f.run, /own DATA/)
  assert.equal(getters, 0)
  for (const name of ['clipFramesPerSecond', 'normalizeLocation', 'advanceArtFrame']) {
    const f = fixture()
    f.h[name] = () => Promise.reject(Error(name))
    assert.throws(f.run, /synchronous/)
  }
  for (const name of ['captureRectangle', 'frameMotion', 'unionRectangles']) {
    const f = frameFixture()
    f.h[name] = () => Promise.reject(Error(name))
    assert.throws(f.run, /synchronous/)
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

function costFixture() {
  const events: any[] = [],
    o = {
      present: true,
      depth: 1,
      flags: 0x40,
      ft: 30,
      aid: 0x2a1019a0,
      uses: 1,
      counter: 0,
      da: 0,
      db: 0,
      damage: 7,
      damageResult: 1,
      effortResult: 1,
      vertical: 9,
    },
    h: any = {}
  const methods: any = {
    guard: (body: () => unknown) => body(),
    actorPresent: () => o.present,
    assertionFailed: () => {},
    stackDepth: () => o.depth,
    slotFlags: () => o.flags,
    setSlotFlags: (v: number) => {
      o.flags = v
    },
    currentFatigue: () => o.ft,
    currentAid: () => o.aid,
    setWalkAnimation: (a: number, v: number) => ((a & ~(31 << 6)) | (v << 6)) >>> 0,
    setCurrentAid: (a: number) => {
      o.aid = a
    },
    usesRunningFatigue: () => o.uses,
    counter: () => o.counter,
    setCounter: (v: number) => {
      o.counter = v
    },
    critterFlags: () => o.da,
    critterFlags2: () => o.db,
    fatigueDamage: () => o.damage,
    setFatigueDamage: (v: number) => {
      o.damage = v
      return o.damageResult
    },
    spendEffort: () => o.effortResult,
    setVerticalOffset: (v: number) => {
      o.vertical = v
    },
    interrupt: () => {},
  }
  for (const name of Object.keys(methods))
    h[name] = (...args: any[]) => {
      events.push([name, ...args])
      return methods[name](...args)
    }
  return {
    o,
    h,
    events,
    calls: (name: string) => events.filter(e => e[0] === name),
    run: () => api.originalAttackContinueMovement(h),
  }
}
test('native430FC0 missing self and inactive stack avoid all later fatigue and flag reads', () => {
  const absent = costFixture()
  absent.o.present = false
  assert.equal(absent.run(), 0)
  assert.deepEqual(
    absent.events.map(e => e[0]),
    ['guard', 'actorPresent', 'assertionFailed'],
  )
  assert.equal(absent.calls('assertionFailed')[0][1], 0x31d1)
  const idle = costFixture()
  idle.o.depth = 0
  assert.equal(idle.run(), 1)
  assert.deepEqual(idle.calls('spendEffort'), [['spendEffort', 2]])
  assert.equal(idle.calls('slotFlags').length, 0)
  assert.equal(idle.calls('currentFatigue').length, 0)
  const walk = costFixture()
  walk.o.flags = 0
  assert.equal(walk.run(), 1)
  assert.deepEqual(walk.calls('spendEffort'), [['spendEffort', 2]])
  assert.equal(walk.calls('currentFatigue').length, 0)
})
test('native430FC0 exhaustion installs Walk before clearing fresh Run flags and charging two', () => {
  const f = costFixture()
  f.o.ft = 0
  const setter = f.h.setCurrentAid
  f.h.setCurrentAid = (aid: number) => {
    setter(aid)
    f.o.flags |= 0x80
  }
  assert.equal(f.run(), 1)
  assert.equal((f.o.aid >>> 6) & 31, 1)
  assert.equal(f.o.flags, 0x80)
  assert.deepEqual(f.calls('spendEffort'), [['spendEffort', 2]])
  assert.equal(f.calls('usesRunningFatigue').length, 0)
  assert.deepEqual(
    f.events
      .filter(e => ['setWalkAnimation', 'setCurrentAid', 'setSlotFlags', 'spendEffort'].includes(e[0]))
      .map(e => e[0]),
    ['setWalkAnimation', 'setCurrentAid', 'setSlotFlags', 'spendEffort'],
  )
})
test('native430FC0 actual running-fatigue gate excludes counter and DA DB suppliers', () => {
  const f = costFixture()
  f.o.uses = 0
  assert.equal(f.run(), 1)
  assert.deepEqual(f.calls('spendEffort'), [['spendEffort', 1]])
  for (const key of ['counter', 'setCounter', 'critterFlags', 'critterFlags2', 'fatigueDamage', 'setFatigueDamage'])
    assert.equal(f.calls(key).length, 0, key)
})
test('native430FC0 DA DB thresholds are five twenty one and five with ordered fatigue debit', () => {
  for (const [da, db, threshold] of [
    [0, 0, 5],
    [0x80000000, 0, 20],
    [0, 8, 1],
    [0x80000000, 8, 5],
  ]) {
    const f = costFixture()
    f.o.da = da
    f.o.db = db
    f.o.counter = threshold - 1
    assert.equal(f.run(), 1)
    assert.equal(f.o.counter, 0)
    assert.equal(f.o.damage, 8)
    assert.deepEqual(
      f.calls('setCounter').map(e => e[1]),
      [threshold, 0],
    )
    assert.deepEqual(f.calls('spendEffort'), [['spendEffort', 1]])
    assert.deepEqual(
      f.events
        .filter(e =>
          [
            'counter',
            'setCounter',
            'critterFlags',
            'critterFlags2',
            'fatigueDamage',
            'setFatigueDamage',
            'spendEffort',
          ].includes(e[0]),
        )
        .map(e => e[0]),
      [
        'counter',
        'setCounter',
        'critterFlags',
        'critterFlags2',
        'counter',
        'setCounter',
        'fatigueDamage',
        'setFatigueDamage',
        'spendEffort',
      ],
    )
  }
})
test('native430FC0 counter uses signed INC and fresh post-flag value while damage INC wraps', () => {
  const overflow = costFixture()
  overflow.o.counter = 0x7fffffff
  assert.equal(overflow.run(), 1)
  assert.equal(overflow.o.counter, -2147483648)
  assert.equal(overflow.calls('fatigueDamage').length, 0)
  const fresh = costFixture()
  fresh.h.critterFlags = () => {
    fresh.o.counter = 5
    return 0
  }
  fresh.o.damage = 0x7fffffff
  assert.equal(fresh.run(), 1)
  assert.equal(fresh.o.counter, 0)
  assert.equal(fresh.o.damage, -2147483648)
})
test('native430FC0 fatigue refusal returns before effort and effort refusal resets vertical before interrupt6', () => {
  const tired = costFixture()
  tired.o.counter = 4
  tired.o.damageResult = 0
  assert.equal(tired.run(), 0)
  assert.equal(tired.o.counter, 0)
  assert.equal(tired.o.damage, 8)
  assert.equal(tired.calls('spendEffort').length, 0)
  assert.equal(tired.calls('setVerticalOffset').length, 0)
  assert.equal(tired.calls('interrupt').length, 0)
  const blocked = costFixture()
  blocked.o.effortResult = 0
  assert.equal(blocked.run(), 0)
  assert.equal(blocked.o.vertical, 0)
  assert.deepEqual(blocked.events.slice(-3), [
    ['spendEffort', 1],
    ['setVerticalOffset', 0],
    ['interrupt', 6],
  ])
})
test('native430FC0 late cost fault poisons real Engine transaction and restores pending RNG', () => {
  const engine = new api.Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-cost',
        resolve() {
          return undefined
        },
      },
      host: {
        getObject(id: string) {
          return { id, type: 'Npc' }
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        prepareDialogues() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
    }),
    before = JSON.stringify(engine.snapshot()),
    state = { debits: 0 }
  assert.throws(
    () =>
      engine.prepareDraft((draft: any) => {
        draft.random(1, 100)
        const f = costFixture()
        f.h.guard = (body: () => unknown) => draft.guard(body)
        f.h.spendEffort = () => {
          draft.enlist({
            apply() {
              state.debits++
            },
            rollback() {
              state.debits--
            },
          })
          throw Error('genuine cost owner retired')
        }
        try {
          f.run()
        } catch {}
      }),
    /genuine cost owner retired/,
  )
  assert.equal(JSON.stringify(engine.snapshot()), before)
  assert.equal(state.debits, 0)
})
test('native430FC0 rejects getter services and asynchronous fatigue or effort results', async () => {
  const f = costFixture()
  let getters = 0
  Object.defineProperty(f.h, 'spendEffort', {
    get() {
      getters++
      return () => 1
    },
  })
  assert.throws(f.run, /own DATA/)
  assert.equal(getters, 0)
  for (const name of ['counter', 'usesRunningFatigue', 'spendEffort']) {
    const f = costFixture()
    f.h[name] = () => Promise.reject(Error(name))
    assert.throws(f.run, /synchronous/)
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('native42EF60 shares all eight signed center octants and rejects unsigned switch overflow', () => {
  const expected = [
    (x: number, y: number) => y <= 0,
    (x: number, y: number) => y <= 0 && x >= 0,
    (x: number, y: number) => x >= 0,
    (x: number, y: number) => y >= 0 && x >= 0,
    (x: number, y: number) => y >= 0,
    (x: number, y: number) => y >= 0 && x <= 0,
    (x: number, y: number) => x <= 0,
    (x: number, y: number) => y <= 0 && x <= 0,
  ]
  for (let d = 0; d < 8; d++)
    for (const x of [-0x80000000, -1, 0, 1, 0x7fffffff])
      for (const y of [-0x80000000, -1, 0, 1, 0x7fffffff])
        assert.equal(api.originalAttackReachedCenter(d, { x, y }), expected[d]!(x, y) ? 1 : 0)
  let reads = 0
  const invalid = Object.defineProperty({}, 'x', {
    get() {
      reads++
      throw Error('invalid-direction offset must stay unread')
    },
  })
  for (const d of [-128, -1, 8, 0x7fffffff, 0xffffffff]) assert.equal(api.originalAttackReachedCenter(d, invalid), 0)
  assert.equal(reads, 0)
  assert.throws(() => api.originalAttackReachedCenter(3, { x: 0x80000000, y: 0 }), /signed32/)
})

function cleanupMovementFixture() {
  const events: any[] = [],
    o = { present: true, slot: 0, mode: 0, aid: 0x2a1199a0, owner: 1, depth: 2, flags: 0x80000002 },
    h: any = {}
  const methods: any = {
    guard: (body: () => unknown) => body(),
    actorPresent: () => o.present,
    assertionFailed: () => {},
    reportAnimationStatistics: () => {},
    slotFlags: () => o.slot,
    processingMode: () => o.mode,
    currentAid: () => o.aid,
    pathOwnerDepth: () => o.owner,
    stackDepth: () => o.depth,
    pathFlags: () => o.flags,
    setPathFlags: (v: number) => {
      o.flags = v
    },
  }
  for (const name of Object.keys(methods))
    h[name] = (...args: any[]) => {
      events.push([name, ...args])
      return methods[name](...args)
    }
  return { o, h, events, run: () => api.originalAttackCleanupMovement(h) }
}
test('native430F20 marks only current or parent path owners and discards the standing calculation', () => {
  for (const [owner, depth, marked] of [
    [2, 2, true],
    [1, 2, true],
    [0, 2, false],
    [-1, 0, true],
    [-1, 2, false],
    [0x7fffffff, -0x80000000, true],
  ]) {
    const f = cleanupMovementFixture()
    f.o.owner = owner as number
    f.o.depth = depth as number
    assert.equal(f.run(), 1)
    assert.equal(f.o.flags, marked ? 0x80000003 : 0x80000002)
    assert.equal(f.o.aid, 0x2a1199a0)
    assert.deepEqual(
      f.events.map(r => r[0]),
      [
        'guard',
        'actorPresent',
        'slotFlags',
        'processingMode',
        'currentAid',
        'pathOwnerDepth',
        'stackDepth',
        ...(marked ? ['pathFlags', 'setPathFlags'] : []),
      ],
    )
  }
})
test('native430F20 preserves returning NULL diagnostics and slot8000 processing-mode early ordering', () => {
  const n = cleanupMovementFixture()
  n.o.present = false
  assert.equal(n.run(), 0)
  assert.deepEqual(
    n.events.map(r => r[0]),
    ['guard', 'actorPresent', 'assertionFailed', 'reportAnimationStatistics', 'slotFlags', 'processingMode'],
  )
  assert.deepEqual(n.events[2].slice(1), [0x31b1, 'obj != OBJ_HANDLE_NULL'])
  const s = cleanupMovementFixture()
  s.o.slot = 0x8000
  assert.equal(s.run(), 0)
  assert.deepEqual(
    s.events.map(r => r[0]),
    ['guard', 'actorPresent', 'slotFlags'],
  )
  const m = cleanupMovementFixture()
  m.o.mode = 1
  assert.equal(m.run(), 0)
  assert.deepEqual(
    m.events.map(r => r[0]),
    ['guard', 'actorPresent', 'slotFlags', 'processingMode'],
  )
})
test('native430F20 rejects asynchronous facts and poisons the actual draft on a late flag failure', () => {
  const async = cleanupMovementFixture()
  async.h.currentAid = () => Promise.resolve(0x2a1199a0)
  assert.throws(() => async.run(), /synchronous/)
  const resolver = {
      contentIdentity: 'owned-move-cleanup',
      resolve() {
        throw Error('no script expected')
      },
    },
    world = {
      getObject(id: string) {
        return { id, mapId: 1, location: [0, 0] }
      },
    },
    engine = new api.Engine({ resolver, world, seed: 42 }),
    before = engine.snapshot()
  assert.throws(
    () =>
      engine.prepareHostDraft((draft: any) => {
        const f = cleanupMovementFixture()
        f.h.guard = (body: () => unknown) => draft.guard(body)
        f.h.setPathFlags = () => {
          throw Error('late ownership failure')
        }
        draft.setSharedFlag('owned', 7, 1)
        try {
          f.run()
        } catch {}
      }),
    /late ownership failure/,
  )
  assert.deepEqual(engine.snapshot(), before)
  engine.dispose()
})

test('native502BC0 advances signed UniqueNpc and Monster words using the same five frame bits', () => {
  assert.equal(api.originalAttackNextCritterFrame(0xd0300501 | 0, 9), 0xd0304501)
  assert.equal(api.originalAttackNextCritterFrame(0xd0320501 | 0, 9), 0xd0300501)
  assert.equal(api.originalAttackNextCritterFrame(0xc0300501 | 0, 9), 0xc0304501)
  assert.equal(api.originalAttackNextCritterFrame(0xc0320501 | 0, 9), 0xc0300501)
  assert.equal(api.originalAttackNextCritterFrame(0xd037c501 | 0, 32), 0xd0300501)
  assert.equal(api.originalAttackNextCritterFrame(0xd0300501 | 0, 1), 0xd0300501)
  assert.throws(() => api.originalAttackNextCritterFrame(0xd0300501 | 0, 33), /1\.\.32/)
  assert.throws(() => api.originalAttackNextCritterFrame(0x90300501 | 0, 9), /family2/)
})
