// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in original-data check. Original PRO/MOB/SEC bytes are unmodified; an
// existing v1 Source input declaration selects real NPCs without a Native peer.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  fs = require('node:fs') as typeof import('node:fs'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const option = (key: string) => process.env['OPENARCANUM_SOURCE_DEFENDER_' + key]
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
test('independent Source defender reads own current NPC state, worn items, faults and scope lifetime', {
  skip: option('ENABLED') !== '1',
  timeout: 270000,
}, async t => {
  const native = option('NATIVE') === '1',
    motion = option('MOTION') === '1',
    report: any = { completed: false, native, motion, diagnostics: [], actors: [] }
  let server: any, retained: any
  try {
    const api = require(path.resolve(option('API')!)),
      error = console.error.bind(console)
    t.mock.method(console, 'error', (...args: any[]) => {
      report.diagnostics.push(args.map(String).join(' '))
      error(...args)
    })
    server = api.createAuthorityServer({
      dataPath: path.resolve(option('DATA')!),
      mapId: 'Arcanum1-024-fixed',
      port: 0,
      tickMs: 1000,
      allowPause: true,
      soundDirectory: path.resolve('local-data/sound-schemes-v2'),
      pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
      ...(motion
        ? {
            npcMotion: { profile: 'source-critter-motion-v1' },
            npcRun: { profile: 'source-critter-scripted-movement-v1' },
          }
        : {}),
      ...(native
        ? {
            nativeCombat: {
              profile: 'declared-source-native-combat-v1',
              actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
            },
          }
        : {}),
    })
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    await server.setPausedAsync({ id: 1, type: 'pause' })
    await new Promise<void>(resolve => setImmediate(resolve))
    if (option('INPUT')) {
      const saved = JSON.parse(fs.readFileSync(option('INPUT')!, 'utf8'))
      server.applyCheckpoint(server.validateCheckpoint(saved))
      report.freshRestored = true
    }
    const experienceRows = (() => {
      const image = server.createCheckpoint()
      return structuredClone(
        (native ? image.originalNativeCombat.image.npcExperience : image.originalNpcExperience).actors,
      )
    })()
    await job()
    const world = server.sourceSpellWorld,
      engine = server.scripts.engine,
      checkpoint = () => sections(server.createCheckpoint()),
      before = checkpoint(),
      declaration = JSON.parse(
        fs.readFileSync(
          path.join(option('DATA')!, motion ? 'rules/OriginalNpcMotion.json' : 'rules/OriginalSourceAttacks.json'),
          'utf8',
        ),
      ),
      declared = motion
        ? declaration.actors.map((row: any) => row.actorId)
        : native
          ? declaration.targetIds
          : declaration.actorIds,
      actors = [...server.world.entityManager.entities.values()].filter(
        (e: any) => declared.includes(e.sourcePath) && e.base.type === 'Npc',
      ) as any[]
    assert.equal(actors.length, native ? 1 : 3)
    assert.equal(server.createCheckpoint().originalNativeCombat !== null, native)
    if (!native) assert.equal(server.options.nativeCombat, undefined)
    for (const actor of actors) {
      let observed: any
      const tx = engine.prepareDraft(
        (draft: any) =>
          api.withAuthoritySourceDefenderInputs(world, server, actor, draft, (read: any) => {
            retained = read
            assert.equal(read.actor() === actor, true)
            const vitals = read.resources(),
              state = api.readOriginalSourceActorState(server.resources, actor, draft),
              worn = []
            assert.deepEqual(vitals, api.readAuthorityResourceActor(server.resources, actor, draft))
            assert.deepEqual(read.location(actor), state.location)
            assert.equal(read.intField(actor, 0x14f), 16)
            assert.equal(read.intField(actor, 0x11a), actor.npc.aiData)
            assert.equal(read.intField(actor, 1) >>> 0, actor.visual.classes.current.rawId)
            assert.equal(read.intField(actor, 0x13) >>> 0, state.objectFlags)
            assert.equal(read.intField(actor, 0xda) >>> 0, state.critterFlags)
            assert.equal(read.intField(actor, 0xdb) >>> 0, state.critterFlags2)
            assert.equal(read.intField(actor, 3), actor.base.offset.x)
            assert.equal(read.intField(actor, 4), actor.base.offset.y)
            assert.equal(read.intField(actor, 0x1d), vitals.maxHitPoints - vitals.hitPoints)
            assert.equal(read.intField(actor, 0xe2), vitals.maxFatigue - vitals.fatiguePoints)
            const race = read.intArrayField(actor, 0xdc, 27)
            if (actor.base.prototype === 17256) assert.equal(race, 7)
            for (let slot = 1000; slot <= 1008; slot++) {
              const item = read.targetWorn(slot)
              if (item) {
                assert.equal(item.item.invLocation, slot)
                const type = read.intField(item, 0x14f)
                if (type === 7) {
                  const channels = ['damage', 'fire', 'electrical', 'poison', 'magic']
                  for (let index = 0; index < 5; index++) {
                    assert.equal(
                      read.intArrayField(item, 0x9a, index),
                      item.armor.resistanceAdjustment[channels[index]!],
                    )
                    assert.equal(
                      read.intArrayField(item, 0x9b, index),
                      item.armor.magicResistanceAdjustment[channels[index]!],
                    )
                  }
                }
                worn.push({ slot, id: item.sourcePath, type, complexity: read.intField(item, 0x60) })
              }
            }
            const pool = read.intField(actor, 0x11e),
              entry = experienceRows.find((row: any) => row.id === actor.sourcePath)
            assert.ok(entry)
            assert.equal(pool, entry.experiencePool)
            const binding = api.readAuthorityOriginalSourceDefenderInputBindings(world, server, actor, draft)
            if (!option('INPUT')) assert.equal(pool, binding.metadata.actorSource.fields.NPC_EXPERIENCE_POOL)
            observed = {
              experiencePool: pool,
              id: actor.sourcePath,
              prototype: actor.base.prototype,
              profile: vitals.profile,
              race,
              ai: read.intField(actor, 0x11a),
              npcFlags: read.intField(actor, 0x118) >>> 0,
              worn,
              pcFlags: read.controlledPcFlags(),
            }
            assert.equal(observed.npcFlags, server.originalSocial.readFlags(actor.sourcePath, draft).npcFlags >>> 0)
            if (native) {
              const fields = [1, 3, 4, 9, 0x13, 0x14, 0x14f, 0xda, 0xdb, 0x11a, 0x118, 0x11d, 0x11e, 0x1d, 0xe2, 0xef],
                actual = fields.map(id => read.intField(actor, id)),
                owners = api.readAuthorityServerNativeCombatOwners(server, world)
              api.withAuthorityOriginalSourceAttackInputs(
                owners.inputs,
                draft,
                (old: any) => {
                  assert.deepEqual(
                    actual,
                    fields.map(id => old.intField(actor, id)),
                  )
                  assert.equal(race, old.intArrayField(actor, 0xdc, 27))
                  assert.equal(observed.pcFlags, old.controlledPcFlags())
                },
                actor,
              )
              observed.nativeParityFields = fields.length
            }
          }),
        { scriptId: 'engine:defender-input-test', line: 0 },
      )
      tx.rollback()
      assert.throws(() => retained.actor(), /expired/)
      assert.throws(() => retained.resources(), /expired/)
      assert.throws(() => retained.intField(actor, 1), /expired/)
      report.actors.push(observed)
    }
    if (native) {
      const primary = api.readAuthorityServerNativeCombatOwners(server, world).actor
      const query = engine.prepareDraft(
        (draft: any) =>
          api.withAuthoritySourceDefenderInputs(world, server, primary, draft, (r: any) => {
            const binding = api.readAuthorityOriginalSourceDefenderInputBindings(world, server, primary, draft),
              pool = r.intField(primary, 0x11e)
            assert.equal(pool, binding.metadata.actorSource.fields.NPC_EXPERIENCE_POOL)
            report.additionalNativePool = { id: primary.sourcePath, experiencePool: pool }
          }),
        { scriptId: 'engine:primary-experience-read', line: 0 },
      )
      query.rollback()
      await job()
    }
    if (!native)
      assert.equal(
        report.actors.some((row: any) => row.worn.length > 0),
        true,
      )
    const actor = native || motion ? actors[0] : actors.find(a => a.base.prototype === 17256)
    for (const operation of [
      (r: any) => r.intField(actor, 2),
      (r: any) => r.intArrayField(actor, 1, 0),
      (r: any) => r.intField(server.player, 1),
      (r: any) => r.targetWorn(999),
      (r: any) => r.intArrayField(actor, 0xdc, -1),
      (_r: any) => Promise.resolve(),
    ]) {
      assert.throws(() =>
        engine.prepareDraft(
          (draft: any) => {
            draft.setSharedFlag('arcanum', 3000, 1)
            try {
              api.withAuthoritySourceDefenderInputs(world, server, actor, draft, operation)
            } catch {}
          },
          { scriptId: 'engine:defender-fault-test', line: 0 },
        ),
      )
      assert.deepEqual(checkpoint(), before)
    }
    report.rollback = true
    report.readOnlyCheckpointSections = Object.keys(before).length
    const saved = server.createCheckpoint()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    assert.deepEqual(checkpoint(), before)
    report.restore = true
    await job()
    if (motion) {
      const objects = { poses: new Map(), flags: new Map(), nativePlayer: server.player },
        blocked = (player: any) =>
          server.checkpointLocationBlocked(
            actor.base.location.x,
            actor.base.location.y,
            new Map(),
            {},
            new Map(),
            undefined,
            {},
            server.map,
            new Map(),
            server.map.entityManager.entities,
            { ...objects, nativePlayer: player },
          )
      assert.equal(blocked(server.player), true)
      assert.throws(() => blocked(actor), /actual Source player/)
      report.motionPlacementOwnership = true
    }
    if (!native && !option('INPUT')) {
      // Authored save-state inputs test the mutable ledger's restore contract.
      // They are not evidence of independent damage or earned experience.
      for (const mutate of [
        (v: any) => v.actors.pop(),
        (v: any) => v.actors.push({ ...v.actors[0] }),
        (v: any) => v.actors.reverse(),
        (v: any) => (v.actors[0].id = 'foreign-actor'),
        (v: any) => (v.actors[0].experiencePool = 1.5),
      ]) {
        const malformed = { ...saved, originalNpcExperience: structuredClone(saved.originalNpcExperience) }
        mutate(malformed.originalNpcExperience)
        assert.throws(() => server.validateCheckpoint(malformed))
        assert.deepEqual(checkpoint(), before)
        await job()
      }
      const authored = { ...saved, originalNpcExperience: structuredClone(saved.originalNpcExperience) },
        row = authored.originalNpcExperience.actors[0]
      row.experiencePool = (row.experiencePool - 7) | 0
      report.beforeExperienceFaultHeapMiB = Math.round(process.memoryUsage().heapUsed / 1048576)
      {
        const rollbackCheck = () => {
          const candidate = server.validateCheckpoint(authored),
            actual = candidate.objectReferences
          candidate.objectReferences = {
            preflightApply: () => actual.preflightApply(),
            apply: () => {
              actual.apply()
              throw Error('experience-restore-test-fault')
            },
            preflightRollback: () => actual.preflightRollback(),
            rollback: () => actual.rollback(),
            publish: () => actual.publish(),
            discard: () => actual.discard(),
          }
          assert.throws(() => server.applyCheckpoint(candidate))
        }
        rollbackCheck()
      }
      await job()
      assert.deepEqual(checkpoint(), before)
      server.assertHealthyWorld()
      report.experienceRestoreRollback = true
      await job()
      report.beforeExperienceLoadHeapMiB = Math.round(process.memoryUsage().heapUsed / 1048576)
      server.applyCheckpoint(server.validateCheckpoint(authored))
      await job()
      assert.deepEqual(checkpoint(), sections(authored))
      const selected = actors.find(a => a.sourcePath === row.id)
      assert.ok(selected)
      const query = engine.prepareDraft(
        (draft: any) =>
          api.withAuthoritySourceDefenderInputs(world, server, selected, draft, (r: any) =>
            assert.equal(r.intField(selected, 0x11e), row.experiencePool),
          ),
        { scriptId: 'engine:experience-restore-read', line: 0 },
      )
      query.rollback()
      report.authoredCheckpointPool = { id: row.id, experiencePool: row.experiencePool }
      report.experienceRestore = true
    }
    if (option('SAVE')) fs.writeFileSync(option('SAVE')!, JSON.stringify(server.createCheckpoint()) + '\n')
    server.assertHealthyWorld()
    assert.deepEqual(report.diagnostics, [])
    report.checkpointSections = Object.keys(checkpoint()).length
    report.completed = true
  } finally {
    if (server) {
      await server.stop()
      report.stopped = true
    }
    if (retained) assert.throws(() => retained.controlledPcFlags(), /expired/)
    if (option('REPORT')) fs.writeFileSync(option('REPORT')!, JSON.stringify(report, null, 2) + '\n')
  }
})
