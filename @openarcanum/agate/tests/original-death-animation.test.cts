// SPDX-License-Identifier: GPL-3.0-or-later
// Owned ordered-port fixtures, not live Source death/ART/blood admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Death = typeof import('../src/server/combat/OriginalDeathAnimation')
let api: Death
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/server/combat/OriginalDeathAnimation'",
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const setAnimation = (aid: number, animation: number) => ((aid & ~0x7c0) | (animation << 6)) >>> 0
const setFrame = (aid: number, frame: number) => ((aid & ~0x7c000) | (frame << 14)) >>> 0
function selection() {
  const events: unknown[][] = [],
    o = { requested: 19, forced: [0, 0], missing: [0, 0], aid: 0x28002003, selected: -1 }
  const record = (name: string, ...args: unknown[]) => {
    events.push([name, ...args])
  }
  const host: import('../src/server/combat/OriginalDeathAnimation').OriginalDeathArtHost = {
    guard: body => body(),
    assertion: why => record('assert', why),
    debugBreak: () => record('break'),
    requestedAnimation: () => {
      record('requested')
      return o.requested
    },
    controlledPc: () => {
      record('pc')
      return 'controlled'
    },
    pcFlags: pc => {
      record('pc-flags', pc, 0xfd)
      return 123
    },
    forceNormalDeath: () => {
      record('forced')
      return o.forced.shift() ?? 0
    },
    leaveCombatMode: id => record('stop', id),
    currentAid: id => {
      record('aid', id)
      return o.aid
    },
    setAnimation: (aid, animation) => {
      record('animation', aid, animation)
      return setAnimation(aid, animation)
    },
    setFrame: (aid, frame) => {
      record('frame', aid, frame)
      return setFrame(aid, frame)
    },
    artMissing: aid => {
      record('missing', aid)
      return o.missing.shift() ?? 0
    },
    missingDeathArt: animation => record('fallback', animation),
    failedSelection: () => record('failed'),
    setCurrentAid: (id, aid) => {
      record('write', id, aid)
      o.aid = aid
    },
    setFrameAid: aid => {
      record('frame-aid', aid)
      o.selected = aid
    },
  }
  return { host, events, o, run: (id: string | null = 'victim') => api.selectOriginalDeathArt(host, id) }
}
function animation() {
  const events: unknown[][] = [],
    o = {
      type: 15,
      aid: 0x28002003,
      operand: 0xffffffff,
      flags: 1,
      interval: -1,
      clip: { framesPerSecond: 12, frameCount: 4, actionFrame: 2 } as {
        framesPerSecond: number
        frameCount: number
        actionFrame: number
      } | null,
    }
  const record = (name: string, ...args: unknown[]) => {
    events.push([name, ...args])
  }
  const host: import('../src/server/combat/OriginalDeathAnimation').OriginalDeathAnimationHost = {
    guard: body => body(),
    assertion: why => record('assert', why),
    debugBreak: () => record('break'),
    nullGoalWarning: () => record('warning'),
    objectType: id => {
      record('type', id)
      return o.type
    },
    currentAid: id => {
      record('aid', id)
      return o.aid
    },
    artAnimation: aid => {
      record('animation', aid)
      return (aid >>> 6) & 31
    },
    artFrame: aid => {
      record('frame', aid)
      return (aid >>> 14) & 31
    },
    operandAid: () => {
      record('operand')
      return o.operand
    },
    setFrame: (aid, frame) => {
      record('reset', aid, frame)
      return setFrame(aid, frame)
    },
    actorSound: (id, selector) => {
      record('voice', id, selector)
      return -1
    },
    playSound: (...args) => {
      record('sound', ...args)
      return -1
    },
    setCurrentAid: (id, aid) => {
      record('write', id, aid)
      o.aid = aid
    },
    clip: aid => {
      record('clip', aid)
      return o.clip
    },
    failedClip: aid => record('missing', aid),
    setFrameInterval: value => {
      record('interval', value)
      o.interval = value
    },
    slotFlags: () => {
      record('flags')
      return o.flags
    },
    setSlotFlags: value => {
      record('write-flags', value)
      o.flags = value
    },
    lastFrameQuery: aid => record('last-type', aid),
    incrementCurrentAid: id => {
      record('advance', id)
      o.aid = setFrame(o.aid, ((o.aid >>> 14) & 31) + 1)
    },
  }
  return {
    host,
    o,
    events,
    begin: (id: string | null = 'victim') => api.beginOriginalDeathAnimation(host, id),
    update: (id: string | null = 'victim') => api.updateOriginalDeathAnimation(host, id),
  }
}
function effects() {
  const events: unknown[][] = [],
    o = { blocked: 0 }
  const host: import('../src/server/combat/OriginalDeathAnimation').OriginalDeathEffectsHost = {
    guard: body => body(),
    assertion: why => {
      events.push(['assert', why])
    },
    debugBreak: () => {
      events.push(['break'])
    },
    location: id => {
      events.push(['location', id])
      return { low: 876, high: 54 }
    },
    terrainBlocked: (at, ignore) => {
      events.push(['terrain', at.low, at.high, ignore])
      return o.blocked
    },
    applyBloodEffect: id => {
      events.push(['blood', id])
    },
  }
  return { host, events, o, run: (id: string | null = 'victim') => api.applyOriginalDeathEffects(host, id) }
}
function finish() {
  const events: unknown[][] = [],
    o = { flags: 1, dead: 1, network: 0, controlled: 1 }
  const host: import('../src/server/combat/OriginalDeathAnimation').OriginalDeathFinishHost = {
    guard: body => body(),
    assertion: why => {
      events.push(['assert', why])
    },
    debugBreak: () => {
      events.push(['break'])
    },
    slotFlags: () => {
      events.push(['flags'])
      return o.flags
    },
    isDead: id => {
      events.push(['dead', id])
      return o.dead
    },
    applyObjectFlags: (...args) => {
      events.push(['object-flags', ...args])
    },
    multiplayerFlags: () => {
      events.push(['network'])
      return o.network
    },
    isControlledPc: id => {
      events.push(['controlled', id])
      return o.controlled
    },
    notifyLocalPcDeath: () => {
      events.push(['local-death'])
    },
    triggerVictimWornDeathEffects: (...args) => {
      events.push(['worn-death-effects', ...args])
    },
  }
  return { host, events, o, run: (id: string | null = 'victim') => api.finishOriginalDeathAnimation(host, id) }
}
function cleanup() {
  const events: unknown[][] = [],
    o = {
      flags: 1,
      clearing: 0,
      aid: setAnimation(0x28002000, 7),
      clip: { frameCount: 4 } as { frameCount: number } | null,
      blocked: 0,
    }
  const host: import('../src/server/combat/OriginalDeathAnimation').OriginalDeathCleanupHost = {
    guard: body => body(),
    assertion: why => {
      events.push(['assert', why])
    },
    debugBreak: () => {
      events.push(['break'])
    },
    slotFlags: () => {
      events.push(['flags'])
      return o.flags
    },
    mapClearing: () => {
      events.push(['clearing'])
      return o.clearing
    },
    currentAid: id => {
      events.push(['aid', id])
      return o.aid
    },
    clip: aid => {
      events.push(['clip', aid])
      return o.clip
    },
    artFrame: aid => {
      events.push(['frame', aid])
      return (aid >>> 14) & 31
    },
    setFrame: (aid, frame) => {
      events.push(['terminal', aid, frame])
      return setFrame(aid, frame)
    },
    setCurrentAid: (id, aid) => {
      events.push(['write', id, aid])
      o.aid = aid
    },
    location: id => {
      events.push(['location', id])
      return { low: 876, high: 54 }
    },
    terrainBlocked: (at, ignore) => {
      events.push(['terrain', at.low, at.high, ignore])
      return o.blocked
    },
    destroyActor: id => {
      events.push(['destroy', id])
    },
  }
  return { host, events, o, run: (id: string | null = 'victim') => api.cleanupOriginalDeathAnimation(host, id) }
}
test('death ART selection retains the PC field read, repeated existence queries and frame-AID write order', () => {
  const f = selection(),
    requested = setAnimation(f.o.aid, 19)
  assert.equal(f.run(), 1)
  assert.deepEqual(f.events, [
    ['requested'],
    ['pc'],
    ['pc-flags', 'controlled', 0xfd],
    ['forced'],
    ['stop', 'victim'],
    ['aid', 'victim'],
    ['animation', 0x28002003, 19],
    ['frame', requested, 0],
    ['missing', requested],
    ['missing', requested],
    ['write', 'victim', requested],
    ['frame-aid', requested],
  ])
  assert.equal(f.o.selected, requested)
})
test('death ART fallback selects18 and repeats the existence test before installation', () => {
  const f = selection()
  f.o.missing = [16, 0]
  assert.equal(f.run(), 1)
  assert.equal((f.o.selected >>> 6) & 31, 18)
  assert.deepEqual(
    f.events.filter(e => ['forced', 'fallback', 'missing'].includes(e[0] as string)).map(e => e[0]),
    ['forced', 'missing', 'forced', 'fallback', 'missing'],
  )
  assert.deepEqual(
    f.events.find(e => e[0] === 'fallback'),
    ['fallback', 19],
  )
  const failed = selection()
  failed.o.missing = [16, 16]
  assert.equal(failed.run(), 0)
  assert.equal(failed.o.selected, -1)
  assert.deepEqual(failed.events.at(-1), ['failed'])
})
test('death ART override is reread lazily and a forced missing ART has its distinct assertion return', () => {
  const forced = selection()
  forced.o.forced = [1]
  assert.equal(forced.run(), 1)
  assert.equal((forced.o.selected >>> 6) & 31, 7)
  const changed = selection()
  changed.o.forced = [0, 1]
  changed.o.missing = [16]
  assert.equal(changed.run(), 0)
  assert.deepEqual(changed.events.slice(-2), [['assert', 'forced-art-missing'], ['break']])
  assert.equal(
    changed.events.some(e => e[0] === 'failed' || e[0] === 'fallback'),
    false,
  )
  const cleared = selection()
  cleared.o.forced = [1, 0]
  cleared.o.missing = [16, 0]
  assert.equal(cleared.run(), 1)
  assert.deepEqual(
    cleared.events.find(e => e[0] === 'fallback'),
    ['fallback', 7],
  )
  const highBit = selection()
  highBit.host.pcFlags = () => 0xffffffff
  highBit.o.forced = [0x80000000]
  assert.equal(highBit.run(), 1)
  assert.equal((highBit.o.selected >>> 6) & 31, 7)
})
test('death selection null and controlled-PC NULL keep their original operands and lazy reads', () => {
  const f = selection()
  assert.equal(f.run(null), 0)
  assert.deepEqual(f.events, [['assert', 'null-actor'], ['break'], ['failed']])
  const emptyPc = selection()
  emptyPc.host.controlledPc = () => null
  emptyPc.run()
  assert.deepEqual(
    emptyPc.events.find(e => e[0] === 'pc-flags'),
    ['pc-flags', null, 0xfd],
  )
})
test('death begin reuses the recovered frame ART, plays the selected death voice before writing AID, and computes interval', () => {
  const f = animation()
  f.o.operand = setAnimation(f.o.aid, 7)
  assert.equal(f.begin(), 1)
  assert.equal(f.o.interval, 83)
  assert.equal(f.o.flags, 17)
  assert.equal(f.o.aid, f.o.operand)
  assert.equal(
    f.events.some(e => e[0] === 'reset'),
    false,
  )
  assert.deepEqual(
    f.events.filter(e => ['voice', 'sound', 'write'].includes(e[0] as string)),
    [
      ['voice', 'victim', 1],
      ['sound', 0xffffffff, 1, 'victim'],
      ['write', 'victim', f.o.operand],
    ],
  )
  const other = animation()
  other.o.operand = setAnimation(other.o.aid, 18)
  other.begin()
  assert.deepEqual(
    other.events.find(e => e[0] === 'voice'),
    ['voice', 'victim', 2],
  )
})
test('death begin sentinel rereads current AID and resets its frame instead of substituting an animation', () => {
  const f = animation()
  f.o.aid = setFrame(f.o.aid, 3)
  assert.equal(f.begin(), 1)
  assert.equal(f.events.filter(e => e[0] === 'aid').length, 2)
  assert.equal((f.o.aid >>> 14) & 31, 0)
  assert.equal((f.o.aid >>> 6) & 31, 0)
})
test('an advanced death7/17/18/19 cannot restart, while their frame0 and unrelated animations remain eligible', () => {
  for (const value of [7, 17, 18, 19]) {
    const f = animation()
    f.o.aid = setFrame(setAnimation(f.o.aid, value), 1)
    assert.equal(f.begin(), 0)
    assert.equal(
      f.events.some(e => e[0] === 'operand' || e[0] === 'clip'),
      false,
    )
    const fresh = animation()
    fresh.o.aid = setAnimation(fresh.o.aid, value)
    assert.equal(fresh.begin(), 1)
  }
  const other = animation()
  other.o.aid = setFrame(setAnimation(other.o.aid, 23), 3)
  assert.equal(other.begin(), 1)
})
test('death begin missing clip returns1 with interval100 AND running16; zero-FPS faults before the running-bit write', () => {
  const f = animation()
  f.o.clip = null
  assert.equal(f.begin(), 1)
  assert.equal(f.o.interval, 100)
  assert.equal(f.o.flags, 17)
  assert.deepEqual(
    f.events.slice(-4).map(e => e[0]),
    ['missing', 'interval', 'flags', 'write-flags'],
  )
  const zero = animation()
  zero.o.clip!.framesPerSecond = 0
  assert.throws(() => zero.begin(), /DIV/)
  assert.equal(zero.o.flags, 1)
})
test('death begin rejects noncritters and null goals before reading AID', () => {
  const f = animation()
  f.o.type = 5
  assert.equal(f.begin(), 0)
  assert.deepEqual(f.events, [['type', 'victim'], ['assert', 'non-critter'], ['break']])
  const empty = animation()
  assert.equal(empty.begin(null), 0)
  assert.deepEqual(empty.events, [['assert', 'null-actor'], ['break'], ['warning']])
})
test('death update marks action4 before advancement, and terminal frame clears16 without advancing', () => {
  const f = animation()
  f.o.flags = 17
  f.o.aid = setFrame(setAnimation(f.o.aid, 7), 1)
  assert.equal(f.update(), 1)
  assert.equal(f.o.flags, 21)
  assert.deepEqual(f.events.slice(-2), [
    ['write-flags', 21],
    ['advance', 'victim'],
  ])
  assert.equal((f.o.aid >>> 14) & 31, 2)
  f.events.length = 0
  f.o.aid = setFrame(f.o.aid, 3)
  assert.equal(f.update(), 0)
  assert.equal(f.o.flags, 5)
  assert.deepEqual(
    f.events.slice(-2).map(e => e[0]),
    ['flags', 'write-flags'],
  )
  assert.equal(
    f.events.some(e => e[0] === 'last-type'),
    true,
  )
  assert.equal(
    f.events.some(e => e[0] === 'advance'),
    false,
  )
})
test('death update clip failure clears running and null produces its warning without touching flags', () => {
  const f = animation()
  f.o.flags = 21
  f.o.clip = null
  assert.equal(f.update(), 0)
  assert.equal(f.o.flags, 5)
  const empty = animation()
  empty.o.flags = 21
  assert.equal(empty.update(null), 0)
  assert.equal(empty.o.flags, 21)
  assert.deepEqual(empty.events, [['assert', 'null-actor'], ['break'], ['warning']])
})
test('death blood effect checks actual LOCATION terrain first and never treats blocked terrain as a birth capability', () => {
  const f = effects()
  assert.equal(f.run(), 1)
  assert.deepEqual(f.events, [
    ['location', 'victim'],
    ['terrain', 876, 54, 0],
    ['blood', 'victim'],
  ])
  const blocked = effects()
  blocked.o.blocked = 1
  assert.equal(blocked.run(), 1)
  assert.equal(
    blocked.events.some(e => e[0] === 'blood'),
    false,
  )
  const empty = effects()
  assert.equal(empty.run(null), 0)
  assert.deepEqual(empty.events, [['assert', 'null-actor'], ['break']])
})
test('death completion retains404, offline local-PC notification and exact NULL-killer ordering', () => {
  const f = finish()
  assert.equal(f.run(), 1)
  assert.deepEqual(f.events, [
    ['flags'],
    ['dead', 'victim'],
    ['object-flags', 'victim', 0x404],
    ['network'],
    ['controlled', 'victim'],
    ['local-death'],
    ['worn-death-effects', null, 'victim'],
  ])
})
test('death completion keeps slot200, alive, network and noncontrolled gates lazy', () => {
  const skipped = finish()
  skipped.o.flags |= 0x200
  assert.equal(skipped.run(), 1)
  assert.deepEqual(skipped.events, [['flags']])
  const alive = finish()
  alive.o.dead = 0
  assert.equal(alive.run(), 1)
  assert.deepEqual(alive.events, [['flags'], ['dead', 'victim']])
  for (const network of [1, 3]) {
    const f = finish()
    f.o.network = network
    assert.equal(f.run(), 1)
    assert.equal(
      f.events.some(e => e[0] === 'controlled' || e[0] === 'local-death'),
      false,
    )
    assert.deepEqual(f.events.at(-1), ['worn-death-effects', null, 'victim'])
  }
  const other = finish()
  other.o.controlled = 0
  assert.equal(other.run(), 1)
  assert.equal(
    other.events.some(e => e[0] === 'local-death'),
    false,
  )
})
test('death cleanup interrupted/map-clearing/missing-clip paths never request later pose or terrain writes', () => {
  const interrupted = cleanup()
  interrupted.o.flags |= 0x8000
  assert.equal(interrupted.run(), 0)
  assert.deepEqual(interrupted.events, [['flags']])
  const clearing = cleanup()
  clearing.o.clearing = 1
  assert.equal(clearing.run(), 0)
  assert.deepEqual(clearing.events, [['flags'], ['clearing']])
  const missing = cleanup()
  missing.o.clip = null
  assert.equal(missing.run(), 0)
  assert.equal(
    missing.events.some(e => e[0] === 'frame' || e[0] === 'location'),
    false,
  )
})
test('death cleanup installs the terminal frame before terrain-driven destruction and avoids redundant AID writes', () => {
  const f = cleanup()
  f.o.blocked = 1
  assert.equal(f.run(), 1)
  assert.equal((f.o.aid >>> 14) & 31, 3)
  assert.deepEqual(f.events.slice(-3), [
    ['location', 'victim'],
    ['terrain', 876, 54, 0],
    ['destroy', 'victim'],
  ])
  assert.equal(f.events.findIndex(e => e[0] === 'write') < f.events.findIndex(e => e[0] === 'terrain'), true)
  const last = cleanup()
  last.o.aid = setFrame(last.o.aid, 3)
  assert.equal(last.run(), 1)
  assert.equal(
    last.events.some(e => e[0] === 'write' || e[0] === 'terminal' || e[0] === 'destroy'),
    false,
  )
})
test('death cleanup NULL assertion does not replace or silently omit its later NULL reads', () => {
  const f = cleanup()
  assert.equal(f.run(null), 1)
  assert.deepEqual(f.events.slice(0, 3), [['assert', 'null-actor'], ['break'], ['flags']])
  assert.equal(
    f.events.some(e => e[0] === 'aid' && e[1] === null),
    true,
  )
  assert.equal(
    f.events.some(e => e[0] === 'write' && e[1] === null),
    true,
  )
})
test('death callbacks refuse asynchronous effects and accessor/proxy metadata without invoking metadata getters', () => {
  const f = animation()
  let reads = 0
  Object.defineProperty(f.o.clip, 'framesPerSecond', {
    get() {
      reads++
      return 12
    },
  })
  assert.throws(() => f.begin(), /own DATA/)
  assert.equal(reads, 0)
  const update = animation()
  update.o.clip = new Proxy(update.o.clip!, {
    get() {
      throw new Error('proxy trap')
    },
  })
  assert.throws(() => update.update(), /passive/)
  const cleanupData = cleanup()
  cleanupData.host.location = () =>
    Object.defineProperty({ low: 1 }, 'high', {
      get() {
        reads++
        return 2
      },
    }) as { low: number; high: number }
  assert.throws(() => cleanupData.run(), /own DATA/)
  assert.equal(reads, 0)
  const blood = effects()
  blood.host.applyBloodEffect = (() => Promise.resolve()) as unknown as typeof blood.host.applyBloodEffect
  assert.throws(() => blood.run(), /synchronously/)
})
test('death callback guard replay cannot execute native effects twice', () => {
  const f = finish()
  f.host.guard = body => {
    body()
    return body()
  }
  assert.throws(() => f.run(), /guard replay/)
  assert.equal(f.events.filter(e => e[0] === 'object-flags').length, 1)
})
test('complete death31 table matches the original indexed512 bytes', () => {
  const table = api.ORIGINAL_DEATH_GOAL_TABLE,
    bytes = Buffer.alloc(512),
    words = [...table.header, ...table.rows.flat()]
  assert.equal(table.id, 31)
  assert.equal(table.rows.length, 15)
  assert.equal(words.length, 128)
  words.forEach((word, index) => bytes.writeUInt32LE(word >>> 0, index * 4))
  const { createHash } = require('node:crypto') as typeof import('node:crypto')
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    '2717633627718fa500a4deca2adb7d5bc43d29412438280f371046abaa498c08',
  )
  assert.equal(
    Object.isFrozen(table) &&
      Object.isFrozen(table.header) &&
      Object.isFrozen(table.rows) &&
      table.rows.every(Object.isFrozen),
    true,
  )
})
export type {}
