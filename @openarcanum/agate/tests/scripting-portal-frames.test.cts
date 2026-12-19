// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'scripting-portal-frame-controls.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(handler: (ctx: any) => any, installed = true) {
  const objects = new Map<string, any>([
      ['portal', { id: 'portal', type: 'Portal' }],
      ['npc', { id: 'npc', type: 'Npc' }],
    ]),
    effects: any[] = [],
    calls: string[] = [],
    pending = new WeakMap<object, boolean>()
  let open = false,
    serviceResult: unknown = undefined,
    hook: ((id: string, draft: any) => void) | undefined
  const definition = api.defineScript({
      id: 'owned:toggle',
      name: 'toggle',
      realm: 'server',
      entryPoints: { 0: handler },
    }),
    engine = new api.Engine({
      host: {
        getObject: (id: string) => objects.get(id) ?? null,
        isOff() {
          return false
        },
        select() {
          return [...objects.values()]
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation(value: any) {
          effects.push(value)
        },
        ...(installed
          ? {
              portalFrames: {
                togglePortal(id: string, draft: any) {
                  calls.push(id)
                  assert.equal(id, 'portal')
                  hook?.(id, draft)
                  const prior = pending.get(draft) ?? open,
                    after = !prior
                  pending.set(draft, after)
                  draft.enlist({
                    apply() {
                      assert.equal(open, prior)
                      open = after
                    },
                    preflightRollback() {
                      assert.equal(open, pending.get(draft))
                    },
                    rollback() {
                      open = prior
                    },
                  })
                  return serviceResult
                },
              },
            }
          : {}),
      },
      resolver: {
        contentIdentity: 'owned-portal-frames',
        resolve(id: string) {
          return id === definition.id ? definition : undefined
        },
      },
    })
  return {
    objects,
    calls,
    effects,
    engine,
    open: () => open,
    setResult(value: unknown) {
      serviceResult = value
    },
    setHook(value: typeof hook) {
      hook = value
    },
    prepare: (id: string | null = 'portal') => engine.prepare({ scriptId: definition.id, triggererId: id }),
  }
}
test('SCR88 stages the first actual Portal once, then commits and rolls back with its script transaction', () => {
  const f = fixture(ctx => {
    ctx.at(17)
    ctx.game.actions.toggleOpenClosed(ctx.triggerer)
    ctx.shared.variable(0).value = 1
    return api.flow.runDefault()
  })
  try {
    const tx = f.prepare()
    assert.equal(f.open(), false)
    assert.equal(tx.runDefault, true)
    assert.deepEqual(f.calls, ['portal'])
    tx.commit()
    assert.equal(f.open(), true)
    tx.rollback()
    assert.equal(f.open(), false)
    assert.equal(f.engine.snapshot().shared.variables['owned:0'], undefined)
  } finally {
    f.engine.dispose()
  }
})
test('SCR88 uses FIRST even for every selections, and re-resolves supplied object type metadata', () => {
  const f = fixture(ctx => {
    ctx.game.actions.toggleOpenClosed({
      kind: 'selection',
      selector: 3,
      any: false,
      objects: [{ id: 'portal', type: 'Npc' }, ctx.extra],
    })
    ctx.game.actions.toggleOpenClosed({ id: 'npc', type: 'Portal' })
    return api.flow.runDefault()
  })
  try {
    const tx = f.prepare()
    tx.commit()
    assert.equal(f.open(), true)
    assert.deepEqual(f.calls, ['portal'])
  } finally {
    f.engine.dispose()
  }
})
test('two SCR88 actions in one invocation see the same draft and preserve sequential toggles', () => {
  const f = fixture(ctx => {
    ctx.game.actions.toggleOpenClosed(ctx.triggerer)
    ctx.game.actions.toggleOpenClosed(ctx.triggerer)
    return api.flow.skipDefault()
  })
  try {
    const tx = f.prepare()
    assert.equal(tx.runDefault, false)
    tx.commit()
    assert.equal(f.open(), false)
    assert.deepEqual(f.calls, ['portal', 'portal'])
    tx.rollback()
    assert.equal(f.open(), false)
  } finally {
    f.engine.dispose()
  }
})
test('SCR88 ignores non-Portal non-Container types without requiring a Portal service', () => {
  const names = [
    'Wall',
    'Scenery',
    'Projectile',
    'Weapon',
    'Ammo',
    'Armor',
    'Gold',
    'Food',
    'Scroll',
    'Key',
    'KeyRing',
    'Written',
    'Generic',
    'Pc',
    'Npc',
    'Trap',
  ]
  const f = fixture(ctx => {
    ctx.game.actions.toggleOpenClosed(ctx.triggerer)
    return api.flow.runDefault()
  }, false)
  try {
    for (const type of names) {
      f.objects.set('target', { id: 'target', type })
      const tx = f.prepare('target')
      tx.commit()
      tx.flushEffects()
    }
  } finally {
    f.engine.dispose()
  }
})
test('SCR88 refuses NULL, empty producers, unknown types, Container frames and unavailable Portal service with original row diagnostics', () => {
  for (const kind of ['null', 'empty', 'unknown', 'container', 'unavailable']) {
    const f = fixture(ctx => {
      ctx.at(31)
      ctx.game.actions.toggleOpenClosed(
        kind === 'empty' ? { kind: 'selection', selector: 3, any: false, objects: [] } : ctx.triggerer,
      )
      return api.flow.runDefault()
    }, kind !== 'unavailable')
    if (kind === 'unknown') f.objects.set('target', { id: 'target', type: 'Thing' })
    if (kind === 'container') f.objects.set('target', { id: 'target', type: 'Container' })
    try {
      assert.throws(
        () => f.prepare(kind === 'null' ? null : kind === 'unknown' || kind === 'container' ? 'target' : 'portal'),
        (e: any) => e.source?.line === 31 && e.source?.operation === 'toggleOpenClosed' && e.source?.opcode === 88,
      )
      assert.equal(f.engine.phase, 'idle')
      assert.equal(f.open(), false)
      assert.deepEqual(f.calls, [])
    } finally {
      f.engine.dispose()
    }
  }
})
test('caught SCR88 host faults poison shared state RNG presentation and prior staged toggles', () => {
  let caught = false
  const f = fixture(ctx => {
    ctx.shared.variable(0).value = 17
    ctx.game.random(0, 99)
    ctx.ui.message('discard')
    ctx.game.actions.toggleOpenClosed(ctx.triggerer)
    ctx.at(41)
    try {
      ctx.game.actions.toggleOpenClosed(ctx.triggerer)
    } catch {
      caught = true
    }
    return api.flow.runDefault()
  })
  f.setHook(() => {
    if (f.calls.length === 2) throw Error('host fault')
  })
  const before = f.engine.snapshot()
  try {
    assert.throws(
      () => f.prepare(),
      (e: any) => e.source?.line === 41 && e.source?.opcode === 88,
    )
    assert.equal(caught, true)
    assert.equal(f.open(), false)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
    assert.equal(f.engine.phase, 'idle')
  } finally {
    f.engine.dispose()
  }
})
test('SCR88 refuses asynchronous and nonvoid host results before publishing a frame', () => {
  for (const result of [1, Promise.resolve(), { then() {} }]) {
    const f = fixture(ctx => {
      ctx.at(9)
      ctx.game.actions.toggleOpenClosed(ctx.triggerer)
      return api.flow.runDefault()
    })
    f.setResult(result)
    try {
      assert.throws(
        () => f.prepare(),
        (e: any) => e.source?.line === 9 && e.source?.opcode === 88,
      )
      assert.equal(f.open(), false)
      assert.equal(f.engine.phase, 'idle')
    } finally {
      f.engine.dispose()
    }
  }
})
