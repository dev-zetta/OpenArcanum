// SPDX-License-Identifier: GPL-3.0-or-later
// Actual ScriptEngine timers only. A typed event is not a Source damage grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export {default as Engine,assertScriptHostEventDispatch} from './shared/scripting/ScriptEngine'",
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
function fixture() {
  const objects = new Map([
      ['0', { id: '0', type: 'Pc' }],
      ['npc-a', { id: 'npc-a', type: 'Npc' }],
      ['npc-b', { id: 'npc-b', type: 'Npc' }],
      ['wall', { id: 'wall', type: 'Wall' }],
    ]),
    events: any[] = []
  const engine = new api.Engine({
    host: {
      getObject: (id: string) => objects.get(id) ?? null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      dispatchHostEvent(event: any, draft: any) {
        api.assertScriptHostEventDispatch(engine, draft, event)
        events.push({ ...event })
        assert.throws(() => api.assertScriptHostEventDispatch(engine, draft, { ...event }), /actual|current|dispatch/i)
      },
    },
    resolver: { contentIdentity: 'owned-npc-fatigue-timer-tests-v1', resolve: () => undefined },
    randomProfile: 'original-lcg15-v1',
    seed: 0,
  })
  const event = (holderId: string, stamp = 54000) => ({
    kind: 'original-fatigue',
    nativeType: 8,
    holderId,
    subtype: 0,
    scheduledAtSeconds: stamp,
  })
  const commit = (tx: any) => {
    tx.commit()
    tx.flushEffects()
    assert.equal(tx.publicationErrors.length, 0)
  }
  return { engine, objects, events, event, commit }
}
test('native fatigue events coalesce per actor without merging PC and NPC identities', () => {
  const f = fixture()
  f.commit(
    f.engine.prepareHostDraft((draft: any) => {
      draft.enqueueHostEvent(f.event('npc-a'), 80000)
      draft.enqueueHostEvent(f.event('npc-a', 54001), 80000)
      draft.enqueueHostEvent(f.event('npc-b'), 80000)
      draft.enqueueHostEvent(f.event('0'), 80000)
    }),
  )
  const rows = f.engine.snapshot().scheduled
  assert.equal(rows.length, 3)
  assert.deepEqual(
    rows.map((r: any) => [r.dueMs, r.event.holderId, r.event.scheduledAtSeconds]),
    [
      [80000, 'npc-a', 54000],
      [80000, 'npc-b', 54000],
      [80000, '0', 54000],
    ],
  )
  const before = f.engine.snapshot()
  const loaded = f.engine.prepareRestore(before)
  loaded.commit()
  loaded.flushEffects()
  assert.deepEqual(f.engine.snapshot(), before)
})
test('native NPC fatigue events run while idle in native newest-first equal-deadline order and retain exact dispatch identity', () => {
  const f = fixture()
  f.commit(
    f.engine.prepareHostDraft((draft: any) => {
      for (const id of ['npc-b', '0', 'npc-a']) draft.enqueueHostEvent(f.event(id), 80000)
    }),
  )
  for (let i = 0; i < 39; i++) f.commit(f.engine.prepareAdvance(250))
  assert.equal(f.events.length, 0)
  assert.equal(f.engine.snapshot().clockMs, 78000)
  f.commit(f.engine.prepareAdvance(0))
  assert.equal(f.events.length, 0)
  f.commit(f.engine.prepareAdvance(250))
  assert.deepEqual(
    f.events.map(x => x.holderId),
    ['npc-a', '0', 'npc-b'],
  )
  assert.equal(f.engine.snapshot().scheduled.length, 0)
})
test('typed NPC fatigue rejects null missing noncritter subtype and duplicate restored holders', () => {
  for (const id of [null, 'missing', 'wall', '']) {
    const f = fixture(),
      before = f.engine.snapshot()
    assert.throws(() => f.engine.prepareHostDraft((draft: any) => draft.enqueueHostEvent(f.event(id as any), 80000)), {
      code: id === 'missing' ? 'OBJECT_NOT_FOUND' : 'INVALID_TIMER',
    })
    assert.deepEqual(f.engine.snapshot(), before)
  }
  const f = fixture()
  assert.throws(
    () => f.engine.prepareHostDraft((draft: any) => draft.enqueueHostEvent({ ...f.event('npc-a'), subtype: 1 }, 80000)),
    { code: 'INVALID_TIMER' },
  )
  f.commit(
    f.engine.prepareHostDraft((draft: any) => {
      draft.enqueueHostEvent(f.event('npc-a'), 80000)
    }),
  )
  const duplicate = structuredClone(f.engine.snapshot())
  duplicate.scheduled.push({ ...duplicate.scheduled[0], id: 'call:' + duplicate.nextCall++ })
  assert.throws(() => f.engine.prepareRestore(duplicate), /Duplicate Fatigue/)
  f.objects.delete('npc-a')
  assert.throws(() => f.engine.prepareRestore(f.engine.snapshot()), /object|target/i)
})
test('late real Script participant failure rolls back both NPC timers and saved RNG before retry', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  let attempted = false
  const tx = f.engine.prepareHostDraft((draft: any) => {
    draft.random(1, 100)
    draft.enqueueHostEvent(f.event('npc-a'), 80000)
    draft.enqueueHostEvent(f.event('npc-b'), 80000)
    draft.enlist({
      apply() {
        attempted = true
        throw Error('late actual timer fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /late actual timer fault/)
  assert.equal(attempted, true)
  assert.deepEqual(f.engine.snapshot(), before)
  f.commit(
    f.engine.prepareHostDraft((draft: any) => {
      draft.enqueueHostEvent(f.event('npc-a'), 80000)
    }),
  )
  assert.equal(f.engine.snapshot().scheduled.length, 1)
})
