// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const iconFixtures =
  require('./fixtures/original-selected-icons.cts') as import('./fixtures/original-selected-icons.cts').OriginalSelectedIconFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: `export * from './server/authority/AuthoritySelectedDetails'; export * from './server/authority/OriginalSelectedDetails';
      export * from './server/authority/OriginalSelectedDetailContent'; export * from './server/authority/OriginalSelectedIconContent';
      export {default as Manager} from './shared/entity/Manager';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-authority-selected-details.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
async function fixture(t: import('node:test').TestContext, indexes?: readonly number[]) {
  const files = new Map<string, any>(),
    manager = new api.Manager({
      options: { headless: true },
      events: { emit() {} },
      assetLoader: {
        async loadJsonFile(name: string) {
          return structuredClone(files.get(name))
        },
      },
    }),
    map = { world: { events: { emit() {} } } },
    rawIcons = iconFixtures.createSelectedIconFixture(indexes),
    icons = await api.loadOriginalSelectedIconContent(rawIcons.document, rawIcons.reader),
    bytes = Buffer.from('{27}{Owned magic lock}\n{9}{Owned locked}\n{26}{Owned jammed}\n{10}{Owned unlocked}\n'),
    content = await api.loadOriginalSelectedDetailContent(
      {
        format: 'openarcanum-original-selected-details',
        version: 1,
        profile: 'native-selected-detail-text-v1',
        intgame: {
          path: 'owned/intgame.mes',
          sourceEntry: 'owned/mes/intgame.mes',
          sha256: createHash('sha256').update(bytes).digest('hex'),
        },
      },
      {
        async readBytes() {
          return bytes
        },
      },
    )
  t.after(() => {
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    manager.prototypes.clear()
    files.clear()
    rawIcons.files.clear()
    rawIcons.rawArts.clear()
  })
  let serial = 0
  async function create(
    type: string,
    prototype = 900000 + ++serial,
    health: Record<string, unknown> = { points: 10, adjustment: 2, damage: 3 },
  ) {
    const document = {
        Base: { type, prototype, location: [1, 2], offset: [0, 0], flags: [], health },
        [type]: { flags: type === 'Portal' || type === 'Container' ? ['NeverLocked'] : [] },
        Visual: {
          classes: { current: { type, rawId: type === 'Portal' ? 0x30000000 : 0x20000000, frame: 0, stage: 'North' } },
        },
      },
      file = `owned/${type}/${prototype}.json`
    files.set(file, document)
    await manager.loadPrototype(String(prototype), file)
    const entity = await manager.newEntity(`detail:${manager.entities.size}`, { Base: { prototype } })
    entity.map = map
    entity.sourcePath = file
    return entity
  }
  const observer = await create('Pc')
  function options(entity: any, change: Record<string, unknown> = {}) {
    const entityLease = manager.captureEntityAllocation(entity),
      observerLease = manager.captureEntityAllocation(observer)
    return {
      entity,
      observer,
      text: 'Owned object',
      icons,
      content,
      assertCurrent(value: any) {
        const current = value === entity ? entityLease.isCurrent() : value === observer && observerLease.isCurrent()
        if (!current) throw Error('owned allocation expired')
      },
      ...change,
    }
  }
  return { manager, create, observer, options, icons, content }
}

test('real Portal, Container and Scenery project admitted icon crops, source status and current signed health', async t => {
  const f = await fixture(t)
  for (const [type, objectType, index] of [
    ['Portal', 'portal', 786],
    ['Container', 'container', 435],
    ['Scenery', 'scenery', 437],
  ]) {
    const entity = await f.create(type as string),
      details = api.describeAuthoritySelectedObject(f.options(entity))
    assert.equal(details.version, 1)
    assert.equal(details.objectType, objectType)
    assert.equal(details.status, 'ready')
    assert.equal(details.icon.index, index)
    assert.equal(details.icon.assetPath, `asset://Gfx/2D/SelectedIcons/${index}/Sprite.png`)
    assert.deepEqual(details.icon.frame, { x: 0, y: 4, width: 2, height: 1 })
    assert.deepEqual([details.icon.imageWidth, details.icon.imageHeight], [2, 5])
    assert.equal(details.statusText, type === 'Scenery' ? null : 'Owned unlocked')
    assert.deepEqual(details.health, { current: 9, maximum: 12, text: '9/12' })
    assert.equal(Object.isFrozen(details) && Object.isFrozen(details.icon) && Object.isFrozen(details.health), true)
    const serialized = JSON.stringify(details)
    for (const name of ['observer', 'sourcePath', 'prototype', 'sourceEntry', 'rawId'])
      assert.equal(serialized.includes(name), false, name)
  }
})
test('current lock and health mutations are read independently on later descriptions', async t => {
  const f = await fixture(t),
    entity = await f.create('Portal'),
    options = f.options(entity, { hour: () => 15 })
  entity.portal.flags.remove('NeverLocked')
  entity.portal.flags.add('Locked')
  assert.equal(api.describeAuthoritySelectedObject(options).statusText, 'Owned locked')
  entity.portal.flags.add('Jammed')
  assert.equal(api.describeAuthoritySelectedObject(options).statusText, 'Owned jammed')
  entity.portal.flags.remove('Jammed')
  entity.portal.flags.add('MagicallyHeld')
  assert.equal(api.describeAuthoritySelectedObject(options).statusText, 'Owned magic lock')
  entity.portal.flags.remove('MagicallyHeld')
  entity.portal.flags.remove('Locked')
  entity.portal.flags.add('AlwaysLocked')
  entity.base.health.points = 0x7fffffff
  entity.base.health.adjustment = 1
  entity.base.health.damage = 1
  const current = api.describeAuthoritySelectedObject(options)
  assert.equal(current.statusText, 'Owned unlocked')
  assert.deepEqual(current.health, { current: 0x7fffffff, maximum: -0x80000000, text: '2147483647/-2147483648' })
})
test('Invulnerable Container skips absent health but Portal still reaches its mandatory health read', async t => {
  const f = await fixture(t),
    container = await f.create('Container', undefined, { adjustment: 2, damage: 3 }),
    portal = await f.create('Portal', undefined, { adjustment: 2, damage: 3 })
  for (const entity of [container, portal]) entity.base.flags.add('Invulnerable')
  const skipped = api.describeAuthoritySelectedObject(f.options(container)),
    reached = api.describeAuthoritySelectedObject(f.options(portal))
  assert.equal(skipped.status, 'ready')
  assert.equal(skipped.health, null)
  assert.equal(skipped.statusText, 'Owned unlocked')
  assert.equal(reached.status, 'unavailable')
  assert.equal(reached.health, null)
  assert.equal(reached.icon.index, 786)
  assert.equal(reached.statusText, 'Owned unlocked', 'completed status survives the later unsupported health field')
})
test('a missing genuine icon or catalog stops before later status and health without a placeholder', async t => {
  const f = await fixture(t, [437]),
    entity = await f.create('Portal')
  for (const icons of [f.icons, null]) {
    const details = api.describeAuthoritySelectedObject(f.options(entity, { icons }))
    assert.equal(details.status, 'unavailable')
    assert.equal(details.icon, null)
    assert.equal(details.statusText, null)
    assert.equal(details.health, null)
  }
  let forgedCalls = 0
  const forged = {
      icon() {
        forgedCalls++
        return { index: 786, assetPath: 'asset://fabricated.png' }
      },
    },
    rejected = api.describeAuthoritySelectedObject(f.options(entity, { icons: forged }))
  assert.equal(rejected.status, 'unavailable')
  assert.equal(rejected.icon, null)
  assert.equal(forgedCalls, 0)
})
test('unavailable messages retain a completed genuine icon while Scenery does not need that supplier', async t => {
  const f = await fixture(t),
    portal = await f.create('Portal'),
    scenery = await f.create('Scenery')
  const partial = api.describeAuthoritySelectedObject(f.options(portal, { content: null }))
  assert.equal(partial.status, 'unavailable')
  assert.equal(partial.icon.index, 786)
  assert.equal(partial.statusText, null)
  assert.equal(partial.health, null)
  assert.equal(api.describeAuthoritySelectedObject(f.options(scenery, { content: null })).status, 'ready')
})
test('Scenery marker is a reached mandatory effect and unsupported marker retains completed detail fields', async t => {
  const f = await fixture(t),
    scenery = await f.create('Scenery')
  scenery.scenery.flags.add('MarksTownmap')
  const missing = api.describeAuthoritySelectedObject(f.options(scenery))
  assert.equal(missing.status, 'unavailable')
  assert.equal(missing.icon.index, 437)
  assert.deepEqual(missing.health, { current: 9, maximum: 12, text: '9/12' })
  let marked = 0
  const ready = api.describeAuthoritySelectedObject(
    f.options(scenery, {
      markTownmap(value: any) {
        assert.equal(value === scenery, true)
        marked++
      },
    }),
  )
  assert.equal(ready.status, 'ready')
  assert.equal(marked, 1)
  const unsupported = api.describeAuthoritySelectedObject(
    f.options(scenery, {
      markTownmap() {
        throw new api.OriginalSelectedDetailsError('owned unsupported marker')
      },
    }),
  )
  assert.equal(unsupported.status, 'unavailable')
  assert.deepEqual(unsupported.health, ready.health)
  const asyncMarker = api.describeAuthoritySelectedObject(
    f.options(scenery, {
      markTownmap: async () => {
        marked++
      },
    }),
  )
  assert.equal(asyncMarker.status, 'unavailable')
  assert.equal(marked, 1, 'async capability is rejected without starting it')
})
test('empty Scenery and unsupported object families create no invented detail panel', async t => {
  const f = await fixture(t),
    scenery = await f.create('Scenery')
  scenery.base.health.points = undefined
  scenery.scenery.flags.add('MarksTownmap')
  assert.equal(api.describeAuthoritySelectedObject(f.options(scenery, { text: '', icons: null, content: null })), null)
  assert.equal(api.describeAuthoritySelectedObject(f.options(f.observer, { icons: null, content: null })), null)
})
test('unexpected callback faults propagate, and expired allocation or accessor options cannot authorize fields', async t => {
  const f = await fixture(t),
    scenery = await f.create('Scenery')
  scenery.scenery.flags.add('MarksTownmap')
  const failure = Error('owned marker failure')
  assert.throws(
    () =>
      api.describeAuthoritySelectedObject(
        f.options(scenery, {
          markTownmap() {
            throw failure
          },
        }),
      ),
    (error: unknown) => error === failure,
  )
  const options = f.options(scenery)
  f.manager.removeEntity(scenery)
  assert.throws(() => api.describeAuthoritySelectedObject(options), /owned allocation expired/)
  let reads = 0
  const malformed = Object.defineProperty(f.options(f.observer), 'entity', {
    get() {
      reads++
      throw Error('observed')
    },
  })
  assert.throws(() => api.describeAuthoritySelectedObject(malformed), /own data/)
  assert.equal(reads, 0)
})
