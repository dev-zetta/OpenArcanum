// SPDX-License-Identifier: GPL-3.0-or-later
import Entity from '../../shared/entity/Entity'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Manager, { type EntityAllocationLease } from '../../shared/entity/Manager'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import { sameAuthorityWorld } from './AuthorityWorldScope'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { assertOriginalTownmapContent, type OriginalTownmapContent } from './OriginalTownmapContent'
import OriginalTownmapState, {
  type OriginalTownmapSnapshot,
  type PreparedTownmapDiscovery,
  type PreparedTownmapNote,
} from './OriginalTownmapState'
import {
  assertOriginalTownmapNoteIconContent,
  type OriginalTownmapNoteIconContent,
} from './OriginalTownmapNoteIconContent'
import {
  markOriginalTownmapScenery,
  normalizeOriginalTownmapNote,
  projectOriginalTownmapNote,
} from './OriginalTownmapNotes'

const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) throw Object.assign(new Error(`Authority townmaps: ${detail}`), { code: 'TOWNMAP_UNAVAILABLE' })
}
/** The host admits only its controlled PC's actual completed position. No
 * client-provided location, NPC movement or observer snapshot can reveal cells. */
export default class AuthorityTownmaps {
  readonly #content: OriginalTownmapContent
  readonly #state: OriginalTownmapState
  readonly #manager: Manager
  readonly #player: AuthorityEntity
  readonly #playerLease: EntityAllocationLease
  readonly #playerBase: AuthorityEntity['base']
  readonly #playerId: string
  readonly #prototypeId: number
  readonly #prototype: unknown
  readonly #basePrototype: unknown
  readonly #maps: ReadonlyMap<string, AuthorityMap>
  readonly #entries: readonly (readonly [string, AuthorityMap])[]
  readonly #bindingMap: AuthorityMap
  readonly #noteIcons: OriginalTownmapNoteIconContent | null
  readonly #identity: string
  #disposed = false
  #marking = false
  constructor(options: {
    content: OriginalTownmapContent
    manager: Manager
    player: AuthorityEntity
    maps: ReadonlyMap<string, AuthorityMap>
    noteIcons?: OriginalTownmapNoteIconContent | null
  }) {
    assertOriginalTownmapContent(options.content)
    check(
      options.manager instanceof Manager && options.player instanceof Entity && options.player.base.type === 'Pc',
      'real Manager and controlled PC required',
    )
    this.#content = options.content
    this.#manager = options.manager
    this.#player = options.player
    this.#maps = options.maps
    this.#entries = [...options.maps]
    this.#bindingMap = options.player.map
    this.#playerBase = options.player.base
    this.#playerId = options.player.id
    this.#prototypeId = options.player.base.prototype
    this.#prototype = options.manager.prototypes.get(String(this.#prototypeId))
    this.#basePrototype = Reflect.get(options.player.base, '_prototype')
    check(
      this.#prototype &&
        this.#entries.length > 0 &&
        this.#entries.length <= 64 &&
        new Set(this.#entries.map(row => row[1])).size === this.#entries.length,
      'canonical world registry required',
    )
    this.#playerLease = Manager.prototype.captureEntityAllocation.call(
      options.manager,
      options.player as unknown as Entity,
    )
    this.#noteIcons = options.noteIcons ?? null
    if (this.#noteIcons) assertOriginalTownmapNoteIconContent(this.#noteIcons)
    this.#identity = this.#noteIcons
      ? createHash('sha256')
          .update(JSON.stringify([options.content.identity, this.#noteIcons.identity]))
          .digest('hex')
      : options.content.identity
    this.#state = new OriginalTownmapState(options.content, [options.player.id], { noteIcons: this.#noteIcons })
    this.#live()
    check(
      options.content.sectors.every(sector => this.#maps.has(sector.mapId)),
      'source sector belongs to another world',
    )
  }
  get identity(): string {
    return this.#identity
  }
  #icons(): OriginalTownmapNoteIconContent {
    if (!this.#noteIcons)
      throw Object.assign(new Error('Authority townmaps: source-backed note icons are unavailable'), {
        code: 'UNSUPPORTED_ORIGINAL_TOWNMAP_NOTE_ICONS',
      })
    return this.#noteIcons
  }
  #live(): void {
    check(
      !this.#disposed &&
        this.#manager.gameEngine.options.headless === true &&
        this.#manager.systems.size === 0 &&
        this.#playerLease.isCurrent() &&
        this.#player.id === this.#playerId &&
        this.#player.base === this.#playerBase &&
        this.#player.base.type === 'Pc' &&
        this.#player.base.prototype === this.#prototypeId &&
        Reflect.get(this.#player.base, '_prototype') === this.#basePrototype &&
        this.#manager.prototypes.get(String(this.#prototypeId)) === this.#prototype,
      'controlled PC allocation or prototype was superseded',
    )
    check(
      this.#maps.size === this.#entries.length &&
        this.#entries.every(
          ([id, map]) =>
            map.id === id &&
            this.#maps.get(id) === map &&
            map.entityManager === (this.#manager as unknown) &&
            sameAuthorityWorld(this.#bindingMap, map),
        ) &&
        this.#maps.get(this.#player.map.id!) === this.#player.map &&
        sameAuthorityWorld(this.#bindingMap, this.#player.map),
      'authority world registry was superseded',
    )
  }
  prepareRefresh(actor: AuthorityEntity, capturedLocation: readonly [number, number]): PreparedTownmapDiscovery {
    this.#live()
    check(actor === this.#player, 'only the controlled PC can discover a cell')
    check(
      Array.isArray(capturedLocation) && capturedLocation.length === 2 && capturedLocation.every(Number.isSafeInteger),
      'captured integer position required',
    )
    const map = actor.map,
      mapId = map.id!,
      pose = actor.base.location,
      x = capturedLocation[0],
      y = capturedLocation[1]
    const guard = () => {
      this.#live()
      check(
        actor.map === map && actor.base.location === pose && pose.x === x && pose.y === y,
        'prepared position was superseded',
      )
    }
    guard()
    const found = this.#content.lookup(mapId, [x, y])
    check(found.covered, 'no captured source sector at this position')
    const pending = this.#state.prepareCompletedPosition(this.#playerId, {
      sector: { mapId, x: found.sector.sector.x, y: found.sector.sector.y },
      townmapId: found.townmap?.id ?? 0,
      cellIndex: found.cell?.index ?? null,
    })
    let state: 'prepared' | 'applied' | 'finished' = 'prepared'
    return Object.freeze({
      changed: pending?.changed ?? false,
      apply: () => {
        check(state === 'prepared', 'participant is not pending')
        guard()
        pending?.apply()
        state = 'applied'
      },
      preflightRollback: () => {
        if (state === 'applied') {
          guard()
          pending?.preflightRollback?.()
        }
      },
      rollback: () => {
        if (state === 'applied') {
          guard()
          pending?.rollback()
          state = 'finished'
        }
      },
      discard: () => {
        if (state === 'prepared') {
          pending?.discard?.()
          state = 'finished'
        }
      },
    })
  }
  /** The selected Scenery stage uses fresh source text with a NULL observer.
   * Native cache mutations are represented by one prepared state candidate;
   * JavaScript admission/callback failures do not claim native fault parity. */
  prepareSceneryNote(
    target: AuthorityEntity,
    describe: (target: AuthorityEntity, observer: null) => string,
  ): PreparedTownmapNote & {
    readonly reason: ReturnType<typeof markOriginalTownmapScenery>
    readonly diagnostics: readonly ('no-townmap' | 'add-failed')[]
  } {
    this.#live()
    check(
      !this.#marking && target instanceof Entity && target.base.type === 'Scenery' && target.map === this.#player.map,
      'current-map Scenery allocation and nonreentrant marker required',
    )
    check(
      typeof describe === 'function' &&
        !types.isProxy(describe) &&
        !types.isAsyncFunction(describe) &&
        !types.isGeneratorFunction(describe),
      'synchronous source description required',
    )
    const lease = Manager.prototype.captureEntityAllocation.call(this.#manager, target as unknown as Entity)
    const base = target.base,
      prototypeId = base.prototype,
      prototype = this.#manager.prototypes.get(String(prototypeId)),
      basePrototype = Reflect.get(base, '_prototype'),
      map = target.map,
      pose = base.location,
      x = pose.x,
      y = pose.y,
      pcPose = this.#player.base.location,
      pcX = pcPose.x,
      pcY = pcPose.y,
      before = this.#state.snapshot()
    check(prototype && basePrototype === prototype.base, 'canonical Scenery prototype required')
    const guard = () => {
      this.#live()
      check(
        lease.isCurrent() &&
          target.base === base &&
          base.type === 'Scenery' &&
          base.prototype === prototypeId &&
          this.#manager.prototypes.get(String(prototypeId)) === prototype &&
          Reflect.get(base, '_prototype') === basePrototype &&
          target.map === map &&
          target.base.location === pose &&
          pose.x === x &&
          pose.y === y &&
          this.#player.map === map &&
          this.#player.base.location === pcPose &&
          pcPose.x === pcX &&
          pcPose.y === pcY,
        'prepared note allocation or position was superseded',
      )
    }
    const preparing = () => {
      guard()
      check(this.#state.snapshot() === before, 'prepared note state was superseded')
    }
    let pending: PreparedTownmapNote | null = null,
      cachedId: number | null = null,
      duplicateId: number | null = null
    const diagnostics: ('no-townmap' | 'add-failed')[] = []
    this.#marking = true
    let reason: ReturnType<typeof markOriginalTownmapScenery>
    try {
      preparing()
      reason = markOriginalTownmapScenery(target, {
        localPlayer: () => {
          preparing()
          return this.#player
        },
        location: actor => {
          preparing()
          check(actor === target || actor === this.#player, 'foreign note actor')
          return { x: actor.base.location.y, y: actor.base.location.x }
        },
        townmapAt: location => {
          preparing()
          const found = this.#content.lookup(map.id!, [location.y, location.x])
          check(found.covered, 'no captured source sector for note')
          return found.townmap?.id ?? 0
        },
        townmapInfo: id => {
          preparing()
          return this.#content.townmap(id)?.info ?? null
        },
        project: (info, location) => {
          preparing()
          return projectOriginalTownmapNote(info, location, 'native-isometric-townmap-v1')
        },
        findNote: coords => {
          preparing()
          this.#icons()
          const found = this.#state.findNote(this.#playerId, coords)
          duplicateId = found?.id ?? null
          return found !== null
        },
        describe: (actor, observer) => {
          preparing()
          const value: unknown = describe(actor, observer)
          if (value && types.isPromise(value)) void Promise.prototype.then.call(value, undefined, () => {})
          check(typeof value === 'string', 'source note description did not complete synchronously')
          preparing()
          return value
        },
        normalize: coords => {
          preparing()
          return normalizeOriginalTownmapNote(coords, this.#icons().maximumFrameDimensions.width)
        },
        setCachedTownmapId: id => {
          preparing()
          cachedId = id
        },
        addNote: draft => {
          preparing()
          check(cachedId !== null, 'note cache assignment is missing')
          pending = this.#state.prepareNaturalNote(this.#playerId, cachedId, draft.coords, draft.text)
          return pending.added
        },
        warn: warning => {
          preparing()
          diagnostics.push(warning)
        },
      })
      preparing()
    } finally {
      this.#marking = false
    }
    const child = pending as PreparedTownmapNote | null
    let state: 'prepared' | 'applied' | 'finished' = 'prepared'
    return Object.freeze({
      changed: child?.changed ?? false,
      added: child?.added ?? false,
      duplicateId: child?.duplicateId ?? duplicateId,
      full: child?.full ?? false,
      reason,
      diagnostics: Object.freeze(diagnostics),
      apply: () => {
        check(state === 'prepared', 'participant is not pending')
        preparing()
        child?.apply()
        state = 'applied'
      },
      preflightRollback: () => {
        if (state === 'applied') {
          guard()
          child?.preflightRollback?.()
        }
      },
      rollback: () => {
        if (state === 'applied') {
          guard()
          child?.rollback()
          state = 'finished'
        }
      },
      discard: () => {
        if (state === 'prepared') {
          child?.discard?.()
          state = 'finished'
        }
      },
    })
  }
  snapshot(): OriginalTownmapSnapshot {
    this.#live()
    return this.#state.snapshot()
  }
  prepareRestore(value: unknown): PreparedScriptParticipant {
    this.#live()
    const pending = this.#state.prepareRestore(value)
    // Restoring a pose must not run discovery; the checkpoint's bits are the
    // authority even when the restored PC currently occupies an unknown cell.
    return Object.freeze({
      apply: () => {
        this.#live()
        pending.apply()
      },
      preflightRollback: () => {
        this.#live()
        pending.preflightRollback?.()
      },
      rollback: () => {
        this.#live()
        pending.rollback()
      },
      discard: () => pending.discard?.(),
    })
  }
  projection(requestedId?: number) {
    this.#live()
    const player = this.#state.player(this.#playerId),
      known = this.#state.knownMapIds(this.#playerId)
    const found = this.#content.lookup(this.#player.map.id!, [
      this.#player.base.location.x,
      this.#player.base.location.y,
    ])
    const currentMapId = found.covered ? found.townmap?.id : undefined
    if (requestedId !== undefined) check(known.includes(requestedId), 'requested townmap is undiscovered')
    const selectedId =
      requestedId ?? (currentMapId !== undefined && known.includes(currentMapId) ? currentMapId : known[0])
    const selected = selectedId === undefined ? null : this.#content.townmap(selectedId)
    const state = player.maps.find(row => row.id === selectedId),
      indices = new Set(state?.cells)
    const currentCell =
      found.covered && found.townmap?.id === selectedId && found.cell && indices.has(found.cell.index)
        ? found.cell.index
        : undefined
    const notes = selected
      ? this.#state.notes(this.#playerId, selected.id).map(note => {
          check(this.#noteIcons, 'note icon profile was superseded')
          const type = this.#noteIcons.types[note.type],
            icon = type && this.#noteIcons.icon(type.index)
          check(icon, 'source note icon is unavailable')
          return Object.freeze({ id: note.id, type: note.type, text: note.text, coords: note.coords, icon })
        })
      : []
    return {
      supported: true as const,
      identity: this.#identity,
      knownMaps: known.map(id => ({ id, label: this.#content.townmap(id)!.name })),
      selected: selected
        ? {
            id: selected.id,
            label: selected.name,
            geometry: { ...selected.geometry },
            cells: selected.tiles
              .filter(tile => indices.has(tile.index))
              .map(tile => ({ index: tile.index, assetPath: tile.assetPath })),
            notes,
            ...(currentCell === undefined ? {} : { currentCell }),
          }
        : null,
    }
  }
  dispose(): void {
    this.#state.dispose()
    this.#disposed = true
  }
}
