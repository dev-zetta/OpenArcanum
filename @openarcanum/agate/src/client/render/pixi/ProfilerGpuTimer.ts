// SPDX-License-Identifier: GPL-3.0-or-later
import {
  attachUniversalGpuDiagnostics,
  type GpuBandwidthTotals,
  type GpuFrameBandwidthSample,
  type GpuLiveTextureSnapshot,
  type SceneResourceInventory,
  type UniversalGpuDiagnosticsHandle,
} from '@zetta-app/microprofiler'
import { rendererProfile } from '../../../shared/profiler/runtime'

export interface GpuDiagnosticsTelemetrySnapshot {
  readonly backend: 'none' | 'webgl2' | 'webgpu'
  readonly rendererName: string
  readonly timerSupported: boolean
  readonly latestGpuDurationMs: number | null
  readonly lastFrame: GpuFrameBandwidthSample | null
  readonly totals: GpuBandwidthTotals | null
  readonly liveTextures: GpuLiveTextureSnapshot | null
}

/**
 * Universal WebGPU (`timestamp-query` + `GPUDevice` + `GPUQueue`) and WebGL2
 * (`EXT_disjoint_timer_query_webgl2` + context) GPU pipeline & timer diagnostics.
 */
export default class ProfilerGpuTimer {
  #handle: UniversalGpuDiagnosticsHandle | null = null
  #attachedRenderer: object | null = null
  #rendererName = 'unknown'
  #lastFrame: GpuFrameBandwidthSample | null = null

  attachRenderer(pixiRenderer: object | null | undefined): void {
    if (!pixiRenderer || typeof pixiRenderer !== 'object') return
    if (this.#attachedRenderer === pixiRenderer && this.#handle) return
    this.dispose()
    const candidate = pixiRenderer as {
      name?: string
      gpu?: { device?: object | null; queue?: object | null }
      gl?: object | null
    }
    const gpuDevice = candidate.gpu?.device ?? null
    const gl = !gpuDevice && candidate.gl ? candidate.gl : null
    if (!gpuDevice && !gl) return
    this.#attachedRenderer = pixiRenderer
    this.#rendererName = typeof candidate.name === 'string' ? candidate.name : gpuDevice ? 'webgpu' : 'webgl'
    this.#handle = attachUniversalGpuDiagnostics({
      sink: rendererProfile,
      gpuDevice,
      gl,
      enableHardwareTimer: true,
      timerOptions: {
        sampleEveryNFrames: 2,
      },
    })
  }

  beginFrame(pixiRenderer?: object | null): void {
    if (pixiRenderer && this.#attachedRenderer !== pixiRenderer) {
      this.attachRenderer(pixiRenderer)
    }
    this.#handle?.beginFrame()
  }

  endFrame(frameId?: number): void {
    if (!this.#handle) return
    this.#lastFrame = this.#handle.tracker.frameSnapshot()
    this.#handle.endFrame(frameId)
  }

  recordSceneInventory(inventory: SceneResourceInventory, frameId?: number): void {
    if (!this.#handle) return
    const liveTex = this.#handle.tracker.liveTextureSnapshot()
    this.#handle.tracker.recordSceneInventory(
      {
        ...inventory,
        totalTextures: inventory.totalTextures ?? (liveTex.liveTextures > 0 ? liveTex.liveTextures : undefined),
        estimatedVramBytes:
          inventory.estimatedVramBytes ??
          (liveTex.estimatedTextureVramBytes > 0 ? liveTex.estimatedTextureVramBytes : undefined),
      },
      frameId,
    )
  }

  getTelemetrySnapshot(): GpuDiagnosticsTelemetrySnapshot {
    if (!this.#handle) {
      return {
        backend: 'none',
        rendererName: this.#rendererName,
        timerSupported: false,
        latestGpuDurationMs: null,
        lastFrame: null,
        totals: null,
        liveTextures: null,
      }
    }
    return {
      backend: this.#handle.timer.backend,
      rendererName: this.#rendererName,
      timerSupported: this.#handle.timer.isSupported,
      latestGpuDurationMs: this.#handle.timer.latestDurationMs,
      lastFrame: this.#lastFrame,
      totals: this.#handle.tracker.totalsSnapshot(),
      liveTextures: this.#handle.tracker.liveTextureSnapshot(),
    }
  }

  dispose(): void {
    this.#handle?.restore()
    this.#handle = null
    this.#attachedRenderer = null
    this.#lastFrame = null
  }
}
