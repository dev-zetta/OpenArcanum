/** Presentation timing only. Original action frames never authorize game state. */
export interface SpriteAnimationMetadata {
  frameRate: number
  animated: boolean
  triggerFrame: number | null
}
export function spriteAnimationMetadata(value: unknown, frameCount: number): SpriteAnimationMetadata {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid sprite animation metadata')
  const raw = value as Record<string, unknown>
  if (!Number.isInteger(raw.frameRate) || (raw.frameRate as number) < 0 || (raw.frameRate as number) > 0xffffffff)
    throw new Error('Invalid sprite frame rate')
  if (raw.animated !== undefined && typeof raw.animated !== 'boolean')
    throw new Error('Invalid sprite animation loop flag')
  if (!Number.isSafeInteger(frameCount) || frameCount < 1) throw new Error('Invalid sprite animation frame count')
  if (
    raw.triggerFrame !== undefined &&
    (!Number.isSafeInteger(raw.triggerFrame) ||
      (raw.triggerFrame as number) < 0 ||
      (raw.triggerFrame as number) > 0xffffffff)
  )
    throw new Error('Invalid sprite action frame')
  return {
    frameRate: raw.frameRate as number,
    animated: raw.animated === true,
    triggerFrame: raw.triggerFrame === undefined ? null : (raw.triggerFrame as number),
  }
}
export interface SpriteAnimationProgress {
  position: number
  firstAdvance: boolean
}
/** Coalesce any number of crossed cycles into one presentation notification.
 * A new playback at action frame zero notifies on its first positive update;
 * loading, a seek and paused/zero-speed updates never emit by themselves. */
export function advanceSpriteAnimation(
  progress: SpriteAnimationProgress,
  metadata: SpriteAnimationMetadata,
  frameCount: number,
  elapsedMs: number,
  speed = 1,
): SpriteAnimationProgress & { frame: number; triggered: boolean } {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || !Number.isFinite(speed) || speed < 0)
    throw new Error('Invalid sprite animation elapsed time or speed')
  const previous = progress.position,
    delta = (elapsedMs / 1000) * metadata.frameRate * speed
  if (!Number.isFinite(delta) || delta > Number.MAX_SAFE_INTEGER)
    throw new Error('Sprite animation advance exceeds numeric precision')
  if (!delta) return { ...progress, frame: Math.floor(previous), triggered: false }
  const next = metadata.animated ? (previous + delta) % frameCount : Math.min(frameCount - 1, previous + delta)
  let triggered = progress.firstAdvance && previous === 0 && metadata.triggerFrame === 0
  if (metadata.triggerFrame !== null && metadata.triggerFrame < frameCount) {
    if (metadata.animated) {
      const untilTrigger = (metadata.triggerFrame - previous + frameCount) % frameCount || frameCount
      triggered ||= delta >= untilTrigger
    } else triggered ||= previous < metadata.triggerFrame && next >= metadata.triggerFrame
  }
  return { position: next, firstAdvance: false, frame: Math.floor(next), triggered }
}
