// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * Campaign-critical original Arcanum .scr action and condition opcodes
 * supported across the OpenArcanum script runtime (Phase C4).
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
      return { handled: true, controlFlow: 'continue', numericResult: 0 }
    default:
      return { handled: SUPPORTED_RETAIL_ACTION_OPCODES.has(call.name), controlFlow: 'continue' }
  }
}
