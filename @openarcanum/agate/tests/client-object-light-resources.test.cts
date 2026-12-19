const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let createObjectLightResourceLoader
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    absWorkingDir: root,
    entryPoints: ['@openarcanum/agate/src/client/ClientObjectLightResources.ts'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'object-light-resources-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'object-light-resources-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  ;({ createObjectLightResourceLoader } = compiled.exports)
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function fixture(literalZero = false) {
  const resourcePath = literalZero ? 'Original/tile/ownbse0a' : 'Original/Light/owned',
    frame = literalZero ? 0 : 1,
    descriptor = {
      type: literalZero ? 'Tile' : 'Light',
      artIdentityVersion: 1,
      rawId: literalZero ? 0 : 0x90000000,
      resourcePath,
      stage: 'North',
      frame,
      palette: 0,
    }
  const meta = { imageExtension: 'png', frameCount: literalZero ? 1 : 2, paletteSlots: [0] }
  const stage = {
    frames: {
      [resourcePath + '/0/North/' + frame]: {
        frame: { x: 2, y: 0, w: 2, h: 3 },
        center: { x: -4, y: 5 },
        sourceSize: { w: 2, h: 3 },
        trimmed: false,
        rotated: false,
      },
    },
    meta: { image: 'Sprite.png', size: { w: 4, h: 3 }, scale: '1' },
  }
  const files = new Map<string, Buffer>([
    ['Gfx/2D/' + resourcePath + '/Meta.json', Buffer.from(JSON.stringify(meta))],
    ['Gfx/2D/' + resourcePath + '/0/North/Stage.json', Buffer.from(JSON.stringify(stage))],
    ['Gfx/2D/' + resourcePath + '/0/North/Sprite.png', Buffer.from('owned-decoded-png')],
  ])
  const resource = {
    key: 'owned',
    descriptor,
    sourceHash: '1'.repeat(64),
    metaHash: hash([...files.values()][0]),
    stageHash: hash([...files.values()][1]),
    atlasHash: hash([...files.values()][2]),
  }
  let decodeCalls = 0,
    disposed = 0,
    destroyed = 0,
    rectangle: unknown
  const texture = {
    destroyed: false,
    source: { destroyed: false },
    destroy(source: boolean) {
      assert.equal(source, false)
      destroyed++
    },
  }
  const decode = async (bytes: Uint8Array) => {
    decodeCalls++
    assert.equal(Buffer.from(bytes).toString(), 'owned-decoded-png')
    return {
      width: 4,
      height: 3,
      frame(value) {
        rectangle = value
        return texture
      },
      dispose() {
        disposed++
      },
    }
  }
  const loader = createObjectLightResourceLoader(
    {
      async loadFile(name: string) {
        return files.get(name) ?? null
      },
    },
    decode,
  )
  return {
    files,
    resource,
    loader,
    decode,
    texture,
    counts: () => ({ decodeCalls, disposed, destroyed }),
    rectangle: () => rectangle,
  }
}
test('pinned bytes produce the authoritative frame and hotspot with a private idempotent lease', async () => {
  const f = fixture(),
    result = await f.loader(f.resource, new AbortController().signal)
  assert.deepEqual(result.hotspot, [-4, 5])
  assert.deepEqual(f.rectangle(), { x: 2, y: 0, width: 2, height: 3 })
  assert.equal(result.texture === f.texture, true)
  assert.equal(result.sourceHash, f.resource.sourceHash)
  result.release()
  result.release()
  assert.deepEqual(f.counts(), { decodeCalls: 1, disposed: 1, destroyed: 1 })
})
test('changed metadata, frame geometry or PNG is rejected before decoding', async () => {
  for (const index of [0, 1, 2]) {
    const f = fixture(),
      key = [...f.files.keys()][index]
    f.files.set(key, Buffer.from('changed supplier'))
    await assert.rejects(f.loader(f.resource, new AbortController().signal), /content digest differs/)
    assert.equal(f.counts().decodeCalls, 0)
  }
})
test('malformed pinned frame bounds are rejected before allocating GPU resources', async () => {
  const f = fixture(),
    key = [...f.files.keys()][1],
    stage = JSON.parse(f.files.get(key)!.toString())
  stage.frames['Original/Light/owned/0/North/1'].frame.x = 4
  const bytes = Buffer.from(JSON.stringify(stage))
  f.files.set(key, bytes)
  f.resource.stageHash = hash(bytes)
  await assert.rejects(f.loader(f.resource, new AbortController().signal), /invalid frame geometry/)
  assert.equal(f.counts().decodeCalls, 0)
})
test('an abort during decode disposes the atlas without creating a frame', async () => {
  const f = fixture(),
    abort = new AbortController()
  const loader = createObjectLightResourceLoader(
    {
      async loadFile(name: string) {
        return f.files.get(name) ?? null
      },
    },
    async () => {
      abort.abort()
      return {
        width: 4,
        height: 3,
        frame() {
          assert.fail('stale frame allocated')
        },
        dispose() {
          disposed++
        },
      }
    },
  )
  let disposed = 0
  await assert.rejects(loader(f.resource, abort.signal), /superseded/)
  assert.equal(disposed, 1)
})
test('decoded dimension mismatch and frame allocation failure each dispose their atlas', async () => {
  for (const dimensionMismatch of [true, false]) {
    const f = fixture()
    let disposed = 0
    const loader = createObjectLightResourceLoader(
      {
        async loadFile(name: string) {
          return f.files.get(name) ?? null
        },
      },
      async () => ({
        width: dimensionMismatch ? 3 : 4,
        height: 3,
        frame() {
          throw new Error('frame allocation failed')
        },
        dispose() {
          disposed++
        },
      }),
    )
    await assert.rejects(
      loader(f.resource, new AbortController().signal),
      dimensionMismatch ? /dimensions differ/ : /frame allocation failed/,
    )
    assert.equal(disposed, 1)
  }
})
test('already aborted loads and unresolved paths never read files', async () => {
  const f = fixture(),
    abort = new AbortController()
  abort.abort()
  let reads = 0
  const loader = createObjectLightResourceLoader(
    {
      async loadFile() {
        reads++
        return null
      },
    },
    f.decode,
  )
  await assert.rejects(loader(f.resource, abort.signal), /superseded/)
  await assert.rejects(
    loader(
      { ...f.resource, descriptor: { ...f.resource.descriptor, resourcePath: 'Original/../private' } },
      new AbortController().signal,
    ),
    /unresolved/,
  )
  assert.equal(reads, 0)
})
test('literal AID0 loads its pinned Tile frame through the same private atlas lifetime', async () => {
  const f = fixture(true),
    result = await f.loader(f.resource, new AbortController().signal)
  assert.equal(result.texture === f.texture, true)
  assert.deepEqual(result.hotspot, [-4, 5])
  assert.deepEqual(f.rectangle(), { x: 2, y: 0, width: 2, height: 3 })
  assert.equal(result.sourceHash, f.resource.sourceHash)
  result.release()
  assert.deepEqual(f.counts(), { decodeCalls: 1, disposed: 1, destroyed: 1 })
})
test('other Tile selectors do not inherit literal zero resource admission', async () => {
  for (const change of [{ rawId: 1 }, { frame: 1 }, { stage: 'East' }, { palette: 1 }, { flipped: true }]) {
    const f = fixture(true)
    await assert.rejects(
      f.loader({ ...f.resource, descriptor: { ...f.resource.descriptor, ...change } }, new AbortController().signal),
      /unresolved/,
    )
    assert.equal(f.counts().decodeCalls, 0)
  }
})
