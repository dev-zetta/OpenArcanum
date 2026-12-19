// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine source catalogs/Manager/drafts; controlled client resource leases.
// These assertions establish ownership/lifetime, not a GPU pixel witness.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createScriptEyeCandyFixture } =
  require('./fixtures/original-script-eye-candy.cts') as import('./fixtures/original-script-eye-candy.cts').ScriptEyeCandyFixtures
const { createSpellEyeCandyFixture } =
  require('./fixtures/original-spell-eye-candy.cts') as import('./fixtures/original-spell-eye-candy.cts').SpellEyeCandyFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Pool,assertAuthorityEyeCandyPool} from './server/authority/AuthorityEyeCandyPool';
    export {default as Script} from './server/authority/AuthorityScriptEyeCandy'; export {default as Spell} from './server/authority/AuthoritySpellEyeCandy';
    export {default as Client} from './client/ClientEyeCandyPool'; export {default as Manager} from './shared/entity/Manager';
    export {default as Engine} from './shared/scripting/ScriptEngine'; export * from './server/authority/OriginalScriptEyeCandyContent';
    export * from './server/authority/OriginalSpellEyeCandyContent'; export * from './shared/render/ScriptEyeCandy';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'shared-eye-candy-pool.ts',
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
const npcId = 'owned/shared-fx-target.mob.json',
  privateId = 'private/held-source.json'
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
async function fixture(t: import('node:test').TestContext) {
  const sf = createScriptEyeCandyFixture(),
    ef = createSpellEyeCandyFixture({ castingEntries: true }),
    scriptContent = await api.loadOriginalScriptEyeCandyContent(sf.document, sf.reader),
    spellContent = await api.loadOriginalSpellEyeCandyContent(ef.document, ef.reader)
  const documents: any = {
    900001: {
      Base: { type: 'Pc', prototype: 900001, location: [3, 5], offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
    },
    900002: {
      Base: { type: 'Npc', prototype: 900002, location: [4, 5], offset: [0, 0], flags: [] },
      Critter: { flags: [], inventory: [], inventoryIndex: 0, inventorySource: 0 },
      Npc: { flags: [] },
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
      id: 'SharedFX',
      width: 2,
      height: 2,
      entityManager: manager,
      world: { events },
      getTile: () => ({ type: 'Grass' }),
    },
    player = await manager.newEntity('0', { Base: { prototype: 900001 } }),
    npc = await manager.newEntity('npc-runtime', { Base: { prototype: 900002 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = npcId
  player.map = map
  npc.map = map
  const engine = new api.Engine({
    resolver: { contentIdentity: 'owned-shared-eye-candy', resolve: () => undefined },
    host: {
      getObject(id: string) {
        const actor = id === '0' ? player : id === npcId ? npc : null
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
      emitPresentation() {},
    },
  })
  let epoch = 1
  const pool = new api.Pool({
      map,
      actors: [
        { id: '0', entity: player },
        { id: npcId, entity: npc },
      ],
      epoch: () => epoch,
      assertDraft: (draft: any) => engine.assertDraft(draft),
      script: scriptContent,
      spell: spellContent,
    }),
    script = new api.Script({ pool, content: scriptContent }),
    spell = new api.Spell({ pool, content: spellContent }),
    clients: any[] = []
  const f: any = {
    map,
    manager,
    player,
    npc,
    engine,
    pool,
    script,
    spell,
    scriptContent,
    spellContent,
    context: (revision = 7) => ({ epoch, revision, mapId: map.id, mapEpoch: 1 }),
    setEpoch(n: number) {
      epoch = n
    },
    prepare(action: (draft: any) => void) {
      return engine.prepareDraft(action)
    },
    mixed(count: number, target = '0') {
      return f.prepare((draft: any) => {
        for (let index = 0; index < count; index++) {
          if (index % 2) spell.playComponent(target, 150, 2, draft)
          else script.play(target, 35, draft)
        }
      })
    },
    client(control: { defer?: boolean } = {}) {
      const created: { kind: string; index: number }[] = [],
        drawn: string[] = [],
        faults: unknown[] = [],
        waiting: (() => void)[] = []
      let released = 0
      const client = new api.Client({
        epoch,
        mapId: map.id,
        mapEpoch: 1,
        isCurrent: () => epoch === 1,
        actor(id: string) {
          const actor = id === '0' ? player : id === npcId ? npc : null
          if (!actor) return null
          const lease = manager.captureEntityAllocation(actor)
          return {
            allocation: actor,
            isCurrent: () => lease.isCurrent(),
            pose: () => ({ x: 20, y: 30, depth: 1, scale: 1, visible: true }),
          }
        },
        load(definition: any, layer: any) {
          const result = {
            sourceHash: layer.sourceHash,
            frames: Array.from({ length: definition.frameCount }, (_, index) => ({
              texture: { destroyed: false, source: { destroyed: false } },
              width: index + 1,
              height: 1,
              hotspot: [0, 0],
            })),
            release() {
              released++
            },
          }
          return control.defer ? new Promise(resolve => waiting.push(() => resolve(result))) : Promise.resolve(result)
        },
        create(kind: string, index: number) {
          created.push({ kind, index })
          return {
            update(frame: any) {
              drawn.push(`${kind}:${index}:${frame.width}`)
            },
            destroy() {},
          }
        },
        fault(error: unknown) {
          faults.push(error)
        },
      })
      clients.push(client)
      return { client, created, drawn, faults, waiting, released: () => released }
    },
  }
  t.after(() => {
    for (const client of clients) client.dispose()
    engine.dispose()
    pool.clear()
    scriptContent.dispose()
    spellContent.dispose()
    for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
    for (const prototype of [...manager.prototypes.values()]) manager.removeAllComponentsFromEntity(prototype)
    manager.prototypes.clear()
    sf.files.clear()
    ef.files.clear()
    for (const key of Object.keys(f)) delete f[key]
  })
  return f
}

test('genuine script and spell facades publish one cross-namespace order and one actor incarnation only after the complete commit', async t => {
  const f = await fixture(t),
    tx = f.prepare((draft: any) => {
      f.script.play('0', 35, draft)
      f.spell.playComponent('0', 150, 2, draft)
      f.script.play(npcId, 37, draft)
    })
  assert.equal(f.pool.drain(f.context()).length, 0)
  tx.commit()
  assert.equal(f.pool.drain(f.context()).length, 0)
  tx.flushEffects()
  const rows = f.pool.drain(f.context())
  assert.deepEqual(
    rows.map((r: any) => [r.namespace, r.event.definitionId, r.event.sequence, r.event.overlaySlots.fore]),
    [
      ['script', 35, 1, 0],
      ['spell', 902, 2, 1],
      ['script', 37, 3, 0],
    ],
  )
  assert.equal(
    rows.every((r: any) => api.readEyeCandyPlaybackEvent(r).event.rotation === 0),
    true,
  )
  const state = api.readEyeCandyPlaybackState(f.pool.states(f.map.id))
  assert.equal(state.script.actors[0].incarnation, state.spell.actors[0].incarnation)
  assert.equal(JSON.stringify(rows).includes(privateId), false)
  assert.equal(JSON.stringify(rows).includes('source/'), false)
  assert.throws(() => f.prepare((draft: any) => f.script.play('0', 902, draft)), /admitted/)
  assert.throws(() => f.prepare((draft: any) => f.spell.play('0', 35, draft)), /Unsupported/)
})
test('eight mixed plays grant seven shared slots, no eviction, and a late join retains the actual assigned holes', async t => {
  const f = await fixture(t)
  commit(f.mixed(8))
  const rows = f.pool.drain(f.context())
  assert.equal(rows.length, 7)
  assert.deepEqual(
    rows.map((r: any) => r.event.overlaySlots.fore),
    [0, 1, 2, 3, 4, 5, 6],
  )
  const c = f.client()
  c.client.synchronize(f.pool.states(f.map.id), 7)
  for (const row of rows.slice(5)) c.client.accept(row)
  await c.client.settled()
  assert.deepEqual(
    c.client.snapshot().effects.map((effect: any) => effect.slots[0].index),
    [5, 6],
  )
  commit(f.mixed(2))
  assert.equal(f.pool.drain(f.context()).length, 0, 'unseen live overlays still own the other slots')
  commit(f.mixed(1, npcId))
  assert.equal(f.pool.drain(f.context())[0].event.overlaySlots.fore, 0, 'another genuine actor has its own seven slots')
  assert.equal(c.faults.length, 0)
})
test('rollback and late apply faults consume neither shared slots nor the global publication sequence', async t => {
  const f = await fixture(t),
    before = f.engine.snapshot(),
    tx = f.mixed(3)
  tx.commit()
  tx.rollback()
  assert.equal(f.pool.drain(f.context()).length, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  const failed = f.prepare((draft: any) => {
    f.script.play('0', 35, draft)
    f.spell.playComponent('0', 150, 2, draft)
    draft.enlist({
      apply() {
        throw Error('owned late failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /owned late failure/)
  assert.equal(f.pool.drain(f.context()).length, 0)
  commit(f.mixed(2))
  assert.deepEqual(
    f.pool.drain(f.context()).map((r: any) => [r.event.sequence, r.event.overlaySlots.fore]),
    [
      [1, 0],
      [2, 1],
    ],
  )
})
test('one normalized clock honors pause, delayed publication, clamping and the complete paired expiry before slot reuse', async t => {
  const f = await fixture(t)
  assert.equal(f.pool.advance(1000, false), false)
  assert.equal(f.pool.states(f.map.id).script.animationMs, 250)
  const tx = f.mixed(2)
  f.pool.advance(20, false)
  tx.commit()
  f.pool.advance(30, false)
  tx.flushEffects()
  const rows = f.pool.drain(f.context())
  assert.equal(
    rows.every((r: any) => r.event.beginAnimationMs === 300),
    true,
  )
  assert.equal(f.pool.advance(1000, true), false)
  assert.equal(f.pool.states(f.map.id).spell.animationMs, 300)
  assert.equal(f.pool.advance(131, false), true)
  assert.equal(f.pool.advance(1, false), true)
  assert.equal(f.pool.advance(1, false), false)
  commit(f.mixed(2))
  assert.deepEqual(
    f.pool.drain(f.context()).map((r: any) => r.event.overlaySlots),
    [
      { fore: 0, back: null },
      { fore: 1, back: 0 },
    ],
  )
  for (const value of [-1, NaN, Infinity]) assert.throws(() => f.pool.advance(value, false), /clock/)
})
test('epoch reset atomically revokes both namespaces and their prepared receipts, queues, clock and slots', async t => {
  const f = await fixture(t),
    stale = f.mixed(2)
  f.setEpoch(2)
  assert.equal(f.pool.states(f.map.id).script.animationMs, 0)
  assert.throws(() => stale.commit(), /expired/)
  commit(f.mixed(2))
  f.pool.advance(10, false)
  f.setEpoch(3)
  assert.equal(f.pool.drain(f.context()).length, 0)
  assert.equal(f.pool.states(f.map.id).spell.animationMs, 0)
  commit(f.mixed(2))
  const rows = f.pool.drain(f.context())
  assert.deepEqual(
    rows.map((r: any) => [r.event.epoch, r.event.sequence, r.event.overlaySlots.fore]),
    [
      [3, 1, 0],
      [3, 2, 1],
    ],
  )
})
test('foreign drafts, forged pools, canonical replacement and disposed source caps cannot grant a mixed publication', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  assert.throws(() => new api.Script({ pool: { ...f.pool }, content: f.scriptContent }), /genuine/)
  assert.throws(() => new api.Script({ pool: other.pool, content: f.scriptContent }), /another pool/)
  assert.throws(() => other.prepare((draft: any) => f.script.play('0', 35, draft)), /draft/i)
  const tx = f.mixed(2),
    old = f.manager.prototypes.get('900001'),
    replacement = other.manager.prototypes.get('900001')
  try {
    f.manager.prototypes.set('900001', replacement)
    assert.throws(() => tx.commit(), /retired/)
  } finally {
    f.manager.prototypes.set('900001', old)
  }
  assert.equal(f.pool.drain(f.context()).length, 0)
  const revoked = f.mixed(2)
  f.spellContent.dispose()
  assert.throws(() => revoked.commit(), /disposed/)
  other.pool.clear()
  assert.throws(() => other.pool.state('script', other.map.id), /retired/)
})
test('shared async playback reserves assigned slots before decode and late retired resources cannot disturb their replacement', async t => {
  const f = await fixture(t)
  commit(f.mixed(2))
  const initial = f.pool.drain(f.context()),
    c = f.client({ defer: true })
  c.client.synchronize(f.pool.states(f.map.id), 7)
  for (const row of initial) c.client.accept(row)
  assert.deepEqual(
    c.client.snapshot().effects.map((e: any) => e.slots[0].index),
    [0, 1],
  )
  assert.equal(c.created.length, 0)
  f.pool.advance(132, false)
  commit(f.mixed(1))
  const fresh = f.pool.drain(f.context(8))[0]
  c.client.synchronize(f.pool.states(f.map.id), 8)
  c.client.accept(fresh)
  assert.deepEqual(
    c.client.snapshot().effects.map((e: any) => e.slots[0].index),
    [0],
  )
  c.client.dispose()
  while (c.waiting.length) c.waiting.shift()!()
  await c.client.settled()
  assert.equal(c.released(), 4)
  assert.equal(c.created.length, 0)
  assert.equal(c.faults.length, 0)
})
test('shared wire admission rejects missing slots, malformed assignments, mismatched clocks/incarnations and live slot collisions', async t => {
  const f = await fixture(t)
  commit(f.mixed(2))
  const rows = f.pool.drain(f.context()),
    states = f.pool.states(f.map.id),
    c = f.client()
  const legacy = structuredClone(rows[0])
  delete legacy.event.overlaySlots
  assert.throws(() => api.readEyeCandyPlaybackEvent(legacy), /requires authority/)
  assert.throws(() => api.readEyeCandyPlaybackEvent({ ...rows[0], namespace: 'spell' }), /selectors/)
  assert.throws(
    () =>
      api.readEyeCandyPlaybackEvent({ ...rows[0], event: { ...rows[0].event, overlaySlots: { fore: 7, back: 0 } } }),
    /slots/,
  )
  assert.throws(() => api.readEyeCandyPlaybackState({ ...states, spell: { ...states.spell, animationMs: 1 } }), /clock/)
  assert.throws(
    () =>
      api.readEyeCandyPlaybackState({
        ...states,
        spell: {
          ...states.spell,
          actors: [{ ...states.spell.actors[0], incarnation: 'other' }, ...states.spell.actors.slice(1)],
        },
      }),
    /incarnations/,
  )
  c.client.synchronize(states, 7)
  c.client.accept(rows[0])
  await c.client.settled()
  const collision = { ...rows[1], event: { ...rows[1].event, overlaySlots: rows[0].event.overlaySlots } }
  assert.throws(() => c.client.accept(collision), /collision/)
  assert.equal(c.client.snapshot().effects.length, 1)
})
test('unpublished capacity reservations are shared across namespaces and release exactly on rollback', async t => {
  const f = await fixture(t),
    held: any[] = []
  try {
    for (let i = 0; i < 1000; i++)
      held.push(
        f.prepare((draft: any) => {
          if (i % 2) f.spell.playComponent('0', 150, 2, draft)
          else f.script.play('0', 35, draft)
        }),
      )
    assert.throws(() => f.mixed(1), /queue exhausted/)
    held.shift()!.rollback()
    held.push(f.mixed(1))
    assert.equal(f.pool.drain(f.context()).length, 0)
  } finally {
    for (const tx of held) tx.rollback()
  }
  commit(f.mixed(2))
  assert.deepEqual(
    f.pool.drain(f.context()).map((r: any) => [r.event.sequence, r.event.overlaySlots.fore]),
    [
      [1, 0],
      [2, 1],
    ],
  )
})

test('scalar cancellation publishes only after the complete commit and rolls back without freeing either layer', async t => {
  const f = await fixture(t)
  commit(f.prepare((draft: any) => f.spell.playComponent('0', 150, 2, draft)))
  f.pool.drain(f.context())
  const tx = f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, 0, draft))
  assert.equal(f.pool.drain(f.context()).length, 0)
  tx.commit()
  assert.equal(f.pool.drain(f.context()).length, 0)
  tx.rollback()
  const failed = f.prepare((draft: any) => {
    f.pool.stageRemoveOverlay('0', 6, 0, draft)
    draft.enlist({
      apply() {
        throw Error('late cancellation failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => failed.commit(), /late cancellation failure/)
  assert.equal(f.pool.drain(f.context()).length, 0)
  commit(f.prepare((draft: any) => f.script.play('0', 35, draft)))
  assert.deepEqual(
    f.pool.drain(f.context()).map((row: any) => [row.event.sequence, row.event.overlaySlots.fore]),
    [[2, 1]],
  )
  commit(f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, 0, draft)))
  const cleared = f.pool.drain(f.context())
  assert.equal(cleared.length, 1)
  assert.deepEqual(
    [cleared[0].namespace, cleared[0].event.sequence, cleared[0].event.kind, cleared[0].event.index],
    ['overlay', 3, 6, 0],
  )
  assert.equal(JSON.stringify(cleared).includes('definitionId'), false)
})
test('clearing foreground preserves background and expiry of its old pair cannot clear a reused foreground', async t => {
  const f = await fixture(t),
    c = f.client()
  commit(f.prepare((draft: any) => f.spell.playComponent('0', 150, 2, draft)))
  c.client.synchronize(f.pool.states(f.map.id), 7)
  for (const row of f.pool.drain(f.context())) c.client.accept(row)
  await c.client.settled()
  f.pool.advance(10, false)
  commit(
    f.prepare((draft: any) => {
      f.pool.stageRemoveOverlay('0', 6, 0, draft)
      f.script.play('0', 35, draft)
    }),
  )
  const actions = f.pool.drain(f.context(8))
  assert.deepEqual(
    actions.map((row: any) => [row.namespace, row.event.sequence]),
    [
      ['overlay', 2],
      ['script', 3],
    ],
  )
  assert.deepEqual(actions[1].event.overlaySlots, { fore: 0, back: null })
  c.client.synchronize(f.pool.states(f.map.id), 8)
  for (const row of actions) c.client.accept(row)
  await c.client.settled()
  assert.deepEqual(
    c.client.snapshot().effects.map((effect: any) => effect.slots.map((slot: any) => [slot.kind, slot.index])),
    [[['back', 0]], [['fore', 0]]],
  )
  assert.equal(c.released(), 1)
  f.pool.advance(122, false)
  c.client.synchronize(f.pool.states(f.map.id), 9)
  assert.deepEqual(
    c.client.snapshot().effects.map((effect: any) => effect.slots.map((slot: any) => [slot.kind, slot.index])),
    [[['fore', 0]]],
  )
  commit(f.prepare((draft: any) => f.spell.playComponent('0', 150, 2, draft)))
  assert.deepEqual(f.pool.drain(f.context(9))[0].event.overlaySlots, { fore: 1, back: 0 })
  assert.equal(c.faults.length, 0)
})
test('same-draft play clear play follows one source order and reuses only the cleared slot across catalogs', async t => {
  const f = await fixture(t),
    c = f.client()
  commit(
    f.prepare((draft: any) => {
      f.script.play('0', 35, draft)
      f.pool.stageRemoveOverlay('0', 6, 0, draft)
      f.spell.playComponent('0', 150, 2, draft)
    }),
  )
  const actions = f.pool.drain(f.context())
  assert.deepEqual(
    actions.map((row: any) => [row.namespace, row.event.sequence]),
    [
      ['script', 1],
      ['overlay', 2],
      ['spell', 3],
    ],
  )
  assert.deepEqual(actions[2].event.overlaySlots, { fore: 0, back: 0 })
  c.client.synchronize(f.pool.states(f.map.id), 7)
  for (const action of actions) c.client.accept(action)
  await c.client.settled()
  assert.equal(c.client.snapshot().effects.length, 1)
  assert.equal(c.client.snapshot().effects[0].id, actions[2].event.effectId)
  assert.deepEqual(
    c.client.snapshot().effects[0].slots.map((slot: any) => [slot.kind, slot.index]),
    [
      ['fore', 0],
      ['back', 0],
    ],
  )
  assert.equal(c.released(), 1)
  assert.equal(c.faults.length, 0)
})
test('empty clears remain ordered, Off is eligible, Destroyed skips and unmodeled underlays never receive a grant', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  f.player.base.flags.add('Off')
  commit(
    f.prepare((draft: any) => {
      f.pool.stageRemoveOverlay('0', 6, 0, draft)
      f.pool.stageRemoveOverlay('0', 6, 0, draft)
      f.pool.stageRemoveOverlay('0', 7, 6, draft)
    }),
  )
  const actions = f.pool.drain(f.context())
  assert.deepEqual(
    actions.map((row: any) => [row.namespace, row.event.sequence, row.event.kind, row.event.index]),
    [
      ['overlay', 1, 6, 0],
      ['overlay', 2, 6, 0],
      ['overlay', 3, 7, 6],
    ],
  )
  f.player.base.flags.add('Destroyed')
  commit(f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, 0, draft)))
  assert.equal(f.pool.drain(f.context()).length, 0)
  f.player.base.flags.remove('Destroyed')
  assert.throws(() => f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 8, 0, draft)), /underlay/)
  for (const index of [-1, 7, NaN])
    assert.throws(() => f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, index, draft)), /slot/)
  assert.throws(() => other.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, 0, draft)), /draft/i)
  const pending = f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, 0, draft))
  f.player.base.flags.add('Destroyed')
  assert.throws(() => pending.commit(), /destroyed/)
  f.player.base.flags.remove('Destroyed')
  assert.equal(f.pool.drain(f.context()).length, 0)
})
test('pending layer cancellation aborts only that load and late bytes cannot resurrect it or overwrite its replacement', async t => {
  const f = await fixture(t),
    c = f.client({ defer: true })
  commit(f.prepare((draft: any) => f.spell.playComponent('0', 150, 2, draft)))
  c.client.synchronize(f.pool.states(f.map.id), 7)
  for (const action of f.pool.drain(f.context())) c.client.accept(action)
  assert.equal(c.waiting.length, 2)
  c.waiting[1]()
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(c.created.length, 0, 'pair is invisible before both live layers are prepared')
  commit(
    f.prepare((draft: any) => {
      f.pool.stageRemoveOverlay('0', 6, 0, draft)
      f.script.play('0', 35, draft)
    }),
  )
  const actions = f.pool.drain(f.context(8))
  c.client.synchronize(f.pool.states(f.map.id), 8)
  for (const action of actions) c.client.accept(action)
  assert.deepEqual(c.created, [{ kind: 'back', index: 0 }])
  assert.equal(c.waiting.length, 3)
  c.waiting[2]()
  await Promise.resolve()
  await Promise.resolve()
  c.waiting[0]()
  await c.client.settled()
  assert.deepEqual(c.created, [
    { kind: 'back', index: 0 },
    { kind: 'fore', index: 0 },
  ])
  assert.equal(c.released(), 1)
  assert.deepEqual(
    c.client.snapshot().effects.map((effect: any) => effect.slots.map((slot: any) => [slot.kind, slot.index])),
    [[['back', 0]], [['fore', 0]]],
  )
  c.client.dispose()
  assert.equal(c.released(), 3)
  assert.equal(c.faults.length, 0)
})
test('paused cancellation clears one live layer immediately and epoch reset revokes prepared and queued clears', async t => {
  const f = await fixture(t),
    c = f.client()
  commit(f.prepare((draft: any) => f.spell.playComponent('0', 150, 2, draft)))
  c.client.synchronize(f.pool.states(f.map.id), 7)
  for (const action of f.pool.drain(f.context())) c.client.accept(action)
  await c.client.settled()
  assert.equal(f.pool.advance(1000, true), false)
  commit(f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 7, 0, draft)))
  const removal = f.pool.drain(f.context(8))[0]
  c.client.synchronize(f.pool.states(f.map.id), 8)
  assert.equal(c.client.accept(removal), true)
  assert.equal(c.client.accept(removal), false)
  assert.deepEqual(
    c.client.snapshot().effects[0].slots.map((slot: any) => slot.kind),
    ['fore'],
  )
  assert.equal(c.client.snapshot().animationMs, 0)
  const pending = f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, 0, draft))
  f.setEpoch(2)
  f.pool.states(f.map.id)
  assert.throws(() => pending.commit(), /expired/)
  assert.equal(f.pool.drain(f.context()).length, 0)
  commit(f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, 0, draft)))
  assert.equal(f.pool.drain(f.context())[0].event.sequence, 1)
})
test('removal wire is strict public own data and a changed duplicate cannot remove another slot', async t => {
  const f = await fixture(t)
  commit(f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 6, 0, draft)))
  const action = f.pool.drain(f.context())[0],
    c = f.client()
  c.client.synchronize(f.pool.states(f.map.id), 7)
  c.client.host.actor = () => null // an empty clear must not wait for artwork attachment
  assert.deepEqual(api.readEyeCandyPlaybackAction(action), action)
  assert.equal(c.client.accept(action), true)
  assert.equal(c.client.snapshot().pending, 0)
  assert.throws(() => c.client.accept({ ...action, event: { ...action.event, index: 1 } }), /sequence/)
  for (const patch of [{ kind: 8 }, { index: 7 }, { itemId: privateId }, { animationMs: -1 }])
    assert.throws(() => api.readEyeCandyRemovalEvent({ ...action.event, ...patch }), /Invalid/)
  const accessor = { ...action.event }
  Object.defineProperty(accessor, 'index', {
    get() {
      throw Error('must not execute')
    },
    enumerable: true,
  })
  assert.throws(() => api.readEyeCandyRemovalEvent(accessor), /accessors/)
})
test('reentrant scalar removal during drawable creation cannot publish the surviving layer twice', async t => {
  const f = await fixture(t),
    c = f.client()
  commit(f.prepare((draft: any) => f.spell.playComponent('0', 150, 2, draft)))
  const play = f.pool.drain(f.context())[0]
  commit(f.prepare((draft: any) => f.pool.stageRemoveOverlay('0', 7, 0, draft)))
  const remove = f.pool.drain(f.context())[0]
  c.client.synchronize(f.pool.states(f.map.id), 7)
  const create = c.client.host.create
  let injected = false
  c.client.host.create = (kind: string, index: number) => {
    if (!injected) {
      injected = true
      c.client.accept(remove)
    }
    return create(kind, index)
  }
  c.client.accept(play)
  await c.client.settled()
  assert.deepEqual(c.created, [{ kind: 'fore', index: 0 }])
  assert.deepEqual(
    c.client.snapshot().effects[0].slots.map((slot: any) => slot.kind),
    ['fore'],
  )
  assert.equal(c.released(), 1)
  assert.equal(c.faults.length, 0)
})
