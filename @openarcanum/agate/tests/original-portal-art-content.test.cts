// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises'),
  path = require('node:path') as typeof import('node:path'),
  os = require('node:os') as typeof import('node:os'),
  crypto = require('node:crypto') as typeof import('node:crypto')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalPortalArtContent';export {captureContentIdentity} from './server/authority/ContentIdentity';export {default as AssetLoader} from './shared/assets/AssetLoader';",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const aid = 0x30000400
const digest = (bytes: Buffer) => crypto.createHash('sha256').update(bytes).digest('hex')
async function fixture(t: import('node:test').TestContext, changed: 'none' | 'hash' | 'meta' = 'none') {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-portal-art-')),
    previous = Reflect.get(globalThis, 'AGate')
  Reflect.set(globalThis, 'AGate', {
    getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)),
  })
  t.after(async () => {
    if (previous === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', previous)
    await fs.rm(directory, { recursive: true, force: true })
  })
  const header = 132 + 1024,
    frames = 7,
    raw = Buffer.alloc(header + frames * 28 + frames)
  raw.writeUInt32LE(3, 0)
  raw.writeUInt32LE(10, 4)
  raw.writeUInt32LE(8, 8)
  raw.writeUInt32LE(1, 12)
  raw.writeUInt32LE(frames, 32)
  for (let i = 0; i < frames; i++) {
    raw.writeUInt32LE(1, header + i * 28)
    raw.writeUInt32LE(1, header + i * 28 + 4)
    raw.writeUInt32LE(1, header + i * 28 + 8)
    raw[header + frames * 28 + i] = 17
  }
  const write = async (name: string, bytes: Buffer) => {
    const file = path.join(directory, name)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, bytes)
    return { path: name, sha256: digest(bytes) }
  }
  const mes = {
      ...(await write('source/OriginalPortalArt/portal.mes', Buffer.from('{0}{Owned.ART}\n'))),
      sourceEntry: 'art/portal/portal.mes',
    },
    art = { ...(await write('source/OriginalPortalArt/Owned.ART', raw)), sourceEntry: 'art/portal/Owned.ART' }
  if (changed === 'hash') art.sha256 = '0'.repeat(64)
  await write(
    'Gfx/2D/Original/portal/Owned/Meta.json',
    Buffer.from(JSON.stringify({ frameCount: 7, frameRate: changed === 'meta' ? 11 : 10, sourceFlags: 3 })),
  )
  const loader = new api.AssetLoader(),
    capture = api.captureContentIdentity(loader, { dataPath: directory }),
    document = { format: 'openarcanum-original-portal-art', version: 1, mes, arts: [art] }
  return { loader, capture, document, directory }
}
test('captured Portal ART uses original fps and frames and retains requested logical frame bits', async t => {
  const f = await fixture(t),
    owner = await api.loadOriginalPortalArtContent(f.capture, f.loader, f.document, [aid]),
    info = api.readOriginalPortalArtInfo(owner, aid),
    identity = f.capture.finish('owned:portal-map')
  assert.equal(info.fps, 10)
  assert.equal(info.frameCount, 7)
  assert.equal(info.sourceEntry, 'art/portal/Owned.ART')
  assert.equal(Object.isFrozen(info), true)
  assert.deepEqual(
    api.readOriginalPortalArtInfo(owner, (aid | (31 << 14)) >>> 0),
    info,
    'art_get_info does not clamp logical Portal frame bits',
  )
  assert.equal(typeof identity, 'string')
  assert.equal(/^[a-f0-9]{64}$/.test(owner.identity), true)
})
test('Portal ART refuses changed source bytes or converted fps and never invents missing-family metadata', async t => {
  for (const changed of ['hash', 'meta'] as const) {
    const f = await fixture(t, changed)
    await assert.rejects(
      api.loadOriginalPortalArtContent(f.capture, f.loader, f.document, [aid]),
      changed === 'hash' ? /source bytes differ/ : /metadata differs/,
    )
  }
  const f = await fixture(t),
    owner = await api.loadOriginalPortalArtContent(f.capture, f.loader, f.document, [aid])
  f.capture.finish('owned:portal-map')
  assert.throws(() => api.readOriginalPortalArtInfo(owner, (aid | (1 << 20)) >>> 0), /MES|source|missing/i)
})
test('Portal ART content rejects copied owners before inspecting a requested operand', () => {
  let reads = 0
  const poison = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign operand')
      },
      getPrototypeOf() {
        reads++
        throw Error('foreign operand')
      },
    },
  )
  for (const owner of [{}, Object.freeze({ identity: '0'.repeat(64) }), poison])
    assert.throws(() => api.readOriginalPortalArtInfo(owner, poison))
  assert.equal(reads, 0)
})
