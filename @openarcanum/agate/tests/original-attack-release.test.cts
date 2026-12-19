// SPDX-License-Identifier: GPL-3.0-or-later
// Native callback composition with controlled ports; no Source attack admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents:
        "export * from './@openarcanum/agate/src/server/combat/OriginalAttackRelease';export * from './@openarcanum/agate/src/server/combat/OriginalAttackResolution';export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
      resolveDir: root,
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const events: unknown[] = [],
    context = {
      flags: 0x80000200,
      attackerId: 'actor',
      weaponId: 'bow',
      skill: 0,
      targetId: 'target',
      originalTargetId: 'target',
      field30Id: 'actor',
      targetLocation: { low: 3, high: 4 },
      hitLocation: 0,
      damage: [0, 0, 0, 0, 0],
      damageFlags: 0,
      totalDamage: 0,
      difficulty: undefined,
      uninterpreted: { '04': undefined },
    },
    host: any = {
      guard: <T,>(body: () => T) => body(),
      sourceId() {
        events.push('source')
        return 'actor'
      },
      targetId() {
        events.push('target')
        return 'target'
      },
      frameHitLocation() {
        events.push('location')
        return 3
      },
      targetFlags(id: string) {
        events.push(['flags', id])
        return 0
      },
      assertion(line: number, role: string) {
        events.push(['assertion', line, role])
      },
      debugBreak() {
        events.push('break')
      },
      initializeContext(source: string, target: string) {
        events.push(['initialize', source, target])
        return context
      },
      resolveContext(row: any) {
        events.push(['resolve', row.flags, row.hitLocation])
        return 0
      },
    }
  return { host, context, events }
}
function engine() {
  return new api.Engine({
    host: { getObject: () => null, isOff: () => false, prepareObjectWrites: () => ({ apply() {}, rollback() {} }) },
    resolver: { contentIdentity: 'owned-native-release-order', resolve: () => undefined },
  })
}
test('native release wrapper preserves initialized context while installing caller hit-location and both50000 flags', () => {
  const f = fixture(),
    point = f.context.targetLocation,
    opaque = f.context.uninterpreted
  let same = false
  f.host.resolveContext = (row: any) => {
    same = row === f.context
    return 3
  }
  assert.equal(api.releaseOriginalAttack('actor', 'target', 2, f.host), undefined)
  assert.equal(same, true)
  assert.equal(f.context.flags, 0x80050200)
  assert.equal(f.context.hitLocation, 2)
  assert.equal(f.context.targetLocation === point, true)
  assert.equal(f.context.uninterpreted === opaque, true)
  assert.equal(f.context.difficulty, undefined)
})
test('native frame release suppresses Off and destroyed targets but still reports callback success', () => {
  for (const flags of [1, 2, 3, -1]) {
    const f = fixture()
    f.host.targetFlags = () => flags
    assert.equal(api.releaseOriginalAttackFromFrame(f.host), 1)
    assert.deepEqual(f.events, ['source', 'target', 'location'])
    assert.equal(f.context.flags, 0x80000200)
  }
  const other = fixture()
  other.host.targetFlags = () => 4
  assert.equal(api.releaseOriginalAttackFromFrame(other.host), 1)
  assert.deepEqual(other.events.slice(-2), [
    ['initialize', 'actor', 'target'],
    ['resolve', 0x80050200, 3],
  ])
})
test('native frame callback captures every operand before its ordered assertions and refuses missing operands', () => {
  const f = fixture()
  f.host.sourceId = () => {
    f.events.push('source')
    return null
  }
  f.host.targetId = () => {
    f.events.push('target')
    return null
  }
  f.host.frameHitLocation = () => {
    f.events.push('location')
    return -1
  }
  assert.equal(api.releaseOriginalAttackFromFrame(f.host), 0)
  assert.deepEqual(f.events, [
    'source',
    'target',
    'location',
    ['assertion', 0x1db4, 'source'],
    'break',
    ['assertion', 0x1db5, 'target'],
    'break',
    ['assertion', 0x1db6, 'hitLocation'],
    'break',
  ])
  const valid = fixture()
  valid.host.debugBreak = () => {
    throw new Error('must not assert')
  }
  assert.equal(api.releaseOriginalAttackFromFrame(valid.host), 1)
})
test('native callback returns1 after a false3170 without losing its reached hit-location RNG', () => {
  const f = fixture(),
    e = engine(),
    before = e.snapshot(),
    order: string[] = []
  f.host.frameHitLocation = () => 0
  const tx = e.prepareDraft((draft: any) => {
    f.host.guard = (body: () => unknown) => draft.guard(body)
    f.host.resolveContext = (ctx: any) =>
      api.resolveOriginalAttack(
        {
          guard: (body: () => unknown) => draft.guard(body),
          objectType() {
            order.push('type')
            return 'Npc'
          },
          random(lo: number, hi: number) {
            order.push('random')
            return draft.random(lo, hi)
          },
          consumeAmmo() {
            order.push('ammo-false')
            return false
          },
          itemSound() {
            order.push('sound')
            return 12
          },
          playSound() {
            order.push('play')
          },
          handleNpcInsufficientAmmo() {
            order.push('empty')
          },
        },
        ctx,
      )
    assert.equal(api.releaseOriginalAttackFromFrame(f.host), 1)
  })
  assert.deepEqual(e.snapshot(), before)
  assert.deepEqual(order, ['type', 'random', 'ammo-false', 'sound', 'play', 'type', 'empty'])
  assert.ok(f.context.hitLocation >= 0 && f.context.hitLocation <= 3)
  tx.commit()
  tx.flushEffects()
  assert.notDeepEqual(e.snapshot(), before)
  e.dispose()
})
test('caught release failure poisons the real draft and rolls back prior staged effects', () => {
  const e = engine(),
    f = fixture(),
    before = e.snapshot()
  let applied = 0
  assert.throws(
    () =>
      e.prepareDraft((draft: any) => {
        f.host.guard = (body: () => unknown) => draft.guard(body)
        f.host.resolveContext = () => {
          draft.random(1, 100)
          draft.enlist({
            apply() {
              applied = 1
            },
            rollback() {
              applied = 0
            },
          })
          throw new Error('owned release fault')
        }
        try {
          api.releaseOriginalAttackFromFrame(f.host)
        } catch {}
      }),
    /owned release fault|draft|operation/i,
  )
  assert.equal(applied, 0)
  assert.deepEqual(e.snapshot(), before)
  e.dispose()
})
test('native release rejects forged context accessors and proxy traps before mutation or resolution', () => {
  for (const mode of ['proxy', 'flags-accessor', 'hit-accessor', 'frozen']) {
    const f = fixture()
    let traps = 0
    const context =
      mode === 'proxy'
        ? new Proxy(f.context, {
            get() {
              traps++
              throw new Error('proxy')
            },
            getOwnPropertyDescriptor() {
              traps++
              throw new Error('proxy')
            },
          })
        : mode === 'flags-accessor'
          ? Object.defineProperty({ ...f.context }, 'flags', {
              get() {
                traps++
                return 0
              },
            })
          : mode === 'hit-accessor'
            ? Object.defineProperty({ ...f.context }, 'hitLocation', {
                set() {
                  traps++
                },
              })
            : Object.freeze({ ...f.context })
    f.host.initializeContext = () => context
    assert.throws(() => api.releaseOriginalAttack('actor', 'target', 0, f.host), /context|DATA/)
    assert.equal(traps, 0)
    assert.equal(f.events.length, 0)
  }
})
test('native release rejects nonnumeric port results without consulting coercion or thenable accessors', () => {
  const f = fixture()
  let traps = 0
  f.host.targetFlags = () =>
    Object.defineProperty({}, 'valueOf', {
      get() {
        traps++
        throw new Error('coercion')
      },
    })
  assert.throws(() => api.releaseOriginalAttackFromFrame(f.host), /DWORD/)
  assert.equal(traps, 0)
  f.host.targetFlags = () => 0
  f.host.resolveContext = () =>
    Object.defineProperty({}, 'then', {
      get() {
        traps++
        throw new Error('then')
      },
    })
  assert.throws(() => api.releaseOriginalAttackFromFrame(f.host), /signed32/)
  assert.equal(traps, 0)
})
export type {}
