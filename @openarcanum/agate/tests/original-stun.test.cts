// SPDX-License-Identifier: GPL-3.0-or-later
// Owned arithmetic/port fixtures. No object admission or retail assets.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(path: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: { contents: "export * from './@openarcanum/agate/src/server/combat/OriginalStun'", resolveDir: root },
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
function request() {
  const events: any[] = [],
    options = { active: true, interrupt: 1, initialize: 1, constitution: 8, register: 1 }
  let cycles = 0
  const host = {
    guard: (body: () => unknown) => body(),
    active: () => {
      events.push('active')
      return options.active
    },
    interrupt: (id: string, p: number) => {
      events.push(['interrupt', id, p])
      return options.interrupt
    },
    initialize: (id: string, g: number) => {
      events.push(['initialize', id, g])
      return options.initialize
    },
    activateCombat: () => events.push('combat'),
    endTurn: () => events.push('endTurn'),
    constitution: () => {
      events.push('constitution')
      return options.constitution
    },
    setCycles: (n: number) => {
      events.push(['cycles', n])
      cycles = n
    },
    register: () => {
      events.push('register')
      return options.register
    },
  }
  return {
    events,
    options,
    host,
    cycles: () => cycles,
    run: (id: string | null = 'pc') => api.requestOriginalStun(host, id),
  }
}
function animation() {
  const events: any[] = [],
    o = {
      flags: 1,
      spell: 0,
      critter: 0,
      type: 15,
      frame: 0,
      aid: 100,
      clip: { framesPerSecond: 12, frameCount: 4, actionFrame: 2 } as any,
    }
  let interval = -1
  const host = {
    guard: (body: () => unknown) => body(),
    assertion: () => events.push('assert'),
    debugBreak: () => events.push('break'),
    currentAid: () => {
      events.push('aid')
      return o.aid
    },
    setAnimation: (a: number, n: number) => {
      events.push(['animation', a, n])
      return 200
    },
    setFrame: (a: number, n: number) => {
      events.push(['frame', a, n])
      return 300
    },
    setCurrentAid: (id: string, a: number) => {
      events.push(['writeAid', id, a])
      o.aid = a
    },
    spellFlags: () => {
      events.push('spell')
      return o.spell
    },
    objectType: () => {
      events.push('type')
      return o.type
    },
    critterFlags: () => {
      events.push('critter')
      return o.critter
    },
    artAnimation: () => {
      events.push('animationIndex')
      return 23
    },
    artFrame: () => {
      events.push('frameIndex')
      return o.frame
    },
    clip: (a: number) => {
      events.push(['clip', a])
      return o.clip
    },
    setFrameInterval: (n: number) => {
      events.push(['interval', n])
      interval = n
    },
    slotFlags: () => o.flags,
    setSlotFlags: (n: number) => {
      events.push(['slotFlags', n])
      o.flags = n
    },
    failedClip: () => events.push('missing'),
    lastFrameQuery: () => events.push('lastQuery'),
    incrementCurrentAid: () => events.push('advance'),
  }
  return {
    host,
    o,
    events,
    interval: () => interval,
    begin: (id: string | null = 'pc') => api.beginOriginalStunAnimation(host, id),
    update: (id: string | null = 'pc') => api.updateOriginalStunAnimation(host, id),
  }
}
function cycle() {
  const events: any[] = [],
    o = { network: 0, turn: false, cycles: 6, flags: 0x40020 }
  const host = {
    guard: (body: () => unknown) => body(),
    assertion: () => events.push('assert'),
    debugBreak: () => events.push('break'),
    multiplayerFlags: () => {
      events.push('network')
      return o.network
    },
    turnBased: () => {
      events.push('turn')
      return o.turn
    },
    cycles: () => {
      events.push('cycles')
      return o.cycles
    },
    setCycles: (v: number) => {
      events.push(['writeCycles', v])
      o.cycles = v
    },
    critterFlags: () => {
      events.push('flags')
      return o.flags
    },
    setCritterFlags: (id: string, v: number) => {
      events.push(['writeFlags', id, v])
      o.flags = v
    },
  }
  return { host, o, events, run: (id: string | null = 'pc') => api.finishOriginalStunCycle(host, id) }
}
function cleanup() {
  const events: any[] = [],
    o = { clearing: false, network: 0, slot: 1, type: 15, concealed: true, flags: 0x40020 }
  const host = {
    guard: (body: () => unknown) => body(),
    mapClearing: () => {
      events.push('clearing')
      return o.clearing
    },
    multiplayerFlags: () => {
      events.push('network')
      return o.network
    },
    assertion: () => events.push('assert'),
    debugBreak: () => events.push('break'),
    slotFlags: () => {
      events.push('slot')
      return o.slot
    },
    objectType: () => {
      events.push('type')
      return o.type
    },
    currentAid: () => {
      events.push('aid')
      return 100
    },
    concealed: () => {
      events.push('concealed')
      return o.concealed
    },
    setIdleAnimation: (a: number, n: number) => {
      events.push(['stand', a, n])
      return 200
    },
    setFrame: (a: number, n: number) => {
      events.push(['frame', a, n])
      return 300
    },
    setCurrentAid: (id: string, a: number) => events.push(['writeAid', id, a]),
    resetScreenOffset: (id: string, x: number, y: number) => events.push(['offset', id, x, y]),
    critterFlags: () => {
      events.push('flags')
      return o.flags
    },
    setCritterFlags: (id: string, v: number) => {
      events.push(['writeFlags', id, v])
      o.flags = v
    },
    notifyRemote: (id: string, a: number) => events.push(['remote', id, a]),
  }
  return { host, o, events, run: (id: string | null = 'pc') => api.cleanupOriginalStunAnimation(host, id) }
}
test('stun admission preserves exact source operation order and signed counter arithmetic', () => {
  const f = request()
  assert.equal(f.run(), 1)
  assert.deepEqual(f.events, [
    'active',
    ['interrupt', 'pc', 4],
    ['initialize', 'pc', 57],
    'combat',
    'endTurn',
    'constitution',
    ['cycles', 6],
    'register',
  ])
  for (const [cn, n] of [
    [19, 0],
    [20, 0],
    [21, 0],
    [22, -1],
    [-2147483648, -1073741814],
  ]) {
    const g = request()
    g.options.constitution = cn!
    g.run()
    assert.equal(g.cycles(), n)
  }
})
test('stun admission keeps each early gate lazy and does not infer registration', () => {
  const n = request()
  assert.equal(n.run(null), 0)
  assert.deepEqual(n.events, [])
  for (const key of ['active', 'interrupt', 'initialize', 'register'] as const) {
    const f = request()
    ;(f.options as any)[key] = key === 'active' ? false : 0
    assert.equal(f.run(), 0)
    const tail =
      key === 'active'
        ? 'active'
        : key === 'interrupt'
          ? ['interrupt', 'pc', 4]
          : key === 'initialize'
            ? ['initialize', 'pc', 57]
            : 'register'
    assert.deepEqual(f.events.at(-1), tail)
  }
})
test('stun begin retains both AID writes before interval and running-bit publication', () => {
  const f = animation()
  assert.equal(f.begin(), 1)
  assert.equal(f.interval(), 83)
  assert.equal(f.o.flags, 17)
  assert.deepEqual(f.events, [
    'aid',
    ['animation', 100, 23],
    ['frame', 200, 0],
    ['writeAid', 'pc', 300],
    'spell',
    'type',
    'critter',
    ['writeAid', 'pc', 300],
    ['clip', 300],
    ['interval', 83],
    ['slotFlags', 17],
  ])
})
test('stun begin preserves the first AID change on Stoned or Paralyzed rejection', () => {
  for (const key of ['spell', 'critter'] as const) {
    const f = animation()
    f.o[key] = key === 'spell' ? 0x10000 : 0x40
    assert.equal(f.begin(), 0)
    assert.equal(f.events.filter(x => Array.isArray(x) && x[0] === 'writeAid').length, 1)
    assert.equal(
      f.events.some(x => Array.isArray(x) && x[0] === 'clip'),
      false,
    )
    assert.equal(f.interval(), -1)
  }
})
test('stun missing clip fallback sets100ms without inventing a running animation and zero-FPS refuses native DIV', () => {
  const f = animation()
  f.o.clip = null
  assert.equal(f.begin(), 0)
  assert.equal(f.interval(), 100)
  assert.equal(f.o.flags, 1)
  assert.equal(f.events.includes('missing'), true)
  const g = animation()
  g.o.clip.framesPerSecond = 0
  assert.throws(() => g.begin(), /DIV/)
})
test('stun update marks the action frame before advancement and never advances the terminal frame', () => {
  const f = animation()
  f.o.flags = 17
  f.o.frame = 1
  assert.equal(f.update(), 1)
  assert.equal(f.o.flags, 21)
  assert.deepEqual(f.events.slice(-2), [['slotFlags', 21], 'advance'])
  const g = animation()
  g.o.flags = 21
  g.o.frame = 3
  assert.equal(g.update(), 0)
  assert.equal(g.o.flags, 5)
  assert.deepEqual(g.events.slice(-2), ['lastQuery', ['slotFlags', 5]])
  assert.equal(g.events.includes('advance'), false)
})
test('stun update leaves running bit unchanged on status rejection but clears it on a real missing clip', () => {
  const f = animation()
  f.o.flags = 17
  f.o.spell = 0x10000
  assert.equal(f.update(), 0)
  assert.equal(f.o.flags, 17)
  assert.deepEqual(f.events, ['spell'])
  const g = animation()
  g.o.flags = 17
  g.o.clip = null
  assert.equal(g.update(), 0)
  assert.equal(g.o.flags, 1)
})
test('stun duration counts completed cycles and clears only bit20 on the last cycle', () => {
  const f = cycle()
  for (let i = 0; i < 5; i++) assert.equal(f.run(), 0)
  assert.equal(f.o.cycles, 1)
  assert.equal(f.o.flags, 0x40020)
  assert.equal(f.run(), 1)
  assert.equal(f.o.cycles, 0)
  assert.equal(f.o.flags, 0x40000)
})
test('stun cycle preserves client and turn-based gates and signed counter wrapping', () => {
  const f = cycle()
  f.o.network = 1
  assert.equal(f.run(), 0)
  assert.deepEqual(f.events, ['network'])
  const g = cycle()
  g.o.turn = true
  assert.equal(g.run(), 0)
  assert.equal(g.o.cycles, 6)
  g.o.cycles = 0
  assert.equal(g.run(), 1)
  assert.equal(g.o.flags, 0x40000)
  const wrap = cycle()
  wrap.o.cycles = -2147483648
  assert.equal(wrap.run(), 0)
  assert.equal(wrap.o.cycles, 2147483647)
})
test('stun cleanup restores the correct concealment/default pose, offset and flag before host notification', () => {
  const f = cleanup()
  f.o.network = 3
  assert.equal(f.run(), 1)
  assert.equal(f.o.flags, 0x40000)
  assert.deepEqual(f.events.slice(-5), [
    'network',
    'flags',
    ['writeFlags', 'pc', 0x40000],
    'network',
    ['remote', 'pc', 300],
  ])
  assert.equal(
    f.events.some(x => Array.isArray(x) && x[0] === 'stand' && x[2] === 5),
    true,
  )
  assert.equal(
    f.events.some(x => Array.isArray(x) && x[0] === 'offset'),
    true,
  )
  const g = cleanup()
  g.o.concealed = false
  g.run()
  assert.equal(
    g.events.some(x => Array.isArray(x) && x[0] === 'stand' && x[2] === 0),
    true,
  )
})
test('stun cleanup keeps map-teardown client interrupted and noncritter paths distinct', () => {
  const f = cleanup()
  f.o.clearing = true
  assert.equal(f.run(), 1)
  assert.deepEqual(f.events, ['clearing'])
  const client = cleanup()
  client.o.network = 1
  assert.equal(client.run(), 1)
  assert.deepEqual(client.events, ['clearing', 'network'])
  const interrupted = cleanup()
  interrupted.o.slot = 0x8001
  assert.equal(interrupted.run(), 0)
  assert.deepEqual(interrupted.events, ['clearing', 'network', 'slot'])
  const other = cleanup()
  other.o.type = 4
  assert.equal(other.run(), 1)
  assert.equal(other.events.includes('concealed') || other.events.includes('flags'), false)
  const empty = cleanup()
  assert.equal(empty.run(null), 0)
  assert.equal(empty.events.includes('assert') && empty.events.includes('break'), true)
})
test('stun callbacks refuse clip accessors without invoking a supplied getter', () => {
  const f = animation()
  let calls = 0
  Object.defineProperty(f.o.clip, 'framesPerSecond', {
    get() {
      calls++
      return 12
    },
  })
  assert.throws(() => f.begin(), /DATA/)
  assert.equal(calls, 0)
})

test('stun goal57 matches the complete original512-byte table including cleanup and zero rows', () => {
  const table = api.ORIGINAL_STUN_GOAL_TABLE,
    bytes = Buffer.alloc(512)
  assert.equal(table.id, 57)
  assert.equal(table.rows.length, 15)
  table.header.forEach((n: number, i: number) => bytes.writeUInt32LE(n >>> 0, i * 4))
  table.rows.forEach((row: number[], i: number) =>
    row.forEach((n, j) => bytes.writeUInt32LE(n >>> 0, 32 + i * 32 + j * 4)),
  )
  assert.equal(
    require('node:crypto').createHash('sha256').update(bytes).digest('hex'),
    '25275a66639683cda048bd5d0cb353692c969123ccc6f041db7e1af3219ef967',
  )
  assert.equal(
    Object.isFrozen(table) &&
      Object.isFrozen(table.header) &&
      Object.isFrozen(table.rows) &&
      table.rows.every(Object.isFrozen),
    true,
  )
})
