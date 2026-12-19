// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as Manager} from './shared/entity/Manager';
    export {default as AuthorityNpcBirths,readAuthorityNpcSpatialPlan} from './server/authority/AuthorityNpcBirths';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export * from './server/authority/AuthorityReferenceUniverse';
    export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalNpcCopyEcs';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-npc-spatial.ts',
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
afterEach(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})

function source() {
  const seed = 'Owned/Sector/0/0/Npc/seed.json',
    types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
    prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = types.map((type, slot) => ({
    sourceId: `Owned/source/${type}/child-${slot}.json`,
    sourceSha256: String(slot + 1).repeat(64),
    slots: {},
    raw: {
      Base: {
        type,
        prototype: prototypes[slot],
        location: slot === 6 ? [70, 17] : [12 + slot, 18],
        offset: [-slot * 2, slot * 3],
        flags: ['Inventory', 'Flat', 'NoBlock'],
      },
      Item: { parent: seed, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2, flags: [] },
      Visual: { render: { flags: [] }, classes: { current: { type: 'Item', number: slot, frame: 0 } } },
      [type]: { flags: [], ...(type === 'Ammo' ? { quantity: 12 } : {}) },
    },
  }))
  return {
    profile: 'source-gaylin-generator-copy-v1',
    children,
    npc: {
      sourceId: seed,
      sourceSha256: 'a'.repeat(64),
      slots: {},
      raw: {
        Base: {
          type: 'Npc',
          prototype: 17139,
          location: [11, 17],
          offset: [0, 0],
          flags: ['Off', 'SeeThrough', 'ShootThrough', 'ProvidesCover', 'Invulnerable'],
        },
        Critter: {
          inventory: children.map((child, slot) => ({ id: child.sourceId, slot })),
          inventoryIndex: 7,
          inventorySource: 0,
          goldId: null,
          arrowsId: children[6]!.sourceId,
          bulletsId: null,
          powerCellsId: null,
          fuelId: null,
          flags: [],
          effectIds: [],
          effectCauses: [],
        },
        Npc: {
          flags: ['WaypointsDay', 'CheckWield', 'Generator', 'GeneratorRate1', 'GeneratorRate2'],
          generatorData: -1200603008,
          substituteInventoryId: 'Owned/source/Container/stock.json',
          standpointDay: [10, 16],
          standpointNight: [10, 15],
          waypoints: [],
        },
        Visual: {
          render: { flags: [] },
          classes: { current: { type: 'Critter', number: 123, frame: 0, weapon: 'Bow' } },
        },
      },
    },
  }
}
type Control = {
  wet?: boolean
  destination?: [number, number]
  inspect?(value: any): void
  lateFault?: boolean
  mutateBeforeRead?: boolean
  rollbackFault?: boolean
  applicationError?: Error
  rollbackError?: Error
  cleanupEvents?: string[]
}
async function fixture(control: Control = {}) {
  const input = source(),
    captured = api.captureOriginalNpcCopySource(input),
    documents = new Map<string, any>(),
    events = new EventEmitter()
  for (const member of [input.npc, ...input.children]) documents.set(String(member.raw.Base.prototype), member.raw)
  const playerRaw = {
    Base: { type: 'Pc', prototype: 16086, location: [10, 17], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null, flags: [] },
    Pc: { flags: [] },
    Visual: { render: { flags: [] }, classes: { current: { type: 'Critter', number: 1, frame: 0 } } },
  }
  documents.set('16086', playerRaw)
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(key: string) {
        return structuredClone(documents.get(key))
      },
    },
  })
  for (const key of documents.keys()) await manager.loadPrototype(key, key)
  const tiles = new Map<string, any>(),
    sectors = new Map<string, any>(),
    map = {
      id: 'Owned',
      world: { events },
      entityManager: manager,
      width: 2,
      height: 1,
      getTile(x: number, y: number) {
        const key = `${x},${y}`
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
      getSectorFromLocation(location: { x: number; y: number }) {
        const key = `${location.x >> 6},${location.y >> 6}`
        if (!sectors.has(key)) sectors.set(key, { entities: new Map() })
        return sectors.get(key)
      },
    }
  const maps = new Map([[map.id, map]])
  api.bindAuthorityWorld(maps, map)
  const attach = (entity: any, sourcePath: string) => {
    entity.map = map
    entity.sourcePath = sourcePath
    const point = entity.base.location,
      tile = map.getTile(point.x, point.y)
    ;(tile[entity.base.type] ??= {})[entity.id] = entity
    map.getSectorFromLocation(point).entities.set(entity.id, entity)
  }
  const player = await manager.newEntity('0', structuredClone(playerRaw))
  attach(player, '16086.json')
  const originals: any[] = []
  for (const member of [input.npc, ...input.children]) {
    const actor = await manager.newEntity(member.sourceId, structuredClone(member.raw))
    attach(actor, member.sourceId)
    originals.push(actor)
  }
  const ownership = new api.InventoryOwnership(map, player, { getCarryCapacity: () => 1000000 }),
    scripts = new api.AuthorityScripts(
      map,
      player,
      { contentIdentity: 'owned-npc-spatial-scripts-v1', resolve: () => undefined },
      undefined,
      () => {},
    ),
    initial = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player,
      modernInitial: originals,
      contentIdentity: 'a'.repeat(64),
    }),
    content = {
      copySource: captured,
      definition: {
        contentIdentity: 'a'.repeat(64),
        sourceId: captured.npc.sourceId,
        mapId: map.id,
        location: control.destination ?? [11, 17],
        packedData: -1200603008,
        npcFlags: 6815810,
      },
      templateHash: 'b'.repeat(64),
      birthTileWading: control.wet ?? false,
    }
  let references: any, last: any
  const service = new api.AuthorityNpcBirths({
    content,
    map,
    manager,
    npc: originals[0],
    children: originals.slice(1),
    ownership,
    scripts,
    clockGameMs: 0,
    nearestDistance: 0,
    reviewSource: () => true,
    prepareFinalizedWorld(world: any, registration: any) {
      const universe = api.captureAuthorityReferenceUniverse({
          initial,
          npcBirths: service,
          ownershipUniverse: world.universe,
          registration,
        }),
        reference = references.prepareUniverse(registration.entityRegistry, universe, registration),
        options = { references, allocations: reference.allocations, manager, registry: registration.entityRegistry }
      last = { world, registration, reference, options }
      if (control.mutateBeforeRead) {
        const actor = [...registration.entities][0]
        actor.base.offset.set([1, 2])
      }
      try {
        last.plan = api.readAuthorityNpcSpatialPlan(world.spatialPlan, options)
        control.inspect?.({ ...last, service, initial, references, manager, maps })
      } catch (error) {
        reference.discard()
        throw error
      }
      if (!control.lateFault) return reference
      return {
        preflightApply: () => reference.preflightApply(),
        apply() {
          reference.apply()
          control.cleanupEvents?.push('apply')
          throw control.applicationError ?? Error('owned late NPC spatial failure')
        },
        preflightRollback: () => reference.preflightRollback(),
        rollback() {
          control.cleanupEvents?.push('rollback')
          if (control.rollbackFault) throw control.rollbackError ?? Error('owned NPC spatial rollback failure')
          reference.rollback()
        },
        publish: () => reference.publish(),
        discard() {
          control.cleanupEvents?.push('discard')
          reference.discard()
        },
      }
    },
  })
  references = new api.References({
    manager,
    maps,
    universe: api.captureAuthorityReferenceUniverse({ initial, npcBirths: service }),
    contentIdentity: 'a'.repeat(64),
    namespace: '4'.repeat(32),
  })
  let shutDown = false
  const shutdownWorld = () => {
    if (shutDown) return
    // Match the terminal AuthorityServer.stop path. An installed unpublished
    // authority registration cannot be individually removed or published just
    // for cleanup after its spatial undo has failed.
    references.dispose()
    initial.dispose()
    events.removeAllListeners()
    service.dispose()
    scripts.dispose()
    ownership.clear()
    manager.entities.clear()
    manager.dynamicEntities.clear()
    shutDown = true
  }
  const f: any = {
    input,
    captured,
    manager,
    map,
    maps,
    originals,
    player,
    ownership,
    scripts,
    service,
    initial,
    references,
    shutdownWorld,
    get last() {
      return last
    },
    tick() {
      return service.tick({
        clockGameMs: 250,
        nearestDistance: 0,
        day: true,
        generatorDisabled: false,
        sourceRect: { x: 50, y: 50, width: 10, height: 20 },
        viewports: [{ x: 100, y: 100, width: 50, height: 50 }],
        visibility: 'original-single-viewport',
      })
    },
    close() {
      try {
        if (control.rollbackFault) shutdownWorld()
        else {
          references.dispose()
          initial.dispose()
          scripts.dispose()
          service.dispose()
          for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
        }
      } finally {
        last = undefined
        originals.length = 0
        documents.clear()
        tiles.clear()
        sectors.clear()
        for (const key of Object.keys(f)) delete f[key]
      }
    },
  }
  return f
}
const ids = (operations: any[]) => operations.map(row => row.actor.id)

test('real NPC birth emits recursive Find order, separate world entry, terrain refresh and equal-pose move before cleanup', async t => {
  const f = await fixture({ wet: true })
  t.after(() => f.close())
  assert.equal(f.tick(), true)
  const { operations } = f.last.plan,
    npc = operations[0].actor,
    childIds = f.input.children.map((_value: any, slot: number) => `${npc.id}#child:${slot}`)
  assert.equal(operations.length, 35)
  assert.equal(Object.isFrozen(operations), true)
  assert.deepEqual(ids(operations.filter((row: any) => row.kind === 'admit')), [npc.id, ...childIds.toReversed()])
  assert.deepEqual(ids(operations.filter((row: any) => row.kind === 'find-attach')), [...childIds.toReversed(), npc.id])
  const far = operations.find((row: any) => row.kind === 'admit' && row.actor.id === childIds[6])
  assert.deepEqual(far.to.location, [70, 17])
  assert.deepEqual(far.to.offset, [-12, 18])
  assert.equal(far.to.parent, f.input.npc.sourceId)
  const rewritten = operations.find((row: any) => row.kind === 'facts' && row.actor.id === childIds[6])
  assert.equal(rewritten.from.parent, f.input.npc.sourceId)
  assert.equal(rewritten.to.parent, npc.id)
  const entryIndex = operations.findIndex((row: any) => row.kind === 'world-entry'),
    entry = operations[entryIndex]
  assert.equal(entry.actor === npc, true)
  assert.deepEqual(entry.loadedAt.location, [11, 17])
  assert.equal(entry.to.facts.baseFlags & 0x400002, 0x400002)
  assert.equal(entry.to.facts.baseFlags & 0x2000, 0x2000)
  assert.equal(entry.to.facts.baseFlags & 0x20000, 0)
  assert.equal(operations[entryIndex + 1].kind, 'facts')
  assert.equal(operations[entryIndex + 1].to.facts.baseFlags & 0x20000, 0x20000)
  const move = operations[entryIndex + 2]
  assert.equal(move.kind, 'move')
  assert.equal(move.movement.reason, 'original-center')
  assert.deepEqual(move.movement.from.location, move.movement.to.location)
  assert.deepEqual(move.movement.to.offset, [0, 0])
  const final = operations.at(-1)
  assert.equal(final.to.facts.baseFlags & 0x400002, 0)
  assert.equal(npc.base.flags.has('Wading'), true)
  assert.equal(operations.filter((row: any) => row.kind === 'world-entry').length, 1)
  for (const id of childIds) assert.equal(f.manager.entities.get(id).base.flags.has('Dynamic'), true)
})

test('opaque NPC plans reject copied or proxy tokens and seal to one exact genuine reference candidate', async t => {
  let copiedReads = 0
  const f = await fixture({
    inspect(value) {
      const { world, options, references, registration, initial, service, manager } = value
      const copy = Object.defineProperty({}, 'profile', {
        get() {
          copiedReads++
          return 'authority-npc-spatial-plan-v1'
        },
      })
      assert.throws(() => api.readAuthorityNpcSpatialPlan(copy, options), /unreviewed/)
      assert.throws(
        () =>
          api.readAuthorityNpcSpatialPlan(
            new Proxy(world.spatialPlan, {
              get() {
                copiedReads++
                throw Error('proxy trap')
              },
            }),
            options,
          ),
        /unreviewed/,
      )
      assert.equal(copiedReads, 0)
      assert.throws(
        () =>
          api.readAuthorityNpcSpatialPlan(world.spatialPlan, {
            ...options,
            registry: new Map(registration.entityRegistry),
          }),
        /unreviewed/,
      )
      const replacement = references.prepareUniverse(
        registration.entityRegistry,
        api.captureAuthorityReferenceUniverse({
          initial,
          npcBirths: service,
          ownershipUniverse: world.universe,
          registration,
        }),
        registration,
      )
      try {
        assert.throws(
          () =>
            api.readAuthorityNpcSpatialPlan(world.spatialPlan, { ...options, allocations: replacement.allocations }),
          /another reference candidate/,
        )
      } finally {
        replacement.discard()
      }
      assert.equal(manager.entities.size, 9)
    },
  })
  t.after(() => f.close())
  assert.equal(f.tick(), true)
  assert.throws(() => api.readAuthorityNpcSpatialPlan(f.last.world.spatialPlan, f.last.options), /expired/)
  assert.equal(f.manager.entities.size, 17)
})

test('a later host failure revokes the plan and rolls back the real graph, registry and reference installation', async t => {
  const control = { lateFault: true },
    f = await fixture(control)
  t.after(() => f.close())
  const registry = f.manager.entities
  assert.throws(() => f.tick(), /owned late NPC spatial failure/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.manager.entities.size, 9)
  assert.throws(() => api.readAuthorityNpcSpatialPlan(f.last.world.spatialPlan, f.last.options), /expired/)
  assert.equal(f.references.snapshot().rows.length, 9)
  control.lateFault = false
  assert.equal(f.tick(), true)
  assert.equal(f.manager.entities.size, 17)
})

test('a failed spatial undo remains a sticky barrier before any earlier world undo or resource discard', async t => {
  const applicationError = Error('owned NPC application failed after installation'),
    rollbackError = Error('owned NPC spatial undo failed'),
    cleanupEvents: string[] = [],
    f = await fixture({ lateFault: true, rollbackFault: true, applicationError, rollbackError, cleanupEvents })
  t.after(() => f.close())
  const registry = f.manager.entities
  let failure: unknown
  try {
    f.tick()
  } catch (error) {
    failure = error
  }
  assert.equal(failure instanceof AggregateError, true)
  const aggregate = failure as AggregateError
  assert.equal(aggregate.errors.includes(applicationError), true)
  assert.equal(aggregate.errors.includes(rollbackError), true)
  assert.deepEqual(cleanupEvents, ['apply', 'rollback'])
  assert.equal(f.manager.entities === registry, false)
  assert.equal(f.manager.entities.size, 17, 'earlier ownership, world and common registration stay installed')
  const actor = f.last.plan.operations[0].actor,
    handle = f.references.handleFor(actor)
  assert.ok(handle)
  assert.equal(f.references.resolve(handle).entity === actor, true)
  assert.equal(f.ownership.owners.has(actor.id), true)
  assert.throws(
    () => f.tick(),
    (error: unknown) => error === failure,
  )
  assert.deepEqual(cleanupEvents, ['apply', 'rollback'], 'retry cannot skip the failed final child')
  f.service.dispose()
  assert.equal(f.manager.entities.size, 17, 'terminal service disposal does not discard registered graph allocations')
  assert.deepEqual(cleanupEvents, ['apply', 'rollback'])
  assert.throws(() => api.readAuthorityNpcSpatialPlan(f.last.world.spatialPlan, f.last.options), /expired/)
  const lease = f.manager.captureEntityAllocation(actor)
  f.shutdownWorld()
  assert.equal(f.manager.entities.size, 0)
  assert.equal(f.manager.dynamicEntities.size, 0)
  assert.equal(lease.isCurrent(), false)
  assert.deepEqual(cleanupEvents, ['apply', 'rollback'], 'shutdown cannot publish or retry the failed registration')
})

test('source creation facts are not substituted with mutable final actor fields', async t => {
  const f = await fixture({ mutateBeforeRead: true })
  t.after(() => f.close())
  assert.throws(() => f.tick(), /copy graph was superseded/)
  assert.equal(f.manager.entities.size, 9)
  assert.throws(() => api.readAuthorityNpcSpatialPlan(f.last.world.spatialPlan, f.last.options), /expired/)
})

test('a mismatched requested world-entry destination is rejected rather than treated as an object tile insertion', async t => {
  const f = await fixture({ destination: [12, 17] })
  t.after(() => f.close())
  assert.throws(() => f.tick(), /exact source LOCATION/)
  assert.equal(f.manager.entities.size, 9)
})

test('restore exposes a separate empty plan and disposal revokes it without replaying copy or world-entry events', async t => {
  const f = await fixture()
  t.after(() => f.close())
  assert.equal(f.tick(), true)
  const resources = f.service.stageRestore(f.service.snapshot(), 250),
    registration = f.manager.prepareStagedEntities(resources.allocations),
    sectors = new api.AuthoritySectorPlacement()
  let world: any, reference: any
  try {
    world = resources.prepare(registration, sectors)
    reference = f.references.prepareUniverse(
      registration.entityRegistry,
      api.captureAuthorityReferenceUniverse({
        initial: f.initial,
        npcBirths: f.service,
        ownershipUniverse: world.universe,
        registration,
      }),
      registration,
    )
    const options = {
        references: f.references,
        allocations: reference.allocations,
        manager: f.manager,
        registry: registration.entityRegistry,
      },
      plan = api.readAuthorityNpcSpatialPlan(world.spatialPlan, options)
    assert.equal(plan.mode, 'restore')
    assert.equal(plan.operations.length, 0)
    reference.discard()
    resources.discard()
    assert.throws(() => api.readAuthorityNpcSpatialPlan(world.spatialPlan, options), /expired/)
  } finally {
    reference?.discard()
    resources.discard()
  }
})
