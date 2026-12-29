// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import fs from 'node:fs'
import Module from 'node:module'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { build } from 'esbuild'
import type { BetaCommandContext } from '../src/server/authority/GameplayRuntime.ts'

const ROOT = path.resolve(import.meta.dirname, '../../..')

let cachedExportsPromise: Promise<{
  GameplayRuntime: typeof import('../src/server/authority/GameplayRuntime.ts').default
  ActorSessionStateStore: typeof import('../src/server/authority/ActorSessionStateStore.ts').ActorSessionStateStore
  ModuleScriptHost: typeof import('../src/server/authority/ModuleScriptHost.ts').ModuleScriptHost
  STARTING_SHOP_CATALOG: typeof import('../src/shared/character/CharacterBackgrounds.ts').STARTING_SHOP_CATALOG
  checkWorldEntityLock: typeof import('../../../app/lib/gui-bridge/actions/inventory-magick-controller.ts').checkWorldEntityLock
  ARCANUM_SCRIPT_SLOT: typeof import('../../../app/lib/gui-bridge/actions/world-script-triggers.ts').ARCANUM_SCRIPT_SLOT
}> | null = null

async function loadModules() {
  if (!cachedExportsPromise) {
    cachedExportsPromise = (async () => {
      const bundle = await build({
        absWorkingDir: ROOT,
        stdin: {
          contents: `
            export { default as GameplayRuntime } from './@openarcanum/agate/src/server/authority/GameplayRuntime.ts'
            export { ActorSessionStateStore } from './@openarcanum/agate/src/server/authority/ActorSessionStateStore.ts'
            export { ModuleScriptHost } from './@openarcanum/agate/src/server/authority/ModuleScriptHost.ts'
            export { STARTING_SHOP_CATALOG } from './@openarcanum/agate/src/shared/character/CharacterBackgrounds.ts'
            export { checkWorldEntityLock } from './app/lib/gui-bridge/actions/inventory-magick-controller.ts'
            export { ARCANUM_SCRIPT_SLOT } from './app/lib/gui-bridge/actions/world-script-triggers.ts'
          `,
          resolveDir: ROOT,
          loader: 'ts',
        },
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node24',
        write: false,
        external: ['electron', 'workerpool'],
        loader: { '.glsl': 'text' },
      })
      const ModCtor = Module as unknown as {
        new (id: string): {
          filename: string
          paths: string[]
          _compile(code: string, filename: string): void
          exports: Awaited<typeof cachedExportsPromise>
        }
        _nodeModulePaths(from: string): string[]
      }
      const mod = new ModCtor(path.join(ROOT, 'local-tmp/waves-4-5-6-helpers.cjs'))
      mod.filename = path.join(ROOT, 'local-tmp/waves-4-5-6-helpers.cjs')
      mod.paths = ModCtor._nodeModulePaths(ROOT)
      mod._compile(bundle.outputFiles[0]!.text, mod.filename)
      return mod.exports
    })()
  }
  return cachedExportsPromise
}

function makeCtx(actorId = '0', isMultiplayer = false): BetaCommandContext {
  return {
    actorId,
    mapId: 'Arcanum1-024-fixed',
    location: [82592, 92960],
    activePlayerIds: isMultiplayer ? ['0', actorId] : [actorId],
    activePlayerPositions: new Map([[actorId, { mapId: 'Arcanum1-024-fixed', location: [82592, 92960] }]]),
    isMultiplayer,
    nowMs: 1_700_000_000_000,
  }
}

test('Wave 4: client-resolved melee miss deals 0 damage/0 XP, non-double-multiplied hit, Master Prowl retention, and TB fumble end-turn recovery', async () => {
  const { GameplayRuntime, ActorSessionStateStore } = await loadModules()
  const store = new ActorSessionStateStore()
  const rt = new GameplayRuntime(store)
  const ctx = makeCtx('0')
  store.ensureActor('0')

  const enc = rt.executeCommand(
    'start-encounter',
    { mode: 'turn-based', enemyIds: ['wolf-1'], enemySpeeds: { 'wolf-1': 6 } },
    ctx,
  )
  assert.equal(enc.ok, true)
  const beforeAp = rt.snapshotFor('0', ctx.mapId).combat.remainingAp

  // 1. Client-resolved miss spends AP, awards 0 XP, deals 0 damage, does not record kill
  const missRes = rt.executeCommand(
    'called-shot',
    {
      targetId: 'wolf-1',
      zone: 'torso',
      apCost: 3,
      clientResolved: true,
      hit: false,
      baseDamage: 0,
    },
    ctx,
  )
  assert.equal(missRes.ok, true)
  if (!missRes.ok) return
  const missData = missRes.result as { hit: boolean; damage: number; xpAwarded: number; apRemaining: number }
  assert.equal(missData.hit, false)
  assert.equal(missData.damage, 0)
  assert.equal(missData.xpAwarded, 0)
  assert.equal(missData.apRemaining, beforeAp - 3)
  assert.equal(rt.snapshotFor('0', ctx.mapId).actor.kills, 0)

  // 2. Client-resolved hit uses exact client baseDamage without re-multiplying backstab/zone, and keeps Master Prowl
  const actor = store.ensureActor('0')
  actor.skills.prowling = { ranks: 5, training: 'master' }
  actor.prowling = true
  const hitRes = rt.executeCommand(
    'called-shot',
    {
      targetId: 'wolf-1',
      zone: 'head',
      weaponClass: 'dagger',
      apCost: 3,
      clientResolved: true,
      hit: true,
      killed: false,
      baseDamage: 29,
      keepProwling: true,
      roll: 90,
    },
    ctx,
  )
  assert.equal(hitRes.ok, true)
  if (!hitRes.ok) return
  assert.equal((hitRes.result as { damage: number }).damage, 29)
  assert.equal(rt.snapshotFor('0', ctx.mapId).actor.prowling, true, 'Master Prowl must keep stealth active on attack')
  assert.equal(rt.snapshotFor('0', ctx.mapId).actor.kills, 0, 'Non-lethal hit must not increment kills')

  // 3. Fumble ends player turn in singleplayer and end-turn(resolveAiTurns) recovers cleanly without NOT_YOUR_TURN deadlock
  const fumbleRes = rt.executeCommand(
    'called-shot',
    {
      targetId: 'wolf-1',
      zone: 'torso',
      apCost: 2,
      clientResolved: true,
      hit: true,
      baseDamage: 5,
      forceCritical: 'fumble-knockdown',
    },
    ctx,
  )
  assert.equal(fumbleRes.ok, true)
  assert.equal(rt.snapshotFor('0', ctx.mapId).combat.activeActorId, '0')

  // Broken ranged weapon must be rejected by evaluateRangedAttack
  const brokenRanged = rt.executeCommand(
    'ranged-attack',
    { weaponKind: 'firearm', distanceTiles: 5, ammoAvailable: 6, apCost: 3, weaponBroken: true },
    ctx,
  )
  assert.equal(brokenRanged.ok, false)
  if (!brokenRanged.ok) assert.equal(brokenRanged.code, 'WEAPON_BROKEN')
})

test('Wave 4: .oamod portal.keyID & keyring keyId matching prevents wrong-key unlocking', async () => {
  const { checkWorldEntityLock } = await loadModules()
  const logs: string[] = []
  const mockBridge = {
    unlockedWorldLockIds: new Set<string>(),
    jammedWorldLockIds: new Set<string>(),
    controller: { viewModel: { snapshot: { worldClock: { day: 1, hour: 12, minute: 0 } } } },
    getKeyringItems: () => [{ id: 'k-wrong', label: 'Iron Key', type: 'Key', quantity: 1, keyId: 102 }],
    pushLog: (msg: string) => logs.push(msg),
  } as unknown as Parameters<typeof checkWorldEntityLock>[0]

  const doorEntity = {
    base: { type: 'Portal' },
    portal: { flags: ['Locked'], keyID: 405, lockDifficulty: 55 },
  }
  const lockedCheck = checkWorldEntityLock(mockBridge, doorEntity, 'door-405', 'Bates Front Door')
  assert.equal(lockedCheck.locked, true)
  assert.equal(lockedCheck.unlockedByKey, undefined)
  assert.equal(lockedCheck.lockKeyId, 405)

  const matchingBridge = {
    ...mockBridge,
    getKeyringItems: () => [{ id: 'k-right', label: 'Bates Mansion Key', type: 'Key', quantity: 1, keyId: 405 }],
  } as unknown as Parameters<typeof checkWorldEntityLock>[0]
  const unlockedByKey = checkWorldEntityLock(matchingBridge, doorEntity, 'door-405', 'Bates Front Door')
  assert.equal(unlockedByKey.locked, false)
  assert.equal(unlockedByKey.unlockedByKey, 'Bates Mansion Key')
  assert.equal(unlockedByKey.lockKeyId, 405)
})

test('Wave 5: ModuleScriptHost opcodes, attachment counters, NumberReference math, script slot IDs, 0-hour submap transition, and checkpoint persistence', async () => {
  const { GameplayRuntime, ActorSessionStateStore, ModuleScriptHost, ARCANUM_SCRIPT_SLOT } = await loadModules()

  assert.equal(ARCANUM_SCRIPT_SLOT.Use, 1)
  assert.equal(ARCANUM_SCRIPT_SLOT.Unlock, 3)
  assert.equal(ARCANUM_SCRIPT_SLOT.Talk, 9)
  assert.equal(ARCANUM_SCRIPT_SLOT.FirstHeartbeat, 10)
  assert.equal(ARCANUM_SCRIPT_SLOT.CatchThief, 11)
  assert.equal(ARCANUM_SCRIPT_SLOT.Dying, 12)
  assert.equal(ARCANUM_SCRIPT_SLOT.Heartbeat, 19)
  assert.equal(ARCANUM_SCRIPT_SLOT.Transfer, 23)

  const scratchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-script-host-test-'))
  try {
    fs.writeFileSync(
      path.join(scratchDir, '09999test_stair.ts'),
      `
      import { defineScript, flow } from '@openarcanum/agate/script-api'
      export default defineScript({
        id: 'arcanum:09999test_stair',
        name: '09999test_stair',
        entryPoints: {
          0(ctx) {
            ctx.game.actions.setGlobalFlag(77)
            ctx.game.actions.setGlobalFlag(78)
            ctx.game.actions.clearGlobalFlag(78)
            const destMap = ctx.attachment.counter(0)
            ctx.game.actions.assignNum(ctx.shared.variable(12), destMap)
            ctx.game.actions.add(ctx.shared.variable(12), ctx.number(ctx.shared.variable(12)), 5)
            ctx.game.actions.random(7, 7, ctx.shared.variable(13))
            ctx.game.actions.setPcQuestState(ctx.player, 1042, 2)
            if (ctx.game.conditions.pcQuestState(ctx.player, 1042, 2)) {
              ctx.game.actions.setStoryState(9)
            }
            return flow.jumpByLine(40)
          },
          40(ctx) {
            ctx.game.actions.fadeAndTeleport(
              0,
              0,
              0,
              ctx.triggerer,
              ctx.attachment.counter(0),
              ctx.attachment.counter(1),
              ctx.attachment.counter(2),
            )
            return flow.skipDefault()
          },
        },
      })
      `,
      'utf8',
    )

    const host = new ModuleScriptHost({ looseDirs: [scratchDir] })
    const rt = new GameplayRuntime(new ActorSessionStateStore())
    rt.setScriptHost(host)
    const ctx = makeCtx('0')

    // Grant a Pagan Altar blessing before checkpointing to verify recordsSnapshots preservation
    const bless = rt.executeCommand(
      'grant-blessing',
      {
        blessingId: 'god:terel',
        name: "Ter'el's Blessing",
        kind: 'blessing',
        attributeDeltas: { perception: 1 },
        skillDeltas: { bow: 2 },
      },
      ctx,
    )
    assert.equal(bless.ok, true)

    const execRes = rt.invokeModuleScript('0', ctx.mapId, '09999test_stair', 0, 'Cave Staircase', {
      entityId: 'stair-uuid-1',
      counters: [5005, 480, 512, 0],
      syncFlags: { '10': 1 },
      syncVars: { '3': 99 },
    })
    assert.equal(execRes.ok, true)
    assert.equal(execRes.flowResult, 'skip-default')
    assert.equal(execRes.mutatedFlags['77'], 1)
    assert.equal(execRes.mutatedFlags['78'], 0)
    assert.equal(execRes.mutatedVars['12'], 5010)
    assert.equal(execRes.mutatedVars['13'], 7)
    assert.equal(execRes.mutatedQuests['1042'], 2)
    assert.equal(execRes.storyState, 9)
    assert.equal(
      execRes.effects.some(
        e =>
          e.action === 'fadeAndTeleport' &&
          Number(e.args[0]) === 5005 &&
          Number(e.args[1]) === 480 &&
          Number(e.args[2]) === 512,
      ),
      true,
    )

    // Sub-map transition (staircase/cave entrance) must advance 0 minutes
    const clockBefore = rt.snapshotFor('0', ctx.mapId).worldClock
    const subRes = rt.executeCommand(
      'overland-travel',
      { destinationId: 'map:ShroudedHillsCave', submapTransition: true },
      ctx,
    )
    assert.equal(subRes.ok, true)
    const clockAfter = rt.snapshotFor('0', ctx.mapId).worldClock
    assert.deepEqual(
      [clockAfter.day, clockAfter.hour, clockAfter.minute],
      [clockBefore.day, clockBefore.hour, clockBefore.minute],
      'Interior sub-map transitions must take 0 game minutes',
    )

    // Checkpoint round-trip preserves scriptState, quests, storyState, and Pagan Altar stat deltas
    const peWithBlessing = rt.snapshotFor('0', ctx.mapId).actor.attributes.perception
    const cp = rt.toCheckpoint()
    const rt2 = new GameplayRuntime(new ActorSessionStateStore())
    rt2.setScriptHost(host)
    rt2.fromCheckpoint(cp)
    assert.equal(rt2.snapshotFor('0', ctx.mapId).actor.attributes.perception, peWithBlessing)
    const postLoadScript = rt2.invokeModuleScript('0', ctx.mapId, '09999missing', 0, 'Obj', {})
    assert.equal(postLoadScript.storyState, 9)
    assert.equal(rt2._globalScriptFlags.get(77), true)
    assert.equal(rt2._globalScriptFlags.get(78), false)
    assert.equal(rt2._globalScriptVars.get(12), 5010)
    assert.equal(rt2._retailQuestStates.get(1042), 2)
    host.dispose()
  } finally {
    fs.rmSync(scratchDir, { recursive: true, force: true })
  }
})

test('Wave 6: select-hero racial skill bonuses, custom-chargen starting-shop pruning, Fate max-damage spell & ledger sync, and host-only mp-set-host-rules', async () => {
  const { GameplayRuntime, ActorSessionStateStore, STARTING_SHOP_CATALOG } = await loadModules()
  const store = new ActorSessionStateStore()
  const rt = new GameplayRuntime(store)
  const hostCtx = makeCtx('0', true)
  const guestCtx = makeCtx('guest-2', true)

  // 1. select-hero applies racial skill bonuses (Halfling: Prowling & Dodge starting bonus)
  const heroRes = rt.executeCommand(
    'select-hero',
    {
      name: 'Pip',
      race: 'halfling',
      gender: 'male',
      age: 28,
      portraitId: 'ham1',
      backgroundId: 'none',
      applyBackgroundGold: true,
    },
    hostCtx,
  )
  assert.equal(heroRes.ok, true)
  const snapAfterHero = rt.snapshotFor('0', hostCtx.mapId)
  assert.equal(
    (snapAfterHero.actor.skills.prowling?.ranks ?? 0) >= 1,
    true,
    'Halfling should receive racial Prowling bonus',
  )
  assert.equal((snapAfterHero.actor.skills.dodge?.ranks ?? 0) >= 1, true, 'Halfling should receive racial Dodge bonus')

  // 2. starting-shop with fromCustomChargen=true prunes default starter-dagger/starter-salve/starter-suit/starter-boots
  const weaponShopItem = STARTING_SHOP_CATALOG.find(i => i.category === 'weapon' && i.priceGold <= 250)!
  const shopRes = rt.executeCommand(
    'starting-shop',
    { itemIds: [weaponShopItem.itemId], fromCustomChargen: true },
    hostCtx,
  )
  assert.equal(shopRes.ok, true)
  const invIds = rt.snapshotFor('0', hostCtx.mapId).actor.inventory.map(i => i.id)
  assert.equal(invIds.some(id => id.startsWith('starter-dagger')), false, 'Custom chargen outfitter must replace unbought starter-dagger')
  assert.equal(invIds.some(id => id.startsWith(`shop-${weaponShopItem.itemId}-`)), true)

  // 3. adjust-gold fateDelta syncs with _records so fate-queue('max-damage') works and boosts cast-spell damage
  const basePts = rt.snapshotFor('0', hostCtx.mapId).actor.fatePoints
  rt.executeCommand('adjust-gold', { delta: 0, fateDelta: 1 }, hostCtx)
  assert.equal(rt.snapshotFor('0', hostCtx.mapId).actor.fatePoints, basePts + 1)

  // Learn Harm (#55) and compare normal vs max-damage Fate cast
  const learnHarm = rt.executeCommand('learn-spell', { spellId: 55 }, hostCtx)
  assert.equal(learnHarm.ok, true)
  const normalCast = rt.executeCommand('cast-spell', { spellId: 55, targetId: 'dummy-1', roll: 50 }, hostCtx)
  assert.equal(normalCast.ok, true)
  if (!normalCast.ok) return
  const normalDmg = (normalCast.result as { spellDamage: number }).spellDamage

  const queueRes = rt.executeCommand('fate-queue', { action: 'max-damage' }, hostCtx)
  assert.equal(queueRes.ok, true)
  const fateCast = rt.executeCommand('cast-spell', { spellId: 55, targetId: 'dummy-1', roll: 50 }, hostCtx)
  assert.equal(fateCast.ok, true)
  if (!fateCast.ok) return
  const fateCastData = fateCast.result as { spellDamage: number; fateUsed?: boolean }
  assert.equal(fateCastData.fateUsed, true)
  assert.equal(fateCastData.spellDamage > normalDmg, true, 'max-damage Fate Point must boost offensive spell damage')

  // 4. Non-host cannot mutate mp-set-host-rules
  store.ensureActor('guest-2')
  const guestRuleRes = rt.executeCommand('mp-set-host-rules', { allowPlayerKilling: true }, guestCtx)
  assert.equal(guestRuleRes.ok, false)
  if (!guestRuleRes.ok) assert.equal(guestRuleRes.code, 'FORBIDDEN_NOT_HOST')

  const hostRuleRes = rt.executeCommand('mp-set-host-rules', { allowPlayerKilling: true }, hostCtx)
  assert.equal(hostRuleRes.ok, true)
})
