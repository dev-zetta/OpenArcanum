// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import type { EyeCandyNamespace, ScriptEyeCandyEvent, ScriptEyeCandyState } from '../../shared/render/ScriptEyeCandy'
import AuthorityEyeCandyPool, {
  assertAuthorityEyeCandyPool,
  type AuthorityEyeCandyPoolWorldOptions,
  type AuthorityEyeCandyPublicationContext,
} from './AuthorityEyeCandyPool'

export type AuthorityEyeCandyPlaybackOptions = AuthorityEyeCandyPoolWorldOptions
export type SharedAuthorityEyeCandyPlaybackOptions<Content> = {
  readonly pool: AuthorityEyeCandyPool
  readonly content: Content
}

/** Namespace facade only. In a mixed world both facades must use the SAME
 * pool. Advance/reset/clear are pool-wide; the Server advances and drains the
 * owner once, preserving its tagged global publication order. */
export default class AuthorityEyeCandyPlayback {
  readonly #pool: AuthorityEyeCandyPool
  readonly #namespace: EyeCandyNamespace
  constructor(pool: AuthorityEyeCandyPool, namespace: EyeCandyNamespace) {
    assertAuthorityEyeCandyPool(pool)
    this.#pool = pool
    this.#namespace = namespace
  }
  play(targetId: string | null, definitionId: number, draft: ScriptTransactionDraft): void {
    if (this.#namespace === 'script') this.#pool.playScript(targetId, definitionId, draft)
    else {
      if (definitionId !== 902)
        throw Object.assign(new Error('Unsupported original spell EyeCandy component'), {
          code: 'UNSUPPORTED_OPERATION',
        })
      this.#pool.playSpellComponent(targetId, 150, 2, draft)
    }
  }
  advance(elapsedMs: number, paused: boolean): boolean {
    return this.#pool.advance(elapsedMs, paused)
  }
  state(mapId: string): ScriptEyeCandyState {
    return this.#pool.state(this.#namespace, mapId)
  }
  drain(context: AuthorityEyeCandyPublicationContext): ScriptEyeCandyEvent[] {
    return this.#pool.drain(context, this.#namespace).flatMap(row => (row.namespace === 'overlay' ? [] : [row.event]))
  }
  reset(): void {
    this.#pool.reset()
  }
  clear(): void {
    this.#pool.clear()
  }
}
