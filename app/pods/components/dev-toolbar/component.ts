// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import {
  isNetworkImpairmentPreset,
  type NetworkImpairmentPresetName,
  type NetworkImpairmentStats,
} from '@openarcanum/agate/browser'
import { getLocale, onLocaleChange, t, type EuLocaleCode } from '../../../lib/i18n'
import type {
  CustomMenuItem,
  CustomPanelDefinition,
  CustomToolbarToggle,
  UiExtensionContext,
  UiExtensionRegistry,
} from '../../../lib/ui-extension-registry'
import template from './layout.hbs'

const COMPACT_WIDTH_PX = 860
const MEDIUM_WIDTH_PX = 1120
const COMPACT_HEIGHT_PX = 540

const WORLD_TOGGLE_IDS = new Set(['toggle-worlded', 'toggle-grid', 'toggle-hud', 'toggle-pause'])
const AUTOMATION_TOGGLE_IDS = new Set(['toggle-bot-autopilot', 'toggle-bot-llm', 'toggle-video-profile'])

type DevSectionKey = 'secInspectors' | 'secWorld' | 'secAutomation' | 'secNetwork' | 'secEngine' | 'secExtensions'

class DevToolbar extends Component {
  tagName = 'aside'
  classNames = ['oa-dev-toolbar-host']
  classNameBindings = [
    'collapsed:is-collapsed:is-expanded',
    'isCompactViewport:is-compact-viewport',
    'isMediumViewport:is-medium-viewport',
  ]
  attributeBindings = ['dataDevToolbar:data-oa-dev-toolbar', 'ariaLabel:aria-label']
  dataDevToolbar = 'true'
  ariaLabel = 'OpenArcanum Developer Sidebar'

  declare registry: UiExtensionRegistry
  declare context: UiExtensionContext

  collapsed = false
  userPreferredCollapsed = false
  viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280
  viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900
  registryTick = 0
  uiLocale: EuLocaleCode = getLocale()
  netImpairmentPreset: NetworkImpairmentPresetName | 'custom' = 'lan'

  secInspectors = true
  secWorld = true
  secAutomation = true
  secNetwork = true
  secEngine = false
  secExtensions = true

  #unsubscribe?: () => void
  #unsubscribeLocale?: () => void
  #onKeyDown?: (event: KeyboardEvent) => void
  #onResize?: () => void

  didInsertElement(): this {
    super.didInsertElement()
    this.updateViewportMetrics(true)
    this.syncBodyToolbarClass()
    if (this.registry) {
      this.#unsubscribe = this.registry.onChange(() => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('registryTick', this.registryTick + 1)
        }
      })
    }
    this.#unsubscribeLocale = onLocaleChange(next => {
      if (!this.isDestroying && !this.isDestroyed) {
        this.set('uiLocale', next)
      }
    })
    this.#onResize = () => {
      if (!this.isDestroying && !this.isDestroyed) {
        this.updateViewportMetrics(false)
      }
    }
    this.#onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === 'r') {
        event.preventDefault()
        void this.context?.softReloadApp?.()
        return
      }
      if (event.ctrlKey || event.altKey || event.metaKey) return
      if (event.key === 'F12') {
        event.preventDefault()
        this.toggleCollapsed()
        return
      }
      if (event.key === 'F4') {
        event.preventDefault()
        void this.context?.toggleWorldEditor?.()
        return
      }
      if (!this.registry) return
      for (const panel of this.registry.listPanels()) {
        if (panel.shortcut && panel.shortcut.toUpperCase() === event.key.toUpperCase()) {
          event.preventDefault()
          this.registry.togglePanel(panel.id)
          return
        }
      }
    }
    window.addEventListener('keydown', this.#onKeyDown)
    window.addEventListener('resize', this.#onResize)
    return this
  }

  willDestroyElement(): this {
    this.#unsubscribe?.()
    this.#unsubscribe = undefined
    this.#unsubscribeLocale?.()
    this.#unsubscribeLocale = undefined
    if (this.#onKeyDown) {
      window.removeEventListener('keydown', this.#onKeyDown)
      this.#onKeyDown = undefined
    }
    if (this.#onResize) {
      window.removeEventListener('resize', this.#onResize)
      this.#onResize = undefined
    }
    document.body.classList.remove('oa-dev-toolbar-expanded', 'oa-dev-sidebar-overlay')
    document.documentElement.style.setProperty('--oa-dev-sidebar-width', '0px')
    window.dispatchEvent(new CustomEvent('oa:dev-toolbar-layout'))
    return super.willDestroyElement()
  }

  private updateViewportMetrics(initial: boolean): void {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280
    const h = typeof window !== 'undefined' ? window.innerHeight : 900
    const wasCompact = this.viewportWidth < COMPACT_WIDTH_PX || this.viewportHeight < COMPACT_HEIGHT_PX
    const nowCompact = w < COMPACT_WIDTH_PX || h < COMPACT_HEIGHT_PX
    this.set('viewportWidth', w)
    this.set('viewportHeight', h)
    if (nowCompact && (!wasCompact || initial)) {
      // Auto-collapse into unobtrusive edge tab on compact/800x600 viewports so the full playfield fits.
      this.set('collapsed', true)
    } else if (!nowCompact && wasCompact) {
      this.set('collapsed', this.userPreferredCollapsed)
    }
    this.syncBodyToolbarClass()
  }

  private syncBodyToolbarClass(): void {
    const compact = this.viewportWidth < COMPACT_WIDTH_PX || this.viewportHeight < COMPACT_HEIGHT_PX
    const dockedExpanded = !this.collapsed && !compact
    const overlayExpanded = !this.collapsed && compact
    document.body.classList.toggle('oa-dev-toolbar-expanded', dockedExpanded)
    document.body.classList.toggle('oa-dev-sidebar-overlay', overlayExpanded)
    const widthPx = dockedExpanded ? (this.viewportWidth < MEDIUM_WIDTH_PX ? 196 : 228) : 0
    document.documentElement.style.setProperty('--oa-dev-sidebar-width', `${widthPx}px`)
    window.dispatchEvent(new CustomEvent('oa:dev-toolbar-layout'))
  }

  @computed('viewportWidth', 'viewportHeight')
  get isCompactViewport(): boolean {
    return this.viewportWidth < COMPACT_WIDTH_PX || this.viewportHeight < COMPACT_HEIGHT_PX
  }

  @computed('viewportWidth', 'viewportHeight')
  get isMediumViewport(): boolean {
    return !this.isCompactViewport && this.viewportWidth < MEDIUM_WIDTH_PX
  }

  @computed('uiLocale')
  get labels() {
    void this.uiLocale
    return {
      title: t('dev.title'),
      collapse: t('dev.collapse'),
      expand: t('dev.expand'),
      inspectors: t('dev.section.inspectors'),
      world: t('dev.section.world'),
      automation: t('dev.section.automation'),
      network: t('dev.section.network'),
      engine: t('dev.section.engine'),
      extensions: t('dev.section.extensions'),
      netPreset: t('dev.netPreset'),
    }
  }

  @computed('registry', 'registryTick', 'context')
  get panelsView(): readonly (CustomPanelDefinition & { readonly isOpen: boolean; readonly tooltip: string })[] {
    if (!this.registry) return []
    return this.registry.listPanels().map(p => ({
      ...p,
      isOpen: this.registry.isPanelOpen(p.id),
      tooltip: p.shortcut ? `${p.title} (${p.shortcut})` : p.title,
    }))
  }

  @computed('registry', 'registryTick', 'context')
  get togglesView(): readonly (CustomToolbarToggle & { readonly active: boolean })[] {
    if (!this.registry || !this.context) return []
    return this.registry.listToggles().map(tog => ({
      ...tog,
      active: tog.isActive(this.context),
    }))
  }

  @computed('togglesView')
  get worldToggles(): readonly (CustomToolbarToggle & { readonly active: boolean })[] {
    return this.togglesView.filter(tog => WORLD_TOGGLE_IDS.has(tog.id))
  }

  @computed('togglesView')
  get automationToggles(): readonly (CustomToolbarToggle & { readonly active: boolean })[] {
    return this.togglesView.filter(tog => AUTOMATION_TOGGLE_IDS.has(tog.id))
  }

  @computed('togglesView')
  get extraToggles(): readonly (CustomToolbarToggle & { readonly active: boolean })[] {
    return this.togglesView.filter(tog => !WORLD_TOGGLE_IDS.has(tog.id) && !AUTOMATION_TOGGLE_IDS.has(tog.id))
  }

  @computed('registry', 'registryTick', 'context')
  get engineMenuItems(): readonly (CustomMenuItem & { readonly disabled: boolean })[] {
    if (!this.registry || !this.context) return []
    return this.registry.listMenuItems('engine').map(item => ({
      ...item,
      disabled: Boolean(item.requiresRunning && !this.context.running),
    }))
  }

  @computed('context.running', 'context.client', 'registryTick', 'netImpairmentPreset')
  get activeNetImpairmentPreset(): NetworkImpairmentPresetName | 'custom' {
    const authority = (
      this.context?.client as {
        authority?: { getNetworkImpairmentStats?: () => NetworkImpairmentStats | null }
      } | null
    )?.authority
    const stats = authority?.getNetworkImpairmentStats?.()
    return stats?.preset ?? this.netImpairmentPreset
  }

  @computed('activeNetImpairmentPreset')
  get netImpairmentOptions(): readonly {
    readonly value: NetworkImpairmentPresetName
    readonly label: string
    readonly selected: boolean
  }[] {
    const active = this.activeNetImpairmentPreset
    const presets: readonly { readonly value: NetworkImpairmentPresetName; readonly label: string }[] = [
      { value: 'lan', label: 'LAN (0ms)' },
      { value: 'good-wifi', label: 'Good Wi-Fi (35ms)' },
      { value: 'bad-wifi', label: 'Bad Wi-Fi (80ms, 3%)' },
      { value: 'mobile-4g', label: 'Mobile 4G (110ms, 2%)' },
      { value: 'transatlantic', label: 'Transatlantic (160ms)' },
      { value: 'blackout', label: 'Blackout (3s stall)' },
    ]
    return presets.map(p => ({ ...p, selected: p.value === active }))
  }

  @computed(
    'context.running',
    'context.dataStatus.oamodModule',
    'context.dataStatus.ownedModule',
    'context.dataStatus.mapId',
  )
  get statusLabel(): string {
    const ctx = this.context
    if (!ctx) return 'OpenArcanum'
    const fmt = ctx.dataStatus.oamodModule ? '.oamod' : ctx.dataStatus.ownedModule ? 'Workshop' : 'Local'
    const map = ctx.client?.authorityState?.mapId ?? ctx.dataStatus.mapId ?? 'Menu'
    return `${ctx.running ? 'LIVE' : 'LAUNCHER'} · ${fmt} · ${map}`
  }

  @computed('context.running')
  get isLiveSession(): boolean {
    return Boolean(this.context?.running)
  }

  @action
  toggleCollapsed(): void {
    const next = !this.collapsed
    this.set('collapsed', next)
    if (!this.isCompactViewport) {
      this.set('userPreferredCollapsed', next)
    }
    this.syncBodyToolbarClass()
  }

  @action
  toggleSection(key: DevSectionKey): void {
    this.set(key, !this[key])
  }

  @action
  triggerMenuItem(itemId: string, event?: Event): void {
    event?.stopPropagation()
    const item = this.engineMenuItems.find(i => i.id === itemId)
    if (item && !item.disabled && this.context) {
      item.onSelect(this.context)
      this.set('registryTick', this.registryTick + 1)
    }
  }

  @action
  triggerPanel(panelId: string, event?: Event): void {
    event?.stopPropagation()
    this.registry?.togglePanel(panelId)
  }

  @action
  triggerToggle(toggleId: string, event?: Event): void {
    event?.stopPropagation()
    const tog = this.registry?.listToggles().find(x => x.id === toggleId)
    if (tog && this.context) {
      tog.onToggle(this.context)
      this.set('registryTick', this.registryTick + 1)
    }
  }

  @action
  changeNetImpairment(event: Event): void {
    event.stopPropagation()
    const target = event.target as HTMLSelectElement | null
    const value = target?.value ?? 'lan'
    if (!isNetworkImpairmentPreset(value)) return
    this.set('netImpairmentPreset', value)
    const authority = (
      this.context?.client as {
        authority?: { setNetworkImpairmentPreset?: (preset: NetworkImpairmentPresetName) => boolean }
      } | null
    )?.authority
    authority?.setNetworkImpairmentPreset?.(value)
    this.set('registryTick', this.registryTick + 1)
  }
}

setComponentTemplate(template, DevToolbar)
export default DevToolbar
