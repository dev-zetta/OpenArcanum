// SPDX-License-Identifier: GPL-3.0-or-later
import type { FilterSystem, Sprite } from 'pixi.js'
import PIXI from '../libs/PIXI'

export type WallOcclusionSides = 0 | 2 | 4 | 6
export interface NativeWallOcclusionGeometry {
  readonly supported: boolean
  readonly reason?: 'blend-mode' | 'constant-alpha' | 'special-color' | 'transform'
  readonly alphaLeft: number
  readonly alphaRight: number
}

/** Original 442520, with the visual profile explicitly admitting the ordinary
 * constant-alpha mode (5A54AC == 100). Side bits are transient presentation
 * state, independent of converted WALL_FLAGS and serialized BLIT_ALPHA.
 * Other blend/constant-alpha and special-color profiles keep their baseline;
 * this is not an implementation of the complete native render cache. */
export function nativeWallOcclusionGeometry(input: {
  sideFlags: WallOcclusionSides
  blendMode?: string
  alpha?: number
  specialColor?: boolean
  axisAligned?: boolean
}): NativeWallOcclusionGeometry {
  if (![0, 2, 4, 6].includes(input.sideFlags)) throw new Error('Invalid wall occlusion sides')
  const baseline = { alphaLeft: 1, alphaRight: 1 }
  const reason =
    input.blendMode !== undefined && input.blendMode !== 'normal'
      ? 'blend-mode'
      : input.alpha !== undefined && input.alpha !== 1
        ? 'constant-alpha'
        : input.specialColor
          ? 'special-color'
          : input.axisAligned === false
            ? 'transform'
            : null
  if (reason) return Object.freeze({ supported: false, reason, ...baseline })
  const values =
    input.sideFlags === 6
      ? [64, 64]
      : input.sideFlags === 2
        ? [128, 255]
        : input.sideFlags === 4
          ? [255, 128]
          : [255, 255]
  return Object.freeze({ supported: true, alphaLeft: values[0]! / 255, alphaRight: values[1]! / 255 })
}

/** 526530 remaps alpha to the clipped source rectangle before 521000 emits
 * destination vertices. Its right source sample is inclusive (dx+width-1),
 * while the destination quad spans its full width. Unlike the vertical slopes,
 * its horizontal slope stays on the x87 stack until __ftol; rounding it to
 * float32 first changes reached integer endpoints. Integer source intervals use
 * the exact rational horizontal expression before truncation. This is the
 * admitted ideal calculation, not a claim about an unobserved x87 control word
 * or D3D/WebGL raster parity. Fractional intervals use double arithmetic as a
 * modern camera-scale extension; software/bilinear paths remain separate. */
export function nativeWallOcclusionEndpoints(input: {
  width: number
  clipX?: number
  clipWidth?: number
  alphaLeft: number
  alphaRight: number
}) {
  const x = input.clipX ?? 0,
    width = input.clipWidth ?? input.width
  if (
    !Number.isSafeInteger(input.width) ||
    input.width < 1 ||
    !Number.isFinite(x) ||
    !Number.isFinite(width) ||
    x < 0 ||
    width <= 0 ||
    x + width > input.width + 1e-6 ||
    ![input.alphaLeft, input.alphaRight].every(value => Number.isInteger(value) && value >= 0 && value <= 255)
  )
    throw new Error('Invalid wall alpha source rectangle')
  const delta = input.alphaRight - input.alphaLeft
  const endpoint = (position: number): number =>
    Number.isSafeInteger(position)
      ? Number(
          ((BigInt(input.alphaLeft) * BigInt(input.width) + BigInt(delta) * BigInt(position)) / BigInt(input.width)) &
            255n,
        ) / 255
      : (Math.trunc(input.alphaLeft + (position * delta) / input.width) & 255) / 255
  return Object.freeze({
    alphaLeft: endpoint(x),
    alphaRight: endpoint(x + width - 1),
    start: x / input.width,
    span: width / input.width,
  })
}

const vertex = `
in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vArtCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
uniform mat3 uArtMatrix;
void main() {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  gl_Position = vec4(position.x * 2.0 / uOutputTexture.x - 1.0,
    position.y * 2.0 * uOutputTexture.z / uOutputTexture.y - uOutputTexture.z, 0.0, 1.0);
  vTextureCoord = aPosition * uOutputFrame.zw * uInputSize.zw;
  vArtCoord = (uArtMatrix * vec3(vTextureCoord, 1.0)).xy;
}`
const fragment = `
in vec2 vTextureCoord;
in vec2 vArtCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec2 uAlpha;
uniform vec2 uClip;
uniform float uMirror;
void main() {
  vec4 artwork = texture(uTexture, vTextureCoord);
  float x = mix(vArtCoord.x, 1.0 - vArtCoord.x, uMirror);
  // Preserve premultiplied palette/tint/light RGB and transparent ART pixels.
  finalColor = artwork * mix(uAlpha.x, uAlpha.y, clamp((x - uClip.x) / uClip.y, 0.0, 1.0));
}`

const wgsl = `
struct GlobalFilterUniforms {
  uInputSize: vec4<f32>,
  uInputPixel: vec4<f32>,
  uInputClamp: vec4<f32>,
  uOutputFrame: vec4<f32>,
  uGlobalFrame: vec4<f32>,
  uOutputTexture: vec4<f32>,
};
struct WallOcclusionUniforms {
  uArtMatrix: mat3x3<f32>,
  uAlpha: vec2<f32>,
  uClip: vec2<f32>,
  uMirror: f32,
};
@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> wallOcclusionUniforms: WallOcclusionUniforms;
struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) vTextureCoord: vec2<f32>,
  @location(1) vArtCoord: vec2<f32>,
};
@vertex
fn mainVertex(@location(0) aPosition: vec2<f32>) -> VSOutput {
  let position = aPosition * gfu.uOutputFrame.zw + gfu.uOutputFrame.xy;
  let clip = vec4<f32>(
    position.x * 2.0 / gfu.uOutputTexture.x - 1.0,
    position.y * 2.0 * gfu.uOutputTexture.z / gfu.uOutputTexture.y - gfu.uOutputTexture.z,
    0.0, 1.0
  );
  let vTextureCoord = aPosition * gfu.uOutputFrame.zw * gfu.uInputSize.zw;
  let vArtCoord = (wallOcclusionUniforms.uArtMatrix * vec3<f32>(vTextureCoord, 1.0)).xy;
  return VSOutput(clip, vTextureCoord, vArtCoord);
}
@fragment
fn mainFragment(
  @location(0) vTextureCoord: vec2<f32>,
  @location(1) vArtCoord: vec2<f32>
) -> @location(0) vec4<f32> {
  let artwork = textureSample(uTexture, uSampler, vTextureCoord);
  let x = mix(vArtCoord.x, 1.0 - vArtCoord.x, wallOcclusionUniforms.uMirror);
  return artwork * mix(wallOcclusionUniforms.uAlpha.x, wallOcclusionUniforms.uAlpha.y, clamp((x - wallOcclusionUniforms.uClip.x) / wallOcclusionUniforms.uClip.y, 0.0, 1.0));
}`

/** One sprite owns its uniforms and inverse-frame matrix. The shader program
 * and source atlas remain shared resources; destroying this filter never
 * destroys either. It composes with the existing static-light filter. */
export class NativeWallOcclusionFilter extends PIXI.Filter {
  private alphaLeft = 255
  private alphaRight = 255
  constructor(private readonly sprite: Sprite) {
    super({
      gpuProgram: PIXI.GpuProgram.from({
        vertex: { source: wgsl, entryPoint: 'mainVertex' },
        fragment: { source: wgsl, entryPoint: 'mainFragment' },
        name: 'arcanum-native-wall-occlusion',
      }),
      glProgram: PIXI.GlProgram.from({ vertex, fragment, name: 'arcanum-native-wall-occlusion' }),
      resources: {
        wallOcclusionUniforms: {
          uArtMatrix: { value: new PIXI.Matrix(), type: 'mat3x3<f32>' },
          uAlpha: { value: new Float32Array([1, 1]), type: 'vec2<f32>' },
          uClip: { value: new Float32Array([0, 1]), type: 'vec2<f32>' },
          uMirror: { value: 0, type: 'f32' },
        },
      },
    })
  }
  setGeometry(geometry: NativeWallOcclusionGeometry): void {
    this.alphaLeft = Math.round(geometry.alphaLeft * 255)
    this.alphaRight = Math.round(geometry.alphaRight * 255)
  }
  apply(
    manager: FilterSystem,
    input: Parameters<FilterSystem['applyFilter']>[1],
    output: Parameters<FilterSystem['applyFilter']>[2],
    clear: Parameters<FilterSystem['applyFilter']>[3],
  ): void {
    manager.calculateSpriteMatrix(this.resources.wallOcclusionUniforms.uniforms.uArtMatrix, this.sprite)
    const transform = this.sprite.worldTransform,
      width = this.sprite.texture.orig.width,
      scale = Math.abs(transform.a)
    const left =
      transform.tx +
      (transform.a < 0 ? (1 - this.sprite.anchor.x) * width * transform.a : -this.sprite.anchor.x * width * transform.a)
    const screen = manager.renderer.screen
    // Use the complete original frame, including transparent atlas trim. Trim
    // is a modern storage optimization and cannot move the native gradient.
    const clipX = Math.max(0, Math.min(width, (screen.x - left) / scale))
    const clipEnd = Math.max(clipX, Math.min(width, (screen.x + screen.width - left) / scale))
    const endpoints = nativeWallOcclusionEndpoints({
      width,
      clipX: clipX < width ? clipX : 0,
      clipWidth: clipEnd > clipX ? clipEnd - clipX : width,
      alphaLeft: this.alphaLeft,
      alphaRight: this.alphaRight,
    })
    const values = this.resources.wallOcclusionUniforms.uniforms.uAlpha as Float32Array
    values[0] = endpoints.alphaLeft
    values[1] = endpoints.alphaRight
    const clip = this.resources.wallOcclusionUniforms.uniforms.uClip as Float32Array
    clip[0] = endpoints.start
    clip[1] = endpoints.span
    this.resources.wallOcclusionUniforms.uniforms.uMirror = transform.a < 0 ? 1 : 0
    manager.applyFilter(this, input, output, clear)
  }
}
