// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityEntity, ItemEntity } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as InventoryOwnership, validateOwnership} from './server/authority/InventoryOwnership';export {default as Location} from './shared/Location';export {default as Flags} from './shared/Flags';export {copyOwnedRegistryGeneration} from './shared/entity/OwnedRegistryGeneration';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-generated-ownership.ts',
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const types = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo'],
  prototypes = [8159, 6117, 10079, 10079, 11079, 11106, 7058]
const nativeLocations = [1006, 1004, 0, 1, 2, 4, 6]
function flags(values: string[] = []) {
  const value = new api.Flags()
  value.add(values)
  return value
}
function fixture() {
  const manager = { entities: new Map<string, AuthorityEntity>() },
    tiles = new Map<string, any>()
  const map: any = {
    id: 'Owned birth',
    width: 2,
    height: 2,
    entityManager: manager,
    isTileBlocked: () => false,
    getTile(x: number, y: number) {
      if (x < 0 || y < 0 || x >= 128 || y >= 128) return undefined
      const key = `${x},${y}`
      if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
      return tiles.get(key)
    },
  }
  const actor: any = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 16086, flags: flags(), location: new api.Location(3, 4), offset: { x: 0, y: 0 } },
    critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
  }
  manager.entities.set(actor.id, actor)
  const ownership = new api.InventoryOwnership(map, actor)
  const group = (id = 'authority:generator:owned:1') => {
    let reviewed = true
    const owner: any = {
      id,
      sourcePath: id,
      map,
      base: {
        type: 'Npc',
        prototype: 17139,
        flags: flags(['Dynamic']),
        location: new api.Location(11, 7),
        offset: { x: 0, y: 0 },
      },
      critter: { inventory: [], inventoryIndex: 7, inventorySource: 0, goldId: null },
      npc: { flags: flags(['Generated', 'CheckWield']) },
    }
    const items: ItemEntity[] = types.map((type, slot) => ({
      id: `${id}#child:${slot}`,
      sourcePath: `${id}#child:${slot}`,
      map,
      base: {
        type,
        prototype: prototypes[slot]!,
        flags: flags(['Dynamic', 'Inventory', 'NoBlock']),
        location: new api.Location(12 + slot, 8 + slot),
        offset: { x: -slot * 2, y: slot * 3 },
      },
      item: { parent: id, invLocation: nativeLocations[slot]!, flags: flags(), weight: slot + 1 },
      ...(type === 'Ammo' ? { ammo: { quantity: 20 } } : {}),
    }))
    owner.critter.inventory = items.map((item, slot) => ({ id: item.sourcePath, slot }))
    const input = { owner, items, active: true, review: () => reviewed }
    return {
      input,
      owner,
      items,
      setReview(value: boolean) {
        reviewed = value
      },
    }
  }
  const registry = (...groups: ReturnType<typeof group>[]) =>
    groups.every(group => [group.owner, ...group.items].every(entity => manager.entities.get(entity.id) === entity))
      ? manager.entities
      : new Map([
          ...manager.entities,
          ...groups.flatMap(group =>
            [group.owner, ...group.items].map(entity => [entity.id, entity] as [string, AuthorityEntity]),
          ),
        ])
  const prepare = (...groups: ReturnType<typeof group>[]) => {
    const next = registry(...groups),
      universe = ownership.prepareGeneratedUniverse(
        groups.map(group => group.input),
        next,
      )
    return { next, universe, tx: ownership.validateCheckpoint(universe.initialSnapshot, undefined, universe) }
  }
  const admit = (g: ReturnType<typeof group>) => {
    const p = prepare(g)
    manager.entities = p.next
    p.tx.apply()
    return p
  }
  return { manager, map, actor, ownership, group, registry, prepare, admit }
}

test('a generated candidate stages the exact owner and seven items, then restores original ledger and descriptors on rollback', () => {
  const f = fixture(),
    g = f.group(),
    registry = f.manager.entities,
    owners = f.ownership.owners,
    items = f.ownership.items
  const inventory = g.owner.critter.inventory,
    parents = g.items.map(item => Object.getOwnPropertyDescriptor(item.item, 'parent'))
  const p = f.prepare(g)
  assert.equal(f.manager.entities, registry)
  assert.equal(f.ownership.owners, owners)
  assert.equal(f.ownership.items, items)
  assert.equal(p.universe.owners.size, 2)
  assert.equal(p.universe.records.size, 7)
  assert.throws(() => p.tx.apply(), /registry is not installed/)
  f.manager.entities = p.next
  p.tx.apply()
  f.ownership.validateCurrent()
  assert.deepEqual(
    f.ownership.ownedEntries(g.owner.id),
    g.items.map((item, slot) => ({ id: item.sourcePath, slot })),
  )
  assert.deepEqual(
    g.items.map(item => item.item.invLocation),
    nativeLocations,
  )
  assert.deepEqual(
    g.items.map(item => [item.base.offset!.x, item.base.offset!.y]),
    g.items.map((_, slot) => [-slot * 2, slot * 3]),
  )
  p.tx.preflight(true)
  p.tx.rollback()
  assert.equal(f.ownership.owners, owners)
  assert.equal(f.ownership.items, items)
  assert.equal(g.owner.critter.inventory, inventory)
  g.items.forEach((item, index) =>
    assert.deepEqual(Object.getOwnPropertyDescriptor(item.item, 'parent'), parents[index]),
  )
  f.manager.entities = registry
  f.ownership.validateCurrent()
})
test('registration grants neither item transfers/equipment nor destruction or Gold insertion capability', () => {
  const f = fixture(),
    g = f.group()
  f.ownership.bindDestructionProfile(() => true)
  f.admit(g)
  for (const item of g.items) {
    assert.equal(f.ownership.items.get(item.sourcePath).movable, false)
    assert.equal(f.ownership.canDestroy(item.sourcePath), false)
    assert.equal(f.ownership.canDrop(item.sourcePath), false)
  }
  const changed = f.ownership.checkpointStates(),
    from = changed.owners.find((row: any) => row.id === g.owner.id),
    pc = changed.owners.find((row: any) => row.id === f.actor.sourcePath),
    child = g.items[0]!
  from.items.shift()
  from.inventoryIndex--
  pc.items.push({ id: child.sourcePath, slot: 0 })
  pc.inventoryIndex++
  changed.items.find((row: any) => row.id === child.sourcePath).parent = f.actor.sourcePath
  assert.throws(() => f.ownership.validateCheckpoint(changed), /Immovable item changed/)
  const forged = { ...f.ownership.items.get(child.sourcePath), dynamicGold: true, mutableGold: true }
  assert.throws(() => f.ownership.stageGoldBirth(forged, { enlist() {} }), /unreviewed Gold birth/)
})
test('rewind excludes retained groups from active ownership without deleting objects, and reactivation reuses the exact source records', () => {
  const f = fixture(),
    g = f.group()
  f.admit(g)
  const itemRecords = g.items.map(item => f.ownership.items.get(item.id)),
    originalOwner = f.ownership.owners.get(g.owner.id),
    registry = f.manager.entities
  g.input.active = false
  const inactive = f.prepare(g)
  inactive.tx.apply()
  f.ownership.validateCurrent()
  assert.equal(f.manager.entities.size, 9)
  assert.equal(f.manager.entities, registry)
  assert.equal(f.ownership.owners.has(g.owner.id), false)
  assert.equal(f.ownership.items.size, 0)
  assert.deepEqual(
    f.ownership.checkpointStates().owners.map((row: any) => row.id),
    ['16086.json'],
  )
  assert.throws(() => f.ownership.prepareGeneratedUniverse([], registry), /omitted/)
  g.input.active = true
  const revived = f.prepare(g)
  revived.tx.apply()
  f.ownership.validateCurrent()
  assert.equal(f.ownership.owners.get(g.owner.id), originalOwner)
  g.items.forEach((item, index) => assert.equal(f.ownership.items.get(item.id), itemRecords[index]))
  revived.tx.rollback()
  assert.equal(f.ownership.items.size, 0)
})
test('a fresh host restores a complete candidate using stable IDs and independent retained ECS instances', () => {
  const first = fixture(),
    a = first.group()
  first.admit(a)
  const saved = first.ownership.checkpointStates()
  const fresh = fixture(),
    b = fresh.group(),
    registry = fresh.registry(b),
    universe = fresh.ownership.prepareGeneratedUniverse([b.input], registry)
  const tx = fresh.ownership.validateCheckpoint(saved, undefined, universe)
  assert.equal(fresh.ownership.items.size, 0)
  fresh.manager.entities = registry
  tx.apply()
  assert.deepEqual(fresh.ownership.checkpointStates(), saved)
  assert.notEqual(b.owner, a.owner)
  assert.equal(fresh.ownership.items.get(b.items[6]!.id).entity, b.items[6])
})
test('malformed saved generated lists, slots, parents, omissions and tombstones reject before any live mutation', () => {
  for (const mode of ['order', 'slot', 'parent', 'item-omitted', 'owner-omitted', 'destroyed']) {
    const f = fixture(),
      g = f.group(),
      p = f.prepare(g),
      saved = structuredClone(p.universe.initialSnapshot)
    const owner = saved.owners.find((row: any) => row.id === g.owner.id),
      item = saved.items.find((row: any) => row.id === g.items[0]!.id)
    if (mode === 'order') owner.items.reverse()
    if (mode === 'slot') owner.items[0].slot = 1006
    if (mode === 'parent') item.parent = f.actor.sourcePath
    if (mode === 'item-omitted') saved.items.pop()
    if (mode === 'owner-omitted') saved.owners = saved.owners.filter((row: any) => row.id !== g.owner.id)
    if (mode === 'destroyed') saved.destroyed.push({ id: item.id, location: [12, 8] })
    const owners = f.ownership.owners,
      records = f.ownership.items
    assert.throws(
      () => f.ownership.validateCheckpoint(saved, undefined, p.universe),
      /inventory|ownership|Immovable|parent|destroyed/,
    )
    assert.equal(f.ownership.owners, owners)
    assert.equal(f.ownership.items, records)
    assert.equal(f.manager.entities.size, 1)
  }
})
test('source review and candidate registry/component/metadata staleness fail before admission', () => {
  for (const mode of ['review', 'registry', 'component', 'grid', 'location', 'prototype']) {
    const f = fixture(),
      g = f.group(),
      p = f.prepare(g),
      owners = f.ownership.owners,
      records = f.ownership.items
    f.manager.entities = p.next
    if (mode === 'review') g.setReview(false)
    if (mode === 'registry') p.next.set('unexpected', f.actor)
    if (mode === 'component') g.items[0]!.item = { ...g.items[0]!.item }
    if (mode === 'grid') g.items[0]!.item.invLocation = 0
    if (mode === 'location') g.items[0]!.base.location.x++
    if (mode === 'prototype') g.owner.base.prototype++
    assert.throws(() => p.tx.apply(), /review|superseded|identity changed/)
    assert.equal(f.ownership.owners, owners)
    assert.equal(f.ownership.items, records)
  }
})
test('retained baselines cannot be recaptured from mutated native positions but tolerate NPC AI state changes', () => {
  const f = fixture(),
    g = f.group()
  f.admit(g)
  g.owner.npc.flags.remove('CheckWield')
  g.owner.scriptOff = true
  g.owner.base.location.x++
  f.ownership.validateCurrent()
  const again = f.ownership.prepareGeneratedUniverse([g.input], f.manager.entities)
  assert.equal(again.records.get(g.items[0]!.id), f.ownership.items.get(g.items[0]!.id))
  g.items[0]!.item.invLocation = 0
  assert.throws(() => f.ownership.prepareGeneratedUniverse([g.input], f.manager.entities), /identity changed/)
})
test('superseded rollback rejects before restoring the owner/item ledgers or any earlier descriptor', () => {
  const f = fixture(),
    g = f.group(),
    p = f.admit(g),
    owners = f.ownership.owners,
    records = f.ownership.items,
    inventory = g.owner.critter.inventory
  g.owner.critter.inventory[0].slot = 88
  assert.throws(() => p.tx.preflight(true), /Ownership|identity|content/)
  assert.throws(() => p.tx.rollback(), /Ownership|identity|content/)
  assert.equal(f.ownership.owners, owners)
  assert.equal(f.ownership.items, records)
  assert.equal(g.owner.critter.inventory, inventory)
})
test('two complete groups compose in one universe; a bad last group cannot register or mutate the first', () => {
  const f = fixture(),
    a = f.group(),
    b = f.group('authority:generator:owned:2'),
    baseline = f.ownership.checkpointStates()
  b.items[6]!.item.parent = a.owner.id
  assert.throws(() => f.prepare(a, b), /Invalid generated source child/)
  assert.deepEqual(f.ownership.checkpointStates(), baseline)
  assert.equal(f.manager.entities.size, 1)
  b.items[6]!.item.parent = b.owner.id
  const p = f.prepare(a, b)
  f.manager.entities = p.next
  p.tx.apply()
  f.ownership.validateCurrent()
  assert.equal(f.ownership.items.size, 14)
  assert.equal(f.ownership.owners.size, 3)
})
test('a forged generated token, replaced record, duplicate group or unsupported Gold child cannot widen the universe', () => {
  const f = fixture(),
    g = f.group(),
    p = f.prepare(g)
  assert.throws(
    () => f.ownership.validateCheckpoint(p.universe.initialSnapshot, undefined, { ...p.universe, generated: {} }),
    /Unreviewed generated/,
  )
  const records = new Map<string, any>(p.universe.records)
  records.set(g.items[0]!.id, { ...records.get(g.items[0]!.id) })
  assert.throws(
    () => f.ownership.validateCheckpoint(p.universe.initialSnapshot, undefined, { ...p.universe, records }),
    /omitted or replaced/,
  )
  assert.throws(() => f.ownership.prepareGeneratedUniverse([g.input, g.input], p.next), /collision/)
  g.items[6]!.base.type = 'Gold'
  g.items[6]!.gold = { quantity: 10 }
  assert.throws(() => f.prepare(g), /Invalid generated source child/)
})

test('caller catalogue mutation cannot change captured activation or the initial source list', () => {
  const f = fixture(),
    g = f.group(),
    rows = [g.input],
    registry = f.registry(g),
    universe = f.ownership.prepareGeneratedUniverse(rows, registry)
  rows.pop()
  g.input.active = false
  g.input.items = [...g.items].reverse()
  const tx = f.ownership.validateCheckpoint(universe.initialSnapshot, undefined, universe)
  f.manager.entities = registry
  tx.apply()
  f.ownership.validateCurrent()
  assert.equal(f.ownership.items.size, 7)
  assert.deepEqual(
    f.ownership.ownedEntries(g.owner.id).map((row: any) => row.id),
    g.items.map(item => item.id),
  )
  assert.equal(Reflect.set(universe.records.get(g.items[0]!.id), 'movable', true), false)
})
test('a final nonwritable child parent rejects preparation before changing an earlier owner or ledger', () => {
  const f = fixture(),
    g = f.group(),
    registry = f.registry(g),
    universe = f.ownership.prepareGeneratedUniverse([g.input], registry)
  const owners = f.ownership.owners,
    items = f.ownership.items,
    inventory = g.owner.critter.inventory
  Object.defineProperty(g.items[6]!.item, 'parent', {
    value: g.owner.id,
    writable: false,
    configurable: true,
    enumerable: true,
  })
  assert.throws(() => f.ownership.validateCheckpoint(universe.initialSnapshot, undefined, universe), /not writable/)
  assert.equal(f.ownership.owners, owners)
  assert.equal(f.ownership.items, items)
  assert.equal(g.owner.critter.inventory, inventory)
})
test('combined currency candidates preserve generated metadata and canonical entities; worlds cannot borrow tokens', () => {
  const f = fixture(),
    g = f.group(),
    registry = f.registry(g)
  const unrelatedGold: any = {
    id: 'authority:gold:pending',
    sourcePath: 'authority:gold:pending',
    map: f.map,
    base: { type: 'Gold' },
    item: { parent: null },
  }
  registry.set(unrelatedGold.id, unrelatedGold)
  const universe = f.ownership.prepareGeneratedUniverse([g.input], registry),
    merged = { ...universe, records: new Map(universe.records), retained: new Map(universe.retained) }
  const tx = f.ownership.validateCheckpoint(universe.initialSnapshot, undefined, merged)
  f.manager.entities = registry
  tx.apply()
  f.ownership.validateCurrent()
  const other = fixture()
  assert.throws(
    () => other.ownership.validateCheckpoint(universe.initialSnapshot, undefined, universe),
    /Unreviewed generated/,
  )
  const invalid = new Map(registry)
  invalid.delete(f.actor.id)
  assert.throws(() => f.ownership.prepareGeneratedUniverse([g.input], invalid), /canonical entity/)
})

test('a newer inactive retained inventory edit blocks rewind rollback before reactivating stale ownership', () => {
  const f = fixture(),
    g = f.group()
  f.admit(g)
  g.input.active = false
  const p = f.prepare(g)
  p.tx.apply()
  const owners = f.ownership.owners,
    items = f.ownership.items
  g.owner.critter.inventory = [...g.owner.critter.inventory]
  assert.throws(() => p.tx.preflight(true), /Inactive generated ownership contents changed/)
  assert.throws(() => p.tx.rollback(), /Inactive generated ownership contents changed/)
  assert.equal(f.ownership.owners, owners)
  assert.equal(f.ownership.items, items)
  assert.equal(f.ownership.owners.has(g.owner.id), false)
})

function quarantineFixture() {
  const f = fixture(),
    g = f.group('owned-source-seed')
  f.manager.entities = f.registry(g)
  const orphan: any = {
    id: 'owned-unlisted-weapon',
    sourcePath: 'owned-unlisted-weapon',
    map: f.map,
    base: {
      type: 'Weapon',
      prototype: 6049,
      nameIndex: 9007,
      descIndex: 31210,
      flags: flags(['Flat', 'SeeThrough', 'ShootThrough', 'NoBlock', 'Inventory']),
      location: new api.Location(11, 7),
      offset: { x: -2, y: -3 },
    },
    item: { parent: g.owner.sourcePath, invLocation: 1004, flags: flags(['NoDrop']), weight: 20 },
    weapon: { magic: { criticalHitChance: 10 }, bonusToHit: 20 },
  }
  f.manager.entities.set(orphan.id, orphan)
  f.map.getTile(11, 7).Weapon = { [orphan.id]: orphan }
  let reviewed = true
  const profile = { entity: orphan, owner: g.owner, review: () => reviewed }
  const ownership = new api.InventoryOwnership(f.map, f.actor, { reviewedUnlistedItems: [profile] })
  return {
    ...f,
    ownership,
    g,
    orphan,
    profile,
    setReview(value: boolean) {
      reviewed = value
    },
  }
}
test('reviewed source quarantine preserves its exact raw state outside owned inventory and mutable checkpoints', () => {
  const f = quarantineFixture(),
    state = JSON.stringify({
      location: [f.orphan.base.location.x, f.orphan.base.location.y],
      offset: f.orphan.base.offset,
      flags: [...f.orphan.base.flags],
      parent: f.orphan.item.parent,
      inventoryLocation: f.orphan.item.invLocation,
    })
  assert.equal(api.validateOwnership(f.map, f.g.owner).code, 'UNSUPPORTED_CONTAINER')
  assert.equal(api.validateOwnership(f.map, f.g.owner, 'UNSUPPORTED_CONTAINER', 0, [f.profile]).items.length, 7)
  f.ownership.validateCurrent()
  f.ownership.bindDestructionProfile(() => true)
  assert.equal(f.ownership.items.has(f.orphan.sourcePath), false)
  assert.equal(f.ownership.canDestroy(f.orphan.sourcePath), false)
  assert.equal(f.ownership.canDrop(f.orphan.sourcePath), false)
  assert.equal(f.ownership.itemView(f.orphan.sourcePath), null)
  const saved = f.ownership.checkpointStates()
  assert.equal(
    saved.items.some((row: any) => row.id === f.orphan.id),
    false,
  )
  assert.equal(
    saved.owners.some((row: any) => row.items.some((item: any) => item.id === f.orphan.id)),
    false,
  )
  const tx = f.ownership.validateCheckpoint(saved)
  tx.apply()
  tx.rollback()
  assert.equal(
    JSON.stringify({
      location: [f.orphan.base.location.x, f.orphan.base.location.y],
      offset: f.orphan.base.offset,
      flags: [...f.orphan.base.flags],
      parent: f.orphan.item.parent,
      inventoryLocation: f.orphan.item.invLocation,
    }),
    state,
  )
})
test('quarantine pins source fields, exact instances, parent, Inventory and membership without repairing later corruption', () => {
  for (const mode of [
    'parent',
    'flags',
    'position',
    'offset',
    'description',
    'weapon',
    'component',
    'registry',
    'list',
    'tile',
    'review',
  ]) {
    const f = quarantineFixture(),
      owners = f.ownership.owners,
      records = f.ownership.items
    if (mode === 'parent') f.orphan.item.parent = f.actor.sourcePath
    if (mode === 'flags') f.orphan.base.flags.remove('Inventory')
    if (mode === 'position') f.orphan.base.location.x++
    if (mode === 'offset') f.orphan.base.offset.x++
    if (mode === 'description') f.orphan.base.descIndex++
    if (mode === 'weapon') f.orphan.weapon.magic.criticalHitChance++
    if (mode === 'component') f.orphan.item = { ...f.orphan.item }
    if (mode === 'registry') f.manager.entities.set(f.orphan.id, { ...f.orphan })
    if (mode === 'list') {
      f.g.owner.critter.inventory.push({ id: f.orphan.id, slot: 7 })
      f.g.owner.critter.inventoryIndex++
    }
    if (mode === 'tile') delete f.map.getTile(11, 7).Weapon[f.orphan.id]
    if (mode === 'review') f.setReview(false)
    assert.throws(() => f.ownership.checkpointStates(), /Quarantined/)
    assert.equal(f.ownership.owners, owners)
    assert.equal(f.ownership.items, records)
  }
})
test('a warmed carrying roster detects a raw quarantine claim installed during Source review', () => {
  const f = quarantineFixture(),
    registry = api.copyOwnedRegistryGeneration(f.manager.entities)
  f.manager.entities = registry
  const valid = f.ownership.actorInventory()
  assert.equal(valid.code, undefined)
  assert.deepEqual(f.ownership.actorInventory(), valid)

  const competitor = {
    ...f.g.owner,
    id: 'late-claim',
    sourcePath: 'late-claim',
    critter: { inventory: [{ id: f.orphan.id, slot: 0 }], inventoryIndex: 1, inventorySource: 0 },
  }
  const changed = api.copyOwnedRegistryGeneration(registry, [competitor.id, competitor])
  const weapon = f.orphan.weapon,
    bonus = Object.getOwnPropertyDescriptor(weapon, 'bonusToHit')!
  Object.defineProperty(weapon, 'bonusToHit', {
    configurable: true,
    enumerable: true,
    get() {
      f.manager.entities = changed
      return bonus.value
    },
  })
  try {
    assert.equal(f.ownership.actorInventory().code, 'INVENTORY_UNAVAILABLE')
    assert.equal(f.manager.entities === changed, true)
  } finally {
    Object.defineProperty(weapon, 'bonusToHit', bonus)
    f.manager.entities = registry
  }
  assert.deepEqual(f.ownership.actorInventory(), valid)
})
test('a quarantine source change after preparation prevents apply and superseded rollback before ledger writes', () => {
  for (const after of [false, true]) {
    const f = quarantineFixture(),
      saved = f.ownership.checkpointStates(),
      tx = f.ownership.validateCheckpoint(saved)
    if (after) tx.apply()
    const owners = f.ownership.owners,
      items = f.ownership.items,
      inventory = f.g.owner.critter.inventory
    f.orphan.weapon.bonusToHit++
    assert.throws(() => (after ? tx.rollback() : tx.apply()), /Quarantined/)
    assert.equal(f.ownership.owners, owners)
    assert.equal(f.ownership.items, items)
    assert.equal(f.g.owner.critter.inventory, inventory)
  }
})
test('unlisted profiles cannot exempt a listed item, changed owner, duplicate profile or an unreviewed second orphan', () => {
  const f = quarantineFixture()
  assert.throws(
    () =>
      new api.InventoryOwnership(f.map, f.actor, { reviewedUnlistedItems: [{ ...f.profile, entity: f.g.items[0] }] }),
    /source review failed/,
  )
  assert.throws(
    () => new api.InventoryOwnership(f.map, f.actor, { reviewedUnlistedItems: [{ ...f.profile, owner: f.actor }] }),
    /source review failed/,
  )
  assert.throws(
    () => new api.InventoryOwnership(f.map, f.actor, { reviewedUnlistedItems: [f.profile, f.profile] }),
    /source review failed/,
  )
  const other = { ...f.orphan, id: 'second-orphan', sourcePath: 'second-orphan', item: { ...f.orphan.item } }
  f.manager.entities.set(other.id, other)
  assert.equal(
    api.validateOwnership(f.map, f.g.owner, 'UNSUPPORTED_CONTAINER', 0, [f.profile]).code,
    'UNSUPPORTED_CONTAINER',
  )
  assert.throws(
    () => new api.InventoryOwnership(f.map, f.actor, { reviewedUnlistedItems: [f.profile] }),
    /source review failed/,
  )
})
