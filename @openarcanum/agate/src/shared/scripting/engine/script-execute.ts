import { originalObjectTypeId } from '@openarcanum/original-formats/maps/OriginalObjectType'
import { actionNames, conditionNames, type ActionName, type ConditionName } from '../OperationCatalog'
import { validateBoundData } from '../TypedData'
import { readWrittenPresentationDocument } from '../../written/WrittenImage'
import type { ScriptWrittenKind } from '../ScriptApi'
import { originalRandomBetween, type ScriptRandomProfile } from '../OriginalRandom'
import { originalAdjustedItemPower } from '../../character/MagicTech'
import {
  API_VERSION,
  type AttachmentContext,
  type DataSchema,
  type InvocationTargets,
  type JsonObject,
  type JsonValue,
  type NumberReference,
  type ObjectReference,
  type ObjectSelection,
  type PreparedHostWrites,
  type ScriptFinalizationContext,
  type ScriptDefinition,
  type ScriptFlow,
  type ScriptHost,
  type ScriptInvocation,
  type ScriptObject,
  type ScriptObjectWrite,
  type ScriptTravelWrite,
  type ScriptOperand,
  type ScriptFloatingSpeechOperand,
  type ScriptFloatingSpeechRequest,
  type ScriptPresentation,
  type ScriptResolver,
  type ScriptSymbols,
  type ScriptDialogueRequest,
  type ServerGameApi,
  type ServerHandler,
  type ServerScriptContext,
  type SourceLocation,
  type StateNamespace,
  type PreparedScriptParticipant,
  type ScriptAttachmentReference,
  type ScriptDamageType,
  type ScriptTransactionDraft,
  type ScriptHostEvent,
  type ScriptHostEventKind,
  type ScheduledScriptSpellEvent,
  type ScriptFatigueEvent,
  type ScriptCorpseDecayEvent,
  type ScriptCombatFocusEvent,
  type ScriptRestingEvent,
  type ScriptObjectLockEvent,
  type ScriptAttachmentSlot,
  type ScriptCopiedHeader,
} from '../ScriptApi'
export type { PreparedScriptParticipant, ScriptAttachmentReference, ScriptTransactionDraft } from '../ScriptApi'

const floatingRequestGet = WeakMap.prototype.get,
  floatingRequestSet = WeakMap.prototype.set,
  floatingRequestDelete = WeakMap.prototype.delete,
  floatingDraftGet = WeakMap.prototype.get,
  floatingRequestApply = Reflect.apply
const preparedDiscardEach = Set.prototype.forEach,
  preparedDiscardClear = Set.prototype.clear,
  preparedDiscardAdd = Set.prototype.add,
  preparedDiscardDelete = Set.prototype.delete
import type ScriptEngine from '../ScriptEngine'
import {
  MAX_ATTACHMENTS,
  MAX_HOST_PREPARATION_PARTICIPANTS,
  MAX_HOST_PREPARATION_STEPS,
  ScriptError,
  captureParticipant,
  discardParticipants,
  int32,
  integer,
  key,
  moduleKey,
  namespace,
  nativePlanningAttachmentRows,
  nativePlanningEngines,
  planningSetAdd,
  nativePlanningExecutions,
  nativePlanningReservations,
  nativePlanningSnapshots,
  own,
  planningCheck,
  planningData,
  planningDeref,
  planningDescriptor,
  planningPrototypeNames,
  planningTablePrototypes,
  planningValues,
  preparedSpellQueues,
  readLoopFlow,
  readScriptPreparedSpellQueue,
  record,
  scalarObjectSelector,
  slot,
  synchronousFinalization,
  unsafeKey,
  validateDefinition,
  validateJson,
  validateMessage,
  type AttachmentProof,
  type AttachmentState,
  type Execution,
  type FloatingSpeechRequestScope,
  type NamespaceState,
  type NativePlanningExecution,
  type NativePlanningReservation,
  type PendingPresentation,
  type PreparedScriptTransaction,
  type ScheduledHostEvent,
  type ScheduledScriptCall,
  type ScheduledScriptEvent,
  type ScriptAttachmentRegistration,
  type ScriptAttachmentUniverseOptions,
  type ScriptDataState,
  type ScriptEngineOptions,
  type ScriptNativePlanningState,
  type ScriptNativePlanningValues,
  type ScriptSnapshot,
  type ScriptStationaryObjectState,
} from './script-engine-support'

export function executeScript(
  self: ScriptEngine,
  floatingSpeechRequests: WeakMap<object, FloatingSpeechRequestScope>,
  
  invocation: ScriptInvocation,
  execution: Execution,
  copiedHeader?: ScriptCopiedHeader,
  onCopiedHeaderReturn?: (header: Readonly<ScriptCopiedHeader>) => void,
): boolean {
  if (copiedHeader && invocation.attachmentId !== undefined)
    throw new ScriptError('INVALID_INVOCATION', 'Copied header cannot execute a physical attachment')
  if (++execution.depth > self.maxCallDepth) throw new ScriptError('SCRIPT_BUDGET', 'Script call depth exceeded')
  const definition = self.definition(invocation.scriptId),
    candidate = execution.candidate
  const loopRows = readLoopFlow(definition, 'server')
  const moduleId = definition.id.split(':')[0]
  const attachment = invocation.attachmentId ? candidate.attachments[invocation.attachmentId] : undefined
  if (invocation.attachmentId && (!attachment || attachment.scriptId !== definition.id))
    throw new ScriptError('INVALID_ATTACHMENT', 'Script binding changed or is missing')
  // Native441980 copies the three-DWORD header for each invocation. Only
  // final inequality writes the whole header back; custom data stays shared.
  const binding: AttachmentState = copiedHeader
    ? {
        scriptId: copiedHeader.scriptId,
        flags: copiedHeader.flags,
        counters: [...copiedHeader.counters],
        data: structuredClone(definition.attachmentSchema?.defaults ?? {}),
      }
    : attachment
      ? {
          scriptId: attachment.scriptId,
          flags: attachment.flags,
          counters: [...attachment.counters],
          data: attachment.data,
        }
      : {
          scriptId: definition.id,
          flags: definition.template?.flags ?? 0,
          counters: [...(definition.template?.counters ?? [0, 0, 0, 0])],
          data: structuredClone(definition.attachmentSchema?.defaults ?? {}),
        }
  const originalHeader = { scriptId: binding.scriptId, flags: binding.flags, counters: [...binding.counters] }
  let replacement: string | undefined
  const finish = (runDefault: boolean, applyAutoRemoval = true): boolean => {
    if (applyAutoRemoval && ((definition.scriptFlags ?? 0) & 4) !== 0) binding.scriptId = ''
    if (replacement !== undefined) binding.scriptId = replacement
    if (
      invocation.attachmentId &&
      (binding.scriptId !== originalHeader.scriptId ||
        binding.flags !== originalHeader.flags ||
        binding.counters.some((value, index) => value !== originalHeader.counters[index]))
    ) {
      const current = candidate.attachments[invocation.attachmentId]
      if (!current) throw new ScriptError('INVALID_ATTACHMENT', 'Current physical attachment disappeared')
      self.validateData(
        current.data,
        binding.scriptId ? self.definition(binding.scriptId).attachmentSchema : undefined,
      )
      current.scriptId = binding.scriptId
      current.flags = binding.flags
      current.counters = [...binding.counters]
    }
    if (copiedHeader && onCopiedHeaderReturn) {
      const final = Object.freeze({
        scriptId: binding.scriptId,
        flags: binding.flags,
        counters: Object.freeze([...binding.counters]),
      })
      const result: unknown = onCopiedHeaderReturn(final)
      if (result !== undefined) {
        if (
          result &&
          (typeof result === 'object' || typeof result === 'function') &&
          typeof (result as { then?: unknown }).then === 'function'
        ) {
          void Promise.resolve(result).catch(() => {})
        }
        throw new ScriptError('INVALID_EFFECT', 'Copied header observer must finish synchronously without a result')
      }
    }
    return runDefault
  }
  const numbers = Array.from({ length: 10 }, () => 0),
    objects: (ScriptObject | null)[] = Array.from({ length: 10 }, () => null)
  const numberRefs = numbers.map((_, i) =>
    self.reference(
      () => numbers[i],
      value => {
        numbers[i] = int32(value)
      },
    ),
  )
  const objectRefs: ObjectReference[] = objects.map((_, i) => ({
    kind: 'object-reference',
    get value() {
      return objects[i]
    },
    set value(value: ScriptObject | null) {
      objects[i] = value
    },
  }))
  const source: SourceLocation = { scriptId: definition.id, line: invocation.entryLine ?? 0 }
  const currentTargets = (): InvocationTargets => ({
    triggererId: invocation.triggererId,
    attacheeId: invocation.attacheeId,
    extraId: invocation.extraId,
    playerId: invocation.playerId,
  })
  const playerState = (id?: string | null): StateNamespace => {
    if (!id) throw new ScriptError('PLAYER_REQUIRED', 'Script requires an explicit player object')
    if (self.object(id, execution.draft)?.type !== 'Pc')
      throw new ScriptError('PLAYER_REQUIRED', 'PC variables require a PC object')
    if (!own(candidate.players, id)) candidate.players[id] = namespace()
    return self.stateNamespace(candidate.players[id], moduleId, self.playerSymbols, 'player')
  }
  // The native interpreter owns one loop slot per call, not a nesting stack.
  // Its focus survives exhaustion/break and starts nil on an arbitrary entry.
  let loop: { start: number; index: number; values: readonly (ScriptObject | null)[] } | undefined
  let loopFocus: ScriptObject | null = null
  const select = (selector: number, localIndex = 0): ObjectSelection =>
    lifecycle(() => {
      slot(selector, 23)
      let values: readonly ScriptObject[]
      if (selector === 0) values = context.triggerer ? [context.triggerer] : []
      else if (selector === 1) values = context.attachee ? [context.attachee] : []
      else if (selector === 10) values = loopFocus ? [loopFocus] : []
      else if (selector === 11) values = objects[slot(localIndex, 9)] ? [objects[localIndex]!] : []
      else if (selector === 12) values = context.extra ? [context.extra] : []
      else if (selector === 21) values = context.playerObject ? [context.playerObject] : []
      else {
        if (!self.host.select)
          throw new ScriptError('UNSUPPORTED_SELECTOR', `Object selector ${selector} is unavailable`)
        values = self.host
          .select(selector, invocation, execution.draft!)
          .map(object => self.object(object.id, execution.draft)!)
      }
      return Object.freeze({
        kind: 'selection',
        selector,
        objects: Object.freeze([...values]),
        any: [3, 5, 7, 9, 14, 16, 18, 20, 23].includes(selector),
      })
    })
  const number = (value: ScriptOperand | undefined): number => {
    if (typeof value === 'number') return int32(value)
    if (value && typeof value === 'object' && 'kind' in value && value.kind === 'number-reference')
      return int32(value.value)
    throw new ScriptError('INVALID_OPERAND', 'Expected a numeric operand')
  }
  const singleObject = (value: ScriptOperand | undefined): ScriptObject | null => {
    if (value === null) return null
    if (value && typeof value === 'object') {
      if ('id' in value) return self.object(value.id, execution.draft)
      if ('kind' in value && value.kind === 'object-reference') {
        const object = value.value
        return object && self.object(object.id, execution.draft)
      }
      if ('kind' in value && value.kind === 'selection') {
        const objects = value.objects
        if (objects.length > 1) throw new ScriptError('INVALID_OPERAND', 'Expected one object, not a quantified set')
        const object = objects[0]
        return object ? self.object(object.id, execution.draft) : null
      }
    }
    throw new ScriptError('INVALID_OPERAND', 'Expected an object operand')
  }
  //44B960 takes only the first producer entry. Keep this separate from
  // generic objectCondition's ANY/ALL and singleObject's one-object policy.
  const firstObject = (value: ScriptOperand | undefined, operation: string): ScriptObject | null => {
    const selection =
      value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value : null
    if (!selection) return singleObject(value)
    const values = selection.objects,
      count = values.length
    if (!Array.isArray(values) || !Number.isSafeInteger(count) || count < 0 || count > 100)
      throw new ScriptError('UNSUPPORTED_SELECTOR', `${operation} selection exceeds the native producer bound`)
    if (scalarObjectSelector(selection.selector) && count > 1)
      throw new ScriptError('INVALID_OPERAND', `${operation} scalar selector produced multiple objects`)
    if (count === 0 && !scalarObjectSelector(selection.selector))
      throw new ScriptError(
        'UNSUPPORTED_SELECTOR',
        `${operation} empty quantified producer has no proved first handle`,
      )
    return count === 0 ? null : singleObject(values[0])
  }
  const objectSet = (value: ScriptOperand | undefined): readonly ScriptObject[] =>
    value && typeof value === 'object' && 'kind' in value && value.kind === 'selection'
      ? value.objects
      : [singleObject(value)].filter((object): object is ScriptObject => object !== null)
  const objectCondition = (
    value: ScriptOperand | undefined,
    test: (object: ScriptObject | null) => boolean,
    beforeTests?: () => void,
  ): boolean => {
    const selection =
      value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value : null
    // All native scalar selectors return one handle even when null.
    // Quantified empty lists still require at least one actual match.
    if (selection && scalarObjectSelector(selection.selector) && selection.objects.length > 1)
      throw new ScriptError(
        'INVALID_OPERAND',
        selection.selector === 10 ? 'Loop focus is scalar' : 'Object selector is scalar',
      )
    const set =
      selection && scalarObjectSelector(selection.selector)
        ? [singleObject(selection)]
        : selection
          ? selection.objects.map(object => {
              if (!object || typeof object.id !== 'string')
                throw new ScriptError('INVALID_OPERAND', 'Quantified conditions require registered object identities')
              return self.object(object.id, execution.draft)
            })
          : [singleObject(value)]
    beforeTests?.()
    const matched = set.filter(test).length
    return matched > 0 && (selection?.any === true || matched === set.length)
  }
  const loopOpcode = (opcode: 18 | 19 | 20): void => {
    const row = loopRows?.[source.line]
    if (!row || (row.action !== opcode && row.otherwise !== opcode))
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Original loop flow metadata does not declare this row/action')
  }
  const scanLoopEnd = (start: number): ScriptFlow => {
    //44BC60 starts from the stored body start, even when Break is reached by
    // an arbitrary jump. First unconditional true End wins; no nesting walk.
    let line = start
    while (loopRows?.[line] && !(loopRows[line]!.condition === 0 && loopRows[line]!.action === 19)) line++
    return { kind: 'jump-line', line: line + 1 }
  }
  const selectedObjects = (value: ScriptOperand | undefined): readonly (ScriptObject | null)[] => {
    if (value && typeof value === 'object' && 'kind' in value && value.kind === 'selection') {
      return scalarObjectSelector(value.selector) ? [singleObject(value)] : value.objects
    }
    return [singleObject(value)]
  }
  const requireObject = (value: ScriptOperand | undefined): ScriptObject => {
    const object = singleObject(value)
    if (!object) throw new ScriptError('OBJECT_REQUIRED', 'Expected a present object')
    return object
  }
  const changeScript = (
    target: ScriptObject,
    point: number,
    scriptId: string | null,
    unchangedSelf = false,
  ): void => {
    const proof = self.sourceSlot(requireObject(target), slot(point, 35), execution)
    const isSelf = invocation.attachmentId === proof.id
    if (unchangedSelf) {
      if (!isSelf) throw new ScriptError('UNSUPPORTED_OPERATION', 'Cross-slot unchanged script number is not reviewed')
      return
    }
    if (scriptId !== null && typeof scriptId !== 'string')
      throw new ScriptError('INVALID_ATTACHMENT', 'Expected a script identity or nil')
    const nextId = scriptId === null ? '' : key(scriptId),
      next = nextId ? self.definition(nextId) : undefined
    if (isSelf) {
      self.validateData(binding.data, next?.attachmentSchema)
      replacement = nextId
      return
    }
    const existing = candidate.attachments[proof.id]
    const data = existing?.data ?? structuredClone(next?.attachmentSchema?.defaults ?? {})
    self.validateData(data, next?.attachmentSchema)
    if (!existing && Object.keys(candidate.attachments).length >= MAX_ATTACHMENTS)
      throw new ScriptError('INVALID_ATTACHMENT', 'Too many script attachments')
    if (existing) existing.scriptId = nextId
    else {
      const row = { scriptId: nextId, flags: proof.initial.flags, counters: [...proof.initial.counters], data }
      planningSetAdd.call(nativePlanningAttachmentRows, row)
      candidate.attachments[proof.id] = row
    }
  }
  const write = (target: ScriptOperand | undefined, value: number): void => {
    if (!target || typeof target !== 'object' || !('kind' in target) || target.kind !== 'number-reference')
      throw new ScriptError('INVALID_OPERAND', 'Numeric destination is not writable')
    target.value = value
  }
  const targets = (overrides?: InvocationTargets): InvocationTargets => ({ ...currentTargets(), ...overrides })
  const teleport = (
    target: ScriptObject,
    mapId: string | number,
    location: readonly [number, number],
    coordinates: ScriptTravelWrite['coordinates'],
  ): void => {
    if (!self.host.prepareTeleports) throw new ScriptError('UNSUPPORTED_OPERATION', 'World travel is unavailable')
    // Original teleport_do keeps the first pending local-PC request. The host
    // supports that actor capability and validates the full candidate at commit.
    if (execution.teleports.length) return
    const resolved = requireObject(target)
    if (
      (typeof mapId !== 'string' && !Number.isSafeInteger(mapId)) ||
      !Array.isArray(location) ||
      location.length !== 2 ||
      !location.every(value => Number.isSafeInteger(value) && value >= 0 && value <= 0xffffffff)
    )
      throw new ScriptError('INVALID_OPERAND', 'Invalid teleport destination')
    execution.teleports.push({
      targetId: resolved.id,
      mapId,
      location: [...location] as [number, number],
      coordinates,
    })
  }
  const off = (object: ScriptObject): boolean =>
    own(candidate.off, object.id) ? candidate.off[object.id] : self.host.isOff(object.id)
  const toggleOff = (object: ScriptObject, value?: boolean): void => {
    const resolved = requireObject(object)
    if (value !== undefined && typeof value !== 'boolean')
      throw new ScriptError('INVALID_OPERAND', 'Off state must be boolean')
    const previous = off(resolved),
      next = value ?? !previous
    // Capability checks apply to the requested target even for equal-valued
    // writes. Preparing is side-effect free; the real transaction applies the
    // eventual changed writes only after the entire script succeeds.
    const probe = captureParticipant(self.host.prepareObjectWrites([{ targetId: resolved.id, off: next }]))
    probe.discard?.()
    if (!self.baselineOff.has(resolved.id)) self.baselineOff.set(resolved.id, self.host.isOff(resolved.id))
    candidate.off[resolved.id] = next
    if (next !== previous && self.host.stageObjectOff) {
      if (!execution.draft)
        throw new ScriptError('INVALID_EFFECT', 'Object Off staging requires the current transaction draft')
      if (
        synchronousFinalization(
          self.host.stageObjectOff({ targetId: resolved.id, off: next }, execution.draft),
          'Object Off staging',
        ) !== undefined
      ) {
        throw new ScriptError('INVALID_EFFECT', 'Object Off staging must finish synchronously without a result')
      }
    }
  }
  const schedule = (
    scriptId: string,
    delaySeconds: number,
    entryLine = 0,
    overrides?: InvocationTargets,
    attachmentPoint = invocation.attachmentPoint,
  ): string => {
    if (!Number.isFinite(delaySeconds) || delaySeconds < 0 || delaySeconds > 315360000)
      throw new ScriptError('INVALID_TIMER', 'Invalid script delay')
    execution.source = { ...source }
    const scheduledTargets = targets(overrides)
    if (self.scheduledTargetDestroyed(scheduledTargets.triggererId, execution)) scheduledTargets.triggererId = null
    if (self.scheduledTargetDestroyed(scheduledTargets.attacheeId, execution)) scheduledTargets.attacheeId = null
    const call = self.invocation({ scriptId, entryLine, attachmentPoint, ...scheduledTargets }, execution.draft)
    const { id, dueMs } = self.nextScheduled(candidate, Math.round(delaySeconds * 1000))
    candidate.scheduled.push({ id, dueMs, invocation: call })
    return id
  }
  const lifecycleInvocation = Object.freeze({ ...invocation })
  const lifecycle = <T>(action: () => T): T => {
    const callerSource = { ...source }
    execution.source = callerSource
    return execution.operation!(() => {
      try {
        return action()
      } finally {
        execution.source = callerSource
      }
    })
  }
  const floatLine = (
    line: ScriptFloatingSpeechOperand | undefined,
    targets: ScriptFloatingSpeechOperand | undefined,
  ): void =>
    lifecycle(() => {
      const capability = self.host.floatingSpeech,
        invoke = capability?.floatLine
      if (typeof invoke !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original floating speech is unavailable')
      const speechSource = Object.freeze({ ...source })
      let open = true
      const operand = (value: ScriptFloatingSpeechOperand | undefined): ScriptOperand | undefined =>
        typeof value === 'function' ? synchronousFinalization(value(), 'Floating speech operands') : value
      const scoped = <T>(read: () => T): T => {
        const previousSource = execution.source
        execution.source = speechSource
        try {
          return execution.operation!(() => {
            if (!open) throw new ScriptError('EXPIRED_DRAFT', 'Floating speech operand scope is closed', speechSource)
            try {
              return read()
            } catch (error) {
              throw self.diagnostic(error, speechSource)
            }
          })
        } catch (error) {
          throw self.diagnostic(error, speechSource)
        } finally {
          execution.source = previousSource
        }
      }
      const request: ScriptFloatingSpeechRequest = Object.freeze({
        scriptId: definition.id,
        invocation: lifecycleInvocation,
        source: speechSource,
        draft: execution.draft!,
        resolveLine: () => scoped(() => number(operand(line))),
        resolveTargets: () =>
          scoped(() => {
            const value = operand(targets),
              selection =
                value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value : null
            //13/14 append a possibly NULL subject to a quantified prefix. The
            // current host producer type cannot attest that nullable tail.
            if (selection?.selector === 13 || selection?.selector === 14)
              throw new ScriptError(
                'UNSUPPORTED_SELECTOR',
                'Floating speech compound selectors13/14 require a nullable native tail',
              )
            const values = selectedObjects(value)
            if (values.length > 100)
              throw new ScriptError('INVALID_OPERAND', 'Floating speech selection exceeds the native producer bound')
            return Object.freeze(
              Array.from(values, value => {
                if (value === null && (!selection || scalarObjectSelector(selection.selector))) return null
                if (!value || typeof value.id !== 'string')
                  throw new ScriptError(
                    'INVALID_OPERAND',
                    'Floating speech selections require registered object identities',
                  )
                return singleObject(value)
              }),
            )
          }),
      })
      floatingRequestApply(floatingRequestSet, floatingSpeechRequests, [
        request,
        {
          definition,
          scriptId: definition.id,
          invocation: lifecycleInvocation,
          source: speechSource,
          draft: execution.draft!,
          execution,
        },
      ])
      try {
        const result: unknown = synchronousFinalization(invoke.call(capability, request), 'Floating speech')
        if (result !== undefined)
          throw new ScriptError('INVALID_EFFECT', 'Floating speech must finish without a result')
      } catch (error) {
        throw self.diagnostic(error, speechSource)
      } finally {
        floatingRequestApply(floatingRequestDelete, floatingSpeechRequests, [request])
        open = false
        line = undefined
        targets = undefined
      }
    })
  const destroy = (value: ScriptOperand | undefined): void =>
    lifecycle(() => {
      const target = singleObject(value)
      if (!target) return
      if (!self.host.items || typeof self.host.items.destroy !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Object destruction is unavailable')
      if (self.host.items.destroy(target.id, execution.draft!, lifecycleInvocation) !== undefined)
        throw new ScriptError('INVALID_EFFECT', 'Object destruction must finish synchronously without a result')
    })
  const destroyNamed = (
    name: ScriptOperand | undefined,
    value: ScriptOperand | undefined,
    strictName = false,
  ): void =>
    lifecycle(() => {
      const nameId = strictName ? integer(name as number, -2147483648, 2147483647) : number(name),
        owner = singleObject(value)
      if (!owner) return
      if (!self.host.items || typeof self.host.items.destroyNamed !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Named item destruction is unavailable')
      if (self.host.items.destroyNamed(nameId, owner.id, execution.draft!, lifecycleInvocation) !== undefined)
        throw new ScriptError('INVALID_EFFECT', 'Named item destruction must finish synchronously without a result')
    })
  const transferNamed = (
    name: ScriptOperand | undefined,
    from: ScriptOperand | undefined,
    to: ScriptOperand | undefined,
    strictName = false,
  ): void =>
    lifecycle(() => {
      const nameId = strictName ? integer(name as number, -2147483648, 2147483647) : number(name)
      const owner = singleObject(from),
        recipient = singleObject(to)
      // Native62480 explicitly returns nil for a nil FROM. A nil TO with a
      // matching item is not a proved no-op; the host resolves the first match
      // before deciding whether that recipient is in its supported domain.
      if (!owner) return
      if (!self.host.itemTransfers || typeof self.host.itemTransfers.transferNamed !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Named item transfer is unavailable')
      const result: unknown = self.host.itemTransfers.transferNamed(
        nameId,
        owner.id,
        recipient?.id ?? null,
        execution.draft!,
        lifecycleInvocation,
      )
      if (
        result !== null &&
        (typeof result === 'object' || typeof result === 'function') &&
        typeof Reflect.get(result, 'then') === 'function'
      )
        void Promise.resolve(result).catch(() => {})
      if (result !== undefined)
        throw new ScriptError('INVALID_EFFECT', 'Named item transfer must finish synchronously without a result')
    })
  const goldAmount = (value: ScriptOperand | undefined): number =>
    lifecycle(() => {
      const target = requireObject(value)
      if (!self.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
      return integer(self.host.currency.amount(target.id, execution.draft), 0, 2147483647)
    })
  const adjustGold = (value: ScriptOperand | undefined, delta: number): void =>
    lifecycle(() => {
      integer(delta, -2147483648, 2147483647)
      const target = singleObject(value)
      if (!target || delta === 0) return
      if (delta === -2147483648)
        throw new ScriptError('ARITHMETIC_OVERFLOW', 'Gold debit exceeds the signed 32-bit range')
      if (!self.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
      if (self.host.currency.adjust(target.id, delta, execution.draft!, lifecycleInvocation) !== undefined)
        throw new ScriptError('INVALID_EFFECT', 'Gold adjustment must finish synchronously without a result')
    })
  const ammunitionOperation = <T>(operation: string, action: () => T): T =>
    lifecycle(() => {
      // Owned readable API: retain the original row, without borrowing a
      // preceding ctx.at marker's unrelated SCR opcode.
      const ammunitionSource: SourceLocation = { scriptId: source.scriptId, line: source.line, operation }
      execution.source = ammunitionSource
      try {
        return action()
      } catch (error) {
        throw self.diagnostic(error, ammunitionSource)
      }
    })
  const ammunitionType = (value: number): import('../ScriptApi').AmmunitionType => {
    integer(value, 0, 3)
    return value as import('../ScriptApi').AmmunitionType
  }
  const ammunitionBoolean = (value: unknown): boolean => {
    synchronousFinalization(value, 'Ammunition')
    if (typeof value !== 'boolean')
      throw new ScriptError('INVALID_EFFECT', 'Ammunition operations must return an explicit boolean')
    return value
  }
  const consumeAmmunition = (
    weapon: ScriptObject | null,
    actor: ScriptObject,
    count: number,
    discardAll: boolean,
  ): boolean =>
    ammunitionOperation(discardAll ? 'discardAmmunition' : 'consumeAmmunition', () => {
      integer(count, 0, 2147483647)
      const weaponId = singleObject(weapon)?.id ?? null,
        actorId = requireObject(actor).id,
        host = self.host.ammunition
      if (!host || typeof host.consume !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Ammunition consumption is unavailable')
      return ammunitionBoolean(
        host.consume(weaponId, actorId, count, discardAll, execution.draft!, lifecycleInvocation),
      )
    })
  const nativeOperation = <T>(
    operation:
      | 'setRotation'
      | 'callScriptEx'
      | 'addEffect'
      | 'removeEffect'
      | 'technicalExpertise'
      | 'setWrittenStart'
      | 'writtenUiStartBook'
      | 'writtenUiStartImage'
      | 'startWrittenUi'
      | 'objHasItemNamed'
      | 'markMapLocation'
      | 'queueNewspaper'
      | 'getScrollDistance'
      | 'getObjectType'
      | 'getHitPoints'
      | 'getFatiguePoints'
      | 'healHp'
      | 'healFatigue'
      | 'damage'
      | 'getStat'
      | 'distanceBetween'
      | 'objIsInDialog'
      | 'getMagictechAdjustmentEx'
      | 'playScriptEyeCandy'
      | 'actionRunTo'
      | 'actionUseItem'
      | 'toggleOpenClosed',
    opcode: number | undefined,
    action: () => T,
  ): T => {
    source.operation = operation
    source.opcode = opcode
    return lifecycle(action)
  }
  const queueNewspaper = (articleId: number, priority: boolean): void => {
    integer(articleId, -0x80000000, 0x7fffffff)
    if (typeof priority !== 'boolean') throw new ScriptError('INVALID_ARGUMENT', 'Newspaper priority must be boolean')
    const host = self.host.campaign
    if (typeof host?.queueNewspaper !== 'function')
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Original newspaper queue is unavailable')
    const result = synchronousFinalization(
      host.queueNewspaper(articleId, priority, execution.draft!),
      'Newspaper queue',
    )
    if (result !== undefined)
      throw new ScriptError('INVALID_EFFECT', 'Newspaper queue must finish without a return value')
  }
  const readScrollDistance = (): number => {
    const host = self.host.scrollDistance
    if (typeof host?.read !== 'function')
      throw new ScriptError(
        'UNSUPPORTED_OPERATION',
        'Original scroll distance requires its controlled-object/stat owner',
      )
    const value = synchronousFinalization(host.read(execution.draft!), 'Scroll-distance read')
    if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
      throw new ScriptError('INVALID_EFFECT', 'Original scroll distance must be signed32')
    return value
  }
  const isInDialogue = (target: ScriptObject | null): boolean => {
    const object = singleObject(target),
      type = object && typeof object.type === 'string' ? originalObjectTypeId(object.type) : null
    if (!object || type === null)
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Dialogue state requires a nonnull original object type')
    const host = self.host.dialogueState
    if (type === 16) {
      if (typeof host?.npcInterlocutor !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original NPC dialogue state is unavailable')
      const id: unknown = synchronousFinalization(
        host.npcInterlocutor(object.id, execution.draft!),
        'NPC dialogue state',
      )
      if (id !== null && (typeof id !== 'string' || id.length === 0))
        throw new ScriptError('INVALID_STATE', 'NPC dialogue state requires a stable interlocutor ID or null')
      return id !== null
    }
    //4451B0:1A delegates ALL non-NPC original types to460460. The installed
    // retail567400 callback reads the selected player's application flag;
    // offline567420 selects player0 independently of the operand's type.
    if (typeof host?.applicationState !== 'function')
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Original application dialogue state is unavailable')
    const value: unknown = synchronousFinalization(
      host.applicationState(object.id, execution.draft!),
      'Application dialogue state',
    )
    if (typeof value !== 'boolean')
      throw new ScriptError('INVALID_STATE', 'Application dialogue state requires an actual boolean')
    return value
  }
  const distanceBetween = (left: ScriptOperand | undefined, right: ScriptOperand | undefined): number => {
    //447220:47 resolves FIRST left, then FIRST right before441AE0 reads
    // either LOCATION. Keep detached identities across producer callbacks.
    const leftId = firstObject(left, 'distanceBetween')?.id ?? null,
      rightId = firstObject(right, 'distanceBetween')?.id ?? null
    if (leftId === null || rightId === null)
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Distance requires two nonnull native objects')
    // The initial stationary profile also rejects PC alias travel, whose
    // queued target may have a different spelling of the same native ID.
    if (execution.teleports.length !== 0)
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Distance requires a world without pending travel')
    const pose = (id: string): readonly [number, number] => {
      const at = execution.draft!.stationaryObjectPose(id).location
      if (
        !Array.isArray(at) ||
        at.length !== 2 ||
        !at.every(word => typeof word === 'number' && Number.isInteger(word) && word >= 0 && word <= 0xffffffff)
      )
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Distance requires unsigned DWORD tile coordinates')
      return at
    }
    const a = pose(leftId),
      b = pose(rightId)
    //4B96F0 returns unsigned64 abs/max. SCR71 passes EAX to44BB50,
    // retaining its low32 bits even above INT_MAX. No pixel or map scaling.
    return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) | 0
  }
  const resourceRead = (
    value: ScriptOperand | undefined,
    fatigue: boolean,
  ): Readonly<{ current: number; maximum: number }> =>
    nativeOperation(fatigue ? 'getFatiguePoints' : 'getHitPoints', fatigue ? 108 : 107, () => {
      const target = singleObject(value),
        resources = self.host.resources
      if (!resources || typeof resources.read !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Source resource reads are unavailable')
      const raw: unknown = synchronousFinalization(
        resources.read(target?.id ?? null, execution.draft!),
        'Resource reads',
      )
      if (raw === null)
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Source resources are unavailable for the selected target')
      const fields = ['hitPoints', 'maxHitPoints', 'fatiguePoints', 'maxFatigue'] as const
      if (
        !record(raw) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(raw)) ||
        Reflect.ownKeys(raw).length !== fields.length ||
        !fields.every(field => Object.hasOwn(raw, field))
      ) {
        throw new ScriptError('INVALID_STATE', 'Resource reads require exactly four own integer fields')
      }
      const values = fields.map(field => {
        const descriptor = Object.getOwnPropertyDescriptor(raw, field)!
        if (!Object.hasOwn(descriptor, 'value'))
          throw new ScriptError('INVALID_STATE', 'Resource fields must be own data')
        return integer(descriptor.value as number, -2147483648, 2147483647)
      })
      return Object.freeze({ current: values[fatigue ? 2 : 0]!, maximum: values[fatigue ? 3 : 1]! })
    })
  const resourceHeal = (value: ScriptOperand | undefined, amount: number, fatigue: boolean): void =>
    nativeOperation(fatigue ? 'healFatigue' : 'healHp', fatigue ? 76 : 75, () => {
      integer(amount, -2147483648, 2147483647)
      const target = singleObject(value),
        resources = self.host.resources
      const heal = fatigue ? resources?.healFatigue : resources?.healHp
      if (typeof heal !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Source resource healing is unavailable')
      const result: unknown = synchronousFinalization(
        heal.call(resources, target?.id ?? null, amount, execution.draft!),
        'Resource healing',
      )
      if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Resource healing must return no result')
    })
  const nativeSetTargets = (value: ScriptOperand | undefined, operation: string): readonly (string | null)[] => {
    const selection =
      value && typeof value === 'object' && 'kind' in value && value.kind === 'selection' ? value : null
    //13/14 append a possibly NULL subject; the current producer cannot
    // attest that tail. Do not silently omit an actual native target.
    if (selection?.selector === 13 || selection?.selector === 14)
      throw new ScriptError(
        'UNSUPPORTED_SELECTOR',
        `${operation} compound selectors13/14 require a nullable native tail`,
      )
    if (selection && !scalarObjectSelector(selection.selector)) {
      const objects = selection.objects,
        count = objects.length
      if (!Number.isInteger(count) || count < 0 || count > 100)
        throw new ScriptError('INVALID_OPERAND', `${operation} selection exceeds the native producer bound`)
      const targets: string[] = []
      for (let index = 0; index < count; index++) {
        const object = objects[index]
        if (!object || typeof object.id !== 'string')
          throw new ScriptError('INVALID_OPERAND', `${operation} selections require registered object identities`)
        targets.push(self.object(object.id, execution.draft)!.id)
      }
      return targets
    }
    return [singleObject(value)?.id ?? null]
  }
  const resourceDamage = (targetId: string | null, amount: number, damageType: ScriptDamageType): void => {
    const resources = self.host.resources,
      applyDamage = resources?.damage
    if (typeof applyDamage !== 'function')
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Source resource damage is unavailable')
    const result: unknown = synchronousFinalization(
      applyDamage.call(resources, targetId, amount, damageType, execution.draft!, lifecycleInvocation),
      'Resource damage',
    )
    if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Resource damage must return no result')
  }
  const damage = (target: ScriptObject | null, amount: number, damageType: ScriptDamageType): void =>
    nativeOperation('damage', 60, () => {
      const targetId = singleObject(target)?.id ?? null
      integer(amount, -2147483648, 2147483647)
      integer(damageType, 0, 4)
      resourceDamage(targetId, amount, damageType)
    })
  const readStat = (target: ScriptOperand | undefined, statId: number): number =>
    nativeOperation('getStat', 33, () => {
      integer(statId, -2147483648, 2147483647)
      const object = singleObject(target)
      if (!self.host.stats || typeof self.host.stats.read !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Effective source stats are unavailable')
      const result: unknown = synchronousFinalization(
        self.host.stats.read(object?.id ?? null, statId, execution.draft!),
        'Effective stat read',
      )
      if (result === null)
        throw new ScriptError(
          'UNSUPPORTED_OPERATION',
          `Effective source stat ${statId} is unavailable for the selected target`,
        )
      return integer(result as number, -2147483648, 2147483647)
    })
  const changeCritterEffect = (targetId: string | null, effectId: number, cause?: number): void => {
    const host = self.host.critterEffects,
      adding = cause !== undefined
    const operation = adding ? host?.add : host?.remove
    if (typeof operation !== 'function')
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Authoritative critter effects are unavailable for this world')
    const result: unknown = adding
      ? synchronousFinalization(host!.add(targetId, effectId, cause, execution.draft!), 'Critter effect installation')
      : synchronousFinalization(host!.remove(targetId, effectId, execution.draft!), 'Critter effect removal')
    if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Critter effect changes must return no result')
  }
  const addCritterEffect = (target: ScriptObject | null, effectId: number, cause: number): void =>
    nativeOperation('addEffect', 77, () => {
      const object = singleObject(target)
      integer(effectId, -0x80000000, 0x7fffffff)
      integer(cause, -0x80000000, 0x7fffffff)
      changeCritterEffect(object?.id ?? null, effectId, cause)
    })
  const removeCritterEffect = (target: ScriptObject | null, effectId: number): void =>
    nativeOperation('removeEffect', 78, () => {
      const object = singleObject(target)
      integer(effectId, -0x80000000, 0x7fffffff)
      changeCritterEffect(object?.id ?? null, effectId)
    })
  const technicalExpertise = (target: ScriptObject | null, discipline: number): number =>
    nativeOperation('technicalExpertise', undefined, () => {
      const object = singleObject(target)
      integer(discipline, 0, 7)
      const host = self.host.critterEffects
      if (typeof host?.expertise !== 'function')
        throw new ScriptError(
          'UNSUPPORTED_OPERATION',
          'Authoritative technical expertise is unavailable for this world',
        )
      return integer(
        synchronousFinalization(
          host.expertise(object?.id ?? null, discipline, execution.draft!),
          'Technical expertise',
        ) as number,
        -0x80000000,
        0x7fffffff,
      )
    })
  const callAttachedScript = (
    object: ScriptObject | null,
    point: number,
    entryLine: number,
    triggerer: ScriptObject | null,
  ): void => {
    //44B170 passes FIRST triggerer, FIRST attachee, NULL extra, point, entry
    // to441980. Dispatch from the current physical header, not the SCR template.
    integer(point, 0, 35)
    integer(entryLine, 0, 1000000)
    if (
      !object ||
      typeof object.type !== 'string' ||
      originalObjectTypeId(object.type) === null ||
      object.type === 'Trap' ||
      point === 1
    )
      throw new ScriptError(
        'UNSUPPORTED_OPERATION',
        'Attached script call requires a nonnull non-Trap target and a non-Use slot; native Use/trap dispatch owners are unavailable',
      )
    const proof = self.sourceSlot(object, point, execution)
    let current = candidate.attachments[proof.id]
    if (!current) {
      if (proof.initial.scriptId === null) return
      if (Object.keys(candidate.attachments).length >= MAX_ATTACHMENTS)
        throw new ScriptError('INVALID_ATTACHMENT', 'Too many script attachments')
      const definition = self.definition(proof.initial.scriptId),
        data = structuredClone(definition.attachmentSchema?.defaults ?? {})
      self.validateData(data, definition.attachmentSchema)
      current = {
        scriptId: proof.initial.scriptId,
        flags: proof.initial.flags,
        counters: [...proof.initial.counters],
        data,
      }
      planningSetAdd.call(nativePlanningAttachmentRows, current)
      candidate.attachments[proof.id] = current
    }
    if (!current.scriptId) return
    self.execute(
      self.invocation(
        {
          scriptId: current.scriptId,
          attachmentId: proof.id,
          attachmentPoint: point,
          entryLine,
          attacheeId: object.id,
          triggererId: triggerer?.id ?? null,
          extraId: null,
          playerId: invocation.playerId,
        },
        execution.draft,
      ),
      execution,
    )
  }
  const adjustItemPower = (
    base: number,
    item: ScriptOperand | undefined,
    target: ScriptOperand | undefined,
  ): number =>
    nativeOperation('getMagictechAdjustmentEx', 91, () => {
      integer(base, -2147483648, 2147483647)
      const sourceItem = singleObject(item),
        object = singleObject(target)
      if (!self.host.itemPower || typeof self.host.itemPower.effectiveness !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original item effectiveness is unavailable')
      const effectiveness: unknown = synchronousFinalization(
        self.host.itemPower.effectiveness(sourceItem?.id ?? null, object?.id ?? null, execution.draft!),
        'Item effectiveness read',
      )
      return originalAdjustedItemPower(base, integer(effectiveness as number, -2147483648, 2147483647))
    })
  const playEyeCandy = (target: ScriptOperand | undefined, definitionId: number): void =>
    nativeOperation('playScriptEyeCandy', 120, () => {
      integer(definitionId, -2147483648, 2147483647)
      const object = singleObject(target),
        host = self.host.eyeCandy
      if (!host || typeof host.play !== 'function')
        throw new ScriptError(
          'UNSUPPORTED_OPERATION',
          'Script operation playScriptEyeCandy is not implemented for this world',
        )
      const result: unknown = synchronousFinalization(
        host.play(object?.id ?? null, definitionId, execution.draft!),
        'Script eye candy',
      )
      if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Script eye candy must return no result')
    })
  const runTo = (object: ScriptObject | null, first: number, second: number): void =>
    nativeOperation('actionRunTo', 74, () => {
      integer(first, -0x80000000, 0x7fffffff)
      integer(second, -0x80000000, 0x7fffffff)
      const host = self.host.queuedMovement
      if (typeof host?.runTo !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original queued RunTo is unavailable for this world')
      const result: unknown = synchronousFinalization(
        host.runTo(object?.id ?? null, first, second, execution.draft!),
        'Queued RunTo',
      )
      if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Queued RunTo must return no result')
    })
  const markMapLocation = (target: ScriptOperand | undefined, areaId: number): void =>
    nativeOperation('markMapLocation', 49, () => {
      integer(areaId, -0x80000000, 0x7fffffff)
      const object = firstObject(target, 'markMapLocation'),
        service = self.host.campaign
      if (typeof service?.markMapLocation !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original map discovery is unavailable for this world')
      const result: unknown = synchronousFinalization(
        service.markMapLocation(object?.id ?? null, areaId, execution.draft!),
        'Original map discovery',
      )
      if (result !== undefined)
        throw new ScriptError('INVALID_EFFECT', 'Original map discovery must return no result')
    })
  const setWrittenStart = (object: ScriptObject | null, startLine: number): void =>
    nativeOperation('setWrittenStart', 94, () => {
      integer(startLine, -0x80000000, 0x7fffffff)
      if (!object)
        throw new ScriptError(
          'UNSUPPORTED_OPERATION',
          'Written start requires a nonnull native target; null-handle behavior is unverified',
        )
      const type = typeof object.type === 'string' ? originalObjectTypeId(object.type) : null
      if (type === null)
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Written start target has no original OBJ_F_TYPE')
      if (type !== 13) return
      const service = self.host.written
      if (typeof service?.setStart !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original Written field owner is unavailable')
      const result = synchronousFinalization(
        service.setStart(object.id, startLine, execution.draft!),
        'Written start write',
      )
      if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Written start write must return no result')
    })
  const showWritten = (kind: ScriptWrittenKind, target: ScriptOperand | undefined, startLine: number): void => {
    const operation =
        kind === 'book' ? 'writtenUiStartBook' : kind === 'image' ? 'writtenUiStartImage' : 'startWrittenUi',
      opcode = kind === 'book' ? 64 : kind === 'image' ? 65 : 114
    return nativeOperation(operation, opcode, () => {
      integer(startLine, -0x80000000, 0x7fffffff)
      const object = firstObject(target, operation),
        host = self.host.written
      if (typeof host?.prepare !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original written presentation is unavailable for this world')
      const result = synchronousFinalization(
        host.prepare(kind, startLine, object?.id ?? null, execution.draft!),
        'Written presentation',
      )
      if (result === null) return
      if (
        !object ||
        !result ||
        result.type !== 'written' ||
        result.targetId !== object.id ||
        typeof result.assetsIdentity !== 'string' ||
        !/^[a-f0-9]{64}$/.test(result.assetsIdentity)
      )
        throw new ScriptError('INVALID_EFFECT', 'Written presentation recipient or content identity differs')
      const document = readWrittenPresentationDocument(result.document)
      if (document.kind !== kind || (document.kind === 'image' ? document.imageId : document.startLine) !== startLine)
        throw new ScriptError('INVALID_EFFECT', 'Written presentation does not match its requested mode and row')
      if (execution.effects.filter(row => row.effect.type === 'written').length >= 64)
        throw new ScriptError('EXECUTION_LIMIT', 'Too many written presentations in one transaction')
      execution.effects.push({
        effect: { type: 'written', document, targetId: result.targetId, assetsIdentity: result.assetsIdentity },
        recipientId: object.id,
      })
    })
  }
  const hasItemNamed = (object: ScriptObject | null, nameId: number): boolean =>
    nativeOperation('objHasItemNamed', 17, () => {
      integer(nameId, -0x80000000, 0x7fffffff)
      const service = self.host.items
      if (typeof service?.hasNamed !== 'function')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original inventory NAME lookup is unavailable for this world')
      const found: unknown = synchronousFinalization(
        service.hasNamed(object?.id ?? null, nameId, execution.draft!),
        'Inventory NAME lookup',
      )
      if (typeof found !== 'boolean')
        throw new ScriptError('INVALID_STATE', 'Inventory NAME lookup must return an explicit boolean')
      return found
    })
  const campaign = () => {
    if (!self.host.campaign)
      throw new ScriptError('UNSUPPORTED_OPERATION', 'Source campaign services are unavailable')
    return self.host.campaign
  }
  const campaignPlayer = (value: ScriptOperand | undefined): string => {
    const target = requireObject(value)
    if (target.type !== 'Pc')
      throw new ScriptError('PLAYER_REQUIRED', 'Campaign character state requires a registered PC')
    return target.id
  }
  const campaignResult = <T>(result: T): T => {
    if (
      result !== null &&
      (typeof result === 'object' || typeof result === 'function') &&
      typeof Reflect.get(result, 'then') === 'function'
    ) {
      void Promise.resolve(result).catch(() => {})
      throw new ScriptError('INVALID_EFFECT', 'Campaign services must finish synchronously')
    }
    return result
  }
  const campaignWrite = (result: unknown): void => {
    if (campaignResult(result) !== undefined)
      throw new ScriptError('INVALID_EFFECT', 'Campaign mutations must return no result')
  }
  const campaignBoolean = (result: unknown): boolean => {
    const value = campaignResult(result)
    if (typeof value !== 'boolean')
      throw new ScriptError('INVALID_STATE', 'Campaign knowledge must be an explicit boolean')
    return value
  }
  const critterBoolean = (result: unknown): boolean => {
    if (
      result !== null &&
      (typeof result === 'object' || typeof result === 'function') &&
      typeof Reflect.get(result, 'then') === 'function'
    ) {
      void Promise.resolve(result).catch(() => {})
      throw new ScriptError('INVALID_EFFECT', 'Original critter conditions must finish synchronously')
    }
    if (typeof result !== 'boolean')
      throw new ScriptError('INVALID_STATE', 'Original critter conditions require an explicit boolean')
    return result
  }
  const game: ServerGameApi = {
    actions: {} as ServerGameApi['actions'],
    conditions: {} as ServerGameApi['conditions'],
    showBook: (target, row) => showWritten('book', target, row),
    showImage: (target, row) => showWritten('image', target, row),
    showPlaque: (target, row) => showWritten('plaque', target, row),
    setWrittenStart: (target, row) =>
      nativeOperation('setWrittenStart', 94, () => setWrittenStart(firstObject(target, 'setWrittenStart'), row)),
    writtenStart: target =>
      lifecycle(() => {
        const object = firstObject(target, 'writtenStart')
        if (!object || object.type !== 'Written') return null
        const service = self.host.written
        if (typeof service?.readStart !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original Written field owner is unavailable')
        return integer(
          synchronousFinalization(service.readStart(object.id, execution.draft!), 'Written start read'),
          -0x80000000,
          0x7fffffff,
        )
      }),
    markMapLocation: (target, areaId) => markMapLocation(target, areaId),
    hasItemNamed: (holder, nameId) => hasItemNamed(singleObject(holder), nameId),
    createNewspaper: (articleId, mapId, location) =>
      lifecycle(() => {
        const creationSource: SourceLocation = {
          scriptId: source.scriptId,
          line: source.line,
          operation: 'createNewspaper',
        }
        execution.source = creationSource
        try {
          integer(articleId, -0x80000000, 0x7fffffff)
          if (
            typeof mapId !== 'string' ||
            !mapId ||
            mapId.length > 1024 ||
            unsafeKey(mapId) ||
            /[\u0000-\u001f]/.test(mapId) ||
            !Array.isArray(location) ||
            location.length !== 2
          )
            throw new ScriptError('INVALID_OPERAND', 'Invalid newspaper creation destination')
          const x = Object.getOwnPropertyDescriptor(location, '0'),
            y = Object.getOwnPropertyDescriptor(location, '1')
          if (
            !x ||
            !('value' in x) ||
            !y ||
            !('value' in y) ||
            !Number.isSafeInteger(x.value) ||
            x.value < 0 ||
            x.value > 0x7fffffff ||
            !Number.isSafeInteger(y.value) ||
            y.value < 0 ||
            y.value > 0x7fffffff
          )
            throw new ScriptError('INVALID_OPERAND', 'Invalid newspaper creation coordinates')
          const destination = Object.freeze([x.value, y.value]) as readonly [number, number],
            host = self.host.newspapers
          if (typeof host?.create !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Newspaper creation is unavailable')
          const id = synchronousFinalization(
            host.create(articleId, mapId, destination, execution.draft!, lifecycleInvocation),
            'Newspaper creation',
          )
          if (typeof id !== 'string' || !id || id.length > 1024 || unsafeKey(id) || /[\u0000-\u001f]/.test(id))
            throw new ScriptError('INVALID_EFFECT', 'Newspaper creation must synchronously return an object identity')
          const object = self.object(id, execution.draft)
          if (
            !object ||
            object.type !== 'Written' ||
            object.prototype !== 14084 ||
            object.mapId !== mapId ||
            !object.location ||
            object.location[0] !== destination[0] ||
            object.location[1] !== destination[1]
          )
            throw new ScriptError('INVALID_EFFECT', 'Created newspaper does not match its staged destination')
          return object
        } catch (error) {
          throw self.diagnostic(error, creationSource)
        }
      }),
    createContainer: (basicPrototypeId, mapId, location) =>
      lifecycle(() => {
        // This readable API has no original SCR opcode. Name its own diagnostic
        // even when a caller previously used an opcode-bearing ctx.at marker.
        const creationSource: SourceLocation = {
          scriptId: source.scriptId,
          line: source.line,
          operation: 'createContainer',
        }
        execution.source = creationSource
        try {
          if (
            !Number.isSafeInteger(basicPrototypeId) ||
            basicPrototypeId < 1 ||
            basicPrototypeId > 2147483647 ||
            typeof mapId !== 'string' ||
            !mapId ||
            mapId.length > 1024 ||
            unsafeKey(mapId) ||
            /[\u0000-\u001f]/.test(mapId) ||
            !Array.isArray(location) ||
            location.length !== 2
          )
            throw new ScriptError('INVALID_OPERAND', 'Invalid container creation destination or prototype')
          const x = Object.getOwnPropertyDescriptor(location, '0'),
            y = Object.getOwnPropertyDescriptor(location, '1')
          if (
            !x ||
            !('value' in x) ||
            !y ||
            !('value' in y) ||
            !Number.isSafeInteger(x.value) ||
            x.value < 0 ||
            x.value > 2147483647 ||
            !Number.isSafeInteger(y.value) ||
            y.value < 0 ||
            y.value > 2147483647
          )
            throw new ScriptError('INVALID_OPERAND', 'Invalid container creation coordinates')
          if (!self.host.containers || typeof self.host.containers.create !== 'function')
            throw new ScriptError('UNSUPPORTED_OPERATION', 'Container creation is unavailable')
          const destination = Object.freeze([x.value, y.value]) as readonly [number, number]
          const id: unknown = self.host.containers.create(
            basicPrototypeId,
            mapId,
            destination,
            execution.draft!,
            lifecycleInvocation,
          )
          if (
            id !== null &&
            (typeof id === 'object' || typeof id === 'function') &&
            typeof Reflect.get(id, 'then') === 'function'
          )
            void Promise.resolve(id).catch(() => {})
          if (typeof id !== 'string' || !id || id.length > 1024 || unsafeKey(id) || /[\u0000-\u001f]/.test(id))
            throw new ScriptError('INVALID_EFFECT', 'Container creation must synchronously return an object identity')
          const object = self.object(id, execution.draft)
          if (
            !object ||
            object.type !== 'Container' ||
            object.mapId !== mapId ||
            !object.location ||
            object.location.length !== 2 ||
            object.location[0] !== destination[0] ||
            object.location[1] !== destination[1]
          )
            throw new ScriptError('INVALID_EFFECT', 'Created Container does not match its staged destination')
          return object
        } catch (error) {
          throw self.diagnostic(error, creationSource)
        }
      }),
    destroy,
    destroyItemNamed: (name, owner) => destroyNamed(name, owner, true),
    transferItemNamed: (name, from, to) => transferNamed(name, from, to, true),
    goldAmount,
    hasGold: (target, amount) =>
      lifecycle(() => {
        integer(amount, -2147483648, 2147483647)
        return target !== null && goldAmount(target) >= amount
      }),
    adjustGold,
    ammunitionAmount: (target, type) =>
      ammunitionOperation('ammunitionAmount', () => {
        const kind = ammunitionType(type),
          actor = requireObject(target),
          host = self.host.ammunition
        if (!host || typeof host.amount !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Ammunition reads are unavailable')
        const amount = synchronousFinalization(host.amount(actor.id, kind, execution.draft!), 'Ammunition reads')
        return integer(amount, 0, 2147483647)
      }),
    consumeAmmunition: (weapon, actor, count = 1) => consumeAmmunition(weapon, actor, count, false),
    discardAmmunition: (weapon, actor) => consumeAmmunition(weapon, actor, 0, true),
    transferAmmunition: (from, to, amount, type) =>
      ammunitionOperation('transferAmmunition', () => {
        integer(amount, 0, 2147483647)
        const kind = ammunitionType(type),
          sourceId = singleObject(from)?.id ?? null,
          destinationId = singleObject(to)?.id ?? null
        const host = self.host.ammunition
        if (!host || typeof host.transfer !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Ammunition transfers are unavailable')
        return ammunitionBoolean(
          host.transfer(sourceId, destinationId, amount, kind, execution.draft!, lifecycleInvocation),
        )
      }),
    hitPoints: target => resourceRead(target, false),
    fatiguePoints: target => resourceRead(target, true),
    setRotation: (target, direction) =>
      nativeOperation('setRotation', 133, () => {
        if (!target) throw new ScriptError('UNSUPPORTED_OPERATION', 'Original NULL object rotation is unsupported')
        int32(direction)
        const service = self.host.objectRotation
        if (typeof service?.set !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original object rotation is unavailable for this world')
        const result: unknown = synchronousFinalization(
          service.set(target.id, direction, execution.draft!),
          'Object rotation',
        )
        if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Object rotation must return no result')
      }),
    healHp: (target, amount) => resourceHeal(target, amount, false),
    healFatigue: (target, amount) => resourceHeal(target, amount, true),
    damage,
    stat: (target, statId) => readStat(target, statId),
    addEffect: (target, effectId, cause) => addCritterEffect(target, effectId, cause),
    removeEffect: (target, effectId) => removeCritterEffect(target, effectId),
    technicalExpertise: (target, discipline) => technicalExpertise(target, discipline),
    adjustItemPower: (value, item, target) => adjustItemPower(value, item, target),
    playEyeCandy: (target, definitionId) => playEyeCandy(target, definitionId),
    transferGold: (from, to, amount) =>
      lifecycle(() => {
        integer(amount, 0, 2147483647)
        const payer = requireObject(from),
          recipient = requireObject(to)
        if (amount === 0) return
        if (!self.host.currency) throw new ScriptError('UNSUPPORTED_OPERATION', 'Gold inventory is unavailable')
        if (
          self.host.currency.transfer(payer.id, recipient.id, amount, execution.draft!, lifecycleInvocation) !==
          undefined
        )
          throw new ScriptError('INVALID_EFFECT', 'Gold transfer must finish synchronously without a result')
      }),
    storyState: () => lifecycle(() => integer(campaignResult(campaign().storyState(execution.draft)), 0, 2147483647)),
    advanceStory: value =>
      lifecycle(() => {
        integer(value, -2147483648, 2147483647)
        campaignWrite(campaign().advanceStory(value, execution.draft!))
      }),
    questState: (player, questId) =>
      lifecycle(() => {
        integer(questId, 0, 2147483647)
        const id = player === null ? null : campaignPlayer(player)
        return integer(campaignResult(campaign().questState(id, questId, execution.draft)), 0, 6)
      }),
    advanceQuest: (player, questId, state) =>
      lifecycle(() => {
        integer(questId, 0, 2147483647)
        integer(state, 0, 6)
        campaignWrite(campaign().advanceQuest(campaignPlayer(player), questId, state, execution.draft!))
      }),
    setQuestState: (target, questId, state) =>
      lifecycle(() => {
        integer(questId, 0, 2147483647)
        integer(state, 0, 6)
        const object = singleObject(target),
          capability = campaign(),
          set = capability.setQuestState
        if (typeof set !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original script quest transitions are unavailable')
        campaignWrite(set.call(capability, object?.id ?? null, questId, state, execution.draft!, lifecycleInvocation))
      }),
    grantFatePoint: target =>
      lifecycle(() => {
        const object = singleObject(target)
        if (object?.type !== 'Pc') return
        const capability = campaign(),
          grant = capability.grantFatePoint
        if (typeof grant !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original script Fate awards are unavailable')
        campaignWrite(grant.call(capability, object.id, execution.draft!))
      }),
    hasReputation: (target, reputationId) =>
      lifecycle(() => {
        integer(reputationId, -0x80000000, 0x7fffffff)
        const object = singleObject(target),
          capability = self.host.actorMetadata
        if (!object || typeof capability?.hasReputation !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original object reputation is unavailable')
        return critterBoolean(capability.hasReputation(object.id, reputationId, execution.draft!))
      }),
    setStandpoint: (target, kind, location) =>
      lifecycle(() => {
        if ((kind !== 'day' && kind !== 'night') || !Array.isArray(location) || location.length !== 2)
          throw new ScriptError('INVALID_OPERAND', 'Expected a day/night standpoint and [x,y] tile')
        const first = integer(location[1], -0x80000000, 0x7fffffff),
          second = integer(location[0], -0x80000000, 0x7fffffff),
          object = requireObject(target),
          capability = self.host.actorMetadata
        if (typeof capability?.setStandpoint !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Original NPC standpoints are unavailable')
        const result: unknown = capability.setStandpoint(object.id, kind, first, second, execution.draft!)
        if (result !== undefined) {
          if (
            result &&
            (typeof result === 'object' || typeof result === 'function') &&
            typeof Reflect.get(result, 'then') === 'function'
          )
            void Promise.resolve(result).catch(() => {})
          throw new ScriptError('INVALID_EFFECT', 'Standpoint writes must finish synchronously without a result')
        }
      }),
    runTo: (target, location) =>
      nativeOperation('actionRunTo', 74, () => {
        if (!Array.isArray(location) || location.length !== 2)
          throw new ScriptError('INVALID_OPERAND', 'Expected RunTo [x,y] tile coordinates')
        const object = singleObject(target)
        runTo(object, location[1], location[0])
      }),
    knowsRumor: (player, rumorId) =>
      lifecycle(() => {
        integer(rumorId, 0, 2147483647)
        return campaignBoolean(campaign().knowsRumor(campaignPlayer(player), rumorId, execution.draft))
      }),
    learnRumor: (player, rumorId) =>
      lifecycle(() => {
        integer(rumorId, 0, 2147483647)
        campaignWrite(campaign().learnRumor(campaignPlayer(player), rumorId, execution.draft!))
      }),
    areaKnown: (player, areaId) =>
      lifecycle(() => {
        integer(areaId, 0, 2147483647)
        return campaignBoolean(campaign().areaKnown(campaignPlayer(player), areaId, execution.draft))
      }),
    revealArea: (player, areaId) =>
      lifecycle(() => {
        integer(areaId, 0, 2147483647)
        campaignWrite(campaign().revealArea(campaignPlayer(player), areaId, execution.draft!))
      }),
    skillTraining: (player, skillId) =>
      lifecycle(() => {
        integer(skillId, 0, 11)
        return integer(
          campaignResult(campaign().skillTraining(campaignPlayer(player), skillId, execution.draft)),
          0,
          3,
        )
      }),
    train: (player, skillId, tier) =>
      lifecycle(() => {
        integer(skillId, 0, 11)
        integer(tier, 0, 3)
        campaignWrite(campaign().train(campaignPlayer(player), skillId, tier, execution.draft!))
      }),
    isDestroyed: target =>
      lifecycle(() => {
        const resolved = singleObject(target)
        if (!resolved) return false
        if (!self.host.items || typeof self.host.items.isDestroyed !== 'function')
          throw new ScriptError('UNSUPPORTED_OPERATION', 'Object destruction state is unavailable')
        const destroyed = self.host.items.isDestroyed(resolved.id, execution.draft)
        if (typeof destroyed !== 'boolean') throw new ScriptError('INVALID_STATE', 'Invalid object destruction state')
        return destroyed
      }),
    distanceBetween: (left, right) => nativeOperation('distanceBetween', 71, () => distanceBetween(left, right)),
    toggleOff,
    isOff: object => off(requireObject(object)),
    teleport: (target, mapId, location) => teleport(target, mapId, location, 'runtime'),
    isNamed: (object, nameId) => {
      if (!self.host.isNamed) throw new ScriptError('UNSUPPORTED_OPERATION', 'Object names are unavailable')
      return self.host.isNamed(requireObject(object).id, integer(nameId))
    },
    leaderId: object => {
      const target = requireObject(object)
      if (target.type !== 'Npc') return null
      if (!self.host.party) throw new ScriptError('UNSUPPORTED_OPERATION', 'Party membership is unavailable')
      const leaderId = self.host.party.leaderId(target.id)
      const leader = leaderId === null ? null : self.object(leaderId, execution.draft)
      if (leaderId !== null && leader?.type !== 'Pc' && leader?.type !== 'Npc')
        throw new ScriptError('INVALID_STATE', 'NPC leader is not a registered critter')
      return leaderId
    },
    isJilted: object => {
      const target = requireObject(object)
      if (target.type !== 'Npc') return false
      if (!self.host.party) throw new ScriptError('UNSUPPORTED_OPERATION', 'Party membership is unavailable')
      const jilted = self.host.party.isJilted(target.id)
      if (typeof jilted !== 'boolean') throw new ScriptError('INVALID_STATE', 'Invalid party jilted state')
      return jilted
    },
    startDialogue: entryLine => {
      // Original action4 skips presentation for non-PC triggerers. A missing
      // supported host for a PC is a fault rather than an invisible success.
      const player = self.object(invocation.triggererId, execution.draft)
      if (player?.type !== 'Pc') return
      const npc = self.object(invocation.attacheeId, execution.draft)
      if (!npc || npc.type !== 'Npc')
        throw new ScriptError('UNSUPPORTED_OPERATION', 'This dialogue requires an NPC speaker')
      if (!self.host.prepareDialogues)
        throw new ScriptError('UNSUPPORTED_OPERATION', 'Original dialogue is unavailable')
      if (execution.dialogues.length)
        throw new ScriptError('INVALID_EFFECT', 'Only one conversation may be opened per transaction')
      execution.dialogues.push({
        dialogueId: definition.id,
        entryLine: integer(entryLine, 0, 2147483647),
        npcId: npc.id,
        playerId: player.id,
        source: { ...source },
        ...(invocation.attachmentId === undefined ? {} : { attachmentId: invocation.attachmentId }),
        ...(invocation.attachmentPoint === undefined ? {} : { attachmentPoint: invocation.attachmentPoint }),
      })
    },
    scrollDistance: () => nativeOperation('getScrollDistance', 90, readScrollDistance),
    queueNewspaper: (articleId: number, priority = false) =>
      nativeOperation('queueNewspaper', 85, () => queueNewspaper(articleId, priority)),
    isInDialogue: target => nativeOperation('objIsInDialog', 26, () => isInDialogue(target)),
    loopFor: resolve =>
      lifecycle<ScriptFlow>(() => {
        loopOpcode(18)
        if (loop) return { kind: 'next' }
        const start = source.line + 1
        if (typeof resolve !== 'function') throw new ScriptError('INVALID_OPERAND', 'Loop operand must be lazy')
        const value: unknown = resolve()
        if (
          value &&
          (typeof value === 'object' || typeof value === 'function') &&
          typeof Reflect.get(value, 'then') === 'function'
        ) {
          void Promise.resolve(value).catch(() => {})
          throw new ScriptError('INVALID_OPERAND', 'Loop operand must finish synchronously')
        }
        const values = selectedObjects(value as ScriptOperand)
        // Native producers use a100-element prefix, with a possible appended
        // scalar in compound selectors. The genuine host owns their ordering.
        if (values.length > 101)
          throw new ScriptError('INVALID_OPERAND', 'Loop selection exceeds the native producer bound')
        const captured = Object.freeze(values.map(value => (value === null ? null : singleObject(value))))
        if (!captured.length) return scanLoopEnd(start)
        loop = { start, index: 0, values: captured }
        loopFocus = captured[0]!
        return { kind: 'next' }
      }),
    loopEnd: () =>
      lifecycle<ScriptFlow>(() => {
        loopOpcode(19)
        if (!loop) return { kind: 'next' }
        loop.index++
        if (loop.index >= loop.values.length) {
          loop = undefined
          return { kind: 'next' }
        }
        loopFocus = loop.values[loop.index]!
        return { kind: 'jump-line', line: loop.start }
      }),
    loopBreak: () =>
      lifecycle<ScriptFlow>(() => {
        loopOpcode(20)
        if (!loop) return { kind: 'next' }
        const start = loop.start
        loop = undefined
        return scanLoopEnd(start)
      }),
    select,
    call: (scriptId, entryLine = 0, overrides) => {
      self.execute(
        self.invocation(
          { scriptId, entryLine, attachmentPoint: invocation.attachmentPoint, ...targets(overrides) },
          execution.draft,
        ),
        execution,
      )
    },
    callAttachedScript: (target, point, entryLine, triggerer) =>
      nativeOperation('callScriptEx', 81, () =>
        callAttachedScript(singleObject(target), point, entryLine, singleObject(triggerer)),
      ),
    schedule,
    cancelScheduled: id => {
      // Executable scripts can cancel SCR callbacks only. The shared call:N
      // sequence must not grant access to trusted native events by guessing
      // an adjacent ID.
      candidate.scheduled = candidate.scheduled.filter(call => !(call.invocation !== undefined && call.id === id))
    },
    random: (min, max) => self.random(candidate, min, max),
    changeScript: (target, point, scriptId) => execution.operation!(() => changeScript(target, point, scriptId)),
  }
  const attachmentContext: AttachmentContext = {
    id: invocation.attachmentId ?? '',
    data: binding.data,
    flag: id => {
      slot(id, 31)
      return self.reference(
        () => (binding.flags >>> id) & 1,
        value => {
          integer(value, 0, 1)
          binding.flags = ((binding.flags & ~(1 << id)) | (value << id)) >>> 0
        },
      )
    },
    counter: id => {
      slot(id, 3)
      return self.reference(
        () => binding.counters[id],
        value => {
          binding.counters[id] = int32(value) & 0xff
        },
      )
    },
    remove: () => {
      replacement = ''
    },
    replace: id => {
      self.definition(id)
      replacement = id
    },
  }
  const context: ServerScriptContext = {
    realm: 'server',
    source,
    shared: self.stateNamespace(candidate.shared, moduleId, self.symbols, 'shared'),
    get player() {
      return playerState(invocation.playerId)
    },
    attachment: attachmentContext,
    data: self.data(candidate.data, definition.id, definition.dataSchema),
    triggerer: self.object(invocation.triggererId, execution.draft),
    attachee: self.object(invocation.attacheeId, execution.draft),
    extra: self.object(invocation.extraId, execution.draft),
    playerObject: self.object(invocation.playerId, execution.draft),
    locals: { numbers: numberRefs, objects: objectRefs },
    localNumber: index => numberRefs[slot(index, 9)],
    localObject: index => objectRefs[slot(index, 9)],
    playerState: selector => {
      const values = select(selector)
      if (values.objects.length !== 1)
        throw new ScriptError('PLAYER_REQUIRED', 'PC state requires exactly one selected object')
      return playerState(values.objects[0].id)
    },
    number: value => number(value),
    object: value => singleObject(value),
    game,
    ui: {
      message: (text, targetId = invocation.playerId ?? undefined) => {
        validateMessage(text, targetId)
        if (execution.effects.length >= 1000) throw new ScriptError('INVALID_EFFECT', 'Too many script messages')
        if (targetId !== undefined) self.object(targetId, execution.draft)
        execution.effects.push({
          effect: { type: 'message', text, ...(targetId ? { targetId } : {}) },
          recipientId: invocation.playerId,
        })
      },
    },
    at: (line, operation, opcode) => {
      integer(line, 0, 1000000)
      if (opcode !== undefined) integer(opcode)
      source.line = line
      source.operation = operation
      source.opcode = opcode
      execution.source = { ...source }
    },
  }
  const unsupported = (name: string): never => {
    context.at(source.line, name, source.opcode)
    throw new ScriptError('UNSUPPORTED_OPERATION', `Script operation ${name} is not implemented`, { ...source })
  }
  const actions = game.actions as Record<ActionName, (...args: ScriptOperand[]) => void>
  for (const name of actionNames)
    actions[name] = (...args) => {
      context.at(source.line, name, actionNames.indexOf(name))
      switch (name) {
        case 'doNothing':
          return
        case 'actionUseItem':
          return nativeOperation('actionUseItem', 79, () => {
            //447220:4F captures all three FIRST handles before evaluating the
            //two numbers. Later producers must not change an earlier identity.
            const actorId = firstObject(args[0], 'actionUseItem')?.id ?? null,
              itemId = firstObject(args[1], 'actionUseItem')?.id ?? null,
              targetId = firstObject(args[2], 'actionUseItem')?.id ?? null,
              skill = number(args[3]),
              adjustment = number(args[4])
            integer(skill, -0x80000000, 0x7fffffff)
            integer(adjustment, -0x80000000, 0x7fffffff)
            //4352C0 returns before admission when the third handle is NULL.
            if (targetId === null) return
            const host = self.host.queuedItemUse
            if (typeof host?.useItem !== 'function')
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Original queued item use is unavailable for this world')
            const result: unknown = synchronousFinalization(
              host.useItem(actorId, itemId, targetId, skill, adjustment, execution.draft!),
              'Queued item use',
            )
            if (result !== undefined) throw new ScriptError('INVALID_EFFECT', 'Queued item use must return no result')
          })
        case 'setRotation':
          return game.setRotation(firstObject(args[0], 'setRotation'), number(args[1]))
        case 'toggleOpenClosed':
          return nativeOperation('toggleOpenClosed', 88, () => {
            //447220:58 resolves FIRST, then reads actual OBJ_F_TYPE. Portal
            //4EEF80/4F08F0 finishes the frame change immediately; it does not
            //queue Use38 or dispatch a Use script. Container frames are separate.
            const target = firstObject(args[0], 'toggleOpenClosed')
            if (!target) throw new ScriptError('UNSUPPORTED_OPERATION', 'Toggle NULL object is unsupported')
            const type = typeof target.type === 'string' ? originalObjectTypeId(target.type) : null
            if (type === null)
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Toggle requires an original object type')
            if (type === 2)
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Container frame toggle is not implemented')
            if (type !== 1) return
            const host = self.host.portalFrames
            if (typeof host?.togglePortal !== 'function')
              throw new ScriptError(
                'UNSUPPORTED_OPERATION',
                'Original Portal frame toggle is unavailable for this world',
              )
            const result: unknown = synchronousFinalization(
              host.togglePortal(target.id, execution.draft!),
              'Portal frame toggle',
            )
            if (result !== undefined)
              throw new ScriptError('INVALID_EFFECT', 'Portal frame toggle must return no result')
          })
        case 'playSoundScheme':
          return lifecycle(() => {
            const music = number(args[0]),
              ambient = number(args[1]),
              player = self.object(invocation.playerId, execution.draft),
              service = self.host.soundSchemes
            if (!player || player.type !== 'Pc' || !player.mapId || !service)
              throw new ScriptError(
                'UNSUPPORTED_OPERATION',
                'Sound schemes require a registered player and world sound catalog',
              )
            const catalogId: unknown = synchronousFinalization(
              service.select(music, ambient, execution.draft!),
              'Sound scheme selection',
            )
            if (typeof catalogId !== 'string' || !/^[a-f0-9]{64}$/.test(catalogId))
              throw new ScriptError('INVALID_EFFECT', 'Sound scheme catalog identity is invalid')
            if (execution.effects.length >= 1000)
              throw new ScriptError('INVALID_EFFECT', 'Too many script presentations')
            execution.effects.push({
              effect: { type: 'sound-scheme', music, ambient, catalogId, targetId: player.id, mapId: player.mapId },
              recipientId: player.id,
            })
          })
        case 'destroy':
          return destroy(args[0])
        case 'destroyItemNamed':
          return destroyNamed(args[0], args[1])
        case 'transferItem':
          return transferNamed(args[0], args[1], args[2])
        case 'adjustGold':
          return lifecycle(() => adjustGold(args[0], number(args[1])))
        //447220 SCR34 reads OBJ_F_TYPE14F through44B960's FIRST producer
        // handle. Resolve the registered host view; supplied object metadata
        // cannot spoof a type. NULL has no admitted native allocation here.
        case 'getObjectType':
          return nativeOperation('getObjectType', 34, () => {
            const object = firstObject(args[0], 'getObjectType')
            if (!object)
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Object type read requires a nonnull native object')
            const type = typeof object.type === 'string' ? originalObjectTypeId(object.type) : null
            if (type === null)
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Selected object has no original OBJ_F_TYPE')
            write(args[1], type)
          })
        case 'distanceBetween':
          return nativeOperation('distanceBetween', 71, () => write(args[2], distanceBetween(args[0], args[1])))
        case 'queueNewspaper':
          return nativeOperation('queueNewspaper', 85, () => queueNewspaper(number(args[0]), number(args[1]) !== 0))
        //447220 evaluates the signed row before44B960 FIRST recipient.
        case 'writtenUiStartBook':
          return nativeOperation('writtenUiStartBook', 64, () => showWritten('book', args[1], number(args[0])))
        case 'writtenUiStartImage':
          return nativeOperation('writtenUiStartImage', 65, () => showWritten('image', args[1], number(args[0])))
        case 'startWrittenUi':
          return nativeOperation('startWrittenUi', 114, () => showWritten('plaque', args[1], number(args[0])))
        //447220/94 resolves FIRST before evaluating the number, then tests TYPE.
        case 'setWrittenStart':
          return nativeOperation('setWrittenStart', 94, () => {
            const object = firstObject(args[0], 'setWrittenStart'),
              startLine = number(args[1])
            return setWrittenStart(object, startLine)
          })
        //447220:31 evaluates its number first, then44B960 FIRST object. Native
        //4CAFD0/4CAF50 own the PC/control guards and prior-discovery check.
        case 'markMapLocation':
          return nativeOperation('markMapLocation', 49, () => {
            const area = number(args[0])
            return markMapLocation(args[1], area)
          })
        case 'getScrollDistance':
          return nativeOperation('getScrollDistance', 90, () => write(args[0], readScrollDistance()))
        case 'getStat':
          return lifecycle(() => write(args[2], readStat(args[1], number(args[0]))))
        case 'addEffect':
          return nativeOperation('addEffect', 77, () => {
            //447220/77 creates the whole producer before evaluating ID/cause.
            // Snapshot identities before earlier actors can change later ones.
            const targets = nativeSetTargets(args[0], 'addEffect'),
              effectId = number(args[1]),
              cause = number(args[2])
            for (const targetId of targets) changeCritterEffect(targetId, effectId, cause)
          })
        case 'removeEffect':
          return nativeOperation('removeEffect', 78, () => {
            const targets = nativeSetTargets(args[0], 'removeEffect'),
              effectId = number(args[1])
            for (const targetId of targets) changeCritterEffect(targetId, effectId)
          })
        case 'getMagictechAdjustmentEx':
          return lifecycle(() => write(args[3], adjustItemPower(number(args[0]), args[1], args[2])))
        case 'floatLine':
          return floatLine(args[0] as ScriptFloatingSpeechOperand, args[1] as ScriptFloatingSpeechOperand)
        case 'playScriptEyeCandy':
          return lifecycle(() => {
            const definitionId = number(args[0]),
              selected = args[1]
            const values = selectedObjects(selected)
            for (const value of values) playEyeCandy(value, definitionId)
          })
        case 'damage':
          return nativeOperation('damage', 60, () => {
            // Native4489F9 resolves the whole selection before both numeric
            // operands. Keep detached IDs across earlier targets' hook effects.
            const targets = nativeSetTargets(args[0], 'Damage'),
              amount = number(args[1]),
              damageType = number(args[2])
            integer(damageType, 0, 4)
            for (const targetId of targets) resourceDamage(targetId, amount, damageType as ScriptDamageType)
          })
        case 'healHp':
        case 'healFatigue':
          return lifecycle(() => {
            // Native75/76 evaluate the amount once, before walking the selected
            // object list. A scalar nil still reaches the trusted native host;
            // an empty quantified selection performs no calls.
            const amount = number(args[1]),
              selected = args[0]
            const values = selectedObjects(selected)
            for (const value of values) {
              if (
                selected &&
                typeof selected === 'object' &&
                'kind' in selected &&
                selected.kind === 'selection' &&
                !scalarObjectSelector(selected.selector) &&
                (!value || typeof value.id !== 'string')
              )
                throw new ScriptError('INVALID_OPERAND', 'Resource selections require registered object identities')
              resourceHeal(value, amount, name === 'healFatigue')
            }
          })
        case 'getHitPoints':
        case 'getFatiguePoints':
          return lifecycle(() => {
            const value = resourceRead(args[0], name === 'getFatiguePoints')
            write(args[1], value.current)
            write(args[2], value.maximum)
          })
        // Primary00447220:42 writes the shared445090 getter to operand0;
        //43 passes numeric operand0 to the monotonic4450A0 setter. Other
        //campaign opcode layouts remain unsupported until separately proved.
        case 'getStoryState':
          return lifecycle(() => write(args[0], game.storyState()))
        case 'setStoryState':
          return lifecycle(() => game.advanceStory(number(args[0])))
        case 'dialog':
          return game.startDialogue(number(args[0]))
        case 'removeThisScript':
          return attachmentContext.remove()
        case 'changeThisScriptToScript':
          return attachmentContext.replace(`${moduleId}:${number(args[0])}`)
        case 'changeScript': {
          const target = requireObject(args[0]),
            point = number(args[1]),
            scriptNumber = number(args[2])
          if (scriptNumber === -1) return execution.operation!(() => changeScript(target, point, null, true))
          integer(scriptNumber, 0, 2147483647)
          return game.changeScript(target, point, scriptNumber === 0 ? null : `${moduleId}:${scriptNumber}`)
        }
        case 'setLocalFlag':
          attachmentContext.flag(number(args[0])).value = 1
          return
        case 'clearLocalFlag':
          attachmentContext.flag(number(args[0])).value = 0
          return
        case 'setGlobalFlag':
          context.shared.flag(number(args[0])).value = 1
          return
        case 'clearGlobalFlag':
          context.shared.flag(number(args[0])).value = 0
          return
        case 'assignNum':
          write(args[0], number(args[1]))
          return
        case 'add':
          write(args[0], (number(args[1]) + number(args[2])) | 0)
          return
        case 'subtract':
          write(args[0], (number(args[1]) - number(args[2])) | 0)
          return
        case 'multiply':
          write(args[0], Math.imul(number(args[1]), number(args[2])))
          return
        case 'divide': {
          const dividend = number(args[1]),
            divisor = number(args[2])
          // Original 004474F6 skips the destination write for a zero divisor;
          // 00447500/00447501 use CDQ + IDIV, not CE's mistaken addition.
          if (divisor === 0) return
          if (dividend === -2147483648 && divisor === -1)
            throw new ScriptError('ARITHMETIC_OVERFLOW', 'Signed division exceeds the 32-bit integer range')
          write(args[0], Math.trunc(dividend / divisor))
          return
        }
        case 'assignObj': {
          const ref = args[0]
          if (!ref || typeof ref !== 'object' || !('kind' in ref) || ref.kind !== 'object-reference')
            throw new ScriptError('INVALID_OPERAND', 'Object destination is not writable')
          ref.value = singleObject(args[1])
          return
        }
        case 'toggleState':
          for (const object of objectSet(args[0])) toggleOff(object)
          return
        case 'teleport':
          for (const object of objectSet(args[0]))
            teleport(object, number(args[1]), [number(args[2]), number(args[3])], 'original')
          return
        case 'random':
          write(args[2], game.random(number(args[0]), number(args[1])))
          return
        case 'setPcQuestState':
          return lifecycle(() => {
            const targets = selectedObjects(args[0]),
              questId = number(args[1]),
              state = number(args[2])
            for (const target of targets) game.setQuestState(target, questId, state)
          })
        case 'actionRunTo':
          return lifecycle(() => {
            const target = singleObject(args[0]),
              first = number(args[1]),
              second = number(args[2])
            runTo(target, first, second)
          })
        case 'setDayStandpoint':
        case 'setNightStandpoint':
          return lifecycle(() => {
            // Native 44B960 consumes one object. Multi-object and empty producers
            // remain unsupported until their original scalar semantics are proved.
            const target = singleObject(args[0]),
              first = number(args[1]),
              second = number(args[2]),
              capability = self.host.actorMetadata
            if (!target || typeof capability?.setStandpoint !== 'function')
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Original NPC standpoints are unavailable')
            const result: unknown = capability.setStandpoint(
              target.id,
              name === 'setDayStandpoint' ? 'day' : 'night',
              first,
              second,
              execution.draft!,
            )
            if (result !== undefined) {
              if (
                result &&
                (typeof result === 'object' || typeof result === 'function') &&
                typeof Reflect.get(result, 'then') === 'function'
              )
                void Promise.resolve(result).catch(() => {})
              throw new ScriptError('INVALID_EFFECT', 'Standpoint writes must finish synchronously without a result')
            }
          })
        case 'grantOneFatePoint':
          game.grantFatePoint(singleObject(args[0]))
          return
        case 'callScript': {
          for (const triggerer of objectSet(args[2]))
            for (const attachee of objectSet(args[3]))
              game.call(`${moduleId}:${number(args[0])}`, number(args[1]), {
                triggererId: triggerer.id,
                attacheeId: attachee.id,
                extraId: null,
              })
          return
        }
        case 'callScriptEx':
          return nativeOperation('callScriptEx', 81, () => {
            const target = firstObject(args[0], 'callScriptEx'),
              point = number(args[1]),
              entryLine = number(args[2]),
              triggerer = firstObject(args[3], 'callScriptEx')
            callAttachedScript(target, point, entryLine, triggerer)
          })
        // Original timeevent callbacks use SAP_USE and no extra object, even
        // when queued from a Heartbeat. Authored schedule() retains its caller.
        case 'callScriptIn':
          schedule(
            `${moduleId}:${number(args[0])}`,
            number(args[4]) * 8,
            number(args[1]),
            {
              triggererId: singleObject(args[2])?.id ?? null,
              attacheeId: singleObject(args[3])?.id ?? null,
              extraId: null,
            },
            1,
          )
          return
        default:
          return unsupported(name)
      }
    }
  const conditions = game.conditions as Record<ConditionName, (...args: ScriptOperand[]) => boolean>
  for (const name of conditionNames)
    conditions[name] = (...args) => {
      context.at(source.line, name, conditionNames.indexOf(name))
      switch (name) {
        case 'true':
          return true
        case 'eq':
          return number(args[0]) === number(args[1])
        case 'le':
          return number(args[0]) <= number(args[1])
        case 'localFlag':
          return attachmentContext.flag(number(args[0])).value === 1
        case 'globalFlag':
          return context.shared.flag(number(args[0])).value === 1
        case 'pcQuestState':
          return lifecycle(() => {
            const questId = number(args[1]),
              expected = number(args[2])
            //4C4CB0 uses the module ledger for every non-PC handle, including
            //NULL. Quantified empties still fail through objectCondition.
            return objectCondition(
              args[0],
              object => game.questState(object?.type === 'Pc' ? object : null, questId) === expected,
            )
          })
        case 'objHasReputation':
          return lifecycle(() => {
            const reputationId = number(args[1])
            return objectCondition(args[0], object => game.hasReputation(object, reputationId))
          })
        case 'objHasItemNamed':
          return nativeOperation('objHasItemNamed', 17, () => {
            //4451B0:11 captures the selection before its NAME number, then tests
            // every handle through462480. ANY/ALL both require a real match.
            let nameId = 0
            return objectCondition(
              args[0],
              object => hasItemNamed(object, nameId),
              () => {
                nameId = number(args[1])
                integer(nameId, -0x80000000, 0x7fffffff)
              },
            )
          })
        case 'objMetPcBefore':
          return lifecycle(() => {
            // Native condition10 resolves FIRST left, then FIRST right. Capture
            // each identity before the next producer can change its caller DTO.
            const leftId = firstObject(args[0], 'MetPcBefore')?.id ?? null,
              rightId = firstObject(args[1], 'MetPcBefore')?.id ?? null,
              read = self.host.metBefore
            if (typeof read !== 'function')
              throw new ScriptError('UNSUPPORTED_OPERATION', 'Original meeting memory is unavailable')
            return critterBoolean(read.call(self.host, leftId, rightId, execution.draft!))
          })
        case 'objFollowingPc': {
          const npc = singleObject(args[0]),
            leader = singleObject(args[1])
          // The executable compares the two handles directly, including null.
          return (npc ? game.leaderId(npc) : null) === (leader?.id ?? null)
        }
        case 'objIsInDialog':
          return nativeOperation('objIsInDialog', 26, () => objectCondition(args[0], isInDialogue))
        case 'objIsSwitchedOff':
        case 'objIsNamed':
        case 'hasGold':
        case 'objJilted': {
          return objectCondition(
            args[0],
            object =>
              object !== null &&
              (name === 'objIsSwitchedOff'
                ? off(object)
                : name === 'objJilted'
                  ? game.isJilted(object)
                  : name === 'hasGold'
                    ? goldAmount(object) >= number(args[1])
                    : game.isNamed(object, number(args[1]))),
          )
        }
        case 'objWithinRange':
          return lifecycle(() => {
            // Native4451B0:34 uses44B960's FIRST handle, never the ordinary
            // condition ANY/ALL aggregation. Unproved empty producer storage
            // and NULL LOCATION reads remain explicit unsupported branches.
            const targetId = firstObject(args[0], 'WithinRange')?.id ?? null
            // Native reads these three numbers after selecting/cleaning the
            // handle list, then reads the retained object's current LOCATION.
            const range = number(args[1]),
              rawX = number(args[2]),
              rawY = number(args[3])
            if (targetId === null)
              throw new ScriptError('UNSUPPORTED_OPERATION', 'WithinRange NULL LOCATION is unsupported')
            // This first profile intentionally refuses every pending teleport,
            // including a controlled-PC alias; do not hide travel under0/SourcePath.
            if (execution.teleports.length !== 0)
              throw new ScriptError('UNSUPPORTED_OPERATION', 'WithinRange requires a world without pending travel')
            const at = execution.draft!.stationaryObjectPose(targetId).location
            if (
              !Array.isArray(at) ||
              at.length !== 2 ||
              !at.every(word => typeof word === 'number' && Number.isInteger(word) && word >= 0 && word <= 0xffffffff)
            )
              throw new ScriptError('UNSUPPORTED_OPERATION', 'WithinRange requires unsigned DWORD tile coordinates')
            // Native signed32 packing sign-extends X before ORing the high
            // DWORD with Y. Runtime axes are [high,low];4B96F0 is unsigned tile
            // Chebyshev, compared inclusively against the signed range. No LOS,
            // viewport, object extent, map equality or pixel scaling is involved.
            const low = rawX >>> 0,
              high = (rawY | (rawX >> 31)) >>> 0
            return Math.max(Math.abs(at[0] - high), Math.abs(at[1] - low)) <= range
          })
        case 'objIsDead':
        case 'objHasSurrendered':
          return lifecycle(() =>
            objectCondition(args[0], object => {
              if (object === null) return name === 'objIsDead'
              if (name === 'objHasSurrendered' && object.type !== 'Npc') return false
              const capability = self.host.critterConditions
              const read = name === 'objIsDead' ? capability?.isDead : capability?.hasSurrendered
              if (typeof read !== 'function')
                throw new ScriptError('UNSUPPORTED_OPERATION', 'Original critter conditions are unavailable')
              return critterBoolean(read.call(capability, object.id, execution.draft!))
            }),
          )
        default:
          return unsupported(name)
      }
    }
  try {
    let line = invocation.entryLine ?? 0
    while (true) {
      if (++execution.steps > self.maxSteps)
        throw new ScriptError('SCRIPT_BUDGET', 'Script instruction budget exceeded')
      const handler: ServerHandler | undefined = definition.entryPoints[line]
      if (!handler) return false
      context.at(line)
      const result = handler(context)
      if (result === undefined || result.kind === 'next') {
        if (!own(definition.entryPoints, line + 1)) return finish(false)
        line++
        continue
      }
      if (result.kind === 'run-default') return finish(true)
      if (result.kind === 'skip-default') return finish(false)
      if (result.kind === 'jump-line') {
        if (result.line === -1) {
          if (!own(definition.entryPoints, line + 1)) return finish(false)
          line++
          continue
        }
        if (result.line === -2) return finish(false)
        if (result.line === -3) return finish(true)
        // Original 00444BD9 branches -4 straight to run-default, bypassing
        // the normal SF_AUTO_REMOVING branch at00444BEB.
        if (result.line === -4) return finish(true, false)
        if (!Number.isSafeInteger(result.line) || result.line < 0 || result.line > 1000000) return false
        line = result.line
        continue
      }
      if (result.kind === 'jump') {
        const entry = Object.entries(definition.entryPoints).find(([, fn]) => fn === result.handler)
        if (!entry) throw new ScriptError('INVALID_ENTRY', 'Jump handler is outside this script')
        line = Number(entry[0])
        continue
      }
      throw new ScriptError('INVALID_FLOW', 'Script returned an invalid control flow value')
    }
  } catch (error) {
    throw self.diagnostic(error, source)
  } finally {
    execution.depth--
  }
}
