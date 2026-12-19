// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine native-byte source world + filesystem AssetLoader/content capture.
// Synthetic ART motion is encoded before conversion/admission; no raw-word,
// offset, stat or pose injection. Both Walk/Run have eight original directions.
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { createOriginalOverlayCurrentWordWorld } =
  require('./original-overlay-current-word-world.cts') as import('./original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldFixtures
const { buildArtAtlases } =
  require('../../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../../asset-converter/lib/src/art/ArtAtlas.cjs')
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const resourceRoot = 'Critter/Human/Male/Underwear/None/Unarmed'
type AuthoredPcMotionFrames = readonly (readonly (readonly [number, number])[])[]
function art(fps: number, changed = 0, authoredMotions?: AuthoredPcMotionFrames): Buffer {
  const count = authoredMotions?.[0]?.length ?? 3,
    frames = count * 8,
    head = 132 + 1024,
    raw = Buffer.alloc(head + frames * 28 + frames * 4)
  raw.writeUInt32LE(2, 0)
  raw.writeUInt32LE(fps, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(1, 12)
  raw.writeInt32LE(count, 32)
  raw.writeUInt32LE(0x00112233, 132 + 17 * 4)
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < count; frame++) {
      const ordinal = rotation * count + frame,
        at = head + ordinal * 28
      raw.writeUInt32LE(2, at)
      raw.writeUInt32LE(2, at + 4)
      raw.writeUInt32LE(4, at + 8)
      raw.writeInt32LE(1, at + 12)
      raw.writeInt32LE(2, at + 16)
      const motion =
        authoredMotions?.[rotation]?.[frame] ??
        (
          [
            [0, -6],
            [10, -5],
            [10, 1],
            [10, 5],
            [0, 6],
            [-10, 5],
            [-10, -1],
            [-10, -5],
          ] as const
        )[rotation]!
      raw.writeInt32LE(motion[0] + (rotation === 7 && frame === 2 ? changed : 0), at + 20)
      raw.writeInt32LE(motion[1], at + 24)
      raw.fill(17, head + frames * 28 + ordinal * 4, head + frames * 28 + (ordinal + 1) * 4)
    }
  return raw
}
async function createOriginalPcMotionContentWorld(
  t: import('node:test').TestContext,
  api: any,
  worldOptions: import('./original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldOptions = {},
  authoredMotions?: AuthoredPcMotionFrames,
) {
  const changed = 0
  const f = await createOriginalOverlayCurrentWordWorld(t, api, { deferBackend: true, ...worldOptions }),
    root = path.resolve(__dirname, '../../../..'),
    parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'pc-motion-content-'))
  t.after(async () => {
    await fs.rm(directory, { recursive: true, force: true })
  })
  const prior = Reflect.get(globalThis, 'AGate')
  Reflect.set(globalThis, 'AGate', {
    getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)),
  })
  t.after(() => {
    if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', prior)
  })
  const loader = new api.AssetLoader()
  f.manager.gameEngine.assetLoader = loader
  const inputs = new api.MotionInputs({
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    resources: f.resources,
    currentAid: f.aid,
    social: f.social,
    catalog: f.source.value,
    campaign: f.campaign,
    progression: f.progression,
  })
  t.after(() => inputs.dispose())
  const files = new Map<string, Buffer>(),
    put = (name: string, raw: Uint8Array | string) => {
      const value = Buffer.from(raw)
      files.set(name, value)
      return { path: name, sha256: hash(value) }
    }
  const missing = Buffer.alloc(332),
    missingRef = { ...put('source/OriginalPcMotion/missing.dat', missing), sourceEntry: 'art/missing.dat' },
    clips: any = {}
  for (const [gait, fps, code] of [
    ['walk', 17, 'b'],
    ['run', 20, 'g'],
  ] as const) {
    const sourceEntry = `art/critter/hmm/hmmuwxa${code}.ART`,
      resource = `${resourceRoot}/${gait === 'walk' ? 'Walk' : 'Run'}`,
      raw = art(fps, gait === 'walk' ? changed : 0, authoredMotions),
      built = buildArtAtlases(raw, sourceEntry, resource)
    clips[gait] = {
      source: { ...put(`source/OriginalPcMotion/hmmuwxa${code}.ART`, raw), sourceEntry },
      meta: put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
      stages: built.sheets.map(sheet => ({
        rotation: directions.indexOf(sheet.direction),
        stage: put(`Gfx/2D/${resource}/0/${sheet.direction}/Stage.json`, JSON.stringify(sheet.stage)),
        texture: put(`Gfx/2D/${resource}/0/${sheet.direction}/Sprite.png`, sheet.png),
      })),
    }
  }
  const owner = f.lightContent.owners.find(
      (row: any) => row.kind === 'controlled-prototype' && row.prototypeId === 16086,
    ),
    document: any = {
      format: 'openarcanum-original-pc-motion',
      version: 1,
      profile: 'selected-source-pc16086-walk-run-content-v1',
      actorId: '16086.json',
      prototypeSha256: owner.envelope.prototype.sourceSha256,
      missingArt: missingRef,
      clips,
    }
  const write = async () => {
    put('rules/OriginalPcMotion.json', JSON.stringify(document))
    for (const [name, raw] of files) {
      const target = path.join(directory, name)
      await fs.mkdir(path.dirname(target), { recursive: true })
      await fs.writeFile(target, raw)
    }
  }
  await write()
  const capture = api.captureContentIdentity(loader, { dataPath: directory }),
    reader = api.captureOriginalPcMotionContentReader(capture, loader)
  t.after(() => reader.dispose())
  const options = {
    manager: f.manager,
    map: f.map,
    player: f.player,
    currentAid: f.aid,
    inputs,
    lightContent: f.lightContent,
    reader,
  }
  const load = (overrides: Record<string, unknown> = {}) =>
    api.loadOriginalPcMotionContent({ ...options, ...overrides })
  return { ...f, inputs, loader, capture, reader, options, directory, files, document, put, write, load }
}

export interface OriginalPcMotionContentWorldFixtures {
  createOriginalPcMotionContentWorld: typeof createOriginalPcMotionContentWorld
}
module.exports = { createOriginalPcMotionContentWorld }
