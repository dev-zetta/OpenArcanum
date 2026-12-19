// SPDX-License-Identifier: GPL-3.0-or-later
import AuthorityEyeCandyPlayback, {
  type AuthorityEyeCandyPlaybackOptions,
  type SharedAuthorityEyeCandyPlaybackOptions,
} from './AuthorityEyeCandyPlayback'
import AuthorityEyeCandyPool, { assertAuthorityEyeCandyPool } from './AuthorityEyeCandyPool'
import { assertOriginalSpellEyeCandyContent, type OriginalSpellEyeCandyContent } from './OriginalSpellEyeCandyContent'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'

/** Verified item-spell destinations150/189, component2. The
 * dedicated public lane never grants these IDs to script operation120. */
export default class AuthoritySpellEyeCandy extends AuthorityEyeCandyPlayback {
  readonly #spellPool: AuthorityEyeCandyPool
  readonly #playComponent: AuthorityEyeCandyPool['playSpellComponent']
  constructor(
    options:
      | (AuthorityEyeCandyPlaybackOptions & { readonly content: OriginalSpellEyeCandyContent })
      | SharedAuthorityEyeCandyPlaybackOptions<OriginalSpellEyeCandyContent>,
  ) {
    const content = options.content
    assertOriginalSpellEyeCandyContent(content)
    const pool = 'pool' in options ? options.pool : new AuthorityEyeCandyPool({ ...options, spell: content })
    assertAuthorityEyeCandyPool(pool)
    pool.assertContent('spell', content)
    super(pool, 'spell')
    this.#spellPool = pool
    this.#playComponent = AuthorityEyeCandyPool.prototype.playSpellComponent
  }
  playComponent(
    targetId: string | null,
    spellId: number,
    componentIndex: number,
    draft: ScriptTransactionDraft,
    playFlags: 0 | 1 = 0,
  ): void {
    this.#playComponent.call(this.#spellPool, targetId, spellId, componentIndex, draft, playFlags)
  }
}
