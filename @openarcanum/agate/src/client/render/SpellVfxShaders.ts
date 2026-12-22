// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * World-Space WebGPU (WGSL) + WebGL2 (GLSL ES 3.0) Procedural Spell & Combat VFX Engine.
 *
 * Renders GPU-accelerated, additive-blended isometric spell bursts, travelling elemental
 * projectiles/beams, persistent ground hazards (Wall of Fire/Force/Stone, Entangle),
 * and maintained spell auras directly inside the PixiJS v8 world viewport with zero
 * DOM overlay overhead.
 */
import * as PIXI from 'pixi.js'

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
uniform float uProgress;
uniform float uMode;
uniform float uSeed;
uniform vec4 uColorA;
uniform vec4 uColorB;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p *= 2.04;
    amp *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUV;
  vec2 c = uv * 2.0 - 1.0;
  float r = length(c);
  float ang = atan(c.y, c.x);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (uMode < 0.5) {
    // Mode 0: Elemental Burst & Expanding Shockwave
    float p = clamp(uProgress, 0.0, 1.0);
    float fade = (1.0 - p) * smoothstep(0.0, 0.08, p);
    float n = fbm(c * 3.5 + vec2(uTime * 2.2 + uSeed, -uTime * 1.8));
    float ringR = mix(0.12, 0.92, pow(p, 0.65));
    float ring = exp(-pow((r - ringR + (n - 0.5) * 0.16) * 8.5, 2.0));
    float core = exp(-r * r * mix(5.0, 14.0, p)) * (1.0 - p * 0.7);
    float rays = pow(max(0.0, 0.5 + 0.5 * sin(ang * 10.0 + uTime * 6.0 + n * 4.0)), 3.0) * smoothstep(1.0, 0.1, r) * (1.0 - p);
    float intensity = (core * 1.45 + ring * 1.25 + rays * 0.65) * fade * smoothstep(1.02, 0.72, r);
    col = mix(uColorB.rgb, uColorA.rgb, clamp(core + ring * 0.6, 0.0, 1.0)) + vec3(1.0, 0.96, 0.88) * core * 0.7;
    alpha = clamp(intensity, 0.0, 1.0);
  } else if (uMode < 1.5) {
    // Mode 1: Travelling Elemental Bolt / Beam
    float p = clamp(uProgress, 0.0, 1.0);
    float head = mix(0.06, 0.96, p);
    float tailLen = 0.42;
    float along = smoothstep(head - tailLen, head, uv.x) * (1.0 - smoothstep(head, head + 0.08, uv.x));
    float jitter = (noise(vec2(uv.x * 16.0 - uTime * 18.0, uSeed * 7.0)) - 0.5) * 0.34;
    float d = abs((uv.y - 0.5) * 2.0 + jitter * (1.0 - smoothstep(head - 0.05, head + 0.02, uv.x)));
    float core = exp(-d * d * 18.0);
    float glow = exp(-d * d * 3.5);
    float headFlash = exp(-pow((uv.x - head) * 14.0, 2.0) - pow((uv.y - 0.5) * 6.0, 2.0));
    float intensity = (core * 1.5 + glow * 0.7) * along + headFlash * 1.6;
    float fade = 1.0 - smoothstep(0.85, 1.0, p);
    col = mix(uColorB.rgb, uColorA.rgb, clamp(core + headFlash, 0.0, 1.0)) + vec3(1.0) * (core * 0.55 + headFlash * 0.7);
    alpha = clamp(intensity * fade, 0.0, 1.0);
  } else if (uMode < 2.5) {
    // Mode 2: Persistent Ground Hazard (Wall of Fire / Force / Entangle)
    float p = clamp(uProgress, 0.0, 1.0);
    float fade = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.88, 1.0, p));
    vec2 isoC = vec2(c.x, c.y * 1.45);
    float ir = length(isoC);
    float swirl = fbm(vec2(ang * 2.0 + uTime * 2.4, ir * 4.5 - uTime * 3.2 + uSeed));
    float flames = smoothstep(0.95, 0.18, ir) * (0.45 + 0.85 * swirl);
    float rim = exp(-pow((ir - 0.72 + (swirl - 0.5) * 0.14) * 7.0, 2.0));
    float intensity = (flames * 0.95 + rim * 1.1) * fade;
    col = mix(uColorB.rgb, uColorA.rgb, clamp(swirl + rim * 0.5, 0.0, 1.0)) + vec3(1.0, 0.9, 0.7) * rim * 0.35;
    alpha = clamp(intensity, 0.0, 0.92);
  } else {
    // Mode 3: Maintained Spell Aura Ellipse (under caster's feet)
    vec2 isoC = vec2(c.x, c.y * 1.65);
    float ir = length(isoC);
    float pulse = 0.82 + 0.18 * sin(uTime * 3.6 + uSeed);
    float runes = 0.55 + 0.45 * sin(ang * 8.0 - uTime * 2.6);
    float ring1 = exp(-pow((ir - 0.74) * 11.0, 2.0)) * (0.7 + 0.35 * runes);
    float ring2 = exp(-pow((ir - 0.52) * 14.0, 2.0)) * 0.45;
    float fill = smoothstep(0.82, 0.0, ir) * 0.22;
    float intensity = (ring1 + ring2 + fill) * pulse * smoothstep(1.0, 0.84, ir);
    col = mix(uColorB.rgb, uColorA.rgb, clamp(ring1 + 0.35, 0.0, 1.0));
    alpha = clamp(intensity, 0.0, 0.88);
  }

  finalColor = vec4(col * alpha, alpha);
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

struct VfxUniforms {
  uTime: f32,
  uProgress: f32,
  uMode: f32,
  uSeed: f32,
  uColorA: vec4<f32>,
  uColorB: vec4<f32>,
};

@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(1) @binding(0) var<uniform> localUniforms: LocalUniforms;
@group(2) @binding(0) var<uniform> vfxUniforms: VfxUniforms;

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
  var p = fract(p_in * vec2<f32>(123.34, 456.21));
  p = p + vec2<f32>(dot(p, p + vec2<f32>(45.32)));
  return fract(p.x * p.y);
}

fn noise(p: vec2<f32>) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (vec2<f32>(3.0) - 2.0 * f);
  let a = hash21(i);
  let b = hash21(i + vec2<f32>(1.0, 0.0));
  let c = hash21(i + vec2<f32>(0.0, 1.0));
  let d = hash21(i + vec2<f32>(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

fn fbm(p_in: vec2<f32>) -> f32 {
  var p = p_in;
  var v = 0.0;
  var amp = 0.5;
  for (var i = 0; i < 4; i = i + 1) {
    v = v + amp * noise(p);
    p = p * 2.04;
    amp = amp * 0.5;
  }
  return v;
}

@fragment
fn mainFrag(@location(0) vUV: vec2<f32>) -> @location(0) vec4<f32> {
  let uv = vUV;
  let c = uv * 2.0 - vec2<f32>(1.0);
  let r = length(c);
  let ang = atan2(c.y, c.x);
  var col = vec3<f32>(0.0);
  var alpha = 0.0;

  let uTime = vfxUniforms.uTime;
  let uProgress = vfxUniforms.uProgress;
  let uMode = vfxUniforms.uMode;
  let uSeed = vfxUniforms.uSeed;
  let colorA = vfxUniforms.uColorA.rgb;
  let colorB = vfxUniforms.uColorB.rgb;

  if (uMode < 0.5) {
    let p = clamp(uProgress, 0.0, 1.0);
    let fade = (1.0 - p) * smoothstep(0.0, 0.08, p);
    let n = fbm(c * 3.5 + vec2<f32>(uTime * 2.2 + uSeed, -uTime * 1.8));
    let ringR = mix(0.12, 0.92, pow(p, 0.65));
    let ring = exp(-pow((r - ringR + (n - 0.5) * 0.16) * 8.5, 2.0));
    let core = exp(-r * r * mix(5.0, 14.0, p)) * (1.0 - p * 0.7);
    let rays = pow(max(0.0, 0.5 + 0.5 * sin(ang * 10.0 + uTime * 6.0 + n * 4.0)), 3.0) * smoothstep(1.0, 0.1, r) * (1.0 - p);
    let intensity = (core * 1.45 + ring * 1.25 + rays * 0.65) * fade * smoothstep(1.02, 0.72, r);
    col = mix(colorB, colorA, clamp(core + ring * 0.6, 0.0, 1.0)) + vec3<f32>(1.0, 0.96, 0.88) * core * 0.7;
    alpha = clamp(intensity, 0.0, 1.0);
  } else if (uMode < 1.5) {
    let p = clamp(uProgress, 0.0, 1.0);
    let head = mix(0.06, 0.96, p);
    let tailLen = 0.42;
    let along = smoothstep(head - tailLen, head, uv.x) * (1.0 - smoothstep(head, head + 0.08, uv.x));
    let jitter = (noise(vec2<f32>(uv.x * 16.0 - uTime * 18.0, uSeed * 7.0)) - 0.5) * 0.34;
    let d = abs((uv.y - 0.5) * 2.0 + jitter * (1.0 - smoothstep(head - 0.05, head + 0.02, uv.x)));
    let core = exp(-d * d * 18.0);
    let glow = exp(-d * d * 3.5);
    let headFlash = exp(-pow((uv.x - head) * 14.0, 2.0) - pow((uv.y - 0.5) * 6.0, 2.0));
    let intensity = (core * 1.5 + glow * 0.7) * along + headFlash * 1.6;
    let fade = 1.0 - smoothstep(0.85, 1.0, p);
    col = mix(colorB, colorA, clamp(core + headFlash, 0.0, 1.0)) + vec3<f32>(1.0) * (core * 0.55 + headFlash * 0.7);
    alpha = clamp(intensity * fade, 0.0, 1.0);
  } else if (uMode < 2.5) {
    let p = clamp(uProgress, 0.0, 1.0);
    let fade = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.88, 1.0, p));
    let isoC = vec2<f32>(c.x, c.y * 1.45);
    let ir = length(isoC);
    let swirl = fbm(vec2<f32>(ang * 2.0 + uTime * 2.4, ir * 4.5 - uTime * 3.2 + uSeed));
    let flames = smoothstep(0.95, 0.18, ir) * (0.45 + 0.85 * swirl);
    let rim = exp(-pow((ir - 0.72 + (swirl - 0.5) * 0.14) * 7.0, 2.0));
    let intensity = (flames * 0.95 + rim * 1.1) * fade;
    col = mix(colorB, colorA, clamp(swirl + rim * 0.5, 0.0, 1.0)) + vec3<f32>(1.0, 0.9, 0.7) * rim * 0.35;
    alpha = clamp(intensity, 0.0, 0.92);
  } else {
    let isoC = vec2<f32>(c.x, c.y * 1.65);
    let ir = length(isoC);
    let pulse = 0.82 + 0.18 * sin(uTime * 3.6 + uSeed);
    let runes = 0.55 + 0.45 * sin(ang * 8.0 - uTime * 2.6);
    let ring1 = exp(-pow((ir - 0.74) * 11.0, 2.0)) * (0.7 + 0.35 * runes);
    let ring2 = exp(-pow((ir - 0.52) * 14.0, 2.0)) * 0.45;
    let fill = smoothstep(0.82, 0.0, ir) * 0.22;
    let intensity = (ring1 + ring2 + fill) * pulse * smoothstep(1.0, 0.84, ir);
    col = mix(colorB, colorA, clamp(ring1 + 0.35, 0.0, 1.0));
    alpha = clamp(intensity, 0.0, 0.88);
  }

  return vec4<f32>(col * alpha, alpha);
}
`

let sharedGlProgram: PIXI.GlProgram | null = null
let sharedGpuProgram: PIXI.GpuProgram | null = null
let sharedQuadGeometry: PIXI.MeshGeometry | null = null

function getSharedPrograms() {
  if (!sharedGlProgram) {
    sharedGlProgram = PIXI.GlProgram.from({
      vertex: GLSL_VERTEX,
      fragment: GLSL_FRAGMENT,
      name: 'arcanum-spell-vfx-gl',
    })
  }
  if (!sharedGpuProgram) {
    sharedGpuProgram = PIXI.GpuProgram.from({
      vertex: { source: WGSL_SHADER, entryPoint: 'mainVert' },
      fragment: { source: WGSL_SHADER, entryPoint: 'mainFrag' },
      name: 'arcanum-spell-vfx-gpu',
    })
  }
  if (!sharedQuadGeometry) {
    sharedQuadGeometry = new PIXI.MeshGeometry({
      positions: new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]),
      uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
  }
  return { glProgram: sharedGlProgram, gpuProgram: sharedGpuProgram, geometry: sharedQuadGeometry }
}

export function hexToRgbaArray(hex: string | number): Float32Array {
  let num = 0xffffff
  if (typeof hex === 'number') {
    num = hex & 0xffffff
  } else {
    const clean = hex.trim().replace(/^#/, '')
    if (/^[0-9a-f]{6}$/i.test(clean)) num = parseInt(clean, 16)
    else if (/^[0-9a-f]{3}$/i.test(clean)) {
      num = parseInt(clean[0]! + clean[0]! + clean[1]! + clean[1]! + clean[2]! + clean[2]!, 16)
    }
  }
  return new Float32Array([((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255, 1])
}

interface ActiveVfxEntry {
  readonly mesh: PIXI.Mesh<PIXI.MeshGeometry, PIXI.Shader>
  readonly uniforms: PIXI.UniformGroup
  elapsedMs: number
  readonly durationMs: number
  readonly persistent: boolean
}

/**
 * Manages world-space GPU shader VFX meshes inside the isometric PixiJS viewport.
 */
export class SpellVfxManager {
  readonly container: PIXI.Container
  private readonly active: ActiveVfxEntry[] = []
  private readonly keyed = new Map<string, ActiveVfxEntry>()
  private clockSec = 0
  private seedSeq = 1

  constructor(parent: PIXI.Container) {
    this.container = new PIXI.Container()
    this.container.label = 'arcanum-gpu-spell-vfx'
    this.container.zIndex = 999999
    this.container.eventMode = 'none'
    parent.addChild(this.container)
  }

  private createMesh(mode: number, colorA: string | number, colorB: string | number): {
    mesh: PIXI.Mesh<PIXI.MeshGeometry, PIXI.Shader>
    uniforms: PIXI.UniformGroup
  } {
    const { glProgram, gpuProgram, geometry } = getSharedPrograms()
    const uniforms = new PIXI.UniformGroup({
      uTime: { value: this.clockSec, type: 'f32' },
      uProgress: { value: 0, type: 'f32' },
      uMode: { value: mode, type: 'f32' },
      uSeed: { value: (this.seedSeq++ * 1.37) % 97.0, type: 'f32' },
      uColorA: { value: hexToRgbaArray(colorA), type: 'vec4<f32>' },
      uColorB: { value: hexToRgbaArray(colorB), type: 'vec4<f32>' },
    })
    const shader = new PIXI.Shader({
      glProgram,
      gpuProgram,
      resources: { vfxUniforms: uniforms },
    })
    const mesh = new PIXI.Mesh({ geometry, shader })
    mesh.blendMode = 'add'
    this.container.addChild(mesh)
    return { mesh, uniforms }
  }

  /** Spawns an expanding procedural elemental burst/shockwave at isometric world `(x, y)`. */
  spawnBurst(
    worldX: number,
    worldY: number,
    radiusPx: number,
    colorA: string | number,
    colorB: string | number,
    durationMs = 520,
  ): void {
    const { mesh, uniforms } = this.createMesh(0, colorA, colorB)
    mesh.position.set(worldX, worldY)
    mesh.scale.set(radiusPx * 2, radiusPx * 2)
    this.active.push({ mesh, uniforms, elapsedMs: 0, durationMs, persistent: false })
  }

  /** Spawns a travelling GPU shader elemental bolt/beam from `(fromX, fromY)` to `(toX, toY)`. */
  spawnProjectile(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    colorA: string | number,
    colorB: string | number,
    durationMs = 280,
    thicknessPx = 38,
  ): void {
    const dx = toX - fromX
    const dy = toY - fromY
    const len = Math.max(24, Math.hypot(dx, dy))
    const { mesh, uniforms } = this.createMesh(1, colorA, colorB)
    mesh.position.set((fromX + toX) * 0.5, (fromY + toY) * 0.5)
    mesh.rotation = Math.atan2(dy, dx)
    mesh.scale.set(len, thicknessPx)
    this.active.push({ mesh, uniforms, elapsedMs: 0, durationMs, persistent: false })
  }

  /** Spawns a persistent ground-plane hazard (Wall of Fire, Wall of Force, Entangle). */
  spawnGroundHazard(
    id: string,
    worldX: number,
    worldY: number,
    radiusPx: number,
    colorA: string | number,
    colorB: string | number,
    durationMs = 8000,
  ): void {
    this.removeKeyed(id)
    const { mesh, uniforms } = this.createMesh(2, colorA, colorB)
    mesh.position.set(worldX, worldY)
    mesh.scale.set(radiusPx * 2.2, radiusPx * 1.45)
    const entry: ActiveVfxEntry = { mesh, uniforms, elapsedMs: 0, durationMs, persistent: false }
    this.active.push(entry)
    this.keyed.set(id, entry)
  }

  /** Creates or updates a persistent maintained spell aura ellipse under an actor's feet. */
  syncAura(
    id: string,
    worldX: number,
    worldY: number,
    colorA: string | number,
    colorB: string | number,
    radiusPx = 56,
  ): void {
    let entry = this.keyed.get(id)
    if (!entry) {
      const { mesh, uniforms } = this.createMesh(3, colorA, colorB)
      entry = { mesh, uniforms, elapsedMs: 0, durationMs: 1, persistent: true }
      this.active.push(entry)
      this.keyed.set(id, entry)
    }
    entry.mesh.position.set(worldX, worldY)
    entry.mesh.scale.set(radiusPx * 2, radiusPx * 1.25)
    entry.uniforms.uniforms.uColorA = hexToRgbaArray(colorA)
    entry.uniforms.uniforms.uColorB = hexToRgbaArray(colorB)
  }

  clearAura(id: string): void {
    this.removeKeyed(id)
  }

  private removeKeyed(id: string): void {
    const existing = this.keyed.get(id)
    if (!existing) return
    this.keyed.delete(id)
    const idx = this.active.indexOf(existing)
    if (idx >= 0) this.active.splice(idx, 1)
    existing.mesh.destroy()
  }

  /** Advances all active GPU shader uniforms by `dtMs` and prunes finished effects. */
  tick(dtMs: number): void {
    const safeDt = Number.isFinite(dtMs) ? Math.min(100, Math.max(0, dtMs)) : 16.67
    this.clockSec += safeDt / 1000
    for (let i = this.active.length - 1; i >= 0; i--) {
      const item = this.active[i]!
      item.uniforms.uniforms.uTime = this.clockSec
      if (item.persistent) continue
      item.elapsedMs += safeDt
      const progress = Math.min(1, item.elapsedMs / Math.max(1, item.durationMs))
      item.uniforms.uniforms.uProgress = progress
      if (item.elapsedMs >= item.durationMs) {
        this.active.splice(i, 1)
        for (const [k, v] of this.keyed) {
          if (v === item) {
            this.keyed.delete(k)
            break
          }
        }
        item.mesh.destroy()
      }
    }
  }

  destroy(): void {
    for (const item of this.active) {
      item.mesh.destroy()
    }
    this.active.length = 0
    this.keyed.clear()
    this.container.destroy()
  }
}
