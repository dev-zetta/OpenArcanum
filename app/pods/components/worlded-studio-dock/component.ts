// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import { scheduleOnce } from '@ember/runloop'
import {
  AI_PACKET_FIELD_GROUPS,
  BUILTIN_AI_PACKET_PRESETS,
  SPARSE_OVERRIDE_DOMAINS,
  analyzeDialogueGraph,
  applySparseOverridePatch,
  buildSafeViewBoxCss,
  buildSparseOverridePath,
  computeSparseOverridePatch,
  createBlankDialogueDocument,
  createStarterTypeScriptScript,
  explainNpcAiDecision,
  getActiveModdableRules,
  isNpcDialogueLine,
  normalizeModdableQuestRecord,
  normalizeOverlandEncounter,
  normalizeOverlandLocation,
  normalizeRandomQuestTemplate,
  parseArcanumDialogueDocument,
  previewDialogueNode,
  rollProceduralQuestFromTemplate,
  simulateOverlandEncounterDistribution,
  type ActiveModDescriptor,
  type AiPacketFieldKey,
  type ArcanumAiPacketRecord,
  type ArcanumDialogueDocument,
  type ArcanumDialogueRecord,
  type DialogueValidationIssue,
  type EditorController,
  type EditorDockId,
  type EditorStateSnapshot,
  type ModdableOverlandEncounterRecord,
  type ModdableOverlandLocation,
  type ModdableQuestRecord,
  type ModdableTravelTerrain,
  type NpcAiDecisionExplanation,
  type OverlandEncounterCategory,
  type OverlandEncounterLootEntry,
  type OverlandEncounterSimulationSummary,
  type OverlandEncounterSquadMember,
  type RandomQuestArchetype,
  type RandomQuestTargetOption,
  type RandomQuestTemplateRecord,
  type RolledProceduralQuest,
  type SparseOverrideDomain,
  type StudioQuestStateTransitionReport,
  type StudioScriptDiagnostic,
} from '@openarcanum/agate/browser'
import { mountScriptCodeMirror, type ScriptCodeMirrorHandle } from '../../../lib/world-editor/script-codemirror'
import template from './layout.hbs'

interface DbItemRow {
  readonly key: string
  readonly label: string
  readonly basePath: string
  readonly thumbnailUrl?: string
  readonly thumbStyle?: string
}

class WorldedStudioDockComponent extends Component {
  tagName = 'div'
  classNames = ['oa-we-studio-dock-wrap']

  declare controller: EditorController
  declare activeDock: EditorDockId
  declare snapshot?: EditorStateSnapshot | null
  declare requestedScriptId?: string | null
  declare requestedDialogueId?: string | null
  declare requestedAiPacketId?: number | null
  declare requestedDbDomain?: string | null
  declare requestedDbKey?: string | null

  dockNotice = ''

  // 1. Database & Moddable Rules Studio state
  dbGroup: 'prototypes' | 'characters' | 'magic-combat' | 'world-travel' = 'prototypes'
  dbDomain: SparseOverrideDomain = 'prototypes'
  dbProtoSubType = 'Weapon'
  dbSearch = ''
  dbItems: readonly DbItemRow[] = []
  selectedDbKey = ''
  selectedDbBaseDoc: Record<string, unknown> | null = null
  dbEditorText = '{\n}\n'
  dbPatchPreview = ''
  cloneNewProtoId = '95001'
  newRuleRecordKey = 'custom-rule-01'

  // 2. TypeScript Script Studio state
  scriptSearch = ''
  scriptList: ReadonlyArray<{ readonly id: string; readonly path: string }> = []
  activeScriptId = '90001_custom'
  scriptSource = createStarterTypeScriptScript('90001_custom')
  scriptDiagnostics: readonly StudioScriptDiagnostic[] = []
  scriptEntryPoints: readonly number[] = []
  newScriptId = '90002_trigger'

  // 3. Dialogue & Quest Studio state
  dialogueSubTab: 'dialogue' | 'quests' = 'dialogue'
  dialogueFiles: readonly string[] = []
  activeDialogueFile = '01001praetorbadexit.json'
  dialogueDoc: ArcanumDialogueDocument = createBlankDialogueDocument(9100, 'Shrouded Hills Mystic')
  simNodeId = 1
  simFemale = false
  simDumb = false
  newDialogueId = '9101'
  newDialogueNpc = 'Steamwright'
  questIdInput = '901'
  questTitleInput = 'The Clockwork Vault'
  questDescInput = 'Investigate the sealed steamworks vault beneath Tarant.'

  // 4. Custom Asset Importer state
  assetTab: 'sprite' | 'portrait' | 'audio' = 'sprite'
  spriteCategory: 'tile' | 'roof' | 'scenery' | 'critter' | 'item' | 'light' = 'scenery'
  spriteName = 'custom_steam_pillar'
  spriteDirection = 'North'
  spriteCenterX = '32'
  spriteCenterY = '48'
  spriteDeltaX = '0'
  spriteDeltaY = '0'
  spriteFrameCount = '1'
  spriteFrameRate = '10'
  pendingPngBytes: Uint8Array | null = null
  pendingPngFileName = ''
  portraitIdInput = 'custom_hero_01'
  soundIdInput = 'custom_steam_whistle'
  soundFormat: 'ogg' | 'wav' = 'ogg'
  soundCategory: 'sfx' | 'ambient' | 'music' | 'voice' = 'sfx'
  soundVolume = '85'
  pendingAudioBytes: Uint8Array | null = null
  pendingAudioFileName = ''
  spritePreviewDimensions = ''
  isAudioPreviewPlaying = false
  #isDraggingPivot = false
  #previewImg: HTMLImageElement | null = null
  #previewImgUrl: string | null = null
  #audioPreviewEl: HTMLAudioElement | null = null
  #audioPreviewUrl: string | null = null
  #audioSynthCtx: AudioContext | null = null
  #audioSynthOsc: OscillatorNode | null = null
  #pngLoadSeq = 0
  #dbLoadSeq = 0

  // 5. Git History Dock state
  gitBranch: string | null = 'main'
  gitBranches: readonly string[] = []
  gitTags: readonly string[] = []
  gitFiles: ReadonlyArray<{
    readonly filepath: string
    readonly status: string
    readonly domainLabel: string
    readonly semanticSummary: string
  }> = []
  gitCommits: ReadonlyArray<{
    readonly oid: string
    readonly shortOid: string
    readonly message: string
    readonly authorName: string
    readonly timestampIso: string
  }> = []
  selectedGitFile = ''
  gitSemanticDiff: ReadonlyArray<{
    readonly path: string
    readonly kind: string
    readonly beforeStr: string
    readonly afterStr: string
  }> = []
  gitUnifiedDiff = ''
  gitDiffMode: 'semantic' | 'unified' = 'semantic'
  gitCommitMsg = ''
  gitAuthorName = 'WorldEd Creator'
  newBranchInput = ''
  newTagInput = ''

  // 6. Mod Manager state
  modsList: readonly ActiveModDescriptor[] = []
  newModSlug = 'my-arcanum-expansion'
  newModName = 'My Arcanum Expansion'
  newModAuthor = 'WorldEd Creator'
  newModDesc = 'Custom maps, quests, scripts, and items for OpenArcanum'
  importArchivePath = ''
  importUnpackWorkspace = false

  // 7. AI & Perception Studio (17-Param Troika ai_params) state
  aiSearch = ''
  aiPackets: readonly ArcanumAiPacketRecord[] = [...BUILTIN_AI_PACKET_PRESETS]
  selectedAiPacketId = 0
  cloneAiPacketId = '25'
  cloneAiPacketName = 'Custom Clockwork Sentinel'

  // 8. Quests, Procedural Bounties & Overland Random Encounters Studio state
  questStudioTab: 'quests' | 'bounties' | 'encounters' = 'quests'
  questCatalogSearch = ''
  questCatalogItems: readonly ModdableQuestRecord[] = []
  selectedQuestId = 1036
  editQuestDraft: ModdableQuestRecord =
    getActiveModdableRules().questsById[1036] ??
    getActiveModdableRules().questsList[0] ??
    normalizeModdableQuestRecord({ questId: 901, title: 'New Quest', level: 2, alignmentDelta: 0 }, 901, true)!
  newQuestCloneId = '910'
  newQuestCloneTitle = 'The Clockwork Conspiracy'
  lastLiveQuestTransition: StudioQuestStateTransitionReport | null = null

  bountySearch = ''
  bountyTemplates: readonly RandomQuestTemplateRecord[] = []
  selectedTemplateId = 'thieves-underground-heist'
  editTemplateDraft: RandomQuestTemplateRecord =
    getActiveModdableRules().questTemplatesById['thieves-underground-heist'] ??
    getActiveModdableRules().questTemplatesList[0] ??
    normalizeRandomQuestTemplate({ id: 'custom-bounty', name: 'Custom Bounty' }, 'custom-bounty', true)!
  newTemplateSlug = 'custom-tarant-bounty'
  newTargetLabel = 'Clockwork Arachnid'
  newTargetProtoId = '28055'
  newTargetHint = 'the lower steam tunnels'
  newTargetWeight = '25'
  rolledQuestSample: RolledProceduralQuest | null = null
  rolledQuestDumbPreview = false

  encounterSearch = ''
  encounterItems: readonly ModdableOverlandEncounterRecord[] = []
  selectedEncounterId = 'molochean'
  editEncounterDraft: ModdableOverlandEncounterRecord =
    getActiveModdableRules().encountersById.molochean ??
    getActiveModdableRules().encountersList[0] ??
    normalizeOverlandEncounter({ id: 'custom-ambush', title: 'Custom Ambush' }, 'custom-ambush', true)!
  newEncounterSlug = 'clockwork-brigands'
  newSquadLabel = 'Clockwork Decoy Sentinel (Lv 7)'
  newSquadProtoId = '28050'
  newSquadLevel = '7'
  newSquadCountMin = '1'
  newSquadCountMax = '2'
  newSquadAiPacketId = '5'
  newLootLabel = 'Machined Steel Plate'
  newLootProtoId = '15110'
  newLootChance = '0.75'
  simDistanceWorld = 320
  simStoryState = 4
  simProwlingRanks = 0
  simPerception = 8
  simDisguiseEquipped = false

  overlandPinItems: readonly ModdableOverlandLocation[] = []
  selectedPinId = 'loc:shrouded-hills'
  newPinId = 'loc:iron-clan-peak'
  newPinName = 'Iron Clan Peak'
  newPinX = '880'
  newPinY = '710'
  newPinTerrain: ModdableTravelTerrain = 'mountains'

  #cmScript: ScriptCodeMirrorHandle | null = null
  #cmDb: ScriptCodeMirrorHandle | null = null
  #lastDock: EditorDockId = 'none'

  didReceiveAttrs(): void {
    super.didReceiveAttrs()
    if (this.activeDock !== this.#lastDock) {
      this.#lastDock = this.activeDock
      this.teardownEditors()
      if (this.activeDock !== 'none') {
        void this.activateDockData(this.activeDock)
      }
      if (this.activeDock === 'assets' && this.assetTab === 'sprite') {
        scheduleOnce('afterRender', this, this.renderSpritePivotCanvas)
      }
    }
    if (this.activeDock === 'scripts' && this.requestedScriptId && this.requestedScriptId !== this.activeScriptId) {
      void this.loadScriptById(this.requestedScriptId)
    }
    if (this.activeDock === 'dialogues' && this.requestedDialogueId) {
      const target = this.requestedDialogueId.endsWith('.json')
        ? this.requestedDialogueId
        : `${this.requestedDialogueId}.json`
      if (target !== this.activeDialogueFile) {
        void this.loadDialogueFile(target)
      }
    }
    if (
      this.activeDock === 'ai' &&
      typeof this.requestedAiPacketId === 'number' &&
      Number.isFinite(this.requestedAiPacketId) &&
      this.requestedAiPacketId !== this.selectedAiPacketId
    ) {
      this.set('selectedAiPacketId', Math.max(0, Math.trunc(this.requestedAiPacketId)))
    }
    if (
      this.activeDock === 'database' &&
      this.requestedDbDomain &&
      SPARSE_OVERRIDE_DOMAINS.includes(this.requestedDbDomain as SparseOverrideDomain)
    ) {
      const targetDom = this.requestedDbDomain as SparseOverrideDomain
      if (targetDom !== this.dbDomain || (this.requestedDbKey && this.requestedDbKey !== this.selectedDbKey)) {
        this.syncDbGroupForDomain(targetDom)
        this.set('dbDomain', targetDom)
        if (this.requestedDbKey) this.set('selectedDbKey', this.requestedDbKey)
        void this.loadDbCatalog()
      }
    }
  }

  willDestroyElement(): this {
    this.teardownEditors()
    return super.willDestroyElement()
  }

  private teardownEditors(): void {
    this.#cmScript?.destroy()
    this.#cmScript = null
    this.#cmDb?.destroy()
    this.#cmDb = null
    this.stopAudioPreviewInternal()
    if (this.#previewImgUrl) {
      URL.revokeObjectURL(this.#previewImgUrl)
      this.#previewImgUrl = null
    }
    this.#previewImg = null
  }

  private stopAudioPreviewInternal(): void {
    if (this.#audioPreviewEl) {
      const el = this.#audioPreviewEl
      this.#audioPreviewEl = null
      el.onended = null
      el.onerror = null
      try {
        el.pause()
      } catch {
        /* ignore audio teardown error */
      }
    }
    if (this.#audioPreviewUrl) {
      URL.revokeObjectURL(this.#audioPreviewUrl)
      this.#audioPreviewUrl = null
    }
    if (this.#audioSynthOsc) {
      const osc = this.#audioSynthOsc
      this.#audioSynthOsc = null
      osc.onended = null
      try {
        osc.stop()
      } catch {
        /* oscillator may already be stopped */
      }
    }
    if (this.#audioSynthCtx) {
      const ctx = this.#audioSynthCtx
      this.#audioSynthCtx = null
      void ctx.close().catch(() => {})
    }
    if (!this.isDestroying && !this.isDestroyed && this.isAudioPreviewPlaying) {
      this.set('isAudioPreviewPlaying', false)
    }
  }

  private get bridge() {
    return this.controller?.getDesktopBridge() ?? window.openArcanumDesktop?.editor ?? null
  }

  @computed('activeDock') get isOpen(): boolean {
    return this.activeDock !== 'none'
  }
  @computed('activeDock') get isDatabase(): boolean {
    return this.activeDock === 'database'
  }
  @computed('activeDock') get isScripts(): boolean {
    return this.activeDock === 'scripts'
  }
  @computed('activeDock') get isDialogues(): boolean {
    return this.activeDock === 'dialogues'
  }
  @computed('activeDock') get isQuests(): boolean {
    return this.activeDock === 'quests'
  }
  @computed('activeDock') get isAi(): boolean {
    return this.activeDock === 'ai'
  }
  @computed('activeDock') get isAssets(): boolean {
    return this.activeDock === 'assets'
  }
  @computed('activeDock') get isGit(): boolean {
    return this.activeDock === 'git'
  }
  @computed('activeDock') get isMods(): boolean {
    return this.activeDock === 'mods'
  }

  @computed('dbDomain') get isDbPrototypes(): boolean {
    return this.dbDomain === 'prototypes'
  }
  @computed('dbDomain') get isDbSoundSchemes(): boolean {
    return this.dbDomain === 'sound-schemes'
  }

  @computed('dialogueSubTab') get isDialogueTreeTab(): boolean {
    return this.dialogueSubTab === 'dialogue'
  }
  @computed('questStudioTab') get isQuestSubStatic(): boolean {
    return this.questStudioTab === 'quests'
  }
  @computed('questStudioTab') get isQuestSubBounties(): boolean {
    return this.questStudioTab === 'bounties'
  }
  @computed('questStudioTab') get isQuestSubEncounters(): boolean {
    return this.questStudioTab === 'encounters'
  }

  @computed('questCatalogItems', 'questCatalogSearch', 'selectedQuestId')
  get filteredQuestCatalog(): ReadonlyArray<
    ModdableQuestRecord & { readonly isSelected: boolean; readonly xpPreview: number }
  > {
    const q = this.questCatalogSearch.trim().toLowerCase()
    const xpMap = getActiveModdableRules().questXp.xpByLevel
    return this.questCatalogItems
      .filter(item => {
        if (!q) return true
        return (
          String(item.questId).includes(q) ||
          item.title.toLowerCase().includes(q) ||
          (item.region ?? '').toLowerCase().includes(q) ||
          (item.dumbTitle ?? '').toLowerCase().includes(q)
        )
      })
      .map(item => ({
        ...item,
        isSelected: item.questId === this.selectedQuestId,
        xpPreview: typeof item.xpOverride === 'number' ? item.xpOverride : (xpMap[item.level] ?? 1000),
      }))
  }

  @computed('editQuestDraft')
  get activeQuestComputedXp(): number {
    const d = this.editQuestDraft
    if (typeof d.xpOverride === 'number' && d.xpOverride >= 0) return d.xpOverride
    return getActiveModdableRules().questXp.xpByLevel[d.level] ?? 1000
  }

  @computed('editQuestDraft')
  get activeQuestFollowerWarnings(): readonly string[] {
    const delta = this.editQuestDraft.alignmentDelta
    if (!delta) return []
    const out: string[] = []
    for (const rule of getActiveModdableRules().followerMorality) {
      if (rule.ethos === 'good' && delta < 0) {
        out.push(`Good ethos (${rule.id}): warns <= ${rule.warnAt}, departs <= ${rule.departAt}`)
      } else if (rule.ethos === 'evil' && delta > 0) {
        out.push(`Evil ethos (${rule.id}): warns >= +${rule.warnAt}, departs >= +${rule.departAt}`)
      }
    }
    return out
  }

  @computed('editQuestDraft')
  get editQuestRegionsText(): string {
    return this.editQuestDraft.region ?? 'Shrouded Hills'
  }

  @computed('bountyTemplates', 'bountySearch', 'selectedTemplateId')
  get filteredBountyTemplates(): ReadonlyArray<RandomQuestTemplateRecord & { readonly isSelected: boolean }> {
    const q = this.bountySearch.trim().toLowerCase()
    return this.bountyTemplates
      .filter(t => !q || t.id.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || t.archetype.includes(q))
      .map(t => ({ ...t, isSelected: t.id === this.selectedTemplateId }))
  }

  @computed('editTemplateDraft')
  get editTemplateRegionsCsv(): string {
    return this.editTemplateDraft.regions.join(', ')
  }

  @computed('editTemplateDraft')
  get editTemplateGoldMin(): number {
    return this.editTemplateDraft.rewardGoldRange[0]
  }

  @computed('editTemplateDraft')
  get editTemplateGoldMax(): number {
    return this.editTemplateDraft.rewardGoldRange[1]
  }

  @computed('editTemplateDraft')
  get bountyArchetypeOptions(): ReadonlyArray<{ readonly id: RandomQuestArchetype; readonly selected: boolean }> {
    const cur = this.editTemplateDraft.archetype
    const all: readonly RandomQuestArchetype[] = ['heist', 'bounty', 'delivery', 'salvage', 'rumor']
    return all.map(id => ({ id, selected: id === cur }))
  }

  @computed('encounterItems', 'encounterSearch', 'selectedEncounterId')
  get filteredEncounters(): ReadonlyArray<ModdableOverlandEncounterRecord & { readonly isSelected: boolean }> {
    const q = this.encounterSearch.trim().toLowerCase()
    return this.encounterItems
      .filter(
        e =>
          !q ||
          e.id.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q),
      )
      .map(e => ({ ...e, isSelected: e.id === this.selectedEncounterId }))
  }

  @computed('editEncounterDraft')
  get encounterBiomeChipsView(): ReadonlyArray<{
    readonly id: ModdableTravelTerrain
    readonly label: string
    readonly active: boolean
  }> {
    const biomes = this.editEncounterDraft.biomes
    const defs: ReadonlyArray<readonly [ModdableTravelTerrain, string]> = [
      ['road', '🛣 Road'],
      ['plains', '🌾 Plains'],
      ['forest', '🌲 Forest'],
      ['mountains', '⛰ Mountains'],
    ]
    return defs.map(([id, label]) => ({ id, label, active: biomes.includes(id) }))
  }

  @computed('editEncounterDraft')
  get editEncounterSuppressedProtosCsv(): string {
    return this.editEncounterDraft.suppressedByEquippedPrototypes.join(', ')
  }

  @computed(
    'encounterItems',
    'editEncounterDraft',
    'simDistanceWorld',
    'simStoryState',
    'simProwlingRanks',
    'simPerception',
    'simDisguiseEquipped',
  )
  get encounterSimulationPreview(): OverlandEncounterSimulationSummary {
    return simulateOverlandEncounterDistribution(
      {
        totalDistanceWorld: this.simDistanceWorld,
        totalHours: Math.max(2, Math.round(this.simDistanceWorld * 0.08)),
        storyState: this.simStoryState,
        prowlingRanks: this.simProwlingRanks,
        perception: this.simPerception,
        wearingMolocheanAmulet: this.simDisguiseEquipped,
      },
      200,
    )
  }

  @computed('assetTab') get isAssetSprite(): boolean {
    return this.assetTab === 'sprite'
  }
  @computed('assetTab') get isAssetPortrait(): boolean {
    return this.assetTab === 'portrait'
  }
  @computed('assetTab') get isAssetAudio(): boolean {
    return this.assetTab === 'audio'
  }

  @computed('gitDiffMode') get isGitSemanticMode(): boolean {
    return this.gitDiffMode === 'semantic'
  }

  get dbDomains(): readonly SparseOverrideDomain[] {
    return SPARSE_OVERRIDE_DOMAINS
  }

  @computed('dbDomain')
  get dbDomainOptions(): ReadonlyArray<{ readonly id: SparseOverrideDomain; readonly selected: boolean }> {
    return SPARSE_OVERRIDE_DOMAINS.map(id => ({ id, selected: id === this.dbDomain }))
  }

  @computed('dbGroup')
  get isDbGroupPrototypes(): boolean {
    return this.dbGroup === 'prototypes'
  }
  @computed('dbGroup')
  get isDbGroupCharacters(): boolean {
    return this.dbGroup === 'characters'
  }
  @computed('dbGroup')
  get isDbGroupMagicCombat(): boolean {
    return this.dbGroup === 'magic-combat'
  }
  @computed('dbGroup')
  get isDbGroupWorldTravel(): boolean {
    return this.dbGroup === 'world-travel'
  }

  @computed('dbDomain')
  get isDbTransitions(): boolean {
    return this.dbDomain === 'transitions'
  }

  @computed('dbGroup', 'dbDomain')
  get dbGroupDomainPills(): ReadonlyArray<{
    readonly id: SparseOverrideDomain
    readonly label: string
    readonly active: boolean
  }> {
    const groups: Record<
      'prototypes' | 'characters' | 'magic-combat' | 'world-travel',
      ReadonlyArray<readonly [SparseOverrideDomain, string]>
    > = {
      prototypes: [
        ['prototypes', '🧱 Prototypes'],
        ['descriptions', '📝 Names'],
        ['inven-source', '🎒 Shop Inv'],
        ['sound-schemes', '🔊 Audio'],
        ['areas', '🗺 Areas'],
      ],
      characters: [
        ['backgrounds', '🎭 Backgrounds (18)'],
        ['starting-shop', '🛒 Start Shop (14)'],
        ['auto-schemes', '📈 Auto-Schemes (7)'],
        ['companions', '🛡 Companions (12)'],
        ['trainers', '🎓 Trainers (6)'],
        ['altars', '⛩ Pagan Altars (12)'],
      ],
      'magic-combat': [
        ['spells', '✨ Spells (80)'],
        ['schematics', '⚙ Schematics (59)'],
        ['weapon-profiles', '⚔ Weapons (13)'],
        ['crafted-devices', '💣 Devices (20)'],
        ['consumables', '🧪 Consumables (16)'],
      ],
      'world-travel': [
        ['transitions', '🚪 Portals (132)'],
        ['fast-travel', '🚂 Rail & Ship (15)'],
        ['story-gates', '👁 Story Gates (17)'],
      ],
    }
    return (groups[this.dbGroup] ?? groups.prototypes).map(([id, label]) => ({
      id,
      label,
      active: id === this.dbDomain,
    }))
  }

  @computed('dbDomain', 'dbEditorText')
  get dbVisualScalarFields(): ReadonlyArray<{
    readonly key: string
    readonly label: string
    readonly isNumber: boolean
    readonly isBoolean: boolean
    readonly strVal: string
    readonly boolVal: boolean
  }> {
    if (this.dbDomain === 'prototypes') return []
    let parsed: Record<string, unknown>
    try {
      const p = JSON.parse(this.dbEditorText) as unknown
      if (!p || typeof p !== 'object' || Array.isArray(p)) return []
      parsed = p as Record<string, unknown>
    } catch {
      return []
    }
    const skip = new Set(['$mode', '$delete', 'isModOverride'])
    const out: Array<{
      readonly key: string
      readonly label: string
      readonly isNumber: boolean
      readonly isBoolean: boolean
      readonly strVal: string
      readonly boolVal: boolean
    }> = []
    for (const [k, v] of Object.entries(parsed)) {
      if (skip.has(k)) continue
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        out.push({
          key: k,
          label: k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()),
          isNumber: typeof v === 'number',
          isBoolean: typeof v === 'boolean',
          strVal: String(v),
          boolVal: Boolean(v),
        })
      }
      if (out.length >= 10) break
    }
    return out
  }

  private syncDbGroupForDomain(domain: SparseOverrideDomain): void {
    if (['backgrounds', 'starting-shop', 'auto-schemes', 'companions', 'trainers', 'altars'].includes(domain)) {
      this.set('dbGroup', 'characters')
    } else if (['spells', 'schematics', 'weapon-profiles', 'crafted-devices', 'consumables'].includes(domain)) {
      this.set('dbGroup', 'magic-combat')
    } else if (['transitions', 'fast-travel', 'story-gates'].includes(domain)) {
      this.set('dbGroup', 'world-travel')
    } else {
      this.set('dbGroup', 'prototypes')
    }
  }

  get protoSubTypes(): readonly string[] {
    return [
      'Weapon',
      'Armor',
      'Ammo',
      'Npc',
      'Container',
      'Portal',
      'Scenery',
      'Trap',
      'Scroll',
      'Food',
      'Written',
      'Generic',
      'Key',
      'Gold',
    ]
  }

  @computed('aiPackets', 'aiSearch', 'selectedAiPacketId')
  get filteredAiPackets(): ReadonlyArray<ArcanumAiPacketRecord & { readonly isSelected: boolean }> {
    const q = this.aiSearch.trim().toLowerCase()
    return this.aiPackets
      .filter(p => {
        if (!q) return true
        return (
          String(p.id).includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        )
      })
      .map(p => ({
        ...p,
        isSelected: p.id === this.selectedAiPacketId,
      }))
  }

  @computed('aiPackets', 'selectedAiPacketId')
  get activeAiPacket(): ArcanumAiPacketRecord {
    return (
      this.aiPackets.find(p => p.id === this.selectedAiPacketId) ??
      this.controller?.getAiPacketById(this.selectedAiPacketId) ??
      BUILTIN_AI_PACKET_PRESETS[0]!
    )
  }

  @computed('activeAiPacket')
  get aiFieldGroupsView() {
    const pkt = this.activeAiPacket
    return AI_PACKET_FIELD_GROUPS.map(group => ({
      id: group.id,
      title: group.title,
      fields: group.fields.map(f => ({
        ...f,
        isBoolean: f.kind === 'boolean',
        numValue: typeof pkt[f.key] === 'number' ? (pkt[f.key] as number) : 0,
        boolValue: Boolean(pkt[f.key]),
      })),
    }))
  }

  @computed('activeAiPacket', 'snapshot.selectedAiExplanation', 'snapshot.worldClock')
  get activeAiDecisionPreview(): NpcAiDecisionExplanation {
    const liveExp = this.snapshot?.selectedAiExplanation
    if (liveExp && liveExp.packetId === this.activeAiPacket.id) {
      return liveExp
    }
    const wc = this.snapshot?.worldClock
    return explainNpcAiDecision({
      packet: this.activeAiPacket,
      hp: 32,
      maxHp: 40,
      perception: 9,
      reaction: 50,
      alignment: 0,
      hostile: false,
      hour: wc?.hour ?? 12,
      minute: wc?.minute ?? 0,
      tile: this.snapshot?.cursorTile ?? [0, 0],
      waypointCount: 0,
    })
  }

  @computed('dialogueDoc')
  get dialogueRecordsView(): ReadonlyArray<ArcanumDialogueRecord & { readonly isNpc: boolean }> {
    return this.dialogueDoc.records.map(r => ({
      ...r,
      isNpc: isNpcDialogueLine(r),
    }))
  }

  @computed('dialogueDoc')
  get dialogueIssues(): readonly DialogueValidationIssue[] {
    return analyzeDialogueGraph(this.dialogueDoc).issues
  }

  @computed('dialogueDoc', 'simNodeId', 'simFemale', 'simDumb')
  get dialoguePreview() {
    return previewDialogueNode(this.dialogueDoc, this.simNodeId, {
      female: this.simFemale,
      dumbDialogue: this.simDumb,
    })
  }

  private async activateDockData(dock: EditorDockId): Promise<void> {
    this.set('dockNotice', '')
    if (dock === 'database') {
      await this.loadDbCatalog()
      scheduleOnce('afterRender', this, this.mountDbCodeMirror)
    } else if (dock === 'scripts') {
      await this.loadScriptCatalog()
      if (this.requestedScriptId) await this.loadScriptById(this.requestedScriptId)
      scheduleOnce('afterRender', this, this.mountTsCodeMirror)
    } else if (dock === 'dialogues') {
      await this.loadDialogueCatalog()
    } else if (dock === 'quests') {
      await this.refreshQuestEncounterStudio()
    } else if (dock === 'ai') {
      await this.refreshAiPackets()
    } else if (dock === 'git') {
      await this.refreshGit()
    } else if (dock === 'mods') {
      await this.refreshMods()
    }
  }

  private mountTsCodeMirror(): void {
    if (this.isDestroying || this.isDestroyed || this.activeDock !== 'scripts') return
    const el = this.element?.querySelector('[data-we-cm-script]') as HTMLElement | null
    if (!el) return
    this.#cmScript?.destroy()
    this.#cmScript = mountScriptCodeMirror(el, {
      initialValue: this.scriptSource,
      language: 'typescript',
      onChange: val => {
        if (!this.isDestroying && !this.isDestroyed) this.set('scriptSource', val)
      },
      onSaveShortcut: () => {
        void this.saveScriptToMod()
      },
    })
  }

  private mountDbCodeMirror(): void {
    if (this.isDestroying || this.isDestroyed || this.activeDock !== 'database') return
    const el = this.element?.querySelector('[data-we-cm-db]') as HTMLElement | null
    if (!el) return
    this.#cmDb?.destroy()
    this.#cmDb = mountScriptCodeMirror(el, {
      initialValue: this.dbEditorText,
      language: 'json',
      onChange: val => {
        if (!this.isDestroying && !this.isDestroyed) {
          this.set('dbEditorText', val)
          this.recomputeDbSparsePreview(val)
        }
      },
      onSaveShortcut: () => {
        void this.saveDbSparseOverride()
      },
    })
  }

  private recomputeDbSparsePreview(rawText: string): void {
    try {
      const edited = JSON.parse(rawText) as Record<string, unknown>
      const patch = computeSparseOverridePatch(this.selectedDbBaseDoc, edited)
      this.set(
        'dbPatchPreview',
        patch ? JSON.stringify(patch, null, 2) : '// Identical to vanilla record (0-byte diff)',
      )
    } catch (err) {
      this.set('dbPatchPreview', `// JSON Error: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  private async loadDbCatalog(): Promise<void> {
    const b = this.bridge
    if (!b) return
    const loadSeq = ++this.#dbLoadSeq
    if (this.dbDomain === 'prototypes') {
      const catMap: Record<string, string> = {
        Npc: 'critters',
        Container: 'containers',
        Portal: 'portals',
        Scenery: 'scenery',
        Trap: 'traps',
      }
      const cat = catMap[this.dbProtoSubType] ?? 'items'
      const protoQuery = cat === 'items' ? `subtype:${this.dbProtoSubType} ${this.dbSearch}`.trim() : this.dbSearch
      const entries = (await b.listCatalog(cat as never, protoQuery, 160)) as readonly Record<string, unknown>[]
      if (this.isDestroying || this.isDestroyed || loadSeq !== this.#dbLoadSeq) return
      const filtered: DbItemRow[] = entries
        .filter(e => !e.subType || e.subType === this.dbProtoSubType)
        .map(e => ({
          key: `${String(e.subType ?? this.dbProtoSubType)}/${String(e.prototypeId ?? e.id)}`,
          label: String(e.name ?? e.id),
          basePath: String(e.path ?? `Prototypes/${this.dbProtoSubType}/${e.prototypeId}.json`),
          thumbnailUrl: typeof e.thumbnailUrl === 'string' ? e.thumbnailUrl : undefined,
          thumbStyle: buildSafeViewBoxCss(typeof e.thumbnailViewBox === 'string' ? e.thumbnailViewBox : undefined),
        }))
      this.set('dbItems', filtered)
      if (filtered[0] && !this.selectedDbKey) {
        await this.selectDbRecord(filtered[0])
      }
    } else {
      const ruleSpecByDomain: Record<string, { readonly file: string; readonly subKey?: string }> = {
        'ai-packets': { file: 'rules/ai_params.json' },
        descriptions: { file: 'rules/Description.json' },
        'inven-source': { file: 'rules/InvenSource.json' },
        quests: { file: 'rules/quests.json', subKey: 'quests' },
        'quest-templates': { file: 'rules/random_quest_templates.json', subKey: 'templates' },
        encounters: { file: 'rules/overland_encounters.json', subKey: 'encounters' },
        'overland-locations': { file: 'rules/overland_locations.json', subKey: 'locations' },
        'follower-morality': { file: 'rules/follower_morality.json', subKey: 'rules' },
        backgrounds: { file: 'rules/character_creation.json', subKey: 'backgrounds' },
        'starting-shop': { file: 'rules/character_creation.json', subKey: 'startingShop' },
        'auto-schemes': { file: 'rules/skill_training_and_schemes.json', subKey: 'autoLevelSchemes' },
        trainers: { file: 'rules/skill_training_and_schemes.json', subKey: 'npcTrainers' },
        altars: { file: 'rules/pagan_altars.json', subKey: 'altars' },
        companions: { file: 'rules/companions.json', subKey: 'companions' },
        areas: { file: 'rules/GameAreas.json' },
        schematics: { file: 'rules/schematics.json', subKey: 'schematics' },
        spells: { file: 'rules/spells.json', subKey: 'spells' },
        'weapon-profiles': { file: 'rules/combat_and_consumables.json', subKey: 'weaponProfiles' },
        'crafted-devices': { file: 'rules/combat_and_consumables.json', subKey: 'craftedDevices' },
        consumables: { file: 'rules/combat_and_consumables.json', subKey: 'consumables' },
        transitions: { file: 'rules/submap_transitions.json', subKey: 'transitions' },
        'fast-travel': { file: 'rules/fast_travel_routes.json', subKey: 'routes' },
        'story-gates': { file: 'rules/story_entity_gates.json', subKey: 'gates' },
        'sound-schemes': { file: 'rules/SoundSchemes.json' },
      }
      const spec = ruleSpecByDomain[this.dbDomain] ?? { file: `rules/${this.dbDomain}.json` }
      const basePath = spec.file
      const [rawTable, mergedOverrides] = await Promise.all([
        b.readJson<Record<string, unknown>>(basePath).catch(() => null),
        b.readMergedSparseDomain ? b.readMergedSparseDomain(this.dbDomain).catch(() => ({})) : Promise.resolve({}),
      ])
      if (this.isDestroying || this.isDestroyed || loadSeq !== this.#dbLoadSeq) return
      const unwrapContainer = (doc: Record<string, unknown> | null): Record<string, unknown> => {
        if (!doc) return {}
        if (
          spec.subKey &&
          doc[spec.subKey] &&
          typeof doc[spec.subKey] === 'object' &&
          !Array.isArray(doc[spec.subKey])
        ) {
          return doc[spec.subKey] as Record<string, unknown>
        }
        for (const subKey of ['entries', 'quests', 'templates', 'encounters', 'locations', 'rules']) {
          const candidate = doc[subKey]
          if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
            return candidate as Record<string, unknown>
          }
        }
        return doc
      }
      const table: Record<string, unknown> = { ...unwrapContainer(rawTable) }
      if (mergedOverrides && typeof mergedOverrides === 'object') {
        for (const [ovKey, ovPatch] of Object.entries(mergedOverrides)) {
          const colonKey = ovKey.includes('__') ? ovKey.replaceAll('__', ':') : ovKey
          const targetKey = Object.hasOwn(table, ovKey)
            ? ovKey
            : Object.hasOwn(table, colonKey)
              ? colonKey
              : String((ovPatch as Record<string, unknown>)?.id ?? colonKey)
          if (ovPatch && typeof ovPatch === 'object') {
            const baseRec =
              table[targetKey] && typeof table[targetKey] === 'object' && !Array.isArray(table[targetKey])
                ? (table[targetKey] as Record<string, unknown>)
                : null
            const applied = applySparseOverridePatch(baseRec, ovPatch as Record<string, unknown>)
            if (applied === null) delete table[targetKey]
            else table[targetKey] = { ...applied, __isMod: true }
          }
        }
      }
      const q = this.dbSearch.trim().toLowerCase()
      const rows: DbItemRow[] = []
      for (const [k, val] of Object.entries(table)) {
        let summary = ''
        let isMod = false
        if (typeof val === 'string') {
          summary = val.slice(0, 56)
        } else if (val && typeof val === 'object') {
          const obj = val as Record<string, unknown>
          isMod = Boolean(obj.__isMod)
          const candidate =
            obj.name ??
            obj.title ??
            obj.canonicalName ??
            obj.label ??
            obj.description ??
            obj.routeId ??
            obj.text ??
            obj.soundId
          if (typeof candidate === 'string') summary = candidate.slice(0, 64)
        }
        const label = `${isMod ? '[MOD] ' : ''}${summary ? summary : `${this.dbDomain} #${k}`}`
        if (
          q &&
          !k.toLowerCase().includes(q) &&
          !label.toLowerCase().includes(q) &&
          !JSON.stringify(val).toLowerCase().includes(q)
        )
          continue
        rows.push({ key: k, label, basePath })
        if (rows.length >= 200) break
      }
      this.set('dbItems', rows)
      const targetRow = (this.selectedDbKey ? rows.find(r => r.key === this.selectedDbKey) : undefined) ?? rows[0]
      if (targetRow) {
        await this.selectDbRecord(targetRow)
      }
    }
  }

  private async selectDbRecord(row: DbItemRow): Promise<void> {
    const b = this.bridge
    if (!b) return
    let baseDoc: Record<string, unknown> | null = null
    if (this.dbDomain === 'prototypes') {
      baseDoc = await b.readJson<Record<string, unknown>>(row.basePath).catch(() => null)
    } else {
      const rawTable = await b.readJson<Record<string, unknown>>(row.basePath).catch(() => null)
      let container: Record<string, unknown> | null = rawTable
      if (rawTable) {
        const subKeyByDomain: Record<string, string> = {
          quests: 'quests',
          'quest-templates': 'templates',
          encounters: 'encounters',
          'overland-locations': 'locations',
          'follower-morality': 'rules',
          backgrounds: 'backgrounds',
          'starting-shop': 'startingShop',
          'auto-schemes': 'autoLevelSchemes',
          trainers: 'npcTrainers',
          altars: 'altars',
          companions: 'companions',
          schematics: 'schematics',
          spells: 'spells',
          'weapon-profiles': 'weaponProfiles',
          'crafted-devices': 'craftedDevices',
          consumables: 'consumables',
          transitions: 'transitions',
          'fast-travel': 'routes',
          'story-gates': 'gates',
        }
        const preferred = subKeyByDomain[this.dbDomain]
        if (
          preferred &&
          rawTable[preferred] &&
          typeof rawTable[preferred] === 'object' &&
          !Array.isArray(rawTable[preferred])
        ) {
          container = rawTable[preferred] as Record<string, unknown>
        } else {
          for (const subKey of ['entries', 'quests', 'templates', 'encounters', 'locations', 'rules']) {
            const candidate = rawTable[subKey]
            if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
              container = candidate as Record<string, unknown>
              break
            }
          }
        }
      }
      const entry = container?.[row.key]
      baseDoc =
        entry === undefined
          ? null
          : entry && typeof entry === 'object' && !Array.isArray(entry)
            ? (entry as Record<string, unknown>)
            : { key: row.key, value: entry ?? '' }
    }
    const ovPath = buildSparseOverridePath(this.dbDomain, row.key)
    const existingPatch = await b.readJson<Record<string, unknown>>(ovPath).catch(() => null)
    const merged = existingPatch ? applySparseOverridePatch(baseDoc, existingPatch) : baseDoc
    const formatted = JSON.stringify(merged ?? {}, null, 2)
    if (!this.isDestroying && !this.isDestroyed) {
      this.set('selectedDbKey', row.key)
      this.set('selectedDbBaseDoc', baseDoc)
      this.set('dbEditorText', formatted)
      this.#cmDb?.setValue(formatted)
      this.recomputeDbSparsePreview(formatted)
    }
  }

  private async loadScriptCatalog(): Promise<void> {
    const b = this.bridge
    if (!b) return
    const items = (await b.listCatalog('scripts' as never, this.scriptSearch, 150)) as readonly Record<
      string,
      unknown
    >[]
    if (!this.isDestroying && !this.isDestroyed) {
      this.set(
        'scriptList',
        items.map(it => ({
          id: String(it.id ?? it.name),
          path: String(it.path ?? `scripts/src/${it.id}.ts`),
        })),
      )
    }
  }

  private async loadScriptById(scriptId: string): Promise<void> {
    const b = this.bridge
    const clean = scriptId.trim().replace(/\.ts$/i, '')
    if (!clean) return
    let src: string | null = null
    if (b?.readText) {
      src = await b.readText(`scripts/src/${clean}.ts`).catch(() => null)
    }
    const nextCode = src ?? createStarterTypeScriptScript(clean)
    if (!this.isDestroying && !this.isDestroyed) {
      this.set('activeScriptId', clean)
      this.set('scriptSource', nextCode)
      this.set('scriptDiagnostics', [])
      this.#cmScript?.setValue(nextCode)
      this.#cmScript?.setDiagnostics([])
    }
  }

  private async loadDialogueCatalog(): Promise<void> {
    const assets = window.openArcanumDesktop?.assets
    if (assets) {
      const listed = await assets.listEntries('dialogue').catch(() => ({ files: [], dirs: [] }))
      const files = listed.files.map(f => f.replace(/^dialogue\//, '')).slice(0, 250)
      if (!this.isDestroying && !this.isDestroyed) {
        this.set('dialogueFiles', files)
        if (files[0] && !files.includes(this.activeDialogueFile)) {
          await this.loadDialogueFile(files[0])
          return
        }
      }
    }
    await this.loadDialogueFile(this.activeDialogueFile)
  }

  private async loadDialogueFile(fileName: string): Promise<void> {
    const b = this.bridge
    const clean = fileName.endsWith('.json') ? fileName : `${fileName}.json`
    const raw = b ? await b.readJson(`dialogue/${clean}`).catch(() => null) : null
    const numId = Number.parseInt(clean, 10) || 1000
    const doc = raw
      ? parseArcanumDialogueDocument(raw, numId)
      : createBlankDialogueDocument(numId, clean.replace(/\.json$/i, ''))
    if (!this.isDestroying && !this.isDestroyed) {
      this.set('activeDialogueFile', clean)
      this.set('dialogueDoc', doc)
      const firstNpc = doc.records.find(r => isNpcDialogueLine(r))
      this.set('simNodeId', firstNpc?.id ?? 1)
    }
  }

  private async refreshGit(): Promise<void> {
    const gitBridge = this.bridge?.modGit
    if (!gitBridge) return
    await this.bridge?.modWorkspaces?.ensureWritable().catch(() => {})
    const [statusRaw, logRaw] = await Promise.all([
      gitBridge.status().catch(() => null),
      gitBridge.log(40).catch(() => null),
    ])
    const status = statusRaw as {
      currentBranch?: string | null
      files?: Array<{ filepath: string; status: string; domainLabel: string; semanticSummary: string }>
    } | null
    const log = logRaw as {
      currentBranch?: string | null
      branches?: string[]
      tags?: string[]
      commits?: Array<{ oid: string; shortOid: string; message: string; authorName: string; timestampIso: string }>
    } | null

    if (!this.isDestroying && !this.isDestroyed) {
      this.set('gitBranch', status?.currentBranch ?? log?.currentBranch ?? 'main')
      this.set('gitFiles', status?.files ?? [])
      this.set('gitBranches', log?.branches ?? ['main'])
      this.set('gitTags', log?.tags ?? [])
      this.set('gitCommits', log?.commits ?? [])
      if (status?.files?.[0] && !this.selectedGitFile) {
        await this.inspectGitFile(status.files[0].filepath)
      }
    }
  }

  private async inspectGitFile(filepath: string): Promise<void> {
    const gitBridge = this.bridge?.modGit
    if (!gitBridge || !filepath) return
    const diff = (await gitBridge.diff(filepath).catch(() => null)) as {
      semanticChanges?: Array<{ path: string; kind: string; before?: unknown; after?: unknown }>
      unifiedDiff?: string
    } | null
    if (!this.isDestroying && !this.isDestroyed) {
      this.set('selectedGitFile', filepath)
      this.set(
        'gitSemanticDiff',
        (diff?.semanticChanges ?? []).map(c => ({
          path: c.path,
          kind: c.kind,
          beforeStr: c.before === undefined ? '—' : JSON.stringify(c.before),
          afterStr: c.after === undefined ? '—' : JSON.stringify(c.after),
        })),
      )
      this.set('gitUnifiedDiff', diff?.unifiedDiff ?? '')
    }
  }

  private async refreshMods(): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws) return
    await ws.ensureWritable().catch(() => {})
    const list = await ws.list()
    if (!this.isDestroying && !this.isDestroyed) {
      this.set('modsList', list)
    }
  }

  private async refreshAiPackets(): Promise<void> {
    const list = (await this.controller?.loadAiPacketCatalog(false)) ?? BUILTIN_AI_PACKET_PRESETS
    if (!this.isDestroying && !this.isDestroyed) {
      this.set('aiPackets', [...list])
      if (typeof this.requestedAiPacketId === 'number' && Number.isFinite(this.requestedAiPacketId)) {
        this.set('selectedAiPacketId', Math.max(0, Math.trunc(this.requestedAiPacketId)))
      } else if (this.snapshot?.selectedAiExplanation) {
        this.set('selectedAiPacketId', this.snapshot.selectedAiExplanation.packetId)
      }
    }
  }

  @action
  stopPropagation(e: Event): void {
    e.stopPropagation()
  }

  @action
  closeDock(): void {
    this.controller?.setActiveDock('none')
  }

  @action
  switchDock(dock: EditorDockId): void {
    this.controller?.setActiveDock(dock)
  }

  @action
  updateTextField(field: string, e: Event): void {
    this.set(field as never, (e.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value as never)
    if (
      field === 'spriteCenterX' ||
      field === 'spriteCenterY' ||
      field === 'spriteFrameCount' ||
      field === 'spriteCategory'
    ) {
      scheduleOnce('afterRender', this, this.renderSpritePivotCanvas)
    }
  }

  @action
  toggleCheckboxField(field: string, e: Event): void {
    this.set(field as never, (e.target as HTMLInputElement).checked as never)
  }

  // --- Database Studio Actions ---
  @action
  async selectDbGroup(group: 'prototypes' | 'characters' | 'magic-combat' | 'world-travel'): Promise<void> {
    this.set('dbGroup', group)
    const defaultByGroup: Record<typeof group, SparseOverrideDomain> = {
      prototypes: 'prototypes',
      characters: 'backgrounds',
      'magic-combat': 'spells',
      'world-travel': 'transitions',
    }
    this.set('dbDomain', defaultByGroup[group])
    this.set('selectedDbKey', '')
    await this.loadDbCatalog()
  }

  @action
  async selectDbDomainPill(domain: SparseOverrideDomain): Promise<void> {
    this.syncDbGroupForDomain(domain)
    this.set('dbDomain', domain)
    this.set('selectedDbKey', '')
    await this.loadDbCatalog()
  }

  @action
  async changeDbDomain(e: Event): Promise<void> {
    const dom = (e.target as HTMLSelectElement).value as SparseOverrideDomain
    this.syncDbGroupForDomain(dom)
    this.set('dbDomain', dom)
    this.set('selectedDbKey', '')
    await this.loadDbCatalog()
  }

  @action
  updateDbVisualField(key: string, kind: 'string' | 'number' | 'boolean', e: Event): void {
    try {
      const parsed = JSON.parse(this.dbEditorText) as Record<string, unknown>
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
      if (kind === 'boolean') {
        parsed[key] = (e.target as HTMLInputElement).checked
      } else if (kind === 'number') {
        const num = Number((e.target as HTMLInputElement).value)
        parsed[key] = Number.isFinite(num) ? num : 0
      } else {
        parsed[key] = (e.target as HTMLInputElement).value
      }
      const txt = JSON.stringify(parsed, null, 2)
      this.set('dbEditorText', txt)
      this.#cmDb?.setValue(txt)
      this.recomputeDbSparsePreview(txt)
    } catch {
      /* ignore malformed JSON while editing */
    }
  }

  @action
  async cloneCurrentRuleRecord(): Promise<void> {
    const newKey = this.newRuleRecordKey.trim().replace(/\.json$/i, '')
    if (!newKey || !this.bridge) return
    try {
      const parsed = JSON.parse(this.dbEditorText) as Record<string, unknown>
      const cloned: Record<string, unknown> = {
        ...structuredClone(parsed),
        $mode: 'create',
      }
      if ('id' in cloned) cloned.id = newKey
      if ('itemId' in cloned) cloned.itemId = newKey
      if ('spellId' in cloned && /^\d+$/.test(newKey)) cloned.spellId = Number(newKey)
      const relPath = buildSparseOverridePath(this.dbDomain, newKey)
      if (this.bridge.modWorkspaces) {
        await this.bridge.modWorkspaces.ensureWritable()
        if (this.isDestroying || this.isDestroyed) return
      }
      await this.bridge.writeJson(relPath, cloned)
      if (this.isDestroying || this.isDestroyed) return
      this.controller?.recordDatabaseOverride(this.dbDomain, newKey, relPath, null, cloned)
      this.set('selectedDbKey', newKey)
      this.set('selectedDbBaseDoc', null)
      const txt = JSON.stringify(cloned, null, 2)
      this.set('dbEditorText', txt)
      this.#cmDb?.setValue(txt)
      this.recomputeDbSparsePreview(txt)
      this.set('dockNotice', `Created mod rule ${this.dbDomain}/${newKey} → ${relPath}`)
      await this.loadDbCatalog()
    } catch (err) {
      if (this.isDestroying || this.isDestroyed) return
      this.set('dockNotice', `Clone failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  jumpCameraToSelectedPortal(): void {
    try {
      const parsed = JSON.parse(this.dbEditorText) as {
        sourceBoxes?: Array<{ mapId?: string; minX?: number; maxX?: number; minY?: number; maxY?: number }>
        tileX?: number
        tileY?: number
        targetMapId?: string
      }
      const curMap = this.snapshot?.mapId ?? ''
      const sameMapBox = parsed.sourceBoxes?.find(b => b.mapId === curMap) ?? parsed.sourceBoxes?.[0]
      if (sameMapBox && typeof sameMapBox.minX === 'number' && typeof sameMapBox.minY === 'number') {
        const tx = Math.round((sameMapBox.minX + (sameMapBox.maxX ?? sameMapBox.minX)) / 2)
        const ty = Math.round((sameMapBox.minY + (sameMapBox.maxY ?? sameMapBox.minY)) / 2)
        this.controller?.jumpToTile(tx, ty)
        this.set('dockNotice', `Jumped camera to portal source [${tx}, ${ty}] (${sameMapBox.mapId})`)
      } else if (typeof parsed.tileX === 'number' && typeof parsed.tileY === 'number') {
        this.controller?.jumpToTile(parsed.tileX, parsed.tileY)
        this.set('dockNotice', `Jumped camera to [${parsed.tileX}, ${parsed.tileY}]`)
      }
    } catch {
      /* ignore */
    }
  }

  @action
  async changeDbSubType(e: Event): Promise<void> {
    this.set('dbProtoSubType', (e.target as HTMLSelectElement).value)
    this.set('selectedDbKey', '')
    await this.loadDbCatalog()
  }

  @action
  async onDbSearchInput(e: Event): Promise<void> {
    this.set('dbSearch', (e.target as HTMLInputElement).value)
    await this.loadDbCatalog()
  }

  @action
  async pickDbItem(row: DbItemRow): Promise<void> {
    await this.selectDbRecord(row)
  }

  @action
  async cloneCurrentPrototype(): Promise<void> {
    const newId = Number.parseInt(this.cloneNewProtoId, 10)
    if (!Number.isFinite(newId) || newId <= 0) return
    try {
      const parsed = JSON.parse(this.dbEditorText) as Record<string, unknown>
      const cloned: Record<string, unknown> = {
        ...structuredClone(parsed),
        $mode: 'create',
        Base: {
          ...((parsed.Base as Record<string, unknown> | undefined) ?? {}),
          prototype: newId,
        },
      }
      const key = `${this.dbProtoSubType}/${newId}`
      const relPath = buildSparseOverridePath('prototypes', key)
      await this.bridge?.writeJson(relPath, cloned)
      this.controller?.recordDatabaseOverride('prototypes', key, relPath, null, cloned)
      this.set('selectedDbKey', key)
      this.set('selectedDbBaseDoc', null)
      const txt = JSON.stringify(cloned, null, 2)
      this.set('dbEditorText', txt)
      this.#cmDb?.setValue(txt)
      this.set('dockNotice', `Cloned new prototype ${key} → ${relPath}`)
      await this.loadDbCatalog()
    } catch (err) {
      this.set('dockNotice', `Clone failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async saveDbSparseOverride(): Promise<void> {
    if (!this.selectedDbKey || !this.bridge) return
    try {
      const edited = JSON.parse(this.dbEditorText) as Record<string, unknown>
      const patch = computeSparseOverridePatch(this.selectedDbBaseDoc, edited)
      const relPath = buildSparseOverridePath(this.dbDomain, this.selectedDbKey)
      const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
      if (patch === null) {
        await this.bridge.deleteFile(relPath, false)
        this.set('dockNotice', `Record matches vanilla — removed override ${relPath}`)
      } else {
        await this.bridge.writeJson(relPath, patch)
        this.set('dockNotice', `Saved sparse override → ${relPath}`)
      }
      this.controller?.recordDatabaseOverride(this.dbDomain, this.selectedDbKey, relPath, prevPatch, patch)
    } catch (err) {
      this.set('dockNotice', `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async revertDbOverrideToVanilla(): Promise<void> {
    if (!this.selectedDbKey || !this.bridge) return
    const relPath = buildSparseOverridePath(this.dbDomain, this.selectedDbKey)
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    await this.bridge.deleteFile(relPath, false)
    this.controller?.recordDatabaseOverride(this.dbDomain, this.selectedDbKey, relPath, prevPatch, null)
    const txt = JSON.stringify(this.selectedDbBaseDoc ?? {}, null, 2)
    this.set('dbEditorText', txt)
    this.#cmDb?.setValue(txt)
    this.recomputeDbSparsePreview(txt)
    this.set('dockNotice', `Reverted ${this.selectedDbKey} to vanilla`)
  }

  // --- Script Studio Actions ---
  @action
  async onScriptSearch(e: Event): Promise<void> {
    this.set('scriptSearch', (e.target as HTMLInputElement).value)
    await this.loadScriptCatalog()
  }

  @action
  async selectScript(id: string): Promise<void> {
    await this.loadScriptById(id)
  }

  @action
  createNewScript(): void {
    const id = this.newScriptId.trim().replace(/\.ts$/i, '') || '90002_trigger'
    const src = createStarterTypeScriptScript(id)
    this.set('activeScriptId', id)
    this.set('scriptSource', src)
    this.set('scriptDiagnostics', [])
    this.#cmScript?.setValue(src)
    this.#cmScript?.setDiagnostics([])
    this.set('dockNotice', `Prepared starter TypeScript script ${id}.ts`)
  }

  @action
  async validateAndHotReloadScript(): Promise<void> {
    const code = this.#cmScript?.getValue() ?? this.scriptSource
    const reply = await this.bridge?.studioAuthority?.({
      type: 'editor:reload-script',
      scriptId: this.activeScriptId,
      tsSource: code,
      dryRun: false,
    })
    const diags = reply?.scriptDiagnostics ?? []
    this.set('scriptDiagnostics', diags)
    this.set('scriptEntryPoints', reply?.entryPoints ?? [])
    this.#cmScript?.setDiagnostics(diags)
    this.set(
      'dockNotice',
      reply?.ok !== false
        ? `Script "${this.activeScriptId}" compiled cleanly (entryPoints: [${(reply?.entryPoints ?? []).join(', ')}])`
        : `Compile error: ${reply?.error ?? diags[0]?.message}`,
    )
  }

  @action
  async saveScriptToMod(): Promise<void> {
    if (!this.bridge?.writeText) return
    const code = this.#cmScript?.getValue() ?? this.scriptSource
    const relPath = `scripts/src/${this.activeScriptId}.ts`
    await this.bridge.writeText(relPath, code)
    await this.validateAndHotReloadScript()
    this.set('dockNotice', `Saved & hot-reloaded ${relPath}`)
    await this.loadScriptCatalog()
  }

  // --- Dialogue & Quest Studio Actions ---
  @action
  setDialogueSubTab(tab: 'dialogue' | 'quests'): void {
    this.set('dialogueSubTab', tab)
  }

  @action
  async selectDialogueFile(e: Event): Promise<void> {
    await this.loadDialogueFile((e.target as HTMLSelectElement).value)
  }

  @action
  createNewDialogue(): void {
    const id = Number.parseInt(this.newDialogueId, 10) || 9101
    const slug =
      this.newDialogueNpc
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '') || 'custom'
    const fileName = `${String(id).padStart(5, '0')}${slug}.json`
    const doc = createBlankDialogueDocument(id, this.newDialogueNpc.trim() || 'NPC')
    this.set('activeDialogueFile', fileName)
    this.set('dialogueDoc', doc)
    this.set('simNodeId', 1)
    this.set('dockNotice', `Created dialogue tree ${fileName}`)
  }

  @action
  addDialogueLine(asNpc: boolean): void {
    const maxId = this.dialogueDoc.records.reduce((m, r) => Math.max(m, r.id), 0)
    const nextId = asNpc ? Math.ceil((maxId + 1) / 10) * 10 : maxId + 1
    const newRec: ArcanumDialogueRecord = {
      id: nextId,
      text: asNpc ? 'What else would you ask of me?' : 'Tell me more.',
      femaleText: '',
      iq: asNpc ? '' : '4',
      conditions: '',
      target: 0,
      effects: '',
      rawFields: [
        String(nextId),
        asNpc ? 'What else would you ask of me?' : 'Tell me more.',
        '',
        asNpc ? '' : '4',
        '',
        '0',
        '',
      ],
    }
    this.set('dialogueDoc', {
      ...this.dialogueDoc,
      records: [...this.dialogueDoc.records, newRec],
    })
  }

  @action
  editDialogueField(
    recordId: number,
    field: 'text' | 'femaleText' | 'iq' | 'conditions' | 'target' | 'effects',
    e: Event,
  ): void {
    const val = (e.target as HTMLInputElement).value
    const nextRecords = this.dialogueDoc.records.map(r => {
      if (r.id !== recordId) return r
      const updated = {
        ...r,
        [field]: field === 'target' ? Number.parseInt(val, 10) || 0 : val,
      }
      return {
        ...updated,
        rawFields: [
          String(updated.id),
          updated.text,
          updated.femaleText || updated.text,
          updated.iq ?? '',
          updated.conditions ?? '',
          String(updated.target),
          updated.effects ?? '',
        ],
      }
    })
    this.set('dialogueDoc', { ...this.dialogueDoc, records: nextRecords })
  }

  @action
  deleteDialogueLine(recordId: number): void {
    this.set('dialogueDoc', {
      ...this.dialogueDoc,
      records: this.dialogueDoc.records.filter(r => r.id !== recordId),
    })
  }

  @action
  chooseSimResponse(targetId: number): void {
    if (targetId <= 0) {
      const firstNpc = this.dialogueDoc.records.find(r => isNpcDialogueLine(r))
      this.set('simNodeId', firstNpc?.id ?? 1)
      this.set('dockNotice', 'Conversation ended (target 0) — restarted from greeting.')
      return
    }
    this.set('simNodeId', targetId)
  }

  @action
  async saveDialogueToMod(): Promise<void> {
    if (!this.bridge) return
    const relPath = `dialogue/${this.activeDialogueFile}`
    await this.bridge.writeJson(relPath, this.dialogueDoc)
    await this.bridge.studioAuthority?.({
      type: 'editor:reload-dialogue',
      dialogueId: this.activeDialogueFile.replace(/\.json$/i, ''),
      doc: this.dialogueDoc as unknown as Record<string, unknown>,
    })
    this.set('dockNotice', `Saved & hot-reloaded ${relPath}`)
  }

  @action
  async saveQuestOverride(): Promise<void> {
    if (!this.bridge) return
    const qNum = Number.parseInt(this.questIdInput.trim(), 10)
    if (!Number.isInteger(qNum) || qNum < 1 || qNum > 999999) {
      this.set('dockNotice', 'Quest Numeric ID must be an integer in 1..999999')
      return
    }
    const qId = String(qNum)
    const relPath = buildSparseOverridePath('quests', qId)
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    const patch = {
      $mode: 'create',
      questId: qNum,
      title: this.questTitleInput.trim() || `Quest #${qNum}`,
      description: this.questDescInput.trim(),
    }
    await this.bridge.writeJson(relPath, patch)
    this.controller?.recordDatabaseOverride('quests', qId, relPath, prevPatch, patch)
    if (!this.isDestroying && !this.isDestroyed) {
      this.set('dockNotice', `Saved Quest #${qId} → ${relPath}`)
    }
  }

  // --- Custom Asset Importer Actions ---
  @action
  setAssetTab(tab: 'sprite' | 'portrait' | 'audio'): void {
    this.set('assetTab', tab)
    if (tab === 'sprite') {
      scheduleOnce('afterRender', this, this.renderSpritePivotCanvas)
    }
  }

  private renderSpritePivotCanvas(): void {
    if (this.isDestroying || this.isDestroyed || !this.isAssets || !this.isAssetSprite) return
    const canvas = this.element?.querySelector('[data-we-pivot-canvas]') as HTMLCanvasElement | null
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)

    // Checkerboard dark studio backdrop
    const cell = 12
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        ctx.fillStyle = ((x / cell + y / cell) & 1) === 0 ? '#0f172a' : '#1e293b'
        ctx.fillRect(x, y, cell, cell)
      }
    }

    const originX = Math.round(w * 0.5)
    const originY = Math.round(h * 0.68)

    // Isometric ground diamond reference footprint
    const halfW = this.spriteCategory === 'roof' ? 78 : 39
    const halfH = this.spriteCategory === 'roof' ? 40 : 20
    ctx.beginPath()
    ctx.moveTo(originX, originY - halfH)
    ctx.lineTo(originX + halfW, originY)
    ctx.lineTo(originX, originY + halfH)
    ctx.lineTo(originX - halfW, originY)
    ctx.closePath()
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    const cx = Number.parseInt(this.spriteCenterX, 10) || 0
    const cy = Number.parseInt(this.spriteCenterY, 10) || 0
    const frames = Math.max(1, Number.parseInt(this.spriteFrameCount, 10) || 1)
    const img = this.#previewImg
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      const frameW = Math.max(1, Math.floor(img.naturalWidth / frames))
      const frameH = img.naturalHeight
      ctx.imageSmoothingEnabled = false
      const drawX = originX - cx
      const drawY = originY - cy
      ctx.drawImage(img, 0, 0, frameW, frameH, drawX, drawY, frameW, frameH)
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)'
      ctx.lineWidth = 1
      ctx.strokeRect(drawX + 0.5, drawY + 0.5, frameW, frameH)
    } else {
      ctx.fillStyle = '#94a3b8'
      ctx.font = '11px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('Upload .png — click/drag to tune isometric pivot', originX, 24)
    }

    // Pivot crosshair at (originX, originY)
    ctx.strokeStyle = '#facc15'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(originX - 12, originY)
    ctx.lineTo(originX + 12, originY)
    ctx.moveTo(originX, originY - 12)
    ctx.lineTo(originX, originY + 12)
    ctx.stroke()
    ctx.fillStyle = '#fef08a'
    ctx.font = '11px monospace'
    ctx.textAlign = 'left'
    ctx.fillText(`pivot=(${cx}, ${cy}) · frames=${frames}`, 8, h - 8)
  }

  private updatePivotFromCanvasEvent(e: MouseEvent): void {
    const canvas = e.currentTarget as HTMLCanvasElement | null
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / Math.max(1, rect.width)
    const scaleY = canvas.height / Math.max(1, rect.height)
    const canvasX = (e.clientX - rect.left) * scaleX
    const canvasY = (e.clientY - rect.top) * scaleY
    const originX = Math.round(canvas.width * 0.5)
    const originY = Math.round(canvas.height * 0.68)
    const img = this.#previewImg
    if (img && img.naturalWidth > 0) {
      const curCx = Number.parseInt(this.spriteCenterX, 10) || 0
      const curCy = Number.parseInt(this.spriteCenterY, 10) || 0
      const drawX = originX - curCx
      const drawY = originY - curCy
      const nextCx = Math.round(canvasX - drawX)
      const nextCy = Math.round(canvasY - drawY)
      this.set('spriteCenterX', String(nextCx))
      this.set('spriteCenterY', String(nextCy))
    } else {
      this.set('spriteCenterX', String(Math.round(canvasX - originX + 39)))
      this.set('spriteCenterY', String(Math.round(canvasY - originY + 39)))
    }
    this.renderSpritePivotCanvas()
  }

  @action
  onPivotCanvasDown(e: MouseEvent): void {
    this.#isDraggingPivot = true
    this.updatePivotFromCanvasEvent(e)
  }

  @action
  onPivotCanvasMove(e: MouseEvent): void {
    if (!this.#isDraggingPivot) return
    this.updatePivotFromCanvasEvent(e)
  }

  @action
  onPivotCanvasUp(): void {
    this.#isDraggingPivot = false
  }

  @action
  applyPivotPreset(preset: 'prop-bottom' | 'ground-tile' | 'center'): void {
    const img = this.#previewImg
    const frames = Math.max(1, Number.parseInt(this.spriteFrameCount, 10) || 1)
    const fw = img && img.naturalWidth > 0 ? Math.max(1, Math.floor(img.naturalWidth / frames)) : 78
    const fh = img && img.naturalHeight > 0 ? img.naturalHeight : 40
    if (preset === 'ground-tile') {
      this.set('spriteCenterX', '39')
      this.set('spriteCenterY', '39')
    } else if (preset === 'center') {
      this.set('spriteCenterX', String(Math.round(fw / 2)))
      this.set('spriteCenterY', String(Math.round(fh / 2)))
    } else {
      this.set('spriteCenterX', String(Math.round(fw / 2)))
      this.set('spriteCenterY', String(Math.max(0, fh - 10)))
    }
    this.renderSpritePivotCanvas()
  }

  @action
  async onPngFileSelected(e: Event): Promise<void> {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    const loadSeq = ++this.#pngLoadSeq
    const buf = await file.arrayBuffer()
    if (this.isDestroying || this.isDestroyed || loadSeq !== this.#pngLoadSeq) return
    const bytes = new Uint8Array(buf)
    this.set('pendingPngBytes', bytes)
    this.set('pendingPngFileName', file.name)
    if (this.#previewImgUrl) {
      URL.revokeObjectURL(this.#previewImgUrl)
      this.#previewImgUrl = null
    }
    const blob = new Blob([bytes.slice().buffer], { type: 'image/png' })
    const url = URL.createObjectURL(blob)
    this.#previewImgUrl = url
    const img = new Image()
    img.onload = () => {
      if (this.isDestroying || this.isDestroyed || loadSeq !== this.#pngLoadSeq || this.#previewImgUrl !== url) return
      this.#previewImg = img
      const frames = Math.max(1, Number.parseInt(this.spriteFrameCount, 10) || 1)
      const fw = Math.max(1, Math.floor(img.naturalWidth / frames))
      this.set(
        'spritePreviewDimensions',
        `${img.naturalWidth}×${img.naturalHeight}px (${fw}×${img.naturalHeight} frame)`,
      )
      if (this.spriteCategory === 'tile') {
        this.set('spriteCenterX', '39')
        this.set('spriteCenterY', '39')
      } else {
        this.set('spriteCenterX', String(Math.round(fw / 2)))
        this.set('spriteCenterY', String(Math.max(0, img.naturalHeight - 10)))
      }
      this.renderSpritePivotCanvas()
    }
    img.onerror = () => {
      if (this.isDestroying || this.isDestroyed || loadSeq !== this.#pngLoadSeq) return
      this.#previewImg = null
      if (this.#previewImgUrl === url) {
        URL.revokeObjectURL(url)
        this.#previewImgUrl = null
      }
      this.set('spritePreviewDimensions', 'Invalid PNG preview')
      this.renderSpritePivotCanvas()
    }
    img.src = url
  }

  @action
  previewPendingAudio(): void {
    this.stopAudioPreviewInternal()
    const rawVol = Number.parseInt(this.soundVolume, 10)
    const pct = Number.isFinite(rawVol) ? Math.max(0, Math.min(100, rawVol)) : 85
    const vol = pct / 100
    if (this.pendingAudioBytes && this.pendingAudioBytes.byteLength > 0) {
      const mime = this.soundFormat === 'wav' ? 'audio/wav' : 'audio/ogg'
      const blob = new Blob([this.pendingAudioBytes.slice().buffer], { type: mime })
      const url = URL.createObjectURL(blob)
      this.#audioPreviewUrl = url
      const audio = new Audio(url)
      audio.volume = vol
      audio.onended = () => {
        if (this.#audioPreviewEl === audio) this.stopAudioPreviewInternal()
      }
      audio.onerror = () => {
        if (this.#audioPreviewEl === audio) {
          this.stopAudioPreviewInternal()
          this.set('dockNotice', 'Browser audio decoder could not play this clip')
        }
      }
      this.#audioPreviewEl = audio
      this.set('isAudioPreviewPlaying', true)
      void audio.play().catch(() => {
        if (this.#audioPreviewEl === audio) this.stopAudioPreviewInternal()
      })
      this.set('dockNotice', `Playing "${this.pendingAudioFileName || this.soundIdInput}" (${pct}% vol)`)
      return
    }
    this.playSynthesizedSchemeAudition(this.soundIdInput, vol)
  }

  @action
  auditionSelectedSoundScheme(): void {
    this.stopAudioPreviewInternal()
    let vol = 0.75
    let label = this.selectedDbKey || 'sound-scheme'
    try {
      const parsed = JSON.parse(this.dbEditorText) as Record<string, unknown>
      if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
        vol = Math.max(0, Math.min(1, parsed.volume / 100))
      }
      if (typeof parsed.soundId === 'string' && parsed.soundId.trim()) {
        label = parsed.soundId.trim()
      }
    } catch {
      /* use default volume */
    }
    this.playSynthesizedSchemeAudition(label, vol)
  }

  private playSynthesizedSchemeAudition(label: string, vol: number): void {
    const AudioCtx = globalThis.AudioContext
    if (typeof AudioCtx !== 'function') {
      this.set('dockNotice', 'Web Audio API unavailable in this environment')
      return
    }
    let ctx: AudioContext | null = null
    try {
      ctx = new AudioCtx()
      this.#audioSynthCtx = ctx
      const osc = ctx.createOscillator()
      this.#audioSynthOsc = osc
      const gain = ctx.createGain()
      let hash = 0
      for (let i = 0; i < label.length; i++) hash = (hash * 31 + label.charCodeAt(i)) | 0
      const baseFreq = 220 + (Math.abs(hash) % 320)
      const peakGain = vol <= 0 ? 0.0001 : Math.max(0.005, Math.min(0.4, vol * 0.28))
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(baseFreq, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, ctx.currentTime + 0.16)
      gain.gain.setValueAtTime(peakGain, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.34)
      osc.connect(gain)
      gain.connect(ctx.destination)
      this.set('isAudioPreviewPlaying', true)
      osc.onended = () => {
        if (this.#audioSynthOsc === osc) this.stopAudioPreviewInternal()
      }
      osc.start()
      osc.stop(ctx.currentTime + 0.35)
      this.set('dockNotice', `Auditioning sound scheme "${label}" (${baseFreq} Hz preview cue)`)
    } catch {
      this.stopAudioPreviewInternal()
      this.set('dockNotice', 'Audio preview blocked or unavailable in current session')
    }
  }

  @action
  stopAudioPreview(): void {
    this.stopAudioPreviewInternal()
    this.set('dockNotice', 'Stopped audio preview')
  }

  @action
  async onAudioFileSelected(e: Event): Promise<void> {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    const buf = await file.arrayBuffer()
    this.set('pendingAudioBytes', new Uint8Array(buf))
    this.set('pendingAudioFileName', file.name)
    if (file.name.toLowerCase().endsWith('.wav')) this.set('soundFormat', 'wav')
    else this.set('soundFormat', 'ogg')
  }

  @action
  async importCustomSprite(): Promise<void> {
    if (!this.pendingPngBytes || !this.bridge?.modAssets) {
      this.set('dockNotice', 'Choose a .png file first')
      return
    }
    try {
      const res = (await this.bridge.modAssets.importSpriteAtlas({
        category: this.spriteCategory,
        name: this.spriteName,
        direction: this.spriteDirection,
        pngBytes: this.pendingPngBytes,
        centerX: Number.parseInt(this.spriteCenterX, 10) || 0,
        centerY: Number.parseInt(this.spriteCenterY, 10) || 0,
        deltaX: Number.parseInt(this.spriteDeltaX, 10) || 0,
        deltaY: Number.parseInt(this.spriteDeltaY, 10) || 0,
        frameCount: Number.parseInt(this.spriteFrameCount, 10) || 1,
        frameRate: Number.parseInt(this.spriteFrameRate, 10) || 10,
      })) as { resourcePath: string; width: number; height: number }
      if (this.spriteCategory === 'tile' || this.spriteCategory === 'roof') {
        this.controller?.setSelectedBrush({
          id: res.resourcePath,
          name: this.spriteName,
          kind: this.spriteCategory,
          resourcePath: res.resourcePath,
        })
      }
      this.set('dockNotice', `Imported ${res.width}×${res.height} atlas → ${res.resourcePath}`)
    } catch (err) {
      this.set('dockNotice', `Import failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async importCustomPortrait(): Promise<void> {
    if (!this.pendingPngBytes || !this.bridge?.modAssets) {
      this.set('dockNotice', 'Choose a portrait .png file first')
      return
    }
    try {
      const res = (await this.bridge.modAssets.importPortrait({
        portraitId: this.portraitIdInput,
        pngBytes: this.pendingPngBytes,
      })) as { smallRelPath: string }
      this.set('dockNotice', `Imported portrait → ${res.smallRelPath}`)
    } catch (err) {
      this.set('dockNotice', `Portrait import failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async importCustomAudio(): Promise<void> {
    if (!this.pendingAudioBytes || !this.bridge?.modAssets) {
      this.set('dockNotice', 'Choose an .ogg or .wav file first')
      return
    }
    try {
      const res = (await this.bridge.modAssets.importAudio({
        soundId: this.soundIdInput,
        format: this.soundFormat,
        audioBytes: this.pendingAudioBytes,
        category: this.soundCategory,
        volume: Number.parseInt(this.soundVolume, 10) || 85,
      })) as { audioRelPath: string }
      this.set('dockNotice', `Imported audio & sound scheme → ${res.audioRelPath}`)
    } catch (err) {
      this.set('dockNotice', `Audio import failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  // --- Git History Actions ---
  @action
  setGitDiffMode(mode: 'semantic' | 'unified'): void {
    this.set('gitDiffMode', mode)
  }

  @action
  async pickGitFile(filepath: string): Promise<void> {
    await this.inspectGitFile(filepath)
  }

  @action
  async commitGitChanges(): Promise<void> {
    if (!this.bridge?.modGit) return
    try {
      if (this.controller && this.controller.getSnapshot().dirtyCount > 0) {
        await this.controller.saveDirty()
      }
      const res = (await this.bridge.modGit.commit(this.gitCommitMsg, this.gitAuthorName)) as { oid: string }
      this.set('gitCommitMsg', '')
      this.set('dockNotice', `Committed ${res.oid.slice(0, 7)} on branch ${this.gitBranch ?? 'main'}`)
      await this.refreshGit()
    } catch (err) {
      this.set('dockNotice', `Commit failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async discardGitFile(filepath: string): Promise<void> {
    if (!this.bridge?.modGit) return
    await this.bridge.modGit.restoreFile(filepath)
    this.set('dockNotice', `Restored ${filepath} to HEAD`)
    await this.refreshGit()
  }

  @action
  async createGitBranch(): Promise<void> {
    if (!this.bridge?.modGit || !this.newBranchInput.trim()) return
    try {
      await this.bridge.modGit.createBranch(this.newBranchInput.trim(), true)
      this.set('dockNotice', `Switched to new branch "${this.newBranchInput.trim()}"`)
      this.set('newBranchInput', '')
      await this.refreshGit()
    } catch (err) {
      this.set('dockNotice', `Branch error: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async switchGitBranch(e: Event): Promise<void> {
    const branch = (e.target as HTMLSelectElement).value
    if (!branch || !this.bridge?.modGit) return
    await this.bridge.modGit.switchBranch(branch)
    this.set('dockNotice', `Checked out branch "${branch}"`)
    await this.refreshGit()
  }

  @action
  async createGitTag(): Promise<void> {
    if (!this.bridge?.modGit || !this.newTagInput.trim()) return
    try {
      await this.bridge.modGit.createTag(this.newTagInput.trim())
      this.set('dockNotice', `Created Git tag "${this.newTagInput.trim()}"`)
      this.set('newTagInput', '')
      await this.refreshGit()
    } catch (err) {
      this.set('dockNotice', `Tag error: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async checkoutGitCommit(oid: string): Promise<void> {
    if (!this.bridge?.modGit) return
    await this.bridge.modGit.checkoutCommit(oid)
    this.set('dockNotice', `Checked out commit ${oid.slice(0, 7)}`)
    await this.refreshGit()
  }

  // --- Mod Manager Actions ---
  @action
  async createModWorkspace(): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws) return
    try {
      const mod = await ws.create({
        id: this.newModSlug,
        name: this.newModName,
        author: this.newModAuthor,
        description: this.newModDesc,
        entryMapId: this.controller?.getMapId() || 'Arcanum1-024-fixed',
      })
      await this.controller?.refreshWorkspaceMeta()
      this.set('dockNotice', `Created & activated mod workspace "${mod.name}" (${mod.id})`)
      await this.refreshMods()
    } catch (err) {
      this.set('dockNotice', `Create mod failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async activateStudioMod(modId: string): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws) return
    await ws.setActive(modId)
    await this.controller?.refreshWorkspaceMeta()
    this.set('dockNotice', `Active Studio workspace → ${modId}`)
    await this.refreshMods()
  }

  @action
  async toggleModEnabled(mod: ActiveModDescriptor): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws) return
    await ws.setEnabled(mod.id, !mod.enabled)
    await this.refreshMods()
  }

  @action
  async moveModOrder(index: number, delta: -1 | 1): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws) return
    const target = index + delta
    if (target < 0 || target >= this.modsList.length) return
    const ids = this.modsList.map(m => m.id)
    const tmp = ids[index]!
    ids[index] = ids[target]!
    ids[target] = tmp
    await ws.reorder(ids)
    await this.refreshMods()
  }

  @action
  async exportModOamod(mod: ActiveModDescriptor): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws?.exportPackage) return
    try {
      if (this.controller && this.controller.getSnapshot().dirtyCount > 0) {
        await this.controller.saveDirty()
      }
      const res = await ws.exportPackage(mod.id)
      this.set(
        'dockNotice',
        `Exported ${res.entryCount} entries (${Math.round(res.byteLength / 1024)} KiB) → ${res.outPath}`,
      )
    } catch (err) {
      this.set('dockNotice', `Export failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  @action
  async browseImportOamod(): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws?.pickOamodFile) return
    const res = await ws.pickOamodFile()
    if (!res.canceled && res.filePath) {
      this.set('importArchivePath', res.filePath)
    }
  }

  @action
  async openModsFolder(): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws?.openModsFolder) return
    const res = await ws.openModsFolder()
    this.set('dockNotice', res.ok ? `Opened mods folder: ${res.path}` : `Open folder failed: ${res.error ?? 'unknown'}`)
  }

  @action
  async importModOamod(): Promise<void> {
    const ws = this.bridge?.modWorkspaces
    if (!ws?.importPackage || !this.importArchivePath.trim()) return
    try {
      const imported = await ws.importPackage(this.importArchivePath.trim(), this.importUnpackWorkspace)
      await this.controller?.refreshWorkspaceMeta()
      this.set('dockNotice', `Imported "${imported.name}" (${imported.kind})`)
      this.set('importArchivePath', '')
      await this.refreshMods()
    } catch (err) {
      this.set('dockNotice', `Import rejected: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  // --- AI & Perception Studio Actions ---
  @action
  onAiSearchInput(e: Event): void {
    this.set('aiSearch', (e.target as HTMLInputElement).value)
  }

  @action
  selectAiPacket(packetId: number): void {
    this.set('selectedAiPacketId', packetId)
  }

  @action
  async onTuneAiNumberField(key: AiPacketFieldKey, e: Event): Promise<void> {
    const raw = Number.parseInt((e.target as HTMLInputElement).value, 10)
    if (!Number.isFinite(raw)) return
    const spec = AI_PACKET_FIELD_GROUPS.flatMap(g => g.fields).find(f => f.key === key)
    const clamped = Math.max(spec?.min ?? -1000, Math.min(spec?.max ?? 1000, raw))
    const updated = await this.controller?.tuneAiPacket(this.selectedAiPacketId, { [key]: clamped })
    if (this.controller && !this.isDestroying && !this.isDestroyed) {
      this.set('aiPackets', [...this.controller.getAiPacketCatalog()])
      if (updated) {
        this.set(
          'dockNotice',
          `Updated Packet #${updated.id} (${key}=${clamped}) → db-overrides/ai-packets/${updated.id}.json`,
        )
      }
    }
  }

  @action
  async onTuneAiBoolField(key: AiPacketFieldKey, e: Event): Promise<void> {
    const checked = (e.target as HTMLInputElement).checked
    const updated = await this.controller?.tuneAiPacket(this.selectedAiPacketId, { [key]: checked })
    if (this.controller && !this.isDestroying && !this.isDestroyed) {
      this.set('aiPackets', [...this.controller.getAiPacketCatalog()])
      if (updated) {
        this.set('dockNotice', `Hot-patched Packet #${updated.id} (${key}=${checked})`)
      }
    }
  }

  @action
  async onUpdateAiPacketName(e: Event): Promise<void> {
    const name = (e.target as HTMLInputElement).value.trim()
    if (!name) return
    await this.controller?.tuneAiPacket(this.selectedAiPacketId, { name })
    if (this.controller && !this.isDestroying && !this.isDestroyed) {
      this.set('aiPackets', [...this.controller.getAiPacketCatalog()])
      this.set('dockNotice', `Renamed AI Packet #${this.selectedAiPacketId} → "${name}"`)
    }
  }

  @action
  async cloneCurrentAiPacket(): Promise<void> {
    const parsedId = Number.parseInt(this.cloneAiPacketId.trim(), 10)
    if (!Number.isInteger(parsedId) || parsedId < 0 || parsedId > 4096) {
      this.set('dockNotice', 'Custom AI Packet ID must be an integer between 0 and 4096')
      return
    }
    const newId = parsedId
    const src = this.activeAiPacket
    const clonedPatch: Record<string, unknown> = {
      ...src,
      id: newId,
      name: this.cloneAiPacketName.trim() || `${src.name} (Copy)`,
      category: 'custom',
    }
    await this.controller?.tuneAiPacket(newId, clonedPatch)
    if (this.controller && !this.isDestroying && !this.isDestroyed) {
      this.set('aiPackets', [...this.controller.getAiPacketCatalog()])
      this.set('selectedAiPacketId', newId)
      this.set('dockNotice', `Cloned AI Packet #${newId} → db-overrides/ai-packets/${newId}.json`)
    }
  }

  @action
  async revertCurrentAiPacket(): Promise<void> {
    await this.controller?.tuneAiPacket(this.selectedAiPacketId, null)
    if (this.controller && !this.isDestroying && !this.isDestroyed) {
      this.set('aiPackets', [...this.controller.getAiPacketCatalog()])
      this.set('dockNotice', `Reverted AI Packet #${this.selectedAiPacketId} to vanilla`)
    }
  }

  @action
  assignAiPacketToSelectedNpc(): void {
    if (!this.snapshot?.selection || this.snapshot.selection.kind !== 'entity') {
      this.set('dockNotice', 'Select an NPC on the map first to assign this AI Packet')
      return
    }
    this.controller?.updateSelectedProperty('Npc.aiPacket', this.selectedAiPacketId)
    this.set(
      'dockNotice',
      `Assigned AI Packet #${this.selectedAiPacketId} (${this.activeAiPacket.name}) to ${this.snapshot.selection.label}`,
    )
  }

  @action
  async triggerAiSandbox(mode: 'spawn-dummy' | 'provoke' | 'calm'): Promise<void> {
    const ok = await this.controller?.runAiSandboxAction(mode)
    if (!this.isDestroying && !this.isDestroyed) {
      if (!ok) {
        this.set('dockNotice', `Sandbox action "${mode}" failed (select an NPC first or verify Studio Authority)`)
        return
      }
      this.set(
        'dockNotice',
        mode === 'spawn-dummy'
          ? 'Spawned combat test dummy near cursor'
          : mode === 'provoke'
            ? 'Provoked selected NPC into live combat evaluation'
            : 'Calmed NPC hostility & restored peaceful schedule',
      )
    }
  }

  @action
  toggleLiveSimFromAiDock(): void {
    void this.controller?.toggleLiveDockedSimulation()
  }

  // --- Phase 3: Quests, Procedural Bounties & Overland Random Encounters Actions ---

  private async refreshQuestEncounterStudio(): Promise<void> {
    const snap = (await this.controller?.refreshModdableRulesRegistry().catch(() => null)) ?? getActiveModdableRules()
    if (this.isDestroying || this.isDestroyed) return

    this.set('questCatalogItems', [...snap.questsList])
    const curQuest = snap.questsById[this.selectedQuestId] ?? snap.questsList[0]
    if (curQuest) {
      this.set('selectedQuestId', curQuest.questId)
      this.set('editQuestDraft', structuredClone(curQuest))
    }

    this.set('bountyTemplates', [...snap.questTemplatesList])
    const curTpl = snap.questTemplatesById[this.selectedTemplateId] ?? snap.questTemplatesList[0]
    if (curTpl) {
      this.set('selectedTemplateId', curTpl.id)
      this.set('editTemplateDraft', structuredClone(curTpl))
      if (!this.rolledQuestSample) {
        this.set('rolledQuestSample', rollProceduralQuestFromTemplate({ template: curTpl, seed: 188501 }))
      }
    }

    this.set('encounterItems', [...snap.encountersList])
    const curEnc = snap.encountersById[this.selectedEncounterId] ?? snap.encountersList[0]
    if (curEnc) {
      this.set('selectedEncounterId', curEnc.id)
      this.set('editEncounterDraft', structuredClone(curEnc))
    }

    this.set('overlandPinItems', [...snap.overlandLocationsList])
  }

  @action
  setQuestStudioTab(tab: 'quests' | 'bounties' | 'encounters'): void {
    this.set('questStudioTab', tab)
  }

  @action
  onQuestCatalogSearch(e: Event): void {
    this.set('questCatalogSearch', (e.target as HTMLInputElement).value)
  }

  @action
  selectQuestCatalogItem(qId: number): void {
    const found = this.questCatalogItems.find(q => q.questId === qId)
    if (!found) return
    this.set('selectedQuestId', found.questId)
    this.set('editQuestDraft', structuredClone(found))
    this.set('lastLiveQuestTransition', null)
  }

  @action
  updateQuestDraftField(field: string, e: Event): void {
    const target = e.target as HTMLInputElement | HTMLTextAreaElement
    const rawVal = target.type === 'checkbox' ? (target as HTMLInputElement).checked : target.value
    const cur = structuredClone(this.editQuestDraft) as unknown as Record<string, unknown>
    if (field === 'level' || field === 'alignmentDelta') {
      cur[field] = Number(rawVal) || 0
    } else if (field === 'storyStateFloor' || field === 'xpOverride') {
      const str = String(rawVal).trim()
      cur[field] = str === '' ? undefined : Number(str) || 0
    } else if (field === 'isMainArc') {
      cur.isMainArc = Boolean(rawVal)
    } else if (field === 'headlineTitle' || field === 'headlineBody' || field === 'headlineReputation') {
      const prevH = (cur.newspaperHeadline as Record<string, unknown> | undefined) ?? { title: '', body: '' }
      const nextH: Record<string, unknown> = {
        ...prevH,
        ...(field === 'headlineTitle' ? { title: String(rawVal) } : {}),
        ...(field === 'headlineBody' ? { body: String(rawVal) } : {}),
        ...(field === 'headlineReputation' ? { reputation: String(rawVal) } : {}),
      }
      cur.newspaperHeadline = nextH
    } else if (field === 'botchedTitle' || field === 'botchedBody') {
      const prevB = (cur.botchedHeadline as Record<string, unknown> | undefined) ?? { title: '', body: '' }
      cur.botchedHeadline = {
        ...prevB,
        ...(field === 'botchedTitle' ? { title: String(rawVal) } : {}),
        ...(field === 'botchedBody' ? { body: String(rawVal) } : {}),
      }
    } else {
      cur[field] = rawVal
    }
    const norm = normalizeModdableQuestRecord(cur, this.selectedQuestId, true)
    if (norm) this.set('editQuestDraft', norm)
  }

  @action
  async saveCurrentQuestRecord(): Promise<void> {
    if (!this.bridge) return
    const draft = this.editQuestDraft
    const key = String(draft.questId)
    const relPath = buildSparseOverridePath('quests', key)
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    const payload: Record<string, unknown> = {
      $mode: 'create',
      ...structuredClone(draft),
    }
    delete payload.isModOverride
    await this.bridge.writeJson(relPath, payload)
    this.controller?.recordDatabaseOverride('quests', key, relPath, prevPatch, payload, { autoRefreshRules: false })
    await this.refreshQuestEncounterStudio()
    if (this.isDestroying || this.isDestroyed) return
    this.set('dockNotice', `Saved Quest #${draft.questId} (${draft.title}) → ${relPath}`)
  }

  @action
  async cloneNewQuestRecord(): Promise<void> {
    const newId = Number.parseInt(this.newQuestCloneId.trim(), 10)
    if (!Number.isInteger(newId) || newId < 1 || newId > 999999) {
      this.set('dockNotice', 'Quest ID must be a positive integer (e.g. 910)')
      return
    }
    const cloned = normalizeModdableQuestRecord(
      {
        ...structuredClone(this.editQuestDraft),
        questId: newId,
        title: this.newQuestCloneTitle.trim() || `Custom Quest #${newId}`,
      },
      newId,
      true,
    )
    if (!cloned) return
    this.set('selectedQuestId', newId)
    this.set('editQuestDraft', cloned)
    await this.saveCurrentQuestRecord()
  }

  @action
  async revertCurrentQuestRecord(): Promise<void> {
    if (!this.bridge) return
    const key = String(this.selectedQuestId)
    const relPath = buildSparseOverridePath('quests', key)
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    await this.bridge.deleteFile(relPath, false)
    this.controller?.recordDatabaseOverride('quests', key, relPath, prevPatch, null, { autoRefreshRules: false })
    await this.refreshQuestEncounterStudio()
    if (this.isDestroying || this.isDestroyed) return
    this.set('dockNotice', `Reverted Quest #${key} to base data/rules/quests.json`)
  }

  @action
  async testLiveQuestState(state: number): Promise<void> {
    const reply = await this.bridge?.studioAuthority?.({
      type: 'editor:set-quest-state',
      questId: this.selectedQuestId,
      state,
      forceRedeem: true,
    })
    if (this.isDestroying || this.isDestroyed) return
    if (reply?.ok && reply.questStateReport) {
      this.set('lastLiveQuestTransition', reply.questStateReport)
      this.set(
        'dockNotice',
        `Live Quest #${this.selectedQuestId} → ${reply.questStateReport.status.toUpperCase()} (+${reply.questStateReport.xpAwarded} XP, ΔAlign ${reply.questStateReport.alignmentDelta})`,
      )
    } else {
      this.set('dockNotice', `Live quest test failed: ${reply?.error ?? 'Studio Authority unavailable'}`)
    }
  }

  // --- Procedural / Random Quest Templates ---
  @action
  onBountySearch(e: Event): void {
    this.set('bountySearch', (e.target as HTMLInputElement).value)
  }

  @action
  selectBountyTemplate(id: string): void {
    const found = this.bountyTemplates.find(t => t.id === id)
    if (!found) return
    this.set('selectedTemplateId', found.id)
    this.set('editTemplateDraft', structuredClone(found))
    this.set('rolledQuestSample', rollProceduralQuestFromTemplate({ template: found }))
  }

  @action
  updateTemplateField(field: string, e: Event): void {
    const target = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    const rawVal = target.type === 'checkbox' ? (target as HTMLInputElement).checked : target.value
    const cur = structuredClone(this.editTemplateDraft) as unknown as Record<string, unknown>
    if (
      field === 'cooldownHours' ||
      field === 'timeLimitHours' ||
      field === 'heroLevelMin' ||
      field === 'heroLevelMax' ||
      field === 'alignmentDelta' ||
      field === 'xpLevelOffset'
    ) {
      cur[field] = Number(rawVal) || 0
    } else if (field === 'goldMin' || field === 'goldMax') {
      const [g0, g1] = this.editTemplateDraft.rewardGoldRange
      cur.rewardGoldRange = field === 'goldMin' ? [Number(rawVal) || 0, g1] : [g0, Number(rawVal) || 0]
    } else if (field === 'regionsCsv') {
      cur.regions = String(rawVal)
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
    } else {
      cur[field] = rawVal
    }
    const norm = normalizeRandomQuestTemplate(cur, this.selectedTemplateId, true)
    if (norm) {
      this.set('editTemplateDraft', norm)
      this.set('rolledQuestSample', rollProceduralQuestFromTemplate({ template: norm }))
    }
  }

  @action
  addTemplateTargetRow(): void {
    const label = this.newTargetLabel.trim()
    if (!label) return
    const nextPool: RandomQuestTargetOption[] = [
      ...this.editTemplateDraft.targetPool,
      {
        label,
        prototypeId: Math.max(1, Number.parseInt(this.newTargetProtoId, 10) || 8041),
        locationHint: this.newTargetHint.trim() || 'hidden cache',
        weight: Math.max(1, Number.parseInt(this.newTargetWeight, 10) || 25),
      },
    ]
    const norm = normalizeRandomQuestTemplate(
      { ...structuredClone(this.editTemplateDraft), targetPool: nextPool },
      this.selectedTemplateId,
      true,
    )
    if (norm) {
      this.set('editTemplateDraft', norm)
      this.set('rolledQuestSample', rollProceduralQuestFromTemplate({ template: norm }))
    }
  }

  @action
  removeTemplateTargetRow(idx: number): void {
    const nextPool = this.editTemplateDraft.targetPool.filter((_, i) => i !== idx)
    if (nextPool.length === 0) return
    const norm = normalizeRandomQuestTemplate(
      { ...structuredClone(this.editTemplateDraft), targetPool: nextPool },
      this.selectedTemplateId,
      true,
    )
    if (norm) this.set('editTemplateDraft', norm)
  }

  @action
  rollSampleRandomQuest(): void {
    const sample = rollProceduralQuestFromTemplate({
      template: this.editTemplateDraft,
      seed: Math.floor(Math.random() * 1_000_000_000),
    })
    this.set('rolledQuestSample', sample)
  }

  @action
  toggleRolledDumbPreview(): void {
    this.set('rolledQuestDumbPreview', !this.rolledQuestDumbPreview)
  }

  @action
  async saveCurrentBountyTemplate(): Promise<void> {
    if (!this.bridge) return
    const draft = this.editTemplateDraft
    const relPath = buildSparseOverridePath('quest-templates', draft.id)
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    const payload: Record<string, unknown> = { $mode: 'create', ...structuredClone(draft) }
    delete payload.isModOverride
    await this.bridge.writeJson(relPath, payload)
    this.controller?.recordDatabaseOverride('quest-templates', draft.id, relPath, prevPatch, payload, {
      autoRefreshRules: false,
    })
    await this.refreshQuestEncounterStudio()
    if (this.isDestroying || this.isDestroyed) return
    this.set('dockNotice', `Saved procedural quest template "${draft.id}" → ${relPath}`)
  }

  @action
  async createNewBountyTemplate(): Promise<void> {
    const slug = this.newTemplateSlug.trim().replace(/[^A-Za-z0-9_-]/g, '-') || 'custom-bounty'
    const norm = normalizeRandomQuestTemplate(
      { ...structuredClone(this.editTemplateDraft), id: slug, name: `Custom Contract (${slug})` },
      slug,
      true,
    )
    if (!norm) return
    this.set('selectedTemplateId', norm.id)
    this.set('editTemplateDraft', norm)
    await this.saveCurrentBountyTemplate()
  }

  @action
  async injectRolledQuestIntoLiveSim(): Promise<void> {
    const sample = this.rolledQuestSample ?? rollProceduralQuestFromTemplate({ template: this.editTemplateDraft })
    if (!sample || !this.bridge) return
    const key = String(sample.questId)
    const relPath = buildSparseOverridePath('quests', key)
    const payload: Record<string, unknown> = {
      $mode: 'create',
      questId: sample.questId,
      title: sample.title,
      dumbTitle: sample.dumbTitle,
      description: sample.description,
      dumbDescription: sample.dumbDescription,
      region: sample.region,
      level: sample.level,
      xpOverride: sample.xpReward,
      alignmentDelta: sample.alignmentDelta,
      repeatable: true,
    }
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    await this.bridge.writeJson(relPath, payload)
    this.controller?.recordDatabaseOverride('quests', key, relPath, prevPatch, payload, { autoRefreshRules: false })
    await this.refreshQuestEncounterStudio()
    const reply = await this.bridge.studioAuthority?.({
      type: 'editor:set-quest-state',
      questId: sample.questId,
      state: 2,
      forceRedeem: true,
    })
    if (!this.isDestroying && !this.isDestroyed) {
      this.set(
        'dockNotice',
        reply?.ok
          ? `Injected & Accepted Rolled Quest #${sample.questId}: "${sample.title}"`
          : `Saved Rolled Quest #${sample.questId} → ${relPath}`,
      )
    }
  }

  // --- Overland Random Encounters & World Map Pins ---
  @action
  onEncounterSearch(e: Event): void {
    this.set('encounterSearch', (e.target as HTMLInputElement).value)
  }

  @action
  selectEncounterItem(id: string): void {
    const found = this.encounterItems.find(e => e.id === id)
    if (!found) return
    this.set('selectedEncounterId', found.id)
    this.set('editEncounterDraft', structuredClone(found))
  }

  @action
  updateEncounterField(field: string, e: Event): void {
    const target = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    const rawVal = target.type === 'checkbox' ? (target as HTMLInputElement).checked : target.value
    const cur = structuredClone(this.editEncounterDraft) as unknown as Record<string, unknown>
    if (
      field === 'priority' ||
      field === 'weight' ||
      field === 'minDistanceWorld' ||
      field === 'storyStateMin' ||
      field === 'storyStateMax' ||
      field === 'heroLevelMin' ||
      field === 'heroLevelMax'
    ) {
      cur[field] = Number(rawVal) || 0
    } else if (field === 'bonusRollChance') {
      cur.bonusRollChance = Number(rawVal) || 0
    } else if (field === 'suppressedProtosCsv') {
      cur.suppressedByEquippedPrototypes = String(rawVal)
        .split(',')
        .map(s => Number.parseInt(s.trim(), 10))
        .filter(n => Number.isInteger(n) && n > 0)
    } else {
      cur[field] = rawVal
    }
    const norm = normalizeOverlandEncounter(cur, this.selectedEncounterId, true)
    if (norm) this.set('editEncounterDraft', norm)
  }

  @action
  toggleEncounterBiome(biome: ModdableTravelTerrain): void {
    const cur = this.editEncounterDraft.biomes
    const next = cur.includes(biome) ? cur.filter(b => b !== biome) : [...cur, biome]
    if (next.length === 0) return
    const norm = normalizeOverlandEncounter(
      { ...structuredClone(this.editEncounterDraft), biomes: next },
      this.selectedEncounterId,
      true,
    )
    if (norm) this.set('editEncounterDraft', norm)
  }

  @action
  addEncounterSquadRow(): void {
    const label = this.newSquadLabel.trim()
    if (!label) return
    const nextSquad: OverlandEncounterSquadMember[] = [
      ...this.editEncounterDraft.squad,
      {
        label,
        prototypeId: Math.max(1, Number.parseInt(this.newSquadProtoId, 10) || 28050),
        level: Math.max(1, Math.min(50, Number.parseInt(this.newSquadLevel, 10) || 5)),
        countMin: Math.max(1, Number.parseInt(this.newSquadCountMin, 10) || 1),
        countMax: Math.max(1, Number.parseInt(this.newSquadCountMax, 10) || 2),
        aiPacketId: Math.max(0, Number.parseInt(this.newSquadAiPacketId, 10) || 1),
      },
    ]
    const norm = normalizeOverlandEncounter(
      { ...structuredClone(this.editEncounterDraft), squad: nextSquad },
      this.selectedEncounterId,
      true,
    )
    if (norm) this.set('editEncounterDraft', norm)
  }

  @action
  removeEncounterSquadRow(idx: number): void {
    const nextSquad = this.editEncounterDraft.squad.filter((_, i) => i !== idx)
    if (nextSquad.length === 0) return
    const norm = normalizeOverlandEncounter(
      { ...structuredClone(this.editEncounterDraft), squad: nextSquad },
      this.selectedEncounterId,
      true,
    )
    if (norm) this.set('editEncounterDraft', norm)
  }

  @action
  addEncounterLootRow(): void {
    const label = this.newLootLabel.trim()
    if (!label) return
    const nextLoot: OverlandEncounterLootEntry[] = [
      ...this.editEncounterDraft.lootTable,
      {
        label,
        prototypeId: Math.max(1, Number.parseInt(this.newLootProtoId, 10) || 6001),
        dropChance: Math.max(0, Math.min(1, Number(this.newLootChance) || 1)),
        quantityMin: 1,
        quantityMax: 1,
      },
    ]
    const norm = normalizeOverlandEncounter(
      { ...structuredClone(this.editEncounterDraft), lootTable: nextLoot },
      this.selectedEncounterId,
      true,
    )
    if (norm) this.set('editEncounterDraft', norm)
  }

  @action
  removeEncounterLootRow(idx: number): void {
    const nextLoot = this.editEncounterDraft.lootTable.filter((_, i) => i !== idx)
    const norm = normalizeOverlandEncounter(
      { ...structuredClone(this.editEncounterDraft), lootTable: nextLoot },
      this.selectedEncounterId,
      true,
    )
    if (norm) this.set('editEncounterDraft', norm)
  }

  @action
  async saveCurrentEncounterRecord(): Promise<void> {
    if (!this.bridge) return
    const draft = this.editEncounterDraft
    const relPath = buildSparseOverridePath('encounters', draft.id)
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    const payload: Record<string, unknown> = { $mode: 'create', ...structuredClone(draft) }
    delete payload.isModOverride
    await this.bridge.writeJson(relPath, payload)
    this.controller?.recordDatabaseOverride('encounters', draft.id, relPath, prevPatch, payload, {
      autoRefreshRules: false,
    })
    await this.refreshQuestEncounterStudio()
    if (this.isDestroying || this.isDestroyed) return
    this.set('dockNotice', `Saved Overland Encounter "${draft.id}" → ${relPath}`)
  }

  @action
  async createNewEncounterRecord(): Promise<void> {
    const slug = this.newEncounterSlug.trim().replace(/[^A-Za-z0-9_-]/g, '-') || 'custom-ambush'
    const norm = normalizeOverlandEncounter(
      {
        ...structuredClone(this.editEncounterDraft),
        id: slug,
        title: `Custom Ambush (${slug})`,
        priority: 50,
      },
      slug,
      true,
    )
    if (!norm) return
    this.set('selectedEncounterId', norm.id)
    this.set('editEncounterDraft', norm)
    await this.saveCurrentEncounterRecord()
  }

  @action
  async revertCurrentEncounterRecord(): Promise<void> {
    if (!this.bridge) return
    const key = this.selectedEncounterId
    const relPath = buildSparseOverridePath('encounters', key)
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    await this.bridge.deleteFile(relPath, false)
    this.controller?.recordDatabaseOverride('encounters', key, relPath, prevPatch, null, { autoRefreshRules: false })
    await this.refreshQuestEncounterStudio()
    if (this.isDestroying || this.isDestroyed) return
    this.set('dockNotice', `Reverted Encounter "${key}" to base data/rules/overland_encounters.json`)
  }

  @action
  updateSimParam(field: 'simDistanceWorld' | 'simStoryState' | 'simProwlingRanks' | 'simPerception', e: Event): void {
    this.set(field, Number((e.target as HTMLInputElement).value) || 0)
  }

  @action
  toggleSimDisguise(e: Event): void {
    this.set('simDisguiseEquipped', (e.target as HTMLInputElement).checked)
  }

  @action
  async spawnActiveEncounterInLiveSim(): Promise<void> {
    await this.saveCurrentEncounterRecord()
    const reply = await this.bridge?.studioAuthority?.({
      type: 'editor:spawn-encounter-preview',
      encounterId: this.selectedEncounterId,
      tile: this.snapshot?.cursorTile,
      provoke: true,
    })
    if (!this.isDestroying && !this.isDestroyed) {
      if (reply?.ok) {
        const count = reply.spawnedEncounterEntityIds?.length ?? 0
        this.set(
          'dockNotice',
          `Spawned "${this.editEncounterDraft.title}" (${count} hostile units) on canvas — Shift+F5 restores baseline`,
        )
      } else {
        this.set('dockNotice', `Spawn preview failed: ${reply?.error ?? 'Studio Authority unavailable'}`)
      }
    }
  }

  @action
  async addCustomOverlandPin(): Promise<void> {
    if (!this.bridge) return
    const slug = this.newPinId.trim().replace(/[^A-Za-z0-9:_-]/g, '-') || 'loc:custom-pin'
    const pin = normalizeOverlandLocation(
      {
        id: slug,
        name: this.newPinName.trim() || slug,
        x: Number.parseInt(this.newPinX, 10) || 1200,
        y: Number.parseInt(this.newPinY, 10) || 1400,
        mapId: this.snapshot?.mapId ?? 'Arcanum1-024-fixed',
        terrain: this.newPinTerrain,
        discoveredByDefault: true,
        urbanPassTime: false,
      },
      slug,
      true,
    )
    if (!pin) return
    const relPath = buildSparseOverridePath('overland-locations', pin.id)
    const payload: Record<string, unknown> = { $mode: 'create', ...pin }
    delete payload.isModOverride
    const prevPatch = await this.bridge.readJson<Record<string, unknown>>(relPath).catch(() => null)
    await this.bridge.writeJson(relPath, payload)
    this.controller?.recordDatabaseOverride('overland-locations', pin.id, relPath, prevPatch, payload, {
      autoRefreshRules: false,
    })
    await this.refreshQuestEncounterStudio()
    if (this.isDestroying || this.isDestroyed) return
    this.set('dockNotice', `Added World Map Pin "${pin.name}" (${pin.x}, ${pin.y}) → ${relPath}`)
  }
}

setComponentTemplate(template, WorldedStudioDockComponent)
export default WorldedStudioDockComponent
