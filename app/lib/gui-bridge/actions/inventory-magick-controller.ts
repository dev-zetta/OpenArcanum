// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import {
  ArcanumHudController,
  computeEnhancedCraftedBatchQuantity,
  type BetaWorldTargetInfo,
} from '@openarcanum/agate/browser'
import type { EquipmentSlot, ItemRow } from '../../../types/runtime'
import type { PaganGodAltarSpec, SummonedConstructAlly } from '../types'
import {
  COLLEGE_ID_MAP,
  COLLEGE_ORDER,
  DEGREE_INT_REQUIREMENTS,
  DISCIPLINE_ID_MAP,
  DISCIPLINE_ORDER,
  FALLBACK_DEGREE_PARTS,
  PAGAN_GOD_ALTARS,
} from '../data/hud-constants'
import {
  CANONICAL_FOUND_SCHEMATIC_PARTS,
  computeDisciplineManualBonus,
  resolveSchematicOutputQuantity,
  SCHEMATIC_DISCIPLINE_FALLBACK,
} from '../data/archive-schematic-catalog'
import { isSpellKnownInSet } from '../dom-helpers'
import { syncSummonedAllySprites } from '../data/retail-entity-helpers'
import {
  flashActorSprite,
  getHeroTile,
  playWorldSfx,
  resolveSpellSfxCue,
  spawnCollegeSpellVfx,
  spawnFloatingCombatText,
  spawnImpactBurst,
  spawnProjectileTracer,
  spawnSpellGroundHazard,
  syncMaintainedSpellAura,
} from './combat-vfx-overlay'
import { triggerEntityScript } from './world-script-triggers'
import {
  computeOracleCritterKillXp,
  computeOraclePerHitXp,
  computeOracleSpellResolution,
  inferSpellDamageChannel,
  resolveTargetChannelResistance,
  type OracleResistanceProfile,
} from './oracle-combat-math'
import {
  buildArchiveNewspaperIssuePages,
  getLoadedArchiveLoreSync,
} from '../data/archive-lore-catalog'
import { classifyTacticalSpellEffect } from './oracle-combat-mechanics'
import {
  markEnemyCharmed,
  registerDeployedPlayerTrap,
  registerSpellGroundHazard,
  setHeroTacticalBuff,
  triggerNearestTrapWithSpringer,
} from './live-combat-loop'
import { resurrectFallenPlayer } from './oracle-death-resurrection'
import {
  evaluateArmorSizeCompatibility,
  evaluateWeaponMinStrength,
  resolveTwoHandedShieldConflict,
} from './oracle-equipment-rules'
import { resolveOracleConsumableEffect } from './oracle-timed-effects'
import { classifyCraftedDevice, evaluateThrownDeviceAttack } from './oracle-crafted-devices'
import {
  resolveOamodEntityCombatRecord,
  resolveOamodItemCombatStats,
} from '../data/archive-prototype-catalog'

function resolveArmorAppearanceKey(label: string | null | undefined): string {
  if (!label) return 'Underwear'
  const l = label.toLowerCase()
  if (/plate|dwarven|machined|arcane plate|electro/i.test(l)) return 'PlateMail'
  if (/chain|scale|mail|ringmail/i.test(l)) return 'ChainMail'
  if (/leather|stud|hide|brigandine|padded|fur|oilskin/i.test(l)) return 'Leather'
  if (/barbarian|savage|tribal/i.test(l)) return 'Barbarian'
  if (/robe|mystic|mage|wizard|druid|priest|cloak|mantle/i.test(l)) return 'Robe'
  if (/coat|trench|duster|smoking jacket|fancy suit|gentleman|suit|tuxedo/i.test(l)) return 'CityDweller'
  if (/dress|gown|noble|fine/i.test(l)) return 'CityDweller'
  if (/shirt|tunic|peasant|villager|rag|cloth/i.test(l)) return 'Villager'
  return 'CityDweller'
}

function resolveWeaponAppearanceKey(label: string | null | undefined): string {
  if (!label) return 'Unarmed'
  const l = label.toLowerCase()
  if (/rifle|musket|shotgun|tesla|pyrotechnic|looking-glass|mechanized|hand cannon|repeater|blunderbuss|gun/i.test(l)) {
    return 'TechGun'
  }
  if (/pistol|revolver|flintlock|derringer|clarington/i.test(l)) return 'Pistol'
  if (/bow|longbow|shortbow|compound/i.test(l)) return 'Bow'
  if (/staff|quarterstaff|rod|wand|cane/i.test(l)) return 'Staff'
  if (/dagger|knife|dirk|stiletto|shiv/i.test(l)) return 'Dagger'
  if (/greatsword|claymore|bastard|falchion|two-handed|longsword|broad\s*sword/i.test(l)) return 'Longsword'
  if (/sword|rapier|scimitar|katana|sabre|saber|cutlass|blade/i.test(l)) return 'Sword'
  if (/axe|hatchet|cleaver|halberd/i.test(l)) return 'Axe'
  if (/mace|hammer|club|flail|morningstar|maul|crowbar|wrench/i.test(l)) return 'Mace'
  return 'Sword'
}

export function syncPlayerEquipmentAppearance(b: AuthoritativeGuiBridge): void {
  const clientAny = b.client as unknown as {
    setLocalEquipmentAppearance?: (override: {
      armor?: string
      variant?: number
      weapon?: string
      shield?: 'None' | 'Shield'
    }) => void
  }
  if (typeof clientAny.setLocalEquipmentAppearance !== 'function') return
  const nativeItems = b.latestInventory?.items ?? []
  const torsoItem = b.localEquippedSlots.get('torso') ?? nativeItems.find(i => i.equippedSlot === 'torso')
  const weaponItem = b.localEquippedSlots.get('weapon') ?? nativeItems.find(i => i.equippedSlot === 'weapon')
  const shieldItem = b.localEquippedSlots.get('shield') ?? nativeItems.find(i => i.equippedSlot === 'shield')
  // Original Arcanum 1.0.7.4 parity: equipped weapons & shields stay sheathed (Unarmed idle pose)
  // outside combat mode, and are drawn only when Combat Mode is active or engaged in combat.
  const vm = b.controller.viewModel
  const weaponDrawn = Boolean(vm.inTurnBasedCombat || vm.combatMode !== 'realtime' || b.inCombatMusicActive)
  clientAny.setLocalEquipmentAppearance({
    armor: resolveArmorAppearanceKey(torsoItem?.label),
    variant: 0,
    weapon: weaponDrawn ? resolveWeaponAppearanceKey(weaponItem?.label) : 'Unarmed',
    shield: weaponDrawn && shieldItem ? 'Shield' : 'None',
  })
}

export async function useOrEquipInventoryItem(b: AuthoritativeGuiBridge, 
  queryOrId: string,
): Promise<{ ok: boolean; action?: string; item?: string; slot?: string; documentTitle?: string; error?: string }> {
  const q = queryOrId.trim()
  if (!q) return { ok: false, error: 'Expected item id or name' }
  const qLower = q.toLowerCase()
  const allItems = b.getUnifiedInventoryItems()
  const found = allItems.find(
    i => i.id === q || i.id.toLowerCase().includes(qLower) || i.label.toLowerCase().includes(qLower),
  )
  if (!found) return { ok: false, error: `No inventory item matched "${q}"` }

  const lower = found.label.toLowerCase()
  if (lower.includes('passport')) {
    b.dialogueGlobalFlags.set(2130, 1)
    const rumor =
      "Preston Radcliffe's passport identifies him as an elderly passenger from Tarant aboard the doomed IFS Zephyr."
    if (!b.recordedRumors.includes(rumor)) b.recordedRumors.push(rumor)
    b.pushLog("Examined Preston Radcliffe's Passport — recorded clue in Logbook.")
    b.openWrittenDocument({
      title: 'Preston Radcliffe — Passport',
      kind: 'note',
      pages: [
        'UNITED KINGDOM OF TARANT — PASSENGER PASSPORT\n\nBearer: Preston Radcliffe\nResidence: Tarant\nVessel: I.F.S. Zephyr (Caladon → Tarant Inaugural Flight)\n\n[A blood-stained passport recovered from the dying gnome at the crash site. Whatever drove him onto the Zephyr with the silver signet ring began in Tarant or Roseborough.]',
      ],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'Preston Radcliffe — Passport' }
  }
  if (lower.includes('matchbook')) {
    const rumor =
      "A matchbook from The Roseborough Inn was found on Preston Radcliffe's body. Someone in Shrouded Hills may recognize his effects."
    if (!b.recordedRumors.includes(rumor)) b.recordedRumors.push(rumor)
    b.pushLog('Examined Matchbook from The Roseborough Inn — recorded clue in Logbook.')
    b.openWrittenDocument({
      title: 'Matchbook — The Roseborough Inn',
      kind: 'note',
      pages: [
        'THE ROSEBOROUGH INN\n"Finest Lodging on the Southern Coast"\n\n[Inside the matchbook cover, several matches have been struck. Preston Radcliffe stayed at the Roseborough Inn shortly before boarding the I.F.S. Zephyr.]',
      ],
    })
    return {
      ok: true,
      action: 'examine-document',
      item: found.label,
      documentTitle: 'Matchbook — The Roseborough Inn',
    }
  }
  if (lower.includes('purchase order') || lower.includes('telegram') || found.id.includes('AE1C189D')) {
    b.dialogueGlobalFlags.set(1022, 1)
    if (b.retailStoryState < 2) b.retailStoryState = 2
    for (const qDone of [1010, 1011]) {
      if ((b.retailQuestStates.get(qDone) ?? 0) < 4) {
        b.advanceRetailQuest(qDone, 4)
      }
    }
    if ((b.retailQuestStates.get(1012) ?? 0) < 2) {
      b.advanceRetailQuest(1012, 2)
    }
    const rText =
      b.retailQuestLog.rumors['2038'] ??
      'P. Schuyler & Sons sold the silver signet ring ("G.B.") to the Tarant industrialist Gilbert Bates.'
    b.knownRumorIds.add(2038)
    if (!b.recordedRumors.includes(rText)) b.recordedRumors.push(rText)
    const noteText =
      'P. SCHUYLER & SONS — CUSTOM SIGNET ORDER\n\nItem: Sterling Silver Signet Ring, engraved "G.B."\nPurchaser: Gilbert Bates, Bates Estate, Tarant\nStatus: Delivered & Paid in Full'
    b.pushLog("Examined Signet Ring Purchase Order — Gilbert Bates is the ring's original owner!")
    b.openWrittenDocument({
      title: found.label,
      kind: 'note',
      pages: [noteText],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: found.label }
  }
  if (
    found.id.includes('FECE330C') ||
    found.prototypeId === 14086 ||
    lower.includes("gorad's note") ||
    lower.includes("k'an hua")
  ) {
    b.dialogueGlobalFlags.set(1099, 1)
    b.dialogueGlobalFlags.set(2744, 1)
    if (b.retailStoryState < 15) b.retailStoryState = 15
    if ((b.retailQuestStates.get(1016) ?? 0) < 4) {
      b.advanceRetailQuest(1016, 4)
    }
    b.discoveredAreaIds.add(4)
    const rText =
      b.retailQuestLog.rumors['2104'] ??
      "K'an Hua's note in M'in Gorad's chamber reveals that the Black Mountain Clan is being worked in the Void to hasten Arronax's return, and orders the destruction of the Vendigroth Device."
    b.knownRumorIds.add(2104)
    if (!b.recordedRumors.includes(rText)) b.recordedRumors.push(rText)
    const noteText = (
      b.retailGameNotes['1030'] ??
      "Stennar's escape from the Void using the unfinished gate pushed our timetable back a fair amount. The dwarves are now being worked twice as hard to facilitate the imminent return of Arronax. Please report on your progress in regards to the Vendigroth matter. We must destroy the device in order to ensure the success of our plan.\n\n— K'an Hua"
    ).replaceAll('\r\n', '\n')
    b.pushLog("Examined K'an Hua's Note to M'in Gorad — Arronax's return & the Vendigroth plot revealed!")
    b.openWrittenDocument({
      title: "K'an Hua's Note to M'in Gorad",
      kind: 'note',
      pages: [noteText],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: "K'an Hua's Note to M'in Gorad" }
  }
  if (found.id.includes('A7A20E8D') || lower.includes('horror among') || lower.includes('dark elves')) {
    if (b.retailStoryState < 14) b.retailStoryState = 14
    b.knownRumorIds.add(2005)
    b.knownRumorIds.add(2001)
    const rText =
      b.retailQuestLog.rumors['2005'] ??
      "Renford A. Terwilliger's forbidden volume 'Horror Among the Dark Elves' pins the hidden dark-elf city of T'sen-Ang deep within the northern Glimmering Forest."
    if (!b.recordedRumors.includes(rText)) b.recordedRumors.push(rText)
    for (const qDone of [1020, 1022]) {
      b.advanceRetailQuest(qDone, 4)
    }
    b.discoveredAreaIds.add(16)
    const noteText = (
      b.retailGameNotes['1230'] ??
      "HORROR AMONG THE DARK ELVES\nBy Renford A. Terwilliger\n\nDedicated to dearest Raven of Qintarra.\n\nBeyond the misty canopies west of Qintarra, at the northern edge of the Glimmering Forest, stand the blood-soaked treetops of T'sen-Ang — stronghold of M'in Gorad and the Dark Elves who broke from the Silver Lady's rule in the Age of Legends."
    ).replaceAll('\r\n', '\n')
    b.pushLog("Read 'Horror Among the Dark Elves' — T'sen-Ang (#16) marked on World Map!")
    b.openWrittenDocument({
      title: 'Horror Among the Dark Elves — Renford A. Terwilliger',
      kind: 'book',
      pages: [noteText],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'Horror Among the Dark Elves' }
  }
  if (found.id.includes('1C7A4BAC') || lower.includes('curse of t') || lower.includes("t'sen-ang")) {
    if (b.retailStoryState < 12) b.retailStoryState = 12
    b.knownRumorIds.add(2099)
    const rText =
      b.retailQuestLog.rumors['2099'] ??
      "'The Curse of T'sen-Ang' notes that the last surviving copy of Terwilliger's 'Horror Among the Dark Elves' passed into the estate of Victor Misk in Caladon."
    if (!b.recordedRumors.includes(rText)) b.recordedRumors.push(rText)
    b.discoveredAreaIds.add(4)
    for (const qAcc of [1022, 1048]) {
      if ((b.retailQuestStates.get(qAcc) ?? 0) < 2) {
        b.advanceRetailQuest(qAcc, 2)
      }
    }
    b.pushLog("Read 'The Curse of T'sen-Ang' — Caladon (#4) marked on World Map!")
    b.openWrittenDocument({
      title: "The Curse of T'sen-Ang",
      kind: 'book',
      pages: [
        "THE CURSE OF T'SEN-ANG\n\nEvery collector who possessed Renford A. Terwilliger's suppressed account, 'Horror Among the Dark Elves', met an untimely end. The sole remaining volume was last catalogued in the private collection of Victor Misk of Caladon, whose family plot lies in Roseborough.",
      ],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: "The Curse of T'sen-Ang" }
  }
  if (found.id.includes('DA52E2FD') || lower.includes('terwilliger')) {
    if (b.retailStoryState < 11) b.retailStoryState = 11
    b.advanceRetailQuest(1021, 4)
    if ((b.retailQuestStates.get(1022) ?? 0) < 2) {
      b.advanceRetailQuest(1022, 2)
    }
    b.pushLog("Examined Renford A. Terwilliger's Obituary — author of 'Horror Among the Dark Elves'!")
    b.openWrittenDocument({
      title: 'The Tarantian — Obituary of Renford A. Terwilliger',
      kind: 'newspaper',
      pages: buildArchiveNewspaperIssuePages({
        title: 'OBITUARY — RENFORD A. TERWILLIGER (1804)',
        body: "Noted Tarant historian and explorer Renford A. Terwilliger passed away yesterday. Best known for his controversial anthropological monograph 'Horror Among the Dark Elves', Terwilliger maintained until his final days that a hidden dark-elf enclave endures in the Glimmering Forest.",
      }),
    })
    return {
      ok: true,
      action: 'examine-document',
      item: found.label,
      documentTitle: "Renford A. Terwilliger's Obituary",
    }
  }
  if (
    found.id.includes('A4CE79E3') ||
    found.prototypeId === 5214 ||
    lower.includes('saint mannox') ||
    lower.includes('mannox')
  ) {
    b.dialogueGlobalFlags.set(2020, 1)
    b.knownRumorIds.add(2004)
    const rText =
      b.retailQuestLog.rumors['2004'] ??
      "Saint Mannox's hidden journal reveals that K'an Hua betrayed Nasrudin, murdered Mannox by entombing him beneath Roseborough, and forged the Panarii relic cult while Nasrudin sailed across the waters to the Isle of Thanatos."
    if (!b.recordedRumors.includes(rText)) b.recordedRumors.push(rText)
    b.pushLog("Read the Journal of Saint Mannox — K'an Hua's betrayal & Nasrudin's voyage to Thanatos uncovered!")
    b.openWrittenDocument({
      title: 'Journal of Saint Mannox',
      kind: 'book',
      pages: [
        "JOURNAL OF SAINT MANNOX\n\nMay Nasrudin forgive my silence. K'an Hua did not witness my ascension — he sealed me within this vault when I uncovered his deceit.\n\nThe skeleton resting beneath the First Panarii Temple in Caladon is not Nasrudin's, nor did Nasrudin perish upon the mainland. After the Banishment of Arronax, Nasrudin crossed the southern waters to the Isle of Thanatos to keep eternal vigil against the Void.",
      ],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'Journal of Saint Mannox' }
  }
  if (
    found.id.includes('8744B48D') ||
    found.id === 'dlg-item-5207' ||
    found.prototypeId === 5207 ||
    lower.includes('discrepancy') ||
    lower.includes('archaeon')
  ) {
    b.dialogueGlobalFlags.set(2037, 1)
    b.dialogueGlobalFlags.set(2040, 1)
    if (b.retailStoryState < 17) b.retailStoryState = 17
    b.discoveredAreaIds.add(3)
    b.knownRumorIds.add(2073)
    const noteText = (
      b.retailGameNotes['1020'] ??
      'I\'ve found a discrepancy in the translations of the Archaeon. We assumed that "southernmost tip of the land" meant the MAINLAND. Not true. This older translation says Nasrudin "crossed the waters" and then laid himself down to rest.\nPerhaps his remains are not here, but on the Isle of Thanatos. The island is southernmost of ANY land in Arcanum.'
    ).replaceAll('\r\n', '\n')
    b.pushLog("Examined Gunther's Archaeon Translation Note — Nasrudin crossed the waters to Thanatos!")
    b.openWrittenDocument({
      title: "Gunther's Archaeon Note",
      kind: 'note',
      pages: [noteText],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: "Gunther's Archaeon Note" }
  }
  if (found.id.includes('5A27E4A1') || lower.includes('thanatos') || lower.includes('ashlag')) {
    b.discoveredAreaIds.add(51)
    b.discoveredAreaIds.add(54)
    b.discoveredAreaIds.add(23)
    b.pushLog(
      "Read Explorer's Journal on Thanatos — Ashlag Village (#51), Land Bridge (#54) & Nasrudin's Sanctuary (#23) marked!",
    )
    b.openWrittenDocument({
      title: 'Expedition Journal — Isle of Thanatos',
      kind: 'book',
      pages: [
        'EXPEDITION TO THE ISLE OF THANATOS\n\nThree weeks ashore upon this mist-choked jungle island. Far to the northeast lies the ruined Village of the Ashlag Tribe, slaughtered by a dreadful beast in the swamps.\n\nBeyond the eastern ridge spans a narrow Land Bridge leading to a secluded headland where the natives whispered an ancient elven sage still walks among the banyan trees.',
      ],
    })
    return {
      ok: true,
      action: 'examine-document',
      item: found.label,
      documentTitle: 'Expedition Journal — Isle of Thanatos',
    }
  }
  if (
    lower.includes("m'in gorad") ||
    lower.includes('gorad') ||
    found.prototypeId === 5203 ||
    found.prototypeId === 14083
  ) {
    const rText =
      b.retailQuestLog.rumors['2046'] ??
      "M'in Gorad's letter proves that dark elves operating through Stillwater arranged the banishment of the Black Mountain Clan."
    b.knownRumorIds.add(2046)
    if (!b.recordedRumors.includes(rText)) b.recordedRumors.push(rText)
    const noteText = (
      b.retailGameNotes['1180'] ??
      b.retailGameNotes['1024'] ??
      "Loghaire,\n\nThe judgement on the Black Mountain Clan has been passed. Make certain they are at the appointed meeting place at the agreed upon time. I speak with the authority of the Silver Lady, Queen of the Elves. If all conditions are not met, we will next meet upon the field of battle.\n\n— M'in Gorad"
    ).replaceAll('\r\n', '\n')
    b.pushLog("Examined M'in Gorad's Letter — dark elves traced to Stillwater & Qintarra!")
    b.openWrittenDocument({
      title: found.label,
      kind: 'note',
      pages: [noteText],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: found.label }
  }
  if (found.id.includes('CFD5ED68') || found.prototypeId === 5616 || lower.includes('vendigroth device')) {
    if (b.retailStoryState < 19) b.retailStoryState = 19
    if ((b.retailQuestStates.get(1028) ?? 0) < 2) {
      b.retailQuestStates.set(1028, 2)
      void b.dispatchGameplay('update-shared-quest', { questId: 'quest-1028', status: 'accepted' })
    }
    b.discoveredAreaIds.add(13)
    b.discoveredAreaIds.add(14)
    b.syncStoryDrivenWorldEntities()
    b.pushLog('Examined The Vendigroth Device — Nasrudin awaits at the Ring of Brodgar!')
    b.openWrittenDocument({
      title: 'The Vendigroth Device',
      kind: 'book',
      pages: [
        "VENDIGROTHIAN SOUL-SEVERANCE APPARATUS\n\nForged in the deepest subterranean vault of Vendigroth on the eve of Arronax's wrath, this intricate brass-and-quartz resonator generates a harmonic anti-necromantic field capable of severing an immortal Void-bound spirit from the mortal plane forever.\n\nReturn immediately to Nasrudin at the Ring of Brodgar outside Roseborough to undergo the Banishment into the Void.",
      ],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'The Vendigroth Device' }
  }
  if (
    found.id.includes('94A676E1') ||
    found.id.includes('A3B8B500') ||
    found.id.includes('06901CF2') ||
    found.id.includes('E890A9B2') ||
    lower.includes('wanderer') ||
    lower.includes('canto')
  ) {
    b.dialogueGlobalFlags.set(2552, 1)
    b.syncStoryDrivenWorldEntities()
    b.pushLog("Read Pelojian's Verses of the Wanderer — the four school symbols align around Pelojian's Pool!")
    b.openWrittenDocument({
      title: 'Verses of the Wanderer — Pelojian of Tulla',
      kind: 'note',
      pages: [
        'VERSES OF THE WANDERER\n\n"First tread the shadow where Phantasm gleams,\nThen cross the threshold of Diviner\'s dreams;\nNext bind the Elements in mortal clay,\nLast speak to Time before the break of day.\nBear my silver amulet unto the pool,\nAnd wake the sleeper of the mystic school."',
      ],
    })
    return { ok: true, action: 'examine-document', item: found.label, documentTitle: 'Verses of the Wanderer' }
  }
  if (
    found.prototypeId === 3619 ||
    found.prototypeId === 10124 ||
    lower.includes("dragon's blood") ||
    lower.includes('dragon blood')
  ) {
    const mapId = (b.client as unknown as { map?: { id?: string } }).map?.id ?? ''
    if (mapId === 'Temple of the Derian Ka') {
      b.dialogueGlobalFlags.set(2680, 1)
      const bloodIdx = b.lootedRetailItems.findIndex(i => i.id === found.id)
      if (bloodIdx >= 0) b.lootedRetailItems.splice(bloodIdx, 1)
      b.syncStoryDrivenWorldEntities()
      b.pushLog(
        "Poured the Dragon's Blood over the ancient skeleton — flesh knits upon bone and Torian Kel rises!",
      )
      await b.openRetailDialogue('dialogue/01661torian_kel.json', 'Torian Kel', 68, 1, '6657C4AD', 6616)
      return { ok: true, action: 'revive-torian-kel', item: found.label }
    }
    b.pushLog("Carry the Dragon's Blood into the Temple of the Derian-Ka to restore the cursed skeleton.")
    b.scheduleSync(0)
    return { ok: true, action: 'examine-item', item: found.label }
  }
  if (
    lower.includes('schematic') ||
    lower.includes('pyrotechnic axe') ||
    lower.includes('automaton') ||
    lower.includes("droch's warbringer") ||
    lower.includes('warbringer')
  ) {
    if (
      lower.includes('schematic') ||
      found.type === 'Written' ||
      found.type === 'Scroll' ||
      found.type === 'Generic'
    ) {
      const strippedName = lower.replace(/^schematic\s*:\s*/i, '').replace(/\s*schematic\s*/gi, '').trim()
      const foundCat = ArcanumHudController.catalogs.schematics.find(
        s =>
          s.source === 'found' &&
          (lower.includes(s.name.toLowerCase()) ||
            (strippedName.length >= 3 && s.name.toLowerCase().includes(strippedName))),
      )
      if (foundCat) {
        const learned = await b.learnFoundSchematic(foundCat.id)
        if (learned.ok) {
          b.consumeHeroInventoryUnit(found.id, 1)
          b.selectedDiscipline = foundCat.primaryDiscipline
          b.selectedSchematicType = 'found'
          b.openWindow('schematics')
          return { ok: true, action: 'learn-schematic', item: found.label, documentTitle: foundCat.name }
        }
      }
    }
  }
  // Newspapers ("The Tarantian")
  if (lower.includes('tarantian') || lower.includes('newspaper')) {
    b.openWrittenDocument({
      title: found.label,
      kind: 'newspaper',
      pages: buildArchiveNewspaperIssuePages(),
    })
    b.pushLog(`Opened ${found.label}.`)
    b.scheduleSync(0)
    return { ok: true, action: 'read-newspaper', item: found.label, documentTitle: found.label }
  }

  // Magick Spell Scrolls ("Scroll of Harm", "Scroll of Unlocking Cantrip", "Exit Scroll", etc.)
  if (
    !lower.includes('schematic') &&
    (found.type === 'Scroll' || /\bscroll\b/i.test(found.label))
  ) {
    const rawSpellQuery = found.label
      .replace(/^scroll\s*(?:of|:|-)\s*/i, '')
      .replace(/\s*scroll$/i, '')
      .trim()
    const scrollSpell =
      b.resolveSpellCatalogEntry(rawSpellQuery) ??
      (/^exit$/i.test(rawSpellQuery) ? b.resolveSpellCatalogEntry('Teleport') : null)
    if (scrollSpell) {
      b.consumeHeroInventoryUnit(found.id, 1)
      const castRes = await castSpellOnWorldTarget(b, scrollSpell.spellId, undefined, undefined, { viaScroll: true })
      if (castRes.ok) {
        b.pushLog(`Invoked ${found.label} (${scrollSpell.name})!`)
      }
      b.scheduleSync(0)
      return { ok: castRes.ok, action: 'cast-scroll', item: found.label, ...(castRes.error ? { error: castRes.error } : {}) }
    }
  }

  if (
    lower.includes('note') ||
    lower.includes('letter') ||
    lower.includes('journal') ||
    lower.includes('wilhemina')
  ) {
    const noteText =
      b.retailGameNotes['1063'] ??
      'My dearest Jared,\n\nI board the I.F.S. Zephyr this morning bound for Tarant. Every newspaper hails this marvel of steam and hydrogen, yet I cannot shake an uneasy chill. Watch for my telegram upon arrival.\n\nForever yours,\nWilhemina'
    b.openWrittenDocument({
      title: found.label,
      kind: 'note',
      pages: [noteText],
    })
    return { ok: true, action: 'read-note', item: found.label, documentTitle: found.label }
  }

  const isWheelClanSpectacles =
    found.prototypeId === 2806 || found.prototypeId === 8227 || lower.includes('spectacle')
  const isPelojiansAmulet =
    found.id.includes('3DE88D4C') ||
    found.prototypeId === 8181 ||
    found.prototypeId === 2848 ||
    lower.includes('pelojian')
  const isKryggirdsFalchion =
    found.id.includes('6B6F22E4') ||
    found.prototypeId === 2008 ||
    lower.includes('kryggird') ||
    lower.includes('falchion')

  // Crafted Explosives, Chemistry Vials, Mechanical Floor Traps & Field Tools
  const craftedDevice = classifyCraftedDevice(found.label)
  if (craftedDevice) {
    const consumeOneDevice = () => {
      const lIdx = b.lootedRetailItems.findIndex(i => i.id === found.id)
      if (lIdx >= 0) {
        const curQty = b.lootedRetailItems[lIdx]?.quantity ?? 1
        if (curQty > 1) b.lootedRetailItems[lIdx] = { ...b.lootedRetailItems[lIdx]!, quantity: curQty - 1 }
        else b.lootedRetailItems.splice(lIdx, 1)
      } else {
        b.consumedShopQuantities.set(found.id, (b.consumedShopQuantities.get(found.id) ?? 0) + 1)
      }
    }
    const [hx, hy] = getHeroTile(b)
    if (craftedDevice.kind === 'mechanical-trap') {
      consumeOneDevice()
      const trapId = `trap:${craftedDevice.canonicalName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}:${Date.now()}`
      await b
        .dispatchGameplay('deploy-mechanical-trap', {
          action: 'deploy',
          trapId,
          trapName: craftedDevice.canonicalName,
        })
        .catch(() => {})
      registerDeployedPlayerTrap(b, {
        id: trapId,
        name: craftedDevice.canonicalName,
        tile: [hx, hy],
        radiusTiles: craftedDevice.aoeRadiusTiles,
        hpDamage: craftedDevice.baseHpDamage,
        immobilizeMs: craftedDevice.trapImmobilizeMs,
      })
      spawnSpellGroundHazard(b, trapId, [hx, hy], 'earth', craftedDevice.canonicalName, 60000, 46)
      playWorldSfx(b, 'sfx:trap-arm', [hx, hy])
      spawnFloatingCombatText(b, hx, hy, `ARMED ${craftedDevice.canonicalName.toUpperCase()}`, 'status')
      b.pushLog(`Armed ${craftedDevice.canonicalName} at tile [${hx}, ${hy}] (${craftedDevice.baseHpDamage} dmg)!`)
      b.scheduleSync(0)
      return { ok: true, action: 'deploy-trap', item: found.label }
    }
    if (craftedDevice.kind === 'field-tool') {
      if (craftedDevice.toolEffect === 'trap-springer') {
        const sprung = triggerNearestTrapWithSpringer(b, [hx, hy], craftedDevice.aoeRadiusTiles)
        playWorldSfx(b, 'sfx:trap-arm', [hx, hy])
        spawnFloatingCombatText(b, hx, hy, sprung.triggered ? 'TRAP SPRUNG!' : 'NO TRAP NEARBY', 'status')
        b.pushLog(
          sprung.triggered
            ? `Activated Trap Springer — safely detonated ${sprung.label}!`
            : 'Activated Trap Springer — no armed traps within 6 tiles.',
        )
        b.scheduleSync(0)
        return { ok: true, action: 'use-tool', item: found.label }
      }
      if (craftedDevice.toolEffect === 'skeleton-key') {
        const lockRes = await b.pickLockWorldTarget()
        return { ok: lockRes.ok, action: 'use-tool', item: found.label, ...(lockRes.error ? { error: lockRes.error } : {}) }
      }
      if (craftedDevice.toolEffect === 'flow-spektrometer') {
        await b.spotAndDisarmWorldTraps('spot')
        spawnFloatingCombatText(b, hx, hy, 'FLOW SPEKTROMETER SCAN', 'spell')
        b.pushLog('Flow Spektrometer sweeps 14 tiles for magickal traps and arcane fields!')
        b.scheduleSync(0)
        return { ok: true, action: 'use-tool', item: found.label }
      }
      if (craftedDevice.toolEffect === 'animal-scent') {
        consumeOneDevice()
        const ents = (b.client as unknown as { world?: { entityManager?: { entities?: Map<string, unknown> } } }).world
          ?.entityManager?.entities
        let pacified = 0
        if (ents) {
          for (const ent of ents.values()) {
            const rec = ent as Record<string, unknown>
            const disp = b.resolveEntityDisplayName(rec)
            if (/wolf|bear|boar|rat|spider|dog|kite/i.test(disp)) {
              const sp = String(rec.sourcePath ?? rec.id ?? '')
              if (sp) {
                markEnemyCharmed(b, sp, 45000)
                pacified++
              }
            }
          }
        }
        spawnFloatingCombatText(b, hx, hy, 'ANIMAL SCENT ACTIVE', 'status')
        b.pushLog(`Applied Animal Scent — pacified ${pacified} nearby wild beast(s) for 45 seconds!`)
        b.scheduleSync(0)
        return { ok: true, action: 'use-tool', item: found.label }
      }
      if (craftedDevice.toolEffect === 'clockwork-decoy') {
        consumeOneDevice()
        const deployed = b.deployMechanicalConstruct('Clockwork Decoy', found)
        return { ok: deployed.ok, action: 'deploy-construct', item: found.label }
      }
    }
    if (craftedDevice.kind === 'thrown-grenade') {
      const target = b.findNearbyLivingHostile(16)
      const clientAny = b.client as unknown as {
        map?: unknown
        world?: { entityManager?: { entities?: Map<string, unknown> } }
      }
      const entities = clientAny.world?.entityManager?.entities
      let targetEnt: Record<string, unknown> | null = null
      let tx = hx + 3
      let ty = hy
      if (target && entities) {
        for (const ent of entities.values()) {
          const rec = ent as Record<string, unknown>
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          if (sp === target.id) {
            targetEnt = rec
            const loc = (rec.base as { location?: { x?: number; y?: number } } | undefined)?.location
            tx = Math.round(loc?.x ?? tx)
            ty = Math.round(loc?.y ?? ty)
            break
          }
        }
      }
      const snap = b.controller.viewModel.snapshot
      const actor = snap?.actor
      const throwSkill = actor?.skills.throwing ?? { ranks: 0, training: 'none' as const }
      const targetResMeta = (targetEnt?.base as { resistance?: OracleResistanceProfile } | undefined)?.resistance
      const resPct = resolveTargetChannelResistance(craftedDevice.channel, targetResMeta, 0)
      const distTiles = Math.max(1, Math.hypot(tx - hx, ty - hy))
      const thrown = evaluateThrownDeviceAttack(craftedDevice, {
        distanceTiles: distTiles,
        strength: actor?.attributes.strength ?? 8,
        dexterity: actor?.attributes.dexterity ?? 8,
        throwingRanks: throwSkill.ranks,
        throwingTraining: throwSkill.training,
        throwerAptitude: actor?.aptitude ?? 0,
        targetResistancePct: resPct,
      })
      if (!thrown.inRange) {
        const msg = `Target is out of throwing range for ${craftedDevice.canonicalName} (${Math.round(distTiles)}/${thrown.maxRangeTiles} tiles)!`
        b.pushLog(msg)
        b.scheduleSync(0)
        return { ok: false, action: 'throw-grenade', item: found.label, error: msg }
      }
      consumeOneDevice()
      await b
        .dispatchGameplay('evaluate-throwing-range', {
          weaponName: craftedDevice.canonicalName,
          distanceTiles: Math.min(thrown.maxRangeTiles, Math.max(1, Math.round(distTiles))),
        })
        .catch(() => {})
      spawnProjectileTracer(b, [hx, hy], [tx, ty], craftedDevice.channel === 'fire' ? 'fire' : 'thrown')
      spawnImpactBurst(b, tx, ty, craftedDevice.channel === 'fire' ? 'fire' : 'ranged')
      playWorldSfx(b, 'sfx:explosion', [tx, ty])
      if (craftedDevice.groundFireDurationMs > 0) {
        const hzId = `grenade-hz-${Date.now()}`
        spawnSpellGroundHazard(b, hzId, [tx, ty], 'fire', craftedDevice.canonicalName, craftedDevice.groundFireDurationMs, 68)
        registerSpellGroundHazard(b, {
          id: hzId,
          tile: [tx, ty],
          radiusTiles: craftedDevice.aoeRadiusTiles,
          dotDamage: 5,
          rootOnly: false,
          durationMs: craftedDevice.groundFireDurationMs,
          label: `${craftedDevice.canonicalName} Fire`,
        })
      }
      const allowFriendlyFire = snap?.hostRules?.friendlyFireDamage === true
      let hitCount = 0
      if (entities) {
        for (const ent of entities.values()) {
          const rec = ent as Record<string, unknown>
          if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
          const oBase = rec.base as
            | { type?: string; location?: { x?: number; y?: number }; health?: { damage?: number }; flags?: { has?: (f: string) => boolean; add?: (f: string) => void } }
            | undefined
          if (!oBase || !oBase.location) continue
          if (oBase.flags?.has?.('Off') || oBase.flags?.has?.('Destroyed')) continue
          const ox = Math.round(oBase.location.x ?? 0)
          const oy = Math.round(oBase.location.y ?? 0)
          const d = Math.hypot(ox - tx, oy - ty)
          if (d > craftedDevice.aoeRadiusTiles) continue
          if (craftedDevice.demolishesDoors && (oBase.type === 'Portal' || oBase.type === 'Container')) {
            const pid = String(rec.sourcePath ?? rec.id ?? '')
            if (pid) {
              b.unlockedWorldLockIds.add(pid)
              b.jammedWorldLockIds.delete(pid)
              spawnFloatingCombatText(b, ox, oy, 'BLASTED OPEN!', 'crit')
            }
            continue
          }
          if (oBase.type !== 'Npc') continue
          const oName = b.resolveEntityDisplayName(rec)
          if (!allowFriendlyFire && b.recruitedNpcNames.has(oName)) continue
          const oid = String(rec.sourcePath ?? rec.id ?? '')
          if (!oid) continue
          let oStat = b.retailCombatStats.get(oid)
          if (!oStat) {
            const oamodEnt = resolveOamodEntityCombatRecord(b, rec, oName)
            oStat = { hp: oamodEnt.initialHp, maxHp: oamodEnt.maxHp }
            b.retailCombatStats.set(oid, oStat)
          }
          if (oStat.hp <= 0) continue
          const dmg = Math.max(0, d <= 1.2 ? thrown.finalHpDamage : Math.round(thrown.finalHpDamage * 0.7))
          if (dmg > 0) {
            oStat.hp = Math.max(0, oStat.hp - dmg)
            flashActorSprite(rec, 0xff7722, 200)
            spawnFloatingCombatText(b, ox, oy, `-${dmg}`, 'crit')
          }
          if (craftedDevice.stunDurationMs > 0 && oStat.hp > 0) {
            b.retailEnemyStatuses.set(oid, {
              ...(b.retailEnemyStatuses.get(oid) ?? {}),
              stunnedUntil: performance.now() + craftedDevice.stunDurationMs,
            })
            spawnFloatingCombatText(b, ox, oy, 'STUNNED!', 'status', { offsetY: -22, delayMs: 80 })
          }
          if (oStat.hp <= 0) {
            const crit = (rec.critter ?? {}) as { deathTime?: number }
            crit.deathTime = 1
            if (oBase.health) oBase.health.damage = 32000
            oBase.flags?.add?.('Flat')
            oBase.flags?.add?.('NoBlock')
            void b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: 75 }).catch(() => {})
          }
          hitCount++
        }
      }
      if (thrown.finalHpDamage > 0 && hitCount > 0) {
        const hitXp = computeOraclePerHitXp(thrown.finalHpDamage, 2)
        void b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: hitXp }).catch(() => {})
      }
      b.pushLog(
        `Threw ${craftedDevice.canonicalName} (${thrown.hit ? 'direct hit' : 'graze splash'}, ${thrown.finalHpDamage} ${craftedDevice.channel} dmg across ${hitCount} target(s))!`,
      )
      b.scheduleSync(0)
      return { ok: true, action: 'throw-grenade', item: found.label }
    }
  }
  if (found.equippedSlot) {
    if (b.localEquippedSlots.get(found.equippedSlot)?.id === found.id) {
      b.localEquippedSlots.delete(found.equippedSlot)
      if (isWheelClanSpectacles) b.dialogueGlobalFlags.set(2095, 0)
      if (isPelojiansAmulet) b.dialogueGlobalFlags.set(2552, 0)
      syncPlayerEquipmentAppearance(b)
      playWorldSfx(b, 'sfx:unequip', getHeroTile(b))
      b.pushLog(`Unequipped ${found.label}.`)
      b.scheduleSync(0)
      return { ok: true, action: 'unequip', item: found.label, slot: found.equippedSlot }
    }
    await b.client.unequipInventorySlot(found.equippedSlot)
    if (isWheelClanSpectacles) b.dialogueGlobalFlags.set(2095, 0)
    if (isPelojiansAmulet) b.dialogueGlobalFlags.set(2552, 0)
    syncPlayerEquipmentAppearance(b)
    playWorldSfx(b, 'sfx:unequip', getHeroTile(b))
    b.pushLog(`Unequipped ${found.label}.`)
    return { ok: true, action: 'unequip', item: found.label, slot: found.equippedSlot }
  }

  if (found.equipSlots && found.equipSlots.length > 0) {
    const heroActor = b.controller.viewModel.snapshot?.actor
    const foundProtoStats = resolveOamodItemCombatStats(b, found, heroActor?.aptitude ?? 0)
    if (found.equipSlots[0] === 'torso') {
      const sizeCheck = evaluateArmorSizeCompatibility(heroActor?.race, found.label, foundProtoStats?.armorBodySize)
      if (!sizeCheck.compatible) {
        b.pushLog(sizeCheck.reason ?? `${found.label} does not fit your race!`)
        b.scheduleSync(0)
        return { ok: false, action: 'equip', item: found.label, error: sizeCheck.reason }
      }
    }
    if (found.equipSlots[0] === 'weapon') {
      const msCheck = evaluateWeaponMinStrength(
        heroActor?.attributes.strength ?? 8,
        found.label,
        foundProtoStats?.minStrength,
      )
      if (!msCheck.meetsRequirement) {
        b.pushLog(`Warning: ${found.label} requires ST ${msCheck.minStrength} (-${msCheck.toHitPenaltyPct}% to-hit penalty).`)
      }
    }
    const eqSlot = found.equipSlots[0]!
    const curWep =
      b.localEquippedSlots.get('weapon') ??
      (b.latestInventory?.items ?? []).find(i => i.equippedSlot === 'weapon')
    const curWepProtoStats = curWep ? resolveOamodItemCombatStats(b, curWep, heroActor?.aptitude ?? 0) : null
    const hasShield =
      b.localEquippedSlots.has('shield') ||
      Boolean((b.latestInventory?.items ?? []).some(i => i.equippedSlot === 'shield'))
    const handConflict = resolveTwoHandedShieldConflict({
      equippingSlot: eqSlot,
      equippingLabel: found.label,
      currentWeaponLabel: curWep?.label,
      hasShieldEquipped: hasShield,
      explicitEquippingTwoHanded: foundProtoStats?.twoHanded,
      explicitCurrentWeaponTwoHanded: curWepProtoStats?.twoHanded,
    })
    if (handConflict.unequipShield) {
      b.localEquippedSlots.delete('shield')
      await b.client.unequipInventorySlot('shield').catch(() => {})
      if (handConflict.reason) b.pushLog(handConflict.reason)
    }
    if (handConflict.unequipWeapon) {
      b.localEquippedSlots.delete('weapon')
      await b.client.unequipInventorySlot('weapon').catch(() => {})
      if (handConflict.reason) b.pushLog(handConflict.reason)
    }
    await b.client.equipInventoryItem(found.id, eqSlot)
    if (isWheelClanSpectacles) b.dialogueGlobalFlags.set(2095, 1)
    if (isPelojiansAmulet) {
      b.dialogueGlobalFlags.set(2552, 1)
      b.syncStoryDrivenWorldEntities()
    }
    if (isKryggirdsFalchion && b.retailStoryState < 23) b.retailStoryState = 23
    syncPlayerEquipmentAppearance(b)
    playWorldSfx(b, 'sfx:equip', getHeroTile(b))
    b.pushLog(`Equipped ${found.label}.`)
    return { ok: true, action: 'equip', item: found.label, slot: found.equipSlots[0] }
  }

  const inferredSlot = b.inferEquipmentSlot(found)
  if (inferredSlot) {
    const heroActor = b.controller.viewModel.snapshot?.actor
    const foundProtoStats = resolveOamodItemCombatStats(b, found, heroActor?.aptitude ?? 0)
    if (inferredSlot === 'torso') {
      const sizeCheck = evaluateArmorSizeCompatibility(heroActor?.race, found.label, foundProtoStats?.armorBodySize)
      if (!sizeCheck.compatible) {
        b.pushLog(sizeCheck.reason ?? `${found.label} does not fit your race!`)
        b.scheduleSync(0)
        return { ok: false, action: 'equip', item: found.label, error: sizeCheck.reason }
      }
    }
    if (inferredSlot === 'weapon') {
      const msCheck = evaluateWeaponMinStrength(
        heroActor?.attributes.strength ?? 8,
        found.label,
        foundProtoStats?.minStrength,
      )
      if (!msCheck.meetsRequirement) {
        b.pushLog(`Warning: ${found.label} requires ST ${msCheck.minStrength} (-${msCheck.toHitPenaltyPct}% to-hit penalty).`)
      }
    }
    const curWep =
      b.localEquippedSlots.get('weapon') ??
      (b.latestInventory?.items ?? []).find(i => i.equippedSlot === 'weapon')
    const curWepProtoStats = curWep ? resolveOamodItemCombatStats(b, curWep, heroActor?.aptitude ?? 0) : null
    const hasShield =
      b.localEquippedSlots.has('shield') ||
      Boolean((b.latestInventory?.items ?? []).some(i => i.equippedSlot === 'shield'))
    const handConflict = resolveTwoHandedShieldConflict({
      equippingSlot: inferredSlot,
      equippingLabel: found.label,
      currentWeaponLabel: curWep?.label,
      hasShieldEquipped: hasShield,
      explicitEquippingTwoHanded: foundProtoStats?.twoHanded,
      explicitCurrentWeaponTwoHanded: curWepProtoStats?.twoHanded,
    })
    if (handConflict.unequipShield) {
      b.localEquippedSlots.delete('shield')
      await b.client.unequipInventorySlot('shield').catch(() => {})
      if (handConflict.reason) b.pushLog(handConflict.reason)
    }
    if (handConflict.unequipWeapon) {
      b.localEquippedSlots.delete('weapon')
      await b.client.unequipInventorySlot('weapon').catch(() => {})
      if (handConflict.reason) b.pushLog(handConflict.reason)
    }
    b.localEquippedSlots.set(inferredSlot, { ...found, equippedSlot: inferredSlot })
    if (isWheelClanSpectacles) b.dialogueGlobalFlags.set(2095, 1)
    if (isPelojiansAmulet) {
      b.dialogueGlobalFlags.set(2552, 1)
      b.syncStoryDrivenWorldEntities()
    }
    if (isKryggirdsFalchion && b.retailStoryState < 23) b.retailStoryState = 23
    syncPlayerEquipmentAppearance(b)
    playWorldSfx(b, 'sfx:equip', getHeroTile(b))
    b.pushLog(`Equipped ${found.label} (${inferredSlot}).`)
    b.scheduleSync(0)
    return { ok: true, action: 'equip', item: found.label, slot: inferredSlot }
  }

  if (/\bautomaton\b|arachnid|clockwork physician|explosive decoy/i.test(lower)) {
    const deployed = b.deployMechanicalConstruct(found.label, found)
    if (deployed.ok) {
      return { ok: true, action: 'deploy-construct', item: found.label }
    }
  }

  if (lower.includes('bandage') || lower.includes('medical kit') || lower === 'medical') {
    const med = await b.useMedicalHealSkill({
      neutralizePoison: true,
    })
    return { ok: med.ok, action: 'medical-heal', item: found.label }
  }

  const eff = resolveOracleConsumableEffect(found.label, b.controller.viewModel.snapshot?.actor.aptitude ?? 0)
  if (eff.recognized) {
    if (eff.consumeOne) {
      b.consumeHeroInventoryUnit(found.id, 1)
    }
    if (eff.hpRestore > 0 || eff.fatigueRestore > 0 || eff.curePoison) {
      await b
        .dispatchGameplay('use-consumable', {
          item: found.id,
          itemName: found.label,
          hpRestore: Math.max(0, eff.hpRestore),
          fatigueRestore: Math.max(0, eff.fatigueRestore),
          curePoison: eff.curePoison,
        })
        .catch(() => {})
    }
    if (eff.fatigueRestore < 0) {
      await b.dispatchGameplay('drain-fatigue', { amount: Math.abs(eff.fatigueRestore), reason: 'alcohol' }).catch(() => {})
    }
    if (eff.curePoison && b.poisonLevel > 0) {
      b.poisonLevel = 0
      await b.dispatchGameplay('poison-tick', { cure: true }).catch(() => {})
    }
    if (eff.cureInjuries && b.activeInjuries.length > 0) {
      b.activeInjuries.splice(0, b.activeInjuries.length)
    }
    if (eff.timedBuff) {
      const nowMs = Date.now()
      b.activeTimedBuffs = [
        ...b.activeTimedBuffs.filter(tb => tb.expiresAtMs > nowMs && tb.name !== eff.timedBuff!.name),
        {
          ...eff.timedBuff,
          id: `buff:${nowMs}:${found.id}`,
          expiresAtMs: nowMs + eff.timedBuff.durationMs,
        },
      ]
    }
    const [hx, hy] = getHeroTile(b)
    playWorldSfx(b, 'sfx:potion', [hx, hy])
    spawnFloatingCombatText(
      b,
      hx,
      hy,
      eff.hpRestore > 0 ? `+${eff.hpRestore} HP` : eff.fatigueRestore > 0 ? `+${eff.fatigueRestore} FT` : eff.timedBuff?.name ?? found.label,
      'heal',
    )
    b.pushLog(eff.summary)
    b.scheduleSync(0)
    return { ok: true, action: 'consume', item: found.label }
  }

  if (b.client.player?.id) {
    await b.client.useInventoryItem(found.id, b.client.player.id).catch(() => {})
  }
  return { ok: true, action: 'use', item: found.label }
}

export async function learnSpell(b: AuthoritativeGuiBridge, 
  spellIdOrQuery: number | string,
): Promise<{ ok: boolean; spellId?: number; spellName?: string; college?: string; tier?: number; error?: string }> {
  const def = b.resolveSpellCatalogEntry(spellIdOrQuery)
  if (!def) return { ok: false, error: `Unknown spell "${String(spellIdOrQuery)}"` }
  const known = new Set(b.controller.viewModel.snapshot?.actor.knownSpells ?? [])
  if (isSpellKnownInSet(known, def) || b.learnedSpellIds.has(def.spellId)) {
    return { ok: true, spellId: def.spellId, spellName: def.name, college: def.college, tier: def.tier }
  }
  const minLevels = [1, 1, 5, 10, 15] as const
  const minLv = minLevels[def.tier - 1] ?? 15
  const heroLv = b.controller.viewModel.snapshot?.actor.level ?? 1
  if (heroLv < minLv) {
    const msg = `${def.name} requires Character Level ${minLv} (current: Level ${heroLv}).`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, spellId: def.spellId, spellName: def.name, error: msg }
  }
  const res = await b.dispatchGameplay('learn-spell', { spellId: def.spellId, enforceLevelGate: true })
  if (!res) {
    return {
      ok: false,
      spellId: def.spellId,
      spellName: def.name,
      error: b.actionLog[b.actionLog.length - 1] ?? `Could not learn ${def.name}`,
    }
  }
  b.learnedSpellIds.add(def.spellId)
  b.selectedCollege = def.college
  b.pushLog(`Learned ${def.name} (${def.college.replace('-', ' ')} Tier ${def.tier})!`)
  b.scheduleSync(0)
  return { ok: true, spellId: def.spellId, spellName: def.name, college: def.college, tier: def.tier }
}

export async function castSpellOnWorldTarget(b: AuthoritativeGuiBridge, 
  spellIdOrQuery: number | string,
  targetQuery?: string,
  destinationQuery?: string,
  options?: { readonly viaScroll?: boolean },
): Promise<{
  ok: boolean
  spellId?: number
  spellName?: string
  effectCategory?: string
  targetId?: string
  targetName?: string
  damage?: number
  healedHp?: number
  killed?: boolean
  xpAwarded?: number
  destination?: string
  error?: string
}> {
  const def = b.resolveSpellCatalogEntry(spellIdOrQuery)
  if (!def) return { ok: false, error: `Unknown spell "${String(spellIdOrQuery)}"` }
  const scrollExtra = options?.viaScroll ? { viaScroll: true } : {}

  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number; set?: (xy: [number, number]) => void } } }
    map?: { id?: string; isWalkable?: (x: number, y: number) => boolean }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
  }
  const entities = clientAny.world?.entityManager?.entities
  const pLoc: readonly [number, number] = clientAny.player?.base?.location
    ? [Math.round(clientAny.player.base.location.x), Math.round(clientAny.player.base.location.y)]
    : [0, 0]

  // Conveyance Tier 4 Spatial Distortion: local short-range tile blink (distinct from Tier 5 overland Teleport!)
  if (def.name === 'Spatial Distortion') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId, ...scrollExtra })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    let bx = pLoc[0] - 5
    let by = pLoc[1]
    if (destinationQuery && /^(-?\d+)\s*,\s*(-?\d+)$/.test(destinationQuery.trim())) {
      const m = /^(-?\d+)\s*,\s*(-?\d+)$/.exec(destinationQuery.trim())!
      const wantX = Number(m[1])
      const wantY = Number(m[2])
      const dist = Math.hypot(wantX - pLoc[0], wantY - pLoc[1])
      const clamped = dist > 10 ? 10 / dist : 1
      bx = Math.round(pLoc[0] + (wantX - pLoc[0]) * clamped)
      by = Math.round(pLoc[1] + (wantY - pLoc[1]) * clamped)
    } else if (typeof clientAny.map?.isWalkable === 'function') {
      const offsets: readonly [number, number][] = [
        [-6, 0],
        [0, -6],
        [6, 0],
        [0, 6],
        [-4, -4],
        [4, 4],
      ]
      for (const [dx, dy] of offsets) {
        if (clientAny.map.isWalkable(pLoc[0] + dx, pLoc[1] + dy)) {
          bx = pLoc[0] + dx
          by = pLoc[1] + dy
          break
        }
      }
    }
    spawnCollegeSpellVfx(b, pLoc, [bx, by], def.college, def.name)
    playWorldSfx(b, 'sfx:spell:teleport', [bx, by])
    const playerLoc = clientAny.player?.base?.location
    if (playerLoc) {
      if (typeof playerLoc.set === 'function') playerLoc.set([bx, by])
      else {
        playerLoc.x = bx
        playerLoc.y = by
      }
    }
    b.syncFollowerPositions([bx, by])
    spawnFloatingCombatText(b, bx, by, 'BLINK!', 'spell')
    b.pushLog(`Cast Spatial Distortion — blinked through space to [${bx}, ${by}]!`)
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory, destination: `${bx},${by}` }
  }

  if (def.name === 'Illuminate') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId, ...scrollExtra })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    b.torchLit = true
    spawnCollegeSpellVfx(b, pLoc, pLoc, def.college, def.name, { selfOnly: true })
    spawnFloatingCombatText(b, pLoc[0], pLoc[1], 'ILLUMINATE', 'spell')
    b.pushLog('Cast Illuminate — radiant magickal light surrounds you!')
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory }
  }

  if (def.name === 'Teleport' || def.effectCategory === 'teleport') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId, ...scrollExtra })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    if (destinationQuery && destinationQuery.trim()) {
      playWorldSfx(b, 'sfx:spell:teleport', pLoc)
      const traveled = await b.travelToOverlandArea(destinationQuery.trim(), { viaTeleportSpell: true })
      if (traveled.ok) {
        b.pushLog(`Cast ${def.name} — materialized instantaneously at ${traveled.name}!`)
        b.scheduleSync(0)
        return {
          ok: true,
          spellId: def.spellId,
          spellName: def.name,
          effectCategory: def.effectCategory,
          destination: traveled.name,
        }
      }
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: traveled.error ?? 'Teleport destination failed',
      }
    }
    b.openWindow('overland')
    b.pushLog(`Cast ${def.name} — choose a destination on the World Map to materialize there!`)
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory }
  }

  if (def.name === 'Unlocking Cantrip') {
    let lockEnt: Record<string, unknown> | null = null
    let bestDist = Infinity
    const q = (targetQuery ?? b.controller.viewModel.selectedTarget?.id ?? '').trim().toLowerCase()
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } }
          | undefined
        if (!base || (base.type !== 'Portal' && base.type !== 'Container')) continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const disp = b.resolveEntityDisplayName(rec)
        const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
        const matchesQuery = q
          ? sp.toLowerCase() === q || sp.toLowerCase().includes(q) || disp.toLowerCase().includes(q)
          : d <= 14 && rec.portalOpen !== true
        if (matchesQuery && d < bestDist) {
          bestDist = d
          lockEnt = rec
        }
      }
    }
    const lockTargetId = lockEnt ? String(lockEnt.sourcePath ?? lockEnt.id ?? '') : targetQuery || 'nearest-lock'
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId, targetId: lockTargetId })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    let targetName = 'Lock'
    if (lockEnt) {
      targetName = b.resolveEntityDisplayName(lockEnt)
      const lockLoc = (lockEnt.base as { location?: { x?: number; y?: number } } | undefined)?.location
      spawnCollegeSpellVfx(
        b,
        pLoc,
        [Math.round(lockLoc?.x ?? pLoc[0]), Math.round(lockLoc?.y ?? pLoc[1])],
        def.college,
        def.name,
      )
      playWorldSfx(b, 'sfx:spell:unlocking-cantrip', [Math.round(lockLoc?.x ?? pLoc[0]), Math.round(lockLoc?.y ?? pLoc[1])])
      const entType = (lockEnt.base as { type?: string } | undefined)?.type
      if (entType === 'Portal') {
        await b.toggleWorldPortal(lockTargetId, true)
      } else {
        await b.interactWithWorldEntity(lockTargetId)
      }
    }
    b.pushLog(`Cast Unlocking Cantrip — arcane tumblers snap open on ${targetName}!`)
    b.scheduleSync(0)
    return {
      ok: true,
      spellId: def.spellId,
      spellName: def.name,
      effectCategory: def.effectCategory,
      targetId: lockTargetId,
      targetName,
    }
  }

  if (def.name === 'Divine Magic') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    const snapItems = b.controller.viewModel.snapshot?.actor.inventory ?? []
    for (const it of snapItems) {
      if (!it.identified) await b.dispatchGameplay('identify-item', { itemId: it.id })
    }
    for (let idx = 0; idx < b.lootedRetailItems.length; idx++) {
      const it = b.lootedRetailItems[idx]!
      if (/^unidentified\b/i.test(it.label)) {
        b.lootedRetailItems[idx] = { ...it, label: it.label.replace(/^Unidentified\s+/i, 'Enchanted ') }
      }
    }
    b.pushLog('Cast Divine Magic — revealed the true nature of all carried artifacts!')
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory }
  }

  if (def.name === 'Conjure Spirit') {
    let corpseName = targetQuery?.trim() || 'Preston Radcliffe'
    let cx = pLoc[0]
    let cy = pLoc[1]
    if (entities && typeof entities.values === 'function') {
      let best = Infinity
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; health?: { damage?: number } }
          | undefined
        if (!base || base.type !== 'Npc' || !base.location) continue
        const crit = rec.critter as { deathTime?: number } | undefined
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const dead =
          (base.health?.damage ?? 0) >= 1000 ||
          (crit?.deathTime ?? 0) > 0 ||
          (b.retailCombatStats.get(sp)?.hp ?? 1) <= 0
        if (!dead) continue
        const d = Math.hypot((base.location.x ?? 0) - pLoc[0], (base.location.y ?? 0) - pLoc[1])
        if (d < best && d <= 18) {
          best = d
          corpseName = b.resolveEntityDisplayName(rec)
          cx = Math.round(base.location.x ?? cx)
          cy = Math.round(base.location.y ?? cy)
        }
      }
    }
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    const spiritRes = (await b.dispatchGameplay('conjure-spirit', { corpseName })) as {
      revelation?: string
      questHook?: string
    } | null
    const rev =
      spiritRes?.revelation ?? `The pale shade of ${corpseName} whispers its final memory before fading into the ether.`
    spawnCollegeSpellVfx(b, pLoc, [cx, cy], def.college, def.name)
    playWorldSfx(b, resolveSpellSfxCue(def.name, def.college), [cx, cy])
    spawnFloatingCombatText(b, cx, cy, 'SPIRIT CONJURED', 'spell')
    b.openWrittenDocument({
      title: `Conjured Spirit — ${corpseName}`,
      kind: 'note',
      pages: [`"${rev}"\n\n[Clue recorded: ${spiritRes?.questHook ?? corpseName}]`],
    })
    b.pushLog(`Cast Conjure Spirit on ${corpseName}: "${rev}"`)
    b.scheduleSync(0)
    return {
      ok: true,
      spellId: def.spellId,
      spellName: def.name,
      effectCategory: def.effectCategory,
      targetName: corpseName,
    }
  }

  if (def.name === 'Sense Alignment' || def.name === 'Read Aura') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    let subjectName = b.controller.viewModel.selectedTarget?.name ?? 'Nearby Soul'
    let alignVal = 0
    let levelVal = 1
    if (entities && typeof entities.values === 'function') {
      let best = Infinity
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (rec === (b.client as unknown as { player?: unknown }).player) continue
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as { type?: string; location?: { x?: number; y?: number } } | undefined
        if (!base || base.type !== 'Npc' || !base.location) continue
        const d = Math.hypot((base.location.x ?? 0) - pLoc[0], (base.location.y ?? 0) - pLoc[1])
        if (d < best && d <= 16) {
          best = d
          subjectName = b.resolveEntityDisplayName(rec)
          const st = (rec.critter as { stats?: { alignment?: number; level?: number } } | undefined)?.stats
          alignVal = st?.alignment ?? 0
          levelVal = st?.level ?? 1
        }
      }
    }
    const alignLabel = alignVal >= 20 ? `Good (+${alignVal})` : alignVal <= -20 ? `Evil (${alignVal})` : `Neutral (${alignVal})`
    spawnCollegeSpellVfx(b, pLoc, pLoc, def.college, def.name, { selfOnly: true })
    spawnFloatingCombatText(b, pLoc[0], pLoc[1], `${subjectName}: ${alignLabel}`, 'spell')
    b.pushLog(
      def.name === 'Read Aura'
        ? `Read Aura on ${subjectName} — Level ${levelVal}, Alignment ${alignLabel}.`
        : `Sense Alignment on ${subjectName} — Alignment ${alignLabel}.`,
    )
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory, targetName: subjectName }
  }

  if (def.name === 'See Contents') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    let chestName = 'Nearby Container'
    let contentsSummary = 'Empty'
    if (entities && typeof entities.values === 'function') {
      let best = Infinity
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as { type?: string; location?: { x?: number; y?: number } } | undefined
        if (!base || base.type !== 'Container' || !base.location) continue
        const d = Math.hypot((base.location.x ?? 0) - pLoc[0], (base.location.y ?? 0) - pLoc[1])
        if (d < best && d <= 16) {
          best = d
          chestName = b.resolveEntityDisplayName(rec)
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          const items = b.retailLootInventories.get(sp) ?? b.buildRetailEntityLoot(rec, sp)
          contentsSummary = items.length > 0 ? items.map(i => i.label).join(', ') : 'Empty'
        }
      }
    }
    spawnCollegeSpellVfx(b, pLoc, pLoc, def.college, def.name, { selfOnly: true })
    b.pushLog(`Cast See Contents on ${chestName}: ${contentsSummary}.`)
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory, targetName: chestName }
  }

  if (def.name === 'Sense Hidden') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    await b.spotAndDisarmWorldTraps('spot')
    spawnCollegeSpellVfx(b, pLoc, pLoc, def.college, def.name, { selfOnly: true })
    b.pushLog('Cast Sense Hidden — hidden traps and concealed threats shimmer into view!')
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory }
  }

  if (def.name === 'Magelock') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId, ...scrollExtra })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    let lockedName = 'Nearest Door'
    let sealedSp = ''
    if (entities && typeof entities.values === 'function') {
      let best = Infinity
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as { type?: string; location?: { x?: number; y?: number } } | undefined
        if (!base || (base.type !== 'Portal' && base.type !== 'Container') || !base.location) continue
        const d = Math.hypot((base.location.x ?? 0) - pLoc[0], (base.location.y ?? 0) - pLoc[1])
        if (d < best && d <= 14) {
          best = d
          lockedName = b.resolveEntityDisplayName(rec)
          sealedSp = String(rec.sourcePath ?? rec.id ?? '')
        }
      }
    }
    if (sealedSp) {
      b.unlockedWorldLockIds.delete(sealedSp)
      b.jammedWorldLockIds.add(sealedSp)
      await b.toggleWorldPortal(sealedSp, false).catch(() => {})
    }
    spawnCollegeSpellVfx(b, pLoc, pLoc, def.college, def.name, { selfOnly: true })
    b.pushLog(`Cast Magelock — sealed ${lockedName} with arcane force!`)
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory, targetName: lockedName }
  }

  if (def.name === 'Disperse Magick') {
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    const sprung = triggerNearestTrapWithSpringer(b, pLoc, 10)
    spawnCollegeSpellVfx(b, pLoc, pLoc, def.college, def.name, { aoe: true })
    spawnFloatingCombatText(b, pLoc[0], pLoc[1], 'DISPERSE MAGICK!', 'spell')
    b.pushLog(
      `Cast Disperse Magick — purged nearby enchantments${sprung.triggered ? ` and neutralized ${sprung.label}` : ''}!`,
    )
    b.scheduleSync(0)
    return { ok: true, spellId: def.spellId, spellName: def.name, effectCategory: def.effectCategory }
  }

  if (def.name === 'Disarm') {
    const target = b.findNearbyLivingHostile(14)
    const betaRes = await b.dispatchGameplay('cast-spell', {
      spellId: def.spellId,
      ...(target ? { targetId: target.id } : {}),
    })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    if (target) {
      b.retailEnemyStatuses.set(target.id, {
        ...(b.retailEnemyStatuses.get(target.id) ?? {}),
        stunnedUntil: performance.now() + 3500,
      })
      spawnCollegeSpellVfx(b, pLoc, pLoc, def.college, def.name)
      spawnFloatingCombatText(b, pLoc[0], pLoc[1], `DISARMED ${target.name.toUpperCase()}!`, 'status')
      b.pushLog(`Cast Disarm — wrenched ${target.name}'s weapon aside!`)
    } else {
      b.pushLog('Cast Disarm!')
    }
    b.scheduleSync(0)
    return {
      ok: true,
      spellId: def.spellId,
      spellName: def.name,
      effectCategory: def.effectCategory,
      ...(target ? { targetId: target.id, targetName: target.name } : {}),
    }
  }

  // Enemy-targeted Crowd Control, Mind Control, & Debuff Spells
  // (Stun, Entangle, Charm, Dominate Will, Charm Beast, Control Beast, Flash, Blur Sight,
  //  Weaken, Shrink, Flesh to Stone, Polymorph, Drain Will, Bonds of Magic, Congeal Time, Stasis)
  if (def.effectCategory === 'control' || def.effectCategory === 'debuff') {
    let ccTarget: Record<string, unknown> | null = null
    let bestDist = Infinity
    const q = (targetQuery ?? b.controller.viewModel.selectedTarget?.id ?? '').trim()
    const qLower = q.toLowerCase()
    const beastOnly = /charm beast|control beast/i.test(def.name)
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        if (!ent || ent === (b.client as unknown as { player?: unknown }).player) continue
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; health?: { damage?: number }; flags?: { has?: (f: string) => boolean } }
          | undefined
        if (!base || base.type !== 'Npc' || base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const critter = rec.critter as { deathTime?: number; flags?: { has?: (f: string) => boolean } | string[] } | undefined
        if ((base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0) continue
        if ([...b.recruitedFollowerEntities.values()].includes(rec)) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        if ((b.retailCombatStats.get(sp)?.hp ?? 1) <= 0) continue
        const disp = b.resolveEntityDisplayName(rec)
        const isAnimal =
          (Array.isArray(critter?.flags) ? critter.flags.includes('Animal') : Boolean(critter?.flags?.has?.('Animal'))) ||
          /wolf|kite|rat|bear|spider|boar|dog|beast|snake|lizard/i.test(disp)
        if (beastOnly && !isAnimal) continue
        const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
        if (q) {
          if ((sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) && d < bestDist) {
            bestDist = d
            ccTarget = rec
          }
        } else if (d <= 18 && d < bestDist) {
          bestDist = d
          ccTarget = rec
        }
      }
    }
    if (!ccTarget) {
      const msg = beastOnly
        ? `${def.name} requires a living beast/animal target nearby.`
        : q
          ? `No living target matched "${q}"`
          : `No valid target within range for ${def.name}`
      b.pushLog(msg)
      b.scheduleSync(0)
      return { ok: false, spellId: def.spellId, spellName: def.name, error: msg }
    }
    const sourceId = String(ccTarget.sourcePath ?? ccTarget.id ?? '')
    const displayName = b.resolveEntityDisplayName(ccTarget)
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId, targetId: sourceId, ...scrollExtra })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    const tLoc = (ccTarget.base as { location?: { x?: number; y?: number } } | undefined)?.location
    const stx = Math.round(tLoc?.x ?? pLoc[0])
    const sty = Math.round(tLoc?.y ?? pLoc[1])
    const pal = spawnCollegeSpellVfx(b, pLoc, [stx, sty], def.college, def.name)
    playWorldSfx(b, resolveSpellSfxCue(def.name, def.college), [stx, sty])
    flashActorSprite(ccTarget, pal.tintHex, 200)
    const nLower = def.name.toLowerCase()
    const isCharm = /charm|dominate|control beast/.test(nLower)
    const isHardStun = /stun|entangle|stasis|flesh to stone|flash|nightmare/.test(nLower)
    const durMs = def.maintained ? 25000 : 4500 + def.tier * 1800
    if (isCharm) {
      markEnemyCharmed(b, sourceId, durMs)
      spawnFloatingCombatText(b, stx, sty, 'CHARMED!', 'status')
      b.pushLog(`Cast ${def.name} — ${displayName} falls under your sway!`)
    } else if (isHardStun) {
      b.retailEnemyStatuses.set(sourceId, {
        ...(b.retailEnemyStatuses.get(sourceId) ?? {}),
        stunnedUntil: performance.now() + durMs,
      })
      spawnSpellGroundHazard(b, `cc-${sourceId}`, [stx, sty], def.college, def.name, Math.min(durMs, 9000), 52)
      spawnFloatingCombatText(b, stx, sty, `${def.name.toUpperCase()}!`, 'status')
      b.pushLog(`Cast ${def.name} — ${displayName} is immobilized!`)
    } else {
      b.retailEnemyStatuses.set(sourceId, {
        ...(b.retailEnemyStatuses.get(sourceId) ?? {}),
        slowedUntil: performance.now() + durMs,
      })
      spawnFloatingCombatText(b, stx, sty, `${def.name.toUpperCase()}!`, 'status')
      b.pushLog(`Cast ${def.name} — afflicted ${displayName}!`)
    }
    const activeMaintainedCc = b.controller.viewModel.snapshot?.actor.maintainedSpells ?? []
    syncMaintainedSpellAura(b, activeMaintainedCc)
    b.scheduleSync(0)
    return {
      ok: true,
      spellId: def.spellId,
      spellName: def.name,
      effectCategory: def.effectCategory,
      targetId: sourceId,
      targetName: displayName,
    }
  }

  if (def.effectCategory === 'damage') {
    b.syncStoryDrivenWorldEntities()
    let found: Record<string, unknown> | null = null
    let bestDist = Infinity
    const q = (targetQuery ?? b.controller.viewModel.selectedTarget?.id ?? '').trim()
    const qLower = q.toLowerCase()
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        if (!ent || ent === (b.client as unknown as { player?: unknown }).player) continue
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | {
              type?: string
              location?: { x?: number; y?: number }
              health?: { damage?: number }
              flags?: { has?: (f: string) => boolean }
            }
          | undefined
        if (!base || base.type !== 'Npc') continue
        if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed')) continue
        const critter = rec.critter as
          | { deathTime?: number; flags?: { has?: (f: string) => boolean } | string[] }
          | undefined
        const anim =
          (rec.visual as { getCurrent?: () => { animation?: string } } | undefined)?.getCurrent?.()?.animation ?? null
        const dead = anim === 'FallDown' || (base.health?.damage ?? 0) >= 1000 || (critter?.deathTime ?? 0) > 0
        if (dead) continue
        if ([...b.recruitedFollowerEntities.values()].includes(rec)) continue
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const disp = b.resolveEntityDisplayName(rec)
        const d = Math.hypot((base.location?.x ?? 0) - pLoc[0], (base.location?.y ?? 0) - pLoc[1])
        if (q) {
          if (
            (sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) &&
            d < bestDist
          ) {
            bestDist = d
            found = rec
          }
        } else {
          const isAnimal = Array.isArray(critter?.flags)
            ? critter.flags.includes('Animal')
            : Boolean(critter?.flags?.has?.('Animal'))
          const looksHostile =
            isAnimal ||
            /wolf|kite|rat|bear|spider|zombie|skeleton|ghoul|bandit|thief|rogue|guard|beast|stalker|demon|kerghan|warven/i.test(
              disp,
            )
          if (looksHostile && d <= 22 && d < bestDist) {
            bestDist = d
            found = rec
          }
        }
      }
    }
    if (!found) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: q ? `No living target matched "${q}"` : 'No hostile target within spell range',
      }
    }
    const sourceId = String(found.sourcePath ?? found.id ?? '')
    const displayName = b.resolveEntityDisplayName(found)
    const betaRes = await b.dispatchGameplay('cast-spell', { spellId: def.spellId, targetId: sourceId, ...scrollExtra })
    if (!betaRes) {
      return {
        ok: false,
        spellId: def.spellId,
        spellName: def.name,
        error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
      }
    }
    const targetCombatRec = resolveOamodEntityCombatRecord(b, found, displayName)
    const baseBySpell: Record<string, number> = {
      Harm: 16,
      'Plague of Insects': 18,
      'Poison Vapours': 20,
      'Stone Throw': 22,
      'Wall of Fire': 20,
      Jolt: 22,
      'Unseen Force': 26,
      'Squall of Ice': 30,
      Fireflash: 34,
      'Bolt of Lightning': 48,
      'Quench Life': 110,
      Disintegrate: 150,
    }
    const unscaledBaseDmg = baseBySpell[def.name] ?? Math.max(12, def.tier * 14)
    const spellChannel = inferSpellDamageChannel(def.college, def.name)
    const targetChanRes = resolveTargetChannelResistance(spellChannel, targetCombatRec.resistance, 0)
    const oracleSpell = computeOracleSpellResolution({
      baseDamage: unscaledBaseDmg,
      casterAptitude: b.controller.viewModel.snapshot?.actor.aptitude ?? 0,
      targetMagicResistance: targetCombatRec.resistance.magic ?? 0,
      targetChannelResistance: targetChanRes,
      spellTier: def.tier,
    })
    if (oracleSpell.fizzled) {
      const [hx, hy] = getHeroTile(b)
      spawnFloatingCombatText(b, hx, hy, 'FIZZLE!', 'miss')
      b.pushLog(`${def.name} fizzled due to technological aptitude interference (${oracleSpell.fizzleChance}% fail chance)!`)
      b.scheduleSync(0)
      return {
        ok: true,
        spellId: def.spellId,
        spellName: def.name,
        effectCategory: def.effectCategory,
        targetId: sourceId,
        targetName: displayName,
        damage: 0,
        killed: false,
      }
    }
    const wpBonusScale = 1 + Math.max(0, (b.controller.viewModel.snapshot?.actor.attributes.willpower ?? 8) - 8) * 0.04
    const spellDamage = Math.max(1, Math.round(oracleSpell.finalDamage * wpBonusScale))
    const base = found.base as {
      prototype?: number
      location?: { x?: number; y?: number; set?: (xy: [number, number]) => void }
      health?: { damage?: number }
      flags?: { add?: (f: string) => void }
    }
    const critter = (found.critter ?? {}) as {
      flags?: { has?: (f: string) => boolean } | string[]
      deathTime?: number
    }
    const isAnimal = Array.isArray(critter.flags)
      ? critter.flags.includes('Animal')
      : Boolean(critter.flags?.has?.('Animal'))
    let stats = b.retailCombatStats.get(sourceId)
    if (!stats) {
      const isKerghan = sourceId.includes('36A0BF2E') || /kerghan/i.test(displayName)
      const initHp = isKerghan ? Math.max(120, targetCombatRec.initialHp) : targetCombatRec.initialHp
      const initMax = isKerghan ? Math.max(120, targetCombatRec.maxHp) : targetCombatRec.maxHp
      stats = { hp: initHp, maxHp: initMax }
      b.retailCombatStats.set(sourceId, stats)
    }
    stats.hp = Math.max(0, stats.hp - spellDamage)
    if (def.name === 'Unseen Force' && stats.hp > 0 && base.location) {
      const dx = (base.location.x ?? pLoc[0]) - pLoc[0]
      const dy = (base.location.y ?? pLoc[1]) - pLoc[1]
      const len = Math.max(1, Math.hypot(dx, dy))
      const kx = Math.round((base.location.x ?? pLoc[0]) + (dx / len) * 2)
      const ky = Math.round((base.location.y ?? pLoc[1]) + (dy / len) * 2)
      if (!clientAny.map?.isWalkable || clientAny.map.isWalkable(kx, ky)) {
        if (typeof base.location.set === 'function') base.location.set([kx, ky])
        else {
          base.location.x = kx
          base.location.y = ky
        }
      }
    }
    const targetLoc = (found.base as { location?: { x?: number; y?: number } } | undefined)?.location
    const stx = Math.round(targetLoc?.x ?? pLoc[0])
    const sty = Math.round(targetLoc?.y ?? pLoc[1])
    const isAoeSpell = /fireflash|fireball|lightning|hellgate|storm|blast|quake|tempest|nova/i.test(def.name)
    const pal = spawnCollegeSpellVfx(b, getHeroTile(b), [stx, sty], def.college, def.name, { aoe: isAoeSpell })
    playWorldSfx(b, resolveSpellSfxCue(def.name, def.college), [stx, sty])
    flashActorSprite(found, pal.tintHex, 200)
    spawnFloatingCombatText(b, stx, sty, `-${spellDamage}`, 'spell')
    b.pushLog(`Cast ${def.name} on ${displayName} for ${spellDamage} ${def.college} dmg!`)

    // Tactical / Persistent Spell Effects (Wall of Fire/Force, Entangle, Stun, Charm)
    const tacEff = classifyTacticalSpellEffect(def.name)
    if (tacEff) {
      if (tacEff.kind === 'wall-hazard') {
        const hzId = `hazard-${def.spellId}-${Date.now()}`
        spawnSpellGroundHazard(b, hzId, [stx, sty], def.college, def.name, tacEff.durationMs, 74)
        registerSpellGroundHazard(b, {
          id: hzId,
          tile: [stx, sty],
          radiusTiles: tacEff.radiusTiles,
          dotDamage: tacEff.dotDamagePerTick,
          rootOnly: false,
          durationMs: tacEff.durationMs,
          label: tacEff.label,
        })
      } else if (tacEff.kind === 'entangle' || tacEff.kind === 'stun') {
        b.retailEnemyStatuses.set(sourceId, { stunnedUntil: performance.now() + tacEff.durationMs })
        spawnSpellGroundHazard(b, `cc-${sourceId}`, [stx, sty], def.college, def.name, tacEff.durationMs, 54)
        spawnFloatingCombatText(b, stx, sty, tacEff.label, 'status', { offsetY: -22, delayMs: 110 })
      } else if (tacEff.kind === 'charm') {
        markEnemyCharmed(b, sourceId, tacEff.durationMs)
        spawnFloatingCombatText(b, stx, sty, tacEff.label, 'status', { offsetY: -22, delayMs: 110 })
        b.pushLog(`${displayName} is charmed and will no longer attack you!`)
      }
    }

    // AoE splash for area spells (Fireflash, Fireball, Lightning, etc.)
    if (isAoeSpell && entities && typeof entities.values === 'function') {
      const splashDmg = Math.max(6, Math.round(spellDamage * 0.6))
      for (const other of entities.values()) {
        const rec = other as Record<string, unknown>
        if (rec === found || rec === (b.client as unknown as { player?: unknown }).player) continue
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const oBase = rec.base as { type?: string; location?: { x?: number; y?: number }; flags?: { has?: (f: string) => boolean } } | undefined
        if (!oBase || oBase.type !== 'Npc' || !oBase.location) continue
        if (oBase.flags?.has?.('Off') || oBase.flags?.has?.('Destroyed')) continue
        const allowFF = b.controller.viewModel.snapshot?.hostRules?.friendlyFireDamage === true
        if (!allowFF && [...b.recruitedFollowerEntities.values()].includes(rec)) continue
        const ox = Math.round(oBase.location.x ?? 0)
        const oy = Math.round(oBase.location.y ?? 0)
        if (Math.hypot(ox - stx, oy - sty) > 3.5) continue
        const oid = String(rec.sourcePath ?? rec.id ?? '')
        if (!oid) continue
        let oStat = b.retailCombatStats.get(oid)
        if (!oStat) {
          const oamodSplash = resolveOamodEntityCombatRecord(b, rec, b.resolveEntityDisplayName(rec))
          oStat = { hp: oamodSplash.initialHp, maxHp: oamodSplash.maxHp }
          b.retailCombatStats.set(oid, oStat)
        }
        if (oStat.hp <= 0) continue
        oStat.hp = Math.max(0, oStat.hp - splashDmg)
        flashActorSprite(rec, pal.tintHex, 180)
        spawnFloatingCombatText(b, ox, oy, `-${splashDmg} AoE`, 'spell', { delayMs: 80 })
      }
    }

    let killed = false
    const spellTargetLevel =
      (found.critter as { stats?: { level?: number } } | undefined)?.stats?.level ?? Math.max(1, def.tier)
    const spellPerHitXp = computeOraclePerHitXp(spellDamage, spellTargetLevel)
    let xpAwarded = spellPerHitXp
    if (stats.hp > 0 && spellPerHitXp > 0) {
      b.retailXpEarned += spellPerHitXp
      void b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: spellPerHitXp })
    }
    if (stats.hp <= 0) {
      killed = true
      void triggerEntityScript(b, found, sourceId, displayName, 'Dying')
      const killBonusXp = computeOracleCritterKillXp(spellTargetLevel, getLoadedArchiveLoreSync().critterXpByLevel)
      xpAwarded = killBonusXp + spellPerHitXp
      spawnFloatingCombatText(b, stx, sty, `+${xpAwarded} XP`, 'xp', { offsetY: -26, delayMs: 220 })
      b.retailKills++
      b.retailXpEarned += xpAwarded
      critter.deathTime = 1
      if (base.health) base.health.damage = 32000
      base.flags?.add?.('Flat')
      base.flags?.add?.('NoBlock')
      const iso = (
        found.visual as
          | { classes?: { current?: { sprite?: { iso?: { alpha?: number; angle?: number } } } } }
          | undefined
      )?.classes?.current?.sprite?.iso
      if (iso) {
        iso.alpha = 0.72
        iso.angle = -78
      }
      const curMapId = clientAny.map?.id ?? ''
      const entProto = base.prototype ?? 0
      const isVoidBeast =
        curMapId === 'Void' && ((entProto >= 28456 && entProto <= 28459) || /lizard|beast|stalker/i.test(displayName))
      if (!b.retailLootInventories.has(sourceId)) {
        const builtLoot = b.buildRetailEntityLoot(found, sourceId)
        if (isVoidBeast && !builtLoot.some(i => i.prototypeId === 5620 || i.prototypeId === 15198)) {
          b.retailLootInventories.set(sourceId, [
            ...builtLoot,
            {
              id: `${sourceId}#carcass-5620`,
              label: 'Animal Carcass',
              quantity: 1,
              type: 'Generic',
              prototypeId: 5620,
            },
          ])
        } else if (builtLoot.length === 0) {
          b.retailLootInventories.set(
            sourceId,
            isAnimal
              ? [
                  {
                    id: `${sourceId}#pelt`,
                    label: `${displayName} Pelt`,
                    quantity: 1,
                    type: 'Generic',
                    prototypeId: 15100,
                  },
                ]
              : [{ id: `${sourceId}#coins`, label: 'Gold Coins', quantity: 12, type: 'Gold', prototypeId: 9076 }],
          )
        }
      }
      b.pushLog(`Defeated ${displayName} with ${def.name}! (+${xpAwarded} XP)`)
      if (sourceId.includes('9B69841C') || /warven/i.test(displayName)) {
        b.dialogueGlobalFlags.set(2091, 1)
        b.dialogueGlobalFlags.set(2068, 1)
        b.dialogueGlobalFlags.set(2060, 1)
        b.retailQuestStates.set(1057, 4)
        b.syncStoryDrivenWorldEntities()
        b.pushLog("With the Warven slain, Arronax's magickal prison shell shatters!")
      }
      if (sourceId.includes('36A0BF2E') || /kerghan/i.test(displayName)) {
        b.advanceRetailQuest(1030, 4)
        b.retailStoryState = 24
        b.dialogueGlobalFlags.set(2676, 1)
        b.triggerRetailEndgameEpilogue('combat')
      }
      const spellXpRes = await b
        .dispatchGameplay('grant-party-xp', {
          xp: xpAwarded,
          source: `Defeated ${displayName} (${def.name})`,
        })
        .catch(() => null)
      const spellLevelsGained = typeof spellXpRes?.heroLevelsGained === 'number' ? spellXpRes.heroLevelsGained : 0
      const spellNewLevel =
        typeof spellXpRes?.heroLevel === 'number'
          ? spellXpRes.heroLevel
          : (b.controller.viewModel.snapshot?.actor.level ?? 1)
      if (spellLevelsGained > 0) {
        const [hx, hy] = getHeroTile(b)
        playWorldSfx(b, 'sfx:levelup', [hx, hy])
        spawnFloatingCombatText(b, hx, hy, `LEVEL UP! (Lv ${spellNewLevel})`, 'xp', { offsetY: -44, delayMs: 280 })
        b.pushLog(`Level Up! Reached Level ${spellNewLevel}!`)
      }
      void b.dispatchGameplay('npc-attack', {
        targetNpcId: sourceId,
        damage: spellDamage,
        killed: true,
      })
    }
    b.controller.setSelectedTarget({
      id: sourceId,
      name: displayName,
      kind: killed ? 'corpse' : 'npc',
      hp: stats.hp,
      maxHp: stats.maxHp,
      hostile: !killed,
      corpseId: killed ? sourceId : null,
    })
    b.scheduleSync(0)
    return {
      ok: true,
      spellId: def.spellId,
      spellName: def.name,
      effectCategory: def.effectCategory,
      targetId: sourceId,
      targetName: displayName,
      damage: spellDamage,
      killed,
      xpAwarded,
    }
  }

  if (def.name === 'Create Undead') {
    let hasNearbyCorpse = false
    if (entities && typeof entities.values === 'function') {
      for (const ent of entities.values()) {
        const rec = ent as Record<string, unknown>
        if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
        const base = rec.base as
          | { type?: string; location?: { x?: number; y?: number }; health?: { damage?: number } }
          | undefined
        if (!base || base.type !== 'Npc' || !base.location) continue
        const crit = rec.critter as { deathTime?: number } | undefined
        const sp = String(rec.sourcePath ?? rec.id ?? '')
        const dead =
          (base.health?.damage ?? 0) >= 1000 ||
          (crit?.deathTime ?? 0) > 0 ||
          (b.retailCombatStats.get(sp)?.hp ?? 1) <= 0
        if (dead && Math.hypot((base.location.x ?? 0) - pLoc[0], (base.location.y ?? 0) - pLoc[1]) <= 16) {
          hasNearbyCorpse = true
          break
        }
      }
    }
    if (!hasNearbyCorpse) {
      const msg = 'Create Undead requires a fallen corpse nearby to reanimate!'
      b.pushLog(msg)
      b.scheduleSync(0)
      return { ok: false, spellId: def.spellId, spellName: def.name, error: msg }
    }
  }

  const betaRes = await b.dispatchGameplay('cast-spell', {
    spellId: def.spellId,
    ...(targetQuery ? { targetId: targetQuery } : {}),
    ...scrollExtra,
  })
  if (!betaRes) {
    return {
      ok: false,
      spellId: def.spellId,
      spellName: def.name,
      error: b.actionLog[b.actionLog.length - 1] ?? 'Spell cast failed',
    }
  }
  const healedHp = typeof betaRes.healedHp === 'number' ? betaRes.healedHp : 0
  const [hx, hy] = getHeroTile(b)
  playWorldSfx(b, resolveSpellSfxCue(def.name, def.college), [hx, hy])
  if (healedHp > 0) {
    spawnCollegeSpellVfx(b, [hx, hy], [hx, hy], def.college || 'white-necromantic', def.name, { selfOnly: true })
    spawnFloatingCombatText(b, hx, hy, `+${healedHp} HP`, 'heal')
  } else if (def.effectCategory === 'summon' || def.effectCategory === 'buff' || def.effectCategory === 'utility') {
    spawnCollegeSpellVfx(b, [hx, hy], [hx, hy], def.college, def.name, { selfOnly: true })
    spawnFloatingCombatText(b, hx, hy, def.name, 'spell')
  }
  const selfTac = classifyTacticalSpellEffect(def.name)
  if (selfTac) {
    if (selfTac.kind === 'invisibility' || selfTac.kind === 'haste' || selfTac.kind === 'reflective-shield') {
      setHeroTacticalBuff(b, selfTac.kind, selfTac.durationMs)
      spawnFloatingCombatText(b, hx, hy, selfTac.label, 'status', { offsetY: -24, delayMs: 100 })
    } else if (selfTac.kind === 'wall-hazard') {
      const hzId = `hazard-self-${def.spellId}-${Date.now()}`
      spawnSpellGroundHazard(b, hzId, [hx, hy], def.college, def.name, selfTac.durationMs, 74)
      registerSpellGroundHazard(b, {
        id: hzId,
        tile: [hx, hy],
        radiusTiles: selfTac.radiusTiles,
        dotDamage: selfTac.dotDamagePerTick,
        rootOnly: false,
        durationMs: selfTac.durationMs,
        label: selfTac.label,
      })
    } else if (selfTac.kind === 'resurrect') {
      const snapNow = b.controller.viewModel.snapshot
      const fallenPeer = (snapNow?.partyActors ?? []).find(
        peer =>
          peer.actorId !== snapNow?.actor.actorId &&
          (peer.hp <= 0 || (peer as { alive?: boolean }).alive === false),
      )
      if (fallenPeer) {
        await resurrectFallenPlayer(b, fallenPeer.actorId, 'spell:resurrect')
      } else {
        let revivedFollower = false
        for (const fName of b.recruitedNpcNames) {
          const fKey = `follower:${fName}`
          const fStat = b.retailCombatStats.get(fKey)
          if (fStat && fStat.hp <= 0) {
            fStat.hp = fStat.maxHp
            revivedFollower = true
            spawnCollegeSpellVfx(b, [hx, hy], [hx, hy], 'white-necromantic', 'Resurrect')
            spawnFloatingCombatText(b, hx, hy, `${fName.toUpperCase()} RESURRECTED!`, 'heal')
            b.pushLog(`Resurrected fallen companion ${fName} (${fStat.hp}/${fStat.maxHp} HP)!`)
            break
          }
        }
        if (!revivedFollower) {
          b.pushLog('Cast Resurrect — no fallen party members require resurrection.')
        }
      }
    }
  }
  const activeMaintained = b.controller.viewModel.snapshot?.actor.maintainedSpells ?? []
  syncMaintainedSpellAura(b, activeMaintained)
  if (def.effectCategory === 'summon') {
    const maintainedList = b.controller.viewModel.snapshot?.actor.maintainedSpells ?? []
    const matchedMaint = [...maintainedList].reverse().find(m => Number(m.spellId) === def.spellId)
    const summonSpec: {
      readonly name: string
      readonly kind: SummonedConstructAlly['kind']
      readonly maxHp: number
      readonly dmg: number
      readonly port: string
    } =
      def.name === 'Orcish Champion'
        ? { name: 'Orcish Champion', kind: 'nature', maxHp: 68, dmg: 16, port: 'npcchukk' }
        : def.name === 'Guardian Ogre'
          ? { name: 'Guardian Ogre', kind: 'nature', maxHp: 90, dmg: 20, port: 'npcsogg' }
          : def.name === 'Hellgate'
            ? { name: 'Hellgate Demon', kind: 'demon', maxHp: 115, dmg: 26, port: 'npcgorg' }
            : def.name === 'Familiar'
              ? { name: 'Arcane Familiar', kind: 'nature', maxHp: 38, dmg: 9, port: 'npcdog' }
              : def.name === 'Create Undead' || def.name === 'Summon Undead'
                ? {
                    name: def.name === 'Create Undead' ? 'Reanimated Zombie' : 'Undead Guardian',
                    kind: 'undead',
                    maxHp: 52,
                    dmg: 13,
                    port: 'npctor',
                  }
                : def.name === 'Phantasmal Fiend'
                  ? { name: 'Phantasmal Fiend', kind: 'demon', maxHp: 60, dmg: 15, port: 'npcbane' }
                  : def.name === 'Succour Beast'
                    ? { name: 'Vorpal Forest Beast', kind: 'nature', maxHp: 58, dmg: 14, port: 'npcdog' }
                    : {
                        name: def.name.replace(/^Call\s+/i, ''),
                        kind: 'elemental',
                        maxHp: 82,
                        dmg: 19,
                        port: 'npcarr',
                      }
    const allyId = `summon:${def.spellId}:${matchedMaint?.instanceId ?? Date.now()}`
    b.summonedAllies.push({
      id: allyId,
      name: summonSpec.name,
      kind: summonSpec.kind,
      attackDamage: summonSpec.dmg,
      portraitSprite: summonSpec.port,
      ...(matchedMaint?.instanceId ? { spellInstanceId: matchedMaint.instanceId } : {}),
      spellId: def.spellId,
      hp: summonSpec.maxHp,
      maxHp: summonSpec.maxHp,
      order: 'follow',
    })
    b.pushLog(
      `Summoned ${summonSpec.name} (${summonSpec.maxHp} HP, +${summonSpec.dmg} dmg) — maintained in top bar!`,
    )
    syncSummonedAllySprites(b)
  } else if (def.effectCategory === 'heal' || def.effectCategory === 'resurrect') {
    if (def.name === 'Halt Poison' || def.name === 'Major Healing') {
      b.poisonLevel = 0
    }
    if (def.name === 'Major Healing' && b.activeInjuries.length > 0) {
      b.activeInjuries.splice(0, b.activeInjuries.length)
    }
    // If inspecting or targeting a wounded companion, heal that companion as well!
    if (def.effectCategory === 'heal' && b.inspectedCompanionName) {
      const fStat = b.retailCombatStats.get(`follower:${b.inspectedCompanionName}`)
      if (fStat && fStat.hp > 0 && fStat.hp < fStat.maxHp) {
        const gain = def.name === 'Major Healing' ? 60 : 24
        fStat.hp = Math.min(fStat.maxHp, fStat.hp + gain)
        b.pushLog(`Cast ${def.name} on ${b.inspectedCompanionName} (+${gain} HP)!`)
      } else {
        b.pushLog(`Cast ${def.name} (+${healedHp} HP restored).`)
      }
    } else {
      b.pushLog(`Cast ${def.name} (+${healedHp} HP restored).`)
    }
  } else {
    if (def.effectCategory === 'buff') {
      const nowMs = Date.now()
      const buffSpec =
        def.name === 'Hardened Hands'
          ? { name: 'Hardened Hands', statDeltas: { strength: 2 }, acBonus: 2, drBonus: 0, mrBonus: 0, speedBonus: 0 }
          : def.name === 'Spell Shield'
            ? { name: 'Spell Shield', statDeltas: {}, acBonus: 0, drBonus: 0, mrBonus: 35, speedBonus: 0 }
            : def.name === 'Body of Stone'
              ? { name: 'Body of Stone', statDeltas: {}, acBonus: 15, drBonus: 45, mrBonus: 0, speedBonus: -3 }
              : def.name === 'Body of Air'
                ? { name: 'Body of Air', statDeltas: {}, acBonus: 10, drBonus: 40, mrBonus: 0, speedBonus: 4 }
                : def.name === 'Body of Fire'
                  ? { name: 'Body of Fire', statDeltas: { dexterity: 2 }, acBonus: 8, drBonus: 25, mrBonus: 15, speedBonus: 2 }
                  : def.name === 'Body of Water'
                    ? { name: 'Body of Water', statDeltas: { beauty: 2 }, acBonus: 8, drBonus: 35, mrBonus: 10, speedBonus: 0 }
                    : null
      if (buffSpec) {
        b.activeTimedBuffs = [
          ...b.activeTimedBuffs.filter(tb => tb.expiresAtMs > nowMs && tb.name !== buffSpec.name),
          {
            id: `spellbuff:${def.spellId}:${nowMs}`,
            name: buffSpec.name,
            source: 'spell' as const,
            durationMs: 60000,
            expiresAtMs: nowMs + 60000,
            statDeltas: buffSpec.statDeltas,
            speedBonus: buffSpec.speedBonus,
            acBonus: buffSpec.acBonus,
            drBonus: buffSpec.drBonus,
            mrBonus: buffSpec.mrBonus,
          },
        ]
      }
    }
    b.pushLog(`Cast ${def.name}${def.maintained ? ' (maintained)' : ''}!`)
  }
  b.scheduleSync(0)
  return {
    ok: true,
    spellId: def.spellId,
    spellName: def.name,
    effectCategory: def.effectCategory,
    ...(healedHp > 0 ? { healedHp } : {}),
  }
}

export async function cancelMaintainedSpell(b: AuthoritativeGuiBridge, instanceIdOrQuery?: string): Promise<{
  ok: boolean
  cancelledInstanceId?: string
  spellName?: string
  dismissedAllies?: readonly string[]
  remainingMaintained?: number
  error?: string
}> {
  const maintained = b.controller.viewModel.snapshot?.actor.maintainedSpells ?? []
  if (maintained.length === 0) {
    return { ok: false, error: 'No maintained spells are currently active' }
  }
  const q = (instanceIdOrQuery ?? '').trim().toLowerCase()
  const target = !q
    ? maintained[maintained.length - 1]
    : maintained.find(m => {
        if ((m.instanceId ?? '').toLowerCase() === q || String(m.spellId) === q) return true
        const sp = ArcanumHudController.catalogs.spells.find(s => String(s.spellId) === String(m.spellId))
        return Boolean(sp && sp.name.toLowerCase().includes(q))
      })
  if (!target) {
    return { ok: false, error: `No active maintained spell matched "${instanceIdOrQuery}"` }
  }
  const sp = ArcanumHudController.catalogs.spells.find(s => String(s.spellId) === String(target.spellId))
  const spellName = sp?.name ?? `Spell #${target.spellId}`
  const cancelKey = target.instanceId ?? String(target.spellId)
  const res = await b.dispatchGameplay('cancel-maintained-spell', { instanceId: cancelKey })
  if (!res) {
    return { ok: false, error: `Failed to cancel maintained spell ${spellName}` }
  }
  const dismissedAllies: string[] = []
  for (let i = b.summonedAllies.length - 1; i >= 0; i--) {
    const ally = b.summonedAllies[i]!
    if (
      (target.instanceId && ally.spellInstanceId === target.instanceId) ||
      (ally.spellId !== undefined && String(ally.spellId) === String(target.spellId))
    ) {
      dismissedAllies.push(ally.name)
      b.summonedAllies.splice(i, 1)
    }
  }
  b.pushLog(
    `Cancelled maintained spell: ${spellName}${dismissedAllies.length > 0 ? ` — banished ${dismissedAllies.join(', ')}` : ''}.`,
  )
  syncSummonedAllySprites(b)
  b.scheduleSync(0)
  return {
    ok: true,
    cancelledInstanceId: cancelKey,
    spellName,
    dismissedAllies,
    remainingMaintained: b.controller.viewModel.snapshot?.actor.maintainedSpells.length ?? 0,
  }
}

export function deployMechanicalConstruct(b: AuthoritativeGuiBridge, 
  queryOrKind = 'Automaton',
  sourceItem?: ItemRow,
): {
  ok: boolean
  allyId?: string
  name?: string
  kind?: SummonedConstructAlly['kind']
  hp?: number
  attackDamage?: number
  fromInventory?: boolean
  error?: string
} {
  const q = queryOrKind.trim().toLowerCase()
  const inv = b.getUnifiedInventoryItems()
  const foundItem =
    sourceItem ??
    inv.find(i => (q ? i.label.toLowerCase().includes(q) : /\bautomaton\b|arachnid|clockwork/i.test(i.label)))
  let returnItem: ItemRow | undefined
  if (foundItem) {
    const lIdx = b.lootedRetailItems.findIndex(r => r.id === foundItem.id)
    if (lIdx >= 0) {
      const row = b.lootedRetailItems[lIdx]!
      if ((row.quantity ?? 1) > 1) {
        b.lootedRetailItems[lIdx] = { ...row, quantity: (row.quantity ?? 1) - 1 }
      } else {
        b.lootedRetailItems.splice(lIdx, 1)
      }
    } else {
      b.consumedShopQuantities.set(foundItem.id, (b.consumedShopQuantities.get(foundItem.id) ?? 0) + 1)
    }
    returnItem = { ...foundItem, quantity: 1 }
  }
  const labelSrc = (foundItem?.label ?? queryOrKind).trim()
  const lower = labelSrc.toLowerCase()
  const isMk2 = /dreadnought|reaper arachnid|mk\.?\s*(?:ii|2)/i.test(lower)
  const spec: {
    readonly name: string
    readonly kind: SummonedConstructAlly['kind']
    readonly hp: number
    readonly dmg: number
    readonly port: string
    readonly protoId: number
  } =
    isMk2 && (lower.includes('arachnid') || lower.includes('spider') || lower.includes('reaper'))
      ? { name: 'Reaper Arachnid Mk.II', kind: 'arachnid', hp: 170, dmg: 32, port: 'npcseb', protoId: 15240 }
      : isMk2
        ? { name: 'Dreadnought Automaton Mk.II', kind: 'automaton', hp: 260, dmg: 44, port: 'npcmag', protoId: 15241 }
        : lower.includes('medical') || lower.includes('physician')
          ? { name: 'Medical Arachnid', kind: 'arachnid', hp: 58, dmg: 11, port: 'npcmag', protoId: 15196 }
          : lower.includes('poison') || lower.includes('venom')
            ? { name: 'Poisonous Arachnid', kind: 'arachnid', hp: 62, dmg: 16, port: 'npcseb', protoId: 15112 }
            : lower.includes('arachnid') || lower.includes('spider')
              ? { name: 'Mechanical Arachnid', kind: 'arachnid', hp: 54, dmg: 14, port: 'npcmag', protoId: 15208 }
              : { name: 'Steam Automaton', kind: 'automaton', hp: 96, dmg: 22, port: 'npcmag', protoId: 15210 }
  const allyId = `construct:${spec.kind}:${Date.now()}`
  b.summonedAllies.push({
    id: allyId,
    name: spec.name,
    kind: spec.kind,
    attackDamage: spec.dmg,
    portraitSprite: spec.port,
    ...(returnItem
      ? { returnItem }
      : {
          returnItem: {
            id: `folded:${allyId}`,
            label: spec.name,
            quantity: 1,
            type: 'Generic',
            prototypeId: spec.protoId,
          },
        }),
    hp: spec.hp,
    maxHp: spec.hp,
    order: 'follow',
  })
  if (spec.name === 'Medical Arachnid') {
    b.poisonLevel = 0
    void b.dispatchGameplay('heal-target', {})
  }
  b.pushLog(`Deployed ${spec.name} (${spec.hp} HP, +${spec.dmg} mechanical dmg)!`)
  syncSummonedAllySprites(b)
  b.scheduleSync(0)
  return {
    ok: true,
    allyId,
    name: spec.name,
    kind: spec.kind,
    hp: spec.hp,
    attackDamage: spec.dmg,
    fromInventory: Boolean(foundItem),
  }
}

export async function dismissSummonedAlly(b: AuthoritativeGuiBridge, idOrQuery?: string): Promise<{
  ok: boolean
  dismissedName?: string
  foldedToInventory?: boolean
  remainingAllies?: number
  error?: string
}> {
  if (b.summonedAllies.length === 0) {
    return { ok: false, error: 'No summoned creatures or deployed constructs are active' }
  }
  const q = (idOrQuery ?? '').trim().toLowerCase()
  const idx = !q
    ? b.summonedAllies.length - 1
    : b.summonedAllies.findIndex(
        a => a.id.toLowerCase() === q || a.name.toLowerCase().includes(q) || a.kind.toLowerCase() === q,
      )
  if (idx < 0) {
    return { ok: false, error: `No active summon or construct matched "${idOrQuery}"` }
  }
  const [ally] = b.summonedAllies.splice(idx, 1)
  if (!ally) return { ok: false, error: 'Ally already dismissed' }
  let foldedToInventory = false
  if (ally.returnItem && (ally.kind === 'automaton' || ally.kind === 'arachnid')) {
    b.lootedRetailItems.push({ ...ally.returnItem, id: `folded:${Date.now()}:${ally.returnItem.id}`, quantity: 1 })
    foldedToInventory = true
    b.pushLog(`Folded ${ally.name} back into inventory.`)
  } else {
    if (ally.spellInstanceId) {
      await b.dispatchGameplay('cancel-maintained-spell', { instanceId: ally.spellInstanceId }).catch(() => {})
    }
    b.pushLog(`Dismissed ${ally.name}.`)
  }
  syncSummonedAllySprites(b)
  b.scheduleSync(0)
  return {
    ok: true,
    dismissedName: ally.name,
    foldedToInventory,
    remainingAllies: b.summonedAllies.length,
  }
}

export function resolveSchematicIngredients(b: AuthoritativeGuiBridge, sc: {
  readonly id: string
  readonly name: string
  readonly source?: string
  readonly primaryDiscipline: string
  readonly degree?: number
  readonly ingredientA: string
  readonly ingredientB: string
}): readonly [string, string] {
  if (CANONICAL_FOUND_SCHEMATIC_PARTS[sc.id]) {
    return CANONICAL_FOUND_SCHEMATIC_PARTS[sc.id]!
  }
  const discPairs = b.archiveSchematics?.degreePartsByDiscipline[sc.primaryDiscipline] ?? FALLBACK_DEGREE_PARTS[sc.primaryDiscipline]
  const degIdx =
    typeof sc.degree === 'number' && sc.degree >= 1
      ? sc.degree - 1
      : (() => {
          const tail = Number(sc.id.split(':').pop())
          return Number.isFinite(tail) && tail >= 1 ? tail - 1 : 0
        })()
  if (discPairs && discPairs[degIdx]) {
    return discPairs[degIdx]!
  }
  const humanize = (raw: string) => {
    const leaf = raw.includes(':') ? raw.slice(raw.lastIndexOf(':') + 1) : raw
    return leaf.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  }
  return [humanize(sc.ingredientA), humanize(sc.ingredientB)]
}

export async function learnTechDiscipline(b: AuthoritativeGuiBridge, 
  disciplineOrQuery?: string,
): Promise<{ ok: boolean; discipline?: string; degree?: number; error?: string }> {
  const raw = (disciplineOrQuery ?? b.selectedDiscipline).trim()
  const mapped = DISCIPLINE_ID_MAP[raw] ?? raw.toLowerCase().replace(/\s+/g, '-')
  if (!(DISCIPLINE_ORDER as readonly string[]).includes(mapped)) {
    return { ok: false, error: `Unknown technological discipline "${raw}"` }
  }
  b.selectedDiscipline = mapped
  const res = await b.dispatchGameplay('learn-tech-degree', { discipline: mapped })
  if (!res) {
    return {
      ok: false,
      discipline: mapped,
      error: b.actionLog[b.actionLog.length - 1] ?? `Could not learn ${mapped}`,
    }
  }
  const deg =
    typeof res.degree === 'number' ? res.degree : (b.controller.viewModel.snapshot?.actor.disciplines[mapped] ?? 1)
  const learnedSchem = ArcanumHudController.catalogs.schematics.find(
    s => s.primaryDiscipline === mapped && s.source === 'learned' && s.degree === deg,
  )
  b.pushLog(`Learned ${mapped.replace('-', ' ')} Degree ${deg}${learnedSchem ? `: ${learnedSchem.name}` : ''}!`)
  b.scheduleSync(0)
  return { ok: true, discipline: mapped, degree: deg }
}

export async function learnFoundSchematic(b: AuthoritativeGuiBridge, 
  schematicIdOrQuery: string,
): Promise<{ ok: boolean; schematicId?: string; name?: string; error?: string }> {
  const q = schematicIdOrQuery.trim().toLowerCase()
  const found = ArcanumHudController.catalogs.schematics.find(
    s =>
      s.source === 'found' &&
      (s.id.toLowerCase() === q ||
        s.name.toLowerCase() === q ||
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)),
  )
  if (!found) return { ok: false, error: `Unknown found schematic "${schematicIdOrQuery}"` }
  const res = await b.dispatchGameplay('learn-found-schematic', { schematicId: found.id })
  if (!res) {
    return {
      ok: false,
      schematicId: found.id,
      error: b.actionLog[b.actionLog.length - 1] ?? `Could not learn ${found.name}`,
    }
  }
  b.learnedFoundSchematicIds.add(found.id)
  b.selectedDiscipline = found.primaryDiscipline
  b.selectedSchematicType = 'found'
  b.pushLog(`Studied Found Schematic: ${found.name}!`)
  b.scheduleSync(0)
  return { ok: true, schematicId: found.id, name: found.name }
}

export async function craftRetailOrBetaSchematic(b: AuthoritativeGuiBridge, schematicIdOrQuery?: string): Promise<{
  ok: boolean
  schematicId?: string
  outputItem?: string
  consumed?: readonly [string, string]
  quantity?: number
  error?: string
}> {
  const catalog = ArcanumHudController.catalogs.schematics
  const list = b.currentDisciplineSchematics()
  const currentFallback = list[b.schematicPageIndex] ?? list[0]
  const q = (schematicIdOrQuery ?? '').trim().toLowerCase()
  const schematic = q
    ? (catalog.find(s => s.id.toLowerCase() === q || s.name.toLowerCase() === q) ??
      catalog.find(s => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)) ??
      null)
    : (currentFallback ?? null)
  if (!schematic) return { ok: false, error: `Unknown schematic "${schematicIdOrQuery ?? ''}"` }

  const [ingALabel, ingBLabel] = b.resolveSchematicIngredients(schematic)
  const inv = b.getUnifiedInventoryItems().filter(i => !i.equippedSlot)
  const allowPartyPull = b.controller.viewModel.snapshot?.hostRules?.ruleset?.craftFromParty !== false
  const matchesIng = (row: ItemRow, humanLabel: string, rawCode: string): boolean => {
    const l = row.label.toLowerCase()
    const h = humanLabel.toLowerCase()
    const r = rawCode.toLowerCase()
    return l === h || l === r || l.includes(h) || h.includes(l)
  }

  const findFollowerPackIngredient = (
    humanLabel: string,
    rawCode: string,
    excludeId?: string,
  ): { readonly companionName: string; readonly item: ItemRow } | null => {
    if (!allowPartyPull) return null
    for (const rawName of b.recruitedNpcNames) {
      const canon = b.resolveCanonicalCompanionName(rawName) ?? rawName
      const gear = b.ensureCompanionGearInitialized(canon)
      const hit = gear.pack.find(row => (row.id !== excludeId || (row.quantity ?? 1) >= 2) && matchesIng(row, humanLabel, rawCode))
      if (hit) return { companionName: canon, item: hit }
    }
    return null
  }

  let itemA = inv.find(row => matchesIng(row, ingALabel, schematic.ingredientA))
  let pulledFromA: string | null = null
  if (!itemA) {
    const partyHitA = findFollowerPackIngredient(ingALabel, schematic.ingredientA)
    if (partyHitA) {
      itemA = partyHitA.item
      pulledFromA = partyHitA.companionName
    }
  }
  if (!itemA) {
    const msg = `Missing ingredient: ${ingALabel} (for ${schematic.name})`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, schematicId: schematic.id, error: msg }
  }

  let itemB = inv.find(
    row => (row.id !== itemA.id || (row.quantity ?? 1) >= 2) && matchesIng(row, ingBLabel, schematic.ingredientB),
  )
  let pulledFromB: string | null = null
  if (!itemB) {
    const partyHitB = findFollowerPackIngredient(ingBLabel, schematic.ingredientB, pulledFromA ? itemA.id : undefined)
    if (partyHitB) {
      itemB = partyHitB.item
      pulledFromB = partyHitB.companionName
    }
  }
  if (!itemB) {
    const msg = `Missing ingredient: ${ingBLabel} (for ${schematic.name})`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, schematicId: schematic.id, error: msg }
  }

  const heroInt = b.controller.viewModel.snapshot?.actor.attributes.intelligence ?? 8
  const primaryManualBonus = computeDisciplineManualBonus(inv, schematic.primaryDiscipline, heroInt)
  const secondaryManualBonus = schematic.secondaryDiscipline
    ? computeDisciplineManualBonus(inv, schematic.secondaryDiscipline, heroInt)
    : 0
  const manualBonus = Math.max(primaryManualBonus, secondaryManualBonus)
  const res = await b.dispatchGameplay('craft-beta-schematic', {
    schematicId: schematic.id,
    grantComponents: [schematic.ingredientA, schematic.ingredientB],
    ...(b.learnedFoundSchematicIds.has(schematic.id) ? { learnFoundFirst: true } : {}),
    ...(manualBonus > 0 ? { manualBonus } : {}),
  })
  if (!res) {
    return {
      ok: false,
      schematicId: schematic.id,
      error: b.actionLog[b.actionLog.length - 1] ?? `Cannot assemble ${schematic.name}`,
    }
  }

  const consumeFromCompanionPack = (compName: string, targetId: string) => {
    const gear = b.ensureCompanionGearInitialized(compName)
    const idx = gear.pack.findIndex(r => r.id === targetId)
    if (idx >= 0) {
      const cur = gear.pack[idx]!
      if ((cur.quantity ?? 1) > 1) gear.pack[idx] = { ...cur, quantity: (cur.quantity ?? 1) - 1 }
      else gear.pack.splice(idx, 1)
    }
  }

  if (pulledFromA) consumeFromCompanionPack(pulledFromA, itemA.id)
  else b.consumeHeroInventoryUnit(itemA.id, 1)

  if (pulledFromB) consumeFromCompanionPack(pulledFromB, itemB.id)
  else b.consumeHeroInventoryUnit(itemB.id, 1)

  const outOamod = resolveOamodItemCombatStats(b, { label: schematic.name })
  const outProtoId = outOamod?.prototypeId
  const lowerOut = schematic.name.toLowerCase()
  const outType = /flintlock|revolver|rifle|cannon|gun|warbringer|sword|axe|staff|rod|grenade|cocktail|dynamite/.test(
    lowerOut,
  )
    ? 'Weapon'
    : /ring|chapeau|jacket|gauntlet|helmet|chainmail|platemail|eye gear/.test(lowerOut)
      ? 'Armor'
      : /bullets?|arrows?|charges?|fuel/i.test(lowerOut)
        ? 'Ammo'
        : /salve|restorer|cure|limiter|healing|drug|elixir|prowess|awareness|reflexes|marvel|energizer|revitalizer/.test(
              lowerOut,
            )
          ? 'Food'
          : 'Generic'
  const baseOutputQty = resolveSchematicOutputQuantity(b.archiveSchematics, schematic.name, schematic.outputQuantity)
  const outputQty = computeEnhancedCraftedBatchQuantity(
    baseOutputQty,
    `${schematic.id} ${schematic.name}`,
    b.controller.viewModel.aptitude,
    b.controller.viewModel.snapshot?.hostRules?.ruleset,
  )
  const outId = `crafted:${schematic.id}`
  const existingOut = b.lootedRetailItems.find(i => i.id === outId || i.label.toLowerCase() === lowerOut)
  if (existingOut) {
    const idx = b.lootedRetailItems.indexOf(existingOut)
    b.lootedRetailItems[idx] = {
      ...existingOut,
      quantity: (existingOut.quantity ?? 1) + outputQty,
      ...(outProtoId !== undefined && existingOut.prototypeId === undefined ? { prototypeId: outProtoId } : {}),
    }
  } else {
    b.lootedRetailItems.push({
      id: outId,
      label: schematic.name,
      quantity: outputQty,
      type: outType,
      ...(outProtoId !== undefined ? { prototypeId: outProtoId } : {}),
    })
  }
  playWorldSfx(b, 'chest-open')
  const [hx, hy] = getHeroTile(b)
  spawnFloatingCombatText(b, hx, hy, `+${outputQty} ${schematic.name}`, 'heal')
  b.pushLog(`Assembled ${outputQty > 1 ? `${outputQty}× ` : ''}${schematic.name} from ${itemA.label} + ${itemB.label}!`)
  b.scheduleSync(0)
  return {
    ok: true,
    schematicId: schematic.id,
    outputItem: schematic.name,
    consumed: [itemA.label, itemB.label],
    quantity: outputQty,
  }
}

export async function offerAtPaganAltar(b: AuthoritativeGuiBridge, 
  altarOrQuery: PaganGodAltarSpec | string,
  sourceId = '',
): Promise<{
  ok: boolean
  action: string
  targetId?: string
  name: string
  blessing?: string
  items?: string[]
  error?: string
}> {
  const spec =
    typeof altarOrQuery === 'string'
      ? PAGAN_GOD_ALTARS.find(
          a =>
            a.key === altarOrQuery.toLowerCase() ||
            a.altarLabel.toLowerCase().includes(altarOrQuery.toLowerCase()) ||
            a.uuids.some(u => altarOrQuery.toLowerCase().includes(u)),
        )
      : altarOrQuery
  if (!spec)
    return { ok: false, action: 'pagan-altar', name: 'Altar', error: `Unknown Pagan Altar "${String(altarOrQuery)}"` }

  if (spec.key !== 'velorien' && b.completedPaganAltars.has('velorien')) {
    const msg = `${spec.altarLabel} slumbers beneath Velorien's Supreme Blessing — no lesser god may supersede the All-Father.`
    b.pushLog(msg)
    b.scheduleSync(0)
    return {
      ok: false,
      action: 'pagan-altar-locked',
      targetId: sourceId || spec.key,
      name: spec.altarLabel,
      error: msg,
    }
  }

  const missingPrereqs = spec.prerequisiteGods.filter(reqKey => {
    if (spec.key === 'velorien') {
      return !b.completedPaganAltars.has(reqKey)
    }
    return !b.activePaganBlessings.has(`god:${reqKey}`) && !b.completedPaganAltars.has(reqKey)
  })
  if (missingPrereqs.length > 0) {
    const prettyMissing = missingPrereqs
      .map(k => PAGAN_GOD_ALTARS.find(a => a.key === k)?.altarLabel.replace(/^Altar of /, '') ?? k)
      .join(', ')
    const msg = `${spec.altarLabel} remains silent — you must first receive the blessings of ${prettyMissing}.`
    b.pushLog(msg)
    if (spec.key === 'velorien') {
      b.openWrittenDocument({
        title: 'Altar of Velorien — The All-Father',
        kind: 'book',
        pages: [
          `THE THREE CIRCLES OF THE ANCIENT GODS\n\n"Only one who bears the Greater Blessings of all Three Circles — Halcyon of Truth, Moorindal of Shadow, and Kai'tan of Balance — may kneel before Velorien, Father of All."\n\nMissing Greater Blessings: ${prettyMissing}`,
        ],
      })
    }
    b.scheduleSync(0)
    return {
      ok: false,
      action: 'pagan-altar-locked',
      targetId: sourceId || spec.key,
      name: spec.altarLabel,
      error: msg,
    }
  }

  let consumedLabel: string | null = null
  if (spec.requiredOfferingLabel && spec.matchOffering) {
    const inv = b.getUnifiedInventoryItems()
    const nonQuestRingFirst =
      spec.key === 'bolo'
        ? (inv.find(it => spec.matchOffering!(it) && it.prototypeId !== 2804 && !/strange silver/i.test(it.label)) ??
          inv.find(it => spec.matchOffering!(it)))
        : inv.find(it => spec.matchOffering!(it))
    if (!nonQuestRingFirst) {
      const msg = `${spec.altarLabel} awaits its sacred offering: ${spec.requiredOfferingLabel}.`
      b.pushLog(msg)
      b.scheduleSync(0)
      return {
        ok: false,
        action: 'pagan-altar-needs-offering',
        targetId: sourceId || spec.key,
        name: spec.altarLabel,
        error: msg,
      }
    }
    consumedLabel = nonQuestRingFirst.label
    b.consumeHeroInventoryUnit(nonQuestRingFirst.id)
  }

  for (const remId of spec.supersedes) {
    b.activePaganBlessings.delete(remId)
  }
  b.completedPaganAltars.add(spec.key)
  b.activePaganBlessings.set(spec.blessingId, spec.blessingName)
  if (spec.gv1065Mask > 0) {
    const prevMask = b.dialogueGlobalVariables.get(1065) ?? 0
    b.dialogueGlobalVariables.set(1065, prevMask | spec.gv1065Mask)
  }

  const blessingPayload = {
    blessingId: spec.blessingId,
    name: spec.blessingName,
    kind: 'blessing',
    removeIds: [...spec.supersedes],
    attributeDeltas: spec.attributeDeltas,
    skillDeltas: spec.skillDeltas,
    ...(spec.maxHpDelta ? { maxHpDelta: spec.maxHpDelta } : {}),
    ...(spec.maxFatigueDelta ? { maxFatigueDelta: spec.maxFatigueDelta } : {}),
  }
  let blessingRes = await b.dispatchGameplay('grant-blessing', blessingPayload)
  if (!blessingRes) {
    await new Promise(resolve => setTimeout(resolve, 250))
    blessingRes = await b.dispatchGameplay('grant-blessing', blessingPayload)
  }
  b.controller.setSelectedTarget({
    id: sourceId || spec.key,
    name: spec.altarLabel,
    kind: 'object',
  })
  for (const [sk, delta] of Object.entries(spec.skillDeltas)) {
    const next = b.getEffectiveSkillState(sk)
    b.localSkillRanks.set(sk, Math.min(5, next.ranks))
    if (sk === 'persuasion') {
      b.persuasionQuarterRanks = Math.max(b.persuasionQuarterRanks, (next.ranks + delta) * 4)
    }
  }

  if (spec.key === 'velorien') {
    b.retailXpEarned += 2500
    await b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: 2500, fateDelta: 1 })
    b.pushLog(
      'Velorien the All-Father bestows His Supreme Blessing upon you! (+100 HP, +100 FT, +4 DX, +30% DR/MR, +2500 XP, +1 Fate Point)',
    )
    b.openWrittenDocument({
      title: "Velorien's Supreme Blessing",
      kind: 'book',
      pages: [
        "APOTHEOSIS OF VELORIEN, FATHER OF ALL\n\nGolden light erupts across the sunken Vendigrothian altar as the Three Circles of Halcyon, Moorindal, and Kai'tan converge into one.\n\n• +100 Maximum Health & +100 Maximum Fatigue\n• +4 Dexterity\n• +30% Damage Resistance & +30% Magick Resistance\n• +3 Ranks in Melee, Firearms, Dodge, Persuasion & Pick Pocket",
      ],
    })
  } else {
    b.pushLog(
      consumedLabel
        ? `Offered ${consumedLabel} upon the ${spec.altarLabel} — received ${spec.blessingName}!`
        : `Prayed at the ${spec.altarLabel} — received ${spec.blessingName}!`,
    )
  }
  b.scheduleSync(0)
  return {
    ok: true,
    action: 'pagan-blessing',
    targetId: sourceId || spec.key,
    name: spec.altarLabel,
    blessing: spec.blessingName,
    ...(consumedLabel ? { items: [consumedLabel] } : {}),
  }
}

function hasEntityFlag(flags: unknown, flagName: string): boolean {
  if (!flags) return false
  if (Array.isArray(flags)) return flags.includes(flagName)
  const setLike = flags as { has?: (f: string) => boolean }
  return typeof setLike.has === 'function' ? Boolean(setLike.has(flagName)) : false
}

export function checkWorldEntityLock(
  b: AuthoritativeGuiBridge,
  ent: Record<string, unknown>,
  sourceId: string,
  displayName: string,
): { readonly locked: boolean; readonly unlockedByKey?: string; readonly reason?: string; readonly lockKeyId?: number } {
  if (b.unlockedWorldLockIds.has(sourceId)) return { locked: false }
  const portalMeta = ent.portal as { flags?: unknown; keyId?: number; keyID?: number } | undefined
  const containerMeta = ent.container as { flags?: unknown; keyId?: number; keyID?: number } | undefined
  const lockFlags = portalMeta?.flags ?? containerMeta?.flags
  if (hasEntityFlag(lockFlags, 'NeverLocked') || hasEntityFlag(lockFlags, 'Busted')) {
    return { locked: false }
  }
  const snapTime = b.controller.viewModel.snapshot as {
    worldClock?: { hour?: number }
    time?: { hour?: number }
    clock?: { hour?: number }
  } | null
  const hour = snapTime?.worldClock?.hour ?? snapTime?.time?.hour ?? snapTime?.clock?.hour ?? 10
  const isJammed = b.jammedWorldLockIds.has(sourceId) || hasEntityFlag(lockFlags, 'Jammed')
  const isMagicallyHeld = hasEntityFlag(lockFlags, 'MagicallyHeld')
  const isAlwaysLocked = hasEntityFlag(lockFlags, 'AlwaysLocked')
  // Retail Arcanum.exe 1.0.7.4 FUN_00441d40 (object_locked_get):
  //   - Busted (0x80) and NeverLocked (0x08) override Locked -> unlocked
  //   - LockedDay (0x20): unlocked when hour < 7 || hour > 21 (locked 07:00..21:59)
  //   - LockedNight (0x40): unlocked when 7 <= hour <= 21 (locked 22:00..06:59)
  //   - Otherwise locked iff Locked (0x01) is set
  const hasLockedDay = hasEntityFlag(lockFlags, 'LockedDay')
  const hasLockedNight = hasEntityFlag(lockFlags, 'LockedNight')
  const hasLockedFlag = hasEntityFlag(lockFlags, 'Locked')
  if (!isJammed && !isMagicallyHeld && !isAlwaysLocked) {
    if (hasLockedDay && (hour < 7 || hour > 21)) {
      return { locked: false }
    }
    if (hasLockedNight && hour >= 7 && hour <= 21) {
      return { locked: false }
    }
  }
  const timedLocked =
    (hasLockedNight && (hour >= 22 || hour < 7)) ||
    (hasLockedDay && hour >= 7 && hour <= 21)
  const isLocked = isJammed || isMagicallyHeld || isAlwaysLocked || hasLockedFlag || timedLocked
  if (!isLocked) return { locked: false }

  const rawLockKeyId = portalMeta?.keyID ?? portalMeta?.keyId ?? containerMeta?.keyId ?? containerMeta?.keyID ?? 0
  const lockKeyId = typeof rawLockKeyId === 'number' && Number.isFinite(rawLockKeyId) ? Math.trunc(rawLockKeyId) : 0
  if (!isJammed && !isMagicallyHeld && !isAlwaysLocked && lockKeyId > 0) {
    const keyring = b.getKeyringItems()
    const matchingKey = keyring.find(k => k.keyId === lockKeyId || k.prototypeId === lockKeyId)
    if (matchingKey) {
      b.unlockedWorldLockIds.add(sourceId)
      b.jammedWorldLockIds.delete(sourceId)
      b.pushLog(`Unlocked ${displayName} using ${matchingKey.label} from Keyring.`)
      return { locked: false, unlockedByKey: matchingKey.label, lockKeyId }
    }
  }

  const reason = isMagicallyHeld
    ? `${displayName} is magically held shut — cast Unlocking Cantrip or smash it open.`
    : isJammed
      ? `${displayName} lock is jammed — use Unlocking Cantrip or bash it open.`
      : hasLockedNight && (hour >= 22 || hour < 7)
        ? `${displayName} is locked for the night (opens at 07:00) — pick the lock or return during the day.`
        : `${displayName} is locked — use a matching key, Lockpick, Unlocking Cantrip, or Bash.`
  return { locked: true, reason, ...(lockKeyId > 0 ? { lockKeyId } : {}) }
}

export async function toggleWorldPortal(b: AuthoritativeGuiBridge, 
  queryOrId: string,
  forceOpen?: boolean,
): Promise<{ ok: boolean; portalId?: string; open?: boolean; pairedIds?: string[]; locked?: boolean; error?: string }> {
  const q = queryOrId.trim()
  if (!q) return { ok: false, error: 'Expected portal id or query' }
  const qLower = q.toLowerCase()
  const clientAny = b.client as unknown as {
    player?: { base?: { location?: { x: number; y: number } } }
    map?: unknown
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    scene?: { roofLayer?: { lastLocation: string | null; updateVisibility?: (loc: unknown) => void } }
  }
  const entities = clientAny.world?.entityManager?.entities
  if (!entities || typeof entities.values !== 'function') return { ok: false, error: 'World entities unavailable' }
  let primary: Record<string, unknown> | null = null
  for (const ent of entities.values()) {
    const rec = ent as Record<string, unknown>
    if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
    const base = rec.base as { type?: string } | undefined
    if (!base || base.type !== 'Portal') continue
    const sp = String(rec.sourcePath ?? rec.id ?? '')
    const disp = b.resolveEntityDisplayName(rec)
    if (sp === q || sp.toLowerCase().includes(qLower) || disp.toLowerCase().includes(qLower)) {
      primary = rec
      break
    }
  }
  if (!primary) return { ok: false, error: `No door portal matched "${q}"` }
  const pBase = primary.base as {
    location?: { x?: number; y?: number }
    flags?: { has?: (f: string) => boolean; add?: (f: string) => void; delete?: (f: string) => void }
  }
  const currentlyOpen = primary.portalOpen === true || Boolean(pBase.flags?.has?.('NoBlock'))
  const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !currentlyOpen
  const portalId = String(primary.sourcePath ?? primary.id ?? q)
  const displayName = b.resolveEntityDisplayName(primary)

  if (nextOpen && forceOpen !== true) {
    const lockCheck = checkWorldEntityLock(b, primary, portalId, displayName)
    if (lockCheck.locked) {
      playWorldSfx(b, 'sfx:door-locked', [Math.round(pBase.location?.x ?? 0), Math.round(pBase.location?.y ?? 0)])
      b.pushLog(lockCheck.reason ?? `${displayName} is locked.`)
      b.scheduleSync(0)
      return { ok: false, portalId, open: false, locked: true, error: lockCheck.reason ?? `${displayName} is locked.` }
    }
  }

  await b.dispatchGameplay('toggle-portal', { portalId, open: nextOpen })

  const px = pBase.location?.x ?? 0
  const py = pBase.location?.y ?? 0
  const pairedIds: string[] = []
  for (const ent of entities.values()) {
    const rec = ent as Record<string, unknown>
    if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
    const base = rec.base as {
      type?: string
      location?: { x?: number; y?: number }
      flags?: { add?: (f: string) => void; delete?: (f: string) => void }
    } | undefined
    if (!base || base.type !== 'Portal') continue
    if (rec === primary || Math.hypot((base.location?.x ?? 0) - px, (base.location?.y ?? 0) - py) <= 1.6) {
      rec.portalOpen = nextOpen
      if (nextOpen) {
        base.flags?.add?.('NoBlock')
        base.flags?.add?.('Open')
      } else {
        base.flags?.delete?.('NoBlock')
        base.flags?.delete?.('Open')
      }
      const visualCur = (
        rec.visual as
          | {
              classes?: {
                current?: {
                  rotation?: number
                  sprite?: {
                    totalFrames?: number
                    setPortalState?: (f: number) => void
                    setFrame?: (f: number) => void
                    iso?: { alpha?: number }
                  }
                }
              }
            }
          | undefined
      )?.classes?.current
      const sprite = visualCur?.sprite
      if (sprite) {
        const total = sprite.totalFrames ?? 0
        if (total > 1) {
          const rot = visualCur?.rotation ?? 0
          const openFrame = total <= 2 ? 1 : rot === 0 || rot === 6 ? Math.min(total - 1, 6) : Math.min(total - 1, 3)
          const targetFrame = nextOpen ? openFrame : 0
          if (typeof sprite.setPortalState === 'function') {
            sprite.setPortalState(targetFrame)
          } else if (typeof sprite.setFrame === 'function') {
            sprite.setFrame(targetFrame)
          }
          if (sprite.iso) sprite.iso.alpha = 1
        } else if (sprite.iso) {
          sprite.iso.alpha = nextOpen ? 0.38 : 1
        }
      }
      pairedIds.push(String(rec.sourcePath ?? rec.id ?? ''))
    }
  }
  if (clientAny.scene?.roofLayer) {
    clientAny.scene.roofLayer.lastLocation = null
    clientAny.scene.roofLayer.updateVisibility?.(clientAny.player?.base?.location)
  }
  b.pushLog(`${nextOpen ? 'Opened' : 'Closed'} ${displayName}.`)
  playWorldSfx(b, nextOpen ? 'sfx:door-open' : 'sfx:door-close', [Math.round(px), Math.round(py)])
  b.scheduleSync(0)
  return { ok: true, portalId, open: nextOpen, pairedIds }
}
