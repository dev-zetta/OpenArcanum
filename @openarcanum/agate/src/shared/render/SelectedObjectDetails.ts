// SPDX-License-Identifier: GPL-3.0-or-later
/** Owner-only presentation derived from current native object fields. Native
 * window geometry and the outer selected/requirement dispatcher are separate. */
export interface SelectedDetailIcon {
  readonly index: number
  readonly assetPath: string
  readonly imageWidth: number
  readonly imageHeight: number
  readonly frame: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
}
export interface SelectedObjectDetails {
  readonly version: 1
  readonly objectType: 'portal' | 'container' | 'scenery'
  readonly status: 'ready' | 'unavailable'
  readonly icon: SelectedDetailIcon | null
  readonly statusText: string | null
  readonly health: { readonly current: number; readonly maximum: number; readonly text: string } | null
}
function fail(detail: string): never {
  throw new Error(`Invalid authoritative selected details: ${detail}`)
}
const integer = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum
function record(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length ||
    !keys.every(key => {
      const field = Object.getOwnPropertyDescriptor(value, key)
      return field && Object.hasOwn(field, 'value')
    })
  )
    fail('exact own data fields required')
}
export function readSelectedDetailIcon(input: unknown): SelectedDetailIcon {
  record(input, ['index', 'assetPath', 'imageWidth', 'imageHeight', 'frame'])
  if (
    !integer(input.index, 0, 0xfff) ||
    typeof input.assetPath !== 'string' ||
    input.assetPath.length > 2048 ||
    !/^asset:\/\/Gfx\/2D\/SelectedIcons\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.png$/.test(input.assetPath) ||
    !integer(input.imageWidth, 1, 8192) ||
    !integer(input.imageHeight, 1, 8192) ||
    input.imageWidth * input.imageHeight > 16 * 1024 * 1024
  )
    fail('bounded icon supplier required')
  const frame = input.frame
  record(frame, ['x', 'y', 'width', 'height'])
  if (
    !integer(frame.x, 0, input.imageWidth - 1) ||
    !integer(frame.y, 0, input.imageHeight - 1) ||
    !integer(frame.width, 1, input.imageWidth - frame.x) ||
    !integer(frame.height, 1, input.imageHeight - frame.y)
  )
    fail('icon frame is outside its image')
  return Object.freeze({
    index: input.index,
    assetPath: input.assetPath,
    imageWidth: input.imageWidth,
    imageHeight: input.imageHeight,
    frame: Object.freeze({ x: frame.x, y: frame.y, width: frame.width, height: frame.height }),
  })
}
export function readSelectedObjectDetails(input: unknown): SelectedObjectDetails {
  record(input, ['version', 'objectType', 'status', 'icon', 'statusText', 'health'])
  if (
    input.version !== 1 ||
    !['portal', 'container', 'scenery'].includes(input.objectType as string) ||
    !['ready', 'unavailable'].includes(input.status as string) ||
    (input.statusText !== null &&
      (typeof input.statusText !== 'string' || input.statusText.length > 1999 || input.statusText.includes('\0')))
  )
    fail('detail identity or text')
  const icon = input.icon === null ? null : readSelectedDetailIcon(input.icon)
  let health: SelectedObjectDetails['health'] = null
  if (input.health !== null) {
    const value = input.health
    record(value, ['current', 'maximum', 'text'])
    if (
      !integer(value.current, -0x80000000, 0x7fffffff) ||
      !integer(value.maximum, -0x80000000, 0x7fffffff) ||
      value.text !== `${value.current}/${value.maximum}`
    )
      fail('signed native HP and matching text required')
    health = Object.freeze({ current: value.current, maximum: value.maximum, text: value.text as string })
  }
  if (input.status === 'ready' && !icon) fail('complete details require their source icon')
  if (input.status === 'ready' && input.objectType !== 'scenery' && input.statusText === null)
    fail('complete status details required')
  if (input.status === 'ready' && input.objectType === 'portal' && !health) fail('Portal details always include HP')
  return Object.freeze({
    version: 1,
    objectType: input.objectType as SelectedObjectDetails['objectType'],
    status: input.status as SelectedObjectDetails['status'],
    icon,
    statusText: input.statusText as string | null,
    health,
  })
}
