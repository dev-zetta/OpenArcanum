// SPDX-License-Identifier: GPL-3.0-or-later
// Owned byte-layout and scheduler controls, independent of Source admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNotificationReferences'; export {default as Scheduler} from './server/authority/OriginalAnimationScheduler'",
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
const actor = { low: 0x11223344, high: 0x55667788 },
  nil = { low: 0, high: 0 }
function fixture(destroyed = false, staticObject = false) {
  const calls: string[] = [],
    raw = Buffer.alloc(24)
  raw.writeInt16LE(2)
  raw.fill(0x17, 8)
  return {
    calls,
    raw,
    host: {
      flags() {
        calls.push('flags')
        return destroyed ? 1 : 0
      },
      objectId() {
        calls.push('id')
        return raw
      },
      isStatic() {
        calls.push('static')
        return staticObject
      },
      location() {
        calls.push('location')
        return { low: 0x87654321, high: 0xfedcba98 }
      },
      currentMap() {
        calls.push('map')
        return 2345
      },
    },
  }
}
function completeBytes(reference: any) {
  const b = Buffer.alloc(40)
  Buffer.from(reference.saved.rawObjectId, 'hex').copy(b)
  b.writeUInt32LE(reference.saved.location.low, 24)
  b.writeUInt32LE(reference.saved.location.high, 28)
  b.writeUInt32LE(reference.saved.mapId, 32)
  Buffer.from(reference.saved.reservedTail, 'hex').copy(b, 36)
  return b
}
function assertWritten(actual: any, range: number[], a: Buffer, b: Buffer) {
  assert.deepEqual(Object.keys(actual.knownBytes).map(Number), range)
  for (const i of range) {
    assert.equal(actual.knownBytes[i], a[i])
    assert.equal(actual.knownBytes[i], b[i])
  }
  for (let i = 0; i < 40; i++) if (!range.includes(i)) assert.equal(actual.knownBytes[i], undefined)
}
const span = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => a + i)
test('fresh null goal notification writes only native tag LOCATION and map while preserving unknown padding', () => {
  const f = fixture(),
    r = api.captureOriginalNotificationWrites(nil, f.host)
  assert.deepEqual(f.calls, [])
  const a = completeBytes(api.captureOriginalNotificationReference(nil, Buffer.alloc(40, 0x71), f.host)),
    b = completeBytes(api.captureOriginalNotificationReference(nil, Buffer.alloc(40, 0xe3), f.host))
  assertWritten(r, [0, 1, ...span(24, 36)], a, b)
  assert.equal(r.knownBytes[2], undefined)
  assert.equal(r.knownBytes[8], undefined)
  assert.equal(r.knownBytes[36], undefined)
})
test('fresh dynamic notification copies all original ObjectID bytes without inventing the reserved tail', () => {
  const f = fixture(),
    r = api.captureOriginalNotificationWrites(actor, f.host)
  assert.deepEqual(f.calls, ['flags', 'id', 'static', 'map'])
  const a = completeBytes(api.captureOriginalNotificationReference(actor, Buffer.alloc(40, 0x71), f.host)),
    b = completeBytes(api.captureOriginalNotificationReference(actor, Buffer.alloc(40, 0xe3), f.host))
  assertWritten(r, span(0, 36), a, b)
  f.raw.fill(0)
  assert.equal(r.knownBytes[8], 0x17)
  assert.equal(Object.isFrozen(r) && Object.isFrozen(r.currentHandle) && Object.isFrozen(r.knownBytes), true)
  assert.equal(Reflect.set(r.knownBytes, 36, 0), false)
})
test('fresh static notification preserves exact saved location map and native provider ordering', () => {
  const f = fixture(false, true),
    r = api.captureOriginalNotificationWrites(actor, f.host)
  assert.deepEqual(f.calls, ['flags', 'id', 'static', 'location', 'map'])
  const a = completeBytes(api.captureOriginalNotificationReference(actor, Buffer.alloc(40, 0x71), f.host)),
    b = completeBytes(api.captureOriginalNotificationReference(actor, Buffer.alloc(40, 0xe3), f.host))
  assertWritten(r, span(0, 36), a, b)
  assert.equal(r.knownBytes[24], 0x21)
  assert.equal(r.knownBytes[31], 0xfe)
})
test('fresh destroyed notification preserves unknown ObjectID union bytes around the native beef sentinel', () => {
  const f = fixture(true),
    r = api.captureOriginalNotificationWrites(actor, f.host)
  assert.deepEqual(f.calls, ['flags'])
  const a = completeBytes(api.captureOriginalNotificationReference(actor, Buffer.alloc(40, 0x71), f.host)),
    b = completeBytes(api.captureOriginalNotificationReference(actor, Buffer.alloc(40, 0xe3), f.host))
  assertWritten(r, [0, 1, ...span(8, 12), ...span(24, 36)], a, b)
  assert.equal(r.knownBytes[8], 0xef)
  assert.equal(r.knownBytes[9], 0xbe)
})
test('sparse goal notification rejects forged asynchronous and accessor suppliers without granting object authority', () => {
  let calls = 0
  const f = fixture(),
    proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('supplier')
        },
        getPrototypeOf() {
          calls++
          throw Error('supplier')
        },
      },
    )
  assert.throws(() => api.captureOriginalNotificationWrites(actor, proxy))
  assert.equal(calls, 0)
  const bad = {
    ...f.host,
    get flags() {
      calls++
      throw Error('getter')
    },
  }
  assert.throws(() => api.captureOriginalNotificationWrites(actor, bad))
  assert.equal(calls, 0)
  assert.throws(() => api.captureOriginalNotificationWrites(actor, { ...f.host, flags: async () => 0 }), /synchronous/)
  assert.throws(() => api.captureOriginalNotificationWrites({ low: -1, high: 0 }, f.host))
  assert.deepEqual(f.calls, [])
})
function commit(r: any) {
  r.preflightApply()
  r.apply()
  r.publish()
  r.discard()
}
test('fidget uses a distinct real allocation and its five-unit registration deadline in the common scheduler', () => {
  const s = new api.Scheduler(),
    p = s.begin(),
    attack = p.allocate('attack', 'npc'),
    idle = p.allocate('fidget', 'pc')
  assert.equal(attack === idle, false)
  assert.equal(p.cell(idle).lane, 'fidget')
  assert.equal(p.cell(attack).slot, 0)
  assert.equal(p.cell(idle).slot, 1)
  p.schedule(idle, 5)
  p.schedule(attack, 10)
  commit(p.seal())
  const q = s.begin()
  q.advanceClock(5, false)
  q.beginPump()
  const first = q.peekDue()
  assert.equal(first.key === idle, true)
  assert.equal(first.dueNative, 5)
  q.takeDue(first.eventId)
  q.finishEvent(idle)
  assert.equal(q.peekDue().key === attack, true)
  q.takeDue(q.peekDue().eventId)
  q.finishEvent(attack)
  q.finishPump()
  commit(q.seal())
  s.dispose()
})
test('fidget registration rollback restores physical allocation queue identity and idle snapshot before retry', () => {
  const s = new api.Scheduler(),
    before = s.snapshot(),
    p = s.begin(),
    key = p.allocate('fidget', 'pc')
  p.schedule(key, 5)
  const r = p.seal()
  r.preflightApply()
  r.apply()
  r.preflightRollback()
  r.rollback()
  r.discard()
  assert.deepEqual(s.snapshot(), before)
  const q = s.begin(),
    retry = q.allocate('fidget', 'pc')
  assert.equal(retry === key, false)
  q.schedule(retry, 5)
  commit(q.seal())
  const image = s.snapshot()
  assert.equal(image.cells[0].lane, 'fidget')
  assert.equal(image.main[0].dueNative, 5)
  s.dispose()
})
test('selected fidget interval writes only CFC and preserves retained path and extra-target data through rollback and retry', () => {
  const s = new api.Scheduler(),
    seed = s.begin(),
    run = seed.allocate('run', 'old'),
    raw = structuredClone(seed.readScratch(run))
  raw.path.flags = 0x123
  raw.path.index = 4
  raw.path.count = 8
  raw.path.directions[199] = 7
  raw.extraTarget = { low: 123, high: 456 }
  raw.frameIntervalMs = 77
  seed.stageScratch(run, raw)
  seed.release(run)
  const idle = seed.allocate('fidget', 'pc')
  seed.schedule(idle, 5)
  commit(seed.seal())
  const before = s.snapshot()
  const p = s.begin()
  p.advanceClock(5, false)
  p.beginPump()
  const event = p.peekDue()
  p.takeDue(event.eventId)
  const scratch = p.readScratch(idle)
  p.stageFidgetFrameInterval(idle, 83)
  const changed = p.readScratch(idle)
  assert.equal(changed.path === scratch.path, true)
  assert.equal(changed.extraTarget === scratch.extraTarget, true)
  assert.equal(changed.frameIntervalMs, 83)
  assert.equal(changed.path.flags, 1, 'native slot retirement reset flags before the fidget allocation')
  assert.equal(changed.path.directions[199], 7)
  const r = p.seal()
  r.preflightApply()
  r.apply()
  r.preflightRollback()
  r.rollback()
  r.discard()
  assert.deepEqual(s.snapshot(), before)
  const retry = s.begin()
  retry.advanceClock(5, false)
  retry.beginPump()
  retry.takeDue(retry.peekDue().eventId)
  retry.stageFidgetFrameInterval(idle, 83)
  retry.finishEvent(idle)
  retry.finishPump()
  commit(retry.seal())
  assert.equal(s.snapshot().physicalScratch[0].frameIntervalMs, 83)
  s.dispose()
})
test('fidget interval rejects unselected other-lane foreign and retired allocations without granting path writes', () => {
  const s = new api.Scheduler(),
    p = s.begin(),
    idle = p.allocate('fidget', 'pc'),
    other = p.allocate('fidget', 'other'),
    run = p.allocate('run', 'npc')
  assert.throws(() => p.stageFidgetFrameInterval(idle, 100), /selected fidget event/)
  p.schedule(idle, 5)
  p.advanceClock(5, false)
  p.beginPump()
  p.takeDue(p.peekDue().eventId)
  assert.throws(() => p.stageFidgetFrameInterval(other, 100), /selected fidget event/)
  assert.throws(() => p.stageFidgetFrameInterval(run, 100), /selected fidget event/)
  assert.throws(
    () => p.stageScratch(idle, p.readScratch(idle)),
    /actual Run\/Heal\/Attack\/PC-move or selected PC-turn path scratch required/,
  )
  assert.throws(() => p.stageFidgetFrameInterval(idle, -1), /bounded/)
  assert.throws(() => p.stageFidgetFrameInterval(Object.freeze({}), 100))
  p.stageFidgetFrameInterval(idle, 0)
  p.finishEvent(idle)
  p.finishPump()
  commit(p.seal())
  assert.throws(() => p.stageFidgetFrameInterval(idle, 100), /sealed or discarded/)
  s.dispose()
})

test('selected fidget termination preserves the physical bank except path owner depth and bit0 through undo and retry', () => {
  const s = new api.Scheduler(),
    seed = s.begin(),
    key = seed.allocate('fidget', 'owned:npc')
  seed.schedule(key, 5)
  commit(seed.seal())
  const image = structuredClone(s.checkpoint()),
    bank = image.physicalScratch[0]
  bank.path.flags = 8
  bank.path.ownerDepth = 4
  bank.path.index = 3
  bank.path.count = 9
  bank.path.directions[199] = 7
  bank.extraTarget = { low: 123, high: 456 }
  bank.frameIntervalMs = 125
  commit(s.prepareRestore(image))
  const before = s.checkpoint(),
    p = s.begin(),
    actual = p.cells()[0].key
  p.advanceClock(5, false)
  p.beginPump()
  p.takeDue(p.peekDue().eventId)
  p.resetFidgetPathOnTerminate(actual)
  const after = p.readScratch(actual)
  assert.deepEqual(after, {
    ...before.physicalScratch[0],
    path: { ...before.physicalScratch[0].path, flags: 9, ownerDepth: -1 },
  })
  const receipt = p.seal()
  receipt.apply()
  receipt.rollback()
  receipt.discard()
  assert.deepEqual(s.checkpoint(), before)
  const retry = s.begin()
  retry.advanceClock(5, false)
  retry.beginPump()
  retry.takeDue(retry.peekDue().eventId)
  retry.resetFidgetPathOnTerminate(retry.cells()[0].key)
  retry.finishEvent(retry.cells()[0].key)
  retry.finishPump()
  commit(retry.seal())
  assert.equal(s.checkpoint().physicalScratch[0].path.flags, 9)
  assert.equal(s.checkpoint().physicalScratch[0].path.ownerDepth, -1)
  s.dispose()
})

test('fidget path termination rejects unselected foreign other-lane and expired keys', () => {
  const s = new api.Scheduler(),
    p = s.begin(),
    idle = p.allocate('fidget', 'owned:npc'),
    other = p.allocate('fidget', 'other'),
    attack = p.allocate('attack', 'attacker'),
    foreign = new api.Scheduler(),
    q = foreign.begin(),
    foreignKey = q.allocate('fidget', 'owned:npc')
  assert.throws(() => p.resetFidgetPathOnTerminate(idle), /selected fidget termination/)
  p.schedule(idle, 5)
  p.advanceClock(5, false)
  p.beginPump()
  p.takeDue(p.peekDue().eventId)
  for (const key of [other, attack, foreignKey, Object.freeze({})])
    assert.throws(() => p.resetFidgetPathOnTerminate(key))
  p.resetFidgetPathOnTerminate(idle)
  p.finishEvent(idle)
  p.release(idle)
  assert.throws(() => p.resetFidgetPathOnTerminate(idle))
  p.finishPump()
  commit(p.seal())
  assert.throws(() => p.resetFidgetPathOnTerminate(idle))
  q.discard()
  foreign.dispose()
  s.dispose()
})
