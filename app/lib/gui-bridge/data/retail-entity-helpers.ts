// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import type { EquipmentSlot, ItemRow } from '../../../types/runtime'
import {
  computeRuntimeLocomotionMetrics,
  measureLoadedSpriteClipStride,
  type RuntimeLocomotionMetrics,
} from '@openarcanum/agate/browser'
import { loadArchiveSchematicCatalog } from './archive-schematic-catalog'
import { loadArchiveLoreCatalog } from './archive-lore-catalog'
import { PAGAN_GOD_ALTARS } from './hud-constants'

export function ensureRetailRuleTables(b: AuthoritativeGuiBridge): void {
  if (b.retailRulesLoaded || typeof fetch !== 'function') return
  b.retailRulesLoaded = true
  void loadArchiveSchematicCatalog().then(cat => {
    if (!b.disposed) {
      b.archiveSchematics = cat
      b.scheduleSync(20)
    }
  })
  void loadArchiveLoreCatalog().then(lore => {
    if (!b.disposed && lore.loadedFromArchive) {
      b.retailQuestLog = {
        quests: { ...lore.quests, ...b.retailQuestLog.quests },
        rumors: { ...b.retailQuestLog.rumors },
        reputations: { ...lore.reputations, ...b.retailQuestLog.reputations },
        storyStates: { ...lore.storyStates, ...b.retailQuestLog.storyStates },
      }
      b.scheduleSync(20)
    }
  })
  void Promise.all([
    fetch('asset://rules/Description.json')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch('asset://rules/InvenSource.json')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch('asset://rules/GameNotes.json')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch('asset://rules/GameAreas.json')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null),
    fetch('asset://rules/GameQuestLog.json')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null),
  ]).then(([descRaw, invRaw, notesRaw, areasRaw, qlogRaw]) => {
    if (b.disposed) return
    const mk2ExpansionDescriptions: Record<string, string> = {
      '15220': 'Reaper Arachnid Mk.II',
      '15221': 'Dreadnought Automaton Mk.II',
      '28490': 'Reaper Arachnid Mk.II',
      '28491': 'Dreadnought Automaton Mk.II',
    }
    if (descRaw && typeof descRaw === 'object' && !Array.isArray(descRaw)) {
      b.retailDescriptions = { ...mk2ExpansionDescriptions, ...(descRaw as Record<string, string>) }
    } else {
      b.retailDescriptions = { ...mk2ExpansionDescriptions, ...b.retailDescriptions }
    }
    if (invRaw && typeof invRaw === 'object' && !Array.isArray(invRaw)) {
      b.retailInvenSources = invRaw as Record<
        string,
        {
          readonly name: string
          readonly gold: readonly [number, number]
          readonly items: readonly { readonly chance: number; readonly prototype: number }[]
        }
      >
    }
    if (notesRaw && typeof notesRaw === 'object' && !Array.isArray(notesRaw)) {
      b.retailGameNotes = notesRaw as Record<string, string>
    }
    if (areasRaw && typeof areasRaw === 'object' && !Array.isArray(areasRaw)) {
      b.retailGameAreas = areasRaw as Record<
        string,
        {
          readonly id: number
          readonly name: string
          readonly description: string
          readonly tile: readonly [number, number]
          readonly labelOffset: readonly [number, number]
        }
      >
    }
    if (qlogRaw && typeof qlogRaw === 'object' && !Array.isArray(qlogRaw)) {
      const q = qlogRaw as Partial<typeof b.retailQuestLog>
      b.retailQuestLog = {
        quests: q.quests ?? {},
        rumors: q.rumors ?? {},
        reputations: q.reputations ?? {},
        storyStates: q.storyStates ?? {},
      }
    }
    b.scheduleSync(0)
  })
}

type DialogueBindingEntry = {
  readonly dialogId: number | null
  readonly dialoguePath: string | null
  readonly firstHeartbeatId: number | null
  readonly nameIndex?: number | null
  readonly descIndex?: number | null
}

interface DialogueBindingIndex {
  readonly exactLower: Map<string, DialogueBindingEntry>
  readonly leafLower: Map<string, DialogueBindingEntry>
  readonly lookupCache: Map<string, DialogueBindingEntry | null>
}

const dialogueBindingIndexCache = new WeakMap<object, DialogueBindingIndex>()

function getDialogueBindingIndex(bindings: Record<string, DialogueBindingEntry>): DialogueBindingIndex {
  let index = dialogueBindingIndexCache.get(bindings)
  if (!index) {
    const exactLower = new Map<string, DialogueBindingEntry>()
    const leafLower = new Map<string, DialogueBindingEntry>()
    for (const [k, v] of Object.entries(bindings)) {
      const kl = k.toLowerCase()
      exactLower.set(kl, v)
      const slash = kl.lastIndexOf('/')
      if (slash >= 0) {
        const leaf = kl.slice(slash + 1)
        if (leaf && !leafLower.has(leaf)) leafLower.set(leaf, v)
      }
    }
    index = { exactLower, leafLower, lookupCache: new Map() }
    dialogueBindingIndexCache.set(bindings, index)
  }
  return index
}

export function lookupEntityDialogueBinding(b: AuthoritativeGuiBridge, sourcePath?: string): DialogueBindingEntry | null {
  if (!sourcePath) return null
  const snap = b.controller.viewModel.snapshot as { mapId?: string } | null | undefined
  const clientMap = (b.client as unknown as { map?: { id?: string; name?: string } }).map
  const mapName = snap?.mapId || clientMap?.id || clientMap?.name || ''
  if (mapName && !b.mapDialogueBindings.has(mapName)) b.ensureMapDialogueBindings(mapName)
  const bindings = mapName ? b.mapDialogueBindings.get(mapName) : undefined
  if (!bindings) return null
  if (bindings[sourcePath]) return bindings[sourcePath]!
  const prefix = mapName ? `${mapName}/` : ''
  if (prefix && sourcePath.startsWith(prefix) && bindings[sourcePath.slice(prefix.length)]) {
    return bindings[sourcePath.slice(prefix.length)]!
  }
  const index = getDialogueBindingIndex(bindings)
  const lower = sourcePath.toLowerCase()
  const cached = index.lookupCache.get(lower)
  if (cached !== undefined) return cached
  let hit: DialogueBindingEntry | null = index.exactLower.get(lower) ?? null
  if (!hit && prefix) {
    const lowerPrefix = prefix.toLowerCase()
    if (lower.startsWith(lowerPrefix)) {
      hit = index.exactLower.get(lower.slice(lowerPrefix.length)) ?? null
    }
  }
  if (!hit) {
    const slash = lower.lastIndexOf('/')
    if (slash >= 0) {
      hit = index.leafLower.get(lower.slice(slash + 1)) ?? null
    }
  }
  index.lookupCache.set(lower, hit)
  return hit
}

export function resolveEntityDisplayName(b: AuthoritativeGuiBridge, ent: unknown): string {
  if (!ent || typeof ent !== 'object') return 'Object'
  const rec = ent as {
    sourcePath?: string
    base?: { type?: string; prototype?: number; descIndex?: number; nameIndex?: number }
    critter?: { descUnknown?: number }
    item?: { descriptionUnknown?: number; descriptionEffects?: number }
  }
  const spLower = (rec.sourcePath ?? '').toLowerCase()
  if (spLower.includes('cd485541') || spLower.includes('99e92c8cb0e9')) {
    return 'Pillar of Truth'
  }
  if (spLower.includes('6b6f22e4')) {
    return "Kryggird's Falchion"
  }
  if (spLower.includes('cfd5ed68')) {
    return 'The Vendigroth Device'
  }
  if (spLower.includes('99609a59')) {
    return "The Warven's Crystal"
  }
  if (spLower.includes('3de88d4c')) {
    return "Pelojian's Amulet"
  }
  if (spLower.includes('fa006f32')) {
    return 'Mural of Enlightenment'
  }
  if (spLower.includes('79cb6bb1')) {
    return "Arronax's Magickal Shell"
  }
  if (spLower.includes('08ec7bf7')) {
    return "Torian Kel's Ancestral Sword"
  }
  if (spLower.includes('87ace252')) {
    return 'Ceremonial Silver Dagger'
  }
  if (spLower.includes('b5b59aa0')) {
    return 'The Dragon Pool'
  }
  if (spLower.includes('fd3227ac')) {
    return 'Void Ring'
  }
  for (const altar of PAGAN_GOD_ALTARS) {
    if (altar.uuids.some(u => spLower.includes(u))) return altar.altarLabel
  }
  if (spLower.includes('92f034ea') || rec.base?.prototype === 15202 || rec.base?.nameIndex === 5683)
    return 'Heartstone'
  if (spLower.includes('446a5060') || rec.base?.prototype === 15204 || rec.base?.nameIndex === 5685)
    return 'Lava Rock'
  if (spLower.includes('1210de31') || rec.base?.prototype === 10145 || rec.base?.nameIndex === 3609)
    return 'Passion Root'
  if (spLower.includes('26ac1c90') || rec.base?.prototype === 15205 || rec.base?.nameIndex === 5686)
    return 'Olive Branch'
  if (
    spLower.includes('44f862b4') ||
    rec.base?.prototype === 15151 ||
    rec.base?.prototype === 15221 ||
    rec.base?.prototype === 15224 ||
    rec.base?.nameIndex === 5684
  )
    return 'Ruby'
  if (spLower.includes('9ab405ca') || rec.base?.prototype === 15207 || rec.base?.nameIndex === 5687)
    return 'Black Diamond'
  if (
    spLower.includes('0432a08a') ||
    spLower.includes('1d0a69df') ||
    rec.base?.prototype === 15206 ||
    rec.base?.nameIndex === 5688
  )
    return 'Geode'
  if (rec.base?.prototype === 15201 || rec.base?.nameIndex === 5682) return "Li'tani"
  if (rec.base?.prototype === 15210 || rec.base?.nameIndex === 5691) return 'Mnura Coin'
  if (spLower.includes('63cd9da0')) return 'Virgil'
  if (spLower.includes('afd80937')) return 'Sogg Mead Mug'
  if (spLower.includes('fc519f79')) return 'Magnus'
  if (spLower.includes('ec9330e4')) return 'Raven'
  if (spLower.includes('5539e886')) return 'Loghaire Thunder Stone'
  if (spLower.includes('e90e8753')) return 'Arronax'
  if (spLower.includes('cb2ad2c9')) return 'Jayna Stiles'
  if (spLower.includes('3e7f79b1')) return 'Dante'
  if (spLower.includes('e07079e8')) return 'Geoffrey Tarrelond-Ashe'
  if (spLower.includes('4815e655')) return 'Worthless Mutt'
  if (spLower.includes('6657c4ad')) return 'Torian Kel'
  if (spLower.includes('6d349471') || spLower.includes('4b467a53')) return 'Vollinger'
  if (spLower.includes('32d4bd4e')) return 'Sebastian'
  if (spLower.includes('98f7dae0')) return 'Franklin Payne'
  if (spLower.includes('7ecfbfc3')) return "Z'an Al'urin"
  if (spLower.includes('5ce10335')) return 'Gorgoth'
  if (spLower.includes('7681b1d3')) return 'Kraka-tur'
  if (spLower.includes('88ebc896')) return 'The Bane of Kree'
  const base = rec.base
  const fallback = base?.type === 'Container' ? 'Chest' : base?.type === 'Portal' ? 'Door' : (base?.type ?? 'Object')
  const binding = b.lookupEntityDialogueBinding(rec.sourcePath)
  if (binding) {
    const byBindDesc = b.resolveRetailDescription(binding.descIndex ?? null, null, '')
    if (byBindDesc && !/^Shopkeeper\s*\d*$/i.test(byBindDesc)) return byBindDesc
    const byBindName = b.resolveRetailDescription(binding.nameIndex ?? null, null, '')
    if (byBindName && !/^Shopkeeper\s*\d*$/i.test(byBindName)) return byBindName
    if (byBindDesc) return byBindDesc
  }
  const byCritter = b.resolveRetailDescription(rec.critter?.descUnknown ?? null, null, '')
  if (byCritter) return byCritter
  const byNameIdx = b.resolveRetailDescription(base?.nameIndex ?? null, null, '')
  const isPlaceholderDesc = (s: string) => /^Generic Item\b|^Written Item\b|^Item$/i.test(s.trim())
  const byItem = b.resolveRetailDescription(
    rec.item?.descriptionUnknown ?? rec.item?.descriptionEffects ?? null,
    null,
    '',
  )
  if (byItem && !(isPlaceholderDesc(byItem) && byNameIdx)) return byItem
  const byBase = b.resolveRetailDescription(base?.descIndex ?? null, base?.prototype ?? null, '')
  if (byBase && !(isPlaceholderDesc(byBase) && byNameIdx)) return byBase
  return byNameIdx || byItem || byBase || fallback
}

export function enrichItemLabel(b: AuthoritativeGuiBridge, rawLabel: string | undefined, prototypeId?: number, entityId?: string): string {
  const clean = (rawLabel ?? '').trim()
  if (entityId) {
    const idLower = entityId.toLowerCase()
    if (idLower.includes('6b6f22e4')) return "Kryggird's Falchion"
    if (idLower.includes('cfd5ed68')) return 'The Vendigroth Device'
    if (idLower.includes('99609a59')) return "The Warven's Crystal"
    if (idLower.includes('3de88d4c')) return "Pelojian's Amulet"
    if (idLower.includes('08ec7bf7')) return "Torian Kel's Ancestral Sword"
    if (idLower.includes('87ace252')) return 'Ceremonial Silver Dagger'
    if (idLower.includes('fd3227ac')) return 'Void Ring'
    if (idLower.includes('92f034ea')) return 'Heartstone'
    if (idLower.includes('446a5060')) return 'Lava Rock'
    if (idLower.includes('1210de31')) return 'Passion Root'
    if (idLower.includes('26ac1c90')) return 'Olive Branch'
    if (idLower.includes('44f862b4')) return 'Ruby'
    if (idLower.includes('9ab405ca')) return 'Black Diamond'
    if (idLower.includes('0432a08a') || idLower.includes('1d0a69df')) return 'Geode'
  }
  if (clean.startsWith('crafted:')) {
    return clean
      .slice(8)
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
  }
  const genericNames = new Set([
    '',
    'Item',
    'Generic',
    'Food',
    'Weapon',
    'Armor',
    'Written',
    'Written item',
    'Scroll',
    'Key',
    'Ammo',
  ])
  if (clean && !genericNames.has(clean)) return clean
  if (entityId) {
    const entities = (b.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } })
      .world?.entityManager?.entities
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        const e = ent as { id?: string; sourcePath?: string }
        if (e?.sourcePath === entityId || e?.id === entityId) {
          const resolved = b.resolveEntityDisplayName(ent)
          if (resolved && !genericNames.has(resolved)) return resolved
          break
        }
      }
    }
  }
  if (prototypeId !== undefined) {
    const resolved = b.resolveRetailDescription(null, prototypeId, '')
    if (resolved) return resolved
  }
  return clean || 'Item'
}

export function mapStartingShopSnapItem(b: AuthoritativeGuiBridge, it: {
  readonly id: string
  readonly name: string
  readonly quantity: number
  readonly category: string
}): ItemRow | null {
  const consumed = b.consumedShopQuantities.get(it.id) ?? 0
  const lower = it.name.toLowerCase()
  if (lower.startsWith('arrows')) {
    const total = it.quantity * 20 - consumed
    if (total <= 0) return null
    return { id: it.id, label: 'Arrow', quantity: total, type: 'Ammo', prototypeId: 7001 }
  }
  if (lower.startsWith('bullets')) {
    const total = it.quantity * 20 - consumed
    if (total <= 0) return null
    return { id: it.id, label: 'Bullet', quantity: total, type: 'Ammo', prototypeId: 7002 }
  }
  const rem = it.quantity - consumed
  if (rem <= 0) return null
  if (lower.includes('revolver'))
    return { id: it.id, label: 'Revolver', quantity: rem, type: 'Weapon', prototypeId: 6041 }
  if (lower.includes('short bow'))
    return { id: it.id, label: 'Short Bow', quantity: rem, type: 'Weapon', prototypeId: 6014 }
  if (lower.includes('rapier'))
    return { id: it.id, label: 'Rapier', quantity: rem, type: 'Weapon', prototypeId: 6011 }
  if (lower.includes('dagger'))
    return { id: it.id, label: 'Dagger', quantity: rem, type: 'Weapon', prototypeId: 6001 }
  if (lower.includes('leather armor'))
    return { id: it.id, label: 'Leather Armor', quantity: rem, type: 'Armor', prototypeId: 8005 }
  if (lower.includes('cloak') || lower.includes('jacket'))
    return { id: it.id, label: it.name, quantity: rem, type: 'Armor', prototypeId: 8001 }
  if (lower.includes('lockpick'))
    return { id: it.id, label: 'Lockpicks', quantity: rem, type: 'Generic', prototypeId: 12004 }
  if (lower.includes('schematic'))
    return { id: it.id, label: it.name, quantity: rem, type: 'Generic', prototypeId: 15180 }
  return { id: it.id, label: it.name, quantity: rem, type: 'Food', prototypeId: 10040 }
}

export function getUnifiedInventoryItems(b: AuthoritativeGuiBridge): ItemRow[] {
  const native = b.latestInventory?.items ?? []
  const snap = b.controller.viewModel.snapshot
  const snapItems = snap?.actor.inventory ?? []
  const shopDone = snap?.actor.startingShopCompleted === true
  const baseRows: ItemRow[] =
    native.length > 0
      ? native
          .map(it => {
            const consumed = b.consumedShopQuantities.get(it.id) ?? 0
            const rem = (it.quantity ?? 1) - consumed
            return {
              ...it,
              quantity: rem,
              label: b.enrichItemLabel(it.label, it.prototypeId, it.id),
            }
          })
          .filter(it => (it.quantity ?? 1) > 0)
      : snapItems
          .filter(it => !it.id.startsWith('crafted-crafted:') && !it.id.startsWith('shop-start:'))
          .filter(it => !(shopDone && (it.id === 'starter-dagger-0' || it.id === 'starter-salve-0')))
          .map(it => {
            const rem = it.quantity - (b.consumedShopQuantities.get(it.id) ?? 0)
            const starterProtoId = it.id.startsWith('starter-suit-')
              ? 8097
              : it.id.startsWith('starter-boots-')
                ? 8073
                : it.id.startsWith('starter-dagger-')
                  ? 6070
                  : undefined
            return {
              id: it.id,
              label: b.enrichItemLabel(it.name, starterProtoId, it.id),
              quantity: rem,
              type: it.category,
              ...(starterProtoId !== undefined ? { prototypeId: starterProtoId } : {}),
            }
          })
          .filter(it => (it.quantity ?? 1) > 0)
  const seen = new Set(baseRows.map(r => r.id))
  for (const it of snapItems) {
    if (it.id.startsWith('shop-start:') && !seen.has(it.id)) {
      const mapped = b.mapStartingShopSnapItem(it)
      if (mapped) {
        seen.add(mapped.id)
        baseRows.push(mapped)
      }
    }
  }
  for (const extra of b.lootedRetailItems) {
    if (!seen.has(extra.id)) {
      seen.add(extra.id)
      baseRows.push(extra)
    }
  }
  if (b.droppedInventoryItemIds.size > 0) {
    for (let i = baseRows.length - 1; i >= 0; i--) {
      if (b.droppedInventoryItemIds.has(baseRows[i]!.id)) {
        baseRows.splice(i, 1)
      }
    }
  }
  // Original Arcanum 1.0.7.4 starts every character wearing their starting suit/dress and boots
  // (plus starting dagger if carried) rather than naked. Apply once on fresh session start.
  if (!b.startingEquipmentApplied && baseRows.length > 0) {
    b.startingEquipmentApplied = true
    if (b.localEquippedSlots.size === 0) {
      const hasNativeEquipped = baseRows.some(r => Boolean(r.equippedSlot))
      if (!hasNativeEquipped) {
        const shopTorso = baseRows.find(r => r.id.startsWith('shop-') && inferEquipmentSlot(b, r) === 'torso')
        const suitRow =
          shopTorso ??
          baseRows.find(
            r => r.id.startsWith('starter-suit-') || /smoking jacket|fancy suit|fine dress/i.test(r.label),
          )
        if (suitRow) {
          const isFemale = b.heroIdentity.gender === 'Female'
          const equippedSuit: ItemRow = {
            ...suitRow,
            label: isFemale && suitRow.id.startsWith('starter-suit-') ? 'Fine Dress' : suitRow.label,
            type: 'Armor',
            ...(suitRow.prototypeId !== undefined
              ? { prototypeId: suitRow.prototypeId }
              : suitRow.id.startsWith('starter-suit-')
                ? { prototypeId: 8069 }
                : {}),
            equippedSlot: 'torso',
          }
          b.localEquippedSlots.set('torso', equippedSuit)
        }
        const shopBoots = baseRows.find(r => r.id.startsWith('shop-') && inferEquipmentSlot(b, r) === 'boots')
        const bootsRow =
          shopBoots ?? baseRows.find(r => r.id.startsWith('starter-boots-') || /\bboots?\b/i.test(r.label))
        if (bootsRow) {
          b.localEquippedSlots.set('boots', { ...bootsRow, type: 'Armor', equippedSlot: 'boots' })
        }
        for (const extraSlot of ['helmet', 'gauntlets', 'shield'] as const) {
          const shopExtra = baseRows.find(r => r.id.startsWith('shop-') && inferEquipmentSlot(b, r) === extraSlot)
          if (shopExtra) {
            b.localEquippedSlots.set(extraSlot, { ...shopExtra, type: 'Armor', equippedSlot: extraSlot })
          }
        }
        const shopWeapon = baseRows.find(r => r.id.startsWith('shop-') && inferEquipmentSlot(b, r) === 'weapon')
        const weaponRow = shopWeapon ?? baseRows.find(r => r.id.startsWith('starter-dagger-'))
        if (weaponRow) {
          b.localEquippedSlots.set('weapon', { ...weaponRow, type: 'Weapon', equippedSlot: 'weapon' })
        }
        b.syncPlayerEquipmentAppearance()
      }
    }
  }
  const equippedSlotByItem = new Map<string, EquipmentSlot>()
  for (const [slot, item] of b.localEquippedSlots.entries()) {
    equippedSlotByItem.set(item.id, slot)
  }
  return baseRows.map(row => {
    const localSlot = equippedSlotByItem.get(row.id)
    if (!localSlot || row.equippedSlot) return row
    const eq = b.localEquippedSlots.get(localSlot)
    return { ...row, ...(eq?.prototypeId !== undefined ? { prototypeId: eq.prototypeId } : {}), label: eq?.label ?? row.label, equippedSlot: localSlot }
  })
}

export function inferEquipmentSlot(b: AuthoritativeGuiBridge, item: { label: string; type?: string }): EquipmentSlot | null {
  const l = item.label.toLowerCase()
  const t = (item.type ?? '').toLowerCase()
  if (
    t === 'weapon' ||
    /dagger|sword|axe|mace|hammer|staff|bow|rifle|pistol|gun|revolver|flintlock|rapier|blade|falchion/.test(l)
  )
    return 'weapon'
  if (l.includes('shield')) return 'shield'
  if (
    l.includes('helmet') ||
    l.includes('helm') ||
    l.includes('hat') ||
    /\bcap\b/.test(l) ||
    l.includes('chapeau') ||
    l.includes('spectacle') ||
    l.includes('glasses') ||
    l.includes('goggle') ||
    l.includes('eye gear')
  )
    return 'helmet'
  if (l.includes('glove') || l.includes('gauntlet')) return 'gauntlets'
  if (l.includes('boot') || l.includes('shoe')) return 'boots'
  if (l.includes('amulet') || l.includes('medallion') || l.includes('necklace')) return 'medallion'
  if (l.includes('ring'))
    return b.localEquippedSlots.has('ring1') && !b.localEquippedSlots.has('ring2') ? 'ring2' : 'ring1'
  if (t === 'armor' || /jacket|suit|coat|robe|armor|leather|mail|\bplate\b|dress/.test(l)) return 'torso'
  return null
}

export function bindRecruitedFollowerEntity(b: AuthoritativeGuiBridge, name: string): void {
  if (b.recruitedFollowerEntities.has(name)) return
  const clientAny = b.client as unknown as {
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    map?: {
      getSectorFromLocation?: (loc: unknown) => {
        getTileFromLocation?: (loc: unknown) => unknown
        removeEntityFromTile?: (tile: unknown, ent: unknown) => void
      } | null
    }
    player?: unknown
  }
  const entities = clientAny.world?.entityManager?.entities
  if (!entities || typeof entities.values !== 'function') return
  for (const ent of entities.values()) {
    if (!ent || ent === clientAny.player) continue
    const rec = ent as Record<string, unknown>
    const sp = String(rec.sourcePath ?? '')
    const disp = b.resolveEntityDisplayName(rec)
    if (
      (name === 'Virgil' && sp.includes('63CD9DA0')) ||
      (name.toLowerCase().includes('sogg') && sp.includes('AFD80937')) ||
      (name.toLowerCase().includes('magnus') && sp.includes('FC519F79')) ||
      (name.toLowerCase().includes('raven') && sp.includes('EC9330E4')) ||
      (name.toLowerCase().includes('loghaire') && sp.includes('5539E886')) ||
      (name.toLowerCase().includes('arronax') && sp.includes('E90E8753')) ||
      (name.toLowerCase().includes('jayna') && sp.includes('CB2AD2C9')) ||
      (name.toLowerCase().includes('dante') && sp.includes('3E7F79B1')) ||
      (name.toLowerCase().includes('geoffrey') && sp.includes('E07079E8')) ||
      ((name.toLowerCase().includes('mutt') || name.toLowerCase().includes('dog')) && sp.includes('4815E655')) ||
      (name.toLowerCase().includes('torian') && sp.includes('6657C4AD')) ||
      (name.toLowerCase().includes('vollinger') && (sp.includes('6D349471') || sp.includes('4B467A53'))) ||
      (name.toLowerCase().includes('sebastian') && sp.includes('32D4BD4E')) ||
      ((name.toLowerCase().includes('franklin') || name.toLowerCase().includes('payne')) &&
        sp.includes('98F7DAE0')) ||
      ((name.toLowerCase().includes("z'an") || name.toLowerCase().includes('zan')) && sp.includes('7ECFBFC3')) ||
      (name.toLowerCase().includes('bane') && sp.includes('88EBC896')) ||
      (name.toLowerCase().includes('gorgoth') && sp.includes('5CE10335')) ||
      (name.toLowerCase().includes('kraka') && sp.includes('7681B1D3')) ||
      disp.toLowerCase() === name.toLowerCase()
    ) {
      const loc = (rec.base as { location?: unknown; flags?: { add?: (f: string) => void } } | undefined)?.location
      const flags = (rec.base as { flags?: { add?: (f: string) => void } } | undefined)?.flags
      flags?.add?.('NoBlock')
      if (loc && clientAny.map?.getSectorFromLocation) {
        const sec = clientAny.map.getSectorFromLocation(loc)
        const tile = sec?.getTileFromLocation?.(loc)
        if (tile) sec?.removeEntityFromTile?.(tile, rec)
      }
      rec.__clientFollowerControlled = true
      b.recruitedFollowerEntities.set(name, rec)
      if (!b.recruitedFollowerOrders.has(name)) b.recruitedFollowerOrders.set(name, 'follow')
      return
    }
  }
  // If the follower's home spawn sector is not currently resident (e.g. loaded save in another city),
  // synthesize a real animated follower sprite handle so companions remain visible everywhere!
  const pClient = b.client as unknown as {
    player?: {
      base?: { type?: unknown; location?: { x: number; y: number } }
      visual?: {
        classes?: {
          current?: { sprite?: { constructor?: new (scene: unknown) => SummonedSpriteHandle['sprite'] } }
          normal?: { sprite?: { constructor?: new (scene: unknown) => SummonedSpriteHandle['sprite'] } }
        }
      }
    }
    map?: { objectGroup?: unknown }
    scene?: { sortGroup?: (group: unknown) => void }
  }
  const SpriteCtor =
    pClient.player?.visual?.classes?.current?.sprite?.constructor ??
    pClient.player?.visual?.classes?.normal?.sprite?.constructor
  const pLoc = pClient.player?.base?.location
  if (!pLoc || !pClient.map?.objectGroup || !pClient.scene || typeof SpriteCtor !== 'function') return
  const low = name.toLowerCase()
  const visualDescriptor: Record<string, unknown> =
    low.includes('mutt') || low.includes('dog')
      ? { type: 'Monster', name: 'Dog', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand', stage: 'SouthEast' }
      : low.includes('sogg') || low.includes('chukka')
        ? { type: 'Character', name: 'HalfOgreMale', armor: 'Plate', shield: 'None', weapon: 'Unarmed', animation: 'Stand', stage: 'SouthEast' }
        : low.includes('magnus') || low.includes('loghaire') || low.includes('jormund')
          ? { type: 'Character', name: 'DwarfMale', armor: 'Chain', shield: 'None', weapon: 'Unarmed', animation: 'Stand', stage: 'SouthEast' }
          : low.includes('raven') || low.includes("z'an") || low.includes('zan')
            ? { type: 'Character', name: 'ElfFemale', armor: 'Robes', shield: 'None', weapon: 'Unarmed', animation: 'Stand', stage: 'SouthEast' }
            : low.includes('jayna')
              ? { type: 'Character', name: 'HumanFemale', armor: 'Fancy', shield: 'None', weapon: 'Unarmed', animation: 'Stand', stage: 'SouthEast' }
              : { type: 'Character', name: 'HumanMale', armor: 'Robes', shield: 'None', weapon: 'Unarmed', animation: 'Stand', stage: 'SouthEast' }
  const baseLocation = { x: Math.round(pLoc.x) + 1, y: Math.round(pLoc.y) + 1 }
  const sprite = new SpriteCtor(pClient.scene)
  const visualCur: Record<string, unknown> = { ...visualDescriptor, sprite }
  const synthEnt: Record<string, unknown> = {
    id: `follower-synth:${name}`,
    sourcePath: `follower-synth:${name}`,
    map: pClient.map,
    base: {
      type: 'Npc',
      name,
      location: baseLocation,
      flags: new Set<string>(['NoBlock']),
    },
    visual: { classes: { current: visualCur, normal: visualCur } },
    __clientFollowerControlled: true,
    __syntheticFollower: true,
  }
  sprite.setData?.(synthEnt)
  b.recruitedFollowerEntities.set(name, synthEnt)
  if (!b.recruitedFollowerOrders.has(name)) b.recruitedFollowerOrders.set(name, 'follow')
  const capturedMap = pClient.map
  void sprite
    .load(visualDescriptor)
    .then(() => {
      if (b.disposed || b.recruitedFollowerEntities.get(name) !== synthEnt) return
      if (capturedMap.objectGroup) {
        sprite.addToScene?.(capturedMap.objectGroup, baseLocation.x * 40, baseLocation.y * 40, 0, null)
        if (sprite.iso) sprite.iso.visible = true
        pClient.scene?.sortGroup?.(capturedMap.objectGroup)
      }
    })
    .catch(() => {})
}

export function syncFollowerPositions(b: AuthoritativeGuiBridge, forceSnapNear?: readonly [number, number]): void {
  syncSummonedAllySprites(b, forceSnapNear)
  if (b.recruitedNpcNames.size === 0) return
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number; constructor: new (xy: readonly [number, number]) => unknown } } }
    map?: {
      objectGroup?: unknown
      isTileBlocked?: (x: number, y: number) => boolean
      moveEntity?: (ent: unknown, prev: unknown, next: unknown) => void
      pathFind?: {
        findPath?: (start: unknown, end: unknown) => Array<{ x: number; y: number }> | null
      }
    }
    scene?: { sortGroup?: (group: unknown) => void }
  }
  const pLoc =
    forceSnapNear ??
    (clientAny.player?.base?.location
      ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
      : null)
  if (!pLoc || !clientAny.map) return

  let idx = 0
  const followOffsets: readonly (readonly [number, number])[] = [
    [1, 1],
    [-1, 1],
    [2, 0],
    [0, 2],
    [-2, 0],
    [1, -1],
    [-1, -1],
    [0, -2],
  ]
  for (const name of b.recruitedNpcNames) {
    b.bindRecruitedFollowerEntity(name)
    const fStat = b.retailCombatStats.get(`follower:${name}`)
    if (fStat && fStat.hp <= 0) continue
    if (b.recruitedFollowerOrders.get(name) === 'wait') continue
    const ent = b.recruitedFollowerEntities.get(name)
    if (!ent) continue
    const base = ent.base as
      | { location?: { x: number; y: number; set?: (xy: [number, number]) => void }; offset?: unknown }
      | undefined
    if (!base?.location) continue
    const visualCur = (
      ent.visual as
        | {
            classes?: {
              current?: {
                animation?: string
                stage?: string
                sprite?: {
                  addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
                  setPosition?: (x: number, y: number) => void
                  setStage?: (stage: string) => void
                  change?: (visual: unknown) => Promise<void>
                  update?: (dtMs: number) => void
                  loading?: boolean
                  stage?: string
                  stages?: Record<string, unknown>
                  iso?: { visible?: boolean; isoX?: number; isoY?: number }
                }
              }
            }
          }
        | undefined
    )?.classes?.current
    const sprite = visualCur?.sprite
    const activeTween = activeFollowerWalkTweens.get(ent)
    const isoReady =
      typeof sprite?.iso?.isoX === 'number' &&
      typeof sprite?.iso?.isoY === 'number' &&
      Number.isFinite(sprite.iso.isoX) &&
      Number.isFinite(sprite.iso.isoY) &&
      (sprite.iso.isoX !== 0 || sprite.iso.isoY !== 0)
    const curX = activeTween ? activeTween.curX : isoReady ? sprite!.iso!.isoX! / 40 : Math.round(base.location.x)
    const curY = activeTween ? activeTween.curY : isoReady ? sprite!.iso!.isoY! / 40 : Math.round(base.location.y)
    const sameMap = ent.map === clientAny.map
    if (!forceSnapNear && sameMap && activeTween && Math.hypot(activeTween.toX - pLoc[0], activeTween.toY - pLoc[1]) <= 2.4) {
      idx++
      continue
    }
    const dist = Math.hypot(curX - pLoc[0], curY - pLoc[1])
    if (!forceSnapNear && sameMap && !activeTween && dist <= 2.4) {
      idx++
      continue
    }
    ent.map = clientAny.map
    let chosen: readonly [number, number] | null = null
    for (let k = 0; k < followOffsets.length; k++) {
      const [dx, dy] = followOffsets[(idx + k) % followOffsets.length]!
      const cx = pLoc[0] + dx
      const cy = pLoc[1] + dy
      if (!clientAny.map.isTileBlocked || !clientAny.map.isTileBlocked(cx, cy)) {
        chosen = [cx, cy]
        break
      }
    }
    if (!chosen) chosen = [pLoc[0] + 1, pLoc[1] + 1]
    if (sprite && clientAny.map.objectGroup) {
      const shouldSnap = Boolean(forceSnapNear) || !sameMap || dist > 26 || typeof requestAnimationFrame !== 'function'
      if (shouldSnap) {
        cancelFollowerWalkTween(ent)
        if (typeof base.location.set === 'function') {
          base.location.set([chosen[0], chosen[1]])
        } else {
          base.location.x = chosen[0]
          base.location.y = chosen[1]
        }
        sprite.addToScene?.(clientAny.map.objectGroup, chosen[0] * 40, chosen[1] * 40, 0, base.offset ?? null)
        if (sprite.iso) sprite.iso.visible = true
        clientAny.scene?.sortGroup?.(clientAny.map.objectGroup)
      } else {
        // Compute a real A* grid path via GameMap.pathFind starting from the
        // follower's next committed tile (if mid-stride) so replanning never
        // causes a jump or atlas reload stutter.
        const planFromX = activeTween ? Math.round(activeTween.nextTileX) : Math.round(curX)
        const planFromY = activeTween ? Math.round(activeTween.nextTileY) : Math.round(curY)
        const gridPath = computeFollowerAStarPath(
          clientAny.player?.base?.location?.constructor ?? null,
          clientAny.map.pathFind?.findPath ? (s, e) => clientAny.map!.pathFind!.findPath!(s, e) : null,
          clientAny.map.isTileBlocked ? (x, y) => Boolean(clientAny.map!.isTileBlocked!(x, y)) : null,
          planFromX,
          planFromY,
          chosen[0],
          chosen[1],
        )

        if (activeTween && !activeTween.cancelled) {
          // Seamlessly splice the new A* tail onto the running walk tween!
          activeTween.spliceTail(gridPath, chosen[0], chosen[1])
        } else {
          const fullPath: Array<readonly [number, number]> =
            gridPath.length >= 2
              ? [[curX, curY], ...gridPath.slice(1)]
              : buildFollowerTilePath(
                  curX,
                  curY,
                  chosen[0],
                  chosen[1],
                  clientAny.map.isTileBlocked ? (x, y) => Boolean(clientAny.map!.isTileBlocked!(x, y)) : null,
                )
          startSmoothFollowerWalk({
            name,
            entity: ent,
            baseLocation: base.location,
            visualCur,
            sprite,
            objectGroup: clientAny.map.objectGroup,
            sortGroup: () => clientAny.scene?.sortGroup?.(clientAny.map!.objectGroup),
            path: fullPath,
            toX: chosen[0],
            toY: chosen[1],
            offset: base.offset ?? null,
          })
        }
      }
    } else {
      if (typeof base.location.set === 'function') {
        base.location.set([chosen[0], chosen[1]])
      } else {
        base.location.x = chosen[0]
        base.location.y = chosen[1]
      }
    }
    idx++
  }
}

interface SummonedSpriteHandle {
  readonly allyId: string
  readonly entity: Record<string, unknown>
  readonly baseLocation: { x: number; y: number }
  readonly visualCur: Record<string, unknown>
  readonly sprite: {
    load: (visual: unknown) => Promise<unknown>
    setData?: (ent: unknown) => void
    addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
    setPosition?: (x: number, y: number) => void
    setStage?: (stage: string) => void
    change?: (visual: unknown) => Promise<void>
    update?: (dtMs: number) => void
    destroy?: () => void
    loading?: boolean
    stage?: string
    stages?: Record<string, unknown>
    iso?: {
      visible?: boolean
      isoX?: number
      isoY?: number
      parent?: { removeChild?: (child: unknown) => void }
      destroy?: (opts?: unknown) => void
    }
  }
  mapRef: unknown
  loaded: boolean
}

const activeSummonedSprites = new WeakMap<AuthoritativeGuiBridge, Map<string, SummonedSpriteHandle>>()

export interface SummonedAllyWorldRef {
  readonly allyId: string
  readonly entity: Record<string, unknown>
  readonly baseLocation: { x: number; y: number }
  readonly visualCur: Record<string, unknown>
  readonly sprite: SummonedSpriteHandle['sprite']
}

export function getSummonedAllyWorldHandles(b: AuthoritativeGuiBridge): Map<string, SummonedAllyWorldRef> {
  const pool = activeSummonedSprites.get(b)
  const out = new Map<string, SummonedAllyWorldRef>()
  if (!pool) return out
  for (const [id, handle] of pool.entries()) {
    if (!handle.loaded) continue
    out.set(id, {
      allyId: handle.allyId,
      entity: handle.entity,
      baseLocation: handle.baseLocation,
      visualCur: handle.visualCur,
      sprite: handle.sprite,
    })
  }
  return out
}

export function playSummonedAllyAttackAnim(
  handle: SummonedAllyWorldRef,
  dir: string,
  durationMs = 360,
): void {
  const vc = handle.visualCur
  const sprite = handle.sprite
  if (!vc || typeof sprite?.change !== 'function') return
  const prevAnim = typeof vc.animation === 'string' ? vc.animation : 'Stand'
  const prevWeapon = typeof vc.weapon === 'string' ? vc.weapon : 'Unarmed'
  const species = typeof vc.name === 'string' ? vc.name : ''
  const attackWeapon = species === 'Orc' || species === 'LesserSkeleton' ? 'Axe' : 'Default'
  vc.stage = dir
  vc.weapon = attackWeapon
  vc.animation = 'Attack'
  void sprite.change({ ...vc, sprite: undefined }).catch(() => {})
  window.setTimeout(() => {
    vc.weapon = prevWeapon
    vc.animation = prevAnim === 'Attack' ? 'Stand' : prevAnim
    void sprite.change?.({ ...vc, sprite: undefined }).catch(() => {})
  }, durationMs)
}

function resolveSummonVisualSpec(ally: { readonly name: string; readonly kind: string }): {
  readonly type: 'Monster'
  readonly name: string
  readonly armor: string
  readonly shield: string
  readonly weapon: string
  readonly animation: string
} {
  const low = ally.name.toLowerCase()
  if (low.includes('orc')) {
    return { type: 'Monster', name: 'Orc', armor: 'Barbarian', shield: 'None', weapon: 'Axe', animation: 'Stand' }
  }
  if (low.includes('fire elemental')) {
    return { type: 'Monster', name: 'FireElemental', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (low.includes('earth elemental')) {
    return { type: 'Monster', name: 'EarthElemental', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (low.includes('air elemental')) {
    return { type: 'Monster', name: 'AirElemental', armor: 'Underwear', shield: 'None', weapon: 'Default', animation: 'Stand' }
  }
  if (low.includes('water elemental')) {
    return { type: 'Monster', name: 'WaterElemental', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (low.includes('zombie')) {
    return { type: 'Monster', name: 'LesserZombie', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (low.includes('undead') || low.includes('skeleton')) {
    return { type: 'Monster', name: 'LesserSkeleton', armor: 'Underwear', shield: 'None', weapon: 'Axe', animation: 'Stand' }
  }
  if (low.includes('demon') || low.includes('fiend') || ally.kind === 'demon') {
    return { type: 'Monster', name: 'GreaterDemon', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (low.includes('dreadnought') || (low.includes('automaton') && /mk\.?\s*(?:ii|2)/i.test(low))) {
    return { type: 'Monster', name: 'AutomatonMk2', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (low.includes('reaper arachnid') || ((low.includes('arachnid') || low.includes('spider')) && /mk\.?\s*(?:ii|2)/i.test(low))) {
    return { type: 'Monster', name: 'MechanicalSpiderMk2', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (low.includes('automaton') || ally.kind === 'automaton') {
    return { type: 'Monster', name: 'Automaton', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (low.includes('arachnid') || low.includes('spider') || ally.kind === 'arachnid') {
    return { type: 'Monster', name: 'MechanicalSpider', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  if (ally.kind === 'elemental') {
    return { type: 'Monster', name: 'FireElemental', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
  }
  return { type: 'Monster', name: 'Wolf', armor: 'Underwear', shield: 'None', weapon: 'Unarmed', animation: 'Stand' }
}

function disposeSummonedSprite(handle: SummonedSpriteHandle): void {
  cancelFollowerWalkTween(handle.entity)
  try {
    const iso = handle.sprite.iso
    if (iso) {
      iso.visible = false
      iso.parent?.removeChild?.(iso)
    }
    handle.sprite.destroy?.()
  } catch {
    // ignore teardown race during map transition
  }
}

export function syncSummonedAllySprites(
  b: AuthoritativeGuiBridge,
  forceSnapNear?: readonly [number, number],
): void {
  let pool = activeSummonedSprites.get(b)
  if (!pool) {
    pool = new Map()
    activeSummonedSprites.set(b, pool)
  }

  const liveAllies = b.summonedAllies.filter(a => a.hp > 0)
  const liveIds = new Set(liveAllies.map(a => a.id))
  for (const [id, handle] of [...pool.entries()]) {
    if (!liveIds.has(id)) {
      disposeSummonedSprite(handle)
      pool.delete(id)
    }
  }
  if (liveAllies.length === 0) return

  const clientAny = b.client as unknown as {
    player?: {
      base?: {
        type?: unknown
        location?: { x: number; y: number; constructor: new (xy: readonly [number, number]) => unknown }
      }
      visual?: {
        classes?: {
          current?: { sprite?: { constructor?: new (scene: unknown) => SummonedSpriteHandle['sprite'] } }
          normal?: { sprite?: { constructor?: new (scene: unknown) => SummonedSpriteHandle['sprite'] } }
        }
      }
    }
    map?: {
      objectGroup?: unknown
      isTileBlocked?: (x: number, y: number) => boolean
      pathFind?: { findPath?: (start: unknown, end: unknown) => Array<{ x: number; y: number }> | null }
    }
    scene?: { sortGroup?: (group: unknown) => void }
  }
  const pLoc =
    forceSnapNear ??
    (clientAny.player?.base?.location
      ? ([Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)] as const)
      : null)
  const SpriteCtor =
    clientAny.player?.visual?.classes?.current?.sprite?.constructor ??
    clientAny.player?.visual?.classes?.normal?.sprite?.constructor
  if (!pLoc || !clientAny.map?.objectGroup || !clientAny.scene || typeof SpriteCtor !== 'function') return

  const summonOffsets: readonly (readonly [number, number])[] = [
    [-1, 1],
    [1, -1],
    [0, 2],
    [2, 0],
    [-2, 0],
    [1, 1],
    [0, -2],
  ]

  let idx = 0
  for (const ally of liveAllies) {
    let handle = pool.get(ally.id)
    if (!handle) {
      let spawnTile: readonly [number, number] = [pLoc[0] - 1, pLoc[1] + 1]
      for (let k = 0; k < summonOffsets.length; k++) {
        const [dx, dy] = summonOffsets[(idx + k) % summonOffsets.length]!
        const cx = pLoc[0] + dx
        const cy = pLoc[1] + dy
        if (!clientAny.map.isTileBlocked || !clientAny.map.isTileBlocked(cx, cy)) {
          spawnTile = [cx, cy]
          break
        }
      }
      const spec = resolveSummonVisualSpec(ally)
      const baseLocation = { x: spawnTile[0], y: spawnTile[1] }
      const sprite = new SpriteCtor(clientAny.scene)
      const visualDescriptor: Record<string, unknown> = {
        ...spec,
        stage: 'SouthEast',
      }
      const visualCur: Record<string, unknown> = {
        ...visualDescriptor,
        sprite,
      }
      const entity: Record<string, unknown> = {
        id: ally.id,
        sourcePath: ally.id,
        map: clientAny.map,
        base: {
          type: clientAny.player?.base?.type ?? { key: 'Npc' },
          name: ally.name,
          location: baseLocation,
          flags: new Set<string>(),
        },
        visual: { classes: { current: visualCur, normal: visualCur } },
        __clientFollowerControlled: true,
        __summonedAlly: true,
      }
      sprite.setData?.(entity)
      handle = {
        allyId: ally.id,
        entity,
        baseLocation,
        visualCur,
        sprite,
        mapRef: clientAny.map,
        loaded: false,
      }
      pool.set(ally.id, handle)
      const capturedHandle = handle
      const capturedMap = clientAny.map
      void sprite
        .load(visualDescriptor)
        .then(() => {
          if (b.disposed || pool?.get(ally.id) !== capturedHandle) {
            disposeSummonedSprite(capturedHandle)
            return
          }
          capturedHandle.loaded = true
          if (capturedMap.objectGroup) {
            capturedHandle.sprite.addToScene?.(
              capturedMap.objectGroup,
              capturedHandle.baseLocation.x * 40,
              capturedHandle.baseLocation.y * 40,
              0,
              null,
            )
            if (capturedHandle.sprite.iso) capturedHandle.sprite.iso.visible = true
            clientAny.scene?.sortGroup?.(capturedMap.objectGroup)
          }
        })
        .catch(err => {
          console.warn('[summon-sprite] failed to load summon sprite:', ally.name, err)
        })
      idx++
      continue
    }

    if (!handle.loaded) {
      idx++
      continue
    }
    if (ally.order === 'wait') {
      idx++
      continue
    }

    const activeTween = activeFollowerWalkTweens.get(handle.entity)
    const isoReady =
      typeof handle.sprite.iso?.isoX === 'number' &&
      typeof handle.sprite.iso?.isoY === 'number' &&
      Number.isFinite(handle.sprite.iso.isoX) &&
      Number.isFinite(handle.sprite.iso.isoY) &&
      (handle.sprite.iso.isoX !== 0 || handle.sprite.iso.isoY !== 0)
    const curX = activeTween ? activeTween.curX : isoReady ? handle.sprite.iso!.isoX! / 40 : Math.round(handle.baseLocation.x)
    const curY = activeTween ? activeTween.curY : isoReady ? handle.sprite.iso!.isoY! / 40 : Math.round(handle.baseLocation.y)
    const sameMap = handle.mapRef === clientAny.map
    if (!forceSnapNear && sameMap && activeTween && Math.hypot(activeTween.toX - pLoc[0], activeTween.toY - pLoc[1]) <= 2.6) {
      idx++
      continue
    }
    const dist = Math.hypot(curX - pLoc[0], curY - pLoc[1])
    if (!forceSnapNear && sameMap && !activeTween && dist <= 2.6) {
      idx++
      continue
    }

    handle.mapRef = clientAny.map
    handle.entity.map = clientAny.map
    let chosen: readonly [number, number] = [pLoc[0] - 1, pLoc[1] + 1]
    for (let k = 0; k < summonOffsets.length; k++) {
      const [dx, dy] = summonOffsets[(idx + k) % summonOffsets.length]!
      const cx = pLoc[0] + dx
      const cy = pLoc[1] + dy
      if (!clientAny.map.isTileBlocked || !clientAny.map.isTileBlocked(cx, cy)) {
        chosen = [cx, cy]
        break
      }
    }

    const shouldSnap = Boolean(forceSnapNear) || !sameMap || dist > 26 || typeof requestAnimationFrame !== 'function'
    if (shouldSnap) {
      cancelFollowerWalkTween(handle.entity)
      handle.baseLocation.x = chosen[0]
      handle.baseLocation.y = chosen[1]
      handle.sprite.addToScene?.(clientAny.map.objectGroup, chosen[0] * 40, chosen[1] * 40, 0, null)
      if (handle.sprite.iso) handle.sprite.iso.visible = true
      clientAny.scene?.sortGroup?.(clientAny.map.objectGroup)
    } else {
      const planFromX = activeTween ? Math.round(activeTween.nextTileX) : Math.round(curX)
      const planFromY = activeTween ? Math.round(activeTween.nextTileY) : Math.round(curY)
      const gridPath = computeFollowerAStarPath(
        clientAny.player?.base?.location?.constructor ?? null,
        clientAny.map.pathFind?.findPath ? (s, e) => clientAny.map!.pathFind!.findPath!(s, e) : null,
        clientAny.map.isTileBlocked ? (x, y) => Boolean(clientAny.map!.isTileBlocked!(x, y)) : null,
        planFromX,
        planFromY,
        chosen[0],
        chosen[1],
      )
      if (activeTween && !activeTween.cancelled) {
        activeTween.spliceTail(gridPath, chosen[0], chosen[1])
      } else {
        const fullPath: Array<readonly [number, number]> =
          gridPath.length >= 2
            ? [[curX, curY], ...gridPath.slice(1)]
            : buildFollowerTilePath(
                curX,
                curY,
                chosen[0],
                chosen[1],
                clientAny.map.isTileBlocked ? (x, y) => Boolean(clientAny.map!.isTileBlocked!(x, y)) : null,
              )
        startSmoothFollowerWalk({
          name: ally.name,
          entity: handle.entity,
          baseLocation: handle.baseLocation,
          visualCur: handle.visualCur as { animation?: string; stage?: string },
          sprite: handle.sprite,
          objectGroup: clientAny.map.objectGroup,
          sortGroup: () => clientAny.scene?.sortGroup?.(clientAny.map!.objectGroup),
          path: fullPath,
          toX: chosen[0],
          toY: chosen[1],
          offset: null,
        })
      }
    }
    idx++
  }
}

export interface FollowerMotionSample {
  readonly t: number
  readonly name: string
  readonly x: number
  readonly y: number
  readonly anim: string
  readonly dir: string
}

function recordFollowerMotionSample(sample: FollowerMotionSample): void {
  if (typeof globalThis === 'undefined') return
  const g = globalThis as { __oaFollowerMotionLog?: FollowerMotionSample[] }
  if (!g.__oaFollowerMotionLog) g.__oaFollowerMotionLog = []
  g.__oaFollowerMotionLog.push(sample)
  if (g.__oaFollowerMotionLog.length > 600) {
    g.__oaFollowerMotionLog.splice(0, g.__oaFollowerMotionLog.length - 600)
  }
}

function computeFollowerAStarPath(
  LocCtor: (new (xy: readonly [number, number]) => unknown) | null,
  findPath: ((start: unknown, end: unknown) => Array<{ x: number; y: number }> | null) | null,
  isTileBlocked: ((x: number, y: number) => boolean) | null,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): Array<readonly [number, number]> {
  if (LocCtor && findPath) {
    try {
      const rawPath = findPath(new LocCtor([startX, startY]), new LocCtor([endX, endY]))
      if (Array.isArray(rawPath) && rawPath.length >= 2) {
        return rawPath.map(pt => [pt.x, pt.y] as const)
      }
    } catch {
      /* fall through to bounded 1-tile grid stepper */
    }
  }
  return buildFollowerTilePath(startX, startY, endX, endY, isTileBlocked)
}

interface FollowerWalkTween {
  rafId: number | null
  curX: number
  curY: number
  nextTileX: number
  nextTileY: number
  toX: number
  toY: number
  cancelled: boolean
  spliceTail: (newTail: readonly (readonly [number, number])[], nextToX: number, nextToY: number) => void
}

const activeFollowerWalkTweens = new WeakMap<object, FollowerWalkTween>()
const followerPursuitTimers = new WeakMap<AuthoritativeGuiBridge, number>()

interface NpcWaypointPatrolState {
  index: number
  waitUntilMs: number
}

const npcWaypointPatrolStates = new WeakMap<object, NpcWaypointPatrolState>()

export function startFollowerPursuitLoop(b: AuthoritativeGuiBridge): void {
  if (typeof window === 'undefined' || followerPursuitTimers.has(b)) return
  let hostileTick = 0
  const timer = window.setInterval(() => {
    if (b.disposed) {
      stopFollowerPursuitLoop(b)
      return
    }
    if (b.recruitedNpcNames.size > 0) {
      syncFollowerPositions(b)
    }
    const tick = hostileTick++
    if ((tick & 1) === 0) {
      syncHostileNpcPursuit(b)
    }
    if (tick % 3 === 0) {
      syncNpcWaypointPatrols(b)
    }
  }, 160)
  followerPursuitTimers.set(b, timer)
}

function readNpcWaypointCoords(npcComp: unknown): Array<readonly [number, number]> {
  if (!npcComp || typeof npcComp !== 'object') return []
  const raw = (npcComp as { waypoints?: unknown }).waypoints
  let list: unknown = raw
  if (raw && typeof raw === 'object' && typeof (raw as { toPlainObject?: () => unknown }).toPlainObject === 'function') {
    list = (raw as { toPlainObject: () => unknown }).toPlainObject()
  } else if (raw && typeof raw === 'object' && Array.isArray((raw as { waypoints?: unknown[] }).waypoints)) {
    list = (raw as { waypoints: unknown[] }).waypoints
  }
  if (!Array.isArray(list) || list.length === 0) return []
  const out: Array<readonly [number, number]> = []
  for (const item of list) {
    if (Array.isArray(item) && item.length >= 2 && Number.isFinite(item[0]) && Number.isFinite(item[1])) {
      out.push([Math.round(item[0] as number), Math.round(item[1] as number)])
    } else if (item && typeof item === 'object') {
      const pt = item as { x?: unknown; y?: unknown }
      if (typeof pt.x === 'number' && typeof pt.y === 'number' && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
        out.push([Math.round(pt.x), Math.round(pt.y)])
      }
    }
  }
  return out
}

export function syncNpcWaypointPatrols(b: AuthoritativeGuiBridge): void {
  const activeDlgNpcId =
    b.latestConversation?.status === 'ready'
      ? (b.latestConversation as { npcId?: string; targetId?: string }).npcId ??
        (b.latestConversation as { npcId?: string; targetId?: string }).targetId ??
        null
      : null
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number; constructor?: new (xy: readonly [number, number]) => unknown } } }
    map?: {
      objectGroup?: unknown
      isTileBlocked?: (x: number, y: number) => boolean
      pathFind?: { findPath?: (s: unknown, e: unknown) => Array<{ x: number; y: number }> | null }
      getActiveSectors?: () => ReadonlyArray<{ entities?: Map<string, unknown> }>
      entities?: Array<Record<string, unknown>>
      objects?: Array<Record<string, unknown>>
    }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    scene?: { sortGroup?: (group: unknown) => void }
  }
  const pLocObj = clientAny.player?.base?.location
  const map = clientAny.map
  if (!pLocObj || !map?.objectGroup) return
  const px = Math.round(pLocObj.x)
  const py = Math.round(pLocObj.y)
  const clockHour =
    (b.controller.viewModel.snapshot as { worldClock?: { hour?: number } } | null)?.worldClock?.hour ?? 10
  const isNight = clockHour < 6 || clockHour >= 21
  const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
  const now = performance.now()

  const activeSectors = map.getActiveSectors?.() ?? []
  const entityGroups: Iterable<unknown>[] =
    activeSectors.length > 0 && activeSectors.some(s => (s?.entities?.size ?? 0) > 0)
      ? activeSectors.filter(s => s?.entities).map(s => s.entities!.values())
      : clientAny.world?.entityManager?.entities
        ? [clientAny.world.entityManager.entities.values()]
        : [(map.entities ?? map.objects ?? []) as unknown[]]

  let startedThisTick = 0
  for (const group of entityGroups) {
    for (const rawEnt of group) {
      if (startedThisTick >= 4) return
      if (!rawEnt || typeof rawEnt !== 'object' || rawEnt === clientAny.player) continue
      const ent = rawEnt as Record<string, unknown>
      if (followers.has(ent) || ent.scriptOff === true) continue
      if (activeDlgNpcId && (ent.sourcePath === activeDlgNpcId || ent.id === activeDlgNpcId)) continue
      if (activeFollowerWalkTweens.has(ent)) continue

      const base = ent.base as
        | {
            type?: string
            location?: { x: number; y: number; set?: (v: [number, number]) => void }
            offset?: unknown
            health?: { damage?: number }
            flags?: { has?: (f: string) => boolean }
          }
        | undefined
      if (!base || base.type !== 'Npc' || !base.location) continue
      if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed') || (base.health?.damage ?? 0) >= 1000) continue

      const critter = ent.critter as { deathTime?: number } | undefined
      if ((critter?.deathTime ?? 0) > 0) continue

      const npcComp = ent.npc as
        | {
            waypoints?: unknown
            waypointCurrent?: number
            waypointDelay?: number
            flags?: { has?: (f: string) => boolean }
          }
        | undefined
      if (!npcComp) continue
      const waypoints = readNpcWaypointCoords(npcComp)
      if (waypoints.length < 2) continue

      const hasDay = npcComp.flags?.has?.('WaypointsDay') === true
      const hasNight = npcComp.flags?.has?.('WaypointsNight') === true
      if (isNight) {
        if (!hasNight && hasDay) continue
      } else {
        if (!hasDay && hasNight) continue
      }

      const visualCur = (
        ent.visual as
          | {
              classes?: {
                current?: {
                  animation?: string
                  stage?: string
                  sprite?: {
                    addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
                    setPosition?: (x: number, y: number) => void
                    setStage?: (stage: string) => void
                    change?: (visual: unknown) => Promise<void>
                    update?: (dtMs: number) => void
                    loading?: boolean
                    stage?: string
                    stages?: Record<string, unknown>
                    iso?: { visible?: boolean; isoX?: number; isoY?: number }
                  }
                }
              }
            }
          | undefined
      )?.classes?.current
      const sprite = visualCur?.sprite
      if (!sprite || !visualCur || visualCur.animation === 'Death' || visualCur.animation === 'FallDown') continue

      const isoReady =
        typeof sprite.iso?.isoX === 'number' &&
        typeof sprite.iso?.isoY === 'number' &&
        Number.isFinite(sprite.iso.isoX) &&
        Number.isFinite(sprite.iso.isoY) &&
        (sprite.iso.isoX !== 0 || sprite.iso.isoY !== 0)
      const curX = isoReady ? sprite.iso!.isoX! / 40 : Math.round(base.location.x)
      const curY = isoReady ? sprite.iso!.isoY! / 40 : Math.round(base.location.y)
      if (Math.hypot(curX - px, curY - py) > 42) continue

      let patrol = npcWaypointPatrolStates.get(ent)
      if (!patrol) {
        const initIdx =
          typeof npcComp.waypointCurrent === 'number' &&
          Number.isInteger(npcComp.waypointCurrent) &&
          npcComp.waypointCurrent >= 0 &&
          npcComp.waypointCurrent < waypoints.length
            ? npcComp.waypointCurrent
            : 0
        patrol = { index: initIdx, waitUntilMs: 0 }
        npcWaypointPatrolStates.set(ent, patrol)
      }
      if (now < patrol.waitUntilMs) continue

      let target = waypoints[patrol.index % waypoints.length]!
      if (Math.hypot(curX - target[0], curY - target[1]) <= 2.2) {
        patrol.index = (patrol.index + 1) % waypoints.length
        const delayMs =
          typeof npcComp.waypointDelay === 'number' && npcComp.waypointDelay > 0
            ? Math.min(8000, npcComp.waypointDelay)
            : npcComp.flags?.has?.('WaypointDelay')
              ? 1800
              : 500
        patrol.waitUntilMs = now + delayMs
        continue
      }

      // If the exact waypoint tile is blocked, resolve a nearby unblocked tile within radius 2.
      let goalX = target[0]
      let goalY = target[1]
      if (map.isTileBlocked?.(goalX, goalY)) {
        let foundGoal = false
        for (let r = 1; r <= 2 && !foundGoal; r++) {
          for (let dy = -r; dy <= r && !foundGoal; dy++) {
            for (let dx = -r; dx <= r && !foundGoal; dx++) {
              if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue
              if (!map.isTileBlocked(target[0] + dx, target[1] + dy)) {
                goalX = target[0] + dx
                goalY = target[1] + dy
                foundGoal = true
              }
            }
          }
        }
        if (!foundGoal) {
          patrol.index = (patrol.index + 1) % waypoints.length
          patrol.waitUntilMs = now + 1000
          continue
        }
      }

      const gridPath = computeFollowerAStarPath(
        clientAny.player?.base?.location?.constructor ?? null,
        map.pathFind?.findPath ? (s, e) => map.pathFind!.findPath!(s, e) : null,
        map.isTileBlocked ? (x, y) => Boolean(map.isTileBlocked!(x, y)) : null,
        Math.round(curX),
        Math.round(curY),
        goalX,
        goalY,
      )
      const fullPath: Array<readonly [number, number]> =
        gridPath.length >= 2
          ? [[curX, curY], ...gridPath.slice(1)]
          : buildFollowerTilePath(
              curX,
              curY,
              goalX,
              goalY,
              map.isTileBlocked ? (x, y) => Boolean(map.isTileBlocked!(x, y)) : null,
            )
      if (fullPath.length < 2) {
        patrol.index = (patrol.index + 1) % waypoints.length
        patrol.waitUntilMs = now + 1200
        continue
      }
      ;(ent as Record<string, unknown>).__clientFollowerControlled = true
      startSmoothFollowerWalk({
        name: resolveEntityDisplayName(b, ent),
        entity: ent,
        baseLocation: base.location,
        visualCur,
        sprite,
        objectGroup: map.objectGroup,
        sortGroup: () => clientAny.scene?.sortGroup?.(map.objectGroup),
        path: fullPath,
        toX: goalX,
        toY: goalY,
        offset: base.offset ?? null,
        forceWalk: true,
      })
      startedThisTick++
    }
  }
}

export function syncHostileNpcPursuit(b: AuthoritativeGuiBridge): void {
  const vm = b.controller.viewModel
  if (vm.prowling) return
  if (b.latestConversation?.status === 'ready') return
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number; constructor?: new (xy: readonly [number, number]) => unknown } } }
    map?: {
      objectGroup?: unknown
      isTileBlocked?: (x: number, y: number) => boolean
      pathFind?: { findPath?: (s: unknown, e: unknown) => Array<{ x: number; y: number }> | null }
      entities?: Array<Record<string, unknown>>
      objects?: Array<Record<string, unknown>>
    }
    scene?: { sortGroup?: (group: unknown) => void }
  }
  const pLocObj = clientAny.player?.base?.location
  if (!pLocObj || !clientAny.map?.objectGroup) return
  const pLoc: readonly [number, number] = [Math.round(pLocObj.x), Math.round(pLocObj.y)]
  const snap = vm.snapshot as {
    npcs?: Array<{ id: string; name?: string; alive?: boolean; hostile?: boolean }>
  } | null
  const hostileIds = new Set(
    (snap?.npcs ?? []).filter(n => n.alive !== false && n.hostile === true).map(n => n.id),
  )
  if (hostileIds.size === 0) return

  const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
  const mapEntities = (clientAny.map.entities ?? clientAny.map.objects ?? []) as Array<Record<string, unknown>>
  const engageOffsets: readonly (readonly [number, number])[] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]

  let chased = 0
  for (const ent of mapEntities) {
    if (chased >= 4) break
    if (followers.has(ent)) continue
    const sp = typeof ent.sourcePath === 'string' ? ent.sourcePath : typeof ent.id === 'string' ? ent.id : ''
    if (!sp || !hostileIds.has(sp)) continue
    const base = ent.base as
      | { location?: { x: number; y: number; set?: (xy: [number, number]) => void }; offset?: unknown }
      | undefined
    if (!base?.location) continue
    const visualCur = (
      ent.visual as
        | {
            classes?: {
              current?: {
                animation?: string
                stage?: string
                sprite?: {
                  addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
                  setPosition?: (x: number, y: number) => void
                  setStage?: (stage: string) => void
                  change?: (visual: unknown) => Promise<void>
                  update?: (dtMs: number) => void
                  loading?: boolean
                  stage?: string
                  stages?: Record<string, unknown>
                  iso?: { visible?: boolean; isoX?: number; isoY?: number }
                }
              }
            }
          }
        | undefined
    )?.classes?.current
    const sprite = visualCur?.sprite
    if (!sprite) continue
    const activeTween = activeFollowerWalkTweens.get(ent)
    const isoReady =
      typeof sprite.iso?.isoX === 'number' &&
      typeof sprite.iso?.isoY === 'number' &&
      (sprite.iso.isoX !== 0 || sprite.iso.isoY !== 0)
    const curX = activeTween ? activeTween.curX : isoReady ? sprite.iso!.isoX! / 40 : Math.round(base.location.x)
    const curY = activeTween ? activeTween.curY : isoReady ? sprite.iso!.isoY! / 40 : Math.round(base.location.y)
    const dist = Math.hypot(curX - pLoc[0], curY - pLoc[1])
    if (dist <= 1.8 || dist > 10.5) continue
    if (activeTween && Math.hypot(activeTween.toX - pLoc[0], activeTween.toY - pLoc[1]) <= 1.8) {
      chased++
      continue
    }
    let chosen: readonly [number, number] | null = null
    for (const [dx, dy] of engageOffsets) {
      const cx = pLoc[0] + dx
      const cy = pLoc[1] + dy
      if (!clientAny.map.isTileBlocked || !clientAny.map.isTileBlocked(cx, cy)) {
        chosen = [cx, cy]
        break
      }
    }
    if (!chosen) continue
    ;(ent as Record<string, unknown>).__clientFollowerControlled = true
    const planFromX = activeTween ? Math.round(activeTween.nextTileX) : Math.round(curX)
    const planFromY = activeTween ? Math.round(activeTween.nextTileY) : Math.round(curY)
    const gridPath = computeFollowerAStarPath(
      clientAny.player?.base?.location?.constructor ?? null,
      clientAny.map.pathFind?.findPath ? (s, e) => clientAny.map!.pathFind!.findPath!(s, e) : null,
      clientAny.map.isTileBlocked ? (x, y) => Boolean(clientAny.map!.isTileBlocked!(x, y)) : null,
      planFromX,
      planFromY,
      chosen[0],
      chosen[1],
    )
    if (activeTween && !activeTween.cancelled) {
      activeTween.spliceTail(gridPath, chosen[0], chosen[1])
    } else {
      const fullPath: Array<readonly [number, number]> =
        gridPath.length >= 2
          ? [[curX, curY], ...gridPath.slice(1)]
          : buildFollowerTilePath(
              curX,
              curY,
              chosen[0],
              chosen[1],
              clientAny.map.isTileBlocked ? (x, y) => Boolean(clientAny.map!.isTileBlocked!(x, y)) : null,
            )
      startSmoothFollowerWalk({
        name: resolveEntityDisplayName(b, ent),
        entity: ent,
        baseLocation: base.location,
        visualCur,
        sprite,
        objectGroup: clientAny.map.objectGroup,
        sortGroup: () => clientAny.scene?.sortGroup?.(clientAny.map!.objectGroup),
        path: fullPath,
        toX: chosen[0],
        toY: chosen[1],
        offset: base.offset ?? null,
        forceRun: true,
      })
    }
    chased++
  }
}

export function stopFollowerPursuitLoop(b: AuthoritativeGuiBridge): void {
  const timer = followerPursuitTimers.get(b)
  if (timer !== undefined && typeof window !== 'undefined') {
    window.clearInterval(timer)
  }
  followerPursuitTimers.delete(b)
}

function cancelFollowerWalkTween(entity: object): void {
  const prev = activeFollowerWalkTweens.get(entity)
  if (prev) {
    prev.cancelled = true
    if (prev.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(prev.rafId)
    }
    activeFollowerWalkTweens.delete(entity)
  }
}

export function compassDirectionForDelta(dx: number, dy: number): string {
  // Arcanum isometric tile axes: +X is SouthEast, +Y is SouthWest.
  // Screen-space projection: sx = dx - dy, sy = dx + dy.
  const sx = dx - dy
  const sy = dx + dy
  const angle = Math.atan2(sy, sx) * (180 / Math.PI)
  if (angle >= -22.5 && angle < 22.5) return 'East'
  if (angle >= 22.5 && angle < 67.5) return 'SouthEast'
  if (angle >= 67.5 && angle < 112.5) return 'South'
  if (angle >= 112.5 && angle < 157.5) return 'SouthWest'
  if (angle >= 157.5 || angle < -157.5) return 'West'
  if (angle >= -157.5 && angle < -112.5) return 'NorthWest'
  if (angle >= -112.5 && angle < -67.5) return 'North'
  return 'NorthEast'
}

function buildFollowerTilePath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  isTileBlocked: ((x: number, y: number) => boolean) | null,
): Array<readonly [number, number]> {
  const path: Array<readonly [number, number]> = [[fromX, fromY]]
  let cx = Math.round(fromX)
  let cy = Math.round(fromY)
  const tx = Math.round(toX)
  const ty = Math.round(toY)
  for (let step = 0; step < 32 && (cx !== tx || cy !== ty); step++) {
    const sx = Math.sign(tx - cx)
    const sy = Math.sign(ty - cy)
    const candidates: Array<readonly [number, number]> = [
      [cx + sx, cy + sy],
      ...(sx !== 0 ? ([[cx + sx, cy]] as const) : []),
      ...(sy !== 0 ? ([[cx, cy + sy]] as const) : []),
    ]
    let next: readonly [number, number] | undefined
    if (isTileBlocked) {
      next = candidates.find(([nx, ny]) => (nx === tx && ny === ty) || !isTileBlocked(nx, ny))
    } else {
      next = candidates[0]
    }
    if (!next) break
    cx = next[0]
    cy = next[1]
    path.push([cx, cy])
  }
  return path
}

function inferDefaultSpeciesDexterity(speciesOrName: string): number {
  const s = speciesOrName.toLowerCase()
  if (s.includes('zombie') || s.includes('mummy') || s.includes('golem') || s.includes('earth elemental')) return 5
  if (s.includes('cow') || s.includes('pig') || s.includes('sheep')) return 7
  if (s.includes('wolf') || s.includes('cougar') || s.includes('tiger') || s.includes('spider')) return 14
  if (s.includes('air elemental') || s.includes('fire elemental') || s.includes('demon')) return 15
  if (s.includes('automaton')) return 10
  if (s.includes('halfogre') || s.includes('half-ogre') || s.includes('ogre') || s.includes('giant')) return 9
  return 9
}

export function resolveNpcEntityLocomotionMetrics(
  entity: unknown,
  visualCur: { readonly type?: unknown; readonly name?: unknown; readonly race?: unknown } | null | undefined,
  sprite: unknown,
  runRequested: boolean,
  opts?: { readonly slowed?: boolean; readonly crippledLegs?: boolean; readonly fallbackName?: string },
): RuntimeLocomotionMetrics {
  const entRec = entity && typeof entity === 'object' ? (entity as Record<string, unknown>) : null
  const critter = entRec?.critter as
    | {
        race?: string
        flags?: { has?: (flag: string) => boolean }
        stats?: { dexterity?: number; strength?: number; speed?: number }
      }
    | undefined
  const artType = typeof visualCur?.type === 'string' ? visualCur.type : 'Critter'
  const speciesOrRace =
    (typeof visualCur?.name === 'string' && visualCur.name) ||
    (typeof visualCur?.race === 'string' && visualCur.race) ||
    (typeof critter?.race === 'string' && critter.race) ||
    opts?.fallbackName ||
    'Human'
  const protoDex = critter?.stats?.dexterity
  const dexterity =
    typeof protoDex === 'number' && Number.isFinite(protoDex) && protoDex >= 1
      ? protoDex
      : inferDefaultSpeciesDexterity(speciesOrRace)
  const protoStr = critter?.stats?.strength
  const strength = typeof protoStr === 'number' && Number.isFinite(protoStr) && protoStr >= 1 ? protoStr : 8
  const explicitSpeedBonus =
    typeof critter?.stats?.speed === 'number' && Number.isFinite(critter.stats.speed) ? critter.stats.speed : 0
  const crippledLegs = Boolean(opts?.crippledLegs || critter?.flags?.has?.('CrippledLegs'))
  const measuredClip = measureLoadedSpriteClipStride(sprite as Parameters<typeof measureLoadedSpriteClipStride>[0])
  return computeRuntimeLocomotionMetrics({
    dexterity,
    strength,
    explicitSpeedBonus,
    raceOrSpecies: speciesOrRace,
    artType,
    runRequested,
    crippledLegs,
    slowed: opts?.slowed,
    measuredClip,
  })
}

function startSmoothFollowerWalk(opts: {
  readonly name: string
  readonly entity: object
  readonly baseLocation: { x: number; y: number; set?: (xy: [number, number]) => void }
  readonly visualCur: { animation?: string; stage?: string; type?: string; name?: string; race?: string }
  readonly sprite: {
    addToScene?: (target: unknown, x: number, y: number, z: number, offset: unknown) => void
    setPosition?: (x: number, y: number) => void
    setStage?: (stage: string) => void
    change?: (visual: unknown) => Promise<void>
    update?: (dtMs: number, speed?: number) => void
    loading?: boolean
    stage?: string
    stages?: Record<string, unknown>
    frameRate?: number
    spritesheet?: unknown
    iso?: { visible?: boolean; isoX?: number; isoY?: number }
  }
  readonly objectGroup: unknown
  readonly sortGroup: () => void
  readonly path: readonly (readonly [number, number])[]
  readonly toX: number
  readonly toY: number
  readonly offset: unknown
  readonly forceRun?: boolean
  readonly forceWalk?: boolean
}): void {
  cancelFollowerWalkTween(opts.entity)
  if (opts.path.length < 2) return

  let path: Array<readonly [number, number]> = [...opts.path]
  let segIdx = 0
  let segElapsed = 0
  let waitLoadMs = 0

  const dirForSeg = (idx: number, fallback: string): string => {
    const from = path[idx]
    const to = path[idx + 1]
    if (!from || !to) return fallback
    const dx = to[0] - from[0]
    const dy = to[1] - from[1]
    if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return fallback
    return compassDirectionForDelta(dx, dy)
  }

  // Original Arcanum (OriginalFollowerPolicy.ts): followers Run when beyond nearRange + 2
  // (> 4 tiles in normal follow) and Walk when closer to the leader.
  const initialRemaining = Math.hypot(opts.toX - path[0]![0], opts.toY - path[0]![1])
  let curAnim: 'Walk' | 'Run' = opts.forceWalk ? 'Walk' : opts.forceRun || initialRemaining > 4 ? 'Run' : 'Walk'
  let atlasReady = opts.visualCur.animation === curAnim && !opts.sprite.loading
  let curDir = dirForSeg(0, opts.visualCur.stage ?? 'South')

  const tween: FollowerWalkTween = {
    rafId: null,
    curX: path[0]![0],
    curY: path[0]![1],
    nextTileX: path[1]![0],
    nextTileY: path[1]![1],
    toX: opts.toX,
    toY: opts.toY,
    cancelled: false,
    spliceTail(newTail, nextToX, nextToY) {
      tween.toX = nextToX
      tween.toY = nextToY
      if (newTail.length < 2) return
      // Keep the current in-flight segment [path[segIdx], path[segIdx + 1]] untouched
      // and replace only everything AFTER path[segIdx + 1] with the freshly planned A* tail.
      const head = path.slice(0, segIdx + 2)
      path = [...head, ...newTail.slice(1)]
    },
  }
  activeFollowerWalkTweens.set(opts.entity, tween)

  const requestAnimChange = (anim: 'Walk' | 'Run', dir: string): void => {
    curAnim = anim
    curDir = dir
    opts.visualCur.animation = anim
    opts.visualCur.stage = dir
    atlasReady = false
    waitLoadMs = 0
    if (typeof opts.sprite.change === 'function') {
      void opts.sprite
        .change(opts.visualCur)
        .then(() => {
          atlasReady = true
        })
        .catch(() => {
          atlasReady = true
        })
    } else {
      atlasReady = true
    }
  }

  if (opts.visualCur.animation !== curAnim || opts.visualCur.stage !== curDir) {
    requestAnimChange(curAnim, curDir)
  } else {
    atlasReady = true
  }
  if (opts.sprite.iso) opts.sprite.iso.visible = true

  let lastTs = performance.now()
  const tick = (now: number) => {
    if (tween.cancelled) return
    // Cap dt to 50ms per frame so a single slow frame can never skip multiple tiles.
    const dt = Math.min(50, Math.max(0, now - lastTs))
    lastTs = now

    if ((!atlasReady || opts.sprite.loading) && waitLoadMs < 500) {
      waitLoadMs += dt
      if (typeof opts.sprite.setPosition === 'function') {
        opts.sprite.setPosition(tween.curX * 40, tween.curY * 40)
      }
      tween.rafId = requestAnimationFrame(tick)
      return
    }

    // Authentic Arcanum.exe 1.0.7.4 (0x437990 + 0x42E9B0) per-critter/species locomotion velocity:
    // derived from each NPC prototype's Dexterity/Speed, race/species clip stride, and Walk vs Run gait.
    const loco = resolveNpcEntityLocomotionMetrics(opts.entity, opts.visualCur, opts.sprite, curAnim === 'Run', {
      fallbackName: opts.name,
    })
    const msPerTile = loco.msPerEuclideanTile
    const p0 = path[segIdx]!
    const p1 = path[segIdx + 1]!
    const segDist = Math.max(0.25, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]))
    const segDurationMs = Math.round(segDist * msPerTile)
    segElapsed += dt

    // Advance at most 1 segment per animation frame for guaranteed tile-by-tile visuals.
    if (segElapsed >= segDurationMs && segIdx + 1 < path.length - 1) {
      segElapsed = Math.min(segElapsed - segDurationMs, segDurationMs * 0.5)
      segIdx++
      const entered = path[segIdx]!
      if (typeof opts.baseLocation.set === 'function') {
        opts.baseLocation.set([Math.round(entered[0]), Math.round(entered[1])])
      } else {
        opts.baseLocation.x = Math.round(entered[0])
        opts.baseLocation.y = Math.round(entered[1])
      }
      // Hysteresis between Walk and Run based on remaining distance to target.
      if (!opts.forceRun && !opts.forceWalk) {
        const remTiles = Math.hypot(tween.toX - entered[0], tween.toY - entered[1])
        const desiredAnim: 'Walk' | 'Run' =
          curAnim === 'Walk' ? (remTiles > 4.5 ? 'Run' : 'Walk') : remTiles <= 2.5 ? 'Walk' : 'Run'
        if (desiredAnim !== curAnim) {
          const turnDir = dirForSeg(segIdx, curDir)
          requestAnimChange(desiredAnim, turnDir)
        }
      }
    }

    // Lock sprite direction to the exact current step vector on every frame so turns
    // and spliced tails are never skipped or stuck on a stale orientation.
    const desiredDir = dirForSeg(segIdx, curDir)
    if (desiredDir !== curDir || opts.visualCur.stage !== desiredDir || opts.sprite.stage !== desiredDir) {
      curDir = desiredDir
      opts.visualCur.stage = desiredDir
      if (!opts.sprite.loading) {
        if (typeof opts.sprite.setStage === 'function' && opts.sprite.stages?.[desiredDir]) {
          // Switch directional stage in-place without reloading the Walk/Run atlas or resetting frame 0.
          opts.sprite.setStage(desiredDir)
        } else if (typeof opts.sprite.change === 'function') {
          void opts.sprite.change(opts.visualCur).catch(() => {})
        }
      }
    }

    const a = path[segIdx]!
    const b = path[segIdx + 1]!
    tween.nextTileX = b[0]
    tween.nextTileY = b[1]
    const finalSegDist = Math.max(0.25, Math.hypot(b[0] - a[0], b[1] - a[1]))
    const finalSegDurationMs = Math.round(finalSegDist * msPerTile)
    const t = Math.min(1, segElapsed / Math.max(1, finalSegDurationMs))
    const cx = a[0] + (b[0] - a[0]) * t
    const cy = a[1] + (b[1] - a[1]) * t
    tween.curX = cx
    tween.curY = cy
    if (typeof opts.sprite.setPosition === 'function') {
      opts.sprite.setPosition(cx * 40, cy * 40)
    } else {
      opts.sprite.addToScene?.(opts.objectGroup, cx * 40, cy * 40, 0, opts.offset)
    }
    if (!opts.sprite.loading) {
      opts.sprite.update?.(dt, loco.spriteSpeedMultiplier)
    }
    opts.sortGroup()
    const renderedX = typeof opts.sprite.iso?.isoX === 'number' ? opts.sprite.iso.isoX / 40 : cx
    const renderedY = typeof opts.sprite.iso?.isoY === 'number' ? opts.sprite.iso.isoY / 40 : cy
    recordFollowerMotionSample({
      t: Math.round(now),
      name: opts.name,
      x: Number(renderedX.toFixed(3)),
      y: Number(renderedY.toFixed(3)),
      anim: opts.visualCur.animation ?? curAnim,
      dir: opts.sprite.stage ?? curDir,
    })
    if (segIdx + 1 < path.length - 1 || t < 1) {
      tween.rafId = requestAnimationFrame(tick)
    } else {
      activeFollowerWalkTweens.delete(opts.entity)
      const last = path[path.length - 1]!
      if (typeof opts.baseLocation.set === 'function') {
        opts.baseLocation.set([Math.round(last[0]), Math.round(last[1])])
      } else {
        opts.baseLocation.x = Math.round(last[0])
        opts.baseLocation.y = Math.round(last[1])
      }
      opts.visualCur.animation = 'Stand'
      opts.visualCur.stage = curDir
      recordFollowerMotionSample({
        t: Math.round(now),
        name: opts.name,
        x: Math.round(last[0]),
        y: Math.round(last[1]),
        anim: 'Stand',
        dir: curDir,
      })
      if (typeof opts.sprite.change === 'function') {
        void opts.sprite.change(opts.visualCur).catch(() => {})
      }
    }
  }
  tween.rafId = requestAnimationFrame(tick)
}
