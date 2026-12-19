// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine editor-MOB byte proof + current ECS occupancy, with exact native
// range/ray kernels. Deterministic modern ordering is explicit; no native
// loaded-list history, cache/TEMP_ID, retail/world/pixel acceptance claimed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createEditorSourceSpellWorld } =
  require('./fixtures/editor-source-spell-world.cts') as import('./fixtures/editor-source-spell-world.cts').EditorSourceSpellWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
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
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground} from './server/authority/AuthoritySourceGroundOrder'",
        "export * from './server/authority/OriginalGroundSources'",
        "export * from './server/authority/OriginalGroundReferences'",
        "export * from './server/authority/OriginalRuntimeReferences'",
        "export * from './server/authority/OriginalSourceHistory'",
        "export {default as EditorAdmission, captureAuthorityEditorSpellSourceBaseline} from './server/authority/AuthorityEditorSpellAdmissionWorld'",
        "export * from './server/authority/AuthoritySpellAdmissionWorld'",
        "export {defineScript,flow} from './shared/scripting/ScriptApi'",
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
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-overlay-current-word-tests.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

const { createOriginalOverlayCurrentWordWorld } =
  require('./fixtures/original-overlay-current-word-world.cts') as import('./fixtures/original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldFixtures
const fixture = (t: import('node:test').TestContext, options: any = {}) =>
  createEditorSourceSpellWorld(t, api, { deferBackend: true, ...options })
const at = (actor: any) => ({ low: actor.base.location.y, high: actor.base.location.x })
const range = (f: any, n = 1) => ({ from: at(f.player), target: f.npc, targetLocation: { low: 0, high: 0 }, range: n })
const ray = (f: any) => ({ parent: f.player, target: f.npc, targetLocation: { low: 0, high: 0 } })
const binding = (f: any, admission = f.admission) =>
  api.assertAuthoritySpellAdmissionBindings(admission, f.manager, f.map, f.player, f.scripts, f.resources)
function clean(f: any) {
  const d = f.admission.diagnostics()
  assert.equal(d.activeQueries, 0)
  assert.equal(d.queriesCreated, d.queriesCleaned)
  assert.equal(d.sectorPins, 0)
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function relocate(f: any, actor: any, to: readonly [number, number]) {
  const old: any = f.map.getTile(actor.base.location.x, actor.base.location.y),
    next: any = f.map.getTile(...to),
    type = String(actor.base.type)
  assert.equal(old[type]?.[actor.id] === actor, true)
  delete old[type][actor.id]
  actor.base.location.set(...to)
  next[type] ??= {}
  next[type][actor.id] = actor
}

test('genuine editor MOB proof admits exact native range and clear ray without native history', async t => {
  const f = await fixture(t)
  assert.equal(f.sources.maps[0].proof.census.version, 1)
  assert.equal(api.supportsOriginalSourceHistory(f.sources), false)
  assert.equal(f.history, null)
  assert.equal(f.order, null)
  assert.equal(binding(f), 'editor-occupancy')
  assert.equal(f.admission.profile, 'editor-source-occupancy-spell-admission-v1')
  assert.equal(api.authoritySpellRangeAllows(f.admission, range(f)), true)
  assert.equal(api.authoritySpellRangeAllows(f.admission, range(f, 0)), false)
  assert.equal(api.authoritySpellRayAllows(f.admission, ray(f)), true)
  assert.equal(f.admission.diagnostics().queriesCreated > 0, true)
  clean(f)
  assert.equal(f.npc.visual.classes.current.rawId, 0xd0302000)
  assert.equal(f.npc.visual.classes.current.name, 'GnomeVillager')
  assert.equal(f.manager.prototypes.get('17190').visual.classes.current.rawId, 0x2a002000)
})

test('editor admission preserves a reached action fault when its independent prefix close succeeds', async t => {
  const f = await fixture(t),
    current = f.npc.visual.classes.current,
    original = Object.getOwnPropertyDescriptor(current, 'rawId')!,
    marker = Error('owned visual provider fault')
  Object.defineProperty(current, 'rawId', {
    get() {
      throw marker
    },
    configurable: true,
    enumerable: original.enumerable,
  })
  try {
    assert.throws(
      () => api.authoritySpellRangeAllows(f.admission, range(f)),
      (error: unknown) => error === marker,
    )
  } finally {
    Object.defineProperty(current, 'rawId', original)
  }
  clean(f)
  // A failed attempt leaves the real owner usable after the provider recovers.
  assert.equal(api.authoritySpellRangeAllows(f.admission, range(f)), true)
  clean(f)
})

test('editor admission retains action and independent lifetime faults when a reached provider disposes its owner', async t => {
  const f = await fixture(t),
    current = f.npc.visual.classes.current,
    original = Object.getOwnPropertyDescriptor(current, 'rawId')!,
    marker = Error('owned disposing visual provider fault')
  Object.defineProperty(current, 'rawId', {
    get() {
      f.admission.dispose()
      throw marker
    },
    configurable: true,
    enumerable: original.enumerable,
  })
  try {
    assert.throws(
      () => api.authoritySpellRangeAllows(f.admission, range(f)),
      (error: unknown) => {
        assert.equal(error instanceof AggregateError, true)
        const faults = (error as AggregateError).errors
        assert.equal(faults.length, 2)
        assert.equal(faults[0] === marker, true)
        assert.match(String(faults[1]), /disposed editor admission/)
        return true
      },
    )
  } finally {
    Object.defineProperty(current, 'rawId', original)
  }
  clean(f)
})

test('editor source Backend joins the authenticated mode and real readiness native ray and canonical Heal', async t => {
  const f = await fixture(t, { deferBackend: false }),
    input = { parent: f.player, target: f.npc }
  assert.equal(f.backend.policyIdentity, 'source-pc16086-self-npc17190-salve20-v2:editor-occupancy')
  assert.equal(f.player.critter.combatSupported, undefined)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).profile, 'original-npc82-68')
  const tx = f.prepare((d: any) => {
    f.backend.assertUseReady(f.npc, d)
    assert.equal(f.backend.initialRangeAllows(input, 2, d), true)
    assert.equal(f.backend.initialRayAllows(input, d), true)
    f.backend.heal(f.npc, 20, f.player, d)
  })
  assert.equal(f.resources.readCurrent(f.npc.sourcePath).hitPoints, 55)
  commit(tx)
  assert.equal(f.resources.readCurrent(f.npc.sourcePath).hitPoints, 58)
  assert.equal(f.npc.base.health.damage, 3)
  clean(f)
})

test('native Backend identity remains unchanged and aggregate occupancy requires explicit admission', async t => {
  const f = await createOriginalOverlayCurrentWordWorld(t, api, { deferBackend: false })
  assert.equal(binding(f), 'native')
  assert.equal(f.backend.policyIdentity, 'source-pc16086-self-npc17190-salve20-v2')
  const options = {
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    references: f.references,
    resources: f.resources,
    doors: new api.Doors(f.map),
    geometry: { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 90240n, y: 84224n }, zoom: 1 },
    sources: f.sources,
  }
  assert.throws(() => new api.EditorAdmission(options), /editor-MOB/)
  const baseline = api.captureAuthorityEditorSpellSourceBaseline(f.sources, f.manager, 'aggregate-occupancy')
  try {
    const admitted = new api.EditorAdmission({ ...options, baseline })
    try {
      assert.equal(binding(f, admitted), 'editor-occupancy')
      assert.equal(binding(f), 'native')
    } finally {
      admitted.dispose()
    }
  } finally {
    baseline.dispose()
  }
})

test('sealed dispatch ignores method shadows and refuses fake Proxy subclass foreign and disposed owners', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  let touched = 0
  f.admission.rangeAllows = () => {
    touched++
    return false
  }
  f.admission.assertBindings = () => {
    touched++
    throw Error('shadow called')
  }
  assert.equal(binding(f), 'editor-occupancy')
  assert.equal(api.authoritySpellRangeAllows(f.admission, range(f)), true)
  assert.equal(touched, 0)
  const fake = Object.assign(Object.create(api.EditorAdmission.prototype), {
    rangeAllows() {
      touched++
      return true
    },
    assertBindings() {
      touched++
    },
  })
  assert.throws(() => binding(f, fake))
  assert.throws(() => api.authoritySpellRangeAllows(fake, range(f)))
  assert.equal(touched, 0)
  const proxy = new Proxy(f.admission, {
    get() {
      touched++
      throw Error('proxy get')
    },
    getPrototypeOf() {
      touched++
      throw Error('proxy prototype')
    },
  })
  assert.throws(() => binding(f, proxy), /Genuine/)
  assert.equal(touched, 0)
  class ForeignSubclass extends api.EditorAdmission {
    constructor(options: unknown) {
      super(options)
    }
  }
  const sub = new ForeignSubclass({
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    references: f.references,
    resources: f.resources,
    doors: new api.Doors(f.map),
    geometry: { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 90240n, y: 84224n }, zoom: 1 },
    sources: f.sources,
  })
  try {
    assert.throws(() => binding(f, sub), /Genuine/)
  } finally {
    sub.dispose()
  }
  assert.throws(() => binding(f, other.admission), /another editor source world/)
  assert.throws(
    () => new api.Backend({ ...f.backendOptions, admission: other.admission }),
    /another editor source world/,
  )
  f.admission.dispose()
  assert.throws(() => binding(f), /disposed/)
  clean(f)
})

test('editor constructor rejects cloned foreign source proof and foreign reference or resource owners', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    options = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      references: f.references,
      resources: f.resources,
      doors: new api.Doors(f.map),
      sources: f.sources,
      geometry: { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 90240n, y: 84224n }, zoom: 1 },
    }
  assert.throws(() => new api.EditorAdmission({ ...options, sources: { ...f.sources } }), /uncaptured/)
  assert.throws(() => new api.EditorAdmission({ ...options, sources: other.sources }), /Manager|source world/)
  assert.throws(() => new api.EditorAdmission({ ...options, references: other.references }))
  assert.throws(() => new api.EditorAdmission({ ...options, resources: other.resources }))
})

test('current native flags offsets and AID are read with late phase fences and queries leave no pins', async t => {
  const f = await fixture(t)
  assert.equal(api.authoritySpellRangeAllows(f.admission, range(f, 0)), false)
  f.npc.base.flags.add('Inventory')
  assert.equal(api.authoritySpellRangeAllows(f.admission, range(f, 0)), true)
  f.npc.base.flags.remove('Inventory')
  for (const field of ['offset', 'aid'] as const) {
    const pending = f.prepare((d: any) => {
      assert.equal(api.authoritySpellRangeAllows(f.admission, range(f), d), true)
    })
    if (field === 'offset') {
      const old = f.npc.base.offset.x
      f.npc.base.offset.x = old + 1
      assert.throws(() => pending.commit(), /facts changed/)
      f.npc.base.offset.x = old
    } else {
      const old = f.npc.visual.classes.current.rawId
      f.npc.visual.classes.current.rawId = old + 1
      assert.throws(() => pending.commit(), /facts changed/)
      f.npc.visual.classes.current.rawId = old
    }
    clean(f)
  }
  const prototype = f.manager.prototypes.get('17190').base,
    instanceOffset = Object.getOwnPropertyDescriptor(f.npc.base, 'offset')!,
    prototypeOffset = Object.getOwnPropertyDescriptor(prototype, 'offset')!
  try {
    delete f.npc.base.offset
    delete prototype.offset
    assert.equal(f.npc.base.offset === undefined, true)
    assert.throws(
      () => api.authoritySpellRangeAllows(f.admission, range(f)),
      /current screen offset requires an explicit field/,
    )
  } finally {
    Object.defineProperty(prototype, 'offset', prototypeOffset)
    Object.defineProperty(f.npc.base, 'offset', instanceOffset)
  }
  const stable = f.prepare((d: any) => {
    assert.equal(api.authoritySpellRayAllows(f.admission, ray(f), d), true)
    d.enlist({
      apply() {
        throw Error('late editor admission fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => stable.commit(), /late editor admission fault/)
  clean(f)
})

test('actual current ECS bucket changes invalidate earlier ray and staged Off is rejected before query', async t => {
  const f = await fixture(t),
    before = [f.sogg.base.location.x, f.sogg.base.location.y] as const,
    pending = f.prepare((d: any) => {
      assert.equal(api.authoritySpellRayAllows(f.admission, ray(f), d), true)
    })
  relocate(f, f.sogg, [f.npc.base.location.x, f.npc.base.location.y])
  assert.throws(() => pending.commit(), /occupancy bucket changed/)
  relocate(f, f.sogg, before)
  clean(f)
  const resolver = f.engine.resolver,
    original = resolver.resolve,
    definition = api.defineScript({
      id: 'owned:editor-admission-off',
      name: 'Owned editor staged Off',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.game.toggleOff(ctx.attachee, true)
          return api.flow.runDefault()
        },
      },
    })
  resolver.resolve = (id: string) => (id === definition.id ? definition : original.call(resolver, id))
  try {
    assert.throws(
      () =>
        f.prepare((d: any) => {
          d.invoke({ scriptId: definition.id, attacheeId: f.npc.sourcePath, triggererId: '0', playerId: '0' })
          api.authoritySpellRayAllows(f.admission, ray(f), d)
        }),
      /staged Off/,
    )
  } finally {
    resolver.resolve = original
  }
  assert.equal(f.npc.scriptOff ?? false, false)
  const staged = f.prepare((d: any) => {
    d.enlist({
      apply() {
        f.npc.base.flags.add('Off')
      },
      rollback() {
        f.npc.base.flags.remove('Off')
      },
    })
    api.authoritySpellRayAllows(f.admission, ray(f), d)
  })
  assert.throws(() => staged.commit(), /facts changed|occupancy bucket changed/)
  assert.equal(f.npc.base.flags.has('Off'), false)
  clean(f)
})

test('real committed script Off overrides both native Off bit directions in current occupancy and fresh drafts', async t => {
  const f = await fixture(t),
    resolver = f.engine.resolver,
    original = resolver.resolve,
    entry = (on: boolean) =>
      api.defineScript({
        id: 'owned:editor-committed-off-' + on,
        name: 'Owned committed editor Off',
        realm: 'server',
        entryPoints: {
          0(ctx: any) {
            ctx.game.toggleOff(ctx.attachee, on)
            return api.flow.runDefault()
          },
        },
      }),
    off = entry(true),
    on = entry(false),
    step = () => f.admission.traversal({ location: at(f.player), rotation: 3, flags: 0xc })
  resolver.resolve = (id: string) => (id === off.id ? off : id === on.id ? on : original.call(resolver, id))
  const toggle = (definition: any) =>
    commit(
      f.prepare((d: any) => {
        d.invoke({ scriptId: definition.id, attacheeId: f.npc.sourcePath, triggererId: '0', playerId: '0' })
      }),
    )
  try {
    assert.equal(step().cost, 20)
    assert.equal(f.npc.base.flags.has('Off'), false)
    toggle(off)
    assert.equal(f.npc.scriptOff, true)
    assert.equal(f.npc.base.flags.has('Off'), false)
    assert.equal(step().cost, 0)
    commit(
      f.prepare((d: any) => {
        assert.equal(api.authoritySpellRangeAllows(f.admission, range(f), d), true)
        assert.equal(api.authoritySpellRayAllows(f.admission, ray(f), d), true)
      }),
    )
    f.npc.base.flags.add('Off')
    toggle(on)
    assert.equal(f.npc.scriptOff, false)
    assert.equal(f.npc.base.flags.has('Off'), true)
    assert.equal(step().cost, 20)
    commit(
      f.prepare((d: any) => {
        assert.equal(api.authoritySpellRangeAllows(f.admission, range(f), d), true)
        assert.equal(api.authoritySpellRayAllows(f.admission, ray(f), d), true)
      }),
    )
  } finally {
    resolver.resolve = original
    f.npc.base.flags.remove('Off')
  }
  clean(f)
})

test('genuine replacement registry is read through installed References and removed allocations revoke admission', async t => {
  const f = await fixture(t),
    old = f.manager.entities,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration)
  registration.preflight()
  references.preflightApply()
  registration.apply()
  references.apply()
  registration.publish()
  references.publish()
  references.discard()
  assert.equal(f.manager.entities === old, false)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(binding(f), 'editor-occupancy')
  assert.equal(api.authoritySpellRangeAllows(f.admission, range(f)), true)
  assert.equal(api.authoritySpellRayAllows(f.admission, ray(f)), true)
  f.manager.removeEntity(f.npc)
  assert.throws(() => api.authoritySpellRangeAllows(f.admission, range(f)), /allocation|registry|reference|Entity/)
  clean(f)
})

test('opaque initial source baseline bridges genuine startup registry replacement and refuses foreign copied or disposed proofs', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    baseline = api.captureAuthorityEditorSpellSourceBaseline(f.sources, f.manager),
    foreign = api.captureAuthorityEditorSpellSourceBaseline(other.sources, other.manager),
    expired = api.captureAuthorityEditorSpellSourceBaseline(f.sources, f.manager),
    options = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      scripts: f.scripts,
      references: f.references,
      resources: f.resources,
      doors: new api.Doors(f.map),
      sources: f.sources,
      geometry: { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 90240n, y: 84224n }, zoom: 1 },
    },
    old = f.manager.entities,
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration)
  expired.dispose()
  registration.preflight()
  references.preflightApply()
  registration.apply()
  references.apply()
  registration.publish()
  references.publish()
  references.discard()
  assert.equal(f.manager.entities === old, false)
  assert.throws(() => new api.EditorAdmission(options), /source world allocations changed/)
  for (const proof of [{ ...baseline }, foreign, expired])
    assert.throws(() => new api.EditorAdmission({ ...options, baseline: proof }), /uncaptured foreign or disposed/)
  let traps = 0
  const proxy = new Proxy(baseline, {
    get() {
      traps++
      throw Error('proxy baseline')
    },
    getPrototypeOf() {
      traps++
      throw Error('proxy baseline prototype')
    },
  })
  assert.throws(() => new api.EditorAdmission({ ...options, baseline: proxy }), /uncaptured foreign or disposed/)
  assert.equal(traps, 0)
  const admission = new api.EditorAdmission({ ...options, baseline })
  try {
    assert.equal(
      api.assertAuthoritySpellAdmissionBindings(admission, f.manager, f.map, f.player, f.scripts, f.resources),
      'editor-occupancy',
    )
    assert.equal(api.authoritySpellRangeAllows(admission, range(f)), true)
    assert.equal(api.authoritySpellRayAllows(admission, ray(f)), true)
    baseline.dispose()
    foreign.dispose()
    assert.equal(
      api.authoritySpellRayAllows(admission, ray(f)),
      true,
      'baseline release does not revoke the constructed owner',
    )
    assert.throws(() => new api.EditorAdmission({ ...options, baseline }), /uncaptured foreign or disposed/)
  } finally {
    admission.dispose()
    baseline.dispose()
    foreign.dispose()
  }
  clean(f)
})

test('replaced tile lookup getter is rejected without invoking an injected callback and teardown revokes drafts', async t => {
  const f = await fixture(t),
    descriptor = Object.getOwnPropertyDescriptor(f.map, 'getTile')!,
    pending = f.prepare((d: any) => {
      api.authoritySpellRangeAllows(f.admission, range(f), d)
    })
  let calls = 0
  Object.defineProperty(f.map, 'getTile', {
    configurable: true,
    get() {
      calls++
      throw Error('injected tile callback')
    },
  })
  assert.throws(() => binding(f), /descriptor changed/)
  assert.equal(calls, 0)
  Object.defineProperty(f.map, 'getTile', descriptor)
  f.admission.dispose()
  assert.throws(() => pending.commit(), /disposed/)
  clean(f)
})
export type {}
