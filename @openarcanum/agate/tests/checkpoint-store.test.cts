const { mutableFixture } = require('./fixture-types.cts') as {
  mutableFixture: import('./fixture-types.cjs').MutableFixtureFactory
}
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

let CheckpointStore, MAX_CHECKPOINT_BYTES, captureContentIdentity
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `
      export { default as CheckpointStore, MAX_CHECKPOINT_BYTES } from './CheckpointStore.ts';
      export { captureContentIdentity } from './ContentIdentity.ts';`,
      resolveDir: path.resolve(__dirname, '../src/server/authority'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled._compile(result.outputFiles[0].text, __filename + '.bundle.cjs')
  ;({ CheckpointStore, MAX_CHECKPOINT_BYTES, captureContentIdentity } = compiled.exports)
})

async function slot(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-checkpoint-store-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const filename = path.join(directory, 'saves', 'checkpoint.json')
  return { directory, filename, store: new CheckpointStore(filename) }
}

const code = expected => (error: NodeJS.ErrnoException) => {
  assert.equal(error.code, expected)
  assert.doesNotMatch(error.message, /\/tmp\/|EACCES|ENOENT|synthetic secret/)
  return true
}

test('a checkpoint is atomically replaced, privately readable and leaves no temporary file', async t => {
  const { store, filename } = await slot(t)
  await store.write({ marker: 'first', actor: { location: [93, 99] } })
  assert.deepEqual(await store.read(), { marker: 'first', actor: { location: [93, 99] } })
  await store.write({ marker: 'second' })
  assert.deepEqual(await store.read(), { marker: 'second' })
  assert.deepEqual(await fs.readdir(path.dirname(filename)), ['checkpoint.json'])
  if (process.platform !== 'win32') assert.equal((await fs.stat(filename)).mode & 0o777, 0o600)
})

test('source-world checkpoints exceeding the former 32 MiB bound roundtrip within the 40 MiB limit', async t => {
  const { store, filename } = await slot(t),
    payload = 'source-reference-row:'.repeat(1_600_000)
  assert.equal(MAX_CHECKPOINT_BYTES, 40 * 1024 * 1024)
  const document = { version: 40, payload }
  await store.write(document)
  const stat = await fs.stat(filename)
  assert.ok(stat.size > 32 * 1024 * 1024 && stat.size < MAX_CHECKPOINT_BYTES)
  assert.equal(stat.size, Buffer.byteLength(`${JSON.stringify(document)}\n`))
  const restored = await store.read()
  assert.equal(restored.version, 40)
  assert.equal(restored.payload.length, payload.length)
  assert.equal(restored.payload === payload, true)
})

test('small checkpoint reads allocate only the observed size plus one growth sentinel', async t => {
  const { store, filename } = await slot(t)
  await store.write({ marker: 'small' })
  const expectedSize = (await fs.stat(filename)).size,
    lengths: number[] = []
  const measured = new CheckpointStore(filename, {
    filesystem: {
      ...fs,
      async open(name, flags) {
        const handle = await fs.open(name, flags)
        return {
          stat: () => handle.stat(),
          close: () => handle.close(),
          async read(buffer, offset, length, position) {
            lengths.push(buffer.length)
            return handle.read(buffer, offset, length, position)
          },
        }
      },
    },
  })
  assert.deepEqual(await measured.read(), { marker: 'small' })
  assert.equal(lengths.length > 0, true)
  assert.equal(
    lengths.every(length => length === expectedSize + 1),
    true,
  )
})

test('observed growth, shrinkage and a change after the EOF read reject an otherwise valid JSON file', async t => {
  for (const mode of ['grow', 'shrink', 'after-eof'] as const) {
    const { store, filename } = await slot(t)
    await store.write({ marker: 'stable' })
    if (mode === 'shrink') await fs.appendFile(filename, '        ')
    let changed = false
    const changing = new CheckpointStore(filename, {
      filesystem: {
        ...fs,
        async open(name, flags) {
          const handle = await fs.open(name, flags)
          return {
            stat: () => handle.stat(),
            close: () => handle.close(),
            async read(buffer, offset, length, position) {
              if (!changed && mode !== 'after-eof') {
                changed = true
                if (mode === 'grow') await fs.appendFile(filename, ' ')
                else await fs.truncate(filename, (await handle.stat()).size - 8)
              }
              const result = await handle.read(buffer, offset, length, position)
              if (!changed && mode === 'after-eof' && result.bytesRead === 0) {
                changed = true
                await fs.appendFile(filename, ' ')
              }
              return result
            },
          }
        },
      },
    })
    await assert.rejects(changing.read(), code('CHECKPOINT_INVALID'))
    assert.equal(changed, true)
  }
})

test('oversized and invalid observed sizes reject before any read buffer is exposed', async t => {
  const { store, filename } = await slot(t)
  await store.write({ marker: 'small' })
  for (const size of [MAX_CHECKPOINT_BYTES + 1, -1, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    let reads = 0
    const invalid = new CheckpointStore(filename, {
      filesystem: {
        ...fs,
        async open(name, flags) {
          const handle = await fs.open(name, flags)
          return {
            async stat() {
              const actual = await handle.stat()
              return { ...actual, size, isFile: () => true }
            },
            close: () => handle.close(),
            async read() {
              reads++
              throw Error('A rejected size reached a file read')
            },
          }
        },
      },
    })
    await assert.rejects(invalid.read(), code('CHECKPOINT_INVALID'))
    assert.equal(reads, 0)
  }
})

test('a failed atomic rename preserves the previous checkpoint and removes its temporary file', async t => {
  const { store, filename } = await slot(t)
  await store.write({ marker: 'good' })
  const previous = await fs.readFile(filename)
  const broken = new CheckpointStore(filename, {
    filesystem: {
      ...fs,
      async rename() {
        throw Object.assign(new Error('synthetic secret rename failure'), { code: 'EACCES' })
      },
    },
  })
  await assert.rejects(broken.write({ marker: 'bad' }), code('CHECKPOINT_IO_ERROR'))
  assert.deepEqual(await fs.readFile(filename), previous)
  assert.deepEqual(await fs.readdir(path.dirname(filename)), ['checkpoint.json'])
})

test('missing, corrupt and oversized checkpoint files fail with bounded sanitized errors', async t => {
  const { store, filename } = await slot(t)
  await assert.rejects(store.read(), code('CHECKPOINT_NOT_FOUND'))
  await fs.mkdir(path.dirname(filename))
  await fs.writeFile(filename, '{invalid-json')
  await assert.rejects(store.read(), code('CHECKPOINT_INVALID'))
  const oversized = await fs.open(filename, 'w')
  try {
    await oversized.truncate(MAX_CHECKPOINT_BYTES + 1)
  } finally {
    await oversized.close()
  }
  await assert.rejects(store.read(), code('CHECKPOINT_INVALID'))
})

test('invalid or oversized writes cannot replace a good checkpoint', async t => {
  const { store } = await slot(t)
  await store.write({ marker: 'good' })
  const cyclic = mutableFixture({})
  cyclic.self = cyclic
  for (const document of [null, [], cyclic, { value: 'x'.repeat(MAX_CHECKPOINT_BYTES) }] as const) {
    await assert.rejects(store.write(document), code('CHECKPOINT_INVALID'))
    assert.deepEqual(await store.read(), { marker: 'good' })
  }
})

test('checkpoint storage refuses file and directory symlinks without changing their targets', async t => {
  const { directory, filename, store } = await slot(t)
  await fs.mkdir(path.dirname(filename))
  const target = path.join(directory, 'original.json')
  await fs.writeFile(target, '{"marker":"untouched"}')
  await fs.symlink(target, filename)
  await assert.rejects(store.read(), code('CHECKPOINT_IO_ERROR'))
  await assert.rejects(store.write({ marker: 'bad' }), code('CHECKPOINT_IO_ERROR'))
  assert.equal(await fs.readFile(target, 'utf8'), '{"marker":"untouched"}')
  await fs.unlink(filename)
  await fs.rmdir(path.dirname(filename))
  const targetDirectory = path.join(directory, 'other')
  await fs.mkdir(targetDirectory)
  await fs.writeFile(path.join(targetDirectory, 'checkpoint.json'), '{"marker":"untouched"}')
  await fs.symlink(targetDirectory, path.dirname(filename), 'dir')
  await assert.rejects(store.read(), code('CHECKPOINT_IO_ERROR'))
  await assert.rejects(store.write({ marker: 'bad' }), code('CHECKPOINT_IO_ERROR'))
  assert.deepEqual(await fs.readdir(targetDirectory), ['checkpoint.json'])
})

async function identity(records, order = Object.keys(records), mapId = 'Bates') {
  const loader = {
    async loadJsonFile(filename) {
      return records[filename]
    },
  }
  const original = loader.loadJsonFile
  const capture = captureContentIdentity(loader)
  await Promise.all(order.map(filename => loader.loadJsonFile(filename)))
  const result = capture.finish(mapId)
  assert.equal(loader.loadJsonFile, original)
  assert.match(result, /^[a-f0-9]{64}$/)
  return result
}

test('content identity is independent of load completion order and JSON property order', async () => {
  const first = await identity({ 'map.json': { width: 3, tiles: [0, 1] }, 'player.json': { id: 0, flags: [] } })
  const reordered = await identity({ 'player.json': { flags: [], id: 0 }, 'map.json': { tiles: [0, 1], width: 3 } })
  assert.equal(first, reordered)
})

test('content identity changes with loaded geometry, overlays, player data, missing records or map identity', async () => {
  const original = { 'map.json': { tiles: [0, 1] }, 'player.json': { prototype: 16086 } }
  const baseline = await identity(original)
  for (const records of [
    { ...original, 'map.json': { tiles: [1, 0] } },
    { ...original, 'player.json': { prototype: 16087 } },
    { ...original, 'overlay.json': {} },
    { ...original, 'overlay.json': undefined },
  ] as const)
    assert.notEqual(await identity(records), baseline)
  assert.notEqual(await identity(original, Object.keys(original), 'Other map'), baseline)
})

test('content identity survives relocating converted data with an absolute player-template request', async () => {
  const relocated = async dataPath => {
    const loader = {
      async loadJsonFile(filename) {
        return path.basename(filename) === '16086.json' ? { prototype: 16086 } : { tiles: [0, 1] }
      },
    }
    const capture = captureContentIdentity(loader, { dataPath })
    await loader.loadJsonFile('Bates/map.json')
    await loader.loadJsonFile(path.join(dataPath, '16086.json'))
    return capture.finish('Bates')
  }
  assert.equal(
    await relocated(path.join(os.tmpdir(), 'original-data')),
    await relocated(path.join(os.tmpdir(), 'moved-data')),
  )
})

test('identity captures raw data before prototype mutation and refuses incomplete or changing loads', async () => {
  const raw = { flags: [] }
  let finish
  const loader = {
    loadJsonFile(_filename?: string) {
      return new Promise(resolve => {
        finish = resolve
      })
    },
  }
  const capture = captureContentIdentity(loader)
  const loading = loader.loadJsonFile('prototype.json')
  assert.throws(() => capture.finish('Bates'), /not ready/)
  finish(raw)
  await loading
  raw.flags.push('mutated-by-legacy-loader')
  assert.equal(capture.finish('Bates'), await identity({ 'prototype.json': { flags: [] } }))
  assert.throws(() => capture.finish('Bates'), /not ready/)
  const changingLoader = {
    async loadJsonFile(_filename?: string) {
      return { value: this.value++ }
    },
    value: 0,
  }
  captureContentIdentity(changingLoader)
  await changingLoader.loadJsonFile('same.json')
  await assert.rejects(changingLoader.loadJsonFile('same.json'), /content changed/)
})
