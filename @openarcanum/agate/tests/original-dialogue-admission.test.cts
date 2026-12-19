// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalDialogueAdmissionHost } from '../src/server/dialogue/OriginalDialogueAdmission'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let evaluate: typeof import('../src/server/dialogue/OriginalDialogueAdmission').evaluateOriginalDialogueAdmission
before(async () => {
  const { build } = await import('esbuild'),
    file = path.resolve(__dirname, '../src/server/dialogue/OriginalDialogueAdmission.ts'),
    built = await build({
      entryPoints: [file],
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
    })
  const mod = new Module(file, module) as any
  mod.filename = file
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, file)
  evaluate = mod.exports.evaluateOriginalDialogueAdmission
})
function fixture(
  changes: Partial<{
    objectFlags: number
    type: number
    flags: number
    spellFlags: number
    spell58: boolean
    hp: number
    fatigue: number
    mode: number
    interrupt: 0 | 1
    current: string | null
  }> = {},
) {
  const state = {
      objectFlags: 0,
      type: 16,
      flags: 0,
      spellFlags: 0,
      spell58: false,
      hp: 20,
      fatigue: 20,
      mode: 0,
      interrupt: 1 as 0 | 1,
      current: null as string | null,
      ...changes,
    },
    calls: string[] = []
  const read = <T,>(name: string, value: () => T) => {
    calls.push(name)
    return value()
  }
  const host: OriginalDialogueAdmissionHost<string> = {
    guard: body => body(),
    objectFlags: () => read('flags', () => state.objectFlags),
    objectType: () => read('type', () => state.type),
    critterFlags: () => read('critter', () => state.flags),
    spellFlags: () => read('spells', () => state.spellFlags),
    hasActiveSpell: (_actor, id) => {
      assert.equal(id, 58)
      return read('spell58', () => state.spell58)
    },
    currentHitPoints: () => read('hp', () => state.hp),
    currentFatigue: () => read('fatigue', () => state.fatigue),
    aiMode: () => read('mode', () => state.mode),
    interrupt: (actor, priority, secondary, forced) => {
      assert.deepEqual([actor, priority, secondary, forced], ['npc', 2, 0, 0])
      return read('interrupt', () => state.interrupt)
    },
    currentInterlocutor: () => read('current', () => state.current),
    sameObject: (a, b) => read('same', () => a === b),
  }
  return { state, calls, host, run: (skip = 0) => evaluate(host, 'npc', 'pc', skip) }
}
test('allowed NPC admission preserves native call order and executes priority2 interruption', () => {
  const f = fixture()
  assert.equal(f.run(), 0)
  assert.deepEqual(f.calls, [
    'flags',
    'type',
    'critter',
    'spell58',
    'spells',
    'hp',
    'type',
    'type',
    'critter',
    'fatigue',
    'mode',
    'interrupt',
    'current',
  ])
})
test('object flags gate every type and all seventeen non-NPC types skip NPC providers', () => {
  for (let type = 0; type < 18; type++)
    if (type !== 16) {
      const f = fixture({ type, spell58: true, mode: 1, current: 'foreign' })
      assert.equal(f.run(), 0)
      assert.deepEqual(f.calls, ['flags', 'type'])
    }
  for (const objectFlags of [1, 2, 3, 0x80000002]) {
    const f = fixture({ objectFlags })
    assert.equal(f.run(), 5)
    assert.deepEqual(f.calls, ['flags'])
  }
})
test('disabled critter flags precede sleeping and spell58 precedes spell flags', () => {
  for (const flags of [0x20, 0x40, 0x2000, 0x3060]) {
    const f = fixture({ flags })
    assert.equal(f.run(), 5)
    assert.deepEqual(f.calls, ['flags', 'type', 'critter'])
  }
  const asleep = fixture({ flags: 0x1000, spell58: true })
  assert.equal(asleep.run(), 6)
  assert.equal(asleep.calls.includes('spell58'), false)
  const spell = fixture({ spell58: true, spellFlags: 0x10000 })
  assert.equal(spell.run(), 5)
  assert.equal(spell.calls.includes('spells'), false)
  const blocked = fixture({ spellFlags: 0x10000 })
  assert.equal(blocked.run(), 5)
  assert.equal(blocked.calls.includes('hp'), false)
})
test('a dead speaker uses the native bit25 exception without fatigue AI reaction or interruption', () => {
  for (const hp of [0, -1, -0x80000000])
    for (const speak of [false, true]) {
      const f = fixture({ hp, spellFlags: speak ? 0x2000000 : 0, mode: 1, current: 'foreign' })
      assert.equal(f.run(), speak ? 0 : 1)
      assert.deepEqual(f.calls, ['flags', 'type', 'critter', 'spell58', 'spells', 'hp'])
    }
})
test('fatigue-based unconsciousness and critter bit4 remain distinct from sleeping', () => {
  for (const fatigue of [0, -1]) {
    const f = fixture({ fatigue })
    assert.equal(f.run(), 6)
    assert.equal(f.calls.includes('mode'), false)
  }
  const invulnerable = fixture({ flags: 4, fatigue: -10 })
  assert.equal(invulnerable.run(), 0)
  assert.equal(invulnerable.calls.includes('fatigue'), false)
})
test('fighting and fleeing refuse before interruption while surrender still admits', () => {
  for (const mode of [1, 2]) {
    const f = fixture({ mode, current: 'foreign' })
    assert.equal(f.run(), 2)
    assert.equal(f.calls.includes('interrupt'), false)
  }
  const surrendered = fixture({ mode: 3, flags: 0x4000 })
  assert.equal(surrendered.run(), 0)
  assert.equal(surrendered.calls.includes('interrupt'), true)
  const denied = fixture({ interrupt: 0, current: 'foreign' })
  assert.equal(denied.run(), 3)
  assert.equal(denied.calls.includes('current'), false)
})
test('only an existing different interlocutor refuses after successful interruption', () => {
  for (const current of [null, 'pc', 'foreign']) {
    const f = fixture({ current })
    assert.equal(f.run(), current === 'foreign' ? 4 : 0)
    assert.equal(f.calls.includes('same'), current !== null)
  }
})
test('all nonzero native bypass words skip only AI and interruption', () => {
  for (const skip of [1, -1, 0x7fffffff, -0x80000000]) {
    const f = fixture({ mode: 1, interrupt: 0, current: 'foreign' })
    assert.equal(f.run(skip), 4)
    assert.equal(f.calls.includes('mode'), false)
    assert.equal(f.calls.includes('interrupt'), false)
    assert.equal(f.calls.at(-1), 'same')
  }
})
test('invalid asynchronous and nonnative provider results fault instead of inventing admission', () => {
  for (const edit of [
    (f: any) => (f.host.hasActiveSpell = () => Promise.resolve(false)),
    (f: any) => (f.host.interrupt = () => 2),
    (f: any) => (f.state.hp = NaN),
    (f: any) => (f.state.objectFlags = 2 ** 32),
  ]) {
    const f = fixture()
    edit(f)
    assert.throws(() => f.run())
  }
  assert.throws(() => fixture().run(0x80000000))
})
test('rejected asynchronous providers are consumed while admission still faults synchronously', async () => {
  for (const name of ['hasActiveSpell', 'currentInterlocutor', 'interrupt', 'currentHitPoints'] as const) {
    const f = fixture()
    ;(f.host as any)[name] = () => Promise.reject(Error('owned async provider'))
    assert.throws(() => f.run(), /synchronously/)
  }
  for (const name of ['objectType', 'critterFlags'] as const) {
    const f = fixture(),
      read = f.host[name]
    let calls = 0
    ;(f.host as any)[name] = (actor: string) =>
      ++calls === 1 ? read(actor) : Promise.reject(Error('owned async repeated provider'))
    assert.throws(() => f.run(), /synchronously/)
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})
