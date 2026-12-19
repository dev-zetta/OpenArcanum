// SPDX-License-Identifier: GPL-3.0-or-later
import { Container } from 'pixi.js'
import type AssetLoader from '../shared/assets/AssetLoader'
import { assertConstructedAssetLoader } from '../shared/assets/AssetLoader'
import type {
  OriginalFloatingSpeechActor,
  OriginalFloatingSpeechEnvelope,
  OriginalFloatingSpeechState,
} from '../shared/render/OriginalFloatingSpeech'
import {
  createOriginalTextBubbleState,
  clearOriginalTextBubble,
  showOriginalTextBubble,
  setOriginalTextBubbleDuration,
  expireOriginalTextBubbles,
  originalTextBubbleAnchor,
  originalTextBubblePlacement,
  selectOriginalTextBubbleSlot,
  type OriginalTextBubbleObject,
  type OriginalTextBubblePose,
  type OriginalTextBubbleState,
  type OriginalTextBubbleView,
} from '../shared/scripting/OriginalTextBubble'
import {
  createOriginalTextBubbleFont229,
  createOriginalTextBubbleBitmapBuffer,
  ORIGINAL_TEXT_BUBBLE_FONT229_SHA256,
  type OriginalTextBubbleBitmapFont,
} from './ClientOriginalTextBubbleFont'
import { createOriginalTextBubbleSprites } from './ClientOriginalTextBubbleSprites'

export interface OriginalFloatingSpeechStamp {
  readonly revision: number
  readonly scriptEpoch: number
  readonly mapEpoch: number
  readonly mapId: string
}
export interface OriginalFloatingSpeechActorBinding {
  isCurrent(): boolean
}
export interface OriginalFloatingSpeechViewport {
  /** The actual current map root, beneath the current application stage. */
  readonly world: Container
  readonly width: number
  readonly height: number
  /** Modern policy: camera zoom moves anchors; bitmap pixels remain unscaled. */
  readonly zoomPolicy: 'screen-pixel-fixed'
}
interface SlotActor {
  readonly actor: OriginalFloatingSpeechActor
  readonly binding: OriginalFloatingSpeechActorBinding
}
const integer = (n: number) => Number.isInteger(n) && n >= -2147483648 && n <= 2147483647
const uint = (n: number) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff
function object(actor: OriginalFloatingSpeechActor): OriginalTextBubbleObject {
  const match = /^r1:((?:0|[1-9][0-9]*)):([0-9a-f]{8}):([0-9a-f]{8})$/.exec(actor.allocationId)
  if (!match || !Number.isSafeInteger(Number(match[1])))
    throw new Error('Original floating-speech allocation is unsupported')
  return Object.freeze({ low: parseInt(match[2]!, 16), high: parseInt(match[3]!, 16) })
}
function pose(actor: OriginalFloatingSpeechActor): OriginalTextBubblePose {
  if (
    !uint(actor.location[0]) ||
    !uint(actor.location[1]) ||
    !integer(actor.screenOffset[0]) ||
    !integer(actor.screenOffset[1]) ||
    !uint(actor.currentArtId)
  )
    throw new Error('Original floating-speech source pose is unsupported')
  return Object.freeze({
    location: Object.freeze({ low: actor.location[1], high: actor.location[0] }),
    offset: Object.freeze([actor.screenOffset[0], actor.screenOffset[1]]) as readonly [number, number],
  })
}
function stampEqual(a: OriginalFloatingSpeechStamp, b: OriginalFloatingSpeechStamp): boolean {
  return a.scriptEpoch === b.scriptEpoch && a.mapEpoch === b.mapEpoch && a.mapId === b.mapId
}
function sourceEqual(a: OriginalFloatingSpeechActor, b: OriginalFloatingSpeechActor): boolean {
  return (
    a.id === b.id &&
    a.allocationId === b.allocationId &&
    a.type === b.type &&
    a.prototypeId === b.prototypeId &&
    a.mapId === b.mapId
  )
}

/** Dedicated, ephemeral screen-space presentation. It owns all eight real200px
 * buffers and crop views, not actors, gameplay flags, authority or a game clock.
 * ObjectFlag8 effects stay in the immutable numeric model; no ECS write occurs.
 * Pixi redraws complete frames, so native invalidation intentions need no dirty
 * rectangle callback. No audio profile is admitted by this client slice. */
export default class ClientOriginalFloatingSpeech {
  readonly group: Container
  readonly #font: OriginalTextBubbleBitmapFont
  readonly #parent: Container
  readonly #current: () => boolean
  readonly #actor: (actor: OriginalFloatingSpeechActor) => OriginalFloatingSpeechActorBinding | null
  readonly #layer: ReturnType<typeof createOriginalTextBubbleSprites>
  readonly #buffers: ReturnType<typeof createOriginalTextBubbleBitmapBuffer>[] = []
  #state: OriginalTextBubbleState = createOriginalTextBubbleState()
  #actors = new Map<string, OriginalFloatingSpeechActor>()
  #slots: (SlotActor | null)[] = Array(8).fill(null)
  #stamp: OriginalFloatingSpeechStamp | null = null
  #session: string | null = null
  #sequence = 0
  #busy = false
  #disposed = false
  constructor(options: {
    parent: Container
    font: OriginalTextBubbleBitmapFont
    isCurrent: () => boolean
    actor: (actor: OriginalFloatingSpeechActor) => OriginalFloatingSpeechActorBinding | null
  }) {
    this.#parent = options.parent
    this.#font = options.font
    this.#current = options.isCurrent
    this.#actor = options.actor
    this.#layer = createOriginalTextBubbleSprites(options.parent)
    this.group = this.#layer.group
    try {
      for (let index = 0; index < 8; index++) this.#buffers.push(createOriginalTextBubbleBitmapBuffer(options.font))
      this.#live()
    } catch (error) {
      this.dispose()
      throw error
    }
  }
  get disposed(): boolean {
    return this.#disposed
  }
  /** Frozen model only; exposed for renderer diagnostics, never gameplay. */
  get state(): OriginalTextBubbleState {
    return this.#state
  }
  #live(): void {
    if (this.#disposed || !this.#current() || this.#parent.destroyed || this.#layer.disposed)
      throw new Error('Original floating-speech controller is retired')
  }
  #operation(action: () => void): void {
    this.#live()
    if (this.#busy) throw new Error('Original floating-speech controller is already updating')
    this.#busy = true
    try {
      action()
      this.#live()
    } catch (error) {
      this.dispose()
      throw error
    } finally {
      this.#busy = false
    }
  }
  #view(actor: OriginalFloatingSpeechActor, input: OriginalFloatingSpeechViewport): OriginalTextBubbleView {
    const parent = this.#parent,
      world = input.world
    if (
      input.zoomPolicy !== 'screen-pixel-fixed' ||
      !integer(input.width) ||
      !integer(input.height) ||
      input.width < 1 ||
      input.height < 1 ||
      world.destroyed ||
      parent.parent !== null ||
      parent.pivot.x !== 0 ||
      parent.pivot.y !== 0 ||
      parent.x !== 0 ||
      parent.y !== 0 ||
      parent.scale.x !== 1 ||
      parent.scale.y !== 1 ||
      parent.rotation !== 0 ||
      parent.skew.x !== 0 ||
      parent.skew.y !== 0
    )
      throw new Error('Original floating-speech viewport is unsupported')
    let node: Container | null = world,
      depth = 0
    while (node && node !== parent && depth++ < 64) {
      if (
        node.rotation !== 0 ||
        node.skew.x !== 0 ||
        node.skew.y !== 0 ||
        !Number.isFinite(node.scale.x) ||
        node.scale.x <= 0 ||
        node.scale.x !== node.scale.y
      )
        throw new Error('Original floating-speech map transform is unsupported')
      node = node.parent
    }
    if (node !== parent) throw new Error('Original floating-speech map renderer was retired')
    const nativePose = pose(actor),
      zero: OriginalTextBubbleView = {
        projection: 'isometric',
        origin: [0n, 0n],
        bounds: { x: 0, y: 0, width: input.width, height: input.height },
      },
      anchor = originalTextBubbleAnchor(nativePose, zero)
    if (!anchor) throw new Error('Original floating-speech native anchor is outside the supported world')
    const screen = world.toGlobal({ x: anchor[0], y: anchor[1] }),
      x = Math.round(screen.x),
      y = Math.round(screen.y)
    if (!integer(x) || !integer(y)) throw new Error('Original floating-speech screen anchor overflow')
    // At1x this is the actual shared native view origin. At modern zoom this
    // peractor correction keeps the native placement table and fixed pixel font.
    return { projection: 'isometric', origin: [BigInt(x - anchor[0]), BigInt(y - anchor[1])], bounds: zero.bounds }
  }
  #retireSlot(index: number): void {
    this.#slots[index] = null
    this.#layer.clear(index)
  }
  #dropActor(slot: SlotActor, input: OriginalFloatingSpeechViewport): void {
    const result = clearOriginalTextBubble(
      this.#state,
      object(slot.actor),
      pose(slot.actor),
      this.#view(slot.actor, input),
    )
    this.#state = result.state
    for (let index = 0; index < 8; index++)
      if (this.#slots[index]?.actor.allocationId === slot.actor.allocationId) this.#retireSlot(index)
  }
  #reconcile(input: OriginalFloatingSpeechViewport): void {
    for (let index = 0; index < 8; index++) {
      const slot = this.#slots[index]
      if (!slot) continue
      const actor = this.#actors.get(slot.actor.id)
      if (!actor || !sourceEqual(actor, slot.actor) || !slot.binding.isCurrent()) {
        this.#dropActor(slot, input)
        continue
      }
      this.#slots[index] = { actor, binding: slot.binding }
    }
  }
  synchronize(state: OriginalFloatingSpeechState, stamp: OriginalFloatingSpeechStamp): void {
    this.#operation(() => {
      if (
        state.version !== 1 ||
        !/^[0-9a-f]{32}$/.test(state.sessionId) ||
        state.font.sha256 !== this.#font.sourceHash ||
        state.font.profile !== 'arcanum-font229-ascii-rgba8-v1' ||
        !Number.isSafeInteger(stamp.revision) ||
        stamp.revision < 0 ||
        !Number.isSafeInteger(stamp.scriptEpoch) ||
        !Number.isSafeInteger(stamp.mapEpoch)
      )
        throw new Error('Original floating-speech snapshot is unsupported')
      if (
        this.#stamp &&
        (!stampEqual(stamp, this.#stamp) || state.sessionId !== this.#session || stamp.revision < this.#stamp.revision)
      )
        throw new Error('Original floating-speech session must be retired before replacement')
      const actors = new Map<string, OriginalFloatingSpeechActor>(),
        objects = new Set<string>()
      if (state.actors.length > 128) throw new Error('Original floating-speech actor roster is exhausted')
      for (const actor of state.actors) {
        const id = object(actor)
        pose(actor)
        const key = `${id.low}:${id.high}`
        if (actor.mapId !== stamp.mapId || actors.has(actor.id) || objects.has(key))
          throw new Error('Original floating-speech actor roster is ambiguous')
        actors.set(actor.id, actor)
        objects.add(key)
      }
      this.#actors = actors
      this.#stamp = { ...stamp }
      this.#session = state.sessionId
    })
  }
  accept(envelope: OriginalFloatingSpeechEnvelope, receivedAt: number, input: OriginalFloatingSpeechViewport): void {
    this.#operation(() => {
      const stamp = this.#stamp
      if (
        !stamp ||
        envelope.sessionId !== this.#session ||
        !stampEqual(envelope, stamp) ||
        envelope.revision > stamp.revision ||
        !uint(receivedAt) ||
        envelope.lines.length > 256
      )
        throw new Error('Original floating-speech event has no current snapshot')
      this.#reconcile(input)
      for (const line of envelope.lines) {
        if (!Number.isSafeInteger(line.sequence) || line.sequence <= this.#sequence)
          throw new Error('Original floating-speech event sequence regressed')
        this.#sequence = line.sequence
        if (
          line.version !== 1 ||
          line.kind !== 'native-text-bubble' ||
          !stampEqual(line, envelope) ||
          line.revision !== envelope.revision ||
          line.style !== 0 ||
          line.durationSeconds !== -1 ||
          line.speechId !== -1
        )
          throw new Error('Original floating-speech line profile is unsupported')
        const actor = this.#actors.get(line.actor.id)
        // A delayed committed line cannot resurrect a removed/repooled actor.
        if (!actor || !sourceEqual(actor, line.actor)) continue
        const binding = this.#actor(actor)
        this.#live()
        if (!binding || !binding.isCurrent()) continue
        const id = object(actor),
          nativePose = pose(actor),
          view = this.#view(actor, input)
        const clear = clearOriginalTextBubble(this.#state, id, nativePose, view)
        this.#state = clear.state
        for (let index = 0; index < 8; index++)
          if (this.#slots[index] && !(this.#state.slots[index]!.flags & 1)) this.#retireSlot(index)
        if (line.text.length === 0) continue
        // Measure before selecting; actual buffer upload happens at content(index)
        // in the native clear->show composition, and all buffers remain real200px.
        const measured = this.#font.rasterize(line.text, line.style).content
        const selected = selectOriginalTextBubbleSlot(this.#state, id),
          victim = this.#slots[selected]
        const shown = showOriginalTextBubble(
          this.#state,
          {
            object: id,
            now: receivedAt,
            content: measured,
            pose: nativePose,
            replacedPose: victim ? pose(victim.actor) : undefined,
          },
          view,
        )
        const index = shown.index
        if (index === null) throw new Error('Original floating-speech model did not select a slot')
        for (const effect of shown.effects)
          if (effect.kind === 'content') this.#buffers[effect.index]!.write(line.text, line.style)
        this.#state = shown.state
        this.#slots[index] = { actor, binding }
        this.#state = setOriginalTextBubbleDuration(this.#state, id, line.durationSeconds, receivedAt).state
        if (!binding.isCurrent()) throw new Error('Original floating-speech actor was retired during raster upload')
      }
    })
  }
  frame(now: number, input: OriginalFloatingSpeechViewport): void {
    this.#operation(() => {
      if (!uint(now)) throw new Error('Original floating-speech clock is unsupported')
      this.#reconcile(input)
      const poses = this.#slots.map(slot => (slot ? pose(slot.actor) : null)),
        first = this.#slots.find(slot => slot !== null)
      if (first) this.#state = expireOriginalTextBubbles(this.#state, now, poses, this.#view(first.actor, input)).state
      for (let index = 0; index < 8; index++) {
        const slot = this.#slots[index],
          native = this.#state.slots[index]!
        if (!slot || !(native.flags & 1)) {
          this.#retireSlot(index)
          continue
        }
        const placed = originalTextBubblePlacement(
          native.content,
          native.position,
          pose(slot.actor),
          this.#view(slot.actor, input),
        )
        this.#layer.setSlot(index, this.#buffers[index]!.texture, native.content, placed.rect)
      }
      this.#layer.draw(true, 0)
    })
  }
  dispose(): void {
    if (this.#disposed) return
    this.#disposed = true
    this.#actors.clear()
    this.#slots.fill(null)
    const errors: unknown[] = []
    try {
      this.#layer.dispose()
    } catch (error) {
      errors.push(error)
    }
    for (const buffer of this.#buffers)
      try {
        buffer.dispose()
      } catch (error) {
        errors.push(error)
      }
    try {
      this.#font.dispose()
    } catch (error) {
      errors.push(error)
    }
    if (errors.length) throw new AggregateError(errors, 'Original floating-speech renderer cleanup failed')
  }
}

/** Actual declared resource route: no fallback atlas, CSS font or network URL. */
export async function loadClientOriginalFloatingSpeechFont(
  loader: AssetLoader,
  state: OriginalFloatingSpeechState,
): Promise<OriginalTextBubbleBitmapFont> {
  assertConstructedAssetLoader(loader)
  const font = state.font
  if (
    font.profile !== 'arcanum-font229-ascii-rgba8-v1' ||
    font.sha256 !== ORIGINAL_TEXT_BUBBLE_FONT229_SHA256 ||
    font.byteLength !== 21122 ||
    typeof font.path !== 'string' ||
    !font.path ||
    font.path.startsWith('/') ||
    font.path.split('/').some(part => !part || part === '.' || part === '..') ||
    font.path.includes('\\')
  )
    throw new Error('Original floating-speech font declaration is unsupported')
  const raw = await loader.loadFile(font.path)
  if (!(raw instanceof Uint8Array) || raw.byteLength !== font.byteLength)
    throw new Error('Original floating-speech declared font is unavailable')
  return createOriginalTextBubbleFont229(raw)
}
