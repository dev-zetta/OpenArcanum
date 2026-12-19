// SPDX-License-Identifier: GPL-3.0-or-later
// Owned SEC bytes, source intake, Manager allocations and real script engine.
import type {
  ScriptDefinition,
  ServerHandler,
  ScriptPresentation,
  ScriptTransactionDraft,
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
  TILE = [133, 259] as const
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalGroundSources';
    export * from './server/authority/OriginalGroundReferences'; export * from './server/authority/OriginalTileScriptContent';
    export {default as TileScripts} from './server/authority/AuthorityTileScripts';
    export {default as Scripts} from './server/authority/AuthorityScripts'; export {default as Manager} from './shared/entity/Manager';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-tile-scripts.ts',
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
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const script = (handler: ServerHandler, fields: Partial<ScriptDefinition> = {}): ScriptDefinition =>
  ({
    id: 'arcanum:100',
    name: 'Owned byte-backed tile',
    realm: 'server',
    entryPoints: { 0: handler },
    ...fields,
  }) as ScriptDefinition
interface DisposalCell {
  current: { service: any; scripts: AuthorityScripts; references: any; manager: any } | null
}
// TestContext retains registered hooks. The hook must release its sole owned
// cell rather than keeping every completed fixture's lexical world alive.
function fixtureDisposer(cell: DisposalCell): () => void {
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
  options: { version?: 1 | 2 | 3; scriptId?: number; scriptFlags?: number } = {},
) {
  const original = sourceFixture.createOriginalTileScriptsFixture({
    version: options.version ?? 2,
    tileScripts: [
      {
        nodeFlags: 1,
        location: 5 * 64 + 3,
        flags: 0x80000005,
        counters: 0x44332211,
        scriptId: options.scriptId ?? 100,
        next: 0,
      },
      { nodeFlags: 0, location: 0, flags: 0, counters: 0, scriptId: 0, next: 0 },
    ],
    sectorScript: { flags: 0, counters: 0, scriptId: 0 },
  })
  const files = original.dataFiles,
    root = path.resolve(__dirname, '../../..'),
    events = new EventEmitter()
  for (const file of ['Prototypes/Pc/900001.json', '16086.json', 'Prototypes/Npc/900008.json']) {
    files.set(file, await fs.readFile(path.join(root, 'examples/inventory-workshop/data', file)))
  }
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
  const maps = new Map([[MAP, map]])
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
  )
  const content = api.captureOriginalTileScriptContent(sources)
  // This additional owned actor is intentionally outside the immutable source
  // baseline, like a later admitted birth; no original NPC is fabricated.
  const npc = await manager.newEntity('owned-npc', { Base: { prototype: 900008, location: [...TILE] } })
  npc.sourcePath = 'owned-npc.json'
  npc.map = map
  const catalog = new Map<string, ScriptDefinition>([
    ['arcanum:100', script(handler, { scriptFlags: options.scriptFlags })],
    ['arcanum:later', script(() => ({ kind: 'run-default' }), { id: 'arcanum:later' })],
  ])
  const effects: ScriptPresentation[] = []
  // Reflect.construct accesses the real private constructor without changing
  // production visibility or substituting a structural ScriptEngine adapter.
  const scripts = Reflect.construct(api.Scripts, [
    map,
    player,
    { contentIdentity: 'owned-authority-tile-scripts-v1', resolve: (id: string) => catalog.get(id) },
    undefined,
    (effect: ScriptPresentation) => effects.push(effect),
  ]) as AuthorityScripts
  const args = { content, sources, references, maps, manager, scripts, player },
    service = new api.TileScripts(args)
  const dispose = fixtureDisposer({ current: { service, scripts, references, manager } })
  t.after(dispose)
  return {
    original,
    files,
    manager,
    map,
    maps,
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
    use: (actor = player, point: readonly [number, number] = TILE) => service.prepareUse(actor, MAP, point),
  }
}

test('nested tile effects and dirty markers commit and undo with their parent host transaction', async t => {
  const f = await fixture(t, ctx => {
      ctx.shared.flag(8).value = 1
      ctx.attachment.counter(0).value = 90
      return { kind: 'skip-default' }
    }),
    before = JSON.stringify(f.scripts.engine.snapshot())
  let parent = 0
  const tx = f.scripts.engine.prepareHostDraft(draft => {
    assert.equal(f.service.stageUse(f.npc, MAP, TILE, draft), true)
    draft.enlist({
      apply() {
        parent = 1
      },
      rollback() {
        parent = 0
      },
    })
  })
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
  assert.equal(parent, 0)
  tx.commit()
  assert.equal(parent, 1)
  assert.equal(f.scripts.engine.snapshot().shared.flags['arcanum:8'], 1)
  assert.equal(f.service.snapshot().modifiedTiles.length, 1)
  tx.preflightRollback()
  tx.rollback()
  assert.equal(parent, 0)
  assert.equal(JSON.stringify(f.scripts.engine.snapshot()), before)
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
})

test('multiple nested tile invocations share one dirty-marker candidate and fresh copied headers', async t => {
  const counters: number[] = [],
    f = await fixture(t, ctx => {
      counters.push(ctx.attachment.counter(0).value)
      ctx.attachment.counter(0).value = 99
      ctx.shared.variable(9).value++
      return { kind: 'run-default' }
    })
  const tx = f.scripts.engine.prepareHostDraft(draft => {
    f.service.stageUse(f.npc, MAP, TILE, draft)
    f.service.stageUse(f.player, MAP, TILE, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(counters, [17, 17])
  assert.equal(f.scripts.engine.snapshot().shared.variables['arcanum:9'], 2)
  assert.equal(f.service.snapshot().modifiedTiles.length, 1)
  assert.equal(f.content.lookup(MAP, TILE).script.counters, 0x44332211)
  assert.equal(Object.keys(f.scripts.engine.snapshot().attachments).length, 0)
})

test('late parent failure rolls back nested tile globals and dirty markers together', async t => {
  const f = await fixture(t, ctx => {
      ctx.shared.flag(8).value = 1
      ctx.attachment.remove()
      return { kind: 'run-default' }
    }),
    before = JSON.stringify(f.scripts.engine.snapshot())
  const tx = f.scripts.engine.prepareHostDraft(draft => {
    f.service.stageUse(f.npc, MAP, TILE, draft)
    draft.enlist({
      apply() {
        throw Error('late parent tile fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late parent tile fault/)
  assert.equal(JSON.stringify(f.scripts.engine.snapshot()), before)
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
})

test('caught nested tile script faults poison the parent and leave no shared effects or dirty markers', async t => {
  const f = await fixture(t, ctx => {
      ctx.shared.flag(8).value = 1
      throw Error('owned nested tile fault')
    }),
    before = JSON.stringify(f.scripts.engine.snapshot())
  assert.throws(
    () =>
      f.scripts.engine.prepareHostDraft(draft => {
        assert.throws(() => f.service.stageUse(f.npc, MAP, TILE, draft), /owned nested tile fault/)
      }),
    /owned nested tile fault/,
  )
  assert.equal(JSON.stringify(f.scripts.engine.snapshot()), before)
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
})

test('native tile captures reject foreign drafts and forged Native owners before supplied callbacks', async t => {
  let calls = 0
  const f = await fixture(t, () => {
      calls++
      return { kind: 'run-default' }
    }),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('supplier')
        },
        getPrototypeOf() {
          calls++
          throw Error('supplier')
        },
      },
    )
  assert.throws(() => f.service.captureNativeUse(supplier, MAP, TILE, {}))
  assert.equal(calls, 0)
  let captured: any
  assert.throws(
    () =>
      f.scripts.engine.prepareHostDraft(draft => {
        captured = f.service.captureNativeUse(f.npc, MAP, TILE, draft)
        assert.throws(() => captured.invoke(supplier, supplier, supplier), /private|brand|member|receiver|Native/i)
      }),
    /private|brand|member|receiver|Native/i,
  )
  captured.dispose()
  assert.throws(() => captured.assert(), /disposed/)
  assert.equal(calls, 0)
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
})

test('native tile object views require the genuine Native crossing before a caller body can run', async t => {
  let calls = 0
  const f = await fixture(t),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('supplier')
        },
        getPrototypeOf() {
          calls++
          throw Error('supplier')
        },
      },
    )
  const tx = f.scripts.engine.prepareHostDraft(draft => {
    assert.throws(
      () =>
        api.Scripts.prototype.withNativeTileUse.call(f.scripts, supplier, supplier, supplier, draft, () => {
          calls++
        }),
      /private|brand|member|receiver|Native/i,
    )
  })
  tx.rollback()
  assert.equal(calls, 0)
})

test('a successful copied tile call restores its parent diagnostic scope while callee faults retain original rows', async t => {
  const f = await fixture(t, ctx => {
      ctx.at(77, 'ownedTileRow')
      return { kind: 'run-default' }
    }),
    parent = { scriptId: 'engine:tile-parent', line: 9, operation: 'after-tile' }
  assert.throws(
    () =>
      f.scripts.engine.prepareHostDraft(draft => {
        f.service.stageUse(f.npc, MAP, TILE, draft)
        draft.guard(() => {
          throw Error('parent after tile')
        })
      }, parent),
    (error: any) =>
      error.source?.scriptId === parent.scriptId && error.source.line === 9 && error.source.operation === 'after-tile',
  )
  const failing = await fixture(t, ctx => {
    ctx.at(78, 'ownedTileFault')
    throw Error('callee tile fault')
  })
  assert.throws(
    () =>
      failing.scripts.engine.prepareHostDraft(draft => {
        failing.service.stageUse(failing.npc, MAP, TILE, draft)
      }, parent),
    (error: any) =>
      error.source?.scriptId === 'arcanum:100' &&
      error.source.line === 78 &&
      error.source.operation === 'ownedTileFault',
  )
})

test('real source profiles execute Pc and Npc tile Use with raw header bytes and null attachee/extra', async t => {
  for (const version of [1, 2, 3] as const) {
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
          return { kind: 'run-default' }
        },
        { version },
      )
    const pc = f.use()!,
      npc = f.service.prepareUse(f.npc, MAP, TILE)!
    pc.commit()
    npc.rollback()
    const second = f.service.prepareUse(f.npc, MAP, TILE)!
    second.commit()
    assert.equal(seen[0], '0|true|true||1|17|34|51|68')
    assert.equal(seen[1], 'owned-npc.json|true|true||1|17|34|51|68')
    assert.equal(f.service.snapshot().modifiedTiles.length, 0)
    assert.equal(Object.keys(f.scripts.engine.snapshot().attachments).length, 0)
    f.dispose()
    await new Promise<void>(resolve => setImmediate(resolve))
  }
})

test('tile-local flag counter remove and replacement changes are discarded while the original tile is marked dirty', async t => {
  const seen: number[] = [],
    f = await fixture(t, ctx => {
      seen.push(ctx.attachment.counter(0).value)
      ctx.attachment.counter(0).value = 99
      ctx.attachment.flag(31).value = 0
      ctx.attachment.replace('arcanum:later')
      return { kind: 'run-default' }
    })
  for (let count = 0; count < 2; count++) {
    const tx = f.use()!
    tx.commit()
    tx.flushEffects()
  }
  assert.equal(seen.join(','), '17,17')
  assert.equal(f.service.snapshot().modifiedTiles.length, 1)
  assert.equal(f.content.lookup(MAP, TILE).script.scriptId, 100)
  assert.equal(f.content.lookup(MAP, TILE).script.flags, 0x80000005)
  assert.equal(f.content.lookup(MAP, TILE).script.counters, 0x44332211)
  assert.equal(Object.keys(f.scripts.engine.snapshot().attachments).length, 0)
})

test('final header equality avoids dirtying and SkipDefault never vetoes the preceding movement', async t => {
  const f = await fixture(t, ctx => {
    ctx.attachment.counter(0).value = 90
    ctx.attachment.counter(0).value = 17
    ctx.attachment.flag(31).value = 0
    ctx.attachment.flag(31).value = 1
    ctx.shared.flag(1).value = 1
    return { kind: 'skip-default' }
  })
  const tx = f.use()!
  assert.equal(tx.runDefault, true)
  tx.commit()
  assert.equal(f.scripts.engine.snapshot().shared.flags['arcanum:1'], 1)
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
})

test('native automatic removal dirties a tile while its source header remains active on the next call', async t => {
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
  f.use()!.commit()
  assert.equal(calls, 2)
  assert.equal(f.service.snapshot().modifiedTiles.length, 1)
  assert.equal(f.content.lookup(MAP, TILE).script.scriptId, 100)
})

test('same and fresh world tile checkpoints restore dirty markers without importing invocation-local headers', async t => {
  const handler: ServerHandler = ctx => {
    ctx.attachment.remove()
    return { kind: 'run-default' }
  }
  const f = await fixture(t, handler),
    before = f.service.snapshot()
  f.use()!.commit()
  const saved = f.service.snapshot()
  const rewind = f.service.prepareRestore(before)
  rewind.apply()
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
  rewind.rollback()
  assert.equal(f.service.snapshot().modifiedTiles.length, 1)
  const fresh = await fixture(t, handler),
    restore = fresh.service.prepareRestore(saved)
  restore.apply()
  assert.equal(fresh.service.snapshot().identity, saved.identity)
  assert.equal(fresh.service.snapshot().modifiedTiles.length, 1)
  fresh.use()!.commit()
  assert.equal(fresh.content.lookup(MAP, TILE).script.scriptId, 100)
  assert.equal(Object.isFrozen(saved), true)
  assert.equal(Object.isFrozen(saved.modifiedTiles), true)
  assert.equal(Object.isFrozen(saved.modifiedTiles[0].location), true)
})

test('tile checkpoint admission rejects incompatible identity malformed coverage nil and duplicate source rows', async t => {
  const f = await fixture(t),
    saved = f.service.snapshot()
  for (const candidate of [
    { ...saved, identity: '0'.repeat(64) },
    { ...saved, version: 2 },
    { ...saved, extra: true },
    { ...saved, modifiedTiles: [{ mapId: MAP, location: [192, 319] }] },
    { ...saved, modifiedTiles: [{ mapId: MAP, location: [128, 256] }] },
    {
      ...saved,
      modifiedTiles: [
        { mapId: MAP, location: TILE },
        { mapId: MAP, location: TILE },
      ],
    },
    { ...saved, modifiedTiles: [{ mapId: MAP, location: [133] }] },
  ]) {
    assert.throws(() => f.service.prepareRestore(candidate))
    assert.equal(f.service.snapshot().modifiedTiles.length, 0)
  }
})

test('a script fault discards shared RNG timer presentation and tile dirty effects together', async t => {
  const f = await fixture(t, ctx => {
      ctx.shared.variable(2).value = 12
      ctx.game.random(1, 100)
      ctx.game.schedule('arcanum:later', 1)
      ctx.attachment.counter(0).value++
      ctx.ui.message('pending tile message')
      throw Error('owned tile failure')
    }),
    before = f.scripts.engine.snapshot()
  assert.throws(() => f.use(), /owned tile failure/)
  const after = f.scripts.engine.snapshot()
  assert.equal(after.rng, before.rng)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, 0)
  assert.equal(after.shared.variables['arcanum:2'], undefined)
  assert.equal(f.effects.length, 0)
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
})

test('late actor allocation replacement rejects commit and keeps all pending shared effects and dirty marker private', async t => {
  const f = await fixture(t, ctx => {
    ctx.shared.flag(3).value = 1
    ctx.attachment.remove()
    ctx.ui.message('private')
    return { kind: 'run-default' }
  })
  const before = f.scripts.engine.snapshot(),
    tx = f.use()!,
    id = f.player.id,
    source = f.player.sourcePath,
    oldBase = f.player.base,
    lease = f.manager.captureEntityAllocation(f.player)
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity(id, JSON.parse(f.files.get('16086.json')!.toString()))
  replacement.sourcePath = source
  replacement.map = f.map
  assert.equal(replacement === f.player, true, 'exercise the real LIFO Entity allocation reuse')
  Reflect.set(replacement, 'base', oldBase)
  assert.equal(
    replacement.base === oldBase,
    true,
    'restore old aliases so pointer/scalar guards alone cannot distinguish this allocation',
  )
  assert.equal(lease.isCurrent(), false)
  assert.throws(() => tx.commit(), /superseded|allocation|unavailable/)
  assert.equal(f.scripts.engine.snapshot().rng, before.rng)
  assert.equal(f.scripts.engine.snapshot().shared.flags['arcanum:3'], undefined)
  assert.throws(() => f.service.snapshot(), /controlled player allocation was superseded/)
  assert.equal(f.effects.length, 0)
})

test('late default participant failure rolls back the already-applied tile dirty marker RNG and timer together', async t => {
  const f = await fixture(t, ctx => {
      ctx.shared.variable(8).value = 99
      ctx.game.random(1, 100)
      ctx.game.schedule('arcanum:later', 2)
      ctx.attachment.remove()
      ctx.ui.message('late default pending')
      ctx.game.call('arcanum:speaker', 0, { attacheeId: 'owned-npc.json' })
      return { kind: 'run-default' }
    }),
    before = f.scripts.engine.snapshot()
  let ownedDefault = 0,
    markerAppliedBeforeFailure = false
  f.catalog.set(
    'arcanum:speaker',
    script(
      ctx => {
        ctx.game.startDialogue(0)
        return { kind: 'run-default' }
      },
      { id: 'arcanum:speaker' },
    ),
  )
  f.scripts.engine.host.prepareDialogues = requests => {
    assert.equal(requests.length, 1)
    assert.equal(requests[0]!.npcId, 'owned-npc.json')
    assert.equal(requests[0]!.playerId, '0')
    // The real ScriptEngine appends this supported participant after the tile
    // marker. It does not enlist from its already-revoked finalization hook.
    return {
      apply() {
        assert.equal(f.service.snapshot().modifiedTiles.length, 1)
        markerAppliedBeforeFailure = true
        ownedDefault = 1
        throw Error('owned default after tile marker')
      },
      rollback() {
        ownedDefault = 0
      },
    }
  }
  const tx = f.use()!
  assert.throws(() => tx.commit(), /owned default after tile marker/)
  assert.equal(markerAppliedBeforeFailure, true)
  assert.equal(ownedDefault, 0)
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
  assert.equal(f.scripts.engine.snapshot().rng, before.rng)
  assert.equal(f.scripts.engine.snapshot().nextCall, before.nextCall)
  assert.equal(f.scripts.engine.snapshot().scheduled.length, 0)
  assert.equal(f.scripts.engine.snapshot().shared.variables['arcanum:8'], undefined)
  assert.equal(f.effects.length, 0)
})

test('explicit unpublished transaction rewind restores both tile markers and script state', async t => {
  const f = await fixture(t, ctx => {
    ctx.shared.variable(9).value = 77
    ctx.attachment.remove()
    ctx.ui.message('reversible')
    return { kind: 'run-default' }
  })
  const tx = f.use()!
  tx.commit()
  assert.equal(f.service.snapshot().modifiedTiles.length, 1)
  assert.equal(f.scripts.engine.snapshot().shared.variables['arcanum:9'], 77)
  tx.preflightRollback()
  tx.rollback()
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
  assert.equal(f.scripts.engine.snapshot().shared.variables['arcanum:9'], undefined)
  assert.equal(f.effects.length, 0)
})

test('late actor map escape is rejected before shared or tile state applies', async t => {
  const f = await fixture(t, ctx => {
      ctx.shared.flag(13).value = 1
      ctx.attachment.remove()
      return { kind: 'run-default' }
    }),
    tx = f.use()!
  const previous = f.player.map
  f.player.map = { id: 'foreign', entityManager: f.manager }
  assert.throws(() => tx.commit(), /superseded|world/)
  assert.throws(() => f.service.snapshot(), /world/)
  f.player.map = previous
  assert.equal(f.service.snapshot().modifiedTiles.length, 0)
  assert.equal(f.scripts.engine.snapshot().shared.flags['arcanum:13'], undefined)
})

test('prepared tile restore rejects a foreign current player world before applying private state', async t => {
  const f = await fixture(t, ctx => {
      ctx.attachment.remove()
      return { kind: 'run-default' }
    }),
    empty = f.service.snapshot()
  f.use()!.commit()
  const restore = f.service.prepareRestore(empty),
    previous = f.player.map
  f.player.map = { id: 'foreign', entityManager: f.manager }
  assert.throws(() => restore.apply(), /world/)
  f.player.map = previous
  assert.equal(f.service.snapshot().modifiedTiles.length, 1)
})

test('prepared tile restore cannot outlive its bound script service', async t => {
  const f = await fixture(t),
    restore = f.service.prepareRestore(f.service.snapshot())
  f.scripts.dispose()
  assert.throws(() => restore.apply(), /Script service.*world/)
  assert.throws(() => f.service.snapshot(), /Script service.*world/)
})

test('tile service disposal and stale restore preflight reject pending participants without applying markers', async t => {
  const f = await fixture(t, ctx => {
    ctx.attachment.remove()
    return { kind: 'run-default' }
  })
  const stale = f.service.prepareRestore(f.service.snapshot()),
    tx = f.use()!
  tx.commit()
  assert.throws(() => stale.apply(), /superseded/)
  const pending = f.use()!
  f.service.dispose()
  assert.throws(() => pending.commit(), /disposed/)
  assert.throws(() => f.service.snapshot(), /disposed/)
  assert.throws(() => f.use(), /disposed/)
  assert.equal(f.effects.length, 0)
})

test('zero IDs and absent tiles do not dispatch while negative missing modules and missing declared coverage fault', async t => {
  for (const scriptId of [0, -7, 101]) {
    let calls = 0
    const f = await fixture(
      t,
      () => {
        calls++
      },
      { scriptId },
    )
    if (scriptId === 0) assert.equal(f.use(), null)
    else assert.throws(() => f.use(), scriptId < 0 ? /negative script -7/ : /unavailable/)
    assert.equal(f.service.prepareUse(f.player, 'Not declared', TILE), null)
    assert.equal(f.use(f.player, [134, 259]), null)
    assert.throws(() => f.use(f.player, [192, 319]), /outside admitted SEC coverage/)
    assert.equal(calls, 0)
    assert.equal(f.service.snapshot().modifiedTiles.length, 0)
  }
})

test('captured tile location is independent of the actor pose after a preceding PC jump', async t => {
  let calls = 0
  const f = await fixture(t, ctx => {
    calls++
    assert.equal(ctx.triggerer!.location!.join(','), '4,4')
    return { kind: 'run-default' }
  })
  f.use()!.commit()
  assert.equal(calls, 1)
  assert.equal(f.player.base.location.x, 4)
  assert.equal(f.player.base.location.y, 4)
})

test('independent equivalent worlds cannot exchange tile content script service or source baseline bindings', async t => {
  const a = await fixture(t),
    b = await fixture(t)
  assert.equal(a.content.identity, b.content.identity)
  for (const args of [
    { ...a.args, content: b.content },
    { ...a.args, scripts: b.scripts },
    { ...a.args, references: b.references },
    { ...a.args, player: b.player },
    { ...a.args, manager: b.manager },
  ])
    assert.throws(() => new api.TileScripts(args))
  assert.equal(a.service.snapshot().modifiedTiles.length, 0)
  assert.equal(b.service.snapshot().modifiedTiles.length, 0)
})

test('a pending NPC tile call rejects controlled-PC pooled reuse even while the NPC allocation stays current', async t => {
  const f = await fixture(t, ctx => {
      assert.equal(ctx.triggerer!.id, 'owned-npc.json')
      ctx.player.variable(14).value = 44
      ctx.shared.flag(14).value = 1
      ctx.attachment.remove()
      ctx.ui.message('expired player audience')
      return { kind: 'run-default' }
    }),
    npcLease = f.manager.captureEntityAllocation(f.npc),
    playerLease = f.manager.captureEntityAllocation(f.player)
  const tx = f.service.prepareUse(f.npc, MAP, TILE)!,
    id = f.player.id,
    source = f.player.sourcePath,
    base = f.player.base
  f.manager.removeEntity(f.player)
  const replacement = await f.manager.newEntity(id, JSON.parse(f.files.get('16086.json')!.toString()))
  replacement.sourcePath = source
  replacement.map = f.map
  Reflect.set(replacement, 'base', base)
  assert.equal(replacement === f.player, true, 'real pool reuses the exact controlled-PC object')
  assert.equal(
    replacement.base === base,
    true,
    'the earlier component alias and ordinary source identities are restored',
  )
  assert.equal(npcLease.isCurrent(), true)
  assert.equal(playerLease.isCurrent(), false)
  assert.throws(() => tx.commit(), /allocation|player|superseded|disposed/i)
  assert.equal(f.scripts.engine.snapshot().players['0']?.variables['arcanum:14'], undefined)
  assert.equal(f.scripts.engine.snapshot().shared.flags['arcanum:14'], undefined)
  assert.equal(f.effects.length, 0)
  assert.throws(() => f.service.snapshot(), /allocation|player|superseded|disposed/i)
})

test('postcommit tile presentation failure preserves the dirty marker and effects exactly once', async t => {
  const f = await fixture(t, ctx => {
    ctx.shared.variable(20).value++
    ctx.attachment.remove()
    ctx.ui.message('owned failed delivery')
    return { kind: 'run-default' }
  })
  let reports = 0
  f.scripts.engine.host.emitPresentation = () => {
    throw Error('owned presentation failure')
  }
  f.scripts.engine.host.reportPublicationError = error => {
    assert.equal(error.code, 'PUBLICATION_FAILED')
    reports++
  }
  const tx = f.use()!
  tx.commit()
  tx.flushEffects()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 1)
  assert.equal(reports, 1)
  assert.equal(f.service.snapshot().modifiedTiles.length, 1)
  assert.equal(f.scripts.engine.snapshot().shared.variables['arcanum:20'], 1)
  assert.throws(() => tx.commit(), /no longer current/)
  assert.throws(() => tx.rollback(), /Published script effects/)
  assert.equal(f.scripts.engine.snapshot().shared.variables['arcanum:20'], 1)
  assert.equal(f.content.lookup(MAP, TILE).script.scriptId, 100)
})

test('Native empty tile admission reads actual covered zero headers without invoking scripts or changing persistent state', async t => {
  let invoked = 0
  const f = await fixture(
      t,
      () => {
        invoked++
        return { kind: 'run-default' }
      },
      { scriptId: 0 },
    ),
    before = JSON.stringify(f.scripts.engine.snapshot()),
    tiles = JSON.stringify(f.service.snapshot())
  for (const actor of [f.player, f.npc])
    for (const at of [TILE, [134, 259] as const])
      assert.equal(f.service.assertNativeUseAbsent(actor, MAP, at), undefined)
  assert.equal(invoked, 0)
  assert.equal(JSON.stringify(f.scripts.engine.snapshot()), before)
  assert.equal(JSON.stringify(f.service.snapshot()), tiles)
})
test('Native empty tile admission refuses real scripts absent coverage and foreign or retired actor worlds', async t => {
  const f = await fixture(t)
  assert.throws(() => f.service.assertNativeUseAbsent(f.npc, MAP, TILE), /actual nested SCR/)
  assert.throws(() => f.service.assertNativeUseAbsent(f.npc, MAP, [9999, 9999]), /outside admitted SEC/)
  assert.throws(() => f.service.assertNativeUseAbsent(f.npc, 'foreign', TILE), /outside the active world/)
  const old = f.npc.map
  f.npc.map = { id: MAP, entityManager: f.manager }
  assert.throws(() => f.service.assertNativeUseAbsent(f.npc, MAP, [134, 259]), /outside the active world/)
  f.npc.map = old
  f.manager.removeEntity(f.npc)
  assert.throws(() => f.service.assertNativeUseAbsent(f.npc, MAP, [134, 259]), /allocation|registered|entity/i)
})
test('Native empty tile admission rechecks the actual service lifetime on every review', async t => {
  const f = await fixture(t, () => ({ kind: 'run-default' }), { scriptId: 0 })
  f.service.assertNativeUseAbsent(f.npc, MAP, TILE)
  f.service.dispose()
  assert.throws(() => f.service.assertNativeUseAbsent(f.npc, MAP, TILE), /disposed/)
})
