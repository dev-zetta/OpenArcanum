// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric43CCA0 type4 ordering. Actual allocation, Script and world ownership
// are checked separately in the original-data destruction scene.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let destroy: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalProjectileDestruction'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'projectile-destruction-tests.ts',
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
  m._compile(r.outputFiles[0]!.text, m.filename)
  destroy = m.exports.destroyOriginalProjectile
})
function fixture() {
  const calls: string[] = [],
    state = { flags: 0x2000, depth: 0, maximumDepth: 0, allowed: true, network: 0, processing: true },
    host: any = {
      guard: (body: () => unknown) => body(),
      editorMode: () => {
        calls.push('editor')
        return false
      },
      objectFlags: () => {
        calls.push('flags')
        return state.flags
      },
      objectType: () => {
        calls.push('type')
        return 4
      },
      destroyHook: () => {
        calls.push('hook')
        return state.allowed
      },
      processingAllowed: () => {
        calls.push('allowed')
        return state.processing
      },
      multiplayerFlags: () => {
        calls.push('network')
        return state.network
      },
      notifyRemoteDestruction: () => {
        calls.push('remote')
      },
      enterProcessing: () => {
        calls.push('enter')
        state.depth++
        state.maximumDepth = Math.max(state.depth, state.maximumDepth)
      },
      redrawBeforeDestruction: () => {
        calls.push('redraw')
      },
      cancelAnimations: () => {
        calls.push('cancel')
        return 0
      },
      stopSpells: () => {
        calls.push('spells')
      },
      notifyDestroyed: () => {
        calls.push('notice')
      },
      releasePresentation: () => {
        calls.push('presentation')
      },
      setObjectFlags: (flags: number) => {
        calls.push('write')
        state.flags = flags
      },
      leaveProcessing: () => {
        calls.push('leave')
        state.depth--
      },
    }
  return { calls, state, host }
}
test('43CCA0 skips already Destroyed objects and a Destroy2 veto before processing or type reads', () => {
  const f = fixture()
  f.state.flags |= 1
  destroy(f.host)
  assert.deepEqual(f.calls, ['editor', 'flags'])
  const g = fixture()
  g.state.allowed = false
  destroy(g.host)
  assert.deepEqual(g.calls, ['editor', 'flags', 'hook'])
  assert.equal(g.state.flags, 0x2000)
  assert.equal(g.state.depth, 0)
})
test('43CCA0 ignores cancellation refusal and marks from a fresh flags word after cleanup', () => {
  const f = fixture()
  f.host.cancelAnimations = () => {
    f.calls.push('cancel')
    f.state.flags |= 0x20
    return 0
  }
  destroy(f.host)
  assert.deepEqual(f.calls, [
    'editor',
    'flags',
    'hook',
    'allowed',
    'enter',
    'redraw',
    'type',
    'cancel',
    'spells',
    'notice',
    'presentation',
    'flags',
    'write',
    'leave',
  ])
  assert.equal(f.state.flags, 0x2021)
  assert.equal(f.state.depth, 0)
})
test('43CCA0 preserves recursive cleanup order and balances both processing intervals', () => {
  const f = fixture()
  let nested = false
  f.host.cancelAnimations = () => {
    f.calls.push('cancel')
    if (!nested) {
      nested = true
      destroy(f.host)
    }
    return 1
  }
  destroy(f.host)
  assert.equal(f.state.maximumDepth, 2)
  assert.equal(f.state.depth, 0)
  assert.equal(f.state.flags, 0x2001)
  assert.equal(f.calls.filter(v => v === 'hook').length, 2)
  assert.equal(f.calls.filter(v => v === 'notice').length, 2)
  assert.equal(f.calls.filter(v => v === 'write').length, 2)
  const innerWrite = f.calls.indexOf('write')
  assert.equal(f.calls.slice(innerWrite + 1).includes('presentation'), true)
})
test('43CCA0 reaches its server peer notification only after the processing gate refuses', () => {
  const f = fixture()
  f.state.processing = false
  f.state.network = 2
  destroy(f.host)
  assert.equal(f.calls.indexOf('remote') < f.calls.indexOf('enter'), true)
  assert.equal(f.state.flags, 0x2001)
  const g = fixture()
  g.state.processing = true
  g.host.multiplayerFlags = () => {
    throw Error('unreached network read')
  }
  destroy(g.host)
})
test('43CCA0 rejects a non-projectile after the reached preamble without pretending to finish', () => {
  const f = fixture()
  f.host.objectType = () => 5
  assert.throws(() => destroy(f.host), /type4/)
  assert.equal(f.state.flags, 0x2000)
  assert.equal(f.calls.includes('presentation'), false)
})
test('43CCA0 refuses forged hosts accessors async ports and ignored-result objects without dispatching traps', () => {
  let touched = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign supplier')
      },
    },
  )
  assert.throws(() => destroy(foreign))
  assert.equal(touched, 0)
  const f = fixture()
  Object.defineProperty(f.host, 'destroyHook', {
    get() {
      touched++
      return () => true
    },
  })
  assert.throws(() => destroy(f.host), /port/)
  assert.equal(touched, 0)
  const g = fixture()
  g.host.cancelAnimations = async () => {
    touched++
    return 1
  }
  assert.throws(() => destroy(g.host), /port/)
  assert.equal(touched, 0)
  const h = fixture()
  h.host.releasePresentation = () => foreign
  assert.throws(() => destroy(h.host), /void/)
  assert.equal(touched, 0)
})
test('43CCA0 observes a rejected native Promise while refusing asynchronous mutation', async () => {
  const f = fixture()
  f.host.releasePresentation = () => Promise.reject(Error('owned rejected promise'))
  assert.throws(() => destroy(f.host), /synchronous/)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.state.flags, 0x2000)
  assert.equal(f.calls.includes('write'), false)
})
test('43CCA0 refuses guard substitution and reentry without a successful scalar completion', () => {
  const f = fixture()
  f.host.guard = () => undefined
  assert.throws(() => destroy(f.host), /guard/)
  assert.deepEqual(f.calls, [])
  const g = fixture()
  g.host.guard = (body: () => unknown) => {
    body()
    body()
  }
  assert.throws(() => destroy(g.host), /replay/)
})
