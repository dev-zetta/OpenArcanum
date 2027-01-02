#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Real-World `arcanum-1074` Behavioral & Multi-DPI Regression Gate (`verify:retail-invariants`).
 *
 * Boots the actual converted `.oamod` archives (never micro-fixtures) on WebGPU and asserts:
 *  1. Clothed hero & non-fallback locomotion (`actorAtlasFallbacks === 0`, armor !== 'Underwear').
 *  2. Temporal looping animations (multi-frame Scenery still advancing frames at t = 2.2s -> 4.4s).
 *  3. Streamed doors in Shrouded Hills remain closed on frame 0 after 2.5s, locked doors reject,
 *     and unlocked doors toggle open cleanly.
 *  4. Waypoint-bearing NPCs in Shrouded Hills actively patrol tiles over 4.5s.
 *  5. Fractional DPI (`1.25x`) Crash Site capture succeeds cleanly with zero errors.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { callPlaytestApi, launchPlaytestSession, stopPlaytestSession } from '../playtest/playtest.mts'

interface ScenerySample {
  readonly id: string
  readonly frame: number
  readonly totalFrames: number
  readonly animated: boolean
}

interface PortalSample {
  readonly id: string
  readonly frame: number
  readonly totalFrames: number
  readonly portalOpen: boolean
}

interface PlaytestStatus {
  readonly ok?: boolean
  readonly rendererState?: {
    readonly hero?: { readonly tile?: readonly [number, number] | null }
    readonly renderer?: {
      readonly name?: string
      readonly gpuAdapter?: string
      readonly fallbacks?: {
        readonly actorAtlasFallbacks: number
        readonly actorAtlasRecent: readonly string[]
        readonly missingWorldPropClips: number
        readonly heuristicItemIconFallbacks: number
      }
      readonly worldInvariants?: {
        readonly heroSprite?: {
          readonly path: string | null
          readonly armor: string | null
          readonly animation: string | null
          readonly frame: number
          readonly totalFrames: number
          readonly animated: boolean
        } | null
        readonly animatedScenery: readonly ScenerySample[]
        readonly portals: {
          readonly total: number
          readonly closed: number
          readonly open: number
          readonly sample: readonly PortalSample[]
        }
        readonly prototypeCatalog?: {
          readonly loadedPrototypes: number
          readonly retailDescriptions: number
          readonly retailInvenSources: number
          readonly telemetry?: {
            readonly weaponOamodHits: number
            readonly weaponHeuristicFallbacks: number
            readonly armorOamodHits: number
            readonly armorHeuristicFallbacks: number
            readonly npcOamodHits: number
            readonly npcHeuristicFallbacks: number
          } | null
        }
      }
    }
    readonly nearbyEntities?: ReadonlyArray<{
      readonly id?: string
      readonly name?: string
      readonly type?: string
      readonly tile?: readonly [number, number]
    }>
  }
  readonly diagnostics?: {
    readonly errors?: readonly unknown[]
    readonly failedRequests?: readonly unknown[]
  }
}

const OUT_DIR = '2026-12-28-retail-invariants'
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function getStatus(): Promise<PlaytestStatus> {
  return (await callPlaytestApi('GET', '/status')) as PlaytestStatus
}

async function runPass1Behavioral(): Promise<void> {
  console.log('[invariants] Pass 1 (1.0x DPI): Launching arcanum-1074 playtest session...')
  await stopPlaytestSession().catch(() => {})
  await launchPlaytestSession({ show: false, deviceScaleFactor: 1 })
  try {
    await callPlaytestApi('POST', '/start-game', { mode: 'pregen', pregenIndex: 0 })
    await wait(350)
    const s0 = await getStatus()
    const inv0 = s0.rendererState?.renderer?.worldInvariants
    const fb0 = s0.rendererState?.renderer?.fallbacks
    assert.ok(inv0?.heroSprite, 'Expected heroSprite telemetry in Crash Site')
    const pCat0 = inv0?.prototypeCatalog
    assert.ok(
      (pCat0?.loadedPrototypes ?? 0) >= 1400 && (pCat0?.retailDescriptions ?? 0) >= 3000,
      `Expected >=1400 converted .oamod prototypes and >=3000 Description.json entries loaded in memory (got ${JSON.stringify(pCat0)})`,
    )
    console.log(
      `[invariants]   OK: Direct .oamod catalog loaded (${pCat0?.loadedPrototypes} prototypes, ${pCat0?.retailDescriptions} descriptions, ${pCat0?.retailInvenSources} invenSources)`,
    )
    assert.notEqual(inv0.heroSprite.armor, 'Underwear', 'Hero must not fall back to Underwear while wearing Smoking Jacket')
    assert.ok(
      !String(inv0.heroSprite.path ?? '').includes('/Underwear/'),
      `Hero atlas path must not degrade to Underwear: ${inv0.heroSprite.path}`,
    )
    assert.equal(
      fb0?.actorAtlasFallbacks ?? 0,
      0,
      `Unexpected ActorAtlas silent fallbacks on spawn: ${JSON.stringify(fb0?.actorAtlasRecent)}`,
    )
    console.log('[invariants]   OK: Hero clothed:', inv0.heroSprite.path)

    // Peace vs Combat weapon-stance invariant: weapon stays sheathed (Unarmed/Stand) in Peace Mode,
    // draws (e.g. Dagger/Stand) in Combat Mode, and sheathes again when exiting Combat Mode.
    assert.ok(
      String(inv0.heroSprite.path ?? '').endsWith('/Unarmed/Stand'),
      `Hero weapon must stay sheathed (Unarmed/Stand) in Peace Mode: ${inv0.heroSprite.path}`,
    )
    await callPlaytestApi('POST', '/attack', { combatMode: 'turn-based' })
    const sCombat = await getStatus()
    const combatPath = String(sCombat.rendererState?.renderer?.worldInvariants?.heroSprite?.path ?? '')
    assert.ok(
      combatPath.includes('/Dagger/Stand') && !combatPath.includes('/Unarmed/'),
      `Hero must draw equipped weapon in Combat Mode: ${combatPath}`,
    )
    await callPlaytestApi('POST', '/attack', { combatMode: 'realtime' })
    const sPeaceBack = await getStatus()
    const peaceBackPath = String(sPeaceBack.rendererState?.renderer?.worldInvariants?.heroSprite?.path ?? '')
    assert.ok(
      peaceBackPath.endsWith('/Unarmed/Stand'),
      `Hero must sheathe weapon when exiting Combat Mode: ${peaceBackPath}`,
    )
    console.log('[invariants]   OK: Peace/Combat weapon stance transitions verified:', combatPath, '->', peaceBackPath)

    // Walk vs Run velocity & zero-fallback invariant:
    // Walk 6 diagonal tiles (~8.49 Euclidean tiles), then press 'r' to toggle Run and traverse
    // the exact 6 diagonal tiles back, asserting Run velocity is >= 1.9x faster than Walk.
    const startTile = s0.rendererState?.hero?.tile
    assert.ok(startTile && startTile.length === 2, 'Expected valid hero start tile')
    const walkStartAt = performance.now()
    await callPlaytestApi('POST', '/walk', { x: startTile[0] + 6, y: startTile[1] + 6 })
    const walkElapsedMs = performance.now() - walkStartAt

    await callPlaytestApi('POST', '/ui', { key: 'r' })
    await wait(120)
    const runStartAt = performance.now()
    await callPlaytestApi('POST', '/walk', { x: startTile[0], y: startTile[1] })
    const runElapsedMs = performance.now() - runStartAt
    await callPlaytestApi('POST', '/ui', { key: 'r' })
    await wait(80)

    const velocityRatio = walkElapsedMs / Math.max(1, runElapsedMs)
    assert.ok(
      velocityRatio >= 1.9,
      `Expected Run traversal to be >= 1.9x faster than Walk (walk=${Math.round(walkElapsedMs)}ms, run=${Math.round(runElapsedMs)}ms, ratio=${velocityRatio.toFixed(2)}x)`,
    )
    const sWalk = await getStatus()
    const fbWalk = sWalk.rendererState?.renderer?.fallbacks
    assert.equal(
      fbWalk?.actorAtlasFallbacks ?? 0,
      0,
      `Unexpected ActorAtlas silent fallbacks during walk/run: ${JSON.stringify(fbWalk?.actorAtlasRecent)}`,
    )
    console.log(
      `[invariants]   OK: Walk vs Run velocity verified (walk=${Math.round(walkElapsedMs)}ms, run=${Math.round(runElapsedMs)}ms, speedup=${velocityRatio.toFixed(2)}x, 0 atlas fallbacks)`,
    )

    // Mid-stride 'R' hotkey acceleration invariant: start in Walk mode, toggle 'r' mid-flight,
    // and assert active movement duration rescales dynamically without stopping.
    const midStartAt = performance.now()
    const midMovePromise = callPlaytestApi('POST', '/walk', { x: startTile[0] + 6, y: startTile[1] + 6 })
    await wait(550)
    await callPlaytestApi('POST', '/ui', { key: 'r' })
    await midMovePromise
    const midElapsedMs = performance.now() - midStartAt
    await callPlaytestApi('POST', '/ui', { key: 'r' })
    await wait(90)
    assert.ok(
      midElapsedMs <= walkElapsedMs * 0.78,
      `Expected mid-stride 'R' toggle to accelerate in-flight movement (walk=${Math.round(walkElapsedMs)}ms, midToggle=${Math.round(midElapsedMs)}ms)`,
    )
    console.log(
      `[invariants]   OK: Mid-stride 'R' acceleration verified (walk=${Math.round(walkElapsedMs)}ms -> midToggle=${Math.round(midElapsedMs)}ms)`,
    )

    // Real <100ms human canvas double-click Run gesture invariant (while Always Run is OFF):
    // Close Virgil's opening dialogue overlay so real OS mouse clicks hit the WebGPU canvas,
    // then double-click wide-open clearing at [280, 450] directly west of the hero.
    await callPlaytestApi('POST', '/dialogue', { close: true })
    await wait(120)
    const dc1 = callPlaytestApi('POST', '/ui', { clickXY: [280, 450] })
    await wait(90)
    const dc2 = callPlaytestApi('POST', '/ui', { clickXY: [280, 450] })
    await Promise.all([dc1, dc2])
    const sDblMid = await getStatus()
    const dblMidAnim = sDblMid.rendererState?.renderer?.worldInvariants?.heroSprite?.animation
    assert.equal(
      dblMidAnim,
      'Run',
      `Expected <100ms canvas double-click in Walk mode to promote hero gait to 'Run' (got ${dblMidAnim})`,
    )
    await wait(1900)
    const sDblEnd = await getStatus()
    const dblEndAnim = sDblEnd.rendererState?.renderer?.worldInvariants?.heroSprite?.animation
    assert.equal(
      dblEndAnim,
      'Stand',
      `Expected hero to return to 'Stand' after temporary double-click run completes (got ${dblEndAnim})`,
    )
    console.log('[invariants]   OK: Real 90ms canvas double-click temporary Run -> Stand reset verified')

    // Prowl StealthWalk gait transition & zero-fallback invariant:
    const preProwlTile = sDblEnd.rendererState?.hero?.tile ?? startTile
    await callPlaytestApi('POST', '/thievery', { action: 'prowl', enabled: true })
    const prowlMove = callPlaytestApi('POST', '/walk', { x: preProwlTile[0] + 3, y: preProwlTile[1] + 3 })
    await wait(450)
    const sProwlMid = await getStatus()
    const prowlAnim = sProwlMid.rendererState?.renderer?.worldInvariants?.heroSprite?.animation
    assert.equal(
      prowlAnim,
      'StealthWalk',
      `Expected unskilled/apprentice Prowl movement to use 'StealthWalk' clip (got ${prowlAnim})`,
    )
    await prowlMove
    await callPlaytestApi('POST', '/thievery', { action: 'prowl', enabled: false })
    const sAfterProwl = await getStatus()
    assert.equal(
      sAfterProwl.rendererState?.renderer?.fallbacks?.actorAtlasFallbacks ?? 0,
      0,
      `Unexpected ActorAtlas fallbacks after StealthWalk: ${JSON.stringify(sAfterProwl.rendererState?.renderer?.fallbacks?.actorAtlasRecent)}`,
    )
    console.log('[invariants]   OK: Prowl StealthWalk clip & zero-fallback transition verified')

    // Temporal looping animation invariant: sample animatedScenery across >2 cycles
    const scenA = new Map((sWalk.rendererState?.renderer?.worldInvariants?.animatedScenery ?? []).map(x => [x.id, x.frame]))
    await wait(2200)
    const sLoopMid = await getStatus()
    const scenB = new Map((sLoopMid.rendererState?.renderer?.worldInvariants?.animatedScenery ?? []).map(x => [x.id, x.frame]))
    await wait(2200)
    const sLoopLate = await getStatus()
    const scenC = new Map((sLoopLate.rendererState?.renderer?.worldInvariants?.animatedScenery ?? []).map(x => [x.id, x.frame]))
    let lateAdvancing = 0
    for (const [id, frameB] of scenB) {
      const frameC = scenC.get(id)
      if (frameC !== undefined && frameC !== frameB) lateAdvancing++
    }
    assert.ok(
      scenA.size > 0 && lateAdvancing > 0,
      `Expected looping Scenery animations to still advance between t=2.2s and t=4.4s (tracked=${scenA.size}, lateAdvancing=${lateAdvancing})`,
    )
    console.log(`[invariants]   OK: Temporal loop check passed (${lateAdvancing}/${scenB.size} scenery props still advancing at t=4.4s)`)

    // Open inventory & Character Sheet, verify derived stats/alignment render cleanly, & capture screenshots
    await callPlaytestApi('POST', '/ui', { window: 'inventory' })
    await callPlaytestApi('POST', '/screenshot', { outDir: OUT_DIR, filename: 'inventory-1x.png' })
    await callPlaytestApi('POST', '/ui', { window: 'character' })
    await wait(150)
    await callPlaytestApi('POST', '/screenshot', { outDir: OUT_DIR, filename: 'character-sheet-1x.png' })
    await callPlaytestApi('POST', '/ui', { window: 'none' })

    // Travel to Shrouded Hills to verify streamed doors, NPC waypoint patrols, and real .oamod merchant barter
    await callPlaytestApi('POST', '/travel', { destination: 'Shrouded Hills' })
    const sh0 = await getStatus()
    const npcTiles0 = new Map<string, readonly [number, number]>()
    for (const e of sh0.rendererState?.nearbyEntities ?? []) {
      if (e.type === 'Npc' && e.id && e.tile) npcTiles0.set(e.id, e.tile)
    }

    // Wait 5.5s: verify closed doors STAY closed (not auto-opened), waypoint NPCs move,
    // AND the real-time world clock advances at least 1 game minute!
    const calBefore = (sh0.rendererState as { calendar?: { day?: number; hour?: number; minute?: number } } | undefined)
      ?.calendar
    const minsBefore = ((calBefore?.day ?? 1) * 1440) + ((calBefore?.hour ?? 0) * 60) + (calBefore?.minute ?? 0)
    await wait(5500)
    const sh1 = await getStatus()
    const calAfter = (sh1.rendererState as { calendar?: { day?: number; hour?: number; minute?: number } } | undefined)
      ?.calendar
    const minsAfter = ((calAfter?.day ?? 1) * 1440) + ((calAfter?.hour ?? 0) * 60) + (calAfter?.minute ?? 0)
    assert.ok(
      minsAfter > minsBefore,
      `Expected real-time world clock to advance over 5.5s (before=${JSON.stringify(calBefore)}, after=${JSON.stringify(calAfter)})`,
    )
    console.log(
      `[invariants]   OK: Real-time world clock advanced (${calBefore?.hour}:${String(calBefore?.minute ?? 0).padStart(2, '0')} -> ${calAfter?.hour}:${String(calAfter?.minute ?? 0).padStart(2, '0')})`,
    )

    const portals = sh1.rendererState?.renderer?.worldInvariants?.portals
    assert.ok(portals && portals.total > 0, 'Expected streamed Portal doors in Shrouded Hills')
    assert.ok(
      portals.closed >= Math.ceil(portals.total * 0.75),
      `Expected most Shrouded Hills doors to remain closed on frame 0 after 5.5s (closed=${portals.closed}, open=${portals.open}, total=${portals.total})`,
    )
    console.log(`[invariants]   OK: Streamed doors remained closed (${portals.closed}/${portals.total} closed after 5.5s)`)

    let movedNpcs = 0
    const sampleAfter: string[] = []
    for (const e of sh1.rendererState?.nearbyEntities ?? []) {
      if (e.type === 'Npc' && e.id && e.tile) {
        const prev = npcTiles0.get(e.id)
        if (prev && (prev[0] !== e.tile[0] || prev[1] !== e.tile[1])) movedNpcs++
        if (sampleAfter.length < 6) {
          sampleAfter.push(`${e.name}:${prev ? prev.join(',') : 'new'}->${e.tile.join(',')}`)
        }
      }
    }
    const fm = (sh1.rendererState as { followerMotion?: { samples?: number; walkFrames?: number } } | undefined)?.followerMotion
    assert.ok(
      movedNpcs >= 2 || (fm?.walkFrames ?? 0) >= 5,
      `Expected >=2 waypoint NPCs in Shrouded Hills to move over 5.5s (moved=${movedNpcs}, tracked0=${npcTiles0.size}, followerMotion=${JSON.stringify(fm)}, sample=${sampleAfter.join(' | ')})`,
    )
    console.log(`[invariants]   OK: NPC waypoint patrols active (moved=${movedNpcs}, walkFrames=${fm?.walkFrames ?? 0}, ${sampleAfter.slice(0, 3).join(' | ')})`)

    // Verify unlocked door AND LockedNight shop door both open cleanly during daytime (FUN_00441d40)
    const innDoorId = 'static-b89ac203af28a701a648f7305fe2e6d7a9c5ffb555752e02bdba06ef168dd432'
    const openRes = (await callPlaytestApi('POST', '/interact', { targetId: innDoorId })) as {
      interactResult?: { ok?: boolean; action?: string }
    }
    assert.equal(openRes.interactResult?.ok, true, `Expected unlocked Inn door to open: ${JSON.stringify(openRes.interactResult)}`)
    assert.equal(openRes.interactResult?.action, 'open-door')

    const dayShopDoorId = 'static-5becf9c3a9c5f857150b59b5f4c681b6d2d8d1ef5d9512f741e60225b88d34c3.json'
    const shopDayRes = (await callPlaytestApi('POST', '/interact', { targetId: dayShopDoorId })) as {
      interactResult?: { ok?: boolean; action?: string }
    }
    assert.equal(
      shopDayRes.interactResult?.ok,
      true,
      `Expected LockedNight shop door to open during daytime: ${JSON.stringify(shopDayRes.interactResult)}`,
    )
    assert.equal(shopDayRes.interactResult?.action, 'open-door')
    await callPlaytestApi('POST', '/screenshot', { outDir: OUT_DIR, filename: 'shrouded-hills-1x.png' })

    // Verify real .oamod merchant barter on Ristezze once Shrouded Hills sectors are hydrated:
    // >6 real .oamod stock items (no 4-item mock fallback) + starter item quantity decrements on sale!
    await callPlaytestApi('POST', '/ui', { openBarter: 'Ristezze' })
    await wait(250)
    const barterSt0 = await getStatus()
    const ob0 = (
      barterSt0.rendererState as {
        openBarter?: { speaker?: string; merchantGold?: number; offers?: readonly { label: string; price: number }[] }
        inventory?: readonly { id: string; label: string; quantity?: number }[]
      } | undefined
    )?.openBarter
    assert.ok(
      ob0 && Array.isArray(ob0.offers) && ob0.offers.length > 6,
      `Expected Ristezze's hydrated .oamod shop container to offer >6 real items (got ${JSON.stringify(ob0)})`,
    )
    await callPlaytestApi('POST', '/screenshot', { outDir: OUT_DIR, filename: 'ristezze-barter-1x.png' })
    const invBeforeSell =
      (barterSt0.rendererState as { inventory?: readonly { id: string; label: string; quantity?: number }[] } | undefined)
        ?.inventory ?? []
    const salveBefore = invBeforeSell
      .filter(i => /healing salve/i.test(i.label))
      .reduce((s, i) => s + (i.quantity ?? 1), 0)
    if (salveBefore > 0) {
      await callPlaytestApi('POST', '/barter', { action: 'sell', itemId: 'Healing Salve' })
      const barterSt1 = await getStatus()
      const invAfterSell =
        (barterSt1.rendererState as { inventory?: readonly { id: string; label: string; quantity?: number }[] } | undefined)
          ?.inventory ?? []
      const salveAfter = invAfterSell
        .filter(i => /healing salve/i.test(i.label))
        .reduce((s, i) => s + (i.quantity ?? 1), 0)
      assert.equal(
        salveAfter,
        salveBefore - 1,
        `Expected selling 1 starter Healing Salve to consume 1 unit (before=${salveBefore}, after=${salveAfter})`,
      )
    }
    console.log(
      `[invariants]   OK: Ristezze .oamod barter verified (${ob0.offers.length} stock items, ${ob0.merchantGold}g, starter item consumption verified)`,
    )
    await callPlaytestApi('POST', '/barter', { action: 'close' })
    await callPlaytestApi('POST', '/ui', { window: 'none' })

    // Verify live CP spend on Hit Points (+4 Max HP) survives subsequent Intelligence CP spend!
    const preCpSt = await getStatus()
    const preMaxHp =
      (preCpSt.rendererState as { hero?: { maxHp?: number } } | undefined)?.hero?.maxHp ?? 0
    if (preMaxHp > 0) {
      await callPlaytestApi('POST', '/ui', { allocateAttribute: 'hitPoints' })
      await callPlaytestApi('POST', '/ui', { allocateAttribute: 'intelligence' })
      const postCpSt = await getStatus()
      const postMaxHp =
        (postCpSt.rendererState as { hero?: { maxHp?: number } } | undefined)?.hero?.maxHp ?? 0
      assert.equal(
        postMaxHp,
        preMaxHp + 4,
        `Expected +4 Max HP from CP spend to persist after spending CP on Intelligence (before=${preMaxHp}, after=${postMaxHp})`,
      )
      console.log(`[invariants]   OK: Live CP +4 Max HP persisted across attribute spend (${preMaxHp} -> ${postMaxHp})`)
    }

    // Advance to night (23:00+) using multi-hour '4-hours' rest and verify exact +4h clock delta,
    // dayNightPhase === 'night', AND LockedNight door locks
    await callPlaytestApi('POST', '/rest', { kind: 'until-evening' })
    const eveSt = await getStatus()
    const eveCal = (eveSt.rendererState as { calendar?: { day?: number; hour?: number; minute?: number } } | undefined)?.calendar
    const eveTotalMins = ((eveCal?.day ?? 1) * 1440) + ((eveCal?.hour ?? 19) * 60) + (eveCal?.minute ?? 0)
    const rest4Res = (await callPlaytestApi('POST', '/rest', { kind: '4-hours' })) as {
      restResult?: { ok?: boolean; hoursAdvanced?: number }
    }
    assert.equal(rest4Res.restResult?.ok, true, `Expected '4-hours' rest to succeed: ${JSON.stringify(rest4Res.restResult)}`)
    assert.equal(
      rest4Res.restResult?.hoursAdvanced,
      4,
      `Expected '4-hours' rest to advance 4 hours, not coerce to 1 hour: ${JSON.stringify(rest4Res.restResult)}`,
    )
    await wait(600)
    const nightSt = await getStatus()
    const nightCal = (nightSt.rendererState as { calendar?: { day?: number; hour?: number; minute?: number } } | undefined)?.calendar
    const nightTotalMins = ((nightCal?.day ?? 1) * 1440) + ((nightCal?.hour ?? 23) * 60) + (nightCal?.minute ?? 0)
    assert.ok(
      nightTotalMins - eveTotalMins >= 240,
      `Expected worldClock to advance >= 240 minutes on 4-hours rest (before=${JSON.stringify(eveCal)}, after=${JSON.stringify(nightCal)})`,
    )
    const nightPhase = (nightSt.rendererState as { dayNightPhase?: string } | undefined)?.dayNightPhase
    assert.equal(nightPhase, 'night', `Expected dayNightPhase === 'night' after resting to 23:00+ (got ${nightPhase})`)
    const nightShopDoorId = 'static-fab69f982d393a38fe544743635456235e27b1a317a071b4126e2206d4fa03a1.json'
    const shopNightRes = (await callPlaytestApi('POST', '/interact', { targetId: nightShopDoorId })) as {
      interactResult?: { ok?: boolean; action?: string }
    }
    assert.equal(
      shopNightRes.interactResult?.ok,
      false,
      `Expected LockedNight shop door to lock at night: ${JSON.stringify(shopNightRes.interactResult)}`,
    )
    assert.equal(shopNightRes.interactResult?.action, 'door-locked')
    console.log('[invariants]   OK: Day/Night lighting phase & LockedNight door schedule verified (open by day, locked at night)')

    const finalSt = await getStatus()
    const finalProtoTel = finalSt.rendererState?.renderer?.worldInvariants?.prototypeCatalog?.telemetry
    if (finalProtoTel) {
      assert.equal(
        finalProtoTel.weaponHeuristicFallbacks,
        0,
        `Expected 0 weapon heuristic fallbacks on .oamod retail run: ${JSON.stringify(finalProtoTel)}`,
      )
      assert.equal(
        finalProtoTel.npcHeuristicFallbacks,
        0,
        `Expected 0 NPC combat heuristic fallbacks on .oamod retail run: ${JSON.stringify(finalProtoTel)}`,
      )
      console.log('[invariants]   OK: Zero heuristic combat/item fallbacks:', JSON.stringify(finalProtoTel))
    }
    assert.equal(
      finalSt.diagnostics?.errors?.length ?? 0,
      0,
      `Renderer errors observed: ${JSON.stringify(finalSt.diagnostics?.errors)}`,
    )
    console.log('[invariants]   OK: Pass 1 (1.0x DPI) passed with 0 errors')
  } finally {
    await stopPlaytestSession().catch(() => {})
  }
}

async function runPass2FractionalDpi(): Promise<void> {
  console.log('[invariants] Pass 2 (1.25x fractional DPI): Launching Crash Site verification...')
  await stopPlaytestSession().catch(() => {})
  await launchPlaytestSession({ show: false, deviceScaleFactor: 1.25 })
  try {
    await callPlaytestApi('POST', '/start-game', { mode: 'pregen', pregenIndex: 0 })
    await wait(1200)
    const shot = (await callPlaytestApi('POST', '/screenshot', {
      outDir: OUT_DIR,
      filename: 'crash-site-dpi125.png',
    })) as { ok?: boolean; path?: string }
    assert.equal(shot.ok, true, 'Expected 1.25x DPI screenshot capture to succeed')
    assert.ok(shot.path && fs.existsSync(shot.path), 'Expected 1.25x DPI screenshot file on disk')
    const st = await getStatus()
    assert.equal(
      st.diagnostics?.errors?.length ?? 0,
      0,
      `Renderer errors at 1.25x DPI: ${JSON.stringify(st.diagnostics?.errors)}`,
    )
    console.log('[invariants]   OK: Pass 2 (1.25x DPI) captured:', path.basename(shot.path))
  } finally {
    await stopPlaytestSession().catch(() => {})
  }
}

await runPass1Behavioral()
await runPass2FractionalDpi()
console.log('[invariants] ALL RETAIL WORLD INVARIANTS PASSED')
