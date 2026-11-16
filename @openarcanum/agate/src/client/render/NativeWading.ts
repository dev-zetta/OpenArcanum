// SPDX-License-Identifier: GPL-3.0-or-later
import type { FilterSystem, Sprite } from 'pixi.js'
import PIXI from '../libs/PIXI'

export const NATIVE_WADING_DEPTH = 15
export const NATIVE_WADING_ALPHA = 92

export interface NativeWadingGeometry {
  readonly supported: boolean
  readonly reason?: 'flat' | 'blend-mode' | 'constant-alpha' | 'short-frame' | 'vertical-scale'
  readonly offsetY: number
  /** Fraction of the untrimmed ART frame above the lower pass. */
  readonly waterline: number
  readonly alpha: number
}

/** Original 43B390/43DFD0: ordinary non-Flat artwork moves down fifteen
 * pre-camera screen units; its lower fifteen units use constant alpha92.
 * ART scaling changes the source interval, not the fifteen-unit destination.
 * Modern viewport zoom subsequently scales the complete world, including both
 * intervals. No native camera zoom behavior is claimed.
 *
 * This first renderer profile excludes Flat's unusual source-Y lookup,
 * nonordinary blend/constant-alpha modes, and undersized destination frames.
 * Native shadow darkening/placement is separate and is not implemented here.
 */
export function nativeWadingGeometry(input: {
  height: number; artScaleY: number; wading: boolean; waterWalking: boolean
  flat?: boolean; blendMode?: string; alpha?: number
}): NativeWadingGeometry {
  if (!Number.isFinite(input.height) || input.height <= 0 || !Number.isFinite(input.artScaleY) ||
      typeof input.wading !== 'boolean' || typeof input.waterWalking !== 'boolean') throw new Error('Invalid Wading artwork geometry')
  const baseline = { offsetY: 0, waterline: 1, alpha: 1 }
  if (!input.wading || input.waterWalking) return Object.freeze({ supported: true, ...baseline })
  const reason = input.flat ? 'flat' : input.blendMode !== undefined && input.blendMode !== 'normal' ? 'blend-mode' :
    input.alpha !== undefined && input.alpha !== 1 ? 'constant-alpha' : input.artScaleY <= 0 ? 'vertical-scale' : null
  if (reason) return Object.freeze({ supported: false, reason, ...baseline })
  const height = input.height * input.artScaleY
  // The original does not clamp its negative upper rectangle. Do not invent a
  // short-frame approximation for the admitted ordinary critter profile.
  if (!Number.isFinite(height) || height < NATIVE_WADING_DEPTH) return Object.freeze({ supported: false, reason: 'short-frame', ...baseline })
  return Object.freeze({ supported: true, offsetY: NATIVE_WADING_DEPTH, waterline: 1 - NATIVE_WADING_DEPTH / height, alpha: NATIVE_WADING_ALPHA / 255 })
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
uniform float uWaterline;
uniform float uLowerAlpha;
void main() {
  vec4 artwork = texture(uTexture, vTextureCoord);
  // Filter input is premultiplied. Attenuate RGB and alpha together, retaining
  // palette, tint and transparent source pixels without touching the atlas.
  finalColor = artwork * (vArtCoord.y >= uWaterline ? uLowerAlpha : 1.0);
}`

/** One presentation-owned filter. It shares the immutable program, never the
 * per-sprite matrix/uniforms; destroying it must not destroy that program or
 * any shared ART texture. Only the WebGL renderer is currently supported. */
export class NativeWadingFilter extends PIXI.Filter {
  constructor(private readonly sprite: Sprite) {
    super({
      glProgram: PIXI.GlProgram.from({ vertex, fragment, name: 'arcanum-native-wading' }),
      resources: { wadingUniforms: {
        uArtMatrix: { value: new PIXI.Matrix(), type: 'mat3x3<f32>' },
        uWaterline: { value: 1, type: 'f32' },
        uLowerAlpha: { value: NATIVE_WADING_ALPHA / 255, type: 'f32' },
      } },
    })
  }

  setGeometry(geometry: NativeWadingGeometry): void {
    this.resources.wadingUniforms.uniforms.uWaterline = geometry.waterline
    this.resources.wadingUniforms.uniforms.uLowerAlpha = geometry.alpha
  }

  apply(manager: FilterSystem, input: Parameters<FilterSystem['applyFilter']>[1], output: Parameters<FilterSystem['applyFilter']>[2], clear: Parameters<FilterSystem['applyFilter']>[3]): void {
    // Pixi's inverse world mapping preserves the original frame/hotspot even
    // for trimmed atlas frames, horizontal mirrors and viewport transforms.
    manager.calculateSpriteMatrix(this.resources.wadingUniforms.uniforms.uArtMatrix, this.sprite)
    manager.applyFilter(this, input, output, clear)
  }
}
