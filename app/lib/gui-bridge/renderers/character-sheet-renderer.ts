// SPDX-License-Identifier: GPL-3.0-or-later
import { ArcanumHudController } from '@openarcanum/agate/browser'
import type GuiButton from '../../../pods/components/gui-button/component'
import type GuiPropertyGauge from '../../../pods/components/gui-property-gauge/component'
import type { CharacterState, EquipmentSlot, GameClient, InventoryState, ItemRow } from '../../../types/runtime'
import { deriveCreatedStats } from '../../../../@openarcanum/agate/src/shared/character/CharacterCreation'
import type { OamodItemCombatStats } from '../data/archive-prototype-catalog'
import { renderBitmapTextHtml } from '../../arcanum-bitmap-font'
import { getLocale, t } from '../../i18n'
import { computeOracleFollowerProgression } from '../actions/oracle-follower-progression'
import { aggregateActiveEffectModifiers, type TimedGameplayBuff } from '../actions/oracle-timed-effects'
import { computeDisciplineManualBonus, type LoadedArchiveSchematics } from '../data/archive-schematic-catalog'
import {
  getLoadedArchiveLoreSync,
  resolveRetailCollegeInfo,
  resolveRetailDisciplineRankTitle,
  resolveRetailSkillDescription,
  resolveRetailSkillLevelLabel,
  resolveRetailSpellDescription,
  resolveRetailXpThreshold,
} from '../data/archive-lore-catalog'
import type { resolveCompanionProfile as resolveCompanionProfileFn } from '../data/companion-profiles'
import {
  COLLEGE_ID_MAP,
  COLLEGE_ORDER,
  DEGREE_INT_REQUIREMENTS,
  DISCIPLINE_ORDER,
  FALLBACK_DEGREE_PARTS,
  SKILL_CATEGORIES,
} from '../data/hud-constants'
import { arcanumXpProgress, ensureOverlayHost, escapeHtml, isSpellKnownInSet, setOverlayHtml } from '../dom-helpers'
import type { ActiveCharacterInjury, SelectedHeroIdentity } from '../types'

export interface CharacterSheetRendererHost {
  readonly client: GameClient
  readonly controller: ArcanumHudController
  readonly latestCharacter: CharacterState | null
  readonly heroIdentity: SelectedHeroIdentity
  readonly pcAlignment?: number
  readonly activeInjuries: readonly ActiveCharacterInjury[]
  readonly activeTimedBuffs?: readonly TimedGameplayBuff[]
  readonly activeTonicBuffs?: readonly { readonly speedBonus: number }[]
  readonly extraCarriedStone?: number
  readonly localEquippedSlots?: ReadonlyMap<EquipmentSlot, ItemRow>
  readonly latestInventory?: InventoryState | null
  readonly archiveSchematics: LoadedArchiveSchematics | null
  readonly completedPaganAltars: ReadonlySet<string>
  readonly recruitedFollowerOrders: ReadonlyMap<string, 'follow' | 'wait' | 'back-off'>
  readonly selectedCharMainTab: 'skillsTab' | 'disciplinesTab' | 'spellsTab' | 'schemeTab'
  readonly selectedCollege: string
  readonly selectedDiscipline: string
  readonly selectedPortraitBase: string
  readonly selectedSkillCategory: string
  readonly state: { selectedSchemeId: string; inspectedCompanionName: string | null; portraitOverride: string | null }
  readonly applyHeroAutoLevelScheme: (
    schemeIdOrQuery?: string,
    options?: { readonly grantXp?: number; readonly cycleNext?: boolean },
  ) => Promise<unknown>
  readonly bindEntryToQuickslot: (kind: 'spell' | 'item' | 'schematic' | 'skill', id: string, label: string) => void
  readonly bindPartyMemberSwitcher: (host: HTMLElement) => void
  readonly castSpellOnWorldTarget: (spellIdOrQuery: number | string, targetQuery?: string, destinationQuery?: string) => Promise<unknown>
  readonly computeCompanionWeaponBonus: (name: string) => { readonly bonus: number; readonly weaponLabel: string | null }
  readonly computeEncumbranceStatus?: (
    weight: number,
    capacity: number,
  ) => { readonly speedPenalty: number; readonly band: string }
  readonly ensureCompanionGearInitialized: (name: string) => {
    readonly equipped: Map<EquipmentSlot, ItemRow>
    readonly pack: ItemRow[]
  }
  readonly getEffectiveSkillState: (skillId: string) => { readonly ranks: number; readonly training: 'none' | 'apprentice' | 'expert' | 'master' }
  readonly getPortraitAssetUrl: (small?: boolean) => string | null
  readonly getUnifiedInventoryItems?: () => readonly ItemRow[]
  readonly learnSpell: (spellIdOrQuery: number | string) => Promise<unknown>
  readonly learnTechDiscipline: (disciplineOrQuery?: string) => Promise<unknown>
  readonly renderPartyMemberSwitcherHtml: () => string
  readonly resolveCanonicalCompanionName: (name: string) => string | null
  readonly resolveCompanionProfile: typeof resolveCompanionProfileFn
  readonly resolveItemCombatStats?: (
    item: { readonly prototypeId?: number; readonly id?: string | null; readonly label?: string | null },
    wearerAptitude?: number,
  ) => OamodItemCombatStats | null
  readonly resolveItemWeight?: (item: { readonly id?: string; readonly label: string; readonly prototypeId?: number; readonly weight?: number }) => number
  readonly resolveNpcPortraitUrl: (name: string, fallbackSprite?: string) => string | null
  readonly resolveSpellIconUrl: (college: string, tier: number) => string | null
  readonly scheduleSync: (delayMs?: number) => void
  readonly enhancedRulesEnabled?: boolean
  readonly getCompanionGambitLabel?: (name: string) => string
  readonly cycleCompanionGambitPreset?: (name: string) => void
  readonly requestHeroRespec?: () => Promise<void>
}

export function renderCharacterSheetModal(ctx: CharacterSheetRendererHost): void {
  const mgr = ctx.client.guiManager
  const charEd = mgr.findWidget('characterEditor')
  if (!charEd) return
  const vm = ctx.controller.viewModel
  const snap = vm.snapshot

  const compName = ctx.state.inspectedCompanionName
    ? ctx.resolveCanonicalCompanionName(ctx.state.inspectedCompanionName)
    : null
  if (ctx.state.inspectedCompanionName && !compName) {
    ctx.state.inspectedCompanionName = null
  }
  const compProf = compName ? ctx.resolveCompanionProfile(compName) : null
  const compGear = compName ? ctx.ensureCompanionGearInitialized(compName) : null
  charEd.element?.setAttribute('data-inspected-member', compName ?? 'hero')

  const switcherHost = ensureOverlayHost(charEd, 'char-party-switcher', { left: 492, top: 6, width: 298, height: 22 })
  if (switcherHost) {
    const swHtml = ctx.renderPartyMemberSwitcherHtml()
    setOverlayHtml(switcherHost, swHtml, () => ctx.bindPartyMemberSwitcher(switcherHost))
  }

  const heroLv = snap?.actor.level ?? 1
  const compProg = compProf
    ? computeOracleFollowerProgression({
        name: compProf.name,
        baseLevel: compProf.baseLevel,
        heroLevel: heroLv,
        baseAttributes: compProf.attributes,
      })
    : null
  const baseAttrs: Readonly<Record<string, number>> = compProg ? compProg.attributes : (snap?.actor.attributes ?? {})
  const maintainedSpellNames = compProg
    ? []
    : (snap?.actor.maintainedSpells ?? [])
        .map(m => ArcanumHudController.catalogs.spells.find(s => s.spellId === Number(m.spellId))?.name ?? '')
        .filter(Boolean)
  const fxMods = compProg
    ? { statDeltas: {} as Record<string, number>, speedBonus: 0, acBonus: 0, drBonus: 0, mrBonus: 0 }
    : aggregateActiveEffectModifiers(ctx.activeTimedBuffs ?? [], maintainedSpellNames, Date.now())
  const attrs: Readonly<Record<string, number>> = (() => {
    const merged: Record<string, number> = { ...baseAttrs }
    for (const [k, delta] of Object.entries(fxMods.statDeltas)) {
      merged[k] = Math.max(1, (merged[k] ?? 8) + delta)
    }
    return merged
  })()
  const effAptitude = compProf ? compProf.aptitude : vm.aptitude
  const effLevel = compProg ? compProg.level : heroLv

  // Localized attribute & alignment dial overlays for CharMaint.png:
  // In English (`en`), leave the original silver carved glyphs on CharMaint.png 100% untouched (zero overlay boxes).
  // In non-English locales, cover the full carved glyph bounds with seamless dark wood grain before drawing localized abbreviations.
  const statLabelsHost = ensureOverlayHost(charEd, 'char-baked-stat-labels', { left: 0, top: 0, width: 320, height: 270 })
  if (statLabelsHost) {
    const isNonEn = getLocale() !== 'en'
    if (!isNonEn) {
      setOverlayHtml(statLabelsHost, '')
    } else {
      const statLabelSpecs: readonly { readonly key: Parameters<typeof t>[0]; readonly left: number; readonly top: number; readonly width: number; readonly height: number }[] = [
        { key: 'char.stat.st', left: 118, top: 110, width: 50, height: 30 },
        { key: 'char.stat.cn', left: 118, top: 150, width: 50, height: 32 },
        { key: 'char.stat.dx', left: 118, top: 191, width: 50, height: 30 },
        { key: 'char.stat.be', left: 118, top: 231, width: 50, height: 30 },
        { key: 'char.stat.in', left: 256, top: 110, width: 54, height: 30 },
        { key: 'char.stat.wp', left: 256, top: 150, width: 54, height: 32 },
        { key: 'char.stat.pe', left: 256, top: 191, width: 54, height: 30 },
        { key: 'char.stat.ch', left: 256, top: 231, width: 54, height: 30 },
      ]
      const statLabelsHtml = `
        <div class="oa-char-stat-labels is-localized" aria-hidden="true">
          ${statLabelSpecs
            .map(
              s =>
                `<span class="oa-char-stat-abbr" style="left:${s.left}px;top:${s.top}px;width:${s.width}px;height:${s.height}px">${escapeHtml(t(s.key))}</span>`,
            )
            .join('')}
          <span class="oa-char-align-abbr" style="left:43px;top:150px;width:28px;height:13px">${escapeHtml(t('char.alignDial'))}</span>
        </div>`
      setOverlayHtml(statLabelsHost, statLabelsHtml)
    }
  }

  // Top Identity Plaque (`[134, 14]`, 354x68): 64x64 Portrait inside nameplate + authentic 2-column bio (matching parity-char-open.png)
  const idHost = ensureOverlayHost(charEd, 'identity-plaque', { left: 134, top: 14, width: 354, height: 68 })
  if (idHost) {
    if (compProf) {
      const compPortUrl = ctx.resolveNpcPortraitUrl(compProf.name, compProf.portraitFallback)
      const compNameBmp = renderBitmapTextHtml(mgr, 'morph15font', compProf.name, { color: '#f4d258' })
      const gambitBtn =
        ctx.enhancedRulesEnabled && ctx.cycleCompanionGambitPreset
          ? `<span class="oa-char-autoscheme-bar"><button type="button" class="oa-char-scheme-cycle" data-comp-gambit="${escapeHtml(compProf.name)}" title="Cycle Programmable AI Gambit Matrix for ${escapeHtml(compProf.name)}">⚙ ${escapeHtml(ctx.getCompanionGambitLabel?.(compProf.name) ?? 'Healer (<50% HP)')}</button></span>`
          : ''
      const compHtml = `
        <div class="oa-char-id-plaque oa-char-id-plaque--authentic" data-hero-name="${escapeHtml(compProf.name)}" data-hero-race="${escapeHtml(compProf.race)}" data-hero-gender="${escapeHtml(compProf.gender)}" data-hero-age="${compProf.age}">
          <div class="oa-char-nameplate-port" title="${escapeHtml(compProf.name)} (${escapeHtml(compProf.schemeTitle)})">
            ${compPortUrl ? `<img src="${escapeHtml(compPortUrl)}" alt="${escapeHtml(compProf.name)}" />` : ''}
          </div>
          <div class="oa-char-nameplate-meta">
            <div class="oa-char-nameplate-title"><span>${compNameBmp}</span>${gambitBtn}</div>
            <div class="oa-char-nameplate-cols">
              <div>
                <div>${escapeHtml(t('char.level'))}: ${effLevel}</div>
                <div>${escapeHtml(t('char.scheme'))}: <strong class="oa-char-cp-val">${escapeHtml(compProf.schemeTitle.split(' ')[0] ?? 'Auto')}</strong></div>
                <div>${escapeHtml(t('char.order'))}: ${escapeHtml((ctx.recruitedFollowerOrders.get(compProf.name) ?? 'follow').toUpperCase())}</div>
              </div>
              <div>
                <div>${escapeHtml(t('char.race'))}: ${escapeHtml(compProf.race)}</div>
                <div>${escapeHtml(t('char.gender'))}: ${escapeHtml(compProf.gender)}</div>
                <div>${escapeHtml(t('char.age'))}: ${compProf.age}</div>
              </div>
            </div>
          </div>
        </div>`
      setOverlayHtml(idHost, compHtml, () => {
        idHost.querySelector<HTMLButtonElement>('[data-comp-gambit]')?.addEventListener('click', e => {
          e.stopPropagation()
          ctx.cycleCompanionGambitPreset?.(compProf.name)
        })
      })
    } else {
      const liveCp = ctx.latestCharacter?.supported ? ctx.latestCharacter.unspentPoints : 0
      const cp = snap?.actor.unspentPoints ?? liveCp
      const lv = snap?.actor.level ?? 1
      const xp = snap?.actor.experiencePoints ?? 0
      const nextThreshold = resolveRetailXpThreshold(lv + 1) ?? arcanumXpProgress(xp, lv).nextThreshold
      const xpNext = Math.max(0, nextThreshold - xp)
      const portUrl = ctx.getPortraitAssetUrl(false)
      const heroNameBmp = renderBitmapTextHtml(mgr, 'morph15font', ctx.heroIdentity.name, { color: '#f4d258' })
      const schemes = ArcanumHudController.catalogs.autoLevelSchemes
      const curScheme = schemes.find(s => s.id === ctx.state.selectedSchemeId) ?? schemes[0]
      const idHtml = `
        <div class="oa-char-id-plaque oa-char-id-plaque--authentic" data-hero-name="${escapeHtml(ctx.heroIdentity.name)}" data-hero-race="${escapeHtml(ctx.heroIdentity.race)}" data-hero-gender="${escapeHtml(ctx.heroIdentity.gender)}" data-hero-age="${ctx.heroIdentity.age}" data-hero-portrait="${escapeHtml(ctx.selectedPortraitBase)}" data-auto-scheme="${escapeHtml(curScheme?.id ?? 'melee-dodge')}">
          <button type="button" class="oa-char-nameplate-port" data-char-port="1" title="Click to cycle character portrait">
            ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="" />` : ''}
          </button>
          <div class="oa-char-nameplate-meta">
            <div class="oa-char-nameplate-title" style="flex-wrap:wrap;max-width:272px;row-gap:1px">
              <span>${heroNameBmp}</span>
              <span class="oa-char-autoscheme-bar">
                <button type="button" class="oa-char-scheme-cycle" data-cycle-scheme="1" title="Cycle Auto-Level Scheme (${escapeHtml(curScheme?.name ?? 'Melee & Dodge')})">⚙ ${escapeHtml(curScheme?.name.split(' ')[0] ?? 'Melee')}</button>
                <button type="button" class="oa-char-scheme-apply${cp > 0 ? ' is-ready' : ''}" data-apply-scheme="1" title="Auto-spend ${cp} Character Points using ${escapeHtml(curScheme?.name ?? 'Scheme')}">Auto</button>
                ${
                  ctx.enhancedRulesEnabled && ctx.requestHeroRespec
                    ? `<button type="button" class="oa-char-scheme-cycle" data-hero-respec="1" title="Gypsy / University Respec — refund all Character Points (Enhanced Rules)">↺ Respec</button>`
                    : ''
                }
              </span>
            </div>
            <div class="oa-char-nameplate-cols">
              <div>
                <div>${escapeHtml(t('char.level'))}: ${lv}</div>
                <div>${escapeHtml(t('char.points'))}: <strong class="oa-char-cp-val">${cp}</strong></div>
                <div>${escapeHtml(t('char.xpNext'))}: ${xpNext}</div>
              </div>
              <div>
                <div>${escapeHtml(t('char.race'))}: ${escapeHtml(ctx.heroIdentity.race)}</div>
                <div>${escapeHtml(t('char.gender'))}: ${escapeHtml(ctx.heroIdentity.gender)}</div>
                <div>${escapeHtml(t('char.age'))}: ${ctx.heroIdentity.age}</div>
              </div>
            </div>
          </div>
        </div>`
      setOverlayHtml(idHost, idHtml, () => {
        idHost.querySelector<HTMLButtonElement>('[data-char-port]')?.addEventListener('click', e => {
          e.stopPropagation()
          const choices = ['hum1', 'hum2', 'hum3', 'hum4', 'elf1', 'dwm1', 'gnm1', 'ham1', 'hom1']
          const next = choices[(choices.indexOf(ctx.selectedPortraitBase) + 1) % choices.length]!
          ctx.state.portraitOverride = next
          ctx.scheduleSync(0)
        })
        idHost.querySelector<HTMLButtonElement>('[data-cycle-scheme]')?.addEventListener('click', e => {
          e.stopPropagation()
          const list = ArcanumHudController.catalogs.autoLevelSchemes
          const idx = Math.max(
            0,
            list.findIndex(s => s.id === ctx.state.selectedSchemeId),
          )
          ctx.state.selectedSchemeId = list[(idx + 1) % list.length]!.id
          ctx.scheduleSync(0)
        })
        idHost.querySelector<HTMLButtonElement>('[data-apply-scheme]')?.addEventListener('click', e => {
          e.stopPropagation()
          void ctx.applyHeroAutoLevelScheme(ctx.state.selectedSchemeId)
        })
        idHost.querySelector<HTMLButtonElement>('[data-hero-respec]')?.addEventListener('click', e => {
          e.stopPropagation()
          void ctx.requestHeroRespec?.()
        })
      })
    }
  }

  // 21-frame radial moral alignment dial around brass hub `(57, 183)` + numeric alignment (-100 Evil .. +100 Good),
  // separate from right-hand Magick/Tech Aptitude needle (`left: 775`, `top: 88..352`)
  const effAlignment = compProf ? 0 : Math.max(-100, Math.min(100, Math.round(ctx.pcAlignment ?? 0)))
  const alignFrame = Math.min(20, Math.max(0, Math.round(((effAlignment + 100) / 200) * 20)))
  const alignWidget = mgr.findWidget('characterEditor.alignIndicator')
  if (alignWidget) {
    alignWidget.changeFrame(alignFrame)
    const fr = alignWidget.sprite?.getFrame(alignFrame)
    if (fr) {
      const theta = Math.PI * (1 - alignFrame / 20)
      const ax = 57 + Math.round(10 * Math.cos(theta))
      const ay = 183 - Math.round(10 * Math.sin(theta))
      const left = alignFrame === 10 ? 54 : alignFrame < 10 ? ax - fr.width : ax
      const top = alignFrame === 10 ? 145 : Math.min(179, ay - fr.height + 2)
      alignWidget.setPosition(left, top)
    }
  }
  mgr.findWidget('characterEditor.alignmentValue')?.setValue(String(effAlignment))
  mgr.findWidget('characterEditor.magicApt')?.setValue(String(Math.max(0, effAptitude)))
  mgr.findWidget('characterEditor.techApt')?.setValue(String(Math.max(0, -effAptitude)))
  const needleEl = mgr.findWidget('characterEditor.aptNeedle')?.element
  if (needleEl instanceof HTMLElement) {
    // +100 Magick -> top 88px, 0 Neutral -> 220px, -100 Tech -> 352px (flush right at 775px)
    const needleTop = Math.round(220 - (effAptitude / 100) * 132)
    needleEl.style.left = '775px'
    needleEl.style.top = `${needleTop}px`
  }

  // 8 Primary Attributes + HP & Fatigue Spinners
  const statMap: readonly [string, string, number][] = [
    ['strengthSpinner', 'strength', attrs.strength ?? 8],
    ['constitutionSpinner', 'constitution', attrs.constitution ?? 8],
    ['dexteritySpinner', 'dexterity', attrs.dexterity ?? 8],
    ['beautySpinner', 'beauty', attrs.beauty ?? 8],
    ['intelligenceSpinner', 'intelligence', attrs.intelligence ?? 8],
    ['willpowerSpinner', 'willpower', attrs.willpower ?? 8],
    ['perceptionSpinner', 'perception', attrs.perception ?? 8],
    ['characterSpinner', 'charisma', attrs.charisma ?? 8],
  ]
  const liveAttrs = ctx.latestCharacter?.supported ? ctx.latestCharacter.attributes : []
  const heroSelected = snap?.actor.heroSelected === true
  const hasAutoScheme = Boolean(snap?.actor.autoLevelSchemeId && snap.actor.autoLevelSchemeId !== 'none')
  const injuryStatPenalty = (statId: string): number => {
    if (compProf) return 0
    return ctx.activeInjuries.filter(inj => inj.statId === statId).reduce((s, inj) => s + inj.penaltyAmount, 0)
  }
  for (const [widgetKey, attrId, fallbackVal] of statMap) {
    const liveAttr = compProf || heroSelected || hasAutoScheme ? undefined : liveAttrs.find(a => a.id === attrId)
    const rawVal = liveAttr ? Math.max(liveAttr.value, fallbackVal) : fallbackVal
    const effVal = Math.max(1, rawVal - injuryStatPenalty(attrId))
    mgr.findWidget(`characterEditor.${widgetKey}`)?.setValue(effVal)
  }
  if (compProf) {
    const compHp = 18 + compProf.attributes.strength + compProf.attributes.constitution * 2 + effLevel * 2
    const compFt = 18 + compProf.attributes.constitution + compProf.attributes.willpower * 2 + effLevel * 2
    mgr.findWidget('characterEditor.healthSpinner')?.setValue(compHp)
    mgr.findWidget('characterEditor.fatigueSpinner')?.setValue(compFt)
  } else {
    mgr.findWidget('characterEditor.healthSpinner')?.setValue(vm.healthVial.max)
    mgr.findWidget('characterEditor.fatigueSpinner')?.setValue(vm.fatigueVial.max)
  }

  // Bottom-Left Authentic 3-Column Derived Stats & Resistance Plaque (`[32, 274]`, 452x104, matching parity-char-open.png)
  const derivedHost = ensureOverlayHost(charEd, 'derived-plaque', { left: 32, top: 274, width: 452, height: 104 })
  if (derivedHost) {
    const effStat = (key: string): number =>
      Math.max(1, Math.min(30, Math.trunc((attrs[key] ?? 8) - injuryStatPenalty(key))))
    const st = effStat('strength')
    const dx = effStat('dexterity')
    const cn = effStat('constitution')
    const be = effStat('beauty')
    const intel = effStat('intelligence')
    const wp = effStat('willpower')
    const pe = effStat('perception')
    const ch = effStat('charisma')
    const derived = deriveCreatedStats(
      {
        strength: st,
        constitution: cn,
        dexterity: dx,
        beauty: be,
        intelligence: intel,
        willpower: wp,
        perception: pe,
        charisma: ch,
      },
      Math.max(1, Math.min(50, Math.trunc(effLevel || 1))),
    )
    const equippedMap = new Map<EquipmentSlot, ItemRow>()
    if (compGear) {
      for (const [slot, item] of compGear.equipped.entries()) equippedMap.set(slot, item)
    } else {
      if (ctx.localEquippedSlots) {
        for (const [slot, item] of ctx.localEquippedSlots.entries()) equippedMap.set(slot, item)
      }
      for (const it of ctx.getUnifiedInventoryItems?.() ?? []) {
        if (it.equippedSlot) equippedMap.set(it.equippedSlot, it)
      }
    }
    let gearAc = 0
    let gearDr = 0
    let gearFire = 0
    let gearElec = 0
    let gearPoison = 0
    let gearMagic = 0
    for (const eq of equippedMap.values()) {
      const oamod = ctx.resolveItemCombatStats?.(eq, effAptitude) ?? null
      if (oamod) {
        gearAc += oamod.acAdj ?? 0
        gearDr += oamod.resistanceAdj.normal
        gearFire += oamod.resistanceAdj.fire
        gearElec += oamod.resistanceAdj.electrical
        gearPoison += oamod.resistanceAdj.poison
        gearMagic += oamod.resistanceAdj.magic
      } else if (compGear) {
        gearAc += 4
        gearDr += 6
      }
    }
    const carryCap = derived.carryWeight
    const dmgBonus = derived.damageBonus + (compName ? ctx.computeCompanionWeaponBonus(compName).bonus : 0)
    const acAdj = Math.min(95, derived.armorClassAdjustment + gearAc + fxMods.acBonus)
    let encSpeedPenalty = 0
    if (!compProf && ctx.computeEncumbranceStatus) {
      const unified = ctx.getUnifiedInventoryItems?.() ?? []
      const carry = ctx.latestInventory?.carrying
      const rawWeight =
        carry && carry.supported && carry.weight > 0
          ? Math.round(carry.weight)
          : Math.round(
              unified.reduce(
                (sum, it) => sum + (ctx.resolveItemWeight?.(it) ?? 10) * Math.max(1, it.quantity ?? 1),
                0,
              ),
            )
      const totalStone = rawWeight + (ctx.extraCarriedStone ?? 0)
      encSpeedPenalty = ctx.computeEncumbranceStatus(totalStone, Math.max(300, carryCap)).speedPenalty
    }
    const tonicSpd = compProf ? 0 : (ctx.activeTonicBuffs ?? []).reduce((s, b) => s + b.speedBonus, 0)
    const bootsSpd = [...equippedMap.values()].some(it => /boots of speed/i.test(it.label)) ? 5 : 0
    const spd = Math.max(1, derived.speed - injuryStatPenalty('speed') - encSpeedPenalty + fxMods.speedBonus + tonicSpd + bootsSpd)
    const healRate = derived.healRate
    const poisRec = derived.poisonRecovery
    const reactMod = derived.reactionModifier
    const persuasionTrain = compProf ? 'none' : ctx.getEffectiveSkillState('persuasion').training
    const persuasionFollowerBonus = persuasionTrain === 'expert' || persuasionTrain === 'master' ? 1 : 0
    const maxFol = derived.maxFollowers + persuasionFollowerBonus
    const hasVelorien =
      !compProf &&
      (ctx.completedPaganAltars.has('velorien') || (snap?.actor.blessings ?? []).some(b => b.includes('Velorien')))
    const raceLower = (compProf ? compProf.race : ctx.heroIdentity.race).toLowerCase()
    const racialDr = raceLower.includes('half-ogre') || raceLower.includes('half ogre') ? 10 : 0
    const racialPoison = raceLower.includes('half-orc') || raceLower.includes('half orc') ? 10 : 0
    const racialTechMr = raceLower.includes('dwarf') ? 8 : 0
    // In Arcanum 1.0.7.4, Technological Aptitude (-effAptitude) grants passive Magick Resistance (+1% MR per 2 TA);
    // Magickal Aptitude (+effAptitude) does NOT grant MR.
    const techAptMr = effAptitude < 0 ? Math.abs(Math.round(effAptitude / 2)) : 0
    const clampRes = (v: number): number => Math.max(-100, Math.min(95, Math.round(v)))
    const dmgRes = clampRes(racialDr + gearDr + fxMods.drBonus + (hasVelorien ? 30 : 0))
    const mr = clampRes(Math.max(techAptMr, racialTechMr) + gearMagic + fxMods.mrBonus + (hasVelorien ? 30 : 0))
    const fireRes = clampRes(gearFire)
    const poisonRes = clampRes(Math.max(0, 5 * (cn - 4)) + racialPoison + gearPoison)
    const elecRes = clampRes(gearElec)
    const derivedHdr = renderBitmapTextHtml(mgr, 'morph15font', t('char.derivedStats'), {
      color: '#ffffff',
      align: 'center',
    })
    const resistHdr = renderBitmapTextHtml(mgr, 'morph15font', t('char.resistance'), {
      color: '#ffffff',
      align: 'center',
    })
    derivedHost.innerHTML = `
      <div class="oa-char-derived-3col">
        <div class="oa-char-derived-left">
          <div class="oa-char-derived-hdr">${derivedHdr}</div>
          <div class="oa-char-derived-pair">
            <div class="oa-char-derived-col">
              <div>${escapeHtml(t('char.carryWeight'))}: ${carryCap}</div>
              <div>${escapeHtml(t('char.damageBonus'))}: ${dmgBonus}</div>
              <div>${escapeHtml(t('char.acAdjustment'))}: ${acAdj}</div>
              <div>${escapeHtml(t('char.speed'))}: ${spd}</div>
            </div>
            <div class="oa-char-derived-col">
              <div>${escapeHtml(t('char.healRate'))}: ${healRate}</div>
              <div>${escapeHtml(t('char.poisonRecovery'))}: ${poisRec}</div>
              <div>${escapeHtml(t('char.reactionModifier'))}: ${reactMod}</div>
              <div class="oa-char-scheme-line" title="${compProf ? escapeHtml(compProf.schemeTitle) : ''}">${compProf ? `${escapeHtml(t('char.scheme'))}: ${escapeHtml(compProf.schemeTitle)}` : `${escapeHtml(t('char.maxFollowers'))}: ${maxFol}`}</div>
            </div>
          </div>
        </div>
        <div class="oa-char-derived-right">
          <div class="oa-char-derived-hdr">${resistHdr}</div>
          <div class="oa-char-derived-col">
            <div>${escapeHtml(t('char.res.damage'))}: ${dmgRes}</div>
            <div>${escapeHtml(t('char.res.magick'))}: ${mr}</div>
            <div>${escapeHtml(t('char.res.fire'))}: ${fireRes}</div>
            <div>${escapeHtml(t('char.res.poison'))}: ${poisonRes}</div>
            <div>${escapeHtml(t('char.res.electrical'))}: ${elecRes}</div>
          </div>
        </div>
      </div>`
  }

  // Active Right-Hand Tab (`skillsTab` | `disciplinesTab` | `spellsTab` | `schemeTab`) + sub-category active buttons
  for (const tabId of ['skillsTab', 'disciplinesTab', 'spellsTab', 'schemeTab'] as const) {
    const tabGroup = mgr.findWidget(`characterEditor.${tabId}`) ?? mgr.findWidget(tabId)
    if (tabGroup) {
      if ((ctx.selectedCharMainTab as string) === tabId) tabGroup.show()
      else tabGroup.hide()
    }
  }
  ;(mgr.findWidget('characterEditor.skillsTabBtn') as GuiButton | undefined)?.setActiveState(
    ctx.selectedCharMainTab === 'skillsTab',
  )
  ;(mgr.findWidget('characterEditor.disciplinesTabBtn') as GuiButton | undefined)?.setActiveState(
    ctx.selectedCharMainTab === 'disciplinesTab',
  )
  ;(mgr.findWidget('characterEditor.spellsTabBtn') as GuiButton | undefined)?.setActiveState(
    ctx.selectedCharMainTab === 'spellsTab',
  )
  ;(mgr.findWidget('characterEditor.schemaSkillsTabBtn') as GuiButton | undefined)?.setActiveState(
    (ctx.selectedCharMainTab as string) === 'schemeTab',
  )

  const skillCatOrder = ['combat', 'thieving', 'social', 'tech'] as const
  skillCatOrder.forEach((catId, idx) => {
    ;(mgr.findWidget(`skillCatBtn${idx}`) as GuiButton | undefined)?.setActiveState(
      ctx.selectedSkillCategory === catId,
    )
  })
  const discUiOrder = [
    'herbology',
    'electric',
    'gun-smithy',
    'smithy',
    'chemistry',
    'explosives',
    'mechanical',
    'therapeutics',
  ] as const
  discUiOrder.forEach((dId, idx) => {
    ;(mgr.findWidget(`discSwitch${idx}`) as GuiButton | undefined)?.setActiveState(ctx.selectedDiscipline === dId)
  })
  for (const [colWidgetName, colId] of Object.entries(COLLEGE_ID_MAP)) {
    ;(mgr.findWidget(`${colWidgetName}Switch`) as GuiButton | undefined)?.setActiveState(
      ctx.selectedCollege === colId,
    )
  }

  // Populate the 4 `GuiPropertyGauge` bars on `skillsTab` from effective skill state + live CharacterSkillsView
  const catDefs = SKILL_CATEGORIES[ctx.selectedSkillCategory] ?? SKILL_CATEGORIES.combat!
  const liveSkillRows =
    !compProf && !heroSelected && ctx.latestCharacter?.supported ? (ctx.latestCharacter.skills?.rows ?? []) : []
  for (let i = 0; i < 4; i++) {
    const def = catDefs[i]
    const gauge = mgr.findWidget(`skillTabGauge${i}`) as GuiPropertyGauge | undefined
    if (!gauge || !def) continue
    if (compProf) {
      const cSk = compProf.skills[def.id] ?? { ranks: 0, training: 'none' as const }
      const train = cSk.training
      const trainLabel = train !== 'none' ? (resolveRetailSkillLevelLabel(train) ?? train) : null
      gauge.setTitle(`${def.title}${trainLabel ? ` (${trainLabel[0]!.toUpperCase()})` : ''}`)
      gauge.setSkillId(def.id)
      gauge.setValue(Math.min(100, cSk.ranks * 20))
      const skDesc = resolveRetailSkillDescription(def.title) ?? resolveRetailSkillDescription(def.id)
      if (gauge.element instanceof HTMLElement && skDesc) {
        gauge.element.title = `${def.title}${trainLabel ? ` (${trainLabel})` : ''}: ${skDesc}`
      }
    } else {
      const liveRow = liveSkillRows.find(r => r.id === def.id)
      const effSkill = ctx.getEffectiveSkillState(def.id)
      const train = effSkill.training
      const trainLabel = train !== 'none' ? (resolveRetailSkillLevelLabel(train) ?? train) : null
      const betaFillPct = Math.min(100, effSkill.ranks * 20)
      const fillPct = liveRow
        ? Math.max(betaFillPct, Math.min(100, Math.max(0, Math.round((liveRow.value / liveRow.maximum) * 100))))
        : betaFillPct
      gauge.setTitle(`${def.title}${trainLabel ? ` (${trainLabel[0]!.toUpperCase()})` : ''}`)
      gauge.setSkillId(def.id)
      gauge.setValue(fillPct)
      const skDesc = resolveRetailSkillDescription(def.title) ?? resolveRetailSkillDescription(def.id)
      if (gauge.element instanceof HTMLElement && skDesc) {
        gauge.element.title = `${def.title}${trainLabel ? ` (${trainLabel})` : ''}: ${skDesc}`
      }
    }
  }

  // Populate Right Overlay for `disciplinesTab` (CharSkillTech) OR `spellsTab` (CharSpells)
  const rightOverlay = ensureOverlayHost(charEd, 'char-right-overlay', {
    left: 511,
    top: 128,
    width: 220,
    height: 252,
  })
  if (!rightOverlay) return

  const addPlusUrl = mgr.getSprite('spelltechadd')?.url ?? null

  if (ctx.selectedCharMainTab === 'spellsTab') {
    charEd.element?.setAttribute('data-arcanum-window', 'spells')
    // Exact CharSpells 5 stone icon sockets on CharMaint (y_modal = 41): left = 521, top = 145 + [0, 48, 95, 143, 190]
    rightOverlay.style.left = '521px'
    rightOverlay.style.top = '145px'
    rightOverlay.style.width = '207px'
    rightOverlay.style.height = '230px'
    rightOverlay.style.display = 'block'
    const spells = ArcanumHudController.catalogs.spells.filter(s => s.college === ctx.selectedCollege)
    const known = new Set(compProf ? compProf.knownSpellNames : (snap?.actor.knownSpells ?? []))
    const collegeInfo = resolveRetailCollegeInfo(ctx.selectedCollege)
    const allFiveKnown = spells.length >= 5 && spells.slice(0, 5).every(sp => isSpellKnownInSet(known, sp))
    const firstUnknownIdx = spells.findIndex(sp => !isSpellKnownInSet(known, sp))
    const minLevels = [1, 1, 5, 10, 15] as const
    const slotTops = [0, 48, 95, 143, 190] as const
    const archiveSpells = getLoadedArchiveLoreSync().spells
    rightOverlay.innerHTML = `
      <div class="oa-char-spells-tree oa-char-spells-tree--exact" title="${escapeHtml(allFiveKnown && collegeInfo?.mastery ? collegeInfo.mastery : collegeInfo?.description ?? '')}">
        ${spells
          .slice(0, 5)
          .map((sp, idx) => {
            const isKnown = isSpellKnownInSet(known, sp)
            const isNext = !compProf && !isKnown && (idx === firstUnknownIdx || (firstUnknownIdx === -1 && idx === 0))
            const minLv = minLevels[idx] ?? 15
            const rowTop = slotTops[idx] ?? idx * 48
            const retailSpellName = archiveSpells[String(sp.spellId)]?.name ?? sp.name
            const spellIconUrl = ctx.resolveSpellIconUrl(sp.college, idx + 1)
            const slotBgUrl = isNext ? addPlusUrl : spellIconUrl
            const titleColor = isKnown ? '#ffffff' : isNext ? '#f4d258' : '#8a8680'
            const titleBmp = renderBitmapTextHtml(mgr, 'morph15font', retailSpellName, { color: titleColor })
            const archiveDesc = resolveRetailSpellDescription(retailSpellName) ?? resolveRetailSpellDescription(sp.spellId) ?? ''
            const effFatigue = allFiveKnown ? Math.max(1, Math.floor(sp.fatigueCost / 2)) : sp.fatigueCost
            const tooltip = `${retailSpellName} (${effFatigue} FT${allFiveKnown ? ' — Mastered 50%' : ''})${archiveDesc ? ` — ${archiveDesc}` : ''}${compProf ? '' : ` — Click to ${isKnown ? 'Cast' : 'Learn'}`}`
            return `<div class="oa-spell-row oa-char-spell-tree-row${isKnown ? ' is-known' : isNext ? ' is-next' : ' is-locked'}" style="position:absolute;left:0;top:${rowTop}px;width:207px;height:32px">
            <button type="button" class="oa-char-tree-icon-btn" ${compProf ? '' : `data-spell-act="${sp.spellId}" data-spell-known="${isKnown ? '1' : '0'}"`} style="${slotBgUrl ? `background-image:url('${escapeHtml(slotBgUrl)}')` : ''}" title="${escapeHtml(tooltip)}"></button>
            <button type="button" class="oa-char-tree-text-btn" ${compProf ? '' : `data-spell-act="${sp.spellId}" data-spell-known="${isKnown ? '1' : '0'}"`}>
              <span class="oa-char-tree-title">${titleBmp}</span>
              <span class="oa-char-tree-sub">Minimum Level: ${minLv}</span>
            </button>
            ${compProf ? '' : `<button type="button" class="oa-char-tree-bind" data-action="arcanum-bind-spell" data-bind-id="${sp.spellId}" data-bind-name="${escapeHtml(retailSpellName)}" title="Bind ${escapeHtml(retailSpellName)} to Quickslot">+</button>`}
          </div>`
          })
          .join('')}
      </div>`
    rightOverlay.querySelectorAll<HTMLButtonElement>('[data-spell-act]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = Number(btn.getAttribute('data-spell-act'))
        const isKnown = btn.getAttribute('data-spell-known') === '1'
        void (isKnown ? ctx.castSpellOnWorldTarget(id) : ctx.learnSpell(id))
      }
    })
    rightOverlay.querySelectorAll<HTMLButtonElement>('[data-action="arcanum-bind-spell"]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = btn.getAttribute('data-bind-id') ?? '0'
        const name = btn.getAttribute('data-bind-name') ?? 'Spell'
        ctx.bindEntryToQuickslot('spell', id, name)
      }
    })
  } else if (ctx.selectedCharMainTab === 'disciplinesTab') {
    charEd.element?.setAttribute('data-arcanum-window', 'character')
    rightOverlay.style.left = '511px'
    rightOverlay.style.top = '127px'
    rightOverlay.style.width = '218px'
    rightOverlay.style.height = '254px'
    rightOverlay.style.display = 'block'
    const learnedDegrees = compProf
      ? (compProf.disciplines[ctx.selectedDiscipline] ?? 0)
      : (snap?.actor.disciplines[ctx.selectedDiscipline] ?? 0)
    const discSchems = ArcanumHudController.catalogs.schematics.filter(
      s => s.primaryDiscipline === ctx.selectedDiscipline && s.source === 'learned',
    )
    const fallbackDegreeTitles = [
      'Layman',
      'Novice',
      'Assistant',
      'Associate',
      'Apprentice',
      'Journeyman',
      'Master',
      'Doctorate',
    ] as const
    const degreeTitle =
      resolveRetailDisciplineRankTitle(learnedDegrees) ??
      fallbackDegreeTitles[Math.min(fallbackDegreeTitles.length - 1, learnedDegrees)] ??
      'Layman'
    const discArchive = getLoadedArchiveLoreSync().disciplines[ctx.selectedDiscipline.toLowerCase()]
    const discPretty = discArchive?.name ?? ctx.selectedDiscipline.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())
    const discDesc = discArchive?.description ?? ''
    const heroInt = attrs.intelligence ?? 8
    const invItems = compGear
      ? [...compGear.equipped.values(), ...compGear.pack]
      : (ctx.getUnifiedInventoryItems?.() ?? snap?.actor.inventory ?? [])
    const manualBonus = computeDisciplineManualBonus(invItems, ctx.selectedDiscipline, heroInt)
    const techAptBonus = Math.max(0, -effAptitude)
    const expertise = Math.min(100, learnedDegrees * 14 + manualBonus + (learnedDegrees > 0 || manualBonus > 0 ? techAptBonus : 0))
    const fallbackList =
      (ctx.archiveSchematics?.degreePartsByDiscipline[ctx.selectedDiscipline] ?? FALLBACK_DEGREE_PARTS[ctx.selectedDiscipline] ?? FALLBACK_DEGREE_PARTS.herbology!)
    const humanPart = (raw: string, fallback: string): string => {
      const leaf = raw.includes(':') ? raw.slice(raw.lastIndexOf(':') + 1) : raw
      if (/^\d+$/.test(leaf)) return fallback
      return leaf.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
    }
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
    const techIconUrl = mgr.getSprite(discTabSprites[ctx.selectedDiscipline] ?? 'AnatomicalTab')?.url ?? null
    rightOverlay.innerHTML = `
      <div class="oa-char-tech-tree" title="${escapeHtml(discDesc)}">
        <div class="oa-char-tech-hdr">
          <span class="oa-char-tech-hdr-icon" style="${techIconUrl ? `background-image:url('${escapeHtml(techIconUrl)}')` : ''}"></span>
          <span class="oa-char-tech-hdr-title">${escapeHtml(discPretty)} ${degreeTitle}</span>
          <span class="oa-char-tech-hdr-score">${expertise}</span>
        </div>
        <div class="oa-char-tech-rows">
          ${discSchems
            .slice(0, 7)
            .map((sc, idx) => {
              const unlocked = idx < learnedDegrees
              const canLearnNext = !compProf && idx === learnedDegrees
              const [fbA, fbB] = fallbackList[idx] ?? ['Component A', 'Component B']
              const partA = humanPart(sc.ingredientA, fbA)
              const partB = humanPart(sc.ingredientB, fbB)
              return `<div class="oa-char-tech-row${unlocked ? ' is-known' : canLearnNext ? ' is-next' : ' is-locked'}">
              <button type="button" class="oa-char-tech-box" ${canLearnNext ? 'data-learn-disc="1"' : ''} style="${canLearnNext && addPlusUrl ? `background-image:url('${escapeHtml(addPlusUrl)}')` : ''}" title="${escapeHtml(sc.name)} (Req. IN ${DEGREE_INT_REQUIREMENTS[idx] ?? 19})">${unlocked ? '✓' : ''}</button>
              <div class="oa-char-tech-meta">
                <div class="oa-char-tech-name">${escapeHtml(sc.name)}</div>
                <div class="oa-char-tech-parts">[${escapeHtml(partA)}]+[${escapeHtml(partB)}]</div>
              </div>
            </div>`
            })
            .join('')}
        </div>
      </div>`
    rightOverlay.querySelector<HTMLButtonElement>('[data-learn-disc]')?.addEventListener('click', e => {
      e.stopPropagation()
      void ctx.learnTechDiscipline(ctx.selectedDiscipline)
    })
  } else if ((ctx.selectedCharMainTab as string) === 'schemeTab') {
    charEd.element?.setAttribute('data-arcanum-window', 'character')
    rightOverlay.style.left = '516px'
    rightOverlay.style.top = '78px'
    rightOverlay.style.width = '209px'
    rightOverlay.style.height = '296px'
    rightOverlay.style.display = 'block'
    const schemes = ArcanumHudController.catalogs.autoLevelSchemes
    const liveCp = ctx.latestCharacter?.supported ? ctx.latestCharacter.unspentPoints : 0
    const cp = snap?.actor.unspentPoints ?? liveCp
    rightOverlay.innerHTML = `
      <div class="oa-char-scheme-panel">
        <div class="oa-char-scheme-panel-hdr">${renderBitmapTextHtml(mgr, 'morph15font', t('char.scheme'), { color: '#ffffff', align: 'center' })}</div>
        <div class="oa-char-scheme-panel-list">
          ${schemes
            .map(s => {
              const active = s.id === ctx.state.selectedSchemeId
              return `<button type="button" class="oa-char-scheme-row${active ? ' is-selected' : ''}" data-pick-scheme="${escapeHtml(s.id)}">${escapeHtml(s.name)}</button>`
            })
            .join('')}
        </div>
      </div>`
    rightOverlay.querySelectorAll<HTMLButtonElement>('[data-pick-scheme]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = btn.getAttribute('data-pick-scheme')
        if (!id) return
        ctx.state.selectedSchemeId = id
        if (cp > 0 && !compProf) {
          void ctx.applyHeroAutoLevelScheme(id)
        } else {
          ctx.scheduleSync(0)
        }
      }
    })
  } else {
    charEd.element?.setAttribute('data-arcanum-window', 'character')
    rightOverlay.style.display = 'none'
    rightOverlay.innerHTML = ''
  }
}

