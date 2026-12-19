// SPDX-License-Identifier: GPL-3.0-or-later
// Owned public documents only; no retail ART, Container facts or inventory.
import type * as Presentation from '../dist-types/shared/entity/NativeContainerPresentation'
import type * as Items from '../dist-types/shared/entity/NativeItemPresentation'
import type Entity from '../dist-types/shared/entity/Entity'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof Presentation, items: typeof Items
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export * as api from './shared/entity/NativeContainerPresentation'; export * as items from './shared/entity/NativeItemPresentation';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-container-presentation.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ api, items } = compiled.exports)
})
function source() {
  return {
    Base: {
      type: 'Container',
      prototype: 300001,
      flags: ['SeeThrough', 'Invulnerable', 'NoBlock', 'Inventory'],
      location: [80, 81],
      offset: [7, -4],
      nameIndex: 1200,
      descIndex: 900001,
      material: 2,
      soundEffect: 8025,
      category: 0,
      health: { points: 100, adjustment: 4, damage: 2 },
      privateSource: 'owned-private-source',
    },
    Visual: {
      classes: {
        current: {
          type: 'Container',
          artIdentityVersion: 1,
          resourcePath: 'Original/container/owned-pile',
          rawId: 0x70000000,
          stage: 'North',
          rotation: 0,
          frame: 0,
          palette: 0,
          variant: 0,
          flipped: false,
          originalFlags: 0,
          iso: { x: 1, y: 2, z: 0 },
        },
        inventory: { privateInventoryArt: 'owned-private-art' },
      },
      render: { flags: ['Translucent'], alpha: 255, color: 16777215, scale: 100 },
      light: { flags: ['Day'], color: '#ffffff', radius: 1 },
      privateCache: 'owned-private-cache',
    },
    Container: {
      flags: ['Locked', 'NeverLocked'],
      keyId: 4402,
      lockDifficulty: 99,
      inventoryIndex: 1,
      inventory: [{ id: 'owned-private-holder/item.json', slot: 0 }],
      inventorySource: 999,
      notifyNpc: 6428,
    },
    Script: { attachments: [{ scriptId: 'owned:secret', flags: 123 }] },
  }
}
const document = () => api.nativeContainerTemplateDocument(source())
const rejected = (value: unknown) =>
  assert.throws(
    () => api.readNativeContainerTemplateDocument(value),
    /Invalid authoritative native container presentation/,
  )

test('source Container factory copies only Base/Visual public fields and never traverses inventory or gameplay graphs', () => {
  const raw = source(),
    expected = api.nativeContainerTemplateText(raw)
  for (const key of ['Container', 'Script'])
    Object.defineProperty(raw, key, {
      get() {
        throw Error(`private ${key} must not be read`)
      },
    })
  Object.defineProperty(raw.Base, 'health', {
    get() {
      throw Error('private health must not be read')
    },
  })
  Object.defineProperty(raw.Visual, 'privateCache', {
    get() {
      throw Error('private cache must not be read')
    },
  })
  Object.defineProperty(raw.Visual.classes, 'inventory', {
    get() {
      throw Error('private inventory art must not be read')
    },
  })
  const projection = api.nativeContainerTemplateDocument(raw),
    text = api.nativeContainerDocumentText(projection)
  assert.equal(Object.keys(projection).join(','), 'Base,Visual')
  assert.equal(text, expected)
  for (const forbidden of [
    'Container":{',
    'Script',
    'attachments',
    'owned:secret',
    'inventoryIndex',
    'inventorySource',
    'keyId',
    'lockDifficulty',
    'notifyNpc',
    'private',
    'health',
  ]) {
    assert.equal(text.includes(forbidden), false, forbidden)
  }
  assert.equal(projection.Base.type, 'Container')
  assert.equal(projection.Base.prototype, 300001)
  assert.equal(projection.Base.flags.join(','), 'Dynamic,Invulnerable,NoBlock,SeeThrough')
})

test('public Container identity normalizes source pose and mutable flags while preserving source render selectors', () => {
  const raw = source(),
    first = api.nativeContainerTemplateText(raw)
  raw.Base.location = [100, 101]
  raw.Base.offset = [-12, 88]
  raw.Base.flags.push('Destroyed', 'Off', 'Wading')
  raw.Container.inventory[0].id = 'another-private-holder'
  raw.Container.inventoryIndex = 9
  raw.Container.keyId = 999
  assert.equal(api.nativeContainerTemplateText(raw), first)
  const projection = api.nativeContainerTemplateDocument(raw)
  assert.equal(projection.Base.location.join(','), '0,0')
  assert.equal(projection.Base.offset.join(','), '0,0')
  assert.equal(projection.Visual.classes.current.flipped, false)
  assert.equal(projection.Visual.classes.current.originalFlags, 0)
  assert.equal(projection.Visual.render.alpha, 255)
  assert.equal(projection.Visual.light!.radius, 1)
  const withoutPose = source()
  Reflect.deleteProperty(withoutPose.Base, 'location')
  Reflect.deleteProperty(withoutPose.Base, 'offset')
  assert.equal(
    api.nativeContainerTemplateText(withoutPose),
    first,
    'native null source LOCATION needs no invented placement',
  )
})

test('Container artwork retains nonzero resolved stage/frame/palette selectors and permits source ART normalization', () => {
  const raw = source()
  Object.assign(raw.Visual.classes.current, {
    rawId: 0x7000c830,
    rotation: 1,
    stage: 'NorthEast',
    frame: 3,
    palette: 3,
    variant: 3,
  })
  const projection = api.nativeContainerTemplateDocument(raw),
    current = projection.Visual.classes.current
  assert.equal(current.rawId, 0x7000c830)
  assert.equal(current.rotation, 1)
  assert.equal(current.stage, 'NorthEast')
  assert.equal(current.frame, 3)
  assert.equal(current.palette, 3)
  assert.equal(current.variant, 3)
  assert.equal(api.nativeContainerDocumentText(projection), api.nativeContainerTemplateText(raw))
  // Family7 single-rotation storage may normalize a requested raw rotation to0.
  // Payload/availability proof belongs to the source provider, not this codec.
  Object.assign(raw.Visual.classes.current, { rotation: 0, stage: 'North', palette: 0, variant: 0 })
  const normalized = api.nativeContainerTemplateDocument(raw)
  assert.equal(normalized.Visual.classes.current.rawId, 0x7000c830)
  assert.equal(normalized.Visual.classes.current.rotation, 0)
  assert.equal(normalized.Visual.classes.current.palette, 0)
})

test('strict wire rejects Container inventory, gameplay fields, mutable state and unknown nested presentation data', () => {
  const mutations: readonly ((value: Presentation.NativeContainerTemplateDocument) => void)[] = [
    value => {
      Reflect.set(value, 'Container', { inventory: [{ id: 'private', slot: 0 }] })
    },
    value => {
      Reflect.set(value, 'Item', { parent: 'private' })
    },
    value => {
      Reflect.set(value, 'Script', { attachments: [] })
    },
    value => {
      Reflect.set(value.Base, 'health', { points: 100 })
    },
    value => {
      Reflect.set(value.Base, 'inventoryIndex', 1)
    },
    value => {
      value.Base.location = [1, 0]
    },
    value => {
      value.Base.offset = [0, 1]
    },
    value => {
      value.Base.flags.push('Inventory')
    },
    value => {
      value.Base.flags.push('Destroyed')
    },
    value => {
      value.Base.flags.push('Off')
    },
    value => {
      value.Base.flags.push('Wading')
    },
    value => {
      value.Base.flags = value.Base.flags.filter(flag => flag !== 'Dynamic')
    },
    value => {
      Reflect.set(value.Visual.classes, 'inventory', {})
    },
    value => {
      Reflect.set(value.Visual.classes.current, 'sprite', {})
    },
    value => {
      Reflect.set(value.Visual.render, 'private', 1)
    },
    value => {
      Reflect.set(value.Visual.light!, 'private', 1)
    },
  ]
  for (const mutate of mutations) {
    const value = document()
    mutate(value)
    rejected(value)
  }
  rejected(source())
})

test('family7 ART identity is exact and every required Container selector must be supplied', () => {
  const current = document().Visual.classes.current
  for (const key of [
    'type',
    'artIdentityVersion',
    'resourcePath',
    'rawId',
    'stage',
    'rotation',
    'frame',
    'palette',
    'variant',
    'flipped',
    'originalFlags',
  ]) {
    const value = document()
    Reflect.deleteProperty(value.Visual.classes.current, key)
    rejected(value)
    const raw = source()
    Reflect.deleteProperty(raw.Visual.classes.current, key)
    assert.throws(() => api.nativeContainerTemplateDocument(raw), /artwork identity\/selectors/)
  }
  for (const [key, invalid] of [
    ['type', 'Item'],
    ['artIdentityVersion', 2],
    ['rawId', 0x60000000],
    ['rawId', -1],
    ['rawId', 0x100000000],
    ['resourcePath', 'Original/item/owned-pile'],
    ['resourcePath', 'Original/container/../secret'],
    ['resourcePath', 'Original/container//owned-pile'],
    ['resourcePath', 'Original/container/ owned-pile'],
    ['resourcePath', 'Original/container/C:\\secret'],
    ['resourcePath', 'Original/container/'],
    ['rotation', 8],
    ['rotation', 1.5],
    ['stage', 'South'],
    ['frame', 32],
    ['frame', -1],
    ['palette', 4],
    ['variant', 1],
    ['flipped', true],
    ['flipped', 0],
    ['originalFlags', 1],
  ] as const) {
    const value = document()
    Reflect.set(value.Visual.classes.current, key, invalid)
    rejected(value)
  }
  assert.equal(current.type, 'Container')
  assert.equal(current.artIdentityVersion, 1)
})

test('strict public records reject accessors and malformed dense arrays before evaluating their contents', () => {
  let reads = 0
  const propertyCases: readonly ((value: Presentation.NativeContainerTemplateDocument) => object)[] = [
    value => value.Base,
    value => value.Visual.classes.current,
    value => value.Visual.render,
  ]
  for (const select of propertyCases) {
    const value = document(),
      object = select(value),
      key = object === value.Base ? 'flags' : object === value.Visual.render ? 'alpha' : 'rawId'
    Object.defineProperty(object, key, {
      enumerable: true,
      get() {
        reads++
        throw Error('wire accessor must not run')
      },
    })
    rejected(value)
  }
  for (const [target, key] of [
    ['document', 'Base'],
    ['document', 'Visual'],
    ['Visual', 'classes'],
    ['Visual', 'render'],
    ['Visual', 'light'],
    ['classes', 'current'],
  ] as const) {
    const value = document(),
      object = target === 'document' ? value : target === 'Visual' ? value.Visual : value.Visual.classes
    Object.defineProperty(object, key, {
      enumerable: true,
      get() {
        reads++
        throw Error('wire nested accessor must not run')
      },
    })
    rejected(value)
  }
  const sparseFlags = Array(1),
    sparsePose = Array(2)
  for (const [key, invalid] of [
    ['flags', sparseFlags],
    ['flags', ['Dynamic', 'Dynamic']],
    ['flags', Array(129).fill('x')],
    ['location', sparsePose],
    ['offset', sparsePose],
  ] as const) {
    const value = document()
    Reflect.set(value.Base, key, invalid)
    rejected(value)
  }
  const getterFlags = ['Dynamic']
  Object.defineProperty(getterFlags, '0', {
    get() {
      reads++
      throw Error('flag accessor must not run')
    },
  })
  const value = document()
  value.Base.flags = getterFlags
  rejected(value)
  assert.equal(reads, 0)
})

test('public scalar guards reject nonfinite render/light/origin data and unrelated gameplay identities', () => {
  for (const [target, key, invalid] of [
    ['Base', 'prototype', 0],
    ['Base', 'prototype', 0x80000000],
    ['Base', 'nameIndex', NaN],
    ['Base', 'category', {}],
    ['render', 'alpha', 'invisible'],
    ['render', 'color', Infinity],
    ['light', 'radius', 'far'],
    ['light', 'radius', NaN],
    ['iso', 'x', Infinity],
  ] as const) {
    const value = document(),
      object =
        target === 'Base'
          ? value.Base
          : target === 'render'
            ? value.Visual.render
            : target === 'light'
              ? value.Visual.light!
              : value.Visual.classes.current.iso!
    Reflect.set(object, key, invalid)
    rejected(value)
  }
  for (const type of ['Food', 'Key', 'KeyRing', 'Npc', 'Portal']) {
    const value = document()
    Reflect.set(value.Base, 'type', type)
    rejected(value)
  }
  const symbol = document()
  Reflect.set(symbol.Base, Symbol('private'), 'private')
  rejected(symbol)
})

test('entity projection ignores private component getters and sprite cycles while preserving every Container selector', () => {
  const raw = source(),
    componentFlags = (flags: readonly string[]) => ({ _set: new Set(flags) }),
    entity = {
      base: { ...raw.Base, flags: componentFlags(raw.Base.flags) },
      visual: { ...raw.Visual, render: { ...raw.Visual.render, flags: componentFlags(raw.Visual.render.flags) } },
    }
  for (const key of ['container', 'item', 'prototype', 'script'])
    Object.defineProperty(entity, key, {
      get() {
        throw Error(`private entity ${key} must not run`)
      },
    })
  for (const key of ['health', 'location', 'offset'])
    Object.defineProperty(entity.base, key, {
      get() {
        throw Error(`private or normalized Base.${key} must not run`)
      },
    })
  const sprite: { cycle?: unknown } = {}
  sprite.cycle = sprite
  Reflect.set(entity.visual.classes.current, 'sprite', sprite)
  const projection = api.nativeContainerEntityTemplateDocument(entity as unknown as Entity)
  assert.equal(api.nativeContainerDocumentText(projection), api.nativeContainerTemplateText(raw))
  assert.equal(projection.Visual.classes.current.flipped, false)
  assert.equal(projection.Visual.classes.current.originalFlags, 0)
  entity.base.flags._set.add('Destroyed')
  entity.base.flags._set.add('Wading')
  assert.equal(
    api.nativeContainerDocumentText(api.nativeContainerEntityTemplateDocument(entity as unknown as Entity)),
    api.nativeContainerDocumentText(projection),
  )
})

test('canonical Container text is independent of input key order and returned documents do not alias callers', () => {
  const raw = source(),
    expected = api.nativeContainerTemplateText(raw),
    projection = api.nativeContainerTemplateDocument(raw)
  const reordered = Object.fromEntries(Object.entries(raw).reverse())
  assert.equal(api.nativeContainerTemplateText(reordered), expected)
  raw.Base.flags.push('DontDraw')
  raw.Visual.classes.current.frame = 1
  raw.Visual.light.flags.push('Night')
  assert.equal(api.nativeContainerDocumentText(projection), expected)
  const read = api.readNativeContainerTemplateDocument(projection)
  projection.Base.flags.push('DontDraw')
  projection.Visual.classes.current.frame = 2
  assert.equal(api.nativeContainerDocumentText(read), expected)
})

test('Container SDK remains isolated from NativeItemType and never grants native item presentation admission', () => {
  const value = document()
  assert.throws(() => items.readNativeItemTemplateDocument(value), /native item presentation/)
  assert.throws(() => items.nativeItemTemplateDocument(source()), /native item presentation/)
  const raw = source()
  Reflect.set(raw.Base, 'type', 'Food')
  Reflect.set(raw.Visual.classes.current, 'type', 'Item')
  Reflect.set(raw.Visual.classes.current, 'rawId', 0x60000000)
  Reflect.set(raw.Visual.classes.current, 'resourcePath', 'Original/item/owned-herb')
  assert.equal(items.nativeItemTemplateDocument(raw).Base.type, 'Food')
  assert.throws(() => api.nativeContainerTemplateDocument(raw), /native container presentation/)
})
