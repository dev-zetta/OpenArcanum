// SPDX-License-Identifier: GPL-3.0-or-later
import { resolveOamodEntityCombatRecord } from '../data/archive-prototype-catalog'
import { applyDialogueLocaleOverlay } from '../../locale-content-overlay'
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'

function computeMaxFollowersForCharisma(charisma: number, hasExpertPersuasion: boolean): number {
  const base = Math.max(0, Math.floor(Math.max(1, charisma) / 4))
  return Math.min(6, base + (hasExpertPersuasion ? 1 : 0))
}
import type { BetaWorldTargetInfo } from '@openarcanum/agate/browser'
import type { ItemRow, MerchantState } from '../../../types/runtime'
import { TROIKA_SKILL_BY_INDEX } from '../data/hud-constants'
import { creationRaceIndex } from '../../../../@openarcanum/agate/src/shared/character/CharacterCreation'
import { computeOracleHagglePricing, computeOracleNpcReaction } from '../actions/oracle-social-economy'
import { getLoadedArchiveLoreSync, resolveArchiveTownRumor } from '../data/archive-lore-catalog'
import {
  applyOracleAlignmentShift,
  resolveOracleQuestTransition,
} from '../actions/oracle-quest-progression'
import {
  getLoadedRetailSpeechSet,
  preloadRetailSpeechManifest,
} from '../data/retail-audio-resolver'
import {
  isOracleDialogueOptionEligible,
  resolveOracleDialogueVoiceCue,
} from '../actions/oracle-audio-dialogue-rules'
import { getHeroTile, playWorldSfx } from '../actions/combat-vfx-overlay'
import { extractRetailDialogueCheckTags } from '../data/lore-codex-and-tags'

export function syncActiveRetailDialogueVoice(b: AuthoritativeGuiBridge): void {
  const dlg = b.activeRetailDialogue
  if (!dlg) {
    if (b.lastPlayedDialogueVoiceKey) {
      b.lastPlayedDialogueVoiceKey = ''
      b.controller.audio.stopVoice()
    }
    return
  }
  const npcRec = dlg.records.find(r => r.id === dlg.nodeId && r.kind === 'npc')
  if (!npcRec) return
  const voiceKey = `${dlg.dlgPath}#${npcRec.id}`
  if (voiceKey === b.lastPlayedDialogueVoiceKey) return
  b.lastPlayedDialogueVoiceKey = voiceKey
  // Arcanum.exe 0x005688d0 -> 0x005689b0: always stop previous line when stepping to a new NPC node
  b.controller.audio.stopVoice()
  const rawSpeech = (npcRec.speechIdText ?? '').trim()
  if (!rawSpeech) return
  const tryPlay = (speechSet: ReadonlySet<string>) => {
    if (b.disposed || b.lastPlayedDialogueVoiceKey !== voiceKey || !b.activeRetailDialogue) return
    const isFemale = String(b.controller.viewModel.snapshot?.actor?.gender ?? '').toLowerCase() === 'female'
    const cue = resolveOracleDialogueVoiceCue({
      dlgPathOrId: dlg.dlgPath,
      speechIdText: rawSpeech,
      isFemalePc: isFemale,
      availableSpeechPaths: speechSet,
    })
    if (cue) {
      void b.controller.receiveAudioCue({ version: 53, category: 'voice', soundId: cue.soundId })
    }
  }
  const loaded = getLoadedRetailSpeechSet()
  if (loaded.size > 0) {
    tryPlay(loaded)
  } else {
    void preloadRetailSpeechManifest().then(set => {
      if (set.size > 0) tryPlay(set)
    })
  }
}

async function hydrateOffMapShopContainer(
  b: AuthoritativeGuiBridge,
  subInvPath: string,
  npcName: string,
): Promise<void> {
  if (typeof fetch !== 'function') return
  const cleanPath = subInvPath.replace(/^asset:\/\//i, '').replace(/^\/+/, '')
  try {
    const resp = await fetch(`asset://${cleanPath}`)
    if (!resp.ok) return
    const doc = (await resp.json()) as {
      Container?: { inventorySource?: number; inventory?: readonly { id: string; slot?: number }[] }
      container?: { inventorySource?: number; inventory?: readonly { id: string; slot?: number }[] }
    }
    const cont = doc.Container ?? doc.container
    if (!cont) return
    const childSpecs = cont.inventory ?? []
    const fetchedItems: ItemRow[] = []
    let fetchedGold = 0
    const protos = (
      b.client as unknown as {
        world?: {
          entityManager?: {
            prototypes?: Map<string, { readonly base?: { readonly type?: string }; readonly ammo?: { readonly quantity?: number } }>
          }
        }
      }
    ).world?.entityManager?.prototypes
    await Promise.all(
      childSpecs.slice(0, 64).map(async entry => {
        try {
          const itemPath = entry.id.replace(/^asset:\/\//i, '').replace(/^\/+/, '')
          const itemResp = await fetch(`asset://${itemPath}`)
          if (!itemResp.ok) return
          const itemDoc = (await itemResp.json()) as {
            Base?: { type?: string; prototype?: number }
            Gold?: { quantity?: number }
            Ammo?: { quantity?: number }
          }
          const bType = itemDoc.Base?.type ?? 'Generic'
          const pid = itemDoc.Base?.prototype
          if (bType === 'Gold') {
            fetchedGold += Math.max(0, itemDoc.Gold?.quantity ?? 0)
            return
          }
          const protoRec = pid !== undefined ? protos?.get(String(pid)) : undefined
          const qty = bType === 'Ammo' ? (itemDoc.Ammo?.quantity ?? protoRec?.ammo?.quantity ?? 20) : 1
          fetchedItems.push({
            id: entry.id,
            label: b.enrichItemLabel(bType, pid, entry.id),
            quantity: qty,
            type: bType,
            ...(pid !== undefined ? { prototypeId: pid } : {}),
          })
        } catch {}
      }),
    )
    let nextItems = fetchedItems
    if (nextItems.length === 0 && (cont.inventorySource ?? 0) > 0) {
      b.retailLootInventories.delete(cleanPath)
      const built = b.buildRetailEntityLoot(doc, cleanPath)
      const gRows = built.filter(i => i.type === 'Gold' || /gold coin/i.test(i.label))
      if (gRows.length > 0) fetchedGold = Math.max(fetchedGold, gRows.reduce((s, r) => s + (r.quantity ?? 1), 0))
      nextItems = built.filter(i => i.type !== 'Gold' && !/gold coin/i.test(i.label))
    }
    if (nextItems.length > 0) {
      b.retailLootInventories.set(cleanPath, [...nextItems])
      if (b.activeRetailMerchant && b.activeRetailMerchant.npcName === npcName) {
        b.activeRetailMerchant.items = [...nextItems]
        if (fetchedGold > 0) {
          b.activeRetailMerchant.merchantGold = Math.max(b.activeRetailMerchant.merchantGold, fetchedGold)
        }
        b.syncRetailMerchantState()
        b.scheduleSync(0)
      }
    }
  } catch {}
}

export function openRetailBarter(
  b: AuthoritativeGuiBridge,
  npcName: string,
  npcSourceId = '',
  npcNameIndex?: number | null,
  options?: { readonly allowAfterHours?: boolean },
): {
  ok: boolean
  merchant: string
  itemCount: number
  merchantGold: number
  closedForNight?: boolean
  hour?: number
  error?: string
} {
  const hour = b.controller.viewModel.snapshot?.worldClock.hour ?? 10
  const is24HourVenue = /inn|bartender|tavern|fence|razzia|madame|lil|doc|healer|herbalist|wise woman/i.test(npcName)
  if (!options?.allowAfterHours && !is24HourVenue && (hour < 7 || hour >= 20)) {
    const msg = `${npcName}'s shop is closed for the night (${String(hour).padStart(2, '0')}:00 — open 07:00–20:00). Rest until morning, rent an inn bed, or prowl after hours!`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, merchant: npcName, itemCount: 0, merchantGold: 0, closedForNight: true, hour, error: msg }
  }
  const clientAny = b.client as unknown as {
    map?: unknown
    world?: { entityManager?: { entities?: Map<string, unknown> } }
  }
  const entities = clientAny.world?.entityManager?.entities
  let shopContainer: Record<string, unknown> | null = null
  let matchedNpc: Record<string, unknown> | null = null
  let npcLoc: readonly [number, number] | null = null
  let resolvedNameIndex = typeof npcNameIndex === 'number' && npcNameIndex > 0 ? npcNameIndex : null
  let substituteInvId: string | null = null

  if (entities && typeof entities.values === 'function') {
    const targetLower = npcName.trim().toLowerCase()
    const heroTile = getHeroTile(b)
    let bestNpcDist = Infinity
    for (const ent of entities.values()) {
      const rec = ent as Record<string, unknown>
      if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
      const base = rec.base as { type?: string; nameIndex?: number; location?: { x?: number; y?: number } } | undefined
      if (base?.type !== 'Npc') continue
      const sp = String(rec.sourcePath ?? rec.id ?? '')
      const exactId = Boolean(npcSourceId) && (sp === npcSourceId || sp.includes(npcSourceId))
      const nameMatch = !exactId && targetLower.length > 0 && b.resolveEntityDisplayName(rec).toLowerCase() === targetLower
      if (!exactId && !nameMatch) continue
      const d = base.location ? Math.hypot((base.location.x ?? 0) - heroTile[0], (base.location.y ?? 0) - heroTile[1]) : 0
      if (exactId || d < bestNpcDist) {
        bestNpcDist = exactId ? -1 : d
        matchedNpc = rec
        if (base.location) npcLoc = [base.location.x ?? 0, base.location.y ?? 0]
        if (!resolvedNameIndex && typeof base.nameIndex === 'number' && base.nameIndex > 0) {
          resolvedNameIndex = base.nameIndex
        }
        const npcComp = (rec.npc ?? (rec as { Npc?: unknown }).Npc) as { substituteInventoryId?: string | null } | undefined
        if (npcComp?.substituteInventoryId) {
          substituteInvId = npcComp.substituteInventoryId
        }
        if (exactId) break
      }
    }

    if (substituteInvId) {
      const cleanSub = substituteInvId.replace(/^asset:\/\//i, '').replace(/^\/+/, '')
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        if (sp === cleanSub || sp.endsWith(cleanSub)) {
          shopContainer = rec
          break
        }
      }
    }

    if (!shopContainer) {
      let bestDist = Infinity
      let bestNotifyScore = -1
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as { type?: string; location?: { x?: number; y?: number } } | undefined
        const cont = rec.container as
          | { notifyNpc?: number; inventorySource?: number; inventory?: readonly unknown[] }
          | undefined
        if (!base || base.type !== 'Container' || !cont) continue
        if (typeof resolvedNameIndex === 'number' && resolvedNameIndex > 0 && cont.notifyNpc === resolvedNameIndex) {
          const score = ((cont.inventorySource ?? 0) > 0 ? 10000 : 0) + (cont.inventory?.length ?? 0)
          if (score > bestNotifyScore) {
            bestNotifyScore = score
            shopContainer = rec
          }
          continue
        }
        if (bestNotifyScore < 0 && npcLoc && ((cont.inventorySource ?? 0) > 0 || (cont.inventory?.length ?? 0) >= 4)) {
          const d = Math.hypot((base.location?.x ?? 0) - npcLoc[0], (base.location?.y ?? 0) - npcLoc[1])
          if (d <= 20 && d < bestDist) {
            bestDist = d
            shopContainer = rec
          }
        }
      }
    }
  }

  let stockItems: ItemRow[] = []
  let merchantGold = 650
  let containerSourceId: string | null = null

  if (substituteInvId && !shopContainer) {
    const cleanSub = substituteInvId.replace(/^asset:\/\//i, '').replace(/^\/+/, '')
    containerSourceId = cleanSub
    const cachedSub = b.retailLootInventories.get(cleanSub)
    if (cachedSub && cachedSub.length > 0) {
      stockItems = cachedSub.filter(i => i.type !== 'Gold' && !/gold coin/i.test(i.label))
    } else {
      void hydrateOffMapShopContainer(b, cleanSub, npcName)
    }
  }

  if (shopContainer) {
    containerSourceId = String(shopContainer.sourcePath ?? shopContainer.id ?? '')
    const built = b.buildRetailEntityLoot(shopContainer, containerSourceId)
    const goldRows = built.filter(i => i.type === 'Gold' || /gold coin/i.test(i.label))
    const invSrc = (shopContainer.container as { inventorySource?: number } | undefined)?.inventorySource ?? 0
    const recipeGold = invSrc > 0 ? b.retailInvenSources[String(invSrc)]?.gold : undefined
    if (goldRows.length > 0) {
      merchantGold = Math.max(
        250,
        goldRows.reduce((s, r) => s + (r.quantity ?? 1), 0),
      )
    } else if (recipeGold && (recipeGold[0] > 0 || recipeGold[1] > 0)) {
      merchantGold = Math.max(250, Math.round((recipeGold[0] + recipeGold[1]) / 2))
    }
    stockItems = built.filter(i => i.type !== 'Gold' && !/gold coin/i.test(i.label))
  } else if (stockItems.length === 0 && matchedNpc) {
    const npcSourceKey = String(matchedNpc.sourcePath ?? matchedNpc.id ?? `npc:${npcName}`)
    const builtFromNpc = b.buildRetailEntityLoot(matchedNpc, `${npcSourceKey}:barter`)
    const nonGold = builtFromNpc.filter(i => i.type !== 'Gold' && !/gold coin/i.test(i.label))
    if (nonGold.length > 0) {
      containerSourceId = `${npcSourceKey}:barter`
      stockItems = nonGold
    }
  }
  if (
    (npcSourceId.includes('73A3B338') || /razzia|fence|magick|shop|merchant/i.test(npcName)) &&
    b.getUnifiedInventoryItems().some(
      i => i.id.includes('37CE6D7B') || i.label.toLowerCase().includes('eye of kraka'),
    )
  ) {
    merchantGold = Math.max(merchantGold, 65000)
  }
  if (stockItems.length === 0) {
    stockItems = [
      { id: `shop:${npcName}:salve`, label: 'Healing Salve', quantity: 3, type: 'Food', prototypeId: 10100 },
      { id: `shop:${npcName}:rapier`, label: 'Fine Rapier', quantity: 1, type: 'Weapon', prototypeId: 6050 },
      { id: `shop:${npcName}:jacket`, label: 'Smoking Jacket', quantity: 1, type: 'Armor', prototypeId: 8050 },
      { id: `shop:${npcName}:boots`, label: 'Leather Boots', quantity: 1, type: 'Armor', prototypeId: 8080 },
    ]
  }
  b.activeRetailMerchant = {
    npcName,
    npcSourceId,
    containerSourceId,
    merchantGold,
    items: [...stockItems],
  }
  b.syncRetailMerchantState()
  b.openWindow('merchant')
  b.pushLog(`Opened barter with ${npcName} (${stockItems.length} items in stock).`)
  return { ok: true, merchant: npcName, itemCount: stockItems.length, merchantGold }
}

export function syncRetailMerchantState(b: AuthoritativeGuiBridge): void {
  const rm = b.activeRetailMerchant
  if (!rm) return
  const snap = b.controller.viewModel.snapshot
  const haggleState = b.getEffectiveSkillState('haggle')
  const wearingFormal = b
    .getUnifiedInventoryItems()
    .some(it => Boolean(it.equippedSlot) && /smoking jacket|fine suit|elegant dress|fancy dress/i.test(it.label))
  const savedReact = b.npcReactions.get(rm.npcSourceId || rm.npcName)
  const reactionInfo = computeOracleNpcReaction({
    baseReaction:
      b.activeRetailDialogue?.npcName === rm.npcName
        ? b.activeRetailDialogue.reaction
        : (savedReact ?? 50),
    beauty: snap?.actor.attributes.beauty ?? 8,
    wearingFormalAttire: wearingFormal,
    pcAlignment: b.pcAlignment,
    npcAlignment: 0,
  })
  const pricing = computeOracleHagglePricing({
    haggleRanks: haggleState.ranks,
    haggleTraining: haggleState.training,
    merchantReaction: reactionInfo.reaction,
  })
  const buyMult = pricing.buyMultiplier
  const sellMult = pricing.sellMultiplier
  const offers = rm.items.map(it => ({
    offerId: `buy:${it.id}`,
    itemId: it.id,
    label: it.label,
    quantity: it.quantity ?? 1,
    price: Math.max(2, Math.round(Math.max(2, b.estimateRetailItemBasePrice(it)) * buyMult)),
  }))
  const sellOffers = b
    .getUnifiedInventoryItems()
    .filter(it => !it.equippedSlot && it.id !== '__pc_gold__' && b.estimateRetailItemBasePrice(it) > 0)
    .map(it => ({
      offerId: `sell:${it.id}`,
      itemId: it.id,
      label: it.label,
      quantity: 1,
      price: Math.max(1, Math.round(b.estimateRetailItemBasePrice(it) * sellMult)),
    }))
  b.latestMerchant = {
    kind: 'merchant',
    status: 'ready',
    speaker: rm.npcName,
    merchantGold: rm.merchantGold,
    items: rm.items,
    offers,
    sellOffers,
    message: `${rm.npcName}'s Shop`,
  } as unknown as MerchantState
}

export async function barterRetailMerchant(b: AuthoritativeGuiBridge, 
  action: 'buy' | 'sell' | 'close',
  queryOrId = '',
): Promise<{
  ok: boolean
  action: string
  item?: string
  goldDelta?: number
  remainingGold?: number
  merchantGold?: number
  error?: string
}> {
  if (action === 'close') {
    b.activeRetailMerchant = null
    b.latestMerchant = null
    b.closeAllModalWindows()
    return { ok: true, action: 'close' }
  }
  const rm = b.activeRetailMerchant
  if (!rm) return { ok: false, action, error: 'No retail merchant barter window is open' }
  b.syncRetailMerchantState()
  const haggleState = b.getEffectiveSkillState('haggle')
  const curReaction = b.activeRetailDialogue?.npcName === rm.npcName ? b.activeRetailDialogue.reaction : 50
  const haggleEval = computeOracleHagglePricing({
    haggleRanks: haggleState.ranks,
    haggleTraining: haggleState.training,
    merchantReaction: curReaction,
  })
  if (haggleEval.refusesService) {
    const msg = `${rm.npcName} despises you (Reaction ${curReaction}) and refuses to trade!`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, action, error: msg }
  }
  const q = queryOrId.trim().replace(/^(buy:|sell:)/i, '')
  const qLower = q.toLowerCase()
  const playerGold = b.controller.viewModel.snapshot?.actor.gold ?? 0

  if (action === 'buy') {
    const target = q
      ? rm.items.find(
          i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower),
        )
      : rm.items[0]
    if (!target) return { ok: false, action: 'buy', error: `No merchant item matched "${queryOrId}"` }
    const offer = (b.latestMerchant?.offers ?? []).find(o => o.itemId === target.id)
    const price = offer?.price ?? b.estimateRetailItemBasePrice(target)
    if (playerGold < price) return { ok: false, action: 'buy', error: `Need ${price} gold (have ${playerGold})` }
    await b.dispatchGameplay('adjust-gold', { delta: -price })
    rm.merchantGold += price
    if ((target.quantity ?? 1) > 1) {
      rm.items = rm.items.map(i => (i.id === target.id ? { ...i, quantity: (i.quantity ?? 1) - 1 } : i))
    } else {
      rm.items = rm.items.filter(i => i.id !== target.id)
    }
    if (rm.containerSourceId) {
      b.retailLootInventories.set(rm.containerSourceId, [...rm.items])
    }
    const existing = b.lootedRetailItems.find(i => i.id === target.id)
    if (existing) {
      const idx = b.lootedRetailItems.indexOf(existing)
      b.lootedRetailItems[idx] = { ...existing, quantity: (existing.quantity ?? 1) + 1 }
    } else {
      b.lootedRetailItems.push({ ...target, quantity: 1 })
    }
    b.syncRetailMerchantState()
    b.pushLog(`Purchased ${target.label} from ${rm.npcName} for ${price} gold.`)
    b.scheduleSync(0)
    return {
      ok: true,
      action: 'buy',
      item: target.label,
      goldDelta: -price,
      remainingGold: b.controller.viewModel.snapshot?.actor.gold ?? playerGold - price,
      merchantGold: rm.merchantGold,
    }
  }

  const inv = b.getUnifiedInventoryItems().filter(i => !i.equippedSlot)
  const sellItem = q
    ? inv.find(i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower))
    : inv[0]
  if (!sellItem) return { ok: false, action: 'sell', error: `No unequipped inventory item matched "${queryOrId}"` }
  const sellBaseWorth = b.estimateRetailItemBasePrice(sellItem)
  if (sellBaseWorth <= 0 && !haggleEval.merchantAcceptsAnyItem) {
    const msg = `${rm.npcName} has no interest in buying ${sellItem.label}.`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, action: 'sell', error: msg }
  }
  const sellDur = b.getItemDurability(sellItem)
  if (sellDur && sellDur.condition <= 0 && !haggleEval.merchantAcceptsAnyItem) {
    const msg = `${rm.npcName} refuses to buy broken equipment (${sellItem.label}) without Master Haggle!`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, action: 'sell', error: msg }
  }
  const sellOffer = (b.latestMerchant?.sellOffers ?? []).find(o => o.itemId === sellItem.id)
  const price = Math.min(
    rm.merchantGold,
    sellOffer?.price ?? Math.max(1, Math.round(Math.max(1, sellBaseWorth) * 0.5)),
  )
  if (price <= 0) return { ok: false, action: 'sell', error: `${rm.npcName} has no gold left` }
  await b.dispatchGameplay('adjust-gold', { delta: price })
  rm.merchantGold = Math.max(0, rm.merchantGold - price)
  b.consumeHeroInventoryUnit(sellItem.id, 1)
  rm.items.push({ ...sellItem, quantity: 1, equippedSlot: undefined })
  b.syncRetailMerchantState()
  b.pushLog(`Sold ${sellItem.label} to ${rm.npcName} for ${price} gold.`)
  b.scheduleSync(0)
  return {
    ok: true,
    action: 'sell',
    item: sellItem.label,
    goldDelta: price,
    remainingGold: b.controller.viewModel.snapshot?.actor.gold ?? playerGold + price,
    merchantGold: rm.merchantGold,
  }
}

export function hasDialogueItem(b: AuthoritativeGuiBridge, protoOrNameId: number): boolean {
  const protos = (
    b.client as unknown as {
      world?: {
        entityManager?: {
          prototypes?: Map<string, { readonly base?: { readonly nameIndex?: number; readonly descIndex?: number } }>
        }
      }
    }
  ).world?.entityManager?.prototypes
  const allPartyItems: ItemRow[] = [...b.getUnifiedInventoryItems()]
  for (const fname of b.recruitedNpcNames) {
    const eq = b.companionEquippedSlots.get(fname)
    if (eq) allPartyItems.push(...eq.values())
    const pk = b.companionInventories.get(fname)
    if (pk) allPartyItems.push(...pk)
  }
  for (const it of allPartyItems) {
    if (
      it.prototypeId === protoOrNameId ||
      it.prototypeId === protoOrNameId + 20 ||
      it.prototypeId === protoOrNameId - 20
    )
      return true
    if (it.prototypeId !== undefined && protos) {
      const p = protos.get(String(it.prototypeId))
      if (p?.base?.nameIndex === protoOrNameId || p?.base?.descIndex === protoOrNameId) return true
    }
    const l = it.label.toLowerCase()
    if (protoOrNameId === 2804 && (l.includes('ring') || it.id.includes('2804'))) return true
    if (protoOrNameId === 2806 && (l.includes('spectacle') || it.id.includes('2806'))) return true
    if (
      protoOrNameId === 2807 &&
      (it.prototypeId === 8179 ||
        (l.includes('amulet') && l.includes('molochean')) ||
        l.includes('molochean') ||
        it.id.includes('2807'))
    )
      return true
    if (
      protoOrNameId === 5612 &&
      (it.prototypeId === 15085 ||
        it.prototypeId === 15199 ||
        l.includes('pelt') ||
        it.id.includes('5612') ||
        it.id.includes('9D736C3A'))
    )
      return true
    if (protoOrNameId === 5615 && (it.id.includes('9973A72F') || it.id.includes('1E7AA4E7') || l.includes('skull')))
      return true
    if (protoOrNameId === 5618 && (it.id.includes('319B5D9B') || (l.includes('glass') && l.includes('key'))))
      return true
    if (protoOrNameId === 5619 && (it.id.includes('37CE6D7B') || l.includes('kraka-tur'))) return true
    if (
      protoOrNameId === 2005 &&
      (it.prototypeId === 6077 || it.id.includes('00696D0B') || l.includes('sword of mannox'))
    )
      return true
    if (protoOrNameId === 2008 && (it.id.includes('6B6F22E4') || l.includes('falchion') || l.includes('kryggird')))
      return true
    if (protoOrNameId === 2808 && (it.id.includes('99609A59') || l.includes('warven'))) return true
    if (protoOrNameId === 2848 && (it.id.includes('3DE88D4C') || it.prototypeId === 8181 || l.includes('pelojian')))
      return true
    if (protoOrNameId === 5616 && (it.id.includes('CFD5ED68') || l.includes('vendigroth device'))) return true
    if (protoOrNameId === 8278 && (l.includes('void ring') || it.id.includes('8278'))) return true
    if (protoOrNameId === 5207 && (it.id.includes('8744B48D') || l.includes('archaeon') || l.includes('gunther')))
      return true
    if (protoOrNameId === 5214 && (it.id.includes('A4CE79E3') || l.includes('saint mannox'))) return true
    if (protoOrNameId === 5607 && l.includes('camera')) return true
    if (protoOrNameId === 5606 && l.includes('boot') && l.includes('bessie')) return true
    if (protoOrNameId === 5203 && l.includes('gorad')) return true
    if (protoOrNameId === 2004 && l.includes('harrow')) return true
    if (protoOrNameId === 4402 && l.includes('bridge') && l.includes('key')) return true
    if (protoOrNameId === 4403 && l.includes('key')) return true
    if (protoOrNameId === 4419 && l.includes('key')) return true
    if (
      protoOrNameId === 2002 &&
      (it.id.toUpperCase().includes('87ACE252') ||
        (l.includes('ceremonial') && l.includes('dagger')) ||
        l.includes('silver dagger'))
    )
      return true
    if (
      (protoOrNameId === 2008 || protoOrNameId === 2031) &&
      (it.id.toUpperCase().includes('08EC7BF7') ||
        l.includes('ancestral sword') ||
        (l.includes('torian') && l.includes('sword')))
    )
      return true
    if (
      protoOrNameId === 2857 &&
      (it.prototypeId === 8278 || it.id.toLowerCase().includes('fd3227ac') || l.includes('void ring'))
    )
      return true
    if (
      protoOrNameId === 3619 &&
      (it.prototypeId === 10124 || l.includes("dragon's blood") || l.includes('dragons blood'))
    )
      return true
    if (protoOrNameId === 5601 && l.includes('black root') && l.includes('tax')) return true
    if (
      protoOrNameId === 5620 &&
      (it.prototypeId === 15198 || l.includes('animal carcass') || it.id.includes('carcass-5620'))
    )
      return true
  }
  return false
}

export function applyRetailDialogueEffects(b: AuthoritativeGuiBridge, effects: string | undefined): void {
  const dlg = b.activeRetailDialogue
  if (!dlg || !effects || !effects.trim()) return
  const tokens = effects
    .split(',')
    .map(t => t.trim())
    .filter(Boolean)
  for (const token of tokens) {
    const gf = /^gf\s*(\d+)\s+(\d+)$/i.exec(token)
    if (gf) {
      const gfId = Number(gf[1])
      const gfVal = Number(gf[2])
      b.dialogueGlobalFlags.set(gfId, gfVal)
      if (gfId === 1015 && gfVal === 1) {
        void b.toggleWorldPortal('71805C16', true)
      }
      if (gfId === 1024 && gfVal === 1) {
        void b.toggleWorldPortal('462024187b09', true)
      }
      if (gfId === 1036 && gfVal === 1) {
        void b.toggleWorldPortal('a86a1b45197a', true)
        void b.toggleWorldPortal('6409b585d706', true)
      }
      if (gfId === 2087 && gfVal === 1) {
        void b.toggleWorldPortal('68fe02421af5', true)
        void b.toggleWorldPortal('1d815ab92bc7', true)
        void b.toggleWorldPortal('9cdc66117891', true)
      }
      if (gfId === 2730 && gfVal === 1) {
        void b.toggleWorldPortal('f1ebdf4079c4', true)
      }
      if (gfId === 2553 && gfVal === 1) {
        b.dialogueGlobalFlags.set(2070, 1)
        b.syncStoryDrivenWorldEntities()
      }
      continue
    }
    const gv = /^gv\s*(\d+)\s+(-?\d+)$/i.exec(token)
    if (gv) {
      b.dialogueGlobalVariables.set(Number(gv[1]), Number(gv[2]))
      continue
    }
    const lf = /^(?:lf|lc)\s*(\d+)\s+(\d+)$/i.exec(token)
    if (lf) {
      let map = b.dialogueLocalFlags.get(dlg.dlgPath)
      if (!map) {
        map = new Map()
        b.dialogueLocalFlags.set(dlg.dlgPath, map)
      }
      const keyOffset = token.toLowerCase().startsWith('lc') ? 1000 : 0
      map.set(keyOffset + Number(lf[1]), Number(lf[2]))
      continue
    }
    const ss = /^ss\s*(\d+)$/i.exec(token)
    if (ss) {
      b.retailStoryState = Number(ss[1])
      if (b.retailStoryState >= 17) {
        b.discoveredAreaIds.add(3)
      }
      if (b.retailStoryState >= 18) {
        b.discoveredAreaIds.add(20)
        b.discoveredAreaIds.add(11)
      }
      b.pushLog(`Main story advanced (state #${b.retailStoryState}).`)
      continue
    }
    const re = /^re\s*([+-]?\d+)$/i.exec(token)
    if (re) {
      const rawVal = re[1]!
      const n = Number(rawVal)
      if (rawVal.startsWith('+') || rawVal.startsWith('-')) {
        dlg.reaction = Math.max(0, Math.min(100, dlg.reaction + n))
      } else {
        dlg.reaction = Math.max(0, Math.min(100, n))
      }
      b.npcReactions.set(dlg.npcSourceId || dlg.npcName, dlg.reaction)
      continue
    }
    const qu = /^qu\s*(\d+)\s+(\d+)$/i.exec(token)
    if (qu) {
      const qId = Number(qu[1])
      const qState = Number(qu[2])
      const qRes = b.advanceRetailQuest(qId, qState, { giverReaction: dlg.reaction })
      if (qRes?.applied) {
        dlg.reaction = qRes.updatedGiverReaction
        b.npcReactions.set(dlg.npcSourceId || dlg.npcName, dlg.reaction)
      }
      continue
    }
    const ru = /^(?:ru|rq)\s*(\d+)$/i.exec(token)
    if (ru) {
      const rCode = ru[1]!
      const rNum = Number(rCode)
      if (Number.isFinite(rNum)) b.knownRumorIds.add(rNum)
      const rText = b.retailQuestLog.rumors[rCode]
      if (rText && !b.recordedRumors.includes(rText)) {
        b.recordedRumors.push(rText)
      }
      b.pushLog(`New rumor (#${rCode}) recorded in Logbook.`)
      continue
    }
    const fl = /^fl\s*(\d+)$/i.exec(token)
    if (fl) {
      const flId = Number(fl[1])
      const flRec = dlg.records.find(r => r.id === flId)
      if (flRec && !dlg.appliedNodes.has(flRec.id)) {
        dlg.appliedNodes.add(flRec.id)
        if (flRec.text) b.pushLog(`${dlg.npcName}: "${flRec.text}"`)
        if (flRec.effects) b.applyRetailDialogueEffects(flRec.effects)
      }
      continue
    }
    const mm = /^mm\s*(\d+)$/i.exec(token)
    if (mm) {
      const areaId = Number(mm[1])
      if (Number.isFinite(areaId) && areaId > 0) {
        b.discoveredAreaIds.add(areaId)
      }
      const areaName = b.retailGameAreas[String(areaId)]?.name
      b.pushLog(`World Map updated with ${areaName ? `${areaName} (#${areaId})` : `location #${areaId}`}.`)
      continue
    }
    const goldEff = /^\$\$\s*([+-]?\d+)$/.exec(token)
    if (goldEff) {
      const delta = Number(goldEff[1])
      if (Number.isFinite(delta) && delta !== 0) {
        playWorldSfx(b, 'sfx:gold', getHeroTile(b))
        void b.dispatchGameplay('adjust-gold', { delta })
        b.pushLog(`${delta > 0 ? `Received ${delta}` : `Paid ${Math.abs(delta)}`} gold coins.`)
      }
      continue
    }
    const xpEff = /^xp\s*(\d+)$/i.exec(token)
    if (xpEff) {
      const xpGain = Math.max(25, Number(xpEff[1]) * 100)
      b.retailXpEarned += xpGain
      void b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: xpGain })
      b.pushLog(`Gained ${xpGain} experience!`)
      continue
    }
    if (/^fp\b/i.test(token)) {
      void b.dispatchGameplay('adjust-gold', { delta: 0, fateDelta: 1 })
      b.pushLog('Earned a Fate Point!')
      continue
    }
    const itemEff = /^in\s*(-?\d+)$/i.exec(token)
    if (itemEff) {
      const rawNum = Number(itemEff[1])
      const absId = Math.abs(rawNum)
      if (rawNum < 0) {
        const fallbackLabels: Record<number, string> = {
          2002: 'Ceremonial Silver Dagger',
          2004: 'Harrow',
          2008: "Torian Kel's Ancestral Sword",
          2031: "Torian Kel's Ancestral Sword",
          2806: 'Wheel Clan Spectacles',
          3619: "Dragon's Blood",
          4419: "Ogdin's Key",
          5203: "M'in Gorad's Letter",
          5207: "Gunther's Archaeon Note",
          5601: 'Black Root Taxes',
          5620: 'Animal Carcass',
          5681: 'Ship Deed',
        }
        const itemLabel =
          fallbackLabels[absId] ?? b.resolveRetailDescription(absId, absId + 20, `Quest Item #${absId}`)
        const syntheticId = `dlg-item-${absId}`
        const itemType =
          absId === 4402 || absId === 4403 || absId === 4417 || absId === 4419
            ? 'Key'
            : absId === 2806
              ? 'Armor'
              : absId === 2002 || absId === 2004 || absId === 2008 || absId === 2031
                ? 'Weapon'
                : absId === 5203
                  ? 'Written'
                  : absId === 3619
                    ? 'Food'
                    : 'Generic'
        const existingRingIdx =
          absId === 2804 ? b.lootedRetailItems.findIndex(i => i.prototypeId === 2804) : -1
        if (existingRingIdx >= 0) {
          b.lootedRetailItems[existingRingIdx] = {
            ...b.lootedRetailItems[existingRingIdx]!,
            id: syntheticId,
            label: itemLabel,
          }
        } else if (!b.lootedRetailItems.some(i => i.id === syntheticId)) {
          b.lootedRetailItems.push({
            id: syntheticId,
            label: itemLabel,
            quantity: 1,
            type: itemType,
            prototypeId: absId,
          })
        }
        if (absId === 4402) {
          void b.toggleWorldPortal('71805C16', true)
        }
        if (absId === 4403) {
          void b.toggleWorldPortal('a1b8402fb148', true)
        }
        if (absId === 4419) {
          void b.toggleWorldPortal('a86a1b45197a', true)
          void b.toggleWorldPortal('6409b585d706', true)
        }
        playWorldSfx(b, 'sfx:item-pickup', getHeroTile(b))
        b.pushLog(`Received ${itemLabel}.`)
      } else {
        const idx = b.lootedRetailItems.findIndex(i => {
          if (i.prototypeId === absId || i.prototypeId === absId + 20) return true
          const l = i.label.toLowerCase()
          if (
            absId === 2002 &&
            (i.id.toUpperCase().includes('87ACE252') ||
              (l.includes('ceremonial') && l.includes('dagger')) ||
              l.includes('silver dagger'))
          )
            return true
          if (
            (absId === 2008 || absId === 2031) &&
            (i.id.toUpperCase().includes('08EC7BF7') || l.includes('ancestral sword'))
          )
            return true
          if (absId === 3619 && (i.prototypeId === 10124 || l.includes("dragon's blood"))) return true
          if (absId === 5601 && l.includes('black root') && l.includes('tax')) return true
          if (
            absId === 5620 &&
            (i.prototypeId === 15198 || l.includes('animal carcass') || i.id.includes('carcass-5620'))
          )
            return true
          if (absId === 5607 && l.includes('camera')) return true
          if (absId === 5606 && l.includes('boot') && l.includes('bessie')) return true
          if (absId === 5615 && (i.id.includes('9973A72F') || l.includes('skull'))) return true
          if (absId === 2005 && (i.id.includes('00696D0B') || l.includes('sword of mannox'))) return true
          return false
        })
        if (idx >= 0) {
          b.lootedRetailItems.splice(idx, 1)
        } else {
          const protos = (
            b.client as unknown as {
              world?: {
                entityManager?: {
                  prototypes?: Map<string, { readonly base?: { readonly nameIndex?: number; readonly descIndex?: number } }>
                }
              }
            }
          ).world?.entityManager?.prototypes
          const unifiedMatch = b.getUnifiedInventoryItems().find(i => {
            if (i.prototypeId === absId || i.prototypeId === absId + 20) return true
            if (i.prototypeId !== undefined && protos) {
              const p = protos.get(String(i.prototypeId))
              if (p?.base?.nameIndex === absId || p?.base?.descIndex === absId) return true
            }
            return false
          })
          if (unifiedMatch) b.consumeHeroInventoryUnit(unifiedMatch.id, 1)
        }
      }
      continue
    }
    const jo = /^jo(?:\s*(\d+))?(?:\s+\d+)?\b/i.exec(token)
    if (jo) {
      const ignoreCap = jo[1] === '1'
      const pLower = dlg.dlgPath.toLowerCase()
      const joinName = pLower.includes('01324virgil')
        ? 'Virgil'
        : pLower.includes('01644sogg')
          ? 'Sogg Mead Mug'
          : pLower.includes('01046magnus')
            ? 'Magnus'
            : pLower.includes('01060chukka')
              ? 'Chukka'
              : pLower.includes('01511gar')
                ? 'Gar'
                : pLower.includes('01066thorvald')
                  ? 'Thorvald Two Stones'
                  : pLower.includes('01554jormund')
                    ? 'Jormund'
                    : pLower.includes('01637weldo')
                      ? 'Weldo Rubin'
                      : pLower.includes('01641tollo')
                        ? 'Tollo Underhill'
                        : pLower.includes('01465swyft')
                          ? 'Swyft'
                          : pLower.includes('01540murgo')
                            ? 'Murgo'
                            : pLower.includes('01501waromon')
                              ? 'Waromon'
                              : pLower.includes('01451perriman')
                                ? 'Perriman Smythe'
                                : pLower.includes('01500cindy')
                                  ? 'Cindy'
                                  : pLower.includes('01074raven')
                                    ? 'Raven'
                                    : pLower.includes('01068king_loghaire')
                                      ? 'Loghaire Thunder Stone'
                                      : pLower.includes('01116arronax')
                                        ? 'Arronax'
                                        : pLower.includes('02886jayna')
                                          ? 'Jayna Stiles'
                                          : pLower.includes('01013dante')
                                            ? 'Dante'
                                            : pLower.includes('01677franklin')
                                              ? 'Franklin Payne'
                                              : pLower.includes('01358geoffrey')
                                                ? 'Geoffrey Tarrelond-Ashe'
                                                : pLower.includes('02911dog')
                                                  ? 'Worthless Mutt'
                                                  : pLower.includes('01661torian_kel')
                                                    ? 'Torian Kel'
                                                    : pLower.includes('01650vollinger')
                                                      ? 'Vollinger'
                                                      : pLower.includes('02834sebastian')
                                                        ? 'Sebastian'
                                                        : pLower.includes('01649zan')
                                                          ? "Z'an Al'urin"
                                                          : pLower.includes('01113gorgoth')
                                                            ? 'Gorgoth'
                                                            : pLower.includes('01114kraka')
                                                              ? 'Kraka-tur'
                                                              : pLower.includes('01115bane')
                                                                ? 'The Bane of Kree'
                                                                : dlg.npcName
      const isFreeSlot = ignoreCap || /worthless mutt|^dog$|dante|jormund|thorvald|murgo|swyft|cindy/i.test(joinName)
      const heroCh = b.controller.viewModel.snapshot?.actor.attributes.charisma ?? 8
      const persTrain = b.getEffectiveSkillState('persuasion').training
      const maxFol = computeMaxFollowersForCharisma(heroCh, persTrain === 'expert' || persTrain === 'master')
      const activeCount = [...b.recruitedNpcNames].filter(
        n =>
          n !== joinName &&
          b.recruitedFollowerOrders.get(n) !== 'wait' &&
          !/worthless mutt|^dog$/i.test(n),
      ).length
      if (!b.recruitedNpcNames.has(joinName) && !isFreeSlot && activeCount >= maxFol) {
        b.lastDialogueJoinSucceeded = false
        b.pushLog(
          `${joinName} cannot join — party is at maximum follower capacity (${activeCount}/${maxFol}; raise Charisma or Persuasion Expert).`,
        )
      } else {
        b.lastDialogueJoinSucceeded = true
        b.recruitedNpcNames.add(joinName)
        b.recruitedFollowerOrders.set(joinName, 'follow')
        b.bindRecruitedFollowerEntity(joinName)
        b.syncFollowerPositions()
        b.pushLog(`${joinName} has joined your party!`)
      }
      continue
    }
    if (/^lv\b/i.test(token)) {
      for (const n of [...b.recruitedNpcNames]) {
        if (
          dlg.npcName.toLowerCase().includes(n.toLowerCase()) ||
          n.toLowerCase().includes(dlg.npcName.toLowerCase())
        ) {
          b.recruitedNpcNames.delete(n)
          b.recruitedFollowerOrders.delete(n)
          b.recruitedFollowerEntities.delete(n)
          if (b.inspectedCompanionName === n) b.inspectedCompanionName = null
          b.pushLog(`${n} has left your party.`)
        }
      }
      continue
    }
    if (/^wa\b/i.test(token)) {
      for (const n of b.recruitedNpcNames) {
        if (
          dlg.npcName.toLowerCase().includes(n.toLowerCase()) ||
          n.toLowerCase().includes(dlg.npcName.toLowerCase())
        ) {
          b.recruitedFollowerOrders.set(n, 'wait')
          b.cancelFollowerTween(n)
          b.pushLog(`${n} will wait here.`)
        }
      }
      continue
    }
    if (/^uw\b/i.test(token)) {
      const heroCh = b.controller.viewModel.snapshot?.actor.attributes.charisma ?? 8
      const persTrain = b.getEffectiveSkillState('persuasion').training
      const maxFol = computeMaxFollowersForCharisma(heroCh, persTrain === 'expert' || persTrain === 'master')
      const activeCount = [...b.recruitedNpcNames].filter(
        n => b.recruitedFollowerOrders.get(n) !== 'wait' && !/worthless mutt|^dog$/i.test(n),
      ).length
      for (const n of b.recruitedNpcNames) {
        if (
          dlg.npcName.toLowerCase().includes(n.toLowerCase()) ||
          n.toLowerCase().includes(dlg.npcName.toLowerCase())
        ) {
          if (!/worthless mutt|^dog$/i.test(n) && activeCount >= maxFol) {
            b.pushLog(`${n} cannot rejoin yet — party is at maximum follower capacity (${activeCount}/${maxFol}).`)
          } else {
            b.recruitedFollowerOrders.set(n, 'follow')
          }
        }
      }
      b.syncFollowerPositions()
      continue
    }
    if (/^sc\b/i.test(token)) {
      for (const n of b.recruitedNpcNames) {
        if (dlg.npcName.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(dlg.npcName.toLowerCase())) {
          b.recruitedFollowerOrders.set(n, 'follow')
        }
      }
      b.syncFollowerPositions()
      continue
    }
    if (/^so\b/i.test(token)) {
      for (const n of b.recruitedNpcNames) {
        if (dlg.npcName.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(dlg.npcName.toLowerCase())) {
          b.recruitedFollowerOrders.set(n, 'back-off')
          b.cancelFollowerTween(n)
        }
      }
      continue
    }
    if (/^ce\b/i.test(token)) {
      const canon = b.resolveCanonicalCompanionName(dlg.npcName)
      if (canon) {
        b.inspectedCompanionName = canon
        b.openWindow('character')
      }
      continue
    }
    if (/^co\b/i.test(token)) {
      const combatTarget = dlg.npcSourceId || dlg.npcName
      b.activeRetailDialogue = null
      syncActiveRetailDialogueVoice(b)
      if (combatTarget) {
        void b.attackWorldEntity(combatTarget)
      }
      return
    }
    const atEff = /^at\s*(\d+)$/i.exec(token)
    if (atEff) {
      const skIdx = Number(atEff[1])
      const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]
      if (skMeta) {
        const cur = b.getEffectiveSkillState(skMeta.id)
        const goldNow = b.controller.viewModel.snapshot?.actor.gold ?? 0
        if (cur.ranks < 1) {
          b.pushLog(
            `${dlg.npcName}: "You lack the basic aptitude in ${skMeta.label} — invest at least 1 rank first."`,
          )
        } else if (goldNow < 100) {
          b.pushLog(`${dlg.npcName}: "Apprentice training in ${skMeta.label} costs 100 gold coins."`)
        } else {
          b.localSkillTraining.set(skMeta.id, 'apprentice')
          void b.dispatchGameplay('train-skill', { skillId: skMeta.id, targetTier: 'apprentice' })
          b.pushLog(`Trained as an Apprentice in ${skMeta.label} (-100 gold)!`)
        }
      }
      continue
    }
    const trEff = /^tr\s*(\d+)\s+([123])$/i.exec(token)
    if (trEff) {
      const skIdx = Number(trEff[1])
      const tierNum = Number(trEff[2]) as 1 | 2 | 3
      const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]
      if (skMeta) {
        const tierName = tierNum === 3 ? 'master' : tierNum === 2 ? 'expert' : 'apprentice'
        const minRanks = tierNum === 3 ? 5 : tierNum === 2 ? 3 : 1
        const cur = b.getEffectiveSkillState(skMeta.id)
        b.localSkillTraining.set(skMeta.id, tierName)
        b.localSkillRanks.set(skMeta.id, Math.max(cur.ranks, minRanks))
        void b.dispatchGameplay('train-skill', {
          skillId: skMeta.id,
          targetTier: tierName,
          freeFromDialogue: true,
          grantMinRanks: cur.ranks < minRanks,
          ...(tierNum === 3 ? { masteryQuestCompleted: true } : {}),
        })
        b.pushLog(`Achieved ${tierName[0]!.toUpperCase()}${tierName.slice(1)} Mastery in ${skMeta.label}!`)
      }
      continue
    }
    const rpEff = /^rp\s*(-?\d+)$/i.exec(token)
    if (rpEff) {
      const rawRep = Number(rpEff[1])
      const absRep = Math.abs(rawRep)
      if (Number.isFinite(absRep)) {
        b.dialogueGlobalFlags.set(3000 + absRep, rawRep < 0 ? 0 : 1)
        if (rawRep >= 0) {
          playWorldSfx(b, 'sfx:reputation', getHeroTile(b))
          const repText = b.retailQuestLog.reputations[String(absRep)]
          if (repText) b.pushLog(`Earned Reputation: ${repText}`)
        }
      }
      continue
    }
    const al = /^al\s*([+-]?\d+)$/i.exec(token)
    if (al) {
      const rawDelta = Number(al[1])
      if (Number.isFinite(rawDelta) && rawDelta !== 0) {
        const persuasionMaster = b.getEffectiveSkillState('persuasion').training === 'master'
        const alShift = applyOracleAlignmentShift({
          currentAlignment: b.pcAlignment,
          rawDelta,
          recruitedFollowers: b.recruitedNpcNames,
          persuasionMaster,
        })
        b.pcAlignment = alShift.alignment
        b.pushLog(
          `Alignment shifted (${alShift.appliedDelta >= 0 ? `+${alShift.appliedDelta}` : alShift.appliedDelta} → ${alShift.alignment >= 0 ? `+${alShift.alignment}` : alShift.alignment}).`,
        )
        for (const msg of alShift.warnings) b.pushLog(msg)
        for (const dep of alShift.departedFollowers) {
          b.recruitedNpcNames.delete(dep)
          b.recruitedFollowerOrders.delete(dep)
          b.recruitedFollowerEntities.delete(dep)
          if (b.inspectedCompanionName === dep) b.inspectedCompanionName = null
        }
      }
    }
  }
}

export async function resolveNegativeDialogueScriptTarget(b: AuthoritativeGuiBridge, dlgPath: string, entryLine: number): Promise<void> {
  const idMatch = /0*(\d+)/.exec(dlgPath)
  if (!idMatch || typeof fetch !== 'function') {
    b.activeRetailDialogue = null
    b.scheduleSync(0)
    return
  }
  const scriptId = Number(idMatch[1])
  if (scriptId === 1040 && (entryLine === 8 || entryLine === 16 || entryLine === 24) && b.activeRetailDialogue) {
    b.dialogueGlobalFlags.set(1007, 1)
    b.activeRetailDialogue.nodeId = 370
    const r370 = b.activeRetailDialogue.records.find(r => r.id === 370)
    b.activeRetailDialogue.appliedNodes.add(370)
    b.applyRetailDialogueEffects(r370?.effects)
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1046 && entryLine === 40 && b.activeRetailDialogue) {
    b.activeRetailDialogue.nodeId = 39
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1047 && entryLine === 42 && b.activeRetailDialogue) {
    b.activeRetailDialogue.nodeId = 1500
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1047 && entryLine === 46 && b.activeRetailDialogue) {
    b.activeRetailDialogue.nodeId = 440
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1047 && entryLine === 48 && b.activeRetailDialogue) {
    b.activeRetailDialogue.nodeId = 550
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1061 && (entryLine === 15 || entryLine === 18)) {
    const toIsle = entryLine === 15
    const destTile: readonly [number, number] = toIsle ? [56027, 20691] : [62497, 32199]
    b.activeRetailDialogue = null
    if (toIsle) {
      b.dialogueGlobalFlags.set(1029, 1)
      b.discoveredAreaIds.add(19)
      b.currentOverlandAreaId = 19
    } else {
      b.dialogueGlobalFlags.set(1030, 1)
      b.currentOverlandAreaId = 8
    }
    await b.transitionToSubMap(
      'Arcanum1-024-fixed',
      destTile[0],
      destTile[1],
      toIsle ? 'Isle of Despair — Ship Landing' : 'Ashbury Docks',
    )
    const entities = (
      b.client as unknown as {
        map?: { objectGroup?: unknown }
        scene?: { sortGroup?: (g: unknown) => void }
        world?: { entityManager?: { entities?: Map<string, unknown> } }
      }
    ).world?.entityManager?.entities
    if (entities) {
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        if (!sp.includes('1E7AA4DE')) continue
        const teachTile: [number, number] = toIsle ? [56024, 20680] : [62497, 32197]
        const base = rec.base as
          | { location?: { x: number; y: number; set?: (xy: [number, number]) => void }; offset?: unknown }
          | undefined
        if (base?.location) {
          if (typeof base.location.set === 'function') base.location.set(teachTile)
          else {
            base.location.x = teachTile[0]
            base.location.y = teachTile[1]
          }
        }
        const cMap = (b.client as unknown as { map?: { objectGroup?: unknown } }).map
        if (cMap) rec.map = cMap
        const sprite = (
          rec.visual as
            | {
                classes?: {
                  current?: {
                    sprite?: {
                      addToScene?: (g: unknown, x: number, y: number, z: number, o: unknown) => void
                      setPosition?: (x: number, y: number) => void
                    }
                  }
                }
              }
            | undefined
        )?.classes?.current?.sprite
        if (sprite?.addToScene && cMap?.objectGroup) {
          sprite.addToScene(cMap.objectGroup, teachTile[0] * 40, teachTile[1] * 40, 0, base?.offset ?? null)
        } else {
          sprite?.setPosition?.(teachTile[0] * 40, teachTile[1] * 40)
        }
      }
    }
    b.pushLog(
      toIsle
        ? 'Sailed aboard the Gypsy Shadow with Captain Edward Teach to the Isle of Despair!'
        : 'Sailed back with Captain Edward Teach to the Ashbury Docks.',
    )
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1060 && (entryLine === 48 || entryLine === 62)) {
    b.dialogueGlobalFlags.set(1024, 1)
    void b.toggleWorldPortal('462024187b09', true)
    b.activeRetailDialogue = null
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1059 && (entryLine === 4 || entryLine === 9)) {
    b.dialogueGlobalFlags.set(2266, 1)
    void b.toggleWorldPortal('a1b8402fb148', true)
    if (entryLine === 4 && b.activeRetailDialogue?.npcSourceId) {
      const combatTarget = b.activeRetailDialogue.npcSourceId
      b.activeRetailDialogue = null
      void b.attackWorldEntity(combatTarget)
      b.scheduleSync(0)
      return
    }
    b.activeRetailDialogue = null
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1049 && (entryLine === 10 || entryLine === 15)) {
    b.dialogueGlobalFlags.set(2345, 1)
    b.activeRetailDialogue = null
    void b.openRetailDialogue('dialogue/01054pelonious_schuyler.json', 'Pelonious Schuyler', 63, 1)
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1067 && entryLine === 9) {
    b.dialogueGlobalFlags.set(1056, 1)
    b.activeRetailDialogue = null
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1082 && entryLine === 7) {
    b.advanceRetailQuest(1018, 4)
    b.activeRetailDialogue = null
    await b.transitionToSubMap('Qintarra', 2030, 2007, 'Qintarra — Elven Treetop City')
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1074 && entryLine === 31 && b.activeRetailDialogue) {
    const actor = b.controller.viewModel.snapshot?.actor
    const isMaleElfOrHuman =
      String(actor?.gender ?? '').toLowerCase() !== 'female' &&
      /^(human|elf|half-elf|half elf)$/i.test(actor?.race ?? 'Human')
    b.activeRetailDialogue.nodeId = isMaleElfOrHuman ? 498 : 493
    b.scheduleSync(0)
    return
  }
  if ((scriptId === 1159 && entryLine === 5) || (scriptId === 1071 && entryLine === 17)) {
    b.activeRetailDialogue = null
    b.scheduleSync(0)
    return
  }
  if (scriptId === 2873 || scriptId === 2511 || scriptId === 2510) {
    const destinations: Record<number, { tile: readonly [number, number]; areaId: number; label: string }> =
      scriptId === 2510
        ? {
            5: { tile: [101945, 40223], areaId: 50, label: 'Isle of Thanatos — Boat Landing' },
            7: { tile: [116952, 102689], areaId: 4, label: 'Caladon Docks' },
            9: { tile: [65740, 62168], areaId: 21, label: 'Tarant Docks' },
            11: { tile: [62480, 32190], areaId: 8, label: 'Ashbury Docks' },
            13: { tile: [92075, 70089], areaId: 3, label: 'Black Root Docks' },
          }
        : {
            5: { tile: [101945, 40223], areaId: 50, label: 'Isle of Thanatos — Boat Landing' },
            7: { tile: [62499, 32206], areaId: 8, label: 'Ashbury Docks' },
            9: { tile: [65756, 62183], areaId: 21, label: 'Tarant Docks' },
            11: { tile: [116968, 102703], areaId: 4, label: 'Caladon Docks' },
            13: { tile: [92094, 70104], areaId: 3, label: 'Black Root Docks' },
          }
    const dest = destinations[entryLine]
    if (dest) {
      b.activeRetailDialogue = null
      b.discoveredAreaIds.add(dest.areaId)
      b.currentOverlandAreaId = dest.areaId
      await b.transitionToSubMap('Arcanum1-024-fixed', dest.tile[0], dest.tile[1], dest.label)
      b.pushLog(`Sailed across the southern sea to ${dest.label}!`)
      b.scheduleSync(0)
      return
    }
  }
  if (scriptId === 2969 && b.activeRetailDialogue) {
    if (entryLine === 2) {
      b.dialogueGlobalFlags.set(2730, 1)
      b.activeRetailDialogue.nodeId = 50
      b.applyRetailDialogueEffects('gf2730 1')
      b.scheduleSync(0)
      return
    }
    if (entryLine === 14) {
      b.dialogueGlobalFlags.set(2730, 1)
      void b.toggleWorldPortal('f1ebdf4079c4', true)
      b.activeRetailDialogue = null
      b.scheduleSync(0)
      return
    }
  }
  if (scriptId === 1092) {
    if (entryLine === 9 && b.activeRetailDialogue) {
      await b.playMovieTrigger('kanhua-history')
      if (b.activeRetailDialogue) b.activeRetailDialogue.nodeId = 61
      b.scheduleSync(0)
      return
    }
    if (entryLine === 7) {
      b.activeRetailDialogue = null
      b.scheduleSync(0)
      return
    }
  }
  if (scriptId === 1108) {
    if (entryLine === 20 && b.activeRetailDialogue) {
      await b.playMovieTrigger('nasrudin-history')
      if (b.activeRetailDialogue) {
        b.activeRetailDialogue.nodeId = 90
        const r90 = b.activeRetailDialogue.records.find(r => r.id === 90)
        b.activeRetailDialogue.appliedNodes.add(90)
        b.applyRetailDialogueEffects(r90?.effects)
      }
      b.scheduleSync(0)
      return
    }
    if ((entryLine === 28 || entryLine === 35) && b.activeRetailDialogue) {
      b.activeRetailDialogue.nodeId = 46
      b.scheduleSync(0)
      return
    }
    if (entryLine === 40 && b.activeRetailDialogue) {
      b.activeRetailDialogue.nodeId = 192
      b.scheduleSync(0)
      return
    }
    if (entryLine === 24) {
      b.discoveredAreaIds.add(14)
      b.activeRetailDialogue = null
      b.scheduleSync(0)
      return
    }
  }
  if (scriptId === 2098 && b.activeRetailDialogue) {
    if (entryLine === 6 || entryLine === 9) {
      b.activeRetailDialogue.nodeId = 44
      b.scheduleSync(0)
      return
    }
    if (entryLine === 53) {
      const stake = b.dialogueGlobalVariables.get(1019) ?? 1500
      b.dialogueGlobalVariables.set(1063, (b.dialogueGlobalVariables.get(1063) ?? 0) + stake)
      b.activeRetailDialogue.nodeId = 185
      b.scheduleSync(0)
      return
    }
    if (entryLine === 56) {
      b.activeRetailDialogue.nodeId = 196
      b.scheduleSync(0)
      return
    }
    if (entryLine === 59) {
      const won = b.dialogueGlobalVariables.get(1063) ?? 0
      b.activeRetailDialogue.nodeId = won >= 15000 ? 17 : 216
      b.scheduleSync(0)
      return
    }
  }
  if ((scriptId === 1171 || scriptId === 1172) && entryLine === 2) {
    b.activeRetailDialogue = null
    if (b.retailStoryState < 20) b.retailStoryState = 20
    b.advanceRetailQuest(1028, 4)
    if (scriptId === 1171) {
      b.advanceRetailQuest(1051, 4)
      b.advanceRetailQuest(1111, 2)
    } else {
      b.retailQuestStates.set(1051, 4)
      b.advanceRetailQuest(1029, 2)
    }
    await b.transitionToSubMap('Void', 1180, 1055, 'The Void — Arrival Island')
    b.pushLog(
      'At the Ring of Brodgar, Nasrudin invokes the Banishment ritual — reality tears open and hurls your party into the Void!',
    )
    b.scheduleSync(0)
    return
  }
  if (scriptId === 2630 && entryLine === 7) {
    const warvenId = b.activeRetailDialogue?.npcSourceId
    b.activeRetailDialogue = null
    b.dialogueGlobalFlags.set(2091, 1)
    b.dialogueGlobalFlags.set(2068, 1)
    b.dialogueGlobalFlags.set(2060, 1)
    b.retailQuestStates.set(1057, 4)
    const entities = (b.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } })
      .world?.entityManager?.entities
    if (entities) {
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        if ((warvenId && sp === warvenId) || sp.includes('9B69841C')) {
          rec.scriptOff = true
          ;(rec.base as { flags?: { add?: (f: string) => void } } | undefined)?.flags?.add?.('Off')
          ;(rec.base as { flags?: { add?: (f: string) => void } } | undefined)?.flags?.add?.('NoBlock')
          const iso = (
            rec.visual as { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } | undefined
          )?.classes?.current?.sprite?.iso
          if (iso) iso.visible = false
        }
      }
    }
    b.syncStoryDrivenWorldEntities()
    b.pushLog(
      "Released from its crystalline bond, the Warven fades from the Void — and Arronax's magickal prison shell shatters!",
    )
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1116 && b.activeRetailDialogue) {
    if (entryLine === 57) {
      b.activeRetailDialogue.nodeId = 108
      b.scheduleSync(0)
      return
    }
    if (entryLine === 22 || entryLine === 30) {
      if (!b.recruitedNpcNames.has('Arronax')) {
        b.recruitedNpcNames.add('Arronax')
        b.recruitedFollowerOrders.set('Arronax', 'follow')
        b.bindRecruitedFollowerEntity('Arronax')
        b.syncFollowerPositions()
        b.pushLog('Arronax, Mage of Vengeance, has joined your party!')
      }
      if (b.retailStoryState < 22) b.retailStoryState = 22
      b.advanceRetailQuest(1111, 4)
      b.advanceRetailQuest(1030, 2)
      b.syncStoryDrivenWorldEntities()
      b.activeRetailDialogue.nodeId = 655
      const r655 = b.activeRetailDialogue.records.find(r => r.id === 655)
      b.activeRetailDialogue.appliedNodes.add(655)
      b.applyRetailDialogueEffects(r655?.effects)
      b.scheduleSync(0)
      return
    }
  }
  if (scriptId === 1105) {
    if (entryLine === 103 && b.activeRetailDialogue) {
      b.activeRetailDialogue.nodeId = 103
      b.scheduleSync(0)
      return
    }
    if ((entryLine === 24 || entryLine === 32 || entryLine === 41) && b.activeRetailDialogue) {
      b.activeRetailDialogue.nodeId = 129
      const r129 = b.activeRetailDialogue.records.find(r => r.id === 129)
      b.activeRetailDialogue.appliedNodes.add(129)
      b.applyRetailDialogueEffects(r129?.effects)
      b.scheduleSync(0)
      return
    }
    if (entryLine === 18 && b.activeRetailDialogue) {
      b.activeRetailDialogue.nodeId = 688
      b.scheduleSync(0)
      return
    }
    if (entryLine === 51 && b.activeRetailDialogue) {
      b.activeRetailDialogue.nodeId = 557
      b.scheduleSync(0)
      return
    }
    if (entryLine === 53 && b.activeRetailDialogue) {
      b.retailQuestStates.set(1031, 2)
      b.activeRetailDialogue.nodeId = 358
      b.scheduleSync(0)
      return
    }
    if (entryLine === 55 && b.activeRetailDialogue) {
      b.activeRetailDialogue.nodeId = 324
      b.scheduleSync(0)
      return
    }
    if (entryLine === 68 && b.activeRetailDialogue) {
      if (!b.lootedRetailItems.some(i => i.prototypeId === 8278)) {
        b.lootedRetailItems.push({
          id: 'dlg-item-8278',
          label: 'Void Ring',
          quantity: 1,
          type: 'Armor',
          prototypeId: 8278,
        })
      }
      b.activeRetailDialogue.nodeId = 364
      b.scheduleSync(0)
      return
    }
    if (entryLine === 81) {
      const kerghanId = b.activeRetailDialogue?.npcSourceId
      b.activeRetailDialogue = null
      b.advanceRetailQuest(1030, 4)
      b.retailStoryState = 24
      void b.dispatchGameplay('adjust-gold', { delta: 0, fateDelta: 1 })
      const entities = (b.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } })
        .world?.entityManager?.entities
      if (entities) {
        for (const ent of entities.values()) {
          const rec = ent as Record<string, unknown>
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          if ((kerghanId && sp === kerghanId) || sp.includes('36A0BF2E')) {
            const critter = rec.critter as { deathTime?: number } | undefined
            if (critter) critter.deathTime = 1
            const base = rec.base as
              | { health?: { damage?: number }; flags?: { add?: (f: string) => void } }
              | undefined
            if (base?.health) base.health.damage = 32000
            base?.flags?.add?.('Flat')
            base?.flags?.add?.('NoBlock')
            const iso = (
              rec.visual as
                | { classes?: { current?: { sprite?: { iso?: { alpha?: number; angle?: number } } } } }
                | undefined
            )?.classes?.current?.sprite?.iso
            if (iso) {
              iso.alpha = 0.45
              iso.angle = -78
            }
          }
        }
      }
      const usedDevice = (b.dialogueGlobalFlags.get(2674) ?? 0) === 1 || b.hasDialogueItem(5616)
      b.pushLog(
        usedDevice
          ? 'Activated The Vendigroth Device — Kerghan the Terrible is severed from Arcanum forever! (+5000 XP)'
          : "With Kryggird's Falchion, Kerghan's bond to the mortal plane is severed forever! (+5000 XP)",
      )
      b.triggerRetailEndgameEpilogue(usedDevice ? 'vendigroth-device' : 'kryggirds-falchion')
      b.scheduleSync(0)
      return
    }
    if (entryLine === 71 || entryLine === 72) {
      const combatTarget = b.activeRetailDialogue?.npcSourceId || '36A0BF2E'
      b.activeRetailDialogue = null
      if ((b.retailQuestStates.get(1030) ?? 0) < 2) {
        b.advanceRetailQuest(1030, 2)
      }
      b.dialogueGlobalFlags.set(2066, 1)
      b.pushLog('Kerghan the Terrible rises in necrotic fury — final battle for the fate of Arcanum!')
      void b.attackWorldEntity(combatTarget)
      b.scheduleSync(0)
      return
    }
    if (entryLine === 101) {
      b.activeRetailDialogue = null
      b.advanceRetailQuest(1031, 4)
      b.retailStoryState = 24
      b.triggerRetailEndgameEpilogue('dark-alliance')
      b.scheduleSync(0)
      return
    }
  }
  if (scriptId === 1000 && b.activeRetailDialogue) {
    if (entryLine === 58) {
      b.activeRetailDialogue.nodeId = 63
      b.scheduleSync(0)
      return
    }
    if (entryLine === 60 || entryLine === 75) {
      b.applyRetailDialogueEffects('in5601')
      b.activeRetailDialogue.nodeId = 100
      const r100 = b.activeRetailDialogue.records.find(r => r.id === 100)
      b.activeRetailDialogue.appliedNodes.add(100)
      b.applyRetailDialogueEffects(r100?.effects)
      b.scheduleSync(0)
      return
    }
  }
  if (scriptId === 1825 && entryLine === 22) {
    b.activeRetailDialogue = null
    b.dialogueGlobalFlags.set(2368, 1)
    b.syncStoryDrivenWorldEntities()
    b.pushLog('Stopped the cruel gnome in Ashbury — the stray dog trots over gratefully!')
    await b.openRetailDialogue('dialogue/02911dog.json', 'Worthless Mutt', 75, 5, '4815E655', 6636)
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1113 && b.activeRetailDialogue) {
    if (entryLine === 8) {
      b.activeRetailDialogue = null
      b.scheduleSync(0)
      return
    }
    if (entryLine === 22) {
      b.applyRetailDialogueEffects('in5620')
      b.dialogueGlobalFlags.set(2065, 1)
      if (!b.recruitedNpcNames.has('Gorgoth')) {
        b.recruitedNpcNames.add('Gorgoth')
        b.recruitedFollowerOrders.set('Gorgoth', 'follow')
        b.bindRecruitedFollowerEntity('Gorgoth')
        b.syncFollowerPositions()
        b.pushLog('Gorgoth the Devourer has joined your party in the Void!')
      }
      const nextNode = b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 89) ? 89 : 101
      b.activeRetailDialogue.nodeId = nextNode
      b.scheduleSync(0)
      return
    }
  }
  if (scriptId === 1115 && b.activeRetailDialogue && entryLine === 10) {
    const hasTorian = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('torian'))
    const nextNode =
      hasTorian && b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 131)
        ? 131
        : b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 125)
          ? 125
          : 50
    b.activeRetailDialogue.nodeId = nextNode
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1650 && b.activeRetailDialogue && entryLine === 11) {
    const hasVirgil = b.recruitedNpcNames.has('Virgil')
    const nextNode =
      hasVirgil && b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 121)
        ? 121
        : b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 103)
          ? 103
          : 143
    b.activeRetailDialogue.nodeId = nextNode
    b.scheduleSync(0)
    return
  }
  if (scriptId === 2834 && b.activeRetailDialogue && entryLine === 11) {
    b.activeRetailDialogue.nodeId = b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 127)
      ? 127
      : 36
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1649 && b.activeRetailDialogue && (entryLine === 16 || entryLine === 22 || entryLine === 28)) {
    if (!b.recruitedNpcNames.has("Z'an Al'urin")) {
      b.recruitedNpcNames.add("Z'an Al'urin")
      b.recruitedFollowerOrders.set("Z'an Al'urin", 'follow')
      b.bindRecruitedFollowerEntity("Z'an Al'urin")
      b.syncFollowerPositions()
      b.pushLog("Z'an Al'urin has joined your party!")
    }
    b.activeRetailDialogue.nodeId = b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 198)
      ? 198
      : 202
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1661 && b.activeRetailDialogue && (entryLine === 13 || entryLine === 25)) {
    if (!b.recruitedNpcNames.has('Torian Kel')) {
      b.recruitedNpcNames.add('Torian Kel')
      b.recruitedFollowerOrders.set('Torian Kel', 'follow')
      b.bindRecruitedFollowerEntity('Torian Kel')
      b.syncFollowerPositions()
      b.pushLog('Torian Kel, Champion of the Derian-Ka, has joined your party!')
    }
    b.activeRetailDialogue.nodeId = b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 186)
      ? 186
      : 264
    b.scheduleSync(0)
    return
  }
  if (scriptId === 1358 && b.activeRetailDialogue && (entryLine === 18 || entryLine === 36)) {
    if (!b.recruitedNpcNames.has('Geoffrey Tarrelond-Ashe')) {
      b.recruitedNpcNames.add('Geoffrey Tarrelond-Ashe')
      b.recruitedFollowerOrders.set('Geoffrey Tarrelond-Ashe', 'follow')
      b.bindRecruitedFollowerEntity('Geoffrey Tarrelond-Ashe')
      b.syncFollowerPositions()
      b.pushLog('Geoffrey Tarrelond-Ashe has joined your party!')
    }
    b.activeRetailDialogue.nodeId = b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === 81)
      ? 81
      : 85
    b.scheduleSync(0)
    return
  }
  if (!b.retailScriptIndex) {
    b.retailScriptIndex = new Map()
    try {
      const idxRes = await fetch('asset://scripts/script-index.json')
      if (idxRes.ok) {
        const rows = (await idxRes.json()) as { originalId?: number; editableSource?: string }[]
        if (Array.isArray(rows)) {
          for (const row of rows) {
            if (typeof row.originalId === 'number' && typeof row.editableSource === 'string') {
              b.retailScriptIndex.set(row.originalId, row.editableSource)
            }
          }
        }
      }
    } catch {}
  }
  const scriptPath = b.retailScriptIndex.get(scriptId)
  if (!scriptPath) {
    b.activeRetailDialogue = null
    b.scheduleSync(0)
    return
  }
  try {
    const res = await fetch(`asset://${scriptPath}`)
    if (!res.ok) {
      b.activeRetailDialogue = null
      b.scheduleSync(0)
      return
    }
    const src = await res.text()
    const entryMap = new Map<number, string>()
    const fnBlocks = new Map<string, { line: number; body: string }>()
    const fnRe = /\/\/ Original entry line(\d+)\.\s*function\s+([A-Za-z0-9_]+)\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g
    let m: RegExpExecArray | null
    while ((m = fnRe.exec(src)) !== null) {
      const lineNo = Number(m[1])
      const fnName = m[2]!
      const body = m[3]!
      entryMap.set(lineNo, fnName)
      fnBlocks.set(fnName, { line: lineNo, body })
    }
    const intel = b.controller.viewModel.snapshot?.actor.attributes?.intelligence ?? 8
    let curFn = entryMap.get(entryLine)
    let nextDialogNode: number | null = null
    let sawRunAway = false
    for (let step = 0; step < 24 && curFn; step++) {
      const blk = fnBlocks.get(curFn)
      if (!blk) break
      const gfM = /ctx\.game\.actions\.setGlobalFlag\((\d+),\s*(\d+)\)/.exec(blk.body)
      if (gfM) b.dialogueGlobalFlags.set(Number(gfM[1]), Number(gfM[2]))
      const dlgM = /ctx\.game\.actions\.dialog\((\d+)\)/.exec(blk.body)
      if (dlgM) {
        nextDialogNode = Number(dlgM[1])
        break
      }
      if (blk.body.includes('actionRunTo') || blk.body.includes('setDayStandpoint')) {
        sawRunAway = true
      }
      if (blk.body.includes('return flow.skipDefault()') || blk.body.includes('return flow.runDefault()')) {
        break
      }
      if (blk.body.includes('ctx.game.conditions.le(')) {
        const jumps = [...blk.body.matchAll(/flow\.jump\(([A-Za-z0-9_]+)\)/g)].map(j => j[1]!)
        const leThrM = /ctx\.game\.conditions\.le\([^,]+,\s*(-?\d+)\)/.exec(blk.body)
        const thr = leThrM ? Number(leThrM[1]) : 4
        curFn = intel <= thr ? jumps[0] : (jumps[1] ?? jumps[0])
        continue
      }
      const jumpM = /flow\.jump\(([A-Za-z0-9_]+)\)/.exec(blk.body)
      if (jumpM) {
        curFn = jumpM[1]!
        continue
      }
      curFn = entryMap.get(blk.line + 1)
    }
    if (sawRunAway && b.activeRetailDialogue?.npcSourceId) {
      const entities = (
        b.client as unknown as {
          world?: { entityManager?: { entities?: Map<string, unknown> } }
          map?: {
            getSectorFromLocation?: (loc: unknown) => {
              getTileFromLocation?: (loc: unknown) => unknown
              removeEntityFromTile?: (tile: unknown, ent: unknown) => void
            } | null
          }
        }
      ).world?.entityManager?.entities
      const cMap = (
        b.client as unknown as {
          map?: {
            getSectorFromLocation?: (loc: unknown) => {
              getTileFromLocation?: (loc: unknown) => unknown
              removeEntityFromTile?: (tile: unknown, ent: unknown) => void
            } | null
          }
        }
      ).map
      if (entities) {
        for (const ent of entities.values()) {
          const rec = ent as Record<string, unknown>
          const sp = String(rec.sourcePath ?? '')
          if (
            sp === b.activeRetailDialogue.npcSourceId ||
            (scriptId === 1041 && (sp.includes('326EEB5C') || sp.includes('326EEB53') || sp.includes('326EEB59')))
          ) {
            const b = rec.base as { location?: unknown; flags?: { add?: (f: string) => void } } | undefined
            b?.flags?.add?.('Off')
            b?.flags?.add?.('NoBlock')
            if (b?.location && cMap?.getSectorFromLocation) {
              const sec = cMap.getSectorFromLocation(b.location)
              const tile = sec?.getTileFromLocation?.(b.location)
              if (tile) sec?.removeEntityFromTile?.(tile, rec)
            }
            const spr = (
              rec.visual as { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } | undefined
            )?.classes?.current?.sprite
            if (spr?.iso) spr.iso.visible = false
          }
        }
      }
    }
    if (nextDialogNode && b.activeRetailDialogue) {
      b.activeRetailDialogue.nodeId = nextDialogNode
    } else {
      b.activeRetailDialogue = null
    }
  } catch {
    b.activeRetailDialogue = null
  }
  b.scheduleSync(0)
}

export function openRetailDialogue(b: AuthoritativeGuiBridge, 
  dlgPath: string,
  npcName: string,
  reaction = 63,
  level = 1,
  npcSourceId?: string,
  npcNameIndex?: number | null,
): Promise<boolean> {
  if (typeof fetch !== 'function') return Promise.resolve(false)
  return fetch(`asset://${dlgPath}`)
    .then(res => (res.ok ? res.json() : null))
    .then(async (raw: unknown) => {
      const doc = raw as { records?: unknown[] } | null
      if (b.disposed || !doc || !Array.isArray(doc.records)) return false
      const baseRecords = doc.records.filter(
        (
          r,
        ): r is {
          id: number
          kind: 'npc' | 'pc'
          text: string
          femaleText?: string
          speechIdText?: string
          gender?: 0 | 1 | null
          rawFields?: readonly string[]
          iq: number
          target: number
          conditions?: string
          effects?: string
        } => {
          if (!r || typeof r !== 'object') return false
          const rec = r as Record<string, unknown>
          return (
            typeof rec.id === 'number' && (rec.kind === 'npc' || rec.kind === 'pc') && typeof rec.text === 'string'
          )
        },
      )
      const records = await applyDialogueLocaleOverlay(dlgPath, baseRecords)
      if (b.disposed) return false
      const firstNpc = records.find(r => r.kind === 'npc')
      if (!firstNpc) return false
      const metBefore = b.metDialoguePaths.has(dlgPath)
      b.metDialoguePaths.add(dlgPath)
      let entryNode = firstNpc
      if (
        dlgPath.includes('01046magnus') &&
        [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('magnus'))
      ) {
        entryNode = records.find(r => r.kind === 'npc' && r.id === 400) ?? firstNpc
      } else if (dlgPath.includes('01060captbatesguard')) {
        if (b.retailStoryState <= 1 && (b.dialogueGlobalFlags.get(1024) ?? 0) === 0) {
          entryNode = records.find(r => r.kind === 'npc' && r.id === 390) ?? firstNpc
        } else {
          entryNode = records.find(r => r.kind === 'npc' && r.id === 1) ?? firstNpc
        }
      } else if (dlgPath.includes('01047gilbertbatesdialogue')) {
        const targetId = metBefore
          ? 490
          : (b.retailQuestStates.get(1040) ?? 0) === 4
            ? 1
            : (b.dialogueGlobalFlags.get(1007) ?? 0) === 1 || (b.dialogueGlobalFlags.get(1010) ?? 0) === 1
              ? 320
              : 250
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01061edward_teach')) {
        const targetId =
          (b.dialogueGlobalFlags.get(1030) ?? 0) === 1
            ? 504
            : (b.dialogueGlobalFlags.get(1031) ?? 0) === 1
              ? 483
              : (b.dialogueGlobalFlags.get(1029) ?? 0) === 1
                ? 475
                : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01076myrthdialogue')) {
        const targetId = metBefore ? 24 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01073silver_lady')) {
        const targetId = (b.dialogueGlobalFlags.get(1098) ?? 0) === 1 ? 97 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01074raven')) {
        const targetId = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('raven')) ? 1040 : 50
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('02873pcboatdialog')) {
        const ownsBoat =
          (b.dialogueGlobalFlags.get(2473) ?? 0) === 1 ||
          (b.dialogueGlobalFlags.get(2670) ?? 0) === 1 ||
          (b.dialogueGlobalFlags.get(2550) ?? 0) === 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === (ownsBoat ? 5 : 1)) ?? firstNpc
      } else if (dlgPath.includes('02511thanatos_ship_wheel_teleports')) {
        entryNode = records.find(r => r.kind === 'npc' && r.id === 5) ?? firstNpc
      } else if (dlgPath.includes('02510petes_ship_wheel_teleports')) {
        const ownsPeteBoat = (b.dialogueGlobalFlags.get(2550) ?? 0) === 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === (ownsPeteBoat ? 5 : 1)) ?? firstNpc
      } else if (dlgPath.includes('02098killian_drake')) {
        const targetId = metBefore ? 330 : 241
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01163ed_teach2')) {
        const targetId = (b.dialogueGlobalFlags.get(2473) ?? 0) === 1 ? 146 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01092kanhua')) {
        const targetId = (b.dialogueGlobalFlags.get(2039) ?? 0) === 1 ? 323 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01108nasrudin')) {
        const targetId =
          (b.dialogueGlobalFlags.get(2039) ?? 0) === 1
            ? 690
            : (b.retailQuestStates.get(1051) ?? 0) === 2
              ? (b.dialogueGlobalFlags.get(2027) ?? 0) === 1
                ? 565
                : 559
              : (b.retailQuestStates.get(1053) ?? 0) === 2
                ? 540
                : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01921pelojian')) {
        const awakened =
          (b.retailQuestStates.get(1139) ?? 0) >= 2 ||
          (b.dialogueGlobalFlags.get(2552) ?? 0) === 1 ||
          b.hasDialogueItem(2848)
        const targetId = (b.dialogueGlobalFlags.get(2553) ?? 0) === 1 ? 52 : awakened ? 1 : 52
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('02630warven')) {
        const lf1 = b.dialogueLocalFlags.get(dlgPath)?.get(1) ?? 0
        const targetId = lf1 === 1 ? 50 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01116arronax')) {
        const freed =
          (b.dialogueGlobalFlags.get(2068) ?? 0) === 1 || (b.dialogueGlobalFlags.get(2091) ?? 0) === 1
        const lf19 = b.dialogueLocalFlags.get(dlgPath)?.get(19) ?? 0
        const targetId = b.recruitedNpcNames.has('Arronax')
          ? 760
          : freed
            ? lf19 === 1
              ? 671
              : metBefore
                ? 750
                : 600
            : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01105kerghan')) {
        const targetId = (b.retailQuestStates.get(1031) ?? 0) >= 2 ? 395 : metBefore ? 495 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01000praetor')) {
        const targetId = metBefore ? 93 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01009mayor_blackroot')) {
        const targetId =
          metBefore && (b.retailQuestStates.get(1005) ?? 0) === 0 && (b.retailQuestStates.get(1000) ?? 0) === 2
            ? 30
            : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01653torian_kel_skeleton')) {
        const targetId = b.hasDialogueItem(3619) ? 24 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01661torian_kel')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('torian'))
        const targetId = inParty ? 264 : metBefore ? 21 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('02911dog')) {
        const inParty = [...b.recruitedNpcNames].some(
          n => n.toLowerCase().includes('mutt') || n.toLowerCase().includes('dog'),
        )
        const targetId = inParty ? 20 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('02886jayna')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('jayna'))
        const targetId = inParty ? 210 : metBefore ? 289 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01013dante')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('dante'))
        const targetId = inParty ? 220 : metBefore ? 255 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01358geoffrey')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('geoffrey'))
        const targetId = inParty ? 85 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01650vollinger')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('vollinger'))
        const targetId = inParty ? 260 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('02834sebastian')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('sebastian'))
        const targetId = inParty ? 36 : metBefore ? 371 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01677franklin')) {
        const inParty = [...b.recruitedNpcNames].some(
          n => n.toLowerCase().includes('franklin') || n.toLowerCase().includes('payne'),
        )
        const targetId = inParty ? 409 : metBefore ? 404 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01649zan')) {
        const inParty = [...b.recruitedNpcNames].some(
          n => n.toLowerCase().includes('zan') || n.toLowerCase().includes("z'an"),
        )
        const targetId = inParty ? 202 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01113gorgoth')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('gorgoth'))
        const targetId = inParty ? 101 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01114kraka')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('kraka'))
        const targetId = inParty ? 260 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      } else if (dlgPath.includes('01115bane')) {
        const inParty = [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('bane'))
        const targetId = inParty ? 320 : 1
        entryNode = records.find(r => r.kind === 'npc' && r.id === targetId) ?? firstNpc
      }
      const snapActor = b.controller.viewModel.snapshot?.actor
      const wearingFormalAttire = b
        .getUnifiedInventoryItems()
        .some(it => Boolean(it.equippedSlot) && /smoking jacket|fine suit|elegant dress|fancy dress/i.test(it.label))
      const repDelta = (snapActor?.reputations ?? []).reduce((sum, r) => {
        const s = typeof r === 'string' ? r.toLowerCase() : ''
        if (/hero|savior|champion|friend|blessed/i.test(s)) return sum + 5
        if (/butcher|murder|criminal|thief|villain|cursed/i.test(s)) return sum - 10
        return sum
      }, 0)
      // Resolve live `.oamod` NPC level, base reaction, and alignment from world entity when available
      let resolvedNpcLevel = level
      let resolvedBaseReaction = reaction
      let resolvedNpcAlignment = 0
      const entitiesMap = (
        b.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } }; map?: unknown }
      ).world?.entityManager?.entities
      if (entitiesMap && typeof entitiesMap.values === 'function') {
        for (const ent of entitiesMap.values()) {
          const rec = ent as Record<string, unknown>
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          const matched =
            (npcSourceId && (sp === npcSourceId || sp.includes(npcSourceId))) ||
            (!npcSourceId &&
              (rec.base as { type?: string } | undefined)?.type === 'Npc' &&
              b.resolveEntityDisplayName(rec).toLowerCase() === npcName.toLowerCase())
          if (!matched) continue
          const oamodNpc = resolveOamodEntityCombatRecord(b, rec, npcName)
          if (oamodNpc.fromOamodPrototype) {
            resolvedNpcLevel = oamodNpc.level
          }
          const npcComp = rec.npc as { reactionBase?: number } | undefined
          if (typeof npcComp?.reactionBase === 'number' && npcComp.reactionBase > 0) {
            resolvedBaseReaction = npcComp.reactionBase
          }
          const critStats = (rec.critter as { stats?: { alignment?: number } } | undefined)?.stats
          if (typeof critStats?.alignment === 'number') {
            resolvedNpcAlignment = critStats.alignment
          }
          break
        }
      }
      const persistedReaction = b.npcReactions.get(npcSourceId || npcName)
      const queuedFate = snapActor?.queuedFateAction ?? null
      const forceGoodReaction = queuedFate === 'good-reaction' || queuedFate === 'reaction-boost'
      const computedReaction = computeOracleNpcReaction({
        baseReaction: persistedReaction ?? resolvedBaseReaction,
        beauty: snapActor?.attributes.beauty ?? 8,
        wearingFormalAttire,
        pcAlignment: b.pcAlignment,
        npcAlignment: resolvedNpcAlignment,
        pcRace: snapActor?.race,
        reputationDelta: persistedReaction !== undefined ? 0 : repDelta,
        forceGoodReaction,
      })
      const finalReaction =
        persistedReaction !== undefined && !forceGoodReaction ? persistedReaction : computedReaction.reaction
      b.npcReactions.set(npcSourceId || npcName, finalReaction)
      if (forceGoodReaction) {
        void b.dispatchGameplay('fate-consume', { action: queuedFate }).catch(() => {})
        b.pushLog(`Fate Point spent — Force Good Reaction boosted ${npcName} to ${computedReaction.reaction} (${computedReaction.band})!`)
      }
      b.activeRetailDialogue = {
        dlgPath,
        npcName,
        ...(npcSourceId ? { npcSourceId } : {}),
        ...(npcNameIndex !== undefined ? { npcNameIndex } : {}),
        metBefore,
        reaction: finalReaction,
        level: resolvedNpcLevel,
        records,
        appliedNodes: new Set(),
        nodeId: entryNode.id,
      }
      b.activeRetailDialogue.appliedNodes.add(entryNode.id)
      b.applyRetailDialogueEffects(entryNode.effects)
      if (metBefore && b.activeRetailDialogue) {
        const preview = b.resolveRetailDialogueNode()
        if (preview && preview.options.length === 0) {
          b.activeRetailDialogue = { ...b.activeRetailDialogue, metBefore: false }
        }
      }
      b.lastPlayedDialogueVoiceKey = ''
      b.activeBottomDrum = 'dialogPanel'
      b.showMessageLogInDrum = false
      syncActiveRetailDialogueVoice(b)
      b.scheduleSync(0)
      return true
    })
    .catch(() => false)
}

export function maybeTriggerCrashSiteOpeningDialogue(b: AuthoritativeGuiBridge): void {
  const snap = b.controller.viewModel.snapshot as
    | { mapId?: string; actor?: { location?: readonly [number, number] } }
    | null
    | undefined
  const clientMap = (b.client as unknown as { map?: { id?: string; name?: string } }).map
  const mapName = snap?.mapId || clientMap?.id || clientMap?.name || ''
  if (mapName) b.ensureMapDialogueBindings(mapName)
  if (
    b.openingVirgilTriggered ||
    b.disposed ||
    b.activeWindow !== 'none' ||
    (typeof window !== 'undefined' && (window as unknown as { __OPENARCANUM_LOADING_SAVE__?: boolean }).__OPENARCANUM_LOADING_SAVE__)
  )
    return
  if (mapName !== 'Arcanum1-024-fixed') return
  const snapLoc = snap?.actor?.location
  if (snapLoc && (snapLoc[0] !== 0 || snapLoc[1] !== 0) && Math.hypot(snapLoc[0] - 82590, snapLoc[1] - 92956) > 40)
    return
  b.hideCrashSitePregenTemplates()
  if (!b.lootedRetailItems.some(i => i.prototypeId === 2804) && !b.hasDialogueItem(2804)) {
    b.lootedRetailItems.push({
      id: 'quest-strange-ring-2804',
      label: 'Strange Silver Ring',
      quantity: 1,
      type: 'Armor',
      prototypeId: 2804,
    })
  }
  b.openingVirgilTriggered = true
  void b.openRetailDialogue('dialogue/01324virgil.json', 'Virgil', 63, 1, '63CD9DA0')
}

export function hideCrashSitePregenTemplates(b: AuthoritativeGuiBridge): void {
  const entities = (
    b.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } }; player?: unknown }
  ).world?.entityManager?.entities
  if (!entities || typeof entities.values !== 'function') return
  for (const ent of entities.values()) {
    if (!ent || ent === b.client.player) continue
    const rec = ent as {
      scriptOff?: boolean
      base?: { type?: string; flags?: { add?: (f: string) => void } }
      critter?: { descUnknown?: number; deathTime?: number }
      container?: { visible?: boolean }
      sprite?: { visible?: boolean }
      displayObject?: { visible?: boolean }
    }
    const descId = rec.critter?.descUnknown ?? 0
    if (rec.base?.type === 'Npc' && descId >= 30294 && descId <= 30306 && (rec.critter?.deathTime ?? 0) === 0) {
      rec.scriptOff = true
      rec.base.flags?.add?.('Off')
      const iso = (rec as { visual?: { classes?: { current?: { sprite?: { iso?: { visible?: boolean } } } } } })
        .visual?.classes?.current?.sprite?.iso
      if (iso) iso.visible = false
    }
  }
}

export function evaluateRetailDialogueConditions(b: AuthoritativeGuiBridge, 
  condStr: string | undefined,
  dlg: NonNullable<AuthoritativeGuiBridge['activeRetailDialogue']>,
): boolean {
  if (!condStr || !condStr.trim()) return true
  const actor = b.controller.viewModel.snapshot?.actor
  const fateCritSuccess = actor?.queuedFateAction === 'critical-success'
  const attrVal = (key: string, fallback = 8) =>
    ((actor?.attributes as Record<string, number | undefined> | undefined)?.[key] ?? fallback) +
    (b.allocatedAttributeBonuses.get(key) ?? 0) +
    (fateCritSuccess && (key === 'charisma' || key === 'intelligence') ? 12 : 0)
  const charisma = attrVal('charisma', 8) + (dlg.reaction >= 70 ? 2 : 0)
  const gold = actor?.gold ?? 0
  const localMap = b.dialogueLocalFlags.get(dlg.dlgPath)
  const clauses = condStr
    .split(',')
    .map(c => c.trim())
    .filter(Boolean)
  for (const clause of clauses) {
    const meM = /^me\s+(\d+)$/i.exec(clause)
    if (meM) {
      const want = Number(meM[1]) === 1
      if (dlg.metBefore !== want) return false
      continue
    }
    const reM = /^re\s*(-?\d+)$/i.exec(clause)
    if (reM) {
      const thr = Number(reM[1])
      if (thr > 0 && dlg.reaction < thr) return false
      if (thr < 0 && dlg.reaction > -thr) return false
      continue
    }
    const gfM = /^gf\s*(\d+)\s+(\d+)$/i.exec(clause)
    if (gfM) {
      if ((b.dialogueGlobalFlags.get(Number(gfM[1])) ?? 0) !== Number(gfM[2])) return false
      continue
    }
    const gvM = /^gv\s*(\d+)\s+(-?\d+)$/i.exec(clause)
    if (gvM) {
      if ((b.dialogueGlobalVariables.get(Number(gvM[1])) ?? 0) !== Number(gvM[2])) return false
      continue
    }
    const lfM = /^(?:lf|lc)\s*(\d+)\s+(\d+)$/i.exec(clause)
    if (lfM) {
      const keyOffset = clause.toLowerCase().startsWith('lc') ? 1000 : 0
      if ((localMap?.get(keyOffset + Number(lfM[1])) ?? 0) !== Number(lfM[2])) return false
      continue
    }
    const ssM = /^ss\s*(-?\d+)$/i.exec(clause)
    if (ssM) {
      const thr = Number(ssM[1])
      if (thr < 0 && b.retailStoryState > -thr) return false
      if (thr >= 0 && b.retailStoryState < thr) return false
      continue
    }
    const quM = /^(?:qu|qb|qa)\s*(\d+)\s+(-?\d+)$/i.exec(clause)
    if (quM) {
      const qId = Number(quM[1])
      const want = Number(quM[2])
      const cur = b.retailQuestStates.get(qId) ?? 0
      const op = clause.slice(0, 2).toLowerCase()
      if (op === 'qb') {
        if (want >= 0 && cur > want) return false
      } else if (op === 'qa') {
        if (cur < want) return false
      } else if (cur !== want) {
        return false
      }
      continue
    }
    const paM = /^pa\s*(-?\d+)$/i.exec(clause)
    if (paM) {
      const rawCode = Number(paM[1])
      const absCode = Math.abs(rawCode)
      const comps = b.latestCompanions?.companions ?? []
      const inParty =
        absCode === 6409
          ? b.recruitedNpcNames.has('Virgil') || comps.some(c => c.label.toLowerCase().includes('virgil'))
          : absCode === 6612
            ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('sogg')) ||
              comps.some(c => c.label.toLowerCase().includes('sogg'))
            : absCode === 6411
              ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('magnus')) ||
                comps.some(c => c.label.toLowerCase().includes('magnus'))
              : absCode === 6410
                ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('thorvald')) ||
                  comps.some(c => c.label.toLowerCase().includes('thorvald'))
                : absCode === 6616
                  ? [...b.recruitedNpcNames].some(
                      n => n.toLowerCase().includes('torian') || n.toLowerCase().includes('chukka'),
                    ) ||
                    comps.some(
                      c => c.label.toLowerCase().includes('torian') || c.label.toLowerCase().includes('chukka'),
                    )
                  : absCode === 6426
                    ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('raven')) ||
                      comps.some(c => c.label.toLowerCase().includes('raven'))
                    : absCode === 6412 || absCode === 6557
                      ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('loghaire')) ||
                        comps.some(c => c.label.toLowerCase().includes('loghaire'))
                      : absCode === 6436
                        ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('arronax')) ||
                          comps.some(c => c.label.toLowerCase().includes('arronax'))
                        : absCode === 6577
                          ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('geoffrey')) ||
                            comps.some(c => c.label.toLowerCase().includes('geoffrey'))
                          : absCode === 6613
                            ? [...b.recruitedNpcNames].some(
                                n => n.toLowerCase().includes('zan') || n.toLowerCase().includes("z'an"),
                              ) || comps.some(c => c.label.toLowerCase().includes('zan'))
                            : absCode === 6449
                              ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('bane'))
                              : absCode === 6550
                                ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('gorgoth'))
                                : absCode === 6551
                                  ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('kraka'))
                                  : absCode === 6708
                                    ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('jayna'))
                                    : absCode === 6408
                                      ? [...b.recruitedNpcNames].some(n => n.toLowerCase().includes('dante'))
                                      : absCode === 6636
                                        ? [...b.recruitedNpcNames].some(
                                            n => n.toLowerCase().includes('mutt') || n.toLowerCase().includes('dog'),
                                          )
                                        : absCode === 6614
                                          ? [...b.recruitedNpcNames].some(n =>
                                              n.toLowerCase().includes('vollinger'),
                                            )
                                          : absCode === 6650
                                            ? [...b.recruitedNpcNames].some(n =>
                                                n.toLowerCase().includes('sebastian'),
                                              )
                                            : absCode === 6617
                                              ? [...b.recruitedNpcNames].some(
                                                  n =>
                                                    n.toLowerCase().includes('franklin') ||
                                                    n.toLowerCase().includes('payne'),
                                                )
                                              : false
      if (rawCode > 0 && !inParty) return false
      if (rawCode < 0 && inParty) return false
      continue
    }
    const waM = /^wa\s*(-?\d+)$/i.exec(clause)
    if (waM) {
      const rawWa = Number(waM[1])
      let isWaiting = false
      for (const [fName, ord] of b.recruitedFollowerOrders.entries()) {
        if (
          dlg.npcName.toLowerCase().includes(fName.toLowerCase()) ||
          fName.toLowerCase().includes(dlg.npcName.toLowerCase())
        ) {
          isWaiting = ord === 'wait'
          break
        }
      }
      if (rawWa > 0 && !isWaiting) return false
      if (rawWa < 0 && isWaiting) return false
      continue
    }
    const taM = /^ta\s*(-?\d+)$/i.exec(clause)
    if (taM) {
      const thr = Number(taM[1])
      const signedApt = b.controller.viewModel.aptitude
      const techApt = Math.max(0, -signedApt)
      if (thr > 0 && techApt < thr) return false
      if (thr < 0 && techApt > -thr) return false
      continue
    }
    const maM = /^ma\s*(-?\d+)$/i.exec(clause)
    if (maM) {
      const thr = Number(maM[1])
      const signedApt = b.controller.viewModel.aptitude
      const magApt = Math.max(0, signedApt)
      if (thr > 0 && magApt < thr) return false
      if (thr < 0 && magApt > -thr) return false
      continue
    }
    const rpM = /^rp\s*(-?\d+)$/i.exec(clause)
    if (rpM) {
      const rawRp = Number(rpM[1])
      const absRp = Math.abs(rawRp)
      const hasRep = (b.dialogueGlobalFlags.get(3000 + absRp) ?? 0) === 1
      if (rawRp > 0 && !hasRep) return false
      if (rawRp < 0 && hasRep) return false
      continue
    }
    const raM = /^ra\s*(-?\d+)$/i.exec(clause)
    if (raM) {
      const rawRace = Number(raM[1])
      const absRace = Math.abs(rawRace)
      const raceName = (actor?.race ?? 'Human').toLowerCase()
      const raceCode = raceName.includes('dwarf')
        ? 2
        : raceName.includes('half-elf') || raceName.includes('half elf')
          ? 4
          : raceName.includes('elf')
            ? 3
            : raceName.includes('gnome')
              ? 5
              : raceName.includes('halfling')
                ? 6
                : raceName.includes('half-orc') || raceName.includes('half orc')
                  ? 7
                  : raceName.includes('ogre')
                    ? 8
                    : 1
      if (rawRace > 0 && raceCode !== absRace) return false
      if (rawRace < 0 && raceCode === absRace) return false
      continue
    }
    const psM = /^ps\s*(-?\d+)$/i.exec(clause)
    if (psM) {
      const thr = Number(psM[1])
      const snapRanks = (actor?.skills as Record<string, { ranks?: number }> | undefined)?.persuasion?.ranks ?? 0
      const effPs =
        Math.max(b.persuasionQuarterRanks, snapRanks * 4) + Math.max(0, Math.floor((charisma - 8) / 2)) * 2
      if (thr > 0 && effPs < thr) return false
      if (thr < 0 && effPs > -thr) return false
      continue
    }
    const haM = /^ha\s*(-?\d+)$/i.exec(clause)
    if (haM) {
      const thr = Number(haM[1])
      const snapRanks = (actor?.skills as Record<string, { ranks?: number }> | undefined)?.haggle?.ranks ?? 0
      const effHa = snapRanks * 4 + Math.max(0, Math.floor((charisma - 8) / 2)) * 2
      if (thr > 0 && effHa < thr) return false
      if (thr < 0 && effHa > -thr) return false
      continue
    }
    const inM = /^in\s*(-?\d+)$/i.exec(clause)
    if (inM) {
      const rawIn = Number(inM[1])
      if (rawIn > 0) {
        if (!b.hasDialogueItem(rawIn)) return false
      } else if (rawIn < 0) {
        const wantId = Math.abs(rawIn)
        // In Arcanum `.dlg`, `in -<proto>` checks if the NPC carries `<proto>` (or fallback negation if NPC has no inventory)
        let npcHasItem: boolean | null = null
        const ents = (b.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } }).world
          ?.entityManager?.entities
        if (ents && dlg.npcSourceId) {
          for (const ent of ents.values()) {
            const rec = ent as Record<string, unknown>
            const sp = String(rec.sourcePath ?? rec.id ?? '')
            if (sp === dlg.npcSourceId || sp.includes(dlg.npcSourceId)) {
              const npcInv = b.buildRetailEntityLoot(rec, `${sp}:dlgcheck`)
              npcHasItem = npcInv.some(
                it => it.prototypeId === wantId || it.prototypeId === wantId + 20 || it.id.includes(String(wantId)),
              )
              break
            }
          }
        }
        if (npcHasItem !== null) {
          if (!npcHasItem) return false
        } else if (b.hasDialogueItem(wantId)) {
          return false
        }
      }
      continue
    }
    const niM = /^ni\s*(\d+)$/i.exec(clause)
    if (niM) {
      if (b.hasDialogueItem(Number(niM[1]))) return false
      continue
    }
    const chM = /^ch\s*(-?\d+)$/i.exec(clause)
    if (chM) {
      const thr = Number(chM[1])
      if (thr > 0 && charisma < thr) return false
      if (thr < 0 && charisma > -thr) return false
      continue
    }
    const statM = /^(st|dx|cn|be|iq|wp|pe)\s*(-?\d+)$/i.exec(clause)
    if (statM) {
      const keyMap: Record<string, string> = {
        st: 'strength',
        dx: 'dexterity',
        cn: 'constitution',
        be: 'beauty',
        iq: 'intelligence',
        wp: 'willpower',
        pe: 'perception',
      }
      const curStat = attrVal(keyMap[statM[1]!.toLowerCase()] ?? 'intelligence', 8)
      const thr = Number(statM[2])
      if (thr > 0 && curStat < thr) return false
      if (thr < 0 && curStat > -thr) return false
      continue
    }
    const ruM = /^ru\s*(-?\d+)$/i.exec(clause)
    if (ruM) {
      const rawRumor = Number(ruM[1])
      const hasRumor = b.knownRumorIds.has(Math.abs(rawRumor))
      if (rawRumor > 0 && !hasRumor) return false
      if (rawRumor < 0 && hasRumor) return false
      continue
    }
    const goldM = /^\$\$\s*(-?\d+)$/.exec(clause)
    if (goldM) {
      const thr = Number(goldM[1])
      if (thr > 0 && gold < thr) return false
      if (thr < 0 && gold > -thr) return false
      continue
    }
    const naM = /^na\s*(-?\d+)$/i.exec(clause)
    if (naM) {
      const thr = Number(naM[1])
      const align = b.pcAlignment ?? (actor as { alignment?: number } | undefined)?.alignment ?? 0
      if (align > thr) return false
      continue
    }
    const alM = /^al\s*(-?\d+)$/i.exec(clause)
    if (alM) {
      const thr = Number(alM[1])
      const align = b.pcAlignment ?? (actor as { alignment?: number } | undefined)?.alignment ?? 0
      if (thr >= 0 && align < thr) return false
      if (thr < 0 && align > thr) return false
      continue
    }
    const leM = /^le\s*(-?\d+)$/i.exec(clause)
    if (leM) {
      const thr = Number(leM[1])
      const lv = actor?.level ?? 1
      if (thr > 0 && lv < thr) return false
      if (thr < 0 && lv > -thr) return false
      continue
    }
    const foM = /^fo\s*(-?\d+)$/i.exec(clause)
    if (foM) {
      const thr = Number(foM[1])
      const count = b.recruitedNpcNames.size
      if (thr > 0 && count < thr) return false
      if (thr < 0 && count > -thr) return false
      continue
    }
    const skM = /^sk\s*(\d+)\s+(-?\d+)$/i.exec(clause)
    if (skM) {
      const skIdx = Number(skM[1])
      const thr = Number(skM[2])
      const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]
      const effQuarterRanks = skMeta
        ? b.getEffectiveSkillState(skMeta.id).ranks * 4
        : skIdx === 9
          ? b.persuasionQuarterRanks
          : 0
      if (thr > 0 && effQuarterRanks < thr) return false
      if (thr < 0 && effQuarterRanks > -thr) return false
      continue
    }
    const rqM = /^rq\s*(\d+)(?:\s+(-?\d+))?$/i.exec(clause)
    if (rqM) {
      const rqId = Number(rqM[1])
      const want = rqM[2] !== undefined ? Number(rqM[2]) : 1
      const hasRumor = b.knownRumorIds.has(rqId) || (b.retailQuestStates.get(rqId) ?? 0) >= Math.max(1, want)
      if (want > 0 && !hasRumor) return false
      if (want <= 0 && hasRumor) return false
      continue
    }
    const scM = /^sc\s*(-?\d+)$/i.exec(clause)
    if (scM) {
      const rawSc = Number(scM[1])
      const absSc = Math.abs(rawSc)
      const known =
        b.learnedSpellIds.has(absSc) ||
        [...b.learnedFoundSchematicIds].some(id => id.includes(String(absSc)))
      if (rawSc > 0 && !known) return false
      if (rawSc < 0 && known) return false
      continue
    }
    const arM = /^(?:ar|ia)\s*(-?\d+)$/i.exec(clause)
    if (arM) {
      const rawArea = Number(arM[1])
      const known = b.discoveredAreaIds.has(Math.abs(rawArea))
      if (rawArea > 0 && !known) return false
      if (rawArea < 0 && known) return false
      continue
    }
    const trM = /^tr\s*(\d+)\s+(-?\d+)$/i.exec(clause)
    if (trM) {
      const skillIdx = Number(trM[1])
      const wantTier = Number(trM[2])
      const skMeta = TROIKA_SKILL_BY_INDEX[skillIdx]
      const curTier = skMeta
        ? b.getEffectiveSkillState(skMeta.id).tierNum
        : (skillIdx === 8 || skillIdx === 9 || skillIdx === 11) && b.persuasionQuarterRanks >= 12
          ? 3
          : 0
      if (wantTier > 0 && curTier < wantTier) return false
      if (wantTier < 0 && curTier > -wantTier) return false
      continue
    }
  }
  return true
}

export function resolveRetailDialogueNode(b: AuthoritativeGuiBridge): {
  readonly npcName: string
  readonly reaction: number
  readonly level: number
  readonly npcText: string
  readonly options: readonly {
    readonly id: number
    readonly text: string
    readonly target: number
    readonly effects?: string
    readonly checkTags?: readonly string[]
    readonly barter?: boolean
    readonly newspaper?: boolean
    readonly healService?: boolean
    readonly identifyService?: boolean
  }[]
} | null {
  const dlg = b.activeRetailDialogue
  if (!dlg) {
    syncActiveRetailDialogueVoice(b)
    return null
  }
  const idx = dlg.records.findIndex(r => r.id === dlg.nodeId && r.kind === 'npc')
  if (idx < 0) return null
  const npcRec = dlg.records[idx]!
  if (!dlg.appliedNodes.has(npcRec.id)) {
    dlg.appliedNodes.add(npcRec.id)
    b.applyRetailDialogueEffects(npcRec.effects)
    if (!b.activeRetailDialogue) return null
  }
  const actor = b.controller.viewModel.snapshot?.actor
  const isFemale = String(actor?.gender ?? '').toLowerCase() === 'female'
  const intel = (actor?.attributes?.intelligence ?? 8) + (b.allocatedAttributeBonuses.get('intelligence') ?? 0)
  const rawNpcText = (isFemale && npcRec.femaleText ? npcRec.femaleText : npcRec.text).trim()
  const greetDispatch = /^G:\s*(.+)$/i.exec(rawNpcText)
  if (greetDispatch && /\d+\s+(?:fl\s+)?\d+/i.test(greetDispatch[1]!)) {
    const pairs = greetDispatch[1]!
      .split(',')
      .map(part => {
        const m = /^(\d+)\s+(?:(fl)\s+)?(\d+)$/i.exec(part.trim())
        return { key: m ? Number(m[1]) : 0, isFloat: Boolean(m?.[2]), target: m ? Number(m[3]) : 0 }
      })
      .filter(p => p.key > 0 && p.target > 0)
    if (pairs.length > 0) {
      const raceLower = (actor?.race ?? 'Human').toLowerCase()
      const raceCode = raceLower.includes('dwarf')
        ? 2
        : raceLower.includes('half-elf') || raceLower.includes('half elf')
          ? 4
          : raceLower.includes('elf')
            ? 3
            : raceLower.includes('gnome')
              ? 5
              : raceLower.includes('halfling')
                ? 6
                : raceLower.includes('half-orc') || raceLower.includes('half orc')
                  ? 7
                  : raceLower.includes('ogre')
                    ? 8
                    : 1
      const wearingMolocheanAmulet = [...b.localEquippedSlots.values()].some(
        it =>
          it.prototypeId === 8179 ||
          it.prototypeId === 2807 ||
          it.label.toLowerCase().includes('molochean') ||
          it.id.includes('78AC971E') ||
          it.id.includes('3869B340'),
      )
      const preferKey = dlg.dlgPath.includes('01087mingorad') && wearingMolocheanAmulet ? 9 : raceCode
      const nonFloatPairs = pairs.filter(p => !p.isFloat)
      const chosen =
        nonFloatPairs.find(p => p.key === preferKey) ??
        nonFloatPairs.find(p => p.key === raceCode) ??
        nonFloatPairs.find(p => p.key === 9) ??
        nonFloatPairs.find(p => p.key === 1) ??
        pairs[0]!
      if (chosen.target !== dlg.nodeId && dlg.records.some(r => r.kind === 'npc' && r.id === chosen.target)) {
        dlg.nodeId = chosen.target
        return b.resolveRetailDialogueNode()
      }
    }
  }
  const loreForDlg = getLoadedArchiveLoreSync()
  const npcText = (
    /^G:?$/i.test(rawNpcText)
      ? dlg.reaction >= 60
        ? (loreForDlg.genericDialogues['10'] ?? 'Good day to you, traveler. What can I do for you?')
        : dlg.reaction < 40
          ? (loreForDlg.genericDialogues['30'] ?? 'What do you want?')
          : (loreForDlg.genericDialogues['20'] ?? 'Greetings. Can I help you with something?')
      : /^R:?$/i.test(rawNpcText)
        ? (() => {
            const areaName = b.retailGameAreas[String(b.currentOverlandAreaId)]?.name ?? 'Shrouded Hills'
            const r = resolveArchiveTownRumor(areaName, b.knownRumorIds, loreForDlg)
            if (r) {
              b.knownRumorIds.add(r.id)
              if (!b.recordedRumors.includes(r.text)) b.recordedRumors.push(r.text)
              return r.text
            }
            return 'Not much news around here lately.'
          })()
        : rawNpcText
  ).replace(/@pcname@/gi, b.heroIdentity.name)
  const resolveDynamicQuestRecord = (
    startRec: { id: number; text: string; target: number; effects?: string },
    depth = 0,
  ): { id: number; text: string; target: number; effects?: string } | null => {
    if (depth > 6) return null
    const qMatch = /^Q:\s*(\d+)$/i.exec(startRec.text.trim())
    if (!qMatch) return startRec
    const qId = Number(qMatch[1])
    let qState = b.retailQuestStates.get(qId) ?? 0
    if (qState === 2 && qId === 1000 && b.hasDialogueItem(5601)) {
      qState = 3
      b.retailQuestStates.set(1000, 3)
    }
    const baseId =
      startRec.id >= 301 && startRec.id <= 396 && (startRec.id - 300) % 8 === 0
        ? startRec.id
        : 300 + (Math.max(1, startRec.target || 1) - 1) * 8
    const lowIq = intel < 5
    const slotOffset =
      qState <= 0
        ? lowIq
          ? 2
          : 1
        : qState === 1
          ? lowIq
            ? 4
            : 3
          : qState === 2
            ? 5
            : qState === 3
              ? lowIq
                ? 7
                : 6
              : 8
    const cand = dlg.records.find(r => r.kind === 'pc' && r.id === baseId + slotOffset)
    if (!cand) return null
    if (!b.evaluateRetailDialogueConditions(cand.conditions, dlg)) return null
    if (/^Q:\s*\d+$/i.test(cand.text.trim())) {
      return resolveDynamicQuestRecord(cand, depth + 1)
    }
    return cand
  }
  const options: {
    id: number
    text: string
    target: number
    effects?: string
    checkTags?: readonly string[]
    barter?: boolean
    newspaper?: boolean
    healService?: boolean
    identifyService?: boolean
  }[] = []
  const seenText = new Set<string>()
  for (let i = idx + 1; i < dlg.records.length; i++) {
    const baseRec = dlg.records[i]!
    if (baseRec.kind === 'npc') break
    if (
      !isOracleDialogueOptionEligible({
        iq: baseRec.iq,
        rawIqField: baseRec.rawFields?.[3],
        gender: baseRec.gender,
        pcIntelligence: intel,
        isFemalePc: isFemale,
      })
    ) {
      continue
    }
    if (!b.evaluateRetailDialogueConditions(baseRec.conditions, dlg)) continue
    const rec = /^Q:\s*\d+$/i.test(baseRec.text.trim()) ? resolveDynamicQuestRecord(baseRec) : baseRec
    if (!rec) continue
    const rawOptText = rec.text.trim().replace(/@pcname@/gi, b.heroIdentity.name)
    const trainerMacro = /^T:\s*([\d,\s]+)$/i.exec(rawOptText)
    if (trainerMacro) {
      const listedIndices = trainerMacro[1]!
        .split(',')
        .map(part => Number(part.trim()))
        .filter(n => Number.isInteger(n) && n >= 0 && n < TROIKA_SKILL_BY_INDEX.length)
      for (const skIdx of listedIndices) {
        const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]!
        const skState = b.getEffectiveSkillState(skMeta.id)
        if (skState.tierNum >= 1) continue
        const trainLine =
          intel < 5
            ? `Me learn ${skMeta.label}? (100 gold)`
            : `Can you train me as an Apprentice in ${skMeta.label}? (100 gold)`
        if (seenText.has(trainLine)) continue
        seenText.add(trainLine)
        const combinedEffects = [rec.effects, `at${skIdx}`].filter(Boolean).join(', ')
        options.push({
          id: rec.id * 100 + skIdx,
          text: trainLine,
          target: rec.target,
          effects: combinedEffects,
        })
      }
      continue
    }
    const isNewspaper = /^P:?$/i.test(rawOptText)
    const isBarter = /^B:?$/i.test(rawOptText)
    const isHealService = /^H:?$/i.test(rawOptText)
    const isIdentifyService = /^I:?$/i.test(rawOptText)
    const text = /^E:?$/i.test(rawOptText)
      ? intel <= 4
        ? 'Me go now.'
        : 'Good day.'
      : /^F:?$/i.test(rawOptText)
        ? intel <= 4
          ? 'Bye-bye.'
          : 'Farewell.'
        : /^A:?$/i.test(rawOptText)
          ? '[Continue]'
          : /^P:?$/i.test(rawOptText)
            ? intel <= 4
              ? 'Me want paper!'
              : "I'd like to buy a newspaper."
            : isBarter
              ? intel <= 4
                ? 'Me trade shiny things?'
                : 'What do you have for sale?'
              : /^K:?$/i.test(rawOptText)
                ? 'Let me ask you something else.'
                : /^Y:?$/i.test(rawOptText)
                  ? 'Yes.'
                  : /^N:?$/i.test(rawOptText)
                    ? 'No.'
                    : /^C:?$/i.test(rawOptText)
                      ? 'Can you tell me about this place?'
                      : /^W:?$/i.test(rawOptText)
                        ? 'Who are you?'
                        : /^R:(?:.*)?$/i.test(rawOptText) || /^R$/i.test(rawOptText)
                          ? 'Have you heard any rumors lately?'
                          : /^D:(?:.*)?$/i.test(rawOptText)
                            ? 'Can you give me directions around here?'
                            : /^L:?$/i.test(rawOptText)
                              ? "Thank you, I'll check my map."
                              : /^S:?$/i.test(rawOptText)
                                ? 'Sorry to disturb you.'
                                : /^U:(?:\s*\d+)?$/i.test(rawOptText)
                                  ? 'Can you repair something for me?'
                                  : isIdentifyService
                                    ? 'Can you identify something for me?'
                                    : isHealService
                                      ? 'Can you heal my wounds?'
                                      : /^T:\s*\d*$/i.test(rawOptText)
                                        ? 'Can you train me?'
                                        : rawOptText
    if (!text || seenText.has(text)) continue
    seenText.add(text)
    const checkTags = extractRetailDialogueCheckTags(baseRec.conditions, baseRec.iq)
    options.push({
      id: rec.id,
      text,
      target: rec.target,
      ...(rec.effects ? { effects: rec.effects } : {}),
      ...(checkTags.length > 0 ? { checkTags } : {}),
      ...(isBarter ? { barter: true } : {}),
      ...(isNewspaper ? { newspaper: true } : {}),
      ...(isHealService ? { healService: true } : {}),
      ...(isIdentifyService ? { identifyService: true } : {}),
    })
  }
  syncActiveRetailDialogueVoice(b)
  return {
    npcName: dlg.npcName,
    reaction: dlg.reaction,
    level: dlg.level,
    npcText,
    options,
  }
}
