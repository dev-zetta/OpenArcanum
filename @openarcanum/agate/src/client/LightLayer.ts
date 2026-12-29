import type {
  Container,
  Sprite as PixiSprite,
  RenderTexture,
  Renderer,
  FilterSystem,
  Texture,
  Filter as PixiFilter,
} from 'pixi.js'
import type { LightProjectionAmbient } from '../shared/render/LightProjection'
import { rendererProfile } from '../shared/profiler/runtime'
import type { Pixels } from './TexturePixels'
import { isRecord } from './SessionTypes'
export interface LightDefinition {
  location: unknown
  offset?: unknown
  flags?: number
  rgb?: unknown
  resource?: { name?: string }
}
type RGB = [number, number, number]
type Point = { x: number; y: number }
export type LightEnvironment = 'indoor' | 'outdoor'
interface SampledTarget {
  originalTint: number
  getWorldPoint(): unknown
  getEnvironment(): LightEnvironment
  previous: (Point & { revision: number; environment: LightEnvironment }) | null
}
interface FilteredEnvironment {
  getEnvironment(): LightEnvironment
  environment: LightEnvironment
}
interface AmbientBuffer {
  ambient: RGB
  scene: Container
  background: PixiSprite
  texture: RenderTexture
  compositionTexture: RenderTexture
  compositionSprite: PixiSprite
  copySprite: PixiSprite
  lightMapSprite: PixiSprite
  filter: LightMultiplyFilter
}
function environment(value: unknown): LightEnvironment {
  if (value !== 'indoor' && value !== 'outdoor') throw new Error('Lighting requires an indoor or outdoor ground tile')
  return value
}
function packedRGB(value: unknown): RGB {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > 0xffffff)
    throw new Error('Lighting ambient must be packed RGB24')
  return [value >>> 16, (value >>> 8) & 255, value & 255]
}
function packed(rgb: RGB): number {
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
}
import PIXI from './libs/PIXI'
import { sourcePixels, texturePixel } from './TexturePixels'
import type Light from './Light'
import { createLightHandle, retireLightHandle } from './Light'
import type { LightMaskDefinition, LightMaskSnapshot } from './Light'

interface PreparedMask {
  texture: Texture
  pixels: Pixels
  snapshot: LightMaskSnapshot
}
interface OwnedMask extends PreparedMask {
  sprite: PixiSprite
}

const vertex = `
in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vLightCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
uniform mat3 uLightMatrix;
void main() {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  gl_Position = vec4(
    position.x * 2.0 / uOutputTexture.x - 1.0,
    position.y * 2.0 * uOutputTexture.z / uOutputTexture.y - uOutputTexture.z,
    0.0, 1.0);
  vTextureCoord = aPosition * uOutputFrame.zw * uInputSize.zw;
  vLightCoord = (uLightMatrix * vec3(vTextureCoord, 1.0)).xy;
}`

const fragment = `
in vec2 vTextureCoord;
in vec2 vLightCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform sampler2D uLightMap;
void main() {
  vec4 artwork = texture(uTexture, vTextureCoord);
  vec3 illumination = texture(uLightMap, clamp(vLightCoord, 0.0, 1.0)).rgb;
  finalColor = vec4(artwork.rgb * illumination, artwork.a);
}`

const composeFragment = `
in vec2 vTextureCoord;
in vec2 vLightCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform sampler2D uLightMap;
uniform vec3 uLightColor;
uniform float uLightSign;
void main() {
  vec3 previous = texture(uTexture, vTextureCoord).rgb;
  vec3 source = texture(uLightMap, clamp(vLightCoord, 0.0, 1.0)).rgb;
  vec3 contribution = floor(source * uLightColor * 255.0 + 0.0001) / 255.0;
  finalColor = vec4(clamp(previous + uLightSign * contribution, 0.0, 1.0), 1.0);
}`

const wgslMultiply = `
struct GlobalFilterUniforms {
  uInputSize: vec4<f32>,
  uInputPixel: vec4<f32>,
  uInputClamp: vec4<f32>,
  uOutputFrame: vec4<f32>,
  uGlobalFrame: vec4<f32>,
  uOutputTexture: vec4<f32>,
};
struct LightUniforms {
  uLightMatrix: mat3x3<f32>,
};
@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> lightUniforms: LightUniforms;
@group(1) @binding(1) var uLightMap: texture_2d<f32>;
@group(1) @binding(2) var uLightSampler: sampler;
struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) vTextureCoord: vec2<f32>,
  @location(1) vLightCoord: vec2<f32>,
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
  let vLightCoord = (lightUniforms.uLightMatrix * vec3<f32>(vTextureCoord, 1.0)).xy;
  return VSOutput(clip, vTextureCoord, vLightCoord);
}
@fragment
fn mainFragment(
  @location(0) vTextureCoord: vec2<f32>,
  @location(1) vLightCoord: vec2<f32>
) -> @location(0) vec4<f32> {
  let artwork = textureSample(uTexture, uSampler, vTextureCoord);
  let illumination = textureSample(uLightMap, uLightSampler, clamp(vLightCoord, vec2<f32>(0.0), vec2<f32>(1.0))).rgb;
  return vec4<f32>(artwork.rgb * illumination, artwork.a);
}`

const wgslCompose = `
struct GlobalFilterUniforms {
  uInputSize: vec4<f32>,
  uInputPixel: vec4<f32>,
  uInputClamp: vec4<f32>,
  uOutputFrame: vec4<f32>,
  uGlobalFrame: vec4<f32>,
  uOutputTexture: vec4<f32>,
};
struct ComposeUniforms {
  uLightMatrix: mat3x3<f32>,
  uLightColor: vec3<f32>,
  uLightSign: f32,
};
@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> composeUniforms: ComposeUniforms;
@group(1) @binding(1) var uLightMap: texture_2d<f32>;
@group(1) @binding(2) var uLightSampler: sampler;
struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) vTextureCoord: vec2<f32>,
  @location(1) vLightCoord: vec2<f32>,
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
  let vLightCoord = (composeUniforms.uLightMatrix * vec3<f32>(vTextureCoord, 1.0)).xy;
  return VSOutput(clip, vTextureCoord, vLightCoord);
}
@fragment
fn mainFragment(
  @location(0) vTextureCoord: vec2<f32>,
  @location(1) vLightCoord: vec2<f32>
) -> @location(0) vec4<f32> {
  let previous = textureSample(uTexture, uSampler, vTextureCoord).rgb;
  let source = textureSample(uLightMap, uLightSampler, clamp(vLightCoord, vec2<f32>(0.0), vec2<f32>(1.0))).rgb;
  let contribution = floor(source * composeUniforms.uLightColor * 255.0 + 0.0001) / 255.0;
  return vec4<f32>(clamp(previous + composeUniforms.uLightSign * contribution, vec3<f32>(0.0), vec3<f32>(1.0)), 1.0);
}`

export function lightRGB(value: unknown): RGB {
  if (
    !Array.isArray(value) ||
    value.length !== 3 ||
    [0, 1, 2].some(index => !Number.isInteger(value[index]) || value[index] < 0 || value[index] > 255)
  ) {
    throw new Error('Lighting RGB must contain three original 0–255 color bytes')
  }
  return value.slice() as RGB
}

function point(value: unknown, name: string, fallback: Point | null = null): Point {
  if (value === undefined || value === null) {
    if (fallback) return fallback
    throw new Error(`Missing light ${name}`)
  }
  const x = Array.isArray(value) ? value[0] : isRecord(value) ? value.x : undefined
  const y = Array.isArray(value) ? value[1] : isRecord(value) ? value.y : undefined
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`Invalid light ${name}`)
  }
  return { x, y }
}

/**
 * Converted locations already reverse the original SEC x/y axes. Match the
 * current object ground origin, not the floor's hotspot correction. CE uses
 * this same point plus a common 20px camera-origin translation for all objects.
 * Offsets and hotspots are screen pixels, not additional world coordinates.
 */
export function lightWorldPosition(light: LightDefinition) {
  const location = point(light.location, 'location')
  const offset = point(light.offset, 'offset', { x: 0, y: 0 })
  return {
    x: 40 * (location.x - location.y) + offset.x,
    y: 20 * (location.x + location.y) + offset.y,
  }
}

function multiplyTint(tint: number, rgb: number[]) {
  return (
    (Math.round((((tint >> 16) & 255) * rgb[0]) / 255) << 16) |
    (Math.round((((tint >> 8) & 255) * rgb[1]) / 255) << 8) |
    Math.round(((tint & 255) * rgb[2]) / 255)
  )
}

class LightMultiplyFilter extends PIXI.Filter {
  declare lightMapSprite: PixiSprite
  private readonly lightMatrix = new PIXI.Matrix()
  private readonly lightUniforms: InstanceType<typeof PIXI.UniformGroup>

  constructor(sprite: PixiSprite) {
    const lightMatrix = new PIXI.Matrix()
    const lightUniforms = new PIXI.UniformGroup({
      uLightMatrix: { value: lightMatrix, type: 'mat3x3<f32>' },
    })
    super({
      gpuProgram: PIXI.GpuProgram.from({
        vertex: { source: wgslMultiply, entryPoint: 'mainVertex' },
        fragment: { source: wgslMultiply, entryPoint: 'mainFragment' },
        name: 'arcanum-light-map',
      }),
      glProgram: PIXI.GlProgram.from({ vertex, fragment, name: 'arcanum-light-map' }),
      resources: {
        lightUniforms,
        uLightMap: sprite.texture.source,
        uLightSampler: sprite.texture.source.style,
      },
    })
    this.lightMatrix = lightMatrix
    this.lightUniforms = lightUniforms
    this.lightMapSprite = sprite
  }

  apply(
    manager: FilterSystem,
    input: Parameters<FilterSystem['applyFilter']>[1],
    output: Parameters<FilterSystem['applyFilter']>[2],
    clear: Parameters<FilterSystem['applyFilter']>[3],
  ) {
    // Use Pixi's filter-space mapping, also used by its DisplacementFilter.
    // This handles cropped target bounds and other filters without assuming
    // the filter input texture fills the entire screen.
    manager.calculateSpriteMatrix(this.lightMatrix, this.lightMapSprite)
    const uniformBatch = (
      manager.renderer as { renderPipes?: { uniformBatch?: { getUboResource(group: unknown): unknown } } }
    ).renderPipes?.uniformBatch
    this.resources.lightUniforms = uniformBatch ? uniformBatch.getUboResource(this.lightUniforms) : this.lightUniforms
    this.resources.uLightMap = this.lightMapSprite.texture.source
    this.resources.uLightSampler = this.lightMapSprite.texture.source.style
    manager.applyFilter(this, input, output, clear)
  }
}

class LightComposeFilter extends PIXI.Filter {
  private readonly lightMatrix: InstanceType<typeof PIXI.Matrix>
  private readonly composeUniforms: InstanceType<typeof PIXI.UniformGroup>

  constructor(private readonly mask: PixiSprite) {
    const lightMatrix = new PIXI.Matrix()
    const composeUniforms = new PIXI.UniformGroup({
      uLightMatrix: { value: lightMatrix, type: 'mat3x3<f32>' },
      uLightColor: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
      uLightSign: { value: 1, type: 'f32' },
    })
    super({
      gpuProgram: PIXI.GpuProgram.from({
        vertex: { source: wgslCompose, entryPoint: 'mainVertex' },
        fragment: { source: wgslCompose, entryPoint: 'mainFragment' },
        name: 'arcanum-ordered-point-light',
      }),
      glProgram: PIXI.GlProgram.from({ vertex, fragment: composeFragment, name: 'arcanum-ordered-point-light' }),
      resources: { composeUniforms, uLightMap: mask.texture.source, uLightSampler: mask.texture.source.style },
    })
    this.lightMatrix = lightMatrix
    this.composeUniforms = composeUniforms
  }
  contribution(tint: number, dark: boolean): void {
    this.composeUniforms.uniforms.uLightColor = new Float32Array([
      ((tint >>> 16) & 255) / 255,
      ((tint >>> 8) & 255) / 255,
      (tint & 255) / 255,
    ])
    this.composeUniforms.uniforms.uLightSign = dark ? -1 : 1
  }
  apply(
    manager: FilterSystem,
    input: Parameters<FilterSystem['applyFilter']>[1],
    output: Parameters<FilterSystem['applyFilter']>[2],
    clear: Parameters<FilterSystem['applyFilter']>[3],
  ) {
    manager.calculateSpriteMatrix(this.lightMatrix, this.mask)
    const uniformBatch = (
      manager.renderer as { renderPipes?: { uniformBatch?: { getUboResource(group: unknown): unknown } } }
    ).renderPipes?.uniformBatch
    this.resources.composeUniforms = uniformBatch
      ? uniformBatch.getUboResource(this.composeUniforms)
      : this.composeUniforms
    this.resources.uLightMap = this.mask.texture.source
    this.resources.uLightSampler = this.mask.texture.source.style
    manager.applyFilter(this, input, output, clear)
  }
}

/**
 * Lighting with an optional authoritative indoor/outdoor ambient pair. Source ART supplies
 * shape/falloff. Ordered direct-point composition clamps each bright add or
 * Dark subtraction; floor pixels apply that rule at modern full resolution.
 *
 * Call update() after viewport.update(dt), before rendering the scene. The
 * mask tree follows the viewport's complete global transform, while the
 * lightmap and filter sampling stay in screen coordinates. Attach this only
 * to map art; roofs with another ambient and UI belong outside the target.
 *
 * Register ordinary objects with addSampledTarget(): one original mask color
 * at the object's ground point tints its entire artwork, independent of height
 * and animation frame. Floors and the current wall approximation use addTarget().
 * DontLight and blend effects remain outside both kinds of target. No objects
 * move out of their shared depth order.
 *
 * This does not reproduce the native buffered40x20 light/dark grid, wall
 * vertex gradients or shadows. Authority resolves flags, ambient-following
 * colors and animation frames before creating/updating an owned mask. The old
 * SEC addLight API still admits only its original zero-flag profile.
 */
export default class LightLayer {
  private readonly ownedLights = new Map<Light, OwnedMask>()
  private clearing = false
  declare renderer: Renderer
  declare viewport: Pick<Container, 'getGlobalTransform'>
  declare target: Container | undefined
  declare targets: Set<Container>
  declare sampledTargets: Map<Container, SampledTarget>
  declare maskPixels: Map<PixiSprite, Pixels>
  declare revision: number
  declare skipped: { reason: string; flags: number | null; name: string | null }[]
  declare destroyed: boolean
  declare lightScene: InstanceType<typeof PIXI.Container>
  declare worldLights: InstanceType<typeof PIXI.Container>
  declare background: InstanceType<typeof PIXI.Sprite>
  declare texture: RenderTexture
  declare lightMapSprite: InstanceType<typeof PIXI.Sprite>
  declare filter: InstanceType<typeof LightMultiplyFilter>
  declare ambient: RGB
  private indoorBuffer?: AmbientBuffer
  private targetEnvironments = new Map<Container, FilteredEnvironment>()
  private ambientTargets = new Map<Container, number>()
  private compositionTexture: RenderTexture
  private maskTexture: RenderTexture
  private compositionSprite: PixiSprite
  private copySprite: PixiSprite
  private maskMapSprite: PixiSprite
  private maskDraw: InstanceType<typeof PIXI.Container>
  private maskDrawSprite: PixiSprite
  private composeFilter: LightComposeFilter
  private rttCacheState: {
    readonly width: number
    readonly height: number
    readonly revision: number
    readonly worldLightsVisible: boolean
    readonly lightCount: number
    readonly a: number
    readonly b: number
    readonly c: number
    readonly d: number
    readonly tx: number
    readonly ty: number
  } | null = null
  private rttLightSignature = new Float64Array(0)
  private rttRenderCount = 0
  private rttSkipCount = 0

  private static readonly LIGHT_SIGNATURE_STRIDE = 14

  private matchesCachedLightSignature(expectedCount: number): boolean {
    if (this.ownedLights.size !== expectedCount) return false
    const sig = this.rttLightSignature
    if (sig.length < expectedCount * LightLayer.LIGHT_SIGNATURE_STRIDE) return false
    let offset = 0
    for (const entry of this.ownedLights.values()) {
      const node = entry.sprite
      const active = entry.snapshot.enabled && !node.destroyed && node.visible ? 1 : 0
      const dark = entry.snapshot.dark ? -1 : 1
      const texUid = node.texture?.uid ?? -1
      if (
        sig[offset] !== active ||
        sig[offset + 1] !== dark ||
        sig[offset + 2] !== node.position.x ||
        sig[offset + 3] !== node.position.y ||
        sig[offset + 4] !== node.scale.x ||
        sig[offset + 5] !== node.scale.y ||
        sig[offset + 6] !== node.skew.x ||
        sig[offset + 7] !== node.skew.y ||
        sig[offset + 8] !== node.rotation ||
        sig[offset + 9] !== node.alpha ||
        sig[offset + 10] !== node.tint ||
        sig[offset + 11] !== node.anchor.x ||
        sig[offset + 12] !== node.anchor.y ||
        sig[offset + 13] !== texUid
      ) {
        return false
      }
      offset += LightLayer.LIGHT_SIGNATURE_STRIDE
    }
    return true
  }

  private captureLightSignature(): number {
    const count = this.ownedLights.size
    const needed = count * LightLayer.LIGHT_SIGNATURE_STRIDE
    if (this.rttLightSignature.length < needed) {
      this.rttLightSignature = new Float64Array(Math.max(needed, 16 * LightLayer.LIGHT_SIGNATURE_STRIDE))
    }
    const sig = this.rttLightSignature
    let offset = 0
    for (const entry of this.ownedLights.values()) {
      const node = entry.sprite
      sig[offset] = entry.snapshot.enabled && !node.destroyed && node.visible ? 1 : 0
      sig[offset + 1] = entry.snapshot.dark ? -1 : 1
      sig[offset + 2] = node.position.x
      sig[offset + 3] = node.position.y
      sig[offset + 4] = node.scale.x
      sig[offset + 5] = node.scale.y
      sig[offset + 6] = node.skew.x
      sig[offset + 7] = node.skew.y
      sig[offset + 8] = node.rotation
      sig[offset + 9] = node.alpha
      sig[offset + 10] = node.tint
      sig[offset + 11] = node.anchor.x
      sig[offset + 12] = node.anchor.y
      sig[offset + 13] = node.texture?.uid ?? -1
      offset += LightLayer.LIGHT_SIGNATURE_STRIDE
    }
    return count
  }

  constructor({
    renderer,
    viewport,
    target,
    ambient,
    indoorAmbient,
  }: {
    renderer: Renderer
    viewport: Pick<Container, 'getGlobalTransform'>
    target?: Container
    ambient: unknown
    indoorAmbient?: unknown
  }) {
    if (renderer.type !== PIXI.RendererType.WEBGL && renderer.type !== PIXI.RendererType.WEBGPU) {
      throw new Error('Static map lighting requires the WebGL or WebGPU renderer')
    }
    const initialAmbient = lightRGB(ambient),
      initialIndoor = indoorAmbient === undefined ? undefined : lightRGB(indoorAmbient)
    this.renderer = renderer
    this.viewport = viewport
    this.target = target
    this.targets = new Set()
    this.sampledTargets = new Map()
    this.maskPixels = new Map()
    this.revision = 0
    this.skipped = []
    this.destroyed = false
    this.lightScene = new PIXI.Container()
    this.worldLights = new PIXI.Container()
    this.background = new PIXI.Sprite(PIXI.Texture.WHITE)
    this.background.width = 1
    this.background.height = 1
    this.lightScene.addChild(this.background, this.worldLights)
    this.texture = PIXI.RenderTexture.create({ width: 1, height: 1, resolution: 1 })
    this.compositionTexture = PIXI.RenderTexture.create({ width: 1, height: 1, resolution: 1 })
    this.maskTexture = PIXI.RenderTexture.create({ width: 1, height: 1, resolution: 1 })
    this.compositionSprite = new PIXI.Sprite(this.texture)
    this.copySprite = new PIXI.Sprite(this.texture)
    this.maskMapSprite = new PIXI.Sprite(this.maskTexture)
    this.composeFilter = new LightComposeFilter(this.maskMapSprite)
    this.compositionSprite.filters = [this.composeFilter]
    this.maskDraw = new PIXI.Container()
    this.maskDrawSprite = new PIXI.Sprite(PIXI.Texture.EMPTY)
    this.maskDrawSprite.eventMode = 'none'
    this.maskDraw.addChild(this.maskDrawSprite)
    // This detached sprite is a screen-space texture reference for the filter,
    // not a luminous overlay that would change transparent map pixels.
    this.lightMapSprite = new PIXI.Sprite(this.texture)
    this.filter = new LightMultiplyFilter(this.lightMapSprite)
    if (initialIndoor) this.indoorBuffer = this.createAmbientBuffer(initialIndoor)
    if (target) this.addTarget(target)
    this.setAmbient(initialAmbient)
  }

  /**
   * Share one lightmap/filter between floor groups and ordinary object sprites
   * without moving objects out of their original depth-sorted container. A
   * registered target must not contain another registered target, or pixels
   * would be multiplied twice. The caller selects the original lighting flags.
   */
  private createAmbientBuffer(ambient: RGB): AmbientBuffer {
    const scene = new PIXI.Container(),
      background = new PIXI.Sprite(PIXI.Texture.WHITE)
    background.width = background.height = 1
    background.tint = packed(ambient)
    scene.addChild(background)
    const texture = PIXI.RenderTexture.create({ width: 1, height: 1, resolution: 1 })
    const compositionTexture = PIXI.RenderTexture.create({ width: 1, height: 1, resolution: 1 })
    const compositionSprite = new PIXI.Sprite(texture),
      copySprite = new PIXI.Sprite(texture),
      lightMapSprite = new PIXI.Sprite(texture)
    compositionSprite.filters = [this.composeFilter]
    return {
      ambient,
      scene,
      background,
      texture,
      compositionTexture,
      compositionSprite,
      copySprite,
      lightMapSprite,
      filter: new LightMultiplyFilter(lightMapSprite),
    }
  }

  get dualAmbient(): boolean {
    return !!this.indoorBuffer
  }
  get indoorTexture(): RenderTexture | undefined {
    return this.indoorBuffer?.texture
  }
  get ambientPair(): LightProjectionAmbient | null {
    return this.indoorBuffer
      ? Object.freeze({ indoor: packed(this.indoorBuffer.ambient), outdoor: packed(this.ambient) })
      : null
  }
  /** Both ambient buffers, roof tint and later object samples change in one
   * synchronous projection publication, never an independent client clock. */
  setAmbientPair(pair: LightProjectionAmbient): void {
    const indoor = packedRGB(pair.indoor),
      outdoor = packedRGB(pair.outdoor)
    if (this.destroyed || !this.indoorBuffer) throw new Error('Dual ambient lighting context required')
    this.ambient = outdoor
    this.indoorBuffer.ambient = indoor
    this.background.tint = packed(outdoor)
    this.indoorBuffer.background.tint = packed(indoor)
    for (const [target, originalTint] of this.ambientTargets) {
      if (target.destroyed) this.ambientTargets.delete(target)
      else target.tint = multiplyTint(originalTint, outdoor)
    }
    this.revision++
  }

  addOutdoorAmbientTarget(target: Container): void {
    if (this.destroyed || !this.indoorBuffer || !target || target.destroyed)
      throw new Error('Live dual ambient target required')
    if (!this.ambientTargets.has(target)) this.ambientTargets.set(target, target.tint)
    target.tint = multiplyTint(this.ambientTargets.get(target)!, this.ambient)
  }

  private filterFor(value: LightEnvironment): LightMultiplyFilter {
    if (value === 'outdoor') return this.filter
    if (!this.indoorBuffer) throw new Error('Indoor light buffer unavailable')
    return this.indoorBuffer.filter
  }

  addTarget(target: Container, selected: LightEnvironment | (() => LightEnvironment) = 'outdoor') {
    if (this.destroyed) throw new Error('Cannot register a target on a destroyed LightLayer')
    if (!target || target.destroyed) throw new Error('Cannot light a missing or destroyed target')
    if (this.sampledTargets?.has(target)) throw new Error('A sampled object cannot also receive the floor light filter')
    const getEnvironment = typeof selected === 'function' ? selected : () => environment(selected)
    const choice = environment(getEnvironment())
    if (this.destroyed || target.destroyed) throw new Error('Light target registration was retired')
    const filter = this.filterFor(choice)
    const entries = (this.targetEnvironments ??= new Map())
    if (!this.targets.has(target) || entries.get(target)?.environment !== choice) {
      target.filters = [
        ...((target.filters as PixiFilter[] | null) || []).filter(
          entry => entry !== this.filter && entry !== this.indoorBuffer?.filter,
        ),
        filter,
      ]
      this.targets.add(target)
    }
    entries.set(target, { getEnvironment, environment: choice })
    return target
  }

  addSampledTarget(
    target: Container,
    getWorldPoint: () => unknown,
    selected: LightEnvironment | (() => LightEnvironment) = 'outdoor',
  ) {
    if (this.destroyed) throw new Error('Cannot register a target on a destroyed LightLayer')
    if (!target || target.destroyed) throw new Error('Cannot light a missing or destroyed target')
    if (typeof getWorldPoint !== 'function') throw new Error('Object lighting requires a ground point callback')
    if (this.targets.has(target)) throw new Error('A filtered target cannot also receive sampled object lighting')
    const getEnvironment = typeof selected === 'function' ? selected : () => environment(selected)
    this.filterFor(environment(getEnvironment()))
    if (this.destroyed || target.destroyed) throw new Error('Sampled light registration was retired')
    const existing = this.sampledTargets.get(target)
    this.sampledTargets.set(target, {
      originalTint: existing ? existing.originalTint : target.tint,
      getWorldPoint,
      getEnvironment,
      previous: null,
    })
    return target
  }

  sampleColor(worldPoint: unknown, selected: LightEnvironment = 'outdoor') {
    const position = point(worldPoint, 'sample position'),
      choice = environment(selected)
    const ambient = choice === 'indoor' ? this.indoorBuffer?.ambient : this.ambient
    if (!ambient) throw new Error('Indoor light buffer unavailable')
    let r = ambient[0]!
    let g = ambient[1]!
    let b = ambient[2]!

    const applySpriteLight = (sprite: PixiSprite, dark: boolean) => {
      const pixels = this.maskPixels.get(sprite)
      if (!pixels || sprite.destroyed || sprite.visible === false) return
      const orig = sprite.texture.orig
      const localX = position.x - sprite.x + sprite.anchor.x * orig.width
      if (localX < 0 || localX >= orig.width) return
      const localY = position.y - sprite.y + sprite.anchor.y * orig.height
      if (localY < 0 || localY >= orig.height) return
      const pixel = texturePixel(sprite.texture, pixels, localX, localY)
      if (!pixel || !pixel[3]) return
      const alpha = pixel[3]
      const tint = sprite.tint
      const c0 = Math.floor((pixel[0]! * alpha * ((tint >> 16) & 255)) / 65025)
      const c1 = Math.floor((pixel[1]! * alpha * ((tint >> 8) & 255)) / 65025)
      const c2 = Math.floor((pixel[2]! * alpha * (tint & 255)) / 65025)
      if (dark) {
        r = Math.max(0, r - c0)
        g = Math.max(0, g - c1)
        b = Math.max(0, b - c2)
      } else {
        r = Math.min(255, r + c0)
        g = Math.min(255, g + c1)
        b = Math.min(255, b + c2)
      }
    }

    if (this.ownedLights) {
      for (const entry of this.ownedLights.values()) {
        applySpriteLight(entry.sprite, entry.snapshot.dark)
      }
    } else {
      for (const sprite of this.maskPixels.keys()) {
        applySpriteLight(sprite, false)
      }
    }
    return [Math.min(255, r), Math.min(255, g), Math.min(255, b)]
  }

  updateSampledTargets() {
    for (const [target, entry] of this.targetEnvironments ?? []) {
      if (target.destroyed) {
        this.targets.delete(target)
        this.targetEnvironments.delete(target)
        continue
      }
      if (target.visible === false) continue
      const choice = environment(entry.getEnvironment())
      if (this.destroyed || this.targetEnvironments.get(target) !== entry) return
      if (choice !== entry.environment) {
        const filter = this.filterFor(choice)
        target.filters = [
          ...((target.filters as PixiFilter[] | null) || []).filter(
            value => value !== this.filter && value !== this.indoorBuffer?.filter,
          ),
          filter,
        ]
        entry.environment = choice
      }
    }
    for (const [target, entry] of this.sampledTargets) {
      if (target.destroyed) {
        this.sampledTargets.delete(target)
        continue
      }
      // Frustum-culled off-screen objects retain their stale revision and refresh immediately on first visible frame.
      if (target.visible === false) continue
      const position = point(entry.getWorldPoint(), 'sample position')
      if (this.destroyed || this.sampledTargets.get(target) !== entry) return
      const choice = environment(entry.getEnvironment())
      if (this.destroyed || this.sampledTargets.get(target) !== entry) return
      const previous = entry.previous
      if (
        !previous ||
        previous.x !== position.x ||
        previous.y !== position.y ||
        previous.environment !== choice ||
        previous.revision !== this.revision
      ) {
        target.tint = multiplyTint(entry.originalTint, this.sampleColor(position, choice))
        if (previous) {
          previous.x = position.x
          previous.y = position.y
          previous.environment = choice
          previous.revision = this.revision
        } else {
          entry.previous = { x: position.x, y: position.y, environment: choice, revision: this.revision }
        }
      }
    }
  }

  setAmbient(ambient: unknown) {
    this.ambient = lightRGB(ambient)
    this.background.tint = packed(this.ambient)
    this.revision++
  }

  skip(light: LightDefinition, reason: string) {
    this.skipped.push({
      reason,
      flags: Number.isInteger(light.flags) ? light.flags! : null,
      name: (light.resource && light.resource.name) || null,
    })
    return null
  }

  addLight(light: LightDefinition, texture: Texture | null | undefined, center?: unknown) {
    if (this.destroyed) throw new Error('Cannot add a light to a destroyed LightLayer')
    const flags = light.flags === undefined ? 0 : light.flags
    if (!Number.isInteger(flags) || flags !== 0) {
      return this.skip(light, 'Unsupported static light flags')
    }
    if (!texture || !texture.orig || texture === PIXI.Texture.EMPTY) {
      return this.skip(light, 'Missing original light mask texture')
    }
    if (!Array.isArray(light.rgb)) {
      return this.skip(light, 'Missing recovered original RGB bytes')
    }
    if (!center && !texture.defaultAnchor) {
      return this.skip(light, 'Missing original light mask hotspot')
    }
    const handle = this.createLight({ location: light.location, offset: light.offset, rgb: light.rgb }, texture, center)
    return this.ownedLights.get(handle)!.sprite
  }

  private prepareMask(value: LightMaskDefinition, texture: Texture, center?: unknown): PreparedMask {
    if (
      !texture ||
      texture === PIXI.Texture.EMPTY ||
      texture.destroyed ||
      texture.source.destroyed ||
      ![texture.orig.width, texture.orig.height].every(size => Number.isFinite(size) && size > 0) ||
      texture.rotate
    ) {
      throw new Error('Dynamic light requires an unrotated decoded mask texture')
    }
    if (value.enabled !== undefined && typeof value.enabled !== 'boolean')
      throw new Error('Invalid dynamic light enabled state')
    if (value.dark !== undefined && typeof value.dark !== 'boolean') throw new Error('Invalid dynamic light Dark state')
    const rgb = lightRGB(value.rgb),
      position = lightWorldPosition(value)
    if (![position.x, position.y].every(Number.isFinite)) throw new Error('Invalid projected light position')
    if (center === undefined && !texture.defaultAnchor) throw new Error('Missing original light mask hotspot')
    const hotspot =
      center === undefined
        ? { x: texture.defaultAnchor!.x * texture.orig.width, y: texture.defaultAnchor!.y * texture.orig.height }
        : point(center, 'hotspot')
    if (![hotspot.x, hotspot.y].every(Number.isFinite)) throw new Error('Invalid light hotspot')
    // Decode before changing a live node: failed replacement preserves its
    // previous pixels and stationary-object sample revision.
    const pixels = sourcePixels(texture.source)
    const frame = texture.frame,
      trim = texture.trim
    if (
      ![frame.x, frame.y, frame.width, frame.height, texture.orig.width, texture.orig.height].every(
        Number.isSafeInteger,
      ) ||
      frame.x < 0 ||
      frame.y < 0 ||
      frame.width <= 0 ||
      frame.height <= 0 ||
      frame.x + frame.width > pixels.width ||
      frame.y + frame.height > pixels.height ||
      (trim &&
        (![trim.x, trim.y, trim.width, trim.height].every(Number.isSafeInteger) ||
          trim.x < 0 ||
          trim.y < 0 ||
          trim.width !== frame.width ||
          trim.height !== frame.height ||
          trim.x + trim.width > texture.orig.width ||
          trim.y + trim.height > texture.orig.height))
    ) {
      throw new Error('Invalid dynamic light atlas frame')
    }
    return {
      texture,
      pixels,
      snapshot: Object.freeze({
        position: Object.freeze(position),
        hotspot: Object.freeze(hotspot),
        rgb: Object.freeze(rgb),
        enabled: value.enabled ?? true,
        dark: value.dark ?? false,
        frame: Object.freeze({
          x: texture.frame.x,
          y: texture.frame.y,
          width: texture.frame.width,
          height: texture.frame.height,
        }),
        original: Object.freeze({ width: texture.orig.width, height: texture.orig.height }),
      }),
    }
  }

  private applyMask(sprite: PixiSprite, prepared: PreparedMask): void {
    const { snapshot: state, texture } = prepared
    sprite.texture = texture
    sprite.anchor.set(state.hotspot.x / texture.orig.width, state.hotspot.y / texture.orig.height)
    sprite.position.set(state.position.x, state.position.y)
    sprite.tint = (state.rgb[0]! << 16) | (state.rgb[1]! << 8) | state.rgb[2]!
    sprite.visible = state.enabled
    sprite.blendMode = 'add'
    sprite.eventMode = 'none'
  }

  /** Owned GPU resources consume resolved color/visibility. Native flag policy
   * remains in the authoritative state rather than depending on render FPS. */
  createLight(value: LightMaskDefinition, texture: Texture, center?: unknown): Light {
    if (this.destroyed) throw new Error('Cannot create a light on a destroyed LightLayer')
    if (this.clearing) throw new Error('Cannot create a light while LightLayer is clearing')
    const prepared = this.prepareMask(value, texture, center),
      sprite = new PIXI.Sprite(texture)
    let handle: Light | null = null
    try {
      this.applyMask(sprite, prepared)
      handle = createLightHandle({
        update: (next, nextTexture, hotspot) => this.updateLight(handle!, next, nextTexture, hotspot),
        snapshot: () => this.currentLight(handle!).snapshot,
        remove: () => this.removeLight(handle!),
      })
      const entry = { ...prepared, sprite }
      this.ownedLights.set(handle, entry)
      this.worldLights.addChild(sprite)
      // Pixi emits childAdded synchronously. A callback may retire the map or
      // clear the layer; it must not be followed by re-publishing that mask.
      if (
        this.destroyed ||
        this.clearing ||
        this.ownedLights.get(handle) !== entry ||
        sprite.destroyed ||
        sprite.parent !== this.worldLights
      ) {
        throw new Error('Light creation was superseded')
      }
      if (prepared.snapshot.enabled) this.maskPixels.set(sprite, prepared.pixels)
      this.revision++
      return handle
    } catch (error) {
      const superseded =
        handle !== null && (this.destroyed || this.ownedLights.get(handle) === undefined || sprite.destroyed)
      if (handle) {
        this.ownedLights.delete(handle)
        retireLightHandle(handle)
      }
      this.maskPixels.delete(sprite)
      if (!sprite.destroyed) sprite.destroy()
      if (superseded) throw new Error('Light creation was superseded', { cause: error })
      throw error
    }
  }

  private currentLight(handle: Light): OwnedMask {
    const entry = this.ownedLights.get(handle)
    if (!entry || this.destroyed || this.clearing || entry.sprite.destroyed)
      throw new Error('Foreign or retired light resource')
    return entry
  }

  updateLight(handle: Light, value: LightMaskDefinition, texture?: Texture, center?: unknown): void {
    const before = this.currentLight(handle)
    const prepared = this.prepareMask(
      value,
      texture ?? before.texture,
      center === undefined && texture === undefined ? before.snapshot.hotspot : center,
    )
    try {
      this.applyMask(before.sprite, prepared)
    } catch (error) {
      if (this.destroyed || this.ownedLights.get(handle) !== before || before.sprite.destroyed) {
        throw new Error('Light update was superseded', { cause: error })
      }
      this.applyMask(before.sprite, before)
      throw error
    }
    // Texture/view updates may invoke renderer observers synchronously too.
    // In particular, never resurrect a node removed by such an observer.
    if (
      this.destroyed ||
      this.clearing ||
      this.ownedLights.get(handle) !== before ||
      before.sprite.destroyed ||
      before.sprite.parent !== this.worldLights
    ) {
      throw new Error('Light update was superseded')
    }
    this.ownedLights.set(handle, { ...prepared, sprite: before.sprite })
    if (prepared.snapshot.enabled) this.maskPixels.set(before.sprite, prepared.pixels)
    else this.maskPixels.delete(before.sprite)
    this.revision++
  }

  removeLight(handle: Light): void {
    const entry = this.ownedLights.get(handle)
    if (!entry) throw new Error('Foreign or retired light resource')
    this.ownedLights.delete(handle)
    retireLightHandle(handle)
    this.maskPixels.delete(entry.sprite)
    this.revision++
    // Default Sprite destruction preserves the shared source texture.
    entry.sprite.destroy()
  }

  /** Exact owned union, in authority/source emitter order. Partial ordering
   * would silently mix source SEC lights with an unrelated projected roster. */
  setLightOrder(input: readonly Light[]): void {
    if (this.destroyed || this.clearing) throw new Error('Cannot order retired light resources')
    if (!Array.isArray(input) || input.length !== this.ownedLights.size || new Set(input).size !== input.length)
      throw new Error('Exact owned light order required')
    const rows = input.map(handle => [handle, this.currentLight(handle)] as const)
    if (this.worldLights.children.length !== rows.length) throw new Error('Unowned light node in renderer order')
    for (let index = 0; index < rows.length; index++) this.worldLights.setChildIndex(rows[index]![1].sprite, index)
    for (const [handle, entry] of rows)
      if (this.currentLight(handle) !== entry || entry.sprite.parent !== this.worldLights)
        throw new Error('Light order was superseded')
    this.ownedLights.clear()
    for (const [handle, entry] of rows) this.ownedLights.set(handle, entry)
    this.revision++
  }

  update() {
    if (this.destroyed) return
    const span = rendererProfile.begin('renderer', 'LightLayer update')
    try {
      this.updateSampledTargets()
      if (this.destroyed) return
      const width = Math.max(1, Math.ceil(this.renderer.screen.width))
      const height = Math.max(1, Math.ceil(this.renderer.screen.height))
      const transform = this.viewport.getGlobalTransform()
      const cached = this.rttCacheState
      if (
        cached !== null &&
        cached.width === width &&
        cached.height === height &&
        cached.revision === this.revision &&
        cached.worldLightsVisible === this.worldLights.visible &&
        cached.a === transform.a &&
        cached.b === transform.b &&
        cached.c === transform.c &&
        cached.d === transform.d &&
        cached.tx === transform.tx &&
        cached.ty === transform.ty &&
        this.maskTexture.width === width &&
        this.maskTexture.height === height &&
        this.texture.width === width &&
        this.texture.height === height &&
        this.compositionTexture.width === width &&
        this.compositionTexture.height === height &&
        (!this.indoorBuffer ||
          (this.indoorBuffer.texture.width === width &&
            this.indoorBuffer.texture.height === height &&
            this.indoorBuffer.compositionTexture.width === width &&
            this.indoorBuffer.compositionTexture.height === height)) &&
        this.matchesCachedLightSignature(cached.lightCount)
      ) {
        this.rttSkipCount++
        return
      }
      const buffers: AmbientBuffer[] = [
        {
          ambient: this.ambient,
          scene: this.lightScene,
          background: this.background,
          texture: this.texture,
          compositionTexture: this.compositionTexture,
          compositionSprite: this.compositionSprite,
          copySprite: this.copySprite,
          lightMapSprite: this.lightMapSprite,
          filter: this.filter,
        },
        ...(this.indoorBuffer ? [this.indoorBuffer] : []),
      ]
      if (this.maskTexture.width !== width || this.maskTexture.height !== height) this.maskTexture.resize(width, height)
      for (const buffer of buffers)
        if (buffer.texture.width !== width || buffer.texture.height !== height) {
          buffer.texture.resize(width, height)
          buffer.compositionTexture.resize(width, height)
          buffer.background.width = width
          buffer.background.height = height
        }
      this.worldLights.setFromMatrix(transform)
      this.maskDraw.setFromMatrix(transform)
      const visible = this.worldLights.visible
      this.worldLights.visible = false
      try {
        for (const buffer of buffers)
          this.renderer.render({ container: buffer.scene, target: buffer.texture, clear: true })
      } finally {
        this.worldLights.visible = visible
      }
      const previous = new Map(buffers.map(buffer => [buffer, buffer.texture]))
      // One ordered mask rasterization is shared by both ambient compositions.
      // The modern direct-point clamp remains distinct from native buffered light.
      for (const entry of this.ownedLights.values()) {
        const node = entry.sprite
        if (!entry.snapshot.enabled || node.destroyed || !node.visible) continue
        const draw = this.maskDrawSprite
        draw.texture = node.texture
        draw.anchor.copyFrom(node.anchor)
        draw.position.copyFrom(node.position)
        draw.scale.copyFrom(node.scale)
        draw.skew.copyFrom(node.skew)
        draw.rotation = node.rotation
        draw.alpha = node.alpha
        draw.tint = 0xffffff
        // Test the exact copied mask quad in the same viewport transform used by
        // its render target. A strictly separated quad contributes zero pixels;
        // tangencies and non-finite bounds retain the original render path.
        const bounds = draw.getBounds()
        if (
          [bounds.minX, bounds.minY, bounds.maxX, bounds.maxY].every(Number.isFinite) &&
          (bounds.maxX < 0 || bounds.maxY < 0 || bounds.minX > width || bounds.minY > height)
        )
          continue
        this.renderer.render({ container: this.maskDraw, target: this.maskTexture, clear: true })
        this.composeFilter.contribution(node.tint, entry.snapshot.dark)
        for (const buffer of buffers) {
          const before = previous.get(buffer)!,
            next = before === buffer.texture ? buffer.compositionTexture : buffer.texture
          buffer.compositionSprite.texture = before
          this.renderer.render({ container: buffer.compositionSprite, target: next, clear: true })
          previous.set(buffer, next)
        }
      }
      for (const buffer of buffers)
        if (previous.get(buffer) !== buffer.texture) {
          buffer.copySprite.texture = previous.get(buffer)!
          this.renderer.render({ container: buffer.copySprite, target: buffer.texture, clear: true })
        }
      const lightCount = this.captureLightSignature()
      this.rttCacheState = {
        width,
        height,
        revision: this.revision,
        worldLightsVisible: this.worldLights.visible,
        lightCount,
        a: transform.a,
        b: transform.b,
        c: transform.c,
        d: transform.d,
        tx: transform.tx,
        ty: transform.ty,
      }
      this.rttRenderCount++
    } finally {
      rendererProfile.end(span)
    }
  }

  get diagnostics() {
    return {
      rendered: this.worldLights.children.length,
      rttRendered: this.rttRenderCount,
      rttSkipped: this.rttSkipCount,
      targets: this.targets.size + this.sampledTargets.size,
      filteredTargets: this.targets.size,
      sampledTargets: this.sampledTargets.size,
      skipped: this.skipped.length,
      skippedReasons: this.skipped.slice(),
      ambient: this.ambient.slice(),
      ...(this.indoorBuffer ? { ambientPair: this.ambientPair } : {}),
      model: 'ordered-direct-point-derived-mask-multiply',
      approximation:
        'Modern full-resolution floor; native buffered40x20 combine, wall gradients and shadows are not implemented',
    }
  }

  clear() {
    if (this.clearing) return
    this.clearing = true
    const failures: unknown[] = []
    try {
      // Retire every facade before any Pixi destruction callback can run.
      for (const handle of this.ownedLights.keys()) retireLightHandle(handle)
      this.ownedLights.clear()
      this.maskPixels.clear()
      for (const sprite of this.worldLights.removeChildren()) {
        try {
          sprite.destroy()
        } catch (error) {
          failures.push(error)
        }
      }
      this.skipped.length = 0
      this.rttCacheState = null
      this.revision++
    } finally {
      this.clearing = false
    }
    if (failures.length) throw new AggregateError(failures, 'Light resource cleanup failed')
  }

  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    this.rttCacheState = null
    for (const target of this.targets) {
      if (!target.destroyed) {
        target.filters = ((target.filters as PixiFilter[] | null) || []).filter(
          filter => filter !== this.filter && filter !== this.indoorBuffer?.filter,
        )
      }
    }
    this.targets.clear()
    this.targetEnvironments?.clear()
    for (const [target, originalTint] of this.ambientTargets ?? []) if (!target.destroyed) target.tint = originalTint
    this.ambientTargets?.clear()
    for (const [target, { originalTint }] of this.sampledTargets) {
      if (!target.destroyed) target.tint = originalTint
    }
    this.sampledTargets.clear()
    const failures: unknown[] = []
    const indoor = this.indoorBuffer
    this.indoorBuffer = undefined
    for (const cleanup of [
      ...(indoor
        ? [
            () => indoor.filter.destroy(),
            () => indoor.lightMapSprite.destroy(),
            () => indoor.scene.destroy({ children: true }),
            () => indoor.compositionSprite.destroy(),
            () => indoor.copySprite.destroy(),
            () => indoor.texture.destroy(true),
            () => indoor.compositionTexture.destroy(true),
          ]
        : []),
      () => this.clear(),
      () => this.filter.destroy(),
      () => this.lightMapSprite.destroy(),
      () => this.lightScene.destroy({ children: true }),
      () => this.texture.destroy(true),
      () => this.compositionSprite?.destroy(),
      () => this.copySprite?.destroy(),
      () => this.maskMapSprite?.destroy(),
      () => this.maskDraw?.destroy({ children: true }),
      () => this.composeFilter?.destroy(),
      () => this.compositionTexture?.destroy(true),
      () => this.maskTexture?.destroy(true),
    ]) {
      try {
        cleanup()
      } catch (error) {
        failures.push(error)
      }
    }
    if (failures.length) throw new AggregateError(failures, 'LightLayer cleanup failed')
  }
}
