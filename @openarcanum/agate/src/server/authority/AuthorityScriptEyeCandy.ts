// SPDX-License-Identifier: GPL-3.0-or-later
import AuthorityEyeCandyPlayback, {
  type AuthorityEyeCandyPlaybackOptions,
  type SharedAuthorityEyeCandyPlaybackOptions,
} from './AuthorityEyeCandyPlayback'
import AuthorityEyeCandyPool, { assertAuthorityEyeCandyPool } from './AuthorityEyeCandyPool'
import {
  assertOriginalScriptEyeCandyContent,
  type OriginalScriptEyeCandyContent,
} from './OriginalScriptEyeCandyContent'

/** Script operation120 retains its own source catalog and ID namespace. */
export default class AuthorityScriptEyeCandy extends AuthorityEyeCandyPlayback {
  constructor(
    options:
      | (AuthorityEyeCandyPlaybackOptions & { readonly content: OriginalScriptEyeCandyContent })
      | SharedAuthorityEyeCandyPlaybackOptions<OriginalScriptEyeCandyContent>,
  ) {
    const content = options.content
    assertOriginalScriptEyeCandyContent(content)
    const pool = 'pool' in options ? options.pool : new AuthorityEyeCandyPool({ ...options, script: content })
    assertAuthorityEyeCandyPool(pool)
    pool.assertContent('script', content)
    super(pool, 'script')
  }
}
