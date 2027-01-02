// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptManifest } from '../dist-types/shared/scripting/NodeScriptLoader'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  id = 'owned:30282'
const sha = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex')
// Independently authored bytes identify this test supplier only. The local
// module loader validates metadata and code hashes; it does not parse an SCR
// file or itself grant execution authority over a raw retail source.
const original = {
  sourceEntry: 'scr/30282OwnedProvenance.scr',
  sha256: sha(Buffer.from('owned SCR provenance supplier v1')),
}
const editable = (
  value: number,
  header = `// Original: ${original.sourceEntry}; SHA256:${original.sha256}`,
) => `${header}
import {defineScript,flow,type ServerScriptContext} from '@openarcanum/agate/script-api'
export default defineScript({apiVersion:1,id:'${id}',name:'Owned provenance witness',realm:'server',entryPoints:{
  0(ctx:ServerScriptContext){ctx.shared.variable(1).value=${value};return flow.runDefault();}
}})
`
const compiled = `const {defineScript,flow}=require('@openarcanum/agate/script-api');
module.exports.default=defineScript({apiVersion:1,id:'${id}',name:'Owned provenance witness',realm:'server',entryPoints:{
  0(ctx){ctx.shared.variable(1).value=7;return flow.runDefault();}}});`
let api: any, compiler: any
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as Loader} from './shared/scripting/NodeScriptLoader';
    export {default as Engine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'script-provenance.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const moduleFile = __filename + '.bundle.cjs',
    loaded = new Module(moduleFile, module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
  loaded.filename = moduleFile
  loaded.paths = Module._nodeModulePaths(root)
  loaded._compile(result.outputFiles[0]!.text, moduleFile)
  api = loaded.exports
  compiler = await import(pathToFileURL(path.join(root, 'scripts/build/build-game-scripts.mts')).href)
})
async function fixture(t: import('node:test').TestContext, code = compiled) {
  const directory = await fs.mkdtemp(path.join(process.env.TMPDIR!, 'script-provenance-'))
  const source = editable(7),
    manifest: ScriptManifest = {
      apiVersion: 1,
      scripts: [
        {
          id,
          realm: 'server',
          source: 'current.ts',
          compiled: 'current.cjs',
          sourceSha256: sha(source),
          sha256: sha(code),
          original: { ...original },
        },
      ],
      files: [],
    }
  const manifestPath = path.join(directory, 'manifest.json'),
    loaders: any[] = [],
    engines: any[] = []
  const write = () => fs.writeFile(manifestPath, JSON.stringify(manifest))
  await fs.writeFile(path.join(directory, 'current.ts'), source)
  await fs.writeFile(path.join(directory, 'current.cjs'), code)
  await write()
  const load = () => {
    const loader = new api.Loader(manifestPath, { realm: 'server' })
    loaders.push(loader)
    return loader
  }
  const engine = (loader: any) => {
    const value = new api.Engine({
      resolver: loader,
      host: { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
    })
    engines.push(value)
    return value
  }
  t.after(async () => {
    for (const engine of engines) engine.dispose()
    for (const loader of loaders) loader.dispose()
    await fs.rm(directory, { recursive: true, force: true })
  })
  return { directory, manifestPath, source, manifest, entry: manifest.scripts[0]!, write, load, engine }
}
test('valid original source path/hash is a detached frozen metadata record alongside independent current code hashes', async t => {
  const f = await fixture(t),
    loader = f.load(),
    entry = loader.manifest.scripts[0]
  assert.deepEqual(entry.original, original)
  assert.equal(Object.isFrozen(entry.original), true)
  assert.equal(Object.isFrozen(entry), true)
  assert.equal(Object.isFrozen(loader.manifest.scripts), true)
  assert.equal(Object.isFrozen(loader.manifest.files), true)
  assert.equal(
    Reflect.set(loader.manifest.scripts, '0', {
      ...entry,
      original: { sourceEntry: 'scr/forged.scr', sha256: '0'.repeat(64) },
    }),
    false,
  )
  assert.equal(Reflect.set(loader.manifest.files, '0', { path: 'forged.ts', sha256: '0'.repeat(64) }), false)
  assert.equal(entry.sourceSha256, sha(f.source))
  assert.equal(entry.sha256, sha(compiled))
  assert.notEqual(entry.original.sha256, entry.sourceSha256)
  assert.equal(Reflect.set(entry.original, 'sourceEntry', 'scr/forged.scr'), false)
  f.entry.original = { sourceEntry: 'SCR/Different Owned Source.SCR', sha256: 'a'.repeat(64) }
  await f.write()
  assert.deepEqual(
    loader.manifest.scripts[0].original,
    original,
    'editing caller/manifest data cannot rewrite an admitted original record',
  )
  assert.equal(loader.resolve(id, 'server').id, id)
})
test('valid original provenance participates in checkpoint identity even when executable/source bytes are identical', async t => {
  const f = await fixture(t),
    first = f.load(),
    engine = f.engine(first)
  engine.prepare({ scriptId: id }).commit()
  const saved = engine.snapshot()
  const same = f.load(),
    sameEngine = f.engine(same),
    restoration = sameEngine.prepareRestore(saved)
  restoration.commit()
  assert.equal(sameEngine.snapshot().shared.variables['owned:1'], 7)
  f.entry.original = { ...original, sha256: 'b'.repeat(64) }
  await f.write()
  const changed = f.load(),
    changedEngine = f.engine(changed)
  assert.notEqual(changed.contentIdentity, first.contentIdentity)
  assert.throws(() => changedEngine.prepareRestore(saved), { code: 'INVALID_SNAPSHOT' })
  assert.equal(
    changed.resolve(id, 'server').id,
    id,
    'different provenance does not silently change the verified executable',
  )
  assert.equal(changed.manifest.scripts[0].sha256, first.manifest.scripts[0].sha256)
})
test('malformed original metadata shapes, source selectors and digests reject before any module can execute', async t => {
  const probe = '__ownedScriptOriginalProvenanceProbe',
    code = `globalThis.${probe}=(globalThis.${probe}||0)+1;\n${compiled}`
  const f = await fixture(t, code),
    valid = { ...original },
    invalid: unknown[] = [
      null,
      0,
      'source',
      {},
      { sourceEntry: original.sourceEntry },
      { sha256: original.sha256 },
      { ...valid, extra: true },
      ...[
        '../outside.scr',
        'proto/30282.pro',
        '/scr/30282.scr',
        'scr/nested/30282.scr',
        'scr\\30282.scr',
        'scr/a\n.scr',
        'scr/a.ts',
        'scr/' + 'x'.repeat(1020) + '.scr',
      ].map(sourceEntry => ({ ...valid, sourceEntry })),
      ...['', 'a'.repeat(63), 'A'.repeat(64), 'g'.repeat(64), 1].map(sha256 => ({ ...valid, sha256 })),
    ]
  try {
    for (const value of invalid) {
      ;(f.entry as any).original = value
      await f.write()
      assert.throws(() => f.load(), { code: 'INVALID_MANIFEST' })
    }
    assert.equal(Reflect.get(globalThis, probe), undefined)
    f.entry.original = valid
    await f.write()
    const loader = f.load()
    assert.equal(Reflect.get(globalThis, probe), undefined)
    loader.resolve(id, 'server')
    assert.equal(Reflect.get(globalThis, probe), 1)
  } finally {
    Reflect.deleteProperty(globalThis, probe)
  }
})
test('invalid original metadata is rejected before unrelated missing source/output files are examined', async t => {
  const f = await fixture(t)
  f.entry.source = 'absent.ts'
  f.entry.compiled = 'absent.cjs'
  f.entry.original = { ...original, sourceEntry: '../outside.scr' }
  await f.write()
  assert.throws(() => f.load(), { code: 'INVALID_MANIFEST' })
})
test('the specific Module template source prefix preserves original identity without admitting other prefixes or nested paths', async t => {
  const f = await fixture(t),
    identities = new Set<string>()
  for (const name of ['00997EndSlides', '00998PCDeath', '00999Credits']) {
    const sourceEntry = `Module template/scr/${name}.scr`
    f.entry.original = { ...original, sourceEntry }
    await f.write()
    const loader = f.load()
    assert.equal(loader.manifest.scripts[0].original.sourceEntry, sourceEntry)
    assert.equal(loader.manifest.scripts[0].original.sha256, original.sha256)
    assert.equal(loader.resolve(id, 'server').id, id)
    identities.add(loader.contentIdentity)
  }
  assert.equal(identities.size, 3, 'the exact original selector remains part of content identity')
  for (const sourceEntry of [
    'Other template/scr/00997EndSlides.scr',
    'Module templates/scr/00997EndSlides.scr',
    'Module template/scr/nested/00997EndSlides.scr',
    'Module template/../scr/00997EndSlides.scr',
    'Module template/scr/../00997EndSlides.scr',
    'Module template\\scr\\00997EndSlides.scr',
  ]) {
    f.entry.original = { ...original, sourceEntry }
    await f.write()
    assert.throws(() => f.load(), { code: 'INVALID_MANIFEST' })
  }
})
test('loaded provenance and executable remain the session version while a new session rejects unbuilt edits', async t => {
  for (const name of ['current.ts', 'current.cjs']) {
    const f = await fixture(t),
      loader = f.load(),
      definition = loader.resolve(id, 'server'),
      engine = f.engine(loader)
    await fs.appendFile(path.join(f.directory, name), '\n// uncompiled edit')
    assert.equal(loader.resolve(id, 'server') === definition, true)
    engine.prepare({ scriptId: id }).commit()
    assert.equal(engine.snapshot().shared.variables['owned:1'], 7)
    assert.throws(() => f.load(), { code: 'CONTENT_MISMATCH' })
    assert.deepEqual(loader.manifest.scripts[0].original, original)
    assert.equal(loader.manifest.scripts[0].sourceSha256, sha(f.source))
    assert.equal(loader.manifest.scripts[0].sha256, sha(compiled))
  }
})
test('authored modules may omit original metadata and do not receive fabricated raw provenance', async t => {
  const f = await fixture(t)
  delete f.entry.original
  await f.write()
  const loader = f.load(),
    engine = f.engine(loader)
  assert.equal(Object.hasOwn(loader.manifest.scripts[0], 'original'), false)
  engine.prepare({ scriptId: id }).commit()
  assert.equal(engine.snapshot().shared.variables['owned:1'], 7)
})
test('real compilation preserves raw provenance across TS edits and rejects a malformed header without replacing the valid manifest', async t => {
  const directory = await fs.mkdtemp(path.join(process.env.TMPDIR!, 'script-provenance-build-')),
    source = path.join(directory, 'editable'),
    one = path.join(directory, 'first-dist'),
    two = path.join(directory, 'edited-dist')
  await fs.mkdir(source)
  const filename = path.join(source, '30282_owned.ts'),
    firstSource = editable(7)
  await fs.writeFile(filename, firstSource)
  const loaders: any[] = [],
    engines: any[] = []
  t.after(async () => {
    for (const engine of engines) engine.dispose()
    for (const loader of loaders) loader.dispose()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const first = await compiler.buildGameScripts({ source, output: one }),
    firstManifest = JSON.parse(await fs.readFile(first.manifest, 'utf8')),
    a = firstManifest.scripts[0]
  assert.equal(first.scripts, 1)
  assert.deepEqual(a.original, original)
  assert.equal(a.sourceSha256, sha(firstSource))
  assert.equal(await fs.readFile(filename, 'utf8'), firstSource, 'a build never rewrites editable TS')
  assert.equal((await fs.readFile(path.join(one, a.source))).equals(Buffer.from(firstSource)), true)
  const oldModule = await fs.readFile(path.join(one, a.compiled)),
    oldManifest = await fs.readFile(first.manifest),
    secondSource = editable(9)
  await fs.writeFile(filename, secondSource)
  const second = await compiler.buildGameScripts({ source, output: two }),
    secondManifest = JSON.parse(await fs.readFile(second.manifest, 'utf8')),
    b = secondManifest.scripts[0]
  assert.deepEqual(b.original, a.original)
  assert.notEqual(b.sourceSha256, a.sourceSha256)
  assert.notEqual(b.sha256, a.sha256)
  assert.notEqual(b.source, a.source)
  assert.notEqual(b.compiled, a.compiled)
  assert.equal(b.sourceSha256, sha(secondSource))
  assert.equal(b.sha256, sha(await fs.readFile(path.join(two, b.compiled))))
  assert.equal((await fs.readFile(path.join(one, a.compiled))).equals(oldModule), true)
  assert.equal((await fs.readFile(first.manifest)).equals(oldManifest), true)
  assert.equal(await fs.readFile(filename, 'utf8'), secondSource)
  for (const [manifest, expected] of [
    [first.manifest, 7],
    [second.manifest, 9],
  ] as const) {
    const loader = new api.Loader(manifest, { realm: 'server' })
    loaders.push(loader)
    const engine = new api.Engine({
      resolver: loader,
      host: { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
    })
    engines.push(engine)
    engine.prepare({ scriptId: id }).commit()
    assert.equal(engine.snapshot().shared.variables['owned:1'], expected)
  }
  assert.notEqual(loaders[0].contentIdentity, loaders[1].contentIdentity)
  const accepted = await fs.readFile(second.manifest),
    acceptedModule = await fs.readFile(path.join(two, b.compiled)),
    invalidSource = editable(11, `// Original: ../outside.scr; SHA256:${original.sha256}`)
  await fs.writeFile(filename, invalidSource)
  await assert.rejects(compiler.buildGameScripts({ source, output: two }), /Invalid original SCR provenance/)
  assert.equal(
    (await fs.readFile(second.manifest)).equals(accepted),
    true,
    'bad recognized import metadata cannot replace an admitted manifest',
  )
  assert.equal((await fs.readFile(path.join(two, b.compiled))).equals(acceptedModule), true)
  assert.equal(
    await fs.readFile(filename, 'utf8'),
    invalidSource,
    'rejected compilation still leaves editable TS untouched',
  )
  const retained = new api.Loader(second.manifest, { realm: 'server' })
  loaders.push(retained)
  assert.deepEqual(retained.manifest.scripts[0].original, original)
  assert.equal(retained.resolve(id, 'server').id, id)
})

test('portable compilation is byte-identical from different source directories', async t => {
  const directory = await fs.mkdtemp(path.join(process.env.TMPDIR!, 'portable-script-build-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const builds: { manifest: Buffer; compiled: Buffer }[] = []
  for (const subdirectory of ['first location', 'second/nested/location']) {
    const root = path.join(directory, subdirectory),
      source = path.join(root, 'src'),
      output = path.join(root, 'dist')
    await fs.mkdir(source, { recursive: true })
    await fs.writeFile(path.join(source, '30282_owned.ts'), editable(7))
    const build = await compiler.buildGameScripts({ source, output, portable: true })
    const manifest = await fs.readFile(build.manifest)
    const entry = (JSON.parse(manifest.toString()) as ScriptManifest).scripts[0]!
    assert.deepEqual(entry.original, original)
    builds.push({ manifest, compiled: await fs.readFile(path.join(output, entry.compiled)) })
  }
  assert.deepEqual(builds[0], builds[1])
})
