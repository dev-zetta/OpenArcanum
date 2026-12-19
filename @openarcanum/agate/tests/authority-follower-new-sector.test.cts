// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored definitions with real Manager allocations, physical
// AuthorityScripts attachments and PartyMembership. No retail/world-pool claim.
import type {
  ScriptDefinition,
  ServerHandler,
  ScriptPresentation,
  JsonObject,
} from '../dist-types/shared/scripting/ScriptApi'
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type { PartyOperation } from '../dist-types/server/authority/PartyMembership'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as Followers} from './server/authority/AuthorityFollowerNewSector';
    export {default as Scripts} from './server/authority/AuthorityScripts'; export {default as Party} from './server/authority/PartyMembership';
    export {default as Manager} from './shared/entity/Manager'; export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-authority-follower-new-sector.ts',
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
const source = (index: number) => `owned-follower-${index}.json`
const scriptId = (index: number) => `owned:member${index}`
const script = (id: string, handler: ServerHandler, fields: Partial<ScriptDefinition> = {}): ScriptDefinition =>
  ({
    id,
    name: 'Owned NewSector follower',
    realm: 'server',
    entryPoints: { 0: handler },
    ...fields,
  }) as ScriptDefinition
interface FixtureResources {
  service: { dispose(): void }
  scripts: { dispose(): void }
  manager: { entities: ReadonlyMap<string, unknown>; removeEntity(entity: unknown): void }
}
// Keep completed test hooks independent of fixture()'s captured world graph.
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
        for (const entity of [...resources.manager.entities.values()]) resources.manager.removeEntity(entity)
      }
    }
  }
}
async function fixture(
  t: import('node:test').TestContext,
  handler: ServerHandler = () => ({ kind: 'run-default' }),
  options: {
    count?: number
    joined?: readonly number[]
    nil?: readonly number[]
    commonScript?: boolean
    definition?: Partial<ScriptDefinition>
  } = {},
) {
  const root = path.resolve(__dirname, '../../..'),
    files = new Map<string, Buffer>(),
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
  await manager.loadPrototype('900001', 'Prototypes/Pc/900001.json')
  await manager.loadPrototype('900008', 'Prototypes/Npc/900008.json')
  const world = { events },
    engine = { events }
  const map: any = { id: 'owned-first', entityManager: manager, world, engine }
  const destination: any = { id: 'owned-second', entityManager: manager, world, engine }
  const maps = new Map([
    [map.id as string, map],
    [destination.id as string, destination],
  ])
  api.bindAuthorityWorld(maps, map)
  const player = await manager.newEntity('0', JSON.parse(files.get('16086.json')!.toString()))
  player.sourcePath = '16086.json'
  player.map = map
  const npcs: any[] = []
  for (let index = 0; index < (options.count ?? 3); index++) {
    const npc = await manager.newEntity(`npc-${index}`, { Base: { prototype: 900008, location: [index + 1, 1] } })
    npc.sourcePath = source(index)
    npc.map = map
    npcs.push(npc)
  }
  const catalog = new Map<string, ScriptDefinition>()
  for (let index = 0; index < npcs.length; index++) {
    const id = options.commonScript ? 'owned:common' : scriptId(index)
    catalog.set(id, script(id, handler, options.definition))
  }
  const effects: ScriptPresentation[] = []
  const scripts = Reflect.construct(api.Scripts, [
    map,
    player,
    { contentIdentity: 'owned-authority-follower-new-sector-v1', resolve: (id: string) => catalog.get(id) },
    undefined,
    (effect: ScriptPresentation) => effects.push(effect),
  ]) as AuthorityScripts
  for (let index = 0; index < npcs.length; index++) {
    const id = options.nil?.includes(index) ? null : options.commonScript ? 'owned:common' : scriptId(index)
    const binding = { scriptId: id, flags: 0x80000001, counters: [17, 34, 51, 68] }
    scripts.bindings.set(source(index), new Map([[27, binding]]))
    if (id) scripts.engine.registerAttachment(`${source(index)}#27`, { ...binding, scriptId: id })
  }
  const party = new api.Party([
    { id: player.id, type: 'Pc' },
    ...npcs.map(npc => ({ id: npc.sourcePath, type: 'Npc' })),
  ])
  const changeParty = (operations: readonly PartyOperation[]) => {
    const pending = party.prepareBatch(operations)
    if (pending.code) throw new Error(`Owned party fixture rejected: ${pending.code}`)
    pending.apply()
  }
  changeParty(
    (options.joined ?? npcs.map((_, index) => index)).map(index => ({
      kind: 'join',
      npcId: source(index),
      leaderId: player.id,
      mode: 'force',
    })),
  )
  const args = { party, maps, manager, scripts, player },
    service = new api.Followers(args)
  const dispatch = () =>
    service.dispatch((transaction: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
      transaction.commit()
      transaction.flushEffects()
    })
  const dispose = fixtureDisposer({ current: { service, scripts, manager } })
  t.after(dispose)
  return {
    files,
    manager,
    map,
    destination,
    maps,
    player,
    npcs,
    catalog,
    effects,
    scripts,
    party,
    service,
    args,
    changeParty,
    dispatch,
    dispose,
  }
}
const variable = (f: Awaited<ReturnType<typeof fixture>>, id: number) =>
  f.scripts.engine.snapshot().shared.variables[`owned:${id}`]
const binding = (f: Awaited<ReturnType<typeof fixture>>, index: number) =>
  f.scripts.engine.peekBinding(`${source(index)}#27`)!

test('NewSector uses dense direct order with PC triggerer NPC attachee null extra and ignores every SkipDefault', async t => {
  const seen: string[] = [],
    f = await fixture(
      t,
      ctx => {
        seen.push(
          [
            ctx.triggerer!.id,
            ctx.attachee!.id,
            ctx.extra === null,
            ctx.playerObject!.id,
            ctx.attachment.id,
            ctx.attachment.counter(0).value,
            ctx.attachment.flag(31).value,
          ].join('|'),
        )
        return { kind: 'skip-default' }
      },
      { joined: [2, 0, 1] },
    )
  assert.equal(f.dispatch(), 3)
  assert.equal(seen.join(','), [2, 0, 1].map(index => `0|${source(index)}|true|0|${source(index)}#27|17|1`).join(','))
  assert.equal(Object.keys(f.scripts.engine.snapshot().attachments).length, 3)
})

test('more than sixteen callbacks use fresh invocation locals and retain each physical header independently', async t => {
  const seen: string[] = [],
    f = await fixture(
      t,
      ctx => {
        seen.push(`${ctx.attachee!.id}:${ctx.localNumber(0).value}:${ctx.localObject(0).value === null}`)
        ctx.localNumber(0).value = 99
        ctx.localObject(0).value = ctx.attachee
        ctx.attachment.counter(0).value++
        ctx.shared.variable(1).value++
        return { kind: 'skip-default' }
      },
      { count: 18, commonScript: true },
    )
  assert.equal(f.dispatch(), 18)
  assert.equal(f.dispatch(), 18)
  assert.equal(seen.length, 36)
  assert.equal(
    seen.every(row => row.endsWith(':0:true')),
    true,
  )
  assert.equal(variable(f, 1), 36)
  assert.equal(
    f.npcs.every((_, index) => binding(f, index).counters[0] === 19),
    true,
  )
})

test('dispatch captures current committed membership once and later dismissal wait and joins do not rewrite that list', async t => {
  const seen: string[] = [],
    f = await fixture(
      t,
      ctx => {
        seen.push(ctx.attachee!.id)
        return { kind: 'run-default' }
      },
      { count: 4, joined: [2, 0, 1] },
    )
  // Models the already-committed sector callback changing membership before
  // capture; the service must not keep a constructor-time roster.
  f.changeParty([{ kind: 'dismiss', npcId: source(2), force: true }])
  let callbacks = 0
  assert.equal(
    f.service.dispatch((tx: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
      tx.commit()
      tx.flushEffects()
      if (++callbacks === 1)
        f.changeParty([
          {
            kind: 'wait',
            npcId: source(1),
            facts: {
              nowGameMs: 0,
              npcWaitIndex: 0,
              leaderExtraordinaryCharisma: false,
              persuasionTraining: 0,
              mindControlled: false,
            },
          },
          { kind: 'join', npcId: source(3), leaderId: '0', mode: 'force' },
        ])
    }),
    2,
  )
  assert.equal(seen.join(','), [source(0), source(1)].join(','))
  assert.equal(f.party.activeFollowers('0').join(','), [source(0), source(3)].join(','))
  assert.equal(f.party.member(source(1)).state, 'waiting')
})

test('nested followers are not recursively included in the controlled PC direct F1 fanout', async t => {
  const seen: string[] = [],
    f = await fixture(
      t,
      ctx => {
        seen.push(ctx.attachee!.id)
      },
      { joined: [0, 1] },
    )
  f.changeParty([{ kind: 'join', npcId: source(2), leaderId: source(0), mode: 'force' }])
  assert.equal(f.dispatch(), 2)
  assert.equal(seen.join(','), [source(0), source(1)].join(','))
  assert.equal(f.party.activeFollowers(source(0)).join(','), source(2))
})

test('earlier committed changes replace and remove later current physical NewSector attachments', async t => {
  const seen: string[] = [],
    f = await fixture(t, ctx => {
      seen.push(ctx.source.scriptId)
      if (ctx.attachee!.id === source(0)) {
        ctx.game.changeScript({ id: source(1), type: 'Npc', prototype: 900008 }, 27, 'owned:replacement')
        ctx.game.changeScript({ id: source(2), type: 'Npc', prototype: 900008 }, 27, null)
      }
    })
  f.catalog.set(
    'owned:replacement',
    script('owned:replacement', ctx => {
      seen.push(ctx.source.scriptId)
      ctx.attachment.counter(0).value = 99
    }),
  )
  assert.equal(f.dispatch(), 2)
  assert.equal(seen.join(','), `${scriptId(0)},owned:replacement`)
  assert.equal(binding(f, 1).scriptId, 'owned:replacement')
  assert.equal(binding(f, 1).counters[0], 99)
  assert.equal(binding(f, 2).scriptId, '')
})

test('a nil physical source slot can be installed by an earlier callback and is fetched when its turn arrives', async t => {
  const seen: string[] = [],
    f = await fixture(
      t,
      ctx => {
        seen.push(ctx.attachee!.id)
        if (ctx.attachee!.id === source(0))
          ctx.game.changeScript({ id: source(1), type: 'Npc', prototype: 900008 }, 27, scriptId(1))
      },
      { nil: [1, 2] },
    )
  assert.equal(f.dispatch(), 2)
  assert.equal(seen.join(','), [source(0), source(1)].join(','))
  assert.equal(binding(f, 1).counters[0], 17, 'the explicit nil native header is preserved on installation')
  assert.equal(f.scripts.engine.peekBinding(`${source(2)}#27`) === undefined, true)
})

test('NPC Generator suppresses the handler before automatic removal without suppressing Base Off Destroyed or distant entries', async t => {
  const seen: string[] = [],
    f = await fixture(
      t,
      ctx => {
        seen.push(ctx.attachee!.id)
        return { kind: 'run-default' }
      },
      { count: 4 },
    )
  f.catalog.set(
    scriptId(0),
    script(
      scriptId(0),
      () => {
        throw Error('Generator must not invoke')
      },
      { scriptFlags: 4 },
    ),
  )
  f.npcs[0].npc.flags.add('Generator')
  f.npcs[1].base.flags.add('Off')
  f.npcs[2].base.flags.add('Destroyed')
  f.npcs[3].base.location.set(999999, 999999)
  f.npcs[3].map = f.destination
  assert.equal(f.dispatch(), 3)
  assert.equal(seen.join(','), [1, 2, 3].map(source).join(','))
  assert.equal(binding(f, 0).scriptId, scriptId(0))
  assert.equal(binding(f, 0).counters[0], 17)
})

test('SCR trap metadata faults before Generator suppression while attachment header trap-looking bits do not grant or veto dispatch', async t => {
  for (const metadataFlags of [1, 2, 3]) {
    await (async () => {
      const f = await fixture(
        t,
        () => {
          throw Error('unsupported trap must not execute')
        },
        { count: 1, definition: { scriptFlags: metadataFlags } },
      )
      try {
        f.npcs[0].npc.flags.add('Generator')
        assert.throws(() => f.dispatch(), /unsupported trap script profile/)
        assert.equal(binding(f, 0).scriptId, scriptId(0))
      } finally {
        f.dispose()
      }
    })()
    await new Promise<void>(resolve => setImmediate(resolve))
  }
  let calls = 0
  const plain = await fixture(
    t,
    () => {
      calls++
    },
    { count: 1 },
  )
  assert.equal(binding(plain, 0).flags & 3, 1)
  assert.equal(plain.dispatch(), 1)
  assert.equal(calls, 1)
})

test('a later script fault discards only its header RNG timer and private effects while earlier callback commits survive', async t => {
  const f = await fixture(t, ctx => {
    ctx.attachment.counter(0).value++
    ctx.shared.variable(2).value++
    ctx.game.random(1, 100)
    ctx.game.schedule(scriptId(0), 2)
    ctx.ui.message(ctx.attachee!.id)
    if (ctx.attachee!.id === source(1)) throw Error('owned second callback fault')
  })
  let committed = 0,
    afterFirst: import('../dist-types/shared/scripting/ScriptEngine').ScriptSnapshot | undefined
  assert.throws(
    () =>
      f.service.dispatch((tx: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
        tx.commit()
        tx.flushEffects()
        committed++
        afterFirst = f.scripts.engine.snapshot()
      }),
    /owned second callback fault/,
  )
  const after = f.scripts.engine.snapshot()
  assert.equal(committed, 1)
  assert.equal(variable(f, 2), 1)
  assert.equal(after.rng, afterFirst!.rng)
  assert.equal(after.nextCall, afterFirst!.nextCall)
  assert.equal(after.scheduled.length, 1)
  assert.equal(f.effects.length, 1)
  assert.equal(binding(f, 0).counters[0], 18)
  assert.equal(binding(f, 1).counters[0], 17)
  assert.equal(binding(f, 2).counters[0], 17)
})

test('a real later dialogue participant failure rolls back the current callback after its allocation guard applied', async t => {
  const f = await fixture(
    t,
    ctx => {
      ctx.attachment.counter(0).value++
      ctx.shared.variable(3).value++
      ctx.game.startDialogue(1)
    },
    { count: 1 },
  )
  let reached = false
  f.scripts.engine.host.prepareDialogues = () => ({
    apply() {
      reached = true
      throw Error('owned late dialogue fault')
    },
    rollback() {},
  })
  assert.throws(() => f.dispatch(), /owned late dialogue fault/)
  assert.equal(reached, true)
  assert.equal(variable(f, 3), undefined)
  assert.equal(binding(f, 0).counters[0], 17)
})

test('a removed captured later follower cannot rebind through party changes or an equal-content replacement allocation', async t => {
  const seen: string[] = [],
    f = await fixture(t, ctx => {
      seen.push(ctx.attachee!.id)
    })
  let callbacks = 0,
    replacement: Promise<any> | undefined,
    reused = false
  assert.throws(
    () =>
      f.service.dispatch((tx: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
        tx.commit()
        tx.flushEffects()
        if (++callbacks === 1) {
          const old = f.npcs[1],
            id = old.id,
            oldBase = old.base,
            oldNpc = old.npc
          f.manager.removeEntity(old)
          // Manager acquires and registers synchronously before returning its
          // already-resolved Promise; restore aliases to exercise the lease token.
          replacement = f.manager.newEntity(id, { Base: { prototype: 900008, location: [2, 1] } })
          const current = f.manager.entities.get(id)!
          current.sourcePath = source(1)
          current.map = f.map
          Reflect.set(current, 'base', oldBase)
          Reflect.set(current, 'npc', oldNpc)
          reused = current === old
        }
      }),
    /captured follower allocation was superseded/,
  )
  await replacement
  assert.equal(reused, true)
  assert.equal(callbacks, 1)
  assert.equal(seen.join(','), source(0))
})

test('a stale prepared controlled PC lease rejects before current callback state commits even with reused object and aliases', async t => {
  const f = await fixture(
    t,
    ctx => {
      ctx.shared.variable(4).value++
      ctx.attachment.counter(0).value++
    },
    { count: 1 },
  )
  let replacement: Promise<any> | undefined,
    reused = false
  assert.throws(
    () =>
      f.service.dispatch((tx: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
        const id = f.player.id,
          base = f.player.base
        f.manager.removeEntity(f.player)
        replacement = f.manager.newEntity(id, JSON.parse(f.files.get('16086.json')!.toString()))
        const current = f.manager.entities.get(id)!
        current.sourcePath = '16086.json'
        current.map = f.map
        Reflect.set(current, 'base', base)
        reused = current === f.player
        tx.commit()
      }),
    /controlled PC allocation was superseded/,
  )
  await replacement
  assert.equal(reused, true)
  assert.equal(variable(f, 4), undefined)
  assert.equal(binding(f, 0).counters[0], 17)
})

test('same-world relocation between callbacks is allowed without retaining old actor or follower poses', async t => {
  const seen: string[] = [],
    f = await fixture(t, ctx => {
      seen.push(`${ctx.triggerer!.mapId}:${ctx.attachee!.mapId}`)
    })
  let calls = 0
  assert.equal(
    f.service.dispatch((tx: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
      tx.commit()
      tx.flushEffects()
      if (++calls === 1) {
        f.player.map = f.destination
        f.npcs[1].map = f.destination
        f.player.base.location.set(200, 300)
      }
    }),
    3,
  )
  assert.equal(seen.join(','), 'owned-first:owned-first,owned-second:owned-second,owned-second:owned-first')
})

test('missing current modules and replaced NPC components fail closed after retaining prior independent commits', async t => {
  const f = await fixture(t, ctx => {
    const cell = ctx.shared.variable(5)
    cell.value = ctx.number(cell) + 1
  })
  let first = true
  assert.throws(
    () =>
      f.service.dispatch((tx: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
        tx.commit()
        tx.flushEffects()
        // The first preparation validates its entire attachment snapshot. Remove
        // the later module only AFTER that valid callback has actually committed.
        if (first) {
          first = false
          f.catalog.delete(scriptId(1))
        }
      }),
    /script owned:member1 is unavailable/,
  )
  assert.equal(variable(f, 5), 1)
  const g = await fixture(t, ctx => {
    ctx.shared.variable(6).value++
  })
  let count = 0
  assert.throws(
    () =>
      g.service.dispatch((tx: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
        tx.commit()
        tx.flushEffects()
        if (++count === 1) Reflect.set(g.npcs[1], 'npc', { ...g.npcs[1].npc })
      }),
    /captured follower allocation was superseded/,
  )
  assert.equal(variable(g, 6), 1)
})

test('foreign current worlds disposed services and foreign controlled bindings cannot acquire a callback', async t => {
  const f = await fixture(t),
    g = await fixture(t)
  assert.throws(() => new api.Followers({ ...f.args, scripts: g.scripts }), /another authority world/)
  f.player.map = { id: f.map.id, entityManager: f.manager }
  assert.throws(() => f.dispatch(), /canonical authority world/)
  f.player.map = f.map
  f.scripts.dispose()
  assert.throws(() => f.dispatch(), /another authority world/)
  g.service.dispose()
  assert.throws(() => g.dispatch(), /disposed/)
})

test('the trusted consumer must commit synchronously and an error after a completed commit does not rewind it', async t => {
  const f = await fixture(
    t,
    ctx => {
      ctx.shared.variable(7).value++
    },
    { count: 1 },
  )
  assert.throws(() => f.service.dispatch(() => {}), /did not commit/)
  assert.equal(variable(f, 7), undefined)
  assert.throws(() => f.service.dispatch(() => Promise.resolve()), /synchronously/)
  assert.equal(variable(f, 7), undefined)
  assert.throws(
    () =>
      f.service.dispatch((tx: import('../dist-types/shared/scripting/ScriptEngine').PreparedScriptTransaction) => {
        tx.commit()
        throw Error('owned host failure after commit')
      }),
    /owned host failure after commit/,
  )
  assert.equal(variable(f, 7), 1)
})

test('failed presentation publication is recorded once and does not stop subsequent committed followers', async t => {
  const f = await fixture(t, ctx => {
    ctx.shared.variable(8).value++
    ctx.ui.message('owned follower private message')
  })
  let reports = 0
  f.scripts.engine.host.emitPresentation = () => {
    throw Error('owned delivery fault')
  }
  f.scripts.engine.host.reportPublicationError = () => {
    reports++
  }
  assert.equal(f.dispatch(), 3)
  assert.equal(variable(f, 8), 3)
  assert.equal(reports, 3)
  assert.equal(f.effects.length, 0)
})

test('attached custom data persists independently of fresh locals and handler automatic removal is respected next dispatch', async t => {
  const seen: number[] = [],
    f = await fixture(
      t,
      ctx => {
        seen.push(ctx.attachment.data.calls as number)
        ctx.attachment.data.calls = (ctx.attachment.data.calls as number) + 1
        ctx.localNumber(0).value = 99
        return { kind: 'run-default' }
      },
      {
        count: 1,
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
        },
      },
    )
  assert.equal(f.dispatch(), 1)
  assert.equal(f.dispatch(), 1)
  assert.equal(seen.join(','), '0,1')
  f.catalog.set(
    scriptId(0),
    script(scriptId(0), () => ({ kind: 'skip-default' }), {
      scriptFlags: 4,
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
    }),
  )
  assert.equal(f.dispatch(), 1)
  assert.equal(binding(f, 0).scriptId, '')
  assert.equal(f.dispatch(), 0)
})
