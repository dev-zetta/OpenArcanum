// SPDX-License-Identifier: GPL-3.0-or-later
// Native numeric control-flow ports only. These actors grant no Source query,
// relationship, current world, combat or movement authority.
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
        contents: "export * from './server/authority/OriginalNpcAgendaTargets';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'npc-target-kernel.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(source: string, filename: string): void
    }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
interface Actor {
  id: string
  type: number
  flags: number
  flags2: number
  name: number
  dead: boolean
  unconscious: boolean
  distance: bigint
  reason: number
  concealed: boolean
  state: 0 | 1 | 2 | 3
  target: Actor | null
  focus: Actor | null
}
function actor(id: string, change: Partial<Actor> = {}): Actor {
  return {
    id,
    type: 16,
    flags: 0,
    flags2: 0,
    name: 1,
    dead: false,
    unconscious: false,
    distance: 1n,
    reason: 0,
    concealed: false,
    state: 0,
    target: null,
    focus: null,
    ...change,
  }
}
function fixture(rows: Actor[] = []) {
  const observer = actor('observer'),
    trace: string[] = []
  let intelligence = 8,
    perception = 8
  const h: any = {
    actor: observer,
    objectFlags(a: Actor) {
      trace.push('object:' + a.id)
      return a.flags
    },
    critterFlags(a: Actor) {
      trace.push('critter:' + a.id)
      return a.concealed ? 1 : 0
    },
    critterFlags2(a: Actor) {
      trace.push('critter2:' + a.id)
      return a.flags2
    },
    name(a: Actor) {
      trace.push('name:' + a.id)
      return a.name
    },
    type(a: Actor) {
      trace.push('type:' + a.id)
      return a.type
    },
    dead(a: Actor) {
      trace.push('dead:' + a.id)
      return a.dead
    },
    unconscious(a: Actor) {
      trace.push('unconscious:' + a.id)
      return a.unconscious
    },
    stat(a: Actor, index: number) {
      trace.push('stat:' + a.id + ':' + index)
      return index === 4 ? intelligence : perception
    },
    leader(a: Actor) {
      trace.push('leader:' + a.id)
      return null
    },
    orderedRadius(radius: number, mask: number) {
      trace.push('query:' + radius + ':' + mask)
      return rows
    },
    distance(a: Actor, b: Actor) {
      trace.push('distance:' + b.id)
      return b.distance
    },
    hearing(a: Actor, b: Actor, ordinary: boolean) {
      trace.push('hear:' + b.id + ':' + ordinary)
      return 0
    },
    sight(a: Actor, b: Actor) {
      trace.push('sight:' + b.id)
      return 0
    },
    attackReason(a: Actor, b: Actor) {
      trace.push('reason:' + b.id)
      return b.reason
    },
    context(a: Actor) {
      trace.push('context:' + a.id)
      return { state: a.state, target: a.target }
    },
    combatFocus(a: Actor) {
      trace.push('focus:' + a.id)
      return a.focus
    },
    eligible(a: Actor, b: Actor | null) {
      trace.push('eligible:' + (b?.id ?? 'NULL'))
      return b !== null
    },
    protection(a: Actor, b: Actor) {
      trace.push('protection:' + b.id)
      return 0
    },
    socialClass(a: Actor) {
      trace.push('class:' + a.id)
      return 9
    },
    blockedByLeader(a: Actor, b: Actor, l: Actor | null) {
      trace.push('blocked:' + b.id)
      return false
    },
    face(a: Actor, b: Actor) {
      trace.push('face:' + b.id)
    },
  }
  return {
    observer,
    trace,
    h,
    intelligence(n: number) {
      intelligence = n
    },
    perception(n: number) {
      perception = n
    },
    run() {
      return api.findOriginalNpcAgendaTarget(h)
    },
  }
}
test('target scan preserves observer early gates and current clamped native radius', () => {
  const f = fixture()
  f.observer.flags = 0x400000
  assert.equal(f.run(), null)
  assert.deepEqual(f.trace, ['object:observer'])
  f.observer.flags = 0
  f.observer.flags2 = 0x200
  f.trace.length = 0
  assert.equal(f.run(), null)
  assert.deepEqual(f.trace, ['object:observer', 'critter2:observer'])
  f.observer.flags2 = 0
  f.observer.name = 6719
  f.trace.length = 0
  assert.equal(f.run(), null)
  assert.equal(
    f.trace.some(x => x.startsWith('query:')),
    false,
  )
  f.observer.name = 1
  f.perception(-8)
  f.trace.length = 0
  assert.equal(f.run(), null)
  assert.equal(f.trace.includes('query:1:98304'), true)
  f.perception(100)
  f.trace.length = 0
  assert.equal(f.run(), null)
  assert.equal(f.trace.includes('query:10:98304'), true)
})
test('target scan copies first50 before ranking and never reads a later accessor', () => {
  const rows = Array.from({ length: 50 }, (_, i) =>
    actor('row' + i, { reason: i === 0 ? 1 : 0, distance: BigInt(i + 1) }),
  )
  let calls = 0
  Object.defineProperty(rows, '50', {
    get() {
      calls++
      throw Error('later node')
    },
    enumerable: true,
  })
  const f = fixture(rows)
  assert.equal(f.run() === rows[0], true)
  assert.equal(calls, 0)
  assert.equal(f.trace.filter(x => x.startsWith('distance:')).length, 50)
})
test('target ranking is stable signed64 with unconscious wrapping and special low-INT zero rank', () => {
  const first = actor('first', { distance: 3n, reason: 1 }),
    tie = actor('tie', { distance: 3n, reason: 1 }),
    f = fixture([first, tie])
  assert.equal(f.run() === first, true)
  const unconscious = actor('wrapped', { distance: 0x7fffffffffffffffn, unconscious: true, reason: 1 }),
    g = fixture([first, unconscious])
  assert.equal(g.run() === unconscious, true)
  const special = actor('special', { name: 6719, distance: 100n, reason: 1 }),
    j = fixture([first, special])
  j.intelligence(4)
  assert.equal(j.run() === special, true)
  assert.equal(j.trace.includes('distance:special'), false)
  special.dead = true
  const k = fixture([first, special])
  k.intelligence(4)
  assert.equal(k.run() === first, true)
})
test('hearing precedes sight and hostility; successful hearing short-circuits sight', () => {
  const selected = actor('selected', { reason: 1 }),
    f = fixture([selected])
  assert.equal(f.run() === selected, true)
  assert.equal(f.trace.includes('sight:selected'), false)
  assert.ok(f.trace.indexOf('hear:selected:true') < f.trace.indexOf('reason:selected'))
  const g = fixture([selected])
  g.h.hearing = () => {
    g.trace.push('hear failed')
    return 2
  }
  g.h.sight = () => {
    g.trace.push('sight succeeded')
    return 0
  }
  assert.equal(g.run() === selected, true)
  assert.ok(g.trace.indexOf('hear failed') < g.trace.indexOf('sight succeeded'))
  assert.ok(g.trace.indexOf('sight succeeded') < g.trace.indexOf('reason:selected'))
})
test('NPC target eligibility is tested before context state and assist retains actual focus', () => {
  const focus = actor('focus'),
    npc = actor('npc', { target: focus }),
    f = fixture([npc])
  assert.equal(f.run(), null)
  assert.ok(f.trace.indexOf('context:npc') < f.trace.indexOf('eligible:focus'))
  assert.equal(f.trace.includes('protection:npc'), false)
  npc.state = 1
  const g = fixture([npc])
  g.h.protection = () => 1
  assert.equal(g.run() === focus, true)
  assert.equal(g.trace.includes('blocked:focus'), true)
  assert.equal(g.trace.includes('hear:focus:true'), true)
})
test('dead NPC combatFocus is independent of NPC context target and checked after failed perception', () => {
  const focus = actor('focus'),
    other = actor('other'),
    corpse = actor('corpse', { dead: true, target: other, focus }),
    f = fixture([corpse])
  f.h.hearing = (a: Actor, b: Actor) => {
    f.trace.push('hearing:' + b.id)
    return b === corpse ? 1 : 0
  }
  f.h.sight = (a: Actor, b: Actor) => {
    f.trace.push('sight:' + b.id)
    return 1
  }
  f.h.protection = () => 1
  assert.equal(f.run() === focus, true)
  assert.equal(f.trace.includes('context:corpse'), false)
  assert.ok(f.trace.indexOf('sight:corpse') < f.trace.indexOf('focus:corpse'))
  assert.equal(f.trace.includes('eligible:focus'), true)
  assert.equal(f.trace.includes('eligible:other'), false)
})
test('remembered concealed PC faces only after the complete scan returns no target', () => {
  const pc = actor('pc', { type: 15, concealed: true }),
    f = fixture([pc])
  assert.equal(f.run(), null)
  assert.equal(f.trace.at(-1), 'face:pc')
  assert.equal(f.trace.includes('hear:pc:false'), true)
  pc.reason = 1
  const g = fixture([pc])
  assert.equal(g.run() === pc, true)
  assert.equal(
    g.trace.some(x => x.startsWith('face:')),
    false,
  )
})
test('target kernel refuses Proxy/accessor rows and invalid native results without traps', () => {
  let calls = 0
  const proxy = new Proxy([], {
      get() {
        calls++
        throw Error('trap')
      },
    }),
    f = fixture()
  f.h.orderedRadius = () => proxy
  assert.throws(() => f.run(), /DATA/)
  assert.equal(calls, 0)
  const rows: Actor[] = []
  Object.defineProperty(rows, '0', {
    get() {
      calls++
      throw Error('getter')
    },
    enumerable: true,
  })
  const g = fixture(rows)
  assert.throws(() => g.run(), /DATA/)
  assert.equal(calls, 0)
  const npc = actor('npc'),
    h = fixture([npc])
  h.h.dead = () => Promise.resolve(false)
  assert.throws(() => h.run(), /boolean/)
  const j = fixture([npc])
  j.h.context = () => ({
    get state() {
      calls++
      return 0
    },
    target: null,
  })
  assert.throws(() => j.run(), /DATA/)
  assert.equal(calls, 0)
  const k = fixture([npc])
  k.h.hearing = () => NaN
  assert.throws(() => k.run(), /signed32/)
  const l = fixture()
  l.h.actor = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('observer trap')
      },
    },
  )
  assert.throws(() => l.run(), /non-Proxy/)
  assert.equal(calls, 0)
})
