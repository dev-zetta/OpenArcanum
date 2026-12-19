// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let ClientObjectLights, readLightProjection, createLightProjectionResource
const adapters: any[] = []
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `
    export {default as ClientObjectLights} from './@openarcanum/agate/src/client/ClientObjectLights';
    export * from './@openarcanum/agate/src/shared/render/LightProjection';`,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'client-object-lights-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'client-object-lights-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  ;({ ClientObjectLights, readLightProjection, createLightProjectionResource } = compiled.exports)
})
afterEach(async () => {
  for (const adapter of adapters.splice(0)) adapter.dispose()
  await new Promise<void>(resolve => setImmediate(resolve))
})
const SOURCE = 'a'.repeat(64),
  ATLAS = 'b'.repeat(64),
  META = 'c'.repeat(64),
  STAGE = 'd'.repeat(64)
function resource(frame = 0, type = 'Light', aid = (0x90000000 | (frame << 12)) >>> 0) {
  return createLightProjectionResource({
    descriptor: {
      type,
      artIdentityVersion: 1,
      rawId: aid,
      resourcePath: `Original/owned/light-${type}`,
      stage: 'North',
      frame,
      palette: 0,
    },
    sourceHash: SOURCE,
    metaHash: META,
    stageHash: STAGE,
    atlasHash: ATLAS,
  })
}
function row(id: string, asset: any, rgb = [100, 120, 140], location = [0, 0]) {
  return { id, resource: asset.key, location, offset: [0, 0], rgb, enabled: true, dark: false }
}
function frame(revision: number, resources: any[], emitters: any[], extra = {}) {
  return { version: 1, epoch: 7, mapId: 'Owned', revision, resources, emitters, ...extra }
}
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
function fixture() {
  let current = true
  const calls: string[] = [],
    released: string[] = [],
    loads: string[] = [],
    all: any[] = []
  const layer = {
    destroyed: false,
    failRed: -1,
    onCreate: null as (() => void) | null,
    order: [] as any[],
    setLightOrder(handles) {
      this.order = [...handles]
    },
    createLight(value, texture, hotspot) {
      if (value.rgb[0] === this.failRed) {
        this.failRed = -1
        throw new Error('owned backend write failed')
      }
      let destroyed = false,
        state = capture(value, texture, hotspot)
      const light = {
        get destroyed() {
          return destroyed
        },
        get snapshot() {
          if (destroyed) throw new Error('retired')
          return state
        },
        update(next, nextTexture, nextHotspot) {
          if (destroyed) throw new Error('retired')
          if (next.rgb[0] === layer.failRed) {
            layer.failRed = -1
            throw new Error('owned backend write failed')
          }
          calls.push('update')
          state = capture(next, nextTexture, nextHotspot)
        },
        destroy() {
          if (!destroyed) {
            destroyed = true
            calls.push('destroy')
          }
        },
      }
      calls.push('create')
      all.push(light)
      this.onCreate?.()
      return light
    },
  }
  function capture(value, texture, hotspot) {
    return {
      position: {
        x: 40 * (value.location[0] - value.location[1]) + value.offset[0],
        y: 20 * (value.location[0] + value.location[1]) + value.offset[1],
      },
      hotspot: { x: hotspot[0], y: hotspot[1] },
      rgb: [...value.rgb],
      enabled: value.enabled,
      dark: value.dark,
      frame: { x: texture.frame, y: 0, width: 2, height: 2 },
      original: { width: 2, height: 2 },
    }
  }
  const host = {
    epoch: 7,
    mapId: 'Owned',
    layer,
    isCurrent: () => current,
    async loadResource(asset) {
      loads.push(asset.key)
      return loaded(asset)
    },
  }
  function loaded(asset, options: { badHash?: boolean; badAtlas?: boolean; failRelease?: boolean } = {}) {
    return {
      texture: { destroyed: false, source: { destroyed: false }, frame: asset.descriptor.frame },
      hotspot: [0, 0],
      sourceHash: options.badHash ? 'c'.repeat(64) : asset.sourceHash,
      atlasHash: options.badAtlas ? 'c'.repeat(64) : asset.atlasHash,
      release() {
        released.push(asset.key)
        if (options.failRelease) throw new Error('owned lease release failed')
      },
    }
  }
  const adapter = new ClientObjectLights(host)
  adapters.push(adapter)
  return {
    adapter,
    host,
    layer,
    calls,
    released,
    loads,
    all,
    loaded,
    stale() {
      current = false
    },
  }
}

test('projection captures verified source selectors, used resources and explicit emitter order', () => {
  const second = resource(1),
    light = resource(),
    input = frame(1, [light, second], [row('b', second), row('a', light)])
  const captured = readLightProjection(input)
  input.emitters[0].rgb[0] = 0
  input.emitters.reverse()
  assert.deepEqual(
    captured.emitters.map(entry => entry.id),
    ['b', 'a'],
  )
  assert.equal(captured.emitters[0].rgb[0], 100)
  assert.equal(captured.resources[1].descriptor.rawId, 0x90001000)
  assert.equal(
    Object.isFrozen(captured) &&
      Object.isFrozen(captured.resources[0].descriptor) &&
      Object.isFrozen(captured.emitters[0].location),
    true,
  )
  const reordered = { ...light.descriptor, rawId: 0x90000200, stage: 'NorthEast', rotation: 1 }
  assert.notEqual(
    createLightProjectionResource({
      descriptor: reordered,
      sourceHash: SOURCE,
      metaHash: META,
      stageHash: STAGE,
      atlasHash: ATLAS,
    }).key,
    light.key,
  )
})

test('wire rejects unknown/accessor/proxy/sparse/duplicate/foreign resource data before loader work', async () => {
  const f = fixture(),
    asset = resource(),
    valid = frame(1, [asset], [row('a', asset)])
  let reads = 0
  const accessor = { ...valid }
  Object.defineProperty(accessor, 'revision', {
    get() {
      reads++
      return 1
    },
    enumerable: true,
  })
  const sparse = new Array(3)
  for (const value of [
    { ...valid, extra: 1 },
    accessor,
    new Proxy(valid, {}),
    { ...valid, resources: [asset, asset] },
    { ...valid, emitters: [row('a', asset), row('a', asset)] },
    { ...valid, emitters: [{ ...row('a', asset), rgb: sparse }] },
    { ...valid, emitters: [{ ...row('a', asset), location: [-1, 0] }] },
    { ...valid, resources: [{ ...asset, key: 'f'.repeat(64) }] },
    { ...valid, resources: [asset], emitters: [] },
    { ...valid, emitters: new Array(8193) },
  ])
    await assert.rejects(f.adapter.apply(value), /Invalid object light projection/)
  assert.equal(reads, 0)
  assert.equal(f.loads.length, 0)
  assert.equal(f.calls.length, 0)
  assert.throws(() => resource(0, 'Light', 0), /unsupported or unresolved/)
  assert.throws(() => resource(0, 'Tile', 0), /unsupported or unresolved/)
})

test('source mask profile rejects ignored flip/palette, mismatched frame and stage/rotation selectors', () => {
  const original = resource()
  for (const change of [
    { flipped: true },
    { palette: 1 },
    { variant: 1 },
    { frame: 1 },
    { rotation: 1 },
    { stage: 'East', rotation: 2 },
    { originalFlags: 1 },
  ]) {
    assert.throws(
      () =>
        createLightProjectionResource({
          descriptor: { ...original.descriptor, ...change },
          sourceHash: SOURCE,
          metaHash: META,
          stageHash: STAGE,
          atlasHash: ATLAS,
        }),
      /ART selector|frame|descriptor|rotation/,
    )
  }
  const valid = createLightProjectionResource({
    descriptor: { ...original.descriptor, rotation: 0, flipped: false, variant: 0, originalFlags: 0 },
    sourceHash: SOURCE,
    metaHash: META,
    stageHash: STAGE,
    atlasHash: ATLAS,
  })
  assert.equal(valid.descriptor.rawId, 0x90000000)
})

test('complete frames update stable handles, replace frames and remove only missing emitters', async () => {
  const f = fixture(),
    first = resource(),
    second = resource(1)
  assert.equal(await f.adapter.apply(frame(1, [first], [row('a', first), row('b', first)])), true)
  const a = f.all[0],
    b = f.all[1]
  assert.equal(await f.adapter.apply(frame(2, [second], [row('b', second, [1, 2, 3], [1, 0])])), true)
  assert.equal(a.destroyed, true)
  assert.equal(b.destroyed, false)
  assert.equal(f.all.length, 2)
  assert.deepEqual(
    f.adapter.snapshot().emitters.map(entry => [entry.id, entry.frame.x, entry.position.x, ...entry.rgb]),
    [['b', 1, 40, 1, 2, 3]],
  )
  assert.deepEqual(f.released, [first.key])
  assert.equal(f.adapter.snapshot().resources, 1)
  assert.equal(await f.adapter.apply(frame(3, [], [])), true)
  assert.equal(b.destroyed, true)
  assert.deepEqual(f.released, [first.key, second.key])
})

test('duplicate revisions require identical complete content and stale/foreign contexts never load', async () => {
  const f = fixture(),
    asset = resource(),
    value = frame(4, [asset], [row('a', asset)])
  await f.adapter.apply(value)
  assert.equal(await f.adapter.apply(value), false)
  await assert.rejects(f.adapter.apply(frame(4, [asset], [row('a', asset, [1, 2, 3])])), /revision was reused/)
  assert.equal(await f.adapter.apply(frame(3, [asset], [row('a', asset)])), false)
  assert.equal(await f.adapter.apply(frame(5, [asset], [row('a', asset)], { epoch: 8 })), false)
  assert.equal(await f.adapter.apply(frame(5, [asset], [row('a', asset)], { mapId: 'Foreign' })), false)
  assert.equal(f.loads.length, 1)
  assert.equal(f.adapter.snapshot().revision, 4)
})

test('one in-flight resource job retains only the latest queued frame and discards stale load completion', async () => {
  const f = fixture(),
    a = resource(),
    b = resource(1),
    c = resource(2),
    pending = deferred<any>()
  f.host.loadResource = async () => {
    throw new Error('captured loader must not be replaced')
  }
  // A new adapter captures this loader once; later host mutation is irrelevant.
  const host = {
    ...f.host,
    async loadResource(asset) {
      f.loads.push(asset.key)
      return asset.key === a.key ? pending.promise : f.loaded(asset)
    },
  }
  const adapter = new ClientObjectLights(host)
  adapters.push(adapter)
  const first = adapter.apply(frame(1, [a], [row('a', a)]))
  const middle = adapter.apply(frame(2, [b], [row('b', b)]))
  const last = adapter.apply(frame(3, [c], [row('c', c)]))
  assert.equal(await middle, false)
  assert.deepEqual(f.loads, [a.key])
  pending.resolve(f.loaded(a))
  assert.equal(await first, false)
  assert.equal(await last, true)
  assert.deepEqual(f.loads, [a.key, c.key])
  assert.deepEqual(f.released, [a.key])
  assert.deepEqual(
    adapter.snapshot().emitters.map(entry => entry.id),
    ['c'],
  )
})

test('approved pixels survive inflight preparation while input DTO mutation cannot change the pending frame', async () => {
  const f = fixture(),
    first = resource(),
    second = resource(1),
    pending = deferred<any>()
  const host = {
    ...f.host,
    async loadResource(asset) {
      return asset.key === second.key ? pending.promise : f.loaded(asset)
    },
  }
  const adapter = new ClientObjectLights(host)
  adapters.push(adapter)
  await adapter.apply(frame(1, [first], [row('a', first)]))
  const input = JSON.parse(JSON.stringify(frame(2, [second], [row('a', second, [1, 2, 3], [2, 0])])))
  const next = adapter.apply(input)
  input.emitters[0].rgb[0] = 200
  input.emitters[0].location[0] = 99
  assert.deepEqual(adapter.snapshot().emitters[0].rgb, [100, 120, 140])
  pending.resolve(f.loaded(second))
  assert.equal(await next, true)
  assert.deepEqual(adapter.snapshot().emitters[0].rgb, [1, 2, 3])
  assert.equal(adapter.snapshot().emitters[0].position.x, 80)
})

test('world expiry or disposal retires old handles and releases a later load without applying it', async () => {
  const f = fixture(),
    first = resource(),
    second = resource(1),
    pending = deferred<any>()
  const host = {
    ...f.host,
    async loadResource(asset) {
      return asset.key === second.key ? pending.promise : f.loaded(asset)
    },
  }
  const adapter = new ClientObjectLights(host)
  adapters.push(adapter)
  await adapter.apply(frame(1, [first], [row('a', first)]))
  const held = f.all[0],
    next = adapter.apply(frame(2, [second], [row('a', second)]))
  f.stale()
  pending.resolve(f.loaded(second))
  assert.equal(await next, false)
  assert.equal(held.destroyed, true)
  assert.equal(adapter.snapshot().disposed, true)
  assert.equal(adapter.snapshot().emitters.length, 0)
  assert.deepEqual(f.released.sort(), [first.key, second.key].sort())
})

test('dispose during the first load cancels publication and releases its lease exactly once', async () => {
  const f = fixture(),
    asset = resource(),
    pending = deferred<any>()
  const host = {
    ...f.host,
    async loadResource() {
      return pending.promise
    },
  }
  const adapter = new ClientObjectLights(host)
  adapters.push(adapter)
  const next = adapter.apply(frame(1, [asset], [row('a', asset)]))
  adapter.dispose()
  adapter.dispose()
  pending.resolve(f.loaded(asset))
  assert.equal(await next, false)
  assert.equal(f.all.length, 0)
  assert.deepEqual(f.released, [asset.key])
  assert.equal(await adapter.apply(frame(2, [asset], [row('a', asset)])), false)
})

test('source/atlas mismatches release rejected leases and preserve the previous accepted frame', async () => {
  for (const mismatch of ['badHash', 'badAtlas']) {
    const f = fixture(),
      first = resource(),
      second = resource(1)
    const host = {
      ...f.host,
      async loadResource(asset) {
        return f.loaded(asset, asset.key === second.key ? { [mismatch]: true } : {})
      },
    }
    const adapter = new ClientObjectLights(host)
    adapters.push(adapter)
    await adapter.apply(frame(1, [first], [row('a', first)]))
    await assert.rejects(adapter.apply(frame(2, [second], [row('a', second)])), /loaded ART digest/)
    assert.equal(adapter.snapshot().revision, 1)
    assert.equal(f.all[0].destroyed, false)
    assert.deepEqual(f.released, [second.key])
  }
})

test('a later backend write fault restores prior colors/poses and does not publish a partial revision', async () => {
  const f = fixture(),
    asset = resource()
  await f.adapter.apply(frame(1, [asset], [row('a', asset), row('b', asset)]))
  f.layer.failRed = 77
  await assert.rejects(
    f.adapter.apply(frame(2, [asset], [row('a', asset, [1, 2, 3], [2, 0]), row('b', asset, [77, 2, 3])])),
    /owned backend write failed/,
  )
  assert.equal(f.adapter.snapshot().revision, 1)
  assert.deepEqual(
    f.adapter.snapshot().emitters.map(entry => [entry.id, entry.position.x, ...entry.rgb]),
    [
      ['a', 0, 100, 120, 140],
      ['b', 0, 100, 120, 140],
    ],
  )
  assert.equal(
    f.all.every(light => !light.destroyed),
    true,
  )
})

test('synchronous context disposal during GPU creation cannot publish or leak the new mask', async () => {
  const f = fixture(),
    asset = resource()
  f.layer.onCreate = () => f.adapter.dispose()
  assert.equal(await f.adapter.apply(frame(1, [asset], [row('a', asset)])), false)
  assert.equal(f.all.length, 1)
  assert.equal(f.all[0].destroyed, true)
  assert.equal(f.adapter.snapshot().emitters.length, 0)
  assert.deepEqual(f.released, [asset.key])
})

test('Dark/Off state and source order reach the renderer without dropping logical identities', async () => {
  const f = fixture(),
    asset = resource()
  assert.equal(
    await f.adapter.apply(
      frame(1, [asset], [row('bright', asset), { ...row('dark', asset), dark: true, enabled: false }]),
    ),
    true,
  )
  assert.equal(
    await f.adapter.apply(frame(2, [asset], [{ ...row('dark', asset), dark: true }, row('bright', asset)])),
    true,
  )
  assert.deepEqual(
    f.adapter.snapshot().emitters.map(entry => entry.id),
    ['dark', 'bright'],
  )
  assert.equal(f.layer.order[0] === f.all[1] && f.layer.order[1] === f.all[0], true)
  assert.equal(f.adapter.snapshot().emitters[0].enabled, true)
  assert.equal(f.adapter.snapshot().emitters[0].dark, true)
})

test('disposal attempts every lease even when one cleanup fails and remains terminal', async () => {
  const f = fixture(),
    first = resource(),
    second = resource(1)
  const host = {
    ...f.host,
    async loadResource(asset) {
      return f.loaded(asset, { failRelease: asset.key === first.key })
    },
  }
  const adapter = new ClientObjectLights(host)
  adapters.push(adapter)
  await adapter.apply(frame(1, [first, second], [row('a', first), row('b', second)]))
  assert.throws(() => adapter.dispose(), /renderer disposal failed/)
  adapter.dispose()
  assert.equal(
    f.all.every(light => light.destroyed),
    true,
  )
  assert.deepEqual(f.released.sort(), [first.key, second.key].sort())
  assert.equal(adapter.snapshot().resources, 0)
})

test('source ambient is an exact immutable optional RGB24 pair and default wire stays unchanged', () => {
  const defaultFrame = readLightProjection(frame(1, [], []))
  assert.equal(Object.hasOwn(defaultFrame, 'ambient'), false)
  const input: any = frame(2, [], [], { ambient: { indoor: 0x4a5062, outdoor: 0xfffff6 } })
  const captured = readLightProjection(input)
  input.ambient.indoor = 0
  assert.deepEqual(captured.ambient, { indoor: 0x4a5062, outdoor: 0xfffff6 })
  assert.equal(Object.isFrozen(captured.ambient), true)
  let reads = 0
  const accessor = { outdoor: 0 }
  Object.defineProperty(accessor, 'indoor', {
    get() {
      reads++
      return 1
    },
    enumerable: true,
  })
  for (const ambient of [
    undefined,
    null,
    [],
    { indoor: 0 },
    { indoor: 0, outdoor: 0, hour: 15 },
    { indoor: -1, outdoor: 0 },
    { indoor: 0, outdoor: 0x1000000 },
    { indoor: 1.5, outdoor: 0 },
    { indoor: NaN, outdoor: 0 },
    accessor,
    new Proxy({ indoor: 0, outdoor: 0 }, {}),
  ]) {
    assert.throws(() => readLightProjection(frame(3, [], [], { ambient })), /Invalid object light projection/)
  }
  assert.equal(reads, 0)
})

function dualFixture() {
  const f = fixture(),
    initial = { indoor: 0x101820, outdoor: 0x304050 }
  let value = { ...initial },
    fail = false
  const history: any[] = []
  Object.defineProperty(f.layer, 'ambientPair', {
    get() {
      return Object.freeze({ ...value })
    },
  })
  Object.assign(f.layer, {
    setAmbientPair(pair) {
      value = { ...pair }
      history.push({ ...pair })
      if (fail) {
        fail = false
        throw Error('ambient backend failed')
      }
    },
  })
  return {
    ...f,
    initial,
    history,
    pair: () => value,
    failAmbient() {
      fail = true
    },
  }
}

test('ambient-only frames commit without ART and profile cannot disappear or appear later', async () => {
  const f = dualFixture(),
    pair = { indoor: 0x4a5062, outdoor: 0xfffff6 }
  assert.equal(await f.adapter.apply(frame(1, [], [], { ambient: pair })), true)
  assert.deepEqual(f.pair(), pair)
  assert.equal(f.loads.length, 0)
  await assert.rejects(f.adapter.apply(frame(2, [], [])), /ambient profile changed/)
  const old = dualFixture()
  await old.adapter.apply(frame(1, [], []))
  await assert.rejects(old.adapter.apply(frame(2, [], [], { ambient: pair })), /ambient profile changed/)
  const unsupported = fixture(),
    asset = resource()
  await assert.rejects(
    unsupported.adapter.apply(frame(1, [asset], [row('a', asset)], { ambient: pair })),
    /dual ambient renderer required/,
  )
  assert.equal(unsupported.loads.length, 0)
})

test('ambient publication waits for the same mask resources and superseded loads cannot change it', async () => {
  const f = dualFixture(),
    first = resource(),
    second = resource(1),
    pending = deferred<any>()
  const host = {
    ...f.host,
    async loadResource(asset) {
      return asset.key === second.key ? pending.promise : f.loaded(asset)
    },
  }
  const adapter = new ClientObjectLights(host)
  adapters.push(adapter)
  const oldPair = { indoor: 0x112233, outdoor: 0x445566 },
    newPair = { indoor: 0x778899, outdoor: 0xaabbcc }
  await adapter.apply(frame(1, [first], [row('a', first)], { ambient: oldPair }))
  const oldHistory = f.history.length
  const inflight = adapter.apply(frame(2, [second], [row('a', second)], { ambient: newPair }))
  assert.deepEqual(f.pair(), oldPair)
  assert.equal(f.history.length, oldHistory)
  const latest = adapter.apply(frame(3, [first], [row('a', first, [1, 2, 3])], { ambient: oldPair }))
  pending.resolve(f.loaded(second))
  assert.equal(await inflight, false)
  assert.equal(await latest, true)
  assert.deepEqual(f.pair(), oldPair)
  assert.equal(
    f.history.some(row => row.indoor === newPair.indoor),
    false,
  )
  assert.deepEqual(f.released, [second.key])
})

test('ambient and emitter retirement faults restore both previous buffers and mask state', async () => {
  const f = dualFixture(),
    asset = resource(),
    oldPair = { indoor: 1, outdoor: 2 },
    newPair = { indoor: 3, outdoor: 4 }
  await f.adapter.apply(frame(1, [asset], [row('a', asset), row('b', asset)], { ambient: oldPair }))
  f.layer.failRed = 77
  await assert.rejects(
    f.adapter.apply(frame(2, [asset], [row('a', asset, [1, 2, 3]), row('b', asset, [77, 0, 0])], { ambient: newPair })),
    /backend write failed/,
  )
  assert.deepEqual(f.pair(), oldPair)
  assert.equal(f.adapter.snapshot().revision, 1)
  f.failAmbient()
  await assert.rejects(
    f.adapter.apply(frame(3, [asset], [row('a', asset, [5, 6, 7])], { ambient: newPair })),
    /ambient backend failed/,
  )
  assert.deepEqual(f.pair(), oldPair)
  assert.deepEqual(
    f.adapter.snapshot().emitters.map(row => row.rgb),
    [
      [100, 120, 140],
      [100, 120, 140],
    ],
  )
  assert.equal(f.adapter.snapshot().revision, 1)
})
