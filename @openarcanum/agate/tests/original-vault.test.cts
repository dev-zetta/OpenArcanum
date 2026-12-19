// SPDX-License-Identifier: GPL-3.0-or-later
// Controlled numeric ports are not Source/World/path or position authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Host = import('../src/server/combat/OriginalVault').OriginalVaultHost
let api: typeof import('../src/server/combat/OriginalVault') &
  typeof import('../src/server/authority/OriginalAttackGoalRun')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/combat/OriginalVault'; export * from './@openarcanum/agate/src/server/authority/OriginalAttackGoalRun'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'original-vault-tests.ts',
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
function fixture() {
  const trace: string[] = [],
    state = {
      source: 'source' as string | null,
      aid: 0x28000340,
      flags: 1,
      spell: 0,
      type: 15,
      critter: 0,
      x: 9,
      y: -3,
      index: 0,
      count: 2,
      directions: [3, 2],
      extra: { low: 90, high: 95 },
      location: { low: 50, high: 75 },
      argument: -1,
      interval: 0,
      frameAid: -1,
      biped: 1,
      permission: 0,
      exists: 0,
      info: { status: 0, fps: 8, actionFrame: 2, frameCount: 4 } as ReturnType<Host['artInfo']>,
      adjacent: { result: 1, location: { low: 51, high: 76 } } as ReturnType<Host['adjacent']>,
    }
  const h: Host = {
    guard: body => body(),
    sourceId: () => {
      trace.push('source')
      return state.source
    },
    assertion: (a, l, e) => {
      trace.push(`assert:${a.toString(16)}:${l.toString(16)}:${e}`)
    },
    debugBreak: () => {
      trace.push('break')
    },
    warning: (kind, aid) => {
      trace.push(`warning:${kind}:${aid}`)
    },
    intField: (_id, n) => {
      trace.push('field:' + n.toString(16))
      switch (n) {
        case 1:
          return state.aid
        case 3:
          return state.x
        case 4:
          return state.y
        case 0x14:
          return state.spell
        case 0x14f:
          return state.type
        case 0xda:
          return state.critter
      }
    },
    isBiped: () => {
      trace.push('biped')
      return state.biped
    },
    rotationTo: () => {
      trace.push('rotation')
      return 7
    },
    permission: (_s, _p, r) => {
      assert.equal(r, 7)
      trace.push('permission')
      return state.permission
    },
    animationArgument: () => {
      trace.push('argument')
      return state.argument
    },
    setAnimation: (a, n) => {
      trace.push('animation:' + n)
      return ((a & ~0x7c0) | (n << 6)) >>> 0
    },
    setFrame: (a, n) => {
      assert.equal(n, 0)
      trace.push('frame:0')
      return (a & ~0x7c000) >>> 0
    },
    setRotation: (a, n) => {
      trace.push('direction:' + n)
      return ((a & ~0x3800) | ((n & 7) << 11)) >>> 0
    },
    artExists: () => {
      trace.push('exists')
      return state.exists
    },
    artInfo: () => {
      trace.push('info')
      return state.info
    },
    artAnimation: a => {
      trace.push('art-animation')
      return (a >>> 6) & 31
    },
    artFrame: a => {
      trace.push('art-frame')
      return (a >>> 14) & 31
    },
    installAid: (_id, a) => {
      trace.push('install')
      state.aid = a
    },
    storeFrameAid: a => {
      trace.push('store')
      state.frameAid = a
    },
    setFrameIntervalMs: n => {
      trace.push('interval:' + n)
      state.interval = n
    },
    slotFlags: () => {
      trace.push('flags')
      return state.flags
    },
    setSlotFlags: n => {
      trace.push('write-flags:' + n.toString(16))
      state.flags = n
    },
    touch40D9F0: () => {
      trace.push('touch')
      return 37
    },
    advanceArtFrame: () => {
      trace.push('advance')
      state.aid = (state.aid + 0x4000) >>> 0
    },
    finishArt: () => {
      trace.push('finish-art')
    },
    location: () => {
      trace.push('location')
      return state.location
    },
    pathIndex: () => {
      trace.push('index')
      return state.index
    },
    pathCount: () => {
      trace.push('count')
      return state.count
    },
    setPathIndex: n => {
      trace.push('write-index:' + n)
      state.index = n
    },
    pathByte: n => {
      trace.push('byte:' + n)
      assert.ok(n >= 0 && n < state.directions.length)
      return state.directions[n]!
    },
    adjacent: (_at, n) => {
      trace.push('adjacent:' + n)
      return state.adjacent
    },
    storeExtraTarget: at => {
      trace.push('extra')
      state.extra = { ...at }
    },
    setPosition: (_id, at, x, y) => {
      trace.push('position')
      state.location = { ...at }
      state.x = x
      state.y = y
    },
    setScreenOffset: (_id, x, y) => {
      trace.push(`offset:${x}:${y}`)
      state.x = x
      state.y = y
    },
  }
  return { h, state, trace }
}
test('biped permission follows the native optional Portal branch without a creature-type inference', () => {
  const f = fixture()
  f.state.biped = 0
  assert.equal(api.originalVaultInteractionAllowed('source', 'portal', f.h), 0)
  assert.deepEqual(f.trace, ['biped'])
  f.trace.length = 0
  f.state.biped = 1
  assert.equal(api.originalVaultInteractionAllowed('source', null, f.h), 1)
  assert.deepEqual(f.trace, ['biped'])
  for (const code of [0, 1, 2, 3, 4, -1]) {
    f.trace.length = 0
    f.state.permission = code
    assert.equal(api.originalVaultInteractionAllowed('source', 'portal', f.h), code === 0 ? 1 : 0)
    assert.deepEqual(f.trace, ['biped', 'rotation', 'permission'])
  }
  f.trace.length = 0
  assert.equal(api.originalVaultInteractionAllowed(null, 'portal', f.h), 0)
  assert.match(f.trace[0]!, /^assert:4288a0:1873:/)
  assert.equal(f.trace.at(-1), 'break')
})
test('animation selection installs and stores before metadata; failure fallback does not fabricate ART output', () => {
  const f = fixture()
  assert.equal(api.selectOriginalVaultAnimation(13, f.h), 1)
  assert.deepEqual(f.trace, [
    'source',
    'field:1',
    'animation:13',
    'frame:0',
    'exists',
    'install',
    'store',
    'info',
    'interval:125',
  ])
  assert.equal(f.state.frameAid, f.state.aid)
  f.trace.length = 0
  f.state.info = { status: 1 }
  assert.equal(api.selectOriginalVaultAnimation(1, f.h), 1)
  assert.equal(f.state.interval, 100)
  assert.match(f.trace.at(-2)!, /^warning:set-animation-art:/)
  const missing = fixture()
  missing.state.exists = 1
  assert.equal(api.selectOriginalVaultAnimation(13, missing.h), 0)
  assert.equal(missing.trace.includes('install'), false)
  assert.equal(missing.trace.includes('info'), false)
})
test('selector assertions preserve NULL and sentinel ordering rather than replacing native control flow', () => {
  const f = fixture()
  f.state.source = null
  assert.equal(api.selectOriginalVaultAnimation(-1, f.h), 0)
  assert.equal(f.trace.filter(s => s.startsWith('assert:')).length, 2)
  assert.equal(f.trace.includes('field:1'), false)
  const sentinel = fixture()
  assert.equal(api.selectOriginalVaultAnimation(-1, sentinel.h), 1)
  assert.ok(sentinel.trace.indexOf('animation:-1') > sentinel.trace.indexOf('break'))
})
test('facing uses a signed path byte and preserves the frame when rotated art is missing', () => {
  const f = fixture()
  f.state.directions[0] = 255
  f.state.exists = 1
  const before = f.state.aid
  assert.equal(api.faceOriginalVaultPath(f.h), 1)
  assert.ok(f.trace.includes('direction:-1'))
  assert.equal(f.state.aid, before)
  assert.equal(f.state.frameAid, -1)
  const blocked = fixture()
  blocked.state.spell = 0x10000
  assert.equal(api.faceOriginalVaultPath(blocked.h), 0)
  assert.deepEqual(blocked.trace, ['source', 'field:14'])
  const dead = fixture()
  dead.state.critter = 0x20
  assert.equal(api.faceOriginalVaultPath(dead.h), 0)
  assert.equal(dead.trace.includes('field:1'), false)
})
test('begin resolves sentinel frame0 before eligibility and admits only native death animations for dead critters', () => {
  const f = fixture()
  f.state.spell = 0x10000
  assert.equal(api.beginOriginalVault(f.h), 0)
  assert.deepEqual(f.trace, ['source', 'argument', 'field:1', 'frame:0', 'field:14'])
  for (const animation of [13, 16, 17, 18, 19, 20]) {
    const x = fixture()
    x.state.argument = (0x28000000 | (animation << 6)) >>> 0
    x.state.critter = 0x60
    assert.equal(api.beginOriginalVault(x.h), animation >= 17 && animation <= 19 ? 1 : 0)
    assert.equal(x.trace.includes('install'), animation >= 17 && animation <= 19)
  }
})
test('begin preserves unrelated slot flags and uses the actual timing operand or original100ms fallback', () => {
  const f = fixture()
  f.state.flags = 0x8d
  f.state.argument = 0x28000340
  assert.equal(api.beginOriginalVault(f.h), 1)
  assert.equal(f.state.flags, 0x9d)
  assert.equal(f.state.interval, 125)
  const unavailable = fixture()
  unavailable.state.info = { status: -1 }
  assert.equal(api.beginOriginalVault(unavailable.h), 1)
  assert.equal(unavailable.state.interval, 100)
  const zero = fixture()
  zero.state.info = { status: 0, fps: 0 }
  assert.throws(() => api.beginOriginalVault(zero.h), { code: 'UNSUPPORTED_ORIGINAL_VAULT' })
})
test('update touches40D9F0 before gating and reads current artwork again after the death exception', () => {
  const f = fixture()
  f.state.spell = 0x10000
  assert.equal(api.updateOriginalVault(f.h), 0)
  assert.deepEqual(f.trace, ['source', 'touch', 'field:14'])
  const dead = fixture()
  dead.state.critter = 0x20
  dead.state.aid = 0x28000000 | (17 << 6)
  assert.equal(api.updateOriginalVault(dead.h), 1)
  assert.equal(dead.trace.filter(s => s === 'field:1').length, 2)
})
test('update triggers bit4 on actionFrame minus one, then finishes without reading unavailable trigger data', () => {
  const f = fixture()
  f.state.aid += 0x4000
  f.state.flags = 0x91
  assert.equal(api.updateOriginalVault(f.h), 1)
  assert.equal(f.state.flags, 0x95)
  assert.equal((f.state.aid >>> 14) & 31, 2)
  const last = fixture()
  last.state.aid += 3 * 0x4000
  last.state.flags = 0x95
  last.state.info = { status: 0, frameCount: 4 }
  assert.equal(api.updateOriginalVault(last.h), 0)
  assert.equal(last.state.flags, 0x85)
  assert.equal(last.trace.includes('advance'), false)
  assert.ok(last.trace.indexOf('finish-art') < last.trace.indexOf('write-flags:85'))
  const missing = fixture()
  missing.state.flags = 0x91
  missing.state.info = { status: 1 }
  assert.equal(api.updateOriginalVault(missing.h), 0)
  assert.equal(missing.state.flags, 0x81)
})
test('crossing retains the source-screen point for every original isometric direction', () => {
  const dx = [0, 40, 80, 40, 0, -40, -80, -40],
    dy = [-40, -20, 0, 20, 40, 20, 0, -20]
  for (let direction = 0; direction < 8; direction++) {
    const f = fixture()
    f.state.directions[0] = direction
    f.state.x = 0x7fffffff
    f.state.y = -0x80000000
    assert.equal(api.crossOriginalVault(f.h), 1)
    assert.deepEqual([f.state.x, f.state.y], [(0x7fffffff - dx[direction]!) | 0, (-0x80000000 - dy[direction]!) | 0])
    assert.deepEqual(f.state.location, { low: 51, high: 76 })
    assert.equal(f.trace[1], 'field:1')
  }
})
test('failed crossing does not install partial LOCATION output or invent a successful position', () => {
  const f = fixture()
  f.state.adjacent = { result: 0, location: { low: 999, high: 1000 } }
  assert.equal(api.crossOriginalVault(f.h), 0)
  assert.deepEqual(f.state.location, { low: 50, high: 75 })
  assert.equal(f.trace.includes('position'), false)
  const invalid = fixture()
  invalid.state.directions[0] = 255
  invalid.state.adjacent = { result: 0 }
  assert.equal(api.crossOriginalVault(invalid.h), 0)
  assert.ok(invalid.trace.includes('adjacent:-1'))
})
test('crossing NULL assertion still precedes the native discarded ART and LOCATION reads', () => {
  const f = fixture()
  f.state.source = null
  assert.equal(api.crossOriginalVault(f.h), 1)
  assert.deepEqual(f.trace.slice(1, 5), ['assert:42f000:2bf0:obj != OBJ_HANDLE_NULL', 'break', 'field:1', 'location'])
})
test('finish consumes one byte, replaces the offset with its negation and selects Run from the fresh flag word', () => {
  for (const run of [false, true]) {
    const f = fixture()
    f.state.flags = 0x20 | (run ? 0x40 : 0)
    assert.equal(api.finishOriginalVault(f.h), 1)
    assert.equal(f.state.index, 1)
    assert.deepEqual(f.state.extra, { low: 51, high: 76 })
    assert.deepEqual([f.state.x, f.state.y], [-9, 3])
    assert.equal((f.state.aid >>> 6) & 31, run ? 6 : 1)
    assert.equal(f.state.flags, 0x30 | (run ? 0x40 : 0))
    assert.ok(f.trace.indexOf('animation:13') < f.trace.indexOf('direction:2'))
    assert.ok(f.trace.indexOf('offset:-9:3') < f.trace.indexOf('animation:' + (run ? 6 : 1)))
  }
})
test('odd finish direction writes native NULL extraTarget without querying adjacency', () => {
  const f = fixture()
  f.state.directions[1] = 3
  assert.equal(api.finishOriginalVault(f.h), 1)
  assert.deepEqual(f.state.extra, { low: 0, high: 0 })
  assert.equal(
    f.trace.some(s => s.startsWith('adjacent:')),
    false,
  )
})
test('failed even finish retains unwritten or partial out-state and still performs the native true tail', () => {
  for (const written of [false, true]) {
    const f = fixture()
    const extra = { ...f.state.extra }
    f.state.adjacent = written ? { result: 0, location: { low: 18, high: 20 } } : { result: 0 }
    assert.equal(api.finishOriginalVault(f.h), 1)
    assert.equal(f.state.index, 3)
    assert.deepEqual(f.state.extra, written ? { low: 18, high: 20 } : extra)
    assert.ok(f.trace.includes('animation:1'))
    assert.ok(f.trace.includes('install'))
  }
})
test('exhausted finish installs Stand, clears only30 and resets the screen offset through430490', () => {
  const f = fixture()
  f.state.index = 1
  f.state.flags = 0xfd
  assert.equal(api.finishOriginalVault(f.h), 0)
  assert.equal(f.state.index, 2)
  assert.equal((f.state.aid >>> 6) & 31, 0)
  assert.equal(f.state.flags, 0xcd)
  assert.deepEqual([f.state.x, f.state.y], [0, 0])
  assert.equal(f.trace.at(-1), 'offset:0:0')
  assert.equal(f.trace.includes('location'), false)
})
test('native out records reject accessor fields and proxies without invoking unknown getters', () => {
  let calls = 0
  for (const info of [
    Object.defineProperty({}, 'status', {
      get() {
        calls++
        return 0
      },
    }),
    new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('getter')
        },
        getOwnPropertyDescriptor() {
          calls++
          throw Error('descriptor')
        },
      },
    ),
  ]) {
    const f = fixture()
    f.state.info = info as ReturnType<Host['artInfo']>
    assert.throws(() => api.updateOriginalVault(f.h), { code: 'UNSUPPORTED_ORIGINAL_VAULT' })
  }
  const f = fixture()
  f.state.adjacent = Object.defineProperty({ result: 0 }, 'location', {
    get() {
      calls++
      return { low: 1, high: 2 }
    },
  }) as ReturnType<Host['adjacent']>
  assert.throws(() => api.finishOriginalVault(f.h), { code: 'UNSUPPORTED_ORIGINAL_VAULT' })
  assert.equal(calls, 0)
})
test('rejected Promise, unknown thenable and replayed guards cannot supply a native frame', async () => {
  let calls = 0
  const f = fixture()
  f.h.artInfo = () => Promise.reject(Error('native async failure')) as unknown as ReturnType<Host['artInfo']>
  assert.throws(() => api.updateOriginalVault(f.h), { code: 'UNSUPPORTED_ORIGINAL_VAULT' })
  const x = fixture()
  x.h.artInfo = () =>
    Object.defineProperty({}, 'then', {
      get() {
        calls++
        throw Error('then getter')
      },
    }) as ReturnType<Host['artInfo']>
  assert.throws(() => api.updateOriginalVault(x.h), { code: 'UNSUPPORTED_ORIGINAL_VAULT' })
  assert.equal(calls, 0)
  const replay = fixture()
  replay.h.guard = body => {
    body()
    return body()
  }
  assert.throws(() => api.faceOriginalVaultPath(replay.h), { code: 'UNSUPPORTED_ORIGINAL_VAULT' })
  await Promise.resolve()
  const replaced = fixture()
  replaced.h.guard = body => {
    body()
    return {} as ReturnType<typeof body>
  }
  assert.throws(() => api.faceOriginalVaultPath(replaced.h), { code: 'UNSUPPORTED_ORIGINAL_VAULT' })
})

test('goal14 retains the complete native table, selector8, trigger and preserve-path pop', () => {
  const table = api.readOriginalAttackGoalTable(14)
  assert.deepEqual(table.header, [11, 3, 0, 0, 0, -1, -1, -1])
  assert.equal(table.rows.length, 15)
  assert.deepEqual(
    table.rows.slice(0, 11).map(r => r.callback),
    [0x42ca90, 0x42d910, 0x42bd40, 0x42c780, 0x42d7d0, 0x42bd40, 0x42caa0, 0x42f000, 0x42f140, 0x433270, 0x4284f0],
  )
  assert.deepEqual(
    [
      table.rows[2]!.argument,
      table.rows[5]!.argument,
      table.rows[4]!.params,
      table.rows[8]!.trueState,
      table.rows[10]!.trueState,
      table.rows[10]!.trueDelay,
      table.rows[14]!.callback,
    ],
    [13, 1, [0, 8], 0x31000000, 0x5200000b, 50, 0],
  )
})
function interpreter() {
  const native = fixture(),
    trace: string[] = [],
    frame = {
      goal: 18 as const,
      self: { low: 11, high: 1 },
      target: { low: 22, high: 2 },
      block: { low: 33, high: 3 },
      scratch: null,
      parent: null,
      word: -1,
      previousWord: -1,
      rangeData: 0,
      hitLocation: 0,
      soundId: -1,
    },
    start = structuredClone(api.createOriginalAttackGoalRun('actor:source', frame, 40, 80))
  start.frames.push({ ...frame, goal: 79 }, { ...frame, goal: 61 })
  start.currentState = api.readOriginalAttackGoalTable(61).rows.findIndex(r => r.callback === 0x4288a0)
  let context: import('../src/server/authority/OriginalAttackGoalRun').OriginalAttackGoalContext | undefined
  const enter = (c: NonNullable<typeof context>) => {
      context = c
    },
    host: any = {
      guard: (body: () => unknown) => body(),
      validateActor: (id: string) => assert.equal(id, 'actor:source'),
      validate: enter,
      recover: (c: NonNullable<typeof context>) => {
        enter(c)
        return 1
      },
      interactionAllowed: () => 1,
      goalAdded: (c: NonNullable<typeof context>) => {
        trace.push('add:' + c.frame.goal)
      },
      goalRemoved: (c: NonNullable<typeof context>) => {
        trace.push('remove:' + c.frame.goal)
      },
      resetPathOnPop: (_c: unknown, control: number) => {
        trace.push('pop:' + control.toString(16))
      },
      selectVaultAnimation: (c: NonNullable<typeof context>, n: 1 | 13) => {
        enter(c)
        trace.push('select:' + n)
        return api.selectOriginalVaultAnimation(n, native.h)
      },
      faceVaultPath: (c: NonNullable<typeof context>) => {
        enter(c)
        return api.faceOriginalVaultPath(native.h)
      },
      beginVault: (c: NonNullable<typeof context>) => {
        enter(c)
        return api.beginOriginalVault(native.h)
      },
      updateVault: (c: NonNullable<typeof context>) => {
        enter(c)
        return api.updateOriginalVault(native.h)
      },
      crossVault: (c: NonNullable<typeof context>) => {
        enter(c)
        trace.push('cross')
        assert.throws(() => api.readOriginalAttackReleaseScope(c), /release|scope|callback|native/i)
        return api.crossOriginalVault(native.h)
      },
      finishVault: (c: NonNullable<typeof context>) => {
        enter(c)
        return api.finishOriginalVault(native.h)
      },
      blockerInteractable: () => 0,
    }
  native.h.slotFlags = () => context!.state.flags
  native.h.setSlotFlags = n => {
    context!.state.flags = n
  }
  native.h.storeFrameAid = n => {
    context!.frame.animationAid = n
  }
  native.h.animationArgument = () => context!.frame.animationAid ?? -1
  native.h.setFrameIntervalMs = n => {
    context!.state.frameIntervalMs = n
  }
  const step = (s: typeof start) =>
    api.stepOriginalAttackGoalRun(s, s.process?.animationMs ?? s.dueNative, s.process?.scheduleBase ?? 'current', host)
      .state
  return { native, trace, host, start, step }
}
test('movement child14 runs the trigger crossing once and returns Walk/path progress to the retained61 parent', () => {
  const f = interpreter()
  let s = f.start,
    done = false
  for (let n = 0; n < 160; n++) {
    s = f.step(s)
    if (f.trace.includes('remove:14') && s.frames.at(-1)?.goal === 61 && s.process?.phase === 'callback') {
      done = true
      break
    }
  }
  assert.equal(done, true)
  assert.deepEqual(
    s.frames.map(r => r.goal),
    [18, 79, 61],
  )
  assert.equal(f.trace.filter(s => s === 'cross').length, 1)
  assert.deepEqual(
    f.trace.filter(s => s.startsWith('select:')),
    ['select:13', 'select:1'],
  )
  assert.ok(f.trace.includes('pop:31000000'))
  assert.equal(f.native.state.index, 1)
  assert.equal((f.native.state.aid >>> 6) & 31, 1)
})
test('a closed Portal child11 retains all Vault operands and its exact50ms queue delay', () => {
  const f = interpreter()
  f.host.blockerInteractable = () => 1
  let s = f.start,
    done = false
  for (let n = 0; n < 40; n++) {
    s = f.step(s)
    if (s.frames.at(-1)?.goal === 11 && s.process === null) {
      done = true
      break
    }
  }
  assert.equal(done, true)
  assert.deepEqual(
    s.frames.map(r => r.goal),
    [18, 79, 61, 14, 11],
  )
  assert.equal(s.dueNative, f.start.dueNative + 8 + 50 * 8)
  assert.deepEqual(JSON.parse(JSON.stringify(s.frames.at(-1)!.block)), { low: 33, high: 3 })
  assert.equal(f.trace.includes('cross'), false)
})
