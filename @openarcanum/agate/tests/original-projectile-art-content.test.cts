// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { artwork } =
  require('./fixtures/original-startup.cts') as import('./fixtures/original-startup.cts').OwnedOriginalStartupFixtures
const { originalProjectileArtContentFixture } =
  require('./fixtures/original-projectile-art-content.cts') as import('./fixtures/original-projectile-art-content.cts').OwnedProjectileArtContentFixtures
let api: typeof import('../src/server/authority/OriginalProjectileArtContent')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalProjectileArtContent'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-projectile-art-content.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(r.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const fixture = () =>
  originalProjectileArtContentFixture({
    files: new Map([
      [
        'source/arrow.ART',
        artwork(
          Array.from({ length: 8 }, () => ({ width: 5, height: 3 })),
          { rotations: 8, palettes: [0] },
        ),
      ],
    ]),
  })
test('projectile ART content derives frame extents hotspots motion and visual selectors from captured bytes', async () => {
  const f = fixture(),
    c = (await api.loadOriginalProjectileArtContent(f.descriptor, f.reader))!,
    r = api.readOriginalProjectileArtFrame(c, 0x40081000)
  assert.equal(r.sourceEntry, 'art/scenery/owned-arrow2.ART')
  assert.equal(r.requestedRotation, 2)
  assert.equal(r.physicalRotation, 2)
  assert.deepEqual(r.bounds, { left: -4, top: -6, width: 13, height: 7 })
  assert.deepEqual(r.motion, { x: 2, y: -2 })
  assert.equal(r.visual.rawId, 0x40081000)
  assert.equal(Object.isFrozen(c) && Object.isFrozen(r) && Object.isFrozen(r.bounds), true)
})
test('projectile ART content preserves requested identity while applying source rotation and palette fallback', async () => {
  const f = fixture(),
    c = (await api.loadOriginalProjectileArtContent(f.descriptor, f.reader))!,
    r = api.readOriginalProjectileArtFrame(c, 0x40103830)
  assert.equal(r.requestedRotation, 7)
  assert.equal(r.physicalRotation, 0)
  assert.equal(r.palette, 0)
  assert.equal(r.visual.rawId, 0x40103830)
  assert.deepEqual(r.bounds, { left: 3, top: -6, width: 12, height: 4 })
})
test('projectile ART content refuses hash changes duplicate identities and unreachable MES assets', async () => {
  const f = fixture()
  f.files.get('source/motion-arrow2.ART')![0] ^= 1
  await assert.rejects(() => api.loadOriginalProjectileArtContent(f.descriptor, f.reader), /hash/)
  const g = fixture(),
    duplicate = structuredClone(g.descriptor)
  duplicate.arts.push({ ...duplicate.arts[0]!, sourceEntry: 'ART/SCENERY/OWNED-ARROW.art' })
  await assert.rejects(() => api.loadOriginalProjectileArtContent(duplicate, g.reader), /duplicate/)
  const h = fixture(),
    unreachable = structuredClone(h.descriptor)
  unreachable.arts[1]!.sourceEntry = 'art/scenery/undeclared.ART'
  await assert.rejects(() => api.loadOriginalProjectileArtContent(unreachable, h.reader), /MES/)
})
test('projectile ART content rejects copied capabilities unknown words unavailable frames and non-Scenery families', async () => {
  const f = fixture(),
    c = (await api.loadOriginalProjectileArtContent(f.descriptor, f.reader))!
  assert.throws(() => api.readOriginalProjectileArtFrame(structuredClone(c), 0x40000000), /genuine/)
  for (const aid of [NaN, 0x50000000, 0x40200000, 0x40084000])
    assert.throws(() => api.readOriginalProjectileArtFrame(c, aid))
})
test('projectile ART content snapshots descriptor and asset bytes before later caller mutation', async () => {
  const f = fixture(),
    c = (await api.loadOriginalProjectileArtContent(f.descriptor, f.reader))!,
    id = c.identity
  f.files.get('source/motion-arrow2.ART')!.fill(0)
  f.descriptor.arts.length = 0
  const r = api.readOriginalProjectileArtFrame(c, 0x40081000)
  assert.equal(c.identity, id)
  assert.equal(r.bounds.width, 13)
})
test('projectile ART declarations refuse Proxy accessors and extra array getters before byte suppliers', async () => {
  let touches = 0
  const reader = {
      async readBytes() {
        touches++
        return undefined
      },
    },
    f = fixture(),
    value = structuredClone(f.descriptor)
  Object.defineProperty(value.arts, 'extra', {
    get() {
      touches++
      throw Error('extra getter dispatched')
    },
    enumerable: true,
  })
  await assert.rejects(() => api.loadOriginalProjectileArtContent(value, reader))
  await assert.rejects(() =>
    api.loadOriginalProjectileArtContent(
      new Proxy(
        {},
        {
          get() {
            touches++
            throw Error('Proxy dispatched')
          },
        },
      ),
      reader,
    ),
  )
  assert.equal(touches, 0)
})
test('projectile ART source identity changes when actual pixels change even with identical frame geometry', async () => {
  const f = fixture(),
    g = fixture(),
    ref = g.descriptor.arts[1]!.file,
    b = g.files.get(ref.path)!
  b[b.length - 1] ^= 1
  ref.sha256 = require('node:crypto').createHash('sha256').update(b).digest('hex')
  const a = (await api.loadOriginalProjectileArtContent(f.descriptor, f.reader))!,
    c = (await api.loadOriginalProjectileArtContent(g.descriptor, g.reader))!
  assert.notEqual(a.identity, c.identity)
  assert.deepEqual(
    api.readOriginalProjectileArtFrame(a, 0x40081000).bounds,
    api.readOriginalProjectileArtFrame(c, 0x40081000).bounds,
  )
})
