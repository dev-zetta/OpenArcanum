// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalTheftNotification'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    })
  const m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  const events: any[] = [],
    state = {
      sourceType: 15,
      targetType: 1,
      pcLeader: 'pc' as string | null,
      notify: 7,
      list: ['guard'],
      names: { guard: 7 } as Record<string, number>,
      classes: { guard: 5 } as Record<string, number>,
      dead: false,
      spell: 0,
      sight: 0,
      hearing: 0,
      script: 1,
      sleeping: false,
      reaction: 50,
      threshold: 30,
      can: [true, true],
      callback: false,
    },
    read = (name: string, value: any, ...args: any[]) => {
      events.push([name, ...args])
      return value
    },
    write = (name: string, ...args: any[]) => {
      events.push([name, ...args])
    },
    host: any = {
      guard: (body: () => unknown) => body(),
      objectType: (id: string) => read('type', id === 'source' ? state.sourceType : state.targetType, id),
      pcLeader: (id: string) => read('pcLeader', state.pcLeader, id),
      notifyNpc: (id: string) => read('notify', state.notify, id),
      withNearbyNpcs: (center: string, radius: number, mask: number, visit: (ids: string[]) => void) => {
        write('query', center, radius, mask)
        try {
          visit([...state.list])
        } finally {
          write('cleanup')
        }
      },
      name: (id: string) => read('name', state.names[id] ?? 8, id),
      socialClass: (id: string) => read('class', state.classes[id] ?? 0, id),
      isDead: (id: string) => read('dead', state.dead, id),
      spellFlags: (id: string) => read('spell', state.spell, id),
      sightDistance: (a: string, b: string) => read('sight', state.sight, a, b),
      hearingDistance: (a: string, b: string, n: number) => read('hearing', state.hearing, a, b, n),
      catchingThief: (a: string, b: string, c: string) => read('script', state.script, a, b, c),
      isSleeping: (id: string) => read('sleep', state.sleeping, id),
      notifyAttack: (...args: any[]) => write('attack', ...args),
      adjustReaction: (...args: any[]) => write('adjust', ...args),
      hostilityThreshold: (id: string) => read('threshold', state.threshold, id),
      reaction: (a: string, b: string) => read('reaction', state.reaction, a, b),
      canAct: (id: string) => read('canAct', state.can.shift() ?? true, id),
      warningCallbackEnabled: () => read('callback', state.callback),
      warn: (...args: any[]) => write('warn', ...args),
    },
    run = (failed = 0, loudness = 0, source: string | null = 'source') =>
      api.notifyOriginalTheftWitnesses(host, source, 'target', failed, loudness)
  return { state, events, host, run }
}
test('theft source and target gates retain native lazy reads including recursive PC leader and zero notify', () => {
  const f = fixture()
  assert.deepEqual(f.run(0, 0, null), { visited: 0, noticed: 0, allowed: 0, attacks: 0, warnings: 0 })
  assert.deepEqual(f.events, [])
  f.state.sourceType = 5
  f.run()
  assert.deepEqual(f.events, [['type', 'source']])
  f.events.length = 0
  f.state.sourceType = 16
  f.state.pcLeader = null
  f.run()
  assert.deepEqual(f.events, [
    ['type', 'source'],
    ['pcLeader', 'source'],
  ])
  f.events.length = 0
  f.state.pcLeader = 'pc'
  f.state.notify = 0
  f.run()
  assert.deepEqual(f.events, [
    ['type', 'source'],
    ['pcLeader', 'source'],
    ['type', 'target'],
    ['notify', 'target'],
  ])
})
test('theft Scenery selector minus1 bypasses Portal Container notify fields and other target types return', () => {
  const f = fixture()
  f.state.targetType = 3
  f.state.names.guard = -1
  assert.equal(f.run().attacks, 1)
  assert.equal(
    f.events.some((e: any) => e[0] === 'notify' || e[0] === 'class'),
    false,
  )
  const other = fixture()
  other.state.targetType = 5
  other.run()
  assert.deepEqual(other.events, [
    ['type', 'source'],
    ['type', 'target'],
  ])
  for (const type of [1, 2]) {
    const next = fixture()
    next.state.targetType = type
    assert.equal(next.run().attacks, 1)
    assert.ok(next.events.some((e: any) => e[0] === 'notify'))
  }
})
test('theft preserves NPC mask square radius loaded order duplicates and exact script operands', () => {
  const f = fixture()
  f.state.list = ['guard', 'stranger', 'guard']
  const result = f.run(0, 2)
  assert.deepEqual(result, { visited: 3, noticed: 2, allowed: 2, attacks: 2, warnings: 0 })
  assert.deepEqual(
    f.events.filter((e: any) => ['query', 'script', 'attack', 'cleanup'].includes(e[0])),
    [
      ['query', 'target', 10, 0x10000],
      ['script', 'guard', 'source', 'target'],
      ['attack', 'source', 'guard', 2, 0],
      ['script', 'guard', 'source', 'target'],
      ['attack', 'source', 'guard', 2, 0],
      ['cleanup'],
    ],
  )
  assert.equal(
    f.events.some((e: any) => ['sleep', 'adjust', 'canAct'].includes(e[0])),
    false,
  )
})
test('theft NAME or guard class5 is required before life spell and perception checks', () => {
  const f = fixture()
  f.state.names.guard = 8
  f.state.classes.guard = 5
  assert.equal(f.run().attacks, 1)
  const other = fixture()
  other.state.names.guard = 8
  other.state.classes.guard = 4
  assert.equal(other.run().noticed, 0)
  assert.equal(
    other.events.some((e: any) => e[0] === 'dead'),
    false,
  )
  for (const key of ['dead', 'spell']) {
    const g = fixture()
    if (key === 'dead') g.state.dead = true
    else g.state.spell = 0x08000000
    assert.equal(g.run().noticed, 0)
    assert.equal(
      g.events.some((e: any) => e[0] === 'sight'),
      false,
    )
  }
})
test('theft seeing short-circuits hearing and hearing zero admits an unseen witness', () => {
  const f = fixture()
  f.run()
  assert.equal(
    f.events.some((e: any) => e[0] === 'hearing'),
    false,
  )
  const heard = fixture()
  heard.state.sight = 1
  assert.equal(heard.run().noticed, 1)
  assert.equal(heard.events.filter((e: any) => e[0] === 'hearing').length, 1)
  const hidden = fixture()
  hidden.state.sight = 4
  hidden.state.hearing = 1
  assert.equal(hidden.run().noticed, 0)
  assert.equal(
    hidden.events.some((e: any) => e[0] === 'script'),
    false,
  )
})
test('CatchingThief requires exactly native1 rather than any nonzero script result', () => {
  for (const value of [0, 2, -1]) {
    const f = fixture()
    f.state.script = value
    const result = f.run()
    assert.equal(result.noticed, 1)
    assert.equal(result.allowed, 0)
    assert.equal(result.attacks, 0)
  }
})
test('failed theft against a sleeping witness attacks without changing reaction', () => {
  const f = fixture()
  f.state.sleeping = true
  assert.equal(f.run(1).attacks, 1)
  assert.equal(
    f.events.some((e: any) => e[0] === 'adjust'),
    false,
  )
})
test('awake failed theft adjusts PC-leader reaction then checks packet threshold before warning eligibility', () => {
  const f = fixture()
  f.state.sourceType = 16
  f.state.reaction = 30
  f.state.callback = true
  assert.deepEqual(f.run(1), { visited: 1, noticed: 1, allowed: 1, attacks: 1, warnings: 1 })
  assert.deepEqual(
    f.events.filter((e: any) =>
      ['adjust', 'threshold', 'reaction', 'attack', 'canAct', 'callback', 'warn'].includes(e[0]),
    ),
    [
      ['adjust', 'guard', 'pc', -20],
      ['threshold', 'guard'],
      ['reaction', 'guard', 'pc'],
      ['attack', 'source', 'guard', 0, 0],
      ['canAct', 'guard'],
      ['callback'],
      ['canAct', 'guard'],
      ['warn', 'guard', 'source'],
    ],
  )
})
test('theft reaction above threshold warns without attack and repeats canAct only when the callback exists', () => {
  const f = fixture()
  f.state.callback = true
  assert.equal(f.run(1).warnings, 1)
  assert.equal(
    f.events.some((e: any) => e[0] === 'attack'),
    false,
  )
  const absent = fixture()
  absent.run(1)
  assert.equal(absent.events.filter((e: any) => e[0] === 'canAct').length, 1)
  const changed = fixture()
  changed.state.callback = true
  changed.state.can = [true, false]
  assert.equal(changed.run(1).warnings, 0)
  const unable = fixture()
  unable.state.can = [false]
  unable.run(1)
  assert.equal(
    unable.events.some((e: any) => e[0] === 'callback'),
    false,
  )
})
test('theft visitor cleanup survives a script fault and a swallowed fault cannot authorize later effects', () => {
  const f = fixture()
  f.host.catchingThief = () => {
    throw Error('owned script fault')
  }
  assert.throws(() => f.run(), /owned script fault/)
  assert.deepEqual(f.events.at(-1), ['cleanup'])
  const g = fixture()
  g.host.sightDistance = () => {
    throw undefined
  }
  g.host.guard = (body: () => unknown) => {
    try {
      return body()
    } catch {
      return { visited: 1 }
    }
  }
  let caught = false
  try {
    g.run()
  } catch (error) {
    caught = true
    assert.equal(error, undefined)
  }
  assert.equal(caught, true)
  assert.equal(
    g.events.some((e: any) => e[0] === 'attack'),
    false,
  )
})
test('theft rejects replayed or escaped visitors and accessor ports before they dispatch', () => {
  const f = fixture()
  f.host.withNearbyNpcs = (_c: any, _r: any, _m: any, visit: (ids: string[]) => void) => {
    visit([])
    visit([])
  }
  assert.throws(() => f.run(), /replay/)
  const g = fixture()
  let visitor: (ids: string[]) => void = () => {}
  g.host.withNearbyNpcs = (_c: any, _r: any, _m: any, visit: typeof visitor) => {
    visitor = visit
    visit([])
  }
  g.run()
  assert.throws(() => visitor(['guard']), /escape|replay/)
  const h = fixture()
  let calls = 0
  Object.defineProperty(h.host, 'name', {
    get() {
      calls++
      throw Error('getter')
    },
  })
  assert.throws(() => h.run(), /own port/)
  assert.equal(calls, 0)
})
