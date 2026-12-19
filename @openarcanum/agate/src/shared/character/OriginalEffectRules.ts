// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalResourceEffectChange } from './OriginalCritterResources'

/** Detached effect.mes row data from 004E9C20. Array position within each
 * native symbol table supplies the change ID; categories are not interchangeable.
 * This parser grants no effect cause, Source identity or mutable actor state. */
export interface OriginalEffectRule {
  readonly stats: readonly OriginalResourceEffectChange[]
  readonly basicSkills: readonly OriginalResourceEffectChange[]
  readonly techSkills: readonly OriginalResourceEffectChange[]
  readonly resistances: readonly OriginalResourceEffectChange[]
  readonly expertise: readonly OriginalResourceEffectChange[]
  readonly special: readonly OriginalResourceEffectChange[]
}
export class OriginalEffectRulesError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_EFFECT_RULE'
  constructor(detail: string) {
    super(`Original effect rule: ${detail}`)
    this.name = 'OriginalEffectRulesError'
  }
}
const fail = (detail: string): never => {
  throw new OriginalEffectRulesError(detail)
}
// Original PE tables 005B9BA8/9C18/9C48/9C58/9C6C/9C8C, in native
// category order 0..5. Names ending UNUSED still retain their native IDs.
const symbols: readonly (readonly string[])[] = [
  'st dx cn be in pe wp ch carry damage ac speed healrate poisonrate beautyreaction maxfollowers aptitude level xpsunused alignment fateunused unspentunused magicpts techpts poisonlevel age gender race'.split(
    ' ',
  ),
  'bow dodge melee throwing backstab pickpocket prowling spottrap gambling haggle heal persuasion'.split(' '),
  'repair firearms picklock armtrap'.split(' '),
  'resistdamage resistfire resistelectrical resistpoison resistmagic'.split(' '),
  'expertiseanatomical expertisechemistry expertiseelectric expertiseexplosives expertisegun_smithy expertisemechanical expertisesmithy expertisetherapeutics'.split(
    ' ',
  ),
  'maxhps maxfatigue reaction crithitchance crithiteffect critfailchance critfaileffect badreactionadj goodreactionadj xpgain'.split(
    ' ',
  ),
]
const asciiLower = (value: string): string =>
  value.replace(/[A-Z]/g, letter => String.fromCharCode(letter.charCodeAt(0) + 32))
function integer(value: string): number {
  let at = value[0] === '+' || value[0] === '-' ? 1 : 0
  if (at === value.length) fail('complete signed decimal integer required')
  for (; at < value.length; at++) {
    const digit = value.charCodeAt(at)
    if (digit < 48 || digit > 57) fail('complete signed decimal integer required')
  }
  const result = Number(value)
  if (!Number.isInteger(result) || result < -0x80000000 || result > 0x7fffffff) fail('integer is outside signed32')
  return result === 0 ? 0 : result
}

/** Supported well-formed native grammar: symbol followed by +N, -N, *N,
 * /N, signed +N%/-N%, or min/max followed by a signed decimal integer.
 * N is decimal signed32; additive and percent forms require a leading sign.
 * Only ASCII space/comma delimit tokens (005B9F78); repeats and category-local
 * order survive. Empty rows are valid. At most seven changes per category
 * fit the native 0x58-byte record; text is bounded to 4096 characters.
 *
 * Native atoi/log-and-continue/fault behavior on malformed or overflowing text
 * is deliberately rejected, including trailing junk. Division by zero is
 * valid syntax and stays in the data; the arithmetic fold rejects IDIV faults.
 * Bound words match without ASCII case, but native 004E9EF6 then tests the
 * ORIGINAL token's second byte for lowercase 'i': MIN therefore means max,
 * while MiN means min. Preserve that native quirk instead of normalizing it. */
export function parseOriginalEffectRule(text: string): OriginalEffectRule {
  if (typeof text !== 'string' || text.length > 4096) fail('bounded string row required')
  const tokens = text.split(/[ ,]+/).filter(token => token.length !== 0)
  const categories: OriginalResourceEffectChange[][] = [[], [], [], [], [], []]
  for (let at = 0; at < tokens.length; ) {
    const symbol = asciiLower(tokens[at++]!),
      family = symbols.findIndex(names => names.includes(symbol))
    if (family < 0) fail('unknown effect symbol')
    const changes = categories[family]!
    if (changes.length >= 7) fail('more than seven changes in one category')
    const operand = tokens[at++]
    if (operand === undefined) fail('effect symbol has no operator')
    const bound = asciiLower(operand)
    let operator: number, value: number
    if (bound === 'min' || bound === 'max') {
      operator = operand[1] === 'i' ? 3 : 4
      const number = tokens[at++]
      if (number === undefined) fail('bound operator has no integer')
      value = integer(number)
    } else if (operand[0] === '+' || operand[0] === '-') {
      const percent = operand.endsWith('%')
      operator = percent ? 5 : 0
      value = integer(percent ? operand.slice(0, -1) : operand)
    } else if (operand[0] === '*' || operand[0] === '/') {
      operator = operand[0] === '*' ? 1 : 2
      value = integer(operand.slice(1))
    } else return fail('unknown effect operator')
    changes.push(Object.freeze({ id: symbols[family]!.indexOf(symbol), operator, value }))
  }
  return Object.freeze({
    stats: Object.freeze(categories[0]!),
    basicSkills: Object.freeze(categories[1]!),
    techSkills: Object.freeze(categories[2]!),
    resistances: Object.freeze(categories[3]!),
    expertise: Object.freeze(categories[4]!),
    special: Object.freeze(categories[5]!),
  })
}
