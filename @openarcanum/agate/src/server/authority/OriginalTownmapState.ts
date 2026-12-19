// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import { assertOriginalTownmapContent, type OriginalTownmapContent } from './OriginalTownmapContent'
import {
  assertOriginalTownmapNoteIconContent,
  type OriginalTownmapNoteIconContent,
} from './OriginalTownmapNoteIconContent'
import {
  appendOriginalTownmapNote,
  findOriginalTownmapNote,
  type OriginalTownmapNote,
  type OriginalTownmapNoteProfile,
} from './OriginalTownmapNotes'

export interface TownmapCompletedSector {
  readonly mapId: string
  readonly x: number
  readonly y: number
}
export interface TownmapNoteBacking {
  readonly townmapId: number
  readonly nextId: number
  readonly notes: readonly OriginalTownmapNote[]
}
export interface TownmapMode2State {
  readonly cachedTownmapId: number
  readonly nextId: number
  readonly notes: readonly OriginalTownmapNote[]
  readonly backing: readonly TownmapNoteBacking[]
}
export interface TownmapPlayerState {
  readonly id: string
  readonly maps: readonly { readonly id: number; readonly cells: readonly number[] }[]
  readonly completedSector: TownmapCompletedSector | null
  readonly mode2: TownmapMode2State | null
}
export interface OriginalTownmapSnapshot {
  readonly version: 2
  readonly contentIdentity: string
  readonly noteContentIdentity: string | null
  readonly players: readonly TownmapPlayerState[]
}
export interface PreparedTownmapDiscovery extends PreparedScriptParticipant {
  readonly changed: boolean
}
export interface PreparedTownmapNote extends PreparedTownmapDiscovery {
  readonly added: boolean
  readonly duplicateId: number | null
  readonly full: boolean
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) throw Object.assign(new Error(`Original townmap state: ${detail}`), { code: 'TOWNMAP_UNAVAILABLE' })
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
function fields(value: unknown, names: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain data record required',
  )
  check(
    Reflect.ownKeys(value).length === names.length &&
      names.every(name => {
        const descriptor = Object.getOwnPropertyDescriptor(value, name)
        return descriptor && Object.hasOwn(descriptor, 'value')
      }),
    'exact own data fields required',
  )
}
function array(value: unknown, limit: number): readonly unknown[] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain data array required',
  )
  check(value.length <= limit && Reflect.ownKeys(value).length === value.length + 1, 'bounded dense array required')
  return Object.freeze(
    Array.from({ length: value.length }, (_, index) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
      check(descriptor && Object.hasOwn(descriptor, 'value'), 'own array data entries required')
      return descriptor.value as unknown
    }),
  )
}
const identifier = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value)
const i32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const u32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff
const emptyNotes: readonly OriginalTownmapNote[] = Object.freeze([])
const cp1252 = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017d, 0x2018,
  0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
])
function noteText(value: unknown): asserts value is string {
  // Native5605C0 clears250 bytes, then performs an unchecked sized read. This
  // modern natural-note profile retains one byte for NUL; it never truncates.
  check(
    typeof value === 'string' &&
      value.length <= 249 &&
      [...value].every(char => {
        const point = char.codePointAt(0)!
        return point > 0 && (point <= 0x7f || (point >= 0xa0 && point <= 0xff) || cp1252.has(point))
      }),
    'natural note requires at most249 CP1252 bytes without NUL',
  )
}
function coordinates(value: unknown): readonly [number, number] {
  const point = array(value, 2)
  check(point.length === 2 && point.every(i32), 'signed note coordinates required')
  return Object.freeze([point[0], point[1]]) as readonly [number, number]
}
function completedSector(value: unknown): TownmapCompletedSector | null {
  if (value === null) return null
  fields(value, ['mapId', 'x', 'y'])
  check(identifier(value.mapId) && u32(value.x) && u32(value.y), 'completed sector identity required')
  return Object.freeze({ mapId: value.mapId, x: value.x, y: value.y })
}

/** World-owned, character-private discovery. A native cell bit becomes one
 * sorted index; source geometry and raster paths belong to immutable content.
 * Cooperative sharing is deliberately a future explicit gameplay operation. */
export default class OriginalTownmapState {
  readonly #content: OriginalTownmapContent
  readonly #players: readonly string[]
  readonly #noteIdentity: string | null
  readonly #noteProfile: OriginalTownmapNoteProfile | null
  #state: OriginalTownmapSnapshot
  #generation = 0
  #disposed = false
  constructor(
    content: OriginalTownmapContent,
    playerIds: readonly string[],
    options: { noteIcons?: OriginalTownmapNoteIconContent | null } = {},
  ) {
    assertOriginalTownmapContent(content)
    check(
      playerIds.length > 0 &&
        playerIds.length <= 256 &&
        playerIds.every(identifier) &&
        new Set(playerIds).size === playerIds.length,
      'unique character identities required',
    )
    this.#content = content
    this.#players = Object.freeze([...playerIds].sort(compare))
    if (options.noteIcons !== undefined && options.noteIcons !== null)
      assertOriginalTownmapNoteIconContent(options.noteIcons)
    this.#noteIdentity = options.noteIcons?.identity ?? null
    this.#noteProfile = options.noteIcons
      ? Object.freeze({
          maxIconWidth: options.noteIcons.maximumFrameDimensions.width,
          maxIconHeight: options.noteIcons.maximumFrameDimensions.height,
          enabledTypes: Object.freeze(options.noteIcons.types.map(row => row.enabled)),
        })
      : null
    this.#state = Object.freeze({
      version: 2,
      contentIdentity: content.identity,
      noteContentIdentity: this.#noteIdentity,
      players: Object.freeze(
        this.#players.map(id =>
          Object.freeze({
            id,
            maps: Object.freeze([]),
            completedSector: null,
            mode2: this.#noteProfile
              ? Object.freeze({ cachedTownmapId: 0, nextId: 0, notes: emptyNotes, backing: Object.freeze([]) })
              : null,
          }),
        ),
      ),
    })
  }
  #live(): void {
    check(!this.#disposed, 'disposed')
  }
  snapshot(): OriginalTownmapSnapshot {
    this.#live()
    return this.#state
  }
  player(id: string): TownmapPlayerState {
    this.#live()
    const player = this.#state.players.find(row => row.id === id)
    check(player, 'unknown character')
    return player
  }
  prepareDiscovery(playerId: string, townmapId: number, cellIndex: number): PreparedTownmapDiscovery {
    const player = this.player(playerId),
      townmap = this.#content.townmap(townmapId)
    check(
      townmap &&
        Number.isSafeInteger(cellIndex) &&
        cellIndex >= 0 &&
        cellIndex < townmap.info.columns * townmap.info.rows,
      'unknown map or out-of-range cell',
    )
    const previous = player.maps.find(row => row.id === townmapId),
      changed = !previous?.cells.includes(cellIndex)
    const cells = Object.freeze([...(previous?.cells ?? []), ...(changed ? [cellIndex] : [])].sort((a, b) => a - b))
    const maps = Object.freeze(
      [...player.maps.filter(row => row.id !== townmapId), Object.freeze({ id: townmapId, cells })].sort(
        (a, b) => a.id - b.id,
      ),
    )
    const candidate: OriginalTownmapSnapshot = changed
      ? Object.freeze({
          ...this.#state,
          players: Object.freeze(
            this.#state.players.map(row => (row === player ? Object.freeze({ ...player, maps }) : row)),
          ),
        })
      : this.#state
    return Object.freeze({ ...this.#prepare(candidate), changed })
  }
  #replace(player: TownmapPlayerState, replacement: TownmapPlayerState): OriginalTownmapSnapshot {
    return Object.freeze({
      ...this.#state,
      players: Object.freeze(this.#state.players.map(row => (row === player ? replacement : row))),
    })
  }
  #map(id: number, zero = false): void {
    check(i32(id) && ((zero && id === 0) || (id !== 0 && this.#content.townmap(id))), 'unknown note townmap')
  }
  #mode(player: TownmapPlayerState): TownmapMode2State {
    check(this.#noteProfile && player.mode2, 'source-backed note icons are unavailable')
    return player.mode2
  }
  #clear(mode: TownmapMode2State): TownmapMode2State {
    // Native560040 clears an out-of-range cached ID before opening a file.
    // nameCount is the whole parsed MES count, not the admitted TMI count.
    // Backing stores model complete successful writes, not unsafe legacy I/O.
    const save = mode.cachedTownmapId !== 0 && mode.cachedTownmapId < this.#content.nameCount
    const backing = !save
      ? mode.backing
      : Object.freeze(
          [
            ...mode.backing.filter(row => row.townmapId !== mode.cachedTownmapId),
            Object.freeze({ townmapId: mode.cachedTownmapId, nextId: mode.nextId, notes: mode.notes }),
          ].sort((a, b) => a.townmapId - b.townmapId),
        )
    return Object.freeze({ cachedTownmapId: 0, nextId: mode.nextId, notes: emptyNotes, backing })
  }
  #reload(mode: TownmapMode2State, id: number): TownmapMode2State {
    this.#map(id, true)
    const cleared = mode.cachedTownmapId === id ? mode : this.#clear(mode)
    const saved = cleared.backing.find(row => row.townmapId === id)
    // 564FD0 reads an existing file even when cachedID already equals ID. An
    // absent file leaves the current array/counter untouched after any clear.
    return Object.freeze({
      ...cleared,
      cachedTownmapId: id,
      ...(id !== 0 && saved ? { nextId: saved.nextId, notes: saved.notes } : {}),
    })
  }
  /** One candidate for the modern completed-sector hook plus cell discovery.
   * No area discovery, UI button handler or queued position32 is substituted. */
  prepareCompletedPosition(
    playerId: string,
    input: {
      readonly sector: TownmapCompletedSector
      readonly townmapId: number
      readonly cellIndex: number | null
    },
  ): PreparedTownmapDiscovery {
    fields(input, ['sector', 'townmapId', 'cellIndex'])
    const player = this.player(playerId),
      sector = completedSector(input.sector)!
    check(sector, 'completed sector is required')
    this.#map(input.townmapId, true)
    check(
      input.cellIndex === null ||
        (input.townmapId !== 0 &&
          Number.isSafeInteger(input.cellIndex) &&
          input.cellIndex >= 0 &&
          input.cellIndex <
            this.#content.townmap(input.townmapId)!.info.columns * this.#content.townmap(input.townmapId)!.info.rows),
      'unknown map or out-of-range cell',
    )
    const previous = player.completedSector,
      entered = !previous || previous.mapId !== sector.mapId || previous.x !== sector.x || previous.y !== sector.y
    let maps = player.maps
    if (input.cellIndex !== null) {
      const old = maps.find(row => row.id === input.townmapId)
      if (!old?.cells.includes(input.cellIndex))
        maps = Object.freeze(
          [
            ...maps.filter(row => row.id !== input.townmapId),
            Object.freeze({
              id: input.townmapId,
              cells: Object.freeze([...(old?.cells ?? []), input.cellIndex].sort((a, b) => a - b)),
            }),
          ].sort((a, b) => a.id - b.id),
        )
    }
    const mode2 = entered && player.mode2 ? this.#reload(player.mode2, input.townmapId) : player.mode2
    const changed = entered || maps !== player.maps
    const candidate = changed
      ? this.#replace(player, Object.freeze({ ...player, maps, mode2, completedSector: sector }))
      : this.#state
    return Object.freeze({ ...this.#prepare(candidate), changed })
  }
  prepareNoteReload(playerId: string, townmapId: number): PreparedTownmapDiscovery {
    const player = this.player(playerId),
      mode2 = this.#reload(this.#mode(player), townmapId)
    return Object.freeze({
      ...this.#prepare(this.#replace(player, Object.freeze({ ...player, mode2 }))),
      changed: true,
    })
  }
  prepareNoteClear(playerId: string): PreparedTownmapDiscovery {
    const player = this.player(playerId),
      mode2 = this.#clear(this.#mode(player))
    return Object.freeze({
      ...this.#prepare(this.#replace(player, Object.freeze({ ...player, mode2 }))),
      changed: true,
    })
  }
  findNote(playerId: string, coords: readonly [number, number]): OriginalTownmapNote | null {
    const mode = this.#mode(this.player(playerId))
    return findOriginalTownmapNote(mode.notes, coordinates(coords), 2, this.#noteProfile!)
  }
  prepareNaturalNote(
    playerId: string,
    townmapId: number,
    coords: readonly [number, number],
    text: string,
  ): PreparedTownmapNote {
    const player = this.player(playerId),
      mode = this.#mode(player),
      point = coordinates(coords)
    this.#map(townmapId)
    const duplicate = findOriginalTownmapNote(mode.notes, point, 2, this.#noteProfile!)
    if (duplicate)
      return Object.freeze({
        ...this.#prepare(this.#state),
        changed: false,
        added: false,
        duplicateId: duplicate.id,
        full: false,
      })
    noteText(text)
    const appended = appendOriginalTownmapNote(
      { nextId: mode.nextId, notes: mode.notes },
      {
        flags: 2,
        coords: point,
        field10: Object.freeze([0, 0]) as readonly [number, number],
        rect: Object.freeze({ x: point[0], y: point[1], width: this.#noteProfile!.maxIconWidth + 203, height: 50 }),
        type: 3,
        text,
      },
      this.#noteProfile!,
    )
    const mode2 = Object.freeze({
      ...mode,
      cachedTownmapId: townmapId,
      nextId: appended.nextId,
      notes: appended.notes!,
    })
    const changed = appended.added || mode.cachedTownmapId !== townmapId
    return Object.freeze({
      ...this.#prepare(changed ? this.#replace(player, Object.freeze({ ...player, mode2 })) : this.#state),
      changed,
      added: appended.added,
      duplicateId: null,
      full: !appended.added,
    })
  }
  notes(playerId: string, townmapId: number): readonly OriginalTownmapNote[] {
    const player = this.player(playerId)
    this.#map(townmapId)
    return player.mode2?.cachedTownmapId === townmapId
      ? player.mode2.notes
      : (player.mode2?.backing.find(row => row.townmapId === townmapId)?.notes ?? emptyNotes)
  }
  knownMapIds(playerId: string): readonly number[] {
    const player = this.player(playerId),
      ids = new Set(player.maps.map(row => row.id))
    for (const row of player.mode2?.backing ?? [])
      if (this.notes(playerId, row.townmapId).length) ids.add(row.townmapId)
    if (player.mode2?.cachedTownmapId && player.mode2.notes.length) ids.add(player.mode2.cachedTownmapId)
    return Object.freeze([...ids].sort((a, b) => a - b))
  }
  prepareRestore(value: unknown): PreparedScriptParticipant {
    this.#live()
    return this.#prepare(this.#read(value))
  }
  #read(value: unknown): OriginalTownmapSnapshot {
    fields(value, ['version', 'contentIdentity', 'noteContentIdentity', 'players'])
    check(
      value.version === 2 &&
        value.contentIdentity === this.#content.identity &&
        value.noteContentIdentity === this.#noteIdentity,
      'incompatible content',
    )
    const players = array(value.players, 256)
    check(players.length === this.#players.length, 'character universe differs')
    const records = players.map((raw, index): TownmapPlayerState => {
      fields(raw, ['id', 'maps', 'completedSector', 'mode2'])
      check(raw.id === this.#players[index], 'ordered character universe required')
      let previous = -0x80000001
      const maps = array(raw.maps, this.#content.townmaps.length).map(entry => {
        fields(entry, ['id', 'cells'])
        check(
          typeof entry.id === 'number' && Number.isSafeInteger(entry.id) && entry.id > previous,
          'unique ordered maps required',
        )
        previous = entry.id
        const townmap = this.#content.townmap(entry.id)
        check(townmap, 'unknown saved townmap')
        let last = -1
        const cells = array(entry.cells, townmap.info.columns * townmap.info.rows).map(cell => {
          check(
            typeof cell === 'number' &&
              Number.isSafeInteger(cell) &&
              cell > last &&
              cell < townmap.info.columns * townmap.info.rows,
            'unique ordered in-range cells required',
          )
          last = cell
          return cell
        })
        check(cells.length > 0, 'empty known map is not a discovery')
        return Object.freeze({ id: entry.id, cells: Object.freeze(cells) })
      })
      const sector = completedSector(raw.completedSector)
      let mode2: TownmapMode2State | null = null
      if (!this.#noteProfile) check(raw.mode2 === null, 'unexpected note cache')
      else {
        fields(raw.mode2, ['cachedTownmapId', 'nextId', 'notes', 'backing'])
        this.#map(raw.mode2.cachedTownmapId as number, true)
        check(i32(raw.mode2.nextId), 'signed next-note counter required')
        const notes = this.#readNotes(raw.mode2.notes, raw.mode2.nextId)
        check(raw.mode2.cachedTownmapId !== 0 || notes.length === 0, 'cleared cache retains notes')
        let previousMap = -0x80000001
        const backing = array(raw.mode2.backing, this.#content.townmaps.length).map(file => {
          fields(file, ['townmapId', 'nextId', 'notes'])
          this.#map(file.townmapId as number)
          check(
            typeof file.townmapId === 'number' && file.townmapId > previousMap && i32(file.nextId),
            'ordered backing maps and signed counter required',
          )
          previousMap = file.townmapId
          return Object.freeze({
            townmapId: file.townmapId,
            nextId: file.nextId,
            notes: this.#readNotes(file.notes, file.nextId),
          })
        })
        mode2 = Object.freeze({
          cachedTownmapId: raw.mode2.cachedTownmapId as number,
          nextId: raw.mode2.nextId,
          notes,
          backing: Object.freeze(backing),
        })
      }
      return Object.freeze({ id: raw.id as string, maps: Object.freeze(maps), completedSector: sector, mode2 })
    })
    return Object.freeze({
      version: 2,
      contentIdentity: this.#content.identity,
      noteContentIdentity: this.#noteIdentity,
      players: Object.freeze(records),
    })
  }
  #readNotes(value: unknown, nextId: number): readonly OriginalTownmapNote[] {
    const rows = array(value, 199)
    const notes = rows.map((raw, index): OriginalTownmapNote => {
      fields(raw, ['id', 'flags', 'coords', 'field10', 'rect', 'type', 'text'])
      check(i32(raw.id) && raw.flags === 2 && raw.type === 3, 'natural note identity/flags/type required')
      const point = coordinates(raw.coords),
        field = array(raw.field10, 2)
      check(field.length === 2 && field[0] === 0 && field[1] === 0, 'natural note auxiliary fields must remain zero')
      fields(raw.rect, ['x', 'y', 'width', 'height'])
      check(
        raw.rect.x === point[0] &&
          raw.rect.y === point[1] &&
          raw.rect.width === this.#noteProfile!.maxIconWidth + 203 &&
          raw.rect.height === 50,
        'natural note rectangle differs',
      )
      noteText(raw.text)
      check(raw.id === ((nextId - rows.length + index) | 0), 'note IDs/counter differ from append order')
      return Object.freeze({
        id: raw.id,
        flags: 2,
        coords: point,
        field10: Object.freeze([0, 0]) as readonly [number, number],
        rect: Object.freeze({ x: point[0], y: point[1], width: raw.rect.width, height: 50 }),
        type: 3,
        text: raw.text,
      })
    })
    return Object.freeze(notes)
  }
  #prepare(candidate: OriginalTownmapSnapshot): PreparedScriptParticipant {
    this.#live()
    const before = this.#state,
      generation = this.#generation
    let state: 'prepared' | 'applied' | 'finished' = 'prepared'
    const guard = (expected: OriginalTownmapSnapshot, epoch: number) => {
      this.#live()
      check(this.#state === expected && this.#generation === epoch, 'prepared state was superseded')
    }
    return Object.freeze({
      apply: () => {
        check(state === 'prepared', 'participant is not pending')
        guard(before, generation)
        this.#state = candidate
        this.#generation = generation + 1
        state = 'applied'
      },
      preflightRollback: () => {
        if (state === 'applied') guard(candidate, generation + 1)
      },
      rollback: () => {
        if (state !== 'applied') return
        guard(candidate, generation + 1)
        this.#state = before
        this.#generation = generation + 2
        state = 'finished'
      },
      discard: () => {
        if (state === 'prepared') state = 'finished'
      },
    })
  }
  dispose(): void {
    this.#disposed = true
  }
}
