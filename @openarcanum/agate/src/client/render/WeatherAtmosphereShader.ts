// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Screen-Space WebGPU (WGSL) + WebGL2 (GLSL ES 3.0) Atmospheric Weather & Day/Night Shader.
 *
 * Renders in a single GPU pass on top of the PixiJS world stage:
 *  - Multi-layer slanted rain streaks & lightning flashes (`rain`, `storm`)
 *  - Procedural fBM drifting volumetric mist/fog (`fog`, `overcast`)
 *  - Authentic Arcanum day/night color grading (`dawn`, `day`, `dusk`, `night`, `dungeon`)
 *  - Flickering warm radial torchlight halo around the hero when carrying/lighting a torch
 */
import * as PIXI from 'pixi.js'

export type AtmosphereWeatherKind = 'clear' | 'overcast' | 'rain' | 'storm' | 'fog'
export type AtmospherePhaseKind = 'dawn' | 'day' | 'dusk' | 'night' | 'dungeon'

const GLSL_VERTEX = `#version 300 es
precision highp float;

in vec2 aPosition;
in vec2 aUV;

out vec2 vUV;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main() {
  vUV = aUV;
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}
`

const GLSL_FRAGMENT = `#version 300 es
precision highp float;

in vec2 vUV;
out vec4 finalColor;

uniform float uTime;
uniform float uWeatherMode;
uniform float uTorchActive;
uniform float uAspect;
uniform vec4 uTintColor;
uniform vec2 uHeroUV;
uniform float uTiltShift;
uniform float uInterference;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

float rainLayer(vec2 uv, float scale, float speed, float slant) {
  vec2 st = vec2(uv.x * scale + uv.y * slant, uv.y * scale * 0.22 - uTime * speed);
  vec2 id = floor(st);
  vec2 gv = fract(st);
  float rnd = hash21(id);
  float xOff = (rnd - 0.5) * 0.65;
  float drop = smoothstep(0.08, 0.0, abs(gv.x - 0.5 - xOff)) * smoothstep(0.0, 0.25, gv.y) * smoothstep(1.0, 0.35, gv.y);
  return drop * step(0.42, rnd);
}

void main() {
  vec2 uv = vUV;
  vec3 outRgb = uTintColor.rgb;
  float outAlpha = uTintColor.a;

  // Flickering warm torchlight punches a bright warm pool through darkness
  if (uTorchActive > 0.5) {
    vec2 diff = (uv - uHeroUV) * vec2(uAspect, 1.0);
    float dist = length(diff);
    float flicker = 0.94 + 0.06 * sin(uTime * 11.3) * cos(uTime * 7.1);
    float torchMask = smoothstep(0.42 * flicker, 0.05, dist);
    outAlpha *= (1.0 - torchMask * 0.85);
    vec3 warmGlow = vec3(1.0, 0.68, 0.30) * torchMask * 0.14;
    outRgb = outRgb * outAlpha + warmGlow;
    outAlpha = clamp(outAlpha + torchMask * 0.08, 0.0, 0.92);
  } else {
    outRgb = outRgb * outAlpha;
  }

  // Weather Mode: 0=clear, 1=overcast, 2=rain, 3=storm, 4=fog
  if (uWeatherMode >= 0.5 && uWeatherMode < 1.5) {
    // Overcast subtle cool cloud drift
    float cloud = fbm(uv * vec2(3.5, 2.5) + vec2(uTime * 0.04, uTime * 0.015));
    float a = cloud * 0.14;
    outRgb += vec3(0.14, 0.17, 0.22) * a;
    outAlpha = clamp(outAlpha + a, 0.0, 0.85);
  } else if (uWeatherMode >= 1.5 && uWeatherMode < 3.5) {
    // Rain (2) or Storm (3)
    float isStorm = step(2.5, uWeatherMode);
    float r1 = rainLayer(uv, 46.0, 3.8 + isStorm * 1.4, 9.0 + isStorm * 5.0);
    float r2 = rainLayer(uv + vec2(0.37, 0.19), 74.0, 5.1 + isStorm * 1.6, 13.0 + isStorm * 6.0) * 0.65;
    float streaks = clamp(r1 + r2, 0.0, 1.0);
    float rainAlpha = streaks * (0.38 + isStorm * 0.18);
    outRgb += vec3(0.72, 0.84, 0.98) * rainAlpha;
    outAlpha = clamp(outAlpha + rainAlpha, 0.0, 0.9);

    // Wet-ground specular puddle sheen & raindrop ripple highlights
    float puddleMask = smoothstep(0.56, 0.78, fbm(uv * vec2(7.5, 5.2)));
    float ripple = sin(length(fract(uv * vec2(18.0, 12.0)) - 0.5) * 34.0 - uTime * 9.5) * 0.5 + 0.5;
    float sheen = puddleMask * (0.07 + 0.05 * ripple) * (1.0 + isStorm * 0.4);
    outRgb += vec3(0.62, 0.74, 0.92) * sheen;
    outAlpha = clamp(outAlpha + sheen * 0.5, 0.0, 0.9);

    if (isStorm > 0.5) {
      float flashPhase = fract(uTime * 0.14);
      float bolt = smoothstep(0.0, 0.015, flashPhase) * (1.0 - smoothstep(0.015, 0.06, flashPhase));
      float bolt2 = smoothstep(0.07, 0.08, flashPhase) * (1.0 - smoothstep(0.08, 0.11, flashPhase)) * 0.6;
      float flash = (bolt + bolt2) * 0.38;
      outRgb += vec3(0.85, 0.92, 1.0) * flash;
      outAlpha = clamp(outAlpha + flash, 0.0, 0.92);
    }
  } else if (uWeatherMode >= 3.5) {
    // Volumetric drifting fog / mist
    float m1 = fbm(uv * vec2(3.2, 2.2) + vec2(uTime * 0.055, -uTime * 0.02));
    float m2 = fbm(uv * vec2(6.0, 4.0) - vec2(uTime * 0.035, uTime * 0.025));
    float mist = clamp((m1 * 0.65 + m2 * 0.45) * 0.52, 0.0, 0.56);
    outRgb += vec3(0.66, 0.72, 0.76) * mist;
    outAlpha = clamp(outAlpha + mist, 0.0, 0.85);
  }

  // Subtle cinematic peripheral vignette when atmospheric tint is active
  if (uTintColor.a > 0.05) {
    vec2 centered = (uv - 0.5) * vec2(uAspect * 0.65, 1.0);
    float vig = smoothstep(0.48, 0.96, length(centered)) * 0.16 * clamp(uTintColor.a * 2.5, 0.0, 1.0);
    outRgb += vec3(0.01, 0.02, 0.05) * vig;
    outAlpha = clamp(outAlpha + vig, 0.0, 0.92);
  }

  // Optional HD-2D tilt-shift depth framing at far top/bottom viewport edges
  if (uTiltShift > 0.01) {
    float edgeBand = max(smoothstep(0.16, 0.0, uv.y), smoothstep(0.84, 1.0, uv.y));
    float dofHaze = edgeBand * uTiltShift * 0.22;
    outRgb += vec3(0.04, 0.035, 0.05) * dofHaze;
    outAlpha = clamp(outAlpha + dofHaze, 0.0, 0.92);
  }

  // Magick vs. Tech aptitude interference aura shimmer around hero
  if (abs(uInterference) > 0.05) {
    vec2 diff = (uv - uHeroUV) * vec2(uAspect, 1.0);
    float dist = length(diff);
    float ring = smoothstep(0.24, 0.09, dist) * smoothstep(0.02, 0.09, dist);
    float wave = sin(dist * 72.0 - uTime * 8.5) * 0.5 + 0.5;
    float pulse = ring * (0.04 + 0.06 * wave) * min(1.0, abs(uInterference));
    vec3 auraColor = uInterference > 0.0 ? vec3(0.68, 0.36, 1.0) : vec3(0.32, 0.86, 1.0);
    outRgb += auraColor * pulse;
    outAlpha = clamp(outAlpha + pulse * 0.45, 0.0, 0.92);
  }

  finalColor = vec4(outRgb, outAlpha);
}
`

const WGSL_SHADER = `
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

struct WeatherUniforms {
  uTime: f32,
  uWeatherMode: f32,
  uTorchActive: f32,
  uAspect: f32,
  uTintColor: vec4<f32>,
  uHeroUV: vec2<f32>,
  uTiltShift: f32,
  uInterference: f32,
};

@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(1) @binding(0) var<uniform> localUniforms: LocalUniforms;
@group(2) @binding(0) var<uniform> weatherUniforms: WeatherUniforms;

struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) vUV: vec2<f32>,
};

@vertex
fn mainVert(
  @location(0) aPosition: vec2<f32>,
  @location(1) aUV: vec2<f32>
) -> VSOutput {
  let mvp = globalUniforms.uProjectionMatrix * globalUniforms.uWorldTransformMatrix * localUniforms.uTransformMatrix;
  let pos = (mvp * vec3<f32>(aPosition, 1.0)).xy;
  return VSOutput(vec4<f32>(pos, 0.0, 1.0), aUV);
}

fn hash21(p_in: vec2<f32>) -> f32 {
  var p = fract(p_in * vec2<f32>(127.1, 311.7));
  p = p + vec2<f32>(dot(p, p + vec2<f32>(34.53)));
  return fract(p.x * p.y);
}

fn noise(p: vec2<f32>) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (vec2<f32>(3.0) - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2<f32>(1.0, 0.0)), f.x),
    mix(hash21(i + vec2<f32>(0.0, 1.0)), hash21(i + vec2<f32>(1.0, 1.0)), f.x),
    f.y
  );
}

fn fbm(p_in: vec2<f32>) -> f32 {
  var p = p_in;
  var v = 0.0;
  var a = 0.5;
  for (var i = 0; i < 4; i = i + 1) {
    v = v + a * noise(p);
    p = p * 2.03;
    a = a * 0.5;
  }
  return v;
}

fn rainLayer(uv: vec2<f32>, scale: f32, speed: f32, slant: f32, uTime: f32) -> f32 {
  let st = vec2<f32>(uv.x * scale + uv.y * slant, uv.y * scale * 0.22 - uTime * speed);
  let id = floor(st);
  let gv = fract(st);
  let rnd = hash21(id);
  let xOff = (rnd - 0.5) * 0.65;
  let drop = smoothstep(0.08, 0.0, abs(gv.x - 0.5 - xOff)) * smoothstep(0.0, 0.25, gv.y) * smoothstep(1.0, 0.35, gv.y);
  return drop * step(0.42, rnd);
}

@fragment
fn mainFrag(@location(0) vUV: vec2<f32>) -> @location(0) vec4<f32> {
  let uv = vUV;
  let uTime = weatherUniforms.uTime;
  let uWeatherMode = weatherUniforms.uWeatherMode;
  let uTorchActive = weatherUniforms.uTorchActive;
  let uAspect = weatherUniforms.uAspect;
  let tint = weatherUniforms.uTintColor;
  let heroUV = weatherUniforms.uHeroUV;
  let uTiltShift = weatherUniforms.uTiltShift;
  let uInterference = weatherUniforms.uInterference;

  var outRgb = tint.rgb;
  var outAlpha = tint.a;

  if (uTorchActive > 0.5) {
    let diff = (uv - heroUV) * vec2<f32>(uAspect, 1.0);
    let dist = length(diff);
    let flicker = 0.94 + 0.06 * sin(uTime * 11.3) * cos(uTime * 7.1);
    let torchMask = smoothstep(0.42 * flicker, 0.05, dist);
    outAlpha = outAlpha * (1.0 - torchMask * 0.85);
    let warmGlow = vec3<f32>(1.0, 0.68, 0.30) * torchMask * 0.14;
    outRgb = outRgb * outAlpha + warmGlow;
    outAlpha = clamp(outAlpha + torchMask * 0.08, 0.0, 0.92);
  } else {
    outRgb = outRgb * outAlpha;
  }

  if (uWeatherMode >= 0.5 && uWeatherMode < 1.5) {
    let cloud = fbm(uv * vec2<f32>(3.5, 2.5) + vec2<f32>(uTime * 0.04, uTime * 0.015));
    let a = cloud * 0.14;
    outRgb = outRgb + vec3<f32>(0.14, 0.17, 0.22) * a;
    outAlpha = clamp(outAlpha + a, 0.0, 0.85);
  } else if (uWeatherMode >= 1.5 && uWeatherMode < 3.5) {
    let isStorm = step(2.5, uWeatherMode);
    let r1 = rainLayer(uv, 46.0, 3.8 + isStorm * 1.4, 9.0 + isStorm * 5.0, uTime);
    let r2 = rainLayer(uv + vec2<f32>(0.37, 0.19), 74.0, 5.1 + isStorm * 1.6, 13.0 + isStorm * 6.0, uTime) * 0.65;
    let streaks = clamp(r1 + r2, 0.0, 1.0);
    let rainAlpha = streaks * (0.38 + isStorm * 0.18);
    outRgb = outRgb + vec3<f32>(0.72, 0.84, 0.98) * rainAlpha;
    outAlpha = clamp(outAlpha + rainAlpha, 0.0, 0.9);

    // Wet-ground specular puddle sheen & raindrop ripple highlights
    let puddleMask = smoothstep(0.56, 0.78, fbm(uv * vec2<f32>(7.5, 5.2)));
    let ripple = sin(length(fract(uv * vec2<f32>(18.0, 12.0)) - vec2<f32>(0.5)) * 34.0 - uTime * 9.5) * 0.5 + 0.5;
    let sheen = puddleMask * (0.07 + 0.05 * ripple) * (1.0 + isStorm * 0.4);
    outRgb = outRgb + vec3<f32>(0.62, 0.74, 0.92) * sheen;
    outAlpha = clamp(outAlpha + sheen * 0.5, 0.0, 0.9);

    if (isStorm > 0.5) {
      let flashPhase = fract(uTime * 0.14);
      let bolt = smoothstep(0.0, 0.015, flashPhase) * (1.0 - smoothstep(0.015, 0.06, flashPhase));
      let bolt2 = smoothstep(0.07, 0.08, flashPhase) * (1.0 - smoothstep(0.08, 0.11, flashPhase)) * 0.6;
      let flash = (bolt + bolt2) * 0.38;
      outRgb = outRgb + vec3<f32>(0.85, 0.92, 1.0) * flash;
      outAlpha = clamp(outAlpha + flash, 0.0, 0.92);
    }
  } else if (uWeatherMode >= 3.5) {
    let m1 = fbm(uv * vec2<f32>(3.2, 2.2) + vec2<f32>(uTime * 0.055, -uTime * 0.02));
    let m2 = fbm(uv * vec2<f32>(6.0, 4.0) - vec2<f32>(uTime * 0.035, uTime * 0.025));
    let mist = clamp((m1 * 0.65 + m2 * 0.45) * 0.52, 0.0, 0.56);
    outRgb = outRgb + vec3<f32>(0.66, 0.72, 0.76) * mist;
    outAlpha = clamp(outAlpha + mist, 0.0, 0.85);
  }

  // Subtle cinematic peripheral vignette when atmospheric tint is active
  if (tint.a > 0.05) {
    let centered = (uv - vec2<f32>(0.5)) * vec2<f32>(uAspect * 0.65, 1.0);
    let vig = smoothstep(0.48, 0.96, length(centered)) * 0.16 * clamp(tint.a * 2.5, 0.0, 1.0);
    outRgb = outRgb + vec3<f32>(0.01, 0.02, 0.05) * vig;
    outAlpha = clamp(outAlpha + vig, 0.0, 0.92);
  }

  if (uTiltShift > 0.01) {
    let edgeBand = max(smoothstep(0.16, 0.0, uv.y), smoothstep(0.84, 1.0, uv.y));
    let dofHaze = edgeBand * uTiltShift * 0.22;
    outRgb = outRgb + vec3<f32>(0.04, 0.035, 0.05) * dofHaze;
    outAlpha = clamp(outAlpha + dofHaze, 0.0, 0.92);
  }

  if (abs(uInterference) > 0.05) {
    let diff = (uv - heroUV) * vec2<f32>(uAspect, 1.0);
    let dist = length(diff);
    let ring = smoothstep(0.24, 0.09, dist) * smoothstep(0.02, 0.09, dist);
    let wave = sin(dist * 72.0 - uTime * 8.5) * 0.5 + 0.5;
    let pulse = ring * (0.04 + 0.06 * wave) * min(1.0, abs(uInterference));
    let auraColor = select(vec3<f32>(0.32, 0.86, 1.0), vec3<f32>(0.68, 0.36, 1.0), uInterference > 0.0);
    outRgb = outRgb + auraColor * pulse;
    outAlpha = clamp(outAlpha + pulse * 0.45, 0.0, 0.92);
  }

  return vec4<f32>(outRgb, outAlpha);
}
`

const PHASE_TINTS: Record<AtmospherePhaseKind, readonly [number, number, number, number]> = {
  day: [0, 0, 0, 0],
  dawn: [0.95, 0.58, 0.32, 0.14],
  dusk: [0.88, 0.42, 0.22, 0.22],
  night: [0.06, 0.10, 0.26, 0.48],
  dungeon: [0.04, 0.03, 0.05, 0.24],
}

const WEATHER_MODE_INDEX: Record<AtmosphereWeatherKind, number> = {
  clear: 0,
  overcast: 1,
  rain: 2,
  storm: 3,
  fog: 4,
}

/**
 * Full-screen PixiJS v8 GPU shader mesh rendering procedural weather, day/night grading,
 * and dynamic flickering torchlight on WebGPU (WGSL) and WebGL2 (GLSL).
 */
export class WeatherAtmosphereOverlay {
  readonly mesh: PIXI.Mesh<PIXI.MeshGeometry, PIXI.Shader>
  private readonly uniforms: PIXI.UniformGroup
  private readonly tintBuf = new Float32Array([0, 0, 0, 0])
  private readonly heroUvBuf = new Float32Array([0.5, 0.5])
  private clockSec = 0
  private active = false

  constructor(stage: PIXI.Container) {
    const geometry = new PIXI.MeshGeometry({
      positions: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    this.uniforms = new PIXI.UniformGroup({
      uTime: { value: 0, type: 'f32' },
      uWeatherMode: { value: 0, type: 'f32' },
      uTorchActive: { value: 0, type: 'f32' },
      uAspect: { value: 16 / 9, type: 'f32' },
      uTintColor: { value: this.tintBuf, type: 'vec4<f32>' },
      uHeroUV: { value: this.heroUvBuf, type: 'vec2<f32>' },
      uTiltShift: { value: 0, type: 'f32' },
      uInterference: { value: 0, type: 'f32' },
    })
    const shader = new PIXI.Shader({
      glProgram: PIXI.GlProgram.from({
        vertex: GLSL_VERTEX,
        fragment: GLSL_FRAGMENT,
        name: 'arcanum-weather-atmosphere-gl',
      }),
      gpuProgram: PIXI.GpuProgram.from({
        vertex: { source: WGSL_SHADER, entryPoint: 'mainVert' },
        fragment: { source: WGSL_SHADER, entryPoint: 'mainFrag' },
        name: 'arcanum-weather-atmosphere-gpu',
      }),
      resources: { weatherUniforms: this.uniforms },
    })
    this.mesh = new PIXI.Mesh({ geometry, shader })
    this.mesh.label = 'arcanum-gpu-weather-atmosphere'
    this.mesh.zIndex = 1000000
    this.mesh.eventMode = 'none'
    this.mesh.visible = false
    stage.addChild(this.mesh)
  }

  configure(opts: {
    readonly phase: AtmospherePhaseKind
    readonly weather: AtmosphereWeatherKind
    readonly torchActive: boolean
    readonly screenWidth: number
    readonly screenHeight: number
    readonly heroScreenX?: number
    readonly heroScreenY?: number
    readonly tiltShiftStrength?: number
    readonly interferenceSigned?: number
  }): void {
    const w = Math.max(1, opts.screenWidth)
    const h = Math.max(1, opts.screenHeight)
    if (this.mesh.scale.x !== w || this.mesh.scale.y !== h) {
      this.mesh.scale.set(w, h)
    }
    const weatherIdx = WEATHER_MODE_INDEX[opts.weather] ?? 0
    const tint = PHASE_TINTS[opts.phase] ?? PHASE_TINTS.day
    const tiltShift = Math.max(0, Math.min(1, opts.tiltShiftStrength ?? 0))
    const interference = Math.max(-1, Math.min(1, opts.interferenceSigned ?? 0))
    const torchNum = opts.torchActive ? 1 : 0
    const aspect = w / h
    const heroU = Math.max(0.05, Math.min(0.95, (opts.heroScreenX ?? w * 0.5) / w))
    const heroV = Math.max(0.05, Math.min(0.95, (opts.heroScreenY ?? h * 0.5) / h))

    const u = this.uniforms.uniforms
    let dirty = false
    if (u.uWeatherMode !== weatherIdx) {
      u.uWeatherMode = weatherIdx
      dirty = true
    }
    if (u.uTorchActive !== torchNum) {
      u.uTorchActive = torchNum
      dirty = true
    }
    if (Math.abs((u.uAspect as number) - aspect) > 1e-4) {
      u.uAspect = aspect
      dirty = true
    }
    if (
      this.tintBuf[0] !== tint[0] ||
      this.tintBuf[1] !== tint[1] ||
      this.tintBuf[2] !== tint[2] ||
      this.tintBuf[3] !== tint[3]
    ) {
      this.tintBuf[0] = tint[0]
      this.tintBuf[1] = tint[1]
      this.tintBuf[2] = tint[2]
      this.tintBuf[3] = tint[3]
      dirty = true
    }
    if (Math.abs(this.heroUvBuf[0]! - heroU) > 1e-3 || Math.abs(this.heroUvBuf[1]! - heroV) > 1e-3) {
      this.heroUvBuf[0] = heroU
      this.heroUvBuf[1] = heroV
      dirty = true
    }
    if (u.uTiltShift !== tiltShift) {
      u.uTiltShift = tiltShift
      dirty = true
    }
    if (u.uInterference !== interference) {
      u.uInterference = interference
      dirty = true
    }
    if (dirty) {
      this.uniforms.update()
    }
    this.active =
      weatherIdx > 0 || tint[3] > 0.001 || opts.torchActive || tiltShift > 0.01 || Math.abs(interference) > 0.05
    this.mesh.visible = this.active
  }

  tick(dtMs: number): void {
    if (!this.active || this.mesh.destroyed) return
    const safeDt = Number.isFinite(dtMs) ? Math.min(100, Math.max(0, dtMs)) : 16.67
    this.clockSec += safeDt / 1000
    this.uniforms.uniforms.uTime = this.clockSec
  }

  destroy(): void {
    if (!this.mesh.destroyed) this.mesh.destroy()
  }
}
