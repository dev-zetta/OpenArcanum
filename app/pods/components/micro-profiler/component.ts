// SPDX-License-Identifier: GPL-3.0-or-later
import { mountMicroProfilerOverlay, type MountedMicroProfilerOverlay } from '@zetta-app/microprofiler/ui'
import Component, { setComponentTemplate } from '@ember/component'
import { getDesktopBridge, rendererProfile } from 'open-arcanum/lib/runtime'
import template from './layout.hbs'

class MicroProfiler extends Component {
  readonly durations = [2, 5, 10, 30]
  #overlay?: MountedMicroProfilerOverlay

  didInsertElement() {
    super.didInsertElement()
    const panel = this.element?.querySelector<HTMLElement>('[data-microprofiler]')
    const desktop = getDesktopBridge()
    if (((!desktop?.profileRemote || !desktop?.saveProfile) && !desktop?.profileLocal) || !panel) {
      return this
    }
    this.#overlay = mountMicroProfilerOverlay({
      panel,
      injectStyles: false,
      title: 'OpenArcanum MicroProfiler',
      durations: this.durations,
      captureOptions: { metadata: { application: 'OpenArcanum' } },
      getBridge: () => {
        const current = getDesktopBridge()
        const { profileRemote, saveProfile } = current ?? {}
        if (!profileRemote || !saveProfile) return null
        return {
          profileLocal: current?.profileLocal ?? (request => rendererProfile.request(request)),
          profileRemote,
          saveProfile,
          profileRefreshTiming:
            current?.profileRefreshTiming ??
            (ms => rendererProfile.counter('profiler.ui', 'Refresh work', ms, 'ms')),
        }
      },
    })
    return this
  }

  willDestroyElement() {
    this.#overlay?.dispose()
    this.#overlay = undefined
    return super.willDestroyElement()
  }
}

export default setComponentTemplate(template, MicroProfiler)
