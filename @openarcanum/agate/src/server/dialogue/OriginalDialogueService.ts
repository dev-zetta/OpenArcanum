// SPDX-License-Identifier: GPL-3.0-or-later
import { freezeDialogue, type DialogueTarget } from './OriginalDialogueSyntax'
import { originalReactionPrice } from '../trade/OriginalBarterRules'

/** Source00418CA0..00419D50/0041A3E0. These are native generated pages,
 * not substitutes for the source DLG. Every host capability is authoritative,
 * synchronous and uses the caller's single ScriptTransactionDraft.
 *
 * Native fee transfer and action-queue return values are ignored. The modern
 * host may fault on an unsupported/vetoed transfer or queue policy; that fault
 * must roll back the whole draft, rather than inventing successful healing.
 * This kernel alone does not admit a retail NPC or implement spells/animation. */
export class OriginalDialogueServiceError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_DIALOGUE_SERVICE'
  constructor(detail: string) {
    super(`Original dialogue service: ${detail}`)
    this.name = 'OriginalDialogueServiceError'
  }
}
export type OriginalHealingSpell = 60 | 61 | 62 | 64
type NpcClassBase = 2000 | 3000 | 4000 | 5000 | 6000 | 14000 | 15000
export type OriginalServiceTextRequest = Readonly<
  | { kind: 'npc-class'; base: NpcClassBase }
  | { kind: 'npc-price'; base: 1000; amount: number }
  | { kind: 'npc-story'; storyState: number }
  | { kind: 'pc-class'; base: 1000 }
  | { kind: 'pc-generic'; start: 1 | 100 | 600 | 800 | 1100 | 1200; end: 99 | 199 | 699 | 899 | 1199 | 1299 }
  | { kind: 'pc-skill'; start: 900; end: 999; skillId: 10; skillName: string }
  | { kind: 'pc-spell'; start: 1000; end: 1099; spellId: OriginalHealingSpell; spellName: string }
>
export interface OriginalServiceText {
  readonly text: string
  readonly speechId: number
}
export interface OriginalServiceItem {
  readonly id: string
  readonly type: number
  readonly genericFlags: number
}
export interface OriginalDialogueServiceHost {
  /** Bind directly to draft.guard, so even caught host/validation faults poison. */
  guard<T>(prepare: () => T): T
  text(request: OriginalServiceTextRequest): OriginalServiceText
  basicSkillName(skillId: number): string
  spellName(spellId: OriginalHealingSpell): string
  pcTraining(skillId: number): number
  /** Return the actual native setter result, including prerequisite rejection.
   * Temporary probe1/reset0 calls also retain their real native side effects. */
  setPcTraining(skillId: number, tier: 0 | 1): number
  npcHealingCollege(): number
  healingSupplementary(): OriginalServiceItem | null
  /** Exact004AE570 outcome0/1/2 for the current source/target/item. */
  healingPermission(item: OriginalServiceItem | null): 0 | 1 | 2
  npcHealingLevel(): number
  npcHealingTraining(): number
  npcIsImmediatePcFollower(): boolean
  npcHasPcLeader(): boolean
  effectiveReaction(): number
  pcGold(): number
  transferFee(amount: number): void
  /** Stage the real native action request, not immediate HP changes. */
  queueHealingSkill(itemId: string | null, flags: 0 | 0x2000): void
  queueHealingSpell(spellId: OriginalHealingSpell, flags: 0 | 2): void
  storyState(): number
}
type Perform = Readonly<
  { kind: 'train'; skillId: number } | { kind: 'skill' } | { kind: 'spell'; spellId: OriginalHealingSpell }
>
type Control = Readonly<
  | { kind: 'return' }
  | { kind: 'training'; skillId: number }
  | { kind: 'healing'; mode: 1 | 2 }
  | { kind: 'price-skill' }
  | { kind: 'price-spell'; spellId: OriginalHealingSpell }
  | { kind: 'pay'; amount: number; perform: Perform }
>
export interface OriginalDialogueServiceState {
  readonly phase: 'training' | 'healing' | 'payment' | 'acknowledgement' | 'story'
  readonly ordinaryContinuation: DialogueTarget
  readonly choices: readonly { readonly id: string; readonly control: Control }[]
}
export interface OriginalDialogueServicePage {
  readonly speech: OriginalServiceText
  readonly options: readonly { readonly id: string; readonly text: string }[]
}
export type OriginalDialogueServiceResult = Readonly<
  | { kind: 'page'; state: OriginalDialogueServiceState; page: OriginalDialogueServicePage }
  | { kind: 'target'; target: DialogueTarget }
>
export type OriginalDialogueServiceAction = Readonly<
  { action: 'training'; skillIds: readonly number[] } | { action: 'healing' | 'story' }
>
// Conversations are closed before checkpoints. Only this kernel can construct
// a service cursor; client IDs, deserialized controls and edited copies are not
// capabilities. Session ownership/revision and acceptance remain host-owned.
const cursors = new WeakSet<OriginalDialogueServiceState>()
function fail(detail: string): never {
  throw new OriginalDialogueServiceError(detail)
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function integer(value: unknown, low = 0, high = 0x7fffffff): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= low && value <= high,
    'missing or invalid source integer',
  )
  return value
}
function synchronous<T>(value: T): T {
  if (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('host capability must finish synchronously')
  }
  return value
}
function effect(value: unknown): void {
  check(synchronous(value) === undefined, 'host effect must return no value')
}
function boolean(value: unknown): boolean {
  check(typeof value === 'boolean', 'missing or invalid source relationship')
  return value
}
function label(value: unknown): string {
  check(
    typeof value === 'string' && !!value.trim() && value.length <= 512 && !/[\x00-\x08\x0b-\x1f\x7f]/.test(value),
    'missing or invalid source option text',
  )
  return value
}
function text(host: OriginalDialogueServiceHost, request: OriginalServiceTextRequest): OriginalServiceText {
  const value = synchronous(host.text(freezeDialogue(request)))
  check(
    value &&
      typeof value.text === 'string' &&
      !!value.text.trim() &&
      value.text.length <= 2048 &&
      !/[\x00-\x08\x0b-\x1f\x7f]/.test(value.text),
    'missing or invalid source generated text',
  )
  integer(value.speechId, -0x80000000)
  return freezeDialogue({ text: value.text, speechId: value.speechId })
}
function pc(host: OriginalDialogueServiceHost, start: 1 | 100 | 600 | 800 | 1100 | 1200): string {
  return label(
    text(host, { kind: 'pc-generic', start, end: start === 1 ? 99 : ((start + 99) as 199 | 699 | 899 | 1199 | 1299) })
      .text,
  )
}
function page(
  phase: OriginalDialogueServiceState['phase'],
  ordinaryContinuation: DialogueTarget,
  speech: OriginalServiceText,
  choices: readonly { id: string; text: string; control: Control }[],
): OriginalDialogueServiceResult {
  check(
    choices.length > 0 && choices.length <= 5 && new Set(choices.map(row => row.id)).size === choices.length,
    'source page exceeds supported response count',
  )
  const state = freezeDialogue({
    phase,
    ordinaryContinuation,
    choices: choices.map(({ id, control }) => ({ id, control })),
  })
  cursors.add(state)
  return freezeDialogue({
    kind: 'page',
    state,
    page: { speech, options: choices.map(({ id, text }) => ({ id, text: label(text) })) },
  })
}
function acknowledgement(
  host: OriginalDialogueServiceHost,
  target: DialogueTarget,
  base: NpcClassBase,
  thankful = false,
): OriginalDialogueServiceResult {
  const speech = text(host, { kind: 'npc-class', base }),
    answer = thankful ? label(text(host, { kind: 'pc-class', base: 1000 }).text) : pc(host, 600)
  return page('acknowledgement', target, speech, [{ id: 'acknowledge', text: answer, control: { kind: 'return' } }])
}
/** Native004C62D0 ordinary basic-skill fee, before reaction adjustment. */
export function originalDialogueSkillServicePrice(level: number, training: number): number {
  return (integer(level, 0, 20) + 2) * (integer(training, 0, 3) + 1)
}
/** Primary004AE570 Healing branch intentionally checks SOURCE critter flags
 * after validating the target's critter type. CE's target-flags version differs. */
export function originalDialogueHealingPermission(
  sourceCritterFlags: number,
  targetType: number | null,
  item: OriginalServiceItem | null,
): 0 | 1 | 2 {
  integer(sourceCritterFlags, 0, 0xffffffff)
  if (item === null) return 1
  integer(item.type)
  integer(item.genericFlags, 0, 0xffffffff)
  if (item.type !== 14 || !(item.genericFlags & 8)) return 1
  if (targetType === null || (integer(targetType) !== 15 && targetType !== 16) || sourceCritterFlags & 0x20000004)
    return 2
  return 0
}
function money(
  host: OriginalDialogueServiceHost,
  target: DialogueTarget,
  base: number,
  perform: Perform,
): OriginalDialogueServiceResult {
  const adjusted = originalReactionPrice(base, integer(synchronous(host.effectiveReaction()), -0x80000000)),
    amount = adjusted === 1 ? 2 : adjusted
  integer(amount)
  const speech = text(host, { kind: 'npc-price', base: 1000, amount }),
    yes = pc(host, 1),
    no = pc(host, 100)
  return page('payment', target, speech, [
    { id: 'yes', text: yes, control: { kind: 'pay', amount, perform } },
    { id: 'no', text: no, control: { kind: 'return' } },
  ])
}
function perform(
  host: OriginalDialogueServiceHost,
  target: DialogueTarget,
  operation: Perform,
): OriginalDialogueServiceResult {
  if (operation.kind === 'train') {
    integer(synchronous(host.setPcTraining(operation.skillId, 1)), 0, 3)
    return acknowledgement(host, target, 6000, true)
  }
  const leader = boolean(synchronous(host.npcHasPcLeader()))
  if (operation.kind === 'skill') {
    const item = synchronous(host.healingSupplementary())
    check(
      item === null || (typeof item.id === 'string' && !!item.id && item.id.length <= 1024),
      'missing source supplementary identity',
    )
    effect(host.queueHealingSkill(item?.id ?? null, leader ? 0 : 0x2000))
  } else effect(host.queueHealingSpell(operation.spellId, leader ? 0 : 2))
  return acknowledgement(host, target, 15000, true)
}
function healing(
  host: OriginalDialogueServiceHost,
  target: DialogueTarget,
  mode: 0 | 1 | 2,
): OriginalDialogueServiceResult {
  // Native19830 resolves this NPC line before querying college/items/options.
  const speech = text(host, { kind: 'npc-class', base: 14000 }),
    college = integer(synchronous(host.npcHealingCollege()), 0, 5)
  const choices: { id: string; text: string; control: Control }[] = []
  const spell = (id: OriginalHealingSpell) => {
    const name = label(synchronous(host.spellName(id)))
    choices.push({
      id: `spell:${id}`,
      text: label(text(host, { kind: 'pc-spell', start: 1000, end: 1099, spellId: id, spellName: name }).text),
      control: { kind: 'price-spell', spellId: id },
    })
  }
  if (mode === 0) {
    const item = synchronous(host.healingSupplementary()),
      permission = synchronous(host.healingPermission(item))
    integer(permission, 0, 2)
    if (permission === 0) {
      const name = label(synchronous(host.basicSkillName(10)))
      choices.push({
        id: 'skill:10',
        text: label(text(host, { kind: 'pc-skill', start: 900, end: 999, skillId: 10, skillName: name }).text),
        control: { kind: 'price-skill' },
      })
    }
    if (college > 0) choices.push({ id: 'minor-magic', text: pc(host, 1100), control: { kind: 'healing', mode: 1 } })
    if (college > 1) choices.push({ id: 'major-magic', text: pc(host, 1200), control: { kind: 'healing', mode: 2 } })
    if (college === 5) spell(64)
  } else if (mode === 1) {
    if (college > 0) spell(60)
    if (college > 2) spell(62)
  } else if (college > 1) spell(61)
  choices.push({ id: 'forget', text: pc(host, 800), control: { kind: 'return' } })
  return page('healing', target, speech, choices)
}
function within(
  host: OriginalDialogueServiceHost,
  operation: () => OriginalDialogueServiceResult,
): OriginalDialogueServiceResult {
  check(host && typeof host.guard === 'function', 'missing transaction guard')
  return synchronous(host.guard(operation))
}
export function beginOriginalDialogueService(
  action: OriginalDialogueServiceAction,
  ordinaryContinuation: DialogueTarget,
  host: OriginalDialogueServiceHost,
): OriginalDialogueServiceResult {
  return within(host, () => {
    check(
      ordinaryContinuation &&
        (ordinaryContinuation.kind === 'close' ||
          (ordinaryContinuation.kind === 'dialogue-line' && integer(ordinaryContinuation.line, 1) > 0) ||
          (ordinaryContinuation.kind === 'script-entry' && integer(ordinaryContinuation.entryLine, 1) > 0)),
      'missing original continuation',
    )
    const target = freezeDialogue({ ...ordinaryContinuation })
    check(action && ['training', 'healing', 'story'].includes(action.action), 'unknown source service')
    if (action.action === 'healing') return healing(host, target, 0)
    if (action.action === 'story') {
      const story = integer(synchronous(host.storyState()), 0, 0x7fffffff - 10000),
        speech = text(host, { kind: 'npc-story', storyState: story }),
        answer = label(text(host, { kind: 'pc-class', base: 1000 }).text)
      return page('story', target, speech, [{ id: 'acknowledge', text: answer, control: { kind: 'return' } }])
    }
    check(
      'skillIds' in action &&
        Array.isArray(action.skillIds) &&
        action.skillIds.length > 0 &&
        action.skillIds.length <= 4,
      'unsupported training skill list',
    )
    const skills = action.skillIds.map(skill => integer(skill, 0, 11)),
      speech = text(host, { kind: 'npc-class', base: 3000 })
    const choices = skills.map((skillId, index) => ({
      id: `training:${index}`,
      text: label(synchronous(host.basicSkillName(skillId))),
      control: { kind: 'training' as const, skillId },
    }))
    return page('training', target, speech, [
      ...choices,
      { id: 'forget', text: pc(host, 800), control: { kind: 'return' } },
    ])
  })
}
export function chooseOriginalDialogueService(
  state: OriginalDialogueServiceState,
  optionId: string,
  host: OriginalDialogueServiceHost,
): OriginalDialogueServiceResult {
  return within(host, () => {
    check(state && cursors.has(state), 'untrusted or reconstructed service cursor')
    const choice = state.choices.find(row => row.id === optionId)
    check(choice, 'service response was not offered')
    const target = state.ordinaryContinuation,
      control = choice.control
    switch (control.kind) {
      case 'return':
        return freezeDialogue({ kind: 'target', target })
      case 'healing':
        return healing(host, target, control.mode)
      case 'training': {
        if (integer(synchronous(host.pcTraining(control.skillId)), 0, 3) !== 0)
          return acknowledgement(host, target, 4000)
        if (integer(synchronous(host.setPcTraining(control.skillId, 1)), 0, 3) === 0)
          return acknowledgement(host, target, 5000)
        integer(synchronous(host.setPcTraining(control.skillId, 0)), 0, 3)
        return money(host, target, 100, { kind: 'train', skillId: control.skillId })
      }
      case 'price-skill': {
        if (boolean(synchronous(host.npcIsImmediatePcFollower()))) return perform(host, target, { kind: 'skill' })
        const level = integer(synchronous(host.npcHealingLevel()), 0, 20),
          training = integer(synchronous(host.npcHealingTraining()), 0, 3)
        return money(host, target, originalDialogueSkillServicePrice(level, training), { kind: 'skill' })
      }
      case 'price-spell':
        return boolean(synchronous(host.npcIsImmediatePcFollower()))
          ? perform(host, target, { kind: 'spell', spellId: control.spellId })
          : money(host, target, 100, { kind: 'spell', spellId: control.spellId })
      case 'pay': {
        if (integer(synchronous(host.pcGold())) < control.amount) return acknowledgement(host, target, 2000)
        effect(host.transferFee(control.amount))
        return perform(host, target, control.perform)
      }
    }
  })
}
