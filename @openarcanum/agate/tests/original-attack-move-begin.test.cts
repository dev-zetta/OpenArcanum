// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric ports; no Source actor, body, effort or pose authority.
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
          "export * from './server/combat/OriginalAttackMoveBegin'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-move-begin.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const events: any[] = [],
    o = {
      flags: 0x40,
      spell: 0,
      type: 16,
      critter: 0,
      present: true,
      concealed: 0,
      aid: (2 << 28) | (3 << 14),
      previous: -1,
      mode: 0,
      effort: 1,
      fps: 20 as number | null,
      pause: -1,
      interval: -1,
      companion: 0x12345678,
      index: 5,
      count: 8,
      pathFlags: 0x103,
      extra: null as any,
      at: { low: 40, high: 60 },
      directions: [2, 3, 4, 5, 6, 7, 0, 1],
      points: 2,
      stop: 1,
      interruptTile: 0,
      frameTarget: null as any,
      goalAt: null as any,
    }
  const host: any = {
    guard(body: () => unknown) {
      return body()
    },
    slotFlags() {
      events.push(['flags'])
      return o.flags
    },
    setSlotFlags(v: number) {
      events.push(['setFlags', v])
      o.flags = v
    },
    actorPresent() {
      events.push(['present'])
      return o.present
    },
    assertionFailed(line: number, s: string) {
      events.push(['assert', line, s])
    },
    actorSpellFlags() {
      events.push(['spell'])
      return o.spell
    },
    actorType() {
      events.push(['type'])
      return o.type
    },
    actorCritterFlags() {
      events.push(['critter'])
      return o.critter
    },
    currentAid() {
      events.push(['aid'])
      return o.aid
    },
    animation(aid: number) {
      events.push(['animation', aid])
      return (aid >>> 6) & 31
    },
    concealed() {
      events.push(['concealed'])
      return o.concealed
    },
    setAnimation(aid: number, a: number) {
      events.push(['animationWord', aid, a])
      return ((aid & ~(31 << 6)) | (a << 6)) >>> 0
    },
    storePreviousAid(aid: number) {
      events.push(['previous', aid])
      o.previous = aid
    },
    selectMove(aid: number, run: boolean) {
      events.push(['select', aid, run])
      return { aid: ((aid & ~(31 << 6)) | ((run ? 6 : 1) << 6)) >>> 0, effort: run ? 1 : 2 }
    },
    requestEffort(n: number) {
      events.push(['effort', n])
      return o.effort
    },
    interrupt(n: number) {
      events.push(['interrupt', n])
    },
    actionMode() {
      events.push(['mode'])
      return o.mode
    },
    pathByte(index: number) {
      events.push(['byte', index])
      return index === -1 ? ((o.pathFlags >>> 24) << 24) >> 24 : (o.directions[index]! << 24) >> 24
    },
    pathFlags() {
      events.push(['pathFlags'])
      return o.pathFlags
    },
    pathIndex() {
      events.push(['index'])
      return o.index
    },
    pathCount() {
      events.push(['count'])
      return o.count
    },
    setPathIndex(v: number) {
      events.push(['setIndex', v])
      o.index = v
    },
    setPathFlags(v: number) {
      events.push(['setPathFlags', v])
      o.pathFlags = v
    },
    setDirection(aid: number, dir: number) {
      events.push(['direction', dir])
      return ((aid & ~(7 << 11)) | ((dir & 7) << 11)) >>> 0
    },
    setFrame(aid: number, frame: number) {
      events.push(['frame', frame])
      return ((aid & ~(31 << 14)) | (frame << 14)) >>> 0
    },
    setCurrentAid(aid: number) {
      events.push(['setAid', aid])
      o.aid = aid
    },
    location() {
      events.push(['location'])
      return { ...o.at }
    },
    adjacent(at: any, dir: number) {
      events.push(['adjacent', at.low, at.high, dir])
      return { low: at.low + 1, high: at.high + 1 }
    },
    setExtraTarget(at: any) {
      events.push(['extra', at])
      o.extra = at
    },
    artRotation(aid: number) {
      events.push(['rotation'])
      return (aid >>> 11) & 7
    },
    nextTileInterrupt(at: any, next: any, dir: number) {
      events.push(['tileInterrupt', at, next, dir])
      return o.interruptTile
    },
    clipFramesPerSecond(aid: number) {
      events.push(['clip', aid])
      return o.fps
    },
    clipLookupFailed(aid: number) {
      events.push(['missingClip', aid])
    },
    setPauseTime(v: number) {
      events.push(['pause', v])
      o.pause = o.interval = v
    },
    pauseTime() {
      events.push(['pauseRead'])
      return o.pause
    },
    frameInterval() {
      events.push(['intervalRead'])
      return 49
    },
    setFrameInterval(v: number) {
      events.push(['interval', v])
      o.interval = o.pause = v
    },
    remainingActionPoints() {
      events.push(['points'])
      return o.points--
    },
    stopMotion() {
      events.push(['stop'])
      return o.stop
    },
    shouldStopAtLocation(at: any) {
      events.push(['stopAt', at])
      return 0
    },
    setLocation(at: any) {
      events.push(['setLocation', at])
      o.at = at
    },
    setFrameTarget(at: any) {
      events.push(['frameTarget', at])
      o.frameTarget = at
    },
    setGoalLocation(at: any) {
      events.push(['goalLocation', at])
      o.goalAt = at
    },
  }
  return { o, host, events, run: () => api.originalAttackBeginMove(host) }
}
test('native42E9B0 slot guards precede all actor and content suppliers', () => {
  const skip = fixture()
  skip.o.flags = 0x100
  assert.equal(skip.run(), 0)
  assert.deepEqual(skip.events, [['flags']])
  const begun = fixture()
  begun.o.flags = 0x60
  assert.equal(begun.run(), 1)
  assert.equal(begun.o.flags, 0x70)
  assert.deepEqual(begun.events, [['flags'], ['setFlags', 0x70]])
})
test('native42E9B0 missing actor stun and critter guards remain lazy', () => {
  const absent = fixture()
  absent.o.present = false
  assert.equal(absent.run(), 0)
  assert.equal(absent.events.at(-1)[0], 'assert')
  assert.equal(absent.events.at(-1)[1], 0x2a2e)
  const stun = fixture()
  stun.o.spell = 0x10000
  assert.equal(stun.run(), 0)
  assert.equal(
    stun.events.some(e => e[0] === 'type'),
    false,
  )
  for (const type of [15, 16]) {
    const f = fixture()
    f.o.type = type
    f.o.critter = 0x60
    assert.equal(f.run(), 0)
    assert.equal(
      f.events.some(e => e[0] === 'aid'),
      false,
    )
  }
  const other = fixture()
  other.o.type = 1
  other.o.critter = 0x60
  assert.equal(other.run(), 1)
  assert.equal(
    other.events.some(e => e[0] === 'critter'),
    false,
  )
})
test('native42E9B0 preserves the previous animation word and concealed idle correction separately', () => {
  const f = fixture()
  f.o.aid |= 5 << 6
  const before = f.o.aid
  f.o.concealed = 1
  assert.equal(f.run(), 1)
  assert.equal((f.o.previous >>> 6) & 31, 0)
  assert.equal(f.events.filter(e => e[0] === 'previous').length, 2)
  assert.equal(f.events.find(e => e[0] === 'select')[1], before)
  assert.equal(f.events.filter(e => e[0] === 'animation' && e[1] === before).length, 2)
})
test('native42E9B0 effort refusal interrupts before mode artwork and position changes', () => {
  const f = fixture()
  f.o.effort = 0
  const before = f.o.aid
  assert.equal(f.run(), 0)
  assert.equal(f.o.previous, before)
  assert.equal(f.o.aid, before)
  assert.deepEqual(f.events.at(-1), ['interrupt', 6])
  assert.equal(
    f.events.some(e => e[0] === 'mode'),
    false,
  )
})
test('native42E9B0 realtime starts from byte zero and speed timing overwrites raw pause in the same CFC word', () => {
  const f = fixture()
  assert.equal(f.run(), 1)
  assert.equal((f.o.aid >>> 11) & 7, 2)
  assert.equal((f.o.aid >>> 14) & 31, 0)
  assert.equal((f.o.aid >>> 6) & 31, 6)
  assert.deepEqual(f.o.extra, { low: 41, high: 61 })
  assert.equal(f.o.index, 0)
  assert.equal(f.o.pathFlags, 0x100)
  assert.equal(f.o.flags, 0x70)
  assert.deepEqual([f.o.pause, f.o.interval], [49, 49])
  assert.equal(f.o.companion, 0x12345678)
  assert.equal(
    f.events.some(e => e[0] === 'index'),
    false,
  )
  assert.equal(f.events.findIndex(e => e[0] === 'setAid') < f.events.findIndex(e => e[0] === 'location'), true)
})
test('native42E9B0 same animation preserves frame and odd directions clear extra target', () => {
  const f = fixture()
  f.o.aid |= 6 << 6
  f.o.directions[0] = 3
  assert.equal(f.run(), 1)
  assert.equal((f.o.aid >>> 14) & 31, 3)
  assert.equal(f.o.extra, null)
  assert.equal(
    f.events.some(e => e[0] === 'frame'),
    false,
  )
})
test('native42E9B0 adjacency failure retains the reached word write and skips later timing', () => {
  const f = fixture(),
    before = f.o.aid
  f.host.adjacent = () => null
  assert.equal(f.run(), 0)
  assert.notEqual(f.o.aid, before)
  assert.equal(f.o.index, 5)
  assert.equal(f.o.flags, 0x40)
  assert.equal(
    f.events.some(e => e[0] === 'clip'),
    false,
  )
})
test('native42E9B0 slot400 selects current path or art rotation and interrupt retains reached writes', () => {
  for (const pathFlags of [0, 1]) {
    const f = fixture()
    f.o.flags |= 0x400
    f.o.pathFlags = pathFlags
    f.o.interruptTile = 1
    assert.equal(f.run(), 0)
    const row = f.events.find(e => e[0] === 'tileInterrupt')
    assert.equal(row[3], pathFlags === 0 ? 7 : 2)
    assert.equal(
      f.events.some(e => e[0] === 'clip'),
      false,
    )
    assert.deepEqual(f.o.extra, { low: 41, high: 61 })
  }
})
test('native42E9B0 missing clip fallback is overwritten and slow spell doubles the computed CFC interval', () => {
  const f = fixture()
  f.o.fps = null
  f.o.spell = 0x80000
  assert.equal(f.run(), 1)
  assert.deepEqual([f.o.pause, f.o.interval], [98, 98])
  assert.equal(
    f.events.some(e => e[0] === 'missingClip'),
    true,
  )
  assert.deepEqual(
    f.events.filter(e => ['pause', 'interval'].includes(e[0])),
    [
      ['pause', 100],
      ['interval', 49],
      ['pause', 98],
    ],
  )
  const zero = fixture()
  zero.o.fps = 0
  assert.throws(zero.run, /division by zero/)
  assert.equal(
    zero.events.some(e => e[0] === 'intervalRead'),
    false,
  )
})
test('native42E9B0 final flag writes retain changes made by reached timing services', () => {
  const f = fixture()
  f.host.setFrameInterval = (n: number) => {
    f.o.interval = f.o.pause = n
    f.o.flags |= 0x2000
    f.o.pathFlags |= 0x4000
  }
  assert.equal(f.run(), 1)
  assert.equal(f.o.flags, 0x2070)
  assert.equal(f.o.pathFlags, 0x4100)
})
test('native42E9B0 turn loop advances cursor before geometry and writes location before direction', () => {
  const f = fixture()
  f.o.mode = 1
  f.o.index = 0
  f.o.count = 2
  assert.equal(f.run(), 0)
  assert.deepEqual(f.o.at, { low: 42, high: 62 })
  assert.equal(f.o.index, 2)
  assert.deepEqual(f.o.frameTarget, f.o.at)
  assert.deepEqual(f.o.goalAt, f.o.at)
  assert.equal((f.o.aid >>> 11) & 7, 3)
  assert.equal(f.o.pause, -1)
  assert.equal(f.events.findIndex(e => e[0] === 'setIndex') < f.events.findIndex(e => e[0] === 'adjacent'), true)
  assert.equal(f.events.findIndex(e => e[0] === 'setLocation') < f.events.findIndex(e => e[0] === 'direction'), true)
})
test('native42E9B0 empty turn budget preserves native byte-minus-one tail instead of inventing a step', () => {
  const f = fixture()
  f.o.mode = 1
  f.o.points = 0
  f.o.index = 0
  f.o.pathFlags = 0xff000000
  assert.equal(f.run(), 0)
  assert.deepEqual(f.o.at, { low: 40, high: 60 })
  assert.equal(
    f.events.some(e => e[0] === 'adjacent'),
    false,
  )
  assert.deepEqual(
    f.events.find(e => e[0] === 'byte'),
    ['byte', -1],
  )
  assert.deepEqual(
    f.events.find(e => e[0] === 'direction'),
    ['direction', -1],
  )
})
test('native42E9B0 faults poison the real draft and late apply errors undo staged effects', () => {
  const engine = new api.Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-move-begin',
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
    state = { word: 41 }
  const stage = (draft: any, fail = false) => {
    const f = fixture()
    f.host.guard = (body: () => unknown) => draft.guard(body)
    f.host.setCurrentAid = (word: number) => {
      const before = state.word
      draft.enlist({
        apply() {
          state.word = word
        },
        rollback() {
          state.word = before
        },
      })
    }
    if (fail)
      f.host.frameInterval = () => {
        throw Error('unbound actual speed')
      }
    return f.run()
  }
  const before = JSON.stringify(engine.snapshot())
  assert.throws(
    () =>
      engine.prepareDraft((draft: any) => {
        draft.random(1, 100)
        try {
          stage(draft, true)
        } catch {}
      }),
    /unbound actual speed/,
  )
  assert.equal(JSON.stringify(engine.snapshot()), before)
  assert.equal(state.word, 41)
  const late = engine.prepareDraft((draft: any) => {
    assert.equal(stage(draft), 1)
    draft.enlist({
      apply() {
        throw Error('late move apply')
      },
      rollback() {},
    })
  })
  assert.throws(() => late.commit(), /late move apply/)
  assert.equal(state.word, 41)
})
test('native42E9B0 rejects async and accessor services without invoking getter suppliers', async () => {
  const f = fixture()
  let calls = 0
  Object.defineProperty(f.host, 'actorSpellFlags', {
    get() {
      calls++
      return () => 0
    },
  })
  assert.throws(f.run, /own DATA/)
  assert.equal(calls, 0)
  const pending = fixture()
  pending.host.frameInterval = () => Promise.reject(Error('timing rejection'))
  assert.throws(pending.run, /synchronously/)
  const guard = fixture()
  guard.host.guard = () => Promise.reject(Error('guard rejection'))
  assert.throws(guard.run, /synchronously/)
  for (const key of ['selectMove', 'location', 'adjacent']) {
    const f = fixture()
    f.host[key] = () => Promise.reject(Error(key + ' rejection'))
    assert.throws(f.run, /synchronously/)
  }
  const effort = fixture()
  effort.host.selectMove = () => ({ aid: effort.o.aid, effort: Promise.reject(Error('effort rejection')) })
  assert.throws(effort.run, /synchronously/)
  await new Promise<void>(resolve => setImmediate(resolve))
})
