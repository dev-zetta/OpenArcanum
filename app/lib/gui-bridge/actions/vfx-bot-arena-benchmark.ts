// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Multi-Bot Archmage Spell Arena VFX Stress Benchmark.
 *
 * Spawns `botCount` (default 8) autonomous spellcasting bots in an isometric ring around
 * the hero's live viewport position on WebGPU/WebGL2, exercising all 16 Arcanum spell colleges
 * and all 10 hardware-instanced procedural GPU shader archetypes simultaneously while measuring
 * real-time frame-time percentiles (`p50`/`p95`/`p99`/`max`) and GPU shader batch telemetry.
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import {
  getCollegeVfxPalette,
  getHeroTile,
  playWorldSfx,
  resolveSpellSfxCue,
  spawnCollegeSpellVfx,
  spawnFloatingCombatText,
  spawnSpellGroundHazard,
} from './combat-vfx-overlay'

export interface VfxArenaBotState {
  readonly actorId: string
  readonly displayName: string
  readonly college: string
  readonly spells: ReadonlyArray<{ readonly name: string; readonly aoe?: boolean; readonly hazard?: boolean; readonly heal?: boolean }>
  baseAngle: number
  tileX: number
  tileY: number
  hp: number
  readonly maxHp: number
  castIndex: number
}

export interface VfxBotArenaBenchmarkOptions {
  readonly botCount?: number
  readonly volleyIntervalMs?: number
  readonly botsPerVolley?: number
  readonly enableAudio?: boolean
}

export interface VfxBotArenaBenchmarkReport {
  readonly active: boolean
  readonly botCount: number
  readonly elapsedMs: number
  readonly totalSpellsCast: number
  readonly totalGroundHazardsSpawned: number
  readonly collegesExercised: readonly string[]
  readonly spellsExercised: readonly string[]
  readonly frameMetrics: {
    readonly sampleCount: number
    readonly avgFps: number
    readonly avgFrameMs: number
    readonly p50FrameMs: number
    readonly p95FrameMs: number
    readonly p99FrameMs: number
    readonly maxFrameMs: number
    readonly framesOver16_7ms: number
    readonly framesOver33_3ms: number
  }
  readonly vfxShaderBatch: {
    readonly activeCount: number
    readonly visibleCount: number
    readonly peakActiveCount: number
    readonly totalVfxInstancesSpawned: number
    readonly drawCallsPerFrame: number
    readonly avgTickCpuMs: number
    readonly maxTickCpuMs: number
  }
}

const ARCHMAGE_BOT_ROSTER: ReadonlyArray<{
  readonly name: string
  readonly college: string
  readonly spells: ReadonlyArray<{ readonly name: string; readonly aoe?: boolean; readonly hazard?: boolean; readonly heal?: boolean }>
}> = [
  {
    name: 'Archmage Ignis',
    college: 'fire',
    spells: [
      { name: 'Fireflash', aoe: true },
      { name: 'Wall of Fire', hazard: true },
      { name: 'Agility of Fire' },
    ],
  },
  {
    name: 'Archmage Tesla',
    college: 'force',
    spells: [
      { name: 'Bolt of Lightning', aoe: true },
      { name: 'Disintegrate' },
      { name: 'Shield of Protection' },
    ],
  },
  {
    name: 'Archmage Glacies',
    college: 'water',
    spells: [
      { name: 'Squall of Ice', aoe: true, hazard: true },
      { name: 'Call Winds', aoe: true },
    ],
  },
  {
    name: 'Archmage Morbus',
    college: 'black-necromantic',
    spells: [
      { name: 'Harm' },
      { name: 'Quench Life', aoe: true },
      { name: 'Conjure Spirit' },
    ],
  },
  {
    name: 'Archmage Sanctus',
    college: 'white-necromantic',
    spells: [
      { name: 'Major Healing', heal: true },
      { name: 'Resurrect', heal: true, aoe: true },
      { name: 'Sanctuary', heal: true },
    ],
  },
  {
    name: 'Archmage Sylvan',
    college: 'nature',
    spells: [
      { name: 'Entangle', hazard: true },
      { name: 'Wall of Stone', hazard: true },
      { name: 'Flesh to Stone' },
    ],
  },
  {
    name: 'Archmage Chronos',
    college: 'temporal',
    spells: [
      { name: 'Hasten' },
      { name: 'Teleport' },
      { name: 'Reflection Shield' },
      { name: 'Read Aura' },
    ],
  },
  {
    name: 'Archmage Umbra',
    college: 'summoning',
    spells: [
      { name: 'Hellgate', aoe: true },
      { name: 'Phantasmal Fiend' },
      { name: 'Nightmare' },
      { name: 'Poison Vapours', hazard: true },
    ],
  },
]

const ALL_16_COLLEGES = [
  'fire',
  'force',
  'air',
  'water',
  'earth',
  'nature',
  'black-necromantic',
  'white-necromantic',
  'temporal',
  'conveyance',
  'divination',
  'meta',
  'morph',
  'mental',
  'phantasm',
  'summoning',
] as const

interface ActiveArenaSession {
  rafId: number | null
  readonly startedAtMs: number
  stoppedAtMs: number | null
  lastFrameMs: number
  volleyAccumMs: number
  avatarSyncAccumMs: number
  readonly volleyIntervalMs: number
  readonly botsPerVolley: number
  readonly enableAudio: boolean
  botCursor: number
  collegeRotation: number
  totalSpellsCast: number
  totalGroundHazardsSpawned: number
  readonly collegesSet: Set<string>
  readonly spellsSet: Set<string>
  readonly frameDeltasMs: number[]
  readonly vfxTickSamplesMs: number[]
  maxVfxTickCpuMs: number
  peakVfxActive: number
  readonly bots: VfxArenaBotState[]
  readonly centerTile: readonly [number, number]
  readonly mapId: string
}

const activeSessions = new WeakMap<AuthoritativeGuiBridge, ActiveArenaSession>()

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * p)))
  return Number(sorted[idx]!.toFixed(3))
}

function getSceneHandles(b: AuthoritativeGuiBridge) {
  const clientAny = b.client as unknown as {
    map?: { id?: string }
    scene?: {
      ensureVfx?: () => {
        syncAura: (id: string, wx: number, wy: number, cA: string | number, cB: string | number, rad?: number) => void
        clearAura: (id: string) => void
        getStats?: () => {
          activeCount: number
          visibleCount: number
          peakActiveCount: number
          totalSpawned: number
          drawCallsPerFrame: number
          lastTickCpuMs: number
        }
      } | null
      syncRemotePartyAvatars?: (
        actors: ReadonlyArray<{
          readonly actorId: string
          readonly displayName: string
          readonly mapId: string
          readonly location: readonly [number, number]
          readonly hp: number
          readonly maxHp: number
          readonly prowling: boolean
          readonly alive: boolean
        }>,
        localActorId: string,
        currentMapId: string,
      ) => void
      disposeRemotePartyAvatars?: () => void
    }
  }
  return {
    mapId: clientAny.map?.id ?? 'Arcanum1-024-fixed',
    scene: clientAny.scene ?? null,
    vfx: clientAny.scene?.ensureVfx?.() ?? null,
  }
}

export function startVfxBotArenaBenchmark(
  b: AuthoritativeGuiBridge,
  options?: VfxBotArenaBenchmarkOptions,
): { ok: boolean; botCount: number; centerTile: readonly [number, number]; mapId: string } {
  stopVfxBotArenaBenchmark(b)
  b.closeAllModalWindows()
  b.activeRetailDialogue = null

  const botCount = Math.max(2, Math.min(16, Math.round(options?.botCount ?? 8)))
  const volleyIntervalMs = Math.max(35, Math.min(500, Math.round(options?.volleyIntervalMs ?? 75)))
  const botsPerVolley = Math.max(1, Math.min(botCount, Math.round(options?.botsPerVolley ?? 3)))
  const enableAudio = options?.enableAudio !== false

  const centerTile = getHeroTile(b)
  const { mapId, scene, vfx } = getSceneHandles(b)
  const bots: VfxArenaBotState[] = []
  const ringRadius = 6.0

  for (let i = 0; i < botCount; i++) {
    const template = ARCHMAGE_BOT_ROSTER[i % ARCHMAGE_BOT_ROSTER.length]!
    const angle = (i / botCount) * Math.PI * 2
    const tx = Math.round(centerTile[0] + Math.cos(angle) * ringRadius)
    const ty = Math.round(centerTile[1] + Math.sin(angle) * ringRadius)
    const bot: VfxArenaBotState = {
      actorId: `vfx-bot-${i + 1}`,
      displayName: i < ARCHMAGE_BOT_ROSTER.length ? template.name : `${template.name} #${i + 1}`,
      college: template.college,
      spells: template.spells,
      baseAngle: angle,
      tileX: tx,
      tileY: ty,
      hp: 120,
      maxHp: 120,
      castIndex: 0,
    }
    bots.push(bot)
    if (vfx) {
      const pal = getCollegeVfxPalette(bot.college, bot.spells[0]?.name)
      const wx = (tx - ty) * 40
      const wy = (tx + ty) * 20 + 4
      vfx.syncAura(`arena-aura-${bot.actorId}`, wx, wy, pal.glow, pal.primary, 48)
    }
  }

  scene?.syncRemotePartyAvatars?.(
    bots.map(bot => ({
      actorId: bot.actorId,
      displayName: bot.displayName,
      mapId,
      location: [bot.tileX, bot.tileY] as const,
      hp: bot.hp,
      maxHp: bot.maxHp,
      prowling: false,
      alive: true,
    })),
    'local-hero',
    mapId,
  )

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const session: ActiveArenaSession = {
    rafId: null,
    startedAtMs: now,
    stoppedAtMs: null,
    lastFrameMs: now,
    volleyAccumMs: volleyIntervalMs, // fire opening volley immediately on frame 1!
    avatarSyncAccumMs: 0,
    volleyIntervalMs,
    botsPerVolley,
    enableAudio,
    botCursor: 0,
    collegeRotation: 0,
    totalSpellsCast: 0,
    totalGroundHazardsSpawned: 0,
    collegesSet: new Set<string>(),
    spellsSet: new Set<string>(),
    frameDeltasMs: [],
    vfxTickSamplesMs: [],
    maxVfxTickCpuMs: 0,
    peakVfxActive: 0,
    bots,
    centerTile,
    mapId,
  }
  activeSessions.set(b, session)

  const stepFrame = (ts: number) => {
    const cur = activeSessions.get(b)
    if (!cur || cur !== session || b.disposed) return

    const dt = Math.max(0.1, ts - session.lastFrameMs)
    session.lastFrameMs = ts
    if (session.frameDeltasMs.length < 16384 && dt < 2000) {
      session.frameDeltasMs.push(dt)
    }

    const handles = getSceneHandles(b)
    const stats = handles.vfx?.getStats?.()
    if (stats) {
      session.vfxTickSamplesMs.push(stats.lastTickCpuMs)
      if (stats.lastTickCpuMs > session.maxVfxTickCpuMs) session.maxVfxTickCpuMs = stats.lastTickCpuMs
      if (stats.peakActiveCount > session.peakVfxActive) session.peakVfxActive = stats.peakActiveCount
    }

    session.volleyAccumMs += dt
    session.avatarSyncAccumMs += dt

    if (session.volleyAccumMs >= session.volleyIntervalMs) {
      session.volleyAccumMs %= session.volleyIntervalMs
      for (let k = 0; k < session.botsPerVolley; k++) {
        const casterIdx = session.botCursor % session.bots.length
        session.botCursor++
        const caster = session.bots[casterIdx]!
        // Target an opposing mage across the arena ring (or wounded ally for White Necromantic heals)
        const spellSpec = caster.spells[caster.castIndex % caster.spells.length]!
        caster.castIndex++

        let targetIdx = (casterIdx + Math.floor(session.bots.length / 2) + (session.totalSpellsCast % 3) - 1 + session.bots.length) % session.bots.length
        if (targetIdx === casterIdx) targetIdx = (casterIdx + 1) % session.bots.length
        if (spellSpec.heal) {
          // Heal lowest-HP mage in the arena
          let lowestHp = 9999
          for (let m = 0; m < session.bots.length; m++) {
            if (session.bots[m]!.hp < lowestHp) {
              lowestHp = session.bots[m]!.hp
              targetIdx = m
            }
          }
        }
        const target = session.bots[targetIdx]!

        // Ensure all 16 colleges are cycled cleanly in addition to each mage's signature college
        const activeCollege =
          session.totalSpellsCast < ALL_16_COLLEGES.length
            ? ALL_16_COLLEGES[session.collegeRotation++ % ALL_16_COLLEGES.length]!
            : caster.college

        spawnCollegeSpellVfx(
          b,
          [caster.tileX, caster.tileY],
          [target.tileX, target.tileY],
          activeCollege,
          spellSpec.name,
          { aoe: spellSpec.aoe },
        )
        session.totalSpellsCast++
        session.collegesSet.add(activeCollege)
        session.spellsSet.add(spellSpec.name)

        if (spellSpec.hazard) {
          const hazardSlot = session.totalGroundHazardsSpawned % 10
          session.totalGroundHazardsSpawned++
          spawnSpellGroundHazard(
            b,
            `arena-hazard-${hazardSlot}`,
            [target.tileX, target.tileY],
            activeCollege,
            spellSpec.name,
            3200,
            66,
          )
        }

        if (spellSpec.heal) {
          const healed = 24 + (session.totalSpellsCast % 18)
          target.hp = Math.min(target.maxHp, target.hp + healed)
          if (session.totalSpellsCast % 2 === 0) {
            spawnFloatingCombatText(b, target.tileX, target.tileY, `+${healed} HP`, 'heal')
          }
        } else {
          const dmg = 14 + (session.totalSpellsCast % 26)
          target.hp = Math.max(18, target.hp - dmg)
          if (session.totalSpellsCast % 2 === 0) {
            spawnFloatingCombatText(
              b,
              target.tileX,
              target.tileY,
              `-${dmg} ${spellSpec.name}`,
              spellSpec.aoe ? 'crit' : 'spell',
            )
          }
        }

        if (session.enableAudio && k === 0 && session.totalSpellsCast % 3 === 1) {
          playWorldSfx(b, resolveSpellSfxCue(spellSpec.name, activeCollege), [caster.tileX, caster.tileY])
        }
      }
    }

    // Orbit mages gently & refresh nameplate HP bars every ~220ms
    if (session.avatarSyncAccumMs >= 220) {
      session.avatarSyncAccumMs = 0
      const phase = (ts - session.startedAtMs) * 0.00055
      for (let i = 0; i < session.bots.length; i++) {
        const bot = session.bots[i]!
        const ang = bot.baseAngle + Math.sin(phase + i) * 0.32
        bot.tileX = Math.round(session.centerTile[0] + Math.cos(ang) * ringRadius)
        bot.tileY = Math.round(session.centerTile[1] + Math.sin(ang) * ringRadius)
        if (handles.vfx) {
          const pal = getCollegeVfxPalette(bot.college, bot.spells[0]?.name)
          const wx = (bot.tileX - bot.tileY) * 40
          const wy = (bot.tileX + bot.tileY) * 20 + 4
          handles.vfx.syncAura(`arena-aura-${bot.actorId}`, wx, wy, pal.glow, pal.primary, 48)
        }
      }
      handles.scene?.syncRemotePartyAvatars?.(
        session.bots.map(bot => ({
          actorId: bot.actorId,
          displayName: bot.displayName,
          mapId: session.mapId,
          location: [bot.tileX, bot.tileY] as const,
          hp: bot.hp,
          maxHp: bot.maxHp,
          prowling: false,
          alive: true,
        })),
        'local-hero',
        session.mapId,
      )
    }

    if (typeof requestAnimationFrame === 'function') {
      session.rafId = requestAnimationFrame(stepFrame)
    }
  }

  if (typeof requestAnimationFrame === 'function') {
    session.rafId = requestAnimationFrame(stepFrame)
  }

  b.pushLog(`Started ${botCount}-Bot Archmage Spell Arena VFX Benchmark across all 16 colleges!`)
  b.scheduleSync(0)
  return { ok: true, botCount, centerTile, mapId }
}

export function getVfxBotArenaBenchmarkReport(b: AuthoritativeGuiBridge): VfxBotArenaBenchmarkReport {
  const session = activeSessions.get(b)
  const { vfx } = getSceneHandles(b)
  const stats = vfx?.getStats?.()

  if (!session) {
    return {
      active: false,
      botCount: 0,
      elapsedMs: 0,
      totalSpellsCast: 0,
      totalGroundHazardsSpawned: 0,
      collegesExercised: [],
      spellsExercised: [],
      frameMetrics: {
        sampleCount: 0,
        avgFps: 0,
        avgFrameMs: 0,
        p50FrameMs: 0,
        p95FrameMs: 0,
        p99FrameMs: 0,
        maxFrameMs: 0,
        framesOver16_7ms: 0,
        framesOver33_3ms: 0,
      },
      vfxShaderBatch: {
        activeCount: stats?.activeCount ?? 0,
        visibleCount: stats?.visibleCount ?? 0,
        peakActiveCount: stats?.peakActiveCount ?? 0,
        totalVfxInstancesSpawned: stats?.totalSpawned ?? 0,
        drawCallsPerFrame: stats?.drawCallsPerFrame ?? 0,
        avgTickCpuMs: stats?.lastTickCpuMs ?? 0,
        maxTickCpuMs: stats?.lastTickCpuMs ?? 0,
      },
    }
  }

  const now = session.stoppedAtMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now())
  const elapsedMs = Math.max(1, Math.round(now - session.startedAtMs))
  const sorted = [...session.frameDeltasMs].sort((a, b2) => a - b2)
  const sumMs = sorted.reduce((acc, v) => acc + v, 0)
  const avgFrameMs = sorted.length > 0 ? sumMs / sorted.length : 0
  const avgFps = avgFrameMs > 0 ? 1000 / avgFrameMs : 0
  const avgTick =
    session.vfxTickSamplesMs.length > 0
      ? session.vfxTickSamplesMs.reduce((a, c) => a + c, 0) / session.vfxTickSamplesMs.length
      : (stats?.lastTickCpuMs ?? 0)

  return {
    active: session.rafId !== null,
    botCount: session.bots.length,
    elapsedMs,
    totalSpellsCast: session.totalSpellsCast,
    totalGroundHazardsSpawned: session.totalGroundHazardsSpawned,
    collegesExercised: [...session.collegesSet].sort(),
    spellsExercised: [...session.spellsSet].sort(),
    frameMetrics: {
      sampleCount: sorted.length,
      avgFps: Number(avgFps.toFixed(2)),
      avgFrameMs: Number(avgFrameMs.toFixed(3)),
      p50FrameMs: percentile(sorted, 0.5),
      p95FrameMs: percentile(sorted, 0.95),
      p99FrameMs: percentile(sorted, 0.99),
      maxFrameMs: sorted.length > 0 ? Number(sorted[sorted.length - 1]!.toFixed(3)) : 0,
      framesOver16_7ms: sorted.filter(v => v > 16.7).length,
      framesOver33_3ms: sorted.filter(v => v > 33.3).length,
    },
    vfxShaderBatch: {
      activeCount: stats?.activeCount ?? 0,
      visibleCount: stats?.visibleCount ?? 0,
      peakActiveCount: Math.max(session.peakVfxActive, stats?.peakActiveCount ?? 0),
      totalVfxInstancesSpawned: stats?.totalSpawned ?? 0,
      drawCallsPerFrame: stats?.drawCallsPerFrame ?? 0,
      avgTickCpuMs: Number(avgTick.toFixed(4)),
      maxTickCpuMs: Number(Math.max(session.maxVfxTickCpuMs, stats?.lastTickCpuMs ?? 0).toFixed(4)),
    },
  }
}

export function stopVfxBotArenaBenchmark(b: AuthoritativeGuiBridge): VfxBotArenaBenchmarkReport {
  const session = activeSessions.get(b)
  if (session) {
    if (session.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(session.rafId)
    }
    session.rafId = null
    session.stoppedAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
  }
  const report = getVfxBotArenaBenchmarkReport(b)
  if (session) {
    const { scene, vfx } = getSceneHandles(b)
    for (const bot of session.bots) {
      vfx?.clearAura(`arena-aura-${bot.actorId}`)
    }
    for (let h = 0; h < 10; h++) {
      vfx?.clearAura(`arena-hazard-${h}`)
    }
    scene?.disposeRemotePartyAvatars?.()
    activeSessions.delete(b)
  }
  return report
}
