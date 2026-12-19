// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  OriginalInventoryGridEntry,
  OriginalInventoryInsertHost,
  OriginalInventoryOccupancy,
} from '../dist-types/server/trade/OriginalInventoryGrid'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let rules: typeof import('../dist-types/server/trade/OriginalInventoryGrid')
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: "export * from './server/trade/OriginalInventoryGrid.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-inventory-grid-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  rules = compiled.exports
})
const entry = (id: string, location: number, columns = 1, rows = 1): OriginalInventoryGridEntry => ({
  id,
  inventoryLocation: location,
  footprint: () => ({ columns, rows }),
})
// Owned synthetic facts; every production value must come from reviewed source.
function host(changes: Partial<OriginalInventoryInsertHost> = {}) {
  const calls: string[] = []
  const value: OriginalInventoryInsertHost = {
    itemId: 'incoming',
    itemType: 'Food',
    holderType: 'Pc',
    keyRingPresent: () => {
      calls.push('key-ring')
      return false
    },
    readCurrentWeight: () => {
      calls.push('current-weight')
      return 10
    },
    readIncomingWeight: () => {
      calls.push('incoming-weight')
      return 20
    },
    readCarryCapacity: () => {
      calls.push('capacity')
      return 30
    },
    readMagicTechComplexity: () => {
      calls.push('complexity')
      return 0
    },
    readBackgroundId: () => {
      calls.push('background')
      return 0
    },
    findMatchingStack: () => {
      calls.push('stack')
      return null
    },
    readEntries: () => {
      calls.push('entries')
      return []
    },
    readIncomingFootprint: () => {
      calls.push('incoming-icon')
      return { columns: 1, rows: 3 }
    },
    ...changes,
  }
  return { value, calls }
}
const bad = (action: () => unknown) =>
  assert.throws(
    action,
    (error: unknown) =>
      error instanceof rules.OriginalInventoryGridError && error.code === 'INVALID_INVENTORY_GRID_FACTS',
  )
const overflow = (action: () => unknown) =>
  assert.throws(
    action,
    (error: unknown) =>
      error instanceof rules.OriginalInventoryGridError && error.code === 'UNSUPPORTED_INVENTORY_GRID_ARITHMETIC',
  )
const unexpected = (): never => {
  throw new Error('This source branch must not query that capability')
}

test('shared layout reads the live providers and rebuilds at the first changed rectangle', () => {
  const review = new rules.OriginalInventoryLayoutReview(),
    snapshot = {}
  const unit = rules.originalInventoryFootprint({ width: 32, height: 32 })
  const wide = rules.originalInventoryFootprint({ width: 64, height: 32 })
  let firstShape = unit,
    secondLocation = 1,
    reads = 0
  const validate = () =>
    rules.withOriginalInventoryLayoutReview(snapshot, review, () => {
      rules.validateOriginalInventoryLayout(snapshot, 'owner', 'Pc', [
        {
          id: 'first',
          inventoryLocation: 0,
          footprint: () => {
            reads++
            return firstShape
          },
        },
        {
          id: 'second',
          inventoryLocation: secondLocation,
          footprint: () => {
            reads++
            return unit
          },
        },
      ])
    })
  validate()
  validate()
  assert.equal(review.reused, 1)
  assert.equal(reads, 4)
  secondLocation = 0
  assert.throws(validate, /overlap/)
  secondLocation = 1
  firstShape = wide
  assert.throws(validate, /overlap/)
  secondLocation = 2
  validate()
  assert.equal(review.reused, 1)
  validate()
  assert.equal(review.reused, 2)
})

test('layout proofs expire with the detached snapshot and skip worn item footprints', () => {
  const review = new rules.OriginalInventoryLayoutReview(),
    snapshot = {},
    other = {}
  const unit = rules.originalInventoryFootprint({ width: 32, height: 32 })
  const rows = [
    { id: 'worn', inventoryLocation: 1004, footprint: unexpected },
    { id: 'ordinary', inventoryLocation: 9, footprint: () => unit },
  ]
  rules.withOriginalInventoryLayoutReview(snapshot, review, () =>
    rules.validateOriginalInventoryLayout(snapshot, 'owner', 'Pc', rows),
  )
  rules.validateOriginalInventoryLayout(snapshot, 'owner', 'Pc', rows)
  rules.validateOriginalInventoryLayout(other, 'owner', 'Pc', rows)
  assert.equal(review.reused, 0)
  rules.withOriginalInventoryLayoutReview(other, review, () =>
    rules.validateOriginalInventoryLayout(other, 'owner', 'Pc', rows),
  )
  assert.equal(review.reused, 1)
  rules.withOriginalInventoryLayoutReview(other, review, () =>
    rules.validateOriginalInventoryLayout(other, 'owner', 'Pc', rows.slice(0, 1)),
  )
  assert.equal(review.reused, 1)
  const replacement = [rows[0]!, { id: 'replacement', inventoryLocation: 9, footprint: () => unit }]
  review.validate('owner', 'Pc', replacement)
  assert.equal(review.reused, 1, 'a shortened proof releases the removed rectangle')
  review.validate('owner', 'Pc', replacement)
  assert.equal(review.reused, 2)
})

test('a footprint provider cannot replace a captured rectangle through an inherited array setter', () => {
  const review = new rules.OriginalInventoryLayoutReview(),
    snapshot = {}
  const shape = rules.originalInventoryFootprint({ width: 32, height: 32 })
  let inheritedWrites = 0
  try {
    rules.withOriginalInventoryLayoutReview(snapshot, review, () =>
      rules.validateOriginalInventoryLayout(snapshot, 'owner', 'Pc', [
        {
          id: 'first',
          inventoryLocation: 2,
          footprint: () => {
            Object.defineProperty(Array.prototype, '0', {
              configurable: true,
              set() {
                inheritedWrites++
              },
            })
            return shape
          },
        },
      ]),
    )
  } finally {
    Reflect.deleteProperty(Array.prototype, '0')
  }
  assert.equal(inheritedWrites, 0)
  review.validate('owner', 'Pc', [{ id: 'first', inventoryLocation: 2, footprint: () => shape }])
  assert.equal(review.reused, 1)
})

test('inventory footprint rounds actual positive frame dimensions upward in 32-pixel cells', () => {
  for (const [pixels, cells] of [
    [1, 1],
    [31, 1],
    [32, 1],
    [33, 2],
    [64, 2],
    [65, 3],
    [94, 3],
  ]) {
    assert.deepEqual(rules.originalInventoryFootprint({ width: pixels, height: pixels }), {
      columns: cells,
      rows: cells,
    })
  }
  assert.deepEqual(rules.originalInventoryFootprint({ width: 49, height: 32 }), { columns: 2, rows: 1 })
  assert.deepEqual(rules.originalInventoryFootprint({ width: 23, height: 94 }), { columns: 1, rows: 3 })
})
test('missing, zero and malformed inventory artwork never becomes an assumed single cell', () => {
  for (const width of [0, -1, 1.5, NaN, Infinity, 0x80000000])
    bad(() => rules.originalInventoryFootprint({ width, height: 32 }))
  bad(() => rules.originalInventoryFootprint(null!))
})
test('only native worn and hotkey intervals bypass footprint reads', () => {
  for (const inventoryLocation of [1000, 1008, 2000, 2009]) {
    const grid = rules.buildOriginalInventoryOccupancy('Pc', [
      { id: String(inventoryLocation), inventoryLocation, footprint: unexpected },
    ])
    assert.equal(
      grid.cells.every(value => value === 0),
      true,
    )
  }
  for (const location of [999, 1009, 1999, 2010])
    bad(() => rules.buildOriginalInventoryOccupancy('Pc', [entry('outside', location)]))
  assert.equal(rules.originalInventorySpecialLocation(999), null)
  assert.equal(rules.originalInventorySpecialLocation(1000), 'equipment')
  assert.equal(rules.originalInventorySpecialLocation(2009), 'hotkey')
})
test('ordered list index markers remain separate from original grid positions', () => {
  const items = [entry('worn', 1006), entry('tall', 17, 1, 3), entry('wide', 0, 2, 1)]
  const grid = rules.buildOriginalInventoryOccupancy('Pc', items)
  assert.deepEqual([grid.cells[17], grid.cells[27], grid.cells[37]], [2, 2, 2])
  assert.deepEqual([grid.cells[0], grid.cells[1]], [3, 3])
  assert.equal(grid.cells[16], 0)
  assert.deepEqual(
    items.map(row => row.inventoryLocation),
    [1006, 17, 0],
  )
  assert.equal(Object.isFrozen(grid), true)
  assert.equal(Object.isFrozen(grid.cells), true)
})
test('default location scans row first, rather than column first or inventory count', () => {
  const grid = rules.buildOriginalInventoryOccupancy('Pc', [entry('first', 0)])
  assert.equal(rules.findOriginalInventoryLocation(grid, { columns: 1, rows: 1 }), 1)
  assert.equal(rules.findOriginalInventoryLocation(grid, { columns: 1, rows: 3 }), 1)
})
test('the whole footprint must fit and horizontal placement cannot wrap at a row edge', () => {
  const tall = rules.buildOriginalInventoryOccupancy('Pc', [entry('middle', 10)])
  assert.equal(rules.findOriginalInventoryLocation(tall, { columns: 1, rows: 3 }), 1)
  const edge = rules.buildOriginalInventoryOccupancy('Pc', [entry('occupied-row', 0, 9, 1)])
  assert.equal(rules.findOriginalInventoryLocation(edge, { columns: 2, rows: 1 }), 10)
})
test('critter and container grids have exactly 12 and 96 rows and search their last usable cells', () => {
  for (const holder of ['Pc', 'Npc', 'Container'] as const) {
    const rows = holder === 'Container' ? 96 : 12
    const grid = rules.buildOriginalInventoryOccupancy(holder, [
      entry('almost-full', 0, 10, rows - 1),
      entry('last-row', (rows - 1) * 10, 9),
    ])
    assert.equal(grid.cells.length, rows * 10)
    assert.equal(rules.findOriginalInventoryLocation(grid, { columns: 1, rows: 1 }), rows * 10 - 1)
    assert.equal(rules.findOriginalInventoryLocation(grid, { columns: 2, rows: 1 }), -1)
  }
})
test('valid oversized incoming icons and full grids report no room', () => {
  const grid = rules.buildOriginalInventoryOccupancy('Pc', [])
  assert.equal(rules.findOriginalInventoryLocation(grid, { columns: 11, rows: 1 }), -1)
  assert.equal(rules.findOriginalInventoryLocation(grid, { columns: 1, rows: 13 }), -1)
  const full = rules.buildOriginalInventoryOccupancy('Container', [entry('full', 0, 10, 96)])
  assert.equal(rules.findOriginalInventoryLocation(full, { columns: 1, rows: 1 }), -1)
})
test('bounded existing-layout validation rejects overlap, duplicate identities and unsafe positions', () => {
  bad(() => rules.buildOriginalInventoryOccupancy('Pc', [entry('a', 0, 2), entry('b', 1)]))
  bad(() => rules.buildOriginalInventoryOccupancy('Pc', [entry('same', 0), entry('same', 2)]))
  for (const location of [-1, 120, 0x80000000])
    bad(() => rules.buildOriginalInventoryOccupancy('Pc', [entry('unsafe', location)]))
  bad(() => rules.buildOriginalInventoryOccupancy('Container', [entry('bottom', 959, 2)]))
  bad(() => rules.buildOriginalInventoryOccupancy('Pc', [entry('zero', 0, 0)]))
})
test('carry rejection precedes complexity, stack and all artwork access, including incoming Gold', () => {
  const fixture = host({
    itemType: 'Gold',
    readCarryCapacity: () => {
      fixture.calls.push('capacity')
      return 29
    },
    readMagicTechComplexity: unexpected,
    findMatchingStack: unexpected,
    readEntries: unexpected,
    readIncomingFootprint: unexpected,
  })
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 1 })
  assert.deepEqual(fixture.calls, ['current-weight', 'incoming-weight', 'capacity'])
})
test('carry equality succeeds and ordinary items do not query a background or stack', () => {
  const fixture = host({ readBackgroundId: unexpected, findMatchingStack: unexpected })
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 0, inventoryLocation: 0 })
  assert.deepEqual(fixture.calls, [
    'current-weight',
    'incoming-weight',
    'capacity',
    'complexity',
    'entries',
    'incoming-icon',
  ])
})
test('negative complexity checks Technophobia before stack or available space', () => {
  const fixture = host({
    itemType: 'Ammo',
    readMagicTechComplexity: () => {
      fixture.calls.push('complexity')
      return -1
    },
    readBackgroundId: () => {
      fixture.calls.push('background')
      return 0x48
    },
    findMatchingStack: unexpected,
    readEntries: unexpected,
  })
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 15 })
  assert.deepEqual(fixture.calls, ['current-weight', 'incoming-weight', 'capacity', 'complexity', 'background'])
})
test('a critter key ring skips weight and grid but does not skip the Technophobia check', () => {
  const fixture = host({
    itemType: 'Key',
    keyRingPresent: () => true,
    readCurrentWeight: unexpected,
    readIncomingWeight: unexpected,
    readCarryCapacity: unexpected,
    readEntries: unexpected,
    readIncomingFootprint: unexpected,
  })
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 0, inventoryLocation: 0 })
  assert.deepEqual(fixture.calls, ['complexity'])
  fixture.value.readMagicTechComplexity = () => -2
  fixture.value.readBackgroundId = () => 0x48
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 15 })
})
test('containers bypass critter weight, key-ring and background queries', () => {
  const fixture = host({
    holderType: 'Container',
    itemType: 'Key',
    keyRingPresent: unexpected,
    readCurrentWeight: unexpected,
    readIncomingWeight: unexpected,
    readCarryCapacity: unexpected,
    readMagicTechComplexity: unexpected,
    readBackgroundId: unexpected,
  })
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 0, inventoryLocation: 0 })
  assert.deepEqual(fixture.calls, ['entries', 'incoming-icon'])
})
test('only distinct Gold and Ammo stacks shortcut space after critter checks', () => {
  for (const itemType of ['Gold', 'Ammo'] as const) {
    const fixture = host({
      itemType,
      findMatchingStack: () => 'existing',
      readEntries: unexpected,
      readIncomingFootprint: unexpected,
    })
    assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 0, inventoryLocation: 0 })
    assert.deepEqual(fixture.calls, ['current-weight', 'incoming-weight', 'capacity', 'complexity'])
    fixture.value.findMatchingStack = () => 'incoming'
    bad(() => rules.checkOriginalInventoryInsertion(fixture.value))
  }
})
test('new pile placement uses its reviewed rectangle and current held icon shapes', () => {
  const fixture = host({
    itemType: 'Gold',
    readEntries: () => [entry('held', 1)],
    readIncomingFootprint: () => ({ columns: 2, rows: 1 }),
  })
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 0, inventoryLocation: 2 })
  fixture.value.readEntries = () => [entry('full', 0, 10, 12)]
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 2 })
})
test('insertion resolves held footprints before incoming artwork from current capabilities', () => {
  const fixture = host({
    readEntries: () => {
      fixture.calls.push('entries')
      return [
        {
          id: 'held',
          inventoryLocation: 0,
          footprint: () => {
            fixture.calls.push('held-icon')
            return { columns: 2, rows: 1 }
          },
        },
      ]
    },
  })
  assert.deepEqual(rules.checkOriginalInventoryInsertion(fixture.value), { code: 0, inventoryLocation: 2 })
  assert.deepEqual(fixture.calls, [
    'current-weight',
    'incoming-weight',
    'capacity',
    'complexity',
    'entries',
    'held-icon',
    'incoming-icon',
  ])
})
test('explicit room excludes equipment and hotkeys before the native stack shortcut', () => {
  for (const inventoryLocation of [1000, 1008, 2000, 2009])
    assert.equal(
      rules.originalInventoryHasRoom({
        itemId: 'a',
        itemType: 'Gold',
        inventoryLocation,
        matchingStackId: 'b',
        readGrid: unexpected,
        readFootprint: unexpected,
      }),
      false,
    )
  assert.equal(
    rules.originalInventoryHasRoom({
      itemId: 'a',
      itemType: 'Gold',
      inventoryLocation: 999,
      matchingStackId: 'b',
      readGrid: unexpected,
      readFootprint: unexpected,
    }),
    true,
  )
  bad(() =>
    rules.originalInventoryHasRoom({
      itemId: 'a',
      itemType: 'Food',
      inventoryLocation: 0,
      matchingStackId: 'b',
      readGrid: unexpected,
      readFootprint: unexpected,
    }),
  )
})
test('explicit ordinary room checks all cells and returns false at source bounds', () => {
  const grid = rules.buildOriginalInventoryOccupancy('Pc', [entry('blocked', 10)])
  const facts = {
    itemId: 'a',
    itemType: 'Food' as const,
    matchingStackId: null,
    readGrid: () => grid,
    readFootprint: () => ({ columns: 1, rows: 3 }),
  }
  assert.equal(rules.originalInventoryHasRoom({ ...facts, inventoryLocation: 0 }), false)
  assert.equal(rules.originalInventoryHasRoom({ ...facts, inventoryLocation: 1 }), true)
  assert.equal(rules.originalInventoryHasRoom({ ...facts, inventoryLocation: 100 }), false)
  bad(() => rules.originalInventoryHasRoom({ ...facts, inventoryLocation: -1 }))
})
test('native item weight ignores Gold fields and scales Ammo product before signed division', () => {
  assert.equal(
    rules.originalInventoryItemWeight({
      type: 'Gold',
      baseWeight: NaN,
      effectiveMagicWeightAdjustment: NaN,
      ammoQuantity: null,
    }),
    0,
  )
  assert.equal(
    rules.originalInventoryItemWeight({
      type: 'Food',
      baseWeight: 20,
      effectiveMagicWeightAdjustment: -2,
      ammoQuantity: null,
    }),
    18,
  )
  assert.equal(
    rules.originalInventoryItemWeight({
      type: 'Ammo',
      baseWeight: 5,
      effectiveMagicWeightAdjustment: 0,
      ammoQuantity: 3,
    }),
    3,
  )
  assert.equal(
    rules.originalInventoryItemWeight({
      type: 'Ammo',
      baseWeight: -5,
      effectiveMagicWeightAdjustment: 0,
      ammoQuantity: 3,
    }),
    -3,
  )
  assert.equal(
    rules.originalInventoryItemWeight({
      type: 'Ammo',
      baseWeight: -1,
      effectiveMagicWeightAdjustment: 0,
      ammoQuantity: 3,
    }),
    0,
  )
})
test('native weight and capacity overflow fail explicitly before a placement can be accepted', () => {
  overflow(() =>
    rules.originalInventoryItemWeight({
      type: 'Food',
      baseWeight: 0x7fffffff,
      effectiveMagicWeightAdjustment: 1,
      ammoQuantity: null,
    }),
  )
  overflow(() =>
    rules.originalInventoryItemWeight({
      type: 'Ammo',
      baseWeight: 0x7fffffff,
      effectiveMagicWeightAdjustment: 0,
      ammoQuantity: 2,
    }),
  )
  bad(() =>
    rules.originalInventoryItemWeight({
      type: 'Food',
      baseWeight: 1,
      effectiveMagicWeightAdjustment: 0,
      ammoQuantity: 4,
    }),
  )
  const fixture = host({
    readCurrentWeight: () => 0x7fffffff,
    readIncomingWeight: () => 1,
    readCarryCapacity: () => 0x7fffffff,
  })
  overflow(() => rules.checkOriginalInventoryInsertion(fixture.value))
})
test('asynchronous or malformed source capabilities cannot invent a valid grid or stack', () => {
  const fixture = host({
    itemType: 'Gold',
    findMatchingStack: (() => Promise.resolve(null)) as unknown as OriginalInventoryInsertHost['findMatchingStack'],
  })
  bad(() => rules.checkOriginalInventoryInsertion(fixture.value))
  bad(() =>
    rules.findOriginalInventoryLocation({ columns: 10, rows: 12, cells: [0] } as OriginalInventoryOccupancy, {
      columns: 1,
      rows: 1,
    }),
  )
  bad(() =>
    rules.buildOriginalInventoryOccupancy('Pc', [
      {
        id: 'x',
        inventoryLocation: 0,
        footprint: (() =>
          Promise.resolve({ columns: 1, rows: 1 })) as unknown as OriginalInventoryGridEntry['footprint'],
      },
    ]),
  )
})
