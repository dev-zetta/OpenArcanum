// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path: typeof import('node:path') = require('node:path')
const fs: typeof import('node:fs') = require('node:fs')
const { io: _rawSocketIo } = require('socket.io-client') as typeof import('socket.io-client')
const { installSocketDeltaDecoder } = require('../dist/host-services.cjs') as typeof import('../src/shared/host/index')
const io = ((...args: Parameters<typeof _rawSocketIo>) => installSocketDeltaDecoder(_rawSocketIo(...args))) as typeof _rawSocketIo
type PresentationSocket = ReturnType<typeof io>
type FeedbackEvent = { type: string; text?: string; targetId?: string; revision: number; epoch: number }

const mapId = 'Arcanum1-024-fixed'
const setting = (name: string) => process.env['OPENARCANUM_INDEPENDENT_DAGGER_' + name]
const startServer = async (data: string, checkpointPath?: string) => {
  const api = require(path.resolve(setting('API')!))
  const server = api.createAuthorityServer({
    dataPath: path.resolve(data),
    mapId,
    port: 0,
    tickMs: 1000,
    allowPause: true,
    checkpointPath,
    soundDirectory: path.resolve('local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  const session = await server.start()
  clearInterval(server.timer)
  server.timer = null
  return { api, server, session }
}

test('the original dagger can be taken, equipped, restored and unequipped', {
  skip: !setting('EQUIP_DATA'),
  timeout: 270000,
}, async () => {
  const { api, server } = await startServer(setting('EQUIP_DATA')!)
  try {
    const targetId = setting('CONTAINER')!,
      itemId = setting('WEAPON')!
    const command = (id: number, type: string) => ({
      id,
      type,
      targetId,
      itemId,
      slot: 'weapon',
      version: api.AUTHORITY_PROTOCOL_VERSION,
      expectedRevision: server.revision,
      scriptEpoch: server.scriptEpoch,
    })
    assert.equal(server.changeEquipment(command(1, 'equip')).ok, false)
    const inspected = server.inspectContainer(command(2, 'inspect'))
    assert.equal(inspected.ok, true, JSON.stringify(inspected))
    assert.ok(inspected.result.items.some((item: { id: string }) => item.id === itemId))
    const taken = server.transferItem(command(3, 'take'))
    assert.equal(taken.ok, true, JSON.stringify(taken))
    const equip = server.changeEquipment(command(4, 'equip'))
    assert.equal(equip.ok, true, JSON.stringify(equip))
    const weapon = equip.result.inventory.equipment.weapon
    assert.equal(weapon.itemId, itemId)
    assert.deepEqual(weapon.damage, [1, 4])
    assert.deepEqual(weapon.fatigue, [1, 2])
    assert.equal(weapon.speedFactor, 10)
    assert.equal(weapon.minStrength, 3)
    const mode = server.changeEquipment({ ...command(5, 'combat-mode'), enabled: true })
    assert.equal(mode.ok, true, JSON.stringify(mode))
    assert.equal(mode.result.inventory.equipment.combatMode, true)
    await server.setPausedAsync({ id: 6, type: 'pause' })
    const saved = server.createCheckpoint()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    assert.equal(server.equipment.view().weapon.itemId, itemId)
    await server.setPausedAsync({ id: 7, type: 'resume' })
    const unequip = server.changeEquipment(command(8, 'unequip'))
    assert.equal(unequip.ok, true, JSON.stringify(unequip))
    assert.equal(unequip.result.inventory.equipment.weapon, undefined)
    assert.ok(unequip.result.inventory.items.some((item: { id: string }) => item.id === itemId))
    server.assertHealthyWorld()
  } finally {
    await server.stop()
  }
})

test('the recovered dagger stays equipped and hits after both decay deadlines and reload', {
  skip: !setting('RECOVERED_EQUIP_INPUT'),
  timeout: 480000,
}, async t => {
  let now = performance.now()
  t.mock.method(performance, 'now', () => now)
  const scratchRoot = path.resolve('local-tmp/scratch')
  fs.mkdirSync(scratchRoot, { recursive: true })
  const scratch = fs.mkdtempSync(path.join(scratchRoot, 'dagger-recovered-equip-'))
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }))
  const checkpoint = path.join(scratch, 'checkpoint.json')
  fs.copyFileSync(setting('RECOVERED_EQUIP_INPUT')!, checkpoint)
  const { api, server, session } = await startServer(setting('RECOVERED_EQUIP_DATA')!, checkpoint)
  const version = api.AUTHORITY_PROTOCOL_VERSION,
    itemId = setting('WEAPON')!
  const socket = io(session.url, {
    auth: { version, token: session.ownerToken },
    transports: ['websocket'],
    reconnection: false,
    autoConnect: false,
  })
  try {
    let id = 1
    const join = async () => {
      socket.connect()
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version })
      assert.equal(joined.role, 'owner', joined.message)
      id = joined.nextCommandId ?? 1
      return joined.snapshot.scriptEpoch as number
    }
    const retiredEpoch = await join()
    const player = server.player,
      world = server.sourceSpellWorld
    const send = (type: string, fields: Record<string, unknown> = {}) =>
      socket.timeout(60000).emitWithAck('authority:command', {
        id: id++,
        type,
        actorId: player.id,
        version,
        ...(server.travel ? { mapEpoch: server.mapEpoch } : {}),
        ...fields,
      })
    const command = async (type: string, fields: Record<string, unknown> = {}) => {
      const response = await send(type, fields)
      assert.equal(
        response.ok,
        true,
        response.ok ? undefined : JSON.stringify({ type, response, checkpointFailure: server.checkpointFailure }),
      )
      return response
    }
    const step = async (elapsed = 15) => {
      now = Math.max(now, server.scriptTickAt) + elapsed
      await server.advanceSimulationAsync(now)
      await new Promise<void>(resolve => setImmediate(resolve))
      server.assertHealthyWorld()
    }
    const entities: Iterable<import('../src/server/authority/AuthorityTypes').AuthorityEntity> =
      server.world.entityManager.entities.values()
    const target = [...entities].find(entity => entity.sourcePath === setting('ACTOR'))
    assert.ok(target && server.hasIndependentNpcMelee(target), 'the campaign defender must be independently enrolled')
    // The two-pile replay drops at world time zero, then redrops one hour later.
    const formerDeadline = 2 * 86400000,
      laterDeadline = formerDeadline + 3600000
    const assertOwned = async (equipped: boolean) => {
      const item = server.ownership.itemView(itemId)
      assert.ok(item && !item.destroyed && item.projectedInventory)
      assert.equal(item.entity.base.prototype, 6049)
      assert.equal(item.parent, player.sourcePath)
      assert.ok(server.scripts.clockMs > laterDeadline)
      assert.equal(
        server.scripts.engine
          .snapshot()
          .scheduled.some(
            (call: import('../src/shared/scripting/ScriptEngine').ScheduledScriptEvent) =>
              call.event?.kind === 'original-item-decay' && call.event.holderId === itemId,
          ),
        false,
      )
      const inventory = (await command('inventory')).result
      assert.equal(inventory.items.filter((row: { id: string }) => row.id === itemId).length, 1)
      assert.equal(inventory.equipment.weapon?.itemId, equipped ? itemId : undefined)
      if (equipped) {
        assert.deepEqual(inventory.equipment.weapon.damage, [1, 4])
        assert.deepEqual(inventory.equipment.weapon.fatigue, [1, 2])
      }
    }
    await command('pause')
    await command('load')
    await command('resume')
    const fresh = setting('RECOVERED_EQUIP_FRESH') === '1'
    if (!fresh) {
      await assertOwned(false)
      await command('equip', { itemId, slot: 'weapon', expectedRevision: server.revision })
      await assertOwned(true)
      const destination = [target.base.location.x - 1, target.base.location.y]
      const move = await command('move', { target: destination, runRequested: true })
      // Only the settled arrival matters here. Let the server finish the
      // route without publishing every intervening frame to the replay client.
      socket.disconnect()
      for (let i = 0; i < 72 && server.lastCommand?.status === 'accepted'; i++) await step(250)
      assert.equal(server.lastCommand?.id, move.id)
      assert.equal(server.lastCommand.status, 'completed', JSON.stringify(server.lastCommand))
      assert.deepEqual([player.base.location.x, player.base.location.y], destination)
      await join()
      await command('pause')
      await command('save')
      await command('load')
      await command('resume')
    }
    await assertOwned(true)
    await command('combat-mode', { enabled: true, expectedRevision: server.revision, scriptEpoch: server.scriptEpoch })
    const combat = (await command('combat')).result
    assert.equal(combat.targets.find((row: { id: string }) => row.id === target.sourcePath)?.attackable, true)
    const combatFields = () => ({ expectedRevision: server.revision, scriptEpoch: server.scriptEpoch })
    const attack = () => command('attack', { ...combatFields(), targetId: target.sourcePath })
    const stale = await send('attack', { ...combatFields(), targetId: target.sourcePath, scriptEpoch: retiredEpoch })
    assert.equal(stale.code, 'STALE_SCRIPT_EPOCH', JSON.stringify(stale))
    const vitals = (): import('../src/server/authority/AuthorityResources').AuthorityResourceReading =>
      api.readAuthorityResourceActor(server.resources, target)
    const before = vitals(),
      windUp = new Set<number>()
    const attackStatus = () => api.readAuthorityOriginalSourcePcAttackRequest(world, player)
    let cancelledFrame: number | undefined
    if (fresh) {
      // Existing authority callers can still submit the server runtime ID.
      await command('attack', { ...combatFields(), targetId: target.id })
      for (let i = 0; i < 110 && attackStatus().length; i++) {
        await step()
        const pose = server.pcMotionOwner.sourcePose().attack
        if (pose?.weapon !== 2) continue
        assert.ok(pose.frame < 3, 'the cancel command must precede dagger contact')
        assert.deepEqual(vitals(), before)
        if (!(await command('combat')).result.canCancel) continue
        const cancelled = await command('cancel-attack', combatFields())
        assert.equal(cancelled.result.phase, 'idle')
        cancelledFrame = pose.frame
        break
      }
      assert.notEqual(cancelledFrame, undefined, 'the fresh server must expose a cancellable dagger wind-up')
      // Advance beyond a complete swing to catch a leaked impact callback.
      for (let i = 0; i < 8; i++) {
        await step(250)
        assert.equal(attackStatus().length, 0)
        assert.equal(server.pcMotionOwner.sourcePose().attack, undefined)
        assert.deepEqual(vitals(), before)
      }
      await assertOwned(true)
    }
    await attack()
    let contact: ReturnType<typeof vitals> | undefined
    for (let i = 0; i < 110 && attackStatus().length; i++) {
      await step()
      const pose = server.pcMotionOwner.sourcePose().attack
      const observed = vitals()
      if (pose?.weapon === 2 && pose.frame < 3) {
        assert.deepEqual(observed, before)
        if (pose.frame === 2 && !windUp.has(2)) {
          const tx = server.scripts.engine.prepareDraft(
            (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) => draft.seedOriginalRandom(92),
            { scriptId: 'engine:recovered-dagger-replay', line: 0 },
          )
          tx.commit()
          tx.flushEffects()
          assert.deepEqual(tx.publicationErrors, [])
        }
        windUp.add(pose.frame)
      }
      if (!contact && pose?.weapon === 2 && pose.frame === 3) contact = observed
    }
    assert.equal(attackStatus().length, 0)
    assert.deepEqual([...windUp], [0, 1, 2])
    assert.ok(contact, 'the native dagger contact frame must run')
    const damage = before.hitPoints - contact.hitPoints,
      fatigue = before.fatiguePoints - contact.fatiguePoints
    assert.deepEqual([damage, fatigue], [2, 1])
    assert.equal(contact.healthSequence, before.healthSequence + 1)
    assert.deepEqual(vitals(), contact)
    await assertOwned(true)
    const output = setting('RECOVERED_EQUIP_OUTPUT'),
      report = setting('REPORT')
    if (output) fs.copyFileSync(checkpoint, output)
    if (report)
      fs.writeFileSync(
        report,
        JSON.stringify(
          {
            itemId,
            fresh,
            formerDeadline,
            laterDeadline,
            clockMs: server.scripts.clockMs,
            equipped: true,
            pendingDecay: 0,
            target: target.sourcePath,
            cancelledFrame,
            frame: 3,
            damage,
            fatigue,
          },
          null,
          2,
        ) + '\n',
      )
  } finally {
    socket.disconnect()
    await server.stop()
  }
})

for (const [prefix, name] of [
  ['JUNK_PILE_TAKE', 'the original dagger taken from a junk pile survives its former decay deadline and reload'],
  ['JUNK_PILE_REDROP', 'the original dagger dropped again survives the old deadline and decays at the new one'],
  ['JUNK_PILE_REDROP_INTO_PILE', 'the original dagger dropped into an existing junk pile decays at its new deadline'],
  ['JUNK_PILE_RETAKE', 'the original dagger taken back from the second junk pile survives both deadlines and reload'],
] as const)
  test(name, {
    skip: !setting(prefix + '_DATA'),
    timeout: 270000,
  }, async t => {
    const intoExistingPile = prefix === 'JUNK_PILE_REDROP_INTO_PILE',
      retake = prefix === 'JUNK_PILE_RETAKE'
    const redrop = prefix === 'JUNK_PILE_REDROP' || intoExistingPile
    const now = performance.now()
    t.mock.method(performance, 'now', () => now)
    const scratchRoot = path.resolve('local-tmp/scratch')
    fs.mkdirSync(scratchRoot, { recursive: true })
    const scratch = fs.mkdtempSync(path.join(scratchRoot, 'dagger-pile-take-'))
    t.after(() => fs.rmSync(scratch, { recursive: true, force: true }))
    const checkpoint = path.join(scratch, 'checkpoint.json'),
      source = setting(prefix + '_INPUT')
    const heldInput = retake ? setting('JUNK_PILE_RETAKE_HELD_INPUT') : undefined,
      input = heldInput ?? source
    if (retake) assert.ok(source, 'the second-pile checkpoint is required to establish both deadlines')
    if (input) fs.copyFileSync(input, checkpoint)
    const { api, server, session } = await startServer(setting(prefix + '_DATA')!, checkpoint)
    const version = api.AUTHORITY_PROTOCOL_VERSION,
      itemId = setting('WEAPON')!
    const socket = io(session.url, {
      auth: { version, token: session.ownerToken },
      transports: ['websocket'],
      reconnection: false,
      autoConnect: false,
    })
    try {
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', resolve)
        socket.once('connect_error', reject)
        socket.connect()
      })
      const joined = await socket.timeout(20000).emitWithAck('authority:join', { version })
      assert.equal(joined.ok, true, joined.message)
      assert.equal(joined.role, 'owner')
      let id = joined.nextCommandId ?? 1
      const command = async (type: string, fields: Record<string, unknown> = {}) => {
        const response = await socket.timeout(60000).emitWithAck('authority:command', {
          id: id++,
          type,
          actorId: server.player.id,
          version,
          ...(server.travel ? { mapEpoch: server.mapEpoch } : {}),
          ...fields,
        })
        assert.equal(
          response.ok,
          true,
          response.ok ? undefined : JSON.stringify({ type, response, checkpointFailure: server.checkpointFailure }),
        )
        return response.result
      }
      const transfer = (type: 'take' | 'drop', fields: Record<string, unknown>) =>
        command(type, { expectedRevision: server.revision, ...fields })
      const item = () => server.ownership.itemView(itemId)
      type ScheduledEvent = import('../src/shared/scripting/ScriptEngine').ScheduledScriptEvent
      const timers = () =>
        server.scripts.engine
          .snapshot()
          .scheduled.filter(
            (call: ScheduledEvent) => call.event?.kind === 'original-item-decay' && call.event.holderId === itemId,
          )
      const groundContainsDagger = () =>
        server.getSnapshot().groundItems.some((entry: { id: string }) => entry.id === itemId)
      const assertHeld = async () => {
        const row = item()
        assert.ok(row && !row.destroyed)
        assert.equal(row.entity.base.prototype, 6049)
        assert.equal(row.parent, server.player.sourcePath)
        assert.equal(row.projectedInventory, true)
        const inventory = await command('inventory')
        assert.equal(inventory.items.filter((entry: { id: string }) => entry.id === itemId).length, 1)
        assert.equal(timers().length, 0)
        assert.equal(groundContainsDagger(), false)
        server.assertHealthyWorld()
      }
      const advanceTo = async (target: number) => {
        assert.ok(server.scripts.clockMs <= target)
        while (server.scripts.clockMs < target)
          await server.passGameTimeAsync(Math.min(86400000, target - server.scripts.clockMs))
        assert.equal(server.scripts.clockMs, target)
      }
      const decayDeadline = (): number => {
        const decay = timers()
        assert.equal(decay.length, 1)
        assert.equal(decay[0].event.nativeType, 25)
        return decay[0].dueMs
      }
      let destinationPileId: string | null = null
      const assertDropped = (deadline: number) => {
        const row = item()
        assert.ok(row && !row.destroyed)
        assert.equal(row.parent, destinationPileId)
        assert.equal(row.projectedInventory, !!destinationPileId)
        assert.equal(groundContainsDagger(), !destinationPileId)
        if (destinationPileId) {
          const pile = server.ownership.inventoryOwnerView(destinationPileId)
          assert.equal(pile.entity.base.prototype, 3043)
          assert.equal(pile.entries.filter((entry: { id: string }) => entry.id === itemId).length, 1)
        }
        assert.equal(decayDeadline(), deadline)
      }
      const assertDecayed = () => {
        const row = item()
        assert.ok(row?.destroyed)
        assert.equal(row.entity.base.flags.has('Destroyed'), true)
        assert.equal(groundContainsDagger(), false)
        assert.equal(timers().length, 0)
        server.assertHealthyWorld()
      }
      const verifyRedropDecay = async (formerDeadline: number, newDeadline: number) => {
        assert.ok(server.scripts.clockMs < formerDeadline && formerDeadline < newDeadline - 1)
        assertDropped(newDeadline)
        const contents = (id: string): string[] =>
          server.ownership.inventoryOwnerView(id).entries.map((entry: { id: string }) => entry.id)
        const food = destinationPileId
          ? contents(destinationPileId).filter(id => server.ownership.itemView(id)?.entity.base.type === 'Food')
          : []
        if (destinationPileId) assert.equal(food.length, 2)
        const assertSurvivingPile = () => {
          if (!destinationPileId) return
          assert.equal(server.ownership.nativeContainerState(destinationPileId)?.destroyed, false)
          const remaining = contents(destinationPileId)
          assert.ok(!remaining.includes(itemId))
          assert.ok(food.every(id => remaining.includes(id)))
        }
        await command('resume')
        await advanceTo(formerDeadline)
        assertDropped(newDeadline)
        await advanceTo(newDeadline - 1)
        assertDropped(newDeadline)
        await advanceTo(newDeadline)
        assertDecayed()
        assertSurvivingPile()
        await command('pause')
        await command('save')
        await command('load')
        assertDecayed()
        assertSurvivingPile()
      }
      // Stagger the first and second drops by one game hour. The original
      // two-day decay duration stays the same and yields distinct deadlines.
      const redropDelay = 3600000
      let formerDeadline: number | undefined, newDeadline: number | undefined, pileId: string | undefined
      if (input) {
        await command('pause')
        await command('load')
        const saved = JSON.parse(fs.readFileSync(checkpoint, 'utf8'))
        assert.equal(server.scripts.clockMs, saved.scripts.engine.clockMs)
        if (retake) {
          const dropped = heldInput ? JSON.parse(fs.readFileSync(source!, 'utf8')) : saved
          const pending = (dropped.scripts.engine.scheduled as ScheduledEvent[]).filter(
            call => call.event?.kind === 'original-item-decay' && call.event.holderId === itemId,
          )
          assert.equal(pending.length, 1)
          assert.equal(pending[0]!.event?.nativeType, 25)
          newDeadline = pending[0]!.dueMs
          formerDeadline = newDeadline - redropDelay
          destinationPileId =
            dropped.ownership.items.find((entry: { id: string }) => entry.id === itemId)?.parent ?? null
          assert.ok(destinationPileId)
          const pileId = destinationPileId
          const assertDaggerOutsidePile = () => {
            assert.equal(server.ownership.nativeContainerState(pileId)?.destroyed, false)
            assert.ok(
              !server.ownership.inventoryOwnerView(pileId).entries.some((entry: { id: string }) => entry.id === itemId),
            )
          }
          if (heldInput) {
            assert.ok(server.scripts.clockMs > newDeadline)
          } else {
            assert.ok(server.scripts.clockMs < formerDeadline)
            assertDropped(newDeadline)
            await command('resume')
            const inspected = await command('inspect', { targetId: pileId })
            const coin = inspected.items.find((entry: { type: string }) => entry.type === 'Gold')
            assert.ok(coin)
            assert.ok(
              dropped.scripts.engine.scheduled.some(
                (call: ScheduledEvent) =>
                  call.event?.kind === 'original-item-decay' &&
                  call.event.holderId === coin.id &&
                  call.dueMs === formerDeadline,
              ),
            )
            const original = item()?.entity
            await transfer('take', { targetId: pileId, itemId })
            assert.equal(item()?.entity === original, true, 'taking back retains the same original dagger')
            await assertHeld()
            assertDaggerOutsidePile()
            await command('pause')
            await command('save')
            await command('load')
            await assertHeld()
            await command('resume')
            await advanceTo(formerDeadline + 1)
            assert.equal(server.ownership.itemView(coin.id)?.destroyed, true)
            await assertHeld()
            await advanceTo(newDeadline + 1)
            await assertHeld()
            await command('pause')
            await command('save')
            await command('load')
            const output = setting(prefix + '_OUTPUT')
            if (output) fs.copyFileSync(checkpoint, output)
          }
          assertDaggerOutsidePile()
          await assertHeld()
        } else if (redrop) {
          if (intoExistingPile) {
            destinationPileId = item()?.parent ?? null
            assert.ok(destinationPileId, 'the checkpoint must restore the existing pile and its dagger')
          }
          newDeadline = decayDeadline()
          formerDeadline = newDeadline - redropDelay
          await verifyRedropDecay(formerDeadline, newDeadline)
        } else await assertHeld()
      } else {
        const original = item()?.entity
        await transfer('take', { targetId: setting('CONTAINER')!, itemId })
        const inventory = await command('inventory')
        const gold = inventory.items.find((entry: { type: string }) => entry.type === 'Gold')
        assert.ok(gold?.quantity > 1)
        const droppedGold = await transfer('drop', { itemId: gold.id, quantity: 1 })
        await transfer('drop', { itemId })
        pileId = item()?.parent
        assert.ok(pileId)
        const pile = server.ownership.inventoryOwnerView(pileId)
        assert.equal(pile.entity.base.prototype, 3043)
        const inspected = await command('inspect', { targetId: pileId })
        assert.equal(inspected.items.filter((entry: { id: string }) => entry.id === itemId).length, 1)
        formerDeadline = decayDeadline()
        assert.ok(formerDeadline > server.scripts.clockMs)
        await transfer('take', { targetId: pileId, itemId })
        assert.equal(item()?.entity === original, true, 'taking retains the original dagger allocation')
        assert.ok(
          !server.ownership
            .inventoryOwnerRecord(pileId)
            ?.component.inventory.some((entry: { id: string }) => entry.id === itemId),
        )
        await assertHeld()
        await command('pause')
        await command('save')
        await command('load')
        await assertHeld()
        await command('resume')
        const output = setting(prefix + '_OUTPUT')
        if (redrop) {
          // Retrieve the coin left when the first pile collapsed.
          await command('pickup', { targetId: droppedGold.gold.droppedId, expectedRevision: server.revision })
          if (intoExistingPile) {
            // Two original ground Food items keep the pile intact even if its
            // coin decays at the old deadline. Create both using the normal
            // Source item-birth transaction, then form the pile with a Drop.
            const foodIds: string[] = []
            const { player } = server
            const location = [player.base.location.x, player.base.location.y]
            const setup = server.scripts.engine.prepareDraft(
              (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
                for (let count = 0; count < 2; count++)
                  foodIds.push(server.itemBirths.create(10057, mapId, location, draft))
              },
              { scriptId: 'engine:replay-dagger-drop-into-pile', line: 0 },
            )
            setup.commit()
            setup.flushEffects()
            assert.deepEqual(setup.publicationErrors, [])
            const held = await command('inventory')
            const heldGold = held.items.find((entry: { type: string }) => entry.type === 'Gold')
            assert.ok(heldGold?.quantity > 1)
            const dropped = await transfer('drop', { itemId: heldGold.id, quantity: 1 })
            destinationPileId = server.ownership.itemView(dropped.gold.droppedId)?.parent ?? null
            assert.ok(destinationPileId && destinationPileId !== pileId)
            const contents = await command('inspect', { targetId: destinationPileId })
            assert.equal(contents.items.length, 3)
            assert.ok(foodIds.every(id => contents.items.some((entry: { id: string }) => entry.id === id)))
          }
          await advanceTo(server.scripts.clockMs + redropDelay)
          const droppedAt = server.scripts.clockMs
          await transfer('drop', { itemId })
          assert.equal(item()?.entity === original, true)
          assert.equal(item()?.parent, destinationPileId)
          newDeadline = decayDeadline()
          assert.equal(newDeadline, droppedAt + 2 * 86400000)
          assert.equal(newDeadline, formerDeadline + redropDelay)
          await command('pause')
          await command('save')
          await command('load')
          if (output) fs.copyFileSync(checkpoint, output)
          await verifyRedropDecay(formerDeadline, newDeadline)
        } else {
          await advanceTo(formerDeadline + 1000)
          await assertHeld()
          await command('pause')
          await command('save')
          await command('load')
          await assertHeld()
          if (output) fs.copyFileSync(checkpoint, output)
        }
      }
      const report = setting('REPORT')
      if (report)
        fs.writeFileSync(
          report,
          JSON.stringify(
            {
              itemId,
              pileId,
              destinationPileId,
              formerDeadline,
              newDeadline,
              clockMs: server.scripts.clockMs,
              held: item()?.parent === server.player.sourcePath,
              destroyed: item()?.destroyed,
              pendingDecay: timers().length,
              fresh: retake ? !!heldInput : !!input,
            },
            null,
            2,
          ) + '\n',
        )
    } finally {
      socket.disconnect()
      await server.stop()
    }
  })

interface ReplayStrike {
  seed: number
  damage: readonly [health: number, fatigue: number]
  rngAtContact?: number
  dodge?: true
  retaliation?: number
  vetoRetaliation?: true
}

interface ReplayArmor {
  id: string
  armorClass: number
  magicArmorClass: number
  resistance: number
  scriptedDamage: number
  impactSpell?: number
  scaled?: { aptitude: number; armorClass: number }
}

async function replayDaggerStrikes(
  t: import('node:test').TestContext,
  data: string,
  strikes: readonly ReplayStrike[],
  { checkRoster = false, armor }: { checkRoster?: boolean; armor?: ReplayArmor } = {},
) {
  let now = performance.now()
  t.mock.method(performance, 'now', () => now)
  const { api, server, session } = await startServer(data)
  const sockets: PresentationSocket[] = []
  try {
    const world = server.sourceSpellWorld,
      player = server.player
    const actorId = setting('ACTOR')!,
      itemId = setting('WEAPON')!,
      containerId = setting('CONTAINER')!
    const target = [...server.world.entityManager.entities.values()].find(
      (entity: any) => entity.sourcePath === actorId,
    ) as any
    assert.ok(target)
    const command = (id: number, type: string) => ({
      id,
      type,
      version: api.AUTHORITY_PROTOCOL_VERSION,
      expectedRevision: server.revision,
      scriptEpoch: server.scriptEpoch,
      slot: 'weapon',
      itemId,
      targetId: target.id,
    })
    const crate = server.containers.states.get(containerId).entity
    const taken = server.ownership.take(crate, itemId)
    assert.equal(taken.code, undefined, JSON.stringify(taken))
    assert.equal(server.changeEquipment(command(1, 'equip')).ok, true)
    const entered = server.changeEquipment({ ...command(2, 'combat-mode'), enabled: true })
    assert.equal(entered.ok, true, JSON.stringify(entered))

    const feedback: { event: FeedbackEvent; revision: number; attackFrame: number | undefined }[] = []
    const observerFeedback: FeedbackEvent[] = []
    let dodgeMessage: string | undefined
    if (checkRoster) {
      const targetLabel = server
        .inspectCombat(command(50, 'combat'))
        .result.targets.find((row: { id: string }) => row.id === target.sourcePath).label
      if (setting('DODGE_LABEL')) assert.equal(targetLabel, setting('DODGE_LABEL'))
      dodgeMessage = `${targetLabel} dodged your attack.`
      const join = async (token: string, role: 'owner' | 'observer') => {
        const socket = io(session.url, {
          auth: { version: api.AUTHORITY_PROTOCOL_VERSION, token },
          transports: ['websocket'],
          autoConnect: false,
          reconnection: false,
        })
        sockets.push(socket)
        let latest: { revision: number; actors: { id: string; sourcePose?: { attack?: { frame: number } } }[] }
        socket.on('authority:snapshot', state => {
          latest = state
        })
        socket.on('authority:presentation', (event: FeedbackEvent) => {
          if (event.text !== dodgeMessage) return
          if (role === 'observer') observerFeedback.push(event)
          else
            feedback.push({
              event,
              revision: latest.revision,
              attackFrame: latest.actors.find(actor => actor.id === player.id)?.sourcePose?.attack?.frame,
            })
        })
        socket.connect()
        const joined = await socket
          .timeout(10000)
          .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
        assert.equal(joined.role, role)
        latest = joined.snapshot
      }
      await join(session.ownerToken, 'owner')
      await join(session.observerToken, 'observer')
    }
    const vitals = () => api.readAuthorityResourceActor(server.resources, target)
    const playerVitals = () => api.readAuthorityResourceActor(server.resources, player)
    const bodyAid = () => world.readActorAnimationBody(target).currentAid as number
    const attackStatus = () => api.readAuthorityOriginalSourcePcAttackRequest(world, player)
    const engine = server.scripts.engine
    const playerDamageHook = () => engine.binding('16086.json#23')?.counters[0]
    const assertArmor = (expected: ReplayArmor) => {
      const item = server.ownership.itemView(expected.id)
      assert.equal(item?.parent, target.sourcePath)
      assert.equal(item.invLocation, 1006)
      assert.equal(item.entity.base.type, 'Armor')
      assert.equal(item.entity.armor.armorClassAdjustment, expected.armorClass)
      assert.equal(item.entity.armor.magicArmorClassAdjustment, expected.magicArmorClass)
      assert.equal(item.entity.armor.resistanceAdjustment.damage, expected.resistance)
    }
    if (armor) {
      assertArmor(armor)
      const purchase = server.buySkill({ ...command(51, 'buy-skill'), skillId: 'melee' })
      assert.equal(purchase.ok, true)
      const inspect = engine.prepareDraft(
        (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
          assert.equal(world.sourcePcUnarmedAttackParameters(player, draft).melee.chance, 45),
        { scriptId: 'engine:independent-npc-armor-replay', line: 0 },
      )
      inspect.rollback()
    }
    let protection: ReplayArmor['scaled']
    if (armor?.scaled || armor?.impactSpell) {
      const inspect = engine.prepareDraft(
        (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
          api.withAuthoritySourceDefenderInputs(
            world,
            server,
            target,
            draft,
            (
              read: import('../src/server/authority/AuthoritySourceDefenderInputs').AuthoritySourceDefenderReadScope,
            ) => {
              if (armor.scaled) {
                const worn = api.readSourceDefenderArmor(read).find((item: { id: string }) => item.id === armor.id)
                assert.ok(worn)
                protection = { aptitude: read.aptitude(), armorClass: worn.adjustedMagicArmorClass }
                assert.deepEqual(protection, armor.scaled)
              }
              if (armor.impactSpell) {
                const item = read.targetWorn(1006)
                assert.equal(item?.sourcePath, armor.id)
                assert.equal(read.intField(item!, 0x64), armor.impactSpell)
                assert.equal(read.intField(item!, 0x65), 10000)
                assert.equal(read.intField(item!, 0x69), -1)
              }
            },
          )
        },
        { scriptId: 'engine:independent-npc-armor-replay', line: 0 },
      )
      inspect.rollback()
    }
    const results = []
    for (const [index, strike] of strikes.entries()) {
      const before = vitals(),
        beforeAid = bodyAid()
      const playerBefore = armor?.impactSpell ? playerVitals() : undefined
      const hookCountBefore = armor?.impactSpell ? playerDamageHook() : undefined
      if (armor?.impactSpell)
        assert.equal(typeof hookCountBefore, 'number', 'the fixture must install its TakingDamage witness')
      if (strike.vetoRetaliation) {
        const setup = engine.prepareDraft(
          (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
            draft.setSharedFlag('owned', 0, 1),
          { scriptId: 'engine:independent-armor-veto-replay', line: 0 },
        )
        setup.commit()
        setup.flushEffects()
        assert.deepEqual(setup.publicationErrors, [])
      }
      const messagesBefore = feedback.length
      const request = server.changeCombat(command(3 + index, 'attack'))
      assert.equal(request.ok, true, JSON.stringify(request))
      assert.deepEqual(vitals(), before)
      assert.equal(server.changeEquipment(command(100 + index, 'unequip')).code, 'COMBAT_BUSY')

      const windUp = new Set<number>()
      let contact:
        | {
            frame: number
            bodyAid: number
            rng: number
            after: ReturnType<typeof vitals>
            playerAfter?: ReturnType<typeof playerVitals>
          }
        | undefined
      for (let step = 0; step < 110 && attackStatus().length; step++) {
        now = Math.max(now, server.scriptTickAt) + 15
        await server.advanceSimulationAsync(now)
        await new Promise<void>(resolve => setImmediate(resolve))
        server.assertHealthyWorld()
        const pose = server.pcMotionOwner.sourcePose().attack
        const after = vitals()
        if (pose?.weapon === 2 && pose.frame < 3) {
          assert.deepEqual(after, before)
          if (playerBefore) assert.deepEqual(playerVitals(), playerBefore)
          assert.equal(feedback.length, messagesBefore)
          if (pose.frame === 2 && !windUp.has(2)) {
            // Voice and approach rolls have finished before this reproducible draw.
            const transaction = engine.prepareDraft(
              (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
                draft.seedOriginalRandom(strike.seed),
              { scriptId: 'engine:independent-dagger-replay', line: 0 },
            )
            transaction.commit()
            transaction.flushEffects()
            assert.deepEqual(transaction.publicationErrors, [])
          }
          windUp.add(pose.frame)
        }
        if (!contact && pose?.weapon === 2 && pose.frame === 3) {
          contact = {
            frame: pose.frame,
            bodyAid: bodyAid(),
            rng: engine.snapshot().rng,
            after,
            ...(playerBefore ? { playerAfter: playerVitals() } : {}),
          }
        }
      }
      assert.equal(attackStatus().length, 0)
      assert.ok(contact, 'observed original dagger contact frame')
      assert.deepEqual([...windUp], [0, 1, 2])
      const [health, fatigue] = strike.damage
      assert.equal(before.hitPoints - contact.after.hitPoints, health)
      assert.equal(before.fatiguePoints - contact.after.fatiguePoints, fatigue)
      if (strike.rngAtContact !== undefined) assert.equal(contact.rng, strike.rngAtContact)
      if (health || fatigue) assert.equal((contact.bodyAid >>> 6) & 31, 23)
      else assert.equal(contact.bodyAid, beforeAid)
      assert.equal(contact.after.healthSequence, before.healthSequence + Number(health > 0))
      assert.equal(contact.after.fatigueSequence, before.fatigueSequence + Number(fatigue > 0))
      assert.equal(contact.after.life, 'conscious')
      assert.equal(vitals().healthSequence, contact.after.healthSequence)
      assert.equal(vitals().fatigueSequence, contact.after.fatigueSequence)
      if (playerBefore) {
        const retaliation = strike.retaliation ?? 0
        assert.equal(playerBefore.hitPoints - contact.playerAfter.hitPoints, retaliation)
        assert.equal(playerBefore.fatiguePoints, contact.playerAfter.fatiguePoints)
        // The original PC damage owner also calls the FT and Poison setters.
        assert.equal(contact.playerAfter.healthSequence, playerBefore.healthSequence + 2 * Number(retaliation > 0))
        assert.equal(contact.playerAfter.fatigueSequence, playerBefore.fatigueSequence + Number(retaliation > 0))
        assert.equal(playerVitals().healthSequence, contact.playerAfter.healthSequence)
        assert.equal(playerDamageHook(), hookCountBefore + Number(retaliation > 0 || !!strike.vetoRetaliation))
      }
      assert.equal(server.pcMotionOwner.sourcePose().attack, undefined)
      if (strike.dodge) {
        const deadline = process.hrtime.bigint() + 5_000_000_000n
        while (feedback.length === messagesBefore && process.hrtime.bigint() < deadline)
          await new Promise(resolve => setTimeout(resolve, 5))
        assert.equal(feedback.length, messagesBefore + 1)
        const published = feedback[messagesBefore]!
        assert.equal(published.event.type, 'message')
        assert.equal(published.event.targetId, player.id)
        assert.equal(published.event.epoch, server.scriptEpoch)
        assert.equal(published.event.revision, published.revision)
        assert.equal(published.attackFrame, 3)
      } else assert.equal(feedback.length, messagesBefore)
      results.push({
        seed: strike.seed,
        before,
        playerBefore,
        windUp: [...windUp],
        contact,
        ...(playerBefore ? { retaliationVetoed: !!strike.vetoRetaliation, playerDamageHooks: playerDamageHook() } : {}),
      })
    }
    if (checkRoster) {
      await server.setPausedAsync({ id: 200, type: 'pause' })
      const before = vitals(),
        aid = bodyAid(),
        saved = server.createCheckpoint()
      const words = saved.originalActorAnimation.actors as { actorId: string }[]
      const effects = (saved.originalOverlayWords.actors as { id: string }[]).map(actor => actor.id)
      assert.ok(words.some(actor => actor.actorId === actorId))
      assert.ok(words.some(actor => actor.actorId !== actorId && effects.includes(actor.actorId)))
      assert.ok(!effects.includes(actorId), 'the second body has no spell-effect target allocation')
      server.applyCheckpoint(server.validateCheckpoint(saved))
      server.publish()
      assert.deepEqual(vitals(), before)
      assert.equal(bodyAid(), aid)
      server.assertHealthyWorld()
      // The join acknowledgement arrives after the restored snapshot and any
      // earlier events on each connection, so a replay cannot race this check.
      for (const socket of sockets) {
        const joined = await socket
          .timeout(10000)
          .emitWithAck('authority:join', { version: api.AUTHORITY_PROTOCOL_VERSION })
        assert.equal(joined.snapshot.scriptEpoch, server.scriptEpoch)
      }
      assert.equal(feedback.length, 1)
      assert.deepEqual(observerFeedback, [])
    }
    let mitigation: { armorId: string; before: ReturnType<typeof vitals>; after: ReturnType<typeof vitals> } | undefined
    if (armor) {
      const before = vitals(),
        prepare = () =>
          engine.prepare({
            scriptId: 'owned:npc-armor-impact',
            entryLine: 0,
            attachmentPoint: 1,
            triggererId: target.sourcePath,
            attacheeId: null,
            extraId: null,
            playerId: player.id,
          })
      const currentPlayer = armor.impactSpell ? playerVitals() : undefined
      const currentHooks = armor.impactSpell ? playerDamageHook() : undefined
      const pending = prepare()
      pending.commit()
      pending.preflightRollback()
      pending.rollback()
      assert.deepEqual(vitals(), before)
      const applied = prepare()
      applied.commit()
      applied.flushEffects()
      assert.deepEqual(applied.publicationErrors, [])
      const after = vitals()
      assert.equal(before.hitPoints - after.hitPoints, armor.scriptedDamage)
      assert.equal(before.fatiguePoints - after.fatiguePoints, armor.scriptedDamage)
      if (currentPlayer) assert.deepEqual(playerVitals(), currentPlayer)
      if (currentPlayer) assert.equal(playerDamageHook(), currentHooks)
      assert.equal((bodyAid() >>> 6) & 31, 23)
      await server.setPausedAsync({ id: 201, type: 'pause' })
      server.applyCheckpoint(server.validateCheckpoint(server.createCheckpoint()))
      assert.deepEqual(vitals(), after)
      if (currentPlayer) assert.deepEqual(playerVitals(), currentPlayer)
      if (currentPlayer) assert.equal(playerDamageHook(), currentHooks)
      assertArmor(armor)
      server.assertHealthyWorld()
      mitigation = { armorId: armor.id, before, after }
    }
    const report = setting('REPORT')
    if (report)
      fs.writeFileSync(
        report,
        JSON.stringify(
          {
            actorId,
            itemId,
            strikes: results,
            restored: checkRoster || !!mitigation,
            feedback,
            observerFeedback,
            mitigation,
            protection,
          },
          null,
          2,
        ) + '\n',
      )
  } finally {
    for (const socket of sockets) socket.close()
    await server.stop()
  }
}

test(
  'the equipped dagger wounds an enrolled NPC only at the original action frame',
  {
    skip: !setting('STRIKE_DATA'),
    timeout: 270000,
  },
  async t => replayDaggerStrikes(t, setting('STRIKE_DATA')!, [{ seed: 92, damage: [2, 1] }]),
)

test(
  'an enrolled NPC can dodge a dagger hit at contact',
  {
    skip: !setting('DODGE_DATA'),
    timeout: 270000,
  },
  async t =>
    replayDaggerStrikes(
      t,
      setting('DODGE_DATA')!,
      [
        // Hit 2, Dodge 3, secondary Dodge 97. Only the three skill draws are consumed.
        { seed: 783, damage: [0, 0], rngAtContact: 4063515812, dodge: true },
        { seed: 654, damage: [1, 1] },
      ],
      { checkRoster: true },
    ),
)

test('worn campaign armor affects independent dagger accuracy and both damage channels', {
  skip: !setting('ARMOR_DATA'),
  timeout: 270000,
}, async t => {
  const armorId = setting('ARMOR')
  assert.ok(armorId, 'original worn armor ID required')
  await replayDaggerStrikes(
    t,
    setting('ARMOR_DATA')!,
    [
      // At Melee 45 the armor class penalty turns 45 into a miss before Dodge.
      { seed: 98, damage: [0, 0], rngAtContact: 1177027673 },
      { seed: 92, damage: [2, 1] },
    ],
    { armor: { id: armorId, armorClass: 7, magicArmorClass: 0, resistance: 12, scriptedDamage: 11 } },
  )
})

test('original enchanted armor scales the protection against the independent dagger strike', {
  skip: !setting('MAGIC_ARMOR_DATA'),
  timeout: 270000,
}, async t => {
  const armorId = setting('ARMOR')
  assert.ok(armorId, 'original worn enchanted armor ID required')
  await replayDaggerStrikes(
    t,
    setting('MAGIC_ARMOR_DATA')!,
    [
      // 40 would hit with the ordinary bonus alone. 36 would miss with the
      // complete unscaled bonus, and hits with the wearer's scaled protection.
      { seed: 1812, damage: [0, 0], rngAtContact: 4030023523 },
      { seed: 37, damage: [2, 1] },
    ],
    {
      armor: {
        id: armorId,
        armorClass: 19,
        magicArmorClass: 31,
        resistance: 5,
        scriptedDamage: 12,
        scaled: { aptitude: 0, armorClass: 15 },
      },
    },
  )
})

test('campaign Electrical Shield armor retaliates once at the independent dagger strike frame', {
  skip: !setting('REACTIVE_ARMOR_DATA'),
  timeout: 270000,
}, async t => {
  const armorId = setting('ARMOR')
  assert.ok(armorId, 'original worn Electrical Shield armor ID required')
  await replayDaggerStrikes(
    t,
    setting('REACTIVE_ARMOR_DATA')!,
    [
      { seed: 1812, damage: [0, 0], rngAtContact: 4030023523 },
      { seed: 37, damage: [2, 1], retaliation: 3, rngAtContact: 186096244 },
      { seed: 37, damage: [2, 1], vetoRetaliation: true, rngAtContact: 186096244 },
    ],
    { armor: { id: armorId, armorClass: 30, magicArmorClass: 0, resistance: 0, scriptedDamage: 12, impactSpell: 87 } },
  )
})

for (const veto of [false, true])
  test(veto
    ? 'lethal campaign Electrical Shield honors the standalone Dying veto'
    : 'lethal campaign Electrical Shield retires the standalone strike and leaves a corpse', {
    skip: !setting(veto ? 'LETHAL_ARMOR_VETO_DATA' : 'LETHAL_ARMOR_DATA'),
    timeout: 270000,
  }, async t => {
    let now = performance.now()
    t.mock.method(performance, 'now', () => now)
    const scratch = path.resolve('local-tmp/scratch')
    fs.mkdirSync(scratch, { recursive: true })
    const rehearsal = fs.mkdtempSync(path.join(scratch, 'lethal-shield-checkpoint-'))
    t.after(() => fs.rmSync(rehearsal, { recursive: true, force: true }))
    const checkpoint = path.join(rehearsal, 'checkpoint.json'),
      living = path.join(rehearsal, 'living.json'),
      dead = path.join(rehearsal, 'dead.json')
    const { api, server } = await startServer(
      setting(veto ? 'LETHAL_ARMOR_VETO_DATA' : 'LETHAL_ARMOR_DATA')!,
      checkpoint,
    )
    try {
      const { player, sourceSpellWorld: world } = server,
        engine = server.scripts.engine
      const unarmed = setting('UNARMED') === '1'
      const actorId = setting('ACTOR')!,
        itemId = unarmed ? null : setting('WEAPON')!
      const armorId = setting('ARMOR')!
      const target = [...server.world.entityManager.entities.values()].find(
        (entity: any) => entity.sourcePath === actorId,
      ) as any
      assert.ok(target)
      const armor = server.ownership.itemView(armorId)
      assert.equal(armor?.parent, target.sourcePath)
      assert.equal(armor.invLocation, 1006)
      assert.equal(armor.entity.base.prototype, 8215)
      const playerVitals = () => api.readAuthorityResourceActor(server.resources, player)
      const targetVitals = () => api.readAuthorityResourceActor(server.resources, target)
      const strike = () => api.readAuthorityOriginalSourcePcAttackRequest(world, player)
      const stance = () => api.readAuthorityOriginalPcCombatMode(world, player)
      const setup = engine.prepare({
        scriptId: 'owned:shield-replay-injure-player',
        entryLine: 0,
        attachmentPoint: 1,
        triggererId: null,
        attacheeId: null,
        extraId: null,
        playerId: player.id,
      })
      setup.commit()
      setup.flushEffects()
      assert.deepEqual(setup.publicationErrors, [])
      assert.equal(playerVitals().hitPoints, 2)
      const command = (id: number, type: string) => ({
        id,
        type,
        version: api.AUTHORITY_PROTOCOL_VERSION,
        slot: 'weapon',
        itemId,
        targetId: target.id,
        expectedRevision: server.revision,
        scriptEpoch: server.scriptEpoch,
      })
      if (itemId !== null) {
        const crate = server.containers.states.get(setting('CONTAINER')!).entity
        const taken = server.ownership.take(crate, itemId)
        assert.equal(taken.code, undefined, JSON.stringify(taken))
        assert.equal(server.changeEquipment(command(1, 'equip')).ok, true)
      }
      const entered = server.changeEquipment({ ...command(2, 'combat-mode'), enabled: true })
      assert.equal(entered.ok, true, JSON.stringify(entered))
      assert.equal(server.buySkill({ ...command(51, 'buy-skill'), skillId: 'melee' }).ok, true)
      if (veto) {
        const guard = engine.prepareDraft(
          (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
            draft.setSharedFlag('owned', 0, 1),
          { scriptId: 'engine:lethal-shield-dying-veto-replay', line: 0 },
        )
        guard.commit()
        guard.flushEffects()
        assert.deepEqual(guard.publicationErrors, [])
      }
      const before = targetVitals()
      await server.setPausedAsync({ id: 52, type: 'pause' })
      const saved = await server.checkpoint({ id: 56, type: 'save' })
      assert.equal(saved.ok, true, JSON.stringify(server.checkpointFailure))
      fs.copyFileSync(checkpoint, living)
      await server.setPausedAsync({ id: 53, type: 'resume' })
      assert.equal(server.changeCombat(command(3, 'attack')).ok, true)
      const frames = new Set<number>(),
        bloodFrames = new Set<number>()
      let seeded = false
      const blood = () =>
        world.bloodAnimationStatus() as readonly {
          id: string
          currentAid: number
          state: { active: boolean }
          decays: readonly { dueMs: number }[]
        }[]
      const activeDeathOutput = setting('ACTIVE_DEATH_CHECKPOINT_OUTPUT'),
        activeBloodOutput = setting('ACTIVE_BLOOD_CHECKPOINT_OUTPUT')
      let savedActiveDeath = false,
        savedActiveBlood = false
      const finished = () =>
        veto
          ? playerVitals().life === 'dead' && strike().length === 0
          : server.pcMotionOwner.sourcePose().death?.corpse && blood().some(row => !row.state.active)
      for (let step = 0; step < 165 && !finished(); step++) {
        now = Math.max(now, server.scriptTickAt) + 25
        await server.advanceSimulationAsync(now)
        await new Promise<void>(resolve => setImmediate(resolve))
        server.assertHealthyWorld()
        const pose = server.pcMotionOwner.sourcePose()
        if (pose.attack?.weapon === (unarmed ? 1 : 2) && pose.attack.frame === 2 && !seeded) {
          const seed = engine.prepareDraft(
            (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) => draft.seedOriginalRandom(37),
            { scriptId: 'engine:lethal-shield-replay', line: 0 },
          )
          seed.commit()
          seed.flushEffects()
          assert.deepEqual(seed.publicationErrors, [])
          seeded = true
          assert.equal(playerVitals().hitPoints, 2)
        }
        if (pose.death) frames.add(pose.death.frame)
        if (pose.death) {
          const currentBlood = blood()
          for (const row of currentBlood) bloodFrames.add((row.currentAid >>> 14) & 31)
          const saveDeath = activeDeathOutput && !savedActiveDeath && !pose.death.corpse && pose.death.frame === 2
          const saveBlood =
            activeBloodOutput && !savedActiveBlood && pose.death.corpse && currentBlood.some(row => row.state.active)
          if (saveDeath || saveBlood) {
            await server.setPausedAsync({ id: 60, type: 'pause' })
            const active = await server.checkpoint({ id: 61, type: 'save' })
            assert.equal(active.ok, true, JSON.stringify(server.checkpointFailure))
            fs.copyFileSync(checkpoint, saveDeath ? activeDeathOutput : activeBloodOutput!)
            if (saveDeath) savedActiveDeath = true
            else savedActiveBlood = true
            await server.setPausedAsync({ id: 62, type: 'resume' })
          }
        }
      }
      assert.ok(seeded)
      if (activeDeathOutput) assert.equal(savedActiveDeath, true)
      if (activeBloodOutput) assert.equal(savedActiveBlood, true)
      assert.equal(playerVitals().life, 'dead')
      assert.equal(strike().length, 0)
      assert.equal(stance()?.enabled, veto)
      assert.equal(targetVitals().hitPoints, before.hitPoints - (unarmed ? 4 : 2))
      assert.equal(targetVitals().fatiguePoints, before.fatiguePoints - (unarmed ? 3 : 1))
      const death = server.pcMotionOwner.sourcePose().death
      const decay = engine
        .snapshot()
        .scheduled.filter(
          (row: import('../src/shared/scripting/ScriptEngine').ScheduledScriptEvent) =>
            row.event?.kind === 'original-corpse-decay' && row.event.holderId === player.id,
        )
      const pools = blood()
      if (veto) {
        assert.equal(playerVitals().hitPoints, -1)
        assert.equal(death, undefined)
        assert.equal(frames.size, 0)
        assert.equal(decay.length, 0)
        assert.equal(pools.length, 0)
      } else {
        assert.equal(death?.animation, 'FallDown')
        assert.equal(death?.corpse, true)
        assert.ok(frames.size > 1, 'original death clip must advance')
        assert.equal(decay.length, 1)
        assert.equal(decay[0]?.event.nativeType, 24)
        assert.equal(pools.length, 1)
        const pool = pools[0]!
        assert.equal(pool.state.active, false)
        assert.ok(bloodFrames.size > 1, 'original blood art must animate')
        assert.equal(pool.decays.length, 1)
        const projection = server.getSnapshot().nativeBlood.objects.find((row: { id: string }) => row.id === pool.id)
        assert.equal(projection?.prototypeId, 4048)
        assert.equal(projection?.state, 'visible')
        assert.deepEqual(projection?.location, [player.base.location.x, player.base.location.y])
      }
      assert.equal(player.base.flags.has('Flat'), !veto)
      assert.equal(player.base.flags.has('NoBlock'), !veto)
      assert.equal(engine.binding('16086.json#12')?.counters[0], 1)
      assert.equal(engine.binding('16086.json#23')?.counters[0], 1)
      const healthAfter = playerVitals().hitPoints,
        targetAfter = targetVitals()
      await server.setPausedAsync({ id: 54, type: 'pause' })
      const deadSave = await server.checkpoint({ id: 58, type: 'save' })
      assert.equal(deadSave.ok, true, JSON.stringify(server.checkpointFailure))
      fs.copyFileSync(checkpoint, dead)
      const deadDocument = JSON.parse(fs.readFileSync(dead, 'utf8'))
      const deathImage = deadDocument.originalPcMotion
      assert.equal(deathImage.version, 4)
      assert.equal(deathImage.death.result.outcome, veto ? 'vetoed' : 'completed')
      assert.equal(deathImage.death.corpseApplied, !veto)
      assert.equal(deathImage.blood.length, veto ? 0 : 1)
      const retained = setting('DEAD_CHECKPOINT_OUTPUT')
      if (retained) fs.copyFileSync(dead, retained)
      fs.copyFileSync(living, checkpoint)
      const loaded = await server.checkpoint({ id: 57, type: 'load' })
      assert.equal(loaded.ok, true, JSON.stringify(server.checkpointFailure))
      assert.equal(playerVitals().hitPoints, 2)
      assert.deepEqual(targetVitals(), before)
      assert.equal(stance()?.enabled, true)
      assert.equal(player.base.flags.has('Flat'), false)
      assert.equal(player.base.flags.has('NoBlock'), false)
      assert.equal(server.pcMotionOwner.sourcePose().death, undefined)
      assert.equal(blood().length, 0)
      assert.equal(
        server.getSnapshot().nativeBlood.objects.some((row: { state: string }) => row.state === 'visible'),
        false,
      )
      assert.equal(engine.binding('16086.json#12')?.counters[0], 0)
      assert.equal(engine.binding('16086.json#23')?.counters[0], 0)
      assert.equal(
        engine
          .snapshot()
          .scheduled.some(
            (row: import('../src/shared/scripting/ScriptEngine').ScheduledScriptEvent) =>
              row.event?.kind === 'original-corpse-decay' &&
              (row.event.holderId === player.id || pools.some(pool => pool.id === row.event?.holderId)),
          ),
        false,
      )
      fs.copyFileSync(dead, checkpoint)
      const deadLoad = await server.checkpoint({ id: 59, type: 'load' })
      assert.equal(deadLoad.ok, true, JSON.stringify(server.checkpointFailure))
      assert.equal(playerVitals().life, 'dead')
      assert.equal(playerVitals().hitPoints, healthAfter)
      assert.deepEqual(targetVitals(), targetAfter)
      assert.deepEqual(server.pcMotionOwner.sourcePose().death, death)
      assert.deepEqual(JSON.parse(JSON.stringify(blood())), JSON.parse(JSON.stringify(pools)))
      assert.equal(stance()?.enabled, veto)
      assert.equal(player.base.flags.has('Flat'), !veto)
      assert.equal(player.base.flags.has('NoBlock'), !veto)
      assert.equal(player.base.flags.has('Destroyed'), false)
      assert.equal(engine.binding('16086.json#12')?.counters[0], 1)
      const afterRestore = server.createCheckpoint()
      assert.deepEqual(JSON.parse(JSON.stringify(afterRestore.originalPcMotion)), deathImage)
      assert.deepEqual(
        JSON.parse(JSON.stringify(afterRestore.originalAnimationScheduler)),
        deadDocument.originalAnimationScheduler,
      )
      await server.setPausedAsync({ id: 55, type: 'resume' })
      now = Math.max(now, server.scriptTickAt) + 25
      await server.advanceSimulationAsync(now)
      server.assertHealthyWorld()
      const report = setting('REPORT')
      if (report)
        fs.writeFileSync(
          report,
          JSON.stringify(
            {
              actorId,
              itemId,
              armorId,
              veto,
              pausedCheckpointRestoredAfterDeath: true,
              deadCheckpointRestored: true,
              healthAfter,
              targetHealthDamage: before.hitPoints - targetAfter.hitPoints,
              targetFatigueDamage: before.fatiguePoints - targetAfter.fatiguePoints,
              animation: death?.animation ?? null,
              frames: [...frames],
              corpse: !!death?.corpse,
              decay,
              blood: pools.map(row => ({ id: row.id, decays: row.decays })),
              bloodFrames: [...bloodFrames],
              activeStrikes: strike().length,
            },
            null,
            2,
          ) + '\n',
        )
    } finally {
      await server.stop()
    }
  })

test('a fresh standalone server restores the saved death, blood and pending animation', {
  skip: !setting('DEAD_CHECKPOINT_INPUT'),
  timeout: 270000,
}, async t => {
  let now = performance.now()
  t.mock.method(performance, 'now', () => now)
  const input = setting('DEAD_CHECKPOINT_INPUT')!
  const {
    originalPcMotion: saved,
    originalAnimationScheduler: scheduler,
    originalPcCorpse: corpse,
    equipment,
  } = JSON.parse(fs.readFileSync(input, 'utf8'))
  const { api, server } = await startServer(setting('DEAD_CHECKPOINT_DATA')!, path.resolve(input))
  try {
    assert.equal(saved.version, 4)
    const { player, sourceSpellWorld: world } = server
    const playerVitals = () => api.readAuthorityResourceActor(server.resources, player)
    assert.equal(playerVitals().life, 'conscious')
    await server.setPausedAsync({ id: 1, type: 'pause' })
    const loaded = await server.checkpoint({ id: 2, type: 'load' })
    assert.equal(loaded.ok, true, JSON.stringify(server.checkpointFailure))
    assert.equal(playerVitals().life, 'dead')
    const roundTrip = server.createCheckpoint()
    assert.deepEqual(JSON.parse(JSON.stringify(roundTrip.originalPcMotion)), saved)
    assert.deepEqual(JSON.parse(JSON.stringify(roundTrip.originalAnimationScheduler)), scheduler)
    assert.deepEqual(JSON.parse(JSON.stringify(roundTrip.originalPcCorpse)), corpse)
    const veto = saved.death.result.outcome === 'vetoed'
    const faded =
      saved.bloodBodies?.bodies.some((row: { baseFlags: readonly string[] }) => row.baseFlags.includes('Destroyed')) ??
      false
    const waiting = Boolean(saved.death.goal?.cell) || saved.blood.some((row: { cell: unknown }) => row.cell !== null)
    await server.setPausedAsync({ id: 3, type: 'resume' })
    const blood = () => world.bloodAnimationStatus()
    const finished = () =>
      server.pcMotionOwner.sourcePose().death?.corpse && blood().length === 1 && !blood()[0].state.active
    for (let frame = 0; frame < (waiting ? 130 : 2); frame++) {
      now = Math.max(now, server.scriptTickAt) + 25
      await server.advanceSimulationAsync(now)
      await new Promise<void>(resolve => setImmediate(resolve))
      server.assertHealthyWorld()
      if (waiting && finished()) break
    }
    if (veto) {
      assert.equal(playerVitals().hitPoints, -1)
      assert.equal(server.pcMotionOwner.sourcePose().death, undefined)
      assert.equal(blood().length, 0)
    } else {
      assert.ok(finished())
      const pool = blood()[0]
      assert.equal(pool.decays.length, faded ? 0 : 1)
      const entity = server.world.entityManager.entities.get(pool.id)
      assert.ok(entity)
      assert.equal(entity.base.flags.has('Destroyed'), faded)
      if (!faded) {
        const ground = server.sourceGroundOrder.read(server.liveReferences.handleFor(entity))
        assert.deepEqual(ground.loaded, { mapId, location: [player.base.location.x, player.base.location.y] })
        assert.ok(ground.find, 'blood retains its sector Find entry')
        assert.equal(
          server.getSnapshot().nativeBlood.objects.find((row: { id: string }) => row.id === pool.id)?.state,
          'visible',
        )
      } else
        assert.equal(
          server
            .getSnapshot()
            .nativeBlood.objects.some(
              (row: { id: string; state: string }) => row.id === pool.id && row.state === 'visible',
            ),
          false,
        )
      assert.equal(player.base.flags.has('NoBlock'), true)
    }
    assert.equal(player.base.flags.has('Destroyed'), corpse?.destroyed ?? false)
    assert.equal(server.scripts.engine.binding('16086.json#12')?.counters[0], 1)
    const itemId = setting('WEAPON')!,
      daggerWasEquipped = equipment.slots.some(
        (row: { slot: string; itemId: string | null }) => row.slot === 'weapon' && row.itemId === itemId,
      )
    const dagger = server.ownership.itemView(itemId)?.entity
    const assertDroppedDagger = () => {
      assert.ok(dagger)
      const item = server.ownership.itemView(itemId)
      assert.ok(item?.entity === dagger && !item.destroyed, 'the original dagger allocation survives corpse cleanup')
      assert.equal(item.entity.base.prototype, 6049)
      assert.equal(server.equipment.view().weapon, undefined)
      assert.ok(
        !server.ownership
          .inventoryOwnerView(player.sourcePath)
          .entries.some((row: { id: string }) => row.id === itemId),
      )
      const at = [player.base.location.x, player.base.location.y]
      if (item.parent === null) {
        assert.equal(item.projectedInventory, false)
        assert.deepEqual(server.sourceGroundOrder.read(server.liveReferences.handleFor(dagger)).loaded, {
          mapId,
          location: at,
        })
      } else {
        assert.equal(item.projectedInventory, true)
        const pile = server.ownership.inventoryOwnerView(item.parent)
        assert.equal(pile.entity.base.prototype, 3043)
        assert.equal(pile.entries.filter((row: { id: string }) => row.id === itemId).length, 1)
        assert.deepEqual(server.sourceGroundOrder.read(server.liveReferences.handleFor(pile.entity)).loaded, {
          mapId,
          location: at,
        })
      }
      const timed = server.scripts.engine
        .snapshot()
        .scheduled.filter(
          (call: import('../src/shared/scripting/ScriptEngine').ScheduledScriptEvent) =>
            call.event?.kind === 'original-item-decay' && call.event.holderId === itemId,
        )
      assert.equal(timed.length, 1)
      assert.equal(timed[0].event.nativeType, 25)
      return { id: itemId, parent: item.parent, location: at, decayDueMs: timed[0].dueMs }
    }
    let droppedDagger: ReturnType<typeof assertDroppedDagger> | undefined
    if (corpse?.destroyed && setting('EXPECT_DAGGER_DROP')) droppedDagger = assertDroppedDagger()
    const expiredOutput = setting('EXPIRED_CHECKPOINT_OUTPUT')
    if (expiredOutput) {
      assert.ok(!veto && !faded)
      if (setting('EXPECT_DAGGER_DROP')) assert.ok(daggerWasEquipped)
      const corpseDeadline = saved.death.result.decay.dueMs as number
      const deadline = blood()[0].decays[0].dueMs as number
      assert.ok(server.scripts.clockMs < corpseDeadline && corpseDeadline < deadline)
      await server.passGameTimeAsync(corpseDeadline - server.scripts.clockMs)
      assert.equal(player.base.flags.has('Destroyed'), true)
      assert.equal(blood()[0].decays.length, 1)
      if (daggerWasEquipped) droppedDagger = assertDroppedDagger()
      while (server.scripts.clockMs < deadline)
        await server.passGameTimeAsync(Math.min(86400000, deadline - server.scripts.clockMs))
      assert.equal(player.base.flags.has('Destroyed'), true)
      assert.equal(blood()[0].decays.length, 0)
      assert.equal(playerVitals().life, 'dead')
      await server.setPausedAsync({ id: 4, type: 'pause' })
      const expired = server.createCheckpoint()
      assert.equal(expired.originalPcCorpse.destroyed, true)
      assert.equal(expired.originalPcMotion.bloodBodies.bodies[0].baseFlags.includes('Destroyed'), true)
      assert.equal(
        server.getSnapshot().nativeBlood.objects.some((row: { state: string }) => row.state === 'visible'),
        false,
      )
      if (droppedDagger) assert.deepEqual(assertDroppedDagger(), droppedDagger)
      fs.writeFileSync(expiredOutput, JSON.stringify(expired), { mode: 0o600 })
    }
    const report = setting('REPORT')
    if (report)
      fs.writeFileSync(
        report,
        JSON.stringify(
          {
            veto,
            waiting,
            dead: true,
            corpse: !veto,
            bloodPools: blood().length,
            destroyed: player.base.flags.has('Destroyed'),
            pendingBloodDecay: blood().some((pool: { decays: readonly unknown[] }) => pool.decays.length !== 0),
            droppedDagger,
          },
          null,
          2,
        ) + '\n',
      )
  } finally {
    await server.stop()
  }
})

test('the dropped original dagger decays and remains gone after loading', {
  skip: !setting('DECAY_CHECKPOINT_INPUT'),
  timeout: 270000,
}, async t => {
  const now = performance.now()
  t.mock.method(performance, 'now', () => now)
  const scratchRoot = path.resolve('local-tmp/scratch')
  fs.mkdirSync(scratchRoot, { recursive: true })
  const scratch = fs.mkdtempSync(path.join(scratchRoot, 'dagger-decay-'))
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }))
  const checkpoint = path.join(scratch, 'checkpoint.json')
  fs.copyFileSync(setting('DECAY_CHECKPOINT_INPUT')!, checkpoint)
  const input = JSON.parse(fs.readFileSync(checkpoint, 'utf8')),
    itemId = setting('WEAPON')!
  const { api, server } = await startServer(setting('DECAY_CHECKPOINT_DATA')!, checkpoint)
  try {
    const { player, ownership } = server
    const item = () => ownership.itemView(itemId)
    const events = () =>
      server.scripts.engine
        .snapshot()
        .scheduled.filter(
          (call: import('../src/shared/scripting/ScriptEngine').ScheduledScriptEvent) =>
            call.event?.kind === 'original-item-decay' && call.event.holderId === itemId,
        )
    const assertGone = () => {
      const current = item()
      assert.ok(current?.destroyed, 'the dagger must have a retained destruction record')
      assert.equal(current.entity.base.flags.has('Destroyed'), true)
      assert.equal(current.parent, null)
      assert.equal(current.projectedInventory, false)
      assert.equal(
        ownership.groundItems().some((row: { id: string }) => row.id === itemId),
        false,
      )
      const owned = [...ownership.owners.values()] as { component: { inventory: readonly { id: string }[] } }[]
      assert.equal(
        owned.some(row => row.component.inventory.some(entry => entry.id === itemId)),
        false,
      )
      const snapshot = server.getSnapshot()
      assert.equal(
        snapshot.groundItems.some((row: { id: string }) => row.id === itemId),
        false,
      )
      assert.equal(
        snapshot.nativeItems.objects.some(
          (row: { id: string; state: string }) => row.id === itemId && row.state === 'visible',
        ),
        false,
      )
      assert.equal(server.equipment.view().weapon, undefined)
      assert.equal(events().length, 0)
      assert.equal(api.readAuthorityResourceActor(server.resources, player).life, 'dead')
      server.assertHealthyWorld()
    }
    await server.setPausedAsync({ id: 1, type: 'pause' })
    const load = async (id: number) => {
      const result = await server.checkpoint({ id, type: 'load' })
      assert.equal(result.ok, true, JSON.stringify(server.checkpointFailure))
    }
    await load(2)
    const before = input.ownership.destroyed.find((row: { id: string }) => row.id === itemId)
    const deadlines: number[] = []
    if (before) {
      assertGone()
      const restored = server.createCheckpoint().ownership
      assert.deepEqual(
        restored.destroyed.find((row: { id: string }) => row.id === itemId),
        before,
      )
      assert.deepEqual(restored.nativeOwners, input.ownership.nativeOwners)
    } else {
      const dropped = item(),
        pile = ownership.inventoryOwnerView(dropped?.parent)
      assert.equal(dropped?.destroyed, false)
      assert.equal(dropped.entity.base.prototype, 6049)
      assert.equal(pile.entity.base.prototype, 3043)
      assert.ok(pile.entries.some((row: { id: string }) => row.id === itemId))
      const pileId = pile.entity.sourcePath
      const remainsInPile = () =>
        ownership.inventoryOwnerRecord(pileId)?.component.inventory.some((row: { id: string }) => row.id === itemId) ??
        false
      const daggerFirst = setting('DECAY_FIRST') === '1'
      if (daggerFirst) {
        const deadline = events()[0]?.dueMs as number
        // Use the native scheduler to stagger this dagger one millisecond
        // ahead of its siblings, so its own callback removes it from the pile.
        const tx = server.scripts.engine.prepareDraft(
          (draft: import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) => {
            const delay = deadline - draft.gameClockMs() - 1
            assert.ok(delay > 0)
            assert.ok(server.itemDecay.schedule(itemId, delay, draft))
          },
          { scriptId: 'engine:replay-dagger-first-decay', line: 0 },
        )
        tx.commit()
        tx.flushEffects()
        assert.deepEqual(tx.publicationErrors, [])
        assert.equal(events()[0]?.dueMs, deadline - 1)
      }
      const advanceUntil = async (deadline: number) => {
        assert.ok(deadline > server.scripts.clockMs)
        while (server.scripts.clockMs < deadline)
          await server.passGameTimeAsync(Math.min(86400000, deadline - server.scripts.clockMs))
      }
      await server.setPausedAsync({ id: 3, type: 'resume' })
      // Decay of a sibling can dissolve a two-item pile and redrop its last
      // item, giving that survivor a new native item deadline.
      for (let attempt = 0; attempt < 2 && !item()?.destroyed; attempt++) {
        const timers = events()
        assert.equal(timers.length, 1)
        assert.equal(timers[0].event.nativeType, 25)
        const deadline = timers[0].dueMs as number
        deadlines.push(deadline)
        await advanceUntil(deadline - 1)
        assert.equal(item()?.destroyed, false)
        if (attempt === 0) assert.equal(remainsInPile(), true)
        await advanceUntil(deadline)
        assert.equal(remainsInPile(), false)
        if (!item()?.destroyed) {
          assert.equal(item()?.parent, null)
          assert.ok(ownership.groundItems().some((row: { id: string }) => row.id === itemId))
        }
      }
      assertGone()
      if (daggerFirst) {
        assert.equal(deadlines.length, 1)
        const survivors = pile.entries
          .filter((row: { id: string }) => row.id !== itemId)
          .map((row: { id: string }) => row.id)
        assert.ok(survivors.length >= 2)
        assert.deepEqual(
          ownership.inventoryOwnerView(pileId).entries.map((row: { id: string }) => row.id),
          survivors,
        )
      }
      await server.setPausedAsync({ id: 4, type: 'pause' })
      const saved = await server.checkpoint({ id: 5, type: 'save' })
      assert.equal(saved.ok, true, JSON.stringify(server.checkpointFailure))
      const output = setting('DECAY_CHECKPOINT_OUTPUT')
      if (output) fs.copyFileSync(checkpoint, output)
      await load(6)
      assertGone()
    }
    const report = setting('REPORT')
    if (report)
      fs.writeFileSync(
        report,
        JSON.stringify(
          { itemId, deadlines, destroyed: true, fresh: !!before, clockMs: server.scripts.clockMs },
          null,
          2,
        ) + '\n',
      )
  } finally {
    await server.stop()
  }
})
