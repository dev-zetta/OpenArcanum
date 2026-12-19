// SPDX-License-Identifier: GPL-3.0-or-later
// Pure callback traces: controlled hosts confer no Source, actual frame/slot,
// weapon, Script, animation, attack, resource or persistence permission.
import type { OriginalAttackCallbacksHost } from '../src/server/combat/OriginalAttackCallbacks'
import type { OriginalCombatObjectId } from '../src/server/combat/OriginalCombatContext'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../src/server/combat/OriginalAttackCallbacks')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: "export * from './server/combat/OriginalAttackCallbacks.ts'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-attack-callbacks-test.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const calls: string[] = [],
    fields = new Map<string, number>([
      ['a:335', 15],
      ['t:335', 16],
      ['w:335', 5],
      ['a:1', 0x20000001],
      ['t:1', 0x20000002],
    ]),
    dead = new Set<string>(),
    busted = new Set<string>(),
    pcs = new Set<string>(['a']),
    goal = {},
    goalState: { target: OriginalCombatObjectId; sound: number | undefined } = { target: null, sound: undefined }
  let from: OriginalCombatObjectId = 'a',
    to: OriginalCombatObjectId = 't',
    weapon: OriginalCombatObjectId = 'w',
    leader: OriginalCombatObjectId = null,
    animation = 0,
    size = 1,
    mode = 1,
    auto = 1,
    continuation = 1,
    turn = 0,
    slot = 0,
    exists = 0,
    remove = 1,
    throwResult = 1,
    start = 1,
    prepare = true,
    conflict = 0,
    block = 0,
    changedSource: OriginalCombatObjectId = 'a',
    blockedBy: OriginalCombatObjectId = null,
    interrupt = 1,
    added = 1,
    net = 0,
    fatigue = 9,
    always = 0,
    range = 2,
    depth = 0,
    poison: unknown,
    onRemove: (() => void) | undefined,
    onPath: (() => void) | undefined,
    onInstall: ((aid: number) => unknown) | undefined,
    onPrepare: (() => object | null) | undefined
  const fieldKey = (id: OriginalCombatObjectId, n: number) => id + ':' + n
  const host: OriginalAttackCallbacksHost = {
    guard<T>(action: () => T): T {
      depth++
      try {
        const value = action()
        if (poison !== undefined) throw poison
        return value
      } catch (error) {
        poison = error
        throw error
      } finally {
        depth--
      }
    },
    sourceId() {
      calls.push('source')
      return from
    },
    targetId() {
      calls.push('target')
      return to
    },
    intField(id, n) {
      calls.push('field:' + id + ':' + n)
      return fields.get(fieldKey(id, n)) ?? 0
    },
    location(id) {
      calls.push('location:' + id)
      return { low: 11, high: 12 }
    },
    isDead(id) {
      calls.push('dead:' + id)
      return dead.has(id!) ? 1 : 0
    },
    isBusted(id) {
      calls.push('busted:' + id)
      return busted.has(id!) ? 1 : 0
    },
    queryContinuation(a, t) {
      calls.push('continuation:' + a + ':' + t)
      return continuation
    },
    turnBased() {
      calls.push('turn')
      return turn
    },
    endTurn(id) {
      calls.push('endTurn:' + id)
    },
    assertionFailed(address, line, expression) {
      calls.push('assert:' + address + ':' + line + ':' + expression)
    },
    activateCombat(id) {
      calls.push('activate:' + id)
    },
    isPc(id) {
      calls.push('pc:' + id)
      return pcs.has(id!) ? 1 : 0
    },
    pcLeader(id) {
      calls.push('leader:' + id)
      return leader
    },
    combatMode(id) {
      calls.push('mode:' + id)
      return mode
    },
    autoAttack(id) {
      calls.push('auto:' + id)
      return auto
    },
    equippedWeapon(id, n) {
      calls.push('equipped:' + id + ':' + n)
      return weapon
    },
    selectedCombatWeapon(id) {
      calls.push('selected:' + id)
      return weapon
    },
    weaponRange(w, a) {
      calls.push('range:' + w + ':' + a)
      return range
    },
    artAnimation(aid) {
      calls.push('animation:' + aid)
      return animation
    },
    artSize(aid) {
      calls.push('size:' + aid)
      return size
    },
    setArtAnimation(aid, n) {
      calls.push('setAnimation:' + aid + ':' + n)
      return ((aid & ~(31 << 6)) | (n << 6)) >>> 0
    },
    setArtFrame(aid, n) {
      calls.push('setFrame:' + aid + ':' + n)
      return (aid & ~(31 << 14)) >>> 0
    },
    artExists(aid) {
      calls.push('exists:' + aid)
      return exists
    },
    installAid(id, aid) {
      calls.push('install:' + id + ':' + aid)
      const result = onInstall?.(aid)
      if (result !== undefined) return result as never
      fields.set(fieldKey(id, 1), aid)
    },
    writeFrameAnimationAid(aid) {
      calls.push('frame48:' + aid)
    },
    artType(aid) {
      calls.push('artType:' + aid)
      return 2
    },
    artNumber(aid) {
      calls.push('number:' + aid)
      return 33
    },
    artSpecies(aid) {
      calls.push('species:' + aid)
      return 4
    },
    artWeapon(aid) {
      calls.push('weaponArt:' + aid)
      return 8
    },
    debugMissingArtHeader(aid, n) {
      calls.push('debugHeader:' + aid + ':' + n)
    },
    debugMissingArtNumber(n, anim) {
      calls.push('debugNumber:' + n + ':' + anim)
    },
    debugMissingArtSpecies(w, species) {
      calls.push('debugSpecies:' + w + ':' + species)
    },
    slotFlags() {
      calls.push('slotFlags')
      return slot
    },
    setSlotFlags(n) {
      calls.push('setSlotFlags:' + n)
      slot = n
    },
    setPathWordCE0(n) {
      calls.push('pathCE0:' + n)
      onPath?.()
    },
    checkRemove(w) {
      calls.push('checkRemove:' + w)
      return remove
    },
    remove(w) {
      calls.push('remove:' + w)
      onRemove?.()
    },
    throwGoal(a, w, at) {
      calls.push('throw:' + a + ':' + w + ':' + at.low + ':' + at.high)
      return throwResult
    },
    attackCost(a, t) {
      calls.push('cost:' + a + ':' + t)
      return 7
    },
    canStart(a, cost) {
      calls.push('canStart:' + a + ':' + cost)
      return start
    },
    prepareGoal(a, n) {
      calls.push('prepare:' + a + ':' + n)
      return onPrepare ? onPrepare() : prepare ? goal : null
    },
    setGoalTarget(record, t) {
      assert.equal(record === goal, true)
      calls.push('goalTarget:' + t)
      goalState.target = t
    },
    goalConflicts(a, record) {
      assert.equal(record === goal, true)
      calls.push('conflict:' + a)
      return conflict
    },
    moveBlocker(a) {
      calls.push('moveBlocker:' + a)
      return { nativeReturn: block, sourceId: changedSource, blockerId: blockedBy }
    },
    pleaseMove(blocker, a) {
      calls.push('pleaseMove:' + blocker + ':' + a)
    },
    canInterrupt(a, priority, arg3, arg4) {
      calls.push('interrupt:' + a + ':' + priority + ':' + arg3 + ':' + arg4)
      return interrupt
    },
    setGoalSound(record, n) {
      assert.equal(record === goal, true)
      calls.push('goalSound:' + n)
      goalState.sound = n
    },
    addGoal(record) {
      assert.equal(record === goal, true)
      calls.push('add')
      return added
    },
    clearActorGoal(a) {
      calls.push('clear:' + a)
    },
    multiplayerFlags() {
      calls.push('net')
      return net
    },
    fatigueCurrent(a) {
      calls.push('fatigue:' + a)
      return fatigue
    },
    alwaysRun(a) {
      calls.push('always:' + a)
      return always
    },
    enableLastGoalRunning() {
      calls.push('runningPublishedSlot')
    },
  }
  return {
    host,
    calls,
    fields,
    dead,
    busted,
    pcs,
    goalState,
    configure(row: {
      from?: OriginalCombatObjectId
      to?: OriginalCombatObjectId
      weapon?: OriginalCombatObjectId
      leader?: OriginalCombatObjectId
      animation?: number
      size?: number
      mode?: number
      auto?: number
      continuation?: number
      turn?: number
      slot?: number
      exists?: number
      remove?: number
      throwResult?: number
      start?: number
      prepare?: boolean
      conflict?: number
      block?: number
      changedSource?: OriginalCombatObjectId
      blockedBy?: OriginalCombatObjectId
      interrupt?: number
      added?: number
      net?: number
      fatigue?: number
      always?: number
      range?: number
    }) {
      if (Object.hasOwn(row, 'from')) from = row.from!
      if (Object.hasOwn(row, 'to')) to = row.to!
      if (Object.hasOwn(row, 'weapon')) weapon = row.weapon!
      if (Object.hasOwn(row, 'leader')) leader = row.leader!
      if (row.animation !== undefined) animation = row.animation
      if (row.size !== undefined) size = row.size
      if (row.mode !== undefined) mode = row.mode
      if (row.auto !== undefined) auto = row.auto
      if (row.continuation !== undefined) continuation = row.continuation
      if (row.turn !== undefined) turn = row.turn
      if (row.slot !== undefined) slot = row.slot
      if (row.exists !== undefined) exists = row.exists
      if (row.remove !== undefined) remove = row.remove
      if (row.throwResult !== undefined) throwResult = row.throwResult
      if (row.start !== undefined) start = row.start
      if (row.prepare !== undefined) prepare = row.prepare
      if (row.conflict !== undefined) conflict = row.conflict
      if (row.block !== undefined) block = row.block
      if (Object.hasOwn(row, 'changedSource')) changedSource = row.changedSource!
      if (Object.hasOwn(row, 'blockedBy')) blockedBy = row.blockedBy!
      if (row.interrupt !== undefined) interrupt = row.interrupt
      if (row.added !== undefined) added = row.added
      if (row.net !== undefined) net = row.net
      if (row.fatigue !== undefined) fatigue = row.fatigue
      if (row.always !== undefined) always = row.always
      if (row.range !== undefined) range = row.range
    },
    onRemove(fn: typeof onRemove) {
      onRemove = fn
    },
    onPath(fn: typeof onPath) {
      onPath = fn
    },
    onInstall(fn: typeof onInstall) {
      onInstall = fn
    },
    onPrepare(fn: typeof onPrepare) {
      onPrepare = fn
    },
    setSlot(n: number) {
      slot = n
    },
    slot: () => slot,
    poison: () => poison,
    depth: () => depth,
  }
}
const selectedAnimation = (f: ReturnType<typeof fixture>) =>
  f.calls
    .find(x => x.startsWith('setAnimation:'))
    ?.split(':')
    .at(-1)

test('429450 uses selected parameter0 and only Critter dead checks without a Source grant', () => {
  const n = fixture()
  n.configure({ from: null })
  assert.equal(api.originalAttackTargetAlive(n.host), 0)
  assert.deepEqual(n.calls, ['source'])
  for (const [type, dead, result] of [
    [15, false, 1],
    [15, true, 0],
    [16, true, 0],
    [5, true, 1],
  ]) {
    const f = fixture()
    f.fields.set('a:335', type as number)
    if (dead) f.dead.add('a')
    assert.equal(api.originalAttackTargetAlive(f.host), result)
    assert.deepEqual(f.calls, type === 5 ? ['source', 'field:a:335'] : ['source', 'field:a:335', 'dead:a'])
  }
})
test('4294A0 preserves raw nonzero continuation and calls turn end only after nativefalse', () => {
  const f = fixture()
  f.configure({ continuation: -7, turn: 1 })
  assert.equal(api.originalAttackContinuation(f.host), -7)
  assert.deepEqual(f.calls, ['source', 'target', 'continuation:a:t'])
  for (const turn of [0, 1]) {
    const g = fixture()
    g.configure({ continuation: 0, turn })
    assert.equal(api.originalAttackContinuation(g.host), 0)
    assert.deepEqual(g.calls, ['source', 'target', 'continuation:a:t', 'turn', ...(turn ? ['endTurn:a'] : [])])
  }
})
test('42B9C0 activates real PC target and installs transformed source AID before selectedBF8 frame48', () => {
  const f = fixture()
  f.pcs.add('t')
  assert.equal(api.selectOriginalAttackAid(f.host), 1)
  const aid = ((0x20000001 & ~(31 << 6)) | (20 << 6)) >>> 0
  assert.deepEqual(f.calls, [
    'source',
    'target',
    'activate:a',
    'pc:t',
    'activate:t',
    'field:t:1',
    'animation:536870914',
    'field:t:19',
    'equipped:a:1004',
    'field:w:112',
    'size:536870914',
    'mode:a',
    'field:a:1',
    'setAnimation:536870913:20',
    'setFrame:' + aid + ':0',
    'exists:' + aid,
    'install:a:' + aid,
    'frame48:' + aid,
  ])
  assert.equal(f.fields.get('a:1'), aid)
})
test('42B9C0 non-PC target activates only actual living PC leader and keeps original target animation', () => {
  for (const [leader, dead, activated] of [
    [null, false, false],
    ['leader', false, true],
    ['leader', true, false],
  ] as const) {
    const f = fixture()
    f.configure({ leader })
    if (dead) f.dead.add('leader')
    api.selectOriginalAttackAid(f.host)
    assert.equal(f.calls.includes('activate:leader'), activated)
    assert.equal(f.calls.includes('dead:leader'), leader !== null)
    assert.ok(f.calls.indexOf('leader:t') < f.calls.indexOf('field:t:1'))
  }
})
test('42B9C0 preserves boomerang posture shrunk and exact size dispatch without a Bow heuristic', () => {
  for (const animation of [7, 8, 9, 10, 11]) {
    const f = fixture()
    f.configure({ animation })
    api.selectOriginalAttackAid(f.host)
    assert.equal(selectedAnimation(f), '21')
    assert.equal(
      f.calls.some(x => x.startsWith('size:')),
      false,
    )
  }
  const small = fixture()
  small.configure({ size: 0 })
  api.selectOriginalAttackAid(small.host)
  assert.equal(selectedAnimation(small), '21')
  const shrunk = fixture()
  shrunk.fields.set('t:19', 0x80)
  api.selectOriginalAttackAid(shrunk.host)
  assert.equal(selectedAnimation(shrunk), '21')
  const boom = fixture()
  boom.configure({ animation: 7, size: 0 })
  boom.fields.set('w:112', 0x40)
  boom.fields.set('a:1', 0x90012345)
  api.selectOriginalAttackAid(boom.host)
  assert.equal(selectedAnimation(boom), '14')
  assert.ok(boom.calls.includes('setAnimation:2415993669:14'))
  assert.equal(
    boom.calls.some(x => x.startsWith('size:')),
    false,
  )
})
test('42B9C0 missing art repeats exists and all native diagnostics without AID or frame writes', () => {
  const f = fixture()
  f.configure({ exists: 9 })
  assert.equal(api.selectOriginalAttackAid(f.host), 0)
  const aid = ((0x20000001 & ~(31 << 6)) | (20 << 6)) >>> 0
  assert.deepEqual(f.calls.slice(-10), [
    'exists:' + aid,
    'exists:' + aid,
    'artType:' + aid,
    'debugHeader:' + aid + ':2',
    'animation:' + aid,
    'number:' + aid,
    'debugNumber:33:0',
    'species:' + aid,
    'weaponArt:' + aid,
    'debugSpecies:8:4',
  ])
  assert.equal(
    f.calls.some(x => x.startsWith('install:') || x.startsWith('frame48:')),
    false,
  )
  const g = fixture()
  g.configure({ mode: 0 })
  assert.equal(api.selectOriginalAttackAid(g.host), 0)
  assert.equal(
    g.calls.some(x => x === 'field:a:1'),
    false,
  )
})
test('429760 exact accepted auto-repeat resets CE0 then masks freshly read slotflags', () => {
  const f = fixture()
  f.configure({ slot: 0x10003c })
  f.onPath(() => {
    f.setSlot(f.slot() | 0x200000)
  })
  assert.equal(api.originalAttackAutoRepeat(f.host), 1)
  assert.equal(f.slot(), 0x300000)
  assert.deepEqual(f.calls, [
    'source',
    'target',
    'mode:a',
    'pc:a',
    'auto:a',
    'field:t:19',
    'dead:t',
    'busted:t',
    'slotFlags',
    'turn',
    'field:a:218',
    'field:a:219',
    'pathCE0:0',
    'slotFlags',
    'setSlotFlags:3145728',
  ])
})
test('429760 every real gate refuses before any path or flag mutation', () => {
  const controls: [string, (f: ReturnType<typeof fixture>) => void][] = [
    ['mode', f => f.configure({ mode: 0 })],
    ['pc', f => f.pcs.delete('a')],
    ['auto', f => f.configure({ auto: 0 })],
    ['destroyed', f => f.fields.set('t:19', 1)],
    ['dead', f => f.dead.add('t')],
    ['busted', f => f.busted.add('t')],
    ['slot800', f => f.configure({ slot: 0x800 })],
    ['turn', f => f.configure({ turn: 1 })],
    ['nonlethal', f => f.fields.set('a:218', 0x10000000)],
    ['boomerang', f => f.fields.set('a:219', 4)],
  ]
  for (const [label, setup] of controls) {
    const f = fixture()
    setup(f)
    assert.equal(api.originalAttackAutoRepeat(f.host), 0, label)
    assert.equal(
      f.calls.some(x => x.startsWith('pathCE0:') || x.startsWith('setSlotFlags:')),
      false,
      label,
    )
  }
})
test('42A930 preserves null assertion off guard and actual4B23B0 range without factory guessing', () => {
  const n = fixture()
  n.configure({ from: null })
  assert.equal(api.originalAttackIsRanged(n.host), 0)
  assert.deepEqual(n.calls, ['source', 'assert:0042A930:7752:sourceObj != OBJ_HANDLE_NULL'])
  const off = fixture()
  off.fields.set('a:19', 2)
  assert.equal(api.originalAttackIsRanged(off.host), 0)
  assert.deepEqual(off.calls, ['source', 'field:a:19'])
  for (const [range, result] of [
    [1, 0],
    [2, 1],
  ]) {
    const f = fixture()
    f.configure({ range })
    assert.equal(api.originalAttackIsRanged(f.host), result)
    assert.deepEqual(f.calls, ['source', 'field:a:19', 'selected:a', 'range:w:a'])
  }
})
test('432D50 is only a null-source assertion and does not invent hidden animation cleanup', () => {
  const f = fixture()
  assert.equal(api.originalAttackFinish(f.host), 1)
  assert.deepEqual(f.calls, ['source'])
  const g = fixture()
  g.configure({ from: null })
  assert.equal(api.originalAttackFinish(g.host), 0)
  assert.deepEqual(g.calls, ['source', 'assert:00432D50:14228:obj != OBJ_HANDLE_NULL'])
})
test('434B00 default throw removes before fresh target location and bypasses AP and goal18', () => {
  const f = fixture()
  f.fields.set('w:112', 0x200)
  f.configure({ remove: 0, throwResult: 7 })
  f.onRemove(() => {
    f.calls.push('removed-observed')
  })
  assert.equal(api.requestOriginalAttackGoal(f.host, 'a', 't', NaN), 7)
  assert.deepEqual(f.calls, [
    'equipped:a:1004',
    'field:w:335',
    'field:w:112',
    'checkRemove:w',
    'remove:w',
    'removed-observed',
    'location:t',
    'throw:a:w:11:12',
  ])
  const g = fixture()
  assert.equal(api.requestOriginalAttackGoal(g.host, 'a', 'a', NaN), 0)
  assert.deepEqual(g.calls, ['assert:00434B00:15680:attackerObj != targetObj'])
})
test('434B00 accepted goal18 preserves actual source-inout and NPC offline fatigue running tail', () => {
  const f = fixture()
  f.fields.set('a:335', 16)
  f.configure({ changedSource: 'changed', fatigue: 9 })
  f.fields.set('changed:219', 0)
  assert.equal(api.requestOriginalAttackGoal(f.host, 'a', 't', -1), 1)
  assert.deepEqual(f.goalState, { target: 't', sound: -1 })
  assert.deepEqual(f.calls, [
    'equipped:a:1004',
    'field:w:335',
    'field:w:112',
    'cost:a:t',
    'canStart:a:7',
    'field:a:20',
    'field:a:219',
    'prepare:a:18',
    'goalTarget:t',
    'conflict:a',
    'moveBlocker:a',
    'interrupt:a:3:0:0',
    'field:changed:219',
    'goalSound:-1',
    'add',
    'field:a:335',
    'net',
    'fatigue:a',
    'runningPublishedSlot',
  ])
})
test('434B00 ordinary failures have exact cleanup boundaries and pleaseMove never clears', () => {
  const rows: [string, (f: ReturnType<typeof fixture>) => void, boolean][] = [
    ['AP', f => f.configure({ start: 0 }), false],
    ['bodyAir', f => f.fields.set('a:20', 4), true],
    ['factory', f => f.configure({ prepare: false }), true],
    ['conflict', f => f.configure({ conflict: 1 }), true],
    ['blocker', f => f.configure({ block: 1, changedSource: 'changed', blockedBy: 'blocker' }), false],
    ['priority', f => f.configure({ interrupt: 0 }), true],
    [
      'movedSourceBoom',
      f => {
        f.configure({ changedSource: 'changed' })
        f.fields.set('changed:219', 4)
      },
      true,
    ],
    ['add', f => f.configure({ added: 0 }), true],
  ]
  for (const [label, setup, clear] of rows) {
    const f = fixture()
    setup(f)
    assert.equal(api.requestOriginalAttackGoal(f.host, 'a', 't', label === 'add' ? 0 : NaN), 0, label)
    assert.equal(f.calls.includes('clear:a'), clear, label)
    if (label === 'blocker') assert.deepEqual(f.calls.slice(-2), ['moveBlocker:a', 'pleaseMove:blocker:changed'])
  }
})
test('434B00 elemental exemption and running tails retain lazy real network and actor queries', () => {
  const element = fixture()
  element.fields.set('a:20', 4)
  element.fields.set('a:219', 0x400)
  assert.equal(api.requestOriginalAttackGoal(element.host, 'a', 't', 0), 1)
  const tired = fixture()
  tired.fields.set('a:335', 16)
  tired.configure({ fatigue: 8 })
  api.requestOriginalAttackGoal(tired.host, 'a', 't', 0)
  assert.equal(tired.calls.includes('runningPublishedSlot'), false)
  const net = fixture()
  net.fields.set('a:335', 16)
  net.configure({ net: 1 })
  api.requestOriginalAttackGoal(net.host, 'a', 't', 0)
  assert.equal(net.calls.includes('fatigue:a'), false)
  assert.equal(net.calls.includes('always:a'), false)
  const pc = fixture()
  pc.configure({ always: 1 })
  api.requestOriginalAttackGoal(pc.host, 'a', 't', 0)
  assert.deepEqual(pc.calls.slice(-3), ['field:a:335', 'always:a', 'runningPublishedSlot'])
  assert.equal(pc.calls.includes('net'), false)
})
test('native assertions for both missing select operands remain ordered before normalfalse', () => {
  const f = fixture()
  f.configure({ from: null, to: null })
  assert.equal(api.selectOriginalAttackAid(f.host), 0)
  assert.deepEqual(f.calls, [
    'source',
    'target',
    'assert:0042B9C0:8525:sourceObj != OBJ_HANDLE_NULL',
    'assert:0042B9C0:8526:targetObj != OBJ_HANDLE_NULL',
  ])
})
test('caught late callback failures and unknown thenables poison the shared guard with zero getter dispatch', () => {
  const marker = Error('owned selected frame write fault'),
    f = fixture()
  f.host.writeFrameAnimationAid = () => {
    throw marker
  }
  assert.throws(
    () =>
      f.host.guard(() => {
        try {
          api.selectOriginalAttackAid(f.host)
        } catch {}
        return true
      }),
    error => error === marker,
  )
  assert.ok(f.calls.some(x => x.startsWith('install:')))
  assert.equal(f.poison() === marker, true)
  assert.equal(f.depth(), 0)
  for (const make of [
    (touch: () => void) =>
      Object.defineProperty({}, 'then', {
        get() {
          touch()
          return () => touch()
        },
      }),
    (touch: () => void) =>
      new Proxy(
        {},
        {
          get() {
            touch()
            throw Error('Proxy dispatched')
          },
        },
      ),
  ]) {
    const g = fixture()
    let touches = 0
    g.onInstall(() =>
      make(() => {
        touches++
      }),
    )
    assert.throws(() => api.selectOriginalAttackAid(g.host), /synchronously/)
    assert.equal(touches, 0)
    assert.ok(g.poison())
    assert.equal(
      g.calls.some(x => x.startsWith('frame48:')),
      false,
    )
  }
})

test('native prepared goal Promise and accessor blocker outputs fail before their dependent effects', () => {
  const f = fixture()
  f.onPrepare(() => Promise.resolve({}))
  assert.throws(() => api.requestOriginalAttackGoal(f.host, 'a', 't', 0), /synchronously/)
  assert.equal(
    f.calls.some(x => x.startsWith('goalTarget:')),
    false,
  )
  assert.ok(f.poison())
  const g = fixture()
  let reads = 0
  g.host.moveBlocker = () =>
    Object.defineProperty({}, 'nativeReturn', {
      get() {
        reads++
        return 0
      },
    }) as never
  assert.throws(() => api.requestOriginalAttackGoal(g.host, 'a', 't', 0), /own DATA/)
  assert.equal(reads, 0)
  assert.equal(
    g.calls.some(x => x.startsWith('interrupt:')),
    false,
  )
  assert.ok(g.poison())
})

test('434B00 split continuation closes its prefix before actual interruption and resumes with fresh field ports', () => {
  const f = fixture()
  f.fields.set('a:335', 16)
  f.configure({ changedSource: 'changed', fatigue: 9 })
  const preparation = api.prepareOriginalAttackGoalRequest(f.host, 'a', 't', -1)
  if (preparation.kind !== 'interrupt') assert.fail('actual priority boundary required')
  assert.equal(Object.isFrozen(preparation), true)
  assert.equal(f.calls.at(-1), 'moveBlocker:a')
  assert.equal(
    f.calls.some(x => x.startsWith('interrupt:') || x.startsWith('goalSound:') || x === 'add'),
    false,
  )
  const oldField = f.host.intField,
    fresh = { ...f.host, intField: (...args: Parameters<OriginalAttackCallbacksHost['intField']>) => oldField(...args) }
  f.host.intField = () => {
    throw Error('expired prefix Source read')
  }
  const interrupted = fresh.canInterrupt('a', 3, 0, 0)
  assert.equal(api.completeOriginalAttackGoalRequest(fresh, preparation, interrupted), 1)
  assert.deepEqual(f.goalState, { target: 't', sound: -1 })
  assert.deepEqual(f.calls.slice(-8), [
    'interrupt:a:3:0:0',
    'field:changed:219',
    'goalSound:-1',
    'add',
    'field:a:335',
    'net',
    'fatigue:a',
    'runningPublishedSlot',
  ])
})
test('434B00 completed prefixes never schedule interruption and refused interruption leaves invalid sound lazy', () => {
  const refused = fixture()
  refused.configure({ start: 0 })
  assert.deepEqual(api.prepareOriginalAttackGoalRequest(refused.host, 'a', 't', NaN), { kind: 'completed', value: 0 })
  assert.equal(
    refused.calls.some(x => x.startsWith('interrupt:')),
    false,
  )
  const f = fixture(),
    preparation = api.prepareOriginalAttackGoalRequest(f.host, 'a', 't', NaN)
  if (preparation.kind !== 'interrupt') assert.fail('priority boundary required')
  const before = f.calls.length
  assert.equal(api.completeOriginalAttackGoalRequest(f.host, preparation, 0), 0)
  assert.deepEqual(f.calls.slice(before), ['clear:a'])
  assert.equal(f.goalState.sound, undefined)
})
test('434B00 continuation refuses executable metadata and invalid status before dependent field suppliers', () => {
  let touches = 0
  const getter = Object.defineProperty({}, 'kind', {
      get() {
        touches++
        return 'interrupt'
      },
    }),
    proxy = new Proxy(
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
      },
    )
  for (const input of [getter, proxy]) {
    const f = fixture()
    assert.throws(() => api.completeOriginalAttackGoalRequest(f.host, input as never, 1))
    assert.deepEqual(f.calls, [])
  }
  assert.equal(touches, 0)
  const f = fixture(),
    p = api.prepareOriginalAttackGoalRequest(f.host, 'a', 't', 0)
  if (p.kind !== 'interrupt') assert.fail('priority boundary required')
  f.calls.length = 0
  assert.throws(() => api.completeOriginalAttackGoalRequest(f.host, p, NaN))
  assert.deepEqual(f.calls, [])
})
