// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcRecovery';export {default as Engine} from './shared/scripting/ScriptEngine'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function fixture() {
  const actor = { low: 1, high: 0 },
    leader = { low: 2, high: 0 },
    follower = { low: 3, high: 0 },
    item = { low: 4, high: 0 },
    calls: any[] = [],
    context: any = {
      actor,
      target: null,
      state: 0,
      action: 0,
      spell: 10000,
      category: -1,
      item: null,
      leader: null,
      targetMode: -1,
    },
    hp = new Map<number, number>([
      [1, 100],
      [2, 100],
      [3, 100],
    ]),
    maximum = new Map<number, number>([
      [1, 100],
      [2, 100],
      [3, 100],
    ]),
    flags = new Map<number, number>(),
    poison = new Map<number, number>(),
    dead = new Set<number>(),
    spellSuccess = new Set<string>()
  let sleeping = false,
    controlled = false,
    chance = 100,
    draw = 100,
    fatigue = 100,
    kit: any = null,
    kitStatus = 1,
    pcLeader: any = null,
    children: any[] = []
  const id = (v: any) => v?.low ?? 0
  const host: any = {
    guard: (body: () => unknown) => {
      calls.push(['guard'])
      return body()
    },
    sleeping: (v: any) => {
      calls.push(['sleep', id(v)])
      return sleeping
    },
    controlled: (v: any) => {
      calls.push(['controlled', id(v)])
      return controlled
    },
    healingChance: (v: any) => {
      calls.push(['chance', id(v)])
      return chance
    },
    random: (a: number, b: number) => {
      calls.push(['random', a, b])
      return draw
    },
    critterFlags: (v: any) => {
      calls.push(['flags', id(v)])
      return flags.get(id(v)) ?? 0
    },
    dead: (v: any) => {
      calls.push(['dead', id(v)])
      return v === null || dead.has(id(v))
    },
    currentHp: (v: any) => {
      calls.push(['hp', id(v)])
      return hp.get(id(v))
    },
    maximumHp: (v: any) => {
      calls.push(['max', id(v)])
      return maximum.get(id(v))
    },
    fatiguePercentage: (v: any) => {
      calls.push(['fatigue', id(v)])
      return fatigue
    },
    poisonLevel: (v: any) => {
      calls.push(['poison', id(v)])
      return poison.get(id(v)) ?? 0
    },
    healingItem: (v: any) => {
      calls.push(['kit', id(v)])
      return kit
    },
    healingItemStatus: (a: any, t: any, i: any) => {
      calls.push(['kit-status', id(a), id(t), id(i)])
      return kitStatus
    },
    trySpell: (c: any, t: any, category: number) => {
      assert.equal(c === context, true)
      calls.push(['spell', id(t), category])
      return spellSuccess.has(id(t) + ':' + category)
    },
    pcLeader: (v: any) => {
      calls.push(['pc-leader', id(v)])
      return pcLeader
    },
    withFollowers: (v: any, body: (rows: any[]) => unknown) => {
      calls.push(['followers-open', id(v)])
      try {
        return body(children)
      } finally {
        calls.push(['followers-close', id(v)])
      }
    },
  }
  return {
    host,
    context,
    actor,
    leader,
    follower,
    item,
    calls,
    hp,
    maximum,
    flags,
    poison,
    dead,
    spellSuccess,
    sleep: (v: boolean) => {
      sleeping = v
    },
    control: (v: boolean, p = 100, r = 100) => {
      controlled = v
      chance = p
      draw = r
    },
    fatigue: (v: number) => {
      fatigue = v
    },
    kit: (v: any, status = 0) => {
      kit = v
      kitStatus = status
    },
    leaderFor: (v: any) => {
      pcLeader = v
    },
    followers: (v: any[]) => {
      children = v
    },
    read: () => api.tryOriginalNpcRecovery(host, context),
  }
}
test('native HP percentage wraps IMUL before signed IDIV and preserves faults', () => {
  assert.equal(api.originalNpcHpPercentage(55, 58), 94)
  assert.equal(api.originalNpcHpPercentage(1, 3), 33)
  assert.equal(api.originalNpcHpPercentage(-1, 3), -33)
  assert.equal(api.originalNpcHpPercentage(0x7fffffff, 100), -1)
  assert.equal(api.originalNpcHpPercentage(0x20000000, 100), -21474836)
  assert.throws(() => api.originalNpcHpPercentage(1, 0), /IDIV/)
  assert.throws(() => api.originalNpcHpPercentage(0x20000000, -1), /IDIV/)
  for (const v of [NaN, 1.5, 0x80000000, '1']) assert.throws(() => api.originalNpcHpPercentage(v, 100), /signed32/)
})
test('recovery sleeping and fleeing gates omit controlled RNG target and party providers', () => {
  const sleeping = fixture()
  sleeping.sleep(true)
  assert.equal(sleeping.read(), false)
  assert.deepEqual(sleeping.calls, [['guard'], ['sleep', 1]])
  const fleeing = fixture()
  fleeing.context.state = 2
  assert.equal(fleeing.read(), false)
  assert.deepEqual(fleeing.calls, [['guard'], ['sleep', 1]])
})
test('healthy and slightly injured NPC recovery retains native reads without requesting effects or RNG', () => {
  for (const [hp, max] of [
    [100, 100],
    [55, 58],
    [90, 100],
  ]) {
    const f = fixture()
    f.hp.set(1, hp!)
    f.maximum.set(1, max!)
    assert.equal(f.read(), false)
    assert.deepEqual(f.calls, [
      ['guard'],
      ['sleep', 1],
      ['controlled', 1],
      ['flags', 1],
      ['dead', 1],
      ['hp', 1],
      ['max', 1],
      ['poison', 1],
      ['pc-leader', 1],
      ['followers-open', 1],
      ['followers-close', 1],
    ])
    assert.deepEqual([f.context.action, f.context.target, f.context.item, f.context.category], [0, null, null, -1])
  }
})
test('idle healing item selection at HP89 fills only the original action target item and category cells', () => {
  const f = fixture()
  f.hp.set(1, 89)
  f.kit(f.item)
  assert.equal(f.read(), true)
  assert.equal(f.context.target === f.actor, true)
  assert.equal(f.context.item === f.item, true)
  assert.deepEqual(
    [f.context.action, f.context.category, f.context.spell, f.context.targetMode, f.context.state],
    [3, 10, 10000, -1, 0],
  )
  assert.deepEqual(f.calls.slice(-2), [
    ['kit', 1],
    ['kit-status', 1, 1, 4],
  ])
  assert.equal(
    f.calls.some(x => x[0] === 'poison' || x[0] === 'pc-leader'),
    false,
  )
})
test('recovery spell thresholds and category ordering match all native boundary values', () => {
  for (const [hp, categories] of [
    [30, [6, 5, 4]],
    [39, [6, 5, 4]],
    [40, [5, 4]],
    [54, [5, 4]],
    [55, [4]],
    [69, [4]],
    [70, [4]],
    [89, [4]],
    [90, []],
  ]) {
    const f = fixture()
    f.hp.set(1, hp as number)
    assert.equal(f.read(), false)
    assert.deepEqual(
      f.calls.filter(x => x[0] === 'spell').map(x => x[2]),
      categories,
    )
  }
  const f = fixture()
  f.hp.set(1, 30)
  f.poison.set(1, 5)
  assert.equal(f.read(), false)
  assert.deepEqual(
    f.calls.filter(x => x[0] === 'spell'),
    [
      ['spell', 1, 6],
      ['spell', 1, 5],
      ['spell', 1, 7],
      ['spell', 1, 4],
    ],
  )
})
test('combat recovery tries low fatigue before healing and skips idle item search', () => {
  const f = fixture()
  f.context.state = 1
  f.hp.set(1, 39)
  f.fatigue(19)
  f.poison.set(1, 1)
  assert.equal(f.read(), false)
  assert.deepEqual(
    f.calls.filter(x => x[0] === 'spell'),
    [
      ['spell', 1, 8],
      ['spell', 1, 6],
      ['spell', 1, 5],
      ['spell', 1, 7],
      ['spell', 1, 4],
    ],
  )
  assert.equal(
    f.calls.some(x => x[0] === 'kit'),
    false,
  )
  for (const hp of [69, 70, 89]) {
    const n = fixture()
    n.context.state = 3
    n.hp.set(1, hp)
    n.fatigue(20)
    assert.equal(n.read(), false)
    assert.deepEqual(
      n.calls.filter(x => x[0] === 'spell').map(x => x[2]),
      hp === 69 ? [4] : [],
    )
  }
})
test('one controlled healing draw applies to the full party search but HP30 bypasses a failed chance', () => {
  const f = fixture()
  f.control(true, 0, 100)
  f.hp.set(1, 31)
  f.hp.set(2, 31)
  f.hp.set(3, 30)
  f.leaderFor(f.leader)
  f.followers([f.actor, f.follower])
  f.spellSuccess.add('3:6')
  assert.equal(f.read(), true)
  assert.deepEqual(
    f.calls.filter(x => x[0] === 'random'),
    [['random', 1, 100]],
  )
  assert.deepEqual(
    f.calls.filter(x => x[0] === 'spell'),
    [['spell', 3, 6]],
  )
  assert.equal(
    f.calls.some(x => x[0] === 'kit' && x[1] !== 1),
    false,
  )
  const tie = fixture()
  tie.control(true, 50, 50)
  tie.hp.set(1, 89)
  tie.kit(tie.item)
  assert.equal(tie.read(), true)
  const missed = fixture()
  missed.control(true, 49, 50)
  missed.hp.set(1, 89)
  missed.kit(missed.item)
  assert.equal(missed.read(), false)
  assert.equal(
    missed.calls.some(x => x[0] === 'kit'),
    false,
  )
})
test('recovery leader and follower search retains original order skips only self and stops at first success', () => {
  const f = fixture()
  f.leaderFor(f.leader)
  f.followers([{ ...f.actor }, f.follower, { low: 5, high: 0 }])
  f.hp.set(3, 30)
  f.spellSuccess.add('3:5')
  assert.equal(f.read(), true)
  assert.deepEqual(
    f.calls.filter(x => x[0] === 'flags').map(x => x[1]),
    [1, 2, 3],
  )
  assert.deepEqual(f.calls.slice(-1), [['followers-close', 2]])
  const n = fixture()
  n.leaderFor(n.leader)
  n.hp.set(2, 89)
  n.kit(n.item)
  assert.equal(n.read(), true)
  assert.equal(n.context.target === n.leader, true)
  assert.equal(
    n.calls.some(x => x[0] === 'followers-open'),
    false,
  )
})
test('missing PC leader falls back to the actual direct NPC leader and its followers before using self', () => {
  const f = fixture()
  f.context.leader = f.leader
  f.hp.set(2, 30)
  f.spellSuccess.add('2:6')
  assert.equal(f.read(), true)
  assert.deepEqual(
    f.calls.filter(x => x[0] === 'spell'),
    [['spell', 2, 6]],
  )
  assert.equal(
    f.calls.some(x => x[0] === 'flags' && x[1] === 0),
    false,
  )
  const n = fixture()
  n.context.leader = n.leader
  assert.equal(n.read(), false)
  assert.deepEqual(
    n.calls.filter(x => x[0] === 'followers-open'),
    [['followers-open', 2]],
  )
  const p = fixture()
  p.context.leader = p.leader
  p.leaderFor(p.follower)
  assert.equal(p.read(), false)
  assert.deepEqual(
    p.calls.filter(x => x[0] === 'flags').map(x => x[1]),
    [1, 3],
  )
  assert.deepEqual(
    p.calls.filter(x => x[0] === 'followers-open'),
    [['followers-open', 3]],
  )
})
test('combat recovery uses the acting NPC fatigue while selecting recovery for a different leader', () => {
  const f = fixture()
  f.context.state = 1
  f.fatigue(19)
  f.leaderFor(f.leader)
  f.spellSuccess.add('2:8')
  assert.equal(f.read(), true)
  assert.deepEqual(
    f.calls.filter(x => x[0] === 'fatigue'),
    [
      ['fatigue', 1],
      ['fatigue', 1],
    ],
  )
  assert.deepEqual(
    f.calls.filter(x => x[0] === 'spell'),
    [
      ['spell', 1, 8],
      ['spell', 2, 8],
    ],
  )
})
test('recovery target immunity and death short circuit HP poison and ordinary healing providers', () => {
  const f = fixture()
  f.flags.set(1, 0x20000000)
  assert.equal(f.read(), false)
  assert.equal(
    f.calls.some(x => x[0] === 'dead'),
    false,
  )
  const n = fixture()
  n.dead.add(1)
  n.spellSuccess.add('1:9')
  assert.equal(n.read(), true)
  assert.deepEqual(n.calls.slice(-2), [
    ['dead', 1],
    ['spell', 1, 9],
  ])
  for (const kind of [6, 5, 7, 4]) {
    const x = fixture()
    x.hp.set(1, 30)
    x.poison.set(1, 1)
    x.spellSuccess.add('1:' + kind)
    assert.equal(x.read(), true)
    assert.equal(x.calls.at(-1)[2], kind)
    assert.equal(
      x.calls.some(y => y[0] === 'pc-leader'),
      false,
    )
  }
})
test('follower traversal closes on caught effect faults and actual ScriptEngine rolls back staged RNG', () => {
  const f = fixture()
  f.followers([f.follower])
  f.hp.set(3, 30)
  const engine = new api.Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-recovery-port-test-v1', resolve: () => undefined },
    randomProfile: 'original-lcg15-v1',
    seed: 0,
  })
  const before = engine.snapshot()
  assert.throws(
    () =>
      engine.prepareHostDraft((draft: any) => {
        f.host.guard = (body: () => unknown) => draft.guard(body)
        f.host.trySpell = () => {
          draft.random(1, 100)
          throw Error('actual recovery effect fault')
        }
        try {
          f.read()
        } catch {}
      }),
    /actual recovery effect fault/,
  )
  assert.deepEqual(engine.snapshot(), before)
  assert.deepEqual(f.calls.at(-1), ['followers-close', 1])
  const tx = engine.prepareHostDraft((draft: any) => {
    f.host.guard = (body: () => unknown) => draft.guard(body)
    f.host.trySpell = () => {
      draft.random(1, 100)
      return true
    }
    assert.equal(f.read(), true)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  assert.notEqual(engine.snapshot().rng, before.rng)
})
test('recovery refuses malformed native results async ports accessor fields and callback replay', async () => {
  const invalid = fixture()
  invalid.host.currentHp = () => 1.5
  assert.throws(() => invalid.read(), /signed32/)
  const draw = fixture()
  draw.control(true, 100, 101)
  assert.throws(() => draw.read(), /random/)
  const asyncPort = fixture()
  asyncPort.host.sleeping = async () => false
  assert.throws(() => asyncPort.read(), /synchronous port/)
  const rejected = fixture()
  rejected.host.sleeping = () => Promise.reject(Error('rejected port'))
  assert.throws(() => rejected.read(), /synchronous result/)
  await new Promise(resolve => setImmediate(resolve))
  const getter = fixture()
  let touches = 0
  Object.defineProperty(getter.host, 'sleeping', {
    get() {
      touches++
      return () => false
    },
  })
  assert.throws(() => getter.read(), /synchronous port/)
  assert.equal(touches, 0)
  const replay = fixture()
  replay.host.withFollowers = (_v: any, body: (r: any[]) => unknown) => {
    body([])
    return body([])
  }
  assert.throws(() => replay.read(), /replay/)
  const skipped = fixture()
  skipped.host.guard = () => false
  assert.throws(() => skipped.read(), /completed guard/)
  const wrong = fixture()
  wrong.host.withFollowers = () => false
  assert.throws(() => wrong.read(), /completed follower/)
})
