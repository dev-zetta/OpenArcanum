// SPDX-License-Identifier: GPL-3.0-or-later
import type { ArcanumHudController } from '@openarcanum/agate/browser'
import type {
  CompanionState,
  EquipmentSlot,
  GameClient,
  InteractionState,
  InventoryState,
  ItemRow,
  MerchantState,
} from '../../../types/runtime'
import { renderBitmapTextHtml } from '../../arcanum-bitmap-font'
import { matchesAmmoInventoryLabel } from '../actions/oracle-equipment-rules'
import type { OamodItemCombatStats, OamodWeaponCombatProfile } from '../data/archive-prototype-catalog'
import type { resolveCompanionProfile as resolveCompanionProfileFn } from '../data/companion-profiles'
import { PAPERDOLL_SLOT_RECTS } from '../data/hud-constants'
import {
  filterAndSortBackpackItems,
  matchPinnedSchematicIngredient,
  type InventoryFilterCategory,
  type PinnedSchematicNeed,
} from '../data/inventory-crafting-qol'
import { ensureOverlayHost, escapeHtml, packSpatialGrid, setOverlayHtml } from '../dom-helpers'
import type { ExtendedWindowId, ResolvedItemVisual, SelectedHeroIdentity } from '../types'

export interface InventoryRendererHost {
  readonly activeWindow: ExtendedWindowId
  readonly client: GameClient
  readonly controller: ArcanumHudController
  readonly heroIdentity: SelectedHeroIdentity
  readonly activeRetailMerchant: {
    readonly npcName: string
    readonly npcSourceId: string
    readonly containerSourceId: string | null
    merchantGold: number
    items: ItemRow[]
  } | null
  readonly activeTonicBuffs: readonly {
    readonly id: string
    readonly label: string
    readonly speedBonus: number
    readonly fatigueReductionPct: number
    readonly durationMinutes: number
  }[]
  readonly extraCarriedStone: number
  readonly latestCompanions: CompanionState | null
  readonly latestContainer: InteractionState | null
  readonly latestInventory: InventoryState | null
  readonly latestMerchant: MerchantState | null
  readonly localEquippedSlots: Map<EquipmentSlot, ItemRow>
  readonly droppedWorldItems: ReadonlyMap<
    string,
    { readonly id: string; readonly item: ItemRow; readonly weight: number; readonly tile: readonly [number, number] }
  >
  readonly recruitedNpcNames: ReadonlySet<string>
  readonly state: {
    selectedInventoryItemId: string | null
    inspectedCompanionName: string | null
    inventorySearchQuery?: string
    inventoryCategoryFilter?: InventoryFilterCategory
    inventoryAutoSort?: boolean
    inventoryKeyringCollapsed?: boolean
    lootScrollRow?: number
    barterScrollRow?: number
  }
  readonly enhancedQolEnabled?: boolean
  readonly pinnedSchematicNeeds?: readonly PinnedSchematicNeed[]
  readonly barterRetailMerchant: (action: 'buy' | 'sell' | 'close', itemQuery?: string) => Promise<unknown>
  readonly bindEntryToQuickslot: (kind: 'spell' | 'item' | 'schematic' | 'skill', id: string, label: string) => void
  readonly bindPartyMemberSwitcher: (host: HTMLElement) => void
  readonly computeCompanionWeaponBonus: (name: string) => { readonly bonus: number; readonly weaponLabel: string | null }
  readonly computeEncumbranceStatus: (weight: number, capacity: number) => {
    readonly band: 'none' | 'light' | 'moderate' | 'medium' | 'significant' | 'heavy' | 'severe' | 'overloaded'
    readonly speedPenalty: number
    readonly fatigueMult: number
    readonly cannotRun: boolean
  }
  readonly describeItemStats: (
    item: { readonly id: string; readonly label: string; readonly prototypeId?: number; readonly quantity?: number; readonly type?: string },
    priceLabel?: string,
  ) => { readonly statsLine: string; readonly tooltip: string }
  readonly enrichItemLabel: (rawLabel: string | undefined, prototypeId?: number, entityId?: string) => string
  readonly ensureCompanionGearInitialized: (name: string) => {
    readonly equipped: Map<EquipmentSlot, ItemRow>
    readonly pack: ItemRow[]
  }
  readonly gambleWithNpc: (
    wagerGold?: number,
    options?: { readonly npcName?: string; readonly forItem?: boolean; readonly roll?: number },
  ) => Promise<unknown>
  readonly getItemDurability: (item: { readonly id: string; readonly label: string; readonly type?: string }) => {
    condition: number
    maxCondition: number
  } | null
  readonly getUnifiedInventoryItems: () => readonly ItemRow[]
  readonly inferEquipmentSlot: (item: { label: string; type?: string }) => EquipmentSlot | null
  readonly lootCurrentContainer: (action: 'take-all' | 'take' | 'close', itemId?: string) => Promise<unknown>
  readonly putItemIntoCurrentContainer: (itemId: string) => Promise<unknown>
  readonly dropInventoryItemToGround: (itemId: string) => Promise<unknown>
  readonly pickupDroppedWorldItem: (droppedId: string) => Promise<unknown>
  readonly manageFollowerGear: (
    action: 'inspect-inventory' | 'inspect-sheet' | 'hero' | 'give' | 'take' | 'equip' | 'unequip' | 'order',
    followerQuery?: string,
    itemQuery?: string,
    orderArg?: 'follow' | 'wait',
  ) => Promise<unknown>
  readonly previewItemInDialogDrum: (label: string, detail?: string) => void
  readonly pushLog: (message: string) => void
  readonly resolveCanonicalCompanionName: (name: string) => string | null
  readonly resolveCompanionProfile: typeof resolveCompanionProfileFn
  readonly resolveItemCombatStats: (
    item: { readonly prototypeId?: number; readonly id?: string | null; readonly label?: string | null },
    wearerAptitude?: number,
  ) => OamodItemCombatStats | null
  readonly resolveItemVisual: (item: { label: string; prototypeId?: number }) => ResolvedItemVisual
  readonly resolveItemWeight: (item: { readonly id?: string; readonly label: string; readonly prototypeId?: number; readonly weight?: number }) => number
  readonly resolveWeaponCombatProfile: (
    item?: { readonly prototypeId?: number; readonly id?: string | null; readonly label?: string | null } | null,
    wearerAptitude?: number,
  ) => OamodWeaponCombatProfile
  readonly scheduleSync: (delayMs?: number) => void
  readonly useNpcService: (
    service: 'repair' | 'identify' | 'heal' | 'inn-bed' | 'train',
    options?: {
      readonly itemQuery?: string
      readonly npcName?: string
      readonly spawnUnidentifiedIfNone?: boolean
      readonly skillQuery?: string
    },
  ) => Promise<unknown>
  readonly useOrEquipInventoryItem: (itemQuery: string) => Promise<unknown>
  readonly syncPlayerEquipmentAppearance: () => void
}

export function renderPartyMemberSwitcherHtml(ctx: InventoryRendererHost): string {
  const names = [
    ...new Set([...ctx.recruitedNpcNames, ...(ctx.latestCompanions?.companions.map(c => c.label) ?? [])]),
  ]
  if (names.length === 0) return ''
  return `
    <div class="oa-party-switcher" data-oa-party-switcher="true">
      <button type="button" class="oa-party-switch-pill${ctx.state.inspectedCompanionName === null ? ' is-active' : ''}" data-party-inspect="__hero__">${escapeHtml(ctx.heroIdentity.name.split(' ')[0] ?? 'Hero')}</button>
      ${names
        .slice(0, 4)
        .map(
          n =>
            `<button type="button" class="oa-party-switch-pill${ctx.state.inspectedCompanionName === n ? ' is-active' : ''}" data-party-inspect="${escapeHtml(n)}">${escapeHtml(n.split(' ')[0] ?? n)}</button>`,
        )
        .join('')}
    </div>`
}

export function bindPartyMemberSwitcher(ctx: InventoryRendererHost, root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('[data-party-inspect]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const target = btn.getAttribute('data-party-inspect')
      ctx.state.inspectedCompanionName = !target || target === '__hero__' ? null : target
      ctx.scheduleSync(0)
    }
  })
}

export function renderPaperdollModal(ctx: InventoryRendererHost): void {
  const mgr = ctx.client.guiManager
  const charWin = mgr.findWidget('charWin')
  if (!charWin) return
  charWin.element?.setAttribute('data-arcanum-window', 'inventory')
  if (!charWin.getSprite?.()) charWin.setSprite('PDoll')

  const compName = ctx.state.inspectedCompanionName
    ? ctx.resolveCanonicalCompanionName(ctx.state.inspectedCompanionName)
    : null
  if (ctx.state.inspectedCompanionName && !compName) {
    ctx.state.inspectedCompanionName = null
  }
  charWin.element?.setAttribute('data-inspected-member', compName ?? 'hero')

  const items: readonly ItemRow[] = ctx.getUnifiedInventoryItems()
  let equippedBySlot: Map<EquipmentSlot, ItemRow>
  let compPack: ItemRow[] = []
  let st = 8
  let dx = 8
  const snap = ctx.controller.viewModel.snapshot

  if (compName) {
    const prof = ctx.resolveCompanionProfile(compName)
    const gear = ctx.ensureCompanionGearInitialized(compName)
    equippedBySlot = new Map<EquipmentSlot, ItemRow>(gear.equipped)
    compPack = gear.pack
    st = prof.attributes.strength
    dx = prof.attributes.dexterity
  } else {
    equippedBySlot = new Map<EquipmentSlot, ItemRow>(ctx.localEquippedSlots)
    for (const it of items) {
      if (it.equippedSlot) equippedBySlot.set(it.equippedSlot, it)
    }
    st = snap?.actor.attributes.strength ?? 8
    dx = snap?.actor.attributes.dexterity ?? 8
  }

  // CVR* sprites are the dark-grey equipment watermark silhouettes; show them when a slot is empty
  // and hide them when an item is equipped so the item sprite sits over clean black grid cells!
  for (const def of PAPERDOLL_SLOT_RECTS) {
    const cvr = mgr.findWidget(`charWin.${def.widgetId}`) ?? mgr.findWidget(def.widgetId)
    if (equippedBySlot.has(def.slot)) cvr?.hide()
    else cvr?.show()
  }

  // Top Party Switcher Strip (`[102, 2]`, 246x20 — clean gap above the Total weight plaque at y=30)
  const switcherHost = ensureOverlayHost(charWin, 'paperdoll-switcher', { left: 102, top: 2, width: 246, height: 20 })
  if (switcherHost) {
    const swHtml = renderPartyMemberSwitcherHtml(ctx)
    setOverlayHtml(switcherHost, swHtml, () => bindPartyMemberSwitcher(ctx, switcherHost))
  }

  // Top-right Encumbrance Plaque (`[145, 30]`, 192x48 inside PDoll, matching Oracle 145..270, 32..72)
  const dollHost = ensureOverlayHost(charWin, 'paperdoll-status', { left: 145, top: 30, width: 192, height: 48 })
  if (dollHost) {
    // Original Arcanum.exe displays the NEXT encumbrance threshold in parentheses (15% Light, 30% Medium, 50% Heavy, 100% Max):
    // e.g. ST 5 -> Carry Weight 2500 -> "Encumbrance: none (375)" (verified against Wine Oracle 1.0.7.4).
    const nextEncThreshold = (band: string, cap: number): number => {
      if (band === 'none') return Math.max(1, Math.round(cap * 0.15))
      if (band === 'light') return Math.max(1, Math.round(cap * 0.3))
      if (band === 'medium' || band === 'significant') return Math.max(1, Math.round(cap * 0.5))
      return Math.max(1, Math.round(cap))
    }
    if (compName) {
      const compAll = [...equippedBySlot.values(), ...compPack]
      const weight = Math.round(
        compAll.reduce((sum, it) => sum + ctx.resolveItemWeight(it) * Math.max(1, it.quantity ?? 1), 0),
      )
      const capacity = st * 500
      const ratio = capacity > 0 ? weight / capacity : 0
      const encLabel =
        ratio > 1 ? 'overloaded' : ratio > 0.5 ? 'heavy' : ratio > 0.3 ? 'medium' : ratio > 0.15 ? 'light' : 'none'
      setOverlayHtml(
        dollHost,
        `
        <div class="oa-pdoll-summary">
          <div style="color:#f4d258">${escapeHtml(compName)} · ${weight} stone</div>
          <div>Encumbrance: ${encLabel} (${nextEncThreshold(encLabel, capacity)})</div>
          <div>Speed: ${dx} · Pack: ${compPack.length} item${compPack.length === 1 ? '' : 's'}</div>
        </div>`,
      )
    } else {
      const carry = ctx.latestInventory?.carrying
      const snapItems = snap?.actor.inventory ?? []
      const estimatedItemsWeight =
        items.length > 0
          ? items.reduce((sum, item) => {
              const perUnit = ctx.resolveItemWeight(item as { id?: string; label: string; prototypeId?: number; weight?: number })
              return sum + perUnit * Math.max(1, item.quantity ?? 1)
            }, 0)
          : snapItems.reduce((sum, item) => {
              const perUnit = ctx.resolveItemWeight({
                id: item.id,
                label: item.name,
                weight: (item as { weight?: number }).weight,
              })
              return sum + perUnit * Math.max(1, item.quantity ?? 1)
            }, 0)
      const totalItemCount = items.length > 0 ? items.length : snapItems.length
      const baseWeight =
        carry && carry.supported && (carry.weight > 0 || totalItemCount === 0)
          ? Math.round(carry.weight)
          : Math.round(estimatedItemsWeight)
      const weight = baseWeight + ctx.extraCarriedStone
      const capacity = carry && carry.supported && carry.capacity > 0 ? Math.round(carry.capacity) : Math.max(300, Math.min(10000, st * 500))
      const enc = ctx.computeEncumbranceStatus(weight, capacity)
      const tonicSpeedBonus = ctx.activeTonicBuffs.reduce((s, b) => s + b.speedBonus, 0)
      const effSpeed = Math.max(1, dx - enc.speedPenalty + tonicSpeedBonus)
      const encColor =
        enc.band === 'overloaded'
          ? '#ff6b6b'
          : enc.band === 'severe' || enc.band === 'heavy'
            ? '#f4a246'
            : enc.band === 'significant' || enc.band === 'medium'
              ? '#f4d258'
              : '#d8cfb8'
      const speedSuffix = tonicSpeedBonus > 0 ? ` (+${tonicSpeedBonus})` : enc.speedPenalty > 0 ? ` (-${enc.speedPenalty})` : ''
      const selectedItem =
        !compName && ctx.state.selectedInventoryItemId
          ? ctx.getUnifiedInventoryItems().find(m => m.id === ctx.state.selectedInventoryItemId)
          : null
      const dropBtnHtml = selectedItem
        ? `<div class="oa-drum-target-actions" style="margin-top:3px"><button type="button" class="oa-sprite-mini-btn" data-inv-drop-selected="${escapeHtml(selectedItem.id)}" title="Drop ${escapeHtml(selectedItem.label)} onto the ground">Drop ${escapeHtml(selectedItem.label.slice(0, 14))}</button></div>`
        : ''
      const groundItems = [...ctx.droppedWorldItems.values()]
      const groundStripHtml =
        !compName && groundItems.length > 0
          ? `<div class="oa-drum-target-actions" style="margin-top:3px;flex-wrap:wrap;gap:2px">${groundItems
              .slice(0, 3)
              .map(
                g =>
                  `<button type="button" class="oa-sprite-mini-btn" data-ground-pickup="${escapeHtml(g.id)}" title="Pick up ${escapeHtml(g.item.label)} from ground">↑ ${escapeHtml(g.item.label.slice(0, 18))}</button>`,
              )
              .join('')}</div>`
          : ''
      setOverlayHtml(
        dollHost,
        `
        <div class="oa-pdoll-summary" data-encumbrance-band="${enc.band}" data-carried-weight="${weight}" data-carry-capacity="${capacity}">
          <div>Total weight: ${weight} stone</div>
          <div style="color:${encColor}">Encumbrance: ${enc.band} (${nextEncThreshold(enc.band, capacity)})</div>
          <div>Speed: ${effSpeed}${speedSuffix}</div>
          ${dropBtnHtml}
          ${groundStripHtml}
        </div>`,
        () => {
          dollHost.querySelector<HTMLButtonElement>('[data-inv-drop-selected]')?.addEventListener('click', e => {
            e.stopPropagation()
            const id = (e.currentTarget as HTMLButtonElement).getAttribute('data-inv-drop-selected')
            if (id) void ctx.dropInventoryItemToGround(id)
          })
          dollHost.querySelectorAll<HTMLButtonElement>('[data-ground-pickup]').forEach(btn => {
            btn.onclick = e => {
              e.stopPropagation()
              const id = btn.getAttribute('data-ground-pickup')
              if (id) void ctx.pickupDroppedWorldItem(id)
            }
          })
        },
      )
    }
  }

  // Interactive Equipment Slots (`[0, 0]`, 358x400 overlay matching exact PDoll slot coords)
  const slotsHost = ensureOverlayHost(charWin, 'paperdoll-slots', { left: 0, top: 0, width: 358, height: 400 })
  if (slotsHost) {
    slotsHost.style.pointerEvents = 'none'
    const wearerApt = compName
      ? ctx.resolveCompanionProfile(compName).aptitude
      : ctx.controller.viewModel.aptitude
    const compWpnBonus = compName ? ctx.computeCompanionWeaponBonus(compName).bonus : 0
    const eqWpn = equippedBySlot.get('weapon')
    const wpnProf = ctx.resolveWeaponCombatProfile(eqWpn ?? null, wearerApt)
    const wpnBase = Math.max(1, Math.round((wpnProf.minDamage + wpnProf.maxDamage) / 2))
    const stDmgBonus = wpnProf.rangedKind === 'firearm' ? 0 : st >= 20 ? (st - 10) * 2 : st > 10 ? st - 10 : st < 10 ? st - 10 : 0
    let wornAc = 0
    for (const eq of equippedBySlot.values()) {
      const stInfo = ctx.resolveItemCombatStats(eq, wearerApt)
      if (stInfo?.acAdj !== null && stInfo?.acAdj !== undefined) {
        wornAc += stInfo.acAdj
      }
    }
    const dxAcAdj = dx - 10
    const atkBonus = Math.max(1, wpnBase + stDmgBonus + compWpnBonus)
    const defBonus = Math.max(0, Math.min(95, dxAcAdj + wornAc))
    const atkBmp = renderBitmapTextHtml(mgr, 'latinxcn30font', String(atkBonus), {
      color: '#ffffff',
      align: 'right',
      shadow: false,
    })
    const defBmp = renderBitmapTextHtml(mgr, 'latinxcn30font', String(defBonus), {
      color: '#ffffff',
      align: 'left',
      shadow: false,
    })

    const compPackStripHtml =
      compName && compPack.length > 0
        ? `<div class="oa-comp-pack-strip" style="pointer-events:auto">
          ${compPack
            .slice(0, 4)
            .map(
              pi =>
                `<button type="button" class="oa-comp-pack-chip" data-comp-take="${escapeHtml(pi.id)}" title="Click to return ${escapeHtml(pi.label)} to Hero backpack">↩ ${escapeHtml(pi.label)}${(pi.quantity ?? 1) > 1 ? ` ×${pi.quantity}` : ''}</button>`,
            )
            .join('')}
        </div>`
        : ''

    const slotsHtml =
      PAPERDOLL_SLOT_RECTS.map(def => {
        const eq = equippedBySlot.get(def.slot)
        const vis = eq ? ctx.resolveItemVisual(eq) : null
        const dur = eq ? ctx.getItemDurability(eq) : null
        const examine = eq ? ctx.describeItemStats(eq) : null
        const condBadge =
          dur && dur.condition < dur.maxCondition
            ? `<span class="oa-pdoll-cond${dur.condition <= 0 ? ' is-broken' : ''}">${dur.condition}/${dur.maxCondition}</span>`
            : ''
        return `<button type="button" class="oa-pdoll-slot${eq ? ' is-filled' : ''}" data-pdoll-slot="${def.slot}" data-pdoll-item-id="${escapeHtml(eq?.id ?? '')}" ${eq ? 'draggable="true"' : ''} data-item-title="${escapeHtml(eq ? eq.label : def.label)}" data-item-detail="${escapeHtml(examine?.statsLine ?? '')}" style="left:${def.left}px;top:${def.top}px;width:${def.width}px;height:${def.height}px;pointer-events:auto" title="${escapeHtml(eq ? `${def.label}: ${examine?.tooltip ?? eq.label} (Click or drag to backpack to ${compName ? 'Take / Unequip' : 'Unequip'})` : `${def.label}${compName && ctx.state.selectedInventoryItemId ? ' — Click or drop item to Equip on Follower' : ' — Drop item here to Equip'}`)}">
          ${eq && vis?.url ? `<img src="${escapeHtml(vis.url)}" alt="${escapeHtml(eq.label)}" style="width:${Math.min(def.width, vis.width)}px;height:${Math.min(def.height, vis.height)}px;max-width:none;max-height:none" />` : ''}
          ${condBadge}
          ${eq ? `<span class="oa-sr-only">${escapeHtml(eq.label)}</span>` : ''}
        </button>`
      }).join('') +
      compPackStripHtml +
      `<div class="oa-pdoll-combat-num" style="left:73px;top:363px">${atkBmp}</div>
       <div class="oa-pdoll-combat-num" style="left:261px;top:363px">${defBmp}</div>`

    setOverlayHtml(slotsHost, slotsHtml, () => {
      slotsHost.querySelectorAll<HTMLButtonElement>('[data-comp-take]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const itemId = btn.getAttribute('data-comp-take')
          if (compName && itemId) {
            void ctx.manageFollowerGear('take', compName, itemId)
          }
        }
      })
      slotsHost.querySelectorAll<HTMLButtonElement>('[data-pdoll-slot]').forEach(btn => {
        btn.onmouseenter = () => {
          const t = btn.getAttribute('data-item-title')
          const d = btn.getAttribute('data-item-detail') ?? ''
          if (t) ctx.previewItemInDialogDrum(t, d)
        }
        btn.ondragstart = e => {
          const slot = btn.getAttribute('data-pdoll-slot')
          const itemId = btn.getAttribute('data-pdoll-item-id')
          if (!slot || !itemId || !e.dataTransfer) return
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', JSON.stringify({ source: 'paperdoll', slot, itemId }))
        }
        btn.ondragover = e => {
          e.preventDefault()
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
        }
        btn.ondrop = e => {
          e.preventDefault()
          e.stopPropagation()
          try {
            const raw = e.dataTransfer?.getData('text/plain')
            if (!raw) return
            const parsed = JSON.parse(raw) as { source?: string; itemId?: string }
            if (parsed.source === 'backpack' && parsed.itemId) {
              if (compName) {
                void ctx.manageFollowerGear('equip', compName, parsed.itemId)
              } else {
                void ctx.useOrEquipInventoryItem(parsed.itemId)
              }
            }
          } catch {}
        }
        btn.onclick = e => {
          e.stopPropagation()
          const slot = btn.getAttribute('data-pdoll-slot') as EquipmentSlot | null
          if (!slot) return
          if (compName) {
            if (equippedBySlot.has(slot)) {
              void ctx.manageFollowerGear('take', compName, slot)
            } else if (ctx.state.selectedInventoryItemId) {
              void ctx.manageFollowerGear('equip', compName, ctx.state.selectedInventoryItemId)
            }
            return
          }
          const localEq = ctx.localEquippedSlots.get(slot)
          if (localEq) {
            ctx.localEquippedSlots.delete(slot)
            ctx.syncPlayerEquipmentAppearance()
            ctx.pushLog(`Unequipped ${localEq.label}.`)
            ctx.scheduleSync(0)
            return
          }
          const existing = (ctx.latestInventory?.items ?? []).find(r => r.equippedSlot === slot)
          if (existing) {
            void ctx.client.unequipInventorySlot(slot)
            ctx.syncPlayerEquipmentAppearance()
            ctx.pushLog(`Unequipped ${existing.label}.`)
          } else if (ctx.state.selectedInventoryItemId) {
            void ctx.useOrEquipInventoryItem(ctx.state.selectedInventoryItemId)
          }
        }
      })
    })
  }
}

export function renderLootModal(ctx: InventoryRendererHost): void {
  const lootWin = ctx.client.guiManager.findWidget('lootWin')
  if (!lootWin) return
  lootWin.element?.setAttribute('data-arcanum-window', 'loot')

  // Populate the authentic Arcanum [183, 33] 64x64 brass-framed lootIcon slot
  const lootIconWidget = ctx.client.guiManager.findWidget('lootWin.lootIcon')
  const containerItems = (ctx.latestContainer?.items ?? []).map(ci => ({
    ...ci,
    label: ctx.enrichItemLabel(ci.label, ci.prototypeId, ci.id),
  }))
  const containerTitle =
    ctx.latestContainer?.message && !ctx.latestContainer.message.includes('…')
      ? ctx.latestContainer.message
      : ctx.latestContainer?.kind === 'corpse'
        ? 'Corpse'
        : 'Container'

  if (lootIconWidget) {
    lootIconWidget.show()
    if (lootIconWidget.element instanceof HTMLElement) {
      const isAreaLoot = /area loot/i.test(containerTitle)
      const corpsePortrait =
        ctx.latestContainer?.kind === 'corpse' && !isAreaLoot
          ? (ctx.client.guiManager.getPortrait?.('hum1')?.assetUrl ?? 'asset://gui/portraits/hum1.png')
          : null
      if (corpsePortrait) {
        lootIconWidget.element.style.backgroundImage = `url("${encodeURI(corpsePortrait)}")`
        lootIconWidget.element.style.backgroundSize = '64px 64px'
        lootIconWidget.element.style.backgroundPosition = '0px 0px'
        lootIconWidget.element.style.width = '64px'
        lootIconWidget.element.style.height = '64px'
      } else {
        lootIconWidget.setSprite('ContainerIcon')
        lootIconWidget.element.style.backgroundSize = ''
      }
    }
  }

  // Place container title cleanly in the wood strip above the 10x8 grid (`top: 112`),
  // with zero overlap against the [16, 17] porthole, [183, 33] lootIcon, or [278, 40] TakeAllButt.
  const hdrHost = ensureOverlayHost(lootWin, 'loot-header', { left: 10, top: 112, width: 318, height: 22 })
  if (hdrHost) {
    setOverlayHtml(
      hdrHost,
      `<div class="oa-pdoll-summary" style="display:flex;justify-content:space-between;align-items:center;padding:0 4px;font-size:11px;line-height:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
        <span style="color:#f4e6c1;font-weight:700">${escapeHtml(containerTitle)} (${containerItems.length})</span>
      </div>`,
    )
  }

  // Exact 10x8 32px spatial tile grid inside loot.png (`[8, 136, 320, 256]`, keeping x=329..346 brass scrollbar clear)
  const gridHost = ensureOverlayHost(lootWin, 'loot-grid', { left: 8, top: 136, width: 320, height: 256 })
  if (gridHost) {
    const allPlaced = packSpatialGrid(
      containerItems.map(ci => ({ item: ci, visual: ctx.resolveItemVisual(ci) })),
      10,
      24,
    )
    const maxRowUsed = allPlaced.reduce((m, p) => Math.max(m, p.row + p.visual.rows), 8)
    const maxScrollRow = Math.max(0, maxRowUsed - 8)
    const scrollRow = Math.min(maxScrollRow, Math.max(0, ctx.state.lootScrollRow ?? 0))
    ctx.state.lootScrollRow = scrollRow
    const placed = allPlaced.filter(p => p.row >= scrollRow && p.row + p.visual.rows <= scrollRow + 8)
    gridHost.innerHTML = `
      <div class="oa-spatial-grid" style="width:320px;height:256px;overflow:hidden">
        ${placed
          .map(({ item: ci, visual, col, row }) => {
            const cellW = visual.cols * 32 - 1
            const cellH = visual.rows * 32 - 1
            const visRow = row - scrollRow
            const examine = ctx.describeItemStats(ci)
            const neededFor =
              ctx.enhancedQolEnabled !== false
                ? matchPinnedSchematicIngredient(ci.label, ctx.pinnedSchematicNeeds ?? [])
                : null
            return `<button type="button" class="oa-spatial-item" draggable="true" data-loot-take="${escapeHtml(ci.id)}" data-item-title="${escapeHtml(ci.label)}" data-item-detail="${escapeHtml(examine.statsLine)}" style="left:${col * 32}px;top:${visRow * 32}px;width:${cellW}px;height:${cellH}px${neededFor ? ';outline:1.5px solid #ffd25a' : ''}" title="${escapeHtml(examine.tooltip)}${neededFor ? ` · ⚙ Needed for ${escapeHtml(neededFor)}` : ''} (Click or drag to backpack)">
            ${visual.url ? `<img src="${escapeHtml(visual.url)}" alt="${escapeHtml(ci.label)}" style="width:${Math.min(cellW, visual.width)}px;height:${Math.min(cellH, visual.height)}px" />` : `<span class="oa-inv-cell-glyph">${escapeHtml(ci.label.slice(0, 3))}</span>`}
            ${ci.quantity > 1 ? `<span class="oa-spatial-qty">${ci.quantity}</span>` : ''}
            ${neededFor ? `<span class="oa-spatial-badge" style="background:#3d2d10;color:#ffe28a" title="Needed for ${escapeHtml(neededFor)}">⚙</span>` : ''}
          </button>`
          })
          .join('')}
      </div>`
    gridHost.ondragover = e => {
      if (ctx.latestContainer?.canPut) {
        e.preventDefault()
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
      }
    }
    gridHost.ondrop = e => {
      if (!ctx.latestContainer?.canPut) return
      e.preventDefault()
      e.stopPropagation()
      try {
        const raw = e.dataTransfer?.getData('text/plain')
        if (!raw) return
        const parsed = JSON.parse(raw) as { source?: string; itemId?: string }
        if (parsed.source === 'backpack' && parsed.itemId) {
          void ctx.putItemIntoCurrentContainer(parsed.itemId)
        }
      } catch {}
    }
    gridHost.querySelectorAll<HTMLButtonElement>('[data-loot-take]').forEach(btn => {
      btn.onmouseenter = () => {
        const t = btn.getAttribute('data-item-title')
        const d = btn.getAttribute('data-item-detail') ?? ''
        if (t) ctx.previewItemInDialogDrum(t, d)
      }
      btn.ondragstart = e => {
        const itemId = btn.getAttribute('data-loot-take')
        if (!itemId || !e.dataTransfer) return
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', JSON.stringify({ source: 'loot', itemId }))
      }
      btn.onclick = e => {
        e.stopPropagation()
        const itemId = btn.getAttribute('data-loot-take')
        if (itemId) {
          void ctx.lootCurrentContainer('take', itemId)
        }
      }
    })
  }
}

export function renderBarterModal(ctx: InventoryRendererHost): void {
  const barterWin = ctx.client.guiManager.findWidget('barterWin')
  if (!barterWin) return
  barterWin.element?.setAttribute('data-arcanum-window', 'merchant')
  const m = ctx.latestMerchant

  // Show the authentic 64x64 CoinsIcon sprite in `[183, 33]` and clear any legacy overlay
  ctx.client.guiManager.findWidget('barterWin.merchantIcon')?.show()
  const legacyIconHost = ensureOverlayHost(barterWin, 'barter-icon', { left: 185, top: 35, width: 60, height: 60 })
  if (legacyIconHost) setOverlayHtml(legacyIconHost, '')

  // Optional QoL quick-services tucked cleanly above the Offer Banner (`top: 102`, hidden in Classic 1:1 / 800x600 parity)
  const titleHost = ensureOverlayHost(barterWin, 'barter-title', { left: 96, top: 102, width: 250, height: 22 })
  if (titleHost) {
    if (ctx.enhancedQolEnabled === false) {
      setOverlayHtml(titleHost, '')
    } else {
      setOverlayHtml(
        titleHost,
        `<div class="oa-drum-target-actions oa-enhanced-qol-bar" style="justify-content:center;gap:2px;flex-wrap:nowrap">
          <button type="button" class="oa-sprite-mini-btn" style="font-size:9.5px;padding:0 4px" data-merch-svc="identify" title="Identify Enchanted Item (100g)">Identify</button>
          <button type="button" class="oa-sprite-mini-btn" style="font-size:9.5px;padding:0 4px" data-merch-svc="repair" title="Repair All Weapons &amp; Armor (40g)">Repair</button>
          <button type="button" class="oa-sprite-mini-btn" style="font-size:9.5px;padding:0 4px" data-merch-svc="heal" title="Heal Party Wounds (50g)">Heal</button>
          <button type="button" class="oa-sprite-mini-btn" style="font-size:9.5px;padding:0 4px" data-merch-svc="inn-bed" title="Rent Safe Inn Room (25g)">Inn</button>
          <button type="button" class="oa-sprite-mini-btn" style="font-size:9.5px;padding:0 4px" data-merch-gamble="50" title="Wager 50 Gold at Dice">Gamble</button>
          <button type="button" class="oa-sprite-mini-btn" style="font-size:9.5px;padding:0 4px" data-merch-svc="train" title="Train Skill">Train</button>
        </div>`,
        () => {
          titleHost.querySelectorAll<HTMLButtonElement>('[data-merch-svc]').forEach(btn => {
            btn.onclick = e => {
              e.stopPropagation()
              const svc = btn.getAttribute('data-merch-svc')
              if (svc === 'identify' || svc === 'repair' || svc === 'heal' || svc === 'inn-bed' || svc === 'train') {
                void ctx.useNpcService(svc, { npcName: m?.speaker })
              }
            }
          })
          titleHost.querySelector<HTMLButtonElement>('[data-merch-gamble]')?.addEventListener('click', e => {
            e.stopPropagation()
            void ctx.gambleWithNpc(50, { npcName: m?.speaker })
          })
        },
      )
    }
  }

  // Authentic gold-framed horizontal Barter Offer Banner (`[84, 128, 261, 32]` on Barter.png)
  const hdrHost = ensureOverlayHost(barterWin, 'barter-header', { left: 84, top: 128, width: 261, height: 32 })
  if (hdrHost) {
    const merchGold = ctx.activeRetailMerchant?.merchantGold ?? m?.merchantGold ?? 500
    const selItem =
      ctx.state.selectedInventoryItemId
        ? ctx.getUnifiedInventoryItems().find(i => i.id === ctx.state.selectedInventoryItemId)
        : null
    const sellOffer = selItem ? m?.sellOffers?.find(o => o.itemId === selItem.id) : null
    const offerLine = selItem
      ? `Selected: ${selItem.label}${sellOffer ? ` (${sellOffer.price}g)` : ''}`
      : `${m?.speaker ?? ctx.activeRetailMerchant?.npcName ?? 'Merchant'} · ${merchGold} gold`
    setOverlayHtml(
      hdrHost,
      `<div class="oa-pdoll-summary" style="height:100%;display:flex;align-items:center;justify-content:space-between;padding:0 8px;font-size:11.5px;color:#f4e6c1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
        <span style="color:#f4d258;font-weight:700;overflow:hidden;text-overflow:ellipsis">${escapeHtml(offerLine)}</span>
        <span style="color:#cfc29e;font-size:10.5px;margin-left:6px">${merchGold}g</span>
      </div>`,
    )
  }

  // Exact 10x7 32px spatial tile grid inside Barter.png (`[8, 168, 320, 224]` — never overflows 400px or x=329 scrollbar!)
  const stockHost = ensureOverlayHost(barterWin, 'barter-stock', { left: 8, top: 168, width: 320, height: 224 })
  if (stockHost) {
    const items = m?.items ?? []
    const offers = m?.offers ?? []
    const allPlaced = packSpatialGrid(
      items.map(it => ({ item: it, visual: ctx.resolveItemVisual(it) })),
      10,
      28,
    )
    const maxRowUsed = allPlaced.reduce((mx, p) => Math.max(mx, p.row + p.visual.rows), 7)
    const maxScrollRow = Math.max(0, maxRowUsed - 7)
    const scrollRow = Math.min(maxScrollRow, Math.max(0, ctx.state.barterScrollRow ?? 0))
    ctx.state.barterScrollRow = scrollRow
    const placed = allPlaced.filter(p => p.row >= scrollRow && p.row + p.visual.rows <= scrollRow + 7)
    stockHost.innerHTML = `
      <div class="oa-spatial-grid" style="width:320px;height:224px;overflow:hidden">
        ${placed
          .map(({ item: it, visual, col, row }) => {
            const offer = offers.find(o => o.itemId === it.id)
            const cellW = visual.cols * 32 - 1
            const cellH = visual.rows * 32 - 1
            const visRow = row - scrollRow
            const priceLabel = offer ? `${offer.price} gold` : undefined
            const examine = ctx.describeItemStats(it, priceLabel)
            const neededFor =
              ctx.enhancedQolEnabled !== false
                ? matchPinnedSchematicIngredient(it.label, ctx.pinnedSchematicNeeds ?? [])
                : null
            return `<button type="button" class="oa-spatial-item" data-merch-buy="${escapeHtml(offer?.offerId ?? '')}" data-item-title="${escapeHtml(it.label)}" data-item-price="${escapeHtml(examine.statsLine || (priceLabel ?? ''))}" style="left:${col * 32}px;top:${visRow * 32}px;width:${cellW}px;height:${cellH}px${neededFor ? ';outline:1.5px solid #ffd25a' : ''}" title="${escapeHtml(examine.tooltip)}${neededFor ? ` · ⚙ Needed for ${escapeHtml(neededFor)}` : ''}">
            ${visual.url ? `<img src="${escapeHtml(visual.url)}" alt="${escapeHtml(it.label)}" style="width:${Math.min(cellW, visual.width)}px;height:${Math.min(cellH, visual.height)}px" />` : `<span class="oa-inv-cell-glyph">${escapeHtml(it.label.slice(0, 3))}</span>`}
            ${offer ? `<span class="oa-spatial-qty">${offer.price}g</span>` : ''}
            ${neededFor ? `<span class="oa-spatial-badge" style="background:#3d2d10;color:#ffe28a" title="Needed for ${escapeHtml(neededFor)}">⚙</span>` : ''}
          </button>`
          })
          .join('')}
      </div>`
    stockHost.querySelectorAll<HTMLButtonElement>('[data-merch-buy]').forEach(btn => {
      btn.onmouseenter = () => {
        const t = btn.getAttribute('data-item-title') ?? ''
        const p = btn.getAttribute('data-item-price') ?? ''
        if (t) ctx.previewItemInDialogDrum(t, p)
      }
      btn.onclick = e => {
        e.stopPropagation()
        const offerId = btn.getAttribute('data-merch-buy')
        if (!offerId) return
        if (ctx.activeRetailMerchant) {
          void ctx.barterRetailMerchant('buy', offerId)
          return
        }
        if (ctx.client.buyMerchant) void ctx.client.buyMerchant(offerId)
      }
    })
  }
}

export function renderBackpackModal(ctx: InventoryRendererHost): void {
  const invWin = ctx.client.guiManager.findWidget('inventoryWin')
  if (!invWin) return
  const unified = ctx.getUnifiedInventoryItems()
  const snap = ctx.controller.viewModel.snapshot
  const gold = snap?.actor.gold ?? 0

  const merged = unified.map(it => ({
    id: it.id,
    label: it.label,
    qty: it.quantity,
    type: it.type,
    equippedSlot: it.equippedSlot,
    equipSlots: it.equipSlots,
    prototypeId: it.prototypeId,
    ammunition: it.ammunition,
    virtualGold: false,
  }))

  // Only unequipped items occupy the 10x12 backpack grid; equipped items live on PDoll (matching Arcanum.exe)
  const unequipped = merged.filter(it => !it.equippedSlot)
  const hasGoldRow = unequipped.some(
    it => it.label.toLowerCase().includes('gold') || it.label.toLowerCase().includes('coin'),
  )
  const backpackEntries = [
    ...(gold > 0 && !hasGoldRow
      ? [
          {
            id: '__pc_gold__',
            label: `${gold} Gold Coins`,
            qty: gold,
            type: 'Gold',
            equippedSlot: undefined as EquipmentSlot | undefined,
            equipSlots: undefined as EquipmentSlot[] | undefined,
            prototypeId: 3000 as number | undefined,
            ammunition: undefined,
            virtualGold: true,
          },
        ]
      : []),
    ...unequipped,
  ]

  const filteredEntries = filterAndSortBackpackItems(backpackEntries, {
    enabled: ctx.enhancedQolEnabled !== false,
    searchQuery: ctx.state.inventorySearchQuery,
    category: ctx.state.inventoryCategoryFilter ?? 'all',
    autoSort: ctx.state.inventoryAutoSort === true,
    collapseKeyring: ctx.state.inventoryKeyringCollapsed !== false,
    estimateAreaCells: entry => {
      const v = ctx.resolveItemVisual(entry)
      return v.cols * v.rows
    },
    makeVirtualKeyringItem: (keyCount, keyLabels) => ({
      id: '__virtual_keyring__',
      label: `Keyring (${keyCount} Keys: ${keyLabels.slice(0, 4).join(', ')})`,
      qty: keyCount,
      type: 'Key',
      equippedSlot: undefined,
      equipSlots: undefined,
      prototypeId: undefined,
      ammunition: undefined,
      virtualGold: false,
    }),
  })

  // Enhanced QoL Filter/Sort/Keyring Strip docked along the bottom edge of the 10x12 backpack frame (`top: 370`, hidden in Classic 1:1 & 800x600 parity)
  const qolHost = ensureOverlayHost(invWin, 'backpack-qol-bar', { left: 10, top: 370, width: 320, height: 22 })
  if (qolHost) {
    qolHost.style.zIndex = '1025'
    if (ctx.enhancedQolEnabled === false) {
      setOverlayHtml(qolHost, '')
    } else {
      const curCat = ctx.state.inventoryCategoryFilter ?? 'all'
      const cats: readonly [InventoryFilterCategory, string][] = [
        ['all', 'All'],
        ['weapons', 'Wpn'],
        ['apparel', 'Arm'],
        ['tech', 'Tech'],
        ['herbs', 'Herb'],
        ['keys', 'Keys'],
      ]
      setOverlayHtml(
        qolHost,
        `<div class="oa-enhanced-qol-bar" style="display:flex;align-items:center;gap:2px;background:rgba(16,12,8,0.92);border:1px solid #8a6d3b;padding:1px 3px;border-radius:3px">
          <input type="search" data-inv-search="1" value="${escapeHtml(ctx.state.inventorySearchQuery ?? '')}" placeholder="Filter..." style="width:66px;padding:0 3px;font-size:9.5px;background:#1a130b;border:1px solid #6b5229;color:#f3e3ba" />
          ${cats
            .map(
              ([cid, lbl]) =>
                `<button type="button" class="oa-dock-btn${curCat === cid ? ' is-active' : ''}" style="padding:0 4px;font-size:9px" data-inv-cat="${cid}">${lbl}</button>`,
            )
            .join('')}
          <button type="button" class="oa-dock-btn${ctx.state.inventoryAutoSort ? ' is-active' : ''}" style="padding:0 4px;font-size:9px" data-inv-autosort="1" title="Auto-pack &amp; sort backpack grid">⇅</button>
          <button type="button" class="oa-dock-btn${ctx.state.inventoryKeyringCollapsed !== false ? ' is-active' : ''}" style="padding:0 4px;font-size:9px" data-inv-keyring="1" title="Collapse keys into virtual Keyring">🗝</button>
        </div>`,
        () => {
          qolHost.querySelector<HTMLInputElement>('[data-inv-search]')?.addEventListener('change', e => {
            ctx.state.inventorySearchQuery = (e.currentTarget as HTMLInputElement).value
            ctx.scheduleSync(0)
          })
          qolHost.querySelectorAll<HTMLButtonElement>('[data-inv-cat]').forEach(btn => {
            btn.onclick = e => {
              e.stopPropagation()
              ctx.state.inventoryCategoryFilter = (btn.getAttribute('data-inv-cat') ?? 'all') as InventoryFilterCategory
              ctx.scheduleSync(0)
            }
          })
          qolHost.querySelector<HTMLButtonElement>('[data-inv-autosort]')?.addEventListener('click', e => {
            e.stopPropagation()
            ctx.state.inventoryAutoSort = !ctx.state.inventoryAutoSort
            ctx.scheduleSync(0)
          })
          qolHost.querySelector<HTMLButtonElement>('[data-inv-keyring]')?.addEventListener('click', e => {
            e.stopPropagation()
            ctx.state.inventoryKeyringCollapsed = !(ctx.state.inventoryKeyringCollapsed !== false)
            ctx.scheduleSync(0)
          })
        },
      )
    }
  }

  // Exact 10x12 32px spatial tile grid inside inventor.png (`[10, 8, 320, 384]`)
  const invHost = ensureOverlayHost(invWin, 'backpack-grid', { left: 10, top: 8, width: 320, height: 384 })
  if (invHost) {
    invHost.setAttribute('data-arcanum-window', 'inventory')
    const placed = packSpatialGrid(
      filteredEntries.map(it => ({ item: it, visual: ctx.resolveItemVisual(it) })),
      10,
      12,
    )
    const invHtml = `
      <div class="oa-spatial-grid" style="width:320px;height:384px">
        ${placed
          .map(({ item: it, visual, col, row }) => {
            const selected = ctx.state.selectedInventoryItemId === it.id
            const cellW = visual.cols * 32 - 1
            const cellH = visual.rows * 32 - 1
            const dur = !it.virtualGold ? ctx.getItemDurability(it) : null
            const isUnid = /^unidentified\b/i.test(it.label)
            const examine = !it.virtualGold
              ? ctx.describeItemStats({ id: it.id, label: it.label, prototypeId: it.prototypeId, quantity: it.qty, type: it.type })
              : { statsLine: `${it.qty} Gold Coins`, tooltip: `${it.qty} Gold Coins` }
            const transferHint =
              ctx.state.inspectedCompanionName && !it.virtualGold
                ? ` (Double-click to give/equip on ${ctx.state.inspectedCompanionName})`
                : ''
            const neededFor =
              ctx.enhancedQolEnabled !== false && !it.virtualGold
                ? matchPinnedSchematicIngredient(it.label, ctx.pinnedSchematicNeeds ?? [])
                : null
            return `<button type="button" class="oa-spatial-item${selected ? ' is-selected' : ''}${isUnid ? ' is-unidentified' : ''}" ${!it.virtualGold && it.id !== '__virtual_keyring__' ? 'draggable="true"' : ''} data-inv-id="${escapeHtml(it.id)}" data-inv-name="${escapeHtml(it.label)}" data-inv-detail="${escapeHtml(examine.statsLine)}" data-inv-gold="${it.virtualGold ? '1' : '0'}" style="left:${col * 32}px;top:${row * 32}px;width:${cellW}px;height:${cellH}px${neededFor ? ';outline:1.5px solid #ffd25a' : ''}" title="${escapeHtml(examine.tooltip)}${neededFor ? ` · ⚙ Needed for ${escapeHtml(neededFor)}` : ''}${escapeHtml(transferHint)}">
            ${visual.url ? `<img src="${escapeHtml(visual.url)}" alt="${escapeHtml(it.label)}" style="width:${Math.min(cellW, visual.width)}px;height:${Math.min(cellH, visual.height)}px" />` : `<span class="oa-inv-cell-glyph">${escapeHtml(it.id === '__virtual_keyring__' ? 'KEY' : it.label.slice(0, 3))}</span>`}
            ${!it.virtualGold && it.qty > 1 ? `<span class="oa-spatial-qty">${it.qty}</span>` : ''}
            ${neededFor ? `<span class="oa-spatial-badge" style="background:#3d2d10;color:#ffe28a">⚙</span>` : isUnid ? `<span class="oa-spatial-badge oa-spatial-badge--unid">?</span>` : dur && dur.condition < dur.maxCondition ? `<span class="oa-spatial-badge${dur.condition <= 0 ? ' is-broken' : ''}">${dur.condition}</span>` : ''}
          </button>`
          })
          .join('')}
      </div>`

    setOverlayHtml(invHost, invHtml, () => {
      invHost.ondragover = e => {
        e.preventDefault()
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
      }
      invHost.ondrop = e => {
        e.preventDefault()
        e.stopPropagation()
        try {
          const raw = e.dataTransfer?.getData('text/plain')
          if (!raw) return
          const parsed = JSON.parse(raw) as { source?: string; slot?: EquipmentSlot; itemId?: string }
          if (parsed.source === 'paperdoll' && parsed.slot) {
            const localEq = ctx.localEquippedSlots.get(parsed.slot)
            if (localEq) {
              ctx.localEquippedSlots.delete(parsed.slot)
              ctx.syncPlayerEquipmentAppearance()
              ctx.pushLog(`Unequipped ${localEq.label}.`)
              ctx.scheduleSync(0)
            } else {
              void ctx.client.unequipInventorySlot(parsed.slot)
              ctx.syncPlayerEquipmentAppearance()
            }
          } else if (parsed.source === 'loot' && parsed.itemId) {
            void ctx.lootCurrentContainer('take', parsed.itemId)
          }
        } catch {}
      }
      invHost.querySelectorAll<HTMLButtonElement>('[data-inv-id]').forEach(btn => {
        const itemId = btn.getAttribute('data-inv-id') ?? ''
        const itemName = btn.getAttribute('data-inv-name') ?? 'Item'
        const itemDetail = btn.getAttribute('data-inv-detail') ?? ''
        const isGold = btn.getAttribute('data-inv-gold') === '1'
        btn.onmouseenter = () => {
          ctx.previewItemInDialogDrum(itemName, itemDetail)
        }
        if (isGold) return
        btn.ondragstart = e => {
          if (!itemId || !e.dataTransfer) return
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', JSON.stringify({ source: 'backpack', itemId }))
        }
        btn.onclick = e => {
          e.stopPropagation()
          ctx.state.selectedInventoryItemId = itemId
          if (ctx.activeWindow === 'loot' && ctx.latestContainer?.targetId && ctx.latestContainer.canPut) {
            void ctx.putItemIntoCurrentContainer(itemId)
            return
          }
          if (ctx.activeWindow === 'merchant') {
            if (ctx.activeRetailMerchant) {
              void ctx.barterRetailMerchant('sell', itemId)
              return
            }
            if (ctx.latestMerchant?.sellOffers && ctx.client.sellMerchant) {
              const sell = ctx.latestMerchant.sellOffers.find(o => o.itemId === itemId)
              if (sell) {
                void ctx.client.sellMerchant(sell.offerId)
                return
              }
            }
          }
          ctx.scheduleSync(0)
        }
        btn.ondblclick = e => {
          e.stopPropagation()
          if (!itemId) return
          if (ctx.state.inspectedCompanionName) {
            const slot = ctx.inferEquipmentSlot({ label: itemName })
            void ctx.manageFollowerGear(slot ? 'equip' : 'give', ctx.state.inspectedCompanionName, itemId)
            return
          }
          void ctx.useOrEquipInventoryItem(itemId)
        }
        btn.oncontextmenu = e => {
          e.preventDefault()
          e.stopPropagation()
          ctx.bindEntryToQuickslot('item', itemId, itemName)
        }
      })
    })
  }

  // 5 Currency & Ammunition Counter Readouts on the right side of `Inventor` (`[368, 73]`, width 58, step 24px, centered)
  const ammoHost = ensureOverlayHost(invWin, 'ammo-counters', { left: 368, top: 73, width: 58, height: 124 })
  if (ammoHost) {
    ammoHost.style.pointerEvents = 'none'
    const countAmmoKind = (kind: 'arrow' | 'bullet' | 'fuel' | 'charge') =>
      merged
        .filter(m => !m.virtualGold && matchesAmmoInventoryLabel(kind, m.label))
        .reduce((sum, m) => sum + m.qty, 0)
    const arrows = countAmmoKind('arrow')
    const bullets = countAmmoKind('bullet')
    const fuel = countAmmoKind('fuel')
    const charges = countAmmoKind('charge')
    const rows = [gold, arrows, bullets, fuel, charges]
    setOverlayHtml(
      ammoHost,
      rows.map((val, i) => `<div class="oa-inv-ammo-val" style="top:${i * 24}px">${val}</div>`).join(''),
    )
  }

  // Bind drag-to-drop directly onto `inventoryWin.dropBtn` (`DropOFF` -> `DropON` at [345, 344])
  // without covering it with an overlay div so native hoverSprite (`DropON`) lights up cleanly!
  const dropZoneHost = ensureOverlayHost(invWin, 'drop-ground-zone', { left: 344, top: 340, width: 92, height: 48 })
  if (dropZoneHost) {
    dropZoneHost.style.pointerEvents = 'none'
    setOverlayHtml(dropZoneHost, '')
  }
  const dropBtnEl = ctx.client.guiManager.findWidget('inventoryWin.dropBtn')?.element
  if (dropBtnEl instanceof HTMLElement) {
    dropBtnEl.ondragover = e => {
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
      dropBtnEl.classList.add('is-hovered')
    }
    dropBtnEl.ondragleave = () => {
      dropBtnEl.classList.remove('is-hovered')
    }
    dropBtnEl.ondrop = e => {
      e.preventDefault()
      e.stopPropagation()
      dropBtnEl.classList.remove('is-hovered')
      try {
        const raw = e.dataTransfer?.getData('text/plain')
        if (!raw) return
        const parsed = JSON.parse(raw) as { itemId?: string }
        if (parsed.itemId) {
          void ctx.dropInventoryItemToGround(parsed.itemId)
        }
      } catch {}
    }
  }
}

