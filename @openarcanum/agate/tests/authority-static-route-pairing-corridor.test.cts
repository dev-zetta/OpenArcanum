// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Source/Editor read-scope corridor and adversarial provider regressions.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcRouteWorld } =
  require('./fixtures/original-npc-route-world.cts') as import('./fixtures/original-npc-route-world.cts').OriginalNpcRouteWorldFixtures
const { createAuthoritySourceGroundWorld } =
  require('./fixtures/authority-source-ground-world.cts') as import('./fixtures/authority-source-ground-world.cts').OwnedAuthoritySourceGroundWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export * from './server/authority/AuthoritySourceGroundOrder'",
        "export * from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityRawPlanningData'",
        "export * from './shared/entity/Manager'",
        "export {default as Prototype} from './shared/entity/Prototype'",
        "export * from './server/authority/OriginalFollowerWorld'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export {authoritySpellRayAllows} from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {readAuthorityOriginalCurrentAid,peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {preparePartyPlacement} from './server/authority/AuthorityPartyPlacement'",
        "export {readAuthorityResourceRevision} from './server/authority/AuthorityResources'",
        "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {default as Aid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as Campaign} from './server/authority/OriginalCampaignState'",
        "export * from './server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
        "export {default as Resources, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
        "export {default as Social} from './server/authority/OriginalConversationState'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as ScriptEngine} from './shared/scripting/ScriptEngine'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression, LEVEL_EXPERIENCE} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground} from './server/authority/AuthoritySourceGroundOrder'",
        "export * from './server/authority/OriginalGroundSources'",
        "export * from './server/authority/OriginalGroundReferences'",
        "export * from './server/authority/OriginalRuntimeReferences'",
        "export * from './server/authority/OriginalSourceHistory'",
        "export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld'",
        "export {default as Doors} from './server/authority/DoorInteractions'",
        "export {default as ObjectLights} from './server/authority/AuthorityObjectLights'",
        "export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'",
        "export * from './server/authority/OriginalObjectLightContent'",
        "export {default as EyeCandyPool} from './server/authority/AuthorityEyeCandyPool'",
        "export {loadOriginalSpellEyeCandyContent, readOriginalSpellEyeCandyNativeFacts} from './server/authority/OriginalSpellEyeCandyContent'",
        "export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit'",
        "export {originalCurrentAidRotation, originalCurrentAidCritterRace} from './shared/entity/OriginalCurrentAid'",
        "export * from '@openarcanum/original-formats/art/OriginalEyeCandyArt'",
        "export * as formats from '@openarcanum/original-formats'",
        "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
        "export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'",
        "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export * as social from './server/dialogue/OriginalSocialCatalog'",
        "export {default as RouteWorld} from './server/authority/AuthorityOriginalNpcRouteWorld'",
        "export {default as PortalActions} from './server/authority/OriginalPortalActions'",
        "export {default as GameMap} from './shared/map/GameMap'",
        "export {default as Sector} from './shared/map/Sector'",
        "export * from './server/authority/AuthorityEditorSpatialOrder'",
        "export * from './server/authority/AuthorityInitialSpatialOrder'",
        "export * from './server/authority/AuthorityStaticReferenceQueries'",
        "export {default as StaticQueries} from './server/authority/AuthorityStaticReferenceQueries'",
        "export * from './server/authority/OriginalItemBirthTerrain'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-npc-motion-tests.ts',
      loader: 'ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const apply = Reflect.apply,
  define = Object.defineProperty,
  getDescriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  nativeWeakGet = WeakMap.prototype.get,
  nativeWeakSet = WeakMap.prototype.set
function restore(target: object, key: PropertyKey, d: PropertyDescriptor | undefined) {
  if (d) define(target, key, d)
  else Reflect.deleteProperty(target, key)
}
function leaves(error: unknown): any[] {
  const result: any[] = [],
    visit = (value: unknown, depth: number) => {
      if (result.length > 16 || depth > 4 || !value || typeof value !== 'object') return
      const field = (key: PropertyKey) => {
          const d = getDescriptor(value, key)
          return d && hasOwn(d, 'value') ? d.value : undefined
        },
        nested = field('errors')
      if (Array.isArray(nested)) {
        for (let i = 0; i < nested.length && i < 16; i++) visit(nested[i], depth + 1)
      } else result.push({ value, code: field('code'), message: field('message') })
    }
  visit(error, 0)
  return result
}
function rawFailure(error: unknown) {
  return leaves(error).some(row => row.code === 'UNSUPPORTED_RAW_PLANNING_DATA')
}
async function sourceWorld(t: import('node:test').TestContext) {
  const f = await createAuthoritySourceGroundWorld(api, {}, ['Generic'], { Generic: [140, 280] })
  t.after(() => f.close())
  return { ...f, order: f.boot(), actor: f.modern.find((row: any) => row.base.type === 'Generic') }
}
async function editorWorld(t: import('node:test').TestContext) {
  const f = await createOriginalNpcRouteWorld(t, api, { deferBackend: true, sourcePool: false, routeObjects: true })
  return { ...f, actor: f.lukan }
}
function open(f: any) {
  const queries = new api.StaticQueries({ references: f.references, order: f.order, currentMap: () => f.map.id }),
    scope = api.captureAuthorityStaticReferenceRouteScope(queries)
  return { queries, scope }
}
function close(q: any) {
  api.disposeAuthorityStaticReferenceRouteScope(q.queries, q.scope)
  q.queries.dispose()
}
function stats(q: any) {
  return api.readAuthorityStaticReferenceRoutePairingDiagnostics(q.queries)
}
function assertScope(q: any) {
  api.assertAuthorityStaticReferenceRouteScope(q.queries, q.scope)
}
function repairRevision(f: any, mutated: () => boolean, repair: () => void) {
  const d = getDescriptor(f.references, 'allocationRevision'),
    native = f.references.allocationRevision
  let repairs = 0
  define(f.references, 'allocationRevision', {
    configurable: true,
    writable: true,
    value: function (this: any) {
      const result = apply(native, this, [])
      if (mutated()) {
        repairs++
        repair()
      }
      return result
    },
  })
  return { count: () => repairs, restore: () => restore(f.references, 'allocationRevision', d) }
}

test('genuine Source Route pairing shares only a successful metadata close and still observes Source disposal', async t => {
  const f = await sourceWorld(t),
    q = open(f)
  try {
    const before = stats(q)
    assertScope(q)
    const after = stats(q)
    assert.equal(after.shared, before.shared + 1, 'the positive case must reach the actual shared corridor')
    assert.equal(after.fallback, before.fallback)
    assert.equal(Object.isFrozen(after), true)
    assert.equal(
      Object.values(after).every(value => typeof value === 'number'),
      true,
    )
    let traps = 0
    const fake = new Proxy(
      {},
      {
        get() {
          traps++
          throw Error('unreached fake diagnostic property')
        },
      },
    )
    assert.throws(() => api.readAuthorityStaticReferenceRoutePairingDiagnostics(fake), /private|class|member|brand/i)
    assert.equal(traps, 0)
    assert.throws(() => api.assertAuthorityStaticReferenceRouteScope(q.queries, { ...q.scope }), /foreign|forged/)
    const foreign = open(f)
    try {
      assert.throws(() => api.assertAuthorityStaticReferenceRouteScope(q.queries, foreign.scope), /foreign|forged/)
      assertScope(foreign)
    } finally {
      close(foreign)
    }
    f.history.dispose()
    assert.throws(
      () => assertScope(q),
      (error: unknown) =>
        leaves(error).some(
          row => row.code === 'UNSUPPORTED_ORIGINAL_SOURCE_HISTORY' && /disposed history/.test(row.message),
        ),
    )
    assert.equal(stats(q).fallback, after.fallback + 1, 'revoked Source lifetime cannot reuse the successful path')
  } finally {
    close(q)
  }
})

test('genuine Editor Route pairing shares the actual acquisition check and refuses its disposed Editor owner', async t => {
  const f = await editorWorld(t),
    q = open(f)
  try {
    const before = stats(q)
    assertScope(q)
    const after = stats(q)
    assert.equal(after.shared, before.shared + 1)
    assert.equal(after.fallback, before.fallback)
    const world = f.map.world,
      manager = getDescriptor(world, 'entityManager')!,
      getter = getDescriptor(api.GameMap.prototype, 'entityManager')!
    let getters = 0
    try {
      define(world, 'entityManager', {
        configurable: true,
        get() {
          getters++
          return manager.value
        },
      })
      assert.throws(() => assertScope(q), rawFailure)
      assert.equal(getters, 0, 'the genuine manager getter receiver DATA is fenced before invocation')
    } finally {
      define(world, 'entityManager', manager)
    }
    try {
      define(api.GameMap.prototype, 'entityManager', {
        ...getter,
        get() {
          getters++
          return apply(getter.get!, this, [])
        },
      })
      assert.throws(() => assertScope(q), rawFailure)
      assert.equal(getters, 0, 'the actual GameMap getter identity remains a fresh physical dependency')
    } finally {
      define(api.GameMap.prototype, 'entityManager', getter)
    }
    assertScope(q)
    f.editor.dispose()
    assert.throws(
      () => assertScope(q),
      (error: unknown) =>
        leaves(error).some(
          row => row.code === 'UNSUPPORTED_EDITOR_SPATIAL_ORDER' && /disposed editor/.test(row.message),
        ),
    )
    assert.equal(stats(q).fallback, after.fallback + 1)
  } finally {
    close(q)
  }
})

test('constructor-captured public pairing override retains the old close after its prototype is restored', async t => {
  const f = await sourceWorld(t),
    method = getDescriptor(api.Ground.prototype, 'assertReferences')!,
    native = method.value,
    x = f.actor.base.location.x
  let armed = false,
    mutations = 0
  define(api.Ground.prototype, 'assertReferences', {
    ...method,
    value: function (this: any, ...args: any[]) {
      const result = apply(native, this, args)
      if (armed && this === f.order && mutations === 0) {
        mutations++
        f.actor.base.location.x = x + 1
      }
      return result
    },
  })
  let q: any
  try {
    q = open(f)
  } finally {
    define(api.Ground.prototype, 'assertReferences', method)
  }
  const revision = repairRevision(
    f,
    () => mutations > 0,
    () => {
      f.actor.base.location.x = x
    },
  )
  try {
    armed = true
    const before = stats(q)
    assert.throws(() => assertScope(q), rawFailure)
    assert.equal(mutations, 1)
    assert.equal(revision.count(), 0, 'allocation provider cannot repair a prior pairing mutation')
    assert.equal(stats(q).shared, before.shared)
    assert.equal(stats(q).fallback, before.fallback + 1)
  } finally {
    armed = false
    f.actor.base.location.x = x
    revision.restore()
    close(q)
  }
})

test('ambient Reflect and JSON hooks retain mutation-before-repair fences on the genuine pairing call', async t => {
  const f = await sourceWorld(t),
    q = open(f),
    x = f.actor.base.location.x,
    pairing = api.Ground.prototype.assertReferences,
    region = f.map.loadedSectorRegion
  try {
    for (const kind of ['reflect', 'json', 'json-global']) {
      let mutations = 0,
        jsonReads = 0
      const revision = repairRevision(
          f,
          () => mutations > 0,
          () => {
            f.actor.base.location.x = x
          },
        ),
        before = stats(q),
        reflect = getDescriptor(Reflect, 'apply')!,
        toJSON = getDescriptor(Object.prototype, 'toJSON'),
        json = getDescriptor(globalThis, 'JSON')!,
        nativeJSON = JSON
      try {
        if (kind === 'reflect')
          define(Reflect, 'apply', {
            ...reflect,
            value: function (fn: Function, receiver: unknown, args: unknown[]) {
              const result = apply(fn, receiver, args)
              if (fn === pairing && receiver === f.order && mutations === 0) {
                mutations++
                f.actor.base.location.x = x + 1
              }
              return result
            },
          })
        else if (kind === 'json')
          define(Object.prototype, 'toJSON', {
            configurable: true,
            value: function (this: unknown) {
              if (this === region && mutations === 0) {
                mutations++
                f.actor.base.location.x = x + 1
              }
              return this
            },
          })
        else
          define(globalThis, 'JSON', {
            configurable: true,
            get() {
              jsonReads++
              if (mutations === 0) {
                mutations++
                f.actor.base.location.x = x + 1
              }
              return nativeJSON
            },
          })
        assert.throws(() => assertScope(q), rawFailure)
        assert.equal(mutations, 1, kind + ' actual provider reached')
        assert.equal(revision.count(), 0, kind + ' closing proof runs before repair')
        assert.equal(stats(q).shared, before.shared)
        assert.equal(stats(q).fallback, before.fallback + 1)
        if (kind === 'json-global')
          assert.equal(
            jsonReads,
            f.maps.size,
            'preflight never invokes the global getter; only actual metadata JSON reads do',
          )
      } finally {
        define(Reflect, 'apply', reflect)
        restore(Object.prototype, 'toJSON', toJSON)
        define(globalThis, 'JSON', json)
        f.actor.base.location.x = x
        revision.restore()
      }
      assertScope(q)
    }
  } finally {
    close(q)
  }
})

test('Source private WeakMap receiver overrides remain observed rather than approved by native metadata inspection', async t => {
  const f = await sourceWorld(t),
    q = open(f),
    x = f.actor.base.location.x,
    prototypeGet = getDescriptor(WeakMap.prototype, 'get')!
  let table: any, binding: any
  define(WeakMap.prototype, 'get', {
    ...prototypeGet,
    value: function (this: WeakMap<object, unknown>, key: object) {
      const result = apply(nativeWeakGet, this, [key])
      if (key === f.history && result && typeof result === 'object' && getDescriptor(result, 'sources')) {
        table = this
        binding = result
      }
      return result
    },
  })
  try {
    api.readOriginalSourceHistory(f.history, f.initialRows, f.manager)
  } finally {
    define(WeakMap.prototype, 'get', prototypeGet)
  }
  assert.equal(table instanceof WeakMap, true, 'positive control reaches the actual History binding receiver')
  const prototype = Object.getPrototypeOf(table),
    bridge = Object.create(prototype),
    nativeBefore = stats(q)
  define(bridge, 'get', { configurable: true, value: nativeWeakGet })
  Object.setPrototypeOf(table, bridge)
  try {
    assertScope(q)
    assert.equal(
      stats(q).shared,
      nativeBefore.shared + 1,
      'a fully inspected ordinary DATA path to the exact native method remains callback-free',
    )
    assert.equal(stats(q).fallback, nativeBefore.fallback)
  } finally {
    Object.setPrototypeOf(table, prototype)
  }
  try {
    for (const kind of ['own-get', 'weak-deref', 'binding-accessor']) {
      let mutations = 0
      const ownGet = getDescriptor(table, 'get'),
        owner = getDescriptor(binding, 'manager')!,
        deref = getDescriptor(owner.value, 'deref'),
        nativeDeref = WeakRef.prototype.deref,
        revision = repairRevision(
          f,
          () => mutations > 0,
          () => {
            f.actor.base.location.x = x
          },
        ),
        before = stats(q),
        mutate = () => {
          if (mutations === 0) {
            mutations++
            f.actor.base.location.x = x + 1
          }
        }
      try {
        if (kind === 'own-get')
          define(table, 'get', {
            configurable: true,
            value: function (this: WeakMap<object, unknown>, key: object) {
              const result = apply(nativeWeakGet, this, [key])
              if (key === f.history) mutate()
              return result
            },
          })
        else if (kind === 'weak-deref')
          define(owner.value, 'deref', {
            configurable: true,
            value: function (this: WeakRef<object>) {
              const result = apply(nativeDeref, this, [])
              mutate()
              return result
            },
          })
        else
          define(binding, 'manager', {
            configurable: true,
            get() {
              mutate()
              return owner.value
            },
          })
        assert.throws(() => assertScope(q), rawFailure)
        assert.equal(mutations, 1, kind + ' actual provider reached once')
        assert.equal(revision.count(), 0)
        assert.equal(stats(q).shared, before.shared)
        assert.equal(stats(q).fallback, before.fallback + 1)
      } finally {
        restore(table, 'get', ownGet)
        define(binding, 'manager', owner)
        restore(owner.value, 'deref', deref)
        f.actor.base.location.x = x
        revision.restore()
      }
      assertScope(q)
    }
  } finally {
    close(q)
  }
})

test('escaped Static currentMap receivers cannot authenticate replaced pairing callbacks or hide preflight getter mutations', async t => {
  const f = await sourceWorld(t),
    x = f.actor.base.location.x
  let escaped: any
  const queries = new api.StaticQueries({
      references: f.references,
      order: f.order,
      currentMap: function (this: any) {
        escaped = this
        return f.map.id
      },
    }),
    q = { queries, scope: api.captureAuthorityStaticReferenceRouteScope(queries) }
  try {
    api.queryAuthorityStaticReferenceRouteScopeRows(queries, q.scope, { low: 258, high: 131 }, 4)
    assert.equal(!!escaped, true, 'a real map selector receives its actual Scope receiver')
    for (const kind of ['callback', 'order-getter']) {
      let mutations = 0,
        reads = 0
      const callback = getDescriptor(escaped, 'assertOrderReferences')!,
        order = getDescriptor(escaped, 'order')!,
        before = stats(q),
        revision = repairRevision(
          f,
          () => mutations > 0,
          () => {
            f.actor.base.location.x = x
          },
        )
      try {
        if (kind === 'callback')
          define(escaped, 'assertOrderReferences', {
            ...callback,
            value: function (this: any, ...args: any[]) {
              const result = apply(callback.value, this, args)
              mutations++
              f.actor.base.location.x = x + 1
              return result
            },
          })
        else
          define(escaped, 'order', {
            configurable: true,
            get() {
              if (++reads === 2) {
                mutations++
                f.actor.base.location.x = x + 1
              }
              return order.value
            },
          })
        assert.throws(() => assertScope(q), rawFailure)
        assert.equal(mutations, 1)
        assert.equal(revision.count(), 0)
        assert.equal(stats(q).shared, before.shared)
        assert.equal(stats(q).fallback, before.fallback + 1)
        if (kind === 'order-getter')
          assert.equal(
            reads,
            2,
            'only the original opening/closing reads reach the getter; eligibility inspects DATA descriptors',
          )
      } finally {
        define(escaped, 'assertOrderReferences', callback)
        define(escaped, 'order', order)
        f.actor.base.location.x = x
        revision.restore()
      }
      assertScope(q)
    }
  } finally {
    close(q)
  }
})

test('escaped Ground manager getters cannot self-restore during opening and renew shared-close eligibility', async t => {
  const f = await sourceWorld(t)
  let escaped: any
  const order = f.boot({
    sourceOffset: function (this: any) {
      escaped = this
      return null
    },
  })
  order.queryLoadedRows({ mapId: f.map.id, location: [131, 258] }, 0x1800c, 3)
  assert.equal(
    !!escaped && getDescriptor(escaped, 'manager')?.value === f.manager,
    true,
    'the actual offset provider receives its Ground Scope',
  )
  const q = open({ ...f, order }),
    manager = getDescriptor(escaped, 'manager')!,
    x = f.actor.base.location.x
  let mutations = 0
  const revision = repairRevision(
    f,
    () => mutations > 0,
    () => {
      f.actor.base.location.x = x
    },
  )
  try {
    assertScope(q)
    const before = stats(q)
    define(escaped, 'manager', {
      configurable: true,
      get() {
        mutations++
        define(escaped, 'manager', manager)
        f.actor.base.location.x = x + 1
        return manager.value
      },
    })
    assert.throws(() => assertScope(q), rawFailure)
    assert.equal(mutations, 1)
    assert.equal(revision.count(), 0, 'the retained middle close catches drift introduced after opening Raw')
    assert.equal(stats(q).shared, before.shared)
    assert.equal(
      stats(q).fallback,
      before.fallback + 1,
      'eligibility was latched before the getter could restore itself to DATA',
    )
  } finally {
    define(escaped, 'manager', manager)
    f.actor.base.location.x = x
    revision.restore()
    close(q)
  }
})

test('Editor Manager private WeakMap and Proxy records fall back before an actual acquisition provider can repair its mutation', async t => {
  const f = await editorWorld(t),
    q = open(f),
    x = f.actor.base.location.x,
    prototypeGet = getDescriptor(WeakMap.prototype, 'get')!
  let acquisition: any, recorder: any, table: any, record: any
  define(WeakMap.prototype, 'get', {
    ...prototypeGet,
    value: function (this: WeakMap<object, unknown>, key: object) {
      const result = apply(nativeWeakGet, this, [key])
      if (key === f.editor && result && typeof result === 'object') {
        acquisition = getDescriptor(result, 'acquisition')?.value
        recorder = getDescriptor(result, 'recorder')?.value
      }
      if (
        acquisition &&
        key === acquisition &&
        result &&
        typeof result === 'object' &&
        getDescriptor(result, 'recorder')?.value === recorder
      ) {
        table = this
        record = result
      }
      return result
    },
  })
  try {
    api.readAuthorityEditorSpatialOrder(f.editor, f.initialRows, f.manager)
  } finally {
    define(WeakMap.prototype, 'get', prototypeGet)
  }
  assert.equal(table instanceof WeakMap, true, 'positive control reaches the real Manager acquisition receiver')
  assert.equal(!!record, true)
  try {
    for (const kind of ['own-get', 'proxy-record']) {
      let mutations = 0,
        proxyTraps = 0
      const ownGet = getDescriptor(table, 'get'),
        revision = repairRevision(
          f,
          () => mutations > 0,
          () => {
            f.actor.base.location.x = x
          },
        ),
        before = stats(q)
      try {
        if (kind === 'own-get')
          define(table, 'get', {
            configurable: true,
            value: function (this: WeakMap<object, unknown>, key: object) {
              const result = apply(nativeWeakGet, this, [key])
              if (key === acquisition && mutations === 0) {
                mutations++
                f.actor.base.location.x = x + 1
              }
              return result
            },
          })
        else
          apply(nativeWeakSet, table, [
            acquisition,
            new Proxy(record, {
              get(target, key, receiver) {
                proxyTraps++
                if (key === 'phase' && mutations === 0) {
                  mutations++
                  f.actor.base.location.x = x + 1
                }
                return Reflect.get(target, key, receiver)
              },
              getOwnPropertyDescriptor() {
                throw Error('preflight must not inspect Proxy record descriptors')
              },
            }),
          ])
        assert.throws(() => assertScope(q), rawFailure)
        assert.equal(mutations, 1)
        assert.equal(revision.count(), 0)
        assert.equal(stats(q).shared, before.shared)
        assert.equal(stats(q).fallback, before.fallback + 1)
        if (kind === 'proxy-record')
          assert.equal(proxyTraps, 2, 'only the actual legacy phase/recorder reads may reach Proxy traps')
      } finally {
        restore(table, 'get', ownGet)
        apply(nativeWeakSet, table, [acquisition, record])
        f.actor.base.location.x = x
        revision.restore()
      }
      assertScope(q)
    }
  } finally {
    close(q)
  }
})

test('fresh headless systems and geometry checks precede revision repair while genuine metadata errors retain their close', async t => {
  const f = await sourceWorld(t),
    q = open(f),
    options = f.manager.gameEngine.options,
    headless = getDescriptor(options, 'headless')!,
    width = getDescriptor(f.map, 'width')!,
    systemKey = Symbol('owned invalid system')
  try {
    for (const kind of ['headless', 'systems', 'geometry']) {
      let repairs = 0
      const before = stats(q),
        revision = getDescriptor(f.references, 'allocationRevision'),
        native = f.references.allocationRevision
      define(f.references, 'allocationRevision', {
        configurable: true,
        value: function (this: any) {
          const result = apply(native, this, [])
          repairs++
          define(options, 'headless', headless)
          f.manager.systems.delete(systemKey)
          define(f.map, 'width', width)
          return result
        },
      })
      try {
        if (kind === 'headless') define(options, 'headless', { ...headless, value: false })
        else if (kind === 'systems') f.manager.systems.set(systemKey, {})
        else define(f.map, 'width', { ...width, value: width.value + 1 })
        assert.throws(
          () => assertScope(q),
          (error: unknown) =>
            kind === 'geometry'
              ? rawFailure(error)
              : leaves(error).some(
                  row =>
                    row.code === 'UNSUPPORTED_SOURCE_GROUND_ORDER' &&
                    /world geometry or allocation changed/.test(row.message),
                ),
        )
        assert.equal(repairs, 0, kind + ' cannot reach later repair')
        if (kind !== 'geometry')
          assert.equal(
            stats(q).faults,
            before.faults + 1,
            'known successful-call topology still executes and rejects fresh semantic values',
          )
      } finally {
        define(options, 'headless', headless)
        f.manager.systems.delete(systemKey)
        define(f.map, 'width', width)
        restore(f.references, 'allocationRevision', revision)
      }
      assertScope(q)
    }
  } finally {
    close(q)
  }
})

test('a genuine metadata error still attempts both physical and Static lifetime closes after its constructor disposes the scope', async t => {
  const f = await sourceWorld(t),
    q = open(f),
    options = f.manager.gameEngine.options,
    headless = getDescriptor(options, 'headless')!,
    x = f.actor.base.location.x,
    errorDescriptor = getDescriptor(globalThis, 'Error')!,
    nativeError = Error
  let injected = 0,
    primary: Error | undefined
  const replacement = function (this: unknown, message?: string) {
    const result = new nativeError(message)
    if (injected === 0 && message === 'Authority source ground order: world geometry or allocation changed') {
      injected++
      primary = result
      f.actor.base.location.x = x + 1
      q.queries.dispose()
    }
    return result
  }
  replacement.prototype = nativeError.prototype
  try {
    define(options, 'headless', { ...headless, value: false })
    define(globalThis, 'Error', { ...errorDescriptor, value: replacement })
    let caught: unknown
    try {
      assertScope(q)
    } catch (error) {
      caught = error
    }
    const errors = leaves(caught)
    assert.equal(injected, 1)
    assert.equal(errors.length, 3, 'the original failure plus both independent closes are retained')
    assert.equal(errors[0].value === primary, true)
    assert.equal(errors[1].code, 'UNSUPPORTED_SOURCE_GROUND_ORDER')
    assert.match(errors[1].message, /expired|superseded Route query/)
    assert.equal(errors[2].code, 'UNSUPPORTED_AUTHORITY_STATIC_REFERENCE_QUERY')
    assert.match(errors[2].message, /scope ended during provider/)
    assert.equal(stats(q).faults, 1)
  } finally {
    define(globalThis, 'Error', errorDescriptor)
    define(options, 'headless', headless)
    f.actor.base.location.x = x
    close(q)
  }
})
