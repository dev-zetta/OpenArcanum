// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/combat/OriginalDamagePreparation';export {runOriginalTakingDamageHook} from './server/authority/OriginalTakingDamage';export {default as Engine} from './shared/scripting/ScriptEngine'",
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
function context() {
  return {
    flags: 0x50202,
    attackerId: 'archer',
    weaponId: 'bow',
    skill: 0,
    targetId: 'npc',
    originalTargetId: 'npc',
    field30Id: 'archer',
    targetLocation: undefined,
    hitLocation: 0,
    damage: [4, 0, 0, 0, 3],
    damageFlags: 0,
    totalDamage: 0,
    difficulty: undefined,
  }
}
function fixture(overrides: Record<string, any> = {}) {
  const fields: Record<number, number> = { 0x14f: 16, 0xda: 0, 0x14: 0, 0x13: 0, 0xdb: 0, 0x57: 0, 0x70: 0 },
    calls: any[] = [],
    h: any = {
      guard: (body: any) => body(),
      processingAllowed: () => true,
      forwardDamage: () => false,
      multiplayerFlags: () => 0,
      intField: (id: string, key: number) => {
        calls.push(['read', id, key])
        return key === 0x14f && id === 'bow' ? 5 : fields[key]
      },
      takingDamage: () => {
        calls.push(['taking'])
        return true
      },
      criticalEffects: () => {
        calls.push(['critical'])
      },
      resolveResistance: () => {
        calls.push(['resistance'])
      },
      attackerIsPc: () => false,
      difficulty: () => 1,
      currentHp: () => 55,
      ...overrides,
    }
  return { h, fields, calls }
}
const engine = () =>
  new api.Engine({
    seed: 37,
    resolver: {
      contentIdentity: 'owned-damage',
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
test('damage entry preserves forwarding client and NULL gates without inspecting an unreached packet', () => {
  let touches = 0
  const packet = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('packet')
      },
      getPrototypeOf() {
        touches++
        throw Error('packet')
      },
    },
  )
  const f = fixture({ processingAllowed: () => false, forwardDamage: () => true })
  assert.deepEqual(api.prepareOriginalImpactDamage(f.h, packet), { status: 'ignored', reason: 'forwarded' })
  assert.equal(touches, 0)
  f.h.forwardDamage = () => false
  assert.deepEqual(api.prepareOriginalImpactDamage(f.h, packet), { status: 'ignored', reason: 'legacy-client' })
  assert.equal(touches, 0)
  const c = context()
  c.targetId = null as any
  f.h.processingAllowed = () => true
  assert.equal(api.prepareOriginalImpactDamage(f.h, c).reason, 'null-target')
  assert.deepEqual(f.calls, [])
})
test('initial immunity precedes TakingDamage and Undead or Mechanical takes priority over stone', () => {
  for (const flags of [0, 4, 0x20000000]) {
    const c = context(),
      f = fixture({
        takingDamage: () => {
          assert.deepEqual(c.damage, flags ? [4, 0, 2, 3, 5] : [0, 0, 0, 0, 0])
          return false
        },
      })
    c.damage = [4, 1, 2, 3, 5]
    f.fields[0xda] = flags
    f.fields[0x14] = 0x10000
    assert.equal(api.prepareOriginalImpactDamage(f.h, c).reason, 'script-veto')
    assert.equal(
      f.calls.some(x => x[2] === 0x13),
      false,
    )
  }
})
test('post-hook object and nigh-invulnerable gates preserve veto and exact Uber permission', () => {
  const c = context(),
    f = fixture({
      takingDamage: () => {
        f.fields[0x13] = 0x400000
        return true
      },
    })
  assert.equal(api.prepareOriginalImpactDamage(f.h, c).reason, 'object-flags')
  assert.equal(
    f.calls.some(x => x[2] === 0xdb),
    false,
  )
  const blocked = context(),
    g = fixture()
  g.fields[0xdb] = 0x200
  blocked.totalDamage = 19
  assert.equal(api.prepareOriginalImpactDamage(g.h, blocked).reason, 'nigh-invulnerable')
  assert.deepEqual(blocked.damage, [0, 0, 0, 0, 0])
  assert.equal(blocked.totalDamage, 0)
  const allowed = context(),
    a = fixture()
  a.fields[0xdb] = 0x200
  a.fields[0x57] = 0x40000
  assert.equal(api.prepareOriginalImpactDamage(a.h, allowed).status, 'prepared')
})
test('critical transformation precedes resistance and local fire or armor effects do not rewrite packet flags', () => {
  const c = context(),
    f = fixture({
      criticalEffects: () => {
        f.calls.push(['critical'])
        c.damage[0] = 8
      },
      resolveResistance: () => {
        f.calls.push(['resistance'])
        assert.equal(c.damage[0], 8)
        c.damage[0] = 6
      },
    })
  c.flags |= 4
  c.damage[3] = 2
  const r = api.prepareOriginalImpactDamage(f.h, c)
  assert.equal(r.totalDamage, 8)
  assert.equal(r.effectFlags, 0x100000)
  assert.equal(c.damageFlags, 0)
  assert.equal(c.totalDamage, 0)
  assert.deepEqual(
    f.calls.filter(x => x[0] !== 'read'),
    [['taking'], ['critical'], ['resistance']],
  )
  const armor = context(),
    a = fixture()
  a.fields[0x70] = 0x100
  assert.equal(api.prepareOriginalImpactDamage(a.h, armor).effectFlags, 0x100000)
})
test('native total selection uses current HP lazily and multiplier priority and signed wrap are preserved', () => {
  for (const [flags, total] of [
    [0, 4],
    [8, 6],
    [0x10, 8],
    [0x20, 12],
    [0x38, 12],
    [1, 55],
    [5, 55],
  ]) {
    const c = context(),
      f = fixture({
        currentHp: () => {
          assert.notEqual(flags & 5, 0)
          return 55
        },
      })
    c.damageFlags = flags
    assert.equal(api.prepareOriginalImpactDamage(f.h, c).totalDamage, total)
  }
  const c = context(),
    f = fixture()
  c.damage = [0x7fffffff, 0, 1, 0, 0]
  assert.equal(api.prepareOriginalImpactDamage(f.h, c).totalDamage, -0x80000000)
})
test('PC difficulty adjusts before critical multipliers and a legacy client cannot invent an unwritten difficulty', () => {
  for (const [level, total] of [
    [0, 18],
    [1, 12],
    [2, 9],
    [7, 12],
  ]) {
    const c = context(),
      f = fixture({ attackerIsPc: () => true, difficulty: () => level })
    c.damageFlags = 0x20
    assert.equal(api.prepareOriginalImpactDamage(f.h, c).totalDamage, total)
    assert.equal(c.difficulty, level)
  }
  const c = context(),
    f = fixture({
      attackerIsPc: () => true,
      multiplayerFlags: () => 1,
      difficulty: () => {
        throw Error('client option')
      },
    })
  assert.throws(() => api.prepareOriginalImpactDamage(f.h, c), /signed32/)
  c.difficulty = 2
  assert.equal(api.prepareOriginalImpactDamage(f.h, c).totalDamage, 3)
})
test('native ports reject accessors proxies and asynchronous results without invoking unknown getters', async () => {
  let touches = 0
  const c = context(),
    f = fixture(),
    foreign = new Proxy(
      {},
      {
        get() {
          touches++
          throw Error('proxy')
        },
        getPrototypeOf() {
          touches++
          throw Error('proxy')
        },
      },
    )
  assert.throws(() => api.prepareOriginalImpactDamage(foreign, c))
  Object.defineProperty(f.h, 'processingAllowed', {
    get() {
      touches++
      throw Error('getter')
    },
  })
  assert.throws(() => api.prepareOriginalImpactDamage(f.h, c))
  assert.equal(touches, 0)
  const async = fixture({ processingAllowed: () => Promise.reject(Error('owned rejected promise')) })
  assert.throws(() => api.prepareOriginalImpactDamage(async.h, c), /synchronous result/)
  await new Promise(resolve => setImmediate(resolve))
})
test('TakingDamage recursion is shared between actors in one genuine engine and isolated between worlds', () => {
  const a = engine(),
    b = engine(),
    calls: string[] = []
  let allowed = false
  const second = b.prepareHostDraft((bd: any) => {
    const first = a.prepareHostDraft((ad: any) => {
      allowed = api.runOriginalTakingDamageHook(a, ad, () => {
        calls.push('A')
        assert.equal(
          api.runOriginalTakingDamageHook(a, ad, () => {
            calls.push('B')
            return false
          }),
          true,
        )
        assert.equal(
          api.runOriginalTakingDamageHook(b, bd, () => {
            calls.push('other-world')
            return true
          }),
          true,
        )
        return false
      })
    })
    first.rollback()
  })
  second.rollback()
  assert.equal(allowed, false)
  assert.deepEqual(calls, ['A', 'other-world'])
  a.dispose()
  b.dispose()
})
test('TakingDamage guard resets after a fault while caught faults still roll back actual script RNG', () => {
  const e = engine(),
    before = e.snapshot()
  assert.throws(() =>
    e.prepareHostDraft((d: any) => {
      d.random(1, 100)
      try {
        api.runOriginalTakingDamageHook(e, d, () => {
          throw Error('owned hook fault')
        })
      } catch {}
    }),
  )
  assert.deepEqual(e.snapshot(), before)
  let calls = 0
  const next = e.prepareHostDraft((d: any) => {
    assert.equal(
      api.runOriginalTakingDamageHook(e, d, () => {
        calls++
        return true
      }),
      true,
    )
  })
  next.rollback()
  assert.equal(calls, 1)
  e.dispose()
})
test('damage preparation faults roll back a real transaction without publishing its working context', () => {
  const e = engine(),
    snapshot = e.snapshot()
  let committed = context()
  const before = structuredClone(committed)
  assert.throws(
    () =>
      e.prepareHostDraft((d: any) => {
        const old = committed,
          candidate = structuredClone(committed)
        d.enlist({
          apply() {
            committed = candidate
          },
          rollback() {
            committed = old
          },
        })
        d.random(1, 100)
        const f = fixture({
          guard: (body: any) => d.guard(body),
          takingDamage: () =>
            api.runOriginalTakingDamageHook(e, d, () => {
              candidate.damage[0] = 11
              return true
            }),
          resolveResistance: () => {
            throw Error('owned unresolved resistance')
          },
        })
        api.prepareOriginalImpactDamage(f.h, candidate)
      }),
    /owned unresolved resistance/,
  )
  assert.deepEqual(committed, before)
  assert.deepEqual(e.snapshot(), snapshot)
  e.dispose()
})
export type {}
