// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createScriptEyeCandyFixture } =
  require('./fixtures/original-script-eye-candy.cts') as import('./fixtures/original-script-eye-candy.cts').ScriptEyeCandyFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as EyeCandy} from './server/authority/AuthorityScriptEyeCandy';
    export {default as Manager} from './shared/entity/Manager'; export {default as Engine} from './shared/scripting/ScriptEngine';
    export * from './shared/scripting/ScriptApi'; export * from './server/authority/OriginalScriptEyeCandyContent';
    export {readScriptEyeCandyEvent} from './shared/render/ScriptEyeCandy';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-script-eye-candy.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const npcId = 'owned/fx-target.mob.json',
  secretId = 'private/held-potion.json'
async function fixture() {
  const inputs = createScriptEyeCandyFixture(),
    content = await api.loadOriginalScriptEyeCandyContent(inputs.document, inputs.reader)
  const documents: any = {
    900001: {
      Base: { type: 'Pc', prototype: 900001, location: [3, 5], offset: [0, 0], flags: ['Dynamic'] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
    },
    900002: {
      Base: { type: 'Npc', prototype: 900002, location: [4, 5], offset: [0, 0], flags: ['Dynamic'] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
      Npc: { flags: [] },
    },
    900003: {
      Base: { type: 'Scenery', prototype: 900003, location: [3, 6], offset: [0, 0], flags: [] },
      Scenery: { flags: [] },
    },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const map: any = {
    id: 'OwnedFX',
    width: 2,
    height: 2,
    entityManager: manager,
    world: { events },
    getTile: () => ({ type: 'Grass' }),
  }
  const player = await manager.newEntity('0', { Base: { prototype: 900001 } }),
    npc = await manager.newEntity('npc-instance', { Base: { prototype: 900002 } }),
    privateObject = await manager.newEntity('private-instance', { Base: { prototype: 900003 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = npcId
  privateObject.sourcePath = secretId
  for (const actor of [player, npc, privateObject]) actor.map = map
  const definitions = new Map<string, any>(),
    privateEffects: { text: string; recipientId: string | null | undefined }[] = []
  let epoch = 1,
    service: any
  const host: any = {
    getObject(id: string) {
      const actor = [...manager.entities.values()].find((row: any) => row.id === id || row.sourcePath === id) as any
      return actor
        ? {
            id,
            type: actor.base.type,
            prototype: actor.base.prototype,
            mapId: map.id,
            location: [actor.base.location.x, actor.base.location.y],
          }
        : null
    },
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation(effect: any, recipientId: string | null | undefined) {
      privateEffects.push({ text: effect.text, recipientId })
    },
    eyeCandy: {
      play(id: string | null, definitionId: number, draft: ScriptTransactionDraft) {
        service.play(id, definitionId, draft)
      },
    },
  }
  const engine = new api.Engine({
    host,
    resolver: { contentIdentity: 'owned-genuine-eye-candy-v1', resolve: (id: string) => definitions.get(id) },
  })
  service = new api.EyeCandy({
    map,
    content,
    actors: [
      { id: '0', entity: player },
      { id: npcId, entity: npc },
    ],
    epoch: () => epoch,
    assertDraft: (draft: ScriptTransactionDraft) => engine.assertDraft(draft),
  })
  const invocation = {
    scriptId: 'fx:main',
    attachmentPoint: 1,
    triggererId: '0',
    attacheeId: npcId,
    extraId: secretId,
    playerId: '0',
  }
  const f: any = {
    manager,
    map,
    player,
    npc,
    privateObject,
    content,
    engine,
    service,
    host,
    invocation,
    privateEffects,
    context: () => ({ epoch, revision: 7, mapId: map.id, mapEpoch: 1 }),
    setEpoch(value: number) {
      epoch = value
    },
    define(id: string, entries: Record<number, (ctx: any) => unknown>) {
      definitions.set(id, api.defineScript({ id, name: id, realm: 'server', entryPoints: entries }))
    },
    prepare(action?: (draft: ScriptTransactionDraft) => void) {
      return action ? engine.prepareDraft(action) : engine.prepare(invocation)
    },
    drain() {
      return service.drain(f.context())
    },
    close() {
      engine.dispose()
      service.clear()
      content.dispose()
      definitions.clear()
      privateEffects.length = 0
      for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
      inputs.files.clear()
      for (const key of Reflect.ownKeys(f)) Reflect.deleteProperty(f, key)
    },
  }
  return f
}

test('real SDK120 nested effects publish only after commit and keep invocation-private data out of the public lane', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.define('fx:main', {
    0(ctx: any) {
      ctx.game.actions.playScriptEyeCandy(35, ctx.playerObject)
      ctx.game.call('fx:nested')
      ctx.game.playEyeCandy(ctx.attachee, 39)
      ctx.ui.message('owner-private potion result')
      return api.flow.runDefault()
    },
  })
  f.define('fx:nested', {
    0(ctx: any) {
      ctx.game.playEyeCandy(ctx.playerObject, 37)
      return api.flow.runDefault()
    },
  })
  const before = f.engine.snapshot(),
    tx = f.prepare()
  assert.equal(f.drain().length, 0)
  assert.equal(f.privateEffects.length, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  tx.commit()
  assert.equal(f.drain().length, 0)
  assert.equal(f.privateEffects.length, 0)
  tx.flushEffects()
  tx.flushEffects()
  const rows = f.drain()
  assert.deepEqual(
    rows.map((row: any) => [row.definitionId, row.actorId, row.sequence]),
    [
      [35, '0', 1],
      [37, '0', 2],
      [39, npcId, 3],
    ],
  )
  assert.equal(
    rows.every((row: any) => api.readScriptEyeCandyEvent(row).catalogIdentity === f.content.identity),
    true,
  )
  assert.equal(
    rows.every((row: any) => Object.isFrozen(row) && row.rotation === 0),
    true,
  )
  assert.equal(new Set(rows.map((row: any) => row.effectId)).size, 3)
  const wire = JSON.stringify(rows)
  assert.equal(wire.includes(secretId), false)
  assert.equal(wire.includes('owner-private'), false)
  assert.equal(wire.includes('source/FX'), false)
  assert.deepEqual(f.privateEffects, [{ text: 'owner-private potion result', recipientId: '0' }])
  assert.equal(f.drain().length, 0)
})

test('rollback and a later participant fault discard resource-ready plays and script/RNG writes before any publication', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.define('fx:main', {
    0(ctx: any) {
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.game.playEyeCandy(ctx.playerObject, 35)
      ctx.ui.message('not yet')
      return api.flow.runDefault()
    },
  })
  const before = f.engine.snapshot(),
    tx = f.prepare()
  tx.commit()
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.drain().length, 0)
  assert.equal(f.privateEffects.length, 0)
  const failed = f.prepare((draft: ScriptTransactionDraft) => {
    draft.invoke(f.invocation)
    draft.enlist({
      apply() {
        throw Error('late owned failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /late owned failure/)
  assert.equal(f.drain().length, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  assert.equal(f.drain().length, 1)
  assert.equal(f.privateEffects.length, 1)
})

test('epoch reset invalidates prepared plays, clears queued old events and restarts only the presentation clock/sequence', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const pending = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play('0', 35, draft)
  })
  f.setEpoch(2)
  assert.equal(f.service.state(f.map.id).animationMs, 0)
  assert.throws(() => pending.commit(), /expired/)
  assert.equal(f.drain().length, 0)
  const queued = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play('0', 37, draft)
  })
  queued.commit()
  queued.flushEffects()
  f.service.advance(200, false)
  f.setEpoch(3)
  assert.equal(f.drain().length, 0)
  assert.equal(f.service.state(f.map.id).animationMs, 0)
  const fresh = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play('0', 39, draft)
  })
  fresh.commit()
  fresh.flushEffects()
  const rows = f.drain()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].epoch, 3)
  assert.equal(rows[0].sequence, 1)
  assert.equal(rows[0].beginAnimationMs, 0)
})

test('genuine actor allocation retirement rejects both a prepared publication and an already queued play', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play(npcId, 35, draft)
  })
  f.manager.removeEntity(f.npc)
  const replacement = await f.manager.newEntity('reused-npc', { Base: { prototype: 900002 } })
  replacement.map = f.map
  replacement.sourcePath = npcId
  assert.throws(() => tx.commit(), /retired/)
  assert.equal(
    f.manager.entities.get(replacement.id) === replacement,
    true,
    'replacement remains a genuine current allocation',
  )
  assert.throws(() => f.service.state(f.map.id), /retired/)
  const g = await fixture()
  t.after(() => g.close())
  const queued = g.prepare((draft: ScriptTransactionDraft) => {
    g.service.play(npcId, 35, draft)
  })
  queued.commit()
  queued.flushEffects()
  g.manager.removeEntity(g.npc)
  assert.throws(() => g.drain(), /retired/)
})

test('canonical prototype replacement and actor component prototype replacement expire prepared plays', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const canonical = f.manager.prototypes.get('900001')
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play('0', 35, draft)
  })
  f.manager.prototypes.set('900001', {})
  try {
    assert.throws(() => tx.commit(), /retired/)
  } finally {
    f.manager.prototypes.set('900001', canonical)
  }
  const basePrototype = Reflect.get(f.player.base, '_prototype')
  const next = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play('0', 35, draft)
  })
  Reflect.set(f.player.base, '_prototype', {})
  try {
    assert.throws(() => next.commit(), /retired/)
  } finally {
    Reflect.set(f.player.base, '_prototype', basePrototype)
  }
  assert.equal(f.drain().length, 0)
})

test('animation publishes from the committed clock and reports idle progress through the final expiry', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const scripts = f.engine.snapshot()
  assert.equal(f.service.advance(1000, false), false)
  assert.equal(f.service.state(f.map.id).animationMs, 250)
  assert.equal(f.service.advance(1000, true), false)
  assert.equal(f.service.state(f.map.id).animationMs, 250)
  assert.equal(f.service.advance(0.4, false), false)
  assert.equal(f.service.advance(0.6, false), false)
  assert.equal(f.service.state(f.map.id).animationMs, 251)
  assert.deepEqual(f.engine.snapshot(), scripts)
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play('0', 35, draft)
  })
  assert.equal(f.service.advance(20, false), false)
  tx.commit()
  assert.equal(f.service.advance(30, false), false, 'an unflushed commit has no public visual lifetime')
  tx.flushEffects()
  const event = f.drain()[0],
    definition = f.content.definition(35)
  assert.equal(
    event.beginAnimationMs,
    301,
    'publication anchors delayed transactions to the actual current animation clock',
  )
  const duration = definition.frameCount * Math.floor(1000 / definition.fps)
  assert.equal(duration, 132, 'the owned two-frame source gives each frame its full 66ms interval')
  assert.equal(f.service.advance(1000, true), false)
  assert.equal(f.service.state(f.map.id).animationMs, 301)
  assert.equal(f.service.advance(duration - 1, false), true)
  assert.equal(f.service.advance(1, false), true, 'the last expiry still requests a presentation snapshot')
  assert.equal(f.service.advance(1, false), false, 'idle time after the final expiry needs no presentation publication')
  assert.deepEqual(f.engine.snapshot(), scripts)
  for (const value of [-1, NaN, Infinity]) assert.throws(() => f.service.advance(value, false), /clock/)
})

test('fresh worlds have isolated actor incarnations, clocks and genuine draft capabilities', async t => {
  const f = await fixture(),
    g = await fixture()
  t.after(() => f.close())
  t.after(() => g.close())
  assert.equal(f.content.identity, g.content.identity)
  assert.notEqual(f.service.state(f.map.id).actors[0].incarnation, g.service.state(g.map.id).actors[0].incarnation)
  f.service.advance(200, false)
  assert.equal(g.service.state(g.map.id).animationMs, 0)
  let retained: ScriptTransactionDraft | undefined,
    fakeGuardCalls = 0
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    retained = draft
    assert.throws(() => g.service.play('0', 35, draft), /draft/i)
    assert.throws(
      () =>
        f.service.play('0', 35, {
          ...draft,
          guard() {
            fakeGuardCalls++
          },
        } as unknown as ScriptTransactionDraft),
      /draft/i,
    )
    f.service.play('0', 35, draft)
  })
  assert.equal(fakeGuardCalls, 0)
  assert.throws(() => f.service.play('0', 35, retained!), /draft/i)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.drain().length, 1)
  assert.equal(g.drain().length, 0)
})

test('capacity includes unpublished reservations and rollback releases exactly the reserved slot', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const held: any[] = []
  try {
    for (let index = 0; index < 1000; index++)
      held.push(
        f.prepare((draft: ScriptTransactionDraft) => {
          f.service.play('0', 35, draft)
        }),
      )
    assert.throws(
      () =>
        f.prepare((draft: ScriptTransactionDraft) => {
          f.service.play('0', 35, draft)
        }),
      /queue exhausted/,
    )
    assert.equal(f.drain().length, 0)
    held.shift()!.rollback()
    const replacement = f.prepare((draft: ScriptTransactionDraft) => {
      f.service.play('0', 37, draft)
    })
    held.push(replacement)
    assert.equal(f.drain().length, 0)
  } finally {
    for (const tx of held) tx.rollback()
    held.length = 0
  }
  const available = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play('0', 39, draft)
  })
  available.commit()
  available.flushEffects()
  assert.equal(f.drain().length, 1)
})

test('unsupported definitions/private targets fault atomically, while source-cap revocation and world close invalidate prepared plays', async t => {
  const f = await fixture()
  t.after(() => f.close())
  for (const [target, id] of [
    ['0', 999],
    [secretId, 35],
  ] as const)
    assert.throws(
      () =>
        f.prepare((draft: ScriptTransactionDraft) => {
          f.service.play(target, id, draft)
        }),
      /admitted|public actor/,
    )
  const noop = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play(null, 35, draft)
  })
  noop.commit()
  noop.flushEffects()
  assert.equal(f.drain().length, 0)
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.service.play('0', 35, draft)
  })
  f.content.dispose()
  assert.throws(() => tx.commit(), /disposed/)
  const g = await fixture()
  t.after(() => g.close())
  const closed = g.prepare((draft: ScriptTransactionDraft) => {
    g.service.play('0', 35, draft)
  })
  g.service.clear()
  assert.throws(() => closed.commit(), /expired|retired/)
  assert.throws(() => g.service.state(g.map.id), /retired/)
})
