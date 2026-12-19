// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptHostEvent, ScriptTransactionDraft } from '../src/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto'),
  Module = require('node:module') as typeof import('node:module')
let api: any
const DAY = 86400000,
  FIRST = 32400000,
  globalEvent = { kind: 'original-newspaper', nativeType: 27, holderId: null }
const ownedMes = '{5000}{490c Baseline}\n{5010}{490c Second}\n{5020}{490c Third}\n{5040}{490c After gap}\n'
const sha = (v: Uint8Array) => crypto.createHash('sha256').update(v).digest('hex')
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalNewspaperQueue'",
          "export * from './server/authority/OriginalNewspaperContent'",
          "export {default as Newspapers} from './server/authority/AuthorityOriginalNewspapers'",
          "export {default as Campaign} from './server/authority/OriginalCampaignState'",
          "export {default as Calendar,loadOriginalCalendar} from './server/authority/OriginalCalendar'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
          "export {originalRandomBetween} from './shared/scripting/OriginalRandom'",
          "export {flow} from './shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
async function content(text = ownedMes) {
  const init = Buffer.from('{4}{1885}\n{5}{15}\n'),
    calendar = await api.loadOriginalCalendar(
      {
        format: 'openarcanum-original-calendar',
        version: 1,
        profile: 'source-arcanum-calendar-v1',
        sourceEntry: 'rules/gameinit.mes',
        source: { path: 'source/init.mes', sha256: sha(init) },
      },
      { readBytes: async () => init },
    ),
    bytes = Buffer.from(text),
    descriptor = {
      format: 'openarcanum-original-newspapers',
      version: 1,
      profile: 'source-arcanum-newspapers-v1',
      calendarIdentity: calendar.identity,
      source: { sourceEntry: 'mes/gamenewspaper.mes', path: 'source/news.mes', sha256: sha(bytes) },
    },
    reader = { readBytes: async () => bytes }
  return {
    calendar,
    descriptor,
    reader,
    bytes,
    news: await api.loadOriginalNewspaperContent(descriptor, reader, calendar),
  }
}
async function fixture(text = ownedMes) {
  const c = await content(text),
    calendar = new api.Calendar(c.calendar),
    campaign = new api.Campaign({
      contentIdentity: 'a'.repeat(64),
      statePolicy: 'world-module-shared-v1',
      difficulty: 1,
      storyState: 0,
      quests: [{ id: 1000, experience: 0, alignmentAdjustment: 0 }],
      players: [{ id: 'pc', alignment: 0, skills: Array(12).fill(0) }],
      rumorIds: [],
      areas: [],
    })
  let owner: any,
    discarded = 0
  const definitions = new Map([
    [
      'owned:queue',
      {
        id: 'owned:queue',
        name: 'Owned midnight story',
        realm: 'server',
        entryPoints: {
          0(ctx: any) {
            ctx.game.queueNewspaper(1070)
            return api.flow.runDefault()
          },
        },
      },
    ],
    [
      'owned:schedule',
      {
        id: 'owned:schedule',
        name: 'Owned story timer',
        realm: 'server',
        entryPoints: {
          0(ctx: any) {
            ctx.game.schedule('owned:queue', FIRST / 1000)
            return api.flow.runDefault()
          },
        },
      },
    ],
  ])
  const engine = new api.Engine({
    seed: 1234,
    randomProfile: 'original-lcg15-v1',
    resolver: { contentIdentity: c.news.identity, resolve: (id: string) => definitions.get(id) },
    host: {
      getObject() {
        throw Error('Global event must not resolve an object')
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      dispatchHostEvent: (event: ScriptHostEvent, draft: ScriptTransactionDraft) => owner.dispatch(event, draft),
      discardHostEvent: () => {
        discarded++
      },
      finalizeDraft: (draft: ScriptTransactionDraft) => {
        campaign.finalizeDraft(draft)
        owner?.validateFinalizingQueue(draft)
      },
      campaign: {
        queueNewspaper: (id: number, priority: boolean, draft: ScriptTransactionDraft) =>
          campaign.queueNewspaper(id, priority, draft),
      },
    },
  })
  owner = new api.Newspapers(c.news, engine, campaign, calendar)
  const start = engine.prepareHostDraft((draft: ScriptTransactionDraft) => owner.initialize(draft))
  start.commit()
  start.flushEffects()
  return {
    engine,
    campaign,
    calendar,
    owner,
    get discarded() {
      return discarded
    },
    snapshot: () => ({ engine: engine.snapshot(), campaign: campaign.snapshot(), calendar: calendar.snapshot() }),
    queue(ids: readonly number[]) {
      const tx = engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
        for (const id of ids) campaign.queueNewspaper(id, false, draft)
      })
      tx.commit()
      tx.flushEffects()
    },
    advance(delta: number, extra?: (draft: ScriptTransactionDraft) => void) {
      return engine.prepareGameTimePassage(delta, (draft: ScriptTransactionDraft) => {
        draft.enlist(calendar.prepareAdvance(draft.gameClockMs()))
        extra?.(draft)
      })
    },
    dispose() {
      owner.dispose()
      engine.dispose()
      campaign.dispose()
      calendar.dispose()
    },
  }
}
test('headline callback skips exactly the native prefix and one whitespace, normalizing LF only', () => {
  assert.equal(api.originalNewspaperHeadline('490c  Headline\ncontinued\r'), ' Headline continued\r')
  assert.equal(api.originalNewspaperHeadline('490l\tLeft'), 'Left')
  assert.equal(api.originalNewspaperHeadline('490c '), '')
  assert.equal(api.originalNewspaperHeadline(''), '')
  assert.equal(api.originalNewspaperHeadline('490'), '')
})
test('generic catalog stops at the first empty decoded title and still includes unprobed5000', async () => {
  const a = await content()
  assert.deepEqual(a.news.genericArticles, [5000, 5010, 5020])
  assert.equal(a.news.headline(5040), 'After gap')
  const empty = await content('{5010}{490c }\n{5020}{490c Later}')
  assert.deepEqual(empty.news.genericArticles, [5000])
  assert.equal(empty.news.headline(5000), '')
  assert.ok(Object.isFrozen(a.news) && Object.isFrozen(a.news.genericArticles))
  assert.throws(() => api.assertOriginalNewspaperContent({ ...a.news }))
})
test('source intake checks source hash, exact calendar, unique MES rows and source paths', async () => {
  const c = await content()
  for (const descriptor of [
    { ...c.descriptor, calendarIdentity: 'b'.repeat(64) },
    { ...c.descriptor, source: { ...c.descriptor.source, path: '../news.mes' } },
    { ...c.descriptor, source: { ...c.descriptor.source, sha256: '0'.repeat(64) } },
  ])
    await assert.rejects(api.loadOriginalNewspaperContent(descriptor, c.reader, c.calendar))
  for (const text of ['{5000}{490c A}{5000}{490c B}', '{5000}{oops', '{5000}{a}{broken}', '{5000}{x\0y}'])
    await assert.rejects(content(text))
  const changed = await content(ownedMes.replace('Baseline', 'Changed'))
  assert.notEqual(changed.news.identity, c.news.identity)
})
test('native rotation preserves story history, skips generic history and retains vacated tail cells', () => {
  let q = api.freshOriginalNewspaperQueue()
  q = api.queueOriginalNewspaper(q, 1070, false)
  q = api.queueOriginalNewspaper(q, 1230, true)
  const first = api.rotateOriginalNewspaper(q)
  assert.equal(first.count, 6)
  assert.deepEqual(first.slots.slice(0, 7), [-1, -1, -1, -1, 1230, 1070, 1070])
  const second = api.rotateOriginalNewspaper(first)
  assert.equal(second.count, 5)
  assert.deepEqual(second.slots.slice(0, 6), [-1, -1, -1, 1230, 1070, 1070])
  const third = api.rotateOriginalNewspaper(second, 5020)
  assert.equal(third.count, 5)
  assert.deepEqual(third.slots.slice(0, 6), [-1, -1, 1230, 1070, 5020, 1070])
  const fourth = api.rotateOriginalNewspaper(third, 5000)
  assert.deepEqual(fourth.slots.slice(0, 4), third.slots.slice(0, 4))
  assert.throws(() => api.rotateOriginalNewspaper(second))
  assert.throws(() => api.rotateOriginalNewspaper(first, 5000))
})
test('global event first fires at module midnight and requeues from the actual late dispatch clock', async () => {
  const f = await fixture()
  try {
    assert.deepEqual(f.engine.snapshot().scheduled[0], { id: 'call:1', dueMs: FIRST, event: globalEvent })
    f.queue([1070, 1230])
    const seed = f.engine.snapshot().rng
    const early = f.advance(FIRST - 1)
    early.commit()
    early.flushEffects()
    assert.equal(f.campaign.newspaperQueue().slots[4], 5000)
    const late = f.advance(1235)
    late.commit()
    late.flushEffects()
    assert.equal(f.engine.snapshot().clockMs, FIRST + 1234)
    assert.equal(f.campaign.newspaperQueue().slots[4], 1070)
    assert.equal(f.engine.snapshot().rng, seed)
    assert.equal(f.engine.snapshot().scheduled[0].dueMs, FIRST + 1234 + DAY)
    const repeat = f.engine.prepareAdvance(0)
    repeat.commit()
    repeat.flushEffects()
    assert.equal(f.campaign.newspaperQueue().slots[4], 1070)
  } finally {
    f.dispose()
  }
})
test('exhaustion uses the saved original RNG only when required and worlds stay isolated', async () => {
  const f = await fixture(),
    other = await fixture()
  try {
    const expected = api.originalRandomBetween(f.engine.snapshot().rng, 0, 2),
      tx = f.advance(FIRST)
    tx.commit()
    tx.flushEffects()
    assert.equal(f.engine.snapshot().rng, expected.seed)
    assert.equal(f.campaign.newspaperQueue().slots[4], 5000 + expected.value * 10)
    assert.equal(other.engine.snapshot().rng, 1234)
    assert.equal(other.campaign.newspaperQueue().slots[4], 5000)
  } finally {
    f.dispose()
    other.dispose()
  }
})
test('a later scheduled midnight story runs before the older publication event and becomes todays edition', async () => {
  const f = await fixture()
  try {
    const setup = f.engine.prepare({ scriptId: 'owned:schedule' })
    setup.commit()
    setup.flushEffects()
    assert.deepEqual(
      f.engine.snapshot().scheduled.map((r: any) => r.dueMs),
      [FIRST, FIRST],
    )
    const tick = f.advance(FIRST)
    tick.commit()
    tick.flushEffects()
    assert.equal(f.campaign.newspaperQueue().slots[4], 1070)
    assert.equal(f.engine.snapshot().rng, 1234)
    assert.equal(f.engine.snapshot().scheduled.length, 1)
    assert.equal(f.engine.snapshot().scheduled[0].dueMs, FIRST + DAY)
  } finally {
    f.dispose()
  }
})
test('one generic edition retains native equal-bound RNG behavior', async () => {
  const f = await fixture('{5010}{490c }')
  try {
    const tx = f.advance(FIRST)
    tx.commit()
    tx.flushEffects()
    assert.equal(f.engine.snapshot().rng, 1234)
    assert.equal(f.campaign.newspaperQueue().slots[4], 5000)
  } finally {
    f.dispose()
  }
})
test('applied undo and a late host failure restore queue timer calendar and RNG together', async () => {
  const f = await fixture()
  try {
    const before = f.snapshot(),
      tx = f.advance(FIRST)
    tx.commit()
    tx.rollback()
    assert.deepEqual(f.snapshot(), before)
    const late = f.advance(FIRST, draft =>
      draft.enlist({
        apply() {
          throw Error('Owned late newspaper fault')
        },
        rollback() {},
      }),
    )
    assert.throws(() => late.commit(), /Owned late newspaper fault/)
    late.rollback()
    assert.deepEqual(f.snapshot(), before)
  } finally {
    f.dispose()
  }
})
test('dispatch needs the selected engine event and singleton timers cannot be cancelled or duplicated', async () => {
  const f = await fixture()
  try {
    const before = f.snapshot()
    assert.throws(() =>
      f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => f.owner.dispatch(globalEvent, draft)),
    )
    assert.throws(() =>
      f.engine.prepareHostDraft((draft: ScriptTransactionDraft) =>
        draft.enqueueHostEvent(globalEvent as ScriptHostEvent, DAY),
      ),
    )
    assert.throws(() =>
      f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
        draft.cancelHostEvents('original-newspaper', null)
      }),
    )
    assert.deepEqual(f.snapshot(), before)
    for (const event of [
      { ...globalEvent, holderId: 'pc' },
      { ...globalEvent, nativeType: 26 },
      { ...globalEvent, scheduledAtSeconds: 0 },
    ])
      assert.throws(() =>
        f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
          draft.enqueueHostEvent(event as ScriptHostEvent, DAY)
        }),
      )
    assert.deepEqual(f.snapshot(), before)
  } finally {
    f.dispose()
  }
})
test('object tombstones still discard ordinary host events while the null-holder world event survives', async () => {
  const f = await fixture()
  try {
    const add = f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
      draft.enqueueHostEvent({ kind: 'original-stock-refresh', nativeType: 22, holderId: null }, 1)
    })
    add.commit()
    add.flushEffects()
    const tick = f.advance(1)
    tick.commit()
    tick.flushEffects()
    assert.equal(f.discarded, 1)
    assert.equal(f.engine.snapshot().scheduled.length, 1)
    const publish = f.advance(FIRST - 1)
    publish.commit()
    publish.flushEffects()
    assert.equal(f.discarded, 1)
    assert.equal(f.engine.snapshot().scheduled[0].event.kind, 'original-newspaper')
  } finally {
    f.dispose()
  }
})
test('save/load retains the exact pending deadline and next random edition in a fresh world', async () => {
  const f = await fixture(),
    restored = await fixture()
  try {
    const first = f.advance(FIRST + 99)
    first.commit()
    first.flushEffects()
    const image = f.snapshot()
    restored.owner.validateQueue(image.engine)
    const campaign = restored.campaign.prepareRestore(image.campaign),
      calendar = restored.calendar.prepareRestore(image.calendar, image.engine.clockMs),
      engine = restored.engine.prepareRestore(image.engine)
    campaign.apply()
    calendar.apply()
    engine.commit()
    engine.flushEffects()
    assert.deepEqual(restored.snapshot(), image)
    const next = f.advance(DAY)
    next.commit()
    next.flushEffects()
    const again = restored.advance(DAY)
    again.commit()
    again.flushEffects()
    assert.deepEqual(restored.snapshot(), f.snapshot())
    for (const change of [
      (v: any) => {
        v.scheduled = []
      },
      (v: any) => {
        v.scheduled[0].dueMs = v.clockMs
      },
      (v: any) => {
        v.scheduled[0].dueMs = v.clockMs + DAY + 1
      },
    ]) {
      const bad = structuredClone(image.engine)
      change(bad)
      assert.throws(() => restored.owner.validateQueue(bad))
    }
  } finally {
    f.dispose()
    restored.dispose()
  }
})
