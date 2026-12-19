// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptInvocation,
  ScriptObject,
  ScriptTransactionDraft,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default, flow: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-item-lifecycle-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ Engine, flow } = compiled.exports)
})
function script(id: string, handler: (ctx: any) => any): ScriptDefinition {
  return { id, name: id, realm: 'server', entryPoints: { 0: handler } }
}
interface Row {
  id: string
  type: string
  nameId: number
  owner: string | null
  location: [number, number]
  inventory: string[]
  destroyed: boolean
}
/** Owned fake lifecycle service. The engine must supply one revocable draft;
 * the real ownership/lifecycle implementation is tested independently. */
function fixture(
  definitions: ScriptDefinition[],
  options: { maxSteps?: number; maxCallDepth?: number; noItems?: boolean } = {},
) {
  let rows = new Map<string, Row>([
    [
      'pc',
      {
        id: 'pc',
        type: 'Pc',
        nameId: 0,
        owner: null,
        location: [8, 9],
        inventory: ['wine', 'other'],
        destroyed: false,
      },
    ],
    ['npc', { id: 'npc', type: 'Npc', nameId: 7, owner: null, location: [4, 5], inventory: [], destroyed: false }],
    [
      'wine',
      { id: 'wine', type: 'Food', nameId: 3608, owner: 'pc', location: [1, 1], inventory: [], destroyed: false },
    ],
    [
      'other',
      { id: 'other', type: 'Food', nameId: 3608, owner: 'pc', location: [2, 2], inventory: [], destroyed: false },
    ],
  ])
  const definitionsById = new Map(definitions.map(row => [row.id, row])),
    drafts = new WeakMap<ScriptTransactionDraft, Map<string, Row>>()
  const calls: {
    kind: string
    id: string | null
    nameId?: number
    draft: ScriptTransactionDraft
    invocation: Readonly<ScriptInvocation>
  }[] = []
  const hooks = new Map<string, string>(),
    effects: any[] = [],
    reads: { id: string; draft?: ScriptTransactionDraft }[] = []
  let applies = 0,
    retainedDraft: ScriptTransactionDraft | undefined
  function candidate(draft: ScriptTransactionDraft): Map<string, Row> {
    let value = drafts.get(draft)
    if (!value) {
      value = structuredClone(rows)
      drafts.set(draft, value)
      retainedDraft = draft
      const before = rows,
        staged = value
      draft.enlist({
        apply() {
          rows = staged
          applies++
        },
        rollback() {
          rows = before
        },
      })
    }
    return value
  }
  const host: any = {
    getObject(id: string, draft?: ScriptTransactionDraft): ScriptObject | null {
      reads.push({ id, draft })
      const row = ((draft && drafts.get(draft)) || rows).get(id)
      return row
        ? {
            id,
            type: row.type,
            prototype: row.type === 'Food' ? 10113 : 1,
            location: [...row.location] as [number, number],
          }
        : null
    },
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation(effect: any, recipientId: string | null) {
      effects.push({ effect, recipientId })
    },
  }
  const invokeHook = (
    id: string,
    point: number,
    triggererId: string,
    draft: ScriptTransactionDraft,
    invocation: Readonly<ScriptInvocation>,
  ): boolean => {
    const attachmentId = `${id}#${point}`,
      binding = (draft as any).attachmentBinding(attachmentId)
    return (
      !binding ||
      draft.invoke({
        scriptId: binding.scriptId,
        attachmentId,
        attachmentPoint: point,
        triggererId,
        attacheeId: id,
        extraId: null,
        playerId: invocation.playerId,
      })
    )
  }
  const destroy = (id: string | null, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>) => {
    calls.push({ kind: 'destroy', id, draft, invocation })
    if (id === null) return
    const value = candidate(draft),
      item = value.get(id)!
    if (item.destroyed || !invokeHook(id, 2, id, draft, invocation)) return
    const owner = item.owner && value.get(item.owner),
      destination = owner ? ([...owner.location] as [number, number]) : ([...item.location] as [number, number])
    if (owner) {
      owner.inventory = owner.inventory.filter(current => current !== id)
      item.owner = null
      invokeHook(id, 28, owner.id, draft, invocation)
    }
    item.location = destination
    item.destroyed = true
  }
  host.items = {
    destroy,
    destroyNamed(
      nameId: number,
      ownerId: string | null,
      draft: ScriptTransactionDraft,
      invocation: Readonly<ScriptInvocation>,
    ) {
      calls.push({ kind: 'named', id: ownerId, nameId, draft, invocation })
      if (ownerId === null) return
      const owner = candidate(draft).get(ownerId)
      if (!owner || !['Pc', 'Npc', 'Container'].includes(owner.type)) return
      const id = owner.inventory.find(id => candidate(draft).get(id)!.nameId === nameId)
      if (id) destroy(id, draft, invocation)
    },
    isDestroyed(id: string, draft?: ScriptTransactionDraft) {
      return ((draft && drafts.get(draft)) || rows).get(id)!.destroyed
    },
  }
  if (options.noItems) delete host.items
  const engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-item-lifecycle-v1', resolve: id => definitionsById.get(id) },
    maxSteps: options.maxSteps,
    maxCallDepth: options.maxCallDepth,
  })
  const invoke = (id: string) =>
    engine.prepare({ scriptId: id, triggererId: 'pc', attacheeId: 'npc', extraId: 'wine', playerId: 'pc' })
  function bind(id: string, point: number, scriptId: string) {
    hooks.set(`${id}#${point}`, scriptId)
    engine.registerAttachment(`${id}#${point}`, { scriptId, flags: 0, counters: [0, 0, 0, 0], data: {} })
  }
  return {
    engine,
    host,
    calls,
    effects,
    reads,
    invoke,
    bind,
    get rows() {
      return rows
    },
    get applies() {
      return applies
    },
    get draft() {
      return retainedDraft
    },
  }
}

test('SDK and original opcode126 share one staged lifecycle, preserve first-match identity, and save no duplicate destruction truth', () => {
  const f = fixture([
      script('life:main', ctx => {
        ctx.shared.variable(1).value = 9
        ctx.at(11, 'destroyItemNamed', 126)
        ctx.game.actions.destroyItemNamed(3608, ctx.triggerer)
        assert.equal(ctx.game.isDestroyed(ctx.extra), true)
        assert.deepEqual(ctx.object(ctx.extra).location, [8, 9])
        ctx.game.destroy(ctx.extra) // the host retains the canonical tombstone ID
        ctx.ui.message('consumed', 'pc')
        return flow.skipDefault()
      }),
    ]),
    before = f.engine.snapshot(),
    beforeRows = f.rows
  const transaction = f.invoke('life:main')
  assert.strictEqual(f.rows, beforeRows)
  assert.equal(f.rows.get('wine')!.destroyed, false)
  assert.deepEqual(f.effects, [])
  assert.deepEqual(Object.keys(transaction.candidate).sort(), Object.keys(before).sort())
  assert.equal(transaction.candidate.off.wine, undefined)
  transaction.commit()
  assert.equal(f.applies, 1)
  assert.equal(f.rows.get('wine')!.destroyed, true)
  assert.equal(f.rows.get('other')!.destroyed, false)
  assert.deepEqual(f.rows.get('pc')!.inventory, ['other'])
  assert.deepEqual(f.effects, [])
  assert.ok(f.calls.every(call => call.draft === f.draft))
  assert.ok(f.calls.every(call => Object.isFrozen(call.invocation)))
  assert.equal(f.calls[0].invocation.playerId, 'pc')
  assert.equal(f.calls[0].invocation.attacheeId, 'npc')
  transaction.rollback()
  assert.strictEqual(f.rows, beforeRows)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.effects, [])
})

test('Destroy2 veto affects only deletion; RemoveItem28 return is ignored and nested hooks have fresh locals plus shared attachment/world state', () => {
  for (const veto of [true, false]) {
    const events: string[] = []
    const f = fixture([
      script('life:main', ctx => {
        ctx.localNumber(0).value = 99
        ctx.player.variable(1).value = 4
        ctx.at(11, 'destroy', 68)
        ctx.game.actions.destroy(ctx.extra)
        assert.equal(ctx.localNumber(0).value, 99)
        ctx.shared.variable(2).value++
        ctx.ui.message('outer continued', 'pc')
        return flow.runDefault()
      }),
      script('life:destroy', ctx => {
        events.push('destroy')
        assert.equal(ctx.localNumber(0).value, 0)
        ctx.localNumber(0).value = 7
        assert.equal(ctx.triggerer.id, 'wine')
        assert.equal(ctx.attachee.id, 'wine')
        assert.equal(ctx.extra, null)
        assert.equal(ctx.playerObject.id, 'pc')
        assert.equal(ctx.player.variable(1).value, 4)
        assert.equal(ctx.game.isDestroyed(ctx.attachee), false)
        assert.deepEqual(ctx.attachee.location, [1, 1])
        ctx.attachment.counter(0).value++
        ctx.shared.variable(2).value++
        return veto ? flow.skipDefault() : flow.runDefault()
      }),
      script('life:remove', ctx => {
        events.push('remove')
        assert.equal(ctx.localNumber(0).value, 0)
        assert.equal(ctx.triggerer.id, 'pc')
        assert.equal(ctx.attachee.id, 'wine')
        assert.deepEqual(ctx.attachee.location, [1, 1])
        assert.equal(ctx.game.isDestroyed(ctx.attachee), false)
        ctx.attachment.counter(0).value++
        return flow.skipDefault()
      }),
    ])
    f.bind('wine', 2, 'life:destroy')
    f.bind('wine', 28, 'life:remove')
    const transaction = f.invoke('life:main')
    assert.equal(transaction.runDefault, true)
    transaction.commit()
    assert.deepEqual(events, veto ? ['destroy'] : ['destroy', 'remove'])
    assert.equal(f.rows.get('wine')!.destroyed, !veto)
    assert.equal(f.engine.snapshot().shared.variables['life:2'], 2)
    assert.equal(f.engine.snapshot().attachments['wine#2'].counters[0], 1)
    assert.equal(f.engine.snapshot().attachments['wine#28'].counters[0], veto ? 0 : 1)
    transaction.flushEffects()
    assert.deepEqual(f.effects, [
      { effect: { type: 'message', text: 'outer continued', targetId: 'pc' }, recipientId: 'pc' },
    ])
  }
})

test('same-draft named lookup sees the first pending removal and nested contexts resolve staged item location', () => {
  const f = fixture([
    script('life:main', ctx => {
      ctx.game.destroyItemNamed(3608, ctx.triggerer)
      ctx.game.destroyItemNamed(3608, ctx.triggerer)
      ctx.game.call('life:read', 0, { extraId: 'wine' })
      return flow.skipDefault()
    }),
    script('life:read', ctx => {
      assert.deepEqual(ctx.extra.location, [8, 9])
      assert.equal(ctx.game.isDestroyed(ctx.extra), true)
      return flow.runDefault()
    }),
  ])
  const transaction = f.invoke('life:main')
  assert.equal(f.rows.get('wine')!.destroyed, false)
  transaction.commit()
  assert.ok(f.rows.get('wine')!.destroyed)
  assert.ok(f.rows.get('other')!.destroyed)
  assert.deepEqual(f.rows.get('pc')!.inventory, [])
  assert.ok(f.reads.some(read => read.id === 'wine' && read.draft === f.draft))
})

test('null destruction is a no-op without host support; non-null unsupported calls retain original row/opcode diagnostics', () => {
  const f = fixture(
    [
      script('life:null', ctx => {
        ctx.game.destroy(null)
        ctx.game.destroyItemNamed(-1, null)
        assert.equal(ctx.game.isDestroyed(null), false)
        return flow.runDefault()
      }),
      script('life:unsupported', ctx => {
        ctx.at(11)
        ctx.game.actions.destroyItemNamed(3608, ctx.triggerer)
      }),
    ],
    { noItems: true },
  )
  const transaction = f.invoke('life:null')
  transaction.commit()
  assert.deepEqual(f.calls, [])
  assert.throws(
    () => f.invoke('life:unsupported'),
    (error: any) =>
      error.code === 'UNSUPPORTED_OPERATION' &&
      error.source.line === 11 &&
      error.source.opcode === 126 &&
      error.source.operation === 'destroyItemNamed',
  )
})

test('a caught lifecycle callback fault poisons the whole draft, rolling back earlier script, hook and item state without publishing', () => {
  for (const operation of ['destroy', 'named', 'state']) {
    const f = fixture([
        script('life:poison', ctx => {
          ctx.shared.variable(1).value = 4
          ctx.ui.message('must not escape', 'pc')
          try {
            if (operation === 'destroy') ctx.game.destroy(ctx.extra)
            else if (operation === 'named') ctx.game.destroyItemNamed(3608, ctx.triggerer)
            else ctx.game.isDestroyed(ctx.extra)
          } catch {
            ctx.shared.variable(1).value = 100
          }
          return flow.runDefault()
        }),
      ]),
      before = f.engine.snapshot(),
      rows = f.rows
    if (operation === 'state')
      f.host.items.isDestroyed = () => {
        throw new Error('lifecycle fault')
      }
    else {
      const method = operation === 'destroy' ? 'destroy' : 'destroyNamed',
        original = f.host.items[method]
      f.host.items[method] = (...args: any[]) => {
        original(...args)
        throw new Error('lifecycle fault')
      }
    }
    assert.throws(() => f.invoke('life:poison'), /lifecycle fault/)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.strictEqual(f.rows, rows)
    assert.deepEqual(f.effects, [])
    assert.equal(f.applies, 0)
  }
})

test('quantified destroy, malformed host returns and unsupported fresh object reads cannot be swallowed into success', () => {
  for (const fault of ['many', 'async', 'state', 'read']) {
    const f = fixture([
        script('life:invalid', ctx => {
          try {
            if (fault === 'many')
              ctx.game.actions.destroy({
                kind: 'selection',
                selector: 3,
                any: true,
                objects: [{ id: 'wine' }, { id: 'other' }],
              })
            else if (fault === 'state') ctx.game.isDestroyed(ctx.extra)
            else ctx.game.destroy(ctx.extra)
          } catch {
            /* an editable script must not hide a failed host capability */
          }
          return flow.runDefault()
        }),
      ]),
      before = f.engine.snapshot()
    if (fault === 'async') f.host.items.destroy = () => Promise.resolve()
    if (fault === 'state') f.host.items.isDestroyed = () => 'yes'
    if (fault === 'read') {
      const get = f.host.getObject
      f.host.getObject = (id: string, draft?: ScriptTransactionDraft) => {
        if (id === 'wine' && draft && f.reads.some(read => read.id === 'wine' && read.draft === draft))
          throw new Error('staged read failed')
        return get(id, draft)
      }
    }
    assert.throws(() => f.invoke('life:invalid'))
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.applies, 0)
  }
})

test('nested destruction obeys shared execution/call budgets and retained capabilities expire after preparation', () => {
  const recursive = fixture(
    [
      script('life:main', ctx => {
        ctx.game.destroy(ctx.extra)
      }),
      script('life:recursive', ctx => {
        ctx.game.destroy(ctx.attachee)
        return flow.runDefault()
      }),
    ],
    { maxCallDepth: 3 },
  )
  recursive.bind('wine', 2, 'life:recursive')
  assert.throws(
    () => recursive.invoke('life:main'),
    (error: any) => error.code === 'SCRIPT_BUDGET',
  )
  assert.equal(recursive.applies, 0)
  let retained: any
  const f = fixture([
    script('life:main', ctx => {
      retained = ctx
      ctx.game.destroy(ctx.extra)
      return flow.runDefault()
    }),
  ])
  const transaction = f.invoke('life:main'),
    calls = f.calls.length
  assert.throws(
    () => retained.game.destroy(retained.extra),
    (error: any) => error.code === 'EXPIRED_DRAFT',
  )
  assert.throws(
    () => retained.game.isDestroyed(retained.extra),
    (error: any) => error.code === 'EXPIRED_DRAFT',
  )
  assert.equal(f.calls.length, calls)
  transaction.commit()
  assert.equal(f.rows.get('wine')!.destroyed, true)
  const bounded = fixture(
    [
      script('life:main', ctx => {
        for (let i = 0; i < 20; i++) ctx.game.destroy(null)
      }),
    ],
    { maxSteps: 10 },
  )
  assert.throws(
    () => bounded.invoke('life:main'),
    (error: any) => error.code === 'SCRIPT_BUDGET',
  )
})

test('late participant application failure restores the exact lifecycle reference and separate worlds never share pending destruction', () => {
  const definition = script('life:main', ctx => {
    ctx.shared.variable(1).value++
    ctx.game.destroy(ctx.extra)
    ctx.ui.message('hidden', 'pc')
    return flow.skipDefault()
  })
  const first = fixture([definition]),
    second = fixture([definition]),
    before = first.engine.snapshot(),
    rows = first.rows
  const transaction = first.engine.prepareDraft(draft => {
    draft.invoke({ scriptId: 'life:main', triggererId: 'pc', attacheeId: 'npc', extraId: 'wine', playerId: 'pc' })
    draft.enlist({
      apply() {
        throw new Error('late apply failed')
      },
      rollback() {},
    })
  })
  assert.equal(second.rows.get('wine')!.destroyed, false)
  assert.throws(() => transaction.commit(), /late apply failed/)
  assert.strictEqual(first.rows, rows)
  assert.deepEqual(first.engine.snapshot(), before)
  assert.deepEqual(first.effects, [])
  second.invoke('life:main').commit()
  assert.equal(second.rows.get('wine')!.destroyed, true)
  assert.equal(first.rows.get('wine')!.destroyed, false)
})

test('a host lifecycle fault after successful nested hooks reports the original destruction row; hook faults retain their own row', () => {
  for (const nestedFault of [false, true]) {
    const f = fixture([
      script('life:main', ctx => {
        ctx.at(11)
        ctx.game.actions.destroy(ctx.extra)
        return flow.runDefault()
      }),
      script('life:hook', ctx => {
        ctx.at(23, 'owned-hook')
        if (nestedFault) throw new Error('nested fault')
        return flow.runDefault()
      }),
    ])
    f.bind('wine', 2, 'life:hook')
    if (!nestedFault) {
      const original = f.host.items.destroy
      f.host.items.destroy = (...args: any[]) => {
        original(...args)
        throw new Error('host fault after hook')
      }
    }
    assert.throws(
      () => f.invoke('life:main'),
      (error: any) =>
        nestedFault
          ? error.source.scriptId === 'life:hook' && error.source.line === 23
          : error.source.scriptId === 'life:main' &&
            error.source.line === 11 &&
            error.source.operation === 'destroy' &&
            error.source.opcode === 68,
    )
    assert.equal(f.applies, 0)
  }
})

test('same-draft hook replacement/removal chooses the candidate binding and returns frozen independent references', () => {
  for (const remove of [false, true]) {
    const events: string[] = []
    const f = fixture([
      script('life:main', ctx => {
        ctx.game.destroy(ctx.extra)
        return flow.runDefault()
      }),
      script('life:change', ctx => {
        if (remove) ctx.attachment.remove()
        else ctx.attachment.replace('life:new')
        return flow.runDefault()
      }),
      script('life:new', ctx => {
        events.push('new')
        ctx.attachment.counter(0).value++
        return flow.runDefault()
      }),
    ])
    f.bind('wine', 2, 'life:change')
    let retained: any
    const transaction = f.engine.prepareDraft((draft: any) => {
      retained = draft
      const original = draft.attachmentBinding('wine#2')
      assert.ok(Object.isFrozen(original))
      assert.equal(draft.attachmentBinding('missing#2'), null)
      draft.invoke({
        scriptId: 'life:change',
        attachmentId: 'wine#2',
        attachmentPoint: 2,
        triggererId: 'wine',
        attacheeId: 'wine',
        playerId: 'pc',
      })
      assert.equal(original.scriptId, 'life:change')
      assert.deepEqual(draft.attachmentBinding('wine#2'), remove ? null : { id: 'wine#2', scriptId: 'life:new' })
      draft.invoke({ scriptId: 'life:main', triggererId: 'pc', attacheeId: 'npc', extraId: 'wine', playerId: 'pc' })
      assert.equal(f.engine.peekBinding('wine#2')!.scriptId, 'life:change')
    })
    assert.deepEqual(events, remove ? [] : ['new'])
    assert.throws(
      () => retained.attachmentBinding('wine#2'),
      (error: any) => error.code === 'EXPIRED_DRAFT',
    )
    transaction.commit()
    assert.equal(f.rows.get('wine')!.destroyed, true)
    assert.equal(f.engine.snapshot().attachments['wine#2'].scriptId, remove ? '' : 'life:new')
  }
  const f = fixture([script('life:main', () => flow.runDefault())])
  assert.throws(
    () =>
      f.engine.prepareDraft((draft: any) => {
        try {
          draft.attachmentBinding('__proto__')
        } catch {}
      }),
    (error: any) => error.code === 'INVALID_STATE',
  )
})

test('schedule before destruction retains identities through checkpoints and consumes destroyed triggerer/attachee without dispatching', () => {
  for (const field of ['triggererId', 'attacheeId'] as const) {
    const definition = script('life:seed', ctx => {
        ctx.game.schedule('life:callback', 1, 0, { [field]: 'wine' })
        ctx.game.destroy(ctx.extra)
        return flow.runDefault()
      }),
      callback = script('life:callback', ctx => {
        ctx.shared.variable(8).value++
        return flow.runDefault()
      })
    const first = fixture([definition, callback])
    first.invoke('life:seed').commit()
    const saved = first.engine.snapshot()
    const savedCall = saved.scheduled[0]
    assert.ok(savedCall.invocation)
    assert.equal(savedCall.invocation[field], 'wine')
    const fresh = fixture([definition, callback])
    fresh.invoke('life:seed').commit()
    fresh.engine.prepareRestore(saved).commit()
    fresh.engine.prepareAdvance(125).commit()
    assert.deepEqual(fresh.engine.snapshot().scheduled, [])
    assert.equal(fresh.engine.snapshot().shared.variables['life:8'], undefined)
    assert.equal(fresh.rows.get('wine')!.destroyed, true)
  }
})

test('destruction before enqueue normalizes only native triggerer/attachee to null and dispatches after checkpoint restoration', () => {
  const definition = script('life:seed', ctx => {
      ctx.game.destroy(ctx.extra)
      ctx.game.schedule('life:callback', 1, 0, {
        triggererId: 'wine',
        attacheeId: 'wine',
        extraId: 'wine',
        playerId: 'wine',
      })
      return flow.runDefault()
    }),
    callback = script('life:callback', ctx => {
      assert.equal(ctx.triggerer, null)
      assert.equal(ctx.attachee, null)
      assert.equal(ctx.extra.id, 'wine')
      assert.equal(ctx.playerObject.id, 'wine')
      assert.equal(ctx.game.isDestroyed(ctx.extra), true)
      ctx.shared.variable(8).value++
      return flow.runDefault()
    })
  const first = fixture([definition, callback])
  first.invoke('life:seed').commit()
  const saved = first.engine.snapshot()
  const savedCall = saved.scheduled[0]
  assert.ok(savedCall.invocation)
  assert.deepEqual(savedCall.invocation, {
    scriptId: 'life:callback',
    entryLine: 0,
    triggererId: null,
    attacheeId: null,
    extraId: 'wine',
    playerId: 'wine',
  })
  const fresh = fixture([definition, callback])
  fresh.invoke('life:seed').commit()
  fresh.engine.prepareRestore(saved).commit()
  fresh.engine.prepareAdvance(125).commit()
  assert.equal(fresh.engine.snapshot().shared.variables['life:8'], 1)
  assert.deepEqual(fresh.engine.snapshot().scheduled, [])
})

test('an earlier due destruction suppresses only later native-target callbacks in that same draft and later live events continue', () => {
  const callbacks: string[] = []
  const f = fixture([
    script('life:seed', ctx => {
      // At an equal deadline the most recently inserted call dispatches first.
      ctx.game.schedule('life:live-due', 0, 0, { extraId: 'wine', playerId: 'wine' })
      ctx.game.schedule('life:blocked-due', 0, 0, { attacheeId: 'wine' })
      ctx.game.schedule('life:destroy-due', 0)
      return flow.runDefault()
    }),
    script('life:destroy-due', ctx => {
      callbacks.push('destroy')
      ctx.game.destroy(ctx.extra)
      return flow.runDefault()
    }),
    script('life:blocked-due', () => {
      callbacks.push('must not run')
      return flow.runDefault()
    }),
    script('life:live-due', ctx => {
      callbacks.push('live')
      assert.equal(ctx.game.isDestroyed(ctx.extra), true)
      ctx.shared.variable(8).value++
      return flow.runDefault()
    }),
  ])
  f.invoke('life:seed').commit()
  const transaction = f.engine.prepareAdvance(0)
  assert.equal(f.rows.get('wine')!.destroyed, false)
  assert.deepEqual(callbacks, ['destroy', 'live'])
  transaction.commit()
  assert.equal(f.rows.get('wine')!.destroyed, true)
  assert.equal(f.engine.snapshot().shared.variables['life:8'], 1)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
})

test('faulting lifecycle predicates during enqueue or due validation poison queue, clock and prior due effects', () => {
  for (const phase of ['enqueue', 'due']) {
    const f = fixture([
      script('life:seed', ctx => {
        try {
          ctx.game.schedule('life:callback', 1)
          if (phase === 'due') ctx.game.schedule('life:callback', 1)
        } catch {}
        return flow.runDefault()
      }),
      script('life:callback', ctx => {
        ctx.shared.variable(8).value++
        return flow.runDefault()
      }),
    ])
    if (phase === 'enqueue') {
      f.host.items.isDestroyed = () => {
        throw new Error('enqueue lifecycle failure')
      }
      assert.throws(() => f.invoke('life:seed'), /enqueue lifecycle failure/)
      assert.deepEqual(f.engine.snapshot().scheduled, [])
    } else {
      f.invoke('life:seed').commit()
      const before = f.engine.snapshot()
      let checks = 0
      f.host.items.isDestroyed = () => (++checks <= 2 ? false : 'invalid')
      assert.throws(
        () => f.engine.prepareAdvance(125),
        (error: any) =>
          error.code === 'INVALID_STATE' &&
          error.source.scriptId === 'engine:clock' &&
          error.source.operation === 'scheduled-object-validation',
      )
      assert.deepEqual(f.engine.snapshot(), before)
    }
    assert.equal(f.applies, 0)
  }
})
