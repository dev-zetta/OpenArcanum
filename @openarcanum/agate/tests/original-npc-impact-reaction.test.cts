// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: "export * from './server/combat/OriginalNpcImpactReaction'",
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
function fixture(overrides: Record<string, any> = {}) {
  const calls: any[] = []
  let flags = 0x800
  const effect =
    (name: string) =>
    (...args: any[]) => {
      calls.push([name, ...args])
    }
  const h: any = {
    guard: (body: any) => body(),
    direction: () => 7,
    requestFacing: (...args: any[]) => {
      calls.push(['face', ...args])
      return 0
    },
    leader: () => null,
    areAllies: () => false,
    setLastAttacker: effect('last'),
    rememberHostileGroup: effect('hostile'),
    reactionPacket: () => ({ leaderHitReactionDelta: -15, hostilityReactionThreshold: -20 }),
    reaction: () => 40,
    adjustReaction: effect('reaction'),
    leaderInjuryResponse: () => 0,
    hasFollowers: () => false,
    random: () => 1,
    canAct: () => true,
    speechCallbackEnabled: () => false,
    speakLeaderInjury: effect('speech-hit'),
    speakJilted: effect('speech-jilt'),
    npcFlags: () => flags,
    setNpcFlags: (_id: any, value: number) => {
      flags = value
      calls.push(['flags', value])
    },
    reactToThreat: effect('threat'),
    isDead: () => false,
    currentState: () => ({ mode: 0, focus: null }),
    preferredTarget: () => 'source',
    focusOutOfRange: () => false,
    speakSurrenderResponse: effect('speech-surrender'),
    requestSurrenderResponse: effect('surrender'),
    selectThreatResponse: effect('select'),
    addTurnBasedActor: effect('turn-based'),
    ...overrides,
  }
  return { h, calls, flags: () => flags }
}
test('NPC impact tail preserves facing last-attacker reciprocal hostility and threat order for an NPC attacker', () => {
  const f = fixture({
    reactionPacket: () => {
      throw Error('PC-only packet')
    },
  })
  api.notifyOriginalNpcImpactTarget(f.h, 'target', 'source', 16, 0)
  assert.deepEqual(f.calls, [
    ['face', 'target', 7],
    ['last', 'target', 'source'],
    ['hostile', 'target', 'source'],
    ['hostile', 'source', 'target'],
    ['threat', 'target', 'source'],
  ])
})
test('quiet same-party NPC impact keeps hostility calls but independently short-circuits last-attacker and final threat', () => {
  let links = 0
  const f = fixture({
    areAllies: () => {
      links++
      return true
    },
  })
  api.notifyOriginalNpcImpactTarget(f.h, 'target', 'source', 16, 1)
  assert.equal(links, 2)
  assert.deepEqual(f.calls, [
    ['face', 'target', 7],
    ['hostile', 'target', 'source'],
    ['hostile', 'source', 'target'],
  ])
})
test('nonleader PC impact clamps reaction only above the packet threshold and keeps quiet fixed penalty', () => {
  for (const [quiet, reaction, delta] of [
    [0, 40, -60],
    [0, -20, null],
    [0, -21, null],
    [1, -21, -10],
  ]) {
    const f = fixture({ reaction: () => reaction })
    api.notifyOriginalNpcImpactTarget(f.h, 'target', 'source', 15, quiet)
    assert.deepEqual(
      f.calls.filter((r: any) => r[0] === 'reaction'),
      delta === null ? [] : [['reaction', 'target', 'source', delta]],
    )
    assert.equal(f.calls.at(-1)[0], 'threat')
  }
})
test('PC leader injury preserves RNG and callback laziness independently of the facing return value', () => {
  let rolls = 0,
    followers = 0,
    callbacks = 0
  const f = fixture({
    leader: () => 'source',
    random: () => {
      rolls++
      return 1
    },
    hasFollowers: () => {
      followers++
      return true
    },
    canAct: () => false,
    speechCallbackEnabled: () => {
      callbacks++
      return true
    },
  })
  api.notifyOriginalNpcImpactTarget(f.h, 'target', 'source', 15, 0)
  assert.equal(rolls, 1)
  assert.equal(followers, 0)
  assert.equal(callbacks, 0)
  assert.equal(
    f.calls.some((r: any) => r[0] === 'reaction' && r[3] === -15),
    true,
  )
  assert.equal(f.calls.at(-1)[0], 'threat')
})
test('PC leader injury jilt branch rereads flags and dispatches its exact response without drawing RNG', () => {
  const f = fixture({
    leader: () => 'source',
    leaderInjuryResponse: () => 9,
    hasFollowers: () => true,
    random: () => {
      throw Error('unexpected roll')
    },
    speechCallbackEnabled: () => true,
  })
  api.notifyOriginalNpcImpactTarget(f.h, 'target', 'source', 15, 1)
  assert.equal(f.flags(), 0x820)
  assert.deepEqual(
    f.calls.filter((r: any) => r[0] === 'flags' || r[0] === 'speech-jilt'),
    [
      ['flags', 0x820],
      ['speech-jilt', 'target', 'source', 9],
    ],
  )
  assert.equal(
    f.calls.some((r: any) => r[0] === 'reaction'),
    false,
  )
})
test('native threat state dispatch preserves focus decisions and always reaches the live turn-based gate', () => {
  for (const [mode, focus, preferred, outOfRange, select] of [
    [0, null, null, false, true],
    [1, 'source', null, false, true],
    [1, 'old', 'old', false, false],
    [1, 'old', 'source', false, true],
    [2, 'source', null, true, false],
    [2, 'old', null, false, false],
    [2, 'old', null, true, true],
    [3, 'source', null, false, true],
    [8, null, null, false, false],
  ]) {
    const f = fixture({
      currentState: () => ({ mode, focus }),
      preferredTarget: () => preferred,
      focusOutOfRange: () => outOfRange,
    })
    api.reactOriginalNpcToThreat(f.h, 'target', 'source')
    assert.deepEqual(
      f.calls,
      select
        ? [
            ['select', 'target', 'source'],
            ['turn-based', 'target'],
          ]
        : [['turn-based', 'target']],
    )
  }
})
test('original threat-state reads preserve fleeing surrender and fighting priority with lazy exact focus fields', () => {
  for (const [flags, npcFlags, mode, focusField, reads] of [
    [0x4010, 1, 2, 0xe6, 1],
    [0x4000, 1, 3, 0xe6, 2],
    [0, 1, 1, 0x11b, 2],
    [0, 0, 0, null, 2],
  ]) {
    const calls: any[] = []
    let daReads = 0
    const state = api.readOriginalNpcThreatState(
      {
        guard: (body: any) => body(),
        intField: (actor: string, key: number) => {
          calls.push(key)
          if (key === 0xda) {
            daReads++
            return flags
          }
          assert.equal(key, 0x118)
          return npcFlags
        },
        objectField: (actor: string, key: number) => {
          assert.equal(key, focusField)
          return 'real-focus'
        },
      },
      'npc',
    )
    assert.deepEqual(state, { mode, focus: focusField === null ? null : 'real-focus' })
    assert.equal(daReads, reads)
    assert.equal(Object.isFrozen(state), true)
    assert.deepEqual(calls, mode === 2 ? [0xda] : mode === 3 ? [0xda, 0xda] : [0xda, 0xda, 0x118])
  }
  let reads = 0
  assert.equal(
    api.readOriginalNpcThreatState(
      { guard: (body: any) => body(), intField: () => (++reads === 1 ? 0 : 0x4000), objectField: () => null },
      'npc',
    ).mode,
    3,
  )
  assert.throws(
    () =>
      api.readOriginalNpcThreatState(
        { guard: (body: any) => body(), intField: () => 0x10, objectField: () => undefined },
        'npc',
      ),
    /identity/,
  )
})
test('original group strength keeps leaderless NPCs singleton and delegates only PC or direct-leader groups', () => {
  const calls: any[] = []
  const host = {
    guard: (body: any) => body(),
    objectType: () => 16,
    leader: () => null,
    effectiveLevel: (id: string) => {
      calls.push(['level', id])
      return 8
    },
    leaderGroup: () => {
      throw Error('unexpected followers')
    },
  }
  assert.deepEqual(api.readOriginalNpcGroupStrength(host, 'npc'), { strength: 1, level: 8 })
  assert.deepEqual(calls, [['level', 'npc']])
  for (const pc of [false, true]) {
    const ids: string[] = []
    const result = api.readOriginalNpcGroupStrength(
      {
        ...host,
        objectType: () => (pc ? 15 : 16),
        leader: () => {
          assert.equal(pc, false)
          return 'leader'
        },
        effectiveLevel: () => {
          throw Error('unexpected single level')
        },
        leaderGroup: (id: string) => {
          ids.push(id)
          return { strength: 3, level: 19 }
        },
      },
      'npc',
    )
    assert.deepEqual(result, { strength: 3, level: 19 })
    assert.deepEqual(ids, [pc ? 'npc' : 'leader'])
  }
  let getters = 0
  assert.throws(
    () =>
      api.readOriginalNpcGroupStrength(
        {
          ...host,
          leader: () => 'leader',
          leaderGroup: () =>
            Object.defineProperty({ strength: 1 }, 'level', {
              get() {
                getters++
                return 0
              },
            }),
        },
        'npc',
      ),
    /DATA field/,
  )
  assert.equal(getters, 0)
})
test('surrendered different-focus reaction preserves speech goal25 and turn-based ordering while death stays lazy', () => {
  const f = fixture({ currentState: () => ({ mode: 3, focus: 'old' }), preferredTarget: () => 'old' })
  api.reactOriginalNpcToThreat(f.h, 'target', 'source')
  assert.deepEqual(f.calls, [
    ['speech-surrender', 'target', 'source'],
    ['surrender', 'target', 'source'],
    ['turn-based', 'target'],
  ])
  const dead = fixture({
    isDead: () => true,
    currentState: () => {
      throw Error('dead state read')
    },
  })
  api.reactOriginalNpcToThreat(dead.h, 'target', 'source')
  assert.deepEqual(dead.calls, [])
})
test('NPC reaction faults stop ordered effects and refuse getters async ports invalid scalars and guard replay', () => {
  const fault = fixture({
    rememberHostileGroup: () => {
      throw Error('hostility owner')
    },
  })
  assert.throws(() => api.notifyOriginalNpcImpactTarget(fault.h, 'target', 'source', 16, 0), /hostility owner/)
  assert.deepEqual(fault.calls, [
    ['face', 'target', 7],
    ['last', 'target', 'source'],
  ])
  for (const overrides of [
    { direction: () => 8 },
    { requestFacing: () => undefined },
    { areAllies: () => 1 },
    { guard: async (body: any) => body() },
    {
      guard: (body: any) => {
        body()
        body()
      },
    },
  ]) {
    const f = fixture(overrides)
    assert.throws(() => api.notifyOriginalNpcImpactTarget(f.h, 'target', 'source', 16, 1))
  }
  let touches = 0
  const p = fixture({
    reactionPacket: () =>
      Object.defineProperty({ hostilityReactionThreshold: 0 }, 'leaderHitReactionDelta', {
        get() {
          touches++
          return 0
        },
      }),
  })
  assert.throws(() => api.notifyOriginalNpcImpactTarget(p.h, 'target', 'source', 15, 0), /DATA field/)
  assert.equal(touches, 0)
  const bad = fixture({ currentState: () => ({ mode: 0, focus: undefined }) })
  assert.throws(() => api.reactOriginalNpcToThreat(bad.h, 'target', 'source'), /identity/)
})
function hostility(overrides: Record<string, any> = {}) {
  const calls: any[] = []
  const entries: (string | null)[] = []
  const h: any = {
    guard: (body: any) => body(),
    objectType: () => 16,
    pcLeader: () => null,
    groupMembers: () => ['first', 'second', 'first'],
    hostileEntries: () => [...entries],
    appendHostile: (observer: string, index: number, subject: string) => {
      assert.equal(index, entries.length)
      entries.push(subject)
      calls.push(['append', observer, index, subject])
    },
    refreshTurnBasedActor: (observer: string) => {
      calls.push(['refresh', observer])
    },
    ...overrides,
  }
  return { h, calls, entries }
}
test('hostility records the copied group in original order and refreshes only new entries', () => {
  const f = hostility()
  api.rememberOriginalNpcHostileGroup(f.h, 'observer', 'source')
  assert.deepEqual(f.entries, ['first', 'second'])
  assert.deepEqual(f.calls, [
    ['append', 'observer', 0, 'first'],
    ['refresh', 'observer'],
    ['append', 'observer', 1, 'second'],
    ['refresh', 'observer'],
  ])
  api.rememberOriginalNpcHostileGroup(f.h, 'observer', 'source')
  assert.equal(f.calls.length, 4)
})
test('hostility uses the PC-leader anchor and excludes same-PC-party members before reading storage', () => {
  const f = hostility({
    objectType: (id: string) => (id === 'pc' ? 15 : 16),
    pcLeader: () => 'pc',
    groupMembers: (id: string) => {
      assert.equal(id, 'pc')
      return ['pc', 'first']
    },
    hostileEntries: () => {
      throw Error('same-party storage must stay lazy')
    },
  })
  api.rememberOriginalNpcHostileGroup(f.h, 'observer', 'source')
  assert.deepEqual(f.calls, [])
})
test('hostility snapshots the group before effects and refuses list accessors without invoking them', () => {
  const group = ['first', 'second']
  let mutated = false
  const f = hostility({
    groupMembers: () => group,
    refreshTurnBasedActor: () => {
      mutated = true
      group.length = 0
    },
  })
  api.rememberOriginalNpcHostileGroup(f.h, 'observer', 'source')
  assert.equal(mutated, true)
  assert.deepEqual(f.entries, ['first', 'second'])
  let getters = 0
  const bad = hostility({
    groupMembers: () =>
      Object.defineProperty(new Array(1), '0', {
        get() {
          getters++
          return 'first'
        },
      }),
  })
  assert.throws(() => api.rememberOriginalNpcHostileGroup(bad.h, 'observer', 'source'), /own native/)
  assert.equal(getters, 0)
  assert.deepEqual(bad.calls, [])
})
function targetSelection(overrides: Record<string, any> = {}) {
  const calls: string[] = []
  const h: any = {
    guard: (body: any) => body(),
    objectType: () => 16,
    isIncapacitated: () => false,
    distance: (_observer: string, id: string) => (id === 'old' ? 10n : 5n),
    preferredByFaction: () => false,
    random: () => {
      calls.push('rng')
      return 51
    },
    effectiveLevel: (id: string) => {
      calls.push('level:' + id)
      return id === 'old' ? 20 : 10
    },
    ...overrides,
  }
  return { h, calls }
}
test('threat selection preserves null incapacitation and twenty-tile gates before RNG or faction reads', () => {
  const f = targetSelection({
    random: () => {
      throw Error('early RNG')
    },
    preferredByFaction: () => {
      throw Error('early faction')
    },
  })
  assert.equal(api.selectOriginalNpcThreatTarget(f.h, 'observer', null, 'new'), 'new')
  assert.equal(api.selectOriginalNpcThreatTarget(f.h, 'observer', 'old', null), 'old')
  const far = targetSelection({ distance: () => 21n, random: f.h.random, preferredByFaction: f.h.preferredByFaction })
  assert.equal(api.selectOriginalNpcThreatTarget(far.h, 'observer', 'old', 'new'), 'old')
  const unconscious = targetSelection({
    isIncapacitated: (id: string) => id === 'new',
    random: f.h.random,
    preferredByFaction: f.h.preferredByFaction,
  })
  assert.equal(api.selectOriginalNpcThreatTarget(unconscious.h, 'observer', 'old', 'new'), 'old')
  const retired = targetSelection({
    isIncapacitated: (id: string) => id === 'old',
    random: f.h.random,
    preferredByFaction: f.h.preferredByFaction,
  })
  assert.equal(api.selectOriginalNpcThreatTarget(retired.h, 'observer', 'old', 'new'), 'new')
})
test('threat selection uses faction preference before one roll and keeps focus on exact scoring ties', () => {
  const preferred = targetSelection({
    preferredByFaction: (_observer: string, id: string) => id === 'old',
    random: () => {
      throw Error('preferred target drew RNG')
    },
  })
  assert.equal(api.selectOriginalNpcThreatTarget(preferred.h, 'observer', 'old', 'new'), 'old')
  const nearest = targetSelection()
  assert.equal(api.selectOriginalNpcThreatTarget(nearest.h, 'observer', 'old', 'new'), 'new')
  assert.deepEqual(nearest.calls, ['rng'])
  const level = targetSelection({ random: () => 50 })
  assert.equal(api.selectOriginalNpcThreatTarget(level.h, 'observer', 'old', 'new'), 'old')
  assert.deepEqual(level.calls, ['level:old', 'level:new'])
  const tied = targetSelection({ distance: () => 20n })
  assert.equal(api.selectOriginalNpcThreatTarget(tied.h, 'observer', 'old', 'new'), 'old')
})
function flee(overrides: Record<string, any> = {}) {
  const h: any = {
    guard: (body: any) => body(),
    critterFlags: () => 0,
    spellFlags: () => 0,
    packet: () => ({
      ownHealthThreshold: 20,
      groupStrengthDifference: 5,
      groupLevelDifference: 3,
      targetHealthThreshold: 40,
    }),
    healthRating: () => 80,
    groupStrength: (id: string) => (id === 'target' ? { strength: 10, level: 5 } : { strength: 10, level: 5 }),
    ...overrides,
  }
  return h
}
test('flee response keeps NoFlee and spell gates ahead of health and group providers', () => {
  const bad = () => {
    throw Error('unreached provider')
  }
  assert.equal(
    api.shouldOriginalNpcFlee(
      flee({ critterFlags: () => 0x08000000, spellFlags: bad, packet: bad }),
      'actor',
      'target',
    ),
    false,
  )
  assert.equal(api.shouldOriginalNpcFlee(flee({ spellFlags: () => 0x08000000, packet: bad }), 'actor', 'target'), false)
  assert.equal(
    api.shouldOriginalNpcFlee(
      flee({ healthRating: (id: string) => (id === 'target' ? 39 : 0), groupStrength: bad }),
      'actor',
      'target',
    ),
    false,
  )
  assert.equal(
    api.shouldOriginalNpcFlee(
      flee({ healthRating: (id: string) => (id === 'target' ? 40 : 20), groupStrength: bad }),
      'actor',
      'target',
    ),
    true,
  )
})
test('flee response uses inclusive group thresholds and signed native subtraction', () => {
  assert.equal(api.shouldOriginalNpcFlee(flee(), 'actor', 'target'), false)
  assert.equal(
    api.shouldOriginalNpcFlee(
      flee({
        groupStrength: (id: string) => (id === 'target' ? { strength: 15, level: 5 } : { strength: 10, level: 5 }),
      }),
      'actor',
      'target',
    ),
    true,
  )
  assert.equal(
    api.shouldOriginalNpcFlee(
      flee({
        groupStrength: (id: string) => (id === 'target' ? { strength: 10, level: 8 } : { strength: 10, level: 5 }),
      }),
      'actor',
      'target',
    ),
    true,
  )
  const wrap = flee({
    groupStrength: (id: string) => (id === 'target' ? { strength: 0x7fffffff, level: 5 } : { strength: -1, level: 5 }),
  })
  assert.equal(api.shouldOriginalNpcFlee(wrap, 'actor', 'target'), false)
})
function allied(overrides: Record<string, any> = {}) {
  return {
    guard: (body: any) => body(),
    objectType: () => 16,
    pcLeader: () => null,
    leader: () => null,
    faction: () => 0,
    pcHasFaction: () => false,
    ...overrides,
  }
}
test('allegiance includes NPC direct shared leaders and factions while two PCs remain false', () => {
  assert.equal(
    api.originalNpcActorsAreAllied(
      allied({
        objectType: () => 15,
        pcLeader: () => {
          throw Error('two PCs')
        },
      }),
      'a',
      'b',
    ),
    false,
  )
  assert.equal(
    api.originalNpcActorsAreAllied(allied({ leader: (id: string) => (id === 'a' ? 'b' : null) }), 'a', 'b'),
    true,
  )
  assert.equal(api.originalNpcActorsAreAllied(allied({ leader: () => 'leader' }), 'a', 'b'), true)
  assert.equal(api.originalNpcActorsAreAllied(allied({ faction: () => 7 }), 'a', 'b'), true)
  assert.equal(api.originalNpcActorsAreAllied(allied(), 'a', 'b'), false)
})
test('allegiance handles PC follower chains and nonzero faction membership symmetrically', () => {
  for (const pair of [
    ['pc', 'npc'],
    ['npc', 'pc'],
  ]) {
    const h = allied({
      objectType: (id: string) => (id === 'pc' ? 15 : 16),
      pcLeader: () => 'pc',
      faction: () => {
        throw Error('follower faction')
      },
    })
    assert.equal(api.originalNpcActorsAreAllied(h, ...pair), true)
    const g = allied({
      objectType: h.objectType,
      faction: () => 5,
      pcHasFaction: (pc: string, value: number) => {
        assert.equal(pc, 'pc')
        assert.equal(value, 5)
        return true
      },
    })
    assert.equal(api.originalNpcActorsAreAllied(g, ...pair), true)
  }
})
test('threat-mode NULL focus output preserves two distinct DA reads without querying object fields', () => {
  for (const [words, npc, expected, reads] of [
    [[0x10], 1, 2, 1],
    [[0, 0x4000], 1, 3, 2],
    [[0, 0], 1, 1, 3],
    [[0, 0], 0, 0, 3],
  ] as const) {
    const calls: number[] = []
    let index = 0
    const mode = api.readOriginalNpcThreatMode(
      {
        guard: (body: () => void) => body(),
        intField: (_id: string, field: number) => {
          calls.push(field)
          return field === 0xda ? (words[index++] ?? 0) : npc
        },
        objectField: () => {
          throw Error('NULL output queried a focus')
        },
      },
      'npc',
    )
    assert.equal(mode, expected)
    assert.equal(calls.length, reads)
    assert.deepEqual(calls.slice(0, 2), reads === 1 ? [0xda] : [0xda, 0xda])
  }
})
test('pursuit retains focus at the exact radius and keeps spell override lazy', () => {
  const h = { guard: (body: any) => body(), spellFlags: () => 0, pursuitRadius: () => 20, distance: () => 20n }
  assert.equal(api.originalNpcFocusOutOfRange(h, 'actor', 'focus'), false)
  assert.equal(api.originalNpcFocusOutOfRange({ ...h, distance: () => 21n }, 'actor', 'focus'), true)
  assert.equal(
    api.originalNpcFocusOutOfRange(
      {
        ...h,
        spellFlags: () => 0x08000000,
        pursuitRadius: () => {
          throw Error('spell packet')
        },
      },
      'actor',
      null,
    ),
    true,
  )
  assert.throws(() => api.originalNpcFocusOutOfRange({ ...h, distance: () => -1n }, 'actor', 'focus'), /distance64/)
})
export type {}
