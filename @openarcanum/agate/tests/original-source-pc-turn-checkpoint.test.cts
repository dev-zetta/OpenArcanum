// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalSourcePcTurnCheckpoint';export * from './server/authority/OriginalActorGoalData';export {createOriginalAttackGoalRun} from './server/authority/OriginalAttackGoalRun'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  api = mod.exports
})
function fixture() {
  const data = api.patchOriginalTurnGoalDirection(api.initializeOriginalActorGoalData({ low: 1, high: 2 }, 53), 5),
    state = api.createOriginalAttackGoalRun('pc', api.createOriginalAttackRequestFrame(data), 120, 0),
    cell = { slot: 0, generation: 1, allocationSerial: 0, lane: 'pc-turn', subject: 'pc' },
    notifications = Array.from({ length: 5 }, (_, i) => ({
      currentHandle: { low: data.knownWords[2 + i * 2], high: data.knownWords[3 + i * 2] },
      knownBytes: {},
    })),
    rows = JSON.parse(JSON.stringify([{ cell, state, initialData: data, notifications }])),
    scheduler = {
      cells: [cell],
      main: [{ slot: 0, generation: 1, allocationSerial: 0, dueNative: state.dueNative }],
      pending: [],
      physicalScratch: [{ frameIntervalMs: state.frameIntervalMs }],
    }
  return { rows, scheduler }
}
test('PC turn numeric checkpoint stays detached, immutable and retains canonical initialized DATA identity', () => {
  const f = fixture(),
    read = api.readOriginalSourcePcTurns(f.rows)
  api.assertOriginalSourcePcTurnsScheduler(read, f.scheduler, 'pc')
  assert.equal(read.length, 1)
  assert.equal(api.readOriginalInitializedActorGoalData(read[0].initialData) === read[0].initialData, true)
  f.rows[0].state.frames[0].turnDirection = 0
  f.rows[0].notifications[0].knownBytes[0] = 255
  assert.equal(read[0].state.frames[0].turnDirection, 5)
  assert.equal(Object.hasOwn(read[0].notifications[0].knownBytes, 0), false)
  assert.ok(Object.isFrozen(read[0].state.frames[0]))
})
test('PC turn parsing never invokes accessors, proxies, toJSON or sparse-array providers', () => {
  let calls = 0
  const f = fixture(),
    getter = {
      get turns() {
        calls++
        throw Error('getter')
      },
    },
    proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('proxy')
        },
        getPrototypeOf() {
          calls++
          throw Error('proxy prototype')
        },
      },
    )
  for (const value of [
    getter,
    proxy,
    [,],
    Object.assign([,], { extra: 1 }),
    [
      {
        toJSON() {
          calls++
          throw Error('toJSON')
        },
      },
    ],
  ])
    assert.throws(() => api.readOriginalSourcePcTurns(value))
  assert.equal(calls, 0)
  Object.defineProperty(f.rows[0], 'state', {
    get() {
      calls++
      throw Error('state getter')
    },
    enumerable: true,
  })
  assert.throws(() => api.readOriginalSourcePcTurns(f.rows))
  assert.equal(calls, 0)
})
for (const [name, mutate] of [
  ['direction outside0..7', (f: any) => (f.rows[0].initialData.knownWords[30] = 8)],
  ['different frame direction', (f: any) => (f.rows[0].state.frames[0].turnDirection = 4)],
  ['unknown initialized stack word', (f: any) => (f.rows[0].initialData.knownWords[99] = 0)],
  ['changed canonical self', (f: any) => (f.rows[0].state.frames[0].self.low = 3)],
  ['foreign target handle', (f: any) => (f.rows[0].state.frames[0].target = { low: 3, high: 4 })],
  ['different lane', (f: any) => (f.rows[0].cell.lane = 'attack')],
  ['changed subject', (f: any) => (f.rows[0].cell.subject = 'npc')],
  ['out-of-range physical slot', (f: any) => (f.rows[0].cell.slot = 216)],
  ['wrong notification handle', (f: any) => (f.rows[0].notifications[1].currentHandle.low = 1)],
  ['out-of-range notification byte', (f: any) => (f.rows[0].notifications[0].knownBytes[0] = 256)],
  ['foreign byte offset', (f: any) => (f.rows[0].notifications[0].knownBytes[36] = 0)],
  ['duplicate main turn', (f: any) => f.rows.push(f.rows[0])],
] as const)
  test('PC turn checkpoint refuses ' + name, () => {
    const f = fixture()
    mutate(f)
    assert.throws(() => api.readOriginalSourcePcTurns(f.rows))
  })
for (const [name, mutate] of [
  ['missing payload', (f: any) => (f.rows = [])],
  ['missing common slot', (f: any) => (f.scheduler.cells = [])],
  ['changed generation', (f: any) => (f.scheduler.cells[0] = { ...f.scheduler.cells[0], generation: 2 })],
  ['changed due time', (f: any) => f.scheduler.main[0].dueNative++],
  ['duplicate due event', (f: any) => f.scheduler.pending.push(f.scheduler.main[0])],
  ['changed physical interval', (f: any) => f.scheduler.physicalScratch[0].frameIntervalMs++],
  ['unowned player goal', (f: any) => f.scheduler.cells.push({ ...f.scheduler.cells[0], lane: 'fidget', slot: 1 })],
] as const)
  test('PC turn/common join refuses ' + name, () => {
    const f = fixture()
    mutate(f)
    assert.throws(() =>
      api.assertOriginalSourcePcTurnsScheduler(api.readOriginalSourcePcTurns(f.rows), f.scheduler, 'pc'),
    )
  })
