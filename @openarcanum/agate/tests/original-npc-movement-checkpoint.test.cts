// SPDX-License-Identifier: GPL-3.0-or-later
// Owned JSON-only persistence fixtures. These rows grant no Source actor,
// factory, runtime key, physical slot, callback, motion or restore capability.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalNpcMovementCheckpoint'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)),
  normal = (value: unknown) => JSON.parse(JSON.stringify(value)),
  A = 'Map/Sector/1/1/Npc/A.json',
  B = 'Map/Sector/1/1/Npc/B.json'
const budget = () => ({ ageMs: null, count: 0, elapsed: 0 })
function motion(id: string, word = 672149520, queued = false): any {
  return {
    version: 1,
    profile: queued
      ? 'selected-source-npc17106-queued-motion-checkpoint-v1'
      : 'selected-source-npc17106-idle-checkpoint-v1',
    contentIdentity: 'a'.repeat(64),
    mapId: 'Map',
    sourcePath: id,
    revision: 0,
    location: [10, 20],
    currentAid: word,
    ...(queued
      ? {
          runRequested: false,
          locomotion: {
            version: 1,
            mode: null,
            direction: (word >>> 11) & 7,
            frame: 0,
            dueGameMs: null,
            screenOffset: [0, 0],
            awaitingCenter: false,
            segmentTarget: null,
          },
          segmentCompleted: false,
          native: false,
        }
      : {}),
  }
}
function run(id: string, external = false, slot = 0): any {
  return {
    version: 1,
    profile: 'source-npc-run-shared-checkpoint-v1',
    actorId: id,
    policy: {
      version: 1,
      profile: 'source-critter-native-run-mode0-v1',
      mode: 0,
      executionFlags: 0,
      rawCleanupMode: 0,
      rawInterruptMode: 0,
      actionAccounting: 'source-npc-inactive-action-accounting-v1',
      defaultDelayMs: null,
      npcSearchCountLimit: 10,
      npcSearchElapsedLimit: 250,
    },
    state: {
      actorId: id,
      active: external,
      flags: external ? 3 : 0,
      currentState: 0,
      frames: external
        ? [
            {
              goal: 7,
              target: { low: 20, high: 10 },
              opaque7: 1,
              blocker: null,
              rotation: -1,
              word: 0xffffffff,
              originalWord: 0xffffffff,
              runCounter: 0,
            },
          ]
        : [],
      path: {
        flags: 1,
        directions: Array(200).fill(0),
        index: 0,
        count: 0,
        ownerDepth: external ? -1 : 0,
        from: { low: 0, high: 0 },
        target: { low: 0, high: 0 },
        maximumSteps: 0,
        maximumLimit: 0,
        capacity: 200,
      },
      extraTarget: null,
      frameIntervalMs: 0,
      dueAnimationMs: external ? 5 : 0,
      process: external
        ? {
            origin: 'external',
            phase: 'cancel-events',
            callbacks: 0,
            animationMs: 0,
            eventMs: 5,
            scheduleBase: 'current',
            control: 0,
            delay: 0,
            yielding: false,
            cleanupIndex: 0,
            reverseChecked: false,
          }
        : null,
    },
    localGeneration: external ? 1 : 0,
    pump: {
      generation: external ? 1 : 0,
      activeCount: external ? 1 : 0,
      queuedType2: external ? 1 : 0,
      scheduled: external ? 1 : 0,
      consumed: 0,
      cancelled: 0,
      cancelCalls: 0,
      freed: 0,
      budgetInterrupts: 0,
      cancellationGeneration: null,
    },
    partial: 0,
    cell: external ? { slot, generation: 1, allocationSerial: slot } : null,
  }
}
const row = (id: string, queued = false, external = false, slot = 0) => ({
  sourcePath: id,
  motion: motion(id, id === B ? 723529728 : 672149520, queued),
  run: queued ? run(id, external, slot) : null,
})
const group = (actors = [row(A), row(B)]): any => ({
  version: 1,
  profile: 'source-npc-movement-registry-v1',
  budget: budget(),
  actors,
  externalOrder: [],
})

test('roster parser roundtrips distinct owned Human/HalfOgre physical images without minting runtime authority', () => {
  const input = group(),
    saved = copy(input),
    decoded = api.readOriginalNpcMovementSnapshot(input)
  assert.deepEqual(normal(decoded), input)
  assert.deepEqual(input, saved)
  assert.equal(
    Object.isFrozen(decoded) && Object.isFrozen(decoded.actors) && Object.isFrozen(decoded.actors[0].motion),
    true,
  )
  assert.equal(Object.hasOwn(decoded.actors[0], 'actor'), false)
  assert.equal(Object.hasOwn(decoded.actors[0], 'key'), false)
})
test('one budget is reconstructed into both strict Queue images and absent from every durable actor row', () => {
  const input = group([row(A, true), row(B, true)])
  input.budget = { ageMs: 2147, count: 3, elapsed: 250 }
  const decoded = api.readOriginalNpcMovementSnapshot(input)
  for (const actor of decoded.actors) {
    assert.equal(Object.hasOwn(actor.run, 'budget'), false)
    const image = api.npcMovementRunImage(actor.run, decoded.budget)
    assert.deepEqual(image.budget, input.budget)
    assert.equal(image.actorId, actor.sourcePath)
  }
  assert.equal(api.npcMovementRunImage(null, decoded.budget), null)
  const duplicate = copy(input)
  duplicate.actors[1].run.budget = budget()
  assert.throws(() => api.readOriginalNpcMovementSnapshot(duplicate), /exact own DATA fields/)
})
test('external cleanup order preserves supplied first-call order and exactly joins actual decoded external rows', () => {
  const input = group([row(A, true, true, 0), row(B, true, true, 1)])
  input.externalOrder = [B, A]
  assert.deepEqual(api.readOriginalNpcMovementSnapshot(input).externalOrder, [B, A])
  for (const order of [[A], [A, A], [A, 'foreign'], [A, B, 'foreign']]) {
    const bad = copy(input)
    bad.externalOrder = order
    assert.throws(() => api.readOriginalNpcMovementSnapshot(bad), /external cleanup actor|external cleanup/)
  }
  const noExternal = group([row(A, true), row(B, true)])
  noExternal.externalOrder = [A]
  assert.throws(() => api.readOriginalNpcMovementSnapshot(noExternal), /foreign or duplicate/)
})
test('complete durable actor roster is bounded, unique and sorted independently from cleanup order', () => {
  for (const actors of [
    [],
    [row(B), row(A)],
    [row(A), row(A)],
    Array.from({ length: 129 }, (_, i) => row('Map/Npc/' + String(i).padStart(3, '0') + '.json')),
  ])
    assert.throws(() => api.readOriginalNpcMovementSnapshot(group(actors)), /bounded|unique sorted/)
  const maximum = group(Array.from({ length: 128 }, (_, i) => row('Map/Npc/' + String(i).padStart(3, '0') + '.json')))
  assert.equal(api.readOriginalNpcMovementSnapshot(maximum).actors.length, 128)
})
test('Source row identity must match both inner Motion and strict Queue actor identity', () => {
  const badMotion = group()
  badMotion.actors[0].motion.sourcePath = B
  assert.throws(() => api.readOriginalNpcMovementSnapshot(badMotion), /Motion actor differs/)
  const badRun = group([row(A, true)])
  badRun.actors[0].run.actorId = B
  badRun.actors[0].run.state.actorId = B
  assert.throws(() => api.readOriginalNpcMovementSnapshot(badRun), /Queue actor differs/)
  const wrongMotion = group([row(A, true)])
  wrongMotion.actors[0].motion = motion(A)
  assert.throws(() => api.readOriginalNpcMovementSnapshot(wrongMotion), /exact queued motion|queued motion/)
})
test('own-DATA readers reject proxies, getters, holes and extra fields without invoking an accessor', () => {
  assert.throws(() => api.readOriginalNpcMovementSnapshot(new Proxy(group(), {})), /plain own DATA/)
  let calls = 0
  const getter = group()
  Object.defineProperty(getter.actors[0], 'sourcePath', {
    enumerable: true,
    get() {
      calls++
      return A
    },
  })
  assert.throws(() => api.readOriginalNpcMovementSnapshot(getter), /own DATA/)
  assert.equal(calls, 0)
  const holes = group()
  delete holes.actors[0]
  assert.throws(() => api.readOriginalNpcMovementSnapshot(holes), /dense|hole/)
  const extra = group()
  extra.owner = {}
  assert.throws(() => api.readOriginalNpcMovementSnapshot(extra), /exact own DATA/)
  const order = group()
  order.externalOrder = Array(1)
  assert.throws(() => api.readOriginalNpcMovementSnapshot(order), /external|hole/)
})
test('shared relative search budget retains signed wrap age and refuses invalid fresh history', () => {
  const input = group()
  input.budget = { ageMs: -9, count: 11, elapsed: 251 }
  assert.deepEqual(api.readOriginalNpcMovementSnapshot(input).budget, input.budget)
  for (const value of [
    { ageMs: null, count: 1, elapsed: 0 },
    { ageMs: 0x80000000, count: 0, elapsed: 0 },
    { ageMs: 1, count: 0x80000000, elapsed: 0 },
  ]) {
    const bad = group()
    bad.budget = value
    assert.throws(() => api.readOriginalNpcMovementSnapshot(bad), /budget|bounded integer|uninitialized/)
  }
})
test('group format and child frames remain strict and no key or per-row budget field is accepted', () => {
  for (const change of [{ version: 2 }, { profile: 'selected-three-npcs' }, { externalOrder: null }])
    assert.throws(() => api.readOriginalNpcMovementSnapshot({ ...group(), ...change }), /profile|external/)
  const key = group([row(A, true)])
  key.actors[0].run.key = {}
  assert.throws(() => api.readOriginalNpcMovementSnapshot(key), /exact own DATA/)
  const frame = group([row(A, true, true)])
  frame.externalOrder = [A]
  frame.actors[0].run.state.currentState = 7
  assert.throws(() => api.readOriginalNpcMovementSnapshot(frame), /state index outside/)
})
export type {}
