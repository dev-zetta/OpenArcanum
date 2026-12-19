import type { ScriptManifest, ScriptManifestEntry } from '../dist-types/shared/scripting/NodeScriptLoader'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const syncFs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const root = path.resolve(__dirname, '../../..')
let Loader: typeof import('../dist-types/shared/scripting/NodeScriptLoader').default
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export {default as Loader} from './shared/scripting/NodeScriptLoader.ts';
    export {default as Engine} from './shared/scripting/ScriptEngine.ts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-loader-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ Loader, Engine } = compiled.exports)
})
const sha = (value: string): string => createHash('sha256').update(value).digest('hex')
const cjs = `const {defineScript,flow}=require('@openarcanum/script-api'); let runs=0;
module.exports.default=defineScript({apiVersion:1,id:'test:server',name:'server',realm:'server',entryPoints:{0(ctx){
  ctx.shared.variable(0).value=++runs;return flow.skipDefault();}}});`
async function files(t: { after(fn: () => Promise<unknown>): void }, content = cjs) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-script-loader-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const source = 'export default /* editable TS */ {}'
  await fs.writeFile(path.join(directory, 'server.ts'), source)
  await fs.writeFile(path.join(directory, 'server.cjs'), content)
  const entry: ScriptManifestEntry = {
    id: 'test:server',
    realm: 'server',
    source: 'server.ts',
    compiled: 'server.cjs',
    sourceSha256: sha(source),
    sha256: sha(content),
  }
  const manifest: Omit<ScriptManifest, 'scripts'> & { scripts: ScriptManifestEntry[] } = {
    apiVersion: 1,
    scripts: [entry],
    symbols: { variables: { invocationCount: 0 }, flags: { known: 7 } },
  }
  const filename = path.join(directory, 'manifest.json')
  const write = () => fs.writeFile(filename, JSON.stringify(manifest))
  await write()
  return { directory, filename, manifest, entry, source, write }
}
test('manifest verifies API, realm, source/output hashes and named symbols before lazy module execution', async t => {
  const f = await files(t),
    loader = new Loader(f.filename, { realm: 'server' })
  assert.equal(loader.contentIdentity.length, 64)
  assert.equal(loader.symbols.variables?.invocationCount, 0)
  assert.equal(loader.resolve('test:missing', 'server'), undefined)
  assert.equal(loader.resolve('test:server', 'server')?.id, 'test:server')
  assert.throws(() => loader.resolve('test:server', 'client'), { code: 'WRONG_REALM' })
  f.manifest.apiVersion = 2 as 1
  await f.write()
  assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'INVALID_MANIFEST' })
})
test('loaded source/output edits retain the session version while fresh sessions require current manifest hashes', async t => {
  for (const name of ['server.ts', 'server.cjs']) {
    const f = await files(t),
      loader = new Loader(f.filename, { realm: 'server' }),
      definition = loader.resolve('test:server', 'server')
    t.after(() => loader.dispose())
    await fs.appendFile(path.join(f.directory, name), '\n// uncompiled edit')
    assert.equal(loader.resolve('test:server', 'server') === definition, true)
    const host = {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    }
    const engine = new Engine({ host, resolver: loader })
    engine.prepare({ scriptId: 'test:server' }).commit()
    assert.equal(
      engine.snapshot().shared.variables['test:0'],
      1,
      'the loaded session still executes its admitted implementation',
    )
    assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'CONTENT_MISMATCH' })
    const changedSource = f.source + '\n// rebuilt source',
      changedOutput = cjs.replace('++runs', '9')
    await fs.writeFile(path.join(f.directory, 'server.ts'), changedSource)
    await fs.writeFile(path.join(f.directory, 'server.cjs'), changedOutput)
    f.entry.sourceSha256 = sha(changedSource)
    f.entry.sha256 = sha(changedOutput)
    await f.write()
    const next = new Loader(f.filename, { realm: 'server' })
    t.after(() => next.dispose())
    assert.notEqual(next.contentIdentity, loader.contentIdentity)
    const fresh = new Engine({ host, resolver: next })
    fresh.prepare({ scriptId: 'test:server' }).commit()
    assert.equal(fresh.snapshot().shared.variables['test:0'], 9)
    engine.dispose()
    fresh.dispose()
  }
})
test('output tampering, source traversal and symlink escapes are rejected', async t => {
  const f = await files(t)
  await fs.appendFile(path.join(f.directory, 'server.cjs'), '// tamper')
  assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'CONTENT_MISMATCH' })
  await fs.writeFile(path.join(f.directory, 'server.cjs'), cjs)
  f.entry.source = '../outside.ts'
  await f.write()
  assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'INVALID_PATH' })
  const outside = path.join(f.directory, '..', `${path.basename(f.directory)}-outside.ts`)
  await fs.writeFile(outside, f.source)
  t.after(() => fs.unlink(outside))
  await fs.symlink(outside, path.join(f.directory, 'link.ts'))
  f.entry.source = 'link.ts'
  await f.write()
  assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'INVALID_PATH' })
})
test('duplicate identities and compiled definition realm/identity mismatch cannot be loaded', async t => {
  const f = await files(t)
  f.manifest.scripts.push({ ...f.entry })
  await f.write()
  assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'INVALID_MANIFEST' })
  f.manifest.scripts.pop()
  const wrong = cjs.replace("realm:'server'", "realm:'client'")
  await fs.writeFile(path.join(f.directory, 'server.cjs'), wrong)
  f.entry.sha256 = sha(wrong)
  await f.write()
  assert.throws(() => new Loader(f.filename, { realm: 'server' }).resolve('test:server', 'server'), {
    code: 'INVALID_SCRIPT',
  })
})
test('fresh host sessions have independent private CJS module state and stable content identity', async t => {
  const f = await files(t),
    a = new Loader(f.filename, { realm: 'server' }),
    b = new Loader(f.filename, { realm: 'server' })
  assert.equal(a.contentIdentity, b.contentIdentity)
  const host = { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) }
  const first = new Engine({ host, resolver: a }),
    second = new Engine({ host, resolver: b })
  first.prepare({ scriptId: 'test:server' }).commit()
  first.prepare({ scriptId: 'test:server' }).commit()
  second.prepare({ scriptId: 'test:server' }).commit()
  assert.equal(first.snapshot().shared.variables['test:0'], 2)
  assert.equal(second.snapshot().shared.variables['test:0'], 1)
})
test('schema/default mismatch is diagnosed at module load', async t => {
  const invalid = cjs.replace(
    'entryPoints:{',
    'dataSchema:{version:1,defaults:{bad:true},validate:()=>false},entryPoints:{',
  )
  const f = await files(t, invalid),
    loader = new Loader(f.filename, { realm: 'server' })
  assert.throws(() => loader.resolve('test:server', 'server'), { code: 'INVALID_SCHEMA' })
})
test('declared dependency identity is fixed for loaded definitions and rechecked by new sessions', async t => {
  const f = await files(t),
    helper = 'export const namedFlag = 7'
  await fs.writeFile(path.join(f.directory, 'symbols.ts'), helper)
  f.manifest.files = [{ path: 'symbols.ts', sha256: sha(helper) }]
  await f.write()
  const loader = new Loader(f.filename, { realm: 'server' }),
    definition = loader.resolve('test:server', 'server')
  t.after(() => loader.dispose())
  await fs.writeFile(path.join(f.directory, 'symbols.ts'), helper + ' // edit')
  assert.equal(loader.resolve('test:server', 'server') === definition, true)
  assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'CONTENT_MISMATCH' })
  f.manifest.files[0]!.sha256 = sha(helper + ' // edit')
  await f.write()
  const next = new Loader(f.filename, { realm: 'server' })
  t.after(() => next.dispose())
  assert.notEqual(next.contentIdentity, loader.contentIdentity)
  assert.equal(next.resolve('test:server', 'server')?.id, 'test:server')
})

test('loader disposal clears the session cache and refuses cached or missing script resolutions', async t => {
  const f = await files(t),
    loader = new Loader(f.filename, { realm: 'server' })
  loader.resolve('test:server', 'server')
  loader.dispose()
  loader.dispose()
  assert.throws(() => loader.resolve('test:server', 'server'), { code: 'SCRIPT_DISPOSED' })
  assert.throws(() => loader.resolve('test:missing', 'server'), { code: 'SCRIPT_DISPOSED' })
  const fresh = new Loader(f.filename, { realm: 'server' })
  const engine = new Engine({
    resolver: fresh,
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    },
  })
  engine.prepare({ scriptId: 'test:server' }).commit()
  assert.equal(engine.snapshot().shared.variables['test:0'], 1)
  engine.dispose()
  assert.throws(() => fresh.resolve('test:server', 'server'), { code: 'SCRIPT_DISPOSED' })
})

test('declared keys validate across an independently bundled trusted module SDK copy', async t => {
  const { build } = await import('esbuild')
  const source = `import {defineScript,defineDataKeys,bindDataStore} from './ScriptApi';
    const keys=defineDataKeys({count:{default:0,validate:(v:unknown):v is number=>typeof v==='number'}});
    export default defineScript({id:'test:server',name:'bundled keys',realm:'server',entryPoints:{0(ctx){
      bindDataStore(ctx.data,keys).set('count',1);ctx.data.count='invalid';}}});`
  const result = await build({
    stdin: {
      contents: source,
      sourcefile: 'independent-module.ts',
      resolveDir: path.join(root, '@openarcanum/agate/src/shared/scripting'),
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const f = await files(t, result.outputFiles[0].text)
  const loader = new Loader(f.filename, { realm: 'server' }),
    engine = new Engine({
      resolver: loader,
      host: {
        getObject: () => null,
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      },
    })
  const baseline = engine.snapshot()
  assert.throws(() => engine.prepare({ scriptId: 'test:server' }), { code: 'INVALID_DATA_KEY' })
  assert.deepEqual(engine.snapshot(), baseline)
})

const host = { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) }
const helperCode = `const {defineScript,flow}=require('@openarcanum/script-api');module.exports=defineScript({
  id:'test:helper',name:'Private helper',realm:'server',value:7,entryPoints:{0(ctx){ctx.shared.variable(0).value=7;return flow.runDefault();}}});`
const importerCode = `const {defineScript,flow}=require('@openarcanum/script-api');module.exports.default=defineScript({
  id:'test:server',name:'Importer',realm:'server',probe(request){return require(request)},entryPoints:{0(ctx){
    ctx.shared.variable(0).value=require('./helper.cjs').value;return flow.runDefault();}}});`
async function privateFiles(
  t: import('node:test').TestContext,
  code = helperCode,
  realm: 'server' | 'client' = 'server',
) {
  const f = await files(t, importerCode),
    source = 'export const value = 7',
    dependency = 'export const dependency = 1'
  await fs.writeFile(path.join(f.directory, 'helper.ts'), source)
  await fs.writeFile(path.join(f.directory, 'helper.cjs'), code)
  await fs.writeFile(path.join(f.directory, 'dependency.ts'), dependency)
  const entry: ScriptManifestEntry = {
    id: 'test:helper',
    realm,
    source: 'helper.ts',
    compiled: 'helper.cjs',
    sourceSha256: sha(source),
    sha256: sha(code),
  }
  f.manifest.scripts.push(entry)
  f.manifest.files = [{ path: 'dependency.ts', sha256: sha(dependency) }]
  await f.write()
  return { ...f, helperEntry: entry, helperSource: source, helperCode: code, dependency }
}

test('unloaded source output and declared dependency edits are refused before their first resolve', async t => {
  for (const name of ['server.ts', 'server.cjs', 'dependency.ts']) {
    const f = await privateFiles(t),
      loader = new Loader(f.filename, { realm: 'server' })
    t.after(() => loader.dispose())
    await fs.appendFile(path.join(f.directory, name), '\n// edit after constructor but before first load')
    assert.throws(() => loader.resolve('test:server', 'server'), { code: 'CONTENT_MISMATCH' })
  }
})

test('compilation executes the exact verified bytes when the compiled path changes before compilation', async t => {
  const f = await files(t),
    loader = new Loader(f.filename, { realm: 'server' })
  t.after(() => loader.dispose())
  const output = path.join(f.directory, 'server.cjs'),
    read = syncFs.readFileSync
  let verifiedReads = 0,
    changed = false
  const observation = t.mock.method(syncFs, 'readFileSync', (...args: any[]) => {
    const bytes = Reflect.apply(read, syncFs, args)
    if (args[0] === output && Buffer.isBuffer(bytes)) {
      verifiedReads++
      if (!changed) {
        changed = true
        syncFs.writeFileSync(output, cjs.replace('++runs', '999'))
      }
    }
    return bytes
  })
  try {
    loader.resolve('test:server', 'server')
  } finally {
    observation.mock.restore()
  }
  assert.equal(changed, true)
  assert.equal(verifiedReads, 1)
  assert.equal(
    await fs.readFile(output, 'utf8'),
    cjs.replace('++runs', '999'),
    'the path really changed before _compile',
  )
  const engine = new Engine({ host, resolver: loader })
  engine.prepare({ scriptId: 'test:server' }).commit()
  assert.equal(engine.snapshot().shared.variables['test:0'], 1, 'unverified replacement bytes never execute')
  engine.dispose()
  assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'CONTENT_MISMATCH' })
})

test('bound private requests and helper-first direct resolution retain the loaded version without filesystem reads', async t => {
  const f = await privateFiles(t),
    loader = new Loader(f.filename, { realm: 'server' })
  t.after(() => loader.dispose())
  const definition = loader.resolve('test:server', 'server') as any,
    helper = definition.probe('./helper.cjs')
  assert.equal(helper.value, 7)
  for (const name of ['helper.ts', 'helper.cjs', 'dependency.ts'])
    await fs.appendFile(path.join(f.directory, name), '\n// later edit')
  const read = syncFs.readFileSync
  let reads = 0
  const observation = t.mock.method(syncFs, 'readFileSync', (...args: any[]) => {
    reads++
    return Reflect.apply(read, syncFs, args)
  })
  try {
    assert.equal(definition.probe('./helper.cjs') === helper, true)
    assert.equal(
      loader.resolve('test:helper', 'server') === helper,
      true,
      'helper-first module is the session version too',
    )
  } finally {
    observation.mock.restore()
  }
  assert.equal(reads, 0, 'cache hits do not rehash or reread payloads')
  assert.throws(
    () => definition.probe('././helper.cjs'),
    { code: 'CONTENT_MISMATCH' },
    'a new unbound request still verifies',
  )
  assert.throws(() => new Loader(f.filename, { realm: 'server' }), { code: 'CONTENT_MISMATCH' })
  const engine = new Engine({ host, resolver: loader })
  engine.prepare({ scriptId: 'test:helper' }).commit()
  assert.equal(engine.snapshot().shared.variables['test:0'], 7)
  engine.dispose()
})

test('first private helper requests verify helper source output and dependencies after constructor admission', async t => {
  for (const name of ['helper.ts', 'helper.cjs', 'dependency.ts']) {
    const f = await privateFiles(t),
      loader = new Loader(f.filename, { realm: 'server' })
    t.after(() => loader.dispose())
    const definition = loader.resolve('test:server', 'server') as any
    await fs.appendFile(path.join(f.directory, name), '\n// edit before helper load')
    assert.throws(() => definition.probe('./helper.cjs'), { code: 'CONTENT_MISMATCH' })
  }
})

test('private imports remain declared confined same-realm and all retained require dispatch refuses disposal', async t => {
  const f = await privateFiles(t),
    loader = new Loader(f.filename, { realm: 'server' })
  t.after(() => loader.dispose())
  const definition = loader.resolve('test:server', 'server') as any
  await fs.writeFile(path.join(f.directory, 'undeclared.cjs'), 'module.exports=1')
  assert.throws(() => definition.probe('./undeclared.cjs'), { code: 'INVALID_IMPORT' })
  const outside = path.join(f.directory, '..', path.basename(f.directory) + '-outside.cjs')
  await fs.writeFile(outside, 'module.exports=1')
  t.after(() => fs.unlink(outside))
  assert.throws(() => definition.probe('../' + path.basename(outside)), { code: 'INVALID_PATH' })
  const wrong = await privateFiles(t, helperCode, 'client'),
    wrongLoader = new Loader(wrong.filename, { realm: 'server' })
  t.after(() => wrongLoader.dispose())
  assert.throws(() => (wrongLoader.resolve('test:server', 'server') as any).probe('./helper.cjs'), {
    code: 'INVALID_IMPORT',
  })
  assert.equal(definition.probe('node:path').basename('/a/b'), 'b')
  assert.equal(typeof definition.probe('@openarcanum/script-api').flow.runDefault, 'function')
  definition.probe('./helper.cjs')
  loader.dispose()
  for (const request of ['./helper.cjs', 'node:path', '@openarcanum/script-api'])
    assert.throws(() => definition.probe(request), { code: 'SCRIPT_DISPOSED' })
})

test('private helper compilation also consumes the exact verified bytes rather than a later path read', async t => {
  const f = await privateFiles(t),
    loader = new Loader(f.filename, { realm: 'server' })
  t.after(() => loader.dispose())
  const definition = loader.resolve('test:server', 'server') as any,
    output = path.join(f.directory, 'helper.cjs'),
    read = syncFs.readFileSync
  let changed = false
  const observation = t.mock.method(syncFs, 'readFileSync', (...args: any[]) => {
    const bytes = Reflect.apply(read, syncFs, args)
    if (args[0] === output && Buffer.isBuffer(bytes) && !changed) {
      changed = true
      syncFs.writeFileSync(output, helperCode.replace('value:7', 'value:999'))
    }
    return bytes
  })
  let helper: any
  try {
    helper = definition.probe('./helper.cjs')
  } finally {
    observation.mock.restore()
  }
  assert.equal(changed, true)
  assert.equal(helper.value, 7)
  assert.equal(definition.probe('./helper.cjs') === helper, true)
})

test('a failed circular module is retried instead of reviving its partial exports through a bound request', async t => {
  const f = await files(t, importerCode),
    marker = path.join(f.directory, 'allow-a')
  const codes = {
    a: `exports.partial=true;require('./b.cjs');if(!require('node:fs').existsSync(${JSON.stringify(marker)}))throw Error('first A load refused');exports.done=true;`,
    b: `const first=require('./a.cjs');module.exports={partial:first.partial,readA(){return require('./a.cjs')}};`,
  }
  for (const [name, code] of Object.entries(codes)) {
    const source = 'export const test = true'
    await fs.writeFile(path.join(f.directory, name + '.ts'), source)
    await fs.writeFile(path.join(f.directory, name + '.cjs'), code)
    f.manifest.scripts.push({
      id: 'test:' + name,
      realm: 'server',
      source: name + '.ts',
      compiled: name + '.cjs',
      sourceSha256: sha(source),
      sha256: sha(code),
    })
  }
  await f.write()
  const loader = new Loader(f.filename, { realm: 'server' })
  t.after(() => loader.dispose())
  const definition = loader.resolve('test:server', 'server') as any
  assert.throws(() => definition.probe('./a.cjs'), /first A load refused/)
  const b = definition.probe('./b.cjs')
  assert.equal(b.partial, true)
  await fs.writeFile(marker, 'allow')
  const a = b.readA()
  assert.equal(a.done, true, 'missing failed A must load again')
  assert.equal(b.readA() === a, true)
})

test('private request aliases stop binding at the bounded capacity and fall back to verified loading', async t => {
  const f = await privateFiles(t),
    loader = new Loader(f.filename, { realm: 'server' })
  t.after(() => loader.dispose())
  const definition = loader.resolve('test:server', 'server') as any,
    requests = Array.from({ length: 129 }, (_, i) => './'.repeat(i + 1) + 'helper.cjs')
  for (const request of requests) assert.equal(definition.probe(request).value, 7)
  await fs.appendFile(path.join(f.directory, 'helper.cjs'), '\n// cache-bound fallback must notice this')
  assert.equal(definition.probe(requests[0]).value, 7)
  assert.throws(() => definition.probe(requests[128]), { code: 'CONTENT_MISMATCH' })
})

test('failed in-progress reentrant resolve does not retain a script definition from the failed module', async t => {
  const key = '__ownedLoaderReentrantFail',
    count = '__ownedLoaderReentrantCount'
  const code = `const {defineScript,flow}=require('@openarcanum/script-api');const version=globalThis[${JSON.stringify(count)}]=(globalThis[${JSON.stringify(count)}]||0)+1;
    module.exports.default=defineScript({id:'test:server',name:'Reentrant failure',realm:'server',entryPoints:{0(ctx){ctx.shared.variable(0).value=version;return flow.runDefault();}}});
    globalThis[${JSON.stringify(key)}]?.();`
  const f = await files(t, code),
    loader = new Loader(f.filename, { realm: 'server' })
  t.after(() => loader.dispose())
  t.after(() => {
    Reflect.deleteProperty(globalThis, key)
    Reflect.deleteProperty(globalThis, count)
  })
  let nested = 0
  Reflect.set(globalThis, key, () => {
    nested++
    assert.equal(loader.resolve('test:server', 'server')?.id, 'test:server')
    throw Error('outer compilation failed after nested resolve')
  })
  assert.throws(() => loader.resolve('test:server', 'server'), /outer compilation failed after nested resolve/)
  assert.equal(nested, 1)
  assert.equal(Reflect.get(globalThis, count), 1)
  Reflect.deleteProperty(globalThis, key)
  loader.resolve('test:server', 'server')
  assert.equal(Reflect.get(globalThis, count), 2, 'the failed Module must compile anew')
  const engine = new Engine({ host, resolver: loader })
  engine.prepare({ scriptId: 'test:server' }).commit()
  assert.equal(
    engine.snapshot().shared.variables['test:0'],
    2,
    'no cached definition from failed compilation may survive',
  )
  engine.dispose()
})

test('session caching leaves generic dynamic resolvers mutable exports and schema validation callbacks active', async t => {
  const raw = {
    id: 'test:dynamic',
    name: 'Dynamic',
    realm: 'server',
    entryPoints: {
      0() {
        return { kind: 'run-default' }
      },
    },
  } as any
  let calls = 0
  const engine = new Engine({
    host,
    resolver: {
      contentIdentity: 'dynamic-session-boundary',
      resolve() {
        calls++
        return calls === 1 ? raw : { ...raw, realm: 'client' }
      },
    },
  })
  engine.registerAttachment('pc#0', { scriptId: 'test:dynamic' })
  const before = engine.snapshot()
  assert.throws(() => engine.prepareAdvance(0), { code: 'INVALID_SCRIPT' })
  assert.equal(calls, 2)
  assert.deepEqual(engine.snapshot(), before)
  engine.dispose()
  const code = `const {defineScript,flow}=require('@openarcanum/script-api');let valid=true,calls=0;module.exports.default=defineScript({
    id:'test:server',name:'Mutable schema',realm:'server',setValid(value){valid=value},calls(){return calls},
    dataSchema:{version:1,defaults:{},validate(value){calls++;return valid&&!!value}},entryPoints:{0(){return flow.runDefault()}}});`
  const f = await files(t, code),
    loader = new Loader(f.filename, { realm: 'server' })
  t.after(() => loader.dispose())
  const definition = loader.resolve('test:server', 'server') as any,
    scripted = new Engine({ host, resolver: loader })
  scripted.prepare({ scriptId: 'test:server' }).commit()
  const saved = scripted.snapshot(),
    previousCalls = definition.calls()
  definition.setValid(false)
  assert.throws(() => scripted.prepare({ scriptId: 'test:server' }), { code: 'INVALID_SCHEMA' })
  assert.equal(definition.calls() > previousCalls, true)
  assert.deepEqual(scripted.snapshot(), saved)
  definition.setValid(true)
  definition.realm = 'client'
  assert.throws(() => scripted.prepare({ scriptId: 'test:server' }), { code: 'INVALID_SCRIPT' })
  scripted.dispose()
})

test('disposal during top-level loading private loading or schema callbacks cannot resume cache installation', async t => {
  const key = '__ownedLoaderDisposeDuringLoad'
  t.after(() => Reflect.deleteProperty(globalThis, key))
  for (const phase of ['public', 'private', 'schema', 'cached-export']) {
    const callback = `globalThis[${JSON.stringify(key)}]?.()`
    const code =
      phase === 'schema'
        ? cjs.replace(
            'entryPoints:{',
            `dataSchema:{version:1,defaults:{},validate(value){${callback};return !!value}},entryPoints:{`,
          )
        : cjs + '\n' + callback
    const privateCode =
      phase === 'cached-export'
        ? helperCode +
          `;const captured=module.exports;Object.defineProperty(module,'exports',{get(){${callback};return captured}});`
        : helperCode + '\n' + callback
    const f =
      phase === 'private' || phase === 'cached-export' ? await privateFiles(t, privateCode) : await files(t, code)
    const loader = new Loader(f.filename, { realm: 'server' })
    t.after(() => loader.dispose())
    let callbacks = 0
    const importer =
      phase === 'private' || phase === 'cached-export' ? (loader.resolve('test:server', 'server') as any) : null
    if (phase === 'cached-export')
      assert.equal(
        importer.probe('./helper.cjs').value,
        7,
        'bind this genuine helper request before its export getter disposes',
      )
    Reflect.set(globalThis, key, () => {
      callbacks++
      loader.dispose()
    })
    assert.throws(() => (importer ? importer.probe('./helper.cjs') : loader.resolve('test:server', 'server')), {
      code: 'SCRIPT_DISPOSED',
    })
    assert.equal(callbacks, 1)
    assert.throws(() => loader.resolve('test:server', 'server'), { code: 'SCRIPT_DISPOSED' })
    assert.throws(() => loader.resolve('test:missing', 'server'), { code: 'SCRIPT_DISPOSED' })
    if (importer) assert.throws(() => importer.probe('node:path'), { code: 'SCRIPT_DISPOSED' })
    for (const field of ['modules', 'scripts', 'loadedEntries'])
      assert.equal(Reflect.get(loader, field).size, 0, 'disposed session cache stays released: ' + phase + '/' + field)
    Reflect.deleteProperty(globalThis, key)
  }
})
