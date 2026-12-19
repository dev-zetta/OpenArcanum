// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Manager from '../../shared/entity/Manager'
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import type { ScriptSnapshot } from '../../shared/scripting/ScriptEngine'
import type {
  ScriptObjectLockEvent,
  ScriptTransactionDraft,
  PreparedScriptParticipant,
} from '../../shared/scripting/ScriptApi'
import AuthorityScripts from './AuthorityScripts'
import AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import OriginalCalendar, { originalDateTimeHour } from './OriginalCalendar'
import OwnedObjectLocks, { type OwnedObjectLocksSnapshot } from './OwnedObjectLocks'
import {
  assertOriginalObjectLockContent,
  readOriginalObjectLockSource,
  prepareOriginalObjectLockSourceReview,
  type OriginalObjectLockContent,
  type OriginalObjectLockSource,
} from './OriginalObjectLockContent'
import type { OriginalGroundSources } from './OriginalGroundSources'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import { originalObjectLockedFlags } from './OriginalObjectLocks'

export interface SourceObjectLocksSnapshot {
  readonly version: 1
  readonly profile: 'source-object-locks-v1'
  readonly contentIdentity: string
  readonly state: OwnedObjectLocksSnapshot
}
export interface SourceObjectLocksOptions {
  readonly sources: OriginalGroundSources
  readonly content: OriginalObjectLockContent
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly references: AuthorityRuntimeReferences
  readonly calendar: OriginalCalendar
  /** Defining actual world artwork ports. These must review the same Source
   * allocation and stage in this exact draft, including undo. */
  portalIsOpen(entity: AuthorityEntity, draft: ScriptTransactionDraft): boolean
  togglePortal(entity: AuthorityEntity, draft: ScriptTransactionDraft): void
  currentArtFrame(entity: AuthorityEntity, draft: ScriptTransactionDraft): number
  decrementCurrentAid(entity: AuthorityEntity, draft: ScriptTransactionDraft): void
}
export interface SourceObjectLockPlanningRow {
  readonly actor: WeakRef<AuthorityEntity>
  readonly flags: number
}
declare const planningBrand: unique symbol
export interface SourceObjectLockPlanning {
  readonly [planningBrand]: true
  readonly rows: readonly SourceObjectLockPlanningRow[]
}
interface Member {
  readonly entity: WeakRef<AuthorityEntity>
  readonly source: OriginalObjectLockSource
}
interface Context {
  readonly options: Readonly<SourceObjectLocksOptions>
  readonly members: ReadonlyMap<string, Member>
  readonly core: OwnedObjectLocks
}
interface Plan {
  readonly owner: WeakRef<AuthoritySourceObjectLocks>
  readonly state: OwnedObjectLocksSnapshot
  readonly draft?: WeakRef<ScriptTransactionDraft>
}
const plans = new WeakMap<object, Plan>(),
  owners = new WeakMap<Manager, WeakRef<AuthoritySourceObjectLocks>>()
const scriptsAssert = AuthorityScripts.prototype.assertBindings,
  draftAssert = ScriptEngine.prototype.assertDraft,
  handleFor = AuthorityRuntimeReferences.prototype.handleFor,
  resolve = AuthorityRuntimeReferences.prototype.resolve,
  destroyed = AuthorityRuntimeReferences.prototype.peekDestroyed
function fail(detail: string): never {
  throw Object.assign(new Error(`Source object locks: ${detail}`), { code: 'UNSUPPORTED_SOURCE_OBJECT_LOCKS' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
export function sourceObjectLocksIdentity(content: OriginalObjectLockContent, calendar: OriginalCalendar): string {
  return createHash('sha256')
    .update(JSON.stringify(['source-object-locks-v1', content.identity, calendar.content.identity]))
    .digest('hex')
}
function exact(value: unknown, names: readonly string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === 'object' &&
    !types.isProxy(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
    Reflect.ownKeys(value).length === names.length &&
    names.every(name => Object.hasOwn(Object.getOwnPropertyDescriptor(value, name) ?? {}, 'value'))
  )
}

/** Genuine Source wrapper around the numeric flag store. The store's DATA or
 * an authored declaration alone cannot construct this field/Reference role.
 * Initial components/prototypes remain immutable; current flags belong here. */
export default class AuthoritySourceObjectLocks {
  readonly contentIdentity: string
  #context: Context | null = null
  constructor(options: SourceObjectLocksOptions) {
    check(
      options &&
        !types.isProxy(options) &&
        options.manager instanceof Manager &&
        options.scripts instanceof AuthorityScripts &&
        options.references instanceof AuthorityRuntimeReferences &&
        options.calendar instanceof OriginalCalendar &&
        options.map.entityManager === (options.manager as unknown) &&
        options.player.map === options.map &&
        options.manager.entities.get(options.player.id) === (options.player as unknown),
      'actual Source world/Script/Reference/Calendar tuple required',
    )
    assertOriginalObjectLockContent(options.content, { sources: options.sources, manager: options.manager })
    scriptsAssert.call(options.scripts, options.map, options.player)
    check(!owners.get(options.manager)?.deref(), 'world already has a Source lock owner')
    for (const name of ['portalIsOpen', 'togglePortal', 'currentArtFrame', 'decrementCurrentAid'] as const)
      check(
        typeof options[name] === 'function' && !types.isProxy(options[name]) && !types.isAsyncFunction(options[name]),
        'synchronous defining artwork ports required',
      )
    const byPath = new Map<string, AuthorityEntity>()
    for (const entity of options.manager.entities.values())
      if (entity.base.type === 'Portal' || entity.base.type === 'Container') {
        check(!byPath.has(entity.sourcePath), 'duplicate Source object path')
        byPath.set(entity.sourcePath, entity as unknown as AuthorityEntity)
      }
    const members = new Map<string, Member>()
    for (const source of options.content.objects) {
      const entity = byPath.get(source.id)
      check(
        entity && readOriginalObjectLockSource(options.content, entity) === source,
        'actual initial Source lock allocation required',
      )
      const handle = handleFor.call(options.references, entity)
      check(
        handle && resolve.call(options.references, handle)?.entity === entity,
        'actual Source lock Reference required',
      )
      members.set(source.id, { entity: new WeakRef(entity), source })
    }
    const captured = Object.freeze({ ...options })
    this.contentIdentity = sourceObjectLocksIdentity(options.content, options.calendar)
    const sourceEntity = (id: string, draft: ScriptTransactionDraft): AuthorityEntity => {
      const c = this.#live()
      draftAssert.call(c.options.scripts.engine, draft)
      scriptsAssert.call(c.options.scripts, c.options.map, c.options.player)
      const member = c.members.get(id),
        entity = member?.entity.deref()
      check(
        member && entity && readOriginalObjectLockSource(c.options.content, entity) === member.source,
        'Source field/allocation expired',
      )
      const handle = handleFor.call(c.options.references, entity)
      check(
        handle &&
          resolve.call(c.options.references, handle)?.entity === entity &&
          !destroyed.call(c.options.references, handle),
        'Source object Reference expired or destroyed',
      )
      return entity
    }
    const core = new OwnedObjectLocks({
      profile: 'owned-object-locks-v1',
      engine: options.scripts.engine,
      objects: [...members].map(([id, member]) => ({
        id,
        type: member.source.type,
        flags: member.source.fields.flags.value,
        basicPrototype: member.source.basicPrototype,
      })),
      clockIdentity: this.contentIdentity,
      assertObject: (id, _type, draft) => {
        sourceEntity(id, draft)
      },
      prepareObjectReview: (id, _type, draft) => {
        const entity = sourceEntity(id, draft),
          source = prepareOriginalObjectLockSourceReview(captured.content, entity),
          handle = handleFor.call(captured.references, entity)!,
          incarnation = resolve.call(captured.references, handle)!.incarnation,
          selected = new WeakRef(entity)
        const validate = () => {
          source.preflightApply?.()
          const current = resolve.call(captured.references, handle)
          const actual = selected.deref()
          check(
            actual &&
              current?.entity === actual &&
              current.incarnation === incarnation &&
              !destroyed.call(captured.references, handle),
            'prepared Source Reference changed',
          )
        }
        return {
          preflightApply: validate,
          apply: validate,
          rollback() {
            source.rollback()
          },
        }
      },
      hour: draft => originalDateTimeHour(captured.calendar.dateTimeAt(draft.gameClockMs())),
      portalIsOpen: (id, draft) => captured.portalIsOpen(sourceEntity(id, draft), draft),
      togglePortal: (id, draft) => captured.togglePortal(sourceEntity(id, draft), draft),
      currentArtFrame: (id, draft) => captured.currentArtFrame(sourceEntity(id, draft), draft),
      decrementCurrentAid: (id, draft) => captured.decrementCurrentAid(sourceEntity(id, draft), draft),
    })
    this.#context = { options: captured, members, core }
    owners.set(options.manager, new WeakRef(this))
  }
  #live(): Context {
    check(this.#context, 'world was disposed')
    return this.#context
  }
  assertBindings(map: AuthorityMap, scripts?: AuthorityScripts, content?: OriginalObjectLockContent): void {
    const c = this.#live()
    check(
      c.options.map === map &&
        (!scripts || c.options.scripts === scripts) &&
        (!content || c.options.content === content),
      'foreign Source lock bindings',
    )
    assertOriginalObjectLockContent(c.options.content, { sources: c.options.sources, manager: c.options.manager })
  }
  flags(entity: AuthorityEntity, draft: ScriptTransactionDraft): number {
    const c = this.#live()
    draftAssert.call(c.options.scripts.engine, draft)
    return draft.guard(() => {
      check(c.members.get(entity.sourcePath)?.entity.deref() === entity, 'foreign Source lock target')
      return c.core.flags(entity.sourcePath, draft)
    })
  }
  setLocked(entity: AuthorityEntity, value: number, draft: ScriptTransactionDraft): void {
    const c = this.#live()
    draftAssert.call(c.options.scripts.engine, draft)
    draft.guard(() => {
      check(c.members.get(entity.sourcePath)?.entity.deref() === entity, 'foreign Source lock target')
      c.core.setLocked(entity.sourcePath, value, draft)
    })
  }
  setJammed(entity: AuthorityEntity, value: number, draft: ScriptTransactionDraft): 0 | 1 {
    const c = this.#live()
    draftAssert.call(c.options.scripts.engine, draft)
    return draft.guard(() => {
      check(c.members.get(entity.sourcePath)?.entity.deref() === entity, 'foreign Source lock target')
      return c.core.setJammed(entity.sourcePath, value, draft)
    })
  }
  dispatch(event: Readonly<ScriptObjectLockEvent>, draft: ScriptTransactionDraft): void {
    this.#live().core.dispatch(event, draft)
  }
  committedFlags(entity: AuthorityEntity): number | null {
    const c = this.#live(),
      member = c.members.get(entity.sourcePath)
    if (!member || member.entity.deref() !== entity) return null
    check(readOriginalObjectLockSource(c.options.content, entity) === member.source, 'Source lock member expired')
    return c.core.snapshot().objects.find(row => row.id === member.source.id)!.flags
  }
  committedLocked(entity: AuthorityEntity): boolean | null {
    const c = this.#live(),
      flags = this.committedFlags(entity)
    if (flags === null) return null
    if (!c.members.get(entity.sourcePath)!.source.lockable) return false
    return !!originalObjectLockedFlags(flags, () => c.options.calendar.hour())
  }
  capturePlanning(draft?: ScriptTransactionDraft): SourceObjectLockPlanning {
    const c = this.#live(),
      state = c.core.planningState(draft)
    const value = Object.freeze({
      rows: Object.freeze(
        state.objects.map(row => Object.freeze({ actor: c.members.get(row.id)!.entity, flags: row.flags })),
      ),
    }) as SourceObjectLockPlanning
    plans.set(value, { owner: new WeakRef(this), state, ...(draft ? { draft: new WeakRef(draft) } : {}) })
    return value
  }
  assertPlanning(value: SourceObjectLockPlanning): void {
    const p = value && typeof value === 'object' ? plans.get(value) : undefined
    check(p?.owner.deref() === this, 'foreign Source flag planning image')
    const draft = p.draft?.deref()
    check(!p.draft || draft, 'Source flag planning draft expired')
    this.#live().core.assertPlanningState(p.state, draft)
  }
  snapshot(): SourceObjectLocksSnapshot {
    return Object.freeze({
      version: 1,
      profile: 'source-object-locks-v1',
      contentIdentity: this.contentIdentity,
      state: this.#live().core.snapshot(),
    })
  }
  validateQueue(scripts: ScriptSnapshot): void {
    this.#live().core.validateQueue(scripts)
  }
  prepareRestore(raw: unknown, scripts: ScriptSnapshot): PreparedScriptParticipant {
    check(
      exact(raw, ['version', 'profile', 'contentIdentity', 'state']) &&
        raw.version === 1 &&
        raw.profile === 'source-object-locks-v1' &&
        raw.contentIdentity === this.contentIdentity,
      'incompatible Source lock checkpoint',
    )
    const c = this.#live()
    for (const member of c.members.values()) {
      const entity = member.entity.deref()
      check(
        entity && readOriginalObjectLockSource(c.options.content, entity) === member.source,
        'restore Source lock member expired',
      )
    }
    return c.core.prepareRestore(raw.state, scripts)
  }
  dispose(): void {
    const c = this.#context
    if (!c) return
    c.core.dispose()
    if (owners.get(c.options.manager)?.deref() === this) owners.delete(c.options.manager)
    this.#context = null
  }
}
const sourceFlags = AuthoritySourceObjectLocks.prototype.flags,
  sourceCommittedFlags = AuthoritySourceObjectLocks.prototype.committedFlags,
  sourceCommittedLocked = AuthoritySourceObjectLocks.prototype.committedLocked,
  sourceAssert = AuthoritySourceObjectLocks.prototype.assertBindings,
  sourcePlanningCapture = AuthoritySourceObjectLocks.prototype.capturePlanning,
  sourcePlanningAssert = AuthoritySourceObjectLocks.prototype.assertPlanning
export function readSourceObjectLockFlags(
  owner: AuthoritySourceObjectLocks,
  entity: AuthorityEntity,
  draft: ScriptTransactionDraft,
): number {
  return sourceFlags.call(owner, entity, draft)
}
export function readCommittedSourceObjectLockFlags(
  owner: AuthoritySourceObjectLocks,
  entity: AuthorityEntity,
): number | null {
  return sourceCommittedFlags.call(owner, entity)
}
export function readCommittedSourceObjectLocked(
  owner: AuthoritySourceObjectLocks,
  entity: AuthorityEntity,
): boolean | null {
  return sourceCommittedLocked.call(owner, entity)
}
export function assertSourceObjectLockBindings(
  owner: AuthoritySourceObjectLocks,
  map: AuthorityMap,
  scripts?: AuthorityScripts,
  content?: OriginalObjectLockContent,
): void {
  sourceAssert.call(owner, map, scripts, content)
}
export function captureSourceObjectLockPlanning(
  owner: AuthoritySourceObjectLocks,
  draft?: ScriptTransactionDraft,
): SourceObjectLockPlanning {
  return sourcePlanningCapture.call(owner, draft)
}
export function assertSourceObjectLockPlanning(
  owner: AuthoritySourceObjectLocks,
  image: SourceObjectLockPlanning,
): void {
  sourcePlanningAssert.call(owner, image)
}
