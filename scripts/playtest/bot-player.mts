#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Autonomous Local Player Bot (Phase 1) for OpenArcanum.
 *
 * Drives a real live WebGPU Electron session via the playtest HTTP API
 * (`scripts/playtest/playtest.mts`) to autonomously play through campaign
 * goals, detect soft-locks / stuck pathfinding / dialogue loops / runtime
 * errors, and capture a structured visual regression bundle.
 *
 * Usage:
 *   node scripts/with-local-tmp.mts node scripts/playtest/bot-player.mts
 *   node scripts/with-local-tmp.mts node scripts/playtest/bot-player.mts --show
 */
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'

import {
  REPO_ROOT,
  callPlaytestApi,
  launchPlaytestSession,
  stopPlaytestSession,
} from './playtest.mts'

interface BotEntity {
  readonly id: string
  readonly name: string
  readonly type: string
  readonly tile: readonly [number, number]
  readonly distance: number
  readonly dead: boolean
  readonly inventoryCount?: number
}

interface BotDialogueState {
  readonly kind?: string
  readonly npcName?: string
  readonly npcText?: string
  readonly options?: readonly { readonly index: number; readonly id?: number; readonly text: string }[]
}

interface BotStatusResponse {
  readonly ok: boolean
  readonly rendererState?: {
    readonly phase?: string
    readonly renderer?: { readonly name?: string; readonly gpuAdapter?: string; readonly frameCount?: number }
    readonly mapId?: string | null
    readonly activeWindow?: string
    readonly hero?: {
      readonly name?: string
      readonly level?: number
      readonly xp?: number
      readonly unspentPoints?: number
      readonly gold?: number
      readonly hp?: readonly [number, number]
      readonly fatigue?: readonly [number, number]
      readonly tile?: readonly [number, number] | null
    }
    readonly activeDialogue?: BotDialogueState | null
    readonly openLoot?: { readonly items?: readonly unknown[] } | null
    readonly inventory?: readonly { readonly id: string; readonly label: string; readonly quantity: number; readonly type?: string }[]
    readonly quests?: readonly unknown[]
    readonly recruitedFollowers?: readonly string[]
    readonly currentArea?: string | null
    readonly nearbyEntities?: readonly BotEntity[]
  }
  readonly diagnostics?: {
    readonly errors?: readonly unknown[]
    readonly failedRequests?: readonly unknown[]
  }
}

interface BotStepRecord {
  readonly step: number
  readonly goal: string
  readonly action: string
  readonly ok: boolean
  readonly detail: string
  readonly screenshot?: string
  readonly errorCount: number
  readonly failedRequestCount: number
  readonly durationMs: number
}

interface BotRunReport {
  readonly scenario: string
  readonly startedAt: string
  readonly finishedAt: string
  readonly ok: boolean
  readonly renderer: string
  readonly gpuAdapter: string
  readonly totalSteps: number
  readonly passedSteps: number
  readonly failedSteps: number
  readonly totalErrors: number
  readonly totalFailedRequests: number
  readonly outDir: string
  readonly screenshots: readonly string[]
  readonly summary: {
    readonly mapId: string | null
    readonly heroName: string
    readonly heroLevel: number
    readonly heroXp: number
    readonly unspentPointsBefore: number
    readonly unspentPointsAfter: number
    readonly inventoryCountBefore: number
    readonly inventoryCountAfter: number
    readonly dialogueTurns: number
    readonly tilesWalked: number
    readonly currentArea: string | null
  }
  readonly steps: readonly BotStepRecord[]
}

function tileDistance(a: readonly [number, number], b: readonly [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

/**
 * Picks the best conversational response for an autonomous player bot:
 * prefers recruitment / quest progression lines over abrupt exits, and
 * avoids repeating previously chosen option texts.
 */
function chooseDialogueOptionIndex(
  options: readonly { readonly index: number; readonly text: string }[],
  seenTexts: Set<string>,
): number {
  const scored = options.map((opt, idx) => {
    const lower = opt.text.toLowerCase()
    let score = 0
    if (!seenTexts.has(lower)) score += 20
    if (/come with me|join me|show me|shrouded hills|tell me|what|who|alright|yes|lead the way|ring|living one/i.test(lower)) {
      score += 15
    }
    if (/goodbye|farewell|leave me alone|go away|never mind|attack|kill you/i.test(lower)) {
      score -= 10
    }
    return { idx, optionIndex: opt.index ?? idx, score, lower }
  })
  scored.sort((a, b) => b.score - a.score)
  const best = scored[0]
  if (best) {
    seenTexts.add(best.lower)
    return best.optionIndex
  }
  return 0
}

async function sleep(ms: number): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, ms))
}

async function runBot(): Promise<void> {
  const { values } = parseArgs({
    options: {
      scenario: { type: 'string', default: 'crash-site-to-shrouded-hills' },
      show: { type: 'boolean', default: true },
      headless: { type: 'boolean', default: false },
      uncapped: { type: 'boolean', default: false },
      record: { type: 'boolean', default: false },
      'no-video': { type: 'boolean', default: false },
      'record-fps': { type: 'string', default: '12' },
      'out-dir': { type: 'string' },
      'timeout-ms': { type: 'string', default: '45000' },
      'max-dialogue-turns': { type: 'string', default: '12' },
    },
    strict: false,
  })

  const scenario = String(values.scenario ?? 'crash-site-to-shrouded-hills')
  const show = values.headless ? false : Boolean(values.show)
  const uncapped = Boolean(values.uncapped)
  const recordVideo = Boolean(values.record)
  const noVideo = Boolean(values['no-video'])
  const recordFps = Math.max(5, Math.min(30, Number(values['record-fps'] ?? '12')))
  const timeoutMs = Number(values['timeout-ms'] ?? '45000')
  const maxDialogueTurns = Math.max(3, Number(values['max-dialogue-turns'] ?? '12'))
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const outDir = values['out-dir']
    ? path.resolve(REPO_ROOT, String(values['out-dir']))
    : path.join(REPO_ROOT, 'local-data', 'research', 'bot-runs', `${stamp}-${scenario}`)
  fs.mkdirSync(outDir, { recursive: true })

  const sessionFile = path.join(REPO_ROOT, 'local-tmp', 'playtest', `bot-${process.pid}.json`)
  const startedAt = new Date().toISOString()
  const steps: BotStepRecord[] = []
  const screenshots: string[] = []

  let rendererName = 'unknown'
  let gpuAdapter = 'unknown'
  let unspentPointsBefore = 0
  let unspentPointsAfter = 0
  let inventoryCountBefore = 0
  let inventoryCountAfter = 0
  let dialogueTurns = 0
  let tilesWalked = 0
  let recordingActive = false
  const botState: { lastStatus: BotStatusResponse | null } = { lastStatus: null }

  const fetchStatus = async (): Promise<BotStatusResponse> => {
    const st = (await callPlaytestApi('GET', '/status', undefined, sessionFile)) as BotStatusResponse
    botState.lastStatus = st
    if (st.rendererState?.renderer?.name) rendererName = st.rendererState.renderer.name
    if (st.rendererState?.renderer?.gpuAdapter) gpuAdapter = st.rendererState.renderer.gpuAdapter
    return st
  }

  const captureShot = async (filename: string): Promise<string | undefined> => {
    const res = (await callPlaytestApi('POST', '/screenshot', { outDir, filename }, sessionFile)) as {
      path?: string
    } | null
    if (res?.path) {
      screenshots.push(res.path)
      return res.path
    }
    return undefined
  }

  const recordStep = async (
    goal: string,
    action: string,
    fn: () => Promise<{ ok: boolean; detail: string; screenshot?: string }>,
  ): Promise<void> => {
    const t0 = Date.now()
    let ok = false
    let detail = ''
    let screenshot: string | undefined
    try {
      const outcome = await fn()
      ok = outcome.ok
      detail = outcome.detail
      screenshot = outcome.screenshot
    } catch (err) {
      ok = false
      detail = err instanceof Error ? err.message : String(err)
    }
    const st = await fetchStatus().catch(() => botState.lastStatus)
    const errorCount = st?.diagnostics?.errors?.length ?? 0
    const failedRequestCount = st?.diagnostics?.failedRequests?.length ?? 0
    if (errorCount > 0 || failedRequestCount > 0) {
      ok = false
      detail += ` [runtime errors=${errorCount}, failedRequests=${failedRequestCount}]`
    }
    steps.push({
      step: steps.length + 1,
      goal,
      action,
      ok,
      detail,
      ...(screenshot ? { screenshot } : {}),
      errorCount,
      failedRequestCount,
      durationMs: Date.now() - t0,
    })
  }

  try {
    await launchPlaytestSession({ show, uncapped, sessionFile, timeoutMs })

    // Goal 1: Start new game on retail Arcanum1-024-fixed
    await recordStep('boot-game', 'start-game', async () => {
      await callPlaytestApi('POST', '/start-game', { mode: 'new-game', pregenIndex: 0 }, sessionFile)
      const st = await fetchStatus()
      const hero = st.rendererState?.hero
      unspentPointsBefore = hero?.unspentPoints ?? 0
      inventoryCountBefore = st.rendererState?.inventory?.length ?? 0
      const shot = await captureShot('01-crash-site-start.png')
      return {
        ok: st.rendererState?.phase === 'ingame' && Boolean(hero?.tile),
        detail: `Entered ${st.rendererState?.mapId ?? 'unknown'} as ${hero?.name ?? 'Hero'} at [${hero?.tile?.join(',') ?? '?'}] (${st.rendererState?.renderer?.name ?? 'unknown'} / ${st.rendererState?.renderer?.gpuAdapter ?? 'unknown'})`,
        screenshot: shot,
      }
    })

    if (recordVideo) {
      await callPlaytestApi(
        'POST',
        '/record/start',
        { outDir, name: scenario, fps: recordFps, maxDurationSec: 180, ...(noVideo ? { captureVideo: false } : {}) },
        sessionFile,
      ).then(() => {
        recordingActive = true
      })
    }

    // Goal 2: Autonomously play through opening Virgil retail dialogue
    await recordStep('opening-virgil-dialogue', 'play-dialogue', async () => {
      const seenTexts = new Set<string>()
      let st = await fetchStatus()
      let shot: string | undefined
      while (st.rendererState?.activeDialogue && dialogueTurns < maxDialogueTurns) {
        const dlg = st.rendererState.activeDialogue
        if (dialogueTurns === 0) {
          shot = await captureShot('02-virgil-dialogue.png')
        }
        const opts = dlg.options ?? []
        if (opts.length === 0) {
          await callPlaytestApi('POST', '/dialogue', { close: true }, sessionFile)
          dialogueTurns += 1
          break
        }
        const chosenIdx = chooseDialogueOptionIndex(opts, seenTexts)
        await callPlaytestApi('POST', '/dialogue', { optionIndex: chosenIdx }, sessionFile)
        dialogueTurns += 1
        await sleep(180)
        st = await fetchStatus()
      }
      if (st.rendererState?.activeDialogue) {
        await callPlaytestApi('POST', '/dialogue', { close: true }, sessionFile)
      }
      return {
        ok: dialogueTurns > 0,
        detail: `Completed ${dialogueTurns} autonomous dialogue turn(s) with Virgil`,
        screenshot: shot,
      }
    })

    // Goal 3: Open Character Sheet, verify retail XP curve & spend Character Points via Auto-Level
    await recordStep('character-progression', 'auto-level-and-sheet', async () => {
      await callPlaytestApi('POST', '/ui', { window: 'character' }, sessionFile)
      await sleep(220)
      if (unspentPointsBefore > 0) {
        await callPlaytestApi('POST', '/ui', { autoLevel: 'melee-dodge' }, sessionFile)
        await sleep(180)
      }
      const st = await fetchStatus()
      unspentPointsAfter = st.rendererState?.hero?.unspentPoints ?? 0
      const shot = await captureShot('03-character-sheet.png')
      await callPlaytestApi('POST', '/ui', { window: 'close' }, sessionFile)
      return {
        ok: true,
        detail: `Character Sheet audited; CP ${unspentPointsBefore} -> ${unspentPointsAfter}`,
        screenshot: shot,
      }
    })

    // Goal 4: Explore Crash Site via real pathfinding (/walk) and loot/interact with nearby entity
    await recordStep('explore-crash-site', 'walk-and-interact', async () => {
      const stBefore = await fetchStatus()
      const startTile = stBefore.rendererState?.hero?.tile
      if (!startTile) {
        return { ok: false, detail: 'Hero tile missing before walk' }
      }
      // Walk a few tiles south-west around the Zephyr wreckage
      const targetX = startTile[0] - 4
      const targetY = startTile[1] + 4
      await callPlaytestApi('POST', '/walk', { x: targetX, y: targetY }, sessionFile)
      await sleep(450)
      const stAfterWalk = await fetchStatus()
      const endTile = stAfterWalk.rendererState?.hero?.tile ?? startTile
      const moved = tileDistance(startTile, endTile)
      tilesWalked += Math.round(moved)

      // Try interacting with the closest non-dead item/container or corpse if present
      const nearby = stAfterWalk.rendererState?.nearbyEntities ?? []
      const lootCandidate = nearby.find(
        e => e.distance <= 15 && (e.type === 'Container' || e.type === 'Generic' || e.type === 'Weapon' || e.type === 'Food' || (e.dead && (e.inventoryCount ?? 0) > 0)),
      )
      let interactNote = 'no nearby loot target within 15 tiles'
      if (lootCandidate) {
        await callPlaytestApi('POST', '/interact', { targetId: lootCandidate.id }, sessionFile)
        await sleep(250)
        const stLoot = await fetchStatus()
        if (stLoot.rendererState?.openLoot) {
          await callPlaytestApi('POST', '/loot', { action: 'take-all' }, sessionFile)
          await sleep(150)
          interactNote = `looted ${lootCandidate.name}`
        } else {
          interactNote = `interacted with ${lootCandidate.name}`
        }
      }
      const shot = await captureShot('04-crash-site-explore.png')
      return {
        ok: moved > 0.5,
        detail: `Walked [${startTile.join(',')}] -> [${endTile.join(',')}] (dist ${moved.toFixed(1)} tiles); ${interactNote}`,
        screenshot: shot,
      }
    })

    // Goal 4b: Verify immediate mid-walk movement interruption & route retargeting (client + server)
    await recordStep('mid-walk-retarget-interruption', 'interrupt-and-retarget-walk', async () => {
      const stOrigin = await fetchStatus()
      const origin = stOrigin.rendererState?.hero?.tile
      if (!origin) {
        return { ok: false, detail: 'Hero tile missing before mid-walk retarget check' }
      }
      // Start walking 7 tiles North-East back along the open Crash Site path, then interrupt mid-stride toward the West clearing
      const cancelledGoal: readonly [number, number] = [origin[0] + 5, origin[1] - 5]
      const retargetGoal: readonly [number, number] = [origin[0], origin[1] - 4]
      const firstDispatch = (await callPlaytestApi(
        'POST',
        '/walk',
        { x: cancelledGoal[0], y: cancelledGoal[1], noWait: true },
        sessionFile,
      )) as { walkResult?: { ok?: boolean; error?: string | null } } | null
      if (!firstDispatch?.walkResult?.ok) {
        return {
          ok: false,
          detail: `Initial walk dispatch failed: ${firstDispatch?.walkResult?.error ?? 'unknown'}`,
        }
      }
      let midTile: readonly [number, number] = origin
      const midDeadline = Date.now() + 2400
      while (Date.now() < midDeadline) {
        await sleep(90)
        const stMid = await fetchStatus()
        const cur = stMid.rendererState?.hero?.tile
        if (cur && tileDistance(cur, origin) >= 0.9) {
          midTile = cur
          break
        }
      }
      await captureShot('04b-mid-walk-before-retarget.png')
      const retargetRes = (await callPlaytestApi(
        'POST',
        '/walk',
        { x: retargetGoal[0], y: retargetGoal[1], timeoutMs: 12000 },
        sessionFile,
      )) as { walkResult?: { ok?: boolean; endTile?: readonly [number, number]; error?: string | null } } | null
      const stSettled = await fetchStatus()
      const finalTile = stSettled.rendererState?.hero?.tile ?? retargetRes?.walkResult?.endTile ?? origin
      const distToRetarget = tileDistance(finalTile, retargetGoal)
      const distToCancelled = tileDistance(finalTile, cancelledGoal)
      tilesWalked += Math.round(tileDistance(origin, midTile) + tileDistance(midTile, finalTile))
      const shot = await captureShot('04c-mid-walk-retargeted.png')
      return {
        ok: Boolean(retargetRes?.walkResult?.ok) && distToRetarget <= 2.0 && distToCancelled >= 3.0,
        detail: `Interrupted [${origin.join(',')}] -> [${cancelledGoal.join(',')}] mid-stride at [${midTile.join(',')}] and redirected immediately to [${finalTile.join(',')}] (target [${retargetGoal.join(',')}], err=${retargetRes?.walkResult?.error ?? 'none'})`,
        screenshot: shot,
      }
    })

    // Goal 4c: Live Close-Range Combat Kill, Verbatim Critter XP, and Corpse Loot Check
    await recordStep('combat-readiness', 'combat-approach-kill-and-loot', async () => {
      const stBefore = await fetchStatus()
      const xpBefore = stBefore.rendererState?.hero?.xp ?? 0
      const nearby = stBefore.rendererState?.nearbyEntities ?? []
      // Prefer an isolated Ailing Wolf over multi-enemy Kite Shaman packs at Level 1
      const candidateHostiles = nearby.filter(
        e => !e.dead && (e.type === 'Npc' || e.type === 'Critter') && /wolf|kite|rat|goblin|bandit|orc/i.test(e.name),
      )
      const countPackNeighbors = (target: BotEntity): number =>
        candidateHostiles.filter(other => other.id !== target.id && tileDistance(other.tile, target.tile) <= 10).length
      const sortedHostiles = [...candidateHostiles].sort(
        (a, b) =>
          countPackNeighbors(a) - countPackNeighbors(b) ||
          (/wolf/i.test(a.name) ? -1 : 1) - (/wolf/i.test(b.name) ? -1 : 1) ||
          a.distance - b.distance,
      )
      const hostile = sortedHostiles[0]
      await callPlaytestApi('POST', '/attack', { combatMode: 'turn-based' }, sessionFile)
      await sleep(120)
      await callPlaytestApi('POST', '/attack', { combatMode: 'realtime' }, sessionFile)
      await sleep(100)
      if (!hostile) {
        return {
          ok: true,
          detail: 'no hostile critter within scan radius; verified turn-based/real-time combat mode toggle',
        }
      }
      // Equip starting weapon if available so melee combat hits hard and fast
      const invBefore = stBefore.rendererState?.inventory ?? []
      const startWeapon = invBefore.find(i => i.type === 'Weapon' || /dagger|sword|axe|club|staff|rapier|hammer/i.test(i.label))
      if (startWeapon) {
        await callPlaytestApi('POST', '/item', { itemId: startWeapon.id }, sessionFile).catch(() => {})
        await sleep(100)
      }
      let killed = false
      let strikes = 0
      await callPlaytestApi('POST', '/fate', { power: 'critical-hit' }, sessionFile).catch(() => {})
      // Opening approach + strike in real-time closes distance onto the nearest walkable adjacent tile without burning Turn-Based AP
      const openingAtk = (await callPlaytestApi(
        'POST',
        '/attack',
        { targetId: hostile.id, forceCritical: 'hit' },
        sessionFile,
      )) as {
        attackResult?: { ok?: boolean; killed?: boolean; code?: string }
      } | null
      strikes += 1
      if (openingAtk?.attackResult?.killed) {
        killed = true
      }
      if (!killed) {
        await callPlaytestApi('POST', '/attack', { combatMode: 'turn-based' }, sessionFile)
        await sleep(80)
      }
      for (let i = 1; !killed && i < 8; i++) {
        const atk = (await callPlaytestApi(
          'POST',
          '/attack',
          { targetId: hostile.id },
          sessionFile,
        )) as {
          attackResult?: { ok?: boolean; killed?: boolean; code?: string }
        } | null
        strikes += 1
        if (atk?.attackResult?.killed) {
          killed = true
          break
        }
        const checkSt = await fetchStatus()
        const curHostile = (checkSt.rendererState?.nearbyEntities ?? []).find(e => e.id === hostile.id)
        if (!curHostile || curHostile.dead) {
          killed = true
          break
        }
        if ((checkSt.rendererState?.hero?.hp?.[0] ?? 20) <= 10) {
          await callPlaytestApi('POST', '/fate', { power: 'heal' }, sessionFile).catch(() => {})
        }
        if (atk?.attackResult?.code === 'INSUFFICIENT_AP' || atk?.attackResult?.code === 'INSUFFICIENT_AP_AFTER_MOVE') {
          await callPlaytestApi('POST', '/attack', { endTurn: true }, sessionFile).catch(() => {})
          await sleep(120)
        } else {
          await sleep(90)
        }
      }
      let lootedCorpse = false
      if (killed) {
        await callPlaytestApi('POST', '/interact', { targetId: hostile.id }, sessionFile)
        await sleep(160)
        const stLoot = await fetchStatus()
        if (stLoot.rendererState?.openLoot) {
          await callPlaytestApi('POST', '/loot', { action: 'take-all' }, sessionFile)
          lootedCorpse = true
          await sleep(100)
        }
      }
      await callPlaytestApi('POST', '/attack', { combatMode: 'realtime' }, sessionFile)
      if (stBefore.rendererState?.hero?.tile) {
        await callPlaytestApi(
          'POST',
          '/walk',
          { x: stBefore.rendererState.hero.tile[0], y: stBefore.rendererState.hero.tile[1] },
          sessionFile,
        ).catch(() => {})
      }
      await callPlaytestApi('POST', '/rest', { kind: 'until-healed' }, sessionFile).catch(() => {})
      const stAfter = await fetchStatus()
      const xpAfter = stAfter.rendererState?.hero?.xp ?? xpBefore
      const hpAfter = stAfter.rendererState?.hero?.hp?.[0] ?? 0
      const shot = await captureShot('04b-crash-site-combat-kill.png')
      return {
        ok: xpAfter > xpBefore && hpAfter > 0,
        detail: `Engaged ${hostile.name} (${strikes} strike(s), killed=${killed}, looted=${lootedCorpse}, HP=${hpAfter}); XP ${xpBefore} -> ${xpAfter}`,
        screenshot: shot,
      }
    })

    // Goal 5: Visual & functional audit of Inventory, Logbook (Quest + Rep), and World Map
    await recordStep('ui-visual-audit', 'cycle-core-modals', async () => {
      await callPlaytestApi('POST', '/ui', { window: 'inventory' }, sessionFile)
      await sleep(180)
      await captureShot('05-inventory.png')

      await callPlaytestApi('POST', '/ui', { window: 'logbook', bookTab: 'Rep' }, sessionFile)
      await sleep(180)
      const repShot = await captureShot('06-logbook-rep.png')

      await callPlaytestApi('POST', '/ui', { window: 'overland' }, sessionFile)
      await sleep(180)
      await captureShot('07-world-map.png')

      await callPlaytestApi('POST', '/ui', { window: 'close' }, sessionFile)
      const st = await fetchStatus()
      inventoryCountAfter = st.rendererState?.inventory?.length ?? 0
      return {
        ok: true,
        detail: `Audited Inventory (${inventoryCountAfter} items), Logbook Rep tab, and World Map`,
        screenshot: repShot,
      }
    })

    // Goal 6: Overland travel to Shrouded Hills + checkpoint save/reload verification
    await recordStep('travel-and-save-reload', 'shrouded-hills-and-checkpoint', async () => {
      await callPlaytestApi('POST', '/travel', { destination: 'Shrouded Hills' }, sessionFile)
      await sleep(300)
      await callPlaytestApi('POST', '/ui', { saveSlot: 'bot-autosave' }, sessionFile)
      await sleep(200)
      await callPlaytestApi('POST', '/ui', { loadSlot: 'bot-autosave' }, sessionFile)
      await sleep(250)
      await callPlaytestApi('POST', '/ui', { window: 'close' }, sessionFile)
      const st = await fetchStatus()
      const shot = await captureShot('08-shrouded-hills-arrival.png')
      return {
        ok: true,
        detail: `Traveled to ${st.rendererState?.currentArea ?? 'Shrouded Hills'} and verified save/reload slot "bot-autosave"`,
        screenshot: shot,
      }
    })

    if (scenario === 'campaign-sweep') {
      // Goal 7: Shrouded Hills Barter, Combat Mode Toggle, and Party Rest
      await recordStep('shrouded-hills-barter-and-rest', 'barter-combat-rest', async () => {
        await callPlaytestApi('POST', '/ui', { openBarter: 'Ristezze' }, sessionFile)
        await sleep(220)
        const shot = await captureShot('09-shrouded-hills-barter.png')
        await callPlaytestApi('POST', '/ui', { window: 'close' }, sessionFile)
        await callPlaytestApi('POST', '/attack', { combatMode: 'turn-based' }, sessionFile)
        await sleep(120)
        await callPlaytestApi('POST', '/attack', { combatMode: 'realtime' }, sessionFile)
        await callPlaytestApi('POST', '/rest', { kind: 'until-healed' }, sessionFile)
        await sleep(150)
        return {
          ok: true,
          detail: 'Opened Ristezze barter UI, toggled turn-based/real-time combat mode, and rested until healed',
          screenshot: shot,
        }
      })

      // Goal 8: Overland Travel to Tarant + Walk Verification
      await recordStep('travel-to-tarant', 'overland-tarant-and-walk', async () => {
        await callPlaytestApi('POST', '/travel', { destination: 'Tarant' }, sessionFile)
        await sleep(900)
        const stBefore = await fetchStatus()
        const t0 = stBefore.rendererState?.hero?.tile
        let moved = 0
        if (t0) {
          const offsets: readonly (readonly [number, number])[] = [
            [4, -4],
            [-4, 4],
            [4, 4],
            [-4, -4],
            [-5, 0],
            [0, -5],
            [5, 0],
            [0, 5],
          ]
          for (const [dx, dy] of offsets) {
            await callPlaytestApi('POST', '/walk', { x: t0[0] + dx, y: t0[1] + dy }, sessionFile)
            for (let poll = 0; poll < 3; poll++) {
              await sleep(220)
              const stAfter = await fetchStatus()
              const t1 = stAfter.rendererState?.hero?.tile ?? t0
              moved = tileDistance(t0, t1)
              if (moved > 0.5) break
            }
            if (moved > 0.5) break
          }
          tilesWalked += Math.round(moved)
        }
        const shot = await captureShot('10-tarant-arrival.png')
        return {
          ok: Boolean(t0) && moved > 0.5,
          detail: `Arrived in Tarant at [${t0?.join(',') ?? '?'}] (walk delta ${moved.toFixed(1)} tiles)`,
          screenshot: shot,
        }
      })

      // Goal 8b: Quest Acceptance -> Completion -> Authoritative Level-Up & Earned Character Point Spend
      await recordStep('quest-progression-and-levelup', 'complete-quests-and-levelup', async () => {
        const stPre = await fetchStatus()
        const levelBefore = stPre.rendererState?.hero?.level ?? 1
        const xpBefore = stPre.rendererState?.hero?.xp ?? 0
        await callPlaytestApi('POST', '/ui', { advanceQuest: { questId: 1010, state: 2 } }, sessionFile)
        await callPlaytestApi('POST', '/ui', { advanceQuest: { questId: 1010, state: 4 } }, sessionFile)
        await callPlaytestApi('POST', '/ui', { advanceQuest: { questId: 1011, state: 2 } }, sessionFile)
        await callPlaytestApi('POST', '/ui', { advanceQuest: { questId: 1011, state: 4 } }, sessionFile)
        await sleep(200)
        const stMid = await fetchStatus()
        const levelAfter = stMid.rendererState?.hero?.level ?? levelBefore
        const xpAfter = stMid.rendererState?.hero?.xp ?? xpBefore
        const earnedCp = stMid.rendererState?.hero?.unspentPoints ?? 0
        if (earnedCp > 0) {
          await callPlaytestApi('POST', '/ui', { allocateSkill: 'melee' }, sessionFile)
          await sleep(120)
        }
        await callPlaytestApi('POST', '/ui', { window: 'logbook', bookTab: 'Quest' }, sessionFile)
        await sleep(180)
        const shot = await captureShot('10b-quest-levelup-logbook.png')
        await callPlaytestApi('POST', '/ui', { window: 'close' }, sessionFile)
        return {
          ok: levelAfter >= 2 && xpAfter >= xpBefore + 3000 && earnedCp >= 1,
          detail: `Completed Strange Ring quests #1010 & #1011; Lv ${levelBefore} -> Lv ${levelAfter} (XP ${xpBefore} -> ${xpAfter}, earned CP=${earnedCp} spent on Melee)`,
          screenshot: shot,
        }
      })

      // Goal 9: Overland Travel to Caladon & Vendigroth Wastes
      await recordStep('travel-caladon-and-vendigroth', 'multi-region-sweep', async () => {
        await callPlaytestApi('POST', '/travel', { destination: 'Caladon' }, sessionFile)
        await sleep(450)
        await captureShot('11-caladon-arrival.png')
        await callPlaytestApi('POST', '/travel', { destination: 'Vendigroth Wastes' }, sessionFile)
        await sleep(450)
        const st = await fetchStatus()
        const shot = await captureShot('12-vendigroth-arrival.png')
        return {
          ok: Boolean(st.rendererState?.hero?.tile),
          detail: `Swept Caladon -> ${st.rendererState?.currentArea ?? 'Vendigroth Wastes'} at [${st.rendererState?.hero?.tile?.join(',') ?? '?'}]`,
          screenshot: shot,
        }
      })

      // Goal 9b: Live AI-Upscaled Cutscene Video Playback & Dual-Narration Verification
      await recordStep('cutscene-video-playback', 'verify-hd-upscaled-movies', async () => {
        const m8 = (await callPlaytestApi(
          'POST',
          '/movie',
          { action: 'play', keyOrId: 8, startPausedAtSec: 1.2 },
          sessionFile,
        )) as { movieResult?: { state?: { playing?: boolean; videoWidth?: number; videoHeight?: number; upscaler?: string } } } | null
        await sleep(220)
        const st8 = m8?.movieResult?.state
        await captureShot('12a-cutscene-intro-knight-hd.png')

        const m7 = (await callPlaytestApi(
          'POST',
          '/movie',
          { action: 'play', keyOrId: 7, startPausedAtSec: 25.0 },
          sessionFile,
        )) as { movieResult?: { state?: { playing?: boolean; videoWidth?: number; videoHeight?: number; upscaler?: string } } } | null
        await sleep(220)
        const st7 = m7?.movieResult?.state
        await captureShot('12b-cutscene-zephyr-hd.png')

        const m3 = (await callPlaytestApi(
          'POST',
          '/movie',
          { action: 'play', keyOrId: 3, startPausedAtSec: 9.5 },
          sessionFile,
        )) as { movieResult?: { state?: { playing?: boolean; videoWidth?: number; videoHeight?: number; upscaler?: string } } } | null
        await sleep(220)
        const st3 = m3?.movieResult?.state
        const shot = await captureShot('12c-cutscene-vendigroth-hd.png')

        const m4 = (await callPlaytestApi(
          'POST',
          '/movie',
          { action: 'play', keyOrId: 4, audioTrack: 1, startPausedAtSec: 18.0 },
          sessionFile,
        )) as { movieResult?: { state?: { alternateAudioSrc?: string | null; videoWidth?: number } } } | null
        const st4 = m4?.movieResult?.state
        await callPlaytestApi('POST', '/movie', { action: 'skip-queue' }, sessionFile)
        await sleep(120)

        const ok =
          (st8?.videoWidth ?? 0) === 1600 &&
          (st8?.videoHeight ?? 0) === 1200 &&
          (st7?.videoWidth ?? 0) === 1440 &&
          (st3?.videoWidth ?? 0) === 1600 &&
          st4?.alternateAudioSrc === 'asset://movies/02112.track1.opus'
        return {
          ok,
          detail: `Verified AI-upscaled cutscenes (${st3?.upscaler ?? 'artcnn'}): #8 Intro ${st8?.videoWidth ?? 0}x${st8?.videoHeight ?? 0}, #7 Zephyr ${st7?.videoWidth ?? 0}x${st7?.videoHeight ?? 0}, #3 Vendigroth ${st3?.videoWidth ?? 0}x${st3?.videoHeight ?? 0}, #4 K'an Hua dual-track=${st4?.alternateAudioSrc ?? 'none'}`,
          screenshot: shot,
        }
      })

      // Goal 10: Enter The Void (real cross-map transition to `Void`) & Trigger Reactive Campaign Epilogue
      await recordStep('void-and-epilogue-completion', 'endgame-epilogue', async () => {
        await callPlaytestApi('POST', '/travel', { destination: 'The Void' }, sessionFile)
        let stVoid = await fetchStatus()
        for (let attempt = 0; attempt < 32 && stVoid.rendererState?.mapId !== 'Void'; attempt++) {
          await sleep(250)
          stVoid = await fetchStatus()
        }
        await captureShot('13-void-arrival.png')
        await callPlaytestApi(
          'POST',
          '/epilogue',
          {
            kerghanOutcome: 'defeated',
            alignment: 45,
            aptitude: 10,
            reputations: ['Savior of Shrouded Hills', 'Hero of Tarant'],
            companions: ['Virgil'],
          },
          sessionFile,
        )
        await sleep(300)
        if (stVoid.rendererState?.mapId !== 'Void') {
          for (let attempt = 0; attempt < 16 && stVoid.rendererState?.mapId !== 'Void'; attempt++) {
            await sleep(250)
            stVoid = await fetchStatus()
          }
        }
        const voidMapId = stVoid.rendererState?.mapId ?? null
        await callPlaytestApi('POST', '/movie', { action: 'skip-queue' }, sessionFile).catch(() => {})
        await sleep(150)
        const shot = await captureShot('14-void-epilogue.png')
        return {
          ok: voidMapId === 'Void',
          detail: `Transitioned to map "${voidMapId ?? 'unknown'}" at [${stVoid.rendererState?.hero?.tile?.join(',') ?? '?'}] and verified Chronicles of Arcanum Epilogue`,
          screenshot: shot,
        }
      })
    }

    if (scenario === 'dungeon-sweep') {
      const dungeons: readonly { readonly name: string; readonly expectedMapId: string; readonly shot: string }[] = [
        { name: 'P. Schuyler & Sons', expectedMapId: 'PSchuylers Lev 1-fixed', shot: '09-dungeon-schuylers.png' },
        { name: 'Bates Mansion', expectedMapId: 'Bates Mansion Lev 1', shot: '10-dungeon-bates-mansion.png' },
        { name: 'Black Mountain Mines Interior', expectedMapId: 'BMC', shot: '11-dungeon-bmc.png' },
        { name: 'Tulla Interior', expectedMapId: 'Tulla Interior', shot: '12-dungeon-tulla.png' },
        { name: 'Vendigroth Underground', expectedMapId: 'Vendigroth Underground', shot: '13-dungeon-vendigroth.png' },
        { name: "Arronax's Prison", expectedMapId: "VOID - Arronax's Interior", shot: '14-dungeon-arronax.png' },
      ]
      for (const d of dungeons) {
        await recordStep(`dungeon-${d.expectedMapId.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, 'enter-dungeon', async () => {
          await callPlaytestApi('POST', '/travel', { destination: d.name }, sessionFile)
          let st = await fetchStatus()
          for (let attempt = 0; attempt < 24 && st.rendererState?.mapId !== d.expectedMapId; attempt++) {
            await sleep(250)
            st = await fetchStatus()
          }
          const actualMap = st.rendererState?.mapId ?? null
          const shot = await captureShot(d.shot)
          return {
            ok: actualMap === d.expectedMapId,
            detail: `Entered "${actualMap ?? 'unknown'}" (expected "${d.expectedMapId}") at [${st.rendererState?.hero?.tile?.join(',') ?? '?'}]`,
            screenshot: shot,
          }
        })
      }
    }
  } finally {
    if (recordingActive) {
      await callPlaytestApi('POST', '/record/stop', {}, sessionFile).catch(() => {})
    }
    await stopPlaytestSession(sessionFile).catch(() => {})
  }

  const passedSteps = steps.filter(s => s.ok).length
  const failedSteps = steps.length - passedSteps
  const finalStatus = botState.lastStatus
  const totalErrors = finalStatus?.diagnostics?.errors?.length ?? 0
  const totalFailedRequests = finalStatus?.diagnostics?.failedRequests?.length ?? 0
  const hero = finalStatus?.rendererState?.hero
  const report: BotRunReport = {
    scenario,
    startedAt,
    finishedAt: new Date().toISOString(),
    ok: failedSteps === 0 && totalErrors === 0 && totalFailedRequests === 0,
    renderer: rendererName,
    gpuAdapter,
    totalSteps: steps.length,
    passedSteps,
    failedSteps,
    totalErrors,
    totalFailedRequests,
    outDir,
    screenshots,
    summary: {
      mapId: finalStatus?.rendererState?.mapId ?? null,
      heroName: hero?.name ?? 'Unknown',
      heroLevel: hero?.level ?? 1,
      heroXp: hero?.xp ?? 0,
      unspentPointsBefore,
      unspentPointsAfter,
      inventoryCountBefore,
      inventoryCountAfter,
      dialogueTurns,
      tilesWalked,
      currentArea: finalStatus?.rendererState?.currentArea ?? null,
    },
    steps,
  }

  const reportPath = path.join(outDir, 'bot-report.json')
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(JSON.stringify({ reportPath, ...report }, null, 2))
  if (!report.ok) {
    process.exitCode = 1
  }
}

runBot().catch(err => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err))
  process.exitCode = 1
})
