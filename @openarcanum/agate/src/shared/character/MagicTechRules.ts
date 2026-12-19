// SPDX-License-Identifier: GPL-3.0-or-later
/** Explicit owned-world inputs for the original stat16 formula. Spell learning
 * and arbitrary native effect collections are intentionally not fabricated. */
export interface MagicTechRules {
  readonly format: 'openarcanum-magic-tech'
  readonly version: 1
  readonly profile: 'original-aptitude-no-spells-v1'
  readonly player: { readonly id: '0'; readonly sourcePath: string; readonly magicPoints: 0 }
  readonly npcs: readonly {
    readonly id: string
    readonly effectiveMagicPoints: number
    readonly effectiveTechnologyPoints: number
  }[]
  readonly sectors: readonly {
    readonly mapId: string
    readonly x: number
    readonly y: number
    readonly adjustment: number
  }[]
}
const admitted = new WeakSet<object>()
const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> =>
  record(value) &&
  Reflect.ownKeys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value, key) && Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'))
const integer = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum
const text = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 256 &&
  value === value.trim() &&
  !/[\x00-\x1f\x7f]/.test(value)
const path = (value: unknown): value is string =>
  text(value) &&
  !value.startsWith('/') &&
  !value.includes('\\') &&
  !value.split('/').some(part => !part || part === '.' || part === '..')
const fail = (): never => {
  throw new Error('Invalid original magick/technology world profile')
}

export function parseMagicTechRules(raw: unknown): MagicTechRules | null {
  if (raw === null || raw === undefined) return null
  if (
    !exact(raw, ['format', 'version', 'profile', 'player', 'npcs', 'sectors']) ||
    raw.format !== 'openarcanum-magic-tech' ||
    raw.version !== 1 ||
    raw.profile !== 'original-aptitude-no-spells-v1' ||
    !exact(raw.player, ['id', 'sourcePath', 'magicPoints']) ||
    raw.player.id !== '0' ||
    !path(raw.player.sourcePath) ||
    raw.player.magicPoints !== 0 ||
    !Array.isArray(raw.npcs) ||
    raw.npcs.length > 128 ||
    !Array.isArray(raw.sectors) ||
    !raw.sectors.length ||
    raw.sectors.length > 4096
  )
    return fail()
  const ids = new Set<string>(),
    cells = new Set<string>()
  const npcs = raw.npcs.map(row => {
    if (
      !exact(row, ['id', 'effectiveMagicPoints', 'effectiveTechnologyPoints']) ||
      !path(row.id) ||
      row.id === '0' ||
      ids.has(row.id) ||
      !integer(row.effectiveMagicPoints, 0, 210) ||
      !integer(row.effectiveTechnologyPoints, 0, 210)
    )
      return fail()
    ids.add(row.id)
    return Object.freeze({
      id: row.id,
      effectiveMagicPoints: row.effectiveMagicPoints,
      effectiveTechnologyPoints: row.effectiveTechnologyPoints,
    })
  })
  const sectors = raw.sectors.map(row => {
    if (
      !exact(row, ['mapId', 'x', 'y', 'adjustment']) ||
      !text(row.mapId) ||
      !integer(row.x, 0, 32767) ||
      !integer(row.y, 0, 32767) ||
      !integer(row.adjustment, -0x80000000, 0x7fffffff)
    )
      return fail()
    const key = JSON.stringify([row.mapId, row.x, row.y])
    if (cells.has(key)) return fail()
    cells.add(key)
    return Object.freeze({ mapId: row.mapId, x: row.x, y: row.y, adjustment: row.adjustment })
  })
  const rules: MagicTechRules = Object.freeze({
    format: 'openarcanum-magic-tech',
    version: 1,
    profile: 'original-aptitude-no-spells-v1',
    player: Object.freeze({ id: '0', sourcePath: raw.player.sourcePath, magicPoints: 0 }),
    npcs: Object.freeze(npcs),
    sectors: Object.freeze(sectors),
  })
  admitted.add(rules)
  return rules
}
export function assertMagicTechRules(value: MagicTechRules): void {
  if (!value || !admitted.has(value)) fail()
}
