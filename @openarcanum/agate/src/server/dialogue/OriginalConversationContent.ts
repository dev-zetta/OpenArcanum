// SPDX-License-Identifier: GPL-3.0-or-later
import {
  compileOriginalDialogue,
  freezeDialogue,
  type OriginalDialogueDocument,
  type OriginalDialogueProgram,
} from './OriginalDialogueSyntax'
import {
  createOriginalDialogueTextResolver,
  type OriginalDialogueTextCatalogDocument,
  type OriginalDialogueTextResolver,
} from './OriginalDialogueText'
import { createOriginalAreas, type OriginalAreas, type OriginalAreasDocument } from './OriginalAreas'
import { readOriginalRaceReactions, type OriginalRaceReactions } from './OriginalRaceReactions'
import {
  readOriginalSocialCatalog,
  originalSocialActor,
  originalSocialInt,
  type OriginalSocialCatalog,
  type OriginalSocialDescriptor,
  type OriginalSocialWorldEntry,
  type OriginalSocialActor,
} from './OriginalSocialCatalog'

export interface OriginalConversationDefinition {
  readonly id: string
  readonly label: string
  readonly scriptId: string
}
/** The module profile identifies this reviewed combination. Each input keeps
 * its own original source profile; a mixed-source module never relabels it. */
export interface OriginalConversationContentDocument {
  readonly format: 'openarcanum-original-conversations'
  readonly version: 1
  readonly sourceProfile: string
  readonly social: OriginalSocialDescriptor
  readonly text: string
  readonly names: string
  readonly areas: string
  readonly raceReactions?: string
  readonly programs: readonly {
    readonly scriptId: string
    readonly path: string
    readonly sourceProfile: string
    readonly sourceSha256: string
  }[]
  readonly targets: readonly OriginalConversationDefinition[]
}
export interface OriginalNameSource {
  readonly archive: string
  readonly archiveSha256?: string
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly byteLength: number
  readonly archiveOffset?: number
}
export interface OriginalNamesDocument {
  readonly format: 'openarcanum-original-name-catalog'
  readonly version: 1
  readonly sourceProfile: string
  readonly sources: readonly OriginalNameSource[]
  readonly rows: readonly {
    readonly field: 'DESCRIPTION' | 'CRITTER_DESCRIPTION_UNKNOWN'
    readonly id: number
    readonly text: string
    readonly sourceEntry: string
    readonly sourceSha256: string
  }[]
  /** Metadata only. An accepted authority player name takes precedence. */
  readonly pcPlayerName: {
    readonly sourcePath: string
    readonly field: 'PC_PLAYER_NAME'
    readonly value: OriginalSocialActor['fields'][string]
    readonly source: OriginalSocialActor['source']
    readonly policy: string
  }
  readonly selectionEvidence: { readonly function: 'description_get0x4D4210'; readonly rule: string }
}
export interface OriginalNames {
  readonly document: OriginalNamesDocument
  npcName(sourcePath: string): string
}
export interface OriginalConversationContent {
  readonly sourceProfile: string
  readonly catalog: OriginalSocialCatalog
  readonly definitions: readonly OriginalConversationDefinition[]
  readonly programs: ReadonlyMap<string, OriginalDialogueProgram>
  readonly text: OriginalDialogueTextResolver
  readonly names: OriginalNames
  readonly areas: OriginalAreas
  readonly raceReactions?: OriginalRaceReactions
}
export interface OriginalConversationContentReader {
  /** Callers capture these exact bytes/JSON in the world's content identity. */
  readBytes(path: string): Promise<Uint8Array | undefined>
  readJson(path: string): Promise<unknown>
  readonly world: readonly OriginalSocialWorldEntry[]
}
const conversationContents = new WeakSet<object>(),
  conversationContentHas = WeakSet.prototype.has,
  conversationContentAdd = WeakSet.prototype.add,
  conversationContentApply = Reflect.apply
/** Exact loader-produced immutable programs/text/catalog, never a DTO grant. */
export function assertOriginalConversationContent(content: OriginalConversationContent): void {
  if (!conversationContentApply(conversationContentHas, conversationContents, [content]))
    throw new OriginalConversationContentError(
      'INCOMPATIBLE_ORIGINAL_CONTENT',
      'Genuine loaded conversation content required',
    )
}
export class OriginalConversationContentError extends Error {
  constructor(
    readonly code: 'INVALID_ORIGINAL_CONVERSATIONS' | 'MISSING_ORIGINAL_CONTENT' | 'INCOMPATIBLE_ORIGINAL_CONTENT',
    message: string,
    readonly path?: string,
  ) {
    super(`Original conversation content${path ? ` ${path}` : ''}: ${message}`)
    this.name = 'OriginalConversationContentError'
  }
}
export const ORIGINAL_CONVERSATION_CONTENT_LIMITS = Object.freeze({
  programs: 64,
  targets: 64,
  jsonCharacters: 32 * 1024 * 1024,
  jsonNodes: 2000000,
  jsonDepth: 64,
})
const fail = (message: string, path?: string): never => {
  throw new OriginalConversationContentError('INVALID_ORIGINAL_CONVERSATIONS', message, path)
}
const incompatible = (message: string, path?: string): never => {
  throw new OriginalConversationContentError('INCOMPATIBLE_ORIGINAL_CONTENT', message, path)
}
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
const path = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part !== '.' && part !== '..')
const jsonPath = (value: unknown): value is string => path(value) && value.endsWith('.json')
const profile = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z][a-z0-9._:-]{0,127}$/.test(value)
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const integer = (value: unknown, minimum = 0, maximum = 0x7fffffff): value is number =>
  Number.isSafeInteger(value) && (value as number) >= minimum && (value as number) <= maximum
const text = (value: unknown, limit = 10000): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= limit &&
  !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)
const scriptId = (value: unknown): value is string =>
  typeof value === 'string' && /^arcanum:[1-9]\d*$/.test(value) && integer(Number(value.slice(8)), 1)

/** JSON callbacks are structural data, never class instances or executable
 * loaders. Bound their complete shape before compiling or retaining it. */
function boundedJson(input: unknown, assetPath?: string): void {
  const seen = new Set<object>(),
    pending = [{ value: input, depth: 0 }]
  let nodes = 0,
    characters = 0
  while (pending.length) {
    const { value, depth } = pending.pop()!
    if (
      ++nodes > ORIGINAL_CONVERSATION_CONTENT_LIMITS.jsonNodes ||
      depth > ORIGINAL_CONVERSATION_CONTENT_LIMITS.jsonDepth
    )
      fail('JSON shape exceeds the declared budget', assetPath)
    if (value === null || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) continue
    if (typeof value === 'string') {
      characters += value.length
      if (characters > ORIGINAL_CONVERSATION_CONTENT_LIMITS.jsonCharacters)
        fail('JSON text exceeds the declared budget', assetPath)
      continue
    }
    if ((!Array.isArray(value) && !record(value)) || seen.has(value as object))
      fail('Expected acyclic plain JSON data', assetPath)
    seen.add(value as object)
    for (const key of Reflect.ownKeys(value as object)) {
      if (Array.isArray(value) && key === 'length') continue
      if (typeof key !== 'string') return fail('JSON symbol properties are unsupported', assetPath)
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!
      if (!Object.hasOwn(descriptor, 'value')) fail('JSON accessors are unsupported', assetPath)
      characters += key.length
      if (characters > ORIGINAL_CONVERSATION_CONTENT_LIMITS.jsonCharacters)
        fail('JSON text exceeds the declared budget', assetPath)
      pending.push({ value: descriptor.value, depth: depth + 1 })
    }
  }
}
function readonlyMap<Key, Value>(entries: readonly (readonly [Key, Value])[]): ReadonlyMap<Key, Value> {
  const values = new Map(entries)
  const result: ReadonlyMap<Key, Value> = Object.freeze({
    get size() {
      return values.size
    },
    get: (key: Key) => values.get(key),
    has: (key: Key) => values.has(key),
    entries: () => values.entries(),
    keys: () => values.keys(),
    values: () => values.values(),
    [Symbol.iterator]: () => values[Symbol.iterator](),
    forEach: (callback: (value: Value, key: Key, map: ReadonlyMap<Key, Value>) => void, thisArg?: unknown) =>
      values.forEach((value, key) => callback.call(thisArg, value, key, result)),
  })
  return result
}
function names(input: unknown, catalog: OriginalSocialCatalog): OriginalNames {
  if (
    !exact(input, ['format', 'version', 'sourceProfile', 'sources', 'rows', 'pcPlayerName', 'selectionEvidence']) ||
    input.format !== 'openarcanum-original-name-catalog' ||
    input.version !== 1 ||
    !profile(input.sourceProfile) ||
    !Array.isArray(input.sources) ||
    input.sources.length < 1 ||
    input.sources.length > 64 ||
    !Array.isArray(input.rows) ||
    input.rows.length > 100000 ||
    !exact(input.selectionEvidence, ['function', 'rule']) ||
    input.selectionEvidence.function !== 'description_get0x4D4210' ||
    !text(input.selectionEvidence.rule, 4096)
  )
    return fail('Invalid source name catalog')
  const sources = new Map<string, string>(),
    entries = new Map<string, string>()
  for (const source of input.sources) {
    const keys = [
      'archive',
      'sourceEntry',
      'sourceSha256',
      'byteLength',
      ...(record(source) && Object.hasOwn(source, 'archiveSha256') ? ['archiveSha256'] : []),
      ...(record(source) && Object.hasOwn(source, 'archiveOffset') ? ['archiveOffset'] : []),
    ]
    if (
      !exact(source, keys) ||
      !path(source.archive) ||
      !['mes/description.mes', 'mes/gamedesc.mes'].includes(source.sourceEntry as string) ||
      !sha(source.sourceSha256) ||
      !integer(source.byteLength, 1) ||
      (Object.hasOwn(source, 'archiveSha256') && !sha(source.archiveSha256)) ||
      (Object.hasOwn(source, 'archiveOffset') && !integer(source.archiveOffset)) ||
      sources.has(source.sourceEntry as string)
    )
      return fail('Invalid/duplicate source name MES')
    sources.set(source.sourceEntry as string, source.sourceSha256)
  }
  for (const row of input.rows) {
    if (
      !exact(row, ['field', 'id', 'text', 'sourceEntry', 'sourceSha256']) ||
      !['DESCRIPTION', 'CRITTER_DESCRIPTION_UNKNOWN'].includes(row.field as string) ||
      !integer(row.id) ||
      !text(row.text) ||
      row.sourceEntry !== (row.id < 30000 ? 'mes/description.mes' : 'mes/gamedesc.mes') ||
      sources.get(row.sourceEntry as string) !== row.sourceSha256 ||
      entries.has(`${row.field}:${row.id}`)
    )
      return fail('Invalid/duplicate source name row or MES routing')
    entries.set(`${row.field}:${row.id}`, row.text)
  }
  const pc = input.pcPlayerName
  if (
    !exact(pc, ['sourcePath', 'field', 'value', 'source', 'policy']) ||
    !jsonPath(pc.sourcePath) ||
    pc.field !== 'PC_PLAYER_NAME' ||
    !text(pc.policy, 4096)
  )
    return fail('Invalid source PC name metadata')
  const actor = originalSocialActor(catalog, pc.sourcePath)
  if (
    actor.type !== 'Pc' ||
    !exact(pc.source, ['sourceEntry', 'sourceSha256', 'storage', 'span']) ||
    !exact(pc.source.span, ['offset', 'length']) ||
    pc.source.sourceEntry !== actor.source.sourceEntry ||
    pc.source.sourceSha256 !== actor.source.sourceSha256 ||
    pc.source.storage !== actor.source.storage ||
    pc.source.span.offset !== actor.source.span.offset ||
    pc.source.span.length !== actor.source.span.length
  )
    return incompatible('PC name metadata differs from its checked actor source')
  const stored = actor.fields.PC_PLAYER_NAME
  if (
    !(pc.value === null && stored === null) &&
    !(
      exact(pc.value, ['kind', 'text', 'bytes']) &&
      pc.value.kind === 'string' &&
      stored &&
      typeof stored === 'object' &&
      stored.kind === 'string' &&
      pc.value.text === stored.text &&
      pc.value.bytes === stored.bytes
    )
  )
    return incompatible('PC name value differs from its checked original field')
  const document = freezeDialogue(structuredClone(input)) as unknown as OriginalNamesDocument
  return Object.freeze({
    document,
    npcName(sourcePath: string): string {
      const npc = originalSocialActor(catalog, sourcePath)
      if (npc.type !== 'Npc') return fail('Source NPC name requested for a non-NPC', sourcePath)
      return (
        entries.get(`DESCRIPTION:${originalSocialInt(npc, 'DESCRIPTION')}`) ??
        incompatible('No checked DESCRIPTION row for the source NPC', sourcePath)
      )
    },
  })
}

/** Loads one explicit original-content opt-in. The host supplies world rows,
 * source attachment checks and asset identity capture; no fallback content,
 * filesystem traversal, actors or effects are created here. */
export function loadOriginalConversationContent(
  document: OriginalConversationContentDocument,
  reader: OriginalConversationContentReader,
): Promise<OriginalConversationContent>
export function loadOriginalConversationContent(
  document: unknown,
  reader: OriginalConversationContentReader,
): Promise<OriginalConversationContent | null>
export async function loadOriginalConversationContent(
  document: unknown,
  reader: OriginalConversationContentReader,
): Promise<OriginalConversationContent | null> {
  // Absence is the existing optional module opt-in. A present malformed
  // descriptor still fails; it never falls back after a failed source check.
  if (document === undefined || document === null) return null
  boundedJson(document)
  if (
    !exact(document, [
      'format',
      'version',
      'sourceProfile',
      'social',
      'text',
      'names',
      'areas',
      'programs',
      'targets',
      ...(record(document) && Object.hasOwn(document, 'raceReactions') ? ['raceReactions'] : []),
    ]) ||
    document.format !== 'openarcanum-original-conversations' ||
    document.version !== 1 ||
    !profile(document.sourceProfile) ||
    !exact(document.social, ['format', 'version', 'catalog', 'sha256']) ||
    document.social.format !== 'openarcanum-original-social-module' ||
    document.social.version !== 1 ||
    !jsonPath(document.social.catalog) ||
    !sha(document.social.sha256) ||
    !jsonPath(document.text) ||
    !jsonPath(document.names) ||
    !jsonPath(document.areas) ||
    (Object.hasOwn(document, 'raceReactions') && !jsonPath(document.raceReactions)) ||
    !Array.isArray(document.programs) ||
    document.programs.length < 1 ||
    document.programs.length > ORIGINAL_CONVERSATION_CONTENT_LIMITS.programs ||
    !Array.isArray(document.targets) ||
    document.targets.length < 1 ||
    document.targets.length > ORIGINAL_CONVERSATION_CONTENT_LIMITS.targets ||
    !reader ||
    typeof reader.readBytes !== 'function' ||
    typeof reader.readJson !== 'function' ||
    !Array.isArray(reader.world)
  )
    return fail('Invalid original conversation module descriptor')
  const paths = new Set([
      document.social.catalog,
      document.text,
      document.names,
      document.areas,
      ...(document.raceReactions ? [document.raceReactions] : []),
    ]),
    ids = new Set<string>(),
    targetIds = new Set<string>()
  if (paths.size !== 4 + Number(Object.hasOwn(document, 'raceReactions')))
    return fail('Original content assets must have distinct canonical paths')
  for (const entry of document.programs) {
    if (
      !exact(entry, ['scriptId', 'path', 'sourceProfile', 'sourceSha256']) ||
      !scriptId(entry.scriptId) ||
      !jsonPath(entry.path) ||
      !profile(entry.sourceProfile) ||
      !sha(entry.sourceSha256) ||
      ids.has(entry.scriptId) ||
      paths.has(entry.path)
    )
      return fail('Invalid/duplicate original DLG program declaration')
    ids.add(entry.scriptId)
    paths.add(entry.path)
  }
  for (const entry of document.targets) {
    if (
      !exact(entry, ['id', 'label', 'scriptId']) ||
      !jsonPath(entry.id) ||
      !text(entry.label, 128) ||
      !scriptId(entry.scriptId) ||
      !ids.has(entry.scriptId) ||
      targetIds.has(entry.id)
    )
      return fail('Invalid/duplicate source NPC conversation target')
    targetIds.add(entry.id)
  }
  const descriptor = structuredClone(document) as unknown as OriginalConversationContentDocument
  const load = async (assetPath: string): Promise<unknown> => {
    const value = await reader.readJson(assetPath)
    if (value === undefined || value === null)
      throw new OriginalConversationContentError(
        'MISSING_ORIGINAL_CONTENT',
        'Required JSON asset is missing',
        assetPath,
      )
    boundedJson(value, assetPath)
    return value
  }
  const [bytes, textDocument, nameDocument, areaDocument, raceDocument, ...programDocuments] = await Promise.all([
    reader.readBytes(descriptor.social.catalog),
    load(descriptor.text),
    load(descriptor.names),
    load(descriptor.areas),
    descriptor.raceReactions ? load(descriptor.raceReactions) : undefined,
    ...descriptor.programs.map(entry => load(entry.path)),
  ])
  if (!(bytes instanceof Uint8Array))
    throw new OriginalConversationContentError(
      'MISSING_ORIGINAL_CONTENT',
      'Required raw social catalog is missing',
      descriptor.social.catalog,
    )
  const catalog = readOriginalSocialCatalog(bytes, descriptor.social, reader.world),
    programs = descriptor.programs.map((entry, index): readonly [string, OriginalDialogueProgram] => {
      const input = programDocuments[index]
      if (
        !record(input) ||
        input.id !== Number(entry.scriptId.slice(8)) ||
        input.sourceProfile !== entry.sourceProfile ||
        input.sha256 !== entry.sourceSha256
      )
        return incompatible('DLG identity/profile/source hash differs from the declared program', entry.path)
      return [entry.scriptId, compileOriginalDialogue(input as unknown as OriginalDialogueDocument)]
    })
  const textResolver = createOriginalDialogueTextResolver(textDocument as OriginalDialogueTextCatalogDocument),
    nameResolver = names(nameDocument, catalog),
    areas = createOriginalAreas(areaDocument as OriginalAreasDocument)
  for (const definition of descriptor.targets) {
    if (originalSocialActor(catalog, definition.id).type !== 'Npc')
      return incompatible('Conversation target is not a checked source NPC', definition.id)
    nameResolver.npcName(definition.id)
  }
  const result = Object.freeze({
    sourceProfile: descriptor.sourceProfile,
    catalog,
    definitions: freezeDialogue(descriptor.targets),
    programs: readonlyMap(programs),
    text: textResolver,
    names: nameResolver,
    areas,
    ...(raceDocument !== undefined ? { raceReactions: readOriginalRaceReactions(raceDocument) } : {}),
  })
  conversationContentApply(conversationContentAdd, conversationContents, [result])
  return result
}
