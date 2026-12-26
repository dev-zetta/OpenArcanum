// SPDX-License-Identifier: GPL-3.0-or-later
import { jsPanel, type Panel } from 'jspanel4'
import type { GameplaySnapshot, BetaWorldTargetInfo } from '@openarcanum/agate/browser'
import type { DataStatus, GameClient } from '../types/runtime'
import {
  isBotAutopilotEnabled,
  isBotLlmAdvisorEnabled,
  toggleBotAutopilot,
  toggleBotLlmAdvisor,
} from './gui-bridge/actions/in-game-bot-autopilot'

export interface UiExtensionContext {
  readonly running: boolean
  readonly dataStatus: DataStatus
  readonly client: GameClient | null
  readonly snapshot: GameplaySnapshot | null
  readonly selectedTarget: BetaWorldTargetInfo | null
  readonly sendBetaCommand: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly toggleSpriteHud: () => void
  readonly isSpriteHudHidden: () => boolean
  readonly toggleCanvasGrid: () => void
  readonly isCanvasGridEnabled: () => boolean
  readonly startOrStopGame: () => Promise<unknown>
  readonly softReloadApp?: () => Promise<void>
  readonly toggleWorldEditor?: () => Promise<void> | void
  readonly isWorldEditorActive?: () => boolean
}

export interface CustomPanelDefinition {
  readonly id: string
  readonly title: string
  readonly category: 'debug' | 'editor' | 'console' | 'ui' | 'mod'
  readonly shortcut?: string
  readonly width?: number
  readonly height?: number
  readonly position?: string
  readonly availableInLauncher?: boolean
  readonly render: (body: HTMLElement, getContext: () => UiExtensionContext) => (() => void) | void
}

export interface CustomToolbarToggle {
  readonly id: string
  readonly label: string
  readonly tooltip: string
  readonly isActive: (ctx: UiExtensionContext) => boolean
  readonly onToggle: (ctx: UiExtensionContext) => void
}

export interface CustomMenuItem {
  readonly id: string
  readonly menu: 'engine' | 'panels' | 'overlays' | 'mods'
  readonly label: string
  readonly shortcut?: string
  readonly requiresRunning?: boolean
  readonly onSelect: (ctx: UiExtensionContext) => void
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function isolatePanelEvents(element: HTMLElement): void {
  const stopMouse = (e: Event) => {
    e.stopPropagation()
  }
  for (const evt of ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel', 'pointerdown', 'pointerup']) {
    element.addEventListener(evt, stopMouse)
  }
  element.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'F2' || e.key === 'F3' || e.key === 'F4' || e.key === 'F6' || e.key === 'F7' || e.key === 'F12')
      return
    e.stopPropagation()
  })
}

export class UiExtensionRegistry {
  private readonly panels = new Map<string, CustomPanelDefinition>()
  private readonly openPanels = new Map<string, { panel: Panel; body: HTMLElement; cleanup?: () => void }>()
  private readonly toggles = new Map<string, CustomToolbarToggle>()
  private readonly menuItems = new Map<string, CustomMenuItem>()
  private readonly listeners = new Set<() => void>()
  private contextProvider: () => UiExtensionContext

  private videoRecordingActive = false

  constructor(contextProvider: () => UiExtensionContext) {
    this.contextProvider = contextProvider
    this.registerBuiltInPanels()
    this.registerBuiltInMenuAndToggles()
  }

  setContextProvider(provider: () => UiExtensionContext): void {
    this.contextProvider = provider
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    for (const listener of this.listeners) listener()
  }

  registerPanel(definition: CustomPanelDefinition): void {
    this.panels.set(definition.id, definition)
    this.notify()
  }

  unregisterPanel(id: string): void {
    this.closePanel(id)
    this.panels.delete(id)
    this.notify()
  }

  registerToggle(toggle: CustomToolbarToggle): void {
    this.toggles.set(toggle.id, toggle)
    this.notify()
  }

  registerMenuItem(item: CustomMenuItem): void {
    this.menuItems.set(item.id, item)
    this.notify()
  }

  listPanels(): readonly CustomPanelDefinition[] {
    return [...this.panels.values()]
  }

  listToggles(): readonly CustomToolbarToggle[] {
    return [...this.toggles.values()]
  }

  listMenuItems(menu: CustomMenuItem['menu']): readonly CustomMenuItem[] {
    return [...this.menuItems.values()].filter(i => i.menu === menu)
  }

  isPanelOpen(id: string): boolean {
    return this.openPanels.has(id)
  }

  togglePanel(id: string): void {
    if (this.openPanels.has(id)) {
      this.closePanel(id)
    } else {
      this.openPanel(id)
    }
  }

  openPanel(id: string): void {
    const def = this.panels.get(id)
    if (!def) return
    const existing = this.openPanels.get(id)
    if (existing) {
      existing.panel.front()
      return
    }

    const body = document.createElement('div')
    body.className = 'oa-tool-panel-body'
    body.setAttribute('data-oa-tool-panel-body', id)

    const panel = jsPanel.create({
      headerTitle: `${def.title}${def.shortcut ? ` (${def.shortcut})` : ''}`,
      headerControls: { maximize: 'remove', smallify: 'add' },
      position: def.position ?? 'right-top -18 54',
      contentSize: { width: def.width ?? 420, height: def.height ?? 380 },
      content: body,
      theme: 'dark',
      dragit: { snap: false },
      resizeit: { minWidth: 280, minHeight: 180 },
      contentOverflow: 'auto',
      onbeforeclose: () => {
        const entry = this.openPanels.get(id)
        if (entry) {
          this.openPanels.delete(id)
          try {
            entry.cleanup?.()
          } catch {
            /* ignore */
          }
          this.notify()
        }
        return true
      },
    })

    panel.classList.add('oa-dev-jspanel')
    panel.setAttribute('data-oa-tool-panel', id)
    panel.style.zIndex = '12000'
    isolatePanelEvents(panel)

    const cleanup = def.render(body, () => this.contextProvider()) ?? undefined
    this.openPanels.set(id, { panel, body, cleanup })
    this.notify()
  }

  closePanel(id: string): void {
    const entry = this.openPanels.get(id)
    if (!entry) return
    this.openPanels.delete(id)
    try {
      entry.cleanup?.()
    } catch {
      /* ignore */
    }
    try {
      entry.panel.close()
    } catch {
      entry.panel.remove()
    }
    this.notify()
  }

  closeAllPanels(): void {
    for (const id of [...this.openPanels.keys()]) {
      this.closePanel(id)
    }
  }

  dispose(): void {
    this.closeAllPanels()
    this.listeners.clear()
  }

  private registerBuiltInMenuAndToggles(): void {
    this.registerMenuItem({
      id: 'engine-start-stop',
      menu: 'engine',
      label: 'Start / Stop Session',
      onSelect: ctx => {
        void ctx.startOrStopGame()
      },
    })
    this.registerMenuItem({
      id: 'engine-pause',
      menu: 'engine',
      label: 'Pause / Resume Authority',
      requiresRunning: true,
      onSelect: ctx => {
        if (ctx.client) {
          const paused = ctx.client.pauseState?.paused === true
          void ctx.client.setPaused(!paused)
        }
      },
    })
    this.registerMenuItem({
      id: 'engine-ckpt-save',
      menu: 'engine',
      label: 'Save Dev Checkpoint',
      requiresRunning: true,
      onSelect: ctx => {
        void ctx.client?.saveCheckpoint()
      },
    })
    this.registerMenuItem({
      id: 'engine-ckpt-load',
      menu: 'engine',
      label: 'Load Dev Checkpoint',
      requiresRunning: true,
      onSelect: ctx => {
        void ctx.client?.loadCheckpoint()
      },
    })
    this.registerMenuItem({
      id: 'engine-soft-reload',
      menu: 'engine',
      label: 'Soft Reload App',
      shortcut: 'Ctrl+Shift+R',
      onSelect: ctx => {
        void ctx.softReloadApp?.()
      },
    })
    this.registerMenuItem({
      id: 'engine-close-panels',
      menu: 'engine',
      label: 'Close All Tool Panels',
      onSelect: () => this.closeAllPanels(),
    })
    this.registerMenuItem({
      id: 'engine-worlded',
      menu: 'engine',
      label: 'Toggle WorldEd Studio (Mods & World Editor)',
      shortcut: 'F4',
      requiresRunning: false,
      onSelect: ctx => {
        void ctx.toggleWorldEditor?.()
      },
    })
    this.registerMenuItem({
      id: 'engine-video-profile',
      menu: 'engine',
      label: 'Start / Stop Video + MicroProfiler Capture',
      requiresRunning: true,
      onSelect: () => {
        void this.toggleVideoProfileCapture()
      },
    })

    this.registerToggle({
      id: 'toggle-bot-autopilot',
      label: 'Bot',
      tooltip: 'Toggle Autonomous Player Bot Autopilot (Reactive BT + Utility AI)',
      isActive: () => isBotAutopilotEnabled(),
      onToggle: () => {
        toggleBotAutopilot()
      },
    })
    this.registerToggle({
      id: 'toggle-bot-llm',
      label: 'Local AI',
      tooltip: 'Toggle Local LLM Strategic Advisor (Strata :8080 / Ollama :11434 / LM Studio :1234)',
      isActive: () => isBotLlmAdvisorEnabled(),
      onToggle: () => {
        toggleBotLlmAdvisor()
      },
    })
    this.registerToggle({
      id: 'toggle-video-profile',
      label: '● REC',
      tooltip: 'Record Synchronized Gameplay Video (.mp4) + 3-Lane MicroProfiler (.trace.json)',
      isActive: () => this.videoRecordingActive,
      onToggle: () => {
        void this.toggleVideoProfileCapture()
      },
    })
    this.registerToggle({
      id: 'toggle-worlded',
      label: 'Mods & WorldEd [F4]',
      tooltip: 'Toggle In-Game WorldEd Studio & Modding Pipeline [F4]',
      isActive: ctx => Boolean(ctx.isWorldEditorActive?.()),
      onToggle: ctx => {
        void ctx.toggleWorldEditor?.()
      },
    })
    this.registerToggle({
      id: 'toggle-grid',
      label: 'Grid',
      tooltip: 'Toggle isometric tile / sector debug overlay on canvas',
      isActive: ctx => ctx.isCanvasGridEnabled(),
      onToggle: ctx => ctx.toggleCanvasGrid(),
    })
    this.registerToggle({
      id: 'toggle-hud',
      label: 'HUD',
      tooltip: 'Show / Hide authentic sprite HUD for unobstructed viewport or capture',
      isActive: ctx => !ctx.isSpriteHudHidden(),
      onToggle: ctx => ctx.toggleSpriteHud(),
    })
    this.registerToggle({
      id: 'toggle-pause',
      label: 'Pause',
      tooltip: 'Pause / Resume local authoritative simulation',
      isActive: ctx => Boolean(ctx.running && ctx.client?.pauseState?.paused),
      onToggle: ctx => {
        if (ctx.running && ctx.client) {
          void ctx.client.setPaused(!(ctx.client.pauseState?.paused === true))
        }
      },
    })
  }

  private async toggleVideoProfileCapture(): Promise<void> {
    const ctl = (
      globalThis as {
        openArcanumDesktop?: { videoProfileControl?: (action: 'status' | 'start' | 'stop') => Promise<unknown> }
      }
    ).openArcanumDesktop?.videoProfileControl
    const bridge = (
      globalThis as { __oaGuiBridge?: { pushLog?: (msg: string) => void; scheduleSync?: (ms: number) => void } }
    ).__oaGuiBridge
    if (typeof ctl !== 'function') {
      bridge?.pushLog?.('Video+MicroProfiler recorder requires the OpenArcanum Electron desktop host.')
      bridge?.scheduleSync?.(0)
      return
    }
    try {
      const status = (await ctl('status')) as { active?: boolean } | null
      if (status?.active) {
        const res = (await ctl('stop')) as {
          capturedFrames?: number
          files?: { videoMp4?: string; traceJson?: string }
        } | null
        this.videoRecordingActive = false
        this.notify()
        bridge?.pushLog?.(
          `Saved Video+MicroProfiler capture (${res?.capturedFrames ?? 0} frames): ${res?.files?.videoMp4 ?? 'recordings/'}`,
        )
        bridge?.scheduleSync?.(0)
      } else {
        const res = (await ctl('start')) as { name?: string; fps?: number } | null
        this.videoRecordingActive = true
        this.notify()
        bridge?.pushLog?.(
          `Recording Gameplay Video + 3-Lane MicroProfiler (${res?.name ?? 'capture'} @ ${res?.fps ?? 10} fps)...`,
        )
        bridge?.scheduleSync?.(0)
      }
    } catch (err) {
      this.videoRecordingActive = false
      this.notify()
      bridge?.pushLog?.(`Video+MicroProfiler error: ${err instanceof Error ? err.message : String(err)}`)
      bridge?.scheduleSync?.(0)
    }
  }

  private registerBuiltInPanels(): void {
    // 1. Runtime & .oamod Archive Debugger (`F2`)
    this.registerPanel({
      id: 'runtime-debugger',
      title: 'Runtime & .oamod Debugger',
      category: 'debug',
      shortcut: 'F2',
      width: 410,
      height: 360,
      position: 'left-top 14 54',
      availableInLauncher: true,
      render: (body, getContext) => {
        let frames = 0
        let lastFpsTs = performance.now()
        let fps = 60
        let rafId = 0
        const tick = (now: number) => {
          frames++
          if (now - lastFpsTs >= 1000) {
            fps = Math.round((frames * 1000) / (now - lastFpsTs))
            frames = 0
            lastFpsTs = now
          }
          rafId = requestAnimationFrame(tick)
        }
        rafId = requestAnimationFrame(tick)

        body.innerHTML = `
          <div class="oa-tool-section">
            <div class="oa-tool-kv"><span>Session State</span><strong data-dbg-field="session"></strong></div>
            <div class="oa-tool-kv"><span>FPS</span><strong data-dbg-field="fps"></strong></div>
            <div class="oa-tool-kv"><span>Data Format</span><strong data-dbg-field="format"></strong></div>
            <div class="oa-tool-kv"><span>Data Path</span><code data-dbg-field="path"></code></div>
            <div class="oa-tool-kv"><span>Active Map</span><strong data-dbg-field="map"></strong></div>
            <div class="oa-tool-kv"><span>Player Actor</span><code data-dbg-field="actor"></code></div>
            <div class="oa-tool-kv"><span>Tile / Sector</span><code data-dbg-field="tile"></code></div>
            <div class="oa-tool-kv"><span>Combat / Clock</span><span data-dbg-field="clock"></span></div>
          </div>
          <div class="oa-tool-actions">
            <button type="button" class="oa-tool-btn" data-dbg-act="pause">Pause Server</button>
            <button type="button" class="oa-tool-btn" data-dbg-act="save-ckpt">Save Checkpoint</button>
            <button type="button" class="oa-tool-btn" data-dbg-act="load-ckpt">Load Checkpoint</button>
            <button type="button" class="oa-tool-btn" data-dbg-act="refresh">Sync Snapshot</button>
          </div>`

        const fieldSession = body.querySelector<HTMLElement>('[data-dbg-field="session"]')!
        const fieldFps = body.querySelector<HTMLElement>('[data-dbg-field="fps"]')!
        const fieldFormat = body.querySelector<HTMLElement>('[data-dbg-field="format"]')!
        const fieldPath = body.querySelector<HTMLElement>('[data-dbg-field="path"]')!
        const fieldMap = body.querySelector<HTMLElement>('[data-dbg-field="map"]')!
        const fieldActor = body.querySelector<HTMLElement>('[data-dbg-field="actor"]')!
        const fieldTile = body.querySelector<HTMLElement>('[data-dbg-field="tile"]')!
        const fieldClock = body.querySelector<HTMLElement>('[data-dbg-field="clock"]')!
        const btnPause = body.querySelector<HTMLButtonElement>('[data-dbg-act="pause"]')!
        const btnSave = body.querySelector<HTMLButtonElement>('[data-dbg-act="save-ckpt"]')!
        const btnLoad = body.querySelector<HTMLButtonElement>('[data-dbg-act="load-ckpt"]')!
        const btnRefresh = body.querySelector<HTMLButtonElement>('[data-dbg-act="refresh"]')!

        btnPause.addEventListener('click', () => {
          const ctx = getContext()
          if (ctx.client) void ctx.client.setPaused(!(ctx.client.pauseState?.paused === true))
        })
        btnSave.addEventListener('click', () => {
          void getContext().client?.saveCheckpoint()
        })
        btnLoad.addEventListener('click', () => {
          void getContext().client?.loadCheckpoint()
        })
        btnRefresh.addEventListener('click', () => {
          void getContext().sendBetaCommand('beta-state')
        })

        const update = () => {
          const ctx = getContext()
          const ds = ctx.dataStatus
          const snap = ctx.snapshot
          const playerId = ctx.client?.player?.id ?? '—'
          const actor = ctx.client?.authorityState?.actors?.find(a => a.id === playerId)
          const loc = (actor as { location?: readonly [number, number] } | undefined)?.location
          const tileStr = loc
            ? `[${loc[0]}, ${loc[1]}] (Sector [${Math.floor(loc[0] / 64)}, ${Math.floor(loc[1] / 64)}])`
            : '—'

          fieldSession.textContent = ctx.running ? 'In-Game (Authoritative)' : 'Main Launcher'
          fieldFps.textContent = `${fps} fps`
          fieldFormat.textContent = ds.oamodModule
            ? '.oamod + .fbcache (FlatBuffers)'
            : ds.ownedModule
              ? 'Clean-Room Workshop'
              : 'Local Data'
          fieldPath.textContent = ds.dataPath
          fieldMap.textContent = ctx.client?.authorityState?.mapId ?? ds.mapId ?? '—'
          fieldActor.textContent = playerId
          fieldTile.textContent = tileStr
          fieldClock.textContent = snap
            ? `${snap.combat.mode} · Day ${snap.worldClock.day} ${String(snap.worldClock.hour).padStart(2, '0')}:${String(snap.worldClock.minute).padStart(2, '0')}`
            : '—'
          btnPause.textContent = ctx.client?.pauseState?.paused ? 'Resume Server' : 'Pause Server'
          btnPause.disabled = !ctx.running
          btnSave.disabled = !ctx.running
          btnLoad.disabled = !ctx.running
          btnRefresh.disabled = !ctx.running
        }

        update()
        const timer = setInterval(update, 800)
        return () => {
          cancelAnimationFrame(rafId)
          clearInterval(timer)
        }
      },
    })

    // 2. World & Entity Inspector / Editor (`F3`)
    this.registerPanel({
      id: 'world-entity-editor',
      title: 'World & Entity Editor',
      category: 'editor',
      shortcut: 'F3',
      width: 450,
      height: 430,
      position: 'right-top -14 54',
      availableInLauncher: true,
      render: (body, getContext) => {
        const renderContent = () => {
          const ctx = getContext()
          if (!ctx.running || !ctx.client) {
            body.innerHTML = `<p class="oa-tool-muted">Start a game session to inspect and edit live world entities, doors, containers, and map transitions.</p>`
            return
          }
          const snap = ctx.snapshot
          const target = ctx.selectedTarget
          const doors = ctx.client.authorityState?.doors ?? []
          const containers = ctx.client.authorityState?.containers ?? []
          const npcs = snap?.worldNpcs ?? []
          const routes = snap?.fastTravel?.routes ?? []

          body.innerHTML = `
            <div class="oa-tool-section">
              <h5 class="oa-tool-h5">Selected Target</h5>
              ${
                target
                  ? `<div class="oa-tool-kv"><span>${escapeHtml(target.name)} (${escapeHtml(target.kind)})</span><code>${escapeHtml(target.id)}</code></div>
                   <div class="oa-tool-kv"><span>HP / Hostile</span><span>${target.hp ?? '—'}/${target.maxHp ?? '—'} · ${target.hostile ? 'Hostile' : 'Neutral'}</span></div>`
                  : `<div class="oa-tool-muted">Click any NPC, door, corpse, or object in the world to inspect it.</div>`
              }
            </div>
            <div class="oa-tool-section">
              <h5 class="oa-tool-h5">Player Quick-Edit Cheats / Testing</h5>
              <div class="oa-tool-actions">
                <button type="button" class="oa-tool-btn" data-ed-act="rest-heal">Heal Full (Rest)</button>
                <button type="button" class="oa-tool-btn" data-ed-act="auto-lv">Auto-Level Scheme</button>
                <button type="button" class="oa-tool-btn" data-ed-act="spot-traps">Spot Traps</button>
                <button type="button" class="oa-tool-btn" data-ed-act="grid">${ctx.isCanvasGridEnabled() ? 'Hide Tile Grid' : 'Show Tile Grid'}</button>
              </div>
            </div>
            <div class="oa-tool-section">
              <h5 class="oa-tool-h5">Map Entities (NPCs: ${npcs.length} · Doors: ${doors.length} · Containers: ${containers.length})</h5>
              <div class="oa-tool-scroll-list">
                ${npcs
                  .slice(0, 16)
                  .map(
                    n => `<div class="oa-tool-row">
                  <span>[NPC] <strong>${escapeHtml(n.name)}</strong> (${n.hp}/${n.maxHp} HP) @ [${n.location[0]},${n.location[1]}]</span>
                </div>`,
                  )
                  .join('')}
                ${doors
                  .slice(0, 12)
                  .map(
                    d => `<div class="oa-tool-row">
                  <span>[Door] ${escapeHtml(d.label ?? d.id)} (${d.open ? 'Open' : 'Closed'}${d.locked ? ', Locked' : ''})</span>
                  <button type="button" class="oa-tool-mini-btn" data-ed-door="${escapeHtml(d.id)}">Toggle</button>
                </div>`,
                  )
                  .join('')}
                ${containers
                  .slice(0, 12)
                  .map(
                    c => `<div class="oa-tool-row">
                  <span>[Container] ${escapeHtml(c.label ?? c.id)}</span>
                  <button type="button" class="oa-tool-mini-btn" data-ed-cont="${escapeHtml(c.id)}">Inspect</button>
                </div>`,
                  )
                  .join('')}
              </div>
            </div>
            <div class="oa-tool-section">
              <h5 class="oa-tool-h5">Fast Travel / Map Teleport (${routes.length})</h5>
              <div class="oa-tool-actions">
                ${routes
                  .slice(0, 6)
                  .map(
                    r =>
                      `<button type="button" class="oa-tool-mini-btn" data-ed-route="${escapeHtml(r.id)}">${escapeHtml(r.label)}</button>`,
                  )
                  .join('')}
              </div>
            </div>`

          body.querySelector<HTMLButtonElement>('[data-ed-act="rest-heal"]')?.addEventListener('click', () => {
            void ctx.sendBetaCommand('rest', { kind: 'until-healed' }).then(renderContent)
          })
          body.querySelector<HTMLButtonElement>('[data-ed-act="auto-lv"]')?.addEventListener('click', () => {
            void ctx.sendBetaCommand('auto-level', { schemeId: 'melee-dodge' }).then(renderContent)
          })
          body.querySelector<HTMLButtonElement>('[data-ed-act="spot-traps"]')?.addEventListener('click', () => {
            void ctx.sendBetaCommand('spot-traps').then(renderContent)
          })
          body.querySelector<HTMLButtonElement>('[data-ed-act="grid"]')?.addEventListener('click', () => {
            ctx.toggleCanvasGrid()
            renderContent()
          })
          body.querySelectorAll<HTMLButtonElement>('[data-ed-door]').forEach(btn => {
            btn.onclick = () => {
              const id = btn.getAttribute('data-ed-door')
              if (id) void ctx.client?.useTarget(id).then(renderContent)
            }
          })
          body.querySelectorAll<HTMLButtonElement>('[data-ed-cont]').forEach(btn => {
            btn.onclick = () => {
              const id = btn.getAttribute('data-ed-cont')
              if (id) void ctx.client?.useTarget(id).then(renderContent)
            }
          })
          body.querySelectorAll<HTMLButtonElement>('[data-ed-route]').forEach(btn => {
            btn.onclick = () => {
              const id = btn.getAttribute('data-ed-route')
              if (id) void ctx.sendBetaCommand('fast-travel', { routeId: id }).then(renderContent)
            }
          })
        }

        renderContent()
        const timer = setInterval(renderContent, 2000)
        return () => clearInterval(timer)
      },
    })

    // 3. Script, Quest & Authoritative Command Console (`F7`)
    this.registerPanel({
      id: 'script-quest-console',
      title: 'Script, Quest & Command Console',
      category: 'console',
      shortcut: 'F7',
      width: 460,
      height: 390,
      position: 'left-bottom 14 -42',
      availableInLauncher: true,
      render: (body, getContext) => {
        let lastOutput =
          'Ready. Dispatch any authoritative command (e.g. "beta-state", "list-saves", "rest", "spot-traps").'
        let cmdName = 'beta-state'
        let cmdPayload = '{}'

        const draw = () => {
          const ctx = getContext()
          const quests = ctx.snapshot?.sharedQuests ?? []
          body.innerHTML = `
            <div class="oa-tool-section">
              <h5 class="oa-tool-h5">Authoritative Command Runner</h5>
              <div class="oa-tool-form-row">
                <input type="text" class="oa-tool-input" data-con-cmd="1" value="${escapeHtml(cmdName)}" placeholder="Command type" />
                <button type="button" class="oa-tool-btn" data-con-run="1" ${ctx.running ? '' : 'disabled'}>Execute</button>
              </div>
              <textarea class="oa-tool-textarea" data-con-json="1" rows="2" placeholder="JSON payload">${escapeHtml(cmdPayload)}</textarea>
              <pre class="oa-tool-pre">${escapeHtml(lastOutput)}</pre>
            </div>
            <div class="oa-tool-section">
              <h5 class="oa-tool-h5">Shared Quests (${quests.length}) &amp; Script Epoch (${ctx.client?.authorityState?.scriptEpoch ?? 0})</h5>
              <div class="oa-tool-scroll-list">
                ${
                  quests.length === 0
                    ? '<div class="oa-tool-muted">No active shared quests in current snapshot.</div>'
                    : quests
                        .map(
                          q =>
                            `<div class="oa-tool-row"><span>${escapeHtml(q.title)}</span><code>${escapeHtml(q.status)}</code></div>`,
                        )
                        .join('')
                }
              </div>
            </div>`

          const cmdInput = body.querySelector<HTMLInputElement>('[data-con-cmd]')
          const jsonInput = body.querySelector<HTMLTextAreaElement>('[data-con-json]')
          cmdInput?.addEventListener('input', () => {
            cmdName = cmdInput.value
          })
          jsonInput?.addEventListener('input', () => {
            cmdPayload = jsonInput.value
          })
          body.querySelector<HTMLButtonElement>('[data-con-run]')?.addEventListener('click', async () => {
            try {
              const parsed = cmdPayload.trim() ? (JSON.parse(cmdPayload) as Record<string, unknown>) : {}
              const res = await ctx.sendBetaCommand(cmdName.trim(), parsed)
              lastOutput = JSON.stringify(res, null, 2).slice(0, 2400)
            } catch (err) {
              lastOutput = `Error: ${err instanceof Error ? err.message : String(err)}`
            }
            draw()
          })
        }

        draw()
      },
    })

    // 4. GUI Sprite & Widget Tree Inspector (`F6`)
    this.registerPanel({
      id: 'sprite-ui-inspector',
      title: 'GUI Sprite & Widget Inspector',
      category: 'ui',
      shortcut: 'F6',
      width: 460,
      height: 420,
      position: 'right-bottom -14 -42',
      availableInLauncher: true,
      render: (body, getContext) => {
        let query = ''
        const draw = () => {
          const ctx = getContext()
          const mgr = ctx.client?.guiManager
          const sprites = mgr?.listSprites?.() ?? []
          const filtered = sprites.filter(k => !query || k.includes(query.toLowerCase())).slice(0, 40)
          const windowIds = [
            'topWin',
            'bottomWin',
            'charWin',
            'inventoryWin',
            'characterEditor',
            'bookWin',
            'schemaWin',
            'mapWin',
            'saveLoadWin',
            'restWin',
          ]

          body.innerHTML = `
            <div class="oa-tool-section">
              <h5 class="oa-tool-h5">Live #gui Sprite Windows</h5>
              ${
                ctx.running && mgr
                  ? `<div class="oa-tool-actions">
                    ${windowIds
                      .map(wid => {
                        const w = mgr.findWidget(wid)
                        const vis = w && !w.isHidden()
                        return `<button type="button" class="oa-tool-mini-btn${vis ? ' is-active' : ''}" data-ui-win="${wid}">${wid}</button>`
                      })
                      .join('')}
                  </div>`
                  : `<div class="oa-tool-muted">Start a session to toggle live #gui widget instances.</div>`
              }
            </div>
            <div class="oa-tool-section">
              <h5 class="oa-tool-h5">arcanum-gui.oamod Sprite Catalog (${sprites.length} loaded)</h5>
              <input type="search" class="oa-tool-input" data-ui-search="1" value="${escapeHtml(query)}" placeholder="Filter sprite keys (e.g. vial, char, map, book)..." />
              <div class="oa-tool-sprite-grid">
                ${
                  filtered.length === 0
                    ? `<div class="oa-tool-muted">${ctx.running ? 'No matching sprites.' : 'Start the .oamod module to preview loaded GUI sprites.'}</div>`
                    : filtered
                        .map(key => {
                          const sp = mgr?.getSprite(key) as
                            | {
                                getFrame(i?: number): { width: number; height: number }
                                getFrameCount(): number
                                url?: string | null
                              }
                            | undefined
                          const frame = sp?.getFrame(0)
                          const count = sp?.getFrameCount() ?? 0
                          const thumbUrl = sp?.url ?? `asset://gui/sprites/${key}.png`
                          return `<div class="oa-tool-sprite-card" title="${escapeHtml(key)} (${count} frames, ${frame?.width ?? 0}x${frame?.height ?? 0})">
                        <div class="oa-tool-sprite-thumb" style="background-image:url('${escapeHtml(thumbUrl)}')"></div>
                        <code>${escapeHtml(key)}</code>
                        <small>${count}f · ${frame?.width ?? 0}×${frame?.height ?? 0}</small>
                      </div>`
                        })
                        .join('')
                }
              </div>
            </div>`

          const search = body.querySelector<HTMLInputElement>('[data-ui-search]')
          search?.addEventListener('input', () => {
            query = search.value
            draw()
            const nextInput = body.querySelector<HTMLInputElement>('[data-ui-search]')
            if (nextInput) {
              nextInput.focus()
              nextInput.setSelectionRange(query.length, query.length)
            }
          })
          body.querySelectorAll<HTMLButtonElement>('[data-ui-win]').forEach(btn => {
            btn.onclick = () => {
              const wid = btn.getAttribute('data-ui-win')
              if (wid && mgr) {
                mgr.findWidget(wid)?.toggle()
                draw()
              }
            }
          })
        }
        draw()
      },
    })
  }
}
