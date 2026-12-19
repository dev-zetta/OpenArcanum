// SPDX-License-Identifier: GPL-3.0-or-later
// Owned detached records/hosts; no world, original bootstrap or renderer claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalPositionNotifications';
    export * from './server/authority/OriginalNotificationReferences';
    export {OriginalObjectPool} from '@openarcanum/original-formats/maps/OriginalObjectPool';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-position-notifications.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const at = (milliseconds = 0, days = 0) => ({ days, milliseconds })
function reference(id = 1) {
  const raw = Buffer.alloc(24, 0xab)
  raw.writeInt16LE(2)
  raw.writeUInt32LE(id, 8)
  return {
    currentHandle: { low: id, high: 0 },
    saved: { rawObjectId: raw.toString('hex'), location: { low: 0, high: 0 }, mapId: 7, reservedTail: '78563412' },
  }
}
function fixture(options: Record<string, unknown> = {}) {
  const queue = new api.OriginalPositionNotifications({ gameTime: at(), ...options }),
    calls: string[] = []
  const host: any = {
    validate(ref: any) {
      calls.push(`dispatch:${ref.currentHandle.low}`)
      return { valid: true, reference: ref, reason: 'accepted' }
    },
    refresh(ref: any, mode: number) {
      calls.push(`refresh:${ref.currentHandle.low}:${mode}`)
    },
    recapture(ref: any) {
      calls.push(`capture:${ref.currentHandle.low}`)
      return ref
    },
    isValidHandle(handle: any) {
      calls.push(`promotion:${handle.low}`)
      return true
    },
  }
  return { queue, calls, host }
}
function enqueue(queue: any, id = 1, forceMain = false) {
  const participant = queue.prepareEnqueue(reference(id), { forceMain })
  participant.apply()
  return participant
}
const ids = (list: any[]) => list.map(row => row.reference.currentHandle.low)

test('notification32 uses one game millisecond and waits for its due clock', () => {
  const f = fixture(),
    tx = enqueue(f.queue, 4)
  assert.deepEqual(tx.due, at(1))
  assert.equal(tx.lane, 'main')
  assert.equal(f.queue.pump(at(), f.host).processed, 0)
  assert.deepEqual(f.calls, [])
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.dispatched, 1)
  assert.deepEqual(f.calls, ['dispatch:4', 'refresh:4:2'])
  f.queue.assertDrained()
})
test('unsigned DateTime ordering and native strict-midnight wrapping remain distinct', () => {
  const compare = api.compareOriginalNotificationTimes,
    add = api.originalNotificationAfterOneMillisecond
  assert.equal(compare(at(0, 0xffffffff), at(0, 0)), 1)
  assert.equal(compare(at(0xffffffff), at(0)), 1)
  assert.equal(compare(at(900, 3), at(901, 3)), -1)
  assert.equal(compare(at(900, 3), at(900, 3)), 0)
  assert.deepEqual(add(at(86399999)), at(86400000))
  assert.deepEqual(add(at(86400000)), at(1, 1))
  assert.deepEqual(add(at(86400000, 0xffffffff)), at(1, 0))
  assert.deepEqual(add(at(0xffffffff, 3)), at(0, 3))
})
test('equal-time requests dispatch newest first and repeated target IDs are separate nodes', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  enqueue(f.queue, 2)
  enqueue(f.queue, 1)
  assert.deepEqual(ids(f.queue.inspect().main), [1, 2, 1])
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.processed, 3)
  assert.equal(result.dispatched, 3)
  assert.deepEqual(f.calls, ['dispatch:1', 'refresh:1:2', 'dispatch:2', 'refresh:2:2', 'dispatch:1', 'refresh:1:2'])
})
test('due node is already consumed before validation, and validation rejection never refreshes', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  enqueue(f.queue, 2)
  f.host.validate = (ref: any) => {
    assert.equal(
      f.queue.inspect().main.some((row: any) => row.reference.currentHandle.low === ref.currentHandle.low),
      false,
    )
    f.calls.push(`dispatch:${ref.currentHandle.low}`)
    return { valid: false, reference: ref, reason: 'destroyed' }
  }
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.processed, 2)
  assert.equal(result.dropped, 2)
  assert.equal(result.dispatched, 0)
  assert.deepEqual(
    result.diagnostics.map((row: any) => row.reason),
    ['destroyed', 'destroyed'],
  )
  f.queue.assertDrained()
})
test('accepted zero current handle consumes without invoking the mode2 refresh host', () => {
  for (const savedNull of [false, true]) {
    const f = fixture(),
      ref = reference()
    ref.currentHandle = { low: 0, high: 0 }
    if (savedNull) ref.saved.rawObjectId = '00'.repeat(24)
    const tx = f.queue.prepareEnqueue(ref, { forceMain: false })
    tx.apply()
    f.host.validate = (input: any) => ({
      valid: true,
      reference: input,
      reason: savedNull ? 'saved-null' : 'zero-handle-skipped',
    })
    f.host.refresh = () => {
      throw Error('zero handle must never refresh')
    }
    const result = f.queue.pump(at(1), f.host)
    assert.equal(result.processed, 1)
    assert.equal(result.skippedNull, 1)
    assert.equal(result.dispatched, 0)
    assert.equal(result.fault, null)
  }
})
test('ordinary synchronous handler return values never request a retry', () => {
  for (const returned of [undefined, null, 0, 1, false, true, 'owned scalar']) {
    const f = fixture()
    enqueue(f.queue)
    let calls = 0
    f.host.refresh = () => {
      calls++
      return returned
    }
    assert.equal(f.queue.pump(at(1), f.host).fault, null)
    assert.equal(f.queue.pump(at(2), f.host).processed, 0)
    assert.equal(calls, 1)
  }
})
test('dispatch uses the validated current handle while preserving all saved raw bytes', () => {
  const f = fixture(),
    original = reference(5)
  enqueue(f.queue, 5)
  f.host.validate = (input: any) => ({
    valid: true,
    reference: { ...input, currentHandle: { low: 9, high: 8 } },
    reason: 'accepted',
  })
  f.host.refresh = (input: any, mode: number) => {
    assert.deepEqual(input.currentHandle, { low: 9, high: 8 })
    assert.deepEqual(input.saved, original.saved)
    assert.equal(mode, 2)
  }
  assert.equal(f.queue.pump(at(1), f.host).dispatched, 1)
})
test('pending nodes are validated and recaptured during promotion; equal-time reinsertion is observable', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  f.host.refresh = (ref: any) => {
    if (ref.currentHandle.low === 1) {
      enqueue(f.queue, 2)
      enqueue(f.queue, 3)
      enqueue(f.queue, 4, true)
      assert.deepEqual(ids(f.queue.inspect().pending), [3, 2])
      assert.deepEqual(ids(f.queue.inspect().main), [4])
    }
  }
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.promoted, 2)
  assert.equal(result.promotionDropped, 0)
  assert.deepEqual(f.calls, ['dispatch:1', 'promotion:3', 'capture:3', 'promotion:2', 'capture:2'])
  assert.deepEqual(ids(f.queue.inspect().main), [2, 3, 4])
  assert.deepEqual(f.queue.inspect().pending, [])
})
test('rejected pending promotion is consumed without capture or a future retry', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  const pool = new api.OriginalObjectPool({ initialGeneration: 7, maxSlots: 2 }),
    stale = pool.allocate()
  pool.release(stale)
  f.host.refresh = () => {
    const ref = reference(7)
    ref.currentHandle = stale
    const tx = f.queue.prepareEnqueue(ref, { forceMain: false })
    tx.apply()
  }
  f.host.isValidHandle = (handle: any) => pool.isValidHandle(handle)
  f.host.recapture = () => {
    throw Error('invalid pending node must not capture')
  }
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.promotionDropped, 1)
  assert.equal(result.promoted, 0)
  assert.equal(result.fault, null)
  f.queue.assertDrained()
})
test('promotion rereads source identity without altering the original due time', () => {
  const f = fixture(),
    pool = new api.OriginalObjectPool({ initialGeneration: 9, maxSlots: 2 }),
    live = pool.allocate()
  enqueue(f.queue, 1)
  f.host.refresh = () => {
    const ref = reference(2)
    ref.currentHandle = live
    const tx = f.queue.prepareEnqueue(ref, { forceMain: false })
    tx.apply()
  }
  f.host.isValidHandle = (handle: any) => pool.isValidHandle(handle)
  f.host.recapture = (ref: any) =>
    api.recaptureOriginalNotificationReference(ref, {
      flags: () => 0,
      objectId: () => Buffer.from(reference(12).saved.rawObjectId, 'hex'),
      isStatic: () => true,
      location: () => ({ low: 501, high: 9 }),
      currentMap: () => 93,
    })
  assert.equal(f.queue.pump(at(1), f.host).promoted, 1)
  const node = f.queue.inspect().main[0]
  assert.equal(node.reference.currentHandle.low, live.low)
  assert.equal(node.reference.saved.rawObjectId, reference(12).saved.rawObjectId)
  assert.deepEqual(node.reference.saved.location, { low: 501, high: 9 })
  assert.equal(node.reference.saved.mapId, 93)
  assert.deepEqual(node.due, at(2))
  assert.equal(node.id, 2)
})
test('native null and Destroyed pending recapture promotes, then normal validation clears the handle before refresh', () => {
  const f = fixture(),
    pool = new api.OriginalObjectPool({ initialGeneration: 13, maxSlots: 2 }),
    live = pool.allocate()
  enqueue(f.queue, 1)
  f.host.isValidHandle = (handle: any) => pool.isValidHandle(handle)
  f.host.refresh = (ref: any) => {
    if (ref.currentHandle.low !== 1) throw Error('recaptured null must not refresh')
    const destroyed = reference(2)
    destroyed.currentHandle = live
    const full = f.queue.prepareEnqueue(destroyed, { forceMain: false })
    full.apply()
    const empty = reference(3)
    empty.currentHandle = { low: 0, high: 0 }
    const tx = f.queue.prepareEnqueue(empty, { forceMain: false })
    tx.apply()
  }
  f.host.recapture = (ref: any) =>
    api.recaptureOriginalNotificationReference(ref, {
      flags: () => 1,
      objectId: () => {
        throw Error('Destroyed does not read ID')
      },
      isStatic: () => {
        throw Error('Destroyed does not read static')
      },
      location: () => {
        throw Error('unreachable')
      },
      currentMap: () => {
        throw Error('unreachable')
      },
    })
  assert.equal(f.queue.pump(at(1), f.host).promoted, 2)
  const rows = f.queue.inspect().main
  assert.equal(
    rows.every((row: any) => row.reference.saved.rawObjectId.startsWith('0000')),
    true,
  )
  assert.equal(rows[0].reference.saved.rawObjectId.slice(16, 24), 'efbeefbe')
  f.host.validate = (ref: any) =>
    api.validateOriginalNotificationReference(ref, {
      clearingObjects: () => {
        throw Error('saved null skips clearing')
      },
      isValidHandle: () => {
        throw Error('saved null skips validity')
      },
      flags: () => {
        throw Error('saved null skips flags')
      },
      currentMap: () => {
        throw Error('unreachable')
      },
      warmupLocation: () => {
        throw Error('unreachable')
      },
      lookup: () => {
        throw Error('unreachable')
      },
    })
  const result = f.queue.pump(at(2), f.host)
  assert.equal(result.skippedNull, 2)
  assert.equal(result.dispatched, 0)
  assert.equal(result.fault, null)
})
test('prepared enqueue rolls back exactly, discarded work stays absent, and rollback does not revive an old prepared cap', () => {
  const f = fixture(),
    first = f.queue.prepareEnqueue(reference(1), { forceMain: false }),
    old = f.queue.prepareEnqueue(reference(2), { forceMain: false })
  first.apply()
  first.preflightRollback()
  first.rollback()
  assert.deepEqual(f.queue.inspect().main, [])
  assert.throws(() => old.apply(), /superseded/)
  const cancelled = f.queue.prepareEnqueue(reference(), { forceMain: false })
  cancelled.rollback()
  assert.throws(() => cancelled.apply(), /superseded/)
  const discarded = f.queue.prepareEnqueue(reference(), { forceMain: false })
  discarded.discard()
  assert.throws(() => discarded.apply(), /superseded/)
})
test('subsequent clock/pump mutations reject stale prepared apply and rollback', () => {
  const f = fixture(),
    old = f.queue.prepareEnqueue(reference(), { forceMain: false })
  f.queue.pump(at(), f.host)
  assert.throws(() => old.apply(), /superseded/)
  const applied = enqueue(f.queue)
  f.queue.pump(at(1), f.host)
  assert.throws(() => applied.preflightRollback(), /superseded/)
  assert.throws(() => applied.rollback(), /superseded/)
})
test('throwing refresh preserves earlier successful work and freezes after consuming the failed node', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  enqueue(f.queue, 2)
  enqueue(f.queue, 3)
  f.host.refresh = (ref: any) => {
    f.calls.push(`done:${ref.currentHandle.low}`)
    if (ref.currentHandle.low === 2) throw Error('owned refresh fault')
  }
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.processed, 2)
  assert.equal(result.dispatched, 1)
  assert.match(result.fault, /owned refresh fault/)
  assert.deepEqual(ids(f.queue.inspect().main), [1])
  assert.throws(() => f.queue.pump(at(2), f.host), /faulted/)
  assert.throws(() => enqueue(f.queue, 8), /faulted/)
})
test('empty dispatch exceptions freeze before later work or pending promotion while preserving earlier commits', () => {
  for (const thrown of ['', Error('')]) {
    const f = fixture()
    enqueue(f.queue, 1)
    enqueue(f.queue, 2)
    enqueue(f.queue, 3)
    const completed: number[] = []
    f.host.refresh = (ref: any) => {
      completed.push(ref.currentHandle.low)
      if (ref.currentHandle.low === 2) {
        enqueue(f.queue, 7)
        throw thrown
      }
    }
    const result = f.queue.pump(at(1), f.host)
    assert.equal(typeof result.fault, 'string')
    assert.ok(result.fault.length > 0)
    assert.equal(result.processed, 2)
    assert.equal(result.dispatched, 1)
    assert.equal(result.promoted, 0)
    assert.deepEqual(completed, [3, 2])
    assert.deepEqual(ids(f.queue.inspect().main), [1])
    assert.deepEqual(ids(f.queue.inspect().pending), [7])
    assert.equal(
      f.calls.some(call => call.startsWith('promotion:') || call.startsWith('capture:')),
      false,
    )
    assert.throws(() => f.queue.assertDrained(), /faulted/)
    assert.throws(() => enqueue(f.queue, 9), /faulted/)
    assert.throws(() => f.queue.pump(at(2), f.host), /faulted/)
  }
})
test('empty promotion exceptions consume the failed node and stop later promotion callbacks', () => {
  for (const thrown of ['', Error('')]) {
    const f = fixture()
    enqueue(f.queue, 1)
    f.host.refresh = () => {
      enqueue(f.queue, 2)
      enqueue(f.queue, 3)
    }
    const captured: number[] = []
    f.host.recapture = (ref: any) => {
      captured.push(ref.currentHandle.low)
      if (ref.currentHandle.low === 3) throw thrown
      return ref
    }
    const result = f.queue.pump(at(1), f.host)
    assert.equal(typeof result.fault, 'string')
    assert.ok(result.fault.length > 0)
    assert.equal(result.processed, 1)
    assert.equal(result.dispatched, 1)
    assert.equal(result.promoted, 0)
    assert.deepEqual(captured, [3])
    assert.deepEqual(ids(f.queue.inspect().pending), [2])
    assert.deepEqual(f.queue.inspect().main, [])
    assert.equal(result.diagnostics.at(-1).phase, 'promotion')
    assert.ok(result.diagnostics.at(-1).reason.length > 0)
    assert.throws(() => f.queue.assertDrained(), /faulted/)
    assert.throws(() => enqueue(f.queue, 9), /faulted/)
    assert.throws(() => f.queue.pump(at(2), f.host), /faulted/)
  }
})
test('async or object host results fault without an automatic retry', () => {
  for (const phase of ['validation', 'refresh', 'promotion']) {
    const f = fixture()
    enqueue(f.queue)
    if (phase === 'validation') f.host.validate = () => Promise.resolve({ valid: true, reference: reference() })
    if (phase === 'refresh') f.host.refresh = () => Promise.resolve(1)
    if (phase === 'promotion') {
      f.host.refresh = () => {
        enqueue(f.queue, 2)
      }
      f.host.recapture = () => Promise.resolve(reference(2))
    }
    const result = f.queue.pump(at(1), f.host)
    assert.match(result.fault, /synchronously|plain|data/)
    assert.throws(() => f.queue.pump(at(2), f.host), /faulted/)
  }
})
test('a promotion fault consumes only the current pending node and freezes the remaining lane', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  f.host.refresh = () => {
    enqueue(f.queue, 2)
    enqueue(f.queue, 3)
  }
  f.host.recapture = () => {
    assert.equal(f.queue.inspect().processing, false)
    assert.deepEqual(ids(f.queue.inspect().pending), [2])
    throw Error('owned capture fault')
  }
  const result = f.queue.pump(at(1), f.host)
  assert.match(result.fault, /owned capture fault/)
  assert.deepEqual(ids(f.queue.inspect().pending), [2])
  assert.deepEqual(f.queue.inspect().main, [])
  assert.equal(result.diagnostics.at(-1).phase, 'promotion')
  assert.throws(() => f.queue.pump(at(2), f.host), /faulted/)
})
test('promotion capture queue mutation is an explicit unsupported reentrancy boundary', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  f.host.refresh = () => {
    enqueue(f.queue, 2)
    enqueue(f.queue, 3)
  }
  f.host.recapture = (ref: any) => {
    enqueue(f.queue, 9)
    return ref
  }
  const result = f.queue.pump(at(1), f.host)
  assert.match(result.fault, /capture must not mutate/)
  assert.deepEqual(ids(f.queue.inspect().main), [9])
  assert.deepEqual(ids(f.queue.inspect().pending), [2])
  assert.equal(result.promoted, 0)
})
test('validation cannot rewrite saved identity and object refresh results cannot masquerade as success', () => {
  for (const operation of ['identity', 'object']) {
    const f = fixture()
    enqueue(f.queue, 1)
    if (operation === 'identity')
      f.host.validate = (ref: any) => ({
        valid: true,
        reference: { ...ref, saved: { ...ref.saved, mapId: 99 } },
        reason: 'accepted',
      })
    else f.host.refresh = () => ({ unexpected: true })
    assert.match(f.queue.pump(at(1), f.host).fault, /saved reference|unsupported object/)
    assert.deepEqual(f.queue.inspect().main, [])
  }
})
test('caught recursive pump and disposal attempts still poison the outer host callback', () => {
  for (const operation of ['pump', 'dispose']) {
    const f = fixture()
    enqueue(f.queue)
    f.host.refresh = () => {
      try {
        if (operation === 'pump') f.queue.pump(at(1), f.host)
        else f.queue.dispose()
      } catch {
        /* host cannot hide a rejected nested operation */
      }
    }
    assert.match(f.queue.pump(at(1), f.host).fault, /reentrant|dispose/)
  }
})
test('map-close32 clears all main and pending saved-map values without pretending to close the world', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  enqueue(f.queue, 2)
  f.host.refresh = () => {
    enqueue(f.queue, 3)
    const other = reference(4)
    other.saved.mapId = 999
    const tx = f.queue.prepareEnqueue(other, { forceMain: true })
    tx.apply()
    assert.equal(f.queue.inspect().pending.length, 1)
    f.queue.clearForMapClose32()
  }
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.processed, 1)
  assert.equal(result.promoted, 0)
  f.queue.assertDrained()
})
test('isolated lane budget consumes501 and yields remaining due work without rolling back', () => {
  const f = fixture()
  for (let i = 0; i < 502; i++) enqueue(f.queue, i + 1)
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.processed, 501)
  assert.equal(result.budgetReached, true)
  assert.equal(result.fault, null)
  assert.equal(f.queue.inspect().main.length, 1)
  assert.equal(f.queue.pump(at(1), f.host).processed, 1)
})
test('inspection is detached/frozen and checkpoint admission requires drained lists', () => {
  const f = fixture(),
    ref = reference(),
    tx = f.queue.prepareEnqueue(ref, { forceMain: false })
  tx.apply()
  ref.currentHandle.low = 99
  ref.saved.location.low = 77
  const snapshot = f.queue.inspect()
  assert.equal(snapshot.main[0].reference.currentHandle.low, 1)
  assert.equal(snapshot.main[0].reference.saved.location.low, 0)
  assert.equal(Object.isFrozen(snapshot), true)
  assert.equal(Object.isFrozen(snapshot.main), true)
  assert.equal(Object.isFrozen(snapshot.main[0].reference.saved), true)
  assert.match(snapshot.scope, /not an admitted save/)
  assert.throws(() => f.queue.assertDrained(), /drained/)
  f.queue.pump(at(1), f.host)
  f.queue.assertDrained()
})
test('disposed queue expires prepared capabilities and releases private lists', () => {
  const f = fixture(),
    tx = f.queue.prepareEnqueue(reference(), { forceMain: false })
  enqueue(f.queue, 2)
  f.queue.dispose()
  f.queue.dispose()
  assert.throws(() => tx.apply(), /disposed/)
  assert.throws(() => tx.rollback(), /disposed/)
  assert.throws(() => f.queue.inspect(), /disposed/)
  assert.throws(() => f.queue.pump(at(1), f.host), /disposed/)
  assert.throws(() => f.queue.assertDrained(), /disposed/)
})
test('invalid plain-data boundaries and overflow admission fail before changing queue contents', () => {
  assert.throws(() => fixture({ maxNodes: 0 }), /admission/)
  assert.throws(() => fixture({ gameTime: at(-1) }), /DWORD/)
  const f = fixture({ maxNodes: 1 })
  enqueue(f.queue)
  assert.throws(() => enqueue(f.queue, 2), /admission/)
  const before = f.queue.inspect()
  assert.throws(() => f.queue.prepareEnqueue(reference(), { forceMain: 1 }), /boolean/)
  assert.deepEqual(f.queue.inspect(), before)
  const other = fixture()
  const accessor = Object.defineProperty({}, 'days', {
    get(): never {
      throw Error('must not invoke getter')
    },
  })
  assert.throws(() => other.queue.pump(accessor, other.host), /missing|accessor/)
  assert.throws(() => other.queue.prepareEnqueue(new Proxy(reference(), {}), { forceMain: false }), {
    code: 'UNSUPPORTED_ORIGINAL_NOTIFICATION_REFERENCE',
  })
})

test('atomic batch uses the candidate script clock without advancing the last-pumped calendar', () => {
  const f = fixture(),
    tx = f.queue.prepareBatch(
      [
        { reference: reference(3), forceMain: false },
        { reference: reference(4), forceMain: false },
      ],
      { gameTime: at(900), clearForMapClose32: false },
    )
  assert.deepEqual(f.queue.inspect().main, [])
  assert.deepEqual(
    tx.notifications.map((row: any) => ({ id: row.id, due: row.due, lane: row.lane })),
    [
      { id: 1, due: at(901), lane: 'main' },
      { id: 2, due: at(901), lane: 'main' },
    ],
  )
  tx.apply()
  assert.deepEqual(f.queue.inspect().gameTime, at())
  assert.deepEqual(ids(f.queue.inspect().main), [4, 3])
  assert.equal(f.queue.pump(at(899), f.host).processed, 0)
  assert.equal(f.queue.pump(at(900), f.host).processed, 0)
  assert.equal(f.queue.pump(at(901), f.host).processed, 2)
  assert.deepEqual(f.calls, ['dispatch:4', 'refresh:4:2', 'dispatch:3', 'refresh:3:2'])
})
test('one batch rolls back a map-close clear and every new request without the separate-enqueue epoch conflict', () => {
  const f = fixture()
  enqueue(f.queue, 8)
  enqueue(f.queue, 9)
  const before = f.queue.inspect(),
    old = f.queue.prepareEnqueue(reference(7), { forceMain: false })
  const tx = f.queue.prepareBatch(
    [
      { reference: reference(1), forceMain: false },
      { reference: reference(2), forceMain: true },
      { reference: reference(1), forceMain: false },
    ],
    { gameTime: at(90), clearForMapClose32: true },
  )
  tx.apply()
  assert.deepEqual(ids(f.queue.inspect().main), [1, 2, 1])
  assert.equal(f.queue.inspect().nextId, 6)
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(f.queue.inspect(), before)
  assert.throws(() => old.apply(), /superseded/)
  assert.throws(() => tx.apply(), /superseded/)
  const retry = enqueue(f.queue, 5)
  assert.equal(retry.id, 3)
})
test('clear-only publication is reversible and removes both lists without a saved-map filter', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  enqueue(f.queue, 2)
  f.host.refresh = () => {
    const remote = reference(3)
    remote.saved.mapId = 999
    const pending = f.queue.prepareEnqueue(remote, { forceMain: false })
    pending.apply()
    const before = f.queue.inspect(),
      tx = f.queue.prepareBatch([], { gameTime: at(1), clearForMapClose32: true })
    tx.apply()
    assert.deepEqual(f.queue.inspect().main, [])
    assert.deepEqual(f.queue.inspect().pending, [])
    tx.preflightRollback()
    tx.rollback()
    assert.deepEqual(f.queue.inspect(), before)
    f.queue.clearForMapClose32()
  }
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.processed, 1)
  assert.equal(result.fault, null)
  f.queue.assertDrained()
})
test('callback batch preserves pending/main policy and pending promotion reversal', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  f.host.refresh = () => {
    const tx = f.queue.prepareBatch(
      [
        { reference: reference(2), forceMain: false },
        { reference: reference(3), forceMain: false },
        { reference: reference(4), forceMain: true },
      ],
      { gameTime: at(1), clearForMapClose32: false },
    )
    assert.deepEqual(
      tx.notifications.map((row: any) => row.lane),
      ['pending', 'pending', 'main'],
    )
    tx.apply()
    assert.deepEqual(ids(f.queue.inspect().pending), [3, 2])
    assert.deepEqual(ids(f.queue.inspect().main), [4])
  }
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.promoted, 2)
  assert.equal(result.fault, null)
  assert.deepEqual(ids(f.queue.inspect().main), [2, 3, 4])
  assert.deepEqual(f.calls, ['dispatch:1', 'promotion:3', 'capture:3', 'promotion:2', 'capture:2'])
})
test('batch detaches candidate, request and reference data before transactional publication', () => {
  const f = fixture(),
    candidate = at(30),
    ref = reference(6),
    requests = [{ reference: ref, forceMain: false }]
  const tx = f.queue.prepareBatch(requests, { gameTime: candidate, clearForMapClose32: false })
  candidate.milliseconds = 99
  ref.currentHandle.low = 77
  ref.saved.location.low = 123
  requests[0]!.forceMain = true
  requests.push({ reference: reference(9), forceMain: false })
  tx.apply()
  const row = f.queue.inspect().main[0]
  assert.equal(row.reference.currentHandle.low, 6)
  assert.equal(row.reference.saved.location.low, 0)
  assert.deepEqual(row.due, at(31))
  assert.equal(f.queue.inspect().main.length, 1)
  assert.equal(Object.isFrozen(tx.notifications), true)
  assert.equal(Object.isFrozen(tx.notifications[0]), true)
})
test('batch admission validates every request before clearing or partially publishing', () => {
  const f = fixture({ maxNodes: 2 })
  enqueue(f.queue, 8)
  enqueue(f.queue, 9)
  const before = f.queue.inspect()
  assert.throws(
    () =>
      f.queue.prepareBatch(
        [
          { reference: reference(1), forceMain: false },
          { reference: reference(2), forceMain: 1 },
        ],
        { gameTime: at(), clearForMapClose32: true },
      ),
    /boolean/,
  )
  assert.throws(
    () =>
      f.queue.prepareBatch([{ reference: reference(1), forceMain: false }], {
        gameTime: at(),
        clearForMapClose32: false,
      }),
    /admission/,
  )
  assert.deepEqual(f.queue.inspect(), before)
  const replacement = f.queue.prepareBatch(
    [
      { reference: reference(1), forceMain: false },
      { reference: reference(2), forceMain: false },
    ],
    { gameTime: at(), clearForMapClose32: true },
  )
  replacement.apply()
  assert.deepEqual(ids(f.queue.inspect().main), [2, 1])
})
test('batch rejects sparse/accessor/proxy/custom arrays without executing user getters', () => {
  const f = fixture(),
    options = { gameTime: at(), clearForMapClose32: false }
  let reads = 0
  const accessor = Object.defineProperty([undefined], '0', {
    get() {
      reads++
      throw Error('unreachable getter')
    },
  })
  for (const requests of [
    Array(1),
    accessor,
    new Proxy([], {}),
    Object.assign([], { extra: true }),
    Object.setPrototypeOf([], null),
  ]) {
    assert.throws(() => f.queue.prepareBatch(requests, options), /array|request/)
  }
  const getter = Object.defineProperty({ reference: reference() }, 'forceMain', {
    get() {
      reads++
      return false
    },
  })
  assert.throws(() => f.queue.prepareBatch([getter], options), /accessor/)
  assert.equal(reads, 0)
  f.queue.assertDrained()
})
test('a batch cannot backdate its candidate clock or survive pumping and teardown', () => {
  const f = fixture()
  f.queue.pump(at(100), f.host)
  assert.throws(() => f.queue.prepareBatch([], { gameTime: at(99), clearForMapClose32: true }), /precede/)
  const tx = f.queue.prepareBatch([], { gameTime: at(100), clearForMapClose32: true })
  f.queue.pump(at(100), f.host)
  assert.throws(() => tx.apply(), /superseded/)
  const applied = f.queue.prepareBatch([{ reference: reference(5), forceMain: false }], {
    gameTime: at(100),
    clearForMapClose32: false,
  })
  applied.apply()
  enqueue(f.queue, 6)
  assert.throws(() => applied.preflightRollback(), /superseded/)
  f.queue.dispose()
  assert.throws(() => applied.rollback(), /disposed/)
})
test('the last callback cannot retain a pending-lane preparation past pump completion', () => {
  for (const single of [false, true]) {
    const f = fixture()
    enqueue(f.queue, 1)
    let retained: any
    f.host.refresh = () => {
      retained = single
        ? f.queue.prepareEnqueue(reference(2), { forceMain: false })
        : f.queue.prepareBatch([{ reference: reference(2), forceMain: false }], {
            gameTime: at(1),
            clearForMapClose32: false,
          })
    }
    const result = f.queue.pump(at(1), f.host)
    assert.equal(result.fault, null)
    f.queue.assertDrained()
    assert.throws(() => retained.apply(), /superseded/)
    f.queue.assertDrained()
  }
})
test('pump completion also expires an applied clear-only batch rollback', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  let retained: any
  f.host.refresh = () => {
    retained = f.queue.prepareBatch([], { gameTime: at(1), clearForMapClose32: true })
    retained.apply()
    retained.preflightRollback()
  }
  const result = f.queue.pump(at(1), f.host)
  assert.equal(result.fault, null)
  f.queue.assertDrained()
  assert.throws(() => retained.preflightRollback(), /superseded/)
  assert.throws(() => retained.rollback(), /superseded/)
})

test('private checkpoint roundtrip preserves zero clock, IDs and every saved reference byte without callbacks', () => {
  const f = fixture(),
    raw = reference(9)
  raw.currentHandle = { low: 0xfedcba98, high: 0x87654321 }
  raw.saved.location = { low: 0xffffffff, high: 0x12345678 }
  raw.saved.mapId = 0xffffffff
  f.queue.prepareEnqueue(raw, { forceMain: false }).apply()
  enqueue(f.queue, 9)
  const saved = f.queue.checkpoint(),
    target = fixture({ gameTime: at(1000, 3) }),
    prepared = target.queue.prepareRestore(saved)
  assert.equal(saved.format, 'openarcanum-original-position-notifications-checkpoint')
  assert.equal(saved.processing, false)
  assert.equal(f.queue.inspect().format, 'openarcanum-original-position-notifications-inspection')
  assert.deepEqual(target.queue.inspect().gameTime, at(1000, 3))
  assert.deepEqual(prepared.candidate, saved)
  prepared.preflight()
  prepared.apply()
  assert.deepEqual(target.queue.checkpoint(), saved)
  assert.deepEqual(target.queue.inspect().gameTime, at())
  assert.equal(target.queue.inspect().nextId, 3)
  assert.deepEqual(target.queue.inspect().main[1].reference, raw)
  assert.deepEqual(target.calls, [])
  const node = saved.main[1]
  assert.equal(
    [
      saved,
      saved.gameTime,
      saved.main,
      node,
      node.due,
      node.reference,
      node.reference.saved,
      node.reference.currentHandle,
      node.reference.saved.location,
    ].every(Object.isFrozen),
    true,
  )
})
test('checkpoint candidate is detached and source inspection cannot masquerade as a save document', () => {
  const f = fixture()
  enqueue(f.queue, 2)
  const input = structuredClone(f.queue.checkpoint()),
    target = fixture(),
    prepared = target.queue.prepareRestore(input)
  input.gameTime.milliseconds = 99
  input.main[0].reference.currentHandle.low = 888
  input.main[0].reference.saved.reservedTail = '00000000'
  input.main.length = 0
  prepared.apply()
  assert.deepEqual(target.queue.inspect().gameTime, at())
  assert.deepEqual(ids(target.queue.inspect().main), [2])
  assert.equal(target.queue.inspect().main[0].reference.saved.reservedTail, '78563412')
  assert.throws(() => target.queue.prepareRestore(f.queue.inspect()), /data keys/)
})
test('reachable equal-time promotion order roundtrips verbatim and new equal requests still prepend', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  f.host.refresh = () => {
    enqueue(f.queue, 2)
    enqueue(f.queue, 3)
    enqueue(f.queue, 4, true)
  }
  f.queue.pump(at(1), f.host)
  assert.deepEqual(
    f.queue.inspect().main.map((row: any) => row.id),
    [2, 3, 4],
  )
  const saved = f.queue.checkpoint(),
    restored = fixture()
  restored.queue.prepareRestore(saved).apply()
  assert.deepEqual(
    restored.queue.inspect().main.map((row: any) => row.id),
    [2, 3, 4],
  )
  const added = enqueue(restored.queue, 5)
  assert.equal(added.id, 5)
  assert.deepEqual(ids(restored.queue.inspect().main), [5, 2, 3, 4])
  restored.queue.pump(at(2), restored.host)
  assert.deepEqual(
    restored.calls.filter(call => call.startsWith('refresh:')),
    ['refresh:5:2', 'refresh:2:2', 'refresh:3:2', 'refresh:4:2'],
  )
})
test('restored pending lane is not silently promoted and later promotion preserves native equal-time reversal', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  enqueue(f.queue, 2)
  const saved = structuredClone(f.queue.checkpoint())
  saved.pending = saved.main
  saved.main = []
  const restored = fixture()
  restored.queue.prepareRestore(saved).apply()
  assert.deepEqual(ids(restored.queue.inspect().pending), [2, 1])
  assert.deepEqual(restored.calls, [])
  const result = restored.queue.pump(at(), restored.host)
  assert.equal(result.processed, 0)
  assert.equal(result.promoted, 2)
  assert.deepEqual(ids(restored.queue.inspect().main), [1, 2])
  assert.deepEqual(restored.calls, ['promotion:2', 'capture:2', 'promotion:1', 'capture:1'])
  assert.deepEqual(
    restored.queue.inspect().main.map((row: any) => row.due),
    [at(1), at(1)],
  )
})
test('faulted checkpoint preserves both lanes and stays halted without retry, promotion or refresh', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  f.host.refresh = () => {
    enqueue(f.queue, 2)
    enqueue(f.queue, 3)
    enqueue(f.queue, 4, true)
    throw Error('owned preserved lane fault')
  }
  f.queue.pump(at(1), f.host)
  const saved = f.queue.checkpoint()
  assert.deepEqual(ids(saved.main), [4])
  assert.deepEqual(ids(saved.pending), [3, 2])
  const restored = fixture()
  restored.queue.prepareRestore(saved).apply()
  assert.deepEqual(restored.queue.checkpoint(), saved)
  assert.deepEqual(restored.calls, [])
  assert.throws(() => restored.queue.pump(at(9), restored.host), /faulted/)
  assert.throws(() => enqueue(restored.queue, 8), /faulted/)
  assert.deepEqual(restored.calls, [])
  assert.deepEqual(restored.queue.checkpoint(), saved)
})
test('restore adopts exact unsigned DateTime words, sorted due times and gaps in nextId', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  enqueue(f.queue, 2)
  const saved = structuredClone(f.queue.checkpoint())
  saved.gameTime = at(0xffffffff, 0xffffffff)
  saved.nextId = 999
  saved.main[0].due = at(0xffffffff, 0)
  saved.main[1].due = at(0, 1)
  const restored = fixture()
  restored.queue.prepareRestore(saved).apply()
  assert.deepEqual(restored.queue.checkpoint(), saved)
  assert.deepEqual(restored.queue.inspect().gameTime, at(0xffffffff, 0xffffffff))
  assert.equal(enqueue(restored.queue, 3).id, 999)
})
test('checkpoint validation rejects unsorted due times, duplicate IDs, wrong type and invalid counters atomically', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  enqueue(f.queue, 2)
  const saved = f.queue.checkpoint(),
    before = f.queue.inspect()
  const changes = [
    (s: any) => {
      s.main[0].due = at(2)
      s.main[1].due = at(1)
    },
    (s: any) => {
      s.pending = [structuredClone(s.main[0])]
    },
    (s: any) => {
      s.main[1].id = s.main[0].id
    },
    (s: any) => {
      s.main[0].id = 0
    },
    (s: any) => {
      s.main[0].nativeType = 22
    },
    (s: any) => {
      s.nextId = s.main[0].id
    },
    (s: any) => {
      s.nextId = 0
    },
    (s: any) => {
      s.nextId = Number.MAX_SAFE_INTEGER + 1
    },
    (s: any) => {
      s.gameTime.days = -1
    },
    (s: any) => {
      s.processing = true
    },
    (s: any) => {
      s.fault = ''
    },
    (s: any) => {
      s.fault = 'x'.repeat(2049)
    },
    (s: any) => {
      s.main[0].reference.saved.rawObjectId = '00'
    },
    (s: any) => {
      s.main[0].reference.saved.reservedTail = 'not-hex'
    },
  ]
  for (const change of changes) {
    const bad = structuredClone(saved)
    change(bad)
    assert.throws(() => f.queue.prepareRestore(bad))
    assert.deepEqual(f.queue.inspect(), before)
  }
  const small = fixture({ maxNodes: 1 }),
    split = structuredClone(saved)
  split.pending = [split.main.pop()]
  assert.throws(() => small.queue.prepareRestore(split), /admission/)
  small.queue.assertDrained()
})
test('checkpoint arrays, rows and fields reject proxies/accessors/sparsity without executing getters', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  const saved = f.queue.checkpoint()
  let reads = 0
  const getter = () => {
    reads++
    throw Error('unreachable checkpoint getter')
  }
  const lane = Object.defineProperty([undefined], '0', { get: getter })
  for (const main of [
    lane,
    Array(1),
    new Proxy([], {}),
    Object.assign([], { extra: true }),
    Object.setPrototypeOf([], null),
  ]) {
    assert.throws(() => f.queue.prepareRestore({ ...saved, main }), /checkpoint lane|data/)
  }
  const node = Object.defineProperty({ ...saved.main[0] }, 'reference', { get: getter })
  assert.throws(() => f.queue.prepareRestore({ ...saved, main: [node] }), /accessors/)
  const candidate = Object.defineProperty({ ...saved }, 'gameTime', { get: getter })
  assert.throws(() => f.queue.prepareRestore(candidate), /accessors/)
  assert.throws(() => f.queue.prepareRestore(new Proxy(saved, {})), /nonproxy/)
  assert.equal(reads, 0)
})
test('restore is reversible from a frozen lane and rollback restores its exact fault and pending state', () => {
  const f = fixture()
  enqueue(f.queue, 1)
  const clean = f.queue.checkpoint()
  f.host.refresh = () => {
    enqueue(f.queue, 2)
    throw Error('frozen checkpoint baseline')
  }
  f.queue.pump(at(1), f.host)
  const frozen = f.queue.checkpoint(),
    prepared = f.queue.prepareRestore(clean)
  prepared.apply()
  assert.equal(f.queue.checkpoint().fault, null)
  assert.deepEqual(f.queue.checkpoint(), clean)
  prepared.preflightRollback()
  prepared.rollback()
  assert.deepEqual(f.queue.checkpoint(), frozen)
  assert.throws(() => f.queue.pump(at(2), f.host), /faulted/)
  assert.throws(() => prepared.apply(), /superseded/)
})
test('restore preparations expire after pump and apply/rollback ABA even when inspection is identical', () => {
  const f = fixture(),
    saved = f.queue.checkpoint(),
    stale = f.queue.prepareRestore(saved),
    other = f.queue.prepareRestore(saved)
  other.apply()
  other.rollback()
  assert.deepEqual(f.queue.checkpoint(), saved)
  assert.throws(() => stale.preflight(), /superseded/)
  const applied = f.queue.prepareRestore(saved)
  applied.apply()
  const add = enqueue(f.queue, 1)
  add.rollback()
  assert.deepEqual(f.queue.checkpoint(), saved)
  assert.throws(() => applied.preflightRollback(), /superseded/)
  assert.throws(() => applied.rollback(), /superseded/)
  const pump = fixture(),
    beforePump = pump.queue.prepareRestore(pump.queue.checkpoint())
  pump.queue.pump(at(), pump.host)
  assert.throws(() => beforePump.apply(), /superseded/)
  const discarded = pump.queue.prepareRestore(pump.queue.checkpoint())
  discarded.discard()
  assert.throws(() => discarded.apply(), /superseded/)
})
test('save and restore reject both dispatch and promotion callback phases without running extra capabilities', () => {
  const f = fixture(),
    saved = f.queue.checkpoint()
  enqueue(f.queue, 1)
  let dispatch = 0,
    promotion = 0
  const rejected = () => {
    assert.throws(() => f.queue.checkpoint(), /idle/)
    assert.throws(() => f.queue.prepareRestore(saved), /idle/)
  }
  f.host.refresh = () => {
    dispatch++
    rejected()
    enqueue(f.queue, 2)
  }
  f.host.isValidHandle = () => {
    promotion++
    rejected()
    return true
  }
  f.host.recapture = (ref: any) => {
    rejected()
    return ref
  }
  assert.equal(f.queue.pump(at(1), f.host).fault, null)
  assert.equal(dispatch, 1)
  assert.equal(promotion, 1)
  assert.deepEqual(ids(f.queue.checkpoint().main), [2])
  assert.equal(f.queue.checkpoint().processing, false)
})
test('saved raw IDs and stale handles supply no execution capability after restore', () => {
  const f = fixture(),
    ref = reference(23)
  ref.currentHandle = { low: 0xffffffff, high: 0xffffffff }
  f.queue.prepareEnqueue(ref, { forceMain: false }).apply()
  const restored = fixture(),
    saved = f.queue.checkpoint(),
    pool = new api.OriginalObjectPool({ initialGeneration: 1, maxSlots: 2 })
  restored.queue.prepareRestore(saved).apply()
  assert.deepEqual(restored.calls, [])
  restored.host.validate = (input: any) => ({
    valid: pool.isValidHandle(input.currentHandle),
    reference: input,
    reason: 'current-registry-rejected',
  })
  restored.host.refresh = () => {
    throw Error('Saved ObjectID is not an execution grant')
  }
  const result = restored.queue.pump(at(1), restored.host)
  assert.equal(result.dropped, 1)
  assert.equal(result.dispatched, 0)
  assert.equal(result.fault, null)
})
test('disposed queues reject checkpoint and every retained restore mutation', () => {
  const f = fixture(),
    saved = f.queue.checkpoint(),
    pending = f.queue.prepareRestore(saved)
  pending.apply()
  f.queue.dispose()
  for (const operation of [
    () => f.queue.checkpoint(),
    () => f.queue.prepareRestore(saved),
    () => pending.preflightRollback(),
    () => pending.rollback(),
  ])
    assert.throws(operation, /disposed/)
  assert.throws(() => pending.apply(), /superseded|disposed/)
})
