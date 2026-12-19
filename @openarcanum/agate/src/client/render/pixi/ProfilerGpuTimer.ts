// SPDX-License-Identifier: GPL-3.0-or-later
import { rendererProfile } from '../../../shared/profiler/runtime'

/** Samples elapsed GPU work without waiting on an outstanding query. */
export default class ProfilerGpuTimer {
  #gl?: WebGL2RenderingContext
  #session?: string
  #extension?: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }
  #pending: WebGLQuery[] = []
  #active?: WebGLQuery
  #frame = 0

  begin(gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    if (!rendererProfile.recording) {
      if (this.#session) this.dispose()
      return
    }
    if (this.#session !== rendererProfile.session || (this.#gl !== gl && 'beginQuery' in gl)) {
      this.dispose()
      this.#session = rendererProfile.session
      this.#gl = 'beginQuery' in gl ? gl : undefined
      this.#extension = this.#gl?.getExtension('EXT_disjoint_timer_query_webgl2') ?? undefined
      rendererProfile.counter('gpu', 'Timer available', Number(!!this.#extension), 'count')
    }
    const context = this.#gl,
      extension = this.#extension
    if (!extension || !context || context.isContextLost()) return
    if (context.getParameter(extension.GPU_DISJOINT_EXT)) {
      for (const query of this.#pending) context.deleteQuery(query)
      this.#pending.length = 0
      rendererProfile.counter('gpu', 'Disjoint sample', 1, 'count')
    } else
      while (this.#pending.length && context.getQueryParameter(this.#pending[0]!, context.QUERY_RESULT_AVAILABLE)) {
        const query = this.#pending.shift()!
        rendererProfile.counter(
          'gpu',
          'Draw GPU duration',
          Number(context.getQueryParameter(query, context.QUERY_RESULT)) / 1_000_000,
          'ms',
        )
        context.deleteQuery(query)
      }
    if (
      ++this.#frame % 4 !== 0 ||
      this.#pending.length >= 8 ||
      context.getQuery(extension.TIME_ELAPSED_EXT, context.CURRENT_QUERY)
    )
      return
    const query = context.createQuery()
    if (query) {
      context.beginQuery(extension.TIME_ELAPSED_EXT, query)
      this.#active = query
    }
  }

  end(): void {
    if (this.#active && this.#gl && this.#extension) {
      this.#gl.endQuery(this.#extension.TIME_ELAPSED_EXT)
      this.#pending.push(this.#active)
      this.#active = undefined
    }
  }

  dispose(): void {
    if (!this.#session) return
    this.end()
    for (const query of this.#pending) this.#gl?.deleteQuery(query)
    this.#pending.length = 0
    this.#gl = undefined
    this.#session = undefined
    this.#extension = undefined
    this.#frame = 0
  }
}
