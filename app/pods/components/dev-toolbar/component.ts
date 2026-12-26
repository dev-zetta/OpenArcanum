// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import {
  isNetworkImpairmentPreset,
  type NetworkImpairmentPresetName,
  type NetworkImpairmentStats,
} from '@openarcanum/agate/browser'
import type {
  CustomMenuItem,
  CustomPanelDefinition,
  CustomToolbarToggle,
  UiExtensionContext,
  UiExtensionRegistry,
} from '../../../lib/ui-extension-registry'
import template from './layout.hbs'

class DevToolbar extends Component {
  tagName = 'footer'
  classNames = ['oa-dev-toolbar-host']
  classNameBindings = ['collapsed:is-collapsed:is-expanded']
  attributeBindings = ['dataDevToolbar:data-oa-dev-toolbar', 'ariaLabel:aria-label']
  dataDevToolbar = 'true'
  ariaLabel = 'OpenArcanum Developer Toolbar'

  declare registry: UiExtensionRegistry
  declare context: UiExtensionContext

  collapsed = false
  openMenu: 'engine' | 'panels' | 'overlays' | null = null
  registryTick = 0
  netImpairmentPreset: NetworkImpairmentPresetName | 'custom' = 'lan'

  #unsubscribe?: () => void
  #onKeyDown?: (event: KeyboardEvent) => void
  #onDocClick?: (event: MouseEvent) => void

  didInsertElement(): this {
    super.didInsertElement()
    this.syncBodyToolbarClass()
    if (this.registry) {
      this.#unsubscribe = this.registry.onChange(() => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('registryTick', this.registryTick + 1)
        }
      })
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
    this.#onDocClick = (event: MouseEvent) => {
      if (!this.openMenu) return
      if (this.element && event.target instanceof Node && this.element.contains(event.target)) return
      if (!this.isDestroying && !this.isDestroyed) this.set('openMenu', null)
    }
    window.addEventListener('keydown', this.#onKeyDown)
    document.addEventListener('click', this.#onDocClick)
    return this
  }

  willDestroyElement(): this {
    this.#unsubscribe?.()
    this.#unsubscribe = undefined
    if (this.#onKeyDown) {
      window.removeEventListener('keydown', this.#onKeyDown)
      this.#onKeyDown = undefined
    }
    if (this.#onDocClick) {
      document.removeEventListener('click', this.#onDocClick)
      this.#onDocClick = undefined
    }
    document.body.classList.remove('oa-dev-toolbar-expanded')
    return super.willDestroyElement()
  }

  private syncBodyToolbarClass(): void {
    document.body.classList.toggle('oa-dev-toolbar-expanded', !this.collapsed)
  }

  @computed('registry', 'registryTick', 'context')
  get panelsView(): readonly (CustomPanelDefinition & { readonly isOpen: boolean })[] {
    if (!this.registry) return []
    return this.registry.listPanels().map(p => ({
      ...p,
      isOpen: this.registry.isPanelOpen(p.id),
    }))
  }

  @computed('registry', 'registryTick', 'context')
  get togglesView(): readonly (CustomToolbarToggle & { readonly active: boolean })[] {
    if (!this.registry || !this.context) return []
    return this.registry.listToggles().map(t => ({
      ...t,
      active: t.isActive(this.context),
    }))
  }

  @computed('registry', 'registryTick', 'context')
  get engineMenuItems(): readonly (CustomMenuItem & { readonly disabled: boolean })[] {
    if (!this.registry || !this.context) return []
    return this.registry.listMenuItems('engine').map(item => ({
      ...item,
      disabled: Boolean(item.requiresRunning && !this.context.running),
    }))
  }

  @computed('openMenu') get isEngineMenuOpen(): boolean {
    return this.openMenu === 'engine'
  }
  @computed('openMenu') get isPanelsMenuOpen(): boolean {
    return this.openMenu === 'panels'
  }
  @computed('openMenu') get isOverlaysMenuOpen(): boolean {
    return this.openMenu === 'overlays'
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

  @action
  toggleCollapsed(): void {
    this.set('collapsed', !this.collapsed)
    this.set('openMenu', null)
    this.syncBodyToolbarClass()
  }

  @action
  toggleDropdown(menu: 'engine' | 'panels' | 'overlays', event?: Event): void {
    event?.stopPropagation()
    this.set('openMenu', this.openMenu === menu ? null : menu)
  }

  @action
  triggerMenuItem(itemId: string, event?: Event): void {
    event?.stopPropagation()
    const item = this.engineMenuItems.find(i => i.id === itemId)
    this.set('openMenu', null)
    if (item && !item.disabled && this.context) {
      item.onSelect(this.context)
      this.set('registryTick', this.registryTick + 1)
    }
  }

  @action
  triggerPanel(panelId: string, event?: Event): void {
    event?.stopPropagation()
    this.set('openMenu', null)
    this.registry?.togglePanel(panelId)
  }

  @action
  triggerToggle(toggleId: string, event?: Event): void {
    event?.stopPropagation()
    const t = this.registry?.listToggles().find(x => x.id === toggleId)
    if (t && this.context) {
      t.onToggle(this.context)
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
