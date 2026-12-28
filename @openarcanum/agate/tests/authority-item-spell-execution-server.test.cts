// SPDX-License-Identifier: GPL-3.0-or-later
// Actual loadWorld/listener/socket policy boundaries over the owned workshop.
// These are rejection/opt-in tests; successful Salve consumption is a separate
// source-composed pilot, not a substituted caster or synthetic hasPending flag.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const { AUTHORITY_PROTOCOL_VERSION: version } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { COMBAT_MAP } = require('../../../examples/combat-workshop/generate.cts') as { COMBAT_MAP: string }
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./fixtures/original-item-spell150.cts') as import('./fixtures/original-item-spell150.cts').OwnedItemSpell150Fixtures
const root = path.resolve(__dirname, '../../..'),
  hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: `export {createAuthorityServer} from './server/authority/AuthorityServer';
    export {loadOriginalItemSpellContent} from './server/authority/OriginalItemSpellContent';
    export {loadOriginalSpellGoalContent} from './server/authority/OriginalSpellGoalContent';`,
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const declaration = () => ({
  format: 'openarcanum-item-spell-execution',
  version: 1,
  profile: 'owned-realtime-salve-v1',
  actorId: '16086.json',
  spellStorage: 'absent',
})
async function fixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'owned-item-spell-policy-'))
  await fs.cp(path.join(root, 'examples/combat-workshop/data'), directory, { recursive: true })
  const server = api.createAuthorityServer({ dataPath: directory, mapId: COMBAT_MAP, tickMs: 1000 }),
    sockets: import('socket.io-client').Socket[] = []
  t.after(async () => {
    for (const socket of sockets) socket.disconnect()
    await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  const json = async (name: string, value: unknown) => {
    const file = path.join(directory, name)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, JSON.stringify(value))
  }
  const connect = async (connection: any, token: string) => {
    const socket = io(connection.url, {
      auth: { version, token },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 2000,
    })
    sockets.push(socket)
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket.timeout(2000).emitWithAck('authority:join', { version })
    assert.equal(joined.ok, true)
    return { socket, joined }
  }
  return { directory, server, json, connect }
}
test('an owned combat world without execution opt-in serves real owner and observer sockets without a spell runner', async t => {
  const f = await fixture(t),
    connection = await f.server.start(),
    owner = await f.connect(connection, connection.ownerToken),
    observer = await f.connect(connection, connection.observerToken)
  assert.equal(connection.version, version)
  assert.equal(owner.joined.role, 'owner')
  assert.equal(observer.joined.role, 'observer')
  assert.equal(f.server.originalSpellCasting === null, true)
  assert.equal(f.server.ownedItemSpellBackend === null, true)
  assert.equal(owner.joined.snapshot.spellEyeCandy?.catalog ?? null, null)
  const command = {
    version,
    id: owner.joined.nextCommandId,
    actorId: '0',
    type: 'inventory',
    ...(owner.joined.snapshot.travel ? { mapEpoch: owner.joined.snapshot.mapEpoch } : {}),
  }
  const inventory = await owner.socket.timeout(2000).emitWithAck('authority:command', command)
  assert.equal(inventory.ok, true)
  assert.equal(inventory.result.kind, 'inventory')
  assert.equal(
    inventory.result.items.some((row: any) => row.use?.profile === 'original-item-spell-use-v1'),
    false,
  )
  const forbidden = await observer.socket.timeout(2000).emitWithAck('authority:command', command)
  assert.equal(forbidden.ok, false)
  assert.equal(forbidden.code, 'FORBIDDEN')
})
test('a valid execution declaration cannot enable gameplay without its source spell catalogs', async t => {
  const f = await fixture(t)
  await f.json('rules/ItemSpellExecution.json', declaration())
  await assert.rejects(f.server.start(), /requires its matching controlled actor and source catalogs/)
  assert.equal(f.server.httpServer?.listening ?? false, false)
  assert.equal(f.server.originalSpellCasting === null, true)
})
test('a partial source spell opt-in fails before authority startup rather than granting a fallback goal program', async t => {
  const f = await fixture(t)
  await f.json('rules/ItemSpellExecution.json', declaration())
  const bytes = ownedItemSpell150Source(),
    names = ownedItemSpell150Names()
  const source = async (name: string, data: Buffer) => {
    await fs.mkdir(path.dirname(path.join(f.directory, name)), { recursive: true })
    await fs.writeFile(path.join(f.directory, name), data)
    return { path: name, sha256: hash(data) }
  }
  await f.json('rules/OriginalItemSpells.json', {
    format: 'openarcanum-original-item-spells',
    version: 1,
    profile: 'original-item-spell-150-v1',
    sources: {
      spellList: { ...(await source('owned/SpellList.mes', bytes)), sourceEntry: 'rules/SpellList.mes' },
      componentNames: { ...(await source('owned/MagicTech.mes', names)), sourceEntry: 'rules/MagicTech.mes' },
    },
  })
  await assert.rejects(f.server.start(), /require both spell definitions and captured animation goal tables/)
  assert.equal(f.server.httpServer?.listening ?? false, false)
  assert.equal(f.server.originalSpellCasting === null, true)
})
test('independently loaded valid spell and goal metadata do not replace the mandatory reviewed critter source catalog', async t => {
  const f = await fixture(t),
    bytes = ownedItemSpell150Source(),
    names = ownedItemSpell150Names(),
    files = new Map<string, Buffer>([
      ['owned/SpellList.mes', bytes],
      ['owned/MagicTech.mes', names],
      ['owned/friendly.bin', Buffer.alloc(512)],
      ['owned/ordinary.bin', Buffer.alloc(512)],
    ])
  const spells = {
      format: 'openarcanum-original-item-spells',
      version: 1,
      profile: 'original-item-spell-150-v1',
      sources: {
        spellList: { path: 'owned/SpellList.mes', sourceEntry: 'rules/SpellList.mes', sha256: hash(bytes) },
        componentNames: { path: 'owned/MagicTech.mes', sourceEntry: 'rules/MagicTech.mes', sha256: hash(names) },
      },
    },
    goals = {
      format: 'openarcanum-original-spell-goals',
      version: 1,
      profile: 'original-item-spell-goals-v1',
      sources: {
        friendly: {
          path: 'owned/friendly.bin',
          sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0',
          sha256: hash(files.get('owned/friendly.bin')!),
        },
        ordinary: {
          path: 'owned/ordinary.bin',
          sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0',
          sha256: hash(files.get('owned/ordinary.bin')!),
        },
      },
    },
    reader = { readBytes: async (name: string) => files.get(name) }
  const content = await api.loadOriginalItemSpellContent(spells, reader),
    tables = await api.loadOriginalSpellGoalContent(goals, reader)
  try {
    assert.equal(content.definition(150).id, 150)
    assert.equal(tables.goal(0x49).rows.length, 15)
  } finally {
    content.dispose()
    tables.dispose()
  }
  for (const [name, value] of files) {
    const file = path.join(f.directory, name)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, value)
  }
  await f.json('rules/OriginalItemSpells.json', spells)
  await f.json('rules/OriginalSpellGoals.json', goals)
  await f.json('rules/ItemSpellExecution.json', declaration())
  await assert.rejects(f.server.start(), /require the reviewed critter source catalog/)
  assert.equal(f.server.httpServer?.listening ?? false, false)
  assert.equal(f.server.originalSpellCasting === null, true)
})
