// SPDX-License-Identifier: GPL-3.0-or-later
// Owned inventories and reviewed public footprint dimensions; no game payloads.
import type * as Arrangement from '../dist-types/server/trade/OriginalInventoryArrangement'
import type {
  OriginalInventoryGridEntry,
  OriginalInventoryHolder,
} from '../dist-types/server/trade/OriginalInventoryGrid'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let arrangement: typeof Arrangement,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default,
  grid: typeof import('../dist-types/server/trade/OriginalInventoryGrid')
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * as arrangement from './server/trade/OriginalInventoryArrangement';export * as grid from './server/trade/OriginalInventoryGrid';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-inventory-arrangement.ts',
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
  ;({ arrangement, Engine, grid } = compiled.exports)
})

const entry = (id: string, inventoryLocation = 0, columns = 1, rows = 1): OriginalInventoryGridEntry => ({
  id,
  inventoryLocation,
  footprint: () => ({ columns, rows }),
})
const arranged = (locations: readonly (readonly [string, number])[]): Arrangement.OriginalInventoryArrangementPlan => ({
  kind: 'arranged',
  locations: locations.map(([id, inventoryLocation]) => ({ id, inventoryLocation })),
})
function host(entries: readonly OriginalInventoryGridEntry[], holder: OriginalInventoryHolder = 'Pc') {
  const calls: unknown[] = [],
    stages: (readonly Arrangement.OriginalInventoryArrangedLocation[])[] = []
  const value: Arrangement.OriginalInventoryArrangementHost = {
    guard: action => action(),
    readHolderType(id) {
      calls.push(['holder', id])
      return holder
    },
    readEntries(id) {
      calls.push(['entries', id])
      return entries
    },
    readFootprint(id) {
      calls.push(['footprint', id])
      return entries.find(row => row.id === id)!.footprint()
    },
    stageLocations(id, locations) {
      calls.push(['stage', id])
      stages.push(locations)
    },
  }
  return { value, calls, stages }
}
function engine() {
  return new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-inventory-arrangement', resolve: () => undefined },
  })
}

test('native compare/swap changes equal-size order and keeps the real owner list untouched', () => {
  const items = [entry('small-a', 9), entry('small-b', 8), entry('tall', 7, 1, 2)],
    before = items.map(row => ({ id: row.id, location: row.inventoryLocation }))
  const plan = arrangement.planOriginalInventoryArrangement('Pc', items)
  // A stable size sort would put small-a before small-b. Native swaps tall
  // with small-a and does not restore the equal-size pair's original order.
  assert.deepEqual(
    plan,
    arranged([
      ['tall', 0],
      ['small-b', 1],
      ['small-a', 2],
    ]),
  )
  assert.deepEqual(
    items.map(row => ({ id: row.id, location: row.inventoryLocation })),
    before,
  )
  assert.ok(Object.isFrozen(plan))
  if (plan.kind !== 'arranged') throw new Error('missing arrangement')
  assert.ok(Object.isFrozen(plan.locations))
  assert.ok(plan.locations.every(Object.isFrozen))
})

test('height precedes width and equal-height width comparisons use source cell dimensions', () => {
  const items = [entry('narrow', 9), entry('wide', 7, 2, 1), entry('tall', 6, 1, 2)]
  assert.deepEqual(
    arrangement.planOriginalInventoryArrangement('Npc', items),
    arranged([
      ['tall', 0],
      ['wide', 1],
      ['narrow', 3],
    ]),
  )
})

test('worn/hotkey exclusion swaps with the last temporary item and rechecks it', () => {
  const forbidden = () => {
    throw new Error('special slots must not read ART')
  }
  const items = [
    entry('first'),
    { id: 'worn', inventoryLocation: 1006, footprint: forbidden },
    entry('middle'),
    { id: 'hotkey', inventoryLocation: 2000, footprint: forbidden },
    entry('last'),
  ]
  assert.deepEqual(
    arrangement.planOriginalInventoryArrangement('Pc', items),
    arranged([
      ['first', 0],
      ['last', 1],
      ['middle', 2],
    ]),
  )
  assert.deepEqual(
    items.map(row => row.id),
    ['first', 'worn', 'middle', 'hotkey', 'last'],
  )
  assert.equal(items[1]!.inventoryLocation, 1006)
  assert.equal(items[3]!.inventoryLocation, 2000)
})

test('empty and every native special-slot boundary bypass dimension and staging capabilities', () => {
  const special = [1000, 1008, 2000, 2009].map(location => ({
    id: `special-${location}`,
    inventoryLocation: location,
    footprint: () => {
      throw new Error('excluded ART')
    },
  }))
  for (const items of [[], special]) {
    const f = host(items)
    f.value.readFootprint = () => {
      throw new Error('no ART needed')
    }
    f.value.stageLocations = () => {
      throw new Error('no staging needed')
    }
    assert.deepEqual(arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner' }), arranged([]))
    assert.deepEqual(f.calls, [
      ['holder', 'owner'],
      ['entries', 'owner'],
    ])
  }
})

test('ordinary signed locations are replaced rather than occupying old cells or becoming special', () => {
  for (const location of [-2147483648, -1, 999, 1009, 1999, 2010, 2147483647]) {
    assert.deepEqual(
      arrangement.planOriginalInventoryArrangement('Pc', [entry('ordinary', location)]),
      arranged([['ordinary', 0]]),
    )
  }
})

test('horizontal and vertical scans choose distinct first free rectangles', () => {
  const items = [entry('a', 7, 1, 2), entry('b', 8, 1, 2), entry('small', 9)]
  assert.deepEqual(
    arrangement.planOriginalInventoryArrangement('Pc', items, 'horizontal'),
    arranged([
      ['a', 0],
      ['b', 1],
      ['small', 2],
    ]),
  )
  assert.deepEqual(
    arrangement.planOriginalInventoryArrangement('Pc', items, 'vertical'),
    arranged([
      ['a', 0],
      ['b', 20],
      ['small', 40],
    ]),
  )
})

test('reviewed Gold/wine/clothing footprint sizes pack without reordering the dense list', () => {
  const gold = grid.originalInventoryFootprint({ width: 49, height: 32 }),
    wine = grid.originalInventoryFootprint({ width: 23, height: 94 }),
    suit = grid.originalInventoryFootprint({ width: 63, height: 52 })
  const items = [
    entry('gold-size', 0, gold.columns, gold.rows),
    entry('wine-size', 17, wine.columns, wine.rows),
    entry('clothes-size', 2, suit.columns, suit.rows),
  ]
  const f = host(items, 'Container'),
    plan = arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'stock' })
  assert.deepEqual(
    plan,
    arranged([
      ['wine-size', 0],
      ['clothes-size', 1],
      ['gold-size', 3],
    ]),
  )
  assert.deepEqual(
    items.map(row => row.inventoryLocation),
    [0, 17, 2],
  )
  assert.deepEqual(
    items.map(row => row.id),
    ['gold-size', 'wine-size', 'clothes-size'],
  )
  assert.equal(f.stages.length, 1)
  if (plan.kind !== 'arranged') throw new Error('missing plan')
  assert.strictEqual(f.stages[0], plan.locations)
  assert.deepEqual(f.calls.at(-1), ['stage', 'stock'])
})

test('only complete packing stages, and a valid oversized or last nonfitting icon leaves all locations unchanged', () => {
  for (const items of [[entry('eleven-columns', 4, 11)], [entry('first', 3, 10, 11), entry('last', 6, 10, 2)]]) {
    const f = host(items),
      before = items.map(row => row.inventoryLocation)
    const plan = arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner' })
    assert.deepEqual(plan, { kind: 'no-room', itemId: items.at(-1)!.id })
    assert.equal(f.stages.length, 0)
    assert.deepEqual(
      items.map(row => row.inventoryLocation),
      before,
    )
  }
})

test('critter/container bounds and the original960-entry buffer are explicit', () => {
  for (const holder of ['Pc', 'Npc', 'Container'] as const) {
    const rows = holder === 'Container' ? 96 : 12
    assert.deepEqual(
      arrangement.planOriginalInventoryArrangement(holder, [entry('full', 9, 10, rows)]),
      arranged([['full', 0]]),
    )
    assert.deepEqual(arrangement.planOriginalInventoryArrangement(holder, [entry('too-tall', 9, 10, rows + 1)]), {
      kind: 'no-room',
      itemId: 'too-tall',
    })
  }
  const all = Array.from({ length: 960 }, (_, index) => entry(`cell-${index}`))
  const plan = arrangement.planOriginalInventoryArrangement('Container', all)
  assert.equal(plan.kind, 'arranged')
  if (plan.kind !== 'arranged') throw new Error('missing arrangement')
  assert.equal(plan.locations.length, 960)
  assert.deepEqual(plan.locations.at(-1), { id: 'cell-959', inventoryLocation: 959 })
  const oversized = new Proxy(Array(961), {
    get(target, key, receiver) {
      if (/^\d+$/.test(String(key))) throw new Error('oversized list must reject before reading entries')
      return Reflect.get(target, key, receiver)
    },
  })
  assert.throws(() => arrangement.planOriginalInventoryArrangement('Pc', oversized), /native arrangement buffer/)
  const f = host([])
  f.value.readEntries = () => oversized
  assert.throws(
    () => arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner' }),
    /bounded ordered inventory/,
  )
})

test('duplicate/sparse/malformed entries and missing metadata reject without guessed footprints', () => {
  for (const items of [
    [entry('same'), entry('same')],
    Array(1),
    [entry('', 0)],
    [entry('bad-location', NaN)],
    [entry('bad-location', 2147483648)],
    [entry('zero', 0, 0)],
    [entry('fraction', 0, 1, 0.5)],
    [{ id: 'missing-art', inventoryLocation: 0 } as OriginalInventoryGridEntry],
  ]) {
    assert.throws(() => arrangement.planOriginalInventoryArrangement('Pc', items))
  }
  assert.throws(
    () => arrangement.planOriginalInventoryArrangement('Wall' as OriginalInventoryHolder, []),
    /reviewed critter or container/,
  )
  assert.throws(
    () =>
      arrangement.planOriginalInventoryArrangement(
        'Pc',
        [],
        'diagonal' as Arrangement.OriginalInventoryArrangementDirection,
      ),
    /unreviewed arrangement direction/,
  )
  const f = host([])
  assert.throws(
    () => arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner', direction: null! }),
    /unreviewed arrangement direction/,
  )
})

test('caller arrays, entry fields and returned shape objects cannot alter the captured plan', () => {
  const shape = { columns: 1, rows: 1 },
    items = [
      { id: 'a', inventoryLocation: 7 },
      { id: 'b', inventoryLocation: 8 },
    ],
    f = host([])
  f.value.readEntries = () => items
  f.value.readFootprint = id => {
    if (id === 'a') {
      items.reverse()
      items[0]!.id = 'edited'
      items[0]!.inventoryLocation = 99
    }
    return shape
  }
  f.value.stageLocations = (_owner, locations) => {
    shape.columns = 10
    assert.deepEqual(locations, [
      { id: 'a', inventoryLocation: 0 },
      { id: 'b', inventoryLocation: 1 },
    ])
    assert.equal(Reflect.set(locations[0]!, 'inventoryLocation', 90), false)
  }
  assert.deepEqual(
    arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner' }),
    arranged([
      ['a', 0],
      ['b', 1],
    ]),
  )
})

test('actual ScriptEngine keeps list order, stages one batch and restores exact prior state on rollback/late failure', () => {
  const script = engine(),
    before = { list: ['small-a', 'small-b', 'tall'], locations: { 'small-a': 9, 'small-b': 8, tall: 7 } }
  let live = before,
    stages = 0
  function prepare(fault = false) {
    return script.prepareDraft(draft => {
      const candidate = structuredClone(live),
        f = host([entry('small-a', 9), entry('small-b', 8), entry('tall', 7, 1, 2)])
      draft.enlist({
        apply() {
          assert.strictEqual(live, before)
          live = candidate
        },
        rollback() {
          live = before
        },
      })
      f.value.guard = action => draft.guard(action)
      f.value.stageLocations = (_owner, locations) => {
        stages++
        for (const row of locations)
          candidate.locations[row.id as keyof typeof candidate.locations] = row.inventoryLocation
      }
      arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner' })
      if (fault)
        draft.enlist({
          apply() {
            throw new Error('late stock-opening failure')
          },
          rollback() {},
        })
    })
  }
  const prepared = prepare()
  assert.strictEqual(live, before)
  assert.equal(stages, 1)
  prepared.commit()
  assert.deepEqual(live.list, ['small-a', 'small-b', 'tall'])
  assert.deepEqual(live.locations, { 'small-a': 2, 'small-b': 1, tall: 0 })
  prepared.rollback()
  assert.strictEqual(live, before)
  assert.throws(() => prepare(true).commit(), /late stock-opening failure/)
  assert.strictEqual(live, before)
})

test('caught dimension/location staging faults poison earlier opening effects in the actual ScriptEngine', () => {
  const corruptions: ((value: Arrangement.OriginalInventoryArrangementHost) => void)[] = [
    value => {
      value.readFootprint = () => ({ columns: 0, rows: 1 })
    },
    value => {
      value.readFootprint = () => {
        throw new Error('ART identity changed')
      }
    },
    value => {
      value.stageLocations = () => {
        throw new Error('location staging failed')
      }
    },
    value => {
      value.stageLocations = (() => ({ applied: true })) as unknown as typeof value.stageLocations
    },
  ]
  for (const corrupt of corruptions) {
    const script = engine(),
      before = { effects: 0 }
    let live = before
    assert.throws(
      () =>
        script.prepareDraft(draft => {
          const candidate = { effects: 1 },
            f = host([entry('item')])
          f.value.guard = action => draft.guard(action)
          draft.enlist({
            apply() {
              live = candidate
            },
            rollback() {
              live = before
            },
          })
          corrupt(f.value)
          try {
            arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner' })
          } catch {
            /* Fault must remain poisoned. */
          }
        }),
      /footprint|ART identity changed|location staging failed|synchronously/,
    )
    assert.strictEqual(live, before)
  }
})

test('asynchronous capabilities reject and consume later rejection; retained draft hosts are revoked', async () => {
  for (const key of ['readHolderType', 'readEntries', 'readFootprint', 'stageLocations'] as const) {
    const script = engine()
    let committed = false
    assert.throws(
      () =>
        script.prepareDraft(draft => {
          const f = host([entry('item')])
          f.value.guard = action => draft.guard(action)
          draft.enlist({
            apply() {
              committed = true
            },
            rollback() {
              committed = false
            },
          })
          Object.assign(f.value, { [key]: () => Promise.reject(new Error('late async capability fault')) })
          try {
            arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner' })
          } catch {
            /* Guard is poisoned. */
          }
        }),
      /host capabilities must finish synchronously/,
    )
    assert.equal(committed, false)
  }
  const script = engine(),
    f = host([entry('item')])
  const prepared = script.prepareDraft(draft => {
    f.value.guard = action => draft.guard(action)
  })
  assert.throws(() => arrangement.stageOriginalInventoryArrangement(f.value, { ownerId: 'owner' }), /no longer active/)
  assert.deepEqual(f.calls, [])
  prepared.commit()
  await new Promise<void>(resolve => setImmediate(resolve))
})
