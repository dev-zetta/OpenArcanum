// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { fork } = require('node:child_process') as typeof import('node:child_process')
const { once, EventEmitter } = require('node:events') as typeof import('node:events')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const fs = require('node:fs') as typeof import('node:fs')
const { tmpdir } = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const setting = (name: string) => process.env['OPENARCANUM_INDEPENDENT_DAGGER_' + name]

async function checkpointDigest(filename: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(filename)) hash.update(chunk)
  return hash.digest('hex')
}

async function loadClient() {
  const { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `
    export {default as ClientEngine} from './client/ClientEngine'
    export {default as AuthorityClient} from './client/network/AuthorityClient'
  `,
      resolveDir: path.resolve('@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const filename = path.join(__dirname, 'recovered-dagger-client.cjs')
  const compiled = new Module(filename, module) as InstanceType<typeof Module> & {
    _compile(text: string, filename: string): void
  }
  compiled.filename = filename
  compiled.paths = module.paths
  compiled._compile(output.outputFiles[0]!.text, filename)
  return compiled.exports
}

for (const [mode, label, inputSetting, fatigueCase] of [
  ['walk', 'Walk', 'ARMED_WALK_INPUT', 'none'],
  ['run', 'Run', 'ARMED_RUN_INPUT', 'none'],
  ['run', 'Run', 'ARMED_RUN_FATIGUE_INPUT', 'spend'],
  ['run', 'Run', 'ARMED_RUN_EXHAUSTION_INPUT', 'exhaust'],
  ['run', 'Run', 'ARMED_RUN_EXHAUSTION_RELOAD_INPUT', 'exhaust-reload'],
  ['run', 'Run', 'ARMED_RUN_EXHAUSTION_FRESH_INPUT', 'exhaust-fresh'],
] as const) {
  const fresh = fatigueCase === 'exhaust-fresh',
    reloads = fresh || fatigueCase === 'exhaust-reload'
  const spendsFatigue = fatigueCase !== 'none',
    exhausts = reloads || fatigueCase === 'exhaust'
  const attackAfter = fresh
    ? 'recovery and checkpoint load on a fresh server'
    : reloads
      ? 'recovery and checkpoint reload'
      : exhausts
        ? 'recovery'
        : 'arrival'
  test(`the recovered dagger stays ${exhausts ? 'equipped through Run exhaustion' : 'drawn during ' + label + (spendsFatigue ? ' that spends fatigue' : '')} and hits on the first NPC click after ${attackAfter}`, {
    skip: !setting(inputSetting),
    timeout: spendsFatigue ? 900000 : 360000,
  }, async t => {
    const input = setting(inputSetting),
      api = setting('API'),
      data = setting('RECOVERED_EQUIP_DATA')
    const itemId = setting('WEAPON'),
      targetId = setting('ACTOR')
    assert.ok(
      input && api && data && itemId && targetId,
      'the local save and its matching campaign fixture are required',
    )
    const { ClientEngine, AuthorityClient } = await loadClient()
    const saveDirectory = reloads ? fs.mkdtempSync(path.join(tmpdir(), 'recovered-dagger-')) : undefined
    const checkpoint = saveDirectory ? path.join(saveDirectory, 'checkpoint.json') : input
    if (saveDirectory) {
      t.after(() => fs.rmSync(saveDirectory, { recursive: true, force: true }))
      fs.copyFileSync(input, checkpoint, fs.constants.COPYFILE_EXCL)
    }
    // The desktop authority and client normally have independent heaps.
    const startAuthority = () => {
      const host = fork(
        path.join(__dirname, 'fixtures/recovered-dagger-authority.cts'),
        [api, data, checkpoint, targetId],
        {
          execArgv: ['--max-old-space-size=512', '--max-semi-space-size=8', '--expose-gc'],
          stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
        },
      )
      t.after(() => {
        if (host.exitCode === null && host.signalCode === null) host.kill()
      })
      const exited = once(host, 'exit')
      const receive = async () => {
        const reply = await Promise.race([
          once(host, 'message').then(([reply]) => reply),
          exited.then(([code, signal]) => {
            throw new Error('Campaign authority exited before replying: ' + (signal ?? code))
          }),
        ])
        assert.equal(reply.error, undefined, reply.error)
        return reply
      }
      return {
        pid: host.pid,
        receive,
        async read(action: string, elapsed?: number) {
          const reply = receive()
          host.send({ action, elapsed })
          return (await reply).state
        },
        async stop() {
          if (host.connected) host.send({ action: 'stop' })
          return await exited
        },
      }
    }
    const createClient = () => {
      const client = Object.create(ClientEngine.prototype)
      Object.assign(client, {
        options: { standaloneMode: true },
        gameEngine: { events: new EventEmitter() },
        ready: true,
        stopped: false,
        player: { id: '0', base: { location: null } },
        scene: { setCameraLocation() {} },
      })
      client.applyAuthoritySnapshot = (frame: import('../src/client/ClientTypes').AuthoritySnapshot) => {
        client.authorityState = frame
        client.combatSession?.observe(frame.combat, frame)
        const actor = frame.actors.find(actor => actor.id === client.player.id)
        if (actor) client.player.base.location = actor.location
        client.reconcileCheckpoint()
        const pending = client.movement,
          command = actor?.lastCommand
        if (!pending || !command || command.id !== pending.commandId) return
        // The received snapshot settles movement immediately in the headless client.
        if (command.status === 'completed') {
          client.movement = null
          pending.resolve({ commandId: command.id, path: pending.path })
        } else if (command.status === 'interrupted') {
          client.movement = null
          pending.reject(
            Object.assign(new Error(command.message ?? 'Campaign movement interrupted'), { code: command.code }),
          )
        }
      }
      return client
    }
    let client = createClient(),
      authority = startAuthority()
    let owner: InstanceType<typeof AuthorityClient> | undefined
    const protocolErrors: string[] = []
    const frameWallMs: number[] = []
    const read = async (action = 'state', elapsed?: number) => {
      const frame = await authority.read(action, elapsed)
      if (action === 'step') frameWallMs.push(frame.stepWallMs)
      return frame
    }
    const connect = async () => {
      const { session } = await authority.receive()
      const socket = (client.authority = new AuthorityClient(session, {
        onSnapshot: client.applyAuthoritySnapshot,
        onError: (error: Error) => protocolErrors.push(error.message),
      }))
      owner = socket
      await socket.start()
      client.activeMapEpoch = client.authorityState.mapEpoch
    }
    const disconnect = () => {
      client.combatSession?.dispose()
      owner?.close()
      owner = undefined
    }
    let exit: unknown[]
    try {
      await connect()
      await owner.pause(client.player.id)
      if (reloads) await client.loadCheckpoint()
      else await owner.load(client.player.id)
      await owner.resume(client.player.id)
      await client.refreshCombat()
      const loaded = await read()
      assert.equal(loaded.weapon, itemId)
      assert.equal(loaded.stance, false)
      assert.ok(loaded.clock > 176400000, 'both original decay deadlines have passed')

      const submitMove = owner.move.bind(owner)
      let moveReply: Promise<{ status: string }> | undefined
      owner.move = (...args: unknown[]) => (moveReply = submitMove(...args))
      const submittedMove = () => moveReply
      const movementTimings: { gait: string; armed: boolean; ackWallMs: number; settledWallMs: number }[] = []
      const move = async (
        destination: readonly [number, number],
        armed: boolean,
        gait: 'walk' | 'run' = 'walk',
        expectExhaustion = false,
      ) => {
        client.setMovementMode(gait)
        let complete = false,
          failure: unknown,
          sawGait = false
        moveReply = undefined
        const started = performance.now()
        let settledWallMs = 0
        const settle = () => {
          settledWallMs = performance.now() - started
          complete = true
        }
        const arrival = client.moveAuthoritativePlayer([...destination]).then(settle, (error: unknown) => {
          failure = error
          settle()
        })
        const acknowledgement = submittedMove()
        if (!acknowledgement) await arrival
        if (failure) throw failure
        assert.ok(acknowledgement, 'client did not submit movement')
        assert.equal((await acknowledgement).status, 'accepted')
        const ackWallMs = performance.now() - started
        assert.ok(client.movement, 'client did not retain the accepted movement')
        for (let i = 0; i < 90 && !complete; i++) {
          const frame = await read('step', sawGait ? 250 : 50)
          assert.equal(frame.stance, armed)
          assert.equal(frame.weapon, itemId)
          if (frame.pose.animation?.mode === gait) sawGait = true
        }
        if (
          failure &&
          !(
            expectExhaustion &&
            failure instanceof Error &&
            'code' in failure &&
            failure.code === 'MOVEMENT_INTERRUPTED'
          )
        )
          throw failure
        assert.equal(complete, true, `campaign ${gait} did not settle`)
        await arrival
        assert.equal(sawGait, true, `expected a native ${gait} pose`)
        movementTimings.push({ gait, armed, ackWallMs, settledWallMs })
      }
      const origin: [number, number] = loaded.position
      // The corridor north of the recovered save allows five tile crossings.
      const approach: [number, number] = spendsFatigue ? [origin[0], origin[1] - 5] : [origin[0] - 1, origin[1]]
      await move(approach, false, spendsFatigue ? 'run' : 'walk')
      if (exhausts) {
        // The damage host prepares one remaining point while unworn. Equip
        // the same inventory instance before the run, through the client.
        await owner.unequip(client.player.id, 'weapon', client.authorityState.revision)
        const prepared = await read('near-exhaustion')
        assert.equal(prepared.playerVitals.life, 'conscious')
        assert.equal(prepared.playerVitals.fatiguePoints, 1)
        await owner.equip(client.player.id, itemId, 'weapon', client.authorityState.revision)
      }
      await owner.combatMode(client.player.id, true, client.authorityState.revision)
      const departure = spendsFatigue ? await read() : undefined
      if (departure) {
        assert.deepEqual(departure.position, approach)
        if (exhausts) assert.equal(departure.playerVitals.fatiguePoints, 1)
      }
      await move(origin, true, mode, exhausts)
      const arrived = await read()
      if (!exhausts) assert.deepEqual(arrived.position, origin)
      const assertArmed = (frame: typeof arrived) => {
        assert.equal(frame.stance, true)
        assert.equal(frame.weapon, itemId)
      }
      assertArmed(arrived)
      assert.equal(arrived.activeStrikes, 0)
      assert.equal(arrived.pose.animation, null)
      if (departure) {
        assert.equal(arrived.playerVitals.life, exhausts ? 'unconscious' : 'conscious')
        assert.equal(arrived.playerVitals.fatiguePoints, departure.playerVitals.fatiguePoints - 1)
        assert.equal(arrived.playerVitals.fatigueSequence, departure.playerVitals.fatigueSequence + 1)
        console.info(
          exhausts ? 'Armed Run spent the final fatigue point' : 'Armed Run spent one fatigue point before arrival',
        )
      }
      let ready = arrived,
        recovery: Record<string, unknown> | undefined
      if (exhausts) {
        let prone = arrived
        for (let i = 0; i < 80 && prone.knockdownActive; i++) {
          prone = await read('step', 50)
          assertArmed(prone)
          assert.equal(prone.playerVitals.life, 'unconscious')
        }
        assert.equal(prone.knockdownActive, false)
        assert.equal(prone.pose.knockdown?.animation, 'FallDown')
        const wake = await read('recover')
        assertArmed(wake)
        assert.ok(wake.recoveryDue > prone.clock)
        assert.equal(wake.clock, wake.recoveryDue)
        assert.equal(wake.playerVitals.life, 'conscious')
        assert.ok(wake.playerVitals.fatiguePoints > 0)
        let sawGetUp = wake.pose.knockdown?.animation === 'GetUp'
        ready = wake
        for (let i = 0; i < 80 && ready.knockdownActive; i++) {
          ready = await read('step', 50)
          assertArmed(ready)
          sawGetUp ||= ready.pose.knockdown?.animation === 'GetUp'
        }
        assert.equal(sawGetUp, true)
        assert.equal(ready.knockdownActive, false)
        assert.equal(ready.pose.knockdown, undefined)
        assert.ok(ready.pose.stand, 'expected a native standing pose after GetUp')
        assert.equal(ready.playerVitals.life, 'conscious')
        assert.equal(ready.activeStrikes, 0)
        recovery = {
          collapsedAt: arrived.position,
          recoveryDue: wake.recoveryDue,
          recoveredAt: ready.position,
          recoveryFatigue: wake.playerVitals.fatiguePoints,
          fallDown: true,
          getUp: true,
        }
        console.info('Original fatigue recovery completed GetUp with the dagger still equipped')
      }

      let checkpointReplay: Record<string, unknown> | undefined
      if (reloads) {
        await owner.pause(client.player.id)
        const savedState = await read()
        assertArmed(savedState)
        assert.equal(savedState.playerVitals.life, 'conscious')
        assert.ok(savedState.playerVitals.fatiguePoints > 0 && savedState.pose.stand)
        const beforeSave = await checkpointDigest(checkpoint)
        const saved = await client.saveCheckpoint()
        assert.equal(saved.kind, 'save')
        const savedDigest = await checkpointDigest(checkpoint)
        assert.notEqual(savedDigest, beforeSave)
        const savedByPid = authority.pid
        if (fresh) {
          disconnect()
          assert.deepEqual(
            await authority.stop(),
            [0, null],
            'the saving authority must exit before a fresh one starts',
          )
          client = createClient()
          authority = startAuthority()
          assert.ok(
            savedByPid && authority.pid && authority.pid !== savedByPid,
            'load must use a different authority process',
          )
          await connect()
          await owner.pause(client.player.id)
          const boot = await read()
          assert.ok(boot.clock < savedState.clock, 'fresh authority must begin before the saved campaign time')
        }
        const previousEpoch = client.authorityState.scriptEpoch
        const restored = await client.loadCheckpoint()
        assert.equal(restored.kind, 'load')
        assert.equal(restored.savedAt, saved.savedAt)
        assert.equal(client.authorityState.scriptEpoch, previousEpoch + 1)
        assert.equal(await checkpointDigest(checkpoint), savedDigest)
        ready = await read()
        assertArmed(ready)
        assert.deepEqual(ready.position, savedState.position)
        assert.deepEqual(ready.playerVitals, savedState.playerVitals)
        assert.deepEqual(ready.vitals, savedState.vitals)
        assert.equal(ready.clock, savedState.clock)
        assert.equal(ready.knockdownActive, false)
        assert.equal(ready.pose.knockdown, undefined)
        assert.ok(ready.pose.stand)
        assert.equal(ready.activeStrikes, 0)
        await owner.resume(client.player.id)
        checkpointReplay = {
          sha256: savedDigest,
          savedAt: saved.savedAt,
          loadedScriptEpoch: previousEpoch + 1,
          ...(fresh ? { savedByPid, loadedByPid: authority.pid } : {}),
          restoredPosition: ready.position,
          restoredFatigue: ready.playerVitals.fatiguePoints,
        }
        console.info('Checkpoint restored the recovered player with the dagger still equipped')
      }

      const clicks: string[] = []
      const attack = client.attackTarget.bind(client)
      let attackRequest: Promise<{ phase: string }> | undefined
      client.attackTarget = (id: string) => {
        clicks.push(id)
        return (attackRequest = attack(id))
      }
      const clickedAt = performance.now()
      client.onObjectClick({ data: { sourcePath: targetId } })
      for (let i = 0; i < 200 && !attackRequest; i++) await new Promise(resolve => setTimeout(resolve, 5))
      assert.ok(attackRequest, 'the first NPC click did not submit an attack')
      assert.equal((await attackRequest).phase, 'attacking')
      const attackAckWallMs = performance.now() - clickedAt
      assert.deepEqual(clicks, [targetId])
      let frame = await read(),
        contact: typeof frame | undefined,
        seeded = false
      let attackContactWallMs = 0
      assert.deepEqual(frame.vitals, ready.vitals)
      for (let i = 0; i < 110 && frame.activeStrikes; i++) {
        frame = await read('step', contact ? 250 : 15)
        const pose = frame.pose.attack
        if (pose?.weapon === 2 && pose.frame < 3) {
          assert.deepEqual(frame.vitals, ready.vitals)
          if (pose.frame === 2 && !seeded) {
            await read('seed')
            seeded = true
          }
        }
        if (!contact && pose?.weapon === 2 && pose.frame === 3) {
          contact = frame
          attackContactWallMs = performance.now() - clickedAt
        }
      }
      assert.equal(frame.activeStrikes, 0)
      assert.equal(frame.weapon, itemId)
      assert.ok(contact, 'expected contact from the recovered dagger')
      const damage = ready.vitals.hitPoints - contact.vitals.hitPoints,
        fatigue = ready.vitals.fatiguePoints - contact.vitals.fatiguePoints
      assert.deepEqual([damage, fatigue], [2, 1])
      assert.deepEqual(frame.vitals, contact.vitals)
      assert.deepEqual(protocolErrors, [])
      const report = setting('REPORT')
      if (report)
        fs.writeFileSync(
          report,
          JSON.stringify(
            {
              itemId,
              targetId,
              approach,
              arrival: arrived.position,
              ...(departure
                ? {
                    runFatigueBefore: departure.playerVitals.fatiguePoints,
                    runFatigueAfter: arrived.playerVitals.fatiguePoints,
                  }
                : {}),
              ...(recovery ? { recovery } : {}),
              ...(checkpointReplay ? { checkpoint: checkpointReplay } : {}),
              timing: {
                movement: movementTimings,
                attack: { ackWallMs: attackAckWallMs, contactWallMs: attackContactWallMs },
                frameWallMs,
              },
              ['armed' + label]: true,
              clicks: clicks.length,
              frame: 3,
              damage,
              fatigue,
              authorityCpuMs: frame.cpuMs,
            },
            null,
            2,
          ) + '\n',
        )
    } finally {
      disconnect()
      exit = await authority.stop()
    }
    assert.deepEqual(exit, [0, null])
  })
}

export type {}
