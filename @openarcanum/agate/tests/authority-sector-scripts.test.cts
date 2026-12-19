// SPDX-License-Identifier: GPL-3.0-or-later
// Owned SEC bytes + real source intake, Manager and AuthorityScripts. No retail
// invocation, event32, notification delegate or native save-format claim.
import type {
  ScriptDefinition,
  ServerHandler,
  ScriptPresentation,
  JsonObject,
} from '../dist-types/shared/scripting/ScriptApi'
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const sourceFixture =
  require('./fixtures/original-tile-scripts.cts') as import('./fixtures/original-tile-scripts.cts').OwnedOriginalTileScriptsFixtures
const MAP = sourceFixture.MAP,
  POINT = [133, 259] as const,
  SECTOR = [2, 4] as const
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalGroundSources';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalTileScriptContent';
    export {default as SectorScripts} from './server/authority/AuthoritySectorScripts';
    export {default as Scripts} from './server/authority/AuthorityScripts'; export {default as Manager} from './shared/entity/Manager';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-sector-scripts.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
// WeakRef allocation leases retain dereferenced owners through the current job.
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const script = (handler: ServerHandler, fields: Partial<ScriptDefinition> = {}): ScriptDefinition =>
  ({
    id: 'arcanum:100',
    name: 'Owned byte-backed sector',
    realm: 'server',
    entryPoints: { 0: handler },
    ...fields,
  }) as ScriptDefinition
interface FixtureResources {
  service: { dispose(): void }
  scripts: { dispose(): void }
  references: { dispose(): void }
  manager: { entities: ReadonlyMap<string, unknown>; removeEntity(entity: unknown): void }
}
// Registered test hooks must not retain an already-disposed world's graph.
// This closure is created outside fixture() and captures only its nullable cell.
function fixtureDisposer(cell: { current: FixtureResources | null }): () => void {
  return () => {
    const resources = cell.current
    if (!resources) return
    cell.current = null
    try {
      resources.service.dispose()
    } finally {
      try {
        resources.scripts.dispose()
      } finally {
        try {
          resources.references.dispose()
        } finally {
          for (const entity of [...resources.manager.entities.values()]) resources.manager.removeEntity(entity)
        }
      }
    }
  }
}
async function fixture(
  t: import('node:test').TestContext,
  handler: ServerHandler = () => ({ kind: 'run-default' }),
  options: {
    version?: 1 | 2 | 3
    sourceHeader?: { flags: number; counters: number; scriptId: number } | null
    scriptFlags?: number
    definition?: Partial<ScriptDefinition>
    duplicateTiles?: boolean
  } = {},
) {
  const original = sourceFixture.createOriginalTileScriptsFixture({
    version: options.version ?? 2,
    sectionMarker: options.sourceHeader === null ? 0xaa0001 : 0xaa0002,
    sectorScript:
      options.sourceHeader === undefined
        ? { flags: 0x80000005, counters: 0x44332211, scriptId: 100 }
        : options.sourceHeader,
    tileScripts: options.duplicateTiles
      ? [
          { nodeFlags: 0, location: 323, flags: 0, counters: 0, scriptId: 100, next: 0 },
          { nodeFlags: 0, location: 323, flags: 0, counters: 0, scriptId: 100, next: 0 },
        ]
      : [],
  })
  const files = original.dataFiles,
    root = path.resolve(__dirname, '../../..'),
    events = new EventEmitter()
  for (const file of ['Prototypes/Pc/900001.json', '16086.json', 'Prototypes/Npc/900008.json'])
    files.set(file, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', file)))
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile(name: string) {
        const bytes = files.get(name)
        return bytes ? JSON.parse(bytes.toString()) : null
      },
    },
  })
  for (const row of original.output.entities.prototypes)
    await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
  await manager.loadPrototype('900001', 'Prototypes/Pc/900001.json')
  await manager.loadPrototype('900008', 'Prototypes/Npc/900008.json')
  const map: any = { id: MAP, entityManager: manager, world: { events }, engine: { events } }
  const destination: any = { id: 'owned-destination', entityManager: manager, world: { events }, engine: { events } }
  const maps = new Map([
    [MAP, map],
    [destination.id as string, destination],
  ])
  api.bindAuthorityWorld(maps, map)
  const world: any[] = []
  for (const [index, row] of original.output.entities.entities.entries()) {
    const entity = await manager.newEntity('source-' + index, JSON.parse(files.get(row.relativePath)!.toString()))
    entity.sourcePath = row.relativePath
    entity.map = map
    world.push({ entity, role: 'source' })
  }
  const player = await manager.newEntity('0', JSON.parse(files.get('16086.json')!.toString()))
  player.sourcePath = '16086.json'
  player.map = map
  world.push({ entity: player, role: 'controlled-prototype' })
  const sources = await api.loadOriginalGroundSources(original.descriptor, {
    world: () => world,
    region: (id: string) => (id === MAP ? original.census.loadedSectorRegion : null),
    async readBytes(name: string) {
      return files.get(name)
    },
    async readJson(name: string) {
      const bytes = files.get(name)
      return bytes ? JSON.parse(bytes.toString()) : undefined
    },
    async listFiles() {
      return original.references.filter(row => row.path.endsWith('.mob')).map(row => row.path)
    },
  })
  const references = api.captureOriginalGroundReferences(
      sources,
      manager,
      world.map(row => row.entity),
    ),
    content = api.captureOriginalTileScriptContent(sources)
  const npc = await manager.newEntity('owned-npc', { Base: { prototype: 900008, location: [...POINT] } })
  npc.sourcePath = 'owned-npc.json'
  npc.map = map
  const catalog = new Map<string, ScriptDefinition>([
    ['arcanum:100', script(handler, { scriptFlags: options.scriptFlags, ...options.definition })],
    ['owned:replacement', script(() => ({ kind: 'run-default' }), { id: 'owned:replacement' })],
  ])
  const effects: ScriptPresentation[] = []
  const scripts = Reflect.construct(api.Scripts, [
    map,
    player,
    { contentIdentity: 'owned-authority-sector-scripts-v1', resolve: (id: string) => catalog.get(id) },
    undefined,
    (effect: ScriptPresentation) => effects.push(effect),
  ]) as AuthorityScripts
  const args = { content, sources, references, maps, manager, scripts, player },
    service = new api.SectorScripts(args)
  const dispose = fixtureDisposer({ current: { service, scripts, references, manager } })
  t.after(dispose)
  return {
    original,
    files,
    manager,
    map,
    maps,
    destination,
    player,
    npc,
    sources,
    references,
    content,
    scripts,
    service,
    args,
    effects,
    catalog,
    dispose,
    use: (actor = player, point: readonly [number, number] = POINT) => service.prepareUse(actor, MAP, point),
  }
}
const savedHeader = (f: Awaited<ReturnType<typeof fixture>>) => f.service.snapshot().modifiedSectors[0].header
const globals = (f: Awaited<ReturnType<typeof fixture>>) => f.scripts.engine.snapshot().shared.variables

test('source profiles invoke only the exact controlled PC with copied raw header bytes and null attachee/extra', async t => {
  for (const version of [1, 2, 3] as const) {
    await (async () => {
      const seen: string[] = [],
        f = await fixture(
          t,
          ctx => {
            seen.push(
              [
                ctx.triggerer!.id,
                ctx.attachee === null,
                ctx.extra === null,
                ctx.attachment.id,
                ctx.attachment.flag(31).value,
                ...[0, 1, 2, 3].map(index => ctx.attachment.counter(index).value),
              ].join('|'),
            )
            return { kind: 'skip-default' }
          },
          { version },
        )
      try {
        const tx = f.use()!
        assert.equal(tx.runDefault, true)
        tx.commit()
        assert.equal(seen.join(','), '0|true|true||1|17|34|51|68')
        assert.equal(f.service.snapshot().modifiedSectors.length, 0)
        assert.equal(Object.keys(f.scripts.engine.snapshot().attachments).length, 0)
        assert.throws(() => f.use(f.npc), /exact controlled PC/)
      } finally {
        f.dispose()
      }
    })()
    // End the WeakRef keep-alive job after all per-world locals have expired.
    await new Promise<void>(resolve => setImmediate(resolve))
  }
})

test('counter and flag changes persist on repeated sector calls while custom attachment data starts fresh', async t => {
  const seen: string[] = [],
    f = await fixture(
      t,
      ctx => {
        seen.push([ctx.attachment.counter(0).value, ctx.attachment.flag(31).value, ctx.attachment.data.calls].join('|'))
        ctx.attachment.counter(0).value++
        ctx.attachment.flag(31).value = 0
        ctx.attachment.data.calls = 99
        ctx.shared.variable(1).value++
        ctx.player.variable(2).value++
        ctx.data.calls = (ctx.data.calls as number) + 1
        return { kind: 'run-default' }
      },
      {
        definition: {
          attachmentSchema: {
            version: 1,
            defaults: { calls: 0 },
            validate: (value): value is JsonObject =>
              !!value &&
              typeof value === 'object' &&
              !Array.isArray(value) &&
              'calls' in value &&
              typeof value.calls === 'number',
          },
          dataSchema: {
            version: 1,
            defaults: { calls: 0 },
            validate: (value): value is JsonObject =>
              !!value &&
              typeof value === 'object' &&
              !Array.isArray(value) &&
              'calls' in value &&
              typeof value.calls === 'number',
          },
        },
      },
    )
  f.use()!.commit()
  const first = f.service.snapshot()
  f.use()!.commit()
  assert.equal(seen.join(','), '17|1|0,18|0|0')
  assert.equal(savedHeader(f).counters.join(','), '19,34,51,68')
  assert.equal(savedHeader(f).flags, 5)
  assert.equal(first.modifiedSectors[0].header.counters[0], 18)
  assert.equal(globals(f)['arcanum:1'], 2)
  assert.equal(f.scripts.engine.snapshot().players['0']!.variables['arcanum:2'], 2)
  assert.equal(f.scripts.engine.snapshot().data['arcanum:100']!.value.calls, 2)
  assert.equal(Object.keys(f.scripts.engine.snapshot().attachments).length, 0)
  assert.equal(f.content.lookupSector(MAP, POINT).script.counters, 0x44332211)
})

test('ID-only replacement persists an owned compiled module and a later ID-only removal suppresses further calls', async t => {
  let first = 0,
    replacement = 0
  const f = await fixture(t, ctx => {
    first++
    ctx.attachment.replace('owned:replacement')
    return { kind: 'skip-default' }
  })
  f.catalog.set(
    'owned:replacement',
    script(
      ctx => {
        replacement++
        ctx.attachment.remove()
        return { kind: 'run-default' }
      },
      { id: 'owned:replacement' },
    ),
  )
  f.use()!.commit()
  assert.equal(savedHeader(f).scriptId, 'owned:replacement')
  assert.equal(savedHeader(f).flags, 0x80000005)
  assert.equal(savedHeader(f).counters.join(','), '17,34,51,68')
  f.use()!.commit()
  assert.equal(savedHeader(f).scriptId, '')
  assert.equal(f.use() === null, true)
  assert.equal(first, 1)
  assert.equal(replacement, 1)
  assert.equal(f.content.lookupSector(MAP, POINT).script.scriptId, 100)
})

test('automatic removal changes only the persisted script number and leaves the native source header untouched', async t => {
  let calls = 0
  const f = await fixture(
    t,
    () => {
      calls++
      return { kind: 'run-default' }
    },
    { scriptFlags: 4 },
  )
  f.use()!.commit()
  assert.equal(savedHeader(f).scriptId, '')
  assert.equal(savedHeader(f).counters[0], 17)
  assert.equal(f.use() === null, true)
  assert.equal(calls, 1)
  assert.equal(f.content.lookupSector(MAP, POINT).script.scriptId, 100)
})

test('final three-word equality avoids dirtying but later restoration to source values retains a sticky modification row', async t => {
  let step = 0
  const f = await fixture(t, ctx => {
    if (step === 0) {
      ctx.attachment.counter(0).value++
      ctx.attachment.counter(0).value--
    }
    if (step === 1) ctx.attachment.counter(0).value = 99
    if (step === 2) ctx.attachment.counter(0).value = 17
    step++
    return { kind: 'skip-default' }
  })
  f.use()!.commit()
  assert.equal(f.service.snapshot().modifiedSectors.length, 0)
  f.use()!.commit()
  assert.equal(savedHeader(f).counters[0], 99)
  f.use()!.commit()
  assert.equal(savedHeader(f).counters[0], 17)
  assert.equal(
    f.service.snapshot().modifiedSectors.length,
    1,
    'native modified bit remains sticky after an equal-to-source later write',
  )
})

test('sector lookup executes independently of unrelated duplicate tile nodes and includes sectors without a matching tile', async t => {
  let calls = 0
  const f = await fixture(
    t,
    () => {
      calls++
      return { kind: 'run-default' }
    },
    { duplicateTiles: true },
  )
  assert.throws(() => f.content.lookup(MAP, POINT), /duplicate/)
  f.use()!.commit()
  f.use(f.player, [128, 256])!.commit()
  assert.equal(calls, 2)
  assert.equal(f.service.snapshot().modifiedSectors.length, 0)
})

test('same and fresh world checkpoints restore persisted headers and rewind without invoking a handler', async t => {
  let calls = 0
  const handler: ServerHandler = ctx => {
    calls++
    ctx.attachment.counter(0).value++
    return { kind: 'run-default' }
  }
  const f = await fixture(t, handler),
    before = f.service.snapshot()
  f.use()!.commit()
  const saved = f.service.snapshot()
  const rewind = f.service.prepareRestore(before)
  rewind.apply()
  assert.equal(f.service.snapshot().modifiedSectors.length, 0)
  rewind.rollback()
  assert.equal(savedHeader(f).counters[0], 18)
  const fresh = await fixture(t, handler),
    restore = fresh.service.prepareRestore(saved)
  restore.apply()
  assert.equal(calls, 1)
  assert.equal(savedHeader(fresh).counters[0], 18)
  fresh.use()!.commit()
  assert.equal(calls, 2)
  assert.equal(savedHeader(fresh).counters[0], 19)
  assert.equal(saved.modifiedSectors[0].sector.join(','), SECTOR.join(','))
  assert.equal(Object.isFrozen(saved), true)
  assert.equal(Object.isFrozen(saved.modifiedSectors), true)
  assert.equal(Object.isFrozen(saved.modifiedSectors[0]), true)
  assert.equal(Object.isFrozen(saved.modifiedSectors[0].sector), true)
  assert.equal(Object.isFrozen(saved.modifiedSectors[0].header), true)
  assert.equal(Object.isFrozen(saved.modifiedSectors[0].header.counters), true)
})

test('restored replacement IDs resolve server definitions without running handlers and missing wrong-realm or mismatched IDs reject', async t => {
  let calls = 0
  const f = await fixture(t),
    saved = f.service.snapshot(),
    row = { mapId: MAP, sector: SECTOR, header: { scriptId: 'owned:replacement', flags: 7, counters: [1, 2, 3, 4] } }
  f.catalog.set(
    'owned:replacement',
    script(
      () => {
        calls++
        return { kind: 'run-default' }
      },
      { id: 'owned:replacement' },
    ),
  )
  const prepared = f.service.prepareRestore({ ...saved, modifiedSectors: [row] })
  row.header.flags = 99
  row.header.counters[0] = 99
  prepared.apply()
  assert.equal(savedHeader(f).flags, 7)
  assert.equal(savedHeader(f).counters[0], 1)
  assert.equal(calls, 0)
  f.use()!.commit()
  assert.equal(calls, 1)
  for (const [id, definition] of [
    ['owned:missing', undefined],
    ['owned:client', script(() => ({ kind: 'run-default' }), { id: 'owned:client', realm: 'client' })],
    ['owned:mismatch', script(() => ({ kind: 'run-default' }), { id: 'owned:different' })],
  ] as const) {
    if (definition) f.catalog.set(id, definition)
    assert.throws(() =>
      f.service.prepareRestore({ ...saved, modifiedSectors: [{ ...row, header: { ...row.header, scriptId: id } }] }),
    )
  }
  assert.equal(calls, 1)
  assert.equal(savedHeader(f).scriptId, 'owned:replacement')
})

test('checkpoint parsing rejects malformed foreign unknown duplicate private accessor and proxy records without invoking getters', async t => {
  const f = await fixture(t),
    before = f.service.snapshot(),
    header = { scriptId: 'arcanum:100', flags: 1, counters: [1, 2, 3, 4] },
    row = { mapId: MAP, sector: [...SECTOR], header }
  let reads = 0
  const accessor = { ...header }
  Object.defineProperty(accessor, 'flags', {
    enumerable: true,
    get() {
      reads++
      return 1
    },
  })
  const counters = [1, 2, 3, 4]
  Object.defineProperty(counters, '0', {
    get() {
      reads++
      return 1
    },
  })
  for (const candidate of [
    { ...before, version: 2 },
    { ...before, identity: '0'.repeat(64) },
    { ...before, extra: 1 },
    { ...before, modifiedSectors: [{ ...row, inventory: [] }] },
    { ...before, modifiedSectors: [row, row] },
    { ...before, modifiedSectors: [{ ...row, mapId: 'foreign' }] },
    { ...before, modifiedSectors: [{ ...row, sector: [3, 4] }] },
    { ...before, modifiedSectors: [{ ...row, sector: [2] }] },
    { ...before, modifiedSectors: [{ ...row, sector: [-1, 4] }] },
    { ...before, modifiedSectors: [{ ...row, header: { ...header, flags: -1 } }] },
    { ...before, modifiedSectors: [{ ...row, header: { ...header, counters: [256, 2, 3, 4] } }] },
    { ...before, modifiedSectors: [{ ...row, header: { ...header, counters: [1, 2, 3] } }] },
    { ...before, modifiedSectors: [{ ...row, header: accessor }] },
    { ...before, modifiedSectors: [{ ...row, header: { ...header, counters } }] },
    { ...before, modifiedSectors: new Proxy([row], {}) },
    { ...before, modifiedSectors: [{ ...row, header: new Proxy(header, {}) }] },
  ])
    assert.throws(() => f.service.prepareRestore(candidate))
  assert.equal(reads, 0)
  assert.equal(f.service.snapshot().modifiedSectors.length, 0)
})

test('a script fault rolls back pending header shared player module RNG timer and presentation effects', async t => {
  const f = await fixture(
      t,
      ctx => {
        ctx.attachment.counter(0).value = 99
        ctx.shared.variable(3).value = 88
        ctx.player.variable(4).value = 77
        ctx.data.calls = 1
        ctx.game.random(1, 100)
        ctx.game.schedule('owned:replacement', 2)
        ctx.ui.message('pending')
        throw Error('owned sector fault')
      },
      {
        definition: {
          dataSchema: {
            version: 1,
            defaults: { calls: 0 },
            validate: (value): value is JsonObject =>
              !!value &&
              typeof value === 'object' &&
              !Array.isArray(value) &&
              'calls' in value &&
              typeof value.calls === 'number',
          },
        },
      },
    ),
    before = f.scripts.engine.snapshot()
  assert.throws(() => f.use(), /owned sector fault/)
  const after = f.scripts.engine.snapshot()
  assert.equal(after.rng, before.rng)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, 0)
  assert.equal(after.shared.variables['arcanum:3'], undefined)
  assert.equal(after.players['0'], undefined)
  assert.equal(after.data['arcanum:100'], undefined)
  assert.equal(f.service.snapshot().modifiedSectors.length, 0)
  assert.equal(f.effects.length, 0)
})

test('a real later dialogue participant fault rolls back the already-applied sector header and all shared effects', async t => {
  const f = await fixture(t, ctx => {
      ctx.shared.variable(5).value = 99
      ctx.attachment.counter(0).value = 100
      ctx.game.random(1, 100)
      ctx.game.schedule('owned:replacement', 2)
      ctx.ui.message('late pending')
      ctx.game.call('owned:speaker', 0, { attacheeId: 'owned-npc.json' })
      return { kind: 'run-default' }
    }),
    before = f.scripts.engine.snapshot()
  let sawApplied = false,
    ownedDefault = 0
  f.catalog.set(
    'owned:speaker',
    script(
      ctx => {
        ctx.game.startDialogue(0)
        return { kind: 'run-default' }
      },
      { id: 'owned:speaker' },
    ),
  )
  f.scripts.engine.host.prepareDialogues = requests => {
    assert.equal(requests.length, 1)
    assert.equal(requests[0]!.npcId, 'owned-npc.json')
    return {
      apply() {
        assert.equal(savedHeader(f).counters[0], 100)
        sawApplied = true
        ownedDefault = 1
        throw Error('owned default after header')
      },
      rollback() {
        ownedDefault = 0
      },
    }
  }
  const tx = f.use()!
  assert.throws(() => tx.commit(), /owned default after header/)
  assert.equal(sawApplied, true)
  assert.equal(ownedDefault, 0)
  assert.equal(f.service.snapshot().modifiedSectors.length, 0)
  assert.equal(f.scripts.engine.snapshot().rng, before.rng)
  assert.equal(f.scripts.engine.snapshot().nextCall, before.nextCall)
  assert.equal(f.scripts.engine.snapshot().scheduled.length, 0)
  assert.equal(globals(f)['arcanum:5'], undefined)
  assert.equal(f.effects.length, 0)
})

test('unpublished commit rollback restores headers while postcommit publication failure retains one committed change', async t => {
  const f = await fixture(t, ctx => {
    ctx.attachment.counter(0).value++
    ctx.shared.variable(6).value++
    ctx.ui.message('private sector')
    return { kind: 'skip-default' }
  })
  const first = f.use()!
  first.commit()
  assert.equal(savedHeader(f).counters[0], 18)
  first.preflightRollback()
  first.rollback()
  assert.equal(f.service.snapshot().modifiedSectors.length, 0)
  assert.equal(globals(f)['arcanum:6'], undefined)
  let reports = 0
  f.scripts.engine.host.emitPresentation = () => {
    throw Error('owned failed delivery')
  }
  f.scripts.engine.host.reportPublicationError = () => {
    reports++
  }
  const second = f.use()!
  second.commit()
  second.flushEffects()
  second.flushEffects()
  assert.equal(reports, 1)
  assert.equal(second.publicationErrors.length, 1)
  assert.equal(savedHeader(f).counters[0], 18)
  assert.equal(globals(f)['arcanum:6'], 1)
  assert.throws(() => second.rollback(), /Published/)
  assert.throws(() => second.commit(), /no longer current/)
  assert.equal(Object.keys(f.service.snapshot()).sort().join(','), 'format,identity,modifiedSectors,version')
  assert.equal(Object.keys(f.service.snapshot().modifiedSectors[0]).sort().join(','), 'header,mapId,sector')
  assert.equal(JSON.stringify(f.service.snapshot()).includes('owned-npc'), false)
})

test('controlled-PC pooled ABA is rejected before shared header or private effects can commit', async t => {
  const f = await fixture(t, ctx => {
    ctx.shared.variable(7).value = 1
    ctx.attachment.remove()
    ctx.ui.message('expired')
    return { kind: 'run-default' }
  })
  const tx = f.use()!,
    id = f.player.id,
    sourcePath = f.player.sourcePath,
    base = f.player.base,
    lease = f.manager.captureEntityAllocation(f.player)
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity(id, JSON.parse(f.files.get('16086.json')!.toString()))
  replacement.sourcePath = sourcePath
  replacement.map = f.map
  Reflect.set(replacement, 'base', base)
  assert.equal(replacement === f.player, true)
  assert.equal(replacement.base === base, true)
  assert.equal(lease.isCurrent(), false)
  assert.throws(() => tx.commit(), /allocation|superseded/)
  assert.equal(globals(f)['arcanum:7'], undefined)
  assert.equal(f.effects.length, 0)
  assert.throws(() => f.service.snapshot(), /allocation|superseded/)
})

test('stale overlay participants foreign actor worlds and service disposal reject without reviving headers', async t => {
  const f = await fixture(t, ctx => {
    ctx.attachment.counter(0).value++
    ctx.shared.variable(8).value++
    return { kind: 'run-default' }
  })
  const stale = f.service.prepareRestore(f.service.snapshot())
  f.use()!.commit()
  assert.throws(() => stale.apply(), /superseded/)
  const pending = f.use()!,
    previous = f.player.map
  f.player.map = { id: 'foreign', entityManager: f.manager }
  assert.throws(() => pending.commit(), /world|superseded/)
  f.player.map = previous
  assert.equal(savedHeader(f).counters[0], 18)
  assert.equal(globals(f)['arcanum:8'], 1)
  const final = f.use()!
  f.service.dispose()
  assert.throws(() => final.commit(), /disposed/)
  assert.throws(() => f.service.snapshot(), /disposed/)
  assert.throws(() => f.use(), /disposed/)
})

test('foreign source script manager and controlled-PC bindings cannot be exchanged between equivalent worlds', async t => {
  const a = await fixture(t),
    b = await fixture(t)
  assert.equal(a.content.identity, b.content.identity)
  for (const args of [
    { ...a.args, content: b.content },
    { ...a.args, sources: b.sources },
    { ...a.args, references: b.references },
    { ...a.args, scripts: b.scripts },
    { ...a.args, player: b.player },
    { ...a.args, manager: b.manager },
  ])
    assert.throws(() => new api.SectorScripts(args))
  assert.throws(() => a.use(b.player), /exact controlled PC/)
  assert.equal(a.service.snapshot().modifiedSectors.length, 0)
  assert.equal(b.service.snapshot().modifiedSectors.length, 0)
})

test('restore and snapshot reject a foreign current player map and a disposed script service before changing overlay state', async t => {
  const f = await fixture(t, ctx => {
    ctx.attachment.counter(0).value++
    return { kind: 'run-default' }
  })
  f.use()!.commit()
  const saved = f.service.snapshot(),
    pending = f.service.prepareRestore({ ...saved, modifiedSectors: [] })
  f.player.map = { id: MAP, entityManager: f.manager }
  assert.throws(() => pending.apply(), /canonical authority world/)
  assert.throws(() => f.service.snapshot(), /canonical authority world/)
  f.player.map = f.map
  assert.equal(savedHeader(f).counters[0], 18)
  const afterDispose = f.service.prepareRestore({ ...saved, modifiedSectors: [] })
  f.scripts.dispose()
  assert.throws(() => afterDispose.apply(), /Script service belongs/)
  assert.throws(() => f.service.snapshot(), /Script service belongs/)
})

test('same-world canonical relocation preserves prepared overlay and restore guards without requiring the old pose', async t => {
  const f = await fixture(t, ctx => {
    ctx.attachment.counter(0).value++
    return { kind: 'run-default' }
  })
  const pending = f.use()!
  // This unit seam checks the allocation/world guard only. Actual teleport
  // placement and source crossing are covered by the server integration suite.
  f.player.map = f.destination
  pending.commit()
  assert.equal(savedHeader(f).counters[0], 18)
  const rewind = f.service.prepareRestore({ ...f.service.snapshot(), modifiedSectors: [] })
  rewind.apply()
  assert.equal(f.service.snapshot().modifiedSectors.length, 0)
  rewind.rollback()
  assert.equal(savedHeader(f).counters[0], 18)
})

test('source null and zero headers are no-ops while negative missing modules and uncovered declared sectors fault', async t => {
  for (const sourceHeader of [
    null,
    { flags: 7, counters: 8, scriptId: 0 },
    { flags: 0, counters: 0, scriptId: -7 },
    { flags: 0, counters: 0, scriptId: 101 },
  ]) {
    await (async () => {
      let calls = 0
      const f = await fixture(
        t,
        () => {
          calls++
          return { kind: 'run-default' }
        },
        { sourceHeader },
      )
      try {
        if (sourceHeader === null || sourceHeader.scriptId === 0) {
          assert.equal(f.use() === null, true)
          assert.throws(
            () =>
              f.service.prepareRestore({
                ...f.service.snapshot(),
                modifiedSectors: [
                  { mapId: MAP, sector: SECTOR, header: { scriptId: '', flags: 0, counters: [0, 0, 0, 0] } },
                ],
              }),
            /positive source/,
          )
        } else assert.throws(() => f.use(), /negative|unavailable|not found/i)
        assert.equal(calls, 0)
        assert.equal(f.service.snapshot().modifiedSectors.length, 0)
        assert.equal(f.service.prepareUse(f.player, 'unadmitted-map', POINT) === null, true)
        assert.throws(() => f.use(f.player, [192, 319]), /outside admitted/)
      } finally {
        f.dispose()
      }
    })()
    await new Promise<void>(resolve => setImmediate(resolve))
  }
})

test('captured sector and location do not require the controlled-PC pose to equal the captured point', async t => {
  let calls = 0
  const f = await fixture(t, ctx => {
    calls++
    assert.equal(ctx.triggerer!.location!.join(','), '4,4')
    ctx.attachment.counter(0).value++
    return { kind: 'run-default' }
  })
  f.use()!.commit()
  assert.equal(calls, 1)
  assert.equal(savedHeader(f).counters[0], 18)
  assert.equal(f.player.base.location.x, 4)
  assert.equal(f.player.base.location.y, 4)
})
