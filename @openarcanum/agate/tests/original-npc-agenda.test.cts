// SPDX-License-Identifier: GPL-3.0-or-later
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
        contents:
          "export {default as Agenda,originalNpcAgendaDelay,processOriginalNpcAgendaStandpoint} from './server/authority/OriginalNpcAgenda'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
const definition = {
  profile: 'source-npc-event10-recurring-cold-v1',
  contentIdentity: 'actual-content',
  objectId: 'actor',
  sourceIdentity: 'original-source',
}
function fixture() {
  const kernel = new api.Agenda(definition, { clockGameMs: 0, nearestDistance: 0 }),
    events: string[] = [],
    actor = { low: 7, high: 9 },
    ctx = {
      actor,
      target: null,
      state: 0,
      action: 0,
      spell: 10000,
      category: -1,
      item: null,
      leader: null,
      targetMode: -1,
    }
  let npcFlags = 0x42,
    nearest: number | null = 0
  const host: any = {
    guard(body: () => unknown) {
      const flags = npcFlags
      try {
        return body()
      } catch (error) {
        npcFlags = flags
        throw error
      }
    },
    assertCurrent() {
      events.push('current')
    },
    dead() {
      events.push('dead')
      return false
    },
    combatActive() {
      events.push('combat')
      return false
    },
    nearestDistance() {
      events.push('distance')
      return nearest
    },
    heartbeat19() {
      events.push('heartbeat19')
      return true
    },
    defaultAiEnabled() {
      events.push('default-enabled')
      return true
    },
    context() {
      events.push('context')
      return ctx
    },
    preEquipment() {
      events.push('pre')
      return true
    },
    readNpcFlags() {
      events.push('flags')
      return npcFlags
    },
    maintain(kind: string) {
      events.push('maintain:' + kind)
    },
    writeNpcFlags(before: number, after: number) {
      events.push('write:' + before + ':' + after)
      assert.equal(npcFlags, before)
      npcFlags = after
    },
    postEquipment() {
      events.push('post')
      return true
    },
    recovery() {
      events.push('recovery')
      return false
    },
    consumables() {
      events.push('consumables')
      return false
    },
    targets() {
      events.push('targets')
    },
    dispatch() {
      events.push('dispatch')
    },
    far() {
      events.push('far')
      return 'reschedule'
    },
  }
  return {
    kernel,
    host,
    events,
    ctx,
    flags(value?: number) {
      if (value !== undefined) npcFlags = value
      return npcFlags
    },
    distance(value: number | null) {
      nearest = value
    },
  }
}
function commit(p: any) {
  p.preflightApply()
  p.apply()
  p.publish()
  p.discard()
}
function stand() {
  const calls: string[] = [],
    s = {
      asleep: false,
      object: 0,
      hours: [15, 15],
      map: 1,
      current: 1,
      location: { low: 2, high: 3 },
      target: { low: 8, high: 9 },
      npc: 2,
      leader: null as any,
      roll: 1,
      bed: null as any,
    }
  const host: any = {
    sleeping() {
      calls.push('sleep')
      return s.asleep
    },
    objectFlags() {
      calls.push('object')
      return s.object
    },
    leader() {
      calls.push('leader')
      return s.leader
    },
    hour() {
      calls.push('hour')
      return s.hours.shift() ?? 15
    },
    standpoint(kind: string) {
      calls.push(kind)
      return s.target
    },
    storedMap() {
      calls.push('map')
      return s.map
    },
    currentMap() {
      calls.push('current-map')
      return s.current
    },
    location() {
      calls.push('location')
      return s.location
    },
    readNpcFlags() {
      calls.push('flags')
      return s.npc
    },
    writeNpcFlags(b: number, a: number) {
      calls.push('flags:' + b + ':' + a)
      assert.equal(s.npc, b)
      s.npc = a
    },
    random(min: number, max: number) {
      calls.push('rng:' + min + ':' + max)
      return s.roll
    },
    bed() {
      calls.push('bed')
      return s.bed
    },
    assignBed(b: any) {
      calls.push('assign:' + b.low + ':' + b.high)
    },
    wake() {
      calls.push('wake')
    },
    wander(kind: string, at: any, radius: number) {
      calls.push(kind + ':' + radius)
      assert.deepEqual(at, s.target)
    },
    requestMoveNear(at: any, operand: number) {
      calls.push('request:' + operand)
      assert.deepEqual(at, s.target)
    },
  }
  return { s, calls, host }
}
test('cold recurring enrollment uses all native distance delays without FirstHeartbeat or random jitter', () => {
  for (let d = 0; d <= 30; d++) {
    const k = new api.Agenda(definition, { clockGameMs: 123, nearestDistance: d })
    assert.equal(k.snapshot().nextDueGameMs, 123 + 250 + Math.trunc((d * 4750) / 30))
    k.dispose()
  }
  for (const d of [null, -1, 31, Number.MAX_SAFE_INTEGER]) assert.equal(api.originalNpcAgendaDelay(d), 5000)
  assert.throws(() => api.originalNpcAgendaDelay(1.5), /distance/)
})
test('real ordered recurring callback uses fresh post-hook distance and generic flags', () => {
  const f = fixture()
  f.host.heartbeat19 = () => {
    f.events.push('heartbeat19')
    f.distance(30)
    return true
  }
  commit(f.kernel.prepare(250, f.host))
  assert.deepEqual(f.events, [
    'current',
    'dead',
    'combat',
    'distance',
    'heartbeat19',
    'flags',
    'default-enabled',
    'context',
    'pre',
    'flags',
    'maintain:all',
    'flags',
    'write:66:2',
    'post',
    'recovery',
    'consumables',
    'targets',
    'dispatch',
    'distance',
    'current',
  ])
  assert.equal(f.flags(), 2)
  assert.deepEqual(
    [f.kernel.snapshot().clockGameMs, f.kernel.snapshot().nextDueGameMs, f.kernel.snapshot().callbacks],
    [250, 5250, 1],
  )
  assert.equal(f.kernel.prepare(5249, f.host), null)
})
test('SkipDefault reschedules once without physical decisions or initial relocation', () => {
  const f = fixture()
  f.host.heartbeat19 = () => {
    f.events.push('skip')
    return false
  }
  commit(f.kernel.prepare(8000, f.host))
  assert.deepEqual(f.events, ['current', 'dead', 'combat', 'distance', 'skip', 'distance', 'current'])
  assert.equal(f.kernel.snapshot().nextDueGameMs, 8250)
  assert.equal(f.kernel.snapshot().callbacks, 1)
})
test('native combat gate precedes Heartbeat while the distinct default-AI gate follows it', () => {
  const f = fixture()
  f.host.combatActive = () => {
    f.events.push('combat')
    return true
  }
  commit(f.kernel.prepare(250, f.host))
  assert.deepEqual(f.events, ['current', 'dead', 'combat', 'far', 'distance', 'current'])
  const g = fixture()
  g.host.defaultAiEnabled = () => {
    g.events.push('default-disabled')
    return false
  }
  commit(g.kernel.prepare(250, g.host))
  assert.deepEqual(g.events, [
    'current',
    'dead',
    'combat',
    'distance',
    'heartbeat19',
    'flags',
    'default-disabled',
    'distance',
    'current',
  ])
  assert.equal(g.events.includes('context'), false)
})
test('equipment clears only native masks from the actual fresh chronological flags', () => {
  const f = fixture()
  f.host.maintain = (kind: string) => {
    assert.equal(kind, 'all')
    f.flags(0x240)
  }
  commit(f.kernel.prepare(250, f.host))
  assert.equal(f.flags(), 0x200)
  const g = fixture()
  g.flags(0x80)
  g.host.maintain = (kind: string) => {
    assert.equal(kind, 'weapon')
    g.flags(0xc0)
  }
  commit(g.kernel.prepare(250, g.host))
  assert.equal(g.flags(), 0x40)
})
test('actual recovery and consumable decisions short-circuit target selection but still dispatch', () => {
  for (const selected of ['recovery', 'consumables']) {
    const f = fixture()
    f.flags(2)
    f.host[selected] = (ctx: any) => {
      f.events.push(selected)
      ctx.action = 3
      return true
    }
    f.host.dispatch = (ctx: any) => {
      f.events.push('dispatch')
      assert.equal(ctx.action, 3)
    }
    commit(f.kernel.prepare(250, f.host))
    assert.equal(f.events.includes('targets'), false)
    assert.equal(f.events.includes('dispatch'), true)
    if (selected === 'recovery') assert.equal(f.events.includes('consumables'), false)
  }
})
test('pre and post maintenance gate refusals preserve native callback order and recurring deadline', () => {
  const f = fixture()
  f.host.preEquipment = () => false
  commit(f.kernel.prepare(250, f.host))
  assert.equal(f.events.includes('maintain:all'), false)
  assert.equal(f.events.includes('post'), false)
  const g = fixture()
  g.host.postEquipment = () => false
  commit(g.kernel.prepare(250, g.host))
  assert.equal(g.events.includes('maintain:all'), true)
  assert.equal(g.events.includes('recovery'), false)
  assert.equal(g.kernel.snapshot().callbacks, 1)
})
test('far dead and retired branches are real host operations with no fake near heartbeat', () => {
  const f = fixture()
  f.host.dead = () => true
  f.distance(30)
  commit(f.kernel.prepare(250, f.host))
  assert.deepEqual(f.events, ['current', 'far', 'distance', 'current'])
  assert.equal(f.kernel.snapshot().nextDueGameMs, 5250)
  const g = fixture()
  g.distance(31)
  g.host.far = () => {
    g.events.push('retire')
    return 'retired'
  }
  commit(g.kernel.prepare(250, g.host))
  assert.equal(g.kernel.snapshot().nextDueGameMs, null)
  assert.equal(g.kernel.prepare(9000, g.host), null)
})
test('late real port faults leave the timer uncommitted and release it for guarded retry', () => {
  const f = fixture(),
    before = f.kernel.snapshot(),
    fault = new Error('actual dispatch fault')
  f.host.dispatch = () => {
    throw fault
  }
  assert.throws(
    () => f.kernel.prepare(250, f.host),
    (error: unknown) => error === fault,
  )
  assert.equal(f.kernel.snapshot(), before)
  assert.equal(f.flags(), 66)
  f.host.dispatch = () => {}
  const p = f.kernel.prepare(250, f.host)
  p.preflightApply()
  p.apply()
  p.preflightRollback()
  p.rollback()
  p.discard()
  assert.equal(f.kernel.snapshot(), before)
  commit(f.kernel.prepare(250, f.host))
  assert.equal(f.kernel.snapshot().callbacks, 1)
})
test('async guard omission replay and native reentrancy never publish a timer candidate', () => {
  const f = fixture(),
    before = f.kernel.snapshot()
  f.host.heartbeat19 = () => Promise.resolve(true)
  assert.throws(() => f.kernel.prepare(250, f.host), /synchronously/)
  assert.equal(f.kernel.snapshot(), before)
  const g = fixture()
  g.host.guard = () => {}
  assert.throws(() => g.kernel.prepare(250, g.host), /omitted/)
  assert.equal(g.kernel.snapshot().callbacks, 0)
  const h = fixture()
  h.host.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(() => h.kernel.prepare(250, h.host), /replay/)
  assert.equal(h.kernel.snapshot().callbacks, 0)
  const i = fixture()
  i.host.heartbeat19 = () => {
    assert.throws(() => i.kernel.prepare(250, i.host), /pending/)
    return true
  }
  commit(i.kernel.prepare(250, i.host))
})
test('unknown getter Proxy and mutable actor context are refused before later ports', () => {
  const f = fixture()
  let getters = 0
  Object.defineProperty(f.ctx, 'state', {
    get() {
      getters++
      return 0
    },
  })
  assert.throws(() => f.kernel.prepare(250, f.host), /own DATA/)
  assert.equal(getters, 0)
  assert.equal(f.events.includes('pre'), false)
  const g = fixture()
  let traps = 0
  g.host.context = () =>
    new Proxy(g.ctx, {
      get() {
        traps++
        throw Error('proxy trap')
      },
    })
  assert.throws(() => g.kernel.prepare(250, g.host), /own DATA/)
  assert.equal(traps, 0)
  const h = fixture()
  h.host.readNpcFlags = () => {
    if (h.events.includes('pre')) h.ctx.actor = { low: 8, high: 9 }
    return 66
  }
  assert.throws(() => h.kernel.prepare(250, h.host), /actor changed/)
  assert.equal(h.events.includes('maintain:all'), false)
})
test('standpoint day ends at21 and boundary RNG is independent of native move-near operand', () => {
  const f = stand()
  f.s.hours = [20, 20]
  assert.equal(api.processOriginalNpcAgendaStandpoint(f.host), true)
  assert.equal(f.calls.includes('day'), true)
  assert.equal(f.calls.at(-1), 'request:1')
  const g = stand()
  g.s.hours = [21, 21]
  g.s.roll = 2
  assert.equal(api.processOriginalNpcAgendaStandpoint(g.host), false)
  assert.deepEqual(g.calls, ['sleep', 'object', 'leader', 'hour', 'night', 'map', 'current-map', 'hour', 'rng:1:1000'])
  const h = stand()
  h.s.hours = [6, 6]
  h.s.roll = 1
  assert.equal(api.processOriginalNpcAgendaStandpoint(h.host), true)
  assert.equal(h.calls.at(-1), 'request:1')
})
test('standpoint admission sets bed before lookup only when near and clears it before a real away request', () => {
  const f = stand()
  f.s.location = { low: 8, high: 8 }
  f.s.bed = { low: 5, high: 6 }
  assert.equal(api.processOriginalNpcAgendaStandpoint(f.host), false)
  assert.deepEqual(f.calls.slice(-4), ['flags', 'flags:2:514', 'bed', 'assign:5:6'])
  assert.equal(f.s.npc, 0x202)
  const g = stand()
  g.s.npc = 0x202
  assert.equal(api.processOriginalNpcAgendaStandpoint(g.host), true)
  assert.deepEqual(g.calls.slice(-2), ['flags:514:2', 'request:1'])
})
test('standpoint native awake Off leader map sleeping and wander branches retain reached effects', () => {
  const f = stand()
  f.s.object = 2
  assert.equal(api.processOriginalNpcAgendaStandpoint(f.host), false)
  assert.deepEqual(f.calls, ['sleep', 'object'])
  const g = stand()
  g.s.leader = { low: 1, high: 1 }
  assert.equal(api.processOriginalNpcAgendaStandpoint(g.host), false)
  assert.deepEqual(g.calls, ['sleep', 'object', 'leader'])
  const h = stand()
  h.s.current = 2
  assert.equal(api.processOriginalNpcAgendaStandpoint(h.host), false)
  assert.equal(h.calls.includes('location'), false)
  const i = stand()
  i.s.asleep = true
  assert.equal(api.processOriginalNpcAgendaStandpoint(i.host), true)
  assert.equal(i.calls.at(-1), 'wake')
  assert.equal(i.calls.includes('object'), false)
  const j = stand()
  j.s.location = { low: 4, high: 5 }
  j.s.npc = 0x1002
  assert.equal(api.processOriginalNpcAgendaStandpoint(j.host), true)
  assert.equal(j.calls.at(-1), 'wander:4')
  assert.equal(j.calls.includes('request:1'), false)
})
test('standpoint captures native LOCATION values before later ports can alter their DTO', () => {
  const f = stand()
  f.host.readNpcFlags = () => {
    f.s.target.low = 2
    f.s.target.high = 3
    return 2
  }
  let actual: any
  f.host.requestMoveNear = (at: any, operand: number) => {
    actual = at
    assert.equal(operand, 1)
  }
  assert.equal(api.processOriginalNpcAgendaStandpoint(f.host), true)
  assert.deepEqual(actual, { low: 8, high: 9 })
})
test('checkpoint restore preserves exact recurring state without replaying initial or gameplay ports', () => {
  const f = fixture()
  commit(f.kernel.prepare(250, f.host))
  const image = f.kernel.snapshot(),
    g = fixture()
  assert.throws(() => g.kernel.validateCheckpoint({ ...image, sourceIdentity: 'other' }, 250), /binding/)
  assert.throws(() => g.kernel.validateCheckpoint({ ...image, nextDueGameMs: 501 }, 250), /deadline/)
  assert.throws(() => g.kernel.validateCheckpoint(image, 249), /counters/)
  commit(g.kernel.prepareRestore(image, 250))
  assert.deepEqual(g.kernel.snapshot(), image)
  assert.equal(g.kernel.prepare(499, g.host), null)
  assert.deepEqual(g.events, [])
  commit(g.kernel.prepare(500, g.host))
  assert.equal(g.kernel.snapshot().callbacks, 2)
})
