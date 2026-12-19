// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    stdin: {
      contents: [
        "export * from './@openarcanum/agate/src/shared/render/OriginalOverlayPresentation'",
        "export {readScriptEyeCandyCatalog,readSpellEyeCandyCatalog} from './@openarcanum/agate/src/shared/render/ScriptEyeCandy'",
        "export {default as Controller} from './@openarcanum/agate/src/client/ClientOriginalOverlayPlayback'",
      ].join('\n'),
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const MAP = 'Arcanum1-024-fixed'
const NPC = MAP + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const pcIncarnation = '1'.repeat(32),
  npcIncarnation = '2'.repeat(32)
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T
const immediate = (): Promise<void> => new Promise(resolve => setImmediate(resolve))
function lane(kind = 'fore', extras: Record<string, unknown> = {}): any {
  return {
    actorId: '0',
    actorIncarnation: pcIncarnation,
    kind,
    index: 0,
    effectId: 'e'.repeat(32),
    playSequence: 1,
    beginAnimationMs: 0,
    rotation: 4,
    frame: 5,
    sourceScale: {
      profile: 'selected-source-overlay-scale-v1',
      nativeCode: 3,
      actorPercent: 100,
      effectivePercent: 87,
    },
    ...extras,
  }
}
function image(lanes: any[] = [lane('fore'), lane('back', { frame: 8 })], extras: Record<string, unknown> = {}): any {
  return {
    version: 1,
    profile: 'selected-source-overlay-presentation-v1',
    epoch: 3,
    mapId: MAP,
    mapEpoch: 2,
    catalogIdentity: 'a'.repeat(64),
    animationMs: 330,
    sequence: 1,
    lanes,
    ...extras,
  }
}
function catalog(): any {
  const layer = (kind: string) => {
    const resourcePath = 'Original/eye_candy/Owned_' + kind,
      prefix = 'Gfx/2D/' + resourcePath
    return {
      kind,
      resourcePath,
      sourceHash: '1'.repeat(64),
      metaPath: prefix + '/Meta.json',
      metaHash: '2'.repeat(64),
      stages: [
        {
          rotation: 0,
          palette: 0,
          stagePath: prefix + '/0/North/Stage.json',
          stageHash: '3'.repeat(64),
          texturePath: prefix + '/0/North/Sprite.png',
          textureHash: '4'.repeat(64),
        },
      ],
    }
  }
  return {
    version: 1,
    identity: 'a'.repeat(64),
    definitions: [
      {
        id: 902,
        identity: 'b'.repeat(64),
        scalePercent: 100,
        blend: 'add',
        fps: 15,
        frameCount: 13,
        layers: [layer('fore'), layer('back')],
      },
    ],
  }
}
function fixture(
  t: import('node:test').TestContext,
  options: { deferred?: boolean; failLayer?: string; mapId?: string } = {},
) {
  let live = true,
    actorCurrent = true,
    attached = true,
    loads = 0,
    releases = 0,
    destroys = 0,
    creates = 0
  const callbacks: {
    actor?: () => void
    create?: () => void
    pose?: () => void
    lease?: () => void
    abort?: (kind: string) => void
    host?: () => void
  } = {}
  const faults: unknown[] = [],
    trace: any[] = [],
    waiters: { kind: string; resolve: () => void }[] = []
  const frames = Array.from({ length: 13 }, (_, index) => ({
    texture: { destroyed: false, source: { destroyed: false }, index },
    width: 101,
    height: 75,
    hotspot: [25, -13],
  }))
  const actor = {
    allocation: {},
    isCurrent: () => {
      callbacks.lease?.()
      return actorCurrent
    },
    pose: () => {
      callbacks.pose?.()
      return { x: 100, y: 200, depth: 3, scale: 1.5, visible: true }
    },
  }
  const controller = new api.Controller({
    epoch: 3,
    mapId: options.mapId ?? MAP,
    mapEpoch: 2,
    isCurrent: () => {
      callbacks.host?.()
      return live
    },
    actor() {
      callbacks.actor?.()
      return attached ? actor : null
    },
    async load(_definition: any, layer: any, _rotation: number, signal: AbortSignal) {
      loads++
      signal.addEventListener('abort', () => callbacks.abort?.(layer.kind), { once: true })
      if (options.deferred) await new Promise<void>(resolve => waiters.push({ kind: layer.kind, resolve }))
      if (options.failLayer === layer.kind) throw new Error('authored source supplier failure')
      return {
        sourceHash: layer.sourceHash,
        frames,
        release() {
          releases++
        },
      }
    },
    create(kind: string, index: number) {
      creates++
      callbacks.create?.()
      let retired = false
      return {
        update(frame: any, pose: any, percent: number, sourceScale: any, blend?: string) {
          assert.equal(retired, false)
          trace.push({
            kind,
            index,
            frame: frame.texture.index,
            pose: { ...pose },
            percent,
            sourceScale,
            ...(blend === undefined ? {} : { blend }),
          })
        },
        destroy() {
          assert.equal(retired, false)
          retired = true
          destroys++
        },
      }
    },
    fault(error: unknown) {
      faults.push(error)
    },
  })
  const admitted = (time = 330, extras: Record<string, unknown> = {}) => ({
    version: 1,
    catalog: catalog(),
    animationMs: time,
    actors: [
      { id: '0', incarnation: pcIncarnation },
      { id: NPC, incarnation: npcIncarnation },
    ],
    ...extras,
  })
  const synchronize = (state = image(), revision = 1, admission = admitted(state.animationMs)) =>
    controller.synchronize(state, admission, revision)
  const release = () => {
    for (const waiter of waiters.splice(0)) waiter.resolve()
  }
  t.after(async () => {
    controller.dispose()
    release()
    await controller.settled()
  })
  return {
    controller,
    synchronize,
    admitted,
    trace,
    faults,
    waiters,
    frames,
    callbacks,
    release,
    counts: () => ({ loads, releases, destroys, creates }),
    detach() {
      attached = false
    },
    attach() {
      attached = true
    },
    retire() {
      actorCurrent = false
    },
    stale() {
      live = false
    },
  }
}

test('source lane image is detached, bounded and preserves unequal paired frames', () => {
  const raw = image(),
    parsed = api.readOriginalOverlayPresentation(raw)
  raw.lanes[0].frame = 12
  assert.deepEqual(
    parsed.lanes.map((row: any) => row.frame),
    [5, 8],
  )
  assert.equal(Object.isFrozen(parsed.lanes[0].sourceScale), true)
  assert.equal(Object.isFrozen(parsed.lanes), true)
  for (const mutate of [
    (x: any) => {
      x.extra = 1
    },
    (x: any) => {
      x.lanes.push(clone(x.lanes[0]))
    },
    (x: any) => {
      x.lanes[1].rotation = 3
    },
    (x: any) => {
      x.lanes[0].sourceScale.nativeCode = 4
      x.lanes[0].sourceScale.effectivePercent = 100
    },
    (x: any) => {
      x.lanes[0].beginAnimationMs = 331
    },
    (x: any) => {
      x.lanes[0].playSequence = 2
    },
    (x: any) => {
      x.lanes[0].index = 7
    },
    (x: any) => {
      x.lanes[0].frame = 128
    },
    (x: any) => {
      delete x.lanes[0]
    },
  ]) {
    const next = image()
    mutate(next)
    assert.throws(() => api.readOriginalOverlayPresentation(next), /overlay presentation|EyeCandy/)
  }
})
test('one source play sequence cannot alias another effect identity', () => {
  assert.throws(
    () => api.readOriginalOverlayPresentation(image([lane(), lane('back', { effectId: 'f'.repeat(32) })])),
    /play sequence reused/,
  )
})
test('the temple overlay image accepts the player lane and rejects town actor lanes', () => {
  const mapId = api.ORIGINAL_OVERLAY_TEMPLE_MAP
  assert.equal(api.readOriginalOverlayPresentation(image([lane()], { mapId })).lanes[0].actorId, '0')
  assert.throws(
    () =>
      api.readOriginalOverlayPresentation(
        image([lane('fore', { actorId: NPC, actorIncarnation: npcIncarnation })], { mapId }),
      ),
    /another map/,
  )
})
test('temple playback draws the player lane and refuses snapshots from an inactive map or epoch', async t => {
  const mapId = api.ORIGINAL_OVERLAY_TEMPLE_MAP,
    f = fixture(t, { mapId })
  const laneImage = image([lane()], { mapId })
  assert.equal(f.synchronize(image([lane()])), false)
  assert.equal(f.synchronize({ ...laneImage, mapEpoch: 1 }), false)
  assert.equal(f.counts().loads, 0)
  assert.equal(f.synchronize(laneImage), true)
  await f.controller.settled()
  const playback = f.controller.snapshot()
  assert.deepEqual([playback.mapId, playback.mapEpoch, playback.epoch], [mapId, 2, 3])
  assert.ok(f.trace.some(row => row.kind === 'fore' && row.frame === 5))
  assert.equal(f.faults.length, 0)
})
test('source lane reader rejects accessors and proxies without executing them', () => {
  let calls = 0
  const raw = image()
  Object.defineProperty(raw.lanes, '0', {
    enumerable: true,
    configurable: true,
    get() {
      calls++
      throw new Error('getter executed')
    },
  })
  assert.throws(() => api.readOriginalOverlayPresentation(raw), /dense data lanes/)
  const proxy = new Proxy(image(), {
    ownKeys() {
      calls++
      throw new Error('proxy executed')
    },
  })
  assert.throws(() => api.readOriginalOverlayPresentation(proxy), /plain source image/)
  const rows = image()
  rows.lanes = new Proxy(rows.lanes, {
    get() {
      calls++
      throw new Error('array proxy executed')
    },
  })
  assert.throws(() => api.readOriginalOverlayPresentation(rows), /bounded dense/)
  assert.equal(calls, 0)
})
test('source playback draws authoritative per-lane frames and never expires them from event age', async t => {
  const f = fixture(t)
  assert.equal(f.synchronize(), true)
  await f.controller.settled()
  assert.deepEqual(
    f.trace.slice(-2).map(row => [row.kind, row.frame]),
    [
      ['back', 8],
      ['fore', 5],
    ],
  )
  f.synchronize(image(undefined, { animationMs: 10000 }), 2)
  await f.controller.settled()
  assert.deepEqual(
    f.controller
      .snapshot()
      .lanes.map((row: any) => row.frame)
      .sort(),
    [5, 8],
  )
  assert.equal(f.counts().loads, 2)
  assert.equal(
    f.trace.every(row => row.percent === 100 && row.sourceScale.effectivePercent === 87),
    true,
  )
  assert.equal(f.faults.length, 0)
})
test('partial native pair restores only its surviving background slot', async t => {
  const f = fixture(t),
    back = lane('back', {
      actorId: NPC,
      actorIncarnation: npcIncarnation,
      frame: 12,
      sourceScale: {
        profile: 'selected-source-overlay-scale-v1',
        nativeCode: 4,
        actorPercent: 100,
        effectivePercent: 100,
      },
    })
  f.synchronize(image([back]))
  await f.controller.settled()
  assert.equal(f.trace.length > 0, true)
  assert.equal(
    f.trace.every(row => row.kind === 'back' && row.frame === 12 && row.sourceScale.effectivePercent === 100),
    true,
  )
  assert.equal(f.counts().loads, 1)
  f.synchronize(image([], { animationMs: 396, sequence: 2 }), 2)
  assert.deepEqual(f.counts(), { loads: 1, releases: 1, destroys: 1, creates: 1 })
})
test('repeated paused source images reuse leases and drawables while pose updates remain live', async t => {
  const f = fixture(t)
  f.synchronize()
  await f.controller.settled()
  for (let i = 0; i < 5; i++) f.synchronize(image(), 1)
  f.controller.update()
  assert.deepEqual(f.counts(), { loads: 2, releases: 0, destroys: 0, creates: 2 })
  assert.equal(
    f.trace.every(row => row.pose.scale === 1.5),
    true,
  )
})
test('source pair publishes together after its slower resource and uses the latest committed lane frames', async t => {
  const f = fixture(t, { deferred: true })
  f.synchronize()
  assert.equal(f.waiters.length, 2)
  f.waiters.shift()!.resolve()
  await immediate()
  assert.equal(f.counts().creates, 0)
  f.synchronize(image([lane('fore', { frame: 7 }), lane('back', { frame: 10 })], { animationMs: 462 }), 2)
  f.release()
  await f.controller.settled()
  assert.deepEqual(
    f.trace.slice(-2).map(row => [row.kind, row.frame]),
    [
      ['back', 10],
      ['fore', 7],
    ],
  )
  assert.equal(f.counts().loads, 2)
})
test('clear during async source loading releases leases and cannot resurrect a lane', async t => {
  const f = fixture(t, { deferred: true })
  f.synchronize()
  f.synchronize(image([], { animationMs: 396, sequence: 2 }), 2)
  f.release()
  await f.controller.settled()
  assert.equal(f.trace.length, 0)
  assert.deepEqual(f.counts(), { loads: 2, releases: 2, destroys: 0, creates: 0 })
  assert.equal(f.controller.snapshot().lanes.length, 0)
})
test('slot reuse retires old async ownership while the replacement keeps its own frame', async t => {
  const f = fixture(t, { deferred: true })
  f.synchronize(image([lane()]))
  const first = f.waiters.shift()!
  f.synchronize(
    image([lane('fore', { effectId: 'f'.repeat(32), playSequence: 3, frame: 2, beginAnimationMs: 396 })], {
      animationMs: 528,
      sequence: 3,
    }),
    2,
  )
  first.resolve()
  f.release()
  await f.controller.settled()
  assert.equal(f.trace.length > 0, true)
  assert.equal(
    f.trace.every(row => row.frame === 2),
    true,
  )
  assert.equal(f.counts().releases, 1)
  assert.equal(f.counts().loads, 2)
})
test('source context, catalog, actor incarnation and frame mismatches refuse before loading', t => {
  const f = fixture(t)
  for (const change of [{ epoch: 2 }, { mapEpoch: 1 }]) assert.equal(f.synchronize(image(undefined, change)), false)
  assert.throws(() => f.synchronize(image(undefined, { catalogIdentity: 'c'.repeat(64) })), /catalog\/clock/)
  assert.throws(() => f.synchronize(image([lane('fore', { actorIncarnation: '3'.repeat(32) })])), /actor\/frame/)
  assert.throws(() => f.synchronize(image([lane('fore', { frame: 13 })])), /actor\/frame/)
  assert.equal(f.counts().loads, 0)
})
test('reattachment retries actual actor lookup without changing source frame or reallocating admitted peers', async t => {
  const f = fixture(t)
  f.detach()
  f.synchronize()
  assert.equal(f.counts().loads, 0)
  f.attach()
  f.synchronize()
  await f.controller.settled()
  assert.equal(f.counts().loads, 2)
  assert.deepEqual(
    f.controller
      .snapshot()
      .lanes.map((row: any) => row.frame)
      .sort(),
    [5, 8],
  )
})
test('reentrant source actor lookup cannot install the superseded image', async t => {
  const f = fixture(t)
  f.callbacks.actor = () => {
    f.callbacks.actor = undefined
    f.synchronize(image([], { sequence: 2 }), 2)
  }
  assert.equal(f.synchronize(), false)
  await f.controller.settled()
  assert.equal(f.controller.snapshot().lanes.length, 0)
  assert.equal(f.counts().loads, 0)
})
test('reentrant source drawable creation destroys its result after a committed clear', async t => {
  const f = fixture(t)
  f.callbacks.create = () => {
    f.callbacks.create = undefined
    f.synchronize(image([], { sequence: 2 }), 2)
  }
  f.synchronize(image([lane()]))
  await f.controller.settled()
  assert.equal(f.trace.length, 0)
  assert.equal(f.controller.snapshot().lanes.length, 0)
  assert.deepEqual(f.counts(), { loads: 1, releases: 1, destroys: 1, creates: 1 })
})
test('timeline regression and within-play frame regression do not replace healthy installed source lanes', async t => {
  const f = fixture(t)
  f.synchronize()
  await f.controller.settled()
  assert.throws(() => f.synchronize(image(undefined, { animationMs: 329 }), 2), /timeline regressed/)
  assert.throws(() => f.synchronize(image([lane('fore', { frame: 4 })], { animationMs: 396 }), 2), /frame regressed/)
  assert.equal(f.controller.snapshot().lanes.length, 2)
  assert.equal(f.counts().loads, 2)
})
test('epoch teardown retires pending source suppliers without drawing in a replacement context', async t => {
  const old = fixture(t, { deferred: true })
  old.synchronize()
  old.stale()
  old.controller.update()
  const next = fixture(t)
  next.synchronize(image([lane('fore', { frame: 11 })]))
  old.release()
  await Promise.all([old.controller.settled(), next.controller.settled()])
  assert.equal(old.trace.length, 0)
  assert.equal(old.counts().releases, 2)
  assert.equal(next.trace.length > 0, true)
  assert.equal(
    next.trace.every(row => row.frame === 11),
    true,
  )
  assert.equal(next.faults.length, 0)
})
test('clearing the slower source layer publishes the already-loaded surviving layer', async t => {
  const f = fixture(t, { deferred: true })
  f.synchronize()
  const fore = f.waiters.find(row => row.kind === 'fore')!
  f.waiters.splice(f.waiters.indexOf(fore), 1)
  fore.resolve()
  await immediate()
  assert.equal(f.counts().creates, 0)
  f.synchronize(image([lane()], { sequence: 2 }), 2)
  assert.equal(f.trace.length > 0, true)
  assert.equal(
    f.trace.every(row => row.kind === 'fore' && row.frame === 5),
    true,
  )
  f.release()
  await f.controller.settled()
  assert.equal(f.counts().releases, 1)
  assert.equal(f.controller.snapshot().lanes.length, 1)
})
test('post-load actor lease reentrancy cannot leak an unclaimed resource or resurrect cleared lanes', async t => {
  const f = fixture(t, { deferred: true })
  f.synchronize()
  f.callbacks.lease = () => {
    f.callbacks.lease = undefined
    f.synchronize(image([], { sequence: 2 }), 2)
  }
  f.release()
  await f.controller.settled()
  assert.equal(f.trace.length, 0)
  assert.equal(f.counts().releases, 2)
  assert.equal(f.controller.snapshot().lanes.length, 0)
})
test('source supplier failure retires its pending partner without publishing a partial pair', async t => {
  const f = fixture(t, { deferred: true, failLayer: 'fore' })
  f.synchronize()
  const fore = f.waiters.find(row => row.kind === 'fore')!
  f.waiters.splice(f.waiters.indexOf(fore), 1)
  fore.resolve()
  await immediate()
  f.release()
  await f.controller.settled()
  assert.equal(f.trace.length, 0)
  assert.deepEqual(f.counts(), { loads: 2, releases: 1, destroys: 0, creates: 0 })
  assert.equal(f.faults.length, 1)
  f.synchronize()
  assert.equal(f.counts().loads, 2)
})
test('source drawable failure releases both leases and any sibling already created', async t => {
  const f = fixture(t)
  let creates = 0
  f.callbacks.create = () => {
    if (++creates === 2) throw new Error('authored drawable failure')
  }
  f.synchronize()
  await f.controller.settled()
  assert.equal(f.trace.length, 0)
  assert.deepEqual(f.counts(), { loads: 2, releases: 2, destroys: 1, creates: 2 })
  assert.equal(f.faults.length, 1)
})
test('abort cleanup cannot erase a reentrant replacement at the same source slot', async t => {
  const f = fixture(t, { deferred: true })
  f.synchronize()
  f.callbacks.abort = kind => {
    if (kind !== 'fore') return
    f.callbacks.abort = undefined
    f.synchronize(
      image([lane('fore', { effectId: 'f'.repeat(32), playSequence: 3, frame: 2, beginAnimationMs: 330 })], {
        sequence: 3,
      }),
      3,
    )
  }
  assert.equal(f.synchronize(image([], { sequence: 2 }), 2), false)
  f.release()
  await f.controller.settled()
  assert.equal(f.trace.length > 0, true)
  assert.equal(
    f.trace.every(row => row.frame === 2),
    true,
  )
  assert.equal(f.counts().releases, 2)
  assert.equal(f.controller.snapshot().lanes[0].effectId, 'f'.repeat(32))
})
test('source timeline tuple permits clock progress but rejects a different image at the same tuple', async t => {
  const f = fixture(t)
  f.synchronize()
  await f.controller.settled()
  assert.throws(() => f.synchronize(image([lane('fore', { frame: 6 }), lane('back', { frame: 8 })]), 1), /tuple reused/)
  assert.equal(f.synchronize(image(undefined, { animationMs: 331 }), 1), true)
  assert.equal(f.counts().loads, 2)
})
test('reentrant create checks the current source pair before publishing either layer', async t => {
  const f = fixture(t, { deferred: true })
  f.synchronize()
  f.callbacks.create = () => {
    f.callbacks.create = undefined
    f.synchronize(image([lane('fore', { index: 1 }), lane('back', { frame: 8 })]), 2)
  }
  f.release()
  await immediate()
  assert.equal(f.counts().loads, 3)
  assert.equal(f.trace.length, 0)
  f.release()
  await f.controller.settled()
  assert.equal(
    f.trace.some(row => row.kind === 'fore' && row.index === 0),
    false,
  )
  assert.deepEqual(
    f.trace.slice(-2).map(row => [row.kind, row.index]),
    [
      ['back', 0],
      ['fore', 1],
    ],
  )
  assert.equal(f.counts().releases, 1)
})
test('reentrant source pose cannot draw a sibling while its current partner is still loading', async t => {
  const f = fixture(t, { deferred: true })
  f.synchronize()
  f.callbacks.pose = () => {
    f.callbacks.pose = undefined
    f.synchronize(image([lane('fore', { index: 1 }), lane('back', { frame: 8 })]), 2)
  }
  f.release()
  await immediate()
  assert.equal(f.counts().loads, 3)
  assert.equal(f.trace.length, 0)
  f.release()
  await f.controller.settled()
  assert.equal(
    f.trace.some(row => row.kind === 'fore' && row.index === 0),
    false,
  )
  assert.deepEqual(
    f.trace.slice(-2).map(row => [row.kind, row.index]),
    [
      ['back', 0],
      ['fore', 1],
    ],
  )
})
export type {}

function damageCatalog(): any {
  const original = catalog().definitions[0]
  return {
    version: 1,
    identity: 'c'.repeat(64),
    definitions: Array.from({ length: 11 }, (_, id) => ({
      ...clone(original),
      id,
      identity: (id + 1).toString(16).repeat(64),
      blend: id === 0 ? 'normal' : 'add',
      layers: [clone(original.layers[0])],
    })),
  }
}
function damageImage(rows: any[] = [lane('fore', { namespace: 'damage', definitionId: 0, rotation: 0 })]): any {
  return image(rows, { version: 2, profile: 'source-damage-overlay-presentation-v2', damageCatalog: damageCatalog() })
}
test('native damage image uses an explicit separate eleven-definition catalog and refuses selector confusion', () => {
  const value = damageImage(),
    parsed = api.readOriginalOverlayPresentation(value)
  assert.equal(parsed.version, 2)
  assert.equal(parsed.lanes[0].definitionId, 0)
  assert.equal(Object.isFrozen(parsed.damageCatalog.definitions), true)
  for (const mutate of [
    (x: any) => {
      x.lanes[0].namespace = 'script'
    },
    (x: any) => {
      x.lanes[0].definitionId = 902
    },
    (x: any) => {
      x.lanes[0].rotation = 1
    },
    (x: any) => {
      x.lanes[0].kind = 'back'
    },
    (x: any) => {
      x.lanes[0].actorId = NPC
    },
    (x: any) => {
      x.lanes[0].frame = 13
    },
    (x: any) => {
      delete x.lanes[0].namespace
    },
    (x: any) => {
      x.damageCatalog.definitions.pop()
    },
    (x: any) => {
      x.damageCatalog.definitions[0].layers.push(clone(x.damageCatalog.definitions[0].layers[0]))
    },
  ]) {
    const candidate = damageImage()
    mutate(candidate)
    assert.throws(() => api.readOriginalOverlayPresentation(candidate), /EyeCandy|overlay presentation/)
  }
  assert.throws(() => api.readScriptEyeCandyCatalog(damageCatalog()), /EyeCandy/)
  assert.throws(() => api.readSpellEyeCandyCatalog(damageCatalog()), /EyeCandy/)
})
test('native damage playback draws current authoritative frames with normal and additive blend', async t => {
  const f = fixture(t)
  f.synchronize(damageImage())
  await f.controller.settled()
  assert.equal(f.trace.at(-1).frame, 5)
  assert.equal(f.trace.at(-1).blend, 'normal')
  const replacement = damageImage([
    lane('fore', {
      namespace: 'damage',
      definitionId: 1,
      rotation: 0,
      effectId: 'f'.repeat(32),
      playSequence: 2,
      frame: 2,
      beginAnimationMs: 396,
    }),
  ])
  replacement.animationMs = 396
  replacement.sequence = 2
  f.synchronize(replacement, 2)
  await f.controller.settled()
  assert.equal(f.trace.at(-1).frame, 2)
  assert.equal(f.trace.at(-1).blend, 'add')
  assert.equal(f.trace.at(-1).sourceScale.effectivePercent, 87)
  assert.deepEqual(f.counts(), { loads: 2, releases: 1, destroys: 1, creates: 2 })
  assert.equal(f.faults.length, 0)
  const empty = damageImage([])
  empty.animationMs = 462
  empty.sequence = 2
  f.synchronize(empty, 3)
  assert.deepEqual(f.counts(), { loads: 2, releases: 2, destroys: 2, creates: 2 })
})
test('native damage and selected spell lanes keep distinct definitions and catalog identity is pinned per context', async t => {
  const f = fixture(t),
    state = damageImage([
      lane('fore', { namespace: 'damage', definitionId: 0, rotation: 0 }),
      lane('back', { namespace: 'spell', definitionId: 902, effectId: 'f'.repeat(32), playSequence: 2, frame: 8 }),
    ])
  state.sequence = 2
  f.synchronize(state)
  await f.controller.settled()
  assert.deepEqual(
    f.trace.slice(-2).map(row => [row.kind, row.frame, row.blend]),
    [
      ['back', 8, undefined],
      ['fore', 5, 'normal'],
    ],
  )
  const changed = clone(state)
  changed.damageCatalog.identity = 'd'.repeat(64)
  assert.throws(() => f.synchronize(changed, 2), /catalog\/clock/)
  assert.equal(f.counts().loads, 2)
  assert.equal(f.faults.length, 0)
})

test('native NPC damage retains its own identity and63 percent scale through detached validation and client playback', async t => {
  const actorId = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
    incarnation = '8'.repeat(32),
    f = fixture(t),
    state = damageImage([
      lane('fore', {
        actorId,
        actorIncarnation: incarnation,
        namespace: 'damage',
        definitionId: 0,
        rotation: 0,
        sourceScale: {
          profile: 'selected-source-overlay-scale-v1',
          nativeCode: 1,
          actorPercent: 100,
          effectivePercent: 63,
        },
      }),
    ])
  assert.equal(api.readOriginalOverlayPresentation(state).lanes[0].actorId, actorId)
  f.synchronize(state, 1, {
    version: 1,
    catalog: catalog(),
    animationMs: 330,
    actors: [
      { id: '0', incarnation: pcIncarnation },
      { id: NPC, incarnation: npcIncarnation },
      { id: actorId, incarnation },
    ],
  })
  await f.controller.settled()
  assert.equal(f.trace.at(-1).sourceScale.effectivePercent, 63)
  assert.equal(f.trace.at(-1).blend, 'normal')
  assert.equal(f.faults.length, 0)
  for (const mutate of [
    (x: any) => {
      x.lanes[0].actorId = 'foreign'
    },
    (x: any) => {
      x.lanes[0].namespace = 'spell'
      x.lanes[0].definitionId = 902
    },
    (x: any) => {
      x.lanes[0].kind = 'back'
    },
    (x: any) => {
      x.lanes[0].sourceScale.effectivePercent = 100
    },
  ]) {
    const bad = clone(state)
    mutate(bad)
    assert.throws(() => api.readOriginalOverlayPresentation(bad), /EyeCandy|overlay presentation/)
  }
})
