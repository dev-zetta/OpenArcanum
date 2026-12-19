// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: `export * from './server/authority/OriginalNativeCombatCheckpoint';export {default as Scheduler} from './server/authority/OriginalAnimationScheduler';export * from './server/authority/OriginalActorGoalData';export * from './server/authority/OriginalFidgetGoalRun';export * from './server/authority/OriginalStunGoalRun';export * from './server/authority/OriginalBloodGoalRun';export * from './server/authority/OriginalDeathGoalRun';export * from './server/authority/OriginalProjectileGoalRun';export * from './server/authority/OriginalAttackGoalRun';export * from './server/authority/OriginalDamageAnimationGoal';export * from './server/authority/OriginalSourceActorWords'`,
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
const npc = { low: 11, high: 7 },
  pc = { low: 12, high: 7 },
  missile = { low: 13, high: 7 },
  zero = { low: 0, high: 0 }
const copy = (v: any) => JSON.parse(JSON.stringify(v)),
  parse = (v: any) => api.readOriginalNativeCombatCheckpoint(v)
const notify = (self: typeof npc): { currentHandle: typeof npc; knownBytes: Record<number, number> }[] =>
  [self, zero, zero, zero, zero].map(currentHandle => ({
    currentHandle,
    knownBytes: { 0: 0, 1: 0, 24: 0, 25: 0, 26: 0, 27: 0, 28: 0, 29: 0, 30: 0, 31: 0, 32: 0, 33: 0, 34: 0, 35: 0 },
  }))
function fixture() {
  const owner = new api.Scheduler(),
    packet: any = {
      version: 25,
      profile: 'original-native-combat-checkpoint-v25',
      pcFateFlags: 0,
      pcDeath: null,
      npcDeath: null,
      npcKnockdown: null,
      npcExperience: { version: 1, actors: [] },
      npcReactions: { version: 1, actors: [] },
      sourceActorId: 'npc',
      playerId: 'pc',
      npcImpactMemory: { version: 1, actors: [{ id: 'npc', lastAttackerId: null, hostileIds: [] }] },
      actorWords: {
        currentAid: 0,
        critterFlags: 0,
        critterFlags2: 0,
        spellFlags: 0,
        screenOffset: [-1, 2],
        location: { low: 10, high: 20 },
        revision: 2,
      },
      combat: api.createOriginalSourceCombatState(),
      pcAid: {
        prone: false,
        currentAid: 0x28002000,
        revision: 0,
        fidget: null,
        stun: null,
        strike: null,
        knockdown: null,
      },
      pcMotion: {
        version: 2,
        profile: 'selected-source-pc16086-idle-checkpoint-v2',
        contentIdentity: '0'.repeat(64),
        mapId: 'owned-map',
        sourcePath: '16086.json',
        revision: 0,
        location: [10, 20],
        screenOffset: [0, 0],
      },
      damageCatalogIdentity: 'owned-damage',
      projectileDelayMs: null,
      scheduler: null,
      references: [
        { id: 'npc', handle: npc },
        { id: 'pc', handle: pc },
      ],
      attack: { revision: 0, activeGoals: 0, goal: null },
      pcAttacks: [],
      npcAttacks: [],
      portals: [],
      fidgets: [],
      stuns: [],
      blood: [],
      bloodBodies: null,
      projectiles: [],
      damage: [],
      projectileBodies: { contentIdentity: 'owned-projectile', nextSequence: 1, identityFloor: 1, bodies: [] },
    }
  const intervals = new Map<number, number>()
  const cell = (lane: string, id: string, interval = 0) => {
    const p = owner.begin(),
      key = p.allocate(lane, id),
      row = p.cell(key)
    p.schedule(key, 5)
    const tx = p.seal()
    tx.apply()
    tx.publish()
    intervals.set(row.slot, interval)
    return { slot: row.slot, generation: row.generation, allocationSerial: row.allocationSerial, lane, subject: id }
  }
  return {
    owner,
    packet,
    cell,
    retire(row: any) {
      const p = owner.begin(),
        live = p
          .cells()
          .find(
            (c: any) =>
              c.slot === row.slot && c.generation === row.generation && c.allocationSerial === row.allocationSerial,
          )
      assert.ok(live)
      p.cancelEvents(live.key)
      p.release(live.key)
      const tx = p.seal()
      tx.apply()
      tx.publish()
    },
    image() {
      packet.scheduler = copy(owner.checkpoint())
      for (const [slot, ms] of intervals) packet.scheduler.physicalScratch[slot].frameIntervalMs = ms
      return copy(packet)
    },
  }
}
test('idle2 Native images keep centered ownership while Source retained offsets use their own restore owner', () => {
  const f = fixture()
  try {
    const saved = f.image()
    assert.deepEqual(copy(parse(saved)), saved)
    for (const edit of [
      (v: any) => {
        v.pcMotion.screenOffset = [6, -4]
      },
      (v: any) => {
        v.pcMotion.version = 1
      },
      (v: any) => {
        v.pcMotion.profile = 'selected-source-pc16086-idle-checkpoint-v1'
      },
      (v: any) => {
        delete v.pcMotion.screenOffset
      },
    ]) {
      const wrong = copy(saved)
      edit(wrong)
      assert.throws(() => parse(wrong))
    }
  } finally {
    f.owner.dispose()
  }
})
function npcKnockdown(f: ReturnType<typeof fixture>, getUp = false) {
  const self = { low: 14, high: 7 },
    data = api.initializeOriginalActorGoalData(self, 62),
    initial = api.createOriginalAttackGoalRun('defender', api.createOriginalAttackRequestFrame(data), 0, 0)
  f.packet.references.push({ id: 'defender', handle: self })
  f.packet.npcReactions.actors.push({ id: 'defender', critterFlags: 0, combatFocusId: null, fleeingFromId: null })
  f.packet.npcKnockdown = {
    cell: f.cell('knockdown', 'defender'),
    state: getUp ? { ...initial, frames: [{ ...initial.frames[0], goal: 63 }] } : initial,
    initialData: data,
    notifications: notify(self),
    initialDueNative: 5,
  }
}
test('native20 retains a self-only PC53 turn and rejects orphan mismatched or changed requests', () => {
  const f = fixture()
  try {
    const data = api.patchOriginalTurnGoalDirection(api.initializeOriginalActorGoalData(pc, 53), 3),
      state = api.createOriginalAttackGoalRun('pc', api.createOriginalAttackRequestFrame(data), 0, 0)
    f.packet.pcAttacks = [
      {
        cell: f.cell('pc-turn', 'pc'),
        state,
        targetId: null,
        initialData: data,
        notifications: notify(pc),
        operands: [{ id: 'pc', handle: pc }],
      },
    ]
    const raw = f.image()
    assert.deepEqual(copy(parse(raw)), raw)
    for (const edit of [
      (v: any) => (v.pcAttacks = []),
      (v: any) => (v.pcAttacks[0].cell.lane = 'turn'),
      (v: any) => (v.pcAttacks[0].state.frames[0].turnDirection = 2),
      (v: any) => (v.pcAttacks[0].initialData.knownWords[30] = 8),
      (v: any) => (v.pcAttacks[0].targetId = 'npc'),
      (v: any) => (v.pcAttacks[0].operands = []),
      (v: any) => (v.pcAttacks[0].state.frames[0].goal = 18),
      (v: any) => {
        v.version = 19
        v.profile = 'original-native-combat-checkpoint-v19'
      },
    ]) {
      const bad = copy(raw)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('native20 preserves a distinct self-only NPC knockdown and GetUp allocation', () => {
  for (const getUp of [false, true]) {
    const f = fixture()
    try {
      npcKnockdown(f, getUp)
      const raw = f.image(),
        saved = parse(raw)
      assert.deepEqual(copy(saved), raw)
      assert.equal(saved.npcKnockdown.state.frames[0].goal, getUp ? 63 : 62)
      assert.equal(Object.isFrozen(saved.npcKnockdown.notifications), true)
      for (const edit of [
        (v: any) => (v.npcKnockdown = null),
        (v: any) => delete v.npcKnockdown,
        (v: any) => (v.npcKnockdown.cell.lane = 'attack'),
        (v: any) => (v.npcKnockdown.state.actorId = 'pc'),
        (v: any) => (v.npcKnockdown.initialData.goalType = 18),
        (v: any) => (v.npcKnockdown.state.frames[0].goal = 19),
        (v: any) => (v.npcKnockdown.state.frames[0].target = pc),
        (v: any) => (v.npcKnockdown.initialData.knownWords[4] = pc.low),
        (v: any) => (v.npcKnockdown.notifications[1].currentHandle = pc),
        (v: any) => v.references.pop(),
        (v: any) => v.npcKnockdown.cell.generation++,
        (v: any) => {
          v.version = 18
          v.profile = 'original-native-combat-checkpoint-v18'
        },
      ]) {
        const bad = copy(raw)
        edit(bad)
        assert.throws(() => parse(bad))
      }
    } finally {
      f.owner.dispose()
    }
  }
})
function attack(f: ReturnType<typeof fixture>) {
  const frame = {
      goal: 18,
      self: npc,
      target: pc,
      block: null,
      scratch: null,
      parent: null,
      word: 0,
      previousWord: 0,
      rangeData: 0,
      hitLocation: 0,
      soundId: -1,
      targetTile: { low: 0xfffffffe, high: 0xfffffffd },
    },
    state = api.createOriginalAttackGoalRun('npc', frame, 0, 0)
  f.packet.attack = {
    revision: 3,
    activeGoals: 1,
    goal: {
      cell: f.cell('attack', 'npc'),
      state,
      targetId: 'pc',
      operands: [
        { id: 'npc', handle: npc },
        { id: 'pc', handle: pc },
      ],
      pendingInitial: true,
      goalFlags: 0,
    },
  }
}
function death(f: ReturnType<typeof fixture>, ended = false) {
  const data = api.patchOriginalDeathGoalAnimation(api.initializeOriginalActorGoalData(pc, 31), 7),
    initial = api.createOriginalDeathGoalRun('pc', data, 0, 0),
    selected = 0x280021c0,
    current = ended ? selected + (2 << 14) : 0x28002000,
    state = ended ? { ...initial, active: false, flags: 0, frameAid: selected } : initial,
    notifications = notify(pc)
  notifications[0].knownBytes = Object.fromEntries(Array.from({ length: 36 }, (_, i) => [i, i]))
  f.packet.pcDeath = {
    version: 3,
    profile: 'original-source-pc-death-checkpoint-v3',
    actorId: 'pc',
    playerId: '0',
    clockMs: 0,
    healthDamage: 32000,
    healthDamageAtDeath: 32000,
    maxHitPointsAtDeath: 30,
    maxHitPoints: 30,
    healthSequence: 2,
    lowFatigue: false,
    fallOrigin: null,
    result: { outcome: 'completed', second: 0, decay: { scheduledAtSeconds: 0, dueMs: 86400000 } },
    currentAid: current,
    aidRevision: 0,
    aidBound: ended,
    corpseApplied: ended,
    goal: { cell: ended ? null : f.cell('death', 'pc'), state, initialData: data, initialDueNative: 5, notifications },
  }
  f.packet.pcAid.currentAid = current
}
test('native20 preserves both preselection and ended PC death with the complete common/Reference image', () => {
  for (const ended of [false, true]) {
    const f = fixture()
    try {
      death(f, ended)
      const raw = f.image(),
        saved = parse(raw)
      assert.deepEqual(copy(saved), raw)
      assert.equal(saved.pcDeath.goal.cell === null, ended)
      assert.equal(saved.pcDeath.aidBound, ended)
      assert.equal(saved.pcDeath.goal.initialData.knownWords[18], 0xffffffff)
      assert.equal(Object.isFrozen(saved.pcDeath.goal.state), true)
    } finally {
      f.owner.dispose()
    }
  }
})
test('native20 joins a separate defender death to its actual saved Reference and common lane', () => {
  for (const ended of [false, true]) {
    const f = fixture()
    try {
      const self = { low: 14, high: 7 },
        id = 'defender',
        data = api.patchOriginalDeathGoalAnimation(api.initializeOriginalActorGoalData(self, 31), 7),
        initial = api.createOriginalDeathGoalRun(id, data, 0, 0),
        selected = 0xd03001c0,
        notifications = notify(self)
      notifications[0].knownBytes = Object.fromEntries(Array.from({ length: 36 }, (_, i) => [i, i]))
      f.packet.references.push({ id, handle: self })
      f.packet.npcDeath = {
        version: 2,
        profile: 'original-source-npc-death-checkpoint-v2',
        actorId: id,
        killerId: 'npc',
        contentIdentity: 'a'.repeat(64),
        sourceAid: 0xd0300000,
        prototypeId: 17190,
        currentAid: ended ? (selected | (10 << 14)) >>> 0 : 0xd0300000,
        clockMs: 0,
        healthDamage: 32000,
        healthDamageAtDeath: 32000,
        maxHitPointsAtDeath: 30,
        maxHitPoints: 30,
        healthSequence: 1,
        result: {
          outcome: 'completed',
          second: 0,
          decay: { scheduledAtSeconds: 0, dueMs: 86400000 },
          focus: { scheduledAtSeconds: 0, dueMs: 600000, killerId: 'npc' },
        },
        corpseApplied: ended,
        focusRequests: [{ scheduledAtSeconds: 0, dueMs: 600000 }],
        goal: {
          cell: ended ? null : f.cell('death', id),
          state: ended ? { ...initial, active: false, frameAid: selected } : initial,
          initialData: data,
          initialDueNative: 5,
          notifications,
        },
      }
      const input = f.image(),
        saved = parse(input)
      assert.deepEqual(copy(saved), input)
      assert.equal(saved.npcDeath.goal.cell === null, ended)
      for (const alter of [
        (v: any) => delete v.npcDeath,
        (v: any) => (v.npcDeath = null),
        (v: any) => (v.npcDeath.actorId = 'pc'),
        (v: any) => v.references.pop(),
        (v: any) => (v.npcDeath.killerId = 'absent'),
      ]) {
        const bad = copy(input)
        alter(bad)
        if (ended && bad.npcDeath === null) continue
        assert.throws(() => parse(bad))
      }
      f.cell('turn', id)
      assert.throws(() => parse(f.image()), /exclusive body/)
    } finally {
      f.owner.dispose()
    }
  }
})
test('native PC death rejects missing or mismatched body payload initial operands References and scheduler slots', () => {
  const f = fixture()
  try {
    death(f)
    const valid = f.image()
    for (const alter of [
      (v: any) => delete v.pcDeath,
      (v: any) => (v.pcDeath = null),
      (v: any) => (v.pcDeath.actorId = 'npc'),
      (v: any) => v.pcDeath.aidRevision++,
      (v: any) => (v.pcDeath.currentAid += 0x800),
      (v: any) => (v.pcDeath.goal.cell.subject = 'npc'),
      (v: any) => (v.pcDeath.goal.cell = null),
      (v: any) => (v.pcDeath.goal.state.actorId = 'npc'),
      (v: any) => (v.pcDeath.goal.initialData.self = copy(npc)),
      (v: any) => v.references.pop(),
      (v: any) => (v.scheduler.physicalScratch[v.pcDeath.goal.cell.slot].frameIntervalMs = 17),
      (v: any) => v.pcDeath.goal.state.dueNative++,
    ]) {
      const bad = copy(valid)
      alter(bad)
      assert.throws(() => parse(bad))
    }
    const old = copy(valid)
    old.version = 11
    old.profile = 'original-native-combat-checkpoint-v11'
    assert.throws(() => parse(old), /unsupported version/)
  } finally {
    f.owner.dispose()
  }
})
function projectile(f: ReturnType<typeof fixture>, retired = false, self = false) {
  const target = self ? npc : pc,
    id = 'authority:projectile:1',
    data = api.patchOriginalProjectileGoalOperands(
      api.initializeOriginalActorGoalData(missile, 36),
      npc,
      target,
      { low: 99, high: 88 },
      0x40000000,
    ),
    initial = api.createOriginalProjectileGoalRun(id, data, 0, 0),
    state = {
      ...initial,
      ...(retired ? { active: false, rootPresent: false } : {}),
      data: { ...data, knownWords: { ...data.knownWords, 12: 103, 14: 100, 34: 7 } },
    }
  const notifications = [missile, target, zero, target, npc].map(currentHandle => ({
    ...notify(missile)[0],
    currentHandle,
  }))
  f.packet.references.push({ id, handle: missile })
  f.packet.projectiles.push({
    cell: retired ? null : f.cell('projectile', id),
    state,
    initialState: initial,
    initialData: data,
    notifications,
    initialDueNative: 5,
  })
  f.packet.projectileBodies = {
    contentIdentity: 'owned-projectile',
    nextSequence: 2,
    identityFloor: 2,
    bodies: [
      {
        declaration: {
          id,
          sequence: 1,
          contentIdentity: 'owned-projectile',
          basicPrototypeId: 5028,
          prototypeId: 5048,
          mapId: 'owned-map',
          location: [10, 20],
        },
        location: [11, 20],
        offset: [-3, 4],
        baseFlags: ['Dynamic', ...(retired ? ['Destroyed'] : [])],
        currentAid: 0x40000000,
        flagsCombat: self ? 0x5020a : 0x200,
        flagsCombatDamage: 0x200000,
        hitLoc: -1,
        parentWeaponId: null,
      },
    ],
  }
}
function blood(f: ReturnType<typeof fixture>, retired = false, destroyed = false) {
  const id = 'authority:blood:1',
    self = { low: 14, high: 7 },
    data = api.patchOriginalBloodGoalArt(api.initializeOriginalActorGoalData(self, 0), 0x40000000),
    initial = api.createOriginalBloodGoalRun(id, data, 0, 0),
    state = retired ? { ...initial, active: false, rootPresent: false, flags: 0 } : initial
  f.packet.references.push({ id, handle: self })
  f.packet.blood.push({
    cell: retired ? null : f.cell('blood', id),
    state,
    initialState: initial,
    initialData: data,
    notifications: notify(self),
    decays: destroyed ? [] : [{ dueMs: 172800100, scheduledAtSeconds: 123 }],
  })
  f.packet.bloodBodies = {
    version: 1,
    contentIdentity: 'b'.repeat(64),
    nextSequence: 2,
    identityFloor: 2,
    bodies: [
      {
        declaration: {
          id,
          sequence: 1,
          contentIdentity: 'b'.repeat(64),
          basicPrototypeId: 4028,
          prototypeId: 4048,
          mapId: 'owned-map',
          location: [10, 20],
        },
        location: [10, 20],
        offset: [-4, 7],
        baseFlags: ['Dynamic', ...(destroyed ? ['Destroyed'] : [])],
        currentAid: 0x40000000,
      },
    ],
  }
  return f.packet.blood[0]
}
test('native blood image preserves active, ended and destroyed goals without reviving retired common cells', () => {
  for (const [retired, destroyed] of [
    [false, false],
    [true, false],
    [true, true],
  ]) {
    const f = fixture()
    try {
      blood(f, retired, destroyed)
      const raw = f.image(),
        saved = parse(raw)
      assert.deepEqual(copy(saved), raw)
      assert.equal(Object.isFrozen(saved.blood[0].decays), true)
      assert.equal(saved.blood[0].cell === null, retired)
      assert.equal(
        saved.scheduler.cells.some((c: any) => c.lane === 'blood'),
        !retired,
      )
    } finally {
      f.owner.dispose()
    }
  }
})
test('blood body, payload, Reference, scheduler and notification censuses must agree', () => {
  const f = fixture()
  try {
    blood(f)
    const valid = f.image()
    for (const edit of [
      (v: any) => (v.blood = []),
      (v: any) => (v.bloodBodies = null),
      (v: any) => (v.bloodBodies.bodies = []),
      (v: any) => v.blood.push(copy(v.blood[0])),
      (v: any) => (v.blood[0].cell = null),
      (v: any) => (v.blood[0].cell.subject = 'other'),
      (v: any) => (v.blood[0].notifications[0].currentHandle = pc),
      (v: any) => (v.blood[0].initialState.actorId = 'other'),
      (v: any) => v.references.pop(),
      (v: any) => (v.blood[0].state.data.knownWords[18] = 0x40000100),
      (v: any) => (v.blood[0].initialData.knownWords[4] = pc.low),
      (v: any) => v.bloodBodies.bodies[0].baseFlags.push('Destroyed'),
      (v: any) => (v.blood[0].decays[0].dueMs = 1),
      (v: any) => delete v.blood[0].decays,
    ]) {
      const bad = copy(valid)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('orphan blood lanes and active continuations on retired blood reject before Source restoration', () => {
  const f = fixture()
  try {
    blood(f, true)
    const valid = f.image()
    for (const edit of [
      (v: any) => (v.blood[0].state.active = true),
      (v: any) => (v.blood[0].state.rootPresent = true),
      (v: any) =>
        (v.blood[0].state.process = {
          phase: 'post-interrupt',
          origin: 'event',
          callbacks: 0,
          animationNative: 5,
          eventNative: 5,
          scheduleBase: 'current',
          control: 0,
          delay: 0,
          yielding: false,
          reverseChecked: false,
        }),
    ]) {
      const bad = copy(valid)
      edit(bad)
      assert.throws(() => parse(bad))
    }
    f.cell('blood', 'authority:blood:1')
    assert.throws(() => parse(f.image()), /no payload/)
  } finally {
    f.owner.dispose()
  }
})
test('numeric item-use40 support cannot grant Source checkpoint admission at root or as a child', () => {
  for (const child of [false, true]) {
    const f = fixture()
    try {
      attack(f)
      const state = copy(f.packet.attack.goal.state),
        frame = { ...copy(state.frames[0]), goal: 40 }
      f.packet.attack.goal.state = state
      if (child) state.frames.push(frame)
      else state.frames[0] = frame
      assert.equal(state.frames.at(-1).goal, 40)
      assert.doesNotThrow(() => api.readOriginalAttackGoalState(state))
      assert.throws(() => parse(f.image()), /item-use40 requires its defining Source checkpoint owner/)
    } finally {
      f.owner.dispose()
    }
  }
})
test('a numeric item-use lane cannot bypass the missing Source checkpoint owner', () => {
  const f = fixture()
  try {
    f.cell('item-use', 'pc')
    assert.throws(() => parse(f.image()), /item-use40 requires its defining Source checkpoint owner/)
  } finally {
    f.owner.dispose()
  }
})
test('numeric Vault14 support cannot confer the NPC Source checkpoint role', () => {
  for (const child of [false, true]) {
    const f = fixture()
    try {
      attack(f)
      const state = copy(f.packet.attack.goal.state),
        frame = { ...copy(state.frames[0]), goal: 14 }
      f.packet.attack.goal.state = state
      if (child) state.frames.push(frame)
      else state.frames[0] = frame
      assert.doesNotThrow(() => api.readOriginalAttackGoalState(state))
      assert.throws(() => parse(f.image()), /vault14 requires its defining Source motion\/checkpoint owner/)
    } finally {
      f.owner.dispose()
    }
  }
})
function activePcAction(f: ReturnType<typeof fixture>, animation: 1 | 6 | 13 = 13) {
  const target = { low: 14, high: 7 },
    data = api.patchOriginalItemUseGoalOperands(api.initializeOriginalActorGoalData(pc, 40), zero, target, -1, 0),
    cell = f.cell('item-use', 'pc', 55)
  const state = copy(api.createOriginalAttackGoalRun('pc', api.createOriginalAttackRequestFrame(data), 0, 55)),
    root = copy(state.frames[0])
  state.frames = [
    root,
    { ...copy(root), goal: 8 },
    { ...copy(root), goal: 61 },
    ...(animation === 13 ? [{ ...copy(root), goal: 14 }] : []),
  ]
  const row = {
    cell,
    state,
    targetId: 'portal',
    initialData: data,
    operands: [
      { id: 'pc', handle: pc },
      { id: 'portal', handle: target },
    ],
    notifications: [pc, target, zero, zero, zero].map(currentHandle => ({ ...notify(pc)[0], currentHandle })),
  }
  f.packet.references.push({ id: 'portal', handle: target })
  f.packet.pcAttacks.push(row)
  f.packet.pcAid.currentAid = (0x28002000 | (animation << 6) | (2 << 14)) >>> 0
  f.packet.pcMotion = {
    ...f.packet.pcMotion,
    version: 1,
    profile: 'selected-source-pc16086-native-checkpoint-v1',
    screenOffset: [20, -10],
    locomotionDirection: 4,
    cell,
    word: f.packet.pcAid.currentAid,
    frameIntervalMs: 55,
    frameStartGameMs: 0,
  }
  return row
}
test('native22 preserves Walk7 and Run4 through path turns, movement and delayed failure', () => {
  for (const root of [4, 7] as const)
    for (const goals of [[root], [root, 53], [root, 5], [root, 6], [root, 5, 6]]) {
      const f = fixture()
      try {
        const data = api.patchOriginalMovementGoalRequest(
            api.initializeOriginalActorGoalData(pc, root),
            { low: 22, high: 10 },
            root === 7 ? -1 : undefined,
          ),
          state = copy(api.createOriginalAttackGoalRun('pc', api.createOriginalAttackRequestFrame(data), 0, 0)),
          frame = state.frames[0]
        state.frames = goals.map(goal => ({ ...copy(frame), goal, ...(goal === 53 ? { turnDirection: 4 } : {}) }))
        f.packet.pcAttacks = [
          {
            cell: f.cell('pc-move', 'pc'),
            state,
            targetId: null,
            initialData: data,
            notifications: notify(pc),
            operands: [{ id: 'pc', handle: pc }],
          },
        ]
        const raw = f.image()
        assert.deepEqual(copy(parse(raw)), raw)
        const combat = copy(raw)
        combat.pcAid.currentAid |= 1
        combat.combat.pcCritterFlags |= 0x40000
        assert.deepEqual(copy(parse(combat)), combat)
        const old = copy(raw)
        old.version = 22
        old.profile = 'original-native-combat-checkpoint-v22'
        assert.throws(() => parse(old))
        for (const edit of [
          (v: any) => (v.pcAttacks[0].cell.lane = 'item-use'),
          (v: any) => (v.pcAttacks[0].targetId = 'npc'),
          (v: any) => (v.pcAid.currentAid |= 1),
          (v: any) => delete v.pcAttacks[0].state.frames[0].targetTile,
          (v: any) => v.pcAttacks[0].state.frames.push({ ...copy(frame), goal: 61 }),
          (v: any) => {
            v.version = 21
            v.profile = 'original-native-combat-checkpoint-v21'
          },
        ]) {
          const bad = copy(raw)
          edit(bad)
          assert.throws(() => parse(bad))
        }
        if (root === 4) {
          const bad = copy(raw)
          bad.pcAttacks[0].initialData.knownWords[16] = 0
          assert.throws(() => parse(bad))
        }
      } finally {
        f.owner.dispose()
      }
    }
})
test('native22 joins a retained movement body to its exact location-goal allocation', () => {
  for (const root of [4, 7] as const)
    for (const child of [5, 53]) {
      const f = fixture()
      try {
        const data = api.patchOriginalMovementGoalRequest(
            api.initializeOriginalActorGoalData(pc, root),
            { low: 22, high: 10 },
            root === 7 ? -1 : undefined,
          ),
          state = copy(api.createOriginalAttackGoalRun('pc', api.createOriginalAttackRequestFrame(data), 0, 55)),
          cell = f.cell('pc-move', 'pc', 55),
          frame = state.frames[0]
        state.frames = [frame, { ...copy(frame), goal: child, ...(child === 53 ? { turnDirection: 4 } : {}) }]
        f.packet.pcAttacks = [
          {
            cell,
            state,
            targetId: null,
            initialData: data,
            notifications: notify(pc),
            operands: [{ id: 'pc', handle: pc }],
          },
        ]
        f.packet.pcAid.currentAid = (0x28002000 | ((root === 4 ? 6 : 1) << 6) | (2 << 14)) >>> 0
        f.packet.pcMotion = {
          ...f.packet.pcMotion,
          version: 1,
          profile: 'selected-source-pc16086-native-checkpoint-v1',
          screenOffset: [20, -10],
          locomotionDirection: 4,
          cell,
          word: f.packet.pcAid.currentAid,
          frameIntervalMs: 55,
          frameStartGameMs: 0,
        }
        const raw = f.image()
        assert.deepEqual(copy(parse(raw)), raw)
        const combat = copy(raw)
        combat.pcAid.currentAid |= 1
        combat.pcMotion.word |= 1
        combat.combat.pcCritterFlags |= 0x40000
        assert.deepEqual(copy(parse(combat)), combat)
        const noMode = copy(combat)
        noMode.combat.pcCritterFlags = 0
        assert.throws(() => parse(noMode))
        for (const edit of [
          (v: any) => v.pcMotion.cell.allocationSerial++,
          (v: any) => (v.pcMotion.cell.lane = 'attack'),
          (v: any) => (v.pcMotion.word ^= 0x4000),
          (v: any) => v.pcMotion.frameIntervalMs++,
          (v: any) => (v.pcAttacks[0].operands = []),
        ]) {
          const bad = copy(raw)
          edit(bad)
          assert.throws(() => parse(bad))
        }
      } finally {
        f.owner.dispose()
      }
    }
})
test('native20 keeps an active PC approach or Vault with its exact common slot and physical pose', () => {
  for (const animation of [1, 6, 13] as const) {
    const f = fixture()
    try {
      activePcAction(f, animation)
      const raw = f.image(),
        saved = parse(raw)
      assert.deepEqual(copy(saved), raw)
      assert.equal(Object.isFrozen(saved.pcMotion.screenOffset), true)
      assert.equal(saved.pcAttacks[0].cell.lane, 'item-use')
      assert.equal(saved.pcMotion.word, saved.pcAid.currentAid)
    } finally {
      f.owner.dispose()
    }
  }
})
test('active PC saves reject mismatched common cells words timing pose and retained operands', () => {
  const f = fixture()
  try {
    activePcAction(f)
    const raw = f.image()
    for (const edit of [
      (s: any) => s.pcMotion.cell.slot++,
      (s: any) => s.pcMotion.cell.generation++,
      (s: any) => s.pcMotion.cell.allocationSerial++,
      (s: any) => (s.pcMotion.cell.lane = 'attack'),
      (s: any) => (s.pcMotion.cell.subject = 'npc'),
      (s: any) => (s.pcMotion.word ^= 0x4000),
      (s: any) => s.pcMotion.frameIntervalMs++,
      (s: any) => (s.pcMotion.frameStartGameMs = -1),
      (s: any) => (s.pcMotion.screenOffset = [0, Infinity]),
      (s: any) => (s.pcMotion.word = s.pcAid.currentAid = 0x28002000),
      (s: any) => (s.pcMotion.locomotionDirection = 8),
      (s: any) => (s.pcAttacks = []),
      (s: any) => s.pcAttacks[0].state.frames.pop(),
      (s: any) => (s.pcAttacks[0].state.frames[1].goal = 79),
      (s: any) => s.pcAttacks[0].operands.pop(),
      (s: any) => s.pcAttacks[0].operands.push(copy(s.pcAttacks[0].operands[0])),
      (s: any) => s.pcAttacks[0].operands[1].handle.low++,
      (s: any) => (s.pcAid.knockdown = copy(s.pcMotion.cell)),
    ]) {
      const bad = copy(raw)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('retained PC blockers are linked through both frame operands and the actual Reference census', () => {
  const f = fixture()
  try {
    const row = activePcAction(f),
      block = { id: 'blocker', handle: { low: 15, high: 7 } }
    row.state.frames[3].block = block.handle
    row.operands.push(block)
    f.packet.references.push(block)
    const raw = f.image()
    assert.equal(parse(raw).pcAttacks[0].operands.length, 3)
    for (const edit of [
      (s: any) => s.pcAttacks[0].operands.pop(),
      (s: any) => s.references.pop(),
      (s: any) => s.pcAttacks[0].state.frames[3].block.high++,
    ]) {
      const bad = copy(raw)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('an orphan death lane cannot bypass the complete native payload census', () => {
  const f = fixture()
  try {
    f.cell('death', 'pc')
    assert.throws(() => parse(f.image()), /native scheduler cell has no payload/)
  } finally {
    f.owner.dispose()
  }
})
test('native checkpoint preserves NPC experience pools and rejects missing state foreign owners and obsolete layouts', () => {
  const f = fixture()
  f.packet.npcExperience.actors = [{ id: 'npc', experiencePool: 151 }]
  const image = f.image(),
    saved = parse(image)
  assert.deepEqual(copy(saved.npcExperience), image.npcExperience)
  assert.equal(Object.isFrozen(saved.npcExperience.actors[0]), true)
  for (const change of [
    (p: any) => delete p.npcExperience,
    (p: any) => (p.npcExperience.actors[0].id = 'pc'),
    (p: any) => (p.npcExperience.actors[0].id = 'foreign'),
    (p: any) => p.npcExperience.actors.push(copy(p.npcExperience.actors[0])),
    (p: any) => (p.npcExperience.actors[0].experiencePool = 0x80000000),
    (p: any) => (p.npcExperience.actors[0].extra = true),
    (p: any) => {
      p.version = 5
      p.profile = 'original-native-combat-checkpoint-v5'
      delete p.npcExperience
    },
  ]) {
    const bad = copy(image)
    change(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native checkpoint preserves ordered NPC hit memory and rejects unknown owners targets and obsolete layouts', () => {
  const f = fixture()
  f.packet.npcImpactMemory.actors[0] = { id: 'npc', lastAttackerId: 'pc', hostileIds: ['pc', null, 'pc', 'npc'] }
  const image = f.image(),
    saved = parse(image)
  assert.deepEqual(copy(saved.npcImpactMemory), image.npcImpactMemory)
  assert.equal(Object.isFrozen(saved.npcImpactMemory.actors[0].hostileIds), true)
  for (const change of [
    (p: any) => (p.npcImpactMemory.actors[0].id = 'pc'),
    (p: any) => (p.npcImpactMemory.actors[0].id = 'foreign'),
    (p: any) => (p.npcImpactMemory.actors[0].lastAttackerId = 'foreign'),
    (p: any) => p.npcImpactMemory.actors[0].hostileIds.push('foreign'),
    (p: any) => p.npcImpactMemory.actors.push(copy(p.npcImpactMemory.actors[0])),
    (p: any) => delete p.npcImpactMemory,
    (p: any) => {
      p.version = 3
      p.profile = 'original-native-combat-checkpoint-v3'
      delete p.npcImpactMemory
    },
  ]) {
    const bad = copy(image)
    change(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native checkpoint preserves NPC combat focus and flee state only for saved nonplayer references', () => {
  const f = fixture()
  f.packet.npcReactions.actors = [{ id: 'npc', critterFlags: 0x4010, combatFocusId: 'pc', fleeingFromId: 'npc' }]
  const image = f.image(),
    saved = parse(image)
  assert.deepEqual(copy(saved.npcReactions), image.npcReactions)
  assert.equal(Object.isFrozen(saved.npcReactions.actors[0]), true)
  // Semantic enrollment and mutually exclusive native modes are checked by
  // World restore; this DATA codec checks reference identity and shape.
  for (const change of [
    (p: any) => (p.npcReactions.actors[0].id = 'pc'),
    (p: any) => (p.npcReactions.actors[0].id = 'foreign'),
    (p: any) => (p.npcReactions.actors[0].combatFocusId = 'foreign'),
    (p: any) => (p.npcReactions.actors[0].fleeingFromId = 'foreign'),
    (p: any) => p.npcReactions.actors.push(copy(p.npcReactions.actors[0])),
    (p: any) => (p.npcReactions.actors[0].critterFlags = -1),
    (p: any) => (p.npcReactions.actors[0].extra = true),
    (p: any) => delete p.npcReactions,
    (p: any) => {
      p.version = 4
      p.profile = 'original-native-combat-checkpoint-v4'
      delete p.npcReactions
    },
  ]) {
    const bad = copy(image)
    change(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native checkpoint preserves a self-recipient projectile independently of its original Attack target', () => {
  const f = fixture()
  attack(f)
  projectile(f, false, true)
  const saved = parse(f.image()),
    p = saved.projectiles[0]
  assert.equal(saved.attack.goal.targetId, 'pc')
  assert.deepEqual(copy(saved.attack.goal.state.frames[0].target), pc)
  for (const data of [p.initialData, p.initialState.data, p.state.data])
    for (const k of [4, 8, 10]) assert.equal(data.knownWords[k], npc.low)
  assert.equal(p.notifications[1].currentHandle.low, npc.low)
  assert.equal(p.notifications[3].currentHandle.low, npc.low)
  assert.equal(Object.isFrozen(p.initialData.knownWords), true)
  f.owner.dispose()
})
test('native checkpoint retains a separate NPC projectile recipient after the Attack has ended', () => {
  const f = fixture()
  projectile(f)
  const target = { low: 14, high: 7 },
    original = f.image(),
    p = original.projectiles[0]
  original.references.push({ id: 'declared-npc-target', handle: target })
  for (const data of [p.initialData, p.initialState.data, p.state.data])
    for (const k of [4, 8]) data.knownWords[k] = target.low
  p.notifications[1].currentHandle = target
  p.notifications[3].currentHandle = target
  const saved = parse(original)
  assert.equal(saved.attack.goal, null)
  assert.equal(saved.projectiles[0].initialData.knownWords[4], target.low)
  assert.equal(saved.references.find((row: any) => row.id === 'declared-npc-target').handle.low, target.low)
  // The structural codec grants no live target role; World restore separately
  // authenticates the actual declared Source actor, rather than this string.
  for (const change of [
    (v: any) => v.references.pop(),
    (v: any) => (v.projectiles[0].notifications[3].currentHandle = pc),
    (v: any) => (v.projectiles[0].state.data.knownWords[4] = pc.low),
  ]) {
    const bad = copy(original)
    change(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native projectile checkpoint rejects lost retarget provenance changed recipients and notification aliases', () => {
  const f = fixture()
  attack(f)
  projectile(f, false, true)
  const original = f.image()
  for (const edit of [
    (p: any) => (p.projectileBodies.bodies[0].flagsCombat &= ~8),
    (p: any) => (p.projectiles[0].state.data.knownWords[4] = pc.low),
    (p: any) => (p.projectiles[0].initialState.data.knownWords[8] = pc.low),
    (p: any) => (p.projectiles[0].initialData.knownWords[10] = pc.low),
    (p: any) => (p.projectiles[0].notifications[1].currentHandle = pc),
    (p: any) => (p.projectiles[0].notifications[3].currentHandle = pc),
    (p: any) => {
      p.references.push({ id: 'foreign', handle: { low: 14, high: 7 } })
      for (const data of [
        p.projectiles[0].initialData,
        p.projectiles[0].initialState.data,
        p.projectiles[0].state.data,
      ])
        for (const k of [4, 8]) data.knownWords[k] = 14
    },
  ]) {
    const bad = copy(original)
    edit(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native checkpoint JSON roundtrip is detached deeply frozen and retains sparse known words', () => {
  const f = fixture()
  attack(f)
  projectile(f)
  const data = api.initializeOriginalActorGoalData(pc, 2),
    state = api.createOriginalFidgetGoalRun('pc', data, 0, 123)
  f.packet.fidgets = [
    { cell: f.cell('fidget', 'pc', 123), state, initialData: data, notifications: notify(pc), initialDueNative: 5 },
  ]
  const original = f.image(),
    saved = parse(original)
  assert.equal(JSON.stringify(saved), JSON.stringify(original))
  assert.equal(saved === original, false)
  assert.equal(Object.isFrozen(saved.projectiles[0].state.data.knownWords), true)
  original.projectiles[0].state.data.knownWords[12] = 999
  assert.equal(saved.projectiles[0].state.data.knownWords[12], 103)
  assert.equal(saved.projectiles[0].initialData.knownWords[12], 99)
  assert.equal(Object.hasOwn(saved.projectiles[0].state.data.knownWords, '1'), false)
  assert.equal(Object.hasOwn(saved.attack.goal.cell, 'key'), false)
  assert.equal(
    saved.attack.goal.state.frames[0].targetTile.low,
    0xfffffffe,
    'coordinate is not interpreted as an object handle',
  )
  f.owner.dispose()
})
test('native checkpoint keeps a retired projectile body without reviving a scheduler allocation', () => {
  const f = fixture()
  projectile(f, true)
  const saved = parse(f.image())
  assert.equal(saved.scheduler.cells.length, 0)
  assert.equal(saved.projectiles[0].cell, null)
  assert.equal(saved.projectileBodies.bodies[0].baseFlags.includes('Destroyed'), true)
  const bad = copy(saved)
  bad.projectileBodies.bodies[0].baseFlags = ['Dynamic']
  assert.throws(() => parse(bad), /Destroyed/)
  f.owner.dispose()
})

test('native PC combat frames retain exact fidget identity while ordinary standing and obsolete images remain strict', () => {
  const f = fixture(),
    data = api.initializeOriginalActorGoalData(pc, 2),
    state = api.createOriginalFidgetGoalRun('pc', data, 0, 123),
    cell = f.cell('fidget', 'pc', 123)
  f.packet.fidgets = [{ cell, state, initialData: data, notifications: notify(pc), initialDueNative: 5 }]
  f.packet.pcAid = {
    prone: false,
    currentAid: 0x28006001,
    revision: 7,
    fidget: cell,
    stun: null,
    strike: null,
    knockdown: null,
  }
  const saved = parse(f.image())
  assert.deepEqual(copy(saved.pcAid), f.packet.pcAid)
  assert.equal(Object.isFrozen(saved.pcAid.fidget), true)
  for (const edit of [
    (p: any) => (p.pcAid.fidget = null),
    (p: any) => p.pcAid.fidget.generation++,
    (p: any) => (p.pcAid.currentAid ^= 1),
    (p: any) => (p.pcAid.currentAid ^= 0x1000000),
    (p: any) => (p.pcAid.revision = -1),
    (p: any) => (p.version = 2),
  ]) {
    const bad = copy(saved)
    edit(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native checkpoint rejects orphan duplicate and mismatched scheduler payloads', () => {
  const f = fixture()
  attack(f)
  const original = f.image()
  for (const change of [
    (p: any) => p.attack.goal.cell.generation++,
    (p: any) => p.attack.goal.state.frameIntervalMs++,
    (p: any) => (p.attack.goal = null),
    (p: any) => (p.attack.goal.cell.subject = 'pc'),
    (p: any) => p.attack.goal.state.dueNative++,
  ]) {
    const p = copy(original)
    change(p)
    assert.throws(() => parse(p))
  }
  f.owner.dispose()
})
test('native checkpoint preserves selected callback continuation and rejects lost process links', () => {
  const f = fixture()
  attack(f)
  const plan = f.owner.begin()
  plan.advanceClock(10, false)
  plan.beginPump()
  const due = plan.peekDue()
  plan.takeDue(due.eventId)
  const tx = plan.seal()
  tx.apply()
  tx.publish()
  f.packet.attack.goal.state = {
    ...f.packet.attack.goal.state,
    process: {
      phase: 'control',
      origin: 'event',
      callbacks: 1,
      animationMs: 80,
      eventMs: 5,
      scheduleBase: 'previous-event',
      control: 0x74000013,
      delay: 0,
      yielding: false,
      cleanupIndex: -1,
      reverseChecked: false,
    },
  }
  const saved = parse(f.image())
  assert.equal(saved.scheduler.phase, 'pumping')
  assert.equal(saved.scheduler.inFlight.eventId, due.eventId)
  assert.equal(saved.attack.goal.state.process.control, 0x74000013)
  const bad = copy(saved)
  bad.attack.goal.state.process = null
  assert.throws(() => parse(bad), /continuation/)
  f.owner.dispose()
  const stale = copy(saved)
  stale.attack.goal.state.process.eventMs++
  assert.throws(() => parse(stale), /event time/)
})
test('native checkpoint rejects object alias conflicts missing operands and body recipe corruption', () => {
  const f = fixture()
  attack(f)
  projectile(f)
  const original = f.image()
  for (const change of [
    (p: any) => p.references.push({ id: 'other', handle: npc }),
    (p: any) => p.references.push({ id: 'pc', handle: { low: 99, high: 7 } }),
    (p: any) => (p.attack.goal.state.frames[0].target.low = 99),
    (p: any) => (p.projectileBodies.bodies[0].declaration.prototypeId = 5028),
    (p: any) => (p.projectileBodies.bodies = []),
  ]) {
    const p = copy(original)
    change(p)
    assert.throws(() => parse(p))
  }
  f.owner.dispose()
})
test('native checkpoint damage state preserves effect identity and requires its own catalog cell', () => {
  const f = fixture(),
    state = api.createOriginalDamageAnimationGoal('pc', pc, 0, 0xe0080016, 0, -1, 0, 76)
  f.packet.damage = [{ cell: f.cell('damage', 'pc', 76), state, effectId: 'effect-one', notifications: notify(pc) }]
  const saved = parse(f.image())
  assert.equal(saved.damage[0].state.data.soundHandle, -1)
  const bad = copy(saved)
  bad.damageCatalogIdentity = null
  assert.throws(() => parse(bad), /catalog/)
  f.owner.dispose()
})
test('native checkpoint refuses executable or malformed DATA without dispatching suppliers', () => {
  const f = fixture(),
    original = f.image()
  let touches = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        touches++
        throw Error('get')
      },
      ownKeys() {
        touches++
        throw Error('keys')
      },
      getPrototypeOf() {
        touches++
        throw Error('prototype')
      },
    },
  )
  assert.throws(() => parse(proxy))
  const getter = copy(original)
  Object.defineProperty(getter, 'attack', {
    enumerable: true,
    get() {
      touches++
      throw Error('accessor')
    },
  })
  assert.throws(() => parse(getter))
  const toJSON = copy(original)
  toJSON.toJSON = () => {
    touches++
    return original
  }
  assert.throws(() => parse(toJSON))
  assert.equal(touches, 0)
  for (const change of [
    (p: any) => (p.extra = 0),
    (p: any) => (p.actorWords.screenOffset[0] = NaN),
    (p: any) => delete p.references[0],
    (p: any) => p.combat.musicChannels.push(0),
    (p: any) => (p.actorWords.location[Symbol('extra')] = 1),
    (p: any) => (p.actorWords.revision = Infinity),
  ]) {
    const p = copy(original)
    change(p)
    assert.throws(() => parse(p))
  }
  f.owner.dispose()
})
test('native checkpoint never zero fills unknown DATA or notification padding', () => {
  const f = fixture()
  projectile(f)
  const original = f.image()
  for (const change of [
    (p: any) => (p.projectiles[0].state.data.knownWords[1] = 0),
    (p: any) => delete p.projectiles[0].state.data.knownWords[16],
    (p: any) => (p.projectiles[0].notifications[0].knownBytes[39] = 0),
    (p: any) => (p.projectiles[0].state.data.nativeByteLength = 375),
  ]) {
    const p = copy(original)
    change(p)
    assert.throws(() => parse(p))
  }
  f.owner.dispose()
})
test('projectile body image permits reserved timeline identity gaps and still rejects duplicate recipes', () => {
  const f = fixture()
  projectile(f)
  const image = f.image().projectileBodies
  image.bodies[0].declaration.sequence = 2
  image.bodies[0].declaration.id = 'authority:projectile:2'
  image.nextSequence = 3
  image.identityFloor = 3
  const saved = api.readOriginalProjectileBodiesCheckpoint(image)
  assert.equal(saved.bodies[0].declaration.sequence, 2)
  assert.equal(Object.isFrozen(saved.bodies[0].declaration), true)
  const bad = copy(saved)
  bad.bodies.push(copy(bad.bodies[0]))
  assert.throws(() => api.readOriginalProjectileBodiesCheckpoint(bad), /recipe/)
  f.owner.dispose()
})
test('projectile identity reservations require a bounded integer floor above the logical allocator', () => {
  const f = fixture()
  projectile(f)
  const image = f.image().projectileBodies
  for (const value of [undefined, 0, 1, 1.5, 4098, NaN, Infinity, '2']) {
    const bad = copy(image)
    if (value === undefined) delete bad.identityFloor
    else bad.identityFloor = value
    assert.throws(() => api.readOriginalProjectileBodiesCheckpoint(bad))
  }
  image.identityFloor = 4097
  const saved = api.readOriginalProjectileBodiesCheckpoint(image)
  assert.equal(saved.nextSequence, 2)
  assert.equal(saved.identityFloor, 4097)
  f.owner.dispose()
})
export type {}

function portal(f: ReturnType<typeof fixture>, retired = false, aid = 0x30000400) {
  const self = { low: 14, high: 7 },
    sourceFrame = {
      ...api.createOriginalAttackRequestFrame(api.initializeOriginalActorGoalData(npc, 18)),
      goal: 12,
      block: self,
    },
    data = api.initializeOriginalPortalGoalFromFrame(self, 70, sourceFrame, aid),
    state = api.createOriginalAttackGoalRun('door', api.createOriginalAttackRequestFrame(data), 0, 0)
  f.packet.references.push({ id: 'door', handle: self })
  f.packet.portals.push({
    id: 'door',
    originalAid: aid,
    currentAid: (aid | (1 << 14)) >>> 0,
    setFlags: aid & 0x400 ? 0x430 : 0x420,
    clearFlags: 0,
    renderClearMask: 0x08000000,
    revision: 1,
    cells: retired
      ? []
      : [
          {
            cell: f.cell('portal', 'door'),
            state,
            initialData: data,
            notifications: [self, zero, self, zero, npc].map(currentHandle => ({ ...notify(self)[0], currentHandle })),
            activeGoals: 1,
          },
        ],
  })
}
test('native Portal checkpoint preserves copied source operands frame state and an independent shared scheduler cell', () => {
  const f = fixture()
  portal(f)
  const image = f.image(),
    saved = parse(image),
    p = saved.portals[0],
    c = p.cells[0]
  assert.equal(JSON.stringify(p), JSON.stringify(image.portals[0]))
  assert.equal((p.currentAid >>> 14) & 31, 1)
  assert.equal(c.initialData.knownWords[10], npc.low)
  assert.equal(c.initialData.knownWords[6], 14)
  assert.equal(Object.isFrozen(c.state.frames[0].nativeWords), true)
  assert.equal(Object.hasOwn(c.initialData.knownWords, '1'), false)
  f.owner.dispose()
})
test('native Window checkpoint preserves exact source identity and only zero/one frames with flag420', () => {
  for (const retired of [false, true]) {
    const f = fixture()
    portal(f, retired, 0x30001800)
    const image = f.image(),
      saved = parse(image)
    assert.equal(saved.portals[0].currentAid, 0x30005800)
    assert.equal(saved.portals[0].setFlags, 0x420)
    assert.equal(saved.portals[0].cells.length, retired ? 0 : 1)
    for (const edit of [
      (p: any) => (p.portals[0].currentAid |= 2 << 14),
      (p: any) => (p.portals[0].originalAid |= 2 << 14),
      (p: any) => (p.portals[0].setFlags |= 0x10),
      (p: any) => (p.portals[0].clearFlags |= 0x10),
      (p: any) => (p.portals[0].currentAid ^= 0x400),
    ]) {
      const bad = copy(image)
      edit(bad)
      assert.throws(() => parse(bad), /Window|artwork/)
    }
    f.owner.dispose()
  }
})
test('native Portal checkpoint rejects missing payload source-family flags notification and parent-reference corruption', () => {
  const f = fixture()
  portal(f)
  const original = f.image()
  parse(original)
  for (const edit of [
    (p: any) => delete p.portals,
    (p: any) => (p.portals = []),
    (p: any) => p.portals.push(copy(p.portals[0])),
    (p: any) => (p.portals[0].currentAid ^= 1),
    (p: any) => (p.portals[0].setFlags |= 0x1000),
    (p: any) => (p.portals[0].clearFlags = 0x20),
    (p: any) => (p.portals[0].renderClearMask = 1),
    (p: any) => p.portals[0].cells[0].cell.generation++,
    (p: any) => (p.portals[0].cells[0].activeGoals = 0),
    (p: any) => (p.portals[0].cells[0].state.frames[0].goal = 18),
    (p: any) => (p.portals[0].cells[0].initialData.knownWords[10] = pc.low),
    (p: any) => (p.portals[0].cells[0].notifications[4].currentHandle = pc),
    (p: any) => (p.portals[0].cells[0].initialData.knownWords[1] = 0),
    (p: any) => p.references.pop(),
  ]) {
    const bad = copy(original)
    edit(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('retired native Portal checkpoint retains final closed artwork and flags without resurrecting an animation', () => {
  const f = fixture()
  portal(f, true)
  const row = f.packet.portals[0]
  row.currentAid = row.originalAid
  row.setFlags = 0
  row.clearFlags = 0x430
  const saved = parse(f.image())
  assert.equal(saved.portals[0].cells.length, 0)
  assert.equal(saved.scheduler.cells.length, 0)
  const bad = copy(saved)
  bad.portals[0].activeGoals = 1
  assert.throws(() => parse(bad))
  f.owner.dispose()
})

test('native movement checkpoint retains written frame78 independently of animation words and rejects missing turn direction', () => {
  const f = fixture(),
    frame = {
      goal: 7,
      self: npc,
      target: zero,
      block: null,
      scratch: null,
      parent: null,
      word: 0,
      previousWord: 0,
      rangeData: 21,
      hitLocation: 0,
      soundId: -1,
      targetTile: { low: 10, high: 20 },
      turnDirection: 3,
    },
    state = copy(api.createOriginalAttackGoalRun('npc', frame, 0, 0))
  state.frames.push({ ...copy(frame), goal: 53, animationAid: 0x2a002000 })
  f.packet.attack = {
    revision: 1,
    activeGoals: 2,
    goal: {
      cell: f.cell('attack', 'npc'),
      state,
      targetId: null,
      operands: [{ id: 'npc', handle: npc }],
      pendingInitial: false,
      goalFlags: 0,
    },
  }
  const original = f.image(),
    saved = parse(original)
  assert.equal(saved.attack.goal.state.frames[1].turnDirection, 3)
  assert.equal(saved.attack.goal.state.frames[1].animationAid, 0x2a002000)
  assert.deepEqual(copy(saved.attack.goal.state.frames[0].targetTile), { low: 10, high: 20 })
  for (const edit of [
    (p: any) => delete p.attack.goal.state.frames[1].turnDirection,
    (p: any) => (p.attack.goal.state.frames[1].turnDirection = 8),
    (p: any) => (p.attack.goal.state.frames[1].turnDirection = -1),
  ]) {
    const bad = copy(original)
    edit(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})

function pcAttack(f: ReturnType<typeof fixture>, targetId: 'defender' | null = 'defender') {
  const target = targetId === null ? zero : { low: 14, high: 7 },
    data = api.patchOriginalAttackGoalTarget(api.initializeOriginalActorGoalData(pc, 18), target)
  if (targetId !== null) {
    f.packet.references.push({ id: targetId, handle: target })
    f.packet.npcReactions.actors.push({ id: targetId, critterFlags: 0, combatFocusId: null, fleeingFromId: null })
  }
  const row = {
    cell: f.cell('attack', 'pc'),
    state: api.createOriginalAttackGoalRun('pc', api.createOriginalAttackRequestFrame(data), 0, 0),
    targetId,
    initialData: data,
    operands: [{ id: 'pc', handle: pc }, ...(targetId ? [{ id: targetId, handle: target }] : [])],
    notifications: [pc, target, zero, zero, zero].map(currentHandle => ({ ...notify(pc)[0], currentHandle })),
  }
  f.packet.pcAid.currentAid = 0x28002001
  f.packet.combat.pcCritterFlags = 0x40000
  f.packet.pcAttacks.push(row)
  return row
}
test('native20 preserves PC18 requests and PC19 strike words with independent player and defender identities', () => {
  for (const bound of [false, true])
    for (const targetId of ['defender', null] as const) {
      if (bound && targetId === null) continue
      const f = fixture()
      try {
        const row = pcAttack(f, targetId)
        if (bound) {
          row.state = { ...row.state, frames: [{ ...row.state.frames[0], goal: 19 }] }
          f.packet.pcAid.strike = copy(row.cell)
          f.packet.pcAid.currentAid = (0x28002001 | (20 << 6) | (3 << 14)) >>> 0
        }
        const raw = f.image(),
          saved = parse(raw)
        assert.deepEqual(copy(saved), raw)
        assert.equal(saved.pcAttacks[0].targetId, targetId)
        assert.equal(Object.isFrozen(saved.pcAttacks[0].notifications), true)
        assert.equal(saved.pcAid.strike?.subject ?? null, bound ? 'pc' : null)
        assert.equal(saved.attack.goal, null)
        assert.equal(saved.npcAttacks.length, 0)
      } finally {
        f.owner.dispose()
      }
    }
})
test('native20 rejects PC strike word allocation victim and Reference substitutions without granting item-use stacks', () => {
  const f = fixture()
  try {
    const row = pcAttack(f)
    row.state = { ...row.state, frames: [{ ...row.state.frames[0], goal: 19 }] }
    f.packet.pcAid.strike = copy(row.cell)
    f.packet.pcAid.currentAid = (0x28002001 | (20 << 6) | (3 << 14)) >>> 0
    const raw = f.image()
    parse(raw)
    for (const change of [
      (p: any) => delete p.pcAttacks,
      (p: any) => (p.pcAttacks = []),
      (p: any) => p.pcAttacks.push(copy(p.pcAttacks[0])),
      (p: any) => delete p.pcAid.strike,
      (p: any) => (p.pcAid.strike = null),
      (p: any) => p.pcAid.strike.generation++,
      (p: any) => (p.pcAid.fidget = copy(p.pcAid.strike)),
      (p: any) => (p.pcAid.currentAid ^= 1),
      (p: any) => (p.pcAttacks[0].targetId = null),
      (p: any) => (p.pcAttacks[0].targetId = 'pc'),
      (p: any) => (p.pcAttacks[0].targetId = 'npc'),
      (p: any) => (p.pcAttacks[0].targetId = 'absent'),
      (p: any) => (p.pcAttacks[0].state.actorId = 'npc'),
      (p: any) => (p.pcAttacks[0].state.frames[0].self = npc),
      (p: any) => (p.pcAttacks[0].state.frames[0].target = pc),
      (p: any) => (p.pcAttacks[0].state.frames[0].goal = 40),
      (p: any) => (p.pcAttacks[0].state.frames[0].goal = 18),
      (p: any) => (p.pcAttacks[0].initialData.knownWords[4] = pc.low),
      (p: any) => (p.pcAttacks[0].notifications[1].currentHandle = pc),
      (p: any) => p.pcAttacks[0].cell.generation++,
      (p: any) => (p.pcAttacks[0].initialData.knownWords[28] = 1),
      (p: any) => (p.pcAttacks[0].initialData.knownWords[6] = npc.low),
      (p: any) =>
        (p.pcAttacks[0].state.process = {
          phase: 'callback',
          origin: 'external',
          callbacks: 0,
          animationMs: 5,
          eventMs: 5,
          scheduleBase: 'current',
          control: 0,
          delay: 0,
          yielding: false,
          cleanupIndex: 0,
          reverseChecked: false,
        }),
      (p: any) => (p.npcReactions.actors = []),
      (p: any) => p.references.pop(),
      (p: any) => {
        p.version = 14
        p.profile = 'original-native-combat-checkpoint-v14'
      },
    ]) {
      const bad = copy(raw)
      change(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('native20 does not promote numeric knockdown/GetUp tables into PC or NPC saved attack authority', () => {
  const f = fixture()
  try {
    pcAttack(f)
    const image = f.image()
    parse(image)
    for (const goal of [62, 63]) {
      const bad = copy(image)
      bad.pcAttacks[0].state.frames[0].goal = goal
      assert.equal(api.readOriginalAttackGoalState(bad.pcAttacks[0].state).frames[0].goal, goal)
      assert.throws(() => parse(bad), /unsupported retained PC action stack/)
    }
  } finally {
    f.owner.dispose()
  }
  const g = fixture()
  try {
    defender(g)
    const image = g.image()
    parse(image)
    for (const goal of [62, 63]) {
      const bad = copy(image)
      bad.npcAttacks[0].state.frames[0].goal = goal
      assert.equal(api.readOriginalAttackGoalState(bad.npcAttacks[0].state).frames[0].goal, goal)
      assert.throws(() => parse(bad))
    }
  } finally {
    g.owner.dispose()
  }
})
test('native20 retains every PC cancellation phase through the pending post-interrupt event', () => {
  const f = fixture()
  try {
    const row = pcAttack(f),
      plan = f.owner.begin()
    plan.advanceClock(10, false)
    plan.beginPump()
    const due = plan.peekDue()
    plan.takeDue(due.eventId)
    const receipt = plan.seal()
    receipt.apply()
    receipt.publish()
    row.state = {
      ...row.state,
      frames: [{ ...row.state.frames[0], goal: 19 }],
      currentState: api.readOriginalAttackGoalTable(19).rows.findIndex((r: any) => r.callback === 0x429760),
    }
    const pending = knockdown(f)
    f.packet.pcAttacks = [row, pending]
    const phases: string[] = [],
      host = {
        guard: (body: () => unknown) => body(),
        validateActor: (id: string) => assert.equal(id, 'pc'),
        validate: (c: any) => assert.equal(c.state.frames[c.depth] === c.frame, true),
        recover: () => 1,
        repeatAttack: () => 0,
        cleanupRoot: () => 1,
        resetPathOnPop: () => {},
        goalRemoved: () => {},
        rawInterruptMode: () => 0,
        cancelAnimationEvents: () => {},
        freeSlot: () => {},
        afterInterrupt: () => {},
      }
    for (let i = 0; i < 16; i++) {
      const result = api.stepOriginalAttackGoalRun(row.state, 80, 'current', host)
      row.state = result.state
      if (result.status === 'ended') {
        assert.throws(() => parse(f.image()))
        break
      }
      if ((row.state.flags & 2) === 0 && row.state.active) continue
      const saved = parse(f.image())
      assert.equal(saved.scheduler.inFlight.eventId, due.eventId)
      assert.deepEqual(copy(saved.pcAttacks[0].initialData), copy(row.initialData))
      if (!row.state.frames.length) phases.push(row.state.process.phase)
      if (row.state.process?.phase === 'post-interrupt')
        for (const change of [
          (p: any) => (p.pcAttacks[0].state.process.reverseChecked = false),
          (p: any) => (p.pcAttacks[0].state.process.callbacks = 0),
          (p: any) => (p.pcAttacks[0].state.process.cleanupIndex = 0),
          (p: any) => (p.pcAttacks[0].state.process.origin = 'external'),
        ]) {
          const bad = copy(saved)
          change(bad)
          assert.throws(() => parse(bad))
        }
    }
    assert.deepEqual(phases, ['cancel-events', 'reverse-cleanup', 'finish', 'post-interrupt'])
  } finally {
    f.owner.dispose()
  }
})
function defender(f: ReturnType<typeof fixture>, targetId: 'npc' | 'pc' = 'npc') {
  const self = { low: 14, high: 7 },
    target = targetId === 'npc' ? npc : pc,
    data = api.patchOriginalAttackGoalTarget(api.initializeOriginalActorGoalData(self, 18), target),
    state = api.createOriginalAttackGoalRun('defender', api.createOriginalAttackRequestFrame(data), 0, 0, 0x41)
  f.packet.references.push({ id: 'defender', handle: self })
  f.packet.npcReactions.actors.push({ id: 'defender', critterFlags: 0, combatFocusId: targetId, fleeingFromId: null })
  f.packet.npcAttacks.push({
    cell: f.cell('attack', 'defender'),
    state,
    targetId,
    initialData: data,
    notifications: [self, target, zero, zero, zero].map(currentHandle => ({ ...notify(self)[0], currentHandle })),
    initialDueNative: 5,
  })
}
test('native20 preserves the explicit PC or primary-NPC victim independently of the defender actor and frame', () => {
  for (const targetId of ['pc', 'npc'] as const)
    for (const goal of [18, 19]) {
      const f = fixture()
      try {
        defender(f, targetId)
        const input = f.packet.npcAttacks[0]
        input.state = { ...input.state, frames: [{ ...input.state.frames[0], goal }] }
        const image = f.image(),
          saved = parse(image),
          row = saved.npcAttacks[0]
        assert.deepEqual(copy(saved), image)
        assert.equal(row.targetId, targetId)
        assert.deepEqual(copy(row.state.frames[0].target), targetId === 'pc' ? pc : npc)
        assert.equal(Object.isFrozen(row), true)
        assert.equal(Object.isFrozen(row.initialData.knownWords), true)
      } finally {
        f.owner.dispose()
      }
    }
})
test('native20 rejects missing unknown or mismatched victim identity before runtime Source restoration', () => {
  const f = fixture()
  try {
    defender(f, 'pc')
    const image = f.image()
    parse(image)
    for (const edit of [
      (p: any) => delete p.npcAttacks[0].targetId,
      (p: any) => (p.npcAttacks[0].targetId = 'foreign'),
      (p: any) => (p.npcAttacks[0].targetId = 'defender'),
      (p: any) => (p.npcAttacks[0].targetId = 'npc'),
      (p: any) => (p.npcAttacks[0].state.frames[0].target = npc),
      (p: any) => (p.npcAttacks[0].initialData.knownWords[4] = npc.low),
      (p: any) => (p.npcAttacks[0].notifications[1].currentHandle = npc),
      (p: any) => p.references.splice(1, 1),
      (p: any) => {
        p.version = 13
        p.profile = 'original-native-combat-checkpoint-v13'
      },
    ]) {
      const bad = copy(image)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('native checkpoint keeps attacker and independent defender attack cells distinct', () => {
  const f = fixture()
  attack(f)
  defender(f)
  const image = f.image(),
    saved = parse(image)
  assert.deepEqual(copy(saved.npcAttacks), image.npcAttacks)
  assert.equal(saved.attack.goal.state.actorId, 'npc')
  assert.equal(saved.npcAttacks[0].state.actorId, 'defender')
  assert.equal(saved.npcAttacks[0].state.flags, 0x41)
  assert.equal(saved.npcAttacks[0].state.frames[0].word, 0)
  assert.equal(Object.isFrozen(saved.npcAttacks[0].state.frames[0]), true)
  f.owner.dispose()
})
test('native defender attack DATA rejects unknown enrollment role swaps missing payload and stale scheduler identity', () => {
  const f = fixture()
  defender(f)
  const image = f.image()
  parse(image)
  for (const mutate of [
    (p: any) => (p.npcReactions.actors = []),
    (p: any) => (p.npcAttacks[0].state.actorId = 'pc'),
    (p: any) => (p.npcAttacks[0].state.frames[0].target = pc),
    (p: any) => p.npcAttacks[0].cell.generation++,
    (p: any) => p.npcAttacks[0].state.dueNative++,
    (p: any) => (p.npcAttacks = []),
    (p: any) => p.npcAttacks.push(copy(p.npcAttacks[0])),
    (p: any) => (p.npcAttacks[0].initialData.knownWords[4] = pc.low),
    (p: any) => (p.npcAttacks[0].notifications[0].currentHandle = npc),
  ]) {
    const bad = copy(image)
    mutate(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native defender continuation retains its exact selected event through the data roundtrip', () => {
  const f = fixture()
  defender(f)
  const plan = f.owner.begin()
  plan.advanceClock(10, false)
  plan.beginPump()
  const due = plan.peekDue()
  plan.takeDue(due.eventId)
  const receipt = plan.seal()
  receipt.apply()
  receipt.publish()
  f.packet.npcAttacks[0].state = {
    ...f.packet.npcAttacks[0].state,
    process: {
      phase: 'control',
      origin: 'event',
      callbacks: 1,
      animationMs: 80,
      eventMs: 5,
      scheduleBase: 'current',
      control: 2,
      delay: 0,
      yielding: false,
      cleanupIndex: 0,
      reverseChecked: false,
    },
  }
  const saved = parse(f.image())
  assert.equal(saved.scheduler.inFlight.eventId, due.eventId)
  assert.equal(saved.npcAttacks[0].state.process.control, 2)
  for (const mutate of [
    (p: any) => (p.npcAttacks[0].state.process = null),
    (p: any) => p.npcAttacks[0].state.process.eventMs++,
  ]) {
    const bad = copy(saved)
    mutate(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native defender replacement preserves Attack18 registration DATA with a live Attack19 root', () => {
  const f = fixture()
  defender(f)
  const row = f.packet.npcAttacks[0],
    initial = copy(row.initialData),
    notifications = copy(row.notifications)
  row.state = { ...row.state, frames: [{ ...row.state.frames[0], goal: 19 }] }
  const saved = parse(f.image()),
    restored = saved.npcAttacks[0]
  assert.equal(restored.state.frames[0].goal, 19)
  assert.equal(restored.initialData.goalType, 18)
  assert.deepEqual(copy(restored.initialData), initial)
  assert.deepEqual(copy(restored.notifications), notifications)
  assert.deepEqual(copy(restored.cell), row.cell)
  assert.deepEqual(copy(restored.state.frames[0].target), npc)
  for (const mutate of [
    (p: any) => (p.npcAttacks[0].state.frames[0].goal = 79),
    (p: any) => (p.npcAttacks[0].initialData.goalType = 19),
    (p: any) => (p.npcAttacks[0].initialData.knownWords[0x1c] = 0x80),
    (p: any) => (p.npcAttacks[0].state.flags = 0),
  ]) {
    const bad = copy(saved)
    mutate(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
function defenderCancellation() {
  const f = fixture()
  defender(f)
  const row = f.packet.npcAttacks[0],
    p = f.owner.begin()
  p.advanceClock(10, false)
  p.beginPump()
  const due = p.peekDue()
  p.takeDue(due.eventId)
  const receipt = p.seal()
  receipt.apply()
  receipt.publish()
  row.state = {
    ...row.state,
    frames: [{ ...row.state.frames[0], goal: 19 }],
    currentState: api.readOriginalAttackGoalTable(19).rows.findIndex((r: any) => r.callback === 0x429760),
  }
  const host = {
    guard: (body: () => unknown) => body(),
    validateActor: (id: string) => assert.equal(id, 'defender'),
    validate: (c: any) => assert.equal(c.state.frames[c.depth] === c.frame, true),
    recover: () => 1,
    repeatAttack: () => 0,
    cleanupRoot: () => 1,
    resetPathOnPop: () => {},
    goalRemoved: () => {},
    rawInterruptMode: () => 0,
    cancelAnimationEvents: () => {},
    freeSlot: () => {},
    afterInterrupt: () => {},
  }
  return {
    f,
    row,
    due,
    step: () => {
      const result = api.stepOriginalAttackGoalRun(row.state, 80, 'current', host)
      row.state = result.state
      return result
    },
  }
}
test('native defender empty cancellation and inactive post-interrupt roundtrip keep the original in-flight event and initial operands', () => {
  const { f, row, due, step } = defenderCancellation(),
    phases: string[] = []
  for (let i = 0; i < 16; i++) {
    const result = step()
    if (result.status === 'ended') {
      assert.throws(() => parse(f.image()))
      break
    }
    const saved = parse(f.image()),
      current = saved.npcAttacks[0]
    assert.equal(saved.scheduler.inFlight.eventId, due.eventId)
    assert.deepEqual(copy(current.initialData), copy(row.initialData))
    if (!current.state.frames.length) {
      phases.push(current.state.process.phase)
      assert.equal(current.state.process.eventMs, 5)
      assert.equal(current.state.process.origin, 'event')
      assert.equal(Object.isFrozen(current.state.frames), true)
    }
  }
  assert.deepEqual(phases, ['cancel-events', 'reverse-cleanup', 'finish', 'post-interrupt'])
  const done = f.owner.begin(),
    key = done.cells().find((c: any) => c.subject === 'defender').key
  done.finishEvent(key)
  done.release(key)
  done.finishPump()
  const receipt = done.seal()
  receipt.apply()
  receipt.publish()
  f.packet.npcAttacks = []
  const retired = parse(f.image())
  assert.equal(retired.scheduler.inFlight, null)
  assert.equal(retired.scheduler.cells.length, 0)
  assert.equal(retired.npcAttacks.length, 0)
  f.owner.dispose()
})
test('native defender empty-stack checkpoints reject lost event links invalid free state and original operand substitution', () => {
  const { f, row, step } = defenderCancellation()
  for (let i = 0; i < 16 && row.state.process?.phase !== 'post-interrupt'; i++) step()
  const image = f.image()
  parse(image)
  for (const mutate of [
    (p: any) => (p.npcAttacks[0].state.flags = 1),
    (p: any) => (p.npcAttacks[0].state.process.reverseChecked = false),
    (p: any) => (p.npcAttacks[0].state.process.callbacks = 0),
    (p: any) => p.npcAttacks[0].state.process.eventMs++,
    (p: any) => (p.npcAttacks[0].state.process = null),
    (p: any) => (p.npcAttacks[0].state.process.phase = 'callback'),
    (p: any) => {
      p.npcAttacks[0].initialData.knownWords[4] = pc.low
      p.npcAttacks[0].initialData.knownWords[5] = pc.high
      p.npcAttacks[0].notifications[1].currentHandle = pc
    },
    (p: any) => {
      p.npcAttacks[0].initialData.knownWords[4] = 0
      p.npcAttacks[0].initialData.knownWords[5] = 0
      p.npcAttacks[0].notifications[1].currentHandle = zero
    },
    (p: any) => p.npcAttacks[0].cell.generation++,
  ]) {
    const bad = copy(image)
    mutate(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})
test('native version9 retains defender census and refuses obsolete native7 data', () => {
  const f = fixture(),
    image = f.image()
  parse(image)
  const missing = copy(image)
  delete missing.npcAttacks
  assert.throws(() => parse(missing), /missing field/)
  const old = copy(image)
  old.version = 7
  old.profile = 'original-native-combat-checkpoint-v7'
  assert.throws(() => parse(old), /version/)
  f.owner.dispose()
})

test('native frame copied DWORD metadata roundtrips without filling unknown padding and rejects out-of-range words', () => {
  const f = fixture()
  attack(f)
  const image = f.image(),
    frame = image.attack.goal.state.frames[0]
  frame.nativeWords = { 16: 0xffffffff, 17: 0x12345678, 36: 0, 43: 0xabcdef01 }
  const result = parse(image)
  assert.deepEqual(copy(result.attack.goal.state.frames[0].nativeWords), frame.nativeWords)
  assert.equal(Object.hasOwn(result.attack.goal.state.frames[0].nativeWords, 19), false)
  for (const [key, value] of [
    [44, 1],
    [17, -1],
    [19, 1.25],
  ] as const) {
    const bad = copy(image)
    bad.attack.goal.state.frames[0].nativeWords[key] = value
    assert.throws(
      () => parse(bad),
      (error: any) => error?.code === 'INVALID_ORIGINAL_NATIVE_COMBAT_CHECKPOINT',
    )
  }
  f.owner.dispose()
})

test('native NPC damage animation retains its independent actor slot and rejects donor actor substitution', () => {
  const f = fixture()
  defender(f)
  const self = f.packet.npcAttacks[0].state.frames[0].self,
    state = api.createOriginalDamageAnimationGoal('defender', self, 0, 0xe0080016, 0, -1, 0, 76)
  f.packet.damage = [
    { cell: f.cell('damage', 'defender', 76), state, effectId: 'defender-effect', notifications: notify(self) },
  ]
  const image = f.image(),
    saved = parse(image)
  assert.equal(saved.damage[0].state.actorId, 'defender')
  assert.equal(saved.damage[0].cell.subject, 'defender')
  assert.notEqual(saved.damage[0].cell.slot, saved.npcAttacks[0].cell.slot)
  for (const mutate of [
    (p: any) => (p.damage[0].state.data.self = pc),
    (p: any) => (p.damage[0].state.actorId = 'npc'),
    (p: any) => (p.npcReactions.actors = []),
  ]) {
    const bad = copy(image)
    mutate(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})

test('native defender retirement registers fidget in the real first-free generation with an independent pending event', () => {
  const { f, row, step } = defenderCancellation()
  for (let i = 0; i < 16 && row.state.process?.phase !== 'post-interrupt'; i++) step()
  const before = f.image(),
    plan = f.owner.begin(),
    old = plan.cells().find((c: any) => c.subject === 'defender'),
    inherited = plan.readScratch(old.key).frameIntervalMs
  plan.finishEvent(old.key)
  plan.release(old.key)
  const key = plan.allocate('fidget', 'defender'),
    cell = plan.cell(key),
    data = api.initializeOriginalActorGoalData(row.initialData.self, 2),
    state = api.createOriginalFidgetGoalRun('defender', data, plan.view().clockNative, inherited)
  assert.equal(cell.slot, old.slot)
  assert.equal(cell.generation, old.generation + 1)
  assert.notEqual(cell.allocationSerial, old.allocationSerial)
  plan.schedule(key, state.dueNative)
  assert.equal(plan.view().inFlight, null)
  assert.equal(plan.view().pending.length, 1)
  assert.equal(plan.view().main.length, 0)
  const receipt = plan.seal()
  receipt.apply()
  f.packet.npcAttacks = []
  f.packet.fidgets = [
    {
      cell: {
        slot: cell.slot,
        generation: cell.generation,
        allocationSerial: cell.allocationSerial,
        lane: 'fidget',
        subject: 'defender',
      },
      state,
      initialData: data,
      notifications: notify(data.self),
      initialDueNative: 85,
    },
  ]
  const candidate = copy(f.packet)
  candidate.scheduler = copy(receipt.view)
  const saved = parse(candidate)
  assert.equal(saved.fidgets[0].state.actorId, 'defender')
  assert.equal(saved.fidgets[0].state.dueNative, 85)
  assert.equal(saved.scheduler.pending[0].generation, cell.generation)
  assert.equal(Object.isFrozen(saved.fidgets[0].initialData), true)
  receipt.preflightRollback()
  receipt.rollback()
  receipt.discard()
  f.packet.fidgets = []
  f.packet.npcAttacks = [row]
  assert.deepEqual(f.image(), before)
  f.owner.dispose()
})

test('native defender fidget checkpoints reject foreign enrollment operands notifications PC frame claims and stale events', () => {
  const f = fixture(),
    self = { low: 14, high: 7 },
    data = api.initializeOriginalActorGoalData(self, 2),
    state = api.createOriginalFidgetGoalRun('defender', data, 0, 77),
    cell = f.cell('fidget', 'defender', 77)
  f.packet.references.push({ id: 'defender', handle: self })
  f.packet.npcReactions.actors.push({
    id: 'defender',
    critterFlags: 0x40000,
    combatFocusId: 'npc',
    fleeingFromId: null,
  })
  f.packet.fidgets = [{ cell, state, initialData: data, notifications: notify(self), initialDueNative: 5 }]
  const image = f.image()
  assert.deepEqual(copy(parse(image).fidgets), image.fidgets)
  for (const mutate of [
    (p: any) => (p.npcReactions.actors = []),
    (p: any) => (p.fidgets[0].state.actorId = 'npc'),
    (p: any) => (p.fidgets[0].state.data.self = pc),
    (p: any) => (p.fidgets[0].notifications[0].currentHandle = pc),
    (p: any) => (p.fidgets[0].initialData.knownWords[4] = npc.low),
    (p: any) => (p.fidgets[0].state.data.knownWords[6] = npc.low),
    (p: any) => p.fidgets[0].cell.generation++,
    (p: any) => p.fidgets[0].state.dueNative++,
    (p: any) => {
      p.pcAid.currentAid = 0x28006001
      p.pcAid.fidget = copy(p.fidgets[0].cell)
    },
    (p: any) => p.fidgets.push(copy(p.fidgets[0])),
  ]) {
    const bad = copy(image)
    mutate(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})

test('native Portal checkpoint retains separate common cells sharing one canonical door and rejects cell aliasing', () => {
  const f = fixture()
  portal(f)
  const row = f.packet.portals[0],
    second = copy(row.cells[0])
  second.cell = f.cell('portal', 'door')
  row.cells.push(second)
  const original = f.image(),
    saved = parse(original)
  assert.equal(saved.portals.length, 1)
  assert.equal(saved.portals[0].cells.length, 2)
  assert.notEqual(saved.portals[0].cells[0].cell.slot, saved.portals[0].cells[1].cell.slot)
  assert.equal(saved.portals[0].currentAid, row.currentAid)
  for (const change of [
    (p: any) => p.portals[0].cells.push(copy(p.portals[0].cells[0])),
    (p: any) => p.portals[0].cells.pop(),
    (p: any) => p.portals[0].cells[1].cell.generation++,
    (p: any) => (p.portals[0].cells[1].state.actorId = 'npc'),
    (p: any) => {
      p.version = 8
      p.profile = 'original-native-combat-checkpoint-v8'
    },
  ]) {
    const bad = copy(original)
    change(bad)
    assert.throws(() => parse(bad))
  }
  f.owner.dispose()
})

test('Portal empty cancellation tails preserve their selected cell and zero goal contribution until physical release', () => {
  const f = fixture()
  portal(f)
  const row = f.packet.portals[0].cells[0],
    p = f.owner.begin()
  p.advanceClock(10, false)
  p.beginPump()
  const due = p.peekDue()
  p.takeDue(due.eventId)
  const receipt = p.seal()
  receipt.apply()
  receipt.publish()
  row.state = { ...row.state, currentState: 3 }
  const phases: string[] = []
  const host = {
    guard: (body: () => unknown) => body(),
    validateActor: (id: string) => assert.equal(id, 'door'),
    validate: () => {},
    recover: () => 1,
    shouldPortalAutoClose: () => 0,
    cleanupPortalOpening: () => 1,
    resetPathOnPop: () => {},
    goalRemoved: () => {
      row.activeGoals--
    },
    rawInterruptMode: () => 0,
    cancelAnimationEvents: () => {},
    freeSlot: () => {},
    afterInterrupt: () => {},
  }
  for (let i = 0; i < 16; i++) {
    const result = api.stepOriginalAttackGoalRun(row.state, 80, 'current', host)
    row.state = result.state
    if (result.status === 'ended') break
    const saved = parse(f.image()),
      cell = saved.portals[0].cells[0]
    if (!cell.state.frames.length) {
      assert.equal(cell.activeGoals, 0)
      assert.equal(saved.scheduler.inFlight.eventId, due.eventId)
      phases.push(cell.state.process.phase)
    }
  }
  assert.deepEqual(phases, ['cancel-events', 'reverse-cleanup', 'finish', 'post-interrupt'])
  const done = f.owner.begin(),
    key = done.cells()[0].key
  done.finishEvent(key)
  done.release(key)
  done.finishPump()
  const tx = done.seal()
  tx.apply()
  tx.publish()
  f.packet.portals[0].cells = []
  const retired = parse(f.image())
  assert.equal(retired.portals[0].cells.length, 0)
  assert.equal(retired.scheduler.cells.length, 0)
  f.owner.dispose()
})

test('primary self-damage retains its own effect slot and Reference without inventing a reaction actor', () => {
  const f = fixture()
  try {
    attack(f)
    const state = api.createOriginalDamageAnimationGoal('npc', npc, 0, 0xe0080016, 0, -1, 0, 76)
    f.packet.damage = [
      { cell: f.cell('damage', 'npc', 76), state, effectId: 'self-effect', notifications: notify(npc) },
    ]
    const image = f.image(),
      saved = parse(image)
    assert.equal(saved.npcReactions.actors.length, 0)
    assert.equal(saved.damage[0].state.actorId, 'npc')
    assert.notEqual(saved.damage[0].cell.slot, saved.attack.goal.cell.slot)
    for (const mutate of [
      (p: any) => (p.damage[0].state.data.self = pc),
      (p: any) => (p.damage[0].cell.subject = 'pc'),
      (p: any) => (p.damage[0].state.actorId = 'foreign'),
    ]) {
      const bad = copy(image)
      mutate(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})

function stun(f: ReturnType<typeof fixture>, bound = true) {
  const data = api.patchOriginalStunGoalCycles(api.initializeOriginalActorGoalData(pc, 57), 6),
    cell = f.cell('stun', 'pc', 166),
    state = { ...api.createOriginalStunGoalRun('pc', data, 0, 166), cycles: 4, flags: bound ? 17 : 1 }
  f.packet.stuns = [{ cell, state, initialData: data, notifications: notify(pc), initialDueNative: 5 }]
  f.packet.combat = { ...f.packet.combat, pcCritterFlags: 0x40020 }
  if (bound)
    f.packet.pcAid = {
      prone: false,
      currentAid: (0x280005c1 | (3 << 11) | (5 << 14)) >>> 0,
      revision: 8,
      fidget: null,
      stun: cell,
      strike: null,
      knockdown: null,
    }
  return { cell, state, data }
}
test('v10 stun checkpoint retains cycles exact PC animation provenance notifications and original initializer', () => {
  const f = fixture()
  try {
    stun(f)
    const raw = f.image(),
      saved = parse(raw)
    assert.equal(JSON.stringify(saved), JSON.stringify(raw))
    assert.equal(saved.stuns[0].state.cycles, 4)
    assert.equal(saved.stuns[0].initialData.knownWords[38], 6)
    assert.equal(saved.pcAid.stun.lane, 'stun')
    assert.equal(Object.isFrozen(saved.stuns[0].state.data.knownWords), true)
    assert.equal(Object.hasOwn(saved.pcAid.stun, 'key'), false)
  } finally {
    f.owner.dispose()
  }
})
test('v10 stun checkpoint rejects orphan flag frame payload references timer and mixed idle provenance', () => {
  const f = fixture()
  try {
    stun(f)
    const raw = f.image()
    for (const edit of [
      (p: any) => (p.pcAid.stun = null),
      (p: any) => (p.stuns = []),
      (p: any) => p.stuns.push(copy(p.stuns[0])),
      (p: any) => (p.stuns[0].state.actorId = 'npc'),
      (p: any) => (p.stuns[0].state.cycles = '4'),
      (p: any) => (p.stuns[0].state.cycles = 0x80000000),
      (p: any) => (p.stuns[0].state.data.knownWords[38] = 7),
      (p: any) => (p.stuns[0].initialData.knownWords[4] = 11),
      (p: any) => (p.stuns[0].notifications[0].currentHandle = npc),
      (p: any) => p.stuns[0].cell.generation++,
      (p: any) => p.pcAid.stun.slot++,
      (p: any) => p.scheduler.physicalScratch[p.stuns[0].cell.slot].frameIntervalMs++,
      (p: any) => (p.pcAid.fidget = copy(p.pcAid.stun)),
      (p: any) => delete p.stuns,
      (p: any) => delete p.pcAid.stun,
      (p: any) => (p.stuns[0].extra = true),
    ]) {
      const bad = copy(raw)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('v10 retains a registered numeric stun before the first animation write but requires the payload for bit20', () => {
  const f = fixture()
  try {
    stun(f, false)
    assert.equal(parse(f.image()).pcAid.stun, null)
    const bad = f.image()
    bad.stuns = []
    const empty = new api.Scheduler()
    try {
      bad.scheduler = copy(empty.checkpoint())
    } finally {
      empty.dispose()
    }
    assert.throws(() => parse(bad), /stun flag/)
  } finally {
    f.owner.dispose()
  }
})
test('v10 retains the actual selected stun callback boundary and refuses external or lost common continuations', () => {
  const f = fixture()
  try {
    const row = stun(f),
      p = f.owner.begin()
    p.advanceClock(10, false)
    p.beginPump()
    p.takeDue(p.peekDue().eventId)
    const tx = p.seal()
    tx.apply()
    tx.publish()
    row.state.process = {
      phase: 'callback',
      origin: 'event',
      callbacks: 0,
      animationNative: 80,
      eventNative: 5,
      scheduleBase: 'current',
      control: 0,
      delay: 0,
      yielding: false,
      reverseChecked: false,
    }
    const saved = parse(f.image())
    assert.equal(saved.stuns[0].state.process.animationNative, 80)
    for (const edit of [
      (p: any) => (p.stuns[0].state.process = null),
      (p: any) => (p.stuns[0].state.process.origin = 'external'),
      (p: any) => (p.stuns[0].state.process.eventNative = 6),
      (p: any) => (p.stuns[0].state.process.origin = 'budget'),
    ]) {
      const bad = copy(saved)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('obsolete native9 and10 layouts reject without migrating caller DATA', () => {
  const f = fixture()
  try {
    for (const version of [9, 10]) {
      const prior = f.image()
      prior.version = version
      prior.profile = 'original-native-combat-checkpoint-v' + version
      delete prior.blood
      delete prior.bloodBodies
      const before = JSON.stringify(prior)
      assert.throws(() => parse(prior), /unsupported version/)
      assert.equal(JSON.stringify(prior), before)
    }
  } finally {
    f.owner.dispose()
  }
})

test('native20 retains Fate selections and refuses missing or malformed state and native15', () => {
  const f = fixture()
  try {
    const image = f.image()
    image.pcFateFlags = 0x7ff
    assert.equal(parse(image).pcFateFlags, 0x7ff)
    for (const value of [-1, 1.5, 0x100000000, '4', null]) assert.throws(() => parse({ ...image, pcFateFlags: value }))
    const missing = { ...image }
    delete missing.pcFateFlags
    assert.throws(() => parse(missing))
    assert.throws(() => parse({ ...image, version: 15, profile: 'original-native-combat-checkpoint-v15' }))
  } finally {
    f.owner.dispose()
  }
})

function knockdown(f: ReturnType<typeof fixture>, animation: 7 | 8 | null = null) {
  const data = api.initializeOriginalActorGoalData(pc, 62),
    state = copy(api.createOriginalAttackGoalRun('pc', api.createOriginalAttackRequestFrame(data), 0, 0)),
    cell = f.cell('knockdown', 'pc')
  if (animation !== null) {
    state.frames[0].goal = animation === 8 ? 63 : 62
    state.frames[0].animationAid = 0x28002000 + (animation << 6)
    state.flags |= 0x10
    f.packet.pcAid.currentAid = state.frames[0].animationAid
    f.packet.pcAid.knockdown = cell
  }
  f.packet.pcAttacks = [
    { cell, state, targetId: null, initialData: data, operands: [{ id: 'pc', handle: pc }], notifications: notify(pc) },
  ]
  return f.packet.pcAttacks[0]
}
test('native24 retains a retired prone origin without reviving a scheduler allocation', () => {
  const f = fixture()
  try {
    const row = knockdown(f, 7),
      plan = f.owner.begin(),
      key = plan.cells('pc').find((c: any) => c.slot === row.cell.slot).key
    plan.cancelEvents(key)
    plan.release(key)
    const tx = plan.seal()
    tx.apply()
    tx.publish()
    f.packet.pcAttacks = []
    f.packet.pcAid.prone = true
    const image = f.image()
    assert.deepEqual(copy(parse(image)), image)
    for (const edit of [
      (v: any) => (v.pcAid.prone = false),
      (v: any) => (v.pcAid.knockdown = null),
      (v: any) => (v.pcAid.knockdown.subject = 'npc'),
      (v: any) => (v.pcAid.currentAid = (v.pcAid.currentAid & ~0x7c0) | (8 << 6)),
      (v: any) => (v.pcAid.knockdown.generation = 0),
      (v: any) => delete v.pcAid.prone,
    ]) {
      const bad = copy(image)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})
test('native24 admits a separately initialized recovery GetUp63 with its DATA48 operand', () => {
  const f = fixture()
  try {
    const data = api.patchOriginalGetUpGoalArt(api.initializeOriginalActorGoalData(pc, 63), 0x28002200),
      frame = api.createOriginalAttackRequestFrame(data),
      cell = f.cell('knockdown', 'pc'),
      state = api.createOriginalAttackGoalRun('pc', frame, 0, 0)
    assert.equal(frame.animationAid, 0x28002200)
    assert.equal(data.knownWords[18], 0x28002200)
    assert.throws(() => api.patchOriginalGetUpGoalArt(api.initializeOriginalActorGoalData(pc, 62), 0x28002200))
    f.packet.pcAttacks = [
      {
        cell,
        state,
        targetId: null,
        initialData: data,
        operands: [{ id: 'pc', handle: pc }],
        notifications: notify(pc),
      },
    ]
    f.packet.pcAid.currentAid = 0x280021c0
    f.packet.pcAid.knockdown = cell
    assert.deepEqual(copy(parse(f.image())), f.image())
    const bad = f.image()
    bad.pcAid.prone = true
    assert.throws(() => parse(bad))
  } finally {
    f.owner.dispose()
  }
})
test('native20 joins pending62 and active FallDown/GetUp to their distinct actual saved lane', () => {
  for (const animation of [null, 7, 8] as const) {
    const f = fixture()
    try {
      knockdown(f, animation)
      const image = f.image()
      assert.deepEqual(copy(parse(image)), image)
      if (animation !== null) {
        const armed = copy(image)
        armed.pcAid.currentAid |= 1
        assert.equal(parse(armed).pcAid.currentAid, armed.pcAid.currentAid)
      }
      for (const edit of [
        (v: any) => (v.pcAttacks[0].cell.lane = 'attack'),
        (v: any) => (v.pcAttacks[0].initialData.goalType = 18),
        (v: any) => (v.pcAttacks[0].targetId = 'npc'),
        (v: any) => (v.pcAttacks[0].state.process = { origin: 'external' }),
        (v: any) => v.references.pop(),
      ]) {
        const bad = copy(image)
        edit(bad)
        assert.throws(() => parse(bad))
      }
      if (animation !== null) {
        for (const edit of [
          (v: any) => (v.pcAid.knockdown = null),
          (v: any) => v.pcAid.knockdown.allocationSerial++,
          (v: any) => (v.pcAid.strike = copy(v.pcAid.knockdown)),
          (v: any) => (v.pcAid.currentAid |= 2),
        ]) {
          const bad = copy(image)
          edit(bad)
          assert.throws(() => parse(bad))
        }
      }
      const old = copy(image)
      old.version = 16
      old.profile = 'original-native-combat-checkpoint-v16'
      assert.throws(() => parse(old), /unsupported version/)
    } finally {
      f.owner.dispose()
    }
  }
})

function npcStun(f: ReturnType<typeof fixture>, running = true) {
  const self = { low: 14, high: 7 },
    data = api.patchOriginalStunGoalCycles(api.initializeOriginalActorGoalData(self, 57), 5)
  if (!f.packet.references.some((row: any) => row.id === 'defender'))
    f.packet.references.push({ id: 'defender', handle: self })
  const reaction = f.packet.npcReactions.actors.find((row: any) => row.id === 'defender')
  if (reaction) reaction.critterFlags |= 0x20
  else
    f.packet.npcReactions.actors.push({
      id: 'defender',
      critterFlags: 0x40020,
      combatFocusId: null,
      fleeingFromId: null,
    })
  const row = {
    cell: f.cell('stun', 'defender', 166),
    state: { ...api.createOriginalStunGoalRun('defender', data, 0, 166), cycles: 3, flags: running ? 17 : 1 },
    initialData: data,
    notifications: notify(self),
    initialDueNative: 5,
  }
  f.packet.stuns.push(row)
  return row
}
test('native20 NPC stun saves its own cycles and Reference while a PC attack or PC stun keeps separate word provenance', () => {
  for (const other of ['attack', 'stun', 'none']) {
    const f = fixture()
    try {
      if (other === 'attack') pcAttack(f)
      else if (other === 'stun') stun(f)
      npcStun(f)
      const raw = f.image(),
        saved = parse(raw)
      assert.deepEqual(copy(saved), raw)
      const npc = saved.stuns.find((row: any) => row.state.actorId === 'defender')
      assert.equal(npc.state.cycles, 3)
      assert.equal(npc.initialData.knownWords[38], 5)
      assert.equal(saved.pcAid.stun !== null, other === 'stun')
      assert.equal(saved.pcAttacks.length, other === 'attack' ? 1 : 0)
    } finally {
      f.owner.dispose()
    }
  }
})
test('native20 rejects NPC stun actor substitution missing references orphan flags and mixed primary ownership', () => {
  const f = fixture()
  try {
    npcStun(f)
    const raw = f.image()
    parse(raw)
    for (const edit of [
      (v: any) => (v.stuns = []),
      (v: any) => v.stuns.push(copy(v.stuns[0])),
      (v: any) => (v.stuns[0].state.actorId = 'pc'),
      (v: any) => (v.stuns[0].state.actorId = 'npc'),
      (v: any) => (v.npcReactions.actors = []),
      (v: any) => v.references.pop(),
      (v: any) => (v.stuns[0].initialData.knownWords[4] = pc.low),
      (v: any) => (v.stuns[0].notifications[0].currentHandle = pc),
      (v: any) => (v.stuns[0].cell.subject = 'pc'),
      (v: any) => (v.pcAid.stun = copy(v.stuns[0].cell)),
      (v: any) => (v.stuns[0].state.process = { origin: 'external' }),
      (v: any) => (v.stuns[0].state.cycles = 1.5),
    ]) {
      const bad = copy(raw)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})

test('native25 joins inherited PC death to a retired FallDown origin before and after death cleanup', () => {
  for (const ended of [false, true]) {
    const f = fixture()
    try {
      const origin = f.cell('knockdown', 'pc')
      f.retire(origin)
      death(f)
      const d = f.packet.pcDeath,
        aid = (0x280021c0 | (5 << 14)) >>> 0
      d.lowFatigue = true
      d.aidBound = true
      d.currentAid = aid
      d.fallOrigin = { cell: origin, aid }
      f.packet.pcAid.currentAid = aid
      if (ended) {
        f.retire(d.goal.cell)
        d.goal.cell = null
        d.goal.state = { ...d.goal.state, active: false, flags: 0 }
        d.corpseApplied = true
        d.currentAid = ((aid & ~0x7c000) | (10 << 14)) >>> 0
        f.packet.pcAid.currentAid = d.currentAid
      }
      const raw = f.image()
      assert.deepEqual(copy(parse(raw)), raw)
      for (const alter of [
        (v: any) => (v.pcDeath.fallOrigin.cell.generation = v.scheduler.slotGenerations[origin.slot] + 1),
        (v: any) => (v.pcDeath.fallOrigin.cell.allocationSerial = v.scheduler.nextAllocationSerial),
        (v: any) => (v.pcDeath.fallOrigin.cell.slot = 215),
      ]) {
        const bad = copy(raw)
        alter(bad)
        assert.throws(() => parse(bad))
      }
    } finally {
      f.owner.dispose()
    }
  }
})

test('native25 joins a Dying-veto GetUp to its initialized63 or retained62 allocation', () => {
  for (const initialized of [62, 63])
    for (const running of [false, true]) {
      const f = fixture()
      try {
        const aid = 0x28002200,
          data =
            initialized === 62
              ? api.initializeOriginalActorGoalData(pc, 62)
              : api.patchOriginalGetUpGoalArt(api.initializeOriginalActorGoalData(pc, 63), aid),
          state = copy(api.createOriginalAttackGoalRun('pc', api.createOriginalAttackRequestFrame(data), 0, 0)),
          cell = f.cell('knockdown', 'pc'),
          word = running ? (aid | (2 << 14)) >>> 0 : 0x280021c0
        state.frames[0].goal = 63
        if (initialized === 62) state.frames[0].animationAid = running ? aid : word
        if (running) state.flags |= 0x10
        f.packet.pcAttacks = [
          {
            cell,
            state,
            targetId: null,
            initialData: data,
            operands: [{ id: 'pc', handle: pc }],
            notifications: notify(pc),
          },
        ]
        f.packet.pcAid.currentAid = word
        f.packet.pcAid.knockdown = cell
        f.packet.pcDeath = {
          version: 3,
          profile: 'original-source-pc-death-checkpoint-v3',
          actorId: 'pc',
          playerId: '0',
          clockMs: 0,
          healthDamage: 31,
          healthDamageAtDeath: 31,
          maxHitPointsAtDeath: 30,
          maxHitPoints: 30,
          healthSequence: 2,
          lowFatigue: false,
          fallOrigin: null,
          result: { outcome: 'vetoed', second: null, decay: null },
          currentAid: word,
          aidRevision: 0,
          aidBound: false,
          corpseApplied: false,
          goal: null,
        }
        const image = f.image()
        assert.deepEqual(copy(parse(image)), image)
        for (const edit of [
          (v: any) => (v.pcAid.knockdown = null),
          (v: any) => (v.pcAttacks = []),
          (v: any) => v.pcAid.knockdown.generation++,
          (v: any) => (v.pcDeath.aidBound = true),
          (v: any) => (v.pcDeath.result = { outcome: 'completed', second: 0, decay: null }),
          (v: any) => (v.pcAid.strike = copy(cell)),
        ]) {
          const bad = copy(image)
          edit(bad)
          assert.throws(() => parse(bad))
        }
        if (running) {
          const bad = copy(image)
          bad.pcAttacks[0].state.frames[0].goal = 62
          assert.throws(() => parse(bad))
        }
      } finally {
        f.owner.dispose()
      }
    }
})

test('native25 retains a vetoed pending62 without a body binding and rejects invented fallen ownership', () => {
  const f = fixture()
  try {
    knockdown(f, null)
    const word = f.packet.pcAid.currentAid,
      cell = f.packet.pcAttacks[0].cell
    f.packet.pcDeath = {
      version: 3,
      profile: 'original-source-pc-death-checkpoint-v3',
      actorId: 'pc',
      playerId: '0',
      clockMs: 0,
      healthDamage: 31,
      healthDamageAtDeath: 31,
      maxHitPointsAtDeath: 30,
      maxHitPoints: 30,
      healthSequence: 2,
      lowFatigue: true,
      fallOrigin: null,
      result: { outcome: 'vetoed', second: null, decay: null },
      currentAid: word,
      aidRevision: 0,
      aidBound: false,
      corpseApplied: false,
      goal: null,
    }
    const image = f.image()
    assert.deepEqual(copy(parse(image)), image)
    assert.equal(image.pcAid.knockdown, null)
    assert.equal(image.pcAttacks[0].state.flags, 1)
    for (const edit of [
      (v: any) => (v.pcAid.knockdown = copy(cell)),
      (v: any) => (v.pcAid.prone = true),
      (v: any) => (v.pcAttacks = []),
      (v: any) => v.pcAttacks[0].cell.generation++,
      (v: any) => (v.pcDeath.aidBound = true),
      (v: any) => (v.pcDeath.result = { outcome: 'completed', second: 0, decay: null }),
    ]) {
      const bad = copy(image)
      edit(bad)
      assert.throws(() => parse(bad))
    }
  } finally {
    f.owner.dispose()
  }
})

test('native25 joins ready Dying-veto bodies to actual combat mode and their independent62 or63 allocation', () => {
  for (const animation of [7, 8] as const) {
    const f = fixture()
    try {
      const row = knockdown(f, animation),
        word = (f.packet.pcAid.currentAid | 1) >>> 0
      f.packet.pcAid.currentAid = word
      row.state.frames[0].animationAid |= 1
      f.packet.combat = { ...f.packet.combat, pcCritterFlags: f.packet.combat.pcCritterFlags | 0x40000 }
      f.packet.pcDeath = {
        version: 3,
        profile: 'original-source-pc-death-checkpoint-v3',
        actorId: 'pc',
        playerId: '0',
        clockMs: 0,
        healthDamage: 31,
        healthDamageAtDeath: 31,
        maxHitPointsAtDeath: 30,
        maxHitPoints: 30,
        healthSequence: 2,
        lowFatigue: true,
        fallOrigin: null,
        result: { outcome: 'vetoed', second: null, decay: null },
        currentAid: word,
        aidRevision: 0,
        aidBound: false,
        corpseApplied: false,
        goal: null,
      }
      const raw = f.image()
      assert.deepEqual(copy(parse(raw)), raw)
      for (const edit of [
        (v: any) => (v.combat.pcCritterFlags &= ~0x40000),
        (v: any) => (v.pcAid.knockdown = null),
        (v: any) => (v.pcAttacks = []),
        (v: any) => v.pcAid.knockdown.generation++,
      ]) {
        const bad = copy(raw)
        edit(bad)
        assert.throws(() => parse(bad))
      }
    } finally {
      f.owner.dispose()
    }
  }
  const f = fixture()
  try {
    death(f)
    f.packet.combat = { ...f.packet.combat, pcCritterFlags: f.packet.combat.pcCritterFlags | 0x40000 }
    assert.throws(() => parse(f.image()))
  } finally {
    f.owner.dispose()
  }
})

test('native25 joins a completed vetoed GetUp ready Stand to combat mode and rejects a borrowed live action', () => {
  const f = fixture()
  try {
    const word = 0x28002001
    f.packet.pcAid.currentAid = word
    f.packet.combat = { ...f.packet.combat, pcCritterFlags: 0x40000 }
    f.packet.pcDeath = {
      version: 3,
      profile: 'original-source-pc-death-checkpoint-v3',
      actorId: 'pc',
      playerId: '0',
      clockMs: 0,
      healthDamage: 31,
      healthDamageAtDeath: 31,
      maxHitPointsAtDeath: 30,
      maxHitPoints: 30,
      healthSequence: 2,
      lowFatigue: false,
      fallOrigin: null,
      result: { outcome: 'vetoed', second: null, decay: null },
      currentAid: word,
      aidRevision: 0,
      aidBound: false,
      corpseApplied: false,
      goal: null,
    }
    const raw = f.image()
    assert.deepEqual(copy(parse(raw)), raw)
    const wrong = copy(raw)
    wrong.combat.pcCritterFlags = 0
    assert.throws(() => parse(wrong))
    knockdown(f, null)
    assert.throws(() => parse(f.image()), /vetoed ready Stand/)
  } finally {
    f.owner.dispose()
  }
})
