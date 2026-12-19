// SPDX-License-Identifier: GPL-3.0-or-later
// Owned pure scheduler semantics. No Source admission, world callback or runtime
// timing claim is conferred by these detached allocation/event keys.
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
          "export {default as Scheduler} from './server/authority/OriginalAnimationScheduler'; export * from './server/authority/OriginalAnimationScheduler'",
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
type Scheduler = import('../src/server/authority/OriginalAnimationScheduler').default
type Plan = import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationSchedulerPlan
type Key = import('../src/server/authority/OriginalAnimationScheduler').OriginalAnimationCellKey
type Receipt = import('../src/server/authority/OriginalAnimationScheduler').PreparedOriginalAnimationScheduler
const reject = (body: () => unknown) =>
  assert.throws(body, (e: any) => e?.code === 'UNSUPPORTED_ORIGINAL_ANIMATION_SCHEDULER')
function commit(r: Receipt) {
  r.preflightApply()
  r.apply()
  r.publish()
  r.discard()
}
function change(s: Scheduler, body: (p: Plan) => void) {
  const p = s.begin()
  try {
    body(p)
    commit(p.seal())
  } catch (e) {
    p.discard()
    throw e
  }
}
function seed() {
  const s: Scheduler = new api.Scheduler()
  let a!: Key, b!: Key, c!: Key
  change(s, p => {
    a = p.allocate('spell', 'actor:a')!
    b = p.allocate('turn', 'actor:b')!
    c = p.allocate('run', 'actor:c')!
  })
  return { s, a, b, c }
}
function drain(p: Plan, ids: number[]) {
  for (;;) {
    const d = p.peekDue()
    if (!d) break
    ids.push(d.eventId)
    const selected = p.takeDue(d.eventId)
    p.finishEvent(selected.key)
  }
  p.finishPump()
}

test('PC movement retains its physical path bank and deadline through undo and detached scheduler restoration', () => {
  const s: Scheduler = new api.Scheduler()
  let key!: Key
  change(s, p => {
    key = p.allocate('pc-move', 'pc')!
    const scratch = structuredClone(p.readScratch(key))
    scratch.path.flags = 4
    scratch.path.directions[199] = 7
    scratch.path.ownerDepth = 1
    scratch.path.from = { low: 18, high: 27 }
    scratch.path.target = { low: 19, high: 28 }
    scratch.frameIntervalMs = 80
    p.stageScratch(key, scratch)
    p.schedule(key, 640)
  })
  const saved = s.snapshot(),
    candidate = s.begin(),
    scratch = structuredClone(candidate.readScratch(key))
  scratch.path.flags |= 8
  scratch.path.target = { low: 20, high: 29 }
  candidate.stageScratch(key, scratch)
  candidate.cancelEvents(key)
  candidate.schedule(key, 720)
  const receipt = candidate.seal()
  receipt.preflightApply()
  receipt.apply()
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(s.snapshot(), saved)
  assert.equal(s.cells()[0]!.key === key, true)
  assert.equal(s.cells()[0]!.lane, 'pc-move')
  assert.equal(s.peekDue(), null)
  const restored: Scheduler = new api.Scheduler()
  commit(restored.prepareRestore(saved))
  assert.deepEqual(restored.snapshot(), saved)
  const p = restored.begin()
  reject(() => p.readScratch(key))
  const own = p.cells()[0]!,
    path = p.readScratch(own.key).path
  assert.equal(own.lane, 'pc-move')
  assert.deepEqual(
    [path.flags, path.ownerDepth, path.directions[199], path.target.low, path.target.high],
    [4, 1, 7, 19, 28],
  )
  p.discard()
  s.dispose()
  restored.dispose()
})

test('item-use shares physical allocation history and native ordering but abandoned keys never acquire membership', () => {
  const s: Scheduler = new api.Scheduler(),
    base = s.snapshot(),
    abandoned = s.begin(),
    old = abandoned.allocate('item-use', 'pc')!
  abandoned.schedule(old, 5)
  const rollback = abandoned.seal()
  rollback.apply()
  rollback.rollback()
  rollback.discard()
  assert.deepEqual(s.snapshot(), base)
  let key!: Key
  change(s, p => {
    reject(() => p.cell(old))
    key = p.allocate('item-use', 'pc')!
    assert.equal(p.cell(key).slot, 0)
    assert.equal(key === old, false)
    p.schedule(key, 5)
    p.advanceClock(5, false)
  })
  const order: number[] = []
  change(s, p => {
    p.beginPump()
    assert.equal(p.peekDue()!.key === key, true)
    assert.equal(p.peekDue()!.lane, 'item-use')
    drain(p, order)
    p.release(key)
  })
  assert.equal(order.length, 1)
  assert.equal(s.snapshot().consumed, 1)
  assert.equal(s.cells().length, 0)
  s.dispose()
})

test('physical path history follows its slot through other lanes and restores after transactional undo', () => {
  const s: Scheduler = new api.Scheduler()
  let old!: Key
  change(s, p => {
    old = p.allocate('run', 'first')!
    const scratch = structuredClone(p.readScratch(old))
    scratch.path.flags = 9
    scratch.path.directions[199] = 7
    scratch.path.index = 11
    scratch.path.count = 17
    scratch.path.ownerDepth = 3
    scratch.path.maximumSteps = 42
    scratch.path.maximumLimit = 183
    scratch.path.from = { low: 12, high: 34 }
    scratch.extraTarget = { low: 56, high: 78 }
    scratch.frameIntervalMs = 88
    p.stageScratch(old, scratch)
    p.release(old)
  })
  const saved = s.snapshot()
  assert.deepEqual(
    [
      saved.physicalScratch[0]!.path.flags,
      saved.physicalScratch[0]!.path.directions[199],
      saved.physicalScratch[1]!.path.directions[199],
    ],
    [1, 7, 0],
  )
  const q = s.begin(),
    spell = q.allocate('spell', 'occupier')!,
    other = q.allocate('run', 'second')!
  assert.deepEqual([q.cell(spell).slot, q.cell(other).slot, q.readScratch(other).path.index], [0, 1, 0])
  reject(() => q.stageScratch(spell, q.readScratch(spell)))
  q.release(spell)
  const reused = q.allocate('run', 'third')!,
    scratch = q.readScratch(reused)
  assert.deepEqual(
    [
      q.cell(reused).slot,
      scratch.path.ownerDepth,
      scratch.path.maximumSteps,
      scratch.path.index,
      scratch.path.count,
      scratch.path.maximumLimit,
      scratch.path.directions[199],
      scratch.frameIntervalMs,
    ],
    [0, -1, 0, 11, 17, 183, 7, 88],
  )
  assert.deepEqual(scratch.extraTarget, { low: 56, high: 78 })
  const receipt = q.seal()
  assert.equal(receipt.view.physicalScratch[0]!.path.index, 11)
  receipt.apply()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(s.snapshot(), saved)
  const restored = s.prepareRestore(saved)
  commit(restored)
  assert.deepEqual(s.readView(), saved)
  const r = s.begin()
  reject(() => r.readScratch(old))
  r.discard()
  s.dispose()
})

test('physical scratch import validates all bytes and refuses accessors without changing committed history', () => {
  const s: Scheduler = new api.Scheduler(),
    saved = s.snapshot()
  let reads = 0
  for (const mutate of [
    (v: any) => v.physicalScratch.pop(),
    (v: any) => v.physicalScratch[0].path.directions.pop(),
    (v: any) => (v.physicalScratch[0].path.directions[199] = 256),
    (v: any) => (v.physicalScratch[0].path.capacity = 201),
    (v: any) => (v.physicalScratch[0].extraTarget = { low: 0, high: 0 }),
    (v: any) =>
      Object.defineProperty(v.physicalScratch[0].path, 'count', {
        get() {
          reads++
          return 0
        },
        enumerable: true,
      }),
  ]) {
    const malformed = structuredClone(saved)
    mutate(malformed)
    reject(() => s.prepareRestore(malformed))
    assert.deepEqual(s.snapshot(), saved)
  }
  assert.equal(reads, 0)
  s.dispose()
})

test('one physical216 pool admits all lanes, retains inert cells and reuses only a released generation', () => {
  const s: Scheduler = new api.Scheduler(),
    p = s.begin(),
    keys: Key[] = []
  for (let i = 0; i < 216; i++)
    keys.push(p.allocate((['spell', 'turn', 'run'] as const)[i % 3]!, i % 2 ? 'actor:b' : 'actor:a')!)
  assert.equal(p.allocate('turn', 'capacity-refusal'), null)
  assert.equal(p.cells().length, 216)
  assert.deepEqual(
    p.cells().map(c => c.slot),
    Array.from({ length: 216 }, (_, i) => i),
  )
  assert.equal(p.cells('actor:a').length, 108)
  assert.deepEqual(p.view().main, [], 'an occupied cell needs no fabricated deadline')
  p.release(keys[7]!)
  reject(() => p.cell(keys[7]!))
  const next = p.allocate('spell', 'replacement')!
  assert.deepEqual([p.cell(next).slot, p.cell(next).generation, p.cell(next).allocationSerial], [7, 2, 216])
  assert.equal(next === keys[7], false)
  reject(() => p.cell({ ...next }))
  const foreign: Scheduler = new api.Scheduler(),
    other = foreign.begin(),
    otherKey = other.allocate('run', 'replacement')!
  reject(() => p.cell(otherKey))
  other.discard()
  commit(p.seal())
  assert.equal(s.cells().length, 216)
  assert.equal(s.snapshot().nextAllocationSerial, 217)
  reject(() => p.allocate('run', 'sealed'))
  assert.equal(s.cells()[7]!.key === next, true)
})

test('idle MAIN insertion is before equal deadlines across lanes, with no event-id sorting on dispatch', () => {
  const { s, a, b, c } = seed()
  let first = 0,
    second = 0,
    third = 0
  change(s, p => {
    first = p.schedule(a, 40)
    second = p.schedule(b, 40)
    third = p.schedule(c, 40)
    p.advanceClock(5, false)
  })
  const selected: number[] = []
  change(s, p => {
    p.beginPump()
    drain(p, selected)
  })
  assert.deepEqual(selected, [third, second, first])
  assert.deepEqual([s.snapshot().scheduled, s.snapshot().consumed, s.snapshot().cancelled], [3, 3, 0])
  assert.equal(s.cells().length, 3, 'completed events do not silently release inert allocations')
})

test('PENDING double inversion preserves new equal-time FIFO ahead of old MAIN ties and forced immediate is eligible now', () => {
  const { s, a, b, c } = seed()
  let head = 0,
    old = 0,
    newA = 0,
    newB = 0,
    immediate = 0
  change(s, p => {
    old = p.schedule(a, 80)
    head = p.schedule(a, 40)
    p.advanceClock(5, false)
  })
  change(s, p => {
    p.beginPump()
    p.takeDue(head)
    newA = p.schedule(b, 80)
    newB = p.schedule(c, 80)
    immediate = p.schedule(c, 40, 'immediate')
    assert.deepEqual(
      p.view().pending.map(e => e.eventId),
      [newB, newA],
    )
    assert.equal(p.peekDue()!.eventId, head, 'in-flight callback stays exclusive')
    p.finishEvent(a)
    assert.equal(p.peekDue()!.eventId, immediate)
    p.takeDue(immediate)
    p.finishEvent(c)
    assert.equal(p.peekDue(), null)
    p.finishPump()
  })
  assert.deepEqual(
    s.snapshot().main.map(e => e.eventId),
    [newA, newB, old],
  )
  const order: number[] = []
  change(s, p => {
    p.advanceClock(5, false)
    p.beginPump()
    drain(p, order)
  })
  assert.deepEqual(order, [newA, newB, old])
  assert.deepEqual([s.snapshot().scheduled, s.snapshot().consumed], [5, 5])
})

test('ordinary callback due-now insertion remains pending until this pump ends and a new pump begins', () => {
  const { s, a, b } = seed()
  let first = 0,
    pending = 0
  change(s, p => {
    first = p.schedule(a, 0)
    p.beginPump()
    p.takeDue(first)
    pending = p.schedule(b, 0)
    p.finishEvent(a)
    assert.equal(p.peekDue(), null)
    assert.deepEqual(
      p.view().pending.map(e => e.eventId),
      [pending],
    )
    reject(() => p.snapshot())
    p.finishPump()
  })
  assert.equal(s.peekDue()!.eventId, pending)
  assert.equal(s.snapshot().phase, 'idle')
  const order: number[] = []
  change(s, p => {
    p.beginPump()
    drain(p, order)
  })
  assert.deepEqual(order, [pending])
})

test('one in-flight event survives intermediate commits, cancellation excludes it and release waits for finish', () => {
  const { s, a, b } = seed()
  let first = 0,
    queued = 0
  change(s, p => {
    queued = p.schedule(a, 80)
    first = p.schedule(a, 0)
    p.beginPump()
    p.takeDue(first)
  })
  assert.deepEqual([s.peekDue()!.eventId, s.peekDue()!.continuation], [first, true])
  reject(() => s.snapshot())
  const p = s.begin()
  reject(() => p.beginPump())
  reject(() => p.advanceClock(1, false))
  reject(() => p.takeDue(queued))
  reject(() => p.release(a))
  reject(() => p.finishEvent(b))
  reject(() => p.finishPump())
  assert.equal(p.takeDue(first).continuation, true)
  assert.equal(p.cancelEvents(a), 1)
  assert.equal(p.view().inFlight!.eventId, first)
  p.finishEvent(a)
  p.release(a)
  p.finishPump()
  commit(p.seal())
  assert.deepEqual(
    [s.snapshot().scheduled, s.snapshot().consumed, s.snapshot().cancelled, s.snapshot().main.length],
    [2, 1, 1, 0],
  )
  assert.equal(
    s.cells().some(c => c.key === a),
    false,
  )
})

test('cancellation covers MAIN and PENDING for the exact allocation, without removing another actor event', () => {
  const { s, a, b } = seed()
  let head = 0,
    other = 0
  change(s, p => {
    p.schedule(a, 90)
    head = p.schedule(b, 0)
    other = p.schedule(b, 100)
    p.beginPump()
    p.takeDue(head)
    p.schedule(a, 80)
    p.schedule(a, 70)
    assert.equal(p.cancelEvents(a), 3)
    assert.deepEqual(
      p.view().main.map(e => e.eventId),
      [other],
    )
    assert.equal(p.view().pending.length, 0)
    p.release(a)
    p.finishEvent(b)
    p.finishPump()
  })
  assert.deepEqual([s.snapshot().scheduled, s.snapshot().consumed, s.snapshot().cancelled], [5, 1, 3])
  assert.equal(s.snapshot().main[0]!.eventId, other)
})

test('unsealed discard, prepared rollback, apply rollback and replay never revive abandoned allocation keys', () => {
  const s: Scheduler = new api.Scheduler(),
    base = s.snapshot(),
    p = s.begin(),
    discarded = p.allocate('turn', 'discarded')!
  p.discard()
  reject(() => p.cells())
  const a = s.begin()
  reject(() => a.cell(discarded))
  const abandoned = a.allocate('turn', 'prepared')!,
    prepared = a.seal()
  reject(() => a.cell(abandoned))
  reject(() => s.begin())
  prepared.preflightRollback()
  prepared.rollback()
  prepared.discard()
  assert.deepEqual(s.snapshot(), base)
  const b = s.begin()
  reject(() => b.cell(abandoned))
  const applied = b.allocate('spell', 'applied')!,
    r = b.seal()
  r.preflightApply()
  r.apply()
  reject(() => r.apply())
  reject(() => r.discard())
  r.preflightRollback()
  r.rollback()
  r.discard()
  assert.deepEqual(s.snapshot(), base)
  const c = s.begin()
  reject(() => c.cell(applied))
  const current = c.allocate('run', 'current')!
  assert.equal(current === applied, false)
  commit(c.seal())
  reject(() => r.apply())
  assert.equal(s.cells()[0]!.key === current, true)
})

test('restore exposes genuine candidate keys before apply, preserves exact queue order and remints on retry', () => {
  const { s, a, b, c } = seed()
  change(s, p => {
    p.schedule(a, 80)
    p.schedule(b, 80)
    p.schedule(c, 80)
  })
  const saved = s.snapshot(),
    old = s.cells(),
    r = s.prepareRestore(saved),
    candidate = r.cells
  assert.equal(candidate.length, 3)
  assert.equal(candidate[0]!.key === old[0]!.key, false)
  assert.equal(Object.isFrozen(candidate) && Object.isFrozen(candidate[0]), true)
  reject(() => s.begin())
  r.preflightApply()
  r.apply()
  r.preflightRollback()
  r.rollback()
  r.discard()
  const p = s.begin()
  reject(() => p.cell(candidate[0]!.key))
  assert.equal(p.cell(a).key === a, true)
  p.discard()
  const second = s.prepareRestore(saved)
  assert.equal(second.cells[0]!.key === candidate[0]!.key, false)
  const fresh = second.cells
  commit(second)
  assert.deepEqual(s.snapshot(), saved)
  const q = s.begin()
  reject(() => q.cell(a))
  reject(() => q.cell({ ...fresh[0]!.key }))
  assert.equal(q.cell(fresh[0]!.key).subject, 'actor:a')
  q.discard()
  assert.deepEqual(
    s.cells().map(c => c.key === fresh[c.slot]!.key),
    [true, true, true],
  )
  assert.deepEqual(
    s.snapshot().main.map(e => e.eventId),
    saved.main.map(e => e.eventId),
  )
})

test('save refuses active pump boundaries and restore rejects malformed DATA, memberships, order and counter equations', () => {
  const { s, a, b } = seed()
  change(s, p => {
    p.schedule(a, 40)
    p.schedule(b, 80)
  })
  const good = s.snapshot(),
    clone = () => structuredClone(good),
    bad: any[] = []
  let d: any = clone()
  d.extra = 1
  bad.push(d)
  d = clone()
  d.cells.reverse()
  bad.push(d)
  d = clone()
  d.slotGenerations[0]++
  bad.push(d)
  d = clone()
  d.cells[0].generation++
  bad.push(d)
  d = clone()
  d.main.reverse()
  bad.push(d)
  d = clone()
  d.main[1].eventId = d.main[0].eventId
  bad.push(d)
  d = clone()
  d.main[0].allocationSerial = 99
  bad.push(d)
  d = clone()
  d.scheduled++
  bad.push(d)
  d = clone()
  d.nextEventId++
  bad.push(d)
  d = clone()
  d.nextAllocationSerial++
  bad.push(d)
  d = clone()
  d.pending = [d.main[0]]
  bad.push(d)
  d = clone()
  d.phase = 'pumping'
  bad.push(d)
  d = clone()
  d.inFlight = d.main[0]
  bad.push(d)
  d = clone()
  delete d.slotGenerations[1]
  bad.push(d)
  d = clone()
  d.main = new Array(1)
  bad.push(d)
  d = clone()
  d.clockNative = 1.5
  bad.push(d)
  bad.push(new Proxy(clone(), {}))
  let getters = 0
  d = clone()
  Object.defineProperty(d, 'clockNative', {
    get() {
      getters++
      return 0
    },
    enumerable: true,
  })
  bad.push(d)
  for (const malformed of bad) {
    reject(() => s.prepareRestore(malformed))
    assert.deepEqual(s.snapshot(), good)
  }
  assert.equal(getters, 0)
  const p = s.begin()
  p.advanceClock(5, false)
  p.beginPump()
  reject(() => p.snapshot())
  const event = p.peekDue()!
  p.takeDue(event.eventId)
  reject(() => p.finishPump())
  p.discard()
  assert.deepEqual(s.snapshot(), good)
})

test('global event capacity and safe counter exhaustion refuse without partially changing the plan', () => {
  const s: Scheduler = new api.Scheduler(),
    p = s.begin(),
    k = p.allocate('spell', 'many-events')!
  for (let i = 0; i < 4096; i++) p.schedule(k, 100 + i)
  const before = p.view()
  reject(() => p.schedule(k, 0))
  assert.deepEqual(p.view(), before)
  assert.equal(p.cancelEvents(k), 4096)
  p.release(k)
  commit(p.seal())
  const empty = structuredClone(s.snapshot()) as any
  empty.nextEventId = Number.MAX_SAFE_INTEGER
  empty.scheduled = Number.MAX_SAFE_INTEGER - 1
  empty.consumed = Number.MAX_SAFE_INTEGER - 1
  empty.cancelled = 0
  commit(s.prepareRestore(empty))
  const q = s.begin(),
    key = q.allocate('turn', 'counter')!,
    qb = q.view()
  reject(() => q.schedule(key, 0))
  assert.deepEqual(q.view(), qb)
  q.discard()
  const allocator = structuredClone(s.snapshot()) as any
  allocator.slotGenerations[0] = Number.MAX_SAFE_INTEGER
  allocator.nextAllocationSerial = Number.MAX_SAFE_INTEGER
  commit(s.prepareRestore(allocator))
  const r = s.begin(),
    rb = r.view()
  reject(() => r.allocate('run', 'exhausted'))
  assert.deepEqual(r.view(), rb)
  r.discard()
})

test('one integer clock accepts strict>4ms,8x/clamp and paused acceptance freezes the remainder as well', () => {
  const s: Scheduler = new api.Scheduler()
  change(s, p => {
    assert.deepEqual(p.advanceClock(2, false), { clockNative: 0, pumpRemainder: 2 })
    assert.deepEqual(p.advanceClock(1000, true), { clockNative: 0, pumpRemainder: 2 })
    assert.deepEqual(p.advanceClock(2, false), { clockNative: 0, pumpRemainder: 4 })
    assert.deepEqual(p.advanceClock(1, false), { clockNative: 40, pumpRemainder: 0 })
    assert.deepEqual(p.advanceClock(1000, false), { clockNative: 2040, pumpRemainder: 0 })
  })
  const before = s.snapshot(),
    p = s.begin()
  p.advanceClock(5, false)
  const r = p.seal()
  r.apply()
  r.rollback()
  r.discard()
  assert.deepEqual(s.snapshot(), before)
  const exhausted = structuredClone(before) as any
  exhausted.clockNative = Number.MAX_SAFE_INTEGER
  commit(s.prepareRestore(exhausted))
  const q = s.begin(),
    qb = q.view()
  reject(() => q.advanceClock(5, false))
  assert.deepEqual(q.view(), qb)
  q.discard()
})

test('private cells and event arrays never pass through replaceable append, iterator or inherited numeric setters', () => {
  const s: Scheduler = new api.Scheduler(),
    push = Array.prototype.push,
    iterator = Array.prototype[Symbol.iterator],
    zero = Object.getOwnPropertyDescriptor(Array.prototype, '0'),
    leaks: any[] = []
  const observe = (v: any) => {
    if (v && typeof v === 'object' && Object.hasOwn(v, 'nonce')) Reflect.apply(push, leaks, [v])
  }
  let key!: Key, result: any
  try {
    Array.prototype.push = function (...items: any[]) {
      for (let i = 0; i < items.length; i++) observe(items[i])
      return Reflect.apply(push, this, items)
    }
    Array.prototype[Symbol.iterator] = function () {
      for (let i = 0; i < this.length; i++) observe(this[i])
      return Reflect.apply(iterator, this, [])
    }
    Object.defineProperty(Array.prototype, '0', {
      configurable: true,
      set(value) {
        observe(value)
        Object.defineProperty(this, '0', { value, writable: true, enumerable: true, configurable: true })
      },
    })
    const p = s.begin()
    key = p.allocate('turn', 'private')!
    p.schedule(key, 0)
    p.beginPump()
    p.takeDue(p.peekDue()!.eventId)
    p.finishEvent(key)
    p.finishPump()
    result = p.snapshot()
    commit(p.seal())
  } finally {
    Array.prototype.push = push
    Array.prototype[Symbol.iterator] = iterator
    if (zero) Object.defineProperty(Array.prototype, '0', zero)
    else delete (Array.prototype as any)[0]
  }
  assert.equal(leaks.length, 0, 'no private allocation witness is exposed to installed hooks')
  assert.deepEqual(
    [result.cells[0].subject, result.scheduled, result.consumed, result.main.length],
    ['private', 1, 1, 0],
  )
  assert.equal(s.cells()[0]!.key === key, true)
})

test('captured defining-module wrappers authenticate the real owner and disposal revokes plans, receipts and keys', () => {
  const s: Scheduler = new api.Scheduler(),
    begin = s.begin
  s.begin = () => {
    throw Error('replaced public method')
  }
  const p = api.beginOriginalAnimationScheduler(s) as Plan,
    k = p.allocate('turn', 'real')!,
    r = p.seal()
  commit(r)
  assert.equal(api.readOriginalAnimationSchedulerCells(s)[0].key === k, true)
  reject(() => api.beginOriginalAnimationScheduler({ begin }))
  const q = api.beginOriginalAnimationScheduler(s) as Plan
  q.allocate('run', 'abandoned')
  const prepared = q.seal()
  s.dispose()
  reject(() => prepared.apply())
  reject(() => api.readOriginalAnimationSchedulerClock(s))
  prepared.discard()
  const fresh: Scheduler = new api.Scheduler(),
    f = fresh.begin()
  reject(() => f.cell(k))
  f.discard()
  const abandoned: Scheduler = new api.Scheduler(),
    active = abandoned.begin()
  active.allocate('run', 'disposed-unsealed')
  abandoned.dispose()
  active.discard()
  reject(() => active.view())
})

test('the501-event domain budget retains due MAIN and merged PENDING for the next pump', () => {
  const s: Scheduler = new api.Scheduler()
  let key!: Key,
    pending = 0,
    last = 0
  change(s, p => {
    key = p.allocate('turn', 'budget')!
    for (let i = 0; i < 502; i++) last = p.schedule(key, 0)
    p.beginPump()
    for (let i = 0; i < 501; i++) {
      const event = p.peekDue()!
      assert.equal(event.continuation, false)
      p.takeDue(event.eventId)
      if (i === 0) pending = p.schedule(key, 0)
      p.finishEvent(key)
    }
    assert.deepEqual([p.view().pumpEvents, p.view().budgetExhausted, p.view().main.length], [501, true, 1])
    const before = p.view()
    reject(() => p.takeDue(p.peekDue()!.eventId))
    assert.deepEqual(p.view(), before)
    assert.deepEqual(p.finishPump(), { events: 501, budgetExhausted: true })
  })
  assert.deepEqual(
    s.snapshot().main.map(e => e.eventId),
    [pending, 1],
  )
  assert.deepEqual([s.snapshot().pumpEvents, s.snapshot().budgetExhausted, s.snapshot().consumed], [0, false, 501])
  const order: number[] = []
  change(s, p => {
    p.beginPump()
    for (;;) {
      const e = p.peekDue()
      if (!e) break
      order.push(e.eventId)
      p.takeDue(e.eventId)
      p.finishEvent(key)
    }
    assert.deepEqual(p.finishPump(), { events: 2, budgetExhausted: false })
  })
  assert.deepEqual(order, [pending, 1])
  assert.equal(last, 502)
  assert.deepEqual([s.snapshot().scheduled, s.snapshot().consumed, s.snapshot().main.length], [503, 503, 0])
})

/** Pure committed continuation fixture. The Run key here is numeric scheduler
 * membership only; it supplies no Source actor or queued-gameplay capability. */
function continuationFixture() {
  const f = seed()
  let old = 0,
    head = 0,
    pendingA = 0,
    pendingB = 0,
    immediate = 0
  change(f.s, p => {
    const scratch = structuredClone(p.readScratch(f.c))
    scratch.path.flags = 13
    scratch.path.directions[199] = 7
    scratch.path.index = 19
    scratch.path.count = 31
    scratch.path.ownerDepth = 2
    scratch.path.maximumSteps = 101
    scratch.path.maximumLimit = 193
    scratch.path.from = { low: 101, high: 202 }
    scratch.path.target = { low: 303, high: 404 }
    scratch.extraTarget = { low: 505, high: 606 }
    scratch.frameIntervalMs = 59
    p.stageScratch(f.c, scratch)
    old = p.schedule(f.a, 80)
    head = p.schedule(f.c, 40)
    p.advanceClock(5, false)
    p.beginPump()
    p.takeDue(head)
    pendingA = p.schedule(f.b, 80)
    pendingB = p.schedule(f.a, 90)
    immediate = p.schedule(f.a, 40, 'immediate')
  })
  return { ...f, old, head, pendingA, pendingB, immediate }
}

test('continuation checkpoint preserves MAIN PENDING in-flight and physical scratch then resumes the exact next event', () => {
  const f = continuationFixture(),
    image = api.checkpointOriginalAnimationScheduler(f.s),
    json = JSON.parse(JSON.stringify(image)),
    restored: Scheduler = new api.Scheduler()
  assert.deepEqual(image, f.s.readView())
  assert.equal(
    Object.isFrozen(image) &&
      Object.isFrozen(image.pending) &&
      Object.isFrozen(image.physicalScratch[2].path.directions),
    true,
  )
  reject(() => f.s.snapshot())
  reject(() => f.s.prepareRestore(json))
  const receipt = api.prepareOriginalAnimationSchedulerCheckpointRestore(restored, json) as Receipt,
    fresh = receipt.cells
  assert.deepEqual(receipt.view, json)
  assert.equal(fresh[2]!.key === f.c, false)
  commit(receipt)
  assert.deepEqual(api.checkpointOriginalAnimationScheduler(restored), json)
  const order: number[] = []
  change(restored, p => {
    reject(() => p.cell(f.c))
    const current = p.takeDue(f.head)
    assert.equal(current.continuation, true)
    assert.equal(current.key === fresh[2]!.key, true)
    assert.equal(p.view().consumed, 0, 'restoring a selected event does not consume it twice')
    assert.deepEqual(p.readScratch(current.key), image.physicalScratch[2])
    p.finishEvent(current.key)
    order.push(f.head)
    const immediate = p.takeDue(f.immediate)
    assert.equal(immediate.continuation, false)
    p.finishEvent(immediate.key)
    order.push(f.immediate)
    assert.equal(p.peekDue(), null, 'ordinary due/future PENDING is not exposed before the old pump closes')
    assert.deepEqual(p.finishPump(), { events: 2, budgetExhausted: false })
  })
  assert.deepEqual(
    restored.snapshot().main.map(e => e.eventId),
    [f.pendingA, f.old, f.pendingB],
  )
  change(restored, p => {
    p.advanceClock(5, false)
    p.beginPump()
    drain(p, order)
  })
  assert.deepEqual(order, [f.head, f.immediate, f.pendingA, f.old])
  change(restored, p => {
    p.advanceClock(5, false)
    p.beginPump()
    drain(p, order)
  })
  assert.deepEqual(order, [f.head, f.immediate, f.pendingA, f.old, f.pendingB])
  assert.deepEqual(
    [restored.snapshot().scheduled, restored.snapshot().consumed, restored.snapshot().cancelled],
    [5, 5, 0],
  )
  f.s.dispose()
  restored.dispose()
})

test('continuation restore can rewind a pumping destination and retry with fresh keys without weakening idle-only APIs', () => {
  const destination = continuationFixture(),
    source = continuationFixture(),
    before = api.checkpointOriginalAnimationScheduler(destination.s),
    saved = api.checkpointOriginalAnimationScheduler(source.s),
    original = destination.s.cells()
  const receipt = api.prepareOriginalAnimationSchedulerCheckpointRestore(destination.s, saved) as Receipt,
    candidate = receipt.cells
  reject(() => api.checkpointOriginalAnimationScheduler(destination.s))
  reject(() => destination.s.snapshot())
  reject(() => destination.s.begin())
  receipt.preflightApply()
  receipt.apply()
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(api.checkpointOriginalAnimationScheduler(destination.s), before)
  const check = destination.s.begin()
  assert.equal(check.cell(original[2]!.key).key === original[2]!.key, true)
  reject(() => check.cell(candidate[2]!.key))
  check.discard()
  const retry = api.prepareOriginalAnimationSchedulerCheckpointRestore(destination.s, saved) as Receipt
  assert.equal(retry.cells[2]!.key === candidate[2]!.key, false)
  const active = retry.cells
  commit(retry)
  const current = destination.s.begin()
  reject(() => current.cell(original[2]!.key))
  assert.equal(current.cell(active[2]!.key).key === active[2]!.key, true)
  current.discard()
  const idle: Scheduler = new api.Scheduler(),
    idleImage = idle.snapshot()
  reject(() => destination.s.prepareRestore(idleImage))
  const toIdle = api.prepareOriginalAnimationSchedulerCheckpointRestore(destination.s, idleImage) as Receipt
  toIdle.apply()
  toIdle.rollback()
  toIdle.discard()
  assert.deepEqual(api.checkpointOriginalAnimationScheduler(destination.s), saved)
  commit(api.prepareOriginalAnimationSchedulerCheckpointRestore(destination.s, idleImage))
  assert.deepEqual(destination.s.snapshot(), idleImage)
  destination.s.dispose()
  source.s.dispose()
  idle.dispose()
})

test('continuation DATA validation refuses cross-queue aliases stale membership ordering budget and overflow without losing the current pump', () => {
  const f = continuationFixture(),
    good = api.checkpointOriginalAnimationScheduler(f.s)
  let getters = 0
  const mutations: ((v: any) => void)[] = [
    v => {
      v.phase = 'unknown'
    },
    v => {
      v.budgetExhausted = true
    },
    v => {
      v.pumpEvents = 502
    },
    v => {
      v.pumpEvents = 1
    },
    v => {
      v.pending.reverse()
    },
    v => {
      v.main.reverse()
    },
    v => {
      v.inFlight.eventId = v.main[0].eventId
    },
    v => {
      v.pending[0].eventId = v.main[0].eventId
    },
    v => {
      v.inFlight.slot = 215
    },
    v => {
      v.inFlight.generation++
    },
    v => {
      v.inFlight.dueNative = v.clockNative + 1
    },
    v => {
      v.pumpEvents = 501
      v.budgetExhausted = true
      v.consumed = 501
      v.scheduled += 501
      v.nextEventId += 501
    },
    v => {
      v.scheduled++
    },
    v => {
      v.nextEventId++
    },
    v => {
      v.phase = 'idle'
    },
    v => {
      Object.defineProperty(v.inFlight, 'slot', {
        get() {
          getters++
          return 2
        },
        enumerable: true,
      })
    },
    v => {
      Object.defineProperty(v, 'pending', {
        get() {
          getters++
          return []
        },
        enumerable: true,
      })
    },
    v => {
      delete v.physicalScratch[2].path.directions[0]
    },
    v => {
      v.cells[2].generation++
    },
  ]
  for (const mutate of mutations) {
    const malformed = structuredClone(good)
    mutate(malformed)
    reject(() => api.prepareOriginalAnimationSchedulerCheckpointRestore(f.s, malformed))
    assert.deepEqual(api.checkpointOriginalAnimationScheduler(f.s), good)
  }
  const oversized = structuredClone(good) as any,
    cell = oversized.cells[2],
    event = (eventId: number, dueNative: number) => ({
      eventId,
      slot: cell.slot,
      generation: cell.generation,
      allocationSerial: cell.allocationSerial,
      dueNative,
    })
  oversized.main = Array.from({ length: 4096 }, (_, i) => event(i + 1, 80))
  oversized.pending = [event(4097, 90)]
  oversized.inFlight = event(4098, 40)
  oversized.nextEventId = 4099
  oversized.scheduled = 4098
  reject(() => api.prepareOriginalAnimationSchedulerCheckpointRestore(f.s, oversized))
  assert.deepEqual(api.checkpointOriginalAnimationScheduler(f.s), good)
  assert.equal(getters, 0)
  f.s.dispose()
})

test('checkpoint retains the exhausted501-event pump and pending merge instead of resetting its budget on restore', () => {
  const source: Scheduler = new api.Scheduler()
  let key!: Key,
    pending = 0
  change(source, p => {
    key = p.allocate('run', 'budget-checkpoint')!
    for (let i = 0; i < 502; i++) p.schedule(key, 0)
    p.advanceClock(2, false)
    p.beginPump()
    for (let i = 0; i < 501; i++) {
      const event = p.peekDue()!
      p.takeDue(event.eventId)
      if (i === 0) pending = p.schedule(key, 0)
      p.finishEvent(key)
    }
  })
  const image = api.checkpointOriginalAnimationScheduler(source)
  assert.deepEqual(
    [
      image.phase,
      image.pumpEvents,
      image.budgetExhausted,
      image.pumpRemainder,
      image.main.length,
      image.pending.length,
    ],
    ['pumping', 501, true, 2, 1, 1],
  )
  const restored: Scheduler = new api.Scheduler()
  commit(api.prepareOriginalAnimationSchedulerCheckpointRestore(restored, JSON.parse(JSON.stringify(image))))
  change(restored, p => {
    reject(() => p.takeDue(p.peekDue()!.eventId))
    assert.deepEqual(p.finishPump(), { events: 501, budgetExhausted: true })
  })
  assert.deepEqual(
    restored.snapshot().main.map(e => e.eventId),
    [pending, 1],
  )
  const order: number[] = []
  change(restored, p => {
    assert.deepEqual(p.advanceClock(250, true), { clockNative: 0, pumpRemainder: 2 })
    p.beginPump()
    drain(p, order)
  })
  assert.deepEqual(order, [pending, 1])
  assert.deepEqual(
    [restored.snapshot().scheduled, restored.snapshot().consumed, restored.snapshot().pending.length],
    [503, 503, 0],
  )
  source.dispose()
  restored.dispose()
})

test('captured continuation wrappers retain genuine ownership and disposal revokes prepared pumping restore keys', () => {
  const f = continuationFixture(),
    image = api.checkpointOriginalAnimationScheduler(f.s)
  let calls = 0
  Object.defineProperty(f.s, 'checkpoint', {
    value() {
      calls++
      throw Error('own checkpoint shadow')
    },
    configurable: true,
  })
  assert.deepEqual(api.checkpointOriginalAnimationScheduler(f.s), image)
  reject(() => api.checkpointOriginalAnimationScheduler(Object.create(Object.getPrototypeOf(f.s))))
  const target: Scheduler = new api.Scheduler()
  Object.defineProperty(target, 'prepareCheckpointRestore', {
    value() {
      calls++
      throw Error('own restore shadow')
    },
    configurable: true,
  })
  const receipt = api.prepareOriginalAnimationSchedulerCheckpointRestore(target, image) as Receipt,
    keys = receipt.cells
  target.dispose()
  reject(() => receipt.apply())
  receipt.discard()
  reject(() => api.checkpointOriginalAnimationScheduler(target))
  const other: Scheduler = new api.Scheduler(),
    p = other.begin()
  reject(() => p.cell(keys[0]!.key))
  p.discard()
  assert.equal(calls, 0)
  f.s.dispose()
  other.dispose()
})

test('projectiles submitted inside an Attack event share physical slots and pending order with transactional undo', () => {
  const s: Scheduler = new api.Scheduler()
  let attack!: Key, head!: number
  change(s, p => {
    attack = p.allocate('attack', 'archer')!
    head = p.schedule(attack, 0)
  })
  const before = s.snapshot(),
    p = s.begin()
  p.beginPump()
  p.takeDue(head)
  const first = p.allocate('projectile', 'arrow:first')!,
    second = p.allocate('projectile', 'arrow:second')!
  assert.deepEqual([p.cell(first).slot, p.cell(second).slot], [1, 2])
  assert.equal(p.cell(first).lane, 'projectile')
  assert.equal(p.cell(second).lane, 'projectile')
  const a = p.schedule(first, p.view().clockNative + 5),
    b = p.schedule(second, p.view().clockNative + 5)
  assert.deepEqual(
    p.view().pending.map(e => e.eventId),
    [b, a],
  )
  assert.equal(p.peekDue()!.eventId, head, 'the selected Attack callback retains the dispatch')
  p.finishEvent(attack)
  assert.equal(p.peekDue(), null)
  p.finishPump()
  assert.deepEqual(
    p.view().main.map(e => e.eventId),
    [a, b],
  )
  const receipt = p.seal()
  receipt.preflightApply()
  receipt.apply()
  assert.equal(receipt.cells.length, 3)
  reject(() => s.cells())
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(s.snapshot(), before)
  const retry = s.begin(),
    replacement = retry.allocate('projectile', 'replacement')!
  assert.deepEqual([retry.cell(replacement).slot, retry.cell(replacement).generation], [1, 1])
  reject(() => retry.cell(first))
  retry.discard()
  s.dispose()
})

test('projectile lane cannot borrow movement scratch or a selected fidget interval writer', () => {
  const s: Scheduler = new api.Scheduler(),
    p = s.begin(),
    key = p.allocate('projectile', 'arrow')!
  reject(() => p.stageScratch(key, p.readScratch(key)))
  const event = p.schedule(key, 0)
  p.beginPump()
  p.takeDue(event)
  reject(() => p.stageFidgetFrameInterval(key, 99))
  p.finishEvent(key)
  p.finishPump()
  p.discard()
  assert.equal(s.cells().length, 0)
  s.dispose()
})

test('projectile callbacks retain the real physical path bank and frame interval through apply undo and stale-key refusal', () => {
  const s: Scheduler = new api.Scheduler()
  let key!: Key
  change(s, p => {
    key = p.allocate('projectile', 'owned:p')!
  })
  const before = s.snapshot(),
    plan = s.begin(),
    scratch = structuredClone(plan.readScratch(key))
  scratch.path.directions[0] = 9
  scratch.path.directions[1] = 5
  scratch.path.directions[199] = -17
  scratch.path.count = 10
  scratch.path.ownerDepth = 0
  scratch.frameIntervalMs = 125
  plan.stageProjectileScratch(key, scratch)
  const run = plan.allocate('run', 'owned:run')!
  reject(() => plan.stageProjectileScratch(run, scratch))
  const receipt = plan.seal()
  receipt.preflightApply()
  receipt.apply()
  assert.equal(receipt.view.physicalScratch[0].frameIntervalMs, 125)
  assert.equal(receipt.view.physicalScratch[0].path.directions[199], -17)
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(s.snapshot(), before)
  const other: Scheduler = new api.Scheduler(),
    foreign = other.begin()
  reject(() => foreign.stageProjectileScratch(key, scratch))
  foreign.discard()
  other.dispose()
  change(s, p => {
    p.release(key)
    const next = p.allocate('projectile', 'owned:next')!
    reject(() => p.stageProjectileScratch(key, scratch))
    assert.equal(p.cell(next).generation, 2)
  })
  s.dispose()
})

test('Portal scratch writes require the selected event and preserve shared-slot history through undo restore and reuse', () => {
  const s: Scheduler = new api.Scheduler()
  let portal!: Key, other!: Key
  change(s, p => {
    portal = p.allocate('portal', 'owned:door')!
    other = p.allocate('portal', 'owned:other')!
    p.schedule(portal, 5)
  })
  const before = s.snapshot(),
    p = s.begin(),
    scratch = structuredClone(p.readScratch(portal))
  scratch.frameIntervalMs = 125
  scratch.path.directions[199] = -17
  reject(() => p.stagePortalScratch(portal, scratch))
  p.advanceClock(5, false)
  p.beginPump()
  p.takeDue(p.peekDue()!.eventId)
  reject(() => p.stagePortalScratch(other, scratch))
  reject(() => p.stagePortalScratch({ ...portal }, scratch))
  p.stagePortalScratch(portal, scratch)
  p.finishEvent(portal)
  p.schedule(portal, 13)
  p.finishPump()
  const receipt = p.seal()
  receipt.preflightApply()
  receipt.apply()
  assert.equal(receipt.view.physicalScratch[0]!.frameIntervalMs, 125)
  assert.equal(receipt.view.physicalScratch[0]!.path.directions[199], -17)
  const saved = receipt.view,
    restored: Scheduler = new api.Scheduler(),
    load = restored.prepareRestore(saved)
  commit(load)
  assert.deepEqual(restored.snapshot(), saved)
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(s.snapshot(), before)
  change(s, q => {
    q.cancelEvents(portal)
    q.release(portal)
    const next = q.allocate('portal', 'owned:next')!
    assert.equal(q.cell(next).slot, 0)
    assert.equal(q.readScratch(next).frameIntervalMs, 0)
    reject(() => q.stagePortalScratch(portal, scratch))
  })
  s.dispose()
  restored.dispose()
})

test('item-use scratch requires the actual selected in-flight allocation and preserves other banks', () => {
  const s: Scheduler = new api.Scheduler()
  let item!: Key, other!: Key, spell!: Key
  change(s, p => {
    item = p.allocate('item-use', 'pc')!
    other = p.allocate('item-use', 'other')!
    spell = p.allocate('spell', 'spell')!
    p.schedule(item, 0)
  })
  const before = s.snapshot(),
    q = s.begin(),
    scratch = structuredClone(q.readScratch(item))
  scratch.path.count = 3
  scratch.path.directions[0] = 5
  reject(() => q.stageItemUseScratch(item, scratch))
  q.beginPump()
  reject(() => q.stageItemUseScratch(item, scratch))
  q.takeDue(q.peekDue()!.eventId)
  reject(() => q.stageItemUseScratch(other, scratch))
  reject(() => q.stageItemUseScratch(spell, scratch))
  reject(() => q.stagePortalScratch(item, scratch))
  reject(() => q.stageScratch(item, scratch))
  const foreign: Scheduler = new api.Scheduler(),
    f = foreign.begin(),
    foreignKey = f.allocate('item-use', 'pc')!
  reject(() => q.stageItemUseScratch(foreignKey, scratch))
  f.discard()
  foreign.dispose()
  q.stageItemUseScratch(item, scratch)
  assert.equal(q.readScratch(item).path.count, 3)
  assert.equal(q.readScratch(other).path.count, 0)
  assert.equal(q.readScratch(spell).path.count, 0)
  const prepared = q.seal()
  prepared.apply()
  prepared.rollback()
  prepared.discard()
  assert.deepEqual(s.snapshot(), before)
  s.dispose()
})

test('stun57 interval and termination require its own selected cell and retain the physical slot history', () => {
  const s: Scheduler = new api.Scheduler()
  let stun!: Key, other!: Key, fidget!: Key
  change(s, p => {
    const prior = p.allocate('run', 'prior')!,
      scratch = structuredClone(p.readScratch(prior))
    scratch.path.directions[199] = 7
    scratch.path.index = 9
    scratch.extraTarget = { low: 11, high: 3 }
    p.stageScratch(prior, scratch)
    p.release(prior)
    stun = p.allocate('stun', 'pc')!
    other = p.allocate('stun', 'other')!
    fidget = p.allocate('fidget', 'pc')!
    p.schedule(stun, 5)
  })
  const before = s.snapshot(),
    q = s.begin()
  reject(() => q.stageStunFrameInterval(stun, 166))
  reject(() => q.resetStunPathOnTerminate(stun))
  q.advanceClock(5, false)
  q.beginPump()
  q.takeDue(q.peekDue()!.eventId)
  for (const key of [other, fidget, { ...stun }]) {
    reject(() => q.stageStunFrameInterval(key, 166))
    reject(() => q.resetStunPathOnTerminate(key))
  }
  reject(() => q.stageScratch(stun, q.readScratch(stun)))
  reject(() => q.stageFidgetFrameInterval(stun, 166))
  reject(() => q.resetFidgetPathOnTerminate(stun))
  reject(() => q.stageStunFrameInterval(stun, -1))
  reject(() => q.stageStunFrameInterval(stun, 1.5))
  q.stageStunFrameInterval(stun, 166)
  q.resetStunPathOnTerminate(stun)
  assert.deepEqual(
    [
      q.readScratch(stun).frameIntervalMs,
      q.readScratch(stun).path.ownerDepth,
      q.readScratch(stun).path.flags,
      q.readScratch(stun).path.directions[199],
      q.readScratch(stun).path.index,
    ],
    [166, -1, 1, 7, 9],
  )
  assert.deepEqual(q.readScratch(stun).extraTarget, { low: 11, high: 3 })
  assert.equal(q.readScratch(other).frameIntervalMs, 0)
  q.finishEvent(stun)
  q.schedule(stun, 40 + 166 * 8)
  q.finishPump()
  const receipt = q.seal()
  receipt.preflightApply()
  receipt.apply()
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(s.snapshot(), before)
  change(s, p => {
    p.cancelEvents(stun)
    p.release(stun)
    const next = p.allocate('stun', 'next')!
    assert.equal(p.cell(next).generation, 3)
    reject(() => p.stageStunFrameInterval(stun, 166))
  })
  s.dispose()
})

test('stun57 shares pause, native ordering and saved common-event restoration without borrowing fidget keys', () => {
  const s: Scheduler = new api.Scheduler()
  let key!: Key, second!: Key
  change(s, p => {
    key = p.allocate('stun', 'pc')!
    second = p.allocate('spell', 'peer')!
    p.schedule(second, 5)
    p.schedule(key, 5)
    p.advanceClock(250, true)
  })
  assert.equal(s.snapshot().clockNative, 0)
  change(s, p => {
    p.advanceClock(5, false)
    p.beginPump()
    assert.equal(p.peekDue()!.key === key, true)
    p.takeDue(p.peekDue()!.eventId)
    p.stageStunFrameInterval(key, 166)
    p.finishEvent(key)
    p.schedule(key, 40 + 166 * 8)
    p.takeDue(p.peekDue()!.eventId)
    p.finishEvent(second)
    p.finishPump()
  })
  const image = JSON.parse(JSON.stringify(s.snapshot())),
    restored: Scheduler = new api.Scheduler(),
    load = restored.prepareRestore(image)
  commit(load)
  assert.deepEqual(restored.snapshot(), image)
  const fresh = restored.cells().find(c => c.lane === 'stun')!.key
  assert.equal(fresh === key, false)
  change(restored, p => {
    reject(() => p.cell(key))
    p.advanceClock(166, true)
    assert.equal(p.view().clockNative, 40)
    p.advanceClock(166, false)
    p.beginPump()
    assert.equal(p.peekDue()!.key === fresh, true)
    p.takeDue(p.peekDue()!.eventId)
    p.stageStunFrameInterval(fresh, 166)
    p.resetStunPathOnTerminate(fresh)
    p.finishEvent(fresh)
    p.release(fresh)
    p.finishPump()
  })
  assert.deepEqual([restored.snapshot().consumed, restored.snapshot().cancelled, restored.cells().length], [3, 0, 1])
  s.dispose()
  restored.dispose()
})

test('death31 interval and termination require its own selected cell and retain the physical slot history', () => {
  const s: Scheduler = new api.Scheduler()
  let death!: Key, other!: Key, fidget!: Key
  change(s, p => {
    const prior = p.allocate('run', 'prior')!,
      scratch = structuredClone(p.readScratch(prior))
    scratch.path.directions[199] = 7
    scratch.path.index = 9
    scratch.extraTarget = { low: 11, high: 3 }
    p.stageScratch(prior, scratch)
    p.release(prior)
    death = p.allocate('death', 'pc')!
    other = p.allocate('death', 'other')!
    fidget = p.allocate('fidget', 'pc')!
    p.schedule(death, 5)
  })
  const before = s.snapshot(),
    q = s.begin()
  reject(() => q.stageDeathFrameInterval(death, 83))
  reject(() => q.resetDeathPathOnTerminate(death))
  q.advanceClock(5, false)
  q.beginPump()
  q.takeDue(q.peekDue()!.eventId)
  for (const key of [other, fidget, { ...death }]) {
    reject(() => q.stageDeathFrameInterval(key, 83))
    reject(() => q.resetDeathPathOnTerminate(key))
  }
  reject(() => q.stageScratch(death, q.readScratch(death)))
  reject(() => q.stageStunFrameInterval(death, 83))
  reject(() => q.resetStunPathOnTerminate(death))
  reject(() => q.stageFidgetFrameInterval(death, 83))
  reject(() => q.resetFidgetPathOnTerminate(death))
  reject(() => q.stageDeathFrameInterval(death, -1))
  reject(() => q.stageDeathFrameInterval(death, 1.5))
  q.stageDeathFrameInterval(death, 83)
  q.resetDeathPathOnTerminate(death)
  assert.deepEqual(
    [
      q.readScratch(death).frameIntervalMs,
      q.readScratch(death).path.ownerDepth,
      q.readScratch(death).path.flags,
      q.readScratch(death).path.directions[199],
      q.readScratch(death).path.index,
    ],
    [83, -1, 1, 7, 9],
  )
  assert.deepEqual(q.readScratch(death).extraTarget, { low: 11, high: 3 })
  assert.equal(q.readScratch(other).frameIntervalMs, 0)
  q.finishEvent(death)
  q.schedule(death, 40 + 83 * 8)
  q.finishPump()
  const receipt = q.seal()
  receipt.preflightApply()
  receipt.apply()
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(s.snapshot(), before)
  change(s, p => {
    p.cancelEvents(death)
    p.release(death)
    const next = p.allocate('death', 'next')!
    assert.equal(p.cell(next).generation, 3)
    reject(() => p.stageDeathFrameInterval(death, 83))
  })
  s.dispose()
})

test('death31 shares pause, native ordering and saved common-event restoration without borrowing fidget keys', () => {
  const s: Scheduler = new api.Scheduler()
  let key!: Key, second!: Key
  change(s, p => {
    key = p.allocate('death', 'pc')!
    second = p.allocate('spell', 'peer')!
    p.schedule(second, 5)
    p.schedule(key, 5)
    p.advanceClock(250, true)
  })
  assert.equal(s.snapshot().clockNative, 0)
  change(s, p => {
    p.advanceClock(5, false)
    p.beginPump()
    assert.equal(p.peekDue()!.key === key, true)
    p.takeDue(p.peekDue()!.eventId)
    p.stageDeathFrameInterval(key, 83)
    p.finishEvent(key)
    p.schedule(key, 40 + 83 * 8)
    p.takeDue(p.peekDue()!.eventId)
    p.finishEvent(second)
    p.finishPump()
  })
  const image = JSON.parse(JSON.stringify(s.snapshot())),
    restored: Scheduler = new api.Scheduler(),
    load = restored.prepareRestore(image)
  commit(load)
  assert.deepEqual(restored.snapshot(), image)
  const fresh = restored.cells().find(c => c.lane === 'death')!.key
  assert.equal(fresh === key, false)
  change(restored, p => {
    reject(() => p.cell(key))
    p.advanceClock(83, true)
    assert.equal(p.view().clockNative, 40)
    p.advanceClock(83, false)
    p.beginPump()
    assert.equal(p.peekDue()!.key === fresh, true)
    p.takeDue(p.peekDue()!.eventId)
    p.stageDeathFrameInterval(fresh, 83)
    p.resetDeathPathOnTerminate(fresh)
    p.finishEvent(fresh)
    p.release(fresh)
    p.finishPump()
  })
  assert.deepEqual([restored.snapshot().consumed, restored.snapshot().cancelled, restored.cells().length], [3, 0, 1])
  s.dispose()
  restored.dispose()
})

test('only the selected knockdown allocation can write its scratch; undo retains the original bank', () => {
  const s: Scheduler = new api.Scheduler()
  let key!: Key, other!: Key
  change(s, p => {
    key = p.allocate('knockdown', 'pc')!
    other = p.allocate('attack', 'npc')!
    p.schedule(key, 5)
    p.schedule(other, 1000)
  })
  const before = s.snapshot(),
    p = s.begin(),
    scratch = p.readScratch(key)
  reject(() => p.stageKnockdownScratch(key, scratch))
  reject(() => p.stageScratch(key, scratch))
  p.advanceClock(5, false)
  p.beginPump()
  p.takeDue(p.peekDue()!.eventId)
  reject(() => p.stageKnockdownScratch(other, scratch))
  reject(() => p.stageKnockdownScratch({ ...key }, scratch))
  reject(() => p.stageStunFrameInterval(key, 71))
  p.stageKnockdownScratch(key, { ...scratch, frameIntervalMs: 71, path: { ...scratch.path, maximumSteps: 0 } })
  assert.equal(p.readScratch(key).frameIntervalMs, 71)
  p.finishEvent(key)
  p.schedule(key, 608)
  p.finishPump()
  const tx = p.seal()
  tx.apply()
  tx.preflightRollback()
  tx.rollback()
  tx.discard()
  assert.deepEqual(s.snapshot(), before)
  s.dispose()
})
