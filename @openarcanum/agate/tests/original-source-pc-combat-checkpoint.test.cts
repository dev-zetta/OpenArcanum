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
          "export * from './server/authority/OriginalSourcePcCombatCheckpoint';export * from './server/authority/OriginalActorGoalData';export {createOriginalFidgetGoalRun} from './server/authority/OriginalFidgetGoalRun'",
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
  const initialData = api.initializeOriginalActorGoalData({ low: 1, high: 2 }, 2),
    state = api.createOriginalFidgetGoalRun('pc', initialData, 120, 0),
    cell = { slot: 0, generation: 1, allocationSerial: 0, lane: 'fidget', subject: 'pc' },
    notifications = Array.from({ length: 5 }, (_, i) => ({
      currentHandle: { low: initialData.knownWords[2 + i * 2], high: initialData.knownWords[3 + i * 2] },
      knownBytes: {},
    })),
    saved = JSON.parse(
      JSON.stringify({
        version: 2,
        flags: 0x40000,
        itemTriggerSource: { low: 0, high: 0 },
        aid: { word: 0x28000001, revision: 3, fidget: null },
        fidgets: [{ cell, state, initialData, notifications, initialDueNative: 125 }],
      }),
    ),
    scheduler = {
      cells: [cell],
      main: [{ slot: 0, generation: 1, allocationSerial: 0, dueNative: state.dueNative }],
      pending: [],
      physicalScratch: [{ frameIntervalMs: 0 }],
    }
  return { saved, scheduler }
}
test('standalone combat checkpoint retains initial idle allocation without inventing word provenance', () => {
  const f = fixture(),
    read = api.readOriginalSourcePcCombatCheckpoint(f.saved)
  api.assertOriginalSourcePcCombatScheduler(read, f.scheduler, 'pc')
  f.saved.flags = 0
  f.saved.fidgets[0].notifications[0].knownBytes[0] = 255
  assert.equal(read.flags, 0x40000)
  assert.equal(Object.hasOwn(read.fidgets[0].notifications[0].knownBytes, 0), false)
  assert.ok(Object.isFrozen(read.fidgets[0].state.data.knownWords))
})
test('advanced standing frame requires the exact retained idle provenance', () => {
  const f = fixture()
  f.saved.aid.word |= 5 << 14
  f.saved.aid.fidget = { ...f.saved.fidgets[0].cell }
  f.saved.fidgets[0].state.data.knownWords[18] = 0x28000001
  const read = api.readOriginalSourcePcCombatCheckpoint(f.saved)
  api.assertOriginalSourcePcCombatScheduler(read, f.scheduler, 'pc')
  assert.equal((read.aid.word >>> 14) & 31, 5)
})
test('standing noncombat and combat without an admitted idle remain exact saved states', () => {
  const f = fixture()
  f.saved.fidgets = []
  f.scheduler.cells = []
  f.scheduler.main = []
  for (const flags of [0, 0x40000]) {
    f.saved.flags = flags
    f.saved.aid.word = 0x28000000 | ((flags >>> 18) & 1)
    api.assertOriginalSourcePcCombatScheduler(api.readOriginalSourcePcCombatCheckpoint(f.saved), f.scheduler, 'pc')
  }
})
test('combat checkpoint rejects accessors and proxies before executing their suppliers', () => {
  let calls = 0
  const f = fixture()
  Object.defineProperty(f.saved.aid, 'word', {
    get() {
      calls++
      throw Error('getter')
    },
    enumerable: true,
  })
  assert.throws(() => api.readOriginalSourcePcCombatCheckpoint(f.saved))
  assert.throws(() =>
    api.readOriginalSourcePcCombatCheckpoint(
      new Proxy(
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
      ),
    ),
  )
  assert.equal(calls, 0)
})
for (const [name, mutate] of [
  ['version', (f: any) => (f.saved.version = 1)],
  ['trigger word', (f: any) => (f.saved.itemTriggerSource.low = -1)],
  ['trigger extra field', (f: any) => (f.saved.itemTriggerSource.extra = 0)],
  ['foreign flags', (f: any) => (f.saved.flags |= 1)],
  ['stance/word mismatch', (f: any) => (f.saved.aid.word &= ~1)],
  ['frame without provenance', (f: any) => (f.saved.aid.word |= 1 << 14)],
  ['weapon selector', (f: any) => (f.saved.aid.word |= 2)],
  ['attack animation', (f: any) => (f.saved.aid.word |= 20 << 6)],
  [
    'missing idle payload',
    (f: any) => {
      f.saved.aid.fidget = f.saved.fidgets[0].cell
      f.saved.fidgets = []
    },
  ],
  ['wrong provenance', (f: any) => (f.saved.aid.fidget = { ...f.saved.fidgets[0].cell, generation: 2 })],
  ['duplicate idle', (f: any) => f.saved.fidgets.push(f.saved.fidgets[0])],
  ['unknown initialized operand', (f: any) => (f.saved.fidgets[0].initialData.knownWords[99] = 0)],
  ['changed initialized self', (f: any) => (f.saved.fidgets[0].state.data.self.low = 3)],
  ['changed NULL operand', (f: any) => (f.saved.fidgets[0].state.data.knownWords[4] = 1)],
  ['extra runtime operand', (f: any) => (f.saved.fidgets[0].state.data.knownWords[99] = 0)],
  ['in-flight callback', (f: any) => (f.saved.fidgets[0].state.process = {})],
  ['inactive payload', (f: any) => (f.saved.fidgets[0].state.active = false)],
  ['foreign subject', (f: any) => (f.saved.fidgets[0].cell.subject = 'npc')],
  ['wrong notification', (f: any) => (f.saved.fidgets[0].notifications[0].currentHandle.low = 4)],
  ['notification byte', (f: any) => (f.saved.fidgets[0].notifications[0].knownBytes[36] = 0)],
  ['deadline before allocation', (f: any) => (f.saved.fidgets[0].state.dueNative = 0)],
] as const)
  test('standalone combat checkpoint refuses ' + name, () => {
    const f = fixture()
    mutate(f)
    assert.throws(() => api.readOriginalSourcePcCombatCheckpoint(f.saved))
  })
for (const [name, mutate] of [
  ['missing common cell', (f: any) => (f.scheduler.cells = [])],
  ['wrong generation', (f: any) => (f.scheduler.cells[0] = { ...f.scheduler.cells[0], generation: 2 })],
  ['wrong due time', (f: any) => f.scheduler.main[0].dueNative++],
  ['duplicate event', (f: any) => f.scheduler.pending.push(f.scheduler.main[0])],
  ['physical timing', (f: any) => f.scheduler.physicalScratch[0].frameIntervalMs++],
  ['wrong player', (f: any) => (f.scheduler.cells[0] = { ...f.scheduler.cells[0], subject: 'npc' })],
] as const)
  test('standalone combat scheduler join refuses ' + name, () => {
    const f = fixture()
    mutate(f)
    assert.throws(() =>
      api.assertOriginalSourcePcCombatScheduler(api.readOriginalSourcePcCombatCheckpoint(f.saved), f.scheduler, 'pc'),
    )
  })

test('standalone item-trigger source retains NULL or the actual PC and rejects another allocation', () => {
  const f = fixture(),
    self = { low: 1, high: 2 }
  api.assertOriginalSourcePcCombatTrigger(api.readOriginalSourcePcCombatCheckpoint(f.saved), self)
  f.saved.itemTriggerSource = { ...self }
  const saved = api.readOriginalSourcePcCombatCheckpoint(f.saved)
  api.assertOriginalSourcePcCombatTrigger(saved, self)
  f.saved.itemTriggerSource.low = 4
  assert.deepEqual({ ...saved.itemTriggerSource }, self)
  assert.throws(() => api.assertOriginalSourcePcCombatTrigger(api.readOriginalSourcePcCombatCheckpoint(f.saved), self))
  assert.throws(() => api.assertOriginalSourcePcCombatTrigger(saved, { low: 1, high: 3 }))
  assert.throws(() => api.assertOriginalSourcePcCombatTrigger(saved, { low: 0, high: 0 }))
})
