// SPDX-License-Identifier: GPL-3.0-or-later
import type Culling from '../dist-types/client/ClientViewportCulling'
import type Sprite from '../dist-types/client/Sprite'
import type Scene from '../dist-types/client/Scene'
import type Pixi from '../dist-types/client/libs/PIXI'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: { Culling: typeof Culling; Sprite: typeof Sprite; PIXI: typeof Pixi }
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {default as Culling} from './client/ClientViewportCulling'",
        "export {default as Sprite} from './client/Sprite'",
        "export {default as PIXI} from './client/libs/PIXI'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-viewport-culling.ts',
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

/** Presentation-only owners and real Pixi bounds; no World or Source authority. */
function fixture() {
  const root = new api.PIXI.Container(),
    other = new api.PIXI.Container(),
    culling = new api.Culling(),
    source = new api.PIXI.TextureSource({ width: 78, height: 40 }),
    texture = new api.PIXI.Texture({ source }),
    owners: Sprite[] = [],
    screen = { x: 0, y: 0, width: 64, height: 64 }
  const make = () => {
    const owner = new api.Sprite({ isometric: {} } as unknown as Scene, 'original-ground')
    owner.meta = { type: 'Tile' }
    owner.setData({ type: 'Tile' })
    owner.iso.texture = texture
    owner.iso.position.set(200, 200)
    root.addChild(owner.iso)
    owners.push(owner)
    return owner
  }
  const floor = make(),
    flags = (owner: Sprite) => [owner.iso.cullable, owner.iso.culled]
  const effect = (read: () => number) => {
    Reflect.set(floor.iso, 'effects', [
      {
        pipe: 'filter',
        filters: [
          {
            enabled: true,
            get padding() {
              return read()
            },
          },
        ],
      },
    ])
  }
  return {
    root,
    other,
    culling,
    floor,
    make,
    flags,
    effect,
    frame() {
      culling.frame(root, screen)
    },
    screen,
    dispose() {
      culling.clear()
      for (const owner of owners) {
        Reflect.set(owner.iso, 'effects', [])
        owner.iso.destroy()
      }
      root.destroy()
      other.destroy()
      texture.destroy()
      source.destroy()
    },
  }
}

test('an effect getter replacing the render callback retires an earlier floor admission before culling', () => {
  const f = fixture()
  try {
    f.frame()
    assert.deepEqual(f.flags(f.floor), [true, true])
    const original = f.floor.iso.onRender
    let calls = 0
    f.effect(() => {
      f.floor.iso.onRender = () => {
        calls++
      }
      return 0
    })
    f.frame()
    assert.deepEqual(f.flags(f.floor), [false, false])
    assert.equal(calls, 0)
    Reflect.set(f.floor.iso, 'effects', [])
    f.floor.iso.onRender = original
    f.frame()
    assert.deepEqual(f.flags(f.floor), [true, true])
  } finally {
    f.dispose()
  }
})

test('late DATA replacement cannot reuse eligibility or invoke an inherited Base getter', () => {
  const f = fixture()
  try {
    f.frame()
    let calls = 0
    const data = Object.assign(
      Object.create({
        get base() {
          calls++
          throw Error('Unsupported Base getter')
        },
      }),
      { type: 'Tile' },
    )
    // Replace the public DATA directly. setData() also refreshes presentation,
    // which would itself invoke this deliberately unsupported getter.
    f.effect(() => {
      f.floor.data = data
      return 0
    })
    f.frame()
    assert.deepEqual(f.flags(f.floor), [false, false])
    assert.equal(calls, 0)
  } finally {
    f.dispose()
  }
})

test('filter expansion changes are read every frame and remove only owned culling flags', () => {
  const f = fixture()
  try {
    let padding = 0
    f.effect(() => padding)
    f.frame()
    assert.deepEqual(f.flags(f.floor), [true, true])
    padding = 50
    f.frame()
    assert.deepEqual(f.flags(f.floor), [false, false])
    padding = 0
    f.frame()
    assert.deepEqual(f.flags(f.floor), [true, true])
  } finally {
    f.dispose()
  }
})

test('detachment, reentry and root replacement restore owned flags without taking over foreign culling', () => {
  const f = fixture()
  try {
    const foreign = f.make()
    foreign.iso.cullable = true
    foreign.iso.culled = true
    f.frame()
    f.root.removeChild(f.floor.iso)
    f.frame()
    assert.deepEqual(f.flags(f.floor), [false, false])
    f.root.addChild(f.floor.iso)
    f.frame()
    assert.deepEqual(f.flags(f.floor), [true, true])
    f.culling.frame(f.other, f.screen)
    assert.deepEqual(f.flags(f.floor), [false, false])
    assert.deepEqual(f.flags(foreign), [true, true])
    f.culling.clear()
    assert.deepEqual(f.flags(foreign), [true, true])
  } finally {
    f.dispose()
  }
})

test('a failing effect read restores every retained floor flag before a subsequent retry', () => {
  const f = fixture()
  try {
    const second = f.make(),
      fault = new Error('Owned effect read failed')
    f.frame()
    f.effect(() => {
      throw fault
    })
    assert.throws(
      () => f.frame(),
      error => error === fault,
    )
    assert.deepEqual(f.flags(f.floor), [false, false])
    assert.deepEqual(f.flags(second), [false, false])
    Reflect.set(f.floor.iso, 'effects', [])
    f.frame()
    assert.deepEqual(f.flags(f.floor), [true, true])
    assert.deepEqual(f.flags(second), [true, true])
  } finally {
    f.dispose()
  }
})

test('an unknown render callback falls back before custom geometry reads', () => {
  const f = fixture()
  try {
    f.frame()
    let reads = 0,
      calls = 0
    // A mod's callback may repair its presentation before Pixi draws it.
    // Culling must leave that unsupported callback alone before reading effects.
    f.floor.iso.onRender = () => {
      calls++
      Reflect.set(f.floor.iso, 'effects', [])
    }
    f.effect(() => {
      reads++
      throw Error('Custom geometry is not ready before onRender')
    })
    assert.doesNotThrow(() => f.frame())
    assert.deepEqual(f.flags(f.floor), [false, false])
    assert.equal(reads, 0)
    assert.equal(calls, 0)
  } finally {
    f.dispose()
  }
})
