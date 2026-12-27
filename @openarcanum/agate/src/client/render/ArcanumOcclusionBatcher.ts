// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  BatchableMeshElement,
  BatchableQuadElement,
  BatchableSprite,
  BatcherOptions,
  Geometry,
  InstructionSet,
  Matrix,
  Rectangle,
  Renderer,
  Sprite as PixiSprite,
  Texture,
} from 'pixi.js'
import PIXI from '../libs/PIXI'
import { nativeRoofOcclusionEndpoints } from './NativeRoofOcclusion'
import { nativeWallOcclusionEndpoints } from './NativeWallOcclusion'

export const ARCANUM_OCCLUSION_BATCHER_NAME = 'arcanum-occlusion'
export const ARCANUM_SPRITE_PIPE_NAME = 'arcanum-sprite'

export type InlineSpriteOcclusion =
  | {
      readonly kind: 'wall'
      readonly alphaLeft: number
      readonly alphaRight: number
    }
  | {
      readonly kind: 'roof'
      readonly corners: readonly number[]
    }

export interface InlineOcclusionCapableSprite extends PixiSprite {
  readonly inlineOcclusion?: InlineSpriteOcclusion | null
}

export function inlineOcclusionEquals(a: InlineSpriteOcclusion | null, b: InlineSpriteOcclusion | null): boolean {
  if (a === b) return true
  if (!a || !b || a.kind !== b.kind) return false
  if (a.kind === 'wall' && b.kind === 'wall') {
    return a.alphaLeft === b.alphaLeft && a.alphaRight === b.alphaRight
  }
  if (a.kind === 'roof' && b.kind === 'roof') {
    if (a.corners.length !== b.corners.length) return false
    for (let i = 0; i < a.corners.length; i++) {
      if (a.corners[i] !== b.corners[i]) return false
    }
    return true
  }
  return false
}

const VERTEX_FLOAT_STRIDE = 11
const PLACEHOLDER_FLOAT_DATA = new Float32Array(1)
const PLACEHOLDER_INDEX_DATA = new Uint32Array(1)

const arcanumOcclusionBit = {
  name: 'arcanum-occlusion-bit',
  vertex: {
    header: /* wgsl */ `
      @in aArtX: f32;
      @in aOcclusionAlpha: vec2<f32>;
      @in aOcclusionClip: vec2<f32>;
      @out vArtX: f32;
      @out vOcclusionAlpha: vec2<f32>;
      @out vOcclusionClip: vec2<f32>;
    `,
    main: /* wgsl */ `
      vArtX = aArtX;
      vOcclusionAlpha = aOcclusionAlpha;
      vOcclusionClip = aOcclusionClip;
    `,
  },
  fragment: {
    header: /* wgsl */ `
      @in vArtX: f32;
      @in vOcclusionAlpha: vec2<f32>;
      @in vOcclusionClip: vec2<f32>;
    `,
    end: /* wgsl */ `
      let occT = clamp((vArtX - vOcclusionClip.x) / max(vOcclusionClip.y, 0.00000001), 0.0, 1.0);
      finalColor *= mix(vOcclusionAlpha.x, vOcclusionAlpha.y, occT);
    `,
  },
}

const arcanumOcclusionBitGl = {
  name: 'arcanum-occlusion-bit',
  vertex: {
    header: /* glsl */ `
      in float aArtX;
      in vec2 aOcclusionAlpha;
      in vec2 aOcclusionClip;
      out float vArtX;
      out vec2 vOcclusionAlpha;
      out vec2 vOcclusionClip;
    `,
    main: /* glsl */ `
      vArtX = aArtX;
      vOcclusionAlpha = aOcclusionAlpha;
      vOcclusionClip = aOcclusionClip;
    `,
  },
  fragment: {
    header: /* glsl */ `
      in float vArtX;
      in vec2 vOcclusionAlpha;
      in vec2 vOcclusionClip;
    `,
    end: /* glsl */ `
      float occT = clamp((vArtX - vOcclusionClip.x) / max(vOcclusionClip.y, 0.00000001), 0.0, 1.0);
      finalColor *= mix(vOcclusionAlpha.x, vOcclusionAlpha.y, occT);
    `,
  },
}

class ArcanumOcclusionBatchGeometry extends PIXI.Geometry {
  constructor() {
    const stride = VERTEX_FLOAT_STRIDE * 4
    const attributeBuffer = new PIXI.Buffer({
      data: PLACEHOLDER_FLOAT_DATA,
      label: 'arcanum-occlusion-attribute-batch-buffer',
      usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.COPY_DST,
      shrinkToFit: false,
    })
    const indexBuffer = new PIXI.Buffer({
      data: PLACEHOLDER_INDEX_DATA,
      label: 'arcanum-occlusion-index-batch-buffer',
      usage: PIXI.BufferUsage.INDEX | PIXI.BufferUsage.COPY_DST,
      shrinkToFit: false,
    })
    super({
      attributes: {
        aPosition: {
          buffer: attributeBuffer,
          format: 'float32x2',
          stride,
          offset: 0,
        },
        aUV: {
          buffer: attributeBuffer,
          format: 'float32x2',
          stride,
          offset: 2 * 4,
        },
        aColor: {
          buffer: attributeBuffer,
          format: 'unorm8x4',
          stride,
          offset: 4 * 4,
        },
        aTextureIdAndRound: {
          buffer: attributeBuffer,
          format: 'uint16x2',
          stride,
          offset: 5 * 4,
        },
        aArtX: {
          buffer: attributeBuffer,
          format: 'float32',
          stride,
          offset: 6 * 4,
        },
        aOcclusionAlpha: {
          buffer: attributeBuffer,
          format: 'float32x2',
          stride,
          offset: 7 * 4,
        },
        aOcclusionClip: {
          buffer: attributeBuffer,
          format: 'float32x2',
          stride,
          offset: 9 * 4,
        },
      },
      indexBuffer,
    })
  }
}

const shaderCache = new Map<number, ArcanumOcclusionShader>()

class ArcanumOcclusionShader extends PIXI.Shader {
  readonly maxTextures: number

  constructor(maxTextures: number) {
    const glProgram = PIXI.compileHighShaderGlProgram({
      name: 'arcanum-occlusion-batch',
      bits: [
        PIXI.colorBitGl,
        PIXI.generateTextureBatchBitGl(maxTextures),
        PIXI.roundPixelsBitGl,
        arcanumOcclusionBitGl,
      ],
    })
    const gpuProgram = PIXI.compileHighShaderGpuProgram({
      name: 'arcanum-occlusion-batch',
      bits: [PIXI.colorBit, PIXI.generateTextureBatchBit(maxTextures), PIXI.roundPixelsBit, arcanumOcclusionBit],
    })
    super({
      glProgram,
      gpuProgram,
      resources: {
        batchSamplers: PIXI.getBatchSamplersUniformGroup(maxTextures),
      },
    })
    this.maxTextures = maxTextures
  }
}

function getSharedOcclusionShader(maxTextures: number): ArcanumOcclusionShader {
  let shader = shaderCache.get(maxTextures)
  if (!shader) {
    shader = new ArcanumOcclusionShader(maxTextures)
    shaderCache.set(maxTextures, shader)
  }
  return shader
}

interface ArcanumMeshElement extends BatchableMeshElement {
  readonly transform: Matrix
  readonly color: number
  readonly roundPixels: 0 | 1
}

interface ArcanumQuadElement extends BatchableQuadElement {
  readonly renderable: InlineOcclusionCapableSprite | null
  readonly transform: Matrix
  readonly color: number
  readonly roundPixels: 0 | 1
  screen: Rectangle | null
}

/**
 * Custom PixiJS v8 multi-texture Batcher replicating Troika's `0x521000` / `0x526530`
 * inline destination-space horizontal wall & roof occlusion ramp without per-sprite
 * `PIXI.Filter` offscreen `RenderTexture` passes or depth-sorted batch breaks.
 */
export class ArcanumOcclusionBatcher extends PIXI.Batcher {
  static extension = {
    type: [PIXI.ExtensionType.Batcher],
    name: ARCANUM_OCCLUSION_BATCHER_NAME,
  }

  override name = ARCANUM_OCCLUSION_BATCHER_NAME
  protected override vertexSize = VERTEX_FLOAT_STRIDE
  override geometry: Geometry
  override shader: ArcanumOcclusionShader

  constructor(options: BatcherOptions) {
    super(options)
    this.geometry = new ArcanumOcclusionBatchGeometry()
    this.shader = getSharedOcclusionShader(options.maxTextures)
  }

  override packAttributes(
    element: BatchableMeshElement,
    float32View: Float32Array,
    uint32View: Uint32Array,
    index: number,
    textureId: number,
  ): void {
    const mesh = element as ArcanumMeshElement
    const textureIdAndRound = (textureId << 16) | (mesh.roundPixels & 0xffff)
    const wt = mesh.transform
    const a = wt.a
    const b = wt.b
    const c = wt.c
    const d = wt.d
    const tx = wt.tx
    const ty = wt.ty
    const { positions, uvs } = mesh
    const argb = mesh.color
    const offset = mesh.attributeOffset
    const end = offset + mesh.attributeSize
    for (let i = offset; i < end; i++) {
      const i2 = i * 2
      const x = positions[i2]!
      const y = positions[i2 + 1]!
      float32View[index++] = a * x + c * y + tx
      float32View[index++] = d * y + b * x + ty
      float32View[index++] = uvs[i2]!
      float32View[index++] = uvs[i2 + 1]!
      uint32View[index++] = argb
      uint32View[index++] = textureIdAndRound
      float32View[index++] = 0
      float32View[index++] = 1
      float32View[index++] = 1
      float32View[index++] = 0
      float32View[index++] = 1
    }
  }

  override packQuadAttributes(
    element: BatchableQuadElement,
    float32View: Float32Array,
    uint32View: Uint32Array,
    index: number,
    textureId: number,
  ): void {
    const quad = element as ArcanumQuadElement
    const texture = quad.texture
    const wt = quad.transform
    const a = wt.a
    const b = wt.b
    const c = wt.c
    const d = wt.d
    const tx = wt.tx
    const ty = wt.ty
    const bounds = quad.bounds
    const w0 = bounds.maxX
    const w1 = bounds.minX
    const h0 = bounds.maxY
    const h1 = bounds.minY
    const uvs = texture.uvs
    const argb = quad.color
    const textureIdAndRound = (textureId << 16) | (quad.roundPixels & 0xffff)

    let v0ArtX = 0
    let v1ArtX = 0
    let alphaL = 1
    let alphaR = 1
    let clipStart = 0
    let clipSpan = 1

    const renderable = quad.renderable
    const occ = renderable?.inlineOcclusion ?? null
    if (occ !== null && renderable && !renderable.destroyed) {
      const screen = quad.screen
      const world = renderable.worldTransform
      const origWidth = texture.orig.width
      const origHeight = texture.orig.height
      const sx = Math.abs(world.a)
      const sy = Math.abs(world.d)
      if (
        screen &&
        texture.rotate === 0 &&
        (occ.kind === 'wall' || world.d > 0) &&
        Number.isSafeInteger(origWidth) &&
        origWidth >= 1 &&
        origWidth <= 65536 &&
        Number.isSafeInteger(origHeight) &&
        origHeight >= 1 &&
        origHeight <= 65536 &&
        sx > 0 &&
        sy > 0 &&
        Number.isFinite(sx) &&
        Number.isFinite(sy) &&
        Number.isFinite(world.tx) &&
        Number.isFinite(world.ty)
      ) {
        const anchorX = renderable.anchor.x
        const left = world.tx + (world.a < 0 ? (1 - anchorX) * origWidth * world.a : -anchorX * origWidth * world.a)
        if (occ.kind === 'wall') {
          const clipX = Math.max(0, Math.min(origWidth, (screen.x - left) / sx))
          const clipEnd = Math.max(clipX, Math.min(origWidth, (screen.x + screen.width - left) / sx))
          const endpoints = nativeWallOcclusionEndpoints({
            width: origWidth,
            clipX: clipX < origWidth ? clipX : 0,
            clipWidth: clipEnd > clipX ? clipEnd - clipX : origWidth,
            alphaLeft: occ.alphaLeft,
            alphaRight: occ.alphaRight,
          })
          alphaL = endpoints.alphaLeft
          alphaR = endpoints.alphaRight
          clipStart = endpoints.start
          clipSpan = endpoints.span
        } else {
          const top = world.ty - renderable.anchor.y * origHeight * sy
          const x = Math.max(0, Math.min(origWidth, (screen.x - left) / sx))
          const y = Math.max(0, Math.min(origHeight, (screen.y - top) / sy))
          const end = Math.max(x, Math.min(origWidth, (screen.x + screen.width - left) / sx))
          const bottom = Math.max(y, Math.min(origHeight, (screen.y + screen.height - top) / sy))
          const endpoints = nativeRoofOcclusionEndpoints({
            width: origWidth,
            height: origHeight,
            clipX: x < origWidth ? x : 0,
            clipY: y < origHeight ? y : 0,
            clipWidth: end > x ? end - x : origWidth,
            clipHeight: bottom > y ? bottom - y : origHeight,
            corners: occ.corners,
          })
          alphaL = endpoints.alphaLeft
          alphaR = endpoints.alphaRight
          clipStart = endpoints.start
          clipSpan = endpoints.span
        }
        const trim = texture.trim
        const rawLeftX = trim ? trim.x / origWidth : 0
        const rawRightX = trim ? (trim.x + trim.width) / origWidth : 1
        if (world.a < 0) {
          v0ArtX = 1 - rawLeftX
          v1ArtX = 1 - rawRightX
        } else {
          v0ArtX = rawLeftX
          v1ArtX = rawRightX
        }
      }
    }

    // Vertex 0: top-left (w1, h1)
    float32View[index + 0] = a * w1 + c * h1 + tx
    float32View[index + 1] = d * h1 + b * w1 + ty
    float32View[index + 2] = uvs.x0
    float32View[index + 3] = uvs.y0
    uint32View[index + 4] = argb
    uint32View[index + 5] = textureIdAndRound
    float32View[index + 6] = v0ArtX
    float32View[index + 7] = alphaL
    float32View[index + 8] = alphaR
    float32View[index + 9] = clipStart
    float32View[index + 10] = clipSpan

    // Vertex 1: top-right (w0, h1)
    float32View[index + 11] = a * w0 + c * h1 + tx
    float32View[index + 12] = d * h1 + b * w0 + ty
    float32View[index + 13] = uvs.x1
    float32View[index + 14] = uvs.y1
    uint32View[index + 15] = argb
    uint32View[index + 16] = textureIdAndRound
    float32View[index + 17] = v1ArtX
    float32View[index + 18] = alphaL
    float32View[index + 19] = alphaR
    float32View[index + 20] = clipStart
    float32View[index + 21] = clipSpan

    // Vertex 2: bottom-right (w0, h0)
    float32View[index + 22] = a * w0 + c * h0 + tx
    float32View[index + 23] = d * h0 + b * w0 + ty
    float32View[index + 24] = uvs.x2
    float32View[index + 25] = uvs.y2
    uint32View[index + 26] = argb
    uint32View[index + 27] = textureIdAndRound
    float32View[index + 28] = v1ArtX
    float32View[index + 29] = alphaL
    float32View[index + 30] = alphaR
    float32View[index + 31] = clipStart
    float32View[index + 32] = clipSpan

    // Vertex 3: bottom-left (w1, h0)
    float32View[index + 33] = a * w1 + c * h0 + tx
    float32View[index + 34] = d * h0 + b * w1 + ty
    float32View[index + 35] = uvs.x3
    float32View[index + 36] = uvs.y3
    uint32View[index + 37] = argb
    uint32View[index + 38] = textureIdAndRound
    float32View[index + 39] = v0ArtX
    float32View[index + 40] = alphaL
    float32View[index + 41] = alphaR
    float32View[index + 42] = clipStart
    float32View[index + 43] = clipSpan
  }

  _updateMaxTextures(maxTextures: number): void {
    if (this.shader.maxTextures === maxTextures) return
    this.shader = getSharedOcclusionShader(maxTextures)
  }

  override destroy(): void {
    ;(this as unknown as { shader: ArcanumOcclusionShader | null }).shader = null
    super.destroy()
  }
}

class ArcanumBatchableSprite extends PIXI.BatchableSprite {
  override batcherName = ARCANUM_OCCLUSION_BATCHER_NAME
  screen: Rectangle | null = null

  override reset(): void {
    this.screen = null
    super.reset()
  }
}

type InternalPixiSprite = InlineOcclusionCapableSprite & {
  didViewUpdate: boolean
  _texture: Texture
  _roundPixels: 0 | 1
  _gpuData: Record<number, ArcanumBatchableSprite | undefined>
}

export class ArcanumSpritePipe {
  static extension = {
    type: [PIXI.ExtensionType.WebGLPipes, PIXI.ExtensionType.WebGPUPipes],
    name: ARCANUM_SPRITE_PIPE_NAME,
  }

  private _renderer: Renderer | null

  constructor(renderer: Renderer) {
    this._renderer = renderer
  }

  addRenderable(sprite: InlineOcclusionCapableSprite, instructionSet: InstructionSet): void {
    const renderer = this._renderer
    if (!renderer) return
    const internal = sprite as InternalPixiSprite
    const gpuSprite = this._getGpuSprite(internal, renderer)
    gpuSprite.screen = renderer.screen
    if (internal.didViewUpdate) this._updateBatchableSprite(internal, gpuSprite)
    ;(
      renderer.renderPipes as unknown as {
        batch: { addToBatch(batchable: BatchableSprite, set: InstructionSet): void }
      }
    ).batch.addToBatch(gpuSprite, instructionSet)
  }

  updateRenderable(sprite: InlineOcclusionCapableSprite): void {
    const renderer = this._renderer
    if (!renderer) return
    const internal = sprite as InternalPixiSprite
    const gpuSprite = this._getGpuSprite(internal, renderer)
    gpuSprite.screen = renderer.screen
    if (internal.didViewUpdate) this._updateBatchableSprite(internal, gpuSprite)
    gpuSprite._batcher?.updateElement(gpuSprite)
  }

  validateRenderable(sprite: InlineOcclusionCapableSprite): boolean {
    const renderer = this._renderer
    if (!renderer) return false
    const internal = sprite as InternalPixiSprite
    const gpuSprite = this._getGpuSprite(internal, renderer)
    return !gpuSprite._batcher?.checkAndUpdateTexture(gpuSprite, internal._texture)
  }

  private _updateBatchableSprite(sprite: InternalPixiSprite, batchableSprite: ArcanumBatchableSprite): void {
    batchableSprite.bounds = sprite.visualBounds
    batchableSprite.texture = sprite._texture
  }

  private _getGpuSprite(sprite: InternalPixiSprite, renderer: Renderer): ArcanumBatchableSprite {
    return sprite._gpuData[renderer.uid] || this._initGpuSprite(sprite, renderer)
  }

  private _initGpuSprite(sprite: InternalPixiSprite, renderer: Renderer): ArcanumBatchableSprite {
    const batchableSprite = new ArcanumBatchableSprite()
    batchableSprite.renderable = sprite
    batchableSprite.transform = sprite.groupTransform
    batchableSprite.texture = sprite._texture
    batchableSprite.bounds = sprite.visualBounds
    batchableSprite.screen = renderer.screen
    const rRound = (renderer as unknown as { _roundPixels?: number })._roundPixels ?? 0
    batchableSprite.roundPixels = ((rRound | sprite._roundPixels) & 1) as 0 | 1
    sprite._gpuData[renderer.uid] = batchableSprite
    return batchableSprite
  }

  destroy(): void {
    this._renderer = null
  }
}

let registered = false

export function ensureArcanumOcclusionBatcherRegistered(): void {
  if (registered) return
  registered = true
  PIXI.extensions.add(ArcanumOcclusionBatcher, ArcanumSpritePipe)
}

ensureArcanumOcclusionBatcherRegistered()
