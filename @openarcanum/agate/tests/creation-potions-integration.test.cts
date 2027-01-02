// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored binary suppliers exercise composition and persistence.
// Actual converted retail SCR execution is checked separately against local data.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const creation = require('../../../examples/creation-workshop/generate.cts')
const { originalPotionsFixture } =
  require('./fixtures/original-potions.cts') as import('./fixtures/original-potions.cts').OwnedOriginalPotionsFixtures
const { createScriptEyeCandyFixture } =
  require('./fixtures/original-script-eye-candy.cts') as import('./fixtures/original-script-eye-candy.cts').ScriptEyeCandyFixtures
const root = path.resolve(__dirname, '../../..'),
  hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer';
    export {loadOriginalPotionContent} from './@openarcanum/agate/src/server/authority/OriginalPotionContent';
    export {composeFiles} from './scripts/import/stage-potion-expedition.mts';`,
      resolveDir: root,
      sourcefile: 'created-potions-test.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext) {
  const source = originalPotionsFixture(api),
    fx = createScriptEyeCandyFixture(),
    potionFiles = new Map(source.files)
  const json = (files: Map<string, Buffer>, name: string, value: unknown) =>
    files.set(name, Buffer.from(JSON.stringify(value)))
  for (const [name, bytes] of fx.files) {
    assert.equal(potionFiles.has(name), false)
    potionFiles.set(name, bytes)
  }
  json(potionFiles, 'rules/OriginalPotions.json', source.descriptor)
  json(potionFiles, 'rules/OriginalScriptEyeCandy.json', fx.document)
  for (const [id, document] of source.documents) json(potionFiles, `Prototypes/Food/${id}.json`, document)
  // This tiny owned handler deliberately reads canonical aptitude before doing
  // anything. It tests the created-character host, not retail conversion parity.
  const script = Buffer.from(`const {defineScript,flow}=require('@openarcanum/script-api');
    module.exports=defineScript({id:'owned:30282',name:'Owned composition probe',realm:'server',entryPoints:{0(ctx){
      ctx.at(0,'owned-aptitude-probe');
      ctx.shared.variable(77).value=ctx.game.stat(ctx.extra,16);
      return flow.skipDefault();
    }}});`)
  potionFiles.set('scripts/source/probe.ts', script)
  potionFiles.set('scripts/modules/probe.cjs', script)
  json(potionFiles, 'scripts/manifest.json', {
    apiVersion: 1,
    scripts: [
      {
        id: 'owned:30282',
        realm: 'server',
        source: 'source/probe.ts',
        compiled: 'modules/probe.cjs',
        sourceSha256: hash(script),
        sha256: hash(script),
        original: {
          sourceEntry: source.descriptor.script.source.sourceEntry,
          sha256: source.descriptor.script.source.sha256,
        },
      },
    ],
    files: [],
  })
  const files: Map<string, Buffer> = creation.buildFiles()
  for (const name of [...files.keys()]) if (name.startsWith('Gfx/') || name.startsWith('archives/')) files.delete(name)
  async function scripts(folder: string, prefix: string) {
    for (const entry of await fs.readdir(folder, { withFileTypes: true })) {
      const name = prefix + entry.name,
        filename = path.join(folder, entry.name)
      if (entry.isDirectory()) await scripts(filename, name + '/')
      else files.set(name, await fs.readFile(filename))
    }
  }
  await scripts(path.join(root, 'examples/creation-workshop/data/scripts'), 'scripts/')
  const combined: Map<string, Buffer> = api.composeFiles(files, potionFiles),
    descriptor = JSON.parse(combined.get('rules/OriginalPotions.json')!.toString())
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'created-potion-expedition-')),
    hosts: any[] = []
  t.after(async () => {
    for (const server of hosts.reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  for (const [name, bytes] of combined) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  const checkpointPath = path.join(directory, 'saved-world.json')
  async function start() {
    const server = api.createAuthorityServer({ dataPath: directory, mapId: creation.CAMP_MAP, checkpointPath })
    hosts.push(server)
    await server.loadWorld()
    const events: any[] = [],
      owner = {
        data: { joined: true, role: 'owner' },
        emit(event: string, payload: unknown) {
          events.push({ event, payload })
        },
      }
    const observer = { data: { joined: true, role: 'observer' }, emit() {} }
    server.io = {
      sockets: {
        sockets: new Map([
          ['owner', owner],
          ['observer', observer],
        ]),
      },
      close(done: () => void) {
        done()
      },
      to() {
        return { emit() {} }
      },
    }
    const command = (type: string, fields: object = {}, socket = owner) =>
      server.command(socket, {
        version: AUTHORITY_PROTOCOL_VERSION,
        id: server.lastCommandId + 1,
        actorId: '0',
        mapEpoch: server.mapEpoch,
        type,
        ...(type === 'use-item' ? { scriptEpoch: server.scriptEpoch } : {}),
        ...fields,
      })
    const change = (type: string, fields: object = {}) =>
      command(type, { expectedRevision: server.revision, ...fields })
    const finish = () => {
      if (server.movement) server.advanceMovement(server.movement.startedAt + 120000)
    }
    const settled = async (type: string, fields: object = {}, mutate = false) => {
      const result = await (mutate ? change(type, fields) : command(type, fields))
      assert.equal(result.ok, true, `${type}: ${result.code ?? ''} ${result.message ?? ''}`)
      finish()
      assert.equal(server.lastCommand.status, 'completed')
      return result
    }
    return { server, command, change, settled, events, observer }
  }
  return { directory, checkpointPath, start, descriptor, combined, source }
}
const build = {
  name: 'Elda',
  race: 2,
  gender: 1,
  portraitId: 'Owned-2-1',
  backgroundId: 0,
  allocation: {
    strength: 0,
    dexterity: 1,
    constitution: 0,
    beauty: 0,
    intelligence: 0,
    perception: 0,
    willpower: 0,
    charisma: 0,
  },
}

test('created expedition freezes source decay before acceptance and shares racial/skill aptitude after acceptance', async t => {
  const f = await fixture(t),
    live = await f.start(),
    { server: s } = live,
    id = f.descriptor.items[0].id
  const before = s.scripts.snapshot().engine
  assert.equal(s.progression.creationRequired, true)
  assert.equal((await live.command('pickup', { targetId: id, expectedRevision: s.revision })).code, 'CREATION_REQUIRED')
  s.advanceSimulation(s.scriptTickAt + 1000000)
  assert.deepEqual(s.scripts.snapshot().engine, before)
  assert.equal(
    (await live.command('create-character', { build, expectedRevision: s.revision }, live.observer)).code,
    'FORBIDDEN',
  )
  assert.equal((await live.change('create-character', { build })).ok, true)
  assert.equal(s.progression.view().unspentPoints, 4)
  await live.settled('pickup', { targetId: id }, true)
  await live.settled('use-item', { itemId: id, targetId: '0' }, true)
  assert.equal(
    s.scripts.snapshot().engine.shared.variables['owned:77'],
    15,
    'Elf creation supplies native racial magick points',
  )
  assert.equal((await live.change('buy-skill', { skillId: 'firearms' })).ok, true)
  await live.settled('use-item', { itemId: id, targetId: '0' }, true)
  assert.equal(
    s.scripts.snapshot().engine.shared.variables['owned:77'],
    9,
    'racial and purchased points combine before native truncation',
  )
})

test('held source potion, skills, timers and exact object identities survive travel, rewind and fresh-host load together', async t => {
  const f = await fixture(t),
    live = await f.start(),
    { server: s } = live
  assert.equal((await live.change('create-character', { build })).ok, true)
  for (const skillId of ['melee', 'melee', 'dodge', 'dodge'])
    assert.equal((await live.change('buy-skill', { skillId })).ok, true)
  const id = f.descriptor.items[0].id
  await live.settled('pickup', { targetId: id }, true)
  const secondCamp = f.descriptor.items[2]
  await live.settled('move', { target: [4, 5] })
  await live.settled('pickup', { targetId: secondCamp.id }, true)
  await live.settled('use', { targetId: creation.ARMORY_ID })
  assert.equal((await live.change('take-all', { targetId: creation.ARMORY_ID })).ok, true)
  const entity = s.ownership.items.get(id).entity,
    nativeMap = entity.map,
    nativeLocation = [entity.base.location.x, entity.base.location.y]
  assert.equal(
    s.scripts.snapshot().engine.scheduled.filter((row: any) => row.event?.kind === 'original-item-decay').length,
    2,
  )
  await live.settled('travel', { targetId: creation.CAMP_EXIT_ID }, true)
  assert.equal(s.mapId, creation.EXPEDITION_MAP)
  assert.equal(entity.item.parent, s.player.sourcePath, 'the held Food remains attached to the traveling actor')
  assert.equal(entity.map === nativeMap, true, 'native held items retain their last physical ground map')
  assert.deepEqual([entity.base.location.x, entity.base.location.y], nativeLocation)
  for (const index of [1, 3]) {
    const row = f.descriptor.items[index],
      instance = JSON.parse(f.combined.get(row.document.path)!.toString())
    await live.settled('move', { target: [instance.Base.location[0], instance.Base.location[1] - 1] })
    await live.settled('pickup', { targetId: row.id }, true)
  }
  assert.equal(s.ownership.actorInventory().items.length, 8, 'native potions and owned gear share the exact inventory')
  await live.settled('use-item', { itemId: id, targetId: '0' }, true)
  assert.equal(
    s.scripts.snapshot().engine.shared.variables['owned:77'],
    15,
    'the second map has an explicit racial aptitude sector',
  )
  assert.equal((await live.command('pause')).ok, true)
  assert.equal((await live.command('save')).ok, true)
  const saved = s.createCheckpoint()
  assert.equal(saved.character.skills.points[2], 2)
  assert.equal((await live.command('resume')).ok, true)
  await live.settled('drop', { itemId: id }, true)
  assert.equal(entity.map === s.map, true, 'a destination drop updates the actual native ground map')
  assert.equal(entity.item.parent, null)
  assert.equal(
    s.scripts.snapshot().engine.scheduled.filter((row: any) => row.event?.kind === 'original-item-decay').length,
    1,
  )
  assert.equal((await live.command('load')).ok, true)
  assert.equal(s.ownership.items.get(id).entity === entity, true, 'rewind retains allocation identity')
  assert.deepEqual(s.createCheckpoint().ownership, saved.ownership)
  assert.deepEqual(s.createCheckpoint().character, saved.character)
  assert.deepEqual(s.createCheckpoint().originalItemDecay, saved.originalItemDecay)
  assert.deepEqual(s.createCheckpoint().scripts.engine.scheduled, saved.scripts.engine.scheduled)
  const fresh = await f.start()
  assert.equal((await fresh.command('load')).ok, true)
  const restored = fresh.server.createCheckpoint()
  for (const key of ['ownership', 'character', 'originalItemDecay', 'combat', 'equipment', 'quests'] as const)
    assert.deepEqual(restored[key], saved[key])
  assert.equal(fresh.server.mapId, creation.EXPEDITION_MAP)
  assert.equal(fresh.server.progression.creationRequired, false)
  assert.equal(
    fresh.server.ownership.items.get(id).entity === entity,
    false,
    'fresh host owns a new genuine allocation',
  )
  assert.equal(
    (await fresh.command('use-item', { itemId: id, targetId: '0', expectedRevision: fresh.server.revision })).ok,
    true,
  )
})
