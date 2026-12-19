// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityServer } from './AuthorityServer'
import type AuthorityOriginalSpellWorld from './AuthorityOriginalSpellWorld'
import type AuthorityOriginalNpcCorpse from './AuthorityOriginalNpcCorpse'
import {
  readAuthorityNpcCorpsePhysicalExpected,
  readAuthorityNpcCorpseDraftDestroyed,
} from './AuthorityOriginalNpcCorpse'
import type AuthorityOriginalSourceAttackInputs from './AuthorityOriginalSourceAttackInputs'
import type AuthorityOriginalAttackNative from './AuthorityOriginalAttackNative'
import type { OriginalNativeNpcArtContent } from './OriginalActorArtContent'
import type { OriginalNpcEquipmentContent } from './OriginalNpcEquipmentContent'
import type AuthorityOriginalNpcMotionInputs from './AuthorityOriginalNpcMotionInputs'
import type { OriginalNpcMotionContent } from './OriginalNpcMotionContent'
import type AuthorityScripts from './AuthorityScripts'
import type AuthorityResources from './AuthorityResources'
import { readAuthorityResourceActor } from './AuthorityResources'
import type { OriginalNpcLifecycle } from '../../shared/render/OriginalNpcLifecycle'
import type AuthorityItemLifecycle from './AuthorityItemLifecycle'
import type AuthorityWholeItemDrop from './AuthorityWholeItemDrop'
import type AuthorityObjectLights from './AuthorityObjectLights'
import type AuthorityEyeCandyPool from './AuthorityEyeCandyPool'
import type AuthorityRuntimeReferences from './AuthorityRuntimeReferences'
import type AuthoritySourceGroundOrder from './AuthoritySourceGroundOrder'
import type InventoryOwnership from './InventoryOwnership'
import type Manager from '../../shared/entity/Manager'
import type Entity from '../../shared/entity/Entity'
import type Flags from '../../shared/Flags'
import type { AuthorityEntity, AuthorityMap } from './AuthorityTypes'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { assertScriptFinalizingDraft, readScriptFinalizingObjectOff } from '../../shared/scripting/ScriptEngine'
import { destroyOriginalCritter } from '../combat/OriginalObjectDestruction'
import { spillAuthorityOriginalInvulnerableInventory } from './AuthorityWholeItemDrop'
import {
  readOriginalNpcDestructionCheckpoint,
  type OriginalNpcDestructionCheckpoint,
} from './OriginalNpcDestructionCheckpoint'
import type { PreparedAuthoritySpatialMoves } from './AuthoritySpatialOperations'
import type { AuthorityItemSpatialOperation } from './AuthorityItemSpatialOperations'
export type NpcDestructionActor = { readonly actor: AuthorityEntity } & (
  | {
      readonly kind: 'motion'
      readonly inputs: AuthorityOriginalNpcMotionInputs
      readonly content: OriginalNpcMotionContent
    }
  | {
      readonly kind: 'native-impact'
      readonly inputs: AuthorityOriginalSourceAttackInputs
      readonly content: OriginalNativeNpcArtContent
      readonly metadata: OriginalNpcEquipmentContent
      readonly native: AuthorityOriginalAttackNative
    }
)
type DestructionInputs = NpcDestructionActor['inputs']
export interface AuthorityNpcDestructionServices {
  readonly world: AuthorityOriginalSpellWorld
  readonly manager: Manager
  readonly map: AuthorityMap
  readonly player: AuthorityEntity
  readonly scripts: AuthorityScripts
  readonly resources: AuthorityResources
  readonly items: AuthorityItemLifecycle
  readonly lights: AuthorityObjectLights
  readonly pool: AuthorityEyeCandyPool
  readonly references: AuthorityRuntimeReferences
  readonly ground: AuthoritySourceGroundOrder
  readonly drops: AuthorityWholeItemDrop
  readonly ownership: InventoryOwnership
  readonly corpse: AuthorityOriginalNpcCorpse | null
  readonly actors: readonly NpcDestructionActor[]
}
export type NpcDestructionOperation =
  | 'admission'
  | 'remove'
  | 'ai'
  | 'reaction-pc'
  | 'reaction-notice'
  | 'animations'
  | 'spells'
  | 'notice'
  | 'presentation'
  | 'seal-party'
type SavedActor = OriginalNpcDestructionCheckpoint['actors'][number]
type Phase = 'preparing' | 'applied' | 'undone' | 'published' | 'discarded'
interface Body {
  readonly id: string
  readonly member: NpcDestructionActor
  readonly base: AuthorityEntity['base']
  readonly flags: Flags
  readonly storage: Set<string>
  readonly lease: ReturnType<Manager['captureEntityAllocation']>
  readonly prototype: Entity
  readonly prototypeFlags: Flags
  readonly prototypeNames: string
}
interface Work {
  readonly draft: WeakRef<ScriptTransactionDraft>
  readonly before: ReadonlyMap<string, SavedActor>
  readonly after: Map<string, SavedActor>
  readonly physical: Set<string>
  readonly bodyBefore: Map<string, readonly string[]>
  readonly operationIndices: number[]
  readonly operations: AuthorityItemSpatialOperation[]
  physicalReceipt?: PreparedAuthoritySpatialMoves
  finalizing: boolean
  readonly destroying: Set<string>
  readonly off: Map<string, Readonly<{ before: boolean; after: boolean }>>
  phase: Phase
}
interface Restoring {
  readonly before: ReadonlyMap<string, SavedActor>
  readonly after: ReadonlyMap<string, SavedActor>
  readonly off: Readonly<Record<string, boolean>>
  phase: 'prepared' | 'applied' | 'undone' | 'published' | 'discarded'
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC destruction: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_DESTRUCTION',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
const apply = Reflect.apply,
  setHas = Set.prototype.has,
  setAdd = Set.prototype.add,
  setDelete = Set.prototype.delete,
  setValues = Set.prototype.values,
  scriptObjects = (
    require('../../shared/scripting/ScriptEngine') as typeof import('../../shared/scripting/ScriptEngine')
  ).default.prototype.objects
const withoutOverlay = (names: readonly string[]) =>
  names.filter(name => name !== 'HasOverlays' && name !== 'HasUnderlays')
/** Direct living-object43CCA0 owner. Corpse/death Resources are never borrowed.
 * Service enrollment originates only in the actual Server/World factory. */
export default class AuthorityOriginalNpcDestruction {
  #server: WeakRef<AuthorityServer> | null
  #services: AuthorityNpcDestructionServices | null
  readonly #bodies = new Map<string, Body>()
  #byActor = new WeakMap<AuthorityEntity, Body>()
  #state: ReadonlyMap<string, SavedActor> = new Map()
  #pending: Work | null = null
  #restoring: Restoring | null = null
  #restoreProofs = new WeakMap<PreparedAuthoritySpatialMoves, Restoring>()
  #active: Readonly<{ work: Work; body: Body; operation: NpcDestructionOperation | null }> | null = null
  constructor(server: AuthorityServer, token: object) {
    this.#server = new WeakRef(server)
    this.#services = (
      require('./AuthorityServer') as typeof import('./AuthorityServer')
    ).readAuthorityNpcDestructionFactory(server, token)
    const s = this.#services
    for (const member of s.actors) {
      const actor = member.actor,
        base = actor.base,
        flags = base.flags as Flags,
        prototype = s.manager.prototypes.get(String(base.prototype))
      check(
        prototype &&
          actor.base.type === 'Npc' &&
          actor !== s.player &&
          !flags.has('Destroyed') &&
          flags._set !== prototype.base.flags._set,
        'genuine instance-owned live NPC flags required',
      )
      const body: Body = {
        id: actor.sourcePath,
        member,
        base,
        flags,
        storage: flags._set,
        lease: s.manager.captureEntityAllocation(actor as unknown as Entity),
        prototype,
        prototypeFlags: prototype.base.flags as Flags,
        prototypeNames: JSON.stringify([...prototype.base.flags]),
      }
      this.#bodies.set(body.id, body)
      this.#byActor.set(actor, body)
    }
  }
  #live(): AuthorityNpcDestructionServices {
    const server = this.#server?.deref()
    check(server, 'lifetime owner retired')
    const actual = (
      require('./AuthorityServer') as typeof import('./AuthorityServer')
    ).readAuthorityNpcDestructionServices(server, this)
    const services = this.#services
    check(services, 'lifetime services retired')
    for (const key of Object.keys(services) as (keyof AuthorityNpcDestructionServices)[])
      check(actual[key] === services[key], 'world service changed: ' + key)
    return actual
  }
  #body(id: string): Body {
    const s = this.#live(),
      body = this.#bodies.get(id)
    check(body, 'actor has no genuine destruction enrollment')
    const actor = body.member.actor
    check(
      body.lease.isCurrent() &&
        actor.sourcePath === id &&
        actor.base === body.base &&
        body.base.flags === body.flags &&
        body.flags._set === body.storage &&
        s.manager.prototypes.get(String(body.base.prototype)) === body.prototype &&
        body.prototype.base.flags === body.prototypeFlags &&
        JSON.stringify([...body.prototypeFlags]) === body.prototypeNames,
      'NPC allocation or prototype flags changed',
    )
    const restore = this.#restoring,
      w = this.#pending,
      expected = restore
        ? (restore.phase === 'applied' || restore.phase === 'published' ? restore.after : restore.before).has(id)
        : w
          ? w.physical.has(id) || w.before.has(id)
          : this.#state.has(id)
    check(
      setHas.call(body.storage, 'Destroyed') ===
        (expected || (!!s.corpse && readAuthorityNpcCorpsePhysicalExpected(s.corpse, s.world, actor))),
      'physical Destroyed state changed outside its lifetime owner',
    )
    return body
  }
  owns(id: string): boolean {
    this.#live()
    return this.#bodies.has(id)
  }
  lifecycle(actor: AuthorityEntity): OriginalNpcLifecycle {
    const s = this.#live(),
      b = this.#byActor.get(actor)
    check(b, 'actual lifetime actor required')
    check(!this.#pending && !this.#restoring, 'finish lifetime before public projection')
    this.#body(b.id)
    return Object.freeze({
      life: readAuthorityResourceActor(s.resources, actor).life,
      corpseApplied: false,
      destroyed: setHas.call(b.storage, 'Destroyed'),
    })
  }

  physicalExpected(actor: AuthorityEntity): boolean {
    this.#live()
    const b = this.#byActor.get(actor)
    if (!b) return false
    const r = this.#restoring,
      w = this.#pending
    return r
      ? (r.phase === 'applied' || r.phase === 'published' ? r.after : r.before).has(b.id)
      : w
        ? w.physical.has(b.id) || w.before.has(b.id)
        : this.#state.has(b.id)
  }

  operationCount(draft: ScriptTransactionDraft): number {
    const s = this.#live()
    s.scripts.engine.assertDraft(draft)
    const w = this.#pending
    if (w)
      check(w.draft.deref() === draft && w.phase === 'preparing', 'actual active lifetime operation count required')
    return w?.operations.length ?? 0
  }

  bindInput(world: AuthorityOriginalSpellWorld, inputs: DestructionInputs, actor: AuthorityEntity): void {
    const s = this.#live(),
      body = this.#byActor.get(actor)
    check(
      s.world === world && body && body.member.inputs === inputs && !this.#pending && !this.#restoring,
      'actual cold Source Input lifetime enrollment required',
    )
    this.#body(body.id)
  }
  inputProjection(
    world: AuthorityOriginalSpellWorld,
    inputs: DestructionInputs,
    actor: AuthorityEntity,
    draft?: ScriptTransactionDraft,
  ): Readonly<{ mode: 'active' | 'finalizing' | 'retired'; destroyed: boolean; off: boolean }> | null {
    const s = this.#live(),
      b = this.#byActor.get(actor)
    check(s.world === world && b && b.member.inputs === inputs, 'actual Source Input lifetime projection required')
    const w = this.#pending
    if (draft) {
      if (w?.draft.deref() === draft && w.finalizing) assertScriptFinalizingDraft(s.scripts.engine, draft)
      else s.scripts.engine.assertDraft(draft)
    }
    this.#body(b.id)
    if (
      draft &&
      w?.draft.deref() === draft &&
      w.phase === 'preparing' &&
      (w.after.has(b.id) || (this.#active?.body === b && this.#active.operation !== null))
    )
      return Object.freeze({
        mode: w.finalizing ? 'finalizing' : 'active',
        destroyed: w.after.has(b.id),
        off: w.finalizing ? readScriptFinalizingObjectOff(s.scripts.engine, draft, b.id) : draft.objectIsOff(b.id),
      })
    const flags = this.inputFlags(inputs, actor)
    return flags.destroyed || flags.off ? Object.freeze({ mode: 'retired', ...flags }) : null
  }

  assertScripts(scripts: AuthorityScripts): void {
    check(this.#live().scripts === scripts, 'actual Script lifetime service required')
  }
  scriptObject(scripts: AuthorityScripts, actor: AuthorityEntity): boolean {
    check(this.#live().scripts === scripts, 'actual Script lifetime service required')
    const b = this.#byActor.get(actor)
    if (!b) return false
    this.#body(b.id)
    return true
  }

  assertItems(items: AuthorityItemLifecycle): void {
    const s = this.#live()
    check(s.items === items && items.ownership === s.ownership, 'actual lifetime item dispatcher required')
  }

  destroyed(id: string, draft?: ScriptTransactionDraft): boolean {
    const s = this.#live()
    if (draft) s.scripts.engine.assertDraft(draft)
    this.#body(id)
    const w = this.#pending
    if (draft && w?.draft.deref() === draft) {
      check(w.phase === 'preparing', 'pending destruction view expired')
      return (
        w.after.has(id) ||
        (!!s.corpse &&
          this.#bodies.get(id)!.member.kind === 'native-impact' &&
          readAuthorityNpcCorpseDraftDestroyed(s.corpse, draft))
      )
    }
    return (
      this.#state.has(id) ||
      (!!s.corpse &&
        (draft && this.#bodies.get(id)!.member.kind === 'native-impact'
          ? readAuthorityNpcCorpseDraftDestroyed(s.corpse, draft)
          : readAuthorityNpcCorpsePhysicalExpected(s.corpse, s.world, this.#bodies.get(id)!.member.actor)))
    )
  }
  inputFlags(inputs: DestructionInputs, actor: AuthorityEntity): Readonly<{ destroyed: boolean; off: boolean }> {
    const s = this.#live(),
      body = this.#byActor.get(actor)
    check(body && body.member.inputs === inputs, 'actual NPC Input lifetime association required')
    this.#body(body.id)
    const d = Object.getOwnPropertyDescriptor(actor, 'scriptOff')
    check(!d || (Object.hasOwn(d, 'value') && typeof d.value === 'boolean'), 'own boolean Script Off required')
    const off = typeof d?.value === 'boolean' ? d.value : body.flags.has('Off'),
      current = apply(scriptObjects, s.scripts.engine, []) as ReadonlyMap<string, boolean>,
      expected = current.get(actor.sourcePath) ?? body.flags.has('Off'),
      pending = this.#pending?.off.get(actor.sourcePath),
      restoring = this.#restoring
    check(
      off === expected ||
        (!!pending && (off === pending.before || off === pending.after)) ||
        (!!restoring && off === (restoring.off[actor.sourcePath] ?? body.flags.has('Off'))),
      'Script Off state has no actual Script/lifetime transaction',
    )
    return Object.freeze({ destroyed: setHas.call(body.storage, 'Destroyed'), off })
  }
  operation(
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
    operation: NpcDestructionOperation,
  ): Readonly<AuthorityNpcDestructionServices & { actor: AuthorityEntity; inputs: DestructionInputs }> {
    const s = this.#live(),
      a = this.#active
    check(
      s.world === world &&
        a &&
        a.work === this.#pending &&
        a.work.draft.deref() === draft &&
        a.operation === operation &&
        a.work.phase === 'preparing',
      'actual executing destruction operation required',
    )
    s.scripts.engine.assertDraft(draft)
    return Object.freeze({ ...s, actor: a.body.member.actor, inputs: a.body.member.inputs })
  }
  #port<T>(w: Work, b: Body, operation: NpcDestructionOperation, body: () => T): T {
    const previous = this.#active
    check(previous?.work === w && previous.body === b && previous.operation === null, 'destruction port reentry')
    this.#active = Object.freeze({ work: w, body: b, operation })
    try {
      return body()
    } finally {
      this.#active = previous
    }
  }
  #work(draft: ScriptTransactionDraft): Work {
    const s = this.#live()
    s.scripts.engine.assertDraft(draft)
    check(!this.#restoring, 'finish lifetime restoration first')
    if (this.#pending) {
      check(
        this.#pending.draft.deref() === draft && this.#pending.phase === 'preparing',
        'lifetime belongs to another draft',
      )
      return this.#pending
    }
    const w: Work = {
      draft: new WeakRef(draft),
      before: this.#state,
      after: new Map(this.#state),
      physical: new Set(),
      bodyBefore: new Map(),
      operationIndices: [],
      operations: [],
      finalizing: false,
      destroying: new Set(),
      off: new Map(),
      phase: 'preparing',
    }
    this.#pending = w
    try {
      draft.enlist({
        apply: () => {
          check(
            this.#pending === w && w.phase === 'preparing' && this.#state === w.before,
            'lifetime metadata apply changed',
          )
          this.#state = w.after
          w.phase = 'applied'
        },
        rollback: () => {
          check(w.physical.size === 0, 'rewind physical destruction before metadata')
          if (w.phase === 'applied') this.#state = w.before
          w.phase = 'undone'
          if (this.#pending === w) this.#pending = null
        },
        publish: () => {
          check(w.phase === 'applied' && this.#state === w.after, 'lifetime publication changed')
          w.phase = 'published'
          if (this.#pending === w) this.#pending = null
        },
        discard: () => {
          check(w.phase !== 'applied', 'undo lifetime before discard')
          if (this.#pending === w) this.#pending = null
        },
      })
    } catch (error) {
      this.#pending = null
      throw error
    }
    return w
  }
  destroy(id: string, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>): void {
    const s = this.#live()
    s.scripts.engine.assertDraft(draft)
    draft.guard(() => {
      const b = this.#body(id)
      if (this.destroyed(id, draft)) return
      const w = this.#work(draft)
      check(!w.destroying.has(id), 'reentrant unfinished NPC destruction requires its native continuation')
      w.destroying.add(id)
      const previous = this.#active
      this.#active = Object.freeze({ work: w, body: b, operation: null })
      const api = require('./AuthorityOriginalSpellWorld') as typeof import('./AuthorityOriginalSpellWorld'),
        cleanup = (op: NpcDestructionOperation, pc?: string) =>
          this.#port(w, b, op, () => api.performAuthorityNpcDestructionCleanup(s.world, this, op, draft, pc))
      try {
        const handle = s.references.handleFor(b.member.actor)
        check(handle, 'actual retained NPC Reference required')
        const ground = () => s.ground.read(handle),
          flags = () =>
            ((ground().facts.baseFlags & ~3) | (draft.objectIsOff(id) ? 2 : 0) | (w.after.has(id) ? 1 : 0)) >>> 0
        let depth = 0
        destroyOriginalCritter({
          guard: fn => draft.guard(fn),
          editorMode: () => false,
          objectFlags: flags,
          objectType: () => 16,
          destroyHook: () => {
            const binding = draft.attachmentBinding(id + '#2')
            return (
              !binding?.scriptId ||
              draft.invoke({
                scriptId: binding.scriptId,
                attachmentId: binding.id,
                attachmentPoint: 2,
                triggererId: id,
                attacheeId: id,
                extraId: null,
                playerId: s.player.id,
              })
            )
          },
          processingAllowed: () => true,
          multiplayerFlags: () => 0,
          notifyRemoteDestruction: () => fail('legacy network destruction requires its owner'),
          enterProcessing: () => {
            cleanup('admission')
            depth++
          },
          redrawBeforeDestruction: () => {},
          removeCritter: () => cleanup('remove') as number,
          cancelCritterAiEvents: () => {
            cleanup('ai')
          },
          firstReactionPc: () => cleanup('reaction-pc') as string | null,
          notifyReactionPc: (pc, mode) => {
            check(mode === 0, 'native reaction mode0 required')
            cleanup('reaction-notice', pc)
          },
          spillInvulnerableInventory: mode => {
            check(mode === 1, 'native invulnerable spill mode1 required')
            spillAuthorityOriginalInvulnerableInventory(s.drops, id, mode, draft, invocation)
          },
          cancelAnimations: () => cleanup('animations') as number,
          stopSpells: () => {
            cleanup('spells')
          },
          notifyDestroyed: () => {
            cleanup('notice')
          },
          releasePresentation: () => {
            cleanup('presentation')
          },
          setObjectFlags: value => {
            check(value === (flags() | 1) >>> 0, 'exact final Destroyed write required')
            this.#stage(w, b, draft)
          },
          leaveProcessing: () => {
            check(depth > 0, 'processing depth underflow')
            depth--
          },
        })
        check(depth === 0, 'processing depth leaked')
        if (w.after.has(id)) cleanup('seal-party')
      } finally {
        this.#active = previous
        w.destroying.delete(id)
      }
    })
  }
  #stage(w: Work, b: Body, draft: ScriptTransactionDraft): void {
    const s = this.#live(),
      actor = b.member.actor,
      id = actor.sourcePath
    check(this.#pending === w && w.phase === 'preparing' && !w.after.has(id), 'once-only final lifetime write required')
    this.#body(id)
    const handle = s.references.handleFor(actor)
    check(handle, 'actual NPC Reference required')
    const row = s.ground.read(handle),
      from = Object.freeze({
        map: s.map,
        location: row.pose.location,
        offset: row.facts.screenOffset,
        parent: null,
        facts: row.facts,
      }),
      to = Object.freeze({
        ...from,
        facts: Object.freeze({ ...from.facts, baseFlags: (from.facts.baseFlags | 1) >>> 0 }),
      })
    check(row.facts.type === 16, 'actual NPC Ground type required')
    w.operationIndices.push(s.ownership.itemSpatialPlan(draft).operations.length)
    w.operations.push(Object.freeze({ kind: 'destroy', actor, from, to }))
    w.bodyBefore.set(id, Object.freeze(withoutOverlay([...b.flags])))
    w.off.set(id, Object.freeze({ before: actor.scriptOff ?? b.flags.has('Off'), after: draft.objectIsOff(id) }))
    w.after.set(id, Object.freeze({ actorId: id, destroyedAtMs: draft.gameClockMs() }))
  }
  frame(draft: ScriptTransactionDraft):
    | Readonly<{
        physical: PreparedAuthoritySpatialMoves
        operations: readonly AuthorityItemSpatialOperation[]
        operationIndices: readonly number[]
      }>
    | undefined {
    const s = this.#live()
    assertScriptFinalizingDraft(s.scripts.engine, draft)
    const w = this.#pending
    if (!w) return
    check(
      w.draft.deref() === draft && w.phase === 'preparing' && !this.#active && w.destroying.size === 0,
      'actual sealed lifetime frame required',
    )
    w.finalizing = true
    if (w.operations.length === 0) return
    if (w.physicalReceipt)
      return Object.freeze({
        physical: w.physicalReceipt,
        operations: Object.freeze([...w.operations]),
        operationIndices: Object.freeze([...w.operationIndices]),
      })
    const ids = [...w.bodyBefore.keys()],
      review = () => {
        for (const id of ids) {
          const b = this.#body(id),
            expected = w.bodyBefore.get(id)!
          check(
            JSON.stringify(withoutOverlay([...b.flags])) ===
              JSON.stringify(w.physical.has(id) ? [...expected, 'Destroyed'] : expected),
            'NPC flag prefix changed',
          )
        }
      }
    const physical = Object.freeze({
      preflightApply: () => {
        check(w.physical.size === 0, 'lifetime body apply replay')
        review()
      },
      apply: () => {
        check(w.phase === 'applied', 'lifetime metadata must install before body')
        review()
        for (const id of ids) {
          apply(setAdd, this.#bodies.get(id)!.storage, ['Destroyed'])
          w.physical.add(id)
        }
      },
      preflightRollback: review,
      rollback: () => {
        review()
        for (const id of [...ids].reverse())
          if (w.physical.has(id)) {
            apply(setDelete, this.#bodies.get(id)!.storage, ['Destroyed'])
            w.physical.delete(id)
          }
      },
      publish: () => {
        check(w.physical.size === ids.length, 'publish actual physical lifetime')
        review()
      },
      discard: () => {
        check(w.physical.size === 0 || w.phase === 'published', 'undo lifetime body before discard')
      },
    })
    w.physicalReceipt = physical
    return Object.freeze({
      physical,
      operations: Object.freeze([...w.operations]),
      operationIndices: Object.freeze([...w.operationIndices]),
    })
  }
  lifecycles(
    pool: AuthorityEyeCandyPool,
    world: AuthorityOriginalSpellWorld,
    draft: ScriptTransactionDraft,
  ): readonly Readonly<{ actor: AuthorityEntity; destroyed(): boolean }>[] {
    const s = this.#live(),
      w = this.#pending
    assertScriptFinalizingDraft(s.scripts.engine, draft)
    check(
      s.pool === pool &&
        s.world === world &&
        w &&
        w.draft.deref() === draft &&
        w.phase === 'preparing' &&
        !this.#active,
      'actual finalizing lifetime overlays required',
    )
    return Object.freeze(
      [...w.bodyBefore.keys()].map(id =>
        Object.freeze({
          actor: this.#bodies.get(id)!.member.actor,
          destroyed: () => {
            this.#live()
            check(
              (this.#pending === w && ['preparing', 'applied'].includes(w.phase)) ||
                (w.phase === 'published' && this.#state === w.after) ||
                (w.phase === 'undone' && this.#state === w.before),
              'overlay lifetime expired',
            )
            return setHas.call(this.#body(id).storage, 'Destroyed')
          },
        }),
      ),
    )
  }
  snapshot(): OriginalNpcDestructionCheckpoint {
    this.#live()
    check(!this.#pending && !this.#restoring, 'finish lifetime transaction before capture')
    for (const id of this.#bodies.keys()) this.#body(id)
    return Object.freeze({
      version: 1,
      profile: 'original-source-npc-destruction-v1',
      actors: Object.freeze(
        [...this.#state.values()].sort((a, b) => (a.actorId < b.actorId ? -1 : a.actorId > b.actorId ? 1 : 0)),
      ),
    })
  }
  prepareRestore(raw: unknown, clockMs: number, off: Readonly<Record<string, boolean>>): PreparedAuthoritySpatialMoves {
    const s = this.#live(),
      server = this.#server!.deref()!
    check(!this.#pending && !this.#restoring && !this.#active, 'lifetime restore already reserved')
    ;(require('./AuthorityServer') as typeof import('./AuthorityServer')).assertAuthorityNpcDestructionRestore(
      server,
      this,
      raw,
      clockMs,
      off,
    )
    const image = readOriginalNpcDestructionCheckpoint(raw)
    check(image, 'enrolled lifetime checkpoint required')
    const after = new Map(
      image.actors.map(row => {
        check(
          this.#bodies.has(row.actorId) && row.destroyedAtMs <= clockMs,
          'saved lifetime has no actual Source member or clock',
        )
        return [row.actorId, row] as const
      }),
    )
    for (const id of this.#bodies.keys()) this.#body(id)
    const r: Restoring = { before: this.#state, after, off, phase: 'prepared' }
    this.#restoring = r
    const review = () => {
        check(
          this.#restoring === r || (this.#restoring === null && ['published', 'discarded'].includes(r.phase)),
          'lifetime restoration expired',
        )
        for (const id of this.#bodies.keys()) this.#body(id)
      },
      install = (rows: ReadonlyMap<string, SavedActor>) => {
        for (const [id, b] of this.#bodies)
          apply(
            rows.has(id) || (!!s.corpse && readAuthorityNpcCorpsePhysicalExpected(s.corpse, s.world, b.member.actor))
              ? setAdd
              : setDelete,
            b.storage,
            ['Destroyed'],
          )
        this.#state = rows
      }
    const receipt = Object.freeze({
      preflightApply: () => {
        check(r.phase === 'prepared', 'lifetime restore replay')
        review()
      },
      apply: () => {
        review()
        install(after)
        r.phase = 'applied'
      },
      preflightRollback: review,
      rollback: () => {
        review()
        if (r.phase === 'applied') install(r.before)
        r.phase = 'undone'
      },
      publish: () => {
        check(r.phase === 'applied', 'publish applied lifetime restore')
        review()
        r.phase = 'published'
        this.#restoring = null
      },
      discard: () => {
        check(r.phase !== 'applied', 'undo lifetime restore before discard')
        if (this.#restoring === r) this.#restoring = null
        r.phase = 'discarded'
      },
    })
    this.#restoreProofs.set(receipt, r)
    return receipt
  }
  restoreLifecycles(
    pool: AuthorityEyeCandyPool,
    world: AuthorityOriginalSpellWorld,
    receipt: PreparedAuthoritySpatialMoves,
  ): readonly Readonly<{ actor: AuthorityEntity; destroyed(): boolean }>[] {
    const s = this.#live(),
      r = this.#restoreProofs.get(receipt)
    check(s.pool === pool && s.world === world && r, 'actual NPC lifetime restore overlay proof required')
    return Object.freeze(
      [...this.#bodies.values()].map(b =>
        Object.freeze({
          actor: b.member.actor,
          destroyed: () => {
            this.#live()
            check(
              this.#restoring === r ||
                (r.phase === 'published' && this.#state === r.after) ||
                (r.phase === 'undone' && this.#state === r.before),
              'lifetime restore projection expired',
            )
            return setHas.call(this.#body(b.id).storage, 'Destroyed')
          },
        }),
      ),
    )
  }
  dispose(): void {
    check(!this.#pending && !this.#restoring && !this.#active, 'finish lifetime work before teardown')
    this.#bodies.clear()
    this.#byActor = new WeakMap()
    this.#state = new Map()
    this.#services = null
    this.#server = null
  }
}
const items = AuthorityOriginalNpcDestruction.prototype.assertItems
export function assertAuthorityNpcDestructionItems(
  owner: AuthorityOriginalNpcDestruction,
  value: AuthorityItemLifecycle,
): void {
  apply(items, owner, [value])
}
const operation = AuthorityOriginalNpcDestruction.prototype.operation,
  input = AuthorityOriginalNpcDestruction.prototype.inputFlags,
  destroy = AuthorityOriginalNpcDestruction.prototype.destroy,
  owns = AuthorityOriginalNpcDestruction.prototype.owns,
  destroyed = AuthorityOriginalNpcDestruction.prototype.destroyed,
  lifecycles = AuthorityOriginalNpcDestruction.prototype.lifecycles
export function readAuthorityNpcDestructionOperation(
  owner: AuthorityOriginalNpcDestruction,
  ...args: Parameters<AuthorityOriginalNpcDestruction['operation']>
) {
  return apply(operation, owner, args)
}
export function readAuthorityNpcDestructionInputFlags(
  owner: AuthorityOriginalNpcDestruction,
  ...args: Parameters<AuthorityOriginalNpcDestruction['inputFlags']>
) {
  return apply(input, owner, args)
}
export function destroyAuthorityOriginalNpc(
  owner: AuthorityOriginalNpcDestruction,
  ...args: Parameters<AuthorityOriginalNpcDestruction['destroy']>
): void {
  apply(destroy, owner, args)
}
export function ownsAuthorityNpcDestruction(owner: AuthorityOriginalNpcDestruction, id: string): boolean {
  return apply(owns, owner, [id])
}
export function readAuthorityNpcDestroyed(
  owner: AuthorityOriginalNpcDestruction,
  id: string,
  draft?: ScriptTransactionDraft,
): boolean {
  return apply(destroyed, owner, [id, draft])
}
export function readAuthorityNpcDestructionLifecycles(
  owner: AuthorityOriginalNpcDestruction,
  ...args: Parameters<AuthorityOriginalNpcDestruction['lifecycles']>
) {
  return apply(lifecycles, owner, args)
}

const bindInput = AuthorityOriginalNpcDestruction.prototype.bindInput,
  inputProjection = AuthorityOriginalNpcDestruction.prototype.inputProjection
export function assertAuthorityNpcDestructionInputBinding(
  owner: AuthorityOriginalNpcDestruction,
  ...args: Parameters<AuthorityOriginalNpcDestruction['bindInput']>
): void {
  apply(bindInput, owner, args)
}
export function readAuthorityNpcDestructionInputProjection(
  owner: AuthorityOriginalNpcDestruction,
  ...args: Parameters<AuthorityOriginalNpcDestruction['inputProjection']>
) {
  return apply(inputProjection, owner, args)
}

const restoreLifecycles = AuthorityOriginalNpcDestruction.prototype.restoreLifecycles
export function readAuthorityNpcDestructionRestoreLifecycles(
  owner: AuthorityOriginalNpcDestruction,
  ...args: Parameters<AuthorityOriginalNpcDestruction['restoreLifecycles']>
) {
  return apply(restoreLifecycles, owner, args)
}

const physicalExpected = AuthorityOriginalNpcDestruction.prototype.physicalExpected
export function readAuthorityNpcDirectPhysicalExpected(
  owner: AuthorityOriginalNpcDestruction,
  actor: AuthorityEntity,
): boolean {
  return apply(physicalExpected, owner, [actor])
}

const lifecycleRead = AuthorityOriginalNpcDestruction.prototype.lifecycle
export function readAuthorityNpcDestructionLifecycle(
  owner: AuthorityOriginalNpcDestruction,
  actor: AuthorityEntity,
): OriginalNpcLifecycle {
  return apply(lifecycleRead, owner, [actor])
}

const scriptBinding = AuthorityOriginalNpcDestruction.prototype.assertScripts,
  scriptObject = AuthorityOriginalNpcDestruction.prototype.scriptObject
export function assertAuthorityNpcDestructionScripts(
  owner: AuthorityOriginalNpcDestruction,
  scripts: AuthorityScripts,
): void {
  apply(scriptBinding, owner, [scripts])
}
export function readAuthorityNpcDestructionScriptObject(
  owner: AuthorityOriginalNpcDestruction,
  scripts: AuthorityScripts,
  actor: AuthorityEntity,
): boolean {
  return apply(scriptObject, owner, [scripts, actor])
}
