// SPDX-License-Identifier: GPL-3.0-or-later
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataWeakMap,
  callbackFreeMetadataWeakRef,
  callbackFreeMetadataUnavailable,
} from './AuthorityCallbackFreeMetadata'
import { callbackFreeMetadataCall } from './AuthorityCallbackFreeMetadata'
import { isOriginalRuntimeInitialRowsMetadataCallbackFree } from './OriginalRuntimeReferences'
import { isManagerInitialSpatialMetadataCallbackFree } from '../../shared/entity/Manager'
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from './OriginalRuntimeReferences'
import {
  captureOriginalGroundSourcesPlanningLifetime,
  assertOriginalGroundSourcesPlanningLifetime,
  disposeOriginalGroundSourcesPlanningLifetime,
  type OriginalGroundSourcesPlanningLifetime,
} from './OriginalGroundSources'
import {
  captureManagerPlanningSpatialAcquisition,
  assertManagerPlanningSpatialAcquisition,
  disposeManagerPlanningSpatialAcquisition,
  type EntityPlanningSpatialAcquisitionStamp,
} from '../../shared/entity/Manager'
import { createHash } from 'node:crypto'
import { originalEntityLocation } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Manager, { type InitialSpatialAcquisition } from '../../shared/entity/Manager'
import Sector, { type InitialSectorAcquisition } from '../../shared/map/Sector'
import GameMap from '../../shared/map/GameMap'
import type Entity from '../../shared/entity/Entity'
import {
  assertOriginalGroundSources,
  assertOriginalGroundSourcesInitialManager,
  type OriginalGroundSources,
} from './OriginalGroundSources'
import {
  readOriginalRuntimeInitialRows,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeInitialRows,
} from './OriginalRuntimeReferences'
import { insertOriginalGroundObject } from './OriginalGroundObjectOrder'
import type { OriginalSourceHistoryObject } from './OriginalSourceHistory'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'

type Point = readonly [number, number]
export interface AuthorityEditorSpatialOrderMap {
  readonly mapId: string
  readonly sectors: readonly {
    readonly sector: Point
    readonly loaded: readonly { readonly location: Point; readonly rows: readonly string[] }[]
  }[]
  readonly find: readonly { readonly sector: Point; readonly rows: readonly string[] }[]
}
/** Modern observed initial placement, not OriginalSourceHistory. Native
 * source read/fold, TEMP_ID, instance-cache and bootstrap grants stay absent. */
export interface AuthorityEditorSpatialOrder {
  readonly profile: 'authority-editor-acquired-spatial-order-v1'
  readonly version: 1
  readonly identity: string
  readonly objects: readonly OriginalSourceHistoryObject[]
  readonly maps: readonly AuthorityEditorSpatialOrderMap[]
  dispose(): void
}
export interface AuthorityEditorSpatialOrderOptions {
  readonly manager: Manager
  readonly maps: ReadonlyMap<string, AuthorityMap>
  readonly player: Entity
  readonly sources: OriginalGroundSources
  readonly initialRows: OriginalRuntimeInitialRows
  readonly acquisition: InitialSpatialAcquisition
}
interface Binding {
  readonly manager: WeakRef<Manager>
  readonly sources: WeakRef<OriginalGroundSources>
  readonly initialRows: WeakRef<OriginalRuntimeInitialRows>
  readonly player: WeakRef<Entity>
  readonly acquisition: InitialSpatialAcquisition
  readonly recorder: NonNullable<ReturnType<Manager['initialSpatialAcquisitionRecorder']>>
}
const bindings = new WeakMap<object, Binding>()
const close = Manager.prototype.closeInitialSpatialAcquisition
const assertClosed = Manager.prototype.assertInitialSpatialAcquisition
const dispose = Manager.prototype.disposeInitialSpatialAcquisition
const take = Sector.prototype.takeInitialSpatialAcquisitions
const coordinates = GameMap.prototype.getLoadableSectorCoordinates
const sectorAt = GameMap.prototype.getSector
const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
const key = (mapId: string, point: Point) => JSON.stringify([mapId, ...point])
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error(`Editor initial spatial order: ${detail}`), {
      code: 'UNSUPPORTED_EDITOR_SPATIAL_ORDER',
    })
}
function word(value: unknown, name: string): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0xffffffff,
    `source ${name} requires a DWORD`,
  )
  return value >>> 0
}
function signed(value: unknown, name: string): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    `source ${name} requires signed32`,
  )
  return value
}
const point = (x: number, y: number): Point => Object.freeze([x, y])
function live(
  value: AuthorityEditorSpatialOrder,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
  player?: Entity,
): Binding {
  const scope = bindings.get(value)
  check(
    scope &&
      scope.manager.deref() === manager &&
      scope.initialRows.deref() === rows &&
      scope.sources.deref() &&
      (!player || scope.player.deref() === player),
    'foreign, expired or disposed editor placement boundary',
  )
  assertClosed.call(manager, scope.acquisition, scope.recorder)
  readOriginalRuntimeInitialRows(rows, manager)
  return scope
}
/** Lifetime/owner admission only. SourceGroundOrder independently checks all
 * current allocation/pose/order fields; this never caches a validation pass. */
export function readAuthorityEditorSpatialOrder(
  value: AuthorityEditorSpatialOrder,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
  player?: Entity,
): readonly AuthorityEditorSpatialOrderMap[] {
  live(value, rows, manager, player)
  return value.maps
}

/** Close immediately after the real PC acquisition and source row capture,
 * before startup inventory. Every successful Sector.addEntity is observed by
 * the genuine private writer; no public event/list, GUID sort or final ECS
 * enumeration is accepted as chronology. Empty SEC coverage is explicit.
 *
 * Modern initialization attaches each observed source to its Find head and
 * folds non-Inventory source objects through F20A0 in observed per-SEC order.
 * This is an explicit host policy, not a claim about retail mobile/SEC reads.
 * PC and genuine startup ordinals are appended by InitialSpatialOrder later. */
export function captureAuthorityEditorSpatialOrder(
  options: AuthorityEditorSpatialOrderOptions,
): AuthorityEditorSpatialOrder {
  const { manager, maps, player, sources, initialRows, acquisition } = options
  check(
    manager instanceof Manager &&
      manager.gameEngine.options.headless === true &&
      manager.systems.size === 0 &&
      maps instanceof Map &&
      maps.size > 0 &&
      maps.size <= 64 &&
      manager.entities.get(player.id) === player,
    'genuine headless initial world required',
  )
  close.call(manager, acquisition)
  try {
    assertOriginalGroundSources(sources)
    assertOriginalGroundSourcesInitialManager(sources, manager)
    const rows = readOriginalRuntimeInitialRows(initialRows, manager),
      sourceRows = rows.filter(row => row.kind !== 'prototype'),
      byPath = new Map(sourceRows.map(row => [row.sourcePath, row])),
      selected = new Map<string, InitialSectorAcquisition>(),
      objects: OriginalSourceHistoryObject[] = [],
      mapsOut: AuthorityEditorSpatialOrderMap[] = [],
      observed: unknown[] = []
    check(
      sourceRows.every(row => row.sourcePath !== null) && byPath.size === sourceRows.length,
      'editor current rows require exact projected source paths',
    )
    check(
      sources.maps.length === maps.size && sources.maps.every(row => maps.has(row.mapId)),
      'complete canonical source maps required',
    )
    let recorder: Binding['recorder'] | null = null,
      playerCount = 0,
      total = 0
    for (const sourceMap of sources.maps) {
      const map = maps.get(sourceMap.mapId),
        proof = sourceMap.proof
      check(
        map &&
          map.entityManager === (manager as unknown) &&
          !('prototypeRecords' in proof) &&
          proof.census.version === 1 &&
          proof.census.sourceProfile === 'archive-editor-mob-v1' &&
          proof.census.ordering === 'source-record-census-only',
        'exact editor-MOB census profile required',
      )
      const declared = new Map(
          proof.census.sectors.map(row => [key(sourceMap.mapId, point(row.sector.y, row.sector.x)), row]),
        ),
        converted = new Map(proof.objects.map(row => [row.census.relativePath, row])),
        loaded = new Map<string, OriginalSourceHistoryObject[]>(),
        find = new Map<string, string[]>(),
        sectors: { sector: Point; loaded: { location: Point; rows: readonly string[] }[] }[] = []
      check(
        proof.objects.every(row => row.census.relativePath !== null && !row.census.nonSpatialInventory),
        'unobserved nonspatial or metadata-only source objects require another policy',
      )
      const covered = coordinates.call(map as unknown as GameMap)
      check(covered.length === declared.size, 'all declared SECs including empty ones must be loaded')
      for (const [x, y] of covered) {
        const address = point(x, y),
          sector = sectorAt.call(map as unknown as GameMap, x, y)
        check(
          declared.has(key(sourceMap.mapId, address)) &&
            sector instanceof Sector &&
            (sector.map as unknown) === map &&
            sector.x === x &&
            sector.y === y,
          'declared source SEC has no genuine loaded Sector',
        )
        const capture = take.call(sector, acquisition)
        assertClosed.call(manager, acquisition, capture.recorder)
        check(!recorder || recorder === capture.recorder, 'Sector recording belongs to another acquisition interval')
        recorder = capture.recorder
        const local: unknown[] = []
        for (const record of capture.rows) {
          check(++total <= 100000, 'observed acquisition bound exceeded')
          const actor = record.actor.deref()
          check(
            actor &&
              record.lease.isCurrent() &&
              actor.manager === manager &&
              actor.id === record.id &&
              actor.sourcePath === record.sourcePath &&
              (actor.map as unknown) === map &&
              record.mapId === sourceMap.mapId &&
              same(record.location, point(actor.base.location.x, actor.base.location.y)),
            'observed allocation lease or initial placement changed',
          )
          if (actor === player) {
            check(record.id === '0' && record.sourcePath === '16086.json', 'controlled placement identity changed')
            playerCount++
            local.push(['controlled', record.sourcePath, record.location])
            continue
          }
          const row = byPath.get(record.sourcePath),
            object = converted.get(record.sourcePath)
          check(
            row &&
              object &&
              row.mapId === sourceMap.mapId &&
              !selected.has(row.key) &&
              row.typeId === object.record.typeId &&
              row.prototypeId === object.record.prototype &&
              row.sourceEntry === object.record.sourceEntry &&
              row.sourceSha256 === object.record.sourceSha256 &&
              row.source.offset === object.record.source.offset &&
              row.source.length === object.record.source.length,
            'observed placement has no unique admitted source row',
          )
          reviewOriginalRuntimeInitialRow(initialRows, row.key, actor as unknown as AuthorityEntity)
          const field = (name: string) => object.effectiveFields[name]
          // Editor static records retain SEC-local LOCATION words. Use the
          // same authenticated projection as their admitted JSON document;
          // this differs from the native history's no-rebase admission.
          const context =
            object.record.storage === 'static'
              ? (() => {
                  check(object.census.sector && object.census.ordinal !== null, 'static source context is unresolved')
                  return { sector: object.census.sector, ordinal: object.census.ordinal }
                })()
              : undefined
          const projected = originalEntityLocation(object.effectiveFields, context)
          check(projected, 'source LOCATION is unresolved')
          const location = point(projected[0], projected[1])
          check(same(location, record.location), 'observed placement differs from its source LOCATION')
          const facts: OriginalSourceHistoryObject = Object.freeze({
            id: row.key,
            key: row.key,
            mapId: row.mapId,
            sourcePath: row.sourcePath,
            kind: row.kind as 'mobile' | 'static',
            prototypeId: row.prototypeId,
            sourceEntry: row.sourceEntry,
            sourceSha256: row.sourceSha256,
            source: Object.freeze({ ...row.source }),
            location,
            allocationIndex: null,
            sourceEpoch: null,
            rawObjectId: row.rawObjectId,
            temporaryId: null,
            type: row.typeId,
            baseFlags: word(field('FLAGS'), 'FLAGS'),
            spellFlags: word(field('SPELL_FLAGS'), 'SPELL_FLAGS'),
            screenOffset: point(signed(field('OFFSET_X'), 'OFFSET_X'), signed(field('OFFSET_Y'), 'OFFSET_Y')),
            currentArtId: word(field('CURRENT_AID'), 'CURRENT_AID'),
            ...(row.typeId === 3 ? { sceneryFlags: word(field('SCENERY_FLAGS'), 'SCENERY_FLAGS') } : {}),
          })
          selected.set(row.key, record)
          objects.push(facts)
          local.push([row.key, record.location, facts.screenOffset])
          const sk = key(sourceMap.mapId, address)
          find.set(sk, [row.key, ...(find.get(sk) ?? [])])
          if (!(facts.baseFlags & 0x1000)) {
            const tk = key(sourceMap.mapId, location),
              bucket = loaded.get(tk) ?? []
            loaded.set(tk, insertOriginalGroundObject(bucket, facts) as OriginalSourceHistoryObject[])
          }
        }
        observed.push([sourceMap.mapId, address, local])
        sectors.push({ sector: address, loaded: [] })
      }
      for (const sector of sectors)
        for (const [tk, bucket] of loaded) {
          const [mapId, x, y] = JSON.parse(tk) as [string, number, number]
          if (
            mapId === sourceMap.mapId &&
            Math.floor(x / 64) === sector.sector[0] &&
            Math.floor(y / 64) === sector.sector[1]
          )
            sector.loaded.push(
              Object.freeze({ location: point(x, y), rows: Object.freeze(bucket.map(row => row.key)) }),
            )
        }
      mapsOut.push(
        Object.freeze({
          mapId: sourceMap.mapId,
          sectors: Object.freeze(
            sectors.map(sector => Object.freeze({ ...sector, loaded: Object.freeze(sector.loaded) })),
          ),
          find: Object.freeze(
            sectors.flatMap(sector => {
              const rows = find.get(key(sourceMap.mapId, sector.sector))
              return rows?.length ? [Object.freeze({ sector: sector.sector, rows: Object.freeze(rows) })] : []
            }),
          ),
        }),
      )
    }
    check(
      recorder && playerCount === 1 && selected.size === sourceRows.length && total === sourceRows.length + 1,
      'capture omits or duplicates a source allocation or the single controlled acquisition',
    )
    for (const row of sourceRows) check(selected.has(row.key), 'source row has no successful observed Sector placement')
    assertOriginalGroundSourcesInitialManager(sources, manager)
    const identity = createHash('sha256')
      .update(
        JSON.stringify([
          'authority-editor-acquired-spatial-order-v1',
          sources.identity,
          initialRows.identity,
          'observed-source-F20A0:modern-per-sector-Find-head:Inventory-unloaded:no-native-bootstrap',
          observed,
        ]),
      )
      .digest('hex')
    const cap: AuthorityEditorSpatialOrder = Object.freeze({
      profile: 'authority-editor-acquired-spatial-order-v1',
      version: 1,
      identity,
      objects: Object.freeze(objects),
      maps: Object.freeze(mapsOut),
      dispose() {
        const binding = bindings.get(cap)
        if (!binding) return
        const owner = binding.manager.deref()
        if (owner) dispose.call(owner, binding.acquisition)
        bindings.delete(cap)
      },
    })
    bindings.set(cap, {
      manager: new WeakRef(manager),
      sources: new WeakRef(sources),
      initialRows: new WeakRef(initialRows),
      player: new WeakRef(player),
      acquisition,
      recorder,
    })
    return cap
  } catch (error) {
    dispose.call(manager, acquisition)
    throw error
  }
}

export interface AuthorityEditorSpatialOrderPlanningLifetime {
  readonly profile: 'authority-editor-spatial-order-planning-lifetime-v1'
  readonly version: 1
}
interface EditorPlanningLifetime {
  readonly value: WeakRef<AuthorityEditorSpatialOrder>
  readonly binding: WeakRef<Binding>
  readonly rows: WeakRef<OriginalRuntimeInitialRows>
  readonly manager: WeakRef<Manager>
  readonly source: WeakRef<OriginalGroundSources>
  readonly initial: OriginalRuntimeInitialRowsPlanningLifetime
  readonly sources: OriginalGroundSourcesPlanningLifetime
  readonly acquisition: EntityPlanningSpatialAcquisitionStamp
}
const editorPlanning = new WeakMap<object, EditorPlanningLifetime>(),
  editorPlanningGet = WeakMap.prototype.get,
  editorPlanningSet = WeakMap.prototype.set,
  editorPlanningDelete = WeakMap.prototype.delete,
  editorPlanningDeref = WeakRef.prototype.deref
export function captureAuthorityEditorSpatialOrderPlanningLifetime(
  value: AuthorityEditorSpatialOrder,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): AuthorityEditorSpatialOrderPlanningLifetime {
  const binding =
      value && typeof value === 'object' ? (editorPlanningGet.call(bindings, value) as Binding | undefined) : undefined,
    source = binding ? editorPlanningDeref.call(binding.sources) : undefined
  check(
    binding &&
      source &&
      editorPlanningDeref.call(binding.initialRows) === rows &&
      editorPlanningDeref.call(binding.manager) === manager,
    'planning editor boundary is foreign or revoked',
  )
  const initial = captureOriginalRuntimeInitialRowsPlanningLifetime(rows, manager)
  let sources: OriginalGroundSourcesPlanningLifetime | undefined,
    acquisition: EntityPlanningSpatialAcquisitionStamp | undefined
  try {
    sources = captureOriginalGroundSourcesPlanningLifetime(source, manager)
    acquisition = captureManagerPlanningSpatialAcquisition(manager, binding.acquisition, binding.recorder)
    const cap: AuthorityEditorSpatialOrderPlanningLifetime = Object.freeze({
      profile: 'authority-editor-spatial-order-planning-lifetime-v1',
      version: 1,
    })
    editorPlanningSet.call(editorPlanning, cap, {
      value: new WeakRef(value),
      binding: new WeakRef(binding),
      rows: new WeakRef(rows),
      manager: new WeakRef(manager),
      source: new WeakRef(source),
      initial,
      sources,
      acquisition,
    })
    return cap
  } catch (error) {
    disposeOriginalRuntimeInitialRowsPlanningLifetime(initial)
    if (sources) disposeOriginalGroundSourcesPlanningLifetime(sources)
    if (acquisition) disposeManagerPlanningSpatialAcquisition(manager, acquisition)
    throw error
  }
}
export function assertAuthorityEditorSpatialOrderPlanningLifetime(
  stamp: AuthorityEditorSpatialOrderPlanningLifetime,
  value: AuthorityEditorSpatialOrder,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): void {
  const saved =
      stamp && typeof stamp === 'object'
        ? (editorPlanningGet.call(editorPlanning, stamp) as EditorPlanningLifetime | undefined)
        : undefined,
    binding =
      value && typeof value === 'object' ? (editorPlanningGet.call(bindings, value) as Binding | undefined) : undefined,
    source = binding ? editorPlanningDeref.call(binding.sources) : undefined
  check(
    saved &&
      binding &&
      source &&
      editorPlanningDeref.call(saved.value) === value &&
      editorPlanningDeref.call(saved.binding) === binding &&
      editorPlanningDeref.call(saved.rows) === rows &&
      editorPlanningDeref.call(saved.manager) === manager &&
      editorPlanningDeref.call(saved.source) === source &&
      editorPlanningDeref.call(binding.initialRows) === rows &&
      editorPlanningDeref.call(binding.manager) === manager,
    'planning editor boundary lifetime changed',
  )
  assertOriginalRuntimeInitialRowsPlanningLifetime(saved.initial, rows, manager)
  assertOriginalGroundSourcesPlanningLifetime(saved.sources, source, manager)
  assertManagerPlanningSpatialAcquisition(manager, saved.acquisition, binding.acquisition, binding.recorder)
}
export function disposeAuthorityEditorSpatialOrderPlanningLifetime(
  stamp: AuthorityEditorSpatialOrderPlanningLifetime,
): void {
  const saved =
    stamp && typeof stamp === 'object'
      ? (editorPlanningGet.call(editorPlanning, stamp) as EditorPlanningLifetime | undefined)
      : undefined
  if (!saved) return
  disposeOriginalRuntimeInitialRowsPlanningLifetime(saved.initial)
  disposeOriginalGroundSourcesPlanningLifetime(saved.sources)
  const manager = editorPlanningDeref.call(saved.manager)
  if (manager) disposeManagerPlanningSpatialAcquisition(manager, saved.acquisition)
  editorPlanningDelete.call(editorPlanning, stamp)
}

/** No cached Editor approval: the original live/read function still runs. */
export function isAuthorityEditorSpatialMetadataCallbackFree(
  value: unknown,
  rows: OriginalRuntimeInitialRows,
  manager: Manager,
): boolean {
  const binding = callbackFreeMetadataWeakMap(bindings, value)
  if (binding === callbackFreeMetadataUnavailable) return false
  const owner = callbackFreeMetadataOwn(binding, 'manager'),
    initial = callbackFreeMetadataOwn(binding, 'initialRows'),
    source = callbackFreeMetadataOwn(binding, 'sources'),
    acquisition = callbackFreeMetadataOwn(binding, 'acquisition'),
    recorder = callbackFreeMetadataOwn(binding, 'recorder')
  if (!owner || !initial || !source || !acquisition || !recorder || !callbackFreeMetadataOwn(value, 'maps'))
    return false
  const sourceValue = callbackFreeMetadataWeakRef(source.value)
  return (
    callbackFreeMetadataWeakRef(owner.value) === manager &&
    callbackFreeMetadataWeakRef(initial.value) === rows &&
    sourceValue !== undefined &&
    sourceValue !== callbackFreeMetadataUnavailable &&
    callbackFreeMetadataCall(assertClosed) &&
    isManagerInitialSpatialMetadataCallbackFree(manager, assertClosed, acquisition.value) &&
    isOriginalRuntimeInitialRowsMetadataCallbackFree(rows, manager)
  )
}
