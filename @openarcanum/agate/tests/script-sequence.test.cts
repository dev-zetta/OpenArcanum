import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptObject,
  ScriptPresentation,
  ServerHandler,
} from '../dist-types/shared/scripting/ScriptApi'

const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const root = path.resolve(__dirname, '../../..')
let api: typeof import('../dist-types/shared/scripting/ScriptApi')
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * as api from './shared/scripting/ScriptApi.ts';
    export {default as Engine} from './shared/scripting/ScriptEngine.ts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'script-sequence-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ api, Engine } = compiled.exports)
})

function script(id: string, handler: ServerHandler): ScriptDefinition {
  return api.defineScript({ id, name: id, realm: 'server', entryPoints: { 0: handler } })
}
function fixture(definitions: ScriptDefinition[], options: { failWrite?: boolean; maxSteps?: number } = {}) {
  const catalog = new Map(definitions.map(value => [value.id, value]))
  const objects = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['door', { id: 'door', type: 'Portal' }],
    ['npc', { id: 'npc', type: 'Npc' }],
    ['other-npc', { id: 'other-npc', type: 'Npc' }],
  ])
  const off = new Map([...objects.keys()].map(id => [id, false])),
    effects: ScriptPresentation[] = []
  const deliveries: { effect: ScriptPresentation; recipientId?: string | null }[] = []
  const writes = { applied: 0, rolledBack: 0 }
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff: id => off.get(id) ?? false,
    prepareObjectWrites: changes => {
      const prior = new Map(off)
      return {
        apply() {
          writes.applied++
          for (const change of changes) {
            off.set(change.targetId, change.off)
            if (options.failWrite) throw new Error('host write failed')
          }
        },
        rollback() {
          writes.rolledBack++
          off.clear()
          for (const [id, value] of prior) off.set(id, value)
        },
      }
    },
    emitPresentation: (value, recipientId) => {
      effects.push(value)
      deliveries.push({ effect: value, recipientId })
    },
  }
  const engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-sequence-v1', resolve: id => catalog.get(id) },
    seed: 12345,
    ...(options.maxSteps ? { maxSteps: options.maxSteps } : {}),
  })
  const hook = (
    scriptId: string,
    attachmentPoint: number,
    attachmentId = `door#${attachmentPoint}`,
  ): ScriptInvocation => ({
    scriptId,
    attachmentId,
    attachmentPoint,
    triggererId: 'npc',
    attacheeId: 'door',
    playerId: 'npc',
    extraId: attachmentPoint === 1 ? 'npc' : null,
  })
  function register(unlock = 'test:unlock', use = 'test:use') {
    engine.registerAttachment('door#3', { scriptId: unlock })
    engine.registerAttachment('door#1', { scriptId: use })
  }
  return { engine, objects, off, effects, deliveries, writes, hook, register }
}

test('Unlock then Use share pending state, RNG, timers and Off but receive fresh locals and the actual NPC identities', () => {
  const order: string[] = []
  const f = fixture([
    script('test:unlock', ctx => {
      order.push('unlock')
      assert.equal(ctx.attachment.id, 'door#3')
      assert.equal(ctx.triggerer?.id, 'npc')
      assert.equal(ctx.attachee?.id, 'door')
      assert.equal(ctx.extra, null)
      assert.equal(ctx.playerObject?.id, 'npc')
      assert.throws(() => ctx.player, { code: 'PLAYER_REQUIRED' })
      ctx.localNumber(0).value = 91
      ctx.localObject(0).value = ctx.attachee
      ctx.shared.variable(12).value = 7
      ctx.shared.flag(6).value = 1
      ctx.attachment.counter(0).value++
      ctx.shared.data.firstRandom = ctx.game.random(1, 1000000)
      ctx.game.schedule('test:later', 2)
      ctx.game.toggleOff({ id: 'other-npc' }, true)
      ctx.ui.message('unlock')
      return api.flow.runDefault()
    }),
    script('test:use', ctx => {
      order.push('use')
      assert.equal(ctx.attachment.id, 'door#1')
      assert.equal(ctx.triggerer?.id, 'npc')
      assert.equal(ctx.attachee?.id, 'door')
      assert.equal(ctx.extra?.id, 'npc')
      assert.equal(ctx.playerObject?.id, 'npc')
      assert.equal(ctx.localNumber(0).value, 0)
      assert.equal(ctx.localObject(0).value, null)
      assert.equal(ctx.shared.variable(12).value, 7)
      assert.equal(ctx.shared.flag(6).value, 1)
      assert.equal(ctx.game.isOff({ id: 'other-npc' }), true)
      assert.equal(ctx.attachment.counter(0).value, 0)
      ctx.attachment.counter(0).value = 2
      ctx.shared.variable(12).value++
      ctx.shared.data.secondRandom = ctx.game.random(1, 1000000)
      ctx.game.schedule('test:later', 3)
      ctx.ui.message('use')
      return api.flow.runDefault()
    }),
    script('test:later', ctx => {
      ctx.shared.variable(99).value++
    }),
  ])
  f.register()
  const baseline = f.engine.snapshot(),
    transaction = f.engine.prepareSequence([f.hook('test:unlock', 3), f.hook('test:use', 1)])
  assert.equal(transaction.runDefault, true)
  assert.deepEqual(order, ['unlock', 'use'])
  assert.deepEqual(f.engine.snapshot(), baseline)
  assert.equal(f.off.get('other-npc'), false)
  assert.deepEqual(f.effects, [])
  assert.equal(transaction.candidate.shared.variables['test:12'], 8)
  assert.equal(transaction.candidate.shared.flags['test:6'], 1)
  assert.equal(transaction.candidate.attachments['door#3'].counters[0], 1)
  assert.equal(transaction.candidate.attachments['door#1'].counters[0], 2)
  assert.deepEqual(
    transaction.candidate.scheduled.map(row => {
      assert.ok(row.invocation)
      return [row.id, row.dueMs, row.invocation.attachmentPoint, row.invocation.extraId]
    }),
    [
      ['call:1', 2000, 3, null],
      ['call:2', 3000, 1, 'npc'],
    ],
  )
  assert.notEqual(transaction.candidate.rng, baseline.rng)
  transaction.commit()
  assert.equal(f.writes.applied, 1)
  assert.equal(f.off.get('other-npc'), true)
  assert.equal(f.engine.snapshot().players.pc, undefined)
  assert.equal(f.engine.snapshot().players.npc, undefined)
  transaction.flushEffects()
  transaction.flushEffects()
  assert.deepEqual(f.effects, [
    { type: 'message', text: 'unlock', targetId: 'npc' },
    { type: 'message', text: 'use', targetId: 'npc' },
  ])
  assert.deepEqual(
    f.deliveries.map(value => value.recipientId),
    ['npc', 'npc'],
  )
})

test('Unlock veto suppresses Use while its candidate state, timer, RNG, Off and effects may commit', () => {
  let uses = 0
  const f = fixture([
    script('test:unlock', ctx => {
      ctx.shared.variable(0).value = 4
      ctx.attachment.counter(1).value = 9
      ctx.game.random(1, 10)
      ctx.game.schedule('test:later', 1)
      ctx.game.toggleOff({ id: 'other-npc' }, true)
      ctx.ui.message('veto')
      return api.flow.skipDefault()
    }),
    script('test:use', () => {
      uses++
      throw new Error('Use after veto')
    }),
    script('test:later', () => {}),
  ])
  f.register()
  const before = f.engine.snapshot()
  const transaction = f.engine.prepareSequence([f.hook('test:unlock', 3), f.hook('test:use', 1)])
  assert.equal(transaction.runDefault, false)
  assert.equal(uses, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  transaction.commit()
  transaction.flushEffects()
  const after = f.engine.snapshot()
  assert.equal(after.shared.variables['test:0'], 4)
  assert.equal(after.attachments['door#3'].counters[1], 9)
  assert.equal(after.scheduled.length, 1)
  assert.notEqual(after.rng, before.rng)
  assert.equal(f.off.get('other-npc'), true)
  assert.deepEqual(f.effects, [{ type: 'message', text: 'veto', targetId: 'npc' }])
})

test('a Use fault discards both hooks including earlier state, RNG, timers, attachment writes, Off and presentation', () => {
  const f = fixture([
    script('test:unlock', ctx => {
      ctx.shared.variable(0).value = 1
      ctx.attachment.counter(0).value++
      ctx.game.random(1, 1000)
      ctx.game.schedule('test:later', 1)
      ctx.game.toggleOff({ id: 'other-npc' }, true)
      ctx.ui.message('discard unlock')
      return api.flow.runDefault()
    }),
    script('test:use', ctx => {
      assert.equal(ctx.shared.variable(0).value, 1)
      assert.equal(ctx.game.isOff({ id: 'other-npc' }), true)
      ctx.shared.variable(0).value = 2
      ctx.attachment.remove()
      ctx.game.random(1, 1000)
      ctx.game.schedule('test:later', 2)
      ctx.ui.message('discard use')
      ctx.at(47)
      ctx.game.actions.getStoryState(ctx.localNumber(0))
    }),
    script('test:later', () => {}),
  ])
  f.register()
  const before = f.engine.snapshot()
  assert.throws(
    () => f.engine.prepareSequence([f.hook('test:unlock', 3), f.hook('test:use', 1)]),
    error => {
      const fault = error as Error & { code: string; source: { scriptId: string; line: number } }
      assert.equal(fault.code, 'UNSUPPORTED_OPERATION')
      assert.equal(fault.source.scriptId, 'test:use')
      assert.equal(fault.source.line, 47)
      return true
    },
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.off.get('other-npc'), false)
  assert.equal(f.writes.applied, 0)
  assert.deepEqual(f.effects, [])
})

test('partial host application rolls back the whole sequence, and a committed sequence may roll back before publication', () => {
  for (const failWrite of [false, true]) {
    const f = fixture(
      [
        script('test:unlock', ctx => {
          ctx.shared.variable(0).value++
          ctx.game.toggleOff({ id: 'other-npc' }, true)
          ctx.ui.message('pending')
          return api.flow.runDefault()
        }),
        script('test:use', ctx => {
          ctx.shared.variable(0).value++
          ctx.game.random(1, 1000)
          ctx.game.schedule('test:later', 1)
          return api.flow.runDefault()
        }),
        script('test:later', () => {}),
      ],
      { failWrite },
    )
    f.register()
    const before = f.engine.snapshot(),
      transaction = f.engine.prepareSequence([f.hook('test:unlock', 3), f.hook('test:use', 1)])
    if (failWrite) assert.throws(() => transaction.commit(), /host write failed/)
    else {
      transaction.commit()
      assert.equal(f.off.get('other-npc'), true)
      transaction.rollback()
    }
    assert.equal(f.writes.applied, 1)
    assert.equal(f.writes.rolledBack, 1)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.off.get('other-npc'), false)
    assert.deepEqual(f.effects, [])
  }
})

test('a sequence has one commit boundary, rejects stale/repeated commits and flushes its effects once', () => {
  const f = fixture([
    script('test:unlock', ctx => {
      ctx.ui.message('unlock')
      return api.flow.runDefault()
    }),
    script('test:use', ctx => {
      ctx.ui.message('use')
      return api.flow.runDefault()
    }),
  ])
  f.register()
  const hooks = [f.hook('test:unlock', 3), f.hook('test:use', 1)]
  const first = f.engine.prepareSequence(hooks),
    stale = f.engine.prepareSequence(hooks)
  assert.throws(() => first.flushEffects(), { code: 'UNCOMMITTED_EFFECT' })
  first.commit()
  assert.throws(() => first.commit(), { code: 'STALE_TRANSACTION' })
  assert.throws(() => stale.commit(), { code: 'STALE_TRANSACTION' })
  first.flushEffects()
  first.flushEffects()
  assert.equal(f.effects.length, 2)
  assert.throws(() => first.rollback(), { code: 'STALE_TRANSACTION' })
})

test('later hooks resolve attachment replacement or removal from the candidate graph rather than the prebuilt invocation', () => {
  // The current SDK can change only its own attachment. Sharing this attachment
  // between ordered hooks exercises that graph boundary without inventing a
  // cross-slot changeScript operation that is not implemented yet.
  for (const remove of [false, true]) {
    const calls: string[] = []
    const f = fixture([
      script('test:unlock', ctx => {
        calls.push('unlock')
        ctx.attachment.counter(0).value = 7
        if (remove) ctx.attachment.remove()
        else ctx.attachment.replace('test:replacement')
        return api.flow.runDefault()
      }),
      script('test:replacement', ctx => {
        calls.push('replacement')
        assert.equal(ctx.attachment.counter(0).value, 7)
        assert.equal(ctx.localNumber(0).value, 0)
        ctx.shared.variable(1).value = 12
        return api.flow.skipDefault()
      }),
    ])
    f.engine.registerAttachment('door#1', { scriptId: 'test:unlock' })
    const transaction = f.engine.prepareSequence([f.hook('test:unlock', 3, 'door#1'), f.hook('test:unlock', 1)])
    assert.deepEqual(calls, remove ? ['unlock'] : ['unlock', 'replacement'])
    assert.equal(transaction.runDefault, remove)
    transaction.commit()
    assert.equal(f.engine.binding('door#1')?.scriptId, remove ? '' : 'test:replacement')
    assert.equal(f.engine.binding('door#1')?.counters[0], 7)
  }
})

test('direct prepare retains strict missing or mismatched attachment validation', () => {
  const f = fixture([script('test:unlock', () => {}), script('test:use', () => {})])
  f.register()
  const before = f.engine.snapshot()
  assert.throws(() => f.engine.prepare(f.hook('test:unlock', 3, 'missing#3')), { code: 'INVALID_ATTACHMENT' })
  assert.throws(() => f.engine.prepare(f.hook('test:use', 3)), { code: 'INVALID_ATTACHMENT' })
  assert.throws(() => f.engine.prepareSequence([f.hook('test:unlock', 3, 'missing#3'), f.hook('test:use', 1)]), {
    code: 'INVALID_ATTACHMENT',
  })
  assert.deepEqual(f.engine.snapshot(), before)
})

test('ordered hooks share one execution budget and cannot each spend the full allowance', () => {
  const f = fixture(
    [
      script('test:unlock', ctx => {
        ctx.shared.variable(0).value = 1
        return api.flow.runDefault()
      }),
      script('test:use', ctx => {
        ctx.shared.variable(0).value = 2
        return api.flow.runDefault()
      }),
    ],
    { maxSteps: 1 },
  )
  f.register()
  const before = f.engine.snapshot()
  assert.throws(() => f.engine.prepareSequence([f.hook('test:unlock', 3), f.hook('test:use', 1)]), {
    code: 'SCRIPT_BUDGET',
  })
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
})

test('presentation recipients follow invocation provenance through hooks, nested calls and timers while anchors retain their meaning', () => {
  const f = fixture([
    script('test:unlock', ctx => {
      ctx.ui.message('npc unlock anchored on door', 'door')
      ctx.game.schedule('test:later', 1)
      ctx.game.schedule('test:later', 2, 0, { playerId: 'pc' })
      return api.flow.runDefault()
    }),
    script('test:use', ctx => {
      ctx.ui.message('npc use anchored on pc', 'pc')
      ctx.game.call('test:child', 0, { playerId: 'pc' })
      return api.flow.runDefault()
    }),
    script('test:child', ctx => {
      ctx.ui.message('nested pc message anchored on door', 'door')
    }),
    script('test:later', ctx => {
      ctx.ui.message('delayed message anchored on door', 'door')
    }),
    script('test:global', ctx => {
      ctx.ui.message('world message anchored on door', 'door')
    }),
  ])
  f.register()
  const sequence = f.engine.prepareSequence([f.hook('test:unlock', 3), f.hook('test:use', 1)])
  sequence.commit()
  sequence.flushEffects()
  assert.deepEqual(f.deliveries, [
    { effect: { type: 'message', text: 'npc unlock anchored on door', targetId: 'door' }, recipientId: 'npc' },
    { effect: { type: 'message', text: 'npc use anchored on pc', targetId: 'pc' }, recipientId: 'npc' },
    { effect: { type: 'message', text: 'nested pc message anchored on door', targetId: 'door' }, recipientId: 'pc' },
  ])
  const firstTimer = f.engine.prepareAdvance(125)
  firstTimer.commit()
  firstTimer.flushEffects()
  const secondTimer = f.engine.prepareAdvance(125)
  secondTimer.commit()
  secondTimer.flushEffects()
  assert.deepEqual(f.deliveries.slice(3), [
    { effect: { type: 'message', text: 'delayed message anchored on door', targetId: 'door' }, recipientId: 'npc' },
    { effect: { type: 'message', text: 'delayed message anchored on door', targetId: 'door' }, recipientId: 'pc' },
  ])
  for (const playerId of [undefined, null]) {
    const broadcast = f.engine.prepare({ scriptId: 'test:global', playerId })
    broadcast.commit()
    broadcast.flushEffects()
    assert.deepEqual(f.deliveries.at(-1), {
      effect: { type: 'message', text: 'world message anchored on door', targetId: 'door' },
      recipientId: playerId,
    })
  }
  for (const effect of f.effects)
    assert.deepEqual(
      Object.keys(effect).sort(),
      ['targetId', 'text', 'type'],
      'recipient provenance stays outside the public effect shape',
    )
})
