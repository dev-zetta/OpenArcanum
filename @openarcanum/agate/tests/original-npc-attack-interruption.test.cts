// SPDX-License-Identifier: GPL-3.0-or-later
// Owned control fixtures; no synthetic Source enrollment or native allocation.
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
        contents:
          "export * from './server/authority/OriginalActorGoalData'\nexport * from './server/combat/OriginalAttackCallbacks'\nexport {default as Inputs,assertAuthorityOriginalSourceAttackInputsClosed} from './server/authority/AuthorityOriginalSourceAttackInputs'\nexport {default as Actors,interruptAuthorityOriginalActorAnimation} from './server/authority/AuthorityOriginalActorAnimation'",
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
const actor = { low: 17, high: 23 },
  target = { low: 41, high: 42 },
  request = () => api.patchOriginalAttackGoalTarget(api.initializeOriginalActorGoalData(actor, 18), target)

test('resumed 434B00 writes signed sound to DWORD38 without filling unknown stack words', () => {
  const data = request(),
    updated = api.patchOriginalAttackGoalSound(data, -1)
  assert.equal(updated.knownWords[38], 0xffffffff)
  assert.equal(data.knownWords[38], 0)
  assert.deepEqual(
    Object.keys(updated.knownWords).filter(k => updated.knownWords[k] !== data.knownWords[k]),
    ['38'],
  )
  assert.equal(updated.knownWords[4], target.low)
  assert.equal(updated.knownWords[5], target.high)
  assert.equal(Object.hasOwn(updated.knownWords, 1), false)
  assert.equal(Object.hasOwn(updated.knownWords, 39), false)
  assert.equal(api.patchOriginalAttackGoalSound(data, -0x80000000).knownWords[38], 0x80000000)
  assert.equal(Object.isFrozen(updated) && Object.isFrozen(updated.knownWords), true)
})
test('sound assignment requires actual initialized Attack18 DATA and signed32 input', () => {
  const data = request()
  for (const n of [0x80000000, -0x80000001, NaN, 1.5])
    assert.throws(() => api.patchOriginalAttackGoalSound(data, n), /signed sound/)
  assert.throws(() => api.patchOriginalAttackGoalSound({ ...data }, 1), /actual initialized/)
  assert.throws(() => api.patchOriginalAttackGoalSound(api.initializeOriginalActorGoalData(actor, 53), 1), /Attack18/)
})
test('request completion reads fresh actor flags before sound and failed registration cleanup', () => {
  const events: string[] = [],
    goal = {},
    preparation = { kind: 'interrupt', attacker: 'actor', current: 'current', goal, sound: -1 }
  const result = api.completeOriginalAttackGoalRequest(
    {
      guard: (f: () => number) => f(),
      intField: (id: string, key: number) => {
        assert.equal(id, 'current')
        assert.equal(key, 0xdb)
        events.push('fresh flags')
        return 0
      },
      setGoalSound: (g: object, sound: number) => {
        assert.equal(g === goal, true)
        assert.equal(sound, -1)
        events.push('sound')
      },
      addGoal: (g: object) => {
        assert.equal(g === goal, true)
        events.push('add')
        return 0
      },
      clearActorGoal: (id: string) => {
        assert.equal(id, 'actor')
        events.push('clear')
      },
    },
    preparation,
    1,
  )
  assert.equal(result, 0)
  assert.deepEqual(events, ['fresh flags', 'sound', 'add', 'clear'])
})
test('interruption refusal and fresh DB4 avoid sound registration and running effects', () => {
  for (const [interrupted, flags, expected] of [
    [0, 0, ['clear']],
    [1, 4, ['flags', 'clear']],
  ] as const) {
    const events: string[] = [],
      goal = {}
    assert.equal(
      api.completeOriginalAttackGoalRequest(
        {
          guard: (f: () => number) => f(),
          intField: () => {
            events.push('flags')
            return flags
          },
          setGoalSound: () => {
            throw Error('must not write sound')
          },
          addGoal: () => {
            throw Error('must not register')
          },
          clearActorGoal: () => {
            events.push('clear')
          },
        },
        { kind: 'interrupt', attacker: 'actor', current: 'actor', goal, sound: 0 },
        interrupted,
      ),
      0,
    )
    assert.deepEqual(events, expected)
  }
})
test('closed Source assertion uses its defining method and rejects fake receivers before suppliers', () => {
  let reads = 0
  const fake = Object.create(api.Inputs.prototype),
    foreign = new Proxy(
      {},
      {
        get() {
          reads++
          throw Error('foreign supplier')
        },
      },
    )
  Object.defineProperty(fake, 'assertClosedForInterruption', {
    get() {
      reads++
      throw Error('public shadow')
    },
  })
  assert.throws(() => api.assertAuthorityOriginalSourceAttackInputsClosed(fake, foreign, foreign, foreign))
  assert.equal(reads, 0)
})
test('captured actor interruption refuses forged receivers before World or draft suppliers', () => {
  let reads = 0
  const fake = Object.create(api.Actors.prototype),
    foreign = new Proxy(
      {},
      {
        get() {
          reads++
          throw Error('foreign supplier')
        },
      },
    )
  Object.defineProperty(fake, 'interrupt', {
    get() {
      reads++
      throw Error('public shadow')
    },
  })
  assert.throws(() => api.interruptAuthorityOriginalActorAnimation(fake, 'actor', 3, 0, 1, foreign))
  assert.equal(reads, 0)
})
