// SPDX-License-Identifier: GPL-3.0-or-later
import {
  createOriginalInterfaceIconLoader,
  ORIGINAL_INTERFACE_ICON_LIMITS,
  type OriginalInterfaceIcon,
  type OriginalInterfaceIconDocument,
  type OriginalInterfaceIconFile,
  type OriginalInterfaceIconFrame,
} from './OriginalInterfaceIconContent'
export type OriginalSelectedIconFile = OriginalInterfaceIconFile
export type OriginalSelectedIconFrame = OriginalInterfaceIconFrame
export type OriginalSelectedIcon = OriginalInterfaceIcon
export interface OriginalSelectedIconDocument extends OriginalInterfaceIconDocument {
  readonly format: 'openarcanum-original-selected-icons'
  readonly profile: 'native-selected-icons-v1'
}
export interface OriginalSelectedIconContent {
  readonly identity: string
  readonly sources: readonly OriginalSelectedIconFile[]
  icon(index: number): OriginalSelectedIcon | null
}
export const ORIGINAL_SELECTED_ICON_LIMITS = ORIGINAL_INTERFACE_ICON_LIMITS
export const ORIGINAL_SELECTED_ICON_INDEXES = Object.freeze([
  435, 436, 437, 786, 832, 833, 834, 835, 836, 837, 838, 839,
] as const)
const contents = new WeakSet<object>()
const loader = createOriginalInterfaceIconLoader({
  format: 'openarcanum-original-selected-icons',
  profile: 'native-selected-icons-v1',
  assets: 'SelectedIcons',
  indexes: ORIGINAL_SELECTED_ICON_INDEXES,
  requireAll: false,
  label: 'Original selected icons',
  code: 'UNSUPPORTED_ORIGINAL_SELECTED_ICONS',
  indexError: 'unsupported noncritter icon index',
})
export const originalSelectedIconSourceEntry = loader.sourceEntry
export function assertOriginalSelectedIconContent(value: unknown): asserts value is OriginalSelectedIconContent {
  if (!value || typeof value !== 'object' || !contents.has(value))
    throw Object.assign(new Error('Original selected icons: foreign icon content'), {
      code: 'UNSUPPORTED_ORIGINAL_SELECTED_ICONS',
    })
}
export async function loadOriginalSelectedIconContent(
  value: unknown,
  reader: {
    readBytes(path: string): Promise<Uint8Array | undefined>
  },
): Promise<OriginalSelectedIconContent> {
  const loaded = await loader.load(value, reader)
  const content: OriginalSelectedIconContent = Object.freeze({
    identity: loaded.identity,
    sources: loaded.sources,
    icon: loaded.icon,
  })
  contents.add(content)
  return content
}
