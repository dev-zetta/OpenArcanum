// SPDX-License-Identifier: GPL-3.0-or-later
/**465530 visits each current worn slot afresh. The host owns the temporary
 * equipment mode,467E80 light consequences and actual item25/24 attachments. */
export interface OriginalTechnicalEquipmentHost {
  worn(slot: number): string | null
  withRefresh<T>(body: () => T): T
  refreshLight(itemId: string): void
  wield(itemId: string, point: 25 | 24): void
}
function completed(value: unknown): void {
  if (value && typeof (value as PromiseLike<unknown>).then === 'function') {
    void Promise.resolve(value).catch(() => {})
    throw new Error('Technical equipment refresh must finish synchronously')
  }
  if (value !== undefined) throw new Error('Technical equipment effect must return no value')
}
export function refreshOriginalTechnicalEquipment(host: OriginalTechnicalEquipmentHost): void {
  for (let slot = 1000; slot < 1009; slot++) {
    const item = host.worn(slot)
    if (item === null) continue
    if (typeof item !== 'string' || !item || item.length > 2048) throw new Error('Current worn item identity required')
    completed(
      host.withRefresh(() => {
        completed(host.refreshLight(item))
        completed(host.wield(item, 25))
        completed(host.wield(item, 24))
      }),
    )
  }
}
