// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * In-Game Autonomous Bot Autopilot + Local LLM Strategic Advisor HUD.
 *
 * Allows toggling a live autonomous Reactive BT + Local LLM bot directly from
 * the in-game Dev Toolbar so the player/developer can watch the bot play, explore,
 * talk, loot, fight, and report QA anomalies in real time.
 */
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import { ArcanumBotNavGrid, type TilePoint } from './bot-nav-grid'
import { getHeroTile } from './combat-vfx-overlay'
import { LocalLlmBotAdvisor, type BotStrategicGoal } from './local-llm-bot-advisor'

interface InGameBotState {
  enabled: boolean
  timerId: number | null
  busy: boolean
  ticks: number
  exploredCells: Set<string>
  talkedNpcs: Set<string>
  lootedIds: Set<string>
  interactedIds: Set<string>
  activeLeaf: string
  lastAction: string
  anomalies: string[]
  lastTile: readonly [number, number] | null
  lastMapId: string
  lastWalkTarget: TilePoint | null
  stagnantTicks: number
  unstuckAttempts: number
  exploreIdx: number
  lastQuestSig: string
  navGrid: ArcanumBotNavGrid | null
  advisor: LocalLlmBotAdvisor
}

const BOT_HUD_ID = 'oa-bot-autopilot-hud'
const HOSTILE_RE =
  /wolf|kite|rat|zombie|skeleton|ghoul|spider|bear|boar|molochean|assassin|stalker|beast|demon|elemental|bandit|ogre|golem|orc/i

function createDefaultAdvisor(): LocalLlmBotAdvisor {
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const url = params?.get('botLlmUrl') ?? undefined
  const model = params?.get('botLlmModel') ?? undefined
  const advisor = new LocalLlmBotAdvisor({
    ...(url ? { endpointUrl: url } : {}),
    ...(model ? { model } : {}),
  })
  if (url || params?.get('botLlm') === '1') {
    advisor.enabled = true
  }
  return advisor
}

const botState: InGameBotState = {
  enabled: false,
  timerId: null,
  busy: false,
  ticks: 0,
  exploredCells: new Set(),
  talkedNpcs: new Set(),
  lootedIds: new Set(),
  interactedIds: new Set(),
  activeLeaf: 'idle',
  lastAction: 'idle',
  anomalies: [],
  lastTile: null,
  lastMapId: '',
  lastWalkTarget: null,
  stagnantTicks: 0,
  unstuckAttempts: 0,
  exploreIdx: 0,
  lastQuestSig: '',
  navGrid: null,
  advisor: createDefaultAdvisor(),
}

function getBridge(): AuthoritativeGuiBridge | null {
  return ((globalThis as { __oaGuiBridge?: AuthoritativeGuiBridge }).__oaGuiBridge ?? null)
}

export function isBotAutopilotEnabled(): boolean {
  return botState.enabled
}

export function isBotLlmAdvisorEnabled(): boolean {
  return botState.advisor.enabled
}

export function getBotAutopilotStatus(): {
  readonly enabled: boolean
  readonly llmEnabled: boolean
  readonly llmModel: string | null
  readonly llmError: string | null
  readonly activeLeaf: string
  readonly lastAction: string
  readonly goal: BotStrategicGoal | null
  readonly ticks: number
  readonly exploredCells: number
  readonly anomalyCount: number
} {
  return {
    enabled: botState.enabled,
    llmEnabled: botState.advisor.enabled,
    llmModel: botState.advisor.activeModel,
    llmError: botState.advisor.lastError,
    activeLeaf: botState.activeLeaf,
    lastAction: botState.lastAction,
    goal: botState.advisor.currentGoal,
    ticks: botState.ticks,
    exploredCells: botState.exploredCells.size,
    anomalyCount: botState.anomalies.length,
  }
}

export function toggleBotLlmAdvisor(): boolean {
  botState.advisor.enabled = !botState.advisor.enabled
  if (botState.advisor.enabled) {
    void botState.advisor.discoverLocalServer().then(() => renderBotHud())
  }
  const b = getBridge()
  b?.pushLog(
    botState.advisor.enabled
      ? 'Autonomous Bot: Local LLM Strategic Advisor ENABLED (Strata :8080 → Ollama :11434 → LM Studio :1234).'
      : 'Autonomous Bot: Local LLM Strategic Advisor disabled (pure Reactive BT mode).',
  )
  renderBotHud()
  return botState.advisor.enabled
}

export function startBotAutopilot(): void {
  if (botState.enabled) return
  botState.enabled = true
  botState.activeLeaf = 'starting'
  botState.lastAction = 'Autopilot engaged'
  if (botState.advisor.enabled) {
    void botState.advisor.discoverLocalServer().then(() => renderBotHud())
  }
  const b = getBridge()
  b?.pushLog('Autonomous Bot Autopilot ENGAGED.')
  renderBotHud()
  if (typeof window !== 'undefined' && botState.timerId === null) {
    botState.timerId = window.setInterval(() => {
      void tickInGameBot()
    }, 950)
  }
}

export function stopBotAutopilot(): void {
  botState.enabled = false
  botState.busy = false
  if (botState.timerId !== null && typeof window !== 'undefined') {
    window.clearInterval(botState.timerId)
    botState.timerId = null
  }
  if (typeof document !== 'undefined') {
    document.getElementById(BOT_HUD_ID)?.remove()
  }
  getBridge()?.pushLog('Autonomous Bot Autopilot STOPPED.')
}

export function toggleBotAutopilot(): boolean {
  if (botState.enabled) {
    stopBotAutopilot()
    return false
  }
  startBotAutopilot()
  return true
}

function renderBotHud(): void {
  if (typeof document === 'undefined') return
  if (!botState.enabled) {
    document.getElementById(BOT_HUD_ID)?.remove()
    return
  }
  let el = document.getElementById(BOT_HUD_ID)
  if (!el) {
    el = document.createElement('div')
    el.id = BOT_HUD_ID
    el.style.position = 'fixed'
    el.style.top = '56px'
    el.style.right = '14px'
    el.style.zIndex = '900'
    el.style.width = '264px'
    el.style.padding = '8px 10px'
    el.style.borderRadius = '6px'
    el.style.border = '1px solid #8c6d3a'
    el.style.background = 'rgba(14, 11, 8, 0.9)'
    el.style.color = '#f2e5c6'
    el.style.fontFamily = 'Georgia, "Times New Roman", serif'
    el.style.fontSize = '11px'
    el.style.lineHeight = '1.35'
    el.style.boxShadow = '0 4px 16px rgba(0,0,0,0.7)'
    document.body.appendChild(el)
  }
  const llmTag = botState.advisor.enabled
    ? botState.advisor.activeModel
      ? `<span style="color:#7cf29c">${botState.advisor.activeProvider ?? 'LLM'}: ${botState.advisor.activeModel}</span>`
      : `<span style="color:#f5c56b">LLM: offline (BT fallback)</span>`
    : `<span style="color:#a99b7c">Mode: Reactive BT</span>`
  const goalLine = botState.advisor.currentGoal
    ? `<div style="color:#b8d7ff;margin-top:2px">Goal: <strong>${botState.advisor.currentGoal.goal}</strong>${botState.advisor.currentGoal.targetName ? ` (${botState.advisor.currentGoal.targetName})` : ''}</div>`
    : ''
  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #4d3b1f;padding-bottom:4px;margin-bottom:4px">
      <strong style="color:#ffd880">Bot Autopilot</strong>
      ${llmTag}
    </div>
    <div>Leaf: <span style="color:#fff">${botState.activeLeaf}</span></div>
    <div style="color:#cfc2a4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${botState.lastAction}</div>
    ${goalLine}
    <div style="display:flex;justify-content:space-between;margin-top:4px;color:#b8aa8c;font-size:10px">
      <span>Ticks: ${botState.ticks}</span>
      <span>Cells: ${botState.exploredCells.size}</span>
      <span>QA Issues: ${botState.anomalies.length}</span>
    </div>
  `
}

async function tickInGameBot(): Promise<void> {
  if (!botState.enabled || botState.busy) return
  const b = getBridge()
  if (!b || b.disposed) {
    stopBotAutopilot()
    return
  }
  const paused = Boolean((b.client as unknown as { pauseState?: { paused?: boolean } }).pauseState?.paused)
  if (paused) return

  botState.busy = true
  botState.ticks++
  try {
    const vm = b.controller.viewModel
    const heroTile = getHeroTile(b)
    const mapId = String((b.client as unknown as { map?: { id?: string } }).map?.id ?? 'Arcanum1-024-fixed')
    if (mapId !== botState.lastMapId || !botState.navGrid || !botState.navGrid.inBoundsTile(heroTile[0], heroTile[1])) {
      botState.lastMapId = mapId
      botState.navGrid = ArcanumBotNavGrid.createCentered(heroTile[0], heroTile[1], 64)
      botState.stagnantTicks = 0
      botState.lastWalkTarget = null
    }
    botState.exploredCells.add(`${mapId}:${Math.floor(heroTile[0] / 4)},${Math.floor(heroTile[1] / 4)}`)

    // Reset talked-NPC cache when quest log advances so bot revisits quest-givers
    const questSig = (vm.snapshot?.sharedQuests ?? []).map(q => `${q.title}:${q.status ?? ''}`).join('|')
    if (botState.lastQuestSig && questSig !== botState.lastQuestSig) {
      botState.talkedNpcs.clear()
    }
    botState.lastQuestSig = questSig

    if (botState.lastTile) {
      const moved = Math.hypot(heroTile[0] - botState.lastTile[0], heroTile[1] - botState.lastTile[1])
      if (moved < 0.4 && (botState.activeLeaf.startsWith('Explore:') || botState.activeLeaf.startsWith('Unstuck:'))) {
        botState.stagnantTicks++
        if (botState.lastWalkTarget && botState.navGrid) {
          botState.navGrid.setStaticBlocked(botState.lastWalkTarget.x, botState.lastWalkTarget.y, true)
        }
        if (botState.stagnantTicks === 3) {
          botState.anomalies.push(`stuck@${mapId}[${heroTile[0]},${heroTile[1]}]`)
        }
      } else {
        botState.stagnantTicks = 0
      }
    }
    botState.lastTile = heroTile

    // 1. Handle active loot window
    if (b.activeWindow === 'loot') {
      botState.activeLeaf = 'Loot:TakeAll'
      botState.lastAction = 'Taking all loot from container'
      await b.lootCurrentContainer('take-all').catch(() => {})
      b.closeAllModalWindows()
      renderBotHud()
      return
    }

    // 2. Handle active retail dialogue
    const dlg = b.resolveRetailDialogueNode()
    if (dlg) {
      botState.talkedNpcs.add(dlg.npcName.toLowerCase())
      botState.activeLeaf = `Dialogue:${dlg.npcName}`
      const opts = dlg.options
      if (opts.length === 0) {
        botState.anomalies.push(`empty_dialogue@${dlg.npcName}`)
        b.activeRetailDialogue = null
        b.scheduleSync(0)
      } else {
        let pick = opts.findIndex(o => /join|come with|help|yes|gladly/i.test(o.text))
        if (botState.advisor.enabled && !botState.advisor.backoffDisabled && opts.length > 1) {
          const llmChoice = await botState.advisor
            .chooseDialogueOption({
              npcName: dlg.npcName,
              npcText: dlg.npcText ?? '',
              options: opts.map((o, idx) => ({ index: idx, text: o.text })),
              activeQuests: (vm.snapshot?.sharedQuests ?? []).slice(0, 4).map(q => q.title),
            })
            .catch(() => null)
          if (llmChoice) pick = llmChoice.index
        }
        const chosenIdx = pick >= 0 ? pick : 0
        const chosen = opts[chosenIdx]!
        botState.lastAction = `Reply to ${dlg.npcName}: ${chosen.text.slice(0, 32)}`
        const btn = document.querySelectorAll<HTMLButtonElement>('[data-retail-dlg-target]')[chosenIdx]
        if (btn) btn.click()
        else b.activeRetailDialogue = null
      }
      renderBotHud()
      return
    }

    // 3. Close stray modals
    if (b.activeWindow !== 'none') {
      botState.activeLeaf = `Close:${b.activeWindow}`
      botState.lastAction = `Closing ${b.activeWindow}`
      b.closeAllModalWindows()
      renderBotHud()
      return
    }

    // 4. Survival heal
    if (vm.healthVial.current < vm.healthVial.max * 0.55) {
      const salve = b.getUnifiedInventoryItems().find(i => /salve|heal|potion|elixir/i.test(i.label))
      if (salve) {
        botState.activeLeaf = `Heal:${salve.label}`
        botState.lastAction = `Using ${salve.label}`
        await b.dispatchGameplay('use-consumable', { item: salve.id, hpRestore: 10 }).catch(() => {})
        renderBotHud()
        return
      }
    }

    // 5. Gather nearby world entities
    const clientAny = b.client as unknown as {
      map?: { entities?: Array<Record<string, unknown>>; objects?: Array<Record<string, unknown>> }
      movePlayerTo?: (dest: [number, number]) => Promise<unknown>
    }
    const pool = (clientAny.map?.entities ?? clientAny.map?.objects ?? []) as Array<Record<string, unknown>>
    const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
    const enemies: Array<{ id: string; name: string; dist: number }> = []
    const npcs: Array<{ id: string; name: string; dist: number }> = []
    const loots: Array<{ id: string; name: string; dist: number }> = []
    const portals: Array<{ id: string; name: string; dist: number }> = []

    for (const ent of pool) {
      if (followers.has(ent)) continue
      const base = ent.base as
        | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
        | undefined
      if (!base?.location || base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
      const id = String(ent.sourcePath ?? ent.id ?? '')
      if (!id) continue
      const dist = Math.hypot((base.location.x ?? 0) - heroTile[0], (base.location.y ?? 0) - heroTile[1])
      if (dist > 16) continue
      const name = b.resolveEntityDisplayName(ent)
      const dead = (b.retailCombatStats.get(id)?.hp ?? 1) <= 0 || Boolean((ent.critter as { deathTime?: number } | undefined)?.deathTime)
      if (base.type === 'Npc') {
        if (dead) {
          if (!botState.lootedIds.has(id)) loots.push({ id, name, dist })
        } else if (HOSTILE_RE.test(name)) {
          enemies.push({ id, name, dist })
        } else if (!botState.talkedNpcs.has(name.toLowerCase())) {
          npcs.push({ id, name, dist })
        }
      } else if (base.type === 'Container' || /^(Weapon|Armor|Food|Generic|Gold|Key|Scroll)$/i.test(base.type ?? '')) {
        if (!botState.lootedIds.has(id) && dist <= 12) loots.push({ id, name, dist })
      } else if (base.type === 'Portal' && !botState.interactedIds.has(id) && dist <= 10) {
        portals.push({ id, name, dist })
      }
    }
    enemies.sort((a, c) => a.dist - c.dist)
    npcs.sort((a, c) => a.dist - c.dist)
    loots.sort((a, c) => a.dist - c.dist)
    portals.sort((a, c) => a.dist - c.dist)

    // Query Local LLM Strategic Advisor asynchronously when enabled
    botState.advisor.maybeRequestGoal(
      {
        mapId,
        heroName: b.heroIdentity.name,
        hp: vm.healthVial.current,
        maxHp: vm.healthVial.max,
        fatigue: vm.fatigueVial.current,
        maxFatigue: vm.fatigueVial.max,
        tile: heroTile,
        activeQuests: (vm.snapshot?.sharedQuests ?? []).slice(0, 4).map(q => q.title),
        nearbyEnemies: enemies.slice(0, 4).map(e => e.name),
        nearbyNpcs: npcs.slice(0, 4).map(n => n.name),
        nearbyLoot: loots.slice(0, 4).map(l => l.name),
        nearbyPortals: portals.slice(0, 3).map(p => p.name),
        recentLog: b.actionLog.slice(-3),
        stuckHint: botState.stagnantTicks >= 2,
      },
      botState.stagnantTicks >= 2,
    )

    // Honor Local LLM strategic goal if still fresh (< 18s)
    const goal =
      botState.advisor.currentGoal && Date.now() - botState.advisor.currentGoal.issuedAtMs < 18000
        ? botState.advisor.currentGoal
        : null

    // 6. Combat priority (or LLM fight_enemies)
    if (enemies.length > 0 && (!goal || goal.goal === 'fight_enemies' || enemies[0]!.dist <= 7)) {
      const target =
        (goal?.targetName ? enemies.find(e => e.name.toLowerCase().includes(goal.targetName!.toLowerCase())) : null) ??
        enemies[0]!
      botState.activeLeaf = `Combat:${target.name}`
      botState.lastAction = `Attacking ${target.name} (${target.dist.toFixed(1)}t)`
      await b.attackWorldEntity(target.id).catch(() => {})
      renderBotHud()
      return
    }

    // 7. Loot priority (or LLM loot_items)
    if (loots.length > 0 && (!goal || goal.goal === 'loot_items' || goal.goal === 'explore')) {
      const item =
        (goal?.targetName ? loots.find(l => l.name.toLowerCase().includes(goal.targetName!.toLowerCase())) : null) ??
        loots[0]!
      botState.lootedIds.add(item.id)
      botState.activeLeaf = `Loot:${item.name}`
      botState.lastAction = `Looting ${item.name}`
      await b.interactWithWorldEntity(item.id).catch(() => {})
      renderBotHud()
      return
    }

    // 8. Talk to unvisited NPC (or LLM talk_to_npc)
    if (npcs.length > 0 && (!goal || goal.goal === 'talk_to_npc' || goal.goal === 'explore')) {
      const npc =
        (goal?.targetName ? npcs.find(n => n.name.toLowerCase().includes(goal.targetName!.toLowerCase())) : null) ??
        npcs[0]!
      botState.talkedNpcs.add(npc.name.toLowerCase())
      botState.activeLeaf = `Talk:${npc.name}`
      botState.lastAction = `Talking to ${npc.name}`
      await b.interactWithWorldEntity(npc.id).catch(() => {})
      renderBotHud()
      return
    }

    // 9. Unstuck escape or NavGrid BFS Frontier explore walk
    let destX = heroTile[0]
    let destY = heroTile[1]
    if (botState.stagnantTicks >= 2 && botState.navGrid) {
      botState.stagnantTicks = 0
      botState.unstuckAttempts++
      const esc = botState.navGrid.findEscapeTile(heroTile[0], heroTile[1], botState.unstuckAttempts)
      if (esc) {
        destX = esc.x
        destY = esc.y
        botState.activeLeaf = 'Unstuck:NavEscape'
        botState.lastAction = `Unstuck escape -> [${destX},${destY}]`
      }
    }
    if (destX === heroTile[0] && destY === heroTile[1]) {
      const frontier = botState.navGrid?.findNearestFrontier(
        mapId,
        heroTile[0],
        heroTile[1],
        botState.exploredCells,
        4,
      )
      if (frontier) {
        const pathRes = botState.navGrid?.findPath(heroTile[0], heroTile[1], frontier.x, frontier.y, false)
        const nextPt = pathRes?.path[0] ?? frontier
        destX = heroTile[0] + Math.max(-7, Math.min(7, nextPt.x - heroTile[0]))
        destY = heroTile[1] + Math.max(-7, Math.min(7, nextPt.y - heroTile[1]))
        botState.activeLeaf = 'Explore:NavFrontier'
        botState.lastAction = `Nav frontier -> [${destX},${destY}]`
      } else {
        const dirs: ReadonlyArray<readonly [number, number]> = [
          [5, 0],
          [0, 5],
          [-5, 0],
          [0, -5],
          [4, 4],
          [-4, 4],
          [-4, -4],
          [4, -4],
        ]
        const [dx, dy] = dirs[botState.exploreIdx++ % dirs.length]!
        destX = heroTile[0] + dx
        destY = heroTile[1] + dy
        botState.activeLeaf = 'Explore:Frontier'
        botState.lastAction = `Exploring (${dx > 0 ? '+' : ''}${dx}, ${dy > 0 ? '+' : ''}${dy})`
      }
    }
    botState.lastWalkTarget = { x: destX, y: destY }
    if (typeof clientAny.movePlayerTo === 'function') {
      await Promise.race([
        clientAny.movePlayerTo([destX, destY]),
        new Promise(r => setTimeout(r, 2600)),
      ]).catch(() => {})
    }
    renderBotHud()
  } finally {
    botState.busy = false
  }
}
