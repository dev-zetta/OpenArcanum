// SPDX-License-Identifier: GPL-3.0-or-later
// Owned data/port tests. These kernels do not confer Source object authority.
import type { OriginalSchematicCraftHost } from '../src/shared/character/OriginalSchematicCrafting'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    built = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/original-formats/src/mes/OriginalSchematic.cts'",
          "export * from './@openarcanum/agate/src/shared/character/OriginalSchematicCrafting'",
        ].join('\n'),
        resolveDir: root,
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as any
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const mes = (id = 2000, a = '10061', b = '10062', products = '10059', quantity = 5) =>
  Buffer.from([10, 11, 532, a, b, products, quantity].map((v, i) => `{${id + i}}{${v}}`).join('\r\n'), 'latin1')
const recipe = () => api.parseOriginalSchematics(mes())[0]
test('seven-row native records retain separate name/description, basic IDs and padded alternatives', () => {
  const r = recipe()
  assert.deepEqual(r, {
    id: 2000,
    kind: 'learned',
    nameLine: 10,
    descriptionLine: 11,
    artNumber: 532,
    component1: [10061, 10061, 10061],
    component2: [10062, 10062, 10062],
    products: [10059, 10059, 10059],
    quantity: 5,
    discipline: 0,
    degree: 1,
  })
  assert.equal(Object.isFrozen(r), true)
  assert.equal(Object.isFrozen(r.component1), true)
  const variants = api.parseOriginalSchematics(mes(2450, '15108 15108 15108', '8091 8099 8107', '8148 8149 8150', 1))[0]
  assert.deepEqual(variants.component2, [8091, 8099, 8107])
  assert.deepEqual(variants.products, [8148, 8149, 8150])
  assert.equal(variants.degree, 6)
  assert.equal(variants.discipline, 2)
  assert.deepEqual(api.parseOriginalSchematics(mes(4000, '1 2', '3', '4 5', 1))[0].products, [4, 5, 5])
})
test('schematic parser rejects incomplete, overlong, overflow and ambiguous token streams', () => {
  for (const raw of [
    mes().subarray(0, mes().length - 1),
    Buffer.concat([mes(), Buffer.from('{2007}{unexpected}')]),
    mes(2000, '1 2 3 4'),
    mes(2000, '1\t2'),
    mes(2000, '1 0'),
    mes(2070),
    mes(2000, '2147483648'),
    mes(2000, '1', '2', '3', -1),
  ])
    assert.throws(() => api.parseOriginalSchematics(raw))
  assert.deepEqual(api.parseOriginalSchematics(Buffer.from('no native fields')), [])
})
test('all56 learned IDs retain native category/degree identity; found knowledge never comes from display labels', () => {
  for (let tech = 0; tech < 8; tech++)
    for (let degree = 1; degree <= 7; degree++) {
      const id = api.originalLearnedSchematicId(tech, degree),
        r = api.parseOriginalSchematics(mes(id))[0],
        degrees = Array(8).fill(0)
      assert.equal(r.discipline, tech)
      assert.equal(r.degree, degree)
      assert.equal(api.originalSchematicKnown(r, degrees, []), false)
      degrees[tech] = degree
      assert.equal(api.originalSchematicKnown(r, degrees, []), true)
    }
  const found = api.parseOriginalSchematics(mes(4000))[0]
  assert.equal(api.originalSchematicKnown(found, Array(8).fill(7), []), false)
  assert.equal(api.originalSchematicKnown(found, Array(8).fill(0), [4000]), true)
  assert.throws(() => api.originalLearnedSchematicId(8, 1))
  assert.throws(() => api.originalLearnedSchematicId(0, 0))
})
const item = (id: string, inventoryLocation: number, extra = {}) => ({
  id,
  inventoryLocation,
  prototypeMatches: true,
  destroyedArt: false,
  descriptionMatches: true,
  ...extra,
})
test('native component search uses inventory order, skips only nine worn slots and prefers ordinary to hotkey fallback', () => {
  const select = api.selectOriginalSchematicItem
  assert.equal(select([item('hotkey-first', 2000), item('last-hotkey', 2009)]), 'last-hotkey')
  assert.equal(select([item('hotkey', 2005), item('ordinary', 9), item('other', 0)]), 'ordinary')
  assert.equal(
    select([
      item('wrong-prototype', 0, { prototypeMatches: false }),
      item('renamed', 1, { descriptionMatches: false }),
      item('art-destroyed', 2, { destroyedArt: true }),
      ...Array.from({ length: 9 }, (_, i) => item('worn' + i, 1000 + i)),
    ]),
    null,
  )
  assert.equal(select([item('not-worn', 1009)]), 'not-worn')
  assert.equal(select([item('outside-hotkeys', 2010)]), 'outside-hotkeys')
})
test('variant selection is ordered and nonzero first-component variant wins the product', () => {
  const seen: number[] = [],
    chosen = api.selectOriginalSchematicComponent([11, 22, 33], (id: number) => {
      seen.push(id)
      return id === 22 ? 'held' : null
    })
  assert.deepEqual(seen, [11, 22])
  assert.deepEqual(chosen, { itemId: 'held', variant: 1, basicPrototypeId: 22 })
  const r = { ...recipe(), products: [101, 202, 303] }
  for (let first = 0; first < 3; first++)
    for (let second = 0; second < 3; second++)
      assert.equal(
        api.originalSchematicProduct(r, { variant: first }, { variant: second }),
        r.products[first === 0 ? second : first],
      )
})
test('readiness uses selected component expertise, falls back to first prototype, and gives missing expertise priority', () => {
  const r = { ...recipe(), component1: [11, 22, 33], component2: [44, 55, 66] },
    queried: number[] = []
  const state = api.originalSchematicReadiness(r, {
    find: (id: number) => (id === 22 ? 'held' : null),
    requirement: (id: number) => {
      queried.push(id)
      return { discipline: id === 22 ? 1 : 2, complexity: -20, expertise: id === 22 ? 20 : 19 }
    },
  })
  assert.deepEqual(queried, [22, 44])
  assert.equal(state.canCraft, false)
  assert.equal(state.reason, 'expertise')
  assert.equal(state.components[0].variant, 1)
  assert.equal(state.components[1].hasItem, false)
  const noItems = api.originalSchematicReadiness(recipe(), {
    find: () => null,
    requirement: () => ({ discipline: 0, complexity: 0, expertise: 0 }),
  })
  assert.equal(noItems.reason, 'items')
})
function ports() {
  const events: any[] = [],
    held = new Map([
      [10061, 'first'],
      [10062, 'second'],
    ])
  let next = 0
  const host: OriginalSchematicCraftHost = {
    find: (id: number) => {
      events.push(['find', id])
      return held.get(id) ?? null
    },
    location: () => {
      events.push('location')
      return [3, 4]
    },
    type: () => 'other',
    ammoType: () => {
      throw Error('not Ammo')
    },
    consumeAmmo: () => {
      throw Error('not Ammo')
    },
    destroy: (id: string) => {
      events.push(['destroy', id])
      held.clear()
    },
    create: (id, location) => {
      events.push(['create', id, ...location])
      return 'result' + ++next
    },
    transfer: (id: string) => {
      events.push(['transfer', id])
    },
    feedback: () => {
      events.push('feedback')
    },
  }
  return { events, held, host }
}
test('both native selections precede any destruction; every product is separately created then transferred', () => {
  const f = ports()
  assert.equal(api.runOriginalSchematicCraft(recipe(), f.host), true)
  assert.deepEqual(f.events.slice(0, 5), [
    ['find', 10061],
    ['find', 10062],
    'location',
    ['destroy', 'first'],
    ['destroy', 'second'],
  ])
  assert.equal(f.events.filter(e => Array.isArray(e) && e[0] === 'create').length, 5)
  for (let i = 0; i < 5; i++)
    assert.deepEqual(f.events.slice(5 + i * 2, 7 + i * 2), [
      ['create', 10059, 3, 4],
      ['transfer', 'result' + (i + 1)],
    ])
  assert.equal(f.events.at(-1), 'feedback')
})
test('missing components have no effects and failure partway through output is reported before feedback', () => {
  const missing = ports()
  missing.held.clear()
  assert.equal(api.runOriginalSchematicCraft(recipe(), missing.host), false)
  assert.equal(
    missing.events.some(e => e === 'location'),
    false,
  )
  const f = ports()
  let creates = 0
  f.host.create = () => (++creates === 2 ? (null as any) : 'result')
  assert.equal(api.runOriginalSchematicCraft(recipe(), f.host), false)
  assert.equal(f.events.includes('feedback'), false)
})
test('Ammo consumes one round from each explicit selected handle using AMMO_TYPE rather than quantity', () => {
  const f = ports()
  f.host.type = () => 'Ammo'
  f.host.ammoType = () => 2
  f.host.consumeAmmo = (id?: any, type?: any) => {
    f.events.push(['ammo', id, type])
  }
  assert.equal(api.runOriginalSchematicCraft({ ...recipe(), quantity: 0 }, f.host), true)
  assert.deepEqual(f.events.slice(3), [['ammo', 'first', 2], ['ammo', 'second', 2], 'feedback'])
})
test('kernel rejects async/ambiguous effects and bounds an output batch before touching inventory', () => {
  const f = ports()
  assert.throws(() => api.runOriginalSchematicCraft({ ...recipe(), quantity: 257 }, f.host))
  assert.deepEqual(f.events, [])
  f.host.destroy = () => Promise.resolve() as any
  assert.throws(() => api.runOriginalSchematicCraft(recipe(), f.host), /synchronously/)
})
