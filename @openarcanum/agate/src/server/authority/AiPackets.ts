import { exactKeys, integer } from './AuthorityTypes'

/** Minimal reviewed projection of original AI packet D17. The rest of a packet
 * is not a behavior implementation. Missing identities never inherit packet 0. */
export function loadAiDoorPermissions(value: unknown): ReadonlyMap<number, boolean> {
  if (value === null) return new Map()
  if (
    !exactKeys(value, ['format', 'version', 'packets']) ||
    value.format !== 'openarcanum-ai-packets' ||
    value.version !== 1 ||
    !Array.isArray(value.packets) ||
    value.packets.length > 4096
  )
    throw new Error('Invalid AI packet catalog')
  const packets = new Map<number, boolean>()
  for (const packet of value.packets) {
    if (
      !exactKeys(packet, ['id', 'canOpenDoors']) ||
      !integer(packet.id) ||
      packet.id < 0 ||
      packet.id > 2147483647 ||
      typeof packet.canOpenDoors !== 'boolean' ||
      packets.has(packet.id)
    )
      throw new Error('Invalid AI packet door permission')
    packets.set(packet.id, packet.canOpenDoors)
  }
  return packets
}
