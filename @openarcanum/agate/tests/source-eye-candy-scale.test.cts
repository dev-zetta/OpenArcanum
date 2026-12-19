// SPDX-License-Identifier: GPL-3.0-or-later
// Scale DTO/geometry only. Authoritative source lanes own frame and retirement;
// legacy transient events deliberately have no sourceScale extension.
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
        "export * from './@openarcanum/agate/src/shared/render/ScriptEyeCandy'",
        "export * from './@openarcanum/agate/src/client/ClientScriptEyeCandySprites'",
        "export {default as Controller} from './@openarcanum/agate/src/client/ClientSpellEyeCandy'",
        "export {Container,Texture} from 'pixi.js'",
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
const sourceScale = (code = 3): any => ({
  profile: 'selected-source-overlay-scale-v1',
  nativeCode: code,
  actorPercent: 100,
  effectivePercent: code === 3 ? 87 : 100,
})
const pose = { x: 200, y: 300, depth: 10, scale: 1.5, visible: true }
const frame = { width: 101, height: 75, hotspot: [25, -13] }
function catalog(options: { scalePercent?: 50 | 100 } = {}): any {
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
        scalePercent: options.scalePercent ?? 100,
        blend: 'add',
        fps: 15,
        frameCount: 3,
        layers: [layer('fore'), layer('back')],
      },
    ],
  }
}
function event(sequence = 1, extras: any = {}): any {
  return {
    version: 1,
    epoch: 3,
    mapId: 'Owned',
    mapEpoch: 2,
    sequence,
    revision: 1,
    effectId: 'effect-' + sequence,
    definitionId: 902,
    catalogIdentity: 'a'.repeat(64),
    actorId: '0',
    actorIncarnation: 'pc-one',
    rotation: 4,
    beginAnimationMs: 0,
    overlaySlots: { fore: 0, back: 0 },
    ...extras,
  }
}
function fixture(t: import('node:test').TestContext, options: { scalePercent?: 50 | 100 } = {}) {
  const parent = new api.Container(),
    groups = api.createScriptEyeCandySpriteGroups(parent),
    definition = catalog(options),
    faults: unknown[] = [],
    loads: any[] = [],
    updates: any[] = []
  const texture = api.Texture.EMPTY,
    frames = Array.from({ length: 3 }, (_, index) => ({ ...frame, hotspot: [...frame.hotspot], texture, index }))
  let released = 0
  const actor = { allocation: {}, isCurrent: () => true, pose: () => ({ ...pose }) }
  const controller = new api.Controller({
    epoch: 3,
    mapId: 'Owned',
    mapEpoch: 2,
    isCurrent: () => true,
    actor: () => actor,
    async load(def: any, layer: any, rotation: number) {
      loads.push({ def, layer, rotation })
      return {
        sourceHash: layer.sourceHash,
        frames,
        release() {
          released++
        },
      }
    },
    create(kind: 'fore' | 'back', slot: number) {
      const drawable = groups.create(kind, slot)
      return {
        update(...args: any[]) {
          const [f, p, percent] = args
          updates.push({ frame: f, pose: p, percent, argumentCount: args.length })
          drawable.update(f, p, percent)
        },
        destroy() {
          drawable.destroy()
        },
      }
    },
    fault(error: unknown) {
      faults.push(error)
    },
  })
  const state = (animationMs = 0) => ({
    version: 1,
    catalog: definition,
    animationMs,
    actors: [{ id: '0', incarnation: 'pc-one' }],
  })
  controller.synchronize(state(), 1)
  t.after(() => {
    controller.dispose()
    groups.dispose()
    parent.destroy({ children: true })
  })
  return { controller, groups, loads, updates, faults, frames, released: () => released }
}

test('native drawing table is independent from MES scale keys and validates its selector without coercion', () => {
  assert.deepEqual(
    Array.from({ length: 8 }, (_, code) => api.sourceEyeCandyDrawingPercent(code)),
    [50, 63, 75, 87, 100, 130, 160, 200],
  )
  for (const value of [-1, 8, 3.1, NaN, Infinity, '3', new Number(3)])
    assert.throws(() => api.sourceEyeCandyDrawingPercent(value), { code: 'INVALID_SCRIPT_EYE_CANDY' })
})
test('selected source scale is exact detached own data and refuses unsupported actor percentages or geometry profiles', () => {
  const raw = sourceScale(),
    parsed = api.readSourceEyeCandyScale(raw)
  raw.nativeCode = 4
  assert.deepEqual(parsed, sourceScale())
  assert.equal(Object.isFrozen(parsed), true)
  for (const extra of [
    { profile: 'modern' },
    { nativeCode: 2 },
    { nativeCode: 4, effectivePercent: 87 },
    { actorPercent: 99 },
    { actorPercent: 100.1 },
    { effectivePercent: 87.01 },
    { effectivePercent: 100 },
    { shrunk: true },
    { wading: true },
    { waterWalking: true },
    { extra: 0 },
  ])
    assert.throws(() => api.readSourceEyeCandyScale({ ...sourceScale(), ...extra }), {
      code: 'INVALID_SCRIPT_EYE_CANDY',
    })
  let calls = 0
  const getter = sourceScale()
  Object.defineProperty(getter, 'nativeCode', {
    get() {
      calls++
      return 3
    },
  })
  assert.throws(() => api.readSourceEyeCandyScale(getter), { code: 'INVALID_SCRIPT_EYE_CANDY' })
  assert.throws(
    () =>
      api.readSourceEyeCandyScale(
        new Proxy(sourceScale(), {
          ownKeys() {
            calls++
            throw Error('replacement trap')
          },
        }),
      ),
    { code: 'INVALID_SCRIPT_EYE_CANDY' },
  )
  assert.equal(calls, 0)
})
test('source PC87 and NPC100 use the same frame with separate F32 hotspot and dimensions and no local double scale', () => {
  assert.deepEqual(api.scriptEyeCandyFrameGeometry(frame, pose, 100, sourceScale()), {
    x: 178,
    y: 311,
    width: 88,
    height: 65,
  })
  assert.deepEqual(api.scriptEyeCandyFrameGeometry(frame, pose, 100, sourceScale(4)), {
    x: 175,
    y: 313,
    width: 101,
    height: 75,
  })
  const p = { x: 100.25, y: 200.5, depth: 0, scale: 1, visible: true }
  assert.deepEqual(api.scriptEyeCandyFrameGeometry({ width: 7, height: 5, hotspot: [-7, -5] }, p, 100, sourceScale()), {
    x: 106.25,
    y: 204.5,
    width: 6,
    height: 4,
  })
  assert.throws(() => api.scriptEyeCandyFrameGeometry(frame, pose, 50, sourceScale()), /source scale/)
})
test('legacy50 and100 geometry retains its prior actor percentage and nearest-even order', () => {
  const p = { x: 100.25, y: 200.5, depth: 0, scale: 1, visible: true }
  assert.deepEqual(api.scriptEyeCandyFrameGeometry({ width: 7, height: 5, hotspot: [-7, -5] }, p, 50), {
    x: 104.25,
    y: 202.5,
    width: 4,
    height: 2,
  })
  assert.deepEqual(
    api.scriptEyeCandyFrameGeometry({ width: 101, height: 101, hotspot: [-1, 1] }, { ...p, scale: 0.99 }, 50),
    { x: 100.25, y: 200.5, width: 49, height: 49 },
  )
  assert.deepEqual(api.scriptEyeCandyFrameGeometry(frame, { ...pose, scale: 1 }, 100), {
    x: 175,
    y: 313,
    width: 101,
    height: 75,
  })
})
test('real Pixi drawables reuse one texture while selected source scale changes only geometry', () => {
  const parent = new api.Container(),
    groups = api.createScriptEyeCandySpriteGroups(parent),
    texture = api.Texture.EMPTY,
    resource = { ...frame, texture }
  try {
    groups.create('fore', 0).update(resource, pose, 100, sourceScale())
    groups.create('fore', 1).update(resource, pose, 100, sourceScale(4))
    const [pc, npc] = groups.fore.children
    assert.equal(pc.texture === texture && npc.texture === texture, true, 'same admitted texture is reused')
    assert.deepEqual([pc.x, pc.y, npc.x, npc.y], [178, 311, 175, 313])
    assert.equal(Math.abs(pc.scale.x * frame.width - 88) < 1e-9, true)
    assert.equal(Math.abs(pc.scale.y * frame.height - 65) < 1e-9, true)
    assert.equal(npc.scale.x, 1)
    assert.equal(npc.scale.y, 1)
    assert.equal(pc.eventMode, 'none')
    assert.equal(pc.blendMode, 'add')
  } finally {
    groups.dispose()
    parent.destroy({ children: true })
  }
  assert.equal(texture.destroyed, false)
})
test('source scale DTO refuses inherited fields missing actor proof and symbol fields', () => {
  assert.throws(() => api.readSourceEyeCandyScale(Object.create(sourceScale())), { code: 'INVALID_SCRIPT_EYE_CANDY' })
  assert.throws(() => api.readSourceEyeCandyScale({ ...sourceScale(), [Symbol('private')]: 1 }), {
    code: 'INVALID_SCRIPT_EYE_CANDY',
  })
  const missing = sourceScale()
  delete missing.actorPercent
  assert.throws(() => api.readSourceEyeCandyScale(missing), { code: 'INVALID_SCRIPT_EYE_CANDY' })
  const nullRecord = Object.assign(Object.create(null), sourceScale(4))
  assert.deepEqual(api.readSourceEyeCandyScale(nullRecord), sourceScale(4))
})
test('source geometry refuses unsupported frames and altered scale while explicit actor proof avoids local double scale', () => {
  for (const f of [
    { ...frame, width: 0 },
    { ...frame, height: 1.5 },
    { ...frame, width: 65537 },
    { ...frame, hotspot: [0.5, 0] },
    { ...frame, hotspot: [0, Infinity] },
  ])
    assert.throws(() => api.scriptEyeCandyFrameGeometry(f, pose, 100, sourceScale()), /geometry is unsupported/)
  assert.throws(() => api.scriptEyeCandyFrameGeometry(frame, pose, 100, { ...sourceScale(), effectivePercent: 100 }), {
    code: 'INVALID_SCRIPT_EYE_CANDY',
  })
  assert.deepEqual(api.scriptEyeCandyFrameGeometry(frame, { ...pose, scale: 2 }, 100, sourceScale()), {
    x: 178,
    y: 311,
    width: 88,
    height: 65,
  })
})
test('legacy spell script and shared event readers reject sourceScale before reading the unknown field', () => {
  let getterCalls = 0
  for (const value of [sourceScale(), sourceScale(4), undefined]) {
    const spell = event(1, { sourceScale: value }),
      script = event(1, { definitionId: 35, sourceScale: value })
    for (const read of [
      () => api.readSpellEyeCandyEvent(spell),
      () => api.readScriptEyeCandyEvent(script),
      () => api.readEyeCandyPlaybackEvent({ namespace: 'spell', event: spell }),
      () => api.readEyeCandyPlaybackAction({ namespace: 'script', event: script }),
    ])
      assert.throws(read, { code: 'INVALID_SCRIPT_EYE_CANDY' })
  }
  const getter = event()
  Object.defineProperty(getter, 'sourceScale', {
    get() {
      getterCalls++
      return sourceScale()
    },
  })
  assert.throws(() => api.readSpellEyeCandyEvent(getter), { code: 'INVALID_SCRIPT_EYE_CANDY' })
  assert.equal(getterCalls, 0)
  const shared = api.readEyeCandyPlaybackEvent({ namespace: 'spell', event: event() })
  assert.equal(Object.hasOwn(shared.event, 'sourceScale'), false)
  const standalone = event()
  delete standalone.overlaySlots
  assert.deepEqual(api.readSpellEyeCandyEvent(standalone), standalone)
})
test('actual legacy controller rejects sourceScale before resource loading or consuming a valid sequence', async t => {
  const f = fixture(t)
  for (const code of [3, 4])
    assert.throws(() => f.controller.accept(event(1, { sourceScale: sourceScale(code) })), {
      code: 'INVALID_SCRIPT_EYE_CANDY',
    })
  assert.equal(f.loads.length, 0)
  assert.equal(f.updates.length, 0)
  assert.equal(f.controller.snapshot().effects.length, 0)
  assert.equal(f.controller.accept(event()), true)
  await f.controller.settled()
  assert.equal(f.loads.length, 2)
  assert.equal(f.updates.length, 2)
  assert.equal(f.faults.length, 0)
})
test('actual legacy50 and100 playback retains three-argument drawing texture identity and prior lifetime', async t => {
  for (const percent of [50, 100] as const) {
    const f = fixture(t, { scalePercent: percent })
    assert.equal(f.controller.accept(event()), true)
    await f.controller.settled()
    assert.equal(f.loads.length, 2)
    assert.equal(f.updates.length, 2)
    assert.equal(
      f.updates.every(row => row.argumentCount === 3 && row.percent === percent && row.frame === f.frames[0]),
      true,
    )
    const sprite = f.groups.fore.children[0]
    assert.equal(sprite.texture === api.Texture.EMPTY, true)
    assert.deepEqual([sprite.x, sprite.y], percent === 50 ? [181, 310] : [162, 320])
    assert.equal(f.faults.length, 0)
    f.controller.advance(197)
    assert.equal(f.controller.snapshot().effects.length, 1)
    f.controller.advance(198)
    assert.equal(f.controller.snapshot().effects.length, 0)
    assert.equal(f.released(), 2)
  }
})

export type {}

test('small native damage scale preserves original drawing code1 at63 percent without MES remapping', () => {
  const scale = { profile: 'selected-source-overlay-scale-v1', nativeCode: 1, actorPercent: 100, effectivePercent: 63 }
  assert.deepEqual(api.readSourceEyeCandyScale(scale), scale)
  for (const percent of [50, 75, 87, 100])
    assert.throws(() => api.readSourceEyeCandyScale({ ...scale, effectivePercent: percent }), {
      code: 'INVALID_SCRIPT_EYE_CANDY',
    })
  const result = api.scriptEyeCandyFrameGeometry(
    { width: 100, height: 100, hotspot: [0, 0] },
    { x: 0, y: 0, depth: 0, scale: 1, visible: true },
    100,
    scale,
  )
  assert.equal(result.width, 63)
  assert.equal(result.height, 63)
})
