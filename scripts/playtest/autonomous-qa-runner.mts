#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Closed-Loop Autonomous Player & Deep QA Runner for OpenArcanum.
 *
 * Drives a live visible WebGPU Electron session directly via `callPlaytestApi` using
 * `ArcanumBotBrain` (Reactive BT + Utility AI + Stuck Recovery + Frontier Exploration
 * + QA Anomaly Detection).
 *
 * Usage:
 *   npm run playtest:autonomous
 *   npm run playtest:autonomous -- --ticks 20 --areas "Crash Site,Shrouded Hills,Black Mountain Mines"
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  ArcanumBotBrain,
  classifyArcanumEntity,
  type ArcanumBotEntity,
  type ArcanumBotObservation,
} from './arcanum-bot-brain.mts'
import {
  REPO_ROOT,
  callPlaytestApi,
  launchPlaytestSession,
  stopPlaytestSession,
} from './playtest.mts'

function buildObservation(statusRes: Record<string, unknown>): ArcanumBotObservation {
  const rs = (statusRes.rendererState ?? statusRes) as Record<string, unknown>
  const hero = (rs.hero ?? {}) as Record<string, unknown>
  const diag = (statusRes.diagnostics ?? {}) as Record<string, unknown>
  const hpArr = Array.isArray(hero.hp) ? (hero.hp as [number, number]) : [20, 20]
  const ftArr = Array.isArray(hero.fatigue) ? (hero.fatigue as [number, number]) : [20, 20]
  const tileArr = Array.isArray(hero.tile) ? (hero.tile as [number, number]) : [0, 0]
  const rawEntities = Array.isArray(rs.nearbyEntities) ? (rs.nearbyEntities as Array<Record<string, unknown>>) : []

  const entities: ArcanumBotEntity[] = rawEntities.map(e => {
    const id = String(e.id ?? '')
    const name = String(e.name ?? 'Object')
    const type = String(e.type ?? 'Other')
    const dead = Boolean(e.dead)
    const subMapTarget = typeof e.subMapTarget === 'string' ? e.subMapTarget : undefined
    const t = Array.isArray(e.tile) ? ([Number(e.tile[0] ?? 0), Number(e.tile[1] ?? 0)] as const) : ([0, 0] as const)
    return {
      id,
      name,
      type,
      tile: t,
      distance: Number(e.distance ?? 99),
      dead,
      portalOpen: typeof e.portalOpen === 'boolean' ? e.portalOpen : undefined,
      subMapTarget,
      inventoryCount: typeof e.inventoryCount === 'number' ? e.inventoryCount : 0,
      category: classifyArcanumEntity({ id, name, type, dead, subMapTarget }),
    }
  })

  const rawDlg = rs.activeDialogue as Record<string, unknown> | null | undefined
  const activeDialogue = rawDlg
    ? {
        npcName: String(rawDlg.npcName ?? 'NPC'),
        npcText: String(rawDlg.npcText ?? ''),
        options: Array.isArray(rawDlg.options)
          ? (rawDlg.options as Array<Record<string, unknown>>).map((o, idx) => ({
              index: Number(o.index ?? idx),
              text: String(o.text ?? ''),
              target: typeof o.target === 'number' ? o.target : undefined,
            }))
          : [],
      }
    : null

  const rawLoot = rs.openLoot as Record<string, unknown> | null | undefined
  const openLoot = rawLoot
    ? {
        title: typeof rawLoot.title === 'string' ? rawLoot.title : undefined,
        itemsCount: Array.isArray(rawLoot.items) ? rawLoot.items.length : Number(rawLoot.itemsCount ?? 0),
      }
    : null

  return {
    nowMs: Date.now(),
    mapId: String(rs.mapId ?? ''),
    activeWindow: String(rs.activeWindow ?? 'none'),
    heroTile: tileArr,
    hp: Number(hpArr[0] ?? 20),
    maxHp: Number(hpArr[1] ?? 20),
    fatigue: Number(ftArr[0] ?? 20),
    maxFatigue: Number(ftArr[1] ?? 20),
    gold: Number(hero.gold ?? 0),
    unspentPoints: Number(hero.unspentPoints ?? 0),
    knownSpells: Array.isArray(hero.knownSpells)
      ? (hero.knownSpells as Array<unknown>).map(s => (typeof s === 'string' ? s : String((s as { name?: string })?.name ?? '')))
      : [],
    inventory: Array.isArray(rs.inventory)
      ? (rs.inventory as Array<Record<string, unknown>>).map(i => ({
          id: String(i.id ?? ''),
          label: String(i.label ?? ''),
          type: typeof i.type === 'string' ? i.type : undefined,
        }))
      : [],
    activeDialogue,
    openLoot,
    openBarter: Boolean(rs.openBarter),
    entities,
    errorCount: Array.isArray(diag.errors) ? diag.errors.length : 0,
    failedRequestCount: Array.isArray(diag.failedRequests) ? diag.failedRequests.length : 0,
  }
}

function parseArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag)
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1]!
  const pref = `${flag}=`
  const hit = process.argv.find(a => a.startsWith(pref))
  return hit ? hit.slice(pref.length) : fallback
}

async function main(): Promise<void> {
  const ticksPerArea = Math.max(4, Number(parseArg('--ticks', '18')) || 18)
  const areas = parseArg('--areas', 'Crash Site,Shrouded Hills')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const outDir = path.join(REPO_ROOT, 'local-data', 'research', 'bot-runs', `${stamp}-autonomous-qa`)
  await mkdir(outDir, { recursive: true })

  const brain = new ArcanumBotBrain()
  const trace: Array<{
    readonly area: string
    readonly tick: number
    readonly leaf: string
    readonly action: string
    readonly reason: string
    readonly tile: readonly [number, number]
    readonly hp: readonly [number, number]
  }> = []

  const startedAt = new Date().toISOString()
  let lastAnomalyCount = 0

  await launchPlaytestSession({ show: true })
  try {
    await callPlaytestApi('POST', '/start-game', { mode: 'start-game' })

    for (let aIdx = 0; aIdx < areas.length; aIdx++) {
      const area = areas[aIdx]!
      if (aIdx > 0) {
        await callPlaytestApi('POST', '/travel', { destination: area }).catch(() => {})
      }

      for (let t = 0; t < ticksPerArea; t++) {
        const statusRes = (await callPlaytestApi('GET', '/status')) as Record<string, unknown>
        const obs = buildObservation(statusRes)
        const { action, activeLeaf } = brain.decide(obs)

        trace.push({
          area,
          tick: brain.stats.ticks,
          leaf: activeLeaf,
          action: action.kind,
          reason: action.reason,
          tile: obs.heroTile,
          hp: [obs.hp, obs.maxHp],
        })

        // Capture screenshot whenever a new QA anomaly is discovered
        if (brain.anomalies.length > lastAnomalyCount) {
          lastAnomalyCount = brain.anomalies.length
          await callPlaytestApi('POST', '/screenshot', {
            outDir,
            filename: `anomaly-${String(lastAnomalyCount).padStart(2, '0')}-${brain.anomalies[lastAnomalyCount - 1]!.kind}.png`,
          }).catch(() => {})
        }

        try {
          if (action.kind === 'dialogue-pick') {
            await callPlaytestApi('POST', '/dialogue', { optionIndex: action.index })
          } else if (action.kind === 'loot-take-all') {
            await callPlaytestApi('POST', '/loot', { action: 'take-all' })
            await callPlaytestApi('POST', '/ui', { window: 'none' }).catch(() => {})
          } else if (action.kind === 'close-window') {
            await callPlaytestApi('POST', '/ui', { window: 'none' })
          } else if (action.kind === 'spend-cp') {
            await callPlaytestApi('POST', '/ui', { autoLevel: 'melee-dodge' })
          } else if (action.kind === 'use-item') {
            await callPlaytestApi('POST', '/item', { action: 'use', item: action.itemLabel })
          } else if (action.kind === 'rest') {
            await callPlaytestApi('POST', '/rest', { kind: '1-hour' })
          } else if (action.kind === 'cast-spell') {
            await callPlaytestApi('POST', '/spell', {
              action: 'cast',
              spell: action.spellName,
              ...(action.targetName ? { target: action.targetName } : {}),
            })
          } else if (action.kind === 'attack') {
            await callPlaytestApi('POST', '/attack', { target: action.targetName })
          } else if (action.kind === 'interact') {
            await callPlaytestApi('POST', '/interact', { target: action.targetName })
          } else if (action.kind === 'walk-delta') {
            await callPlaytestApi('POST', '/walk', {
              x: obs.heroTile[0] + action.dx,
              y: obs.heroTile[1] + action.dy,
            })
          }
        } catch {
          // Individual action failure is observed by the next tick's anomaly detector
        }
      }

      await callPlaytestApi('POST', '/screenshot', {
        outDir,
        filename: `area-${String(aIdx + 1).padStart(2, '0')}-${area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
      }).catch(() => {})
    }
  } finally {
    await stopPlaytestSession().catch(() => {})
  }

  const report = {
    format: 'openarcanum-autonomous-qa',
    version: 1,
    startedAt,
    finishedAt: new Date().toISOString(),
    areas,
    ticksPerArea,
    stats: brain.stats,
    anomalyCount: brain.anomalies.length,
    anomalies: brain.anomalies,
    outDir,
    trace,
  }
  const reportPath = path.join(outDir, 'qa-report.json')
  await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8')
  console.log(
    JSON.stringify(
      {
        reportPath,
        stats: brain.stats,
        anomalyCount: brain.anomalies.length,
        anomalies: brain.anomalies,
      },
      null,
      2,
    ),
  )
}

void main()
