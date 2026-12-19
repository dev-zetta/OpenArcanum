// SPDX-License-Identifier: GPL-3.0-or-later
// Actual authority startup/commands over the normal authored workshop. These
// owner-panel witnesses do not grant the native selected/type32 host.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const workshop = require('../../../examples/inventory-workshop/generate.cts') as {
  generate: import('../../../examples/inventory-workshop/generate.cts').WorkshopGenerator
  MAP_ID: string
  BOX_ID: string
  DOOR_ID: string
  SCRIPTED_DOOR_ID: string
  TOKEN_ID: string
  RECYCLER_ID: string
  TOWNMAP_MARKER_ID: string
  TOWNMAP_MARKER_LABEL: string
  TOWNMAP_MARKER_LOCATION: readonly [number, number]
  SELECTED_BOX_ICON: import('../../../examples/inventory-workshop/selected-detail-source.cts').WorkshopSelectedBoxIcon
}
let make: any
let checkpointSchemaVersion: number
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export {createAuthorityServer, CHECKPOINT_SCHEMA_VERSION} from './server/authority/AuthorityServer';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-selected-details-server.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  make = compiled.exports.createAuthorityServer
  checkpointSchemaVersion = compiled.exports.CHECKPOINT_SCHEMA_VERSION
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const sha = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')
interface Resources {
  servers: any[] | null
}
function cleanup(directory: string, resources: Resources) {
  return async () => {
    const servers = resources.servers
    resources.servers = null
    try {
      if (servers) while (servers.length) await servers.pop().stop()
    } finally {
      await fs.rm(directory, { recursive: true, force: true })
    }
  }
}
async function json(filename: string) {
  return JSON.parse(await fs.readFile(filename, 'utf8'))
}
async function writeJson(filename: string, value: unknown) {
  await fs.writeFile(filename, JSON.stringify(value))
}
async function moduleFixture(t: import('node:test').TestContext, options: { calendar?: boolean; hook?: boolean } = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agate-selected-details-')),
    dataPath = path.join(directory, 'data'),
    resources: Resources = { servers: [] }
  t.after(cleanup(directory, resources))
  await workshop.generate(directory)
  if (options.calendar) {
    const bytes = Buffer.from('// Explicit owned calendar supplier.\n{4}{1885}\n{5}{15}\n')
    await fs.mkdir(path.join(dataPath, 'source/SelectedDetails'), { recursive: true })
    await fs.writeFile(path.join(dataPath, 'source/SelectedDetails/GameInit.mes'), bytes)
    await writeJson(path.join(dataPath, 'rules/OriginalCalendar.json'), {
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: 'rules/gameinit.mes',
      source: { path: 'source/SelectedDetails/GameInit.mes', sha256: sha(bytes) },
    })
  }
  if (options.hook) {
    const source = '// Entirely authored Examine veto/committed-prefix witness.\n',
      compiled = `module.exports={apiVersion:1,id:'owned:selected-examine',name:'Owned selected Examine',realm:'server',entryPoints:{0(ctx){
      const before=ctx.number(ctx.attachment.counter(0));ctx.attachment.counter(0).value=before+1;
      ctx.shared.variable(73).value=before+1;ctx.ui.message('Owned selected hook '+(before+1));
      return {kind:before===0?'skip-default':'run-default'};
    }}};`
    await fs.writeFile(path.join(dataPath, 'scripts/owned-selected-examine.ts'), source)
    await fs.writeFile(path.join(dataPath, 'scripts/owned-selected-examine.cjs'), compiled)
    const manifestPath = path.join(dataPath, 'scripts/manifest.json'),
      manifest = await json(manifestPath)
    manifest.scripts.push({
      id: 'owned:selected-examine',
      realm: 'server',
      source: 'owned-selected-examine.ts',
      compiled: 'owned-selected-examine.cjs',
      sourceSha256: sha(source),
      sha256: sha(compiled),
    })
    await writeJson(manifestPath, manifest)
    const bindingsPath = path.join(dataPath, 'rules/ScriptBindings.json'),
      bindings = await json(bindingsPath)
    bindings.objects[workshop.SCRIPTED_DOOR_ID][0] = {
      scriptId: 'owned:selected-examine',
      flags: 0,
      counters: [0, 0, 0, 0],
    }
    await writeJson(bindingsPath, bindings)
  }
  return {
    directory,
    dataPath,
    async create() {
      assert.equal(resources.servers!.length, 0, 'stop the prior authority before replacement startup')
      const server = make({ dataPath, mapId: workshop.MAP_ID, checkpointPath: path.join(directory, 'save.json') })
      resources.servers!.push(server)
      await server.loadWorld()
      const messages: { room: string; event: string; payload: unknown }[] = [],
        owner = {
          data: { joined: true, role: 'owner' },
          emit(event: string, payload: unknown) {
            messages.push({ room: 'socket:owner', event, payload })
          },
        },
        observer = {
          data: { joined: true, role: 'observer' },
          emit(event: string, payload: unknown) {
            messages.push({ room: 'socket:observer', event, payload })
          },
        }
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
        to(room: string) {
          return {
            emit(event: string, payload: unknown) {
              messages.push({ room, event, payload })
            },
          }
        },
      }
      const command = (targetId: string | null, socket: any = owner) =>
        server.command(socket, {
          version: AUTHORITY_PROTOCOL_VERSION,
          id: server.lastCommandId + 1,
          actorId: '0',
          type: 'examine',
          targetId,
          scriptEpoch: server.scriptEpoch,
        })
      return { server, messages, owner, observer, command }
    },
    async stop() {
      const server = resources.servers!.pop()
      if (server) await server.stop()
    },
  }
}
async function fixture(t: import('node:test').TestContext, options: { calendar?: boolean; hook?: boolean } = {}) {
  const module = await moduleFixture(t, options),
    current = await module.create()
  return { ...module, ...current }
}
function entity(server: any, sourcePath: string) {
  const actor = [...server.world.entityManager.entities.values()].find((value: any) => value.sourcePath === sourcePath)
  assert.ok(actor, 'the generated source path must name a real allocation')
  return actor as any
}
function details(ack: any) {
  assert.equal(ack.ok, true, JSON.stringify(ack))
  assert.equal(ack.result.supported, true)
  return ack.result.details
}
function noPublicDetails(messages: readonly { room: string; event: string; payload: unknown }[]) {
  for (const message of messages) {
    assert.equal(
      JSON.stringify(message.payload).includes('asset://Gfx/2D/SelectedIcons/'),
      false,
      `${message.event} must not publish owner icon data`,
    )
    assert.equal(
      JSON.stringify(message.payload).includes('"details"'),
      false,
      `${message.event} must not publish owner details`,
    )
  }
}

test('scriptless Scenery Examine appends a private source-position note once, publishes before invalidation and restores exact saved notes', async t => {
  const f = await moduleFixture(t),
    first = await f.create(),
    server = first.server
  const inspect = () => server.inspectTownmap({ id: server.lastCommandId + 1 }).result
  const baseline = structuredClone(server.createCheckpoint()),
    before = inspect(),
    revision = server.revision
  assert.equal(baseline.version, checkpointSchemaVersion)
  assert.deepEqual(before.selected.notes, [])
  const cells = before.selected.cells.map((cell: any) => cell.index)
  const reply = await first.command(workshop.TOWNMAP_MARKER_ID),
    panel = details(reply)
  assert.equal(panel.status, 'ready')
  assert.equal(panel.icon.index, 437)
  const marked = inspect(),
    notes = marked.selected.notes
  assert.equal(server.revision, revision + 1, 'a committed note publishes even without an Examine hook')
  assert.equal(notes.length, 1)
  assert.equal(notes[0].text, workshop.TOWNMAP_MARKER_LABEL)
  assert.equal(notes[0].type, 3)
  assert.equal(notes[0].icon.index, 143)
  assert.deepEqual(notes[0].coords, [80, 60])
  assert.deepEqual(
    marked.selected.cells.map((cell: any) => cell.index),
    cells,
    'a marker does not reveal another cell',
  )
  const invalidations = first.messages.filter(row => row.event === 'authority:townmap')
  assert.equal(invalidations.length, 1)
  assert.equal(invalidations[0]!.room, 'authority:owner')
  assert.equal((invalidations[0]!.payload as any).revision, server.revision)
  assert.equal(
    JSON.stringify(first.messages).includes(workshop.TOWNMAP_MARKER_LABEL),
    false,
    'publication has no private note text',
  )
  const saved = structuredClone(server.createCheckpoint()),
    savedNotes = structuredClone(notes)
  await first.command(workshop.TOWNMAP_MARKER_ID)
  assert.equal(server.revision, revision + 1, 'duplicate hits do not mutate note state or publish')
  assert.deepEqual(inspect().selected.notes, savedNotes)
  server.applyCheckpoint(server.validateCheckpoint(baseline))
  assert.deepEqual(inspect().selected.notes, [])
  await f.stop()
  const replacement = await f.create(),
    next = replacement.server
  next.applyCheckpoint(next.validateCheckpoint(saved))
  assert.deepEqual(next.inspectTownmap({ id: 1 }).result.selected.notes, savedNotes)
  assert.deepEqual(next.createCheckpoint().townmaps, saved.townmaps)
})

test('townmap note artwork is content identity and changed suppliers fail startup', async t => {
  const f = await moduleFixture(t),
    first = await f.create(),
    saved = structuredClone(first.server.createCheckpoint())
  await f.stop()
  const filename = path.join(f.dataPath, 'rules/OriginalTownmapNoteIcons.json'),
    descriptor = await json(filename)
  const namesPath = path.join(f.dataPath, descriptor.names.path),
    bytes = Buffer.concat([await fs.readFile(namesPath), Buffer.from('// owned identity change\n')])
  await fs.writeFile(namesPath, bytes)
  descriptor.names.sha256 = sha(bytes)
  await writeJson(filename, descriptor)
  const next = await f.create()
  assert.notEqual(next.server.contentIdentity, saved.contentIdentity)
  assert.throws(() => next.server.validateCheckpoint(saved), /content|incompatible/i)
  await f.stop()
  await fs.appendFile(path.join(f.dataPath, descriptor.icons[0].image.path), Buffer.from([1]))
  await assert.rejects(f.create(), /hash differs/)
})

test('missing optional note icons preserve the completed Scenery detail prefix without mutating note state', async t => {
  const f = await moduleFixture(t)
  await fs.rm(path.join(f.dataPath, 'rules/OriginalTownmapNoteIcons.json'))
  const current = await f.create(),
    before = current.server.revision,
    saved = structuredClone(current.server.createCheckpoint().townmaps)
  const panel = details(await current.command(workshop.TOWNMAP_MARKER_ID))
  assert.equal(panel.status, 'unavailable')
  assert.equal(panel.icon.index, 437)
  assert.deepEqual(panel.health, { current: 60, maximum: 60, text: '60/60' })
  assert.equal(current.server.revision, before)
  assert.deepEqual(current.server.createCheckpoint().townmaps, saved)
})

test('actual owner Examine returns workshop box435 Unlocked80/100 privately, and current Portal ART selects436 with mandatory HP', async t => {
  const f = await fixture(t),
    server = f.server,
    box = details(await f.command(workshop.BOX_ID))
  assert.equal(box.status, 'ready')
  assert.equal(box.objectType, 'container')
  assert.equal(box.statusText, 'Unlocked')
  assert.deepEqual(box.icon, workshop.SELECTED_BOX_ICON)
  assert.deepEqual(box.health, { current: 80, maximum: 100, text: '80/100' })
  const portal = entity(server, workshop.DOOR_ID),
    lease = server.world.entityManager.captureEntityAllocation(portal)
  assert.equal(portal.visual.getCurrent().rawId, 0x30003400)
  portal.base.flags.add('Invulnerable')
  const first = details(await f.command(workshop.DOOR_ID))
  assert.equal(first.status, 'ready')
  assert.equal(first.icon.index, 436)
  assert.deepEqual(first.health, { current: 100, maximum: 100, text: '100/100' })
  portal.visual.classes.current.rawId = 0x30003000
  const second = details(await f.command(workshop.DOOR_ID))
  assert.equal(second.icon.index, 786)
  assert.equal(lease.isCurrent(), true)
  server.publish()
  noPublicDetails(f.messages)
})
test('current Container HP and flag mutations reread through the real Server; Invulnerable skips absent HP only for Container', async t => {
  const f = await fixture(t, { calendar: true }),
    box = entity(f.server, workshop.BOX_ID),
    door = entity(f.server, workshop.DOOR_ID)
  box.base.health.points = 120
  box.base.health.adjustment = 3
  box.base.health.damage = 17
  assert.deepEqual(details(await f.command(workshop.BOX_ID)).health, { current: 106, maximum: 123, text: '106/123' })
  box.base.flags.add('Invulnerable')
  box.base.health.points = undefined
  const skipped = details(await f.command(workshop.BOX_ID))
  assert.equal(skipped.status, 'ready')
  assert.equal(skipped.statusText, 'Unlocked')
  assert.equal(skipped.health, null)
  door.base.flags.add('Invulnerable')
  door.base.health.points = null
  const mandatory = details(await f.command(workshop.DOOR_ID))
  assert.equal(mandatory.status, 'unavailable')
  assert.equal(mandatory.icon.index, 436)
  assert.equal(mandatory.statusText, 'Unlocked')
  assert.equal(mandatory.health, null)
})
test('Jammed precedes MagicallyHeld and native locked, while missing calendar retains only the completed icon prefix', async t => {
  const f = await fixture(t),
    box = entity(f.server, workshop.BOX_ID)
  box.container.flags.remove('NeverLocked')
  box.container.flags.add(['Locked', 'MagicallyHeld', 'Jammed'])
  assert.equal(details(await f.command(workshop.BOX_ID)).statusText, 'Jammed')
  box.container.flags.remove('Jammed')
  assert.equal(details(await f.command(workshop.BOX_ID)).statusText, 'Magically held')
  box.container.flags.remove('MagicallyHeld')
  assert.equal(f.server.calendar, null)
  const missing = details(await f.command(workshop.BOX_ID))
  assert.equal(missing.status, 'unavailable')
  assert.equal(missing.icon.index, 435)
  assert.equal(missing.statusText, null)
  assert.equal(missing.health, null)
  box.container.flags.add('NeverLocked')
  assert.equal(
    details(await f.command(workshop.BOX_ID)).statusText,
    'Unlocked',
    'the genuine native early return does not request an invented hour',
  )
})
test('an explicit owned1885/15 GameInit supplies the same saved calendar used by selected timed locks and checkpoint restore', async t => {
  const f = await fixture(t, { calendar: true }),
    server = f.server,
    calendar = server.calendar,
    manager = server.world.entityManager,
    player = server.player,
    box = entity(server, workshop.BOX_ID)
  assert.equal(calendar.content.startYear, 1885)
  assert.equal(calendar.hour(), 15)
  box.container.flags.remove('NeverLocked')
  box.container.flags.add(['Locked', 'LockedDay'])
  assert.equal(details(await f.command(workshop.BOX_ID)).statusText, 'Locked')
  // This converted workshop's ownership baseline does not authorize saving
  // arbitrary lock-flag edits. Restore those fields before saving; the saved
  // clock is genuine, and the same current getter is exercised again below.
  box.container.flags.remove(['Locked', 'LockedDay'])
  box.container.flags.add('NeverLocked')
  const beforeClock = server.scripts.clockMs
  server.advanceSimulation(server.scriptTickAt + 125)
  assert.equal(
    server.scripts.clockMs > beforeClock,
    true,
    'the real Server tick advances every saved game-clock consumer',
  )
  assert.equal(calendar.snapshot().clockGameMs, server.scripts.clockMs)
  const saved = structuredClone(server.createCheckpoint()),
    savedCalendar = calendar.snapshot(),
    savedClock = server.scripts.clockMs
  assert.deepEqual(saved.originalCalendar, savedCalendar)
  assert.equal(saved.originalCalendar.clockGameMs, savedClock)
  server.advanceSimulation(server.scriptTickAt + 125)
  assert.equal(calendar.snapshot().clockGameMs > savedClock, true)
  server.applyCheckpoint(server.validateCheckpoint(saved))
  assert.equal(server.calendar === calendar && server.world.entityManager === manager && server.player === player, true)
  assert.equal(server.scripts.clockMs, savedClock)
  assert.deepEqual(calendar.snapshot(), savedCalendar)
  box.container.flags.remove('NeverLocked')
  box.container.flags.add(['Locked', 'LockedDay'])
  assert.equal(details(await f.command(workshop.BOX_ID)).statusText, 'Locked')
})
test('successful Examine veto has no details, and later known unsupported current fields retain committed hook effects and panel prefix', async t => {
  const f = await fixture(t, { hook: true }),
    server = f.server,
    target = entity(server, workshop.SCRIPTED_DOOR_ID)
  const veto: any = await f.command(workshop.SCRIPTED_DOOR_ID)
  assert.equal(veto.ok, true)
  assert.equal(veto.result.defaultAction, 'skip')
  assert.equal(Object.hasOwn(veto.result, 'details'), false)
  assert.equal(server.scripts.engine.binding(`${workshop.SCRIPTED_DOOR_ID}#0`).counters[0], 1)
  target.base.health.points = null
  const before = server.revision,
    completed: any = await f.command(workshop.SCRIPTED_DOOR_ID),
    partial = details(completed)
  assert.equal(completed.result.defaultAction, 'run')
  assert.equal(partial.status, 'unavailable')
  assert.equal(partial.icon.index, 436)
  assert.equal(partial.statusText, 'Unlocked')
  assert.equal(partial.health, null)
  assert.equal(server.revision, before + 1)
  assert.equal(server.scripts.engine.binding(`${workshop.SCRIPTED_DOOR_ID}#0`).counters[0], 2)
  const presentation = f.messages.filter(row => row.event === 'authority:presentation')
  assert.equal(presentation.length, 2)
  assert.equal(
    presentation.every(row => row.room === 'authority:owner'),
    true,
  )
  noPublicDetails(f.messages)
})
test('unexpected reached detail faults report COMMITTED_EXAMINE_FAULT after successful hook effects without replay or rollback', async t => {
  const f = await fixture(t, { hook: true }),
    server = f.server,
    target = entity(server, workshop.SCRIPTED_DOOR_ID)
  await f.command(workshop.SCRIPTED_DOOR_ID)
  const previous = server.revision,
    failure = Error('Owned unexpected HP getter')
  Object.defineProperty(target.base.health, 'damage', {
    configurable: true,
    get() {
      throw failure
    },
  })
  try {
    const ack: any = await f.command(workshop.SCRIPTED_DOOR_ID)
    assert.equal(ack.ok, false)
    assert.equal(ack.code, 'COMMITTED_EXAMINE_FAULT')
    assert.equal(server.revision, previous + 1)
    assert.equal(server.scripts.engine.binding(`${workshop.SCRIPTED_DOOR_ID}#0`).counters[0], 2)
    assert.equal(f.messages.filter(row => row.event === 'authority:presentation').length, 2)
    noPublicDetails(f.messages)
  } finally {
    Object.defineProperty(target.base.health, 'damage', { configurable: true, writable: true, value: 0 })
  }
})
test('observer and unavailable allocations cannot request private details or receive them through successful hook publication', async t => {
  const f = await fixture(t, { hook: true }),
    server = f.server,
    forbidden: any = await f.command(workshop.BOX_ID, f.observer)
  assert.equal(forbidden.code, 'FORBIDDEN')
  assert.equal(Object.hasOwn(forbidden, 'result'), false)
  assert.equal(
    ((await f.command(workshop.TOKEN_ID)) as any).code,
    'UNKNOWN_TARGET',
    'held inventory is not a selected world object',
  )
  const target = entity(server, workshop.DOOR_ID),
    original = target.base.flags
  original.add('DontDraw')
  assert.equal(((await f.command(workshop.DOOR_ID)) as any).code, 'UNKNOWN_TARGET')
  original.remove('DontDraw')
  await f.command(workshop.SCRIPTED_DOOR_ID)
  await f.command(workshop.SCRIPTED_DOOR_ID)
  assert.equal(
    f.messages.some(row => row.room === 'socket:observer' && row.event === 'authority:presentation'),
    false,
  )
  noPublicDetails(f.messages)
})
test('paired source text identity invalidates old checkpoints and a changed PNG supplier is rejected before startup', async t => {
  const f = await moduleFixture(t),
    first = await f.create(),
    originalIdentity = first.server.contentIdentity,
    saved = structuredClone(first.server.createCheckpoint()),
    textIdentity = Reflect.get(first.server, 'selectedDetailText').identity,
    iconIdentity = Reflect.get(first.server, 'selectedIcons').identity
  assert.match(textIdentity, /^[a-f0-9]{64}$/)
  assert.match(iconIdentity, /^[a-f0-9]{64}$/)
  assert.equal(details(await first.command(workshop.BOX_ID)).statusText, 'Unlocked')
  await f.stop()
  const descriptorPath = path.join(f.dataPath, 'rules/OriginalSelectedDetails.json'),
    descriptor = await json(descriptorPath),
    supplierPath = path.join(f.dataPath, descriptor.intgame.path),
    changedBytes = Buffer.from(
      (await fs.readFile(supplierPath, 'utf8')).replace('{10}{Unlocked}', '{10}{Owned unlocked}'),
    )
  await fs.writeFile(supplierPath, changedBytes)
  descriptor.intgame.sha256 = sha(changedBytes)
  await writeJson(descriptorPath, descriptor)
  const changed = await f.create()
  assert.notEqual(changed.server.contentIdentity, originalIdentity)
  assert.notEqual(Reflect.get(changed.server, 'selectedDetailText').identity, textIdentity)
  assert.equal(Reflect.get(changed.server, 'selectedIcons').identity, iconIdentity)
  assert.equal(details(await changed.command(workshop.BOX_ID)).statusText, 'Owned unlocked')
  assert.throws(
    () => changed.server.validateCheckpoint(saved),
    (error: any) => error?.code === 'CHECKPOINT_INCOMPATIBLE',
  )
  await f.stop()
  const icons = await json(path.join(f.dataPath, 'rules/OriginalSelectedIcons.json')),
    pngPath = path.join(f.dataPath, icons.icons.find((row: any) => row.index === 435).image.path),
    png = await fs.readFile(pngPath)
  png[png.length - 1] = png[png.length - 1]! ^ 1
  await fs.writeFile(pngPath, png)
  await assert.rejects(f.create(), /supplier hash differs/)
})
test('catalogs must be paired, and stopped authority releases selected source scopes and allocation resolvers', async t => {
  const f = await moduleFixture(t),
    loaded = await f.create(),
    server = loaded.server,
    manager = server.world.entityManager
  assert.equal(
    Reflect.get(server, 'selectedDetailText') !== null && Reflect.get(server, 'selectedIcons') !== null,
    true,
  )
  const box = entity(server, workshop.BOX_ID),
    lease = manager.captureEntityAllocation(box)
  await f.stop()
  assert.equal(Reflect.get(server, 'selectedDetailText'), null)
  assert.equal(Reflect.get(server, 'selectedIcons'), null)
  assert.equal(Reflect.get(server, 'objectDescriptions'), null)
  assert.equal(Reflect.get(server, 'liveReferences'), null)
  assert.equal(lease.isCurrent(), false)
  await fs.rm(path.join(f.dataPath, 'rules/OriginalSelectedIcons.json'))
  await assert.rejects(f.create(), /both text and icon catalogs/)
})
