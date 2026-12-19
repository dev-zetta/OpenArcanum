// SPDX-License-Identifier: GPL-3.0-or-later
//43CCA0 Critter branch. C/ASM evidence: private death-decay attempt1 and
//2026-11-09-critter-destruction attempt1. Numeric ports grant no live actor.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Host = import('../src/server/combat/OriginalCritterDestruction').OriginalCritterDestructionHost
let destroy: (host: Host) => void
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export * from './server/combat/OriginalCritterDestruction'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'critter-destruction-test.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  destroy = compiled.exports.destroyOriginalCritter
})
function fixture(type = 15) {
  const calls: string[] = [],
    state = {
      type,
      flags: 0x2000,
      allowed: true,
      processing: true,
      network: 0,
      depth: 0,
      maxDepth: 0,
      reaction: null as string | null,
    }
  const host: Host = {
    guard: body => body(),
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
      return state.type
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
      state.maxDepth = Math.max(state.maxDepth, state.depth)
    },
    redrawBeforeDestruction: () => {
      calls.push('redraw')
    },
    removeCritter: () => {
      calls.push('remove')
      return 0
    },
    cancelCritterAiEvents: () => {
      calls.push('ai10')
    },
    firstReactionPc: () => {
      calls.push('reaction')
      return state.reaction
    },
    notifyReactionPc: (pc, mode) => {
      calls.push('reaction-notice:' + pc + ':' + mode)
    },
    spillInvulnerableInventory: mode => {
      calls.push('protected:' + mode)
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
    setObjectFlags: flags => {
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
const prefix = ['editor', 'flags', 'hook', 'allowed', 'enter', 'redraw', 'type', 'remove', 'ai10']
const tail = ['protected:1', 'cancel', 'spells', 'notice', 'presentation', 'flags', 'write', 'leave']
test('PC destruction runs Critter removal AI10 protected spill and common cleanup in native order', () => {
  const f = fixture()
  destroy(f.host)
  assert.deepEqual(f.calls, [...prefix, ...tail])
  assert.equal(f.state.flags, 0x2001)
  assert.equal(f.state.depth, 0)
})
test('NPC destruction reads first reaction-PC entry and notifies that PC with mode0', () => {
  const f = fixture(16)
  f.state.reaction = 'original:reaction-pc'
  destroy(f.host)
  assert.deepEqual(f.calls, [...prefix, 'reaction', 'reaction-notice:original:reaction-pc:0', ...tail])
  assert.equal(f.calls.filter(x => x === 'type').length, 1)
})
test('NPC with no first reaction PC omits only the optional module callback', () => {
  const f = fixture(16)
  destroy(f.host)
  assert.deepEqual(f.calls, [...prefix, 'reaction', ...tail])
})
test('TYPE is captured once after redraw and retained even when removal changes its current value', () => {
  const f = fixture(16)
  f.host.removeCritter = () => {
    f.calls.push('remove')
    f.state.type = 3
    return 1
  }
  destroy(f.host)
  assert.deepEqual(f.calls, [...prefix, 'reaction', ...tail])
  assert.equal(f.state.flags, 0x2001)
})
test('PC never reads NPC reaction fields', () => {
  const f = fixture()
  f.host.firstReactionPc = () => {
    throw Error('unreached NPC field')
  }
  destroy(f.host)
  assert.equal(f.state.flags, 0x2001)
})
test('already Destroyed returns before hooks and TYPE or any Critter cleanup', () => {
  const f = fixture()
  f.state.flags |= 1
  destroy(f.host)
  assert.deepEqual(f.calls, ['editor', 'flags'])
})
test('Destroy2 veto returns before processing and preserves its own hook mutations', () => {
  const f = fixture()
  f.host.destroyHook = () => {
    f.calls.push('hook')
    f.state.flags |= 0x20
    return false
  }
  destroy(f.host)
  assert.deepEqual(f.calls, ['editor', 'flags', 'hook'])
  assert.equal(f.state.flags, 0x2020)
})
test('Destroyed added by the accepted hook does not add a second native early return', () => {
  const f = fixture()
  f.host.destroyHook = () => {
    f.calls.push('hook')
    f.state.flags |= 1
    return true
  }
  destroy(f.host)
  assert.deepEqual(f.calls, [...prefix, ...tail])
})
test('zero removal and animation cancellation results do not suppress later cleanup', () => {
  const f = fixture()
  destroy(f.host)
  assert.equal(f.calls.includes('notice'), true)
  assert.equal(f.calls.includes('write'), true)
})
test('shared cleanup writes Destroyed from the fresh post-cleanup FLAGS word', () => {
  const f = fixture()
  f.host.stopSpells = () => {
    f.calls.push('spells')
    f.state.flags = 0x404020
  }
  destroy(f.host)
  assert.equal(f.state.flags, 0x404021)
  assert.deepEqual(f.calls, [...prefix, ...tail])
})
test('remote notification requires both processing refusal and server multiplayer bit2', () => {
  const f = fixture()
  f.state.processing = false
  f.state.network = 2
  destroy(f.host)
  assert.equal(f.calls.indexOf('remote') < f.calls.indexOf('enter'), true)
  const g = fixture()
  g.host.multiplayerFlags = () => {
    throw Error('unreached network read')
  }
  destroy(g.host)
  const h = fixture()
  h.state.processing = false
  h.state.network = 1
  destroy(h.host)
  assert.equal(h.calls.includes('remote'), false)
})
test('recursive destruction preserves nested processing order and the final fresh flags', () => {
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
  assert.equal(f.state.maxDepth, 2)
  assert.equal(f.state.depth, 0)
  assert.equal(f.calls.filter(x => x === 'write').length, 2)
  assert.equal(f.state.flags, 0x2001)
})
test('noncritter targets refuse at the original post-redraw TYPE boundary', () => {
  const f = fixture(4)
  assert.throws(() => destroy(f.host), /Critter type15 or16/)
  assert.deepEqual(f.calls, ['editor', 'flags', 'hook', 'allowed', 'enter', 'redraw', 'type'])
  assert.equal(f.state.flags, 0x2000)
})
test('editor positioning remains its separate required owner', () => {
  const f = fixture()
  f.host.editorMode = () => true
  assert.throws(() => destroy(f.host), /editor/)
  assert.deepEqual(f.calls, [])
})
test('reached Critter operations fault without marking Destroyed or claiming later cleanup', () => {
  for (const name of [
    'removeCritter',
    'cancelCritterAiEvents',
    'firstReactionPc',
    'notifyReactionPc',
    'spillInvulnerableInventory',
  ] as const) {
    const f = fixture(16)
    f.state.reaction = 'pc'
    Object.defineProperty(f.host, name, {
      value: () => {
        throw Error('owned ' + name)
      },
    })
    assert.throws(() => destroy(f.host), new RegExp('owned ' + name))
    assert.equal(f.calls.includes('cancel'), false)
    assert.equal(f.calls.includes('write'), false)
  }
})
test('Critter and reaction ports reject accessors async methods and proxy identities without invoking traps', () => {
  let touched = 0
  for (const name of [
    'removeCritter',
    'cancelCritterAiEvents',
    'firstReactionPc',
    'notifyReactionPc',
    'spillInvulnerableInventory',
  ] as const) {
    const f = fixture(16)
    f.state.reaction = 'pc'
    Object.defineProperty(f.host, name, {
      get() {
        touched++
        throw Error('foreign supplier')
      },
    })
    assert.throws(() => destroy(f.host), /port/)
    const g = fixture(16)
    g.state.reaction = 'pc'
    Object.defineProperty(g.host, name, {
      value: async () => {
        touched++
        return 0
      },
    })
    assert.throws(() => destroy(g.host), /port/)
  }
  const foreign = new Proxy(
      {},
      {
        get() {
          touched++
          throw Error('foreign identity')
        },
      },
    ),
    f = fixture(16)
  Object.defineProperty(f.host, 'firstReactionPc', { value: () => foreign })
  assert.throws(() => destroy(f.host), /identity/)
  assert.equal(touched, 0)
})
test('Critter removal requires a signed native result and notification mutations return void', () => {
  for (const value of [undefined, 0x80000000, NaN, 1.5]) {
    const f = fixture()
    Object.defineProperty(f.host, 'removeCritter', { value: () => value })
    assert.throws(() => destroy(f.host), /removal result/)
    assert.equal(f.calls.includes('ai10'), false)
  }
  const f = fixture(16)
  f.state.reaction = 'pc'
  Object.defineProperty(f.host, 'notifyReactionPc', { value: () => 0 })
  assert.throws(() => destroy(f.host), /void/)
  assert.equal(f.calls.includes('protected:1'), false)
})
test('invalid reaction identities stop before protected inventory or common cleanup', () => {
  for (const value of ['', 'a\n', 'x'.repeat(2049), 0, false]) {
    const f = fixture(16)
    Object.defineProperty(f.host, 'firstReactionPc', { value: () => value })
    assert.throws(() => destroy(f.host), /identity/)
    assert.equal(f.calls.includes('protected:1'), false)
  }
})
test('a rejected native Promise is observed while the synchronous destruction is refused', async () => {
  const f = fixture()
  Object.defineProperty(f.host, 'removeCritter', { value: () => Promise.reject(Error('owned rejection')) })
  assert.throws(() => destroy(f.host), /synchronous/)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.calls.includes('write'), false)
})
test('guard omission replay and replacement completion are refused', () => {
  const f = fixture()
  Object.defineProperty(f.host, 'guard', { value: () => undefined })
  assert.throws(() => destroy(f.host), /guard/)
  assert.deepEqual(f.calls, [])
  const g = fixture()
  Object.defineProperty(g.host, 'guard', {
    value: (body: () => void) => {
      body()
      body()
    },
  })
  assert.throws(() => destroy(g.host), /replay/)
  const h = fixture()
  Object.defineProperty(h.host, 'guard', {
    value: (body: () => void) => {
      body()
      return 1
    },
  })
  assert.throws(() => destroy(h.host), /guard/)
})
