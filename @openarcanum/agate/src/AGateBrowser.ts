// SPDX-License-Identifier: GPL-3.0-or-later
import AGateEngine from './AGate'
import Utils from './shared/misc/Utils'
import { staticGuiScripts } from './client/browser-shims/gui-scripts'

if (staticGuiScripts.length > 0) {
  Utils.registerStaticScripts('client/gui', staticGuiScripts)
}

export default AGateEngine
export { Utils }
export { rendererProfile } from './shared/profiler/runtime'
