// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric hosts. These tests confer no Source or common-cell authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: [
          "export * from './server/combat/OriginalMoveNearPath'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  const events: any[] = [],
    requests: any[] = [],
    p: any = {
      flags: 0xb,
      directions: [7, 6, 5, 4, 3, 2, 1, 0],
      index: 3,
      count: 9,
      ownerDepth: -1,
      from: { low: 1, high: 2 },
      target: { low: 3, high: 4 },
      maximumSteps: 0,
      maximumLimit: 200,
      capacity: 200,
    },
    s: any = {
      source: 'source',
      target: 'target',
      network: 0,
      depth: 2,
      slot: 0x73,
      targetFlags: 0,
      type: 1,
      range: 3,
      from: { low: 10, high: 20 },
      to: { low: 70, high: 37 },
      frameTarget: { low: 70, high: 37 },
      prepareResults: [1],
      counts: [4],
      prepareFlags: 2,
      prepares: 0,
      finds: 0,
      isPc: 0,
      off: false,
      field90: [41, 42, 99],
    },
    note = (...args: any[]) => events.push(args),
    host: any = {
      guard: <T,>(body: () => T) => body(),
      sourceId: () => {
        note('source')
        return s.source
      },
      targetId: () => {
        note('target')
        return s.target
      },
      assertionFailed: (...args: any[]) => {
        note('assert', ...args)
      },
      legacyNetworkFlags: () => {
        note('network', s.network)
        return s.network
      },
      clientPath: () => {
        note('client')
        return false
      },
      path: () => {
        note('path')
        return p
      },
      stackDepth: () => {
        note('depth', s.depth)
        return s.depth
      },
      targetFlags: (id: string) => {
        note('targetFlags', id)
        return s.targetFlags
      },
      frameRange: () => {
        note('range')
        return s.range
      },
      targetType: (id: string) => {
        note('type', id)
        return s.type
      },
      setTargetOff: (id: string) => {
        note('off', id)
        s.off = true
      },
      clearTargetOff: (id: string) => {
        note('clearOff', id)
        s.off = false
      },
      location: (id: string) => {
        note('location', id)
        return id === 'source' ? s.from : s.to
      },
      initializePath: (actual: any, from: any, to: any, source: string) => {
        assert.equal(actual === p, true)
        note('initialize', { ...from }, { ...to }, source)
        p.maximumSteps = 37
        return 19
      },
      setFrameTarget: (to: any) => {
        note('setFrameTarget', { ...to })
        s.frameTarget = to
      },
      frameTarget: () => {
        note('frameTarget')
        return s.frameTarget
      },
      slotFlags: () => {
        note('slot', s.slot)
        return s.slot
      },
      preparePath: (request: any, mode: number) => {
        note('prepare', request.flags, mode, request.maximumSteps, s.off, Object.hasOwn(request, 'partialCount'))
        requests.push(request)
        assert.equal(request.directions === p.directions, true)
        s.prepares++
        request.flags |= s.prepareFlags
        return s.prepareResults[Math.min(s.prepares - 1, s.prepareResults.length - 1)]
      },
      findPath: (request: any) => {
        note('find', request.flags, s.off)
        s.finds++
        request.partialCount = s.finds
        request.directions[7] = 2
        return s.counts[Math.min(s.finds - 1, s.counts.length - 1)]
      },
      isPc: (id: string) => {
        note('isPc', id)
        return s.isPc
      },
      stopAction: (id: string) => {
        note('stop', id)
      },
      replicatePath: (to: any) => {
        note('replicate', { ...to })
      },
      cleanupMotion: () => {
        note('cleanup')
        s.field90[s.depth] = 123
        return 0
      },
      frameField90: () => {
        note('field90')
        return s.field90[s.depth]
      },
      setFrameField90: (index: number, value: number) => {
        note('setField90', index, value)
        s.field90[index] = value
      },
      setSlotFlags: (value: number) => {
        note('setSlot', value)
        s.slot = value
      },
    }
  return { host, state: s, path: p, events, requests }
}
function names(f: any) {
  return f.events.map((r: any[]) => r[0])
}
function rows(f: any, name: string) {
  return f.events.filter((r: any[]) => r[0] === name)
}
test('native427990 first success uses mode1 and original endpoints without a range trim', () => {
  const f = fixture(),
    find = f.host.findPath
  f.host.findPath = (r: any) => {
    const n = find(r)
    r.from = { low: 90, high: 91 }
    r.target = { low: 92, high: 93 }
    return n
  }
  assert.equal(api.originalMoveNearObjectPath(f.host), 1)
  assert.deepEqual(names(f), [
    'source',
    'target',
    'network',
    'path',
    'depth',
    'targetFlags',
    'range',
    'type',
    'location',
    'location',
    'initialize',
    'setFrameTarget',
    'slot',
    'prepare',
    'find',
    'network',
  ])
  assert.deepEqual(rows(f, 'prepare'), [['prepare', 0, 1, 19, false, false]])
  assert.equal(f.path.count, 4)
  assert.equal(f.path.ownerDepth, 2)
  assert.equal(f.path.maximumSteps, 37)
  assert.equal(f.path.index, 0)
  assert.equal(f.path.flags, 8)
  assert.equal(f.path.directions[7], 2)
  assert.deepEqual(f.path.from, { low: 10, high: 20 })
  assert.deepEqual(f.path.target, { low: 70, high: 37 })
})
test('native427990 only Container Scenery Pc and Npc set Off and remove the final target step', () => {
  for (let type = 0; type < 18; type++) {
    const f = fixture()
    f.state.type = type
    f.state.range = 99
    assert.equal(api.originalMoveNearObjectPath(f.host), 1)
    const temporary = [2, 3, 15, 16].includes(type)
    assert.equal(f.path.count, temporary ? 3 : 4)
    assert.equal(rows(f, 'off').length, Number(temporary))
    assert.equal(rows(f, 'clearOff').length, Number(temporary))
    assert.equal(f.state.off, false)
    if (temporary) assert.equal(names(f).indexOf('off') < names(f).indexOf('location'), true)
  }
})
test('native427990 retry compares post-provider flags and installs rewritten endpoints with positive range trim', () => {
  const f = fixture()
  f.state.counts = [0, 8]
  const find = f.host.findPath
  f.host.findPath = (r: any) => {
    const n = find(r)
    r.from = { low: f.state.finds, high: 91 }
    r.target = { low: f.state.finds, high: 93 }
    return n
  }
  assert.equal(api.originalMoveNearObjectPath(f.host), 1)
  assert.deepEqual(
    rows(f, 'prepare').map((r: any[]) => r.slice(1)),
    [
      [0, 1, 19, false, false],
      [1, 1, 19, false, true],
    ],
  )
  assert.equal(f.requests[0] === f.requests[1], true)
  assert.equal(f.path.count, 6)
  assert.equal(f.path.flags, 8)
  assert.equal(f.path.index, 0)
  assert.deepEqual(f.path.from, { low: 2, high: 91 })
  assert.deepEqual(f.path.target, { low: 2, high: 93 })
})
test('native427990 zero and negative ranges preserve retry selection and signed count thresholds', () => {
  for (const range of [0, -1, 1]) {
    const f = fixture()
    f.state.range = range
    f.state.counts = [0, 5]
    assert.equal(api.originalMoveNearObjectPath(f.host), 1)
    assert.equal(f.path.count, 5)
    assert.deepEqual(
      rows(f, 'prepare').map((r: any[]) => r[1]),
      [0, range === 0 ? 0 : 1],
    )
  }
  const negative = fixture()
  negative.state.range = 0
  negative.state.prepareFlags = 0
  negative.state.counts = [0xffffffff]
  assert.equal(api.originalMoveNearObjectPath(negative.host), 0)
  assert.equal(negative.path.count, -1)
  assert.equal(negative.state.prepares, 1)
  const noRetry = fixture()
  noRetry.state.range = 0
  noRetry.state.prepareFlags = 0
  noRetry.state.counts = [0]
  assert.equal(api.originalMoveNearObjectPath(noRetry.host), 0)
  assert.equal(noRetry.state.prepares, 1)
})
test('native427990 four searches retain the same PathData and partial output while restoring Off before fallback', () => {
  const f = fixture()
  f.state.type = 2
  f.state.counts = [0, 1, 0, 9]
  const find = f.host.findPath
  f.host.findPath = (r: any) => {
    const n = find(r)
    r.from = { low: 80 + f.state.finds, high: 91 }
    r.target = { low: 90 + f.state.finds, high: 93 }
    return n
  }
  assert.equal(api.originalMoveNearObjectPath(f.host), 1)
  assert.deepEqual(
    rows(f, 'prepare').map((r: any[]) => r.slice(1)),
    [
      [0, 1, 19, true, false],
      [0, 1, 19, true, true],
      [0, 1, 19, false, true],
      [1, 1, 19, false, true],
    ],
  )
  assert.equal(
    f.requests.every(r => r === f.requests[0]),
    true,
  )
  assert.equal(f.path.count, 7)
  assert.equal(f.state.off, false)
  assert.equal(rows(f, 'clearOff').length, 1)
  assert.deepEqual(f.path.from, { low: 84, high: 91 })
  assert.deepEqual(f.path.target, { low: 94, high: 93 })
  assert.equal(f.path.directions[7], 2)
})
test('native427990 fallback first success uses original coordinates without decrement or original-range trim', () => {
  const f = fixture()
  f.state.type = 16
  f.state.range = 100
  f.state.counts = [0, 1, 5]
  const prepare = f.host.preparePath
  f.host.preparePath = (r: any, m: number) => {
    if (f.state.prepares === 2) {
      assert.deepEqual(r.from, f.state.from)
      assert.deepEqual(r.target, f.state.to)
    }
    return prepare(r, m)
  }
  assert.equal(api.originalMoveNearObjectPath(f.host), 1)
  assert.equal(f.path.count, 5)
  assert.equal(f.state.finds, 3)
  assert.equal(f.state.off, false)
  assert.deepEqual(f.path.from, f.state.from)
  assert.deepEqual(f.path.target, f.state.to)
})
test('native427990 zero original range has no fallback and count1 fails temporary-Off threshold', () => {
  const f = fixture()
  f.state.type = 3
  f.state.range = 0
  f.state.counts = [1, 1]
  assert.equal(api.originalMoveNearObjectPath(f.host), 0)
  assert.equal(f.state.finds, 2)
  assert.equal(f.path.count, 1)
  assert.equal(f.state.off, false)
  assert.deepEqual(names(f).slice(-3), ['clearOff', 'isPc', 'stop'])
})
test('native427990 slot4000 suppresses retries but still permits the type fallback with fresh flags', () => {
  const f = fixture()
  f.state.type = 15
  f.state.slot |= 0x4000
  f.state.counts = [1, 5]
  assert.equal(api.originalMoveNearObjectPath(f.host), 1)
  assert.equal(f.path.count, 5)
  assert.deepEqual(
    rows(f, 'prepare').map((r: any[]) => r[1]),
    [0, 1],
  )
  assert.equal(f.state.off, false)
  const changed = fixture()
  changed.state.slot |= 0x4000
  changed.state.counts = [0, 5]
  const find = changed.host.findPath
  changed.host.findPath = (r: any) => {
    const n = find(r)
    changed.state.slot &= ~0x4000
    return n
  }
  assert.equal(api.originalMoveNearObjectPath(changed.host), 1)
  assert.equal(changed.path.count, 3)
})
test('interactive Portal4000 uses its original positive-range path flag on the first search and never falls back', () => {
  const found = fixture()
  found.state.slot |= 0x4000
  assert.equal(api.originalMoveNearObjectPath(found.host), 1)
  assert.deepEqual(
    rows(found, 'prepare').map((r: any[]) => r.slice(1, 3)),
    [[1, 1]],
  )
  assert.equal(found.path.count, 4)
  const blocked = fixture()
  blocked.state.slot |= 0x4000
  blocked.state.counts = [0, 8]
  assert.equal(api.originalMoveNearObjectPath(blocked.host), 0)
  assert.equal(blocked.state.finds, 1)
  assert.equal(blocked.state.prepares, 1)
  assert.deepEqual(names(blocked).slice(-2), ['isPc', 'stop'])
})
test('native427990 early refused retry leaves original Off order and does not install a missing second result', () => {
  const f = fixture()
  f.state.type = 2
  f.state.prepareResults = [1, 0]
  f.state.counts = [1]
  assert.equal(api.originalMoveNearObjectPath(f.host), 0)
  assert.equal(f.state.off, true)
  assert.equal(rows(f, 'clearOff').length, 0)
  assert.equal(f.state.finds, 1)
  assert.equal(f.path.count, 1)
  assert.deepEqual(names(f).slice(-2), ['isPc', 'stop'])
  const pc = fixture()
  pc.state.type = 2
  pc.state.prepareResults = [1, 0]
  pc.state.counts = [1]
  pc.state.isPc = 1
  assert.equal(api.originalMoveNearObjectPath(pc.host), 0)
  assert.equal(names(pc).at(-1), 'isPc')
})
test('native427990 positive retry trims use signed arithmetic and final fallback trim failure omits stopAction', () => {
  const trim = fixture()
  trim.state.range = 10
  trim.state.counts = [0, 8]
  assert.equal(api.originalMoveNearObjectPath(trim.host), 0)
  assert.equal(trim.path.count, -1)
  assert.deepEqual(names(trim).slice(-2), ['isPc', 'stop'])
  const wrap = fixture()
  wrap.state.range = 0x7fffffff
  wrap.state.counts = [0, 0x7fffffff]
  assert.equal(api.originalMoveNearObjectPath(wrap.host), 1)
  assert.equal(wrap.path.count, 1)
  const final = fixture()
  final.state.type = 2
  final.state.range = 9
  final.state.counts = [0, 1, 0, 5]
  assert.equal(api.originalMoveNearObjectPath(final.host), 0)
  assert.equal(final.path.count, -3)
  assert.equal(names(final).includes('isPc'), false)
  assert.equal(names(final).includes('stop'), false)
  assert.equal(final.state.off, false)
})
test('native427990 NULL client and inactive target gates leave later providers untouched', () => {
  const nulls = fixture()
  nulls.state.source = null
  nulls.state.target = null
  assert.equal(api.originalMoveNearObjectPath(nulls.host), 0)
  assert.deepEqual(nulls.events, [
    ['source'],
    ['target'],
    ['assert', '00427990', 0x15b4, 'sourceObj != OBJ_HANDLE_NULL'],
    ['assert', '00427990', 0x15b5, 'targetObj != OBJ_HANDLE_NULL'],
  ])
  const client = fixture()
  client.state.network = 1
  assert.equal(api.originalMoveNearObjectPath(client.host), 1)
  assert.deepEqual(names(client), ['source', 'target', 'network', 'client'])
  assert.equal(client.path.ownerDepth, -1)
  for (const flag of [1, 2, 3]) {
    const f = fixture()
    f.state.targetFlags = flag
    assert.equal(api.originalMoveNearObjectPath(f.host), 0)
    assert.equal(f.path.ownerDepth, 2)
    assert.deepEqual(names(f), ['source', 'target', 'network', 'path', 'depth', 'targetFlags'])
  }
})
test('native427990 fresh network and frame target control replication after temporary-Off restoration', () => {
  const f = fixture()
  f.state.type = 2
  const clear = f.host.clearTargetOff
  f.host.clearTargetOff = (id: string) => {
    clear(id)
    f.state.network = 2
    f.state.frameTarget = { low: 81, high: 92 }
  }
  assert.equal(api.originalMoveNearObjectPath(f.host), 1)
  assert.deepEqual(f.events.slice(-4), [
    ['clearOff', 'target'],
    ['network', 2],
    ['frameTarget'],
    ['replicate', { low: 81, high: 92 }],
  ])
  const host = fixture()
  host.state.network = 3
  assert.equal(api.originalMoveNearObjectPath(host.host), 1)
  assert.equal(names(host).includes('client'), false)
})
test('native4254C0 unchanged target bypasses cleanup and never reads unrelated source or ray operations', () => {
  const f = fixture()
  f.path.flags = 0
  assert.equal(api.originalMoveTarget(f.host), 0)
  assert.deepEqual(names(f), ['target', 'location', 'frameTarget', 'path'])
  assert.equal(f.state.slot, 0x73)
})
test('native4254C0 moved target ignores false cleanup result then copies fresh parent counter before masks', () => {
  const f = fixture()
  f.path.flags = 0
  f.state.to = { low: 71, high: 38 }
  assert.equal(api.originalMoveTarget(f.host), 1)
  assert.deepEqual(names(f), [
    'target',
    'location',
    'frameTarget',
    'path',
    'cleanup',
    'depth',
    'field90',
    'setField90',
    'slot',
    'setSlot',
  ])
  assert.equal(f.path.flags, 1)
  assert.equal(f.state.slot, 0x43)
  assert.deepEqual(f.state.field90, [41, 123, 123])
})
test('native4254C0 NULL target and fresh cleanup depth retain original lazy counter and network policy', () => {
  const nulls = fixture()
  nulls.state.target = null
  nulls.state.frameTarget = undefined
  nulls.path.flags = 0
  assert.equal(api.originalMoveTarget(nulls.host), 0)
  assert.deepEqual(names(nulls), ['target', 'path'])
  const root = fixture()
  root.state.target = null
  root.path.flags = 4
  root.host.cleanupMotion = () => {
    root.events.push(['cleanup'])
    root.state.depth = 0
  }
  assert.equal(api.originalMoveTarget(root.host), 1)
  assert.equal(names(root).includes('field90'), false)
  for (const network of [0, 1, 2, 3]) {
    const f = fixture()
    f.state.network = network
    f.path.flags = 0x3c
    f.state.slot = 0xf1
    assert.equal(api.originalMoveTarget(f.host), 1)
    assert.equal(f.path.flags, 0x39)
    assert.equal(f.state.slot, network === 1 ? 0xc1 : 0xc3)
    assert.equal(rows(f, 'setSlot').length, network === 1 ? 1 : 2)
  }
})
test('native MoveNear rejects getters asynchronous ports and replaced buffers without invoking user accessors', () => {
  let getters = 0
  const f = fixture()
  f.state.to = {
    get low() {
      getters++
      return 1
    },
    high: 2,
  }
  assert.throws(() => api.originalMoveNearObjectPath(f.host), /own DATA/)
  assert.equal(getters, 0)
  const q = fixture()
  q.host.preparePath = () => ({
    get then() {
      getters++
      throw Error('not read')
    },
  })
  assert.throws(() => api.originalMoveNearObjectPath(q.host), /synchronously/)
  assert.equal(getters, 0)
  assert.equal(q.state.finds, 0)
  const replaced = fixture()
  replaced.host.findPath = (r: any) => {
    r.directions = []
    return 4
  }
  assert.throws(() => api.originalMoveNearObjectPath(replaced.host), /buffer identity/)
  const missing = fixture()
  missing.state.frameTarget = undefined
  assert.throws(() => api.originalMoveTarget(missing.host), /unavailable/)
  assert.equal(names(missing).includes('cleanup'), false)
  const async = fixture()
  async.path.flags = 4
  async.host.cleanupMotion = () => Promise.reject(Error('native async refusal'))
  assert.throws(() => api.originalMoveTarget(async.host), /synchronously/)
  assert.equal(rows(async, 'setSlot').length, 0)
})
function contains(error: any, marker: Error, seen = new Set<any>()): boolean {
  if (error === marker) return true
  if (!error || typeof error !== 'object' || seen.has(error)) return false
  seen.add(error)
  return (
    contains(error.cause, marker, seen) ||
    (Array.isArray(error.errors) && error.errors.some((r: any) => contains(r, marker, seen)))
  )
}
test('real ScriptEngine caught MoveNear failure poisons staged globals RNG and path with exact rollback and retry', () => {
  const script = api.defineScript({
      id: 'owned:move-near',
      name: 'move-near',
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
        contentIdentity: 'owned-move-near',
        resolve(id: string) {
          return id === 'owned:move-near' ? script : undefined
        },
      },
    }),
    before = engine.snapshot(),
    marker = Error('actual native near-path service failed')
  let applied: any = null,
    published = 0,
    discarded = 0,
    caught = false,
    outer: any
  const installedCount = () => {
    const value: unknown = applied
    assert.ok(value && typeof value === 'object', 'actual participant installed the numeric path')
    return (value as { count: number }).count
  }
  const prepare = (fault: boolean) =>
    engine.prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'owned:move-near', entryLine: 0 })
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
      f.host.findPath = (r: any) => {
        draft.random(1, 100)
        const n = find(r)
        if (fault) throw marker
        return n
      }
      try {
        assert.equal(api.originalMoveNearObjectPath(f.host), 1)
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
    assert.equal(installedCount(), 6)
    undo.preflightRollback()
    undo.rollback()
    assert.equal(applied, null)
    assert.deepEqual(engine.snapshot(), before)
    const retry = prepare(false)
    retry.commit()
    assert.equal(installedCount(), 6)
    retry.flushEffects()
    assert.deepEqual(retry.publicationErrors, [])
    assert.equal(published, 1)
  } finally {
    engine.dispose()
  }
})
