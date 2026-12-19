import type {
  ScriptDefinition,
  ScriptDialogueRequest,
  ScriptHost,
  ScriptObject,
  ServerScriptContext,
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
      sourcefile: 'script-dialogue-tests.ts',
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
function script(
  id: string,
  handler: (ctx: ServerScriptContext) => ReturnType<typeof api.flow.skipDefault> | void,
): ScriptDefinition {
  return { id, name: id, realm: 'server', entryPoints: { 0: handler } }
}
function fixture(
  definitions: ScriptDefinition[],
  options: { noParty?: boolean; noDialogue?: boolean; failApply?: boolean; failRollback?: boolean } = {},
) {
  const objects = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['other-pc', { id: 'other-pc', type: 'Pc' }],
    ['npc', { id: 'npc', type: 'Npc' }],
    ['other-npc', { id: 'other-npc', type: 'Npc' }],
    ['scenery', { id: 'scenery', type: 'Scenery' }],
  ])
  const leaders = new Map<string, string | null>([
    ['npc', null],
    ['other-npc', null],
  ])
  const jilted = new Set<string>(),
    off = new Map<string, boolean>(),
    prepared: ScriptDialogueRequest[][] = []
  let session: ScriptDialogueRequest[] = [],
    selected: string[] = []
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff: id => off.get(id) ?? false,
    select: () => selected.map(id => objects.get(id)!),
    ...(!options.noParty ? { party: { leaderId: id => leaders.get(id) ?? null, isJilted: id => jilted.has(id) } } : {}),
    prepareObjectWrites: writes => {
      const prior = new Map(off)
      return {
        apply() {
          for (const write of writes) off.set(write.targetId, write.off)
        },
        rollback() {
          off.clear()
          for (const [id, state] of prior) off.set(id, state)
        },
      }
    },
    ...(!options.noDialogue
      ? {
          prepareDialogues: (requests: readonly ScriptDialogueRequest[]) => {
            prepared.push(structuredClone([...requests]))
            const prior = session
            return {
              apply() {
                session = structuredClone([...requests])
                if (options.failApply) throw new Error('session application failed')
              },
              rollback() {
                session = prior
                if (options.failRollback) throw new Error('session rollback failed')
              },
            }
          },
        }
      : {}),
  }
  const engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-dialogue-hooks-v1', resolve: id => definitions.find(row => row.id === id) },
  })
  return {
    engine,
    objects,
    leaders,
    jilted,
    off,
    prepared,
    host,
    session: () => structuredClone(session),
    select: (ids: string[]) => {
      selected = ids
    },
    invoke: (scriptId: string, targets: object = {}) =>
      engine.prepare({ scriptId, triggererId: 'pc', attacheeId: 'npc', playerId: 'pc', ...targets }),
  }
}

test('a Dialog attachment stages its SCR source separately from the DLG entry and rolls back session/state/Off together', () => {
  const definition = script('owned:speaker', ctx => {
    ctx.attachment.flag(31).value = 1
    ctx.attachment.counter(2).value++
    ctx.shared.variable(3).value = 7
    ctx.game.toggleOff(ctx.attachee!, true)
    ctx.at(3)
    ctx.game.actions.dialog(217)
    return api.flow.skipDefault()
  })
  const f = fixture([definition])
  f.engine.registerAttachment('npc#9', { scriptId: definition.id })
  const before = f.engine.snapshot(),
    transaction = f.invoke(definition.id, { attachmentId: 'npc#9', attachmentPoint: 9 })
  assert.equal(transaction.runDefault, false)
  assert.deepEqual(transaction.dialogueRequests, [
    {
      dialogueId: definition.id,
      entryLine: 217,
      npcId: 'npc',
      playerId: 'pc',
      source: { scriptId: definition.id, line: 3, operation: 'dialog', opcode: 4 },
      attachmentId: 'npc#9',
      attachmentPoint: 9,
    },
  ])
  assert.deepEqual(f.session(), [])
  assert.deepEqual(f.engine.snapshot(), before)
  transaction.commit()
  assert.equal(f.session()[0].entryLine, 217)
  assert.equal(f.off.get('npc'), true)
  assert.equal(f.engine.binding('npc#9')!.flags, 0x80000000)
  assert.equal(f.engine.binding('npc#9')!.counters[2], 1)
  assert.equal(
    Object.hasOwn(f.engine.snapshot(), 'dialogues'),
    false,
    'conversation sessions are transient, never saved script state',
  )
  transaction.rollback()
  assert.deepEqual(f.session(), [])
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.off.has('npc'), false)
})

test('retained leader and jilted flags route original-style first/follower/dismissed/jilted branches', () => {
  const definition = script('owned:route', ctx => {
    const entry = ctx.game.conditions.objFollowingPc(ctx.attachee, ctx.triggerer)
      ? 79
      : ctx.game.conditions.localFlag(31)
        ? 217
        : ctx.game.conditions.objJilted(ctx.attachee)
          ? 228
          : 1
    ctx.at(3)
    ctx.game.actions.dialog(entry)
    return api.flow.skipDefault()
  })
  const f = fixture([definition])
  f.engine.registerAttachment('npc#9', { scriptId: definition.id })
  const entry = () =>
    f.invoke(definition.id, { attachmentId: 'npc#9', attachmentPoint: 9 }).dialogueRequests[0].entryLine
  assert.equal(entry(), 1)
  f.leaders.set('npc', 'pc')
  assert.equal(entry(), 79, 'waiting retains the leader handle even without active travel membership')
  f.leaders.set('npc', 'other-pc')
  assert.equal(entry(), 1)
  f.leaders.set('npc', null)
  f.jilted.add('npc')
  assert.equal(entry(), 228)
  const restored = f.engine.snapshot()
  restored.attachments['npc#9'].flags = 0x80000000
  f.engine.prepareRestore(restored).commit()
  assert.equal(entry(), 217, 'dismissed attachment flag precedes jilted condition')
})

test('jilted selector every requires at least one matching object; any counts only NPC flags', () => {
  const f = fixture([
    script('owned:quantifiers', ctx => {
      ctx.shared.variable(0).value = Number(ctx.game.conditions.objJilted(ctx.game.select(2)))
      ctx.shared.variable(1).value = Number(ctx.game.conditions.objJilted(ctx.game.select(3)))
    }),
  ])
  const evaluate = () => {
    f.invoke('owned:quantifiers').commit()
    return f.engine.snapshot().shared.variables
  }
  assert.deepEqual(evaluate(), { 'owned:0': 0, 'owned:1': 0 })
  f.jilted.add('npc')
  f.select(['npc', 'scenery'])
  assert.deepEqual(evaluate(), { 'owned:0': 0, 'owned:1': 1 })
  f.select(['npc', 'other-npc'])
  f.jilted.add('other-npc')
  assert.deepEqual(evaluate(), { 'owned:0': 1, 'owned:1': 1 })
})

test('following predicate compares single handles, including the original null/null equality', () => {
  const f = fixture([
    script('owned:handles', ctx => {
      ctx.shared.variable(0).value = Number(ctx.game.conditions.objFollowingPc(null, null))
      ctx.shared.variable(1).value = Number(ctx.game.conditions.objFollowingPc(ctx.extra, null))
      ctx.shared.variable(2).value = Number(ctx.game.conditions.objFollowingPc(ctx.attachee, ctx.triggerer))
    }),
  ])
  f.invoke('owned:handles', { extraId: 'scenery' }).commit()
  assert.deepEqual(f.engine.snapshot().shared.variables, { 'owned:0': 1, 'owned:1': 1, 'owned:2': 0 })
  f.leaders.set('npc', 'other-npc')
  f.invoke('owned:handles', { triggererId: 'other-npc' }).commit()
  assert.equal(
    f.engine.snapshot().shared.variables['owned:2'],
    1,
    'the original stored leader handle also permits NPC-led follower chains',
  )
})

test('missing party/dialogue services fault with precise row diagnostics and discard prior effects', () => {
  for (const [operation, options] of [
    ['objFollowingPc', { noParty: true }],
    ['objJilted', { noParty: true }],
    ['dialog', { noDialogue: true }],
  ] as const) {
    const f = fixture(
      [
        script('owned:unsupported', ctx => {
          ctx.shared.variable(0).value = 99
          ctx.game.toggleOff(ctx.attachee!, true)
          ctx.at(12)
          if (operation === 'objFollowingPc') ctx.game.conditions.objFollowingPc(ctx.attachee, ctx.triggerer)
          else if (operation === 'objJilted') ctx.game.conditions.objJilted(ctx.attachee)
          else ctx.game.actions.dialog(1)
        }),
      ],
      options,
    )
    const before = f.engine.snapshot()
    assert.throws(
      () => f.invoke('owned:unsupported'),
      error => {
        const fault = error as { code: string; source: { operation: string; line: number } }
        assert.equal(fault.code, 'UNSUPPORTED_OPERATION')
        assert.equal(fault.source.operation, operation)
        assert.equal(fault.source.line, 12)
        return true
      },
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.off.size, 0)
    assert.deepEqual(f.session(), [])
  }
})

test('non-PC triggerers do not open dialogue even when the host has no dialogue service', () => {
  const f = fixture(
    [
      script('owned:npc-use', ctx => {
        ctx.game.actions.dialog(1)
        return api.flow.skipDefault()
      }),
    ],
    { noDialogue: true },
  )
  const transaction = f.invoke('owned:npc-use', { triggererId: 'other-npc', playerId: null })
  assert.equal(transaction.runDefault, false)
  assert.deepEqual(transaction.dialogueRequests, [])
  transaction.commit()
})

test('partial session application failure restores prior world writes and leaves script state untouched', () => {
  const f = fixture(
    [
      script('owned:failed-session', ctx => {
        ctx.shared.variable(0).value = 1
        ctx.game.toggleOff(ctx.attachee!, true)
        ctx.game.actions.dialog(1)
      }),
    ],
    { failApply: true },
  )
  const before = f.engine.snapshot(),
    transaction = f.invoke('owned:failed-session')
  assert.throws(() => transaction.commit(), /session application failed/)
  assert.deepEqual(f.session(), [])
  assert.equal(f.off.size, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.throws(() => transaction.commit(), { code: 'STALE_TRANSACTION' }, 'a failed application cannot be retried')
})

test('a session rollback fault still restores other participants and script state, preserving the application error', () => {
  for (const failApply of [false, true]) {
    const f = fixture(
      [
        script('owned:rollback-fault', ctx => {
          ctx.shared.variable(0).value = 1
          ctx.game.toggleOff(ctx.attachee!, true)
          ctx.game.actions.dialog(1)
        }),
      ],
      { failApply, failRollback: true },
    )
    const before = f.engine.snapshot(),
      transaction = f.invoke('owned:rollback-fault')
    if (failApply) assert.throws(() => transaction.commit(), /session application failed/)
    else {
      transaction.commit()
      assert.throws(() => transaction.rollback(), /session rollback failed/)
    }
    assert.equal(f.off.size, 0)
    assert.deepEqual(f.session(), [])
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(() => transaction.commit(), { code: 'STALE_TRANSACTION' })
  }
})

test('a fault after a nested dialogue request never prepares a session or mutates state', () => {
  const f = fixture([
    script('owned:parent', ctx => {
      ctx.game.call('owned:child')
      ctx.at(8)
      ctx.game.actions.getStoryState(ctx.localNumber(0))
    }),
    script('owned:child', ctx => {
      ctx.shared.variable(0).value = 9
      ctx.game.actions.dialog(79)
      return api.flow.skipDefault()
    }),
  ])
  const before = f.engine.snapshot()
  assert.throws(() => f.invoke('owned:parent'), { code: 'UNSUPPORTED_OPERATION' })
  assert.deepEqual(f.prepared, [])
  assert.deepEqual(f.engine.snapshot(), before)
})

test('two conversation openings in one transaction fail rather than racing session ownership', () => {
  const f = fixture([
    script('owned:two', ctx => {
      ctx.game.actions.dialog(1)
      ctx.game.actions.dialog(79)
    }),
  ])
  assert.throws(() => f.invoke('owned:two'), { code: 'INVALID_EFFECT' })
  assert.deepEqual(f.prepared, [])
})

test('invalid host leader and jilted state are faults instead of false or invented membership', () => {
  const f = fixture([
    script('owned:leader', ctx => {
      ctx.at(2)
      ctx.game.conditions.objFollowingPc(ctx.attachee, ctx.triggerer)
    }),
    script('owned:jilt', ctx => {
      ctx.game.conditions.objJilted(ctx.attachee)
    }),
  ])
  f.leaders.set('npc', 'scenery')
  assert.throws(() => f.invoke('owned:leader'), { code: 'INVALID_STATE' })
  f.host.party!.isJilted = () => 1 as unknown as boolean
  assert.throws(() => f.invoke('owned:jilt'), { code: 'INVALID_STATE' })
})

test('scheduled conversation requests retain their invocation identity and cannot commit after disposal', () => {
  const f = fixture([
    script('owned:queue', ctx => {
      ctx.game.schedule('owned:later', 1)
    }),
    script('owned:later', ctx => {
      ctx.at(4)
      ctx.game.actions.dialog(79)
      return api.flow.skipDefault()
    }),
  ])
  f.invoke('owned:queue').commit()
  const due = f.engine.prepareAdvance(125)
  assert.equal(due.dialogueRequests[0].npcId, 'npc')
  assert.equal(due.dialogueRequests[0].playerId, 'pc')
  f.engine.dispose()
  assert.throws(() => due.commit(), { code: 'SCRIPT_DISPOSED' })
  assert.deepEqual(f.session(), [])
})
