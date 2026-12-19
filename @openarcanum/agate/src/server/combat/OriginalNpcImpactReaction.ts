// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId } from './OriginalCombatContext'
type Id = OriginalCombatObjectId
interface Guard {
  guard<T>(body: () => T): T
}
export interface OriginalNpcImpactReactionHost extends Guard {
  direction(target: Id, source: Id): number //441B20
  requestFacing(target: Id, direction: number): number //433440; return is ignored
  leader(target: Id): Id //45DE00
  areAllies(source: Id, target: Id): boolean //45D110
  setLastAttacker(target: Id, source: Id): void //11C
  rememberHostileGroup(observer: Id, subject: Id): void //4AF8C0
  reactionPacket(target: Id): Readonly<{ leaderHitReactionDelta: number; hostilityReactionThreshold: number }> //4AAA60
  reaction(target: Id, pc: Id): number //4C0CE0
  adjustReaction(target: Id, pc: Id, delta: number): void //4C0DE0
  leaderInjuryResponse(target: Id, pc: Id): number //4AD950(...,1)
  hasFollowers(target: Id): boolean //45DFC0(...,0)
  random(minimum: number, maximum: number): number
  canAct(target: Id): boolean //45D790
  speechCallbackEnabled(): boolean //5F8488
  speakLeaderInjury(target: Id, pc: Id): void //413DF0 + callback
  speakJilted(target: Id, pc: Id, response: number): void //413A90 + callback
  npcFlags(target: Id): number
  setNpcFlags(target: Id, value: number): void
  reactToThreat(target: Id, source: Id): void //4AA620
}
export interface OriginalNpcThreatReactionHost extends Guard {
  isDead(actor: Id): boolean
  currentState(actor: Id): Readonly<{ mode: number; focus: Id }> //4AAB00
  preferredTarget(actor: Id, current: Id, incoming: Id): Id //4AB0B0
  focusOutOfRange(actor: Id, current: Id): boolean //4AB030
  canAct(actor: Id): boolean
  speakSurrenderResponse(actor: Id, source: Id): void //413EA0 + original callback
  requestSurrenderResponse(actor: Id, source: Id): void //434980, goal25
  selectThreatResponse(actor: Id, source: Id): void //4AB2A0
  addTurnBasedActor(actor: Id): void //4B7E00; the actual realtime gate is a host read
}
export interface OriginalNpcThreatStateHost extends Guard {
  intField(actor: Id, field: number): number
  objectField(actor: Id, field: 0xe6 | 0x11b): Id
}
export interface OriginalNpcGroupStrengthHost extends Guard {
  objectType(actor: Id): number
  leader(actor: Id): Id
  effectiveLevel(actor: Id): number
  leaderGroup(actor: Id): Readonly<{ strength: number; level: number }>
}
export interface OriginalNpcHostilityHost extends Guard {
  objectType(actor: Id): number
  pcLeader(actor: Id): Id //45DDA0, not the direct NPC leader
  groupMembers(anchor: Id): readonly Id[] //4413E0: original order, including duplicates
  hostileEntries(observer: Id): readonly Id[] //NPC_SHIT_LIST_IDX,130
  appendHostile(observer: Id, index: number, subject: Id): void //4077B0
  refreshTurnBasedActor(observer: Id): void //4B80E0; reads the real turn-based gate
}
export interface OriginalNpcTargetSelectionHost extends Guard {
  objectType(actor: Id): number
  isIncapacitated(actor: Id): boolean //45D800: null/noncritter or FT<1 unless Undead; no HP check
  distance(observer: Id, target: Id): bigint //441AE0 signed64 result
  preferredByFaction(observer: Id, target: Id): boolean //4AF800
  random(minimum: 1, maximum: 100): number
  effectiveLevel(actor: Id): number //4B0490 stat17
}
export interface OriginalNpcFleeHost extends Guard {
  critterFlags(actor: Id): number
  spellFlags(actor: Id): number
  packet(actor: Id): Readonly<{
    ownHealthThreshold: number //4AAA60 index0
    groupStrengthDifference: number //index1
    groupLevelDifference: number //index2
    targetHealthThreshold: number //index3
  }>
  healthRating(actor: Id): number //4AB400
  groupStrength(actor: Id): Readonly<{ strength: number; level: number }> //4AE020
}
export interface OriginalNpcAllegianceHost extends Guard {
  objectType(actor: Id): number
  pcLeader(actor: Id): Id
  leader(actor: Id): Id
  faction(actor: Id): number //45D080
  pcHasFaction(pc: Id, faction: number): boolean //4C21E0
}
export interface OriginalNpcPursuitHost extends Guard {
  spellFlags(actor: Id): number
  pursuitRadius(actor: Id): number //4AAA60 index4
  distance(actor: Id, focus: Id): bigint
}
const apply = Reflect.apply,
  own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  promisePrototype = Promise.prototype,
  NativePromise = Promise,
  then = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC impact reaction: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_IMPACT_REACTION',
  })
}
function call(host: object, name: string, args: unknown[] = []): unknown {
  if (!host || types.isProxy(host)) fail('ordinary native ports required')
  const port = own(host, name)
  if (
    !port ||
    !has(port, 'value') ||
    typeof port.value !== 'function' ||
    types.isProxy(port.value) ||
    types.isAsyncFunction(port.value)
  )
    fail('synchronous own native port required: ' + name)
  const value = apply(port.value, host, args)
  if (types.isPromise(value)) {
    if (!types.isProxy(value) && Object.getPrototypeOf(value) === promisePrototype) {
      const c = own(value, 'constructor'),
        b = own(promisePrototype, 'constructor'),
        s = own(NativePromise, species)
      if (
        (!c || (has(c, 'value') && c.value === NativePromise)) &&
        b &&
        has(b, 'value') &&
        b.value === NativePromise &&
        s?.get === speciesGetter
      )
        apply(then, value, [undefined, () => {}])
    }
    fail('synchronous native result required: ' + name)
  }
  return value
}
function write(h: object, name: string, args: unknown[]): void {
  if (call(h, name, args) !== undefined) fail('void native mutation required: ' + name)
}
function signed(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff)
    fail('native signed32 required')
  return v
}
function word(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0xffffffff) fail('native DWORD required')
  return v >>> 0
}
function boolean(v: unknown): boolean {
  if (typeof v !== 'boolean') fail('native Boolean required')
  return v
}
function id(v: unknown): Id {
  if (v !== null && (typeof v !== 'string' || !v || v.length > 1024)) fail('native object identity required')
  return v as Id
}
function data(v: unknown, key: string): unknown {
  if (!v || typeof v !== 'object' || types.isProxy(v) || Array.isArray(v)) fail('native own DATA result required')
  const d = own(v, key)
  if (!d || !has(d, 'value')) fail('native DATA field required: ' + key)
  return d.value
}
function copiedIds(v: unknown): readonly Id[] {
  if (!Array.isArray(v) || types.isProxy(v)) fail('copied native object list required')
  const length = own(v, 'length'),
    n = length && has(length, 'value') ? length.value : undefined
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 100000) fail('bounded native object list required')
  const result: Id[] = []
  for (let i = 0; i < n; i++) {
    const row = own(v, String(i))
    if (!row || !has(row, 'value')) fail('dense own native object list required')
    Object.defineProperty(result, i, { value: id(row.value), enumerable: true, configurable: true, writable: true })
  }
  return Object.freeze(result)
}
function distance(v: unknown): bigint {
  if (typeof v !== 'bigint' || v < 0n || v > 0x7fffffffffffffffn) fail('native nonnegative distance64 required')
  return v
}
function run(h: Guard, body: () => void): void {
  let invoked = false,
    complete = false
  const result = call(h, 'guard', [
    () => {
      if (invoked) fail('native guard replay')
      invoked = true
      body()
      complete = true
    },
  ])
  if (!invoked || !complete || result !== undefined) fail('actual synchronous native guard required')
}
/** Remaining NPC-target tail of4A9650, after the ordered follower/alarm
 * prelude. These ports grant no Source identity or mutation capability. */
export function notifyOriginalNpcImpactTarget(
  h: OriginalNpcImpactReactionHost,
  target: Id,
  source: Id,
  sourceType: 15 | 16,
  quiet: 0 | 1,
): void {
  run(h, () => {
    target = id(target)
    source = id(source)
    if (target === null || source === null || (sourceType !== 15 && sourceType !== 16) || (quiet !== 0 && quiet !== 1))
      fail('actual critter impact pair and quiet bit required')
    const direction = signed(call(h, 'direction', [target, source]))
    if (direction < 0 || direction > 7) fail('native direction0..7 required')
    signed(call(h, 'requestFacing', [target, direction]))
    const leader = id(call(h, 'leader', [target]))
    if (quiet === 0 || !boolean(call(h, 'areAllies', [source, target]))) write(h, 'setLastAttacker', [target, source])
    write(h, 'rememberHostileGroup', [target, source])
    if (sourceType === 16) write(h, 'rememberHostileGroup', [source, target])
    else {
      const packet = call(h, 'reactionPacket', [target]),
        leaderHitDelta = signed(data(packet, 'leaderHitReactionDelta')),
        threshold = signed(data(packet, 'hostilityReactionThreshold'))
      if (leader === source) {
        if (quiet === 0) write(h, 'adjustReaction', [target, source, leaderHitDelta])
        const response = signed(call(h, 'leaderInjuryResponse', [target, source]))
        if (response === 0 || !boolean(call(h, 'hasFollowers', [target]))) {
          const roll = signed(call(h, 'random', [1, 3]))
          if (roll < 1 || roll > 3) fail('native random1..3 result required')
          if (roll === 1 && boolean(call(h, 'canAct', [target])) && boolean(call(h, 'speechCallbackEnabled')))
            write(h, 'speakLeaderInjury', [target, source])
        } else {
          write(h, 'setNpcFlags', [target, (word(call(h, 'npcFlags', [target])) | 0x20) >>> 0])
          if (boolean(call(h, 'canAct', [target])) && boolean(call(h, 'speechCallbackEnabled')))
            write(h, 'speakJilted', [target, source, response])
        }
      } else if (quiet !== 0) write(h, 'adjustReaction', [target, source, -10])
      else {
        const reaction = signed(call(h, 'reaction', [target, source]))
        if (reaction > threshold) write(h, 'adjustReaction', [target, source, (threshold - reaction) | 0])
      }
    }
    if (quiet !== 0 && boolean(call(h, 'areAllies', [source, target]))) return
    write(h, 'reactToThreat', [target, source])
  })
}
/**4AA620 dispatches on the actual current AI state before4AB2A0. It always
 * reaches4B7E00 after a live actor, including states that keep their focus. */
export function reactOriginalNpcToThreat(h: OriginalNpcThreatReactionHost, actor: Id, source: Id): void {
  run(h, () => {
    actor = id(actor)
    source = id(source)
    if (actor === null || source === null) fail('actual threat pair required')
    if (boolean(call(h, 'isDead', [actor]))) return
    const state = call(h, 'currentState', [actor]),
      mode = signed(data(state, 'mode')),
      focus = id(data(state, 'focus'))
    let select = false
    switch (mode) {
      case 0:
        select = true
        break
      case 1:
        select = focus === source || id(call(h, 'preferredTarget', [actor, focus, source])) === source
        break
      case 2:
        select = focus !== source && boolean(call(h, 'focusOutOfRange', [actor, focus]))
        break
      case 3:
        if (focus === source || id(call(h, 'preferredTarget', [actor, focus, source])) === source) select = true
        else {
          if (boolean(call(h, 'canAct', [actor]))) write(h, 'speakSurrenderResponse', [actor, source])
          write(h, 'requestSurrenderResponse', [actor, source])
        }
        break
    }
    if (select) write(h, 'selectThreatResponse', [actor, source])
    write(h, 'addTurnBasedActor', [actor])
  })
}
/**4AAB00 tests DA10 before DA4000 before NPC_FLAGS1. The second DA read
 * remains distinct; focus is read only in the selected original branch. */
export function readOriginalNpcThreatState(
  h: OriginalNpcThreatStateHost,
  actor: Id,
): Readonly<{ mode: number; focus: Id }> {
  let result: Readonly<{ mode: number; focus: Id }> = Object.freeze({ mode: 0, focus: null })
  run(h, () => {
    actor = id(actor)
    if (actor === null) fail('actual NPC threat-state actor required')
    if (word(call(h, 'intField', [actor, 0xda])) & 0x10) {
      result = Object.freeze({ mode: 2, focus: id(call(h, 'objectField', [actor, 0xe6])) })
      return
    }
    if (word(call(h, 'intField', [actor, 0xda])) & 0x4000) {
      result = Object.freeze({ mode: 3, focus: id(call(h, 'objectField', [actor, 0xe6])) })
      return
    }
    if (word(call(h, 'intField', [actor, 0x118])) & 1)
      result = Object.freeze({ mode: 1, focus: id(call(h, 'objectField', [actor, 0x11b])) })
  })
  return result
}
/**4AAB00 with a NULL focus-output pointer. No object-field query is reached. */
export function readOriginalNpcThreatMode(
  h: Pick<OriginalNpcThreatStateHost, 'guard' | 'intField'>,
  actor: Id,
): number {
  let mode = 0
  run(h, () => {
    actor = id(actor)
    if (actor === null) fail('actual NPC threat-state actor required')
    if (word(call(h, 'intField', [actor, 0xda])) & 0x10) {
      mode = 2
      return
    }
    if (word(call(h, 'intField', [actor, 0xda])) & 0x4000) {
      mode = 3
      return
    }
    if (word(call(h, 'intField', [actor, 0x118])) & 1) mode = 1
  })
  return mode
}
/**4AE020: a leaderless non-PC is one member at its own effective level,
 * even if that NPC has followers. PC/direct-leader groups use4AE0A0. */
export function readOriginalNpcGroupStrength(
  h: OriginalNpcGroupStrengthHost,
  actor: Id,
): Readonly<{ strength: number; level: number }> {
  let result: Readonly<{ strength: number; level: number }> = Object.freeze({ strength: 0, level: 0 })
  run(h, () => {
    actor = id(actor)
    if (actor === null) fail('actual group-strength actor required')
    let anchor: Id = actor
    if (word(call(h, 'objectType', [actor])) !== 15) {
      anchor = id(call(h, 'leader', [actor]))
      if (anchor === null) {
        result = Object.freeze({ strength: 1, level: signed(call(h, 'effectiveLevel', [actor])) })
        return
      }
    }
    const group = call(h, 'leaderGroup', [anchor])
    result = Object.freeze({ strength: signed(data(group, 'strength')), level: signed(data(group, 'level')) })
  })
  return result
}
/**4AF930 avoids duplicate130 entries and same-PC-party hostility. The cache
 * refresh follows ONLY an actual append, not a repeated existing entry. */
export function rememberOriginalNpcHostile(h: OriginalNpcHostilityHost, observer: Id, subject: Id): void {
  run(h, () => {
    observer = id(observer)
    subject = id(subject)
    if (observer === null || subject === null) fail('actual NPC hostility pair required')
    const leader = word(call(h, 'objectType', [subject])) === 15 ? subject : id(call(h, 'pcLeader', [subject]))
    if (leader !== null && id(call(h, 'pcLeader', [observer])) === leader) return
    if (word(call(h, 'objectType', [observer])) !== 16) fail('NPC hostility storage requires its NPC owner')
    const rows = copiedIds(call(h, 'hostileEntries', [observer]))
    for (let i = 0; i < rows.length; i++) if (rows[i] === subject) return
    write(h, 'appendHostile', [observer, rows.length, subject])
    write(h, 'refreshTurnBasedActor', [observer])
  })
}
/**4AF8C0 selects the subject's PC leader before4413E0. Copy the entire
 * original group before calling mutators; neither sort nor deduplicate it. */
export function rememberOriginalNpcHostileGroup(h: OriginalNpcHostilityHost, observer: Id, subject: Id): void {
  run(h, () => {
    observer = id(observer)
    subject = id(subject)
    if (observer === null || subject === null) fail('actual NPC hostility group required')
    const anchor = id(call(h, 'pcLeader', [subject])) ?? subject,
      group = copiedIds(call(h, 'groupMembers', [anchor]))
    for (let i = 0; i < group.length; i++) rememberOriginalNpcHostile(h, observer, group[i]!)
  })
}
/**4AB0B0 prefers a faction target first, otherwise rolls once between
 * level-minus-distance and nearest-distance scoring. A tie retains focus. */
export function selectOriginalNpcThreatTarget(
  h: OriginalNpcTargetSelectionHost,
  observer: Id,
  current: Id,
  incoming: Id,
): Id {
  let result: Id = null
  run(h, () => {
    const select = (): Id => {
      observer = id(observer)
      current = id(current)
      incoming = id(incoming)
      if (current === null) return incoming
      if (incoming === null) return current
      const critter = (actor: Id) =>
        word(call(h, 'objectType', [actor])) === 15 || word(call(h, 'objectType', [actor])) === 16
      if (!critter(incoming)) return current
      if (!critter(current)) return incoming
      if (boolean(call(h, 'isIncapacitated', [incoming]))) return current
      if (boolean(call(h, 'isIncapacitated', [current]))) return incoming
      const incomingDistance = distance(call(h, 'distance', [observer, incoming]))
      if (incomingDistance > 20n) return current
      const currentDistance = distance(call(h, 'distance', [observer, current]))
      if (currentDistance > 20n) return incoming
      if (boolean(call(h, 'preferredByFaction', [observer, current]))) return current
      if (boolean(call(h, 'preferredByFaction', [observer, incoming]))) return incoming
      const roll = signed(call(h, 'random', [1, 100]))
      if (roll < 1 || roll > 100) fail('native random1..100 required')
      const currentLevel = roll < 51 ? signed(call(h, 'effectiveLevel', [current])) : 0,
        incomingLevel = roll < 51 ? signed(call(h, 'effectiveLevel', [incoming])) : 0,
        currentScore = (currentLevel - Number(currentDistance)) | 0,
        incomingScore = (incomingLevel - Number(incomingDistance)) | 0
      return incomingScore > currentScore ? incoming : current
    }
    result = select()
  })
  return result
}
/**4AB2F0: native courage response, before4AABE0 chooses fight/flee. Packet
 * fields remain separate from effective health and group-stat suppliers. */
export function shouldOriginalNpcFlee(h: OriginalNpcFleeHost, actor: Id, target: Id): boolean {
  let result = false
  run(h, () => {
    const select = (): boolean => {
      actor = id(actor)
      target = id(target)
      if (actor === null || target === null) fail('actual NPC flee pair required')
      if (word(call(h, 'critterFlags', [actor])) & 0x08000000) return false
      if (word(call(h, 'spellFlags', [actor])) & 0x08000000) return false
      const packet = call(h, 'packet', [actor]),
        ownHealth = signed(data(packet, 'ownHealthThreshold')),
        strength = signed(data(packet, 'groupStrengthDifference')),
        level = signed(data(packet, 'groupLevelDifference')),
        targetHealth = signed(data(packet, 'targetHealthThreshold'))
      if (signed(call(h, 'healthRating', [target])) < targetHealth) return false
      if (signed(call(h, 'healthRating', [actor])) <= ownHealth) return true
      const other = call(h, 'groupStrength', [target]),
        otherStrength = signed(data(other, 'strength')),
        otherLevel = signed(data(other, 'level')),
        own = call(h, 'groupStrength', [actor]),
        ownStrength = signed(data(own, 'strength')),
        ownLevel = signed(data(own, 'level'))
      if (((otherStrength - ownStrength) | 0) >= strength) return true
      return ((otherLevel - ownLevel) | 0) >= level
    }
    result = select()
  })
  return result
}
/**45D110 includes direct/shared NPC leaders and faction membership. Calling
 * it merely a shared-PC-leader check loses unaffiliated NPC alliances. */
export function originalNpcActorsAreAllied(h: OriginalNpcAllegianceHost, first: Id, second: Id): boolean {
  let result = false
  run(h, () => {
    const select = (): boolean => {
      first = id(first)
      second = id(second)
      if (first === null || second === null) fail('actual critter allegiance pair required')
      const firstType = word(call(h, 'objectType', [first])),
        secondType = word(call(h, 'objectType', [second]))
      let npc: Id, pc: Id
      if (firstType === 15) {
        if (secondType === 15) return false
        if (id(call(h, 'pcLeader', [second])) === first) return true
        npc = second
        pc = first
      } else if (secondType === 15) {
        if (id(call(h, 'pcLeader', [first])) === second) return true
        npc = first
        pc = second
      } else {
        const pcLeader = id(call(h, 'pcLeader', [first]))
        if (pcLeader !== null && id(call(h, 'pcLeader', [second])) === pcLeader) return true
        const firstLeader = id(call(h, 'leader', [first]))
        if (firstLeader === second) return true
        const secondLeader = id(call(h, 'leader', [second]))
        if (secondLeader === first) return true
        if (firstLeader !== null && secondLeader === firstLeader) return true
        const faction = signed(call(h, 'faction', [first]))
        return faction !== 0 && signed(call(h, 'faction', [second])) === faction
      }
      const faction = signed(call(h, 'faction', [npc]))
      return faction !== 0 && boolean(call(h, 'pcHasFaction', [pc, faction]))
    }
    result = select()
  })
  return result
}
/**4AB030 treats spell flag08000000 as immediately outside pursuit range;
 * the ordinary branch includes equality in the retained-focus interval. */
export function originalNpcFocusOutOfRange(h: OriginalNpcPursuitHost, actor: Id, focus: Id): boolean {
  let result = false
  run(h, () => {
    actor = id(actor)
    focus = id(focus)
    if (actor === null) fail('actual pursuing NPC required')
    if (word(call(h, 'spellFlags', [actor])) & 0x08000000) {
      result = true
      return
    }
    const radius = signed(call(h, 'pursuitRadius', [actor]))
    result = distance(call(h, 'distance', [actor, focus])) > BigInt(radius)
  })
  return result
}
