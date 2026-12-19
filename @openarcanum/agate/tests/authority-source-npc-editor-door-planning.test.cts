// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine encoded MOB/PRO scene and real GameMap/Sector/Source owners.
// Atomic supplements only; no solver, Server scheduling or retail acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalNpcRouteWorld } =
  require('./fixtures/original-npc-route-world.cts') as import('./fixtures/original-npc-route-world.cts').OriginalNpcRouteWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {decodeOriginalScriptSlots} from '@openarcanum/original-formats/maps/OriginalEntityProjection'",
        "export {default as PlannerInputs,readAuthorityOriginalNpcPlannerInputs} from './server/authority/AuthorityOriginalNpcPlannerInputs'",
        "export * from './server/authority/OriginalNpcMotionContent'",
        "export {default as NpcMotion,readOriginalNpcMotionIdleCheckpoint,selectOriginalNpcOrdinaryRun} from './server/authority/AuthorityOriginalNpcMotion'",
        "export {default as NpcInputs,readAuthorityOriginalNpcMotionInputs} from './server/authority/AuthorityOriginalNpcMotionInputs'",
        "export {default as SourceWorld,readAuthorityOriginalNpcRouteEditor,assertAuthorityOriginalNpcRouteSceneryEffectTargetsExcluded} from './server/authority/AuthorityOriginalSpellWorld'",
        "export {default as EditorAdmission,captureAuthorityEditorNpcPlanningSupplement,assertAuthorityEditorNpcPlanningSupplement,reviewAuthorityEditorNpcPlanningSupplement} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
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
        "export {default as Doors,captureOriginalPortalPlanningSupplement,assertOriginalPortalPlanningSupplement,reviewOriginalPortalPlanningSupplement} from './server/authority/DoorInteractions'",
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
        "export {default as StaticQueries} from './server/authority/AuthorityStaticReferenceQueries'",
        "export * from './server/authority/OriginalItemBirthTerrain'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-npc-editor-door-planning-tests.ts',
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

function editorOptions(f: any) {
  return {
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    references: f.references,
    resources: f.resources,
    doors: f.doors,
    sources: f.sources,
  }
}
async function fixture(t: import('node:test').TestContext, scene = true) {
  return createOriginalNpcRouteWorld(t, api, {
    deferBackend: true,
    sourcePool: false,
    sourceBlitScale: 100,
    motionOccupancy: true,
    ...(scene ? { routeObjects: true } : {}),
  })
}
function actorIndex(rows: readonly any[], actor: any): number {
  const index = rows.findIndex(row => WeakRef.prototype.deref.call(row.actor) === actor)
  assert.equal(index >= 0, true, 'actual private source actor must have an image row')
  return index
}
function portal(f: any) {
  const value = f.sourceEntities.find((actor: any) => actor.base.type === 'Portal')
  assert.equal(!!value, true, 'encoded native Portal2010 exists')
  return value
}
function restore(object: object, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(object, key, descriptor)
  else Reflect.deleteProperty(object, key)
}
function rejected(action: () => unknown) {
  assert.throws(
    action,
    (error: any) => typeof error?.code === 'string' && /PLANNING|TARGET_CHANGED|EDITOR_SPELL/.test(error.code),
  )
}

test('genuine Editor source and Door supplements join weak actors with exact immutable native scalar facts', async t => {
  const f = await fixture(t),
    p = portal(f),
    scenery = f.sourceEntities.find((actor: any) => actor.base.type === 'Scenery'),
    e = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorOptions(f)),
    d = api.captureOriginalPortalPlanningSupplement(f.doors, f.map)
  try {
    const ei = actorIndex(e.rows, scenery),
      pi = actorIndex(d.rows, p),
      li = actorIndex(e.rows, f.lukan)
    assert.equal(Object.isFrozen(e), true)
    assert.equal(Object.isFrozen(e.rows), true)
    assert.equal(Object.isFrozen(d.rows[pi]), true)
    assert.equal(e.rows[li].spellFallback, 0)
    assert.deepEqual(
      {
        flags: e.rows[ei].sceneryBootstrap.flags,
        fore: e.rows[ei].sceneryBootstrap.fore,
        back: e.rows[ei].sceneryBootstrap.back,
        underlay: e.rows[ei].sceneryBootstrap.underlay,
      },
      {
        flags: 0,
        fore: Array(7).fill(0xffffffff),
        back: Array(7).fill(0xffffffff),
        underlay: Array(4).fill(0xffffffff),
      },
    )
    assert.deepEqual(
      { available: d.rows[pi].available, rawId: d.rows[pi].rawId, open: d.rows[pi].open },
      { available: true, rawId: 0x30000400, open: false },
      'real GameMap accessor, native selector and complete raw source graph must be admitted',
    )
    api.assertAuthorityEditorNpcPlanningSupplement(e)
    api.assertOriginalPortalPlanningSupplement(d)
    api.reviewAuthorityEditorNpcPlanningSupplement(e, [li, ei])
    api.reviewOriginalPortalPlanningSupplement(d, [pi])
    api.assertAuthorityEditorNpcPlanningSupplement(e)
    api.assertOriginalPortalPlanningSupplement(d)
    assert.equal(f.manager.entities.get(p.id) === p, true)
    assert.equal(p.portalOpen, false)
  } finally {
    e.dispose()
    d.dispose()
  }
})

test('pure capture/assert never invokes an injected current-ART getter and keeps that Portal row unavailable until reached', async t => {
  const f = await fixture(t),
    p = portal(f),
    component = p.visual,
    previous = Object.getOwnPropertyDescriptor(component, 'getCurrent')
  let calls = 0,
    e: any,
    d: any
  Object.defineProperty(component, 'getCurrent', {
    configurable: true,
    get() {
      calls++
      throw Error('image must not invoke current ART supplier')
    },
  })
  try {
    e = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorOptions(f))
    d = api.captureOriginalPortalPlanningSupplement(f.doors, f.map)
    const pi = actorIndex(d.rows, p)
    assert.deepEqual(
      { available: d.rows[pi].available, rawId: d.rows[pi].rawId, open: d.rows[pi].open },
      { available: false, rawId: null, open: null },
    )
    api.assertAuthorityEditorNpcPlanningSupplement(e)
    api.assertOriginalPortalPlanningSupplement(d)
    api.reviewOriginalPortalPlanningSupplement(d, [])
    rejected(() => api.reviewOriginalPortalPlanningSupplement(d, [pi]))
    assert.equal(calls, 0, 'unknown accessor rejected by DATA reflection before invocation')
  } finally {
    e?.dispose()
    d?.dispose()
    restore(component, 'getCurrent', previous)
  }
  const repaired = api.captureOriginalPortalPlanningSupplement(f.doors, f.map)
  try {
    const pi = actorIndex(repaired.rows, p)
    assert.equal(repaired.rows[pi].available, true)
    api.reviewOriginalPortalPlanningSupplement(repaired, [pi])
  } finally {
    repaired.dispose()
  }
})

test('raw Portal tail rejects late key, recognized flag and current-word changes after genuine full source review', async t => {
  const f = await fixture(t),
    p = portal(f),
    d = api.captureOriginalPortalPlanningSupplement(f.doors, f.map),
    pi = actorIndex(d.rows, p),
    component = p.portal,
    current = p.visual.classes.current,
    flags = component.flags._set as Set<string>
  try {
    assert.equal(d.rows[pi].available, true)
    api.reviewOriginalPortalPlanningSupplement(d, [pi])
    const key = Object.getOwnPropertyDescriptor(component, 'keyID'),
      old = component.keyID
    try {
      component.keyID = old + 1
      rejected(() => api.assertOriginalPortalPlanningSupplement(d))
    } finally {
      restore(component, 'keyID', key)
    }
    api.assertOriginalPortalPlanningSupplement(d)
    api.reviewOriginalPortalPlanningSupplement(d, [pi])
    const had = Set.prototype.has.call(flags, 'Locked')
    try {
      if (had) Set.prototype.delete.call(flags, 'Locked')
      else Set.prototype.add.call(flags, 'Locked')
      rejected(() => api.assertOriginalPortalPlanningSupplement(d))
    } finally {
      if (had) Set.prototype.add.call(flags, 'Locked')
      else Set.prototype.delete.call(flags, 'Locked')
    }
    api.assertOriginalPortalPlanningSupplement(d)
    api.reviewOriginalPortalPlanningSupplement(d, [pi])
    const raw = Object.getOwnPropertyDescriptor(current, 'rawId'),
      before = current.rawId
    try {
      current.rawId = (before + 0x4000) >>> 0
      rejected(() => api.assertOriginalPortalPlanningSupplement(d))
    } finally {
      restore(current, 'rawId', raw)
    }
    api.assertOriginalPortalPlanningSupplement(d)
    api.reviewOriginalPortalPlanningSupplement(d, [pi])
    assert.equal(component.keyID, old)
    assert.equal(current.rawId, before)
    assert.equal(p.portalOpen, false)
  } finally {
    d.dispose()
  }
})

test('private Portal DATA and genuine owner/image identities cannot be replaced by equal caller facts', async t => {
  const f = await fixture(t),
    p = portal(f),
    d = api.captureOriginalPortalPlanningSupplement(f.doors, f.map),
    pi = actorIndex(d.rows, p),
    e = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorOptions(f)),
    other = new api.Doors(f.map),
    state = f.doors.states.get(p.sourcePath)
  try {
    rejected(() => api.assertOriginalPortalPlanningSupplement(Object.freeze({ ...d })))
    rejected(() => api.Doors.prototype.assertPlanningSupplement.call(other, d))
    rejected(() => api.assertAuthorityEditorNpcPlanningSupplement(Object.freeze({ ...e })))
    rejected(() => api.captureAuthorityEditorNpcPlanningSupplement(f.admission, { ...editorOptions(f), doors: other }))
    const open = Object.getOwnPropertyDescriptor(state, 'open')
    let calls = 0
    try {
      Object.defineProperty(state, 'open', {
        configurable: true,
        get() {
          calls++
          return false
        },
      })
      rejected(() => api.assertOriginalPortalPlanningSupplement(d))
      assert.equal(calls, 0)
    } finally {
      restore(state, 'open', open)
    }
    const projected = Object.getOwnPropertyDescriptor(p, 'portalOpen')
    try {
      Object.defineProperty(p, 'portalOpen', { ...projected, value: true })
      rejected(() => api.assertOriginalPortalPlanningSupplement(d))
    } finally {
      restore(p, 'portalOpen', projected)
    }
    api.assertOriginalPortalPlanningSupplement(d)
    api.reviewOriginalPortalPlanningSupplement(d, [pi])
    d.dispose()
    d.dispose()
    e.dispose()
    e.dispose()
    rejected(() => api.assertOriginalPortalPlanningSupplement(d))
    rejected(() => api.assertAuthorityEditorNpcPlanningSupplement(e))
  } finally {
    d.dispose()
    e.dispose()
    other.clear()
  }
})

test('Door clear and Editor disposal revoke retained images, including an empty genuine Door table', async t => {
  const f = await fixture(t, false),
    d = api.captureOriginalPortalPlanningSupplement(f.doors, f.map),
    e = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorOptions(f))
  try {
    assert.equal(d.rows.length, 0)
    api.assertOriginalPortalPlanningSupplement(d)
    f.doors.clear()
    rejected(() => api.assertOriginalPortalPlanningSupplement(d))
    f.admission.dispose()
    rejected(() => api.assertAuthorityEditorNpcPlanningSupplement(e))
  } finally {
    d.dispose()
    e.dispose()
  }
})

test('Portal source Unlock distinguishes genuine missing and explicit zero slots from non-Portal unavailable lanes', async t => {
  for (const slot of [undefined, 'zero'] as const) {
    const f = await createOriginalNpcRouteWorld(t, api, {
        deferBackend: true,
        sourcePool: false,
        routeObjects: true,
        ...(slot ? { routePortalUnlock: slot } : {}),
      }),
      p = portal(f),
      e = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorOptions(f))
    try {
      const pi = actorIndex(e.rows, p),
        li = actorIndex(e.rows, f.lukan)
      assert.equal(e.rows[pi].portalUnlock, 'unbound')
      assert.equal(e.rows[li].portalUnlock, 'unavailable')
      const original = f.sources.maps
        .flatMap((map: any) => map.proof.objects)
        .find((row: any) => row.census.relativePath === p.sourcePath)
      assert.equal(!!original, true)
      const decoded = api.decodeOriginalScriptSlots(original.effectiveFields.SCRIPTS_IDX)
      if (slot === 'zero') {
        assert.equal(decoded['3'].scriptId, null)
        assert.equal(decoded['3'].flags, 0xdeadbeef)
        assert.deepEqual(decoded['3'].counters, [1, 2, 3, 4])
      } else assert.equal(decoded['3'], undefined)
      api.assertAuthorityEditorNpcPlanningSupplement(e)
      api.reviewAuthorityEditorNpcPlanningSupplement(e, [pi])
      api.assertAuthorityEditorNpcPlanningSupplement(e)
    } finally {
      e.dispose()
      e.dispose()
    }
  }
})

test('actual Source bound Unlock remains bound when the genuine Engine fixture has no compiled binding', async t => {
  const f = await createOriginalNpcRouteWorld(t, api, {
      deferBackend: true,
      sourcePool: false,
      routeObjects: true,
      routePortalUnlock: 'bound',
    }),
    p = portal(f),
    e = api.captureAuthorityEditorNpcPlanningSupplement(f.admission, editorOptions(f))
  try {
    const pi = actorIndex(e.rows, p),
      original = f.sources.maps
        .flatMap((map: any) => map.proof.objects)
        .find((row: any) => row.census.relativePath === p.sourcePath),
      decoded = api.decodeOriginalScriptSlots(original.effectiveFields.SCRIPTS_IDX)
    assert.equal(decoded['3'].scriptId, 'arcanum:123')
    assert.equal(decoded['3'].flags, 0xdeadbeef)
    assert.equal(
      e.rows[pi].portalUnlock,
      'bound',
      'absence of a compiled SDK binding cannot erase actual Source metadata',
    )
    const transaction = f.prepare((draft: any) => {
      const value = api.ScriptEngine.prototype.captureNativePlanningState.call(f.engine, draft)
      try {
        assert.equal(
          value.values.boundAttachmentIds.includes(p.sourcePath + '#3'),
          false,
          'real fixture Engine deliberately loads no compiled script bindings',
        )
      } finally {
        api.ScriptEngine.prototype.releaseNativePlanningState.call(f.engine, value.proof)
      }
    })
    transaction.rollback()
    api.assertAuthorityEditorNpcPlanningSupplement(e)
    api.reviewAuthorityEditorNpcPlanningSupplement(e, [pi])
    assert.throws(
      () => api.assertAuthorityEditorNpcPlanningSupplement(Object.freeze({ ...e })),
      /foreign|disposed|retired/,
    )
  } finally {
    e.dispose()
  }
})
