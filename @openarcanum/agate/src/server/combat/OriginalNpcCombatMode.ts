// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
type Id = string | null
export interface OriginalNpcCombatModeHost {
  guard<T>(body: () => T): T
  multiplayerFlags(): number
  intField(actor: Id, field: number): number
  setIntField(actor: Id, field: 0xda | 0x118, value: number): void
  setObjectField(actor: Id, field: 0xe6 | 0x11b, value: Id): void
  leader(actor: Id): Id
  leaderHasTrait(leader: Id, trait: 7): boolean
  combatAiEnabled(): boolean
  speechCallbackEnabled(): boolean
  canAct(actor: Id): boolean
  surrenderSpeech(actor: Id, source: Id): void
  stopCombat(actor: Id): void
  combatScript(actor: Id, source: Id, event: 13 | 14): void
  actorSound(actor: Id, selector: 5): number
  reaction(actor: Id, pc: Id): number
  hostilityThreshold(actor: Id): number
  adjustReaction(actor: Id, pc: Id, delta: number): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC combat mode: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_COMBAT_MODE',
  })
}
function call(h: OriginalNpcCombatModeHost, name: keyof OriginalNpcCombatModeHost, args: unknown[] = []): any {
  if (!h || types.isProxy(h)) fail('ordinary native ports required')
  const d = Object.getOwnPropertyDescriptor(h, name)
  if (
    !d ||
    !Object.hasOwn(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous own port required: ' + name)
  const result = Reflect.apply(d.value, h, args)
  if (types.isPromise(result)) fail('synchronous result required: ' + name)
  return result
}
function i32(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff) fail('signed32 required')
  return v
}
function word(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0xffffffff) fail('DWORD required')
  return v >>> 0
}
function id(v: unknown): Id {
  if (v !== null && (typeof v !== 'string' || !v || v.length > 4096)) fail('object identity required')
  return v as Id
}
function bool(v: unknown): boolean {
  if (typeof v !== 'boolean') fail('native Boolean required')
  return v
}
/**4AABE0. Ports own all effects; the return is the adjusted requested mode,
 * not proof that the actor entered combat. Unknown signed modes retain the
 * original clear/exit path. The optional signed sound ID is caller-owned;
 * 4F0ED0 selector5 returns an actor sound, including the native -1 refusal. */
export function changeOriginalNpcCombatMode(
  h: OriginalNpcCombatModeHost,
  actor: Id,
  mode: number,
  source: Id,
  captureSound = false,
): Readonly<{ mode: number; soundId: number | null }> {
  let invoked = false,
    finished = false,
    soundId: number | null = null
  const write = (name: keyof OriginalNpcCombatModeHost, args: unknown[]) => {
      if (call(h, name, args) !== undefined) fail('void mutation required: ' + name)
    },
    field = (key: number) => word(call(h, 'intField', [actor, key]))
  const result = call(h, 'guard', [
    () => {
      if (invoked) fail('guard replay')
      invoked = true
      actor = id(actor)
      source = id(source)
      mode = i32(mode)
      if (actor === null || typeof captureSound !== 'boolean') fail('actual actor and output policy required')
      const network = word(call(h, 'multiplayerFlags'))
      if ((network & 1) !== 0 && (network & 2) === 0) {
        finished = true
        return
      }
      if ((field(0x13) & 0x400000) !== 0 || (field(0xdb) & 0x200) !== 0 || field(0x16) === 0x1a3f) mode = 0
      let flags = field(0xda)
      if (mode === 2 && (flags & 0x8000000) !== 0) mode = 1
      else if (mode === 2 || mode === 3) {
        const leader = id(call(h, 'leader', [actor]))
        if (leader !== null && bool(call(h, 'leaderHasTrait', [leader, 7]))) mode = 1
      }
      if (mode === 1) {
        if (!bool(call(h, 'combatAiEnabled')) || (field(0x118) & 0x20000000) !== 0) mode = 0
      }
      if (mode === 2 || mode === 3) {
        if (bool(call(h, 'speechCallbackEnabled')) && (flags & 0x4010) === 0 && bool(call(h, 'canAct', [actor])))
          write('surrenderSpeech', [actor, source])
        flags = (flags & 0xffffbfef) | (mode === 2 ? 0x10 : 0x4000)
        if (mode === 3) write('stopCombat', [actor])
        write('setObjectField', [actor, 0xe6, source])
      } else flags &= 0xffffbfef
      write('setIntField', [actor, 0xda, flags >>> 0])
      let npc = field(0x118)
      if (mode !== 1) {
        if (npc & 0x10000000) {
          npc &= 0xefffffff
          write('setIntField', [actor, 0x118, npc >>> 0])
        }
        if (npc & 1) {
          write('setIntField', [actor, 0x118, (npc & 0xfffffffe) >>> 0])
          if (mode !== 2) write('setIntField', [actor, 0x118, ((npc & 0xfffffffe) | 0x1000000) >>> 0])
          write('combatScript', [actor, source, 14])
        }
      } else if ((field(0xdb) & 0x200000) === 0) {
        if ((npc & 1) === 0) {
          write('setIntField', [actor, 0x118, (npc | 0x40000041) >>> 0])
          write('combatScript', [actor, source, 13])
          if (captureSound) soundId = i32(call(h, 'actorSound', [actor, 5]))
        }
        if (word(call(h, 'intField', [source, 0x14f])) === 15) {
          const reaction = i32(call(h, 'reaction', [actor, source])),
            threshold = i32(call(h, 'hostilityThreshold', [actor]))
          if (threshold < reaction) write('adjustReaction', [actor, source, (threshold - reaction) | 0])
        }
        write('setObjectField', [actor, 0x11b, source])
      }
      finished = true
    },
  ])
  if (!invoked || !finished || result !== undefined) fail('actual synchronous guard required')
  return Object.freeze({ mode, soundId })
}
