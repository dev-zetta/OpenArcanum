// SPDX-License-Identifier: GPL-3.0-or-later
// Real Sprite/Pixi and owned atlas suppliers; no Source or GPU authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export {warmOriginalPlayerCombatClips} from './client/OriginalPlayerCombatArtwork'",
          "export {snapshotVisual} from './client/SpriteVisual'",
          "export {default as Sprite} from './client/Sprite'",
          "export {default as AssetLoader} from './shared/assets/AssetLoader'",
          "export {default as Spritesheet} from './client/isometric/Spritesheet'",
          "export * as PIXI from 'pixi.js'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-player-combat-artwork.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function deferred() {
  let resolve!: () => void, reject!: (error: Error) => void
  const promise = new Promise<void>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
async function until(predicate: () => boolean) {
  for (let i = 0; i < 50 && !predicate(); i++) await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(predicate(), true)
}
async function fixture(t: import('node:test').TestContext) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'AGate'),
    loader = new api.AssetLoader(),
    scene = {
      isometric: {},
      assetLoader: loader,
      loadAsset: (key: string, type: string, options: Record<string, unknown>) =>
        loader.loadAsset({ key, type, ...options }),
    },
    visual: any = {
      type: 'Critter',
      race: 'Human',
      gender: 'Male',
      armor: 'Underwear',
      shield: 'None',
      weapon: 'Unarmed',
      animation: 'Stand',
      stage: 'South',
      frame: 0,
      palette: 0,
    },
    directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'],
    requests: string[] = [],
    sources: any[] = [],
    textures: any[] = [],
    keys: string[] = [],
    loads: any[] = [],
    gates = new Set<ReturnType<typeof deferred>>()
  let held: { animation: string; gate: ReturnType<typeof deferred> } | undefined,
    active = true
  Object.defineProperty(globalThis, 'AGate', {
    configurable: true,
    value: { getDataPath: (p: string) => p, Const: { Sprite: { DefaultExt: 'png' } } },
  })
  const frameCount = (animation: string, combat = true) =>
    animation === 'Stand' ? (combat ? 5 : 1) : animation === 'Attack' ? 9 : 7
  loader.loadJsonFile = async (file: string) => {
    const animation = file.split('/').at(-2)!
    requests.push(animation)
    if (held?.animation === animation) {
      const item = held
      held = undefined
      await item.gate.promise
      gates.delete(item.gate)
    }
    const frames = frameCount(animation, file.includes('/Default/'))
    return {
      frameRate: 6,
      triggerFrame: 0,
      animated: frames > 1,
      imageExtension: 'png',
      paletteSlots: [0],
      stageCount: 8,
      sourceFlags: 0,
    }
  }
  loader.findDirs = async (file: string) => directions.map(direction => file + '/' + direction)
  loader.loadAsset = async (descriptor: any) => {
    const key = descriptor.key,
      animation = key.split('/').at(-3)!,
      frames = frameCount(animation, key.includes('/Default/')),
      source = new api.PIXI.TextureSource({ width: frames * 4, height: 4 }),
      entries: Record<string, unknown> = {}
    sources.push(source)
    for (let frame = 0; frame < frames; frame++)
      entries[key + '/' + frame] = { frame: { x: frame * 4, y: 0, w: 4, h: 4 }, trimmed: false }
    const sheet = new api.Spritesheet(source, { frames: entries })
    textures.push(...Object.values(sheet.textures))
    keys.push(...Object.keys(entries))
    const loaded = { ...descriptor, spritesheet: sheet }
    loader.loadedAssets.set(key, loaded)
    return loaded
  }
  const shown = new api.Sprite(scene)
  await shown.load(visual)
  const shownTexture = shown.iso.texture,
    sourceVisual = api.snapshotVisual(visual),
    shownPath = shown.path,
    originalLoad = api.Sprite.prototype.load
  api.Sprite.prototype.load = function (this: any, ...args: any[]) {
    loads.push(this)
    return Reflect.apply(originalLoad, this, args)
  }
  const warm = () => api.warmOriginalPlayerCombatClips(shown, visual, () => active),
    unchanged = () => {
      assert.deepEqual(api.snapshotVisual(visual), sourceVisual)
      assert.equal(shown.iso.texture === shownTexture, true)
      assert.equal(shown.path, shownPath)
      assert.equal(shown.iso.destroyed, false)
      assert.equal(
        loads.every(sprite => sprite.iso.destroyed),
        true,
      )
    }
  t.after(() => {
    for (const gate of gates) gate.resolve()
    api.Sprite.prototype.load = originalLoad
    if (!shown.iso.destroyed) shown.iso.destroy()
    loader.loadedAssets.clear()
    loader.pendingAssets.clear()
    for (const texture of textures) texture.destroy(false)
    for (const source of sources) source.destroy()
    for (const key of keys) api.PIXI.Cache.remove(key)
    if (prior) Object.defineProperty(globalThis, 'AGate', prior)
    else Reflect.deleteProperty(globalThis, 'AGate')
  })
  return {
    shown,
    visual,
    loader,
    directions,
    requests,
    loads,
    warm,
    unchanged,
    retire() {
      active = false
    },
    hold(animation: string) {
      const gate = deferred()
      gates.add(gate)
      held = { animation, gate }
      return gate
    },
  }
}

test('warm-up acquires all three eight-direction combat clips without replacing shown artwork or selectors', async t => {
  const f = await fixture(t)
  assert.equal(await f.warm(), true)
  f.unchanged()
  for (const animation of ['Stand', 'Attack', 'AttackLow'])
    for (const direction of f.directions)
      assert.equal(
        f.loader.loadedAssets.has('Critter/Human/Male/Underwear/None/Default/' + animation + '/0/' + direction),
        true,
      )
  assert.deepEqual(f.requests.slice(-3), ['Stand', 'Attack', 'AttackLow'])
})

test('a delayed warm-up stops at a retired context and never starts a later clip', async t => {
  const f = await fixture(t),
    gate = f.hold('Attack'),
    task = f.warm()
  await until(() => f.requests.includes('Attack'))
  f.retire()
  gate.resolve()
  assert.equal(await task, false)
  assert.equal(f.requests.includes('AttackLow'), false)
  f.unchanged()
})

test('failed acquisition keeps shown artwork intact and supports a real retry', async t => {
  const f = await fixture(t),
    gate = f.hold('Attack'),
    fault = new Error('Owned metadata failure'),
    task = f.warm()
  await until(() => f.requests.includes('Attack'))
  gate.reject(fault)
  await assert.rejects(task, error => error === fault)
  f.unchanged()
  assert.equal(await f.warm(), true)
  f.unchanged()
})

test('incomplete directions fail before readiness and dispose temporary playback', async t => {
  const f = await fixture(t)
  f.directions.pop()
  await assert.rejects(f.warm(), /complete eight-direction clips/)
  f.unchanged()
})

test('changed selectors during acquisition cannot prepare an obsolete appearance', async t => {
  const f = await fixture(t),
    gate = f.hold('Attack'),
    task = f.warm()
  await until(() => f.requests.includes('Attack'))
  f.visual.armor = 'Villager'
  gate.resolve()
  assert.equal(await task, false)
  assert.equal(f.requests.includes('AttackLow'), false)
  f.visual.armor = 'Underwear'
  f.unchanged()
})
