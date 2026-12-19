import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptTransactionDraft,
  ServerScriptContext,
  PreparedScriptParticipant,
} from '../dist-types/shared/scripting/ScriptApi'

const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let api: typeof import('../dist-types/shared/scripting/ScriptApi')
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine.ts'; export * as api from './shared/scripting/ScriptApi.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'script-draft-tests.ts',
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
  ;({ Engine, api } = compiled.exports)
})
const reference = { id: 'npc#9', scriptId: 'owned:dialogue' }
const invocation = (entryLine = 11): ScriptInvocation => ({
  scriptId: reference.scriptId,
  attachmentId: reference.id,
  attachmentPoint: 9,
  triggererId: 'pc',
  attacheeId: 'npc',
  playerId: 'pc',
  entryLine,
})

test('host faults after a successful nested script retain the native caller source', () => {
  const f = fixture({
      11: ctx => {
        ctx.at(37, 'setGlobalFlag', 100)
        ctx.shared.flag(0).value = 1
        return api.flow.runDefault()
      },
    }),
    before = f.engine.snapshot(),
    source = { scriptId: 'engine:original-impact', line: 0, operation: 'weapon-damage' }
  assert.throws(
    () =>
      f.engine.prepareHostDraft(draft => {
        draft.invoke(invocation())
        throw Error('native damage unavailable')
      }, source),
    error => {
      const fault = error as Error & { source: typeof source }
      assert.deepEqual(fault.source, source)
      assert.match(fault.message, /native damage unavailable/)
      return true
    },
  )
  assert.deepEqual(f.engine.snapshot(), before)
})

test('nested script faults preserve their original row before returning to a host caller', () => {
  const f = fixture({
      11: ctx => {
        ctx.at(41, 'owned-script-failure', 999)
        throw Error('callee failed')
      },
    }),
    before = f.engine.snapshot()
  assert.throws(
    () =>
      f.engine.prepareHostDraft(
        draft => {
          draft.invoke(invocation())
        },
        { scriptId: 'engine:original-impact', line: 0 },
      ),
    error => {
      const fault = error as Error & { source: { scriptId: string; line: number; operation: string; opcode: number } }
      assert.deepEqual(fault.source, {
        scriptId: reference.scriptId,
        line: 41,
        operation: 'owned-script-failure',
        opcode: 999,
      })
      return true
    },
  )
  assert.deepEqual(f.engine.snapshot(), before)
})

test('host-generated dialogue text uses the same saved RNG as SCR and faults discard every draw', () => {
  const f = fixture({
    11: ctx => {
      ctx.shared.variable(0).value = ctx.game.random(0, 100)
      return api.flow.skipDefault()
    },
  })
  const before = f.engine.snapshot(),
    numbers: number[] = []
  const prepared = f.engine.prepareDraft(draft => {
    numbers.push(draft.random(0, 100))
    draft.invoke(invocation())
    numbers.push(draft.random(4, 4))
  })
  assert.equal(numbers[1], 4)
  assert.deepEqual(f.engine.snapshot(), before)
  const again: number[] = []
  f.engine.prepareDraft(draft => {
    again.push(draft.random(0, 100))
    draft.invoke(invocation())
    again.push(draft.random(4, 4))
  })
  assert.deepEqual(again, numbers)
  prepared.commit()
  const accepted = f.engine.snapshot()
  assert.notEqual(accepted.rng, before.rng)
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.random(0, 100)
        draft.random(3, 2)
      }),
    { code: 'INVALID_STATE' },
  )
  assert.deepEqual(f.engine.snapshot(), accepted)
})
function fixture(entries: Record<number, (ctx: ServerScriptContext) => unknown> = {}, maximum = 1000) {
  const definition = {
    id: reference.scriptId,
    name: 'Owned dialogue test',
    realm: 'server',
    entryPoints: { 0: () => api.flow.skipDefault(), ...entries },
  } as ScriptDefinition
  const off = new Map<string, boolean>(),
    messages: string[] = [],
    faults: unknown[] = [],
    calls: string[] = []
  const host: ScriptHost = {
    getObject: id => (['npc', 'pc'].includes(id) ? { id, type: id === 'pc' ? 'Pc' : 'Npc' } : null),
    isOff: id => off.get(id) ?? false,
    prepareObjectWrites: writes => {
      const before = new Map(off)
      return {
        apply() {
          calls.push('objects.apply')
          for (const write of writes) off.set(write.targetId, write.off)
        },
        rollback() {
          calls.push('objects.rollback')
          off.clear()
          for (const [id, value] of before) off.set(id, value)
        },
      }
    },
    prepareDialogues: () => ({ apply() {}, rollback() {} }),
    emitPresentation: effect => {
      assert.ok(effect.type === 'message')
      messages.push(effect.text)
    },
    reportPublicationError: error => faults.push(error),
  }
  const engine = new Engine({
    host,
    maxSteps: maximum,
    seed: 123,
    resolver: {
      contentIdentity: 'owned-dialogue-draft-v1',
      resolve: id => (id === reference.scriptId ? definition : undefined),
    },
  })
  engine.registerAttachment(reference.id, {
    scriptId: reference.scriptId,
    flags: 2,
    counters: [1, 2, 3, 4],
    data: { kept: true },
  })
  engine.registerAttachment('npc#31', { scriptId: reference.scriptId, flags: 4 })
  return { engine, host, off, messages, faults, calls }
}

test('DLG LF31 and negative SCR entries use the same live attachment, with fresh invocation locals', () => {
  const f = fixture({
    11: ctx => {
      assert.equal(ctx.attachment.id, reference.id)
      assert.equal(ctx.source.line, 11)
      assert.equal(ctx.triggerer.id, 'pc')
      assert.equal(ctx.attachee.id, 'npc')
      assert.equal(ctx.playerObject.id, 'pc')
      assert.equal(ctx.attachment.flag(31).value, 1)
      assert.equal(ctx.localNumber(0).value, 0)
      assert.equal(ctx.localObject(0).value, null)
      ctx.localNumber(0).value = 91
      ctx.localObject(0).value = ctx.attachee
      ctx.shared.variable(0).value++
      ctx.attachment.counter(2).value++
      ctx.game.toggleOff(ctx.attachee, true)
      ctx.ui.message('private')
      return api.flow.skipDefault()
    },
  })
  const before = f.engine.snapshot()
  let social = 50
  const transaction = f.engine.prepareDraft(
    draft => {
      assert.equal(draft.attachmentFlag(reference, 31), 0)
      draft.setAttachmentFlag(reference, 31, 1)
      assert.equal(draft.invoke(invocation()), false)
      assert.equal(draft.invoke(invocation()), false)
      draft.enlist({
        apply() {
          social = 55
        },
        rollback() {
          social = 50
        },
        publish() {
          f.calls.push('private.page')
        },
      })
      return false
    },
    { scriptId: 'owned:dialogue', line: 214, operation: 'lf' },
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(social, 50)
  assert.deepEqual(f.messages, [])
  assert.equal(transaction.candidate.attachments[reference.id].flags, 0x80000002)
  assert.equal(transaction.candidate.attachments['npc#31'].flags, 4)
  transaction.commit()
  assert.equal(social, 55)
  assert.equal(f.off.get('npc'), true)
  assert.equal(f.engine.snapshot().shared.variables['owned:0'], 2)
  assert.deepEqual(f.engine.binding(reference.id).counters, [1, 2, 5, 4])
  transaction.flushEffects()
  transaction.flushEffects()
  assert.deepEqual(f.messages, ['private', 'private'])
  assert.equal(f.calls.at(-1), 'private.page')
})

test('an opening SCR and NPC entry effects share the active host dialogue draft and one commit', () => {
  const f = fixture({
    0: ctx => {
      ctx.shared.variable(0).value = 7
      ctx.game.startDialogue(60)
      return api.flow.skipDefault()
    },
  })
  let reaction = 50,
    page = 0,
    captured: ScriptTransactionDraft
  f.host.prepareDialogues = (requests, draft) => {
    captured = draft
    assert.equal(requests[0].entryLine, 60)
    assert.equal(draft.attachmentFlag(reference, 1), 1)
    draft.setAttachmentFlag(reference, 31, 1)
    draft.enlist({
      apply() {
        reaction += 5
      },
      rollback() {
        reaction -= 5
      },
    })
    return {
      apply() {
        page = 60
      },
      rollback() {
        page = 0
      },
      publish() {
        f.messages.push('dialogue page')
      },
    }
  }
  const before = f.engine.snapshot(),
    transaction = f.engine.prepare(invocation(0))
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(reaction, 50)
  assert.equal(page, 0)
  assert.throws(() => captured.attachmentFlag(reference, 31), { code: 'EXPIRED_DRAFT' })
  transaction.commit()
  assert.equal(reaction, 55)
  assert.equal(page, 60)
  assert.equal(f.engine.binding(reference.id).flags, 0x80000002)
  transaction.rollback()
  assert.equal(reaction, 50)
  assert.equal(page, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.messages, [])
})

test('a caught draft SCR fault poisons all earlier flag, host, object, RNG, timer and presentation effects', () => {
  const f = fixture({
    11: ctx => {
      ctx.shared.variable(0).value++
      ctx.game.toggleOff(ctx.attachee, true)
      ctx.game.random(1, 100)
      ctx.game.schedule(reference.scriptId, 1)
      ctx.ui.message('discard')
      return api.flow.skipDefault()
    },
    12: ctx => {
      ctx.at(12)
      ctx.game.actions.getStoryState(ctx.localNumber(0))
    },
  })
  const before = f.engine.snapshot()
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.setAttachmentFlag(reference, 31, 1)
        draft.invoke(invocation(11))
        draft.enlist({
          apply() {
            throw new Error('must not apply')
          },
          rollback() {},
        })
        assert.throws(() => draft.invoke(invocation(12)), { code: 'UNSUPPORTED_OPERATION' })
        assert.throws(() => draft.attachmentFlag(reference, 31), { code: 'UNSUPPORTED_OPERATION' })
      }),
    error => {
      const fault = error as Error & { code: string; source: { line: number } }
      assert.equal(fault.code, 'UNSUPPORTED_OPERATION')
      assert.equal(fault.source.line, 12)
      return true
    },
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.off.size, 0)
  assert.deepEqual(f.messages, [])
})

test('removed, replaced, missing and invalid attachment references fail without changing saved headers', () => {
  const f = fixture({
    11: ctx => {
      ctx.attachment.remove()
      return api.flow.skipDefault()
    },
  })
  const before = f.engine.snapshot()
  for (const bad of [
    { ...reference, scriptId: 'owned:stale' },
    { ...reference, id: 'missing#9' },
  ]) {
    assert.throws(
      () =>
        f.engine.prepareDraft(draft => {
          draft.attachmentFlag(bad, 1)
        }),
      { code: 'INVALID_ATTACHMENT' },
    )
  }
  for (const [index, value] of [
    [32, 1],
    [31, 2],
    [-1, 0],
  ]) {
    assert.throws(() => f.engine.prepareDraft(draft => draft.setAttachmentFlag(reference, index, value as 0 | 1)), {
      code: 'INVALID_STATE',
    })
  }
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.invoke(invocation())
        draft.setAttachmentFlag(reference, 31, 1)
      }),
    { code: 'INVALID_ATTACHMENT' },
  )
  assert.deepEqual(f.engine.snapshot(), before)
})

test('retained capabilities expire, Promise callbacks reject, and draft operations share the SCR budget', () => {
  const f = fixture({}, 3)
  let retained: ScriptTransactionDraft
  const transaction = f.engine.prepareDraft(draft => {
    retained = draft
    draft.setAttachmentFlag(reference, 31, 1)
  })
  assert.throws(() => retained.setAttachmentFlag(reference, 31, 0), { code: 'EXPIRED_DRAFT' })
  transaction.commit()
  assert.equal(f.engine.binding(reference.id).flags, 0x80000002)
  assert.throws(
    () =>
      f.engine.prepareDraft((draft => {
        retained = draft
        return Promise.resolve()
      }) as unknown as (draft: ScriptTransactionDraft) => void),
    { code: 'INVALID_FLOW' },
  )
  assert.throws(() => retained.invoke(invocation()), { code: 'EXPIRED_DRAFT' })
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.attachmentFlag(reference, 1)
        draft.invoke(invocation(0))
        draft.setAttachmentFlag(reference, 31, 0)
      }),
    { code: 'SCRIPT_BUDGET' },
  )
})

test('clock, registration and restore invalidate previously prepared drafts', () => {
  for (const change of ['clock', 'registration', 'restore']) {
    const f = fixture(),
      stale = f.engine.prepareDraft(draft => draft.setAttachmentFlag(reference, 31, 1))
    if (change === 'clock') f.engine.prepareAdvance(125).commit()
    else if (change === 'restore') f.engine.prepareRestore(f.engine.snapshot()).commit()
    else f.engine.registerAttachment('new#9', { scriptId: reference.scriptId })
    assert.throws(() => stale.commit(), { code: 'STALE_TRANSACTION' })
    assert.equal(f.engine.binding(reference.id).flags, 2)
  }
})

test('partial host apply rolls back only started participants in reverse order despite cleanup faults', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    order: string[] = []
  let social = 50,
    member = false
  const transaction = f.engine.prepareDraft(draft => {
    draft.setAttachmentFlag(reference, 31, 1)
    draft.enlist({
      apply() {
        order.push('social.apply')
        social = 55
      },
      rollback() {
        order.push('social.rollback')
        social = 50
      },
    })
    draft.enlist({
      apply() {
        order.push('party.apply')
        member = true
        throw new Error('application failed')
      },
      rollback() {
        order.push('party.rollback')
        member = false
        throw new Error('cleanup failed')
      },
    })
    draft.enlist({
      apply() {
        order.push('unstarted.apply')
      },
      rollback() {
        order.push('unstarted.rollback')
      },
    })
  })
  assert.throws(() => transaction.commit(), /application failed/)
  assert.deepEqual(order, ['social.apply', 'party.apply', 'party.rollback', 'social.rollback'])
  assert.equal(member, false)
  assert.equal(social, 50)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.calls.at(-1), 'objects.rollback')
  assert.throws(() => transaction.commit(), { code: 'STALE_TRANSACTION' })
})

test('committed host rollback restores the script even if an enlisted cleanup throws', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  let social = 50
  const transaction = f.engine.prepareDraft(draft => {
    draft.setAttachmentFlag(reference, 31, 1)
    draft.enlist({
      apply() {
        social = 55
      },
      rollback() {
        social = 50
        throw new Error('cleanup failed')
      },
    })
  })
  transaction.commit()
  assert.throws(() => transaction.rollback(), /cleanup failed/)
  assert.equal(social, 50)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.calls.at(-1), 'objects.rollback')
})

test('failed partial rollback barrier preserves earlier physical state and faults the world until teardown', () => {
  const f = fixture(),
    order: string[] = []
  let physical = 1,
    indexed = 1,
    discarded = 0
  const tx = f.engine.prepareDraft(draft => {
    draft.enlist({
      apply() {
        physical = 2
        order.push('physical.apply')
      },
      rollback() {
        physical = 1
        order.push('physical.undo')
      },
      discard() {
        discarded++
      },
    })
    draft.enlist({
      rollbackBarrier: true,
      apply() {
        indexed = 2
        order.push('index.apply')
        throw new Error('index application defect')
      },
      preflightRollback() {
        assert.equal(physical, 2)
        assert.equal(indexed, 2)
        order.push('barrier.check')
      },
      rollback() {
        order.push('index.undo')
        throw new Error('index undo defect')
      },
      discard() {
        discarded++
      },
    })
  })
  assert.throws(() => tx.commit(), /index application defect; index undo defect/)
  assert.deepEqual(order, ['physical.apply', 'index.apply', 'barrier.check', 'index.undo'])
  assert.equal(physical, 2)
  assert.equal(indexed, 2)
  assert.equal(discarded, 0)
  assert.equal(f.calls.includes('objects.rollback'), false)
  assert.equal(f.engine.failure?.code, 'ROLLBACK_FAILED')
  for (const action of [
    () => f.engine.snapshot(),
    () => f.engine.prepareAdvance(1),
    () => tx.commit(),
    () => tx.rollback(),
    () => tx.flushEffects(),
  ]) {
    assert.throws(action, { code: 'ROLLBACK_FAILED' })
  }
  assert.doesNotThrow(() => f.engine.dispose())
  assert.equal(discarded, 0)
})

test('captured barrier preflight checks all dependencies before any partial-apply undo', () => {
  const f = fixture(),
    events: string[] = []
  const barrier: PreparedScriptParticipant = {
    rollbackBarrier: true,
    apply() {
      events.push('index.apply')
      throw new Error('apply defect')
    },
    preflightRollback() {
      events.push('index.check')
      throw new Error('superseded destination')
    },
    rollback() {
      events.push('index.undo')
    },
    discard() {
      events.push('index.discard')
    },
  }
  const tx = f.engine.prepareDraft(draft => {
    draft.enlist({
      apply() {
        events.push('physical.apply')
      },
      rollback() {
        events.push('physical.undo')
      },
    })
    draft.enlist(barrier)
  })
  Object.assign(barrier, {
    rollbackBarrier: false,
    preflightRollback() {
      events.push('forged.check')
    },
  })
  assert.throws(() => tx.commit(), /apply defect; superseded destination/)
  assert.deepEqual(events, ['physical.apply', 'index.apply', 'index.check'])
  assert.equal(f.calls.includes('objects.rollback'), false)
  assert.equal(f.engine.failure?.code, 'ROLLBACK_FAILED')
  f.engine.dispose()
})

test('a committed barrier undo failure retains committed script state and prevents earlier physical undo', () => {
  const f = fixture(),
    events: string[] = []
  const tx = f.engine.prepareDraft(draft => {
    draft.setAttachmentFlag(reference, 31, 1)
    draft.enlist({
      apply() {},
      rollback() {
        events.push('physical.undo')
      },
    })
    draft.enlist({
      rollbackBarrier: true,
      apply() {},
      preflightRollback() {
        events.push('index.check')
      },
      rollback() {
        events.push('index.undo')
        throw new Error('installed index must remain')
      },
      discard() {
        events.push('index.discard')
      },
    })
  })
  tx.commit()
  assert.equal(f.engine.binding(reference.id).flags >>> 31, 1)
  assert.throws(() => tx.rollback(), { code: 'ROLLBACK_FAILED' })
  assert.equal(f.engine.binding(reference.id).flags >>> 31, 1)
  assert.deepEqual(events, ['index.check', 'index.check', 'index.undo'])
  assert.equal(f.calls.includes('objects.rollback'), false)
  assert.equal(f.engine.failure?.code, 'ROLLBACK_FAILED')
  f.engine.dispose()
})

test('reentrant mutations are rejected in preparation, apply, rollback and publication', () => {
  const f = fixture({
      0: ctx => {
        ctx.game.startDialogue(60)
        return api.flow.skipDefault()
      },
    }),
    phases: string[] = [],
    saved = f.engine.snapshot()
  const other = f.engine.prepareDraft(() => {})
  function check(phase: string) {
    phases.push(phase)
    for (const action of [
      () => f.engine.prepareDraft(() => {}),
      () => f.engine.prepareAdvance(0),
      () => f.engine.prepareRestore(saved),
      () => f.engine.registerAttachment('bad#9', { scriptId: reference.scriptId }),
      () => f.engine.dispose(),
      () => other.commit(),
    ])
      assert.throws(action, { code: 'REENTRANT_TRANSACTION' })
  }
  f.host.prepareDialogues = () => {
    check('prepare')
    return { apply() {}, rollback() {} }
  }
  const transaction = f.engine.prepareDraft(draft => {
    check('callback')
    draft.invoke(invocation(0))
    draft.enlist({
      apply() {
        check('apply')
      },
      rollback() {
        check('rollback')
      },
      publish() {
        check('publish')
      },
    })
  })
  transaction.commit()
  transaction.rollback()
  const publish = f.engine.prepareDraft(draft =>
    draft.enlist({
      apply() {
        check('apply')
      },
      rollback() {},
      publish() {
        check('publish')
      },
    }),
  )
  publish.commit()
  publish.flushEffects()
  assert.deepEqual(phases, ['callback', 'prepare', 'apply', 'rollback', 'apply', 'publish'])
  assert.deepEqual(f.engine.snapshot(), saved)
})

test('returned candidates, descriptors and retained script contexts cannot mutate a prepared transaction', () => {
  let retained: ServerScriptContext
  const f = fixture({
    11: ctx => {
      retained = ctx
      ctx.shared.variable(0).value = 7
      ctx.ui.message('original')
      return api.flow.skipDefault()
    },
  })
  let applied = 0
  const participant: PreparedScriptParticipant = {
    apply() {
      applied++
    },
    rollback() {},
  }
  const transaction = f.engine.prepareDraft(draft => {
    draft.invoke(invocation())
    draft.enlist(participant)
  })
  participant.apply = () => {
    throw new Error('mutated descriptor')
  }
  retained.shared.variable(0).value = 99
  retained.ui.message('late')
  transaction.candidate.shared.variables['owned:0'] = 123
  transaction.commit()
  transaction.flushEffects()
  assert.equal(applied, 1)
  assert.equal(f.engine.snapshot().shared.variables['owned:0'], 7)
  assert.deepEqual(f.messages, ['original'])
})

test('publisher and reporter failures remain committed, observable and nonreplayable; later deliveries still run once', () => {
  const f = fixture(),
    delivered: string[] = []
  f.host.reportPublicationError = error => {
    f.faults.push(error)
    throw new Error('reporter failed')
  }
  const transaction = f.engine.prepareDraft(draft => {
    draft.setAttachmentFlag(reference, 31, 1)
    draft.enlist({
      apply() {},
      rollback() {},
      publish() {
        delivered.push('first')
        throw new Error('send failed')
      },
    })
    draft.enlist({
      apply() {},
      rollback() {},
      publish() {
        delivered.push('second')
      },
    })
  })
  assert.throws(() => transaction.flushEffects(), { code: 'UNCOMMITTED_EFFECT' })
  transaction.commit()
  transaction.flushEffects()
  transaction.flushEffects()
  assert.deepEqual(delivered, ['first', 'second'])
  assert.equal(f.engine.binding(reference.id).flags, 0x80000002)
  assert.deepEqual(transaction.publicationErrors, [{ code: 'PUBLICATION_FAILED', message: 'send failed' }])
  assert.equal(f.faults.length, 1)
  assert.throws(() => transaction.rollback(), { code: 'STALE_TRANSACTION' })
  assert.throws(() => transaction.commit(), { code: 'STALE_TRANSACTION' })
})

test('an unflushed older transaction cannot publish a stale page after a newer commit', () => {
  const f = fixture(),
    delivered: number[] = []
  const old = f.engine.prepareDraft(draft =>
    draft.enlist({
      apply() {},
      rollback() {},
      publish() {
        delivered.push(1)
      },
    }),
  )
  old.commit()
  f.engine.prepareAdvance(125).commit()
  assert.throws(() => old.flushEffects(), { code: 'STALE_TRANSACTION' })
  assert.deepEqual(delivered, [])
})

// Exact native-host absence proof: no client/SCR API or mutable snapshot token.
const requiredAbsentHook = 'npc#22'
const absentHookFailure = (error: unknown) => error instanceof Error && /attachment|unbound/i.test(error.message)
function lateAttachmentFixture(dialogue = false) {
  const f = fixture({
    0: ctx => {
      if (dialogue) ctx.game.startDialogue(60)
      return api.flow.skipDefault()
    },
    11: ctx => {
      ctx.game.changeScript(ctx.attachee!, 22, reference.scriptId)
      ctx.ui.message('late hook')
      return api.flow.skipDefault()
    },
  })
  f.host.attachmentSlot = (object, point) =>
    object.id === 'npc' && point === 22
      ? {
          id: requiredAbsentHook,
          initial: { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
          validate() {},
        }
      : null
  return f
}

test('required unbound attachment authenticates its exact live draft and healthy proof expires after preparation', t => {
  const f = fixture(),
    foreign = fixture()
  t.after(() => {
    f.engine.dispose()
    foreign.engine.dispose()
  })
  let retained!: ScriptTransactionDraft
  const before = f.engine.snapshot(),
    tx = f.engine.prepareDraft(draft => {
      retained = draft
      f.engine.requireUnboundAttachment(draft, requiredAbsentHook)
      assert.throws(() => f.engine.requireUnboundAttachment({ ...draft }, requiredAbsentHook), {
        code: 'INVALID_INVOCATION',
      })
      assert.throws(() => foreign.engine.requireUnboundAttachment(draft, requiredAbsentHook), {
        code: 'INVALID_INVOCATION',
      })
      draft.setAttachmentFlag(reference, 31, 1)
    })
  assert.throws(() => f.engine.requireUnboundAttachment(retained, requiredAbsentHook), { code: 'INVALID_INVOCATION' })
  assert.deepEqual(f.engine.snapshot(), before)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.engine.binding(reference.id).flags, 0x80000002)
  assert.equal(f.engine.binding(requiredAbsentHook), undefined)
  const next = f.engine.prepareDraft(draft => {
    assert.throws(() => f.engine.requireUnboundAttachment(retained, requiredAbsentHook), { code: 'INVALID_INVOCATION' })
    f.engine.requireUnboundAttachment(draft, requiredAbsentHook)
  })
  next.commit()
  next.flushEffects()
  assert.equal(next.publicationErrors.length, 0)
})

test('caught required-unbound failure poisons earlier flag RNG and presentation changes', t => {
  const f = fixture({
    11: ctx => {
      ctx.game.random(1, 100)
      ctx.ui.message('discard')
      return api.flow.skipDefault()
    },
  })
  t.after(() => f.engine.dispose())
  const before = f.engine.snapshot()
  let fault: unknown
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.setAttachmentFlag(reference, 31, 1)
        draft.invoke(invocation())
        try {
          f.engine.requireUnboundAttachment(draft, reference.id)
        } catch (error) {
          fault = error
        }
        assert.equal(absentHookFailure(fault), true)
        assert.throws(
          () => draft.random(1, 100),
          error => error === fault,
        )
      }),
    error => error === fault,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.messages, [])
  assert.equal(f.engine.binding(reference.id).flags, 2)
})

test('required-unbound proof rejects a removed candidate when the real attachment is still live', t => {
  const f = fixture({
    11: ctx => {
      ctx.attachment.remove()
      return api.flow.skipDefault()
    },
  })
  t.after(() => f.engine.dispose())
  const before = f.engine.snapshot()
  let fault: unknown
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.invoke(invocation())
        assert.equal(draft.attachmentBinding(reference.id), null)
        try {
          f.engine.requireUnboundAttachment(draft, reference.id)
        } catch (error) {
          fault = error
        }
        assert.equal(absentHookFailure(fault), true)
      }),
    error => error === fault,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.engine.binding(reference.id).scriptId, reference.scriptId)
})

test('a later same-draft script install invalidates required absence before any physical apply', t => {
  const f = lateAttachmentFixture()
  t.after(() => f.engine.dispose())
  const before = f.engine.snapshot()
  let applied = 0,
    discarded = 0
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        f.engine.requireUnboundAttachment(draft, requiredAbsentHook)
        draft.invoke(invocation())
        assert.equal(draft.attachmentBinding(requiredAbsentHook)?.scriptId, reference.scriptId)
        draft.enlist({
          apply() {
            applied++
          },
          rollback() {},
          discard() {
            discarded++
          },
        })
      }),
    absentHookFailure,
  )
  assert.equal(applied, 0)
  assert.equal(discarded, 1)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.messages, [])
  // The identical real installation is valid without the selected absence
  // obligation, so rejection above is not a broken physical-slot fixture.
  const ordinary = f.engine.prepareDraft(draft => {
    draft.invoke(invocation())
  })
  ordinary.commit()
  ordinary.flushEffects()
  assert.equal(f.engine.binding(requiredAbsentHook).scriptId, reference.scriptId)
  assert.deepEqual(f.messages, ['late hook'])
})

test('dialogue preparation cannot install a hook after an earlier required-unbound proof', t => {
  const f = lateAttachmentFixture(true)
  t.after(() => f.engine.dispose())
  const before = f.engine.snapshot()
  let prepared = 0,
    applied = 0,
    discarded = 0
  f.host.prepareDialogues = (requests, draft) => {
    prepared++
    assert.equal(requests.length, 1)
    assert.equal(requests[0].entryLine, 60)
    draft.invoke(invocation())
    return {
      apply() {
        applied++
      },
      rollback() {},
      discard() {
        discarded++
      },
    }
  }
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        f.engine.requireUnboundAttachment(draft, requiredAbsentHook)
        draft.invoke(invocation(0))
      }),
    absentHookFailure,
  )
  assert.equal(prepared, 1)
  assert.equal(applied, 0)
  assert.equal(discarded, 1)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.messages, [])
  const ordinary = f.engine.prepare(invocation(0))
  ordinary.commit()
  ordinary.flushEffects()
  assert.equal(prepared, 2)
  assert.equal(applied, 1)
  assert.equal(f.engine.binding(requiredAbsentHook).scriptId, reference.scriptId)
})
