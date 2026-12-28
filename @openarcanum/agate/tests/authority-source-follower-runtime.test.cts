// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in actual-source runtime replay. Public movement and genuine clock frames
// establish eligibility; no fabricated Follow/main-goal or live actor placement.
// Its authored module spawn is84191,90237 inside the inn, near Source Sogg.
// The private focused world refreshes compiled modules and disables unrelated
// compatibility heartbeats1330/1338. Their nearby-query memory failure is a
// separate open issue; this is not full-world/campaign acceptance.
// The modern Source PC profile avoids claiming multi-NPC Native dialogue/facing,
// which is currently restricted to the declared Native combat defender.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path')
const option = (key: string) => process.env['OPENARCANUM_FOLLOWER_RUNTIME_' + key]
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
const crypto = require('node:crypto') as typeof import('node:crypto')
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
const job = () => new Promise<void>(resolve => setImmediate(resolve))
test('source follower runtime owns automatic loyalty, timers and checkpoint continuation', {
  skip: process.env.OPENARCANUM_FOLLOWER_RUNTIME !== '1',
  timeout: 270000,
}, async t => {
  const nativePc = option('NATIVE_PC') === '1',
    report: any = {
      completed: false,
      profile: nativePc ? 'focused-native-source-follower-art-v1' : 'focused-modern-source-follower-v1',
      authoredInnSpawn: true,
      excludedCompatibilityHeartbeats: [1330, 1338],
      nativePcDialogueClaim: false,
      diagnostics: [],
    }
  let frames = 0
  let server: any, socket: any, pending: any
  try {
    let now = performance.now()
    t.mock.method(performance, 'now', () => now)
    const error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: any[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    const api = require(path.resolve(option('API')!))
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA') ?? 'local-data/worlds/arcanum-source-follower-runtime-2026-11-17-v5'),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      ...(nativePc ? { pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' } } : {}),
    })
    const connection = await server.start()
    console.log('runtime stage loaded')
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await job()
    const runtime = api.readAuthorityOriginalFollowerAiOwner(server),
      sogg = [...server.world.entityManager.entities.values()].find(
        (e: any) => e.base.type === 'Npc' && e.base.prototype === 17256,
      ) as any
    let saved: any = server.createCheckpoint()
    assert.ok(runtime && sogg)
    assert.equal(
      saved.ai.maps.every((m: any) => m.state.version === 7),
      true,
    )
    const sourceState = () => {
      const state = api.readOriginalSourceActorState(server.resources, sogg),
        words = api.readAuthorityResourcePhysicalActorWords(server.resources, sogg),
        social = server.originalSocial.readFlags(sogg.sourcePath)
      assert.equal(state.type, 16)
      assert.equal(state.resources.profile, 'original-npc82-71')
      assert.equal(state.critterFlags, 0x08000000)
      assert.equal(state.critterFlags2, social.critterFlags2)
      assert.equal(state.spellFlags, 0)
      assert.equal(state.sleeping, false)
      assert.deepEqual(state.resources, api.readAuthorityResourceActor(server.resources, sogg))
      assert.deepEqual(state.location, { low: sogg.base.location.y, high: sogg.base.location.x })
      assert.deepEqual(words, {
        critterFlags: state.critterFlags,
        critterFlags2: state.critterFlags2,
        spellFlags: state.spellFlags,
      })
      report.sourceStateSamples ??= []
      report.sourceStateSamples.push({
        critterFlags: state.critterFlags,
        critterFlags2: state.critterFlags2,
        life: state.resources.life,
      })
    }
    sourceState()
    const standingArt = () => {
      const art = runtime.readStandingArt(sogg.sourcePath)
      if (option('STANDING') === '1') {
        assert.ok(art)
        assert.equal(art.sourceAid, 0x2b100800)
        assert.match(art.identity, /^[a-f0-9]{64}$/)
        assert.equal(art.clip.sourceEntry, 'art/critter/hgm/hgmv1xaa.ART')
        assert.equal(art.clip.sourceSha256, '6b4a26b00e2ab2df72a1a50da4337ff0fe4458524f7768f533260e454e9eb921')
        assert.equal(art.clip.rawFps, 6)
        assert.equal(art.clip.framesPerRotation, 1)
        assert.equal(art.clip.motions.length, 8)
        assert.equal(
          art.clip.motions.every((row: any) => row.length === 1),
          true,
        )
        assert.equal(Object.isFrozen(art) && Object.isFrozen(art.clip) && Object.isFrozen(art.clip.motions[0][0]), true)
      } else assert.equal(art, null)
      return art
    }
    report.standingArt = standingArt()
    assert.throws(() => runtime.readStandingArt('foreign'), /retired follower allocation/)
    const image = saved.ai.maps.find((m: any) => m.state.followerTimers.timers.length > 0).state.followerTimers
    assert.equal(image.timers.length, 1)
    assert.equal(image.timers[0].id, sogg.sourcePath)
    assert.equal(image.timers[0].callbacks, 0)
    report.initial = {
      clock: server.scripts.clockMs,
      timers: image.timers,
      player: [server.player.base.location.x, server.player.base.location.y],
      sogg: [sogg.base.location.x, sogg.base.location.y],
    }
    let restored: any = server.validateCheckpoint(saved)
    server.applyCheckpoint(restored)
    restored = null
    await job()
    let next: any = server.createCheckpoint()
    assert.deepEqual(next.ai, saved.ai)
    next = null
    assert.deepEqual(standingArt(), report.standingArt)
    report.restore = true
    assert.equal(api.readAuthorityResourceActor(server.resources, sogg).profile, 'original-npc82-71')
    sourceState()
    for (const change of [
      (x: any) => (x.policy += ':foreign'),
      (x: any) => (x.identity = '0'.repeat(64)),
      (x: any) => (x.timers[0].id = 'foreign'),
      (x: any) => (x.timers[0].nextGameMs = 1),
      (x: any) => (x.timers[0].lastGameMs = 1),
    ]) {
      let bad: any = structuredClone(saved)
      change(bad.ai.maps.find((m: any) => m.state.followerTimers.timers.length).state.followerTimers)
      assert.throws(
        () =>
          runtime.prepareRestore(
            new Map(bad.ai.maps.map((m: any) => [m.mapId, m.state])),
            new Map(bad.ai.maps.map((m: any) => [m.mapId, m.state.clockMs])),
          ),
        /follower|timer|AI|checkpoint/i,
      )
      bad = null
      assert.deepEqual(server.createCheckpoint().ai, saved.ai)
      await job()
    }
    saved = null
    await job()
    report.invalidTimers = 5
    console.log('runtime stage checkpoint checks')
    let latest: any,
      page: any,
      commandId = 1
    const speechEvents: any[] = []
    socket = io(connection.url, {
      auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token: connection.ownerToken },
      autoConnect: false,
      reconnection: false,
      forceNew: true,
      transports: ['websocket'],
      timeout: 5000,
    })
    socket.on('authority:snapshot', (v: any) => {
      latest = v
    })
    socket.on('authority:original-floating-speech', (v: any) => {
      speechEvents.push(v)
    })
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve)
      socket.once('connect_error', reject)
      socket.connect()
    })
    const joined = await socket
      .timeout(12000)
      .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
    assert.equal(joined.ok, true)
    latest = joined.snapshot
    commandId = joined.nextCommandId ?? 1
    const command = async (type: string, fields: any = {}) => {
        const result = await socket.timeout(12000).emitWithAck('authority:command', {
          version: api.AUTHORITY_PROTOCOL_VERSION,
          id: commandId++,
          actorId: '0',
          type,
          ...fields,
          ...(server.travel ? { mapEpoch: server.mapEpoch } : {}),
        })
        assert.equal(result.ok, true, JSON.stringify({ type, code: result.code, message: result.message }))
        await job()
        return result
      },
      art = () => {
        assert.deepEqual(standingArt(), report.standingArt)
        const pose = server.getSnapshot().npcs.find((row: any) => row.id === sogg.sourcePath).sourcePose,
          word = server.ai.originalCurrentAid(sogg.sourcePath),
          handle = server.liveReferences.handleFor(sogg),
          ground = server.sourceGroundOrder && server.sourceGroundOrder.read(handle),
          gait = pose.animation?.mode ?? null
        assert.equal(typeof word, 'number')
        assert.equal((word >>> 11) & 7, pose.direction)
        assert.equal((word >>> 14) & 31, pose.animation?.frame ?? 0)
        assert.equal((word >>> 6) & 31, gait === 'walk' ? 1 : gait === 'run' ? 6 : 0)
        assert.equal((word & ~0x7ffc0) >>> 0, 0x2b100000)
        if (nativePc) {
          assert.ok(ground)
          assert.equal(ground.facts.currentArtId, word)
        }
        const cap = api.captureAuthorityAiPlanningOffsets(server.ai, server.map, [new WeakRef(sogg)])
        try {
          assert.equal(cap.rows[0].currentAid, word)
          api.assertAuthorityAiPlanningOffsets(cap, server.ai, server.map)
        } finally {
          cap.dispose()
        }
        assert.equal(sogg.visual.getCurrent().rawId, 0x2b100800, 'imported Visual remains immutable')
        return { word, pose, groundWord: ground?.facts.currentArtId ?? null }
      },
      pump = async () => {
        now = Math.max(
          now,
          server.scriptTickAt +
            (['follow', 'art-replay', 'turn', 'turn-replay', 'speech', 'dialogue-turn-replay'].includes(option('MODE')!)
              ? 25
              : 250),
        )
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
        assert.equal(server.stopped, false)
        if (
          ['follow', 'art-replay', 'turn', 'turn-replay', 'speech', 'dialogue-turn-replay'].includes(option('MODE')!) &&
          (report.artSamples?.length ?? 0) < 8 &&
          server.ai.originalCurrentAid(sogg.sourcePath) !== 0x2b100800
        ) {
          const sample = art()
          report.artSamples ??= []
          if (!report.artSamples.some((row: any) => row.word === sample.word)) report.artSamples.push(sample)
        }
        if (++frames % 16 === 0)
          console.log(
            'runtime frame',
            frames,
            server.scripts.clockMs,
            Math.round(process.memoryUsage().heapUsed / 1048576),
          )
      },
      timer = () => runtime.snapshotForMap(server.ai, server.map).timers[0],
      commit = (tx: any) => {
        pending = tx
        tx.commit()
        pending = null
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
      }
    if (option('INPUT')) {
      const bytes = fs.readFileSync(option('INPUT')!),
        input = JSON.parse(bytes.toString())
      server.applyCheckpoint(server.validateCheckpoint(input))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(input))
      report.freshRestore = true
      report.inputSha256 = crypto.createHash('sha256').update(bytes).digest('hex')
    } else if (nativePc) {
      // A trusted host join reaches real Social/Party admission. This does not
      // bypass the still-unsupported multi-NPC Native conversation entry path.
      await command('resume')
      await command('buy-attribute', { statId: 'charisma', expectedRevision: server.revision })
      const diagnostic = {
        dialogueId: 1,
        sourceEntry: 'owned/follower-art.dlg',
        sourceProfile: 'owned-follower-art',
        sourceSha256: 'a'.repeat(64),
        recordId: 1,
        source: { offset: 0, line: 1, column: 1 },
        fieldIndex: 6,
        fieldOffset: 0,
      }
      const tx = server.scripts.engine.prepareHostDraft((draft: any): void => {
        server.originalSocial
          .draft(server.player, draft)
          .effect(sogg.sourcePath, { kind: 'join', ignoreCapacity: false, successLine: 2, diagnostic })
      })
      commit(tx)
      await job()
      assert.equal(server.originalSocial.leaderId(sogg.sourcePath), '0')
      await command('pause')
      report.nativePrimitiveJoin = true
    } else {
      await command('resume')
      console.log('runtime stage approach')
      report.approaches = []
      for (const targetId of [sogg.sourcePath]) {
        const ack = await command('use', { targetId })
        let frames = 0
        for (; server.movement && frames < 192; frames++) await pump()
        assert.equal(server.movement === null, true)
        const last = server.getSnapshot().actors.find((a: any) => a.id === '0').lastCommand
        console.log('runtime stage reached ' + targetId)
        assert.equal(last.id, ack.id)
        assert.equal(last.status, 'completed', JSON.stringify(last))
        report.approaches.push({
          targetId,
          frames,
          pathPoints: ack.path?.length ?? 0,
          location: [server.player.base.location.x, server.player.base.location.y],
        })
      }
      assert.equal(
        Math.max(
          Math.abs(server.player.base.location.x - sogg.base.location.x),
          Math.abs(server.player.base.location.y - sogg.base.location.y),
        ) <= 4,
        true,
      )
      await command('buy-attribute', { statId: 'charisma', expectedRevision: server.revision })
      page = (await command('talk', { targetId: sogg.sourcePath })).result
      assert.equal(page.nodeId, '1')
      for (const [id, line] of [
        [2, '27'],
        [29, '41'],
        [43, '60'],
        [61, '73'],
        [74, null],
      ]) {
        assert.equal(
          page.options.some((o: any) => o.id === String(id)),
          true,
          JSON.stringify({ node: page.nodeId, offered: page.options.map((o: any) => o.id), wanted: id }),
        )
        page = (
          await command('reply', {
            targetId: sogg.sourcePath,
            conversationId: page.conversationId,
            optionId: String(id),
            expectedRevision: server.revision,
          })
        ).result
        if (line === null) assert.equal(page.closed, true)
        else assert.equal(page.nodeId, line)
      }
      assert.equal(server.originalSocial.leaderId(sogg.sourcePath), '0')
      assert.equal(server.activeConversation === null, true)
      await pump()
      await command('pause')
      report.publicRecruitment = true
      console.log('runtime stage recruited')
    }
    const engine = server.scripts.engine,
      social = server.originalSocial,
      diagnostic = {
        dialogueId: 1,
        sourceEntry: 'owned/follower-runtime.dlg',
        sourceProfile: 'owned-follower-runtime',
        sourceSha256: 'a'.repeat(64),
        recordId: 1,
        source: { offset: 0, line: 1, column: 1 },
        fieldIndex: 6,
        fieldOffset: 0,
      },
      changeReaction = (delta: number) =>
        commit(
          engine.prepareHostDraft((d: any) =>
            social.draft(server.player, d).effect(sogg.sourcePath, { kind: 'reaction-delta', delta, diagnostic }),
          ),
        )
    if (option('MODE') === 'combat-walk') {
      assert.equal(nativePc, true)
      assert.equal(server.options.nativeCombat, undefined)
      const world = server.sourceSpellWorld,
        pc = server.player,
        origin = [pc.base.location.x, pc.base.location.y],
        target = [
          [origin[0] + 1, origin[1]],
          [origin[0] - 1, origin[1]],
          [origin[0], origin[1] - 1],
        ].find(p => !server.map.isTileBlocked(p[0], p[1])),
        moves = () => api.readAuthorityOriginalSourcePcMoveStatus(world, pc),
        idle = () =>
          world.animationSchedulerView().cells.filter((c: any) => c.lane === 'fidget' && c.subject === pc.sourcePath),
        request = (d: any) =>
          api.requestAuthorityOriginalSourcePcMove(world, pc, { low: target![1], high: target![0] }, -1, false, d),
        stance = () => api.readAuthorityOriginalPcCombatMode(world, pc)?.enabled
      assert.ok(target)
      await command('resume')
      await command('combat-mode', {
        enabled: true,
        expectedRevision: server.revision,
        scriptEpoch: server.scriptEpoch,
      })
      for (let i = 0; i < 2; i++) await pump()
      await command('pause')
      assert.equal(stance(), true)
      assert.equal(idle().length, 1)
      let cap: any, sourceDraft: any
      commit(
        engine.prepareHostDraft((d: any) => {
          sourceDraft = d
          cap = api.captureAuthorityServerPcPlanningServices(server, world, pc, d)
          const owners = api.readAuthorityServerPcPlanningServices(server, cap, world, pc, d)
          assert.equal(owners.ground === server.sourceGroundOrder, true)
          const words = api.captureAuthorityOriginalCurrentAidPcPlanningState(owners.currentAid.deref(), world, pc, d)
          try {
            assert.equal(words.selected, null)
            api.assertAuthorityOriginalCurrentAidPcPlanningState(
              owners.currentAid.deref(),
              words,
              world,
              pc,
              d,
              'pre-motion',
            )
            assert.throws(
              () =>
                api.assertAuthorityOriginalCurrentAidPcPlanningState(
                  owners.currentAid.deref(),
                  { ...words },
                  world,
                  pc,
                  d,
                  'pre-motion',
                ),
              /foreign|expired/,
            )
          } finally {
            words.dispose()
          }
          api.disposeAuthorityServerPcPlanningServices(server, cap)
        }),
      )
      assert.throws(
        () => api.assertAuthorityServerPcPlanningServices(server, cap, world, pc, sourceDraft),
        /foreign|disposed|retired/,
      )
      assert.equal(api.readAuthorityServerPcPlanningServiceCount(server), 0)
      report.independentPlanningWords = true
      let reads = 0
      const foreign = new Proxy(
        {},
        {
          get() {
            reads++
            throw Error('foreign PC planning provider')
          },
        },
      )
      assert.throws(
        () => engine.prepareHostDraft((d: any) => api.captureAuthorityServerPcPlanningServices(server, foreign, pc, d)),
        /actual live/,
      )
      assert.equal(reads, 0)
      report.foreignWorldRejectedBeforeSuppliers = true
      const before = sections(server.createCheckpoint())
      pending = engine.prepareHostDraft((d: any) => {
        assert.equal(request(d), 1)
        assert.equal(api.readAuthorityOriginalSourcePcMoveStatus(world, pc, d).length, 1)
      })
      pending.commit()
      assert.equal(stance(), true)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.moveUndo = Object.keys(before).length
      pending = engine.prepareHostDraft((d: any) => {
        request(d)
        d.enlist({
          apply() {
            throw Error('owned Source combat walk late fault')
          },
          rollback() {},
        })
      })
      assert.throws(() => pending.commit(), /owned Source combat walk late fault/)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.moveFault = Object.keys(before).length
      await command('resume')
      const registryBefore = server.world.entityManager.entities,
        ack = await command('move', { target })
      assert.equal(ack.status, 'accepted')
      assert.equal(server.movement, null)
      assert.equal(moves().length, 1)
      assert.equal(idle().length, 0)
      const movementCell = moves()[0].cell.key
      report.lanes = []
      report.registryRenewed = false
      for (let i = 0; i < 160 && moves().length; i++) {
        now = Math.max(now, server.scriptTickAt + 25)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
        assert.equal(api.readAuthorityServerPcPlanningServiceCount(server), 0)
        assert.equal(stance(), true)
        if (server.world.entityManager.entities !== registryBefore) report.registryRenewed = true
        if (i === 8) {
          await command('pause')
          const pose = JSON.stringify(world.pcMotion.snapshot()),
            clock = server.scripts.clockMs
          now += 100
          await server.advanceSimulationAsync(now)
          await job()
          assert.equal(JSON.stringify(world.pcMotion.snapshot()), pose)
          assert.equal(server.scripts.clockMs, clock)
          assert.throws(() => server.createCheckpoint(), /turn|checkpoint/i)
          server.assertHealthyWorld()
          await command('resume')
          report.pausedMovement = true
          report.activeSaveRefusedWithoutMutation = true
        }
        const status = moves(),
          motion = world.pcMotion.snapshot(),
          entry = {
            frame: i,
            location: [pc.base.location.x, pc.base.location.y],
            gait: motion.nativeMotion ? 'walk' : motion.locomotion.mode,
            word: motion.nativeMotion?.word ?? null,
            goals: status[0]?.state.frames.map((f: any) => f.goal) ?? [],
          }
        if (status.length) assert.equal(status[0].cell.key === movementCell, true)
        if (motion.nativeMotion) {
          assert.equal(motion.nativeMotion.word & 1, 1)
          const ground = server.sourceGroundOrder.read(server.liveReferences.handleFor(pc))
          assert.equal(ground.facts.currentArtId, motion.nativeMotion.word)
          report.physicalWordMatched = true
        }
        if (i % 8 === 0) console.log('combat walk frame', i, JSON.stringify(entry))
        if (
          !report.lanes.some(
            (row: any) => JSON.stringify(row.goals) === JSON.stringify(entry.goals) && row.gait === entry.gait,
          )
        ) {
          report.lanes.push(entry)
          console.log('combat walk stage', JSON.stringify(entry))
        }
      }
      assert.equal(report.registryRenewed, true)
      assert.equal(report.physicalWordMatched, true)
      assert.equal(moves().length, 0)
      assert.deepEqual([pc.base.location.x, pc.base.location.y], target)
      assert.equal(idle().length, 1)
      assert.equal(stance(), true)
      assert.equal(server.getSnapshot().actors.find((a: any) => a.id === '0').lastCommand.status, 'completed')
      await command('pause')
      const after = server.createCheckpoint()
      assert.equal(after.originalNativeCombat, null)
      assert.equal(after.originalPcMotion.stance.flags, 0x40000)
      server.applyCheckpoint(server.validateCheckpoint(after))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(after))
      report.arrivalRestore = Object.keys(sections(after)).length
      if (option('NEXT')) fs.writeFileSync(option('NEXT')!, JSON.stringify(after) + '\n', { flag: 'wx' })
      report.target = target
      report.completed = true
      return
    }
    if (option('MODE') === 'combat-stance') {
      assert.equal(nativePc, true)
      assert.equal(server.options.nativeCombat, undefined)
      const world = server.sourceSpellWorld,
        pc = server.player,
        before = sections(server.createCheckpoint()),
        set = (d: any, enabled: boolean) => api.setAuthorityOriginalPcCombatMode(world, pc, enabled, d),
        stance = () => {
          const enabled = api.readAuthorityOriginalPcCombatMode(world, pc)?.enabled,
            flags = api.readAuthorityOriginalSourceCombatState(world).pcCritterFlags,
            ground = server.sourceGroundOrder.read(server.liveReferences.handleFor(pc)),
            word = ground.facts.currentArtId
          assert.equal(!!(flags & 0x40000), enabled)
          assert.equal(!!(word & 1), enabled)
          return { enabled, flags, word }
        }
      if (!option('INPUT')) {
        assert.equal(stance().enabled, false)
        pending = engine.prepareHostDraft((d: any) => assert.equal(set(d, true), true))
        pending.commit()
        assert.equal(stance().enabled, true)
        pending.rollback()
        pending = null
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), before)
        report.enterUndo = Object.keys(before).length
        pending = engine.prepareHostDraft((d: any) => {
          set(d, true)
          d.enlist({
            apply() {
              throw Error('owned Source stance late fault')
            },
            rollback() {},
          })
        })
        assert.throws(() => pending.commit(), /owned Source stance late fault/)
        pending.rollback()
        pending = null
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), before)
        report.enterFault = Object.keys(before).length
        const descriptor = Object.getOwnPropertyDescriptor(server, 'spatialJournal')!
        let suppliers = 0
        Object.defineProperty(server, 'spatialJournal', {
          configurable: true,
          get() {
            suppliers++
            throw Error('untrusted spatial getter')
          },
        })
        try {
          assert.throws(() => engine.prepareHostDraft((d: any) => set(d, true)), /DATA|owner|planning/i)
          assert.equal(suppliers, 0)
        } finally {
          Object.defineProperty(server, 'spatialJournal', descriptor)
        }
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), before)
        report.accessorRejectedBeforeSupplier = true
        pending = engine.prepareHostDraft((d: any) => set(d, true))
        server.sourceSpellWorld = {}
        try {
          assert.throws(() => pending.commit(), /owner changed|factory|World/)
        } finally {
          server.sourceSpellWorld = world
          pending.rollback()
          pending = null
        }
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), before)
        report.staleInstalledWorldRejected = true
        await command('resume')
        await command('combat-mode', {
          enabled: true,
          expectedRevision: server.revision,
          scriptEpoch: server.scriptEpoch,
        })
        assert.equal(stance().enabled, true)
        report.entered = stance()
      } else {
        assert.equal(stance().enabled, true)
        report.freshActiveStance = true
        await command('resume')
      }
      assert.equal(
        world.animationSchedulerView().cells.some((c: any) => c.lane === 'fidget' && c.subject === pc.sourcePath),
        true,
      )
      const restoreStance = async (name: string) => {
        await command('pause')
        const active = server.createCheckpoint()
        assert.equal(active.originalNativeCombat, null)
        assert.equal(active.originalPcMotion.version, 3)
        assert.equal(active.originalPcMotion.stance.flags, 0x40000)
        assert.equal(active.originalPcMotion.stance.fidgets.length, 1)
        const image = sections(active),
          prior = stance()
        if (name === 'advancedIdleRestore') {
          assert.ok(active.originalPcMotion.stance.aid.fidget)
          assert.ok((prior.word >>> 14) & 31)
        }
        server.applyCheckpoint(server.validateCheckpoint(active))
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), image)
        assert.deepEqual(stance(), prior)
        report[name] = Object.keys(image).length
        if (name === 'advancedIdleRestore' && option('NEXT'))
          fs.writeFileSync(option('NEXT')!, JSON.stringify(active) + '\n', { flag: 'wx' })
        await command('resume')
      }
      await restoreStance('initialIdleRestore')
      for (let i = 0; i < 12; i++) await pump()
      report.idle = stance()
      report.idleFrames = frames
      await restoreStance('advancedIdleRestore')
      await command('pause')
      const exitDigest = sections(server.createCheckpoint()),
        beforeExit = stance()
      pending = engine.prepareHostDraft((d: any) => assert.equal(set(d, false), true))
      pending.commit()
      assert.equal(stance().enabled, false)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(stance(), beforeExit)
      assert.deepEqual(sections(server.createCheckpoint()), exitDigest)
      report.exitUndo = Object.keys(exitDigest).length
      pending = engine.prepareHostDraft((d: any) => {
        set(d, false)
        d.enlist({
          apply() {
            throw Error('owned Source exit late fault')
          },
          rollback() {},
        })
      })
      assert.throws(() => pending.commit(), /owned Source exit late fault/)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(stance(), beforeExit)
      assert.deepEqual(sections(server.createCheckpoint()), exitDigest)
      report.exitFault = Object.keys(exitDigest).length
      await command('resume')
      await command('combat-mode', {
        enabled: false,
        expectedRevision: server.revision,
        scriptEpoch: server.scriptEpoch,
      })
      assert.equal(stance().enabled, false)
      report.exited = stance()
      assert.equal(
        world.animationSchedulerView().cells.some((c: any) => c.lane === 'fidget' && c.subject === pc.sourcePath),
        false,
      )
      await command('pause')
      const stopped = server.createCheckpoint()
      server.applyCheckpoint(server.validateCheckpoint(stopped))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(stopped))
      report.stoppedRestore = Object.keys(sections(stopped)).length
      assert.equal(server.activeConversation === null, true)
      await command('resume')
      await command('combat-mode', {
        enabled: true,
        expectedRevision: server.revision,
        scriptEpoch: server.scriptEpoch,
      })
      for (let i = 0; i < 2; i++) await pump()
      await command('pause')
      const dialoguePrefix = sections(server.createCheckpoint()),
        dialogue = () =>
          engine.prepare({
            scriptId: 'arcanum:1644',
            attachmentId: sogg.sourcePath + '#9',
            attachmentPoint: 9,
            entryLine: 0,
            triggererId: pc.id,
            attacheeId: sogg.sourcePath,
            playerId: pc.id,
          })
      pending = dialogue()
      pending.commit()
      assert.equal(stance().enabled, false)
      assert.ok(server.originalConversations.active)
      pending.rollback()
      pending = null
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), dialoguePrefix)
      report.dialogueUndo = Object.keys(dialoguePrefix).length
      commit(dialogue())
      await job()
      assert.ok(server.originalConversations.active)
      assert.equal(stance().enabled, false)
      assert.equal(
        world.animationSchedulerView().cells.some((c: any) => c.lane === 'fidget' && c.subject === pc.sourcePath),
        false,
      )
      report.originalScriptDialogueExit = true
      const talking = server.createCheckpoint()
      server.applyCheckpoint(server.validateCheckpoint(talking))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), sections(talking))
      report.dialogueRestore = Object.keys(sections(talking)).length
      report.completed = true
      return
    }
    if (option('MODE') === 'combat-exit-read') {
      assert.equal(nativePc, true)
      assert.equal(server.options.nativeCombat, undefined)
      const world = server.sourceSpellWorld,
        pc = server.player,
        digest = () => sections(server.createCheckpoint()),
        evaluate = (d: any) => api.canAuthoritySourceDialoguePlayerExitCombat(world, server, pc, d),
        before = digest()
      commit(engine.prepareHostDraft((d: any) => assert.equal(evaluate(d), 1)))
      await job()
      assert.deepEqual(digest(), before)
      report.sourceEligibilityNoMutation = Object.keys(before).length
      const queries = Object.getOwnPropertyDescriptor(server, 'staticReferenceQueries')!
      let reads = 0
      Object.defineProperty(server, 'staticReferenceQueries', {
        configurable: true,
        get() {
          reads++
          throw Error('unreached Source vicinity getter')
        },
      })
      try {
        assert.throws(
          () =>
            engine.prepareHostDraft((d: any) =>
              api.readAuthoritySourceDialogueVicinityServices(server, world, pc, d, {}),
            ),
          /active Source dialogue vicinity/,
        )
        commit(engine.prepareHostDraft((d: any) => assert.equal(evaluate(d), 1)))
        assert.equal(reads, 0)
      } finally {
        Object.defineProperty(server, 'staticReferenceQueries', queries)
      }
      await job()
      assert.deepEqual(digest(), before)
      report.noncombatVicinityIsLazy = true
      const undo = engine.prepareHostDraft((d: any) => assert.equal(evaluate(d), 1))
      pending = undo
      undo.commit()
      undo.rollback()
      pending = null
      await job()
      assert.deepEqual(digest(), before)
      report.sourceReadUndo = Object.keys(before).length
      const fault = engine.prepareHostDraft((d: any) => {
        assert.equal(evaluate(d), 1)
        d.enlist({
          apply() {
            throw Error('owned Source eligibility late fault')
          },
          rollback() {},
        })
      })
      pending = fault
      assert.throws(() => fault.commit(), /owned Source eligibility late fault/)
      pending = null
      await job()
      assert.deepEqual(digest(), before)
      report.sourceReadFault = Object.keys(before).length
      const stale = engine.prepareHostDraft((d: any) => assert.equal(evaluate(d), 1))
      pending = stale
      server.sourceSpellWorld = {}
      try {
        assert.throws(() => stale.commit(), /changed|Source|planning/)
      } finally {
        server.sourceSpellWorld = world
        stale.rollback()
        pending = null
      }
      await job()
      assert.deepEqual(digest(), before)
      report.staleSourceReadRejected = true
      server.applyCheckpoint(server.validateCheckpoint(server.createCheckpoint()))
      await job()
      assert.deepEqual(digest(), before)
      commit(engine.prepareHostDraft((d: any) => assert.equal(evaluate(d), 1)))
      await job()
      assert.deepEqual(digest(), before)
      report.sourceReadAfterRestore = Object.keys(before).length
      report.completed = true
      return
    }
    if (option('MODE') === 'player-arrival-dialogue') {
      assert.equal(nativePc, true)
      assert.equal(option('STANDING'), '1')
      assert.equal(server.options.nativeCombat, undefined)
      const world = server.sourceSpellWorld,
        pc = server.player,
        motion = world.pcMotion,
        turns = () =>
          world
            .animationSchedulerView()
            .cells.filter((row: any) => row.lane === 'pc-turn' && row.subject === pc.sourcePath)
      let offset: number[] = [],
        location: number[] = []
      if (option('INPUT')) {
        const restored = server.createCheckpoint()
        offset = [...restored.originalPcMotion.motion.screenOffset]
        location = [...restored.actor.location]
        report.restoredArrival = true
      } else {
        // An owned event hook invokes the genuine Sogg SCR after the real position
        // chain, inside nativePcArrival. It manufactures neither a frame nor route
        // and does not claim a newly discovered retail tile attachment.
        const original = server.executePositionScripts
        let invoked = false
        t.mock.method(server, 'executePositionScripts', function (this: any, actor: any, at: any, mode: any) {
          const result = Reflect.apply(original, this, [actor, at, mode])
          if (actor === pc && !invoked) {
            const before = motion.snapshot()
            assert.equal(before.locomotion.mode, 'walk')
            assert.ok(server.movement?.native)
            location = [pc.base.location.x, pc.base.location.y]
            assert.deepEqual(location, at)
            offset = [...before.locomotion.screenOffset]
            assert.notDeepEqual(offset, [0, 0])
            commit(
              engine.prepare({
                scriptId: 'arcanum:1644',
                attachmentId: sogg.sourcePath + '#9',
                attachmentPoint: 9,
                entryLine: 0,
                triggererId: pc.id,
                attacheeId: sogg.sourcePath,
                playerId: pc.id,
              }),
            )
            assert.ok(server.originalConversations.active)
            assert.equal(server.movement, null)
            invoked = true
          }
          return result
        })
        const origin = [pc.base.location.x, pc.base.location.y],
          target = [
            [origin[0] + 2, origin[1]],
            [origin[0] - 2, origin[1]],
            [origin[0], origin[1] - 2],
          ].find(p => !server.map.isTileBlocked(p[0], p[1]))
        assert.ok(target)
        await command('resume')
        const move = await command('move', { target })
        assert.equal(move.status, 'accepted')
        for (let i = 0; i < 128 && !invoked; i++) {
          now = Math.max(now, server.scriptTickAt + 25)
          await server.advanceSimulationAsync(now)
          await job()
          server.assertHealthyWorld()
        }
        assert.equal(invoked, true)
        assert.notDeepEqual(location, origin)
        report.ownedPositionHook = true
        report.realArrivalCancellation = true
        await command('pause')
        await job()
        const saved = server.createCheckpoint(),
          before = sections(saved)
        if (option('NEXT')) fs.writeFileSync(option('NEXT')!, JSON.stringify(saved) + '\n', { flag: 'wx' })
        server.applyCheckpoint(server.validateCheckpoint(saved))
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), before)
        report.arrivalRestore = Object.keys(before).length
      }
      assert.equal(offset.length, 2)
      assert.equal(location.length, 2)
      assert.equal(server.movement, null)
      assert.deepEqual(motion.snapshot().locomotion.screenOffset, offset)
      await command('resume')
      let turnFrames = 0
      for (; turnFrames < 32 && turns().length; turnFrames++) {
        now = Math.max(now, server.scriptTickAt + 25)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
        assert.deepEqual(motion.snapshot().locomotion.screenOffset, offset)
      }
      assert.equal(turns().length, 0)
      await command('pause')
      await job()
      assert.equal(server.movement, null)
      assert.deepEqual([pc.base.location.x, pc.base.location.y], location)
      report.acceptedPlayerOffset = offset
      report.acceptedPlayerLocation = location
      report.playerTurnFrames = turnFrames
      if (option('FINAL'))
        fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
      report.completed = true
      return
    }
    if (option('MODE') === 'player-walk-dialogue') {
      assert.equal(nativePc, true)
      assert.equal(option('STANDING'), '1')
      assert.equal(server.options.nativeCombat, undefined)
      const world = server.sourceSpellWorld,
        pc = server.player,
        motion = world.pcMotion,
        portal =
          option('APPROACH') === '1'
            ? ([...server.doors.states.values()].find(
                (row: any) => row.entity.base.location.x === 84196 && row.entity.base.location.y === 90234,
              ) as any)
            : null,
        turns = () =>
          world
            .animationSchedulerView()
            .cells.filter((row: any) => row.lane === 'pc-turn' && row.subject === pc.sourcePath),
        state = () => motion.snapshot(),
        word = () => motion.sourceCurrentAid(pc),
        observe = () =>
          sections({
            motion: state(),
            word: word(),
            location: [pc.base.location.x, pc.base.location.y],
            route: server.movement && {
              commandId: server.movement.commandId,
              path: server.movement.path,
              index: server.movement.index,
              runRequested: server.movement.runRequested,
            },
            lastCommand: server.getSnapshot().actors.find((row: any) => row.id === '0').lastCommand,
            ai: server.ai.snapshot(),
            social: social.snapshot(),
            resources: server.resources.snapshot(),
            scripts: engine.snapshot(),
            references: server.liveReferences.snapshot(),
            ground: server.sourceGroundOrder.snapshot(),
            lights: server.objectLights.snapshot(),
            scheduler: world.animationSchedulerSnapshot(),
            actors: world.actorAnimationSnapshot(),
          })
      let accepted: any, offset: number[], location: number[]
      if (option('INPUT')) {
        accepted = server.createCheckpoint()
        offset = [...accepted.originalPcMotion.motion.screenOffset]
        location = [...accepted.actor.location]
        assert.notDeepEqual(offset, [0, 0])
        assert.equal(server.movement, null)
        report.restoredStoppedPlayer = true
      } else {
        const origin = [pc.base.location.x, pc.base.location.y],
          target = [
            [origin[0] + 1, origin[1]],
            [origin[0] - 1, origin[1]],
            [origin[0], origin[1] - 1],
          ].find(p => !server.map.isTileBlocked(p[0], p[1]))
        assert.ok(target)
        await command('resume')
        if (option('APPROACH') === '1') {
          assert.ok(portal)
          assert.equal(portal.open, false)
        }
        const move = portal
          ? await command('use', { targetId: portal.id })
          : await command('move', { target, runRequested: option('GAIT') === 'run' })
        assert.equal(move.status, 'accepted')
        for (let i = 0; i < 12 && !state().locomotion.screenOffset.some((v: number) => v !== 0); i++) {
          now = Math.max(now, server.scriptTickAt + 25)
          await server.advanceSimulationAsync(now)
          await job()
          server.assertHealthyWorld()
        }
        await command('pause')
        await job()
        const before = state(),
          route = server.movement
        assert.equal(before.locomotion.mode, option('GAIT') === 'run' ? 'run' : 'walk')
        offset = [...before.locomotion.screenOffset]
        location = [pc.base.location.x, pc.base.location.y]
        assert.notDeepEqual(offset, [0, 0])
        assert.ok(route)
        assert.equal(route.native, true)
        if (portal) {
          assert.equal(route.pendingUse.targetId, portal.id)
          assert.ok(route.nativePendingUse)
          report.deferredDoorUse = portal.id
        }
        if (option('BASELINE') === '1') {
          const dialogue = engine.prepare({
            scriptId: 'arcanum:1644',
            attachmentId: sogg.sourcePath + '#9',
            attachmentPoint: 9,
            entryLine: 0,
            triggererId: pc.id,
            attacheeId: sogg.sourcePath,
            playerId: pc.id,
          })
          commit(dialogue)
          assert.ok(server.originalConversations.active, 'original dialogue must open while the PC is walking')
          throw Error('Baseline unexpectedly admitted walking dialogue')
        }
        const prefix = observe(),
          interrupt = (d: any) => api.prepareAuthoritySourceDialoguePlayerInterruption(world, server, pc, sogg, d)
        assert.throws(
          () =>
            engine.prepareHostDraft((d: any) =>
              api.withAuthoritySourceDialogueNpc(server, world, sogg, pc, d, (_review: any, _npc: any, walking: any) =>
                walking({}),
              ),
            ),
          /transient dialogue walking invocation/,
        )
        await job()
        assert.deepEqual(observe(), prefix)
        report.forgedWalkingClaimRejected = true
        const undo = engine.prepareHostDraft((d: any) => {
          assert.equal(interrupt(d), 1)
          assert.equal(server.movement === route, true)
        })
        pending = undo
        undo.commit()
        assert.equal(server.movement, null)
        undo.rollback()
        pending = null
        await job()
        assert.deepEqual(observe(), prefix)
        report.walkingCommittedUndo = Object.keys(prefix).length
        const fault = engine.prepareHostDraft((d: any) => {
          assert.equal(interrupt(d), 1)
          d.enlist({
            apply() {
              throw Error('owned walking dialogue late failure')
            },
            rollback() {},
          })
        })
        pending = fault
        assert.throws(() => fault.commit(), /owned walking dialogue late failure/)
        pending = null
        await job()
        assert.deepEqual(observe(), prefix)
        report.walkingLateFault = Object.keys(prefix).length
        const dialogue = engine.prepare({
          scriptId: 'arcanum:1644',
          attachmentId: sogg.sourcePath + '#9',
          attachmentPoint: 9,
          entryLine: 0,
          triggererId: pc.id,
          attacheeId: sogg.sourcePath,
          playerId: pc.id,
        })
        commit(dialogue)
        await job()
        assert.ok(server.originalConversations.active)
        assert.equal(server.movement, null)
        const stopped = state()
        assert.equal(stopped.locomotion.mode, null)
        assert.equal(stopped.locomotion.frame, 0)
        assert.equal(stopped.locomotion.dueGameMs, null)
        assert.equal(stopped.locomotion.segmentTarget, null)
        assert.deepEqual(stopped.locomotion.screenOffset, offset)
        assert.deepEqual([pc.base.location.x, pc.base.location.y], location)
        assert.equal((word() >>> 6) & 31, 0)
        assert.equal((word() >>> 14) & 31, 0)
        const last = server.getSnapshot().actors.find((row: any) => row.id === '0').lastCommand
        assert.equal(last.id, move.id)
        assert.equal(last.status, 'interrupted')
        assert.equal(last.code, 'DIALOGUE_INTERRUPTED')
        if (portal) assert.equal(portal.open, false)
        report.realScriptedConversation = true
        report.oldRouteRetired = true
        report.queuedPlayerTurn = turns().length
        accepted = server.createCheckpoint()
        assert.equal(accepted.originalPcMotion.motion.version, 2)
        assert.deepEqual(accepted.originalPcMotion.motion.screenOffset, offset)
        if (option('NEXT')) fs.writeFileSync(option('NEXT')!, JSON.stringify(accepted) + '\n', { flag: 'wx' })
        const savedSections = sections(accepted)
        server.applyCheckpoint(server.validateCheckpoint(accepted))
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), savedSections)
        report.stoppedPlayerRestore = Object.keys(savedSections).length
      }
      report.acceptedPlayerOffset = offset
      report.acceptedPlayerLocation = location
      const paused = sections(server.createCheckpoint())
      await server.advanceSimulationAsync(server.scriptTickAt + 250)
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), paused)
      report.pausedSections = Object.keys(paused).length
      await command('resume')
      let turnFrames = 0
      for (; turnFrames < 32 && turns().length; turnFrames++) {
        now = Math.max(now, server.scriptTickAt + 25)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
        assert.deepEqual(state().locomotion.screenOffset, offset)
        assert.deepEqual([pc.base.location.x, pc.base.location.y], location)
        assert.equal(server.movement, null)
      }
      assert.equal(turns().length, 0)
      for (let i = 0; i < 4; i++) {
        now = Math.max(now, server.scriptTickAt + 25)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
      }
      await command('pause')
      await job()
      assert.equal(server.movement, null)
      assert.deepEqual(state().locomotion.screenOffset, offset)
      assert.deepEqual([pc.base.location.x, pc.base.location.y], location)
      report.playerTurnFrames = turnFrames
      report.noStaleRouteReplay = true
      if (portal) {
        assert.equal(portal.open, false)
        report.deferredUseNotReplayed = true
      }
      if (option('FINAL'))
        fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
      report.completed = true
      return
    }
    if (option('MODE') === 'pc-dialogue') {
      assert.equal(nativePc, true)
      assert.equal(option('STANDING'), '1')
      assert.equal(server.options.nativeCombat, undefined)
      const world = server.sourceSpellWorld,
        pc = server.player,
        digest = () => sections(server.createCheckpoint()),
        turns = () =>
          world
            .animationSchedulerView()
            .cells.filter((row: any) => row.lane === 'pc-turn' && row.subject === pc.sourcePath),
        word = () => world.pcMotionCheckpointSnapshot().stance.aid.word,
        interrupt = (d: any) => api.prepareAuthoritySourceDialoguePlayerInterruption(world, server, pc, sogg, d)
      let active: any
      if (option('INPUT')) {
        active = server.createCheckpoint()
        assert.equal(active.originalPcMotion.version, 3)
        assert.equal(active.originalPcMotion.turns.length, 1)
      } else {
        const start = digest(),
          beforeWord = word()
        let traps = 0
        const foreign = new Proxy(
          {},
          {
            get() {
              traps++
              throw Error('foreign PC dialogue input')
            },
            getPrototypeOf() {
              traps++
              throw Error('foreign PC dialogue prototype')
            },
          },
        )
        for (const args of [
          [foreign, server, pc, sogg],
          [world, foreign, pc, sogg],
          [world, server, foreign, sogg],
          [world, server, pc, foreign],
        ])
          assert.throws(() =>
            engine.prepareHostDraft((d: any) => api.requestAuthoritySourceDialoguePlayerTurn(...args, d)),
          )
        assert.equal(traps, 0)
        await job()
        assert.deepEqual(digest(), start)
        report.foreignPlayerInputsRejected = true
        const location = api.readOriginalSourceActorState(server.resources, pc).location,
          resourceIds = new Set(server.getSnapshot().resources.actors.map((r: any) => r.id)),
          speakers = [
            sogg,
            ...[...server.world.entityManager.entities.values()].filter(
              (a: any) =>
                a.base.type === 'Npc' &&
                resourceIds.has(a.sourcePath) &&
                [17106, 17190, 17139, 17208, 17092].includes(a.base.prototype),
            ),
          ],
          choices = speakers
            .map((speaker: any) => {
              const direction = api.originalSpellRotationBetween(
                  location,
                  api.readOriginalSourceActorState(server.resources, speaker).location,
                ),
                delta = (direction - ((beforeWord >>> 11) & 7) + 8) % 8
              return { speaker, direction, distance: Math.min(delta, 8 - delta) }
            })
            .sort((a: any, b: any) => b.distance - a.distance),
          choice = choices[0]
        assert.ok(choice && choice.distance >= 2, 'real NPC with a nontrivial PC-facing direction required')
        const request = (d: any) => {
          assert.equal(interrupt(d), 1)
          const result = api.requestAuthoritySourceDialoguePlayerTurn(world, server, pc, choice.speaker, d)
          assert.equal(result.registered, true)
          assert.equal(result.direction, choice.direction)
        }
        const undo = engine.prepareHostDraft(request)
        pending = undo
        undo.commit()
        undo.rollback()
        pending = null
        await job()
        assert.deepEqual(digest(), start)
        report.playerTurnCommittedUndo = Object.keys(start).length
        const fault = engine.prepareHostDraft((d: any) => {
          request(d)
          d.enlist({
            apply() {
              throw Error('owned PC dialogue late fault')
            },
            rollback() {},
          })
        })
        pending = fault
        assert.throws(() => fault.commit(), /owned PC dialogue late fault/)
        pending = null
        await job()
        assert.deepEqual(digest(), start)
        report.playerTurnLateFault = Object.keys(start).length
        commit(engine.prepareHostDraft(request))
        await job()
        assert.equal(turns().length, 1)
        assert.equal(word(), beforeWord)
        report.queuedWithoutPoseWrite = true
        active = server.createCheckpoint()
        assert.equal(active.originalNativeCombat, null)
        assert.equal(active.originalPcMotion.version, 3)
        assert.equal(active.originalPcMotion.turns.length, 1)
        if (option('OUTPUT')) fs.writeFileSync(option('OUTPUT')!, JSON.stringify(active) + '\n', { flag: 'wx' })
        const activeDigest = digest()
        for (const mutate of [
          (s: any) => (s.originalPcMotion.turns[0].initialData.knownWords[30] = 8),
          (s: any) => (s.originalPcMotion.turns[0].state.frames[0].turnDirection ^= 1),
          (s: any) => (s.originalPcMotion.turns[0].cell.subject = sogg.sourcePath),
          (s: any) => s.originalPcMotion.turns[0].state.dueNative++,
          (s: any) => (s.originalPcMotion.turns[0].notifications[0].knownBytes[0] ^= 1),
          (s: any) => (s.originalPcMotion.turns = []),
          (s: any) => s.originalAnimationScheduler.cells.find((c: any) => c.lane === 'pc-turn').generation++,
        ]) {
          const invalid = JSON.parse(JSON.stringify(active))
          mutate(invalid)
          assert.throws(() => {
            const prepared = server.validateCheckpoint(invalid)
            try {
              server.applyCheckpoint(prepared)
            } finally {
              prepared.discard?.()
            }
          })
          await job()
          assert.deepEqual(digest(), activeDigest)
        }
        report.invalidPlayerTurns = 7
        const renew = (undo: boolean) => {
          const registration = server.world.entityManager.prepareStagedEntities([]),
            universe = server.captureReferenceUniverse({ registration })
          let receipt: any,
            installed = false,
            delegated = false
          try {
            const registry = registration.entityRegistry,
              references = server.liveReferences.prepareUniverse(registry, universe, registration)
            delegated = true
            try {
              receipt = server.prepareReferenceWorldCommit(references, registry, {
                registration,
                ...(server.spatialJournal
                  ? { links: server.spatialJournal.prepare([], { allocations: references.allocations, registry }) }
                  : {}),
              })
            } catch (e) {
              references.discard()
              throw e
            }
            registration.preflight()
            receipt.preflightApply()
            registration.apply()
            installed = true
            receipt.apply()
            if (undo) {
              receipt.preflightRollback()
              receipt.rollback()
              registration.rollback()
              installed = false
              receipt.discard()
            } else {
              receipt.publish()
              registration.publish()
              receipt.discard()
              installed = false
            }
          } finally {
            if (installed) {
              receipt?.rollback()
              registration.rollback()
              receipt?.discard()
            }
            if (!delegated) universe.dispose()
          }
        }
        renew(true)
        await job()
        assert.deepEqual(digest(), activeDigest)
        report.playerRegistryUndo = Object.keys(activeDigest).length
        const retained = world.pcMotionCheckpointSnapshot(),
          coreBefore = world.animationSchedulerView()
        renew(false)
        await job()
        const lightImage = server.objectLights.snapshot()
        report.registryLightReferences = [
          pc,
          sogg,
          ...[...server.world.entityManager.entities.values()].filter(
            (e: any) => e.base.type === 'Npc' && e.base.prototype === 17190,
          ),
        ].map((actor: any) => {
          const h = server.liveReferences.handleFor(actor),
            r = h && server.liveReferences.allocationRow(h),
            light = lightImage.owners.find((x: any) => x.sourcePath === actor.sourcePath)
          return {
            id: actor.sourcePath,
            current: r ? { key: r.row.key, incarnation: r.row.incarnation } : null,
            light: light ? { key: light.referenceKey, incarnation: light.referenceIncarnation } : null,
          }
        })
        assert.deepEqual(world.pcMotionCheckpointSnapshot(), retained)
        assert.deepEqual(world.animationSchedulerView(), coreBefore)
        report.playerRegistryRenewed = true
        const field = Object.getOwnPropertyDescriptor(server, 'prepareReferenceWorldCommit'),
          delegate = server.prepareReferenceWorldCommit
        try {
          Object.defineProperty(server, 'prepareReferenceWorldCommit', {
            configurable: true,
            value: function (...args: any[]) {
              const actual = Reflect.apply(delegate, this, args) as any
              return Object.freeze({
                ...actual,
                apply() {
                  actual.apply()
                  throw Error('owned PC turn restore late fault')
                },
              })
            },
          })
          const prepared = server.validateCheckpoint(active)
          assert.throws(
            () => server.applyCheckpoint(prepared),
            (e: any) => {
              const messages: string[] = []
              for (let v = e, n = 0; v && n < 5; v = v.cause, n++) messages.push(String(v.message))
              report.playerRestoreLateFaultCauses = messages
              return e.code === 'CHECKPOINT_INVALID' && messages.includes('owned PC turn restore late fault')
            },
          )
        } finally {
          if (field) Object.defineProperty(server, 'prepareReferenceWorldCommit', field)
          else Reflect.deleteProperty(server, 'prepareReferenceWorldCommit')
        }
        await job()
        assert.deepEqual(digest(), activeDigest)
        report.playerRestoreLateFaultRollback = Object.keys(activeDigest).length
        const undoCancel = engine.prepareHostDraft((d: any) => assert.equal(interrupt(d), 1))
        pending = undoCancel
        undoCancel.commit()
        undoCancel.rollback()
        pending = null
        await job()
        assert.deepEqual(digest(), activeDigest)
        report.playerInterruptionUndo = Object.keys(activeDigest).length
        commit(engine.prepareHostDraft((d: any) => assert.equal(interrupt(d), 1)))
        await job()
        assert.equal(turns().length, 0)
        report.playerTurnInterrupted = true
        server.applyCheckpoint(server.validateCheckpoint(active))
        await job()
        assert.deepEqual(digest(), activeDigest)
        report.playerTurnRestore = true
      }
      const desired = active.originalPcMotion.turns[0].initialData.knownWords[30],
        beforeClock = world.animationSchedulerView().clockNative
      await pump()
      assert.equal(world.animationSchedulerView().clockNative, beforeClock)
      assert.equal(turns().length, 1)
      report.pausedPlayerTurn = true
      await command('resume')
      now = Math.max(now, server.scriptTickAt + 1)
      await server.advanceSimulationAsync(now)
      await job()
      server.assertHealthyWorld()
      await command('pause')
      assert.equal(turns().length, 1)
      const middle = server.createCheckpoint(),
        middleDigest = digest()
      server.applyCheckpoint(server.validateCheckpoint(middle))
      await job()
      assert.deepEqual(digest(), middleDigest)
      report.midTurnRestore = true
      await command('resume')
      for (let n = 0; turns().length && n < 16; n++) await pump()
      await command('pause')
      assert.equal(turns().length, 0)
      assert.equal((word() >>> 11) & 7, desired)
      assert.equal(world.pcMotionCheckpointSnapshot().version, 3)
      assert.equal(server.originalConversations.active, null)
      report.playerTurnCompleted = true
      report.finalDirection = desired
      report.sections = Object.keys(digest()).length
      if (option('FINAL'))
        fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
      report.completed = true
      return
    }
    if (option('MODE') === 'dialogue-turn-replay') {
      assert.ok(option('INPUT'))
      assert.equal(nativePc, true)
      assert.equal(option('STANDING'), '1')
      const world = server.sourceSpellWorld,
        goal = () => server.ai.snapshot().brains.find((b: any) => b.id === sogg.sourcePath).originalFollow,
        before = server.ai.originalScreenOffset(sogg.sourcePath)
      assert.equal(world.followerTurnActive(sogg.sourcePath), true)
      assert.ok(before.some((n: number) => n !== 0))
      assert.equal(goal().active, null)
      assert.equal(goal().pending, null)
      assert.equal(goal().locomotion.mode, null)
      const count = Number(option('FRAMES'))
      assert.ok(Number.isSafeInteger(count) && count > 0 && count <= 32)
      await command('resume')
      for (let i = 0; i < count; i++) await pump()
      await command('pause')
      report.continuationFrames = count
      assert.equal(world.followerTurnActive(sogg.sourcePath), false)
      assert.deepEqual(server.ai.originalScreenOffset(sogg.sourcePath), before)
      report.artProjection = art()
      report.offCenterTurnCompleted = true
      report.sections = Object.keys(sections(server.createCheckpoint())).length
      if (option('FINAL'))
        fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
      report.completed = true
      return
    }
    if (option('MODE') === 'door-dialogue') {
      assert.equal(nativePc, true)
      assert.equal(option('STANDING'), '1')
      const world = server.sourceSpellWorld,
        pc = server.player,
        ai = server.ai,
        id = sogg.sourcePath,
        brain = () => ai.snapshot().brains.find((b: any) => b.id === id),
        digest = () => sections(server.createCheckpoint()),
        admission = (d: any) => api.prepareAuthoritySourceDialogueNpcAdmission(world, server, sogg, pc, d),
        portal = [...server.doors.states.values()].find(
          (row: any) => row.entity.base.location.x === 84196 && row.entity.base.location.y === 90234,
        ) as any
      assert.ok(portal)
      assert.equal(portal.open, false)
      assert.equal(server.aiDoors.canPlan(sogg, 84196, 90234), true)
      assert.deepEqual([pc.base.location.x, pc.base.location.y], [84196, 90232])
      const originalOpen = server.aiDoors.ensureOpen
      let openingCalls = 0,
        inFlightRefused = false
      t.mock.method(server.aiDoors, 'ensureOpen', function (this: any, ...args: any[]) {
        openingCalls++
        const before = sections({
          ai: ai.snapshot(),
          social: social.snapshot(),
          scripts: engine.snapshot(),
          resources: server.resources.snapshot(),
        })
        assert.throws(() => engine.prepareHostDraft((d: any) => admission(d)), /in-flight door action/)
        assert.deepEqual(
          sections({
            ai: ai.snapshot(),
            social: social.snapshot(),
            scripts: engine.snapshot(),
            resources: server.resources.snapshot(),
          }),
          before,
        )
        inFlightRefused = true
        const result = Reflect.apply(originalOpen, this, args) as any
        report.actualOpeningResult = result
        return result
      })
      await command('resume')
      for (let i = 0; i < 320 && !brain().pendingDoor; i++) {
        now = Math.max(now, server.scriptTickAt + 25)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
      }
      await command('pause')
      await job()
      const pendingBrain = brain(),
        goal = pendingBrain.originalFollow.active
      report.pendingDoorObservation = {
        npc: [sogg.base.location.x, sogg.base.location.y],
        player: [pc.base.location.x, pc.base.location.y],
        door: pendingBrain.pendingDoor,
        goal: goal && {
          kind: goal.kind,
          phase: goal.phase,
          pathIndex: goal.pathIndex,
          next: goal.path?.[goal.pathIndex + 1],
        },
        outcome: pendingBrain.originalFollow.lastOutcome,
      }
      assert.ok(pendingBrain.pendingDoor, JSON.stringify(report.pendingDoorObservation))
      assert.equal(pendingBrain.pendingDoor.id, portal.id)
      assert.ok(goal)
      assert.equal(openingCalls, 0)
      report.genuineWaitingDoor = true
      const waiting = server.createCheckpoint(),
        before = digest()
      if (option('NEXT')) fs.writeFileSync(option('NEXT')!, JSON.stringify(waiting) + '\n', { flag: 'wx' })
      server.applyCheckpoint(server.validateCheckpoint(waiting))
      await job()
      assert.deepEqual(digest(), before)
      report.waitingDoorRestore = Object.keys(before).length
      const undo = engine.prepareHostDraft((d: any) => assert.equal(admission(d), 0))
      pending = undo
      undo.commit()
      assert.equal(brain().pendingDoor, null)
      undo.rollback()
      pending = null
      await job()
      assert.deepEqual(digest(), before)
      report.waitingDoorUndo = Object.keys(before).length
      const fault = engine.prepareHostDraft((d: any) => {
        assert.equal(admission(d), 0)
        d.enlist({
          apply() {
            throw Error('owned waiting door dialogue fault')
          },
          rollback() {},
        })
      })
      pending = fault
      assert.throws(() => fault.commit(), /owned waiting door dialogue fault/)
      pending = null
      await job()
      assert.deepEqual(digest(), before)
      report.waitingDoorFault = Object.keys(before).length
      // Observe the actual next production door call. The real action remains
      // installed; the wrapper only checks refusal of reentrant dialogue.
      await command('resume')
      now = Math.max(now, server.scriptTickAt + 25)
      await server.advanceSimulationAsync(now)
      await job()
      server.assertHealthyWorld()
      await command('pause')
      await job()
      assert.equal(openingCalls, 1)
      assert.equal(inFlightRefused, true)
      assert.equal(report.actualOpeningResult.opened, true)
      assert.equal(portal.open, true)
      report.inFlightRefused = true
      await command('resume')
      for (let i = 0; i < 80 && sogg.base.location.y >= 90234; i++) {
        now = Math.max(now, server.scriptTickAt + 25)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
      }
      await command('pause')
      await job()
      assert.ok(sogg.base.location.y < 90234, 'Follow must actually traverse the opened original door')
      assert.equal(openingCalls, 1)
      assert.equal(sogg.map.getTile(sogg.base.location.x, sogg.base.location.y).Npc[sogg.id] === sogg, true)
      report.followTraversedDoor = [sogg.base.location.x, sogg.base.location.y]
      server.applyCheckpoint(server.validateCheckpoint(waiting))
      await job()
      assert.deepEqual(digest(), before)
      report.openingRewound = true
      const open = engine.prepare({
        scriptId: 'arcanum:1644',
        attachmentId: id + '#9',
        attachmentPoint: 9,
        entryLine: 0,
        triggererId: pc.id,
        attacheeId: id,
        playerId: pc.id,
      })
      commit(open)
      await job()
      assert.ok(server.originalConversations.active)
      assert.equal(brain().pendingDoor, null)
      assert.equal(brain().originalFollow.active, null)
      assert.equal(brain().originalFollow.pending, null)
      assert.equal(portal.open, false)
      const accepted = server.createCheckpoint(),
        acceptedDigest = digest()
      server.applyCheckpoint(server.validateCheckpoint(accepted))
      await job()
      assert.deepEqual(digest(), acceptedDigest)
      report.cancelledDoorRestore = Object.keys(acceptedDigest).length
      const calls = openingCalls
      await command('resume')
      for (let i = 0; i < 4; i++) {
        now = Math.max(now, server.scriptTickAt + 25)
        await server.advanceSimulationAsync(now)
        await job()
        server.assertHealthyWorld()
      }
      await command('pause')
      await job()
      assert.equal(openingCalls, calls)
      assert.equal(portal.open, false)
      assert.equal(brain().pendingDoor, null)
      report.cancelledDoorNotReplayed = true
      if (option('FINAL'))
        fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
      report.nativePcDialogueClaim = false
      report.sections = Object.keys(before).length
      report.completed = true
      return
    }
    if (option('MODE') === 'admission') {
      assert.equal(nativePc, true)
      assert.equal(option('STANDING'), '1')
      assert.equal(server.options.nativeCombat, undefined)
      const world = server.sourceSpellWorld,
        pc = server.player,
        digest = () => sections(server.createCheckpoint()),
        turns = () =>
          world
            .animationSchedulerView()
            .cells.filter((row: any) => row.lane === 'turn' && row.subject === sogg.sourcePath),
        prepare = (draft: any) => api.prepareAuthoritySourceDialogueNpcAdmission(world, server, sogg, pc, draft)
      const start = digest()
      let result: number | undefined,
        traps = 0
      const foreign = new Proxy(
        {},
        {
          get() {
            traps++
            throw Error('foreign Source input')
          },
          getPrototypeOf() {
            traps++
            throw Error('foreign Source prototype')
          },
        },
      )
      for (const args of [
        [foreign, server, sogg, pc],
        [world, foreign, sogg, pc],
        [world, server, foreign, pc],
        [world, server, sogg, foreign],
      ]) {
        assert.throws(() =>
          engine.prepareHostDraft((d: any) => api.prepareAuthoritySourceDialogueNpcAdmission(...args, d)),
        )
      }
      assert.equal(traps, 0)
      await job()
      assert.deepEqual(digest(), start)
      report.foreignAdmissionInputsRejected = true
      const shadows: [[object, string], [object, string]] = [
          [world, 'prepareSourceDialogueNpcAdmission'],
          [server, 'withSourceDialogueNpc'],
        ],
        descriptors = shadows.map(([owner, key]) => Object.getOwnPropertyDescriptor(owner, key))
      try {
        for (const [owner, key] of shadows)
          Object.defineProperty(owner, key, {
            configurable: true,
            get() {
              traps++
              throw Error('shadowed Source admission')
            },
          })
        commit(
          engine.prepareHostDraft((d: any) => {
            result = prepare(d)
          }),
        )
      } finally {
        shadows.forEach(([owner, key], index) => {
          const before = descriptors[index]
          if (before) Object.defineProperty(owner, key, before)
          else Reflect.deleteProperty(owner, key)
        })
      }
      assert.equal(result, 0)
      assert.equal(traps, 0)
      await job()
      assert.deepEqual(digest(), start)
      report.idleAdmissionWithoutNativePair = true
      let escaped: (() => void) | undefined
      const lease = engine.prepareHostDraft((d: any) =>
        api.withAuthoritySourceDialogueNpc(server, world, sogg, pc, d, (review: any) => {
          escaped = review
          review()
        }),
      )
      lease.rollback()
      assert.ok(escaped)
      assert.throws(() => escaped!(), /expired/)
      assert.throws(
        () =>
          engine.prepareHostDraft((d: any) =>
            api.withAuthoritySourceDialogueNpc(server, world, sogg, pc, d, () =>
              Promise.reject(Error('owned async Source body')),
            ),
          ),
        /synchronously/,
      )
      await job()
      assert.deepEqual(digest(), start)
      report.inputScopeRevoked = true
      const oldWord = server.ai.originalCurrentAid(sogg.sourcePath),
        direction = (((oldWord >>> 11) & 7) + 2) & 7
      commit(
        engine.prepareHostDraft((d: any) => {
          const request = world.requestActorAnimationTurn(sogg.sourcePath, direction, d)
          assert.equal(request.registered, true)
          assert.equal(request.nativeReturn, 1)
        }),
      )
      await job()
      assert.equal(turns().length, 1)
      assert.equal(server.ai.originalCurrentAid(sogg.sourcePath), oldWord)
      const active = digest(),
        cancel = engine.prepareHostDraft((d: any) => {
          assert.equal(prepare(d), 0)
        })
      pending = cancel
      cancel.commit()
      cancel.rollback()
      pending = null
      await job()
      assert.equal(turns().length, 1)
      assert.deepEqual(digest(), active)
      report.admissionCommittedUndo = Object.keys(active).length
      const fault = engine.prepareHostDraft((d: any) => {
        assert.equal(prepare(d), 0)
        d.enlist({
          apply() {
            throw Error('owned Source admission late fault')
          },
          rollback() {},
        })
      })
      pending = fault
      assert.throws(() => fault.commit(), /owned Source admission late fault/)
      pending = null
      await job()
      assert.deepEqual(digest(), active)
      report.admissionLateFault = Object.keys(active).length
      commit(
        engine.prepareHostDraft((d: any) => {
          assert.equal(prepare(d), 0)
        }),
      )
      await job()
      assert.equal(turns().length, 0)
      report.realTurnInterrupted = true
      // SO is an actual accepted DLG operation, not a fabricated active goal.
      // Before its first due frame, the ordinary active-only view is false.
      commit(
        engine.prepareHostDraft((d: any) =>
          social.draft(pc, d).effect(sogg.sourcePath, { kind: 'spread-out', diagnostic }),
        ),
      )
      await job()
      const ai = server.ais.get(server.map.id),
        activity = api.captureAuthorityAiActivity(ai, sogg)
      assert.equal(api.readAuthorityAiActivity(activity, ai).originalFollowActive, false)
      assert.equal(api.readAuthorityAiOriginalFollowMainGoal(activity, ai), true)
      const pendingBefore = digest(),
        pendingCancel = engine.prepareHostDraft((d: any) => assert.equal(prepare(d), 0))
      pending = pendingCancel
      pendingCancel.commit()
      assert.equal(api.readAuthorityAiOriginalFollowMainGoal(api.captureAuthorityAiActivity(ai, sogg), ai), false)
      pendingCancel.rollback()
      pending = null
      await job()
      assert.deepEqual(digest(), pendingBefore)
      report.pendingFollowCleanupUndo = Object.keys(pendingBefore).length
      const other = [...server.world.entityManager.entities.values()].find(
        (actor: any) => actor.base.type === 'Npc' && actor.base.prototype === 17190,
      )
      assert.ok(other)
      commit(
        engine.prepareHostDraft((d: any) =>
          assert.equal(api.prepareAuthoritySourceDialogueNpcAdmission(world, server, other, pc, d), 0),
        ),
      )
      await job()
      assert.deepEqual(digest(), pendingBefore)
      report.independentSecondNpc = true
      const saved = server.createCheckpoint()
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(digest(), pendingBefore)
      commit(engine.prepareHostDraft((d: any) => assert.equal(prepare(d), 0)))
      await job()
      assert.equal(api.readAuthorityAiOriginalFollowMainGoal(api.captureAuthorityAiActivity(ai, sogg), ai), false)
      report.restoredPendingMainInterrupted = true
      assert.equal(server.originalConversations.active, null)
      report.nativePcDialogueClaim = false
      report.sections = Object.keys(pendingBefore).length
      report.completed = true
      return
    }
    const turnMode = ['turn', 'turn-replay'].includes(option('MODE')!)
    if (!turnMode) assert.equal(social.leaderId(sogg.sourcePath), '0')
    if (['turn', 'turn-replay'].includes(option('MODE')!)) {
      const startingLeader = social.leaderId(sogg.sourcePath),
        compound = option('PARTY_TURN') === '1'
      assert.equal(startingLeader === null || startingLeader === '0', true)
      if (compound) assert.equal(startingLeader, '0')
      report.turnLeader = startingLeader
      assert.equal(nativePc, true)
      assert.equal(option('STANDING'), '1')
      const cells = (image = server.createCheckpoint()) =>
          image.originalActorAnimation.cells.filter(
            (row: any) => row.state.actorId === sogg.sourcePath && (row.state.active || row.state.process),
          ),
        word = () => server.ai.originalCurrentAid(sogg.sourcePath),
        cache = (image = server.createCheckpoint()) =>
          image.originalActorAnimation.actors.find((row: any) => row.actorId === sogg.sourcePath).currentAid,
        follow = () => server.ai.snapshot().brains.find((row: any) => row.id === sogg.sourcePath).originalFollow
      let requested: number
      if (option('MODE') === 'turn') {
        const start = server.player.base.location,
          Point = start.constructor,
          npc = sogg.base.location
        const targets: number[][] = []
        for (let r = 1; r <= 4; r++)
          for (let dx = -r; dx <= r; dx++)
            for (let dy = -r; dy <= r; dy++)
              if (Math.max(Math.abs(dx), Math.abs(dy)) === r) targets.push([start.x + dx, start.y + dy])
        report.turnTargets = []
        for (const point of targets) {
          report.turnTargets.push({
            point,
            distance: Math.max(Math.abs(point[0]! - npc.x), Math.abs(point[1]! - npc.y)),
            blocked: server.map.isTileBlocked(...point),
            path: server.map.pathFind.findPath(start, new Point(point)).length,
            rotation: api.originalSpellRotationBetween({ low: npc.y, high: npc.x }, { low: point[1], high: point[0] }),
          })
          await job()
        }
        const target = report.turnTargets
          .filter(
            (row: any) =>
              row.distance <= 4 &&
              !row.blocked &&
              row.path >= 1 &&
              row.path <= 6 &&
              row.rotation !== ((word() >>> 11) & 7),
          )
          .sort((a: any, b: any) => a.path - b.path)[0]?.point
        assert.ok(
          target,
          'a bounded real nearby floor path must change the desired facing; ' + JSON.stringify(report.turnTargets),
        )
        console.log('turn stage floor', target, Math.round(process.memoryUsage().heapUsed / 1048576))
        await command('resume')
        const move = await command('move', { target })
        for (
          let i = 0;
          (server.movement !== null ||
            api.readAuthorityOriginalSourcePcMoveStatus(server.sourceSpellWorld, server.player).length) &&
          i < 192;
          i++
        )
          await pump()
        assert.equal(server.movement === null, true)
        assert.equal(api.readAuthorityOriginalSourcePcMoveStatus(server.sourceSpellWorld, server.player).length, 0)
        const last = server.getSnapshot().actors.find((row: any) => row.id === '0').lastCommand
        assert.equal(last.id, move.id)
        assert.equal(last.status, 'completed')
        await command('pause')
        assert.equal(follow().active, null)
        assert.equal(follow().pending, null)
        assert.equal(follow().locomotion.mode, null)
        console.log('turn stage positioned', Math.round(process.memoryUsage().heapUsed / 1048576))
        let beforeImage: any = server.createCheckpoint()
        const initial = sections(beforeImage),
          beforeCache = cache(beforeImage)
        report.beforeTurn = { projection: art(), cache: beforeCache, follow: follow() }
        if (option('ADOPTION') === '1')
          assert.notEqual(
            beforeCache,
            word(),
            'actual Follow must have changed the facing since the previous Native turn',
          )
        beforeImage = null
        await job()
        let outcome: any
        if (compound) {
          assert.throws(
            () =>
              engine.prepareHostDraft((draft: any): void => {
                social.draft(server.player, draft).effect(sogg.sourcePath, { kind: 'spread-out', diagnostic })
                runtime.prepareSpeechFacing(sogg.sourcePath, '0', draft)
              }),
            /compound follower rotation requires an unchanged idle pose/,
          )
          assert.deepEqual(sections(server.createCheckpoint()), initial)
          await job()
          report.competingMainGoalRejected = true
        }
        const prepare = () =>
          engine.prepareHostDraft((draft: any): void => {
            if (compound) social.draft(server.player, draft).effect(sogg.sourcePath, { kind: 'wait', diagnostic })
            outcome = runtime.prepareSpeechFacing(sogg.sourcePath, '0', draft)
          })
        pending = prepare()
        assert.equal(outcome.kind, 'turn-requested')
        requested = outcome.rotation
        assert.notEqual(requested, (word() >>> 11) & 7)
        const priorWord = word()
        pending.commit()
        assert.equal(word(), priorWord, 'registration does not rotate before its first callback')
        if (compound)
          assert.equal(social.party.snapshot().members.find((row: any) => row.id === sogg.sourcePath).state, 'waiting')
        pending.rollback()
        pending = null
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), initial)
        report.turnRegistrationUndo = true
        await job()
        console.log('turn stage undo', Math.round(process.memoryUsage().heapUsed / 1048576))
        commit(prepare())
        await job()
        let registered: any = server.createCheckpoint()
        assert.equal(cells(registered).length, 1)
        assert.equal(cells(registered)[0].state.frames[0].goal, 53)
        assert.equal(
          cache(registered),
          word(),
          'queue cache adopts the actual accepted facing before its first callback',
        )
        report.registeredArt = art()
        report.requested = requested
        await job()
        console.log('turn stage registered', Math.round(process.memoryUsage().heapUsed / 1048576))
        for (const change of [
          (bad: any) => {
            const brain = bad.ai.maps.flatMap((m: any) => m.state.brains).find((b: any) => b.id === sogg.sourcePath)
            brain.originalFollow.locomotion.direction = (brain.originalFollow.locomotion.direction + 1) & 7
          },
          (bad: any) => {
            const w = bad.originalActorAnimation.actors.find((w: any) => w.actorId === sogg.sourcePath)
            w.currentAid = (w.currentAid & ~0x3800) | (((((w.currentAid >>> 11) & 7) + 1) & 7) << 11)
          },
        ]) {
          let bad: any = structuredClone(registered)
          change(bad)
          assert.throws(() => server.validateCheckpoint(bad), /checkpoint|follower turn/i)
          bad = null
          await job()
        }
        report.conflictingTurnSavesRejected = true
        console.log('turn stage corrupted', Math.round(process.memoryUsage().heapUsed / 1048576))
        const hold = sections(registered)
        await pump()
        assert.deepEqual(sections(server.createCheckpoint()), hold)
        report.turnPause = true
        server.applyCheckpoint(server.validateCheckpoint(registered))
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), hold)
        assert.equal(cache(), word())
        report.activeTurnRestore = true
        if (option('NEXT')) fs.writeFileSync(option('NEXT')!, JSON.stringify(registered) + '\n', { flag: 'wx' })
        registered = null
        await job()
        console.log('turn stage restored', Math.round(process.memoryUsage().heapUsed / 1048576))
        if (compound) {
          assert.equal(social.party.snapshot().members.find((row: any) => row.id === sogg.sourcePath).state, 'waiting')
          report.compoundRegistration = true
        }
        commit(
          engine.prepareHostDraft((draft: any): void => {
            const skipped = runtime.prepareSpeechFacing(sogg.sourcePath, '0', draft)
            assert.equal(skipped.kind, 'main-goal')
          }),
        )
        assert.equal(cells().length, 1)
      } else {
        assert.ok(option('INPUT'))
        assert.equal(cells().length, 1)
        requested = cells()[0].state.frames[0].rotation
        report.requested = requested
        if (compound) {
          assert.equal(social.party.snapshot().members.find((row: any) => row.id === sogg.sourcePath).state, 'waiting')
          report.restoredCompoundRegistration = true
        }
      }
      const trace = [(word() >>> 11) & 7]
      await command('resume')
      if (compound) {
        const world = server.sourceSpellWorld,
          original = engine.host.prepareFinalizedWorld
        const audit = () =>
          sections({
            ai: server.ai.snapshot(),
            social: social.snapshot(),
            scripts: engine.snapshot(),
            resources: server.resources.snapshot(),
            calendar: server.calendar.snapshot(),
            actors: world.actorAnimationSnapshot(),
            common: world.animationSchedulerView(),
            lights: server.objectLights.snapshot(),
            ground: server.sourceGroundOrder.snapshot(),
            references: server.liveReferences.snapshot(),
          })
        let inject = false,
          faultApplied = false
        t.mock.method(engine.host, 'prepareFinalizedWorld', function (this: any, ...args: any[]) {
          const work = Reflect.apply(original, this, args) as any
          if (!inject) return work
          assert.ok(work)
          return Object.freeze({
            rollbackBarrier: true,
            preflightApply: () => work.preflightApply(),
            apply() {
              work.apply()
              faultApplied = true
              throw Error('owned compound follower apply fault')
            },
            preflightRollback: () => work.preflightRollback(),
            rollback: () => work.rollback(),
            publish: () => work.publish(),
            discard: () => work.discard(),
          })
        })
        // Accept real production clock ticks, then step their actual common queue
        // heads. No cell, word, actor location or saved brain is manufactured.
        for (let clock = 0; clock < 8 && !report.compoundSetterUndo; clock++) {
          server.scripts.tick(
            25,
            server.player,
            (draft: any) => {
              server.assertSourceAnimationDraft(draft)
              draft.enlist(server.calendar.prepareAdvance(draft.gameClockMs()))
              server.eyeCandyPool.stageAdvance(25, false, draft)
            },
            (draft: any) => {
              server.assertSourceAnimationDraft(draft)
              world.stageAnimationClock(25, false, draft)
            },
          )
          await job()
          server.assertHealthyWorld()
          for (let n = 0; n < 32; n++) {
            const view = world.animationSchedulerView(),
              next = view.inFlight ?? (view.main[0]?.dueNative <= view.clockNative ? view.main[0] : null)
            if (!next) break
            const before = audit(),
              oldWord = word(),
              prepare = () =>
                engine.prepareHostDraft(
                  (draft: any): void => {
                    assert.ok(world.stepAnimationSchedulerEvent(draft))
                    social.draft(server.player, draft).effect(sogg.sourcePath, { kind: 'dismiss', diagnostic })
                  },
                  { scriptId: 'engine:original-animation', line: 0 },
                )
            pending = prepare()
            pending.commit()
            assert.equal(social.leaderId(sogg.sourcePath), null)
            const changed = word() !== oldWord
            pending.preflightRollback()
            pending.rollback()
            pending = null
            assert.equal(word(), oldWord)
            assert.deepEqual(audit(), before)
            await job()
            if (!changed) {
              commit(
                engine.prepareHostDraft(
                  (draft: any): void => {
                    assert.ok(world.stepAnimationSchedulerEvent(draft))
                  },
                  { scriptId: 'engine:original-animation', line: 0 },
                ),
              )
              await job()
              continue
            }
            report.compoundSetterUndo = true
            inject = true
            let failed: any
            try {
              failed = prepare()
            } finally {
              inject = false
            }
            assert.throws(() => failed.commit(), /owned compound follower apply fault/)
            failed.rollback()
            assert.equal(faultApplied, true)
            assert.deepEqual(audit(), before)
            await job()
            report.compoundSetterFault = true
            report.compoundRollbackOwners = Object.keys(before).length
            commit(prepare())
            assert.notEqual(word(), oldWord)
            assert.equal(social.leaderId(sogg.sourcePath), null)
            art()
            trace.push((word() >>> 11) & 7)
            report.compoundSetterCommitted = true
            await job()
            break
          }
          for (const _ of world.animationSchedulerBoundaries()) await job()
        }
        assert.equal(report.compoundSetterUndo, true)
        assert.equal(report.compoundSetterFault, true)
        assert.equal(report.compoundSetterCommitted, true)
      }
      if (option('POSE_UNDO') === '1') {
        const world = server.sourceSpellWorld,
          original = world.prepareFollowerTurnPoses
        t.mock.method(world, 'prepareFollowerTurnPoses', function (this: any, ...args: any[]) {
          const prepared = Reflect.apply(
            original,
            this,
            args,
          ) as readonly import('../src/shared/scripting/ScriptApi').PreparedScriptParticipant[]
          if (prepared.length && !report.poseCommittedUndo) {
            assert.equal(prepared.length, 1)
            const before = word()
            prepared[0].apply()
            assert.notEqual(word(), before)
            prepared[0].rollback()
            assert.equal(word(), before)
            prepared[0].discard?.()
            report.poseCommittedUndo = true
            // Reprepare from the genuine same sealed native word tape. No actor,
            // frame, direction, Source supplier or queue membership is fabricated.
            return Reflect.apply(original, this, args)
          }
          return prepared
        })
        assert.throws(
          () => server.ai.prepareOriginalFollowerRotation(runtime, sogg.sourcePath, word(), word() ^ 0x800),
          /rotation claim/,
        )
      }
      for (let i = 0; server.sourceSpellWorld.followerTurnActive(sogg.sourcePath) && i < 16; i++) {
        await pump()
        const facing = (word() >>> 11) & 7
        if (facing !== trace.at(-1)) {
          assert.equal(facing, api.planOriginalActorRotation(trace.at(-1), requested, 'ordinary').next)
          trace.push(facing)
        }
        art()
      }
      assert.equal(server.sourceSpellWorld.followerTurnActive(sogg.sourcePath), false)
      assert.equal((word() >>> 11) & 7, requested)
      assert.ok(trace.length > 1)
      if (option('POSE_UNDO') === '1') assert.equal(report.poseCommittedUndo, true)
      assert.equal(social.leaderId(sogg.sourcePath), compound ? null : startingLeader)
      assert.equal(
        server.sourceSpellWorld.peekActorAnimationAid(sogg),
        null,
        'AI remains the sole Ground word provider',
      )
      report.turnTrace = trace
      report.nativeTurnCompleted = true
      await command('pause')
      assert.equal(cells().length, 0)
      const final = server.createCheckpoint(),
        before = sections(final)
      server.applyCheckpoint(server.validateCheckpoint(final))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      art()
      report.sameRestore = true
      report.sections = Object.keys(before).length
      if (option('FINAL'))
        fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
      assert.deepEqual(report.diagnostics, [])
      report.completed = true
      return
    }
    if (option('MODE') === 'art-replay') {
      assert.ok(option('INPUT'))
      report.initialArtProjection = art()
      await command('resume')
      let continuationFrames = 0
      for (; continuationFrames < (option('SETTLE') === '1' ? 64 : 8); continuationFrames++) {
        await pump()
        if (option('SETTLE') === '1') {
          const goal = server.ai.snapshot().brains.find((b: any) => b.id === sogg.sourcePath).originalFollow
          if (
            !goal.active &&
            !goal.pending &&
            goal.locomotion.mode === null &&
            (option('DEPARTURE') !== '1' || social.leaderId(sogg.sourcePath) === null)
          ) {
            continuationFrames++
            break
          }
        }
      }
      if (option('SETTLE') === '1') {
        const goal = server.ai.snapshot().brains.find((b: any) => b.id === sogg.sourcePath).originalFollow
        assert.equal(goal.active, null)
        assert.equal(goal.pending, null)
        assert.equal(goal.locomotion.mode, null)
        if (option('DEPARTURE') === '1') assert.equal(social.leaderId(sogg.sourcePath), null)
        report.settled = true
        report.settledLeader = social.leaderId(sogg.sourcePath)
      }
      await command('pause')
      report.artProjection = art()
      const saved = server.createCheckpoint(),
        before = sections(saved)
      server.applyCheckpoint(server.validateCheckpoint(saved))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.restoredArtProjection = art()
      report.artRestored = true
      report.sections = Object.keys(before).length
      report.frameMs = 25
      report.continuationFrames = continuationFrames
      if (option('FINAL')) {
        fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
        report.finalOutputSha256 = crypto
          .createHash('sha256')
          .update(fs.readFileSync(option('FINAL')!))
          .digest('hex')
      }
      assert.deepEqual(report.diagnostics, [])
      report.completed = true
      return
    }
    if (option('MODE') === 'follow') {
      await command('resume')
      const followerStart = {
        location: [sogg.base.location.x, sogg.base.location.y],
        offset: server.ai.originalScreenOffset(sogg.sourcePath),
      }
      const origin = server.player.base.location,
        Point = origin.constructor,
        candidates: number[][] = [[origin.x, origin.y - 3]],
        npc = sogg.base.location
      for (let r = 3; r <= 6; r++)
        for (let dx = -r; dx <= r; dx++)
          for (let dy = -r; dy <= r; dy++)
            if (Math.max(Math.abs(dx), Math.abs(dy)) === r) candidates.push([origin.x + dx, origin.y + dy])
      let target: number[] | null = null
      for (const point of candidates) {
        if (
          Math.max(Math.abs(point[0]! - npc.x), Math.abs(point[1]! - npc.y)) <= 4 ||
          server.map.isTileBlocked(...point)
        )
          continue
        const path = server.map.pathFind.findPath(origin, new Point(point))
        if (path.length >= 2 && path.length <= 8) {
          target = point
          report.followPathPoints = path.length
          break
        }
      }
      assert.ok(target, 'bounded reachable ordinary floor target is required')
      const move = await command('move', { target })
      const moving = () =>
        server.movement !== null ||
        (nativePc && api.readAuthorityOriginalSourcePcMoveStatus(server.sourceSpellWorld, server.player).length > 0)
      for (let i = 0; moving() && i < 320; i++) await pump()
      assert.equal(moving(), false)
      const lastMove = server.getSnapshot().actors.find((row: any) => row.id === '0').lastCommand
      assert.equal(lastMove.id, move.id)
      assert.equal(lastMove.status, 'completed', JSON.stringify(lastMove))
      const goal = () => server.ai.snapshot().brains.find((b: any) => b.id === sogg.sourcePath).originalFollow
      for (let i = 0; i < 16 && !goal().active; i++) await pump()
      assert.equal(
        goal().active?.kind,
        'follow',
        JSON.stringify({
          player: [server.player.base.location.x, server.player.base.location.y],
          sogg: [sogg.base.location.x, sogg.base.location.y],
          goal: goal(),
          timer: timer(),
          leader: social.leaderId(sogg.sourcePath),
        }),
      )
      report.acquiredFollow = true
      report.frameMs = 25
      const followerPose = () => ({
        location: [sogg.base.location.x, sogg.base.location.y],
        offset: server.ai.originalScreenOffset(sogg.sourcePath),
      })
      // Acquisition commits after this frame's AI animation lane. Observe a real
      // following frame rather than requiring movement in the constructor itself.
      for (let i = 0; i < 32 && JSON.stringify(followerPose()) === JSON.stringify(followerStart); i++) await pump()
      const followerEnd = followerPose()
      report.followPose = { before: followerStart, after: followerEnd }
      report.followGoal = goal()

      report.artProjection = art()
      assert.ok(
        report.artSamples?.some((row: any) => row.pose.animation),
        'an actual moving source frame must be observed',
      )
      report.sourceArtProjected = true
      assert.equal(
        JSON.stringify(followerEnd) !== JSON.stringify(followerStart),
        true,
        'real follower pose must change',
      )
      assert.equal(
        sogg.map.getTile(...followerEnd.location).Npc[sogg.id] === sogg,
        true,
        'real follower tile registration is preserved',
      )
      report.followPose = { before: followerStart, after: followerEnd }
      report.followerMoved = true
      changeReaction(-30)
      const callbacks = timer().callbacks
      for (let i = 0; i < 16; i++) await pump()
      assert.equal(social.leaderId(sogg.sourcePath), '0')
      assert.equal(timer().callbacks > callbacks, true)
      assert.equal(social.readFlags(sogg.sourcePath).npcFlags & 0x10000, 0x10000)
      assert.equal(social.readFlags(sogg.sourcePath).critterFlags2 & 0x01000000, 0x01000000)
      report.mainGoalDeferred = true
      await command('pause')
      const active = server.createCheckpoint(),
        before = sections(active)
      server.applyCheckpoint(server.validateCheckpoint(active))
      await job()
      assert.deepEqual(sections(server.createCheckpoint()), before)
      report.restoredArtProjection = art()
      report.artRestored = true
      if (option('FINAL')) {
        fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
        report.finalOutputSha256 = crypto
          .createHash('sha256')
          .update(fs.readFileSync(option('FINAL')!))
          .digest('hex')
      }
      report.activeFollowRestore = true
      report.sections = Object.keys(before).length
      assert.deepEqual(report.diagnostics, [])
      report.completed = true
      return
    }
    const speech = option('MODE') === 'speech'
    if (speech) {
      assert.equal(nativePc, true)
      assert.equal(option('STANDING'), '1')
      if (server.scripts.clockMs < 250) {
        await command('resume')
        await pump()
        await pump()
        await command('pause')
      }
      assert.ok(server.getSnapshot().originalFloatingSpeech)
    }
    const audit = () =>
      speech
        ? sections({
            ai: [...server.ais].map(([mapId, ai]: any) => ({ mapId, state: ai.snapshot() })),
            social: social.snapshot(),
            scripts: engine.snapshot(),
            resources: server.resources.snapshot(),
            calendar: server.calendar.snapshot(),
            actors: server.sourceSpellWorld.actorAnimationSnapshot(),
            common: server.sourceSpellWorld.animationSchedulerView(),
            lights: server.objectLights.snapshot(),
            ground: server.sourceGroundOrder.snapshot(),
            references: server.liveReferences.snapshot(),
          })
        : sections(server.createCheckpoint())
    const witnessedSpeech = (kind: 'warning' | 'departure', recordId: number, count: number) => {
        assert.equal(speechEvents.flatMap(e => e.lines).length, count)
        const event = api.readOriginalFloatingSpeechEnvelope(speechEvents.at(-1)),
          line = event.lines.at(-1)
        assert.equal(line.actor.id, sogg.sourcePath)
        assert.equal(line.actor.prototypeId, 17256)
        assert.equal(line.speechId, -1)
        const program = JSON.parse(fs.readFileSync(path.join(option('DATA')!, 'rules/dialogues/02102.json'), 'utf8')),
          row = program.records.find((row: any) => row.id === recordId)
        assert.ok(row)
        assert.equal(row.speechIdText.trim(), '')
        assert.equal(line.text, row.text)
        assert.equal(event.sessionId, server.getSnapshot().originalFloatingSpeech.sessionId)
        report.speech ??= []
        report.speech.push({
          kind,
          recordId,
          textSha256: crypto.createHash('sha256').update(line.text).digest('hex'),
          speechId: line.speechId,
          channel: 'authority:original-floating-speech',
        })
      },
      finishSpeechTurn = async (kind: string) => {
        assert.equal(
          server.sourceSpellWorld.followerTurnActive(sogg.sourcePath),
          true,
          'actual speech must queue a different facing',
        )
        const trace = [(server.ai.originalCurrentAid(sogg.sourcePath) >>> 11) & 7]
        for (let i = 0; server.sourceSpellWorld.followerTurnActive(sogg.sourcePath) && i < 32; i++) {
          await pump()
          const direction = (server.ai.originalCurrentAid(sogg.sourcePath) >>> 11) & 7
          if (trace.at(-1) !== direction) trace.push(direction)
          art()
        }
        assert.equal(server.sourceSpellWorld.followerTurnActive(sogg.sourcePath), false)
        assert.ok(trace.length > 1)
        report[kind + 'SpeechTurn'] = trace
      }
    const moveSpeechListener = async () => {
      const start = server.player.base.location,
        Point = start.constructor,
        npc = sogg.base.location,
        old = (server.ai.originalCurrentAid(sogg.sourcePath) >>> 11) & 7
      let target: number[] | null = null
      search: for (let radius = 1; radius <= 4; radius++)
        for (let dx = -radius; dx <= radius; dx++)
          for (let dy = -radius; dy <= radius; dy++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue
            const point = [start.x + dx, start.y + dy],
              rotation = api.originalSpellRotationBetween(
                { low: npc.y, high: npc.x },
                { low: point[1], high: point[0] },
              )
            if (
              rotation === old ||
              server.map.isTileBlocked(...point) ||
              Math.max(Math.abs(point[0]! - npc.x), Math.abs(point[1]! - npc.y)) > 4
            )
              continue
            const route = server.map.pathFind.findPath(start, new Point(point))
            await job()
            if (
              route.length < 2 ||
              route.length > 7 ||
              route.some((p: any) => Math.max(Math.abs(p.x - npc.x), Math.abs(p.y - npc.y)) > 4)
            )
              continue
            target = point
            break search
          }
      assert.ok(target, 'nearby real floor path must change the departure facing')
      await command('move', { target })
      for (
        let i = 0;
        (server.movement !== null ||
          api.readAuthorityOriginalSourcePcMoveStatus(server.sourceSpellWorld, server.player).length) &&
        i < 192;
        i++
      )
        await pump()
      assert.equal(server.movement === null, true)
      assert.equal(api.readAuthorityOriginalSourcePcMoveStatus(server.sourceSpellWorld, server.player).length, 0)
      assert.equal(server.ai.snapshot().brains.find((b: any) => b.id === sogg.sourcePath).originalFollow.active, null)
    }
    const ready = server.createCheckpoint()
    report.sections = Object.keys(sections(ready)).length
    if (option('NEXT')) {
      fs.writeFileSync(option('NEXT')!, JSON.stringify(ready) + '\n', { flag: 'wx' })
      report.outputSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(option('NEXT')!))
        .digest('hex')
    }
    const frozen = sections(ready)
    await pump()
    assert.deepEqual(sections(server.createCheckpoint()), frozen)
    report.pause = true
    const due = structuredClone(ready.ai),
      clock = server.scripts.clockMs
    assert.equal(clock >= 250, true)
    const dueTimer = due.maps.find((m: any) => m.state.followerTimers.timers.length).state.followerTimers.timers[0]
    dueTimer.lastGameMs = clock - 250
    dueTimer.nextGameMs = clock
    const seed = runtime.prepareRestore(
      new Map(due.maps.map((m: any) => [m.mapId, m.state])),
      new Map(due.maps.map((m: any) => [m.mapId, m.state.clockMs])),
    )
    seed.apply()
    const dueImage = runtime.snapshotForMap(server.ai, server.map)
    const prepared = runtime.prepareActor(sogg.sourcePath, clock)
    assert.ok(prepared)
    pending = prepared.transaction
    pending.commit()
    assert.equal(runtime.snapshotForMap(server.ai, server.map).timers[0].callbacks, dueTimer.callbacks + 1)
    pending.rollback()
    pending = null
    assert.deepEqual(runtime.snapshotForMap(server.ai, server.map), dueImage)
    seed.rollback()
    assert.deepEqual(sections(server.createCheckpoint()), frozen)
    report.timerCommittedUndo = true
    const afterWarning = speech && option('AFTER_WARNING') === '1',
      priorSpeechLines = afterWarning ? 0 : 1
    if (!afterWarning) {
      if (speech) {
        await command('resume')
        await moveSpeechListener()
        report.warningListenerMoved = true
      }
      changeReaction(-10)
      let flags = social.readFlags(sogg.sourcePath)
      assert.equal(flags.critterFlags2 & 0x01000000, 0x01000000)
      assert.equal(flags.npcFlags & 0x10000, 0x10000)
      sourceState()
      const count = timer().callbacks
      await command('resume')
      for (let i = 0; i < 4 && social.readFlags(sogg.sourcePath).npcFlags & 0x10000; i++) await pump()
      flags = social.readFlags(sogg.sourcePath)
      assert.equal(flags.npcFlags & 0x10000, 0)
      assert.equal(flags.critterFlags2 & 0x07000000, 0)
      assert.equal(social.leaderId(sogg.sourcePath), '0')
      assert.equal(timer().callbacks > count, true)
      sourceState()
      report.automaticWarning = true
      console.log('runtime stage warning')
    } else {
      assert.ok(option('INPUT'))
      assert.equal(server.sourceSpellWorld.followerTurnActive(sogg.sourcePath), true)
      assert.equal(speechEvents.length, 0)
      report.restoredWarningTurn = true
      await command('resume')
    }
    if (speech) {
      if (!afterWarning) {
        witnessedSpeech('warning', 12053, 1)
        await command('pause')
        let active: any = server.createCheckpoint()
        const held = sections(active),
          session = server.getSnapshot().originalFloatingSpeech.sessionId
        if (option('ACTIVE')) fs.writeFileSync(option('ACTIVE')!, JSON.stringify(active) + '\n', { flag: 'wx' })
        server.applyCheckpoint(server.validateCheckpoint(active))
        active = null
        await job()
        assert.deepEqual(sections(server.createCheckpoint()), held)
        assert.notEqual(server.getSnapshot().originalFloatingSpeech.sessionId, session)
        assert.equal(server.getSnapshot().originalFloatingSpeech.actors.length, 0)
        assert.equal(speechEvents.flatMap(e => e.lines).length, 1)
        report.activeSpeechRestore = true
        await command('resume')
      }
      await finishSpeechTurn('warning')
      await moveSpeechListener()
      report.departureListenerMoved = true
    }
    changeReaction(-20)
    const beforeDeparture = timer().callbacks
    const departureImage = speech
        ? { version: 2, maps: [...server.ais].map(([mapId, ai]: any) => ({ mapId, state: ai.snapshot() })) }
        : server.createCheckpoint().ai,
      departureDue = structuredClone(departureImage),
      departureClock = server.scripts.clockMs,
      targetTimer = departureDue.maps.find((m: any) => m.state.followerTimers.timers.length).state.followerTimers
        .timers[0]
    targetTimer.lastGameMs = departureClock - 250
    targetTimer.nextGameMs = departureClock
    const departureSeed = runtime.prepareRestore(
      new Map(departureDue.maps.map((m: any) => [m.mapId, m.state])),
      new Map(departureDue.maps.map((m: any) => [m.mapId, m.state.clockMs])),
    )
    departureSeed.apply()
    const departureBefore = audit(),
      departure = runtime.prepareActor(sogg.sourcePath, departureClock)
    assert.ok(departure)
    pending = departure.transaction
    pending.commit()
    assert.equal(social.leaderId(sogg.sourcePath), null)
    pending.rollback()
    pending = null
    assert.deepEqual(audit(), departureBefore)
    report.departureCommittedUndo = true
    if (speech) {
      const original = engine.host.prepareFinalizedWorld
      let applied = false
      const mock = t.mock.method(engine.host, 'prepareFinalizedWorld', function (this: any, ...args: any[]) {
        const work = Reflect.apply(original, this, args) as any
        assert.ok(work)
        return Object.freeze({
          rollbackBarrier: true,
          preflightApply: () => work.preflightApply(),
          apply() {
            work.apply()
            applied = true
            throw Error('owned follower speech world fault')
          },
          preflightRollback: () => work.preflightRollback(),
          rollback: () => work.rollback(),
          publish: () => work.publish(),
          discard: () => work.discard(),
        })
      })
      let failed: any
      try {
        failed = runtime.prepareActor(sogg.sourcePath, departureClock)
      } finally {
        mock.mock.restore()
      }
      assert.ok(failed)
      assert.throws(() => failed.transaction.commit(), /owned follower speech world fault/)
      failed.transaction.rollback()
      assert.equal(applied, true)
      assert.deepEqual(audit(), departureBefore)
      assert.equal(speechEvents.flatMap(e => e.lines).length, priorSpeechLines)
      report.speechFaultRollbackOwners = Object.keys(departureBefore).length
    }
    departureSeed.rollback()
    await job()
    const staleRevision = server.revision
    for (let i = 0; i < 4 && social.leaderId(sogg.sourcePath) !== null; i++) await pump()
    assert.equal(social.leaderId(sogg.sourcePath), null)
    assert.equal(sogg.npc.flags.has('Jilted'), true)
    assert.equal(timer().callbacks > beforeDeparture, true)
    const stale = await socket.timeout(12000).emitWithAck('authority:command', {
      version: api.AUTHORITY_PROTOCOL_VERSION,
      id: commandId++,
      actorId: '0',
      type: 'reply',
      targetId: sogg.sourcePath,
      conversationId: 'expired-before-departure',
      optionId: '74',
      expectedRevision: staleRevision,
      ...(server.travel ? { mapEpoch: server.mapEpoch } : {}),
    })
    assert.equal(stale.ok, false)
    assert.equal(stale.code, 'STALE_REVISION')
    report.staleReplyRejected = true
    report.automaticDeparture = true
    console.log('runtime stage departure')
    if (speech) {
      witnessedSpeech('departure', 12017, priorSpeechLines + 1)
      await finishSpeechTurn('departure')
      assert.equal(social.leaderId(sogg.sourcePath), null)
    }
    await command('pause')
    const final = server.createCheckpoint(),
      finalSections = sections(final)
    const previousSpeechSession = speech ? server.getSnapshot().originalFloatingSpeech.sessionId : null
    server.applyCheckpoint(server.validateCheckpoint(final))
    await job()
    assert.deepEqual(sections(server.createCheckpoint()), finalSections)
    assert.deepEqual(standingArt(), report.standingArt)
    report.sameRestore = true
    sourceState()
    if (speech) {
      assert.notEqual(server.getSnapshot().originalFloatingSpeech.sessionId, previousSpeechSession)
      assert.equal(server.getSnapshot().originalFloatingSpeech.actors.length, 0)
      assert.equal(speechEvents.flatMap(e => e.lines).length, priorSpeechLines + 1)
      report.freshSpeechSession = true
    }
    if (option('FINAL')) {
      fs.writeFileSync(option('FINAL')!, JSON.stringify(server.createCheckpoint()) + '\n', { flag: 'wx' })
      report.finalOutputSha256 = crypto
        .createHash('sha256')
        .update(fs.readFileSync(option('FINAL')!))
        .digest('hex')
    }
    assert.equal(latest.version, api.AUTHORITY_PROTOCOL_VERSION)
    assert.deepEqual(report.diagnostics, [])
    report.completed = true
  } catch (e: any) {
    const errors = (v: any, depth = 0): any =>
      v && depth < 6
        ? {
            message: String(v.message),
            stack: String(v.stack).slice(0, 2000),
            cause: errors(v.cause, depth + 1),
            errors: v.errors?.slice(0, 8).map((x: any) => errors(x, depth + 1)),
          }
        : undefined
    report.error = errors(e)
    report.worldFault = errors(server?.worldFault)
    throw e
  } finally {
    try {
      pending?.rollback()
      socket?.disconnect()
      if (server) {
        await server.stop()
        assert.equal(server.world.entityManager.entities.size, 0)
        assert.equal(server.timer, null)
      }
      report.teardown = true
    } finally {
      if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    }
  }
})
