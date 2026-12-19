// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric ports, not Source actor, inventory or CurrentAid grants.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalKnockdown'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(code: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture() {
  const trace: any[] = [],
    o: any = {
      aid: 0x28000501,
      flags: 1,
      clip: { framesPerSecond: 7, frameCount: 5, actionFrame: 3 },
      animation: 7,
      frame: 0,
      type: 15,
      spell: 0,
      critter: 0,
      flags2: 0,
      active: true,
      unconscious: false,
      dead: false,
      turn: false,
      turnActor: 'pc',
      ap: 1,
      interrupt: 1,
      initialize: 1,
      register: 1,
    },
    mark = (key: string, value?: any) => trace.push(value === undefined ? [key] : [key, value]),
    h: any = {
      guard: (body: () => unknown) => body(),
      assertion: (line: number) => {
        mark('assert', line)
      },
      debugBreak: () => {
        mark('debug')
      },
      nullAnimationWarning: () => {
        mark('warning')
      },
      currentAid: (id: string) => {
        assert.equal(id, 'pc')
        mark('aid')
        return o.aid
      },
      artAnimation: () => {
        mark('animation')
        return o.animation
      },
      dead: () => {
        mark('dead')
        return o.dead
      },
      interrupt: (_id: string, p: number) => {
        mark('interrupt', p)
        return o.interrupt
      },
      initialize: (_id: string, g: number) => {
        mark('initialize', g)
        return o.initialize
      },
      register: () => {
        mark('register')
        return o.register
      },
      setAnimation: (aid: number, a: number) => {
        mark('set-animation', a)
        return ((aid & ~0x7c7cf) | (a << 6)) >>> 0
      },
      setFrame: (aid: number, f: number) => {
        mark('set-frame', f)
        return ((aid & ~0x7c000) | (f << 14)) >>> 0
      },
      setCurrentAid: (_id: string, aid: number) => {
        mark('write-aid', aid)
        o.aid = aid
      },
      setFrameAid: (aid: number) => {
        mark('frame-aid', aid)
      },
      clip: (aid: number) => {
        mark('clip', aid)
        return o.clip
      },
      failedClip: (_aid: number, a: number) => {
        mark('missing', a)
      },
      setFrameInterval: (v: number) => {
        mark('interval', v)
      },
      slotFlags: () => o.flags,
      setSlotFlags: (v: number) => {
        mark('flags', v)
        o.flags = v
      },
      canAct: () => {
        mark('active')
        return o.active
      },
      unconscious: () => {
        mark('unconscious')
        return o.unconscious
      },
      turnBased: () => {
        mark('turn')
        return o.turn
      },
      activeTurnActor: () => {
        mark('turn-actor')
        return o.turnActor
      },
      debitAction: (_id: string, cost: number) => {
        mark('ap', cost)
        return o.ap
      },
      spellFlags: () => {
        mark('spell')
        return o.spell
      },
      objectType: () => {
        mark('type')
        return o.type
      },
      critterFlags: () => {
        mark('critter')
        return o.critter
      },
      critterFlags2: () => {
        mark('flags2')
        return o.flags2
      },
      artFrame: () => {
        mark('frame')
        return o.frame
      },
      lastFrameQuery: () => {
        mark('last')
      },
      incrementCurrentAid: () => {
        mark('increment')
      },
    }
  return { h, o, trace }
}
test('knockdown request keeps null, already prone and dead gates lazy before priority5 and constructor62', () => {
  const f = fixture()
  assert.equal(api.requestOriginalKnockdown(f.h, null), 0)
  assert.deepEqual(f.trace, [])
  assert.equal(api.requestOriginalKnockdown(f.h, 'pc'), 0)
  assert.deepEqual(f.trace, [['aid'], ['animation']])
  f.trace.length = 0
  f.o.animation = 20
  f.o.dead = true
  assert.equal(api.requestOriginalKnockdown(f.h, 'pc'), 0)
  assert.deepEqual(f.trace, [['aid'], ['animation'], ['dead']])
  f.trace.length = 0
  f.o.dead = false
  assert.equal(api.requestOriginalKnockdown(f.h, 'pc'), 1)
  assert.deepEqual(f.trace, [['aid'], ['animation'], ['dead'], ['interrupt', 5], ['initialize', 62], ['register']])
})
test('recovery GetUp keeps CanStart and prone gates lazy and writes initialized DATA before registration', () => {
  const trace: unknown[] = [],
    h: any = {
      guard: (fn: () => unknown) => fn(),
      canStart: (id: string, cost: number) => {
        trace.push(['can', id, cost])
        return 1
      },
      currentAid: () => {
        trace.push('aid')
        return 123
      },
      artAnimation: () => 7,
      initialize: (id: string, goal: number) => {
        trace.push(['init', id, goal])
        return 1
      },
      withAnimation: (aid: number, animation: number) => {
        trace.push(['art', aid, animation])
        return 456
      },
      setAnimationOperand: (aid: number) => {
        trace.push(['data', aid])
      },
      register: () => {
        trace.push('register')
        return 1
      },
    }
  assert.equal(api.requestOriginalGetUp(h, null), 0)
  assert.deepEqual(trace, [])
  assert.equal(api.requestOriginalGetUp(h, 'pc'), 1)
  assert.deepEqual(trace, [['can', 'pc', 0], 'aid', ['init', 'pc', 63], ['art', 123, 8], ['data', 456], 'register'])
  for (const [method, result, last] of [
    ['canStart', 0, ['can', 'pc', 0]],
    ['artAnimation', 8, 'aid'],
    ['initialize', 0, ['init', 'pc', 63]],
    ['register', 0, 'register'],
  ] as const) {
    const local = {
      ...h,
      [method]: (...args: (string | number)[]) => {
        if (method === 'canStart') trace.push(['can', ...args])
        if (method === 'initialize') trace.push(['init', ...args])
        if (method === 'register') trace.push('register')
        return result
      },
    }
    trace.length = 0
    assert.equal(api.requestOriginalGetUp(local, 'pc'), 0)
    assert.deepEqual(trace.at(-1), last)
  }
})
test('knockdown request preserves earlier interruptions on constructor or registration refusal', () => {
  for (const key of ['interrupt', 'initialize', 'register']) {
    const f = fixture()
    f.o.animation = 20
    f.o[key] = 0
    assert.equal(api.requestOriginalKnockdown(f.h, 'pc'), 0)
    assert.equal(f.trace.at(-1)?.[0], key)
  }
})
test('knockdown worn hooks retain victim/attacker masks, slot order and fresh reads after item effects', () => {
  const trace: any[] = [],
    items = new Map([
      ['victim:1000', 'v'],
      ['attacker:1000', 'a'],
    ]),
    h = {
      guard: (body: () => void) => body(),
      objectType: (id: string) => {
        trace.push(['type', id])
        return 15
      },
      worn: (id: string, slot: number) => {
        trace.push(['worn', id, slot])
        return items.get(id + ':' + slot) ?? null
      },
      itemEffect: (item: string, wearer: string, other: string, mask: number) => {
        trace.push(['effect', item, wearer, other, mask])
        if (item === 'v') items.delete('attacker:1000')
      },
    }
  api.runOriginalKnockdownWornHooks(h, 'attacker', 'victim')
  assert.deepEqual(
    trace.filter(row => row[0] === 'effect'),
    [['effect', 'v', 'victim', 'attacker', 0x8000000]],
  )
  assert.deepEqual(
    trace.filter(row => row[0] === 'worn').map(row => row.slice(1)),
    ['victim', 'attacker'].flatMap(id => Array.from({ length: 9 }, (_, i) => [id, 1000 + i])),
  )
})
test('knockdown self-hit performs both original worn passes and keeps null/noncritter gates lazy', () => {
  const effects: any[] = [],
    h = {
      guard: (body: () => void) => body(),
      objectType: (id: string) => (id === 'wall' ? 1 : 15),
      worn: (_id: string, slot: number) => (slot === 1008 ? 'item' : null),
      itemEffect: (...args: any[]) => {
        effects.push(args)
      },
    }
  api.runOriginalKnockdownWornHooks(h, 'pc', 'pc')
  assert.deepEqual(effects, [
    ['item', 'pc', 'pc', 0x8000000],
    ['item', 'pc', 'pc', 0x80000],
  ])
  effects.length = 0
  api.runOriginalKnockdownWornHooks(h, null, 'wall')
  assert.deepEqual(effects, [])
})
test('knockdown begin writes AID and frame48 before clip lookup, truncates native FPS and sets running', () => {
  const f = fixture()
  assert.equal(api.beginOriginalKnockdownAnimation(f.h, 'pc'), 1)
  assert.deepEqual(
    f.trace.map(row => row[0]),
    ['aid', 'set-animation', 'set-frame', 'write-aid', 'frame-aid', 'clip', 'interval', 'flags'],
  )
  assert.equal(f.trace.find(row => row[0] === 'interval')[1], 142)
  assert.equal(f.o.aid, 0x280001c0)
  assert.equal(f.o.flags, 17)
})
test('knockdown missing clip succeeds at100ms, while a native zero-FPS DIV faults after AID writes', () => {
  const f = fixture()
  f.o.clip = null
  assert.equal(api.beginOriginalKnockdownAnimation(f.h, 'pc'), 1)
  assert.deepEqual(f.trace.slice(-3), [
    ['missing', 7],
    ['interval', 100],
    ['flags', 17],
  ])
  const g = fixture()
  g.o.clip.framesPerSecond = 0
  assert.throws(() => api.beginOriginalKnockdownAnimation(g.h, 'pc'), /DIV/)
  assert.equal(g.o.aid, 0x280001c0)
  assert.equal(g.o.flags, 1)
  const h = fixture()
  h.o.clip.framesPerSecond = 2000
  api.beginOriginalKnockdownAnimation(h.h, 'pc')
  assert.equal(h.trace.find(row => row[0] === 'interval')[1], 0)
})
test('knockdown consciousness uses its own native query and handles NULL assertion order', () => {
  const f = fixture()
  assert.equal(api.originalKnockdownConscious(f.h, 'pc'), 1)
  assert.deepEqual(f.trace, [['unconscious']])
  f.o.unconscious = true
  assert.equal(api.originalKnockdownConscious(f.h, 'pc'), 0)
  f.trace.length = 0
  assert.equal(api.originalKnockdownConscious(f.h, null), 0)
  assert.deepEqual(f.trace, [['assert', 0x2926], ['debug']])
})
test('GetUp uses can-act and actual turn actor/AP5 gates before any clip or AID read', () => {
  const f = fixture()
  f.o.active = false
  assert.equal(api.beginOriginalGetUpAnimation(f.h, 'pc'), 0)
  assert.deepEqual(f.trace, [['active']])
  for (const [turnActor, ap, tail] of [
    ['other', 1, 'turn-actor'],
    ['pc', 0, 'ap'],
  ] as const) {
    const g = fixture()
    g.o.turn = true
    g.o.turnActor = turnActor
    g.o.ap = ap
    assert.equal(api.beginOriginalGetUpAnimation(g.h, 'pc'), 0)
    assert.equal(g.trace.at(-1)?.[0], tail)
    assert.equal(
      g.trace.some(row => row[0] === 'aid'),
      false,
    )
  }
  const g = fixture()
  g.o.turn = true
  assert.equal(api.beginOriginalGetUpAnimation(g.h, 'pc'), 1)
  assert.deepEqual(g.trace.slice(0, 4), [['active'], ['turn'], ['turn-actor'], ['ap', 5]])
})
test('GetUp realtime skips AP and performs clip lookup before current/frame AID writes', () => {
  const f = fixture()
  assert.equal(api.beginOriginalGetUpAnimation(f.h, 'pc'), 1)
  assert.equal(f.o.aid, 0x28000200)
  assert.deepEqual(
    f.trace.map(row => row[0]),
    ['active', 'turn', 'aid', 'set-animation', 'set-frame', 'clip', 'interval', 'write-aid', 'frame-aid', 'flags'],
  )
})
test('GetUp missing clip uses100ms and resumes after its original assertion; NULL never queries the actor', () => {
  const f = fixture()
  f.o.clip = null
  assert.equal(api.beginOriginalGetUpAnimation(f.h, 'pc'), 1)
  assert.deepEqual(
    f.trace.slice(-7).map(row => row[0]),
    ['missing', 'interval', 'assert', 'debug', 'write-aid', 'frame-aid', 'flags'],
  )
  assert.equal(f.trace.find(row => row[0] === 'assert')[1], 0x2979)
  f.trace.length = 0
  assert.equal(api.beginOriginalGetUpAnimation(f.h, null), 0)
  assert.deepEqual(f.trace, [['assert', 0x2959], ['debug']])
})
test('generic knockdown update preserves early status bits and permits original fall/death animations', () => {
  const f = fixture()
  f.o.spell = 0x10000
  f.o.flags = 17
  assert.equal(api.updateOriginalKnockdownAnimation(f.h, 'pc'), 0)
  assert.deepEqual(f.trace, [['spell']])
  assert.equal(f.o.flags, 17)
  for (const animation of [7, 11, 17, 18, 19, 8]) {
    const g = fixture()
    g.o.animation = animation
    g.o.critter = 0x60
    assert.equal(api.updateOriginalKnockdownAnimation(g.h, 'pc'), animation === 8 ? 0 : 1)
    assert.equal(
      g.trace.some(row => row[0] === 'clip'),
      animation !== 8,
    )
  }
})
test('generic update handles the original Throw/Flags2 gate without looking up or incrementing ART', () => {
  const f = fixture()
  f.o.animation = 14
  f.o.flags2 = 4
  assert.equal(api.updateOriginalKnockdownAnimation(f.h, 'pc'), 1)
  assert.equal(f.trace.at(-1)?.[0], 'flags2')
  assert.equal(
    f.trace.some(row => row[0] === 'increment'),
    false,
  )
})
test('generic update marks action frame before increment and clears running only at missing/terminal branches', () => {
  const f = fixture()
  f.o.flags = 17
  f.o.frame = 2
  assert.equal(api.updateOriginalKnockdownAnimation(f.h, 'pc'), 1)
  assert.deepEqual(f.trace.slice(-2), [['flags', 21], ['increment']])
  const g = fixture()
  g.o.flags = 21
  g.o.frame = 4
  assert.equal(api.updateOriginalKnockdownAnimation(g.h, 'pc'), 0)
  assert.deepEqual(g.trace.slice(-2), [['last'], ['flags', 5]])
  const h = fixture()
  h.o.flags = 21
  h.o.clip = null
  assert.equal(api.updateOriginalKnockdownAnimation(h.h, 'pc'), 0)
  assert.deepEqual(h.trace.at(-1), ['flags', 5])
  assert.equal(
    h.trace.some(row => row[0] === 'frame'),
    false,
  )
})
test('generic NULL update emits assertion/debug/warning and no other reads', () => {
  const f = fixture()
  assert.equal(api.updateOriginalKnockdownAnimation(f.h, null), 0)
  assert.deepEqual(f.trace, [['assert', 0x2481], ['debug'], ['warning']])
})
test('knockdown kernels reject asynchronous/accessor ports and malformed clip fields at the reached operation', () => {
  const f = fixture()
  let calls = 0
  Object.defineProperty(f.h, 'currentAid', {
    get() {
      calls++
      throw Error('foreign getter')
    },
  })
  assert.throws(() => api.beginOriginalKnockdownAnimation(f.h, 'pc'), /own native port/)
  assert.equal(calls, 0)
  const g = fixture()
  g.h.dead = async () => false
  g.o.animation = 20
  assert.throws(() => api.requestOriginalKnockdown(g.h, 'pc'), /synchronous own native port/)
  const h = fixture()
  Object.defineProperty(h.o.clip, 'framesPerSecond', {
    get() {
      calls++
      return 7
    },
  })
  assert.throws(() => api.beginOriginalKnockdownAnimation(h.h, 'pc'), /own clip DATA/)
  assert.equal(calls, 0)
  const j = fixture()
  j.h.canAct = () => 1
  assert.throws(() => api.beginOriginalGetUpAnimation(j.h, 'pc'), /boolean/)
})
test('knockdown guard cannot skip execution, replay its body or replace its native result', () => {
  for (const guard of [
    () => 1,
    (body: () => unknown) => {
      body()
      return true
    },
    (body: () => unknown) => {
      body()
      return body()
    },
  ]) {
    const f = fixture()
    f.h.guard = guard
    assert.throws(() => api.requestOriginalKnockdown(f.h, null), /guard/)
  }
})
