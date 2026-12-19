// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric fixtures. Source capture and public restore need separate evidence.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Checkpoint = import('../src/server/authority/OriginalPcDeathCheckpoint').OriginalPcDeathCheckpoint
type State = import('../src/server/authority/OriginalDeathGoalRun').OriginalDeathGoalState
type Context = import('../src/server/authority/OriginalDeathGoalRun').OriginalDeathGoalContext
type API = typeof import('../src/server/authority/OriginalPcCorpseCheckpoint') &
  typeof import('../src/server/authority/OriginalPcDeathCheckpoint') &
  typeof import('../src/server/authority/OriginalActorGoalData') &
  typeof import('../src/server/authority/OriginalDeathGoalRun') &
  typeof import('../src/server/combat/OriginalDeathAnimation')
let api: API
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents:
          "export * from './@openarcanum/agate/src/server/authority/OriginalPcCorpseCheckpoint';export * from './@openarcanum/agate/src/server/authority/OriginalPcDeathCheckpoint';export * from './@openarcanum/agate/src/server/authority/OriginalActorGoalData';export * from './@openarcanum/agate/src/server/authority/OriginalDeathGoalRun';export * from './@openarcanum/agate/src/server/combat/OriginalDeathAnimation'",
        resolveDir: root,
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
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const result = () => ({
  outcome: 'completed' as const,
  second: 7,
  decay: { scheduledAtSeconds: 54007, dueMs: 86407000 },
})
const setFrame = (aid: number, frame: number) => ((aid & ~0x7c000) | (frame << 14)) >>> 0
function fixture(animation = 7) {
  const data = api.patchOriginalDeathGoalAnimation(
      api.initializeOriginalActorGoalData({ low: 71, high: 9 }, 31),
      animation,
    ),
    notifications = Array.from({ length: 5 }, (_, i) => ({
      currentHandle: { low: i === 0 ? 71 : 0, high: i === 0 ? 9 : 0 },
      knownBytes: Object.fromEntries(
        (i === 0
          ? Array.from({ length: 36 }, (_, j) => j)
          : [0, 1, ...Array.from({ length: 12 }, (_, j) => 24 + j)]
        ).map(n => [n, i === 0 ? (n + 17) % 256 : 0]),
      ),
    })),
    body = { aid: 0x28002000, flags: 0 },
    effects: string[] = [],
    common = {
      guard: <T,>(fn: () => T) => fn(),
      assertion: (why: string) => {
        throw Error(why)
      },
      debugBreak: () => {
        throw Error('unexpected break')
      },
    },
    install = (_id: string | null, aid: number) => {
      body.aid = aid
      effects.push('aid:' + aid)
    },
    clip = () => ({ framesPerSecond: 12, frameCount: 3, actionFrame: 2 }),
    animationHost = (c: Context): import('../src/server/combat/OriginalDeathAnimation').OriginalDeathAnimationHost => ({
      ...common,
      nullGoalWarning: () => {
        throw Error('unexpected null')
      },
      objectType: () => 15,
      currentAid: () => body.aid,
      artAnimation: aid => (aid >>> 6) & 31,
      artFrame: aid => (aid >>> 14) & 31,
      operandAid: () => c.state.frameAid,
      setFrame,
      actorSound: () => -1,
      playSound: () => -1,
      setCurrentAid: install,
      clip,
      failedClip: () => {
        throw Error('unexpected missing clip')
      },
      setFrameInterval: n => {
        c.state.frameIntervalMs = n
      },
      slotFlags: () => c.state.flags,
      setSlotFlags: n => {
        c.state.flags = n
      },
      lastFrameQuery: () => {},
      incrementCurrentAid: () => install(null, setFrame(body.aid, ((body.aid >>> 14) & 31) + 1)),
    }),
    host: import('../src/server/authority/OriginalDeathGoalRun').OriginalDeathGoalHost = {
      guard: fn => fn(),
      validateActor: id => assert.equal(id, '16086.json'),
      validate: c => assert.equal(c.data === c.state.data, true),
      recover: () => 1,
      needsGetUp: () => 0,
      needsUnconceal: () => 0,
      selectDeathArt: c =>
        api.selectOriginalDeathArt(
          {
            ...common,
            requestedAnimation: () => c.data.knownWords[30]!,
            controlledPc: () => null,
            pcFlags: () => 0,
            forceNormalDeath: () => 0,
            leaveCombatMode: () => {},
            currentAid: () => body.aid,
            setAnimation: (aid, n) => ((aid & ~0x7c0) | (n << 6)) >>> 0,
            setFrame,
            artMissing: () => 0,
            missingDeathArt: () => {},
            failedSelection: () => {},
            setCurrentAid: install,
            setFrameAid: aid => {
              c.state.frameAid = aid
            },
          },
          '16086.json',
        ),
      beginAnimation: c => api.beginOriginalDeathAnimation(animationHost(c), '16086.json'),
      updateAnimation: c => api.updateOriginalDeathAnimation(animationHost(c), '16086.json'),
      applyDeathEffects: () => {
        effects.push('blood')
        return 1
      },
      finishDeath: c =>
        api.finishOriginalDeathAnimation(
          {
            ...common,
            slotFlags: () => c.state.flags,
            isDead: () => 1,
            applyObjectFlags: (_id, mask) => {
              body.flags |= mask
              effects.push('flags:' + mask)
            },
            multiplayerFlags: () => 0,
            isControlledPc: () => 1,
            notifyLocalPcDeath: () => effects.push('local-death'),
            triggerVictimWornDeathEffects: () => effects.push('worn-death'),
          },
          '16086.json',
        ),
      debitAction: () => 1,
      cleanupRoot: c =>
        api.cleanupOriginalDeathAnimation(
          {
            ...common,
            slotFlags: () => c.state.flags,
            mapClearing: () => 0,
            currentAid: () => body.aid,
            clip,
            artFrame: aid => (aid >>> 14) & 31,
            setFrame,
            setCurrentAid: install,
            location: () => ({ low: 12, high: 34 }),
            terrainBlocked: () => 0,
            destroyActor: () => {
              throw Error('unexpected destruction')
            },
          },
          '16086.json',
        ),
      resetPathOnTerminate: () => {
        effects.push('reset')
      },
      rawInterruptMode: () => 0,
      cancelAnimationEvents: () => {
        effects.push('cancel')
      },
      freeSlot: () => {
        effects.push('free')
      },
      afterInterrupt: () => {
        effects.push('post')
      },
      budgetInterrupt: () => {
        throw Error('unexpected budget')
      },
    },
    initial = api.createOriginalDeathGoalRun('16086.json', data, 100, 76),
    image = (state = initial): Checkpoint => ({
      version: 3,
      profile: 'original-source-pc-death-checkpoint-v3',
      actorId: '16086.json',
      playerId: '0',
      clockMs: 7000,
      healthDamage: 32000,
      healthDamageAtDeath: 32000,
      maxHitPointsAtDeath: 30,
      maxHitPoints: 30,
      healthSequence: 3,
      lowFatigue: false,
      fallOrigin: null,
      result: result(),
      currentAid: body.aid,
      aidRevision: 2,
      aidBound: state.frameAid !== 0xffffffff,
      corpseApplied: (body.flags & 0x404) === 0x404,
      goal: {
        cell:
          state.active || state.process
            ? { slot: 9, generation: 4, allocationSerial: 17, lane: 'death', subject: '16086.json' }
            : null,
        state,
        initialData: data,
        initialDueNative: 105,
        notifications,
      },
    })
  return { data, initial, body, effects, host, image }
}
const detached = (v: unknown) => JSON.parse(JSON.stringify(v))
test('death keeps its original32000 setter while current damage follows the exact maximum delta', () => {
  const value = detached(fixture().image())
  value.maxHitPointsAtDeath = 55
  value.maxHitPoints = 30
  value.healthDamage = 31975
  const saved = api.readOriginalPcDeathCheckpoint(value)
  assert.equal(saved.healthDamageAtDeath, 32000)
  assert.equal(saved.healthDamage, 31975)
  for (const alter of [
    (v: any) => v.healthDamage++,
    (v: any) => v.healthDamageAtDeath--,
    (v: any) => v.maxHitPoints++,
    (v: any) => v.maxHitPointsAtDeath--,
  ]) {
    const bad = detached(value)
    alter(bad)
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad))
  }
  const old = detached(value)
  old.version = 1
  old.profile = 'original-source-pc-death-checkpoint-v1'
  assert.throws(() => api.readOriginalPcDeathCheckpoint(old))
})
function endedDeath() {
  const f = fixture()
  let state = f.initial,
    boundaries = 0
  while (state.active || state.process) {
    const clock = state.dueNative
    do {
      assert.ok(++boundaries < 160)
      state = api.stepOriginalDeathGoalRun(state, clock, 'current', f.host).state
    } while (state.process)
  }
  return api.readOriginalPcDeathCheckpoint(f.image(state))
}
const consumedCorpse = () => ({
  version: 1,
  profile: 'original-source-pc-corpse-v1',
  actorId: '16086.json',
  playerId: '0',
  healthSequence: 3,
  scheduledAtSeconds: 54007,
  dueMs: 86407000,
  consumedAtMs: 86408000,
  destroyed: true,
})
test('consumed corpse preserves historical death provenance and permits a Destroy2 veto result', () => {
  const death = endedDeath(),
    image = consumedCorpse(),
    saved = api.readOriginalPcCorpseCheckpoint(image)!
  assert.equal(Object.isFrozen(saved), true)
  image.healthSequence = 9
  assert.equal(saved.healthSequence, 3)
  api.validateOriginalPcCorpseDeath(saved, death, 86408000)
  api.validateOriginalPcCorpseDeath(api.readOriginalPcCorpseCheckpoint({ ...saved, destroyed: false }), death, 86408000)
  assert.deepEqual(detached(death.result.decay), result().decay)
  const calendar = () => ({ seconds: 54007, second: 7 })
  api.validateOriginalPcDeathDecayQueue(death.result, '0', [], calendar, true)
  assert.throws(
    () =>
      api.validateOriginalPcDeathDecayQueue(
        death.result,
        '0',
        [
          {
            dueMs: 86407000,
            event: { kind: 'original-corpse-decay', nativeType: 24, holderId: '0', scheduledAtSeconds: 54007 },
          },
        ],
        calendar,
        true,
      ),
    /consumed/,
  )
  assert.throws(() => api.validateOriginalPcDeathDecayQueue(null, '0', [], calendar, true), /actual completed/)
  assert.throws(
    () => api.validateOriginalPcDeathDecayQueue(death.result, '0', [], () => ({ seconds: 0, second: 7 }), true),
    /Calendar/,
  )
})
test('consumed corpse cannot be detached from its completed death identity timer or clock', () => {
  const death = endedDeath(),
    corpse = api.readOriginalPcCorpseCheckpoint(consumedCorpse())!
  for (const change of [
    (v: any) => (v.actorId = 'other'),
    (v: any) => (v.playerId = 'other'),
    (v: any) => v.healthSequence++,
    (v: any) => (v.result.decay = null),
    (v: any) => v.result.decay.dueMs++,
    (v: any) => v.result.decay.scheduledAtSeconds++,
    (v: any) => (v.corpseApplied = false),
    (v: any) => (v.goal.state.active = true),
    (v: any) => (v.goal = null),
  ]) {
    const bad = detached(death)
    change(bad)
    assert.throws(() => api.validateOriginalPcCorpseDeath(corpse, bad, 86408000), /actual ended death/)
  }
  assert.throws(() => api.validateOriginalPcCorpseDeath(corpse, death, 86407999), /actual ended death/)
  assert.throws(() => api.validateOriginalPcCorpseDeath(corpse, null, 86408000), /actual ended death/)
})
test('corpse persistence accepts only bounded own DATA without executing getters or proxy traps', () => {
  assert.equal(api.readOriginalPcCorpseCheckpoint(null), null)
  for (const change of [
    (v: any) => (v.extra = true),
    (v: any) => delete v.destroyed,
    (v: any) => (v.healthSequence = 0),
    (v: any) => (v.consumedAtMs = 86406999),
    (v: any) => (v.dueMs = 86399999),
    (v: any) => (v.scheduledAtSeconds = 2147483648),
    (v: any) => (v.destroyed = 1),
    (v: any) => (v.actorId = '\u0000'),
    (v: any) => (v.version = 2),
    (v: any) => Object.setPrototypeOf(v, {}),
  ]) {
    const bad = consumedCorpse()
    change(bad)
    assert.throws(() => api.readOriginalPcCorpseCheckpoint(bad), /corpse checkpoint/)
  }
  let reads = 0
  const getter = consumedCorpse()
  Object.defineProperty(getter, 'destroyed', {
    enumerable: true,
    get() {
      reads++
      return true
    },
  })
  assert.throws(() => api.readOriginalPcCorpseCheckpoint(getter), /own DATA/)
  assert.throws(
    () =>
      api.readOriginalPcCorpseCheckpoint(
        new Proxy(consumedCorpse(), {
          get() {
            reads++
            throw Error('unreachable')
          },
        }),
      ),
    /own DATA/,
  )
  assert.equal(reads, 0)
})
test('death snapshot detaches initial DATA and unknown stack words without minting initialization authority', () => {
  const f = fixture(),
    saved = api.readOriginalPcDeathCheckpoint(detached(f.image()))
  assert.equal(saved.goal!.state.frameAid, 0xffffffff)
  assert.equal(saved.goal!.initialData.knownWords[18], 0xffffffff)
  assert.equal(Object.hasOwn(saved.goal!.initialData.knownWords, 19), false)
  assert.equal(saved.goal!.notifications[1]!.knownBytes[2], undefined)
  assert.equal(Object.isFrozen(saved.goal!.notifications[0]!.knownBytes), true)
  assert.equal(Object.isFrozen(saved.goal!.state.data.knownWords), true)
  assert.throws(
    () => api.createOriginalDeathGoalRun('16086.json', saved.goal!.initialData, 100, 76),
    /actual initialized/,
  )
  assert.equal(JSON.stringify(saved), JSON.stringify(f.image()))
})
test('veto snapshot retains lethal HP while excluding default ART corpse flags and timer', () => {
  const v = detached(fixture().image())
  v.healthDamage = 31
  v.healthDamageAtDeath = 31
  v.result = { outcome: 'vetoed', second: null, decay: null }
  v.goal = null
  assert.equal(api.readOriginalPcDeathCheckpoint(v).result.outcome, 'vetoed')
  for (const alter of [
    (x: any) => (x.result.second = 0),
    (x: any) => (x.result.decay = result().decay),
    (x: any) => (x.corpseApplied = true),
    (x: any) => (x.goal = fixture().image().goal),
  ]) {
    const bad = detached(v)
    alter(bad)
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad), /veto/)
  }
})
test('inherited FallDown death retains a real earlier origin without inventing selected frame ART', () => {
  const v = detached(fixture().image()),
    aid = ((v.currentAid & ~0x7c7c0) | (7 << 6) | (2 << 14)) >>> 0
  v.currentAid = aid
  v.aidBound = true
  v.lowFatigue = true
  v.fallOrigin = {
    cell: { slot: 9, generation: 3, allocationSerial: 16, lane: 'knockdown', subject: '16086.json' },
    aid,
  }
  const saved = api.readOriginalPcDeathCheckpoint(v)
  assert.equal(saved.goal!.state.frameAid, 0xffffffff)
  assert.equal(saved.fallOrigin!.aid, aid)
  assert.equal(Object.isFrozen(saved.fallOrigin!.cell), true)
  for (const alter of [
    (x: any) => (x.fallOrigin.cell.subject = 'other'),
    (x: any) => (x.fallOrigin.cell.lane = 'death'),
    (x: any) => (x.fallOrigin.cell.allocationSerial = 17),
    (x: any) => (x.fallOrigin.aid = (aid & ~0x7c0) >>> 0),
    (x: any) => (x.aidBound = false),
    (x: any) => (x.lowFatigue = 1),
  ]) {
    const bad = detached(v)
    alter(bad)
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad))
  }
  const ended = detached(v)
  ended.goal.state.active = false
  ended.goal.state.flags = 0
  ended.goal.cell = null
  ended.corpseApplied = true
  ended.currentAid = ((aid & ~0x7c000) | (10 << 14)) >>> 0
  assert.equal(api.readOriginalPcDeathCheckpoint(ended).aidBound, true)
})
test('fallen Dying veto remains unbound to death31 and needs its separate Native knockdown join', () => {
  const v = detached(fixture().image())
  v.goal = null
  v.result = { outcome: 'vetoed', second: null, decay: null }
  v.lowFatigue = true
  v.healthDamage = v.healthDamageAtDeath = 31
  v.currentAid = ((v.currentAid & ~0x7c0) | (7 << 6)) >>> 0
  assert.equal(api.readOriginalPcDeathCheckpoint(v).aidBound, false)
  for (const change of [
    (x: any) => (x.aidBound = true),
    (x: any) =>
      (x.fallOrigin = {
        cell: { slot: 0, generation: 1, allocationSerial: 0, lane: 'knockdown', subject: '16086.json' },
        aid: x.currentAid,
      }),
    (x: any) => (x.corpseApplied = true),
  ]) {
    const bad = detached(v)
    change(bad)
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad), /veto|fallen/)
  }
})
for (const animation of [7, 17, 18, 19])
  test(
    'death ' + animation + ' resumes from serialized snapshots at every native callback and control boundary',
    () => {
      const run = (serialize: boolean) => {
        const f = fixture(animation)
        let state = f.initial,
          boundaries = 0,
          clocks = 0,
          images = 0
        while (state.active || state.process) {
          assert.ok(++clocks < 10)
          const clock = state.dueNative
          do {
            assert.ok(++boundaries < 160)
            state = api.stepOriginalDeathGoalRun(state, clock, 'current', f.host).state
            const saved = api.readOriginalPcDeathCheckpoint(detached(f.image(state)))
            images++
            if (serialize) state = saved.goal!.state
          } while (state.process)
        }
        const final = api.readOriginalPcDeathCheckpoint(f.image(state))
        assert.equal(final.goal!.cell, null)
        assert.equal(final.corpseApplied, true)
        assert.equal((final.currentAid >>> 14) & 31, 2)
        assert.equal((final.goal!.state.frameAid >>> 14) & 31, 0)
        assert.equal(final.goal!.initialData.knownWords[18], 0xffffffff)
        assert.equal(f.effects.filter(x => x === 'blood').length, 1)
        assert.equal(f.effects.filter(x => x === 'free').length, 1)
        return { final: detached(final), effects: f.effects, boundaries, images }
      }
      assert.deepEqual(run(true), run(false))
    },
  )
test('death snapshot refuses changed constructor words, self identities and notification byte layouts', () => {
  const base = detached(fixture().image())
  for (const alter of [
    (v: any) => (v.goal.initialData.knownWords[19] = 0),
    (v: any) => (v.goal.initialData.knownWords[18] = 0),
    (v: any) => (v.goal.state.data.self.high = 10),
    (v: any) => (v.goal.state.data.knownWords[30] = 18),
    (v: any) => (v.goal.notifications[0].currentHandle.low = 72),
    (v: any) => (v.goal.notifications[1].knownBytes[2] = 0),
    (v: any) => (v.goal.notifications[1].knownBytes[24] = 1),
    (v: any) => delete v.goal.notifications[0].knownBytes[35],
    (v: any) => (v.goal.notifications[0].knownBytes[36] = 0),
  ]) {
    const bad = detached(base)
    alter(bad)
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad), /death checkpoint/)
  }
})
test('death snapshot requires its exact Source body, HP tail, common lane and version', () => {
  const base = detached(fixture().image())
  for (const alter of [
    (v: any) => (v.version = 99),
    (v: any) => (v.profile = 'other'),
    (v: any) => (v.healthDamage = 31),
    (v: any) => (v.healthSequence = 0),
    (v: any) => (v.clockMs = 6999),
    (v: any) => (v.currentAid |= 1),
    (v: any) => (v.currentAid |= 2),
    (v: any) => (v.currentAid |= 32),
    (v: any) => (v.currentAid += 0x4000),
    (v: any) => (v.goal.cell = null),
    (v: any) => (v.goal.cell.lane = 'stun'),
    (v: any) => (v.goal.cell.subject = 'foreign'),
    (v: any) => (v.goal.cell.slot = 216),
    (v: any) => (v.goal.cell.generation = 0),
    (v: any) => (v.goal.cell.allocationSerial = -1),
    (v: any) => (v.aidBound = true),
    (v: any) => (v.goal = null),
    (v: any) => (v.goal.initialDueNative = 4),
    (v: any) => (v.goal.state.extra = 0),
    (v: any) => (v.extra = 0),
  ]) {
    const bad = detached(base)
    alter(bad)
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad), /death checkpoint/)
  }
})
test('death snapshot refuses executable properties, nested proxies, symbols, sparse arrays and cycles without invoking them', () => {
  const base = detached(fixture().image())
  let invoked = 0
  const getter = detached(base)
  Object.defineProperty(getter.goal.state, 'frameAid', {
    enumerable: true,
    get() {
      invoked++
      return 0xffffffff
    },
  })
  const proxy = detached(base)
  proxy.goal.notifications[0] = new Proxy(proxy.goal.notifications[0], {
    ownKeys() {
      invoked++
      return []
    },
  })
  const toJSON = detached(base)
  toJSON.toJSON = () => {
    invoked++
    return base
  }
  const sparse = detached(base)
  delete sparse.goal.notifications[2]
  const extra = detached(base)
  extra.goal.notifications.extra = 0
  const cycle = detached(base)
  cycle.goal.state.process = cycle
  const symbol = detached(base)
  symbol[Symbol('grant')] = 0
  const nonenum = detached(base)
  Object.defineProperty(nonenum, 'version', { value: 1, enumerable: false })
  for (const bad of [getter, proxy, toJSON, sparse, extra, cycle, symbol, nonenum])
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad), /death checkpoint/)
  assert.equal(invoked, 0)
})
function timer() {
  const r = result()
  return {
    dueMs: r.decay.dueMs,
    event: {
      kind: 'original-corpse-decay' as const,
      nativeType: 24 as const,
      holderId: '0',
      scheduledAtSeconds: r.decay.scheduledAtSeconds,
    },
  }
}
test('PC timer joins the exact one-day request to its original Calendar second rather than its elapsed clock', () => {
  let readAt: number | null = null
  api.validateOriginalPcDeathDecayQueue(result(), '0', [timer()], at => {
    readAt = at
    return { seconds: 54007, second: 7 }
  })
  assert.equal(readAt, 7000)
  assert.throws(
    () => api.validateOriginalPcDeathDecayQueue(result(), '0', [timer()], () => ({ seconds: 7, second: 7 })),
    /Calendar/,
  )
  assert.throws(
    () => api.validateOriginalPcDeathDecayQueue(result(), '0', [timer()], () => ({ seconds: 54007, second: 8 })),
    /Calendar/,
  )
})
test('PC timer rejects missing duplicate altered and foreign requests before consulting Calendar', () => {
  let invoked = 0
  const calendar = () => {
      invoked++
      return { seconds: 54007, second: 7 }
    },
    one = timer()
  for (const events of [
    [],
    [one, one],
    [{ ...one, dueMs: one.dueMs + 1 }],
    [{ ...one, event: { ...one.event, scheduledAtSeconds: 54008 } }],
    [{ ...one, event: { ...one.event, holderId: 'foreign' } }],
  ])
    assert.throws(() => api.validateOriginalPcDeathDecayQueue(result(), '0', events, calendar), /corpse timer/)
  assert.equal(invoked, 0)
  for (const r of [
    null,
    { outcome: 'vetoed' as const, second: null, decay: null },
    { outcome: 'completed' as const, second: 7, decay: null },
  ]) {
    api.validateOriginalPcDeathDecayQueue(r, '0', [], calendar)
    assert.throws(() => api.validateOriginalPcDeathDecayQueue(r, '0', [one], calendar), /corpse timer/)
  }
  assert.equal(invoked, 0)
})
test('PC death result enforces default/veto structure, native seconds and an exact own DATA timer', () => {
  for (const alter of [
    (v: any) => (v.second = 60),
    (v: any) => (v.second = -1),
    (v: any) => (v.second = 0.1),
    (v: any) => (v.decay.dueMs = 86399999),
    (v: any) => (v.decay.scheduledAtSeconds = 0x80000000),
    (v: any) => (v.decay.extra = 0),
    (v: any) => (v.outcome = 'destroyed'),
  ]) {
    const bad = detached(result())
    alter(bad)
    assert.throws(() => api.readOriginalPcDeathResult(bad), /death checkpoint/)
  }
  const wrapped = result()
  wrapped.decay.scheduledAtSeconds = -2147483648
  assert.equal(api.readOriginalPcDeathResult(wrapped).decay!.scheduledAtSeconds, -2147483648)
})
test('the original no-decay branch retains completed death without inventing a timer', () => {
  const image = detached(fixture().image())
  image.result.decay = null
  const saved = api.readOriginalPcDeathCheckpoint(image)
  assert.equal(saved.result.outcome, 'completed')
  assert.equal(saved.result.second, 7)
  assert.equal(saved.result.decay, null)
  assert.equal(saved.goal!.state.active, true)
})
test('the first genuine common allocation has serial zero and a positive slot generation', () => {
  const image = detached(fixture().image())
  image.goal.cell.allocationSerial = 0
  image.goal.cell.generation = 1
  const saved = api.readOriginalPcDeathCheckpoint(image)
  assert.equal(saved.goal!.cell!.allocationSerial, 0)
  assert.equal(saved.goal!.cell!.generation, 1)
})

test('Dying veto may retain independent GetUp artwork without acquiring a death word', () => {
  const v = detached(fixture().image())
  v.healthDamage = v.healthDamageAtDeath = 31
  v.result = { outcome: 'vetoed', second: null, decay: null }
  v.goal = null
  v.currentAid = ((v.currentAid & ~0x7c7c0) | (8 << 6) | (2 << 14)) >>> 0
  const saved = api.readOriginalPcDeathCheckpoint(v)
  assert.equal(saved.aidBound, false)
  assert.equal(saved.lowFatigue, false)
  assert.equal(saved.fallOrigin, null)
  for (const alter of [
    (x: any) => (x.aidBound = true),
    (x: any) => (x.corpseApplied = true),
    (x: any) => (x.currentAid = ((x.currentAid & ~0x7c0) | (1 << 6)) >>> 0),
  ]) {
    const bad = detached(v)
    alter(bad)
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad))
  }
})

test('vetoed FallDown/GetUp death metadata may retain ready weapon1 while default death remains unarmed', () => {
  for (const animation of [7, 8]) {
    const v = detached(fixture().image())
    v.goal = null
    v.result = { outcome: 'vetoed', second: null, decay: null }
    v.lowFatigue = true
    v.healthDamage = v.healthDamageAtDeath = 31
    v.currentAid = ((v.currentAid & ~0x7c0) | (animation << 6) | 1) >>> 0
    const saved = api.readOriginalPcDeathCheckpoint(v)
    assert.equal(saved.currentAid, v.currentAid)
    assert.equal(saved.aidBound, false)
    for (const change of [
      (x: any) => (x.currentAid |= 2),
      (x: any) => (x.aidBound = true),
      (x: any) => (x.corpseApplied = true),
      (x: any) =>
        (x.fallOrigin = {
          cell: { slot: 0, generation: 1, allocationSerial: 0, lane: 'knockdown', subject: x.actorId },
          aid: x.currentAid,
        }),
    ]) {
      const bad = detached(v)
      change(bad)
      assert.throws(() => api.readOriginalPcDeathCheckpoint(bad))
    }
  }
  const ordinary = detached(fixture().image())
  ordinary.currentAid |= 1
  assert.throws(() => api.readOriginalPcDeathCheckpoint(ordinary))
})

test('completed vetoed GetUp may retain ready Stand metadata but cannot borrow frame or corpse ownership', () => {
  const v = detached(fixture().image())
  v.goal = null
  v.result = { outcome: 'vetoed', second: null, decay: null }
  v.lowFatigue = false
  v.healthDamage = v.healthDamageAtDeath = 31
  v.currentAid = 0x28002001
  assert.equal(api.readOriginalPcDeathCheckpoint(v).currentAid, v.currentAid)
  for (const edit of [
    (x: any) => (x.currentAid |= 1 << 14),
    (x: any) => (x.currentAid |= 2),
    (x: any) => (x.aidBound = true),
    (x: any) => (x.corpseApplied = true),
  ]) {
    const bad = detached(v)
    edit(bad)
    assert.throws(() => api.readOriginalPcDeathCheckpoint(bad))
  }
})
