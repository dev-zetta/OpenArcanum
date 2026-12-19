// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored copy/coordinator fixtures; no retail payloads.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as Manager} from './shared/entity/Manager'; export {default as Entity} from './shared/entity/Entity';
    export {default as AuthorityNpcBirths,readAuthorityNpcSpatialPlan,readAuthorityNpcSourceMemberNative} from './server/authority/AuthorityNpcBirths';
    export {default as References,prepareAuthorityRuntimeReferenceRegistrationUniverse,withAuthorityRuntimeReferenceRegistrationUniverse,reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier} from './server/authority/AuthorityRuntimeReferences';
    export {default as InventoryOwnership,readInventoryGeneratedAmmoPlacement} from './server/authority/InventoryOwnership'; export {buildOriginalInventoryOccupancy} from './server/trade/OriginalInventoryGrid'; export {default as Flags} from './shared/Flags';
    export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as AuthorityContainerBirths} from './server/authority/AuthorityContainerBirths'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths'; export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions'; export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle'; export {default as ScriptEngine} from './shared/scripting/ScriptEngine'; export {loadOriginalContainerBirthContent} from './server/authority/OriginalContainerBirthContent'; export {loadOriginalInventoryRecipes} from './server/authority/OriginalInventoryRecipeContent'; export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export * from './server/authority/AuthorityReferenceUniverse';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalNpcCopyEcs';
    export {createAuthorityRawPlanningData,readAuthorityRawPlanningField,assertAuthorityRawPlanningData,disposeAuthorityRawPlanningData} from './server/authority/AuthorityRawPlanningData';
    export * from './server/authority/SourceMembershipSnapshot';
    export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer'; export {CHECKPOINT_RULES_VERSION} from './server/authority/ContentIdentity';
    export {default as Conversations} from './server/authority/OriginalConversations';
    export * as dialogueSyntax from './server/dialogue/OriginalDialogueSyntax';
    export * as dialogueText from './server/dialogue/OriginalDialogueText';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-npc-births.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function source() {
  // Independently authored source-shaped documents. No original payloads.
  const seedId = 'Owned/Sector/0/0/Npc/seed.json',
    types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo']
  const prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
  const children = types.map((type, slot) => ({
    sourceId: `Owned/source/${type}/child-${slot}.json`,
    sourceSha256: String(slot + 1).repeat(64),
    slots: slot === 2 ? { '1': { scriptId: null, flags: 3, counters: [4, 3, 2, 1] } } : {},
    raw: {
      Base: {
        type,
        prototype: prototypes[slot],
        location: slot === 6 ? [70, 17] : [12 + slot, 18],
        offset: [slot ? -slot * 2 : 0, slot * 3],
        flags: ['Inventory', 'Flat', 'NoBlock'],
      },
      Item: { parent: seedId, invLocation: slot === 0 ? 1006 : slot === 1 ? 1004 : slot - 2, flags: [] },
      Visual: { render: { flags: [] }, classes: { current: { type: 'Item', number: slot, frame: 0 } } },
      [type]: { flags: [], ...(type === 'Ammo' ? { quantity: 12 } : {}) },
    },
  }))
  return {
    profile: 'source-gaylin-generator-copy-v1',
    npc: {
      sourceId: seedId,
      sourceSha256: 'a'.repeat(64),
      slots: {
        '9': { scriptId: 'arcanum:2816', flags: 7, counters: [1, 2, 3, 4] },
        '10': { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
      },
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
          effectIds: [79, 330, 66],
          effectCauses: [2, 9, 0],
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
    children,
  }
}
async function fixture(
  withOriginalAi = false,
  finalWorld?: { events: string[]; fault?: boolean; observe?(world: any, registration: any): void },
  withBornGoldReferences = false,
  withPooledGoldBootstrap = false,
  withOwnedRegistry = false,
) {
  const input = source(),
    captured = api.captureOriginalNpcCopySource(input),
    events = new EventEmitter(),
    documents = new Map<string, any>()
  for (const member of [input.npc, ...input.children]) documents.set(String(member.raw.Base.prototype), member.raw)
  const playerRaw = {
    Base: { type: 'Pc', prototype: 16086, location: [10, 17], offset: [0, 0], flags: [] },
    Critter: {
      inventory: [],
      inventoryIndex: 0,
      inventorySource: 0,
      flags: [],
      ...(withBornGoldReferences || withPooledGoldBootstrap ? { goldId: null } : {}),
    },
    Pc: { flags: [] },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'Human',
          gender: 'Male',
          armor: 'Underwear',
          weapon: 'Unarmed',
          shield: 'None',
          animation: 'Stand',
          stage: 'South',
          frame: 0,
        },
      },
      render: { flags: [] },
    },
  }
  documents.set('16086', playerRaw)
  if (withBornGoldReferences || withPooledGoldBootstrap)
    documents.set('9076', {
      Base: { type: 'Gold', prototype: 9076, location: [10, 17], offset: [0, 0], flags: ['Flat', 'NoBlock'] },
      Item: { parent: null, invLocation: 0, weight: 0, worth: 1, magicWeightAdj: 0, magicTechComplexity: 0, flags: [] },
      Gold: { quantity: 1, flags: [] },
      Spell: { flags: [] },
    })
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
    entities: any[] = [],
    notifications: any[] = []
  const key = (x: number, y: number) => `${Math.floor(x / 64)},${Math.floor(y / 64)}`
  const map = {
    id: 'Owned',
    world: { events },
    entityManager: manager,
    width: 2,
    height: 1,
    getTile(x: number, y: number) {
      return tiles.get(`${x},${y}`)
    },
    getSectorFromLocation(location: any) {
      return sectors.get(key(location.x, location.y))
    },
  }
  const attach = (entity: any, sourceId: string) => {
    entity.map = map
    entity.sourcePath = sourceId
    const { x, y } = entity.base.location,
      tile = tiles.get(`${x},${y}`) || { type: 'floor' },
      sector = sectors.get(key(x, y)) || { entities: new Map() }
    tiles.set(`${x},${y}`, tile)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    sectors.set(key(x, y), sector)
    sector.entities.set(entity.id, entity)
  }
  const player = await manager.newEntity('0', structuredClone(playerRaw))
  attach(player, '16086.json')
  for (const member of [input.npc, ...input.children]) {
    const entity = await manager.newEntity(member.sourceId, structuredClone(member.raw))
    attach(entity, member.sourceId)
    entities.push(entity)
  }
  if (withOwnedRegistry) manager.enableAuthorityRegistry()
  const ownership = new api.InventoryOwnership(map, player, { getCarryCapacity: () => 4000 })
  ownership.validateCurrent()
  const referenceUniverses = new Set<any>(),
    referenceEvents: string[] = [],
    bornGoldId = 'authority:gold:1'
  let initialReferences: any, gold: any, bornGold: any, generatedReferences: any
  if (withBornGoldReferences) {
    const maps = api.bindAuthorityWorld(new Map([[map.id, map]]), map).maps
    // The original nine allocations are pinned before currency introduces a
    // tenth object. The pile must be classified by its genuine Gold birth.
    assert.equal(manager.entities.size, 9)
    initialReferences = api.captureAuthorityReferenceInitialWorld({
      manager,
      maps,
      player,
      modernInitial: entities,
      contentIdentity: 'c'.repeat(64),
    })
    gold = new api.AuthorityGold({
      ownership,
      factory: manager,
      existingIds: [],
      recipientIds: [player.sourcePath],
      cacheOwnerIds: [player.sourcePath],
      template: { basicPrototypeId: 9056, prototypeId: 9076, raw: { Base: { prototype: 9076 } } },
      insertionProfile: 'owned-single-cell-v1',
      lifecycle: () => {
        throw new Error('No Gold item operation in NPC reference composition')
      },
      invokeHook: () => true,
    })
    const saved = gold.checkpoint(),
      inventory = ownership.checkpointStates()
    saved.allocator = 2
    saved.births.push({
      id: bornGoldId,
      sequence: 1,
      prototypeId: 9076,
      mapId: map.id,
      location: [10, 17],
      terrainIdentity: null,
    })
    saved.quantities.push({ id: bornGoldId, quantity: 3 })
    const owner = inventory.owners.find((row: any) => row.id === player.sourcePath),
      cache = saved.caches.find((row: any) => row.id === player.sourcePath)
    owner.items.push({ id: bornGoldId, slot: 0 })
    owner.inventoryIndex = 1
    cache.goldId = bornGoldId
    inventory.items.push({ id: bornGoldId, parent: player.sourcePath, groundLocation: null })
    const resources = gold.stageRestore(saved, inventory),
      placements = new api.AuthoritySectorPlacement(),
      candidate = resources.prepare(placements),
      registration = candidate.registration,
      registry = registration.entityRegistry,
      sectors = placements.prepare()
    try {
      const universe = api.captureAuthorityReferenceUniverse({
        initial: initialReferences,
        gold,
        registration,
        goldOwnershipUniverse: candidate.universe,
      })
      referenceUniverses.add(universe)
      const before = api.readAuthorityReferenceUniverse(universe, manager, registry)
      assert.equal(before.length, 10)
      assert.equal(before.filter((row: any) => row.lineage.kind === 'gold-birth').length, 1)
      registration.preflight()
      registration.apply()
      candidate.ownership.apply()
      sectors.apply()
      candidate.currency.apply()
      bornGold = registry.get(bornGoldId)
      assert.equal(
        api.readAuthorityReferenceUniverse(universe, manager, registry).find((row: any) => row.entity === bornGold)
          .lineage.kind,
        'gold-birth',
      )
      registration.publish()
      universe.publish()
      candidate.discard()
      gold.validateCurrent()
      ownership.validateCurrent()
      assert.equal(manager.entities.size, 10)
      assert.equal(gold.amount(player.sourcePath), 3)
    } catch (error) {
      candidate.discard()
      gold.clear()
      initialReferences.dispose()
      for (const universe of referenceUniverses) universe.dispose()
      throw error
    }
  }
  const aiControl = {
    hour: 15,
    distance: 0 as number | null,
    heartbeatOff: false,
    heartbeatSkip: false,
    lateFault: false,
    events: [] as string[],
    draws: [] as [number, number][],
  }
  const resolver = {
    contentIdentity: 'owned-npc-birth-scripts-v1',
    resolve: (id: string) =>
      id === 'arcanum:2816'
        ? {
            id,
            name: 'Owned generated hook',
            realm: 'server',
            entryPoints: {
              0() {
                return { kind: 'run-default' }
              },
            },
          }
        : id === 'owned:npc-heartbeat'
          ? {
              id,
              name: 'Owned orchestration heartbeat',
              realm: 'server',
              entryPoints: {
                0(ctx: import('../dist-types/shared/scripting/ScriptApi').ServerScriptContext) {
                  ctx.shared.variable(33).value++
                  if (aiControl.heartbeatOff) ctx.game.toggleOff(ctx.attachee!, true)
                  return { kind: aiControl.heartbeatSkip ? 'skip-default' : 'run-default' }
                },
              },
            }
          : undefined,
  }
  const scripts: any = Reflect.construct(api.AuthorityScripts, [map, player, resolver, undefined, () => {}])
  for (const member of [input.npc, ...input.children]) {
    const slots = new Map()
    for (const [slot, state] of Object.entries(member.slots) as [string, any][]) {
      slots.set(Number(slot), structuredClone(state))
      if (state.scriptId !== null) scripts.engine.registerAttachment(`${member.sourceId}#${slot}`, state)
    }
    scripts.bindings.set(member.sourceId, slots)
  }
  const content = {
    copySource: captured,
    definition: {
      contentIdentity: 'a'.repeat(64),
      sourceId: captured.npc.sourceId,
      mapId: 'Owned',
      location: [11, 17],
      packedData: -1200603008,
      npcFlags: 6815810,
    },
    templateHash: 'b'.repeat(64),
    birthTileWading: false,
  }
  let reviewed = true
  // This host proves orchestration only. Actual retail physics/equipment/target
  // admission belongs to the separately reviewed production host adapter.
  const flagBits = {
    WaypointsDay: 2,
    CheckWield: 64,
    CheckWeapon: 128,
    WaypointsBed: 512,
    Generated: 0x100000,
    GeneratorRate1: 0x200000,
    GeneratorRate2: 0x400000,
  }
  const readFlags = (graph: any) =>
    Object.entries(flagBits).reduce((value, [name, bit]) => (graph.npc.npc.flags.has(name) ? value | bit : value), 0)
  const runtime = (
    graph: any,
    draft?: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft & {
      objectIsOff(id: string): boolean
    },
  ) => ({
    npcFlags: readFlags(graph),
    lifecycle: {
      dead: false,
      turnBased: false,
      off: draft ? draft.objectIsOff(graph.npc.id) : (graph.npc.scriptOff ?? graph.npc.base.flags.has('Off')),
      dontDraw: false,
      stoned: false,
      unconscious: false,
      dialogue: false,
      busy: false,
      sleeping: false,
    },
  })
  const preparePhysicalFlags = (graph: any, before: number, after: number) => {
    const flags = graph.npc.npc.flags,
      descriptor = Object.getOwnPropertyDescriptor(flags, '_set')!,
      previous = descriptor.value as Set<string>,
      contents = [...previous]
    const next = new Set(
        Object.entries(flagBits)
          .filter(([, bit]) => (after & bit) !== 0)
          .map(([name]) => name),
      ),
      nextContents = [...next]
    let applied = false
    const check = (isAfter: boolean) => {
      assert.equal(flags._set, isAfter ? next : previous)
      assert.deepEqual([...previous], contents)
      assert.deepEqual([...next], nextContents)
      assert.equal(readFlags(graph), isAfter ? after : before)
    }
    return {
      apply() {
        check(false)
        Object.defineProperty(flags, '_set', { ...descriptor, value: next })
        applied = true
      },
      preflightRollback() {
        check(applied)
      },
      rollback() {
        if (applied) {
          check(true)
          Object.defineProperty(flags, '_set', descriptor)
          applied = false
        }
      },
      discard() {},
    }
  }
  // This independently authored social host owns flag truth and save data.
  // The AI snapshot only owns scheduling. Registration/restoration receives
  // the same candidate registry as ownership/scripts, never live-only lookup.
  type SocialRow = { id: string; active: boolean; npcFlags: number }
  let socialRows = new Map<string, SocialRow>()
  const baselineFlags = 0x700042
  const prepareSocial = (next: Map<string, SocialRow>, registry: Map<string, any>, lineage?: () => void) => {
    const previous = socialRows,
      previousRows = [...previous],
      nextRows = [...next]
    const writes = [...next.values()].map(row => {
      const npc = registry.get(row.id)
      assert.ok(npc, 'social uses the exact candidate NPC')
      return preparePhysicalFlags({ npc }, readFlags({ npc }), row.npcFlags)
    })
    let applied = 0,
      committed = false,
      published = false
    const check = (after: boolean) => {
      assert.equal(socialRows, after ? next : previous)
      assert.deepEqual([...previous], previousRows)
      assert.deepEqual([...next], nextRows)
      assert.equal(manager.entities, registry, 'social changes follow common registration')
      lineage?.()
    }
    const preflight = () => {
      check(committed)
      for (const write of writes) write.preflightRollback()
    }
    return {
      apply() {
        check(false)
        try {
          for (const write of writes) {
            write.apply()
            applied++
          }
          socialRows = next
          committed = true
        } catch (error) {
          while (applied) writes[--applied]!.rollback()
          throw error
        }
      },
      preflightRollback: preflight,
      rollback() {
        if (published) throw new Error('published owned social')
        preflight()
        while (applied) writes[--applied]!.rollback()
        socialRows = previous
        committed = false
      },
      publish() {
        assert.equal(committed, true)
        preflight()
        published = true
      },
      discard() {
        assert.equal(committed, false)
      },
    }
  }
  const socialUniverse = (universe: any, saved?: any) => {
    if (withOwnedRegistry)
      assert.equal(
        api.matchesImmutableSourceMembershipSnapshot(
          universe.entityRegistry,
          api.captureSourceMembershipSnapshot(universe.entityRegistry),
        ),
        true,
      )
    else assert.ok(universe.entityRegistry instanceof Map)
    const restored =
      saved === undefined ? undefined : new Map<string, SocialRow>(saved.flags.map((row: SocialRow) => [row.id, row]))
    if (restored) assert.equal(restored.size, saved.flags.length)
    const next = new Map<string, SocialRow>()
    for (const actor of universe.actors) {
      const existing = restored?.get(actor.id),
        previous = socialRows.get(actor.id)
      if (restored && actor.active) assert.ok(existing, 'active copy must have saved social flags')
      if (existing) assert.equal(existing.active, actor.active)
      const npcFlags = restored
        ? (existing?.npcFlags ?? baselineFlags)
        : actor.active && previous?.active
          ? previous.npcFlags
          : baselineFlags
      assert.equal((npcFlags & ~0x2c0) >>> 0, 0x700002)
      if (!actor.active)
        assert.equal(npcFlags, baselineFlags, 'inactive future social state resets to source birth flags')
      next.set(actor.id, { id: actor.id, active: actor.active, npcFlags })
    }
    for (const id of restored?.keys() ?? [])
      assert.ok(next.has(id), 'saved social identity must belong to candidate universe')
    return prepareSocial(next, universe.entityRegistry, () => {
      for (const actor of universe.actors) universe.assertLineage(actor, universe.entityRegistry.get(actor.id))
    })
  }
  const social = {
    snapshot: () => ({ version: 1, flags: structuredClone([...socialRows.values()]) }),
    readFlags(id: string) {
      const row = socialRows.get(id),
        npc = manager.entities.get(id)
      assert.ok(row)
      assert.ok(npc)
      assert.equal(readFlags({ npc }), row.npcFlags, 'owned social physical flag projection changed')
      return { npcFlags: row.npcFlags, critterFlags2: 0 }
    },
    prepareGeneratedRegistration: (universe: any) => socialUniverse(universe),
    prepareRestore(saved: any, universe: any) {
      assert.equal(saved.version, 1)
      return socialUniverse(universe, saved)
    },
    prepareFlags(graph: any, before: number, after: number) {
      const row = socialRows.get(graph.npc.id)
      assert.ok(row?.active)
      assert.equal(row.npcFlags, before)
      return prepareSocial(new Map(socialRows).set(row.id, { ...row, npcFlags: after }), manager.entities)
    },
    assertCurrent(graph: any) {
      const row = socialRows.get(graph.npc.id)
      assert.ok(row?.active)
      assert.equal(readFlags(graph), row.npcFlags)
    },
  }
  const originalAi = {
    runtime,
    context(graph: any, clockGameMs: number) {
      return {
        ...runtime(graph),
        clockGameMs,
        hour: aiControl.hour,
        nearestDistance: aiControl.distance,
        sameMap: true,
        regionPolicy: 'server-loaded-region-v1',
      }
    },
    host(
      graph: any,
      draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft & {
        objectIsOff(id: string): boolean
      },
    ) {
      return {
        assertCurrent() {
          social.assertCurrent(graph)
        },
        heartbeat() {
          aiControl.events.push('heartbeat')
          return draft.invoke({ scriptId: 'owned:npc-heartbeat', attacheeId: graph.npc.id })
        },
        readRuntime() {
          return runtime(graph, draft)
        },
        random(min: number, max: number) {
          aiControl.draws.push([min, max])
          return draft.random(min, max)
        },
        prepareNpcFlags(before: number, after: number) {
          return social.prepareFlags(graph, before, after)
        },
        ...Object.fromEntries(
          [
            'assertFarIdle',
            'assertCheckWieldUnchanged',
            'assertHealthyNoFollowers',
            'assertPeacefulTargets',
            'assertStandpoint',
            'assertNoBed',
            'assertNoAutoAnimates',
            'assertNoOverlap',
            'assertNoPickup',
          ].map(name => [
            name,
            () => {
              aiControl.events.push(name)
            },
          ]),
        ),
      }
    },
  }
  if (withOriginalAi) {
    const prepare = scripts.engine.prepareDraft.bind(scripts.engine)
    scripts.engine.prepareDraft = (
      callback: (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => void,
      where: unknown,
    ) =>
      prepare((draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
        const result = callback(draft)
        if (aiControl.lateFault)
          draft.enlist({
            apply() {
              throw new Error('owned late AI application fault')
            },
            rollback() {},
          })
        return result
      }, where)
  }
  const service = new api.AuthorityNpcBirths({
    content,
    map,
    manager,
    npc: entities[0],
    children: entities.slice(1),
    ownership,
    scripts,
    clockGameMs: 0,
    nearestDistance: 0,
    ...(withBornGoldReferences
      ? {
          prepareFinalizedWorld: (world: any, registration: any) => {
            assert.equal(manager.entities.size, 10)
            assert.equal(registration.entityRegistry.size, 18)
            assert.equal(registration.entityRegistry === world.entities, true)
            assert.ok(world.universe.generated)
            // This genuinely minted NPC ownership partition is deliberately not a
            // Gold restore capability. The combined reference host must route it
            // only to the copy service and review the already committed pile live.
            assert.throws(
              () => gold.referenceMember(bornGold, { universe: world.universe }),
              /unreviewed or expired born Gold restore universe/,
            )
            const universe = api.captureAuthorityReferenceUniverse({
              initial: initialReferences,
              npcBirths: service,
              gold,
              registration,
              ownershipUniverse: world.universe,
            })
            referenceUniverses.add(universe)
            generatedReferences = universe
            const check = (phase: string) => {
              const rows = api.readAuthorityReferenceUniverse(universe, manager, registration.entityRegistry),
                copies = rows.filter((row: any) => row.lineage.kind === 'npc-copy'),
                currency = rows.filter((row: any) => row.lineage.kind === 'gold-birth')
              assert.equal(rows.length, 18)
              assert.equal(copies.length, 8)
              assert.equal(currency.length, 1)
              assert.equal(currency[0].entity === bornGold, true)
              assert.equal(currency[0].active, true)
              assert.equal(
                rows.filter((row: any) => row.lineage.kind === 'initial-modern' || row.lineage.kind === 'controlled')
                  .length,
                9,
              )
              for (const row of copies) {
                assert.equal(row.active, true)
                assert.equal(registration.entityRegistry.get(row.entity.id) === row.entity, true)
                row.assertCurrent()
              }
              currency[0].assertCurrent()
              referenceEvents.push(phase)
            }
            check('prepare')
            let applied = false,
              published = false
            return {
              preflightApply() {
                assert.equal(manager.entities.size, 10)
                check('preflight')
              },
              apply() {
                assert.equal(manager.entities.size, 18)
                world.assertApplied()
                assert.equal(notifications.length, 0)
                check('apply')
                applied = true
              },
              preflightRollback() {
                assert.equal(applied, true)
              },
              rollback() {
                assert.equal(published, false)
                applied = false
              },
              publish() {
                assert.equal(applied, true)
                assert.equal(notifications.length, 8)
                universe.publish()
                check('publish')
                published = true
              },
              discard() {
                if (!published) universe.dispose()
              },
            }
          },
        }
      : finalWorld
        ? {
            prepareFinalizedWorld: (world: any, registration: any) => {
              finalWorld.events.push('prepare')
              assert.equal(manager.entities.size, 9)
              assert.equal(registration.entityRegistry.size, 17)
              assert.equal(registration.entityRegistry === world.entities, true)
              finalWorld.observe?.(world, registration)
              let applied = false
              return {
                preflightApply() {
                  finalWorld.events.push('preflight')
                  assert.equal(manager.entities.size, 9)
                },
                apply() {
                  finalWorld.events.push('apply')
                  assert.equal(manager.entities.size, 17)
                  world.assertApplied()
                  assert.equal(notifications.length, 0)
                  applied = true
                  if (finalWorld.fault) throw new Error('owned final world failure')
                },
                preflightRollback() {
                  assert.equal(applied, true)
                },
                rollback() {
                  finalWorld.events.push('rollback')
                  assert.equal(manager.entities.size, 17)
                  applied = false
                },
                publish() {
                  finalWorld.events.push('publish')
                  assert.equal(applied, true)
                  assert.equal(notifications.length, 8)
                },
                discard() {
                  finalWorld.events.push('discard')
                },
              }
            },
          }
        : {}),
    social,
    ...(withOriginalAi ? { originalAi } : {}),
    reviewSource: () => reviewed,
  })
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, (entity: any) => notifications.push(entity))
  const context = (clockGameMs = 250, extra: any = {}) => ({
    clockGameMs,
    nearestDistance: 0,
    day: true,
    generatorDisabled: false,
    sourceRect: { x: 50, y: 50, width: 10, height: 20 },
    viewports: [{ x: 100, y: 100, width: 50, height: 50 }],
    visibility: 'original-single-viewport',
    ...extra,
  })
  const snapshot = () => ({
    births: service.snapshot(),
    ownership: ownership.checkpointStates(),
    scripts: scripts.snapshot(),
    social: social.snapshot(),
  })
  const restore = (saved: any, clockGameMs = 250, extra: any[] = []) => {
    const resources = service.stageRestore(saved.births, clockGameMs),
      parent = extra.length ? manager.prepareStagedEntities(extra) : undefined
    const registration = manager.prepareStagedEntities(resources.allocations, parent),
      sectorsDraft = new api.AuthoritySectorPlacement(),
      world = resources.prepare(registration, sectorsDraft)
    const inventory = ownership.validateCheckpoint(saved.ownership, sectorsDraft, world.universe),
      sourceScripts = scripts.prepareRestore(saved.scripts, undefined, world.scripts),
      sectors = sectorsDraft.prepare(),
      socialState = social.prepareRestore(saved.social, world.socialUniverse)
    const steps = [
      registration,
      inventory,
      sectors,
      world,
      { apply: () => scripts.restore(sourceScripts), rollback: () => scripts.rollbackRestore(sourceScripts) },
      socialState,
    ]
    let applied = 0,
      published = false
    const preflight = () => {
      registration.preflight()
      inventory.preflight(true)
      sectors.preflight(true)
      world.preflightRollback()
      sourceScripts.transaction.preflightRollback()
      sourceScripts.metadata.preflight(true)
      socialState.preflightRollback()
    }
    return {
      resources,
      world,
      registration,
      inventory,
      sourceScripts,
      apply() {
        try {
          for (const step of steps) {
            step.apply()
            applied++
          }
          world.assertApplied()
          ownership.validateCurrent()
        } catch (error) {
          this.rollback()
          throw error
        }
      },
      rollback() {
        if (published) throw new Error('published')
        if (applied === steps.length) preflight()
        while (applied) steps[--applied].rollback()
      },
      publish() {
        preflight()
        socialState.publish()
        world.publish()
        sourceScripts.transaction.flushEffects()
        registration.publish()
        published = true
      },
      discard() {
        sourceScripts.transaction.rollback()
        resources.discard()
      },
    }
  }
  const tickAt = (clockGameMs: number) => {
    assert.ok(clockGameMs >= scripts.engine.clockMs)
    while (scripts.engine.clockMs < clockGameMs) {
      const tx = scripts.engine.prepareAdvance(Math.min(250, (clockGameMs - scripts.engine.clockMs) / 8))
      tx.commit()
      tx.flushEffects()
    }
    return service.tick(context(scripts.engine.clockMs))
  }
  const f: any = {
    input,
    captured,
    content,
    manager,
    map,
    player,
    entities,
    ownership,
    scripts,
    service,
    context,
    snapshot,
    restore,
    tiles,
    sectors,
    notifications,
    documents,
    playerRaw,
    aiControl,
    tickAt,
    readFlags,
    social,
    setReview(value: boolean) {
      reviewed = value
    },
    ...(withBornGoldReferences
      ? {
          gold,
          bornGold,
          referenceEvents,
          readGeneratedReferenceMembers() {
            assert.equal(generatedReferences !== undefined, true, 'the actual finalizer published a captured universe')
            return api.readAuthorityReferenceUniverse(generatedReferences, manager, manager.entities)
          },
          close() {
            try {
              service.dispose()
              scripts.dispose()
              for (const universe of referenceUniverses) universe.dispose()
              initialReferences.dispose()
              gold.clear()
              for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
            } finally {
              referenceUniverses.clear()
              referenceEvents.length = 0
              entities.length = 0
              notifications.length = 0
              documents.clear()
              tiles.clear()
              sectors.clear()
              initialReferences = gold = bornGold = generatedReferences = undefined
              for (const key of Object.keys(f)) delete f[key]
            }
          },
        }
      : {}),
  }
  return f
}

test('a committed born Gold pile keeps its lineage when a later genuine NPC copy joins the reference universe', async t => {
  const cell = { current: await fixture(false, undefined, true) }
  t.after(() => {
    const current = cell.current
    cell.current = null
    current?.close()
  })
  const f = cell.current,
    pile = f.bornGold
  assert.equal(f.manager.entities.size, 10)
  assert.equal(f.service.projection().objects.length, 0)
  assert.equal(f.gold.referenceMember(pile).active, true)
  assert.equal(f.service.tick(f.context()), true)
  assert.deepEqual(f.referenceEvents, ['prepare', 'preflight', 'apply', 'publish'])
  const rows = f.readGeneratedReferenceMembers()
  assert.equal(rows.length, 18)
  assert.equal(rows.filter((row: any) => row.lineage.kind === 'npc-copy').length, 8)
  const currency = rows.filter((row: any) => row.lineage.kind === 'gold-birth')
  assert.equal(currency.length, 1)
  assert.equal(currency[0].entity === pile, true)
  currency[0].assertCurrent()
  assert.equal(f.manager.entities.get(pile.id) === pile, true)
  assert.equal(f.gold.amount(f.player.sourcePath), 3)
  assert.equal(f.service.projection().objects.length, 1)
  assert.equal(f.notifications.length, 8)
})

test('NPC final-world state joins after registration and metadata and publishes after the complete birth', async () => {
  const control = { events: [] as string[] },
    f = await fixture(false, control)
  assert.equal(f.service.tick(f.context()), true)
  assert.deepEqual(control.events, ['prepare', 'preflight', 'apply', 'publish', 'discard'])
  f.scripts.dispose()
  f.service.dispose()
})
test('a failing NPC final-world participant rolls back itself before its allocation and ownership hosts', async () => {
  const control = { events: [] as string[], fault: true },
    f = await fixture(false, control),
    before = f.snapshot(),
    registry = f.manager.entities
  assert.throws(() => f.service.tick(f.context()), /owned final world failure/)
  assert.deepEqual(control.events, ['prepare', 'preflight', 'apply', 'rollback', 'discard'])
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.snapshot(), before)
  assert.equal(f.notifications.length, 0)
  control.fault = false
  control.events.length = 0
  assert.equal(f.service.tick(f.context()), true)
  assert.deepEqual(control.events, ['prepare', 'preflight', 'apply', 'publish', 'discard'])
  f.scripts.dispose()
  f.service.dispose()
})
test('original delay and visibility gate register nothing early, then publish one atomic eight-object graph with private children', async () => {
  const f = await fixture(),
    before = f.snapshot(),
    registry = f.manager.entities
  assert.equal(f.service.tick(f.context(249)), false)
  assert.equal(f.manager.entities, registry)
  assert.deepEqual(f.snapshot(), before)
  assert.equal(f.service.tick(f.context(250)), true)
  assert.equal(f.manager.entities.size, 17)
  assert.equal(f.notifications.length, 8)
  const projection = f.service.projection(),
    npc = f.manager.entities.get(projection.objects[0].id)
  assert.equal(projection.templates.length, 1)
  assert.equal(projection.objects.length, 1)
  assert.equal(projection.objects[0].off, false)
  assert.equal(npc.critter.inventory.length, 7)
  assert.equal(f.ownership.ownedEntries(npc.id).length, 7)
  assert.equal(f.scripts.hasDialogHook(npc.id), true)
  assert.deepEqual(f.scripts.bindings.get(npc.id).get(10), { scriptId: null, flags: 0, counters: [0, 0, 0, 0] })
  for (const child of npc.critter.inventory) assert.equal(JSON.stringify(projection).includes(child.id), false)
  assert.deepEqual(f.ownership.actorInventory().items, [])
  f.scripts.dispose()
  f.service.dispose()
})
test('on-screen source gate schedules retry without creating objects and unsupported first AI faults at its exact saved deadline', async () => {
  const f = await fixture(),
    before = f.manager.entities
  assert.equal(f.service.tick(f.context(250, { viewports: [{ x: 0, y: 0, width: 100, height: 100 }] })), false)
  assert.equal(f.manager.entities, before)
  const next = f.service.snapshot().generator.nextCheckGameMs
  assert.equal(f.service.tick(f.context(next)), true)
  const birth = f.service.snapshot().retained[0].birth
  assert.equal(f.service.tick(f.context(birth.initialAiDueGameMs - 1)), false)
  assert.throws(
    () => f.service.tick(f.context(birth.initialAiDueGameMs)),
    (error: any) => error.code === 'UNSUPPORTED_ORIGINAL_AI',
  )
  assert.equal(f.service.projection().objects.length, 1)
  f.scripts.dispose()
  f.service.dispose()
})
test('late script-registration failure restores exact registries, ownership, sectors and allocator counts before retry', async () => {
  const f = await fixture(),
    before = f.snapshot(),
    registry = f.manager.entities,
    owners = f.ownership.owners,
    items = f.ownership.items,
    pools = f.manager.poolStats(),
    sectorRefs = [...f.sectors.values()].map(sector => sector.entities),
    register = f.scripts.prepareGeneratedRegistration.bind(f.scripts)
  f.scripts.prepareGeneratedRegistration = (value: any) => {
    const original = register(value)
    return {
      ...original,
      apply() {
        throw new Error('owned last-stage failure')
      },
    }
  }
  assert.throws(() => f.service.tick(f.context()), /owned last-stage failure/)
  assert.equal(f.manager.entities, registry)
  assert.equal(f.ownership.owners, owners)
  assert.equal(f.ownership.items, items)
  assert.deepEqual(f.snapshot(), before)
  assert.deepEqual(
    [...f.sectors.values()].map(sector => sector.entities),
    sectorRefs,
  )
  assert.deepEqual(f.manager.poolStats(), pools)
  assert.equal(f.notifications.length, 0)
  f.scripts.prepareGeneratedRegistration = register
  assert.equal(f.service.tick(f.context()), true)
  f.scripts.dispose()
  f.service.dispose()
})
test('rewind retains exact objects off and replay reactivates them without seed flash, duplicate allocation or lost child state', async () => {
  const f = await fixture(),
    prebirth = f.snapshot()
  f.service.tick(f.context())
  const born = f.snapshot(),
    row = f.service.projection().objects[0],
    npc = f.manager.entities.get(row.id),
    children = npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id)),
    pools = f.manager.poolStats()
  const rewind = f.restore(prebirth, 0)
  rewind.apply()
  rewind.publish()
  assert.equal(f.manager.entities.get(row.id), npc)
  assert.equal(f.service.projection().objects[0].off, true)
  assert.equal(f.scripts.hasDialogHook(row.id), false)
  assert.equal(f.ownership.owners.has(row.id), false)
  const replay = f.restore(born)
  replay.apply()
  replay.publish()
  assert.equal(f.manager.entities.get(row.id), npc)
  assert.equal(f.service.projection().objects[0].off, false)
  assert.equal(f.scripts.hasDialogHook(row.id), true)
  assert.deepEqual(
    npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id)),
    children,
  )
  assert.deepEqual(f.manager.poolStats(), pools)
  assert.equal(f.notifications.length, 8)
  f.scripts.dispose()
  f.service.dispose()
})
test('fresh checkpoint restoration stages common registration before ownership/scripts and preserves saved instance state', async () => {
  const f = await fixture()
  f.service.tick(f.context())
  const saved = f.snapshot(),
    id = f.service.projection().objects[0].id
  const fresh = await fixture(),
    tx = fresh.restore(saved)
  assert.equal(fresh.manager.entities.size, 9)
  assert.equal(tx.resources.allocations.length, 8)
  assert.equal(tx.world.entities.get(id).id, id)
  tx.apply()
  tx.publish()
  assert.equal(fresh.manager.entities.size, 17)
  assert.notEqual(fresh.manager.entities.get(id), f.manager.entities.get(id))
  assert.deepEqual(fresh.snapshot(), saved)
  assert.equal(fresh.service.projection().objects[0].off, false)
  assert.equal(fresh.notifications.length, 8)
  f.scripts.dispose()
  f.service.dispose()
  fresh.scripts.dispose()
  fresh.service.dispose()
})
test('source review and malformed retained checkpoints reject without leaking reserved objects or pending-state poison', async () => {
  const f = await fixture(),
    baseline = f.snapshot(),
    registry = f.manager.entities,
    pools = f.manager.poolStats()
  f.setReview(false)
  assert.throws(() => f.service.tick(f.context()), /source initialization review/)
  assert.equal(f.manager.entities, registry)
  assert.deepEqual(f.manager.poolStats(), pools)
  f.setReview(true)
  f.service.tick(f.context())
  const born = f.snapshot(),
    bad = structuredClone(born)
  bad.births.retained[0].birth.id += '-forged'
  assert.throws(() => f.service.stageRestore(bad.births, 250), /saved birth/)
  const restore = f.restore(baseline, 0)
  restore.apply()
  restore.publish()
  assert.equal(f.service.projection().objects[0].off, true)
  f.scripts.dispose()
  f.service.dispose()
})
async function serverFixture(t: import('node:test').TestContext) {
  const fs = require('node:fs/promises') as typeof import('node:fs/promises'),
    os = require('node:os') as typeof import('node:os')
  const { zip } = require('../../../examples/inventory-workshop/generate.cts') as {
    zip(entries: [string, Buffer][]): Buffer
  }
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-owned-npc-birth-server-')),
    files = new Map<string, Buffer>(),
    input = source(),
    servers: any[] = []
  // Canonical sector paths are authored here for the real GameWorld loader.
  input.children.forEach((child: any, index: number) => {
    const [x, y] = child.raw.Base.location
    child.sourceId = `Owned/Sector/${Math.floor(x / 64)}/${Math.floor(y / 64)}/${child.raw.Base.type}/owned-child-${index}.json`
  })
  input.npc.raw.Critter.inventory = input.children.map((child: any, slot: number) => ({ id: child.sourceId, slot }))
  input.npc.raw.Critter.arrowsId = input.children[6]!.sourceId
  const put = (name: string, value: unknown) => files.set(name, Buffer.from(JSON.stringify(value)))
  const playerRaw = {
    Base: { type: 'Pc', prototype: 16086, location: [10, 17], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    Pc: { flags: [] },
    Visual: {
      classes: {
        current: {
          type: 'Critter',
          race: 'Human',
          gender: 'Male',
          armor: 'Underwear',
          weapon: 'Unarmed',
          shield: 'None',
          animation: 'Stand',
          stage: 'South',
          frame: 0,
        },
      },
      render: { flags: [] },
    },
  }
  put('16086.json', playerRaw)
  put('Prototypes/Pc/16086.json', playerRaw)
  put('Owned/Map.json', { width: 2, height: 2, startLocation: [10, 17] })
  for (let x = 0; x < 2; x++)
    for (let y = 0; y < 2; y++)
      put(`Owned/Sector/${x}/${y}/Sector.json`, {
        tiles: Array.from({ length: 64 }, () =>
          Array.from({ length: 64 }, () => ({ type: 'Tile', resource: 'owned-floor' })),
        ),
        lights: [],
        roof: [],
      })
  for (const member of [input.npc, ...input.children]) {
    put(member.sourceId, member.raw)
    put(`Prototypes/${member.raw.Base.type}/${member.raw.Base.prototype}.json`, member.raw)
  }
  files.set('archives/Prototypes.zip', zip([...files].filter(([name]) => name.startsWith('Prototypes/'))))
  files.set('archives/Owned.zip', zip([...files].filter(([name]) => name.startsWith('Owned/'))))
  for (const [name, bytes] of files) {
    const p = path.join(directory, name)
    await fs.mkdir(path.dirname(p), { recursive: true })
    await fs.writeFile(p, bytes)
  }
  t.after(async () => {
    for (const server of servers.reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const create = async () => {
    const server = api.createAuthorityServer({ dataPath: directory, mapId: 'Owned', tickMs: 1000 })
    servers.push(server)
    await server.loadWorld()
    const manager = server.map.entityManager,
      all = [...manager.entities.values()] as any[],
      npc = all.find(entity => entity.sourcePath === input.npc.sourceId),
      children = input.children.map((child: any) => all.find(entity => entity.sourcePath === child.sourceId))
    assert.ok(npc)
    assert.ok(children.every(Boolean))
    server.scripts.dispose()
    const resolver = {
      contentIdentity: 'owned-server-generated-scripts-v1',
      resolve: (id: string) =>
        id === 'arcanum:2816'
          ? {
              id,
              name: 'Owned generated hook',
              realm: 'server',
              entryPoints: {
                0() {
                  return { kind: 'run-default' }
                },
              },
            }
          : undefined,
    }
    server.scripts = Reflect.construct(api.AuthorityScripts, [server.map, server.player, resolver, undefined, () => {}])
    for (const member of [input.npc, ...input.children]) {
      const slots = new Map()
      for (const [slot, state] of Object.entries(member.slots) as [string, any][]) {
        slots.set(Number(slot), structuredClone(state))
        if (state.scriptId !== null) server.scripts.engine.registerAttachment(`${member.sourceId}#${slot}`, state)
      }
      server.scripts.bindings.set(member.sourceId, slots)
    }
    const content = {
      copySource: api.captureOriginalNpcCopySource(input),
      definition: {
        contentIdentity: 'c'.repeat(64),
        sourceId: input.npc.sourceId,
        mapId: 'Owned',
        location: [11, 17],
        packedData: -1200603008,
        npcFlags: 6815810,
      },
      templateHash: 'd'.repeat(64),
      birthTileWading: false,
    }
    server.npcBirths = new api.AuthorityNpcBirths({
      content,
      map: server.map,
      manager,
      npc,
      children,
      ownership: server.ownership,
      scripts: server.scripts,
      clockGameMs: 0,
      nearestDistance: 0,
      reviewSource: () => true,
      prepareFinalizedWorld: (world: any, registration: any) => {
        const universe = server.captureReferenceUniverse({ registration, ownershipUniverse: world.universe })
        try {
          return server.liveReferences.prepareUniverse(registration.entityRegistry, universe, registration)
        } catch (error) {
          universe.dispose()
          throw error
        }
      },
    })
    return server
  }
  const birth = (server: any, time = 250) => {
    assert.equal(time >= server.scripts.clockMs, true)
    const advance = server.scripts.engine.prepareAdvance((time - server.scripts.clockMs) / 8)
    advance.commit()
    advance.flushEffects()
    assert.equal(server.scripts.clockMs, time, 'fixture target is the native game clock, not elapsed milliseconds')
    if (server.calendar) {
      const calendar = server.calendar.prepareAdvance(time)
      calendar.apply()
      calendar.publish()
      calendar.discard()
    }
    // Even an unsupported combat profile owns the real shared resource clock.
    // Advance the canonical service through its actual transaction rather than
    // repairing the saved resource document after a scripts-only fixture tick.
    const combat = server.combat.tick(time)
    combat.transaction.apply()
    combat.transaction.publish()
    combat.transaction.discard()
    assert.equal(server.resources.snapshot().clockMs, time)
    const changed = server.npcBirths.tick({
      clockGameMs: time,
      nearestDistance: 0,
      day: true,
      generatorDisabled: false,
      sourceRect: { x: 50, y: 50, width: 10, height: 20 },
      viewports: [{ x: 100, y: 100, width: 50, height: 50 }],
      visibility: 'original-single-viewport',
    })
    server.syncAi()
    return changed
  }
  return { create, birth }
}
test('real authority checkpoint path saves before birth, rewinds retained identities, replays and restores into a fresh host', async t => {
  const f = await serverFixture(t),
    server = await f.create(),
    before = server.createCheckpoint()
  assert.equal(before.version, api.CHECKPOINT_SCHEMA_VERSION)
  assert.equal(before.originalNpcMovement, null)
  assert.equal(before.objectTerrain.version, 2)
  assert.equal(before.rulesVersion, api.CHECKPOINT_RULES_VERSION)
  assert.equal(before.originalGenerators.retained.length, 0)
  assert.equal(f.birth(server), true)
  const id = server.npcBirths.projection().objects[0].id,
    entity = server.map.entityManager.entities.get(id),
    childIds = entity.critter.inventory.map((row: any) => row.id)
  assert.equal(childIds.length, 7)
  assert.equal(new Set(childIds).size, 7)
  const graph = [entity, ...childIds.map((childId: string) => server.map.entityManager.entities.get(childId))]
  assert.equal(graph.length, 8)
  assert.equal(graph.every(Boolean), true, 'real registered birth graph is complete')
  const graphIds = [id, ...childIds] as string[],
    creationWading = graph.map(member => member.terrainWading ?? member.base.flags.has('Wading'))
  assert.deepEqual(creationWading, Array(8).fill(false), 'independently owned source graph is created dry')
  const assertGraph = (host: any, expected: readonly boolean[], sameAllocations: boolean, label: string) => {
    for (let index = 0; index < graphIds.length; index++) {
      const member = host.map.entityManager.entities.get(graphIds[index])
      assert.equal(!!member, true, `${label}: member ${index} remains registered`)
      assert.equal(member === graph[index], sameAllocations, `${label}: member ${index} allocation`)
      assert.equal(member.terrainWading, expected[index], `${label}: member ${index} instance Wading`)
      assert.equal(
        member.base.flags.has('Wading'),
        creationWading[index],
        `${label}: member ${index} immutable source bit`,
      )
    }
  }
  const assertSavedGraph = (saved: any, expected: readonly boolean[]) => {
    const rows = new Map<string, boolean>(saved.objectTerrain.objects.map((row: any) => [row.id, row.wading]))
    assert.deepEqual(
      graphIds.map(memberId => rows.get(memberId)),
      expected,
      'private checkpoint stores each NPC and item bit independently',
    )
  }
  const futureWading = creationWading.map(value => !value)
  graph.forEach((member, index) => {
    member.terrainWading = futureWading[index]
  })
  const born = server.createCheckpoint()
  assertSavedGraph(born, futureWading)
  const old = structuredClone(before)
  old.version = 38
  assert.throws(
    () => server.validateCheckpoint(old),
    (error: any) => error.code === 'CHECKPOINT_INCOMPATIBLE',
  )
  const missingOrdinary = structuredClone(before)
  missingOrdinary.objectTerrain.objects = missingOrdinary.objectTerrain.objects.filter((row: any) => row.id !== '0')
  assert.throws(
    () => server.validateCheckpoint(missingOrdinary),
    (error: any) => error.code === 'CHECKPOINT_INVALID',
  )
  const injectedFuture = structuredClone(before)
  injectedFuture.objectTerrain.objects.push({ id, wading: true }, { id: childIds[0], wading: true })
  injectedFuture.objectTerrain.objects.sort((a: any, b: any) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  assert.throws(
    () => server.validateCheckpoint(injectedFuture),
    (error: any) => error.code === 'CHECKPOINT_INVALID',
  )
  assertGraph(server, futureWading, true, 'rejected saves preserve future state')
  const rewind = server.validateCheckpoint(before),
    proof = rewind.npcBirths.omittedFutureTerrain
  assert.equal(Object.isFrozen(proof), true)
  assert.throws(
    () =>
      server.critterTerrainState.prepareRestore(before.objectTerrain, rewind.registration, {
        omittedFutureNpcs: { ...proof },
      }),
    /unreviewed omitted future/,
  )
  const foreign = await f.create(),
    foreignSaved = foreign.createCheckpoint()
  assert.throws(
    () =>
      foreign.critterTerrainState.prepareRestore(foreignSaved.objectTerrain, undefined, { omittedFutureNpcs: proof }),
    /unreviewed omitted future/,
  )
  server.applyCheckpoint(rewind)
  assert.equal(server.npcBirths.projection().objects[0].off, true)
  assert.equal(server.map.entityManager.entities.get(id) === entity, true, 'rewind retains the exact copy')
  assertGraph(server, creationWading, true, 'omitted future graph resets all creation bits')
  assertSavedGraph(server.createCheckpoint(), creationWading)
  assert.equal(f.birth(server, 300), true)
  assert.equal(server.map.entityManager.entities.get(id) === entity, true, 'replay retains the exact copy')
  assertGraph(server, creationWading, true, 'replay cannot inherit the erased future')
  server.applyCheckpoint(server.validateCheckpoint(born))
  assert.equal(server.npcBirths.projection().objects[0].off, false)
  assert.equal(server.map.entityManager.entities.get(id) === entity, true, 'saved active birth reuses its allocation')
  assertGraph(server, futureWading, true, 'explicit saved active graph remains authoritative')
  // Give each copied item its own later value. This catches a restore which
  // mirrors only the NPC bit or rebuilds children from immutable source flags.
  const laterWading = graph.map((_member, index) => index % 2 === 0)
  graph.forEach((member, index) => {
    member.terrainWading = laterWading[index]
  })
  const later = server.createCheckpoint()
  assertSavedGraph(later, laterWading)
  graph.forEach((member, index) => {
    member.terrainWading = !laterWading[index]
  })
  server.applyCheckpoint(server.validateCheckpoint(later))
  assertGraph(server, laterWading, true, 'same-host later save')
  const fresh = await f.create()
  fresh.applyCheckpoint(fresh.validateCheckpoint(later))
  const restored = fresh.map.entityManager.entities.get(id)
  assert.equal(restored !== entity, true, 'fresh host owns a different allocation')
  assertGraph(fresh, laterWading, false, 'fresh-host later save')
  assertSavedGraph(fresh.createCheckpoint(), laterWading)
  assert.deepEqual(
    restored.critter.inventory.map((row: any) => row.id),
    childIds,
  )
  for (const view of [server.getSnapshot(), fresh.getSnapshot()]) {
    assert.equal(view.critterTerrain.version, 1)
    assert.equal(view.generatedNpcs.objects.length, 1)
    for (const child of childIds) assert.equal(JSON.stringify(view).includes(child), false)
  }
})
test('real authority final checkpoint validation failure releases staged births and leaves original world byte-identical', async t => {
  const f = await serverFixture(t),
    source = await f.create()
  f.birth(source)
  const saved = source.createCheckpoint(),
    target = await f.create(),
    before = target.createCheckpoint(),
    manager = target.map.entityManager,
    registry = manager.entities,
    pools = manager.poolStats()
  // Valid birth/ownership/script staging reaches the last actor placement check.
  const invalid = structuredClone(saved)
  invalid.actor.location = [-1, 17]
  assert.throws(
    () => target.validateCheckpoint(invalid),
    (error: any) => error.code === 'CHECKPOINT_INVALID',
  )
  assert.equal(manager.entities, registry)
  assert.deepEqual(manager.poolStats(), pools)
  assert.equal(target.npcBirths.projection().objects.length, 0)
  const after = target.createCheckpoint()
  delete before.savedAt
  delete after.savedAt
  assert.deepEqual(after, before)
  target.applyCheckpoint(target.validateCheckpoint(saved))
  assert.equal(target.npcBirths.projection().objects.length, 1)
})
test('replaying a later branch reuses the retained birth ID with its new exact creation/first-AI deadlines', async () => {
  const f = await fixture(),
    prebirth = f.snapshot()
  f.service.tick(f.context(250))
  const id = f.service.projection().objects[0].id,
    entity = f.manager.entities.get(id),
    pools = f.manager.poolStats()
  const rewind = f.restore(prebirth, 0)
  rewind.apply()
  rewind.publish()
  assert.equal(f.service.tick(f.context(300)), true)
  assert.equal(f.service.projection().objects[0].id, id)
  assert.equal(f.manager.entities.get(id), entity)
  const saved = f.service.snapshot().retained[0].birth
  assert.equal(saved.createdAtGameMs, 300)
  assert.equal(saved.initialAiDueGameMs, 550)
  assert.equal(f.service.projection().objects[0].off, false)
  assert.deepEqual(f.manager.poolStats(), pools)
  f.scripts.dispose()
  f.service.dispose()
})
test('fresh host restores an inactive retained future graph and its later birth becomes visible using exact retained objects', async t => {
  const f = await serverFixture(t),
    source = await f.create(),
    prebirth = source.createCheckpoint()
  f.birth(source)
  const id = source.npcBirths.projection().objects[0].id
  source.applyCheckpoint(source.validateCheckpoint(prebirth))
  const inactive = source.createCheckpoint()
  const fresh = await f.create()
  fresh.applyCheckpoint(fresh.validateCheckpoint(inactive))
  const entity = fresh.map.entityManager.entities.get(id),
    pools = fresh.map.entityManager.poolStats()
  assert.ok(entity)
  assert.equal(fresh.npcBirths.projection().objects[0].off, true)
  assert.equal(f.birth(fresh, 300), true)
  assert.equal(fresh.map.entityManager.entities.get(id), entity)
  assert.equal(fresh.npcBirths.projection().objects[0].off, false)
  assert.deepEqual(fresh.map.entityManager.poolStats(), pools)
  assert.equal(fresh.scripts.hasDialogHook(id), true)
  const branch = fresh.npcBirths.snapshot().retained[0].birth
  assert.equal(branch.createdAtGameMs, 300)
  assert.equal(branch.initialAiDueGameMs, 550)
})

test('stopping with an unused validated checkpoint releases pending births before clearing the world', async t => {
  const f = await serverFixture(t),
    source = await f.create()
  f.birth(source)
  const saved = source.createCheckpoint(),
    target = await f.create(),
    manager = target.map.entityManager,
    pools = manager.poolStats()
  const candidate = target.validateCheckpoint(saved)
  assert.equal(candidate.npcResources.allocations.length, 8)
  assert.ok(manager.poolStats().entity.used > pools.entity.used)
  await target.stop()
  assert.equal(manager.entities.size, 0)
  assert.equal(manager.dynamicEntities.size, 0)
  assert.deepEqual(manager.poolStats(), pools, 'pending birth allocations return to pre-validation pool usage')
  assert.throws(
    () => target.applyCheckpoint(candidate),
    (error: any) =>
      /checkpoint|disposed|closed|registry|world/i.test(error.message) ||
      (error.code === 'RESOURCE_UNAVAILABLE' && error.message === 'Authority resources: resource owner ended'),
  )
})
test('restored AI positions, reservations and diagonal corners use staged active NPCs and exclude inactive retained ghosts', async t => {
  const f = await serverFixture(t),
    source = await f.create(),
    before = source.createCheckpoint()
  f.birth(source)
  const active = source.createCheckpoint(),
    bornId = source.npcBirths.projection().objects[0].id
  source.applyCheckpoint(source.validateCheckpoint(before))
  const inactive = source.createCheckpoint(),
    seedId = source.npcBirths.projection().templates[0].sourceId
  for (const [enabled, saved] of [
    [true, active],
    [false, inactive],
  ] as const) {
    const target = await f.create(),
      candidate = target.validateCheckpoint(saved),
      registry = candidate.npcBirths.entities
    assert.equal(
      target.map.entityManager.entities.has(bornId),
      false,
      'the collision target exists only in the staged registry',
    )
    const probes = [
      { positions: new Map([[seedId, [11, 17]]]), reservations: [], segments: [], off: { [seedId]: false } },
      { positions: new Map(), reservations: [[11, 17]], segments: [], off: {} },
      { positions: new Map(), reservations: [], segments: [{ id: seedId, from: [10, 17], to: [11, 18] }], off: {} },
    ]
    for (const probe of probes) {
      // Private validator seam checks occupancy separately from AI policy/catalog
      // admission; it does not grant the hidden source seed a behavior profile.
      const validate = () =>
        target.validateAiPlacements(
          target.map,
          { ...probe, pendingDoors: [] },
          { transaction: { candidate: { off: probe.off } } },
          { lifeById: {} },
          new Map(),
          target.map,
          [10, 17],
          probe.positions,
          new Map(),
          registry,
          candidate.npcBirths.off,
        )
      if (enabled) assert.throws(validate, (error: any) => error.code === 'CHECKPOINT_INVALID')
      else assert.doesNotThrow(validate)
    }
    assert.equal(
      target.checkpointLocationBlocked(
        11,
        17,
        new Map(),
        candidate.npcBirths.off,
        new Map(),
        undefined,
        {},
        target.map,
        new Map(),
        registry,
      ),
      enabled,
    )
    candidate.scripts.transaction.rollback()
    candidate.npcResources.discard()
  }
})

test('owned original-AI coordinator saves scheduling separately from shared social flags through same/fresh restore', async () => {
  const f = await fixture(true)
  assert.equal(f.tickAt(249), false)
  assert.equal(f.tickAt(250), true)
  const id = f.service.projection().objects[0].id,
    npc = f.manager.entities.get(id),
    beforeRng = f.scripts.engine.snapshot().rng
  assert.equal(f.tickAt(499), false)
  assert.deepEqual(f.aiControl.events, [])
  assert.equal(f.scripts.engine.clockMs, 499)
  assert.equal(f.tickAt(500), true)
  const state = f.service.snapshot().retained[0].ai
  assert.equal(f.service.snapshot().version, 4)
  assert.equal(state.version, 2)
  assert.equal(Object.hasOwn(state, 'npcFlags'), false)
  assert.equal(state.callbacks, 1)
  assert.equal(state.clockGameMs, 500)
  assert.equal(state.nextDueGameMs, 750)
  assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700202)
  assert.equal(f.readFlags({ npc }), 0x700202)
  assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1)
  assert.notEqual(f.scripts.engine.snapshot().rng, beforeRng)
  assert.deepEqual(f.aiControl.draws, [[1, 100]])
  const saved = f.snapshot(),
    pools = f.manager.poolStats()
  f.aiControl.events.length = 0
  f.tickAt(750)
  const repeatedEvents = Array.from<string>(f.aiControl.events)
  assert.equal(repeatedEvents.includes('assertStandpoint'), true)
  assert.equal(repeatedEvents.includes('assertNoBed'), false)
  const same = f.restore(saved, 500)
  same.apply()
  same.publish()
  assert.deepEqual(f.snapshot(), saved)
  assert.equal(f.manager.entities.get(id), npc)
  assert.deepEqual(f.manager.poolStats(), pools)
  const fresh = await fixture(true),
    restored = fresh.restore(saved, 500)
  restored.apply()
  restored.publish()
  assert.deepEqual(fresh.snapshot(), saved)
  assert.notEqual(fresh.manager.entities.get(id), npc)
  assert.equal(fresh.readFlags({ npc: fresh.manager.entities.get(id) }), 0x700202)
  f.scripts.dispose()
  f.service.dispose()
  fresh.scripts.dispose()
  fresh.service.dispose()
})
test('owned heartbeat default/Off decisions are read from the current script draft before generic maintenance', async () => {
  for (const mode of ['off', 'skip'] as const) {
    const f = await fixture(true)
    f.tickAt(250)
    const beforeRng = f.scripts.engine.snapshot().rng
    f.aiControl.heartbeatOff = mode === 'off'
    f.aiControl.heartbeatSkip = mode === 'skip'
    assert.equal(f.tickAt(500), true)
    const row = f.service.snapshot().retained[0],
      npc = f.manager.entities.get(row.birth.id)
    assert.equal(row.ai.callbacks, 1)
    assert.equal(row.ai.nextDueGameMs, 750)
    assert.equal(Object.hasOwn(row.ai, 'npcFlags'), false)
    assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700042)
    assert.equal(f.readFlags({ npc }), 0x700042)
    assert.equal(f.service.projection().objects[0].off, mode === 'off')
    assert.deepEqual(f.aiControl.draws, [])
    assert.equal(f.scripts.engine.snapshot().rng, beforeRng)
    assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1)
    assert.equal(f.aiControl.events.includes('assertCheckWieldUnchanged'), false)
    f.scripts.dispose()
    f.service.dispose()
  }
})
test('late enclosing original-AI failure restores physical flags, heartbeat effects, RNG and saved deadline before retry', async () => {
  const f = await fixture(true)
  f.tickAt(250)
  f.tickAt(499)
  const clock = f.scripts.engine.prepareAdvance(0.125)
  clock.commit()
  clock.flushEffects()
  assert.equal(f.scripts.engine.clockMs, 500)
  const before = f.snapshot(),
    id = f.service.projection().objects[0].id,
    npc = f.manager.entities.get(id),
    registry = f.manager.entities,
    pools = f.manager.poolStats(),
    notifications = f.notifications.length
  f.aiControl.lateFault = true
  assert.throws(() => f.service.tick(f.context(500)), /owned late AI application fault/)
  assert.deepEqual(f.snapshot(), before)
  assert.equal(f.readFlags({ npc }), 0x700042)
  assert.equal(f.manager.entities, registry)
  assert.deepEqual(f.manager.poolStats(), pools)
  assert.equal(f.notifications.length, notifications)
  f.aiControl.lateFault = false
  assert.equal(f.service.tick(f.context(500)), true)
  assert.equal(f.service.snapshot().retained[0].ai.callbacks, 1)
  assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1)
  f.scripts.dispose()
  f.service.dispose()
})
test('rewind resets retained future AI/flags, then later rebirth reuses the graph with a new native first deadline', async () => {
  const f = await fixture(true),
    prebirth = f.snapshot()
  f.tickAt(250)
  f.tickAt(500)
  const id = f.service.projection().objects[0].id,
    npc = f.manager.entities.get(id),
    children = npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id)),
    pools = f.manager.poolStats()
  const rewind = f.restore(prebirth, 0)
  rewind.apply()
  rewind.publish()
  const future = f.service.snapshot().retained[0]
  assert.equal(future.active, false)
  assert.equal(future.ai.callbacks, 0)
  assert.equal(future.ai.clockGameMs, 250)
  assert.equal(future.ai.nextDueGameMs, 500)
  assert.equal(f.readFlags({ npc }), 0x700042)
  assert.equal(f.service.projection().objects[0].off, true)
  assert.equal(f.scripts.engine.clockMs, 0)
  assert.equal(f.tickAt(300), true)
  assert.equal(f.manager.entities.get(id), npc)
  assert.equal(f.service.projection().objects[0].off, false)
  const branch = f.service.snapshot().retained[0]
  assert.equal(branch.birth.createdAtGameMs, 300)
  assert.equal(branch.ai.callbacks, 0)
  assert.equal(branch.ai.nextDueGameMs, 550)
  assert.equal(f.tickAt(549), false)
  assert.equal(f.tickAt(550), true)
  assert.equal(f.service.snapshot().retained[0].ai.callbacks, 1)
  assert.equal(f.service.snapshot().retained[0].ai.nextDueGameMs, 800)
  assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1)
  assert.deepEqual(
    npc.critter.inventory.map((entry: any) => f.manager.entities.get(entry.id)),
    children,
  )
  assert.deepEqual(f.manager.poolStats(), pools)
  assert.equal(f.notifications.length, 8)
  f.scripts.dispose()
  f.service.dispose()
})
test('fresh inactive-AI checkpoint preserves canonical birth identity, resets visibility and rejects forged future work', async () => {
  const source = await fixture(true),
    prebirth = source.snapshot()
  source.tickAt(250)
  source.tickAt(500)
  const rewind = source.restore(prebirth, 0)
  rewind.apply()
  rewind.publish()
  const inactive = source.snapshot(),
    fresh = await fixture(true)
  const restored = fresh.restore(inactive, 0)
  restored.apply()
  restored.publish()
  const id = fresh.service.projection().objects[0].id,
    npc = fresh.manager.entities.get(id),
    pools = fresh.manager.poolStats()
  assert.equal(fresh.service.projection().objects[0].off, true)
  assert.equal(fresh.readFlags({ npc }), 0x700042)
  const forged = structuredClone(inactive)
  forged.births.retained[0].ai.callbacks = 1
  assert.throws(() => fresh.service.stageRestore(forged.births, 0), /predates|inactive AI/)
  assert.equal(fresh.manager.entities.get(id), npc)
  assert.deepEqual(fresh.manager.poolStats(), pools)
  assert.equal(fresh.tickAt(300), true)
  assert.equal(fresh.service.projection().objects[0].off, false)
  assert.equal(fresh.manager.entities.get(id), npc)
  assert.equal(fresh.service.snapshot().retained[0].ai.nextDueGameMs, 550)
  assert.equal(fresh.tickAt(550), true)
  assert.equal(fresh.service.snapshot().retained[0].ai.callbacks, 1)
  assert.equal(fresh.readFlags({ npc }), 0x700202)
  source.scripts.dispose()
  source.service.dispose()
  fresh.scripts.dispose()
  fresh.service.dispose()
})
test('far loaded-region AI retains flags/RNG and resumes near work at its saved recurrence', async () => {
  const f = await fixture(true)
  f.tickAt(250)
  f.aiControl.distance = 31
  const rng = f.scripts.engine.snapshot().rng
  assert.equal(f.tickAt(500), false, 'saved far callback/deadline alone does not invalidate unrelated capabilities')
  const far = f.service.snapshot().retained[0].ai
  assert.equal(far.callbacks, 1)
  assert.equal(far.nextDueGameMs, 5500)
  assert.equal(Object.hasOwn(far, 'npcFlags'), false)
  assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700042)
  assert.deepEqual(f.aiControl.draws, [])
  assert.equal(f.aiControl.events.includes('heartbeat'), false)
  assert.equal(f.scripts.engine.snapshot().rng, rng)
  const savedFar = f.snapshot(),
    fresh = await fixture(true),
    restoreFar = fresh.restore(savedFar, 500)
  restoreFar.apply()
  restoreFar.publish()
  assert.deepEqual(fresh.snapshot(), savedFar)
  assert.equal(fresh.tickAt(5499), false)
  assert.equal(fresh.service.snapshot().retained[0].ai.callbacks, 1)
  assert.equal(f.tickAt(5499), false)
  f.aiControl.distance = 0
  assert.equal(f.tickAt(5500), true)
  const near = f.service.snapshot().retained[0].ai
  assert.equal(near.callbacks, 2)
  assert.equal(near.nextDueGameMs, 5750)
  assert.equal(Object.hasOwn(near, 'npcFlags'), false)
  assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700202)
  assert.deepEqual(f.aiControl.draws, [[1, 100]])
  f.scripts.dispose()
  f.service.dispose()
  fresh.scripts.dispose()
  fresh.service.dispose()
})
test('birth/AI snapshots reject obsolete mirrored flags while social owns current and inactive future flag restoration', async () => {
  const f = await fixture(true),
    prebirth = f.snapshot()
  f.tickAt(250)
  f.tickAt(500)
  const saved = f.snapshot(),
    id = f.service.projection().objects[0].id,
    pools = f.manager.poolStats()
  const forged = structuredClone(saved)
  ;(forged.births.retained[0]!.ai as any).npcFlags = 0x700042
  assert.throws(() => f.service.stageRestore(forged.births, 500), /saved content\/state\/deadline/)
  assert.deepEqual(f.manager.poolStats(), pools)
  assert.deepEqual(f.snapshot(), saved)
  const oldEnvelope = structuredClone(saved.births)
  oldEnvelope.version = 2
  assert.throws(() => f.service.stageRestore(oldEnvelope, 500), /checkpoint envelope/)
  const rewind = f.restore(prebirth, 0)
  rewind.apply()
  rewind.publish()
  assert.deepEqual(f.social.snapshot().flags, [{ id, active: false, npcFlags: 0x700042 }])
  assert.equal(f.readFlags({ npc: f.manager.entities.get(id) }), 0x700042)
  assert.equal(f.service.snapshot().retained[0].ai.callbacks, 0)
  f.scripts.dispose()
  f.service.dispose()
})
test('failed final social registration rolls back the complete newborn graph before retry', async () => {
  const f = await fixture(true),
    before = f.snapshot(),
    registry = f.manager.entities,
    pools = f.manager.poolStats(),
    original = f.social.prepareGeneratedRegistration
  f.social.prepareGeneratedRegistration = universe => {
    const prepared = original(universe)
    return {
      ...prepared,
      apply() {
        throw new Error('owned social registration failure')
      },
    }
  }
  assert.throws(() => f.tickAt(250), /owned social registration failure/)
  // The clock advance precedes birth, but no birth/private social state commits.
  assert.deepEqual(f.service.snapshot(), before.births)
  assert.deepEqual(f.social.snapshot(), before.social)
  assert.equal(f.manager.entities, registry)
  assert.deepEqual(f.manager.poolStats(), pools)
  assert.deepEqual(f.notifications, [])
  f.social.prepareGeneratedRegistration = original
  assert.equal(f.service.tick(f.context(250)), true)
  assert.equal(f.social.snapshot().flags[0]!.active, true)
  f.scripts.dispose()
  f.service.dispose()
})
test('external allowed flag edits are rejected by social truth before an AI callback or saved snapshot', async () => {
  const f = await fixture(true)
  f.tickAt(250)
  const id = f.service.projection().objects[0].id,
    npc = f.manager.entities.get(id),
    original = npc.npc.flags._set
  npc.npc.flags._set.add('WaypointsBed')
  assert.throws(() => f.service.snapshot(), /owned social physical flag projection changed/)
  assert.throws(() => f.tickAt(499), /owned social physical flag projection changed/)
  assert.equal(f.social.snapshot().flags[0]!.npcFlags, 0x700042)
  assert.equal(npc.npc.flags._set, original)
  original.delete('WaypointsBed')
  assert.equal(f.service.snapshot().retained[0].ai.callbacks, 0)
  f.scripts.dispose()
  f.service.dispose()
})

// The unloaded Server wrapper selects the ordinary coordinator tick for both
// profiles. This fixture proves orchestration only, not Source7 motion binding
// or original generator chronology; the retained-only API remains independent.
function generatorHost(f: any, pcMotion: boolean) {
  const server = api.createAuthorityServer({
    dataPath: '/private-unloaded-generator-policy',
    ...(pcMotion ? { pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' } } : {}),
  })
  server.npcBirths = f.service
  server.generatorContext = f.context
  return server
}
function generatorClock(f: any, target: number) {
  while (f.scripts.engine.clockMs < target) {
    const tx = f.scripts.engine.prepareAdvance(Math.min(250, (target - f.scripts.engine.clockMs) / 8))
    tx.commit()
    tx.flushEffects()
    assert.equal(tx.publicationErrors.length, 0)
  }
  assert.equal(f.scripts.engine.clockMs, target)
}
test('Server pcMotion and default profiles both run the genuine generator tick and publish its eight-object graph', async () => {
  for (const pcMotion of [true, false]) {
    const f = await fixture(),
      host = generatorHost(f, pcMotion),
      registry = f.manager.entities,
      prepare = f.service.generator.prepare,
      tick = f.service.tick,
      prepareOwn = Object.getOwnPropertyDescriptor(f.service.generator, 'prepare'),
      tickOwn = Object.getOwnPropertyDescriptor(f.service, 'tick')
    let preparations = 0,
      ticks = 0
    f.service.generator.prepare = function (...args: any[]) {
      preparations++
      return Reflect.apply(prepare, this, args)
    }
    f.service.tick = function (...args: any[]) {
      ticks++
      return Reflect.apply(tick, this, args)
    }
    try {
      assert.equal(registry.size, 9)
      assert.equal(f.notifications.length, 0)
      generatorClock(f, 250)
      assert.equal(host.advanceOriginalGenerators(250), true)
      assert.equal(ticks, 1)
      assert.equal(preparations, 1)
      assert.equal(f.scripts.engine.clockMs, 250)
      const retained = f.service.snapshot().retained
      assert.equal(retained.length, 1)
      assert.equal(retained[0].active, true)
      const npc = f.manager.entities.get(retained[0].birth.id),
        copied = [...f.manager.entities.values()].filter((actor: any) => !registry.has(actor.id))
      assert.equal(!!npc, true)
      assert.equal(npc.base.type, 'Npc')
      assert.equal(npc.sourcePath, retained[0].birth.id)
      assert.equal(npc.critter.inventory.length, 7)
      assert.equal(f.ownership.ownedEntries(npc.id).length, 7)
      assert.equal(copied.length, 8)
      assert.equal(copied.filter((actor: any) => actor.base.type === 'Npc').length, 1)
      assert.equal(f.manager.entities === registry, false)
      assert.equal(f.manager.entities.size, 17)
      assert.equal(f.notifications.length, 8)
      assert.deepEqual(
        f.notifications.map((actor: any) => actor.id).sort(),
        copied.map((actor: any) => actor.id).sort(),
      )
    } finally {
      if (prepareOwn) Object.defineProperty(f.service.generator, 'prepare', prepareOwn)
      else Reflect.deleteProperty(f.service.generator, 'prepare')
      if (tickOwn) Object.defineProperty(f.service, 'tick', tickOwn)
      else Reflect.deleteProperty(f.service, 'tick')
      f.service.dispose()
      f.scripts.dispose()
    }
  }
})
test('retained-only API advances real native AI heartbeat and deadlines without generator preparation or guard bypass', async () => {
  const f = await fixture(true)
  f.tickAt(250)
  const retainedTick = (clock: number) =>
      api.AuthorityNpcBirths.prototype.tickRetainedOnly.call(f.service, f.context(clock)),
    registry = f.manager.entities,
    held = f.service.snapshot().generator,
    id = f.service.projection().objects[0].id,
    npc = f.manager.entities.get(id),
    prepare = f.service.generator.prepare,
    prepareOwn = Object.getOwnPropertyDescriptor(f.service.generator, 'prepare')
  let preparations = 0
  f.service.generator.prepare = function (...args: any[]) {
    preparations++
    return Reflect.apply(prepare, this, args)
  }
  try {
    generatorClock(f, 499)
    assert.equal(retainedTick(499), false)
    assert.equal(f.service.snapshot().retained[0].ai.callbacks, 0)
    generatorClock(f, 500)
    assert.equal(retainedTick(500), true)
    const ai = f.service.snapshot().retained[0].ai
    assert.deepEqual([ai.callbacks, ai.clockGameMs, ai.nextDueGameMs], [1, 500, 750])
    assert.equal(f.scripts.engine.clockMs, 500)
    assert.equal(f.aiControl.events.includes('heartbeat'), true)
    assert.equal(f.scripts.engine.snapshot().shared.variables['owned:33'], 1)
    assert.equal(f.readFlags({ npc }), 0x700202)
    assert.deepEqual(f.aiControl.draws, [[1, 100]])
    assert.equal(preparations, 0)
    assert.deepEqual(f.service.snapshot().generator, held)
    assert.equal(f.service.snapshot().retained.length, 1)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(f.manager.entities.get(id) === npc, true)
    assert.equal(npc.npc.flags._set.has('WaypointsBed'), true, 'the genuine heartbeat already set the bed flag')
    npc.npc.flags._set.delete('WaypointsBed')
    assert.throws(() => retainedTick(500), /owned social physical flag projection changed/)
    npc.npc.flags._set.add('WaypointsBed')
    assert.equal(retainedTick(500), false, 'repaired genuine current-actor review remains usable')
  } finally {
    if (prepareOwn) Object.defineProperty(f.service.generator, 'prepare', prepareOwn)
    else Reflect.deleteProperty(f.service.generator, 'prepare')
    f.service.dispose()
    f.scripts.dispose()
  }
  assert.throws(() => retainedTick(500), /closed or pending world/)
})

test('allocationFor reviews actual active and rewound future NPC identities without granting inactive execution', async t => {
  const f = await serverFixture(t),
    server = await f.create(),
    before = server.createCheckpoint(),
    references = server.liveReferences
  assert.equal(f.birth(server), true)
  const id = server.npcBirths.projection().objects[0].id,
    entity = server.map.entityManager.entities.get(id),
    handle = references.handleFor(entity),
    active = references.allocationFor(entity)
  assert.ok(entity)
  assert.equal(entity.base.type, 'Npc')
  assert.ok(handle)
  assert.equal(active.actor === entity, true)
  assert.equal(active.row.active, true)
  assert.equal(
    active === references.allocationRow(handle),
    true,
    'both metadata entrances share the same freshly reviewed immutable row',
  )
  assert.equal(Object.isFrozen(active) && Object.isFrozen(active.row), true)
  const foreign = await f.create()
  assert.equal(
    foreign.player.id,
    server.player.id,
    'the genuine foreign world deliberately has the same controlled-player ID',
  )
  assert.equal(
    references.allocationFor(foreign.player),
    null,
    "an equal public ID is not this registry's actual actor identity",
  )
  server.applyCheckpoint(server.validateCheckpoint(before))
  assert.equal(
    server.map.entityManager.entities.get(id) === entity,
    true,
    'actual rewind retains the exact future NPC allocation',
  )
  assert.equal(entity.scriptOff ?? entity.base.flags.has('Off'), true)
  const snapshot = JSON.stringify(references.snapshot()),
    inactive = references.allocationFor(entity)
  assert.equal(inactive.actor === entity, true)
  assert.equal(inactive.row.active, false)
  assert.equal(references.handleFor(entity), null)
  assert.equal(references.resolve(inactive.row.handle), null)
  assert.equal(references.isValidHandle(inactive.row.handle), false)
  assert.equal(
    JSON.stringify(references.snapshot()),
    snapshot,
    'metadata inspection never initializes an ID or activates the future graph',
  )
  const sourcePath = Object.getOwnPropertyDescriptor(entity, 'sourcePath')!
  try {
    Object.defineProperty(entity, 'sourcePath', { ...sourcePath, value: entity.sourcePath + '#changed' })
    assert.throws(
      () => references.allocationFor(entity),
      /allocation|binding|source|superseded/i,
      'inactive metadata still reviews its actual current allocation binding',
    )
  } finally {
    Object.defineProperty(entity, 'sourcePath', sourcePath)
  }
  assert.equal(
    references.allocationFor(entity) === inactive,
    true,
    'exact repair still passes the full live review before row reuse',
  )
  await server.stop()
  assert.throws(() => references.allocationFor(entity), /disposed registry/)
})

test('genuine born SourceMember forwards a fresh fence into each source projection and keeps ordinary lineage unchanged', async () => {
  const f = await fixture()
  assert.equal(f.service.tick(f.context()), true)
  const born = f.manager.entities.get(f.service.projection().objects[0].id),
    member = f.service.sourceMember(born),
    first = f.entities[0].base,
    later = f.entities[1].base,
    target = f.entities[7].item,
    parent = target.parent,
    firstDescriptor = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
    laterDescriptor = Object.getOwnPropertyDescriptor(later, 'toPlainObject'),
    raw = api.createAuthorityRawPlanningData()
  assert.ok(member)
  assert.equal(member.role, 'npc')
  api.readAuthorityRawPlanningField(raw, target, 'parent')
  let laterReads = 0
  const review = <T,>(body: () => T): T => {
    api.assertAuthorityRawPlanningData(raw)
    try {
      return body()
    } finally {
      api.assertAuthorityRawPlanningData(raw)
    }
  }
  try {
    Object.defineProperty(first, 'toPlainObject', {
      configurable: true,
      get() {
        target.parent = 'owned transient SourceMember operand'
        return () => structuredClone(f.input.npc.raw.Base)
      },
    })
    Object.defineProperty(later, 'toPlainObject', {
      configurable: true,
      get() {
        laterReads++
        target.parent = parent
        return () => structuredClone(f.input.children[0].raw.Base)
      },
    })
    assert.equal(f.service.sourceMember(born).graph === member.graph, true)
    assert.ok(laterReads > 0)
    assert.equal(target.parent, parent)
    laterReads = 0
    assert.throws(
      () => f.service.sourceMember(born, undefined, review),
      (error: any) => error.code === 'UNSUPPORTED_RAW_PLANNING_DATA' && /changed/.test(error.message),
    )
    assert.equal(laterReads, 0)
  } finally {
    target.parent = parent
    for (const [value, descriptor] of [
      [first, firstDescriptor],
      [later, laterDescriptor],
    ] as const)
      if (descriptor) Object.defineProperty(value, 'toPlainObject', descriptor)
      else Reflect.deleteProperty(value, 'toPlainObject')
    api.disposeAuthorityRawPlanningData(raw)
  }
  const closed = Object.getOwnPropertyDescriptor(f.service, 'closed')!,
    published = Object.getOwnPropertyDescriptor(f.service, 'publishedSourceScope')!
  let closedReads = 0,
    publishedReads = 0
  try {
    Object.defineProperty(f.service, 'closed', {
      configurable: true,
      get() {
        closedReads++
        target.parent = 'owned transient owner metadata'
        return closed.value
      },
    })
    Object.defineProperty(f.service, 'publishedSourceScope', {
      configurable: true,
      get() {
        publishedReads++
        target.parent = parent
        return published.value
      },
    })
    assert.equal(f.service.sourceMember(born).graph === member.graph, true)
    assert.ok(closedReads > 0 && publishedReads > 0)
    assert.equal(target.parent, parent)
    closedReads = publishedReads = 0
    assert.throws(
      () => f.service.sourceMember(born, undefined, <T,>(body: () => T): T => body()),
      /fenced source member metadata DATA required/,
    )
    assert.equal(closedReads, 0)
    assert.equal(publishedReads, 0)
    assert.equal(target.parent, parent)
  } finally {
    target.parent = parent
    Object.defineProperty(f.service, 'closed', closed)
    Object.defineProperty(f.service, 'publishedSourceScope', published)
  }
  let providers = 0
  const honest = f.service.sourceMember(born, undefined, <T,>(body: () => T): T => {
    providers++
    return body()
  })
  assert.equal(honest.graph === member.graph, true)
  assert.equal(honest.sourceId, member.sourceId)
  assert.equal(honest.ownerId, member.ownerId)
  assert.equal(honest.templateHash, member.templateHash)
  assert.equal(honest.active, true)
  assert.ok(providers > 1)
  f.scripts.dispose()
  f.service.dispose()
})

test('immutable Source membership keeps real birth source callbacks, independent owner checks and revocation live', async () => {
  const f = await fixture(false, undefined, false, false, true)
  let scope: any,
    registryRows: any,
    ownerRows: any,
    state: any,
    sourceBase: any,
    descriptor: PropertyDescriptor | undefined
  try {
    assert.equal(f.service.tick(f.context()), true)
    const born = f.manager.entities.get(f.service.projection().objects[0].id)
    scope = f.service.publishedSourceScope
    registryRows = scope.registryRows
    ownerRows = scope.ownerRows
    state = scope.state
    assert.equal(
      api.matchesImmutableSourceMembershipSnapshot(scope.registry, registryRows),
      true,
      'actual birth coordinator retains its exact owned registry snapshot',
    )
    assert.equal(Object.isFrozen(registryRows) && Object.isFrozen(registryRows[0]), true)
    const first = f.service.sourceMember(born)
    sourceBase = f.entities[0].base
    descriptor = Object.getOwnPropertyDescriptor(sourceBase, 'toPlainObject')
    let providers = 0
    Object.defineProperty(sourceBase, 'toPlainObject', {
      configurable: true,
      get() {
        providers++
        return () => structuredClone(f.input.npc.raw.Base)
      },
    })
    assert.equal(f.service.sourceMember(born).graph === first.graph, true)
    assert.ok(providers > 0)
    providers = 0
    assert.equal(f.service.sourceMember(born, undefined, <T,>(body: () => T): T => body()).graph === first.graph, true)
    assert.ok(providers > 0)
    scope.registryRows = registryRows.map(([key, value]: [string, unknown], index: number) => [
      index === 0 ? 'wrong-registry-key' : key,
      value,
    ])
    assert.throws(() => f.service.sourceMember(born), /source member scope was superseded/)
    scope.registryRows = registryRows
    scope.ownerRows = ownerRows.map(([key, value]: [string, unknown], index: number) => [
      index === 0 ? 'wrong-owner-key' : key,
      value,
    ])
    assert.throws(
      () => f.service.sourceMember(born, undefined, <T,>(body: () => T): T => body()),
      /source member scope was superseded/,
    )
    scope.ownerRows = ownerRows
    scope.state = 'revoked'
    assert.throws(() => f.service.sourceMember(born), /source member scope was superseded/)
    scope.state = state
    assert.equal(f.service.sourceMember(born).graph === first.graph, true)
  } finally {
    if (scope) {
      scope.registryRows = registryRows
      scope.ownerRows = ownerRows
      scope.state = state
    }
    if (sourceBase) {
      if (descriptor) Object.defineProperty(sourceBase, 'toPlainObject', descriptor)
      else Reflect.deleteProperty(sourceBase, 'toPlainObject')
    }
    f.service.dispose()
    f.scripts.dispose()
  }
})

test('ordinary real birth spatial candidate refuses optional registered mode before source providers', async () => {
  const control: { events: string[]; observe?: (world: any, registration: any) => void } = { events: [] },
    f = await fixture(false, control),
    registry = f.manager.entities,
    maps = api.bindAuthorityWorld(new Map([[f.map.id, f.map]]), f.map).maps,
    initial = api.captureAuthorityReferenceInitialWorld({
      manager: f.manager,
      maps,
      player: f.player,
      modernInitial: f.entities,
      contentIdentity: 'c'.repeat(64),
    }),
    baseUniverse = api.captureAuthorityReferenceUniverse({ initial }),
    references = new api.References({
      manager: f.manager,
      maps,
      universe: baseUniverse,
      contentIdentity: 'c'.repeat(64),
      namespace: 'd'.repeat(32),
    }),
    revision = references.allocationRevision(),
    ownership = f.ownership.checkpointStates()
  let reached = 0
  control.observe = (world: any, registration: any) => {
    reached++
    const universe = api.captureAuthorityReferenceUniverse({
        initial,
        npcBirths: f.service,
        registration,
        ownershipUniverse: world.universe,
      }),
      prepared = references.prepareUniverse(registration.entityRegistry, universe, registration),
      options = {
        references,
        allocations: prepared.allocations,
        manager: f.manager,
        registry: registration.entityRegistry,
      },
      first = f.entities[0].base,
      later = f.entities[1].base,
      target = f.entities[7].item,
      parent = target.parent,
      firstDescriptor = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
      laterDescriptor = Object.getOwnPropertyDescriptor(later, 'toPlainObject'),
      raw = api.createAuthorityRawPlanningData()
    let laterReads = 0
    api.readAuthorityRawPlanningField(raw, target, 'parent')
    const review = <T,>(body: () => T): T => {
      api.assertAuthorityRawPlanningData(raw)
      try {
        return body()
      } finally {
        api.assertAuthorityRawPlanningData(raw)
      }
    }
    try {
      Object.defineProperty(first, 'toPlainObject', {
        configurable: true,
        get() {
          target.parent = 'owned transient spatial operand'
          return () => structuredClone(f.input.npc.raw.Base)
        },
      })
      Object.defineProperty(later, 'toPlainObject', {
        configurable: true,
        get() {
          laterReads++
          target.parent = parent
          return () => structuredClone(f.input.children[0].raw.Base)
        },
      })
      const ordinary = api.readAuthorityNpcSpatialPlan(world.spatialPlan, options)
      assert.equal(ordinary.mode, 'birth')
      assert.ok(ordinary.operations.length > 0)
      assert.ok(laterReads > 0)
      assert.equal(target.parent, parent)
      laterReads = 0
      assert.throws(
        () => api.readAuthorityNpcSpatialPlan(world.spatialPlan, options, review),
        /allocating|registration|candidate|scope/,
      )
      assert.equal(laterReads, 0)
      target.parent = parent
      for (const [value, descriptor] of [
        [first, firstDescriptor],
        [later, laterDescriptor],
      ] as const)
        if (descriptor) Object.defineProperty(value, 'toPlainObject', descriptor)
        else Reflect.deleteProperty(value, 'toPlainObject')
      const honest = api.readAuthorityNpcSpatialPlan(world.spatialPlan, options)
      assert.equal(honest.operations === ordinary.operations, true)
      assert.equal(honest.allocations === prepared.allocations, true)
      assert.equal(honest.mode, 'birth')
      assert.throws(
        () => api.readAuthorityNpcSpatialPlan({ ...world.spatialPlan }, options, review),
        /unreviewed or expired NPC spatial plan/,
      )
      throw Error('owned spatial supplier probe completed before physical registration')
    } finally {
      target.parent = parent
      for (const [value, descriptor] of [
        [first, firstDescriptor],
        [later, laterDescriptor],
      ] as const)
        if (descriptor) Object.defineProperty(value, 'toPlainObject', descriptor)
        else Reflect.deleteProperty(value, 'toPlainObject')
      api.disposeAuthorityRawPlanningData(raw)
      prepared.discard()
      universe.dispose()
    }
  }
  try {
    assert.throws(
      () => f.service.tick(f.context()),
      /owned spatial supplier probe completed before physical registration/,
    )
    assert.equal(reached, 1)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(references.allocationRevision() === revision, true)
    assert.equal(f.notifications.length, 0)
    assert.deepEqual(f.ownership.checkpointStates(), ownership)
  } finally {
    control.observe = undefined
    references.dispose()
    initial.dispose()
    f.scripts.dispose()
    f.service.dispose()
  }
})

function hasRegisteredSpatialRawChange(error: unknown, detail: RegExp = /changed/): boolean {
  const pending: unknown[] = [error],
    seen = new Set<unknown>()
  for (let i = 0; i < pending.length && i < 128; i++) {
    const value = pending[i]
    if (!value || typeof value !== 'object' || seen.has(value)) continue
    seen.add(value)
    const code = Object.getOwnPropertyDescriptor(value, 'code'),
      message = Object.getOwnPropertyDescriptor(value, 'message')
    if (
      code &&
      Object.hasOwn(code, 'value') &&
      code.value === 'UNSUPPORTED_RAW_PLANNING_DATA' &&
      message &&
      Object.hasOwn(message, 'value') &&
      typeof message.value === 'string' &&
      detail.test(message.value)
    )
      return true
    const errors = Object.getOwnPropertyDescriptor(value, 'errors')
    if (errors && Object.hasOwn(errors, 'value') && Array.isArray(errors.value))
      for (let j = 0; j < errors.value.length && j < 16; j++) {
        const row = Object.getOwnPropertyDescriptor(errors.value, j)
        if (row && Object.hasOwn(row, 'value')) pending.push(row.value)
      }
  }
  return false
}

test('genuine registered birth spatial scope fences source providers and recovers in a fresh invocation', async () => {
  const control: { events: string[]; observe?: (world: any, registration: any) => void } = { events: [] },
    f = await fixture(false, control),
    registry = f.manager.entities,
    maps = api.bindAuthorityWorld(new Map([[f.map.id, f.map]]), f.map).maps,
    initial = api.captureAuthorityReferenceInitialWorld({
      manager: f.manager,
      maps,
      player: f.player,
      modernInitial: f.entities,
      contentIdentity: 'c'.repeat(64),
    }),
    baseUniverse = api.captureAuthorityReferenceUniverse({ initial }),
    references = new api.References({
      manager: f.manager,
      maps,
      universe: baseUniverse,
      contentIdentity: 'c'.repeat(64),
      namespace: 'e'.repeat(32),
    }),
    revision = references.allocationRevision(),
    ownership = f.ownership.checkpointStates()
  let reached = 0
  control.observe = (world: any, registration: any) => {
    reached++
    const target = f.entities[7].item,
      parent = target.parent,
      raw = api.createAuthorityRawPlanningData()
    api.readAuthorityRawPlanningField(raw, target, 'parent')
    const review = <T,>(body: () => T): T => {
        api.assertAuthorityRawPlanningData(raw)
        try {
          return body()
        } finally {
          api.assertAuthorityRawPlanningData(raw)
        }
      },
      universe = api.captureAuthorityRegisteredReferenceUniverse(
        { initial, npcBirths: f.service, registration, ownershipUniverse: world.universe },
        review,
      ),
      prepared = api.prepareAuthorityRuntimeReferenceRegistrationUniverse(
        references,
        registration.entityRegistry,
        universe,
        registration,
        review,
      ),
      options = {
        references,
        allocations: prepared.allocations,
        manager: f.manager,
        registry: registration.entityRegistry,
      },
      first = f.entities[0].base,
      later = f.entities[1].base,
      firstDescriptor = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
      laterDescriptor = Object.getOwnPropertyDescriptor(later, 'toPlainObject'),
      scope = <T,>(body: (fresh: <V>(supplier: () => V) => V) => T): T =>
        api.withAuthorityRuntimeReferenceRegistrationUniverse(references, prepared, review, () =>
          body(
            <V,>(supplier: () => V): V =>
              api.reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier(references, prepared, supplier),
          ),
        )
    let firstReads = 0,
      laterReads = 0,
      escaped: any
    try {
      assert.throws(
        () => api.readAuthorityNpcSpatialPlan(world.spatialPlan, options, review),
        /allocating|registration|candidate|scope/,
        'a genuine candidate alone cannot stand in for its active native frame',
      )
      Object.defineProperty(first, 'toPlainObject', {
        configurable: true,
        get() {
          firstReads++
          target.parent = 'owned transient registered spatial operand'
          return () => structuredClone(f.input.npc.raw.Base)
        },
      })
      Object.defineProperty(later, 'toPlainObject', {
        configurable: true,
        get() {
          laterReads++
          target.parent = parent
          return () => structuredClone(f.input.children[0].raw.Base)
        },
      })
      assert.throws(
        () => scope(fresh => api.readAuthorityNpcSpatialPlan(world.spatialPlan, options, fresh)),
        hasRegisteredSpatialRawChange,
      )
      assert.equal(firstReads, 1)
      assert.equal(laterReads, 0, 'the private graph source validation stops before a later repair provider')
      target.parent = parent
      for (const [value, descriptor] of [
        [first, firstDescriptor],
        [later, laterDescriptor],
      ] as const)
        if (descriptor) Object.defineProperty(value, 'toPlainObject', descriptor)
        else Reflect.deleteProperty(value, 'toPlainObject')
      const honest = scope(fresh => {
        escaped = fresh
        return api.readAuthorityNpcSpatialPlan(world.spatialPlan, options, fresh)
      })
      assert.equal(honest.mode, 'birth')
      assert.ok(honest.operations.length > 0)
      assert.equal(honest.allocations === prepared.allocations, true)
      // The plan addresses only its genuine graph objects. An unrelated controlled
      // allocation still belongs to the mandatory whole-reference preflight.
      const unrelated = f.player.base,
        unrelatedType = Object.getOwnPropertyDescriptor(unrelated, 'type')
      let unrelatedReads = 0
      assert.equal(
        !unrelatedType || unrelatedType.configurable,
        true,
        'owned unrelated type descriptor is configurable; never weaken a fixed Source field',
      )
      try {
        Object.defineProperty(unrelated, 'type', {
          configurable: true,
          get() {
            unrelatedReads++
            throw Error('unrelated semantic row must wait for full preflight')
          },
        })
        const selectedOnly = scope(fresh => api.readAuthorityNpcSpatialPlan(world.spatialPlan, options, fresh))
        assert.equal(selectedOnly.operations === honest.operations, true)
        assert.equal(unrelatedReads, 0, 'selected native actor reads do not rescan unrelated semantic rows')
        assert.throws(
          () =>
            scope(_fresh => {
              prepared.preflightApply()
            }),
          (error: unknown) => hasRegisteredSpatialRawChange(error, /accessor.*type/),
        )
        assert.equal(unrelatedReads, 0, 'the real global preflight refuses the accessor before invocation')
      } finally {
        if (unrelatedType) Object.defineProperty(unrelated, 'type', unrelatedType)
        else Reflect.deleteProperty(unrelated, 'type')
      }
      scope(_fresh => {
        prepared.preflightApply()
      })

      let callbacks = 0
      assert.throws(
        () =>
          escaped(() => {
            callbacks++
          }),
        /active|scope|operation/,
      )
      assert.equal(callbacks, 0)
      throw Error('owned registered spatial supplier probe completed before physical registration')
    } finally {
      target.parent = parent
      for (const [value, descriptor] of [
        [first, firstDescriptor],
        [later, laterDescriptor],
      ] as const)
        if (descriptor) Object.defineProperty(value, 'toPlainObject', descriptor)
        else Reflect.deleteProperty(value, 'toPlainObject')
      api.disposeAuthorityRawPlanningData(raw)
      prepared.discard()
      universe.dispose()
    }
  }
  try {
    assert.throws(
      () => f.service.tick(f.context()),
      /owned registered spatial supplier probe completed before physical registration/,
    )
    assert.equal(reached, 1)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(references.allocationRevision() === revision, true)
    assert.equal(f.notifications.length, 0)
    assert.deepEqual(f.ownership.checkpointStates(), ownership)
  } finally {
    control.observe = undefined
    references.dispose()
    initial.dispose()
    f.scripts.dispose()
    f.service.dispose()
  }
})

// A real coordinator-created pending eight-object copy. The finalizer hook
// observes its genuine candidate universe before physical publication.
async function nativeStagedGraphProbe(body: (p: any) => void) {
  const control: { events: string[]; observe?: (world: any, registration: any) => void } = { events: [] },
    f = await fixture(false, control),
    before = f.snapshot(),
    registry = f.manager.entities,
    pools = f.manager.poolStats()
  let reached = 0
  control.observe = (world: any, registration: any) => {
    reached++
    const born = Array.from(registration.entityRegistry.values()).find(
      (entity: any) => !registry.has(entity.id) && entity.base.type === 'Npc',
    )
    assert.ok(born, 'the real birth provides its actual staged NPC allocation')
    const ordinary = (review: any) => f.service.sourceMember(born, world.universe, review),
      native = (review: any) => api.readAuthorityNpcSourceMemberNative(f.service, born, world.universe, review),
      member = ordinary((supplier: () => unknown) => supplier())
    assert.ok(member)
    assert.equal(member.graph.npc === born, true)
    assert.equal(member.graph.objects.length, 8)
    body({ f, world, registration, born, member, ordinary, native })
    throw Error('owned native staged graph probe complete before physical registration')
  }
  try {
    assert.throws(
      () => f.service.tick(f.context()),
      /owned native staged graph probe complete before physical registration/,
    )
    assert.equal(reached, 1)
    assert.equal(f.manager.entities === registry, true)
    assert.deepEqual(f.snapshot(), before)
    assert.deepEqual(f.manager.poolStats(), pools)
    assert.equal(f.notifications.length, 0)
    control.observe = undefined
    assert.equal(
      f.service.tick(f.context()),
      true,
      'a real fresh birth succeeds after all probe reservations are released',
    )
    assert.equal(f.manager.entities.size, 17)
    assert.equal(f.notifications.length, 8)
  } finally {
    control.observe = undefined
    f.scripts.dispose()
    f.service.dispose()
  }
}
const stagedGraphMember = (member: any) => ({
  sourceId: member.sourceId,
  ownerId: member.ownerId,
  templateHash: member.templateHash,
  role: member.role,
  active: member.active,
})
function stagedGraphRestore(value: any, key: PropertyKey, descriptor: PropertyDescriptor | undefined) {
  if (descriptor) Object.defineProperty(value, key, descriptor)
  else Reflect.deleteProperty(value, key)
}
function stagedGraphFault(error: unknown, predicate: (value: unknown) => boolean): boolean {
  const pending: unknown[] = [error],
    seen = new Set<unknown>()
  for (let i = 0; i < pending.length && i < 128; i++) {
    const value = pending[i]
    if (predicate(value)) return true
    if (!value || typeof value !== 'object' || seen.has(value)) continue
    seen.add(value)
    for (const key of ['cause', 'errors']) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      if (!descriptor || !Object.hasOwn(descriptor, 'value')) continue
      if (key === 'cause') pending.push(descriptor.value)
      else if (Array.isArray(descriptor.value))
        for (let at = 0; at < descriptor.value.length && at < 16; at++) {
          const cell = Object.getOwnPropertyDescriptor(descriptor.value, at)
          if (cell && Object.hasOwn(cell, 'value')) pending.push(cell.value)
        }
    }
  }
  return false
}
function stagedGraphReview(raw: any) {
  return <T,>(body: () => T): T => {
    api.assertAuthorityRawPlanningData(raw)
    let value: T | undefined,
      failed = false,
      fault: unknown
    try {
      value = body()
    } catch (error) {
      failed = true
      fault = error
    }
    try {
      api.assertAuthorityRawPlanningData(raw)
    } catch (error) {
      if (failed) throw new AggregateError([fault, error], 'owned graph supplier and independent Raw close failed')
      throw error
    }
    if (failed) throw fault
    return value as T
  }
}
test('genuine staged native SourceMember uses own DATA reductions while original graph methods and generic counts remain authoritative', async () => {
  await nativeStagedGraphProbe(p => {
    let generic = 0,
      native = 0,
      again = 0
    const first = p.ordinary((body: () => unknown) => {
        generic++
        return body()
      }),
      actual = p.native((body: () => unknown) => {
        native++
        return body()
      }),
      last = p.ordinary((body: () => unknown) => {
        again++
        return body()
      })
    assert.deepEqual(stagedGraphMember(actual), stagedGraphMember(first))
    assert.deepEqual(stagedGraphMember(last), stagedGraphMember(first))
    assert.equal(actual.graph === first.graph, true)
    assert.ok(native > 0)
    assert.equal(again, generic, 'default SourceMember review counts are stable across explicit calls')
    assert.equal(api.isOriginalNpcCopyGraphNativeCurrent(first.graph), true)
    const base = p.f.entities[0].base,
      descriptor = Object.getOwnPropertyDescriptor(base, 'toPlainObject'),
      projection = structuredClone(p.f.input.npc.raw.Base),
      type = Object.getOwnPropertyDescriptor(projection, 'type')!
    try {
      Object.defineProperty(base, 'toPlainObject', {
        configurable: true,
        value() {
          return projection
        },
      })
      for (const operation of ['source', 'initial', 'lineage'] as const) {
        const registry = operation === 'lineage' ? p.registration.entityRegistry : undefined,
          run = (review: any) => {
            if (operation === 'source') first.graph.assertSource(review)
            else if (operation === 'initial') first.graph.assertInitial(review)
            else first.graph.assertLineage(registry, review)
          }
        let defaultCalls = 0,
          nativeCalls = 0
        run((body: () => unknown) => {
          defaultCalls++
          return body()
        })
        api.reviewOriginalNpcCopyGraphNative(first.graph, operation, registry, (body: () => unknown) => {
          nativeCalls++
          return body()
        })
        assert.ok(defaultCalls > 0)
        assert.equal(
          nativeCalls,
          defaultCalls,
          'default and explicit ' + operation + ' share the same owned operation and review budget',
        )
        if (operation === 'source') {
          let getterHits = 0,
            controlledCalls = 0
          try {
            Object.defineProperty(projection, 'type', {
              configurable: true,
              enumerable: type.enumerable,
              get() {
                getterHits++
                return type.value
              },
            })
            run((body: () => unknown) => {
              controlledCalls++
              return body()
            })
            assert.ok(getterHits > 0, 'the original validator consumes the actual Source projection type')
            assert.equal(
              controlledCalls,
              defaultCalls + getterHits,
              'own DATA removes exactly the property boundaries retained for an equivalent unknown getter',
            )
          } finally {
            Object.defineProperty(projection, 'type', type)
          }
        }
      }
    } finally {
      stagedGraphRestore(base, 'toPlainObject', descriptor)
    }
  })
})
test('genuine staged native graph keeps unknown projection mutation fenced before later repair and retries with original lineage', async () => {
  await nativeStagedGraphProbe(p => {
    const first = p.f.entities[0].base,
      later = p.f.entities[1].base,
      target = p.f.entities[7].item,
      parent = target.parent,
      a = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
      b = Object.getOwnPropertyDescriptor(later, 'toPlainObject'),
      raw = api.createAuthorityRawPlanningData()
    api.readAuthorityRawPlanningField(raw, target, 'parent')
    let firstReads = 0,
      laterReads = 0
    try {
      Object.defineProperty(first, 'toPlainObject', {
        configurable: true,
        get() {
          firstReads++
          target.parent = 'owned native graph first projection'
          return () => structuredClone(p.f.input.npc.raw.Base)
        },
      })
      Object.defineProperty(later, 'toPlainObject', {
        configurable: true,
        get() {
          laterReads++
          target.parent = parent
          return () => structuredClone(p.f.input.children[0].raw.Base)
        },
      })
      assert.equal(p.f.service.sourceMember(p.born, p.world.universe).graph === p.member.graph, true)
      assert.ok(firstReads > 0 && laterReads > 0)
      assert.equal(target.parent, parent, 'the actual legacy supplier control mutates and later repairs')
      firstReads = laterReads = 0
      assert.throws(
        () => p.native(stagedGraphReview(raw)),
        error => hasRegisteredSpatialRawChange(error, /parent/),
      )
      assert.equal(firstReads, 1)
      assert.equal(laterReads, 0, 'unknown getter remains a full boundary before any later repair')
    } finally {
      target.parent = parent
      stagedGraphRestore(first, 'toPlainObject', a)
      stagedGraphRestore(later, 'toPlainObject', b)
      api.disposeAuthorityRawPlanningData(raw)
    }
    const honest = p.native((body: () => unknown) => body())
    assert.deepEqual(stagedGraphMember(honest), stagedGraphMember(p.member))
    assert.equal(honest.graph === p.member.graph, true)
  })
})
test('genuine staged native graph suspends DATA scope through the entire external review and unknown projection callback', async () => {
  await nativeStagedGraphProbe(p => {
    const first = p.f.entities[0].base,
      descriptor = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
      projection = structuredClone(p.f.input.npc.raw.Base),
      type = Object.getOwnPropertyDescriptor(projection, 'type')
    assert.ok(type && Object.hasOwn(type, 'value'), 'the owned source projection supplies an own DATA type')
    let outside = 0,
      pre = 0,
      inside = 0,
      post = 0,
      projectionBody = 0,
      observed = false,
      projectionObserved = false,
      probing = false,
      probeCalls = 0
    const review = (body: () => unknown): unknown => {
      if (probing) {
        probeCalls++
        return body()
      }
      if (observed) return body()
      const stack = new Error().stack
      if (
        typeof stack !== 'string' ||
        stack.length >= 32768 ||
        !stack.includes('reviewOwnedOriginalNpcCopyGraph') ||
        !stack.includes('checkSourceWithSuppliers')
      )
        return body()
      observed = true
      probe('pre')
      let value: unknown
      try {
        probe('inside')
        value = body()
      } finally {
        probe('post')
      }
      return value
    }
    const probe = (kind: 'pre' | 'inside' | 'post' | 'projection' | 'outside') => {
      probeCalls = 0
      probing = true
      try {
        assert.equal(api.readOriginalNpcCopyProperty(review, projection, 'type'), type.value)
      } finally {
        probing = false
      }
      assert.equal(
        probeCalls,
        1,
        'the exact same reviewer for ' + kind + ' cannot borrow the enclosing native DATA scope',
      )
      if (kind === 'pre') pre++
      else if (kind === 'inside') inside++
      else if (kind === 'post') post++
      else if (kind === 'projection') projectionBody++
      else outside++
    }
    try {
      Object.defineProperty(first, 'toPlainObject', {
        configurable: true,
        value: function (this: unknown) {
          if (!projectionObserved) {
            projectionObserved = true
            probe('projection')
          }
          return structuredClone(projection)
        },
      })
      const actual = p.ordinary(review)
      assert.equal(actual.graph === p.member.graph, true)
      assert.equal(pre, 1)
      assert.equal(inside, 1)
      assert.equal(post, 1)
      assert.equal(projectionBody, 1)
      probe('outside')
      assert.equal(outside, 1, 'the same reviewer also sees no DATA scope after native return')
    } finally {
      stagedGraphRestore(first, 'toPlainObject', descriptor)
    }
    assert.deepEqual(stagedGraphMember(p.ordinary((body: () => unknown) => body())), stagedGraphMember(p.member))
  })
})
test('genuine staged native graph preserves undefined and independent Raw postfault then revokes callbacks and retries', async () => {
  await nativeStagedGraphProbe(p => {
    const first = p.f.entities[0].base,
      target = p.f.entities[7].item,
      parent = target.parent,
      descriptor = Object.getOwnPropertyDescriptor(first, 'toPlainObject'),
      raw = api.createAuthorityRawPlanningData()
    api.readAuthorityRawPlanningField(raw, target, 'parent')
    let calls = 0,
      escaped: (() => unknown) | undefined,
      failed = false,
      caught: unknown
    try {
      Object.defineProperty(first, 'toPlainObject', {
        configurable: true,
        value: function () {
          calls++
          target.parent = 'owned native graph undefined supplier'
          throw undefined
        },
      })
      try {
        p.native((body: () => unknown) => {
          escaped = body
          return stagedGraphReview(raw)(body)
        })
      } catch (error) {
        failed = true
        caught = error
      } finally {
        target.parent = parent
      }
      assert.equal(failed, true)
      assert.equal(calls, 1)
      assert.equal(
        stagedGraphFault(caught, value => value === undefined),
        true,
      )
      assert.equal(hasRegisteredSpatialRawChange(caught, /parent/), true)
      assert.ok(escaped)
      assert.throws(() => escaped!(), /exactly once synchronously/)
      let swallowed = 0
      calls = 0
      failed = false
      Object.defineProperty(first, 'toPlainObject', {
        configurable: true,
        value: function () {
          calls++
          throw undefined
        },
      })
      try {
        p.native((body: () => unknown) => {
          try {
            return body()
          } catch (error) {
            if (!swallowed) {
              swallowed++
              assert.equal(error, undefined)
              return null
            }
            throw error
          }
        })
      } catch (error) {
        failed = true
        assert.equal(error, undefined)
      }
      assert.equal(failed, true, 'a reviewer cannot swallow the actual first thrown undefined')
      assert.equal(calls, 1)
      assert.equal(swallowed, 1)
    } finally {
      target.parent = parent
      stagedGraphRestore(first, 'toPlainObject', descriptor)
      api.disposeAuthorityRawPlanningData(raw)
    }
    const honest = p.native((body: () => unknown) => body())
    assert.deepEqual(stagedGraphMember(honest), stagedGraphMember(p.member))
    let ordinary = 0
    p.member.graph.assertSource((body: () => unknown) => {
      ordinary++
      return body()
    })
    assert.ok(ordinary > 0, 'the original generic validator still owns every ordinary callback after failure')
  })
})

test('default reviewed staged graph permits finite same-graph nesting and restores the parent DATA budget', async () => {
  await nativeStagedGraphProbe(p => {
    const graph = p.member.graph,
      projection = structuredClone(p.f.input.npc.raw.Base),
      type = Object.getOwnPropertyDescriptor(projection, 'type')!
    let baseline = 0,
      outerCalls = 0,
      nestedCalls = 0,
      nested = false,
      entered = false,
      probing = false,
      probeCalls = 0
    graph.assertSource((body: () => unknown) => {
      baseline++
      return body()
    })
    const probe = () => {
        probeCalls = 0
        probing = true
        try {
          assert.equal(api.readOriginalNpcCopyProperty(review, projection, 'type'), type.value)
        } finally {
          probing = false
        }
        assert.equal(probeCalls, 1, 'the unknown reviewer cannot borrow either child or parent DATA scope')
      },
      review = (body: () => unknown): unknown => {
        if (probing) {
          probeCalls++
          return body()
        }
        if (nested) {
          nestedCalls++
          return body()
        }
        outerCalls++
        if (!entered) {
          const stack = new Error().stack
          if (
            typeof stack === 'string' &&
            stack.length < 32768 &&
            stack.includes('reviewOwnedOriginalNpcCopyGraph') &&
            stack.includes('checkSourceWithSuppliers')
          ) {
            entered = true
            probe()
            nested = true
            try {
              graph.assertLineage(p.registration.entityRegistry, review)
            } finally {
              nested = false
            }
            probe()
          }
        }
        return body()
      }
    graph.assertSource(review)
    assert.equal(entered, true, 'the nested call starts inside an actual original graph validator supplier')
    assert.ok(nestedCalls > 0, 'the genuine child operation owns its full reviewer boundary')
    assert.equal(outerCalls, baseline, 'returning from the child restores the exact parent review budget')
    probe()
    let again = 0
    graph.assertSource((body: () => unknown) => {
      again++
      return body()
    })
    assert.equal(again, baseline)
  })
})

// Actual pending eight-object coordinator copy and original outer cleanup.
async function registeredAllocationReuseProbe(body: (p: any) => void) {
  const control: { events: string[]; observe?: (world: any, registration: any) => void } = { events: [] },
    f = await fixture(false, control),
    before = f.snapshot(),
    registry = f.manager.entities,
    pools = f.manager.poolStats(),
    maps = api.bindAuthorityWorld(new Map([[f.map.id, f.map]]), f.map).maps,
    initial = api.captureAuthorityReferenceInitialWorld({
      manager: f.manager,
      maps,
      player: f.player,
      modernInitial: f.entities,
      contentIdentity: 'c'.repeat(64),
    })
  let reached = 0
  control.observe = (world: any, registration: any) => {
    reached++
    const candidate = registration.entityRegistry,
      staged = Array.from(candidate.values()).filter((entity: any) => !registry.has(entity.id)) as any[]
    assert.equal(staged.length, 8)
    assert.equal(staged[0].base.type, 'Npc')
    assert.equal(f.manager.entities === registry, true)
    const cap = api.captureAuthorityRegisteredReferenceUniverseNative(
        { initial, npcBirths: f.service, registration, ownershipUniverse: world.universe },
        (supplier: () => unknown) => supplier(),
      ),
      generic = (review: any) => api.readAuthorityReferenceUniverse(cap, f.manager, candidate, review),
      native = (review: any) => api.readAuthorityReferenceUniverseNative(cap, f.manager, candidate, review)
    try {
      body({ f, world, registration, candidate, staged, cap, generic, native })
      throw Error('owned registered member allocation probe complete before physical registration')
    } finally {
      cap.dispose()
    }
  }
  try {
    assert.throws(
      () => f.service.tick(f.context()),
      /owned registered member allocation probe complete before physical registration/,
    )
    assert.equal(reached, 1)
    assert.equal(f.manager.entities === registry, true)
    assert.deepEqual(f.snapshot(), before)
    assert.deepEqual(f.manager.poolStats(), pools)
    assert.equal(f.notifications.length, 0)
    control.observe = undefined
    assert.equal(
      f.service.tick(f.context()),
      true,
      'natural coordinator cleanup releases the actual registration before a fresh real birth',
    )
    assert.equal(f.manager.entities.size, 17)
    assert.equal(f.notifications.length, 8)
  } finally {
    control.observe = undefined
    initial.dispose()
    f.scripts.dispose()
    f.service.dispose()
  }
}
const registeredReuseShape = (rows: any[]) =>
  rows.map(row => ({ id: row.entity.id, key: row.key, active: row.active, lineage: { ...row.lineage } }))
function registeredReuseRun(run: (review: any) => any, hook?: (body: () => unknown) => void) {
  let calls = 0
  const rows = run((body: () => unknown) => {
    calls++
    hook?.(body)
    return body()
  })
  return { rows, calls }
}
// Observe the actual original static method's existing private cache receiver,
// then restore native dispatch BEFORE any tested operation/metadata query.
function registeredReuseNameCache(token: any) {
  const descriptor = Object.getOwnPropertyDescriptor(Map.prototype, 'get')!,
    native = descriptor.value,
    apply = Reflect.apply
  let cache: any = null,
    observing = false
  Object.defineProperty(Map.prototype, 'get', {
    ...descriptor,
    value: function (this: unknown, key: unknown) {
      if (!observing) {
        observing = true
        try {
          const stack = new Error().stack
          if (typeof stack === 'string' && stack.includes('componentToName')) cache = this
        } finally {
          observing = false
        }
      }
      return apply(native, this, [key])
    },
  })
  try {
    api.Entity.componentToName(token)
  } finally {
    Object.defineProperty(Map.prototype, 'get', descriptor)
  }
  assert.ok(cache instanceof Map, 'actual original componentToName exposed only its native cache receiver')
  return cache as Map<string, string>
}
test('genuine native registered members reuse one warm allocation capture with identical lineage and fewer original name boundaries', async () => {
  await registeredAllocationReuseProbe(p => {
    const first = registeredReuseRun(p.generic),
      actual = registeredReuseRun(p.native),
      again = registeredReuseRun(p.generic),
      saved = p.staged.reduce((n: number, e: any) => n + e.components.length, 0)
    assert.equal(first.rows.length, 17)
    assert.deepEqual(registeredReuseShape(actual.rows), registeredReuseShape(first.rows))
    assert.deepEqual(registeredReuseShape(again.rows), registeredReuseShape(first.rows))
    assert.equal(again.calls, first.calls, 'ordinary review semantics remain exact before and after native entry')
    const descriptor = Object.getOwnPropertyDescriptor(api.Entity, 'componentToName')!,
      original = descriptor.value
    let fallback: any,
      delegated = 0
    try {
      Object.defineProperty(api.Entity, 'componentToName', {
        ...descriptor,
        value: function (this: unknown, value: unknown) {
          delegated++
          return Reflect.apply(original, this, [value])
        },
      })
      fallback = registeredReuseRun(p.native)
    } finally {
      Object.defineProperty(api.Entity, 'componentToName', descriptor)
    }
    assert.ok(
      delegated > 0,
      'a real custom provider forces the supported old nested path; no fake native flag is granted',
    )
    assert.deepEqual(registeredReuseShape(fallback.rows), registeredReuseShape(first.rows))
    assert.equal(
      fallback.calls - actual.calls,
      saved,
      'native fallback control isolates exactly the duplicate capture name boundaries, independent of earlier nativeGraph reductions',
    )
    const born = actual.rows.filter((row: any) => p.staged.includes(row.entity))
    assert.equal(born.length, 8)
    assert.equal(
      born.every((row: any) => row.lineage.kind === 'npc-copy' && row.active === true),
      true,
    )
    assert.equal(
      born.every((row: any) => Object.isFrozen(row) && Object.isFrozen(row.lineage)),
      true,
    )
    for (const row of born) {
      assert.equal(p.candidate.get(row.entity.id) === row.entity, true)
      row.assertCurrent((body: () => unknown) => body())
    }
    assert.deepEqual(
      registeredReuseShape(p.native((body: () => unknown) => body())),
      registeredReuseShape(first.rows),
      'original member current validation and fresh native read agree',
    )
  })
})
test('genuine native registered members retain cold custom and callback-fault fallback then release the actual birth reservation', async () => {
  await registeredAllocationReuseProbe(p => {
    const generic = registeredReuseRun(p.generic),
      honest = registeredReuseRun(p.native),
      first = p.staged[0],
      token = first.components[0],
      selector = typeof token === 'string' ? token : token.componentName || token.name,
      cache = registeredReuseNameCache(token),
      get = Object.getOwnPropertyDescriptor(Map.prototype, 'get')!.value,
      ownGet = Object.getOwnPropertyDescriptor(cache, 'get'),
      cached = Reflect.apply(get, cache, [selector])
    assert.ok(typeof cached === 'string')
    const expected = registeredReuseShape(generic.rows)
    for (const kind of ['cold', 'custom'] as const) {
      let armed = false,
        customCalls = 0
      try {
        const actual = registeredReuseRun(p.native, () => {
          if (armed) return
          const stack = new Error().stack
          if (typeof stack !== 'string' || !stack.includes('withRegisteredAllocation')) return
          armed = true
          if (kind === 'cold') cache.delete(selector)
          else
            Object.defineProperty(cache, 'get', {
              configurable: true,
              writable: true,
              value: function (this: unknown, key: unknown) {
                customCalls++
                stagedGraphRestore(cache, 'get', ownGet)
                return Reflect.apply(get, this, [key])
              },
            })
        })
        assert.equal(armed, true)
        assert.deepEqual(registeredReuseShape(actual.rows), expected)
        assert.equal(
          actual.calls,
          honest.calls + first.components.length,
          "one unknown provider permanently retains that row's duplicate capture even after the cache becomes warm/native again",
        )
        assert.equal(actual.calls < generic.calls, true)
        assert.equal(customCalls, kind === 'custom' ? 1 : 0)
      } finally {
        stagedGraphRestore(cache, 'get', ownGet)
        cache.set(selector, cached)
      }
    }
    const target = p.f.entities[7].item,
      parent = target.parent,
      descriptor = Object.getOwnPropertyDescriptor(api.Entity, 'componentToName')!,
      original = descriptor.value,
      raw = api.createAuthorityRawPlanningData()
    api.readAuthorityRawPlanningField(raw, target, 'parent')
    let stageCalls = 0,
      escaped: (() => unknown) | undefined
    try {
      Object.defineProperty(api.Entity, 'componentToName', {
        ...descriptor,
        value: function (this: unknown, value: unknown) {
          const result = Reflect.apply(original, this, [value]),
            stack = new Error().stack
          if (value === token && typeof stack === 'string' && stack.includes('withRegisteredAllocation')) {
            stageCalls++
            if (stageCalls === 2) target.parent = 'owned second original registered name call'
          }
          return result
        },
      })
      assert.throws(
        () =>
          p.native((body: () => unknown) => {
            escaped = body
            return stagedGraphReview(raw)(body)
          }),
        error => hasRegisteredSpatialRawChange(error, /parent/),
      )
      assert.equal(
        stageCalls,
        2,
        'a custom name function returning real names must retain its SECOND nested invocation and its visible side effect',
      )
      assert.ok(escaped)
      assert.throws(() => escaped!(), /exactly once|synchronously/)
    } finally {
      target.parent = parent
      Object.defineProperty(api.Entity, 'componentToName', descriptor)
      stagedGraphRestore(cache, 'get', ownGet)
      cache.set(selector, cached)
      api.disposeAuthorityRawPlanningData(raw)
    }
    assert.deepEqual(
      registeredReuseShape(p.native((body: () => unknown) => body())),
      expected,
      'faulted read clears native reuse state before an honest fresh read',
    )
  })
})
// The production merchant identification source reads original-grid identity
// before captureGeneratedGroup reaches enrollOriginalItemGrid. Use the same
// ordering with independently authored source rows and the real copy service.
function bindPooledBirthGridSources(f: any) {
  const sources = new Map<string, any>(f.input.children.map((row: any) => [row.sourceId, row])),
    initial = new Map<string, any>(f.entities.slice(1).map((entity: any) => [entity.sourcePath, entity])),
    observed: { entity: any; id: string; sourceId: string; base: any; item: any; staged: boolean }[] = []
  const source = (entity: any) => {
    if (initial.get(entity.sourcePath) === entity) return sources.get(entity.sourcePath) ?? null
    const member = f.service.sourceMember(entity)
    if (!member || member.role !== 'item') return null
    const raw = sources.get(member.sourceId)
    assert.ok(raw, 'actual copied item resolves one authored Source child')
    assert.equal(member.graph.children.includes(entity), true, 'actual private Source member owns the child')
    return raw
  }
  f.ownership.bindOriginalItemGrid(
    (entity: any) => source(entity)?.raw.Item.invLocation ?? null,
    (snapshot: any, records: ReadonlyMap<string, any>, owners: ReadonlyMap<string, any>) => {
      for (const owner of snapshot.owners) {
        const holder = owners.get(owner.id)
        assert.ok(holder)
        api.buildOriginalInventoryOccupancy(
          holder.entity.base.type,
          owner.items
            .filter((entry: any) => records.get(entry.id)?.type !== 'Gold')
            .map((entry: any) => {
              const record = records.get(entry.id),
                raw = record && source(record.entity),
                item = snapshot.items.find((row: any) => row.id === entry.id)
              assert.ok(record && raw && item, 'original grid layout has actual source and record')
              return {
                id: entry.id,
                inventoryLocation: item.inventoryLocation ?? record.invLocation,
                footprint: () => ({ columns: 1, rows: 1 }),
              }
            }),
        )
      }
    },
  )
  let identificationCalls = 0
  f.ownership.bindIdentificationProfile((entity: any) => {
    identificationCalls++
    const member = f.service.sourceMember(entity)
    if (!member || member.role !== 'item') return null
    const raw = source(entity)
    observed.push({
      entity,
      id: entity.id,
      sourceId: member.sourceId,
      base: entity.base,
      item: entity.item,
      staged: f.manager.entities.get(entity.id) !== entity,
    })
    // This strict public read MUST run before the later grid enrollment. It is
    // exactly the reached ordering that exposed the stale recycled profile.
    assert.equal(
      f.ownership.itemInventoryLocationForIdentity(entity),
      raw.raw.Item.invLocation,
      'merchant-style source reads the current original grid identity',
    )
    return raw.raw.Item.flags
  })
  return { observed, source, identificationCalls: () => identificationCalls }
}
function closePooledBirthGridFixture(f: any): void {
  try {
    f.service.dispose()
    f.scripts.dispose()
  } finally {
    for (const entity of [...f.manager.entities.values()]) f.manager.removeEntity(entity)
    f.documents.clear()
    f.tiles.clear()
    f.sectors.clear()
    f.notifications.length = 0
    f.entities.length = 0
  }
}
function assertRetainedOriginalGridStillStrict(f: any): void {
  const entity = f.entities[1],
    id = entity.sourcePath
  try {
    entity.sourcePath = id + ':unreviewed'
    assert.throws(() => f.ownership.itemInventoryLocationForIdentity(entity), /Original grid item allocation changed/)
  } finally {
    entity.sourcePath = id
  }
  f.ownership.validateCurrent()
}
function assertPooledGridRetry(
  f: any,
  first: ReturnType<typeof bindPooledBirthGridSources>,
  firstRows: typeof first.observed,
): void {
  const later = first.observed.slice(firstRows.length),
    reused = later.filter(row => firstRows.some(before => before.entity === row.entity))
  assert.equal(later.length, 7, 'all actual retried children receive fresh identification source checks')
  assert.ok(reused.length > 0, 'real Manager Entity pool reuse is required')
  assert.equal(
    reused.every(row => row.staged),
    true,
    'recycled children are still genuinely unregistered during source approval',
  )
  assert.ok(
    reused.some(row =>
      firstRows.some(before => before.entity === row.entity && (before.base !== row.base || before.item !== row.item)),
    ),
    'actual pooled Entity has new component presentation identities',
  )
  const id = f.service.projection().objects[0].id,
    owner = f.manager.entities.get(id)
  assert.ok(owner)
  assert.equal(owner.critter.inventory.length, 7)
  for (const entry of owner.critter.inventory) {
    const child = f.manager.entities.get(entry.id),
      member = f.service.sourceMember(child),
      raw = first.source(child)
    assert.ok(member && raw)
    assert.equal(member.ownerId, id)
    assert.equal(member.active, true)
    assert.equal(f.ownership.itemInventoryLocationForIdentity(child), raw.raw.Item.invLocation)
  }
  const child = f.manager.entities.get(owner.critter.inventory[0].id),
    old = child.sourcePath
  try {
    child.sourcePath = old + ':unreviewed'
    assert.throws(() => f.ownership.itemInventoryLocationForIdentity(child), /Original grid item allocation changed/)
  } finally {
    child.sourcePath = old
  }
  f.ownership.validateCurrent()
}

test('failed generated birth apply retires stale grid metadata before real pooled retry identification while live sources stay strict', async () => {
  const control = { events: [] as string[], fault: true },
    f = await fixture(false, control),
    grid = bindPooledBirthGridSources(f),
    before = JSON.stringify(f.snapshot()),
    registry = f.manager.entities,
    pools = f.manager.poolStats()
  try {
    assert.throws(() => f.service.tick(f.context(250)), /owned final world failure/)
    assert.deepEqual(control.events, ['prepare', 'preflight', 'apply', 'rollback', 'discard'])
    assert.equal(f.manager.entities === registry, true)
    assert.equal(JSON.stringify(f.snapshot()), before)
    assert.deepEqual(f.manager.poolStats(), pools)
    assert.equal(f.notifications.length, 0)
    const first = grid.observed.slice()
    assert.equal(first.length, 7)
    assert.equal(
      first.every(row => row.staged),
      true,
    )
    assertRetainedOriginalGridStillStrict(f)
    control.fault = false
    control.events.length = 0
    assert.equal(f.service.tick(f.context(250)), true, 'same actual generator retries after full natural undo')
    assert.deepEqual(control.events, ['prepare', 'preflight', 'apply', 'publish', 'discard'])
    assertPooledGridRetry(f, grid, first)
    assert.equal(f.notifications.length, 8)
    assert.equal(f.manager.entities.size, 17)
  } finally {
    closePooledBirthGridFixture(f)
  }
})

test('generated grid metadata from preparation failure cannot contaminate a fresh genuine pooled birth or erase live source approval', async () => {
  const f = await fixture(),
    grid = bindPooledBirthGridSources(f),
    before = JSON.stringify(f.snapshot()),
    registry = f.manager.entities,
    pools = f.manager.poolStats(),
    original = f.scripts.prepareGeneratedRegistration,
    failure = new Error('owned generated grid registration preparation failure')
  let reached = 0
  try {
    f.scripts.prepareGeneratedRegistration = function () {
      reached++
      throw failure
    }
    assert.throws(
      () => f.service.tick(f.context(250)),
      error => error === failure,
    )
    assert.equal(reached, 1)
    assert.equal(f.manager.entities === registry, true)
    assert.equal(JSON.stringify(f.snapshot()), before)
    assert.deepEqual(f.manager.poolStats(), pools)
    const first = grid.observed.slice()
    assert.equal(first.length, 7)
    assert.equal(
      first.every(row => row.staged),
      true,
    )
    assertRetainedOriginalGridStillStrict(f)
    f.scripts.prepareGeneratedRegistration = original
    assert.equal(
      f.service.tick(f.context(250)),
      true,
      'natural resource disposal permits the same real generator retry',
    )
    assertPooledGridRetry(f, grid, first)
    assert.equal(f.notifications.length, 8)
    assert.equal(f.manager.entities.size, 17)
  } finally {
    f.scripts.prepareGeneratedRegistration = original
    closePooledBirthGridFixture(f)
  }
})

test('same unregistered generated allocation cannot replace Flags and reapprove source metadata before its real first apply', async () => {
  let f: any,
    grid: ReturnType<typeof bindPooledBirthGridSources>,
    checks = 0
  const group = (graph: any, registry: any) => ({
    owner: graph.npc,
    items: graph.children,
    active: true,
    review() {
      graph.assertLineage(registry)
      return true
    },
  })
  const control = {
    events: [] as string[],
    observe(world: any, registration: any) {
      const member = f.service.sourceMember(world.scripts.objects[0]),
        graph = member?.graph
      assert.ok(graph, 'actual prepared birth exposes its genuine pending graph')
      const entity = graph.children[0],
        item = entity.item,
        flags = item.flags,
        descriptor = Object.getOwnPropertyDescriptor(item, 'flags')!,
        replacement = new api.Flags(),
        beforeCalls = grid.identificationCalls()
      assert.ok(
        descriptor && Object.hasOwn(descriptor, 'value') && descriptor.configurable,
        'actual copied Item has an own replaceable Flags slot',
      )
      replacement.set([...flags])
      assert.equal(f.manager.entities.has(entity.id), false, 'the actual allocation is still unregistered')
      Object.defineProperty(item, 'flags', { ...descriptor, value: replacement })
      try {
        assert.throws(
          () =>
            f.ownership.prepareGeneratedUniverse(
              [group(graph, registration.entityRegistry)],
              registration.entityRegistry,
            ),
          /Generated item source allocation identity changed/,
        )
        assert.equal(
          grid.identificationCalls(),
          beforeCalls,
          'same-lifetime mismatch refuses before any identification source supplier',
        )
        assert.equal(entity.item.flags === replacement, true, 'refusal performs no repair or metadata reapproval')
        checks++
      } finally {
        Object.defineProperty(item, 'flags', descriptor)
      }
      graph.assertInitial()
      assert.equal(entity.item.flags === flags, true, 'the actual original Flags instance is restored for normal apply')
    },
  }
  f = await fixture(false, control)
  grid = bindPooledBirthGridSources(f)
  try {
    assert.equal(f.service.tick(f.context(250)), true)
    assert.equal(checks, 1)
    assert.deepEqual(control.events, ['prepare', 'preflight', 'apply', 'publish', 'discard'])
    const graph = f.service.sourceMember(f.manager.entities.get(f.service.projection().objects[0].id)).graph,
      entity = graph.children[0],
      item = entity.item,
      descriptor = Object.getOwnPropertyDescriptor(item, 'flags')!,
      replacement = new api.Flags(),
      beforeCalls = grid.identificationCalls()
    replacement.set([...item.flags])
    Object.defineProperty(item, 'flags', { ...descriptor, value: replacement })
    try {
      assert.throws(
        () => f.ownership.itemFlagsForIdentity(entity),
        /Identified item allocation or Flags instance changed/,
      )
      assert.throws(
        () => f.ownership.prepareGeneratedUniverse([group(graph, f.manager.entities)], f.manager.entities),
        /Identified item allocation|Flags instance|identity/,
      )
      assert.equal(grid.identificationCalls(), beforeCalls, 'a retained live record cannot seek new source approval')
    } finally {
      Object.defineProperty(item, 'flags', descriptor)
    }
    f.ownership.validateCurrent()
    assertRetainedOriginalGridStillStrict(f)
  } finally {
    closePooledBirthGridFixture(f)
  }
})

test('failed NPC child grid profiles cannot survive real pool reuse by another source family Gold restore births', async () => {
  const control = { events: [] as string[], fault: true },
    f = await fixture(false, control, false, true),
    grid = bindPooledBirthGridSources(f),
    before = JSON.stringify(f.snapshot()),
    registry = f.manager.entities,
    pools = f.manager.poolStats()
  let gold: any,
    resources: any,
    candidate: any,
    installed = false
  try {
    assert.throws(() => f.service.tick(f.context(250)), /owned final world failure/)
    assert.equal(JSON.stringify(f.snapshot()), before)
    assert.equal(f.manager.entities === registry, true)
    assert.deepEqual(f.manager.poolStats(), pools)
    const failedChildren = grid.observed.slice()
    assert.equal(failedChildren.length, 7)
    // This is the real Gold service/template/restore admission, not a caller
    // shaped ItemRecord or a synthetic private grid/lease permission.
    gold = new api.AuthorityGold({
      ownership: f.ownership,
      factory: f.manager,
      existingIds: [],
      recipientIds: [f.player.sourcePath],
      cacheOwnerIds: [f.player.sourcePath],
      template: { basicPrototypeId: 9056, prototypeId: 9076, raw: f.documents.get('9076') },
      insertionProfile: 'owned-single-cell-v1',
      lifecycle() {
        throw new Error('No native Gold lifecycle operation in staged pool regression')
      },
      invokeHook: () => true,
    })
    const saved = gold.checkpoint(),
      inventory = f.ownership.checkpointStates(),
      owner = inventory.owners.find((row: any) => row.id === f.player.sourcePath)
    assert.ok(owner)
    assert.equal(owner.items.length, 0)
    saved.allocator = 3
    for (const sequence of [1, 2]) {
      const id = 'authority:gold:' + sequence
      saved.births.push({
        id,
        sequence,
        prototypeId: 9076,
        mapId: f.map.id,
        location: [f.player.base.location.x, f.player.base.location.y],
        terrainIdentity: null,
      })
      saved.quantities.push({ id, quantity: sequence === 1 ? 5 : 7 })
      owner.items.push({ id, slot: sequence - 1 })
      inventory.items.push({ id, parent: f.player.sourcePath, groundLocation: null })
    }
    owner.inventoryIndex = 2
    saved.caches.find((row: any) => row.id === f.player.sourcePath).goldId = 'authority:gold:1'
    // The first actual Gold allocation consumes the former NPC pool slot; the
    // second must encounter a genuine failed child and its old metadata.
    resources = gold.stageRestore(saved, inventory)
    assert.equal(resources.allocations.length, 2)
    const reused = resources.allocations
      .map((allocation: any) => allocation.entity)
      .filter((entity: any) => failedChildren.some(row => row.entity === entity))
    assert.ok(reused.length > 0, 'actual Gold allocation reuses a failed NPC child Entity')
    assert.equal(
      reused.every(
        (entity: any) =>
          entity.base.type === 'Gold' && entity.base.prototype === 9076 && f.manager.entities.get(entity.id) !== entity,
      ),
      true,
      'cross-family aliases are genuine unregistered Gold allocations',
    )
    const placements = new api.AuthoritySectorPlacement()
    candidate = resources.prepare(placements)
    const sectors = placements.prepare()
    candidate.registration.preflight()
    candidate.registration.apply()
    candidate.ownership.apply()
    sectors.apply()
    candidate.currency.apply()
    installed = true
    candidate.registration.publish()
    candidate.discard()
    resources = undefined
    for (const id of ['authority:gold:1', 'authority:gold:2']) {
      const entity = f.manager.entities.get(id)
      assert.ok(entity)
      assert.equal(gold.reviewGold(entity), true)
      assert.equal(f.service.sourceMember(entity) === null, true, 'Gold cannot inherit NPC source lineage')
      assert.equal(
        f.ownership.itemInventoryLocationForIdentity(entity),
        entity.item.invLocation,
        'strict grid reader sees no stale non-Gold source approval',
      )
      assert.equal(f.ownership.itemFlagsForIdentity(entity).length, 0)
    }
    assert.equal(gold.amount('authority:gold:1'), 5)
    assert.equal(gold.amount('authority:gold:2'), 7)
    gold.validateCurrent()
    f.ownership.validateCurrent()
    assertRetainedOriginalGridStillStrict(f)
    assert.equal(f.service.snapshot().retained.length, 0)
  } finally {
    if (!installed) candidate?.discard()
    resources?.discard()
    gold?.clear()
    closePooledBirthGridFixture(f)
  }
})

test('real born NPC dialogue targets admit sealed membership and retain genuine phase lineage and undo guards', async t => {
  const f = await serverFixture(t),
    server = await f.create(),
    manager = server.map.entityManager,
    beforeCount = manager.entities.size
  assert.equal(manager.entities instanceof Map, false)
  assert.equal(f.birth(server), true)
  assert.equal(manager.entities.size, beforeCount + 8)
  const id = server.npcBirths.projection().objects[0].id,
    actor = manager.entities.get(id),
    member = server.npcBirths.sourceMember(actor),
    before = manager.entities,
    lease = manager.captureEntityAllocation(actor),
    scriptId = server.scripts.engine.peekBinding(id + '#9').scriptId
  assert.equal(member.role, 'npc')
  assert.equal(member.graph.npc === actor, true)
  assert.equal(member.graph.objects.length, 8)
  assert.equal(lease.isCurrent(), true)
  assert.equal(scriptId, 'arcanum:2816')
  const program = api.dialogueSyntax.compileOriginalDialogue({
      format: 'openarcanum-original-dialogue',
      version: 1,
      id: 2816,
      sourceEntry: 'owned/generated-target-2816.dlg',
      sourceProfile: 'owned-generated-target-regression',
      sha256: 'a'.repeat(64),
      records: [
        {
          kind: 'npc',
          id: 1,
          iq: 0,
          text: 'Owned born greeting',
          femaleText: '',
          speechIdText: '',
          effects: '',
          target: 0,
          source: { offset: 0, line: 1, column: 1 },
        },
        {
          kind: 'pc',
          id: 2,
          iq: 1,
          gender: null,
          text: 'Owned close',
          conditions: '',
          effects: '',
          target: 0,
          source: { offset: 1, line: 2, column: 1 },
        },
      ],
    }),
    conversations = new api.Conversations({
      map: server.map,
      scripts: server.scripts,
      // Target admission invokes no session/social effects in this regression.
      world: {
        leaderId: () => null,
        isJilted: () => false,
        draft() {
          throw Error('target regression does not execute dialogue sessions')
        },
      },
      definitions: [],
      programs: new Map([[scriptId, program]]),
      text: api.dialogueText.createOriginalDialogueTextResolver({
        format: 'openarcanum-original-dialogue-text',
        version: 1,
        sourceProfile: 'owned-generated-target-regression',
        mes: [],
      }),
      mapEpoch: () => server.mapEpoch,
      mutationRevision: () => server.mutationRevision,
    })
  t.after(() => conversations.dispose())
  let lineageCalls = 0
  const prepare = (registry: any) =>
    conversations.prepareGeneratedTargets({
      definitions: [{ id, sourcePath: member.sourceId, scriptId, label: 'Owned born speaker' }],
      entityRegistry: registry,
      binding: (attachment: string) => server.scripts.engine.peekBinding(attachment),
      assertLineage(definition: any, entity: any) {
        assert.equal(definition.sourcePath, member.sourceId)
        assert.equal(entity === actor, true)
        lineageCalls++
        member.graph.assertLineage(registry)
      },
    })
  const registration = manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    early = prepare(registry)
  assert.equal(registry instanceof Map, false)
  assert.equal(registry === before, false)
  assert.throws(() => early.apply(), /uncommitted generated target registry/)
  early.discard()
  assert.equal(conversations.targets.has(id), false)
  const target = prepare(registry)
  registration.preflight()
  registration.apply()
  target.apply()
  assert.equal(manager.entities === registry, true)
  assert.equal(conversations.targets.get(id).entity === actor, true)
  assert.equal(
    conversations.snapshots().some((row: any) => row.id === id),
    true,
  )
  const path = Object.getOwnPropertyDescriptor(actor, 'sourcePath')!
  try {
    Object.defineProperty(actor, 'sourcePath', { ...path, value: 'changed-born-source' })
    assert.throws(() => target.preflightRollback(), /generated target lineage or binding changed/)
  } finally {
    Object.defineProperty(actor, 'sourcePath', path)
  }
  target.preflightRollback()
  target.rollback()
  registration.rollback()
  target.discard()
  assert.equal(manager.entities === before, true)
  assert.equal(conversations.targets.has(id), false)
  assert.equal(lease.isCurrent(), true)
  const published = prepare(manager.entities)
  published.apply()
  published.publish()
  assert.equal(conversations.targets.get(id).entity === actor, true)
  assert.equal(
    conversations.snapshots().some((row: any) => row.id === id),
    true,
  )
  assert.equal(lineageCalls > 0, true)
  assert.throws(() => published.rollback(), /published generated target/)
})

// Real coordinator/currency/native-owner services over the existing authored
// eight-object copy. Grid footprints and absent hooks are owned test policy;
// this is not a retail Merchant or public dialogue/SaveLoad claim.
async function npcGoldRecipientUniverseFixture() {
  const f = await fixture(false, undefined, false, true),
    { originalContainerBirthSourceFixture } =
      require('./fixtures/authority-container-births.cts') as import('./fixtures/authority-container-births.cts').OwnedAuthorityContainerBirthFixtures,
    { originalInventoryRecipesFixture } =
      require('./fixtures/original-inventory-recipes.cts') as import('./fixtures/original-inventory-recipes.cts').OwnedOriginalInventoryRecipesFixtures,
    { originalItemBirthTerrainFixture } =
      require('./fixtures/original-item-birth-terrain.cts') as import('./fixtures/original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures,
    containerSource = originalContainerBirthSourceFixture(api),
    containerCatalog = await containerSource.load(),
    itemSource = originalInventoryRecipesFixture(api),
    itemCatalog = await itemSource.load(),
    transactions = new api.AuthorityItemTransactions(f.ownership, f.manager),
    terrain = originalItemBirthTerrainFixture(api),
    containers = new api.AuthorityContainerBirths({
      ownership: f.ownership,
      factory: f.manager,
      catalog: containerCatalog,
      transactions,
      terrainAt: terrain.terrainAt,
    }),
    items = new api.AuthorityItemBirths({
      ownership: f.ownership,
      factory: f.manager,
      catalog: itemCatalog,
      transactions,
      terrainAt: terrain.terrainAt,
    })
  let gold: any, lifecycle: any
  const location = (record: any, snapshot: any) =>
      record.mutableGold
        ? snapshot.items.find((row: any) => row.id === record.entity.sourcePath).inventoryLocation
        : (record.originalItemGrid ?? record.invLocation),
    originalGrid = {
      insertionHost(itemId: string, ownerId: string, draft: any) {
        const entries = () => f.ownership.ownedEntries(ownerId, draft)
        return {
          itemId,
          itemType: 'Gold',
          holderType: f.ownership.inventoryOwnerRecord(ownerId, draft).entity.base.type,
          keyRingPresent() {
            throw Error('Gold cannot query a key ring')
          },
          readCurrentWeight: () => 0,
          readIncomingWeight: () => 0,
          readCarryCapacity: () => 4000,
          readMagicTechComplexity: () => 0,
          readBackgroundId() {
            throw Error('Gold cannot query a background')
          },
          findMatchingStack: () =>
            entries().find(
              (entry: any) => entry.id !== itemId && f.ownership.itemView(entry.id, draft).entity.base.type === 'Gold',
            )?.id ?? null,
          readEntries: () =>
            entries().map((entry: any) => ({
              id: entry.id,
              inventoryLocation: f.ownership.itemView(entry.id, draft).invLocation,
              footprint: () => ({ columns: 1, rows: 1 }),
            })),
          readIncomingFootprint: () => ({ columns: 1, rows: 1 }),
        }
      },
      validateOwnership(snapshot: any, records: ReadonlyMap<string, any>, owners?: ReadonlyMap<string, any>) {
        for (const owner of snapshot.owners) {
          const actual = (owners ?? f.ownership.owners).get(owner.id)
          assert.ok(actual, 'actual candidate grid owner exists')
          api.buildOriginalInventoryOccupancy(
            actual.entity.base.type,
            owner.items.map((entry: any) => ({
              id: entry.id,
              inventoryLocation: location(records.get(entry.id), snapshot),
              footprint: () => ({ columns: 1, rows: 1 }),
            })),
          )
        }
      },
      stageNpcCheckWield(id: string) {
        assert.equal(
          f.manager.entities.get(id).npc.flags.has('CheckWield'),
          true,
          'this authored birth already has the maintenance bit',
        )
      },
    }
  gold = new api.AuthorityGold({
    ownership: f.ownership,
    factory: f.manager,
    transactions,
    existingIds: [],
    recipientIds: [f.player.sourcePath],
    cacheOwnerIds: [f.player.sourcePath],
    template: { basicPrototypeId: 9056, prototypeId: 9076, raw: f.documents.get('9076') },
    insertionProfile: 'original-grid-v1',
    originalGrid,
    terrainAt: terrain.terrainAt,
    lifecycle: () => lifecycle,
    invokeHook: () => true,
    reviewAdditionalRecipient(entity: any, universe: any) {
      const member = f.service.sourceMember(entity, universe),
        owner = (universe?.owners ?? f.ownership.owners).get(entity.sourcePath)
      assert.equal(
        member?.active === true &&
          member.role === 'npc' &&
          member.graph.npc === entity &&
          member.ownerId === entity.sourcePath,
        true,
        'actual NPC coordinator attests recipient lineage',
      )
      assert.equal(
        owner?.entity === entity && owner.component === entity.critter,
        true,
        'recipient uses its exact candidate OwnerRecord',
      )
    },
  })
  lifecycle = new api.AuthorityItemLifecycle({
    ownership: f.ownership,
    reviewItem: (entity: any) => gold.reviewGold(entity),
    invokeHook: () => true,
    stageNpcCheckWield() {},
  })
  const engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'owned-npc-gold-recipient-universe', resolve: () => undefined },
    host: {
      getObject(id: string, draft: any) {
        const owner = f.ownership.inventoryOwnerRecord(id, draft),
          view = f.ownership.itemView(id, draft),
          entity = owner?.entity ?? view?.entity
        return entity
          ? {
              id: entity.sourcePath,
              type: entity.base.type,
              prototype: entity.base.prototype,
              mapId: entity.map.id,
              location: view?.location ?? [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      isOff: () => false,
      items: lifecycle,
      currency: gold,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: any) {
        transactions.finalizeDraft(draft)
        f.ownership.finalizeDraft(draft)
      },
    },
  })
  const save = () => ({
      ...f.snapshot(),
      containers: containers.checkpoint(),
      items: items.checkpoint(),
      gold: gold.checkpoint(),
    }),
    pools = () =>
      Object.fromEntries(
        Object.entries(f.manager.poolStats()).map(([name, value]: [string, any]) => [name, value.used]),
      ),
    credit = (id: string) => {
      const tx = engine.prepareDraft((draft: any) => {
        gold.stageRecipient(id, draft)
        assert.equal(
          gold.scriptTransfer(null, id, 17, draft, {
            scriptId: 'engine:owned-npc-gold-credit',
            attacheeId: id,
            playerId: '0',
            triggererId: '0',
          }),
          true,
        )
      })
      tx.commit()
      tx.flushEffects()
      assert.equal(tx.publicationErrors.length, 0)
    },
    restore = (saved: any, options: { recipient?: (npc: any) => any; omitRecipient?: boolean } = {}) => {
      const npcResources = f.service.stageRestore(saved.births, 250),
        containerResources = containers.stageRestore(saved.containers, saved.ownership),
        itemResources = items.stageRestore(saved.items, saved.ownership),
        goldResources = gold.stageRestore(saved.gold, saved.ownership),
        sectors = new api.AuthoritySectorPlacement()
      let registration: any,
        npc: any,
        container: any,
        item: any,
        currency: any,
        placement: any,
        scripts: any,
        social: any,
        started = 0,
        published = false,
        closed = false
      const discard = () => {
          if (closed) return
          closed = true
          scripts?.transaction.rollback()
          goldResources.discard()
          itemResources.discard()
          containerResources.discard()
          npcResources.discard()
        },
        rollback = () => {
          if (published) throw Error('owned published recipient restore cannot rewind')
          while (started) steps[--started].rollback()
          discard()
        },
        steps: any[] = []
      try {
        registration = f.manager.prepareStagedEntities([
          ...npcResources.allocations,
          ...containerResources.allocations,
          ...itemResources.allocations,
          ...goldResources.allocations,
        ])
        npc = npcResources.prepare(registration, sectors)
        container = containerResources.prepare(registration, sectors, npc.universe)
        item = itemResources.prepare(registration, sectors, container.universe)
        assert.equal(container.universe.generated === npc.universe.generated, true)
        assert.equal(
          container.universe.owners === npc.universe.owners,
          false,
          'actual empty Container wrapper clones its owner map',
        )
        assert.equal(item.universe.owners === container.universe.owners, true)
        assert.equal(saved.containers.births.length, 0)
        assert.equal(saved.items.births.length, 0)
        const recipient = options.omitRecipient
          ? undefined
          : options.recipient
            ? options.recipient(npc.universe)
            : npc.universe
        currency = goldResources.prepare(sectors, item.universe, registration, undefined, recipient)
        scripts = f.scripts.prepareRestore(
          saved.scripts,
          (id: string) => currency.getObject(id) ?? f.scripts.engine.host.getObject(id),
          npc.scripts,
        )
        social = f.social.prepareRestore(saved.social, npc.socialUniverse)
        placement = sectors.prepare()
        steps.push(
          registration,
          currency.ownership,
          placement,
          npc,
          container.metadata,
          item.metadata,
          currency.currency,
          { apply: () => f.scripts.restore(scripts), rollback: () => f.scripts.rollbackRestore(scripts) },
          social,
        )
        return {
          npc,
          currency,
          registration,
          composite: item.universe,
          apply(fault?: unknown) {
            try {
              while (started < steps.length) {
                const index = started++
                steps[index].apply()
              }
              gold.validateCurrent()
              f.ownership.validateCurrent()
              if (fault !== undefined) throw fault
            } catch (error) {
              rollback()
              throw error
            }
          },
          rollback,
          discard,
          publish() {
            assert.equal(started, steps.length)
            social.publish()
            npc.publish()
            scripts.transaction.flushEffects()
            registration.publish()
            published = true
            goldResources.discard()
            closed = true
          },
        }
      } catch (error) {
        if (started) rollback()
        else discard()
        throw error
      }
    },
    close = () => {
      engine.dispose()
      gold.clear()
      items.clear()
      containers.clear()
      f.scripts.dispose()
      f.service.dispose()
    }
  return { ...f, gold, containers, items, engine, credit, save, pools, restore, close }
}

test('generated NPC Gold restore retains its genuine recipient universe across empty Container and Item wrappers, late undo and fresh restore', async t => {
  const f = await npcGoldRecipientUniverseFixture()
  t.after(() => f.close())
  assert.equal(f.service.tick(f.context()), true)
  const id = f.service.projection().objects[0].id,
    npc = f.manager.entities.get(id)
  f.credit(id)
  const saved = f.save(),
    pile = f.gold.recipientPile(id),
    pileEntity = f.manager.entities.get(pile.id),
    registry = f.manager.entities,
    pools = f.pools()
  assert.ok(pile)
  assert.equal(pile.quantity, 17)
  assert.equal(npc.critter.goldId, pile.id)
  assert.equal(f.ownership.ownedEntries(id).length, 8)
  assert.equal(f.service.sourceMember(npc).graph.children.length, 7)
  const fault = Error('owned late composed NPC recipient restore fault'),
    failed = f.restore(saved)
  assert.equal(failed.npc.universe.generated === failed.composite.generated, true)
  assert.equal(failed.npc.universe.owners.get(id) === failed.composite.owners.get(id), true)
  assert.throws(
    () => failed.apply(fault),
    (error: unknown) => error === fault,
  )
  assert.equal(f.manager.entities === registry, true)
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.pools(), pools)
  const retry = f.restore(saved)
  retry.apply()
  retry.publish()
  assert.deepEqual(f.save(), saved)
  assert.equal(f.manager.entities.get(pile.id) === pileEntity, true)
  assert.equal(f.gold.recipientPile(id).id, pile.id)
  const fresh = await npcGoldRecipientUniverseFixture()
  t.after(() => fresh.close())
  assert.equal(fresh.service.snapshot().retained.length, 0)
  const restored = fresh.restore(saved)
  restored.apply()
  restored.publish()
  assert.deepEqual(fresh.save(), saved)
  const actual = fresh.manager.entities.get(id),
    gold = fresh.gold.recipientPile(id),
    member = fresh.service.sourceMember(actual)
  assert.equal(member.active, true)
  assert.equal(member.role, 'npc')
  assert.equal(member.graph.npc === actual, true)
  assert.equal(member.graph.children.length, 7)
  assert.equal(gold.id, pile.id)
  assert.equal(gold.quantity, 17)
  assert.equal(actual.critter.goldId, gold.id)
  assert.equal(fresh.ownership.ownedEntries(id).length, 8)
  assert.equal(fresh.scripts.engine.peekBinding(id + '#9').scriptId, 'arcanum:2816')
  assert.equal(fresh.containers.checkpoint().births.length, 0)
  assert.equal(fresh.items.checkpoint().births.length, 0)
})

test('generated NPC Gold recipient restore refuses copied, foreign and revoked universes and preserves a genuine retry', async t => {
  const f = await npcGoldRecipientUniverseFixture()
  t.after(() => f.close())
  assert.equal(f.service.tick(f.context()), true)
  const id = f.service.projection().objects[0].id,
    npc = f.manager.entities.get(id)
  f.credit(id)
  const saved = f.save(),
    before = f.manager.entities,
    pools = f.pools()
  assert.throws(() => f.restore(saved, { omitRecipient: true }), /unreviewed or expired source member universe/)
  assert.throws(
    () => f.restore(saved, { recipient: universe => ({ ...universe, owners: new Map(universe.owners) }) }),
    /unreviewed or expired source member universe/,
  )
  assert.throws(
    () =>
      f.restore(saved, {
        recipient: universe => ({
          ...universe,
          owners: new Map(universe.owners).set(id, { ...universe.owners.get(id) }),
        }),
      }),
    /Source universe differs/,
  )
  assert.equal(f.manager.entities === before, true)
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.pools(), pools)
  const foreign = await npcGoldRecipientUniverseFixture()
  t.after(() => foreign.close())
  const foreignPrepared = foreign.restore(saved),
    foreignUniverse = foreignPrepared.npc.universe
  assert.throws(() => f.restore(saved, { recipient: () => foreignUniverse }), /Source universe differs/)
  foreignPrepared.discard()
  const prepared = f.restore(saved),
    revoked = prepared.npc.universe
  assert.equal(f.service.sourceMember(npc, revoked).active, true)
  prepared.discard()
  assert.throws(() => f.service.sourceMember(npc, revoked), /unreviewed or expired source member universe/)
  assert.throws(
    () => f.service.sourceMember(npc, revoked, (body: () => unknown) => body()),
    /unreviewed or expired source member universe/,
  )
  assert.equal(f.manager.entities === before, true)
  assert.deepEqual(f.save(), saved)
  assert.deepEqual(f.pools(), pools)
  const retry = f.restore(saved)
  retry.apply()
  retry.publish()
  assert.deepEqual(f.save(), saved)
  assert.equal(f.gold.recipientPile(id).quantity, 17)
})

test('generated Ammo placement handoff refuses immutable copy roles and forged records while ordinary birth registration stays strict', async () => {
  const control = {
      events: [] as string[],
      observe: undefined as undefined | ((world: any, registration: any) => void),
    },
    f = await fixture(false, control)
  let observed: any,
    record: any,
    reads = 0
  control.observe = (world, registration) => {
    observed = world.universe
    record = [...observed.records.values()].find((row: any) => row.generatedOwner && row.type === 'Ammo')
    assert.ok(record)
    assert.equal(registration.entityRegistry.get(record.entity.id) === record.entity, true)
    assert.equal(
      api.readInventoryGeneratedAmmoPlacement(f.ownership, observed, record.entity),
      false,
      'immutable copied Ammo is not a managed physical role',
    )
    reads++
    const forged = { ...record, mutableAmmo: true, ammoComponent: record.entity.ammo },
      records = new Map(observed.records)
    records.set(record.entity.sourcePath, forged)
    assert.throws(
      () => api.readInventoryGeneratedAmmoPlacement(f.ownership, { ...observed, records }, record.entity),
      /Unreviewed generated Ammo placement universe/,
    )
    assert.throws(
      () => api.readInventoryGeneratedAmmoPlacement({}, observed, record.entity),
      /Genuine Inventory ownership required/,
    )
  }
  try {
    assert.equal(f.service.tick(f.context()), true)
    assert.equal(reads, 1)
    assert.equal(f.manager.entities.size, 17)
    assert.equal(f.notifications.length, 8)
    const entity = record.entity,
      tile = f.map.getTile(entity.base.location.x, entity.base.location.y),
      bucket = tile.Ammo,
      entry = Object.getOwnPropertyDescriptor(bucket, entity.id)
    assert.ok(entry)
    assert.equal(entry.value === entity, true)
    try {
      delete bucket[entity.id]
      assert.throws(
        () =>
          f.ownership.preparePlacements(
            [
              [
                { ...record, mutableAmmo: true, ammoComponent: entity.ammo },
                [entity.base.location.x, entity.base.location.y],
                false,
                entity.map,
              ],
            ],
            [],
          ),
        /Item source tile registration changed/,
      )
    } finally {
      Object.defineProperty(bucket, entity.id, entry)
    }
    assert.equal(tile.Ammo[entity.id] === entity, true)
    f.ownership.validateCurrent()
  } finally {
    closePooledBirthGridFixture(f)
  }
})
