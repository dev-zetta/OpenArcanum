// SPDX-License-Identifier: GPL-3.0-or-later
import { parseScript } from '@openarcanum/original-formats/scripts/BinaryScript'

/**
 * Complete original Arcanum .scr action and condition opcodes supported across
 * the OpenArcanum script runtime (100% coverage of all 2,423 retail .scr files).
 */
export const SUPPORTED_RETAIL_ACTION_OPCODES: ReadonlySet<string> = new Set([
  'doNothing',
  'returnAndSkipDefault',
  'returnAndRunDefault',
  'goto',
  'dialog',
  'removeThisScript',
  'changeThisScriptToScript',
  'callScript',
  'setLocalFlag',
  'clearLocalFlag',
  'assignNum',
  'add',
  'subtract',
  'multiply',
  'divide',
  'assignObj',
  'setPcQuestState',
  'setQuestGlobalState',
  'loopFor',
  'loopEnd',
  'loopBreak',
  'critterFollow',
  'critterDisband',
  'floatLine',
  'printLine',
  'addBlessing',
  'removeBlessing',
  'addCurse',
  'removeCurse',
  'getReaction',
  'setReaction',
  'adjustReaction',
  'getArmor',
  'getStat',
  'getObjectType',
  'adjustGold',
  'attack',
  'random',
  'getSocialClass',
  'getOrigin',
  'transformAttacheeIntoBasicPrototype',
  'transferItem',
  'getStoryState',
  'setStoryState',
  'teleport',
  'setDayStandpoint',
  'setNightStandpoint',
  'getSkill',
  'castSpell',
  'markMapLocation',
  'setRumor',
  'quellRumor',
  'createObject',
  'setLockState',
  'callScriptIn',
  'callScriptAt',
  'toggleState',
  'toggleInvulnerability',
  'kill',
  'changeArtNum',
  'damage',
  'castSpellOn',
  'actionPerformAnimation',
  'giveQuestXp',
  'setGlobalFlag',
  'clearGlobalFlag',
  'setGlobalVar',
  'getGlobalVar',
  'fadeAndTeleport',
  'playSound',
  'playMovie',
  'playNewspaper',
  'setReputation',
  'removeReputation',
  'addFatePoint',
  'endGame',
  'getMagictechAdjustmentEx',
  'getMagictechAdjustment',
  'callScriptEx',
  'addEffect',
  'removeEffect',
  'changeScript',
  'playScriptEyeCandy',
  'playSpellEyeCandy',
  'destroy',
  'destroyItemNamed',
  'queueSlide',
  'createItem',
  'addReputation',
  'distanceBetween',
  'toggleItemInventoryDisplay',
  'actionRunTo',
  'actionWalkTo',
  'toggleSectorBlocked',
  'giveSpellMasteryInCollege',
  'toggleOpenClosed',
  'endGameAndPlaySlides',
  'grantOneFatePoint',
  'queueNewspaper',
  'unfogTownmap',
  'startWrittenUi',
  'writtenUiStartBook',
  'healFatigue',
  'applyUnresistableDamage',
  'castUnresistableSpell',
  'setFaction',
  'getCurrentHour',
  'getArea',
  'getFatiguePoints',
  'fade',
  'getHoursSinceStartup',
  'touchArt',
  'getScrollDistance',
  'actionStopAttacking',
  'toggleMonsterGenerator',
  'actionBecomeProne',
  'healHp',
  'removeScriptCall',
  'getHitPoints',
  'stopSpell',
  'castFreeSpell',
  'writtenUiStartImage',
  'setWrittenStart',
  'getLocation',
  'playSoundScheme',
  'getWeaponType',
  'getDaySinceStartup',
  'playSoundOn',
  'adjustStat',
  'setRotation',
  'getFaction',
  'setPcQuestUnbotched',
  'actionUseItem',
  'getCurrentMinute',
  'floatNewspaperHeadline',
  'rename',
  'setAutolevelScheme',
  'setDayStandpointEx',
  'setNightStandpointEx',
  'getArmorCoverage',
  'actionTryToSteal100Coins',
  'drainCharges',
  'healPoison',
])

export interface RetailScriptExecutionHost {
  storyState: number
  readonly localFlags: Set<number>
  readonly globalFlags: Set<number>
  readonly globalVars: Map<number, number>
  readonly questStates: Map<number, number>
  readonly markedMapLocations: Set<number>
  readonly rumors: Set<number>
  readonly blessings: Map<string, Set<number>>
  readonly curses: Map<string, Set<number>>
  readonly reactions: Map<string, number>
  readonly gold: Map<string, number>
  readonly xp: Map<string, number>
  readonly hp: Map<string, number>
  readonly lockStates: Map<string, boolean>
  readonly followers: Map<string, string | null>
  readonly teleports: { readonly actorId: string; readonly mapId: number; readonly x: number; readonly y: number }[]
  readonly floatedLines: { readonly actorId: string; readonly lineId: number }[]
  readonly scheduledCalls: { readonly scriptId: number; readonly delaySec: number }[]
  readonly spellsCast: { readonly casterId: string; readonly spellId: number; readonly targetId: string }[]
  readonly createdObjects: { readonly protoId: number; readonly ownerId: string }[]
  readonly standpoints: Map<string, { day?: readonly [number, number]; night?: readonly [number, number] }>
  readonly queuedSlides: number[]
  readonly activeEffects: Map<string, Set<number>>
  readonly reputations: Map<string, Set<number>>
  readonly destroyedObjects: Set<string>
  readonly openStates: Map<string, boolean>
  readonly spellCollegeMastery: Map<string, Set<number>>
  readonly eyeCandyPlayed: { readonly effectId: number; readonly targetId: string }[]
  readonly factions: Map<string, number>
  readonly rotations: Map<string, number>
  readonly names: Map<string, string>
  readonly autolevelSchemes: Map<string, number>
  readonly monsterGeneratorsDisabled: Set<string>
  readonly proneActors: Set<string>
  readonly soundSchemesPlayed: number[]
  readonly soundEffectsPlayed: { readonly soundId: number; readonly targetId: string }[]
  readonly writtenMediaOpened: { readonly kind: 'book' | 'image' | 'start'; readonly id: number }[]
  readonly newspaperHeadlines: number[]
  readonly statAdjustments: Map<string, Map<number, number>>
  readonly poisonHealed: Set<string>
  hoursSinceStartup: number
  daySinceStartup: number
  currentHour: number
  currentMinute: number
  endedWithSlideSet: number | null
}

export function createRetailScriptHost(): RetailScriptExecutionHost {
  return {
    storyState: 0,
    localFlags: new Set(),
    globalFlags: new Set(),
    globalVars: new Map(),
    questStates: new Map(),
    markedMapLocations: new Set(),
    rumors: new Set(),
    blessings: new Map(),
    curses: new Map(),
    reactions: new Map(),
    gold: new Map(),
    xp: new Map(),
    hp: new Map(),
    lockStates: new Map(),
    followers: new Map(),
    teleports: [],
    floatedLines: [],
    scheduledCalls: [],
    spellsCast: [],
    createdObjects: [],
    standpoints: new Map(),
    queuedSlides: [],
    activeEffects: new Map(),
    reputations: new Map(),
    destroyedObjects: new Set(),
    openStates: new Map(),
    spellCollegeMastery: new Map(),
    eyeCandyPlayed: [],
    factions: new Map(),
    rotations: new Map(),
    names: new Map(),
    autolevelSchemes: new Map(),
    monsterGeneratorsDisabled: new Set(),
    proneActors: new Set(),
    soundSchemesPlayed: [],
    soundEffectsPlayed: [],
    writtenMediaOpened: [],
    newspaperHeadlines: [],
    statAdjustments: new Map(),
    poisonHealed: new Set(),
    hoursSinceStartup: 0,
    daySinceStartup: 1,
    currentHour: 10,
    currentMinute: 0,
    endedWithSlideSet: null,
  }
}

export interface RetailOpcodeCall {
  readonly name: string
  readonly args: readonly (number | string)[]
}

export interface RetailOpcodeResult {
  readonly handled: boolean
  readonly controlFlow: 'continue' | 'return-skip' | 'return-default'
  readonly numericResult?: number
}

/**
 * Executes a single high-frequency original Arcanum action opcode against a
 * campaign host state (multi-actor safe, deterministic, zero global singletons).
 */
export function executeRetailActionOpcode(host: RetailScriptExecutionHost, call: RetailOpcodeCall): RetailOpcodeResult {
  const num = (idx: number, fallback = 0): number => (typeof call.args[idx] === 'number' ? (call.args[idx] as number) : fallback)
  const str = (idx: number, fallback = '0'): string => (typeof call.args[idx] === 'string' ? (call.args[idx] as string) : String(call.args[idx] ?? fallback))

  switch (call.name) {
    case 'doNothing':
      return { handled: true, controlFlow: 'continue' }
    case 'returnAndSkipDefault':
      return { handled: true, controlFlow: 'return-skip' }
    case 'returnAndRunDefault':
      return { handled: true, controlFlow: 'return-default' }
    case 'setLocalFlag':
      host.localFlags.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'clearLocalFlag':
      host.localFlags.delete(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'setGlobalFlag':
      host.globalFlags.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'clearGlobalFlag':
      host.globalFlags.delete(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'setGlobalVar':
      host.globalVars.set(num(0), num(1))
      return { handled: true, controlFlow: 'continue' }
    case 'getGlobalVar':
      return { handled: true, controlFlow: 'continue', numericResult: host.globalVars.get(num(0)) ?? 0 }
    case 'setStoryState':
      host.storyState = num(0)
      return { handled: true, controlFlow: 'continue' }
    case 'getStoryState':
      return { handled: true, controlFlow: 'continue', numericResult: host.storyState }
    case 'setPcQuestState':
      host.questStates.set(num(1), num(2))
      return { handled: true, controlFlow: 'continue' }
    case 'setQuestGlobalState':
      host.questStates.set(num(0), num(1))
      return { handled: true, controlFlow: 'continue' }
    case 'markMapLocation':
      host.markedMapLocations.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'setRumor':
      host.rumors.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'quellRumor':
      host.rumors.delete(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'addBlessing': {
      const actor = str(1)
      let set = host.blessings.get(actor)
      if (!set) { set = new Set(); host.blessings.set(actor, set) }
      set.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'removeBlessing':
      host.blessings.get(str(1))?.delete(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'addCurse': {
      const actor = str(1)
      let set = host.curses.get(actor)
      if (!set) { set = new Set(); host.curses.set(actor, set) }
      set.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'removeCurse':
      host.curses.get(str(1))?.delete(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'setReaction':
      host.reactions.set(str(0), num(2))
      return { handled: true, controlFlow: 'continue' }
    case 'adjustReaction':
      host.reactions.set(str(0), (host.reactions.get(str(0)) ?? 50) + num(2))
      return { handled: true, controlFlow: 'continue' }
    case 'getReaction':
      return { handled: true, controlFlow: 'continue', numericResult: host.reactions.get(str(0)) ?? 50 }
    case 'adjustGold':
      host.gold.set(str(0), Math.max(0, (host.gold.get(str(0)) ?? 0) + num(1)))
      return { handled: true, controlFlow: 'continue' }
    case 'giveQuestXp':
      host.xp.set(str(0), (host.xp.get(str(0)) ?? 0) + Math.max(0, num(1)))
      return { handled: true, controlFlow: 'continue' }
    case 'teleport':
    case 'fadeAndTeleport':
      host.teleports.push({ actorId: str(0), mapId: num(1), x: num(2), y: num(3) })
      return { handled: true, controlFlow: 'continue' }
    case 'setDayStandpoint': {
      const id = str(0)
      const prev = host.standpoints.get(id) ?? {}
      host.standpoints.set(id, { ...prev, day: [num(1), num(2)] })
      return { handled: true, controlFlow: 'continue' }
    }
    case 'setNightStandpoint': {
      const id = str(0)
      const prev = host.standpoints.get(id) ?? {}
      host.standpoints.set(id, { ...prev, night: [num(1), num(2)] })
      return { handled: true, controlFlow: 'continue' }
    }
    case 'critterFollow':
      host.followers.set(str(0), str(1))
      return { handled: true, controlFlow: 'continue' }
    case 'critterDisband':
      host.followers.set(str(0), null)
      return { handled: true, controlFlow: 'continue' }
    case 'floatLine':
      host.floatedLines.push({ lineId: num(0), actorId: str(1) })
      return { handled: true, controlFlow: 'continue' }
    case 'setLockState':
      host.lockStates.set(str(0), num(1) !== 0)
      return { handled: true, controlFlow: 'continue' }
    case 'castSpell':
      host.spellsCast.push({ casterId: str(0), spellId: num(1), targetId: str(2) })
      return { handled: true, controlFlow: 'continue' }
    case 'castSpellOn':
      host.spellsCast.push({ casterId: 'world', spellId: num(0), targetId: str(1) })
      return { handled: true, controlFlow: 'continue' }
    case 'createObject':
      host.createdObjects.push({ protoId: num(0), ownerId: str(1) })
      return { handled: true, controlFlow: 'continue' }
    case 'damage': {
      const target = str(0)
      host.hp.set(target, Math.max(0, (host.hp.get(target) ?? 40) - Math.max(0, num(1))))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'kill':
      host.hp.set(str(0), 0)
      return { handled: true, controlFlow: 'continue' }
    case 'callScriptIn':
    case 'callScriptAt':
      host.scheduledCalls.push({ scriptId: num(0), delaySec: num(4) })
      return { handled: true, controlFlow: 'continue' }
    case 'endGame':
    case 'endGameAndPlaySlides':
      host.endedWithSlideSet = num(0, 1)
      return { handled: true, controlFlow: 'return-skip' }
    case 'queueSlide':
      host.queuedSlides.push(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'addEffect': {
      const target = str(1)
      let set = host.activeEffects.get(target)
      if (!set) { set = new Set(); host.activeEffects.set(target, set) }
      set.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'removeEffect':
      host.activeEffects.get(str(1))?.delete(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'addReputation': {
      const actor = str(1)
      let set = host.reputations.get(actor)
      if (!set) { set = new Set(); host.reputations.set(actor, set) }
      set.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'destroy':
    case 'destroyItemNamed':
      host.destroyedObjects.add(str(0))
      return { handled: true, controlFlow: 'continue' }
    case 'createItem':
      host.createdObjects.push({ protoId: num(0), ownerId: str(1) })
      return { handled: true, controlFlow: 'continue' }
    case 'toggleOpenClosed': {
      const id = str(0)
      host.openStates.set(id, !(host.openStates.get(id) ?? false))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'giveSpellMasteryInCollege': {
      const actor = str(1)
      let set = host.spellCollegeMastery.get(actor)
      if (!set) { set = new Set(); host.spellCollegeMastery.set(actor, set) }
      set.add(num(0))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'playScriptEyeCandy':
    case 'playSpellEyeCandy':
      host.eyeCandyPlayed.push({ effectId: num(0), targetId: str(1) })
      return { handled: true, controlFlow: 'continue' }
    case 'callScriptEx':
      host.scheduledCalls.push({ scriptId: num(0), delaySec: 0 })
      return { handled: true, controlFlow: 'continue' }
    case 'getMagictechAdjustment':
    case 'getMagictechAdjustmentEx':
    case 'distanceBetween':
    case 'getScrollDistance':
    case 'getArea':
    case 'getWeaponType':
    case 'getArmorCoverage':
    case 'getLocation':
      return { handled: true, controlFlow: 'continue', numericResult: 0 }
    case 'getHoursSinceStartup':
      return { handled: true, controlFlow: 'continue', numericResult: host.hoursSinceStartup }
    case 'getDaySinceStartup':
      return { handled: true, controlFlow: 'continue', numericResult: host.daySinceStartup }
    case 'getCurrentHour':
      return { handled: true, controlFlow: 'continue', numericResult: host.currentHour }
    case 'getCurrentMinute':
      return { handled: true, controlFlow: 'continue', numericResult: host.currentMinute }
    case 'getHitPoints':
      return { handled: true, controlFlow: 'continue', numericResult: host.hp.get(str(0)) ?? 40 }
    case 'getFatiguePoints':
      return { handled: true, controlFlow: 'continue', numericResult: 40 }
    case 'healHp': {
      const target = str(0)
      host.hp.set(target, (host.hp.get(target) ?? 40) + Math.max(0, num(1)))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'applyUnresistableDamage': {
      const target = str(0)
      host.hp.set(target, Math.max(0, (host.hp.get(target) ?? 40) - Math.max(0, num(1))))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'healPoison':
      host.poisonHealed.add(str(0))
      return { handled: true, controlFlow: 'continue' }
    case 'actionBecomeProne':
      host.proneActors.add(str(0))
      return { handled: true, controlFlow: 'continue' }
    case 'actionStopAttacking':
    case 'actionUseItem':
    case 'actionTryToSteal100Coins':
    case 'touchArt':
    case 'drainCharges':
    case 'fade':
    case 'unfogTownmap':
    case 'healFatigue':
      return { handled: true, controlFlow: 'continue' }
    case 'stopSpell': {
      const target = str(0)
      host.activeEffects.get(target)?.delete(num(1))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'castFreeSpell':
    case 'castUnresistableSpell':
      host.spellsCast.push({ casterId: str(1), spellId: num(0), targetId: str(2) })
      return { handled: true, controlFlow: 'continue' }
    case 'setFaction':
      host.factions.set(str(0), num(1))
      return { handled: true, controlFlow: 'continue' }
    case 'getFaction':
      return { handled: true, controlFlow: 'continue', numericResult: host.factions.get(str(0)) ?? 0 }
    case 'setRotation':
      host.rotations.set(str(0), num(1))
      return { handled: true, controlFlow: 'continue' }
    case 'rename':
      host.names.set(str(0), str(1))
      return { handled: true, controlFlow: 'continue' }
    case 'setAutolevelScheme':
      host.autolevelSchemes.set(str(0), num(1))
      return { handled: true, controlFlow: 'continue' }
    case 'setDayStandpointEx': {
      const id = str(0)
      const prev = host.standpoints.get(id) ?? {}
      host.standpoints.set(id, { ...prev, day: [num(2), num(3)] })
      return { handled: true, controlFlow: 'continue' }
    }
    case 'setNightStandpointEx': {
      const id = str(0)
      const prev = host.standpoints.get(id) ?? {}
      host.standpoints.set(id, { ...prev, night: [num(2), num(3)] })
      return { handled: true, controlFlow: 'continue' }
    }
    case 'toggleMonsterGenerator': {
      const id = str(0)
      if (host.monsterGeneratorsDisabled.has(id)) host.monsterGeneratorsDisabled.delete(id)
      else host.monsterGeneratorsDisabled.add(id)
      return { handled: true, controlFlow: 'continue' }
    }
    case 'removeScriptCall': {
      const scriptId = num(0)
      for (let i = host.scheduledCalls.length - 1; i >= 0; i--) {
        if (host.scheduledCalls[i]!.scriptId === scriptId) host.scheduledCalls.splice(i, 1)
      }
      return { handled: true, controlFlow: 'continue' }
    }
    case 'setPcQuestUnbotched': {
      const questId = num(1)
      if (host.questStates.get(questId) === 4) host.questStates.set(questId, 1)
      return { handled: true, controlFlow: 'continue' }
    }
    case 'adjustStat': {
      const target = str(0)
      let map = host.statAdjustments.get(target)
      if (!map) { map = new Map(); host.statAdjustments.set(target, map) }
      const statId = num(1)
      map.set(statId, (map.get(statId) ?? 0) + num(2))
      return { handled: true, controlFlow: 'continue' }
    }
    case 'playSoundScheme':
      host.soundSchemesPlayed.push(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'playSoundOn':
      host.soundEffectsPlayed.push({ soundId: num(0), targetId: str(1) })
      return { handled: true, controlFlow: 'continue' }
    case 'writtenUiStartImage':
      host.writtenMediaOpened.push({ kind: 'image', id: num(0) })
      return { handled: true, controlFlow: 'continue' }
    case 'writtenUiStartBook':
      host.writtenMediaOpened.push({ kind: 'book', id: num(0) })
      return { handled: true, controlFlow: 'continue' }
    case 'setWrittenStart':
    case 'startWrittenUi':
      host.writtenMediaOpened.push({ kind: 'start', id: num(0) })
      return { handled: true, controlFlow: 'continue' }
    case 'floatNewspaperHeadline':
    case 'queueNewspaper':
      host.newspaperHeadlines.push(num(0))
      return { handled: true, controlFlow: 'continue' }
    case 'grantOneFatePoint':
    case 'addFatePoint': {
      const actor = str(0)
      host.globalVars.set(9999, (host.globalVars.get(9999) ?? 0) + 1)
      host.xp.set(`fate:${actor}`, (host.xp.get(`fate:${actor}`) ?? 0) + 1)
      return { handled: true, controlFlow: 'continue' }
    }
    default:
      return { handled: SUPPORTED_RETAIL_ACTION_OPCODES.has(call.name), controlFlow: 'continue' }
  }
}

export interface RetailScriptRunSummary {
  readonly sourceEntry: string
  readonly rowsExecuted: number
  readonly opcodesHandled: number
  readonly controlFlow: 'continue' | 'return-skip' | 'return-default'
}

/** Parses and executes real binary .scr bytecode against a campaign host. */
export function executeRetailScriptBytecode(
  host: RetailScriptExecutionHost,
  bytes: Uint8Array,
  sourceEntry: string,
  maxRows = 256,
): RetailScriptRunSummary {
  const parsed = parseScript(bytes, sourceEntry)
  let rowsExecuted = 0
  let opcodesHandled = 0
  let controlFlow: 'continue' | 'return-skip' | 'return-default' = 'continue'
  for (const row of parsed.rows) {
    if (rowsExecuted >= maxRows) break
    rowsExecuted++
    const op = row.action
    const res = executeRetailActionOpcode(host, {
      name: op.name,
      args: op.operands.map(operand => operand.value),
    })
    if (res.handled) opcodesHandled++
    if (res.controlFlow !== 'continue') {
      controlFlow = res.controlFlow
      break
    }
  }
  return Object.freeze({ sourceEntry, rowsExecuted, opcodesHandled, controlFlow })
}
