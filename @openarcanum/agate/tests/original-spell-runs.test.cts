// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../dist-types/server/authority/OriginalSpellRuns')
type Kernel = InstanceType<Api['default']>
type Fields = import('../dist-types/server/authority/OriginalSpellRuns').OriginalSpellRunFields
type Key = import('../dist-types/server/authority/OriginalSpellRuns').OriginalSpellRunKey
type Ref = import('../dist-types/server/authority/OriginalSpellRuns').OriginalSpellRunReference
type Plan = import('../dist-types/server/authority/OriginalSpellRuns').OriginalSpellRunRecoveryPlan
type Prepared<T> = import('../dist-types/server/authority/OriginalSpellRuns').PreparedOriginalSpellRuns<T>
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents:
        "export {default} from './server/authority/OriginalSpellRuns'; export * from './server/authority/OriginalSpellRuns'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      loader: 'ts',
      sourcefile: 'original-spell-runs-tests.ts',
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
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const point = (low: number) => ({ low, high: 0 })
function reference(n: number): Ref {
  const raw = Buffer.alloc(24, 0xa5)
  raw.writeInt16LE(3)
  raw.writeUInt32LE(n, 8)
  raw.writeUInt32LE(n + 1, 12)
  raw.writeInt32LE(n, 16)
  raw.writeUInt32LE(7, 20)
  return {
    currentHandle: point(n),
    saved: {
      rawObjectId: raw.toString('hex'),
      location: { low: n + 40, high: n + 50 },
      mapId: 7,
      reservedTail: 'deadbeef',
    },
  }
}
const input = (changes: Partial<Fields> = {}): Fields => ({
  definitionId: 150,
  action: 7,
  flags: 0x19,
  sourceType: 14,
  itemTriggerMask: 0x1000,
  source: reference(10),
  parent: reference(20),
  target: reference(30),
  attacker: reference(60),
  sourceLocation: point(70),
  objectList: [reference(40), reference(41)],
  summonedList: [reference(50)],
  ...changes,
})
function commit<T>(candidate: Prepared<T>): T {
  candidate.preflightApply()
  candidate.apply()
  candidate.publish()
  candidate.discard()
  return candidate.result
}
function create(pool: Kernel, changes: Partial<Fields> = {}): Key {
  const key = commit(pool.prepareAllocate())
  commit(pool.prepareInitialize(key, input(changes)))
  return key
}
const outcomes = (plan: Plan, failed = -1) =>
  plan.slots.map((slot, i) => ({ slot, valid: i !== failed, currentHandle: point(i === failed ? 0 : 100 + i) }))
const rejected = { code: 'UNSUPPORTED_ORIGINAL_SPELL_RUNS' }

test('ordered batch aliases replace only an earlier live allocation and preserve later reuse fields', () => {
  const pool = new api.default(),
    first = input(),
    detached = input({ sourceType: -1, source: { ...reference(10), currentHandle: point(0) } }),
    candidate = pool.prepareBatch([
      { kind: 'allocate', expectedSlot: 0, fields: first },
      { kind: 'replace', key: { allocation: 0 }, fields: detached },
    ])
  commit(candidate)
  assert.equal(pool.read(candidate.result.allocated[0]!).sourceType, -1)
  assert.equal(pool.read(candidate.result.allocated[0]!).attacker.saved.reservedTail, 'deadbeef')
  assert.throws(() => pool.prepareBatch([{ kind: 'replace', key: { allocation: 0 }, fields: first }]), rejected)
  assert.throws(
    () =>
      pool.prepareBatch([
        { kind: 'allocate', expectedSlot: 1, fields: first },
        { kind: 'retire', target: { allocation: 0 } },
        { kind: 'replace', key: { allocation: 0 }, fields: detached },
      ]),
    rejected,
  )
  assert.equal(pool.inspect().activeCount, 1)
})

test('native first-free allocation has512 slots, flags1/action0 and explicit modern generations', () => {
  const pool = new api.default(),
    keys: Key[] = []
  for (let i = 0; i < 512; i++) {
    const key = commit(pool.prepareAllocate())
    keys.push(key)
    assert.equal(key.slot, i)
    assert.deepEqual([pool.read(key).id, pool.read(key).flags, pool.read(key).action], [i, 1, 0])
  }
  assert.equal(pool.inspect().activeCount, 512)
  assert.throws(() => pool.prepareAllocate(), rejected)
  commit(pool.prepareRetire(keys[7], []))
  const reused = commit(pool.prepareAllocate())
  assert.equal(reused.slot, 7)
  assert.ok(reused.generation > keys[511].generation)
  assert.throws(() => pool.read(keys[7]), rejected)
})
test('data initialization detaches exact source fields and lists without granting an execution host', () => {
  const pool = new api.default(),
    key = commit(pool.prepareAllocate()),
    mutable = { ...reference(10), currentHandle: point(10) },
    source = input({ source: mutable }),
    candidate = pool.prepareInitialize(key, source)
  mutable.currentHandle.low = 999
  commit(candidate)
  assert.deepEqual(
    [pool.read(key).source.currentHandle.low, pool.read(key).objectList.length, pool.read(key).summonedList.length],
    [10, 2, 1],
  )
  assert.equal(Object.isFrozen(pool.read(key)), true)
  assert.equal(Object.isFrozen(pool.read(key).source.saved), true)
  assert.equal(Object.isFrozen(pool.inspect().cells), true)
  assert.equal(Object.hasOwn(pool, 'host'), false)
})
test('recovery descriptors retain source,parent,TARGET,object-list,summoned-list exact native order', () => {
  const pool = new api.default(),
    key = create(pool),
    plan = pool.recoveryPlan(key)
  assert.deepEqual(
    plan.slots.map(slot => [slot.role, slot.index, slot.reference.currentHandle.low]),
    [
      ['source', 0, 10],
      ['parent', 0, 20],
      ['target', 0, 30],
      ['object', 0, 40],
      ['object', 1, 41],
      ['summoned', 0, 50],
    ],
  )
  assert.equal(Object.isFrozen(plan.slots), true)
})
test('false recovery does not short-circuit: earlier and later returned handles remain in candidate', () => {
  const pool = new api.default(),
    key = create(pool),
    plan = pool.recoveryPlan(key),
    result = pool.prepareRecovery(plan, outcomes(plan, 1))
  assert.equal(result.result.valid, false)
  assert.equal(pool.read(key).source.currentHandle.low, 10)
  commit(result)
  const row = pool.read(key)
  assert.deepEqual(
    [
      row.source.currentHandle.low,
      row.parent.currentHandle.low,
      row.target.currentHandle.low,
      ...row.objectList.map(r => r.currentHandle.low),
      row.summonedList[0].currentHandle.low,
    ],
    [100, 0, 102, 103, 104, 105],
  )
  assert.equal(row.source.saved.rawObjectId, plan.slots[0].reference.saved.rawObjectId)
  assert.equal(row.summonedList[0].saved.reservedTail, 'deadbeef')
})
test('recovery rejects missing,reordered,forged or impossible444020 failure results before changing data', () => {
  const pool = new api.default(),
    key = create(pool),
    plan = pool.recoveryPlan(key),
    before = JSON.stringify(pool.inspect())
  assert.throws(() => pool.prepareRecovery(plan, outcomes(plan).slice(1)), rejected)
  assert.throws(() => pool.prepareRecovery(plan, [...outcomes(plan)].reverse()), rejected)
  const forged = outcomes(plan)
  forged[0] = { ...forged[0], slot: { ...plan.slots[0] } }
  assert.throws(() => pool.prepareRecovery(plan, forged), rejected)
  const failed = outcomes(plan)
  failed[0] = { ...failed[0], valid: false }
  assert.throws(() => pool.prepareRecovery(plan, failed), rejected)
  assert.equal(JSON.stringify(pool.inspect()), before)
})
test('true plus NULL is preserved for recovered Off/Destroyed444020 outcomes without failing overall recovery', () => {
  const pool = new api.default(),
    key = create(pool),
    plan = pool.recoveryPlan(key),
    results = outcomes(plan)
  results[1] = { ...results[1], valid: true, currentHandle: point(0) }
  const candidate = pool.prepareRecovery(plan, results)
  assert.equal(candidate.result.valid, true)
  commit(candidate)
  assert.deepEqual(
    [
      pool.read(key).source.currentHandle.low,
      pool.read(key).parent.currentHandle.low,
      pool.read(key).target.currentHandle.low,
      pool.read(key).summonedList[0].currentHandle.low,
    ],
    [100, 0, 102, 105],
  )
})
test('consumed scan selects source ORparent matches by pool order and clears SOURCE only after successful whole recovery', () => {
  const pool = new api.default(),
    parentMatch = create(pool, { source: reference(11), parent: reference(77) }),
    sourceMatch = create(pool, { source: reference(77), parent: reference(22) }),
    other = create(pool)
  const plan = pool.detachPlan(point(77))
  assert.deepEqual(
    plan.matches.map(p => p.key.slot),
    [0, 1],
  )
  const beforeParent = pool.read(parentMatch).parent.saved.rawObjectId,
    beforeTarget = pool.read(parentMatch).target.saved.rawObjectId
  const candidate = pool.prepareDetachConsumed(
    plan,
    plan.matches.map(p => ({
      plan: p,
      results: p.slots.map(slot => ({ slot, valid: true, currentHandle: slot.reference.currentHandle })),
    })),
  )
  assert.deepEqual(
    candidate.result.map(r => r.detached),
    [true, true],
  )
  commit(candidate)
  const row = pool.read(parentMatch)
  assert.deepEqual(
    [row.source.currentHandle.low, row.sourceType, row.source.saved.location.low, row.source.saved.mapId],
    [0, -1, 0, 0],
  )
  assert.equal(row.source.saved.rawObjectId, '0000' + reference(11).saved.rawObjectId.slice(4))
  assert.equal(row.source.saved.reservedTail, 'deadbeef')
  assert.equal(row.parent.currentHandle.low, 77)
  assert.equal(row.parent.saved.rawObjectId, beforeParent)
  assert.equal(row.target.saved.rawObjectId, beforeTarget)
  assert.equal(pool.read(sourceMatch).parent.currentHandle.low, 22)
  assert.equal(pool.read(other).source.currentHandle.low, 10)
})
test('failed consumed recovery keeps its recovered prefix but skips null-capture and continues later matches', () => {
  const pool = new api.default(),
    first = create(pool, { source: reference(77) }),
    second = create(pool, { source: reference(77) }),
    plan = pool.detachPlan(point(77))
  const candidate = pool.prepareDetachConsumed(
    plan,
    plan.matches.map((p, i) => ({ plan: p, results: outcomes(p, i === 0 ? 2 : -1) })),
  )
  assert.deepEqual(
    candidate.result.map(r => r.detached),
    [false, true],
  )
  commit(candidate)
  assert.deepEqual(
    [
      pool.read(first).source.currentHandle.low,
      pool.read(first).target.currentHandle.low,
      pool.read(first).sourceType,
      pool.read(second).source.currentHandle.low,
    ],
    [100, 0, 14, 0],
  )
})
test('NULL consumed handle produces no matching runs or implicit source substitutions', () => {
  const pool = new api.default(),
    key = create(pool),
    plan = pool.detachPlan(point(0))
  assert.equal(plan.matches.length, 0)
  commit(pool.prepareDetachConsumed(plan, []))
  assert.equal(pool.read(key).source.currentHandle.low, 10)
})
test('retirement cancels only event5/runID/mode1 and returns actual ordered owned lists for release', () => {
  const pool = new api.default(),
    key = create(pool),
    events = [
      { id: 8, type: 5, runId: key.slot, mode: 1 },
      { id: 4, type: 5, runId: key.slot, mode: 2 },
      { id: 3, type: 1, runId: key.slot, mode: 1 },
      { id: 9, type: 5, runId: 1, mode: 1 },
      { id: 2, type: 5, runId: key.slot, mode: 1 },
    ]
  const retired = pool.prepareRetire(key, events)
  assert.deepEqual(
    retired.result.cancelledEvents.map(e => e.id),
    [8, 2],
  )
  assert.deepEqual(
    retired.result.remainingEvents.map(e => e.id),
    [4, 3, 9],
  )
  assert.deepEqual(
    retired.result.releasedObjectList.map(r => r.currentHandle.low),
    [40, 41],
  )
  assert.deepEqual(
    retired.result.releasedSummonedList.map(r => r.currentHandle.low),
    [50],
  )
  assert.equal(pool.inspect().activeCount, 1)
  commit(retired)
  assert.equal(pool.inspect().activeCount, 0)
})
test('retirement clears exact handles,tags,lists,flags; subsequent native allocation retains unrelated modeled fields', () => {
  const pool = new api.default(),
    key = create(pool),
    old = pool.read(key)
  commit(pool.prepareRetire(key, []))
  const inactive = pool.inspect().cells[key.slot]
  assert.deepEqual(
    [
      inactive.id,
      inactive.flags,
      inactive.action,
      inactive.definitionId,
      inactive.sourceType,
      inactive.target.currentHandle.low,
    ],
    [-1, 0, 7, 150, 14, 30],
  )
  assert.equal(inactive.source.saved.rawObjectId, '0000' + old.source.saved.rawObjectId.slice(4))
  assert.equal(inactive.parent.saved.rawObjectId, '0000' + old.parent.saved.rawObjectId.slice(4))
  assert.deepEqual(
    [inactive.source.saved.location.low, inactive.source.saved.mapId, inactive.parent.saved.location.low],
    [50, 7, 60],
  )
  assert.deepEqual(
    [
      inactive.source.currentHandle.low,
      inactive.parent.currentHandle.low,
      inactive.objectList.length,
      inactive.summonedList.length,
    ],
    [0, 0, 0, 0],
  )
  const replacement = commit(pool.prepareAllocate()),
    row = pool.read(replacement)
  assert.deepEqual(
    [row.id, row.flags, row.action, row.definitionId, row.sourceType, row.target.currentHandle.low],
    [0, 1, 0, 150, 14, 30],
  )
  assert.notEqual(replacement.generation, key.generation)
  assert.throws(() => pool.read(key), rejected)
})
test('competing prepared candidates and rollback-to-equal data cannot revive a stale revision', () => {
  const pool = new api.default(),
    first = pool.prepareAllocate(),
    other = pool.prepareAllocate()
  first.apply()
  first.preflightRollback()
  first.rollback()
  assert.equal(pool.inspect().activeCount, 0)
  assert.throws(() => other.preflightApply(), rejected)
  assert.throws(() => pool.read(first.result), rejected)
  const fresh = commit(pool.prepareAllocate())
  assert.ok(fresh.generation > other.result.generation)
  first.discard()
  other.discard()
})
test('rollback after a later committed transition refuses to overwrite it', () => {
  const pool = new api.default(),
    candidate = pool.prepareAllocate()
  candidate.apply()
  const next = commit(pool.prepareAllocate())
  assert.equal(next.slot, 1)
  assert.throws(() => candidate.preflightRollback(), rejected)
  assert.throws(() => candidate.rollback(), rejected)
  assert.equal(pool.inspect().activeCount, 2)
})
test('foreign/cloned keys and plans fail while reset revokes exact live keys,candidates and recovery plans', () => {
  const pool = new api.default(),
    other = new api.default(),
    key = create(pool),
    plan = pool.recoveryPlan(key),
    pending = pool.prepareRetire(key, [])
  assert.throws(() => pool.read({ ...key }), rejected)
  assert.throws(() => other.read(key), rejected)
  assert.throws(() => pool.prepareRecovery({ ...plan }, outcomes(plan)), rejected)
  pool.reset()
  assert.equal(pool.inspect().activeCount, 0)
  assert.throws(() => pool.read(key), rejected)
  assert.throws(() => pending.preflightApply(), rejected)
  assert.throws(() => pool.prepareRecovery(plan, outcomes(plan)), rejected)
  const fresh = commit(pool.prepareAllocate())
  assert.notEqual(fresh.epoch, key.epoch)
})
test('published/discarded allocations cannot be undone and disposed kernels reject escaping candidates', () => {
  const pool = new api.default(),
    cancelled = pool.prepareAllocate()
  cancelled.discard()
  assert.throws(() => cancelled.apply(), rejected)
  const published = pool.prepareAllocate()
  published.apply()
  published.publish()
  assert.throws(() => published.rollback(), rejected)
  const pending = pool.prepareRetire(published.result, [])
  pool.dispose()
  pool.dispose()
  assert.throws(() => pending.apply(), rejected)
  assert.throws(() => pool.inspect(), rejected)
  assert.throws(() => pool.read(published.result), rejected)
})
test('malformed/accessor/proxy/list/event data fail without calling supplied getters', () => {
  const pool = new api.default(),
    key = create(pool)
  let calls = 0
  const bad = { ...input() }
  Object.defineProperty(bad, 'flags', {
    get() {
      calls++
      return 1
    },
    enumerable: true,
  })
  assert.throws(() => pool.prepareInitialize(key, bad), rejected)
  assert.throws(() => pool.prepareInitialize(key, new Proxy(input(), {})), rejected)
  const sparse = new Array(1) as Ref[]
  assert.throws(() => pool.prepareInitialize(key, input({ objectList: sparse })), rejected)
  assert.throws(
    () =>
      pool.prepareRetire(key, [
        { id: 1, type: 5, runId: 0, mode: 1 },
        { id: 1, type: 5, runId: 0, mode: 1 },
      ]),
    rejected,
  )
  assert.equal(calls, 0)
  assert.equal(pool.inspect().activeCount, 1)
})

test('one batch initializes multiple first-free runs and rolls every write back as one revision', () => {
  const pool = new api.default(),
    batch = pool.prepareBatch([
      { kind: 'allocate', expectedSlot: 0, fields: input() },
      { kind: 'allocate', expectedSlot: 1, fields: input({ target: reference(88) }) },
    ])
  assert.equal(pool.inspect().activeCount, 0)
  batch.preflightApply()
  batch.apply()
  assert.deepEqual(
    batch.result.allocated.map(k => [k.slot, pool.read(k).target.currentHandle.low]),
    [
      [0, 30],
      [1, 88],
    ],
  )
  batch.preflightRollback()
  batch.rollback()
  assert.equal(pool.inspect().activeCount, 0)
  for (const key of batch.result.allocated) assert.throws(() => pool.read(key), rejected)
  batch.discard()
})
test('batch binds captured prior slot order and rejects invalid later input without publishing a prefix', () => {
  const pool = new api.default()
  assert.throws(
    () =>
      pool.prepareBatch([
        { kind: 'allocate', expectedSlot: 0, fields: input() },
        { kind: 'allocate', expectedSlot: 3, fields: input() },
      ]),
    rejected,
  )
  assert.equal(pool.inspect().activeCount, 0)
  const current = commit(pool.prepareAllocate())
  const candidate = pool.prepareBatch([{ kind: 'allocate', expectedSlot: 1, fields: input() }])
  commit(pool.prepareInitialize(current, input()))
  assert.throws(() => candidate.preflightApply(), rejected)
  assert.equal(pool.inspect().activeCount, 1)
})
test('batch replaces a genuine existing run and allocates another atomically without accepting cloned keys', () => {
  const pool = new api.default(),
    key = create(pool)
  assert.throws(() => pool.prepareBatch([{ kind: 'replace', key: { ...key }, fields: input() }]), rejected)
  const candidate = pool.prepareBatch([
    { kind: 'replace', key, fields: input({ sourceType: -1, source: reference(91) }) },
    { kind: 'allocate', expectedSlot: 1, fields: input({ definitionId: 151 }) },
  ])
  candidate.apply()
  assert.deepEqual([pool.read(key).sourceType, pool.inspect().activeCount], [-1, 2])
  candidate.rollback()
  assert.deepEqual([pool.read(key).sourceType, pool.inspect().activeCount], [14, 1])
})
test('attacker and captured source LOCATION survive detach,retirement,reuse and are never recovery slots', () => {
  const pool = new api.default(),
    key = create(pool),
    plan = pool.recoveryPlan(key)
  assert.equal(
    plan.slots.some(slot => String(slot.role) === 'attacker'),
    false,
  )
  const detached = pool.detachPlan(point(10))
  commit(
    pool.prepareDetachConsumed(
      detached,
      detached.matches.map(p => ({
        plan: p,
        results: p.slots.map(slot => ({ slot, valid: true, currentHandle: slot.reference.currentHandle })),
      })),
    ),
  )
  assert.deepEqual([pool.read(key).attacker.currentHandle.low, pool.read(key).sourceLocation.low], [60, 70])
  commit(pool.prepareRetire(key, []))
  const fresh = commit(pool.prepareAllocate())
  assert.deepEqual(
    [
      pool.read(fresh).attacker.currentHandle.low,
      pool.read(fresh).sourceLocation.low,
      pool.read(fresh).itemTriggerMask,
    ],
    [60, 70, 0x1000],
  )
})

test('normal goal-add failure can retire the newly allocated run and reuse its cell in one batch', () => {
  const pool = new api.default(),
    batch = pool.prepareBatch([
      { kind: 'allocate', expectedSlot: 0, fields: input() },
      { kind: 'retire', target: { allocation: 0 } },
      { kind: 'allocate', expectedSlot: 0, fields: input({ target: reference(99) }) },
    ])
  assert.deepEqual(
    batch.result.allocated.map(k => k.slot),
    [0, 0],
  )
  assert.equal(batch.result.activeCount, 1)
  commit(batch)
  assert.throws(() => pool.read(batch.result.allocated[0]), rejected)
  assert.equal(pool.read(batch.result.allocated[1]).target.currentHandle.low, 99)
})
test('batch retirement exposes immutable exact retained fields and refuses unallocated aliases before writes', () => {
  const pool = new api.default()
  assert.throws(() => pool.prepareBatch([{ kind: 'retire', target: { allocation: 0 } }]), rejected)
  const batch = pool.prepareBatch([
    { kind: 'allocate', expectedSlot: 0, fields: input() },
    { kind: 'retire', target: { allocation: 0 } },
  ])
  const row = batch.result.cells[0]
  assert.deepEqual(
    [row.id, row.flags, row.target.currentHandle.low, row.attacker.currentHandle.low, row.sourceLocation.low],
    [-1, 0, 30, 60, 70],
  )
  assert.equal(Object.isFrozen(batch.result.cells), true)
  assert.equal(pool.inspect().activeCount, 0)
  commit(batch)
  assert.equal(pool.inspect().activeCount, 0)
})

test('modern snapshot retains all512 active and inactive native fields without process-local generations', () => {
  const source = new api.default(),
    first = create(source),
    second = create(source, { target: reference(99) })
  commit(source.prepareRetire(first, []))
  const image = source.snapshot(),
    restored = new api.default(),
    candidate = restored.prepareRestore(image)
  assert.deepEqual(
    [image.version, image.profile, image.cells.length, image.activeCount],
    [1, 'original-spell-runs-v1', 512, 1],
  )
  assert.equal(
    image.cells.some(row => Object.hasOwn(row, 'generation')),
    false,
  )
  assert.equal(
    Object.isFrozen(image) && Object.isFrozen(image.cells) && Object.isFrozen(image.cells[0].target.saved),
    true,
  )
  assert.deepEqual(
    candidate.result.map(key => key.slot),
    [1],
  )
  commit(candidate)
  assert.deepEqual(restored.snapshot(), image)
  const reused = commit(restored.prepareAllocate()),
    row = restored.read(reused)
  assert.deepEqual(
    [
      reused.slot,
      row.flags,
      row.action,
      row.target.currentHandle.low,
      row.attacker.currentHandle.low,
      row.sourceLocation.low,
    ],
    [0, 1, 0, 30, 60, 70],
  )
  assert.equal(row.source.saved.reservedTail, 'deadbeef')
  assert.equal(row.parent.saved.rawObjectId, image.cells[0].parent.saved.rawObjectId)
  assert.equal(
    restored.read(candidate.result[0]).target.currentHandle.low,
    source.read(second).target.currentHandle.low,
  )
})
test('restore preparation detaches its image and exposes no active candidate key before apply', () => {
  const source = new api.default()
  create(source)
  const mutable = JSON.parse(JSON.stringify(source.snapshot())),
    pool = new api.default(),
    before = pool.snapshot(),
    candidate = pool.prepareRestore(mutable)
  mutable.cells[0].target.currentHandle.low = 777
  mutable.cells[0].target.saved.reservedTail = '00000000'
  mutable.cells[0].objectList.pop()
  assert.deepEqual(pool.snapshot(), before)
  assert.throws(() => pool.read(candidate.result[0]), rejected)
  commit(candidate)
  assert.deepEqual(
    [
      pool.read(candidate.result[0]).target.currentHandle.low,
      pool.read(candidate.result[0]).target.saved.reservedTail,
      pool.read(candidate.result[0]).objectList.length,
    ],
    [30, 'deadbeef', 2],
  )
})
test('restore rollback revives prior keys and permanently invalidates newly reserved generations', () => {
  const pool = new api.default(),
    old = create(pool),
    before = pool.snapshot(),
    next = JSON.parse(JSON.stringify(before))
  next.cells[0].target = reference(88)
  const candidate = pool.prepareRestore(next),
    restored = candidate.result[0]
  assert.ok(restored.generation > old.generation)
  candidate.apply()
  assert.throws(() => pool.read(old), rejected)
  assert.equal(pool.read(restored).target.currentHandle.low, 88)
  candidate.preflightRollback()
  candidate.rollback()
  candidate.discard()
  assert.deepEqual(pool.snapshot(), before)
  assert.equal(pool.read(old).target.currentHandle.low, 30)
  assert.throws(() => pool.read(restored), rejected)
  const retry = commit(pool.prepareRestore(next))[0]
  assert.ok(retry.generation > restored.generation)
  assert.throws(() => pool.read(old), rejected)
  assert.throws(() => pool.read(restored), rejected)
})
test('competing restores and a restore prepared before an equal-data rewind expire by revision', () => {
  const pool = new api.default()
  create(pool)
  const image = pool.snapshot(),
    first = pool.prepareRestore(image),
    other = pool.prepareRestore(image)
  first.apply()
  first.rollback()
  assert.deepEqual(pool.snapshot(), image)
  assert.throws(() => other.preflightApply(), rejected)
  assert.throws(() => other.apply(), rejected)
  const current = pool.prepareRestore(image)
  pool.reset()
  assert.throws(() => current.apply(), rejected)
})
test('restore rejects malformed pool counts, slots, unmodeled generations and list bounds before mutation', () => {
  const pool = new api.default()
  create(pool)
  const before = pool.snapshot(),
    edit = (action: (image: any) => void) => {
      const image = structuredClone(before)
      action(image)
      return image
    }
  for (const image of [
    edit(row => {
      row.version = 2
    }),
    edit(row => {
      row.activeCount = 2
    }),
    edit(row => {
      row.cells.pop()
    }),
    edit(row => {
      row.cells[0].id = 1
    }),
    edit(row => {
      row.cells[1].id = 0
    }),
    edit(row => {
      row.cells[0].generation = 1
    }),
    edit(row => {
      delete row.cells[1]
    }),
    edit(row => {
      row.cells[0].itemTriggerMask = -1
    }),
    edit(row => {
      row.cells[0].objectList = Array(100001).fill(reference(1))
    }),
  ]) {
    assert.throws(() => pool.prepareRestore(image), rejected)
    assert.deepEqual(pool.snapshot(), before)
  }
})
test('restore rejects accessors/proxies without observing them and disposal revokes its pending keys', () => {
  const pool = new api.default()
  create(pool)
  let reads = 0
  const image = structuredClone(pool.snapshot())
  Object.defineProperty(image.cells[0], 'flags', {
    get() {
      reads++
      return 1
    },
    enumerable: true,
  })
  assert.throws(() => pool.prepareRestore(image), rejected)
  assert.throws(() => pool.prepareRestore(new Proxy(pool.snapshot(), {})), rejected)
  assert.equal(reads, 0)
  const pending = pool.prepareRestore(pool.snapshot())
  pool.dispose()
  assert.throws(() => pending.preflightApply(), rejected)
  assert.throws(() => pending.apply(), rejected)
  assert.throws(() => pool.read(pending.result[0]), rejected)
})
