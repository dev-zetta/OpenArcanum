// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric hosts. They confer no Source writer or playable-door authority.
import type { OriginalPortalAnimationHost } from '../dist-types/server/authority/OriginalPortalAnimation'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/authority/OriginalPortalAnimation';export * from './@openarcanum/agate/src/server/authority/OriginalAttackGoalRun';",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'original-portal-animation-tests.ts',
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
function fixture(rotation = 0, door = true, initialFrame = 0) {
  const initial = ((0x32100000 & ~0x7fc00) | (door ? 0x400 : 0) | (rotation << 11) | (initialFrame << 14)) >>> 0,
    state = { aid: initial, flags: 0, slot: 0xd, interval: 0, present: true, portalFlags: 0x100, mode: 0, combat: 0 },
    trace: any[] = [],
    creatures: object[] = []
  const host: OriginalPortalAnimationHost = {
    guard: body => body(),
    objectType: () => 1,
    currentAid: () => state.aid,
    artInfo: word => {
      trace.push(['info', word])
      return { status: 0, frameCount: 7, fps: 10 }
    },
    setObjectFlags: mask => {
      trace.push(['set', mask])
      state.flags |= mask
    },
    clearObjectFlags: mask => {
      trace.push(['clear', mask])
      state.flags &= ~mask
    },
    installAid: word => {
      trace.push(['aid', (word >>> 14) & 31])
      state.aid = word
    },
    portalPresent: () => state.present,
    assertionFailed: (line, expression) => {
      trace.push(['assert', line, expression])
    },
    warning: (kind, word) => {
      trace.push(['warning', kind, word])
    },
    slotFlags: () => state.slot,
    setSlotFlags: flags => {
      trace.push(['slot', flags])
      state.slot = flags
    },
    setFrameIntervalMs: ms => {
      trace.push(['interval', ms])
      state.interval = ms
    },
    playSound: action => {
      trace.push(['sound', action])
    },
    processingMode: () => state.mode,
    portalFlags: () => state.portalFlags,
    combatMode: () => state.combat,
    withCreatures: body => {
      trace.push(['query'])
      try {
        return body(creatures)
      } finally {
        trace.push(['close-query'])
      }
    },
    isDead: creature => Number(Reflect.get(creature, 'dead')),
  }
  return { host, state, trace, initial, creatures }
}
const frames = (f: ReturnType<typeof fixture>) => f.trace.filter(r => r[0] === 'aid').map(r => r[1])
function complete(f: ReturnType<typeof fixture>, opening: boolean) {
  for (let i = 0; i < 10; i++)
    if (!(opening ? api.stepOriginalPortalOpening : api.stepOriginalPortalClosing)(f.host)) return
  assert.fail('finite Portal animation')
}

test('Portal frames preserve all eight requested rotations and distinct original door opening and closing phases', () => {
  for (let direction = 0; direction < 8; direction++) {
    const f = fixture(direction),
      long = direction < 2 || direction >= 6
    complete(f, true)
    assert.deepEqual(frames(f), long ? [4, 5, 6] : [1, 2, 3])
    assert.equal(f.state.flags, 0x430)
    assert.equal(f.state.aid & ~0x7c000, f.initial & ~0x7c000)
    assert.equal(f.trace.filter(r => r[0] === 'set').length, 1)
    f.trace.length = 0
    complete(f, false)
    assert.deepEqual(frames(f), long ? [5, 4, 0] : [2, 1, 0])
    assert.equal(f.state.flags, 0)
    assert.equal(f.trace.filter(r => r[0] === 'clear').length, 1)
    assert.equal(api.originalPortalIsOpen(f.host), 0)
  }
})
test('windows use their original one-step frame and420 flag mask while single-frame ART stays static', () => {
  for (let frame = 0; frame < 32; frame++) {
    const f = fixture(7, false, frame)
    assert.equal(api.stepOriginalPortalOpening(f.host), frame === 1 ? 0 : 1)
    assert.equal((f.state.aid >>> 14) & 31, 1)
    assert.equal(f.state.aid & ~0x7c000, f.initial & ~0x7c000)
    assert.equal(api.stepOriginalPortalClosing(f.host), 1)
    assert.equal((f.state.aid >>> 14) & 31, 0)
    assert.equal(
      f.trace.some(r => (r[0] === 'set' && r[1] !== 0x420) || (r[0] === 'clear' && r[1] !== 0x420)),
      false,
    )
  }
  const one = fixture()
  one.host.artInfo = () => ({ status: 0, frameCount: 1, fps: 0 })
  assert.equal(api.stepOriginalPortalOpening(one.host), 0)
  assert.equal(api.stepOriginalPortalClosing(one.host), 0)
  assert.deepEqual(one.trace, [])
})
test('unexpected source frames restart the proper phase without premature close flag clearing', () => {
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < 32; frame++) {
      const f = fixture(rotation, true, frame)
      complete(f, false)
      assert.equal((f.state.aid >>> 14) & 31, 0)
      if (frame === 0) assert.equal(frames(f).length, 0)
      else assert.equal(f.trace.filter(r => r[0] === 'clear').length, 1)
    }
  const f = fixture(2, true, 6)
  assert.equal(api.stepOriginalPortalClosing(f.host), 1)
  assert.deepEqual(frames(f), [3])
  assert.equal(
    f.trace.some(r => r[0] === 'clear'),
    false,
  )
  assert.equal(api.originalPortalIsOpen(f.host), 1)
})
test('Portal type and ART failures keep later frame flags and writers lazy', () => {
  const type = fixture()
  type.host.objectType = () => 3
  type.host.currentAid = () => {
    throw Error('unreached ART')
  }
  assert.equal(api.stepOriginalPortalOpening(type.host), 0)
  const missing = fixture()
  missing.host.artInfo = () => ({ status: 1 })
  assert.equal(api.stepOriginalPortalOpening(missing.host), 0)
  assert.equal(missing.state.aid, missing.initial)
  assert.deepEqual(missing.trace, [])
  const accessor = fixture()
  accessor.host.artInfo = () =>
    Object.defineProperty({ status: 0 }, 'frameCount', {
      get() {
        assert.fail('DATA accessor must not run')
      },
    })
  assert.throws(() => api.stepOriginalPortalOpening(accessor.host), /own DATA/)
})
test('begin Portal opening keeps pre-step ART lookup and exact flags interval sound ordering', () => {
  const f = fixture()
  assert.equal(api.beginOriginalPortalOpening(f.host), 1)
  assert.deepEqual(f.trace, [
    ['info', f.initial],
    ['set', 0x430],
    ['aid', 4],
    ['info', f.initial],
    ['interval', 100],
    ['slot', 1],
    ['sound', 0],
    ['slot', 17],
  ])
  assert.equal(f.state.interval, 100)
  assert.equal(f.state.slot, 17)
  f.trace.length = 0
  assert.equal(api.updateOriginalPortalOpening(f.host), 1)
  assert.deepEqual(frames(f), [5])
  assert.equal(
    f.trace.some(r => r[0] === 'sound'),
    false,
  )
})
test('begin Portal closing preserves fallback metadata warning and unsigned FPS division semantics', () => {
  const f = fixture(0, true, 6)
  let info = 0
  f.host.artInfo = () => (++info === 1 ? { status: 0, frameCount: 7, fps: 10 } : { status: 1 })
  assert.equal(api.beginOriginalPortalClosing(f.host), 1)
  assert.equal(f.state.interval, 100)
  assert.equal(
    f.trace.some(r => r[0] === 'warning' && r[1] === 'art-info'),
    true,
  )
  assert.equal(
    f.trace.some(r => r[0] === 'sound' && r[1] === 1),
    true,
  )
  const fast = fixture()
  fast.host.artInfo = () => ({ status: 0, frameCount: 7, fps: 0xffffffff })
  assert.equal(api.beginOriginalPortalOpening(fast.host), 1)
  assert.equal(fast.state.interval, 0)
  const zero = fixture()
  zero.host.artInfo = () => ({ status: 0, frameCount: 7, fps: 0 })
  assert.throws(() => api.beginOriginalPortalOpening(zero.host), /divide by zero/)
})
test('interrupted opening cleanup retains the original double toggle while close cleanup toggles once', () => {
  const open = fixture()
  assert.equal(api.cleanupOriginalPortalOpening(open.host), 1)
  assert.deepEqual(frames(open), [4, 5, 6, 5, 4, 0])
  assert.equal((open.state.aid >>> 14) & 31, 0)
  const closed = fixture(0, true, 6)
  closed.state.flags = 0x430
  assert.equal(api.cleanupOriginalPortalClosing(closed.host), 1)
  assert.deepEqual(frames(closed), [5, 4, 0])
  assert.equal(closed.state.flags, 0)
  const already = fixture(0, true, 6)
  assert.equal(api.cleanupOriginalPortalOpening(already.host), 1)
  assert.equal(frames(already).length, 0)
})
test('Portal cleanup keeps cancellation processing magic-held and NULL gates in original lazy order', () => {
  const cancel = fixture()
  cancel.state.slot = 0x8000
  cancel.host.processingMode = () => {
    throw Error('unreached mode')
  }
  assert.equal(api.cleanupOriginalPortalOpening(cancel.host), 0)
  const mode = fixture()
  mode.state.mode = 1
  mode.host.objectType = () => {
    throw Error('unreached type')
  }
  assert.equal(api.cleanupOriginalPortalOpening(mode.host), 0)
  const held = fixture()
  held.state.portalFlags = 4
  assert.equal(api.cleanupOriginalPortalOpening(held.host), 0)
  assert.equal(frames(held).length, 0)
  const absent = fixture()
  absent.state.present = false
  assert.equal(api.beginOriginalPortalOpening(absent.host), 0)
  assert.deepEqual(
    absent.trace.map(r => r[0]),
    ['assert', 'warning'],
  )
  assert.equal(absent.trace[0][1], 0x2547)
})
test('automatic closing retains sticky and combat gates and tests living creatures in query order', () => {
  const f = fixture()
  assert.equal(api.shouldOriginalPortalAutoClose(f.host), 0)
  f.state.portalFlags = 0
  assert.equal(api.shouldOriginalPortalAutoClose(f.host), 1)
  f.state.combat = 1
  assert.equal(api.canOriginalPortalAutoClose(f.host), 0)
  assert.equal(
    f.trace.some(r => r[0] === 'query'),
    false,
  )
  f.state.combat = 0
  assert.equal(api.canOriginalPortalAutoClose(f.host), 1)
  const dead = { dead: 1 },
    living = { dead: 0 },
    unreached = {}
  f.creatures.push(dead, living, unreached)
  f.host.isDead = creature => {
    assert.equal(creature === unreached, false)
    return Number(Reflect.get(creature, 'dead'))
  }
  assert.equal(api.canOriginalPortalAutoClose(f.host), 0)
  assert.equal(f.trace.at(-1)[0], 'close-query')
  f.host.isDead = () => {
    throw Error('owned life failure')
  }
  assert.throws(() => api.canOriginalPortalAutoClose(f.host), /owned life/)
  assert.equal(f.trace.at(-1)[0], 'close-query')
})
test('Portal primitive providers reject asynchronous methods accessors and replayed guards', () => {
  const f = fixture()
  f.host.installAid = async () => {}
  assert.throws(() => api.stepOriginalPortalOpening(f.host), /synchronous named port/)
  const accessor = fixture()
  Object.defineProperty(accessor.host, 'currentAid', {
    get() {
      assert.fail('host accessor must not run')
    },
  })
  assert.throws(() => api.stepOriginalPortalOpening(accessor.host), /own DATA/)
  const replay = fixture()
  replay.host.guard = body => {
    body()
    return body()
  }
  assert.throws(() => api.stepOriginalPortalOpening(replay.host), /guard replay/)
})
test('seven complete Portal goal tables match the original512-byte bodies and retain distinct cleanup and timer controls', () => {
  const expected: Record<number, string> = {
    11: '8a1ff19f7bacbb2500756f68d60a96a829dcbf49244bbdd052aaa31eefc39754',
    12: '162080ff4c5c48466b2858f4e5fd60fa5a615855afb83fd05e616e2560b95986',
    49: 'bb740fc512bb33463bc0e154ae2fec5b5d57d5cdd442777411dacc3705b1feb7',
    50: 'a3249fbc6ccdfc7037b61a787be115869a7215244ffcdf1e5b5de37d62315fd7',
    70: '72256a5b6becee00a2f132065019b91b7b80cc7364c064a65cc5efc17b8b76e1',
    71: 'cbf1b3735a3213d1a77643a33b95dc9d215eb078c79273852244500da4230821',
    72: '63f50a5492d8a2e4f6cb40bd670172dcdea00839c86c366c8b57f8cea8b0dd35',
  }
  for (const [goal, hash] of Object.entries(expected)) {
    const t = api.readOriginalAttackGoalTable(Number(goal)),
      words = [...t.header]
    for (const r of t.rows)
      words.push(r.callback, ...r.params, r.argument, r.falseState, r.falseDelay, r.trueState, r.trueDelay)
    const buffer = Buffer.alloc(512)
    assert.equal(words.length, 128)
    words.forEach((n, i) => buffer.writeUInt32LE(n >>> 0, i * 4))
    assert.equal(crypto.createHash('sha256').update(buffer).digest('hex'), hash)
  }
  assert.equal(api.readOriginalAttackGoalTable(70).rows[14].callback, 0x42b640)
  assert.equal(api.readOriginalAttackGoalTable(71).rows[14].callback, 0x42b6f0)
  assert.equal(api.readOriginalAttackGoalTable(72).rows[0].trueState, 0x70000047)
  assert.equal(api.readOriginalAttackGoalTable(72).rows[0].falseDelay, 1500)
})

function animationFixture(opening = true) {
  const f = fixture(0, true, opening ? 0 : 6),
    trace: any[] = [],
    clock = { value: 45 }
  let current: any
  const numericHost: any = {
    guard: (body: () => unknown) => body(),
    validateActor: (id: string) => assert.equal(id, 'owned:portal'),
    validate: (c: any) => {
      assert.equal(c.state.actorId, 'owned:portal')
      current = c
    },
    recover: () => 1,
    resetPathOnPop: (_c: any, control: number) => {
      trace.push(['pop-path', control])
    },
    resetPathOnTerminate: () => {},
    goalAdded: (c: any) => {
      trace.push(['added', c.frame.goal])
    },
    goalRemoved: (c: any) => {
      trace.push(['removed', c.frame.goal])
    },
    rawInterruptMode: () => 0,
    cancelAnimationEvents: () => {},
    freeSlot: () => {
      trace.push(['free'])
    },
    afterInterrupt: () => {},
    budgetInterrupt: () => assert.fail('bounded Portal interpreter'),
  }
  f.host.slotFlags = () => current.state.flags
  f.host.setSlotFlags = flags => {
    current.state.flags = flags
  }
  f.host.setFrameIntervalMs = ms => {
    current.state.frameIntervalMs = ms
  }
  for (const [name, operation] of [
    ['beginPortalOpening', 'beginOriginalPortalOpening'],
    ['updatePortalOpening', 'updateOriginalPortalOpening'],
    ['cleanupPortalOpening', 'cleanupOriginalPortalOpening'],
    ['beginPortalClosing', 'beginOriginalPortalClosing'],
    ['updatePortalClosing', 'updateOriginalPortalClosing'],
    ['cleanupPortalClosing', 'cleanupOriginalPortalClosing'],
    ['shouldPortalAutoClose', 'shouldOriginalPortalAutoClose'],
    ['canPortalAutoClose', 'canOriginalPortalAutoClose'],
  ])
    numericHost[name!] = () => api[operation!](f.host)
  const operands = {
    goal: opening ? 70 : 71,
    self: { low: 7, high: 1 },
    target: { low: 0, high: 0 },
    block: null,
    scratch: null,
    parent: { low: 11, high: 1 },
    word: -1,
    previousWord: -1,
    rangeData: 0,
    hitLocation: 0,
    soundId: -1,
  }
  let state = api.createOriginalAttackGoalRun('owned:portal', operands, 40, 0)
  const event = () => {
    clock.value = state.dueNative
    let iterations = 0
    do {
      state = api.stepOriginalAttackGoalRun(state, clock.value, 'current', numericHost).state
      assert.ok(++iterations < 100)
    } while (state.process)
    return state
  }
  return {
    ...f,
    portal: f.state,
    frameTrace: f.trace,
    trace,
    clock,
    event,
    get state() {
      return state
    },
  }
}
test('real numeric Portal70 and71 continuations retain frame interval phase and cleanup through complete timed animation', () => {
  for (const opening of [true, false]) {
    const f = animationFixture(opening),
      deadlines: number[] = [],
      seenFrames: number[] = []
    while (f.state.active) {
      deadlines.push(f.state.dueNative)
      f.event()
      seenFrames.push(f.state.active ? f.state.frames[0].goal : -1)
      assert.ok(deadlines.length < 10)
    }
    assert.deepEqual(deadlines, [45, 845, 1645, 2445])
    assert.equal(f.state.flags, 0)
    assert.equal(f.state.frames.length, 0)
    assert.equal(f.state.process, null)
    assert.equal(f.state.active, false)
    assert.equal(f.trace.filter(r => r[0] === 'free').length, 1)
    assert.equal(f.state.actorId, 'owned:portal')
    assert.equal((f.host.currentAid() >>> 14) & 31, opening ? 6 : 0)
  }
})
test('Portal70 replaces itself with72 then waits for a clear doorway before replacing with71 at the original1500ms delay', () => {
  const f = animationFixture(),
    deadlines: number[] = []
  f.portal.portalFlags = 0
  const next = () => {
    deadlines.push(f.state.dueNative)
    return f.event()
  }
  for (let i = 0; i < 4; i++) next()
  assert.equal(f.state.frames[0].goal, 72)
  assert.equal(f.state.dueNative, 14445)
  assert.equal((f.host.currentAid() >>> 14) & 31, 6)
  const living = { dead: 0 }
  f.creatures.push(living)
  next()
  assert.equal(f.state.frames[0].goal, 72)
  assert.equal(f.state.dueNative, 26445)
  living.dead = 1
  next()
  assert.equal(f.state.frames[0].goal, 71)
  assert.equal(f.state.dueNative, 38445)
  assert.equal((f.host.currentAid() >>> 14) & 31, 6, 'replacement waits before beginning close')
  while (f.state.active) {
    next()
    assert.ok(deadlines.length <= 10)
  }
  assert.deepEqual(deadlines, [45, 845, 1645, 2445, 14445, 26445, 38445, 39245, 40045, 40845])
  assert.equal((f.host.currentAid() >>> 14) & 31, 0)
  assert.deepEqual(
    f.trace.filter(r => r[0] === 'added'),
    [
      ['added', 72],
      ['added', 71],
    ],
  )
  assert.equal(f.trace.filter(r => r[0] === 'free').length, 1)
})
