// SPDX-License-Identifier: GPL-3.0-or-later

export interface MultiplayerModSummary {
  readonly id: string
  readonly name: string
  readonly semver: string
  readonly isMapOnly: boolean
  readonly contentHash?: string
}

export interface MultiplayerModHandshakeInput {
  readonly serverManifestHash: string | null
  readonly baseManifestHash?: string | null
  readonly serverMods?: readonly MultiplayerModSummary[]
  readonly clientManifestHash?: string | null
  readonly clientMods?: readonly MultiplayerModSummary[]
  readonly clientModsMalformed?: boolean
}

export interface MultiplayerModHandshakeEvaluation {
  readonly compatible: boolean
  readonly isMapOnlyServer: boolean
  readonly missingMods: readonly MultiplayerModSummary[]
  readonly versionMismatches: ReadonlyArray<{
    readonly id: string
    readonly requiredSemver: string
    readonly clientSemver: string
  }>
  readonly contentHashMismatches: readonly string[]
  readonly unexpectedClientMods: readonly string[]
  readonly message: string
}

export type StrictMultiplayerModParseResult =
  | { readonly ok: true; readonly mods: readonly MultiplayerModSummary[] }
  | { readonly ok: false; readonly error: string }

const MOD_ID_PATTERN = /^[a-z0-9][a-z0-9._:-]{1,63}$/
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const SHA256_PATTERN = /^[0-9a-f]{64}$/
const CONTROL_CHARS = /[\x00-\x1f\x7f]/

function parseSingleSummary(item: unknown, seen: Set<string>): MultiplayerModSummary | null {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null
  const rec = item as Record<string, unknown>
  const id = typeof rec.id === 'string' ? rec.id.trim() : ''
  const semver = typeof rec.semver === 'string' ? rec.semver.trim() : ''
  if (!MOD_ID_PATTERN.test(id) || !SEMVER_PATTERN.test(semver) || seen.has(id)) return null
  if (rec.contentHash !== undefined && (typeof rec.contentHash !== 'string' || !SHA256_PATTERN.test(rec.contentHash))) {
    return null
  }
  const rawName = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : id
  if (rawName.length > 100 || CONTROL_CHARS.test(rawName)) return null
  if (rec.isMapOnly !== undefined && typeof rec.isMapOnly !== 'boolean') return null
  const contentHash = typeof rec.contentHash === 'string' ? rec.contentHash : undefined
  seen.add(id)
  return Object.freeze({
    id,
    name: rawName,
    semver,
    isMapOnly: rec.isMapOnly === true,
    ...(contentHash ? { contentHash } : {}),
  })
}

/**
 * Strict fail-closed parser for security-critical multiplayer handshake and host policy
 * validation. Rejects non-arrays, oversized lists (> `maxEntries`), duplicate IDs,
 * malformed `id` / `semver`, or invalid `contentHash` digests rather than dropping entries.
 */
export function parseMultiplayerModSummariesStrict(raw: unknown, maxEntries = 64): StrictMultiplayerModParseResult {
  if (!Array.isArray(raw)) {
    return Object.freeze({ ok: false, error: 'activeMods must be an array' })
  }
  if (raw.length > maxEntries) {
    return Object.freeze({ ok: false, error: `activeMods exceeds maximum of ${maxEntries} entries` })
  }
  const out: MultiplayerModSummary[] = []
  const seen = new Set<string>()
  for (let i = 0; i < raw.length; i++) {
    const parsed = parseSingleSummary(raw[i], seen)
    if (!parsed) {
      return Object.freeze({ ok: false, error: `Invalid mod summary at activeMods[${i}]` })
    }
    out.push(parsed)
  }
  return Object.freeze({ ok: true, mods: Object.freeze(out) })
}

/**
 * Best-effort sanitizer for untrusted public server-directory display metadata
 * (e.g., master server browser listings) with zero Node.js imports.
 */
export function normalizeMultiplayerModSummaries(raw: unknown, maxEntries = 64): readonly MultiplayerModSummary[] {
  if (!Array.isArray(raw)) return Object.freeze([])
  const out: MultiplayerModSummary[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (out.length >= maxEntries) break
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    const id = typeof rec.id === 'string' ? rec.id.trim() : ''
    const semver = typeof rec.semver === 'string' ? rec.semver.trim() : ''
    if (!MOD_ID_PATTERN.test(id) || !SEMVER_PATTERN.test(semver) || seen.has(id)) continue
    const rawName = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : id
    const name = rawName.length <= 100 && !CONTROL_CHARS.test(rawName) ? rawName : id
    const contentHash =
      typeof rec.contentHash === 'string' && SHA256_PATTERN.test(rec.contentHash) ? rec.contentHash : undefined
    seen.add(id)
    out.push(
      Object.freeze({
        id,
        name,
        semver,
        isMapOnly: rec.isMapOnly === true,
        ...(contentHash ? { contentHash } : {}),
      }),
    )
  }
  return Object.freeze(out)
}

/**
 * Fail-closed multiplayer mod-stack evaluator shared by `AuthorityServer` and the
 * sandboxed Electron renderer:
 * - Exact `serverManifestHash === clientManifestHash` always succeeds (unless client sent malformed mod metadata).
 * - Map-only servers (`serverMods.length > 0 && serverMods.every(m => m.isMapOnly)`) admit unmodded
 *   clients ONLY when `clientManifestHash === baseManifestHash` (or `baseManifestHash` is unset and
 *   client sends a valid hash) AND the client carries zero unapproved mods (never trusting client `isMapOnly`).
 * - Database / asset modded servers enforce required `(id, semver, contentHash)` and never trust
 *   client-supplied `isMapOnly` flags to excuse extra mods.
 */
export function evaluateMultiplayerModHandshake(
  input: MultiplayerModHandshakeInput,
): MultiplayerModHandshakeEvaluation {
  const serverHash = input.serverManifestHash ?? null
  const baseHash = input.baseManifestHash ?? null
  const clientHash =
    typeof input.clientManifestHash === 'string' && SHA256_PATTERN.test(input.clientManifestHash)
      ? input.clientManifestHash
      : null
  const serverMods = input.serverMods ?? []
  const clientMods = input.clientMods
  const requiredServerMods = serverMods.filter(m => !m.isMapOnly)
  const isMapOnlyServer = serverMods.length > 0 && requiredServerMods.length === 0

  if (input.clientModsMalformed) {
    return Object.freeze({
      compatible: false,
      isMapOnlyServer,
      missingMods: Object.freeze([]),
      versionMismatches: Object.freeze([]),
      contentHashMismatches: Object.freeze([]),
      unexpectedClientMods: Object.freeze([]),
      message: 'Client module manifest hash does not match the server (malformed client mod list)',
    })
  }

  const serverById = new Map<string, MultiplayerModSummary>()
  for (const sm of serverMods) {
    serverById.set(sm.id, sm)
  }

  // Never trust client-claimed `isMapOnly` flags: inspect every client mod against the server allowlist.
  const allClientMods = clientMods ?? []
  const clientById = new Map<string, MultiplayerModSummary>()
  const unexpectedClientMods: string[] = []
  for (const cm of allClientMods) {
    clientById.set(cm.id, cm)
    if (!serverById.has(cm.id)) {
      unexpectedClientMods.push(`${cm.id}@${cm.semver}`)
    }
  }

  if (!serverHash) {
    return Object.freeze({
      compatible: true,
      isMapOnlyServer,
      missingMods: Object.freeze([]),
      versionMismatches: Object.freeze([]),
      contentHashMismatches: Object.freeze([]),
      unexpectedClientMods: Object.freeze([]),
      message: 'Mod stack matches server',
    })
  }

  if (clientHash === serverHash && unexpectedClientMods.length === 0) {
    return Object.freeze({
      compatible: true,
      isMapOnlyServer,
      missingMods: Object.freeze([]),
      versionMismatches: Object.freeze([]),
      contentHashMismatches: Object.freeze([]),
      unexpectedClientMods: Object.freeze([]),
      message: 'Mod stack matches server',
    })
  }

  // Map-only server: admit unmodded base-game clients (or clients carrying only matching server map mods)
  // only when `baseManifestHash` is verified against `clientManifestHash`.
  if (isMapOnlyServer && unexpectedClientMods.length === 0) {
    let mapModsValid = true
    for (const cm of allClientMods) {
      const sm = serverById.get(cm.id)
      if (!sm || sm.semver !== cm.semver || (sm.contentHash && sm.contentHash !== cm.contentHash)) {
        mapModsValid = false
        break
      }
    }
    const baseMatches =
      baseHash !== null
        ? clientHash !== null && clientHash === baseHash
        : allClientMods.length === 0 && clientHash !== null
    if (mapModsValid && baseMatches) {
      return Object.freeze({
        compatible: true,
        isMapOnlyServer: true,
        missingMods: Object.freeze([]),
        versionMismatches: Object.freeze([]),
        contentHashMismatches: Object.freeze([]),
        unexpectedClientMods: Object.freeze([]),
        message: 'Server runs map-only mods; unmodded client admitted seamlessly',
      })
    }
  }

  if (serverMods.length === 0 && allClientMods.length === 0) {
    return Object.freeze({
      compatible: false,
      isMapOnlyServer: false,
      missingMods: Object.freeze([]),
      versionMismatches: Object.freeze([]),
      contentHashMismatches: Object.freeze([]),
      unexpectedClientMods: Object.freeze([]),
      message: 'Client module manifest hash does not match the server',
    })
  }

  const missingMods: MultiplayerModSummary[] = []
  const versionMismatches: Array<{
    readonly id: string
    readonly requiredSemver: string
    readonly clientSemver: string
  }> = []
  const contentHashMismatches: string[] = []

  for (const req of requiredServerMods) {
    const found = clientById.get(req.id)
    if (!found) {
      missingMods.push(req)
      continue
    }
    if (found.semver !== req.semver) {
      versionMismatches.push(
        Object.freeze({
          id: req.id,
          requiredSemver: req.semver,
          clientSemver: found.semver,
        }),
      )
      continue
    }
    if (req.contentHash && found.contentHash !== req.contentHash) {
      contentHashMismatches.push(`${req.id}@${req.semver}`)
    }
  }

  // Also check any optional server map-only mods that the client actually has installed for version/hash drift.
  for (const sm of serverMods) {
    if (!sm.isMapOnly) continue
    const found = clientById.get(sm.id)
    if (!found) continue
    if (found.semver !== sm.semver) {
      versionMismatches.push(
        Object.freeze({
          id: sm.id,
          requiredSemver: sm.semver,
          clientSemver: found.semver,
        }),
      )
    } else if (sm.contentHash && found.contentHash !== sm.contentHash) {
      contentHashMismatches.push(`${sm.id}@${sm.semver}`)
    }
  }

  // When a server runs BOTH required DB/asset mods AND optional server-side map-only mods,
  // a client carrying the exact cryptographic SHA-256 `contentHash` of every required mod
  // (and zero unexpected mods) has a different combined `manifestHash` only because of the
  // optional map-only overlay; admit only when every required mod carries a verified `contentHash`.
  const hasOptionalServerMapMods = serverMods.length > requiredServerMods.length && requiredServerMods.length > 0
  const allRequiredCryptographicallyPinned =
    requiredServerMods.length > 0 && requiredServerMods.every(m => Boolean(m.contentHash))

  if (
    hasOptionalServerMapMods &&
    allRequiredCryptographicallyPinned &&
    clientMods !== undefined &&
    missingMods.length === 0 &&
    versionMismatches.length === 0 &&
    contentHashMismatches.length === 0 &&
    unexpectedClientMods.length === 0
  ) {
    return Object.freeze({
      compatible: true,
      isMapOnlyServer,
      missingMods: Object.freeze([]),
      versionMismatches: Object.freeze([]),
      contentHashMismatches: Object.freeze([]),
      unexpectedClientMods: Object.freeze([]),
      message: 'Required non-map-only mod stack matches server',
    })
  }

  const reasons: string[] = []
  if (missingMods.length > 0) {
    reasons.push(`missing required mods: ${missingMods.map(m => `${m.id}@${m.semver}`).join(', ')}`)
  }
  if (versionMismatches.length > 0) {
    reasons.push(
      `version mismatch: ${versionMismatches
        .map(v => `${v.id} (server ${v.requiredSemver}, client ${v.clientSemver})`)
        .join(', ')}`,
    )
  }
  if (contentHashMismatches.length > 0) {
    reasons.push(`modified archive digest: ${contentHashMismatches.join(', ')}`)
  }
  if (unexpectedClientMods.length > 0) {
    reasons.push(`disable extra client mods: ${unexpectedClientMods.join(', ')}`)
  }

  const message =
    reasons.length > 0
      ? `Client module manifest hash does not match the server (${reasons.join('; ')})`
      : 'Client module manifest hash does not match the server'

  return Object.freeze({
    compatible: false,
    isMapOnlyServer,
    missingMods: Object.freeze(missingMods),
    versionMismatches: Object.freeze(versionMismatches),
    contentHashMismatches: Object.freeze(contentHashMismatches),
    unexpectedClientMods: Object.freeze(unexpectedClientMods),
    message,
  })
}
