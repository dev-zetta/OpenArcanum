// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric fixtures only. These do not mint Source actors or native slots.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalActorGoalData'\nexport * from './server/authority/OriginalActorGoalRequestQueries'",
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const actor = { low: 17, high: 23 },
  victim = { low: 41, high: 42 },
  aliases = [19, -1, -1]
const request = () => api.patchOriginalAttackGoalTarget(api.initializeOriginalActorGoalData(actor, 18), victim)
const slot = (at: number, root = 18, fields: Record<string, unknown> = {}) => ({
  slot: at,
  idSlot: at,
  flags: 1,
  goalDepth: 0,
  actor: { ...actor },
  rootGoal: root,
  currentGoal: root,
  ...fields,
})
const operand = (data: any, pair: number) => ({
  low: data.knownWords[2 + pair * 2],
  high: data.knownWords[3 + pair * 2],
})

test('44D500 and 434B00 retain only initialized DATA and patch the exact target words', () => {
  const initial = api.initializeOriginalActorGoalData(actor, 18),
    updated = api.patchOriginalAttackGoalTarget(initial, victim)
  assert.equal(updated.nativeByteLength, 376)
  assert.equal(updated.goalType, 18)
  assert.deepEqual(updated.self, actor)
  assert.equal(initial.knownWords[4], 0)
  assert.equal(initial.knownWords[5], 0)
  assert.equal(updated.knownWords[4], 41)
  assert.equal(updated.knownWords[5], 42)
  for (const index of [1, 17, 19, 43, 93])
    assert.equal(Object.hasOwn(updated.knownWords, index), false, 'native unwritten words stay absent')
  assert.equal(updated.knownWords[16], 0xffffffff)
  assert.equal(updated.knownWords[12], 0)
  assert.equal(Object.isFrozen(updated) && Object.isFrozen(updated.knownWords), true)
  assert.equal(api.readOriginalInitializedActorGoalData(updated) === updated, true)
  assert.deepEqual(
    Object.keys(updated.knownWords).filter(k => updated.knownWords[k] !== initial.knownWords[k]),
    ['4', '5'],
  )
})

test('initialized goal identity rejects clones proxies other goal types and target accessors', () => {
  const data = request()
  assert.throws(() => api.patchOriginalAttackGoalTarget({ ...data }, victim), /actual initialized/)
  assert.throws(() => api.readOriginalInitializedActorGoalData(new Proxy(data, {})), /actual initialized/)
  assert.throws(
    () => api.patchOriginalAttackGoalTarget(api.initializeOriginalActorGoalData(actor, 53), victim),
    /Attack18/,
  )
  let reads = 0
  const target = {
    get low() {
      reads++
      return 2
    },
    high: 1,
  }
  assert.throws(() => api.patchOriginalAttackGoalTarget(data, target), /DATA/)
  assert.equal(reads, 0)
})

test('44E8C0 scans eligible ROOT header C independently from priority header 8', () => {
  const rows = [slot(8, 53), slot(2, 7, { currentGoal: 53 }), slot(1, 18, { flags: 3 })]
  const headers = [
    { goal: 7, header8: 0, header12: 1 },
    { goal: 53, header8: 1, header12: 0 },
  ]
  assert.equal(api.findOriginalActorHeader12ZeroGoal(rows, actor, headers).slot, 8)
  assert.equal(api.findOriginalActorHeader12ZeroGoal([slot(3, 53)], actor, headers).slot, 3)
  assert.equal(api.findOriginalActorHeader12ZeroGoal([slot(3, 7)], actor, headers), null)
})

test('44E710 scans later physical slots and only requested direct aliases', () => {
  const data = request(),
    rows = [slot(9, 19), slot(1, 53), slot(4, 20)],
    reads: number[] = []
  const found = api.findOriginalActorDuplicateGoal(rows, actor, data, aliases, (row: any, pair: number) => {
    reads.push(row.slot)
    return operand(data, pair)
  })
  assert.equal(found.slot, 9)
  assert.deepEqual(reads, Array(6).fill(9))
  assert.equal(
    api.findOriginalActorDuplicateGoal([slot(2, 20)], actor, data, aliases, () => {
      throw Error('alias20 must remain unread')
    }),
    null,
  )
})

test('44E710 reads pair six but five equal pairs already satisfy the native threshold', () => {
  const data = request(),
    reads: number[] = []
  const found = api.findOriginalActorDuplicateGoal([slot(2)], actor, data, aliases, (_row: any, pair: number) => {
    reads.push(pair)
    return pair === 5 ? { low: 99, high: 88 } : operand(data, pair)
  })
  assert.equal(found.slot, 2)
  assert.deepEqual(reads, [0, 1, 2, 3, 4, 5])
  const missed = api.findOriginalActorDuplicateGoal([slot(2)], actor, data, aliases, (_row: any, pair: number) =>
    pair === 4 ? { low: 99, high: 88 } : operand(data, pair),
  )
  assert.equal(missed, null)
})

test('44E710 mismatch and alias terminator stop later operand access', () => {
  const data = request(),
    reads: number[] = []
  assert.equal(
    api.findOriginalActorDuplicateGoal([slot(2)], actor, data, aliases, (_row: any, pair: number) => {
      reads.push(pair)
      return { low: 1, high: 1 }
    }),
    null,
  )
  assert.deepEqual(reads, [0])
  assert.equal(
    api.findOriginalActorDuplicateGoal([slot(2, 19)], actor, data, [-1, 19, 20], () => {
      throw Error('terminated alias must remain unread')
    }),
    null,
  )
})

test('request queries keep native actor flag depth and id eligibility', () => {
  const data = request(),
    rows = [
      slot(0, 18, { flags: 0 }),
      slot(1, 18, { flags: 3 }),
      slot(2, 18, { goalDepth: -1 }),
      slot(3, 18, { idSlot: -1 }),
      slot(4, 18, { actor: victim }),
      slot(8, 18, { idSlot: 99 }),
    ]
  assert.equal(
    api.findOriginalActorDuplicateGoal(rows, actor, data, aliases, (_r: any, p: number) => operand(data, p)).slot,
    8,
  )
  assert.equal(
    api.findOriginalActorDuplicateGoal(rows, { low: 0, high: 0 }, data, aliases, () => {
      throw Error('null actor')
    }),
    null,
  )
  assert.equal(api.findOriginalActorHeader12ZeroGoal(rows, { low: 0, high: 0 }, []), null)
  assert.equal(api.findOriginalActorHeader12ZeroGoal([], actor, []), null)
})

test('missing headers unknown operands and reached supplier faults remain explicit', () => {
  const data = request()
  assert.throws(() => api.findOriginalActorHeader12ZeroGoal([slot(2, 53)], actor, []), /header\+0xC/)
  assert.throws(
    () => api.findOriginalActorDuplicateGoal([slot(2)], actor, data, aliases, () => ({ low: undefined, high: 0 })),
    /DWORD/,
  )
  const fault = new Error('owned root reader failure')
  assert.throws(
    () =>
      api.findOriginalActorDuplicateGoal([slot(2)], actor, data, aliases, () => {
        throw fault
      }),
    e => e === fault,
  )
  assert.throws(
    () =>
      api.findOriginalActorDuplicateGoal([slot(2)], actor, { ...data }, aliases, () => {
        throw fault
      }),
    /actual initialized/,
  )
})
