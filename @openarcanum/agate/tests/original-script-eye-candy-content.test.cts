// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { createScriptEyeCandyFixture } =
  require('./fixtures/original-script-eye-candy.cts') as import('./fixtures/original-script-eye-candy.cts').ScriptEyeCandyFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalScriptEyeCandyContent'; export {readScriptEyeCandyCatalog} from './shared/render/ScriptEyeCandy';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'script-eye-candy-content.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const replace = (
  f: ReturnType<typeof createScriptEyeCandyFixture>,
  ref: { path: string; sha256: string },
  bytes: Buffer,
) => {
  f.files.set(ref.path, bytes)
  ref.sha256 = sha(bytes)
}
test('nine real source rows bind physical ART, complete frames and palette fallback into a frozen client catalog', async () => {
  const f = createScriptEyeCandyFixture(),
    c = await api.loadOriginalScriptEyeCandyContent(f.document, f.reader),
    d = c.definition(37)
  api.assertOriginalScriptEyeCandyContent(c)
  assert.equal(c.projection().definitions.length, 9)
  assert.equal(d.fps, 15)
  assert.equal(d.frameCount, 2)
  assert.deepEqual(
    d.layers.map((l: any) => [l.kind, l.stages[0].rotation, l.stages[0].palette]),
    [
      ['fore', 0, 0],
      ['back', 0, 0],
    ],
  )
  assert.equal(d.layers[0].metaPath, 'Gfx/2D/Original/eye_candy/Owned_F/Meta.json')
  assert.equal(Object.isFrozen(d.layers[0].stages), true)
  assert.equal(c.definition(999), null)
  assert.equal(api.readScriptEyeCandyCatalog(c.projection()).identity, c.identity)
})
test('a physically present palette1 is selected without renumbering source palette identities', async () => {
  const f = createScriptEyeCandyFixture({ palette1: true }),
    c = await api.loadOriginalScriptEyeCandyContent(f.document, f.reader)
  assert.equal(c.definition(35).layers[0].stages[0].palette, 1)
  assert.equal(f.document.art[0]!.stages.length, 2)
})
test('raw, Meta, Stage and PNG hashes are independently mandatory', async () => {
  for (const field of ['source', 'meta', 'stage', 'texture'] as const) {
    const f = createScriptEyeCandyFixture(),
      ref = field === 'source' || field === 'meta' ? f.document.art[0]![field] : f.document.art[0]!.stages[0]![field]
    ref.sha256 = '0'.repeat(64)
    await assert.rejects(api.loadOriginalScriptEyeCandyContent(f.document, f.reader), /hash differs/)
  }
})
test('freshly rehashed geometry forgery cannot change source hotspot or hide source motion', async () => {
  for (const field of ['center', 'delta'] as const) {
    const f = createScriptEyeCandyFixture(),
      ref = f.document.art[0]!.stages[0]!.stage,
      doc = JSON.parse(f.files.get(ref.path)!.toString())
    const key = Object.keys(doc.frames)[0]!
    doc.frames[key][field].x += 1
    replace(f, ref, Buffer.from(JSON.stringify(doc)))
    await assert.rejects(api.loadOriginalScriptEyeCandyContent(f.document, f.reader), /geometry differs/)
  }
})
test('rehashed PNG from different index pixels cannot impersonate the same source ART', async () => {
  const f = createScriptEyeCandyFixture(),
    art = f.document.art[0]!,
    raw = Buffer.from(f.files.get(art.source.path)!)
  raw[raw.length - 1] = 1
  const built = buildArtAtlases(raw, art.source.sourceEntry!, art.resourcePath, { missingPalette: 'fallback-zero' })
  replace(f, art.stages[0]!.texture, Buffer.from(built.sheets[0]!.png))
  await assert.rejects(api.loadOriginalScriptEyeCandyContent(f.document, f.reader), /pixels differ/)
})
test('the selected whole rules, names and explicit empty sound row are required', async () => {
  for (const [field, text, error] of [
    [
      'rules',
      '{35}{Art: 500, Palette: 1, Scale: 100%, Blend: Add, Sound: 24070, Flags: overlay_f | animates | loops}',
      /selected source row/,
    ],
    ['names', '{500}{Other}', /supplier\/resource/],
    ['sound', '{24070}{invented.wav}', /explicitly empty/],
    ['sound', '{1}{}', /explicitly empty/],
  ] as const) {
    const f = createScriptEyeCandyFixture()
    replace(f, f.document[field], Buffer.from(text))
    await assert.rejects(api.loadOriginalScriptEyeCandyContent(f.document, f.reader), error)
  }
})
test('name-only standalone ASCII section headings preserve whole source identity and strict record checks', async () => {
  const f = createScriptEyeCandyFixture(),
    ref = f.document.names
  replace(f, ref, Buffer.from('// Name sections\r\n-----NEC-EVIL-conjure palette 1\r\n{500}{Owned}\r\nConveyance\r\n'))
  const c = await api.loadOriginalScriptEyeCandyContent(f.document, f.reader)
  assert.equal(c.projection().definitions.length, 9)
  assert.equal(c.sources.find((row: any) => row.path === ref.path).sha256, sha(f.files.get(ref.path)!))
  for (const annotation of ['bad {record}', 'bad\tcontrol', 'A'.repeat(129), '{500}{Owned}\n{500}{Owned}']) {
    const bad = createScriptEyeCandyFixture()
    replace(bad, bad.document.names, Buffer.from(`{500}{Owned}\n${annotation}\n`))
    await assert.rejects(api.loadOriginalScriptEyeCandyContent(bad.document, bad.reader), /annotation|duplicate/)
  }
})
test('foreground/background timing must be genuinely shared, never guessed from one layer', async () => {
  const f = createScriptEyeCandyFixture({ backFps: 30 })
  await assert.rejects(api.loadOriginalScriptEyeCandyContent(f.document, f.reader), /cadence differs/)
})
test('unselected, duplicate or wrong-layer suppliers do not mint a resource grant', async () => {
  const duplicate = createScriptEyeCandyFixture()
  duplicate.document.art.push(duplicate.document.art[0]!)
  await assert.rejects(api.loadOriginalScriptEyeCandyContent(duplicate.document, duplicate.reader), /duplicate/)
  const wrong = createScriptEyeCandyFixture()
  wrong.document.art[0]!.source.sourceEntry = 'art/eye_candy/Other_F.ART'
  await assert.rejects(api.loadOriginalScriptEyeCandyContent(wrong.document, wrong.reader), /supplier\/resource/)
  const absent = createScriptEyeCandyFixture()
  absent.files.delete(absent.document.art[0]!.source.path)
  await assert.rejects(api.loadOriginalScriptEyeCandyContent(absent.document, absent.reader), /missing or oversized/)
})
test('descriptor and stage accessors reject without invocation before any byte read', async () => {
  const f = createScriptEyeCandyFixture()
  let accesses = 0,
    reads = 0
  Object.defineProperty(f.document.art[0]!.stages, '0', {
    get() {
      accesses++
      throw Error('getter')
    },
  })
  await assert.rejects(
    api.loadOriginalScriptEyeCandyContent(f.document, {
      async readBytes() {
        reads++
        return undefined
      },
    }),
    /array data/,
  )
  assert.equal(accesses, 0)
  assert.equal(reads, 0)
})
test('admitted data survives caller-buffer edits while disposal revokes genuine catalog access', async () => {
  const f = createScriptEyeCandyFixture(),
    c = await api.loadOriginalScriptEyeCandyContent(f.document, f.reader),
    id = c.identity
  for (const bytes of f.files.values()) bytes.fill(0)
  f.files.clear()
  f.document.art.length = 0
  assert.equal(c.definition(35).fps, 15)
  assert.equal(c.identity, id)
  assert.throws(() => api.assertOriginalScriptEyeCandyContent({ ...c }), /foreign/)
  c.dispose()
  c.dispose()
  assert.throws(() => api.assertOriginalScriptEyeCandyContent(c), /disposed/)
  assert.throws(() => c.projection(), /disposed/)
})
test('changed palette suppliers alter catalog identity even with identical effect IDs and timings', async () => {
  const a = createScriptEyeCandyFixture(),
    b = createScriptEyeCandyFixture({ palette1: true })
  const one = await api.loadOriginalScriptEyeCandyContent(a.document, a.reader),
    two = await api.loadOriginalScriptEyeCandyContent(b.document, b.reader)
  assert.notEqual(one.identity, two.identity)
  assert.notEqual(one.definition(35).identity, two.definition(35).identity)
})
test('async admission captures its reader and profile before callers can replace them', async () => {
  const f = createScriptEyeCandyFixture(),
    baseline = await api.loadOriginalScriptEyeCandyContent(f.document, f.reader)
  let reads = 0
  const reader = {
    async readBytes(name: string): Promise<Uint8Array | undefined> {
      if (++reads === 1) {
        f.document.profile = 'changed-after-admission'
        reader.readBytes = async () => {
          throw Error('replacement reader observed')
        }
      }
      return f.files.get(name)
    },
  }
  const content = await api.loadOriginalScriptEyeCandyContent(f.document, reader)
  assert.equal(content.identity, baseline.identity)
  assert.ok(reads > 3)
})
test('intrinsic typed-array bounds reject an oversized view and never observe a shadow length getter', async () => {
  const f = createScriptEyeCandyFixture()
  let getters = 0
  const content = await api.loadOriginalScriptEyeCandyContent(f.document, {
    async readBytes(name: string) {
      const source = f.files.get(name)
      if (!source) return undefined
      const copy = new Uint8Array(source)
      Object.defineProperty(copy, 'length', {
        get() {
          getters++
          throw Error('length observed')
        },
      })
      return copy
    },
  })
  assert.equal(content.projection().definitions.length, 9)
  assert.equal(getters, 0)
  const oversized = new Uint8Array(4 * 1024 * 1024 + 1)
  Object.defineProperty(oversized, 'length', { value: 1 })
  await assert.rejects(
    api.loadOriginalScriptEyeCandyContent(f.document, {
      async readBytes() {
        return oversized
      },
    }),
    /oversized/,
  )
})
