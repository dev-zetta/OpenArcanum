// SPDX-License-Identifier: GPL-3.0-or-later
import type { ArcanumHudController, CombatModeKind } from '@openarcanum/agate/browser'
import type { GameClient } from '../../../types/runtime'
import { renderBitmapTextHtml } from '../../arcanum-bitmap-font'
import { cycleLocale, getLocaleDisplayName, t, translateOptionValue } from '../../i18n'
import { ensureOverlayHost, escapeHtml, setOverlayHtml } from '../dom-helpers'
import { annotateHtmlWithLoreCodex } from '../data/lore-codex-and-tags'
import { getLoadedArchiveLoreSync } from '../data/archive-lore-catalog'
import { getOracleSleepMenuOptions, isOraclePassTimeUrbanZone } from '../actions/oracle-travel-sleep-rules'
import type { ExtendedWindowId, GuiBridgeCallbacks, WrittenDocumentView } from '../types'

export interface SystemModalsRendererState {
  activeWrittenDoc: WrittenDocumentView
  writtenPageIndex: number
  writtenBookmarked: boolean
  optionsTab: 'game' | 'sound' | 'video'
  saveLoadMode: 'save' | 'load'
}

export interface SystemModalsRendererHost {
  readonly client: GameClient
  readonly controller: ArcanumHudController
  readonly callbacks: GuiBridgeCallbacks
  readonly gameOptions: {
    module: string
    difficulty: string
    violenceFilter: string
    defaultCombatMode: string
    rulesPreset: string
    autoAttack: string
    autoSwitchWeapons: string
    alwaysRun: string
    followerSkills: string
    scrollSpeed: number
    brightness: number
    objectLighting: string
    shadows: string
    lightingPreset: string
    steampunkAtmosphere: string
    hudLayoutMode: string
    tacticalOverlays: string
    spatialReverb: string
    showFps: string
    resolution: string
    displayMode: string
    availableResolutions: string[]
    displaySynced: boolean
  }
  readonly state: SystemModalsRendererState
  readonly closeAllModalWindows: () => void
  readonly openWindow: (win: ExtendedWindowId) => void
  readonly dispatchGameplay: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly setPlayerRunMode: (running: boolean) => Promise<void>
  readonly applyGameAndVideoOptions: () => void
  readonly syncServerRulesetPreset?: (label: string) => void
  readonly loreTooltipsEnabled?: () => boolean
  readonly queueFatePower: (power: string) => Promise<unknown>
  readonly restParty: (kind: '1-hour' | '2-hours' | '4-hours' | '8-hours' | 'until-morning' | 'until-evening' | 'until-healed') => Promise<unknown>
  readonly scheduleSync: (delayMs?: number) => void
}

export function renderFateModal(ctx: SystemModalsRendererHost): void {
  const fateWin = ctx.client.guiManager.findWidget('fateWin')
  if (!fateWin) return
  fateWin.element?.setAttribute('data-arcanum-window', 'fate')
  // Ghidra fate_ui_create (0x0056fc70): 12 options with fatebut (18x13) at 18px vertical pitch over FateBase.png
  const host = ensureOverlayHost(fateWin, 'fate-powers', { left: 9, top: 4, width: 238, height: 218 })
  if (!host) return

  const snap = ctx.controller.viewModel.snapshot
  const pts = snap?.actor.fatePoints ?? 0
  const queued = snap?.actor.queuedFateAction
  const fateUi = getLoadedArchiveLoreSync().fateUiStrings
  const powers: readonly [string, string][] = [
    ['critical-hit', fateUi['2'] ?? 'Critical Hit'],
    ['critical-success', fateUi['9'] ?? 'Critical Success'],
    ['critical-miss', fateUi['3'] ?? 'Critical Miss (Opponent)'],
    ['good-reaction', fateUi['1'] ?? 'Force Good Reaction'],
    ['heal-full', fateUi['0'] ?? 'Miraculous Heal'],
    ['identify', fateUi['6'] ?? 'Critical Gambling / Identify'],
    ['pickpocket', fateUi['8'] ?? 'Force Pick Pocket'],
    ['lockpick', fateUi['10'] ?? 'Force Pick Lock'],
    ['backstab', fateUi['7'] ?? 'Critical Heal / Backstab'],
    ['disarm-trap', fateUi['11'] ?? 'Force Disarm Trap'],
    ['prowl', fateUi['4'] ?? 'Save Against Magick / Prowl'],
    ['max-damage', fateUi['5'] ?? 'Spell / Attack at Maximum'],
  ]
  host.innerHTML = `
    <div class="oa-oracle-menu-list" title="Fate Points: ${pts}${queued ? ` (Queued: ${escapeHtml(String(queued))})` : ''}">
      ${powers
        .map(
          ([act, label]) =>
            `<button type="button" class="oa-oracle-menu-row${queued === act ? ' is-active' : ''}" data-fate-act="${act}"><span class="oa-oracle-fatebut" aria-hidden="true"></span><span>${escapeHtml(label)}</span></button>`,
        )
        .join('')}
    </div>`
  host.querySelectorAll<HTMLButtonElement>('[data-fate-act]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const act = btn.getAttribute('data-fate-act')
      if (act) void ctx.queueFatePower(queued === act ? 'cancel' : act)
      ctx.closeAllModalWindows()
    }
  })
}

export function renderRestModal(ctx: SystemModalsRendererHost): void {
  const restWin = ctx.client.guiManager.findWidget('restWin')
  if (!restWin) return
  restWin.element?.setAttribute('data-arcanum-window', 'rest')
  // Ghidra sleep_ui_create (0x0057b4f0): 8 options with fatebut (18x13) at 18px vertical pitch over sleepbase.png
  const host = ensureOverlayHost(restWin, 'rest-options', { left: 11, top: 4, width: 208, height: 146 })
  if (!host) return

  const curLocId = ctx.controller.viewModel.snapshot?.overland?.currentLocationId ?? null
  const curMapId = String((ctx.client as unknown as { map?: { id?: string } }).map?.id ?? '')
  const passTimeOnly = isOraclePassTimeUrbanZone({ locationId: curLocId, mapId: curMapId, hasInnBed: false })
  const options = getOracleSleepMenuOptions(passTimeOnly)
  host.innerHTML = `
    <div class="oa-oracle-menu-list">
      ${options
        .map(
          ([kind, label]) =>
            `<button type="button" class="oa-oracle-menu-row" data-rest-kind="${kind}"><span class="oa-oracle-fatebut" aria-hidden="true"></span><span>${escapeHtml(label)}</span></button>`,
        )
        .join('')}
    </div>`
  host.querySelectorAll<HTMLButtonElement>('[data-rest-kind]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const kind = btn.getAttribute('data-rest-kind') ?? 'cancel'
      if (kind !== 'cancel') {
        void ctx.restParty(
          kind as '1-hour' | '2-hours' | '4-hours' | '8-hours' | 'until-morning' | 'until-evening' | 'until-healed',
        )
      }
      ctx.closeAllModalWindows()
    }
  })
}

export function renderPauseMenu(ctx: SystemModalsRendererHost): void {
  const mgr = ctx.client.guiManager
  const pauseWin = mgr.findWidget('pauseWin')
  if (!pauseWin) return
  pauseWin.element?.setAttribute('data-arcanum-window', 'pause')
  const host = ensureOverlayHost(pauseWin, 'pause-menu-plaque', { left: 266, top: 82, width: 268, height: 356 })
  if (!host) return

  const plaqueBtn = (act: string, label: string) =>
    `<button type="button" class="oa-troika-menu-btn" data-pause-act="${act}">${renderBitmapTextHtml(mgr, 'casablancaantique30font', label, { color: '#a41d14', hoverColor: '#f2321b', align: 'center' })}</button>`

  // Original Arcanum.exe 5-item pause plaque spacing; Co-op Party & Mods sit cleanly below the 5 original items.
  host.innerHTML = `
    <div class="oa-troika-plaque" style="position:relative;">
      ${plaqueBtn('save', t('menu.saveGame'))}
      ${plaqueBtn('load', t('menu.loadGame'))}
      ${plaqueBtn('options', t('menu.options'))}
      ${plaqueBtn('quit', t('menu.quitGame'))}
      ${plaqueBtn('continue', t('menu.continue'))}
      <div style="position:absolute;bottom:-30px;left:50%;transform:translateX(-50%);display:flex;gap:8px;white-space:nowrap;">
        <button type="button" class="oa-chargen-shop-toggle" data-pause-act="party">${escapeHtml(t('menu.coopParty'))}</button>
        <button type="button" class="oa-chargen-shop-toggle" data-pause-act="mods">Mods</button>
      </div>
    </div>`

  host.querySelectorAll<HTMLButtonElement>('[data-pause-act]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const act = btn.getAttribute('data-pause-act')
      if (act === 'save' || act === 'load') {
        ctx.state.saveLoadMode = act
        ctx.openWindow('saves')
      } else if (act === 'party') ctx.openWindow('party')
      else if (act === 'mods') {
        ctx.closeAllModalWindows()
        ctx.callbacks.openModManager?.()
      } else if (act === 'options') ctx.openWindow('options')
      else if (act === 'quit') {
        ctx.closeAllModalWindows()
        void ctx.callbacks.quitToMenu()
      } else {
        ctx.closeAllModalWindows()
      }
    }
  })
}

export function renderOptionsMenu(ctx: SystemModalsRendererHost): void {
  const mgr = ctx.client.guiManager
  const optWin = mgr.findWidget('optionsWin')
  if (!optWin) return
  optWin.element?.setAttribute('data-arcanum-window', 'options')
  const host = ensureOverlayHost(optWin, 'options-screen', { left: 0, top: 0, width: 800, height: 600 })
  if (!host) return

  const mixer = ctx.controller.viewModel.audioMixer
  const g = ctx.gameOptions
  const cyclicRow = (id: string, title: string, value: string, left: number, top: number) => `
    <div class="oa-opt-cyclic" style="left:${left}px;top:${top}px">
      <div class="oa-opt-cyclic-title">${escapeHtml(title)}</div>
      <div class="oa-opt-cyclic-ctrl">
        <button type="button" class="oa-opt-arrow oa-opt-arrow--l" data-opt-cycle="${id}" data-dir="-1" aria-label="Previous ${escapeHtml(title)}"></button>
        <span class="oa-opt-cyclic-val">${escapeHtml(value)}</span>
        <button type="button" class="oa-opt-arrow oa-opt-arrow--r" data-opt-cycle="${id}" data-dir="1" aria-label="Next ${escapeHtml(title)}"></button>
      </div>
    </div>`

  // Strictly 4 rows per column (top = 122, 198, 274, 350) so no widget ever crosses the y=441 lower wood panel seam!
  let bodyHtml = ''
  if (ctx.state.optionsTab === 'game') {
    bodyHtml =
      cyclicRow('language', t('options.language'), getLocaleDisplayName(), 260, 122) +
      cyclicRow('difficulty', t('options.difficulty'), translateOptionValue(g.difficulty), 260, 198) +
      cyclicRow('violenceFilter', t('options.violenceFilter'), translateOptionValue(g.violenceFilter), 260, 274) +
      cyclicRow('defaultCombatMode', t('options.defaultCombatMode'), translateOptionValue(g.defaultCombatMode), 260, 350) +
      cyclicRow('autoAttack', t('options.autoAttack'), translateOptionValue(g.autoAttack), 530, 122) +
      cyclicRow('autoSwitchWeapons', t('options.autoSwitchWeapons'), translateOptionValue(g.autoSwitchWeapons), 530, 198) +
      cyclicRow('alwaysRun', t('options.alwaysRun'), translateOptionValue(g.alwaysRun), 530, 274) +
      cyclicRow('followerSkills', t('options.followerSkills'), translateOptionValue(g.followerSkills), 530, 350)
  } else if (ctx.state.optionsTab === 'video') {
    if (!g.displaySynced && window.openArcanumDesktop?.getDisplayState) {
      g.displaySynced = true
      void window.openArcanumDesktop
        .getDisplayState()
        .then(ds => {
          const labels = ds.resolutions.map(r => r.label)
          if (labels.length > 0) g.availableResolutions = labels
          g.resolution = `${ds.currentWidth}x${ds.currentHeight}`
          g.displayMode = ds.fullscreen ? 'Fullscreen' : 'Windowed'
          ctx.scheduleSync(0)
        })
        .catch(() => {})
    }
    bodyHtml =
      cyclicRow('objectLighting', t('options.objectLighting'), translateOptionValue(g.objectLighting), 260, 122) +
      cyclicRow('shadows', t('options.shadows'), translateOptionValue(g.shadows), 260, 198) +
      cyclicRow('showFps', t('options.showFps'), translateOptionValue(g.showFps), 260, 274) +
      cyclicRow('steampunkAtmosphere', t('options.particlesWater'), translateOptionValue(g.steampunkAtmosphere), 260, 350) +
      cyclicRow('resolution', t('options.resolution'), g.resolution, 530, 122) +
      cyclicRow('displayMode', t('options.displayMode'), translateOptionValue(g.displayMode), 530, 198) +
      cyclicRow('lightingPreset', t('options.visualPreset'), g.lightingPreset, 530, 274) +
      cyclicRow('hudLayoutMode', t('options.hudQolMode'), g.hudLayoutMode, 530, 350)
  } else {
    bodyHtml =
      cyclicRow('masterVol', t('options.masterVolume'), `${Math.round(mixer.masterVolume * 100)}%`, 260, 122) +
      cyclicRow('musicVol', t('options.musicVolume'), `${Math.round(mixer.categories.music * 100)}%`, 260, 198) +
      cyclicRow('sfxVol', t('options.sfxVolume'), `${Math.round(mixer.categories.sfx * 100)}%`, 260, 274) +
      cyclicRow('voiceVol', t('options.voiceVolume'), `${Math.round(mixer.categories.voice * 100)}%`, 260, 350) +
      cyclicRow('muted', t('options.audioMute'), mixer.muted ? t('options.muted') : t('options.active'), 530, 122) +
      cyclicRow('spatialReverb', t('options.spatialReverb'), translateOptionValue(g.spatialReverb), 530, 198) +
      cyclicRow('rulesPreset', t('options.rulesPreset'), g.rulesPreset, 530, 274) +
      cyclicRow('scrollSpeed', t('options.scrollSpeed'), `${g.scrollSpeed}`, 530, 350)
  }

  const navBtn = (tab: string, label: string, active: boolean) =>
    `<button type="button" class="oa-troika-menu-btn${active ? ' is-active' : ''}" data-opt-tab="${tab}">${renderBitmapTextHtml(mgr, 'casablancaantique30font', label, { color: active ? '#f2321b' : '#a41d14', hoverColor: '#f2321b', align: 'center' })}</button>`

  const defaultTabHelp =
    ctx.state.optionsTab === 'game'
      ? t('options.help.game')
      : ctx.state.optionsTab === 'video'
        ? t('options.help.video')
        : t('options.help.sound')

  host.innerHTML = `
    <div class="oa-opt-nav">
      ${navBtn('game', t('options.tab.game'), ctx.state.optionsTab === 'game')}
      ${navBtn('video', t('options.tab.video'), ctx.state.optionsTab === 'video')}
      ${navBtn('sound', t('options.tab.sound'), ctx.state.optionsTab === 'sound')}
      ${navBtn('done', t('options.done'), false)}
    </div>
    ${bodyHtml}
    <div class="oa-opt-footer-help">${escapeHtml(defaultTabHelp)}</div>`

  host.querySelectorAll<HTMLButtonElement>('[data-opt-tab]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const t = btn.getAttribute('data-opt-tab')
      if (t === 'done') ctx.openWindow('pause')
      else if (t === 'game' || t === 'video' || t === 'sound') {
        ctx.state.optionsTab = t
        ctx.scheduleSync(0)
      }
    }
  })

  const cycleList = <T extends string>(cur: T, vals: readonly T[], dir: number): T =>
    vals[(vals.indexOf(cur) + dir + vals.length) % vals.length]!

  host.querySelectorAll<HTMLButtonElement>('[data-opt-cycle]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const id = btn.getAttribute('data-opt-cycle')
      const dir = Number(btn.getAttribute('data-dir') ?? '1')
      if (id === 'module') {
        ctx.callbacks.openModManager?.()
        return
      }
      if (id === 'language') cycleLocale(dir)
      else if (id === 'difficulty') g.difficulty = cycleList(g.difficulty, ['Easy', 'Moderate', 'Hard'], dir)
      else if (id === 'violenceFilter') g.violenceFilter = g.violenceFilter === 'Off' ? 'On' : 'Off'
      else if (id === 'defaultCombatMode') {
        g.defaultCombatMode = cycleList(g.defaultCombatMode, ['Real Time', 'Turn-Based', 'Fast Turn-Based'], dir)
        const modeMap: Record<string, CombatModeKind> = {
          'Real Time': 'realtime',
          'Turn-Based': 'turn-based',
          'Fast Turn-Based': 'fast-turn-based',
        }
        void ctx.dispatchGameplay('set-combat-mode', { mode: modeMap[g.defaultCombatMode] ?? 'realtime' })
      } else if (id === 'rulesPreset') {
        g.rulesPreset = cycleList(g.rulesPreset, ['Enhanced', 'Vanilla 1.0.7.4', 'Persistent World'], dir)
        ctx.syncServerRulesetPreset?.(g.rulesPreset)
      } else if (id === 'autoAttack') g.autoAttack = g.autoAttack === 'On' ? 'Off' : 'On'
      else if (id === 'autoSwitchWeapons') g.autoSwitchWeapons = g.autoSwitchWeapons === 'On' ? 'Off' : 'On'
      else if (id === 'alwaysRun') {
        g.alwaysRun = g.alwaysRun === 'On' ? 'Off' : 'On'
        void ctx.setPlayerRunMode(g.alwaysRun === 'On')
      }
      else if (id === 'followerSkills') g.followerSkills = g.followerSkills === 'On' ? 'Off' : 'On'
      else if (id === 'scrollSpeed') g.scrollSpeed = Math.min(10, Math.max(1, g.scrollSpeed + dir))
      else if (id === 'brightness') g.brightness = Math.min(100, Math.max(0, g.brightness + dir * 10))
      else if (id === 'objectLighting') g.objectLighting = g.objectLighting === 'On' ? 'Off' : 'On'
      else if (id === 'shadows') g.shadows = g.shadows === 'On' ? 'Off' : 'On'
      else if (id === 'lightingPreset') {
        g.lightingPreset = cycleList(g.lightingPreset, ['Enhanced HD-2D', 'Classic 1:1'], dir)
        const en = g.lightingPreset === 'Enhanced HD-2D' ? 'On' : 'Off'
        g.steampunkAtmosphere = en
        g.tacticalOverlays = en
        g.spatialReverb = en
        g.hudLayoutMode = en === 'On' ? 'Enhanced Widescreen' : 'Classic 800x600'
      } else if (id === 'steampunkAtmosphere') {
        g.steampunkAtmosphere = g.steampunkAtmosphere === 'On' ? 'Off' : 'On'
      } else if (id === 'hudLayoutMode') {
        g.hudLayoutMode = cycleList(g.hudLayoutMode, ['Enhanced Widescreen', 'Classic 800x600'], dir)
      } else if (id === 'tacticalOverlays') {
        g.tacticalOverlays = g.tacticalOverlays === 'On' ? 'Off' : 'On'
      } else if (id === 'spatialReverb') {
        g.spatialReverb = g.spatialReverb === 'On' ? 'Off' : 'On'
      } else if (id === 'showFps') g.showFps = g.showFps === 'On' ? 'Off' : 'On'
      else if (id === 'resolution' || id === 'displayMode') {
        const resList = g.availableResolutions.length > 0 ? g.availableResolutions : ['800x600', '1280x900', '1920x1080']
        if (id === 'resolution') {
          g.resolution = cycleList(g.resolution, resList, dir)
          g.displayMode = 'Windowed'
        } else {
          g.displayMode = g.displayMode === 'Fullscreen' ? 'Windowed' : 'Fullscreen'
        }
        const [w, h] = g.resolution.split('x').map(Number)
        const applyDisplay = window.openArcanumDesktop?.applyDisplaySettings
        if (applyDisplay) {
          void applyDisplay({
            fullscreen: g.displayMode === 'Fullscreen',
            ...(Number.isFinite(w) && Number.isFinite(h) ? { width: w, height: h } : {}),
          })
            .then(ds => {
              const labels = ds.resolutions.map(r => r.label)
              if (labels.length > 0) g.availableResolutions = labels
              g.resolution = `${ds.currentWidth}x${ds.currentHeight}`
              g.displayMode = ds.fullscreen ? 'Fullscreen' : 'Windowed'
              ctx.scheduleSync(0)
            })
            .catch(() => {})
        }
      }
      else if (id === 'masterVol')
        ctx.controller.updateAudioMixer({
          masterVolume: Math.min(1, Math.max(0, Math.round((mixer.masterVolume + dir * 0.1) * 10) / 10)),
        })
      else if (id === 'musicVol')
        ctx.controller.updateAudioMixer({
          categories: { music: Math.min(1, Math.max(0, Math.round((mixer.categories.music + dir * 0.1) * 10) / 10)) },
        })
      else if (id === 'sfxVol')
        ctx.controller.updateAudioMixer({
          categories: { sfx: Math.min(1, Math.max(0, Math.round((mixer.categories.sfx + dir * 0.1) * 10) / 10)) },
        })
      else if (id === 'voiceVol')
        ctx.controller.updateAudioMixer({
          categories: { voice: Math.min(1, Math.max(0, Math.round((mixer.categories.voice + dir * 0.1) * 10) / 10)) },
        })
      else if (id === 'muted') ctx.controller.updateAudioMixer({ muted: !mixer.muted })
      ctx.applyGameAndVideoOptions()
      ctx.scheduleSync(0)
    }
  })
}

export function renderWrittenReader(ctx: SystemModalsRendererHost): void {
  const writtenWin = ctx.client.guiManager.findWidget('writtenWin')
  if (!writtenWin) return
  writtenWin.element?.setAttribute('data-arcanum-window', 'written')

  const bgByKind: Record<WrittenDocumentView['kind'], string> = {
    book: 'bookbackground',
    note: 'notebackground',
    newspaper: 'newsbackground',
    telegram: 'telebackground',
  }
  const desiredSprite = bgByKind[ctx.state.activeWrittenDoc.kind]
  if (writtenWin.sprite?.key !== desiredSprite) {
    writtenWin.setSprite(desiredSprite)
  }
  const bookmarkWidget = ctx.client.guiManager.findWidget('writtenWin.bookmarkBtn') as
    | { setActiveState?: (active: boolean) => void; changeFrame?: (frame: number) => void }
    | undefined
  bookmarkWidget?.setActiveState?.(ctx.state.writtenBookmarked)
  if (!bookmarkWidget?.setActiveState) {
    bookmarkWidget?.changeFrame?.(ctx.state.writtenBookmarked ? 2 : 0)
  }

  // Hide page-turn arrows on first/last page (matching Arcanum.exe written_ui_create)
  const totalPages = Math.max(1, ctx.state.activeWrittenDoc.pages.length)
  const prevBtn = ctx.client.guiManager.findWidget('writtenWin.prevPageBtn')
  const nextBtn = ctx.client.guiManager.findWidget('writtenWin.nextPageBtn')
  if (ctx.state.writtenPageIndex <= 0) prevBtn?.hide()
  else prevBtn?.show()
  if (ctx.state.writtenPageIndex >= totalPages - 1) nextBtn?.hide()
  else nextBtn?.show()

  const isNote = ctx.state.activeWrittenDoc.kind === 'note'
  const isBook = ctx.state.activeWrittenDoc.kind === 'book'
  const isNews = ctx.state.activeWrittenDoc.kind === 'newspaper'
  // Exact column geometry for bookbackground (2 spreads) and newsbackground (4 columns at x=60..185, 193..316, 324..447, 455..595)
  const bounds = isNote
    ? { left: 238, top: 42, width: 202, height: 306 }
    : isBook
      ? { left: 56, top: 38, width: 520, height: 298 }
      : isNews
        ? { left: 60, top: 48, width: 538, height: 308 }
        : { left: 56, top: 38, width: 540, height: 300 }
  const host = ensureOverlayHost(writtenWin, 'written-content', bounds)
  if (!host) return
  host.style.left = `${bounds.left}px`
  host.style.top = `${bounds.top}px`
  host.style.width = `${bounds.width}px`
  host.style.height = `${bounds.height}px`
  const pageText = ctx.state.activeWrittenDoc.pages[ctx.state.writtenPageIndex] ?? ''
  const headerStyle = isNote
    ? ' style="padding:0 10px 4px;margin-bottom:8px;justify-content:center;text-align:center"'
    : isNews
      ? ' style="height:34px;padding:0;margin-bottom:12px;border-bottom:none;justify-content:center;align-items:center;text-align:center"'
      : ''
  const h4Style = isNote
    ? ' style="font-size:13.5px;line-height:1.25"'
    : isNews
      ? ' style="font-size:17px;letter-spacing:0.12em;text-transform:uppercase;color:#14100a"'
      : ''
  const bodyStyle = isNote
    ? ' style="scrollbar-width:none;font-size:12px;line-height:1.4;padding:2px 8px 0"'
    : isBook
      ? ' style="padding:4px 20px 0 20px;column-count:2;column-gap:44px"'
      : isNews
        ? ' style="padding:2px 4px 0;column-count:4;column-gap:14px;font-size:10.5px;line-height:1.32;color:#1b150e"'
        : ''
  const loreOn = ctx.loreTooltipsEnabled ? ctx.loreTooltipsEnabled() : true
  const renderedWrittenBody = annotateHtmlWithLoreCodex(escapeHtml(pageText), loreOn).replaceAll('\n', '<br />')
  const dispTitle = isNews ? 'THE TARANTIAN' : ctx.state.activeWrittenDoc.title
  host.innerHTML = `
    <div class="oa-written-sheet${isNews ? ' oa-written-sheet--news' : ''}">
      <div class="oa-written-header"${headerStyle}>
        <h4${h4Style}>${escapeHtml(dispTitle)}</h4>
      </div>
      <div class="oa-written-body"${bodyStyle}>${renderedWrittenBody}</div>
      ${totalPages > 1 ? `<div class="oa-book-page-num">-${ctx.state.writtenPageIndex + 1} / ${totalPages}-${ctx.state.writtenBookmarked ? ' ★' : ''}</div>` : ''}
    </div>`

  host.querySelectorAll<HTMLButtonElement>('[data-written-kind]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const k = btn.getAttribute('data-written-kind') as WrittenDocumentView['kind'] | null
      if (k) {
        ctx.state.activeWrittenDoc = { ...ctx.state.activeWrittenDoc, kind: k }
        ctx.scheduleSync(0)
      }
    }
  })
}

