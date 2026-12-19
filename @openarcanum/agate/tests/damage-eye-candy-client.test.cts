// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/client/ClientScriptEyeCandySprites';export {default as Controller} from './@openarcanum/agate/src/client/ClientScriptEyeCandy';export {Container,Texture} from 'pixi.js';",
        resolveDir: path.resolve(__dirname, '../../..'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
test('real Pixi overlay sprites honor normal and additive blend independently while retaining texture and source geometry', () => {
  const parent = new api.Container(),
    groups = api.createScriptEyeCandySpriteGroups(parent),
    frame = { width: 8, height: 8, hotspot: [2, 3], texture: api.Texture.EMPTY },
    pose = { x: 20, y: 30, depth: 1, scale: 1, visible: true }
  try {
    const normal = groups.create('fore', 0),
      add = groups.create('fore', 1)
    normal.update(frame, pose, 100, undefined, 'normal')
    add.update(frame, pose, 100)
    assert.deepEqual(
      groups.fore.children.map((s: any) => s.blendMode),
      ['normal', 'add'],
    )
    assert.equal(
      groups.fore.children.every((s: any) => s.texture === frame.texture),
      true,
    )
    assert.deepEqual(
      groups.fore.children.map((s: any) => [s.x, s.y]),
      [
        [18, 27],
        [18, 27],
      ],
    )
    assert.throws(() => normal.update(frame, pose, 100, undefined, 'multiply' as any), /blend/)
  } finally {
    groups.dispose()
    parent.destroy({ children: true })
  }
  assert.equal(api.Texture.EMPTY.destroyed, false)
})
test('client playback forwards declared normal blending to its drawable without granting native damage IDs a script selector', async () => {
  const parent = new api.Container(),
    groups = api.createScriptEyeCandySpriteGroups(parent),
    resourcePath = 'Original/eye_candy/Owned_F',
    prefix = 'Gfx/2D/' + resourcePath,
    errors: unknown[] = []
  const definition = {
    id: 35,
    identity: 'b'.repeat(64),
    scalePercent: 100,
    blend: 'normal',
    fps: 15,
    frameCount: 2,
    layers: [
      {
        kind: 'fore',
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
      },
    ],
  }
  const actor = {
      allocation: {},
      isCurrent: () => true,
      pose: () => ({ x: 0, y: 0, depth: 1, scale: 1, visible: true }),
    },
    controller = new api.Controller({
      epoch: 1,
      mapId: 'Owned',
      isCurrent: () => true,
      actor: () => actor,
      async load() {
        return {
          sourceHash: '1'.repeat(64),
          frames: Array.from({ length: 2 }, (_, index) => ({
            index,
            width: 8,
            height: 8,
            hotspot: [0, 0],
            texture: api.Texture.EMPTY,
          })),
          release() {},
        }
      },
      create: groups.create,
      fault: (e: unknown) => errors.push(e),
    })
  try {
    controller.synchronize(
      {
        version: 1,
        catalog: { version: 1, identity: 'a'.repeat(64), definitions: [definition] },
        animationMs: 0,
        actors: [{ id: '0', incarnation: 'owned-pc' }],
      },
      1,
    )
    const event = {
      version: 1,
      epoch: 1,
      mapId: 'Owned',
      sequence: 1,
      revision: 1,
      effectId: 'owned-normal',
      definitionId: 35,
      catalogIdentity: 'a'.repeat(64),
      actorId: '0',
      actorIncarnation: 'owned-pc',
      rotation: 0,
      beginAnimationMs: 0,
    }
    assert.equal(controller.accept(event), true)
    await controller.settled()
    assert.equal(groups.fore.children[0].blendMode, 'normal')
    assert.deepEqual(errors, [])
    assert.throws(
      () => controller.accept({ ...event, sequence: 2, effectId: 'native-id-is-not-sdk', definitionId: 0 }),
      { code: 'INVALID_SCRIPT_EYE_CANDY' },
    )
  } finally {
    controller.dispose()
    groups.dispose()
    parent.destroy({ children: true })
  }
})
