// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { parseOriginalEffectRule, type OriginalEffectRule } from '../../shared/character/OriginalEffectRules'

function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error('Original expertise content: ' + detail)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain own DATA required',
  )
  check(Reflect.ownKeys(value).length === keys.length, 'exact declaration fields required')
  const result: Record<string, unknown> = {}
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    check(d && Object.hasOwn(d, 'value'), 'own DATA ' + key + ' required')
    result[key] = d.value
  }
  return result
}
const admitted = new WeakSet<OriginalExpertiseContent>()
/** Verified manual rows, plus exact resource318 under explicit version2.
 * Parsing arbitrary effect text does not
 * grant the resource/skill/resistance setters needed for other effect families. */
export class OriginalExpertiseContent {
  readonly identity: string
  readonly version: 1 | 2
  readonly #rows: ReadonlyMap<number, OriginalEffectRule>
  constructor(identity: string, rows: ReadonlyMap<number, OriginalEffectRule>, version: 1 | 2 = 1) {
    this.identity = identity
    this.#rows = rows
    this.version = version
  }
  rule(id: number): OriginalEffectRule {
    assertOriginalExpertiseContent(this)
    const row = this.#rows.get(id)
    check(row, 'effect is outside the declared original manual/resource profile')
    return row
  }
}
export function assertOriginalExpertiseContent(value: unknown): asserts value is OriginalExpertiseContent {
  check(value instanceof OriginalExpertiseContent && admitted.has(value), 'actual verified expertise content required')
}
export async function loadOriginalExpertiseContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<unknown> },
): Promise<OriginalExpertiseContent | null> {
  if (value === undefined || value === null) return null
  const declaration = data(value, ['format', 'version', 'effects']),
    source = data(declaration.effects, ['path', 'sha256'])
  check(
    declaration.format === 'openarcanum-original-expertise-effects' &&
      (declaration.version === 1 || declaration.version === 2),
    'unsupported profile',
  )
  const path = source.path,
    sha256 = source.sha256
  check(
    typeof path === 'string' &&
      path.length <= 1024 &&
      !path.startsWith('/') &&
      !/[\\:\x00-\x1f]/.test(path) &&
      path.split('/').every(p => p && p !== '.' && p !== '..'),
    'confined local effects path required',
  )
  check(typeof sha256 === 'string' && /^[a-f0-9]{64}$/.test(sha256), 'full effects SHA256 required')
  const input = await reader.readBytes(path)
  check(
    input instanceof Uint8Array && !types.isProxy(input) && input.byteLength <= 4 * 1024 * 1024,
    'bounded effects bytes required',
  )
  const bytes = Buffer.from(input)
  check(createHash('sha256').update(bytes).digest('hex') === sha256, 'effects bytes differ')
  const mes = parseOriginalMes(bytes),
    rows = new Map<number, OriginalEffectRule>()
  for (let id = 168; id <= 175; id++) {
    const text = mes.get(id)
    check(typeof text === 'string', 'complete original manual rule set required')
    const rule = parseOriginalEffectRule(text)
    check(
      ['stats', 'basicSkills', 'techSkills', 'resistances', 'special'].every(
        k => rule[k as keyof OriginalEffectRule].length === 0,
      ) &&
        rule.expertise.length === 1 &&
        rule.expertise[0]!.id === id - 168 &&
        rule.expertise[0]!.operator === 0 &&
        rule.expertise[0]!.value === 1,
      'original manual effect must be its exact expertise-only +1',
    )
    rows.set(id, rule)
  }
  if (declaration.version === 2) {
    const text = mes.get(318)
    check(typeof text === 'string', 'original resource effect318 required')
    const rule = parseOriginalEffectRule(text)
    check(
      ['stats', 'basicSkills', 'techSkills', 'resistances', 'expertise'].every(
        k => rule[k as keyof OriginalEffectRule].length === 0,
      ) &&
        JSON.stringify(rule.special) ===
          JSON.stringify([
            { id: 0, operator: 0, value: 1 },
            { id: 1, operator: 0, value: 1 },
          ]),
      'effect318 requires exact ordered maxhps/maxfatigue +1',
    )
    rows.set(318, rule)
  }
  const identity = createHash('sha256')
    .update(
      JSON.stringify([
        declaration.version === 1 ? 'original-manual-expertise-v1' : 'original-manual-resource-effects-v2',
        path,
        sha256,
        [...rows],
      ]),
    )
    .digest('hex')
  const content = new OriginalExpertiseContent(identity, rows, declaration.version)
  Object.freeze(content)
  admitted.add(content)
  return content
}
