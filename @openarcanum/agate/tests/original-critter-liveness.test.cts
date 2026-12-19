// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './@openarcanum/agate/src/shared/scripting/OriginalCritterConditions'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'liveness-controls.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(s: string, p: string): void
    }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(r.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture(o: any = {}) {
  const events: any[] = [],
    host = {
      guard: (fn: () => any) => fn(),
      objectFlags: () => {
        events.push('flags')
        return o.flags ?? 0
      },
      objectType: () => {
        events.push('type')
        return o.types?.shift() ?? o.type ?? 16
      },
      critterFlags: () => {
        events.push('critter')
        return o.critter ?? 0
      },
      spellFlags: () => {
        events.push('spell')
        return o.spell ?? 0
      },
      currentHp: () => {
        events.push('hp')
        return o.hp ?? 4
      },
      currentFatigue: () => {
        events.push('fatigue')
        return o.fp ?? 7
      },
    }
  return {
    host,
    events,
    run: () => api.originalCritterCanAct('actor', host),
    unconscious: (id: string | null = 'actor') => api.originalCritterIsUnconscious(id, host),
  }
}
test('native death uses signed current HP and NULL independently of life labels', () => {
  for (const value of [null, -2147483648, -1, 0]) assert.equal(api.originalCritterIsDead(value), true)
  for (const value of [1, 2147483647]) assert.equal(api.originalCritterIsDead(value), false)
  assert.throws(() => api.originalCritterIsDead(2147483648), /HP/)
})
test('native unconscious NULL and non-Critter checks stay lazy and NPC type is reread', () => {
  const nil = fixture()
  assert.equal(nil.unconscious(null), true)
  assert.deepEqual(nil.events, [])
  const item = fixture({ type: 5 })
  assert.equal(item.unconscious(), true)
  assert.deepEqual(item.events, ['type', 'type'])
  const pc = fixture({ type: 15 })
  assert.equal(pc.unconscious(), false)
  assert.deepEqual(pc.events, ['type', 'critter', 'fatigue'])
  const changed = fixture({ types: [5, 16] })
  assert.equal(changed.unconscious(), false)
  assert.deepEqual(changed.events, ['type', 'type', 'critter', 'fatigue'])
})
test('native unconscious flag4 suppresses fatigue reads while zero and negative fatigue otherwise qualify', () => {
  const protectedActor = fixture({ critter: 4, fp: -10 })
  assert.equal(protectedActor.unconscious(), false)
  assert.deepEqual(protectedActor.events, ['type', 'type', 'critter'])
  for (const fp of [0, -1, -2147483648]) assert.equal(fixture({ fp }).unconscious(), true)
})
test('native canAct flags HP fatigue posture and spell guards preserve original short-circuit order', () => {
  const disabled = fixture({ flags: 2 })
  assert.equal(disabled.run(), 0)
  assert.deepEqual(disabled.events, ['flags'])
  const dead = fixture({ hp: 0 })
  assert.equal(dead.run(), 0)
  assert.deepEqual(dead.events, ['flags', 'hp'])
  const asleep = fixture({ fp: 0 })
  assert.equal(asleep.run(), 0)
  assert.deepEqual(asleep.events, ['flags', 'hp', 'type', 'type', 'critter', 'fatigue'])
  const prone = fixture({ critter: 0x20 })
  assert.equal(prone.run(), 0)
  assert.equal(prone.events.includes('spell'), false)
  const blocked = fixture({ spell: 0x10000 })
  assert.equal(blocked.run(), 0)
  assert.equal(blocked.events.at(-1), 'spell')
})
test('native canAct permits fatigue-empty flag4 and reads fresh critter flags again after unconscious predicate', () => {
  const f = fixture({ fp: 0, critter: 4 })
  assert.equal(f.run(), 1)
  assert.deepEqual(f.events, ['flags', 'hp', 'type', 'type', 'critter', 'critter', 'spell'])
  let n = 0
  f.events.length = 0
  f.host.critterFlags = () => {
    f.events.push('critter')
    return n++ === 0 ? 4 : 0x60
  }
  assert.equal(f.run(), 0)
  assert.equal(f.events.includes('spell'), false)
})
test('native liveness rejects invalid and asynchronous scalar ports rather than treating them as alive', () => {
  const f = fixture()
  f.host.currentHp = (() => Promise.resolve(4)) as any
  assert.throws(() => f.run(), /resource/)
  const g = fixture({ fp: 2147483648 })
  assert.throws(() => g.run(), /resource/)
})
