// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const { createAnimEyeCandyFixture: fixture } =
  require('./fixtures/original-anim-eye-candy.cts') as import('./fixtures/original-anim-eye-candy.cts').AnimEyeCandyFixtures
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalAnimEyeCandyContent';export {assertOriginalSpellEyeCandyContent} from './server/authority/OriginalSpellEyeCandyContent';export {readScriptEyeCandyCatalog,readSpellEyeCandyCatalog} from './shared/render/ScriptEyeCandy';",
        resolveDir: path.resolve(__dirname, '../src'),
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
test('damage content verifies all eleven foreground resources while retaining native normal add palette and sound facts', async () => {
  for (const palette1 of [false, true]) {
    const f = fixture({ palette1 }),
      sound = Buffer.from('{24070}{owned-other-effect.wav}{24105}{owned-electrical.wav}')
    f.files.set(f.document.sound.path, sound)
    f.document.sound.sha256 = createHash('sha256').update(sound).digest('hex')
    const content = await api.loadOriginalAnimEyeCandyContent(f.document, f.reader),
      rows = content.projection().definitions
    assert.equal(rows.length, 11)
    assert.equal(rows[0].blend, 'normal')
    assert.equal(rows[2].blend, 'add')
    assert.equal(
      rows.every((row: any) => row.layers.length === 1 && row.layers[0].kind === 'fore'),
      true,
    )
    assert.equal(rows[0].layers[0].stages[0].palette, palette1 ? 1 : 0)
    const normal = api.readOriginalDamageEyeCandyNativeFacts(content, 0),
      electrical = api.readOriginalDamageEyeCandyNativeFacts(content, 2)
    assert.deepEqual(
      [normal.nativeFlags, normal.soundId, normal.requestedPalette, normal.nativeScale],
      [0xa1, -1, 1, 4],
    )
    assert.deepEqual([electrical.nativeFlags, electrical.soundId], [0xa9, 24105])
    assert.notEqual(normal.foreWord, electrical.foreWord)
    assert.equal(Object.isFrozen(normal), true)
    content.dispose()
  }
})
test('damage content rejects a missing prefix row an extra loaded row and the wrong supplier without treating initial11 as capacity', async () => {
  for (const f of [fixture({ missing: 0 }), fixture({ missing: 5 }), fixture({ extra: true })])
    await assert.rejects(api.loadOriginalAnimEyeCandyContent(f.document, f.reader), /eleven-row prefix/)
  const wrong = fixture()
  wrong.document.rules.sourceEntry = 'rules/CombatEyeCandy.mes'
  await assert.rejects(api.loadOriginalAnimEyeCandyContent(wrong.document, wrong.reader), /wrong native list/)
})
test('damage brands cannot authorize spell or script playback and disposal revokes captured native facts', async () => {
  const f = fixture(),
    content = await api.loadOriginalAnimEyeCandyContent(f.document, f.reader)
  assert.throws(() => api.assertOriginalSpellEyeCandyContent(content), /foreign/)
  assert.throws(() => api.readScriptEyeCandyCatalog(content.projection()), { code: 'INVALID_SCRIPT_EYE_CANDY' })
  assert.throws(() => api.readSpellEyeCandyCatalog(content.projection()), { code: 'INVALID_SCRIPT_EYE_CANDY' })
  assert.throws(() => api.readOriginalDamageEyeCandyNativeFacts({ ...content }, 0), /foreign/)
  let touched = 0
  assert.throws(
    () =>
      api.readOriginalDamageEyeCandyNativeFacts(
        new Proxy(
          {},
          {
            get() {
              touched++
              throw Error('proxy')
            },
          },
        ),
        0,
      ),
    /foreign/,
  )
  assert.equal(touched, 0)
  content.dispose()
  assert.throws(() => api.readOriginalDamageEyeCandyNativeFacts(content, 0), /disposed/)
  assert.throws(() => content.projection(), /disposed/)
})
test('damage resource admission rejects pixel metadata and hashes while whole source annotations change identity', async () => {
  const f = fixture(),
    ref = f.document.art[0].stages[0].stage,
    data = JSON.parse(f.files.get(ref.path)!.toString())
  ;(Object.values(data.frames)[0] as any).center.x++
  const bytes = Buffer.from(JSON.stringify(data))
  f.files.set(ref.path, bytes)
  ref.sha256 = createHash('sha256').update(bytes).digest('hex')
  await assert.rejects(api.loadOriginalAnimEyeCandyContent(f.document, f.reader), /geometry differs/)
  const a = fixture(),
    b = fixture(),
    raw = Buffer.concat([b.files.get(b.document.rules.path)!, Buffer.from('\n// owned annotation\n')])
  b.files.set(b.document.rules.path, raw)
  b.document.rules.sha256 = createHash('sha256').update(raw).digest('hex')
  const left = await api.loadOriginalAnimEyeCandyContent(a.document, a.reader),
    right = await api.loadOriginalAnimEyeCandyContent(b.document, b.reader)
  assert.notEqual(left.identity, right.identity)
  assert.deepEqual(left.definition(0).layers, right.definition(0).layers)
  left.dispose()
  right.dispose()
})

test('native ART metadata retains source action frames across current word frames and is revoked with its content', async () => {
  const f = fixture(),
    content = await api.loadOriginalAnimEyeCandyContent(f.document, f.reader),
    word = api.readOriginalDamageEyeCandyNativeFacts(content, 0).foreWord
  const header = api.readOriginalDamageEyeCandyArtMetadata(content, word)
  assert.deepEqual(header, { number: 500, kind: 'fore', fps: 15, frameCount: 2, actionFrame: 0 })
  assert.equal(Object.isFrozen(header), true)
  assert.deepEqual(api.readOriginalDamageEyeCandyArtMetadata(content, (word ^ (1 << 12)) >>> 0), header)
  content.dispose()
  assert.throws(() => api.readOriginalDamageEyeCandyArtMetadata(content, word), /disposed/)
})
