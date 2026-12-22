// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Local OpenAI-Compatible LLM Strategic Advisor for OpenArcanum's Autonomous Bot.
 *
 * Works with Ollama (`http://127.0.0.1:11434/v1`), LM Studio (`http://127.0.0.1:1234/v1`),
 * llama.cpp server, or any custom OpenAI-compatible endpoint configured via
 * `localStorage.oa_bot_llm_url` / `localStorage.oa_bot_llm_model`.
 *
 * Runs asynchronously in the background so the fast Reactive Behavior Tree never stalls.
 */

export type BotStrategicGoalKind =
  | 'talk_to_npc'
  | 'fight_enemies'
  | 'loot_items'
  | 'enter_portal'
  | 'open_door'
  | 'explore'

export interface BotStrategicGoal {
  readonly goal: BotStrategicGoalKind
  readonly targetName?: string
  readonly reason: string
  readonly issuedAtMs: number
  readonly source: 'local-llm'
}

export interface LlmAdvisorSummaryInput {
  readonly mapId: string
  readonly heroName: string
  readonly hp: number
  readonly maxHp: number
  readonly fatigue: number
  readonly maxFatigue: number
  readonly tile: readonly [number, number]
  readonly activeQuests: readonly string[]
  readonly nearbyEnemies: readonly string[]
  readonly nearbyNpcs: readonly string[]
  readonly nearbyLoot: readonly string[]
  readonly nearbyPortals: readonly string[]
  readonly recentLog: readonly string[]
  readonly stuckHint?: boolean
}

const DEFAULT_ENDPOINTS = [
  { url: 'http://127.0.0.1:8080/v1', label: 'Strata' },
  { url: 'http://127.0.0.1:11434/v1', label: 'Ollama' },
  { url: 'http://127.0.0.1:1234/v1', label: 'LM Studio' },
] as const

const VALID_GOALS = new Set<BotStrategicGoalKind>([
  'talk_to_npc',
  'fight_enemies',
  'loot_items',
  'enter_portal',
  'open_door',
  'explore',
])

export function parseStrategicGoalJson(raw: string, nowMs = Date.now()): BotStrategicGoal | null {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as {
      goal?: string
      targetName?: string
      reason?: string
    }
    const goal = String(parsed.goal ?? '').trim() as BotStrategicGoalKind
    if (!VALID_GOALS.has(goal)) return null
    return {
      goal,
      ...(typeof parsed.targetName === 'string' && parsed.targetName.trim()
        ? { targetName: parsed.targetName.trim().slice(0, 48) }
        : {}),
      reason: String(parsed.reason ?? 'Local LLM strategic decision').trim().slice(0, 120),
      issuedAtMs: nowMs,
      source: 'local-llm',
    }
  } catch {
    return null
  }
}

/**
 * Performs a localhost HTTP JSON request using Node's `node:http` when available
 * in Electron (bypassing `serve://app` CORS against local Ollama / LM Studio),
 * falling back to `fetch` in pure browser builds.
 */
async function localHttpJson(
  urlStr: string,
  opts: { readonly method?: 'GET' | 'POST'; readonly body?: string; readonly timeoutMs: number },
): Promise<{ readonly ok: boolean; readonly status: number; readonly json: unknown }> {
  const nodeReq = (
    globalThis as {
      require?: (id: string) => {
        request: (
          url: string,
          options: { method: string; headers?: Record<string, string>; timeout?: number },
          cb: (res: {
            statusCode?: number
            setEncoding: (enc: string) => void
            on: (ev: string, fn: (chunk?: string) => void) => void
          }) => void,
        ) => {
          on: (ev: string, fn: (err?: unknown) => void) => void
          write: (data: string) => void
          end: () => void
          destroy: () => void
        }
      }
    }
  ).require
  if (typeof nodeReq === 'function' && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(urlStr)) {
    try {
      const httpMod = nodeReq('node:http')
      return await new Promise((resolve, reject) => {
        const req = httpMod.request(
          urlStr,
          {
            method: opts.method ?? 'GET',
            headers: opts.body
              ? { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(opts.body)) }
              : undefined,
            timeout: opts.timeoutMs,
          },
          res => {
            let data = ''
            res.setEncoding('utf8')
            res.on('data', chunk => {
              if (chunk) data += chunk
            })
            res.on('end', () => {
              const status = res.statusCode ?? 0
              try {
                resolve({ ok: status >= 200 && status < 300, status, json: data ? JSON.parse(data) : null })
              } catch {
                resolve({ ok: false, status, json: null })
              }
            })
          },
        )
        req.on('timeout', () => {
          req.destroy()
          reject(new Error('timeout'))
        })
        req.on('error', err => reject(err))
        if (opts.body) req.write(opts.body)
        req.end()
      })
    } catch {
      // Fall through to fetch
    }
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs)
  try {
    const res = await fetch(urlStr, {
      method: opts.method ?? 'GET',
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body,
      signal: controller.signal,
    })
    const json = res.ok ? await res.json().catch(() => null) : null
    return { ok: res.ok, status: res.status, json }
  } finally {
    clearTimeout(timer)
  }
}

export class LocalLlmBotAdvisor {
  enabled = false
  inFlight = false
  activeEndpoint: string | null = null
  activeProvider: string | null = null
  activeModel: string | null = null
  lastError: string | null = null
  lastQueriedAtMs = 0
  currentGoal: BotStrategicGoal | null = null
  queryCount = 0

  private getConfiguredEndpoint(): string | null {
    try {
      const saved = globalThis.localStorage?.getItem('oa_bot_llm_url')?.trim()
      return saved ? saved.replace(/\/+$/, '') : null
    } catch {
      return null
    }
  }

  private getConfiguredModel(): string | null {
    try {
      const saved = globalThis.localStorage?.getItem('oa_bot_llm_model')?.trim()
      return saved || null
    } catch {
      return null
    }
  }

  /** Probes Strata (:8080) first, then Ollama (:11434) and LM Studio (:1234), or custom URL. */
  async discoverLocalServer(): Promise<{ endpoint: string; provider: string; model: string } | null> {
    const custom = this.getConfiguredEndpoint()
    const customModel = this.getConfiguredModel()
    const candidates = custom
      ? [{ url: custom, label: custom.includes(':8080') ? 'Strata' : 'Custom LLM' }, ...DEFAULT_ENDPOINTS]
      : [...DEFAULT_ENDPOINTS]

    for (const cand of candidates) {
      try {
        const res = await localHttpJson(`${cand.url}/models`, { method: 'GET', timeoutMs: 1400 })
        if (!res.ok) continue
        const json = res.json as { data?: Array<{ id?: string }> } | null
        const firstModel = customModel || json?.data?.[0]?.id || 'local-model'
        this.activeEndpoint = cand.url
        this.activeProvider = cand.label
        this.activeModel = firstModel
        this.lastError = null
        return { endpoint: cand.url, provider: cand.label, model: firstModel }
      } catch {
        // Endpoint not listening; try next
      }
    }
    this.activeEndpoint = null
    this.activeProvider = null
    this.activeModel = null
    this.lastError = 'No local LLM detected on 127.0.0.1:8080 (Strata), :11434 (Ollama), or :1234 (LM Studio)'
    return null
  }

  /** Requests a high-level strategic goal from the local LLM without blocking the BT loop. */
  maybeRequestGoal(input: LlmAdvisorSummaryInput, force = false): void {
    if (!this.enabled || this.inFlight) return
    const now = Date.now()
    if (!force && now - this.lastQueriedAtMs < 9500) return
    this.inFlight = true
    this.lastQueriedAtMs = now
    void this.runQuery(input).finally(() => {
      this.inFlight = false
    })
  }

  private async runQuery(input: LlmAdvisorSummaryInput): Promise<void> {
    if (!this.activeEndpoint || !this.activeModel) {
      const found = await this.discoverLocalServer()
      if (!found) return
    }
    const endpoint = this.activeEndpoint!
    const model = this.activeModel!
    const prompt = [
      'You are the strategic AI advisor for an autonomous player bot playing Arcanum: Of Steamworks and Magick Obscura.',
      'Choose the single best next high-level goal and respond ONLY with a JSON object:',
      '{"goal":"talk_to_npc|fight_enemies|loot_items|enter_portal|open_door|explore","targetName":"optional exact name","reason":"short reason"}',
      '',
      `State: ${JSON.stringify(input)}`,
    ].join('\n')

    try {
      const res = await localHttpJson(`${endpoint}/chat/completions`, {
        method: 'POST',
        timeoutMs: 6500,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 120,
          messages: [
            { role: 'system', content: 'Respond strictly with compact valid JSON.' },
            { role: 'user', content: prompt },
          ],
        }),
      })
      if (!res.ok) {
        this.lastError = `LLM HTTP ${res.status}`
        return
      }
      const data = res.json as {
        choices?: Array<{ message?: { content?: string } }>
      } | null
      const text = data?.choices?.[0]?.message?.content ?? ''
      const parsed = parseStrategicGoalJson(text)
      if (parsed) {
        this.currentGoal = parsed
        this.queryCount++
        this.lastError = null
      }
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'Local LLM request failed'
    }
  }
}
