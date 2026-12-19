// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalNpcPlanningData,
  OriginalNpcPlanningRow,
  OriginalNpcPlanningBudget,
} from '../dist-types/server/authority/OriginalNpcPlanningSearch'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let pc: typeof import('../dist-types/server/authority/OriginalNpcPlanningSearch').searchOriginalPcPlanningImage
let npc: typeof import('../dist-types/server/authority/OriginalNpcPlanningSearch').searchOriginalNpcPlanningImage
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/server/authority/OriginalNpcPlanningSearch'",
        resolveDir: root,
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
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  pc = compiled.exports.searchOriginalPcPlanningImage
  npc = compiled.exports.searchOriginalNpcPlanningImage
})
const handle = (low: number) => ({ low, high: 1 }),
  mover = handle(1),
  policy = { npcSearchCountLimit: 0, npcSearchElapsedLimit: 0 }
function row(id: number, type: number, extra: Partial<OriginalNpcPlanningRow> = {}): OriginalNpcPlanningRow {
  return {
    handle: handle(id),
    type,
    baseFlags: 0,
    currentArt: null,
    spellFlags: null,
    dead: null,
    portal: null,
    sceneryGoals: 'unavailable',
    ...extra,
  }
}
function fixture() {
  const rows: OriginalNpcPlanningRow[] = [row(1, 15, { dead: false })],
    loaded: { location: readonly [number, number]; rows: number[] }[] = [],
    terrain: { location: readonly [number, number]; blocked: 0 | 1; ignoreBlocked: 0 | 1 }[] = []
  for (let high = 0; high < 64; high++)
    for (let low = 0; low < 64; low++) terrain.push({ location: [low, high], blocked: 0, ignoreBlocked: 0 })
  const data: OriginalNpcPlanningData = { limits: [64, 64], coverage: [[0, 0]], rows, loaded, terrain, pcLeader: null }
  const request = (flags = 0) => ({
    actor: mover,
    from: [10, 10] as const,
    target: [12, 10] as const,
    flags,
    maximumSteps: 32,
  })
  return {
    data,
    rows,
    loaded,
    terrain,
    request,
    add(at: readonly [number, number], value: OriginalNpcPlanningRow) {
      const index = rows.push(value) - 1
      let bucket = loaded.find(r => r.location[0] === at[0] && r.location[1] === at[1])
      if (!bucket) loaded.push((bucket = { location: at, rows: [] }))
      bucket.rows.push(index)
      return index
    },
    run(
      flags = 0,
      mode = 0,
      budget: OriginalNpcPlanningBudget = { window: 0, count: 2147483647, elapsed: 2147483647, initialized: true },
    ) {
      return pc({ ...data, restrictionMode: mode }, request(flags), budget, policy)
    },
  }
}
test('PC greedy path uses shared native directions and preserves even an exhausted NPC budget', () => {
  const f = fixture(),
    budget = { window: 0, count: 2147483647, elapsed: 2147483647, initialized: true },
    r = f.run(0, 0, budget)
  assert.equal(r.path.count, 2)
  assert.deepEqual(r.path.writtenDirections, [5, 5])
  assert.deepEqual(r.budget, budget)
  assert.equal(r.leaderRead, false)
  assert.equal(Object.isFrozen(r) && Object.isFrozen(r.path.writtenDirections), true)
})
test('PC weighted detour never resets or charges stale NPC windows or signed counters', () => {
  const f = fixture()
  f.add([11, 10], row(2, 3))
  for (const budget of [
    { window: 0, count: 2147483647, elapsed: 2147483647, initialized: true },
    { window: 1, count: -2147483648, elapsed: -2147483648 },
    { window: 0, count: 99, elapsed: 99, initialized: false },
  ]) {
    const r = f.run(0, 0, budget)
    assert.equal(r.path.count >= 2, true)
    assert.notDeepEqual(r.path.writtenDirections, [5, 5])
    assert.deepEqual(r.budget, budget)
    assert.deepEqual(budget, r.budget)
  }
})
test('PC numeric profile cannot relabel an NPC; the existing NPC entry still rejects a PC', () => {
  const f = fixture(),
    budget = { window: 0, count: 0, elapsed: 0 }
  assert.throws(() => npc(f.data, f.request(), budget, policy), /NPC mover/)
  f.rows[0] = row(1, 16, { dead: false })
  assert.throws(() => f.run(), /PC mover/)
})
test('PC restriction mode zero blocks either original player restriction bit and never reads a leader', () => {
  const f = fixture(),
    i = f.add([11, 10], row(2, 17, { baseFlags: 0x400 }))
  assert.equal(f.run(0x20).path.count, 2)
  for (const bit of [0x1000000, 0x2000000, 0x3000000]) {
    f.rows[i] = row(2, 17, { baseFlags: 0x400 | bit })
    const r = f.run(0x20)
    assert.equal(r.path.count, 0)
    assert.equal(r.leaderRead, false)
  }
  f.rows[i] = row(2, 17, { baseFlags: 0x400 })
  assert.equal(f.run(0x20).path.count, 2)
})
test('PC restriction mode one remains a reached refusal; bypass and no Trap skip it', () => {
  const f = fixture()
  assert.equal(f.run(0, 1).path.count, 2)
  f.add([11, 10], row(2, 17, { baseFlags: 0x400 }))
  assert.throws(() => f.run(0x20, 1), /PC-led restriction unavailable/)
  assert.equal(f.run(0x40, 1).path.count, 2)
})
test('loaded first Trap order remains authoritative for the PC restriction branch', () => {
  const f = fixture()
  f.add([11, 10], row(2, 17, { baseFlags: 0x400 }))
  f.add([11, 10], row(3, 17, { baseFlags: 0x1000400 }))
  assert.equal(f.run(0x20).path.count, 2)
  f.loaded[0]!.rows.reverse()
  assert.equal(f.run(0x20).path.count, 0)
})
test('PC Portal and creature decisions retain reached facts and absent Unlock reservation', () => {
  const f = fixture(),
    i = f.add(
      [10, 10],
      row(2, 1, { currentArt: (0x30000000 | (5 << 11)) >>> 0, portal: { flags: 2, open: false, unlock: 'unbound' } }),
    )
  const r = f.run(0x20)
  assert.equal(r.path.count, 0)
  assert.deepEqual(r.absentUnlockRows, [i])
  assert.equal(r.leaderRead, false)
  f.rows[i] = row(2, 1, {
    currentArt: (0x30000000 | (5 << 11)) >>> 0,
    portal: { flags: 0, open: false, unlock: 'bound' },
  })
  assert.throws(() => f.run(), /script execution/)
  f.rows[i] = row(2, 1, {
    currentArt: (0x30000000 | (5 << 11)) >>> 0,
    portal: { flags: 0, open: false, unlock: 'unbound' },
  })
  assert.throws(
    () => f.run(),
    (e: any) => e.code === 'ORIGINAL_PC_PORTAL_PERMISSION_REQUIRED' && e.portal.low === 2 && e.rotation === 5,
  )
  const other = fixture()
  other.add([11, 10], row(2, 16))
  assert.throws(() => other.run(), /canonical life unavailable/)
  assert.equal(other.run(0x10).path.count, 2)
})
test('PC data must not substitute a party leader or omit reached terrain', () => {
  const f = fixture()
  f.rows.push(row(2, 15))
  assert.throws(
    () =>
      pc(
        { ...f.data, pcLeader: handle(2), restrictionMode: 0 },
        f.request(),
        { window: 0, count: 0, elapsed: 0 },
        policy,
      ),
    /substitute an NPC leader/,
  )
  f.terrain.length = 0
  assert.throws(() => f.run(), /terrain cell unavailable/)
})
test('PC request and restriction accessors or proxies never execute as scalar data', () => {
  const f = fixture()
  let calls = 0
  const budget = { window: 0, count: 0, elapsed: 0 },
    data = { ...f.data, restrictionMode: 0 }
  Object.defineProperty(data, 'restrictionMode', {
    enumerable: true,
    get() {
      calls++
      return 0
    },
  })
  assert.throws(() => pc(data, f.request(), budget, policy), /accessor/)
  assert.throws(
    () =>
      pc(
        new Proxy(
          { ...f.data, restrictionMode: 0 },
          {
            ownKeys() {
              calls++
              return []
            },
          },
        ),
        f.request(),
        budget,
        policy,
      ),
    /scalar DATA/,
  )
  const req = f.request()
  Object.defineProperty(req, 'actor', {
    enumerable: true,
    get() {
      calls++
      return mover
    },
  })
  assert.throws(() => pc({ ...f.data, restrictionMode: 0 }, req, budget, policy), /accessor/)
  assert.equal(calls, 0)
  assert.deepEqual(budget, { window: 0, count: 0, elapsed: 0 })
})
