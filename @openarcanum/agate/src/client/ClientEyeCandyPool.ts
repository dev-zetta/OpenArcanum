// SPDX-License-Identifier: GPL-3.0-or-later
import ClientEyeCandyPlayback, { type ClientScriptEyeCandyHost } from './ClientEyeCandyPlayback'

/** One public actor overlay owner across script and spell catalogs. Feed
 * tagged events in their global sequence order and synchronize both catalogs
 * together. Authority slot assignments survive async decode and late joins. */
export default class ClientEyeCandyPool extends ClientEyeCandyPlayback {
  constructor(host: ClientScriptEyeCandyHost) {
    super(host, 'shared')
  }
}
