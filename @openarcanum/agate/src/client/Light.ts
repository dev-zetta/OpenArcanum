import type { Texture } from 'pixi.js'

/** A rendered mask, after authority has selected color and visibility. Native
 * owner flags and serialized fields are not interpreted or written here. */
export interface LightMaskDefinition {
  readonly location: unknown
  readonly offset?: unknown
  readonly rgb: unknown
  readonly enabled?: boolean
  readonly dark?: boolean
}
export interface LightMaskSnapshot {
  readonly position: Readonly<{ x: number; y: number }>
  readonly hotspot: Readonly<{ x: number; y: number }>
  readonly rgb: readonly number[]
  readonly enabled: boolean
  readonly dark: boolean
  readonly frame: Readonly<{ x: number; y: number; width: number; height: number }>
  readonly original: Readonly<{ width: number; height: number }>
}
export interface LightDriver {
  update(value: LightMaskDefinition, texture?: Texture, hotspot?: unknown): void
  snapshot(): LightMaskSnapshot
  remove(): void
}
const drivers = new WeakMap<Light, LightDriver>()

/** Retirement drops the driver, so a retained handle cannot retain a layer or
 * update its replacement. The empty constructor also preserves compatibility
 * with the old Scene stub; only LightLayer creates a live resource. */
export default class Light {
  get destroyed(): boolean {
    return !drivers.has(this)
  }
  get snapshot(): LightMaskSnapshot {
    const driver = drivers.get(this)
    if (!driver) throw new Error('Light resource is retired')
    return driver.snapshot()
  }
  update(value: LightMaskDefinition, texture?: Texture, hotspot?: unknown): void {
    const driver = drivers.get(this)
    if (!driver) throw new Error('Light resource is retired')
    driver.update(value, texture, hotspot)
  }
  destroy(): void {
    drivers.get(this)?.remove()
  }
}

/** Backend registration helpers; callers holding a handle receive no driver. */
export function createLightHandle(driver: LightDriver): Light {
  const light = new Light()
  drivers.set(light, driver)
  return light
}
export function retireLightHandle(light: Light): void {
  drivers.delete(light)
}
