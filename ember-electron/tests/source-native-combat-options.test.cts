// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const {
  LOCAL_AUTHORITY_PROTOCOL_VERSION,
  LocalServerHost,
  sourceNativeCombatOptions,
  validateSourceNativeCombatPolicies,
} = require('../../dist-electron/local-server.cjs') as typeof import('../local-server.cjs')
const pcMotion = { profile: 'selected-source-pc16086-private-walk-v1' as const }
const actorId = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
const policy = () => ({
  nativeCombat: { profile: 'declared-source-native-combat-v1' as const, actorId },
  nativeCombatAi: { profile: 'module-hostile-player-v1' as const, sightRangeTiles: 20, thinkGameMs: 250 },
})

test('desktop native combat is absent by default and explicit CLI forms select the same detached policy', () => {
  assert.equal(sourceNativeCombatOptions([], undefined), undefined)
  for (const args of [
    ['--source-native-combat', actorId, '--source-native-ai'],
    ['--source-native-ai', '--source-native-combat=' + actorId],
  ]) {
    const selected = sourceNativeCombatOptions(args, pcMotion)!
    assert.deepEqual(selected, policy())
    assert.equal(
      Object.isFrozen(selected) && Object.isFrozen(selected.nativeCombat) && Object.isFrozen(selected.nativeCombatAi),
      true,
    )
  }
  const passive = sourceNativeCombatOptions(['--source-native-combat=' + actorId], pcMotion)!
  assert.equal(Object.hasOwn(passive, 'nativeCombatAi'), false)
})

test('desktop native combat refuses incomplete duplicate and malformed launch arguments', () => {
  for (const args of [
    ['--source-native-ai'],
    ['--source-native-combat'],
    ['--source-native-combat='],
    ['--source-native-ai=true'],
    ['--source-native-combat', '--source-native-ai'],
    ['--source-native-combat=' + actorId, '--source-native-combat=' + actorId],
    ['--source-native-combat=' + actorId, '--source-native-ai', '--source-native-ai'],
  ])
    assert.throws(() => sourceNativeCombatOptions(args, pcMotion))
  assert.throws(
    () => sourceNativeCombatOptions(['--source-native-combat=' + actorId], undefined),
    /requires --source-pc-walk/,
  )
  for (const id of [
    actorId.replace('/Npc/', '/../Npc/'),
    actorId + '\n',
    actorId.replace('Arcanum1-024-fixed', 'Other map'),
    actorId.replace('/Npc/', '//Npc/'),
  ]) {
    assert.throws(() => sourceNativeCombatOptions(['--source-native-combat=' + id], pcMotion), /Invalid Source native/)
  }
})

test('desktop native policy requires exact plain data and never invokes policy getters or proxy traps', () => {
  let reads = 0
  const getter = () => {
    reads++
    throw new Error('supplier must not run')
  }
  const proxy = new Proxy(
    {},
    { get: getter, ownKeys: getter, getOwnPropertyDescriptor: getter, getPrototypeOf: getter },
  )
  for (const value of [
    proxy,
    { nativeCombat: proxy },
    { ...policy(), nativeCombatAi: proxy },
    Object.defineProperty({}, 'nativeCombat', { get: getter }),
    {
      ...policy(),
      nativeCombat: Object.defineProperty({ profile: 'declared-source-native-combat-v1' }, 'actorId', { get: getter }),
    },
    {
      ...policy(),
      nativeCombatAi: Object.defineProperty(
        { profile: 'module-hostile-player-v1', thinkGameMs: 250 },
        'sightRangeTiles',
        { get: getter },
      ),
    },
    { ...policy(), extra: true },
    Object.create(policy()),
    { ...policy(), nativeCombatAi: undefined },
  ]) {
    assert.throws(() => validateSourceNativeCombatPolicies(pcMotion, value), /Invalid Source native/)
  }
  assert.equal(reads, 0)
  for (const nativeCombatAi of [
    { ...policy().nativeCombatAi, sightRangeTiles: 0 },
    { ...policy().nativeCombatAi, sightRangeTiles: 31 },
    { ...policy().nativeCombatAi, thinkGameMs: 99 },
    { ...policy().nativeCombatAi, thinkGameMs: 5001 },
    { ...policy().nativeCombatAi, thinkGameMs: NaN },
  ]) {
    assert.throws(() => validateSourceNativeCombatPolicies(pcMotion, { ...policy(), nativeCombatAi }))
  }
})

test('desktop native combat excludes the other Source motion writer before any child starts', () => {
  let forks = 0
  const base = {
    entryPath: 'unused.cjs',
    dataPath: 'unused',
    mapId: 'Arcanum1-024-fixed',
    pcMotion,
    fork: (() => {
      forks++
      throw new Error('must not start')
    }) as typeof import('node:child_process').fork,
  }
  assert.throws(
    () =>
      new LocalServerHost({
        ...base,
        ...policy(),
        npcMotion: { profile: 'source-critter-motion-v1' },
        npcRun: { profile: 'source-critter-scripted-movement-v1' },
        npcAgenda: { profile: 'source-critter-recurring-agenda-v1' },
      }),
    /cannot share a motion owner/,
  )
  assert.throws(() => new LocalServerHost({ ...base, pcMotion: undefined, ...policy() }), /requires --source-pc-walk/)
  assert.equal(forks, 0)
})

test('desktop sends frozen native policies only on the private child IPC and retains them across sessions', async t => {
  const children: FakeChild[] = [],
    supplied = policy()
  class FakeChild extends EventEmitter {
    pid = 890001 + children.length
    stdout = new EventEmitter()
    stderr = new EventEmitter()
    connected = true
    messages: { type: string; config?: Record<string, unknown> }[] = []
    send(message: { type: string; config?: Record<string, unknown> }, callback?: (error: Error | null) => void) {
      this.messages.push(message)
      callback?.(null)
      if (message.type === 'start')
        queueMicrotask(() =>
          this.emit('message', {
            type: 'ready',
            protocolVersion: LOCAL_AUTHORITY_PROTOCOL_VERSION,
            url: 'http://127.0.0.1:12345',
            mapId: 'Arcanum1-024-fixed',
          }),
        )
      else if (message.type === 'stop')
        queueMicrotask(() => {
          this.connected = false
          this.emit('exit', 0, null)
          this.emit('close', 0, null)
        })
      return true
    }
    kill() {
      throw new Error('graceful close is required')
    }
  }
  const host = new LocalServerHost({
    entryPath: 'unused.cjs',
    dataPath: 'unused',
    mapId: 'Arcanum1-024-fixed',
    pcMotion,
    ...supplied,
    fork: (() => {
      const child = new FakeChild()
      children.push(child)
      queueMicrotask(() => child.emit('spawn'))
      return child
    }) as unknown as typeof import('node:child_process').fork,
  })
  t.after(() => host.stop())
  supplied.nativeCombat.actorId = 'changed-after-construction'
  supplied.nativeCombatAi.sightRangeTiles = 1
  for (let i = 0; i < 2; i++) {
    const session = await host.start(),
      config = children[i]!.messages[0]!.config!
    assert.deepEqual({ nativeCombat: config.nativeCombat, nativeCombatAi: config.nativeCombatAi }, policy())
    for (const key of ['nativeCombat', 'nativeCombatAi']) {
      assert.equal(Object.hasOwn(session, key), false)
      assert.equal(Object.hasOwn(host.getState(), key), false)
      assert.equal(Object.isFrozen(config[key]), true)
    }
    await host.stop()
    assert.equal(host.getState().state, 'stopped')
  }
  assert.equal(children.length, 2)
})
