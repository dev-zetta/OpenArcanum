// SPDX-License-Identifier: GPL-3.0-or-later
// Pure controlled ports grant no Source, path, actor, World or draft authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Host = import('../src/server/combat/OriginalAttackContinuation').OriginalAttackContinuationHost
let canContinue: typeof import('../src/server/combat/OriginalAttackContinuation').canContinueOriginalAttack
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {canContinueOriginalAttack} from './@openarcanum/agate/src/server/combat/OriginalAttackContinuation'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'original-attack-continuation-tests.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  canContinue = compiled.exports.canContinueOriginalAttack
})
function fixture() {
  const trace: string[] = [],
    fields = new Map([
      ['target:13', 0],
      ['source:14f', 16],
      ['target:14f', 15],
      ['source:14', 0],
      ['source:db', 0],
    ]),
    point = { low: 50, high: 75 }
  let blocker: string | null = null,
    probe = 1,
    lastAt: Readonly<{ low: number; high: number }> | null = null,
    fault: unknown
  const host: Host = {
    guard: body => {
      try {
        return body()
      } catch (error) {
        fault = error
        throw error
      }
    },
    assertionFailed(address, line, expression) {
      trace.push(`assert:${address}:${line.toString(16)}:${expression}`)
    },
    sourceActive: id => {
      trace.push('active:' + id)
      return 1
    },
    intField: (id, n) => {
      const key = id + ':' + n.toString(16)
      trace.push('field:' + key)
      assert.equal(fields.has(key), true, 'unexpected native field ' + key)
      return fields.get(key)!
    },
    isDead: id => {
      trace.push('dead:' + id)
      return 0
    },
    location: id => {
      trace.push('location:' + id)
      return point
    },
    obstruction: (id, at) => {
      trace.push('obstruction:' + id)
      lastAt = at
      return { blockerId: blocker }
    },
    probePath: (id, at, initial, mode) => {
      trace.push('path:' + id)
      assert.equal(at === lastAt, true, 'reuse actual captured native LOCATION')
      assert.deepEqual(at, { low: 50, high: 75 })
      assert.deepEqual(Object.keys(initial), ['field00', 'fieldE0', 'fieldE4', 'fieldD4', 'fieldD8', 'fieldD0'])
      assert.deepEqual(Object.values(initial), [0, 0, 0, 0, 0, 0])
      assert.equal(Object.isFrozen(initial), true)
      assert.equal(mode, 1)
      return probe
    },
  }
  return {
    host,
    trace,
    fields,
    point,
    setBlocker: (id: string | null) => {
      blocker = id
    },
    setProbe: (value: number) => {
      probe = value
    },
    fault: () => fault,
  }
}
const validPrefix = [
  'active:source',
  'field:target:13',
  'field:source:14f',
  'active:source',
  'field:target:14f',
  'dead:target',
  'field:source:14',
]
test('native4294F0 NULL assertions preserve order and normal false without querying actors', () => {
  const f = fixture()
  assert.equal(canContinue(null, null, f.host), 0)
  assert.deepEqual(f.trace, [
    'assert:004294F0:1a5b:sourceObj != OBJ_HANDLE_NULL',
    'assert:004294F0:1a5c:targetObj != OBJ_HANDLE_NULL',
  ])
  const second = fixture()
  assert.equal(canContinue('source', null, second.host), 0)
  assert.deepEqual(second.trace, ['assert:004294F0:1a5c:targetObj != OBJ_HANDLE_NULL'])
})
test('native4294F0 initial source and target flag failures short circuit before later getters', () => {
  const inactive = fixture()
  inactive.host.sourceActive = id => {
    inactive.trace.push('active:' + id)
    return 0
  }
  assert.equal(canContinue('source', 'target', inactive.host), 0)
  assert.deepEqual(inactive.trace, ['active:source'])
  for (const flags of [1, 2, 3]) {
    const f = fixture()
    f.fields.set('target:13', flags)
    assert.equal(canContinue('source', 'target', f.host), 0)
    assert.deepEqual(f.trace, ['active:source', 'field:target:13'])
  }
})
test('native4294F0 Critter repeat and target death checks are distinct ordered native queries', () => {
  const f = fixture()
  let calls = 0
  f.host.sourceActive = id => {
    f.trace.push('active:' + id)
    return ++calls === 1 ? 1 : 0
  }
  assert.equal(canContinue('source', 'target', f.host), 0)
  assert.deepEqual(f.trace, validPrefix.slice(0, 4))
  const dead = fixture()
  dead.host.isDead = id => {
    dead.trace.push('dead:' + id)
    return -1
  }
  assert.equal(canContinue('source', 'target', dead.host), 0)
  assert.deepEqual(dead.trace, validPrefix.slice(0, 6))
})
test('native4294F0 clear ray preserves double Source active and skips DB and path work', () => {
  const f = fixture()
  assert.equal(canContinue('source', 'target', f.host), 1)
  assert.deepEqual(f.trace, [...validPrefix, 'location:target', 'obstruction:source'])
})
test('native4294F0 non-Critters skip only their conditional repeat and death getters', () => {
  const f = fixture()
  f.fields.set('source:14f', 5)
  f.fields.set('target:14f', 3)
  assert.equal(canContinue('source', 'target', f.host), 1)
  assert.deepEqual(f.trace, [
    'active:source',
    'field:target:13',
    'field:source:14f',
    'field:target:14f',
    'field:source:14',
    'location:target',
    'obstruction:source',
  ])
})
test('native4294F0 Spell4 requires fresh DB400 and refusal precedes target location or ray', () => {
  const blocked = fixture()
  blocked.fields.set('source:14', 4)
  assert.equal(canContinue('source', 'target', blocked.host), 0)
  assert.deepEqual(blocked.trace, [...validPrefix, 'field:source:db'])
  const allowed = fixture()
  allowed.fields.set('source:14', 4)
  allowed.fields.set('source:db', 0x400)
  assert.equal(canContinue('source', 'target', allowed.host), 1)
  assert.deepEqual(allowed.trace, [...validPrefix, 'field:source:db', 'location:target', 'obstruction:source'])
})
test('native4294F0 target blocker ignores ray cost and skips fallback path regardless of scalar cost', () => {
  const f = fixture()
  let ignored = 0
  f.host.obstruction = (id, at) => {
    f.trace.push('obstruction:' + id)
    return Object.defineProperty({ blockerId: 'target' }, 'value', {
      get() {
        ignored++
        throw Error('ignored ray cost must not be read')
      },
    })
  }
  assert.equal(canContinue('source', 'target', f.host), 1)
  assert.equal(ignored, 0)
  assert.equal(
    f.trace.some(value => value.startsWith('path:')),
    false,
  )
})
test('native4294F0 non-target blocker reaches exact partial path initializer and native truthiness', () => {
  for (const [value, expected] of [
    [0, 0],
    [1, 1],
    [-3, 1],
  ] as const) {
    const f = fixture()
    f.setBlocker('other')
    f.setProbe(value)
    assert.equal(canContinue('source', 'target', f.host), expected)
    assert.deepEqual(f.trace, [...validPrefix, 'location:target', 'obstruction:source', 'path:source'])
  }
})
test('native4294F0 captures target LOCATION before obstruction and never rereads its changed source point', () => {
  const f = fixture()
  f.setBlocker('other')
  let at: Readonly<{ low: number; high: number }> | null = null
  f.host.obstruction = (_id, value) => {
    at = value
    f.point.low = 999
    f.point.high = 1000
    return { blockerId: 'other' }
  }
  f.host.probePath = (_id, value, initial, mode) => {
    assert.equal(value === at, true)
    assert.deepEqual(value, { low: 50, high: 75 })
    assert.equal(initial.fieldD0, 0)
    assert.equal(mode, 1)
    return 1
  }
  assert.equal(canContinue('source', 'target', f.host), 1)
})
test('native4294F0 reached faults remain in the supplied guard and unknown thenables dispatch nothing', async () => {
  const marker = Error('actual path provider fault'),
    f = fixture()
  f.setBlocker('other')
  f.host.probePath = () => {
    throw marker
  }
  try {
    canContinue('source', 'target', f.host)
  } catch (error) {
    assert.equal(error === marker, true)
  }
  assert.equal(f.fault() === marker, true)
  let calls = 0
  const thenable = Object.defineProperty({}, 'then', {
      get() {
        calls++
        throw Error('then getter')
      },
    }),
    proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('Proxy getter')
        },
        getPrototypeOf() {
          calls++
          throw Error('Proxy prototype')
        },
      },
    )
  for (const result of [thenable, proxy, () => {}, Promise.reject(Error('rejected native query'))]) {
    const x = fixture()
    x.host.sourceActive = () => result as any
    assert.throws(() => canContinue('source', 'target', x.host), { code: 'UNSUPPORTED_ORIGINAL_ATTACK_CONTINUATION' })
    assert.notEqual(x.fault(), undefined)
  }
  assert.equal(calls, 0)
  await Promise.resolve()
})
test('native4294F0 out handles and LOCATION reject accessors or Proxies without exposing their fields', () => {
  let calls = 0
  const bad = Object.defineProperty({}, 'blockerId', {
      get() {
        calls++
        return 'target'
      },
    }),
    proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('Proxy getter')
        },
        getPrototypeOf() {
          calls++
          throw Error('Proxy prototype')
        },
      },
    )
  for (const value of [bad, proxy]) {
    const f = fixture()
    f.host.obstruction = () => value as any
    assert.throws(() => canContinue('source', 'target', f.host), { code: 'UNSUPPORTED_ORIGINAL_ATTACK_CONTINUATION' })
  }
  for (const value of [
    Object.defineProperty({ high: 1 }, 'low', {
      get() {
        calls++
        return 1
      },
    }),
    proxy,
  ]) {
    const f = fixture()
    f.host.location = () => value as any
    assert.throws(() => canContinue('source', 'target', f.host), { code: 'UNSUPPORTED_ORIGINAL_ATTACK_CONTINUATION' })
  }
  assert.equal(calls, 0)
})
