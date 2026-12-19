// SPDX-License-Identifier: GPL-3.0-or-later
// Independent owned source bytes; importing this helper registers no tests,
// hydrates no Manager and writes no files.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { native, sparse } =
  require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
const { buildArtAtlases } =
  require('../../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../../asset-converter/lib/src/art/ArtAtlas.cjs')
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const MAPS = ['Owned light camp', 'Owned light annex'] as const
const PC_PROTO = 903001,
  NPC_PROTO = 903010,
  DOOR_PROTO = 903012,
  PC_PATH = '16086.json'
const NPC_GUID = '7C500001-1234-4567-89AB-123456789ABC',
  DOOR_GUID = '7C500002-1234-4567-89AB-123456789ABC'
const SECOND_DOOR_GUID = '7C500003-1234-4567-89AB-123456789ABC'
const wordArray = (values: readonly number[]) =>
  sparse(
    4,
    values.map((value, slot) => {
      const bytes = Buffer.alloc(4)
      bytes.writeUInt32LE(value >>> 0)
      return { slot, bytes }
    }),
  )
function ownedLightArt() {
  const width = 64,
    height = 32,
    count = 4,
    raw = Buffer.alloc(132 + 1024 + count * 28 + count * width * height)
  raw.writeUInt32LE(3)
  raw.writeInt32LE(8, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(1, 12)
  raw.writeInt32LE(count, 32)
  for (let index = 1; index < 256; index++) raw.writeUInt32LE(index * 0x10101, 132 + index * 4)
  for (let frame = 0; frame < count; frame++) {
    const at = 132 + 1024 + frame * 28
    raw.writeUInt32LE(width, at)
    raw.writeUInt32LE(height, at + 4)
    raw.writeUInt32LE(width * height, at + 8)
    raw.writeInt32LE(32, at + 12)
    raw.writeInt32LE(16, at + 16)
    raw.writeInt32LE([0, 1, -1, 0][frame]!, at + 20)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const d = Math.sqrt(((x - 31.5) / 32) ** 2 + ((y - 15.5) / 16) ** 2)
        raw[132 + 1024 + count * 28 + frame * width * height + y * width + x] = Math.max(
          0,
          Math.min(255, Math.floor((1 - d) * (220 - frame * 20))),
        )
      }
  }
  return raw
}
function rawSector(mapIndex: number) {
  const raw = Buffer.alloc(4 + 48 + 4096 * 4 + 4 + 4 + 4 + 12 + 24 + 4)
  raw.writeUInt32LE(1)
  raw.writeUInt32LE(7, 12)
  raw.writeUInt32LE(7, 16)
  raw.writeUInt32LE(0x90000000, 32)
  raw.set([96, 255, 96, 0], 36)
  raw.writeUInt32LE(0, 40)
  raw.writeInt32LE(-1, 44)
  const roof = 4 + 48 + 4096 * 4
  raw.writeUInt32LE(1, roof)
  raw.writeUInt32LE(0xaa0003, roof + 4)
  // Zero tile scripts, zero sector header, zero metadata and zero objects.
  // mapIndex deliberately does not alter raw source words; map identity binds
  // each independently declared supplier to a distinct modern loaded map.
  void mapIndex
  return raw
}
function createOriginalObjectLightsFixture(settings: { readonly twoMaps?: boolean } = {}) {
  const mapIds: readonly string[] = settings.twoMaps ? MAPS : [MAPS[0]],
    dataFiles = new Map<string, Buffer>()
  const put = (name: string, input: unknown) => {
    const bytes = input instanceof Uint8Array ? Buffer.from(input) : Buffer.from(JSON.stringify(input, null, 2) + '\n')
    dataFiles.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const visual = (current: object) => ({ classes: { current }, render: { flags: [] } })
  const critter = {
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
  const base = (type: string, prototype: number) => ({ type, prototype, flags: [], location: [0, 0], offset: [0, 0] })
  const pcDocument = {
    Base: base('Pc', PC_PROTO),
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Visual: visual(critter),
  }
  const npcDocument = {
    Base: base('Npc', NPC_PROTO),
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Npc: { flags: [], waypoints: [] },
    Visual: visual({ ...critter, race: 'WorkshopPatroller' }),
  }
  const doorDocument = {
    Base: base('Portal', DOOR_PROTO),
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
  }
  const inactive = {
    LIGHT_AID: -1,
    LIGHT_FLAGS: 0,
    LIGHT_COLOR: 0,
    OVERLAY_LIGHT_AID: wordArray([0xffffffff, 0xffffffff, 0xffffffff, 0xffffffff]),
    OVERLAY_LIGHT_FLAGS: wordArray([0, 0, 0, 0]),
    OVERLAY_LIGHT_COLOR: wordArray([0, 0, 0, 0]),
  }
  const pc = native('Pc', PC_PROTO, `owned/proto/${PC_PROTO}.pro`, 'prototype', {
    ...inactive,
    CURRENT_AID: 0x20000000,
    LIGHT_AID: 0x90000000 | 0,
    LIGHT_COLOR: 0xe06030,
    OVERLAY_LIGHT_AID: wordArray([0x90001000, 0x90002000, 0x90003000, 0x90000000]),
    OVERLAY_LIGHT_FLAGS: wordArray([0, 2, 8, 1]),
    OVERLAY_LIGHT_COLOR: wordArray([0x30c080, 0x202020, 0xa0a0e0, 0xffffff]),
  })
  const npc = native('Npc', NPC_PROTO, `owned/proto/${NPC_PROTO}.pro`, 'prototype', {
    ...inactive,
    CURRENT_AID: 0x20000000,
    LIGHT_AID: 0x90000000 | 0,
    LIGHT_COLOR: 0x80a0e0,
  })
  const door = native('Portal', DOOR_PROTO, `owned/proto/${DOOR_PROTO}.pro`, 'prototype', {
    ...inactive,
    CURRENT_AID: 0x30000000,
  })
  const prototypes = [
    [pc, pcDocument, `Prototypes/Pc/${PC_PROTO}.json`],
    [npc, npcDocument, `Prototypes/Npc/${NPC_PROTO}.json`],
    [door, doorDocument, `Prototypes/Portal/${DOOR_PROTO}.json`],
  ] as const
  const prototypeRows = prototypes.map(([source, document, filename]) => ({
    source: {
      ...put('source/lights/proto/' + source.record.prototype + '.pro', source.bytes),
      sourceEntry: source.record.sourceEntry,
    },
    converted: put(filename, document),
  }))
  const controlled = put(PC_PATH, {
    Base: { prototype: PC_PROTO, location: [3, 5] },
    Critter: {
      inventory: [],
      inventoryIndex: 0,
      inventorySource: 0,
      progressionSupported: true,
      equipmentSupported: true,
    },
  })
  const owners: any[] = [
    {
      mapId: mapIds[0],
      sourcePath: PC_PATH,
      kind: 'controlled-prototype',
      source: { kind: 'prototype', prototypeId: PC_PROTO },
      converted: controlled,
    },
  ]
  const sectors = mapIds.map((mapId, index) => {
    const source = {
      ...put('source/lights/maps/' + index + '/0.sec', rawSector(index)),
      sourceEntry: 'owned/maps/' + mapId + '/0.sec',
    }
    put(mapId + '/Map.json', {
      width: 1,
      height: 1,
      loadedSectorRegion: { x: 0, y: 0, width: 1, height: 1 },
      startLocation: [3, 5],
      lighting: { constant: true, indoor: [24, 24, 24], outdoor: [24, 24, 24] },
    })
    const tiles = Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({})))
    for (let x = 1; x <= 12; x++)
      for (let y = 1; y <= 10; y++)
        tiles[x]![y] = {
          type: 'Tile',
          start: { category: 'TravelCamp', version: (x + y) % 2 },
          end: { category: 'TravelCamp', version: 0 },
          stage: 'North',
          outdoor: true,
        }
    put(mapId + '/Sector/0/0/Sector.json', { tiles, lights: [], roofs: [] })
    return { mapId, source }
  })
  const addMobile = (
    mapId: string,
    type: 'Npc' | 'Portal',
    prototypeId: number,
    guid: string,
    location: readonly [number, number],
    extra: object = {},
  ) => {
    const sourceEntry = `owned/maps/${mapId}/${guid}.mob`,
      original = native(
        type,
        prototypeId,
        sourceEntry,
        'mobile',
        { LOCATION: { kind: 'int64', low: location[1], high: location[0] } },
        guid,
      )
    const sourcePath = `${mapId}/Sector/0/0/${type}/${guid}.json`
    const converted = put(sourcePath, { Base: { prototype: prototypeId, location }, ...extra })
    owners.push({
      mapId,
      sourcePath,
      kind: 'source',
      source: {
        kind: 'mobile',
        file: {
          ...put('source/lights/maps/' + mapIds.indexOf(mapId) + '/' + guid + '.mob', original.bytes),
          sourceEntry,
        },
      },
      converted,
    })
    return sourcePath
  }
  const npcId = addMobile(mapIds[0]!, 'Npc', NPC_PROTO, NPC_GUID, [9, 8], {
    Npc: { aiProfile: 'owned-light:patrol', aiData: 0 },
  })
  const doorId = addMobile(mapIds[0]!, 'Portal', DOOR_PROTO, DOOR_GUID, [6, 5])
  const secondDoorId = settings.twoMaps ? addMobile(mapIds[1]!, 'Portal', DOOR_PROTO, SECOND_DOOR_GUID, [6, 5]) : null
  const artBytes = ownedLightArt(),
    artSource = { ...put('source/lights/owned-mask.art', artBytes), sourceEntry: 'art/light/owned-mask.art' }
  const built = buildArtAtlases(artBytes, artSource.sourceEntry, 'Original/light/owned-mask'),
    sheet = built.sheets[0]!,
    prefix = 'Gfx/2D/Original/light/owned-mask'
  const art = {
    lightNames: {
      ...put('source/lights/light.mes', Buffer.from('{0}{owned-mask}\r\n')),
      sourceEntry: 'art/light/light.mes',
    },
    records: [
      {
        source: artSource,
        resourcePath: built.resourcePath,
        meta: put(prefix + '/Meta.json', built.meta),
        stages: [
          {
            rotation: 0,
            stage: put(prefix + '/0/North/Stage.json', sheet.stage),
            texture: put(prefix + '/0/North/Sprite.png', sheet.png),
          },
        ],
      },
    ],
  }
  const descriptor = {
    format: 'openarcanum-original-object-lights',
    version: 1,
    profile: 'native-object-light-fields-v1',
    prototypes: prototypeRows,
    sectors,
    owners,
    art,
  }
  put('rules/OriginalObjectLights.json', descriptor)
  put('rules/Progression.json', {
    version: 2,
    actorId: PC_PATH,
    profile: 'neutral-human',
    baseline: {
      experiencePoints: 0,
      level: 1,
      unspentPoints: 5,
      attributes: {
        strength: 8,
        dexterity: 8,
        constitution: 8,
        beauty: 8,
        intelligence: 8,
        perception: 8,
        willpower: 8,
        charisma: 8,
      },
    },
  })
  put('rules/Equipment.json', {
    format: 'openarcanum-equipment',
    version: 1,
    actorId: PC_PATH,
    baseArmorClass: 0,
    items: [],
  })
  put('rules/AiPackets.json', {
    format: 'openarcanum-ai-packets',
    version: 1,
    packets: [{ id: 0, canOpenDoors: true }],
  })
  put('rules/AiProfiles.json', {
    format: 'openarcanum-ai-profiles',
    version: 1,
    profiles: [
      {
        id: 'owned-light:patrol',
        objectId: npcId,
        home: [9, 8],
        waypoints: [
          [9, 8],
          [10, 8],
          [10, 9],
          [9, 9],
        ],
        stepGameMs: 4000,
        waypointWaitGameMs: 8000,
        thinkGameMs: 1000,
        leash: 4,
        switchMargin: 0.15,
        minCommitGameMs: 2000,
      },
    ],
  })
  if (settings.twoMaps)
    put('rules/Travel.json', {
      format: 'openarcanum-travel',
      version: 1,
      entryMapId: mapIds[0],
      maps: mapIds.map((id, index) => ({ id, mapListId: 5000 + index })),
      exits: [
        {
          id: 'owned-light:outbound',
          mapId: mapIds[0],
          location: [11, 5],
          destinationMapId: mapIds[1],
          destination: [2, 5],
          activation: 'tile',
          label: 'Light annex',
        },
        {
          id: 'owned-light:return',
          mapId: mapIds[1],
          location: [1, 5],
          destinationMapId: mapIds[0],
          destination: [10, 5],
          activation: 'tile',
          label: 'Light camp',
        },
      ],
    })
  const inputDescriptor = {
    ...descriptor,
    format: 'openarcanum-original-object-lights-inputs',
    art: {
      lightNames: art.lightNames,
      records: art.records.map(row => ({ source: row.source, resourcePath: row.resourcePath })),
    },
  }
  return {
    descriptor,
    inputDescriptor,
    dataFiles,
    mapIds,
    controlledSourcePath: PC_PATH,
    npcId,
    doorId,
    secondDoorId,
    artBytes,
    prototypes: { pc, npc, door },
    prototypeDocuments: { pc: pcDocument, npc: npcDocument, door: doorDocument },
    put,
    reader: {
      async readBytes(filename: string) {
        const bytes = dataFiles.get(filename)
        return bytes && Buffer.from(bytes)
      },
    },
  }
}
module.exports = { createOriginalObjectLightsFixture, MAPS, PC_PATH, NPC_GUID, DOOR_GUID, SECOND_DOOR_GUID }
export type OwnedOriginalObjectLightsFixtures = {
  createOriginalObjectLightsFixture: typeof createOriginalObjectLightsFixture
  MAPS: typeof MAPS
  PC_PATH: typeof PC_PATH
}
