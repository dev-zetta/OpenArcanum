// SPDX-License-Identifier: GPL-3.0-or-later
// Owned DATA and genuine ScriptEngine transactions. These tests grant no
// retail Source actor, World, projectile or impact mutation capability.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalNpcImpactMemory'",
          "export * from './server/combat/OriginalNpcImpactReaction'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
        ].join('\n'),
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
const initial = () =>
  api.createOriginalNpcImpactMemory([
    { id: 'defender', lastAttackerId: null, hostileIds: [] },
    { id: 'attacker', lastAttackerId: null, hostileIds: [] },
  ])
test('last-attacker updates keep prior states other actors and separate worlds isolated', () => {
  const first = initial(),
    other = initial(),
    changed = api.writeOriginalNpcLastAttacker(first, 'defender', 'attacker')
  assert.equal(api.readOriginalNpcImpactMemoryActor(first, 'defender').lastAttackerId, null)
  assert.equal(api.readOriginalNpcImpactMemoryActor(other, 'defender').lastAttackerId, null)
  assert.equal(api.readOriginalNpcImpactMemoryActor(changed, 'defender').lastAttackerId, 'attacker')
  assert.equal(api.readOriginalNpcImpactMemoryActor(changed, 'attacker').lastAttackerId, null)
  assert.equal(api.writeOriginalNpcLastAttacker(changed, 'defender', 'attacker') === changed, true)
  assert.equal(
    api.readOriginalNpcImpactMemoryActor(api.writeOriginalNpcLastAttacker(changed, 'defender', null), 'defender')
      .lastAttackerId,
    null,
  )
})
test('native hostility append preserves original null slots duplicates and order without repairing imports', () => {
  const state = api.createOriginalNpcImpactMemory([
    { id: 'observer', lastAttackerId: null, hostileIds: ['second', null, 'first', 'second'] },
  ])
  const changed = api.appendOriginalNpcHostility(state, 'observer', 4, 'third')
  assert.deepEqual(changed.actors[0].hostileIds, ['second', null, 'first', 'second', 'third'])
  assert.deepEqual(state.actors[0].hostileIds, ['second', null, 'first', 'second'])
  for (const index of [-1, 0, 3, 5, 1.5])
    assert.throws(() => api.appendOriginalNpcHostility(state, 'observer', index, 'third'), /exact native count/)
  assert.throws(() => api.appendOriginalNpcHostility(state, 'observer', 4, 'first'), /duplicate hostility/)
})
test('saved memory is detached deeply immutable plain DATA and round-trips every identity', () => {
  const input = { version: 1, actors: [{ id: 'npc', lastAttackerId: 'source', hostileIds: [null, 'source'] }] },
    state = api.readOriginalNpcImpactMemory(input)
  input.actors[0]!.hostileIds.push('later')
  input.actors[0]!.lastAttackerId = 'changed'
  assert.deepEqual(state, {
    version: 1,
    actors: [{ id: 'npc', lastAttackerId: 'source', hostileIds: [null, 'source'] }],
  })
  assert.throws(() => state.actors[0].hostileIds.push('bad'))
  assert.equal(Object.isFrozen(state.actors[0]), true)
  assert.deepEqual(api.readOriginalNpcImpactMemory(JSON.parse(JSON.stringify(state))), state)
  const nullPrototype = Object.assign(Object.create(null), {
    version: 1,
    actors: [Object.assign(Object.create(null), { id: 'npc', lastAttackerId: null, hostileIds: [] })],
  })
  assert.equal(api.readOriginalNpcImpactMemory(nullPrototype).actors[0].id, 'npc')
})
test('malformed memory rejects getters proxies holes foreign fields duplicate actors and invalid identities lazily', () => {
  let touches = 0
  const getter = { version: 1 }
  Object.defineProperty(getter, 'actors', {
    enumerable: true,
    get() {
      touches++
      throw Error('getter called')
    },
  })
  const proxy = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('proxy called')
      },
      ownKeys() {
        touches++
        throw Error('proxy keys called')
      },
      getPrototypeOf() {
        touches++
        throw Error('proxy prototype called')
      },
    },
  )
  for (const input of [
    getter,
    proxy,
    { version: 2, actors: [] },
    { version: 1, actors: [], extra: 0 },
    { version: 1, actors: Array(1) },
    { version: 1, actors: [{ id: 'npc', lastAttackerId: null, hostileIds: [proxy] }] },
    {
      version: 1,
      actors: [
        { id: 'npc', lastAttackerId: null, hostileIds: [] },
        { id: 'npc', lastAttackerId: null, hostileIds: [] },
      ],
    },
    { version: 1, actors: [{ id: 'npc', lastAttackerId: undefined, hostileIds: [] }] },
    { version: 1, actors: [{ id: 'npc\0', lastAttackerId: null, hostileIds: [] }] },
  ])
    assert.throws(() => api.readOriginalNpcImpactMemory(input))
  assert.equal(touches, 0)
  assert.throws(() => api.writeOriginalNpcLastAttacker(initial(), 'foreign', 'attacker'), /no enrolled impact memory/)
})
test('memory writes preserve the same bounded identity budget as checkpoint parsing', () => {
  const rows = Array.from({ length: 1024 }, (_, i) => ({
      id: 'n'.repeat(4090) + String(i).padStart(5, '0'),
      lastAttackerId: null,
      hostileIds: [],
    })),
    state = api.createOriginalNpcImpactMemory(rows)
  assert.throws(() => api.writeOriginalNpcLastAttacker(state, rows[0]!.id, 'x'.repeat(1025)), /identity budget/)
  assert.throws(() => api.appendOriginalNpcHostility(state, rows[0]!.id, 0, 'x'.repeat(1025)), /identity budget/)
  assert.equal(state.actors[0].lastAttackerId, null)
  assert.equal(state.actors[0].hostileIds.length, 0)
})
function engine() {
  return new api.Engine({
    seed: 17,
    resolver: {
      contentIdentity: 'owned-npc-impact-memory',
      resolve() {
        return undefined
      },
    },
    host: {
      getObject(id: string) {
        return { id, type: 'Npc' }
      },
      isOff() {
        return false
      },
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
      prepareDialogues() {
        return { apply() {}, rollback() {} }
      },
      emitPresentation() {},
    },
  })
}
test('a genuine ScriptEngine transaction commits last-attacker and reciprocal hostility together and rewinds late faults', () => {
  const e = engine()
  let committed = initial()
  const stage = (draft: any) => {
    const before = committed
    let candidate = api.writeOriginalNpcLastAttacker(before, 'defender', 'attacker')
    candidate = api.appendOriginalNpcHostility(candidate, 'defender', 0, 'attacker')
    candidate = api.appendOriginalNpcHostility(candidate, 'attacker', 0, 'defender')
    draft.enlist({
      apply() {
        committed = candidate
      },
      rollback() {
        committed = before
      },
    })
  }
  const before = e.snapshot(),
    failed = e.prepareDraft((draft: any) => {
      stage(draft)
      draft.random(0, 100)
      draft.enlist({
        apply() {
          throw Error('late owned memory fault')
        },
        rollback() {},
      })
    })
  assert.throws(() => failed.commit(), /late owned memory fault/)
  assert.deepEqual(e.snapshot(), before)
  assert.deepEqual(committed, initial())
  const retry = e.prepareDraft(stage)
  assert.deepEqual(committed, initial())
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(committed.actors, [
    { id: 'defender', lastAttackerId: 'attacker', hostileIds: ['attacker'] },
    { id: 'attacker', lastAttackerId: null, hostileIds: ['defender'] },
  ])
})
test('the original hostility kernel suppresses repeated writes while retaining copied group order', () => {
  let state = initial(),
    refreshes = 0
  const h = {
    guard: (body: () => void) => body(),
    objectType: () => 16,
    pcLeader: () => null,
    groupMembers: () => ['attacker', 'defender', 'attacker'],
    hostileEntries: (id: string) => api.readOriginalNpcImpactMemoryActor(state, id).hostileIds,
    appendHostile: (id: string, index: number, subject: string) => {
      state = api.appendOriginalNpcHostility(state, id, index, subject)
    },
    refreshTurnBasedActor: () => {
      refreshes++
    },
  }
  api.rememberOriginalNpcHostileGroup(h, 'defender', 'attacker')
  assert.deepEqual(state.actors[0].hostileIds, ['attacker', 'defender'])
  assert.equal(refreshes, 2)
  const before = state
  api.rememberOriginalNpcHostileGroup(h, 'defender', 'attacker')
  assert.equal(state === before, true)
  assert.equal(refreshes, 2)
})
