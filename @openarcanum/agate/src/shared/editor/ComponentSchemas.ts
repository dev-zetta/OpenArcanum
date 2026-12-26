// SPDX-License-Identifier: GPL-3.0-or-later

export type ArcanumComponentName =
  | 'Base'
  | 'Visual'
  | 'Critter'
  | 'Npc'
  | 'Pc'
  | 'Portal'
  | 'Container'
  | 'Item'
  | 'Weapon'
  | 'Armor'
  | 'Ammo'
  | 'Gold'
  | 'Key'
  | 'KeyRing'
  | 'Scroll'
  | 'Food'
  | 'Written'
  | 'Generic'
  | 'Scenery'
  | 'Wall'
  | 'Trap'
  | 'Spell'

export const ALL_ARCANUM_COMPONENTS: readonly ArcanumComponentName[] = Object.freeze([
  'Base',
  'Visual',
  'Critter',
  'Npc',
  'Pc',
  'Portal',
  'Container',
  'Item',
  'Weapon',
  'Armor',
  'Ammo',
  'Gold',
  'Key',
  'KeyRing',
  'Scroll',
  'Food',
  'Written',
  'Generic',
  'Scenery',
  'Wall',
  'Trap',
  'Spell',
])

export const ARCANUM_ROTATION_LABELS: ReadonlyArray<{ readonly value: number; readonly label: string }> = Object.freeze(
  [
    { value: 0, label: '0 — North (↑)' },
    { value: 1, label: '1 — North-East (↗)' },
    { value: 2, label: '2 — East (→)' },
    { value: 3, label: '3 — South-East (↘)' },
    { value: 4, label: '4 — South (↓)' },
    { value: 5, label: '5 — South-West (↙)' },
    { value: 6, label: '6 — West (←)' },
    { value: 7, label: '7 — North-West (↖)' },
  ],
)

export type ComponentFieldKind =
  | 'number'
  | 'string'
  | 'boolean'
  | 'tuple2'
  | 'tuple3'
  | 'enum'
  | 'flags'
  | 'script-ref'
  | 'dialogue-ref'
  | 'prototype-ref'
  | 'inventory-list'
  | 'waypoints-list'

export interface ComponentFieldSchema {
  readonly path: string
  readonly label: string
  readonly kind: ComponentFieldKind
  readonly min?: number
  readonly max?: number
  readonly step?: number
  readonly options?: ReadonlyArray<{ readonly value: string | number; readonly label: string }>
  readonly flagOptions?: readonly string[]
  readonly description?: string
}

export interface ComponentSchemaDefinition {
  readonly name: ArcanumComponentName
  readonly title: string
  readonly appliesToSubTypes: readonly string[]
  readonly fields: readonly ComponentFieldSchema[]
}

export const BASE_OBJECT_FLAGS: readonly string[] = Object.freeze([
  'Flat',
  'SeeThrough',
  'ShootThrough',
  'NoBlock',
  'Off',
  'DontLight',
  'Invulnerable',
  'Translucent',
  'ClickThrough',
  'Temporary',
])

export const PORTAL_FLAGS: readonly string[] = Object.freeze([
  'Locked',
  'Jammed',
  'MagicLocked',
  'Open',
  'Bustable',
  'Secret',
])

export const CONTAINER_FLAGS: readonly string[] = Object.freeze([
  'Locked',
  'Jammed',
  'MagicLocked',
  'Open',
  'InvenSpawnOnce',
  'HasBeenOpened',
])

export const CRITTER_FLAGS: readonly string[] = Object.freeze([
  'Paralyzed',
  'Stunned',
  'Concealed',
  'Mute',
  'NoFlee',
  'NonLethalCombat',
  'IsUndead',
  'IsMechanical',
  'IsAnimal',
])

export const ITEM_FLAGS: readonly string[] = Object.freeze([
  'Identified',
  'Worn',
  'Magical',
  'Technological',
  'Cursed',
  'QuestItem',
  'CantDrop',
])

export const COMPONENT_SCHEMAS: Readonly<Record<ArcanumComponentName, ComponentSchemaDefinition>> = Object.freeze({
  Base: {
    name: 'Base',
    title: 'Base Object & Transform',
    appliesToSubTypes: ['*'],
    fields: [
      { path: 'Base.prototype', label: 'Prototype ID', kind: 'prototype-ref', min: 0, max: 999999 },
      { path: 'Base.location', label: 'Tile [X, Y]', kind: 'tuple2', min: 0, max: 65535 },
      { path: 'Base.offset', label: 'Pixel Offset [dX, dY]', kind: 'tuple2', min: -256, max: 256 },
      { path: 'Base.rotation', label: 'Facing Direction', kind: 'enum', options: ARCANUM_ROTATION_LABELS },
      { path: 'Base.nameIndex', label: 'Name MES Index', kind: 'number', min: 0, max: 999999 },
      { path: 'Base.descIndex', label: 'Description MES Index', kind: 'number', min: 0, max: 999999 },
      { path: 'Base.health.points', label: 'Base Hit Points', kind: 'number', min: 1, max: 100000 },
      { path: 'Base.health.damage', label: 'Initial Damage Taken', kind: 'number', min: 0, max: 100000 },
      { path: 'Base.armorClass', label: 'Base Armor Class', kind: 'number', min: -200, max: 500 },
      { path: 'Base.resistance.damage', label: 'Damage Resist %', kind: 'number', min: -100, max: 100 },
      { path: 'Base.resistance.fire', label: 'Fire Resist %', kind: 'number', min: -100, max: 100 },
      { path: 'Base.resistance.electrical', label: 'Electrical Resist %', kind: 'number', min: -100, max: 100 },
      { path: 'Base.resistance.poison', label: 'Poison Resist %', kind: 'number', min: -100, max: 100 },
      { path: 'Base.resistance.magic', label: 'Magick Resist %', kind: 'number', min: -100, max: 100 },
      { path: 'Base.scriptId', label: 'Attached Script', kind: 'script-ref' },
      { path: 'Base.flags', label: 'Object Flags', kind: 'flags', flagOptions: BASE_OBJECT_FLAGS },
    ],
  },
  Visual: {
    name: 'Visual',
    title: 'Visual Artwork & Palette',
    appliesToSubTypes: ['*'],
    fields: [
      { path: 'Visual.resourcePath', label: 'Art Resource Path', kind: 'string' },
      { path: 'Visual.palette', label: 'Palette Slot (0–3)', kind: 'number', min: 0, max: 3 },
      { path: 'Visual.scale', label: 'Scale %', kind: 'number', min: 10, max: 400 },
      { path: 'Visual.lightRgb', label: 'Attached Light RGB', kind: 'tuple3', min: 0, max: 255 },
      {
        path: 'Visual.renderFlags',
        label: 'Blend / Render Flags',
        kind: 'flags',
        flagOptions: ['BlendAdd', 'BlendMul', 'BlendSub'],
      },
    ],
  },
  Critter: {
    name: 'Critter',
    title: 'Critter Attributes & Vitals',
    appliesToSubTypes: ['Npc', 'Pc'],
    fields: [
      { path: 'Critter.level', label: 'Level', kind: 'number', min: 1, max: 50 },
      { path: 'Critter.race', label: 'Race ID', kind: 'number', min: 0, max: 32 },
      { path: 'Critter.gender', label: 'Gender (0=F, 1=M)', kind: 'number', min: 0, max: 1 },
      { path: 'Critter.portraitId', label: 'Portrait ID', kind: 'number', min: 0, max: 9999 },
      { path: 'Critter.fatigue.points', label: 'Max Fatigue', kind: 'number', min: 1, max: 10000 },
      { path: 'Critter.fatigue.damage', label: 'Fatigue Damage', kind: 'number', min: 0, max: 10000 },
      { path: 'Critter.attributes.st', label: 'Strength (ST)', kind: 'number', min: 1, max: 40 },
      { path: 'Critter.attributes.cn', label: 'Constitution (CN)', kind: 'number', min: 1, max: 40 },
      { path: 'Critter.attributes.dx', label: 'Dexterity (DX)', kind: 'number', min: 1, max: 40 },
      { path: 'Critter.attributes.be', label: 'Beauty (BE)', kind: 'number', min: 1, max: 40 },
      { path: 'Critter.attributes.in', label: 'Intelligence (IN)', kind: 'number', min: 1, max: 40 },
      { path: 'Critter.attributes.wp', label: 'Willpower (WP)', kind: 'number', min: 1, max: 40 },
      { path: 'Critter.attributes.pe', label: 'Perception (PE)', kind: 'number', min: 1, max: 40 },
      { path: 'Critter.attributes.ch', label: 'Charisma (CH)', kind: 'number', min: 1, max: 40 },
      { path: 'Critter.aptitude', label: 'Tech / Magick Aptitude (-100..+100)', kind: 'number', min: -100, max: 100 },
      { path: 'Critter.alignment', label: 'Alignment (-100..+100)', kind: 'number', min: -100, max: 100 },
      { path: 'Critter.inventory', label: 'Equipped & Carried Items', kind: 'inventory-list' },
      { path: 'Critter.flags', label: 'Critter Flags', kind: 'flags', flagOptions: CRITTER_FLAGS },
    ],
  },
  Npc: {
    name: 'Npc',
    title: 'NPC AI, Faction, Dialogue & Waypoints',
    appliesToSubTypes: ['Npc'],
    fields: [
      { path: 'Npc.aiPacket', label: 'AI Packet ID', kind: 'number', min: 0, max: 512 },
      { path: 'Npc.faction', label: 'Faction ID', kind: 'number', min: 0, max: 512 },
      { path: 'Npc.dialogueId', label: 'Dialogue File', kind: 'dialogue-ref' },
      { path: 'Npc.retailInvenSource', label: 'Merchant InvenSource ID', kind: 'number', min: 0, max: 9999 },
      { path: 'Npc.reactionBase', label: 'Base Reaction (0–100)', kind: 'number', min: 0, max: 100 },
      { path: 'Npc.standpointDay', label: 'Day Standpoint [X, Y]', kind: 'tuple2', min: 0, max: 65535 },
      { path: 'Npc.standpointNight', label: 'Night Standpoint [X, Y]', kind: 'tuple2', min: 0, max: 65535 },
      { path: 'Npc.waypoints', label: 'Patrol Waypoints', kind: 'waypoints-list' },
    ],
  },
  Pc: {
    name: 'Pc',
    title: 'Player Character State',
    appliesToSubTypes: ['Pc'],
    fields: [
      { path: 'Pc.playerName', label: 'Hero Name', kind: 'string' },
      { path: 'Pc.backgroundId', label: 'Background ID', kind: 'string' },
      { path: 'Pc.fatePoints', label: 'Fate Points', kind: 'number', min: 0, max: 99 },
      { path: 'Pc.unspentPoints', label: 'Unspent Character Points', kind: 'number', min: 0, max: 200 },
      { path: 'Pc.gold', label: 'Starting Gold', kind: 'number', min: 0, max: 10000000 },
    ],
  },
  Portal: {
    name: 'Portal',
    title: 'Portal / Door & Lock',
    appliesToSubTypes: ['Portal'],
    fields: [
      { path: 'Portal.keyId', label: 'Key ID (0 = none)', kind: 'number', min: 0, max: 99999 },
      { path: 'Portal.lockDifficulty', label: 'Pick-Lock Difficulty (0–100)', kind: 'number', min: 0, max: 100 },
      { path: 'Portal.notifyNpc', label: 'Notify Guard / Owner on Tamper', kind: 'boolean' },
      { path: 'Portal.flags', label: 'Portal Flags', kind: 'flags', flagOptions: PORTAL_FLAGS },
    ],
  },
  Container: {
    name: 'Container',
    title: 'Container, Lock & Loot Inventory',
    appliesToSubTypes: ['Container'],
    fields: [
      { path: 'Container.keyId', label: 'Key ID (0 = none)', kind: 'number', min: 0, max: 99999 },
      { path: 'Container.lockDifficulty', label: 'Pick-Lock Difficulty (0–100)', kind: 'number', min: 0, max: 100 },
      { path: 'Container.invenSource', label: 'Loot / Merchant InvenSource ID', kind: 'number', min: 0, max: 9999 },
      { path: 'Container.notifyNpc', label: 'Notify Owner on Theft', kind: 'boolean' },
      { path: 'Container.inventory', label: 'Contained Items', kind: 'inventory-list' },
      { path: 'Container.flags', label: 'Container Flags', kind: 'flags', flagOptions: CONTAINER_FLAGS },
    ],
  },
  Item: {
    name: 'Item',
    title: 'Common Item Properties',
    appliesToSubTypes: ['Weapon', 'Armor', 'Ammo', 'Gold', 'Key', 'KeyRing', 'Scroll', 'Food', 'Written', 'Generic'],
    fields: [
      { path: 'Item.weight', label: 'Weight (stone × 10)', kind: 'number', min: 0, max: 50000 },
      { path: 'Item.worth', label: 'Base Gold Value', kind: 'number', min: 0, max: 1000000 },
      { path: 'Item.invAid', label: 'Inventory Icon Art ID', kind: 'number', min: 0, max: 999999 },
      {
        path: 'Item.magicTechComplexity',
        label: 'Magick/Tech Complexity (-100..+100)',
        kind: 'number',
        min: -100,
        max: 100,
      },
      { path: 'Item.discipline', label: 'Tech Discipline ID', kind: 'number', min: 0, max: 32 },
      { path: 'Item.spell1', label: 'Bound Spell Slot 1', kind: 'number', min: 0, max: 999 },
      { path: 'Item.charges', label: 'Mana / Tech Charges', kind: 'number', min: 0, max: 1000 },
      { path: 'Item.flags', label: 'Item Flags', kind: 'flags', flagOptions: ITEM_FLAGS },
    ],
  },
  Weapon: {
    name: 'Weapon',
    title: 'Weapon Combat Stats',
    appliesToSubTypes: ['Weapon'],
    fields: [
      { path: 'Weapon.speed', label: 'Attack Speed', kind: 'number', min: 1, max: 50 },
      { path: 'Weapon.range', label: 'Range (Tiles, 0 = Melee)', kind: 'number', min: 0, max: 60 },
      { path: 'Weapon.minStrength', label: 'Minimum Strength (MSR)', kind: 'number', min: 1, max: 30 },
      { path: 'Weapon.damageHealth', label: 'HP Damage [Min, Max]', kind: 'tuple2', min: 0, max: 500 },
      { path: 'Weapon.damageFatigue', label: 'Fatigue Damage [Min, Max]', kind: 'tuple2', min: 0, max: 500 },
      { path: 'Weapon.damageFire', label: 'Fire Damage [Min, Max]', kind: 'tuple2', min: 0, max: 500 },
      { path: 'Weapon.damageElectrical', label: 'Electrical Damage [Min, Max]', kind: 'tuple2', min: 0, max: 500 },
      { path: 'Weapon.damagePoison', label: 'Poison Damage [Min, Max]', kind: 'tuple2', min: 0, max: 500 },
      {
        path: 'Weapon.ammoType',
        label: 'Ammo Type (0=None, 1=Arrow, 2=Bullet, 3=Fuel, 4=Charge)',
        kind: 'number',
        min: 0,
        max: 16,
      },
      { path: 'Weapon.ammoPerShot', label: 'Ammo Consumed Per Shot', kind: 'number', min: 0, max: 20 },
      { path: 'Weapon.twoHanded', label: 'Two-Handed Weapon', kind: 'boolean' },
    ],
  },
  Armor: {
    name: 'Armor',
    title: 'Armor, Shield & Apparel Defense',
    appliesToSubTypes: ['Armor'],
    fields: [
      { path: 'Armor.acAdj', label: 'Armor Class Bonus', kind: 'number', min: -100, max: 250 },
      { path: 'Armor.drPhysical', label: 'Physical DR Bonus', kind: 'number', min: -100, max: 100 },
      { path: 'Armor.drFire', label: 'Fire Resistance Bonus', kind: 'number', min: -100, max: 100 },
      { path: 'Armor.drElectrical', label: 'Electrical Resistance Bonus', kind: 'number', min: -100, max: 100 },
      { path: 'Armor.drPoison', label: 'Poison Resistance Bonus', kind: 'number', min: -100, max: 100 },
      { path: 'Armor.drMagic', label: 'Magick Resistance Bonus', kind: 'number', min: -100, max: 100 },
      { path: 'Armor.noisePenalty', label: 'Prowling Noise Penalty', kind: 'number', min: -50, max: 100 },
      { path: 'Armor.slot', label: 'Equip Slot (Chest/Head/Gloves/Boots/Shield/Ring/Amulet)', kind: 'string' },
    ],
  },
  Ammo: {
    name: 'Ammo',
    title: 'Ammunition Stack',
    appliesToSubTypes: ['Ammo'],
    fields: [
      { path: 'Ammo.quantity', label: 'Current Stack Quantity', kind: 'number', min: 1, max: 9999 },
      { path: 'Ammo.ammoType', label: 'Ammo Category ID', kind: 'number', min: 0, max: 16 },
    ],
  },
  Gold: {
    name: 'Gold',
    title: 'Gold Coin Pile',
    appliesToSubTypes: ['Gold'],
    fields: [{ path: 'Gold.quantity', label: 'Gold Coins', kind: 'number', min: 1, max: 100000000 }],
  },
  Key: {
    name: 'Key',
    title: 'Door / Chest Key',
    appliesToSubTypes: ['Key'],
    fields: [{ path: 'Key.keyId', label: 'Matching Lock Key ID', kind: 'number', min: 1, max: 99999 }],
  },
  KeyRing: {
    name: 'KeyRing',
    title: 'KeyRing Collection',
    appliesToSubTypes: ['KeyRing'],
    fields: [{ path: 'KeyRing.keys', label: 'Stored Key IDs (comma-separated)', kind: 'string' }],
  },
  Scroll: {
    name: 'Scroll',
    title: 'Magick Scroll / Tech Schematic Item',
    appliesToSubTypes: ['Scroll'],
    fields: [
      { path: 'Scroll.spellId', label: 'Spell ID (if Magick Scroll)', kind: 'number', min: 0, max: 999 },
      { path: 'Scroll.schematicId', label: 'Tech Schematic ID (if Schematic)', kind: 'number', min: 0, max: 9999 },
    ],
  },
  Food: {
    name: 'Food',
    title: 'Consumable / Potion / Herb',
    appliesToSubTypes: ['Food'],
    fields: [
      { path: 'Food.healHp', label: 'Instant HP Restored', kind: 'number', min: -500, max: 2000 },
      { path: 'Food.healFatigue', label: 'Instant Fatigue Restored', kind: 'number', min: -500, max: 2000 },
      { path: 'Food.curePoison', label: 'Poison Cure Power', kind: 'number', min: 0, max: 1000 },
    ],
  },
  Written: {
    name: 'Written',
    title: 'Book, Note, Telegram or Newspaper',
    appliesToSubTypes: ['Written'],
    fields: [
      {
        path: 'Written.subtype',
        label: 'Document Style (0=Book, 1=Note, 2=Plaque, 3=Newspaper)',
        kind: 'number',
        min: 0,
        max: 8,
      },
      { path: 'Written.textStartLine', label: 'Starting MES Text Line', kind: 'number', min: 0, max: 999999 },
      { path: 'Written.customBody', label: 'Inline Custom Text Override', kind: 'string' },
    ],
  },
  Generic: {
    name: 'Generic',
    title: 'Generic / Crafting Component',
    appliesToSubTypes: ['Generic'],
    fields: [
      { path: 'Generic.quantity', label: 'Stack Quantity', kind: 'number', min: 1, max: 999 },
      { path: 'Generic.componentTag', label: 'Crafting Ingredient Tag', kind: 'string' },
    ],
  },
  Scenery: {
    name: 'Scenery',
    title: 'Scenery Prop & Teleport Trigger',
    appliesToSubTypes: ['Scenery'],
    fields: [
      { path: 'Scenery.teleportMapId', label: 'Teleport Target Map ID', kind: 'string' },
      { path: 'Scenery.teleportDest', label: 'Teleport Destination [X, Y]', kind: 'tuple2', min: 0, max: 65535 },
      {
        path: 'Scenery.flags',
        label: 'Scenery Flags',
        kind: 'flags',
        flagOptions: ['UnderAll', 'Audible', 'NoAutoAnimate', 'BlocksVision'],
      },
    ],
  },
  Wall: {
    name: 'Wall',
    title: 'Architectural Wall Piece',
    appliesToSubTypes: ['Wall'],
    fields: [
      { path: 'Wall.styleId', label: 'Wall Style Family', kind: 'string' },
      { path: 'Wall.junctionRole', label: 'Junction Piece Role', kind: 'string' },
      {
        path: 'Wall.flags',
        label: 'Wall Flags',
        kind: 'flags',
        flagOptions: ['EndPiece', 'DoorFrame', 'Window', 'Bustable'],
      },
    ],
  },
  Trap: {
    name: 'Trap',
    title: 'Mechanical / Magickal Trap',
    appliesToSubTypes: ['Trap'],
    fields: [
      { path: 'Trap.difficulty', label: 'Spot / Disarm Difficulty (0–100)', kind: 'number', min: 0, max: 100 },
      { path: 'Trap.damage', label: 'Trigger Damage [Min, Max]', kind: 'tuple2', min: 0, max: 1000 },
      {
        path: 'Trap.kind',
        label: 'Trap Domain',
        kind: 'enum',
        options: [
          { value: 'mechanical', label: 'Mechanical' },
          { value: 'magickal', label: 'Magickal' },
        ],
      },
      { path: 'Trap.disarmed', label: 'Starts Disarmed', kind: 'boolean' },
    ],
  },
  Spell: {
    name: 'Spell',
    title: 'Persistent Spell Object / Ward',
    appliesToSubTypes: ['Spell'],
    fields: [
      { path: 'Spell.collegeId', label: 'Magick College (0–15)', kind: 'number', min: 0, max: 15 },
      { path: 'Spell.spellRank', label: 'Spell Rank (1–5)', kind: 'number', min: 1, max: 5 },
      { path: 'Spell.durationSec', label: 'Duration (seconds, 0 = permanent)', kind: 'number', min: 0, max: 86400 },
    ],
  },
})

/** Returns the ordered component schemas relevant to a given entity subtype (plus any extra present components in `doc`). */
export function getSchemasForEntity(
  subType: string,
  doc?: Record<string, unknown>,
): readonly ComponentSchemaDefinition[] {
  const norm = subType.trim()
  return ALL_ARCANUM_COMPONENTS.map(name => COMPONENT_SCHEMAS[name]).filter(schema => {
    if (schema.appliesToSubTypes.includes('*') || schema.appliesToSubTypes.includes(norm)) return true
    return Boolean(doc && Object.hasOwn(doc, schema.name))
  })
}
