// SPDX-License-Identifier: GPL-3.0-or-later
import type { ArcanumHudController } from '@openarcanum/agate/browser'
import type { GameClient, ItemRow } from '../../../types/runtime'
import type GuiButton from '../../../pods/components/gui-button/component'
import { DISCIPLINE_ORDER } from '../data/hud-constants'
import { SCHEMATIC_DISCIPLINE_FALLBACK, type LoadedArchiveSchematics } from '../data/archive-schematic-catalog'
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

  const list = ctx.currentDisciplineSchematics()
  const current = list[ctx.state.schematicPageIndex] ?? list[0]
  if (!current) return

  ;(mgr.findWidget('schemaWin.switchToLearnedBtn') as GuiButton | undefined)?.setActiveState(
    ctx.selectedSchematicType === 'learned',
  )
  ;(mgr.findWidget('schemaWin.switchToFoundBtn') as GuiButton | undefined)?.setActiveState(
    ctx.selectedSchematicType === 'found',
  )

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

  const unifiedTokens = ctx.getUnifiedInventoryItems()
    .filter(i => !i.equippedSlot)
    .map(i => i.label.toLowerCase())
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
  const clampedPageIndex = Math.min(list.length - 1, Math.max(0, ctx.state.schematicPageIndex))
  const snap = ctx.controller.viewModel.snapshot
  const isLearned =
    current.source === 'learned'
      ? (snap?.actor.disciplines[current.primaryDiscipline] ?? 0) >= (current.degree ?? 1)
      : ctx.learnedFoundSchematicIds.has(current.id) || (snap?.actor.knownSchematics ?? []).includes(current.id)

  // Clean parchment header & dual component labels (`[230, 16]`, 448x122 + `[579, 166]` & `[579, 258]`)
  const hdrHost = ensureOverlayHost(schemaWin, 'schema-header', { left: 230, top: 16, width: 448, height: 122 })
  if (hdrHost) {
    hdrHost.innerHTML = `
      <div class="oa-schema-hdr-box">
        <div class="oa-schema-title-row">
          <h4 class="oa-schema-title">${escapeHtml(current.name)}</h4>
          <span class="oa-schema-page">${clampedPageIndex + 1} / ${list.length}</span>
        </div>
        <p class="oa-schema-desc">
          <strong>${escapeHtml(humanizeId(current.primaryDiscipline))}</strong> (Req. Expertise ${current.primaryExpertiseRequired})
          · Produces <strong>${escapeHtml(outputLabel)}</strong> ×${current.outputQuantity}
          <button type="button" class="oa-book-pill oa-schema-craft-pill" data-schema-craft="1" ${isLearned && hasA && hasB ? '' : 'style="opacity:0.6"'} title="Assemble ${escapeHtml(current.name)} from ${escapeHtml(ingALabel)} + ${escapeHtml(ingBLabel)}">Assemble</button>
          <button type="button" class="oa-book-pill oa-schema-bind-pill" data-schema-bind="1" title="Bind schematic to Quickslot">+Quickslot</button>
        </p>
      </div>`
    hdrHost.querySelector<HTMLButtonElement>('[data-schema-craft]')?.addEventListener('click', e => {
      e.stopPropagation()
      void ctx.craftRetailOrBetaSchematic(current.id)
    })
    hdrHost.querySelector<HTMLButtonElement>('[data-schema-bind]')?.addEventListener('click', e => {
      e.stopPropagation()
      ctx.bindEntryToQuickslot('schematic', current.id, current.name)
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

