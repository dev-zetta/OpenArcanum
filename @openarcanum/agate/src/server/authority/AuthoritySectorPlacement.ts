// SPDX-License-Identifier: GPL-3.0-or-later
import Location from '../../shared/Location'
import type { AuthorityEntity, AuthorityMap, Position, Transaction } from './AuthorityTypes'

interface LoadedSector {
  entities: Map<string, AuthorityEntity>
}
export interface StagedAuthoritySector {
  readonly sector: LoadedSector
  readonly map: AuthorityMap
  readonly previous: Map<string, AuthorityEntity>
  readonly entries: readonly (readonly [string, AuthorityEntity])[]
  readonly next: Map<string, AuthorityEntity>
}
export interface SectorPlacementTransaction extends Transaction {
  preflight(after: boolean): void
}
const descriptorEquals = (a: PropertyDescriptor | undefined, b: PropertyDescriptor | undefined): boolean =>
  a === undefined || b === undefined
    ? a === b
    : a.value === b.value &&
      a.get === b.get &&
      a.set === b.set &&
      a.writable === b.writable &&
      a.enumerable === b.enumerable &&
      a.configurable === b.configurable
const entriesEqual = (map: Map<string, AuthorityEntity>, entries: readonly (readonly [string, AuthorityEntity])[]) => {
  const current = [...Map.prototype.entries.call(map)] as [string, AuthorityEntity][]
  return (
    current.length === entries.length &&
    current.every(([id, entity], index) => id === entries[index][0] && entity === entries[index][1])
  )
}

/** One sector-map candidate for actor and item checkpoint placement. Preparing
 * independent clones for each subsystem can silently lose the other moves. */
export default class AuthoritySectorPlacement {
  private readonly sectors = new Map<LoadedSector, StagedAuthoritySector>()
  private readonly checks: (() => void)[] = []
  private sealed = false
  at(map: AuthorityMap, point: Position): StagedAuthoritySector {
    if (this.sealed) throw new Error('Sector placement draft is sealed')
    const lookup = (map as AuthorityMap & { getSectorFromLocation?(location: Location): LoadedSector | null })
      .getSectorFromLocation
    if (typeof lookup !== 'function') throw new Error('Item placement requires a loaded sector registry')
    const location = new Location([...point]),
      sector = lookup.call(map, location)
    if (!sector || !(sector.entities instanceof Map)) throw new Error('Item placement sector is unavailable')
    this.checks.push(() => {
      if (
        (map as typeof map & { getSectorFromLocation?: unknown }).getSectorFromLocation !== lookup ||
        lookup.call(map, location) !== sector
      )
        throw new Error('Sector placement identity changed')
    })
    let staged = this.sectors.get(sector)
    if (staged && staged.map !== map) throw new Error('Sector placement aliases two maps')
    if (!staged) {
      const previous = sector.entities,
        entries = [...previous]
      staged = { sector, map, previous, entries, next: new Map(entries) }
      this.sectors.set(sector, staged)
    }
    return staged
  }
  stage(
    entity: AuthorityEntity,
    source: AuthorityMap,
    origin: Position,
    destination: AuthorityMap,
    target: Position,
  ): void {
    const from = this.at(source, origin),
      to = this.at(destination, target)
    if (from.previous.get(entity.id) !== entity) throw new Error('Item source sector membership changed')
    if (from === to) return
    if (to.previous.has(entity.id)) throw new Error('Item destination sector already contains the object')
    from.next.delete(entity.id)
    to.next.set(entity.id, entity)
  }
  prepare(): SectorPlacementTransaction {
    if (this.sealed) throw new Error('Sector placement draft is already sealed')
    this.sealed = true
    const rows = [...this.sectors.values()].map(row => {
      const previous = Object.getOwnPropertyDescriptor(row.sector, 'entities'),
        changed = !entriesEqual(row.next, row.entries)
      if (
        changed &&
        ((previous && (!Object.hasOwn(previous, 'value') || !previous.writable || !previous.configurable)) ||
          (!previous && !Object.isExtensible(row.sector)))
      )
        throw new Error('Sector placement is not writable')
      const next = { value: row.next, writable: true, configurable: true, enumerable: previous?.enumerable ?? true }
      return { ...row, previousDescriptor: previous, nextDescriptor: next, changed, output: [...row.next] }
    })
    const preflight = (after: boolean) => {
      for (const row of rows) {
        if (
          !descriptorEquals(
            Object.getOwnPropertyDescriptor(row.sector, 'entities'),
            after && row.changed ? row.nextDescriptor : row.previousDescriptor,
          ) ||
          row.sector.entities !== (after && row.changed ? row.next : row.previous) ||
          !entriesEqual(row.previous, row.entries) ||
          !entriesEqual(row.next, row.output)
        )
          throw new Error('Sector placement was superseded')
      }
      for (const check of this.checks) check()
    }
    preflight(false)
    let state: 'prepared' | 'applied' | 'finished' = 'prepared',
      applied = 0
    const writes = rows.filter(row => row.changed)
    const restore = () => {
      for (let index = applied - 1; index >= 0; index--) {
        const row = writes[index]
        if (row.previousDescriptor) Object.defineProperty(row.sector, 'entities', row.previousDescriptor)
        else Reflect.deleteProperty(row.sector, 'entities')
      }
      applied = 0
    }
    return {
      preflight,
      apply: () => {
        if (state !== 'prepared') throw new Error('Sector placement transaction was already used')
        preflight(false)
        try {
          for (const row of writes) {
            Object.defineProperty(row.sector, 'entities', row.nextDescriptor)
            applied++
          }
          state = 'applied'
        } catch (error) {
          restore()
          state = 'finished'
          throw error
        }
      },
      rollback: () => {
        if (state !== 'applied') {
          state = 'finished'
          return
        }
        preflight(true)
        restore()
        state = 'finished'
      },
    }
  }
}
