// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {AuthorityServer} from './server/authority/AuthorityServer';export {privateItems,readCarryingState} from './client/PrivateInventory';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
// Bounded projection ports exercise the real Server reducer and client parser.
// They grant no native execution, inventory mutation or gameplay acceptance.
function projection(type: string, prototypeId: number, extra: Record<string, unknown> = {}) {
  const server = new api.AuthorityServer({ dataPath: __dirname }),
    row = { id: 'owned:item', slot: 0, label: 'Owned ' + type, type, prototypeId, weight: 40, ...extra },
    entity = { base: { type, prototype: prototypeId } },
    view = { entity, destroyed: false, parent: '16086.json' },
    reviews: string[] = []
  Object.assign(server, {
    player: { id: '0', sourcePath: '16086.json' },
    nativeItemTransfers: {},
    nativeItemDrops: {},
    itemDecay: {},
    merchantInventoryHost: {
      reviewNativeItem() {
        reviews.push(type)
        return true
      },
    },
    ownership: {
      items: new Map([[row.id, { entity }]]),
      privateItems: (rows: unknown) => rows,
      itemView: () => view,
      isNativeItem: () => true,
      hasNativeDaggerSource: () => false,
      inventoryOwnerRecord: () => ({ entity: { base: { type: 'Pc' } } }),
      canDrop: () => false,
    },
  })
  return {
    server,
    row,
    reviews,
    read: () =>
      server.privateItemResult({
        kind: 'inventory',
        ownerId: '16086.json',
        items: [row],
        carrying: { supported: true, weight: 40, capacity: 4000, encumbrance: 'none' },
      }),
  }
}
test('internal starting-clothing lifecycle never advertises ordinary public transfer or Drop', () => {
  for (const prototypeId of [8069, 8130]) {
    const f = projection('Armor', prototypeId, { weightProfile: 'original-starting-armor-v1' }),
      result = f.read(),
      items = api.privateItems(result.items)
    assert.equal(items[0].canDrop, undefined)
    assert.equal(items[0].transfer, undefined)
    assert.equal(items[0].equipSlots, undefined)
    assert.equal(items[0].weightProfile, 'original-starting-armor-v1')
    assert.equal(api.readCarryingState(result.carrying, items).weight, 40)
    assert.deepEqual(f.reviews, [], 'public ordinary admission must stop before the broader internal lifecycle review')
    assert.equal(f.server.admittedOrdinaryItem(f.row.id), null)
  }
})
test('source ordinary Food, Generic and Written retain their existing private transfer and Drop contracts', () => {
  for (const type of ['Food', 'Generic', 'Written']) {
    const f = projection(type, 10125),
      result = f.read(),
      items = api.privateItems(result.items)
    assert.deepEqual(items[0].transfer, { profile: 'original-item-transfer-v1' })
    assert.equal(items[0].canDrop, true)
    assert.equal(api.readCarryingState(result.carrying, items).weight, 40)
    assert.ok(f.reviews.length > 0)
  }
})
test('Source combat lifetime admits an older revision only in the same world, and refuses future revisions', () => {
  const server = new api.AuthorityServer({ dataPath: __dirname })
  Object.assign(server, { scriptEpoch: 3, revision: 8, mutationRevision: 8 })
  for (const scriptEpoch of [undefined, 0, 2, 4])
    assert.equal(
      server.nativeCombatLifetimeFailure({ id: 1, scriptEpoch, expectedRevision: 1 }).code,
      'STALE_SCRIPT_EPOCH',
    )
  assert.equal(server.nativeCombatLifetimeFailure({ id: 1, scriptEpoch: 3, expectedRevision: 1 }), null)
  for (const expectedRevision of [-1, 9, NaN])
    assert.equal(server.nativeCombatLifetimeFailure({ id: 1, scriptEpoch: 3, expectedRevision }).code, 'STALE_REVISION')
})
