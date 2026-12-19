// SPDX-License-Identifier: GPL-3.0-or-later
import { Container, Rectangle, Sprite, Texture } from 'pixi.js'
import type { OriginalTextBubbleRect } from '../shared/scripting/OriginalTextBubble'

interface CopySlot {
  buffer: Texture | null
  view: Texture | null
  content: OriginalTextBubbleRect | null
  copy: OriginalTextBubbleRect | null
  bufferSource: Texture['source'] | null
  bufferX: number
  bufferY: number
  clipped: boolean
}
const integer = (value: number) => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647
function checkRect(value: OriginalTextBubbleRect): void {
  if (!value || !integer(value.x) || !integer(value.y) || !integer(value.width) || !integer(value.height))
    throw new Error('Original text-bubble copy rectangle is unsupported')
}
function checkBuffer(buffer: Texture): void {
  if (
    !(buffer instanceof Texture) ||
    buffer.destroyed ||
    !buffer.source ||
    buffer.source.destroyed ||
    buffer.rotate !== 0 ||
    buffer.trim ||
    buffer.frame.width !== 200 ||
    buffer.frame.height !== 200 ||
    buffer.orig.x !== 0 ||
    buffer.orig.y !== 0 ||
    buffer.orig.width !== 200 ||
    buffer.orig.height !== 200 ||
    !integer(buffer.frame.x) ||
    !integer(buffer.frame.y) ||
    buffer.frame.x < 0 ||
    buffer.frame.y < 0 ||
    buffer.source.resolution !== 1 ||
    buffer.frame.x + 200 > buffer.source.width ||
    buffer.frame.y + 200 > buffer.source.height
  )
    throw new Error('Original text-bubble copy requires a live untrimmed 200 by 200 pixel buffer')
}

/** 4D5F10 buffer-copy ordering with 521000 source clipping, adapted to
 * Pixi's complete-frame redraw (not native dirty-region scheduling).
 * Parent coordinates must already be screen pixels: native placement has already
 * projected LOCATION+OFFSET. Put this under the untransformed application stage,
 * never under the map/viewport. This owns cropped views, never borrowed buffers.
 * It supplies no text/font rasterizer, speaker, clock, authority or transport. */
export function createOriginalTextBubbleSprites(parent: Container) {
  if (!(parent instanceof Container) || parent.destroyed) throw new Error('Original text-bubble parent is retired')
  const group = new Container(),
    sprites: Sprite[] = [],
    slots: CopySlot[] = []
  group.eventMode = 'none'
  group.interactiveChildren = false
  group.sortableChildren = false
  group.visible = false
  let disposed = false
  const live = () => {
    if (disposed || parent.destroyed || group.destroyed || group.parent !== parent)
      throw new Error('Original text-bubble copy layer is retired')
  }
  const slotAt = (index: number): CopySlot => {
    live()
    if (!Number.isInteger(index) || index < 0 || index >= 8) throw new Error('Original text-bubble slot is unsupported')
    return slots[index]!
  }
  const dispose = () => {
    if (disposed) return
    disposed = true
    const failures: unknown[] = []
    for (let index = 0; index < slots.length; index++) {
      const slot = slots[index]!,
        view = slot.view
      slot.buffer = null
      slot.view = null
      slot.content = null
      slot.copy = null
      slot.bufferSource = null
      try {
        if (!sprites[index]!.destroyed) sprites[index]!.destroy({ texture: false, textureSource: false })
      } catch (error) {
        failures.push(error)
      }
      try {
        if (view && !view.destroyed) view.destroy(false)
      } catch (error) {
        failures.push(error)
      }
    }
    try {
      if (!group.destroyed) group.destroy({ children: false })
    } catch (error) {
      failures.push(error)
    }
    if (failures.length) throw new AggregateError(failures, 'Original text-bubble copy cleanup failed')
  }
  try {
    for (let index = 0; index < 8; index++) {
      const sprite = new Sprite()
      sprite.eventMode = 'none'
      sprite.interactiveChildren = false
      sprite.anchor.set(0)
      sprite.scale.set(1)
      sprite.visible = false
      sprite.blendMode = 'normal'
      sprites.push(sprite)
      slots.push({
        buffer: null,
        view: null,
        content: null,
        copy: null,
        bufferSource: null,
        bufferX: 0,
        bufferY: 0,
        clipped: true,
      })
      group.addChild(sprite)
    }
    // The native drawing loop visits active slots in ascending index order.
    parent.addChild(group)
    live()
  } catch (error) {
    dispose()
    throw error
  }
  return {
    group,
    get disposed() {
      return disposed
    },
    dispose,
    setSlot(
      index: number,
      buffer: Texture,
      content: OriginalTextBubbleRect,
      destination: OriginalTextBubbleRect,
    ): void {
      const slot = slotAt(index),
        sprite = sprites[index]!
      checkBuffer(buffer)
      checkRect(content)
      checkRect(destination)
      const destinationClipped =
        destination.x === 0 && destination.y === 0 && destination.width === 0 && destination.height === 0
      if (
        content.width < 1 ||
        content.height < 1 ||
        !integer(content.x + content.width) ||
        !integer(content.y + content.height) ||
        (!destinationClipped && (destination.width !== content.width || destination.height !== content.height))
      )
        throw new Error('Original text-bubble source and destination copy bounds differ')
      // 521000 clips the SOURCE rectangle before translating an equal-size
      // destination. Keep the measured/model rectangle intact (shadow can
      // make width201 for the actual200px buffer); only crop the borrowed view.
      const x = Math.max(0, content.x),
        y = Math.max(0, content.y),
        width = Math.min(200, content.x + content.width) - x,
        height = Math.min(200, content.y + content.height) - y,
        copy = width > 0 && height > 0 ? Object.freeze({ x, y, width, height }) : null,
        clipped = destinationClipped || copy === null,
        previous = slot.content
      const unchanged =
        slot.buffer === buffer &&
        slot.view &&
        !slot.view.destroyed &&
        slot.view.source === buffer.source &&
        slot.bufferX === buffer.frame.x &&
        slot.bufferY === buffer.frame.y &&
        previous !== null &&
        previous.x === content.x &&
        previous.y === content.y &&
        previous.width === content.width &&
        previous.height === content.height
      let next = copy ? slot.view : null
      if (copy && !unchanged)
        next = new Texture({
          source: buffer.source,
          frame: new Rectangle(buffer.frame.x + copy.x, buffer.frame.y + copy.y, copy.width, copy.height),
          orig: new Rectangle(0, 0, copy.width, copy.height),
        })
      const old = slot.view
      slot.buffer = buffer
      slot.view = next
      slot.copy = copy
      slot.bufferSource = buffer.source
      slot.bufferX = buffer.frame.x
      slot.bufferY = buffer.frame.y
      slot.content = Object.freeze({ x: content.x, y: content.y, width: content.width, height: content.height })
      slot.clipped = clipped
      sprite.texture = next ?? Texture.EMPTY
      sprite.anchor.set(0)
      sprite.scale.set(1)
      sprite.position.set(
        copy ? (destination.x + copy.x - content.x) | 0 : destination.x,
        copy ? (destination.y + copy.y - content.y) | 0 : destination.y,
      )
      sprite.visible = !clipped
      if (old && old !== next && !old.destroyed) old.destroy(false)
      live()
      if (slot.view !== next || sprite.destroyed)
        throw new Error('Original text-bubble copy was superseded during replacement')
    },
    clear(index: number): void {
      const slot = slotAt(index),
        old = slot.view,
        sprite = sprites[index]!
      slot.buffer = null
      slot.view = null
      slot.content = null
      slot.copy = null
      slot.bufferSource = null
      slot.clipped = true
      sprite.visible = false
      sprite.texture = Texture.EMPTY
      if (old && !old.destroyed) old.destroy(false)
    },
    /** Call immediately before rendering. Native disabled/non-isometric gates
     * hide the whole layer before inspecting any active borrowed buffer. */
    draw(enabled: boolean, viewType: number): void {
      live()
      if (typeof enabled !== 'boolean' || !integer(viewType))
        throw new Error('Original text-bubble draw gate is unsupported')
      group.visible = false
      if (!enabled || viewType !== 0) return
      for (let index = 0; index < slots.length; index++) {
        const slot = slots[index]!
        if (!slot.buffer) continue
        checkBuffer(slot.buffer)
        if (
          slot.buffer.source !== slot.bufferSource ||
          slot.buffer.frame.x !== slot.bufferX ||
          slot.buffer.frame.y !== slot.bufferY
        )
          throw new Error('Original text-bubble borrowed buffer or crop changed')
        if (!slot.copy) {
          if (slot.view) throw new Error('Original text-bubble empty crop changed')
          continue
        }
        if (
          !slot.view ||
          slot.view.destroyed ||
          slot.view.source !== slot.buffer.source ||
          slot.view.frame.x !== slot.bufferX + slot.copy.x ||
          slot.view.frame.y !== slot.bufferY + slot.copy.y ||
          slot.view.frame.width !== slot.copy.width ||
          slot.view.frame.height !== slot.copy.height
        )
          throw new Error('Original text-bubble borrowed buffer or crop changed')
      }
      group.visible = true
    },
  }
}
