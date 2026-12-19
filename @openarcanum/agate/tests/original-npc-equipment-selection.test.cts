// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric ports exercise native selection and real fixture mutations.
// These fixtures carry no Source actor, inventory/ART writer or flag authority.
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
        contents: "export * from './server/authority/OriginalNpcEquipmentSelection'",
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
type H = { low: number; high: number }
type Item = {
  id: H
  slots: number[]
  score?: number
  location?: number
  kind?: number
  minimum?: number
  category?: number
  pair?: [number, number]
  pairs?: [number, number][]
  multiplier?: number
  available?: number
  range?: number
}
const actor: H = { low: 31, high: 41 },
  target: H = { low: 0xf0000000, high: 0x80000000 },
  id = (low: number, high = 0): H => ({ low, high }),
  key = (value: H) => value.high + ':' + value.low
function fixture(items: Item[] = []) {
  let inventory = items.map(row => row.id),
    slots = new Map<number, H>(),
    equips: { item: H; slot: number }[] = [],
    removals: number[] = []
  const all = new Map(items.map(row => [key(row.id), row])),
    trace: string[] = [],
    distances: H[] = [],
    channels: number[] = [],
    multipliers: { category: number; target: H | null; technical: boolean }[] = []
  const item = (value: H) => {
    const row = all.get(key(value))
    assert.ok(row, 'fixture item required')
    return row
  }
  const host: any = {
    guard<T>(body: () => T): T {
      const before = {
        inventory: inventory.slice(),
        slots: new Map(slots),
        equips: equips.slice(),
        removals: removals.slice(),
      }
      try {
        return body()
      } catch (error) {
        inventory = before.inventory
        slots = before.slots
        equips = before.equips
        removals = before.removals
        throw error
      }
    },
    inventoryCount(who: H) {
      assert.deepEqual(who, actor)
      trace.push('count:' + inventory.length)
      return inventory.length
    },
    currentSlot(_who: H, slot: number) {
      trace.push('current:' + slot)
      return slots.get(slot) ?? null
    },
    eligible(value: H, slot: number) {
      trace.push('eligible:' + value.low + ':' + slot)
      return item(value).slots.includes(slot) ? 0 : 9
    },
    unequip(_who: H, slot: number) {
      trace.push('unequip:' + slot)
      slots.delete(slot)
      removals.push(slot)
      return false
    },
    inventoryItem(_who: H, index: number) {
      trace.push('item:' + index)
      return inventory[index]
    },
    inventoryLocation(value: H) {
      trace.push('location:' + value.low)
      return item(value).location ?? 0
    },
    nonweaponScore(value: H) {
      trace.push('score:' + value.low)
      return item(value).score ?? 0
    },
    weaponGateKind(value: H) {
      trace.push('kind:' + value.low)
      return item(value).kind ?? 10000
    },
    actorGateValue(_who: H, kind: number) {
      trace.push('actorGate:' + kind)
      return 10
    },
    weaponGateMinimum(value: H) {
      trace.push('minimum:' + value.low)
      return item(value).minimum ?? 0
    },
    weaponCategory(value: H) {
      trace.push('category:' + value.low)
      return item(value).category ?? 2
    },
    damageRange(value: H, _who: H, channel: number, category: number, zero: number) {
      trace.push('damage:' + value.low + ':' + channel)
      channels.push(channel)
      assert.equal(category, item(value).category ?? 2)
      assert.equal(zero, 0)
      const pair = item(value).pairs?.[channel] ?? item(value).pair ?? [100, 100]
      return { first: pair[0], second: pair[1] }
    },
    basicSkillAvailable(_who: H, category: number) {
      trace.push('basicAvailable:' + category)
      return activeAvailable
    },
    basicMultiplier(_who: H, category: number, to: H | null) {
      multipliers.push({ category, target: to, technical: false })
      return activeMultiplier
    },
    technicalSkillAvailable(_who: H, category: number) {
      trace.push('technicalAvailable:' + category)
      return activeAvailable
    },
    technicalMultiplier(_who: H, category: number, to: H | null) {
      multipliers.push({ category, target: to, technical: true })
      return activeMultiplier
    },
    targetDistance(_who: H, to: H) {
      trace.push('distance')
      distances.push(to)
      return distance
    },
    weaponRange(value: H) {
      trace.push('range:' + value.low)
      return item(value).range ?? 100
    },
    equip(value: H, slot: number) {
      trace.push('equip:' + value.low + ':' + slot)
      slots.set(slot, value)
      equips.push({ item: value, slot })
      return 0
    },
  }
  let activeAvailable = 1,
    activeMultiplier = 100,
    distance: H = { low: 10, high: 0 }
  return {
    host,
    all,
    trace,
    distances,
    channels,
    multipliers,
    item,
    get inventory() {
      return inventory
    },
    set inventory(value: H[]) {
      inventory = value
    },
    get slots() {
      return slots
    },
    get equips() {
      return equips
    },
    get removals() {
      return removals
    },
    set available(value: number) {
      activeAvailable = value
    },
    set multiplier(value: number) {
      activeMultiplier = value
    },
    set distance(value: H) {
      distance = value
    },
  }
}
const select = (f: ReturnType<typeof fixture>, slot = 1004, to: H | null = null) =>
  api.selectOriginalNpcEquipmentSlot(f.host, actor, slot, to)
const picked = (f: ReturnType<typeof fixture>) => f.equips.map(row => [row.item.low, row.item.high, row.slot])

test('4654F0 visits all nine slots with explicit target and fresh lists after actual prior equip', () => {
  const a = id(1),
    b = id(2),
    f = fixture([
      { id: a, slots: [1000], score: 3 },
      { id: b, slots: [1001], score: 4 },
    ]),
    equip = f.host.equip
  f.host.equip = (value: H, slot: number) => {
    const result = equip(value, slot)
    if (slot === 1000) f.inventory = [b]
    return result
  }
  api.maintainOriginalNpcEquipment(f.host, actor, target)
  assert.deepEqual(
    f.trace.filter(value => value.startsWith('current:')),
    Array.from({ length: 9 }, (_, i) => 'current:' + (1000 + i)),
  )
  assert.deepEqual(
    f.trace.filter(value => value.startsWith('count:')),
    ['count:2', ...Array(8).fill('count:1')],
  )
  assert.deepEqual(picked(f), [
    [1, 0, 1000],
    [2, 0, 1001],
  ])
  assert.deepEqual(f.removals, [1004])
  assert.equal(f.distances.length, 9)
  for (const to of f.distances) assert.deepEqual(to, target)
  assert.equal(f.trace.indexOf('count:2') < f.trace.indexOf('current:1000'), true)
})

test('nonweapon ties preserve valid current or first inventory item and worn items read location twice', () => {
  const a = id(1),
    b = id(2),
    c = id(3),
    d = id(4),
    f = fixture([
      { id: a, slots: [1006], score: 10, location: 1006 },
      { id: b, slots: [1006], score: 10, location: 1 },
      { id: c, slots: [1006], score: 99, location: 1008 },
      { id: d, slots: [1006], score: 11, location: 1009 },
    ])
  f.slots.set(1006, a)
  select(f, 1006)
  assert.deepEqual(picked(f), [[4, 0, 1006]])
  assert.equal(f.trace.filter(value => value === 'location:1').length, 2)
  assert.equal(f.trace.filter(value => value === 'location:2').length, 1)
  assert.equal(f.trace.filter(value => value === 'location:3').length, 2)
  assert.equal(f.trace.filter(value => value === 'location:4').length, 2)
  assert.equal(f.trace.includes('score:3'), false)
  const ties = fixture([
    { id: a, slots: [1006], score: 10, location: 1006 },
    { id: b, slots: [1006], score: 10 },
  ])
  ties.slots.set(1006, a)
  select(ties, 1006)
  assert.deepEqual(picked(ties), [[1, 0, 1006]])
  ties.slots.clear()
  ties.inventory = [b, { ...a }]
  ties.item(a).location = 0
  select(ties, 1006)
  assert.deepEqual(picked(ties).at(-1), [2, 0, 1006])
})

test('second nonweapon location is fresh and signed and empty nonweapon never unequips', () => {
  const a = id(1),
    f = fixture([{ id: a, slots: [1007], score: 20 }])
  let reads = 0
  f.host.inventoryLocation = () => (++reads === 1 ? 1000 : -1)
  select(f, 1007)
  assert.equal(reads, 2)
  assert.deepEqual(picked(f), [], 'second negative location is <=1008 and is skipped')
  const empty = fixture()
  select(empty, 1007, target)
  assert.deepEqual(empty.removals, [])
  assert.deepEqual(empty.trace, ['count:0', 'current:1007', 'distance'])
  const negative = fixture()
  negative.host.inventoryCount = () => -1
  select(negative, 1007)
  assert.deepEqual(picked(negative), [])
  const sentinel = fixture([{ id: id(9), slots: [1007], score: -0x80000000 }])
  select(sentinel, 1007)
  assert.deepEqual(
    picked(sentinel),
    [],
    'nonweapon strict comparison does not select an INT_MIN tie against empty best',
  )
})

test('invalid current removal precedes fresh indexed reads while count remains the original bound', () => {
  const old = id(1),
    a = id(2),
    b = id(3),
    f = fixture([
      { id: old, slots: [] },
      { id: a, slots: [1006], score: 5 },
      { id: b, slots: [1006], score: 6 },
    ])
  f.inventory = [old, a]
  f.slots.set(1006, old)
  const unequip = f.host.unequip
  f.host.unequip = (who: H, slot: number) => {
    const result = unequip(who, slot)
    f.inventory = [b, a]
    return result
  }
  select(f, 1006)
  assert.deepEqual(f.removals, [1006])
  assert.deepEqual(picked(f), [[3, 0, 1006]])
  assert.equal(f.trace.indexOf('unequip:1006') < f.trace.indexOf('item:0'), true)
  assert.deepEqual(
    f.trace.filter(value => value.startsWith('item:')),
    ['item:0', 'item:1'],
  )
})

test('weapon current is rescanned rather than score seeded and empty invalid current clears twice', () => {
  const old = id(1),
    a = id(2),
    f = fixture([
      { id: old, slots: [1004], score: 0x7fffffff },
      { id: a, slots: [1004] },
    ])
  f.slots.set(1004, old)
  f.inventory = [a]
  select(f)
  assert.deepEqual(picked(f), [[2, 0, 1004]])
  assert.equal(
    f.trace.some(value => value.startsWith('score:')),
    false,
  )
  const empty = fixture([{ id: old, slots: [] }])
  empty.slots.set(1004, old)
  empty.inventory = []
  select(empty)
  assert.deepEqual(empty.removals, [1004, 1004])
  const valid = fixture([{ id: old, slots: [1004] }])
  valid.slots.set(1004, old)
  valid.inventory = []
  select(valid)
  assert.deepEqual(valid.removals, [1004])
})

test('weapon sentinel skips threshold ports and failing signed threshold skips all scoring', () => {
  const a = id(1),
    b = id(2),
    f = fixture([
      { id: a, slots: [1004], kind: 4, minimum: 11 },
      { id: b, slots: [1004], kind: 10000 },
    ])
  select(f)
  assert.deepEqual(picked(f), [[2, 0, 1004]])
  assert.equal(f.trace.includes('category:1'), false)
  assert.equal(f.trace.includes('actorGate:4'), true)
  assert.equal(f.trace.includes('minimum:2'), false)
  assert.deepEqual(f.channels, [0, 1, 2, 3, 4])
  assert.equal(f.trace.includes('basicAvailable:2'), false)
})

test('basic and technical availability and zero multipliers preserve exact conditional calls', () => {
  for (const category of [1, 2, 11, 12, 15]) {
    const f = fixture([{ id: id(1), slots: [1004], category }])
    f.available = 0
    f.multiplier = 0
    select(f, 1004, target)
    assert.deepEqual(picked(f), [[1, 0, 1004]])
    assert.equal(f.multipliers.length, category === 2 ? 1 : 0)
    if (category === 2) assert.deepEqual(f.multipliers, [{ category: 2, target, technical: false }])
    if (category >= 12) assert.equal(f.trace.includes('technicalAvailable:' + (category - 12)), true)
  }
  const technical = fixture([{ id: id(1), slots: [1004], category: 14 }])
  technical.available = -1
  technical.multiplier = -3
  select(technical, 1004, target)
  assert.deepEqual(technical.multipliers, [{ category: 2, target, technical: true }])
})

test('signed pair ADD wrap, accumulation wrap, IMUL low32 and truncation determine actual weapon choices', () => {
  // Pair 0x7fffffff+1 wraps to INT_MIN before /2: the apparently huge item loses.
  const pair = fixture([
    {
      id: id(1),
      slots: [1004],
      pairs: [
        [0x7fffffff, 1],
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
    },
    { id: id(2), slots: [1004], pair: [0, 0] },
  ])
  pair.multiplier = 1
  select(pair)
  assert.deepEqual(picked(pair), [[2, 0, 1004]])
  // Five +0x20000000 channel averages wrap accumulated sum to -1610612736.
  const accumulation = fixture([
    { id: id(1), slots: [1004], pair: [0x20000000, 0x20000000] },
    { id: id(2), slots: [1004], pair: [0, 0] },
  ])
  accumulation.multiplier = 1
  select(accumulation)
  assert.deepEqual(picked(accumulation), [[2, 0, 1004]])
  // (-1)*INT_MIN wraps back to INT_MIN. Unbounded or floating products choose1.
  const multiply = fixture([
    {
      id: id(1),
      slots: [1004],
      pairs: [
        [-0x40000000, -0x40000000],
        [-0x40000000, -0x40000000],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
    },
    { id: id(2), slots: [1004], pair: [0, 0] },
  ])
  multiply.multiplier = -1
  select(multiply)
  assert.deepEqual(picked(multiply), [[2, 0, 1004]])
  // -1/2 and -1/100 both truncate toward zero; equal scores use larger handle.
  const truncate = fixture([
    {
      id: id(5),
      slots: [1004],
      pairs: [
        [-1, 0],
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
    },
    { id: id(1), slots: [1004], pair: [0, 0] },
  ])
  select(truncate)
  assert.deepEqual(picked(truncate), [[5, 0, 1004]])
  const divide = fixture([
    {
      id: id(5),
      slots: [1004],
      pairs: [
        [-1, -1],
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
    },
    { id: id(1), slots: [1004], pair: [0, 0] },
  ])
  divide.multiplier = 1
  select(divide)
  assert.deepEqual(picked(divide), [[5, 0, 1004]])
})

test('weapon ties use signed high DWORD followed by unsigned low DWORD', () => {
  const handles = [
    id(0xffffffff, 0xffffffff),
    id(1, 0),
    id(0x80000000, 0),
    id(0xffffffff, 0x80000000),
    id(0xffffffff, 0),
  ]
  const f = fixture(handles.map(value => ({ id: value, slots: [1004] })))
  select(f)
  assert.deepEqual(picked(f), [[0xffffffff, 0, 1004]])
  const high = fixture([
    { id: id(0xffffffff, 0xffffffff), slots: [1004] },
    { id: id(0, 1), slots: [1004] },
  ])
  select(high)
  assert.deepEqual(picked(high), [[0, 1, 1004]])
})

test('ranged candidate independently overrides stronger general choice and only improvements read range', () => {
  const a = id(10),
    b = id(20),
    c = id(5),
    f = fixture([
      { id: a, slots: [1004], pair: [100, 100], range: 5 },
      { id: b, slots: [1004], pair: [50, 50], range: 10 },
      { id: c, slots: [1004], pair: [20, 20], range: 100 },
    ])
  select(f, 1004, target)
  assert.deepEqual(picked(f), [[20, 0, 1004]])
  assert.deepEqual(
    f.trace.filter(value => value.startsWith('range:')),
    ['range:10', 'range:20'],
  )
  assert.equal(f.trace.indexOf('distance') < f.trace.indexOf('item:0'), true)
  const untargeted = fixture([{ id: a, slots: [1004] }])
  select(untargeted)
  assert.equal(untargeted.trace.includes('distance'), false)
  assert.equal(
    untargeted.trace.some(value => value.startsWith('range:')),
    false,
  )
})

test('target distance uses signed64 comparison against sign-extended signed weapon range', () => {
  const cases: { distance: H; range: number; picked: number }[] = [
    { distance: { low: 0xffffffff, high: 0 }, range: 0x7fffffff, picked: 1 },
    { distance: { low: 0, high: 1 }, range: 0x7fffffff, picked: 1 },
    { distance: { low: 0xfffffffe, high: 0xffffffff }, range: -1, picked: 2 },
    { distance: { low: 0xffffffff, high: 0xffffffff }, range: -2, picked: 1 },
    // Every signed32 range reaches INT64_MIN, so the stronger first candidate stays.
    { distance: { low: 0, high: 0x80000000 }, range: -0x80000000, picked: 1 },
  ]
  for (const row of cases) {
    const f = fixture([
      { id: id(1), slots: [1004], pair: [100, 100], range: -0x80000000 },
      { id: id(2), slots: [1004], pair: [50, 50], range: row.range },
    ])
    f.distance = row.distance
    select(f, 1004, target)
    assert.equal(f.equips[0]!.item.low, row.picked, 'signed64 ' + row.distance.high + ':' + row.distance.low)
  }
})

test('one synchronous guard rolls back earlier real choices when a later slot callback faults', () => {
  const a = id(1),
    b = id(2),
    f = fixture([
      { id: a, slots: [1000], score: 5 },
      { id: b, slots: [1001], score: 6 },
    ]),
    fault = new Error('owned later slot failure'),
    count = f.host.inventoryCount
  let reads = 0
  f.host.inventoryCount = (who: H) => {
    if (++reads === 3) throw fault
    return count(who)
  }
  assert.throws(
    () => api.maintainOriginalNpcEquipment(f.host, actor, target),
    error => error === fault,
  )
  assert.deepEqual(picked(f), [])
  assert.equal(f.slots.size, 0)
  assert.deepEqual(f.removals, [])
  assert.deepEqual(f.inventory, [a, b])
  assert.equal(f.trace.includes('equip:1:1000'), true)
  assert.equal(f.trace.includes('equip:2:1001'), true)
})

test('ordinary false or zero mutation returns are ignored while async mutations refuse and roll back', () => {
  const f = fixture([{ id: id(1), slots: [1006], score: 2 }])
  select(f, 1006)
  assert.deepEqual(picked(f), [[1, 0, 1006]])
  const empty = fixture()
  select(empty)
  assert.deepEqual(empty.removals, [1004])
  for (const operation of ['equip', 'unequip']) {
    const next = fixture(operation === 'equip' ? [{ id: id(1), slots: [1006], score: 2 }] : []),
      ordinary = next.host[operation]
    next.host[operation] = (...args: any[]) => {
      ordinary(...args)
      return Promise.resolve(false)
    }
    assert.throws(() => select(next, operation === 'equip' ? 1006 : 1004), /finish synchronously/)
    assert.deepEqual(picked(next), [])
    assert.deepEqual(next.removals, [])
    assert.equal(next.slots.size, 0)
  }
})

test('finite numeric ports reject asynchronous reads, malformed words and oversized inventory without success', () => {
  const f = fixture()
  f.host.inventoryCount = () => Promise.resolve(0)
  assert.throws(() => select(f), /finish synchronously/)
  for (const count of [1025, 0.5, NaN]) {
    f.host.inventoryCount = () => count
    assert.throws(() => select(f), /bounded integer/)
  }
  f.host.inventoryCount = () => 0
  assert.throws(() => api.selectOriginalNpcEquipmentSlot(f.host, { low: -1, high: 0 }, 1004, null), /bounded integer/)
  assert.throws(() => api.selectOriginalNpcEquipmentSlot(f.host, actor, 1009, null), /bounded integer/)
  f.host.guard = () => undefined
  assert.throws(() => select(f), /exactly once synchronously/)
  f.host.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(() => select(f), /exactly once synchronously/)
})

// The second return changes acceptance, not merely a call counter.
test('nonweapon selection consumes the fresh second location and preserves the first-read short circuit', () => {
  for (const first of [1000, 999]) {
    const old = id(71),
      replacement = id(72),
      f = fixture([
        { id: old, slots: [1006], score: 5, location: 1006 },
        { id: replacement, slots: [1006], score: 20 },
      ])
    f.slots.set(1006, old)
    f.inventory = [replacement]
    let reads = 0
    f.host.inventoryLocation = (value: H) => {
      assert.deepEqual(value, replacement)
      reads++
      if (first === 999 && reads > 1) throw new Error('second location must remain unreached')
      return reads === 1 ? first : 1009
    }
    select(f, 1006)
    assert.deepEqual(picked(f), [[72, 0, 1006]], 'changed second location permits the actual replacement')
    assert.equal(reads, first === 1000 ? 2 : 1)
    assert.deepEqual(f.removals, [])
  }
})
