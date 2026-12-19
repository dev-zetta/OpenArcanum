import type Sprite from '../dist-types/client/Sprite'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: {
  Sprite: typeof Sprite
  PIXI: typeof import('pixi.js')
  Spritesheet: typeof import('../dist-types/client/isometric/Spritesheet').default
  spriteAnimationMetadata: typeof import('../dist-types/client/SpriteAnimation').spriteAnimationMetadata
}
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: `export {default as Sprite} from './client/Sprite';
    export {default as PIXI} from './client/libs/PIXI'; export {default as Spritesheet} from './client/isometric/Spritesheet';
    export {spriteAnimationMetadata} from './client/SpriteAnimation';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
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
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function fixture(
  t: import('node:test').TestContext,
  options: { count?: number; metadata?: object; type?: string; loose?: boolean } = {},
) {
  const prefix = `sprite-timing-${Math.random()}`,
    source = new api.PIXI.TextureSource({ width: 16, height: 1 }),
    sheets = new Map<string, InstanceType<typeof api.Spritesheet>>()
  const visual = {
    type: options.type ?? 'Critter',
    race: 'Human',
    gender: 'Male',
    armor: prefix,
    shield: 'None',
    weapon: 'Unarmed',
    animation: 'Attack',
    stage: 'North',
    category: prefix,
    name: options.type === 'Roof' ? prefix : 'Door',
  }
  const metadata: Record<string, object | Promise<object>> = {
    Attack: options.metadata ?? { frameRate: 14, triggerFrame: 7 },
  }
  const directory = (animation: string) =>
    visual.type === 'Portal'
      ? `Portal/${prefix}/Door/undefined`
      : visual.type === 'Roof'
        ? `Roof/${prefix}`
        : `Critter/Human/Male/${prefix}/None/Unarmed/${animation}`
  function add(animation: string, count: number, meta: object | Promise<object>, palette = 0) {
    metadata[animation] = meta
    for (const direction of ['North', 'East']) {
      const key = `${directory(animation)}/${palette}/${direction}`,
        frames = {}
      for (let index = 0; index < count; index++)
        frames[`${key}/${index}`] = { frame: { x: index, y: 0, w: 1, h: 1 }, trimmed: false }
      const previous = sheets.get(key)
      if (previous)
        for (const [oldKey, texture] of Object.entries(previous.textures)) {
          api.PIXI.Cache.remove(oldKey)
          texture.destroy()
        }
      sheets.set(key, new api.Spritesheet(source, { frames }))
    }
  }
  add('Attack', options.count ?? 10, metadata.Attack)
  if (!['Portal', 'Roof'].includes(visual.type)) add('Stand', 1, { frameRate: 5, animated: false })
  const directoryReads: string[] = []
  const scene = {
    isometric: {},
    assetLoader: {
      loadJsonFile: async (filename: string) =>
        metadata[Object.keys(metadata).find(name => filename.includes(`/${name}/`)) ?? 'Attack'],
      findDirs: async (directory: string) => {
        directoryReads.push(directory)
        return options.loose
          ? [`${directory}/North`, `${directory}/East`]
          : new Map([
              ['North', {}],
              ['East', {}],
            ])
      },
      getCachedAsset: (key: string) => (sheets.has(key) ? { spritesheet: sheets.get(key) } : undefined),
    },
  }
  const previous = globalThis.AGate
  globalThis.AGate = { getDataPath: value => value } as NonNullable<typeof globalThis.AGate>
  const sprite = new api.Sprite(scene as never)
  t.after(() => {
    sprite.iso.destroy()
    for (const sheet of sheets.values())
      for (const [key, texture] of Object.entries(sheet.textures)) {
        api.PIXI.Cache.remove(key)
        texture.destroy()
      }
    source.destroy()
    if (previous === undefined) delete globalThis.AGate
    else globalThis.AGate = previous
  })
  return {
    sprite,
    visual,
    metadata,
    add,
    sheets,
    directoryReads,
    texture: (animation: string, frame: number, direction = 'North', palette = 0) =>
      sheets.get(`${directory(animation)}/${palette}/${direction}`).getTextureByIndex(frame),
  }
}

test('sprite metadata validates numbers while retaining original out-of-range action declarations and owned defaults', () => {
  assert.deepEqual(api.spriteAnimationMetadata({ frameRate: 14, triggerFrame: 7 }, 10), {
    frameRate: 14,
    triggerFrame: 7,
    animated: false,
  })
  assert.deepEqual(api.spriteAnimationMetadata({ frameRate: 5, animated: true }, 2), {
    frameRate: 5,
    triggerFrame: null,
    animated: true,
  })
  assert.deepEqual(api.spriteAnimationMetadata({ frameRate: 0, triggerFrame: 7 }, 7), {
    frameRate: 0,
    triggerFrame: 7,
    animated: false,
  })
  for (const value of [
    null,
    { frameRate: NaN },
    { frameRate: -1 },
    { frameRate: 1.5 },
    { frameRate: 2 ** 32 },
    { frameRate: 8, animated: 'yes' },
    { frameRate: 8, triggerFrame: -1 },
    { frameRate: 8, triggerFrame: 1.5 },
    { frameRate: 8, triggerFrame: Infinity },
  ]) {
    assert.throws(() => api.spriteAnimationMetadata(value, 10), /sprite/)
  }
  assert.throws(() => api.spriteAnimationMetadata({ frameRate: 8 }, 0), /frame count/)
})

test('the original action frame fires after presentation commits and a skipped one-shot clamps to its last frame', async t => {
  const f = fixture(t)
  await f.sprite.load(f.visual)
  const seen = []
  f.sprite.onTriggerFrame = () => seen.push({ frame: f.sprite.frame, texture: f.sprite.iso.texture })
  f.sprite.update(499)
  assert.equal(f.sprite.frame, 6)
  assert.deepEqual(seen, [])
  f.sprite.update(1)
  assert.equal(f.sprite.frame, 7)
  assert.deepEqual(seen, [{ frame: 7, texture: f.texture('Attack', 7) }])
  f.sprite.update(5000)
  assert.equal(f.sprite.frame, 9)
  assert.equal(seen.length, 1)
  f.sprite.update(5000)
  assert.equal(f.sprite.frame, 9)
  assert.equal(seen.length, 1)
  assert.equal(f.sprite.triggerFrame, 7)
})

test('looping action boundaries survive identical endpoint frames, wrapping and many skipped cycles with bounded delivery', async t => {
  const f = fixture(t, { metadata: { frameRate: 10, triggerFrame: 7, animated: true } })
  await f.sprite.load(f.visual)
  let events = 0
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(1000)
  assert.equal(f.sprite.frame, 0)
  assert.equal(events, 1, 'a full cycle can end on the same displayed frame')
  f.sprite.update(1000000000)
  assert.equal(f.sprite.frame, 0)
  assert.equal(events, 2, 'many crossed cycles coalesce into one update notification')
  f.sprite.update(600)
  assert.equal(f.sprite.frame, 6)
  assert.equal(events, 2)
  f.sprite.update(200)
  assert.equal(f.sprite.frame, 8)
  assert.equal(events, 3)
  f.sprite.update(300)
  assert.equal(f.sprite.frame, 1)
  assert.equal(events, 3)
  f.sprite.update(600)
  assert.equal(f.sprite.frame, 7)
  assert.equal(events, 4)
})

test('action frame zero starts on the first positive playback update and never fires during load, pause or seek', async t => {
  const f = fixture(t, { metadata: { frameRate: 10, triggerFrame: 0, animated: true } })
  let events = 0
  await f.sprite.load(f.visual)
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(0)
  f.sprite.update(100, 0)
  f.sprite.setFrame(0)
  assert.equal(events, 0)
  f.sprite.update(100)
  assert.equal(events, 1)
  assert.equal(f.sprite.frame, 1)
  f.sprite.update(900)
  assert.equal(events, 2)
  assert.equal(f.sprite.frame, 0)
  f.sprite.setFrame(5)
  f.sprite.setFrame(0)
  assert.equal(events, 2)
  f.sprite.update(100)
  assert.equal(events, 2, 'an explicit seek does not replay the initial action')
  await f.sprite.change({ ...f.visual, animation: 'Stand' })
  f.sprite.update(1000000)
  assert.equal(events, 2)
  assert.equal(f.sprite.triggerFrame, null)
})

test('one-frame and two-frame artwork have explicit action timing without requiring three frames', async t => {
  const f = fixture(t, { count: 1, metadata: { frameRate: 10, triggerFrame: 0 } })
  await f.sprite.load(f.visual)
  let events = 0
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(100)
  f.sprite.update(1000)
  assert.equal(events, 1)
  assert.equal(f.sprite.frame, 0)
  f.add('Attack', 2, { frameRate: 10, triggerFrame: 1, animated: true })
  await f.sprite.load(f.visual)
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(100)
  assert.equal(events, 2)
  assert.equal(f.sprite.frame, 1)
  f.sprite.update(100)
  assert.equal(events, 2)
  assert.equal(f.sprite.frame, 0)
  f.sprite.update(100)
  assert.equal(events, 3)
})

test('same-frame authority repaint retains fractional timing and direction setters synchronize the shared visual', async t => {
  const f = fixture(t, { metadata: { frameRate: 10, triggerFrame: 1, animated: true } })
  await f.sprite.load(f.visual)
  let events = 0
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(50)
  f.sprite.setFrame(f.sprite.frame)
  f.sprite.update(50)
  assert.equal(f.sprite.frame, 1)
  assert.equal(events, 1)
  f.sprite.stage = 'East'
  assert.equal(f.visual.stage, 'East')
  f.sprite.setFrame(f.sprite.frame)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 1, 'East'))
  f.sprite.update(100)
  assert.equal(f.sprite.frame, 2)
  assert.equal(events, 1)
  f.sprite.setFrame(5)
  f.sprite.update(100)
  assert.equal(f.sprite.frame, 6)
  assert.throws(() => f.sprite.setFrame(10), /Invalid sprite frame/)
  assert.equal(f.sprite.frame, 6)
})

test('invalid advances do not mutate clock/frame or emit callbacks and zero speed preserves fractional progress', async t => {
  const f = fixture(t, { metadata: { frameRate: 10, triggerFrame: 7, animated: true } })
  await f.sprite.load(f.visual)
  let events = 0
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(50)
  const before = { elapsed: f.sprite.totalElapsed, frame: f.sprite.frame, texture: f.sprite.iso.texture }
  for (const [elapsed, speed] of [
    [-1, 1],
    [NaN, 1],
    [Infinity, 1],
    [1, -1],
    [1, NaN],
    [Number.MAX_VALUE, 1],
  ]) {
    assert.throws(() => f.sprite.update(elapsed, speed), /animation/)
    assert.deepEqual({ elapsed: f.sprite.totalElapsed, frame: f.sprite.frame, texture: f.sprite.iso.texture }, before)
  }
  f.sprite.update(1000, 0)
  assert.deepEqual({ elapsed: f.sprite.totalElapsed, frame: f.sprite.frame, texture: f.sprite.iso.texture }, before)
  f.sprite.update(50)
  assert.equal(f.sprite.frame, 1)
  assert.equal(events, 0)
})

test('legitimate original action-frame sentinels do not reject artwork or wrap into an invented callback', async t => {
  const f = fixture(t, { count: 7, metadata: { frameRate: 10, triggerFrame: 7, animated: true } })
  await f.sprite.load(f.visual)
  let events = 0
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(10000)
  assert.equal(f.sprite.triggerFrame, 7)
  assert.equal(events, 0)
  assert.ok(f.sprite.frame < 7)
})

test('replacement assets commit atomically, reset their own clock and preserve the complete prior presentation on failure', async t => {
  const f = fixture(t, { metadata: { frameRate: 10, triggerFrame: 7, animated: true } })
  await f.sprite.load(f.visual)
  f.sprite.update(750)
  const old = {
    frame: f.sprite.frame,
    path: f.sprite.path,
    texture: f.sprite.iso.texture,
    elapsed: f.sprite.totalElapsed,
  }
  let resolveStand
  f.metadata.Stand = new Promise(resolve => {
    resolveStand = resolve
  })
  const pending = f.sprite.change({ ...f.visual, animation: 'Stand' })
  f.sprite.update(10000)
  assert.deepEqual(
    { frame: f.sprite.frame, path: f.sprite.path, texture: f.sprite.iso.texture, elapsed: f.sprite.totalElapsed },
    old,
  )
  resolveStand({ frameRate: 5, animated: false })
  await pending
  assert.equal(f.sprite.frame, 0)
  assert.equal(f.sprite.totalElapsed, 0)
  assert.equal(f.sprite.triggerFrame, null)
  assert.equal(f.sprite.iso.texture, f.texture('Stand', 0))
  assert.match(f.sprite.path, /Stand$/)
  f.metadata.Attack = { frameRate: -1, triggerFrame: 7 }
  await assert.rejects(f.sprite.change(f.visual), /frame rate/)
  assert.equal(f.sprite.frame, 0)
  assert.equal(f.sprite.iso.texture, f.texture('Stand', 0))
  assert.match(f.sprite.path, /Stand$/)
})

test('obsolete asynchronous completions and failures cannot replace the newest asset or its playback clock', async t => {
  const f = fixture(t)
  let resolveAttack, rejectAttack
  f.metadata.Attack = new Promise((resolve, reject) => {
    resolveAttack = resolve
    rejectAttack = reject
  })
  const attack = f.sprite.load(f.visual),
    stand = f.sprite.change({ ...f.visual, animation: 'Stand' })
  await stand
  assert.equal(f.sprite.loading, false)
  const texture = f.sprite.iso.texture
  resolveAttack({ frameRate: 14, triggerFrame: 7 })
  await attack
  assert.equal(f.sprite.iso.texture, texture)
  assert.match(f.sprite.path, /Stand$/)
  assert.equal(f.sprite.triggerFrame, null)
  f.metadata.Attack = new Promise((_resolve, reject) => {
    rejectAttack = reject
  })
  const obsolete = f.sprite.change(f.visual)
  await f.sprite.change({ ...f.visual, animation: 'Stand' })
  rejectAttack(Error('obsolete metadata failure'))
  await obsolete
  assert.equal(f.sprite.iso.texture, texture)
  assert.equal(f.sprite.loading, false)
})

test('portal overrides and destroyed artwork cannot advance or notify, including a load completing after teardown', async t => {
  const f = fixture(t, { type: 'Portal', count: 7, metadata: { frameRate: 10, triggerFrame: 3, animated: true } })
  await f.sprite.load(f.visual)
  let events = 0
  f.sprite.onTriggerFrame = () => events++
  f.sprite.setPortalState(6)
  f.sprite.update(100000)
  assert.equal(f.sprite.frame, 6)
  assert.equal(events, 0)
  await f.sprite.load(f.visual)
  assert.equal(f.sprite.frame, 6, 'an atlas refresh retains the explicit server pose')
  f.sprite.iso.destroy()
  f.sprite.update(100000)
  assert.equal(events, 0)
})

test('a portal pose changed during an atlas refresh wins over the pose captured when loading began', async t => {
  const f = fixture(t, { type: 'Portal', count: 7, metadata: { frameRate: 10, triggerFrame: 3, animated: true } })
  await f.sprite.load(f.visual)
  f.sprite.setPortalState(0)
  let resolve
  f.metadata.Attack = new Promise(done => {
    resolve = done
  })
  const pending = f.sprite.load(f.visual)
  f.sprite.setPortalState(6)
  resolve({ frameRate: 10, triggerFrame: 3, animated: true })
  await pending
  assert.equal(f.sprite.portalStateFrame, 6)
  assert.equal(f.sprite.frame, 6)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 6))
  assert.match(f.sprite.frameKey, /\/6$/)
  let events = 0
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(100000)
  assert.equal(f.sprite.frame, 6)
  assert.equal(events, 0)
})

test('a pending asset completion after teardown cannot mutate the destroyed presentation', async t => {
  const g = fixture(t)
  let resolve
  g.metadata.Attack = new Promise(done => {
    resolve = done
  })
  const pending = g.sprite.load(g.visual)
  g.sprite.iso.destroy()
  resolve({ frameRate: 14, triggerFrame: 7 })
  await pending
  assert.equal(g.sprite.meta, undefined)
  assert.equal(g.sprite.loading, false)
})

test('new playback retires the previous action callback without clearing a replacement registered during its load', async t => {
  const f = fixture(t)
  await f.sprite.load(f.visual)
  let attacks = 0,
    standings = 0
  f.sprite.onTriggerFrame = () => attacks++
  f.sprite.update(500)
  assert.equal(attacks, 1)
  f.add('Stand', 8, { frameRate: 10, triggerFrame: 4 })
  await f.sprite.change({ ...f.visual, animation: 'Stand' })
  assert.equal(f.sprite.onTriggerFrame, undefined)
  f.sprite.update(600)
  assert.equal(f.sprite.frame, 6)
  assert.equal(attacks, 1, 'Stand action4 cannot call an old Attack observer')
  let resolve
  f.metadata.Stand = new Promise(done => {
    resolve = done
  })
  const pending = f.sprite.change({ ...f.visual, animation: 'Stand' })
  f.sprite.onTriggerFrame = () => standings++
  resolve({ frameRate: 10, triggerFrame: 4 })
  await pending
  assert.equal(standings, 0)
  f.sprite.update(400)
  assert.equal(standings, 1)
  assert.equal(attacks, 1)
})

test('a failed current replacement discards its pending observer before the retained old playback resumes', async t => {
  const f = fixture(t)
  await f.sprite.load(f.visual)
  f.sprite.update(400)
  let reject
  f.metadata.Stand = new Promise((_resolve, fail) => {
    reject = fail
  })
  const pending = f.sprite.change({ ...f.visual, animation: 'Stand' })
  let standingEvents = 0
  f.sprite.onTriggerFrame = () => standingEvents++
  reject(Error('current metadata failure'))
  await assert.rejects(pending, /current metadata failure/)
  assert.equal(f.sprite.loading, false)
  assert.equal(f.sprite.onTriggerFrame, undefined)
  assert.match(f.sprite.path, /Attack$/)
  f.sprite.update(100)
  assert.equal(f.sprite.frame, 7)
  assert.equal(standingEvents, 0)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 7))
})

test('a direction update during the first pending load selects its real atlas and synchronizes the external visual', async t => {
  const f = fixture(t)
  let resolve
  f.metadata.Attack = new Promise(done => {
    resolve = done
  })
  const pending = f.sprite.load(f.visual)
  f.sprite.stage = 'East'
  resolve({ frameRate: 14, triggerFrame: 7 })
  await pending
  assert.equal(f.sprite.stage, 'East')
  assert.equal(f.visual.stage, 'East')
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0, 'East'))
})

test('declared sparse palette IDs select their original atlas slots and explicit palette overrides the converted hint', async t => {
  const meta = { frameRate: 14, triggerFrame: 7, paletteSlots: [0, 2, 3] }
  const f = fixture(t, { metadata: meta })
  f.add('Attack', 10, meta, 2)
  f.add('Attack', 10, meta, 3)
  const visual = { ...f.visual, variant: 2 }
  await f.sprite.load(visual)
  assert.equal(f.sprite.variant, 2)
  assert.equal(f.sprite.meta.variant, 2)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0, 'North', 2))
  assert.match(f.sprite.stageKey, /\/2\/North$/)
  assert.equal(f.sprite.variants[2], f.sprite.stages)
  assert.equal(f.sprite.variants[0], undefined, 'the sparse original ID is not renumbered to zero')
  f.sprite.stage = 'East'
  f.sprite.setFrame(3)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 3, 'East', 2))
  assert.match(f.sprite.frameKey, /\/2\/East\/3$/)
  await f.sprite.change({ ...visual, palette: 3 })
  assert.equal(f.sprite.variant, 3)
  assert.equal(f.sprite.meta.variant, 2)
  assert.equal(f.sprite.meta.palette, 3)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0, 'East', 3))
  assert.deepEqual(
    f.directoryReads.map(value => value.split('/').at(-1)),
    ['2', '3'],
  )
})

test('explicit sparse fallback resolves inherited hints and explicit requests to actual slot-zero cache identity', async t => {
  const meta = { frameRate: 14, triggerFrame: 7, paletteSlots: [0, 2], paletteFallback: 'zero' }
  const f = fixture(t, { metadata: meta })
  f.add('Attack', 10, meta, 2)
  const inherited = Object.create({ ...f.visual, variant: 1 })
  assert.equal(Object.hasOwn(inherited, 'variant'), false)
  await f.sprite.load(inherited)
  const zeroSheet = f.sprite.stages.North.spritesheet
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.sprite.meta.variant, 1)
  assert.equal(inherited.variant, 1, 'Palette projection never rewrites inherited descriptor identity')
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0))
  assert.match(f.sprite.stageKey, /\/0\/North$/)
  assert.match(f.sprite.frameKey, /\/0\/North\/0$/)
  assert.equal(f.sprite.variants[0], f.sprite.stages)
  assert.equal(f.sprite.variants[1], undefined)
  const explicit = { ...f.visual, variant: 2, palette: 3 }
  await f.sprite.change(explicit)
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.sprite.meta.palette, 3)
  assert.equal(f.sprite.meta.variant, 2)
  assert.equal(explicit.palette, 3)
  assert.equal(f.sprite.stages.North.spritesheet, zeroSheet)
  assert.equal(f.sprite.variants[3], undefined)
  await f.sprite.change({ ...f.visual, variant: 1, palette: 2 })
  assert.equal(f.sprite.variant, 2, 'A present explicit request wins over an absent hint')
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0, 'North', 2))
  assert.notEqual(f.sprite.stages.North.spritesheet, zeroSheet)
  await f.sprite.change({ ...f.visual, variant: 3 })
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.sprite.meta.variant, 3)
  assert.equal(f.sprite.stages.North.spritesheet, zeroSheet)
  f.sprite.stage = 'East'
  f.sprite.setFrame(4)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 4, 'East'))
  assert.match(f.sprite.frameKey, /\/0\/East\/4$/)
  assert.deepEqual(
    f.directoryReads.map(value => value.split('/').at(-1)),
    ['0', '0', '2', '0'],
  )
})

test('sparse fallback requires a valid declared zero slot and invalid policies fail before cached atlas lookup', async t => {
  const f = fixture(t)
  await f.sprite.load(f.visual)
  f.sprite.setFrame(5)
  const presentation = () => ({
    meta: f.sprite.meta,
    stages: f.sprite.stages,
    texture: f.sprite.iso.texture,
    frame: f.sprite.frame,
    path: f.sprite.path,
    variant: f.sprite.variant,
    stageKey: f.sprite.stageKey,
    frameKey: f.sprite.frameKey,
    frameRate: f.sprite.frameRate,
    triggerFrame: f.sprite.triggerFrame,
  })
  const before = presentation()
  for (const metadata of [
    { paletteFallback: 'zero' },
    { paletteFallback: 'zero', paletteSlots: [2, 3] },
    ...[null, false, 0, 'first', 'fallback-zero'].map(paletteFallback => ({ paletteFallback, paletteSlots: [0, 2] })),
  ]) {
    f.metadata.Attack = { frameRate: 14, triggerFrame: 7, ...metadata }
    await assert.rejects(f.sprite.change({ ...f.visual, palette: 2 }), /paletteFallback/)
    assert.deepEqual(presentation(), before)
    assert.equal(f.sprite.loading, false)
  }
  assert.equal(f.directoryReads.length, 1, 'Invalid metadata never reaches a cached zero or requested atlas')
})

test('fallback metadata does not relax numeric palette validation or silently select absent slots without its declaration', async t => {
  const meta = { frameRate: 14, triggerFrame: 7, paletteSlots: [0, 2], paletteFallback: 'zero' }
  const f = fixture(t, { metadata: meta })
  await f.sprite.load(f.visual)
  const texture = f.sprite.iso.texture
  for (const value of [null, '1', -1, 4, 0.5, NaN, Infinity]) {
    await assert.rejects(f.sprite.change({ ...f.visual, palette: value }), /Invalid sprite palette slot/)
    await assert.rejects(f.sprite.change({ ...f.visual, variant: value }), /Invalid sprite palette slot/)
  }
  f.metadata.Attack = { frameRate: 14, triggerFrame: 7, paletteSlots: [0, 2] }
  await assert.rejects(f.sprite.change({ ...f.visual, palette: 1 }), /slot 1 is absent/)
  await assert.rejects(f.sprite.change({ ...f.visual, variant: 3 }), /slot 3 is absent/)
  assert.equal(f.sprite.iso.texture, texture)
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.directoryReads.length, 1)
})

test('stale fallback completion cannot replace a newer present palette', async t => {
  const meta = { frameRate: 14, triggerFrame: 7, paletteSlots: [0, 2], paletteFallback: 'zero' }
  const f = fixture(t, { metadata: meta })
  f.add('Attack', 10, meta, 2)
  await f.sprite.load(f.visual)
  let resolve
  f.metadata.Attack = new Promise(done => {
    resolve = done
  })
  const pending = f.sprite.change({ ...f.visual, palette: 3 })
  f.metadata.Attack = meta
  await f.sprite.change({ ...f.visual, palette: 2 })
  const present = f.sprite.iso.texture
  resolve(meta)
  await pending
  assert.equal(f.sprite.variant, 2)
  assert.equal(f.sprite.meta.palette, 2)
  assert.equal(f.sprite.iso.texture, present)
  assert.equal(present, f.texture('Attack', 0, 'North', 2))
  assert.deepEqual(
    f.directoryReads.map(value => value.split('/').at(-1)),
    ['0', '2'],
  )
})

test('legacy palette hints keep slot zero while an explicit unavailable palette rejects atomically', async t => {
  const f = fixture(t)
  await f.sprite.load({ ...f.visual, variant: 3 })
  f.sprite.setFrame(5)
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.sprite.meta.variant, 3)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 5))
  await assert.rejects(f.sprite.change({ ...f.visual, variant: 3, palette: 2 }), /requires declared paletteSlots/)
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.sprite.frame, 5)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 5))
  await f.sprite.change({ ...f.visual, variant: 3, palette: 0 })
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0))
})

test('declared palettes reject missing requested slots even when a cached legacy zero atlas exists', async t => {
  const f = fixture(t)
  await f.sprite.load(f.visual)
  const texture = f.sprite.iso.texture
  f.metadata.Attack = { frameRate: 14, triggerFrame: 7, paletteSlots: [2, 3] }
  await assert.rejects(f.sprite.change(f.visual), /slot 0 is absent/)
  await assert.rejects(f.sprite.change({ ...f.visual, palette: 1 }), /slot 1 is absent/)
  assert.equal(f.sprite.iso.texture, texture)
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.directoryReads.length, 1, 'absent slots fail before any direction/image lookup')
  f.add('Attack', 10, f.metadata.Attack, 2)
  await f.sprite.change({ ...f.visual, variant: 2 })
  assert.equal(f.sprite.variant, 2)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0, 'North', 2))
})

test('invalid palette declarations and requests preserve the complete current presentation', async t => {
  const f = fixture(t)
  await f.sprite.load(f.visual)
  f.sprite.setFrame(5)
  const before = {
    frame: f.sprite.frame,
    texture: f.sprite.iso.texture,
    path: f.sprite.path,
    variant: f.sprite.variant,
  }
  for (const slots of [null, '0,2', [], [0, 0], [0, 4], [0, -1], [0, 1.5], [NaN], [Infinity], [false], [0, , 2]]) {
    f.metadata.Attack = { frameRate: 14, triggerFrame: 7, paletteSlots: slots }
    await assert.rejects(f.sprite.change(f.visual), /palette/)
    assert.deepEqual(
      { frame: f.sprite.frame, texture: f.sprite.iso.texture, path: f.sprite.path, variant: f.sprite.variant },
      before,
    )
  }
  f.metadata.Attack = { frameRate: 14, triggerFrame: 7 }
  for (const palette of [null, '0', -1, 4, 0.5, NaN, Infinity]) {
    await assert.rejects(f.sprite.change({ ...f.visual, palette }), /Invalid sprite palette slot/)
  }
  f.metadata.Attack = { frameRate: 14, triggerFrame: 7, paletteSlots: [0, 2] }
  for (const variant of [null, '2', -1, 4, 0.5, NaN, Infinity]) {
    await assert.rejects(f.sprite.change({ ...f.visual, variant }), /Invalid sprite palette slot/)
  }
  assert.deepEqual(
    { frame: f.sprite.frame, texture: f.sprite.iso.texture, path: f.sprite.path, variant: f.sprite.variant },
    before,
  )
})

test('palette switches isolate caches and stale asynchronous palette completion cannot replace the latest slot', async t => {
  const meta = { frameRate: 14, triggerFrame: 7, paletteSlots: [0, 2, 3] }
  const f = fixture(t, { metadata: meta })
  f.add('Attack', 10, meta, 2)
  f.add('Attack', 10, meta, 3)
  await f.sprite.load(f.visual)
  f.sprite.update(499)
  const old = { frame: f.sprite.frame, texture: f.sprite.iso.texture, variant: f.sprite.variant }
  let resolve
  f.metadata.Attack = new Promise(done => {
    resolve = done
  })
  const pending = f.sprite.change({ ...f.visual, palette: 2 })
  assert.deepEqual({ frame: f.sprite.frame, texture: f.sprite.iso.texture, variant: f.sprite.variant }, old)
  f.metadata.Attack = meta
  await f.sprite.change({ ...f.visual, palette: 3 })
  const latest = f.sprite.iso.texture
  assert.equal(latest, f.texture('Attack', 0, 'North', 3))
  resolve(meta)
  await pending
  assert.equal(f.sprite.iso.texture, latest)
  assert.equal(f.sprite.variant, 3)
  await f.sprite.change({ ...f.visual, palette: 0 })
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0))
  assert.notEqual(f.sprite.iso.texture, latest)
  await f.sprite.change({ ...f.visual, palette: 2 })
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0, 'North', 2))
  assert.notEqual(f.sprite.iso.texture, f.texture('Attack', 0))
  assert.notEqual(f.sprite.iso.texture, latest)
})

test('changing portal palettes retains the latest authoritative open pose and never starts decoration playback', async t => {
  const meta = { frameRate: 10, triggerFrame: 3, animated: true, paletteSlots: [0, 2] }
  const f = fixture(t, { type: 'Portal', count: 7, metadata: meta })
  f.add('Attack', 7, meta, 2)
  await f.sprite.load(f.visual)
  f.sprite.setPortalState(0)
  let resolve
  f.metadata.Attack = new Promise(done => {
    resolve = done
  })
  const pending = f.sprite.change({ ...f.visual, palette: 2 })
  f.sprite.setPortalState(6)
  resolve(meta)
  await pending
  assert.equal(f.sprite.variant, 2)
  assert.equal(f.sprite.portalStateFrame, 6)
  assert.equal(f.sprite.frame, 6)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 6, 'North', 2))
  assert.match(f.sprite.frameKey, /\/2\/North\/6$/)
  let events = 0
  f.sprite.onTriggerFrame = () => events++
  f.sprite.update(10000)
  assert.equal(f.sprite.frame, 6)
  assert.equal(events, 0)
})

test('roof flip bookkeeping remains on palette zero and rejects explicit nonzero palette selection', async t => {
  const meta = { frameRate: 0, paletteSlots: [0, 2], paletteFallback: 'zero' }
  const f = fixture(t, { type: 'Roof', metadata: meta })
  await f.sprite.load({ ...f.visual, variant: 1, flipped: true })
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.sprite.meta.variant, 1)
  assert.equal(f.sprite.meta.flipped, true)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0))
  await assert.rejects(f.sprite.change({ ...f.visual, palette: 2 }), /only palette slot 0/)
  await assert.rejects(f.sprite.change({ ...f.visual, palette: 3 }), /only palette slot 0/)
  assert.equal(f.sprite.variant, 0)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0))
})

test('global tile atlas keeps its palette-zero restriction', async t => {
  const f = fixture(t, { type: 'Tile' })
  const tile = { ...f.visual, start: { category: 'Owned', version: 1 }, end: { category: 'Owned', version: 1 } }
  await assert.rejects(f.sprite.load({ ...tile, palette: 2 }), /only palette slot 0/)
  await assert.rejects(f.sprite.load({ ...tile, palette: 3 }), /only palette slot 0/)
  assert.equal(f.directoryReads.length, 0)
})

test('loose exported palette atlases accept full directory paths instead of treating their first character as a stage', async t => {
  const meta = { frameRate: 14, triggerFrame: 7, paletteSlots: [0, 2] }
  const f = fixture(t, { metadata: meta, loose: true })
  f.add('Attack', 10, meta, 2)
  await f.sprite.load({ ...f.visual, palette: 2 })
  assert.equal(f.sprite.variant, 2)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 0, 'North', 2))
  f.sprite.stage = 'East'
  f.sprite.setFrame(4)
  assert.equal(f.sprite.iso.texture, f.texture('Attack', 4, 'East', 2))
})
