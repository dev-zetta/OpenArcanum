// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {default as InventoryOwnership} from './server/authority/InventoryOwnership';export {default as Manager} from './shared/entity/Manager';export {default as Flags} from './shared/Flags';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'reviewed-carried-armor.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function frozen<Value>(value: Value): Value {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) frozen(child)
    Object.freeze(value)
  }
  return value
}
function sourceTemplate(prototypeId: 8069 | 8130) {
  // Authored miniature source facts exercise the verified admission contract.
  // The game loader supplies the separately validated actual source template.
  const fields = {
    DESCRIPTION: prototypeId - 20,
    ARMOR_FLAGS: prototypeId === 8069 ? 10 : 2,
    SCRIPTS_IDX: null,
    ITEM_PARENT: null,
    ITEM_INV_LOCATION: 0,
    ITEM_WEIGHT: prototypeId === 8069 ? 40 : 30,
    ARMOR_AC_ADJ: 2,
    ...Object.fromEntries(
      [
        'SPELL_FLAGS',
        'ITEM_FLAGS',
        'ITEM_MAGIC_WEIGHT_ADJ',
        'ITEM_MAGIC_TECH_COMPLEXITY',
        'ITEM_MANA_STORE',
        'ITEM_SPELL_MANA_STORE',
        'ITEM_AI_ACTION',
        'ARMOR_MAGIC_AC_ADJ',
        'ARMOR_MAGIC_SILENT_MOVE_ADJ',
        'ARMOR_UNARMED_BONUS_DAMAGE',
      ].map(key => [key, 0]),
    ),
    ...Object.fromEntries(
      ['ITEM_SPELL_1', 'ITEM_SPELL_2', 'ITEM_SPELL_3', 'ITEM_SPELL_4', 'ITEM_SPELL_5'].map(key => [key, 10000]),
    ),
  }
  return frozen({
    format: 'openarcanum-original-starting-clothing',
    version: 1,
    prototypeId,
    basicPrototypeId: prototypeId - 20,
    sourceSha256: createHash('sha256').update(JSON.stringify(fields)).digest('hex'),
    fields,
  })
}
async function fixture(
  options: {
    prototypeId?: 8069 | 8130
    noProfile?: boolean
    capacity?: number | null
    equipped?: boolean
    equipmentOptIn?: boolean
    customize?: (profile: any, armor: any, actor: any) => void
  } = {},
) {
  const source = sourceTemplate(options.prototypeId ?? 8069),
    weight = source.fields.ITEM_WEIGHT
  const documents: any = {
    16086: {
      Base: { type: 'Pc', prototype: 16086, location: [4, 4], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
    },
    4000: {
      Base: { type: 'Container', prototype: 4000, location: [5, 4], flags: [] },
      Container: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [], keyId: 0 },
    },
    9000: {
      Base: { type: 'Generic', prototype: 9000, location: [5, 4], flags: ['Inventory'] },
      Item: { parent: 'box', invLocation: 0, flags: [], weight: 3961, magicWeightAdj: 0 },
    },
    [source.prototypeId]: {
      Base: { type: 'Armor', prototype: source.prototypeId, location: [4, 4], flags: ['Inventory'] },
      Item: {
        parent: '16086.json',
        invLocation: 2,
        flags: [],
        weight,
        magicWeightAdj: 0,
        magicTechComplexity: 0,
        manaStore: 0,
        spellManaStore: 0,
        aiAction: 0,
        discipline: 10000,
      },
      Armor: {
        flags: ['Medium', ...(source.prototypeId === 8069 ? ['Male'] : [])],
        armorClassAdjustment: 2,
        magicArmorClassAdjustment: 0,
        silentMoveAdjustment: 0,
        magicSilentMoveAdjustment: 0,
        unarmedBonusDamage: 0,
        resistanceAdjustment: { damage: 5 },
        magicResistanceAdjustment: {},
      },
      Spell: { flags: [] },
    },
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
  const tiles = new Map<string, any>(),
    map: any = {
      id: 'owned-carried-armor',
      width: 1,
      height: 1,
      entityManager: manager,
      world: { events },
      getTile(x: number, y: number) {
        const key = `${x},${y}`
        if (!tiles.has(key)) tiles.set(key, { type: 'floor' })
        return tiles.get(key)
      },
      isTileBlocked: () => false,
    }
  const register = (entity: any, id: string) => {
    entity.sourcePath = id
    entity.map = map
    const tile = map.getTile(entity.base.location.x, entity.base.location.y)
    ;(tile[entity.base.type] ||= {})[entity.id] = entity
    return entity
  }
  const actor = register(
    await manager.newEntity('0', {
      Base: { prototype: 16086 },
      Critter: { inventory: [{ id: 'starter-clothing', slot: 0 }], inventoryIndex: 1, inventorySource: 0 },
    }),
    '16086.json',
  )
  const box = register(
    await manager.newEntity('box', {
      Base: { prototype: 4000 },
      Container: { inventory: [{ id: 'token', slot: 0 }], inventoryIndex: 1 },
    }),
    'box',
  )
  const armor = register(
    await manager.newEntity('starter-clothing', {
      Base: { prototype: source.prototypeId },
      Item: { parent: '16086.json', invLocation: 2 },
    }),
    'starter-clothing',
  )
  const token = register(
    await manager.newEntity('token', { Base: { prototype: 9000 }, Item: { parent: 'box', invLocation: 0 } }),
    'token',
  )
  let approved = true,
    equipped = options.equipped ?? false,
    reviews = 0
  const profile = {
    id: armor.sourcePath,
    source,
    review(entity: any) {
      reviews++
      return approved && entity === armor && entity.item.weight === source.fields.ITEM_WEIGHT
    },
  }
  options.customize?.(profile, armor, actor)
  const ownership = new api.InventoryOwnership(map, actor, {
    getCarryCapacity: () => (options.capacity === undefined ? 4000 : options.capacity),
    canTakeFrom: (entity: any) => entity === box,
    ...(options.equipmentOptIn ? { equipmentItems: new Set([armor.sourcePath]) } : {}),
    isEquipped: () => equipped,
    ...(options.noProfile ? {} : { reviewedCarriedArmor: [profile] }),
  })
  return {
    ownership,
    manager,
    actor,
    box,
    armor,
    token,
    profile,
    source,
    weight,
    setApproved(value: boolean) {
      approved = value
    },
    setEquipped(value: boolean) {
      equipped = value
    },
    reviews: () => reviews,
  }
}

test('reviewed carried source clothing contributes weight without gaining equipment or transfer permissions', async () => {
  for (const prototypeId of [8069, 8130] as const) {
    const f = await fixture({ prototypeId }),
      item = f.ownership.actorInventory().items[0],
      record = f.ownership.items.get(f.armor.sourcePath)
    assert.equal(item.weight, f.weight)
    assert.equal(f.ownership.actorInventory().carrying.weight, f.weight)
    assert.equal(item.weightProfile, 'original-starting-armor-v1')
    assert.equal(
      f.ownership.privateItems([item])[0].weightProfile,
      'original-starting-armor-v1',
      'final owner-private enrichment retains the proof capability',
    )
    assert.equal(f.armor.item.invLocation, 2)
    assert.equal(f.ownership.equipmentSupported(f.armor), false)
    assert.equal(record.movable, false)
    assert.equal(f.ownership.canDrop(f.armor.sourcePath), false)
    assert.equal(f.ownership.put(f.box, f.armor.sourcePath).code, 'UNSUPPORTED_ITEM')
    assert.equal(f.ownership.canDestroy(f.armor.sourcePath), false)
    assert.equal(item.equippedSlot, undefined)
  }
})

test('unbound Armor stays unsupported and reviewed carried weight participates in whole batch capacity checks', async () => {
  const unknown = await fixture({ noProfile: true })
  assert.equal(unknown.ownership.actorInventory().code, 'INVENTORY_UNAVAILABLE')
  assert.equal(
    unknown.ownership.privateItems([
      {
        id: unknown.armor.sourcePath,
        slot: 0,
        label: 'Armor',
        type: 'Armor',
        prototypeId: 8069,
        weight: 40,
        weightProfile: 'original-starting-armor-v1',
      },
    ])[0].weightProfile,
    undefined,
    'raw rows cannot forge the capability',
  )
  const f = await fixture(),
    original = f.ownership.checkpointStates(),
    inventory = f.actor.critter.inventory
  assert.equal(f.ownership.take(f.box, f.token.sourcePath).code, 'TOO_HEAVY')
  assert.deepEqual(f.ownership.checkpointStates(), original)
  assert.equal(f.actor.critter.inventory, inventory)
  assert.throws(() => f.ownership.validateCheckpointWeight(original, f.weight - 1), /carrying capacity/)
  f.ownership.validateCheckpointWeight(original, f.weight)
})

test('carried clothing checkpoints retain unworn identity and source weight on same and fresh worlds', async () => {
  const f = await fixture(),
    saved = f.ownership.checkpointStates(),
    inventory = f.actor.critter.inventory,
    armor = f.armor.armor,
    item = f.armor.item
  const transaction = f.ownership.validateCheckpoint(saved)
  transaction.apply()
  f.ownership.validateCurrent()
  assert.deepEqual(f.ownership.checkpointStates(), saved)
  assert.equal(f.ownership.actorInventory().carrying.weight, f.weight)
  assert.equal(f.armor.armor, armor)
  assert.equal(f.armor.item, item)
  assert.equal(f.armor.item.invLocation, 2)
  transaction.rollback()
  assert.equal(f.actor.critter.inventory, inventory)
  const fresh = await fixture()
  fresh.ownership.validateCheckpoint(saved).apply()
  assert.deepEqual(fresh.ownership.checkpointStates(), saved)
  assert.equal(fresh.ownership.actorInventory().carrying.weight, fresh.weight)
})

test('invalid, mutable, unrelated or equipped source admissions reject before granting weight support', async t => {
  const cases = [
    'missing-id',
    'other-prototype',
    'mutable-source',
    'mutable-fields',
    'weight',
    'magic',
    'script',
    'embedded-spell',
    'missing-zero',
    'false-review',
    'async-review',
    'review-mutates',
    'duplicate',
    'worn',
    'wrong-parent',
    'runtime-magic',
    'runtime-spell',
    'missing-armor',
  ] as const
  for (const kind of cases)
    await t.test(kind, async () => {
      await assert.rejects(
        fixture({
          customize(profile, armor, actor) {
            const changed = structuredClone(profile.source)
            if (kind === 'missing-id') profile.id = 'absent'
            if (kind === 'other-prototype') changed.prototypeId = 8157
            if (kind === 'mutable-source') {
              profile.source = changed
              return
            }
            if (kind === 'mutable-fields') {
              profile.source = Object.freeze(changed)
              return
            }
            if (kind === 'weight') changed.fields.ITEM_WEIGHT++
            if (kind === 'magic') changed.fields.ITEM_MAGIC_WEIGHT_ADJ = 1
            if (kind === 'script') changed.fields.SCRIPTS_IDX = { entries: [] }
            if (kind === 'embedded-spell') changed.fields.ITEM_SPELL_3 = 0
            if (kind === 'missing-zero') delete changed.fields.ITEM_AI_ACTION
            if (kind === 'false-review') profile.review = () => false
            if (kind === 'async-review') profile.review = async () => true
            if (kind === 'review-mutates')
              profile.review = () => {
                armor.item.manaStore = 1
                return true
              }
            if (kind === 'duplicate') actor.critter.inventory.push({ id: armor.sourcePath, slot: 1 })
            if (kind === 'worn') armor.item.invLocation = 1006
            if (kind === 'wrong-parent') armor.item.parent = 'box'
            if (kind === 'runtime-magic') armor.item.magicWeightAdj = 1
            if (kind === 'runtime-spell') armor.spell.flags.add('MagicShell')
            if (kind === 'missing-armor')
              Object.defineProperty(armor, 'armor', { value: undefined, writable: true, configurable: true })
            profile.source = frozen(changed)
          },
        }),
        /carried Armor|content is inconsistent/,
      )
    })
})

test('weight-only Armor cannot also claim equipment authorization', async () => {
  await assert.rejects(fixture({ equipmentOptIn: true }), /carried Armor/)
})

test('review is mandatory on current, private weight and save validation, including absent capacity', async () => {
  const f = await fixture(),
    original = f.reviews()
  f.ownership.actorInventory()
  assert.ok(f.reviews() > original)
  f.setApproved(false)
  const stale = f.ownership.privateItems([
    {
      id: f.armor.sourcePath,
      slot: 0,
      label: 'Clothing',
      type: 'Armor',
      prototypeId: 8069,
      weight: 40,
      weightProfile: 'original-starting-armor-v1',
    },
  ])[0]
  assert.equal(stale.weightProfile, undefined)
  assert.equal(stale.weight, undefined)
  assert.equal(f.ownership.actorInventory().code, 'INVENTORY_UNAVAILABLE')
  assert.throws(() => f.ownership.validateCurrent(), /carried Armor/)
  assert.throws(() => f.ownership.checkpointStates(), /carried Armor/)
  const noCapacity = await fixture({ capacity: null })
  noCapacity.setApproved(false)
  assert.throws(() => noCapacity.ownership.validateCurrent(), /carried Armor/)
  const equipped = await fixture()
  equipped.setEquipped(true)
  assert.throws(() => equipped.ownership.validateCurrent(), /carried Armor/)
})

test('component, flag, source and scalar mutations invalidate the captured carried Armor proof', async t => {
  for (const kind of [
    'component',
    'spell-component',
    'flags',
    'flag-set',
    'flag-content',
    'weight',
    'mana',
    'armor-effect',
    'nested-armor',
    'runtime-id',
  ] as const)
    await t.test(kind, async () => {
      const f = await fixture()
      if (kind === 'component')
        Object.defineProperty(f.armor, 'armor', { value: { ...f.armor.armor }, writable: true, configurable: true })
      if (kind === 'spell-component')
        Object.defineProperty(f.armor, 'spell', {
          value: { flags: new api.Flags() },
          writable: true,
          configurable: true,
        })
      if (kind === 'flags') f.armor.armor.flags = new api.Flags()
      if (kind === 'flag-set') f.armor.armor.flags._set = new Set(f.armor.armor.flags)
      if (kind === 'flag-content') f.armor.armor.flags.add('MagicArmor')
      if (kind === 'weight') f.armor.item.weight++
      if (kind === 'mana') f.armor.item.manaStore = 1
      if (kind === 'armor-effect') f.armor.armor.magicArmorClassAdjustment = 1
      if (kind === 'nested-armor') f.armor.armor.resistanceAdjustment.damage++
      if (kind === 'runtime-id') f.armor.sourcePath = 'another-clothing'
      assert.throws(() => f.ownership.validateCurrent(), /carried Armor/)
      assert.equal(f.ownership.actorInventory().code, 'INVENTORY_UNAVAILABLE')
    })
})

test('a clothing proof superseded after checkpoint preparation rejects before any inventory write', async () => {
  const f = await fixture(),
    saved = f.ownership.checkpointStates(),
    transaction = f.ownership.validateCheckpoint(saved),
    inventory = f.actor.critter.inventory
  f.armor.armor.magicSilentMoveAdjustment = 1
  assert.throws(() => transaction.apply(), /carried Armor/)
  assert.equal(f.actor.critter.inventory, inventory)
  assert.equal(f.armor.item.invLocation, 2)
})

test('source profile identity and review function are captured independently of a mutable option container', async () => {
  const f = await fixture()
  f.profile.id = 'another-id'
  f.profile.review = () => false
  f.profile.source = sourceTemplate(8130)
  f.ownership.validateCurrent()
  assert.equal(f.ownership.actorInventory().carrying.weight, f.weight)
})
