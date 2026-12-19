// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data scene. Each mode runs in a fresh bounded process.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const job = () => new Promise<void>(resolve => setImmediate(resolve))
const canonical = (v: any): any =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map(k => [k, canonical(v[k])]),
        )
      : v
const sections = (v: any) =>
  Object.fromEntries(
    Object.keys(v)
      .filter(k => k !== 'savedAt')
      .sort()
      .map(k => [
        k,
        crypto
          .createHash('sha256')
          .update(JSON.stringify(canonical(v[k])))
          .digest('hex'),
      ]),
  )
const mode = process.env.OPENARCANUM_SOURCE_PC_LOCATION_MODE ?? 'walk'
test('public Source PC location ' + mode + ' retains its native common path and physical body', {
  skip: process.env.OPENARCANUM_SOURCE_PC_LOCATION_MOVE !== '1',
  timeout: 270000,
}, async t => {
  const report: any = { completed: false, mode, frames: [], diagnostics: [] }
  let server: any, client: any
  try {
    assert.ok(['walk', 'run', 'interrupt'].includes(mode))
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: unknown[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_PC_LOCATION_API!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_PC_LOCATION_DATA!),
      scriptManifestPath: path.resolve('local-data/scripts/arcanum/dist/manifest.json'),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      nativeCombat: {
        profile: 'declared-source-native-combat-v1',
        actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
      },
    })
    const session = await server.start()
    clearInterval(server.timer)
    server.timer = null
    client = new api.AuthorityClient(
      { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
      {
        onSnapshot() {},
        onError(e: unknown) {
          report.diagnostics.push(String(e))
        },
      },
    )
    await client.start()
    await client.pause('0')
    await job()
    const world = server.sourceSpellWorld,
      engine = server.scripts.engine,
      native = api.readAuthorityServerNativeCombatOwners(server, world).native,
      pose = () => [server.player.base.location.x, server.player.base.location.y],
      origin = pose(),
      target = [origin[0] + (mode === 'interrupt' ? 0 : 2), origin[1] + 2],
      rows = () => api.readAuthorityOriginalSourcePcMoveStatus(world, server.player),
      current = () => server.createCheckpoint(),
      audit = () =>
        sections({
          native: world.nativeCombatCheckpoint(native, server.projectileBirths),
          actors: world.actorAnimationSnapshot(),
          overlays: api.snapshotAuthorityOriginalOverlayWords(server.eyeCandyPool),
          lights: server.objectLights.snapshot(),
          scripts: engine.snapshot(),
          resources: server.resources.snapshot(),
        })
    report.origin = origin
    report.target = target
    const input = process.env.OPENARCANUM_SOURCE_PC_LOCATION_INPUT,
      limit = Number(process.env.OPENARCANUM_SOURCE_PC_LOCATION_FRAMES ?? 80)
    assert.ok(Number.isInteger(limit) && limit > 0 && limit <= 80, 'bounded segment length')
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      await job()
      const row = rows()[0]
      assert.ok(row)
      target[0] = row.state.frames[0].targetTile.high
      target[1] = row.state.frames[0].targetTile.low
      report.freshActiveRestoreSections = 54
      report.inputSha256 = crypto.createHash('sha256').update(fs.readFileSync(input)).digest('hex')
    }
    let rehearsed = false,
      fault = false,
      probing = false,
      physicalFault = false,
      preparations = 0
    const originalPrepare = engine.prepare,
      originalWorldPrepare = engine.host.prepareFinalizedWorld
    t.mock.method(engine.host, 'prepareFinalizedWorld', function (this: any, ...args: any[]) {
      const work = Reflect.apply(originalWorldPrepare, this, args) as any
      if (!probing) return work
      assert.ok(work, 'actual native world finalizer required')
      preparations++
      if (!fault) return work
      return Object.freeze({
        rollbackBarrier: true,
        preflightApply: () => work.preflightApply(),
        apply() {
          work.apply()
          const offset = server.pcMotionOwner.sourceOffset(server.player)
          assert.deepEqual(offset, [0, 0], 'actual PC cleanup must apply before the fault')
          physicalFault = true
          throw Error('owned moving dialogue apply fault')
        },
        preflightRollback: () => work.preflightRollback(),
        rollback: () => work.rollback(),
        publish: () => work.publish(),
        discard: () => work.discard(),
      })
    })
    t.mock.method(engine, 'prepare', function (this: any, event: any) {
      if (
        mode === 'interrupt' &&
        !rehearsed &&
        event?.scriptId === 'arcanum:1330' &&
        event.attacheeId === 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json' &&
        rows().length &&
        server.pcMotionOwner.sourcePose().animation?.mode === 'walk'
      ) {
        rehearsed = true
        const prepare = () => {
            probing = true
            try {
              return Reflect.apply(originalPrepare, this, [event]) as any
            } finally {
              probing = false
            }
          },
          before = audit(),
          undo = prepare()
        assert.equal(preparations, 1)
        undo.commit()
        undo.preflightRollback()
        undo.rollback()
        server.assertHealthyWorld()
        assert.deepEqual(audit(), before)
        report.dialogueUndoOwners = 6
        let failed: any
        fault = true
        try {
          failed = prepare()
        } finally {
          fault = false
        }
        assert.throws(() => failed.commit(), /owned moving dialogue apply fault/)
        assert.equal(physicalFault, true)
        failed.rollback()
        assert.deepEqual(audit(), before)
        report.dialogueFaultOwners = 6
        report.faultAfterPhysical = true
        return prepare()
      }
      return Reflect.apply(originalPrepare, this, [event])
    })
    await client.resume('0')
    const acceptedOrigin = pose()
    let ack = await client.move('0', target, mode === 'run')
    assert.equal(ack.ok, true, ack.message)
    assert.equal(ack.status, 'accepted')
    assert.deepEqual(ack.path, [acceptedOrigin])
    assert.equal(server.movement, null)
    assert.equal(rows()[0].state.frames[0].goal, mode === 'run' ? 4 : 7)
    report.publicRequest = true
    let restored = Boolean(input)
    for (let n = 0; n < limit; n++) {
      await server.advanceSimulationAsync(server.scriptTickAt + 55)
      await job()
      server.assertHealthyWorld()
      const status = rows(),
        body = server.pcMotionOwner.sourcePose(),
        moving = body.animation?.mode === 'walk' || body.animation?.mode === 'run'
      const resource = api.readAuthorityResourceActor(server.resources, server.player)
      report.frames.push({
        n,
        health: resource.hitPoints,
        life: resource.life,
        pose: pose(),
        offset: body.screenOffset,
        mode: body.animation?.mode ?? null,
        goals: status.map((r: any) => r.state.frames.map((f: any) => f.goal)),
      })
      if (mode !== 'interrupt' && !restored && moving && body.animation.frame > 0) {
        await client.pause('0')
        await job()
        const saved = current(),
          hashes = sections(saved)
        assert.equal(saved.originalNativeCombat.image.pcMotion.profile, 'selected-source-pc16086-native-checkpoint-v1')
        await job()
        await server.advanceSimulationAsync(server.scriptTickAt + 125)
        assert.deepEqual(sections(current()), hashes)
        report.pauseSections = 55
        await job()
        server.applyCheckpoint(server.validateCheckpoint(saved))
        await job()
        assert.deepEqual(sections(current()), hashes)
        report.activeRestoreSections = 54
        const speed = new api.InventorySpeed({
          manager: server.world.entityManager,
          ownership: server.ownership,
          references: server.liveReferences,
          engine,
          world,
        })
        try {
          const beforeNotify = sections(current()),
            beforeRow = rows()[0],
            beforePose = server.pcMotionOwner.sourcePose(),
            beforeBank = sections({ path: beforeRow.path }),
            beforeState = structuredClone(beforeRow.state)
          const notify = () =>
            engine.prepareDraft((draft: any) => {
              assert.equal(speed.notify(server.player, draft).nativeReturn, 1)
              assert.equal(speed.notify(server.player, draft).nativeReturn, 1)
            })
          assert.throws(
            () =>
              engine.prepareDraft((draft: any) =>
                world.stageInventorySpeedChanged(Object.freeze({}), server.player, draft),
              ),
            /inventory speed grant/,
          )
          const undo = notify()
          undo.commit()
          undo.preflightRollback()
          undo.rollback()
          await job()
          assert.deepEqual(sections(current()), beforeNotify)
          report.inventoryUndoSections = 54
          const actual = notify()
          actual.commit()
          actual.flushEffects()
          assert.deepEqual(actual.publicationErrors, [])
          const after = rows()[0]
          beforeState.flags = (beforeState.flags | 0x80) >>> 0
          assert.equal(after.cell.key === beforeRow.cell.key, true)
          assert.deepEqual(sections({ state: after.state }), sections({ state: beforeState }))
          assert.deepEqual(sections({ path: after.path }), beforeBank)
          assert.deepEqual(server.pcMotionOwner.sourcePose(), beforePose)
          report.inventorySetOnlyFlag80 = true
        } finally {
          speed.dispose()
        }
        await client.resume('0')
        const before = rows()[0],
          state = before.state,
          due = state.dueNative,
          key = before.cell.key,
          bank = sections({ path: before.path })
        ack = await client.move('0', target, mode === 'run')
        assert.equal(ack.ok, true, ack.message)
        const same = rows()[0]
        assert.equal(same.cell.key === key, true)
        assert.equal(same.state === state, mode !== 'run')
        assert.equal(same.state.dueNative, due)
        assert.deepEqual(sections({ path: same.path }), bank)
        report.equalDestinationPreserved = true
        target[0]++
        target[1]++
        ack = await client.move('0', target, mode === 'run')
        assert.equal(ack.ok, true, ack.message)
        const changed = rows()[0]
        assert.equal(changed.cell.key === key, true)
        assert.equal(changed.state.dueNative, due)
        assert.ok(changed.path.flags & 4)
        assert.equal(changed.state.frames[0].targetTile.low, target[1])
        assert.equal(changed.state.frames[0].targetTile.high, target[0])
        report.retargetPreservedAllocation = true
        restored = true
      }
      if (n % 8 === 0)
        console.info(
          'PC_LOCATION_FRAME ' +
            JSON.stringify({ n, pose: pose(), goals: status.map((r: any) => r.state.frames.map((f: any) => f.goal)) }),
        )
      if (!status.length) break
    }
    await client.pause('0')
    await job()
    assert.equal(
      report.frames.some((r: any) => r.mode === (mode === 'run' ? 'run' : 'walk')),
      true,
      'actual native body required',
    )
    if (rows().length && process.env.OPENARCANUM_SOURCE_PC_LOCATION_NEXT) {
      const saved = current()
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_PC_LOCATION_NEXT, JSON.stringify(saved) + '\n', { flag: 'wx' })
      report.partial = true
      report.final = pose()
      report.completed = true
      assert.deepEqual(report.diagnostics, [])
      return
    }
    assert.equal(rows().length, 0, 'bounded location goal must retire')
    report.final = pose()
    report.lastCommand = server.lastCommand
    if (mode === 'interrupt') {
      assert.equal(rehearsed, true)
      assert.equal(preparations, 3)
      report.dialoguePreparations = 3
      assert.equal(
        report.frames.some((r: any) => r.offset[0] !== 0 || r.offset[1] !== 0),
        true,
      )
      assert.equal(server.lastCommand.id, ack.id)
      assert.equal(server.lastCommand.status, 'interrupted')
      report.naturalDialogueInterrupted = true
    } else {
      assert.equal(restored, true)
      assert.deepEqual(pose(), target)
      assert.equal(server.lastCommand.id, ack.id)
      assert.equal(server.lastCommand.status, 'completed')
      report.gridCrossingAndCompletion = true
    }
    const saved = current(),
      hashes = sections(saved)
    await job()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    await job()
    assert.deepEqual(sections(current()), hashes)
    report.finalRestoreSections = 54
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (e) {
    const describe = (v: any, depth = 0): any =>
      depth > 5 || !(v instanceof Error)
        ? String(v)
        : {
            message: v.message,
            stack: v.stack,
            cause: v.cause ? describe(v.cause, depth + 1) : null,
            ...(v instanceof AggregateError
              ? { errors: v.errors.slice(0, 5).map((e: unknown) => describe(e, depth + 1)) }
              : {}),
          }
    report.error = describe(e)
    report.worldFault = describe(server?.worldFault)
    report.engineFault = describe(server?.scripts?.engine?.rollbackFault)
    try {
      report.resource = server?.resources.snapshot().actors.find((r: any) => r.id === '0')
    } catch {}
    throw e
  } finally {
    client?.close()
    if (server) {
      await server.stop()
      assert.equal(server.world.entityManager.entities.size, 0)
      assert.equal(server.assetLoader.archives.length, 0)
      assert.equal(server.timer, null)
    }
    report.teardown = true
    if (process.env.OPENARCANUM_SOURCE_PC_LOCATION_REPORT)
      fs.writeFileSync(process.env.OPENARCANUM_SOURCE_PC_LOCATION_REPORT, JSON.stringify(report, null, 2) + '\n', {
        flag: 'wx',
      })
  }
})
