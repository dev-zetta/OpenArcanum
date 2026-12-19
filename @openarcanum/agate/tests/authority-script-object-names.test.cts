// SPDX-License-Identifier: GPL-3.0-or-later
// Actual Manager/Prototype/AuthorityScripts numeric NAME reads. No localized
// display service, fake predicate host, or source movement mutation is used.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  SCRIPT = 'owned:numeric-name',
  NPC = 'Owned names/Npc/doc.json'
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {default as Scripts} from './server/authority/AuthorityScripts'; export {default as Manager} from './shared/entity/Manager';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-script-object-names.ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (v: string) => createHash('sha256').update(v).digest('hex')
async function fixture(
  t: import('node:test').TestContext,
  options: { pcName?: unknown; instanceName?: unknown; spellFlags?: string[] } = {},
) {
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'script-object-names-')),
    events = new EventEmitter(),
    pcBase: any = {
      type: 'Pc',
      prototype: 900001,
      flags: [],
      location: [0, 0],
      offset: [0, 0],
      nameIndex: Object.hasOwn(options, 'pcName') ? options.pcName : 6000,
    },
    pcRaw: any = {
      Base: pcBase,
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
      Pc: { flags: [], playerName: '6560' },
    },
    npcRaw = {
      Base: { type: 'Npc', prototype: 900002, flags: [], location: [0, 0], offset: [0, 0], nameIndex: 6560 },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
      Npc: { flags: [] },
    }
  if (options.spellFlags !== undefined) pcRaw.Spell = { flags: options.spellFlags }
  const manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(file: string) {
          return structuredClone(file === 'pc.json' ? pcRaw : npcRaw)
        },
      },
    }),
    map = { id: 'Owned names', width: 1, height: 1, entityManager: manager, world: { events }, engine: { events } }
  let scripts: any
  t.after(async () => {
    scripts?.dispose()
    for (const entity of [...manager.entities.values()] as any[]) manager.removeEntity(entity)
    await fs.rm(directory, { recursive: true, force: true })
  })
  await manager.loadPrototype('900001', 'pc.json')
  await manager.loadPrototype('900002', 'npc.json')
  const playerData: any = { Base: { prototype: 900001, location: [2, 3] } }
  if (Object.hasOwn(options, 'instanceName')) playerData.Base.nameIndex = options.instanceName
  const player = await manager.newEntity('0', playerData),
    npc = await manager.newEntity('doc', { Base: { prototype: 900002, location: [3, 3] } })
  player.sourcePath = 'Owned names/Pc/0.json'
  npc.sourcePath = NPC
  player.map = map
  npc.map = map
  const source = '// Independently authored numeric NAME script fixture\n',
    compiled = `module.exports={apiVersion:1,id:'${SCRIPT}',name:'Numeric NAME fixture',realm:'server',entryPoints:{0(ctx){
  ctx.at(0,'objIsNamed',20);
  ctx.data.pc=ctx.game.conditions.objIsNamed(ctx.triggerer,6000);
  ctx.data.doc=ctx.game.conditions.objIsNamed(ctx.triggerer,6560);
  ctx.data.zero=ctx.game.conditions.objIsNamed(ctx.triggerer,0);
  ctx.data.npc=ctx.game.conditions.objIsNamed(ctx.attachee,6560);
  ctx.data.empty=ctx.game.conditions.objIsNamed(null,6560);
  return {kind:'run-default'};
 }}};`
  await fs.writeFile(path.join(directory, 'names.ts'), source)
  await fs.writeFile(path.join(directory, 'names.cjs'), compiled)
  const manifest = path.join(directory, 'manifest.json')
  await fs.writeFile(
    manifest,
    JSON.stringify({
      apiVersion: 1,
      scripts: [
        {
          id: SCRIPT,
          realm: 'server',
          source: 'names.ts',
          compiled: 'names.cjs',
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
    bindings: null,
    descriptor: null,
    effects() {},
  })
  return {
    manager,
    map,
    player,
    npc,
    scripts,
    prepare: () => scripts.engine.prepare({ scriptId: SCRIPT, triggererId: '0', attacheeId: NPC, playerId: '0' }),
    data: () => scripts.snapshot().engine.data[SCRIPT]?.value,
  }
}
function committed(f: any) {
  const tx = f.prepare()
  assert.equal(tx.runDefault, true)
  tx.commit()
  tx.flushEffects()
  return f.data()
}
function refuse(f: any, pattern: RegExp) {
  const before = f.scripts.snapshot()
  assert.throws(
    () => f.prepare(),
    (error: any) => {
      assert.match(error.message, pattern)
      assert.match(error.message, /owned:numeric-name:0 objIsNamed/)
      return true
    },
  )
  assert.deepEqual(f.scripts.snapshot(), before)
}

test('numeric NAME comes through genuine sparse Prototype inheritance, independent of PC display text', async t => {
  const f = await fixture(t)
  assert.equal(Object.hasOwn(f.player.base, 'nameIndex'), false)
  assert.equal(f.player.base.nameIndex, 6000)
  assert.deepEqual(committed(f), { pc: true, doc: false, zero: false, npc: true, empty: false })
})
test('an explicit current NAME0 overrides a nonzero prototype NAME without default fallback', async t => {
  const f = await fixture(t, { instanceName: 0 })
  assert.equal(f.player.base.nameIndex, 0)
  assert.deepEqual(committed(f), { pc: false, doc: false, zero: true, npc: true, empty: false })
})
test('native MindControlled excludes NAME before any getter read while unrelated spell flags preserve comparison', async t => {
  const f = await fixture(t, { spellFlags: ['MindControlled', 'Invisible'] })
  let reads = 0
  Object.defineProperty(f.player.base, 'nameIndex', {
    configurable: true,
    get() {
      reads++
      throw Error('NAME getter must not be read')
    },
  })
  try {
    assert.deepEqual(committed(f), { pc: false, doc: false, zero: false, npc: true, empty: false })
    assert.equal(reads, 0)
  } finally {
    Reflect.deleteProperty(f.player.base, 'nameIndex')
  }
  const g = await fixture(t, { spellFlags: ['Invisible'] })
  assert.deepEqual(committed(g), { pc: true, doc: false, zero: false, npc: true, empty: false })
})
test('malformed or unknown present SPELL_FLAGS refuse rather than masquerade as an empty or MindControlled word', async t => {
  const f = await fixture(t, { spellFlags: ['MindControlled', 'UnknownNativeSpellFlag'] })
  let reads = 0
  Object.defineProperty(f.player.base, 'nameIndex', {
    configurable: true,
    get() {
      reads++
      throw Error('unexpected NAME read')
    },
  })
  try {
    refuse(f, /SPELL_FLAGS contain an unknown flag/)
    assert.equal(reads, 0)
  } finally {
    Reflect.deleteProperty(f.player.base, 'nameIndex')
  }
  const g = await fixture(t, { spellFlags: [] }),
    prior = Object.getOwnPropertyDescriptor(g.player.spell, 'flags')!
  Object.defineProperty(g.player.spell, 'flags', { configurable: true, value: [] })
  try {
    refuse(g, /SPELL_FLAGS are unavailable/)
  } finally {
    Object.defineProperty(g.player.spell, 'flags', prior)
  }
})
test('missing and malformed NAME values fail with script origin and no committed script state', async t => {
  for (const pcName of [undefined, '6000', 0x100000000]) {
    const f = await fixture(t, { pcName })
    refuse(f, /NAME is unavailable/)
  }
})
test('an old script object whose physical registration vanished cannot supply its numeric NAME', async t => {
  const f = await fixture(t),
    actor = f.player
  f.manager.entities.delete(actor.id)
  try {
    refuse(f, /NAME allocation is unavailable/)
  } finally {
    f.manager.entities.set(actor.id, actor)
  }
})
export type {}
