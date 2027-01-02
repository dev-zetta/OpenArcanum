// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')

const root = path.resolve(__dirname, '../..')
const { MainAssetHost, ClientScriptHost } = require(
  path.join(root, '@openarcanum/agate/dist/host-services.cjs'),
) as typeof import('@openarcanum/agate/host-services')

function makeTempDir(t: { after(fn: () => void): void }, prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('MainAssetHost reads confined loose files and blocks traversal, external paths, and symlink escapes', async t => {
  const base = makeTempDir(t, 'openarcanum-asset-host-')
  const dataDir = path.join(base, 'data')
  const outsideFile = path.join(base, 'secret.txt')
  fs.mkdirSync(path.join(dataDir, 'sub'), { recursive: true })
  fs.writeFileSync(outsideFile, 'outside-secret')
  fs.writeFileSync(path.join(dataDir, 'hello.txt'), 'hello-world')
  fs.writeFileSync(path.join(dataDir, 'sub', 'nested.json'), '{"ok":true}')
  fs.symlinkSync(outsideFile, path.join(dataDir, 'escape-link.txt'))
  fs.symlinkSync(base, path.join(dataDir, 'escape-dir'))

  const host = new MainAssetHost(dataDir)
  t.after(() => host.dispose())

  const hello = await host.readFile('hello.txt')
  assert.ok(hello instanceof Uint8Array)
  assert.equal(Buffer.from(hello!).toString('utf8'), 'hello-world')

  const viaAbsoluteInside = await host.readFile(path.join(dataDir, 'sub', 'nested.json'))
  assert.equal(Buffer.from(viaAbsoluteInside!).toString('utf8'), '{"ok":true}')

  assert.equal((await host.readFile(['missing.txt', 'hello.txt'])) !== null, true)
  assert.equal(await host.exists('sub/nested.json'), true)
  assert.equal(await host.exists('missing.txt'), false)

  // Traversal, external absolute paths, drive colons, null bytes, and symlinks must be denied.
  for (const blocked of [
    '../secret.txt',
    'sub/../../secret.txt',
    outsideFile,
    'escape-link.txt',
    'escape-dir/secret.txt',
    'C:secret.txt',
    'hello.txt\0.png',
  ]) {
    assert.equal(await host.readFile(blocked), null, `readFile must refuse ${blocked}`)
    assert.equal(await host.exists(blocked), false, `exists must refuse ${blocked}`)
  }

  const listing = await host.listEntries('')
  assert.deepEqual(listing.files, ['hello.txt'])
  assert.deepEqual(listing.dirs, ['sub'])
})

test('MainAssetHost reads real workshop ZIP archives and merges loose overlays without leaking host paths', async t => {
  const workshopData = path.join(root, 'examples/inventory-workshop/data')
  const host = new MainAssetHost(workshopData)
  t.after(() => host.dispose())

  await host.initialize()
  const tilesJson = await host.readFile('Gfx/2D/Tile/tiles.json')
  assert.ok(tilesJson && tilesJson.byteLength > 0)

  const listing = await host.listEntries('Gfx/2D')
  assert.ok(listing.dirs.includes('Gfx/2D/Tile'))
  assert.ok(
    listing.dirs.every((entry: string) => !path.isAbsolute(entry)),
    'virtual paths must never leak host paths',
  )
})

test('ClientScriptHost runs default presentation, enforces epoch matching, and disposes cleanly', () => {
  const host = new ClientScriptHost({})
  try {
    const init = host.initSession(3)
    assert.equal(init.ok, true)
    if (!init.ok) return
    assert.deepEqual(init.scriptIds, ['openarcanum:presentation'])

    const stale = host.dispatch(2, { type: 'message', text: 'stale' })
    assert.equal(stale.ok, false)

    const delivered = host.dispatch(3, { type: 'message', text: 'Door opened', targetId: 'door-1' })
    assert.equal(delivered.ok, true)
    if (!delivered.ok) return
    assert.deepEqual(delivered.effects, [{ type: 'message', text: 'Door opened', targetId: 'door-1' }])

    host.dispose()
    const afterDispose = host.dispatch(3, { type: 'message', text: 'after' })
    assert.equal(afterDispose.ok, false)
  } finally {
    host.dispose()
  }
})

test('browser crypto and buffer shims match Node crypto SHA-256 and TypedArray contracts', async () => {
  const { build } = await import('esbuild')
  const shimsDir = path.join(root, '@openarcanum/agate/src/client/browser-shims')
  const compiled = await build({
    stdin: {
      contents: `
        export { BrowserBuffer } from ${JSON.stringify(path.join(shimsDir, 'buffer.ts'))};
        export { createHash } from ${JSON.stringify(path.join(shimsDir, 'crypto.ts'))};
        export * as browserPath from ${JSON.stringify(path.join(shimsDir, 'path.ts'))};
        export { types as browserUtilTypes } from ${JSON.stringify(path.join(shimsDir, 'util.ts'))};
      `,
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    platform: 'browser',
    format: 'cjs',
    write: false,
  })
  const mod = { exports: {} as Record<string, any> }
  new Function('exports', 'module', compiled.outputFiles[0]!.text)(mod.exports, mod)
  const { BrowserBuffer, createHash, browserPath, browserUtilTypes } = mod.exports

  // Verify SHA-256 against Node crypto across boundary lengths and UTF-8 / binary payloads.
  const vectors: Array<string | Uint8Array> = [
    '',
    'abc',
    'a'.repeat(55),
    'a'.repeat(56),
    'a'.repeat(63),
    'a'.repeat(64),
    'a'.repeat(65),
    'a'.repeat(128),
    'OpenArcanum Shrouded Hills — 1.0.7.4 ⚡',
    Uint8Array.from({ length: 513 }, (_, i) => (i * 37 + 13) & 0xff),
  ]
  for (const input of vectors) {
    const expected = crypto.createHash('sha256').update(input).digest('hex')
    const actual = createHash('sha256').update(input).digest('hex')
    assert.equal(actual, expected)
  }
  const incrementalExpected = crypto
    .createHash('sha256')
    .update('part-1-')
    .update(Buffer.from([1, 2, 3, 4]))
    .update('part-3')
    .digest('hex')
  const incrementalActual = createHash('sha256')
    .update('part-1-')
    .update(new Uint8Array([1, 2, 3, 4]))
    .update('part-3')
    .digest('hex')
  assert.equal(incrementalActual, incrementalExpected)

  // Verify BrowserBuffer preserves genuine Uint8Array toStringTag (checked by WallOcclusion).
  const buf = BrowserBuffer.from('deadbeef', 'hex')
  const tagGetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag)!
    .get!
  assert.equal(tagGetter.call(buf), 'Uint8Array')
  assert.equal(buf.toString('hex'), 'deadbeef')
  assert.equal(BrowserBuffer.from('hello world').toString('base64'), Buffer.from('hello world').toString('base64'))
  assert.equal(
    BrowserBuffer.from(Buffer.from('hello world').toString('base64'), 'base64').toString('utf8'),
    'hello world',
  )

  const scratch = BrowserBuffer.alloc(16)
  scratch.writeInt32LE(-123456, 0)
  scratch.writeUInt32LE(0xfeedface, 4)
  scratch.writeInt16LE(-321, 8)
  scratch.writeUInt16LE(65001, 10)
  assert.equal(scratch.readInt32LE(0), -123456)
  assert.equal(scratch.readUInt32LE(4), 0xfeedface)
  assert.equal(scratch.readInt16LE(8), -321)
  assert.equal(scratch.readUInt16LE(10), 65001)

  assert.equal(browserPath.join('Gfx/2D', '../2D/Tile/tiles.json'), 'Gfx/2D/Tile/tiles.json')
  assert.equal(browserPath.relative('/app/data', '/app/data/Gfx/2D'), 'Gfx/2D')
  assert.equal(browserPath.extname('tiles.json'), '.json')

  assert.equal(browserUtilTypes.isUint8Array(buf), true)
  assert.equal(browserUtilTypes.isUint8Array(new Uint8Array(4)), true)
  assert.equal(browserUtilTypes.isUint8Array(new Uint16Array(4)), false)
  assert.equal(browserUtilTypes.isMap(new Map()), true)
  assert.equal(browserUtilTypes.isSet(new Set()), true)
  assert.equal(browserUtilTypes.isWeakMap(new WeakMap()), true)
  assert.equal(browserUtilTypes.isPromise(Promise.resolve()), true)
  assert.equal(
    browserUtilTypes.isAsyncFunction(async () => {}),
    true,
  )
  assert.equal(
    browserUtilTypes.isGeneratorFunction(function* () {}),
    true,
  )
})

test('built preload uses direct desktop host services while browser bundle stays Node-free', () => {
  const preload = fs.readFileSync(path.join(root, 'dist-electron/preload.cjs'), 'utf8')
  const requires = [...preload.matchAll(/require\((['"])([^'"]+)\1\)/g)].map(match => match[2])
  assert.deepEqual(
    requires,
    ['electron', '@openarcanum/agate/host-services'],
    `Direct desktop preload must only require electron and @openarcanum/agate/host-services, found: ${requires.join(', ')}`,
  )
  assert.equal(preload.includes('MainAssetHost'), true)
  assert.equal(preload.includes('createUdpAuthoritySocket'), true)
  assert.equal(preload.includes('openArcanumDesktop'), true)
  assert.equal(preload.includes('requireNode'), false)

  const browserBundle = fs.readFileSync(path.join(root, '@openarcanum/agate/dist/browser.mjs'), 'utf8')
  const nodeRefs = browserBundle.match(/(?:import\s+[^;]*from\s+['"]node:|require\(['"]node:)/g) || []
  assert.deepEqual(nodeRefs, [], 'Browser AGate bundle must contain zero Node builtin imports')
})
