// SPDX-License-Identifier: GPL-3.0-or-later
import { Container, Sprite } from 'pixi.js'
import type { ScriptEyeCandyDrawable, ScriptEyeCandyPose } from './ClientScriptEyeCandy'
import type { ScriptEyeCandyFrame } from './ClientScriptEyeCandyResources'
import { readSourceEyeCandyScale, type SourceEyeCandyScale } from '../shared/render/ScriptEyeCandy'

function nearestEven(value: number): number {
  const lower = Math.floor(value),
    fraction = value - lower
  return fraction === 0.5 ? (lower % 2 === 0 ? lower : lower + 1) : Math.round(value)
}
/** 443620 combines integer scale percentages before its F32 factor and four
 * separately F32-stored geometry products. FRNDINT/FISTP use the current native
 * control word; this modern bridge explicitly chooses nearest-even. The native
 * runtime control word and backend raster/pixel-center parity are not claimed. */
export function scriptEyeCandyFrameGeometry(
  frame: Pick<ScriptEyeCandyFrame, 'width' | 'height' | 'hotspot'>,
  pose: ScriptEyeCandyPose,
  scalePercent: 50 | 100,
  sourceScale?: SourceEyeCandyScale,
) {
  const source = sourceScale === undefined ? undefined : readSourceEyeCandyScale(sourceScale)
  if (source && scalePercent !== 100)
    throw new Error('Script EyeCandy source scale requires the selected100 percent catalog')
  // The explicit source proof already includes actor scale. Never multiply it
  // again by a local pose/renderer scale; legacy events keep their prior path.
  const actorPercent = source?.actorPercent ?? pose.scale * 100
  if (
    !Number.isSafeInteger(actorPercent) ||
    actorPercent < 1 ||
    actorPercent > 10000 ||
    ![50, 100].includes(scalePercent) ||
    ![frame.width, frame.height, ...frame.hotspot].every(
      value => Number.isSafeInteger(value) && Math.abs(value) <= 65536,
    ) ||
    frame.width < 1 ||
    frame.height < 1
  )
    throw new Error('Script EyeCandy source geometry is unsupported')
  const percent = source?.effectivePercent ?? Math.trunc((actorPercent * scalePercent) / 100)
  const factor = Math.fround(percent * Math.fround(0.01))
  const scaled = (value: number) => (percent === 100 ? value : nearestEven(Math.fround(value * factor)))
  return Object.freeze({
    x: pose.x - scaled(frame.hotspot[0]),
    y: pose.y - scaled(frame.hotspot[1]),
    width: scaled(frame.width),
    height: scaled(frame.height),
  })
}

/** Source overlay global groups are separate from the ambient-lit object
 * image. The surrounding modern scene still supplies viewport/depth order;
 * this does not assert native driver rounding or the native render-list ABI. */
export function createScriptEyeCandySpriteGroups(parent: Container) {
  const back = new Container(),
    fore = new Container()
  for (const [group, order] of [
    [back, 600000000],
    [fore, 700000000],
  ] as const) {
    group.eventMode = 'none'
    group.interactiveChildren = false
    group.sortableChildren = true
    group.zIndex = order
    parent.addChild(group)
  }
  let disposed = false
  const drawables = new Set<ScriptEyeCandyDrawable>()
  const dispose = () => {
    if (disposed) return
    disposed = true
    const failures: unknown[] = []
    for (const drawable of [...drawables])
      try {
        drawable.destroy()
      } catch (error) {
        failures.push(error)
      }
    for (const group of [back, fore])
      try {
        group.destroy({ children: false })
      } catch (error) {
        failures.push(error)
      }
    if (failures.length) throw new AggregateError(failures, 'Script EyeCandy groups cleanup failed')
  }
  return {
    back,
    fore,
    get disposed() {
      return disposed
    },
    dispose,
    create(kind: 'fore' | 'back', slot: number): ScriptEyeCandyDrawable {
      if (disposed || parent.destroyed || !Number.isInteger(slot) || slot < 0 || slot > 6)
        throw new Error('Script EyeCandy group retired or invalid slot')
      const sprite = new Sprite(),
        group = kind === 'fore' ? fore : back
      sprite.eventMode = 'none'
      sprite.interactiveChildren = false
      sprite.blendMode = 'add'
      sprite.anchor.set(0)
      sprite.zIndex = 6 - slot
      let retired = false
      const drawable: ScriptEyeCandyDrawable = {
        update(
          frame: ScriptEyeCandyFrame,
          pose: ScriptEyeCandyPose,
          scalePercent: 50 | 100,
          sourceScale?: SourceEyeCandyScale,
          blend: 'add' | 'normal' = 'add',
        ) {
          if (retired || disposed || sprite.destroyed || group.destroyed)
            throw new Error('Script EyeCandy sprite retired')
          if (blend !== 'add' && blend !== 'normal') throw new Error('Script EyeCandy blend is unsupported')
          sprite.blendMode = blend
          sprite.texture = frame.texture
          const geometry = scriptEyeCandyFrameGeometry(frame, pose, scalePercent, sourceScale)
          sprite.scale.set(geometry.width / frame.width, geometry.height / frame.height)
          sprite.anchor.set(0)
          sprite.position.set(geometry.x, geometry.y)
          sprite.zIndex = pose.depth * 8 + 6 - slot
          sprite.visible = pose.visible
        },
        destroy() {
          if (!retired) {
            retired = true
            drawables.delete(drawable)
            sprite.destroy({ texture: false, textureSource: false })
          }
        },
      }
      drawables.add(drawable)
      try {
        group.addChild(sprite)
        // Pixi childAdded callbacks are reentrant; never return a dead handle.
        if (disposed || retired || group.destroyed || sprite.destroyed || sprite.parent !== group)
          throw new Error('Script EyeCandy sprite superseded during attachment')
        return drawable
      } catch (error) {
        drawable.destroy()
        throw error
      }
    },
  }
}
