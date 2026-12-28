// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Hardware-Instanced WebGPU (WGSL) + WebGL2 (GLSL ES 3.0) Sector Ground Tile Renderer (Option B).
 *
 * Replaces 4,096 individual `Sprite` + `IsoSprite` scene-graph nodes and ~199 separate
 * `TextureSource` binds per 64x64 sector (36,864 sprites across a 3x3 active window) with:
 *  - `GroundTileAtlasManager`:
 *      1. Pre-baked `Gfx/GroundAtlas/BaseTiles.png` (`4096x1024`, all 1,161 stock base `Tile`s
 *         packed into `80x42` cells with 1-px transparent guard borders, loaded ONCE per session).
 *      2. Dynamic `4096x2048` `uOverflowAtlas` (`BufferImageSource`, 2,448 `80x42` cells with
 *         ref-counted LRU slot recycling) for multi-tile `Facade` frames and custom WorldEd mod tiles.
 *  - `SectorFloorMesh`:
 *      1 instanced `PIXI.Mesh` per 64x64 sector (`64 KiB` `Float32Array` instance buffer, built
 *      directly from the `OASC` `SectorFlatBufferView` when available), sharing ONE `PIXI.Shader`
 *      and WebGPU `@group(2)` bind group across all active sectors.
 *  - Inline Dual-Ambient (`outdoor` / `indoor`) screen-space `LightLayer` lightmap multiplication
 *    (eliminating `FloorLightRun` sub-containers and offscreen `LightMultiplyFilter` RTT passes)
 *    plus vertex-level `RoofLayer` interior tile hiding (zero fragment overdraw under opaque roofs)
 *    and 16-byte partial GPU buffer updates for live WorldEd Studio tile painting.
 */
import * as PIXI from 'pixi.js'
import type AssetLoader from '../../shared/assets/AssetLoader'
import type { SectorFlatBufferView } from '../../shared/cache/RuntimeFlatBufferCache'
import Sector, { type Tile } from '../../shared/map/Sector'
import { rendererProfile } from '../../shared/profiler/runtime'
import type { RenderedTile } from '../RenderTypes'

export const GROUND_CELL_W = 80
export const GROUND_CELL_H = 42
export const GROUND_CELL_PAD = 1
export const GROUND_FRAME_W = 78
export const GROUND_FRAME_H = 40
export const GROUND_SHEET_WIDTH = 4096
export const GROUND_SHEET_COLS = 51 // Math.floor(4096 / 80)

export const OVERFLOW_SHEET_HEIGHT = 2048
export const OVERFLOW_SHEET_ROWS = 48 // Math.floor(2048 / 42)
export const OVERFLOW_SLOT_CAPACITY = GROUND_SHEET_COLS * OVERFLOW_SHEET_ROWS // 2,448 slots
export const MAX_FACADE_SHEETS = 8
export const OVERFLOW_SHEET_ID = MAX_FACADE_SHEETS + 1 // 9 (0 = BaseTiles, 1..8 = FacadeTiles0..7, 9 = Overflow)
export const OVERFLOW_SHEET_BIT = OVERFLOW_SHEET_ID << 16 // 589,824

// Per-instance flag bits packed into `iTile.w`
export const TILE_FLAG_OUTDOOR = 1
export const TILE_FLAG_FLIPPED = 2
export const TILE_FLAG_HIDDEN_ROOF = 4
export const TILE_FLAG_ABSENT = 8

interface PrebakedFacadeSheetMeta {
  readonly file: string
  readonly sheetId: number
  readonly width: number
  readonly height: number
  readonly cellCount?: number
}

interface PrebakedBaseAtlasManifest {
  readonly format: string
  readonly version: number
  readonly width: number
  readonly height: number
  readonly cols: number
  readonly tileCount: number
  readonly entries: Readonly<Record<string, number>>
  readonly facadeSheets?: readonly PrebakedFacadeSheetMeta[]
  readonly facades?: Readonly<Record<string, readonly number[]>>
}

interface StageFrameRect {
  readonly frame?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  readonly spriteSourceSize?: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  readonly sourceSize?: { readonly w: number; readonly h: number }
  readonly trimmed?: boolean
}

interface StageJsonDoc {
  readonly frames?: Readonly<Record<string, StageFrameRect>>
}

interface OverflowSlotRecord {
  readonly slot: number
  key: string
  refCount: number
  lastUsedEpoch: number
  stale?: boolean
}

export interface LightMapPairSources {
  readonly mode: 0 | 1 | 2 // 0 = unlit, 1 = single outdoor/constant ambient, 2 = dual outdoor+indoor
  readonly screenWidth: number
  readonly screenHeight: number
  readonly outdoorSource: PIXI.TextureSource
  readonly indoorSource: PIXI.TextureSource
}

export interface InstancedGroundTelemetry {
  readonly baseAtlasLoaded: boolean
  readonly baseAtlasDimensions: readonly [number, number]
  readonly baseTileCount: number
  readonly prebakedFacadeCount: number
  readonly loadedFacadeSheets: number
  readonly totalFacadeSheets: number
  readonly overflowUsedSlots: number
  readonly overflowPinnedSlots: number
  readonly overflowCapacity: number
  readonly activeSectorMeshes: number
  readonly totalRenderedTiles: number
}

const GLSL_GROUND_VERTEX = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPosition;
layout(location = 1) in vec2 aUV;
layout(location = 2) in vec4 iTile;

out vec2 vLocalUV;
out vec2 vLightUV;
flat out ivec2 vCellOrigin;
flat out int vSheet;
flat out int vOutdoor;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uAtlasSizes;
uniform vec4 uLightParams;

void main() {
  int flags = int(floor(iTile.w + 0.5));
  if ((flags & 12) != 0) {
    gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
    vLocalUV = vec2(0.0);
    vLightUV = vec2(0.0);
    vCellOrigin = ivec2(0);
    vSheet = 0;
    vOutdoor = 1;
    return;
  }

  vec2 worldPos = iTile.xy + aPosition;
  vec2 screenPos = (uWorldTransformMatrix * uTransformMatrix * vec3(worldPos, 1.0)).xy;
  vec2 clipPos = (uProjectionMatrix * vec3(screenPos, 1.0)).xy;
  gl_Position = vec4(clipPos, 0.0, 1.0);

  int rawSlot = int(floor(iTile.z + 0.5));
  int sheetId = rawSlot >> 16;
  int slot = rawSlot & 65535;
  int col = slot % 51;
  int row = slot / 51;

  bool flipped = (flags & 2) != 0;
  float localX = flipped ? (1.0 - aUV.x) * 78.0 : aUV.x * 78.0;
  float localY = aUV.y * 40.0;

  vLocalUV = vec2(localX, localY);
  vCellOrigin = ivec2(col * 80 + 1, row * 42 + 1);
  vLightUV = screenPos * uLightParams.xy;
  vSheet = sheetId;
  vOutdoor = (flags & 1) != 0 ? 1 : 0;
}
`

const GLSL_GROUND_FRAGMENT = `#version 300 es
precision highp float;

in vec2 vLocalUV;
in vec2 vLightUV;
flat in ivec2 vCellOrigin;
flat in int vSheet;
flat in int vOutdoor;

out vec4 finalColor;

uniform vec4 uLightParams;
uniform vec4 uSunRelief;
uniform sampler2D uBaseAtlas;
uniform sampler2D uFacadeAtlas0;
uniform sampler2D uFacadeAtlas1;
uniform sampler2D uFacadeAtlas2;
uniform sampler2D uFacadeAtlas3;
uniform sampler2D uFacadeAtlas4;
uniform sampler2D uFacadeAtlas5;
uniform sampler2D uFacadeAtlas6;
uniform sampler2D uFacadeAtlas7;
uniform sampler2D uOverflowAtlas;
uniform sampler2D uOutdoorLightMap;
uniform sampler2D uIndoorLightMap;

vec4 fetchSheetTexel(int sheetId, ivec2 texel) {
  if (sheetId == 0) return texelFetch(uBaseAtlas, min(texel, textureSize(uBaseAtlas, 0) - ivec2(1)), 0);
  if (sheetId == 1) return texelFetch(uFacadeAtlas0, min(texel, textureSize(uFacadeAtlas0, 0) - ivec2(1)), 0);
  if (sheetId == 2) return texelFetch(uFacadeAtlas1, min(texel, textureSize(uFacadeAtlas1, 0) - ivec2(1)), 0);
  if (sheetId == 3) return texelFetch(uFacadeAtlas2, min(texel, textureSize(uFacadeAtlas2, 0) - ivec2(1)), 0);
  if (sheetId == 4) return texelFetch(uFacadeAtlas3, min(texel, textureSize(uFacadeAtlas3, 0) - ivec2(1)), 0);
  if (sheetId == 5) return texelFetch(uFacadeAtlas4, min(texel, textureSize(uFacadeAtlas4, 0) - ivec2(1)), 0);
  if (sheetId == 6) return texelFetch(uFacadeAtlas5, min(texel, textureSize(uFacadeAtlas5, 0) - ivec2(1)), 0);
  if (sheetId == 7) return texelFetch(uFacadeAtlas6, min(texel, textureSize(uFacadeAtlas6, 0) - ivec2(1)), 0);
  if (sheetId == 8) return texelFetch(uFacadeAtlas7, min(texel, textureSize(uFacadeAtlas7, 0) - ivec2(1)), 0);
  return texelFetch(uOverflowAtlas, min(texel, textureSize(uOverflowAtlas, 0) - ivec2(1)), 0);
}

void main() {
  ivec2 localTexel = ivec2(
    clamp(int(floor(vLocalUV.x)), 0, 77),
    clamp(int(floor(vLocalUV.y)), 0, 39)
  );
  vec4 artwork = fetchSheetTexel(vSheet, vCellOrigin + localTexel);
  if (artwork.a < 0.004) {
    discard;
  }

  vec3 illumination = vec3(1.0);
  if (uLightParams.z > 0.5) {
    vec2 luv = clamp(vLightUV, vec2(0.0), vec2(1.0));
    if (uLightParams.z > 1.5 && vOutdoor == 0) {
      illumination = textureLod(uIndoorLightMap, luv, 0.0).rgb;
    } else {
      illumination = textureLod(uOutdoorLightMap, luv, 0.0).rgb;
    }
  }

  // Procedural GPU Sobel normal-mapped ground relief (Enhanced mode only; 0 cost when uSunRelief.w == 0)
  float reliefFactor = 1.0;
  if (uSunRelief.w > 0.001) {
    ivec2 txL = vCellOrigin + ivec2(max(localTexel.x - 1, 0), localTexel.y);
    ivec2 txR = vCellOrigin + ivec2(min(localTexel.x + 1, 77), localTexel.y);
    ivec2 txU = vCellOrigin + ivec2(localTexel.x, max(localTexel.y - 1, 0));
    ivec2 txD = vCellOrigin + ivec2(localTexel.x, min(localTexel.y + 1, 39));
    vec3 lumaW = vec3(0.299, 0.587, 0.114);
    float hL = dot(fetchSheetTexel(vSheet, txL).rgb, lumaW);
    float hR = dot(fetchSheetTexel(vSheet, txR).rgb, lumaW);
    float hU = dot(fetchSheetTexel(vSheet, txU).rgb, lumaW);
    float hD = dot(fetchSheetTexel(vSheet, txD).rgb, lumaW);
    vec3 normal = normalize(vec3((hL - hR) * 2.2, (hU - hD) * 2.2, 0.65));
    vec3 sunDir = normalize(uSunRelief.xyz);
    float ndotl = clamp(dot(normal, sunDir), 0.25, 1.35);
    float spec = pow(max(0.0, dot(normal, normalize(sunDir + vec3(0.0, 0.0, 1.0)))), 14.0) * 0.14;
    reliefFactor = mix(1.0, ndotl + spec, uSunRelief.w);
  }

  // Output premultiplied RGBA matching PixiJS v8 State.for2d() normal blending
  finalColor = vec4(artwork.rgb * illumination * reliefFactor * artwork.a, artwork.a);
}
`

const WGSL_GROUND_SHADER = `
struct GlobalUniforms {
  uProjectionMatrix: mat3x3<f32>,
  uWorldTransformMatrix: mat3x3<f32>,
  uWorldColorAlpha: vec4<f32>,
  uResolution: vec2<f32>,
};

struct LocalUniforms {
  uTransformMatrix: mat3x3<f32>,
  uColor: vec4<f32>,
  uRound: f32,
};

struct FloorUniforms {
  uAtlasSizes: vec4<f32>,
  uLightParams: vec4<f32>,
  uSunRelief: vec4<f32>,
};

@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(1) @binding(0) var<uniform> localUniforms: LocalUniforms;
@group(2) @binding(0) var<uniform> floorUniforms: FloorUniforms;
@group(2) @binding(1) var uBaseAtlas: texture_2d<f32>;
@group(2) @binding(2) var uFacadeAtlas0: texture_2d<f32>;
@group(2) @binding(3) var uFacadeAtlas1: texture_2d<f32>;
@group(2) @binding(4) var uFacadeAtlas2: texture_2d<f32>;
@group(2) @binding(5) var uFacadeAtlas3: texture_2d<f32>;
@group(2) @binding(6) var uFacadeAtlas4: texture_2d<f32>;
@group(2) @binding(7) var uFacadeAtlas5: texture_2d<f32>;
@group(2) @binding(8) var uFacadeAtlas6: texture_2d<f32>;
@group(2) @binding(9) var uFacadeAtlas7: texture_2d<f32>;
@group(2) @binding(10) var uOverflowAtlas: texture_2d<f32>;
@group(2) @binding(11) var uOutdoorLightMap: texture_2d<f32>;
@group(2) @binding(12) var uOutdoorLightSampler: sampler;
@group(2) @binding(13) var uIndoorLightMap: texture_2d<f32>;
@group(2) @binding(14) var uIndoorLightSampler: sampler;

struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) vLocalUV: vec2<f32>,
  @location(1) vLightUV: vec2<f32>,
  @location(2) @interpolate(flat) vCellOrigin: vec2<i32>,
  @location(3) @interpolate(flat) vSheet: i32,
  @location(4) @interpolate(flat) vOutdoor: i32,
};

@vertex
fn mainVert(
  @location(0) aPosition: vec2<f32>,
  @location(1) aUV: vec2<f32>,
  @location(2) iTile: vec4<f32>
) -> VSOutput {
  let flags = i32(floor(iTile.w + 0.5));
  if ((flags & 12) != 0) {
    return VSOutput(vec4<f32>(0.0, 0.0, 0.0, 1.0), vec2<f32>(0.0), vec2<f32>(0.0), vec2<i32>(0), 0, 1);
  }

  let worldPos = iTile.xy + aPosition;
  let screenPos = (globalUniforms.uWorldTransformMatrix * localUniforms.uTransformMatrix * vec3<f32>(worldPos, 1.0)).xy;
  let clipPos = (globalUniforms.uProjectionMatrix * vec3<f32>(screenPos, 1.0)).xy;

  let rawSlot = i32(floor(iTile.z + 0.5));
  let sheetId = rawSlot >> 16;
  let slot = rawSlot & 65535;
  let col = slot % 51;
  let row = slot / 51;

  let flipped = (flags & 2) != 0;
  let localX = select(aUV.x * 78.0, (1.0 - aUV.x) * 78.0, flipped);
  let localY = aUV.y * 40.0;

  let cellOrigin = vec2<i32>(col * 80 + 1, row * 42 + 1);
  let lightUV = screenPos * floorUniforms.uLightParams.xy;
  let outdoor = select(0, 1, (flags & 1) != 0);

  return VSOutput(vec4<f32>(clipPos, 0.0, 1.0), vec2<f32>(localX, localY), lightUV, cellOrigin, sheetId, outdoor);
}

fn loadGroundSheetTexel(sheetId: i32, texel: vec2<i32>) -> vec4<f32> {
  switch (sheetId) {
    case 0: {
      let limit = vec2<i32>(textureDimensions(uBaseAtlas, 0)) - vec2<i32>(1);
      return textureLoad(uBaseAtlas, min(texel, limit), 0);
    }
    case 1: {
      let limit = vec2<i32>(textureDimensions(uFacadeAtlas0, 0)) - vec2<i32>(1);
      return textureLoad(uFacadeAtlas0, min(texel, limit), 0);
    }
    case 2: {
      let limit = vec2<i32>(textureDimensions(uFacadeAtlas1, 0)) - vec2<i32>(1);
      return textureLoad(uFacadeAtlas1, min(texel, limit), 0);
    }
    case 3: {
      let limit = vec2<i32>(textureDimensions(uFacadeAtlas2, 0)) - vec2<i32>(1);
      return textureLoad(uFacadeAtlas2, min(texel, limit), 0);
    }
    case 4: {
      let limit = vec2<i32>(textureDimensions(uFacadeAtlas3, 0)) - vec2<i32>(1);
      return textureLoad(uFacadeAtlas3, min(texel, limit), 0);
    }
    case 5: {
      let limit = vec2<i32>(textureDimensions(uFacadeAtlas4, 0)) - vec2<i32>(1);
      return textureLoad(uFacadeAtlas4, min(texel, limit), 0);
    }
    case 6: {
      let limit = vec2<i32>(textureDimensions(uFacadeAtlas5, 0)) - vec2<i32>(1);
      return textureLoad(uFacadeAtlas5, min(texel, limit), 0);
    }
    case 7: {
      let limit = vec2<i32>(textureDimensions(uFacadeAtlas6, 0)) - vec2<i32>(1);
      return textureLoad(uFacadeAtlas6, min(texel, limit), 0);
    }
    case 8: {
      let limit = vec2<i32>(textureDimensions(uFacadeAtlas7, 0)) - vec2<i32>(1);
      return textureLoad(uFacadeAtlas7, min(texel, limit), 0);
    }
    default: {
      let limit = vec2<i32>(textureDimensions(uOverflowAtlas, 0)) - vec2<i32>(1);
      return textureLoad(uOverflowAtlas, min(texel, limit), 0);
    }
  }
}

@fragment
fn mainFrag(
  @location(0) vLocalUV: vec2<f32>,
  @location(1) vLightUV: vec2<f32>,
  @location(2) @interpolate(flat) vCellOrigin: vec2<i32>,
  @location(3) @interpolate(flat) vSheet: i32,
  @location(4) @interpolate(flat) vOutdoor: i32
) -> @location(0) vec4<f32> {
  let localTexel = vec2<i32>(
    clamp(i32(floor(vLocalUV.x)), 0, 77),
    clamp(i32(floor(vLocalUV.y)), 0, 39)
  );
  let artwork = loadGroundSheetTexel(vSheet, vCellOrigin + localTexel);
  if (artwork.a < 0.004) {
    discard;
  }

  var illumination = vec3<f32>(1.0);
  if (floorUniforms.uLightParams.z > 0.5) {
    let luv = clamp(vLightUV, vec2<f32>(0.0), vec2<f32>(1.0));
    if (floorUniforms.uLightParams.z > 1.5 && vOutdoor == 0) {
      illumination = textureSampleLevel(uIndoorLightMap, uIndoorLightSampler, luv, 0.0).rgb;
    } else {
      illumination = textureSampleLevel(uOutdoorLightMap, uOutdoorLightSampler, luv, 0.0).rgb;
    }
  }

  // Procedural GPU Sobel normal-mapped ground relief (Enhanced mode only; 0 cost when uSunRelief.w == 0)
  var reliefFactor = 1.0;
  let reliefStrength = floorUniforms.uSunRelief.w;
  if (reliefStrength > 0.001) {
    let txL = vCellOrigin + vec2<i32>(max(localTexel.x - 1, 0), localTexel.y);
    let txR = vCellOrigin + vec2<i32>(min(localTexel.x + 1, 77), localTexel.y);
    let txU = vCellOrigin + vec2<i32>(localTexel.x, max(localTexel.y - 1, 0));
    let txD = vCellOrigin + vec2<i32>(localTexel.x, min(localTexel.y + 1, 39));
    let lumaW = vec3<f32>(0.299, 0.587, 0.114);
    let hL = dot(loadGroundSheetTexel(vSheet, txL).rgb, lumaW);
    let hR = dot(loadGroundSheetTexel(vSheet, txR).rgb, lumaW);
    let hU = dot(loadGroundSheetTexel(vSheet, txU).rgb, lumaW);
    let hD = dot(loadGroundSheetTexel(vSheet, txD).rgb, lumaW);
    let normal = normalize(vec3<f32>((hL - hR) * 2.2, (hU - hD) * 2.2, 0.65));
    let sunDir = normalize(floorUniforms.uSunRelief.xyz);
    let ndotl = clamp(dot(normal, sunDir), 0.25, 1.35);
    let halfVec = normalize(sunDir + vec3<f32>(0.0, 0.0, 1.0));
    let spec = pow(max(0.0, dot(normal, halfVec)), 14.0) * 0.14;
    reliefFactor = mix(1.0, ndotl + spec, reliefStrength);
  }

  return vec4<f32>(artwork.rgb * illumination * reliefFactor * artwork.a, artwork.a);
}
`

let sharedFloorPrograms: { glProgram: PIXI.GlProgram | null; gpuProgram: PIXI.GpuProgram } | null = null

function getSharedFloorPrograms(): { glProgram: PIXI.GlProgram | null; gpuProgram: PIXI.GpuProgram } {
  if (!sharedFloorPrograms) {
    let glProgram: PIXI.GlProgram | null = null
    try {
      glProgram = PIXI.GlProgram.from({
        vertex: GLSL_GROUND_VERTEX,
        fragment: GLSL_GROUND_FRAGMENT,
        name: 'arcanum-instanced-ground-floor-gl',
      })
    } catch {
      glProgram = null
    }
    const gpuLayout = PIXI.generateGpuLayoutGroups(PIXI.extractStructAndGroups(WGSL_GROUND_SHADER))
    if (gpuLayout[2]) {
      for (const entry of gpuLayout[2]) {
        if (entry.texture || entry.sampler) {
          entry.visibility = PIXI.ShaderStage.FRAGMENT
        }
      }
    }
    const gpuProgram = new PIXI.GpuProgram({
      vertex: { source: WGSL_GROUND_SHADER, entryPoint: 'mainVert' },
      fragment: { source: WGSL_GROUND_SHADER, entryPoint: 'mainFrag' },
      gpuLayout,
      name: 'arcanum-instanced-ground-floor-wgsl',
    })
    sharedFloorPrograms = { glProgram, gpuProgram }
  }
  return sharedFloorPrograms
}

function createWhite1x1Source(): PIXI.BufferImageSource {
  return new PIXI.BufferImageSource({
    resource: new Uint8Array([255, 255, 255, 255]),
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    scaleMode: 'nearest',
    alphaMode: 'no-premultiply-alpha',
    autoGenerateMipmaps: false,
  })
}

interface DecodedSheetCacheEntry {
  readonly stage: StageJsonDoc
  readonly bitmap: ImageBitmap | null
  readonly width: number
  readonly height: number
}

/**
 * Manages the pre-baked `BaseTiles.png` mega-atlas + dynamic `uOverflowAtlas` (`Facade` frames & custom mod tiles)
 * and the single shared `PIXI.Shader` bound across all `SectorFloorMesh` instances.
 */
export class GroundTileAtlasManager {
  private readonly assetLoader: AssetLoader
  private initPromise: Promise<void> | null = null
  private disposed = false

  private baseAtlasSource: PIXI.TextureSource
  private baseAtlasWidth = 1
  private baseAtlasHeight = 1
  private baseBitmap: ImageBitmap | null = null
  private readonly baseSlotByLowerPath = new Map<string, number>()
  private readonly facadeSlotsByLowerPath = new Map<string, readonly number[]>()
  private facadeSheetsMeta: readonly PrebakedFacadeSheetMeta[] = []
  private readonly facadeSheetSources: Array<PIXI.TextureSource | null> = new Array(MAX_FACADE_SHEETS).fill(null)
  private readonly facadeSheetBitmaps: Array<ImageBitmap | null> = new Array(MAX_FACADE_SHEETS).fill(null)
  private readonly facadeSheetPromises: Array<Promise<void> | null> = new Array(MAX_FACADE_SHEETS).fill(null)
  private readonly facadeSheetLoaded: boolean[] = new Array(MAX_FACADE_SHEETS).fill(false)
  private readonly facadeSheetGen = new Uint32Array(MAX_FACADE_SHEETS)
  private readonly modOverriddenPaths = new Set<string>()
  private modOverrideGen = 0

  private overflowPixels: Uint8Array | null = null
  private overflowSource: PIXI.BufferImageSource | null = null
  private readonly overflowSlotByKey = new Map<string, OverflowSlotRecord>()
  private readonly overflowSlots: Array<OverflowSlotRecord | null> = new Array(OVERFLOW_SLOT_CAPACITY).fill(null)
  private overflowUsedCount = 0
  private lruEpoch = 1

  private readonly decodedSheets = new Map<string, Promise<DecodedSheetCacheEntry | null>>()
  private scratchCanvas: OffscreenCanvas | HTMLCanvasElement | null = null
  private scratchCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null

  private readonly whiteFallbackSource: PIXI.BufferImageSource
  private readonly atlasSizesArray = new Float32Array([1, 1, GROUND_SHEET_WIDTH, OVERFLOW_SHEET_HEIGHT])
  private readonly lightParamsArray = new Float32Array([1 / 1280, 1 / 900, 0, 0])
  private readonly sunReliefArray = new Float32Array([0.35, -0.45, 0.82, 0])
  readonly floorUniforms: PIXI.UniformGroup
  readonly sharedShader: PIXI.Shader

  readonly sharedQuadPos: PIXI.Buffer
  readonly sharedQuadUv: PIXI.Buffer
  readonly sharedQuadIndices: PIXI.Buffer

  private readonly activeMeshes = new Set<SectorFloorMesh>()
  private readonly allMeshes = new Set<SectorFloorMesh>()

  constructor(assetLoader: AssetLoader) {
    this.assetLoader = assetLoader
    this.whiteFallbackSource = createWhite1x1Source()
    this.baseAtlasSource = createWhite1x1Source()

    this.floorUniforms = new PIXI.UniformGroup({
      uAtlasSizes: { value: this.atlasSizesArray, type: 'vec4<f32>' },
      uLightParams: { value: this.lightParamsArray, type: 'vec4<f32>' },
      uSunRelief: { value: this.sunReliefArray, type: 'vec4<f32>' },
    })

    const programs = getSharedFloorPrograms()
    this.sharedShader = new PIXI.Shader({
      ...(programs.glProgram ? { glProgram: programs.glProgram } : {}),
      gpuProgram: programs.gpuProgram,
      resources: {
        floorUniforms: this.floorUniforms,
        uBaseAtlas: this.baseAtlasSource,
        uFacadeAtlas0: this.whiteFallbackSource,
        uFacadeAtlas1: this.whiteFallbackSource,
        uFacadeAtlas2: this.whiteFallbackSource,
        uFacadeAtlas3: this.whiteFallbackSource,
        uFacadeAtlas4: this.whiteFallbackSource,
        uFacadeAtlas5: this.whiteFallbackSource,
        uFacadeAtlas6: this.whiteFallbackSource,
        uFacadeAtlas7: this.whiteFallbackSource,
        uOverflowAtlas: this.whiteFallbackSource,
        uOutdoorLightMap: this.whiteFallbackSource,
        uOutdoorLightSampler: this.whiteFallbackSource.style,
        uIndoorLightMap: this.whiteFallbackSource,
        uIndoorLightSampler: this.whiteFallbackSource.style,
      },
    })

    this.sharedQuadPos = new PIXI.Buffer({
      data: new Float32Array([0, 0, Sector.TileWidth, 0, Sector.TileWidth, GROUND_FRAME_H, 0, GROUND_FRAME_H]),
      usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.COPY_DST,
    })
    this.sharedQuadUv = new PIXI.Buffer({
      data: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.COPY_DST,
    })
    this.sharedQuadIndices = new PIXI.Buffer({
      data: new Uint32Array([0, 1, 2, 0, 2, 3]),
      usage: PIXI.BufferUsage.INDEX | PIXI.BufferUsage.COPY_DST,
    })
  }

  get isDisposed(): boolean {
    return this.disposed
  }

  trackMesh(mesh: SectorFloorMesh): void {
    this.allMeshes.add(mesh)
    this.activeMeshes.add(mesh)
  }

  untrackMesh(mesh: SectorFloorMesh): void {
    this.activeMeshes.delete(mesh)
    this.allMeshes.delete(mesh)
  }

  registerMesh(mesh: SectorFloorMesh): void {
    this.activeMeshes.add(mesh)
  }

  unregisterMesh(mesh: SectorFloorMesh): void {
    this.activeMeshes.delete(mesh)
  }

  getTelemetry(): InstancedGroundTelemetry {
    let totalRenderedTiles = 0
    for (const m of this.activeMeshes) totalRenderedTiles += m.renderedTileCount
    let overflowPinnedSlots = 0
    for (const rec of this.overflowSlots) {
      if (rec && rec.refCount > 0) overflowPinnedSlots++
    }
    let loadedFacadeSheets = 0
    for (const loaded of this.facadeSheetLoaded) {
      if (loaded) loadedFacadeSheets++
    }
    return {
      baseAtlasLoaded: this.baseSlotByLowerPath.size > 0,
      baseAtlasDimensions: [this.baseAtlasWidth, this.baseAtlasHeight],
      baseTileCount: this.baseSlotByLowerPath.size,
      prebakedFacadeCount: this.facadeSlotsByLowerPath.size,
      loadedFacadeSheets,
      totalFacadeSheets: this.facadeSheetsMeta.length,
      overflowUsedSlots: this.overflowUsedCount,
      overflowPinnedSlots,
      overflowCapacity: OVERFLOW_SLOT_CAPACITY,
      activeSectorMeshes: this.activeMeshes.size,
      totalRenderedTiles,
    }
  }

  /** Updates screen-space dual-ambient `LightLayer` bindings once per rendered frame for all active sector meshes. */
  syncLighting(pair: LightMapPairSources | null): void {
    if (this.disposed) return
    if (!pair || pair.mode === 0) {
      if (this.lightParamsArray[2] !== 0) {
        this.lightParamsArray[2] = 0
        this.floorUniforms.update()
      }
      if (this.sharedShader.resources.uOutdoorLightMap !== this.whiteFallbackSource) {
        this.sharedShader.resources.uOutdoorLightMap = this.whiteFallbackSource
        this.sharedShader.resources.uOutdoorLightSampler = this.whiteFallbackSource.style
      }
      if (this.sharedShader.resources.uIndoorLightMap !== this.whiteFallbackSource) {
        this.sharedShader.resources.uIndoorLightMap = this.whiteFallbackSource
        this.sharedShader.resources.uIndoorLightSampler = this.whiteFallbackSource.style
      }
      return
    }
    const invW = 1 / Math.max(1, pair.screenWidth)
    const invH = 1 / Math.max(1, pair.screenHeight)
    if (
      this.lightParamsArray[0] !== invW ||
      this.lightParamsArray[1] !== invH ||
      this.lightParamsArray[2] !== pair.mode
    ) {
      this.lightParamsArray[0] = invW
      this.lightParamsArray[1] = invH
      this.lightParamsArray[2] = pair.mode
      this.floorUniforms.update()
    }
    if (this.sharedShader.resources.uOutdoorLightMap !== pair.outdoorSource) {
      this.sharedShader.resources.uOutdoorLightMap = pair.outdoorSource
      this.sharedShader.resources.uOutdoorLightSampler = pair.outdoorSource.style
    }
    if (this.sharedShader.resources.uIndoorLightMap !== pair.indoorSource) {
      this.sharedShader.resources.uIndoorLightMap = pair.indoorSource
      this.sharedShader.resources.uIndoorLightSampler = pair.indoorSource.style
    }
  }

  /** Updates directional sun/moon relief vector and bump strength (`0` = Classic 1:1, `0.32..0.46` = Enhanced). */
  syncReliefLighting(sunDir: readonly [number, number, number], strength: number): void {
    if (this.disposed) return
    const clampedStrength = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0))
    if (
      Math.abs(this.sunReliefArray[0]! - sunDir[0]) < 0.002 &&
      Math.abs(this.sunReliefArray[1]! - sunDir[1]) < 0.002 &&
      Math.abs(this.sunReliefArray[2]! - sunDir[2]) < 0.002 &&
      Math.abs(this.sunReliefArray[3]! - clampedStrength) < 0.002
    ) {
      return
    }
    this.sunReliefArray[0] = sunDir[0]
    this.sunReliefArray[1] = sunDir[1]
    this.sunReliefArray[2] = sunDir[2]
    this.sunReliefArray[3] = clampedStrength
    this.floorUniforms.update()
  }

  /** Marks a specific `resourcePath` as customized by WorldEd / active mod overlays so it reloads into `uOverflowAtlas`. */
  invalidateModTileOverride(resourcePath: string): void {
    const lower = resourcePath.trim().replaceAll('\\', '/').toLowerCase()
    this.modOverriddenPaths.add(lower)
    this.modOverrideGen++
    for (const [k, pending] of [...this.decodedSheets.entries()]) {
      if (k.startsWith(`${lower}|`)) {
        this.decodedSheets.delete(k)
        void pending.then(entry => entry?.bitmap?.close())
      }
    }
    for (const [key, rec] of [...this.overflowSlotByKey.entries()]) {
      if (key.startsWith(`${lower}#`)) {
        this.overflowSlotByKey.delete(key)
        if (rec.refCount <= 0) {
          this.overflowSlots[rec.slot] = null
          this.overflowUsedCount = Math.max(0, this.overflowUsedCount - 1)
        } else {
          // Keep slot alive for existing pinned meshes until released; mark stale so releaseOverflowSlots frees it
          rec.stale = true
        }
      }
    }
  }

  async ensureInitialized(): Promise<void> {
    if (this.initPromise) return this.initPromise
    this.initPromise = this.loadPrebakedBaseAtlas().catch(err => {
      this.initPromise = null
      throw err
    })
    return this.initPromise
  }

  private async readAssetBytes(virtualPath: string): Promise<Uint8Array | null> {
    const desktopAssets = (
      globalThis as {
        openArcanumDesktop?: { assets?: { readFile?: (p: string) => Promise<Uint8Array | null> } }
      }
    ).openArcanumDesktop?.assets
    if (desktopAssets && typeof desktopAssets.readFile === 'function') {
      return desktopAssets.readFile(virtualPath).catch(() => null)
    }
    const raw = await this.assetLoader.loadFile(virtualPath).catch(() => null)
    if (!raw) return null
    if (raw instanceof Uint8Array) return raw
    if (typeof raw === 'string') return new TextEncoder().encode(raw)
    return null
  }

  private async decodeBitmap(pngBytes: Uint8Array): Promise<ImageBitmap | null> {
    if (typeof createImageBitmap !== 'function' || typeof Blob === 'undefined') return null
    try {
      const blob = new Blob([pngBytes as BlobPart], { type: 'image/png' })
      return await createImageBitmap(blob, {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      })
    } catch {
      return null
    }
  }

  private async loadPrebakedBaseAtlas(): Promise<void> {
    const span = rendererProfile.begin('renderer', 'Load Ground BaseTiles Mega-Atlas')
    try {
      // Discover any loose mod tile overrides in `<userData>/mods/<active>/Gfx/2D/Original/tile`
      await this.scanModOverlayTiles()

      const manifest = (await this.assetLoader
        .loadJsonFile('Gfx/GroundAtlas/BaseTiles.json')
        .catch(() => null)) as PrebakedBaseAtlasManifest | null
      if (!manifest || manifest.format !== 'openarcanum-ground-atlas' || !manifest.entries) {
        return
      }
      const pngBytes = await this.readAssetBytes('Gfx/GroundAtlas/BaseTiles.png')
      if (!pngBytes || pngBytes.byteLength === 0) return

      const bitmap = await this.decodeBitmap(pngBytes)
      if (this.disposed) {
        bitmap?.close()
        return
      }
      for (const [resPath, slot] of Object.entries(manifest.entries)) {
        this.baseSlotByLowerPath.set(resPath.toLowerCase(), slot)
      }
      if (Array.isArray(manifest.facadeSheets) && manifest.facades && typeof manifest.facades === 'object') {
        this.facadeSheetsMeta = manifest.facadeSheets.slice(0, MAX_FACADE_SHEETS)
        for (const [resPath, slots] of Object.entries(manifest.facades)) {
          if (Array.isArray(slots)) {
            this.facadeSlotsByLowerPath.set(resPath.toLowerCase(), slots)
          }
        }
      }
      this.baseAtlasWidth = manifest.width
      this.baseAtlasHeight = manifest.height
      this.atlasSizesArray[0] = manifest.width
      this.atlasSizesArray[1] = manifest.height
      this.floorUniforms.update()

      if (bitmap) {
        this.baseBitmap = bitmap
        const prev = this.baseAtlasSource
        this.baseAtlasSource = new PIXI.ImageSource({
          resource: bitmap,
          scaleMode: 'nearest',
          alphaMode: 'no-premultiply-alpha',
          autoGenerateMipmaps: false,
        })
        this.sharedShader.resources.uBaseAtlas = this.baseAtlasSource
        prev.destroy()
      }
    } finally {
      rendererProfile.end(span)
    }
  }

  private async scanModOverlayTiles(): Promise<void> {
    const modWs = (
      globalThis as {
        openArcanumDesktop?: {
          editor?: { modWorkspaces?: { overlays?: () => Promise<readonly { path: string }[]> } }
          assets?: { listEntries?: (dir: string) => Promise<{ dirs: readonly string[] }> }
        }
      }
    ).openArcanumDesktop
    if (!modWs?.editor?.modWorkspaces?.overlays) return
    try {
      const overlays = await modWs.editor.modWorkspaces.overlays()
      if (!overlays || overlays.length === 0) return
      // Check if any enabled mod overlay contains custom `Gfx/2D/Original/tile/*` directories
      const editorRead = (
        globalThis as {
          openArcanumDesktop?: { editor?: { readJson?: (p: string) => Promise<unknown> } }
        }
      ).openArcanumDesktop?.editor?.readJson
      if (!editorRead || !modWs.assets?.listEntries) return
      // Note: brand-new custom tile names already miss `baseSlotByLowerPath` and route to `uOverflowAtlas`;
      // explicit WorldEd tile imports call `invalidateModTileOverride(resourcePath)`.
    } catch {
      /* ignore in non-desktop environments */
    }
  }

  private ensureFacadeSheetLoaded(sheetIdx: number): Promise<void> {
    if (sheetIdx < 0 || sheetIdx >= MAX_FACADE_SHEETS || this.facadeSheetLoaded[sheetIdx]) {
      return Promise.resolve()
    }
    const existing = this.facadeSheetPromises[sheetIdx]
    if (existing) return existing
    const meta = this.facadeSheetsMeta[sheetIdx]
    if (!meta) return Promise.resolve()

    const expectedGen = this.facadeSheetGen[sheetIdx]!
    const hasBrowserBitmapDecoder = typeof createImageBitmap === 'function' && typeof Blob !== 'undefined'
    const promise = (async () => {
      const span = rendererProfile.begin('renderer', `Load Ground ${meta.file}`)
      try {
        const pngBytes = await this.readAssetBytes(`Gfx/GroundAtlas/${meta.file}`)
        if (!pngBytes || pngBytes.byteLength === 0 || this.disposed || this.facadeSheetGen[sheetIdx] !== expectedGen) {
          return
        }
        const bitmap = await this.decodeBitmap(pngBytes)
        if (this.disposed || this.facadeSheetGen[sheetIdx] !== expectedGen) {
          bitmap?.close()
          return
        }
        if (hasBrowserBitmapDecoder && !bitmap) {
          // Do not mark sheet loaded if PNG decode failed in a browser/Electron session
          return
        }
        if (bitmap) {
          this.facadeSheetBitmaps[sheetIdx] = bitmap
          const source = new PIXI.ImageSource({
            resource: bitmap,
            scaleMode: 'nearest',
            alphaMode: 'no-premultiply-alpha',
            autoGenerateMipmaps: false,
          })
          this.facadeSheetSources[sheetIdx] = source
          const resName = `uFacadeAtlas${sheetIdx}`
          ;(this.sharedShader.resources as Record<string, unknown>)[resName] = source
        }
        this.facadeSheetLoaded[sheetIdx] = true
      } finally {
        if (this.facadeSheetGen[sheetIdx] === expectedGen) {
          this.facadeSheetPromises[sheetIdx] = null
        }
        rendererProfile.end(span)
      }
    })()
    this.facadeSheetPromises[sheetIdx] = promise
    return promise
  }

  /**
   * Fast synchronous lookup returning packed `(sheetId << 16) | slot`:
   *  - `sheetId === 0` (`0..65535`): pre-baked `BaseTiles.png`
   *  - `sheetId === 1..8`: pre-baked `FacadeTiles0..7.png` (once that sheet is loaded)
   *  - `sheetId === 9` (`OVERFLOW_SHEET_BIT | slot`): dynamic `uOverflowAtlas`
   * Returns `-1` when an async load (`ensureFramesResident`) is required first.
   */
  tryResolveResidentSlot(resourcePath: string, frame: number, isFacade: boolean, palette: number): number {
    const lower = resourcePath.toLowerCase()
    if (palette === 0 && !this.modOverriddenPaths.has(lower)) {
      if (!isFacade && frame === 0) {
        const baseSlot = this.baseSlotByLowerPath.get(lower)
        if (baseSlot !== undefined) return baseSlot
      } else if (isFacade && frame >= 0) {
        const facadeFrames = this.facadeSlotsByLowerPath.get(lower)
        const packed = facadeFrames?.[frame]
        if (packed !== undefined && packed >= 0) {
          const sheetIdx = (packed >>> 16) - 1
          if (sheetIdx >= 0 && sheetIdx < MAX_FACADE_SHEETS && this.facadeSheetLoaded[sheetIdx]) {
            return packed
          }
          return -1
        }
      }
    }
    const key = `${lower}#${palette}#${frame}`
    const existing = this.overflowSlotByKey.get(key)
    if (existing) {
      existing.lastUsedEpoch = ++this.lruEpoch
      return OVERFLOW_SHEET_BIT | existing.slot
    }
    return -1
  }

  retainOverflowSlot(packedSlot: number): void {
    if (packedSlot < OVERFLOW_SHEET_BIT) return
    const slot = packedSlot & 0xffff
    const rec = this.overflowSlots[slot]
    if (rec) {
      rec.refCount++
      rec.lastUsedEpoch = ++this.lruEpoch
    }
  }

  releaseOverflowSlots(slots: Iterable<number>): void {
    for (const packedSlot of slots) {
      if (packedSlot < OVERFLOW_SHEET_BIT) continue
      const slot = packedSlot & 0xffff
      const rec = this.overflowSlots[slot]
      if (rec && rec.refCount > 0) {
        rec.refCount--
        if (rec.refCount === 0 && rec.stale) {
          this.overflowSlots[slot] = null
          this.overflowUsedCount = Math.max(0, this.overflowUsedCount - 1)
        }
      }
    }
  }

  /**
   * Releases any loaded `FacadeTiles0..7` GPU textures that are no longer referenced by any
   * currently active (unparked) `SectorFloorMesh`, reclaiming 67.1 MB VRAM per unused 4096x4096 sheet.
   */
  pruneUnusedFacadeSheets(): number {
    if (this.disposed) return 0
    let activeMask = 0
    for (const mesh of this.activeMeshes) {
      activeMask |= mesh.usedFacadeSheetMask
    }
    let evicted = 0
    for (let i = 0; i < MAX_FACADE_SHEETS; i++) {
      if ((activeMask & (1 << i)) !== 0) continue
      const wasLoaded = this.facadeSheetLoaded[i]
      const hadPending = this.facadeSheetPromises[i] !== null
      if (!wasLoaded && !hadPending) continue
      this.facadeSheetGen[i] = (this.facadeSheetGen[i]! + 1) >>> 0
      this.facadeSheetPromises[i] = null
      if (wasLoaded) {
        const resName = `uFacadeAtlas${i}`
        ;(this.sharedShader.resources as Record<string, unknown>)[resName] = this.whiteFallbackSource
        this.facadeSheetSources[i]?.destroy()
        this.facadeSheetSources[i] = null
        this.facadeSheetBitmaps[i]?.close()
        this.facadeSheetBitmaps[i] = null
        this.facadeSheetLoaded[i] = false
        evicted++
      }
    }
    return evicted
  }

  private ensureOverflowBacking(): { pixels: Uint8Array; source: PIXI.BufferImageSource } {
    if (!this.overflowPixels || !this.overflowSource) {
      this.overflowPixels = new Uint8Array(GROUND_SHEET_WIDTH * OVERFLOW_SHEET_HEIGHT * 4)
      this.overflowSource = new PIXI.BufferImageSource({
        resource: this.overflowPixels,
        width: GROUND_SHEET_WIDTH,
        height: OVERFLOW_SHEET_HEIGHT,
        format: 'rgba8unorm',
        scaleMode: 'nearest',
        alphaMode: 'no-premultiply-alpha',
        autoGenerateMipmaps: false,
      })
      this.sharedShader.resources.uOverflowAtlas = this.overflowSource
    }
    return { pixels: this.overflowPixels, source: this.overflowSource }
  }

  private ensureScratchCanvas(): OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null {
    if (this.scratchCtx) return this.scratchCtx
    if (typeof OffscreenCanvas !== 'undefined') {
      this.scratchCanvas = new OffscreenCanvas(GROUND_FRAME_W, GROUND_FRAME_H)
      this.scratchCtx = this.scratchCanvas.getContext('2d', { willReadFrequently: true })
      return this.scratchCtx
    }
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const c = document.createElement('canvas')
      c.width = GROUND_FRAME_W
      c.height = GROUND_FRAME_H
      this.scratchCanvas = c
      this.scratchCtx = c.getContext('2d', { willReadFrequently: true })
      return this.scratchCtx
    }
    return null
  }

  private loadDecodedSheet(resourcePath: string, palette: number): Promise<DecodedSheetCacheEntry | null> {
    const lower = resourcePath.toLowerCase()
    const cacheKey = `${lower}|${palette}`
    let pending = this.decodedSheets.get(cacheKey)
    if (!pending) {
      const startGen = this.modOverrideGen
      pending = (async () => {
        const tryVariant = async (pal: number): Promise<DecodedSheetCacheEntry | null> => {
          const stem = `Gfx/2D/${resourcePath}/${pal}/North`
          const [stageRaw, pngBytes] = await Promise.all([
            this.assetLoader.loadJsonFile(`${stem}/Stage.json`).catch(() => null),
            this.readAssetBytes(`${stem}/Sprite.png`),
          ])
          if (!stageRaw || typeof stageRaw !== 'object' || !pngBytes) return null
          const bitmap = await this.decodeBitmap(pngBytes)
          if (this.disposed || this.modOverrideGen !== startGen) {
            bitmap?.close()
            return null
          }
          return {
            stage: stageRaw as StageJsonDoc,
            bitmap,
            width: bitmap?.width ?? GROUND_FRAME_W,
            height: bitmap?.height ?? GROUND_FRAME_H,
          }
        }
        const direct = await tryVariant(palette)
        if (direct) return direct
        if (palette !== 0) return tryVariant(0)
        return null
      })()
      if (this.modOverrideGen === startGen) {
        this.decodedSheets.set(cacheKey, pending)
      }
    }
    return pending
  }

  private allocateOverflowSlot(key: string, batchProtectedSlots?: ReadonlySet<number>): OverflowSlotRecord | null {
    // 1. First free empty slot
    for (let i = 0; i < OVERFLOW_SLOT_CAPACITY; i++) {
      if (this.overflowSlots[i] === null) {
        const rec: OverflowSlotRecord = { slot: i, key, refCount: 0, lastUsedEpoch: ++this.lruEpoch }
        this.overflowSlots[i] = rec
        this.overflowSlotByKey.set(key, rec)
        this.overflowUsedCount++
        return rec
      }
    }
    // 2. Evict oldest unreferenced (`refCount === 0`) slot not allocated in the current batch
    let victimIdx = -1
    let oldestEpoch = Number.POSITIVE_INFINITY
    for (let i = 0; i < OVERFLOW_SLOT_CAPACITY; i++) {
      if (batchProtectedSlots?.has(i)) continue
      const cand = this.overflowSlots[i]!
      if (cand.refCount === 0 && cand.lastUsedEpoch < oldestEpoch) {
        oldestEpoch = cand.lastUsedEpoch
        victimIdx = i
      }
    }
    if (victimIdx === -1) {
      // Never force-evict a slot with `refCount > 0`; doing so would corrupt active mesh artwork and refCounts
      return null
    }
    const prev = this.overflowSlots[victimIdx]
    if (prev) this.overflowSlotByKey.delete(prev.key)
    const rec: OverflowSlotRecord = { slot: victimIdx, key, refCount: 0, lastUsedEpoch: ++this.lruEpoch }
    this.overflowSlots[victimIdx] = rec
    this.overflowSlotByKey.set(key, rec)
    return rec
  }

  /**
   * Ensures a deduplicated list of `(resourcePath, palette, frame)` descriptors is resident in
   * `uBaseAtlas`, `uFacadeAtlas0..7`, or `uOverflowAtlas`, loading any touched pre-baked facade
   * sheets lazily and coalescing custom overflow frames into a single partial GPU upload.
   */
  async ensureFramesResident(
    requests: ReadonlyArray<{
      readonly resourcePath: string
      readonly frame: number
      readonly isFacade: boolean
      readonly palette: number
    }>,
  ): Promise<void> {
    await this.ensureInitialized()
    if (this.disposed || requests.length === 0) return

    // 1. Identify any pre-baked Facade sheets (`FacadeTiles0..7.png`) needed by these requests
    const neededFacadeSheets = new Set<number>()
    const bySheet = new Map<string, { resourcePath: string; palette: number; frames: Set<number> }>()
    for (const req of requests) {
      if (!req.resourcePath) continue
      if (this.tryResolveResidentSlot(req.resourcePath, req.frame, req.isFacade, req.palette) !== -1) continue
      const lower = req.resourcePath.toLowerCase()
      if (req.isFacade && req.palette === 0 && req.frame >= 0 && !this.modOverriddenPaths.has(lower)) {
        const packed = this.facadeSlotsByLowerPath.get(lower)?.[req.frame]
        if (packed !== undefined && packed >= 0) {
          const sheetIdx = (packed >>> 16) - 1
          if (sheetIdx >= 0 && sheetIdx < MAX_FACADE_SHEETS) {
            neededFacadeSheets.add(sheetIdx)
            continue
          }
        }
      }
      const groupKey = `${lower}|${req.palette}`
      let grp = bySheet.get(groupKey)
      if (!grp) {
        grp = { resourcePath: req.resourcePath, palette: req.palette, frames: new Set() }
        bySheet.set(groupKey, grp)
      }
      grp.frames.add(req.frame)
    }

    if (neededFacadeSheets.size > 0) {
      await Promise.all([...neededFacadeSheets].map(idx => this.ensureFacadeSheetLoaded(idx)))
      if (this.disposed) return
    }

    if (bySheet.size === 0) return

    const loadedGroups = await Promise.all(
      [...bySheet.values()].map(async grp => ({
        grp,
        decoded: await this.loadDecodedSheet(grp.resourcePath, grp.palette),
      })),
    )
    if (this.disposed) return

    const ctx = this.ensureScratchCanvas()
    let overflow: { pixels: Uint8Array; source: PIXI.BufferImageSource } | null = null
    const batchProtectedSlots = new Set<number>()
    let minDirtyRow = OVERFLOW_SHEET_HEIGHT
    let maxDirtyRow = -1

    for (const { grp, decoded } of loadedGroups) {
      if (!decoded) continue
      const lower = grp.resourcePath.toLowerCase()
      const frameEntries = decoded.stage.frames ? Object.entries(decoded.stage.frames) : []

      for (const frameIdx of grp.frames) {
        const key = `${lower}#${grp.palette}#${frameIdx}`
        const already = this.overflowSlotByKey.get(key)
        if (already) {
          batchProtectedSlots.add(already.slot)
          continue
        }
        const rec = this.allocateOverflowSlot(key, batchProtectedSlots)
        if (!rec) continue
        overflow ??= this.ensureOverflowBacking()
        batchProtectedSlots.add(rec.slot)
        const col = rec.slot % GROUND_SHEET_COLS
        const row = Math.floor(rec.slot / GROUND_SHEET_COLS)
        const cellOriginX = col * GROUND_CELL_W
        const cellOriginY = row * GROUND_CELL_H

        // Clear the entire 80x42 cell (including its 1-px transparent guard border)
        for (let cy = 0; cy < GROUND_CELL_H; cy++) {
          const rowStart = ((cellOriginY + cy) * GROUND_SHEET_WIDTH + cellOriginX) * 4
          overflow.pixels.fill(0, rowStart, rowStart + GROUND_CELL_W * 4)
        }

        if (decoded?.bitmap && ctx) {
          // Match frame entry ending in `/${frameIdx}` or index fallback
          const suffix = `/${frameIdx}`
          const found = frameEntries.find(([k]) => k.endsWith(suffix))?.[1] ?? frameEntries[frameIdx]?.[1] ?? null
          const rect = found?.frame
          if (rect && rect.w > 0 && rect.h > 0) {
            const trimOffX = found?.trimmed && found.spriteSourceSize ? found.spriteSourceSize.x : 0
            const trimOffY = found?.trimmed && found.spriteSourceSize ? found.spriteSourceSize.y : 0
            ctx.clearRect(0, 0, GROUND_FRAME_W, GROUND_FRAME_H)
            ctx.drawImage(decoded.bitmap, rect.x, rect.y, rect.w, rect.h, trimOffX, trimOffY, rect.w, rect.h)
            const imgData = ctx.getImageData(0, 0, GROUND_FRAME_W, GROUND_FRAME_H).data
            const dstBaseX = cellOriginX + GROUND_CELL_PAD
            const dstBaseY = cellOriginY + GROUND_CELL_PAD
            for (let y = 0; y < GROUND_FRAME_H; y++) {
              const srcOff = y * GROUND_FRAME_W * 4
              const dstOff = ((dstBaseY + y) * GROUND_SHEET_WIDTH + dstBaseX) * 4
              overflow.pixels.set(imgData.subarray(srcOff, srcOff + GROUND_FRAME_W * 4), dstOff)
            }
          }
        }

        if (cellOriginY < minDirtyRow) minDirtyRow = cellOriginY
        if (cellOriginY + GROUND_CELL_H > maxDirtyRow) maxDirtyRow = cellOriginY + GROUND_CELL_H
      }
    }

    if (overflow && maxDirtyRow > minDirtyRow) {
      const startTexel = minDirtyRow * GROUND_SHEET_WIDTH
      const endTexel = Math.min(GROUND_SHEET_WIDTH * OVERFLOW_SHEET_HEIGHT, maxDirtyRow * GROUND_SHEET_WIDTH)
      overflow.source.update(startTexel, endTexel)
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const m of [...this.allMeshes]) m.destroy()
    this.activeMeshes.clear()
    this.allMeshes.clear()
    for (let i = 0; i < MAX_FACADE_SHEETS; i++) {
      this.facadeSheetGen[i] = (this.facadeSheetGen[i]! + 1) >>> 0
      this.facadeSheetPromises[i] = null
    }
    for (const p of this.decodedSheets.values()) {
      void p.then(entry => entry?.bitmap?.close())
    }
    this.decodedSheets.clear()
    this.baseBitmap?.close()
    this.baseBitmap = null
    for (let i = 0; i < MAX_FACADE_SHEETS; i++) {
      this.facadeSheetBitmaps[i]?.close()
      this.facadeSheetBitmaps[i] = null
      this.facadeSheetSources[i]?.destroy()
      this.facadeSheetSources[i] = null
      this.facadeSheetLoaded[i] = false
    }
    this.sharedShader.destroy(false)
    this.sharedQuadPos.destroy()
    this.sharedQuadUv.destroy()
    this.sharedQuadIndices.destroy()
    this.baseAtlasSource.destroy()
    this.overflowSource?.destroy()
    this.overflowSource = null
    this.overflowPixels = null
    this.whiteFallbackSource.destroy()
  }
}

/**
 * Single hardware-instanced `PIXI.Mesh` rendering all `64x64 = 4,096` floor tiles of a `Sector`
 * in 1 draw call with inline dual-ambient lighting and vertex-level roof coverage masking.
 */
export class SectorFloorMesh {
  readonly sector: Sector
  readonly manager: GroundTileAtlasManager
  readonly container: PIXI.Container
  readonly mesh: PIXI.Mesh<PIXI.Geometry, PIXI.Shader>

  private readonly instanceData = new Float32Array(4096 * 4)
  private readonly instanceBuffer: PIXI.Buffer
  private readonly geometry: PIXI.Geometry
  private readonly retainedOverflowSlots = new Set<number>()
  private _renderedTileCount = 0
  private _usedFacadeSheetMask = 0
  private parked = false
  private parkEpoch = 0
  private destroyed = false

  private constructor(sector: Sector, manager: GroundTileAtlasManager) {
    this.sector = sector
    this.manager = manager

    this.instanceBuffer = new PIXI.Buffer({
      data: this.instanceData,
      usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.COPY_DST,
    })

    this.geometry = new PIXI.Geometry({
      label: `arcanum-sector-floor-${sector.x}-${sector.y}`,
      attributes: {
        aPosition: { buffer: manager.sharedQuadPos, format: 'float32x2', stride: 8, offset: 0, instance: false },
        aUV: { buffer: manager.sharedQuadUv, format: 'float32x2', stride: 8, offset: 0, instance: false },
        iTile: { buffer: this.instanceBuffer, format: 'float32x4', stride: 16, offset: 0, instance: true },
      },
      indexBuffer: manager.sharedQuadIndices,
      instanceCount: 4096,
    })

    this.mesh = new PIXI.Mesh({
      geometry: this.geometry,
      shader: manager.sharedShader,
    })
    this.mesh.label = `sector-floor-mesh-${sector.x}-${sector.y}`
    this.mesh.eventMode = 'none'

    // Exact sector isometric world AABB for O(1) Pixi frustum culling (1 AABB check per 4,096 tiles!)
    const gx0 = sector.x * Sector.Width
    const gy0 = sector.y * Sector.Height
    const xMin = (gx0 - (gy0 + 63)) * Sector.TileWidthHalf - Sector.TileWidthHalf
    const xMax = (gx0 + 63 - gy0) * Sector.TileWidthHalf + Sector.TileWidthHalf
    const yMin = (gx0 + gy0) * Sector.TileHeightHalf - 20
    const yMax = (gx0 + 63 + gy0 + 63) * Sector.TileHeightHalf + 20
    const bounds = new PIXI.Rectangle(xMin, yMin, xMax - xMin, yMax - yMin)
    this.mesh.boundsArea = bounds
    this.mesh.cullArea = bounds
    this.mesh.cullable = true

    this.container = new PIXI.Container()
    this.container.label = `sector-floor-group-${sector.x}-${sector.y}`
    this.container.eventMode = 'none'
    this.container.sortableChildren = false
    this.container.boundsArea = bounds
    this.container.addChild(this.mesh)

    manager.trackMesh(this)
  }

  get isParked(): boolean {
    return this.parked
  }

  get isDestroyed(): boolean {
    return this.destroyed
  }

  get renderedTileCount(): number {
    return this._renderedTileCount
  }

  get usedFacadeSheetMask(): number {
    return this._usedFacadeSheetMask
  }

  static async build(
    sector: Sector,
    manager: GroundTileAtlasManager,
    parent: PIXI.Container,
  ): Promise<SectorFloorMesh> {
    const span = rendererProfile.begin('renderer', 'Build Instanced SectorFloorMesh')
    try {
      await manager.ensureInitialized()
      if (manager.isDisposed || parent.destroyed) {
        throw new Error('SectorFloorMesh build aborted: manager disposed or parent container destroyed')
      }
      const fbView: SectorFlatBufferView | null = sector.flatBufferView ?? null

      // 1. Collect any missing overflow requests (Facades or custom mod tiles)
      const missing: Array<{ resourcePath: string; frame: number; isFacade: boolean; palette: number }> = []
      const seenMissing = new Set<string>()

      if (fbView && fbView.tileCount === 4096) {
        fbView.forEachPresentTile((_lx, _ly, resourcePath, frame, flags, palette) => {
          if (!resourcePath || (flags & 16) !== 0) return
          const isFacade = (flags & 8) !== 0
          if (manager.tryResolveResidentSlot(resourcePath, frame, isFacade, palette) === -1) {
            const k = `${resourcePath.toLowerCase()}#${palette}#${frame}`
            if (!seenMissing.has(k)) {
              seenMissing.add(k)
              missing.push({ resourcePath, frame, isFacade, palette })
            }
          }
        })
      } else if (sector.tiles) {
        for (let ly = 0; ly < Sector.Height; ly++) {
          for (let lx = 0; lx < Sector.Width; lx++) {
            const t = sector.getTile(lx, ly) as (RenderedTile & Record<string, unknown>) | undefined
            if (!t || !t.type) continue
            const endCat = (t.end as { category?: unknown } | undefined)?.category
            if (t.type === 'Tile' && endCat === 'BlackYall') continue
            const resPath = extractTileResourcePath(t)
            if (!resPath) continue
            const isFacade = t.type === 'Facade'
            const frame = typeof t.frame === 'number' && Number.isInteger(t.frame) && t.frame >= 0 ? t.frame : 0
            const palette =
              typeof t.palette === 'number' && Number.isInteger(t.palette) && t.palette >= 0 ? t.palette : 0
            if (manager.tryResolveResidentSlot(resPath, frame, isFacade, palette) === -1) {
              const k = `${resPath.toLowerCase()}#${palette}#${frame}`
              if (!seenMissing.has(k)) {
                seenMissing.add(k)
                missing.push({ resourcePath: resPath, frame, isFacade, palette })
              }
            }
          }
        }
      }

      if (missing.length > 0) {
        await manager.ensureFramesResident(missing)
        if (manager.isDisposed || parent.destroyed) {
          throw new Error('SectorFloorMesh build aborted: manager disposed or parent container destroyed')
        }
      }

      // 2. Pack all 4,096 instances into the 64 KiB Float32Array
      const floorMesh = new SectorFloorMesh(sector, manager)
      floorMesh.populateAllInstances(fbView)
      parent.addChild(floorMesh.container)
      return floorMesh
    } finally {
      rendererProfile.end(span)
    }
  }

  private populateAllInstances(fbView: SectorFlatBufferView | null): void {
    const gx0 = this.sector.x * Sector.Width
    const gy0 = this.sector.y * Sector.Height
    const data = this.instanceData
    // Mark all 4,096 slots absent by default
    for (let idx = 0; idx < 4096; idx++) {
      data[idx * 4 + 3] = TILE_FLAG_ABSENT
    }

    let rendered = 0
    let facadeMask = 0
    if (fbView && fbView.tileCount === 4096) {
      fbView.forEachPresentTile((lx, ly, resourcePath, frame, fbFlags, palette) => {
        const idx = ly * 64 + lx
        const gx = gx0 + lx
        const gy = gy0 + ly
        const o = idx * 4
        data[o] = (gx - gy) * Sector.TileWidthHalf - Sector.TileWidthHalf
        data[o + 1] = (gx + gy) * Sector.TileHeightHalf - 20

        if (!resourcePath || (fbFlags & 16) !== 0) {
          data[o + 2] = 0
          data[o + 3] = TILE_FLAG_ABSENT
          return
        }
        const isFacade = (fbFlags & 8) !== 0
        const slot = this.manager.tryResolveResidentSlot(resourcePath, frame, isFacade, palette)
        if (slot < 0) {
          data[o + 2] = 0
          data[o + 3] = TILE_FLAG_ABSENT
          return
        }
        const sheetId = slot >>> 16
        if (sheetId >= 1 && sheetId <= MAX_FACADE_SHEETS) {
          facadeMask |= 1 << (sheetId - 1)
        }
        if (slot >= OVERFLOW_SHEET_BIT && !this.retainedOverflowSlots.has(slot)) {
          this.retainedOverflowSlots.add(slot)
          this.manager.retainOverflowSlot(slot)
        }
        const outdoor = (fbFlags & 2) !== 0
        const flipped = (fbFlags & 4) !== 0 && !isFacade
        data[o + 2] = slot
        data[o + 3] = (outdoor ? TILE_FLAG_OUTDOOR : 0) | (flipped ? TILE_FLAG_FLIPPED : 0)
        rendered++
      })
    } else if (this.sector.tiles) {
      for (let ly = 0; ly < Sector.Height; ly++) {
        for (let lx = 0; lx < Sector.Width; lx++) {
          const idx = ly * 64 + lx
          const gx = gx0 + lx
          const gy = gy0 + ly
          const o = idx * 4
          data[o] = (gx - gy) * Sector.TileWidthHalf - Sector.TileWidthHalf
          data[o + 1] = (gx + gy) * Sector.TileHeightHalf - 20

          const t = this.sector.getTile(lx, ly) as (RenderedTile & Record<string, unknown>) | undefined
          if (!t || !t.type) {
            data[o + 2] = 0
            data[o + 3] = TILE_FLAG_ABSENT
            continue
          }
          const endCat = (t.end as { category?: unknown } | undefined)?.category
          if (t.type === 'Tile' && endCat === 'BlackYall') {
            data[o + 2] = 0
            data[o + 3] = TILE_FLAG_ABSENT
            continue
          }
          const resPath = extractTileResourcePath(t)
          const isFacade = t.type === 'Facade'
          const frame = typeof t.frame === 'number' && Number.isInteger(t.frame) && t.frame >= 0 ? t.frame : 0
          const palette = typeof t.palette === 'number' && Number.isInteger(t.palette) && t.palette >= 0 ? t.palette : 0
          const slot = resPath ? this.manager.tryResolveResidentSlot(resPath, frame, isFacade, palette) : -1
          if (slot < 0) {
            data[o + 2] = 0
            data[o + 3] = TILE_FLAG_ABSENT
            continue
          }
          rendered++
          const sheetId = slot >>> 16
          if (sheetId >= 1 && sheetId <= MAX_FACADE_SHEETS) {
            facadeMask |= 1 << (sheetId - 1)
          }
          if (slot >= OVERFLOW_SHEET_BIT && !this.retainedOverflowSlots.has(slot)) {
            this.retainedOverflowSlots.add(slot)
            this.manager.retainOverflowSlot(slot)
          }
          const outdoor = t.outdoor !== false
          const flipped = Boolean(t.flipped) && !isFacade
          data[o + 2] = slot
          data[o + 3] = (outdoor ? TILE_FLAG_OUTDOOR : 0) | (flipped ? TILE_FLAG_FLIPPED : 0)
        }
      }
    }

    this._usedFacadeSheetMask = facadeMask
    this._renderedTileCount = rendered
    this.instanceBuffer.update()
  }

  /**
   * Updates `TILE_FLAG_HIDDEN_ROOF` across all 4,096 tiles in this sector and uploads ONLY
   * the dirty byte sub-range to the GPU if at least one tile's roof-cover visibility changed.
   */
  updateRoofCoverage(nativeMode: boolean, isCoveredAtGlobalTile: (gx: number, gy: number) => boolean): boolean {
    if (this.destroyed) return false
    const gx0 = this.sector.x * Sector.Width
    const gy0 = this.sector.y * Sector.Height
    const data = this.instanceData
    let minChanged = 4096
    let maxChanged = -1

    for (let ly = 0; ly < 64; ly++) {
      const gy = gy0 + ly
      const rowOff = ly * 64
      for (let lx = 0; lx < 64; lx++) {
        const idx = rowOff + lx
        const o = idx * 4 + 3
        const prevFlags = data[o]! | 0
        if ((prevFlags & TILE_FLAG_ABSENT) !== 0) continue
        const isOutdoor = (prevFlags & TILE_FLAG_OUTDOOR) !== 0
        const shouldHide = nativeMode
          ? isCoveredAtGlobalTile(gx0 + lx, gy)
          : !isOutdoor && isCoveredAtGlobalTile(gx0 + lx, gy)
        const nextFlags = shouldHide ? prevFlags | TILE_FLAG_HIDDEN_ROOF : prevFlags & ~TILE_FLAG_HIDDEN_ROOF
        if (nextFlags !== prevFlags) {
          data[o] = nextFlags
          if (idx < minChanged) minChanged = idx
          if (idx > maxChanged) maxChanged = idx
        }
      }
    }

    if (maxChanged >= minChanged) {
      const offsetBytes = minChanged * 16
      const sizeBytes = (maxChanged - minChanged + 1) * 16
      this.instanceBuffer.update(sizeBytes, offsetBytes)
      return true
    }
    return false
  }

  isLocalTileHiddenByRoof(lx: number, ly: number): boolean {
    if (lx < 0 || lx >= 64 || ly < 0 || ly >= 64) return true
    const flags = this.instanceData[(ly * 64 + lx) * 4 + 3]! | 0
    return (flags & (TILE_FLAG_HIDDEN_ROOF | TILE_FLAG_ABSENT)) !== 0
  }

  /**
   * Live-patches painted WorldEd Studio tiles in place via partial GPU buffer upload (`O(K)` bytes,
   * zero scene-graph rebuild, zero flicker).
   */
  async patchTiles(
    patches: ReadonlyArray<{
      readonly lx: number
      readonly ly: number
      readonly resourcePath: string
      readonly outdoor?: boolean
      readonly flipped?: boolean
      readonly isFacade?: boolean
      readonly frame?: number
    }>,
  ): Promise<number> {
    if (this.destroyed || patches.length === 0) return 0
    await this.manager.ensureFramesResident(
      patches.map(p => ({
        resourcePath: p.resourcePath,
        frame: p.frame ?? 0,
        isFacade: Boolean(p.isFacade),
        palette: 0,
      })),
    )
    if (this.destroyed) return 0

    const gx0 = this.sector.x * Sector.Width
    const gy0 = this.sector.y * Sector.Height
    let minChanged = 4096
    let maxChanged = -1
    let count = 0

    for (const p of patches) {
      if (p.lx < 0 || p.lx >= 64 || p.ly < 0 || p.ly >= 64) continue
      const idx = p.ly * 64 + p.lx
      const o = idx * 4
      const gx = gx0 + p.lx
      const gy = gy0 + p.ly
      const slot = this.manager.tryResolveResidentSlot(p.resourcePath, p.frame ?? 0, Boolean(p.isFacade), 0)
      if (slot < 0) continue
      const sheetId = slot >>> 16
      if (sheetId >= 1 && sheetId <= MAX_FACADE_SHEETS) {
        this._usedFacadeSheetMask |= 1 << (sheetId - 1)
      }
      if (slot >= OVERFLOW_SHEET_BIT && !this.retainedOverflowSlots.has(slot)) {
        this.retainedOverflowSlots.add(slot)
        this.manager.retainOverflowSlot(slot)
      }
      const prevFlags = this.instanceData[o + 3]! | 0
      if ((prevFlags & TILE_FLAG_ABSENT) !== 0) {
        this._renderedTileCount++
      }
      const keepRoofBit = prevFlags & TILE_FLAG_HIDDEN_ROOF
      const outdoor = p.outdoor ?? (prevFlags & TILE_FLAG_OUTDOOR) !== 0
      const flipped = (p.flipped ?? (prevFlags & TILE_FLAG_FLIPPED) !== 0) && !p.isFacade

      this.instanceData[o] = (gx - gy) * Sector.TileWidthHalf - Sector.TileWidthHalf
      this.instanceData[o + 1] = (gx + gy) * Sector.TileHeightHalf - 20
      this.instanceData[o + 2] = slot
      this.instanceData[o + 3] = keepRoofBit | (outdoor ? TILE_FLAG_OUTDOOR : 0) | (flipped ? TILE_FLAG_FLIPPED : 0)

      if (idx < minChanged) minChanged = idx
      if (idx > maxChanged) maxChanged = idx
      count++
    }

    if (maxChanged >= minChanged) {
      this.instanceBuffer.update((maxChanged - minChanged + 1) * 16, minChanged * 16)
    }
    return count
  }

  /**
   * Releases pinned `uOverflowAtlas` slots and unregisters from active telemetry while a streamed
   * overland sector is parked outside the active 3x3 window.
   */
  park(): void {
    if (this.destroyed || this.parked) return
    this.parked = true
    this.parkEpoch++
    this.manager.unregisterMesh(this)
    if (this.retainedOverflowSlots.size > 0) {
      this.manager.releaseOverflowSlots(this.retainedOverflowSlots)
      this.retainedOverflowSlots.clear()
    }
  }

  /**
   * Restores a parked `SectorFloorMesh` back into the active window, re-resolving any custom
   * `uOverflowAtlas` frames if they were recycled while parked.
   */
  async unpark(): Promise<void> {
    if (this.destroyed || !this.parked) return
    this.parked = false
    const epoch = ++this.parkEpoch
    this.manager.registerMesh(this)
    const fbView: SectorFlatBufferView | null = this.sector.flatBufferView ?? null
    const missing: Array<{ resourcePath: string; frame: number; isFacade: boolean; palette: number }> = []
    const seenMissing = new Set<string>()
    if (fbView && fbView.tileCount === 4096) {
      fbView.forEachPresentTile((_lx, _ly, resourcePath, frame, flags, palette) => {
        if (!resourcePath || (flags & 16) !== 0) return
        const isFacade = (flags & 8) !== 0
        if (this.manager.tryResolveResidentSlot(resourcePath, frame, isFacade, palette) === -1) {
          const k = `${resourcePath.toLowerCase()}#${palette}#${frame}`
          if (!seenMissing.has(k)) {
            seenMissing.add(k)
            missing.push({ resourcePath, frame, isFacade, palette })
          }
        }
      })
    } else if (this.sector.tiles) {
      for (let ly = 0; ly < Sector.Height; ly++) {
        for (let lx = 0; lx < Sector.Width; lx++) {
          const t = this.sector.getTile(lx, ly) as (RenderedTile & Record<string, unknown>) | undefined
          if (!t || !t.type) continue
          const endCat = (t.end as { category?: unknown } | undefined)?.category
          if (t.type === 'Tile' && endCat === 'BlackYall') continue
          const resPath = extractTileResourcePath(t)
          if (!resPath) continue
          const isFacade = t.type === 'Facade'
          const frame = typeof t.frame === 'number' && Number.isInteger(t.frame) && t.frame >= 0 ? t.frame : 0
          const palette = typeof t.palette === 'number' && Number.isInteger(t.palette) && t.palette >= 0 ? t.palette : 0
          if (this.manager.tryResolveResidentSlot(resPath, frame, isFacade, palette) === -1) {
            const k = `${resPath.toLowerCase()}#${palette}#${frame}`
            if (!seenMissing.has(k)) {
              seenMissing.add(k)
              missing.push({ resourcePath: resPath, frame, isFacade, palette })
            }
          }
        }
      }
    }
    if (missing.length > 0) {
      await this.manager.ensureFramesResident(missing)
      if (this.destroyed || this.parked || this.parkEpoch !== epoch) return
    }
    this.populateAllInstances(fbView)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.parkEpoch++
    this.manager.untrackMesh(this)
    this.manager.releaseOverflowSlots(this.retainedOverflowSlots)
    this.retainedOverflowSlots.clear()
    if (!this.container.destroyed) {
      this.container.destroy({ children: true })
    }
    this.geometry.destroy(false)
    this.instanceBuffer.destroy()
  }
}

export function extractTileResourcePath(tile: Tile | RenderedTile | Record<string, unknown>): string {
  const rec = tile as Record<string, unknown>
  if (typeof rec.resourcePath === 'string' && rec.resourcePath.length > 0) return rec.resourcePath
  if (typeof rec.resource === 'string' && rec.resource.length > 0) return rec.resource
  const nested = (rec.resource as { resourcePath?: unknown } | null | undefined)?.resourcePath
  if (typeof nested === 'string' && nested.length > 0) return nested
  return ''
}
