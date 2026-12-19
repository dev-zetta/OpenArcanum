// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'

// Owned, isolated combat laboratory. Artwork is procedural and module rules
// are readable source; no retail data or generated converter output is read.
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const zlib = require('node:zlib') as typeof import('node:zlib')
const { buildFiles: buildInventoryFiles } = require('../inventory-workshop/generate.cts') as {
  buildFiles: () => Map<string, Buffer>
}

const COMBAT_MAP = 'Combat workshop'
const MAP_ID = COMBAT_MAP
const PREFIX = `${COMBAT_MAP}/Sector/0/0`
const ACTOR_ID = '16086.json'
const NPC_ID = `${PREFIX}/Npc/owned-combat-sparring-partner.mob.json`
const NPC_PROFILE = 'combat:sparring-partner'
const NPC_LABEL = 'Workshop sparring partner'
const ARMORY_ID = `${PREFIX}/Container/owned-combat-armory.json`
const SWORD_ID = `${PREFIX}/Weapon/owned-combat-sword.json`
const AXE_ID = `${PREFIX}/Weapon/owned-combat-axe.json`
const ARMOR_ID = `${PREFIX}/Armor/owned-combat-leather.json`
const SHIELD_ID = `${PREFIX}/Armor/owned-combat-shield.json`
const RECOVERY_STATION_ID = `${PREFIX}/Scenery/owned-combat-recovery.json`
const RECOVERY_STATION_LOCATION = [2, 7] as const
const RECOVERY_SCRIPT_ID = 'combat:recovery-station'
const PLAYER_START = [3, 5] as const
const NPC_HOME = [9, 5] as const
const ARMORY_LOCATION = [2, 3] as const
const ENCOUNTER_ID = 'combat-workshop:sparring-partner'
const EXPERIENCE_REWARD = 100
const COMBAT_SEED = 0x41524341
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const ANIMATIONS = Object.freeze({ Stand: 1, Walk: 4, Attack: 6, Hit: 3, Unconscious: 4, Death: 5 })
type Animation = keyof typeof ANIMATIONS
type Appearance = { armor: 'Coat' | 'Leather'; weapon: 'Unarmed' | 'Sword' | 'Axe'; shield: 'None' | 'Shield' }
const ATTRIBUTES = Object.freeze({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
})
// Invested ranks start at zero. The old authored melee/Dodge rule values below
// are legacy combat fallbacks, never a source of free Character Point ranks.
const SKILL_BASELINE = Object.freeze({ points: Object.freeze(Array(16).fill(0) as number[]), technologyPoints: 0 })
const EQUIPMENT_LABELS = Object.freeze({
  sword: 'Sparring sword',
  axe: 'Sparring axe',
  leather: 'Sparring leather',
  shield: 'Sparring shield',
})
const PALETTE = [
  '#00000000',
  '#162c38',
  '#274653',
  '#365663',
  '#517582',
  '#7598a1',
  '#a6bec1',
  '#d5ddca',
  '#eab769',
  '#ba793e',
  '#78513d',
  '#443737',
  '#529ba4',
  '#78c4bc',
  '#326e80',
  '#eddfab',
  '#b85d62',
  '#783e4b',
  '#eb9690',
]
const RGBA = PALETTE.map(color => {
  const rgb = color.slice(1, 7)
  return [
    parseInt(rgb.slice(0, 2), 16),
    parseInt(rgb.slice(2, 4), 16),
    parseInt(rgb.slice(4, 6), 16),
    color.length === 9 ? parseInt(color.slice(7, 9), 16) : 255,
  ]
})

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer) {
  const name = Buffer.from(type)
  const result = Buffer.alloc(data.length + 12)
  result.writeUInt32BE(data.length)
  name.copy(result, 4)
  data.copy(result, 8)
  result.writeUInt32BE(crc32(Buffer.concat([name, data])), data.length + 8)
  return result
}

function image(width: number, height: number) {
  const pixels = new Uint8Array(width * height)
  const pixel = (x: number, y: number, color: number) => {
    x = Math.floor(x)
    y = Math.floor(y)
    if (x >= 0 && x < width && y >= 0 && y < height) pixels[y * width + x] = color
  }
  const rectangle = (x: number, y: number, w: number, h: number, color: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) pixel(xx, yy, color)
  }
  const ellipse = (cx: number, cy: number, rx: number, ry: number, color: number) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) pixel(x, y, color)
      }
    }
  }
  const polygon = (points: readonly (readonly [number, number])[], color: number) => {
    const minX = Math.floor(Math.min(...points.map(point => point[0])))
    const maxX = Math.ceil(Math.max(...points.map(point => point[0])))
    const minY = Math.floor(Math.min(...points.map(point => point[1])))
    const maxY = Math.ceil(Math.max(...points.map(point => point[1])))
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        let inside = false
        for (let a = 0, b = points.length - 1; a < points.length; b = a++) {
          const [ax, ay] = points[a],
            [bx, by] = points[b]
          if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
        }
        if (inside) pixel(x, y, color)
      }
  }
  const line = (x0: number, y0: number, x1: number, y1: number, color: number) => {
    const length = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
    for (let step = 0; step <= length; step++)
      pixel(Math.round(x0 + ((x1 - x0) * step) / length), Math.round(y0 + ((y1 - y0) * step) / length), color)
  }
  return { width, height, pixels, pixel, rectangle, ellipse, polygon, line }
}

function png(art: ReturnType<typeof image>) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(art.width)
  header.writeUInt32BE(art.height, 4)
  header[8] = 8
  header[9] = 6
  const rows = Buffer.alloc((art.width * 4 + 1) * art.height)
  for (let y = 0; y < art.height; y++)
    for (let x = 0; x < art.width; x++) {
      const color = RGBA[art.pixels[y * art.width + x]]
      for (let channel = 0; channel < 4; channel++) rows[y * (art.width * 4 + 1) + 1 + x * 4 + channel] = color[channel]
    }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function atlas(frames: number, width: number, height: number, center: readonly [number, number], key: string) {
  return {
    frames: Object.fromEntries(
      Array.from({ length: frames }, (_, index) => [
        `${key}/${index}`,
        {
          frame: { x: index * width, y: 0, w: width, h: height },
          center: { x: center[0], y: center[1] },
          sourceSize: { w: width, h: height },
          trimmed: false,
        },
      ]),
    ),
  }
}

/** Poses share a fixed footprint and hotspot. Their frames only visualize
 * authoritative state; neither the trigger frame nor a PNG can deal damage. */
function makeCombatActor(direction: string, animation: Animation, equipment: Appearance, hostile = false) {
  const frames = ANIMATIONS[animation],
    art = image(48 * frames, 76)
  const facing = direction.includes('East') ? 1 : direction.includes('West') ? -1 : 0
  for (let frame = 0; frame < frames; frame++) {
    const x = frame * 48,
      stride = animation === 'Walk' ? [0, 4, 0, -4][frame] : 0
    const collapse = animation === 'Death' || animation === 'Unconscious'
    const progress = collapse ? frame / (frames - 1) : 0
    const flinch = animation === 'Hit' ? [0, -4, 0][frame] : 0
    const strike = animation === 'Attack' ? [0, -3, 2, 10, 5, 0][frame] : 0
    art.ellipse(x + 24, 68, 18, 5, 1)
    if (collapse && frame === frames - 1) {
      // Prone silhouettes are distinct from conscious actors and from each
      // other; the final frame persists until the server changes life state.
      const corpse = animation === 'Death'
      art.ellipse(x + 25, 61, 18, 6, 1)
      art.polygon(
        [
          [x + 11, 55],
          [x + 34, 54],
          [x + 43, 64],
          [x + 14, 66],
        ],
        hostile ? 17 : equipment.armor === 'Leather' ? 10 : 14,
      )
      art.ellipse(x + (facing < 0 ? 38 : 9), 58, 7, 6, corpse ? 9 : 8)
      art.line(x + 17, 65, x + 32, 67, 10)
      if (corpse) {
        art.line(x + 8, 57, x + 12, 60, 11)
        art.line(x + 8, 60, x + 12, 57, 11)
      } else art.line(x + 8, 59, x + 12, 59, 10)
      if (equipment.weapon !== 'Unarmed') {
        art.line(x + 19, 70, x + 42, 68, 7)
        if (equipment.weapon === 'Axe') art.rectangle(x + 36, 64, 9, 6, 6)
      }
      if (equipment.shield === 'Shield') art.ellipse(x + 12, 67, 8, 3, 8)
      continue
    }
    const drop = Math.round(progress * 28),
      lean = Math.round(progress * 7) + flinch
    const bx = x + lean
    art.rectangle(x + 15 + stride, 56 + drop / 4, 8, 12 - drop / 4, 1)
    art.rectangle(x + 25 - stride, 56 + drop / 4, 8, 12 - drop / 4, 1)
    art.rectangle(x + 13 + stride, 65, 11, 4, 10)
    art.rectangle(x + 25 - stride, 65, 11, 4, 10)
    const leather = equipment.armor === 'Leather'
    const coat = hostile ? 16 : leather ? 9 : 14,
      shade = hostile ? 17 : leather ? 10 : 12
    art.polygon(
      [
        [bx + 12, 32 + drop],
        [bx + 32, 29 + drop],
        [x + 39, 55 + drop / 3],
        [x + 11, 59],
      ],
      coat,
    )
    art.polygon(
      [
        [bx + 23, 31 + drop],
        [bx + 32, 29 + drop],
        [x + 39, 55 + drop / 3],
        [x + 25, 57],
      ],
      shade,
    )
    art.line(bx + 24, 36 + drop, x + 25, 54, hostile ? 18 : 8)
    art.rectangle(x + 12, 50 + drop / 3, 24, 4, 10)
    art.rectangle(x + 23, 50 + drop / 3, 5, 4, 8)
    art.polygon(
      [
        [bx + 12, 33 + drop],
        [bx + 7, 41 + drop],
        [x + 9, 54],
        [x + 15, 53],
      ],
      shade,
    )
    const handX = Math.min(x + 45, Math.max(x + 3, bx + 38 + (facing || 1) * strike))
    const handY = 50 + drop / 3 - strike
    art.line(bx + 33, 34 + drop, handX - 2, handY - 3, coat)
    art.line(bx + 34, 35 + drop, handX, handY, coat)
    art.ellipse(handX, handY, 3, 4, 8)
    art.ellipse(bx + 24, 23 + drop, 9, 11, 8)
    art.ellipse(bx + 24, 16 + drop, 11, 4, 10)
    art.rectangle(bx + 15, 15 + drop, 18, 6, hostile ? 17 : 9)
    const faceX = bx + 24 + facing * 4
    if (!direction.startsWith('North')) {
      art.pixel(faceX - 3, 23 + drop, 1)
      art.pixel(faceX + 3, 23 + drop, 1)
      art.line(faceX - 2, 29 + drop, faceX + 2, 29 + drop, 10)
    } else art.rectangle(bx + 16, 20 + drop, 16, 7, 10)
    if (leather) {
      art.line(bx + 15, 34 + drop, x + 20, 48 + drop / 3, 8)
      art.rectangle(bx + 29, 36 + drop, 5, 8, 9)
    }
    if (equipment.weapon === 'Sword') {
      const tipX =
        animation === 'Attack' ? Math.min(x + 47, Math.max(x + 1, handX + (facing || 1) * strike)) : handX + 3
      art.line(handX, handY, tipX, Math.max(4, handY - 31 + strike * 2), 7)
      art.line(handX + 1, handY, tipX + 1, Math.max(4, handY - 31 + strike * 2), 15)
      art.rectangle(handX - 4, handY - 4, 8, 3, 8)
      art.line(handX, handY, handX, handY + 5, 10)
    } else if (equipment.weapon === 'Axe') {
      const topY = Math.max(3, handY - 34 + strike * 2)
      art.line(handX, handY + 6, handX + 1, topY, 9)
      art.line(handX + 1, handY + 6, handX + 2, topY, 8)
      art.polygon(
        [
          [handX + 1, topY + 1],
          [handX + 7, topY - 2],
          [handX + 7, topY + 12],
          [handX, topY + 9],
        ],
        7,
      )
    }
    if (equipment.shield === 'Shield') {
      art.ellipse(x + 9, 46 + drop / 3, 8, 13, 10)
      art.ellipse(x + 9, 46 + drop / 3, 6, 11, 8)
      art.line(x + 9, 36 + drop / 3, x + 9, 56 + drop / 3, 7)
      art.ellipse(x + 9, 46 + drop / 3, 2, 3, 15)
    }
    if (animation === 'Hit' && frame === 1) {
      art.line(x + 39, 25, x + 46, 21, 15)
      art.line(x + 41, 29, x + 47, 29, 15)
    }
  }
  return png(art)
}

function zip(entries: readonly (readonly [string, Buffer])[]) {
  const bodies = [],
    directory = []
  let offset = 0
  for (const [filename, bytes] of entries) {
    const name = Buffer.from(filename),
      compressed = zlib.deflateRawSync(bytes, { level: 9 })
    const checksum = crc32(bytes),
      local = Buffer.alloc(30),
      central = Buffer.alloc(46)
    local.writeUInt32LE(0x04034b50)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x800, 6)
    local.writeUInt16LE(8, 8)
    local.writeUInt16LE(0x21, 12)
    local.writeUInt32LE(checksum, 14)
    local.writeUInt32LE(compressed.length, 18)
    local.writeUInt32LE(bytes.length, 22)
    local.writeUInt16LE(name.length, 26)
    bodies.push(local, name, compressed)
    central.writeUInt32LE(0x02014b50)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x800, 8)
    central.writeUInt16LE(8, 10)
    central.writeUInt16LE(0x21, 14)
    central.writeUInt32LE(checksum, 16)
    central.writeUInt32LE(compressed.length, 20)
    central.writeUInt32LE(bytes.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt32LE(offset, 42)
    directory.push(central, name)
    offset += local.length + name.length + compressed.length
  }
  const index = Buffer.concat(directory),
    end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(index.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...bodies, index, end])
}

function buildFiles() {
  const files = new Map<string, Buffer>()
  const json = (name: string, data: unknown) => files.set(name, Buffer.from(`${JSON.stringify(data, null, 2)}\n`))
  // Reuse only owned geometry, the armory and existing movement appearances.
  for (const [name, bytes] of buildInventoryFiles()) {
    if (
      /^Gfx\/2D\/Critter\/Workshop\/Male\/(?:Coat|Leather)\/(?:None|Shield)\/(?:Unarmed|Sword|Axe)\/(?:Stand|Walk)\//.test(
        name,
      ) ||
      name.startsWith('Gfx/2D/Container/Workshop/Box/') ||
      name.startsWith('Gfx/2D/Tile/')
    )
      files.set(name, bytes)
  }
  const visual = (current: object) => ({ classes: { current }, render: { flags: [] } })
  const base = (type: string, prototype: number, flags: string[] = []) => ({
    type,
    prototype,
    flags,
    location: [0, 0],
    offset: [0, 0],
  })
  const critterVisual = {
    type: 'Critter',
    race: 'Workshop',
    gender: 'Male',
    armor: 'Coat',
    shield: 'None',
    weapon: 'Unarmed',
    animation: 'Stand',
    stage: 'South',
    frame: 0,
  }
  json('Prototypes/Pc/901001.json', {
    Base: base('Pc', 901001),
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Visual: visual(critterVisual),
  })
  json('Prototypes/Npc/901002.json', {
    Base: { ...base('Npc', 901002), descIndex: 9102 },
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Npc: { flags: [], waypoints: [] },
    Visual: visual({ ...critterVisual, race: 'CombatPartner' }),
  })
  json('Prototypes/Container/901003.json', {
    Base: { ...base('Container', 901003), descIndex: 9103 },
    Container: { flags: ['NeverLocked'], inventoryIndex: 0, inventorySource: 0, lockDifficulty: 0, keyId: 0 },
    Visual: visual({ type: 'Container', category: 'Workshop', name: 'Box', stage: 'North', frame: 0 }),
  })
  json('Prototypes/Scenery/901008.json', {
    Base: { ...base('Scenery', 901008, ['NoBlock']), descIndex: 9108 },
    Scenery: { flags: [] },
    Visual: visual({ type: 'Container', category: 'Workshop', name: 'Box', stage: 'North', frame: 0 }),
  })
  json(RECOVERY_STATION_ID, { Base: { prototype: 901008, location: RECOVERY_STATION_LOCATION } })
  json('rules/ScriptModule.json', {
    format: 'openarcanum-script-module',
    version: 1,
    manifest: 'scripts/manifest.json',
  })
  json('rules/ScriptBindings.json', {
    format: 'openarcanum-script-bindings',
    version: 1,
    objects: {
      [RECOVERY_STATION_ID]: { 1: { scriptId: RECOVERY_SCRIPT_ID, flags: 0, counters: [0, 0, 0, 0] } },
    },
  })
  for (const [prototype, description, type, weight] of [
    [901004, 9104, 'Weapon', 50],
    [901005, 9105, 'Weapon', 80],
    [901006, 9106, 'Armor', 100],
    [901007, 9107, 'Armor', 60],
  ] as const)
    json(`Prototypes/${type}/${prototype}.json`, {
      Base: { ...base(type, prototype, ['Inventory', 'NoBlock']), descIndex: description },
      Item: { flags: [], weight, worth: 0, invLocation: 0, magicTechComplexity: 0 },
      [type]: { flags: [] },
    })
  json(ACTOR_ID, {
    Base: { prototype: 901001, location: PLAYER_START },
    Critter: {
      inventory: [],
      inventoryIndex: 0,
      inventorySource: 0,
      progressionSupported: true,
      equipmentSupported: true,
      combatSupported: true,
    },
  })
  json('rules/Progression.json', {
    version: 2,
    actorId: ACTOR_ID,
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: { ...ATTRIBUTES } },
  })
  json('rules/CharacterSkills.json', {
    format: 'openarcanum-character-skills',
    version: 1,
    profile: 'original-skill-points-v1',
    actorId: ACTOR_ID,
    baseline: { points: [...SKILL_BASELINE.points], technologyPoints: SKILL_BASELINE.technologyPoints },
  })
  json('rules/Equipment.json', {
    format: 'openarcanum-equipment',
    version: 1,
    actorId: ACTOR_ID,
    baseArmorClass: 0,
    items: [
      {
        id: SWORD_ID,
        slots: ['weapon'],
        weapon: {
          subtype: 'Sword',
          minStrength: 8,
          twoHanded: false,
          fixedHandedness: false,
          damage: [2, 6],
          fatigue: [1, 4],
          speedFactor: 10,
        },
      },
      {
        id: AXE_ID,
        slots: ['weapon'],
        weapon: {
          subtype: 'Axe',
          minStrength: 12,
          twoHanded: true,
          fixedHandedness: true,
          damage: [4, 9],
          fatigue: [2, 5],
          speedFactor: 10,
        },
      },
      { id: ARMOR_ID, slots: ['torso'], armorClassAdjustment: 5, appearance: { armor: 'Leather', variant: 0 } },
      { id: SHIELD_ID, slots: ['shield'], armorClassAdjustment: 3 },
    ],
  })
  json(`${COMBAT_MAP}/Map.json`, { width: 1, height: 1, startLocation: PLAYER_START })
  const tiles = Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({})))
  for (let x = 1; x <= 12; x++)
    for (let y = 1; y <= 10; y++)
      tiles[x][y] = {
        type: 'Tile',
        start: { category: 'Workshop', version: (x + y) % 2 },
        end: { category: 'Workshop', version: 0 },
        stage: 'North',
        outdoor: true,
      }
  json(`${PREFIX}/Sector.json`, { tiles, lights: [], roof: [] })
  json(NPC_ID, {
    Base: { prototype: 901002, location: NPC_HOME },
    Critter: { combatSupported: true },
    Npc: { aiProfile: NPC_PROFILE, aiData: 0 },
  })
  const armoryItems = [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID]
  json(ARMORY_ID, {
    Base: { prototype: 901003, location: ARMORY_LOCATION },
    Container: { inventory: armoryItems.map((id, index) => ({ id, slot: index * 2 + 1 })), inventoryIndex: 4 },
  })
  armoryItems.forEach((id, index) =>
    json(id, {
      Base: { prototype: 901004 + index, location: ARMORY_LOCATION },
      Item: { parent: ARMORY_ID, invLocation: 20 + index },
    }),
  )
  json('rules/AiPackets.json', {
    format: 'openarcanum-ai-packets',
    version: 1,
    packets: [{ id: 0, canOpenDoors: true }],
  })
  json('rules/AiProfiles.json', {
    format: 'openarcanum-ai-profiles',
    version: 1,
    profiles: [
      {
        id: NPC_PROFILE,
        objectId: NPC_ID,
        home: NPC_HOME,
        waypoints: [NPC_HOME],
        stepGameMs: 4000,
        waypointWaitGameMs: 8000,
        thinkGameMs: 1000,
        leash: 12,
        switchMargin: 0.15,
        minCommitGameMs: 2000,
        combat: { targetId: '0', retreatAtHealthPercent: 35 },
        perception: {
          targetIds: ['0'],
          range: 3,
          senseGameMs: 1000,
          lastSeenGameMs: 96000,
          investigateWaitGameMs: 16000,
        },
      },
    ],
  })
  json('rules/Combat.json', {
    format: 'openarcanum-combat',
    version: 1,
    actorId: ACTOR_ID,
    seed: COMBAT_SEED,
    actors: [
      { id: '0', label: 'Workshop adventurer', side: 'player', meleeSkill: 12, dodgeSkill: 2, normalResistance: 0 },
      {
        id: NPC_ID,
        label: NPC_LABEL,
        side: 'hostile',
        meleeSkill: 8,
        dodgeSkill: 0,
        normalResistance: 0,
        staggerOnHit: true,
        armorClass: 0,
        attributes: { ...ATTRIBUTES },
        level: 1,
      },
    ],
    animations: ['Unarmed', 'Sword', 'Axe'].map(weapon => ({ weapon, frameCount: 6, actionFrame: 3 })),
    criticalEffects: {
      profile: 'owned-mundane',
      damage: [
        { chance: 10, percent: 200 },
        { chance: 30, percent: 100 },
        { chance: 60, percent: 50 },
      ],
      stunChance: 5,
      stunDurationMs: 8000,
      knockdownChance: 5,
      knockdownDurationMs: 8000,
      knockoutChance: 5,
    },
    encounters: [{ id: ENCOUNTER_ID, hostileIds: [NPC_ID], experiencePoints: EXPERIENCE_REWARD }],
  })
  json('mes/Description.json', {
    Description: Object.entries({
      9102: NPC_LABEL,
      9103: 'Sparring armory',
      9104: EQUIPMENT_LABELS.sword,
      9105: EQUIPMENT_LABELS.axe,
      9106: EQUIPMENT_LABELS.leather,
      9107: EQUIPMENT_LABELS.shield,
      9108: 'Workshop recovery station',
    }).map(([id, text]) => ({ id, text })),
  })
  const addPose = (race: string, equipment: Appearance, animation: Animation, hostile = false) => {
    const name = `Critter/${race}/Male/${equipment.armor}/${equipment.shield}/${equipment.weapon}/${animation}`
    json(`Gfx/2D/${name}/Meta.json`, {
      frameRate: animation === 'Walk' ? 5 : 8,
      animated: animation === 'Walk',
      triggerFrame: animation === 'Attack' ? 3 : 0,
      imageExtension: 'png',
    })
    for (const direction of DIRECTIONS) {
      files.set(`Gfx/2D/${name}/0/${direction}/Sprite.png`, makeCombatActor(direction, animation, equipment, hostile))
      json(
        `Gfx/2D/${name}/0/${direction}/Stage.json`,
        atlas(ANIMATIONS[animation], 48, 76, [24, 68], `${name}/0/${direction}`),
      )
    }
  }
  for (const armor of ['Coat', 'Leather'] as const)
    for (const weapon of ['Unarmed', 'Sword', 'Axe'] as const)
      for (const shield of ['None', 'Shield'] as const)
        for (const animation of ['Attack', 'Hit', 'Unconscious', 'Death'] as const)
          addPose('Workshop', { armor, weapon, shield }, animation)
  for (const animation of Object.keys(ANIMATIONS) as Animation[])
    addPose('CombatPartner', { armor: 'Coat', weapon: 'Unarmed', shield: 'None' }, animation, true)
  const sorted = [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  for (const [archive, prefix] of [
    ['Prototypes.zip', 'Prototypes/'],
    [`${COMBAT_MAP}.zip`, `${COMBAT_MAP}/`],
    ['Gfx.zip', 'Gfx/'],
  ])
    files.set(`archives/${archive}`, zip(sorted.filter(([name]) => name.startsWith(prefix))))
  return files
}

function manifest(files: Map<string, Buffer>) {
  return {
    format: 'openarcanum-owned-module',
    version: 1,
    id: 'combat-workshop',
    name: COMBAT_MAP,
    mapId: COMBAT_MAP,
    license: 'GPL-3.0-or-later',
    data: 'data',
    spawn: PLAYER_START,
    files: [...files.keys()].sort(),
  }
}

async function generate(directory = __dirname) {
  const files = buildFiles()
  for (const [name, bytes] of files) {
    const filename = path.join(directory, 'data', name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  await fs.mkdir(directory, { recursive: true })
  await fs.writeFile(path.join(directory, 'module.json'), `${JSON.stringify(manifest(files), null, 2)}\n`)
  return { directory, files: files.size, mapId: COMBAT_MAP }
}

module.exports = {
  buildFiles,
  manifest,
  generate,
  COMBAT_MAP,
  MAP_ID,
  ACTOR_ID,
  NPC_ID,
  NPC_PROFILE,
  NPC_LABEL,
  ARMORY_ID,
  SWORD_ID,
  AXE_ID,
  ARMOR_ID,
  SHIELD_ID,
  PLAYER_START,
  NPC_HOME,
  ARMORY_LOCATION,
  ENCOUNTER_ID,
  EXPERIENCE_REWARD,
  COMBAT_SEED,
  ATTRIBUTES,
  SKILL_BASELINE,
  DIRECTIONS,
  ANIMATIONS,
  EQUIPMENT_LABELS,
  RECOVERY_STATION_ID,
  RECOVERY_STATION_LOCATION,
  RECOVERY_SCRIPT_ID,
}
if (require.main === module)
  generate()
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => {
      console.error(error.message)
      process.exitCode = 1
    })
export type CombatGenerator = typeof generate
export type CombatFiles = ReturnType<typeof buildFiles>
