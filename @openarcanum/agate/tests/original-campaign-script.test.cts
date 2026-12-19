// SPDX-License-Identifier: GPL-3.0-or-later
import type ScriptEngine from '../dist-types/shared/scripting/ScriptEngine'
import type {
  ClientScriptContext,
  ScriptCampaign,
  ScriptDefinition,
  ScriptHost,
  ScriptTransactionDraft,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
import type AuthorityScripts from '../dist-types/server/authority/AuthorityScripts'
import type { AuthorityMap, AuthorityEntity } from '../dist-types/server/authority/AuthorityTypes'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let Engine: typeof ScriptEngine,
  Scripts: typeof AuthorityScripts,
  flow: typeof import('../dist-types/shared/scripting/ScriptApi').flow
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine.ts';export {default as Scripts} from './server/authority/AuthorityScripts.ts';export {flow} from './shared/scripting/ScriptApi.ts';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-campaign-script-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as import('node:module') & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as typeof Module & { _nodeModulePaths(root: string): string[] })._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  ;({ Engine, Scripts, flow } = compiled.exports)
})
interface CampaignState {
  story: number
  quests: Record<string, number>
  rumors: Record<string, boolean>
  areas: Record<string, boolean>
  training: Record<string, number>
}
function fixture(handler: (context: ServerScriptContext) => ReturnType<typeof flow.runDefault> | void, enabled = true) {
  let saved: CampaignState = {
    story: 0,
    quests: { 'pc:1160': 0, 'pc2:1160': 3, 'global:1160': 2 },
    rumors: { 'pc:2170': false, 'pc2:2170': true },
    areas: { 'pc:6': false, 'pc2:6': true },
    training: { 'pc:10': 1, 'pc2:10': 0 },
  }
  const candidates = new WeakMap<ScriptTransactionDraft, CampaignState>(),
    calls: { name: keyof ScriptCampaign; draft: ScriptTransactionDraft | undefined; values: unknown[] }[] = []
  const definitions = new Map<string, ScriptDefinition>([
    [
      'owned:campaign',
      { id: 'owned:campaign', name: 'Owned campaign SDK', realm: 'server', entryPoints: { 0: handler } },
    ],
  ])
  const candidate = (draft: ScriptTransactionDraft): CampaignState => {
    let value = candidates.get(draft)
    if (!value) {
      const previous = saved,
        next = structuredClone(saved)
      value = next
      candidates.set(draft, next)
      draft.enlist({
        apply() {
          saved = next
        },
        rollback() {
          saved = previous
        },
      })
    }
    return value
  }
  const current = (draft?: ScriptTransactionDraft) => (draft && candidates.get(draft)) || saved
  const read = <T,>(table: Record<string, T>, key: string): T => {
    if (!Object.hasOwn(table, key)) throw new Error('Owned missing campaign fact')
    return table[key]!
  }
  const note = (name: keyof ScriptCampaign, draft: ScriptTransactionDraft | undefined, ...values: unknown[]) =>
    calls.push({ name, draft, values })
  const campaign: ScriptCampaign = {
    storyState(draft) {
      note('storyState', draft)
      return current(draft).story
    },
    advanceStory(value, draft) {
      note('advanceStory', draft, value)
      const state = candidate(draft)
      state.story = Math.max(state.story, value)
    },
    questState(playerId, id, draft) {
      note('questState', draft, playerId, id)
      return read(current(draft).quests, `${playerId ?? 'global'}:${id}`)
    },
    advanceQuest(playerId, id, state, draft) {
      note('advanceQuest', draft, playerId, id, state)
      candidate(draft).quests[`${playerId}:${id}`] = state
    },
    knowsRumor(playerId, id, draft) {
      note('knowsRumor', draft, playerId, id)
      return read(current(draft).rumors, `${playerId}:${id}`)
    },
    learnRumor(playerId, id, draft) {
      note('learnRumor', draft, playerId, id)
      candidate(draft).rumors[`${playerId}:${id}`] = true
    },
    areaKnown(playerId, id, draft) {
      note('areaKnown', draft, playerId, id)
      return read(current(draft).areas, `${playerId}:${id}`)
    },
    revealArea(playerId, id, draft) {
      note('revealArea', draft, playerId, id)
      candidate(draft).areas[`${playerId}:${id}`] = true
    },
    skillTraining(playerId, id, draft) {
      note('skillTraining', draft, playerId, id)
      return read(current(draft).training, `${playerId}:${id}`)
    },
    train(playerId, id, tier, draft) {
      note('train', draft, playerId, id, tier)
      candidate(draft).training[`${playerId}:${id}`] = tier
    },
  }
  const host: ScriptHost = {
    getObject: id => (['pc', 'pc2', 'npc'].includes(id) ? { id, type: id === 'npc' ? 'Npc' : 'Pc' } : null),
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    ...(enabled ? { campaign } : {}),
  }
  const resolver = { contentIdentity: 'owned-campaign-script-v1', resolve: (id: string) => definitions.get(id) }
  const engine = new Engine({ host, resolver, seed: 123 })
  return {
    engine,
    host,
    campaign,
    definitions,
    resolver,
    calls,
    get saved() {
      return saved
    },
    prepare: () => engine.prepare({ scriptId: 'owned:campaign', triggererId: 'pc', attacheeId: 'npc', playerId: 'pc' }),
  }
}

test('named campaign APIs share one draft, observe prior writes, isolate PCs/global quests and roll back exact references', () => {
  const f = fixture(ctx => {
      const player = ctx.playerObject!,
        other = { id: 'pc2', type: 'Pc' }
      assert.equal(ctx.game.storyState(), 0)
      ctx.game.advanceStory(8)
      assert.equal(ctx.game.storyState(), 8)
      ctx.game.advanceStory(-2147483648)
      assert.equal(ctx.game.storyState(), 8)
      assert.equal(ctx.game.questState(player, 1160), 0)
      assert.equal(ctx.game.questState(null, 1160), 2)
      ctx.game.advanceQuest(player, 1160, 1)
      assert.equal(ctx.game.questState(player, 1160), 1)
      assert.equal(ctx.game.questState(other, 1160), 3)
      assert.equal(ctx.game.knowsRumor(player, 2170), false)
      ctx.game.learnRumor(player, 2170)
      assert.equal(ctx.game.knowsRumor(player, 2170), true)
      assert.equal(ctx.game.areaKnown(player, 6), false)
      ctx.game.revealArea(player, 6)
      assert.equal(ctx.game.areaKnown(player, 6), true)
      assert.equal(ctx.game.skillTraining(player, 10), 1)
      ctx.game.train(player, 10, 2)
      assert.equal(ctx.game.skillTraining(player, 10), 2)
      assert.equal(ctx.game.skillTraining(other, 10), 0)
      assert.equal(ctx.game.knowsRumor(other, 2170), true)
      return flow.runDefault()
    }),
    original = f.saved,
    snapshot = f.engine.snapshot(),
    transaction = f.prepare()
  assert.strictEqual(f.saved, original)
  assert.equal(original.story, 0)
  assert.ok(f.calls.every(row => row.draft === f.calls[0]!.draft))
  assert.ok(f.calls.every(row => row.draft))
  assert.deepEqual(
    f.calls.find(row => row.name === 'advanceStory' && row.values[0] === -2147483648)!.values,
    [-2147483648],
  )
  transaction.commit()
  assert.equal(f.saved.story, 8)
  assert.equal(f.saved.training['pc:10'], 2)
  assert.equal(f.saved.quests['pc2:1160'], 3)
  transaction.rollback()
  assert.strictEqual(f.saved, original)
  assert.deepEqual(f.engine.snapshot(), snapshot)
})

test('original story42 destination and43 input use source operand order and saved monotonic host state', () => {
  const f = fixture(ctx => {
      const result = ctx.localNumber(3)
      ctx.at(17)
      ctx.game.actions.setStoryState(8)
      ctx.game.actions.getStoryState(result)
      assert.equal(result.value, 8)
      ctx.game.actions.setStoryState(-1)
      ctx.game.actions.getStoryState(result)
      assert.equal(result.value, 8)
      ctx.shared.variable(0).value = result.value
      return flow.skipDefault()
    }),
    tx = f.prepare()
  tx.commit()
  assert.equal(f.saved.story, 8)
  assert.equal(f.engine.snapshot().shared.variables['owned:0'], 8)
  assert.deepEqual(
    f.calls.filter(row => row.name === 'advanceStory').map(row => row.values),
    [[8], [-1]],
  )
  const malformed = fixture(ctx => {
    ctx.at(19)
    ctx.game.actions.getStoryState(0)
  })
  assert.throws(
    () => malformed.prepare(),
    (error: unknown) =>
      !!error &&
      typeof error === 'object' &&
      'source' in error &&
      (error.source as { line: number; operation: string; opcode: number }).line === 19 &&
      (error.source as { opcode: number }).opcode === 42,
  )
})

test('unverified source campaign opcode layouts remain explicit unsupported operations', () => {
  for (const name of ['setPcQuestState', 'setQuestGlobalState', 'setRumor', 'quellRumor'] as const) {
    const f = fixture(ctx => {
      ctx.at(29)
      ctx.game.actions[name](ctx.playerObject, 1160, 1)
    })
    assert.throws(
      () => f.prepare(),
      (error: unknown) =>
        !!error && typeof error === 'object' && 'code' in error && error.code === 'UNSUPPORTED_OPERATION',
    )
    assert.deepEqual(f.calls, [])
  }
})

test('original map49 preserves number/FIRST operands and the host owns PC admission in the same draft', () => {
  const f = fixture(ctx => {
    ctx.at(41)
    ctx.game.actions.markMapLocation(6, {
      kind: 'selection',
      selector: 6,
      any: true,
      objects: [{ id: 'pc' }, { id: 'pc2' }],
    } as any)
    ctx.game.markMapLocation(ctx.attachee!, 6)
    ctx.game.markMapLocation(null, -0x80000000)
  })
  f.campaign.markMapLocation = (id, area, draft) => {
    f.calls.push({ name: 'markMapLocation', draft, values: [id, area] })
    if (id === 'pc') f.campaign.revealArea(id, area, draft)
  }
  const before = f.saved,
    tx = f.prepare()
  assert.equal(f.saved.areas['pc:6'], false)
  assert.deepEqual(
    f.calls.filter(r => r.name === 'markMapLocation').map(r => r.values),
    [
      ['pc', 6],
      ['npc', 6],
      [null, -0x80000000],
    ],
  )
  assert.ok(f.calls.every(r => r.draft === f.calls[0]!.draft))
  tx.commit()
  assert.equal(f.saved.areas['pc:6'], true)
  assert.equal(f.saved.areas['pc2:6'], true)
  tx.rollback()
  assert.equal(f.saved === before, true)
})
test('original map discovery faults retain original row/opcode and roll back prior script state', () => {
  for (const kind of ['missing', 'throw', 'async', 'result'] as const) {
    const f = fixture(ctx => {
      ctx.shared.variable(17).value = 1
      ctx.at(42)
      ctx.game.actions.markMapLocation(6, ctx.playerObject)
    })
    if (kind === 'throw')
      f.campaign.markMapLocation = () => {
        throw Error('owned map host fault')
      }
    if (kind === 'async') f.campaign.markMapLocation = (() => Promise.resolve()) as any
    if (kind === 'result') f.campaign.markMapLocation = (() => true) as any
    const before = f.engine.snapshot()
    assert.throws(
      () => f.prepare(),
      (e: any) => e.source?.line === 42 && e.source?.opcode === 49 && e.source?.operation === 'markMapLocation',
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('original item17 uses explicit inventory results with nonempty ANY/ALL and signed NAME numbers', () => {
  const calls: (string | null)[] = [],
    f = fixture(ctx => {
      const selection = (any: boolean, objects: any[]) => ({ kind: 'selection', selector: 6, any, objects }) as any
      assert.equal(ctx.game.conditions.objHasItemNamed(selection(true, [{ id: 'pc' }, { id: 'pc2' }]), 2021), true)
      assert.equal(ctx.game.conditions.objHasItemNamed(selection(false, [{ id: 'pc' }, { id: 'pc2' }]), 2021), false)
      assert.equal(ctx.game.conditions.objHasItemNamed(selection(false, [{ id: 'pc' }]), 2021), true)
      assert.equal(ctx.game.conditions.objHasItemNamed(selection(true, []), 2021), false)
      assert.equal(ctx.game.conditions.objHasItemNamed(selection(false, []), 2021), false)
      assert.equal(ctx.game.hasItemNamed(null, -0x80000000), false)
      assert.equal(ctx.game.hasItemNamed(ctx.attachee!, 2021), false)
    })
  f.host.items = {
    hasNamed: (id, name, draft) => {
      assert.ok(draft)
      calls.push(id)
      return id === 'pc' && name === 2021
    },
    destroy() {},
    destroyNamed() {},
    isDestroyed: () => false,
  }
  const tx = f.prepare()
  tx.commit()
  assert.deepEqual(calls, ['pc', 'pc2', 'pc', 'pc2', 'pc', null, 'npc'])
})
test('original inventory NAME condition rejects unavailable, async and fabricated host results atomically', () => {
  for (const kind of ['missing', 'async', 'number', 'throw'] as const) {
    const f = fixture(ctx => {
      ctx.shared.variable(17).value = 1
      ctx.at(43)
      ctx.game.conditions.objHasItemNamed(ctx.playerObject, 2021)
    })
    if (kind !== 'missing')
      f.host.items = {
        hasNamed: (() => {
          if (kind === 'throw') throw Error('owned inventory read fault')
          return kind === 'async' ? Promise.resolve(true) : 1
        }) as any,
        destroy() {},
        destroyNamed() {},
        isDestroyed: () => false,
      }
    const before = f.engine.snapshot()
    assert.throws(
      () => f.prepare(),
      (e: any) => e.source?.line === 43 && e.source?.opcode === 17 && e.source?.operation === 'objHasItemNamed',
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('campaign character targets resolve registered PCs; null is permitted only for the explicit global quest read', () => {
  const attempts: ((ctx: ServerScriptContext) => unknown)[] = [
    ctx => ctx.game.questState(ctx.attachee!, 1160),
    ctx => ctx.game.advanceQuest(ctx.attachee!, 1160, 1),
    ctx => ctx.game.knowsRumor(ctx.attachee!, 2170),
    ctx => ctx.game.learnRumor(ctx.attachee!, 2170),
    ctx => ctx.game.areaKnown(ctx.attachee!, 6),
    ctx => ctx.game.revealArea(ctx.attachee!, 6),
    ctx => ctx.game.skillTraining(ctx.attachee!, 10),
    ctx => ctx.game.train(ctx.attachee!, 10, 1),
    ctx => ctx.game.advanceQuest(null!, 1160, 1),
    ctx => ctx.game.train({ id: 'npc', type: 'Pc' }, 10, 1),
    ctx => ctx.game.learnRumor({ id: 'missing', type: 'Pc' }, 2170),
  ]
  for (const attempt of attempts) {
    const f = fixture(ctx => {
        ctx.shared.variable(0).value = 99
        ctx.game.advanceStory(1)
        try {
          attempt(ctx)
        } catch {}
        return flow.runDefault()
      }),
      before = f.saved,
      snapshot = f.engine.snapshot()
    assert.throws(() => f.prepare())
    assert.strictEqual(f.saved, before)
    assert.deepEqual(f.engine.snapshot(), snapshot)
  }
})

test('invalid campaign numbers poison prior script/campaign changes even when caught', () => {
  const attempts: ((ctx: ServerScriptContext) => unknown)[] = [
    ctx => ctx.game.advanceStory(1.5),
    ctx => ctx.game.advanceStory(2147483648),
    ctx => ctx.game.questState(null, -1),
    ctx => ctx.game.advanceQuest(ctx.playerObject!, 1160, 7),
    ctx => ctx.game.learnRumor(ctx.playerObject!, NaN),
    ctx => ctx.game.revealArea(ctx.playerObject!, -1),
    ctx => ctx.game.skillTraining(ctx.playerObject!, 12),
    ctx => ctx.game.train(ctx.playerObject!, 10, 4),
  ]
  for (const attempt of attempts) {
    const f = fixture(ctx => {
        ctx.shared.variable(0).value = 99
        ctx.game.advanceStory(1)
        try {
          attempt(ctx)
        } catch {}
        return flow.runDefault()
      }),
      before = f.saved,
      snapshot = f.engine.snapshot()
    assert.throws(() => f.prepare())
    assert.strictEqual(f.saved, before)
    assert.deepEqual(f.engine.snapshot(), snapshot)
  }
})

test('absent campaign host faults every named capability instead of supplying neutral or unknown defaults', () => {
  const attempts: ((ctx: ServerScriptContext) => unknown)[] = [
    ctx => ctx.game.storyState(),
    ctx => ctx.game.advanceStory(0),
    ctx => ctx.game.questState(null, 1160),
    ctx => ctx.game.advanceQuest(ctx.playerObject!, 1160, 0),
    ctx => ctx.game.knowsRumor(ctx.playerObject!, 2170),
    ctx => ctx.game.learnRumor(ctx.playerObject!, 2170),
    ctx => ctx.game.areaKnown(ctx.playerObject!, 6),
    ctx => ctx.game.revealArea(ctx.playerObject!, 6),
    ctx => ctx.game.skillTraining(ctx.playerObject!, 10),
    ctx => ctx.game.train(ctx.playerObject!, 10, 0),
  ]
  for (const attempt of attempts) {
    const f = fixture(ctx => {
        ctx.shared.variable(0).value = 9
        try {
          attempt(ctx)
        } catch {}
        return flow.runDefault()
      }, false),
      before = f.engine.snapshot()
    assert.throws(
      () => f.prepare(),
      (error: unknown) =>
        !!error && typeof error === 'object' && 'code' in error && error.code === 'UNSUPPORTED_OPERATION',
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('malformed host read results cannot become real quest, story, skill or knowledge facts', () => {
  const cases: [keyof ScriptCampaign, unknown, (ctx: ServerScriptContext) => unknown][] = [
    ['storyState', undefined, ctx => ctx.game.storyState()],
    ['storyState', -1, ctx => ctx.game.storyState()],
    ['questState', 7, ctx => ctx.game.questState(ctx.playerObject!, 1160)],
    ['skillTraining', 4, ctx => ctx.game.skillTraining(ctx.playerObject!, 10)],
    ['knowsRumor', 0, ctx => ctx.game.knowsRumor(ctx.playerObject!, 2170)],
    ['areaKnown', undefined, ctx => ctx.game.areaKnown(ctx.playerObject!, 6)],
  ]
  for (const [name, result, action] of cases) {
    const f = fixture(ctx => {
        ctx.shared.variable(0).value = 9
        ctx.game.advanceStory(1)
        try {
          action(ctx)
        } catch {}
        return flow.runDefault()
      }),
      before = f.engine.snapshot(),
      saved = f.saved
    Reflect.set(f.campaign, name, () => result)
    assert.throws(() => f.prepare())
    assert.deepEqual(f.engine.snapshot(), before)
    assert.strictEqual(f.saved, saved)
  }
})

test('host throws and unexpected mutation results revoke the whole candidate including earlier shared/RNG writes', () => {
  for (const result of [1, false, null, new Error('Owned campaign failure')]) {
    const f = fixture(ctx => {
        ctx.shared.variable(0).value = 9
        ctx.game.random(0, 100)
        ctx.game.advanceStory(1)
        try {
          ctx.game.learnRumor(ctx.playerObject!, 2170)
        } catch {}
        return flow.runDefault()
      }),
      before = f.engine.snapshot(),
      saved = f.saved
    f.campaign.learnRumor = (() => {
      if (result instanceof Error) throw result
      return result
    }) as unknown as ScriptCampaign['learnRumor']
    assert.throws(() => f.prepare())
    assert.deepEqual(f.engine.snapshot(), before)
    assert.strictEqual(f.saved, saved)
  }
})

test('thenable reads/mutations fault synchronously and consume later rejections without publishing state', async () => {
  for (const name of ['storyState', 'learnRumor'] as const) {
    const f = fixture(ctx => {
        ctx.game.advanceStory(1)
        try {
          if (name === 'storyState') ctx.game.storyState()
          else ctx.game.learnRumor(ctx.playerObject!, 2170)
        } catch {}
        return flow.runDefault()
      }),
      saved = f.saved,
      snapshot = f.engine.snapshot()
    Reflect.set(f.campaign, name, () => Promise.reject(new Error('Owned async campaign failure')))
    assert.throws(() => f.prepare())
    await new Promise(resolve => setImmediate(resolve))
    assert.strictEqual(f.saved, saved)
    assert.deepEqual(f.engine.snapshot(), snapshot)
  }
})

test('nested calls share campaign draft and retained game APIs cannot touch host services after preparation', () => {
  let retained: ServerScriptContext['game'] | undefined
  const f = fixture(ctx => {
    retained = ctx.game
    ctx.game.advanceStory(8)
    ctx.game.call('owned:child')
    assert.equal(ctx.game.questState(ctx.playerObject!, 1160), 1)
    return flow.runDefault()
  })
  f.definitions.set('owned:child', {
    id: 'owned:child',
    name: 'Owned nested campaign',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        assert.equal(ctx.game.storyState(), 8)
        ctx.game.advanceQuest(ctx.playerObject!, 1160, 1)
        return flow.skipDefault()
      },
    },
  })
  const tx = f.prepare(),
    calls = f.calls.length
  assert.ok(f.calls.every(row => row.draft === f.calls[0]!.draft))
  assert.throws(
    () => retained!.storyState(),
    (error: unknown) => !!error && typeof error === 'object' && 'code' in error && error.code === 'EXPIRED_DRAFT',
  )
  assert.throws(() => retained!.advanceStory(9))
  assert.equal(f.calls.length, calls)
  tx.commit()
  assert.equal(f.saved.story, 8)
  assert.equal(f.saved.quests['pc:1160'], 1)
})

test('scheduled and nested campaign hooks read their candidate clock before live engine time commits', () => {
  const f = fixture(ctx => {
      ctx.game.schedule('owned:due', 0.125)
      return flow.runDefault()
    }),
    clocks: number[] = [],
    drafts: ScriptTransactionDraft[] = []
  const learn = f.campaign.learnRumor,
    advance = f.campaign.advanceQuest
  f.campaign.learnRumor = (player, id, draft) => {
    clocks.push(draft.gameClockMs())
    drafts.push(draft)
    assert.equal(f.engine.snapshot().clockMs, 0)
    learn(player, id, draft)
  }
  f.campaign.advanceQuest = (player, id, state, draft) => {
    clocks.push(draft.gameClockMs())
    drafts.push(draft)
    advance(player, id, state, draft)
  }
  f.definitions.set('owned:due', {
    id: 'owned:due',
    name: 'Owned scheduled campaign',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        ctx.game.learnRumor(ctx.playerObject!, 2170)
        ctx.game.call('owned:nested-due')
        return flow.skipDefault()
      },
    },
  })
  f.definitions.set('owned:nested-due', {
    id: 'owned:nested-due',
    name: 'Owned nested due campaign',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        ctx.game.advanceQuest(ctx.playerObject!, 1160, 1)
        return flow.skipDefault()
      },
    },
  })
  f.prepare().commit()
  const before = f.engine.snapshot(),
    saved = f.saved,
    due = f.engine.prepareAdvance(20)
  assert.deepEqual(clocks, [160, 160], 'both hooks execute at current candidate time, not prior0 or timer deadline125')
  assert.strictEqual(drafts[0], drafts[1])
  assert.deepEqual(f.engine.snapshot(), before)
  assert.strictEqual(f.saved, saved)
  assert.throws(
    () => drafts[0]!.gameClockMs(),
    (error: unknown) => !!error && typeof error === 'object' && 'code' in error && error.code === 'EXPIRED_DRAFT',
  )
  due.commit()
  assert.equal(f.engine.snapshot().clockMs, 160)
  assert.equal(f.saved.rumors['pc:2170'], true)
  assert.equal(f.saved.quests['pc:1160'], 1)
  let retained: ScriptTransactionDraft | undefined
  f.engine.prepareDraft(draft => {
    retained = draft
    assert.equal(draft.gameClockMs(), 160)
    assert.equal(draft.gameClockMs(), 160)
  })
  assert.throws(() => retained!.gameClockMs())
  due.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
  assert.strictEqual(f.saved, saved)
})

test('faulting scheduled campaign hooks discard the advanced clock and remain due for one clean retry', () => {
  const f = fixture(ctx => {
      ctx.game.schedule('owned:due-fault', 0.125)
      return flow.runDefault()
    }),
    clocks: number[] = []
  let reject = true
  const learn = f.campaign.learnRumor
  f.campaign.learnRumor = (player, id, draft) => {
    clocks.push(draft.gameClockMs())
    learn(player, id, draft)
    if (reject) throw new Error('Owned scheduled campaign fault')
  }
  f.definitions.set('owned:due-fault', {
    id: 'owned:due-fault',
    name: 'Owned faulting due campaign',
    realm: 'server',
    entryPoints: {
      0: ctx => {
        ctx.game.learnRumor(ctx.playerObject!, 2170)
        return flow.skipDefault()
      },
    },
  })
  f.prepare().commit()
  const before = f.engine.snapshot(),
    saved = f.saved
  assert.throws(() => f.engine.prepareAdvance(20))
  assert.deepEqual(f.engine.snapshot(), before)
  assert.strictEqual(f.saved, saved)
  reject = false
  f.engine.prepareAdvance(20).commit()
  assert.deepEqual(clocks, [160, 160])
  assert.equal(f.engine.snapshot().clockMs, 160)
  assert.equal(f.engine.snapshot().scheduled.length, 0)
  assert.equal(f.saved.rumors['pc:2170'], true)
})

test('late participant failure restores script and campaign state and permits a clean retry', () => {
  let reject = true
  const f = fixture(ctx => {
    ctx.shared.variable(0).value = 9
    ctx.game.advanceStory(8)
    ctx.game.learnRumor(ctx.playerObject!, 2170)
    return flow.runDefault()
  })
  const learn = f.campaign.learnRumor
  f.campaign.learnRumor = (player, id, draft) => {
    learn(player, id, draft)
    draft.enlist({
      apply() {
        if (reject) throw new Error('Owned late campaign failure')
      },
      rollback() {},
    })
  }
  const saved = f.saved,
    before = f.engine.snapshot()
  assert.throws(() => f.prepare().commit())
  assert.strictEqual(f.saved, saved)
  assert.deepEqual(f.engine.snapshot(), before)
  reject = false
  f.prepare().commit()
  assert.equal(f.saved.story, 8)
  assert.equal(f.saved.rumors['pc:2170'], true)
})

test('AuthorityScripts constructor forwards the optional campaign adapter into the real script engine', () => {
  const owned = fixture(ctx => {
    ctx.game.advanceStory(8)
    assert.equal(ctx.game.storyState(), 8)
    return flow.runDefault()
  })
  const player = {
    id: 'pc',
    sourcePath: 'pc',
    base: { type: 'Pc', prototype: 16086, location: { x: 1, y: 1 }, flags: { has: () => false } },
  } as unknown as AuthorityEntity
  const map = { id: 'owned', entityManager: { entities: new Map([['pc', player]]) } } as unknown as AuthorityMap
  player.map = map
  const authority = Reflect.construct(Scripts, [
    map,
    player,
    owned.resolver,
    undefined,
    () => {},
    undefined,
    undefined,
    { campaign: owned.campaign },
  ]) as AuthorityScripts
  authority.engine.prepare({ scriptId: 'owned:campaign', playerId: 'pc', triggererId: 'pc' }).commit()
  assert.equal(owned.saved.story, 8)
})

// A client script has presentation state only; this is a compile-time contract.
function clientCannotAdvanceCampaign(ctx: ClientScriptContext): void {
  // @ts-expect-error Authoritative game/campaign APIs are server-only.
  ctx.game.advanceStory(8)
}
void clientCannotAdvanceCampaign
