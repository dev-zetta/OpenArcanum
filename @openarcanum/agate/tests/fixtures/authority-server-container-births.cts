// SPDX-License-Identifier: GPL-3.0-or-later
// A private copy of the independently authored Inventory Workshop plus new
// authored native Container/terrain bytes. No retail assets or prior fixtures
// are overwritten. The real NodeScriptLoader verifies both source/output.
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../../src/shared/AuthorityProtocol.ts') as typeof import('../../src/shared/AuthorityProtocol')
const { MAP_ID, zip } = require('../../../../examples/inventory-workshop/generate.cts') as {
  MAP_ID: string
  zip(entries: readonly (readonly [string, Buffer])[]): Buffer
}
const { originalContainerBirthSourceFixture } =
  require('./authority-container-births.cts') as import('./authority-container-births.cts').OwnedAuthorityContainerBirthFixtures
const { originalItemBirthTerrainFixture } =
  require('./original-item-birth-terrain.cts') as import('./original-item-birth-terrain.cts').OwnedOriginalItemBirthTerrainFixtures
const CONTAINER_SCRIPT = 'owned:container-birth'
const CONTAINER_POINTS: [number, number][] = [
  [6, 10],
  [7, 10],
]
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')

async function authorityServerContainerBirthFixture(
  api: any,
  t: import('node:test').TestContext,
  options: { mutateSource?: (files: Map<string, Buffer>, descriptor: any) => void } = {},
) {
  const root = path.resolve(__dirname, '../../../..'),
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-server-container-births-')),
    servers: any[] = []
  t.after(async () => {
    for (const server of [...servers].reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  await fs.cp(path.join(root, 'examples/inventory-workshop/data'), directory, { recursive: true })
  // Workshop now owns a different byte-backed3043. This fixture deliberately
  // tests missing-prototype initialization for its independent source. Rebuild
  // only the private copy's archive from its copied loose suppliers, excluding
  //3043 from BOTH suppliers. Every other copied prototype byte is preserved;
  // no runtime initializer is permitted to overwrite the Workshop prototype.
  const prototypes = path.join(directory, 'Prototypes'),
    entries: [string, Buffer][] = [],
    pending = [prototypes]
  let copiedBytes = 0,
    copiedFiles = 0
  while (pending.length) {
    const current = pending.pop()!
    for (const entry of await fs.readdir(current, { withFileTypes: true })) {
      const filename = path.join(current, entry.name)
      if (entry.isDirectory()) {
        pending.push(filename)
        continue
      }
      if (!entry.isFile() || entry.isSymbolicLink() || !entry.name.endsWith('.json'))
        throw Error('Owned prototype fixture requires regular JSON suppliers')
      const relative = `Prototypes/${path.relative(prototypes, filename).split(path.sep).join('/')}`
      if (entry.name === '3043.json') {
        if (relative !== 'Prototypes/Container/3043.json') throw Error('Ambiguous owned3043 supplier')
        continue
      }
      const bytes = await fs.readFile(filename)
      copiedBytes += bytes.length
      copiedFiles++
      if (bytes.length > 4 * 1024 * 1024 || copiedBytes > 16 * 1024 * 1024 || copiedFiles > 256)
        throw Error('Bounded owned prototype fixture census exceeded')
      entries.push([relative, bytes])
    }
  }
  await fs.writeFile(
    path.join(directory, 'archives/Prototypes.zip'),
    zip(entries.sort(([a], [b]) => a.localeCompare(b))),
  )
  await fs.rm(path.join(prototypes, 'Container/3043.json'), { force: true })
  const source = originalContainerBirthSourceFixture(api),
    files = new Map<string, Buffer>(source.files),
    terrain = originalItemBirthTerrainFixture(api)
  files.set('rules/OriginalContainerBirths.json', Buffer.from(JSON.stringify(source.descriptor)))
  files.set(
    'rules/OriginalItemBirthTerrain.json',
    Buffer.from(JSON.stringify(terrain.descriptor(MAP_ID, CONTAINER_POINTS))),
  )
  for (const [name, bytes] of terrain.files) files.set(name, Buffer.from(bytes))
  options.mutateSource?.(files, source.descriptor)
  for (const [name, bytes] of files) {
    const filename = path.join(directory, name)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, bytes)
  }
  const text = `const {defineScript}=require('@openarcanum/script-api');
module.exports=defineScript({id:${JSON.stringify(CONTAINER_SCRIPT)},name:'Owned source Container births',realm:'server',entryPoints:{
  0(ctx){ctx.shared.variable(0).value=ctx.game.random(1,100);ctx.game.createContainer(3023,${JSON.stringify(MAP_ID)},[6,10]);ctx.ui.message('owned Container birth');return {kind:'run-default'};},
  1(ctx){ctx.game.createContainer(3023,${JSON.stringify(MAP_ID)},[7,10]);return {kind:'run-default'};},
  2(ctx){ctx.shared.variable(0).value=ctx.game.random(1,100);ctx.game.createContainer(3024,${JSON.stringify(MAP_ID)},[6,10]);return {kind:'run-default'};}
}});
`
  const scriptSource = 'source/owned-container-birth.ts',
    scriptCompiled = 'modules/owned-container-birth.cjs'
  for (const relative of [scriptSource, scriptCompiled]) {
    const filename = path.join(directory, 'scripts', relative)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, text)
  }
  const manifestPath = path.join(directory, 'scripts/manifest.json'),
    manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
  manifest.scripts.push({
    id: CONTAINER_SCRIPT,
    realm: 'server',
    source: scriptSource,
    compiled: scriptCompiled,
    sourceSha256: hash(text),
    sha256: hash(text),
  })
  await fs.writeFile(manifestPath, JSON.stringify(manifest))
  const owner = { data: { joined: true, role: 'owner' }, emit() {} },
    observer = { data: { joined: true, role: 'observer' }, emit() {} }
  const create = () => {
    const server = api.createAuthorityServer({
      dataPath: directory,
      mapId: MAP_ID,
      checkpointPath: path.join(directory, 'save.json'),
    })
    servers.push(server)
    return server
  }
  const command = (server: any, type: string, socket = owner) =>
    server.command(socket, { version: AUTHORITY_PROTOCOL_VERSION, id: server.lastCommandId + 1, actorId: '0', type })
  const birth = (
    server: any,
    point = 0,
    additional?: (draft: import('../../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => void,
  ) => {
    const invocation = { scriptId: CONTAINER_SCRIPT, entryLine: point, playerId: '0', triggererId: '0' }
    return additional
      ? server.scripts.engine.prepareDraft(
          (draft: import('../../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
            draft.invoke(invocation)
            additional(draft)
          },
        )
      : server.scripts.engine.prepare(invocation)
  }
  const publish = (server: any, transaction: any) => {
    transaction.commit()
    transaction.flushEffects()
    server.publish()
  }
  return {
    directory,
    source,
    files,
    terrain,
    create,
    owner,
    observer,
    command,
    birth,
    publish,
    mapId: MAP_ID,
    points: CONTAINER_POINTS,
    scriptId: CONTAINER_SCRIPT,
  }
}
module.exports = { authorityServerContainerBirthFixture }
export type OwnedAuthorityServerContainerBirthFixtures = {
  authorityServerContainerBirthFixture: typeof authorityServerContainerBirthFixture
}
