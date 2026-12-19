// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let run: typeof import('../src/server/combat/OriginalActorPostInterrupt').continueOriginalActorAfterInterrupt
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      entryPoints: [path.resolve(__dirname, '../src/server/combat/OriginalActorPostInterrupt.ts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  run = m.exports.continueOriginalActorAfterInterrupt
})
function fixture() {
  const calls: string[] = [],
    h: any = {
      guard: (body: () => unknown) => body(),
      sourceId: () => {
        calls.push('source')
        return 'npc'
      },
      objectType: () => {
        calls.push('type')
        return 16
      },
      localTurnActorEnabled: () => {
        calls.push('global')
        return 0
      },
      combatMode: () => {
        calls.push('combat')
        return 1
      },
      critterFlags2: () => {
        calls.push('DB')
        return 0
      },
      startFidget: () => {
        calls.push('fidget')
      },
    }
  return { h, calls }
}
test('4B4320 preserves NULL noncritter and changing second type reads before any actor policy or effect', () => {
  const f = fixture()
  f.h.sourceId = () => null
  run(f.h)
  assert.deepEqual(f.calls, [])
  const g = fixture()
  g.h.objectType = () => {
    g.calls.push('type')
    return 7
  }
  run(g.h)
  assert.deepEqual(g.calls, ['source', 'type', 'type'])
  const j = fixture()
  let read = 0
  j.h.objectType = () => {
    j.calls.push('type')
    return ++read === 1 ? 7 : 16
  }
  run(j.h)
  assert.deepEqual(j.calls, ['source', 'type', 'type', 'global', 'combat', 'fidget'])
})
test('4B4320 combat NPC reaches fidget lazily without reading DB and PC uses only the first type read', () => {
  const f = fixture()
  f.h.critterFlags2 = () => {
    throw Error('unreached DB')
  }
  run(f.h)
  assert.deepEqual(f.calls, ['source', 'type', 'type', 'global', 'combat', 'fidget'])
  const g = fixture()
  g.h.objectType = () => {
    g.calls.push('type')
    return 15
  }
  run(g.h)
  assert.deepEqual(g.calls, ['source', 'type', 'global', 'combat', 'fidget'])
})
test('4B4320 turn actor skips combat query and only DB2 forces fidget outside realtime combat', () => {
  for (const enabled of [0, 1])
    for (const flags of [0, 2]) {
      const f = fixture()
      f.h.localTurnActorEnabled = () => {
        f.calls.push('global')
        return enabled
      }
      f.h.combatMode = () => {
        assert.equal(enabled, 0)
        f.calls.push('combat')
        return 0
      }
      f.h.critterFlags2 = () => {
        f.calls.push('DB')
        return flags
      }
      run(f.h)
      assert.deepEqual(f.calls, [
        'source',
        'type',
        'type',
        'global',
        ...(enabled ? [] : ['combat']),
        'DB',
        ...(flags ? ['fidget'] : []),
      ])
    }
})
test('4B4320 refuses replay expired swallowed-fault accessor and asynchronous host ports', () => {
  const f = fixture()
  f.h.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(() => run(f.h), /guard.*replay/)
  const g = fixture()
  g.h.startFidget = () => {
    throw Error('owned fidget fault')
  }
  g.h.guard = (body: () => void) => {
    try {
      body()
    } catch {}
  }
  assert.throws(() => run(g.h), /owned fidget fault/)
  const j = fixture()
  let escaped: undefined | (() => void)
  j.h.guard = (body: () => void) => {
    escaped = body
  }
  assert.throws(() => run(j.h), /completed synchronous guard/)
  assert.throws(() => escaped!(), /expired guard/)
  assert.deepEqual(j.calls, [])
  const k = fixture()
  let touched = 0
  Object.defineProperty(k.h, 'objectType', {
    get() {
      touched++
      throw Error('supplier')
    },
  })
  assert.throws(() => run(k.h), /synchronous own port/)
  assert.equal(touched, 0)
  const l = fixture()
  l.h.startFidget = async () => {
    touched++
  }
  assert.throws(() => run(l.h), /synchronous own port/)
  assert.equal(touched, 0)
})
export type {}
