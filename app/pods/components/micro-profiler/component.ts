// SPDX-License-Identifier: GPL-3.0-or-later
import Component, {setComponentTemplate} from '@ember/component'
import type {ProfilerSnapshot} from '../../../../@openarcanum/agate/src/shared/profiler/types'
import {getDesktopBridge, rendererProfile} from 'open-arcanum/lib/runtime'
import {MicroProfilerCapture} from '../../../lib/microprofiler-capture'
import {MicroProfilerTimeline} from '../../../lib/microprofiler-timeline'
import template from './layout.hbs'

class MicroProfiler extends Component {
  readonly durations = [2, 5, 10, 30]
  #panel?: HTMLElement
  #timeline?: MicroProfilerTimeline
  #events?: AbortController
  #capture?: MicroProfilerCapture
  #refresh?: ReturnType<typeof setInterval>
  #limit?: ReturnType<typeof setTimeout>
  #busy = false
  #polling?: MicroProfilerCapture
  #paused = false
  #view = 'timeline'
  #previousFocus?: HTMLElement
  #status = ''
  #shown?: ProfilerSnapshot
  #drag?: {x: number; start: number}
  #categories = new Map<string, string>()
  #categorySequences = new Map<string, number>()

  didInsertElement() {
    super.didInsertElement()
    const panel = this.element?.querySelector<HTMLElement>('[data-microprofiler]')
    const desktop = getDesktopBridge()
    if ((!desktop?.profileRemote || !desktop?.saveProfile) && !desktop?.profileLocal || !panel) return this
    this.#panel = panel
    const canvas = panel.querySelector<HTMLCanvasElement>('[data-profile-canvas]')!
    const graph = panel.querySelector<HTMLCanvasElement>('[data-profile-graph]')!
    this.#timeline = new MicroProfilerTimeline(canvas, graph, panel.querySelector('[data-profile-details]')!, panel.querySelector('[data-profile-list]')!)
    this.#events = new AbortController()
    const signal = this.#events.signal
    window.addEventListener('keydown', this.#shortcut, {capture: true, signal})
    window.addEventListener('resize', () => { if (!panel.hidden) this.#timeline?.draw() }, {signal})
    panel.addEventListener('click', this.#click, {signal})
    panel.addEventListener('input', this.#filter, {signal})
    panel.addEventListener('change', this.#filter, {signal})
    graph.addEventListener('click', event => this.#timeline?.selectFrame(event.offsetX), {signal})
    canvas.addEventListener('wheel', event => {
      event.preventDefault()
      this.#timeline?.zoom(event.offsetX, event.deltaY > 0 ? 1.25 : 0.8)
    }, {passive: false, signal})
    canvas.addEventListener('pointerdown', event => {
      this.#drag = {x: event.clientX, start: event.clientX}
      canvas.setPointerCapture(event.pointerId)
    }, {signal})
    canvas.addEventListener('pointermove', event => {
      const drag = this.#drag
      if (!drag) this.#timeline?.inspect(event.offsetX, event.offsetY)
      else if (Math.abs(drag.start - event.clientX) > 3) {
        this.#timeline?.pan(drag.x - event.clientX)
        drag.x = event.clientX
      }
    }, {signal})
    canvas.addEventListener('pointerup', event => {
      if (this.#drag && Math.abs(this.#drag.start - event.clientX) <= 3) this.#timeline?.inspect(event.offsetX, event.offsetY, true)
      this.#drag = undefined
    }, {signal})
    canvas.addEventListener('pointercancel', () => { this.#drag = undefined }, {signal})
    canvas.addEventListener('dblclick', () => this.#timeline?.reset(), {signal})
    return this
  }

  willDestroyElement() {
    this.#events?.abort()
    this.#close()
    return super.willDestroyElement()
  }

  #shortcut = (event: KeyboardEvent) => {
    if (event.repeat || !this.#panel) return
    const toggle = event.ctrlKey && event.code === 'F6'
    const freeze = event.ctrlKey && event.code === 'KeyP' && !!this.#capture
    if (!toggle && !freeze && !(event.code === 'Escape' && this.#capture)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (freeze) this.#run(() => this.#setPaused(!this.#paused))
    else if (this.#capture) this.#close()
    else this.#open()
  }

  #open() {
    if (this.#capture) return
    const desktop = getDesktopBridge()
    const profileLocal = desktop?.profileLocal ?? (request => rendererProfile.request(request))
    const profileRefreshTiming = desktop?.profileRefreshTiming ?? (ms => rendererProfile.counter('profiler.ui', 'Refresh work', ms, 'ms'))
    const {profileRemote, saveProfile} = desktop ?? {}
    if (!profileRemote || !saveProfile) return
    this.#previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    this.#panel!.hidden = false
    delete this.#panel!.dataset.profileState
    this.#panel!.querySelector<HTMLElement>('[data-profile-action="close"]')?.focus()
    this.#paused = false
    this.#categories.clear()
    this.#categorySequences.clear()
    this.#status = 'Connecting profiler lanes…'
    this.#message(this.#status)
    this.#timeline?.reset()
    this.#capture = new MicroProfilerCapture({profileLocal, profileRemote, saveProfile, profileRefreshTiming})
    this.#run(async () => {
      const capture = this.#capture!
      await capture.start()
      if (this.#capture !== capture) return
      this.#status = ''
      await this.#poll()
      if (this.#capture === capture) this.#refresh = setInterval(() => {
        if (!this.#paused && !this.#busy && !this.#polling) void this.#poll().catch(() => {})
      }, 250)
    })
  }

  #close() {
    const capture = this.#capture
    this.#capture = undefined
    this.#shown = undefined
    if (!capture) return
    this.#busy = false
    clearInterval(this.#refresh)
    clearTimeout(this.#limit)
    if (this.#panel) this.#panel.hidden = true
    this.#timeline?.clear()
    this.#previousFocus?.focus()
    this.#previousFocus = undefined
    void capture.close().catch(() => {})
  }

  #run(work: () => Promise<void>) {
    if (this.#busy || !this.#capture) return
    const capture = this.#capture
    this.#busy = true
    void work().catch(() => {
      if (this.#capture === capture) this.#message('Capture operation could not complete.')
    }).finally(() => { if (this.#capture === capture) this.#busy = false })
  }

  async #poll() {
    const capture = this.#capture!
    this.#polling = capture
    try {
      const snapshot = await capture.snapshot()
      if (this.#capture === capture && !this.#paused) {
        const before = performance.now()
        this.#show(snapshot)
        capture.refreshTiming(performance.now() - before)
      }
    } finally { if (this.#polling === capture) this.#polling = undefined }
  }

  #message(message: string) {
    this.#panel!.querySelector<HTMLElement>('[data-profile-status]')!.textContent = message
  }

  #show(snapshot: ProfilerSnapshot) {
    if (this.#shown === snapshot) return
    this.#shown = snapshot
    const present = snapshot.contexts.map(lane => lane.context.threadName).join(', ')
    const dropped = snapshot.contexts.reduce((sum, lane) => sum + lane.droppedEvents, 0)
    const missing = snapshot.incompleteContexts.length ? ' · Incomplete: ' + snapshot.incompleteContexts.join(', ') : ''
    this.#message(`${this.#status || (snapshot.paused ? 'Frozen' : 'Live')} · ${present} · ${dropped} dropped${missing}`)
    const panel = this.#panel!
    panel.dataset.profileState = snapshot.paused ? 'frozen' : 'live'
    const options = (kind: 'lane' | 'category', values: Map<string, string>) => {
      const select = panel.querySelector<HTMLSelectElement>(`[data-profile-filter="${kind}"]`)!
      const old = select.value
      const keys = [...values.keys()]
      if (select.options.length - 1 === keys.length && keys.every((key, i) => select.options[i + 1]?.value === key)) return
      select.length = 1
      for (const [key, label] of values) select.add(new Option(label, key))
      if (values.has(old)) select.value = old
      else this.#timeline![kind] = ''
    }
    options('lane', new Map(snapshot.contexts.map(row => [row.context.id, row.context.threadName])))
    for (const {context, events} of snapshot.contexts) {
      const previous = this.#categorySequences.get(context.id) ?? 0
      let highest = previous
      for (let i = events.length - 1; i >= 0; i--) {
        const event = events[i]!
        if (event.sequence <= previous && !snapshot.paused) break
        highest = Math.max(highest, event.sequence)
        this.#categories.set(event.category, event.category)
      }
      this.#categorySequences.set(context.id, highest)
    }
    options('category', this.#categories)
    this.#timeline?.update(snapshot)
    if (this.#view !== 'timeline') this.#timeline?.table(this.#view)
  }

  async #setPaused(paused: boolean, reason = 'manual') {
    const capture = this.#capture!
    clearTimeout(this.#limit)
    this.#status = ''
    this.#paused = paused
    if (paused) {
      const snapshot = await capture.snapshot(true, reason)
      if (this.#capture === capture) this.#show(snapshot)
    } else {
      await capture.resume()
      if (this.#capture === capture) await this.#poll()
    }
  }

  #click = (event: Event) => {
    const button = event.target
    if (!(button instanceof HTMLButtonElement)) return
    switch (button.dataset.profileAction) {
      case 'close': this.#close(); break
      case 'pause': this.#run(() => this.#setPaused(true)); break
      case 'resume': this.#run(() => this.#setPaused(false)); break
      case 'clear': this.#run(async () => {
        const capture = this.#capture!
        clearTimeout(this.#limit)
        this.#status = ''
        await capture.clear()
        if (capture !== this.#capture) return
        this.#timeline?.reset()
        if (this.#paused) this.#show(await capture.snapshot(true, 'clear'))
        else await this.#poll()
      }); break
      case 'timed': this.#run(async () => {
        const capture = this.#capture!, seconds = Number(button.dataset.seconds)
        if (!this.durations.includes(seconds)) return
        clearTimeout(this.#limit)
        await capture.clear()
        await capture.resume()
        if (capture !== this.#capture) return
        this.#paused = false
        this.#status = `Recording ${seconds} seconds`
        this.#message(this.#status)
        this.#timeline?.reset()
        const finish = () => {
          if (capture !== this.#capture) return
          if (this.#busy) this.#limit = setTimeout(finish, 15)
          else this.#run(() => this.#setPaused(true, 'timed'))
        }
        this.#limit = setTimeout(finish, 1000 * seconds)
      }); break
      case 'export': this.#run(async () => {
        const capture = this.#capture!
        if (!this.#paused) await this.#setPaused(true, 'export')
        if (capture !== this.#capture) return
        const snapshot = await capture.exportSnapshot()
        if (capture !== this.#capture) return
        this.#show(snapshot)
        const reply = await capture.desktop.saveProfile(snapshot)
        if (capture === this.#capture) this.#message(reply.ok ? 'Saved HTML and Trace JSON.' : reply.message)
      }); break
      case 'zoom-in': this.#timeline?.zoom(this.#panel!.clientWidth / 2, 0.5); break
      case 'zoom-out': this.#timeline?.zoom(this.#panel!.clientWidth / 2, 2); break
      case 'reset': this.#timeline?.reset(); break
    }
  }

  #filter = (event: Event) => {
    const target = event.target
    if (!this.#timeline || !(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return
    const type = target.dataset.profileFilter
    if (type === 'query') this.#timeline.query = target.value.toLowerCase()
    if (type === 'lane' || type === 'category') this.#timeline[type] = target.value
    if (type === 'view') this.#view = target.value
    this.#panel!.querySelector<HTMLElement>('[data-profile-timeline]')!.hidden = this.#view !== 'timeline'
    this.#panel!.querySelector<HTMLElement>('[data-profile-list]')!.hidden = this.#view === 'timeline'
    if (this.#view === 'timeline') this.#timeline.draw()
    else this.#timeline.table(this.#view)
  }
}
export default setComponentTemplate(template, MicroProfiler)
