// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric port tests only. A native kernel callback does not enroll a Source owner.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const nativeTypes = require('node:util').types as typeof import('node:util').types
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {default as Agenda,isOriginalNpcAgendaNativeCallback,isOriginalNpcAgendaNativeInvocation} from './server/authority/OriginalNpcAgenda'",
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
  contentIdentity: 'native-differential',
  objectId: 'numeric-actor',
  sourceIdentity: 'numeric-source',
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
      if (npcFlags !== before) throw Error('numeric flag chronology differs')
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
  assert.ok(p)
  p.preflightApply()
  p.apply()
  p.publish()
  p.discard()
}
function release(p: any) {
  p.preflightApply()
  p.apply()
  p.preflightRollback()
  p.rollback()
  p.discard()
}

test('immediate native AI runs the shared body without heartbeat proximity combat or recurring timer transitions', () => {
  const f = fixture(),
    before = f.kernel.snapshot()
  let active = false,
    callback: any
  const guard = f.host.guard
  f.host.guard = (body: () => unknown) => {
    callback = body
    active = api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, body)
    return guard(body)
  }
  for (const name of ['dead', 'combatActive', 'nearestDistance', 'heartbeat19', 'far'])
    f.host[name] = () => {
      throw Error('immediate AI reached event10-only ' + name)
    }
  assert.equal(f.kernel.runReactionNative(f.host), undefined)
  assert.equal(active, true)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, callback), false)
  assert.equal(f.kernel.snapshot() === before, true)
  assert.equal(f.flags(), 2)
  assert.deepEqual(f.events, [
    'current',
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
    'current',
  ])
  f.events.length = 0
  f.kernel.runReactionNative(f.host)
  assert.equal(f.kernel.snapshot() === before, true)
  assert.equal(
    f.events.some(x => x.startsWith('maintain')),
    false,
  )
})
test('immediate native AI preserves recovery consumable and admission short circuits and releases faults', () => {
  for (const branch of ['disabled', 'pre', 'post', 'recovery', 'consumables']) {
    const f = fixture(),
      before = f.kernel.snapshot()
    f.flags(2)
    if (branch === 'disabled') f.host.defaultAiEnabled = () => false
    else if (branch === 'pre') f.host.preEquipment = () => false
    else if (branch === 'post') f.host.postEquipment = () => false
    else f.host[branch] = () => true
    f.kernel.runReactionNative(f.host)
    assert.equal(f.kernel.snapshot() === before, true)
    assert.equal(f.events.includes('dispatch'), branch === 'recovery' || branch === 'consumables')
    assert.equal(f.events.includes('targets'), false)
  }
  const f = fixture(),
    before = f.kernel.snapshot()
  f.host.dispatch = () => {
    throw Error('late native reaction fault')
  }
  assert.throws(() => f.kernel.runReactionNative(f.host), /late native reaction fault/)
  assert.equal(f.kernel.snapshot() === before, true)
  assert.equal(f.flags(), 66)
  f.host.dispatch = () => {}
  f.kernel.runReactionNative(f.host)
  assert.equal(f.kernel.snapshot() === before, true)
  assert.equal(f.flags(), 2)
})
test('immediate native AI neither resurrects retired recurring timers nor consumes a future deadline', () => {
  const f = fixture()
  f.distance(31)
  f.host.far = () => 'retired'
  commit(f.kernel.prepareNative(250, f.host))
  const retired = f.kernel.snapshot()
  assert.equal(retired.nextDueGameMs, null)
  f.kernel.runReactionNative(f.host)
  assert.equal(f.kernel.snapshot() === retired, true)
  const n = fixture(),
    before = n.kernel.snapshot()
  n.kernel.runReactionNative(n.host)
  assert.equal(n.kernel.snapshot() === before, true)
  const tick = n.kernel.prepareNative(250, n.host)
  assert.ok(tick)
  commit(tick)
  assert.equal(n.kernel.snapshot().callbacks, 1)
})

test('heartbeat damage reaction suspends its actual native frame and preserves one recurring transition', () => {
  const f = fixture(),
    child = fixture(),
    before = f.kernel.snapshot()
  let childRuns = 0
  child.host.preEquipment = () => {
    childRuns++
    assert.equal(api.isOriginalNpcAgendaNativeInvocation(f.kernel, child.host), true)
    assert.equal(api.isOriginalNpcAgendaNativeInvocation(f.kernel, f.host), false)
    child.ctx.action = 3
    return true
  }
  f.host.heartbeat19 = () => {
    assert.equal(api.isOriginalNpcAgendaNativeInvocation(f.kernel, f.host), true)
    f.kernel.runReactionNative(child.host)
    assert.equal(api.isOriginalNpcAgendaNativeInvocation(f.kernel, f.host), true)
    assert.equal(f.ctx.action, 0)
    return false
  }
  const prepared = f.kernel.prepareNative(250, f.host)
  assert.equal(childRuns, 1)
  assert.equal(child.events.includes('heartbeat19'), false)
  assert.equal(f.events.includes('context'), false)
  assert.equal(api.isOriginalNpcAgendaNativeInvocation(f.kernel, f.host), false)
  assert.equal(api.isOriginalNpcAgendaNativeInvocation(f.kernel, child.host), false)
  release(prepared)
  assert.equal(f.kernel.snapshot() === before, true)
  commit(f.kernel.prepareNative(250, f.host))
  assert.equal(f.kernel.snapshot().callbacks, 1)
  assert.equal(f.kernel.snapshot().nextDueGameMs, 500)
})
test('cross-actor A B A native reactions restore every parent reservation without changing another timer', () => {
  const a = fixture(),
    b = fixture(),
    inner = fixture(),
    beforeB = b.kernel.snapshot()
  let innerCalls = 0
  inner.host.defaultAiEnabled = () => {
    innerCalls++
    return false
  }
  b.host.preEquipment = () => {
    a.kernel.runReactionNative(inner.host, b.kernel, b.host)
    assert.equal(api.isOriginalNpcAgendaNativeInvocation(b.kernel, b.host), true)
    return false
  }
  a.host.heartbeat19 = () => {
    b.kernel.runReactionNative(b.host, a.kernel, a.host)
    assert.equal(api.isOriginalNpcAgendaNativeInvocation(a.kernel, a.host), true)
    return false
  }
  commit(a.kernel.prepareNative(250, a.host))
  assert.equal(innerCalls, 1)
  assert.equal(a.kernel.snapshot().callbacks, 1)
  assert.equal(b.kernel.snapshot() === beforeB, true)
})
test('caught nested native reaction fault poisons the enclosing callback and releases its timer for retry', () => {
  const f = fixture(),
    child = fixture(),
    before = f.kernel.snapshot(),
    fault = Error('nested native damage failure')
  let caught = false
  child.host.dispatch = () => {
    throw fault
  }
  f.host.heartbeat19 = () => {
    try {
      f.kernel.runReactionNative(child.host)
    } catch (e) {
      assert.equal(e === fault, true)
      caught = true
    }
    return false
  }
  assert.throws(
    () => f.kernel.prepareNative(250, f.host),
    (e: unknown) => e === fault,
  )
  assert.equal(caught, true)
  assert.equal(f.kernel.snapshot() === before, true)
  f.host.heartbeat19 = () => false
  commit(f.kernel.prepareNative(250, f.host))
  assert.equal(f.kernel.snapshot().callbacks, 1)
})
test('guard-time and unrelated reserved frames cannot authorize a nested native reaction', () => {
  const f = fixture(),
    child = fixture()
  let denied = 0
  f.host.guard = (body: () => void) => {
    assert.equal(api.isOriginalNpcAgendaNativeInvocation(f.kernel, f.host), false)
    assert.throws(() => f.kernel.runReactionNative(child.host), /pending/)
    denied++
    return body()
  }
  f.host.heartbeat19 = () => false
  const pending = f.kernel.prepareNative(250, f.host)
  assert.equal(denied, 1)
  const other = fixture()
  other.host.heartbeat19 = () => {
    assert.throws(() => f.kernel.runReactionNative(child.host), /pending/)
    return false
  }
  commit(other.kernel.prepareNative(250, other.host))
  release(pending)
  assert.equal(f.kernel.snapshot().callbacks, 0)
})
test('independent reaction kernels do not inherit an enclosing world failure scope', () => {
  const a = fixture(),
    b = fixture(),
    beforeB = b.kernel.snapshot(),
    fault = Error('independent world reaction failure')
  b.host.dispatch = () => {
    throw fault
  }
  a.host.heartbeat19 = () => {
    assert.throws(
      () => b.kernel.runReactionNative(b.host),
      (e: unknown) => e === fault,
    )
    assert.equal(api.isOriginalNpcAgendaNativeInvocation(a.kernel, a.host), true)
    return false
  }
  commit(a.kernel.prepareNative(250, a.host))
  assert.equal(a.kernel.snapshot().callbacks, 1)
  assert.equal(b.kernel.snapshot() === beforeB, true)
})
test('explicit cross-kernel reaction parent shares the actual enclosing failure scope', () => {
  const a = fixture(),
    b = fixture(),
    beforeA = a.kernel.snapshot(),
    beforeB = b.kernel.snapshot(),
    fault = Error('same draft cross-actor reaction failure')
  b.host.dispatch = () => {
    throw fault
  }
  a.host.heartbeat19 = () => {
    assert.throws(
      () => b.kernel.runReactionNative(b.host, a.kernel, a.host),
      (e: unknown) => e === fault,
    )
    return false
  }
  assert.throws(
    () => a.kernel.prepareNative(250, a.host),
    (e: unknown) => e === fault,
  )
  assert.equal(a.kernel.snapshot() === beforeA, true)
  assert.equal(b.kernel.snapshot() === beforeB, true)
})
test('copied inactive and stale parent hosts grant no native reaction relationship', () => {
  const a = fixture(),
    b = fixture(),
    before = b.kernel.snapshot()
  assert.throws(() => b.kernel.runReactionNative(b.host, a.kernel, a.host), /actual running/)
  assert.equal(b.events.length, 0)
  a.host.heartbeat19 = () => {
    assert.throws(() => b.kernel.runReactionNative(b.host, a.kernel, { ...a.host }), /actual running/)
    assert.equal(b.events.length, 0)
    return false
  }
  commit(a.kernel.prepareNative(250, a.host))
  assert.throws(() => b.kernel.runReactionNative(b.host, a.kernel, a.host), /actual running/)
  assert.equal(b.kernel.snapshot() === before, true)
})

test('native and generic agenda drivers preserve port chronology timer flags and transaction rollback across native branches', () => {
  const scenarios: { name: string; configure: (f: ReturnType<typeof fixture>) => void }[] = [
    {
      name: 'all-fresh-flags-and-distance',
      configure(f) {
        f.host.maintain = () => {
          f.events.push('maintain:all')
          f.flags(0x240)
          f.distance(30)
        }
      },
    },
    {
      name: 'weapon-fresh-flags',
      configure(f) {
        f.flags(0x80)
        f.host.maintain = () => {
          f.events.push('maintain:weapon')
          f.flags(0xc0)
        }
      },
    },
    {
      name: 'no-equipment',
      configure(f) {
        f.flags(2)
      },
    },
    {
      name: 'SkipDefault',
      configure(f) {
        f.host.heartbeat19 = () => {
          f.events.push('skip')
          return false
        }
      },
    },
    {
      name: 'default-disabled',
      configure(f) {
        f.host.defaultAiEnabled = () => {
          f.events.push('default-disabled')
          return false
        }
      },
    },
    {
      name: 'pre-refusal',
      configure(f) {
        f.host.preEquipment = () => {
          f.events.push('pre-false')
          return false
        }
      },
    },
    {
      name: 'post-refusal',
      configure(f) {
        f.host.postEquipment = () => {
          f.events.push('post-false')
          return false
        }
      },
    },
    {
      name: 'recovery',
      configure(f) {
        f.host.recovery = () => {
          f.events.push('recovered')
          return true
        }
      },
    },
    {
      name: 'consumable',
      configure(f) {
        f.host.consumables = () => {
          f.events.push('consumed')
          return true
        }
      },
    },
    {
      name: 'dead-far',
      configure(f) {
        f.host.dead = () => {
          f.events.push('dead')
          return true
        }
        f.distance(30)
      },
    },
    {
      name: 'combat-far',
      configure(f) {
        f.host.combatActive = () => {
          f.events.push('combat')
          return true
        }
      },
    },
    {
      name: 'outside-retired',
      configure(f) {
        f.distance(31)
        f.host.far = () => {
          f.events.push('retired')
          return 'retired'
        }
      },
    },
  ]
  for (const scenario of scenarios) {
    const generic = fixture(),
      native = fixture()
    scenario.configure(generic)
    scenario.configure(native)
    const beforeGeneric = generic.kernel.snapshot(),
      beforeNative = native.kernel.snapshot(),
      a = generic.kernel.prepare(250, generic.host),
      b = native.kernel.prepareNative(250, native.host)
    assert.ok(a, scenario.name)
    assert.ok(b, scenario.name)
    assert.deepEqual(native.events, generic.events, scenario.name + ' port order')
    assert.equal(native.flags(), generic.flags(), scenario.name + ' fresh flags')
    assert.deepEqual(b.after, a.after, scenario.name + ' timer')
    release(a)
    release(b)
    assert.equal(generic.kernel.snapshot(), beforeGeneric, scenario.name + ' generic timer undo')
    assert.equal(native.kernel.snapshot(), beforeNative, scenario.name + ' native timer undo')
    commit(generic.kernel.prepare(250, generic.host))
    commit(native.kernel.prepareNative(250, native.host))
    assert.deepEqual(native.kernel.snapshot(), generic.kernel.snapshot(), scenario.name + ' retry')
  }
})

test('native callback identity is exact during the real guard and body and expires before prepared publication', () => {
  const f = fixture(),
    foreign = fixture(),
    seen: boolean[] = [],
    wrong = () => undefined
  let callback: (() => unknown) | null = null,
    inside = false
  assert.equal(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, wrong), false)
  f.host.guard = (body: () => unknown) => {
    callback = body
    seen.push(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, body))
    seen.push(api.isOriginalNpcAgendaNativeCallback(foreign.kernel, f.host, body))
    seen.push(api.isOriginalNpcAgendaNativeCallback(f.kernel, { ...f.host }, body))
    seen.push(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, wrong))
    const value = body()
    seen.push(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, body))
    return value
  }
  f.host.heartbeat19 = () => {
    inside = api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, callback)
    return false
  }
  const prepared = f.kernel.prepareNative(250, f.host)
  assert.deepEqual(seen, [true, false, false, false, false])
  assert.equal(inside, true)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, callback), false)
  commit(prepared)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, callback), false)
  let traps = 0
  const proxy = new Proxy(
      {},
      {
        get() {
          traps++
          throw Error('unreached predicate getter')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached predicate descriptor')
        },
      },
    ),
    revocable = Proxy.revocable({}, {})
  revocable.revoke()
  assert.equal(api.isOriginalNpcAgendaNativeCallback(proxy, f.host, callback), false)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(f.kernel, proxy, callback), false)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(revocable.proxy, f.host, callback), false)
  assert.equal(traps, 0)
  const generic = fixture()
  let genericAdmission = true
  generic.host.guard = (body: () => unknown) => {
    genericAdmission = api.isOriginalNpcAgendaNativeCallback(generic.kernel, generic.host, body)
    return body()
  }
  commit(generic.kernel.prepare(250, generic.host))
  assert.equal(genericAdmission, false)
})

test('native guard faults replay omission and reentry cannot publish a candidate or retain callback admission', () => {
  const f = fixture(),
    before = f.kernel.snapshot(),
    fault = Error('numeric native dispatch fault')
  let callback: (() => unknown) | null = null,
    guardCaught: unknown,
    faultAdmission = true
  f.host.dispatch = () => {
    throw fault
  }
  f.host.guard = (body: () => unknown) => {
    callback = body
    try {
      return body()
    } catch (error) {
      guardCaught = error
      faultAdmission = api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, body)
      return undefined
    }
  }
  assert.throws(
    () => f.kernel.prepareNative(250, f.host),
    (error: unknown) => error === fault,
  )
  assert.equal(guardCaught, fault)
  assert.equal(faultAdmission, false, 'the guard cannot reuse callback admission after catching its first fault')
  assert.equal(f.kernel.snapshot(), before)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, callback), false)
  f.host.guard = (body: () => unknown) => body()
  f.host.dispatch = () => {}
  commit(f.kernel.prepareNative(250, f.host))
  assert.equal(f.kernel.snapshot().callbacks, 1)
  const omitted = fixture()
  omitted.host.guard = () => undefined
  assert.throws(() => omitted.kernel.prepareNative(250, omitted.host), /omitted/)
  assert.equal(omitted.kernel.snapshot().callbacks, 0)
  const asynchronous = fixture()
  asynchronous.host.guard = (body: () => unknown) => {
    body()
    return Promise.resolve()
  }
  assert.throws(() => asynchronous.kernel.prepareNative(250, asynchronous.host), /synchronously/)
  assert.equal(asynchronous.kernel.snapshot().callbacks, 0)
  const replay = fixture()
  let replayError: unknown
  replay.host.guard = (body: () => unknown) => {
    body()
    try {
      body()
    } catch (error) {
      replayError = error
    }
  }
  assert.throws(
    () => replay.kernel.prepareNative(250, replay.host),
    (error: unknown) => error === replayError,
  )
  assert.equal(replay.kernel.snapshot().callbacks, 0)
  const closing = fixture(),
    closingFault = Error('numeric final current proof fault')
  let currentCalls = 0
  closing.host.assertCurrent = () => {
    if (++currentCalls === 2) throw closingFault
  }
  assert.throws(
    () => closing.kernel.prepareNative(250, closing.host),
    (error: unknown) => error === closingFault,
  )
  assert.equal(currentCalls, 2)
  assert.equal(closing.kernel.snapshot().callbacks, 0)
  closing.host.assertCurrent = () => {}
  commit(closing.kernel.prepareNative(250, closing.host))
  assert.equal(closing.kernel.snapshot().callbacks, 1)
  const nested = fixture()
  let refused = 0
  nested.host.heartbeat19 = () => {
    assert.throws(() => nested.kernel.prepareNative(250, nested.host), /pending/)
    refused++
    return false
  }
  commit(nested.kernel.prepareNative(250, nested.host))
  assert.equal(refused, 1)
  assert.equal(nested.kernel.snapshot().callbacks, 1)
})

test('native result validation rejects malformed async Proxy and accessor values without observing traps or then getters', () => {
  const malformed: { port: string; value: () => unknown }[] = [
    { port: 'dead', value: () => 0 },
    { port: 'readNpcFlags', value: () => -1 },
    { port: 'readNpcFlags', value: () => 0x100000000 },
    { port: 'nearestDistance', value: () => 0.5 },
    { port: 'maintain', value: () => false },
    { port: 'far', value: () => null },
    { port: 'heartbeat19', value: () => Promise.resolve(true) },
  ]
  for (const row of malformed) {
    const f = fixture(),
      before = f.kernel.snapshot(),
      original = f.host[row.port]
    if (row.port === 'far') f.distance(31)
    f.host[row.port] = row.value
    assert.throws(() => f.kernel.prepareNative(250, f.host), /native|synchronous|far/i)
    assert.equal(f.kernel.snapshot(), before, row.port)
    f.host[row.port] = original
    const retry = f.kernel.prepareNative(250, f.host)
    assert.ok(retry, row.port + ' retry')
    retry.discard()
  }
  let traps = 0,
    thenReads = 0
  const proxy = new Proxy(
      {},
      {
        get() {
          traps++
          throw Error('unreached result trap')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached result descriptor')
        },
      },
    ),
    getter = Object.defineProperty({}, 'then', {
      get() {
        thenReads++
        throw Error('unreached then getter')
      },
    })
  for (const value of [proxy, getter]) {
    const f = fixture()
    f.host.context = () => value
    assert.throws(() => f.kernel.prepareNative(250, f.host), /DATA|context|result|shape/)
    assert.equal(f.kernel.snapshot().callbacks, 0)
  }
  assert.equal(traps, 0)
  assert.equal(thenReads, 0)
  const bad = fixture()
  let getters = 0
  Object.defineProperty(bad.ctx, 'action', {
    get() {
      getters++
      return 0
    },
  })
  assert.throws(() => bad.kernel.prepareNative(250, bad.host), /DATA/)
  assert.equal(getters, 0)
  assert.equal(bad.events.includes('pre'), false)
})

test('native context remains mutable and is revalidated after every real decision before later handlers run', () => {
  const generic = fixture(),
    native = fixture()
  for (const f of [generic, native]) {
    f.flags(2)
    f.host.preEquipment = (ctx: any) => {
      ctx.spell = -2147483648
      ctx.category = 2147483647
      ctx.target = { low: 0xffffffff, high: 1 }
      return true
    }
    f.host.recovery = (ctx: any) => {
      ctx.action = 2
      ctx.state = 3
      return true
    }
    f.host.dispatch = (ctx: any) => {
      f.events.push('dispatch')
      assert.deepEqual(
        [ctx.action, ctx.state, ctx.spell, ctx.category, ctx.target],
        [2, 3, -2147483648, 2147483647, { low: 0xffffffff, high: 1 }],
      )
    }
  }
  const a = generic.kernel.prepare(250, generic.host),
    b = native.kernel.prepareNative(250, native.host)
  assert.deepEqual(b.after, a.after)
  assert.deepEqual(native.events, generic.events)
  commit(a)
  commit(b)
  const actor = fixture()
  actor.host.preEquipment = (ctx: any) => {
    ctx.actor = { low: 8, high: 9 }
    return true
  }
  assert.throws(() => actor.kernel.prepareNative(250, actor.host), /actor changed/)
  assert.equal(actor.events.includes('maintain:all'), false)
  assert.equal(actor.kernel.snapshot().callbacks, 0)
  const invalid = fixture()
  invalid.host.recovery = (ctx: any) => {
    ctx.state = 4
    return false
  }
  assert.throws(() => invalid.kernel.prepareNative(250, invalid.host), /context DWORD|state/)
  assert.equal(invalid.events.includes('consumables'), false)
  assert.equal(invalid.kernel.snapshot().callbacks, 0)
})

test('native continuation captures numeric and DATA intrinsics while the generic driver retains its original forwarding behavior', () => {
  const native = fixture(),
    generic = fixture(),
    counts = { number: 0, array: 0, create: 0, iterator: 0, proxy: 0 },
    apply = Reflect.apply,
    define = Object.defineProperty,
    number = Object.getOwnPropertyDescriptor(Number, 'isSafeInteger')!,
    array = Object.getOwnPropertyDescriptor(Array, 'isArray')!,
    create = Object.getOwnPropertyDescriptor(Object, 'create')!,
    iterator = Object.getOwnPropertyDescriptor(Array.prototype, Symbol.iterator)!,
    proxy = Object.getOwnPropertyDescriptor(nativeTypes, 'isProxy')!
  let nativeCounts: typeof counts | undefined, genericCounts: typeof counts | undefined, a: any, b: any
  define(Number, 'isSafeInteger', {
    ...number,
    value: function (value: unknown) {
      counts.number++
      return apply(number.value, Number, [value])
    },
  })
  define(Array, 'isArray', {
    ...array,
    value: function (value: unknown) {
      counts.array++
      return apply(array.value, Array, [value])
    },
  })
  define(Object, 'create', {
    ...create,
    value: function (...args: unknown[]) {
      counts.create++
      return apply(create.value, Object, args)
    },
  })
  define(Array.prototype, Symbol.iterator, {
    ...iterator,
    value: function (...args: unknown[]) {
      counts.iterator++
      return apply(iterator.value, this, args)
    },
  })
  define(nativeTypes, 'isProxy', {
    ...proxy,
    value: function (value: unknown) {
      counts.proxy++
      return apply(proxy.value, nativeTypes, [value])
    },
  })
  try {
    a = native.kernel.prepareNative(250, native.host)
    nativeCounts = { ...counts }
    counts.number = counts.array = counts.create = counts.iterator = counts.proxy = 0
    b = generic.kernel.prepare(250, generic.host)
    genericCounts = { ...counts }
  } finally {
    define(nativeTypes, 'isProxy', proxy)
    define(Array.prototype, Symbol.iterator, iterator)
    define(Object, 'create', create)
    define(Array, 'isArray', array)
    define(Number, 'isSafeInteger', number)
  }
  assert.deepEqual(nativeCounts, { number: 0, array: 0, create: 0, iterator: 0, proxy: 0 })
  assert.ok(genericCounts)
  assert.equal(
    Object.values(genericCounts).every(value => value > 0),
    true,
    'the original generic validators still reach every forwarded control hook',
  )
  assert.deepEqual(a.after, b.after)
  commit(a)
  commit(b)
})

test('native clock and pending lifecycle refusal occurs before unknown host fields can execute', () => {
  let traps = 0
  const host = new Proxy(
      {},
      {
        get() {
          traps++
          throw Error('unreached host field')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unreached host descriptor')
        },
      },
    ),
    f = fixture()
  assert.equal(f.kernel.prepareNative(249, host), null)
  assert.throws(() => f.kernel.prepareNative(NaN, host), /clock/)
  assert.equal(traps, 0)
  const prepared = f.kernel.prepareNative(250, f.host)
  assert.throws(() => f.kernel.prepareNative(250, host), /pending/)
  assert.equal(traps, 0)
  prepared.discard()
  f.kernel.dispose()
  assert.throws(() => f.kernel.prepareNative(250, host), /closed/)
  assert.equal(traps, 0)
  const getter = fixture()
  let reads = 0
  Object.defineProperty(getter.host, 'heartbeat19', {
    get() {
      reads++
      throw Error('unreached native host getter')
    },
  })
  assert.throws(() => getter.kernel.prepareNative(250, getter.host), /DATA|port/)
  assert.equal(reads, 0)
  assert.equal(getter.kernel.snapshot().callbacks, 0)
})

// V8 formats Error.stack lazily. This hook executes in the guard catch AFTER
// native validation, rather than pretending stackTraceLimit invokes a getter
// during construction. Construction-time poisoning remains a static invariant.
test('native malformed result is already poisoned before genuine lazy error-stack reentry and preserves its first fault', () => {
  const f = fixture(),
    before = f.kernel.snapshot(),
    originalGuard = f.host.guard,
    descriptor = Object.getOwnPropertyDescriptor(Error, 'prepareStackTrace'),
    define = Object.defineProperty
  let callback: (() => unknown) | null = null,
    fault: unknown,
    caught: unknown,
    hookError: unknown,
    reentryFault: unknown,
    formatted: unknown,
    hookCalls = 0,
    laterPorts = 0,
    admissionBefore: boolean | undefined,
    admissionAfter: boolean | undefined
  f.ctx.state = 4
  f.host.preEquipment = () => {
    laterPorts++
    return true
  }
  f.host.dispatch = () => {
    laterPorts++
  }
  f.host.guard = (body: () => unknown) => {
    callback = body
    try {
      return body()
    } catch (error) {
      fault = error
      formatted = (error as Error).stack
      return undefined
    }
  }
  define(Error, 'prepareStackTrace', {
    configurable: true,
    writable: true,
    value: (error: Error) => {
      hookCalls++
      hookError = error
      admissionBefore = api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, callback)
      try {
        callback!()
      } catch (reentered) {
        reentryFault = reentered
      }
      admissionAfter = api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, callback)
      return 'controlled native fault stack'
    },
  })
  try {
    try {
      f.kernel.prepareNative(250, f.host)
    } catch (error) {
      caught = error
    }
  } finally {
    if (descriptor) define(Error, 'prepareStackTrace', descriptor)
    else Reflect.deleteProperty(Error, 'prepareStackTrace')
  }
  assert.equal(hookCalls, 1, 'the real lazy stack formatter must execute')
  assert.equal(formatted, 'controlled native fault stack')
  assert.equal(admissionBefore, false, 'validation has already poisoned admission before the hook')
  assert.equal(admissionAfter, false, 'caught reentry cannot revive callback admission')
  assert.equal(hookError, fault)
  assert.equal(reentryFault, fault)
  assert.equal(caught, fault, 'the guard cannot swallow or replace the first malformed-result fault')
  assert.equal((caught as { code: string }).code, 'UNSUPPORTED_ORIGINAL_NPC_AGENDA')
  assert.match((caught as Error).message, /context DWORD/)
  assert.equal(laterPorts, 0, 'no later native decision may run after failed context validation')
  assert.equal(f.kernel.snapshot(), before)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(f.kernel, f.host, callback), false)
  f.ctx.state = 0
  f.host.guard = originalGuard
  commit(f.kernel.prepareNative(250, f.host))
  assert.equal(f.kernel.snapshot().callbacks, 1, 'a clean retry owns a fresh frame')
})

test('independent nested native kernels restore the outer validation frame after an inner first fault', () => {
  const outer = fixture(),
    inner = fixture(),
    beforeOuter = outer.kernel.snapshot(),
    beforeInner = inner.kernel.snapshot(),
    outerGuard = outer.host.guard,
    outerHeartbeat = outer.host.heartbeat19,
    innerGuard = inner.host.guard,
    innerDead = inner.host.dead
  let outerCallback: (() => unknown) | null = null,
    innerCallback: (() => unknown) | null = null,
    innerFault: unknown,
    innerCaught: unknown,
    outerFault: unknown,
    outerBefore = false,
    outerAfter = false,
    innerFaultAdmission = true,
    laterPorts = 0
  outer.host.guard = (body: () => unknown) => {
    outerCallback = body
    return body()
  }
  inner.host.guard = (body: () => unknown) => {
    innerCallback = body
    try {
      return body()
    } catch (error) {
      innerFault = error
      innerFaultAdmission = api.isOriginalNpcAgendaNativeCallback(inner.kernel, inner.host, body)
      throw error
    }
  }
  inner.host.dead = () => 0
  outer.host.heartbeat19 = () => {
    outerBefore = api.isOriginalNpcAgendaNativeCallback(outer.kernel, outer.host, outerCallback)
    try {
      inner.kernel.prepareNative(250, inner.host)
    } catch (error) {
      innerCaught = error
    }
    outerAfter = api.isOriginalNpcAgendaNativeCallback(outer.kernel, outer.host, outerCallback)
    outer.ctx.state = 4
    return true
  }
  outer.host.preEquipment = () => {
    laterPorts++
    return true
  }
  try {
    outer.kernel.prepareNative(250, outer.host)
  } catch (error) {
    outerFault = error
  }
  assert.equal(outerBefore, true)
  assert.equal(outerAfter, true, 'a caught independent inner failure must not poison the active outer callback')
  assert.equal(innerFaultAdmission, false)
  assert.equal(innerCaught, innerFault)
  assert.match((innerFault as Error).message, /native boolean port/)
  assert.notEqual(outerFault, innerFault, 'outer validation must not reuse the closed inner first fault')
  assert.equal((outerFault as { code: string }).code, 'UNSUPPORTED_ORIGINAL_NPC_AGENDA')
  assert.match((outerFault as Error).message, /context DWORD/)
  assert.equal(laterPorts, 0)
  assert.equal(outer.kernel.snapshot(), beforeOuter)
  assert.equal(inner.kernel.snapshot(), beforeInner)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(outer.kernel, outer.host, outerCallback), false)
  assert.equal(api.isOriginalNpcAgendaNativeCallback(inner.kernel, inner.host, innerCallback), false)
  outer.ctx.state = 0
  outer.host.guard = outerGuard
  outer.host.heartbeat19 = outerHeartbeat
  inner.host.guard = innerGuard
  inner.host.dead = innerDead
  commit(inner.kernel.prepareNative(250, inner.host))
  commit(outer.kernel.prepareNative(250, outer.host))
  assert.equal(inner.kernel.snapshot().callbacks, 1)
  assert.equal(outer.kernel.snapshot().callbacks, 1)
})
