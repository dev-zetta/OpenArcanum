// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { readCapturedContentBytes, readCapturedContentJson } from '../authority/ContentIdentity'

export interface OriginalDialogueServiceContentLoader {
  loadJsonFile(filename: string, ...args: unknown[]): Promise<unknown>
}
export interface OriginalDialogueServiceContentDocument {
  readonly format: 'openarcanum-original-dialogue-service-content'
  readonly version: 1
  readonly profile: 'native-basic-skill-mes-v1'
  readonly source: Readonly<{ sourceEntry: 'mes/skill.mes'; path: string; sha256: string }>
}
/** Captured source text only. This grants no actor, dialogue, training, Gold,
 * effect, lifecycle or ScriptTransactionDraft permission. */
export interface OriginalDialogueServiceContent {
  readonly profile: 'native-basic-skill-mes-v1'
  readonly identity: string
}

const RULES = 'rules/OriginalDialogueServiceContent.json',
  PROFILE = 'native-basic-skill-mes-v1' as const,
  freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  keys = Reflect.ownKeys,
  prototype = Object.getPrototypeOf,
  apply = Reflect.apply,
  integer = Number.isInteger,
  isProxy = types.isProxy,
  isBytes = types.isUint8Array,
  byteLength = descriptor(prototype(Uint8Array.prototype), 'byteLength')!.get!,
  set = Uint8Array.prototype.set,
  WeakTable = WeakMap,
  weakGet = WeakMap.prototype.get,
  weakSet = WeakMap.prototype.set,
  contents = new WeakTable<object, readonly string[]>()
function fail(detail: string): never {
  throw Object.assign(new Error('Original dialogue service content: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_DIALOGUE_SERVICE_CONTENT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function data(value: object, key: PropertyKey): unknown {
  const field = descriptor(value, key)
  check(field && own(field, 'value'), 'own declaration DATA required: ' + String(key))
  return field.value
}
function exact(value: unknown, names: readonly string[]): asserts value is Record<string, unknown> {
  check(value && typeof value === 'object' && !isProxy(value), 'plain declaration required')
  const parent = prototype(value)
  check(parent === Object.prototype || parent === null, 'ordinary declaration prototype required')
  check(
    keys(value).length === names.length && names.every(name => own(value, name)),
    'exact declaration fields required',
  )
  for (const name of names) data(value, name)
}
function sourcePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    !/[\\:\x00-\x1f\x7f]/.test(value) &&
    value.split('/').every(part => !!part && part.trim() === part && part !== '.' && part !== '..')
  )
}
function declaration(value: unknown): OriginalDialogueServiceContentDocument {
  exact(value, ['format', 'version', 'profile', 'source'])
  check(
    value.format === 'openarcanum-original-dialogue-service-content' &&
      value.version === 1 &&
      value.profile === PROFILE,
    'unreviewed declaration profile',
  )
  const source = value.source
  exact(source, ['sourceEntry', 'path', 'sha256'])
  check(
    source.sourceEntry === 'mes/skill.mes' &&
      sourcePath(source.path) &&
      typeof source.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(source.sha256),
    'invalid source MES reference',
  )
  return freeze({
    format: value.format,
    version: 1,
    profile: PROFILE,
    source: freeze({ sourceEntry: source.sourceEntry, path: source.path, sha256: source.sha256 }),
  })
}
function copiedBytes(value: unknown): Uint8Array {
  check(isBytes(value) && !isProxy(value), 'source bytes required')
  const length = apply(byteLength, value, []) as number
  check(length > 0 && length <= 65536, 'source must contain1..65536 bytes')
  const result = new Uint8Array(length)
  apply(set, result, [value])
  return result
}
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')

/** The fixed JSON declaration is read through the actual active content
 * capture. Its declared raw hash enters that content identity; byte reads
 * alone do not. Edited source text must change the declaration and identity.
 * Native4C5BD0 loads basic names0..11 from mes/skill.mes, and4C62B0 indexes
 * the resulting private table. This owner retains exact source spelling. */
export async function loadOriginalDialogueServiceContent(
  capture: unknown,
  loader: OriginalDialogueServiceContentLoader,
): Promise<OriginalDialogueServiceContent | null> {
  const value = await readCapturedContentJson(capture, loader, RULES)
  if (value === null || value === undefined) return null
  const document = declaration(value),
    bytes = copiedBytes(await readCapturedContentBytes(capture, loader, document.source.path)),
    digest = hash(bytes)
  check(digest === document.source.sha256, 'source MES hash changed')
  const rows = parseOriginalMes(bytes)
  check(rows.size > 0 && rows.size <= 1024, 'bounded MES table required')
  const labels: string[] = []
  for (let id = 0; id < 12; id++) {
    const label = rows.get(id)
    check(
      typeof label === 'string' &&
        label.length > 0 &&
        label.length <= 128 &&
        label.trim() === label &&
        !/[\x00-\x1f\x7f]/.test(label),
      'missing or invalid basic skill name: ' + id,
    )
    labels.push(label)
  }
  const names = freeze(labels),
    content: OriginalDialogueServiceContent = freeze({
      profile: PROFILE,
      identity: hash(JSON.stringify([document, digest, names])),
    })
  apply(weakSet, contents, [content, names])
  return content
}

/** Defining-owner read; a copied record or caller-provided label is refused. */
export function readOriginalDialogueServiceBasicSkillName(
  content: OriginalDialogueServiceContent,
  skillId: number,
): string {
  const names =
    content && typeof content === 'object'
      ? (apply(weakGet, contents, [content]) as readonly string[] | undefined)
      : undefined
  check(names, 'foreign dialogue service content')
  check(integer(skillId) && skillId >= 0 && skillId < 12, 'basic skill0..11 required')
  return names[skillId]!
}
