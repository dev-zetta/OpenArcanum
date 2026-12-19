// SPDX-License-Identifier: GPL-3.0-or-later
// Owned pure-host tests only: no Source resource/death/animation admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let kill: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents: "export * from './@openarcanum/agate/src/server/combat/OriginalCritterKill'",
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
  kill = compiled.exports.killOriginalCritter
})
function fixture() {
  const events: any[] = [],
    state = { depth: 0, maximumDepth: 0, hpDamage: 7, mode: 0, art: 100, flags: 0 },
    context = { targetId: 'owned:npc', attackerId: null, resultFlags: 0 }
  const host: any = {
    guard: <T,>(action: () => T) => action(),
    processingAllowed: () => {
      events.push('allowed')
      return true
    },
    executionFlags: () => {
      events.push('execution')
      return 0
    },
    sendKill: (request: any) => {
      events.push(['send', request.operation, request.targetId])
      return false
    },
    enterProcessing: () => {
      state.depth++
      state.maximumDepth = Math.max(state.maximumDepth, state.depth)
      events.push(['enter', state.depth])
    },
    leaveProcessing: () => {
      events.push(['leave', state.depth])
      state.depth--
    },
    initializeNullAttackerContext: (target: string) => {
      events.push(['context', target])
      return { ...context, targetId: target }
    },
    addResultFlags: (row: any, mask: number) => {
      row.resultFlags |= mask
      events.push(['resultFlags', row.resultFlags])
    },
    applyDamage: (row: any) => {
      events.push(['damage', row.attackerId, row.resultFlags])
    },
    setHitPointDamage: (target: string, amount: number) => {
      events.push(['hp', target, amount])
      state.hpDamage = amount
    },
    gameMode: () => {
      events.push(['mode', state.mode])
      return state.mode
    },
    currentArt: () => {
      events.push(['currentArt', state.art])
      return state.art
    },
    withAnimation: (art: number, animation: number) => {
      events.push(['animation', art, animation])
      return art + 1000
    },
    artInfo: (art: number) => {
      events.push(['info', art])
      return { frameCount: 9 }
    },
    withFrame: (art: number, frame: number) => {
      events.push(['frame', art, frame])
      return art + frame
    },
    changeArt: (_target: string, art: number) => {
      events.push(['changeArt', art])
      state.art = art
    },
    applyObjectFlags: (_target: string, mask: number) => {
      events.push(['flags', mask])
      state.flags |= mask
    },
    applyBloodEffect: () => {
      events.push(['blood', state.art, state.flags])
    },
  }
  return { events, state, host }
}
test('Kill null is a no-op and malformed identities reach no native capability', () => {
  const f = fixture()
  assert.deepEqual(kill(f.host, null), { status: 'null-target' })
  assert.deepEqual(f.events, [])
  for (const value of ['', {}, 'x\0y']) assert.throws(() => kill(f.host, value), /target identity/)
  assert.deepEqual(f.events, [])
  assert.equal(f.state.depth, 0)
})
test('Kill retains NULL attribution and result bit4, and an inner veto never omits absoluteHP32000', () => {
  const f = fixture()
  f.host.applyDamage = (row: any) => {
    f.events.push(['veto', row.attackerId, row.resultFlags])
    return false
  }
  assert.deepEqual(kill(f.host, 'owned:npc'), { status: 'completed', sentNetworkRequest: false })
  assert.deepEqual(f.events, [
    'allowed',
    ['enter', 1],
    ['context', 'owned:npc'],
    ['resultFlags', 4],
    ['veto', null, 4],
    ['hp', 'owned:npc', 32000],
    ['mode', 0],
    ['leave', 1],
  ])
  assert.deepEqual([f.state.hpDamage, f.state.depth, f.state.flags], [32000, 0, 0])
})
test('Kill sends0x68 then continues locally, while blocked offline processing returns without entering', () => {
  const f = fixture()
  f.host.processingAllowed = () => false
  assert.deepEqual(kill(f.host, 'owned:npc'), { status: 'processing-blocked' })
  assert.deepEqual(f.events, ['execution'])
  f.events.length = 0
  f.host.executionFlags = () => 1
  assert.deepEqual(kill(f.host, 'owned:npc'), { status: 'completed', sentNetworkRequest: true })
  assert.deepEqual(f.events.slice(0, 3), [
    ['send', 0x68, 'owned:npc'],
    ['enter', 1],
    ['context', 'owned:npc'],
  ])
  assert.equal(f.state.hpDamage, 32000)
  assert.equal(f.state.depth, 0)
})
test('Kill processing depth balances genuine recursive host work without a blanket reentrancy skip', () => {
  const f = fixture()
  let nested = false
  f.host.applyDamage = () => {
    if (!nested) {
      nested = true
      kill(f.host, 'owned:second')
    }
  }
  kill(f.host, 'owned:npc')
  assert.equal(f.state.maximumDepth, 2)
  assert.equal(f.state.depth, 0)
  assert.deepEqual(
    f.events.filter(e => Array.isArray(e) && e[0] === 'hp').map(e => e[1]),
    ['owned:second', 'owned:npc'],
  )
  assert.deepEqual(
    f.events.filter(e => Array.isArray(e) && e[0] === 'leave').map(e => e[1]),
    [2, 1],
  )
})
test('Kill reads mode and ART after reached damage/HP effects, then chooses native last frame before flags and blood', () => {
  const f = fixture()
  f.host.applyDamage = () => {
    f.state.art = 200
  }
  f.host.setHitPointDamage = (_target: string, amount: number) => {
    f.state.hpDamage = amount
    f.state.mode = 1
  }
  kill(f.host, 'owned:npc')
  assert.deepEqual(f.events.slice(-9), [
    ['mode', 1],
    ['currentArt', 200],
    ['animation', 200, 7],
    ['info', 1200],
    ['frame', 1200, 8],
    ['changeArt', 1208],
    ['flags', 0x404],
    ['blood', 1208, 0x404],
    ['leave', 1],
  ])
  assert.deepEqual([f.state.art, f.state.flags, f.state.hpDamage, f.state.depth], [1208, 0x404, 32000, 0])
})
test('Kill ART-info failure retains selected death ART and exceptions/thenables release processing', () => {
  const f = fixture()
  f.state.mode = 1
  f.host.artInfo = () => null
  kill(f.host, 'owned:npc')
  assert.equal(f.state.art, 1100)
  assert.equal(
    f.events.some(e => Array.isArray(e) && e[0] === 'frame'),
    false,
  )
  const fault = fixture()
  fault.host.applyDamage = () => {
    throw new Error('native cascade fault')
  }
  assert.throws(() => kill(fault.host, 'owned:npc'), /native cascade fault/)
  assert.equal(fault.state.depth, 0)
  assert.equal(fault.state.hpDamage, 7)
  const asyncHost = fixture()
  asyncHost.host.applyDamage = () => Promise.resolve(false)
  assert.throws(() => kill(asyncHost.host, 'owned:npc'), /synchronously/)
  assert.equal(asyncHost.state.depth, 0)
  assert.equal(asyncHost.state.hpDamage, 7)
})
export type {}
