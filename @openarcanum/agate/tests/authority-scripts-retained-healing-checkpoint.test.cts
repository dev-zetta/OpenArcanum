// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Scripts/Engine/Manager owner checks only. These authored actors do
// not grant Source17102, H queue, Resources, or public checkpoint authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  NPC = 'owned/retained-healer.json',
  SCRIPT = 'owned:retained-dialog'
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {default as Scripts,assertAuthorityScriptsRestoreCandidate,readAuthorityRetainedDialogInvocation} from './server/authority/AuthorityScripts'",
          "export {default as Manager} from './shared/entity/Manager'",
          "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
async function fixture(t: import('node:test').TestContext) {
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'retained-dialog-checkpoint-')),
    events = new EventEmitter(),
    files = new Map<string, unknown>()
  for (const name of ['Prototypes/Pc/900001.json', 'Prototypes/Npc/900008.json', '16086.json'])
    files.set(name, JSON.parse(await fs.readFile(path.join(root, 'examples/inventory-workshop/data', name), 'utf8')))
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(name: string) {
        return files.get(name) ?? null
      },
    },
  })
  let scripts: any = null
  t.after(async () => {
    scripts?.dispose()
    for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
    events.removeAllListeners()
    await fs.rm(directory, { recursive: true, force: true })
  })
  await manager.loadPrototype('900001', 'Prototypes/Pc/900001.json')
  await manager.loadPrototype('900008', 'Prototypes/Npc/900008.json')
  const map: any = { id: 'owned-retained-dialog', entityManager: manager, world: { events }, engine: { events } }
  api.bindAuthorityWorld(new Map([[map.id, map]]), map)
  const player = await manager.newEntity('0', files.get('16086.json'))
  player.sourcePath = '16086.json'
  player.map = map
  const actor = await manager.newEntity('owned-npc', { Base: { prototype: 900008, location: [7, 8] } })
  actor.sourcePath = NPC
  actor.map = map
  const body =
      "{apiVersion:1,id:'owned:retained-dialog',name:'Owned retained Dialog provenance',realm:'server',entryPoints:{0(){return{kind:'run-default'}}}}",
    source = 'export default ' + body + '\n',
    compiled = 'module.exports=' + body + ';\n',
    manifest = path.join(directory, 'manifest.json')
  await fs.writeFile(path.join(directory, 'owned.ts'), source)
  await fs.writeFile(path.join(directory, 'owned.cjs'), compiled)
  await fs.writeFile(
    manifest,
    JSON.stringify({
      apiVersion: 1,
      scripts: [
        {
          id: SCRIPT,
          realm: 'server',
          source: 'owned.ts',
          compiled: 'owned.cjs',
          sourceSha256: hash(source),
          sha256: hash(compiled),
        },
      ],
    }),
  )
  scripts = await api.Scripts.load({
    map,
    player,
    dataPath: directory,
    manifestPath: manifest,
    descriptor: null,
    bindings: {
      format: 'openarcanum-script-bindings',
      version: 1,
      objects: { [NPC]: { 9: { scriptId: SCRIPT, flags: 0, counters: [0, 0, 0, 0] } } },
    },
    effects() {},
  })
  const invocation = Object.freeze({
    scriptId: SCRIPT,
    attachmentId: NPC + '#9',
    attachmentPoint: 9,
    attacheeId: NPC,
    triggererId: '0',
    extraId: null,
    playerId: '0',
  })
  return { manager, map, player, actor, scripts, invocation }
}

test('actual Script restore provenance requires its exact prepared and installed owner phases', async t => {
  const f = await fixture(t),
    before = f.scripts.snapshot(),
    prepared = f.scripts.prepareRestore(before)
  const assertOwner = (value: any = prepared, phase = 'before') =>
    api.assertAuthorityScriptsRestoreCandidate(f.scripts, value, f.player, phase)
  const read = (value: any = prepared, phase = 'before') =>
    api.readAuthorityRetainedDialogInvocation(f.scripts, f.invocation, f.actor, f.player, value, phase)
  assert.doesNotThrow(() => assertOwner())
  assert.deepEqual(read(), f.invocation)
  assert.equal(Object.isFrozen(read()), true)
  assert.throws(() => assertOwner({ ...prepared }), /another phase or world/)
  assert.throws(() => read(prepared, 'installed'), /another phase or world/)
  f.scripts.restore(prepared)
  assert.doesNotThrow(() => assertOwner(prepared, 'installed'))
  assert.deepEqual(read(prepared, 'installed'), f.invocation)
  assert.throws(() => assertOwner(prepared, 'before'), /another phase or world/)
  f.scripts.rollbackRestore(prepared)
  assert.deepEqual(f.scripts.snapshot(), before)
  assert.throws(() => assertOwner(prepared), /another phase or world/)
  const retry = f.scripts.prepareRestore(before)
  assert.doesNotThrow(() => assertOwner(retry))
  retry.transaction.rollback()
})

test('disposing the actual ScriptEngine revokes retained Dialog and empty-cell restore provenance', async t => {
  const f = await fixture(t),
    prepared = f.scripts.prepareRestore(f.scripts.snapshot())
  assert.doesNotThrow(() => api.assertAuthorityScriptsRestoreCandidate(f.scripts, prepared, f.player))
  assert.deepEqual(
    api.readAuthorityRetainedDialogInvocation(f.scripts, f.invocation, f.actor, f.player, prepared),
    f.invocation,
  )
  // Engine disposal is the real defining-owner operation. AuthorityScripts
  // itself remains allocated here, so its own disposed flag cannot mask this.
  f.scripts.engine.dispose()
  assert.equal(f.manager.entities.get(f.actor.id) === f.actor, true)
  assert.throws(() => api.assertAuthorityScriptsRestoreCandidate(f.scripts, prepared, f.player), {
    code: 'SCRIPT_DISPOSED',
  })
  assert.throws(() => api.readAuthorityRetainedDialogInvocation(f.scripts, f.invocation, f.actor, f.player, prepared), {
    code: 'SCRIPT_DISPOSED',
  })
  assert.throws(() => api.readAuthorityRetainedDialogInvocation(f.scripts, f.invocation, f.actor, f.player), {
    code: 'SCRIPT_DISPOSED',
  })
  assert.throws(() => f.scripts.restore(prepared), { code: 'SCRIPT_DISPOSED' })
})

test('retained Script review rejects a different live Engine installed by an actual metadata provider', async t => {
  const f = await fixture(t),
    other = await fixture(t),
    before = f.scripts.snapshot(),
    prepared = f.scripts.prepareRestore(before),
    engine = Object.getOwnPropertyDescriptor(f.scripts, 'engine'),
    heartbeats = Object.getOwnPropertyDescriptor(f.scripts, 'heartbeats')?.value
  assert.ok(engine && Object.hasOwn(engine, 'value'))
  assert.equal(Array.isArray(heartbeats), true)
  assert.equal(heartbeats.length, 0)
  assert.equal(engine.value !== other.scripts.engine, true)
  let providers = 0
  for (const read of [
    () => api.assertAuthorityScriptsRestoreCandidate(f.scripts, prepared, f.player),
    () => api.readAuthorityRetainedDialogInvocation(f.scripts, f.invocation, f.actor, f.player, prepared),
  ]) {
    // The real captured metadata preflight serializes this actual before
    // collection. Its JSON result stays unchanged while the callback swaps
    // in another genuine Engine; an alive-only final check would miss this.
    Object.defineProperty(heartbeats, 'toJSON', {
      configurable: true,
      value() {
        providers++
        Object.defineProperty(f.scripts, 'engine', { ...engine, value: other.scripts.engine })
        return []
      },
    })
    try {
      assert.throws(read, /Script world player binding was superseded|Engine binding changed/)
    } finally {
      Object.defineProperty(f.scripts, 'engine', engine)
      Reflect.deleteProperty(heartbeats, 'toJSON')
    }
    assert.deepEqual(f.scripts.snapshot(), before, 'readonly refusal leaves the actual Script world unchanged')
    assert.doesNotThrow(() => api.assertAuthorityScriptsRestoreCandidate(f.scripts, prepared, f.player))
  }
  assert.equal(providers, 2)
  f.scripts.restore(prepared)
  f.scripts.rollbackRestore(prepared)
  assert.deepEqual(f.scripts.snapshot(), before)
})
export type {}
