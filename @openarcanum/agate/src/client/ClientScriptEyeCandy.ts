// SPDX-License-Identifier: GPL-3.0-or-later
import ClientEyeCandyPlayback, { type ClientScriptEyeCandyHost } from './ClientEyeCandyPlayback'
export * from './ClientEyeCandyPlayback'

/** Script operation120 presentation; spell IDs remain inadmissible here. */
export default class ClientScriptEyeCandy extends ClientEyeCandyPlayback {
  constructor(host: ClientScriptEyeCandyHost) {
    super(host, 'script')
  }
}
