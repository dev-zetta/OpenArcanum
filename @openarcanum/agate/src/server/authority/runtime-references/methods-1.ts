import { authorityProfile } from '../../../shared/profiler/runtime'
import {
  copyOwnedRegistryGeneration,
  readOwnedRegistryGenerationMetadata,
  readOwnedRegistryProperty,
  registryMapGet,
  registryMapSize,
  type OwnedRegistryGenerationToken,
} from '../../../shared/entity/OwnedRegistryGeneration'
import {
  readAuthorityObjectLightSeedPopulationOperationMetadata as lightPopulationMetadata,
  isAuthorityObjectLightSeedPopulationOperationNative as lightPopulationNative,
  performAuthorityObjectLightSeedPopulationLoop as lightPopulationPerform,
  performAuthorityObjectLightSeedPopulationCurrentOriginalRow as lightPopulationOriginalRow,
  type AuthorityObjectLightSeedPopulationOperation,
  type AuthorityObjectLightSeedPopulationOperationMetadata,
} from '../AuthorityObjectLights'
import {
  prepareAuthorityObjectLightSeedNativeRow as seedPrepareRow,
  readAuthorityObjectLightSeedNativeRowMetadata as seedRowMetadata,
  performAuthorityObjectLightSeedNativeRow as seedPerformRow,
  disposeAuthorityObjectLightSeedNativeRow as seedDisposeRow,
  readAuthorityObjectLightSeedFactsTailMetadata as seedTailMetadata,
  performAuthorityObjectLightSeedFactsTail as seedPerformTail,
  isAuthorityObjectLightSeedSelectedResultMetadataCurrent as seedSelectedData,
  type AuthorityObjectLightSeedNativeRow,
  type AuthorityObjectLightSeedFactsTail,
} from '../AuthorityObjectLightSeeds'
// SPDX-License-Identifier: GPL-3.0-or-later
import {
  captureOriginalSourceHistoryPlanningLifetime,
  captureOriginalSourceHistoryPlanningChild,
  assertOriginalSourceHistoryPlanningChildLifetimes,
  assertOriginalSourceHistoryPlanningLifetime,
  disposeOriginalSourceHistoryPlanningLifetime,
  type OriginalSourceHistoryPlanningLifetime,
} from '../OriginalSourceHistory'
import {
  captureOriginalRuntimeInitialRowsPlanningLifetime,
  assertOriginalRuntimeInitialRowsPlanningLifetime,
  disposeOriginalRuntimeInitialRowsPlanningLifetime,
  type OriginalRuntimeInitialRowsPlanningLifetime,
} from '../OriginalRuntimeReferences'

import { createHash, randomBytes } from 'node:crypto'
import { types } from 'node:util'
import type ScriptEngine from '../../../shared/scripting/ScriptEngine'
import type { ScriptTransactionDraft } from '../../../shared/scripting/ScriptApi'
import type AuthorityBloodBirths from '../AuthorityBloodBirths'
import {
  readAuthorityPendingBloodAllocation,
  assertAuthorityBloodReferenceBindings,
  readAuthorityBloodReferenceMember,
} from '../AuthorityBloodBirths'
import type AuthorityProjectileBirths from '../AuthorityProjectileBirths'
import { readAuthorityPendingProjectileAllocation } from '../AuthorityProjectileBirths'
import type AuthorityItemTransactions from '../AuthorityItemTransactions'
import {
  contributeAuthorityAllocationDraft,
  readAuthorityAllocationFinalCandidate,
  readAuthorityItemFinalCandidate,
} from '../AuthorityItemTransactions'
import {
  OriginalObjectPool,
  isOriginalObjectPoolValidHandleCallbackFree,
  type OriginalObjectHandle,
  type OriginalObjectPoolState,
} from '@openarcanum/original-formats/maps/OriginalObjectPool'
import {
  OriginalPermanentIdCache,
  compareOriginalObjectIds,
} from '@openarcanum/original-formats/maps/OriginalPermanentIdCache'
import { decodeOriginalObjectId } from '@openarcanum/original-formats/maps/OriginalObject'
import { projectOriginalFlags } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import Entity from '../../../shared/entity/Entity'
import {
  getFixedAllocationStructure,
  assertFixedAllocationStructureIdentity,
  captureFixedAllocationRegistryCheck,
  captureFixedAllocationOwnedRegistryCheck,
  isFixedAllocationStructureIdentityCallbackFree,
  type AuthorityFixedAllocationStructure,
} from '../AuthorityFixedAllocationStructure'
import Manager, {
  matchesManagerNativeRegistrationProxyCheck,
  isManagerEntityAllocationLeaseCallbackFree,
  reviewManagerNativeRegistrationPreflight,
  readManagerNativeRegistrationPhase,
  assertManagerNativeRegistrationEntity,
  captureManagerPlanningAllocation,
  captureManagerPlanningAllocationFromLease,
  assertManagerPlanningAllocation,
  disposeManagerPlanningAllocation,
  captureManagerPlanningSourceDocument,
  assertManagerPlanningSourceDocument,
  disposeManagerPlanningSourceDocument,
  captureManagerSpatialAllocation,
  assertManagerSpatialAllocation,
  disposeManagerSpatialAllocation,
  type EntitySpatialAllocationStamp,
  type EntityPlanningAllocationStamp,
  type EntityPlanningSourceDocumentStamp,
  type EntityAllocationLease,
  type StagedEntityRegistration,
} from '../../../shared/entity/Manager'
import type { AuthorityEntity, AuthorityMap } from '../AuthorityTypes'
import { sameAuthorityWorld } from '../AuthorityWorldScope'
import {
  bindOriginalRuntimeInitialRowReview,
  readOriginalRuntimeInitialRows,
  readOriginalStaticTemporaryIds,
  type OriginalStaticTemporaryIds,
  isOriginalRuntimeInitialRowsMetadataCallbackFree,
  isOriginalRuntimeInitialRowMetadataCallbackFree,
  reviewOriginalRuntimeInitialRow,
  type OriginalRuntimeInitialRows,
} from '../OriginalRuntimeReferences'
import {
  isAuthorityReferenceUniverseInitialMemberCurrentMetadataCallbackFree,
  isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree,
  reviewAuthorityReferenceUniverseInitialMemberNative,
  reviewAuthorityReferenceSupplier,
  callAuthorityReferenceSupplier,
  type AuthorityReferenceUniverseSupplierReview,
  captureAuthorityReferenceUniversePlanningStamp,
  reobserveAuthorityReferenceUniversePlanningRegistry,
  assertAuthorityReferenceUniversePlanningStamp,
  disposeAuthorityReferenceUniversePlanningStamp,
  type AuthorityReferenceUniversePlanningStamp,
  assertAuthorityReferenceUniversePopulationTail,
  readAuthorityReferenceUniverse,
  readAuthorityReferenceUniverseNative,
  type AuthorityReferenceUniverse,
  type AuthorityReferenceUniverseMember,
} from '../AuthorityReferenceUniverse'
import {
  hasCommittedAuthorityReferenceRoster,
  reviewRetainedAuthorityReferenceRoster,
  type RetainedAuthorityReferenceMember,
} from '../AuthorityReferenceUniverse'
import {
  captureOriginalNotificationWrites,
  type OriginalNotificationWrites,
  captureOriginalNotificationReference,
  recaptureOriginalNotificationReference,
  validateOriginalNotificationReference,
  type OriginalNotificationReference,
  type OriginalNotificationValidation,
} from '../OriginalNotificationReferences'
import { getOriginalCurrentObjectId, originalObjectIdStaticDomain } from '../OriginalCurrentObjectId'
import {
  isOriginalSourceHistoryTemporaryIdMetadataCallbackFree,
  readOriginalSourceHistoryTemporaryId,
  readOriginalSourceHistoryCache,
  type OriginalSourceHistory,
} from '../OriginalSourceHistory'
import { lookupOriginalPermanentId, type OriginalPermanentIdLookupReport } from '../OriginalPermanentIdLookup'
import AuthorityStaticReferenceQueries, {
  assertAuthorityStaticReferenceQueries,
} from '../AuthorityStaticReferenceQueries'
import {
  readAuthoritySourceGroundRoutePrefixMetadata,
  performAuthoritySourceGroundRoutePrefix,
  type AuthoritySourceGroundRoutePrefixOperation,
  type AuthoritySourceGroundRoutePrefixMetadata,
} from '../AuthoritySourceGroundOrder'

import Utils from '../../../shared/misc/Utils'
import GameMap from '../../../shared/map/GameMap'
import {
  callbackFreeMetadataOwn,
  callbackFreeMetadataArray,
  callbackFreeMetadataMap,
  callbackFreeMetadataAccessor,
  callbackFreeMetadataGlobals,
  callbackFreeMetadataWeakMap,
} from '../AuthorityCallbackFreeMetadata'
import {
  createAuthorityRawPlanningData,
  readAuthorityRawPlanningOwn,
  readAuthorityRawPlanningField,
  readAuthorityRawPlanningArray,
  readAuthorityRawPlanningRecord,
  readAuthorityRawPlanningMap,
  readAuthorityRawPlanningFlags,
  assertAuthorityRawPlanningData,
  disposeAuthorityRawPlanningData,
  type AuthorityRawPlanningData,
} from '../AuthorityRawPlanningData'
import AuthorityRuntimeReferences from '../AuthorityRuntimeReferences'
import {
  CODEC,
  JoinedWeakRef,
  LIMIT,
  MODERN,
  captureHasOwn,
  captureIsProxy,
  captureOwnDescriptor,
  check,
  data,
  discardJoinedPromise,
  fail,
  handle,
  handleKey,
  joinedApply,
  joinedArray,
  joinedArrayValues,
  joinedCheck,
  joinedCurrentObjectPrototype,
  joinedCurrentParserDispatch,
  joinedCurrentPoolValidity,
  joinedCurrentSpreadImage,
  joinedDataLookup,
  joinedDeref,
  joinedFaults,
  joinedFixedIteratorDispatch,
  joinedFreeze,
  joinedHasOwn,
  joinedIsMap,
  joinedIsPromise,
  joinedIsProxy,
  joinedIterator,
  joinedKeys,
  joinedManagerProxyMatches,
  joinedMapGet,
  joinedMapSize,
  joinedOwn,
  joinedProto,
  joinedRegistryBrand,
  joinedRegistryDispatch,
  joinedSameValue,
  joinedValue,
  joinedWeakDelete,
  joinedWeakGet,
  joinedWeakSet,
  modernId,
  namespace,
  nativeType,
  nonzero,
  positive,
  registrationNativeMapRequests,
  sint,
  text,
  uint,
  type AuthorityPendingBloodReference,
  type AuthorityPendingProjectileReference,
  type AuthorityRuntimeCurrentObjectState,
  type AuthorityRuntimeReferenceCandidateRow,
  type AuthorityRuntimeReferenceCaptureSupplierReview,
  type AuthorityRuntimeReferenceRegistrationNativeMapInvocation,
  type AuthorityRuntimeReferenceRegistrationNativeMapRequest,
  type Binding,
  type Candidate,
  type CurrentAllocationSelection,
  type CurrentRevisionSelection,
  type Entry,
  type PendingBirthAllocation,
  type PendingBirthKind,
  type PendingBirthReference,
  type PendingBirthReferenceRow,
  type PendingBirthReferenceScope,
  type RegistrationFixedBindingRun,
  type RegistrationFixedCurrentAllocation,
  type RegistrationFixedCurrentBinding,
  type RegistrationFixedCurrentRevision,
  type RegistrationFixedInstalledBindingRun,
  type RegistrationFixedRollbackBindingRun,
  type RegistrationFixedSelectedAllocation,
  type RegistrationFixedUniverseRead,
  type RegistrationInstallBindingsRun,
  type RegistrationLightSeedPopulationRead,
  type RegistrationNativeMapRead,
  type Scope,
  type State,
} from './support'
import {
  performAuthorityRuntimeReferenceRegistrationNativeMapInvocation,
  registrationUniverseAssert,
} from '../AuthorityRuntimeReferences'

export function _m__p_assertBirthScope(_self: AuthorityRuntimeReferences, work: PendingBirthReferenceScope): void {
  const scope = _self._p_scope
  check(
    scope && _self._p_birthPending.has(work) && work.phase !== 'discarded' && work.phase !== 'published',
    'expired pending birth Reference scope',
  )
  const registration = work.registration,
    current = _self._p_state
  check(
    current &&
      (current === work.before ||
        (work.phase === 'applied' && registration && current.registry === registration.entityRegistry)),
    'pending birth allocation table changed',
  )
  if (registration) {
    const transactions = work.transactions.deref(),
      draft = work.draft.deref(),
      read = () => {
        const token = transactions && draft ? readAuthorityAllocationFinalCandidate(transactions, draft) : null
        return token && transactions ? readAuthorityItemFinalCandidate(token, transactions) : null
      },
      view = _self._p_joinedFrame ? reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, read) : read()
    check(
      view && view.registration === registration && view.draft === draft,
      'pending birth lost its actual final coordinator candidate',
    )
  } else
    check(
      work.phase === 'collecting' && scope.manager.entities === work.before.registry,
      'collecting birth registry changed',
    )
  for (const r of work.rows.values()) {
    const entity = r.entity.deref()
    check(entity && r.owner.deref(), 'pending birth allocation expired')
    if (_self._p_joinedFrame) reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () => r.assertCurrent())
    else r.assertCurrent()
    check(work.pool.isValidHandle(r.row.handle), 'pending birth pool slot expired')
    if (current !== work.before) {
      const live = current.entries.get(r.row.key)
      check(
        live?.binding?.entity === entity &&
          live.row.rawObjectId === r.row.rawObjectId &&
          live.row.handle.low === r.row.handle.low &&
          live.row.handle.high === r.row.handle.high,
        'installed birth Reference differs from its reservation',
      )
    }
  }
}

export function _m_reserveProjectileReference(_self: AuthorityRuntimeReferences, 
  owner: AuthorityProjectileBirths,
  id: string,
  draft: ScriptTransactionDraft,
): AuthorityPendingProjectileReference {
  const scope = _self._p_scope
  check(scope, 'disposed Reference owner')
  const proof = readAuthorityPendingProjectileAllocation(owner, id, draft, scope.manager, scope.maps)
  return draft.guard(() => {
    const { work, row } = _self._p_reserveBirthReference('projectile', owner, id, draft, proof)
    const token = Object.freeze({
      profile: 'authority-pending-projectile-reference-v1' as const,
      version: 1 as const,
    })
    _self._p_birthTokens.set(token, { scope: new WeakRef(work), row: new WeakRef(row) })
    return token
  })
}

export function _m_reserveBloodReference(_self: AuthorityRuntimeReferences, 
  owner: AuthorityBloodBirths,
  id: string,
  draft: ScriptTransactionDraft,
): AuthorityPendingBloodReference {
  const scope = _self._p_scope
  check(scope, 'disposed Reference owner')
  const proof = readAuthorityPendingBloodAllocation(owner, id, draft, scope.manager, scope.maps)
  return draft.guard(() => {
    const { work, row } = _self._p_reserveBirthReference('blood', owner, id, draft, proof)
    const token = Object.freeze({ profile: 'authority-pending-blood-reference-v1' as const, version: 1 as const })
    _self._p_birthTokens.set(token, { scope: new WeakRef(work), row: new WeakRef(row) })
    return token
  })
}

export function _m__p_reserveBirthReference(_self: AuthorityRuntimeReferences, 
  kind: PendingBirthKind,
  owner: AuthorityProjectileBirths | AuthorityBloodBirths,
  id: string,
  draft: ScriptTransactionDraft,
  proof: PendingBirthAllocation,
) {
  const scope = _self._p_scope
  check(scope, 'disposed Reference owner')
  const before = _self._p_current()
  check(
    !_self._p_captureCommit &&
      !_self._p_captureCommitPreparing &&
      !_self._p_joinedPreparing &&
      !_self._p_registrationPreparing &&
      !_self._p_joinedFrame &&
      _self._p_pending.size === 0,
    'pending birth requires the actual collecting Reference prefix',
  )
  let work = _self._p_birthScopes.get(draft)
  if (!work) {
    check(_self._p_birthPending.size === 0, 'another birth Reference draft is pending')
    const pool = OriginalObjectPool.fromSnapshot(
      {
        ...before.snapshot.pool,
        nextGeneration: Math.max(before.snapshot.pool.nextGeneration, _self._p_birthGenerationFloor),
      },
      { maxSlots: LIMIT },
    )
    work = {
      draft: new WeakRef(draft),
      engine: new WeakRef(proof.engine),
      transactions: new WeakRef(proof.transactions),
      before,
      pool,
      rows: new Map(),
      nextIncarnation: Math.max(before.snapshot.nextIncarnation, _self._p_birthIncarnationFloor),
      phase: 'collecting',
    }
    _self._p_birthScopes.set(draft, work)
    _self._p_birthPending.add(work)
    const weakOwner = new WeakRef(_self),
      weakWork = new WeakRef(work),
      actual = () => {
        const s = weakOwner.deref(),
          w = weakWork.deref()
        check(s && w, 'expired birth Reference contributor')
        return { s, w }
      }
    try {
      contributeAuthorityAllocationDraft(proof.transactions, proof.engine, scope.manager, draft, {
        allocations: () => {
          const { s, w } = actual()
          s._p_assertBirthScope(w)
          return []
        },
        preflight: () => {
          const { s, w } = actual()
          s._p_assertBirthScope(w)
        },
        seal: registration => {
          const { s, w } = actual()
          check(w.phase === 'collecting', 'pending birth Reference already sealed')
          s._p_assertBirthScope(w)
          w.registration = registration
          w.phase = 'sealed'
          return {
            preflight() {
              const { s, w } = actual()
              s._p_assertBirthScope(w)
            },
            apply() {
              const { s, w } = actual()
              s._p_assertBirthScope(w)
              check(w.phase === 'sealed', 'birth Reference metadata apply is one-use')
              w.phase = 'applied'
            },
            rollback() {
              const { s, w } = actual()
              s._p_assertBirthScope(w)
              if (w.phase === 'applied') w.phase = 'sealed'
            },
          }
        },
        validateCurrent: () => {
          const { s, w } = actual()
          s._p_assertBirthScope(w)
        },
        discard: () => {
          const { s, w } = actual()
          s._p_discardBirthScope(w)
        },
        publish: () => {
          const { s, w } = actual()
          s._p_assertBirthScope(w)
          check(w.phase === 'applied' && s._p_state !== w.before, 'birth References must install before publication')
          w.phase = 'published'
          s._p_birthPending.delete(w)
          const d = w.draft.deref()
          if (d) s._p_birthScopes.delete(d)
        },
      })
    } catch (error) {
      _self._p_discardBirthScope(work)
      throw error
    }
  }
  check(
    work.phase === 'collecting' &&
      work.before === before &&
      work.engine.deref() === proof.engine &&
      work.transactions.deref() === proof.transactions,
    'foreign or sealed pending birth Reference draft',
  )
  _self._p_assertBirthScope(work)
  const prior = work.rows.get(id)
  if (prior) {
    check(
      prior.entity.deref() === proof.entity && prior.owner.deref() === owner && prior.kind === kind,
      'pending birth identity replaced',
    )
    return { work, row: prior }
  }
  check(
    positive(work.nextIncarnation) && work.nextIncarnation < Number.MAX_SAFE_INTEGER,
    'pending birth incarnation domain exhausted',
  )
  const originKey = createHash('sha256')
      .update(
        JSON.stringify([
          proof.member.declaration,
          proof.member.template.contentIdentity,
          proof.member.template.sourceSha256,
        ]),
      )
      .digest('hex'),
    memberKey = createHash('sha256')
      .update(JSON.stringify([kind + '-birth', originKey]))
      .digest('hex'),
    key = 'modern:' + memberKey,
    incarnation = work.nextIncarnation++,
    h = _self._p_allocate(work.pool)
  _self._p_birthGenerationFloor = Math.max(_self._p_birthGenerationFloor, work.pool.snapshot().nextGeneration)
  _self._p_birthIncarnationFloor = Math.max(_self._p_birthIncarnationFloor, work.nextIncarnation)
  const base = {
      key,
      memberKey,
      originKind: kind + '-birth',
      originKey,
      sourceRowKey: null,
      mapId: proof.member.declaration.mapId,
      type: kind === 'projectile' ? 'Projectile' : 'Scenery',
      typeId: kind === 'projectile' ? 4 : 3,
      prototypeId: kind === 'projectile' ? 5048 : 4048,
      active: true,
      incarnation,
      handle: h,
    },
    rawObjectId = modernId(before.snapshot.namespace, base),
    current = _self._p_initialCurrent(rawObjectId, null, proof.entity as unknown as AuthorityEntity),
    row: PendingBirthReferenceRow = {
      kind,
      owner: new WeakRef(owner),
      entity: new WeakRef(proof.entity),
      id,
      assertCurrent: proof.member.assertCurrent,
      row: Object.freeze({ ...base, ...current, rawObjectId }),
    }
  check(!before.entries.has(key), 'birth Reference identity already exists')
  work.rows.set(id, row)
  _self._p_assertBirthScope(work)
  return { work, row }
}

export function _m__p_pendingBirth(_self: AuthorityRuntimeReferences, kind: PendingBirthKind, token: PendingBirthReference, draft: ScriptTransactionDraft) {
  const binding = token && typeof token === 'object' ? _self._p_birthTokens.get(token) : undefined,
    work = binding?.scope.deref(),
    row = binding?.row.deref(),
    scope = _self._p_scope
  check(
    work &&
      row &&
      scope &&
      row.kind === kind &&
      work.phase === 'collecting' &&
      work.draft.deref() === draft &&
      work.rows.get(row.id) === row,
    'foreign or expired pending ' + kind + ' Reference',
  )
  const owner = row.owner.deref()
  check(owner, 'pending ' + kind + ' owner expired')
  // Kind and owner are private data minted together only after the matching
  // defining owner route authenticates its actual allocation. No duck typing.
  const proof =
    row.kind === 'blood'
      ? readAuthorityPendingBloodAllocation(owner as AuthorityBloodBirths, row.id, draft, scope.manager, scope.maps)
      : readAuthorityPendingProjectileAllocation(
          owner as AuthorityProjectileBirths,
          row.id,
          draft,
          scope.manager,
          scope.maps,
        )
  check(
    proof.entity === row.entity.deref() &&
      proof.engine === work.engine.deref() &&
      proof.transactions === work.transactions.deref(),
    'pending ' + kind + ' Reference owner tuple changed',
  )
  _self._p_assertBirthScope(work)
  return { work, row, proof }
}

export function _m__p_assertPendingBirthOwner(_self: AuthorityRuntimeReferences, 
  kind: PendingBirthKind,
  token: PendingBirthReference,
  draft: ScriptTransactionDraft,
  owner: AuthorityProjectileBirths | AuthorityBloodBirths,
  id: string,
): void {
  const { row } = _self._p_pendingBirth(kind, token, draft)
  check(
    row.owner.deref() === owner && row.id === id,
    'pending ' + kind + ' Reference belongs to another birth owner or object',
  )
}

export function _m__p_capturePendingBirthGoalNotification(_self: AuthorityRuntimeReferences, 
  kind: PendingBirthKind,
  token: PendingBirthReference,
  draft: ScriptTransactionDraft,
): OriginalNotificationWrites {
  const current = () => _self._p_pendingBirth(kind, token, draft),
    selected = current(),
    facts = () => {
      const p = current()
      check(p.row === selected.row, 'pending ' + kind + ' selection changed')
      return p
    },
    captured = captureOriginalNotificationWrites(selected.row.row.handle, {
      flags: () => {
        const p = facts()
        return p.proof.destroyed ? 1 : 0
      },
      objectId: () => {
        const p = facts()
        return Buffer.from(p.row.row.currentObjectId, 'hex')
      },
      isStatic: () => {
        const p = facts()
        return originalObjectIdStaticDomain(p.row.row.typeId) && !p.proof.dynamic
      },
      location: () => {
        const p = facts(),
          at = p.proof.member.declaration.location
        return { low: at[1], high: at[0] }
      },
      currentMap: () => {
        facts()
        const map = _self._p_map()
        check(map.mapId === selected.row.row.mapId, 'pending ' + kind + ' capture uses another active map')
        facts()
        return map.nativeMapId
      },
    })
  facts()
  return captured
}

export function _m__p_birthBuildScope(_self: AuthorityRuntimeReferences, 
  before: State | null,
  registration?: StagedEntityRegistration,
): PendingBirthReferenceScope | undefined {
  if (_self._p_birthPending.size === 0) return undefined
  check(_self._p_birthPending.size === 1 && before, 'pending birth Reference prefix is ambiguous')
  const work = [..._self._p_birthPending][0]!
  check(
    work.phase === 'sealed' && work.before === before && work.registration === registration,
    'finish the actual birth allocation coordinator before rebuilding References',
  )
  _self._p_assertBirthScope(work)
  return work
}

export function _m__p_live(_self: AuthorityRuntimeReferences): Scope {
  if (
    !_self._p_registrationInstallBindingsExecuting &&
    !_self._p_registrationFixedInstalledBindingExecuting &&
    !_self._p_registrationFixedRollbackBindingExecuting &&
    !_self._p_registrationFixedBindingExecuting &&
    !_self._p_registrationFixedCurrentBindingExecuting &&
    !_self._p_registrationFixedCurrentAllocationExecuting &&
    !_self._p_registrationFixedSelectedAllocationExecuting &&
    !_self._p_registrationFixedCurrentRevisionExecuting &&
    (_self._p_joinedPreparing ||
      _self._p_registrationPreparing ||
      joinedApply(joinedMapSize, _self._p_joinedUniverses, []) !== 0 ||
      joinedApply(joinedMapSize, _self._p_registrationUniverses, []) !== 0)
  )
    _self._p_assertJoinedNativeDispatch()
  const scope = _self._p_scope
  check(scope, 'disposed registry')
  check(
    scope.manager.gameEngine.options.headless === true &&
      scope.manager.systems.size === 0 &&
      scope.maps.size === scope.mapRows.length &&
      scope.mapRows.every(
        ([id, map]) =>
          (_self._p_joinedFrame ? _self._p_joinedMapValue(scope.maps, id) : scope.maps.get(id)) === map &&
          map.id === id &&
          map.entityManager === (scope.manager as unknown),
      ),
    'world map registry was superseded',
  )
  if (scope.sourceRows && (!scope.sourceHistory || _self._p_joinedFrame)) {
    if (
      _self._p_joinedFrame &&
      !_self._p_registrationInstallBindingsExecuting &&
      !_self._p_registrationFixedInstalledBindingExecuting &&
      !_self._p_registrationFixedRollbackBindingExecuting &&
      !_self._p_registrationFixedBindingExecuting &&
      !_self._p_registrationFixedCurrentBindingExecuting &&
      !_self._p_registrationFixedCurrentAllocationExecuting &&
      !_self._p_registrationFixedSelectedAllocationExecuting &&
      !_self._p_registrationFixedCurrentRevisionExecuting
    )
      reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () =>
        readOriginalRuntimeInitialRows(scope.sourceRows!, scope.manager),
      )
    else readOriginalRuntimeInitialRows(scope.sourceRows, scope.manager)
  }
  if (scope.sourceHistory) {
    const initialRows = scope.sourceRows
    check(initialRows, 'source history requires admitted initial rows')
    if (_self._p_joinedFrame) {
      check(initialRows.rows.length > 0, 'source history requires admitted initial rows')
      reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () =>
        readOriginalSourceHistoryTemporaryId(scope.sourceHistory!, scope.sourceRows!, scope.sourceRows!.rows[0]!.key),
      )
      reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () =>
        readOriginalSourceHistoryCache(scope.sourceHistory!, scope.sourceRows!, scope.manager),
      )
    } else {
      // The cache reader already checks the exact History, initial rows,
      // Manager and source proof. No TEMP_ID is consumed by this guard.
      readOriginalSourceHistoryCache(scope.sourceHistory, initialRows, scope.manager)
      check(initialRows.rows.length > 0, 'source history requires admitted initial rows')
    }
  }
  return scope
}

export function _m__p_members(_self: AuthorityRuntimeReferences, 
  universe: AuthorityReferenceUniverse,
  registry: ReadonlyMap<string, Entity>,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
): readonly AuthorityReferenceUniverseMember[] {
  supplierReview = _self._p_joinedFrame?.review ?? supplierReview
  const scope = _self._p_live(),
    context = _self._p_registrationNativeMapContext
  if (
    context &&
    context.nativeMapProtocol &&
    joinedManagerProxyMatches(joinedIsProxy) &&
    context.frame === _self._p_joinedFrame &&
    !context.frame.failed() &&
    _self._p_joinedSupplierDepth === 0 &&
    !_self._p_registrationFixedUniverseRead &&
    !_self._p_registrationFixedBindingExecuting &&
    !_self._p_registrationFixedCurrentBindingExecuting &&
    scope.sourceRows &&
    !scope.sourceHistory &&
    isOriginalRuntimeInitialRowsMetadataCallbackFree(scope.sourceRows, scope.manager) &&
    joinedFixedIteratorDispatch()
  )
    return _self._p_reviewFixedUniverse(universe, registry, scope)
  return _self._p_membersBody(universe, registry, scope, supplierReview, false)
}

export function _m__p_membersBody(_self: AuthorityRuntimeReferences, 
  universe: AuthorityReferenceUniverse,
  registry: ReadonlyMap<string, Entity>,
  scope: Scope,
  supplierReview: AuthorityRuntimeReferenceCaptureSupplierReview | undefined,
  native: boolean,
): readonly AuthorityReferenceUniverseMember[] {
  const members = supplierReview
    ? native
      ? readAuthorityReferenceUniverseNative(universe, scope.manager, registry, supplierReview)
      : readAuthorityReferenceUniverse(universe, scope.manager, registry, supplierReview)
    : readAuthorityReferenceUniverse(universe, scope.manager, registry)
  check(members.length <= LIMIT && members.length === registry.size, 'complete bounded roster required')
  const keys = new Set<string>(),
    entities = new Set<Entity>()
  for (const member of members) {
    text(member.key)
    text(member.lineage.key)
    check(
      !keys.has(member.key) &&
        !entities.has(member.entity) &&
        typeof member.active === 'boolean' &&
        typeof member.assertCurrent === 'function',
      'ambiguous roster member',
    )
    keys.add(member.key)
    entities.add(member.entity)
    check(
      (_self._p_joinedFrame ? _self._p_joinedMapValue(registry, member.entity.id) : registry.get(member.entity.id)) ===
        member.entity &&
        (member.lineage.kind === 'initial-source' || MODERN.includes(member.lineage.kind)),
      'unreviewed lineage kind',
    )
    if (member.lineage.kind === 'initial-source') {
      check(scope.sourceRows && member.lineage.sourceRowKey, 'source member requires minted initial rows')
      if (
        native &&
        supplierReview &&
        isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(
          member,
          universe,
          scope.manager,
          registry,
          supplierReview,
        ) &&
        isOriginalRuntimeInitialRowMetadataCallbackFree(
          scope.sourceRows,
          member.lineage.sourceRowKey,
          member.entity as unknown as AuthorityEntity,
          scope.manager,
        )
      )
        reviewOriginalRuntimeInitialRow(
          scope.sourceRows,
          member.lineage.sourceRowKey,
          member.entity as unknown as AuthorityEntity,
        )
      else if (supplierReview)
        reviewAuthorityReferenceSupplier(supplierReview, () =>
          reviewOriginalRuntimeInitialRow(
            scope.sourceRows!,
            member.lineage.sourceRowKey!,
            member.entity as unknown as AuthorityEntity,
          ),
        )
      else
        reviewOriginalRuntimeInitialRow(
          scope.sourceRows,
          member.lineage.sourceRowKey,
          member.entity as unknown as AuthorityEntity,
        )
      check(member.active, 'initial source cannot become an invented inactive birth')
    } else check(member.lineage.sourceRowKey === undefined, 'modern lineage may not claim original bytes')
  }
  return members
}

export function _m__p_joinedMapValue<K, V>(_self: AuthorityRuntimeReferences, map: ReadonlyMap<K, V>, key: K): V | undefined {
  const context = _self._p_registrationNativeMapContext
  if (
    _self._p_registrationInstallBindingsExecuting ||
    _self._p_registrationFixedInstalledBindingExecuting ||
    _self._p_registrationFixedRollbackBindingExecuting ||
    _self._p_registrationFixedBindingExecuting ||
    _self._p_registrationFixedCurrentBindingExecuting ||
    _self._p_registrationFixedCurrentAllocationExecuting ||
    _self._p_registrationFixedSelectedAllocationExecuting ||
    _self._p_registrationFixedCurrentRevisionExecuting
  ) {
    const executing =
      _self._p_registrationInstallBindingsExecuting ??
      _self._p_registrationFixedInstalledBindingExecuting ??
      _self._p_registrationFixedRollbackBindingExecuting ??
      _self._p_registrationFixedCurrentRevisionExecuting ??
      _self._p_registrationFixedSelectedAllocationExecuting ??
      _self._p_registrationFixedCurrentAllocationExecuting ??
      _self._p_registrationFixedCurrentBindingExecuting ??
      _self._p_registrationFixedBindingExecuting!
    joinedCheck(
      executing.context === context && joinedRegistryBrand(map) && !joinedIsProxy(map) && joinedRegistryDispatch(map),
      'fixed binding run native Map path changed',
    )
    return registryMapGet(map, key) as V | undefined
  }
  if (!context || _self._p_joinedSupplierDepth !== 0)
    return _self._p_joinedFrame
      ? callAuthorityReferenceSupplier<V | undefined>(_self._p_joinedFrame.review, map, 'get', [key])
      : map.get(key)
  const frame = context.frame
  try {
    if (frame.failed()) throw frame.fault()
    // Unknown DATA providers retain the ordinary full supplier path. A
    // descriptor lookup cannot dispatch an accessor or Proxy to select this
    // native operation. All caller operand evaluation has already finished.
    if (!joinedRegistryBrand(map) || joinedIsProxy(map) || !joinedRegistryDispatch(map))
      return callAuthorityReferenceSupplier<V | undefined>(frame.review, map, 'get', [key])
    joinedCheck(!_self._p_registrationNativeMapRead, 'native registration Map read is nonreentrant')
    const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
      nonce = joinedFreeze({}),
      read: RegistrationNativeMapRead = {
        kind: 'map',
        request,
        nonce,
        context,
        map: map as ReadonlyMap<unknown, unknown>,
        key,
        executed: false,
        duplicate: false,
        value: undefined,
      }
    _self._p_registrationNativeMapRead = read
    try {
      joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
      let failed = false,
        fault: unknown,
        fallbackCalled = false
      try {
        // A generic reviewer ignores the request and runs this fixed fallback
        // under its existing full pre/post checks. Only the defining World
        // recognizes a genuine request and invokes the same fixed primitive.
        joinedApply(context.review, undefined, [
          () => {
            fallbackCalled = true
            return performAuthorityRuntimeReferenceRegistrationNativeMapInvocation(request) as V | undefined
          },
          request,
        ])
        if (frame.failed()) throw frame.fault()
        joinedCheck(read.executed && !read.duplicate, 'native registration Map operation must execute exactly once')
        if (joinedIsPromise(read.value)) {
          discardJoinedPromise(read.value)
          joinedCheck(false, 'joined supplier requires a synchronous result')
        }
        if (!fallbackCalled) context.nativeMapProtocol = true
      } catch (error) {
        failed = true
        fault = error
        frame.latch(error)
      }
      try {
        _self._p_assertJoinedNativeDispatch()
      } catch (error) {
        frame.latch(error)
        if (failed) fault = joinedFaults(fault, error)
        else {
          failed = true
          fault = error
        }
      }
      if (failed) throw fault
      return read.value as V | undefined
    } finally {
      read.map = null
      read.key = undefined
      read.value = undefined
      _self._p_registrationNativeMapRead = null
      joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
    }
  } catch (error) {
    frame.latch(error)
    throw error
  }
}

export function _m__p_registrationNativeMapInvocation(_self: AuthorityRuntimeReferences, 
  request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
  nonce: object,
):
  | RegistrationNativeMapRead
  | RegistrationLightSeedPopulationRead
  | RegistrationInstallBindingsRun
  | RegistrationFixedInstalledBindingRun
  | RegistrationFixedRollbackBindingRun
  | RegistrationFixedBindingRun
  | RegistrationFixedCurrentBinding
  | RegistrationFixedCurrentAllocation
  | RegistrationFixedSelectedAllocation
  | RegistrationFixedCurrentRevision
  | RegistrationFixedUniverseRead {
  const read =
      _self._p_registrationNativeMapRead?.request === request
        ? _self._p_registrationNativeMapRead
        : _self._p_lightSeedPopulationRead?.request === request
          ? _self._p_lightSeedPopulationRead
          : _self._p_registrationInstallBindingsRun?.request === request
            ? _self._p_registrationInstallBindingsRun
            : _self._p_registrationFixedInstalledBindingRun?.request === request
              ? _self._p_registrationFixedInstalledBindingRun
              : _self._p_registrationFixedRollbackBindingRun?.request === request
                ? _self._p_registrationFixedRollbackBindingRun
                : _self._p_registrationFixedBindingRun?.request === request
                  ? _self._p_registrationFixedBindingRun
                  : _self._p_registrationFixedCurrentBinding?.request === request
                    ? _self._p_registrationFixedCurrentBinding
                    : _self._p_registrationFixedCurrentAllocation?.request === request
                      ? _self._p_registrationFixedCurrentAllocation
                      : _self._p_registrationFixedSelectedAllocation?.request === request
                        ? _self._p_registrationFixedSelectedAllocation
                        : _self._p_registrationFixedCurrentRevision?.request === request
                          ? _self._p_registrationFixedCurrentRevision
                          : _self._p_registrationFixedUniverseRead,
    context = _self._p_registrationNativeMapContext,
    frame = _self._p_joinedFrame
  try {
    joinedCheck(
      read &&
        context &&
        read.context === context &&
        read.request === request &&
        read.nonce === nonce &&
        frame === context.frame &&
        _self._p_joinedSupplierDepth === 0 &&
        !_self._p_joinedPreparing,
      'native Map request is foreign, expired or outside its actual registration frame',
    )
    if (frame.failed()) throw frame.fault()
    joinedCheck(
      read.kind === 'map' || read.kind === 'fixed-current-revision' || joinedManagerProxyMatches(joinedIsProxy),
      'native registration cached Proxy classifier is unsupported',
    )
    joinedCheck(
      !read.executed &&
        !read.duplicate &&
        (read.kind === 'map'
          ? read.map
          : read.kind === 'light-seed-population-run'
            ? read.operation && read.scope && read.state && read.candidate
            : read.kind === 'fixed-install-bindings-run'
              ? read.candidate &&
                read.scope &&
                read.state &&
                read.after &&
                read.registry &&
                read.universe &&
                read.entries &&
                read.pair &&
                read.iterator &&
                read.next
              : read.kind === 'fixed-binding-run' ||
                  read.kind === 'fixed-rollback-binding-run' ||
                  read.kind === 'fixed-installed-binding-run'
                ? read.entry && read.candidate && read.scope && read.iterator && read.next
                : read.kind === 'fixed-current-binding'
                  ? read.state && read.binding && read.scope
                  : read.kind === 'fixed-current-allocation'
                    ? read.state && read.binding && read.entry && read.scope && read.pool && read.input
                    : read.kind === 'fixed-selected-allocation'
                      ? read.token &&
                        read.candidate &&
                        read.before &&
                        read.after &&
                        read.state &&
                        read.binding &&
                        read.entry &&
                        read.scope &&
                        read.actor &&
                        read.registration &&
                        read.registry &&
                        read.universe &&
                        read.lease
                      : read.kind === 'fixed-current-revision'
                        ? read.state && read.scope && read.registry && read.tokens
                        : read.universe && read.registry && read.scope),
      'native Map request was already consumed',
    )
    if (
      read.kind === 'fixed-install-bindings-run' ||
      read.kind === 'fixed-binding-run' ||
      read.kind === 'fixed-rollback-binding-run' ||
      read.kind === 'fixed-installed-binding-run'
    )
      joinedCheck(
        joinedFixedIteratorDispatch(read.iterator!, read.next!),
        'fixed binding run iterator dispatch changed',
      )
    if (
      read.kind === 'fixed-current-binding' ||
      read.kind === 'fixed-current-allocation' ||
      read.kind === 'fixed-selected-allocation' ||
      read.kind === 'fixed-current-revision' ||
      read.kind === 'fixed-universe-read'
    )
      joinedCheck(joinedFixedIteratorDispatch(), 'fixed registration iterator dispatch changed')
    _self._p_assertJoinedNativeDispatch()
    if (context.kind === 'preparing') {
      joinedCheck(
        _self._p_registrationPreparing &&
          frame.token === context.nonce &&
          _self._p_state === context.before &&
          _self._p_epoch === context.epoch &&
          _self._p_spatialGeneration === context.spatialGeneration &&
          _self._p_captureScopeManager === context.manager &&
          context.before.registry === context.beforeRegistry,
        'native Map preparation invocation changed',
      )
      joinedCheck(
        joinedValue(context.manager, 'entities') === context.beforeRegistry &&
          readManagerNativeRegistrationPhase(context.manager, context.registration, context.registry) === 'prepared',
        'native Map preparation lost its actual Manager prefix',
      )
    } else {
      joinedCheck(
        !_self._p_registrationPreparing &&
          joinedApply(joinedMapGet, _self._p_registrationUniverses, [frame.token]) === context.work &&
          _self._p_registrationWork(context.prepared) === context.work &&
          joinedApply(joinedDeref, context.work.registration, []) === context.registration &&
          joinedApply(joinedDeref, context.work.registry, []) === context.registry,
        'native Map request lost its actual prepared receipt',
      )
      _self._p_assertRegistrationUniverseState(context.prepared, context.registration)
    }
    return read
  } catch (error) {
    frame?.latch(error)
    throw error
  }
}

export function _m_readRegistrationNativeMapInvocation(_self: AuthorityRuntimeReferences, 
  request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
  nonce: object,
): AuthorityRuntimeReferenceRegistrationNativeMapInvocation {
  const read = _self._p_registrationNativeMapInvocation(request, nonce),
    context = read.context
  return joinedFreeze({
    kind: read.kind,
    owner: _self,
    registration: context.registration,
    registry: context.registry,
    review: context.review,
    preparing: context.kind === 'preparing',
    prepared: context.kind === 'prepared' ? context.prepared : null,
  })
}

export function _m_performRegistrationNativeMapInvocation(_self: AuthorityRuntimeReferences, 
  request: AuthorityRuntimeReferenceRegistrationNativeMapRequest,
  nonce: object,
): unknown {
  const frame = _self._p_joinedFrame
  try {
    const read = _self._p_registrationNativeMapInvocation(request, nonce)
    if (read.kind === 'light-seed-population-run') return _self._p_performLightSeedPopulation(read, true)
    if (read.kind === 'fixed-install-bindings-run') return _self._p_performInstallBindingsRun(read, true)
    if (read.kind === 'fixed-installed-binding-run') return _self._p_performFixedInstalledBindingRun(read, true)
    if (read.kind === 'fixed-rollback-binding-run') return _self._p_performFixedRollbackBindingRun(read, true)
    if (read.kind === 'fixed-binding-run') return _self._p_performFixedBindingRun(read, true)
    if (read.kind === 'fixed-current-binding') return _self._p_performFixedCurrentBinding(read, true)
    if (read.kind === 'fixed-current-allocation') return _self._p_performFixedCurrentAllocation(read, true)
    if (read.kind === 'fixed-selected-allocation') return _self._p_performFixedSelectedAllocation(read, true)
    if (read.kind === 'fixed-current-revision') return _self._p_performFixedCurrentRevision(read, true)
    if (read.kind === 'fixed-universe-read') return _self._p_performFixedUniverseRead(read, true)
    // Recheck after any observer code; a prior read of the invocation is
    // never an approval to perform it later. This corridor has no callback.
    joinedCheck(
      read.map && joinedRegistryBrand(read.map) && !joinedIsProxy(read.map) && joinedRegistryDispatch(read.map),
      'native Map request receiver or DATA dispatch changed',
    )
    read.executed = true
    read.value = registryMapGet(read.map, read.key)
    return read.value
  } catch (error) {
    const read =
      _self._p_registrationNativeMapRead?.request === request
        ? _self._p_registrationNativeMapRead
        : _self._p_lightSeedPopulationRead?.request === request
          ? _self._p_lightSeedPopulationRead
          : _self._p_registrationInstallBindingsRun?.request === request
            ? _self._p_registrationInstallBindingsRun
            : _self._p_registrationFixedInstalledBindingRun?.request === request
              ? _self._p_registrationFixedInstalledBindingRun
              : _self._p_registrationFixedRollbackBindingRun?.request === request
                ? _self._p_registrationFixedRollbackBindingRun
                : _self._p_registrationFixedBindingRun?.request === request
                  ? _self._p_registrationFixedBindingRun
                  : _self._p_registrationFixedCurrentBinding?.request === request
                    ? _self._p_registrationFixedCurrentBinding
                    : _self._p_registrationFixedCurrentAllocation?.request === request
                      ? _self._p_registrationFixedCurrentAllocation
                      : _self._p_registrationFixedSelectedAllocation?.request === request
                        ? _self._p_registrationFixedSelectedAllocation
                        : _self._p_registrationFixedCurrentRevision?.request === request
                          ? _self._p_registrationFixedCurrentRevision
                          : _self._p_registrationFixedUniverseRead
    if (read?.request === request && read.executed) read.duplicate = true
    frame?.latch(error)
    throw error
  }
}

export function _m__p_joinedBindingData(_self: AuthorityRuntimeReferences, member: AuthorityReferenceUniverseMember): AuthorityRawPlanningData {
  const raw = createAuthorityRawPlanningData()
  try {
    const entity = joinedValue(member, 'entity') as Entity,
      old = joinedApply(joinedMapGet, _self._p_state!.actors, [entity]) as Entry | undefined
    joinedCheck(
      old?.binding || _self._p_registrationPreparing,
      'joined binding requires its actual existing allocation or allocating registration',
    )
    for (const key of ['manager', 'map', 'id', 'sourcePath', 'base', 'components'])
      readAuthorityRawPlanningField(raw, entity, key)
    const base = readAuthorityRawPlanningField(raw, entity, 'base')
    for (const key of ['type', 'prototype', '_prototype']) readAuthorityRawPlanningField(raw, base, key)
    readAuthorityRawPlanningArray(raw, readAuthorityRawPlanningField(raw, entity, 'components'))
    if (old?.binding) {
      for (let i = 0; i < old.binding.parts.length; i++) {
        const part = readAuthorityRawPlanningField(raw, entity, old.binding.parts[i]!.name)
        if (part && typeof part === 'object') readAuthorityRawPlanningField(raw, part, '_prototype')
      }
    } else {
      // The construction dispatch is pinned above. Read all constructor
      // operands as DATA before the first new allocation provider runs.
      const list = joinedValue(entity, 'components') as readonly (string | Function)[]
      for (let i = 0; i < list.length; i++) {
        const token = joinedValue(list, '' + i)
        joinedCheck(
          typeof token === 'string' || (typeof token === 'function' && !joinedIsProxy(token)),
          'native component constructor DATA required',
        )
        if (typeof token === 'function') {
          joinedDataLookup(token, 'componentName')
          joinedDataLookup(token, 'name')
        }
        const name = Entity.componentToName(token as Parameters<typeof Entity.componentToName>[0]),
          part = readAuthorityRawPlanningField(raw, entity, name)
        if (part && typeof part === 'object') readAuthorityRawPlanningField(raw, part, '_prototype')
      }
    }
    return raw
  } catch (error) {
    disposeAuthorityRawPlanningData(raw)
    throw error
  }
}

export function _m__p_binding(_self: AuthorityRuntimeReferences, 
  member: AuthorityReferenceUniverseMember,
  registry: ReadonlyMap<string, Entity>,
  registration?: StagedEntityRegistration,
): Binding {
  if (!_self._p_joinedFrame) return _self._p_bindingBody(member, registry, registration)
  check(!_self._p_joinedBindingRaw, 'joined binding metadata is nonreentrant')
  const raw = _self._p_joinedBindingData(member)
  _self._p_joinedBindingRaw = raw
  let result: Binding | undefined,
    failed = false,
    fault: unknown
  try {
    result = _self._p_bindingBody(member, registry, registration)
    const entity = result.entity,
      manager = _self._p_scope!.manager
    if (
      _self._p_registrationPreparing ||
      joinedApply(joinedMapGet, _self._p_registrationUniverses, [_self._p_joinedFrame.token])
    ) {
      // A staged allocation deliberately has no current-registry lease. Its
      // genuine Manager allocation token and exact candidate membership are
      // independent of when physical registration installs the new Map.
      if (!result.lease) {
        joinedCheck(registration, 'staged Reference binding requires its actual registration')
        assertManagerNativeRegistrationEntity(manager, registration, registry, entity)
      }
      const stamp = reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () =>
        captureManagerSpatialAllocation(manager, entity),
      )
      try {
        assertManagerSpatialAllocation(manager, stamp, entity)
        joinedCheck(registryMapGet(registry, result.id) === entity, 'registered candidate membership changed')
      } finally {
        disposeManagerSpatialAllocation(manager, stamp)
      }
      if (result.lease)
        joinedCheck(
          callAuthorityReferenceSupplier<boolean>(_self._p_joinedFrame.review, result.lease, 'isCurrent', []),
          'existing registered lease expired',
        )
    } else {
      check(result.lease, 'unchanged joined allocation requires its genuine current lease')
      const stamp = reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () =>
        captureManagerPlanningAllocationFromLease(manager, entity, registry, result!.lease!),
      )
      try {
        assertManagerPlanningAllocation(manager, stamp, entity, registry)
      } finally {
        disposeManagerPlanningAllocation(manager, stamp)
      }
    }
  } catch (error) {
    failed = true
    fault = error
  }
  try {
    assertAuthorityRawPlanningData(raw)
  } catch (error) {
    if (failed) throw joinedFaults(fault, error)
    throw error
  } finally {
    _self._p_joinedBindingRaw = null
    disposeAuthorityRawPlanningData(raw)
  }
  if (failed) throw fault
  return result!
}

export function _m__p_bindingBody(_self: AuthorityRuntimeReferences, 
  member: AuthorityReferenceUniverseMember,
  registry: ReadonlyMap<string, Entity>,
  registration?: StagedEntityRegistration,
): Binding {
  const scope = _self._p_live(),
    entity = member.entity,
    base = entity.base,
    typeId = nativeType(base?.type)
  if (_self._p_joinedFrame) {
    const components = joinedValue(entity, 'components')
    check(
      joinedArray(components) &&
        !joinedIsProxy(components) &&
        joinedProto(components) === Array.prototype &&
        joinedDataLookup(components, 'map') === Array.prototype.map &&
        joinedDataLookup(components, Symbol.iterator) === Array.prototype[Symbol.iterator],
      'joined component dispatch must remain native DATA',
    )
    for (let i = 0; i < components.length; i++) {
      const token = joinedValue(components, '' + i)
      check(
        typeof token === 'string' || (typeof token === 'function' && !joinedIsProxy(token)),
        'joined component token must be native constructor DATA',
      )
      if (typeof token === 'function') {
        joinedDataLookup(token, 'componentName')
        joinedDataLookup(token, 'name')
      }
    }
  }
  check(
    entity instanceof Entity &&
      entity.manager === scope.manager &&
      (_self._p_joinedFrame ? _self._p_joinedMapValue(registry, entity.id) : registry.get(entity.id)) === entity &&
      typeId >= 0 &&
      positive(base.prototype),
    'real native-type allocation required',
  )
  const prototype = _self._p_joinedFrame
    ? _self._p_joinedMapValue(scope.manager.prototypes, String(base.prototype))
    : scope.manager.prototypes.get(String(base.prototype))
  check(prototype, 'canonical prototype required')
  const staged = registration?.entities.includes(entity) === true
  return {
    entity,
    member,
    base,
    basePrototype: Reflect.get(base, '_prototype'),
    prototype,
    type: base.type,
    prototypeId: base.prototype,
    components: entity.components,
    tokens: [...entity.components],
    parts: entity.components.map(token => {
      const name = Entity.componentToName(token),
        value: unknown = Reflect.get(entity, name)
      return {
        name,
        value,
        prototype: value && typeof value === 'object' ? Reflect.get(value, '_prototype') : undefined,
      }
    }),
    id: entity.id,
    sourcePath: entity.sourcePath,
    lease: staged
      ? null
      : _self._p_joinedFrame
        ? callAuthorityReferenceSupplier<EntityAllocationLease>(
            _self._p_joinedFrame.review,
            scope.manager,
            'captureEntityAllocation',
            [entity],
          )
        : scope.manager.captureEntityAllocation(entity),
    structure: staged ? null : getFixedAllocationStructure(scope.manager, entity),
  }
}

export function _m__p_checkBinding(_self: AuthorityRuntimeReferences, 
  binding: Binding,
  review: boolean,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  retainedRegistry?: ReadonlyMap<string, Entity>,
): void {
  if (review && _self._p_registrationInstallBindingsExecuting) {
    joinedCheck(_self._p_registrationInstallBindingsExecuting.binding === binding, 'install bindings row changed')
    _self._p_checkBindingBody(binding, true, supplierReview)
    return
  }
  if (review && _self._p_registrationFixedInstalledBindingExecuting) {
    joinedCheck(
      _self._p_registrationFixedInstalledBindingExecuting.binding === binding,
      'fixed installed binding changed',
    )
    _self._p_checkBindingBody(binding, true, supplierReview)
    return
  }
  if (_self._p_registrationFixedSelectedAllocationExecuting) {
    joinedCheck(
      _self._p_registrationFixedSelectedAllocationExecuting.binding === binding,
      'fixed selected binding changed',
    )
    _self._p_checkBindingBody(binding, review, supplierReview)
    return
  }
  if (review && _self._p_registrationFixedCurrentAllocationExecuting) {
    _self._p_checkBindingBody(binding, true, supplierReview)
    return
  }
  if (review && _self._p_fixedCurrentBindingEligible(binding)) return _self._p_reviewFixedCurrentBinding(binding)
  _self._p_checkBindingBody(binding, review, supplierReview, retainedRegistry)
}

export function _m__p_checkBindingBody(_self: AuthorityRuntimeReferences, 
  binding: Binding,
  review: boolean,
  supplierReview?: AuthorityRuntimeReferenceCaptureSupplierReview,
  retainedRegistry?: ReadonlyMap<string, Entity>,
): void {
  supplierReview = _self._p_joinedFrame?.review ?? supplierReview
  const scope = _self._p_live(),
    e = binding.entity
  if (binding.structure) assertFixedAllocationStructureIdentity(binding.structure, scope.manager, e)
  else
    check(
      e.manager === scope.manager &&
        e.id === binding.id &&
        e.sourcePath === binding.sourcePath &&
        e.base === binding.base &&
        e.base.type === binding.type &&
        e.base.prototype === binding.prototypeId &&
        Reflect.get(e.base, '_prototype') === binding.basePrototype &&
        (_self._p_joinedFrame
          ? _self._p_joinedMapValue(scope.manager.prototypes, String(e.base.prototype))
          : scope.manager.prototypes.get(String(e.base.prototype))) === binding.prototype &&
        e.components === binding.components &&
        e.components.length === binding.tokens.length &&
        e.components.every((token, index) => token === binding.tokens[index]) &&
        binding.parts.every(part => {
          const value: unknown = Reflect.get(e, part.name)
          return (
            value === part.value &&
            (!value || typeof value !== 'object' || Reflect.get(value, '_prototype') === part.prototype)
          )
        }),
      'allocation or component identity was superseded',
    )
  if (binding.lease && !binding.structure)
    check(
      supplierReview
        ? callAuthorityReferenceSupplier<boolean>(supplierReview, binding.lease, 'isCurrent', [])
        : binding.lease.isCurrent(),
      'allocation lease expired',
    )
  if (review) {
    const epoch = _self._p_epoch
    if (supplierReview) {
      check(!captureIsProxy(binding), 'reference capture binding must retain DATA identity')
      const member = captureOwnDescriptor(binding, 'member')
      check(member && captureHasOwn(member, 'value'), 'reference capture member must be own DATA')
      const executing =
        _self._p_registrationInstallBindingsExecuting ??
        _self._p_registrationFixedInstalledBindingExecuting ??
        _self._p_registrationFixedSelectedAllocationExecuting ??
        _self._p_registrationFixedCurrentBindingExecuting ??
        _self._p_registrationFixedCurrentAllocationExecuting
      if (executing) {
        const state = executing.state
        joinedCheck(
          state &&
            executing.binding === binding &&
            state === _self._p_state &&
            executing.context.frame.review === supplierReview,
          'fixed current member invocation changed',
        )
        if (executing.kind === 'fixed-selected-allocation' || executing.kind === 'fixed-install-bindings-run') {
          joinedCheck(
            executing.candidate &&
              executing.universe === executing.candidate.universe &&
              executing.registry === executing.candidate.registry,
            'fixed selected member candidate changed',
          )
          reviewAuthorityReferenceUniverseInitialMemberNative(
            member.value as AuthorityReferenceUniverseMember,
            executing.universe!,
            scope.manager,
            executing.registry!,
            supplierReview,
          )
        } else
          reviewAuthorityReferenceUniverseInitialMemberNative(
            member.value as AuthorityReferenceUniverseMember,
            state.universe,
            scope.manager,
            state.registry,
            supplierReview,
          )
      } else callAuthorityReferenceSupplier<void>(supplierReview, member.value, 'assertCurrent', [supplierReview])
    } else if (retainedRegistry) binding.member.assertCurrent(undefined, retainedRegistry)
    else binding.member.assertCurrent()
    check(
      epoch === _self._p_epoch &&
        e.map &&
        (_self._p_joinedFrame ? _self._p_joinedMapValue(scope.maps, e.map.id!) : scope.maps.get(e.map.id!)) === e.map,
      'reentrant lineage mutation or foreign current map',
    )
  }
}

export function _m__p_fixedCurrentBindingEligible(_self: AuthorityRuntimeReferences, binding: Binding, requireProtocol = true): boolean {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return false
  const context = _self._p_registrationNativeMapContext,
    frame = _self._p_joinedFrame,
    scope = _self._p_scope,
    state = _self._p_state
  try {
    if (
      !context ||
      context.kind !== 'prepared' ||
      (requireProtocol && !context.nativeMapProtocol) ||
      !frame ||
      frame !== context.frame ||
      frame.failed() ||
      _self._p_joinedSupplierDepth !== 0 ||
      _self._p_registrationPreparing ||
      _self._p_joinedPreparing ||
      _self._p_registrationFixedBindingExecuting ||
      _self._p_registrationFixedCurrentBindingExecuting ||
      _self._p_registrationFixedCurrentAllocationExecuting ||
      _self._p_registrationFixedSelectedAllocationExecuting ||
      !scope ||
      !state
    )
      return false
    // The native guard itself traverses actual pairs; inspect that dispatch
    // before entering it, then authenticate the real prepared operation.
    if (!joinedFixedIteratorDispatch()) return false
    _self._p_assertJoinedNativeDispatch()
    if (
      _self._p_registrationWork(context.prepared) !== context.work ||
      joinedApply(joinedMapGet, _self._p_registrationUniverses, [frame.token]) !== context.work
    )
      return false
    _self._p_assertRegistrationUniverseState(context.prepared, context.registration)
    const manager = joinedValue(scope, 'manager') as Manager,
      registry = joinedValue(state, 'registry') as ReadonlyMap<string, Entity>,
      universe = joinedValue(state, 'universe') as AuthorityReferenceUniverse,
      history = joinedValue(scope, 'sourceHistory'),
      sourceRows = joinedValue(scope, 'sourceRows'),
      actors = joinedValue(state, 'actors'),
      entity = joinedValue(binding, 'entity') as Entity,
      structure = joinedValue(binding, 'structure') as AuthorityFixedAllocationStructure | null,
      member = joinedValue(binding, 'member') as AuthorityReferenceUniverseMember
    if (
      manager !== context.manager ||
      history ||
      joinedValue(manager, 'entities') !== registry ||
      !joinedIsMap(actors) ||
      joinedIsProxy(actors) ||
      !structure
    )
      return false
    const entry = joinedApply(joinedMapGet, actors, [entity]) as Entry | undefined
    if (
      !entry ||
      joinedValue(entry, 'binding') !== binding ||
      joinedValue(member, 'entity') !== entity ||
      joinedValue(member, 'key') !== joinedValue(joinedValue(entry, 'row'), 'memberKey')
    )
      return false
    if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return false
    const mapRows = joinedValue(scope, 'mapRows'),
      rows = callbackFreeMetadataArray(mapRows)
    if (rows === null) return false
    for (let i = 0; i < rows; i++) {
      const pair = joinedValue(mapRows, '' + i)
      if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
        return false
    }
    return (
      isFixedAllocationStructureIdentityCallbackFree(structure, manager, entity) &&
      isAuthorityReferenceUniverseInitialMemberMetadataCallbackFree(member, universe, manager, registry, frame.review)
    )
  } catch {
    return false
  }
}

export function _m__p_currentAllocationProjectionData(_self: AuthorityRuntimeReferences, entry: Entry, binding: Binding): boolean {
  const table = _self._p_allocationRowProjections
  if (
    joinedIsProxy(table) ||
    joinedDataLookup(table, 'get') !== joinedWeakGet ||
    joinedDataLookup(table, 'set') !== joinedWeakSet
  )
    return false
  const previous = joinedApply(joinedWeakGet, table, [entry]) as unknown,
    row = joinedValue(entry, 'row'),
    current = joinedValue(entry, 'current'),
    image = joinedCurrentSpreadImage(row, current)
  if (!image) return false
  if (previous !== undefined && previous !== null) {
    const savedRow = joinedValue(previous, 'row'),
      savedCurrent = joinedValue(previous, 'current')
    if (savedRow === row && savedCurrent === current) {
      const value = joinedValue(previous, 'value'),
        keys = value && typeof value === 'object' && !joinedIsProxy(value) ? joinedKeys(value) : null
      if (
        !keys ||
        keys.length !== 2 ||
        keys[0] !== 'row' ||
        keys[1] !== 'actor' ||
        joinedValue(value, 'actor') !== joinedValue(binding, 'entity')
      )
        return false
      const actual = joinedValue(value, 'row')
      if (!actual || typeof actual !== 'object' || joinedIsProxy(actual)) return false
      const expectedKeys = joinedKeys(image),
        actualKeys = joinedKeys(actual)
      if (actualKeys.length !== expectedKeys.length) return false
      for (let i = 0; i < expectedKeys.length; i++) {
        const key = expectedKeys[i]!,
          field = joinedOwn(actual, key),
          wanted = joinedOwn(image, key)!
        if (
          actualKeys[i] !== key ||
          !field ||
          !joinedHasOwn(field, 'value') ||
          !joinedSameValue(field.value, wanted.value)
        )
          return false
      }
    }
  }
  return true
}

export function _m__p_fixedCurrentRevisionSelection(_self: AuthorityRuntimeReferences): CurrentRevisionSelection | null {
  try {
    const context = _self._p_registrationNativeMapContext,
      frame = _self._p_joinedFrame,
      scope = _self._p_scope,
      state = _self._p_state
    if (
      !context ||
      context.kind !== 'prepared' ||
      !frame ||
      frame !== context.frame ||
      frame.failed() ||
      !scope ||
      !state ||
      _self._p_joinedSupplierDepth !== 0 ||
      _self._p_registrationPreparing ||
      _self._p_joinedPreparing ||
      _self._p_registrationFixedBindingExecuting ||
      _self._p_registrationFixedCurrentBindingExecuting ||
      _self._p_registrationFixedCurrentAllocationExecuting ||
      _self._p_registrationFixedSelectedAllocationExecuting ||
      _self._p_registrationFixedCurrentRevisionExecuting
    )
      return null
    if (!joinedFixedIteratorDispatch()) return null
    _self._p_assertJoinedNativeDispatch()
    if (
      _self._p_registrationWork(context.prepared) !== context.work ||
      joinedApply(joinedMapGet, _self._p_registrationUniverses, [frame.token]) !== context.work
    )
      return null
    // The actual owner keeps prepared/applied/published/rollback-complete
    // policy. Revision reads grant no Candidate or lifecycle adoption.
    _self._p_assertRegistrationUniverseState(context.prepared, context.registration)
    const manager = joinedValue(scope, 'manager') as Manager,
      registry = joinedValue(state, 'registry') as ReadonlyMap<string, Entity>,
      history = joinedValue(scope, 'sourceHistory'),
      sourceRows = joinedValue(scope, 'sourceRows')
    if (
      manager !== context.manager ||
      history ||
      joinedValue(manager, 'entities') !== registry ||
      !joinedRegistryBrand(registry) ||
      joinedIsProxy(registry)
    )
      return null
    if (sourceRows && !isOriginalRuntimeInitialRowsMetadataCallbackFree(sourceRows, manager)) return null
    const mapRows = joinedValue(scope, 'mapRows'),
      rows = callbackFreeMetadataArray(mapRows)
    if (rows === null) return null
    for (let index = 0; index < rows; index++) {
      const pair = joinedValue(mapRows, '' + index)
      if (!pair || typeof pair !== 'object' || joinedDataLookup(pair, joinedIterator) !== joinedArrayValues)
        return null
    }
    const tokens = _self._p_allocationTokens
    if (
      joinedIsProxy(tokens) ||
      joinedDataLookup(tokens, 'get') !== joinedWeakGet ||
      joinedDataLookup(tokens, 'set') !== joinedWeakSet
    )
      return null
    // Native brand only; no token is retained as an admission verdict.
    // Existing tokens can originate from the real spatial snapshot path.
    joinedApply(joinedWeakGet, tokens, [state])
    return { state, scope, registry, tokens }
  } catch {
    return null
  }
}

export function _m__p_performFixedCurrentRevision(_self: AuthorityRuntimeReferences, read: RegistrationFixedCurrentRevision, native: boolean): unknown {
  joinedCheck(
    read.context.kind === 'prepared' &&
      read.state &&
      read.scope &&
      read.registry &&
      read.tokens &&
      read.state === _self._p_state &&
      read.scope === _self._p_scope &&
      !read.executed &&
      !read.duplicate,
    'fixed current revision requires its actual State lookup',
  )
  if (native) {
    const selected = _self._p_fixedCurrentRevisionSelection()
    joinedCheck(
      selected &&
        selected.state === read.state &&
        selected.scope === read.scope &&
        selected.registry === read.registry &&
        selected.tokens === read.tokens,
      'fixed current revision callback-free admission changed',
    )
  }
  read.executed = true
  if (native) _self._p_registrationFixedCurrentRevisionExecuting = read
  try {
    read.value = _self._p_allocationRevisionBody()
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    _self._p_registrationFixedCurrentRevisionExecuting = null
  }
  return undefined
}

export function _m__p_reviewFixedCurrentRevision(_self: AuthorityRuntimeReferences, selected: CurrentRevisionSelection): object {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(
    context.kind === 'prepared' && !_self._p_registrationFixedCurrentRevision,
    'fixed current revision is nonreentrant',
  )
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationFixedCurrentRevision = {
      kind: 'fixed-current-revision',
      request,
      nonce,
      context,
      ...selected,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationFixedCurrentRevision = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_fixedCurrentRevisionFallback(
          new JoinedWeakRef(_self),
          request,
          nonce,
        ),
        result = joinedApply(context.review, undefined, [fallback, request]),
        promised = joinedIsPromise(result),
        actualPromise = joinedIsPromise(read.value)
      if (promised) discardJoinedPromise(result)
      if (actualPromise) discardJoinedPromise(read.value as object)
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'fixed current revision must execute exactly once')
      if (promised || actualPromise) joinedCheck(false, 'joined supplier requires a synchronous result')
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    try {
      joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
      joinedCheck(
        read.state === _self._p_state &&
          read.scope === _self._p_scope &&
          joinedValue(read.state, 'registry') === read.registry &&
          joinedValue(context.manager, 'entities') === read.registry,
        'fixed current revision changed its actual State/registry',
      )
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
    return read.value as object
  } finally {
    read.state = null
    read.scope = null
    read.registry = null
    read.tokens = null
    read.value = undefined
    _self._p_registrationFixedCurrentRevisionExecuting = null
    _self._p_registrationFixedCurrentRevision = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_fixedCurrentAllocationSelection(_self: AuthorityRuntimeReferences, input: OriginalObjectHandle): CurrentAllocationSelection | null {
  if (!joinedManagerProxyMatches(joinedIsProxy)) return null
  try {
    const context = _self._p_registrationNativeMapContext,
      state = _self._p_state,
      scope = _self._p_scope
    if (
      !context ||
      context.kind !== 'prepared' ||
      !state ||
      !scope ||
      _self._p_registrationFixedCurrentAllocationExecuting ||
      _self._p_joinedSupplierDepth !== 0
    )
      return null
    if (!joinedFixedIteratorDispatch()) return null
    _self._p_assertJoinedNativeDispatch()
    if (!joinedCurrentParserDispatch() || !input || typeof input !== 'object' || joinedIsProxy(input)) return null
    const prototype = joinedProto(input)
    if (prototype !== joinedCurrentObjectPrototype && prototype !== null) return null
    const keys = joinedKeys(input)
    if (keys.length !== 2) return null
    const low = joinedValue(input, 'low'),
      high = joinedValue(input, 'high')
    if (typeof low !== 'number' || typeof high !== 'number' || !uint(low) || !uint(high) || (low === 0 && high === 0))
      return null
    const handles = joinedValue(state, 'handles')
    if (!joinedIsMap(handles) || joinedIsProxy(handles) || joinedDataLookup(handles, 'get') !== joinedMapGet)
      return null
    const entry = joinedApply(joinedMapGet, handles, [low + ':' + high]) as Entry | undefined
    if (!entry || typeof entry !== 'object' || joinedIsProxy(entry)) return null
    const binding = joinedValue(entry, 'binding') as Binding | null
    if (!binding || !_self._p_fixedCurrentBindingEligible(binding, false)) return null
    const entity = joinedValue(binding, 'entity'),
      actors = joinedValue(state, 'actors')
    if (joinedApply(joinedMapGet, actors, [entity]) !== entry) return null
    const handle = joinedValue(joinedValue(entry, 'row'), 'handle')
    if (joinedValue(handle, 'low') !== low || joinedValue(handle, 'high') !== high) return null
    const pool = joinedValue(state, 'pool') as OriginalObjectPool,
      method = joinedDataLookup(pool, 'isValidHandle')
    if (!joinedCurrentPoolValidity(pool, method, input) || !_self._p_currentAllocationProjectionData(entry, binding))
      return null
    return { state, scope, binding, entry, pool, low, high }
  } catch {
    return null
  }
}

export function _m__p_performFixedCurrentAllocation(_self: AuthorityRuntimeReferences, read: RegistrationFixedCurrentAllocation, native: boolean): unknown {
  const input = read.input
  joinedCheck(
    read.context.kind === 'prepared' &&
      input &&
      read.state === _self._p_state &&
      read.scope === _self._p_scope &&
      !read.executed &&
      !read.duplicate,
    'fixed current allocation requires its actual current lookup',
  )
  if (native) {
    const selected = _self._p_fixedCurrentAllocationSelection(input)
    joinedCheck(
      selected &&
        selected.state === read.state &&
        selected.scope === read.scope &&
        selected.binding === read.binding &&
        selected.entry === read.entry &&
        selected.pool === read.pool &&
        selected.low === read.low &&
        selected.high === read.high,
      'fixed current allocation callback-free admission changed',
    )
  }
  read.executed = true
  if (native) _self._p_registrationFixedCurrentAllocationExecuting = read
  try {
    read.value = _self._p_allocationRowBody(input)
  } catch (error) {
    read.context.frame.latch(error)
    throw error
  } finally {
    _self._p_registrationFixedCurrentAllocationExecuting = null
  }
  return undefined
}

export function _m__p_reviewFixedCurrentAllocation(_self: AuthorityRuntimeReferences, 
  input: OriginalObjectHandle,
  selected: CurrentAllocationSelection,
): AuthorityRuntimeReferenceCandidateRow | null {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(
    context.kind === 'prepared' && !_self._p_registrationFixedCurrentAllocation,
    'fixed current allocation is nonreentrant',
  )
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationFixedCurrentAllocation = {
      kind: 'fixed-current-allocation',
      request,
      nonce,
      context,
      ...selected,
      input,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationFixedCurrentAllocation = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_fixedCurrentAllocationFallback(
          new JoinedWeakRef(_self),
          request,
          nonce,
        ),
        result = joinedApply(context.review, undefined, [fallback, request]),
        promised = joinedIsPromise(result),
        actualPromise = joinedIsPromise(read.value)
      if (promised) discardJoinedPromise(result)
      if (actualPromise) discardJoinedPromise(read.value as object)
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'fixed current allocation must execute exactly once')
      if (promised || actualPromise) joinedCheck(false, 'joined supplier requires a synchronous result')
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    try {
      joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
      joinedCheck(read.state === _self._p_state, 'fixed current allocation changed its current State')
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
    return read.value as AuthorityRuntimeReferenceCandidateRow | null
  } finally {
    read.state = null
    read.binding = null
    read.entry = null
    read.scope = null
    read.pool = null
    read.input = null
    read.value = undefined
    _self._p_registrationFixedCurrentAllocationExecuting = null
    _self._p_registrationFixedCurrentAllocation = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_performFixedCurrentBinding(_self: AuthorityRuntimeReferences, read: RegistrationFixedCurrentBinding, native: boolean): unknown {
  const binding = read.binding
  joinedCheck(
    read.context.kind === 'prepared' &&
      binding &&
      read.scope === _self._p_scope &&
      read.state === _self._p_state &&
      !read.executed &&
      !read.duplicate,
    'fixed current binding requires its actual current State',
  )
  // Direct perform cannot enter an unknown provider after its World preclose.
  // The separately supplied thunk retains the complete original reviewed path.
  if (native)
    joinedCheck(_self._p_fixedCurrentBindingEligible(binding), 'fixed current binding callback-free admission changed')
  read.executed = true
  if (native) _self._p_registrationFixedCurrentBindingExecuting = read
  try {
    _self._p_checkBindingBody(binding, true)
  } finally {
    _self._p_registrationFixedCurrentBindingExecuting = null
  }
  read.value = undefined
  return undefined
}

export function _m__p_reviewFixedCurrentBinding(_self: AuthorityRuntimeReferences, binding: Binding): void {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(
    context.kind === 'prepared' && !_self._p_registrationFixedCurrentBinding,
    'fixed current binding is nonreentrant',
  )
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationFixedCurrentBinding = {
      kind: 'fixed-current-binding',
      request,
      nonce,
      context,
      state: _self._p_state,
      binding,
      scope: _self._p_scope,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationFixedCurrentBinding = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_fixedCurrentBindingFallback(
          new JoinedWeakRef(_self),
          request,
          nonce,
        ),
        result = joinedApply(context.review, undefined, [fallback, request]),
        promised = joinedIsPromise(result)
      // Consume an ordinary rejected Promise even when an earlier request
      // fault or omitted perform remains the primary synchronous refusal.
      if (promised) discardJoinedPromise(result)
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'native fixed current binding must execute exactly once')
      if (promised) joinedCheck(false, 'joined supplier requires a synchronous result')
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    try {
      joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
      joinedCheck(read.state === _self._p_state, 'fixed current binding changed its current State')
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    // The full native/Scope/BindingRaw postclose is independent of the
    // preceding phase attestation, including when that attestation fails.
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
  } finally {
    read.state = null
    read.binding = null
    read.scope = null
    read.value = undefined
    _self._p_registrationFixedCurrentBindingExecuting = null
    _self._p_registrationFixedCurrentBinding = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_performFixedUniverseRead(_self: AuthorityRuntimeReferences, read: RegistrationFixedUniverseRead, native: boolean): unknown {
  const { universe, registry, scope, context } = read
  joinedCheck(
    universe && registry && scope && scope === _self._p_scope && !read.executed && !read.duplicate,
    'fixed Universe read operands changed',
  )
  joinedCheck(joinedFixedIteratorDispatch() && !scope.sourceHistory, 'fixed Universe read dispatch changed')
  read.executed = true
  try {
    read.value = _self._p_membersBody(universe, registry, scope, context.frame.review, native)
    return read.value
  } catch (error) {
    context.frame.latch(error)
    throw error
  }
}

export function _m__p_reviewFixedUniverse(_self: AuthorityRuntimeReferences, 
  universe: AuthorityReferenceUniverse,
  registry: ReadonlyMap<string, Entity>,
  scope: Scope,
): readonly AuthorityReferenceUniverseMember[] {
  const context = _self._p_registrationNativeMapContext!
  joinedCheck(!_self._p_registrationFixedUniverseRead, 'fixed Universe read is nonreentrant')
  const request = joinedFreeze({}) as AuthorityRuntimeReferenceRegistrationNativeMapRequest,
    nonce = joinedFreeze({}),
    read: RegistrationFixedUniverseRead = {
      kind: 'fixed-universe-read',
      request,
      nonce,
      context,
      universe,
      registry,
      scope,
      executed: false,
      duplicate: false,
      value: undefined,
    }
  _self._p_registrationFixedUniverseRead = read
  try {
    joinedApply(joinedWeakSet, registrationNativeMapRequests, [request, { owner: new JoinedWeakRef(_self), nonce }])
    let failed = false,
      fault: unknown
    try {
      const fallback = AuthorityRuntimeReferences._p_fixedUniverseFallback(new JoinedWeakRef(_self), request, nonce),
        result = joinedApply(context.review, undefined, [fallback, request]),
        promised = joinedIsPromise(result)
      if (promised) discardJoinedPromise(result)
      if (context.frame.failed()) throw context.frame.fault()
      joinedCheck(read.executed && !read.duplicate, 'fixed Universe read must execute exactly once')
      if (promised) joinedCheck(false, 'joined supplier requires a synchronous result')
    } catch (error) {
      failed = true
      fault = error
      context.frame.latch(error)
    }
    // Reauthenticate the exact context after callbacks; execution state is
    // independent of request consumption, including returned/thrown undefined.
    try {
      joinedCheck(
        _self._p_registrationNativeMapContext === context &&
          _self._p_joinedFrame === context.frame &&
          _self._p_scope === scope,
        'fixed Universe registration frame changed',
      )
      if (context.kind === 'prepared')
        joinedApply(registrationUniverseAssert, _self, [context.prepared, context.registration])
      else
        joinedCheck(
          _self._p_registrationPreparing &&
            _self._p_state === context.before &&
            _self._p_epoch === context.epoch &&
            _self._p_spatialGeneration === context.spatialGeneration &&
            joinedValue(context.manager, 'entities') === context.beforeRegistry &&
            readManagerNativeRegistrationPhase(context.manager, context.registration, context.registry) ===
              'prepared',
          'fixed Universe preparation changed',
        )
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    try {
      _self._p_assertJoinedNativeDispatch()
    } catch (error) {
      context.frame.latch(error)
      if (failed) fault = joinedFaults(fault, error)
      else {
        failed = true
        fault = error
      }
    }
    if (failed) throw fault
    return read.value as readonly AuthorityReferenceUniverseMember[]
  } finally {
    read.universe = null
    read.registry = null
    read.scope = null
    read.value = undefined
    _self._p_registrationFixedUniverseRead = null
    joinedApply(joinedWeakDelete, registrationNativeMapRequests, [request])
  }
}

export function _m__p_allocate(_self: AuthorityRuntimeReferences, pool: OriginalObjectPool, forbidden?: ReadonlySet<string>): OriginalObjectHandle {
  let generation = _self._p_poolNext.get(pool)
  if (generation === undefined) {
    generation = pool.snapshot().nextGeneration
    _self._p_poolNext.set(pool, generation)
  }
  for (let attempts = 0; attempts <= LIMIT; attempts++) {
    // The native primitive wraps; this modern execution domain instead
    // expires before wrap can make an old live-notification handle current.
    check(generation < 0x7fffff, 'modern reference generation domain exhausted')
    const h = pool.allocate()
    check(h && nonzero(h), 'registry allocation bound exhausted')
    generation++
    _self._p_poolNext.set(pool, generation)
    if (!forbidden?.has(handleKey(h))) return h
    pool.release(h)
  }
  return fail('modern future handle collision bound exhausted')
}

export function _m__p_rowBinding(_self: AuthorityRuntimeReferences, 
  member: AuthorityReferenceUniverseMember,
  pool: OriginalObjectPool,
  world: string,
  next: { value: number },
  before?: Entry,
  registration?: StagedEntityRegistration,
  registry = _self._p_live().manager.entities as ReadonlyMap<string, Entity>,
  forbidden?: ReadonlySet<string>,
): Entry {
  const binding = _self._p_binding(member, registry, registration),
    source = member.lineage.sourceRowKey,
    key = source ? `source:${source}` : `modern:${member.key}`
  const same =
    before?.binding?.entity === binding.entity &&
    (before.binding.lease
      ? _self._p_joinedFrame
        ? callAuthorityReferenceSupplier<boolean>(_self._p_joinedFrame.review, before.binding.lease, 'isCurrent', [])
        : before.binding.lease.isCurrent()
      : undefined) === true &&
    before.row.active === member.active &&
    before.row.originKind === member.lineage.kind &&
    before.row.originKey === member.lineage.key &&
    before.row.memberKey === member.key
  if (before && !same) {
    check(!source, 'source allocation cannot be rebound')
    pool.release(before.row.handle)
  }
  const incarnation = same ? before!.row.incarnation : next.value++,
    h = same ? before!.row.handle : _self._p_allocate(pool, forbidden)
  check(
    h && nonzero(h) && positive(incarnation) && Number.isSafeInteger(next.value),
    'registry allocation bound exhausted',
  )
  const rowBase = {
    key,
    memberKey: member.key,
    originKind: member.lineage.kind,
    originKey: member.lineage.key,
    sourceRowKey: source ?? null,
    mapId: before?.row.mapId ?? binding.entity.map?.id ?? _self._p_live().mapRows[0]![0],
    type: binding.base.type,
    typeId: nativeType(binding.base.type),
    prototypeId: binding.base.prototype,
    active: member.active,
    incarnation,
    handle: h,
  }
  const original = source
    ? (_self._p_joinedFrame
        ? reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () =>
            reviewOriginalRuntimeInitialRow(
              _self._p_live().sourceRows!,
              source,
              binding.entity as unknown as AuthorityEntity,
            ),
          )
        : reviewOriginalRuntimeInitialRow(
            _self._p_live().sourceRows!,
            source,
            binding.entity as unknown as AuthorityEntity,
          )
      ).rawObjectId
    : undefined
  const rawObjectId = original ?? modernId(world, rowBase),
    current = same
      ? before!.current
      : _self._p_initialCurrent(rawObjectId, source ?? null, binding.entity as unknown as AuthorityEntity)
  return { row: Object.freeze({ ...rowBase, rawObjectId, ...current }), binding, current }
}

export function _m__p_initialCurrent(_self: AuthorityRuntimeReferences, 
  rawObjectId: string,
  sourceRowKey: string | null,
  actor?: AuthorityEntity,
): AuthorityRuntimeCurrentObjectState {
  const scope = _self._p_live(),
    temporaryId =
      sourceRowKey && scope.sourceHistory
        ? _self._p_joinedFrame
          ? reviewAuthorityReferenceSupplier(_self._p_joinedFrame.review, () =>
              readOriginalSourceHistoryTemporaryId(scope.sourceHistory!, scope.sourceRows!, sourceRowKey, actor),
            )
          : readOriginalSourceHistoryTemporaryId(scope.sourceHistory, scope.sourceRows!, sourceRowKey, actor)
        : sourceRowKey
          ? ((joinedApply(joinedMapGet, _self._p_staticTemporaryIds, [sourceRowKey]) as number | undefined) ?? null)
          : null
  check(temporaryId === null || sint(temporaryId), 'source TEMP_ID is outside signed32')
  return Object.freeze({
    currentObjectId: rawObjectId,
    currentIdOrigin: sourceRowKey ? 'source' : CODEC,
    temporaryId,
    modified: 0,
  })
}
