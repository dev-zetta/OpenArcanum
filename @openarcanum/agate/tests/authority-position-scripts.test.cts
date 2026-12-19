// SPDX-License-Identifier: GPL-3.0-or-later
// Owned coordinator seams with the actual ScriptEngine transaction machinery.
// This does not grant source coverage or the missing native display/light stages.
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptPresentation,
  ServerHandler,
} from '../dist-types/shared/scripting/ScriptApi'
import type { PreparedScriptTransaction } from '../dist-types/shared/scripting/ScriptEngine'
import type { AuthorityPositionScriptOptions } from '../dist-types/server/authority/AuthorityPositionScripts'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {executeAuthorityPositionScripts as execute} from './server/authority/AuthorityPositionScripts';
    export {default as Engine} from './shared/scripting/ScriptEngine'; export {AuthorityServer} from './server/authority/AuthorityServer';
    export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-position-script-coordinator.ts',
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
const definition = (id: string, handler: ServerHandler): ScriptDefinition =>
  ({ id, name: id, realm: 'server', entryPoints: { 0: handler } }) as ScriptDefinition
function fixture(handlers: Record<string, ServerHandler> = {}) {
  const maps: any[] = [{ id: 'owned-before' }, { id: 'owned-after' }]
  const player: any = {
    id: '0',
    sourcePath: 'owned-pc',
    map: maps[0],
    base: { type: 'Pc', location: new api.Location(7, 8) },
  }
  const npc: any = {
    id: '1',
    sourcePath: 'owned-npc',
    map: maps[0],
    base: { type: 'Npc', location: new api.Location(7, 8) },
  }
  const catalog = new Map<string, ScriptDefinition>(),
    effects: ScriptPresentation[] = [],
    seen: string[] = []
  for (const id of ['tile', 'sector', 'first', 'second', 'later'])
    catalog.set(`owned:${id}`, definition(`owned:${id}`, handlers[id] ?? (() => {})))
  const host: ScriptHost = {
    getObject: id =>
      id === '0' || id === '1'
        ? { id, type: id === '0' ? 'Pc' : 'Npc', mapId: (id === '0' ? player : npc).map.id, location: [7, 8] }
        : null,
    isOff: () => false,
    emitPresentation: effect => effects.push(effect),
    // These owned handlers request no object writes; ScriptEngine still
    // requires the same reversible host seam for the empty batch.
    prepareObjectWrites(writes) {
      assert.equal(writes.length, 0)
      return { apply() {}, rollback() {} }
    },
  }
  const engine = new api.Engine({
    host,
    resolver: { contentIdentity: 'owned-position-script-chain-v1', resolve: (id: string) => catalog.get(id) },
    seed: 12345,
  })
  const prepare = (id: string, actor = player): PreparedScriptTransaction =>
    engine.prepareWithHeader(
      {
        scriptId: `owned:${id}`,
        attachmentPoint: 1,
        triggererId: actor.id,
        attacheeId: null,
        extraId: null,
        playerId: player.id,
      },
      { scriptId: `owned:${id}`, flags: 0, counters: [0, 0, 0, 0] },
    )
  const onPrepared = (tx: PreparedScriptTransaction) => {
    tx.commit()
    seen.push('committed')
    tx.flushEffects()
  }
  const tile = {
    prepareUse(actor: any, mapId: string, location: readonly [number, number]) {
      seen.push(`tile:${mapId}:${location.join(',')}`)
      return prepare('tile', actor)
    },
  }
  const sector = {
    prepareUse(_actor: any, mapId: string, location: readonly [number, number]) {
      seen.push(`sector:${mapId}:${location.join(',')}`)
      return prepare('sector')
    },
  }
  const followers = {
    dispatch(consume: (tx: PreparedScriptTransaction) => void) {
      seen.push('followers')
      consume(prepare('first'))
      consume(prepare('second'))
      return 2
    },
  }
  const run = (options: Partial<AuthorityPositionScriptOptions> = {}) =>
    api.execute({
      actor: player,
      player,
      mode: 2,
      capturedLocation: [7, 8],
      tile,
      sector,
      followers,
      onPrepared,
      ...options,
    }) as number
  const variable = (id: number) => engine.snapshot().shared.variables[`owned:${id}`]
  return {
    player,
    npc,
    maps,
    engine,
    host,
    catalog,
    effects,
    seen,
    prepare,
    onPrepared,
    tile,
    sector,
    followers,
    run,
    variable,
  }
}

test('mode1 commits tile Use and ignores SkipDefault without entering sector or follower stages', () => {
  const f = fixture({
    tile: ctx => {
      ctx.shared.variable(1).value = 10
      return { kind: 'skip-default' }
    },
  })
  assert.equal(f.run({ mode: 1 }), 1)
  assert.equal(f.seen.join('|'), 'tile:owned-before:7,8|committed')
  assert.equal(f.variable(1), 10)
})

test('mode2 at an unchanged LOCATION always runs tile sector and every follower in separate fresh invocations', () => {
  const seen: string[] = []
  const handler =
    (id: number): ServerHandler =>
    ctx => {
      seen.push(`${id}:${ctx.number(ctx.shared.variable(1))}:${ctx.localNumber(0).value}`)
      ctx.shared.variable(1).value = ctx.number(ctx.shared.variable(1)) + 1
      ctx.localNumber(0).value = 99
      return { kind: 'skip-default' }
    }
  const f = fixture({ tile: handler(1), sector: handler(2), first: handler(3), second: handler(4) })
  assert.equal(f.player.base.location.x, 7)
  assert.equal(f.player.base.location.y, 8)
  assert.equal(f.run(), 4)
  assert.equal(seen.join('|'), '1:0:0|2:1:0|3:2:0|4:3:0')
  assert.equal(f.variable(1), 4)
  assert.equal(
    f.seen.join('|'),
    'tile:owned-before:7,8|committed|sector:owned-before:7,8|committed|followers|committed|committed',
  )
  assert.equal(f.run(), 4)
  assert.equal(f.variable(1), 8)
})

test('mode2 NPC and foreign PC identities run tile only rather than acquiring controlled-PC fanout', () => {
  const f = fixture()
  assert.equal(f.run({ actor: f.npc }), 1)
  const other = { ...f.player, id: '1' }
  assert.equal(f.run({ actor: other }), 1)
  assert.equal(f.seen.filter(row => row.startsWith('sector:') || row === 'followers').length, 0)
})

test('native noncritter types do not acquire tile callbacks or controlled-PC sector fanout in either mode', () => {
  const f = fixture()
  for (const type of ['Generic', 'Container', 'Portal', 'Scenery']) {
    const actor = { ...f.player, base: { ...f.player.base, type } }
    for (const mode of [1, 2] as const) assert.equal(f.run({ actor, player: actor, mode }), 0)
  }
  assert.equal(f.seen.length, 0)
})

test('a committed tile teleport changes the reached map while the original captured LOCATION remains immutable', () => {
  const f = fixture(),
    captured: [number, number] = [7, 8]
  const tile = {
    prepareUse(actor: any, mapId: string, location: readonly [number, number]) {
      assert.equal(actor === f.player, true)
      assert.equal(mapId, 'owned-before')
      assert.equal(Object.isFrozen(location), true)
      return f.engine.prepareDraft(
        (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
          draft.invokeWithHeader(
            { scriptId: 'owned:tile', attachmentPoint: 1, triggererId: '0' },
            { scriptId: 'owned:tile', flags: 0, counters: [0, 0, 0, 0] },
          )
          draft.enlist({
            apply() {
              f.player.map = f.maps[1]
              f.player.base.location.set([90, 91])
              captured[0] = 900
            },
            rollback() {
              f.player.map = f.maps[0]
              f.player.base.location.set([7, 8])
            },
          })
        },
      )
    },
  }
  assert.equal(f.run({ tile, capturedLocation: captured }), 4)
  assert.equal(f.seen.includes('sector:owned-after:7,8'), true)
  assert.equal(f.player.base.location.x, 90)
  assert.equal(captured[0], 900)
})

test('sector commit completes before the follower service captures its current roster', () => {
  const f = fixture(),
    roster = ['first'],
    seen: string[] = []
  const sector = {
    prepareUse() {
      return f.engine.prepareDraft(
        (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
          draft.enlist({
            apply() {
              roster.push('second')
            },
            rollback() {
              roster.pop()
            },
          })
        },
      )
    },
  }
  const followers = {
    dispatch(consume: (tx: PreparedScriptTransaction) => void) {
      const captured = [...roster]
      for (const id of captured) {
        seen.push(id)
        consume(f.prepare(id))
        if (id === 'first') roster.length = 0
      }
      return captured.length
    },
  }
  assert.equal(f.run({ sector, followers }), 4)
  assert.equal(seen.join(','), 'first,second')
  assert.equal(roster.length, 0)
})

test('callbacks cannot rewrite the captured mode actor or service parameters through their original options object', () => {
  const f = fixture(),
    options: Record<string, any> = {
      actor: f.player,
      player: f.player,
      mode: 2,
      capturedLocation: [7, 8],
      tile: f.tile,
      sector: f.sector,
      followers: f.followers,
      onPrepared(tx: PreparedScriptTransaction) {
        f.onPrepared(tx)
        options.mode = 1
        options.actor = f.npc
        options.player = f.npc
        options.sector = null
        options.followers = null
        options.onPrepared = () => {
          throw Error('replacement consumer must not run')
        }
      },
    }
  assert.equal(api.execute(options), 4)
  assert.equal(f.seen.includes('sector:owned-before:7,8'), true)
  assert.equal(f.seen.filter(row => row === 'committed').length, 4)
  assert.equal(options.mode, 1)
})

test('a later sector fault rolls back its own RNG timers shared data and effects while keeping committed tile state', () => {
  const f = fixture({
    tile: ctx => {
      ctx.shared.variable(1).value = 17
      ctx.ui.message('owned tile committed')
    },
    sector: ctx => {
      ctx.shared.variable(1).value = 99
      ctx.game.random(1, 100)
      ctx.game.schedule('owned:later', 1)
      ctx.ui.message('owned sector must stay private')
      throw Error('owned sector fault')
    },
  })
  const before = f.engine.snapshot()
  assert.throws(() => f.run(), /owned sector fault/)
  const after = f.engine.snapshot()
  assert.equal(f.variable(1), 17)
  assert.equal(after.rng, before.rng)
  assert.equal(after.scheduled.length, 0)
  assert.equal(f.effects.length, 1)
  assert.equal(f.seen.includes('followers'), false)
})

test('a second follower fault preserves tile sector and first follower commits without calling later stages', () => {
  const f = fixture({
    tile: ctx => {
      ctx.shared.variable(1).value = 1
    },
    sector: ctx => {
      ctx.shared.variable(1).value = 2
    },
    first: ctx => {
      ctx.shared.variable(1).value = 3
    },
    second: ctx => {
      ctx.shared.variable(1).value = 4
      throw Error('owned follower fault')
    },
  })
  assert.throws(() => f.run(), /owned follower fault/)
  assert.equal(f.variable(1), 3)
  assert.equal(f.seen.filter(row => row === 'committed').length, 3)
})

test('reported effect publication failure preserves committed state and does not stop subsequent callbacks', () => {
  const f = fixture({
    tile: ctx => {
      ctx.shared.variable(1).value = 12
      ctx.ui.message('owned publish fault')
    },
  })
  const errors: string[] = []
  f.host.emitPresentation = () => {
    throw Error('owned publication fault')
  }
  f.host.reportPublicationError = error => {
    errors.push(error.message)
  }
  assert.equal(f.run(), 4)
  assert.equal(f.variable(1), 12)
  assert.equal(
    f.seen.some(row => row.startsWith('sector:')),
    true,
  )
  assert.equal(errors.join(','), 'owned publication fault')
})

test('unconfigured source substages remain explicit optional capabilities and mode validation precedes all callbacks', () => {
  const f = fixture()
  assert.equal(f.run({ tile: null, sector: null }), 2)
  const before = f.seen.length
  assert.throws(() => f.run({ mode: 0 as 1 }), /mode must be 1 or 2/)
  assert.throws(() => f.run({ capturedLocation: [1.5, 2] }), /LOCATION/)
  assert.equal(f.seen.length, before)
})

test('actual Server physical movement keeps the arrived pose but abandons the old route after a committed script teleport', () => {
  const f = fixture(),
    server = new api.AuthorityServer({ dataPath: path.resolve(__dirname, '../../..'), mapId: f.maps[0].id })
  const moves: string[] = [],
    route = {
      commandId: 7,
      path: [
        [7, 8],
        [8, 8],
        [9, 8],
      ],
      index: 0,
      startedAt: 0,
      elapsedMs: 0,
      durationMs: 500,
    }
  const replacement = {
    commandId: 8,
    path: [
      [40, 41],
      [40, 42],
    ],
    index: 0,
    startedAt: 1000,
    elapsedMs: 0,
    durationMs: 500,
  }
  Object.assign(f.maps[0], {
    isTileBlocked: () => false,
    moveEntity(_actor: any, _from: any, to: any) {
      moves.push(`${to.x},${to.y}`)
    },
  })
  Object.assign(server, {
    player: f.player,
    map: f.maps[0],
    movement: route,
    stopped: false,
    paused: false,
    ai: null,
    travel: null,
    positionTerrain: null,
    tileScripts: {
      prepareUse() {
        return f.engine.prepareDraft(
          (draft: import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
            draft.enlist({
              apply() {
                f.player.base.location.set([40, 41])
                server.movement = replacement
              },
              rollback() {
                f.player.base.location.set([8, 8])
                server.movement = route
              },
            })
          },
        )
      },
    },
    sectorScripts: null,
    followerNewSector: null,
    aiActionsChanged: false,
  })
  assert.equal(server.advanceMovement(2000, false), true)
  assert.equal(server.movement === replacement, true)
  assert.equal(route.index, 1)
  assert.equal(moves.join('|'), '8,8')
  assert.equal(f.player.base.location.x, 40)
  assert.equal(f.player.base.location.y, 41)
  assert.equal(server.aiActionsChanged, true)
})
