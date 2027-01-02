// SPDX-License-Identifier: GPL-3.0-or-later
import type { ArcanumHudController } from '@openarcanum/agate/browser'
import type { GameClient, ItemRow } from '../../../types/runtime'
import type GuiButton from '../../../pods/components/gui-button/component'
import { DISCIPLINE_ORDER } from '../data/hud-constants'
import {
  computeDisciplineManualBonus,
  FALLBACK_DISCIPLINE_OVERVIEW,
  resolveSchematicOutputQuantity,
  SCHEMATIC_DISCIPLINE_FALLBACK,
  SCHEMATIC_DISCIPLINE_TITLE_SPRITE,
  type LoadedArchiveSchematics,
} from '../data/archive-schematic-catalog'
import { ensureOverlayHost, escapeHtml, setOverlayHtml } from '../dom-helpers'

export interface SchematicsRendererHost {
  readonly client: GameClient
  readonly controller: ArcanumHudController
  readonly archiveSchematics: LoadedArchiveSchematics | null
  readonly selectedDiscipline: string
  readonly selectedSchematicType: 'learned' | 'found'
  readonly learnedFoundSchematicIds: ReadonlySet<string>
  readonly state: { schematicPageIndex: number }
  readonly currentDisciplineSchematics: () => ReturnType<typeof ArcanumHudController.catalogs.schematics.filter>
  readonly getUnifiedInventoryItems: () => readonly ItemRow[]
  readonly resolveSchematicIngredients: (sc: (typeof ArcanumHudController.catalogs.schematics)[number]) => readonly [string, string]
  readonly resolveItemIconHtml: (item: { label: string; prototypeId?: number }) => string
  readonly craftRetailOrBetaSchematic: (schematicId?: string) => Promise<unknown>
  readonly bindEntryToQuickslot: (kind: 'spell' | 'item' | 'schematic' | 'skill', id: string, label: string) => void
  readonly getPartyCraftInventoryItems?: () => readonly ItemRow[]
  readonly isSchematicPinned?: (labelOrId: string) => boolean
  readonly togglePinnedSchematic?: (label: string) => void
  readonly enhancedQolEnabled?: boolean
}

export function renderSchematicsModal(ctx: SchematicsRendererHost): void {
  const mgr = ctx.client.guiManager
  const schemaWin = mgr.findWidget('schemaWin')
  if (!schemaWin) return
  schemaWin.element?.setAttribute('data-arcanum-window', 'schematics')
  const discIds = [
    'herbology',
    'chemistry',
    'electric',
    'explosives',
    'gun-smithy',
    'mechanical',
    'smithy',
    'therapeutics',
  ] as const
  for (let i = 0; i < discIds.length; i++) {
    const tabBtn = (mgr.findWidget(`schemaWin.disciplineTabBtn${i}`) ?? mgr.findWidget(`disciplineTabBtn${i}`)) as
      | GuiButton
      | undefined
    tabBtn?.setActiveState(discIds[i] === ctx.selectedDiscipline)
  }

  const snap = ctx.controller.viewModel.snapshot
  const rawList = ctx.currentDisciplineSchematics()
  const learnedDegrees = snap?.actor.disciplines[ctx.selectedDiscipline] ?? 0
  const knownList =
    ctx.selectedSchematicType === 'learned'
      ? rawList.filter(sc => (sc.degree ?? 1) <= learnedDegrees)
      : rawList.filter(
          sc => ctx.learnedFoundSchematicIds.has(sc.id) || (snap?.actor.knownSchematics ?? []).includes(sc.id),
        )

  ;(mgr.findWidget('schemaWin.switchToLearnedBtn') as GuiButton | undefined)?.setActiveState(
    ctx.selectedSchematicType === 'learned',
  )
  ;(mgr.findWidget('schemaWin.switchToFoundBtn') as GuiButton | undefined)?.setActiveState(
    ctx.selectedSchematicType === 'found',
  )

  const prevCurlBtn = mgr.findWidget('schemaWin.prevBtn')
  const nextCurlBtn = mgr.findWidget('schemaWin.nextBtn')

  const discTabSprites: Readonly<Record<string, string>> = {
    herbology: 'AnatomicalTab',
    chemistry: 'ChemistryTab',
    electric: 'ElectricalTab',
    explosives: 'ExplosivesTab',
    'gun-smithy': 'GunSmithyTab',
    mechanical: 'MechanicalTab',
    smithy: 'SmithyTab',
    therapeutics: 'TheraputicsTab',
  }

  // Original Arcanum.exe 1.0.7.4 Wine Oracle behavior:
  // When the hero has 0 learned degrees (or 0 found schematics) in the selected discipline,
  // hide SchmLArrow / SchmRArrow and display the authentic Discipline Overview Splash Page
  // (SchemTitle* watermark + discipline silhouette icon + SchematicCategory.json description + "1" and "2").
  if (knownList.length === 0) {
    prevCurlBtn?.hide()
    nextCurlBtn?.hide()
    const titleSprite = SCHEMATIC_DISCIPLINE_TITLE_SPRITE[ctx.selectedDiscipline] ?? 'Blankscheme'
    mgr.findWidget('schemaWin.schemeImage')?.setSprite(titleSprite)
    mgr.findWidget('schemaWin.schemeItem1')?.setSprite('SchemNOItem')
    mgr.findWidget('schemaWin.schemeItem2')?.setSprite('SchemNOItem')
    const overview =
      ctx.archiveSchematics?.categoryOverviewByDiscipline[ctx.selectedDiscipline] ??
      FALLBACK_DISCIPLINE_OVERVIEW[ctx.selectedDiscipline] ??
      FALLBACK_DISCIPLINE_OVERVIEW.herbology!
    const tabSpr = mgr.getSprite(discTabSprites[ctx.selectedDiscipline] ?? 'AnatomicalTab')
    const iconHtml =
      tabSpr?.url
        ? `<span style="display:inline-block;width:15px;height:21px;background:url('${escapeHtml(tabSpr.url)}') -7px -10px no-repeat;mix-blend-mode:multiply;filter:contrast(2.6) brightness(1.06);margin-right:7px;flex:0 0 15px"></span>`
        : ''
    const hdrHost = ensureOverlayHost(schemaWin, 'schema-header', { left: 224, top: 14, width: 454, height: 126 })
    if (hdrHost) {
      hdrHost.innerHTML = `
        <div class="oa-schema-hdr-box oa-schema-overview">
          <div class="oa-schema-title-row" style="justify-content:flex-start;align-items:center">
            ${iconHtml}<h4 class="oa-schema-title" style="font-size:22px">${escapeHtml(overview.name)}</h4>
          </div>
          <p class="oa-schema-desc" style="margin-top:4px;line-height:1.35;font-weight:700;color:#14100a">${escapeHtml(overview.description)}</p>
        </div>`
    }
    const compHost = ensureOverlayHost(schemaWin, 'schema-components', { left: 579, top: 181, width: 99, height: 163 })
    if (compHost) {
      compHost.style.pointerEvents = 'none'
      compHost.innerHTML = `
        <div class="oa-schema-comp" style="top:0;height:66px;justify-content:center">
          <span style="font-size:38px;font-weight:700;color:#0d0b08;font-family:Georgia,serif">1</span>
        </div>
        <div class="oa-schema-comp" style="top:96px;height:66px;justify-content:center">
          <span style="font-size:38px;font-weight:700;color:#0d0b08;font-family:Georgia,serif">2</span>
        </div>`
    }
    return
  }

  const list = knownList
  const clampedPageIndex = Math.min(list.length - 1, Math.max(0, ctx.state.schematicPageIndex))
  if (ctx.state.schematicPageIndex !== clampedPageIndex) {
    ctx.state.schematicPageIndex = clampedPageIndex
  }
  if (list.length <= 1 || clampedPageIndex <= 0) prevCurlBtn?.hide()
  else prevCurlBtn?.show()
  if (list.length <= 1 || clampedPageIndex >= list.length - 1) nextCurlBtn?.hide()
  else nextCurlBtn?.show()
  const current = list[clampedPageIndex] ?? list[0]
  if (!current) return

  const blueprintSprite =
    ctx.archiveSchematics?.blueprintSpriteByName[current.name.toLowerCase()] ??
    SCHEMATIC_DISCIPLINE_FALLBACK[ctx.selectedDiscipline] ??
    'Blankscheme'
  mgr.findWidget('schemaWin.schemeImage')?.setSprite(blueprintSprite)

  const humanizeId = (raw: string, slotFallback?: string): string => {
    const leaf = raw.includes(':') ? raw.slice(raw.lastIndexOf(':') + 1) : raw
    if (/^\d+$/.test(leaf) && slotFallback) return slotFallback
    return leaf.replace(/[-_]+/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase())
  }
  const [ingALabel, ingBLabel] = ctx.resolveSchematicIngredients(current)
  const outputLabel = humanizeId(current.outputItemId, current.name)

  const invItems = ctx.getUnifiedInventoryItems().filter(i => !i.equippedSlot)
  const partyItems = ctx.getPartyCraftInventoryItems ? ctx.getPartyCraftInventoryItems() : []
  const unifiedTokens = [...invItems, ...partyItems].map(i => i.label.toLowerCase())
  const hasA = unifiedTokens.some(
    n =>
      n === current.ingredientA.toLowerCase() ||
      n.includes(ingALabel.toLowerCase()) ||
      ingALabel.toLowerCase().includes(n),
  )
  const hasB = unifiedTokens.some(
    n =>
      n === current.ingredientB.toLowerCase() ||
      n.includes(ingBLabel.toLowerCase()) ||
      ingBLabel.toLowerCase().includes(n),
  )
  mgr.findWidget('schemaWin.schemeItem1')?.setSprite(hasA ? 'SchemHaveItem' : 'SchemNOItem')
  mgr.findWidget('schemaWin.schemeItem2')?.setSprite(hasB ? 'SchemHaveItem' : 'SchemNOItem')
  const heroInt = snap?.actor.attributes.intelligence ?? 8
  const manualBonus = computeDisciplineManualBonus(invItems, current.primaryDiscipline, heroInt)
  const effectiveExpertise = Math.min(100, learnedDegrees * 14 + manualBonus)
  const meetsExpertise = effectiveExpertise >= current.primaryExpertiseRequired
  const isLearned =
    current.source === 'learned'
      ? learnedDegrees >= (current.degree ?? 1)
      : ctx.learnedFoundSchematicIds.has(current.id) || (snap?.actor.knownSchematics ?? []).includes(current.id)

  // Clean parchment header & dual component labels (`[230, 16]`, 448x122 + `[579, 166]` & `[579, 258]`)
  const hdrHost = ensureOverlayHost(schemaWin, 'schema-header', { left: 230, top: 16, width: 448, height: 122 })
  if (hdrHost) {
    const manualTag = manualBonus > 0 ? ` (+${manualBonus} manual)` : ''
    const flavor = ctx.archiveSchematics?.schematicDescriptionByName[current.name.toLowerCase()] ?? ''
    const outputQty = resolveSchematicOutputQuantity(ctx.archiveSchematics, current.name, current.outputQuantity)
    hdrHost.innerHTML = `
      <div class="oa-schema-hdr-box">
        <div class="oa-schema-title-row">
          <h4 class="oa-schema-title">${escapeHtml(current.name)}</h4>
          <span class="oa-schema-page">${clampedPageIndex + 1} / ${list.length}</span>
        </div>
        <p class="oa-schema-desc">
          <strong>${escapeHtml(humanizeId(current.primaryDiscipline))}</strong> (Exp ${effectiveExpertise}${manualTag} / Req ${current.primaryExpertiseRequired})
          · Produces <strong>${escapeHtml(outputLabel)}</strong> ×${outputQty}
          <button type="button" class="oa-book-pill oa-schema-craft-pill" data-schema-craft="1" ${isLearned && meetsExpertise && hasA && hasB ? '' : 'style="opacity:0.6"'} title="Assemble ${escapeHtml(current.name)} from ${escapeHtml(ingALabel)} + ${escapeHtml(ingBLabel)}">Assemble</button>
          <button type="button" class="oa-book-pill oa-schema-bind-pill" data-schema-bind="1" title="Bind schematic to Quickslot">+Quickslot</button>
          ${
            ctx.enhancedQolEnabled !== false && ctx.togglePinnedSchematic
              ? `<button type="button" class="oa-book-pill oa-enhanced-qol-bar${ctx.isSchematicPinned?.(current.name) ? ' is-active' : ''}" data-schema-pin="1" title="Pin schematic to HUD &amp; highlight needed components in shops and loot">${ctx.isSchematicPinned?.(current.name) ? '📌 Pinned' : 'Pin'}</button>`
              : ''
          }
        </p>
        ${flavor ? `<p class="oa-schema-desc" style="margin-top:3px;font-size:11px;line-height:1.25;opacity:0.9">${escapeHtml(flavor.slice(0, 210))}${flavor.length > 210 ? '…' : ''}</p>` : ''}
      </div>`
    hdrHost.querySelector<HTMLButtonElement>('[data-schema-craft]')?.addEventListener('click', e => {
      e.stopPropagation()
      void ctx.craftRetailOrBetaSchematic(current.id)
    })
    hdrHost.querySelector<HTMLButtonElement>('[data-schema-bind]')?.addEventListener('click', e => {
      e.stopPropagation()
      ctx.bindEntryToQuickslot('schematic', current.id, current.name)
    })
    hdrHost.querySelector<HTMLButtonElement>('[data-schema-pin]')?.addEventListener('click', e => {
      e.stopPropagation()
      ctx.togglePinnedSchematic?.(current.name)
    })
  }

  const compHost = ensureOverlayHost(schemaWin, 'schema-components', { left: 579, top: 181, width: 99, height: 163 })
  if (compHost) {
    compHost.style.pointerEvents = 'none'
    const iconA = ctx.resolveItemIconHtml({ label: ingALabel })
    const iconB = ctx.resolveItemIconHtml({ label: ingBLabel })
    compHost.innerHTML = `
      <div class="oa-schema-comp" style="top:0">
        ${iconA}
        <span>${escapeHtml(ingALabel)}</span>
      </div>
      <div class="oa-schema-comp" style="top:96px">
        ${iconB}
        <span>${escapeHtml(ingBLabel)}</span>
      </div>`
  }
}

