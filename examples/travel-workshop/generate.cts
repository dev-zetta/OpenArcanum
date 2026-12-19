// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'

// This world contains only owned procedural artwork and readable rules. The
// existing owned generators are reused in memory, never their output folders.
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const zlib = require('node:zlib') as typeof import('node:zlib')
const { buildFiles: buildCombatFiles } = require('../combat-workshop/generate.cts') as {
  buildFiles: () => Map<string, Buffer>
}
const { buildFiles: buildInventoryFiles } = require('../inventory-workshop/generate.cts') as {
  buildFiles: () => Map<string, Buffer>
}
const { relocationSources, jumpSources } =
  require('./byte-source.cts') as import('./byte-source.cts').RelocationSourcesFixtures
const CAMP_MAP = 'Travel camp'
const EXPEDITION_MAP = 'Travel expedition'
const MAP_ID = CAMP_MAP
const MAP_IDS = [CAMP_MAP, EXPEDITION_MAP] as const
const CAMP_PREFIX = `${CAMP_MAP}/Sector/0/0`
const EXPEDITION_PREFIX = `${EXPEDITION_MAP}/Sector/0/0`
const ACTOR_ID = '16086.json'
const CAMP_EXIT_ID = 'travel:camp-to-expedition'
const RETURN_EXIT_ID = 'travel:expedition-to-camp'
const CAMP_JUMP_ID = 'original-jump:map-1-row-0'
const RETURN_JUMP_ID = 'original-jump:map-2-row-0'
const SAME_MAP_JUMP_ID = 'original-jump:map-1-row-1'
const CAMP_JUMP_LOCATION = [3, 1] as const
const CAMP_JUMP_DESTINATION = [3, 9] as const
const RETURN_JUMP_LOCATION = [3, 10] as const
const RETURN_JUMP_DESTINATION = [3, 2] as const
const SAME_MAP_JUMP_LOCATION = [1, 10] as const
const SAME_MAP_JUMP_DESTINATION = [12, 10] as const
const CAMP_EXIT_MARKER_ID = `${CAMP_PREFIX}/Scenery/owned-travel-outbound-sign.json`
const RETURN_EXIT_MARKER_ID = `${EXPEDITION_PREFIX}/Scenery/owned-travel-return-sign.json`
const WET_WAYSTONE_ID = `${CAMP_PREFIX}/Scenery/owned-relocation-wet.json`
const DRY_WAYSTONE_ID = `${CAMP_PREFIX}/Scenery/owned-relocation-dry.json`
const WET_ARRIVAL = [12, 10] as const
const DRY_ARRIVAL = [3, 5] as const
const CAMP_DOOR_ID = `${CAMP_PREFIX}/Portal/owned-travel-camp-door.json`
const SCRIPTED_DOOR_ID = `${CAMP_PREFIX}/Portal/owned-travel-scripted-door.json`
const EXPEDITION_DOOR_ID = `${EXPEDITION_PREFIX}/Portal/owned-travel-expedition-door.json`
const ARMORY_ID = `${CAMP_PREFIX}/Container/owned-travel-armory.json`
const STORAGE_ID = `${CAMP_PREFIX}/Container/owned-travel-storage.json`
const RELIC_BOX_ID = `${EXPEDITION_PREFIX}/Container/owned-travel-relic-box.json`
const RELIC_ID = `${EXPEDITION_PREFIX}/Generic/owned-travel-relic.json`
const RELIC_LABEL = 'Expedition relic'
const SWORD_ID = `${CAMP_PREFIX}/Weapon/owned-travel-sword.json`
const AXE_ID = `${CAMP_PREFIX}/Weapon/owned-travel-axe.json`
const ARMOR_ID = `${CAMP_PREFIX}/Armor/owned-travel-leather.json`
const SHIELD_ID = `${CAMP_PREFIX}/Armor/owned-travel-shield.json`
const PATROLLER_ID = `${CAMP_PREFIX}/Npc/owned-travel-patroller.mob.json`
const GUIDE_ID = `${CAMP_PREFIX}/Npc/owned-travel-guide.mob.json`
const HOSTILE_ID = `${EXPEDITION_PREFIX}/Npc/owned-travel-hostile.mob.json`
const NPC_ID = HOSTILE_ID
const NPC_LABEL = 'Expedition guardian'
const PATROLLER_PROFILE = 'travel:camp-patroller'
const HOSTILE_PROFILE = 'travel:expedition-guardian'
const ENCOUNTER_ID = 'travel:expedition-guardian'
const CONVERSATION_ID = 'travel-guide'
const QUEST_ID = 'expedition-relic'
const QUEST_TITLE = 'An expedition and a return'
const EXPERIENCE_REWARD = 100
const QUEST_EXPERIENCE_REWARD = 200
const PLAYER_START = [3, 5] as const
const CAMP_EXIT_LOCATION = [11, 5] as const
const EXPEDITION_START = [2, 5] as const
const RETURN_EXIT_LOCATION = [1, 5] as const
const CAMP_RETURN_LOCATION = [10, 5] as const
const ARMORY_LOCATION = [2, 3] as const
const STORAGE_LOCATION = [3, 8] as const
const GUIDE_LOCATION = [5, 8] as const
const HOSTILE_HOME = [9, 5] as const
const RELIC_BOX_LOCATION = [10, 3] as const
const PATROL_WAYPOINTS = [
  [10, 9],
  [11, 9],
  [11, 10],
  [10, 10],
] as const
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const ANIMATIONS = Object.freeze({ Stand: 1, Walk: 4, Attack: 6, Hit: 3, Unconscious: 4, Death: 5 })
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
const EQUIPMENT_LABELS = Object.freeze({
  sword: 'Expedition sword',
  axe: 'Expedition axe',
  leather: 'Expedition leather',
  shield: 'Expedition shield',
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

function makeFloors() {
  const art = image(78 * 4, 40)
  for (let index = 0; index < 4; index++) {
    const x = index * 78,
      outdoors = index >= 2,
      variant = index % 2
    art.polygon(
      [
        [x + 39, 0],
        [x + 78, 20],
        [x + 39, 40],
        [x, 20],
      ],
      outdoors ? (variant ? 10 : 9) : variant ? 4 : 3,
    )
    art.line(x + 39, 0, x + 77, 20, outdoors ? 8 : 6)
    art.line(x + 1, 20, x + 39, 0, outdoors ? 15 : 5)
    art.line(x + 1, 21, x + 38, 39, outdoors ? 11 : 2)
    art.line(x + 40, 39, x + 77, 21, outdoors ? 11 : 2)
    art.line(x + 20, 10, x + 57, 29, outdoors ? 10 : variant ? 5 : 4)
    art.line(x + 20, 29, x + 57, 10, outdoors ? 9 : variant ? 5 : 4)
    if (outdoors) {
      art.pixel(x + 36, 13, 8)
      art.pixel(x + 47, 26, 8)
      art.pixel(x + 24, 22, 11)
    }
  }
  return png(art)
}
function makeExitSign() {
  const art = image(40, 64)
  art.ellipse(20, 56, 18, 5, 1)
  art.rectangle(18, 23, 5, 34, 10)
  art.polygon(
    [
      [4, 12],
      [29, 12],
      [38, 22],
      [29, 32],
      [4, 32],
    ],
    8,
  )
  art.line(5, 13, 29, 13, 15)
  art.line(4, 31, 29, 31, 9)
  art.line(10, 22, 29, 22, 2)
  art.line(24, 17, 29, 22, 2)
  art.line(24, 27, 29, 22, 2)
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
  for (const [name, bytes] of buildCombatFiles()) {
    if (
      name.startsWith('Gfx/2D/Critter/Workshop/') ||
      name.startsWith('Gfx/2D/Critter/CombatPartner/') ||
      name.startsWith('Gfx/2D/Container/Workshop/Box/')
    )
      files.set(name, bytes)
  }
  for (const [name, bytes] of buildInventoryFiles()) {
    if (
      name.startsWith('Gfx/2D/Critter/WorkshopGuide/') ||
      name.startsWith('Gfx/2D/Critter/WorkshopPatroller/') ||
      name.startsWith('Gfx/2D/Portal/Door/Workshop/0/') ||
      name.startsWith('Gfx/2D/Item/Workshop/Base/0/Ground/')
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
  json('Prototypes/Pc/903001.json', {
    Base: base('Pc', 903001),
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Visual: visual(critterVisual),
  })
  json('Prototypes/Npc/903002.json', {
    Base: { ...base('Npc', 903002), descIndex: 9302 },
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Npc: { flags: [], waypoints: [] },
    Visual: visual({ ...critterVisual, race: 'CombatPartner' }),
  })
  json('Prototypes/Container/903003.json', {
    Base: base('Container', 903003),
    Container: { flags: ['NeverLocked'], inventoryIndex: 0, inventorySource: 0, lockDifficulty: 0, keyId: 0 },
    Visual: visual({ type: 'Container', category: 'Workshop', name: 'Box', stage: 'North', frame: 0 }),
  })
  for (const [prototype, description, type, weight] of [
    [903004, 9304, 'Weapon', 50],
    [903005, 9305, 'Weapon', 80],
    [903006, 9306, 'Armor', 100],
    [903007, 9307, 'Armor', 60],
  ] as const)
    json(`Prototypes/${type}/${prototype}.json`, {
      Base: { ...base(type, prototype, ['Inventory', 'NoBlock']), descIndex: description },
      Item: { flags: [], weight, worth: 0, invLocation: 0, magicTechComplexity: 0 },
      [type]: { flags: [] },
    })
  json('Prototypes/Scenery/903008.json', {
    Base: base('Scenery', 903008, ['NoBlock']),
    Scenery: { flags: [] },
    Visual: visual({ type: 'Scenery', category: 'Travel', name: 'Exit', stage: 'North', frame: 0 }),
  })
  json('Prototypes/Generic/903009.json', {
    Base: { ...base('Generic', 903009, ['Inventory', 'NoBlock']), descIndex: 9309 },
    Item: { flags: [], weight: 1, worth: 0, invLocation: 0, magicTechComplexity: 0, groundTransferSupported: true },
    Visual: visual({
      type: 'Item',
      category: 'Workshop',
      subcat: 'Base',
      number: 0,
      display: 'Ground',
      stage: 'North',
      frame: 0,
    }),
  })
  json('Prototypes/Npc/903010.json', {
    Base: base('Npc', 903010),
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Npc: { flags: [], waypoints: [] },
    Visual: visual({ ...critterVisual, race: 'WorkshopPatroller' }),
  })
  json('Prototypes/Npc/903011.json', {
    Base: base('Npc', 903011),
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Npc: { flags: [], waypoints: [], conversationSupported: true, conversationId: CONVERSATION_ID },
    Visual: visual({ ...critterVisual, race: 'WorkshopGuide' }),
  })
  json('Prototypes/Portal/903012.json', {
    Base: base('Portal', 903012),
    Portal: { flags: ['NeverLocked'], keyID: 0, lockDifficulty: 0 },
    Visual: visual({
      type: 'Portal',
      category: 'Door',
      name: 'Workshop',
      version: 0,
      side: 6,
      stage: 'North',
      frame: 0,
    }),
  })
  json('Prototypes/Scenery/903013.json', {
    Base: { ...base('Scenery', 903013, ['NoBlock']), descIndex: 9313 },
    Scenery: { flags: [] },
    Visual: visual({ type: 'Scenery', category: 'Travel', name: 'Exit', stage: 'North', frame: 0 }),
  })
  json(ACTOR_ID, {
    Base: { prototype: 903001, location: PLAYER_START },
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
  json('rules/Travel.json', {
    format: 'openarcanum-travel',
    version: 1,
    entryMapId: CAMP_MAP,
    maps: [
      { id: CAMP_MAP, mapListId: 5000 },
      { id: EXPEDITION_MAP, mapListId: 5001 },
    ],
    exits: [
      {
        id: CAMP_EXIT_ID,
        mapId: CAMP_MAP,
        location: CAMP_EXIT_LOCATION,
        destinationMapId: EXPEDITION_MAP,
        destination: EXPEDITION_START,
        activation: 'tile',
        label: 'Travel to expedition',
      },
      {
        id: RETURN_EXIT_ID,
        mapId: EXPEDITION_MAP,
        location: RETURN_EXIT_LOCATION,
        destinationMapId: CAMP_MAP,
        destination: CAMP_RETURN_LOCATION,
        activation: 'tile',
        label: 'Return to camp',
      },
    ],
  })
  for (const [mapId, prefix, spawn, category] of [
    [CAMP_MAP, CAMP_PREFIX, PLAYER_START, 'TravelCamp'],
    [EXPEDITION_MAP, EXPEDITION_PREFIX, EXPEDITION_START, 'TravelExpedition'],
  ] as const) {
    json(`${mapId}/Map.json`, { width: 1, height: 1, startLocation: spawn })
    const tiles = Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({})))
    for (let x = 1; x <= 12; x++)
      for (let y = 1; y <= 10; y++)
        tiles[x][y] = {
          type: 'Tile',
          start: { category, version: (x + y) % 2 },
          end: { category, version: 0 },
          stage: 'North',
          outdoor: true,
        }
    json(`${prefix}/Sector.json`, { tiles, lights: [], roof: [] })
  }
  json(CAMP_EXIT_MARKER_ID, { Base: { prototype: 903008, location: CAMP_EXIT_LOCATION } })
  json(RETURN_EXIT_MARKER_ID, { Base: { prototype: 903008, location: RETURN_EXIT_LOCATION } })
  json(WET_WAYSTONE_ID, { Base: { prototype: 903013, location: [3, 4], descIndex: 9314 } })
  json(DRY_WAYSTONE_ID, { Base: { prototype: 903013, location: [12, 9], descIndex: 9315 } })
  json(CAMP_DOOR_ID, { Base: { prototype: 903012, location: [6, 5] } })
  json(SCRIPTED_DOOR_ID, { Base: { prototype: 903012, location: [10, 6] } })
  json(EXPEDITION_DOOR_ID, { Base: { prototype: 903012, location: [6, 5] } })
  const armoryItems = [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID]
  json(ARMORY_ID, {
    Base: { prototype: 903003, location: ARMORY_LOCATION },
    Container: { inventory: armoryItems.map((id, index) => ({ id, slot: index * 2 + 1 })), inventoryIndex: 4 },
  })
  armoryItems.forEach((id, index) =>
    json(id, {
      Base: { prototype: 903004 + index, location: ARMORY_LOCATION },
      Item: { parent: ARMORY_ID, invLocation: 20 + index },
    }),
  )
  json(STORAGE_ID, {
    Base: { prototype: 903003, location: STORAGE_LOCATION },
    Container: { inventory: [], inventoryIndex: 0 },
  })
  json(RELIC_BOX_ID, {
    Base: { prototype: 903003, location: RELIC_BOX_LOCATION },
    Container: { inventory: [{ id: RELIC_ID, slot: 3 }], inventoryIndex: 1 },
  })
  json(RELIC_ID, {
    Base: { prototype: 903009, location: RELIC_BOX_LOCATION },
    Item: { parent: RELIC_BOX_ID, invLocation: 37 },
  })
  json(GUIDE_ID, { Base: { prototype: 903011, location: GUIDE_LOCATION } })
  json(PATROLLER_ID, {
    Base: { prototype: 903010, location: PATROL_WAYPOINTS[0] },
    Npc: { aiProfile: PATROLLER_PROFILE, aiData: 0 },
  })
  json(HOSTILE_ID, {
    Base: { prototype: 903002, location: HOSTILE_HOME },
    Critter: { combatSupported: true },
    Npc: { aiProfile: HOSTILE_PROFILE, aiData: 0 },
  })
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
        id: PATROLLER_PROFILE,
        objectId: PATROLLER_ID,
        home: PATROL_WAYPOINTS[0],
        waypoints: PATROL_WAYPOINTS,
        stepGameMs: 4000,
        waypointWaitGameMs: 8000,
        thinkGameMs: 1000,
        leash: 3,
        switchMargin: 0.15,
        minCommitGameMs: 2000,
        companion: { ownerId: '0', label: 'Camp patroller', followDistance: 2, commandRange: 32 },
      },
      {
        id: HOSTILE_PROFILE,
        objectId: HOSTILE_ID,
        home: HOSTILE_HOME,
        waypoints: [HOSTILE_HOME],
        stepGameMs: 4000,
        waypointWaitGameMs: 8000,
        thinkGameMs: 1000,
        leash: 12,
        switchMargin: 0.15,
        minCommitGameMs: 2000,
        combat: { targetId: '0' },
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
    seed: 0x41524341,
    actors: [
      { id: '0', label: 'Traveling adventurer', side: 'player', meleeSkill: 12, dodgeSkill: 2, normalResistance: 0 },
      {
        id: HOSTILE_ID,
        label: NPC_LABEL,
        side: 'hostile',
        meleeSkill: 8,
        dodgeSkill: 0,
        normalResistance: 0,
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
    encounters: [{ id: ENCOUNTER_ID, hostileIds: [HOSTILE_ID], experiencePoints: EXPERIENCE_REWARD }],
  })
  json('rules/Conversations.json', {
    version: 1,
    quests: [
      {
        id: QUEST_ID,
        title: QUEST_TITLE,
        rewardExperience: QUEST_EXPERIENCE_REWARD,
        activeText: 'Travel to the expedition, recover the relic and bring it back to the camp guide.',
        completedText: 'The relic returned to camp. It remains yours.',
      },
    ],
    conversations: [
      {
        id: CONVERSATION_ID,
        targetId: GUIDE_ID,
        label: 'Camp guide',
        questId: QUEST_ID,
        nodes: [
          {
            id: 'offer',
            text: 'Our expedition lost contact with a guardian. Recover its relic and bring it back to camp.',
            options: [
              { id: 'accept', text: 'I will return with the relic.', effect: 'start' },
              { id: 'leave', text: 'Later.', effect: 'close' },
            ],
          },
          {
            id: 'active',
            text: 'Have you brought the expedition relic back?',
            options: [
              {
                id: 'show',
                text: 'Here is the relic.',
                effect: 'complete',
                condition: { kind: 'held-item', itemId: RELIC_ID },
              },
              { id: 'leave', text: 'I am still looking.', effect: 'close' },
            ],
          },
          {
            id: 'completed',
            text: 'Your expedition is complete. Keep the relic as proof of your return.',
            options: [{ id: 'leave', text: 'Goodbye.', effect: 'close' }],
          },
        ],
      },
    ],
  })
  json('rules/ScriptModule.json', {
    format: 'openarcanum-script-module',
    version: 1,
    manifest: 'scripts/manifest.json',
  })
  json('rules/ScriptBindings.json', {
    format: 'openarcanum-script-bindings',
    version: 1,
    objects: {
      [SCRIPTED_DOOR_ID]: { 1: { scriptId: 'travel:door', flags: 0, counters: [0, 0, 0, 0] } },
      [WET_WAYSTONE_ID]: { 1: { scriptId: 'travel:relocation', flags: 0, counters: [0, 0, 0, 0] } },
      [DRY_WAYSTONE_ID]: { 1: { scriptId: 'travel:relocation', flags: 0, counters: [0, 0, 0, 0] } },
    },
  })
  json('mes/Description.json', {
    Description: Object.entries({
      9302: NPC_LABEL,
      9304: EQUIPMENT_LABELS.sword,
      9305: EQUIPMENT_LABELS.axe,
      9306: EQUIPMENT_LABELS.leather,
      9307: EQUIPMENT_LABELS.shield,
      9309: RELIC_LABEL,
      9313: 'Relocation waystone',
      9314: 'Wet clearing waystone',
      9315: 'Dry camp waystone',
    }).map(([id, text]) => ({ id, text })),
  })
  const relocation = relocationSources(MAP_IDS)
  for (const [name, bytes] of relocation.files) files.set(name, bytes)
  json('rules/OriginalPositionTerrain.json', relocation.terrain)
  json('rules/OriginalTownmaps.json', relocation.townmaps)
  const jumps = jumpSources(MAP_IDS)
  for (const [name, bytes] of jumps.files) files.set(name, bytes)
  json('rules/OriginalJumpPoints.json', jumps.jumpPoints)
  files.set('Gfx/2D/Tile/tiles.png', makeFloors())
  json('Gfx/2D/Tile/tiles.json', {
    frames: Object.fromEntries(
      [0, 1, 2, 3].map(index => [
        `Tile/${index < 2 ? 'TravelCamp/TravelCamp' : 'TravelExpedition/TravelExpedition'}/${index % 2}/0/0/North/Sprite.gif`,
        { frame: { x: index * 78, y: 0, w: 78, h: 40 }, center: { x: 39, y: 39 }, trimmed: false },
      ]),
    ),
  })
  json('Gfx/2D/Scenery/Travel/Exit/Meta.json', { frameRate: 1, animated: false, imageExtension: 'png' })
  files.set('Gfx/2D/Scenery/Travel/Exit/0/North/Sprite.png', makeExitSign())
  json('Gfx/2D/Scenery/Travel/Exit/0/North/Stage.json', atlas(1, 40, 64, [20, 56], 'Scenery/Travel/Exit/0/North'))
  const sorted = [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  for (const [archive, prefix] of [
    ['Prototypes.zip', 'Prototypes/'],
    [`${CAMP_MAP}.zip`, `${CAMP_MAP}/`],
    [`${EXPEDITION_MAP}.zip`, `${EXPEDITION_MAP}/`],
    ['Gfx.zip', 'Gfx/'],
  ])
    files.set(`archives/${archive}`, zip(sorted.filter(([name]) => name.startsWith(prefix))))
  return files
}
function manifest(files: Map<string, Buffer>) {
  return {
    format: 'openarcanum-owned-module',
    version: 1,
    id: 'travel-workshop',
    name: 'Travel workshop',
    mapId: CAMP_MAP,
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
  if (path.resolve(directory) !== path.resolve(__dirname))
    await fs.cp(path.join(__dirname, 'data/scripts'), path.join(directory, 'data/scripts'), { recursive: true })
  return { directory, files: files.size, mapId: CAMP_MAP, mapIds: [...MAP_IDS] }
}
module.exports = {
  buildFiles,
  manifest,
  generate,
  CAMP_MAP,
  EXPEDITION_MAP,
  MAP_ID,
  MAP_IDS,
  ACTOR_ID,
  CAMP_EXIT_ID,
  RETURN_EXIT_ID,
  CAMP_EXIT_MARKER_ID,
  RETURN_EXIT_MARKER_ID,
  CAMP_DOOR_ID,
  SCRIPTED_DOOR_ID,
  EXPEDITION_DOOR_ID,
  CAMP_JUMP_ID,
  RETURN_JUMP_ID,
  SAME_MAP_JUMP_ID,
  CAMP_JUMP_LOCATION,
  CAMP_JUMP_DESTINATION,
  RETURN_JUMP_LOCATION,
  RETURN_JUMP_DESTINATION,
  SAME_MAP_JUMP_LOCATION,
  SAME_MAP_JUMP_DESTINATION,
  WET_WAYSTONE_ID,
  DRY_WAYSTONE_ID,
  WET_ARRIVAL,
  DRY_ARRIVAL,
  ARMORY_ID,
  STORAGE_ID,
  RELIC_BOX_ID,
  RELIC_ID,
  RELIC_LABEL,
  SWORD_ID,
  AXE_ID,
  ARMOR_ID,
  SHIELD_ID,
  PATROLLER_ID,
  GUIDE_ID,
  HOSTILE_ID,
  NPC_ID,
  NPC_LABEL,
  PATROLLER_PROFILE,
  HOSTILE_PROFILE,
  ENCOUNTER_ID,
  CONVERSATION_ID,
  QUEST_ID,
  QUEST_TITLE,
  EXPERIENCE_REWARD,
  QUEST_EXPERIENCE_REWARD,
  PLAYER_START,
  CAMP_EXIT_LOCATION,
  EXPEDITION_START,
  RETURN_EXIT_LOCATION,
  CAMP_RETURN_LOCATION,
  ARMORY_LOCATION,
  STORAGE_LOCATION,
  GUIDE_LOCATION,
  HOSTILE_HOME,
  RELIC_BOX_LOCATION,
  PATROL_WAYPOINTS,
  DIRECTIONS,
  ANIMATIONS,
  ATTRIBUTES,
  EQUIPMENT_LABELS,
}
if (require.main === module)
  generate()
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => {
      console.error(error.message)
      process.exitCode = 1
    })
export type TravelGenerator = typeof generate
export type TravelFiles = ReturnType<typeof buildFiles>
