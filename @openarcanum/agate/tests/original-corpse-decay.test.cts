// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict'),
  { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/combat/OriginalCorpseDecay') &
  typeof import('../src/server/combat/OriginalProjectileDestruction')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/combat/OriginalCorpseDecay';export * from './@openarcanum/agate/src/server/combat/OriginalProjectileDestruction'",
        resolveDir: root,
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(s: string, f: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(out.outputFiles[0]!.text, m.filename)
  api = m.exports
})
function fixture(type = 3, dead = 1) {
  const trace: string[] = [],
    host: import('../src/server/combat/OriginalCorpseDecay').OriginalCorpseDecayCallbackHost = {
      guard: fn => fn(),
      objectType: () => {
        trace.push('type')
        return type
      },
      isDead: () => {
        trace.push('dead')
        return dead
      },
      spillInventory: (_id, mode) => {
        assert.equal(mode, 1)
        trace.push('spill')
      },
      destroy: () => {
        trace.push('destroy')
      },
      nullTargetDiagnostic: () => {
        trace.push('null')
      },
      livingCritterDiagnostic: () => {
        trace.push('living')
      },
    }
  return { host, trace }
}
test('corpse24 preserves repeated type reads and skips dead/inventory ports for Scenery', () => {
  const f = fixture()
  assert.equal(api.dispatchOriginalCorpseDecay(f.host, 'blood'), 1)
  assert.deepEqual(f.trace, ['type', 'type', 'destroy'])
})
test('corpse24 spills dead Critter inventory before destruction and returns the original callback result', () => {
  for (const type of [15, 16]) {
    const f = fixture(type)
    assert.equal(api.dispatchOriginalCorpseDecay(f.host, 'body'), 1)
    assert.deepEqual(
      f.trace,
      type === 15 ? ['type', 'dead', 'spill', 'destroy'] : ['type', 'type', 'dead', 'spill', 'destroy'],
    )
  }
})
test('living Critters and null targets preserve distinct original diagnostic/results without destruction', () => {
  const f = fixture(16, 0)
  assert.equal(api.dispatchOriginalCorpseDecay(f.host, 'body'), 0)
  assert.deepEqual(f.trace, ['type', 'type', 'dead', 'living'])
  const n = fixture()
  assert.equal(api.dispatchOriginalCorpseDecay(n.host, null), 1)
  assert.deepEqual(n.trace, ['null'])
})
test('blood destruction preserves hook veto, ignored cancellation result and final fresh flag write', () => {
  const trace: string[] = [],
    state = { flags: 0, allow: true },
    h: import('../src/server/combat/OriginalProjectileDestruction').OriginalProjectileDestructionHost = {
      guard: fn => fn(),
      editorMode: () => false,
      objectFlags: () => state.flags,
      objectType: () => 3,
      destroyHook: () => {
        trace.push('hook')
        return state.allow
      },
      processingAllowed: () => true,
      multiplayerFlags: () => 0,
      notifyRemoteDestruction: () => {
        throw Error('offline')
      },
      enterProcessing: () => {
        trace.push('enter')
      },
      redrawBeforeDestruction: () => {
        trace.push('redraw')
      },
      cancelAnimations: () => {
        trace.push('cancel')
        state.flags |= 2
        return 0
      },
      stopSpells: () => {
        trace.push('spells')
      },
      notifyDestroyed: () => {
        trace.push('module')
      },
      releasePresentation: () => {
        trace.push('presentation')
      },
      setObjectFlags: n => {
        trace.push('flags')
        state.flags = n
      },
      leaveProcessing: () => {
        trace.push('leave')
      },
    }
  state.allow = false
  api.destroyOriginalScenery(h)
  assert.deepEqual(trace, ['hook'])
  trace.length = 0
  state.allow = true
  api.destroyOriginalScenery(h)
  assert.equal(state.flags, 3)
  assert.deepEqual(trace, ['hook', 'enter', 'redraw', 'cancel', 'spells', 'module', 'presentation', 'flags', 'leave'])
  trace.length = 0
  api.destroyOriginalScenery(h)
  assert.deepEqual(trace, [])
})
