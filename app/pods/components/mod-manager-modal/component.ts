// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import type { ActiveModDescriptor } from '@openarcanum/agate/browser'
import { ensureArcanumModalChrome } from '../../../lib/arcanum-modal-chrome'
import template from './layout.hbs'

interface ModRowView {
  readonly mod: ActiveModDescriptor
  readonly index: number
  readonly orderNumber: number
  readonly isFirst: boolean
  readonly isLast: boolean
  readonly isBusy: boolean
  readonly isConfirmingDelete: boolean
  readonly isActiveStudio: boolean
  readonly kindLabel: string
  readonly scopeLabel: string
}

class ModManagerModal extends Component {
  tagName = ''
  declare isOpen: boolean
  declare inGame?: boolean
  declare activeStudioModId?: string | null
  declare onClose?: () => void
  declare onModsChanged?: (mods: readonly ActiveModDescriptor[]) => void
  declare onEditInStudio?: (modId: string) => void

  mods: readonly ActiveModDescriptor[] = []
  loading = false
  creating = false
  importing = false
  busyModId: string | null = null
  confirmDeleteModId: string | null = null
  currentStudioModId: string | null = null

  modSlug = ''
  modName = ''
  modAuthor = ''
  modDesc = ''
  unpackOnImport = false

  noticeMessage = ''
  noticeKind: 'info' | 'success' | 'error' = 'info'

  private wasOpen = false
  private refreshGeneration = 0
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.isOpen) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      this.closeModal()
    }
  }

  private get modWorkspaces() {
    return window.openArcanumDesktop?.editor?.modWorkspaces ?? null
  }

  didInsertElement() {
    super.didInsertElement()
    void ensureArcanumModalChrome()
    window.addEventListener('keydown', this.onKeyDown, true)
    if (this.isOpen) {
      this.wasOpen = true
      void this.refreshMods()
    }
    return this
  }

  didReceiveAttrs() {
    super.didReceiveAttrs()
    if (this.isOpen && !this.wasOpen) {
      this.wasOpen = true
      void ensureArcanumModalChrome()
      this.set('confirmDeleteModId', null)
      void this.refreshMods()
    } else if (!this.isOpen && this.wasOpen) {
      this.wasOpen = false
      this.set('confirmDeleteModId', null)
    }
  }

  willDestroyElement() {
    window.removeEventListener('keydown', this.onKeyDown, true)
    super.willDestroyElement()
    return this
  }

  @computed('mods.[]', 'busyModId', 'confirmDeleteModId', 'activeStudioModId', 'currentStudioModId')
  get modRows(): readonly ModRowView[] {
    const activeId = this.currentStudioModId ?? this.activeStudioModId ?? null
    const list = this.mods
    return list.map((mod, index) => ({
      mod,
      index,
      orderNumber: index + 1,
      isFirst: index === 0,
      isLast: index === list.length - 1,
      isBusy: this.busyModId === mod.id,
      isConfirmingDelete: this.confirmDeleteModId === mod.id,
      isActiveStudio: Boolean(activeId && mod.id === activeId),
      kindLabel: mod.writable ? 'Git Workspace' : 'Packed .oamod',
      scopeLabel: mod.isMapOnly ? 'Map-Only' : 'DB / Assets',
    }))
  }

  @computed('mods.[]')
  get installedCount(): number {
    return this.mods.length
  }

  @computed('mods.[]')
  get enabledCount(): number {
    return this.mods.filter(m => m.enabled).length
  }

  @computed('creating', 'modSlug', 'modName')
  get createDisabled(): boolean {
    if (this.creating) return true
    return !this.modSlug.trim() && !this.modName.trim()
  }

  @computed('noticeKind')
  get noticeClass(): string {
    if (this.noticeKind === 'error') return 'is-error'
    if (this.noticeKind === 'success') return 'is-success'
    return 'is-info'
  }

  private setNotice(message: string, kind: 'info' | 'success' | 'error' = 'info'): void {
    if (this.isDestroyed || this.isDestroying) return
    this.set('noticeMessage', message)
    this.set('noticeKind', kind)
  }

  private deriveSlug(): string {
    const raw = (this.modSlug.trim() || this.modName.trim())
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
    return raw
  }

  @action
  stopPropagation(event: Event): void {
    event.stopPropagation()
  }

  @action
  closeModal(): void {
    this.set('confirmDeleteModId', null)
    this.onClose?.()
  }

  @action
  dismissNotice(): void {
    this.set('noticeMessage', '')
  }

  @action
  updateField(field: 'modSlug' | 'modName' | 'modAuthor' | 'modDesc', event: Event): void {
    const target = event.target as HTMLInputElement | null
    this.set(field, target?.value ?? '')
  }

  @action
  toggleUnpackOnImport(event: Event): void {
    const target = event.target as HTMLInputElement | null
    this.set('unpackOnImport', Boolean(target?.checked))
  }

  @action
  async refreshMods(): Promise<void> {
    const ws = this.modWorkspaces
    if (!ws) {
      this.set('mods', [])
      this.setNotice('Desktop Mod Workspace bridge is unavailable in this environment.', 'error')
      return
    }
    const gen = ++this.refreshGeneration
    this.set('loading', true)
    try {
      const list = await ws.list()
      if (this.isDestroyed || this.isDestroying || gen !== this.refreshGeneration) return
      this.set('mods', list)
      this.onModsChanged?.(list)
    } catch (err) {
      if (this.isDestroyed || this.isDestroying || gen !== this.refreshGeneration) return
      this.setNotice(`Failed to list mods: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      if (!this.isDestroyed && !this.isDestroying && gen === this.refreshGeneration) {
        this.set('loading', false)
      }
    }
  }

  @action
  async createMod(event?: Event): Promise<void> {
    event?.preventDefault()
    const ws = this.modWorkspaces
    if (!ws || this.creating) return
    const slug = this.deriveSlug()
    if (!slug || slug.length < 2) {
      this.setNotice('Enter a mod slug (2-63 lowercase letters, numbers, hyphens, or underscores).', 'error')
      return
    }
    const displayName = this.modName.trim() || slug
    const author = this.modAuthor.trim() || 'Local Creator'
    const description = this.modDesc.trim()

    this.set('creating', true)
    this.set('confirmDeleteModId', null)
    try {
      const created = await ws.create({
        id: slug,
        name: displayName,
        author,
        description,
      })
      if (this.isDestroyed || this.isDestroying) return
      this.set('currentStudioModId', created.id)
      this.set('modSlug', '')
      this.set('modName', '')
      this.set('modDesc', '')
      this.setNotice(`Created Git-backed mod "${created.name}" (${created.id}) and enabled in load order.`, 'success')
      await this.refreshMods()
    } catch (err) {
      this.setNotice(`Create mod failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      if (!this.isDestroyed && !this.isDestroying) this.set('creating', false)
    }
  }

  @action
  async importOamod(): Promise<void> {
    const ws = this.modWorkspaces
    if (!ws?.importPackage || this.importing) return
    this.set('importing', true)
    this.set('confirmDeleteModId', null)
    try {
      let archivePath: string | null = null
      if (ws.pickOamodFile) {
        const picked = await ws.pickOamodFile()
        if (picked.canceled || !picked.filePath) return
        archivePath = picked.filePath
      }
      if (!archivePath) {
        this.setNotice('No .oamod archive selected.', 'info')
        return
      }
      const imported = await ws.importPackage(archivePath, this.unpackOnImport)
      if (this.isDestroyed || this.isDestroying) return
      this.setNotice(
        `Imported "${imported.name}" (${imported.id}@${imported.semver}, ${imported.writable ? 'unpacked Git workspace' : 'packed .oamod'}).`,
        'success',
      )
      await this.refreshMods()
    } catch (err) {
      this.setNotice(`Import rejected: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      if (!this.isDestroyed && !this.isDestroying) this.set('importing', false)
    }
  }

  @action
  async openModsFolder(): Promise<void> {
    const ws = this.modWorkspaces
    if (!ws?.openModsFolder) {
      this.setNotice('Open Mods Folder is unavailable in this environment.', 'error')
      return
    }
    try {
      const res = await ws.openModsFolder()
      if (res.ok) {
        this.setNotice(`Opened mods directory: ${res.path}`, 'info')
      } else {
        this.setNotice(`Could not open mods directory (${res.path}): ${res.error ?? 'unknown error'}`, 'error')
      }
    } catch (err) {
      this.setNotice(`Open mods folder failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    }
  }

  @action
  async toggleModEnabled(mod: ActiveModDescriptor): Promise<void> {
    const ws = this.modWorkspaces
    if (!ws) return
    this.set('busyModId', mod.id)
    try {
      const list = await ws.setEnabled(mod.id, !mod.enabled)
      if (this.isDestroyed || this.isDestroying) return
      this.set('mods', list)
      this.onModsChanged?.(list)
      this.setNotice(`${mod.name} ${!mod.enabled ? 'enabled' : 'disabled'} in load order.`, 'info')
    } catch (err) {
      this.setNotice(`Toggle failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      if (!this.isDestroyed && !this.isDestroying) this.set('busyModId', null)
    }
  }

  @action
  async moveModOrder(index: number, delta: -1 | 1): Promise<void> {
    const ws = this.modWorkspaces
    if (!ws) return
    const target = index + delta
    if (target < 0 || target >= this.mods.length) return
    const moved = this.mods[index]!
    const ids = this.mods.map(m => m.id)
    ids[index] = ids[target]!
    ids[target] = moved.id
    this.set('busyModId', moved.id)
    try {
      const list = await ws.reorder(ids)
      if (this.isDestroyed || this.isDestroying) return
      this.set('mods', list)
      this.onModsChanged?.(list)
      this.setNotice(`Moved "${moved.name}" to load order #${target + 1}.`, 'info')
    } catch (err) {
      this.setNotice(`Reorder failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      if (!this.isDestroyed && !this.isDestroying) this.set('busyModId', null)
    }
  }

  @action
  async exportModOamod(mod: ActiveModDescriptor): Promise<void> {
    const ws = this.modWorkspaces
    if (!ws?.exportPackage) return
    this.set('busyModId', mod.id)
    try {
      const res = await ws.exportPackage(mod.id)
      if (this.isDestroyed || this.isDestroying) return
      const kib = Math.max(1, Math.round(res.byteLength / 1024))
      this.setNotice(`Published ${res.entryCount} entries (${kib} KiB) → ${res.outPath}`, 'success')
    } catch (err) {
      this.setNotice(`Export .oamod failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      if (!this.isDestroyed && !this.isDestroying) this.set('busyModId', null)
    }
  }

  @action
  async editInStudio(mod: ActiveModDescriptor): Promise<void> {
    const ws = this.modWorkspaces
    if (!ws || !mod.writable) return
    this.set('busyModId', mod.id)
    try {
      await ws.setActive(mod.id)
      if (this.isDestroyed || this.isDestroying) return
      this.set('currentStudioModId', mod.id)
      await this.refreshMods()
      if (this.onEditInStudio) {
        this.onEditInStudio(mod.id)
      } else {
        this.setNotice(`"${mod.name}" set as active WorldEd Studio workspace (press F4 in-game to edit).`, 'success')
      }
    } catch (err) {
      this.setNotice(`Could not activate Studio mod: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      if (!this.isDestroyed && !this.isDestroying) this.set('busyModId', null)
    }
  }

  @action
  async requestDeleteMod(mod: ActiveModDescriptor): Promise<void> {
    if (this.confirmDeleteModId !== mod.id) {
      this.set('confirmDeleteModId', mod.id)
      return
    }
    const ws = this.modWorkspaces
    if (!ws?.delete) return
    this.set('busyModId', mod.id)
    this.set('confirmDeleteModId', null)
    try {
      const list = await ws.delete(mod.id)
      if (this.isDestroyed || this.isDestroying) return
      if (this.currentStudioModId === mod.id) this.set('currentStudioModId', null)
      this.set('mods', list)
      this.onModsChanged?.(list)
      this.setNotice(`Removed mod "${mod.name}" (${mod.id}).`, 'info')
    } catch (err) {
      this.setNotice(`Delete failed: ${err instanceof Error ? err.message : String(err)}`, 'error')
    } finally {
      if (!this.isDestroyed && !this.isDestroying) this.set('busyModId', null)
    }
  }

  @action
  cancelDeleteMod(): void {
    this.set('confirmDeleteModId', null)
  }
}

export default setComponentTemplate(template, ModManagerModal)
