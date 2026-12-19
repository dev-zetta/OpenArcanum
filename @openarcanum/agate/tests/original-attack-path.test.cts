// SPDX-License-Identifier: GPL-3.0-or-later
// Controlled numeric hosts only; no Source/planner/common-cell capability.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/agate/src/server/combat/OriginalAttackPath'",
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'original-attack-path-controls.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const events: any[] = [],
    p: any = {
      flags: 0xb,
      directions: [7, 6, 5, 4, 3, 2, 1, 0, 7, 6, 5, 4],
      index: 4,
      count: 9,
      ownerDepth: -1,
      from: { low: 1, high: 2 },
      target: { low: 3, high: 4 },
      maximumSteps: 0,
      maximumLimit: 200,
      capacity: 200,
    },
    state: any = {
      source: 'source',
      target: 'target',
      network: 0,
      slot: 0x73,
      depth: 2,
      targetFlags: 0,
      range: 3,
      sourceAt: { low: 10, high: 20 },
      targetAt: { low: 70, high: 37 },
      frameTarget: { low: 70, high: 37 },
      prepareResults: [1],
      counts: [4],
      prepareFlags: 2,
      prepareCalls: 0,
      findCalls: 0,
      isPc: 0,
      continuation: 0,
      difficulty: 25,
      blocker: null,
      weapon: 'bow',
      weaponRange: 10,
      ranges: [4, 5, 6],
      field90: [41, 42, 99],
    },
    note = (...row: any[]) => events.push(row),
    host: any = {
      guard<T>(body: () => T): T {
        return body()
      },
      sourceId() {
        note('source')
        return state.source
      },
      targetId() {
        note('target')
        return state.target
      },
      assertionFailed(...args: any[]) {
        note('assert', ...args)
      },
      legacyNetworkFlags() {
        note('network', state.network)
        return state.network
      },
      clientPath() {
        note('client')
        return false
      },
      path() {
        note('path')
        return p
      },
      stackDepth() {
        note('depth', state.depth)
        return state.depth
      },
      targetFlags(id: string) {
        note('targetFlags', id)
        return state.targetFlags
      },
      frameRange() {
        note('frameRange')
        return state.range
      },
      location(id: string) {
        note('location', id)
        return id === 'source' ? state.sourceAt : state.targetAt
      },
      initializePath(actual: any, from: any, to: any, source: string) {
        assert.equal(actual === p, true)
        note('initialize', { ...from }, { ...to }, source)
        actual.maximumSteps = 37
        return 19
      },
      setFrameTarget(to: any) {
        note('setFrameTarget', { ...to })
        state.frameTarget = to
      },
      frameTarget() {
        note('frameTarget')
        return state.frameTarget
      },
      slotFlags() {
        note('slot', state.slot)
        return state.slot
      },
      preparePath(request: any, mode: number) {
        note('prepare', request.flags, mode, request.maximumSteps, request.directions === p.directions)
        state.prepareCalls++
        request.flags |= state.prepareFlags
        return state.prepareResults[Math.min(state.prepareCalls - 1, state.prepareResults.length - 1)]
      },
      findPath(request: any) {
        note('find', request.flags, request.directions === p.directions, Object.hasOwn(request, 'partialCount'))
        state.findCalls++
        request.partialCount = 3
        request.directions[9] = 2
        return state.counts[Math.min(state.findCalls - 1, state.counts.length - 1)]
      },
      isPc(id: string) {
        note('isPc', id)
        return state.isPc
      },
      stopAction(id: string) {
        note('stop', id)
      },
      replicatePath(to: any) {
        note('replicate', { ...to })
      },
      continuation(source: string, target: string) {
        note('continuation', source, target)
        return state.continuation
      },
      ray(source: string, to: any) {
        note('ray', source, { ...to })
        return { difficulty: state.difficulty, blockerId: state.blocker }
      },
      selectWeapon(source: string) {
        note('weapon', source)
        return state.weapon
      },
      weaponRange(weapon: string, source: string) {
        note('weaponRange', weapon, source)
        return state.weaponRange
      },
      setFrameRange(index: number, value: number) {
        note('setRange', index, value)
        state.ranges[index] = value
      },
      cleanupMotion() {
        note('cleanup')
        state.field90[state.depth] = 123
      },
      frameField90() {
        note('field90')
        return state.field90[state.depth]
      },
      setFrameField90(index: number, value: number) {
        note('setField90', index, value)
        state.field90[index] = value
      },
      setSlotFlags(value: number) {
        note('setSlot', value)
        state.slot = value
      },
    }
  return { host, state, path: p, events }
}
function names(f: any) {
  return f.events.map((row: any[]) => row[0])
}
function rows(f: any, name: string) {
  return f.events.filter((row: any[]) => row[0] === name)
}
test('native4280D0 first success preserves exact initialization mode0 buffer alias and never range trims', () => {
  const f = fixture()
  assert.equal(api.originalAttackPlanApproach(f.host), 1)
  assert.deepEqual(names(f), [
    'source',
    'target',
    'network',
    'path',
    'depth',
    'targetFlags',
    'frameRange',
    'location',
    'location',
    'initialize',
    'setFrameTarget',
    'slot',
    'prepare',
    'find',
    'network',
  ])
  assert.deepEqual(rows(f, 'prepare'), [['prepare', 0, 0, 19, true]])
  assert.deepEqual(rows(f, 'find'), [['find', 2, true, false]])
  assert.equal(f.path.ownerDepth, 2)
  assert.equal(f.path.maximumSteps, 37)
  assert.equal(f.path.count, 4)
  assert.equal(f.path.index, 0)
  assert.equal(f.path.flags, 8)
  assert.equal(f.path.directions[9], 2)
  assert.deepEqual(f.path.from, { low: 10, high: 20 })
  assert.deepEqual(f.path.target, { low: 70, high: 37 })
})
test('native4280D0 compares POST provider flags retries the same request and trims only its successful retry', () => {
  const f = fixture()
  f.state.counts = [0, 8]
  let actual: any
  const prepare = f.host.preparePath,
    find = f.host.findPath
  f.host.preparePath = (request: any, mode: number) => {
    if (actual) assert.equal(request === actual, true)
    else actual = request
    return prepare(request, mode)
  }
  f.host.findPath = (request: any) => {
    const result = find(request)
    if (f.state.findCalls === 2) {
      request.from = { low: 11, high: 21 }
      request.target = { low: 71, high: 38 }
    }
    return result
  }
  assert.equal(api.originalAttackPlanApproach(f.host), 1)
  assert.deepEqual(rows(f, 'prepare'), [
    ['prepare', 0, 0, 19, true],
    ['prepare', 1, 0, 19, true],
  ])
  assert.deepEqual(rows(f, 'find'), [
    ['find', 2, true, false],
    ['find', 3, true, true],
  ])
  assert.equal(f.path.count, 6)
  assert.equal(f.path.index, 0)
  assert.equal(f.path.flags, 8)
  assert.equal(f.path.directions[9], 2)
  assert.deepEqual(f.path.from, { low: 11, high: 21 })
  assert.deepEqual(f.path.target, { low: 71, high: 38 })
})
test('native4280D0 zero negative and one ranges preserve distinct retry flags and no extra positive trim', () => {
  const zero = fixture()
  zero.state.range = 0
  zero.state.prepareFlags = 0
  zero.state.counts = [0]
  assert.equal(api.originalAttackPlanApproach(zero.host), 0)
  assert.equal(zero.state.prepareCalls, 1)
  assert.deepEqual(names(zero).slice(-2), ['isPc', 'stop'])
  for (const range of [-1, 1]) {
    const f = fixture()
    f.state.range = range
    f.state.prepareFlags = 0
    f.state.counts = [0, 5]
    assert.equal(api.originalAttackPlanApproach(f.host), 1)
    assert.equal(f.path.count, 5)
    assert.deepEqual(
      rows(f, 'prepare').map((row: any[]) => row[1]),
      [0, 1],
    )
  }
  const added = fixture()
  added.state.range = 0
  added.state.counts = [0, 5]
  assert.equal(api.originalAttackPlanApproach(added.host), 1)
  assert.equal(added.state.prepareCalls, 2)
  assert.deepEqual(
    rows(added, 'prepare').map((row: any[]) => row[1]),
    [0, 0],
  )
})
test('native4280D0 rereads slot4000 after a failed attempt and does not widen native retry permission', () => {
  const held = fixture()
  held.state.slot |= 0x4000
  held.state.counts = [0, 5]
  assert.equal(api.originalAttackPlanApproach(held.host), 0)
  assert.deepEqual(
    rows(held, 'prepare').map((row: any[]) => row[1]),
    [1],
  )
  assert.equal(held.state.findCalls, 1)
  const changed = fixture()
  changed.state.slot |= 0x4000
  changed.state.counts = [0, 5]
  const original = changed.host.findPath
  changed.host.findPath = (request: any) => {
    const value = original(request)
    if (changed.state.findCalls === 1) changed.state.slot &= ~0x4000
    return value
  }
  assert.equal(api.originalAttackPlanApproach(changed.host), 1)
  assert.deepEqual(
    rows(changed, 'prepare').map((row: any[]) => row[1]),
    [1, 1],
  )
  assert.equal(changed.path.count, 3)
})
test('native4280D0 prepares and installs failed first output but a failed retry does not install a second result', () => {
  const f = fixture()
  f.state.prepareResults = [1, 0]
  f.state.counts = [0]
  const original = f.host.preparePath
  f.host.preparePath = (request: any, mode: number) => {
    const value = original(request, mode)
    request.from = { low: f.state.prepareCalls, high: 90 }
    request.target = { low: f.state.prepareCalls, high: 91 }
    return value
  }
  assert.equal(api.originalAttackPlanApproach(f.host), 0)
  assert.equal(f.state.findCalls, 1)
  assert.equal(f.path.count, 0)
  assert.deepEqual(f.path.from, { low: 1, high: 90 })
  assert.deepEqual(f.path.target, { low: 1, high: 91 })
  assert.deepEqual(names(f).slice(-2), ['isPc', 'stop'])
  const refused = fixture()
  refused.state.range = 0
  refused.state.prepareFlags = 0
  refused.state.prepareResults = [0]
  refused.state.isPc = 1
  assert.equal(api.originalAttackPlanApproach(refused.host), 0)
  assert.equal(refused.state.findCalls, 0)
  assert.equal(refused.path.count, 0)
  assert.deepEqual(refused.path.from, { low: 10, high: 20 })
  assert.deepEqual(names(refused).slice(-1), ['isPc'])
})
test('native4280D0 signed32 retry trimming preserves wrap and failed trim state without erasing direction bytes', () => {
  const failed = fixture()
  failed.state.range = 10
  failed.state.counts = [0, 8]
  assert.equal(api.originalAttackPlanApproach(failed.host), 0)
  assert.equal(failed.path.count, -1)
  assert.equal(failed.path.index, 0)
  assert.equal(failed.path.flags, 8)
  assert.equal(failed.path.directions[9], 2)
  assert.deepEqual(names(failed).slice(-2), ['isPc', 'stop'])
  const wrapped = fixture()
  wrapped.state.range = 0x7fffffff
  wrapped.state.counts = [0, 0x80000000]
  assert.equal(api.originalAttackPlanApproach(wrapped.host), 1)
  assert.equal(wrapped.path.count, 2)
  const first = fixture()
  first.state.counts = [0xffffffff]
  assert.equal(api.originalAttackPlanApproach(first.host), 1)
  assert.equal(first.path.count, -1)
  assert.equal(first.state.prepareCalls, 1)
})
test('native4280D0 NULL assertions client delegation and target flags preserve all lazy native gates', () => {
  const nulls = fixture()
  nulls.state.source = null
  nulls.state.target = null
  assert.equal(api.originalAttackPlanApproach(nulls.host), 0)
  assert.deepEqual(nulls.events, [
    ['source'],
    ['target'],
    ['assert', '004280D0', 0x16ee, 'sourceObj != OBJ_HANDLE_NULL'],
    ['assert', '004280D0', 0x16ef, 'targetObj != OBJ_HANDLE_NULL'],
  ])
  const client = fixture()
  client.state.network = 1
  assert.equal(api.originalAttackPlanApproach(client.host), 1)
  assert.deepEqual(names(client), ['source', 'target', 'network', 'client'])
  assert.equal(client.path.ownerDepth, -1)
  for (const flag of [1, 2, 3]) {
    const f = fixture()
    f.state.targetFlags = flag
    assert.equal(api.originalAttackPlanApproach(f.host), 0)
    assert.equal(f.path.ownerDepth, 2)
    assert.deepEqual(names(f), ['source', 'target', 'network', 'path', 'depth', 'targetFlags'])
  }
})
test('native4280D0 fresh network and current frame target drive replication only after actual success', () => {
  const f = fixture()
  const original = f.host.findPath
  f.host.findPath = (request: any) => {
    const value = original(request)
    f.state.network = 2
    f.state.frameTarget = { low: 81, high: 92 }
    return value
  }
  assert.equal(api.originalAttackPlanApproach(f.host), 1)
  assert.deepEqual(f.events.slice(-3), [['network', 2], ['frameTarget'], ['replicate', { low: 81, high: 92 }]])
  const host = fixture()
  host.state.network = 3
  assert.equal(api.originalAttackPlanApproach(host.host), 1)
  assert.equal(names(host).includes('client'), false)
  assert.equal(rows(host, 'replicate').length, 1)
})
test('native425590 continuation success returns0 immediately even with path8 and never reaches ray or cleanup', () => {
  const f = fixture()
  f.path.flags = 8
  f.state.continuation = 1
  assert.equal(api.originalAttackUpdateApproachTarget(f.host), 0)
  assert.deepEqual(names(f), ['target', 'source', 'location', 'frameTarget', 'path', 'continuation'])
  assert.equal(f.path.flags, 8)
  assert.equal(f.state.slot, 0x73)
})
test('native425590 unchanged target false continuation and real ray update ancestors before cleanup and slot-mask', () => {
  const f = fixture()
  f.path.flags = 0
  assert.equal(api.originalAttackUpdateApproachTarget(f.host), 1)
  assert.deepEqual(names(f), [
    'target',
    'source',
    'location',
    'frameTarget',
    'path',
    'continuation',
    'ray',
    'weapon',
    'weaponRange',
    'depth',
    'setRange',
    'depth',
    'setRange',
    'depth',
    'cleanup',
    'depth',
    'field90',
    'setField90',
    'slot',
    'setSlot',
  ])
  assert.deepEqual(f.state.ranges, [10, 10, 6])
  assert.deepEqual(f.state.field90, [41, 123, 123])
  assert.equal(f.path.flags, 1)
  assert.equal(f.state.slot, 0x43)
})
test('native425590 target movement bypasses continuation while exact ray difficulty blocker and weapon gates remain lazy', () => {
  const moved = fixture()
  moved.path.flags = 0
  moved.state.targetAt = { low: 71, high: 38 }
  assert.equal(api.originalAttackUpdateApproachTarget(moved.host), 1)
  assert.equal(names(moved).includes('continuation'), false)
  assert.equal(names(moved).includes('ray'), false)
  assert.deepEqual(moved.state.ranges, [4, 5, 6])
  assert.equal(moved.path.flags, 1)
  for (const [difficulty, blocker, weapon, tail] of [
    [26, null, 'bow', 'ray'],
    [25, 'other', 'bow', 'ray'],
    [25, null, null, 'weapon'],
  ] as const) {
    const f = fixture()
    f.path.flags = 0
    f.state.difficulty = difficulty
    f.state.blocker = blocker
    f.state.weapon = weapon
    assert.equal(api.originalAttackUpdateApproachTarget(f.host), 0)
    assert.equal(names(f).at(-1), tail)
    assert.equal(f.path.flags, 0)
  }
  const own = fixture()
  own.path.flags = 0
  own.state.blocker = 'target'
  own.state.difficulty = -1
  assert.equal(api.originalAttackUpdateApproachTarget(own.host), 1)
})
test('native425590 NULL and zero LOCATION differ from missing frame target and never fabricate a continuation query', () => {
  const absent = fixture()
  absent.path.flags = 0
  absent.state.target = null
  absent.state.frameTarget = undefined
  assert.equal(api.originalAttackUpdateApproachTarget(absent.host), 0)
  assert.deepEqual(names(absent), ['target', 'source', 'path'])
  const zero = fixture()
  zero.path.flags = 0
  zero.state.targetAt = { low: 0, high: 0 }
  zero.state.frameTarget = { low: 0, high: 0 }
  assert.equal(api.originalAttackUpdateApproachTarget(zero.host), 0)
  assert.equal(names(zero).includes('continuation'), false)
  const missing = fixture()
  missing.state.frameTarget = undefined
  assert.throws(() => api.originalAttackUpdateApproachTarget(missing.host), /unavailable/)
  assert.equal(names(missing).includes('path'), false)
})
test('native425590 fresh depths exclude current frame and capture parent field90 only after actual cleanup', () => {
  const f = fixture()
  f.path.flags = 0
  f.host.setFrameRange = (index: number, value: number) => {
    f.events.push(['setRange', index, value])
    f.state.ranges[index] = value
    f.state.depth = 1
  }
  f.host.cleanupMotion = () => {
    f.events.push(['cleanup'])
    f.state.depth = 2
    f.state.field90[2] = 0xffffffff
  }
  assert.equal(api.originalAttackUpdateApproachTarget(f.host), 1)
  assert.deepEqual(rows(f, 'setRange'), [['setRange', 0, 10]])
  assert.deepEqual(rows(f, 'setField90'), [['setField90', 1, 0xffffffff]])
  assert.deepEqual(f.state.ranges, [10, 5, 6])
  const root = fixture()
  root.path.flags = 4
  root.state.depth = 0
  assert.equal(api.originalAttackUpdateApproachTarget(root.host), 1)
  assert.equal(names(root).includes('field90'), false)
})
test('native425590 slot flags30 clear independently of path bits and path8 termination follows offline host client policy', () => {
  for (const [network, writes] of [
    [0, 2],
    [1, 1],
    [2, 2],
    [3, 2],
  ] as const) {
    const f = fixture()
    f.path.flags = 0x3c
    f.state.slot = 0xf1
    f.state.network = network
    assert.equal(api.originalAttackUpdateApproachTarget(f.host), 1)
    assert.equal(f.path.flags, 0x39)
    assert.equal(rows(f, 'setSlot').length, writes)
    assert.equal(f.state.slot, network === 1 ? 0xc1 : 0xc3)
    assert.equal(rows(f, 'network').length, 1)
  }
  const ordinary = fixture()
  ordinary.path.flags = 4
  ordinary.state.slot = 0x70
  assert.equal(api.originalAttackUpdateApproachTarget(ordinary.host), 1)
  assert.equal(ordinary.state.slot, 0x40)
  assert.equal(rows(ordinary, 'network').length, 0)
})
test('native attack path rejects accessor and asynchronous providers without getter or thenable dispatch', () => {
  const f = fixture()
  let getters = 0
  f.state.targetAt = {
    get low() {
      getters++
      return 1
    },
    high: 2,
  }
  assert.throws(() => api.originalAttackPlanApproach(f.host), /own DATA/)
  assert.equal(getters, 0)
  const thenable = {
    get then() {
      getters++
      return () => {
        getters++
      }
    },
  }
  const g = fixture()
  g.host.preparePath = () => thenable
  assert.throws(() => api.originalAttackPlanApproach(g.host), /synchronously/)
  assert.equal(getters, 0)
  assert.equal(g.state.findCalls, 0)
  const q = fixture()
  q.path.flags = 4
  q.host.cleanupMotion = () => Promise.resolve(1)
  assert.throws(() => api.originalAttackUpdateApproachTarget(q.host), /synchronously/)
  assert.equal(rows(q, 'setSlot').length, 0)
  const ray = fixture()
  ray.path.flags = 0
  ray.host.ray = () => ({
    difficulty: 26,
    get blockerId() {
      getters++
      throw Error('unreached')
    },
  })
  assert.equal(api.originalAttackUpdateApproachTarget(ray.host), 0)
  assert.equal(getters, 0)
})
function contains(error: any, marker: Error, seen = new Set<any>()): boolean {
  if (error === marker) return true
  if (!error || typeof error !== 'object' || seen.has(error)) return false
  seen.add(error)
  return (
    contains(error.cause, marker, seen) ||
    (Array.isArray(error.errors) && error.errors.some((row: any) => contains(row, marker, seen)))
  )
}
test('real Engine caught path failure poisons earlier RNG and candidate writes with exact undo and retry', () => {
  const script = api.defineScript({
      id: 'owned:path',
      name: 'path',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(0).value = 41
          return api.flow.runDefault()
        },
      },
    }),
    engine = new api.Engine({
      host: {
        getObject() {
          return null
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
      resolver: {
        contentIdentity: 'owned-attack-path',
        resolve(id: string) {
          return id === 'owned:path' ? script : undefined
        },
      },
    }),
    before = engine.snapshot(),
    marker = Error('actual native path owner failed')
  let applied: any = null,
    published = 0,
    discarded = 0,
    caught = false,
    outer: any
  const prepare = (fault: boolean) =>
    engine.prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'owned:path', entryLine: 0 })
      const f = fixture()
      f.state.counts = [0, 8]
      f.host.guard = <T,>(body: () => T) => draft.guard(body)
      draft.enlist({
        apply() {
          applied = structuredClone(f.path)
        },
        rollback() {
          applied = null
        },
        publish() {
          published++
        },
        discard() {
          discarded++
        },
      })
      const find = f.host.findPath
      f.host.findPath = (request: any) => {
        draft.random(1, 100)
        const result = find(request)
        if (fault) throw marker
        return result
      }
      try {
        assert.equal(api.originalAttackPlanApproach(f.host), 1)
      } catch (error) {
        caught = contains(error, marker)
        if (!caught) throw error
      }
    })
  try {
    try {
      prepare(true)
    } catch (error) {
      outer = error
    }
    assert.equal(caught, true)
    assert.equal(contains(outer, marker), true)
    assert.equal(engine.phase, 'idle')
    assert.deepEqual(engine.snapshot(), before)
    assert.equal(applied, null)
    assert.equal(published, 0)
    assert.equal(discarded, 1)
    const undo = prepare(false)
    undo.commit()
    assert.equal(applied.count, 6)
    assert.equal(applied.ownerDepth, 2)
    assert.equal(engine.snapshot().shared.variables['owned:0'], 41)
    undo.preflightRollback()
    undo.rollback()
    assert.equal(applied, null)
    assert.deepEqual(engine.snapshot(), before)
    const retry = prepare(false)
    retry.commit()
    assert.equal(applied.count, 6)
    retry.flushEffects()
    assert.deepEqual(retry.publicationErrors, [])
    assert.equal(published, 1)
  } finally {
    engine.dispose()
  }
})
