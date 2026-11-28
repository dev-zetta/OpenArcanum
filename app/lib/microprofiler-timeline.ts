// SPDX-License-Identifier: GPL-3.0-or-later
import type {ProfilerEvent, ProfilerSpanEvent, ProfilerSnapshot} from '../../@openarcanum/agate/src/shared/profiler/types'

type Entry = {lane: string; event: ProfilerEvent}
const colors = ['#63bcac', '#7da6ec', '#e6aa69', '#bc98da', '#dc8881', '#a9c978']
const formatMs = (value: number) => value.toFixed(2) + ' ms'
function lastMatch<T>(rows: T[], matches: (row: T) => boolean): T | undefined {
  for (let i = rows.length - 1; i >= 0; i--) if (matches(rows[i]!)) return rows[i]
}

export class MicroProfilerTimeline {
  #snapshot?: ProfilerSnapshot
  #range?: [number, number]
  #hits: {x: number; y: number; width: number; height: number; entry: Entry}[] = []
  #frames: {x: number; width: number; time: number; frameId?: number; lane: string}[] = []
  query = ''
  lane = ''
  category = ''

  constructor(private readonly canvas: HTMLCanvasElement, private readonly graph: HTMLCanvasElement,
    private readonly details: HTMLElement, private readonly list: HTMLElement) {}

  update(snapshot: ProfilerSnapshot) {
    this.#snapshot = snapshot
    this.draw()
  }

  #entries(): Entry[] {
    return this.#snapshot?.contexts.flatMap(context =>
      context.events.map(event => ({lane: context.context.id, event}))) ?? []
  }

  reset() { this.#range = undefined; this.draw() }

  clear() {
    this.#snapshot = undefined
    this.#range = undefined
    this.#hits = []
    this.#frames = []
    this.list.replaceChildren()
  }

  #bounds(): [number, number] {
    const from = this.#snapshot?.captureStartUs ?? 0
    return this.#range ?? [from, Math.max(from + 1000, this.#snapshot?.captureEndUs ?? 1000)]
  }

  zoom(x: number, factor: number) {
    const [from, to] = this.#bounds()
    const ratio = Math.max(0, Math.min(1, (x - 92) / Math.max(1, this.canvas.clientWidth - 92)))
    const length = Math.min(30_000_000, Math.max(1000, (to - from) * factor))
    const center = from + ratio * (to - from)
    this.#range = [center - ratio * length, center + (1 - ratio) * length]
    this.draw()
  }

  pan(pixels: number) {
    const [from, to] = this.#bounds()
    const shift = (to - from) * pixels / Math.max(1, this.canvas.clientWidth - 92)
    this.#range = [from + shift, to + shift]
    this.draw()
  }

  inspect(x: number, y: number, focus = false) {
    const hit = lastMatch(this.#hits, row => x >= row.x && x <= row.x + row.width && y >= row.y && y <= row.y + row.height)
    if (!hit) return
    const {lane, event} = hit.entry
    if (event.kind !== 'span') return
    this.details.textContent = `${lane} · ${event.name} · ${formatMs(event.durationUs / 1000)}`
    if (focus) {
      const margin = Math.max(500, event.durationUs * 0.1)
      this.#range = [event.timestampUs - margin, event.timestampUs + event.durationUs + margin]
      this.draw()
    }
  }

  selectFrame(x: number) {
    const frame = lastMatch(this.#frames, row => x >= row.x && x <= row.x + row.width)
    if (!frame) return
    const events = this.#snapshot?.contexts.find(row => row.context.id === frame.lane)?.events
    const markers = events?.filter(event => event.frameId === frame.frameId && event.kind === 'frame') ?? []
    const start = markers.find(event => event.kind === 'frame' && event.phase === 'start')?.timestampUs ?? frame.time - 50_000
    const end = markers.find(event => event.kind === 'frame' && event.phase === 'end')?.timestampUs ?? frame.time
    this.#range = [start - 2000, Math.max(start, end) + 2000]
    this.draw()
  }

  #surface(canvas: HTMLCanvasElement) {
    const w = canvas.clientWidth, h = canvas.clientHeight, scale = devicePixelRatio || 1
    if (!w || !h) return
    const context = canvas.getContext('2d')
    if (!context) return
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
    }
    context.setTransform(scale, 0, 0, scale, 0, 0)
    context.fillStyle = '#12191f'
    context.fillRect(0, 0, w, h)
    context.font = '11px system-ui'
    return {context, w, h}
  }

  #matches({event, lane}: Entry) {
    return (!this.lane || lane === this.lane) && (!this.category || event.category === this.category) &&
      (!this.query || `${lane} ${event.category} ${event.name} ${event.kind === 'log' ? event.level : ''}`.toLowerCase().includes(this.query))
  }

  draw() {
    this.#drawGraph()
    const surface = this.#surface(this.canvas)
    if (!surface) return
    const {context: ctx, w, h} = surface
    const [from, to] = this.#bounds()
    const left = 92, x = (time: number) => left + (time - from) / (to - from) * (w - left)
    const overview = !this.#snapshot?.paused && !this.#range && !this.query && !this.category
    const selected = this.#snapshot?.contexts.filter(lane => !this.lane || lane.context.id === this.lane) ?? []
    const laneHeight = (h - 20) / Math.max(1, selected.length)
    this.#hits = []
    ctx.fillStyle = '#c0ccd3'
    for (let i = 0; i < 6; i++) {
      const at = left + i * (w - left) / 6
      ctx.fillText(formatMs((to - from) * i / 6000), at, 14)
    }
    const buckets = new Set<string>()
    for (const [index, {context: lane, events}] of selected.entries()) {
      const y = 20 + index * laneHeight
      ctx.fillStyle = '#c0ccd3'
      ctx.fillText(lane.threadName.slice(0, 16), 5, y + 14)
      ctx.fillStyle = '#36424b'
      ctx.fillRect(0, y, w, 1)
      const bars = new Map<string, {x: number; y: number; width: number}[]>()
      for (const event of events) {
        if (event.kind !== 'span' ||
            (overview && event.depth > 1) ||
            event.timestampUs > to || event.timestampUs + event.durationUs < from) continue
        const entry = {event, lane: lane.id}
        if ((this.query || this.category) && !this.#matches(entry)) continue
        const xx = Math.max(left, x(event.timestampUs))
        const width = Math.max(1, Math.min(w, x(event.timestampUs + event.durationUs)) - xx)
        const depth = Math.min(Math.floor((laneHeight - 12) / 10), event.depth)
        const yy = y + Math.max(0, depth) * 10 + 2
        const color = colors[(event.category.length + index) % colors.length]!
        if (width < 2 || overview) {
          const bucket = `${index}/${Math.floor(xx / (overview ? 5 : 2))}/${depth}`
          if (buckets.has(bucket)) continue
          buckets.add(bucket)
        }
        const group = bars.get(color) ?? []
        group.push({x: xx, y: yy, width})
        bars.set(color, group)
        this.#hits.push({x: xx, y: yy, width, height: 9, entry})
      }
      for (const [color, group] of bars) {
        ctx.fillStyle = color
        ctx.beginPath()
        for (const bar of group) ctx.rect(bar.x, bar.y, bar.width, 9)
        ctx.fill()
      }
      ctx.fillStyle = '#111820'
      for (const hit of this.#hits) if (hit.width > 78 && hit.entry.lane === lane.id)
        ctx.fillText(hit.entry.event.name, hit.x + 3, hit.y + 8, hit.width - 4)
    }
  }

  #drawGraph() {
    const surface = this.#surface(this.graph)
    if (!surface || !this.#snapshot) return
    const {context: ctx, w, h} = surface
    const {captureStartUs: start, captureEndUs: end} = this.#snapshot
    let budgetMs = 50
    const rows = []
    for (const {context, events} of this.#snapshot.contexts) {
      for (const event of events) {
        if (event.kind !== 'counter') continue
        if (event.name === 'Tick budget') budgetMs = event.value
        else if (event.name === 'Tick wall time' || event.name === 'Frame interval') rows.push({lane: context.id, event})
      }
    }
    let max = budgetMs
    for (const {event} of rows) if (event.kind === 'counter') max = Math.max(max, event.value)
    this.#frames = []
    for (const {lane, event} of rows) {
      if (event.kind !== 'counter') continue
      const x = Math.min(w - 4, (event.timestampUs - start) / Math.max(1, end - start) * w)
      const height = Math.max(1, (h - 4) * event.value / max)
      ctx.fillStyle = lane === 'authority' ? event.value > budgetMs ? '#e6aa69' : '#63bcac' : '#7da6ec'
      ctx.fillRect(x, h - height, 4, height)
      this.#frames.push({x: x - 2, width: 8, time: event.timestampUs, frameId: event.frameId, lane})
    }
    this.graph.title = `Renderer frame intervals and authority tick durations. Authority budget ${budgetMs} ms.`
  }

  table(view: string) {
    this.list.replaceChildren()
    const entries = this.#entries()
    const rows = entries.filter(row => this.#matches(row))
    if (view === 'logs') {
      for (const {lane, event} of rows.filter(row => row.event.kind === 'log').slice(-150).reverse()) {
        if (event.kind === 'log') this.#line(`${lane} · ${event.level} · ${event.name} ${JSON.stringify(event.fields ?? {})}`)
      }
      return
    }
    if (view === 'counters') {
      const counters = new Map<string, number[]>()
      for (const {lane, event} of rows) {
        if (event.kind !== 'counter') continue
        const key = `${lane} · ${event.name} (${event.unit})`
        const history = counters.get(key) ?? []
        history.push(event.value)
        counters.set(key, history)
      }
      for (const [key, history] of counters) {
        const line = this.#line(`${key} · latest ${history.at(-1)?.toFixed(2)} · ${history.length} samples`)
        const plot = document.createElement('canvas')
        plot.width = 160; plot.height = 24; plot.setAttribute('aria-label', key + ' history')
        const ctx = plot.getContext('2d')
        if (ctx) {
          const values = history.slice(-120), min = Math.min(...values), max = Math.max(...values)
          ctx.strokeStyle = '#63bcac'; ctx.beginPath()
          values.forEach((value, index) => {
            const x = index / Math.max(1, values.length - 1) * 159, y = 23 - (value - min) / Math.max(0.001, max - min) * 22
            if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
          })
          ctx.stroke()
        }
        line.append(plot)
      }
      return
    }
    const summaries = new Map<string, {values: number[]; exclusive: number; total: number}>()
    for (const lane of new Set(rows.map(row => row.lane))) {
      const spans = entries.filter(row => row.lane === lane && row.event.kind === 'span').map(row => row.event as ProfilerSpanEvent)
      const children = new Map<ProfilerSpanEvent, number>()
      const stack: ProfilerSpanEvent[] = []
      spans.sort((a, b) => a.timestampUs - b.timestampUs || a.depth - b.depth)
      for (const event of spans) {
        const end = event.timestampUs + event.durationUs
        while (stack.length) {
          const parent = stack.at(-1)!
          if (parent.depth < event.depth && parent.timestampUs + parent.durationUs >= end) break
          stack.pop()
        }
        const parent = stack.at(-1)
        if (parent) children.set(parent, (children.get(parent) ?? 0) + event.durationUs)
        stack.push(event)
      }
      for (const event of spans) {
        if (!this.#matches({lane, event}) || event.fields?.interrupted) continue
        const key = `${lane} · ${event.category} · ${event.name}`
        const row = summaries.get(key) ?? {values: [], exclusive: 0, total: 0}
        row.values.push(event.durationUs / 1000)
        row.total += event.durationUs / 1000
        row.exclusive += Math.max(0, event.durationUs - (children.get(event) ?? 0)) / 1000
        summaries.set(key, row)
      }
    }
    for (const [key, row] of [...summaries].sort((a, b) => b[1].total - a[1].total).slice(0, 150)) {
      row.values.sort((a, b) => a - b)
      this.#line(`${key} · ${row.values.length} calls · total ${formatMs(row.total)} · self ${formatMs(row.exclusive)} · p95 ${formatMs(row.values[Math.ceil(row.values.length * .95) - 1]!)} · max ${formatMs(row.values.at(-1)!)}`)
    }
  }

  #line(text: string) {
    const row = document.createElement('li')
    row.textContent = text
    this.list.append(row)
    return row
  }
}
