// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { createScriptEyeCandyFixture } =
  require('./fixtures/original-script-eye-candy.cts') as import('./fixtures/original-script-eye-candy.cts').ScriptEyeCandyFixtures
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalSpellEyeCandyContent';
    export * from './server/authority/OriginalScriptEyeCandyContent';
    export {readScriptEyeCandyCatalog,readSpellEyeCandyCatalog} from './shared/render/ScriptEyeCandy';
    export {setOriginalEyeCandyArtRotation} from '@openarcanum/original-formats/art/OriginalEyeCandyArt';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'spell-eye-candy-content.ts',
      loader: 'ts',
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
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

const { createSpellEyeCandyFixture: fixture, selectedSpellEyeCandyText: selectedText } =
  require('./fixtures/original-spell-eye-candy.cts') as import('./fixtures/original-spell-eye-candy.cts').SpellEyeCandyFixtures
function replace(f: ReturnType<typeof fixture>, ref: { path: string; sha256: string }, bytes: Buffer) {
  f.files.set(ref.path, bytes)
  ref.sha256 = sha(bytes)
}

test('native spell150 destination row1502 yields runtime902 and independently verified fore/back resources', async () => {
  const f = fixture(),
    content = await api.loadOriginalSpellEyeCandyContent(f.document, f.reader),
    row = content.definition(150, 2)
  api.assertOriginalSpellEyeCandyContent(content)
  assert.equal(row.id, 902)
  assert.equal(row.frameCount, 2)
  assert.equal(row.fps, 15)
  assert.deepEqual(
    row.layers.map((layer: any) => [layer.kind, layer.stages[0].palette]),
    [
      ['fore', 0],
      ['back', 0],
    ],
  )
  assert.equal(content.definition(90, 2), null)
  assert.equal(content.definition(150, 0), null)
  assert.equal(api.readSpellEyeCandyCatalog(content.projection()).identity, content.identity)
  assert.throws(() => api.readScriptEyeCandyCatalog(content.projection()), /definition selectors/)
  assert.equal(Object.isFrozen(row.layers[0].stages), true)
})

test('explicit v2 admits distinct150/189 identities over their verified common artwork', async () => {
  const old = fixture({ castingEntries: true }),
    f = fixture({ timed: true, castingEntries: true }),
    legacy = await api.loadOriginalSpellEyeCandyContent(old.document, old.reader),
    content = await api.loadOriginalSpellEyeCandyContent(f.document, f.reader)
  assert.equal(legacy.definition(189, 2), null)
  assert.throws(() => api.readOriginalSpellEyeCandyNativeFacts(legacy, 189), /absent/)
  const first = content.definition(150, 2),
    second = content.definition(189, 2)
  assert.deepEqual([first.id, second.id], [902, 1136])
  assert.notEqual(first.identity, second.identity)
  assert.notEqual(content.identity, legacy.identity)
  assert.equal(first.layers[0].sourceHash, second.layers[0].sourceHash)
  assert.deepEqual(content.castingProfile(189), { primary: 'empty', projectileArt: -1, secondary: 'empty' })
  assert.deepEqual(api.readOriginalSpellEyeCandyNativeFacts(content, 189), {
    ...api.readOriginalSpellEyeCandyNativeFacts(content),
    spellId: 189,
    runtimeId: 1136,
    sourceRow: 1892,
  })
  assert.deepEqual(
    api.readSpellEyeCandyCatalog(content.projection()).definitions.map((r: any) => r.id),
    [902, 1136],
  )
  assert.throws(() => api.readScriptEyeCandyCatalog(content.projection()), /definition selectors/)
  content.dispose()
  assert.throws(() => api.readOriginalSpellEyeCandyNativeFacts(content, 189), /disposed/)
})

test('v2 refuses mismatched profile versions and incomplete native189 prefixes', async () => {
  for (const [version, profile] of [
    [1, 'native-item-spell-eye-candy-150-189-v2'],
    [2, 'native-item-spell-eye-candy-v1'],
  ]) {
    const f = fixture({ timed: true })
    await assert.rejects(
      api.loadOriginalSpellEyeCandyContent({ ...f.document, version, profile }, f.reader),
      /unsupported content profile/,
    )
  }
  const f = fixture({ timed: true, missingGroup: 188 })
  await assert.rejects(api.loadOriginalSpellEyeCandyContent(f.document, f.reader), /selected spell effect/)
})

test('the selected spell definition cannot be supplied by runtime ID902 or row9020', async () => {
  for (const selectedRow of [902, 9020]) {
    const f = fixture({ selectedRow })
    await assert.rejects(api.loadOriginalSpellEyeCandyContent(f.document, f.reader), /selected spell effect/)
  }
})

test('a later selected row cannot bypass the native first absent base-group stop', async () => {
  for (const missingGroup of [0, 149, 150]) {
    const f = fixture({ missingGroup })
    await assert.rejects(api.loadOriginalSpellEyeCandyContent(f.document, f.reader), /outside the native loaded prefix/)
  }
  const empty = fixture({ text: '' })
  await assert.rejects(
    api.loadOriginalSpellEyeCandyContent(empty.document, empty.reader),
    /unsupported selected spell effect row/,
  )
})

test('spell and script suppliers retain separate brands and identity even when ART files are shared', async () => {
  const script = createScriptEyeCandyFixture(),
    spell = fixture()
  const a = await api.loadOriginalScriptEyeCandyContent(script.document, script.reader),
    b = await api.loadOriginalSpellEyeCandyContent(spell.document, spell.reader)
  assert.notEqual(a.identity, b.identity)
  assert.throws(() => api.assertOriginalScriptEyeCandyContent(b), /foreign/)
  assert.throws(() => api.assertOriginalSpellEyeCandyContent(a), /foreign/)
  assert.throws(() => api.readSpellEyeCandyCatalog(a.projection()), /array|selectors/)
  assert.throws(() => api.assertOriginalSpellEyeCandyContent({ ...b }), /foreign/)
  spell.document.rules.sourceEntry = 'rules/ScriptEyeCandy.mes'
  await assert.rejects(
    api.loadOriginalSpellEyeCandyContent(spell.document, spell.reader),
    /wrong original rules supplier/,
  )
})

test('raw ART, physical palette, Meta, Stage and indexed pixels still pass through the shared verifier', async () => {
  const f = fixture({ palette1: true }),
    content = await api.loadOriginalSpellEyeCandyContent(f.document, f.reader)
  assert.equal(content.definition(150, 2).layers[0].stages[0].palette, 1)
  for (const field of ['source', 'meta', 'stage', 'texture'] as const) {
    const bad = fixture(),
      art = bad.document.art[0]!,
      ref = field === 'source' || field === 'meta' ? art[field] : art.stages[0]![field]
    ref.sha256 = '0'.repeat(64)
    await assert.rejects(api.loadOriginalSpellEyeCandyContent(bad.document, bad.reader), /hash differs/)
  }
  const changed = fixture(),
    stage = changed.document.art[0]!.stages[0]!.stage
  const data = JSON.parse(changed.files.get(stage.path)!.toString()),
    frame = Object.values(data.frames)[0] as { center: { x: number } }
  frame.center.x++
  replace(changed, stage, Buffer.from(JSON.stringify(data)))
  await assert.rejects(api.loadOriginalSpellEyeCandyContent(changed.document, changed.reader), /geometry differs/)
})

test('unsupported sound, palette, flags, scale and inconsistent fore/back cadence reject', async () => {
  for (const text of [
    selectedText.replace('24070', '24071'),
    selectedText.replace('Palette: 1', 'Palette: 2'),
    selectedText.replace('overlay_fb', 'overlay_f'),
    selectedText.replace('100%', '50%'),
  ]) {
    const f = fixture({ text })
    await assert.rejects(
      api.loadOriginalSpellEyeCandyContent(f.document, f.reader),
      /unsupported selected spell effect/,
    )
  }
  const sound = fixture()
  replace(sound, sound.document.sound, Buffer.from('{24070}{nonempty.wav}'))
  await assert.rejects(api.loadOriginalSpellEyeCandyContent(sound.document, sound.reader), /explicitly empty/)
  const cadence = fixture({ backFps: 10 })
  await assert.rejects(api.loadOriginalSpellEyeCandyContent(cadence.document, cadence.reader), /cadence differs/)
})

test('whole supplier bytes determine identity while captured content survives caller buffer edits', async () => {
  const a = fixture(),
    b = fixture(),
    bytes = b.files.get(b.document.rules.path)!
  replace(b, b.document.rules, Buffer.concat([bytes, Buffer.from('\n// independently authored annotation\n')]))
  const left = await api.loadOriginalSpellEyeCandyContent(a.document, a.reader),
    right = await api.loadOriginalSpellEyeCandyContent(b.document, b.reader)
  assert.notEqual(left.identity, right.identity)
  assert.deepEqual(left.definition(150, 2).layers, right.definition(150, 2).layers)
  a.files.get(a.document.rules.path)!.fill(0)
  assert.equal(left.definition(150, 2).id, 902)
})

test('disposal revokes retained access and descriptor getters reject before reads or invocation', async () => {
  const f = fixture(),
    content = await api.loadOriginalSpellEyeCandyContent(f.document, f.reader)
  const row = content.definition(150, 2)
  content.dispose()
  content.dispose()
  assert.equal(row.id, 902)
  assert.throws(() => content.projection(), /disposed/)
  assert.throws(() => content.definition(150, 2), /disposed/)
  assert.throws(() => api.assertOriginalSpellEyeCandyContent(content), /foreign or disposed/)
  const bad = fixture()
  let getters = 0,
    reads = 0
  Object.defineProperty(bad.document.rules, 'sourceEntry', {
    get() {
      getters++
      return 'rules/SpellEyeCandy.mes'
    },
  })
  await assert.rejects(
    api.loadOriginalSpellEyeCandyContent(bad.document, {
      async readBytes() {
        reads++
        return undefined
      },
    }),
    /wrong original rules supplier/,
  )
  assert.equal(getters, 0)
  assert.equal(reads, 0)
})

module.exports = {}

test('live casting profile requires genuinely present empty source rows, independently of destination resources', async () => {
  const absent = fixture(),
    incomplete = await api.loadOriginalSpellEyeCandyContent(absent.document, absent.reader)
  assert.equal(incomplete.definition(150, 2).id, 902)
  assert.throws(() => incomplete.castingProfile(150), /present-empty/)
  const actual = fixture({ castingEntries: true }),
    content = await api.loadOriginalSpellEyeCandyContent(actual.document, actual.reader)
  assert.deepEqual(content.castingProfile(150), { primary: 'empty', projectileArt: -1, secondary: 'empty' })
  assert.throws(() => content.castingProfile(149), /present-empty/)
  for (const row of [1500, 1501, 1504]) {
    const changed = fixture({ castingEntries: true }),
      bytes = changed.files.get(changed.document.rules.path)!
    replace(changed, changed.document.rules, Buffer.from(bytes.toString().replace(`{${row}}{}`, `{${row}}{Art: 7}`)))
    const changedContent = await api.loadOriginalSpellEyeCandyContent(changed.document, changed.reader)
    assert.throws(() => changedContent.castingProfile(150), /present-empty/)
  }
  content.dispose()
  assert.throws(() => content.castingProfile(150), /disposed/)
})

test('private native facts retain actual parsed Art373 and requested palette while physical rotation and palette remain independent', async () => {
  for (const palette1 of [false, true]) {
    const f = fixture({ palette1, text: selectedText.replace('Art: 500', 'Art: 373') })
    replace(f, f.document.names, Buffer.from('{373}{Owned}'))
    const content = await api.loadOriginalSpellEyeCandyContent(f.document, f.reader),
      native = api.readOriginalSpellEyeCandyNativeFacts(content),
      row = content.definition(150, 2)
    assert.deepEqual(native, {
      spellId: 150,
      componentIndex: 2,
      runtimeId: 902,
      sourceRow: 1502,
      artNumber: 373,
      requestedPalette: 1,
      nativeScale: 4,
      translucent: 1,
      nativeFlags: 0xab,
      foreWord: 0xeba80118,
      backWord: 0xeba80158,
    })
    assert.equal(api.setOriginalEyeCandyArtRotation(native.foreWord, 4), 0xeba80918)
    assert.equal(api.setOriginalEyeCandyArtRotation(native.backWord, 4), 0xeba80958)
    assert.deepEqual(
      row.layers.map((layer: any) => [layer.kind, layer.stages[0].rotation, layer.stages[0].palette]),
      [
        ['fore', 0, palette1 ? 1 : 0],
        ['back', 0, palette1 ? 1 : 0],
      ],
    )
    assert.equal(native.requestedPalette, 1, 'fallback palette0 does not change the requested native bits')
    assert.equal(Object.hasOwn(content, 'native'), false)
    assert.equal(Object.hasOwn(row, 'foreWord'), false)
    assert.equal(api.readSpellEyeCandyCatalog(content.projection()).identity, content.identity)
    content.dispose()
  }
})
test('literal Art0 is retained from the verified row and changes identity independently of identical ART filenames', async () => {
  const f = fixture({ text: selectedText.replace('Art: 500', 'Art: 0') }),
    g = fixture()
  replace(f, f.document.names, Buffer.from('{0}{Owned}'))
  const zero = await api.loadOriginalSpellEyeCandyContent(f.document, f.reader),
    ordinary = await api.loadOriginalSpellEyeCandyContent(g.document, g.reader),
    native = api.readOriginalSpellEyeCandyNativeFacts(zero)
  assert.equal(native.artNumber, 0)
  assert.equal(native.foreWord, 0xe0000118)
  assert.equal(native.backWord, 0xe0000158)
  assert.equal(zero.identity === ordinary.identity, false)
  assert.deepEqual(zero.definition(150, 2).layers, ordinary.definition(150, 2).layers)
  f.files.get(f.document.rules.path)!.fill(0)
  assert.equal(api.readOriginalSpellEyeCandyNativeFacts(zero) === native, true)
  assert.equal(Object.isFrozen(native), true)
  assert.equal(Reflect.set(native, 'artNumber', 500), false)
  assert.equal(native.artNumber, 0)
  zero.dispose()
  ordinary.dispose()
})
test('private native lookup accepts only the exact live spell capability and disposal revokes new reads', async () => {
  const f = fixture(),
    content = await api.loadOriginalSpellEyeCandyContent(f.document, f.reader),
    native = api.readOriginalSpellEyeCandyNativeFacts(content),
    script = createScriptEyeCandyFixture(),
    other = await api.loadOriginalScriptEyeCandyContent(script.document, script.reader)
  for (const value of [{ ...content }, Object.create(content), { ...native }, other, null, 902])
    assert.throws(() => api.readOriginalSpellEyeCandyNativeFacts(value), /foreign or disposed/)
  content.dispose()
  assert.throws(() => api.readOriginalSpellEyeCandyNativeFacts(content), /foreign or disposed/)
  assert.equal(native.artNumber, 500, 'detached facts remain inert data after owner disposal')
  other.dispose()
})
