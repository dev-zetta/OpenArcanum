// SPDX-License-Identifier: GPL-3.0-or-later
// Generated owned ART metadata and the real source-resolved Sprite loader.
// This checks atlas hydration without a GPU or a retail-rendering claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { buildFiles } = require('../../../examples/inventory-workshop/generate.cts')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as Sprite} from './client/Sprite';
    export {default as Spritesheet} from './client/isometric/Spritesheet'; export {default as Projector} from './client/isometric/Projector';
    export {default as PIXI} from './client/libs/PIXI';
    export {nativeContainerTemplateDeclaration} from './server/authority/AuthorityNativeContainerPublication';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-workshop-pile-art.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function generated() {
  const files: Map<string, Buffer> = buildFiles(),
    json = (name: string) => JSON.parse(files.get(name)!.toString('utf8'))
  const descriptor = json('rules/OriginalContainerBirths.json'),
    artRef = descriptor.visualSources.arts[0]
  const art = formats.parseArt(files.get(artRef.file.path)!, artRef.sourceEntry),
    resource = 'Original/container/workshop_pile'
  return { files, json, art, resource, metadata: json(`Gfx/2D/${resource}/Meta.json`) }
}

test('generated workshop Container atlas metadata retains the exact owned ART flags, rotations, frames and palette slots', () => {
  const f = generated(),
    metadata = f.metadata
  // The resolved public visual requires these declarations; a generic legacy
  // PNG wrapper cannot stand in for metadata from the byte-backed source ART.
  assert.equal(metadata.sourceFlags, f.art.header.flags)
  assert.equal(metadata.stageCount, f.art.storedRotations)
  assert.equal(metadata.frameCount, f.art.header.framesPerRotation)
  assert.equal(metadata.frameRate, f.art.header.fps)
  assert.equal(metadata.paletteSlots?.join(','), f.art.palettes.map(row => row.slot).join(','))
  assert.equal(metadata.animated, false)
  assert.equal(metadata.imageExtension, 'png')
})

test('the generated public workshop Container hydrates through the real strict Sprite loader with its source atlas', async () => {
  const f = generated(),
    declaration = api.nativeContainerTemplateDeclaration(f.json('Prototypes/Container/3043.json'))
  const key = `${f.resource}/0/North`,
    stage = f.json(`Gfx/2D/${key}/Stage.json`),
    sourceFrame = f.art.frames[0]!
  const textureSource = new api.PIXI.TextureSource({ width: sourceFrame.width, height: sourceFrame.height })
  const sheet = new api.Spritesheet(textureSource, stage),
    parent = new api.PIXI.Container(),
    requests: string[] = []
  const scene = {
    isometric: { projector: new api.Projector({ width: 1280, height: 900 }, 0) },
    assetLoader: {
      getCachedAsset(id: string) {
        return id === key ? { spritesheet: sheet } : undefined
      },
      async loadJsonFile(filename: string) {
        requests.push(filename)
        assert.equal(filename, `Gfx/2D/${f.resource}/Meta.json`)
        return structuredClone(f.metadata)
      },
      async findDirs(filename: string) {
        assert.equal(filename, `Gfx/2D/${f.resource}/0`)
        return ['North']
      },
    },
  }
  const sprite = new api.Sprite(scene),
    previous = globalThis.AGate
  globalThis.AGate = { getDataPath: (value: string) => value } as NonNullable<typeof globalThis.AGate>
  try {
    const visual = declaration.document.Visual.classes.current
    assert.equal(visual.artIdentityVersion, 1)
    assert.equal(visual.rawId, 0x70000000)
    assert.equal(visual.palette, 0)
    await sprite.load(visual)
    sprite.addToScene(parent, 120, 360, 0, { x: 0, y: 0 })
    assert.equal(requests.length, 1)
    assert.equal(sprite.path, f.resource)
    assert.equal(sprite.variant, 0)
    assert.equal(sprite.frame, 0)
    assert.equal(sprite.totalFrames, f.art.header.framesPerRotation)
    assert.equal(sprite.loading, false)
    assert.equal(sprite.iso.parent === parent, true)
    assert.equal(sprite.iso.texture === sheet.getTextureByIndex(0), true)
    assert.equal(sprite.iso.anchor.x, sourceFrame.hotspot.x / sourceFrame.width)
    assert.equal(sprite.iso.anchor.y, sourceFrame.hotspot.y / sourceFrame.height)
    // Fixing the generated metadata must preserve the strict failure for a
    // later malformed source declaration; do not add a renderer-side fallback.
    delete f.metadata.sourceFlags
    await assert.rejects(sprite.load(visual), /requires valid sourceFlags/)
    assert.equal(sprite.iso.texture === sheet.getTextureByIndex(0), true)
  } finally {
    sprite.iso.destroy()
    parent.destroy()
    for (const [id, texture] of Object.entries(sheet.textures) as [string, { destroy(): void }][]) {
      api.PIXI.Cache.remove(id)
      texture.destroy()
    }
    textureSource.destroy()
    if (previous === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else globalThis.AGate = previous
  }
})
