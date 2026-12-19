// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'

// This isolated owned fixture uses procedural artwork and readable JSON only.
// Player, floor and door assets are copied in memory from our owned inventory
// generator; no retail file or existing generated output is read or modified.
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const zlib = require('node:zlib') as typeof import('node:zlib')
const { buildFiles: buildInventoryFiles } = require('../inventory-workshop/generate.cts') as {
  buildFiles: () => Map<string, Buffer>
}

const MAP_ID = 'Perception workshop'
const PREFIX = `${MAP_ID}/Sector/0/0`
const SENTINEL_ID = `${PREFIX}/Npc/owned-perception-sentinel.json`
const DOOR_ID = `${PREFIX}/Portal/owned-perception-door.json`
const SENTINEL_PROFILE = 'perception:sentinel'
const SENTINEL_LABEL = 'Workshop sentinel'
const PLAYER_START = [4, 5] as const
const SENTINEL_HOME = [9, 5] as const
const HIDE_LOCATION = [2, 8] as const
const WALL_LOCATIONS = [
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 6],
  [6, 7],
  [6, 8],
  [3, 6],
  [3, 7],
  [3, 8],
] as const
const WALL_IDS = WALL_LOCATIONS.map(([x, y]) => `${PREFIX}/Wall/owned-perception-wall-${x}-${y}.json`)
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const PALETTE = [
  '#00000000',
  '#171c28',
  '#2b303d',
  '#3f4756',
  '#586170',
  '#89919c',
  '#b2b9bd',
  '#e5dbc1',
  '#e1b777',
  '#a47744',
  '#553b3a',
  '#30242d',
  '#86404b',
  '#b75b62',
  '#653341',
  '#f9e6a6',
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

function makeSentinel(direction: string, walking: boolean) {
  const frames = walking ? 4 : 1
  const art = image(48 * frames, 76)
  for (let frame = 0; frame < frames; frame++) {
    const x = frame * 48,
      stride = walking ? [0, 4, 0, -4][frame] : 0
    art.ellipse(x + 24, 68, 18, 5, 1)
    art.rectangle(x + 15 + stride, 56, 8, 12, 1)
    art.rectangle(x + 25 - stride, 56, 8, 12, 1)
    art.rectangle(x + 13 + stride, 65, 11, 4, 10)
    art.rectangle(x + 25 - stride, 65, 11, 4, 10)
    art.polygon(
      [
        [x + 12, 32],
        [x + 32, 29],
        [x + 39, 55],
        [x + 11, 59],
      ],
      13,
    )
    art.polygon(
      [
        [x + 23, 31],
        [x + 32, 29],
        [x + 39, 55],
        [x + 25, 57],
      ],
      12,
    )
    art.line(x + 24, 36, x + 25, 54, 15)
    art.rectangle(x + 12, 50, 24, 4, 10)
    art.rectangle(x + 23, 50, 5, 4, 8)
    art.polygon(
      [
        [x + 12, 33],
        [x + 7, 41],
        [x + 9, 54],
        [x + 15, 53],
      ],
      12,
    )
    art.polygon(
      [
        [x + 33, 32],
        [x + 41, 40],
        [x + 39, 53],
        [x + 33, 53],
      ],
      13,
    )
    art.ellipse(x + 24, 23, 9, 11, 8)
    art.ellipse(x + 24, 16, 11, 4, 10)
    art.rectangle(x + 15, 15, 18, 6, 3)
    const faceX = x + 24 + (direction.includes('East') ? 4 : direction.includes('West') ? -4 : 0)
    if (!direction.startsWith('North')) {
      art.pixel(faceX - 3, 23, 1)
      art.pixel(faceX + 3, 23, 1)
      art.line(faceX - 2, 29, faceX + 2, 29, 10)
    } else art.rectangle(x + 16, 20, 16, 7, 10)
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

function makeWall() {
  const art = image(80, 104)
  art.ellipse(40, 92, 37, 10, 1)
  art.polygon(
    [
      [3, 17],
      [40, 0],
      [77, 17],
      [40, 36],
    ],
    6,
  )
  art.polygon(
    [
      [3, 17],
      [40, 36],
      [40, 98],
      [3, 80],
    ],
    4,
  )
  art.polygon(
    [
      [40, 36],
      [77, 17],
      [77, 80],
      [40, 98],
    ],
    3,
  )
  for (const y of [32, 48, 64]) {
    art.line(4, y, 40, y + 18, 2)
    art.line(40, y + 18, 76, y, 1)
  }
  for (const [x, y] of [
    [20, 26],
    [57, 26],
    [20, 58],
    [57, 58],
  ]) {
    art.line(x, y, x, y + 15, 2)
  }
  art.line(3, 17, 40, 36, 7)
  art.line(40, 36, 77, 17, 5)
  art.line(40, 36, 40, 97, 5)
  return png(art)
}

function buildFiles() {
  const files = new Map<string, Buffer>()
  const json = (name: string, data: unknown) => files.set(name, Buffer.from(`${JSON.stringify(data, null, 2)}\n`))
  for (const [name, bytes] of buildInventoryFiles()) {
    // This fixture needs only the bare player's two movement poses. Keep the
    // inventory workshop's optional gear and equipment catalog isolated there.
    if (
      /^Gfx\/2D\/Critter\/Workshop\/Male\/Coat\/None\/Unarmed\/(?:Stand|Walk)\//.test(name) ||
      name.startsWith('Gfx/2D/Portal/Door/Workshop/0/') ||
      name.startsWith('Gfx/2D/Tile/')
    )
      files.set(name, bytes)
  }
  const visual = (current: object) => ({ classes: { current }, render: { flags: [] } })
  const base = (type: string, prototype: number) => ({ type, prototype, flags: [], location: [0, 0], offset: [0, 0] })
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
  json('Prototypes/Pc/900101.json', {
    Base: base('Pc', 900101),
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Visual: visual(critterVisual),
  })
  json('Prototypes/Portal/900102.json', {
    Base: base('Portal', 900102),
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
  json('Prototypes/Npc/900103.json', {
    Base: base('Npc', 900103),
    Critter: { flags: [], inventoryIndex: 0, inventorySource: 0 },
    Npc: { flags: [], waypoints: [] },
    Visual: visual({ ...critterVisual, race: 'PerceptionSentinel' }),
  })
  json('Prototypes/Wall/900104.json', {
    Base: base('Wall', 900104),
    Wall: {},
    Visual: visual({
      type: 'Wall',
      category: 'Perception',
      part: 'Panel',
      side: 0,
      version: 0,
      stage: 'North',
      frame: 0,
    }),
  })
  json('16086.json', {
    Base: { prototype: 900101, location: PLAYER_START },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
  })
  json(`${MAP_ID}/Map.json`, { width: 1, height: 1, startLocation: PLAYER_START })
  const tiles = Array.from({ length: 64 }, () => Array.from({ length: 64 }, () => ({})))
  for (let x = 1; x <= 12; x++)
    for (let y = 1; y <= 10; y++) {
      tiles[x][y] = {
        type: 'Tile',
        start: { category: 'Workshop', version: (x + y) % 2 },
        end: { category: 'Workshop', version: 0 },
        stage: 'North',
        outdoor: true,
      }
    }
  json(`${PREFIX}/Sector.json`, { tiles, lights: [], roof: [] })
  json(DOOR_ID, { Base: { prototype: 900102, location: [6, 5] } })
  json(SENTINEL_ID, {
    Base: { prototype: 900103, location: SENTINEL_HOME },
    Npc: { aiProfile: SENTINEL_PROFILE, aiData: 0 },
  })
  for (let index = 0; index < WALL_IDS.length; index++) {
    json(WALL_IDS[index], { Base: { prototype: 900104, location: WALL_LOCATIONS[index] } })
  }
  // This one-packet sample is authored here; retail packet tables remain private.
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
        id: SENTINEL_PROFILE,
        objectId: SENTINEL_ID,
        home: SENTINEL_HOME,
        waypoints: [SENTINEL_HOME],
        stepGameMs: 16000,
        waypointWaitGameMs: 8000,
        thinkGameMs: 1000,
        leash: 12,
        switchMargin: 0.15,
        minCommitGameMs: 2000,
        companion: { ownerId: '0', label: SENTINEL_LABEL, followDistance: 2, commandRange: 32 },
        perception: {
          targetIds: ['0'],
          range: 8,
          senseGameMs: 1000,
          lastSeenGameMs: 96000,
          investigateWaitGameMs: 16000,
        },
      },
    ],
  })
  const wallName = 'Wall/Perception/Panel/0/0'
  json(`Gfx/2D/${wallName}/Meta.json`, { frameRate: 1, animated: false, imageExtension: 'png' })
  files.set(`Gfx/2D/${wallName}/0/North/Sprite.png`, makeWall())
  json(`Gfx/2D/${wallName}/0/North/Stage.json`, atlas(1, 80, 104, [40, 92], `${wallName}/0/North`))
  for (const animation of ['Stand', 'Walk']) {
    const name = `Critter/PerceptionSentinel/Male/Coat/None/Unarmed/${animation}`
    json(`Gfx/2D/${name}/Meta.json`, { frameRate: 5, animated: animation === 'Walk', imageExtension: 'png' })
    for (const direction of DIRECTIONS) {
      files.set(`Gfx/2D/${name}/0/${direction}/Sprite.png`, makeSentinel(direction, animation === 'Walk'))
      json(
        `Gfx/2D/${name}/0/${direction}/Stage.json`,
        atlas(animation === 'Walk' ? 4 : 1, 48, 76, [24, 68], `${name}/0/${direction}`),
      )
    }
  }
  const sorted = [...files].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  for (const [archive, prefix] of [
    ['Prototypes.zip', 'Prototypes/'],
    [`${MAP_ID}.zip`, `${MAP_ID}/`],
    ['Gfx.zip', 'Gfx/'],
  ]) {
    files.set(`archives/${archive}`, zip(sorted.filter(([name]) => name.startsWith(prefix))))
  }
  return files
}

function manifest(files: Map<string, Buffer>) {
  return {
    format: 'openarcanum-owned-module',
    version: 1,
    id: 'perception-workshop',
    name: MAP_ID,
    mapId: MAP_ID,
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
  return { directory, files: files.size, mapId: MAP_ID }
}

module.exports = {
  buildFiles,
  manifest,
  generate,
  MAP_ID,
  SENTINEL_ID,
  DOOR_ID,
  SENTINEL_PROFILE,
  SENTINEL_LABEL,
  WALL_IDS,
  WALL_LOCATIONS,
  PLAYER_START,
  SENTINEL_HOME,
  HIDE_LOCATION,
  DIRECTIONS,
}
if (require.main === module)
  generate()
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => {
      console.error(error.message)
      process.exitCode = 1
    })

export type PerceptionGenerator = typeof generate
export type PerceptionFiles = ReturnType<typeof buildFiles>
