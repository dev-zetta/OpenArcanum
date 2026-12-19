// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { EventEmitter } = require('node:events') as typeof import('node:events')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/AuthorityReferenceUniverse';
    export {default as Manager,readManagerNativeRegistration,readManagerNativeRegistrationPhase,assertManagerNativeRegistrationEntity,reviewManagerNativeRegistrationPreflight} from './shared/entity/Manager'; export {default as Entity} from './shared/entity/Entity';
    export {default as Utils} from './shared/misc/Utils';
    export {default as OriginalStartingInventory} from './server/authority/OriginalStartingInventory'; export * from './server/authority/OriginalStartingInventoryEcs';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-reference-universe.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
afterEach(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})
async function fixture(
  prefix = 'owned',
  beforeInitial?: (current: { manager: any; player: any; scenery: any }) => void,
) {
  const documents: any = {
    16086: { Base: { type: 'Pc', prototype: 16086, flags: [], location: [2, 3] }, Critter: { flags: [] } },
    1000: { Base: { type: 'Scenery', prototype: 1000, flags: [], location: [4, 5] }, Scenery: { flags: [] } },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  await manager.loadPrototype('16086', '16086')
  await manager.loadPrototype('1000', '1000')
  const player = await manager.newEntity('0', structuredClone(documents[16086])),
    scenery = await manager.newEntity(prefix + ':scenery', structuredClone(documents[1000]))
  player.sourcePath = '16086.json'
  scenery.sourcePath = 'Sector/0/0/Scenery/owned.json'
  const map: any = { id: 'owned-map', entityManager: manager, world: { events } },
    maps = new Map([['owned-map', map]])
  player.map = map
  scenery.map = map
  const options = { manager, maps, player, modernInitial: [scenery], contentIdentity: 'a'.repeat(64) }
  beforeInitial?.({ manager, player, scenery })
  const initial = api.captureAuthorityReferenceInitialWorld(options)
  return {
    manager,
    player,
    scenery,
    map,
    maps,
    options,
    initial,
    documents,
    capture(extra: any = {}) {
      return api.captureAuthorityReferenceUniverse({ initial, ...extra })
    },
  }
}
function rows(f: any, cap: any) {
  return api.readAuthorityReferenceUniverse(cap, f.manager, f.manager.entities)
}
test('initial modern allocation identities are detached from randomized ECS IDs and have no source grant', async () => {
  const a = await fixture('first'),
    b = await fixture('second'),
    first = a.capture(),
    second = b.capture()
  assert.equal(a.scenery.id === b.scenery.id, false)
  assert.equal(first.identity, second.identity)
  assert.equal(a.initial.identity, b.initial.identity)
  const result = rows(a, first)
  assert.deepEqual(result.map((row: any) => [row.lineage.kind, row.active]).sort(), [
    ['controlled', true],
    ['initial-modern', true],
  ])
  assert.equal(
    result.some((row: any) => 'sourceRowKey' in row.lineage),
    false,
  )
  assert.equal(
    result.every((row: any) => Object.isFrozen(row) && Object.isFrozen(row.lineage)),
    true,
  )
  assert.equal(Object.isFrozen(a.scenery), false, 'capability wrappers never freeze ECS objects')
  for (const row of result) row.assertCurrent()
})
test('legitimate runtime pose and flag mutations preserve initial allocation lineage', async () => {
  const f = await fixture(),
    cap = f.capture(),
    before = rows(f, cap).find((row: any) => row.entity === f.scenery)
  f.scenery.base.location.x++
  f.scenery.base.flags.add('Off')
  f.scenery.terrainWading = true
  before.assertCurrent()
  assert.equal(rows(f, cap).find((row: any) => row.entity === f.scenery).key, before.key)
})
test('initial capture requires explicit complete declarations and genuine source capabilities', async () => {
  const f = await fixture()
  assert.throws(
    () => api.captureAuthorityReferenceInitialWorld({ ...f.options, modernInitial: [] }),
    /explicit declaration/,
  )
  assert.throws(
    () => api.captureAuthorityReferenceInitialWorld({ ...f.options, modernInitial: [f.scenery, f.scenery] }),
    /exact allocations/,
  )
  assert.throws(
    () =>
      api.captureAuthorityReferenceInitialWorld({
        ...f.options,
        sourceRows: { profile: 'original-runtime-initial-rows-v1', rows: [] },
      }),
    /unminted/,
  )
  assert.throws(() => api.captureAuthorityReferenceUniverse({ initial: { ...f.initial } }), /unminted/)
})
test('later matching IDs or prototypes cannot become modern initial or born allocations', async () => {
  const f = await fixture(),
    next = await f.manager.newEntity('later', structuredClone(f.documents[1000]))
  next.sourcePath = 'later.json'
  next.map = f.map
  assert.throws(() => f.capture(), /no minted lineage/)
  assert.throws(() => f.capture({ itemBirths: { sourceMember: () => ({ active: true }) } }), /unminted lifecycle host/)
})
test('member guards reject source aliases, component replacement and canonical map mutation', async () => {
  for (const kind of ['source', 'base', 'component', 'map-id', 'prototype'] as const) {
    const f = await fixture(),
      cap = f.capture(),
      member = rows(f, cap).find((row: any) => row.entity === f.scenery)
    if (kind === 'source') f.scenery.sourcePath += ':changed'
    if (kind === 'base') f.scenery.base = Object.create(f.scenery.base)
    if (kind === 'component') f.scenery.scenery = Object.create(f.scenery.scenery)
    if (kind === 'map-id') f.map.id = 'changed-map'
    if (kind === 'prototype') f.manager.prototypes.set('1000', Object.create(f.manager.prototypes.get('1000')))
    assert.throws(() => member.assertCurrent(), /binding changed|canonical map/)
  }
})
test('same pooled Entity and string ID cannot revive its revoked initial lease', async () => {
  const f = await fixture(),
    cap = f.capture(),
    old = f.scenery,
    member = rows(f, cap).find((row: any) => row.entity === old),
    id = old.id
  f.manager.removeEntity(old)
  const replacement = await f.manager.newEntity(id, structuredClone(f.documents[1000]))
  replacement.sourcePath = 'Sector/0/0/Scenery/owned.json'
  replacement.map = f.map
  assert.throws(() => member.assertCurrent(), /allocation.*changed|lease expired/)
  assert.throws(() => f.capture(), /lease expired|allocation.*changed/)
})
test('registry alias and in-place inventory tampering reject before members are returned', async () => {
  const f = await fixture(),
    cap = f.capture(),
    registry = f.manager.entities
  assert.throws(() => api.readAuthorityReferenceUniverse(cap, f.manager, new Map(registry)), /foreign/)
  registry.set('alias', f.scenery)
  assert.throws(() => rows(f, cap), /membership changed/)
})
test('publication is single use and disposal invalidates retained wrappers without graph access', async () => {
  const f = await fixture(),
    cap = f.capture(),
    member = rows(f, cap)[0]
  cap.publish()
  member.assertCurrent()
  assert.throws(() => cap.publish(), /twice/)
  cap.dispose()
  cap.dispose()
  assert.throws(() => member.assertCurrent(), /disposed universe/)
  assert.throws(() => rows(f, cap), /disposed universe/)
  const other = f.capture()
  f.initial.dispose()
  assert.throws(() => rows(f, other), /disposed initial/)
})
module.exports = {}

// Opt-in structure tests use genuine modern allocations. The flag alone grants
// no Original source row, native ObjectID, inventory permission or motion owner.
async function fixedFixture(fixedInitialStructure = true, includeFood = false, ownedRegistry = false) {
  const visual = { classes: { current: { type: 'Scenery', rawId: 0x10000000 } }, render: { flags: [], scale: 100 } }
  const documents: any = {
    16086: {
      Base: { type: 'Pc', prototype: 16086, flags: [], location: [2, 3], offset: [0, 0] },
      Critter: { flags: [] },
      Visual: structuredClone(visual),
    },
    1000: {
      Base: { type: 'Scenery', prototype: 1000, flags: [], location: [4, 5], offset: [0, 0] },
      Scenery: { flags: [] },
      Visual: structuredClone(visual),
    },
    1001: {
      Base: { type: 'Scenery', prototype: 1001, flags: [], location: [6, 7], offset: [0, 0] },
      Scenery: { flags: [] },
    },
  }
  if (includeFood)
    documents[15095] = {
      Base: { type: 'Generic', prototype: 15095, flags: ['Inventory'], location: [8, 9], offset: [0, 0] },
      Visual: { classes: { current: { type: 'Item', rawId: 1234 } }, render: { flags: [], scale: 100 } },
      Spell: { flags: [] },
      Item: { flags: [], parent: 'owned:parent', invLocation: 2, weight: 9, spellManaStore: 1 },
      Generic: { flags: [], usageBonus: 7, usageCountRemaining: 8 },
    }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const player = await manager.newEntity('0', structuredClone(documents[16086])),
    scenery = await manager.newEntity('fixed:visual', structuredClone(documents[1000])),
    bare = await manager.newEntity('fixed:bare', structuredClone(documents[1001])),
    entities: any[] = [player, scenery, bare]
  let food: any = null
  if (includeFood) {
    const raw = structuredClone(documents[15095])
    raw.Base.type = 'Food'
    delete raw.Generic
    raw.Food = { flags: [] }
    food = await manager.newEntity('fixed:food', raw)
    entities.push(food)
  }
  const map: any = { id: 'fixed-map', entityManager: manager, world: { events } },
    maps = new Map([['fixed-map', map]])
  for (const entity of entities) {
    entity.map = map
    entity.sourcePath = `owned/${entity.id}.json`
  }
  const options = {
    manager,
    maps,
    player,
    modernInitial: entities.slice(1),
    contentIdentity: 'f'.repeat(64),
    ...(fixedInitialStructure ? { fixedInitialStructure: true } : {}),
  }
  if (ownedRegistry) manager.enableAuthorityRegistry()
  const initial = api.captureAuthorityReferenceInitialWorld(options),
    cap = api.captureAuthorityReferenceUniverse({ initial })
  return {
    manager,
    maps,
    map,
    player,
    scenery,
    bare,
    food,
    entities,
    documents,
    options,
    initial,
    cap,
    read() {
      return api.readAuthorityReferenceUniverse(cap, manager, manager.entities)
    },
    member(entity: any) {
      return this.read().find((row: any) => row.entity === entity)
    },
  }
}
function restoreOwn(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(object, key, descriptor)
  else assert.equal(Reflect.deleteProperty(object, key), true, 'temporary signature shadow was removed')
}

test('explicit catalog prototype exclusions retain full mutable allocation guards', async () => {
  const f = await fixedFixture(false)
  f.initial.dispose()
  f.cap.dispose()
  const initial = api.captureAuthorityReferenceInitialWorld({
      ...f.options,
      fixedInitialStructure: true,
      fixedStructureExcludedPrototypes: [1000],
    }),
    cap = api.captureAuthorityReferenceUniverse({ initial }),
    read = () => api.readAuthorityReferenceUniverse(cap, f.manager, f.manager.entities)
  assert.equal(Object.getOwnPropertyDescriptor(f.player, 'base')?.writable, false)
  assert.equal(Object.getOwnPropertyDescriptor(f.scenery, 'base')?.writable, true)
  const old = f.scenery.scenery
  f.scenery.scenery = Object.create(old)
  assert.throws(read, /component binding changed/)
  f.scenery.scenery = old
  read()
})

test('fixed initial structure retains semantic pose, flags and metadata including resolved Food from Generic', async () => {
  const f = await fixedFixture(true, true),
    member = f.member(f.scenery),
    oldKey = member.key
  f.scenery.base.location.set(9, 10)
  f.scenery.base.offset.set(3, -2)
  f.scenery.base.flags.add('Off')
  f.scenery.visual.render.scale = 110
  f.scenery.visual.classes.current.frame = 2
  f.scenery.terrainWading = true
  f.scenery.getUpdateState().ownedMemo = 'semantic metadata'
  f.food.item.weight = 8
  f.food.food.flags.add('OwnedSemanticFlag')
  member.assertCurrent()
  assert.equal(f.member(f.scenery).key, oldKey)
  assert.deepEqual(
    [f.scenery.base.location.x, f.scenery.base.location.y, f.scenery.base.offset.x, f.scenery.base.offset.y],
    [9, 10, 3, -2],
  )
  assert.equal(f.scenery.base.flags.has('Off'), true)
  assert.equal(f.scenery.visual.render.scale, 110)
  assert.equal(f.scenery.terrainWading, true)
  assert.equal(f.food.item.weight, 8)
  assert.equal(f.food.base.type, 'Food')
  assert.equal(f.food.base.prototype, 15095)
  assert.equal(f.manager.prototypes.get('15095').base.type, 'Generic')
  assert.equal(f.food.generic === undefined, true)
  assert.equal(f.bare.visual === undefined, true)
  assert.equal(
    f.read().every((row: any) => row.lineage.kind === 'controlled' || row.lineage.kind === 'initial-modern'),
    true,
  )
  assert.equal(Object.isFrozen(f.scenery), false, 'semantic instance state remains extensible')
})

test('fixed initial component identities and token roster refuse writes, define and delete', async () => {
  const f = await fixedFixture(),
    entity = f.scenery,
    base = entity.base,
    component = entity.scenery,
    tokens = entity.components
  for (const [key, value] of [
    ['base', Object.create(base)],
    ['scenery', Object.create(component)],
    ['components', [...tokens]],
  ] as const) {
    assert.equal(Reflect.set(entity, key, value), false, `fixed ${key} slot refuses replacement`)
    assert.throws(
      () => Object.defineProperty(entity, key, { value }),
      TypeError,
      `fixed ${key} slot refuses descriptor replacement`,
    )
    assert.equal(Reflect.deleteProperty(entity, key), false, `fixed ${key} slot refuses deletion`)
  }
  assert.equal(Reflect.set(tokens, '0', tokens[1]), false, 'fixed token slot refuses replacement')
  assert.equal(Reflect.set(tokens, 'length', 0), false, 'fixed token length refuses truncation')
  assert.throws(() => tokens.push(tokens[0]), TypeError)
  assert.equal(entity.base === base, true)
  assert.equal(entity.scenery === component, true)
  assert.equal(entity.components === tokens, true)
  f.member(entity).assertCurrent()
})

test('fixed initial aliases seal genuine component prototype links and known absent Visual slots', async () => {
  const f = await fixedFixture(),
    entity = f.scenery,
    prototype = f.manager.prototypes.get('1000'),
    original = entity.scenery._prototype
  assert.equal(original === prototype.scenery, true, 'ordinary component points to its canonical prototype component')
  const updatesBeforeDeniedWrite = JSON.stringify(entity.getUpdateState())
  assert.equal(Reflect.set(entity.scenery, '_prototype', Object.create(original)), false)
  assert.throws(
    () => Object.defineProperty(entity.scenery, '_prototype', { value: Object.create(original) }),
    TypeError,
  )
  assert.equal(Reflect.deleteProperty(entity.scenery, '_prototype'), false)
  const rawBase = entity.base.location._parent
  assert.ok(rawBase && typeof rawBase === 'object')
  assert.equal(rawBase === entity.base, false, 'nested genuine proxy exposes the raw Base target')
  for (const [key, value] of [
    ['type', 'Portal'],
    ['prototype', 16086],
  ] as const) {
    assert.equal(Reflect.set(entity.base, key, value), false, `proxy ${key} rejects before update dispatch`)
    assert.equal(Reflect.set(rawBase, key, value), false, `raw alias ${key} cannot replace sealed identity`)
    assert.throws(() => Object.defineProperty(rawBase, key, { value }), TypeError)
    assert.equal(Reflect.deleteProperty(rawBase, key), false)
  }
  assert.equal(
    JSON.stringify(entity._update),
    updatesBeforeDeniedWrite,
    'denied proxy writes publish no phantom semantic update',
  )
  assert.equal(
    Reflect.set(prototype, 'scenery', Object.create(original)),
    false,
    'canonical prototype component alias is fixed',
  )
  assert.throws(() => Object.defineProperty(prototype, 'scenery', { value: Object.create(original) }), TypeError)
  assert.equal(Reflect.deleteProperty(prototype, 'scenery'), false)
  assert.equal(
    Reflect.set(f.bare, 'visual', entity.visual),
    false,
    'an absent known component cannot acquire an alias outside the fixed token roster',
  )
  assert.throws(() => Object.defineProperty(f.bare, 'visual', { value: entity.visual }), TypeError)
  f.member(entity).assertCurrent()
  f.member(f.bare).assertCurrent()
})

test('fixed initial token names and the actual name resolver reject changed signatures with exact restoration', async () => {
  const f = await fixedFixture(true, false, true),
    token = f.scenery.components.find((candidate: any) => candidate.componentName === 'Scenery'),
    tokenDescriptor = Object.getOwnPropertyDescriptor(token, 'componentName'),
    EntityClass = f.scenery.constructor,
    resolverDescriptor = Object.getOwnPropertyDescriptor(EntityClass, 'componentToName'),
    classDescriptor = Object.getOwnPropertyDescriptor(token, 'name'),
    member = f.member(f.scenery)
  assert.ok(token)
  assert.equal(Object.isFrozen(token), false, 'shared constructor classes remain mutable outside this opt-in proof')
  assert.equal(f.member(f.scenery) === member, true, 'the sealed row reuses its member projection')
  const freeze = Object.getOwnPropertyDescriptor(Object, 'freeze')!
  let memberFreezes = 0
  try {
    Object.defineProperty(Object, 'freeze', {
      ...freeze,
      value: function (this: typeof Object, value: any) {
        if (value?.entity === f.scenery && typeof value.assertCurrent === 'function') memberFreezes++
        return Reflect.apply(freeze.value, this, [value])
      },
    })
    assert.equal(f.member(f.scenery) !== member, true)
  } finally {
    Object.defineProperty(Object, 'freeze', freeze)
  }
  assert.equal(memberFreezes, 1)
  try {
    Object.defineProperty(token, 'componentName', { value: 'RenamedScenery', writable: true, configurable: true })
    assert.throws(() => f.read(), /fixed.*structure|component.*signature|component binding changed/i)
  } finally {
    restoreOwn(token, 'componentName', tokenDescriptor)
  }
  let nameReads = 0
  try {
    Object.defineProperty(token, 'name', {
      configurable: true,
      get() {
        nameReads++
        return classDescriptor!.value
      },
    })
    assert.throws(() => member.assertCurrent(), /component token name changed/)
    assert.throws(() => f.read(), /component token name changed/)
    assert.equal(nameReads, 0)
  } finally {
    restoreOwn(token, 'name', classDescriptor)
  }
  try {
    Object.defineProperty(EntityClass, 'componentToName', { ...resolverDescriptor, value: () => 'base' })
    assert.throws(() => f.read(), /fixed.*structure|component.*signature|component binding changed/i)
  } finally {
    restoreOwn(EntityClass, 'componentToName', resolverDescriptor)
  }
  const utils = api.Utils,
    camelCase = utils.camelCase,
    ownsCamelCase = Object.getOwnPropertyDescriptor(utils, 'camelCase')
  try {
    Object.defineProperty(utils, 'camelCase', { configurable: true, value: camelCase })
    member.assertCurrent()
    Object.defineProperty(utils, 'camelCase', { configurable: true, value: () => 'base' })
    assert.throws(() => member.assertCurrent(), /component-name selector changed/)
  } finally {
    restoreOwn(utils, 'camelCase', ownsCamelCase)
  }
  const parent = Object.getPrototypeOf(utils),
    inheritedCamelCase = Object.getOwnPropertyDescriptor(parent, 'camelCase')!
  try {
    Object.defineProperty(parent, 'camelCase', { ...inheritedCamelCase, value: () => 'base' })
    assert.throws(() => member.assertCurrent(), /component-name selector changed/)
  } finally {
    restoreOwn(parent, 'camelCase', inheritedCamelCase)
  }
  member.assertCurrent()
  f.cap.dispose()
  assert.throws(() => member.assertCurrent(), /disposed universe/)
})

test('fixed initial canonical map, prototype and registry changes fail current complete review', async () => {
  for (const kind of ['map-id', 'map-manager', 'map-entry', 'prototype-entry', 'registry-alias'] as const) {
    const f = await fixedFixture(),
      originalPrototype = f.manager.prototypes.get('1000'),
      originalId = f.map.id
    try {
      if (kind === 'map-id') f.map.id = 'replaced-map'
      else if (kind === 'map-manager') f.map.entityManager = {}
      else if (kind === 'map-entry') f.maps.set(originalId, { ...f.map })
      else if (kind === 'prototype-entry') f.manager.prototypes.set('1000', Object.create(originalPrototype))
      else f.manager.entities.set('extra-alias', f.scenery)
      assert.throws(
        () => f.read(),
        /canonical map|component binding changed|registry membership changed|fixed.*structure/i,
      )
    } finally {
      f.map.id = originalId
      f.map.entityManager = f.manager
      f.maps.set(originalId, f.map)
      f.manager.prototypes.set('1000', originalPrototype)
      f.manager.entities.delete('extra-alias')
    }
    f.member(f.scenery).assertCurrent()
  }
})

test('retained fixed roster checks refuse map, prototype and live registry changes', async () => {
  const f = await fixedFixture(true, false, true),
    registry = f.manager.entities,
    expected = f.read().map((row: any) => ({
      entity: new WeakRef(row.entity as object),
      key: row.key,
      active: row.active,
      kind: row.lineage.kind,
      lineageKey: row.lineage.key,
      sourceRowKey: row.lineage.sourceRowKey,
    })),
    review = () => api.reviewRetainedAuthorityReferenceRoster(f.cap, f.manager, registry, f.maps, undefined, expected)
  assert.equal(review(), true)
  f.scenery.map = { ...f.map }
  try {
    assert.throws(review, /membership, prototype or map changed/)
  } finally {
    f.scenery.map = f.map
  }
  const prototype = f.manager.prototypes.get('1000')
  f.manager.prototypes.delete('1000')
  try {
    assert.throws(review, /foreign or expired allocation/)
  } finally {
    f.manager.prototypes.set('1000', prototype)
  }
  assert.equal(review(), true)

  const token = f.scenery.components.find((candidate: any) => candidate.componentName === 'Scenery'),
    descriptor = Object.getOwnPropertyDescriptor(Object, 'getOwnPropertyDescriptor')!,
    read = descriptor.value
  let changed = false
  Object.defineProperty(Object, 'getOwnPropertyDescriptor', {
    ...descriptor,
    value(value: unknown, key: PropertyKey) {
      if (!changed && value === token && key === 'componentName') {
        changed = true
        f.manager.clearEntities()
      }
      return Reflect.apply(read, Object, [value, key])
    },
  })
  try {
    assert.throws(review, /live registry was superseded/)
  } finally {
    Object.defineProperty(Object, 'getOwnPropertyDescriptor', descriptor)
  }
  assert.equal(changed, true)
  assert.equal(registry.get(f.scenery.id) === f.scenery, true)
  assert.equal(f.manager.entities.size, 0)
})

test('retained component names reject inherited descriptor values and changes during a scan', async () => {
  const f = await fixedFixture(true, false, true),
    registry = f.manager.entities,
    expected = f.read().map((row: any) => ({
      entity: new WeakRef(row.entity as object),
      key: row.key,
      active: row.active,
      kind: row.lineage.kind,
      lineageKey: row.lineage.key,
      sourceRowKey: row.lineage.sourceRowKey,
    })),
    review = () => api.reviewRetainedAuthorityReferenceRoster(f.cap, f.manager, registry, f.maps, undefined, expected),
    token = f.scenery.components.find((candidate: any) => candidate.componentName === 'Scenery'),
    className = Object.getOwnPropertyDescriptor(token, 'name')!,
    inherited = Object.getOwnPropertyDescriptor(Object.prototype, 'value')
  assert.equal(review(), true)
  let getterCalls = 0
  Object.defineProperty(token, 'name', {
    configurable: true,
    get() {
      getterCalls++
      return className.value
    },
  })
  try {
    assert.throws(review, /component token name changed/)
    Object.defineProperty(Object.prototype, 'value', { configurable: true, value: className.value })
    assert.throws(review, /component token name changed/)
  } finally {
    restoreOwn(Object.prototype, 'value', inherited)
    restoreOwn(token, 'name', className)
  }
  assert.equal(getterCalls, 0)
  assert.equal(review(), true)

  const earlier = f.player.components.find((candidate: any) => !f.scenery.components.includes(candidate)),
    descriptor = Object.getOwnPropertyDescriptor(Object, 'getOwnPropertyDescriptor')!,
    read = descriptor.value
  assert.ok(earlier)
  let changed = false
  Object.defineProperty(Object, 'getOwnPropertyDescriptor', {
    ...descriptor,
    value(value: unknown, key: PropertyKey) {
      if (!changed && value === earlier && key === 'name') {
        changed = true
        Object.defineProperty(token, 'name', { ...className, value: 'ChangedDuringUniverseReview' })
      }
      return Reflect.apply(read, Object, [value, key])
    },
  })
  try {
    assert.throws(review, /component token name changed/)
  } finally {
    restoreOwn(Object, 'getOwnPropertyDescriptor', descriptor)
    restoreOwn(token, 'name', className)
  }
  assert.equal(changed, true)
  assert.equal(review(), true)
})

test('retained fixed membership still rejects a retired prototype reinserted under the same ID', async () => {
  const f = await fixedFixture(true, false, true),
    registry = f.manager.entities,
    expected = f.read().map((row: any) => ({
      entity: new WeakRef(row.entity as object),
      key: row.key,
      active: row.active,
      kind: row.lineage.kind,
      lineageKey: row.lineage.key,
      sourceRowKey: row.lineage.sourceRowKey,
    })),
    review = () => api.reviewRetainedAuthorityReferenceRoster(f.cap, f.manager, registry, f.maps, undefined, expected)
  try {
    assert.equal(review(), true)
    assert.equal(review(), true)
    const prototype = f.manager.prototypes.get('1000')
    f.manager.removeAllComponentsFromEntity(prototype)
    f.manager.prototypes.set('1000', prototype)
    assert.equal(f.manager.entities === registry && registry.get(f.scenery.id) === f.scenery, true)
    assert.throws(review, /foreign or expired allocation/)
  } finally {
    f.cap.dispose()
    f.initial.dispose()
    f.manager.clearEntities()
  }
})

test('retained membership checks the installed registry after the last prototype read', async () => {
  const f = await fixedFixture(true, false, true),
    registry = f.manager.entities,
    expected = f.read().map((row: any) => ({
      entity: new WeakRef(row.entity as object),
      key: row.key,
      active: row.active,
      kind: row.lineage.kind,
      lineageKey: row.lineage.key,
      sourceRowKey: row.lineage.sourceRowKey,
    })),
    review = () => api.reviewRetainedAuthorityReferenceRoster(f.cap, f.manager, registry, f.maps, undefined, expected),
    prototype = f.manager.prototypes.get('1001'),
    descriptor = Object.getOwnPropertyDescriptor(WeakRef.prototype, 'deref')!
  assert.equal(review(), true)
  assert.equal(review(), true)
  let replaced = false
  Object.defineProperty(WeakRef.prototype, 'deref', {
    ...descriptor,
    value(this: WeakRef<object>) {
      const value = Reflect.apply(descriptor.value, this, [])
      if (value === prototype && !replaced) {
        replaced = true
        f.manager.clearEntities()
      }
      return value
    },
  })
  try {
    assert.throws(review, /live registry was superseded|foreign or expired allocation/)
    assert.equal(replaced, true)
  } finally {
    restoreOwn(WeakRef.prototype, 'deref', descriptor)
    f.cap.dispose()
    f.initial.dispose()
  }
})

test('fixed initial removal expires the genuine allocation lease without repooling sealed instances or components', async () => {
  const f = await fixedFixture(),
    old = f.scenery,
    member = f.member(old),
    lease = f.manager.captureEntityAllocation(old),
    oldBase = old.base,
    oldScenery = old.scenery,
    oldVisual = old.visual,
    id = old.id,
    sourcePath = old.sourcePath
  f.manager.removeEntity(old)
  assert.equal(lease.isCurrent(), false)
  assert.equal(f.manager.entities.has(id), false)
  assert.equal(
    f.manager.entityPool.freeList.includes(old),
    false,
    'sealed entity cannot reach the ordinary reusable pool',
  )
  assert.throws(
    () => member.assertCurrent(),
    /allocation.*changed|lease expired|registry membership changed|fixed.*structure/i,
  )
  const next = await f.manager.newEntity(id, structuredClone(f.documents[1000]))
  next.map = f.map
  next.sourcePath = sourcePath
  assert.equal(next === old, false)
  assert.equal(next.base === oldBase, false)
  assert.equal(next.scenery === oldScenery, false)
  assert.equal(next.visual === oldVisual, false)
  assert.equal(lease.isCurrent(), false)
  assert.throws(
    () => member.assertCurrent(),
    /allocation.*changed|lease expired|registry membership changed|fixed.*structure/i,
  )
})

test('generic initial worlds retain their mutable component and pooling behavior', async () => {
  const f = await fixedFixture(false),
    old = f.scenery.scenery,
    tokens = f.scenery.components,
    descriptor = Object.getOwnPropertyDescriptor(f.scenery, 'scenery')
  assert.equal(descriptor?.writable, true)
  assert.equal(descriptor?.configurable, true)
  assert.equal(Object.isFrozen(tokens), false)
  assert.equal(Reflect.set(f.scenery, 'scenery', Object.create(old)), true)
  assert.throws(() => f.member(f.scenery), /component binding changed/)
  assert.equal(Reflect.set(f.scenery, 'scenery', old), true)
  f.member(f.scenery).assertCurrent()
  const oldEntity = f.scenery,
    id = oldEntity.id
  f.manager.removeEntity(oldEntity)
  const next = await f.manager.newEntity(id, structuredClone(f.documents[1000]))
  assert.equal(next === oldEntity, true, 'default worlds keep existing outer-entity pooling')
})

test('fixed canonical prototype retirement discards pooled components and invalidates retained member proof', async () => {
  const f = await fixedFixture(),
    member = f.member(f.scenery),
    prototype = f.manager.prototypes.get('1000'),
    names = prototype.components.map((token: any) => f.scenery.constructor.componentToName(token)),
    oldComponents = names.map((name: string) => prototype[name]),
    before = f.manager.poolStats()
  assert.deepEqual([...names].sort(), ['base', 'scenery', 'visual'])
  f.manager.removeAllComponentsFromEntity(prototype)
  const retired = f.manager.poolStats()
  for (const [index, name] of names.entries()) {
    assert.equal(retired[name].used, before[name].used - 1, `retired prototype ${name} leaves the used count`)
    assert.equal(
      f.manager.componentPools.get(name).freeList.includes(oldComponents[index]),
      false,
      `retired ${name} is not reusable`,
    )
  }
  assert.throws(() => member.assertCurrent(), /fixed.*structure|canonical prototype|component binding changed/i)
  f.manager.prototypes.set('1000', prototype)
  assert.throws(
    () => member.assertCurrent(),
    /fixed.*structure/i,
    'reinserting the exact retired prototype cannot revive its private lifetime',
  )
  f.manager.prototypes.delete('1000')
  f.manager.removeAllComponentsFromEntity(prototype)
  for (const name of names)
    assert.equal(f.manager.poolStats()[name].used, retired[name].used, 'retirement retry cannot decrement twice')
  await f.manager.loadPrototype('1000', '1000')
  const next = f.manager.prototypes.get('1000')
  assert.equal(next === prototype, false)
  for (const [index, name] of names.entries()) {
    assert.equal(next[name] === oldComponents[index], false, `new prototype owns another ${name} allocation`)
    assert.equal(f.manager.poolStats()[name].used, before[name].used, `new ${name} restores exactly one used component`)
  }
  assert.throws(() => member.assertCurrent(), /fixed.*structure|canonical prototype|component binding changed/i)
})

test('fixed retirement finishes after an observer throws and reentrant retries cannot remove a later same-ID allocation', async () => {
  const f = await fixedFixture(),
    old = f.scenery,
    id = old.id,
    sourcePath = old.sourcePath,
    member = f.member(old),
    lease = f.manager.captureEntityAllocation(old),
    expectedComponents = old.components.length,
    before = f.manager.poolStats(),
    names = old.components.map((token: any) => old.constructor.componentToName(token)),
    failure = new Error('owned fixed retirement observer failure')
  const members = f.manager.queryComponents([old.components[0]])
  f.manager.addTagToEntity(old, 'fixed-retirement-owned')
  f.manager.addDirtyEntity(old)
  let componentCalls = 0,
    entityCalls = 0,
    reentries = 0
  f.manager.messenger.listenTo(api.Manager.COMPONENT_REMOVE, (entity: any) => {
    if (entity !== old) return
    componentCalls++
    assert.equal(lease.isCurrent(), false, 'allocation lease is revoked before the first observer')
    reentries++
    f.manager.removeEntity(old)
    f.manager.addDirtyEntity(old)
    members.push(old)
    if (componentCalls === 1) throw failure
  })
  f.manager.messenger.listenTo(api.Manager.ENTITY_REMOVE, (entity: any) => {
    if (entity !== old) return
    entityCalls++
    f.manager.removeEntity(old)
  })
  assert.throws(
    () => f.manager.removeEntity(old),
    (error: unknown) => error === failure,
    'the original observer failure remains visible after complete cleanup',
  )
  assert.equal(componentCalls, expectedComponents)
  assert.equal(reentries, expectedComponents)
  assert.equal(entityCalls, 1)
  assert.equal(lease.isCurrent(), false)
  assert.equal(f.manager.entities.has(id), false)
  assert.equal(f.manager.dynamicEntities.has(id), false)
  assert.equal(f.manager.dirtyEntities.has(id), false)
  assert.equal(f.manager.tags.get('fixed-retirement-owned').has(id), false)
  assert.equal(members.includes(old), false)
  assert.equal(f.manager.entityPool.freeList.includes(old), false)
  const retired = f.manager.poolStats()
  assert.equal(retired.entity.used, before.entity.used - 1)
  for (const name of names) assert.equal(retired[name].used, before[name].used - 1)
  assert.throws(
    () => member.assertCurrent(),
    /fixed.*structure|allocation.*changed|lease expired|registry membership changed/i,
  )
  const next = await f.manager.newEntity(id, structuredClone(f.documents[1000]))
  next.map = f.map
  next.sourcePath = sourcePath
  assert.equal(next === old, false)
  assert.equal(f.manager.entities.get(id) === next, true)
  f.manager.removeEntity(old)
  assert.equal(f.manager.entities.get(id) === next, true, 'a terminal old retry cannot remove its same-ID successor')
  assert.equal(componentCalls, expectedComponents)
  assert.equal(entityCalls, 1)
  assert.equal(lease.isCurrent(), false)
  assert.equal(f.manager.poolStats().entity.used, before.entity.used)
  for (const name of names) assert.equal(f.manager.poolStats()[name].used, before[name].used)
})

test('fenced initial capture preserves the actual initial universe identity and retains no supplier callback', async () => {
  const f = await fixture('fenced-initial'),
    ordinary = f.capture()
  let calls = 0,
    active = true
  const review = <T,>(body: () => T): T => {
    assert.equal(active, true, 'no retained review may run after capture')
    calls++
    return body()
  }
  const captured = api.captureAuthorityReferenceUniverse({ initial: f.initial }, review)
  assert.equal(captured.identity, ordinary.identity)
  assert.equal(calls > 0, true, 'actual allocation suppliers are reviewed')
  active = false
  assert.deepEqual(
    rows(f, captured).map((row: any) => [row.key, row.active, row.lineage]),
    rows(f, ordinary).map((row: any) => [row.key, row.active, row.lineage]),
  )
  captured.publish()
  captured.dispose()
  ordinary.dispose()
  f.initial.dispose()
})
test('fenced initial capture closes a real allocation supplier before a later row can repair its mutation', async () => {
  let armed = false,
    mutations = 0,
    repairs = 0,
    originalX = 0
  const f = await fixture('fenced-repair', current => {
    originalX = current.scenery.base.location.x
    const capture = current.manager.captureEntityAllocation,
      apply = Reflect.apply
    Object.defineProperty(current.manager, 'captureEntityAllocation', {
      configurable: true,
      writable: true,
      value: function (this: unknown, entity: any) {
        const lease = apply(capture, this, [entity])
        if (!lease || typeof lease !== 'object') throw Error('actual Manager allocation lease required')
        const field = Object.getOwnPropertyDescriptor(lease, 'isCurrent')
        if (!field || !Object.hasOwn(field, 'value') || typeof field.value !== 'function')
          throw Error('actual allocation lease DATA method required')
        const isCurrent = field.value
        return Object.freeze({
          isCurrent() {
            const result = apply(isCurrent, lease, [])
            if (armed && entity === current.player) {
              mutations++
              current.scenery.base.location.x = originalX + 1
            }
            if (armed && entity === current.scenery && mutations > repairs) {
              repairs++
              current.scenery.base.location.x = originalX
            }
            return result
          },
        })
      },
    })
  })
  try {
    // Honest control: both real lease bodies run and the later one can repair.
    armed = true
    const ordinary = f.capture()
    ordinary.dispose()
    armed = false
    assert.equal(mutations, 1)
    assert.equal(repairs, 1)
    assert.equal(f.scenery.base.location.x, originalX)
    mutations = repairs = 0
    armed = true
    assert.throws(
      () =>
        api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => {
          try {
            return body()
          } finally {
            assert.equal(f.scenery.base.location.x, originalX, 'initial supplier changed the observed target scalar')
          }
        }),
      /initial supplier changed the observed target scalar/,
    )
    assert.equal(mutations, 1)
    assert.equal(repairs, 0, 'no later supplier may repair before the independent close')
  } finally {
    armed = false
    f.scenery.base.location.x = originalX
  }
  const retry = api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => body())
  assert.equal(rows(f, retry).length, 2)
  retry.dispose()
  f.initial.dispose()
})
test('fenced initial capture preserves thrown undefined and revokes escaped supplier continuations', async () => {
  let armed = false
  const f = await fixture('fenced-undefined', current => {
    const capture = current.manager.captureEntityAllocation,
      apply = Reflect.apply
    Object.defineProperty(current.manager, 'captureEntityAllocation', {
      configurable: true,
      writable: true,
      value: function (this: unknown, entity: any) {
        const lease = apply(capture, this, [entity])
        if (!lease || typeof lease !== 'object') throw Error('actual Manager allocation lease required')
        const field = Object.getOwnPropertyDescriptor(lease, 'isCurrent')
        if (!field || !Object.hasOwn(field, 'value') || typeof field.value !== 'function')
          throw Error('actual allocation lease DATA method required')
        const isCurrent = field.value
        return Object.freeze({
          isCurrent() {
            if (armed) throw undefined
            return apply(isCurrent, lease, [])
          },
        })
      },
    })
  })
  let caught = false,
    value: unknown,
    escaped: (() => unknown) | undefined
  armed = true
  try {
    api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => {
      escaped = body
      try {
        return body()
      } catch {
        return null as T
      }
    })
  } catch (error) {
    caught = true
    value = error
  }
  armed = false
  assert.equal(caught, true)
  assert.equal(value, undefined, 'a reviewer cannot swallow the actual undefined supplier fault')
  assert.equal(typeof escaped, 'function')
  assert.throws(() => escaped!(), /exactly once synchronously/)
  const retry = api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => body())
  assert.equal(rows(f, retry).length, 2)
  retry.dispose()
  f.initial.dispose()
})
test('fenced initial capture uses actual native registry order and refuses unknown map getters before dispatch', async () => {
  const f = await fixture('fenced-census'),
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    apply = Reflect.apply,
    iterator = descriptor(Map.prototype, Symbol.iterator)!,
    manager = descriptor(f.map, 'entityManager')!
  let iterators = 0,
    getters = 0,
    cap: any
  try {
    define(Map.prototype, Symbol.iterator, {
      ...iterator,
      value: function (this: Map<unknown, unknown>) {
        iterators++
        return apply(iterator.value, this, [])
      },
    })
    cap = api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => body())
  } finally {
    define(Map.prototype, Symbol.iterator, iterator)
  }
  assert.equal(iterators, 0, 'native registry census must not expose private rows to an ambient iterator')
  assert.equal(rows(f, cap).length, 2)
  cap.dispose()
  try {
    define(f.map, 'entityManager', {
      configurable: true,
      enumerable: manager.enumerable,
      get() {
        getters++
        return f.manager
      },
    })
    assert.throws(
      () => api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => body()),
      /initial capture map manager accessor/,
    )
  } finally {
    define(f.map, 'entityManager', manager)
  }
  assert.equal(getters, 0, 'an unknown getter is rejected before it can mutate and repair')
  const later = await f.manager.newEntity('fenced-later', structuredClone(f.documents[1000]))
  later.sourcePath = 'owned/later.json'
  later.map = f.map
  assert.throws(
    () => api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => body()),
    /allocation has no minted lineage capability/,
  )
  f.initial.dispose()
})

test('legacy universe freeze preserves its receiver and publication accepts only a fresh optional review', async () => {
  const f = await fixture('fenced-publication'),
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    apply = Reflect.apply,
    freeze = descriptor(Object, 'freeze')!
  let calls = 0,
    receiver = false,
    ordinary: any
  try {
    define(Object, 'freeze', {
      ...freeze,
      value: function (this: unknown, value: unknown) {
        if (value && typeof value === 'object') {
          const profile = descriptor(value, 'profile')
          if (profile && Object.hasOwn(profile, 'value') && profile.value === 'authority-reference-universe-v1') {
            calls++
            receiver = this === Object
          }
        }
        return apply(freeze.value, this, [value])
      },
    })
    ordinary = f.capture()
  } finally {
    define(Object, 'freeze', freeze)
  }
  assert.equal(calls, 1)
  assert.equal(receiver, true, 'absent-review callers retain actual Object.freeze method receiver')
  let creation = true,
    published = 0
  const cap = api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => {
    assert.equal(creation, true)
    return body()
  })
  creation = false
  cap.publish(<T,>(body: () => T): T => {
    published++
    return body()
  })
  assert.equal(published > 0, true, 'actual final publication suppliers receive the fresh callback')
  assert.equal(cap.identity, ordinary.identity)
  cap.dispose()
  ordinary.dispose()
  f.initial.dispose()
})

test('fenced initial allocation review uses native map contents and refuses component receiver dispatch before calling it', async () => {
  const f = await fixture('fenced-allocation'),
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    mapGet = descriptor(f.maps, 'get'),
    get = f.maps.get,
    every = descriptor(f.scenery.components, 'every')
  let mapCalls = 0,
    arrayCalls = 0,
    cap: any
  try {
    define(f.maps, 'get', {
      configurable: true,
      writable: true,
      value: function (...args: unknown[]) {
        mapCalls++
        return Reflect.apply(get, this, args)
      },
    })
    cap = api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => body())
  } finally {
    if (mapGet) define(f.maps, 'get', mapGet)
    else remove(f.maps, 'get')
  }
  assert.equal(mapCalls, 0, 'the fenced DATA domain uses canonical native Map contents')
  assert.equal(rows(f, cap).length, 2)
  cap.dispose()
  try {
    define(f.scenery.components, 'every', {
      configurable: true,
      writable: true,
      value() {
        arrayCalls++
        return true
      },
    })
    assert.throws(
      () => api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => body()),
      /allocation component dispatch must remain native DATA/,
    )
  } finally {
    if (every) define(f.scenery.components, 'every', every)
    else remove(f.scenery.components, 'every')
  }
  assert.equal(arrayCalls, 0, 'unknown per-component receiver dispatch is never treated as an atomic review')
  const retry = api.captureAuthorityReferenceUniverse({ initial: f.initial }, <T,>(body: () => T): T => body())
  assert.equal(rows(f, retry).length, 2)
  retry.dispose()
  f.initial.dispose()
})

test('fenced initial capture authenticates actual unchanged registration without reading its public registry getter', async () => {
  const f = await fixture('fenced-registration'),
    other = await fixture('fenced-registration-other'),
    registration = f.manager.prepareUnchangedEntityRegistration(),
    foreign = other.manager.prepareUnchangedEntityRegistration(),
    descriptor = Object.getOwnPropertyDescriptor(registration, 'entityRegistry')
  assert.equal(typeof descriptor?.get, 'function', 'the real registration intentionally exposes a getter')
  assert.equal(Object.hasOwn(descriptor!, 'value'), false)
  let suppliers = 0
  const ordinary = f.capture(),
    cap = api.captureAuthorityReferenceUniverse({ initial: f.initial, registration }, <T,>(body: () => T): T => {
      suppliers++
      return body()
    })
  assert.equal(suppliers >= 3, true, 'genuine registration lifetime and allocation suppliers are reviewed')
  assert.equal(cap.identity, ordinary.identity)
  assert.equal(rows(f, cap).length, 2)
  const copied = Object.create(Object.getPrototypeOf(registration), Object.getOwnPropertyDescriptors(registration))
  for (const invalid of [copied, foreign])
    assert.throws(
      () =>
        api.captureAuthorityReferenceUniverse(
          { initial: f.initial, registration: invalid },
          <T,>(body: () => T): T => body(),
        ),
      /Selected registration lifetime was foreign, closed or superseded/,
    )
  cap.dispose()
  ordinary.dispose()
  registration.rollback()
  foreign.rollback()
  f.initial.dispose()
  other.initial.dispose()
})

test('fenced universe readers and member guards never run a public registry iterator or unknown map getter before Source suppliers', async () => {
  const f = await fixture('fenced-read-census'),
    cap = f.capture(),
    member = rows(f, cap)[0],
    descriptor = Object.getOwnPropertyDescriptor,
    define = Object.defineProperty,
    remove = Reflect.deleteProperty,
    apply = Reflect.apply,
    before = descriptor(f.manager.entities, Symbol.iterator),
    entries = Map.prototype.entries,
    next = Object.getPrototypeOf(new Map().entries()).next,
    mapManager = descriptor(f.map, 'entityManager')!,
    x = f.scenery.base.location.x
  let calls = 0,
    mutations = 0,
    repairs = 0,
    getters = 0
  try {
    define(f.manager.entities, Symbol.iterator, {
      configurable: true,
      value: function (this: Map<string, unknown>) {
        const cursor = apply(entries, this, [])
        let index = 0
        return {
          next() {
            calls++
            const result = apply(next, cursor, [])
            if (index++ === 0) {
              mutations++
              f.scenery.base.location.x = x + 1
            } else if (mutations > repairs) {
              repairs++
              f.scenery.base.location.x = x
            }
            return result
          },
          [Symbol.iterator]() {
            return this
          },
        }
      },
    })
    assert.equal(rows(f, cap).length, 2)
    assert.equal(mutations, 1)
    assert.equal(repairs, 1, 'actual legacy registry iterator can mutate and repair within its spread')
    calls = mutations = repairs = 0
    assert.equal(
      api.readAuthorityReferenceUniverse(cap, f.manager, f.manager.entities, <T,>(body: () => T): T => body()).length,
      2,
    )
    assert.equal(calls, 0)
    assert.equal(mutations, 0)
    assert.equal(repairs, 0)
  } finally {
    f.scenery.base.location.x = x
    if (before) define(f.manager.entities, Symbol.iterator, before)
    else remove(f.manager.entities, Symbol.iterator)
  }
  try {
    define(f.map, 'entityManager', {
      configurable: true,
      enumerable: mapManager.enumerable,
      get() {
        getters++
        return f.manager
      },
    })
    assert.throws(() => member.assertCurrent(<T,>(body: () => T): T => body()), /initial capture map manager accessor/)
  } finally {
    define(f.map, 'entityManager', mapManager)
  }
  assert.equal(getters, 0, 'member.assertCurrent(review) uses the same native maps proof before invoking a getter')
  member.assertCurrent(<T,>(body: () => T): T => body())
  cap.dispose()
  f.initial.dispose()
})

// Owned complete miniature startup projections from original-starting-inventory-ecs.test.cts.
function committedStartupFacts(prototypeId: number) {
  // Independently authored complete miniature projections; no retail data.
  const gold = prototypeId === 9076,
    basic = prototypeId - 20,
    current = gold ? 0x60000003 : prototypeId === 8069 ? 0x60000202 : 0x600c0042
  const fields: any = {
    FLAGS: 0x434,
    SPELL_FLAGS: 0,
    ITEM_FLAGS: 0,
    LOCATION: null,
    OFFSET_X: 0,
    OFFSET_Y: 0,
    NAME: gold ? 3200 : 2800,
    DESCRIPTION: basic,
    AC: 0,
    MATERIAL: gold ? 5 : 7,
    SOUND_EFFECT: 0,
    CATEGORY: 1,
    BLOCKING_MASK: 0,
    HP_PTS: 10,
    HP_ADJ: 0,
    HP_DAMAGE: 0,
    ITEM_PARENT: null,
    SCRIPTS_IDX: null,
    ITEM_INV_LOCATION: 0,
    ITEM_WEIGHT: gold ? 1 : prototypeId === 8069 ? 40 : 10,
    ITEM_MAGIC_WEIGHT_ADJ: 0,
    ITEM_WORTH: gold ? 1 : 50,
    ITEM_MANA_STORE: 0,
    ITEM_MAGIC_TECH_COMPLEXITY: 0,
    ITEM_DISCIPLINE: 0,
    ITEM_DESCRIPTION_UNKNOWN: basic,
    ITEM_DESCRIPTION_EFFECTS: basic,
    ITEM_SPELL_MANA_STORE: 0,
    ITEM_AI_ACTION: 0,
    CURRENT_AID: current,
    ITEM_INV_AID: current + 0x1000,
    ITEM_USE_AID_FRAGMENT: gold ? -1 : current + 0x2000,
    ...Object.fromEntries(Array.from({ length: 5 }, (_, slot) => [`ITEM_SPELL_${slot + 1}`, 10000])),
  }
  if (gold) Object.assign(fields, { GOLD_FLAGS: 0, GOLD_QUANTITY: 1 })
  else
    Object.assign(fields, {
      ARMOR_FLAGS: prototypeId === 8069 ? 10 : 2,
      ARMOR_AC_ADJ: 2,
      ARMOR_MAGIC_AC_ADJ: 0,
      ARMOR_SILENT_MOVE_ADJ: 0,
      ARMOR_MAGIC_SILENT_MOVE_ADJ: 0,
      ARMOR_UNARMED_BONUS_DAMAGE: 0,
      ARMOR_MAGIC_RESISTANCE_ADJ_IDX: null,
    })
  const raw: any = {
    Base: {
      type: gold ? 'Gold' : 'Armor',
      prototype: prototypeId,
      offset: [0, 0],
      flags: ['Flat', 'SeeThrough', 'ShootThrough', 'NoBlock'],
      nameIndex: fields.NAME,
      descIndex: basic,
      armorClass: 0,
      material: fields.MATERIAL,
      soundEffect: 0,
      category: 1,
      blockingMask: 0,
      health: { points: 10, adjustment: 0, damage: 0 },
    },
    Item: {
      weight: fields.ITEM_WEIGHT,
      magicWeightAdj: 0,
      worth: fields.ITEM_WORTH,
      manaStore: 0,
      invLocation: 0,
      magicTechComplexity: 0,
      discipline: 0,
      descriptionUnknown: basic,
      descriptionEffects: basic,
      spellManaStore: 0,
      aiAction: 0,
      flags: [],
    },
    Spell: { flags: [] },
    Visual: {
      render: { flags: [], alpha: 255, scale: 100 },
      classes: {
        current: {
          type: 'Item',
          artIdentityVersion: 1,
          rawId: current,
          resourcePath: `Original/item/owned_${prototypeId}`,
          frame: 0,
          stage: 'North',
        },
      },
    },
  }
  raw[gold ? 'Gold' : 'Armor'] = gold
    ? { quantity: 1, flags: [] }
    : {
        flags: prototypeId === 8069 ? ['SizeMedium', 'MaleOnly'] : ['SizeMedium'],
        armorClassAdjustment: 2,
        magicArmorClassAdjustment: 0,
        silentMoveAdjustment: 0,
        magicSilentMoveAdjustment: 0,
        unarmedBonusDamage: 0,
      }
  return {
    prototypeId,
    basicPrototypeId: basic,
    sourceSha256: (gold ? '1' : prototypeId === 8069 ? '2' : '3').repeat(64),
    fields,
    raw,
    inventoryArt: { rawId: fields.ITEM_INV_AID, sourceSha256: '4'.repeat(64), width: 64, height: gold ? 32 : 64 },
  }
}
function committedStartupInputs(permission = 0) {
  const templates = {
    gold: committedStartupFacts(9076),
    clothing: committedStartupFacts(8069),
    fallbackClothing: committedStartupFacts(8130),
  }
  const clothing = (row: any) => ({
    format: 'openarcanum-original-starting-clothing',
    version: 1,
    prototypeId: row.prototypeId,
    basicPrototypeId: row.basicPrototypeId,
    sourceSha256: row.sourceSha256,
    fields: structuredClone(row.fields),
  })
  const content = {
    identity: 'a'.repeat(64),
    sourceProfile: 'owned-ecs-source-fixture',
    actorId: '16086.json',
    backgroundId: 0,
    goldQuantity: 400,
    clothing: clothing(templates.clothing),
    fallbackClothing: clothing(templates.fallbackClothing),
    clothingPermission: permission,
  }
  return { templates, content }
}

async function committedStartupWorld() {
  const input = committedStartupInputs(),
    events = new EventEmitter(),
    documents: any = {
      16086: {
        Base: { type: 'Pc', prototype: 16086, location: [11, 17], offset: [0, 0], flags: [] },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
        Visual: { classes: { current: { type: 'Critter', armor: 'Underwear', weapon: 'Unarmed' } } },
      },
    },
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(key: string) {
          return structuredClone(documents[key])
        },
      },
    })
  for (const template of Object.values(input.templates)) documents[template.prototypeId] = template.raw
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const actor = await manager.newEntity('0', structuredClone(documents[16086]))
  actor.sourcePath = '16086.json'
  const tile: any = { type: 'floor', Pc: { '0': actor } },
    sector = { entities: new Map([['0', actor]]) },
    map: any = {
      id: 'owned-committed-startup',
      world: { events },
      entityManager: manager,
      getTile(x: number, y: number) {
        return x === 11 && y === 17 ? tile : undefined
      },
      getSectorFromLocation(location: any) {
        return location.x === 11 && location.y === 17 ? sector : undefined
      },
    },
    maps = new Map([[map.id, map]])
  actor.map = map
  // Match Server startup order: the immutable initial census precedes genuine
  // startup births; the later same-registry candidate allocates nothing.
  const initial = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player: actor,
      modernInitial: [],
      contentIdentity: 'a'.repeat(64),
    }),
    initialCount = manager.entities.size,
    initializer = new api.OriginalStartingInventory(input.content),
    host = api.createOriginalStartingInventoryEcsHost({ actor, manager, ...input, carryCapacity: 4000 }),
    startup = initializer.prepare(host)
  startup.apply()
  startup.publish()
  const capture = (review?: any, registration?: any) =>
    api.captureAuthorityReferenceUniverse({ initial, ...(registration ? { registration } : {}) }, review)
  return {
    manager,
    actor,
    map,
    maps,
    initial,
    initialCount,
    capture,
    close() {
      initial.dispose()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
    },
  }
}
test('fenced unchanged registration admits genuine startup allocations committed after the initial census', async () => {
  const f = await committedStartupWorld(),
    registry = f.manager.entities,
    registration = f.manager.prepareUnchangedEntityRegistration(),
    ordinary = f.capture()
  let calls = 0,
    cap: any
  try {
    assert.equal(f.initialCount, 1)
    assert.equal(registry.size, 3)
    cap = f.capture(<T,>(body: () => T): T => {
      calls++
      return body()
    }, registration)
    const current = api.readAuthorityReferenceUniverse(cap, f.manager, registry, <T,>(body: () => T): T => body())
    assert.equal(cap.identity, ordinary.identity)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(registration.entities.length, 0)
    assert.deepEqual(current.map((row: any) => row.lineage.kind).sort(), ['controlled', 'startup', 'startup'])
    assert.equal(calls > 0, true)
    for (const row of current) row.assertCurrent(<T,>(body: () => T): T => body())
  } finally {
    cap?.dispose()
    ordinary.dispose()
    registration.rollback()
    f.close()
  }
})
test('fenced committed rows keep real lifecycle lineage and all pinned originals mandatory', async () => {
  const f = await committedStartupWorld(),
    registry = f.manager.entities,
    actor = f.actor,
    originals = [...registry]
  try {
    registry.delete(actor.id)
    assert.throws(() => f.capture(<T,>(body: () => T): T => body()), /initial allocation omitted or replaced/)
  } finally {
    registry.clear()
    for (const [id, entity] of originals) registry.set(id, entity)
  }
  // A genuine registered object with a matching shape still has no startup or
  // lifecycle capability; use the already loaded Gold prototype, not a fake role.
  const later = await f.manager.newEntity('unminted-committed', { Base: { prototype: 9076 } })
  later.sourcePath = 'owned-unminted.json'
  later.map = f.map
  const genuine = f.manager.prepareUnchangedEntityRegistration()
  try {
    assert.throws(
      () => f.capture(<T,>(body: () => T): T => body(), genuine),
      /allocation has no minted lineage capability/,
    )
  } finally {
    genuine.rollback()
    f.close()
  }
})
function committedRawAliasFault(input: unknown): boolean {
  const pending: unknown[] = [input],
    seen = new Set<object>(),
    isProxy = (require('node:util') as typeof import('node:util')).types.isProxy
  for (let at = 0; at < pending.length && at < 64; at++) {
    const value = pending[at]
    if (!value || typeof value !== 'object' || isProxy(value) || seen.has(value)) continue
    seen.add(value)
    const code = Object.getOwnPropertyDescriptor(value, 'code'),
      message = Object.getOwnPropertyDescriptor(value, 'message')
    if (
      code &&
      Object.hasOwn(code, 'value') &&
      code.value === 'UNSUPPORTED_RAW_PLANNING_DATA' &&
      message &&
      Object.hasOwn(message, 'value') &&
      message.value === 'Raw planning DATA: raw DATA edge changed: _prototype'
    )
      return true
    const errors = Object.getOwnPropertyDescriptor(value, 'errors')
    if (errors && Object.hasOwn(errors, 'value') && Array.isArray(errors.value) && !isProxy(errors.value))
      for (let i = 0; i < errors.value.length && i < 8 && pending.length < 64; i++) {
        const row = Object.getOwnPropertyDescriptor(errors.value, String(i))
        if (row && Object.hasOwn(row, 'value')) pending.push(row.value)
      }
  }
  return false
}
test('committed startup metadata closes before a later real allocation supplier can repair component aliases', async () => {
  const f = await committedStartupWorld(),
    gold = [...f.manager.entities.values()].find((entity: any) => entity.base.type === 'Gold') as any,
    alias = Object.getOwnPropertyDescriptor(gold.item, '_prototype')!,
    method = Object.getOwnPropertyDescriptor(api.Entity, 'componentToName')!,
    capture = Object.getOwnPropertyDescriptor(f.manager, 'captureEntityAllocation'),
    actualCapture = f.manager.captureEntityAllocation
  let armed = false,
    mutations = 0,
    repairs = 0
  Object.defineProperty(api.Entity, 'componentToName', {
    ...method,
    value: function (...args: any[]) {
      const value = Reflect.apply(method.value, this, args)
      if (armed && value === 'gold' && !mutations) {
        mutations++
        Object.defineProperty(gold.item, '_prototype', { ...alias, value: Object.create(alias.value) })
      }
      return value
    },
  })
  Object.defineProperty(f.manager, 'captureEntityAllocation', {
    configurable: true,
    writable: true,
    value: function (...args: any[]) {
      if (armed && args[0] === gold && mutations > repairs) {
        repairs++
        Object.defineProperty(gold.item, '_prototype', alias)
      }
      return Reflect.apply(actualCapture, this, args)
    },
  })
  try {
    armed = true
    assert.throws(
      () => f.capture(<T,>(body: () => T): T => body()),
      committedRawAliasFault,
      'actual unsupported Raw _prototype leaf must survive independent-close aggregates',
    )
    assert.equal(mutations, 1)
    assert.equal(repairs, 0, 'the real later Manager allocation supplier cannot repair the earlier component mutation')
  } finally {
    armed = false
    Object.defineProperty(gold.item, '_prototype', alias)
    Object.defineProperty(api.Entity, 'componentToName', method)
    if (capture) Object.defineProperty(f.manager, 'captureEntityAllocation', capture)
    else Reflect.deleteProperty(f.manager, 'captureEntityAllocation')
  }
  const retry = f.capture(<T,>(body: () => T): T => body())
  assert.equal(rows(f, retry).length, 3)
  retry.dispose()
  f.close()
})

test('committed startup owner fences nested name suppliers during capture and published member checks', async () => {
  const f = await committedStartupWorld(),
    gold = [...f.manager.entities.values()].find((entity: any) => entity.base.type === 'Gold') as any,
    part = gold.gold,
    alias = Object.getOwnPropertyDescriptor(part, '_prototype')!,
    method = Object.getOwnPropertyDescriptor(api.Entity, 'componentToName')!,
    limit = Object.getOwnPropertyDescriptor(Error, 'stackTraceLimit')!
  let armed = false,
    mutations = 0,
    repairs = 0,
    published: any
  Object.defineProperty(Error, 'stackTraceLimit', { ...limit, value: 64 })
  Object.defineProperty(api.Entity, 'componentToName', {
    ...method,
    value: function (...args: any[]) {
      const value = Reflect.apply(method.value, this, args)
      if (
        armed &&
        (new Error('owned startup nested-provider observation').stack ?? '').includes('reviewStartupAllocation')
      ) {
        if (value === 'base' && !mutations) {
          mutations++
          Object.defineProperty(part, '_prototype', { ...alias, value: Object.create(alias.value) })
        } else if (mutations > repairs) {
          repairs++
          Object.defineProperty(part, '_prototype', alias)
        }
      }
      return value
    },
  })
  try {
    armed = true
    const ordinary = f.capture()
    ordinary.dispose()
    assert.equal(mutations, 1)
    assert.equal(repairs, 1, 'the genuine ordinary startup validator supplies the real nested mutate/repair control')
    mutations = repairs = 0
    assert.throws(() => f.capture(<T,>(body: () => T): T => body()), committedRawAliasFault)
    assert.equal(mutations, 1)
    assert.equal(repairs, 0, 'the next nested name supplier cannot repair before its defining-owner fresh close')
    armed = false
    Object.defineProperty(part, '_prototype', alias)
    mutations = repairs = 0
    published = f.capture(<T,>(body: () => T): T => body())
    published.publish(<T,>(body: () => T): T => body())
    const member = rows(f, published).find((row: any) => row.entity === gold)
    assert.ok(member)
    armed = true
    assert.throws(() => member.assertCurrent(<T,>(body: () => T): T => body()), committedRawAliasFault)
    assert.equal(mutations, 1)
    assert.equal(repairs, 0, 'a published member independently pins every later alias before its first nested provider')
  } finally {
    armed = false
    Object.defineProperty(part, '_prototype', alias)
    Object.defineProperty(api.Entity, 'componentToName', method)
    Object.defineProperty(Error, 'stackTraceLimit', limit)
    published?.dispose()
  }
  const retry = f.capture(<T,>(body: () => T): T => body())
  assert.equal(rows(f, retry).length, 3)
  retry.dispose()
  f.close()
})

test('allocating Reference factory authenticates changed-empty registration through apply and published native phases', async () => {
  const f = await fixture('registered-empty'),
    review = <T,>(body: () => T): T => body(),
    before = f.manager.entities,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry
  let cap: any
  try {
    assert.notEqual(registry, before)
    assert.equal(api.readManagerNativeRegistrationPhase(f.manager, registration, registry), 'prepared')
    cap = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review)
    assert.equal(api.readAuthorityReferenceUniverse(cap, f.manager, registry, review).length, 2)
    assert.throws(() => api.readAuthorityReferenceUniverse(cap, f.manager, registry), /fresh supplier scope/)
    registration.preflight()
    registration.apply()
    assert.equal(api.readManagerNativeRegistrationPhase(f.manager, registration, registry), 'applied')
    assert.equal(
      api.readAuthorityReferenceUniverse(cap, f.manager, registry, review).every((row: any) => row.active),
      true,
    )
    registration.publish()
    assert.equal(api.readManagerNativeRegistrationPhase(f.manager, registration, registry), 'published')
    cap.publish(review)
    assert.equal(api.readAuthorityReferenceUniverse(cap, f.manager, registry).length, 2)
    assert.throws(() => registration.rollback(), /Published staged registration/)
  } finally {
    cap?.dispose()
    f.initial.dispose()
  }
})
test('native registration distinguishes completed rollback from abandoned preparation without adopting public maps', async () => {
  const f = await fixture('registered-rollback'),
    review = <T,>(body: () => T): T => body(),
    before = f.manager.entities,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    cap = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review)
  try {
    api.assertManagerNativeRegistrationEntity(f.manager, registration, registry, f.player)
    const descriptor = Object.getOwnPropertyDescriptor(f.manager, 'entities')!
    try {
      Object.defineProperty(f.manager, 'entities', { ...descriptor, value: new Map(before) })
      assert.throws(
        () => api.readManagerNativeRegistrationPhase(f.manager, registration, registry),
        /phase or registry changed/,
      )
    } finally {
      Object.defineProperty(f.manager, 'entities', descriptor)
    }
    registration.apply()
    registration.rollback()
    const completed = api.readManagerNativeRegistration(f.manager, registration, registry)
    assert.equal(completed.phase, 'finished')
    assert.equal(completed.completion, 'rolled-back')
    assert.equal(completed.beforeRegistry, before)
    assert.equal(f.manager.entities, before)
    assert.equal(api.readAuthorityReferenceUniverse(cap, f.manager, registry, review).length, 2)
    const abandoned = f.manager.prepareStagedEntities([])
    abandoned.rollback()
    assert.equal(
      api.readManagerNativeRegistration(f.manager, abandoned, abandoned.entityRegistry).completion,
      'abandoned',
    )
  } finally {
    cap.dispose()
    f.initial.dispose()
  }
})
test('allocating Reference factory refuses unchanged copied foreign and unminted staged lineage', async () => {
  const f = await fixture('registered-refusals'),
    other = await fixture('registered-foreign'),
    review = <T,>(body: () => T): T => body(),
    unchanged = f.manager.prepareUnchangedEntityRegistration(),
    foreign = other.manager.prepareStagedEntities([])
  try {
    assert.throws(
      () => api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration: unchanged }, review),
      /DATA|changed native registration/,
    )
    assert.throws(
      () => api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration: foreign }, review),
      /Unminted native registration/,
    )
    const raw = structuredClone(f.documents[1000]),
      allocation = f.manager.stageEntity('registered-unclassified', raw),
      entity = allocation.entity
    entity.sourcePath = 'owned/unclassified.json'
    entity.map = f.map
    const registration = f.manager.prepareStagedEntities([allocation]),
      registry = registration.entityRegistry,
      original = f.manager.captureEntityAllocation
    let stagedLeaseCalls = 0
    try {
      const copied = { ...registration }
      assert.throws(
        () => api.readManagerNativeRegistrationPhase(f.manager, copied, registry),
        /Unminted native registration/,
      )
      api.assertManagerNativeRegistrationEntity(f.manager, registration, registry, entity)
      let traps = 0
      const proxy = new Proxy(entity, {
        get() {
          traps++
          throw Error('unexpected entity trap')
        },
        getOwnPropertyDescriptor() {
          traps++
          throw Error('unexpected descriptor trap')
        },
        getPrototypeOf() {
          traps++
          throw Error('unexpected prototype trap')
        },
      })
      assert.throws(
        () => api.assertManagerNativeRegistrationEntity(f.manager, registration, registry, proxy),
        /entity membership changed/,
      )
      assert.equal(traps, 0)
      f.manager.captureEntityAllocation = function (value: any) {
        if (value === entity) stagedLeaseCalls++
        return Reflect.apply(original, this, [value])
      }
      assert.throws(
        () => api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review),
        /no minted lineage capability/,
      )
      assert.equal(stagedLeaseCalls, 0, 'a staged allocation never receives a fabricated registered lease')
    } finally {
      f.manager.captureEntityAllocation = original
      registration.rollback()
      allocation.dispose()
    }
  } finally {
    unchanged.rollback()
    foreign.rollback()
    f.initial.dispose()
    other.initial.dispose()
  }
})
test('native registration phase and selected membership do not dispatch mutable collection methods', async () => {
  const f = await fixture('registered-native-methods'),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    weakGet = WeakMap.prototype.get,
    mapGet = Map.prototype.get,
    freeze = Object.freeze
  let calls = 0,
    phase: unknown
  try {
    WeakMap.prototype.get = function () {
      calls++
      throw Error('mutable WeakMap get')
    } as typeof weakGet
    Map.prototype.get = function () {
      calls++
      throw Error('mutable Map get')
    } as typeof mapGet
    Object.freeze = function () {
      calls++
      throw Error('mutable freeze')
    } as typeof freeze
    phase = api.readManagerNativeRegistrationPhase(f.manager, registration, registry)
    api.assertManagerNativeRegistrationEntity(f.manager, registration, registry, f.player)
  } finally {
    WeakMap.prototype.get = weakGet
    Map.prototype.get = mapGet
    Object.freeze = freeze
  }
  assert.equal(phase, 'prepared')
  assert.equal(calls, 0)
  registration.rollback()
  f.initial.dispose()
})

test('allocating publication retires transient registration after genuine startup leases are minted', async () => {
  const f = await committedStartupWorld(),
    review = <T,>(body: () => T): T => body(),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry
  let cap: any
  try {
    cap = api.captureAuthorityRegisteredReferenceUniverse({ initial: f.initial, registration }, review)
    const before = api
      .readAuthorityReferenceUniverse(cap, f.manager, registry, review)
      .map((row: any) => [row.key, row.lineage.kind])
    assert.equal(
      before.some((row: any) => row[1] === 'startup'),
      true,
    )
    api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review)
    registration.apply()
    registration.publish()
    cap.publish(review)
    const after = api.readAuthorityReferenceUniverse(cap, f.manager, registry)
    assert.deepEqual(
      after.map((row: any) => [row.key, row.lineage.kind]),
      before,
    )
    for (const row of after) row.assertCurrent()
  } finally {
    cap?.dispose()
    f.close()
  }
})
test('native registration preflight executes actual semantic checks and refuses mutable dispatch before hooks', async () => {
  const f = await fixture('native-preflight'),
    review = <T,>(body: () => T): T => body(),
    allocation = f.manager.stageEntity('native-preflight-stage', structuredClone(f.documents[1000])),
    entity = allocation.entity
  entity.map = f.map
  entity.sourcePath = 'owned/native-preflight-stage.json'
  const registration = f.manager.prepareStagedEntities([allocation]),
    registry = registration.entityRegistry
  let leaked: (() => void) | undefined,
    calls = 0
  try {
    api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, <T,>(body: () => T): T => {
      calls++
      leaked = body
      return body()
    })
    assert.equal(calls, 1)
    assert.throws(() => leaked!(), /exactly once synchronously/)
    const token = entity.components[0],
      descriptor = Object.getOwnPropertyDescriptor(token, 'componentName'),
      nativeName = token.componentName
    let getters = 0
    assert.equal(descriptor?.configurable !== false, true)
    try {
      Object.defineProperty(token, 'componentName', {
        configurable: true,
        get() {
          getters++
          return nativeName
        },
      })
      assert.throws(
        () => api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review),
        /component-name requires DATA/,
      )
      assert.equal(getters, 0)
    } finally {
      if (descriptor) Object.defineProperty(token, 'componentName', descriptor)
      else delete token.componentName
    }
    const map = f.manager.prototypes,
      get = Object.getOwnPropertyDescriptor(map, 'get')
    let providers = 0
    try {
      Object.defineProperty(map, 'get', {
        configurable: true,
        value() {
          providers++
          throw Error('mutable canonical get')
        },
      })
      assert.throws(
        () => api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review),
        /Map dispatch changed/,
      )
      assert.equal(providers, 0)
    } finally {
      if (get) Object.defineProperty(map, 'get', get)
      else delete map.get
    }
    api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review)
    const tags = entity.tags
    tags.push('invalid-stage-tag')
    assert.throws(
      () => api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review),
      /Staged entity identity was superseded/,
    )
    tags.pop()
    api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review)
  } finally {
    registration.rollback()
    allocation.dispose()
    f.initial.dispose()
  }
})

test('native registration preflight rejects Array iterator next and close hooks before dispatch', async () => {
  const f = await fixture('native-preflight-iterator'),
    review = <T,>(body: () => T): T => body(),
    allocation = f.manager.stageEntity('native-iterator-stage', structuredClone(f.documents[1000])),
    entity = allocation.entity
  entity.map = f.map
  entity.sourcePath = 'owned/native-iterator-stage.json'
  const registration = f.manager.prepareStagedEntities([allocation]),
    registry = registration.entityRegistry,
    prototype = Object.getPrototypeOf([][Symbol.iterator]()),
    next = Object.getOwnPropertyDescriptor(prototype, 'next')!,
    closing = Object.getOwnPropertyDescriptor(prototype, 'return')
  let hooks = 0,
    control = 0,
    observed = 0,
    fault: unknown,
    getters = 0
  try {
    api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review)
    Object.defineProperty(prototype, 'next', {
      ...next,
      value: function (...args: unknown[]) {
        hooks++
        return Reflect.apply(next.value, this, args)
      },
    })
    try {
      registration.preflight()
      control = hooks
      hooks = 0
      try {
        api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review)
      } catch (error) {
        fault = error
      }
      observed = hooks
    } finally {
      Object.defineProperty(prototype, 'next', next)
    }
    assert.equal(control > 0, true, 'the genuine original registration executes the active iterator hook')
    assert.match((fault as Error).message, /Native registration intrinsic dispatch changed/)
    assert.equal(observed, 0)
    fault = undefined
    try {
      Object.defineProperty(prototype, 'return', {
        configurable: true,
        get() {
          getters++
          return undefined
        },
      })
      try {
        api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review)
      } catch (error) {
        fault = error
      }
    } finally {
      if (closing) Object.defineProperty(prototype, 'return', closing)
      else delete prototype.return
    }
    assert.match((fault as Error).message, /member accessor is unsupported/)
    assert.equal(getters, 0)
    api.reviewManagerNativeRegistrationPreflight(f.manager, registration, registry, review)
  } finally {
    Object.defineProperty(prototype, 'next', next)
    if (closing) Object.defineProperty(prototype, 'return', closing)
    else delete prototype.return
    registration.rollback()
    allocation.dispose()
    f.initial.dispose()
  }
})
