// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const {
  generate,
  MAP_ID,
  DOOR_ID,
  SCRIPTED_DOOR_ID,
  TOKEN_ID,
  GROUND_ITEM_ID,
  NPC_ID,
} = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
let readField: (entity: unknown, field: number) => number
before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {createAuthorityServer} from './server/authority/AuthorityServer'; export {readConvertedDescriptionField} from './server/authority/ConvertedObjectDescription';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-examine.ts',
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
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  readField = compiled.exports.readConvertedDescriptionField
})
const hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex')
async function fixture(t: import('node:test').TestContext, hook = false, catalog = true, scriptFlags = 0) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-examine-'))
  await generate(directory)
  const dataPath = path.join(directory, 'data')
  // Preserve the base-only module contract here; the selected-detail Server
  // suite separately loads the workshop's complete optional detail profile.
  await fs.rm(path.join(dataPath, 'rules/OriginalSelectedDetails.json'), { force: true })
  await fs.rm(path.join(dataPath, 'rules/OriginalSelectedIcons.json'), { force: true })
  if (!catalog) {
    await fs.rm(path.join(dataPath, 'rules/OriginalObjectDescriptions.json'))
    await fs.rm(path.join(dataPath, 'rules/OriginalTownmapNoteIcons.json'))
  }
  if (hook) {
    const source = '// Owned Examine rollback and veto witness\n'
    const compiled = `module.exports={apiVersion:1,id:'owned:examine',name:'Owned Examine',realm:'server',scriptFlags:${scriptFlags},entryPoints:{0(ctx){
      const before=ctx.number(ctx.attachment.counter(0)); ctx.attachment.counter(0).value=before+1;
      ctx.shared.variable(73).value=before+1;ctx.ui.message('Private Examine '+before);
      if(before===2){ctx.at(27);ctx.game.actions.getStoryState(ctx.localNumber(0));}
      return {kind:before===0?'skip-default':'run-default'};
    }}};`
    await fs.writeFile(path.join(dataPath, 'scripts/owned-examine.ts'), source)
    await fs.writeFile(path.join(dataPath, 'scripts/owned-examine.cjs'), compiled)
    const manifestPath = path.join(dataPath, 'scripts/manifest.json'),
      manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
    manifest.scripts.push({
      id: 'owned:examine',
      realm: 'server',
      source: 'owned-examine.ts',
      compiled: 'owned-examine.cjs',
      sourceSha256: hash(source),
      sha256: hash(compiled),
    })
    await fs.writeFile(manifestPath, JSON.stringify(manifest))
    const bindingsPath = path.join(dataPath, 'rules/ScriptBindings.json'),
      bindings = JSON.parse(await fs.readFile(bindingsPath, 'utf8'))
    bindings.objects[SCRIPTED_DOOR_ID][0] = { scriptId: 'owned:examine', flags: 0, counters: [0, 0, 0, 0] }
    bindings.objects[NPC_ID] ??= {}
    bindings.objects[NPC_ID][0] = { scriptId: 'owned:examine', flags: 0, counters: [0, 0, 0, 0] }
    await fs.writeFile(bindingsPath, JSON.stringify(bindings))
  }
  const server = make({ dataPath, mapId: MAP_ID, checkpointPath: path.join(directory, 'save.json') })
  t.after(async () => {
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  await server.loadWorld()
  const messages: { room: string; event: string; payload: unknown }[] = []
  const owner = {
    data: { joined: true, role: 'owner' },
    emit(event: string, payload: unknown) {
      messages.push({ room: 'socket:owner', event, payload })
    },
  }
  server.io = {
    sockets: { sockets: new Map([['owner', owner]]) },
    close(callback: () => void) {
      callback()
    },
    to(room: string) {
      return {
        emit(event: string, payload: unknown) {
          messages.push({ room, event, payload })
        },
      }
    },
  } as unknown as AuthorityServer['io']
  const command = (targetId: string | null, extra: object = {}, socket = owner) =>
    server.command(socket, {
      version: AUTHORITY_PROTOCOL_VERSION,
      id: server.lastCommandId + 1,
      actorId: '0',
      type: 'examine',
      targetId,
      scriptEpoch: server.scriptEpoch,
      ...extra,
    })
  return { server, directory, dataPath, messages, owner, command }
}

test('owner Examine selects current PC, door and ground text privately and rejects hidden, foreign and stale intentions', async t => {
  const f = await fixture(t)
  const door: any = await f.command(DOOR_ID)
  assert.equal(door.ok, true)
  assert.equal(door.mapId, MAP_ID)
  assert.equal(door.scriptEpoch, f.server.scriptEpoch)
  assert.deepEqual(door.result, {
    kind: 'examine',
    targetId: DOOR_ID,
    supported: true,
    text: 'Workshop door',
    defaultAction: 'run',
  })
  const pc: any = await f.command('0')
  assert.equal(pc.result.text, 'Workshop adventurer')
  const ground: any = await f.command(GROUND_ITEM_ID)
  assert.equal(ground.result.supported, true)
  assert.ok(ground.result.text.length > 0)
  assert.equal(f.messages.length, 0, 'base description is an owner ACK without public text')
  assert.equal(((await f.command(TOKEN_ID)) as any).code, 'UNKNOWN_TARGET', 'held content is not a hover target')
  assert.equal(
    ((await f.command(DOOR_ID, { scriptEpoch: f.server.scriptEpoch + 1 })) as any).code,
    'STALE_SCRIPT_EPOCH',
  )
  assert.equal(((await f.command(null, { scriptEpoch: f.server.scriptEpoch + 1 })) as any).code, 'STALE_SCRIPT_EPOCH')
  assert.equal(
    ((await f.command(DOOR_ID, {}, { data: { joined: true, role: 'observer' }, emit() {} })) as any).code,
    'FORBIDDEN',
  )
  const target = [...f.server.map.entityManager.entities.values()].find(entity => entity.sourcePath === DOOR_ID)!
  ;(target.base.flags as unknown as { add(flag: string): void }).add('DontDraw')
  assert.equal(((await f.command(DOOR_ID)) as any).code, 'UNKNOWN_TARGET')
  assert.equal(((await f.command(null)) as any).result.targetId, null)
})
test('Examine veto commits once, next default runs, later script fault rolls back and private text never enters snapshots', async t => {
  const f = await fixture(t, true)
  const first: any = await f.command(SCRIPTED_DOOR_ID)
  assert.deepEqual(first.result, {
    kind: 'examine',
    targetId: SCRIPTED_DOOR_ID,
    supported: true,
    text: '',
    defaultAction: 'skip',
  })
  assert.equal(f.server.scripts.engine.binding(`${SCRIPTED_DOOR_ID}#0`)!.counters[0], 1)
  const second: any = await f.command(SCRIPTED_DOOR_ID)
  assert.equal(second.result.defaultAction, 'run')
  assert.equal(second.result.text, 'Workshop door')
  const before = f.server.scripts.snapshot(),
    revision = f.server.revision
  const third: any = await f.command(SCRIPTED_DOOR_ID)
  assert.equal(third.code, 'SCRIPT_FAULT')
  assert.equal(f.server.revision, revision)
  assert.deepEqual(f.server.scripts.snapshot(), before)
  const presentation = f.messages.filter(row => row.event === 'authority:presentation')
  assert.equal(presentation.length, 2)
  assert.equal(
    presentation.every(row => row.room === 'authority:owner'),
    true,
  )
  assert.equal(
    f.messages
      .filter(row => row.event === 'authority:snapshot')
      .some(row => JSON.stringify(row.payload).includes('Private Examine')),
    false,
  )
})
test('absent catalog and unavailable current fields are explicit; successful hooks retain their effects', async t => {
  const f = await fixture(t, true, false)
  assert.equal(((await f.command(SCRIPTED_DOOR_ID)) as any).result.defaultAction, 'skip')
  const second: any = await f.command(SCRIPTED_DOOR_ID)
  assert.equal(second.result.supported, false)
  assert.equal(second.result.text, '')
  assert.equal(f.server.scripts.engine.binding(`${SCRIPTED_DOOR_ID}#0`)!.counters[0], 2)
  assert.equal(((await f.command(DOOR_ID)) as any).result.supported, false)
  const entity = [...f.server.map.entityManager.entities.values()].find(row => row.sourcePath === GROUND_ITEM_ID)!
  assert.throws(
    () => readField({ ...entity, item: { ...entity.item, magicTechComplexity: undefined } }, 96),
    /unavailable/,
  )
  assert.throws(
    () => readField({ ...entity, item: { ...entity.item, flags: new Set(['UnreviewedFlag']) } }, 87),
    /unavailable/,
  )
})
test('descriptor and raw MES bytes affect content identity; changed source hash prevents startup', async t => {
  const first = await fixture(t),
    identity = first.server.contentIdentity
  await first.server.stop()
  const descriptorPath = path.join(first.dataPath, 'rules/OriginalObjectDescriptions.json'),
    descriptor = JSON.parse(await fs.readFile(descriptorPath, 'utf8'))
  const sourcePath = path.join(first.dataPath, descriptor.description.path)
  const text = (await fs.readFile(sourcePath, 'utf8')).replace('Workshop door', 'Edited workshop door')
  await fs.writeFile(sourcePath, text)
  descriptor.description.sha256 = hash(text)
  await fs.writeFile(descriptorPath, JSON.stringify(descriptor))
  const changed = make({ dataPath: first.dataPath, mapId: MAP_ID })
  t.after(() => changed.stop())
  await changed.loadWorld()
  assert.notEqual(changed.contentIdentity, identity)
  await changed.stop()
  await fs.writeFile(sourcePath, text + '\n')
  const bad = make({ dataPath: first.dataPath, mapId: MAP_ID })
  t.after(() => bad.stop())
  await assert.rejects(() => bad.loadWorld(), /hash differs/)
})
test('postcommit AI and formatting faults still publish successful hook effects without rolling them back', async t => {
  const f = await fixture(t, true),
    originalSync = Reflect.get(f.server, 'syncAi')
  Reflect.set(f.server, 'syncAi', () => {
    throw new Error('Owned postcommit AI failure')
  })
  const first: any = await f.command(SCRIPTED_DOOR_ID)
  assert.equal(first.code, 'COMMITTED_EXAMINE_FAULT')
  assert.equal(f.server.scripts.engine.binding(`${SCRIPTED_DOOR_ID}#0`)!.counters[0], 1)
  assert.equal(f.messages.filter(row => row.event === 'authority:presentation').length, 1)
  Reflect.set(f.server, 'syncAi', originalSync)
  const entity = [...f.server.map.entityManager.entities.values()].find(row => row.sourcePath === SCRIPTED_DOOR_ID)!,
    before = f.server.revision
  Object.defineProperty(entity.base, 'descIndex', {
    configurable: true,
    get() {
      throw new Error('Owned current-field failure')
    },
  })
  const second: any = await f.command(SCRIPTED_DOOR_ID)
  assert.equal(second.code, 'COMMITTED_EXAMINE_FAULT')
  assert.equal(f.server.revision, before + 1)
  assert.equal(f.server.scripts.engine.binding(`${SCRIPTED_DOOR_ID}#0`)!.counters[0], 2)
  assert.equal(f.messages.filter(row => row.event === 'authority:presentation').length, 2)
})
test('trap metadata and Generator NPC hooks do not bypass the unsupported central invoker', async t => {
  const f = await fixture(t, true, true, 1)
  assert.equal(((await f.command(SCRIPTED_DOOR_ID)) as any).code, 'SCRIPT_FAULT')
  assert.equal(f.server.scripts.engine.binding(`${SCRIPTED_DOOR_ID}#0`)!.counters[0], 0)
  assert.equal(f.messages.length, 0)
  await f.server.stop()
  const ordinary = await fixture(t, true),
    npc = [...ordinary.server.map.entityManager.entities.values()].find(row => row.sourcePath === NPC_ID)!
  ;(npc.npc!.flags as unknown as { add(flag: string): void }).add('Generator')
  assert.equal(((await ordinary.command(NPC_ID)) as any).code, 'SCRIPT_FAULT')
  assert.equal(ordinary.server.scripts.engine.binding(`${NPC_ID}#0`)!.counters[0], 0)
})
