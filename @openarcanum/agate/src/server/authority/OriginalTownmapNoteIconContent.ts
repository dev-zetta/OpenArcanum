// SPDX-License-Identifier: GPL-3.0-or-later
import {
  createOriginalInterfaceIconLoader,
  ORIGINAL_INTERFACE_ICON_LIMITS,
  type OriginalInterfaceIcon,
  type OriginalInterfaceIconDocument,
  type OriginalInterfaceIconFile,
} from './OriginalInterfaceIconContent'

export type OriginalTownmapNoteIcon = OriginalInterfaceIcon
export type OriginalTownmapNoteIconFile = OriginalInterfaceIconFile
export interface OriginalTownmapNoteIconDocument extends OriginalInterfaceIconDocument {
  readonly format: 'openarcanum-original-townmap-note-icons'
  readonly profile: 'native-townmap-note-icons-v1'
}
export interface OriginalTownmapNoteIconDimensions {
  readonly width: number
  readonly height: number
}
export interface OriginalTownmapNoteIconType {
  readonly type: number
  readonly index: number
  readonly enabled: true
}
export interface OriginalTownmapNoteIconContent {
  readonly identity: string
  readonly sources: readonly OriginalTownmapNoteIconFile[]
  readonly types: readonly OriginalTownmapNoteIconType[]
  readonly maximumFrameDimensions: OriginalTownmapNoteIconDimensions
  icon(index: number): OriginalTownmapNoteIcon | null
}
/** Public constructor selectors only. Original PE rows and artwork are not
 * embedded here. Actual0055F8D0 enables every initial type and visits all eight. */
export const ORIGINAL_TOWNMAP_NOTE_ICON_INDEXES = Object.freeze([142, 144, 141, 143, 204, 205, 206, 814] as const)
export const ORIGINAL_TOWNMAP_NOTE_ICON_LIMITS = ORIGINAL_INTERFACE_ICON_LIMITS
const contents = new WeakSet<object>()
const loader = createOriginalInterfaceIconLoader({
  format: 'openarcanum-original-townmap-note-icons',
  profile: 'native-townmap-note-icons-v1',
  assets: 'TownmapNoteIcons',
  indexes: ORIGINAL_TOWNMAP_NOTE_ICON_INDEXES,
  requireAll: true,
  label: 'Original townmap note icons',
  code: 'UNSUPPORTED_ORIGINAL_TOWNMAP_NOTE_ICONS',
  indexError: 'unsupported townmap note icon index',
})
export const originalTownmapNoteIconSourceEntry = loader.sourceEntry
export function assertOriginalTownmapNoteIconContent(value: unknown): asserts value is OriginalTownmapNoteIconContent {
  if (!value || typeof value !== 'object' || !contents.has(value))
    throw Object.assign(new Error('Original townmap note icons: foreign icon content'), {
      code: 'UNSUPPORTED_ORIGINAL_TOWNMAP_NOTE_ICONS',
    })
}
export function getOriginalTownmapNoteIconDimensions(
  content: OriginalTownmapNoteIconContent,
): OriginalTownmapNoteIconDimensions {
  assertOriginalTownmapNoteIconContent(content)
  return content.maximumFrameDimensions
}
/** Exact source frame0 maxima, not PNG atlas extents or a conventional marker
 * size. Source frame dimensions are checked by the shared whole-ART loader. */
export async function loadOriginalTownmapNoteIconContent(
  value: unknown,
  reader: {
    readBytes(path: string): Promise<Uint8Array | undefined>
  },
): Promise<OriginalTownmapNoteIconContent> {
  const loaded = await loader.load(value, reader)
  const maximumFrameDimensions = Object.freeze({
    width: Math.max(...loaded.icons.map(icon => icon.frame.width)),
    height: Math.max(...loaded.icons.map(icon => icon.frame.height)),
  })
  const content: OriginalTownmapNoteIconContent = Object.freeze({
    identity: loaded.identity,
    sources: loaded.sources,
    types: Object.freeze(
      ORIGINAL_TOWNMAP_NOTE_ICON_INDEXES.map((index, type) => Object.freeze({ type, index, enabled: true as const })),
    ),
    maximumFrameDimensions,
    icon: loaded.icon,
  })
  contents.add(content)
  return content
}
