// SPDX-License-Identifier: GPL-3.0-or-later
// Byte-backed native SourceGround plus genuine admitted modern PC/NPC
// allocations. No fabricated query rows and no retail Lukan acceptance claim.
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const sourceWorld =
  require('./fixtures/original-source-history.cts') as import('./fixtures/original-source-history.cts').OwnedOriginalSourceHistoryFixtures
const root = path.resolve(__dirname, '../../..'),
  SCRIPT = 'owned:nearby-prefix'
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Nearby} from './server/authority/AuthorityOriginalNearbyActors';
    export {default as Scripts} from './server/authority/AuthorityScripts';
    export {default as References} from './server/authority/AuthorityRuntimeReferences';
    export {default as Ground} from './server/authority/AuthoritySourceGroundOrder';
    export * from './server/authority/AuthorityReferenceUniverse'; export * from './server/authority/AuthorityWorldScope';
    export * from './server/authority/OriginalSourceHistory'; export * from './server/authority/OriginalRuntimeReferences';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalGroundSources';
    export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-nearby-actors.ts',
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
  api = compiled.exports
})
interface ActorRow {
  readonly id: string
  readonly location: readonly [number, number]
  readonly flags?: readonly string[]
  readonly name?: number
  readonly type?: 'Pc' | 'Npc'
}
async function fixture(
  t: import('node:test').TestContext,
  rows: readonly ActorRow[] = [],
  queryOnlyPcOff = false,
  ownedRegistry = false,
) {
  const raw = await sourceWorld.createOriginalSourceHistoryFixture(api, { sectors: 2 })
  raw.map.width = 32
  raw.map.height = 32
  raw.map.loadedSectorRegion = raw.census.loadedSectorRegion
  const parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'nearby-actors-'))
  let initial: any,
    history: any,
    references: any,
    ground: any,
    scripts: any,
    nearby: any,
    nativeGround: any,
    nativeReferences: any
  t.after(async () => {
    try {
      nearby?.dispose()
      scripts?.dispose()
      ground?.dispose()
      references?.dispose()
      initial?.dispose()
      history?.dispose()
      nativeReferences?.dispose()
      nativeGround?.dispose()
      raw.close()
    } finally {
      raw.files.clear()
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  const documents = [
    {
      Base: { type: 'Pc', prototype: 910000, location: [160, 319], offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
      Pc: { flags: [] },
      Spell: { flags: [] },
    },
    {
      Base: { type: 'Npc', prototype: 910001, location: [160, 319], offset: [0, 0], flags: [], nameIndex: 6634 },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0, goldId: null },
      Npc: { flags: [] },
      Spell: { flags: [] },
    },
  ]
  for (const doc of documents) {
    const file = 'owned/nearby/' + doc.Base.prototype + '.json'
    raw.files.set(file, Buffer.from(JSON.stringify(doc)))
    await raw.manager.loadPrototype(String(doc.Base.prototype), file)
  }
  const player = await raw.manager.newEntity('0', { Base: { prototype: 910000 } })
  player.sourcePath = 'owned/nearby/pc.json'
  player.map = raw.map
  const actors: any[] = []
  for (const row of rows) {
    const actor = await raw.manager.newEntity(row.id, {
      Base: {
        prototype: row.type === 'Pc' ? 910000 : 910001,
        location: row.location,
        flags: row.flags ?? [],
        nameIndex: row.name ?? 6634,
      },
    })
    actor.sourcePath = row.id
    actor.map = raw.map
    actors.push(actor)
  }
  let sources = raw.sources,
    sourceRows = raw.initialRows
  if (ownedRegistry) {
    raw.manager.enableAuthorityRegistry()
    // Sealing changes the actual registry identity. Re-admit the unchanged
    // owned SEC/MOB bytes against this initial world before capturing readers;
    // old registry proofs must never be relabelled as the new generation.
    sources = await api.loadOriginalGroundSources(raw.descriptor, {
      world: () => raw.entries,
      region: (id: string) => (id === raw.map.id ? raw.census.loadedSectorRegion : null),
      async readBytes(name: string) {
        return raw.files.get(name)
      },
      async readJson(name: string) {
        const bytes = raw.files.get(name)
        return bytes ? JSON.parse(bytes.toString()) : undefined
      },
    })
    nativeGround = api.captureOriginalGroundReferences(sources, raw.manager, raw.entities)
    nativeReferences = api.captureOriginalRuntimeReferences(sources, nativeGround, raw.manager, raw.entities)
    sourceRows = api.captureOriginalRuntimeInitialRows(nativeReferences)
  }
  api.bindAuthorityWorld(raw.maps, raw.map)
  history = api.captureOriginalSourceHistory(sources, sourceRows, raw.manager)
  initial = api.captureAuthorityReferenceInitialWorld({
    manager: raw.manager,
    maps: raw.maps,
    player,
    modernInitial: actors,
    sourceRows,
    contentIdentity: 'a'.repeat(64),
  })
  references = new api.References({
    manager: raw.manager,
    maps: raw.maps,
    universe: api.captureAuthorityReferenceUniverse({ initial }),
    initialRows: sourceRows,
    sourceHistory: history,
    contentIdentity: 'a'.repeat(64),
    namespace: '7'.repeat(32),
    currentMap: () => ({ mapId: raw.map.id, nativeMapId: 1 }),
  })
  const modern = [player, ...actors],
    insertions = modern.map(actor => ({
      actor,
      loaded: actor.base.flags.has('Inventory')
        ? null
        : { mapId: raw.map.id, location: [actor.base.location.x, actor.base.location.y] },
      find: { mapId: raw.map.id, sector: [actor.base.location.x >> 6, actor.base.location.y >> 6] },
    }))
  ground = new api.Ground({
    manager: raw.manager,
    maps: raw.maps,
    player,
    references,
    history,
    initialRows: sourceRows,
    modernInsertions: insertions,
  })
  const source = '// Owned nearby selector prefix fixture\n',
    compiled = `module.exports={apiVersion:1,id:'${SCRIPT}',name:'Owned nearby prefix',realm:'server',entryPoints:{
    0(ctx){ctx.game.actions.toggleState(ctx.attachee);return {kind:'run-default'};},
    1(ctx){ctx.game.teleport(ctx.attachee,'${raw.map.id}',[161,319]);return {kind:'run-default'};}
  }};`
  const sha = (value: string) => createHash('sha256').update(value).digest('hex')
  await fs.writeFile(path.join(directory, 'prefix.ts'), source)
  await fs.writeFile(path.join(directory, 'prefix.cjs'), compiled)
  const manifestPath = path.join(directory, 'manifest.json')
  await fs.writeFile(
    manifestPath,
    JSON.stringify({
      apiVersion: 1,
      scripts: [
        {
          id: SCRIPT,
          realm: 'server',
          source: 'prefix.ts',
          compiled: 'prefix.cjs',
          sourceSha256: sha(source),
          sha256: sha(compiled),
        },
      ],
    }),
  )
  scripts = await api.Scripts.load({
    map: raw.map,
    player,
    dataPath: directory,
    manifestPath,
    bindings: null,
    descriptor: null,
    effects() {},
    // Genuine draft travel is sufficient for the stationary-pose refusal. This
    // owned fixture deliberately has no physical travel implementation.
    prepareTeleports() {
      throw Error('owned query-only travel cannot finalize')
    },
  })
  if (queryOnlyPcOff) {
    // Admit only draft probes for the actual controlled PC aliases. Keep the
    // genuine NPC writer and make any attempted physical PC apply an error.
    const prepareObjectWrites = scripts.engine.host.prepareObjectWrites
    scripts.engine.host.prepareObjectWrites = (writes: readonly { targetId: string; off: boolean }[]) => {
      if (!writes.some(write => write.targetId === '0' || write.targetId === player.sourcePath))
        return prepareObjectWrites(writes)
      assert.equal(
        writes.every(write => write.targetId === '0' || write.targetId === player.sourcePath),
        true,
      )
      assert.equal(raw.manager.entities.get('0') === player && player.map === raw.map, true)
      return {
        apply() {
          throw Error('owned query-only PC Off cannot apply')
        },
        rollback() {},
      }
    }
  }
  nearby = new api.Nearby({ manager: raw.manager, maps: raw.maps, player, references, ground, scripts })
  const invocation = { scriptId: SCRIPT, attacheeId: '0', playerId: '0' }
  return {
    ...raw,
    player,
    actors,
    scripts,
    references,
    ground,
    nearby,
    invocation,
    select(draft: ScriptTransactionDraft, selector = 8) {
      return nearby.select(selector, invocation, draft)
    },
    invoke(draft: ScriptTransactionDraft, actor: any, entryLine = 0) {
      draft.invoke({ scriptId: SCRIPT, entryLine, attacheeId: actor.sourcePath, playerId: '0' })
    },
  }
}
const ids = (rows: readonly any[]) => rows.map(row => row.id)

test('selectors8/9 query the genuine owned authority registry without weakening allocation or Find checks', async t => {
  const f = await fixture(
    t,
    [
      { id: 'nearby', location: [160, 318] },
      { id: 'off', location: [160, 318], flags: ['Off'] },
    ],
    false,
    true,
  )
  assert.equal(f.manager.entities instanceof Map, false)
  const before = f.ground.snapshot()
  const tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    assert.deepEqual(ids(f.select(draft)), ['nearby', '0'])
    assert.deepEqual(ids(f.select(draft, 9)), ['nearby', '0'])
    assert.equal(f.nearby.firstPcAround('nearby', draft)?.id, '0')
  })
  tx.rollback()
  assert.deepEqual(f.ground.snapshot(), before)
})

test('selectors8/9 preserve genuine per-sector Find head order, PC inclusion and native filters without NAME/distance sorting', async t => {
  const f = await fixture(t, [
      { id: 'far-first', location: [170, 318], name: 1 },
      { id: 'near-second', location: [160, 318] },
      { id: 'next-sector', location: [160, 320] },
      { id: 'outside-rectangle', location: [190, 319] },
      { id: 'off', location: [160, 318], flags: ['Off'] },
      { id: 'destroyed', location: [160, 318], flags: ['Destroyed'] },
      { id: 'held', location: [160, 318], flags: ['Inventory'] },
      { id: 'not-visible', location: [160, 318], flags: ['DontDraw', 'Invisible'] },
    ]),
    before = f.ground.snapshot()
  const tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    const expected = ['not-visible', 'near-second', 'far-first', '0', 'next-sector'],
      eight = f.select(draft),
      nine = f.select(draft, 9)
    assert.deepEqual(ids(eight), expected)
    assert.deepEqual(ids(nine), expected)
    assert.equal(Object.isFrozen(eight), true)
    assert.equal(
      eight.every((row: any) => Object.isFrozen(row) && Object.isFrozen(row.location)),
      true,
    )
    assert.equal(eight.find((row: any) => row.id === 'far-first').type, 'Npc')
    assert.equal(eight.find((row: any) => row.id === '0').type, 'Pc')
    assert.deepEqual(f.nearby.select(8, { ...f.invocation, attacheeId: null }, draft), [])
  })
  tx.rollback()
  assert.deepEqual(f.ground.snapshot(), before)
})
test('the first100 limit truncates the actual Find sequence and captures genuine leases rather than rendering metadata', async t => {
  const rows = Array.from({ length: 105 }, (_, index) => ({
      id: 'npc-' + index,
      location: [160, 318] as const,
      name: index % 2 ? 6634 : 0,
    })),
    f = await fixture(t, rows)
  const tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    assert.deepEqual(
      ids(f.select(draft)),
      rows
        .map(row => row.id)
        .reverse()
        .slice(0, 100),
    )
  })
  tx.rollback()
})
test('earlier genuine Off writes are visible in both directions and pending travel refuses without changing Find links', async t => {
  const f = await fixture(t, [
      { id: 'on', location: [160, 318] },
      { id: 'off', location: [160, 318], flags: ['Off'] },
    ]),
    before = f.ground.snapshot()
  const tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    f.invoke(draft, f.actors[0])
    f.invoke(draft, f.actors[1])
    assert.deepEqual(ids(f.select(draft)), ['off', '0'])
    assert.equal(f.actors[0].scriptOff, undefined)
    assert.equal(f.actors[1].scriptOff, undefined)
  })
  tx.rollback()
  assert.deepEqual(f.ground.snapshot(), before)
  assert.throws(
    () =>
      f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        f.invoke(draft, f.actors[0], 1)
        f.select(draft)
      }),
    /Stationary|pending travel|current pose/,
  )
  assert.deepEqual(f.ground.snapshot(), before)
})
test('foreign/revoked drafts, candidate-world reservations and retired allocations refuse; captured query methods bypass own shadows', async t => {
  const f = await fixture(t, [{ id: 'npc', location: [160, 318] }]),
    g = await fixture(t)
  assert.throws(
    () =>
      new api.Nearby({
        manager: f.manager,
        maps: f.maps,
        player: f.player,
        references: g.references,
        ground: g.ground,
        scripts: f.scripts,
      }),
    /foreign.*world/,
  )
  assert.throws(
    () => g.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => f.select(draft)),
    /active draft|engine/,
  )
  for (const field of ['preparingObjects', 'preparingBindings', 'preparingRegistry']) {
    // Owned guard test only: no claim of a complete generated/restore attempt.
    const previous = f.scripts[field]
    f.scripts[field] = new Map()
    try {
      assert.throws(
        () => f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => f.select(draft)),
        /prepared registry/,
      )
    } finally {
      f.scripts[field] = previous
    }
  }
  let retained: ScriptTransactionDraft
  const tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    retained = draft
    f.ground.queryFind = () => []
    f.references.handleFor = () => null
    f.scripts.assertCurrentQueryWorld = () => {
      throw Error('shadow must not run')
    }
    try {
      assert.deepEqual(ids(f.select(draft)), ['npc', '0'])
    } finally {
      Reflect.deleteProperty(f.ground, 'queryFind')
      Reflect.deleteProperty(f.references, 'handleFor')
      Reflect.deleteProperty(f.scripts, 'assertCurrentQueryWorld')
    }
  })
  tx.rollback()
  assert.throws(() => f.select(retained!), /active|expired/i)
  f.manager.removeEntity(f.actors[0])
  assert.throws(
    () => f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => f.select(draft)),
    /allocation|population|source|binding|membership|universe|lease/i,
  )
})

test('canonical PC and source-path aliases must agree, and pending travel under either alias refuses', async t => {
  const f = await fixture(t, [], true),
    before = f.ground.snapshot(),
    scriptBefore = f.scripts.snapshot()
  for (const alias of ['0', f.player.sourcePath]) {
    assert.throws(
      () =>
        f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          draft.invoke({ scriptId: SCRIPT, attacheeId: alias, playerId: '0' })
          f.select(draft)
        }),
      /PC source alias draft prefix differs/,
    )
    assert.deepEqual(f.scripts.snapshot(), scriptBefore)
    assert.deepEqual(f.ground.snapshot(), before)
    assert.throws(
      () =>
        f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          draft.invoke({ scriptId: SCRIPT, entryLine: 1, attacheeId: alias, playerId: '0' })
          f.select(draft)
        }),
      /Stationary|pending travel|current pose/,
    )
    assert.deepEqual(f.scripts.snapshot(), scriptBefore)
    assert.deepEqual(f.ground.snapshot(), before)
  }
  assert.throws(
    () =>
      f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        draft.invoke({ scriptId: SCRIPT, attacheeId: '0', playerId: '0' })
        draft.invoke({ scriptId: SCRIPT, attacheeId: f.player.sourcePath, playerId: '0' })
        assert.deepEqual(ids(f.select(draft)), [], 'matching candidate Off cells do not fabricate a visible PC')
        // Query-only scope: the existing physical Off writer intentionally admits
        // NPCs, so do not claim that this PC candidate can finalize or apply.
        throw Error('owned query-only abort')
      }),
    /owned query-only abort/,
  )
  assert.deepEqual(f.scripts.snapshot(), scriptBefore)
  assert.deepEqual(f.ground.snapshot(), before)
})

test('first-PC uses the uncapped type15 Find query even after more than100 NPCs', async t => {
  const rows = Array.from({ length: 105 }, (_, index) => ({ id: 'before-pc-' + index, location: [160, 318] as const })),
    f = await fixture(t, rows)
  const before = f.ground.snapshot(),
    tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      const capped = f.select(draft)
      assert.equal(capped.length, 100)
      assert.equal(
        capped.every((row: any) => row.type === 'Npc'),
        true,
      )
      const first = f.nearby.firstPcAround('0', draft)
      assert.equal(first.id, '0')
      assert.equal(first.type, 'Pc')
      assert.equal(Object.isFrozen(first), true)
      assert.equal(Object.isFrozen(first.location), true)
    })
  tx.rollback()
  assert.deepEqual(f.ground.snapshot(), before)
})

test('first-PC preserves sector/Find PC order and uses the explicit triggerer center rather than the attachee', async t => {
  const f = await fixture(t, [
    { id: 'pc-far-first', type: 'Pc', location: [170, 318], name: 1 },
    { id: 'npc-nearer', location: [160, 318] },
    { id: 'pc-next-sector', type: 'Pc', location: [160, 320] },
    { id: 'other-center', location: [160, 285] },
  ])
  const tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    assert.equal(
      f.nearby.firstPcAround('0', draft).id,
      'pc-far-first',
      'first Find PC wins over nearer controlled PC and later sector',
    )
    const invocation = { ...f.invocation, triggererId: 'other-center' }
    assert.equal(
      f.nearby.firstPcAround(invocation.triggererId, draft),
      null,
      'native Float center is supplied from triggerer',
    )
    assert.equal(
      f.nearby.select(8, invocation, draft).some((row: any) => row.id === '0'),
      true,
      'selector8 retains its attachee center',
    )
  })
  tx.rollback()
})

test('first-PC excludes native Off/Destroyed/Inventory but keeps invisible DontDraw PCs without NAME sorting', async t => {
  const f = await fixture(t, [
    { id: 'eligible-hidden-pc', type: 'Pc', location: [170, 318], flags: ['DontDraw', 'Invisible'], name: 1 },
    { id: 'off-pc', type: 'Pc', location: [160, 318], flags: ['Off'] },
    { id: 'destroyed-pc', type: 'Pc', location: [160, 318], flags: ['Destroyed'] },
    { id: 'held-pc', type: 'Pc', location: [160, 318], flags: ['Inventory'] },
    { id: 'head-npc', location: [160, 318] },
  ])
  const tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    const first = f.nearby.firstPcAround('0', draft)
    assert.equal(first.id, 'eligible-hidden-pc')
    assert.equal(first.type, 'Pc')
    assert.equal(f.actors[0].base.flags.has('DontDraw'), true)
    assert.equal(f.actors[0].base.flags.has('Invisible'), true)
  })
  tx.rollback()
})

test('first-PC keeps genuine PC alias candidate-Off and pending-travel fences without applying query-only writes', async t => {
  const f = await fixture(t, [], true),
    groundBefore = f.ground.snapshot(),
    scriptBefore = f.scripts.snapshot()
  for (const alias of ['0', f.player.sourcePath]) {
    assert.throws(
      () =>
        f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          draft.invoke({ scriptId: SCRIPT, attacheeId: alias, playerId: '0' })
          f.nearby.firstPcAround('0', draft)
        }),
      /PC source alias draft prefix differs/,
    )
    assert.throws(
      () =>
        f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          draft.invoke({ scriptId: SCRIPT, entryLine: 1, attacheeId: alias, playerId: '0' })
          f.nearby.firstPcAround('0', draft)
        }),
      /Stationary|pending travel|current pose/,
    )
    assert.deepEqual(f.scripts.snapshot(), scriptBefore)
    assert.deepEqual(f.ground.snapshot(), groundBefore)
  }
  assert.throws(
    () =>
      f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        draft.invoke({ scriptId: SCRIPT, attacheeId: '0', playerId: '0' })
        draft.invoke({ scriptId: SCRIPT, attacheeId: f.player.sourcePath, playerId: '0' })
        assert.equal(f.nearby.firstPcAround('0', draft), null, 'matching candidate Off makes the sole PC unavailable')
        throw Error('owned first-PC query-only abort')
      }),
    /owned first-PC query-only abort/,
  )
  assert.deepEqual(f.scripts.snapshot(), scriptBefore)
  assert.deepEqual(f.ground.snapshot(), groundBefore)
})

test('first-PC refuses null/missing centers, foreign/revoked/pending worlds, retired allocations and unacquired Find coverage', async t => {
  const f = await fixture(t, [{ id: 'edge-center', location: [190, 319] }]),
    g = await fixture(t)
  for (const center of [null, undefined, 'absent-center']) {
    assert.throws(
      () => f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => f.nearby.firstPcAround(center, draft)),
      /non-NULL center|no current allocation/,
    )
  }
  assert.throws(
    () => g.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => f.nearby.firstPcAround('0', draft)),
    /active draft|engine/,
  )
  for (const field of ['preparingObjects', 'preparingBindings', 'preparingRegistry']) {
    const previous = f.scripts[field]
    f.scripts[field] = new Map()
    try {
      assert.throws(
        () => f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => f.nearby.firstPcAround('0', draft)),
        /prepared registry/,
      )
    } finally {
      f.scripts[field] = previous
    }
  }
  assert.throws(
    () =>
      f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => f.nearby.firstPcAround('edge-center', draft)),
    /complete already-loaded source coverage/,
  )
  let retained!: ScriptTransactionDraft
  const tx = f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => {
    retained = draft
    assert.equal(f.nearby.firstPcAround('0', draft).id, '0')
  })
  tx.rollback()
  assert.throws(() => f.nearby.firstPcAround('0', retained), /active|expired/i)
  f.manager.removeEntity(f.actors[0])
  assert.throws(
    () => f.scripts.engine.prepareDraft((draft: ScriptTransactionDraft) => f.nearby.firstPcAround('0', draft)),
    /allocation|population|source|binding|membership|universe|lease/i,
  )
})

export type {}
