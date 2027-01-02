// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
export interface SchematicSmokeFixture {
  readonly items: readonly { readonly id: string; readonly basicPrototypeId: number; readonly prototypeId: number }[]
  readonly checkpoint: Readonly<{
    path: string
    bytes: number
    sha256: string
    version: number
    rulesVersion: string
    contentIdentity: string
    sections: readonly string[]
  }>
}
export interface SoggSmokeFixture {
  readonly checkpoint: SchematicSmokeFixture['checkpoint']
  readonly playerLocation: readonly [number, number]
}
/** Electron reports an empty mediaTypes list for display capture. Device
 * camera/microphone requests name their device types and must remain denied.
 * Only the host-held smoke lease can arm this additional request permission. */
export function allowSchematicSmokeMediaRequest(permission: string, mediaTypes: unknown, armed: boolean): boolean {
  return armed && permission === 'media' && Array.isArray(mediaTypes) && mediaTypes.length === 0
}
const fail = (message: string): never => {
  throw Error('Schematic smoke: ' + message)
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    return fail('exact own data required')
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value') || !d.enumerable) return fail('own ' + key + ' required')
    out[key] = d.value
  }
  return out
}
function bytes(filename: string, maximum: number): Buffer {
  const fd = fs.openSync(filename, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  try {
    const before = fs.fstatSync(fd)
    if (!before.isFile() || before.size < 1 || before.size > maximum) return fail('bounded regular input required')
    const buffer = Buffer.alloc(before.size + 1)
    let count = 0
    while (count < buffer.length) {
      const n = fs.readSync(fd, buffer, count, buffer.length - count, count)
      if (!n) break
      count += n
    }
    const stamp = (v: fs.Stats) => [v.dev, v.ino, v.size, v.mtimeMs, v.ctimeMs].join(':')
    if (
      count !== before.size ||
      stamp(before) !== stamp(fs.fstatSync(fd)) ||
      stamp(before) !== stamp(fs.lstatSync(filename))
    )
      return fail('input changed while reading')
    return buffer.subarray(0, count)
  } finally {
    fs.closeSync(fd)
  }
}
/** Smoke-only host file copying, never a gameplay restore capability. The
 * ordinary owner Load command still validates the complete genuine checkpoint.
 * A private destination opened with wx cannot replace the user's save. */
export function prepareSchematicSmokeFixture(
  packetFile: string,
  options: { dataPath: string; scriptManifestPath: string; mapId: string; checkpointPath: string },
): SchematicSmokeFixture {
  if (!path.isAbsolute(packetFile) || !path.isAbsolute(options.checkpointPath))
    return fail('absolute private paths required')
  const packet = data(JSON.parse(bytes(packetFile, 65536).toString('utf8')), [
    'format',
    'version',
    'dataPath',
    'scriptManifestPath',
    'mapId',
    'checkpoint',
    'items',
  ])
  if (
    packet.format !== 'openarcanum-schematic-smoke' ||
    packet.version !== 1 ||
    packet.dataPath !== options.dataPath ||
    packet.scriptManifestPath !== options.scriptManifestPath ||
    packet.mapId !== options.mapId ||
    packet.mapId !== 'Arcanum1-024-fixed'
  )
    return fail('exact original-data launch required')
  const reference = data(packet.checkpoint, ['path', 'bytes', 'sha256'])
  if (
    typeof reference.path !== 'string' ||
    !path.isAbsolute(reference.path) ||
    !Number.isSafeInteger(reference.bytes) ||
    (reference.bytes as number) < 1 ||
    (reference.bytes as number) > 64 * 1024 * 1024 ||
    typeof reference.sha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(reference.sha256)
  )
    return fail('bounded checkpoint reference required')
  if (
    !Array.isArray(packet.items) ||
    types.isProxy(packet.items) ||
    packet.items.length !== 4 ||
    Object.getPrototypeOf(packet.items) !== Array.prototype ||
    Reflect.ownKeys(packet.items).length !== 5
  )
    return fail('four original ground items required')
  const basics = [14073, 14073, 10061, 10062],
    ids = new Set<string>()
  const items = Object.freeze(
    Array.from({ length: 4 }, (_, i) => {
      const descriptor = Object.getOwnPropertyDescriptor(packet.items as unknown[], String(i))
      if (!descriptor || !Object.hasOwn(descriptor, 'value')) return fail('own item required')
      const r = data(descriptor.value, ['id', 'basicPrototypeId', 'prototypeId'])
      if (
        typeof r.id !== 'string' ||
        !r.id.startsWith('authority:item:') ||
        r.id.length > 1024 ||
        /[\x00-\x1f\x7f]/.test(r.id) ||
        ids.has(r.id) ||
        r.basicPrototypeId !== basics[i] ||
        r.prototypeId !== basics[i]! + 20
      )
        return fail('genuine item manifest required')
      ids.add(r.id)
      return Object.freeze({ id: r.id, basicPrototypeId: basics[i]!, prototypeId: r.prototypeId as number })
    }),
  )
  const checkpoint = bytes(reference.path, 64 * 1024 * 1024)
  if (
    checkpoint.length !== reference.bytes ||
    createHash('sha256').update(checkpoint).digest('hex') !== reference.sha256
  )
    return fail('checkpoint hash changed')
  // Expectations come from the exact genuine seed, not a stale harness schema.
  // This does not admit it to the world: ordinary public Load remains mandatory.
  const identity = JSON.parse(checkpoint.toString('utf8'))
  if (
    !identity ||
    typeof identity !== 'object' ||
    Array.isArray(identity) ||
    identity.format !== 'openarcanum-local-checkpoint' ||
    !Number.isSafeInteger(identity.version) ||
    identity.version < 1 ||
    typeof identity.rulesVersion !== 'string' ||
    identity.rulesVersion.length < 1 ||
    identity.rulesVersion.length > 16384 ||
    typeof identity.contentIdentity !== 'string' ||
    !/^[a-f0-9]{64}$/.test(identity.contentIdentity) ||
    identity.mapId !== options.mapId
  )
    return fail('checkpoint identity metadata required')
  const sections = Object.freeze(
    Object.keys(identity)
      .filter(key => key !== 'savedAt')
      .sort(),
  )
  fs.writeFileSync(options.checkpointPath, checkpoint, { flag: 'wx', mode: 0o600 })
  return Object.freeze({
    items,
    checkpoint: Object.freeze({
      path: reference.path,
      bytes: reference.bytes as number,
      sha256: reference.sha256,
      version: identity.version,
      rulesVersion: identity.rulesVersion,
      contentIdentity: identity.contentIdentity,
      sections,
    }),
  })
}
/** The current Sogg recording starts by publicly loading an engine-owned
 * approach checkpoint. The packet grants no ordinary startup/save capability. */
export function prepareSoggSmokeFixture(
  packetFile: string,
  options: { dataPath: string; scriptManifestPath: string; mapId: string; checkpointPath: string },
): SoggSmokeFixture {
  if (!path.isAbsolute(packetFile) || !path.isAbsolute(options.checkpointPath))
    return fail('absolute private paths required')
  const packet = data(JSON.parse(bytes(packetFile, 65536).toString('utf8')), [
    'format',
    'version',
    'dataPath',
    'scriptManifestPath',
    'mapId',
    'checkpoint',
  ])
  if (
    packet.format !== 'openarcanum-sogg-smoke' ||
    packet.version !== 1 ||
    packet.dataPath !== options.dataPath ||
    packet.scriptManifestPath !== options.scriptManifestPath ||
    packet.mapId !== options.mapId ||
    packet.mapId !== 'Arcanum1-024-fixed'
  )
    return fail('exact current Sogg original-data launch required')
  const reference = data(packet.checkpoint, ['path', 'bytes', 'sha256'])
  if (
    typeof reference.path !== 'string' ||
    !path.isAbsolute(reference.path) ||
    !Number.isSafeInteger(reference.bytes) ||
    (reference.bytes as number) < 1 ||
    (reference.bytes as number) > 64 * 1024 * 1024 ||
    typeof reference.sha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(reference.sha256)
  )
    return fail('bounded checkpoint reference required')
  const checkpoint = bytes(reference.path, 64 * 1024 * 1024)
  if (
    checkpoint.length !== reference.bytes ||
    createHash('sha256').update(checkpoint).digest('hex') !== reference.sha256
  )
    return fail('checkpoint hash changed')
  const v = JSON.parse(checkpoint.toString('utf8'))
  if (
    !v ||
    typeof v !== 'object' ||
    Array.isArray(v) ||
    v.format !== 'openarcanum-local-checkpoint' ||
    !Number.isSafeInteger(v.version) ||
    v.version < 1 ||
    typeof v.rulesVersion !== 'string' ||
    v.rulesVersion.length < 1 ||
    v.rulesVersion.length > 16384 ||
    typeof v.contentIdentity !== 'string' ||
    !/^[a-f0-9]{64}$/.test(v.contentIdentity) ||
    v.mapId !== options.mapId ||
    v.actor?.id !== '0' ||
    !Array.isArray(v.actor.location) ||
    v.actor.location.length !== 2 ||
    !v.actor.location.every(Number.isSafeInteger)
  )
    return fail('Sogg checkpoint identity metadata required')
  const pin = Object.freeze({
    path: reference.path,
    bytes: reference.bytes as number,
    sha256: reference.sha256,
    version: v.version,
    rulesVersion: v.rulesVersion,
    contentIdentity: v.contentIdentity,
    sections: Object.freeze(
      Object.keys(v)
        .filter(key => key !== 'savedAt')
        .sort(),
    ),
  })
  fs.writeFileSync(options.checkpointPath, checkpoint, { flag: 'wx', mode: 0o600 })
  return Object.freeze({
    checkpoint: pin,
    playerLocation: Object.freeze([...v.actor.location]) as unknown as readonly [number, number],
  })
}
