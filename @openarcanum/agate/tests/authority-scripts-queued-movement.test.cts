// SPDX-License-Identifier: GPL-3.0-or-later
// Real AuthorityScripts.load + NodeScriptLoader + Manager/Entity allocations.
// Owned synchronous host only: no original Source/NPC motion/Queue permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  NPC = 'owned/npc.json',
  SCRIPT = 'owned:queued-load'
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {default as Scripts} from './server/authority/AuthorityScripts'",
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
async function fixture(t: import('node:test').TestContext, enabled = true) {
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'scripts-queued-load-')),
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
  const map: any = { id: 'owned-queued-load', entityManager: manager, world: { events }, engine: { events } },
    maps = new Map([[map.id, map]])
  api.bindAuthorityWorld(maps, map)
  const player = await manager.newEntity('0', files.get('16086.json'))
  player.sourcePath = '16086.json'
  player.map = map
  const npc = await manager.newEntity('owned-npc', { Base: { prototype: 900008, location: [7, 8] } })
  npc.sourcePath = NPC
  npc.map = map
  const body = [
      "{apiVersion:1,id:'owned:queued-load',name:'Owned explicit RunTo host forwarding',realm:'server',entryPoints:{",
      "0(ctx){ctx.shared.variable(0).value=1;ctx.game.runTo(ctx.attachee,[300,-7]);return{kind:'run-default'}},",
      "1(ctx){ctx.game.actions.actionRunTo(ctx.attachee,-2147483648,7);return{kind:'skip-default'}},",
      "2(ctx){ctx.game.actions.actionRunTo(null,-1,2147483647);return{kind:'run-default'}}",
      '}}',
    ].join('\n'),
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
  type Row = { target: string | null; first: number; second: number }
  let applied: readonly Row[] = Object.freeze([]),
    late = false
  const seen: Row[] = [],
    host = {
      runTo(target: string | null, first: number, second: number, draft: any) {
        scripts.engine.assertDraft(draft)
        const row = Object.freeze({ target, first, second }),
          before = applied,
          after = Object.freeze([...before, row])
        seen.push(row)
        draft.enlist({
          preflightApply() {
            assert.equal(applied === before, true)
          },
          apply() {
            applied = after
          },
          rollback() {
            applied = before
          },
        })
      },
    }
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
    ...(enabled ? { queuedMovement: host } : {}),
    effects() {},
  })
  scripts.engine.host.prepareFinalizedWorld = () =>
    late
      ? {
          apply() {
            throw Error('owned queued-load late common fault')
          },
          rollback() {},
        }
      : undefined
  const prepare = (entryLine = 0) =>
    scripts.engine.prepare({
      attachmentId: NPC + '#9',
      scriptId: SCRIPT,
      entryLine,
      attacheeId: NPC,
      triggererId: '0',
      playerId: '0',
    })
  return {
    manager,
    map,
    player,
    npc,
    scripts,
    host,
    seen,
    applied: () => applied,
    prepare,
    late(value = true) {
      late = value
    },
  }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('real Scripts.load forwards only the supplied host through SDK and native74 signed operands including NULL', async t => {
  const f = await fixture(t),
    before = f.scripts.engine.snapshot()
  assert.equal(f.scripts.engine.host.queuedMovement === f.host, true)
  const sdk = f.prepare()
  assert.equal(sdk.runDefault, true)
  assert.deepEqual(f.applied(), [])
  assert.deepEqual(f.scripts.engine.snapshot(), before, 'host and script candidates remain unapplied during prepare')
  commit(sdk)
  assert.deepEqual(f.applied(), [{ target: NPC, first: -7, second: 300 }])
  const raw = f.prepare(1)
  assert.equal(raw.runDefault, false)
  commit(raw)
  commit(f.prepare(2))
  assert.deepEqual(f.applied(), [
    { target: NPC, first: -7, second: 300 },
    { target: NPC, first: -2147483648, second: 7 },
    { target: null, first: -1, second: 2147483647 },
  ])
  assert.deepEqual(f.seen, f.applied())
  assert.deepEqual(
    [f.npc.base.location.x, f.npc.base.location.y],
    [7, 8],
    'owned forwarding does not pretend to implement physical Source movement',
  )
})
test('real Scripts.load keeps absent queuedMovement unavailable and rewinds the original script candidate', async t => {
  const f = await fixture(t, false),
    before = f.scripts.engine.snapshot()
  assert.equal(f.scripts.engine.host.queuedMovement, undefined)
  assert.throws(() => f.prepare(), /Original queued RunTo is unavailable/)
  assert.deepEqual(f.scripts.engine.snapshot(), before)
  assert.deepEqual(f.applied(), [])
  assert.deepEqual(f.seen, [])
  assert.equal(f.scripts.engine.failure, null)
})
test('supplied owned host participates in genuine Script rollback after a later apply fault and then retries', async t => {
  const f = await fixture(t),
    before = f.scripts.engine.snapshot()
  f.late()
  const tx = f.prepare()
  assert.throws(() => tx.commit(), /owned queued-load late common fault/)
  assert.deepEqual(f.applied(), [])
  assert.deepEqual(f.scripts.engine.snapshot(), before)
  assert.equal(f.scripts.engine.failure, null)
  f.late(false)
  commit(f.prepare())
  assert.deepEqual(f.applied(), [{ target: NPC, first: -7, second: 300 }])
})
export type {}
