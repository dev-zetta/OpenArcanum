// SPDX-License-Identifier: GPL-3.0-or-later
import type { FilterSystem, Sprite } from 'pixi.js'
import PIXI from '../libs/PIXI'

export interface NativeRoofOcclusionInput {
  readonly aid: number
  readonly corners: readonly number[]
}
export interface NativeRoofOcclusionGeometry extends NativeRoofOcclusionInput {
  readonly supported: boolean
  readonly reason?: 'blend-mode' | 'constant-alpha' | 'transform'
  readonly fill: boolean
  readonly fade: boolean
}
export function nativeRoofOcclusionGeometry(
  input: NativeRoofOcclusionInput & { blendMode?: string; alpha?: number; axisAligned?: boolean },
): NativeRoofOcclusionGeometry {
  if (
    !Number.isSafeInteger(input.aid) ||
    input.aid < 0 ||
    input.aid > 0xffffffff ||
    input.aid >>> 28 !== 10 ||
    input.corners.length !== 4 ||
    !input.corners.every(value => Number.isInteger(value) && value >= 0 && value <= 255)
  )
    throw new Error('Invalid roof occlusion presentation')
  const reason =
    input.blendMode !== undefined && input.blendMode !== 'normal'
      ? 'blend-mode'
      : input.alpha !== undefined && input.alpha !== 1
        ? 'constant-alpha'
        : input.axisAligned === false
          ? 'transform'
          : null
  return Object.freeze({
    aid: input.aid,
    corners: Object.freeze([...input.corners]),
    fill: !!(input.aid & 0x2000),
    fade: !!(input.aid & 0x1000),
    supported: !reason,
    ...(reason ? { reason } : {}),
  })
}

/** Normal accelerated 51DA80 -> 502360 -> 521000 -> 526530 profile. The
 * original helper uses unsigned vertical differences, stores both vertical
 * slopes and the right intermediate to float32, and never reads clip height.
 * Its resulting bottom corners repeat the top pair; a bilinear fade differs.
 * Arithmetic below admits nearest float32 stores and ideal remaining double
 * operations, not unobserved x87-control-word or D3D/WebGL raster parity. */
export function nativeRoofOcclusionEndpoints(input: {
  width: number
  height: number
  clipX?: number
  clipY?: number
  clipWidth?: number
  clipHeight?: number
  corners: readonly number[]
}) {
  const { width, height, corners } = input,
    x = input.clipX ?? 0,
    y = input.clipY ?? 0,
    cw = input.clipWidth ?? width,
    ch = input.clipHeight ?? height
  if (
    ![width, height].every(value => Number.isInteger(value) && value > 0 && value <= 65536) ||
    ![x, y, cw, ch].every(Number.isFinite) ||
    x < 0 ||
    y < 0 ||
    cw <= 0 ||
    ch <= 0 ||
    x + cw > width + 1e-6 ||
    y + ch > height + 1e-6 ||
    corners.length !== 4 ||
    !corners.every(value => Number.isInteger(value) && value >= 0 && value <= 255)
  )
    throw new Error('Invalid roof alpha source rectangle')
  const vl = Math.fround(((corners[3]! - corners[0]!) >>> 0) / height),
    vr = Math.fround(((corners[2]! - corners[1]!) >>> 0) / height)
  const left = corners[0]! + y * vl,
    right = Math.fround(corners[1]! + Math.fround(y) * vr)
  const slope = (right - left) / Math.fround(width)
  const byte = (at: number) => (Math.trunc(left + at * slope) & 255) / 255
  const l = byte(x),
    r = byte(x + cw - 1)
  return Object.freeze({
    corners: Object.freeze([l, r, r, l] as const),
    alphaLeft: l,
    alphaRight: r,
    start: x / width,
    span: cw / width,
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
  float x = mix(vArtCoord.x, 1.0 - vArtCoord.x, uMirror);
  finalColor = texture(uTexture, vTextureCoord) * mix(uAlpha.x, uAlpha.y, clamp((x-uClip.x)/uClip.y, 0.0, 1.0));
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
struct RoofOcclusionUniforms {
  uArtMatrix: mat3x3<f32>,
  uAlpha: vec2<f32>,
  uClip: vec2<f32>,
  uMirror: f32,
};
@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> roofOcclusionUniforms: RoofOcclusionUniforms;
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
  let vArtCoord = (roofOcclusionUniforms.uArtMatrix * vec3<f32>(vTextureCoord, 1.0)).xy;
  return VSOutput(clip, vTextureCoord, vArtCoord);
}
@fragment
fn mainFragment(
  @location(0) vTextureCoord: vec2<f32>,
  @location(1) vArtCoord: vec2<f32>
) -> @location(0) vec4<f32> {
  let x = mix(vArtCoord.x, 1.0 - vArtCoord.x, roofOcclusionUniforms.uMirror);
  return textureSample(uTexture, uSampler, vTextureCoord) * mix(roofOcclusionUniforms.uAlpha.x, roofOcclusionUniforms.uAlpha.y, clamp((x - roofOcclusionUniforms.uClip.x) / roofOcclusionUniforms.uClip.y, 0.0, 1.0));
}`

/** Source ART, original-frame coordinates, hotspot, trim and picking stay
 * untouched. Mirroring changes texture UVs; alpha remains destination-oriented.
 * Camera zoom is a modern extension to the pre-camera native art rectangle. */
export class NativeRoofOcclusionFilter extends PIXI.Filter {
  private corners: readonly number[] = [255, 255, 255, 255]
  constructor(private readonly sprite: Sprite) {
    super({
      gpuProgram: PIXI.GpuProgram.from({
        vertex: { source: wgsl, entryPoint: 'mainVertex' },
        fragment: { source: wgsl, entryPoint: 'mainFragment' },
        name: 'arcanum-native-roof-occlusion',
      }),
      glProgram: PIXI.GlProgram.from({ vertex, fragment, name: 'arcanum-native-roof-occlusion' }),
      resources: {
        roofOcclusionUniforms: {
          uArtMatrix: { value: new PIXI.Matrix(), type: 'mat3x3<f32>' },
          uAlpha: { value: new Float32Array([1, 1]), type: 'vec2<f32>' },
          uClip: { value: new Float32Array([0, 1]), type: 'vec2<f32>' },
          uMirror: { value: 0, type: 'f32' },
        },
      },
    })
  }
  setGeometry(geometry: NativeRoofOcclusionGeometry): void {
    this.corners = geometry.corners
  }
  apply(
    manager: FilterSystem,
    input: Parameters<FilterSystem['applyFilter']>[1],
    output: Parameters<FilterSystem['applyFilter']>[2],
    clear: Parameters<FilterSystem['applyFilter']>[3],
  ): void {
    const uniforms = this.resources.roofOcclusionUniforms.uniforms
    manager.calculateSpriteMatrix(uniforms.uArtMatrix, this.sprite)
    const transform = this.sprite.worldTransform,
      { width, height } = this.sprite.texture.orig
    const sx = Math.abs(transform.a),
      sy = Math.abs(transform.d)
    const left =
      transform.tx +
      (transform.a < 0 ? (1 - this.sprite.anchor.x) * width * transform.a : -this.sprite.anchor.x * width * transform.a)
    const top = transform.ty - this.sprite.anchor.y * height * sy,
      screen = manager.renderer.screen
    const x = Math.max(0, Math.min(width, (screen.x - left) / sx)),
      y = Math.max(0, Math.min(height, (screen.y - top) / sy))
    const end = Math.max(x, Math.min(width, (screen.x + screen.width - left) / sx))
    const bottom = Math.max(y, Math.min(height, (screen.y + screen.height - top) / sy))
    const endpoints = nativeRoofOcclusionEndpoints({
      width,
      height,
      clipX: x < width ? x : 0,
      clipY: y < height ? y : 0,
      clipWidth: end > x ? end - x : width,
      clipHeight: bottom > y ? bottom - y : height,
      corners: this.corners,
    })
    const alpha = uniforms.uAlpha as Float32Array,
      clip = uniforms.uClip as Float32Array
    alpha[0] = endpoints.alphaLeft
    alpha[1] = endpoints.alphaRight
    clip[0] = endpoints.start
    clip[1] = endpoints.span
    uniforms.uMirror = transform.a < 0 ? 1 : 0
    manager.applyFilter(this, input, output, clear)
  }
}
