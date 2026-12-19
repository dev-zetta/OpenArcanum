// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'

// All images originate in owned procedural generators. No retail artwork,
// portraits, background descriptions or converted output directories are read.
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const zlib = require('node:zlib') as typeof import('node:zlib')
const travel = require('../travel-workshop/generate.cts') as Record<string, unknown> & {
  buildFiles(): Map<string, Buffer>
  CAMP_MAP: string
  EXPEDITION_MAP: string
  MAP_IDS: readonly string[]
  ACTOR_ID: string
  PLAYER_START: readonly [number, number]
}
const { buildFiles: buildTravelFiles, CAMP_MAP, EXPEDITION_MAP, MAP_IDS, ACTOR_ID, PLAYER_START } = travel
const FRAME_WIDTH = 64,
  FRAME_HEIGHT = 88,
  HOTSPOT = [32, 80] as const
const RACES = ['Human', 'Dwarf', 'Elf', 'Half Elf', 'Gnome', 'Halfling', 'Half Orc', 'Half Ogre'] as const
const FEMALE_RACES = [0, 2, 3, 6] as const
const BODY_PROFILES = Object.freeze([
  { body: 'Human', artGender: 'Male', widthScale: 1, heightScale: 1, color: [234, 183, 105] },
  { body: 'Human', artGender: 'Female', widthScale: 0.8, heightScale: 1.02, color: [228, 158, 118] },
  { body: 'Dwarf', artGender: 'Male', widthScale: 1.12, heightScale: 0.72, color: [190, 138, 94] },
  { body: 'Elf', artGender: 'Male', widthScale: 0.78, heightScale: 1.1, color: [208, 204, 146] },
  { body: 'Gnome', artGender: 'Male', widthScale: 0.66, heightScale: 0.6, color: [211, 165, 115] },
  { body: 'HalfOgre', artGender: 'Male', widthScale: 1.28, heightScale: 1.12, color: [149, 175, 112] },
] as const)
type BodyProfile = (typeof BODY_PROFILES)[number]
const APPEARANCES = Object.freeze(
  RACES.flatMap((_, race) =>
    (FEMALE_RACES.includes(race as (typeof FEMALE_RACES)[number]) ? [0, 1] : [1]).map(gender => ({
      race,
      gender: gender as 0 | 1,
      body: gender === 0 ? 'Human' : ['Human', 'Dwarf', 'Elf', 'Elf', 'Gnome', 'Gnome', 'Human', 'HalfOgre'][race],
      artGender: gender === 0 ? ('Female' as const) : ('Male' as const),
      artIdentityVersion: 1 as const,
    })),
  ),
)
const PORTRAITS = Object.freeze(
  APPEARANCES.map(row => ({
    id: `Owned-${row.race}-${row.gender}`,
    label: `${RACES[row.race]} ${row.gender === 0 ? 'woman' : 'man'}`,
    race: row.race,
    gender: row.gender,
    path: `Portraits/Owned-${row.race}-${row.gender}.png`,
  })),
)

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type: string, bytes: Buffer) {
  const result = Buffer.alloc(bytes.length + 12)
  result.writeUInt32BE(bytes.length)
  result.write(type, 4)
  bytes.copy(result, 8)
  result.writeUInt32BE(crc32(result.subarray(4, bytes.length + 8)), bytes.length + 8)
  return result
}
function png(width: number, height: number, rgba: Uint8Array) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const rows = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) rows.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
function decodeOwnedPng(bytes: Buffer) {
  let width = 0,
    height = 0,
    offset = 8
  const compressed: Buffer[] = []
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset),
      type = bytes.toString('ascii', offset + 4, offset + 8),
      data = bytes.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = data.readUInt32BE()
      height = data.readUInt32BE(4)
      if (data[8] !== 8 || data[9] !== 6) throw new Error('Owned sprite must use RGBA8')
    }
    if (type === 'IDAT') compressed.push(data)
    offset += length + 12
  }
  const rows = zlib.inflateSync(Buffer.concat(compressed)),
    rgba = new Uint8Array(width * height * 4)
  if (rows.length !== (width * 4 + 1) * height) throw new Error('Invalid owned sprite length')
  for (let y = 0; y < height; y++) {
    if (rows[y * (width * 4 + 1)] !== 0) throw new Error('Owned sprite uses an unexpected PNG filter')
    rgba.set(rows.subarray(y * (width * 4 + 1) + 1, (y + 1) * (width * 4 + 1)), y * width * 4)
  }
  return { width, height, rgba }
}
/** Geometry changes the actual alpha silhouette, including every pose. The
 * same owned gear follows its body and remains inside the common frame. */
function bodySheet(source: ReturnType<typeof decodeOwnedPng>, frames: number, profile: BodyProfile) {
  const width = FRAME_WIDTH * frames,
    rgba = new Uint8Array(width * FRAME_HEIGHT * 4)
  for (let frame = 0; frame < frames; frame++)
    for (let y = 0; y < FRAME_HEIGHT; y++)
      for (let x = 0; x < FRAME_WIDTH; x++) {
        const sx = Math.round((x - HOTSPOT[0]) / profile.widthScale + 24),
          sy = Math.round((y - HOTSPOT[1]) / profile.heightScale + 68)
        if (sx < 0 || sx >= 48 || sy < 0 || sy >= 76) continue
        const from = (sy * source.width + frame * 48 + sx) * 4,
          to = (y * width + frame * FRAME_WIDTH + x) * 4
        rgba.set(source.rgba.subarray(from, from + 4), to)
        if (source.rgba[from] === 234 && source.rgba[from + 1] === 183 && source.rgba[from + 2] === 105)
          rgba.set(profile.color, to)
      }
  return png(width, FRAME_HEIGHT, rgba)
}
function portrait(race: number, gender: 0 | 1) {
  const width = 96,
    height = 96,
    rgba = new Uint8Array(width * height * 4)
  const skin = [
    [234, 183, 105],
    [190, 138, 94],
    [208, 204, 146],
    [217, 188, 133],
    [211, 165, 115],
    [217, 176, 133],
    [162, 181, 112],
    [149, 175, 112],
  ][race]
  const halfWidth = race === 7 ? 26 : race === 1 ? 24 : race === 2 || race === 3 ? 16 : 20
  const crown = gender === 0 ? 18 : 23,
    chin = race === 1 || race === 7 ? 68 : 64
  const pixel = (x: number, y: number, color: readonly number[]) => rgba.set([...color, 255], (y * width + x) * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      pixel(x, y, x < 3 || y < 3 || x >= 93 || y >= 93 ? [213, 192, 135] : [25 + race * 3, 44 + gender * 9, 57])
      if (((x - 48) / 42) ** 2 + ((y - 105) / 35) ** 2 <= 1) pixel(x, y, [50 + race * 7, 95, 115 + gender * 19])
      if (y >= crown && y < chin && ((x - 48) / halfWidth) ** 2 + ((y - 44) / 27) ** 2 <= 1) pixel(x, y, skin)
      if (gender === 0 && y >= 22 && y <= 69 && Math.abs(x - 48) >= halfWidth - 3 && Math.abs(x - 48) <= halfWidth + 4)
        pixel(x, y, [67, 45, 40])
      if (y >= 20 && y <= crown + 5 && Math.abs(x - 48) < halfWidth - 1) pixel(x, y, [67, 45, 40])
      if (y >= 42 && y <= 44 && (Math.abs(x - 40) <= 2 || Math.abs(x - 56) <= 2)) pixel(x, y, [23, 33, 37])
      if (y === 58 && x >= 42 && x <= 54) pixel(x, y, [110, 69, 58])
      if (race === 1 && y >= 58 && y <= 76 && Math.abs(x - 48) < 72 - y) pixel(x, y, [95, 58, 36])
      if ((race === 6 || race === 7) && y >= 54 && y <= 62 && (x === 39 || x === 57)) pixel(x, y, [235, 230, 200])
    }
  return png(width, height, rgba)
}
function zip(entries: readonly (readonly [string, Buffer])[]) {
  const bodies: Buffer[] = [],
    directory: Buffer[] = []
  let offset = 0
  for (const [filename, bytes] of entries) {
    const name = Buffer.from(filename),
      packed = zlib.deflateRawSync(bytes, { level: 9 }),
      crc = crc32(bytes)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(8, 8)
    local.writeUInt16LE(0x21, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(packed.length, 18)
    local.writeUInt32LE(bytes.length, 22)
    local.writeUInt16LE(name.length, 26)
    bodies.push(local, name, packed)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(8, 10)
    central.writeUInt16LE(0x21, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(packed.length, 20)
    central.writeUInt32LE(bytes.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt32LE(offset, 42)
    directory.push(central, name)
    offset += local.length + name.length + packed.length
  }
  const central = Buffer.concat(directory),
    end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(central.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...bodies, central, end])
}
function buildFiles() {
  const files = buildTravelFiles(),
    json = (name: string, value: unknown) => files.set(name, Buffer.from(`${JSON.stringify(value, null, 2)}\n`))
  const base = 'Gfx/2D/Critter/Workshop/Male/'
  const sources = [...files].filter(([name]) => name.startsWith(base))
  for (const profile of BODY_PROFILES)
    for (const [name, bytes] of sources) {
      const target = `Gfx/2D/Critter/${profile.body}/${profile.artGender}/${name.slice(base.length)}`
      if (name.endsWith('/Sprite.png')) {
        const source = decodeOwnedPng(bytes)
        files.set(target, bodySheet(source, source.width / 48, profile))
      } else if (name.endsWith('/Stage.json')) {
        const stage = JSON.parse(bytes.toString()),
          frames = Object.entries(stage.frames)
        json(target, {
          frames: Object.fromEntries(
            frames.map(([key, value], index) => {
              const old = value as { frame: { h: number } }
              if (old.frame.h !== 76) throw new Error('Unexpected owned body frame')
              return [
                key.replace('Critter/Workshop/Male/', `Critter/${profile.body}/${profile.artGender}/`),
                {
                  frame: { x: index * FRAME_WIDTH, y: 0, w: FRAME_WIDTH, h: FRAME_HEIGHT },
                  center: { x: HOTSPOT[0], y: HOTSPOT[1] },
                  sourceSize: { w: FRAME_WIDTH, h: FRAME_HEIGHT },
                  trimmed: false,
                },
              ]
            }),
          ),
        })
      } else files.set(target, Buffer.from(bytes))
    }
  for (const row of PORTRAITS) files.set(row.path, portrait(row.race, row.gender))
  json('rules/Creation.json', {
    format: 'openarcanum-character-creation',
    version: 1,
    actorId: ACTOR_ID,
    portraits: PORTRAITS,
    appearances: APPEARANCES,
  })
  json('rules/CharacterSkills.json', {
    format: 'openarcanum-character-skills',
    version: 1,
    profile: 'original-skill-points-v1',
    actorId: ACTOR_ID,
    baseline: { points: Array(16).fill(0), technologyPoints: 0 },
  })
  const combat = JSON.parse(files.get('rules/Combat.json')!.toString()) as {
    actorId: string
    actors: { id: string; side: string; meleeSkill: number; dodgeSkill: number }[]
  }
  const players = combat.actors.filter(row => row.side === 'player')
  if (combat.actorId !== ACTOR_ID || players.length !== 1 || players[0]!.id !== '0')
    throw new Error('Creation combat requires the retained controlled player')
  // Ranks start at zero. Current racial effects, governing attributes and
  // purchases come from progression when the real combat action resolves.
  json('rules/Combat.json', {
    ...combat,
    actors: combat.actors.map(row => (row === players[0] ? { ...row, meleeSkill: 0, dodgeSkill: 0 } : row)),
  })
  const entries = [...files]
    .filter(([name]) => name.startsWith('Gfx/'))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  files.set('archives/Gfx.zip', zip(entries))
  return files
}
function manifest(files: Map<string, Buffer>) {
  return {
    format: 'openarcanum-owned-module',
    version: 1,
    id: 'creation-workshop',
    name: 'Character creation workshop',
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
    const target = path.join(directory, 'data', name)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, bytes)
  }
  await fs.mkdir(directory, { recursive: true })
  await fs.writeFile(path.join(directory, 'module.json'), `${JSON.stringify(manifest(files), null, 2)}\n`)
  if (path.resolve(directory) !== path.resolve(__dirname))
    await fs.cp(path.join(__dirname, 'data/scripts'), path.join(directory, 'data/scripts'), { recursive: true })
  return {
    directory,
    files: files.size,
    mapId: CAMP_MAP,
    mapIds: [...MAP_IDS],
    appearances: APPEARANCES.length,
    bodyFamilies: BODY_PROFILES.length,
    portraits: PORTRAITS.length,
  }
}
module.exports = {
  ...travel,
  buildFiles,
  manifest,
  generate,
  FRAME_WIDTH,
  FRAME_HEIGHT,
  HOTSPOT,
  RACES,
  FEMALE_RACES,
  BODY_PROFILES,
  APPEARANCES,
  PORTRAITS,
}
if (require.main === module)
  generate()
    .then(result => console.log(JSON.stringify(result)))
    .catch(error => {
      console.error(error.message)
      process.exitCode = 1
    })
export type CreationGenerator = typeof generate
