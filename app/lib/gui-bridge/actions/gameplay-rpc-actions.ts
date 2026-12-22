// SPDX-License-Identifier: GPL-3.0-or-later
import type { ItemRow } from '../../../types/runtime'
import type { WrittenDocumentView } from '../types'

export interface BetaRpcActionHost {
  readonly dispatchGameplay: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  readonly pushLog: (message: string) => void
  readonly scheduleSync: (delayMs?: number) => void
  readonly openWrittenDocument: (doc: WrittenDocumentView) => void
  getPcAlignment(): number
  setPcAlignment(v: number): void
  getExtraCarriedStone(): number
  setExtraCarriedStone(v: number): void
  setPoisonLevel(v: number): void
  readonly getGroundDroppedItems: () => Map<string, { readonly id: string; readonly name: string; readonly weight: number }>
  readonly getRecordedRumors: () => string[]
  readonly getRecruitedNpcNames: () => Set<string>
  readonly getRecruitedFollowerOrders: () => Map<string, 'follow' | 'wait' | 'back-off'>
  readonly getUnifiedInventoryItems: () => readonly ItemRow[]
  readonly degradeItemDurability: (item: ItemRow, amount: number) => void
  readonly setFactionStandings?: (
    standings: ReadonlyArray<{
      readonly factionId: string
      readonly factionName: string
      readonly standing: number
      readonly hostile: boolean
      readonly shopBanned: boolean
      readonly shopPriceMultiplier: number
    }>,
  ) => void
  readonly setCurrentWeather?: (weather: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog') => void
  readonly setTorchLit?: (lit: boolean) => void
}

/**
 * Cohesive Beta RPC gameplay action handlers extracted from AuthoritativeGuiBridge.
 */
export class BetaRpcActions {
  private readonly host: BetaRpcActionHost

  constructor(host: BetaRpcActionHost) {
    this.host = host
  }

  async adjustSocialState(options: {
    readonly alignmentDelta?: number
    readonly npcId?: string
    readonly reactionDelta?: number
    readonly wearingFineAttire?: boolean
    readonly followerAlignment?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('adjust-social', {
      ...(typeof options.alignmentDelta === 'number' ? { alignmentDelta: options.alignmentDelta } : {}),
      ...(options.npcId ? { npcId: options.npcId } : {}),
      ...(typeof options.reactionDelta === 'number' ? { reactionDelta: options.reactionDelta } : {}),
      ...(options.wearingFineAttire ? { wearingFineAttire: true } : {}),
      ...(typeof options.followerAlignment === 'number' ? { followerAlignment: options.followerAlignment } : {}),
    })) as Record<string, unknown> | null
    if (res && typeof res.alignment === 'number') {
      this.host.setPcAlignment(res.alignment)
    }
    const loyalty = typeof res?.loyaltyStatus === 'string' ? res.loyaltyStatus : 'allowed'
    const npcLabel = typeof res?.npcId === 'string' ? res.npcId : 'Follower'
    if (loyalty === 'too-bad') {
      this.host.pushLog(`${npcLabel} warns: "Your dark deeds disgust me! Mend your ways or I shall leave!" (Alignment ${this.host.getPcAlignment()})`)
    } else if (loyalty === 'too-good') {
      this.host.pushLog(`${npcLabel} sneers: "All this charity makes me ill — do not push my patience!" (Alignment ${this.host.getPcAlignment()})`)
    } else if (loyalty === 'reaction-warning') {
      this.host.pushLog(`${npcLabel} glares coldly (Reaction ${String(res?.reaction ?? 0)} — ${String(res?.reactionBand ?? 'Hostile')}): loyalty strained!`)
    } else {
      this.host.pushLog(
        `Social update: ${npcLabel} Reaction ${String(res?.reaction ?? 50)} (${String(res?.reactionBand ?? 'Neutral')}), Buy ×${String(res?.buyMultiplier ?? 1)} / Sell ×${String(res?.sellMultiplier ?? 0.5)}, Alignment ${this.host.getPcAlignment()}.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async dropGroundItem(itemName: string, weight: number): Promise<Record<string, unknown>> {
    const cleanWeight = Math.max(0, Math.trunc(weight))
    const res = (await this.host.dispatchGameplay('drop-ground-item', { itemName, weight: cleanWeight })) as {
      dropped?: { id: string; name: string; weight: number }
      groundItemCount?: number
    } | null
    if (res?.dropped) {
      this.host.getGroundDroppedItems().set(res.dropped.id, res.dropped)
      this.host.setExtraCarriedStone(Math.max(0, this.host.getExtraCarriedStone() - res.dropped.weight))
      this.host.pushLog(`Dropped ${res.dropped.name} (${res.dropped.weight} stone) onto the ground.`)
    }
    this.host.scheduleSync(0)
    return { ok: true, ...(res ?? {}), extraCarriedStone: this.host.getExtraCarriedStone() }
  }

  async pickupGroundItem(itemQuery: string): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('pickup-ground-item', {
      itemName: itemQuery,
      carriedWeight: this.host.getExtraCarriedStone(),
    })) as {
      pickedUp?: { id: string; name: string; weight: number }
      carriedWeightAfter?: number
      capacity?: number
    } | null
    if (!res?.pickedUp) {
      this.host.pushLog(`Cannot pick up ${itemQuery}: too heavy or not on the ground!`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'TOO_HEAVY', error: `Cannot pick up ${itemQuery} (exceeds carry capacity or missing)` }
    }
    this.host.getGroundDroppedItems().delete(res.pickedUp.id)
    this.host.setExtraCarriedStone(this.host.getExtraCarriedStone() + res.pickedUp.weight)
    this.host.pushLog(`Picked up ${res.pickedUp.name} (+${res.pickedUp.weight} stone).`)
    this.host.scheduleSync(0)
    return { ok: true, ...res, extraCarriedStone: this.host.getExtraCarriedStone() }
  }

  async bashWorldObject(
    objectId: string,
    options?: { readonly damage?: number; readonly material?: string; readonly maxHp?: number },
  ): Promise<Record<string, unknown>> {
    const equippedWeapon = this.host.getUnifiedInventoryItems().find(i => i.equippedSlot === 'weapon')
    const unarmed = !equippedWeapon
    const res = (await this.host.dispatchGameplay('bash-object', {
      objectId: objectId.trim() || 'door:locked',
      ...(typeof options?.damage === 'number' ? { damage: options.damage } : {}),
      ...(options?.material ? { material: options.material } : {}),
      ...(typeof options?.maxHp === 'number' ? { maxHp: options.maxHp } : {}),
      unarmed,
    })) as {
      objectId?: string
      damageDealt?: number
      remainingHp?: number
      maxHp?: number
      broken?: boolean
      weaponWear?: number
      selfHandDamage?: number
    } | null
    if (equippedWeapon && (res?.weaponWear ?? 0) > 0) {
      this.host.degradeItemDurability(equippedWeapon, res!.weaponWear!)
    }
    if (res?.broken) {
      this.host.pushLog(`Smashed ${res.objectId} open! (${res.damageDealt} dmg — lock shattered, nearby NPCs alerted)`)
    } else {
      this.host.pushLog(
        `Bashed ${res?.objectId ?? objectId} for ${res?.damageDealt ?? 0} dmg (${res?.remainingHp ?? 0}/${res?.maxHp ?? 30} HP left)${(res?.selfHandDamage ?? 0) > 0 ? ` — bruised hands (-${res!.selfHandDamage} HP)` : ''}.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async tickPoisonStatus(options?: { readonly applyPoison?: number; readonly ticks?: number; readonly cure?: boolean }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('poison-tick', {
      ...(typeof options?.applyPoison === 'number' ? { applyPoison: options.applyPoison } : {}),
      ...(typeof options?.ticks === 'number' ? { ticks: options.ticks } : {}),
      ...(options?.cure === true ? { cure: true } : {}),
    })) as { poisonLevel?: number; damageTaken?: number; cured?: boolean; hitPoints?: number; maxHitPoints?: number } | null
    if (res && typeof res.poisonLevel === 'number') {
      this.host.setPoisonLevel(res.poisonLevel)
    }
    if (res?.cured) {
      this.host.pushLog('Poison purged cleanly from your bloodstream!')
    } else if ((res?.damageTaken ?? 0) > 0) {
      this.host.pushLog(`Venom courses through your veins: -${res!.damageTaken} HP (Poison ${res!.poisonLevel ?? 0} remaining).`)
    }
    this.host.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async reloadEquippedWeapon(options?: {
    readonly weaponId?: string
    readonly ammoKind?: 'bullets' | 'arrows' | 'fuel' | 'charges'
    readonly capacity?: number
    readonly reserve?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('reload-weapon', {
      ...(options?.weaponId ? { weaponId: options.weaponId } : {}),
      ...(options?.ammoKind ? { ammoKind: options.ammoKind } : {}),
      ...(typeof options?.capacity === 'number' ? { capacity: options.capacity } : {}),
      ...(typeof options?.reserve === 'number' ? { reserve: options.reserve } : {}),
    })) as { weaponId?: string; ammoKind?: string; reloadedCount?: number; loaded?: number; capacity?: number; reserve?: number } | null
    if (!res) {
      this.host.pushLog('Reload failed: out of ammunition!')
      this.host.scheduleSync(0)
      return { ok: false, code: 'OUT_OF_AMMO', error: 'Out of ammunition' }
    }
    this.host.pushLog(
      `Reloaded ${res.weaponId ?? 'Firearm'}: +${res.reloadedCount ?? 0} ${res.ammoKind ?? 'bullets'} (${res.loaded ?? 0}/${res.capacity ?? 6} loaded, ${res.reserve ?? 0} reserve).`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async publishTarantianHeadline(options: {
    readonly title: string
    readonly body?: string
    readonly reputation?: string
    readonly openReader?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('publish-headline', {
      title: options.title,
      ...(options.body ? { body: options.body } : {}),
      ...(options.reputation ? { reputation: options.reputation } : {}),
    })) as {
      published?: { issue: number; title: string; body: string; reputation?: string; publishedDay: number }
      totalIssues?: number
      headlines?: readonly { issue: number; title: string; body: string; publishedDay: number }[]
    } | null
    if (res?.published) {
      this.host.getRecordedRumors().push(`The Tarantian #${res.published.issue}: ${res.published.title}`)
      this.host.pushLog(
        `Extra! The Tarantian Issue #${res.published.issue}: "${res.published.title}"${res.published.reputation ? ` [Reputation Earned: ${res.published.reputation}]` : ''}`,
      )
      if (options.openReader !== false) {
        const pages = (res.headlines ?? [res.published])
          .slice()
          .reverse()
          .map(h => `ISSUE #${h.issue} (Day ${h.publishedDay})\n\n${h.title}\n\n${h.body}`)
        this.host.openWrittenDocument({
          title: 'The Tarantian — Special Edition',
          kind: 'newspaper',
          pages,
        })
      }
    }
    this.host.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async throwExplosiveGrenade(options: {
    readonly grenadeName?: string
    readonly targetId?: string
    readonly targets?: readonly string[]
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('throw-explosive', {
      ...(options.grenadeName ? { grenadeName: options.grenadeName } : {}),
      ...(options.targetId ? { targetId: options.targetId } : {}),
      ...(options.targets ? { targets: options.targets } : {}),
    })) as {
      grenadeName?: string
      radiusTiles?: number
      damagePerTarget?: number
      fatigueDamagePerTarget?: number
      statusEffect?: string
      affectedTargets?: readonly string[]
    } | null
    if (!res) {
      this.host.pushLog('Cannot throw explosive right now!')
      this.host.scheduleSync(0)
      return { ok: false, error: 'Throw explosive failed' }
    }
    this.host.pushLog(
      `Threw ${res.grenadeName ?? 'Grenade'} (${res.radiusTiles ?? 3}-tile AoE): hit ${(res.affectedTargets ?? []).join(', ')} for ${res.damagePerTarget ?? 0} HP / ${res.fatigueDamagePerTarget ?? 0} FT [${(res.statusEffect ?? 'blast').toUpperCase()}]!`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async refreshMerchantStock(options?: { readonly merchantId?: string; readonly advanceHours?: number; readonly force?: boolean }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('refresh-merchant-stock', {
      ...(options?.merchantId ? { merchantId: options.merchantId } : {}),
      ...(typeof options?.advanceHours === 'number' ? { advanceHours: options.advanceHours } : {}),
      ...(options?.force === true ? { force: true } : {}),
    })) as { merchantId?: string; refreshed?: boolean; day?: number; merchantGold?: number; stock?: readonly { name: string; qty: number }[] } | null
    if (res?.refreshed) {
      this.host.pushLog(
        `${res.merchantId ?? 'Merchant'} restocked on Day ${res.day ?? 1} (${res.merchantGold ?? 1200}g, ${(res.stock ?? []).length} wares refreshed).`,
      )
    } else {
      this.host.pushLog(`${res?.merchantId ?? 'Merchant'} already restocked today (Day ${res?.day ?? 1}).`)
    }
    this.host.scheduleSync(0)
    return { ok: true, ...(res ?? {}) }
  }

  async recruitAuthoritativeFollower(name: string, options?: { readonly alignment?: number; readonly exemptFromCap?: boolean }): Promise<Record<string, unknown>> {
    const cleanName = name.trim() || 'Virgil'
    const res = (await this.host.dispatchGameplay('recruit-follower', {
      name: cleanName,
      ...(typeof options?.alignment === 'number' ? { alignment: options.alignment } : {}),
      ...(options?.exemptFromCap === true ? { exemptFromCap: true } : {}),
    })) as {
      recruited?: { name: string; exemptFromCap: boolean }
      countedFollowers?: number
      maxFollowers?: number
      alreadyRecruited?: boolean
    } | null
    if (!res) {
      this.host.pushLog(`Cannot recruit ${cleanName}: party follower limit reached!`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'PARTY_FULL', error: `Cannot recruit ${cleanName}: party is full` }
    }
    this.host.getRecruitedNpcNames().add(cleanName)
    if (!this.host.getRecruitedFollowerOrders().has(cleanName)) this.host.getRecruitedFollowerOrders().set(cleanName, 'follow')
    this.host.pushLog(
      `${cleanName} joined your party${res.recruited?.exemptFromCap ? ' (free companion slot)' : ` (${res.countedFollowers ?? 1}/${res.maxFollowers ?? 2} followers)`}!`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async dismissAuthoritativeFollower(name: string): Promise<Record<string, unknown>> {
    const cleanName = name.trim()
    const res = (await this.host.dispatchGameplay('dismiss-follower', { name: cleanName })) as { dismissed?: { name: string } } | null
    if (res?.dismissed) {
      this.host.getRecruitedNpcNames().delete(res.dismissed.name)
      this.host.getRecruitedFollowerOrders().delete(res.dismissed.name)
      this.host.pushLog(`${res.dismissed.name} parted ways with your party.`)
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res?.dismissed), ...(res ?? {}) }
  }

  async evaluateItemAptitude(itemName: string, options?: { readonly affinity?: 'magick' | 'tech' | 'neutral'; readonly aptitudeOverride?: number }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-item-aptitude', {
      itemName: itemName.trim() || 'Arcane Sword',
      ...(options?.affinity ? { affinity: options.affinity } : {}),
      ...(typeof options?.aptitudeOverride === 'number' ? { aptitudeOverride: options.aptitudeOverride } : {}),
    })) as {
      itemName?: string
      itemAffinity?: string
      actorAptitude?: number
      magickPowerAvailablePct?: number
      effectiveBonusPct?: number
      critFailPenaltyPct?: number
      status?: string
    } | null
    if (res) {
      this.host.pushLog(
        `Aptitude Check (${res.itemName} [${res.itemAffinity}] at Apt ${res.actorAptitude}): ${res.effectiveBonusPct}% efficiency, ${res.critFailPenaltyPct}% crit-fail risk (${res.status}).`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateDialogueCheck(options: {
    readonly checkKind?: 'persuasion' | 'intimidate' | 'bribe' | 'intelligence'
    readonly difficulty?: number
    readonly bribeCost?: number
    readonly intelligenceOverride?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-dialogue-check', {
      ...(options.checkKind ? { checkKind: options.checkKind } : {}),
      ...(typeof options.difficulty === 'number' ? { difficulty: options.difficulty } : {}),
      ...(typeof options.bribeCost === 'number' ? { bribeCost: options.bribeCost } : {}),
      ...(typeof options.intelligenceOverride === 'number' ? { intelligenceOverride: options.intelligenceOverride } : {}),
    })) as { reason?: string; passed?: boolean; dumbDialogue?: boolean } | null
    if (res?.reason) {
      this.host.pushLog(`Dialogue Check: ${res.reason}`)
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async identifyEnchantedGear(options: {
    readonly itemId?: string
    readonly itemName?: string
    readonly method?: 'wise-woman' | 'divine-magic' | 'scroll'
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('identify-gear', {
      ...(options.itemId ? { itemId: options.itemId } : {}),
      ...(options.itemName ? { itemName: options.itemName } : {}),
      ...(options.method ? { method: options.method } : {}),
    })) as { identifiedName?: string; method?: string; feePaid?: number; revealedBonus?: string } | null
    if (!res) {
      this.host.pushLog('Identification failed: insufficient gold (100g required).')
      this.host.scheduleSync(0)
      return { ok: false, code: 'INSUFFICIENT_GOLD', error: 'Insufficient gold' }
    }
    this.host.pushLog(
      `Identified ${res.identifiedName} via ${res.method}${res.feePaid ? ` (-${res.feePaid}g)` : ''}: ${res.revealedBonus}!`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async consumeTechCharge(options: {
    readonly deviceName?: string
    readonly chargeKind?: 'battery' | 'fuel'
    readonly cost?: number
    readonly recharge?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('consume-tech-charge', {
      ...(options.deviceName ? { deviceName: options.deviceName } : {}),
      ...(options.chargeKind ? { chargeKind: options.chargeKind } : {}),
      ...(typeof options.cost === 'number' ? { cost: options.cost } : {}),
      ...(typeof options.recharge === 'number' ? { recharge: options.recharge } : {}),
    })) as { deviceName?: string; chargeKind?: string; consumed?: number; recharged?: number; chargesRemaining?: number } | null
    if (!res) {
      this.host.pushLog(`${options.deviceName ?? 'Tech Device'} out of ${options.chargeKind ?? 'battery'} charges!`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'OUT_OF_CHARGES', error: 'Out of charges' }
    }
    this.host.pushLog(
      res.recharged
        ? `Recharged ${res.deviceName} (+${res.recharged} ${res.chargeKind}, ${res.chargesRemaining} total).`
        : `${res.deviceName} fired (-${res.consumed} ${res.chargeKind}, ${res.chargesRemaining} left).`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateEndingEpilogue(options?: {
    readonly kerghanOutcome?: 'persuaded' | 'defeated' | 'joined'
    readonly alignmentOverride?: number
    readonly aptitudeOverride?: number
    readonly openViewer?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-ending-epilogue', {
      ...(options?.kerghanOutcome ? { kerghanOutcome: options.kerghanOutcome } : {}),
      ...(typeof options?.alignmentOverride === 'number' ? { alignmentOverride: options.alignmentOverride } : {}),
      ...(typeof options?.aptitudeOverride === 'number' ? { aptitudeOverride: options.aptitudeOverride } : {}),
    })) as {
      kerghanOutcome?: string
      slideCount?: number
      slides?: readonly { region: string; headline: string; narration: string }[]
    } | null
    if (res?.slides && res.slides.length > 0) {
      this.host.pushLog(`Campaign Epilogue unlocked (${res.kerghanOutcome ?? 'defeated'}): ${res.slideCount ?? res.slides.length} narrated slides.`)
      if (options?.openViewer !== false) {
        this.host.openWrittenDocument({
          title: 'Arcanum — Campaign Ending Epilogue',
          kind: 'book',
          pages: res.slides.map((s, idx) => `SLIDE ${idx + 1} — ${s.region.toUpperCase()}\n\n${s.headline}\n\n${s.narration}`),
        })
      }
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async commitCrime(options?: {
    readonly town?: string
    readonly crimeKind?: 'theft' | 'assault' | 'trespass' | 'murder'
    readonly witnessed?: boolean
    readonly witnessName?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('commit-crime', {
      ...(options?.town ? { town: options.town } : {}),
      ...(options?.crimeKind ? { crimeKind: options.crimeKind } : {}),
      ...(typeof options?.witnessed === 'boolean' ? { witnessed: options.witnessed } : {}),
      ...(options?.witnessName ? { witnessName: options.witnessName } : {}),
    })) as {
      town?: string
      crimeKind?: string
      witnessed?: boolean
      witnessName?: string
      bountyGold?: number
      guardsHostile?: boolean
    } | null
    if (res) {
      this.host.pushLog(
        res.witnessed
          ? `${res.witnessName ?? 'Town Guard'} witnessed ${res.crimeKind ?? 'theft'} in ${res.town ?? 'Shrouded Hills'}! Bounty: ${res.bountyGold ?? 0}g (Guards hostile).`
          : `Committed unwitnessed ${res.crimeKind ?? 'theft'} in ${res.town ?? 'Shrouded Hills'} — guards unaware.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async resolveBounty(options?: {
    readonly town?: string
    readonly method?: 'pay-fine' | 'bribe' | 'persuade'
    readonly persuasionOverride?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('resolve-bounty', {
      ...(options?.town ? { town: options.town } : {}),
      ...(options?.method ? { method: options.method } : {}),
      ...(typeof options?.persuasionOverride === 'number' ? { persuasionOverride: options.persuasionOverride } : {}),
    })) as {
      town?: string
      method?: string
      cleared?: boolean
      paidGold?: number
      bountyGold?: number
      guardsHostile?: boolean
    } | null
    if (!res) {
      this.host.pushLog(`Could not resolve bounty in ${options?.town ?? 'Shrouded Hills'} (insufficient gold).`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'INSUFFICIENT_GOLD', error: 'Insufficient gold' }
    }
    this.host.pushLog(
      res.cleared
        ? `Bounty cleared in ${res.town ?? 'Shrouded Hills'} via ${res.method ?? 'pay-fine'} (${res.paidGold ?? 0}g paid). Guards stand down.`
        : `Failed to ${res.method ?? 'persuade'} guards in ${res.town ?? 'Shrouded Hills'} — bounty remains ${res.bountyGold ?? 0}g.`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async useArcaneItem(options?: {
    readonly itemName?: string
    readonly kind?: 'scroll' | 'staff'
    readonly spellName?: string
    readonly chargeCost?: number
    readonly maxCharges?: number
    readonly recharge?: number
    readonly aptitudeOverride?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('use-arcane-item', {
      ...(options?.itemName ? { itemName: options.itemName } : {}),
      ...(options?.kind ? { kind: options.kind } : {}),
      ...(options?.spellName ? { spellName: options.spellName } : {}),
      ...(typeof options?.chargeCost === 'number' ? { chargeCost: options.chargeCost } : {}),
      ...(typeof options?.maxCharges === 'number' ? { maxCharges: options.maxCharges } : {}),
      ...(typeof options?.recharge === 'number' ? { recharge: options.recharge } : {}),
      ...(typeof options?.aptitudeOverride === 'number' ? { aptitudeOverride: options.aptitudeOverride } : {}),
    })) as {
      itemKind?: string
      itemName?: string
      spellName?: string
      chargesRemaining?: number
      maxCharges?: number
      recharged?: number
      effectAmount?: number
    } | null
    if (!res) {
      this.host.pushLog(`${options?.itemName ?? 'Arcane item'} failed (out of mana or technological interference).`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'ARCANE_ITEM_FAILED', error: 'Out of mana or technological interference' }
    }
    this.host.pushLog(
      res.recharged
        ? `Recharged ${res.itemName} (+${res.recharged} mana, ${res.chargesRemaining}/${res.maxCharges}).`
        : res.itemKind === 'scroll'
          ? `Read ${res.itemName}: cast ${res.spellName} (power ${res.effectAmount}, 0 Fatigue, scroll consumed).`
          : `Channeled ${res.itemName}: cast ${res.spellName} (power ${res.effectAmount}, ${res.chargesRemaining}/${res.maxCharges} mana, 0 Fatigue).`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async tickMaintainedSpells(options?: {
    readonly action?: 'cast' | 'tick' | 'list'
    readonly spellName?: string
    readonly upkeepPerTick?: number
    readonly ticks?: number
    readonly intelligenceOverride?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('tick-maintained-spells', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.spellName ? { spellName: options.spellName } : {}),
      ...(typeof options?.upkeepPerTick === 'number' ? { upkeepPerTick: options.upkeepPerTick } : {}),
      ...(typeof options?.ticks === 'number' ? { ticks: options.ticks } : {}),
      ...(typeof options?.intelligenceOverride === 'number' ? { intelligenceOverride: options.intelligenceOverride } : {}),
    })) as {
      action?: string
      spellName?: string
      alreadyActive?: boolean
      activeSlots?: readonly { spellName: string; upkeepPerTick: number }[]
      maxSlots?: number
      drainedFatigue?: number
      fatigue?: number
      autoCancelled?: readonly string[]
    } | null
    if (!res) {
      this.host.pushLog(`Cannot maintain ${options?.spellName ?? 'spell'}: at IN/4 maintained spell slot cap.`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'MAINTAINED_SLOT_CAP', error: 'Maintained spell slot cap reached' }
    }
    if (res.action === 'cast') {
      this.host.pushLog(
        res.alreadyActive
          ? `${res.spellName} is already maintained (non-stacking; ${res.activeSlots?.length ?? 0}/${res.maxSlots ?? 1} slots).`
          : `Maintaining ${res.spellName} (${res.activeSlots?.length ?? 0}/${res.maxSlots ?? 1} IN/4 slots).`,
      )
    } else if (res.action === 'tick') {
      this.host.pushLog(
        res.autoCancelled && res.autoCancelled.length > 0
          ? `Fatigue exhausted (0 FT) — auto-cancelled maintained spells: ${res.autoCancelled.join(', ')}.`
          : `Maintained spell upkeep drained ${res.drainedFatigue ?? 0} FT (${res.fatigue ?? 0} FT remaining).`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async degradeEquipment(options?: {
    readonly itemName?: string
    readonly targetMaterial?: 'flesh' | 'wood' | 'stone' | 'metal'
    readonly wear?: number
    readonly repair?: number
    readonly unbreakable?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('degrade-equipment', {
      ...(options?.itemName ? { itemName: options.itemName } : {}),
      ...(options?.targetMaterial ? { targetMaterial: options.targetMaterial } : {}),
      ...(typeof options?.wear === 'number' ? { wear: options.wear } : {}),
      ...(typeof options?.repair === 'number' ? { repair: options.repair } : {}),
      ...(typeof options?.unbreakable === 'boolean' ? { unbreakable: options.unbreakable } : {}),
    })) as {
      itemName?: string
      targetMaterial?: string
      wearApplied?: number
      repaired?: number
      condition?: number
      maxCondition?: number
      broken?: boolean
    } | null
    if (res) {
      this.host.pushLog(
        res.repaired
          ? `Repaired ${res.itemName} (+${res.repaired}, condition ${res.condition}/${res.maxCondition}).`
          : res.broken
            ? `${res.itemName} SHATTERED against ${res.targetMaterial ?? 'stone'} (0/${res.maxCondition} — needs Repair)!`
            : `${res.itemName} took ${res.wearApplied ?? 0} wear vs ${res.targetMaterial ?? 'flesh'} (${res.condition}/${res.maxCondition}).`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateLighting(options?: {
    readonly ambientLight?: 'daylight' | 'dusk' | 'night' | 'dungeon'
    readonly lightSource?: 'none' | 'torch' | 'lantern' | 'illuminate' | 'helm-of-light'
    readonly prowling?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-lighting', {
      ...(options?.ambientLight ? { ambientLight: options.ambientLight } : {}),
      ...(options?.lightSource ? { lightSource: options.lightSource } : {}),
      ...(typeof options?.prowling === 'boolean' ? { prowling: options.prowling } : {}),
    })) as {
      ambientLight?: string
      lightSource?: string
      lightRadiusTiles?: number
      toHitPenaltyPct?: number
      revealedByLight?: boolean
    } | null
    if (res) {
      this.host.pushLog(
        res.revealedByLight
          ? `Lighting (${res.ambientLight}, ${res.lightSource}): 0% hit penalty, but Prowl REVEALED (-50% stealth).`
          : `Lighting (${res.ambientLight}, ${res.lightSource}): radius ${res.lightRadiusTiles ?? 0} tiles, to-hit ${res.toHitPenaltyPct ?? 0}%.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async grantPartyXp(options?: { readonly xp?: number; readonly source?: string }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('grant-party-xp', {
      ...(typeof options?.xp === 'number' ? { xp: options.xp } : {}),
      ...(options?.source ? { source: options.source } : {}),
    })) as {
      source?: string
      xpGranted?: number
      heroLevel?: number
      heroLevelsGained?: number
      followerUpdates?: readonly { name: string; level: number; levelsGained: number; scheme: string }[]
    } | null
    if (res) {
      const leveledFollowers = (res.followerUpdates ?? []).filter(f => f.levelsGained > 0).map(f => `${f.name} Lv ${f.level}`)
      this.host.pushLog(
        leveledFollowers.length > 0 || (res.heroLevelsGained ?? 0) > 0
          ? `Party gained +${res.xpGranted ?? 0} XP (${res.source ?? 'Quest'})! Hero Lv ${res.heroLevel ?? 1}${leveledFollowers.length > 0 ? ` · ${leveledFollowers.join(', ')}` : ''}.`
          : `Party gained +${res.xpGranted ?? 0} XP (${res.source ?? 'Quest'}).`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async performBackstab(options?: {
    readonly targetName?: string
    readonly weaponKind?: 'dagger' | 'sword' | 'axe' | 'firearm'
    readonly behindTarget?: boolean
    readonly prowling?: boolean
    readonly baseDamage?: number
    readonly ranksOverride?: number
    readonly trainingOverride?: 'none' | 'apprentice' | 'expert' | 'master'
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('perform-backstab', {
      ...(options?.targetName ? { targetName: options.targetName } : {}),
      ...(options?.weaponKind ? { weaponKind: options.weaponKind } : {}),
      ...(typeof options?.behindTarget === 'boolean' ? { behindTarget: options.behindTarget } : {}),
      ...(typeof options?.prowling === 'boolean' ? { prowling: options.prowling } : {}),
      ...(typeof options?.baseDamage === 'number' ? { baseDamage: options.baseDamage } : {}),
      ...(typeof options?.ranksOverride === 'number' ? { ranksOverride: options.ranksOverride } : {}),
      ...(options?.trainingOverride ? { trainingOverride: options.trainingOverride } : {}),
    })) as {
      targetName?: string
      qualified?: boolean
      multiplier?: number
      finalDamage?: number
      remainedProwling?: boolean
    } | null
    if (!res) {
      this.host.pushLog(`Backstab rejected: incompatible weapon or training tier.`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'BACKSTAB_REJECTED', error: 'Incompatible weapon or training tier' }
    }
    this.host.pushLog(
      res.qualified
        ? `BACKSTAB on ${res.targetName ?? 'target'}! ${res.multiplier}x damage (${res.finalDamage} HP)${res.remainedProwling ? ' — stayed hidden!' : '.'}`
        : `Standard strike on ${res.targetName ?? 'target'} (${res.finalDamage} HP; not positioned for Backstab).`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateRumors(options?: { readonly town?: string; readonly reaction?: number }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-rumors', {
      ...(options?.town ? { town: options.town } : {}),
      ...(typeof options?.reaction === 'number' ? { reaction: options.reaction } : {}),
    })) as {
      town?: string
      text?: string
      unlockedLocation?: string
      totalRumors?: number
    } | null
    if (!res) {
      this.host.pushLog(`Locals in ${options?.town ?? 'Shrouded Hills'} refuse to share rumors (reaction too low).`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'LOW_REACTION', error: 'Reaction too low' }
    }
    this.host.pushLog(`New Rumor (${res.town}): ${res.text} [Marked: ${res.unlockedLocation}]`)
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async resolveDamageResistance(options?: {
    readonly channel?: 'normal' | 'fire' | 'electrical' | 'poison' | 'magick'
    readonly rawDamage?: number
    readonly resistance?: number
    readonly armorClass?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('resolve-damage-resistance', {
      ...(options?.channel ? { channel: options.channel } : {}),
      ...(typeof options?.rawDamage === 'number' ? { rawDamage: options.rawDamage } : {}),
      ...(typeof options?.resistance === 'number' ? { resistance: options.resistance } : {}),
      ...(typeof options?.armorClass === 'number' ? { armorClass: options.armorClass } : {}),
    })) as {
      channel?: string
      rawDamage?: number
      effectiveResistance?: number
      finalDamage?: number
    } | null
    if (res) {
      this.host.pushLog(
        `${res.channel ?? 'normal'} hit: ${res.rawDamage ?? 0} raw → ${res.finalDamage ?? 0} final (${res.effectiveResistance ?? 0}% resist).`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluatePickpocketRisk(options?: {
    readonly targetName?: string
    readonly itemWeight?: number
    readonly targetPerception?: number
    readonly behindTarget?: boolean
    readonly darkAmbient?: boolean
    readonly ranksOverride?: number
    readonly trainingOverride?: 'none' | 'apprentice' | 'expert' | 'master'
    readonly roll?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-pickpocket-risk', {
      ...(options?.targetName ? { targetName: options.targetName } : {}),
      ...(typeof options?.itemWeight === 'number' ? { itemWeight: options.itemWeight } : {}),
      ...(typeof options?.targetPerception === 'number' ? { targetPerception: options.targetPerception } : {}),
      ...(typeof options?.behindTarget === 'boolean' ? { behindTarget: options.behindTarget } : {}),
      ...(typeof options?.darkAmbient === 'boolean' ? { darkAmbient: options.darkAmbient } : {}),
      ...(typeof options?.ranksOverride === 'number' ? { ranksOverride: options.ranksOverride } : {}),
      ...(options?.trainingOverride ? { trainingOverride: options.trainingOverride } : {}),
      ...(typeof options?.roll === 'number' ? { roll: options.roll } : {}),
    })) as {
      targetName?: string
      succeeded?: boolean
      detected?: boolean
      successChancePct?: number
    } | null
    if (res) {
      this.host.pushLog(
        res.succeeded
          ? `Pick Pocket succeeded on ${res.targetName ?? 'target'} (${res.successChancePct ?? 0}% chance) — unseen!`
          : res.detected
            ? `CAUGHT pickpocketing ${res.targetName ?? 'target'}! Reaction dropped -30.`
            : `Pick Pocket missed on ${res.targetName ?? 'target'}, but Master finesse avoided detection.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluatePaganAltar(options?: {
    readonly god?: string
    readonly offering?: string
    readonly forceChain?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-pagan-altar', {
      ...(options?.god ? { god: options.god } : {}),
      ...(options?.offering ? { offering: options.offering } : {}),
      ...(options?.forceChain ? { forceChain: true } : {}),
    })) as {
      god?: string
      circle?: string
      bonus?: string
      replacedConflictingCircle?: boolean
      previousGod?: string | null
    } | null
    if (!res) {
      this.host.pushLog(`Altar of ${options?.god ?? 'the Gods'} rejected offering '${options?.offering ?? ''}'.`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'ALTAR_REJECTED', error: 'Offering or circle prerequisite rejected' }
    }
    this.host.pushLog(
      `Blessed by ${res.god} (${res.circle}): ${res.bonus}${res.replacedConflictingCircle ? ` [Replaced rival ${res.previousGod}]` : ''}.`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateThrowingRange(options?: {
    readonly weaponName?: string
    readonly distanceTiles?: number
    readonly strengthOverride?: number
    readonly ranksOverride?: number
    readonly trainingOverride?: 'none' | 'apprentice' | 'expert' | 'master'
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-throwing-range', {
      ...(options?.weaponName ? { weaponName: options.weaponName } : {}),
      ...(typeof options?.distanceTiles === 'number' ? { distanceTiles: options.distanceTiles } : {}),
      ...(typeof options?.strengthOverride === 'number' ? { strengthOverride: options.strengthOverride } : {}),
      ...(typeof options?.ranksOverride === 'number' ? { ranksOverride: options.ranksOverride } : {}),
      ...(options?.trainingOverride ? { trainingOverride: options.trainingOverride } : {}),
    })) as {
      weaponName?: string
      distanceTiles?: number
      maxRangeTiles?: number
      returnsToHand?: boolean
      hitChancePct?: number
    } | null
    if (!res) {
      this.host.pushLog(`${options?.weaponName ?? 'Thrown weapon'} out of range!`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'OUT_OF_THROW_RANGE', error: 'Out of throw range' }
    }
    this.host.pushLog(
      `Threw ${res.weaponName} (${res.distanceTiles}/${res.maxRangeTiles} tiles, ${res.hitChancePct}% hit${res.returnsToHand ? ', returns to hand' : ''}).`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateHexCurse(options?: {
    readonly action?: 'equip' | 'unequip' | 'remove-curse'
    readonly itemName?: string
    readonly slot?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-hex-curse', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.itemName ? { itemName: options.itemName } : {}),
      ...(options?.slot ? { slot: options.slot } : {}),
    })) as {
      action?: string
      itemName?: string
      alignmentPenalty?: number
      cleansed?: boolean
    } | null
    if (!res) {
      this.host.pushLog(`${options?.itemName ?? 'Item'} is HEXED and locked — cast Remove Curse first!`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'CURSED_ITEM_LOCKED', error: 'Cursed item locked' }
    }
    this.host.pushLog(
      res.action === 'equip'
        ? `Equipped HEXED ${res.itemName}! Bound to hand (${res.alignmentPenalty} alignment).`
        : res.cleansed
          ? `Remove Curse cleansed ${res.itemName} — safe to unequip.`
          : `Unequipped ${res.itemName}.`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async deployMechanicalTrap(options?: {
    readonly action?: 'deploy' | 'trigger' | 'disarm'
    readonly trapName?: string
    readonly trapId?: string
    readonly targetName?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('deploy-mechanical-trap', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.trapName ? { trapName: options.trapName } : {}),
      ...(options?.trapId ? { trapId: options.trapId } : {}),
      ...(options?.targetName ? { targetName: options.targetName } : {}),
    })) as {
      action?: string
      trapName?: string
      targetName?: string
      damage?: number
      damageDealt?: number
      immobilizeRounds?: number
    } | null
    if (!res) {
      this.host.pushLog(`No armed trap available to ${options?.action ?? 'trigger'}.`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'NO_ARMED_TRAP', error: 'No armed trap' }
    }
    this.host.pushLog(
      res.action === 'deploy'
        ? `Armed ${res.trapName} on ground (${res.damage} dmg${(res.immobilizeRounds ?? 0) > 0 ? `, roots ${res.immobilizeRounds}r` : ''}).`
        : res.action === 'trigger'
          ? `${res.trapName} SNAPPED on ${res.targetName}! ${res.damageDealt} dmg${(res.immobilizeRounds ?? 0) > 0 ? ` + rooted ${res.immobilizeRounds} rounds` : ''}.`
          : `Disarmed ${res.trapName}.`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async distributeCoopLoot(options?: {
    readonly mode?: 'equal-gold-split' | 'round-robin' | 'need-greed'
    readonly goldAmount?: number
    readonly itemName?: string
    readonly members?: readonly string[]
    readonly needBidder?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('distribute-coop-loot', {
      ...(options?.mode ? { mode: options.mode } : {}),
      ...(typeof options?.goldAmount === 'number' ? { goldAmount: options.goldAmount } : {}),
      ...(options?.itemName ? { itemName: options.itemName } : {}),
      ...(options?.members ? { members: options.members } : {}),
      ...(options?.needBidder ? { needBidder: options.needBidder } : {}),
    })) as {
      mode?: string
      totalGold?: number
      perMemberGold?: number
      memberCount?: number
      itemName?: string
      recipient?: string
      winner?: string
    } | null
    if (res) {
      this.host.pushLog(
        res.mode === 'equal-gold-split'
          ? `Co-op Loot: split ${res.totalGold}g equally across ${res.memberCount} party members (${res.perMemberGold}g each).`
          : `Co-op Loot (${res.mode}): awarded ${res.itemName} to ${res.recipient ?? res.winner}.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async conjureSpirit(options?: {
    readonly corpseName?: string
    readonly disintegrated?: boolean
    readonly targetAptitude?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('conjure-spirit', {
      ...(options?.corpseName ? { corpseName: options.corpseName } : {}),
      ...(options?.disintegrated ? { disintegrated: true } : {}),
      ...(typeof options?.targetAptitude === 'number' ? { targetAptitude: options.targetAptitude } : {}),
    })) as {
      corpseName?: string
      revelation?: string
      questHook?: string
    } | null
    if (!res) {
      this.host.pushLog(`Conjure Spirit failed on ${options?.corpseName ?? 'corpse'} (destroyed or resisted).`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'CONJURE_SPIRIT_FAILED', error: 'Corpse destroyed or resisted' }
    }
    this.host.pushLog(`Spirit of ${res.corpseName}: "${res.revelation}" [Clue: ${res.questHook}]`)
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async craftUpgrade(options?: { readonly schematic?: string; readonly expertise?: number }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('craft-upgrade', {
      ...(options?.schematic ? { schematic: options.schematic } : {}),
      ...(typeof options?.expertise === 'number' ? { expertise: options.expertise } : {}),
    })) as {
      schematic?: string
      discipline?: string
      ingredientsConsumed?: readonly string[]
      resultValue?: number
    } | null
    if (!res) {
      this.host.pushLog(`Cannot assemble ${options?.schematic ?? 'schematic'}: insufficient discipline expertise.`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'INSUFFICIENT_EXPERTISE', error: 'Insufficient expertise' }
    }
    this.host.pushLog(
      `Crafted ${res.schematic} (${res.discipline}) from ${(res.ingredientsConsumed ?? []).join(' + ')} (value ${res.resultValue}g).`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateSchedule(options?: {
    readonly npcName?: string
    readonly hour?: number
    readonly isShopkeeper?: boolean
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-schedule', {
      ...(options?.npcName ? { npcName: options.npcName } : {}),
      ...(typeof options?.hour === 'number' ? { hour: options.hour } : {}),
      ...(typeof options?.isShopkeeper === 'boolean' ? { isShopkeeper: options.isShopkeeper } : {}),
    })) as {
      npcName?: string
      hour?: number
      statusLabel?: string
      trespassingIfInside?: boolean
    } | null
    if (res) {
      this.host.pushLog(
        `Schedule (${res.npcName} @ ${String(res.hour ?? 0).padStart(2, '0')}:00): ${res.statusLabel}${res.trespassingIfInside ? ' — Trespassing!' : ''}.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async castTelekinesis(options?: {
    readonly targetName?: string
    readonly targetKind?: 'item' | 'lever' | 'door'
    readonly distanceTiles?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('cast-telekinesis', {
      ...(options?.targetName ? { targetName: options.targetName } : {}),
      ...(options?.targetKind ? { targetKind: options.targetKind } : {}),
      ...(typeof options?.distanceTiles === 'number' ? { distanceTiles: options.distanceTiles } : {}),
    })) as {
      targetName?: string
      targetKind?: string
      distanceTiles?: number
      fatigue?: number
    } | null
    if (!res) {
      this.host.pushLog(`Telekinesis failed: ${options?.targetName ?? 'target'} out of 12-tile range.`)
      this.host.scheduleSync(0)
      return { ok: false, code: 'OUT_OF_TELEKINESIS_RANGE', error: 'Out of range' }
    }
    this.host.pushLog(
      `Telekinesis pulled ${res.targetName} (${res.targetKind}) from ${res.distanceTiles} tiles away (bypassed traps; ${res.fatigue} FT left).`,
    )
    this.host.scheduleSync(0)
    return { ok: true, ...res }
  }

  async evaluateIllusionDefense(options?: {
    readonly defenseKind?: 'invisibility' | 'mirror-image' | 'reflection-shield'
    readonly attackerPerception?: number
    readonly attackerSeeInvisible?: boolean
    readonly incomingSpell?: boolean
    readonly decoys?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-illusion-defense', {
      ...(options?.defenseKind ? { defenseKind: options.defenseKind } : {}),
      ...(typeof options?.attackerPerception === 'number' ? { attackerPerception: options.attackerPerception } : {}),
      ...(options?.attackerSeeInvisible ? { attackerSeeInvisible: true } : {}),
      ...(options?.incomingSpell ? { incomingSpell: true } : {}),
      ...(typeof options?.decoys === 'number' ? { decoys: options.decoys } : {}),
    })) as {
      defenseKind?: string
      attackerHitPenaltyPct?: number
      absorbedByDecoy?: boolean
      remainingDecoys?: number
      reflectedToCaster?: boolean
    } | null
    if (res) {
      this.host.pushLog(
        res.defenseKind === 'invisibility'
          ? `Invisibility active: attacker hit modifier ${res.attackerHitPenaltyPct ?? 0}%.`
          : res.defenseKind === 'mirror-image'
            ? `Mirror Image ${res.absorbedByDecoy ? `absorbed blow (${res.remainingDecoys} decoys left)` : 'exhausted'}.`
            : `Reflection Shield ${res.reflectedToCaster ? 'REFLECTED hostile spell back at caster!' : 'standing by.'}`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async snapshotExtendedSummary(): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('snapshot-extended-summary', {})) as Record<string, unknown> | null
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateWeather(options?: {
    readonly weather?: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog'
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-weather', {
      ...(options?.weather ? { weather: options.weather } : {}),
    })) as {
      weather?: string
      rangedPenaltyPct?: number
      electricalDamageModPct?: number
      fireDamageModPct?: number
    } | null
    if (res) {
      const w = res.weather
      if (w === 'clear' || w === 'overcast' || w === 'rain' || w === 'storm' || w === 'fog') {
        this.host.setCurrentWeather?.(w)
      }
      this.host.pushLog(
        `Weather shifted to ${res.weather ?? 'clear'} (ranged ${res.rangedPenaltyPct ?? 0}%, electrical +${res.electricalDamageModPct ?? 0}%, fire ${res.fireDamageModPct ?? 0}%).`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async recordReputation(options?: {
    readonly action?: 'grant' | 'revoke'
    readonly reputationId?: string
    readonly title?: string
    readonly description?: string
    readonly alignmentDelta?: number
    readonly reactionDelta?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('record-reputation', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.reputationId ? { reputationId: options.reputationId } : {}),
      ...(options?.title ? { title: options.title } : {}),
      ...(options?.description ? { description: options.description } : {}),
      ...(typeof options?.alignmentDelta === 'number' ? { alignmentDelta: options.alignmentDelta } : {}),
      ...(typeof options?.reactionDelta === 'number' ? { reactionDelta: options.reactionDelta } : {}),
    })) as Record<string, unknown> | null
    if (res) {
      this.host.pushLog(
        `Reputation ${options?.action === 'revoke' ? 'revoked' : 'recorded'}: ${options?.title ?? options?.reputationId ?? 'Reputation'}.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async applyBlessingOrCurse(options?: {
    readonly action?: 'apply' | 'remove'
    readonly kind?: 'blessing' | 'curse'
    readonly entryId?: string
    readonly effectId?: string
    readonly label?: string
    readonly logText?: string
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('apply-blessing-or-curse', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.kind ? { kind: options.kind } : {}),
      ...(options?.entryId ? { entryId: options.entryId } : {}),
      ...(options?.effectId ? { effectId: options.effectId } : {}),
      ...(options?.label ? { label: options.label } : {}),
      ...(options?.logText ? { logText: options.logText } : {}),
    })) as Record<string, unknown> | null
    if (res) {
      this.host.pushLog(
        `${options?.kind === 'curse' ? 'Curse' : 'Blessing'} ${options?.action === 'remove' ? 'removed' : 'applied'}: ${options?.label ?? options?.entryId ?? ''}.`,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async readWrittenDocument(options?: {
    readonly docId?: string
    readonly docKind?: 'book' | 'note' | 'telegram'
    readonly title?: string
    readonly unlockedLocation?: string
    readonly firstReadXp?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('read-written-document', {
      ...(options?.docId ? { docId: options.docId } : {}),
      ...(options?.docKind ? { docKind: options.docKind } : {}),
      ...(options?.title ? { title: options.title } : {}),
      ...(options?.unlockedLocation ? { unlockedLocation: options.unlockedLocation } : {}),
      ...(typeof options?.firstReadXp === 'number' ? { firstReadXp: options.firstReadXp } : {}),
    })) as Record<string, unknown> | null
    if (res) {
      this.host.pushLog(`Read ${options?.docKind ?? 'book'}: ${options?.title ?? options?.docId ?? ''}.`)
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateCollegeMastery(options?: {
    readonly college?: string
    readonly action?: 'check' | 'grant'
    readonly baseFatigueCost?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-college-mastery', {
      ...(options?.college ? { college: options.college } : {}),
      ...(options?.action ? { action: options.action } : {}),
      ...(typeof options?.baseFatigueCost === 'number' ? { baseFatigueCost: options.baseFatigueCost } : {}),
    })) as Record<string, unknown> | null
    if (res && options?.action === 'grant') {
      this.host.pushLog(`Achieved Tulla College Mastery in ${options.college ?? 'Magick'} (half fatigue upkeep).`)
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async commandSummonedAlly(options?: {
    readonly action?: 'summon' | 'order' | 'attack-turn' | 'dismiss'
    readonly allyId?: string
    readonly name?: string
    readonly kind?: 'undead' | 'demon' | 'elemental' | 'nature' | 'automaton' | 'arachnid'
    readonly order?: 'attack' | 'guard' | 'follow' | 'wait'
    readonly targetName?: string
    readonly targetAc?: number
    readonly maxHp?: number
    readonly attackDamage?: number
    readonly upkeepFatigue?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('command-summoned-ally', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.allyId ? { allyId: options.allyId } : {}),
      ...(options?.name ? { name: options.name } : {}),
      ...(options?.kind ? { kind: options.kind } : {}),
      ...(options?.order ? { order: options.order } : {}),
      ...(options?.targetName ? { targetName: options.targetName } : {}),
      ...(typeof options?.targetAc === 'number' ? { targetAc: options.targetAc } : {}),
      ...(typeof options?.maxHp === 'number' ? { maxHp: options.maxHp } : {}),
      ...(typeof options?.attackDamage === 'number' ? { attackDamage: options.attackDamage } : {}),
      ...(typeof options?.upkeepFatigue === 'number' ? { upkeepFatigue: options.upkeepFatigue } : {}),
    })) as Record<string, unknown> | null
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateCompanionAiTurn(options?: {
    readonly companionName?: string
    readonly aptitude?: number
    readonly role?: 'healer' | 'melee' | 'ranged' | 'mage'
    readonly autoHealEnabled?: boolean
    readonly targetName?: string
    readonly targetDowned?: boolean
    readonly targetHp?: number
    readonly targetMaxHp?: number
    readonly targetTechAptitude?: number
    readonly enemyName?: string
    readonly enemyAc?: number
    readonly attackDamage?: number
    readonly salvesRemaining?: number
    readonly manaFatigue?: number
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-companion-ai-turn', {
      ...(options?.companionName ? { companionName: options.companionName } : {}),
      ...(typeof options?.aptitude === 'number' ? { aptitude: options.aptitude } : {}),
      ...(options?.role ? { role: options.role } : {}),
      ...(typeof options?.autoHealEnabled === 'boolean' ? { autoHealEnabled: options.autoHealEnabled } : {}),
      ...(options?.targetName ? { targetName: options.targetName } : {}),
      ...(typeof options?.targetDowned === 'boolean' ? { targetDowned: options.targetDowned } : {}),
      ...(typeof options?.targetHp === 'number' ? { targetHp: options.targetHp } : {}),
      ...(typeof options?.targetMaxHp === 'number' ? { targetMaxHp: options.targetMaxHp } : {}),
      ...(typeof options?.targetTechAptitude === 'number' ? { targetTechAptitude: options.targetTechAptitude } : {}),
      ...(options?.enemyName ? { enemyName: options.enemyName } : {}),
      ...(typeof options?.enemyAc === 'number' ? { enemyAc: options.enemyAc } : {}),
      ...(typeof options?.attackDamage === 'number' ? { attackDamage: options.attackDamage } : {}),
      ...(typeof options?.salvesRemaining === 'number' ? { salvesRemaining: options.salvesRemaining } : {}),
      ...(typeof options?.manaFatigue === 'number' ? { manaFatigue: options.manaFatigue } : {}),
    })) as Record<string, unknown> | null
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

  async evaluateFactionStanding(options?: {
    readonly action?: 'adjust' | 'check'
    readonly factionId?: string
    readonly factionName?: string
    readonly delta?: number
    readonly alliedFactionIds?: readonly string[]
    readonly rivalFactionIds?: readonly string[]
  }): Promise<Record<string, unknown>> {
    const res = (await this.host.dispatchGameplay('evaluate-faction-standing', {
      ...(options?.action ? { action: options.action } : {}),
      ...(options?.factionId ? { factionId: options.factionId } : {}),
      ...(options?.factionName ? { factionName: options.factionName } : {}),
      ...(typeof options?.delta === 'number' ? { delta: options.delta } : {}),
      ...(options?.alliedFactionIds ? { alliedFactionIds: options.alliedFactionIds } : {}),
      ...(options?.rivalFactionIds ? { rivalFactionIds: options.rivalFactionIds } : {}),
    })) as Record<string, unknown> | null
    if (res && Array.isArray(res.standings)) {
      this.host.setFactionStandings?.(
        res.standings as ReadonlyArray<{
          readonly factionId: string
          readonly factionName: string
          readonly standing: number
          readonly hostile: boolean
          readonly shopBanned: boolean
          readonly shopPriceMultiplier: number
        }>,
      )
    }
    this.host.scheduleSync(0)
    return { ok: Boolean(res), ...(res ?? {}) }
  }

}
