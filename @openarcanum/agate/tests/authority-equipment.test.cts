const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export { default as AuthorityEquipment } from './server/authority/AuthorityEquipment';
    export { default as InventoryOwnership } from './server/authority/InventoryOwnership';
    export { default as CharacterProgression } from './server/authority/CharacterProgression';
    export * from './shared/equipment/Equipment';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'equipment-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const weapon = (subtype = 'Sword', extra = {}) => ({
  subtype,
  minStrength: 8,
  twoHanded: false,
  fixedHandedness: true,
  damage: [2, 6],
  fatigue: [1, 2],
  speedFactor: 5,
  ...extra,
})
function rules() {
  return {
    format: 'openarcanum-equipment',
    version: 1,
    actorId: '16086.json',
    baseArmorClass: 0,
    items: [
      { id: 'owned/sword.json', slots: ['weapon'], weapon: weapon() },
      { id: 'owned/axe.json', slots: ['weapon'], weapon: weapon('Axe', { minStrength: 12, twoHanded: true }) },
      {
        id: 'owned/flex-two.json',
        slots: ['weapon'],
        weapon: weapon('Longsword', { minStrength: 12, twoHanded: true, fixedHandedness: false }),
      },
      { id: 'owned/flex-one.json', slots: ['weapon'], weapon: weapon('Sword', { fixedHandedness: false }) },
      {
        id: 'owned/torso.json',
        slots: ['torso'],
        armorClassAdjustment: 5,
        appearance: { armor: 'Leather', variant: 2 },
      },
      { id: 'owned/shield.json', slots: ['shield'], armorClassAdjustment: 3 },
      { id: 'owned/ring.json', slots: ['ring1', 'ring2'], armorClassAdjustment: 1 },
      { id: 'owned/helmet.json', slots: ['helmet'], armorClassAdjustment: 95 },
    ],
  }
}
function flags(values: string[]) {
  const set = new Set(values) as Set<string> & { hasAny(values: string[]): boolean }
  set.hasAny = candidates => candidates.some(value => set.has(value))
  return set
}
function fixture(
  { raw = rules(), held = true, marked = true, strength = 8, dexterity = 8, mutate = null } = {} as any,
) {
  const parsed = api.parseEquipmentRules(raw),
    map: any = { entityManager: { entities: new Map() } }
  const visual = { type: 'Critter', race: 'Owned', armor: 'Coat', weapon: 'Unarmed', shield: 'None', stage: 'South' }
  const actor: any = {
    id: '0',
    sourcePath: '16086.json',
    map,
    base: { type: 'Pc', prototype: 900001, flags: flags([]) },
    critter: {
      inventory: [],
      inventorySource: 0,
      inventoryIndex: 0,
      progressionSupported: true,
      ...(marked ? { equipmentSupported: true } : {}),
    },
    visual: { getCurrent: () => visual },
  }
  const crate: any = {
    id: 'crate',
    sourcePath: 'owned/crate.json',
    map,
    base: { type: 'Container', prototype: 900002, flags: flags([]) },
    container: { inventory: [], inventorySource: 0, inventoryIndex: 0 },
  }
  map.entityManager.entities.set(actor.id, actor)
  map.entityManager.entities.set(crate.id, crate)
  const items = new Map<string, any>()
  for (const [index, definition] of (raw?.items || rules().items).entries()) {
    const type = definition.weapon ? 'Weapon' : 'Armor',
      owner = held ? actor : crate,
      component = held ? actor.critter : crate.container
    const item: any = {
      id: String(index + 1),
      sourcePath: definition.id,
      map,
      base: { type, prototype: 910000 + index, flags: flags(['Inventory']) },
      item: { parent: owner.sourcePath, invLocation: 5 + index, flags: flags([]), weight: 4, magicTechComplexity: 0 },
      [type.toLowerCase()]: definition.weapon
        ? { minStrength: definition.weapon.minStrength, speedFactor: 5, flags: flags([]) }
        : { armorClassAdjustment: definition.armorClassAdjustment ?? 0 },
    }
    component.inventory.push({ id: item.sourcePath, slot: index })
    component.inventoryIndex++
    map.entityManager.entities.set(item.id, item)
    items.set(item.sourcePath, item)
  }
  const progression = new api.CharacterProgression(actor, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: {
      experiencePoints: 0,
      level: 1,
      unspentPoints: 5,
      attributes: {
        strength,
        dexterity,
        constitution: 8,
        beauty: 8,
        intelligence: 8,
        perception: 8,
        willpower: 8,
        charisma: 8,
      },
    },
  })
  progression.bindQuests(new Map())
  mutate?.({ map, actor, crate, items, progression, visual })
  const ownership = new api.InventoryOwnership(map, actor, { canTakeFrom: () => true, equipmentItems: parsed?.itemIds })
  const equipment = new api.AuthorityEquipment(map, ownership, progression, parsed)
  const equip = (name, slot) => {
    const tx = equipment.equip('owned/' + name + '.json', slot)
    tx.apply()
    return tx
  }
  const move = (name, toActor) => {
    const item = items.get('owned/' + name + '.json'),
      from = item.item.parent === actor.sourcePath ? actor.critter : crate.container,
      to = toActor ? actor.critter : crate.container
    from.inventory = from.inventory.filter(row => row.id !== item.sourcePath)
    from.inventoryIndex = from.inventory.length
    const used = new Set(to.inventory.map(row => row.slot))
    let slot = 0
    while (used.has(slot)) slot++
    to.inventory = [...to.inventory, { id: item.sourcePath, slot }]
    to.inventoryIndex = to.inventory.length
    item.item.parent = toActor ? actor.sourcePath : crate.sourcePath
  }
  return { map, actor, crate, items, progression, ownership, equipment, parsed, visual, equip, move }
}
const slot = (equipment, name) => equipment.view().slots.find(row => row.slot === name)

test('original nine locations remain named and frozen rules cannot acquire extra opted-in item IDs', () => {
  assert.deepEqual(
    [...api.EQUIPMENT_SLOTS],
    ['helmet', 'ring1', 'ring2', 'medallion', 'weapon', 'shield', 'torso', 'gauntlets', 'boots'],
  )
  assert.deepEqual(Object.values(api.EQUIPMENT_LOCATIONS), [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008])
  const raw = rules(),
    parsed = api.parseEquipmentRules(raw)
  raw.items[0].weapon.damage[0] = 999
  raw.items[0].slots.push('shield')
  assert.deepEqual(parsed.items[0].weapon.damage, [2, 6])
  assert.deepEqual(parsed.items[0].slots, ['weapon'])
  for (const object of [
    parsed,
    parsed.items,
    parsed.items[0],
    parsed.items[0].slots,
    parsed.items[0].weapon,
    parsed.items[0].weapon.damage,
    parsed.itemIds,
  ])
    assert.equal(Object.isFrozen(object), true)
  assert.equal(parsed.itemIds.add, undefined)
  assert.equal(parsed.itemIds.delete, undefined)
  assert.equal(parsed.itemIds.has('retail/item.json'), false)
  assert.equal(parsed.itemIds.size, 8)
  assert.equal(api.parseEquipmentRules(null), null)
  assert.equal(api.parseEquipmentRules(undefined), null)
  assert.deepEqual(api.parseEquipmentRules({ ...rules(), items: [] }).items, [])
})
test('malformed rules reject unknown fields, identities, slots, unsafe names and bounded weapon/appearance values', () => {
  const changes = [
    raw => (raw.extra = true),
    raw => (raw.actorId = 'other'),
    raw => (raw.baseArmorClass = 1),
    raw => raw.items.push(raw.items[0]),
    raw => (raw.items[0].id = '../retail.json'),
    raw => (raw.items[0].slots = ['Weapon']),
    raw => (raw.items[0].slots = ['weapon', 'weapon']),
    raw => (raw.items[0].weapon.damage = [6, 2]),
    raw => (raw.items[0].weapon.fatigue = [0, 10001]),
    raw => (raw.items[0].weapon.speedFactor = 0),
    raw => (raw.items[0].weapon.fixedHandedness = 1),
    raw => (raw.items[0].weapon.subtype = '../Sword'),
    raw => (raw.items[0].weapon.minStrength = NaN),
    raw => (raw.items[0].armorClassAdjustment = 3),
    raw => delete raw.items[0].weapon,
    raw => (raw.items[4].appearance.variant = 4),
    raw => (raw.items[4].slots = ['helmet']),
    raw => (raw.items[4].armorClassAdjustment = 0.5),
    raw => (raw.items[4].slots = ['torso', 'boots']),
    raw => (raw.items[0][Symbol('extra')] = true),
  ]
  for (const change of changes) {
    const raw = rules()
    change(raw)
    assert.throws(() => api.parseEquipmentRules(raw), /equipment rules/)
  }
  for (const raw of [[], 0, 'rules', new Date(), Object.create(rules())])
    assert.throws(() => api.parseEquipmentRules(raw), /equipment rules/)
})
test('equipment is explicitly opted in; missing rules and incompatible/unavailable item bindings fail closed', () => {
  const f = fixture({ marked: false })
  assert.deepEqual(f.equipment.view(), { supported: false })
  assert.equal(f.equipment.checkpointState(), null)
  assert.equal(f.equipment.appearance(), undefined)
  assert.equal(f.equipment.isEquipped('unknown'), false)
  assert.throws(() => f.equipment.equip('owned/sword.json', 'weapon'), { code: 'EQUIPMENT_UNAVAILABLE' })
  assert.throws(() => fixture({ raw: null }), /rules catalog/)
  for (const mutate of [
    ({ items }) => (items.get('owned/sword.json').base.type = 'Armor'),
    ({ items }) => (items.get('owned/sword.json').item.magicTechComplexity = 1),
    ({ items }) => items.get('owned/sword.json').item.flags.add('SizeSmall'),
    ({ visual }) => (visual.weapon = 'Sword'),
    ({ actor }) => (actor.critter.progressionSupported = false),
  ]) {
    assert.throws(() => fixture({ mutate }), /Equipment|equipment|progression/i)
  }
})
test('equipping is a prepared reversible ledger change that never mutates item UI locations or ownership', () => {
  const f = fixture(),
    before = f.ownership.checkpointStates(),
    locations = [...f.items.values()].map(item => item.item.invLocation)
  const tx = f.equipment.equip('owned/torso.json', 'torso')
  assert.equal(slot(f.equipment, 'torso').itemId, null)
  tx.apply()
  assert.equal(slot(f.equipment, 'torso').itemId, 'owned/torso.json')
  assert.equal(f.equipment.view().armorClass, 3)
  assert.deepEqual(f.equipment.appearance(), { armor: 'Leather', variant: 2, weapon: 'Unarmed', shield: 'None' })
  assert.deepEqual(f.ownership.checkpointStates(), before)
  assert.deepEqual(
    [...f.items.values()].map(item => item.item.invLocation),
    locations,
  )
  tx.rollback()
  assert.equal(slot(f.equipment, 'torso').itemId, null)
  assert.deepEqual(f.equipment.appearance(), { armor: 'Coat', variant: 0, weapon: 'Unarmed', shield: 'None' })
})
test('replacement, ring movement and private annotations preserve each identity and independent world state', () => {
  const f = fixture(),
    other = fixture()
  f.equip('sword', 'weapon')
  f.equip('flex-one', 'weapon')
  f.equip('ring', 'ring1')
  f.equip('ring', 'ring2')
  assert.equal(slot(f.equipment, 'weapon').itemId, 'owned/flex-one.json')
  assert.equal(f.equipment.isEquipped('owned/sword.json'), false)
  assert.equal(slot(f.equipment, 'ring1').itemId, null)
  assert.equal(slot(f.equipment, 'ring2').itemId, 'owned/ring.json')
  const originalRows = f.ownership.actorInventory().items,
    rows = f.equipment.annotate(originalRows)
  assert.deepEqual(rows.find(row => row.id === 'owned/ring.json').equipSlots, ['ring1', 'ring2'])
  assert.equal(rows.find(row => row.id === 'owned/ring.json').equippedSlot, 'ring2')
  assert.equal(
    originalRows.some(row => row.equipSlots),
    false,
  )
  assert.equal(
    other.equipment.view().slots.every(row => row.itemId === null),
    true,
  )
  f.equipment.unequip('ring2').apply()
  assert.equal(f.equipment.isEquipped('owned/ring.json'), false)
  assert.throws(() => f.equipment.equip('owned/sword.json', 'helmet'), { code: 'INCOMPATIBLE_ITEM' })
  assert.throws(() => f.equipment.unequip('invalid'), { code: 'INVALID_SLOT' })
})
test('fixed two-handed conflicts reject atomically in either order; low Strength remains a penalty preview', () => {
  const f = fixture()
  f.equip('axe', 'weapon')
  const before = f.equipment.checkpointState()
  assert.equal(f.equipment.view().weapon.effectiveMinStrength, 12)
  assert.equal(f.equipment.view().weapon.effectiveStrength, 8)
  assert.equal(f.equipment.view().weapon.strengthPenalty, 20)
  assert.throws(() => f.equipment.equip('owned/shield.json', 'shield'), { code: 'HANDEDNESS_CONFLICT' })
  assert.deepEqual(f.equipment.checkpointState(), before)
  f.equipment.unequip('weapon').apply()
  f.equip('shield', 'shield')
  const shield = f.equipment.checkpointState()
  assert.throws(() => f.equipment.equip('owned/axe.json', 'weapon'), { code: 'HANDEDNESS_CONFLICT' })
  assert.deepEqual(f.equipment.checkpointState(), shield)
})
test('flexible handedness reproduces shield-dependent minimum Strength without clamping negative requirements', () => {
  const f = fixture()
  f.equip('flex-two', 'weapon')
  assert.equal(f.equipment.view().weapon.effectiveMinStrength, 12)
  f.equip('shield', 'shield')
  assert.equal(f.equipment.view().weapon.effectiveMinStrength, 16)
  assert.equal(f.equipment.view().weapon.strengthPenalty, 40)
  f.equip('flex-one', 'weapon')
  assert.equal(f.equipment.view().weapon.effectiveMinStrength, 8)
  f.equipment.unequip('shield').apply()
  assert.equal(f.equipment.view().weapon.effectiveMinStrength, 6)
  const raw = rules()
  raw.items[3].weapon.minStrength = 0
  const negative = fixture({ raw })
  negative.equip('flex-one', 'weapon')
  assert.equal(negative.equipment.view().weapon.effectiveMinStrength, -2)
  assert.equal(negative.equipment.view().weapon.strengthPenalty, 0)
})
test('combat stance changes only appearance and all worn armor contributes to clamped AC', () => {
  const f = fixture()
  f.equip('sword', 'weapon')
  f.equip('shield', 'shield')
  f.equip('torso', 'torso')
  assert.equal(f.equipment.view().armorClass, 6)
  assert.equal(f.equipment.appearance().weapon, 'Unarmed')
  assert.equal(f.equipment.appearance().shield, 'None')
  const tx = f.equipment.setCombatMode(true)
  assert.equal(f.equipment.view().combatMode, false)
  tx.apply()
  assert.deepEqual(f.equipment.appearance(), { armor: 'Leather', variant: 2, weapon: 'Sword', shield: 'Shield' })
  tx.rollback()
  assert.equal(f.equipment.appearance().weapon, 'Unarmed')
  f.equip('helmet', 'helmet')
  assert.equal(f.equipment.view().armorClass, 95)
  assert.equal(fixture({ dexterity: 1 }).equipment.view().armorClass, 0)
})
test('equipment validates original component metadata, ownership, actor baseline and stale prepared actions', () => {
  const f = fixture(),
    tx = f.equipment.equip('owned/sword.json', 'weapon')
  f.move('sword', false)
  assert.throws(() => tx.apply(), /owned|valid/)
  assert.equal(f.equipment.isEquipped('owned/sword.json'), false)
  assert.throws(() => f.equipment.equip('owned/sword.json', 'weapon'), { code: 'UNKNOWN_ITEM' })
  const live = fixture()
  live.equip('sword', 'weapon')
  live.equipment.setCombatMode(true).apply()
  const committedAppearance = live.equipment.appearance()
  live.items.get('owned/sword.json').weapon.minStrength++
  assert.throws(() => live.equipment.view(), /content changed/)
  assert.throws(() => live.equipment.validateCurrent(), /content changed/)
  assert.deepEqual(
    live.equipment.appearance(),
    committedAppearance,
    'Public projection of the last committed ledger cannot fault after a gameplay commit',
  )
  const artwork = fixture()
  artwork.visual.armor = 'Leather'
  assert.throws(() => artwork.equipment.view(), { code: 'EQUIPMENT_UNAVAILABLE' })
  const stale = fixture(),
    first = stale.equipment.equip('owned/sword.json', 'weapon')
  stale.equip('torso', 'torso')
  assert.throws(() => first.apply(), /stale/)
})
test('checkpoint restore cross-checks candidate ownership and build while ignoring currently equipped slots', () => {
  const f = fixture()
  f.equip('sword', 'weapon')
  f.equip('torso', 'torso')
  f.equipment.setCombatMode(true).apply()
  const savedEquipment = f.equipment.checkpointState(),
    savedOwnership = f.ownership.checkpointStates(),
    savedCharacter = f.progression.checkpointState()
  f.equipment.unequip('weapon').apply()
  f.equipment.unequip('torso').apply()
  f.move('sword', false)
  f.equip('axe', 'weapon')
  const restoreOwnership = f.ownership.validateCheckpoint(savedOwnership),
    restoreEquipment = f.equipment.prepareRestore(savedEquipment, savedOwnership, savedCharacter)
  assert.equal(slot(f.equipment, 'weapon').itemId, 'owned/axe.json', 'Preparation has no side effects')
  restoreOwnership.apply()
  restoreEquipment.apply()
  assert.deepEqual(f.equipment.checkpointState(), savedEquipment)
  restoreEquipment.rollback()
  restoreOwnership.rollback()
  assert.equal(slot(f.equipment, 'weapon').itemId, 'owned/axe.json')
  const unowned = f.ownership.checkpointStates()
  assert.throws(() => f.equipment.prepareRestore(savedEquipment, unowned, savedCharacter), /owned|valid/)
  assert.throws(() => f.equipment.prepareRestore(savedEquipment, savedOwnership, null), /character build/)
})
test('checkpoint slot locations, complete set, unique identities and handedness are strictly validated', () => {
  const f = fixture(),
    ownership = f.ownership.checkpointStates(),
    character = f.progression.checkpointState()
  const changes = [
    state => state.slots.pop(),
    state => (state.slots[0].location = 1008),
    state => (state.slots[0].slot = 'unknown'),
    state => (state.slots[0].extra = true),
    state => (state.combatMode = 1),
    state => (state.slots[0].itemId = 'unknown'),
    state => {
      state.slots[1].itemId = 'owned/ring.json'
      state.slots[2].itemId = 'owned/ring.json'
    },
    state => {
      state.slots[4].itemId = 'owned/axe.json'
      state.slots[5].itemId = 'owned/shield.json'
    },
  ]
  for (const change of changes) {
    const state = f.equipment.checkpointState()
    change(state)
    assert.throws(() => f.equipment.prepareRestore(state, ownership, character))
    assert.equal(
      f.equipment.view().slots.every(row => row.itemId === null),
      true,
    )
  }
  const reordered = f.equipment.checkpointState()
  reordered.slots.reverse()
  f.equipment.prepareRestore(reordered, ownership, character).apply()
  assert.deepEqual(
    f.equipment.view().slots.map(row => row.slot),
    [...api.EQUIPMENT_SLOTS],
  )
})
test('returned views/checkpoints are independent and teardown retires all ledger operations', () => {
  const f = fixture()
  f.equip('sword', 'weapon')
  const view = f.equipment.view(),
    saved = f.equipment.checkpointState()
  view.slots[4].itemId = null
  view.weapon.damage[0] = 999
  saved.slots[4].itemId = null
  assert.equal(f.equipment.view().weapon.damage[0], 2)
  assert.equal(f.equipment.isEquipped('owned/sword.json'), true)
  f.equipment.clear()
  assert.equal(f.equipment.appearance(), undefined)
  assert.throws(() => f.equipment.view(), /session has ended/)
  assert.throws(() => f.equipment.setCombatMode(true), /session has ended/)
})
