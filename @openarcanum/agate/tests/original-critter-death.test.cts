// SPDX-License-Identifier: GPL-3.0-or-later
// Owned ordered-port/DATA fixtures only. No live Source death admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/combat/OriginalCritterDeath') &
  typeof import('../src/server/authority/OriginalActorGoalData')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents:
        "export * from './@openarcanum/agate/src/server/combat/OriginalCritterDeath'; export * from './@openarcanum/agate/src/server/authority/OriginalActorGoalData'",
      resolveDir: root,
      loader: 'ts',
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
function death() {
  const events: unknown[][] = [],
    options = {
      dying: 1,
      flags: 0,
      type: 15,
      second: 37,
      xp: 99,
      killerType: 16,
      pcLeader: 'party-pc' as string | null,
      leader: 'leader' as string | null,
      weapon: 3,
      npcFlags: 0,
      animation: 0,
      decay: 0,
      hp: 32000,
    }
  const record = (name: string, ...args: unknown[]) => {
    events.push([name, ...args])
  }
  const host: import('../src/server/combat/OriginalCritterDeath').OriginalCritterDeathHost = {
    guard: body => body(),
    trimPendingEffects: id => record('trim', id),
    objectEvent: (...args) => {
      record('script', ...args)
      return options.dying
    },
    intField: (id, field) => {
      record('read', id, field)
      return field === 0x13
        ? options.flags
        : field === 0x14f
          ? id === 'victim'
            ? options.type
            : options.killerType
          : field === 0x11d
            ? options.xp
            : options.npcFlags
    },
    setIntField: (...args) => record('write', ...args),
    leaveCombatMode: id => record('leave-mode', id),
    secondWithinMinute: () => {
      record('second')
      return options.second
    },
    stopSpells: id => record('stop-spells', id),
    refreshTurnBasedActor: id => record('turn-refresh', id),
    scheduleCombatFocusWipe: id => record('combat-focus-wipe', id),
    setCombatFocus: (...args) => record('combat-focus', ...args),
    notifyNpcKilled: (...args) => record('npc-killed', ...args),
    pcLeader: id => {
      record('pc-leader', id)
      return options.pcLeader
    },
    awardExperience: (...args) => record('xp', ...args),
    recordKill: (...args) => record('record-kill', ...args),
    adjustKillReputation: (...args) => record('reputation', ...args),
    withFollowers: (id, visit) => {
      record('followers-open', id)
      try {
        visit('follower-a')
        visit('follower-b')
      } finally {
        record('followers-close', id)
      }
    },
    leader: id => {
      record('leader', id)
      return options.leader
    },
    removeFollower: (...args) => record('remove-follower', ...args),
    updateNpcLeader: (...args) => record('update-leader', ...args),
    refreshNpcAi: id => record('npc-ai', id),
    pcDeath: id => record('pc-death', id),
    currentAid: id => {
      record('aid', id)
      return 0x28000003
    },
    artWeapon: aid => {
      record('weapon', aid)
      return options.weapon
    },
    setArtWeapon: (...args) => {
      record('unarmed-art', ...args)
      return 0x28000000
    },
    setCurrentAid: (...args) => record('install-art', ...args),
    requestDeathAnimation: (...args) => {
      record('death-goal', ...args)
      return options.animation
    },
    scheduleCorpseDecay: id => {
      record('decay', id)
      return options.decay
    },
    setHitPointDamage: (...args) => {
      record('hp', ...args)
      return options.hp
    },
    triggerVictimWornDeathEffects: (...args) => record('worn-death-effects', ...args),
  }
  return {
    host,
    events,
    options,
    run: (victim: string | null = 'victim', killer: string | null = 'killer', animation = 7) =>
      api.processOriginalCritterDeath(host, victim, killer, animation),
  }
}
function request() {
  const events: unknown[][] = [],
    options = { initialize: 1, register: 1 }
  const host: import('../src/server/combat/OriginalCritterDeath').OriginalDeathAnimationRequestHost = {
    guard: body => body(),
    initialize: (...args) => {
      events.push(['initialize', ...args])
      return options.initialize
    },
    setAnimationOperand: value => {
      events.push(['operand', value])
    },
    register: output => {
      events.push(['register', output])
      return options.register
    },
  }
  return {
    host,
    events,
    options,
    run: (id: string | null = 'victim', animation = 7) => api.requestOriginalDeathAnimation(host, id, animation),
  }
}
function decay() {
  const events: unknown[][] = [],
    options = { prototype: 0, type: 15, seconds: -2147483648, schedule: 1 }
  const host: import('../src/server/combat/OriginalCritterDeath').OriginalCorpseDecayHost = {
    guard: body => body(),
    isPrototype: id => {
      events.push(['prototype', id])
      return options.prototype
    },
    objectType: id => {
      events.push(['type', id])
      return options.type
    },
    gameSeconds: () => {
      events.push(['seconds'])
      return options.seconds
    },
    schedule: (event, delay) => {
      events.push(['schedule', event, delay])
      assert.equal(Object.isFrozen(event), true)
      return options.schedule
    },
  }
  return { host, events, options, run: (id: string | null = 'victim') => api.scheduleOriginalCorpseDecay(host, id) }
}
test('null death/request/decay read no host ports or unused operands', () => {
  const f = death()
  assert.equal(f.run(null, null, NaN), 'null-target')
  assert.deepEqual(f.events, [])
  const r = request()
  assert.equal(r.run(null, NaN), 0)
  assert.deepEqual(r.events, [])
  const d = decay()
  assert.equal(d.run(null), 0)
  assert.deepEqual(d.events, [])
})
test('Dying veto occurs after effect trimming and before the destroyed query', () => {
  const f = death()
  f.options.dying = 0
  assert.equal(f.run(), 'vetoed')
  assert.deepEqual(f.events, [
    ['trim', 'victim'],
    ['script', 'killer', 'victim', null, 12, 0],
  ])
})
test('standalone Dying prefix shares the full driver order and never executes the default tail', () => {
  for (const outcome of ['vetoed', 'destroyed', 'run-default'] as const) {
    const f = death()
    f.options.dying = outcome === 'vetoed' ? 0 : 1
    f.options.flags = outcome === 'destroyed' ? 1 : 0
    assert.equal(api.runOriginalCritterDying(f.host, 'victim', 'field30-killer'), outcome)
    assert.deepEqual(f.events, [
      ['trim', 'victim'],
      ['script', 'field30-killer', 'victim', null, 12, 0],
      ...(outcome === 'vetoed' ? [] : [['read', 'victim', 0x13]]),
    ])
  }
  const absent = death()
  assert.equal(api.runOriginalCritterDying(absent.host, null, null), 'null-target')
  assert.deepEqual(absent.events, [])
})
test('Dying may destroy the target; only object flag1 suppresses the remaining death tail', () => {
  const f = death()
  f.host.objectEvent = (...args) => {
    f.events.push(['script', ...args])
    f.options.flags = 1
    return 1
  }
  assert.equal(f.run(), 'destroyed')
  assert.deepEqual(
    f.events.map(e => e[0]),
    ['trim', 'script', 'read'],
  )
  const off = death()
  off.options.flags = 2
  assert.equal(off.run(), 'completed')
})
test('PC death keeps original ordered hooks, weapon reset, decay and absolute HP tail even when submissions return zero', () => {
  const f = death()
  assert.equal(f.run(), 'completed')
  assert.deepEqual(f.events, [
    ['trim', 'victim'],
    ['script', 'killer', 'victim', null, 12, 0],
    ['read', 'victim', 0x13],
    ['leave-mode', 'victim'],
    ['second'],
    ['write', 'victim', 0xf4, 37],
    ['stop-spells', 'victim'],
    ['turn-refresh', 'victim'],
    ['read', 'victim', 0x14f],
    ['pc-death', 'victim'],
    ['aid', 'victim'],
    ['weapon', 0x28000003],
    ['unarmed-art', 0x28000003, 0],
    ['install-art', 'victim', 0x28000000],
    ['death-goal', 'victim', 7],
    ['read', 'victim', 0xdb],
    ['decay', 'victim'],
    ['hp', 'victim', 32000],
    ['worn-death-effects', 'killer', 'victim'],
  ])
})
test('NPC death awards truncated twenty percent, fans out event20 in order and restores the original killer for the tail', () => {
  const f = death()
  f.options.type = 16
  assert.equal(f.run(), 'completed')
  const start = f.events.findIndex(e => e[0] === 'combat-focus-wipe'),
    end = f.events.findIndex(e => e[0] === 'aid')
  assert.deepEqual(f.events.slice(start, end), [
    ['combat-focus-wipe', 'victim'],
    ['combat-focus', 'victim', 'killer'],
    ['npc-killed', 'victim', 'killer'],
    ['read', 'killer', 0x14f],
    ['pc-leader', 'killer'],
    ['read', 'victim', 0x11d],
    ['xp', 'party-pc', 19],
    ['write', 'victim', 0x11d, 0],
    ['record-kill', 'party-pc', 'victim', 1],
    ['reputation', 'party-pc', 'victim'],
    ['followers-open', 'party-pc'],
    ['script', 'victim', 'follower-a', 'party-pc', 20, 0],
    ['script', 'victim', 'follower-b', 'party-pc', 20, 0],
    ['followers-close', 'party-pc'],
    ['leader', 'victim'],
    ['remove-follower', 'victim', 1],
    ['update-leader', 'victim', 'leader'],
    ['npc-ai', 'victim'],
  ])
  assert.deepEqual(f.events.at(-1), ['worn-death-effects', 'killer', 'victim'])
})
test('NPC killed by a PC skips leader lookup; overflow follows signed32 multiplication before division', () => {
  for (const [xp, expected] of [
    [-99, -19],
    [0x7fffffff, 0],
    [-2147483648, 0],
    [214748364, 0],
    [107374183, -21474836],
  ]) {
    const f = death()
    f.options.type = 16
    f.options.killerType = 15
    f.options.xp = xp!
    f.run()
    assert.equal(
      f.events.some(e => e[0] === 'pc-leader'),
      false,
    )
    assert.deepEqual(
      f.events.find(e => e[0] === 'xp'),
      ['xp', 'killer', expected],
    )
  }
})
test('null killer and missing PC leader do not read or clear NPC XP; leader cleanup remains ordered', () => {
  for (const killer of [null, 'killer']) {
    const f = death()
    f.options.type = 16
    f.options.pcLeader = null
    f.options.leader = null
    f.run('victim', killer)
    assert.equal(
      f.events.some(e => e[0] === 'xp' || e[0] === 'followers-open' || e[0] === 'remove-follower'),
      false,
    )
    assert.equal(
      f.events.some(e => e[0] === 'read' && e[2] === 0x11d),
      false,
    )
    assert.equal(
      f.events.some(e => e[0] === 'write' && e[2] === 0x11d),
      false,
    )
    assert.equal(
      f.events.some(e => e[0] === 'update-leader' && e[2] === null),
      true,
    )
    assert.equal(
      f.events.some(e => e[0] === 'worn-death-effects'),
      killer !== null,
    )
  }
})
test('unarmed artwork and no-decay bit40 skip only their own operations', () => {
  const f = death()
  f.options.weapon = 0
  f.options.npcFlags = 0x40
  f.run('victim', null, 19)
  assert.equal(
    f.events.some(e => ['unarmed-art', 'install-art', 'decay', 'worn-death-effects'].includes(e[0] as string)),
    false,
  )
  assert.deepEqual(
    f.events.filter(e => e[0] === 'death-goal' || e[0] === 'hp'),
    [
      ['death-goal', 'victim', 19],
      ['hp', 'victim', 32000],
    ],
  )
})
test('a follower hook fault closes enumeration and never executes later HP or notification work', () => {
  const f = death()
  f.options.type = 16
  const event = f.host.objectEvent
  f.host.objectEvent = (...args) => {
    if (args[3] === 20) throw new Error('owned follower fault')
    return event(...args)
  }
  assert.throws(() => f.run(), /owned follower fault/)
  assert.deepEqual(f.events.at(-1), ['followers-close', 'party-pc'])
  assert.equal(
    f.events.some(e => e[0] === 'hp'),
    false,
  )
})
test('death request writes only the initialized animation operand and normalizes nonzero registration', () => {
  const f = request()
  f.options.register = -1
  assert.equal(f.run('victim', 19), 1)
  assert.deepEqual(f.events, [
    ['initialize', 'victim', 31],
    ['operand', 19],
    ['register', 0x5a1908],
  ])
  const blocked = request()
  blocked.options.initialize = 0
  assert.equal(blocked.run(), 0)
  assert.deepEqual(blocked.events, [['initialize', 'victim', 31]])
  const failed = request()
  failed.options.register = 0
  assert.equal(failed.run(), 0)
  assert.deepEqual(failed.events.at(-1), ['register', 0x5a1908])
})
test('decay checks prototypes lazily and preserves one versus two native days and signed event seconds', () => {
  const blocked = decay()
  blocked.options.prototype = 1
  assert.equal(blocked.run(), 0)
  assert.deepEqual(blocked.events, [['prototype', 'victim']])
  for (const type of [15, 16, 5, -1]) {
    const f = decay()
    f.options.type = type
    assert.equal(f.run(), 1)
    assert.deepEqual(f.events, [
      ['prototype', 'victim'],
      ['type', 'victim'],
      ['seconds'],
      [
        'schedule',
        { nativeType: 24, victim: 'victim', scheduledAtSeconds: -2147483648 },
        type === 15 || type === 16 ? 86400000 : 172800000,
      ],
    ])
  }
  const failed = decay()
  failed.options.schedule = 0
  assert.equal(failed.run(), 0)
})
test('goal31 animation patch retains genuine initialized DATA and all unknown padding', () => {
  const initial = api.initializeOriginalActorGoalData({ low: 71, high: 9 }, 31),
    before = { ...initial.knownWords }
  const patched = api.patchOriginalDeathGoalAnimation(initial, 19)
  assert.equal(api.readOriginalInitializedActorGoalData(patched) === patched, true)
  assert.deepEqual({ ...initial.knownWords }, before)
  assert.deepEqual(patched.knownWords, { ...before, 30: 19 })
  assert.equal(Object.isFrozen(patched) && Object.isFrozen(patched.knownWords), true)
  assert.equal(Object.hasOwn(patched.knownWords, 31), false)
  assert.equal(patched.self === initial.self, true)
  assert.throws(() => api.patchOriginalDeathGoalAnimation({ ...initial }, 7), /actual initialized/)
  assert.throws(
    () => api.patchOriginalDeathGoalAnimation(api.initializeOriginalActorGoalData({ low: 71, high: 9 }, 57), 7),
    /death31/,
  )
  for (const invalid of [-1, NaN, 1.5, 0x100000000])
    assert.throws(() => api.patchOriginalDeathGoalAnimation(initial, invalid), /DWORD/)
})
test('invalid identities and native scalar results fault before their dependent work', () => {
  for (const id of ['', 'bad\0id', 'x'.repeat(2049)]) {
    const f = death()
    assert.throws(() => f.run(id), /identity/)
    assert.deepEqual(f.events, [])
  }
  const f = death()
  f.options.second = 60
  assert.throws(() => f.run(), /second within minute/)
  assert.equal(
    f.events.some(e => e[0] === 'write'),
    false,
  )
  const r = request()
  assert.throws(() => r.run('victim', NaN), /DWORD/)
  assert.deepEqual(r.events, [])
  const d = decay()
  d.options.seconds = 2147483648
  assert.throws(() => d.run(), /signed32/)
  assert.equal(
    d.events.some(e => e[0] === 'schedule'),
    false,
  )
})
test('asynchronous capabilities and skipped or replayed transaction guards cannot continue the death tail', () => {
  const f = death()
  f.host.stopSpells = (() => Promise.resolve()) as unknown as typeof f.host.stopSpells
  assert.throws(() => f.run(), /synchronously/)
  assert.equal(
    f.events.some(e => e[0] === 'hp'),
    false,
  )
  const skipped = request()
  skipped.host.guard = (() => 1) as typeof skipped.host.guard
  assert.throws(() => skipped.run(), /transaction guard/)
  assert.deepEqual(skipped.events, [])
  const replay = request()
  replay.host.guard = body => {
    body()
    return body()
  }
  assert.throws(() => replay.run(), /guard replay/)
  assert.equal(replay.events.filter(e => e[0] === 'initialize').length, 1)
  const d = decay()
  d.host.schedule = (() => Promise.resolve(1)) as unknown as typeof d.host.schedule
  assert.throws(() => d.run(), /synchronously/)
})
test('follower callbacks cannot escape the synchronous enumeration lifetime', () => {
  const f = death()
  f.options.type = 16
  let escaped: ((id: string) => void) | undefined
  f.host.withFollowers = (_id, visit) => {
    escaped = visit
  }
  f.run()
  const count = f.events.length
  assert.throws(() => escaped!('late-follower'), /synchronous follower/)
  assert.equal(f.events.length, count)
})
export type {}

test('lethal damage ART selection uses exact post-multiplier threshold captured bit4 and native hit location', () => {
  for (const amount of [-1, 0, 19, 20])
    for (const location of [0, 1, 2, 3, 4]) assert.equal(api.selectOriginalDamageDeathAnimation(0, amount, location), 7)
  for (const [location, expected] of [
    [0, 18],
    [1, 17],
    [2, 18],
    [3, 19],
    [4, 18],
  ] as const) {
    assert.equal(api.selectOriginalDamageDeathAnimation(0, 21, location), expected)
    assert.equal(api.selectOriginalDamageDeathAnimation(0x200000, 21, location), expected)
    assert.equal(api.selectOriginalDamageDeathAnimation(4, 21, location), 7)
  }
  assert.equal(api.selectOriginalDamageDeathAnimation(0, 21, 0xffffffff), 18)
  for (const args of [
    [NaN, 21, 0],
    [0, 0x80000000, 1],
    [0, 21, 1.5],
  ])
    assert.throws(() => api.selectOriginalDamageDeathAnimation(args[0]!, args[1]!, args[2]!), /signed32|DWORD/)
})

function focusTimer() {
  const events: unknown[][] = [],
    options = {
      prototype: 0,
      seconds: -2147483648,
      insert: 1,
      dead: 1,
      focus: 'killer' as string | null,
      distance: 29n,
    }
  const scheduling: import('../src/server/combat/OriginalCritterDeath').OriginalCombatFocusWipeHost = {
    guard: fn => fn(),
    isPrototype: id => {
      events.push(['prototype', id])
      return options.prototype
    },
    gameSeconds: () => {
      events.push(['clock'])
      return options.seconds
    },
    schedule: (event, delay) => {
      events.push(['schedule', event, delay])
      assert.ok(Object.isFrozen(event))
      return options.insert
    },
  }
  const callback: import('../src/server/combat/OriginalCritterDeath').OriginalCombatFocusExpiryHost = {
    guard: fn => fn(),
    isDead: id => {
      events.push(['dead', id])
      return options.dead
    },
    combatFocus: id => {
      events.push(['focus', id])
      return options.focus
    },
    distance: (id, killer) => {
      events.push(['distance', id, killer])
      return options.distance
    },
    reschedule: id => {
      events.push(['repeat', id])
      return api.scheduleOriginalCombatFocusWipe(scheduling, id)
    },
    setCombatFocus: (id, value) => {
      events.push(['clear', id, value])
      options.focus = value
    },
  }
  return { events, options, scheduling, callback }
}
test('type26 retains signed native seconds and ten-minute insertion, with lazy null and prototype guards', () => {
  const f = focusTimer()
  assert.equal(api.scheduleOriginalCombatFocusWipe(f.scheduling, null), 0)
  assert.deepEqual(f.events, [])
  f.options.prototype = 1
  assert.equal(api.scheduleOriginalCombatFocusWipe(f.scheduling, 'victim'), 0)
  assert.deepEqual(f.events, [['prototype', 'victim']])
  for (const result of [0, 1, -1]) {
    const f = focusTimer()
    f.options.insert = result
    assert.equal(api.scheduleOriginalCombatFocusWipe(f.scheduling, 'victim'), result)
    assert.deepEqual(f.events, [
      ['prototype', 'victim'],
      ['clock'],
      ['schedule', { nativeType: 26, victim: 'victim', scheduledAtSeconds: -2147483648 }, 600000],
    ])
  }
})
test('type26 callback consumes null, living and missing-focus events without distance or further scheduling', () => {
  const absent = focusTimer()
  assert.equal(api.expireOriginalCombatFocus(absent.callback, null), 1)
  assert.deepEqual(absent.events, [])
  const alive = focusTimer()
  alive.options.dead = 0
  assert.equal(api.expireOriginalCombatFocus(alive.callback, 'victim'), 1)
  assert.deepEqual(alive.events, [['dead', 'victim']])
  const unfocused = focusTimer()
  unfocused.options.focus = null
  assert.equal(api.expireOriginalCombatFocus(unfocused.callback, 'victim'), 1)
  assert.deepEqual(unfocused.events, [
    ['dead', 'victim'],
    ['focus', 'victim'],
  ])
})
test('type26 repeats below thirty tiles even when insertion fails, and clears at the signed64 threshold', () => {
  for (const distance of [-0x8000000000000000n, 0n, 29n])
    for (const inserted of [0, 1]) {
      const f = focusTimer()
      f.options.distance = distance
      f.options.insert = inserted
      assert.equal(api.expireOriginalCombatFocus(f.callback, 'victim'), 1)
      assert.equal(f.options.focus, 'killer')
      assert.deepEqual(
        f.events.map(row => row[0]),
        ['dead', 'focus', 'distance', 'repeat', 'prototype', 'clock', 'schedule'],
      )
    }
  for (const distance of [30n, 0x7fffffffffffffffn]) {
    const f = focusTimer()
    f.options.distance = distance
    assert.equal(api.expireOriginalCombatFocus(f.callback, 'victim'), 1)
    assert.equal(f.options.focus, null)
    assert.deepEqual(f.events, [
      ['dead', 'victim'],
      ['focus', 'victim'],
      ['distance', 'victim', 'killer'],
      ['clear', 'victim', null],
    ])
  }
})
test('type26 rejects lossy distances, asynchronous ports and invalid clocks before clearing or enqueuing', () => {
  for (const distance of [29, NaN, -0x8000000000000001n, 0x8000000000000000n, Promise.resolve(29n)]) {
    const f = focusTimer()
    f.callback.distance = (() => distance) as typeof f.callback.distance
    assert.throws(() => api.expireOriginalCombatFocus(f.callback, 'victim'), /signed64|synchronously/)
    assert.equal(f.options.focus, 'killer')
    assert.equal(
      f.events.some(row => row[0] === 'clear' || row[0] === 'schedule'),
      false,
    )
  }
  const f = focusTimer()
  f.options.seconds = 0x80000000
  assert.throws(() => api.scheduleOriginalCombatFocusWipe(f.scheduling, 'victim'), /signed32/)
  assert.equal(
    f.events.some(row => row[0] === 'schedule'),
    false,
  )
  for (const guard of [
    () => 1,
    (fn: () => unknown) => {
      fn()
      return fn()
    },
  ]) {
    const f = focusTimer()
    f.scheduling.guard = guard as typeof f.scheduling.guard
    assert.throws(() => api.scheduleOriginalCombatFocusWipe(f.scheduling, 'victim'), /transaction guard|guard replay/)
  }
})
