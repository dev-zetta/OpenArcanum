// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let run: (host: any) => void, Engine: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export {runOriginalNpcImmediateAi} from './server/authority/OriginalNpcAgenda';export {default as Engine} from './shared/scripting/ScriptEngine'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  run = m.exports.runOriginalNpcImmediateAi
  Engine = m.exports.Engine
})
function fixture() {
  const trace: string[] = [],
    context = {
      actor: { low: 1, high: 2 },
      target: null,
      state: 0,
      action: 0,
      spell: 10000,
      category: -1,
      item: null,
      leader: null,
      targetMode: -1,
    }
  let flags = 0x42
  const host: any = {
    guard(body: () => void) {
      trace.push('guard')
      body()
    },
    assertCurrent() {
      trace.push('current')
    },
    defaultAiEnabled() {
      trace.push('enabled')
      return true
    },
    context() {
      trace.push('context')
      return context
    },
    preEquipment() {
      trace.push('pre')
      return true
    },
    readNpcFlags() {
      trace.push('flags')
      return flags
    },
    maintain(kind: string) {
      trace.push('maintain:' + kind)
      flags = 0xc2
    },
    writeNpcFlags(before: number, after: number) {
      trace.push('write:' + before + ':' + after)
      flags = after
    },
    postEquipment() {
      trace.push('post')
      return true
    },
    recovery() {
      trace.push('recovery')
      return false
    },
    consumables() {
      trace.push('consumables')
      return false
    },
    targets() {
      trace.push('targets')
    },
    dispatch() {
      trace.push('dispatch')
    },
  }
  return {
    host,
    trace,
    context,
    flags(value?: number) {
      if (value !== undefined) flags = value
      return flags
    },
  }
}
test('immediate AI shares native maintenance recovery targeting and dispatch order without Heartbeat or recurrence', () => {
  const f = fixture()
  run(f.host)
  assert.deepEqual(f.trace, [
    'guard',
    'current',
    'enabled',
    'context',
    'pre',
    'flags',
    'maintain:all',
    'flags',
    'write:194:2',
    'post',
    'recovery',
    'consumables',
    'targets',
    'dispatch',
    'current',
  ])
  assert.equal(f.flags(), 2)
})
test('immediate AI gates stay lazy and recovery or consumables suppress only the later target pass', () => {
  const disabled = fixture()
  disabled.host.defaultAiEnabled = () => false
  run(disabled.host)
  assert.deepEqual(disabled.trace, ['guard', 'current', 'current'])
  const blocked = fixture()
  blocked.host.preEquipment = () => false
  run(blocked.host)
  assert.deepEqual(blocked.trace, ['guard', 'current', 'enabled', 'context', 'current'])
  for (const action of ['recovery', 'consumables']) {
    const f = fixture()
    f.flags(2)
    f.host[action] = () => {
      f.trace.push(action)
      return true
    }
    run(f.host)
    assert.equal(f.trace.includes('targets'), false)
    assert.equal(f.trace.includes('dispatch'), true)
    if (action === 'recovery') assert.equal(f.trace.includes('consumables'), false)
  }
})
test('immediate AI weapon maintenance rereads flags and validates the same mutable context after every effect', () => {
  const f = fixture()
  f.flags(0x82)
  run(f.host)
  assert.equal(f.trace.includes('maintain:weapon'), true)
  assert.equal(f.flags(), 0x42)
  const invalid = fixture()
  invalid.host.maintain = () => {
    invalid.context.actor = { low: 9, high: 2 }
  }
  assert.throws(() => run(invalid.host), /actor changed/)
  assert.equal(invalid.trace.includes('post'), false)
})
test('immediate AI rejects proxy accessor and async ports without invoking unknown suppliers', () => {
  let touches = 0
  assert.throws(
    () =>
      run(
        new Proxy(
          {},
          {
            ownKeys() {
              touches++
              throw Error('proxy')
            },
            getOwnPropertyDescriptor() {
              touches++
              throw Error('proxy')
            },
          },
        ),
      ),
    /own DATA/,
  )
  const f = fixture()
  Object.defineProperty(f.host, 'recovery', {
    get() {
      touches++
      throw Error('getter')
    },
  })
  assert.throws(() => run(f.host), /own immediate AI port/)
  const g = fixture()
  g.host.targets = async () => {}
  assert.throws(() => run(g.host), /synchronous/)
  assert.equal(touches, 0)
})
test('immediate AI rejects swallowed faults guard replay and escaped ports', () => {
  const f = fixture()
  f.host.recovery = () => {
    throw Error('owned recovery fault')
  }
  f.host.guard = (body: () => void) => {
    try {
      body()
    } catch {}
  }
  assert.throws(() => run(f.host), /owned recovery fault/)
  const g = fixture()
  g.host.guard = (body: () => void) => {
    body()
    body()
  }
  assert.throws(() => run(g.host), /guard replay/)
  const h = fixture()
  h.host.guard = () => {}
  assert.throws(() => run(h.host), /completed immediate AI guard/)
  const escaped = fixture()
  let callback: undefined | (() => void)
  escaped.host.guard = (body: () => void) => {
    callback = body
    body()
  }
  run(escaped.host)
  assert.throws(() => callback!(), /guard replay/)
})
test('immediate AI effects and RNG use the enclosing real transaction and rewind on a later failure', () => {
  const engine = new Engine({
      seed: 17,
      resolver: {
        contentIdentity: 'owned-immediate',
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
    }),
    before = engine.snapshot()
  let value = 0
  const tx = engine.prepareHostDraft((draft: any) => {
    const f = fixture()
    f.flags(2)
    f.host.guard = (body: () => void) => draft.guard(body)
    f.host.targets = () => {
      draft.random(1, 100)
      draft.enlist({
        apply() {
          value = 1
        },
        rollback() {
          value = 0
        },
      })
    }
    run(f.host)
    draft.enlist({
      apply() {
        throw Error('owned late AI failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late AI failure/)
  assert.equal(value, 0)
  assert.deepEqual(engine.snapshot(), before)
  engine.dispose()
})
export type {}
