// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import {
  readOriginalNpcHealingGoalState,
  readOriginalNpcHealingGoalTable,
  type OriginalHealingGoalState,
} from './OriginalNpcHealingGoalRun'
import type { OriginalAnimationSchedulerCheckpoint, OriginalAnimationSchedulerView } from './OriginalAnimationScheduler'
import type { ScriptInvocation } from '../../shared/scripting/ScriptApi'

export interface OriginalHealingSavedReference {
  readonly key: string
  readonly incarnation: number
  readonly handle: Readonly<{ low: number; high: number }>
  readonly sourcePath: string
  readonly currentObjectId: string
  readonly rawObjectId: string
  readonly typeId: number
  readonly prototypeId: number
  readonly active: boolean
}
export interface OriginalHealingSavedCell {
  readonly common: Readonly<{ slot: number; generation: number; allocationSerial: number }>
  readonly kitSourcePath: string
  readonly invocation: Readonly<ScriptInvocation>
  readonly state: OriginalHealingGoalState
  readonly freed: boolean
  readonly references: Readonly<{
    self: OriginalHealingSavedReference
    target: OriginalHealingSavedReference
    kit: OriginalHealingSavedReference
  }>
}
export interface OriginalNpcHealingCheckpoint {
  readonly version: 2
  readonly profile: 'source-npc17102-healing-animation-checkpoint-v1'
  readonly contentIdentity: string
  readonly currentAid: number
  readonly scheduler: OriginalAnimationSchedulerCheckpoint
  readonly cell: OriginalHealingSavedCell | null
}
/** Detached facts from the defining ART owner. Numeric conservation only;
 * these values grant no Source actor, AID writer or checkpoint permission. */
export interface OriginalHealingCheckpointBodyClips {
  readonly standing: Readonly<{ frameCount: number; actionFrame: number; frameIntervalMs: number }>
  readonly skill: Readonly<{ frameCount: number; actionFrame: number; frameIntervalMs: number }>
}
const freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn
function fail(detail: string): never {
  throw Object.assign(new Error('Original healing checkpoint: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_CHECKPOINT',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function exact(value: unknown, names: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
      Reflect.ownKeys(value).length === names.length &&
      names.every(name => {
        const d = descriptor(value, name)
        return d && hasOwn(d, 'value')
      }),
    'exact own-DATA image required',
  )
}
function integer(value: unknown, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum,
    'bounded integer required',
  )
  return value
}
function text(value: unknown): string {
  check(typeof value === 'string' && value.length > 0 && value.length <= 4096, 'bounded identity required')
  return value
}
function handle(input: unknown): Readonly<{ low: number; high: number }> {
  exact(input, ['low', 'high'])
  const low = integer(input.low, 0, 0xffffffff),
    high = integer(input.high, 0, 0xffffffff)
  check(low !== 0 || high !== 0, 'nonnull retained handle required')
  return freeze({ low, high })
}
const sameHandle = (a: { low: number; high: number }, b: { low: number; high: number }) =>
  a.low === b.low && a.high === b.high
function reference(input: unknown): OriginalHealingSavedReference {
  exact(input, [
    'key',
    'incarnation',
    'handle',
    'sourcePath',
    'currentObjectId',
    'rawObjectId',
    'typeId',
    'prototypeId',
    'active',
  ])
  check(
    typeof input.active === 'boolean' &&
      typeof input.currentObjectId === 'string' &&
      /^[a-f0-9]{48}$/.test(input.currentObjectId) &&
      typeof input.rawObjectId === 'string' &&
      /^[a-f0-9]{48}$/.test(input.rawObjectId),
    'exact saved reference identity required',
  )
  return freeze({
    key: text(input.key),
    incarnation: integer(input.incarnation, 1),
    handle: handle(input.handle),
    sourcePath: text(input.sourcePath),
    currentObjectId: input.currentObjectId,
    rawObjectId: input.rawObjectId,
    typeId: integer(input.typeId, 0, 0x7fffffff),
    prototypeId: integer(input.prototypeId, 1, 0x7fffffff),
    active: input.active,
  })
}
function invocation(input: unknown): Readonly<ScriptInvocation> {
  exact(input, ['scriptId', 'attachmentId', 'attachmentPoint', 'attacheeId', 'triggererId', 'extraId', 'playerId'])
  check(input.attachmentPoint === 9 && input.extraId === null, 'retained Dialog9 invocation required')
  return freeze({
    scriptId: text(input.scriptId),
    attachmentId: text(input.attachmentId),
    attachmentPoint: 9,
    attacheeId: text(input.attacheeId),
    triggererId: text(input.triggererId),
    extraId: null,
    playerId: text(input.playerId),
  })
}

/** Numeric serialization/conservation only. `scheduler` must be the view from
 * the caller's actual common216 owner or prepared restore. This function does
 * not parse/mint a scheduler, Source role, reference, Script or restore grant. */
export function readOriginalNpcHealingCheckpoint(
  input: unknown,
  scheduler: OriginalAnimationSchedulerView,
): OriginalNpcHealingCheckpoint {
  exact(input, ['version', 'profile', 'contentIdentity', 'currentAid', 'scheduler', 'cell'])
  check(
    input.version === 2 &&
      input.profile === 'source-npc17102-healing-animation-checkpoint-v1' &&
      typeof input.contentIdentity === 'string' &&
      /^[a-f0-9]{64}$/.test(input.contentIdentity),
    'matching full healing image required',
  )
  const currentAid = integer(input.currentAid, 0, 0xffffffff)
  check(
    scheduler.version === 1 &&
      scheduler.profile === 'original-animation-scheduler-v1' &&
      (scheduler.phase === 'idle' || scheduler.phase === 'pumping'),
    'reviewed common216 view required',
  )
  // This exclusive Source H owner has no writer for an extra object target.
  // Path from/target pairs are native LOCATION words, not object handles.
  check(
    scheduler.physicalScratch.every(value => value.extraTarget === null),
    'unjoined scratch extra-target lineage is unsupported',
  )
  let cell: OriginalHealingSavedCell | null = null
  if (input.cell !== null) {
    exact(input.cell, ['common', 'kitSourcePath', 'invocation', 'state', 'freed', 'references'])
    const saved = input.cell
    exact(saved.common, ['slot', 'generation', 'allocationSerial'])
    exact(saved.references, ['self', 'target', 'kit'])
    const common = freeze({
        slot: integer(saved.common.slot, 0, 215),
        generation: integer(saved.common.generation, 1),
        allocationSerial: integer(saved.common.allocationSerial),
      }),
      references = freeze({
        self: reference(saved.references.self),
        target: reference(saved.references.target),
        kit: reference(saved.references.kit),
      }),
      state = readOriginalNpcHealingGoalState(saved.state)
    exact(state, [
      'profile',
      'actorId',
      'active',
      'flags',
      'currentState',
      'frames',
      'frameIntervalMs',
      'dueNative',
      'process',
    ])
    check(
      typeof saved.freed === 'boolean' && state.frames.length <= 1 && (state.flags & ~0x4405f) === 0,
      'unsupported native goal stack/flags',
    )
    check(
      references.self.typeId === 16 &&
        references.self.prototypeId === 17102 &&
        references.self.active &&
        references.target.typeId === 15 &&
        references.target.prototypeId === 16086 &&
        references.target.active &&
        references.kit.typeId === 14 &&
        references.kit.prototypeId === 15199 &&
        state.actorId === references.self.sourcePath &&
        text(saved.kitSourcePath) === references.kit.sourcePath,
      'saved Source role metadata differs',
    )
    const call = invocation(saved.invocation)
    check(
      call.attachmentId === state.actorId + '#9' && call.attacheeId === state.actorId,
      'saved Dialog attachment differs from its subject',
    )
    for (const frame of state.frames) {
      exact(frame, ['self', 'target', 'kit', 'skillId', 'goalFlags', 'rangeData', 'word', 'goal'])
      check(
        sameHandle(frame.self, references.self.handle) &&
          sameHandle(frame.target, references.target.handle) &&
          frame.kit !== null &&
          sameHandle(frame.kit, references.kit.handle) &&
          (frame.goalFlags === 0 || frame.goalFlags === 0x2000) &&
          (frame.rangeData === 0 || frame.rangeData === 1) &&
          state.currentState < readOriginalNpcHealingGoalTable(frame.goal).header[0]!,
        'saved goal operands or native state differ',
      )
    }
    check(
      state.active ? (state.flags & 1) !== 0 : state.flags === 0 && state.frames.length === 0,
      'active native slot flag differs',
    )
    // Popping the sole34 frame retains an active slot only through the real
    // cancellation/free tail. Scheduled work and callbacks need their frame.
    if (state.active && state.frames.length === 0) {
      const p = state.process
      check(
        p !== null &&
          ['cancel-events', 'reverse-cleanup', 'finish'].includes(p.phase) &&
          (state.flags & 2) !== 0 &&
          state.currentState === 0 &&
          p.cleanupIndex === -1 &&
          p.control === 0x30000000 &&
          p.delay === 0 &&
          p.yielding &&
          p.reverseChecked === (p.phase !== 'cancel-events'),
        'empty active frame is outside the exact native pop/free tail',
      )
    }
    const matches = (event: { slot: number; generation: number; allocationSerial: number }) =>
      event.slot === common.slot &&
      event.generation === common.generation &&
      event.allocationSerial === common.allocationSerial
    check(
      scheduler.cells.length === 1 &&
        matches(scheduler.cells[0]!) &&
        scheduler.cells[0]!.lane === 'heal' &&
        scheduler.cells[0]!.subject === state.actorId,
      'saved H cell does not conserve its actual common allocation',
    )
    check(
      scheduler.physicalScratch[common.slot]?.frameIntervalMs === state.frameIntervalMs,
      'physical interval differs from native payload',
    )
    const queued = [...scheduler.main, ...scheduler.pending]
    check(queued.every(matches), 'foreign queued event in standalone healing store')
    if (state.process) {
      const p = state.process
      exact(p, [
        'origin',
        'phase',
        'callbacks',
        'animationMs',
        'eventMs',
        'scheduleBase',
        'control',
        'delay',
        'yielding',
        'cleanupIndex',
        'reverseChecked',
      ])
      check(
        p.origin === 'event' &&
          p.callbacks <= 100 &&
          p.cleanupIndex <= 0 &&
          p.scheduleBase === 'current' &&
          p.animationMs === scheduler.clockNative &&
          p.eventMs <= p.animationMs &&
          scheduler.phase === 'pumping' &&
          scheduler.inFlight !== null &&
          matches(scheduler.inFlight) &&
          scheduler.inFlight.dueNative === p.eventMs &&
          state.dueNative === p.eventMs &&
          queued.length === 0,
        'native continuation lost its exact accepted common event',
      )
      if (p.phase === 'control') {
        const frame = state.frames[0],
          row = frame && readOriginalNpcHealingGoalTable(frame.goal).rows[state.currentState]
        check(
          row &&
            ((p.control === row.falseState && p.delay === row.falseDelay >>> 0) ||
              (p.control === row.trueState && p.delay === row.trueDelay >>> 0)),
          'native control/delay pair differs from the reached callback row',
        )
      }
      check(
        saved.freed === (!state.active && p.phase === 'post-interrupt'),
        'saved physical free/post-interrupt state differs',
      )
    } else
      check(
        state.active &&
          !saved.freed &&
          scheduler.inFlight === null &&
          queued.length === 1 &&
          queued[0]!.dueNative === state.dueNative,
        'scheduled native goal needs exactly one unpopped event',
      )
    cell = freeze({
      common,
      kitSourcePath: saved.kitSourcePath as string,
      invocation: call,
      state,
      freed: saved.freed,
      references,
    })
  } else
    check(
      scheduler.cells.length === 0 &&
        scheduler.main.length === 0 &&
        scheduler.pending.length === 0 &&
        scheduler.inFlight === null,
      'orphan native events without an H Cell',
    )
  return freeze({
    version: 2,
    profile: 'source-npc17102-healing-animation-checkpoint-v1',
    contentIdentity: input.contentIdentity,
    currentAid,
    scheduler: scheduler as OriginalAnimationSchedulerCheckpoint,
    cell,
  })
}

/** Source17102 body/VM conservation. The queue separately authenticates both
 * words through its real ART owner before calling this numeric check. Payload
 * word is intentionally F0 while the canonical word advances. Cleanup42B090
 * writes Standing without clearing VM flags or updating that payload. */
export function assertOriginalNpcHealingCheckpointBody(
  image: OriginalNpcHealingCheckpoint,
  clips: OriginalHealingCheckpointBodyClips,
): void {
  check(
    clips.standing.frameCount === 1 &&
      clips.standing.actionFrame === 0 &&
      clips.skill.frameCount === 9 &&
      clips.skill.actionFrame === 8,
    'Source body conservation requires the captured one/nine-frame clips',
  )
  integer(clips.standing.frameIntervalMs, 1, 0xffffffff)
  integer(clips.skill.frameIntervalMs, 1, 0xffffffff)
  const pose = (word: number) => {
    integer(word, 0, 0xffffffff)
    const mutable = (31 << 6) | (7 << 11) | (31 << 14),
      action = (word >>> 6) & 31,
      frame = (word >>> 14) & 31
    check(
      (word & ~mutable) >>> 0 === (0xd0102010 & ~mutable) >>> 0 &&
        (action === 0 || action === 12) &&
        frame < (action === 0 ? 1 : 9),
      'word is outside captured Source body',
    )
    return { action, frame }
  }
  const body = pose(image.currentAid),
    cell = image.cell
  if (!cell || cell.state.frames.length === 0) {
    check(body.action === 0 && body.frame === 0, 'freed or empty H body must be Standing0')
    return
  }
  const s = cell.state,
    frame = s.frames[0]!,
    payload = pose(frame.word),
    p = s.process,
    phase = p?.phase,
    animating = (s.flags & 0x10) !== 0,
    hit = (s.flags & 4) !== 0,
    effect = (s.flags & 8) !== 0,
    success = (s.flags & 0x40000) !== 0,
    afterCleanup =
      phase !== undefined &&
      ['pop', 'terminate', 'cancel-events', 'reverse-cleanup', 'finish', 'post-interrupt'].includes(phase),
    stand = () => check(body.action === 0 && body.frame === 0, 'native phase requires Standing0'),
    skill = (lo: number, hi: number) =>
      check(
        body.action === 12 && body.frame >= lo && body.frame <= hi,
        'native phase requires its actual Pickpocket frame',
      ),
    clear = () => check(!animating && !hit && !effect && !success, 'pre-animation native flags differ'),
    playing = () => {
      skill(0, 8)
      check(animating && effect === (body.frame === 8), 'scheduled animation flags differ from its current frame')
    }
  check(
    payload.frame === 0 &&
      (frame.word & ~((31 << 6) | (31 << 14))) >>> 0 === (image.currentAid & ~((31 << 6) | (31 << 14))) >>> 0,
    'payload F0 must retain the canonical Source bits and rotation',
  )
  if (payload.action === 12)
    check(s.frameIntervalMs === clips.skill.frameIntervalMs, 'Pickpocket payload lost its actual ART interval')
  if (frame.goal === 33) {
    stand()
    check(payload.action === 0, 'parent payload must retain Standing0')
    clear()
    return
  }
  check(!effect || hit, 'native effect flag lacks its action-frame gate')
  check(!success || effect, 'native success flag precedes its skill effect')
  if (body.action === 12) {
    check(
      payload.action === 12 &&
        hit === (body.frame === 8) &&
        (!effect || body.frame === 8) &&
        (animating || body.frame === 0 || body.frame === 8),
      'Pickpocket frame and native animation/action flags differ',
    )
  } else check(payload.action === 0 || afterCleanup, 'Standing with stale Pickpocket payload precedes real cleanup')
  if (afterCleanup) {
    stand()
    return
  }
  if (phase === 'pop-cleanup') {
    stand()
    check(payload.action === 0 && !animating, 'terminal pop must follow actual Standing reset')
    return
  }
  // With one frame, forward cleanup at index0 changes directly to terminate;
  // reverse-cleanup is the distinct decrement-and-stay-in-phase operation.
  if (phase === 'forward-cleanup') {
    check(
      p!.control === 0x90000000 && s.currentState === 0 && p!.cleanupIndex === 0 && (s.flags & 2) !== 0,
      'termination lacks its actual forward-cleanup edge',
    )
    return
  }
  if (!p || phase === 'schedule') {
    check((s.flags & 2) === 0, 'scheduled child retains an interrupted state')
    if (s.currentState === 7) {
      // Row1's FALSE edge is plain8 with delay-2. The VM retains entry7
      // through scheduling, before row7 actually writes Standing.
      skill(8, 8)
      check(!animating && hit && effect, 'delayed Standing entry must retain the completed action frame')
      if (p)
        check(
          p.control === 8 && p.delay === 0xfffffffe && !p.yielding,
          'last-frame cleanup delay lost its exact native edge',
        )
    } else {
      check(s.currentState === 0, 'scheduled child is outside its native entry states')
      playing()
      if (p)
        check(
          p.control === 0x10000000 && p.delay === (body.frame === 0 ? 0 : 0xfffffffe) && p.yielding,
          'scheduled body lost its native begin/frame delay',
        )
    }
    return
  }
  check(phase === 'callback' || phase === 'control', 'unreviewed Source body/VM phase')
  const completed = phase === 'control'
  switch (s.currentState) {
    case 0:
      if (animating) playing()
      else {
        stand()
        check(payload.action === 0, 'initial child payload differs')
        clear()
      }
      if (completed) check(p.control === (animating ? 2 : 3), 'animation-presence edge differs from flag10')
      break
    case 1:
      if (!completed) playing()
      else if (p.control === 6) {
        skill(1, 8)
        check(animating && !effect && !success, 'frame advance must precede action gate/effect')
      } else {
        skill(8, 8)
        check(!animating && hit && effect, 'last-frame read must clear animation after the effect')
      }
      break
    case 2:
      stand()
      check(payload.action === 0, 'facing must precede skill action')
      clear()
      break
    case 3:
      clear()
      if (completed) {
        skill(0, 0)
        check(payload.action === 12 && p.control === 5, 'setAction12 must install its actual F0 payload')
      } else {
        stand()
        check(payload.action === 0, 'setAction12 entry must retain Standing payload')
      }
      break
    case 4:
      skill(0, 0)
      check(
        !hit && !effect && !success && (!completed ? !animating : animating === (p.control === 0x10000000)),
        'begin-animation flag10 does not match its native outcome',
      )
      break
    case 5:
      skill(1, 8)
      check(
        animating && !success && effect === (completed && body.frame === 8),
        'action-frame gate runs once after its frame advance',
      )
      if (completed)
        check(p.control === (body.frame === 8 ? 7 : 0x10000000), 'action-frame gate selected an unrelated edge')
      break
    case 6:
      skill(8, 8)
      check(
        animating && hit && effect && (completed || !success),
        'effect phase lost the action frame or already claimed success',
      )
      if (completed && p.control === 0x90000000) check(!success, 'refused native effect cannot claim skill success')
      break
    case 7:
      check(!animating && hit && effect, 'Standing reset must follow the completed action frame')
      if (completed) {
        stand()
        check(
          payload.action === 0 && p.control === 0x30000000 && s.frameIntervalMs === clips.standing.frameIntervalMs,
          'setAction0 must install Standing payload and interval',
        )
      } else skill(8, 8)
      break
    case 8:
      skill(0, 0)
      clear()
      break
    default:
      fail('Source child row is outside its captured native table')
  }
}
