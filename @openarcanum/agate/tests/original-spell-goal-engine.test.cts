// SPDX-License-Identifier: GPL-3.0-or-later
// Owned small goal programs exercise the implemented operations. They are not
// a redistribution of either complete retail512-byte goal table.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../src/server/authority/OriginalSpellGoalEngine') &
  typeof import('../src/server/authority/OriginalSpellGoalContent') &
  typeof import('../dist-types/server/authority/AuthorityWorldCommit')
type Engine = InstanceType<Api['default']>
type Host = import('../src/server/authority/OriginalSpellGoalEngine').OriginalSpellGoalHost
type Start = import('../src/server/authority/OriginalSpellGoalEngine').OriginalSpellGoalStart
type Key = import('../src/server/authority/OriginalSpellGoalEngine').OriginalSpellGoalKey
type Frame = import('../src/server/authority/OriginalSpellGoalEngine').OriginalSpellGoalFrame
type Row = import('../src/server/authority/OriginalSpellGoalContent').OriginalSpellGoalRow
type Prepared<T> = import('../src/server/authority/OriginalSpellGoalEngine').PreparedOriginalSpellGoals<T>
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents:
        "export {default} from './server/authority/OriginalSpellGoalEngine'; export * from './server/authority/OriginalSpellGoalEngine'; export * from './server/authority/OriginalSpellGoalContent'; export * from './server/authority/AuthorityWorldCommit'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spell-goal-engine.ts',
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
const rejected = { code: 'UNSUPPORTED_ORIGINAL_SPELL_GOAL' }
const hash = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
const params = new Map<number, [number, number, number]>([
  [0x429b50, [0, 1, -1]],
  [0x429bc0, [0, 1, -1]],
  [0x4246c0, [-1, -1, -1]],
  [0x431320, [0, -1, -1]],
  [0x429f00, [11, -1, -1]],
  [0x429c80, [11, -1, -1]],
  [0x426f10, [0, -1, -1]],
  [0x426e80, [0, -1, -1]],
  [0x429cd0, [0, 11, 1]],
])
function writeRow(b: Buffer, index: number, callback: number, yes: number, no = 0x90000000, delay = 0) {
  const o = 32 + index * 32,
    p = params.get(callback) ?? [-1, -1, -1]
  b.writeUInt32LE(callback, o)
  b.writeInt32LE(p[0], o + 4)
  b.writeInt32LE(p[1], o + 8)
  b.writeInt32LE(p[2], o + 12)
  b.writeUInt32LE(no, o + 16)
  b.writeInt32LE(delay, o + 20)
  b.writeUInt32LE(yes, o + 24)
  b.writeInt32LE(delay, o + 28)
}
async function fixture(edit?: (friendly: Buffer, ordinary: Buffer) => void) {
  const friendly = Buffer.alloc(512),
    ordinary = Buffer.alloc(512)
  friendly.writeInt32LE(3)
  friendly.writeInt32LE(3, 4)
  friendly.writeInt32LE(1, 8)
  writeRow(friendly, 0, 0x429b50, 2)
  writeRow(friendly, 1, 0x429bc0, 3)
  writeRow(friendly, 2, 0x4246c0, 0x7000001b)
  ordinary.writeInt32LE(3)
  ordinary.writeInt32LE(4, 4)
  writeRow(ordinary, 0, 0x431320, 2)
  writeRow(ordinary, 1, 0x429f00, 0x90000000, 3)
  writeRow(ordinary, 2, 0x429c80, 0x90000000)
  writeRow(ordinary, 14, 0x429cd0, 0)
  edit?.(friendly, ordinary)
  const content = await api.loadOriginalSpellGoalContent(
    {
      format: 'openarcanum-original-spell-goals',
      version: 1,
      profile: 'original-item-spell-goals-v1',
      sources: {
        friendly: { path: 'owned/f.bin', sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0', sha256: hash(friendly) },
        ordinary: { path: 'owned/o.bin', sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0', sha256: hash(ordinary) },
      },
    },
    {
      async readBytes(name) {
        return name === 'owned/f.bin' ? friendly : ordinary
      },
    },
  )
  return { content, engine: new api.default(content) }
}
function ref(n: number) {
  const raw = Buffer.alloc(24)
  raw.writeInt16LE(n ? 3 : 0)
  raw.writeUInt32LE(n, 8)
  raw.writeInt32LE(7, 20)
  return {
    currentHandle: { low: n, high: 0 },
    saved: { rawObjectId: raw.toString('hex'), location: { low: n + 10, high: 0 }, mapId: 7, reservedTail: '00000000' },
  }
}
function initial(n = 1): Start {
  return {
    objects: [ref(n), ref(n + 1), ref(0), ref(0), ref(0)],
    spellRunId: n,
    capturedTargetLocation: { low: 17, high: 23 },
  }
}
function commit<T>(c: Prepared<T>): T {
  c.preflightApply()
  c.apply()
  c.publish()
  c.discard()
  return c.result
}
function host(changes: Partial<Host> = {}) {
  const calls: string[] = [],
    frames: Frame[] = []
  const base: Host = {
    validate() {},
    recover(f) {
      frames.push(f)
      return { valid: true, objects: f.objects }
    },
    isProne() {
      calls.push('prone')
      return false
    },
    isConcealed() {
      calls.push('conceal')
      return false
    },
    spendActionPoints(_self, amount) {
      calls.push(`ap:${amount}`)
      return true
    },
    chargeSpellRun(id) {
      calls.push(`charge:${id}`)
      return true
    },
    targetUsable() {
      calls.push('target-flags-location')
      return true
    },
    validateSpellTarget(id) {
      calls.push(`validate:${id}`)
      return true
    },
    primaryCastingEffects(id) {
      calls.push(`primary:${id}`)
      return 'empty'
    },
    projectileArt(id) {
      calls.push(`projectile:${id}`)
      return -1
    },
    secondaryCastingEffects(id) {
      calls.push(`secondary:${id}`)
    },
    beginSpell(id) {
      calls.push(`begin:${id}`)
    },
    removeOverlay(_self, kind, index) {
      calls.push(`overlay:${kind}:${index}`)
    },
    removeLight(_self, index) {
      calls.push(`light:${index}`)
    },
    cancelSpellRun(id) {
      calls.push(`cancel:${id}`)
    },
    resetActorAnimation() {
      calls.push('reset-art-offset')
    },
    afterGoalTermination() {
      calls.push('termination-tail')
    },
    ...changes,
  }
  return { calls, frames, host: base }
}

test('selected goal-policy proof survives prepared starts and pumping but rejects foreign content, unknown restored goals and disposal', async () => {
  const f = await fixture(),
    other = await fixture(),
    h = host({
      validate() {
        f.engine.assertSelectedGoalProfile(f.content)
      },
    })
  f.engine.assertSelectedGoalProfile(f.content)
  assert.throws(() => f.engine.assertSelectedGoalProfile(other.content), /another content owner/)
  const start = f.engine.prepareStart(initial(), h.host)
  f.engine.assertSelectedGoalProfile(f.content)
  commit(start)
  const saved = f.engine.snapshot()
  for (const goal of [0x4b, 0x4d])
    assert.throws(
      () => f.engine.prepareRestore({ ...saved, slots: saved.slots.map(row => ({ ...row, goal })) }),
      /snapshot slot outside selected profile/,
    )
  const pump = f.engine.preparePump(5, false, h.host)
  f.engine.assertSelectedGoalProfile(f.content)
  commit(pump)
  f.engine.assertSelectedGoalProfile(f.content)
  assert.throws(() =>
    api.default.prototype.assertSelectedGoalProfile.call(Object.create(api.default.prototype), f.content),
  )
  f.engine.dispose()
  assert.throws(() => f.engine.assertSelectedGoalProfile(f.content), /disposed/)
  other.engine.dispose()
  f.content.dispose()
  other.content.dispose()
})

test('inventory speed sees the executing1B frame and its pre-Begin flags, with private keys and transactional rewind', async () => {
  const { engine } = await fixture(),
    other = await fixture(),
    plain = host(),
    key = commit(engine.prepareStart(initial(), plain.host)),
    foreign = commit(other.engine.prepareStart(initial(), plain.host))
  for (const candidate of [key, { ...key }, foreign])
    assert.throws(() => engine.notifyExecutingInventoryChanged(candidate), rejected)
  let calls = 0,
    stop = false
  const running = host({
    chargeSpellRun() {
      assert.equal(engine.readExecuting(key).goal, 0x49)
      assert.throws(() => engine.notifyExecutingInventoryChanged(key), /eligible inventory/)
      return true
    },
    beginSpell() {
      const current = engine.readExecuting(key)
      assert.deepEqual([current.goal, current.flags, current.flagsData], [0x1b, 0x20000d, 0])
      assert.equal(engine.read(key).goal, 0x49, 'committed state is unchanged during preparation')
      for (const candidate of [{ ...key }, foreign])
        assert.throws(() => engine.notifyExecutingInventoryChanged(candidate), rejected)
      engine.notifyExecutingInventoryChanged(key)
      engine.notifyExecutingInventoryChanged(key)
      assert.deepEqual([engine.readExecuting(key).flags, engine.readExecuting(key).flagsData], [0x20008d, 0])
      calls++
      if (stop) throw Error('owned post-notification failure')
    },
  })
  const before = JSON.stringify(engine.snapshot())
  stop = true
  assert.throws(() => engine.preparePump(5, false, running.host), /post-notification failure/)
  assert.equal(JSON.stringify(engine.snapshot()), before)
  assert.throws(() => engine.readExecuting(key), rejected)
  stop = false
  const prepared = engine.preparePump(5, false, running.host)
  assert.equal(calls, 2)
  assert.equal(
    running.frames.some(frame => frame.goal === 0x1b && (frame.flags & 0x80) !== 0),
    true,
    'native cleanup observes the notified slot flag',
  )
  assert.equal(JSON.stringify(engine.snapshot()), before)
  prepared.apply()
  assert.equal(engine.snapshot().slots.length, 0)
  prepared.rollback()
  assert.equal(JSON.stringify(engine.snapshot()), before)
  assert.throws(() => engine.notifyExecutingInventoryChanged(key), rejected)
  commit(engine.preparePump(5, false, running.host))
  assert.throws(() => engine.readExecuting(key), rejected)
  engine.dispose()
  other.engine.dispose()
})

test('a shared callback exposes only its own live frame while other genuine keys keep their committed frames', async () => {
  const { engine } = await fixture(),
    plain = host()
  engine.bindSharedScheduler()
  const clock = { clockNative: 0, pumpRemainder: 0 },
    keys = commit(
      engine.prepareSharedStartBatch(
        [initial(1), initial(2)],
        [
          { slot: 4, allocationSerial: 9 },
          { slot: 7, allocationSerial: 10 },
        ],
        clock,
        plain.host,
      ),
    )
  const selected = keys[1]!,
    other = keys[0]!,
    before = JSON.stringify(engine.snapshotShared(clock))
  let visits = 0,
    fail = false
  const running = host({
    beginSpell(id) {
      assert.equal(id, 2)
      assert.equal(engine.readExecuting(selected).goal, 0x1b)
      assert.deepEqual(
        [engine.read(other).goal, engine.read(other).spellRunId, engine.read(other).flags],
        [0x49, 1, 0x200001],
      )
      assert.throws(() => engine.readExecuting(other), /actual executing/)
      assert.throws(() => engine.notifyExecutingInventoryChanged(other), /actual executing/)
      engine.notifyExecutingInventoryChanged(selected)
      visits++
      if (fail) throw Error('owned shared callback fault')
    },
  })
  fail = true
  assert.throws(
    () => engine.prepareSharedEvent(selected, { clockNative: 40, pumpRemainder: 0 }, running.host),
    /shared callback fault/,
  )
  assert.equal(JSON.stringify(engine.snapshotShared(clock)), before)
  assert.equal(engine.read(other).flags, 0x200001)
  fail = false
  const prepared = engine.prepareSharedEvent(selected, { clockNative: 40, pumpRemainder: 0 }, running.host)
  prepared.apply()
  assert.equal(engine.snapshotShared(clock).slots.length, 1)
  prepared.rollback()
  assert.equal(JSON.stringify(engine.snapshotShared(clock)), before)
  commit(engine.prepareSharedEvent(selected, { clockNative: 40, pumpRemainder: 0 }, running.host))
  assert.equal(visits, 3)
  assert.equal(engine.read(other).goal, 0x49)
  assert.throws(() => engine.read(selected), rejected)
  assert.throws(() => engine.readExecuting(other), /actual executing/)
  engine.dispose()
})

test('death spell-goal census checks every retained operand rather than only the caster', async () => {
  const f = await fixture(),
    h = host()
  f.engine.assertActorAbsent(f.content, { low: 1, high: 0 })
  commit(f.engine.prepareStart(initial(), h.host))
  for (const low of [1, 2])
    assert.throws(() => f.engine.assertActorAbsent(f.content, { low, high: 0 }), /retained spell goal/)
  f.engine.assertActorAbsent(f.content, { low: 3, high: 0 })
  assert.throws(() => f.engine.assertActorAbsent(f.content, { low: 0, high: 0 }), /nonnull/)
  const other = await fixture()
  assert.throws(
    () => f.engine.assertActorAbsent(other.content, { low: 3, high: 0 }),
    /actual nonnull actor and goal content/,
  )
  f.engine.dispose()
  assert.throws(() => f.engine.assertActorAbsent(f.content, { low: 3, high: 0 }), /disposed/)
})
test('selected executable lane stages AP, cost, target, empty casting and Begin in order, retaining200000 and frame parameters', async () => {
  const { engine } = await fixture(),
    h = host(),
    key = commit(engine.prepareStart(initial(), h.host))
  assert.deepEqual(
    [engine.read(key).goal, engine.read(key).flags, engine.read(key).objects[4].currentHandle.low],
    [0x49, 0x200001, 0],
  )
  const pump = engine.preparePump(5, false, h.host)
  assert.deepEqual(h.calls, [
    'ap:4',
    'charge:1',
    'target-flags-location',
    'validate:1',
    'primary:1',
    'validate:1',
    'projectile:1',
    'secondary:1',
    'begin:1',
    'termination-tail',
  ])
  assert.equal(engine.snapshot().slots.length, 1, 'preparation stages external effects and leaves engine uninstalled')
  assert.deepEqual(
    pump.result.trace.map(row => row.callback),
    [0x429b50, 0x429bc0, 0x4246c0, 0x431320, 0x429f00, 0x429c80],
  )
  assert.equal(
    h.frames
      .filter(f => f.goal === 0x1b)
      .every(f => f.objects[4].currentHandle.low === 0 && f.capturedTargetLocation.high === 23),
    true,
  )
  assert.equal(
    h.frames.some(f => (f.flags & 0x20000c) === 0x20000c),
    true,
  )
  commit(pump)
  assert.equal(engine.snapshot().slots.length, 0)
  assert.throws(() => engine.read(key), rejected)
})
test('clock2 uses raw8x units, >4ms source pump gate,250ms clamp and pause without advancing SCR time', async () => {
  const { engine } = await fixture(),
    h = host()
  commit(engine.prepareStart(initial(), h.host))
  commit(engine.preparePump(4, false, h.host))
  assert.deepEqual([engine.snapshot().clockNative, engine.snapshot().pumpRemainder, h.calls.length], [0, 4, 0])
  commit(engine.preparePump(1, true, h.host))
  assert.deepEqual([engine.snapshot().clockNative, engine.snapshot().pumpRemainder, h.calls.length], [0, 0, 0])
  commit(engine.preparePump(1000, false, h.host))
  assert.equal(engine.snapshot().clockNative, 2000)
  assert.equal(engine.snapshot().slots.length, 0)
})
test('failed target validation preserves initial zero overlay slots, removes them twice and cancels only once', async () => {
  const cleanupFlags: number[] = []
  const { engine } = await fixture(),
    h = host({
      validateSpellTarget() {
        h.calls.push('invalid-target')
        return false
      },
      recover(frame, row) {
        if (row?.callback === 0x429cd0) cleanupFlags.push(frame.flags)
        return { valid: true, objects: frame.objects }
      },
    })
  commit(engine.prepareStart(initial(), h.host))
  const pump = engine.preparePump(5, false, h.host)
  assert.deepEqual(h.calls.slice(3), [
    'invalid-target',
    'invalid-target',
    'overlay:6:0',
    'overlay:7:0',
    'light:0',
    'cancel:1',
    'overlay:6:0',
    'overlay:7:0',
    'light:0',
    'termination-tail',
  ])
  assert.equal(h.calls.includes('reset-art-offset'), false)
  assert.equal(h.calls.includes('begin:1'), false)
  commit(pump)
  assert.deepEqual(cleanupFlags, [0x200003, 0x200003], 'both native cleanup passes see terminating flag2')
})
test('AP failure short-circuits charges; friendly target failure does not invent ordinary cleanup', async () => {
  const a = await fixture(),
    first = host({
      spendActionPoints() {
        first.calls.push('ap-failed')
        return false
      },
    })
  commit(a.engine.prepareStart(initial(), first.host))
  commit(a.engine.preparePump(5, false, first.host))
  assert.deepEqual(first.calls, ['ap-failed', 'termination-tail'])
  const b = await fixture(),
    second = host({
      targetUsable() {
        second.calls.push('target-failed')
        return false
      },
    })
  commit(b.engine.prepareStart(initial(), second.host))
  commit(b.engine.preparePump(5, false, second.host))
  assert.deepEqual(second.calls, ['ap:4', 'charge:1', 'target-failed', 'termination-tail'])
})
test('prone and conceal callbacks execute even when both source outcomes lead to the next owned state', async () => {
  const { engine } = await fixture(f => {
      f.writeInt32LE(5)
      writeRow(f, 0, 0x426f10, 2, 2)
      writeRow(f, 1, 0x426e80, 3, 3)
      writeRow(f, 2, 0x429b50, 4)
      writeRow(f, 3, 0x429bc0, 5)
      writeRow(f, 4, 0x4246c0, 0x7000001b)
    }),
    h = host()
  commit(engine.prepareStart(initial(), h.host))
  commit(engine.preparePump(5, false, h.host))
  assert.deepEqual(h.calls.slice(0, 4), ['prone', 'conceal', 'ap:4', 'charge:1'])
})
test('nonempty casting/projectile, unsupported source bindings and late host faults abort preparation without installing state', async () => {
  for (const changes of [
    {
      primaryCastingEffects() {
        return 'nonempty' as const
      },
    },
    {
      projectileArt() {
        return 7
      },
    },
    {
      beginSpell() {
        throw Error('late genuine host fault')
      },
    },
  ]) {
    const { engine } = await fixture(),
      h = host(changes)
    commit(engine.prepareStart(initial(), h.host))
    const before = JSON.stringify(engine.snapshot())
    assert.throws(() => engine.preparePump(5, false, h.host))
    assert.equal(JSON.stringify(engine.snapshot()), before)
    // Caller discards its genuine draft on failure. Engine retains no host and
    // never attempts to rewind the staged external journal independently.
    h.calls.length = 0
    commit(engine.preparePump(5, false, host().host))
    assert.equal(engine.snapshot().slots.length, 0)
  }
  const f = await fixture(b => b.writeInt32LE(99, 36)),
    h = host()
  commit(f.engine.prepareStart(initial(), h.host))
  assert.throws(() => f.engine.preparePump(5, false, h.host), /bindings/)
  assert.equal(h.calls.length, 0)
})
test('false ordered recovery retains returned prefix updates and consumes the event without fabricated retry', async () => {
  const { engine } = await fixture(),
    h = host({
      recover(f) {
        return { valid: false, objects: [ref(31), ...f.objects.slice(1)] as unknown as Start['objects'] }
      },
    })
  const key = commit(engine.prepareStart(initial(), h.host))
  commit(engine.preparePump(5, false, h.host))
  assert.deepEqual(
    [engine.read(key).objects[0].currentHandle.low, engine.snapshot().slots[0].dueNative, h.calls.length],
    [31, null, 0],
  )
  commit(engine.preparePump(100, false, h.host))
  assert.equal(h.calls.length, 0)
})
test('protected friendly interrupt returns success without retiring; priority6 cleans an ordinary failed-prefix once', async () => {
  const { engine } = await fixture(),
    h = host(),
    key = commit(engine.prepareStart(initial(), h.host))
  assert.equal(commit(engine.prepareInterrupt(key, 2, h.host)), true)
  assert.equal(engine.snapshot().slots.length, 1)
  let failOrdinary = true
  const stalled = host({
    recover(f, row) {
      return { valid: !(failOrdinary && f.goal === 0x1b && row !== null), objects: f.objects }
    },
  })
  commit(engine.preparePump(5, false, stalled.host))
  assert.equal(engine.read(key).goal, 0x1b)
  assert.equal(commit(engine.prepareInterrupt(key, 3, h.host)), false)
  assert.equal(h.calls.length, 0)
  failOrdinary = false
  assert.equal(commit(engine.prepareInterrupt(key, 6, h.host)), true)
  assert.deepEqual(h.calls, ['overlay:6:0', 'overlay:7:0', 'light:0', 'cancel:1'])
  assert.equal(engine.snapshot().slots.length, 0)
})
test('receipt revision fences prevent competing apply and stale rollback from overwriting later work', async () => {
  const { engine } = await fixture(),
    h = host(),
    first = engine.prepareStart(initial(), h.host),
    rival = engine.prepareStart(initial(2), h.host)
  first.apply()
  first.rollback()
  assert.throws(() => rival.apply(), rejected)
  assert.throws(() => engine.read(first.result), rejected)
  const next = engine.prepareStart(initial(), h.host)
  next.apply()
  commit(engine.prepareStart(initial(2), h.host))
  assert.throws(() => next.rollback(), rejected)
  assert.equal(engine.snapshot().slots.length, 2)
})
test('same and fresh restore retain raw clock, pending IDs, scheduler order and revoke old/copied keys', async () => {
  const f = await fixture(),
    h = host(),
    first = commit(f.engine.prepareStart(initial(), h.host))
  commit(f.engine.prepareStart(initial(2), h.host))
  commit(f.engine.preparePump(2, false, h.host))
  const saved = f.engine.snapshot()
  const restored = f.engine.prepareRestore(saved)
  restored.apply()
  assert.throws(() => f.engine.read(first), rejected)
  assert.equal(f.engine.read(restored.result[0]).spellRunId, 1)
  restored.rollback()
  assert.equal(f.engine.read(first).spellRunId, 1)
  const fresh = new api.default(f.content),
    keys = commit(fresh.prepareRestore(saved))
  assert.deepEqual(fresh.snapshot(), saved)
  assert.throws(() => fresh.read({ ...keys[0] }), rejected)
  assert.throws(() => fresh.read(first), rejected)
  const pumped = fresh.preparePump(3, false, h.host)
  assert.deepEqual(
    pumped.result.trace.filter(r => r.callback === 0x429b50).map(r => r.slot),
    [1, 0],
  )
  commit(pumped)
})
test('restore rejects oversized/sparse/accessor/counter/identity inputs and disposed content revokes receipts', async () => {
  const { engine, content } = await fixture(),
    h = host()
  commit(engine.prepareStart(initial(), h.host))
  const saved = engine.snapshot()
  for (const malformed of [
    { ...saved, contentIdentity: '0'.repeat(64) },
    { ...saved, activeGoalCount: 1 },
    { ...saved, slots: new Array(217) },
    { ...saved, clockNative: -1 },
    { ...saved, slots: [{ ...saved.slots[0], spellRunId: 512 }] },
    { ...saved, slots: [saved.slots[0], saved.slots[0]] },
    { ...saved, slots: [{ ...saved.slots[0], flags: 0x20000d }] },
    { ...saved, slots: [{ ...saved.slots[0], overlays: [0, -1, 0] }] },
    { ...saved, slots: [{ ...saved.slots[0], dueNative: 0 }] },
  ])
    assert.throws(() => engine.prepareRestore(malformed), rejected)
  let calls = 0
  const hostile = { ...saved }
  Object.defineProperty(hostile, 'slots', {
    get() {
      calls++
      return []
    },
  })
  assert.throws(() => engine.prepareRestore(hostile), rejected)
  assert.equal(calls, 0)
  const receipt = engine.preparePump(1, false, h.host)
  content.dispose()
  assert.throws(() => receipt.apply())
  assert.throws(() => engine.snapshot())
})
test('all216 source cells are bounded, first-free reuse has fresh generation, serial wraps and asynchronous/reentrant hosts reject', async () => {
  const { engine } = await fixture(),
    h = host(),
    keys: Key[] = []
  for (let i = 0; i < 216; i++) keys.push(commit(engine.prepareStart(initial(i + 1), h.host)))
  assert.throws(() => engine.prepareStart(initial(), h.host), rejected)
  commit(engine.prepareInterrupt(keys[3], 6, h.host))
  const reused = commit(engine.prepareStart(initial(), h.host))
  assert.equal(reused.slot, 3)
  assert.ok(reused.generation > keys[215].generation)
  assert.throws(() => engine.read(keys[3]), rejected)
  const other = await fixture(),
    snapshot = other.engine.snapshot()
  commit(other.engine.prepareRestore({ ...snapshot, serial: 0xffffffff }))
  commit(other.engine.prepareStart(initial(), h.host))
  assert.equal(other.engine.snapshot().serial, 0)
  const reentrant = host({
    validate() {
      other.engine.prepareStart(initial(), h.host)
    },
  })
  assert.throws(() => other.engine.preparePump(5, false, reentrant.host), /reentrant/)
  const asynchronous = host({ validate: (() => Promise.resolve()) as unknown as Host['validate'] })
  assert.throws(() => other.engine.preparePump(5, false, asynchronous.host), /asynchronous/)
  other.engine.dispose()
  assert.throws(() => other.engine.snapshot(), rejected)
})
test('one atomic start batch uses first-free cells and dispatches equal MAIN deadlines newest first across low-slot reuse', async () => {
  const { engine } = await fixture(),
    h = host(),
    first = commit(engine.prepareStartBatch([initial(1), initial(2), initial(3)], h.host))
  assert.deepEqual(
    first.map(key => key?.slot),
    [0, 1, 2],
  )
  commit(engine.prepareInterrupt(first[1]!, 6, h.host))
  const later = commit(engine.prepareStartBatch([initial(4), initial(5), initial(6)], h.host))
  assert.deepEqual(
    later.map(key => key?.slot),
    [1, 3, 4],
  )
  assert.deepEqual(
    engine.snapshot().slots.map(row => row.spellRunId),
    [1, 3, 4, 5, 6],
  )
  const pump = engine.preparePump(5, false, h.host)
  assert.deepEqual(
    pump.result.trace.filter(row => row.callback === 0x429b50).map(row => row.slot),
    [4, 3, 1, 2, 0],
  )
  commit(pump)
})
test('batch capacity boundary returns ordered normal refusals without serial consumption and rollback invalidates accepted reservations', async () => {
  const { engine } = await fixture(),
    h = host()
  commit(
    engine.prepareStartBatch(
      Array.from({ length: 215 }, (_, i) => initial(i + 1)),
      h.host,
    ),
  )
  const candidate = engine.prepareStartBatch([initial(300), initial(301), initial(302)], h.host)
  assert.deepEqual(
    candidate.result.map(key => key?.slot ?? null),
    [215, null, null],
  )
  assert.equal(engine.snapshot().slots.length, 215)
  candidate.apply()
  assert.equal(engine.snapshot().serial, 216)
  assert.deepEqual(commit(engine.prepareStartBatch([initial(303), initial(304)], h.host)), [null, null])
  assert.equal(engine.snapshot().serial, 216)
  // That committed no-op is nevertheless a newer revision: do not overwrite it.
  assert.throws(() => candidate.rollback(), rejected)
  const other = await fixture()
  commit(
    other.engine.prepareStartBatch(
      Array.from({ length: 215 }, (_, i) => initial(i + 1)),
      h.host,
    ),
  )
  const reversible = other.engine.prepareStartBatch([initial(300), initial(301)], h.host)
  reversible.apply()
  reversible.rollback()
  assert.equal(other.engine.snapshot().slots.length, 215)
  assert.throws(() => other.engine.read(reversible.result[0]!), rejected)
  const replacement = commit(other.engine.prepareStartBatch([initial(300)], h.host))
  assert.ok(replacement[0]!.generation > reversible.result[0]!.generation)
})
test('late invalid batch data is atomic and reachable failed-recovery snapshots restore49 and1B prefixes without adding a retry', async () => {
  const { engine } = await fixture(),
    h = host(),
    before = JSON.stringify(engine.snapshot())
  assert.throws(() => engine.prepareStartBatch([initial(), initial(512)], h.host), rejected)
  assert.equal(JSON.stringify(engine.snapshot()), before)
  for (const failure of ['initial', 'ordinary-before-primary', 'ordinary-after-primary'] as const) {
    const f = await fixture(),
      paused = host({
        recover(frame, row) {
          const bad =
            failure === 'initial'
              ? row === null
              : frame.goal === 0x1b && row?.callback === (failure === 'ordinary-before-primary' ? 0x429f00 : 0x429c80)
          return { valid: !bad, objects: frame.objects }
        },
      })
    commit(f.engine.prepareStart(initial(), paused.host))
    commit(f.engine.preparePump(5, false, paused.host))
    const saved = f.engine.snapshot()
    assert.equal(saved.slots[0].dueNative, null)
    assert.equal(saved.slots[0].flags, 0x200001)
    assert.deepEqual(saved.slots[0].overlays, failure === 'ordinary-after-primary' ? [-1, -1, -1] : [0, 0, 0])
    const restored = new api.default(f.content)
    commit(restored.prepareRestore(saved))
    const quiet = host()
    commit(restored.preparePump(100, true, quiet.host))
    commit(restored.preparePump(100, false, quiet.host))
    assert.equal(quiet.calls.length, 0)
    assert.equal(restored.snapshot().slots.length, 1, 'consumed failed-recovery event remains inert after restore')
  }
})

test('hostless empty pumping preserves2+2+1 clock gate, paused remainder, clamp, undo and fresh restore', async () => {
  const { engine, content } = await fixture()
  for (const elapsed of [2, 2]) commit(engine.prepareEmptyPump(elapsed, false))
  assert.deepEqual([engine.snapshot().clockNative, engine.snapshot().pumpRemainder], [0, 4])
  assert.deepEqual(commit(engine.prepareEmptyPump(1, false)), { trace: [], completed: [] })
  assert.deepEqual([engine.snapshot().clockNative, engine.snapshot().pumpRemainder], [40, 0])
  const before = engine.snapshot(),
    reversible = engine.prepareEmptyPump(2, false)
  reversible.preflightApply()
  reversible.apply()
  assert.equal(engine.snapshot().pumpRemainder, 2)
  reversible.preflightRollback()
  reversible.rollback()
  reversible.discard()
  assert.deepEqual(engine.snapshot(), before)
  commit(engine.prepareEmptyPump(2, false))
  const saved = engine.snapshot()
  commit(engine.prepareEmptyPump(2, true))
  assert.deepEqual([engine.snapshot().clockNative, engine.snapshot().pumpRemainder], [40, 4])
  commit(engine.prepareEmptyPump(1, true))
  assert.deepEqual([engine.snapshot().clockNative, engine.snapshot().pumpRemainder], [40, 0])
  commit(engine.prepareEmptyPump(1000, false))
  assert.equal(engine.snapshot().clockNative, 2040)
  const fresh = new api.default(content)
  commit(fresh.prepareRestore(saved))
  assert.deepEqual(fresh.snapshot(), saved)
  commit(fresh.prepareEmptyPump(3, false))
  assert.deepEqual([fresh.snapshot().clockNative, fresh.snapshot().pumpRemainder], [80, 0])
})
test('empty pumping rejects active and inert recovery cells and cannot overwrite a competing start or restore', async () => {
  const { engine } = await fixture(),
    h = host(),
    pendingClock = engine.prepareEmptyPump(2, false)
  commit(engine.prepareStart(initial(), h.host))
  assert.throws(() => pendingClock.apply(), rejected)
  assert.throws(() => engine.prepareEmptyPump(1, true), /no goal cells/)
  commit(
    engine.preparePump(
      5,
      false,
      host({
        recover(f) {
          return { valid: false, objects: f.objects }
        },
      }).host,
    ),
  )
  assert.equal(engine.snapshot().slots[0].dueNative, null)
  assert.throws(() => engine.prepareEmptyPump(1000, false), /no goal cells/)
  const empty = await fixture(),
    receipt = empty.engine.prepareEmptyPump(2, false),
    saved = empty.engine.snapshot()
  commit(empty.engine.prepareRestore(saved))
  assert.throws(() => receipt.apply(), rejected)
  const a = empty.engine.prepareEmptyPump(2, false),
    b = empty.engine.prepareEmptyPump(3, false)
  a.apply()
  a.rollback()
  assert.throws(() => b.apply(), rejected)
})
test('empty clock receipts retain elapsed overflow, disposal and preparation reentrancy fences', async () => {
  const f = await fixture()
  for (const elapsed of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => f.engine.prepareEmptyPump(elapsed, false), rejected)
  assert.throws(() => f.engine.prepareEmptyPump(1, null as unknown as boolean), rejected)
  commit(f.engine.prepareRestore({ ...f.engine.snapshot(), clockNative: Number.MAX_SAFE_INTEGER }))
  assert.throws(() => f.engine.prepareEmptyPump(5, false), /clock exhausted/)
  const other = await fixture(),
    reentrant = host({
      validate() {
        other.engine.prepareEmptyPump(1, false)
      },
    })
  assert.throws(() => other.engine.preparePump(1, false, reentrant.host), /reentrant/)
  const prepared = other.engine.prepareEmptyPump(2, false)
  other.content.dispose()
  assert.throws(() => prepared.apply())
  assert.throws(() => other.engine.prepareEmptyPump(0, false))
})

test('actual empty Goal clock retains at most4ms then accepts native8x and clamps the combined interval', async () => {
  const { content, engine } = await fixture()
  try {
    const read = () => api.readOriginalSpellGoalEmptyClock(engine)
    assert.deepEqual(read(), { epoch: 1, clockNative: 0, pumpRemainder: 0 })
    commit(engine.prepareEmptyPump(1, false))
    assert.deepEqual(read(), { epoch: 1, clockNative: 0, pumpRemainder: 1 })
    commit(engine.prepareEmptyPump(3, false))
    assert.deepEqual(read(), { epoch: 1, clockNative: 0, pumpRemainder: 4 })
    commit(engine.prepareEmptyPump(1, false))
    assert.deepEqual(read(), { epoch: 1, clockNative: 40, pumpRemainder: 0 })
    commit(engine.prepareEmptyPump(4, false))
    assert.deepEqual(read(), { epoch: 1, clockNative: 40, pumpRemainder: 4 })
    commit(engine.prepareEmptyPump(300, false))
    assert.deepEqual(read(), { epoch: 1, clockNative: 2040, pumpRemainder: 0 })
  } finally {
    engine.dispose()
    content.dispose()
  }
})
test('actual paused Goal clock preserves short remainder and clears accepted long elapsed without callbacks', async () => {
  const { content, engine } = await fixture()
  try {
    commit(engine.prepareEmptyPump(4, true))
    assert.deepEqual(api.readOriginalSpellGoalEmptyClock(engine), { epoch: 1, clockNative: 0, pumpRemainder: 4 })
    commit(engine.prepareEmptyPump(1, true))
    assert.deepEqual(api.readOriginalSpellGoalEmptyClock(engine), { epoch: 1, clockNative: 0, pumpRemainder: 0 })
    commit(engine.prepareEmptyPump(2, true))
    commit(engine.prepareEmptyPump(3, false))
    assert.deepEqual(api.readOriginalSpellGoalEmptyClock(engine), { epoch: 1, clockNative: 40, pumpRemainder: 0 })
  } finally {
    engine.dispose()
    content.dispose()
  }
})
test('actual empty clock receipt restores its prefix on undo and genuine epoch changes only through restore', async () => {
  const { content, engine } = await fixture()
  try {
    commit(engine.prepareEmptyPump(4, false))
    const before = api.readOriginalSpellGoalEmptyClock(engine),
      saved = engine.snapshot(),
      pending = engine.prepareEmptyPump(1, false)
    pending.preflightApply()
    pending.apply()
    assert.equal(api.readOriginalSpellGoalEmptyClock(engine).clockNative, 40)
    pending.preflightRollback()
    pending.rollback()
    pending.discard()
    assert.deepEqual(api.readOriginalSpellGoalEmptyClock(engine), before)
    commit(engine.prepareEmptyPump(1, false))
    assert.equal(api.readOriginalSpellGoalEmptyClock(engine).clockNative, 40)
    commit(engine.prepareRestore(saved))
    const restored = api.readOriginalSpellGoalEmptyClock(engine)
    assert.deepEqual([restored.clockNative, restored.pumpRemainder], [0, 4])
    assert.equal(restored.epoch > before.epoch, true)
  } finally {
    engine.dispose()
    content.dispose()
  }
})
test('empty clock reader refuses a real queued cell and an inert failed-recovery cell', async () => {
  const { content, engine } = await fixture(),
    h = host()
  try {
    commit(engine.prepareStart(initial(), h.host))
    assert.throws(() => api.readOriginalSpellGoalEmptyClock(engine), /no goal cells/)
    commit(
      engine.preparePump(
        5,
        false,
        host({
          recover(f) {
            return { valid: false, objects: f.objects }
          },
        }).host,
      ),
    )
    assert.equal(engine.snapshot().slots.length, 1)
    assert.equal(engine.snapshot().slots[0]!.dueNative, null)
    assert.throws(() => api.readOriginalSpellGoalEmptyClock(engine), /no goal cells/)
  } finally {
    engine.dispose()
    content.dispose()
  }
})

test('shared animation clock retains committed unrelated goal cells and actor exclusions without executing their bodies', async () => {
  const f = await fixture(),
    h = host(),
    key = commit(f.engine.prepareStart(initial(), h.host)),
    before = f.engine.snapshot(),
    calls = [...h.calls]
  try {
    const clock = api.readOriginalSpellGoalAnimationClock(f.engine)
    assert.deepEqual(clock, { epoch: key.epoch, clockNative: 0, pumpRemainder: 0 })
    assert.equal(Object.isFrozen(clock), true)
    assert.throws(() => api.readOriginalSpellGoalEmptyClock(f.engine), /no goal cells/)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(h.calls, calls)
    f.engine.assertActorSubjectExcluded(f.content, { low: 1, high: 0 }, { low: 99, high: 0 })
    assert.throws(
      () => f.engine.assertActorSubjectExcluded(f.content, { low: 1, high: 0 }, { low: 1, high: 0 }),
      /not excluded/,
    )
    assert.throws(
      () => f.engine.assertActorSubjectExcluded(f.content, { low: 2, high: 0 }, { low: 99, high: 0 }),
      /subject escaped/,
    )
    let guarded = 0
    const reentrant = host({
      validate() {
        assert.throws(() => api.readOriginalSpellGoalAnimationClock(f.engine), /quiescent preparation/)
        guarded++
      },
    })
    commit(f.engine.preparePump(4, false, reentrant.host))
    assert.equal(guarded, 2)
    assert.deepEqual(api.readOriginalSpellGoalAnimationClock(f.engine), {
      epoch: key.epoch,
      clockNative: 0,
      pumpRemainder: 4,
    })
    assert.equal(f.engine.read(key).spellRunId, 1, 'clock observation preserves the actual live goal generation/key')
  } finally {
    f.engine.dispose()
    f.content.dispose()
  }
  assert.throws(() => api.readOriginalSpellGoalAnimationClock(f.engine), /disposed/)
})

// Shared-lane DTOs are owned test data, not a genuine World scheduler grant.
const clock = (clockNative = 0, pumpRemainder = 0) => ({ clockNative, pumpRemainder })
test('fresh shared binding is one-way, expires old receipts and refuses every local allocator, clock and pump entry', async () => {
  const f = await fixture(),
    h = host(),
    empty = f.engine.snapshot(),
    old = f.engine.prepareEmptyPump(0, false)
  assert.throws(() => f.engine.prepareSharedStartBatch([], [], clock(), h.host), /not bound/)
  assert.throws(() => f.engine.snapshotShared(clock()), /not bound/)
  assert.throws(() => f.engine.prepareSharedRestore(empty, clock()), /not bound/)
  f.engine.bindSharedScheduler()
  assert.throws(() => old.apply(), /superseded/)
  old.discard()
  const before = f.engine.snapshotShared(clock()),
    calls = h.calls.length
  for (const action of [
    () => f.engine.bindSharedScheduler(),
    () => f.engine.prepareStart(initial(), h.host),
    () => f.engine.prepareStartBatch([], h.host),
    () => f.engine.prepareEmptyPump(5, false),
    () => f.engine.preparePump(5, false, h.host),
    () => f.engine.readAnimationClock(),
    () => f.engine.readEmptyClock(),
    () => f.engine.snapshot(),
    () => f.engine.prepareRestore(empty),
  ])
    assert.throws(action, rejected)
  assert.equal(h.calls.length, calls)
  assert.deepEqual(f.engine.snapshotShared(clock()), before)
  assert.throws(() => api.default.prototype.bindSharedScheduler.call(Object.create(api.default.prototype)))
  const used = await fixture()
  commit(used.engine.prepareEmptyPump(0, false))
  assert.throws(() => used.engine.bindSharedScheduler(), /fresh empty/)
  const during = await fixture(),
    nested = host({
      validate() {
        assert.throws(() => during.engine.bindSharedScheduler(), /quiescent/)
      },
    })
  commit(during.engine.preparePump(0, false, nested.host))
  f.engine.dispose()
  assert.throws(() => f.engine.snapshotShared(clock()), /disposed/)
})
test('shared allocations retain external physical identity and safe global allocation serials with ordered normal null refusals', async () => {
  const f = await fixture(),
    h = host()
  f.engine.bindSharedScheduler()
  const big = 0x100000005,
    keys = commit(
      f.engine.prepareSharedStartBatch(
        [initial(1), initial(2), initial(3)],
        [{ slot: 45, allocationSerial: big }, null, { slot: 2, allocationSerial: 8 }],
        clock(80, 2),
        h.host,
      ),
    )
  assert.deepEqual(
    keys.map(key => key?.slot ?? null),
    [45, null, 2],
  )
  const saved = f.engine.snapshotShared(clock(80, 2))
  assert.deepEqual(
    saved.slots.map(row => [row.slot, row.serial, row.spellRunId, row.dueNative]),
    [
      [45, big, 1, 85],
      [2, 8, 3, 85],
    ],
  )
  assert.deepEqual([saved.clockNative, saved.pumpRemainder, saved.serial], [80, 2, big + 1])
  assert.equal(
    saved.slots.some(row => Object.hasOwn(row, 'generation')),
    false,
  )
  assert.equal(f.engine.read(keys[0]!).spellRunId, 1)
  const rejectedAllocations = [
    [{ slot: 45, allocationSerial: 9 }],
    [{ slot: 3, allocationSerial: 8 }],
    [{ slot: 216, allocationSerial: 9 }],
    [{ slot: 3, allocationSerial: Number.MAX_SAFE_INTEGER }],
    [{ slot: 3, allocationSerial: -1 }],
    [{ slot: 3, allocationSerial: 9, extra: true }],
    [],
  ]
  for (const choices of rejectedAllocations)
    assert.throws(
      () => f.engine.prepareSharedStartBatch([initial(4)], choices as never, clock(80, 2), h.host),
      rejected,
    )
  assert.throws(
    () =>
      f.engine.prepareSharedStartBatch(
        [initial(4), initial(5)],
        [
          { slot: 3, allocationSerial: 9 },
          { slot: 3, allocationSerial: 10 },
        ],
        clock(80),
        h.host,
      ),
    rejected,
  )
  assert.throws(
    () =>
      f.engine.prepareSharedStartBatch(
        [initial(4), initial(5)],
        [
          { slot: 3, allocationSerial: 9 },
          { slot: 4, allocationSerial: 9 },
        ],
        clock(80),
        h.host,
      ),
    rejected,
  )
  let access = 0
  const hostile = {
    slot: 3,
    get allocationSerial() {
      access++
      return 9
    },
  }
  assert.throws(() => f.engine.prepareSharedStartBatch([initial(4)], [hostile], clock(80), h.host), /own-data/)
  assert.equal(access, 0)
  assert.deepEqual(commit(f.engine.prepareSharedStartBatch([initial(4)], [null], clock(80), h.host)), [null])
  assert.deepEqual(f.engine.snapshotShared(clock(80, 2)), saved)
})
test('shared event selection executes exactly the supplied due cell without local deadline ordering or clock advancement', async () => {
  const f = await fixture(),
    h = host()
  f.engine.bindSharedScheduler()
  const keys = commit(
    f.engine.prepareSharedStartBatch(
      [initial(1), initial(2)],
      [
        { slot: 90, allocationSerial: 20 },
        { slot: 4, allocationSerial: 21 },
      ],
      clock(160),
      h.host,
    ),
  )
  assert.throws(() => f.engine.prepareSharedEvent(keys[0]!, clock(164), h.host), /no due event/)
  assert.throws(() => f.engine.prepareSharedEvent({ ...keys[0]! }, clock(200), h.host), /copied/)
  const chosen = f.engine.prepareSharedEvent(keys[0]!, clock(200, 3), h.host)
  assert.equal(chosen.result.trace.length, 6)
  assert.equal(
    chosen.result.trace.every(row => row.slot === 90),
    true,
  )
  assert.deepEqual(
    h.calls.filter(call => call.startsWith('begin:')),
    ['begin:1'],
  )
  assert.equal(f.engine.snapshotShared(clock(160)).slots.length, 2, 'prepare leaves both live cells intact')
  commit(chosen)
  const remaining = f.engine.snapshotShared(clock(200, 3))
  assert.deepEqual(
    remaining.slots.map(row => [row.slot, row.dueNative]),
    [[4, 165]],
  )
  assert.deepEqual(
    [remaining.clockNative, remaining.pumpRemainder],
    [200, 3],
    'clock is a controller projection, never a lane update',
  )
  const restored = new api.default(f.content)
  restored.bindSharedScheduler()
  const restoredKeys = commit(restored.prepareSharedRestore(remaining, clock(200, 3))),
    restoredHost = host()
  assert.deepEqual(
    restored.snapshotShared(clock(200, 3)),
    remaining,
    'an overdue event retained by the common ledger roundtrips',
  )
  assert.throws(() => restored.read(keys[1]!), rejected)
  const restoredEvent = commit(restored.prepareSharedEvent(restoredKeys[0]!, clock(200, 3), restoredHost.host))
  assert.equal(
    restoredEvent.trace.every(row => row.slot === 4),
    true,
  )
  assert.deepEqual(
    restoredHost.calls.filter(call => call.startsWith('begin:')),
    ['begin:2'],
  )
  assert.equal(restored.snapshotShared(clock(200, 3)).slots.length, 0)
  restored.dispose()
  assert.equal(f.engine.read(keys[1]!).spellRunId, 2)
  assert.throws(() => f.engine.read(keys[0]!), rejected)
  assert.throws(() => f.engine.prepareSharedEvent(keys[0]!, clock(200), h.host), rejected)
  commit(f.engine.prepareSharedEvent(keys[1]!, clock(200), h.host))
  assert.deepEqual(
    h.calls.filter(call => call.startsWith('begin:')),
    ['begin:1', 'begin:2'],
  )
  assert.deepEqual(f.engine.snapshotShared(clock(200)).slots, [])
})
test('selected shared callback and a late participant failure undo through the actual world composer before one successful retry', async () => {
  const f = await fixture(),
    ordinary = host()
  f.engine.bindSharedScheduler()
  const key = commit(
      f.engine.prepareSharedStartBatch([initial()], [{ slot: 17, allocationSerial: 6 }], clock(), ordinary.host),
    )[0]!,
    before = f.engine.snapshotShared(clock())
  let effects = 0,
    publishes = 0,
    staged = 0
  const throwingHost = host({
    beginSpell() {
      staged++
      throw new Error('owned staged host fault')
    },
  })
  assert.throws(() => f.engine.prepareSharedEvent(key, clock(40), throwingHost.host), /owned staged host fault/)
  assert.equal(staged, 1)
  assert.equal(effects, 0)
  assert.deepEqual(f.engine.snapshotShared(clock()), before)
  staged = 0 // Caller aborts its uncommitted staging journal after a host fault.
  const stagedHost = host({
    beginSpell() {
      staged++
    },
  })
  const selected = f.engine.prepareSharedEvent(key, clock(40), stagedHost.host)
  const effect = {
    preflightApply() {},
    apply() {
      effects += staged
    },
    preflightRollback() {},
    rollback() {
      effects -= staged
    },
    publish() {
      publishes++
    },
    discard() {},
  }
  let lateApplied = false
  const late = {
    preflightApply() {},
    apply() {
      lateApplied = true
      throw new Error('owned late apply fault')
    },
    preflightRollback() {},
    rollback() {
      lateApplied = false
    },
    publish() {},
    discard() {},
  }
  const all = api.prepareAuthorityWorldCommit([selected, effect, late])
  all.preflightApply()
  assert.throws(() => all.apply(), /owned late apply fault/)
  assert.equal(effects, 1)
  all.preflightRollback()
  all.rollback()
  all.discard()
  assert.equal(lateApplied, false)
  assert.equal(effects, 0)
  assert.equal(publishes, 0)
  assert.deepEqual(f.engine.snapshotShared(clock()), before)
  assert.equal(f.engine.read(key).spellRunId, 1)
  staged = 0
  const retry = f.engine.prepareSharedEvent(key, clock(40), stagedHost.host),
    done = api.prepareAuthorityWorldCommit([retry, effect])
  done.preflightApply()
  done.apply()
  done.publish()
  done.discard()
  assert.equal(staged, 1)
  assert.equal(effects, 1)
  assert.equal(publishes, 1)
  assert.equal(f.engine.snapshotShared(clock(40)).slots.length, 0)
  assert.throws(() => f.engine.prepareSharedEvent(key, clock(40), stagedHost.host), rejected)
  assert.equal(effects, 1)
})
test('failed selected recovery consumes only its event and retains an inert allocated cell until explicit interruption', async () => {
  const f = await fixture()
  f.engine.bindSharedScheduler()
  const h = host(),
    keys = commit(
      f.engine.prepareSharedStartBatch(
        [initial(1), initial(2)],
        [
          { slot: 100, allocationSerial: 5 },
          { slot: 0, allocationSerial: 6 },
        ],
        clock(),
        h.host,
      ),
    )
  const failed = host({
    recover(frame) {
      return {
        valid: false,
        objects: [frame.objects[0], ref(33), ...frame.objects.slice(2)] as unknown as Frame['objects'],
      }
    },
  })
  const one = commit(f.engine.prepareSharedEvent(keys[0]!, clock(40), failed.host))
  assert.deepEqual(one, { trace: [], completed: [] })
  assert.equal(failed.calls.length, 0)
  assert.deepEqual(
    f.engine.snapshotShared(clock(40)).slots.map(row => [row.slot, row.dueNative, row.objects[1].currentHandle.low]),
    [
      [100, null, 33],
      [0, 5, 3],
    ],
  )
  assert.throws(() => f.engine.prepareSharedEvent(keys[0]!, clock(80), h.host), /no due event/)
  commit(f.engine.prepareInterrupt(keys[0]!, 6, h.host))
  assert.equal(f.engine.read(keys[1]!).spellRunId, 2)
  assert.deepEqual(
    f.engine.snapshotShared(clock(40)).slots.map(row => row.slot),
    [0],
  )
})
test('shared restore cross-checks common clock and retained allocation serial projection while renewing private keys and retaining exact rollback', async () => {
  const f = await fixture(),
    h = host()
  f.engine.bindSharedScheduler()
  const old = commit(
    f.engine.prepareSharedStartBatch(
      [initial(1), initial(2)],
      [
        { slot: 215, allocationSerial: 0x100000005 },
        { slot: 12, allocationSerial: 44 },
      ],
      clock(80, 2),
      h.host,
    ),
  )
  const saved = f.engine.snapshotShared(clock(80, 2)),
    restored = f.engine.prepareSharedRestore(saved, clock(80, 2))
  restored.preflightApply()
  restored.apply()
  assert.throws(() => f.engine.read(old[0]!), rejected)
  assert.equal(f.engine.read(restored.result[0]!).spellRunId, 1)
  restored.preflightRollback()
  restored.rollback()
  restored.discard()
  assert.equal(f.engine.read(old[0]!).spellRunId, 1)
  assert.throws(() => f.engine.read(restored.result[0]!), rejected)
  const fresh = new api.default(f.content)
  fresh.bindSharedScheduler()
  const next = commit(fresh.prepareSharedRestore(saved, clock(80, 2)))
  assert.deepEqual(fresh.snapshotShared(clock(80, 2)), saved)
  assert.throws(() => fresh.read(old[0]!), rejected)
  assert.throws(() => fresh.read({ ...next[0]! }), rejected)
  for (const image of [
    { ...saved, serial: saved.serial + 1 },
    { ...saved, slots: saved.slots.map(row => ({ ...row, serial: 44 })) },
    { ...saved, slots: [{ ...saved.slots[0], serial: Number.MAX_SAFE_INTEGER }] },
    { ...saved, slots: [{ ...saved.slots[0], dueNative: 0 }] },
    { ...saved, clockNative: 81 },
    { ...saved, pumpRemainder: 3 },
  ])
    assert.throws(() => fresh.prepareSharedRestore(image, clock(80, 2)), rejected)
  for (const bad of [clock(-1), clock(80, 5), { ...clock(80), extra: true }])
    assert.throws(() => fresh.snapshotShared(bad), rejected)
  const chosen = fresh.prepareSharedEvent(next[1]!, clock(120), h.host)
  assert.equal(
    chosen.result.trace.every(row => row.slot === 12),
    true,
  )
  commit(chosen)
  const empty = await fixture()
  empty.engine.bindSharedScheduler()
  assert.equal(
    empty.engine.snapshotShared(clock(100)).serial,
    0,
    'retired allocation high-water belongs to the controller, not this legacy payload',
  )
})
test('standalone equal MAIN deadlines are newest first across wrapping serials and reject callback-time insertion', async () => {
  const f = await fixture(),
    h = host(),
    saved = f.engine.snapshot()
  commit(f.engine.prepareRestore({ ...saved, serial: 0xffffffff }))
  commit(f.engine.prepareStart(initial(1), h.host))
  commit(f.engine.prepareStart(initial(2), h.host))
  assert.deepEqual(
    f.engine.snapshot().slots.map(row => row.serial),
    [0xffffffff, 0],
  )
  let refused = 0
  const guarded = host({
    beginSpell(id) {
      assert.throws(() => f.engine.prepareStart(initial(3), h.host), /reentrant/)
      refused++
      guarded.calls.push(`begin:${id}`)
    },
  })
  const pumped = f.engine.preparePump(5, false, guarded.host)
  assert.deepEqual(
    guarded.calls.filter(call => call.startsWith('begin:')),
    ['begin:2', 'begin:1'],
  )
  assert.equal(refused, 2)
  assert.deepEqual(
    pumped.result.trace.filter(row => row.callback === 0x429b50).map(row => row.slot),
    [1, 0],
  )
  commit(pumped)
})
