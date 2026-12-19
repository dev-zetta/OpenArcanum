// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptHost,
  ScriptObject,
  ScriptTransactionDraft,
  PreparedScriptParticipant,
  ScriptFinalizationContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';
    export {default as Manager} from './shared/entity/Manager';export {default as AuthorityScripts} from './server/authority/AuthorityScripts';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-discard-owned.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function fixture(extra?: (ctx: any) => void) {
  const objects = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['npc', { id: 'npc', type: 'Npc' }],
  ])
  const log: string[] = [],
    effects: unknown[] = [],
    reports: unknown[] = [],
    reads: string[] = []
  let resolverDisposals = 0
  const definition = {
    id: 'discard:owned',
    name: 'Owned transaction resource witness',
    realm: 'server',
    entryPoints: {
      0(ctx) {
        ctx.shared.variable(0).value++
        ctx.data.random = ctx.game.random(1, 100000)
        ctx.ui.message('committed owned message', 'pc')
        extra?.(ctx)
        return api.flow.skipDefault()
      },
      1(ctx) {
        ctx.shared.variable(1).value++
        ctx.data.triggerer = ctx.triggerer?.id ?? null
        return api.flow.skipDefault()
      },
    },
  }
  const host: ScriptHost = {
    getObject(id) {
      reads.push(id)
      return objects.get(id) ?? null
    },
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation: effect => {
      effects.push(effect)
    },
    reportPublicationError: error => {
      reports.push(error)
    },
  }
  const engine = new api.Engine({
    host,
    resolver: {
      contentIdentity: 'owned-discard-v1',
      resolve: id => (id === definition.id ? definition : undefined),
      dispose() {
        resolverDisposals++
      },
    },
  })
  const invoke = (draft: ScriptTransactionDraft) =>
    draft.invoke({ scriptId: definition.id, triggererId: 'pc', attacheeId: 'npc', playerId: 'pc' })
  function resource(
    name: string,
    options: { applyFault?: boolean; discardFault?: boolean; publishFault?: boolean } = {},
  ) {
    const state = { reserved: true, applied: false, applies: 0, rollbacks: 0, discards: 0, publications: 0 }
    const participant: PreparedScriptParticipant = {
      apply() {
        log.push(`${name}:apply`)
        state.applies++
        state.applied = true
        if (options.applyFault) throw new Error(`${name} apply fault`)
      },
      rollback() {
        log.push(`${name}:rollback`)
        state.rollbacks++
        state.applied = false
      },
      discard() {
        log.push(`${name}:discard`)
        state.discards++
        assert.equal(state.applied, false, 'discard follows applied-resource rollback')
        if (options.discardFault) throw new Error(`${name} discard fault`)
        state.reserved = false
      },
      publish() {
        log.push(`${name}:publish`)
        state.publications++
        if (options.publishFault) throw new Error(`${name} publication fault`)
      },
    }
    return { participant, state }
  }
  return {
    engine,
    host,
    objects,
    log,
    effects,
    reports,
    reads,
    invoke,
    resource,
    get resolverDisposals() {
      return resolverDisposals
    },
  }
}

test('preparation faults discard captured reservations without applying, rolling back or publishing candidate state', () => {
  const f = fixture(),
    reservation = f.resource('birth'),
    before = f.engine.snapshot()
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.enlist(reservation.participant)
        f.invoke(draft)
        throw new Error('preparation fault')
      }),
    /preparation fault/,
  )
  assert.equal(reservation.state.discards, 1)
  assert.equal(reservation.state.reserved, false)
  assert.equal(reservation.state.applies, 0)
  assert.equal(reservation.state.rollbacks, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
  f.engine.dispose()
  assert.equal(reservation.state.discards, 1)
})

test('finalizer faults discard returned host and travel reservations as well as earlier enlisted resources', () => {
  const f = fixture(ctx => ctx.game.teleport(ctx.attachee, 'Owned destination', [4, 5])),
    early = f.resource('early'),
    host = f.resource('host'),
    travel = f.resource('travel'),
    before = f.engine.snapshot()
  f.host.prepareObjectWrites = () => host.participant
  f.host.prepareTeleports = () => travel.participant
  f.host.finalizeDraft = () => {
    throw new Error('finalizer fault')
  }
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.enlist(early.participant)
        f.invoke(draft)
      }),
    /finalizer fault/,
  )
  for (const reservation of [early, host, travel]) {
    assert.equal(reservation.state.discards, 1)
    assert.equal(reservation.state.reserved, false)
    assert.equal(reservation.state.applies, 0)
  }
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
})

test('derived object consequences apply after physical writes and travel and roll back before them', () => {
  const f = fixture(ctx => ctx.game.teleport(ctx.attachee, 'Owned destination', [4, 5]))
  const host = f.resource('host'),
    travel = f.resource('travel'),
    derived = f.resource('derived'),
    early = f.resource('early')
  f.host.prepareObjectWrites = () => host.participant
  f.host.prepareTeleports = () => travel.participant
  let calls = 0
  f.host.prepareObjectConsequences = (writes, draft, context) => {
    calls++
    assert.deepEqual(writes, [])
    assert.equal(context.restoring, false)
    assert.throws(() => draft.gameClockMs(), { code: 'EXPIRED_DRAFT' })
    return derived.participant
  }
  const transaction = f.engine.prepareDraft(draft => {
    draft.enlist(early.participant)
    f.invoke(draft)
  })
  assert.equal(calls, 1)
  transaction.commit()
  assert.deepEqual(
    f.log.filter(row => row.endsWith(':apply')),
    ['host:apply', 'travel:apply', 'derived:apply', 'early:apply'],
  )
  transaction.rollback()
  assert.deepEqual(
    f.log.filter(row => row.endsWith(':rollback')),
    ['early:rollback', 'derived:rollback', 'travel:rollback', 'host:rollback'],
  )
})

test('finalized-world participant applies after the sealed registration and rolls back before physical participants', () => {
  const f = fixture(),
    birth = f.resource('birth'),
    world = f.resource('world'),
    host = f.resource('host')
  f.host.prepareObjectWrites = () => host.participant
  let sealed = false,
    calls = 0
  f.host.finalizeDraft = draft => {
    assert.throws(() => draft.enlist(world.participant), { code: 'EXPIRED_DRAFT' })
    sealed = true
  }
  f.host.prepareFinalizedWorld = (draft, context) => {
    calls++
    assert.equal(sealed, true)
    assert.equal(context.gameClockMs, 0)
    assert.equal(context.restoring, false)
    assert.equal(Object.isFrozen(context), true)
    assert.throws(() => draft.gameClockMs(), { code: 'EXPIRED_DRAFT' })
    return {
      ...world.participant,
      preflightApply() {
        f.log.push('world:preflight')
        assert.equal(birth.state.applied, false)
        assert.equal(host.state.applied, false)
      },
    }
  }
  const pending = f.engine.prepareDraft(draft => {
    draft.enlist(birth.participant)
    f.invoke(draft)
  })
  assert.equal(calls, 1)
  assert.deepEqual(f.log, [])
  pending.commit()
  assert.deepEqual(f.log.slice(0, 4), ['world:preflight', 'host:apply', 'birth:apply', 'world:apply'])
  pending.rollback()
  assert.deepEqual(
    f.log.filter(row => row.endsWith(':rollback')),
    ['world:rollback', 'birth:rollback', 'host:rollback'],
  )
  assert.deepEqual(f.effects, [])
  f.engine.dispose()
})

test('a final-world apply fault rolls back the installed lifecycle and script clock before any publication', () => {
  const f = fixture(),
    birth = f.resource('birth'),
    world = f.resource('world', { applyFault: true }),
    before = f.engine.snapshot()
  f.host.prepareFinalizedWorld = () => world.participant
  const pending = f.engine.prepareDraft(draft => {
    draft.enlist(birth.participant)
    f.invoke(draft)
  })
  assert.throws(() => pending.commit(), /world apply fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
  assert.deepEqual(
    f.log.filter(row => row.endsWith(':rollback')),
    ['world:rollback', 'birth:rollback'],
  )
  assert.equal(world.state.discards, 1)
  assert.equal(birth.state.discards, 1)
  assert.equal(world.state.publications, 0)
  f.engine.dispose()
})

test('restoring final-world preparation sees the saved candidate while the normal draft remains revoked', () => {
  const f = fixture(),
    seen: unknown[] = []
  f.engine.prepareAdvance(125).commit()
  const saved = f.engine.snapshot()
  f.engine.prepareAdvance(125).commit()
  f.host.prepareFinalizedWorld = (draft, context) => {
    seen.push([context.gameClockMs, context.restoring, f.engine.clockMs])
    assert.throws(() => draft.enlist({ apply() {}, rollback() {} }), { code: 'EXPIRED_DRAFT' })
    return { apply() {}, rollback() {} }
  }
  const pending = f.engine.prepareRestore(saved)
  assert.deepEqual(seen, [[1000, true, 2000]])
  pending.commit()
  assert.equal(f.engine.clockMs, 1000)
  pending.rollback()
  assert.equal(f.engine.clockMs, 2000)
  f.engine.dispose()
})

test('invalid and asynchronous final-world preparations release already sealed reservations', async () => {
  for (const result of [null, 0, Promise.reject(Error('owned unsupported async world'))]) {
    const f = fixture(),
      birth = f.resource('birth'),
      before = f.engine.snapshot()
    f.host.prepareFinalizedWorld = (() => result) as unknown as NonNullable<ScriptHost['prepareFinalizedWorld']>
    assert.throws(
      () =>
        f.engine.prepareDraft(draft => {
          draft.enlist(birth.participant)
          f.invoke(draft)
        }),
      { code: 'INVALID_EFFECT' },
    )
    assert.equal(birth.state.applies, 0)
    assert.equal(birth.state.discards, 1)
    assert.deepEqual(f.engine.snapshot(), before)
    f.engine.dispose()
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('sealed finalization clocks are detached and shared across one outer transaction after nested calls', () => {
  const f = fixture(ctx => {
    ctx.game.call('discard:owned', 1)
    ctx.game.teleport(ctx.attachee, 'Owned destination', [4, 5])
  })
  const contexts: ScriptFinalizationContext[] = [],
    calls: string[] = []
  const observe = (name: string, draft: ScriptTransactionDraft | undefined, context: ScriptFinalizationContext) => {
    assert.equal(context.gameClockMs, 0)
    assert.equal(Object.isFrozen(context), true)
    assert.deepEqual(
      Reflect.ownKeys(context).sort(),
      name === 'consequences' ? ['gameClockMs', 'restoring'] : ['gameClockMs'],
    )
    assert.equal(Reflect.set(context, 'gameClockMs', 999), false)
    assert.throws(() => draft!.gameClockMs(), { code: 'EXPIRED_DRAFT' })
    contexts.push(context)
    calls.push(name)
  }
  f.host.prepareTeleports = (_writes, _objects, draft, context) => {
    observe('teleports', draft, context)
    return { apply() {}, rollback() {} }
  }
  f.host.prepareObjectConsequences = (_writes, draft, context) => {
    observe('consequences', draft, context)
    assert.equal(context.restoring, false)
    return { apply() {}, rollback() {} }
  }
  f.host.finalizeDraft = (draft, context) => observe('finalize', draft, context)
  const transaction = f.engine.prepareDraft(draft => f.invoke(draft))
  assert.deepEqual(calls, ['teleports', 'consequences', 'finalize'])
  assert.equal(contexts[0] === contexts[2], true, 'teleports and finalizer share the sealed scalar context')
  transaction.commit()
  assert.equal(f.engine.snapshot().shared.variables['discard:0'], 1)
  assert.equal(f.engine.snapshot().shared.variables['discard:1'], 1)
  f.host.prepareObjectConsequences = undefined
  f.host.finalizeDraft = undefined
  f.engine.prepareAdvance(250).commit()
  assert.equal(f.engine.clockMs, 2000)
  assert.deepEqual(
    contexts.map(context => context.gameClockMs),
    [0, 0, 0],
    'retaining context cannot turn it into a live clock',
  )
})

test('delayed script finalization uses the candidate clock while the live clock lags and late faults undo every participant', () => {
  const f = fixture(ctx => {
    if (ctx.shared.variable(0).value === 1) ctx.game.schedule('discard:owned', 1)
    else ctx.game.teleport(ctx.attachee, 'Owned destination', [4, 5])
  })
  f.engine.prepareDraft(draft => f.invoke(draft)).commit()
  const before = f.engine.snapshot(),
    observed: { hook: string; candidate: number; live: number }[] = []
  const host = f.resource('host'),
    travel = f.resource('travel'),
    derived = f.resource('derived', { applyFault: true })
  const observe = (hook: string, draft: ScriptTransactionDraft | undefined, context: ScriptFinalizationContext) => {
    observed.push({ hook, candidate: context.gameClockMs, live: f.engine.clockMs })
    assert.throws(() => draft!.gameClockMs(), { code: 'EXPIRED_DRAFT' })
  }
  f.host.prepareObjectWrites = () => host.participant
  f.host.prepareTeleports = (_writes, _objects, draft, context) => {
    observe('teleports', draft, context)
    return travel.participant
  }
  f.host.prepareObjectConsequences = (_writes, draft, context) => {
    observe('consequences', draft, context)
    return derived.participant
  }
  f.host.finalizeDraft = (draft, context) => observe('finalize', draft, context)
  const transaction = f.engine.prepareAdvance(125)
  assert.deepEqual(
    observed,
    ['teleports', 'consequences', 'finalize'].map(hook => ({ hook, candidate: 1000, live: 0 })),
  )
  assert.equal(transaction.candidate.scheduled.length, 0)
  assert.equal(transaction.candidate.clockMs, 1000)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.throws(() => transaction.commit(), /derived apply fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
  for (const resource of [host, travel, derived]) {
    assert.equal(resource.state.applied, false)
    assert.equal(resource.state.rollbacks, 1)
    assert.equal(resource.state.discards, 1)
  }
  f.host.prepareObjectWrites = () => ({ apply() {}, rollback() {} })
  f.host.prepareTeleports = (_writes, _objects, draft, context) => {
    observe('teleports', draft, context)
    return { apply() {}, rollback() {} }
  }
  f.host.prepareObjectConsequences = (_writes, draft, context) => {
    observe('consequences', draft, context)
    return { apply() {}, rollback() {} }
  }
  const retry = f.engine.prepareAdvance(125)
  retry.commit()
  assert.equal(f.engine.clockMs, 1000)
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  retry.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
})

test('restore finalization carries the saved candidate clock without advancing the live world', () => {
  const f = fixture(),
    observed: { clock: number; restoring: boolean }[] = []
  f.engine.prepareAdvance(250).commit()
  const saved = f.engine.snapshot()
  f.engine.prepareAdvance(125).commit()
  f.host.prepareObjectConsequences = (_writes, draft, context) => {
    observed.push({ clock: context.gameClockMs, restoring: context.restoring })
    assert.equal(f.engine.clockMs, 3000)
    assert.throws(() => draft.gameClockMs(), { code: 'EXPIRED_DRAFT' })
    return { apply() {}, rollback() {} }
  }
  f.host.finalizeDraft = (_draft, context) => {
    assert.equal(context.gameClockMs, 2000)
  }
  const transaction = f.engine.prepareRestore(saved)
  assert.deepEqual(observed, [{ clock: 2000, restoring: true }])
  assert.equal(f.engine.clockMs, 3000)
  transaction.commit()
  assert.equal(f.engine.clockMs, 2000)
  transaction.rollback()
  assert.equal(f.engine.clockMs, 3000)
})

test('async finalization hooks and nonvoid finalizers reject synchronously and discard earlier reservations', async () => {
  for (const hook of ['teleports', 'consequences', 'finalize', 'finalize-value'] as const) {
    const f = fixture(ctx => ctx.game.teleport(ctx.attachee, 'Owned destination', [4, 5]))
    const before = f.engine.snapshot(),
      host = f.resource('host'),
      travel = f.resource('travel'),
      derived = f.resource('derived')
    f.host.prepareObjectWrites = () => host.participant
    f.host.prepareTeleports = () => travel.participant
    f.host.prepareObjectConsequences = () => derived.participant
    const asynchronous = () => Promise.reject(new Error('rejected unsupported asynchronous finalizer'))
    if (hook === 'teleports')
      f.host.prepareTeleports = asynchronous as unknown as NonNullable<ScriptHost['prepareTeleports']>
    else if (hook === 'consequences')
      f.host.prepareObjectConsequences = asynchronous as unknown as NonNullable<ScriptHost['prepareObjectConsequences']>
    else if (hook === 'finalize') f.host.finalizeDraft = asynchronous
    else f.host.finalizeDraft = () => 1
    assert.throws(() => f.engine.prepareDraft(draft => f.invoke(draft)), { code: 'INVALID_EFFECT' })
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
    assert.equal(host.state.discards, 1)
    assert.equal(host.state.applies, 0)
    assert.equal(travel.state.discards, hook === 'teleports' ? 0 : 1)
    assert.equal(derived.state.discards, hook === 'teleports' || hook === 'consequences' ? 0 : 1)
    f.engine.dispose()
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('checkpoint restoration is explicit to derived object services and failed finalization releases their reservation', () => {
  const f = fixture(),
    restored: boolean[] = [],
    derived = f.resource('derived')
  f.host.prepareObjectConsequences = (_writes, _draft, context) => {
    restored.push(context.restoring)
    return derived.participant
  }
  const transaction = f.engine.prepareRestore(f.engine.snapshot())
  assert.deepEqual(restored, [true])
  transaction.rollback()
  assert.equal(derived.state.discards, 1)
  const next = f.resource('next')
  f.host.prepareObjectConsequences = () => next.participant
  f.host.finalizeDraft = () => {
    throw new Error('derived finalization fault')
  }
  assert.throws(() => f.engine.prepareDraft(() => {}), /derived finalization fault/)
  assert.equal(next.state.discards, 1)
  assert.equal(next.state.applies, 0)
})

test('captured apply preflights reject stale derived state before any physical participant writes', () => {
  const f = fixture(),
    host = f.resource('host'),
    derived = f.resource('derived')
  f.host.prepareObjectWrites = () => host.participant
  let current = true
  derived.participant.preflightApply = function () {
    assert.equal(this === derived.participant, true)
    if (!current) throw new Error('stale derived baseline')
  }
  f.host.prepareObjectConsequences = () => derived.participant
  const before = f.engine.snapshot(),
    transaction = f.engine.prepareDraft(() => {})
  derived.participant.preflightApply = () => {}
  current = false
  assert.throws(() => transaction.commit(), /stale derived baseline/)
  assert.equal(host.state.applies, 0)
  assert.equal(derived.state.applies, 0)
  assert.equal(host.state.discards, 1)
  assert.equal(derived.state.discards, 1)
  assert.deepEqual(f.engine.snapshot(), before)
})

test('nonvoid and asynchronous apply preflights reject before physical effects', async () => {
  for (const preflight of [() => 1, () => Promise.resolve()]) {
    const f = fixture(),
      host = f.resource('host'),
      derived = f.resource('derived')
    f.host.prepareObjectWrites = () => host.participant
    derived.participant.preflightApply = preflight
    f.host.prepareObjectConsequences = () => derived.participant
    const transaction = f.engine.prepareDraft(() => {})
    assert.throws(() => transaction.commit(), { code: 'INVALID_EFFECT' })
    assert.equal(host.state.applies, 0)
    assert.equal(derived.state.applies, 0)
    assert.equal(derived.state.discards, 1)
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('travel preparation faults also discard an already returned host reservation', () => {
  const f = fixture(ctx => ctx.game.teleport(ctx.attachee, 'Owned destination', [4, 5])),
    host = f.resource('host')
  f.host.prepareObjectWrites = () => host.participant
  f.host.prepareTeleports = () => {
    throw new Error('travel preparation fault')
  }
  assert.throws(() => f.engine.prepareDraft(draft => f.invoke(draft)), /travel preparation fault/)
  assert.equal(host.state.discards, 1)
  assert.equal(host.state.reserved, false)
  assert.equal(host.state.applies, 0)
})

test('dialogue handoff resources join preparation cleanup when finalization fails', () => {
  const f = fixture(ctx => ctx.game.startDialogue(1)),
    dialogue = f.resource('dialogue')
  f.host.prepareDialogues = () => dialogue.participant
  f.host.finalizeDraft = () => {
    throw new Error('seal dialogue fault')
  }
  assert.throws(() => f.engine.prepareDraft(draft => f.invoke(draft)), /seal dialogue fault/)
  assert.equal(dialogue.state.discards, 1)
  assert.equal(dialogue.state.reserved, false)
  assert.equal(dialogue.state.applies, 0)
})

test('validation-only Off preparation releases its unused resource on success and later script failure', () => {
  for (const fault of [false, true]) {
    const f = fixture(ctx => {
      ctx.game.toggleOff(ctx.attachee)
      if (fault) throw new Error('fault after Off capability probe')
    })
    const reservations: ReturnType<typeof f.resource>[] = []
    f.host.prepareObjectWrites = () => {
      const resource = f.resource(`write:${reservations.length}`)
      reservations.push(resource)
      return resource.participant
    }
    if (fault) assert.throws(() => f.engine.prepareDraft(draft => f.invoke(draft)), /fault after Off/)
    else {
      const transaction = f.engine.prepareDraft(draft => f.invoke(draft))
      assert.equal(reservations.length, 2)
      assert.equal(reservations[1].state.discards, 0)
      transaction.rollback()
      assert.equal(reservations[1].state.discards, 1)
    }
    assert.equal(reservations[0].state.discards, 1)
    assert.equal(reservations[0].state.reserved, false)
    assert.equal(reservations[0].state.applies, 0)
    assert.equal(reservations[0].state.rollbacks, 0)
  }
})

test('unused rollback discards resources once and permanently consumes the prepared transaction', () => {
  const f = fixture(),
    reservation = f.resource('unused'),
    transaction = f.engine.prepareDraft(draft => {
      draft.enlist(reservation.participant)
      f.invoke(draft)
    })
  transaction.rollback()
  transaction.rollback()
  assert.equal(reservation.state.discards, 1)
  assert.equal(reservation.state.rollbacks, 0)
  assert.equal(reservation.state.applies, 0)
  assert.throws(() => transaction.commit(), { code: 'STALE_TRANSACTION' })
  f.engine.dispose()
  assert.equal(reservation.state.discards, 1)
})

test('late apply fault rolls back started participants and discards every reservation including an unstarted participant', () => {
  const f = fixture(),
    first = f.resource('first'),
    failing = f.resource('failing', { applyFault: true }),
    unstarted = f.resource('unstarted'),
    before = f.engine.snapshot()
  const transaction = f.engine.prepareDraft(draft => {
    for (const resource of [first, failing, unstarted]) draft.enlist(resource.participant)
    f.invoke(draft)
  })
  assert.throws(() => transaction.commit(), /failing apply fault/)
  assert.equal(first.state.rollbacks, 1)
  assert.equal(failing.state.rollbacks, 1)
  assert.equal(unstarted.state.rollbacks, 0)
  assert.equal(unstarted.state.applies, 0)
  for (const resource of [first, failing, unstarted]) {
    assert.equal(resource.state.discards, 1)
    assert.equal(resource.state.reserved, false)
  }
  assert.ok(f.log.indexOf('failing:rollback') < f.log.indexOf('first:rollback'))
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
  assert.throws(() => transaction.commit(), { code: 'STALE_TRANSACTION' })
  transaction.rollback()
  assert.equal(first.state.discards, 1)
})

test('stale commit frees unused reservations without replaying their apply or damaging a newer committed state', () => {
  const f = fixture(),
    reservation = f.resource('stale'),
    old = f.engine.prepareDraft(draft => {
      draft.enlist(reservation.participant)
      f.invoke(draft)
    })
  const current = f.engine.prepareDraft(draft => f.invoke(draft))
  current.commit()
  const saved = f.engine.snapshot()
  assert.throws(() => old.commit(), { code: 'STALE_TRANSACTION' })
  assert.equal(reservation.state.discards, 1)
  assert.equal(reservation.state.applies, 0)
  assert.deepEqual(f.engine.snapshot(), saved)
  old.rollback()
  f.engine.dispose()
  assert.equal(reservation.state.discards, 1)
})

test('world teardown discards all unused preparations once, continuing after an individual discard fault', () => {
  const f = fixture(),
    first = f.resource('first'),
    faulty = f.resource('faulty', { discardFault: true }),
    last = f.resource('last')
  const transactions = [first, faulty, last].map(resource =>
    f.engine.prepareDraft(draft => {
      draft.enlist(resource.participant)
      f.invoke(draft)
    }),
  )
  f.engine.dispose()
  f.engine.dispose()
  assert.equal(first.state.discards, 1)
  assert.equal(faulty.state.discards, 1)
  assert.equal(last.state.discards, 1)
  assert.equal(f.resolverDisposals, 1)
  assert.equal(first.state.reserved, false)
  assert.equal(last.state.reserved, false)
  for (const transaction of transactions) assert.throws(() => transaction.commit(), { code: 'SCRIPT_DISPOSED' })
})

test('successful commit retains reserved resources; explicit committed rollback releases them after host restoration', () => {
  const f = fixture(),
    first = f.resource('first'),
    last = f.resource('last'),
    before = f.engine.snapshot()
  const transaction = f.engine.prepareDraft(draft => {
    draft.enlist(first.participant)
    draft.enlist(last.participant)
    f.invoke(draft)
  })
  transaction.commit()
  assert.equal(first.state.discards, 0)
  assert.equal(last.state.discards, 0)
  assert.equal(first.state.applied, true)
  assert.throws(() => transaction.commit(), { code: 'STALE_TRANSACTION' })
  assert.equal(first.state.discards, 0, 'replay cannot discard the successful commit')
  transaction.rollback()
  assert.equal(first.state.discards, 1)
  assert.equal(last.state.discards, 1)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.ok(f.log.indexOf('last:rollback') < f.log.indexOf('first:rollback'))
  assert.ok(f.log.indexOf('first:rollback') < f.log.indexOf('last:discard'))
})

test('committed resources survive engine teardown and newer-state rollback rejection', () => {
  const f = fixture(),
    resource = f.resource('committed'),
    transaction = f.engine.prepareDraft(draft => {
      draft.enlist(resource.participant)
      f.invoke(draft)
    })
  transaction.commit()
  f.engine.prepareDraft(draft => f.invoke(draft)).commit()
  assert.throws(() => transaction.rollback(), { code: 'STALE_TRANSACTION' })
  assert.equal(resource.state.discards, 0)
  assert.equal(resource.state.applied, true)
  f.engine.dispose()
  assert.equal(resource.state.discards, 0, 'world services own committed resources, not unused-preparation cleanup')
})

test('publication failure is reported without discard or rollback, and later effects still publish once', () => {
  const f = fixture(),
    failed = f.resource('failed', { publishFault: true }),
    next = f.resource('next')
  const transaction = f.engine.prepareDraft(draft => {
    draft.enlist(failed.participant)
    draft.enlist(next.participant)
    f.invoke(draft)
  })
  transaction.commit()
  transaction.flushEffects()
  transaction.flushEffects()
  assert.equal(failed.state.publications, 1)
  assert.equal(next.state.publications, 1)
  assert.equal(f.effects.length, 1)
  assert.equal(f.reports.length, 1)
  assert.deepEqual(transaction.publicationErrors, [{ code: 'PUBLICATION_FAILED', message: 'failed publication fault' }])
  assert.equal(failed.state.discards, 0)
  assert.equal(next.state.discards, 0)
  assert.throws(() => transaction.rollback(), { code: 'STALE_TRANSACTION' })
})

test('discard callbacks are captured at enlist and cannot be swapped after preparation', () => {
  const f = fixture(),
    reservation = f.resource('captured'),
    transaction = f.engine.prepareDraft(draft => {
      draft.enlist(reservation.participant)
      f.invoke(draft)
    })
  reservation.participant.discard = () => {
    throw new Error('replacement must not run')
  }
  transaction.rollback()
  assert.equal(reservation.state.discards, 1)
  assert.equal(reservation.state.reserved, false)
})

test('captured rollback preflights reject before any host, shared state or RNG rewinds and permit a later valid rollback', () => {
  const f = fixture(),
    first = f.resource('first'),
    last = f.resource('last'),
    before = f.engine.snapshot()
  let stale = true
  first.participant.preflightRollback = function () {
    assert.equal(this, first.participant)
    if (stale) throw new Error('superseded host state')
  }
  last.participant.preflightRollback = () => {
    f.log.push('last:preflight')
  }
  const transaction = f.engine.prepareDraft(draft => {
    draft.enlist(first.participant)
    draft.enlist(last.participant)
    f.invoke(draft)
  })
  transaction.commit()
  const committed = f.engine.snapshot()
  first.participant.preflightRollback = () => {} // Replacing it cannot bypass the captured check.
  assert.throws(() => transaction.rollback(), /superseded host state/)
  assert.deepEqual(f.engine.snapshot(), committed)
  for (const resource of [first, last]) {
    assert.equal(resource.state.rollbacks, 0)
    assert.equal(resource.state.discards, 0)
    assert.equal(resource.state.applied, true)
  }
  assert.deepEqual(f.effects, [])
  stale = false
  transaction.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(first.state.rollbacks, 1)
  assert.equal(last.state.rollbacks, 1)
})

test('nonvoid and asynchronous rollback preflights reject without mutation or unhandled promise rejection', async () => {
  for (const result of [7, Promise.resolve(), Promise.reject(new Error('invalid async preflight'))]) {
    const f = fixture(),
      resource = f.resource('checked')
    resource.participant.preflightRollback = () => result as never
    const transaction = f.engine.prepareDraft(draft => {
      draft.enlist(resource.participant)
      f.invoke(draft)
    })
    transaction.commit()
    const committed = f.engine.snapshot()
    assert.throws(() => transaction.rollback(), { code: 'INVALID_EFFECT' })
    assert.deepEqual(f.engine.snapshot(), committed)
    assert.equal(resource.state.rollbacks, 0)
    assert.equal(resource.state.discards, 0)
  }
  await new Promise(resolve => setImmediate(resolve))
})

test('candidate restore resolves saved Gold timer identities before real world registration and executes only after registration', () => {
  const f = fixture(),
    gold = { id: 'runtime/Gold/1', type: 'Gold', prototype: 9076 } as ScriptObject,
    saved = f.engine.snapshot()
  saved.nextCall = 2
  saved.scheduled = [
    {
      id: 'call:1',
      dueMs: 8,
      invocation: { scriptId: 'discard:owned', entryLine: 1, triggererId: gold.id, attacheeId: 'npc', playerId: 'pc' },
    },
  ]
  const before = f.engine.snapshot(),
    resolved: string[] = []
  f.host.prepareObjectWrites = () => ({
    apply() {
      f.objects.set(gold.id, gold)
    },
    rollback() {
      f.objects.delete(gold.id)
    },
  })
  const transaction = f.engine.prepareRestore(saved, id => {
    resolved.push(id)
    return id === gold.id ? gold : (f.objects.get(id) ?? null)
  })
  assert.equal(f.objects.has(gold.id), false)
  assert.ok(resolved.includes(gold.id))
  assert.equal(f.reads.includes(gold.id), false)
  assert.deepEqual(f.engine.snapshot(), before)
  transaction.commit()
  assert.equal(f.objects.get(gold.id), gold)
  f.host.prepareObjectWrites = () => ({ apply() {}, rollback() {} })
  f.engine.prepareAdvance(1).commit()
  assert.equal(f.engine.snapshot().shared.variables['discard:1'], 1)
  assert.equal(f.engine.snapshot().data['discard:owned'].triggerer, undefined)
  assert.equal(f.engine.snapshot().data['discard:owned'].value.triggerer, gold.id)
})

test('restore candidate resolver is authoritative and rejects wrong or omitted identities without falling back to live objects', () => {
  for (const mode of ['missing', 'wrong', 'non-pc']) {
    const f = fixture(),
      saved = f.engine.snapshot(),
      before = f.engine.snapshot()
    saved.players.pc = { variables: {}, flags: {}, data: {} }
    const resolve = id =>
      mode === 'missing' ? null : mode === 'wrong' ? { id: 'foreign', type: 'Pc' } : { id, type: 'Gold' }
    assert.throws(
      () => f.engine.prepareRestore(saved, resolve),
      (error: any) => (mode === 'non-pc' ? error.code === 'INVALID_SNAPSHOT' : error.code === 'OBJECT_NOT_FOUND'),
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.reads, [])
  }
})

test('authority restore validation disposes an engine preparation rejected by later Off or metadata checks', () => {
  // Attachment admission now belongs to ScriptEngine's required/source-slot
  // validation before preparation. Its rollback cases are covered separately.
  for (const mode of ['off', 'metadata']) {
    const f = fixture(),
      resource = f.resource('restore'),
      wrapper = Object.create(api.AuthorityScripts.prototype)
    Object.assign(wrapper, {
      engine: f.engine,
      heartbeats: [],
      aiPermissions: {},
      bindings: new Map(),
      enabledHeartbeatScripts: new Set(),
      rng: 17,
      tickFailure: null,
      bindingMap: { entityManager: { entities: new Map() } },
      preparingObjects: null,
      preparingBindings: null,
      preparingRegistry: null,
      objects: new Map([['pc', { base: { type: 'Pc', flags: { has: () => false } } }]]),
      restores: new WeakMap(),
    })
    const value = { version: 2, engine: f.engine.snapshot(), heartbeats: [], aiPermissions: {}, rng: 17 },
      before = f.engine.snapshot()
    f.host.prepareObjectWrites = () => resource.participant
    if (mode === 'off') value.engine.off.pc = false
    if (mode === 'metadata') Object.defineProperty(wrapper, 'rng', { value: 17, writable: false, configurable: true })
    assert.throws(() => wrapper.prepareRestore(value), /Off checkpoint|writable|read.only|Cannot prepare/)
    assert.equal(resource.state.discards, 1)
    assert.equal(resource.state.reserved, false)
    assert.equal(resource.state.applies, 0)
    assert.equal(
      f.engine.pendingDiscards.size,
      0,
      'rejected saves must not retain inaccessible preparations until world teardown',
    )
    assert.deepEqual(f.engine.snapshot(), before)
    f.engine.dispose()
    assert.equal(resource.state.discards, 1)
  }
})

test('discard lifecycle releases real staged ECS Gold after unused, unstarted and committed rollback paths', async () => {
  for (const mode of ['unused', 'unstarted', 'committed', 'preparation']) {
    const manager = new api.Manager({
      options: { headless: true },
      events: new EventEmitter(),
      assetLoader: {
        async loadJsonFile() {
          return {
            Base: { type: 'Gold', prototype: 9076, location: [1, 1], flags: ['NoBlock'] },
            Item: { parent: null, invLocation: 0, flags: [] },
            Gold: { quantity: 1 },
          }
        },
      },
    })
    await manager.loadPrototype('9076', 'owned-gold-prototype')
    manager.messenger.resetCounters()
    const used = () =>
        Object.fromEntries(
          Object.entries(manager.poolStats() as Record<string, { used: number }>).map(([key, value]) => [
            key,
            value.used,
          ]),
        ),
      baseline = used()
    const f = fixture(),
      before = f.engine.snapshot()
    const prepare = () =>
      f.engine.prepareDraft(draft => {
        if (mode === 'unstarted') draft.enlist(f.resource('earlier', { applyFault: true }).participant)
        const allocation = manager.stageEntity('runtime/Gold/1', { Base: { prototype: 9076 }, Gold: { quantity: 12 } })
        const registration = manager.prepareStagedEntities([allocation])
        draft.enlist({
          apply: registration.apply,
          rollback: registration.rollback,
          publish: registration.publish,
          discard: allocation.dispose,
        })
        f.invoke(draft)
        if (mode === 'preparation') throw new Error('staged preparation fault')
      })
    if (mode === 'preparation') assert.throws(prepare, /staged preparation fault/)
    else {
      const transaction = prepare()
      if (mode === 'unstarted') assert.throws(() => transaction.commit(), /earlier apply fault/)
      else {
        if (mode === 'committed') {
          transaction.commit()
          assert.equal(manager.entities.size, 1)
        }
        transaction.rollback()
      }
    }
    assert.equal(manager.entities.size, 0)
    assert.equal(manager.dynamicEntities.size, 0)
    assert.equal(manager.dirtyEntities.size, 0)
    assert.equal(manager.messenger.fired, 0)
    assert.deepEqual(used(), baseline)
    assert.deepEqual(f.engine.snapshot(), before)
  }
})
