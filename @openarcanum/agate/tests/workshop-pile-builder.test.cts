// SPDX-License-Identifier: GPL-3.0-or-later
// Owned byte source and real server/script services. This is not a retail DLG
// gift/drop/decay witness and makes no native renderer claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const zlib = require('node:zlib') as typeof import('node:zlib')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const formats = require('@openarcanum/original-formats') as typeof import('@openarcanum/original-formats')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const {
  buildFiles,
  generate,
  MAP_ID,
  PILE_BUILDER_ID,
  PILE_BUILDER_LOCATION,
  PILE_BUILDER_SCRIPT_ID,
  PILE_LOCATION,
  PILE_BUILDER_LABEL,
  PILE_LABEL,
} = require('../../../examples/inventory-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {createAuthorityServer,PROTOCOL_VERSION} from './server/authority/AuthorityServer';
    export * from './server/authority/OriginalContainerBirthContent';export * from './server/authority/OriginalItemBirthTerrain';
    export {nativeContainerTemplateDeclaration} from './server/authority/AuthorityNativeContainerPublication';
    export {readNativeContainerSnapshot} from './shared/entity/NativeContainerProjection';
    export {default as GfxPathBuilder} from './shared/assets/GfxPathBuilder';export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'workshop-pile-builder-tests.ts',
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
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
function pngRgba(bytes: Buffer): { width: number; height: number; rgba: Buffer } {
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  const compressed: Buffer[] = []
  let width = 0,
    height = 0,
    offset = 8
  while (offset < bytes.length) {
    const size = bytes.readUInt32BE(offset),
      name = bytes.toString('ascii', offset + 4, offset + 8)
    assert.equal(size <= bytes.length - offset - 12, true)
    if (name === 'IHDR') {
      width = bytes.readUInt32BE(offset + 8)
      height = bytes.readUInt32BE(offset + 12)
      assert.equal(bytes[offset + 16], 8)
      assert.equal(bytes[offset + 17], 6)
    }
    if (name === 'IDAT') compressed.push(bytes.subarray(offset + 8, offset + 8 + size))
    offset += size + 12
  }
  assert.equal(offset, bytes.length)
  assert.equal(width, 64)
  assert.equal(height, 64)
  const scanlines = zlib.inflateSync(Buffer.concat(compressed)),
    rgba = Buffer.alloc(width * height * 4)
  assert.equal(scanlines.length, (width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    assert.equal(scanlines[y * (width * 4 + 1)], 0)
    scanlines.copy(rgba, y * width * 4, y * (width * 4 + 1) + 1, (y + 1) * (width * 4 + 1))
  }
  return { width, height, rgba }
}

test('workshop pile bytes brand complete native content and dry terrain with pixels identical to the public sprite', async () => {
  const files: Map<string, Buffer> = buildFiles(),
    repeated: Map<string, Buffer> = buildFiles()
  const json = (name: string) => JSON.parse(files.get(name)!.toString('utf8'))
  const descriptor = json('rules/OriginalContainerBirths.json'),
    terrainDescriptor = json('rules/OriginalItemBirthTerrain.json')
  for (const [name, bytes] of files) assert.equal(hash(repeated.get(name)!), hash(bytes), name)
  const reader = {
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      return json(name)
    },
  }
  const catalog = await api.loadOriginalContainerBirthContent(descriptor, reader),
    terrains = await api.loadOriginalItemBirthTerrains(terrainDescriptor, reader)
  const template = api.originalContainerBirthTemplate(catalog, 3023),
    terrain = terrains.terrainAt(MAP_ID, PILE_LOCATION)
  assert.equal(template.prototypeId, 3043)
  assert.equal(template.type, 'Container')
  assert.equal(template.currentArt.rawId, 0x70000000)
  assert.deepEqual(template.sourceRaw, json('Prototypes/Container/3043.json'))
  assert.equal(template.fields.SCRIPTS_IDX, null)
  assert.equal(template.fields.CONTAINER_INVENTORY_NUM, 0)
  assert.equal(template.fields.CONTAINER_INVENTORY_LIST_IDX, null)
  assert.equal(template.fields.LIGHT_AID, -1)
  assert.equal(template.fields.FLAGS, 0x404430)
  assert.equal(template.fields.CONTAINER_FLAGS, 9)
  assert.equal(template.sourceFlags.includes('Dynamic'), false)
  assert.equal(template.sourceFlags.includes('Wading'), false)
  assert.equal(template.sourceRaw.Item, undefined)
  assert.deepEqual(template.sourceRaw.Container.inventory, [])
  assert.equal(terrain.metadata, 0)
  assert.equal(terrain.wading, false)
  assert.deepEqual(terrain.location, PILE_LOCATION)
  assert.throws(() => terrains.terrainAt(MAP_ID, [PILE_LOCATION[0] + 1, PILE_LOCATION[1]]), /terrain/i)
  const publicTemplate = api.nativeContainerTemplateDeclaration(template.sourceRaw)
  assert.deepEqual(Object.keys(publicTemplate.document).sort(), ['Base', 'Visual'])
  assert.equal(publicTemplate.document.Base.health, undefined)
  const current = publicTemplate.document.Visual.classes.current,
    resource = api.GfxPathBuilder.build(current)
  assert.equal(resource, 'Original/container/workshop_pile')
  assert.equal(current.stage, 'North')
  assert.equal(current.frame, 0)
  assert.equal(current.palette, 0)
  const stage = json(`Gfx/2D/${resource}/0/North/Stage.json`),
    frame = stage.frames[`${resource}/0/North/0`]
  assert.deepEqual(frame.frame, { x: 0, y: 0, w: 64, h: 64 })
  assert.deepEqual(frame.center, { x: 32, y: 48 })
  const png = pngRgba(files.get(`Gfx/2D/${resource}/0/North/Sprite.png`)!)
  const artRef = descriptor.visualSources.arts[0],
    art = formats.parseArt(files.get(artRef.file.path)!, artRef.sourceEntry),
    sourceFrame = art.frames[0]!,
    palette = art.palettes[0]!
  assert.equal(sourceFrame.width, png.width)
  assert.equal(sourceFrame.height, png.height)
  assert.deepEqual(sourceFrame.hotspot, frame.center)
  const rgba = Buffer.alloc(png.rgba.length)
  for (let index = 0; index < sourceFrame.indices.length; index++) {
    const colorIndex = sourceFrame.indices[index]!,
      color = palette.words[colorIndex]!
    rgba[index * 4] = (color >>> 16) & 255
    rgba[index * 4 + 1] = (color >>> 8) & 255
    rgba[index * 4 + 2] = color & 255
    rgba[index * 4 + 3] = colorIndex ? 255 : 0
  }
  assert.equal(hash(rgba), hash(png.rgba))
  assert.equal(new Set(sourceFrame.indices).size >= 4, true)
  assert.deepEqual(json(PILE_BUILDER_ID).Base.location, PILE_BUILDER_LOCATION)
  assert.equal(json('rules/ScriptBindings.json').objects[PILE_BUILDER_ID]['1'].scriptId, PILE_BUILDER_SCRIPT_ID)
  const descriptions = json('mes/Description.json').Description
  assert.equal(descriptions.find((row: any) => row.id === '9016').text, PILE_BUILDER_LABEL)
  assert.equal(descriptions.find((row: any) => row.id === '9017').text, PILE_LABEL)
})

async function worldFixture(t: import('node:test').TestContext) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-owned-pile-builder-')),
    servers: any[] = []
  t.after(async () => {
    for (const server of servers.reverse()) await server.stop()
    await fs.rm(directory, { recursive: true, force: true })
  })
  await generate(directory)
  const dataPath = path.join(directory, 'data'),
    checkpointPath = path.join(directory, 'checkpoint.json')
  const start = async () => {
    const server = api.createAuthorityServer({ dataPath, mapId: MAP_ID, checkpointPath })
    servers.push(server)
    await server.loadWorld()
    const messages: string[] = [],
      owner = { id: 'pile-owner', data: { joined: true, role: 'owner' }, emit() {} }
    server.io = {
      sockets: { sockets: new Map([[owner.id, owner]]) },
      close(done: () => void) {
        done()
      },
      to() {
        return {
          emit(event: string, payload: any) {
            if (event === 'authority:presentation') messages.push(JSON.stringify(payload))
          },
        }
      },
    }
    let commandId = 0
    const request = (type: string, extra: object = {}) =>
      server.command(owner, { version: api.PROTOCOL_VERSION, actorId: '0', id: ++commandId, type, ...extra })
    const useBuilder = async () => {
      const result = await request('use', { targetId: PILE_BUILDER_ID })
      assert.equal(result.ok, true, result.message)
      server.advanceMovement(performance.now() + 20000)
      assert.equal(server.scripts.fault === null, true)
    }
    return { server, owner, messages, request, useBuilder }
  }
  return { start, checkpointPath }
}
const activeBirths = (server: any) =>
  server.containerBirths.checkpoint().births.map((row: any) => ({
    id: row.id,
    prototypeId: row.prototypeId,
    mapId: row.mapId,
    location: [...row.location],
  }))
const relevantSave = (server: any) => {
  const checkpoint = server.createCheckpoint()
  return { containers: checkpoint.originalContainers, ownership: checkpoint.ownership, scripts: checkpoint.scripts }
}

test('real workshop Use builds once, publishes only presentation, rewinds and replays the exact owner, then restores fresh', async t => {
  const f = await worldFixture(t),
    first = await f.start(),
    server = first.server,
    before = server.createCheckpoint()
  const initialCount = server.world.entityManager.entities.size
  assert.equal(server.containerBirths !== null, true)
  assert.equal(activeBirths(server).length, 0)
  await first.useBuilder()
  assert.deepEqual(activeBirths(server), [
    { id: 'authority:container:1', prototypeId: 3043, mapId: MAP_ID, location: [...PILE_LOCATION] },
  ])
  const bornId = 'authority:container:1',
    entity = server.ownership.inventoryOwnerRecord(bornId).entity
  assert.equal(server.world.entityManager.entities.get(entity.id) === entity, true)
  assert.equal(server.world.entityManager.entities.size, initialCount + 1)
  assert.equal(entity.base.flags.has('Dynamic'), true)
  assert.equal(entity.base.flags.has('Wading'), false)
  assert.equal(entity.item === undefined, true)
  assert.equal(entity.container.inventory.length, 0)
  assert.equal(entity.container.inventoryIndex, 0)
  assert.equal(server.scripts.snapshot().engine.shared.flags['lifecycle:0'], 1)
  const publicState = api.readNativeContainerSnapshot(server.getSnapshot(first.owner).nativeContainers)
  assert.equal(publicState.objects.length, 1)
  assert.equal(publicState.objects[0].state, 'visible')
  assert.deepEqual(publicState.objects[0].location, PILE_LOCATION)
  assert.deepEqual(Object.keys(publicState.templates[0].document).sort(), ['Base', 'Visual'])
  assert.equal(JSON.stringify(publicState).includes('source/pile-builder'), false)
  assert.equal(JSON.stringify(publicState).includes('inventory'), false)
  assert.equal(
    first.messages.some(message => message.includes('Built an empty workshop pile')),
    true,
  )
  await first.useBuilder()
  assert.equal(activeBirths(server).length, 1)
  assert.equal(server.world.entityManager.entities.size, initialCount + 1)
  assert.equal(
    first.messages.some(message => message.includes('already built')),
    true,
  )
  const saved = server.createCheckpoint(),
    savedState = relevantSave(server)
  server.applyCheckpoint(server.validateCheckpoint(before))
  assert.equal(activeBirths(server).length, 0)
  assert.equal(server.containerBirths.isActive(entity.id), false)
  assert.equal(server.world.entityManager.entities.get(entity.id) === entity, true)
  assert.equal(server.ownership.inventoryOwnerRecord(entity.id) === undefined, true)
  assert.equal(server.scripts.snapshot().engine.shared.flags['lifecycle:0'] ?? 0, 0)
  assert.equal(
    api.readNativeContainerSnapshot(server.getSnapshot(first.owner).nativeContainers).objects[0].state,
    'inactive',
  )
  await first.useBuilder()
  assert.equal(server.ownership.inventoryOwnerRecord(entity.id).entity === entity, true)
  assert.deepEqual(relevantSave(server), savedState)
  assert.equal((await first.request('save')).ok, true)
  const disk = JSON.parse(await fs.readFile(f.checkpointPath, 'utf8'))
  assert.deepEqual(disk.originalContainers, saved.originalContainers)
  await server.stop()
  const fresh = await f.start()
  fresh.server.applyCheckpoint(fresh.server.validateCheckpoint(disk))
  assert.deepEqual(relevantSave(fresh.server), savedState)
  assert.equal(fresh.server.ownership.inventoryOwnerRecord(bornId).entity.base.prototype, 3043)
  await fresh.useBuilder()
  assert.equal(activeBirths(fresh.server).length, 1)
  assert.equal(
    fresh.messages.some(message => message.includes('already built')),
    true,
  )
})

test('late failure of the actual owned pile module rolls back registration, owner, flag, RNG and notices before retry', async t => {
  const f = await worldFixture(t),
    { server, messages, useBuilder } = await f.start(),
    before = relevantSave(server),
    registry = server.world.entityManager.entities
  let notices = 0
  server.world.entityManager.messenger.listenTo(api.Manager.ENTITY_CREATED, () => {
    notices++
  })
  const invocation = {
    scriptId: PILE_BUILDER_SCRIPT_ID,
    attachmentId: `${PILE_BUILDER_ID}#1`,
    attachmentPoint: 1,
    triggererId: server.player.id,
    attacheeId: PILE_BUILDER_ID,
    playerId: server.player.id,
  }
  const failed = server.scripts.engine.prepareDraft(
    (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
      assert.equal(draft.invoke(invocation), false)
      draft.random(1, 100)
      draft.enlist({
        apply() {
          throw new Error('late owned pile failure')
        },
        rollback() {},
      })
    },
  )
  assert.equal(server.world.entityManager.entities === registry, true)
  assert.equal(notices, 0)
  assert.equal(messages.length, 0)
  assert.throws(() => failed.commit(), /late owned pile failure/)
  assert.equal(server.world.entityManager.entities === registry, true)
  assert.deepEqual(relevantSave(server), before)
  assert.equal(server.ownership.inventoryOwnerRecord('authority:container:1') === undefined, true)
  assert.equal(notices, 0)
  assert.equal(messages.length, 0)
  await useBuilder()
  assert.equal(activeBirths(server).length, 1)
  assert.equal(notices, 1)
  assert.equal(server.scripts.snapshot().engine.shared.flags['lifecycle:0'], 1)
  assert.equal(
    messages.some(message => message.includes('Built an empty workshop pile')),
    true,
  )
})
