// SPDX-License-Identifier: GPL-3.0-or-later
import ClientEyeCandyPlayback, { type ClientScriptEyeCandyHost } from './ClientEyeCandyPlayback'

/** Dedicated spell-effect channel with its independently verified catalog. */
export default class ClientSpellEyeCandy extends ClientEyeCandyPlayback {
  constructor(host: ClientScriptEyeCandyHost) {
    super(host, 'spell')
  }
}
