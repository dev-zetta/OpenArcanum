// SPDX-License-Identifier: GPL-3.0-or-later
import type SpriteType from '../dist-types/client/Sprite'
import type IsoSpriteType from '../dist-types/client/isometric/Sprite'
import type ProjectorType from '../dist-types/client/isometric/Projector'
import type SpritesheetType from '../dist-types/client/isometric/Spritesheet'
import type PixiType from '../dist-types/client/libs/PIXI'
import type SceneType from '../dist-types/client/Scene'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: {
  Sprite: typeof SpriteType
  IsoSprite: typeof IsoSpriteType
  Projector: typeof ProjectorType
  Spritesheet: typeof SpritesheetType
  PIXI: typeof PixiType
}
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {default as Sprite} from './client/Sprite'",
        "export {default as IsoSprite} from './client/isometric/Sprite'",
        "export {default as Projector} from './client/isometric/Projector'",
        "export {default as Spritesheet} from './client/isometric/Spritesheet'",
        "export {default as PIXI} from './client/libs/PIXI'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-sprite-placement-lifetime.ts',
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
const point = (sprite: IsoSpriteType) => [sprite.isoX, sprite.isoY, sprite.isoZ]
const screen = (sprite: IsoSpriteType) => [sprite.x, sprite.y]
const isometric = () => ({
  projector: new api.Projector({ width: 1280, height: 900 } as ConstructorParameters<typeof ProjectorType>[0], 0),
})

test('a real untextured IsoSprite has logical placement and bounds before any container attachment', () => {
  const iso = new api.IsoSprite(isometric() as ConstructorParameters<typeof IsoSpriteType>[0])
  try {
    assert.deepEqual(point(iso), [0, 0, 0])
    assert.equal(iso.parent, null)
    iso.isoX = 80
    iso.isoY = 120
    iso.isoZ = 7
    iso.postUpdate()
    assert.deepEqual(point(iso), [80, 120, 7])
    assert.deepEqual(screen(iso), [-40, 93])
    assert.equal(iso.parent, null)
    const bounds = iso.resetIsoBounds()
    assert.ok([bounds.x, bounds.y, bounds.z, bounds.widthX, bounds.widthY, bounds.height].every(Number.isFinite))
    iso.isoX = 120
    iso.postUpdate()
    assert.deepEqual(screen(iso), [0, 113])
  } finally {
    iso.destroy()
  }
})

function fixture(missing = false) {
  const source = new api.PIXI.TextureSource({ width: 12, height: 16 }),
    clip = 'Critter/Human/Female/CityDweller/None/Unarmed/Stand'
  const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
  const sheets = new Map(
    directions.map(direction => {
      const key = `${clip}/2/${direction}`
      return [
        key,
        new api.Spritesheet(source, {
          frames: { [`${key}/0`]: { frame: { x: 0, y: 0, w: 12, h: 16 }, center: { x: 2, y: 14 }, trimmed: false } },
        }),
      ] as const
    }),
  )
  let release!: () => void
  const gate = new Promise<void>(resolve => {
    release = resolve
  })
  const scene = {
    isometric: isometric(),
    assetLoader: {
      getCachedAsset(key: string) {
        return sheets.has(key) ? { spritesheet: sheets.get(key) } : undefined
      },
      async loadJsonFile() {
        await gate
        return missing
          ? null
          : {
              frameRate: 6,
              triggerFrame: 0,
              animated: false,
              paletteSlots: [2],
              stageCount: 8,
              frameCount: 1,
              sourceFlags: 0,
              imageExtension: 'png',
            }
      },
      async findDirs() {
        return directions
      },
    },
  }
  const sprite = new api.Sprite(scene as unknown as SceneType),
    container = new api.PIXI.Container()
  const visual = {
    type: 'Critter',
    artIdentityVersion: 1,
    race: 'Human',
    gender: 'Female',
    armor: 'CityDweller',
    shield: 'None',
    weapon: 'Unarmed',
    animation: 'Stand',
    stage: 'South',
    frame: 0,
    variant: 2,
  }
  const previous = globalThis.AGate
  globalThis.AGate = { getDataPath: (value: string) => value } as NonNullable<typeof globalThis.AGate>
  return {
    sprite,
    container,
    visual,
    release,
    texture: sheets.get(`${clip}/2/South`)!.getTextureByIndex(0),
    dispose() {
      sprite.iso.destroy()
      container.destroy()
      for (const sheet of sheets.values())
        for (const [key, texture] of Object.entries(sheet.textures)) {
          api.PIXI.Cache.remove(key)
          texture.destroy()
        }
      source.destroy()
      if (previous === undefined) Reflect.deleteProperty(globalThis, 'AGate')
      else globalThis.AGate = previous
    },
  }
}

test('a directly reparented real Sprite accepts authoritative placement during atlas load and retains it through later texture/normal attachment', async () => {
  const f = fixture(),
    loading = f.sprite.load(f.visual)
  try {
    // Client generated-NPC reconciliation can publish this instance and reparent
    // its IsoSprite while Scene.onNewEntity is still awaiting the source atlas.
    f.container.addChild(f.sprite.iso)
    f.sprite.setPosition(800, 1200)
    assert.equal(f.sprite.loading, true)
    assert.equal(f.sprite.iso.parent, f.container)
    assert.deepEqual(point(f.sprite.iso), [800, 1200, 0])
    assert.deepEqual(screen(f.sprite.iso), [-400, 1000])
    f.release()
    await loading
    assert.equal(f.sprite.loading, false)
    assert.equal(f.sprite.iso.texture, f.texture)
    assert.deepEqual(point(f.sprite.iso), [800, 1200, 0])
    assert.deepEqual(screen(f.sprite.iso), [-400, 1000])
    assert.deepEqual([f.sprite.iso.anchor.x, f.sprite.iso.anchor.y], [2 / 12, 14 / 16])
    f.sprite.addToScene(f.container, 800, 1200, 0, { x: 5, y: -3 })
    assert.deepEqual(point(f.sprite.iso), [800, 1200, 0])
    assert.deepEqual(screen(f.sprite.iso), [-395, 997])
    assert.equal(f.container.children.length, 1)
    f.sprite.setPosition(880, 1240)
    assert.deepEqual(point(f.sprite.iso), [880, 1240, 0])
    assert.deepEqual(screen(f.sprite.iso), [-355, 1057])
    assert.equal(f.sprite.iso.texture, f.texture)
    assert.ok([f.sprite.iso.getBounds().x, f.sprite.iso.getBounds().y].every(Number.isFinite))
  } finally {
    f.release()
    await loading.catch(() => {})
    f.dispose()
  }
})

test('early logical placement does not suppress a missing source atlas failure', async () => {
  const f = fixture(true),
    loading = f.sprite.load(f.visual)
  try {
    f.sprite.setPosition(40, 80)
    assert.deepEqual(point(f.sprite.iso), [40, 80, 0])
    const rejected = assert.rejects(loading, /Missing converted sprite: Gfx\/2D\/Critter/)
    f.release()
    await rejected
    assert.equal(f.sprite.loading, false)
    assert.equal(f.sprite.iso.parent, null)
    assert.deepEqual(point(f.sprite.iso), [40, 80, 0])
  } finally {
    f.release()
    await loading.catch(() => {})
    f.dispose()
  }
})
