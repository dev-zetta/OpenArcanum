// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored MES fixtures; no original module data is redistributed.
import type { ScriptDefinition, ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalCalendar';export {default} from './server/authority/OriginalCalendar';export {default as Engine} from './shared/scripting/ScriptEngine';export {default as Campaign} from './server/authority/OriginalCampaignState';export {flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-calendar.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const HOUR = 3600000,
  DAY = 24 * HOUR
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
function fixture(text = '// Owned origin fixture\n{0}{Owned calendar}\n{4}{1885} // year\n{5}{15} // hour\n{10}{2}\n') {
  const bytes = Buffer.from(text),
    reads: string[] = [],
    descriptor: any = {
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: 'rules/gameinit.mes',
      source: { path: 'source/calendar.mes', sha256: hash(bytes) },
    }
  const reader = {
    async readBytes(file: string) {
      reads.push(file)
      return file === 'source/calendar.mes' ? bytes : undefined
    },
  }
  return { bytes, descriptor, reader, reads, load: () => api.loadOriginalCalendar(descriptor, reader) }
}
const apply = (tx: any) => {
  tx.apply()
  tx.publish()
  return tx.candidate
}
const same = (calendar: any, expected: any) => assert.deepEqual(calendar.snapshot(), expected)

test('absent calendar declaration performs no source reads', async () => {
  const reader = {
    async readBytes() {
      throw new Error('unexpected source read')
    },
  }
  assert.equal(await api.loadOriginalCalendar(null, reader), null)
  assert.equal(await api.loadOriginalCalendar(undefined, reader), null)
})
test('source capture binds explicit1885/15 origin, exact bytes and immutable content', async () => {
  const f = fixture(),
    content = await f.load(),
    second = await f.load()
  assert.equal(content.startYear, 1885)
  assert.equal(content.startHour, 15)
  assert.deepEqual(content.origin, { days: 0, milliseconds: 15 * HOUR })
  assert.equal(content.identity, second.identity)
  assert.equal(Object.isFrozen(content), true)
  assert.equal(Object.isFrozen(content.origin), true)
  assert.equal(Object.isFrozen(content.source), true)
  assert.deepEqual(f.reads, ['source/calendar.mes', 'source/calendar.mes'])
  f.bytes.fill(0)
  f.descriptor.source.sha256 = '0'.repeat(64)
  assert.deepEqual(content.origin, { days: 0, milliseconds: 15 * HOUR })
  assert.notEqual(content.source.sha256, f.descriptor.source.sha256)
  assert.throws(() => new api.default(structuredClone(content)), /unreviewed source/)
})
test('source declaration is captured before asynchronous reads rather than trusting later descriptor edits', async () => {
  const f = fixture()
  let release!: (bytes: Uint8Array) => void
  const loading = api.loadOriginalCalendar(f.descriptor, {
    readBytes: () =>
      new Promise<Uint8Array>(resolve => {
        release = resolve
      }),
  })
  f.descriptor.source.path = 'other.mes'
  f.descriptor.source.sha256 = '0'.repeat(64)
  f.descriptor.profile = 'unreviewed'
  release(f.bytes)
  const content = await loading
  assert.equal(content.source.path, 'source/calendar.mes')
  assert.equal(content.source.sha256, hash(f.bytes))
  assert.equal(content.profile, 'source-arcanum-calendar-v1')
})
test('calendar declaration rejects unsafe paths, forged fields and changed or absent source bytes', async () => {
  for (const kind of [
    'path',
    'backslash',
    'absolute',
    'extra',
    'source-extra',
    'profile',
    'version',
    'entry',
    'hash',
    'missing',
    'empty',
    'large',
  ]) {
    const f = fixture()
    if (kind === 'path') f.descriptor.source.path = '../calendar.mes'
    if (kind === 'backslash') f.descriptor.source.path = 'source\\calendar.mes'
    if (kind === 'absolute') f.descriptor.source.path = '/source/calendar.mes'
    if (kind === 'extra') f.descriptor.startHour = 15
    if (kind === 'source-extra') f.descriptor.source.trusted = true
    if (kind === 'profile') f.descriptor.profile = 'source-calendar'
    if (kind === 'version') f.descriptor.version = 2
    if (kind === 'entry') f.descriptor.sourceEntry = 'module-template/gameinit.mes'
    if (kind === 'hash') f.bytes[0] = 0
    const readBytes =
      kind === 'missing'
        ? async () => undefined
        : kind === 'empty'
          ? async () => Buffer.alloc(0)
          : kind === 'large'
            ? async () => Buffer.alloc(1024 * 1024 + 1)
            : f.reader.readBytes
    await assert.rejects(
      api.loadOriginalCalendar(f.descriptor, { readBytes }),
      (error: any) => error.code === 'UNSUPPORTED_ORIGINAL_CALENDAR',
    )
  }
})
test('MES origin admission rejects missing, ambiguous, malformed or unreviewed values instead of executable defaults', async () => {
  const invalid = [
    '{4}{1885}',
    '{5}{15}',
    '{4}{1885}{5}{10}',
    '{4}{1886}{5}{15}',
    '{4}{1885}{5}{-1}',
    '{4}{1885}{5}{15x}',
    '{4}{1885}{5}{15}{5}{15}',
    '{4}{1885}{5}{15}{6}',
    '{4}{1885}{5}{15',
    '{4}{1885}{5}{{15}}',
    '{4}{1885}{5}{15}stray',
    '{x}{1885}{5}{15}',
  ]
  for (const text of invalid) await assert.rejects(fixture(text).load(), /Original calendar/)
  const accepted = await fixture('//comment\n{ 4 }{ 1885 }\n{5}{ 15 } // eof comment').load()
  assert.equal(accepted.startHour, 15)
})
test('native interval constructor preserves raw milliseconds and converts only zero to one', () => {
  assert.deepEqual(api.originalDateTimeFromMilliseconds(0), { days: 0, milliseconds: 1 })
  assert.deepEqual(api.originalDateTimeFromMilliseconds(DAY + 1), { days: 0, milliseconds: DAY + 1 })
  assert.deepEqual(api.originalDateTimeFromMilliseconds(0xffffffff), { days: 0, milliseconds: 0xffffffff })
  for (const value of [-1, 1.5, 0x100000000, NaN])
    assert.throws(() => api.originalDateTimeFromMilliseconds(value), /milliseconds/)
})
test('native addition preserves exact midnight and normalizes strictly beyond a day', () => {
  const midnight = api.originalDateTimeAddMilliseconds({ days: 7, milliseconds: DAY - 1 }, 1)
  assert.deepEqual(midnight, { days: 7, milliseconds: DAY })
  assert.equal(api.originalDateTimeHour(midnight), 0)
  assert.deepEqual(api.originalDateTimeAddMilliseconds(midnight, 1), { days: 8, milliseconds: 1 })
  assert.deepEqual(api.originalDateTimeAddMilliseconds({ days: 7, milliseconds: 0 }, 2 * DAY), {
    days: 9,
    milliseconds: 0,
  })
  assert.deepEqual(api.originalDateTimeAdd({ days: 3, milliseconds: DAY - 1 }, { days: 5, milliseconds: 2 }), {
    days: 9,
    milliseconds: 1,
  })
})
test('pure native arithmetic reproduces unsigned32 wrapping independently of safe world advancement', () => {
  assert.deepEqual(api.originalDateTimeAddMilliseconds({ days: 7, milliseconds: 0xffffffff }, 1), {
    days: 7,
    milliseconds: 0,
  })
  assert.deepEqual(api.originalDateTimeAddMilliseconds({ days: 0xffffffff, milliseconds: DAY }, 1), {
    days: 0,
    milliseconds: 1,
  })
  assert.deepEqual(api.originalDateTimeAdd({ days: 0xffffffff, milliseconds: 3 }, { days: 2, milliseconds: 4 }), {
    days: 1,
    milliseconds: 7,
  })
  assert.throws(() => api.originalDateTimeHour({ days: 0, milliseconds: 1, extra: 0 }), /DateTime/)
  assert.throws(() => api.originalDateTimeAddMilliseconds({ days: -1, milliseconds: 1 }, 0), /DateTime/)
})
test('native hour/day predicate uses game milliseconds,06inclusive and18exclusive, independent of days', () => {
  for (const [ms, hour, day] of [
    [6 * HOUR - 1, 5, false],
    [6 * HOUR, 6, true],
    [18 * HOUR - 1, 17, true],
    [18 * HOUR, 18, false],
    [21 * HOUR, 21, false],
    [DAY, 0, false],
  ]) {
    const value = { days: 999, milliseconds: ms }
    assert.equal(api.originalDateTimeHour(value), hour)
    assert.equal(api.originalDateTimeIsDay(value), day)
  }
})
test('world calendar starts at source15hour and adds already-scaled game time once, while reads/pause stay pure', async () => {
  const content = await fixture().load(),
    calendar = new api.default(content),
    untouched = new api.default(content),
    before = calendar.snapshot()
  assert.equal(calendar.hour(), 15)
  assert.equal(calendar.isDay(), true)
  for (let i = 0; i < 10; i++) {
    calendar.hour()
    calendar.isDay()
    calendar.snapshot()
  }
  same(calendar, before)
  apply(calendar.prepareAdvance(1000))
  assert.equal(calendar.snapshot().milliseconds, 15 * HOUR + 1000, 'game time is not multiplied by eight again')
  same(untouched, before)
  const paused = calendar.snapshot()
  apply(calendar.prepareAdvance(1000))
  same(calendar, paused)
})
test('saved elapsed game clock reaches special NPC standpoint hours06/21 without wall-clock or midnight assumptions', async () => {
  const calendar = new api.default(await fixture().load())
  apply(calendar.prepareAdvance(6 * HOUR))
  assert.equal(calendar.hour(), 21)
  apply(calendar.prepareAdvance(15 * HOUR))
  assert.equal(calendar.hour(), 6)
  assert.equal(calendar.isDay(), true)
  assert.deepEqual(calendar.snapshot(), {
    version: 1,
    contentIdentity: calendar.content.identity,
    clockGameMs: 15 * HOUR,
    days: 1,
    milliseconds: 6 * HOUR,
  })
})
test('checkpoint preserves exact native midnight representation through same/fresh world restoration', async () => {
  const content = await fixture().load(),
    calendar = new api.default(content)
  apply(calendar.prepareAdvance(9 * HOUR))
  const midnight = calendar.snapshot()
  assert.equal(midnight.days, 0)
  assert.equal(midnight.milliseconds, DAY)
  const fresh = new api.default(content),
    restore = fresh.prepareRestore(JSON.parse(JSON.stringify(midnight)), 9 * HOUR)
  assert.equal(fresh.hour(), 15)
  restore.apply()
  same(fresh, midnight)
  restore.rollback()
  assert.equal(fresh.hour(), 15)
  apply(fresh.prepareRestore(midnight, 9 * HOUR))
  apply(fresh.prepareAdvance(9 * HOUR + 1))
  assert.equal(fresh.snapshot().days, 1)
  assert.equal(fresh.snapshot().milliseconds, 1)
  const later = apply(calendar.prepareAdvance(10 * HOUR))
  apply(calendar.prepareRestore(midnight, 9 * HOUR))
  same(calendar, midnight)
  assert.equal(later.days, 1)
  assert.equal(later.milliseconds, HOUR)
})
test('checkpoint validation rejects clock,content,rawstate disagreement and forged extra fields without mutation', async () => {
  const calendar = new api.default(await fixture().load()),
    before = calendar.snapshot()
  const variants = [
    { ...before, contentIdentity: '0'.repeat(64) },
    { ...before, version: 2 },
    { ...before, days: 1 },
    { ...before, milliseconds: before.milliseconds + 1 },
    { ...before, milliseconds: DAY + 1 },
    { ...before, clockGameMs: 1 },
    { ...before, extra: true },
    { ...before, days: -1 },
    { ...before, clockGameMs: 1.5 },
  ]
  for (const value of variants) assert.throws(() => calendar.prepareRestore(value, 0), /checkpoint/)
  assert.throws(() => calendar.validateCheckpoint(before, 1), /checkpoint/)
  same(calendar, before)
})
test('checkpoint raw midnight is deliberately saved because native tick partitions can produce distinct equivalent values', async () => {
  const content = await fixture().load(),
    one = new api.default(content),
    split = new api.default(content)
  apply(one.prepareAdvance(33 * HOUR))
  apply(split.prepareAdvance(9 * HOUR))
  apply(split.prepareAdvance(33 * HOUR))
  assert.equal(one.hour(), 0)
  assert.equal(split.hour(), 0)
  assert.deepEqual([one.snapshot().days, one.snapshot().milliseconds], [2, 0])
  // Both additions exceed a day here. A second boundary reached incrementally
  // retains24h instead; the wire representation must not be recomputed on load.
  const incremental = new api.default(content)
  apply(incremental.prepareAdvance(9 * HOUR))
  apply(incremental.prepareAdvance(9 * HOUR + 1))
  apply(incremental.prepareAdvance(33 * HOUR))
  assert.deepEqual([incremental.snapshot().days, incremental.snapshot().milliseconds], [1, DAY])
  assert.notDeepEqual(one.snapshot(), incremental.snapshot())
  one.validateCheckpoint(incremental.snapshot(), 33 * HOUR)
})
test('staged calendar changes are atomic,reversible,one-shot and reject superseded apply or rollback before mutation', async () => {
  const calendar = new api.default(await fixture().load()),
    before = calendar.snapshot(),
    old = calendar.prepareAdvance(10),
    tx = calendar.prepareAdvance(20)
  same(calendar, before)
  tx.apply()
  assert.equal(calendar.snapshot().clockGameMs, 20)
  assert.throws(() => old.apply(), /superseded/)
  assert.throws(() => tx.apply(), /replayed/)
  tx.preflightRollback()
  tx.rollback()
  same(calendar, before)
  tx.discard()
  tx.rollback()
  const earlier = calendar.prepareAdvance(30)
  earlier.apply()
  const later = calendar.prepareAdvance(40)
  later.apply()
  const committed = calendar.snapshot()
  assert.throws(() => earlier.preflightRollback(), /superseded/)
  assert.throws(() => earlier.rollback(), /superseded/)
  same(calendar, committed)
  later.rollback()
  assert.throws(() => earlier.preflightRollback(), /superseded/)
  assert.equal(calendar.snapshot().clockGameMs, 30, 'intervening writes do not revive an older rollback capability')
  apply(calendar.prepareRestore(before, 0))
  same(calendar, before)
})
test('published changes cannot rewind,unused candidates discard safely,and teardown invalidates stale capabilities', async () => {
  const calendar = new api.default(await fixture().load()),
    pending = calendar.prepareAdvance(1)
  pending.discard()
  pending.discard()
  assert.throws(() => pending.apply(), /replayed/)
  const tx = calendar.prepareAdvance(2)
  tx.apply()
  tx.publish()
  assert.throws(() => tx.rollback(), /published/)
  assert.throws(() => tx.publish(), /committed/)
  tx.discard()
  const stale = calendar.prepareAdvance(3)
  calendar.dispose()
  calendar.dispose()
  for (const read of [
    () => calendar.snapshot(),
    () => calendar.hour(),
    () => calendar.isDay(),
    () => calendar.prepareAdvance(4),
    () => stale.apply(),
  ])
    assert.throws(read, /disposed/)
  stale.discard()
})
test('safe world service rejects backwards and overflowing advances without reproducing native loss of elapsed time', async () => {
  const calendar = new api.default(await fixture().load())
  apply(calendar.prepareAdvance(1))
  const before = calendar.snapshot()
  for (const clock of [0, -1, 0.5, NaN, Number.MAX_SAFE_INTEGER, 0xffffffff + 1, 0xffffffff - 15 * HOUR + 2])
    assert.throws(() => calendar.prepareAdvance(clock), /clock|overflowing/)
  same(calendar, before)
})

test('draft-clock projection is a frozen pure read and agrees exactly with a later committed advance', async () => {
  const calendar = new api.default(await fixture().load()),
    before = calendar.snapshot(),
    pending = calendar.prepareAdvance(1000)
  for (const clock of [0, 1, 1000, 6 * HOUR, 9 * HOUR, 9 * HOUR + 1]) {
    const projected = calendar.dateTimeAt(clock),
      expected = calendar.prepareAdvance(clock).candidate
    assert.deepEqual(projected, { days: expected.days, milliseconds: expected.milliseconds })
    assert.ok(Object.isFrozen(projected))
    assert.equal(Reflect.set(projected, 'milliseconds', 1), false)
    same(calendar, before)
  }
  pending.apply()
  assert.deepEqual(calendar.dateTimeAt(1000), { days: 0, milliseconds: 15 * HOUR + 1000 })
  pending.rollback()
  same(calendar, before)
  const projected = calendar.dateTimeAt(9 * HOUR + 1),
    advanced = apply(calendar.prepareAdvance(9 * HOUR + 1))
  assert.deepEqual(projected, { days: advanced.days, milliseconds: advanced.milliseconds })
})

test('projection retains native exact midnight and current tick-partition representation', async () => {
  const content = await fixture().load(),
    direct = new api.default(content),
    incremental = new api.default(content)
  assert.deepEqual(direct.dateTimeAt(9 * HOUR - 1), { days: 0, milliseconds: DAY - 1 })
  assert.deepEqual(direct.dateTimeAt(9 * HOUR), { days: 0, milliseconds: DAY })
  assert.deepEqual(direct.dateTimeAt(9 * HOUR + 1), { days: 1, milliseconds: 1 })
  apply(incremental.prepareAdvance(9 * HOUR))
  apply(incremental.prepareAdvance(9 * HOUR + 1))
  const before = incremental.snapshot()
  assert.deepEqual(incremental.dateTimeAt(33 * HOUR), { days: 1, milliseconds: DAY })
  assert.deepEqual(direct.dateTimeAt(33 * HOUR), { days: 2, milliseconds: 0 })
  same(incremental, before)
  const projected = incremental.dateTimeAt(33 * HOUR),
    advanced = apply(incremental.prepareAdvance(33 * HOUR))
  assert.deepEqual(projected, { days: advanced.days, milliseconds: advanced.milliseconds })
})

test('projection rejects backwards, invalid, overflowing and disposed clocks without changing state or pending capabilities', async () => {
  const calendar = new api.default(await fixture().load())
  apply(calendar.prepareAdvance(1000))
  const before = calendar.snapshot(),
    pending = calendar.prepareAdvance(1001)
  for (const clock of [
    0,
    999,
    -1,
    0.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER,
    0xffffffff + 1001,
    0xffffffff - 15 * HOUR + 1,
  ]) {
    assert.throws(() => calendar.dateTimeAt(clock), /clock|overflowing/)
    same(calendar, before)
  }
  pending.apply()
  assert.equal(calendar.snapshot().clockGameMs, 1001)
  calendar.dispose()
  assert.throws(() => calendar.dateTimeAt(1001), /disposed/)
})

test('saved timer calendar observations survive later ticks and restore without permitting backwards clock advances', async () => {
  const calendar = new api.default(await fixture().load())
  apply(calendar.prepareAdvance(9 * HOUR))
  apply(calendar.prepareAdvance(9 * HOUR + 1))
  const saved = calendar.snapshot(),
    pending = calendar.prepareAdvance(9 * HOUR + 2)
  Object.defineProperty(calendar, 'dateTimeAtElapsed', {
    value() {
      throw Error('shadow elapsed calendar method')
    },
  })
  for (const [clock, expected] of [
    [0, { days: 0, milliseconds: 15 * HOUR }],
    [80000, { days: 0, milliseconds: 15 * HOUR + 80000 }],
    [9 * HOUR, { days: 1, milliseconds: 0 }],
    [33 * HOUR, { days: 2, milliseconds: 0 }],
  ] as const) {
    const observed = api.readOriginalCalendarDateTimeAtElapsed(calendar, clock)
    assert.deepEqual(observed, expected)
    assert.ok(Object.isFrozen(observed))
    same(calendar, saved)
  }
  assert.throws(() => calendar.dateTimeAt(80000), /backwards/)
  pending.apply()
  pending.rollback()
  same(calendar, saved)
  apply(calendar.prepareRestore(saved, saved.clockGameMs))
  assert.deepEqual(api.readOriginalCalendarDateTimeAtElapsed(calendar, 0), { days: 0, milliseconds: 15 * HOUR })
  const far = api.readOriginalCalendarDateTimeAtElapsed(calendar, Number.MAX_SAFE_INTEGER)
  assert.equal(
    BigInt(far.days) * BigInt(DAY) + BigInt(far.milliseconds),
    BigInt(15 * HOUR) + BigInt(Number.MAX_SAFE_INTEGER),
  )
  same(calendar, saved)
  for (const clock of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => api.readOriginalCalendarDateTimeAtElapsed(calendar, clock), /clock|overflowing/)
  calendar.dispose()
  assert.throws(() => api.readOriginalCalendarDateTimeAtElapsed(calendar, 0), /disposed/)
})

test('idle scheduled campaign callbacks stamp the current draft clock before live calendar or script clock advances', async () => {
  for (const gap of [1000, 800]) {
    const calendar = new api.default(await fixture().load()),
      initialClock = 9 * HOUR - gap
    apply(calendar.prepareAdvance(initialClock))
    const campaign = new api.Campaign({
      contentIdentity: 'a'.repeat(64),
      statePolicy: 'world-module-shared-v1',
      difficulty: 1,
      storyState: 0,
      players: [{ id: '0', alignment: 0, skills: Array(12).fill(0) }],
      quests: [{ id: 1000, experience: 0, alignmentAdjustment: 0 }],
      rumorIds: [1000],
      areas: [],
    })
    const samples: number[][] = []
    let engine: any,
      failDue = false
    type ClockDraft = ScriptTransactionDraft & { gameClockMs(): number }
    const campaignHost = {
      dateTime(draft: ClockDraft) {
        samples.push([draft.gameClockMs(), engine.clockMs, calendar.snapshot().clockGameMs])
        return calendar.dateTimeAt(draft.gameClockMs())
      },
      awardQuestExperience() {
        assert.fail('state1 cannot award XP')
      },
      adjustAlignment() {
        assert.fail('state1 cannot adjust alignment')
      },
      reaction() {
        assert.fail('no giver exists')
      },
      adjustReaction() {
        assert.fail('no giver exists')
      },
      effectiveBasicSkill() {
        assert.fail('no training requested')
      },
      trainingChanged() {
        assert.fail('no training requested')
      },
      notify() {},
    }
    const definitions = new Map<string, ScriptDefinition>([
      [
        'owned:seed',
        {
          id: 'owned:seed',
          name: 'Owned idle timer seed',
          realm: 'server',
          entryPoints: {
            0: ctx => {
              ctx.game.schedule('owned:campaign-due', 1, 0, { playerId: '0' })
              return api.flow.runDefault()
            },
          },
        },
      ],
      [
        'owned:campaign-due',
        {
          id: 'owned:campaign-due',
          name: 'Owned timestamped campaign callback',
          realm: 'server',
          entryPoints: {
            0: ctx => {
              ctx.game.advanceQuest(ctx.playerObject!, 1000, 1)
              ctx.game.learnRumor(ctx.playerObject!, 1000)
              if (failDue) throw new Error('owned scheduled campaign failure')
              return api.flow.runDefault()
            },
          },
        },
      ],
    ])
    engine = new api.Engine({
      host: {
        getObject: (id: string) => (id === '0' ? { id, type: 'Pc' } : null),
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation() {},
        finalizeDraft: (draft: ClockDraft) => campaign.finalizeDraft(draft),
        campaign: {
          advanceQuest: (playerId: string, questId: number, state: number, draft: ClockDraft) => {
            campaign.advanceQuest(playerId, questId, state, null, draft, campaignHost)
          },
          learnRumor: (playerId: string, rumorId: number, draft: ClockDraft) => {
            campaign.learnRumor(playerId, rumorId, draft, campaignHost)
          },
        },
      },
      resolver: { contentIdentity: 'owned-calendar-scheduled-campaign', resolve: (id: string) => definitions.get(id) },
    })
    // Begin with an owned, valid saved elapsed clock close to midnight. No
    // movement or elapsed-time loop is fabricated to trigger the callback.
    engine.prepareRestore({ ...engine.snapshot(), clockMs: initialClock }).commit()
    engine.prepare({ scriptId: 'owned:seed', playerId: '0' }).commit()
    const scriptBefore = engine.snapshot(),
      campaignBefore = campaign.snapshot(),
      calendarBefore = calendar.snapshot()
    failDue = true
    assert.throws(() => engine.prepareAdvance(125), /owned scheduled campaign failure/)
    assert.strictEqual(campaign.snapshot(), campaignBefore)
    assert.deepEqual(engine.snapshot(), scriptBefore)
    same(calendar, calendarBefore)
    samples.length = 0
    failDue = false
    const due = engine.prepareAdvance(125),
      currentClock = initialClock + 1000,
      expected = gap === 1000 ? { days: 0, milliseconds: DAY } : { days: 1, milliseconds: 200 }
    assert.deepEqual(samples, [
      [currentClock, initialClock, initialClock],
      [currentClock, initialClock, initialClock],
    ])
    assert.strictEqual(campaign.snapshot(), campaignBefore)
    assert.deepEqual(engine.snapshot(), scriptBefore)
    same(calendar, calendarBefore)
    due.commit()
    const player = campaign.player('0')
    assert.deepEqual(player.quests[0], { id: 1000, state: 1, padding: 0, rewarded: false, ...expected })
    assert.deepEqual(player.rumors[0], { id: 1000, ...expected })
    assert.equal(engine.clockMs, currentClock)
    same(calendar, calendarBefore)
    assert.doesNotThrow(() => campaign.validateCheckpoint(campaign.snapshot(), calendar.dateTimeAt(currentClock)))
    const advanced = apply(calendar.prepareAdvance(engine.clockMs))
    assert.deepEqual({ days: advanced.days, milliseconds: advanced.milliseconds }, expected)
  }
})
