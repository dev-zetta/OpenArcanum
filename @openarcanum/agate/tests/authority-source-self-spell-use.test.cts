// SPDX-License-Identifier: GPL-3.0-or-later
// Self-targeted public Use and actual49/1B goals in a genuine original-data
// world. An owned SDK script creates the wound; every retail module is copied
// unchanged. The derived world changes only the map spawn near William.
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
const phase = process.env.OPENARCANUM_SOURCE_SELF_SPELL_USE_PHASE ?? 'producer'
test((phase.startsWith('overlap') ? 'Source item-spell batch ' : 'public self-target Salve and Invigorator ') +
  phase +
  ' retains genuine casting, effects and checkpoint ownership', {
  skip: process.env.OPENARCANUM_SOURCE_SELF_SPELL_USE !== '1',
  timeout: 270000,
}, async t => {
  const report: any = {
      completed: false,
      segment: phase,
      scope: phase.startsWith('overlap')
        ? 'Actual Source49/1B item-spell batch with genuine held sources and consumption; mixed150/189 execution or pending189 NoStack refusal, public busy guard, queue undo/fault, pause and54-section pending/active restoration. No extra player action queuing, full-duration, motion, GPU or Wine claim.'
        : 'Public original-data SELF Salve/Invigorator Use, actual49/1B casting and436F30 inventory-speed propagation, genuine SCR60 injury, full-health item-specific eligibility, consumed source, NoStack and type5 expiry. Bounded producer/advance/expiry segments join through unmodified54-section checkpoints. Authored fixture spawn is one tile from William. Existing normalized overlay timing; no native Goal46 clock, audio, GPU or Wine parity claim.',
    },
    diagnostics: string[] = []
  let server: any, client: any, latest: any, scriptDirectory: string | undefined
  const mark = (phase: string) => {
    report.phase = phase
    console.info('SELF_SPELL_USE_PHASE ' + phase)
  }
  try {
    const logError = console.error.bind(console)
    t.mock.method(console, 'error', (...args: unknown[]) => {
      diagnostics.push(args.map(String).join(' '))
      logError(...args)
    })
    assert.ok(
      [
        'producer',
        'advance',
        'expiry',
        'overlap',
        'overlap-restored',
        'overlap-no-stack',
        'overlap-no-stack-restored',
      ].includes(phase),
      'explicit bounded segment',
    )
    const wall = performance.now()
    t.mock.method(performance, 'now', () => wall)
    const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_SELF_SPELL_USE_API!))
    // An isolated copy retains every retail module byte. Only the owned damage
    // driver is added, so the wound reaches the production SCR60 coordinator.
    const manifestPath = path.resolve(process.env.OPENARCANUM_SOURCE_SELF_SPELL_USE_SCRIPTS!),
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')),
      directory = path.dirname(manifestPath)
    scriptDirectory = fs.mkdtempSync(path.join(process.env.TMPDIR!, 'source-self-spell-scripts-'))
    const copied = new Map<string, string>()
    for (const row of manifest.scripts)
      for (const [name, sha] of [
        [row.source, row.sourceSha256],
        [row.compiled, row.sha256],
      ])
        copied.set(name, sha)
    for (const row of manifest.files ?? []) copied.set(row.path, row.sha256)
    const digest = (b: Uint8Array | string) => crypto.createHash('sha256').update(b).digest('hex')
    for (const [name, sha] of copied) {
      const bytes = fs.readFileSync(path.join(directory, name))
      assert.equal(digest(bytes), sha)
      const output = path.join(scriptDirectory, name)
      fs.mkdirSync(path.dirname(output), { recursive: true })
      fs.writeFileSync(output, bytes, { flag: 'wx' })
    }
    const source =
      "import type {ServerScriptContext} from '@openarcanum/script-api';\nexport default {id:'owned:self-spell-wound',name:'Self spell wound',realm:'server',entryPoints:{0(ctx:ServerScriptContext){ctx.game.actions.damage(ctx.playerObject,5,3);return {kind:'run-default'}}}};\n"
    const { transform } = await import('esbuild'),
      compiled = (await transform(source, { loader: 'ts', format: 'cjs', target: 'node24' })).code
    fs.writeFileSync(path.join(scriptDirectory, 'self-wound.ts'), source, { flag: 'wx' })
    fs.writeFileSync(path.join(scriptDirectory, 'self-wound.cjs'), compiled, { flag: 'wx' })
    manifest.scripts.push({
      id: 'owned:self-spell-wound',
      realm: 'server',
      source: 'self-wound.ts',
      compiled: 'self-wound.cjs',
      sourceSha256: digest(source),
      sha256: digest(compiled),
    })
    fs.writeFileSync(path.join(scriptDirectory, 'manifest.json'), JSON.stringify(manifest) + '\n', { flag: 'wx' })
    report.scriptFixture = {
      originalManifest: digest(fs.readFileSync(manifestPath)),
      retailModules: manifest.scripts.length - 1,
      copiedFiles: copied.size,
      driverSource: digest(source),
      driverCompiled: digest(compiled),
    }
    server = api.createAuthorityServer({
      dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_SELF_SPELL_USE_DATA!),
      scriptManifestPath: path.join(scriptDirectory, 'manifest.json'),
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
        onSnapshot(s: any) {
          latest = s
        },
        onError(e: unknown) {
          diagnostics.push(String(e))
        },
      },
    )
    await client.start()
    assert.equal((await client.pause('0')).ok, true)
    await job()
    const engine = server.scripts.engine,
      current = () => server.createCheckpoint(),
      targetId = '0',
      otherTargetId = 'Arcanum1-024-fixed/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json',
      target = server.player,
      read = () => api.readAuthorityResourceActor(server.resources, target),
      count = () => server.resources.readOriginalEffects(target).filter((r: any) => r.id === 318).length,
      lanes = () =>
        server.eyeCandyPool
          .currentWordLanes()
          .filter((r: any) => r.actorId === targetId && r.nativeSpell?.definitionId === 1136),
      frame = async () => {
        await server.advanceSimulationAsync(server.scriptTickAt + 125)
        await job()
        server.assertHealthyWorld()
      },
      inventory = async () => {
        const ack = await client.inventory('0')
        assert.equal(ack.ok, true, ack.message)
        return ack.result
      },
      use = async (id: string) => {
        await client.resume('0')
        try {
          const ack = await client.useItem('0', id, targetId, server.revision)
          assert.equal(ack.ok, true, ack.message)
          assert.equal(ack.result.defaultAction, 'run')
          return ack
        } finally {
          await client.pause('0')
          await job()
        }
      },
      drainCast = async () => {
        await client.resume('0')
        let n = 0
        while (server.originalSpellCasting.hasPending()) {
          assert.ok(n++ < 8, 'bounded native casting goals')
          await frame()
        }
        await client.pause('0')
        await job()
        return n
      },
      publish = (tx: any) => {
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        server.publish()
      },
      save = (key: string) => {
        if (process.env[key]) fs.writeFileSync(process.env[key]!, JSON.stringify(current()) + '\n', { flag: 'wx' })
      }
    assert.ok(target)
    const base = read()
    assert.equal(count(), 0)
    const input = process.env.OPENARCANUM_SOURCE_SELF_SPELL_USE_INPUT,
      activeInput = phase === 'advance' || phase === 'expiry'
    assert.ok(!activeInput || input, 'advance/expiry require a genuine prior checkpoint')
    if (input) {
      const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(current()), sections(saved))
      await job()
      report.freshRestoreSections = 54
      server.publish()
      await client.pause('0')
      await job()
      mark(activeInput ? 'fresh-active-restored' : 'fresh-pending-restored')
    } else if (phase === 'overlap' || phase === 'overlap-no-stack') {
      const ids: string[] = []
      publish(
        engine.prepareDraft((draft: any) => {
          for (const prototype of [phase === 'overlap' ? 10059 : 10114, 10114])
            ids.push(
              server.itemBirths.create(
                prototype,
                'Arcanum1-024-fixed',
                [server.player.base.location.x, server.player.base.location.y],
                draft,
              ),
            )
        }),
      )
      await job()
      for (const id of ids) {
        await client.resume('0')
        try {
          const ack = await client.pickup('0', id, server.revision)
          assert.equal(ack.ok, true, ack.message)
        } finally {
          await client.pause('0')
          await job()
        }
      }
      if (phase === 'overlap') {
        publish(
          engine.prepare({
            scriptId: 'owned:self-spell-wound',
            entryLine: 0,
            attachmentPoint: 1,
            triggererId: '0',
            attacheeId: null,
            extraId: null,
            playerId: '0',
          }),
        )
        await job()
        assert.equal(read().hitPoints, base.maxHitPoints - 5)
        report.scriptApiWound = true
      }
      await use(ids[0]!)
      assert.equal(server.originalSpellCasting.hasPending(), true)
      assert.equal(count(), 0)
    } else {
      assert.equal(phase, 'producer', 'overlap restoration requires a real prior checkpoint')
      const ids: string[] = []
      publish(
        engine.prepareDraft((draft: any) => {
          for (const prototype of [10059, 10059, 10114, 10114])
            ids.push(
              server.itemBirths.create(
                prototype,
                'Arcanum1-024-fixed',
                [server.player.base.location.x, server.player.base.location.y],
                draft,
              ),
            )
        }),
      )
      await job()
      for (const id of ids) {
        await client.resume('0')
        try {
          const ack = await client.pickup('0', id, server.revision)
          assert.equal(ack.ok, true, ack.message)
        } finally {
          await client.pause('0')
          await job()
        }
      }
      publish(
        engine.prepare({
          scriptId: 'owned:self-spell-wound',
          entryLine: 0,
          attachmentPoint: 1,
          triggererId: '0',
          attacheeId: null,
          extraId: null,
          playerId: '0',
        }),
      )
      await job()
      assert.equal(read().hitPoints, base.maxHitPoints - 5)
      report.scriptApiWound = true
      assert.deepEqual((await inventory()).items.find((r: any) => r.id === ids[0]).use.targetIds, [
        targetId,
        otherTargetId,
      ])
      await use(ids[0]!)
      assert.equal(server.originalSpellCasting.hasPending(), true)
      await drainCast()
      assert.equal(read().hitPoints, base.maxHitPoints)
      report.publicSalveHealed = true
      mark('salve-healed')
      await client.resume('0')
      for (let n = 0; n < 16; n++) await frame()
      await client.pause('0')
      await job()
      const view = await inventory(),
        salve = view.items.find((r: any) => r.id === ids[1]),
        invigorator = view.items.find((r: any) => r.id === ids[2])
      assert.deepEqual(salve.use.targetIds, [otherTargetId])
      assert.deepEqual(invigorator.use.targetIds, [targetId, otherTargetId])
      assert.equal(
        view.useTargets.some((r: any) => r.id === targetId),
        true,
      )
      report.fullHealthProjection = true
      const before = sections(current())
      await job()
      const attempt = (fault: boolean) =>
        engine.prepareDraft((draft: any) => {
          const item = server.world.entityManager.entities.get(ids[2])
          server.sourceSpellWorld.backend.assertUseReady(target, draft, 189)
          assert.deepEqual(server.originalSpellCasting.stageItemUsed(item, target, draft), {
            admitted: 1,
            started: 1,
            refused: 0,
          })
          server.originalSpellRuns.stageConsumed(item, draft)
          server.items.destroy(ids[2], draft, {
            scriptId: 'engine:use-rollback-check',
            attacheeId: ids[2],
            triggererId: '0',
            playerId: '0',
          })
          if (fault)
            draft.enlist({
              apply() {
                throw Error('owned item-use apply fault')
              },
              rollback() {},
            })
        })
      {
        const undo = attempt(false)
        undo.commit()
        assert.equal(server.originalSpellCasting.hasPending(), true)
        undo.preflightRollback()
        undo.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.useCommittedUndoSections = 54
      {
        const failed = attempt(true)
        assert.throws(() => failed.commit(), /owned item-use apply fault/)
        failed.rollback()
      }
      await job()
      assert.deepEqual(sections(current()), before)
      await job()
      report.useLateFaultSections = 54
      await use(ids[2]!)
      assert.equal(server.ownership.itemView(ids[2]).destroyed, true)
      assert.equal(server.originalSpellCasting.hasPending(), true)
      assert.equal(count(), 0)
      report.publicInvigoratorConsumed = true
      mark('public-cast-pending')
      const pending = current(),
        hashes = sections(pending)
      assert.equal(pending.originalSpellCasting.goals.slots.length, 1)
      assert.equal(pending.originalSpellRuns.pool.cells.find((r: any) => r?.definitionId === 189).sourceType, -1)
      save('OPENARCANUM_SOURCE_SELF_SPELL_USE_PENDING')
      for (const mutation of [
        (bad: any) => {
          bad.originalSpellCasting.bindings = []
        },
        (bad: any) => {
          bad.originalNativeCombat.image.scheduler.cells.find((r: any) => r.lane === 'spell').subject = targetId
        },
      ]) {
        const bad = structuredClone(pending)
        mutation(bad)
        assert.throws(() => server.validateCheckpoint(bad), /checkpoint/)
        await job()
        assert.deepEqual(sections(current()), hashes)
        await job()
      }
      report.invalidPendingPayloadsRejected = 2
      await job()
      server.applyCheckpoint(server.validateCheckpoint(pending))
      await job()
      assert.deepEqual(sections(current()), hashes)
      await job()
      report.pendingSameServerRestoreSections = 54
      mark('pending-restored')
    }
    if (phase.startsWith('overlap')) {
      const noStack = phase.includes('no-stack'),
        restored = phase.endsWith('restored')
      assert.equal(count(), 0)
      if (!restored) {
        const held = (await inventory()).items.filter((r: any) => r.prototypeId === 10134)
        assert.equal(held.length, 1)
        const before = sections(current())
        await job()
        await client.resume('0')
        try {
          await assert.rejects(() => client.useItem('0', held[0].id, targetId, server.revision), {
            code: 'CASTING_BUSY',
          })
        } finally {
          await client.pause('0')
          await job()
        }
        assert.deepEqual(sections(current()), before)
        await job()
        report.publicCastBusyPreserved = true
        // Original engine batch/nested ItemUsed dispatch, not another player input.
        // Use real held sources and the ordinary consumption/ownership transaction.
        const stage = (fault: boolean) =>
          engine.prepareDraft((draft: any) => {
            const item = server.world.entityManager.entities.get(held[0].id)
            server.sourceSpellWorld.backend.assertUseReady(target, draft, 189)
            assert.deepEqual(server.originalSpellCasting.stageItemUsed(item, target, draft), {
              admitted: 1,
              started: 1,
              refused: 0,
            })
            server.originalSpellRuns.stageConsumed(item, draft)
            server.items.destroy(held[0].id, draft, {
              scriptId: 'engine:overlapping-item-used',
              attacheeId: held[0].id,
              triggererId: '0',
              playerId: '0',
            })
            if (fault)
              draft.enlist({
                apply() {
                  throw Error('owned overlapping item apply fault')
                },
                rollback() {},
              })
          })
        const undo = stage(false)
        undo.commit()
        assert.equal(server.ownership.itemView(held[0].id).destroyed, true)
        undo.preflightRollback()
        undo.rollback()
        await job()
        assert.deepEqual(sections(current()), before)
        await job()
        report.batchQueueUndoSections = 54
        const failed = stage(true)
        assert.throws(() => failed.commit(), /owned overlapping item apply fault/)
        failed.rollback()
        await job()
        assert.deepEqual(sections(current()), before)
        await job()
        report.batchQueueFaultSections = 54
        publish(stage(false))
        await job()
        assert.equal(server.ownership.itemView(held[0].id).destroyed, true)
      }
      const pending = current(),
        hashes = sections(pending),
        slots = pending.originalSpellRuns.runs.map((r: any) => r.slot)
      assert.equal(pending.originalSpellCasting.goals.slots.length, 2)
      assert.equal(slots.length, 2)
      assert.equal(pending.originalNativeCombat.image.scheduler.cells.filter((r: any) => r.lane === 'spell').length, 2)
      report.overlapGoals = 2
      save('OPENARCANUM_SOURCE_SELF_SPELL_USE_TWIN_PENDING')
      await job()
      server.applyCheckpoint(server.validateCheckpoint(pending))
      await job()
      assert.deepEqual(sections(current()), hashes)
      await job()
      report.pendingSameServerRestoreSections = 54
      await frame()
      assert.deepEqual(sections(current()), hashes)
      await job()
      report.pendingPausePreserved = true
      mark('overlapping-goals-restored')
      report.castingFrames = await drainCast()
      assert.equal(count(), noStack ? 0 : 25)
      assert.equal(lanes().length, noStack ? 0 : 2)
      assert.equal(read().hitPoints, base.maxHitPoints + (noStack ? 0 : 25))
      assert.equal(read().fatiguePoints, base.maxFatigue + (noStack ? 0 : 25))
      // Rehearse the actual retail heartbeat at its production call site.
      // These defining-owner DATA reads require the genuine World/Native/factory
      // tuple and a completed common boundary. They do not call the public save
      // path, which additionally requires pause and invalidates dialogue.
      const rehearseTurn = process.env.OPENARCANUM_SOURCE_SELF_SPELL_TURN_REPLAY === '1'
      const world = server.sourceSpellWorld,
        owners = api.readAuthorityServerNativeCombatOwners(server, world),
        audit = () =>
          sections({
            native: world.nativeCombatCheckpoint(owners.native, server.projectileBirths),
            actors: world.actorAnimationSnapshot(),
            overlays: world.snapshot(),
            lights: server.objectLights.snapshot(),
            scripts: engine.snapshot(),
            resources: server.resources.snapshot(),
          })
      let rehearsed = false,
        combinedTurns = 0,
        faultTurn = false,
        faultAfterPhysical = false
      const originalPrepare: import('../src/shared/scripting/ScriptEngine').default['prepare'] = engine.prepare,
        originalComposite: (
          ...args: any[]
        ) => import('../src/server/authority/AuthoritySpatialOperations').PreparedAuthoritySpatialMoves =
          server.prepareActorAnimationWorldCommit,
        composite = t.mock.method(server, 'prepareActorAnimationWorldCommit', function (this: any, ...args: any[]) {
          if (args[4]) combinedTurns++
          const work = Reflect.apply(originalComposite, this, args),
            fail = faultTurn
          if (!fail) return work
          return Object.freeze({
            rollbackBarrier: true,
            preflightApply: () => work.preflightApply(),
            apply() {
              work.apply()
              faultAfterPhysical = true
              throw Error('owned dialogue turn apply fault')
            },
            preflightRollback: () => work.preflightRollback(),
            rollback: () => work.rollback(),
            publish: () => work.publish(),
            discard: () => work.discard(),
          })
        }),
        prepare = t.mock.method(engine, 'prepare', function (this: any, event: any) {
          if (rehearseTurn && !rehearsed && event?.scriptId === 'arcanum:1330') {
            rehearsed = true
            const before = audit(),
              prior = combinedTurns,
              prepared = Reflect.apply(originalPrepare, this, [event])
            assert.equal(combinedTurns, prior + 1, 'actual stationary PC/speaker composition must be reached')
            prepared.commit()
            prepared.preflightRollback()
            prepared.rollback()
            assert.deepEqual(audit(), before)
            report.dialogueTurnUndoOwners = 6
            let failed: any
            faultTurn = true
            try {
              failed = Reflect.apply(originalPrepare, this, [event])
            } finally {
              faultTurn = false
            }
            assert.equal(combinedTurns, prior + 2, 'the fault rehearsal uses the same defining turn owners')
            assert.throws(() => failed.commit(), /owned dialogue turn apply fault/)
            assert.equal(faultAfterPhysical, true)
            failed.rollback()
            assert.deepEqual(audit(), before)
            report.dialogueTurnFaultOwners = 6
            report.dialogueTurnFaultAfterPhysical = true
          }
          return Reflect.apply(originalPrepare, this, [event])
        })
      try {
        await client.resume('0')
        await frame()
        await client.pause('0')
        await job()
      } finally {
        prepare.mock.restore()
        composite.mock.restore()
      }
      if (rehearseTurn) {
        assert.equal(rehearsed, true)
        assert.equal(combinedTurns, 3)
        report.combinedTurnPreparations = 3
      }
      const active = current(),
        activeHashes = sections(active)
      assert.equal(active.originalSpellRuns.runs.length, noStack ? 0 : 1)
      assert.equal(count(), noStack ? 0 : 25)
      if (noStack) {
        assert.equal(lanes().length, 0)
        report.pendingNoStackRefusedBoth = true
      } else {
        assert.equal(
          active.originalSpellRuns.runs[0].slot,
          slots.at(-1),
          'newest Invigorator survives while the distinct Salve retires',
        )
        report.newestRunId = slots.at(-1)
        report.mixedSpellsApplied = true
      }
      await job()
      server.applyCheckpoint(server.validateCheckpoint(active))
      await job()
      assert.deepEqual(sections(current()), activeHashes)
      await job()
      report.activeSameServerRestoreSections = 54
      server.assertHealthyWorld()
      assert.deepEqual(diagnostics, [])
      report.completed = true
      report.rules = api.CHECKPOINT_RULES_VERSION
      mark('overlap-complete')
      return
    }
    if (!activeInput) {
      assert.equal(server.originalSpellCasting.hasPending(), true)
      assert.equal(count(), 0)
      const paused = sections(current())
      await job()
      await frame()
      assert.deepEqual(sections(current()), paused)
      await job()
      report.pendingPausePreserved = true
      report.castingFrames = await drainCast()
      assert.equal(count(), 25)
      assert.equal(read().hitPoints, base.maxHitPoints + 25)
      assert.equal(read().maxHitPoints, base.maxHitPoints + 25)
      assert.equal(read().fatiguePoints, base.maxFatigue + 25)
      assert.equal(lanes().length, 2)
      report.nativeGoalsApplied = true
      report.spellRotation = lanes()[0].rotation
      mark('buff-applied')
      const held = (await inventory()).items.filter((r: any) => r.prototypeId === 10134)
      assert.equal(held.length, 1)
      assert.deepEqual(held[0].use.targetIds, [targetId, otherTargetId])
      await use(held[0].id)
      await drainCast()
      assert.equal(count(), 25)
      assert.equal(lanes().length, 2)
      await client.resume('0')
      await frame()
      await client.pause('0')
      await job()
      assert.equal(current().originalSpellRuns.runs.length, 1)
      assert.equal(count(), 25)
      report.publicNoStackPreserved = true
      mark('repeated-use-preserved-buff')
      const active = current(),
        hashes = sections(active)
      await job()
      server.applyCheckpoint(server.validateCheckpoint(active))
      await job()
      assert.deepEqual(sections(current()), hashes)
      await job()
      report.activeSameServerRestoreSections = 54
      save('OPENARCANUM_SOURCE_SELF_SPELL_USE_ACTIVE')
      report.producerClockMs = engine.snapshot().clockMs
      report.durationDueMs = current().originalSpellRuns.runs[0].lifetime.timers[0].dueMs
      report.remainingGameMs = report.durationDueMs - report.producerClockMs
      server.assertHealthyWorld()
      assert.deepEqual(diagnostics, [])
      report.completed = true
      report.rules = api.CHECKPOINT_RULES_VERSION
      mark('producer-complete')
      return
    }
    assert.equal(server.originalSpellCasting.hasPending(), false)
    assert.equal(count(), 25)
    assert.equal(current().originalSpellRuns.runs.length, 1)
    const queued = current().originalSpellRuns.runs[0].lifetime.timers[0]
    assert.equal(queued.mode, 1)
    await client.resume('0')
    let frames = 0
    if (phase === 'advance') {
      for (; frames < 240; frames++) {
        assert.ok(engine.snapshot().clockMs < queued.dueMs - 1000, 'advance stops before expiry')
        await frame()
      }
      await client.pause('0')
      await job()
      assert.equal(count(), 25)
      assert.equal(current().originalSpellRuns.runs.length, 1)
      assert.equal(lanes().length, 0)
      report.advancedFrames = frames
      report.remainingGameMs = queued.dueMs - engine.snapshot().clockMs
      assert.ok(report.remainingGameMs > 0)
      save('OPENARCANUM_SOURCE_SELF_SPELL_USE_MIDPOINT')
      server.assertHealthyWorld()
      assert.deepEqual(diagnostics, [])
      report.completed = true
      report.rules = api.CHECKPOINT_RULES_VERSION
      mark('advance-complete')
      return
    }
    while (engine.snapshot().clockMs < queued.dueMs) {
      assert.ok(frames++ < 481, 'bounded original duration')
      if (engine.snapshot().clockMs + 1000 >= queued.dueMs) {
        report.dialogueBeforeExpiry = server.activeConversation?.targetId ?? null
        assert.ok(report.dialogueBeforeExpiry, 'real scripted dialogue is active before retirement')
      }
      await frame()
      if (frames % 120 === 0) mark('expiry-frame-' + frames)
    }
    assert.equal(server.activeConversation, null, 'retirement closes real dialogue after the script publication phase')
    report.retirementDialogueClosed = true
    await client.pause('0')
    await job()
    assert.equal(count(), 0)
    assert.equal(current().originalSpellRuns.runs.length, 0)
    assert.equal(read().maxHitPoints, base.maxHitPoints)
    assert.equal(lanes().length, 2)
    assert.equal(
      lanes().every((r: any) => r.nativeSpell.playFlags === 1),
      true,
    )
    report.expiryFrames = frames
    report.nativeExpiry = true
    assert.deepEqual(
      latest.originalOverlays.lanes.filter((r: any) => r.definitionId === 1136).map((r: any) => r.playFlags),
      [1, 1],
    )
    report.reverseDirectionDelivered = true
    await client.resume('0')
    for (let n = 0; n < 16 && lanes().length; n++) await frame()
    await client.pause('0')
    await job()
    assert.equal(lanes().length, 0)
    report.reverseCleaned = true
    const finalView = await inventory()
    assert.deepEqual(finalView.items.find((r: any) => r.prototypeId === 10079).use.targetIds, [otherTargetId])
    server.assertHealthyWorld()
    assert.deepEqual(diagnostics, [])
    report.completed = true
    report.rules = api.CHECKPOINT_RULES_VERSION
    mark('complete')
  } catch (e) {
    report.error = e instanceof Error ? { message: e.message, stack: e.stack, cause: String(e.cause) } : String(e)
    const causes = (value: any, depth = 0): any =>
      depth > 5 || !(value instanceof Error)
        ? null
        : {
            name: value.name,
            message: value.message,
            stack: value.stack,
            cause: causes(value.cause, depth + 1),
            ...(value instanceof AggregateError
              ? { errors: value.errors.slice(0, 5).map((error: unknown) => causes(error, depth + 1)) }
              : {}),
          }
    report.worldFault = causes(server?.worldFault)
    report.engineFault = causes(server?.scripts?.engine?.rollbackFault)
    report.tickFault = causes(server?.scripts?.tickFailure)
    throw e
  } finally {
    client?.close()
    try {
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        assert.equal(server.timer, null)
      }
      report.cleanTeardown = true
      if (scriptDirectory) fs.rmSync(scriptDirectory, { recursive: true, force: true })
    } finally {
      report.diagnostics = diagnostics
      t.diagnostic(JSON.stringify(report))
      if (process.env.OPENARCANUM_SOURCE_SELF_SPELL_USE_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_SELF_SPELL_USE_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
    }
  }
})
