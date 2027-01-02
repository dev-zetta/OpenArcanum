#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, promisify } from 'node:util'

import { analyzeVideoProfileBundle } from '../verify/analyze-video-profile.mts'

const execFileAsync = promisify(execFile)

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = path.resolve(SCRIPT_DIR, '../..')
const WITH_LOCAL_TMP = path.join(REPO_ROOT, 'scripts/with-local-tmp.mts')
const RETAIL_LAUNCH = path.join(REPO_ROOT, 'scripts/launch/retail-oamod-launch.cts')
const INSTALL_PERFETTO = path.join(REPO_ROOT, 'scripts/playtest/install-perfetto.py')
const TRACE_PROCESSOR = path.join(REPO_ROOT, 'local-data/tools/perfetto/trace_processor_shell')
export const DEFAULT_SESSION_FILE = path.join(REPO_ROOT, 'local-tmp/playtest/session.json')

export interface PlaytestSessionInfo {
  readonly pid: number
  readonly host: string
  readonly port: number
  readonly token: string
  readonly startedAt: string
  readonly dataPath: string
  readonly uiRoot: string
  readonly uncapped?: boolean
}

export const PERFETTO_SQL_PRESETS: Readonly<Record<string, string>> = {
  top_slices: `
    SELECT
      name,
      category,
      COUNT(*) AS calls,
      ROUND(SUM(dur) / 1e6, 2) AS total_ms,
      ROUND(AVG(dur) / 1e6, 3) AS avg_ms,
      ROUND(MAX(dur) / 1e6, 2) AS max_ms
    FROM slice
    WHERE dur > 0
    GROUP BY name, category
    ORDER BY SUM(dur) DESC
    LIMIT 25;
  `,
  long_slices: `
    SELECT
      name,
      category,
      ROUND(ts / 1e6, 2) AS ts_ms,
      ROUND(dur / 1e6, 2) AS dur_ms
    FROM slice
    WHERE dur >= 8000000
    ORDER BY dur DESC
    LIMIT 30;
  `,
  webgpu_gpu: `
    SELECT
      name,
      category,
      COUNT(*) AS calls,
      ROUND(SUM(dur) / 1e6, 2) AS total_ms,
      ROUND(MAX(dur) / 1e6, 2) AS max_ms
    FROM slice
    WHERE category LIKE '%gpu%' OR category LIKE '%viz%' OR name LIKE '%GPU%' OR name LIKE '%WebGPU%' OR name LIKE '%Dawn%' OR name LIKE '%Vulkan%'
    GROUP BY name, category
    ORDER BY SUM(dur) DESC
    LIMIT 25;
  `,
  v8_js: `
    SELECT
      name,
      category,
      COUNT(*) AS calls,
      ROUND(SUM(dur) / 1e6, 2) AS total_ms,
      ROUND(MAX(dur) / 1e6, 2) AS max_ms
    FROM slice
    WHERE category LIKE '%v8%' OR name LIKE '%V8%' OR name LIKE '%GC%' OR name LIKE '%FunctionCall%'
    GROUP BY name, category
    ORDER BY SUM(dur) DESC
    LIMIT 25;
  `,
  process_threads: `
    SELECT
      process.name AS process_name,
      thread.name AS thread_name,
      COUNT(slice.id) AS slice_count,
      ROUND(SUM(slice.dur) / 1e6, 2) AS total_dur_ms
    FROM slice
    JOIN thread_track ON slice.track_id = thread_track.id
    JOIN thread USING (utid)
    LEFT JOIN process USING (upid)
    GROUP BY process.name, thread.name
    ORDER BY SUM(slice.dur) DESC
    LIMIT 25;
  `,
}

const ALLOWED_PLAYTEST_HOSTS = new Set(['127.0.0.1', '::1', '[::1]'])

export function readSessionFile(sessionFile = DEFAULT_SESSION_FILE): PlaytestSessionInfo | null {
  try {
    if (!fs.existsSync(sessionFile)) return null
    const st = fs.lstatSync(sessionFile)
    if (!st.isFile() || st.isSymbolicLink() || st.size > 65536) return null
    const parsed = JSON.parse(fs.readFileSync(sessionFile, 'utf8')) as PlaytestSessionInfo
    if (!parsed || typeof parsed !== 'object') return null
    const host = String(parsed.host ?? '127.0.0.1')
      .trim()
      .toLowerCase()
    if (!ALLOWED_PLAYTEST_HOSTS.has(host)) {
      throw new Error(`Refusing non-loopback playtest session host "${String(parsed.host)}" in ${sessionFile}`)
    }
    if (
      typeof parsed.port !== 'number' ||
      !Number.isInteger(parsed.port) ||
      parsed.port < 1 ||
      parsed.port > 65535 ||
      typeof parsed.token !== 'string' ||
      !parsed.token.trim()
    ) {
      return null
    }
    return {
      ...parsed,
      host: host === '[::1]' ? '::1' : host,
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('non-loopback')) throw err
    return null
  }
}

export async function callPlaytestApi(
  method: 'GET' | 'POST',
  endpoint: string,
  body?: Record<string, unknown>,
  sessionFile = DEFAULT_SESSION_FILE,
): Promise<unknown> {
  const session = readSessionFile(sessionFile)
  if (!session) {
    throw new Error(`No active playtest session at ${sessionFile}. Run 'launch' first.`)
  }
  const urlHost = session.host === '::1' ? '[::1]' : session.host
  const res = await fetch(`http://${urlHost}:${session.port}${endpoint}`, {
    method,
    signal: AbortSignal.timeout(30_000),
    headers: {
      Authorization: `Bearer ${session.token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await res.text()
  let parsed: unknown = text
  try {
    parsed = JSON.parse(text)
  } catch {}
  if (!res.ok) {
    throw new Error(
      `Playtest API ${method} ${endpoint} failed (${res.status}): ${typeof parsed === 'string' ? parsed : JSON.stringify(parsed)}`,
    )
  }
  return parsed
}

export async function launchPlaytestSession(
  options: {
    readonly show?: boolean
    readonly uncapped?: boolean
    readonly deviceScaleFactor?: number
    readonly sessionFile?: string
    readonly timeoutMs?: number
  } = {},
): Promise<unknown> {
  const sessionFile = options.sessionFile ?? DEFAULT_SESSION_FILE
  const wantUncapped = Boolean(options.uncapped)
  const existing = readSessionFile(sessionFile)
  if (existing) {
    if (Boolean(existing.uncapped) !== wantUncapped) {
      await stopPlaytestSession(sessionFile)
    } else {
      try {
        const live = await callPlaytestApi('GET', '/status', undefined, sessionFile)
        return {
          reusedExistingSession: true,
          session: {
            pid: existing.pid,
            port: existing.port,
            startedAt: existing.startedAt,
            uncapped: Boolean(existing.uncapped),
          },
          status: live,
        }
      } catch {
        try {
          fs.unlinkSync(sessionFile)
        } catch {}
      }
    }
  }

  fs.mkdirSync(path.dirname(sessionFile), { recursive: true, mode: 0o700 })
  const logFile = path.join(path.dirname(sessionFile), 'electron-playtest.log')
  const logFd = fs.openSync(logFile, 'w', 0o600)
  const args = [WITH_LOCAL_TMP, process.execPath, RETAIL_LAUNCH, `--playtest-session=${sessionFile}`]
  if (options.show !== false) args.push('--show')
  if (wantUncapped) args.push('--uncapped')
  if (typeof options.deviceScaleFactor === 'number' && Number.isFinite(options.deviceScaleFactor)) {
    args.push(`--force-device-scale-factor=${options.deviceScaleFactor}`)
  }

  const child = spawn(process.execPath, args, {
    cwd: REPO_ROOT,
    detached: true,
    stdio: ['ignore', logFd, logFd],
  })
  child.unref()
  fs.closeSync(logFd)

  const deadline = Date.now() + (options.timeoutMs ?? 25000)
  while (Date.now() < deadline) {
    const info = readSessionFile(sessionFile)
    if (info) {
      try {
        const status = await callPlaytestApi('GET', '/status', undefined, sessionFile)
        return { launched: true, pid: info.pid, port: info.port, logFile, status }
      } catch {}
    }
    await new Promise(resolve => setTimeout(resolve, 180))
  }
  const tail = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').slice(-1500) : ''
  throw new Error(`Timed out waiting for playtest session at ${sessionFile}. Log tail:\n${tail}`)
}

export async function stopPlaytestSession(sessionFile = DEFAULT_SESSION_FILE): Promise<unknown> {
  const existing = readSessionFile(sessionFile)
  if (!existing) return { ok: true, alreadyStopped: true }
  try {
    await callPlaytestApi('POST', '/stop', {}, sessionFile)
  } catch {}
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    if (!readSessionFile(sessionFile)) break
    await new Promise(resolve => setTimeout(resolve, 120))
  }
  try {
    if (fs.existsSync(sessionFile)) fs.unlinkSync(sessionFile)
  } catch {}
  return { ok: true, stoppedPid: existing.pid }
}

export async function ensurePerfettoInstalled(): Promise<string> {
  if (fs.existsSync(TRACE_PROCESSOR)) return TRACE_PROCESSOR
  await execFileAsync('python3', [INSTALL_PERFETTO], { cwd: REPO_ROOT, timeout: 120000 })
  if (!fs.existsSync(TRACE_PROCESSOR)) {
    throw new Error(`Perfetto trace_processor_shell missing at ${TRACE_PROCESSOR}`)
  }
  return TRACE_PROCESSOR
}

export async function runPerfettoQuery(options: {
  readonly tracePath: string
  readonly sql?: string
  readonly preset?: string
}): Promise<unknown> {
  const binary = await ensurePerfettoInstalled()
  const resolvedTrace = path.resolve(REPO_ROOT, options.tracePath)
  if (!fs.existsSync(resolvedTrace)) {
    throw new Error(`Trace file not found: ${resolvedTrace}`)
  }
  const query = options.sql?.trim()
    ? options.sql.trim()
    : options.preset && PERFETTO_SQL_PRESETS[options.preset]
      ? PERFETTO_SQL_PRESETS[options.preset]!
      : PERFETTO_SQL_PRESETS.top_slices!

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfetto-sql-'))
  const sqlFile = path.join(tmpDir, 'query.sql')
  try {
    fs.writeFileSync(sqlFile, query.endsWith(';') ? `${query}\n` : `${query};\n`, 'utf8')
    const { stdout, stderr } = await execFileAsync(binary, ['--query-file', sqlFile, resolvedTrace], {
      cwd: REPO_ROOT,
      timeout: 60000,
      maxBuffer: 16 * 1024 * 1024,
    })
    return {
      ok: true,
      tracePath: resolvedTrace,
      preset: options.preset ?? (options.sql ? null : 'top_slices'),
      sql: query.trim(),
      output: stdout.trim(),
      stderr: stderr.trim() || null,
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

async function cliMain(): Promise<void> {
  const subcommand = process.argv[2] ?? 'help'
  const { values } = parseArgs({
    args: process.argv.slice(3),
    options: {
      show: { type: 'boolean', default: true },
      uncapped: { type: 'boolean', default: false },
      'no-video': { type: 'boolean', default: false },
      zoom: { type: 'string' },
      mode: { type: 'string', default: 'pregen' },
      'pregen-index': { type: 'string', default: '0' },
      'hero-name': { type: 'string' },
      race: { type: 'string' },
      gender: { type: 'string' },
      background: { type: 'string' },
      portrait: { type: 'string' },
      'shop-items': { type: 'string' },
      'open-shop': { type: 'boolean', default: false },
      'pause-at-chargen': { type: 'boolean', default: false },
      'combat-mode': { type: 'string' },
      'called-shot': { type: 'string' },
      critical: { type: 'string' },
      gait: { type: 'string' },
      amount: { type: 'string' },
      stone: { type: 'string' },
      'alignment-delta': { type: 'string' },
      'reaction-delta': { type: 'string' },
      'fine-attire': { type: 'boolean', default: false },
      weight: { type: 'string' },
      damage: { type: 'string' },
      material: { type: 'string' },
      ticks: { type: 'string' },
      cure: { type: 'boolean', default: false },
      weapon: { type: 'string' },
      'ammo-kind': { type: 'string' },
      capacity: { type: 'string' },
      reserve: { type: 'string' },
      title: { type: 'string' },
      body: { type: 'string' },
      reputation: { type: 'string' },
      grenade: { type: 'string' },
      merchant: { type: 'string' },
      'advance-hours': { type: 'string' },
      affinity: { type: 'string' },
      aptitude: { type: 'string' },
      check: { type: 'string' },
      difficulty: { type: 'string' },
      'bribe-cost': { type: 'string' },
      intel: { type: 'string' },
      method: { type: 'string' },
      device: { type: 'string' },
      'charge-kind': { type: 'string' },
      cost: { type: 'string' },
      recharge: { type: 'string' },
      outcome: { type: 'string' },
      alignment: { type: 'string' },
      town: { type: 'string' },
      crime: { type: 'string' },
      witnessed: { type: 'string' },
      witness: { type: 'string' },
      persuasion: { type: 'string' },
      upkeep: { type: 'string' },
      'max-charges': { type: 'string' },
      wear: { type: 'string' },
      repair: { type: 'string' },
      ambient: { type: 'string' },
      'light-source': { type: 'string' },
      prowling: { type: 'boolean', default: false },
      xp: { type: 'string' },
      source: { type: 'string' },
      'weapon-kind': { type: 'string' },
      ranks: { type: 'string' },
      training: { type: 'string' },
      reaction: { type: 'string' },
      channel: { type: 'string' },
      resistance: { type: 'string' },
      ac: { type: 'string' },
      god: { type: 'string' },
      offering: { type: 'string' },
      distance: { type: 'string' },
      strength: { type: 'string' },
      perception: { type: 'string' },
      dark: { type: 'boolean', default: false },
      slot: { type: 'string' },
      trap: { type: 'string' },
      gold: { type: 'string' },
      bidder: { type: 'string' },
      corpse: { type: 'string' },
      disintegrated: { type: 'boolean', default: false },
      expertise: { type: 'string' },
      hour: { type: 'string' },
      defense: { type: 'string' },
      decoys: { type: 'string' },
      'incoming-spell': { type: 'boolean', default: false },
      weather: { type: 'string' },
      recover: { type: 'boolean', default: false },
      'end-turn': { type: 'boolean', default: false },
      enabled: { type: 'string' },
      power: { type: 'string' },
      deed: { type: 'string' },
      kind: { type: 'string' },
      x: { type: 'string' },
      y: { type: 'string' },
      target: { type: 'string' },
      index: { type: 'string' },
      text: { type: 'string' },
      close: { type: 'boolean', default: false },
      action: { type: 'string', default: 'take-all' },
      item: { type: 'string' },
      destination: { type: 'string' },
      'fast-travel': { type: 'string' },
      'transit-kind': { type: 'string' },
      'plot-only': { type: 'boolean', default: false },
      'trigger-encounter': { type: 'boolean', default: false },
      'encounter-kind': { type: 'string' },
      'resolve-encounter': { type: 'string' },
      'add-note': { type: 'string' },
      'note-text': { type: 'string' },
      'delete-note': { type: 'string' },
      npc: { type: 'string' },
      wager: { type: 'string' },
      'for-item': { type: 'boolean', default: false },
      'pre-wear': { type: 'string' },
      roll: { type: 'string' },
      injury: { type: 'string' },
      poison: { type: 'string' },
      follower: { type: 'string' },
      order: { type: 'string' },
      window: { type: 'string' },
      'save-slot': { type: 'string' },
      'load-slot': { type: 'string' },
      'delete-slot': { type: 'string' },
      allocate: { type: 'string' },
      'allocate-skill': { type: 'string' },
      'auto-level': { type: 'string' },
      'grant-xp': { type: 'string' },
      'open-barter': { type: 'string' },
      'skill-category': { type: 'string' },
      drum: { type: 'string' },
      'book-tab': { type: 'string' },
      college: { type: 'string' },
      discipline: { type: 'string' },
      spell: { type: 'string' },
      schematic: { type: 'string' },
      key: { type: 'string' },
      click: { type: 'string' },
      xy: { type: 'string' },
      'out-dir': { type: 'string' },
      name: { type: 'string' },
      tool: { type: 'string' },
      args: { type: 'string' },
      fps: { type: 'string' },
      'max-duration': { type: 'string' },
      recording: { type: 'string' },
      'extract-spikes': { type: 'boolean', default: false },
      screen: { type: 'string' },
      reference: { type: 'string' },
      threshold: { type: 'string' },
      trace: { type: 'string' },
      sql: { type: 'string' },
      preset: { type: 'string' },
    },
    strict: false,
  })

  let result: unknown
  switch (subcommand) {
    case 'launch':
      result = await launchPlaytestSession({
        show: !(values as Record<string, unknown>).headless,
        uncapped: Boolean(values.uncapped),
      })
      break
    case 'status':
      result = {
        perfettoInstalled: fs.existsSync(TRACE_PROCESSOR),
        perfettoPresets: Object.keys(PERFETTO_SQL_PRESETS),
        sessionActive: Boolean(readSessionFile()),
        ...(readSessionFile() ? { live: await callPlaytestApi('GET', '/status') } : {}),
      }
      break
    case 'start-game':
      result = await callPlaytestApi('POST', '/start-game', {
        mode: values.mode,
        pregenIndex: Number(values['pregen-index'] ?? '0'),
        ...(typeof values['hero-name'] === 'string' ? { heroName: values['hero-name'] } : {}),
        ...(typeof values.race === 'string' ? { race: values.race } : {}),
        ...(typeof values.gender === 'string' ? { gender: values.gender } : {}),
        ...(typeof values.background === 'string' ? { background: values.background } : {}),
        ...(typeof values.portrait === 'string' ? { portrait: values.portrait } : {}),
        ...(typeof values['shop-items'] === 'string' ? { shopItems: values['shop-items'] } : {}),
        ...(values['open-shop'] ? { openShop: true } : {}),
        ...(values['pause-at-chargen'] ? { pauseAtChargen: true } : {}),
      })
      break
    case 'walk':
      result = await callPlaytestApi('POST', '/walk', {
        x: Number(values.x),
        y: Number(values.y),
      })
      break
    case 'interact':
      result = await callPlaytestApi('POST', '/interact', { targetId: String(values.target ?? '') })
      break
    case 'dialogue':
      result = await callPlaytestApi('POST', '/dialogue', {
        ...(values.index !== undefined ? { optionIndex: Number(values.index) } : {}),
        ...(values.text !== undefined ? { optionText: String(values.text) } : {}),
        ...(values.close ? { close: true } : {}),
      })
      break
    case 'loot':
      result = await callPlaytestApi('POST', '/loot', {
        action: String(values.action ?? 'take-all'),
        ...(values.item ? { itemId: String(values.item) } : {}),
      })
      break
    case 'attack':
      result = await callPlaytestApi('POST', '/attack', {
        ...(values.target ? { targetId: String(values.target) } : {}),
        ...(typeof values['combat-mode'] === 'string' ? { combatMode: values['combat-mode'] } : {}),
        ...(typeof values['called-shot'] === 'string' ? { calledShot: values['called-shot'] } : {}),
        ...(typeof values.critical === 'string' ? { forceCritical: values.critical } : {}),
        ...(values['end-turn'] ? { endTurn: true } : {}),
      })
      break
    case 'stamina':
      result = await callPlaytestApi('POST', '/stamina', {
        ...(typeof values.gait === 'string' ? { gait: values.gait } : {}),
        ...(typeof values.amount === 'string' ? { amount: Number(values.amount) } : {}),
        ...(values.recover ? { recover: true } : {}),
      })
      break
    case 'consumable':
      result = await callPlaytestApi('POST', '/consumable', {
        ...(typeof values.item === 'string'
          ? { itemName: values.item }
          : typeof values.name === 'string'
            ? { itemName: values.name }
            : {}),
        ...(typeof values.stone === 'string' ? { extraStone: Number(values.stone) } : {}),
      })
      break
    case 'social':
      result = await callPlaytestApi('POST', '/social', {
        ...(typeof values['alignment-delta'] === 'string' ? { alignmentDelta: Number(values['alignment-delta']) } : {}),
        ...(typeof values['reaction-delta'] === 'string' ? { reactionDelta: Number(values['reaction-delta']) } : {}),
        ...(typeof values.npc === 'string' ? { npcId: values.npc } : {}),
        ...(values['fine-attire'] ? { wearingFineAttire: true } : {}),
      })
      break
    case 'ground-item':
      result = await callPlaytestApi('POST', '/ground-item', {
        action: values.action === 'pickup' ? 'pickup' : 'drop',
        ...(typeof values.item === 'string'
          ? { itemName: values.item }
          : typeof values.name === 'string'
            ? { itemName: values.name }
            : {}),
        ...(typeof values.weight === 'string' ? { weight: Number(values.weight) } : {}),
      })
      break
    case 'bash':
      result = await callPlaytestApi('POST', '/bash', {
        ...(typeof values.target === 'string' ? { objectId: values.target } : {}),
        ...(typeof values.damage === 'string' ? { damage: Number(values.damage) } : {}),
        ...(typeof values.material === 'string' ? { material: values.material } : {}),
      })
      break
    case 'poison':
      result = await callPlaytestApi('POST', '/poison', {
        ...(typeof values.poison === 'string' ? { applyPoison: Number(values.poison) } : {}),
        ...(typeof values.ticks === 'string' ? { ticks: Number(values.ticks) } : {}),
        ...(values.cure ? { cure: true } : {}),
      })
      break
    case 'reload':
      result = await callPlaytestApi('POST', '/reload', {
        ...(typeof values.weapon === 'string' ? { weaponId: values.weapon } : {}),
        ...(typeof values['ammo-kind'] === 'string' ? { ammoKind: values['ammo-kind'] } : {}),
        ...(typeof values.capacity === 'string' ? { capacity: Number(values.capacity) } : {}),
        ...(typeof values.reserve === 'string' ? { reserve: Number(values.reserve) } : {}),
      })
      break
    case 'headline':
      result = await callPlaytestApi('POST', '/headline', {
        ...(typeof values.title === 'string' ? { title: values.title } : {}),
        ...(typeof values.body === 'string' ? { body: values.body } : {}),
        ...(typeof values.reputation === 'string' ? { reputation: values.reputation } : {}),
      })
      break
    case 'explosive':
      result = await callPlaytestApi('POST', '/explosive', {
        ...(typeof values.grenade === 'string'
          ? { grenadeName: values.grenade }
          : typeof values.item === 'string'
            ? { grenadeName: values.item }
            : {}),
        ...(typeof values.target === 'string' ? { targetId: values.target } : {}),
      })
      break
    case 'restock':
      result = await callPlaytestApi('POST', '/restock', {
        ...(typeof values.merchant === 'string' ? { merchantId: values.merchant } : {}),
        ...(typeof values['advance-hours'] === 'string' ? { advanceHours: Number(values['advance-hours']) } : {}),
      })
      break
    case 'party-follower':
      result = await callPlaytestApi('POST', '/party-follower', {
        action: values.action === 'dismiss' ? 'dismiss' : 'recruit',
        ...(typeof values.name === 'string'
          ? { name: values.name }
          : typeof values.follower === 'string'
            ? { name: values.follower }
            : {}),
      })
      break
    case 'item-aptitude':
      result = await callPlaytestApi('POST', '/item-aptitude', {
        ...(typeof values.item === 'string'
          ? { itemName: values.item }
          : typeof values.name === 'string'
            ? { itemName: values.name }
            : {}),
        ...(typeof values.affinity === 'string' ? { affinity: values.affinity } : {}),
        ...(typeof values.aptitude === 'string' ? { aptitudeOverride: Number(values.aptitude) } : {}),
      })
      break
    case 'dialogue-check':
      result = await callPlaytestApi('POST', '/dialogue-check', {
        ...(typeof values.check === 'string' ? { checkKind: values.check } : {}),
        ...(typeof values.difficulty === 'string' ? { difficulty: Number(values.difficulty) } : {}),
        ...(typeof values['bribe-cost'] === 'string' ? { bribeCost: Number(values['bribe-cost']) } : {}),
        ...(typeof values.intel === 'string' ? { intelligenceOverride: Number(values.intel) } : {}),
      })
      break
    case 'identify-gear':
      result = await callPlaytestApi('POST', '/identify-gear', {
        ...(typeof values.item === 'string' ? { itemName: values.item } : {}),
        ...(typeof values.method === 'string' ? { method: values.method } : {}),
      })
      break
    case 'tech-charge':
      result = await callPlaytestApi('POST', '/tech-charge', {
        ...(typeof values.device === 'string' ? { deviceName: values.device } : {}),
        ...(typeof values['charge-kind'] === 'string' ? { chargeKind: values['charge-kind'] } : {}),
        ...(typeof values.cost === 'string' ? { cost: Number(values.cost) } : {}),
        ...(typeof values.recharge === 'string' ? { recharge: Number(values.recharge) } : {}),
      })
      break
    case 'epilogue':
      result = await callPlaytestApi('POST', '/epilogue', {
        ...(typeof values.outcome === 'string' ? { kerghanOutcome: values.outcome } : {}),
        ...(typeof values.alignment === 'string' ? { alignmentOverride: Number(values.alignment) } : {}),
        ...(typeof values.aptitude === 'string' ? { aptitudeOverride: Number(values.aptitude) } : {}),
      })
      break
    case 'crime':
      result = await callPlaytestApi('POST', '/crime', {
        action: values.action === 'resolve' ? 'resolve' : 'commit',
        ...(typeof values.town === 'string' ? { town: values.town } : {}),
        ...(typeof values.crime === 'string' ? { crimeKind: values.crime } : {}),
        ...(values.witnessed === 'false'
          ? { witnessed: false }
          : values.witnessed === 'true'
            ? { witnessed: true }
            : {}),
        ...(typeof values.witness === 'string' ? { witnessName: values.witness } : {}),
        ...(typeof values.method === 'string' ? { method: values.method } : {}),
        ...(typeof values.persuasion === 'string' ? { persuasionOverride: Number(values.persuasion) } : {}),
      })
      break
    case 'arcane-item':
      result = await callPlaytestApi('POST', '/arcane-item', {
        ...(typeof values.item === 'string'
          ? { itemName: values.item }
          : typeof values.name === 'string'
            ? { itemName: values.name }
            : {}),
        ...(typeof values.kind === 'string' ? { kind: values.kind } : {}),
        ...(typeof values.spell === 'string' ? { spellName: values.spell } : {}),
        ...(typeof values.cost === 'string' ? { chargeCost: Number(values.cost) } : {}),
        ...(typeof values['max-charges'] === 'string' ? { maxCharges: Number(values['max-charges']) } : {}),
        ...(typeof values.recharge === 'string' ? { recharge: Number(values.recharge) } : {}),
        ...(typeof values.aptitude === 'string' ? { aptitudeOverride: Number(values.aptitude) } : {}),
      })
      break
    case 'maintained-spells':
      result = await callPlaytestApi('POST', '/maintained-spells', {
        action: values.action === 'cast' || values.action === 'list' ? values.action : 'tick',
        ...(typeof values.spell === 'string' ? { spellName: values.spell } : {}),
        ...(typeof values.upkeep === 'string' ? { upkeepPerTick: Number(values.upkeep) } : {}),
        ...(typeof values.ticks === 'string' ? { ticks: Number(values.ticks) } : {}),
        ...(typeof values.intel === 'string' ? { intelligenceOverride: Number(values.intel) } : {}),
      })
      break
    case 'equipment-wear':
      result = await callPlaytestApi('POST', '/equipment-wear', {
        ...(typeof values.item === 'string'
          ? { itemName: values.item }
          : typeof values.name === 'string'
            ? { itemName: values.name }
            : {}),
        ...(typeof values.material === 'string' ? { targetMaterial: values.material } : {}),
        ...(typeof values.wear === 'string' ? { wear: Number(values.wear) } : {}),
        ...(typeof values.repair === 'string' ? { repair: Number(values.repair) } : {}),
      })
      break
    case 'lighting':
      result = await callPlaytestApi('POST', '/lighting', {
        ...(typeof values.ambient === 'string' ? { ambientLight: values.ambient } : {}),
        ...(typeof values['light-source'] === 'string' ? { lightSource: values['light-source'] } : {}),
        ...(values.prowling ? { prowling: true } : {}),
      })
      break
    case 'party-xp':
      result = await callPlaytestApi('POST', '/party-xp', {
        ...(typeof values.xp === 'string' ? { xp: Number(values.xp) } : {}),
        ...(typeof values.source === 'string' ? { source: values.source } : {}),
      })
      break
    case 'backstab':
      result = await callPlaytestApi('POST', '/backstab', {
        ...(typeof values.target === 'string' ? { targetName: values.target } : {}),
        ...(typeof values['weapon-kind'] === 'string' ? { weaponKind: values['weapon-kind'] } : {}),
        ...(values.prowling ? { prowling: true } : {}),
        ...(typeof values.damage === 'string' ? { baseDamage: Number(values.damage) } : {}),
        ...(typeof values.ranks === 'string' ? { ranksOverride: Number(values.ranks) } : {}),
        ...(typeof values.training === 'string' ? { trainingOverride: values.training } : {}),
      })
      break
    case 'rumors':
      result = await callPlaytestApi('POST', '/rumors', {
        ...(typeof values.town === 'string' ? { town: values.town } : {}),
        ...(typeof values.reaction === 'string' ? { reaction: Number(values.reaction) } : {}),
      })
      break
    case 'damage-resistance':
      result = await callPlaytestApi('POST', '/damage-resistance', {
        ...(typeof values.channel === 'string' ? { channel: values.channel } : {}),
        ...(typeof values.damage === 'string' ? { rawDamage: Number(values.damage) } : {}),
        ...(typeof values.resistance === 'string' ? { resistance: Number(values.resistance) } : {}),
        ...(typeof values.ac === 'string' ? { armorClass: Number(values.ac) } : {}),
      })
      break
    case 'pickpocket-risk':
      result = await callPlaytestApi('POST', '/pickpocket-risk', {
        ...(typeof values.target === 'string' ? { targetName: values.target } : {}),
        ...(typeof values.weight === 'string' ? { itemWeight: Number(values.weight) } : {}),
        ...(typeof values.perception === 'string' ? { targetPerception: Number(values.perception) } : {}),
        ...(values.dark ? { darkAmbient: true } : {}),
        ...(typeof values.ranks === 'string' ? { ranksOverride: Number(values.ranks) } : {}),
        ...(typeof values.training === 'string' ? { trainingOverride: values.training } : {}),
        ...(typeof values.roll === 'string' ? { roll: Number(values.roll) } : {}),
      })
      break
    case 'pagan-altar':
      result = await callPlaytestApi('POST', '/pagan-altar', {
        ...(typeof values.god === 'string' ? { god: values.god } : {}),
        ...(typeof values.offering === 'string' ? { offering: values.offering } : {}),
      })
      break
    case 'throwing-range':
      result = await callPlaytestApi('POST', '/throwing-range', {
        ...(typeof values.weapon === 'string' ? { weaponName: values.weapon } : {}),
        ...(typeof values.distance === 'string' ? { distanceTiles: Number(values.distance) } : {}),
        ...(typeof values.strength === 'string' ? { strengthOverride: Number(values.strength) } : {}),
        ...(typeof values.ranks === 'string' ? { ranksOverride: Number(values.ranks) } : {}),
        ...(typeof values.training === 'string' ? { trainingOverride: values.training } : {}),
      })
      break
    case 'hex-curse':
      result = await callPlaytestApi('POST', '/hex-curse', {
        action: values.action === 'unequip' || values.action === 'remove-curse' ? values.action : 'equip',
        ...(typeof values.item === 'string' ? { itemName: values.item } : {}),
        ...(typeof values.slot === 'string' ? { slot: values.slot } : {}),
      })
      break
    case 'deploy-trap':
      result = await callPlaytestApi('POST', '/deploy-trap', {
        action: values.action === 'trigger' || values.action === 'disarm' ? values.action : 'deploy',
        ...(typeof values.trap === 'string' ? { trapName: values.trap } : {}),
        ...(typeof values.target === 'string' ? { targetName: values.target } : {}),
      })
      break
    case 'coop-loot':
      result = await callPlaytestApi('POST', '/coop-loot', {
        mode: values.mode === 'round-robin' || values.mode === 'need-greed' ? values.mode : 'equal-gold-split',
        ...(typeof values.gold === 'string' ? { goldAmount: Number(values.gold) } : {}),
        ...(typeof values.item === 'string' ? { itemName: values.item } : {}),
        ...(typeof values.bidder === 'string' ? { needBidder: values.bidder } : {}),
      })
      break
    case 'conjure-spirit':
      result = await callPlaytestApi('POST', '/conjure-spirit', {
        ...(typeof values.corpse === 'string' ? { corpseName: values.corpse } : {}),
        ...(values.disintegrated ? { disintegrated: true } : {}),
        ...(typeof values.aptitude === 'string' ? { targetAptitude: Number(values.aptitude) } : {}),
      })
      break
    case 'craft-upgrade':
      result = await callPlaytestApi('POST', '/craft-upgrade', {
        ...(typeof values.schematic === 'string' ? { schematic: values.schematic } : {}),
        ...(typeof values.expertise === 'string' ? { expertise: Number(values.expertise) } : {}),
      })
      break
    case 'schedule':
      result = await callPlaytestApi('POST', '/schedule', {
        ...(typeof values.npc === 'string' ? { npcName: values.npc } : {}),
        ...(typeof values.hour === 'string' ? { hour: Number(values.hour) } : {}),
      })
      break
    case 'telekinesis':
      result = await callPlaytestApi('POST', '/telekinesis', {
        ...(typeof values.target === 'string' ? { targetName: values.target } : {}),
        ...(typeof values.kind === 'string' ? { targetKind: values.kind } : {}),
        ...(typeof values.distance === 'string' ? { distanceTiles: Number(values.distance) } : {}),
      })
      break
    case 'illusion-defense':
      result = await callPlaytestApi('POST', '/illusion-defense', {
        ...(typeof values.defense === 'string' ? { defenseKind: values.defense } : {}),
        ...(typeof values.perception === 'string' ? { attackerPerception: Number(values.perception) } : {}),
        ...(typeof values.decoys === 'string' ? { decoys: Number(values.decoys) } : {}),
        ...(values['incoming-spell'] ? { incomingSpell: true } : {}),
      })
      break
    case 'extended-summary':
      result = await callPlaytestApi('GET', '/extended-summary')
      break
    case 'weather':
      result = await callPlaytestApi('POST', '/weather', {
        ...(typeof values.weather === 'string' ? { weather: values.weather } : {}),
      })
      break
    case 'thievery':
      result = await callPlaytestApi('POST', '/thievery', {
        action: typeof values.action === 'string' && values.action !== 'take-all' ? values.action : 'prowl',
        ...(values.target ? { targetId: String(values.target) } : {}),
        ...(values.enabled === 'true' ? { enabled: true } : values.enabled === 'false' ? { enabled: false } : {}),
      })
      break
    case 'fate':
      result = await callPlaytestApi('POST', '/fate', {
        action: values.action === 'award' || values.action === 'cancel' ? values.action : 'queue',
        ...(typeof values.power === 'string' ? { power: values.power } : {}),
        ...(typeof values.deed === 'string' ? { deedId: values.deed } : {}),
      })
      break
    case 'rest':
      result = await callPlaytestApi('POST', '/rest', {
        kind: typeof values.kind === 'string' ? values.kind : 'until-healed',
      })
      break
    case 'item':
      result = await callPlaytestApi('POST', '/item', { itemId: String(values.item ?? '') })
      break
    case 'travel':
      result = await callPlaytestApi('POST', '/travel', {
        ...(typeof values.destination === 'string' ? { destination: values.destination } : {}),
        ...(typeof values['fast-travel'] === 'string' ? { fastTravel: values['fast-travel'] } : {}),
        ...(typeof values['transit-kind'] === 'string' ? { transitKind: values['transit-kind'] } : {}),
        ...(values['plot-only'] ? { plotOnly: true } : {}),
        ...(values['trigger-encounter'] ? { triggerEncounter: true } : {}),
        ...(typeof values['encounter-kind'] === 'string' ? { encounterKind: values['encounter-kind'] } : {}),
        ...(typeof values['resolve-encounter'] === 'string' ? { resolveEncounter: values['resolve-encounter'] } : {}),
      })
      break
    case 'map':
      result = await callPlaytestApi('POST', '/map', {
        ...(values.mode === 'world' || values.mode === 'local' ? { mode: values.mode } : {}),
        ...(typeof values['add-note'] === 'string' ? { addNote: values['add-note'] } : {}),
        ...(typeof values['note-text'] === 'string' ? { noteText: values['note-text'] } : {}),
        ...(typeof values['delete-note'] === 'string' ? { deleteNote: values['delete-note'] } : {}),
      })
      break
    case 'service':
      result = await callPlaytestApi('POST', '/service', {
        action: typeof values.action === 'string' && values.action !== 'take-all' ? values.action : 'identify',
        ...(typeof values.item === 'string' ? { item: values.item } : {}),
        ...(typeof values.npc === 'string' ? { npcName: values.npc } : {}),
        ...(typeof values.wager === 'string' ? { wager: Number(values.wager) } : {}),
        ...(values['for-item'] ? { forItem: true } : {}),
        ...(typeof values['pre-wear'] === 'string' ? { preWear: Number(values['pre-wear']) } : {}),
        ...(typeof values.roll === 'string' ? { roll: Number(values.roll) } : {}),
        ...(typeof values.injury === 'string' ? { injury: values.injury } : {}),
        ...(typeof values.poison === 'string' ? { poison: Number(values.poison) } : {}),
      })
      break
    case 'follower':
      result = await callPlaytestApi('POST', '/follower', {
        action: typeof values.action === 'string' && values.action !== 'take-all' ? values.action : 'inspect-inventory',
        ...(typeof values.follower === 'string'
          ? { follower: values.follower }
          : typeof values.name === 'string'
            ? { follower: values.name }
            : {}),
        ...(typeof values.item === 'string' ? { item: values.item } : {}),
        ...(typeof values.order === 'string' ? { order: values.order } : {}),
      })
      break
    case 'barter':
      result = await callPlaytestApi('POST', '/barter', {
        action: String(values.action ?? 'buy'),
        ...(values.item ? { itemId: String(values.item) } : {}),
      })
      break
    case 'spell':
      result = await callPlaytestApi('POST', '/spell', {
        action:
          values.action === 'learn' ? 'learn' : values.action === 'cancel-maintained' ? 'cancel-maintained' : 'cast',
        spell: String(values.spell ?? values.name ?? ''),
        ...(values.target ? { targetId: String(values.target) } : {}),
        ...(values.destination ? { destination: String(values.destination) } : {}),
      })
      break
    case 'craft':
      result = await callPlaytestApi('POST', '/craft', {
        action: values.action === 'learn-degree' || values.action === 'learn-schematic' ? values.action : 'craft',
        ...(values.discipline ? { discipline: String(values.discipline) } : {}),
        ...(values.schematic ? { schematic: String(values.schematic) } : {}),
      })
      break
    case 'ui': {
      const xyParts = typeof values.xy === 'string' ? values.xy.split(',').map(Number) : null
      result = await callPlaytestApi('POST', '/ui', {
        ...(typeof values.window === 'string' ? { window: values.window } : {}),
        ...(typeof values.zoom === 'string' ? { zoom: Number(values.zoom) } : {}),
        ...(typeof values['save-slot'] === 'string' ? { saveSlot: values['save-slot'] } : {}),
        ...(typeof values['load-slot'] === 'string' ? { loadSlot: values['load-slot'] } : {}),
        ...(typeof values['delete-slot'] === 'string' ? { deleteSlot: values['delete-slot'] } : {}),
        ...(typeof values.allocate === 'string' ? { allocateAttribute: values.allocate } : {}),
        ...(typeof values['allocate-skill'] === 'string' ? { allocateSkill: values['allocate-skill'] } : {}),
        ...(typeof values['auto-level'] === 'string' ? { autoLevel: values['auto-level'] } : {}),
        ...(typeof values['grant-xp'] === 'string' ? { grantXp: Number(values['grant-xp']) } : {}),
        ...(typeof values['open-barter'] === 'string' ? { openBarter: values['open-barter'] } : {}),
        ...(typeof values['skill-category'] === 'string' ? { skillCategory: values['skill-category'] } : {}),
        ...(typeof values.drum === 'string' ? { drum: values.drum } : {}),
        ...(typeof values['book-tab'] === 'string' ? { bookTab: values['book-tab'] } : {}),
        ...(typeof values.college === 'string' ? { college: values.college } : {}),
        ...(typeof values.discipline === 'string' ? { discipline: values.discipline } : {}),
        ...(typeof values.key === 'string' ? { key: values.key } : {}),
        ...(typeof values.click === 'string' ? { clickSelector: values.click } : {}),
        ...(xyParts && xyParts.length === 2 ? { clickXY: xyParts } : {}),
      })
      break
    }
    case 'screenshot':
      result = await callPlaytestApi('POST', '/screenshot', {
        ...(typeof values['out-dir'] === 'string' ? { outDir: values['out-dir'] } : {}),
        ...(typeof values.name === 'string' ? { filename: values.name } : {}),
      })
      break
    case 'perfetto-start':
      result = await callPlaytestApi('POST', '/perfetto/start', {})
      break
    case 'perfetto-stop':
      result = await callPlaytestApi('POST', '/perfetto/stop', {
        ...(typeof values['out-dir'] === 'string' ? { outDir: values['out-dir'] } : {}),
        ...(typeof values.name === 'string' ? { name: values.name } : {}),
      })
      break
    case 'perfetto-query':
      result = await runPerfettoQuery({
        tracePath: String(values.trace ?? ''),
        ...(typeof values.sql === 'string' ? { sql: values.sql } : {}),
        ...(typeof values.preset === 'string' ? { preset: values.preset } : {}),
      })
      break
    case 'record-start':
      result = await callPlaytestApi('POST', '/record/start', {
        ...(typeof values['out-dir'] === 'string' ? { outDir: values['out-dir'] } : {}),
        ...(typeof values.name === 'string' ? { name: values.name } : {}),
        ...(typeof values.fps === 'string' ? { fps: Number(values.fps) } : {}),
        ...(typeof values['max-duration'] === 'string' ? { maxDurationSec: Number(values['max-duration']) } : {}),
        ...(values['no-video'] ? { captureVideo: false } : {}),
      })
      break
    case 'record-stop':
      result = await callPlaytestApi('POST', '/record/stop', {})
      break
    case 'record-status':
      result = await callPlaytestApi('GET', '/record/status')
      break
    case 'record-analyze':
      result = await analyzeVideoProfileBundle({
        recordingOrDirPath: String(
          values.recording ?? values['out-dir'] ?? path.join(REPO_ROOT, 'local-data/research/recordings'),
        ),
        extractSpikes: Boolean(values['extract-spikes']),
      })
      break
    case 'parity-compare':
      result = await callPlaytestApi('POST', '/parity-compare', {
        ...(typeof values.screen === 'string' ? { screen: values.screen } : {}),
        ...(typeof values['out-dir'] === 'string' ? { outDir: values['out-dir'] } : {}),
        ...(typeof values.reference === 'string' ? { reference: values.reference } : {}),
        ...(typeof values.threshold === 'string' ? { threshold: Number(values.threshold) } : {}),
      })
      break
    case 'parity-suite': {
      const outDir =
        typeof values['out-dir'] === 'string' && values['out-dir'].trim()
          ? values['out-dir'].trim()
          : 'oracle-parity-suite'
      const screens = [
        'hud',
        'inventory',
        'character',
        'tech',
        'spells',
        'logbook',
        'schematics',
        'pause',
        'saves',
        'spells-drum',
      ]
      const rows: Array<{ screen: string; uiChromeMatchPct: number; meanAbsRgbError: number; triptych: string }> = []
      for (const s of screens) {
        const res = (await callPlaytestApi('POST', '/parity-compare', { screen: s, outDir })) as {
          chromeMetrics?: { matchPercent?: number; meanAbsRgbError?: number }
          triptychPath?: string
        }
        rows.push({
          screen: s,
          uiChromeMatchPct: res.chromeMetrics?.matchPercent ?? 0,
          meanAbsRgbError: res.chromeMetrics?.meanAbsRgbError ?? 0,
          triptych: res.triptychPath ?? '',
        })
      }
      const avgMatch = Number(
        (rows.reduce((sum, r) => sum + r.uiChromeMatchPct, 0) / Math.max(1, rows.length)).toFixed(2),
      )
      const resolvedOut = path.resolve(
        REPO_ROOT,
        'local-data/research',
        outDir.replace(/^(?:\.\/)?local-data\/research\/+/, ''),
      )
      fs.mkdirSync(resolvedOut, { recursive: true })
      const scorecardPath = path.join(resolvedOut, 'oracle-parity-scorecard.json')
      result = {
        generatedAt: new Date().toISOString(),
        screensTested: rows.length,
        averageUiChromeMatchPct: avgMatch,
        scorecardPath,
        screens: rows,
      }
      fs.writeFileSync(scorecardPath, JSON.stringify(result, null, 2) + '\n', 'utf8')
      break
    }
    case 'stop':
      result = await stopPlaytestSession()
      break
    case 'worlded': {
      if (values.tool !== undefined && (typeof values.tool !== 'string' || !values.tool.trim())) {
        throw new Error('--tool requires a non-empty WorldEd tool name (e.g. status, toggle, catalog, paint_terrain)')
      }
      const worldedTool = typeof values.tool === 'string' ? values.tool.trim() : 'status'
      let parsedArgs: Record<string, unknown> = {}
      if (values.args !== undefined) {
        if (typeof values.args !== 'string' || !values.args.trim()) {
          throw new Error('--args requires a JSON object string (e.g. \'{"category":"tiles"}\')')
        }
        let rawParsed: unknown
        try {
          rawParsed = JSON.parse(values.args)
        } catch (err) {
          throw new Error(`Invalid JSON passed to --args: ${err instanceof Error ? err.message : String(err)}`)
        }
        if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
          throw new Error('--args must parse to a plain JSON object')
        }
        parsedArgs = rawParsed as Record<string, unknown>
      }
      result = await callPlaytestApi('POST', '/worlded', {
        tool: worldedTool.replace(/^worlded_/, ''),
        arguments: parsedArgs,
      })
      break
    }
    case 'help':
    case '--help':
    case '-h':
      console.info(PLAYTEST_USAGE)
      return
    default:
      console.error(`Unknown playtest subcommand: ${subcommand}\n`)
      console.info(PLAYTEST_USAGE)
      process.exitCode = 1
      return
  }
  console.info(JSON.stringify(result, null, 2))
}

const PLAYTEST_USAGE = `Usage: node scripts/with-local-tmp.mts node scripts/playtest/playtest.mts <subcommand> [options]

Session & Inspection:
  launch              Start or reuse a persistent WebGPU Electron playtest session [--show]
  status              Inspect live hero, map, dialogue, quests, nearby entities & diagnostics
  start-game          Start a pregen or custom hero campaign [--mode pregen|custom --hero-name ... --race ... --background ...]
  ui                  Drive HUD modals, tabs, skill/stat allocation, saves, keys & clicks [--window ... --allocate ... --save-slot ...]
  screenshot          Capture a live WebGPU + HUD PNG [--out-dir <dir> --name <file.png>]
  worlded             Drive in-game WorldEd Studio over loopback [--tool <status|toggle|catalog|paint_terrain|entity|map|database|script_dialogue|playtest|history|mod|screenshot> --args '<json>']
  stop                Stop the active playtest session cleanly

Gameplay & World Systems:
  walk                Walk hero to tile coordinates [--x <tx> --y <ty>]
  interact            Interact with an NPC, door, container, altar, or sub-map portal [--target <id|name>]
  dialogue            Advance or close active dialogue [--index <n> | --text <substr> | --close]
  dialogue-check      Test Persuasion/Intimidate/Bribe & Dumb (IN <= 4) speech checks [--check ... --difficulty <n> --intel <n>]
  loot                Take items from or close an open container/corpse [--action take-all|take|close --item <id>]
  barter              Buy, sell, or close an active merchant barter window [--action buy|sell|close --item <id>]
  item                Equip, use, or examine an inventory item [--item <id|name>]
  item-aptitude       Evaluate Magick/Tech item aptitude scaling & interference [--item ... --affinity ... --aptitude <n>]
  identify-gear       Identify unknown gear via Wise Woman, Divine Magic, or scroll [--item ... --method ...]
  attack              Real-time / turn-based combat, Called Shots & Criticals [--target ... --combat-mode ... --called-shot ... --critical ... --end-turn]
  explosive           Throw an AoE explosive at a target [--grenade ... --target ...]
  reload              Reload firearm magazine from reserve ammo [--weapon ... --ammo-kind ... --capacity <n> --reserve <n>]
  bash                Bash a locked door or chest [--target ... --damage <n> --material wood|metal|stone]
  poison              Apply, tick, or cure live poison DoT [--poison <n> --ticks <n> | --cure]
  stamina             Test running fatigue drain, knockout, and recovery [--gait walk|run --amount <n> | --recover]
  consumable          Use potions/tonics or test 7-band encumbrance [--item ... | --stone <n>]
  tech-charge         Consume or recharge technological device battery/fuel [--device ... --charge-kind ... --cost <n> --recharge <n>]
  thievery            Prowl, lockpick, pickpocket, spot-traps, or disarm-trap [--action ... --target ... --enabled true|false]
  fate                Award, queue, or cancel Fate Point powers [--action award|queue|cancel --power ... --deed ...]
  rest                Rest or camp with time-of-day & danger checks [--kind until-healed|until-morning|until-evening|1-hour|8-hours]
  spell               Learn, cast, or cancel maintained spells [--action learn|cast|cancel-maintained --spell ... --target ... --destination ...]
  craft               Learn tech degrees/schematics or assemble crafted gear [--action learn-degree|learn-schematic|craft --discipline ... --schematic ...]
  travel              Overland trails, encounters, and Steam Rail/Ship fast-travel [--destination ... --fast-travel ... --plot-only --trigger-encounter]
  map                 Inspect local/world map and manage custom Map Notes [--mode local|world --add-note ... --note-text ... --delete-note ...]
  service             NPC services, repair skill, gambling, constructs & medical heal [--action ... --npc ... --item ... --wager <n>]
  follower            Inspect follower PDoll/sheet, equip gear, or issue orders [--action ... --follower ... --item ... --order ...]
  party-follower      Recruit or dismiss party companions with CH/4 cap enforcement [--action recruit|dismiss --name ...]
  social              Adjust NPC reaction, alignment, fine attire & follower loyalty [--npc ... --alignment-delta <n> --reaction-delta <n> --fine-attire]
  ground-item         Drop or pick up ground items with carry-capacity enforcement [--action drop|pickup --item ... --weight <n>]
  restock             Advance time and refresh merchant stock [--merchant ... --advance-hours <n>]
  headline            Publish a dynamic Tarantian newspaper headline & reputation [--title ... --body ... --reputation ...]
  epilogue            Evaluate and render reactive multi-region Campaign Ending Epilogue slides [--outcome ... --alignment <n> --aptitude <n>]
  crime               Commit a witnessed/unwitnessed crime or resolve a town bounty [--action commit|resolve --town ... --crime ... --method pay-fine|bribe|persuade]
  arcane-item         Cast via single-use Arcane Scroll or charged Staff/Wand [--item ... --kind scroll|staff --spell ... --cost <n> --recharge <n>]
  maintained-spells   Enforce IN/4 maintained spell slot cap, non-stacking & Fatigue upkeep [--action cast|tick|list --spell ... --upkeep <n> --ticks <n>]
  equipment-wear      Degrade weapon/armor durability vs flesh/wood/stone/metal or repair [--item ... --material ... --wear <n> | --repair <n>]
  lighting            Evaluate darkness hit penalty, Torch/Lantern/Illuminate radius & Prowl reveal [--ambient ... --light-source ... --prowling]
  party-xp            Grant shared XP and auto-level hero + recruited followers via schemes [--xp <n> --source ...]
  backstab            Perform Prowl/Backstab melee sneak attacks with rank & Master scaling [--target ... --weapon-kind ... --ranks <n> --training ... --prowling]
  rumors              Gather reaction-gated town rumors & unlock overland locations [--town ... --reaction <n>]
  damage-resistance   Evaluate 5-channel elemental/normal resistance (95% cap) & AC mitigation [--channel ... --damage <n> --resistance <n> --ac <n>]
  pickpocket-risk     Evaluate Pick Pocket success chance, witness detection & Master immunity [--target ... --weight <n> --ranks <n> --training ... --roll <n>]
  pagan-altar         Validate Ancient Pagan God altar offerings, rival circle replacement & Velorien chain [--god ... --offering ...]
  throwing-range      Evaluate ST/rank max throw distance, boomerang/chakram return & Master zero-penalty [--weapon ... --distance <n> --strength <n> --training ...]
  hex-curse           Equip Hexed gear (locked until Remove Curse) or cleanse curses [--action equip|unequip|remove-curse --item ...]
  deploy-trap         Arm, trigger, or disarm ground mechanical/explosive traps [--action deploy|trigger|disarm --trap ... --target ...]
  coop-loot           Distribute co-op party gold or items (equal-gold-split, round-robin, need-greed) [--mode ... --gold <n> --item ...]
  conjure-spirit      Question corpses via Black Necromancy Conjure Spirit [--corpse ... --disintegrated --aptitude <n>]
  craft-upgrade       Assemble dual-component tech schematic upgrades [--schematic ... --expertise <n>]
  schedule            Evaluate 24-hour NPC sleep, shop hours (07:00-20:00) & nighttime trespassing [--npc ... --hour <0..23>]
  telekinesis         Pull distant items or trigger levers/doors up to 12 tiles away [--target ... --kind item|lever|door --distance <n>]
  illusion-defense    Evaluate Invisibility (-60% hit), Mirror Image decoys, or Reflection Shield [--defense ... --decoys <n> --incoming-spell]
  extended-summary    Inspect consolidated extended campaign state (bounties, blessings, rumors, traps, hexed gear)
  weather             Set overland/town weather & evaluate ranged/elemental modifiers [--weather clear|overcast|rain|storm|fog]

Profiling, Synchronized Video & Oracle Parity:
  record-start        Start synchronized Gameplay Video (.mp4) + 3-lane MicroProfiler capture [--out-dir ... --name ... --fps <n> --max-duration <sec>]
  record-stop         Stop active video + MicroProfiler capture and write paired manifest
  record-status       Check active video + MicroProfiler recording status
  record-analyze      Correlate MicroProfiler spikes to .mp4 timecodes [--recording <path> --extract-spikes]
  parity-compare      Compare a live 800x600 screen side-by-side against Wine Arcanum.exe [--screen <name> --out-dir <dir>]
  parity-suite        Run the full 10-screen 800x600 Oracle parity scorecard [--out-dir <dir>]
  perfetto-start      Start Chromium/Electron contentTracing (WebGPU/Dawn/V8/Blink/Viz)
  perfetto-stop       Stop Perfetto trace capture and write .pftrace.json [--out-dir ... --name ...]
  perfetto-query      Query a .pftrace.json or .trace.json via PerfettoSQL [--trace <path> --preset <name> | --sql <query>]`

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cliMain().catch(error => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
