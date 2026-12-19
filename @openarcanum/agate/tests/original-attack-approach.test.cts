// SPDX-License-Identifier: GPL-3.0-or-later
// Owned native call-order controls; no Source movement/audio/word capability.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/agate/src/server/combat/OriginalAttackApproach'",
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'original-attack-approach-controls.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const events: any[] = [],
    state: any = {
      source: 'source',
      target: 'target',
      range: 1,
      distance: 60n,
      sourceAt: { low: 10, high: 20 },
      targetAt: { low: 70, high: 37 },
      rotation: 5,
      collision: 0,
      sound: 0,
      depth: 2,
      weapon: 'bow',
      weaponRange: 10,
    },
    record = (...args: any[]) => {
      events.push(args)
    },
    host: any = {
      guard<T>(body: () => T): T {
        return body()
      },
      sourceId() {
        record('source')
        return state.source
      },
      targetId() {
        record('target')
        return state.target
      },
      rangeData() {
        record('range')
        return state.range
      },
      assertionFailed(...args: any[]) {
        record('assert', ...args)
      },
      location(id: string) {
        record('location', id)
        return id === 'source' ? state.sourceAt : state.targetAt
      },
      distance(from: any, to: any) {
        record('distance', { ...from }, { ...to })
        return state.distance
      },
      rotation(from: any, to: any, target: string) {
        record('rotation', { ...from }, { ...to }, target)
        return state.rotation
      },
      collision(source: string, from: any, to: any, rotation: number) {
        record('collision', source, { ...from }, { ...to }, rotation)
        return state.collision
      },
      soundId() {
        record('sound')
        return state.sound
      },
      playSound(id: number, repeat: number, source: string) {
        record('play', id, repeat, source)
      },
      stackDepth() {
        record('depth')
        return state.depth
      },
      setFrameSound(index: number, value: number) {
        record('reset', index, value)
      },
      selectWeapon(source: string) {
        record('weapon', source)
        return state.weapon
      },
      weaponRange(weapon: string, source: string) {
        record('weaponRange', weapon, source)
        return state.weaponRange
      },
    }
  return { host, state, events }
}
test('native425130 actual far distance returns false before direction and collision queries', () => {
  const f = fixture()
  assert.equal(api.originalAttackNearTarget(f.host), 0)
  assert.deepEqual(f.events, [
    ['source'],
    ['target'],
    ['range'],
    ['location', 'target'],
    ['location', 'source'],
    ['distance', { low: 10, high: 20 }, { low: 70, high: 37 }],
  ])
})
test('native425130 near branch rereads source then target after distance and forwards the genuine collision result', () => {
  const f = fixture()
  f.state.distance = 1n
  const original = f.host.distance
  f.host.distance = (...args: any[]) => {
    const value = original(...args)
    f.state.sourceAt = { low: 11, high: 22 }
    f.state.targetAt = { low: 12, high: 23 }
    return value
  }
  assert.equal(api.originalAttackNearTarget(f.host), 1)
  assert.deepEqual(f.events.slice(-4), [
    ['location', 'source'],
    ['location', 'target'],
    ['rotation', { low: 11, high: 22 }, { low: 12, high: 23 }, 'target'],
    ['collision', 'source', { low: 11, high: 22 }, { low: 12, high: 23 }, 5],
  ])
  f.state.collision = -1
  assert.equal(api.originalAttackNearTarget(f.host), 0)
})
test('native425130 signed range and unsigned LOCATION halves retain native64 distance semantics', () => {
  const f = fixture()
  f.state.range = -1
  f.state.distance = 0n
  assert.equal(api.originalAttackNearTarget(f.host), 0)
  f.events.length = 0
  f.state.range = 0x7fffffff
  f.state.distance = 0xffffffffn
  f.state.targetAt = { low: -1, high: 0 }
  assert.equal(api.originalAttackNearTarget(f.host), 0)
  assert.deepEqual(f.events.at(-1), ['distance', { low: 10, high: 20 }, { low: 0xffffffff, high: 0 }])
  f.state.distance = 1
  assert.throws(() => api.originalAttackNearTarget(f.host), /signed64/)
})
test('native425130 captures frame range before independent NULL assertions and performs no spatial query', () => {
  const f = fixture()
  f.state.source = null
  f.state.target = null
  assert.equal(api.originalAttackNearTarget(f.host), 0)
  assert.deepEqual(f.events, [
    ['source'],
    ['target'],
    ['range'],
    ['assert', '00425130', 0xdcc, 'sourceObj != OBJ_HANDLE_NULL'],
    ['assert', '00425130', 0xdcd, 'targetObj != OBJ_HANDLE_NULL'],
  ])
})
test('native4296D0 sound minus1 is lazy while sound0 executes before clearing all reached frame sounds', () => {
  const f = fixture()
  f.state.sound = -1
  assert.equal(api.originalAttackApproachSound(f.host), 1)
  assert.deepEqual(f.events, [['source'], ['sound']])
  f.events.length = 0
  f.state.sound = 0
  assert.equal(api.originalAttackApproachSound(f.host), 1)
  assert.deepEqual(f.events, [
    ['source'],
    ['sound'],
    ['play', 0, 1, 'source'],
    ['depth'],
    ['reset', 0, -1],
    ['depth'],
    ['reset', 1, -1],
    ['depth'],
    ['reset', 2, -1],
    ['depth'],
  ])
})
test('native4296D0 rechecks the actual stack depth after sound and each reset with the native eight-frame bound', () => {
  const f = fixture()
  f.host.playSound = () => {
    f.events.push(['play'])
    f.state.depth = 0
  }
  f.host.setFrameSound = (index: number, value: number) => {
    f.events.push(['reset', index, value])
    if (index === 0) f.state.depth = 1
  }
  assert.equal(api.originalAttackApproachSound(f.host), 1)
  assert.deepEqual(
    f.events.filter(row => row[0] === 'reset'),
    [
      ['reset', 0, -1],
      ['reset', 1, -1],
    ],
  )
  f.state.depth = -1
  f.host.playSound = () => {}
  f.events.length = 0
  assert.equal(api.originalAttackApproachSound(f.host), 1)
  assert.equal(
    f.events.some(row => row[0] === 'reset'),
    false,
  )
  f.state.depth = 8
  assert.throws(() => api.originalAttackApproachSound(f.host), /eight-frame/)
})
test('native4296D0 NULL source reports its assertion and returns1 before sound or stack providers', () => {
  const f = fixture()
  f.state.source = null
  assert.equal(api.originalAttackApproachSound(f.host), 1)
  assert.deepEqual(f.events, [['source'], ['assert', '004296D0', 0x1aaa, 'selfObj != OBJ_HANDLE_NULL']])
})
test('native429AD0 chooses native61 or80 from fresh selected weapon range greater than1', () => {
  const f = fixture()
  assert.equal(api.originalAttackUsesRangedWeapon(f.host), 1)
  assert.deepEqual(f.events, [['source'], ['weapon', 'source'], ['weaponRange', 'bow', 'source']])
  for (const range of [-1, 0, 1]) {
    f.state.weaponRange = range
    assert.equal(api.originalAttackUsesRangedWeapon(f.host), 0)
  }
  f.events.length = 0
  f.state.weapon = null
  assert.equal(api.originalAttackUsesRangedWeapon(f.host), 0)
  assert.deepEqual(f.events, [['source'], ['weapon', 'source']])
  f.events.length = 0
  f.state.source = null
  assert.equal(api.originalAttackUsesRangedWeapon(f.host), 0)
  assert.deepEqual(f.events, [['source'], ['assert', '00429AD0', 0x1b60, 'sourceObj != OBJ_HANDLE_NULL']])
})
test('native approach rejects asynchronous or accessor LOCATION providers without dispatching their getters', () => {
  const f = fixture()
  let getters = 0
  f.state.targetAt = {
    get low() {
      getters++
      return 1
    },
    high: 0,
  }
  assert.throws(() => api.originalAttackNearTarget(f.host), /own DATA/)
  assert.equal(getters, 0)
  f.state.targetAt = { low: 1, high: 2 }
  const value = Promise.resolve(1)
  Object.defineProperty(value, 'constructor', {
    get() {
      getters++
      throw Error('constructor must not run')
    },
  })
  f.host.playSound = () => value
  assert.throws(() => api.originalAttackApproachSound(f.host), /synchronously/)
  assert.equal(getters, 0)
  assert.equal(
    f.events.some(row => row[0] === 'reset'),
    false,
  )
})
function containsMarker(error: any, marker: Error, seen = new Set<any>()): boolean {
  if (error === marker) return true
  if (!error || typeof error !== 'object' || seen.has(error)) return false
  seen.add(error)
  return (
    containsMarker(error.cause, marker, seen) ||
    (Array.isArray(error.errors) && error.errors.some((value: any) => containsMarker(value, marker, seen)))
  )
}
test('real Engine caught approach sound failure rolls back prior script state RNG and effects and permits retry', () => {
  const script = api.defineScript({
      id: 'owned:approach',
      name: 'approach',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(0).value = 41
          return api.flow.runDefault()
        },
      },
    }),
    engine = new api.Engine({
      host: {
        getObject() {
          return null
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
      resolver: {
        contentIdentity: 'owned-native-approach',
        resolve(id: string) {
          return id === 'owned:approach' ? script : undefined
        },
      },
    }),
    before = engine.snapshot(),
    marker = Error('actual sound owner failed')
  let committed = 0,
    published = 0,
    discarded = 0,
    caught = false,
    outer: any
  const prepare = (fault: boolean) =>
    engine.prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'owned:approach', entryLine: 0 })
      const f = fixture(),
        state = { plays: 0 }
      f.state.depth = 0
      f.host.guard = <T,>(body: () => T) => draft.guard(body)
      draft.enlist({
        apply() {
          committed = state.plays
        },
        rollback() {
          committed = 0
        },
        publish() {
          published++
        },
        discard() {
          discarded++
        },
      })
      f.host.playSound = () => {
        draft.random(1, 6)
        state.plays++
        if (fault) throw marker
      }
      try {
        api.originalAttackApproachSound(f.host)
      } catch (error) {
        caught = containsMarker(error, marker)
      }
    })
  try {
    try {
      prepare(true)
    } catch (error) {
      outer = error
    }
    assert.equal(caught, true)
    assert.equal(containsMarker(outer, marker), true)
    assert.equal(engine.phase, 'idle')
    assert.deepEqual(engine.snapshot(), before)
    assert.equal(committed, 0)
    assert.equal(published, 0)
    assert.equal(discarded, 1)
    const tx = prepare(false)
    tx.commit()
    assert.equal(committed, 1)
    assert.equal(engine.snapshot().shared.variables['owned:0'], 41)
    tx.flushEffects()
    assert.deepEqual(tx.publicationErrors, [])
    assert.equal(published, 1)
  } finally {
    engine.dispose()
  }
})

test('native4296D0 keeps negative non-sentinel sound ids and clears frames after muted playback returns minus1', () => {
  const f = fixture()
  f.state.sound = -2
  f.host.playSound = (id: number, repeat: number, source: string) => {
    f.events.push(['muted-play', id, repeat, source])
    return -1
  }
  assert.equal(api.originalAttackApproachSound(f.host), 1)
  assert.deepEqual(
    f.events.filter((row: any) => row[0] === 'muted-play'),
    [['muted-play', -2, 1, 'source']],
  )
  assert.deepEqual(
    f.events.filter((row: any) => row[0] === 'reset'),
    [
      ['reset', 0, -1],
      ['reset', 1, -1],
      ['reset', 2, -1],
    ],
  )
})
