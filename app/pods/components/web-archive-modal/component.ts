// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import { htmlSafe, type SafeString } from '@ember/template'
import { ensureArcanumModalChrome } from '../../../lib/arcanum-modal-chrome'
import { getLocale, onLocaleChange, t, type EuLocaleCode } from '../../../lib/i18n'
import template from './layout.hbs'

interface CompiledArchiveMenu {
  readonly width: number
  readonly html: string
}

interface CompiledArchivePage {
  readonly route: string
  readonly title: string
  readonly category: string
  readonly subcat: string
  readonly lastEdited: string
  readonly html: string
}

interface CompiledArchiveBundle {
  readonly format: 'openarcanum-arcanum1-web-archive'
  readonly version: number
  readonly defaultRoute: string
  readonly originalDomain: string
  readonly menus: Readonly<Record<string, CompiledArchiveMenu>>
  readonly pages: Readonly<Record<string, CompiledArchivePage>>
}

interface HistoryEntry {
  readonly route: string
  readonly hash: string
}

interface LightboxItem {
  readonly kind: 'image' | 'video'
  readonly src: string
  readonly caption: string
}

interface SidebarNavDef {
  readonly id: string
  readonly label: string
  readonly route: string
  readonly height: number
}

const SIDEBAR_NAV_DEFS: readonly SidebarNavDef[] = [
  { id: 'news', label: 'News', route: 'news/overview', height: 22 },
  { id: 'world', label: 'The World', route: 'world/tarantian', height: 23 },
  { id: 'game', label: 'The Game', route: 'game/overview', height: 23 },
  { id: 'media', label: 'Media', route: 'media/screenshots', height: 22 },
  { id: 'community', label: 'Community', route: 'community/fan-sites', height: 22 },
  { id: 'developers', label: 'Developers', route: 'developers/troika', height: 23 },
  { id: 'support', label: 'Support', route: 'support/main', height: 22 },
  { id: 'forums', label: 'Forums', route: '__forums__', height: 21 },
]

const BOOKMARK_DEFS: readonly { readonly label: string; readonly route: string }[] = [
  { label: 'Top News', route: 'news/overview' },
  { label: 'The Tarantian', route: 'world/tarantian' },
  { label: 'Races & Lore', route: 'world/races' },
  { label: 'Bestiary', route: 'world/creatures' },
  { label: 'Game Guide', route: 'game/overview' },
  { label: 'Screenshots', route: 'media/screenshots' },
  { label: 'Concept Art', route: 'media/artworks' },
  { label: '2001 Trailer', route: 'media/movies' },
  { label: 'Patch 1.0.7.4', route: 'support/patches' },
]

const ORIGINAL_DOMAIN = 'http://arcanum.sierra.com/us'
const ASSET_BASE = 'arcanum1/'
const TIMESTRIP_CYCLE_PX = 609

let cachedBundlePromise: Promise<CompiledArchiveBundle> | null = null

function loadArchiveBundle(): Promise<CompiledArchiveBundle> {
  if (!cachedBundlePromise) {
    cachedBundlePromise = fetch(`${ASSET_BASE}site-bundle.json`).then(async res => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading ${ASSET_BASE}site-bundle.json`)
      }
      return (await res.json()) as CompiledArchiveBundle
    })
  }
  return cachedBundlePromise
}

class WebArchiveModal extends Component {
  tagName = ''
  declare isOpen: boolean
  declare onClose?: () => void

  uiLocale: EuLocaleCode = getLocale()
  loading = false
  loadError = ''
  bundle: CompiledArchiveBundle | null = null

  currentRoute = 'news/overview'
  currentHash = ''
  addressInput = `${ORIGINAL_DOMAIN}/news/overview/`
  isMaximized = false
  isTransitioning = false

  historyStack: HistoryEntry[] = [{ route: 'news/overview', hash: '' }]
  historyIndex = 0

  hoveredSidebarNav: string | null = null
  hoverUrlPreview = ''
  statusNotice = ''

  lightboxGallery: LightboxItem[] = []
  lightboxIndex = -1

  activeAudioUrl = ''
  activeAudioTitle = ''

  timeTooltip = ''

  private dialogEl: HTMLDialogElement | null = null
  private wasOpen = false
  private unsubscribeLocale: (() => void) | null = null
  private rafId: number | null = null
  private lastFrameTs = 0
  private timeStripX = 0
  private preloadedNavSprites = false

  didInsertElement() {
    super.didInsertElement()
    this.dialogEl = document.querySelector<HTMLDialogElement>('dialog[data-arcanum-web-archive="true"]')
    this.unsubscribeLocale = onLocaleChange(next => {
      if (!this.isDestroyed && !this.isDestroying) {
        this.set('uiLocale', next)
      }
    })
    this.syncDialogOpenState()
    return this
  }

  didReceiveAttrs() {
    super.didReceiveAttrs()
    this.syncDialogOpenState()
  }

  willDestroyElement() {
    this.stopTimeStripAnimation()
    this.unsubscribeLocale?.()
    this.unsubscribeLocale = null
    if (this.dialogEl?.open) {
      try {
        this.dialogEl.close()
      } catch {}
    }
    this.dialogEl = null
    super.willDestroyElement()
    return this
  }

  private syncDialogOpenState(): void {
    if (typeof document === 'undefined') return
    if (!this.dialogEl) {
      this.dialogEl = document.querySelector<HTMLDialogElement>('dialog[data-arcanum-web-archive="true"]')
    }
    const dialog = this.dialogEl
    if (!dialog) return

    if (this.isOpen && !this.wasOpen) {
      this.wasOpen = true
      void ensureArcanumModalChrome()
      this.preloadNavRolloverSprites()
      if (!dialog.open) {
        dialog.showModal()
      }
      void this.ensureBundleLoaded()
      this.startTimeStripAnimation()
    } else if (!this.isOpen && this.wasOpen) {
      this.wasOpen = false
      this.stopTimeStripAnimation()
      this.set('lightboxIndex', -1)
      this.set('lightboxGallery', [])
      this.set('activeAudioUrl', '')
      if (dialog.open) {
        dialog.close()
      }
    }
  }

  private preloadNavRolloverSprites(): void {
    if (this.preloadedNavSprites || typeof Image === 'undefined') return
    this.preloadedNavSprites = true
    for (const nav of SIDEBAR_NAV_DEFS) {
      const offImg = new Image()
      offImg.src = `${ASSET_BASE}images/nav/nav-${nav.id}-off.gif`
      const onImg = new Image()
      onImg.src = `${ASSET_BASE}images/nav/nav-${nav.id}-on.gif`
    }
  }

  private async ensureBundleLoaded(): Promise<void> {
    if (this.bundle || this.loading) return
    this.set('loading', true)
    this.set('loadError', '')
    try {
      const loaded = await loadArchiveBundle()
      if (this.isDestroyed || this.isDestroying) return
      this.set('bundle', loaded)
      const initialRoute = loaded.pages[this.currentRoute] ? this.currentRoute : loaded.defaultRoute
      this.set('currentRoute', initialRoute)
      this.set('addressInput', this.formatDisplayUrl(initialRoute, this.currentHash))
    } catch (err) {
      if (this.isDestroyed || this.isDestroying) return
      cachedBundlePromise = null
      this.set('loadError', err instanceof Error ? err.message : String(err))
    } finally {
      if (!this.isDestroyed && !this.isDestroying) {
        this.set('loading', false)
      }
    }
  }

  private startTimeStripAnimation(): void {
    if (this.rafId !== null || typeof window === 'undefined') return
    this.lastFrameTs = 0
    const tick = (now: number) => {
      if (!this.wasOpen || this.isDestroyed || this.isDestroying) {
        this.rafId = null
        return
      }
      if (this.lastFrameTs > 0) {
        const dtMs = Math.min(100, now - this.lastFrameTs)
        // Original main.js shifted -0.5px every 50ms (-10px / second) across a 609px seamless cycle
        this.timeStripX = (this.timeStripX - (dtMs / 50) * 0.5) % TIMESTRIP_CYCLE_PX
        const el = this.dialogEl?.querySelector<HTMLElement>('[data-webarchive-timeline="true"]')
        if (el) {
          el.style.backgroundPosition = `${Math.floor(this.timeStripX)}px 0px`
        }
      }
      this.lastFrameTs = now
      this.rafId = window.requestAnimationFrame(tick)
    }
    this.rafId = window.requestAnimationFrame(tick)
  }

  private stopTimeStripAnimation(): void {
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId)
    }
    this.rafId = null
  }

  private formatDisplayUrl(route: string, hash: string): string {
    const cleanHash = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : ''
    return `${ORIGINAL_DOMAIN}/${route}/${cleanHash}`
  }

  @computed('uiLocale')
  get labels() {
    void this.uiLocale
    return {
      windowTitle: t('webArchive.windowTitle'),
      back: t('webArchive.back'),
      forward: t('webArchive.forward'),
      home: t('webArchive.home'),
      reload: t('webArchive.reload'),
      go: t('webArchive.go'),
      maximize: t('webArchive.maximize'),
      restore: t('webArchive.restore'),
      close: t('webArchive.close'),
      addressLabel: t('webArchive.addressLabel'),
      bookmarks: t('webArchive.bookmarks'),
      loading: t('webArchive.loading'),
      error: t('webArchive.error'),
      statusReady: t('webArchive.statusReady'),
      externalBlocked: t('webArchive.externalBlocked'),
      forumsArchived: t('webArchive.forumsArchived'),
      downloadArchived: t('webArchive.downloadArchived'),
      lightboxPrev: t('webArchive.lightboxPrev'),
      lightboxNext: t('webArchive.lightboxNext'),
      lightboxClose: t('webArchive.lightboxClose'),
    }
  }

  get assetBase(): string {
    return ASSET_BASE
  }

  @computed('bundle')
  get bundleReady(): boolean {
    return Boolean(this.bundle)
  }

  @computed('bundle', 'currentRoute')
  get currentPage(): CompiledArchivePage | null {
    if (!this.bundle) return null
    return this.bundle.pages[this.currentRoute] ?? this.bundle.pages[this.bundle.defaultRoute] ?? null
  }

  @computed('currentPage')
  get currentPageTitle(): string {
    return this.currentPage?.title ?? 'News | Overview'
  }

  @computed('currentPage')
  get currentCat(): string {
    return this.currentPage?.category ?? 'news'
  }

  @computed('currentPage')
  get currentSubcat(): string {
    return this.currentPage?.subcat ?? 'overview'
  }

  @computed('currentPage')
  get currentLastEdited(): string {
    return this.currentPage?.lastEdited ?? 'December 6, 2012'
  }

  @computed('currentPage')
  get currentBodyHtml(): SafeString {
    const raw = this.currentPage?.html ?? ''
    return htmlSafe(raw.replace(/%base%/g, ASSET_BASE))
  }

  @computed('bundle', 'currentCat')
  get activeMenu(): CompiledArchiveMenu | null {
    if (!this.bundle) return null
    return this.bundle.menus[this.currentCat] ?? null
  }

  @computed('activeMenu', 'currentSubcat')
  get activeMenuHtml(): SafeString {
    if (!this.activeMenu) return htmlSafe('')
    let html = this.activeMenu.html.replace(/%base%/g, ASSET_BASE)
    // Highlight the active subcategory button (`-off.gif` -> `-on.gif`)
    const activeId = `subnav-${this.currentSubcat}`
    html = html.replace(
      new RegExp(`(<img[^>]*id=["']${activeId}["'][^>]*src=["'][^"']*?)-off\\.gif(["'])`, 'i'),
      '$1-on.gif$2',
    )
    return htmlSafe(html)
  }

  @computed('activeMenu')
  get activeChainsStyle(): SafeString {
    const w = this.activeMenu?.width ?? 185
    return htmlSafe(`background-image:url('${ASSET_BASE}images/chains.gif');width:${w}px;`)
  }

  get sidebarBgStyle(): SafeString {
    return htmlSafe(`background-image:url('${ASSET_BASE}images/left-repeating.gif');`)
  }

  get parchmentBgStyle(): SafeString {
    return htmlSafe(`background-image:url('${ASSET_BASE}images/background.gif');`)
  }

  get headerBgStyle(): SafeString {
    return htmlSafe(`background-image:url('${ASSET_BASE}images/top-repeater.jpg');`)
  }

  get middleHeaderBgStyle(): SafeString {
    return htmlSafe(`background-image:url('${ASSET_BASE}images/middle-repeater.gif');`)
  }

  get timeStripStyle(): SafeString {
    return htmlSafe(
      `background-image:url('${ASSET_BASE}images/topbar-timestrip3.jpg');background-position:${Math.floor(this.timeStripX)}px 0px;`,
    )
  }

  @computed('currentCat', 'hoveredSidebarNav')
  get sidebarNavItems() {
    return SIDEBAR_NAV_DEFS.map(item => {
      const lit = this.currentCat === item.id || this.hoveredSidebarNav === item.id
      const suffix = lit ? 'on' : 'off'
      return {
        ...item,
        displayHref:
          item.route === '__forums__' ? 'http://forums.sierra.com/arcanum/' : `${ORIGINAL_DOMAIN}/${item.route}/`,
        imgSrc: `${ASSET_BASE}images/nav/nav-${item.id}-${suffix}.gif`,
        sizeStyle: htmlSafe(`width:155px;height:${item.height}px;`),
      }
    })
  }

  @computed('currentRoute')
  get bookmarks() {
    return BOOKMARK_DEFS.map(bm => ({
      ...bm,
      isActive: this.currentRoute === bm.route,
    }))
  }

  @computed('historyIndex')
  get canGoBack(): boolean {
    return this.historyIndex > 0
  }

  @computed('historyIndex', 'historyStack.length')
  get canGoForward(): boolean {
    return this.historyIndex < this.historyStack.length - 1
  }

  @computed('lightboxGallery.[]', 'lightboxIndex')
  get lightboxItem(): LightboxItem | null {
    if (this.lightboxIndex < 0 || this.lightboxIndex >= this.lightboxGallery.length) return null
    return this.lightboxGallery[this.lightboxIndex] ?? null
  }

  @computed('lightboxItem')
  get isLightboxVideo(): boolean {
    return this.lightboxItem?.kind === 'video'
  }

  @computed('lightboxGallery.length', 'isLightboxVideo')
  get hasLightboxGallery(): boolean {
    return !this.isLightboxVideo && this.lightboxGallery.length > 1
  }

  @computed('lightboxIndex', 'lightboxGallery.length')
  get lightboxPositionLabel(): string {
    return `${this.lightboxIndex + 1} / ${this.lightboxGallery.length}`
  }

  @computed('hoverUrlPreview', 'statusNotice', 'labels.statusReady')
  get displayedStatusText(): string {
    if (this.hoverUrlPreview) return this.hoverUrlPreview
    if (this.statusNotice) return this.statusNotice
    return this.labels.statusReady
  }

  private applyRouteSelection(route: string, hash: string, pushHistory: boolean): void {
    const bundle = this.bundle
    if (!bundle) return

    // Resolve route (strip trailing slash, support index fallbacks)
    let normalized = route.trim().replace(/^\/+|\/+$/g, '')
    if (!normalized) normalized = bundle.defaultRoute
    if (!bundle.pages[normalized]) {
      const candidates = [`${normalized}/overview`, `${normalized}/main`, `${normalized}/tarantian`]
      const found = candidates.find(c => Boolean(bundle.pages[c]))
      if (!found) {
        this.set('statusNotice', `404 — Page not found in archive: ${normalized}`)
        return
      }
      normalized = found
    }

    const cleanHash = hash.replace(/^#/, '')
    this.set('statusNotice', '')
    this.set('currentRoute', normalized)
    this.set('currentHash', cleanHash)
    this.set('addressInput', this.formatDisplayUrl(normalized, cleanHash))

    if (pushHistory) {
      const currentEntry = this.historyStack[this.historyIndex]
      if (!currentEntry || currentEntry.route !== normalized || currentEntry.hash !== cleanHash) {
        const nextStack = this.historyStack.slice(0, this.historyIndex + 1)
        nextStack.push({ route: normalized, hash: cleanHash })
        this.set('historyStack', nextStack)
        this.set('historyIndex', nextStack.length - 1)
      }
    }

    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        if (this.isDestroyed || this.isDestroying) return
        this.scrollViewportToHash(cleanHash)
      })
    }
  }

  private scrollViewportToHash(cleanHash: string): void {
    const scroller = this.dialogEl?.querySelector<HTMLElement>('[data-webarchive-scroll="true"]')
    if (!scroller) return

    for (const prev of scroller.querySelectorAll('.nav-highlight')) {
      prev.classList.remove('nav-highlight')
    }

    if (!cleanHash || cleanHash === 'top') {
      scroller.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const safeId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(cleanHash) : cleanHash
    const target =
      scroller.querySelector<HTMLElement>(`#${safeId}`) ?? scroller.querySelector<HTMLElement>(`[name="${safeId}"]`)
    if (target) {
      const scrollerRect = scroller.getBoundingClientRect()
      const targetRect = target.getBoundingClientRect()
      const nextTop = scroller.scrollTop + (targetRect.top - scrollerRect.top) - 14
      scroller.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' })
      target.classList.add('nav-highlight')
    }
  }

  private openImageInLightbox(clickedAnchor: HTMLAnchorElement, directSrc: string): void {
    const scroller = this.dialogEl?.querySelector<HTMLElement>('[data-webarchive-scroll="true"]')
    const galleryAnchors = scroller
      ? Array.from(
          scroller.querySelectorAll<HTMLAnchorElement>(
            'a.image-thumb, a[href$="-1280.jpg"], a[href$=".gif"][class*="thumb"]',
          ),
        )
      : [clickedAnchor]

    const items: LightboxItem[] = []
    let targetIndex = 0

    for (const anchor of galleryAnchors) {
      const href = anchor.getAttribute('href') ?? ''
      if (!href) continue
      const caption = this.deriveImageCaption(anchor, href)
      if (anchor === clickedAnchor || href === directSrc) {
        targetIndex = items.length
      }
      items.push({ kind: 'image', src: href, caption })
    }

    if (items.length === 0) {
      items.push({
        kind: 'image',
        src: directSrc,
        caption: this.deriveImageCaption(clickedAnchor, directSrc),
      })
      targetIndex = 0
    }

    this.set('lightboxGallery', items)
    this.set('lightboxIndex', targetIndex)
  }

  private deriveImageCaption(anchor: HTMLAnchorElement, href: string): string {
    const parent = anchor.parentElement
    if (parent) {
      const siblingLinks = Array.from(parent.querySelectorAll('a')).filter(a => a !== anchor)
      const label = siblingLinks[0]?.textContent?.trim()
      if (label) return label
    }
    const imgAlt = anchor.querySelector('img')?.getAttribute('alt')?.trim()
    if (imgAlt && imgAlt.toLowerCase() !== 'click to enlarge') return imgAlt
    const filename = href.split('/').pop() ?? href
    return filename.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ')
  }

  @action
  stopPropagation(event: Event): void {
    event.stopPropagation()
  }

  @action
  handleDialogCancel(event: Event): void {
    // When the inner media lightbox is open, Esc dismisses the lightbox first.
    if (this.lightboxIndex >= 0) {
      event.preventDefault()
      this.closeLightbox()
    }
  }

  @action
  handleDialogClose(): void {
    if (this.dialogEl) {
      this.dialogEl.returnValue = ''
    }
    if (this.wasOpen) {
      this.wasOpen = false
      this.stopTimeStripAnimation()
      this.onClose?.()
    }
  }

  @action
  handleDialogKeyDown(event: KeyboardEvent): void {
    event.stopPropagation()
    if (this.lightboxIndex >= 0 && this.hasLightboxGallery) {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        this.stepLightbox(-1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        this.stepLightbox(1)
      }
    }
  }

  @action
  closeModal(): void {
    this.set('lightboxIndex', -1)
    this.set('lightboxGallery', [])
    this.set('activeAudioUrl', '')
    if (this.dialogEl?.open) {
      this.dialogEl.close()
    } else {
      this.wasOpen = false
      this.stopTimeStripAnimation()
      this.onClose?.()
    }
  }

  @action
  toggleMaximized(): void {
    this.set('isMaximized', !this.isMaximized)
  }

  @action
  setHoveredSidebarNav(navId: string | null): void {
    this.set('hoveredSidebarNav', navId)
    if (!navId) {
      this.set('hoverUrlPreview', '')
      return
    }
    const found = SIDEBAR_NAV_DEFS.find(n => n.id === navId)
    if (found) {
      this.set(
        'hoverUrlPreview',
        found.route === '__forums__'
          ? 'http://forums.sierra.com/arcanum/ (Archived 2001)'
          : `${ORIGINAL_DOMAIN}/${found.route}/`,
      )
    }
  }

  @action
  handleSidebarNavClick(route: string, event?: Event): void {
    event?.preventDefault()
    if (route === '__forums__') {
      this.set('statusNotice', this.labels.forumsArchived)
      return
    }
    this.applyRouteSelection(route, '', true)
  }

  @action
  navigateToRoute(route: string, hash: string): void {
    this.applyRouteSelection(route, hash, true)
  }

  @action
  goBack(): void {
    if (!this.canGoBack) return
    const nextIdx = this.historyIndex - 1
    const entry = this.historyStack[nextIdx]
    if (!entry) return
    this.set('historyIndex', nextIdx)
    this.applyRouteSelection(entry.route, entry.hash, false)
  }

  @action
  goForward(): void {
    if (!this.canGoForward) return
    const nextIdx = this.historyIndex + 1
    const entry = this.historyStack[nextIdx]
    if (!entry) return
    this.set('historyIndex', nextIdx)
    this.applyRouteSelection(entry.route, entry.hash, false)
  }

  @action
  goHome(): void {
    this.applyRouteSelection(this.bundle?.defaultRoute ?? 'news/overview', '', true)
  }

  @action
  reloadCurrentPage(): void {
    this.set('isTransitioning', true)
    this.scrollViewportToHash(this.currentHash)
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        if (!this.isDestroyed && !this.isDestroying) {
          this.set('isTransitioning', false)
        }
      }, 140)
    }
  }

  @action
  updateAddressInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    this.set('addressInput', target?.value ?? '')
  }

  @action
  submitAddressBar(event: Event): void {
    event.preventDefault()
    let raw = this.addressInput.trim()
    if (!raw) return
    raw = raw
      .replace(/^https?:\/\/(?:arcanum\.sierra\.com\/us|arcanum1\.game-alive\.com)\/?/i, '')
      .replace(/^arcanum1\//i, '')
    const [routePart = '', hashPart = ''] = raw.split('#')
    this.applyRouteSelection(routePart, hashPart, true)
  }

  @action
  refreshTimeTooltip(): void {
    this.set('timeTooltip', `Your time is: ${new Date().toLocaleString()}`)
  }

  @action
  handleSubmenuMouseOver(event: MouseEvent): void {
    const target = (event.target as Element | null)?.closest('a')
    const img = target?.querySelector<HTMLImageElement>('img.subnav')
    if (!img) return
    const src = img.getAttribute('src') ?? ''
    if (src.includes('-off.')) {
      img.setAttribute('src', src.replace('-off.', '-on.'))
    }
    const rawHref = target?.getAttribute('href') ?? ''
    if (rawHref.startsWith(ASSET_BASE)) {
      this.set('hoverUrlPreview', `${ORIGINAL_DOMAIN}/${rawHref.slice(ASSET_BASE.length)}`)
    }
  }

  @action
  handleSubmenuMouseOut(event: MouseEvent): void {
    const target = (event.target as Element | null)?.closest('a')
    const img = target?.querySelector<HTMLImageElement>('img.subnav')
    this.set('hoverUrlPreview', '')
    if (!img) return
    const activeId = `subnav-${this.currentSubcat}`
    if (img.id === activeId) return
    const src = img.getAttribute('src') ?? ''
    if (src.includes('-on.')) {
      img.setAttribute('src', src.replace('-on.', '-off.'))
    }
  }

  @action
  handleSubmenuClick(event: MouseEvent): void {
    const anchor = (event.target as Element | null)?.closest('a')
    if (!anchor) return
    event.preventDefault()
    const rawHref = anchor.getAttribute('href') ?? ''
    if (rawHref.startsWith(ASSET_BASE)) {
      const rel = rawHref.slice(ASSET_BASE.length)
      const [routePart = '', hashPart = ''] = rel.split('#')
      this.applyRouteSelection(routePart, hashPart, true)
    }
  }

  @action
  handleContentMouseOver(event: MouseEvent): void {
    const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]')
    if (!anchor) return
    const rawHref = anchor.getAttribute('href') ?? ''
    if (rawHref.startsWith(ASSET_BASE)) {
      this.set('hoverUrlPreview', `${ORIGINAL_DOMAIN}/${rawHref.slice(ASSET_BASE.length)}`)
    } else if (rawHref.startsWith('#') && rawHref.length > 1) {
      this.set('hoverUrlPreview', this.formatDisplayUrl(this.currentRoute, rawHref))
    } else if (rawHref.startsWith('http://') || rawHref.startsWith('https://') || rawHref.startsWith('mailto:')) {
      this.set('hoverUrlPreview', `${this.labels.externalBlocked} ${rawHref}`)
    }
  }

  @action
  handleContentMouseOut(event: MouseEvent): void {
    const anchor = (event.target as Element | null)?.closest('a[href]')
    if (anchor) {
      this.set('hoverUrlPreview', '')
    }
  }

  @action
  handleContentClick(event: MouseEvent): void {
    const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]')
    if (!anchor) return
    event.preventDefault()

    const rawHref = (anchor.getAttribute('href') ?? '').trim()
    if (!rawHref) return

    // 1. Caption `<a href="#">Screenshot One</a>` right below an `.image-thumb`
    if (rawHref === '#' || rawHref === `${ASSET_BASE}#` || rawHref === `${ASSET_BASE}#/`) {
      const siblingThumb = anchor.parentElement?.querySelector<HTMLAnchorElement>('a.image-thumb')
      if (siblingThumb) {
        const thumbHref = siblingThumb.getAttribute('href') ?? ''
        if (thumbHref) {
          this.openImageInLightbox(siblingThumb, thumbHref)
          return
        }
      }
      this.set('statusNotice', `${this.labels.externalBlocked} http://www.sierra.com/`)
      return
    }

    // 2. In-page `#anchor` navigation
    if (rawHref.startsWith('#')) {
      const cleanHash = rawHref.slice(1)
      this.set('currentHash', cleanHash)
      this.set('addressInput', this.formatDisplayUrl(this.currentRoute, cleanHash))
      this.scrollViewportToHash(cleanHash)
      return
    }

    // 3. Lightbox images (`.image-thumb` or `.jpg`/`.gif` media links)
    if (anchor.classList.contains('image-thumb') || /\.(?:gif|jpe?g|png)$/i.test(rawHref.split('#')[0] ?? '')) {
      this.openImageInLightbox(anchor, rawHref)
      return
    }

    // 4. Gameplay trailer video (`.webm`)
    if (anchor.classList.contains('video-thumb') || /\.webm$/i.test(rawHref)) {
      this.set('lightboxGallery', [
        {
          kind: 'video',
          src: rawHref,
          caption: 'Arcanum: Of Steamworks & Magick Obscura — Gameplay Trailer (2001)',
        },
      ])
      this.set('lightboxIndex', 0)
      return
    }

    // 5. Inline audio recording (`.mp3` — The Honorable Franklin Payne)
    if (/\.mp3$/i.test(rawHref)) {
      this.set('activeAudioUrl', rawHref)
      this.set('activeAudioTitle', anchor.textContent?.trim() || 'The Honorable Franklin Payne (2001)')
      return
    }

    // 6. Legacy archived Windows downloads (`.zip`, `.exe`, `.mus`, `.htm`)
    if (rawHref.startsWith(`${ASSET_BASE}files/`) || /\.(?:zip|exe|mus|wmv)$/i.test(rawHref)) {
      const fileName = rawHref.split('/').pop() ?? rawHref
      this.set('statusNotice', `${this.labels.downloadArchived} ${fileName}`)
      return
    }

    // 7. Internal archive routes (`arcanum1/<route>/[#hash]`)
    if (rawHref.startsWith(ASSET_BASE)) {
      const rel = rawHref.slice(ASSET_BASE.length)
      const [routePart = '', hashPart = ''] = rel.split('#')
      this.applyRouteSelection(routePart, hashPart, true)
      return
    }

    // 8. Historical 2000–2002 external URLs (`http://...`, `mailto:...`) — keep user safely inside the game
    this.set('statusNotice', `${this.labels.externalBlocked} ${rawHref}`)
  }

  @action
  stepLightbox(delta: -1 | 1): void {
    const len = this.lightboxGallery.length
    if (len <= 1) return
    const next = (this.lightboxIndex + delta + len) % len
    this.set('lightboxIndex', next)
  }

  @action
  closeLightbox(): void {
    this.set('lightboxIndex', -1)
    this.set('lightboxGallery', [])
  }

  @action
  handleLightboxBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeLightbox()
    }
  }

  @action
  closeAudioPlayer(): void {
    this.set('activeAudioUrl', '')
    this.set('activeAudioTitle', '')
  }
}

export default setComponentTemplate(template, WebArchiveModal)
