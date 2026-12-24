// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Hardware-Instanced Single-Draw WebGPU (WGSL) + WebGL2 (GLSL ES 3.0) Procedural Spell & Combat VFX Engine.
 *
 * Architecture & GPU Optimizations:
 *  - Batches up to `MAX_VFX_INSTANCES = 512` concurrent spells, lightning arcs, projectiles, ground hazards,
 *    auras, soul vortices, divine pillars, frost bursts, earthen spikes, and force domes into ONE single
 *    hardware-instanced `drawIndexed(6, visibleCount)` draw call (`1` shader bind, `1` bind group, `1` `32 KiB`
 *    interleaved `Float32Array` buffer upload per frame).
 *  - Zero per-spawn or per-frame heap/GC allocations: fixed SoA slot pool + free-list recycling (`0` `new Mesh`,
 *    `0` `new Shader`, `0` `new UniformGroup`, `0` `mesh.destroy()`).
 *  - Fast 2-octave analytical procedural noise (`noise2`) + camera frustum culling (`setViewportBounds`).
 *  - Covers all 16 Arcanum spell colleges (80 spells), crafted grenades/traps, firearms, bows, and pagan blessings
 *    across 10 distinct procedural shader archetypes (`0..9`).
 */
import * as PIXI from 'pixi.js'
import { rendererProfile } from '../../shared/profiler/runtime'

export const MAX_VFX_INSTANCES = 512
const FLOATS_PER_INSTANCE = 16
const INSTANCE_STRIDE_BYTES = FLOATS_PER_INSTANCE * 4 // 64 bytes

/**
 * 10 Procedural Arcanum GPU Shader Archetypes (`0..9`):
 *  0 = Elemental Burst / Fireflash Explosion Plume
 *  1 = Travelling Arcane / Fireball Comet Projectile
 *  2 = Jagged Multi-Branch Electric Fork / Tesla Lightning Arc
 *  3 = Isometric Swirling Ground Hazard (Wall of Fire / Poison Vapours / Acid)
 *  4 = Counter-Rotating Isometric Arcane Rune Aura Ring (Maintained Spells)
 *  5 = Spiraling Necromantic Soul Drain Vortex & Dark Tendrils (Harm / Quench Life / Summon Undead)
 *  6 = Vertical Celestial Divine / Resurrection Pillar & Rising Motes (Heal / Resurrect / Blessings)
 *  7 = 6-Point Hexagonal Crystalline Frost & Ice Nova (Squall of Ice / Body of Water)
 *  8 = 8-Point Radial Earthen Stone Spikes & Entangling Thorns (Entangle / Wall of Stone / Spike Trap)
 *  9 = Hexagonal Refractive Force Dome / Reflection Shield / Teleport & Disintegrate Warp
 */
export const enum VfxArchetype {
  Burst = 0,
  Bolt = 1,
  Lightning = 2,
  GroundHazard = 3,
  RuneAura = 4,
  NecroVortex = 5,
  DivinePillar = 6,
  FrostNova = 7,
  EarthSpikes = 8,
  ForceDome = 9,
}

export interface SpellArchetypeProfile {
  readonly casterArchetype: VfxArchetype
  readonly projectileArchetype: VfxArchetype
  readonly impactArchetype: VfxArchetype
  readonly hazardArchetype: VfxArchetype
}

/** Deterministically maps all 16 Arcanum spell colleges (80 spells) & combat devices to their GPU shader archetypes. */
export function resolveSpellVfxArchetypeProfile(
  college?: string | null,
  spellName?: string | null,
): SpellArchetypeProfile {
  const col = (college ?? '').trim().toLowerCase()
  const name = (spellName ?? '').trim().toLowerCase()

  // Exact spell / device overrides first (rules/spelleyecandy.mes fidelity)
  if (/jolt|bolt of lightning|lightning|shock|tesla|electro|tempest/i.test(name)) {
    return {
      casterArchetype: VfxArchetype.RuneAura,
      projectileArchetype: VfxArchetype.Lightning,
      impactArchetype: VfxArchetype.Burst,
      hazardArchetype: VfxArchetype.RuneAura,
    }
  }
  if (/squall of ice|ice|frost|freeze|blizzard/i.test(name)) {
    return {
      casterArchetype: VfxArchetype.FrostNova,
      projectileArchetype: VfxArchetype.Bolt,
      impactArchetype: VfxArchetype.FrostNova,
      hazardArchetype: VfxArchetype.FrostNova,
    }
  }
  if (/entangle|wall of stone|flesh to stone|stone throw|spike trap|bear trap|quake/i.test(name)) {
    return {
      casterArchetype: VfxArchetype.EarthSpikes,
      projectileArchetype: VfxArchetype.Bolt,
      impactArchetype: VfxArchetype.EarthSpikes,
      hazardArchetype: VfxArchetype.EarthSpikes,
    }
  }
  if (/resurrect|heal|sanctuary|halt poison|blessing|major healing|minor healing/i.test(name)) {
    return {
      casterArchetype: VfxArchetype.RuneAura,
      projectileArchetype: VfxArchetype.Bolt,
      impactArchetype: VfxArchetype.DivinePillar,
      hazardArchetype: VfxArchetype.RuneAura,
    }
  }
  if (/harm|quench life|conjure spirit|undead|hellgate|nightmare|drain/i.test(name)) {
    return {
      casterArchetype: VfxArchetype.NecroVortex,
      projectileArchetype: VfxArchetype.Bolt,
      impactArchetype: VfxArchetype.NecroVortex,
      hazardArchetype: VfxArchetype.NecroVortex,
    }
  }
  if (/shield of protection|reflection shield|dweomer|wall of force|disintegrate|teleport|unseen force/i.test(name)) {
    const isBeam = /disintegrate|lightning/i.test(name)
    return {
      casterArchetype: VfxArchetype.ForceDome,
      projectileArchetype: isBeam ? VfxArchetype.Lightning : VfxArchetype.Bolt,
      impactArchetype: VfxArchetype.ForceDome,
      hazardArchetype: VfxArchetype.ForceDome,
    }
  }
  if (/wall of fire|fire obstruction|poison|vapour|mustard|gas|cloud/i.test(name)) {
    return {
      casterArchetype: VfxArchetype.Burst,
      projectileArchetype: VfxArchetype.Bolt,
      impactArchetype: VfxArchetype.GroundHazard,
      hazardArchetype: VfxArchetype.GroundHazard,
    }
  }

  // College-wide defaults across all 16 colleges
  switch (col) {
    case 'fire':
      return {
        casterArchetype: VfxArchetype.Burst,
        projectileArchetype: VfxArchetype.Bolt,
        impactArchetype: VfxArchetype.Burst,
        hazardArchetype: VfxArchetype.GroundHazard,
      }
    case 'force':
    case 'air':
      return {
        casterArchetype: VfxArchetype.RuneAura,
        projectileArchetype: VfxArchetype.Lightning,
        impactArchetype: VfxArchetype.ForceDome,
        hazardArchetype: VfxArchetype.ForceDome,
      }
    case 'water':
      return {
        casterArchetype: VfxArchetype.FrostNova,
        projectileArchetype: VfxArchetype.Bolt,
        impactArchetype: VfxArchetype.FrostNova,
        hazardArchetype: VfxArchetype.GroundHazard,
      }
    case 'earth':
    case 'nature':
      return {
        casterArchetype: VfxArchetype.EarthSpikes,
        projectileArchetype: VfxArchetype.Bolt,
        impactArchetype: VfxArchetype.EarthSpikes,
        hazardArchetype: VfxArchetype.EarthSpikes,
      }
    case 'black-necromantic':
    case 'summoning':
      return {
        casterArchetype: VfxArchetype.NecroVortex,
        projectileArchetype: VfxArchetype.Bolt,
        impactArchetype: VfxArchetype.NecroVortex,
        hazardArchetype: VfxArchetype.NecroVortex,
      }
    case 'white-necromantic':
    case 'divination':
      return {
        casterArchetype: VfxArchetype.RuneAura,
        projectileArchetype: VfxArchetype.Bolt,
        impactArchetype: VfxArchetype.DivinePillar,
        hazardArchetype: VfxArchetype.RuneAura,
      }
    case 'conveyance':
    case 'temporal':
    case 'meta':
      return {
        casterArchetype: VfxArchetype.RuneAura,
        projectileArchetype: VfxArchetype.Bolt,
        impactArchetype: VfxArchetype.ForceDome,
        hazardArchetype: VfxArchetype.ForceDome,
      }
    case 'mental':
    case 'phantasm':
    case 'morph':
      return {
        casterArchetype: VfxArchetype.RuneAura,
        projectileArchetype: VfxArchetype.Bolt,
        impactArchetype: VfxArchetype.NecroVortex,
        hazardArchetype: VfxArchetype.RuneAura,
      }
    default:
      return {
        casterArchetype: VfxArchetype.Burst,
        projectileArchetype: VfxArchetype.Bolt,
        impactArchetype: VfxArchetype.Burst,
        hazardArchetype: VfxArchetype.GroundHazard,
      }
  }
}

const GLSL_VERTEX = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPosition;
layout(location = 1) in vec2 aUV;
layout(location = 2) in vec4 iTransform;
layout(location = 3) in vec4 iParams;
layout(location = 4) in vec4 iColorA;
layout(location = 5) in vec4 iColorB;

out vec2 vUV;
out vec4 vParams;
out vec4 vColorA;
out vec4 vColorB;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main() {
  vec2 scaled = aPosition * iTransform.zw;
  float cr = cos(iParams.x);
  float sr = sin(iParams.x);
  vec2 worldPos = vec2(
    scaled.x * cr - scaled.y * sr + iTransform.x,
    scaled.x * sr + scaled.y * cr + iTransform.y
  );
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(worldPos, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
  vParams = iParams;
  vColorA = iColorA;
  vColorB = iColorB;
}
`

const GLSL_FRAGMENT = `#version 300 es
precision highp float;

in vec2 vUV;
in vec4 vParams;
in vec4 vColorA;
in vec4 vColorB;
out vec4 finalColor;

uniform vec4 uGlobals;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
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

// Fast 2-octave procedural noise (halves fragment ALU cost vs 4-octave fBM under heavy spell overdraw)
float noise2(vec2 p) {
  return 0.666 * noise(p) + 0.334 * noise(p * 2.07 + vec2(17.1, 31.7));
}

void main() {
  float uTime = uGlobals.x;
  float p = clamp(vParams.y, 0.0, 1.0);
  int mode = int(floor(vParams.z + 0.5));
  float uSeed = vParams.w;
  vec3 colorA = vColorA.rgb;
  float gain = vColorA.a;
  vec3 colorB = vColorB.rgb;

  vec2 uv = vUV;
  vec2 c = uv * 2.0 - 1.0;
  float r = length(c);
  if (mode != 1 && mode != 2 && r > 1.05) {
    discard;
  }
  float ang = atan(c.y, c.x);
  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (mode == 0) {
    // 0: Elemental Burst / Fireflash Plume
    float fade = (1.0 - p) * smoothstep(0.0, 0.08, p);
    float n = noise2(c * 3.4 + vec2(uTime * 2.3 + uSeed, -uTime * 1.9));
    float ringR = mix(0.12, 0.92, pow(p, 0.65));
    float ring = exp(-pow((r - ringR + (n - 0.5) * 0.18) * 8.2, 2.0));
    float core = exp(-r * r * mix(4.8, 13.5, p)) * (1.0 - p * 0.68);
    float rays = pow(max(0.0, 0.5 + 0.5 * sin(ang * 10.0 + uTime * 6.0 + n * 3.8)), 3.0) * smoothstep(1.0, 0.1, r) * (1.0 - p);
    float intensity = (core * 1.45 + ring * 1.25 + rays * 0.65) * fade * smoothstep(1.02, 0.74, r);
    col = mix(colorB, colorA, clamp(core + ring * 0.6, 0.0, 1.0)) + vec3(1.0, 0.96, 0.88) * core * 0.65;
    alpha = clamp(intensity * gain, 0.0, 1.0);
  } else if (mode == 1) {
    // 1: Travelling Arcane / Fireball Comet Bolt
    float head = mix(0.06, 0.96, p);
    float along = smoothstep(head - 0.44, head, uv.x) * (1.0 - smoothstep(head, head + 0.08, uv.x));
    float jitter = (noise(vec2(uv.x * 14.0 - uTime * 16.0, uSeed * 7.0)) - 0.5) * 0.30;
    float d = abs((uv.y - 0.5) * 2.0 + jitter * (1.0 - smoothstep(head - 0.05, head + 0.02, uv.x)));
    float core = exp(-d * d * 18.0);
    float glow = exp(-d * d * 3.4);
    float headFlash = exp(-pow((uv.x - head) * 13.5, 2.0) - pow((uv.y - 0.5) * 5.8, 2.0));
    float intensity = ((core * 1.5 + glow * 0.7) * along + headFlash * 1.65) * (1.0 - smoothstep(0.86, 1.0, p));
    col = mix(colorB, colorA, clamp(core + headFlash, 0.0, 1.0)) + vec3(1.0) * (core * 0.55 + headFlash * 0.7);
    alpha = clamp(intensity * gain, 0.0, 1.0);
  } else if (mode == 2) {
    // 2: Jagged Multi-Branch Electric Fork / Tesla Arc
    float env = sin(p * 3.14159265);
    float reach = smoothstep(0.0, min(1.0, p * 2.4 + 0.15), uv.x);
    float jag1 = (noise2(vec2(uv.x * 22.0 - uTime * 34.0, uSeed * 11.3)) - 0.5) * 0.72;
    float jag2 = (noise(vec2(uv.x * 39.0 + uTime * 28.0, uSeed * 5.7 + 9.0)) - 0.5) * 0.85;
    float taper = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
    float d1 = abs((uv.y - 0.5) * 2.0 + jag1 * taper);
    float d2 = abs((uv.y - 0.5) * 2.0 + jag2 * taper * 1.15);
    float boltMain = exp(-d1 * d1 * 95.0) + exp(-d1 * d1 * 9.0) * 0.55;
    float boltFork = (exp(-d2 * d2 * 130.0) * 0.75 + exp(-d2 * d2 * 12.0) * 0.3) * step(0.22, uv.x);
    float intensity = (boltMain + boltFork) * env * reach;
    col = mix(colorB, colorA, clamp(boltMain, 0.0, 1.0)) + vec3(0.95, 0.98, 1.0) * exp(-d1 * d1 * 140.0);
    alpha = clamp(intensity * 1.35 * gain, 0.0, 1.0);
  } else if (mode == 3) {
    // 3: Persistent Isometric Swirling Ground Hazard (Wall of Fire / Poison Miasma)
    float fade = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.88, 1.0, p));
    vec2 isoC = vec2(c.x, c.y * 1.45);
    float ir = length(isoC);
    float swirl = noise2(vec2(ang * 2.0 + uTime * 2.4, ir * 4.5 - uTime * 3.2 + uSeed));
    float flames = smoothstep(0.96, 0.16, ir) * (0.45 + 0.88 * swirl);
    float rim = exp(-pow((ir - 0.72 + (swirl - 0.5) * 0.14) * 7.0, 2.0));
    float intensity = (flames * 0.95 + rim * 1.1) * fade;
    col = mix(colorB, colorA, clamp(swirl + rim * 0.5, 0.0, 1.0)) + vec3(1.0, 0.9, 0.7) * rim * 0.35;
    alpha = clamp(intensity * gain, 0.0, 0.92);
  } else if (mode == 4) {
    // 4: Counter-Rotating Isometric Arcane Rune Aura Ring
    vec2 isoC = vec2(c.x, c.y * 1.65);
    float ir = length(isoC);
    float pulse = 0.82 + 0.18 * sin(uTime * 3.6 + uSeed);
    float runesA = 0.55 + 0.45 * sin(ang * 8.0 - uTime * 2.8);
    float runesB = 0.5 + 0.5 * cos(ang * 12.0 + uTime * 2.2);
    float ring1 = exp(-pow((ir - 0.75) * 11.5, 2.0)) * (0.68 + 0.38 * runesA);
    float ring2 = exp(-pow((ir - 0.52) * 14.0, 2.0)) * (0.4 + 0.3 * runesB);
    float fill = smoothstep(0.84, 0.0, ir) * 0.20;
    float intensity = (ring1 + ring2 + fill) * pulse * smoothstep(1.0, 0.84, ir);
    col = mix(colorB, colorA, clamp(ring1 + 0.35, 0.0, 1.0));
    alpha = clamp(intensity * gain, 0.0, 0.88);
  } else if (mode == 5) {
    // 5: Spiraling Necromantic Soul Vortex & Dark Tendrils
    float fade = sin(p * 3.14159265);
    float spiral = sin(ang * 5.0 + r * 11.0 - uTime * 7.5 + uSeed);
    float tendrils = pow(max(0.0, 0.5 + 0.5 * spiral), 2.6) * smoothstep(1.0, 0.08, r);
    float soulRing = exp(-pow((r - mix(0.82, 0.14, p)) * 9.0, 2.0));
    float voidCore = exp(-r * r * 11.0);
    float intensity = (tendrils * 1.05 + soulRing * 1.25 + voidCore * 0.9) * fade;
    col = mix(colorB * 0.75, colorA, clamp(soulRing + voidCore, 0.0, 1.0));
    alpha = clamp(intensity * gain, 0.0, 0.96);
  } else if (mode == 6) {
    // 6: Celestial Divine / Resurrection Light Pillar & Rising Motes
    float fade = sin(p * 3.14159265);
    float shaft = exp(-c.x * c.x * 11.0) * smoothstep(1.0, -0.95, c.y) * smoothstep(-1.05, -0.5, c.y);
    float baseHalo = exp(-pow(length(vec2(c.x, (c.y - 0.55) * 2.2)) - 0.42, 2.0) * 32.0);
    float motes = pow(noise(vec2(c.x * 9.0, c.y * 7.0 + uTime * 4.5 + uSeed)), 3.0) * exp(-c.x * c.x * 5.0);
    float intensity = (shaft * 1.25 + baseHalo * 1.3 + motes * 1.4) * fade * smoothstep(1.02, 0.78, r);
    col = mix(colorB, colorA, clamp(shaft + baseHalo, 0.0, 1.0)) + vec3(1.0, 0.98, 0.9) * shaft * 0.45;
    alpha = clamp(intensity * gain, 0.0, 0.96);
  } else if (mode == 7) {
    // 7: 6-Point Hexagonal Crystalline Frost & Ice Nova
    float fade = (1.0 - p) * smoothstep(0.0, 0.06, p);
    float hexSpike = pow(abs(cos(ang * 3.0 + uSeed)), 4.0);
    float crystalReach = mix(0.2, 0.95, pow(p, 0.55)) * (0.55 + 0.45 * hexSpike);
    float shard = smoothstep(crystalReach, crystalReach * 0.18, r) * (0.55 + 0.65 * hexSpike);
    float frostRing = exp(-pow((r - crystalReach * 0.85) * 10.0, 2.0));
    float intensity = (shard * 0.95 + frostRing * 1.35) * fade;
    col = mix(colorB, colorA, clamp(hexSpike + frostRing * 0.5, 0.0, 1.0)) + vec3(0.92, 0.98, 1.0) * frostRing * 0.55;
    alpha = clamp(intensity * gain, 0.0, 0.96);
  } else if (mode == 8) {
    // 8: 8-Point Radial Earthen Stone Spikes & Entangling Thorns
    float fade = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.75, 1.0, p));
    vec2 isoC = vec2(c.x, c.y * 1.35);
    float ir = length(isoC);
    float iAng = atan(isoC.y, isoC.x);
    float crown = pow(abs(sin(iAng * 4.0 + uSeed * 2.0)), 3.2);
    float erupt = mix(0.25, 0.92, min(1.0, p * 2.2));
    float spikes = smoothstep(erupt * (0.48 + 0.52 * crown), 0.06, ir) * (0.5 + 0.7 * crown);
    float crackRim = exp(-pow((ir - erupt * 0.68) * 9.0, 2.0));
    float intensity = (spikes + crackRim * 0.9) * fade;
    col = mix(colorB, colorA, clamp(crown * 0.7 + crackRim * 0.5, 0.0, 1.0));
    alpha = clamp(intensity * gain, 0.0, 0.94);
  } else {
    // 9: Hexagonal Refractive Force Dome / Reflection Shield / Teleport Warp
    float fade = sin(p * 3.14159265);
    float shellR = mix(0.28, 0.88, pow(p, 0.5));
    float shell = exp(-pow((r - shellR) * 11.0, 2.0));
    vec2 hexGrid = abs(fract(c * 5.5 + vec2(0.0, uTime * 0.8)) - 0.5);
    float lattice = smoothstep(0.22, 0.46, max(hexGrid.x, hexGrid.y)) * smoothstep(shellR + 0.08, 0.0, r);
    float fresnel = pow(clamp(r / max(0.2, shellR), 0.0, 1.0), 2.4) * step(r, shellR + 0.08);
    float intensity = (shell * 1.45 + lattice * 0.55 + fresnel * 0.45) * fade;
    col = mix(colorB, colorA, clamp(shell + lattice * 0.4, 0.0, 1.0)) + vec3(0.9, 0.97, 1.0) * shell * 0.5;
    alpha = clamp(intensity * gain, 0.0, 0.95);
  }

  // Chromatic HDR soft-compression prevents additive overdraw from clipping 80+ overlapping spells to flat white
  float peak = max(col.r, max(col.g, col.b));
  col = col / (1.0 + peak * 0.48);
  alpha *= 0.72;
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

struct VfxBatchUniforms {
  uGlobals: vec4<f32>,
};

@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(1) @binding(0) var<uniform> localUniforms: LocalUniforms;
@group(2) @binding(0) var<uniform> vfxUniforms: VfxBatchUniforms;

struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) vUV: vec2<f32>,
  @location(1) vParams: vec4<f32>,
  @location(2) vColorA: vec4<f32>,
  @location(3) vColorB: vec4<f32>,
};

@vertex
fn mainVert(
  @location(0) aPosition: vec2<f32>,
  @location(1) aUV: vec2<f32>,
  @location(2) iTransform: vec4<f32>,
  @location(3) iParams: vec4<f32>,
  @location(4) iColorA: vec4<f32>,
  @location(5) iColorB: vec4<f32>
) -> VSOutput {
  let scaled = aPosition * iTransform.zw;
  let cr = cos(iParams.x);
  let sr = sin(iParams.x);
  let worldPos = vec2<f32>(
    scaled.x * cr - scaled.y * sr + iTransform.x,
    scaled.x * sr + scaled.y * cr + iTransform.y
  );
  let mvp = globalUniforms.uProjectionMatrix * globalUniforms.uWorldTransformMatrix * localUniforms.uTransformMatrix;
  let clip = (mvp * vec3<f32>(worldPos, 1.0)).xy;
  return VSOutput(vec4<f32>(clip, 0.0, 1.0), aUV, iParams, iColorA, iColorB);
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

fn noise2(p: vec2<f32>) -> f32 {
  return 0.666 * noise(p) + 0.334 * noise(p * 2.07 + vec2<f32>(17.1, 31.7));
}

@fragment
fn mainFrag(
  @location(0) vUV: vec2<f32>,
  @location(1) vParams: vec4<f32>,
  @location(2) vColorA: vec4<f32>,
  @location(3) vColorB: vec4<f32>
) -> @location(0) vec4<f32> {
  let uTime = vfxUniforms.uGlobals.x;
  let p = clamp(vParams.y, 0.0, 1.0);
  let mode = i32(floor(vParams.z + 0.5));
  let uSeed = vParams.w;
  let colorA = vColorA.rgb;
  let gain = vColorA.a;
  let colorB = vColorB.rgb;

  let uv = vUV;
  let c = uv * 2.0 - vec2<f32>(1.0);
  let r = length(c);
  if (mode != 1 && mode != 2 && r > 1.05) {
    return vec4<f32>(0.0);
  }
  let ang = atan2(c.y, c.x);
  var col = vec3<f32>(0.0);
  var alpha = 0.0;

  if (mode == 0) {
    let fade = (1.0 - p) * smoothstep(0.0, 0.08, p);
    let n = noise2(c * 3.4 + vec2<f32>(uTime * 2.3 + uSeed, -uTime * 1.9));
    let ringR = mix(0.12, 0.92, pow(p, 0.65));
    let ring = exp(-pow((r - ringR + (n - 0.5) * 0.18) * 8.2, 2.0));
    let core = exp(-r * r * mix(4.8, 13.5, p)) * (1.0 - p * 0.68);
    let rays = pow(max(0.0, 0.5 + 0.5 * sin(ang * 10.0 + uTime * 6.0 + n * 3.8)), 3.0) * smoothstep(1.0, 0.1, r) * (1.0 - p);
    let intensity = (core * 1.45 + ring * 1.25 + rays * 0.65) * fade * smoothstep(1.02, 0.74, r);
    col = mix(colorB, colorA, clamp(core + ring * 0.6, 0.0, 1.0)) + vec3<f32>(1.0, 0.96, 0.88) * core * 0.65;
    alpha = clamp(intensity * gain, 0.0, 1.0);
  } else if (mode == 1) {
    let head = mix(0.06, 0.96, p);
    let along = smoothstep(head - 0.44, head, uv.x) * (1.0 - smoothstep(head, head + 0.08, uv.x));
    let jitter = (noise(vec2<f32>(uv.x * 14.0 - uTime * 16.0, uSeed * 7.0)) - 0.5) * 0.30;
    let d = abs((uv.y - 0.5) * 2.0 + jitter * (1.0 - smoothstep(head - 0.05, head + 0.02, uv.x)));
    let core = exp(-d * d * 18.0);
    let glow = exp(-d * d * 3.4);
    let headFlash = exp(-pow((uv.x - head) * 13.5, 2.0) - pow((uv.y - 0.5) * 5.8, 2.0));
    let intensity = ((core * 1.5 + glow * 0.7) * along + headFlash * 1.65) * (1.0 - smoothstep(0.86, 1.0, p));
    col = mix(colorB, colorA, clamp(core + headFlash, 0.0, 1.0)) + vec3<f32>(1.0) * (core * 0.55 + headFlash * 0.7);
    alpha = clamp(intensity * gain, 0.0, 1.0);
  } else if (mode == 2) {
    let env = sin(p * 3.14159265);
    let reach = smoothstep(0.0, min(1.0, p * 2.4 + 0.15), uv.x);
    let jag1 = (noise2(vec2<f32>(uv.x * 22.0 - uTime * 34.0, uSeed * 11.3)) - 0.5) * 0.72;
    let jag2 = (noise(vec2<f32>(uv.x * 39.0 + uTime * 28.0, uSeed * 5.7 + 9.0)) - 0.5) * 0.85;
    let taper = sin(clamp(uv.x, 0.0, 1.0) * 3.14159265);
    let d1 = abs((uv.y - 0.5) * 2.0 + jag1 * taper);
    let d2 = abs((uv.y - 0.5) * 2.0 + jag2 * taper * 1.15);
    let boltMain = exp(-d1 * d1 * 95.0) + exp(-d1 * d1 * 9.0) * 0.55;
    let boltFork = (exp(-d2 * d2 * 130.0) * 0.75 + exp(-d2 * d2 * 12.0) * 0.3) * select(0.0, 1.0, uv.x >= 0.22);
    let intensity = (boltMain + boltFork) * env * reach;
    col = mix(colorB, colorA, clamp(boltMain, 0.0, 1.0)) + vec3<f32>(0.95, 0.98, 1.0) * exp(-d1 * d1 * 140.0);
    alpha = clamp(intensity * 1.35 * gain, 0.0, 1.0);
  } else if (mode == 3) {
    let fade = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.88, 1.0, p));
    let isoC = vec2<f32>(c.x, c.y * 1.45);
    let ir = length(isoC);
    let swirl = noise2(vec2<f32>(ang * 2.0 + uTime * 2.4, ir * 4.5 - uTime * 3.2 + uSeed));
    let flames = smoothstep(0.96, 0.16, ir) * (0.45 + 0.88 * swirl);
    let rim = exp(-pow((ir - 0.72 + (swirl - 0.5) * 0.14) * 7.0, 2.0));
    let intensity = (flames * 0.95 + rim * 1.1) * fade;
    col = mix(colorB, colorA, clamp(swirl + rim * 0.5, 0.0, 1.0)) + vec3<f32>(1.0, 0.9, 0.7) * rim * 0.35;
    alpha = clamp(intensity * gain, 0.0, 0.92);
  } else if (mode == 4) {
    let isoC = vec2<f32>(c.x, c.y * 1.65);
    let ir = length(isoC);
    let pulse = 0.82 + 0.18 * sin(uTime * 3.6 + uSeed);
    let runesA = 0.55 + 0.45 * sin(ang * 8.0 - uTime * 2.8);
    let runesB = 0.5 + 0.5 * cos(ang * 12.0 + uTime * 2.2);
    let ring1 = exp(-pow((ir - 0.75) * 11.5, 2.0)) * (0.68 + 0.38 * runesA);
    let ring2 = exp(-pow((ir - 0.52) * 14.0, 2.0)) * (0.4 + 0.3 * runesB);
    let fill = smoothstep(0.84, 0.0, ir) * 0.20;
    let intensity = (ring1 + ring2 + fill) * pulse * smoothstep(1.0, 0.84, ir);
    col = mix(colorB, colorA, clamp(ring1 + 0.35, 0.0, 1.0));
    alpha = clamp(intensity * gain, 0.0, 0.88);
  } else if (mode == 5) {
    let fade = sin(p * 3.14159265);
    let spiral = sin(ang * 5.0 + r * 11.0 - uTime * 7.5 + uSeed);
    let tendrils = pow(max(0.0, 0.5 + 0.5 * spiral), 2.6) * smoothstep(1.0, 0.08, r);
    let soulRing = exp(-pow((r - mix(0.82, 0.14, p)) * 9.0, 2.0));
    let voidCore = exp(-r * r * 11.0);
    let intensity = (tendrils * 1.05 + soulRing * 1.25 + voidCore * 0.9) * fade;
    col = mix(colorB * 0.75, colorA, clamp(soulRing + voidCore, 0.0, 1.0));
    alpha = clamp(intensity * gain, 0.0, 0.96);
  } else if (mode == 6) {
    let fade = sin(p * 3.14159265);
    let shaft = exp(-c.x * c.x * 11.0) * smoothstep(1.0, -0.95, c.y) * smoothstep(-1.05, -0.5, c.y);
    let baseHalo = exp(-pow(length(vec2<f32>(c.x, (c.y - 0.55) * 2.2)) - 0.42, 2.0) * 32.0);
    let motes = pow(noise(vec2<f32>(c.x * 9.0, c.y * 7.0 + uTime * 4.5 + uSeed)), 3.0) * exp(-c.x * c.x * 5.0);
    let intensity = (shaft * 1.25 + baseHalo * 1.3 + motes * 1.4) * fade * smoothstep(1.02, 0.78, r);
    col = mix(colorB, colorA, clamp(shaft + baseHalo, 0.0, 1.0)) + vec3<f32>(1.0, 0.98, 0.9) * shaft * 0.45;
    alpha = clamp(intensity * gain, 0.0, 0.96);
  } else if (mode == 7) {
    let fade = (1.0 - p) * smoothstep(0.0, 0.06, p);
    let hexSpike = pow(abs(cos(ang * 3.0 + uSeed)), 4.0);
    let crystalReach = mix(0.2, 0.95, pow(p, 0.55)) * (0.55 + 0.45 * hexSpike);
    let shard = smoothstep(crystalReach, crystalReach * 0.18, r) * (0.55 + 0.65 * hexSpike);
    let frostRing = exp(-pow((r - crystalReach * 0.85) * 10.0, 2.0));
    let intensity = (shard * 0.95 + frostRing * 1.35) * fade;
    col = mix(colorB, colorA, clamp(hexSpike + frostRing * 0.5, 0.0, 1.0)) + vec3<f32>(0.92, 0.98, 1.0) * frostRing * 0.55;
    alpha = clamp(intensity * gain, 0.0, 0.96);
  } else if (mode == 8) {
    let fade = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.75, 1.0, p));
    let isoC = vec2<f32>(c.x, c.y * 1.35);
    let ir = length(isoC);
    let iAng = atan2(isoC.y, isoC.x);
    let crown = pow(abs(sin(iAng * 4.0 + uSeed * 2.0)), 3.2);
    let erupt = mix(0.25, 0.92, min(1.0, p * 2.2));
    let spikes = smoothstep(erupt * (0.48 + 0.52 * crown), 0.06, ir) * (0.5 + 0.7 * crown);
    let crackRim = exp(-pow((ir - erupt * 0.68) * 9.0, 2.0));
    let intensity = (spikes + crackRim * 0.9) * fade;
    col = mix(colorB, colorA, clamp(crown * 0.7 + crackRim * 0.5, 0.0, 1.0));
    alpha = clamp(intensity * gain, 0.0, 0.94);
  } else {
    let fade = sin(p * 3.14159265);
    let shellR = mix(0.28, 0.88, pow(p, 0.5));
    let shell = exp(-pow((r - shellR) * 11.0, 2.0));
    let hexGrid = abs(fract(c * 5.5 + vec2<f32>(0.0, uTime * 0.8)) - vec2<f32>(0.5));
    let lattice = smoothstep(0.22, 0.46, max(hexGrid.x, hexGrid.y)) * smoothstep(shellR + 0.08, 0.0, r);
    let fresnel = pow(clamp(r / max(0.2, shellR), 0.0, 1.0), 2.4) * select(0.0, 1.0, r <= shellR + 0.08);
    let intensity = (shell * 1.45 + lattice * 0.55 + fresnel * 0.45) * fade;
    col = mix(colorB, colorA, clamp(shell + lattice * 0.4, 0.0, 1.0)) + vec3<f32>(0.9, 0.97, 1.0) * shell * 0.5;
    alpha = clamp(intensity * gain, 0.0, 0.95);
  }

  let peak = max(col.r, max(col.g, col.b));
  col = col / (1.0 + peak * 0.48);
  alpha = alpha * 0.72;
  return vec4<f32>(col * alpha, alpha);
}
`

let sharedGlProgram: PIXI.GlProgram | null = null
let sharedGpuProgram: PIXI.GpuProgram | null = null

function getSharedInstancedPrograms(): { glProgram?: PIXI.GlProgram; gpuProgram: PIXI.GpuProgram } {
  if (!sharedGlProgram && typeof document !== 'undefined') {
    sharedGlProgram = PIXI.GlProgram.from({
      vertex: GLSL_VERTEX,
      fragment: GLSL_FRAGMENT,
      name: 'arcanum-spell-vfx-instanced-gl',
    })
  }
  if (!sharedGpuProgram) {
    sharedGpuProgram = PIXI.GpuProgram.from({
      vertex: { source: WGSL_SHADER, entryPoint: 'mainVert' },
      fragment: { source: WGSL_SHADER, entryPoint: 'mainFrag' },
      name: 'arcanum-spell-vfx-instanced-gpu',
    })
  }
  return { ...(sharedGlProgram ? { glProgram: sharedGlProgram } : {}), gpuProgram: sharedGpuProgram }
}

/** Parses `#RRGGBB`, `#RGB`, or `0xRRGGBB` into a 24-bit integer with zero array allocation. */
export function parseHexRgb24(hex: string | number): number {
  if (typeof hex === 'number') return hex & 0xffffff
  let s = hex
  let start = 0
  if (s.charCodeAt(0) === 35) start = 1 // '#'
  const len = s.length - start
  if (len === 6) {
    const parsed = parseInt(s.slice(start), 16)
    return Number.isNaN(parsed) ? 0xffffff : parsed & 0xffffff
  }
  if (len === 3) {
    const r = parseInt(s[start]!, 16)
    const g = parseInt(s[start + 1]!, 16)
    const b = parseInt(s[start + 2]!, 16)
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return ((r * 17) << 16) | ((g * 17) << 8) | (b * 17)
    }
  }
  return 0xffffff
}

export function hexToRgbaArray(hex: string | number): Float32Array {
  const num = parseHexRgb24(hex)
  return new Float32Array([((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255, 1])
}

export interface SpellVfxTelemetry {
  readonly activeCount: number
  readonly visibleCount: number
  readonly culledCount: number
  readonly peakActiveCount: number
  readonly totalSpawned: number
  readonly drawCallsPerFrame: number
  readonly lastTickCpuMs: number
  readonly maxCapacity: number
}

/**
 * Hardware-instanced world-space GPU shader VFX manager.
 * Zero heap allocations per spawn or per tick; 1 draw call for up to 512 active spells.
 */
export class SpellVfxManager {
  readonly container: PIXI.Container
  private readonly geometry: PIXI.Geometry
  private readonly instanceData = new Float32Array(MAX_VFX_INSTANCES * FLOATS_PER_INSTANCE)
  private readonly instanceBuffer: PIXI.Buffer
  private readonly globalsArray = new Float32Array(4)
  private readonly batchUniforms: PIXI.UniformGroup
  private readonly batchMesh: PIXI.Mesh<PIXI.Geometry, PIXI.Shader>

  // Flat Structure-of-Arrays (SoA) pool — zero per-spawn object allocations!
  private readonly slotAlive = new Uint8Array(MAX_VFX_INSTANCES)
  private readonly slotPersistent = new Uint8Array(MAX_VFX_INSTANCES)
  private readonly slotArchetype = new Uint8Array(MAX_VFX_INSTANCES)
  private readonly slotWorldX = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotWorldY = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotScaleX = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotScaleY = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotRotation = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotSeed = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotElapsedMs = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotDurationMs = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotDelayMs = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotGain = new Float32Array(MAX_VFX_INSTANCES)
  private readonly slotRgbA = new Uint32Array(MAX_VFX_INSTANCES)
  private readonly slotRgbB = new Uint32Array(MAX_VFX_INSTANCES)

  // Compact active index list + free-list stack for O(1) spawn and O(1) swap-pop expiry
  private readonly activeSlots = new Uint16Array(MAX_VFX_INSTANCES)
  private readonly freeSlots = new Uint16Array(MAX_VFX_INSTANCES)
  private activeCount = 0
  private freeTop = MAX_VFX_INSTANCES
  private readonly keyedSlots = new Map<string, number>()

  // Optional world-space viewport bounds for frustum culling
  private hasViewportBounds = false
  private viewMinX = -1e9
  private viewMinY = -1e9
  private viewMaxX = 1e9
  private viewMaxY = 1e9

  private clockSec = 0
  private seedSeq = 1
  private visibleCount = 0
  private culledCount = 0
  private peakActiveCount = 0
  private totalSpawned = 0
  private lastTickCpuMs = 0

  constructor(parent: PIXI.Container) {
    for (let i = 0; i < MAX_VFX_INSTANCES; i++) {
      this.freeSlots[i] = MAX_VFX_INSTANCES - 1 - i
    }

    this.container = new PIXI.Container()
    this.container.label = 'arcanum-gpu-spell-vfx'
    this.container.zIndex = 999999
    this.container.eventMode = 'none'

    const quadPos = new PIXI.Buffer({
      data: new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]),
      usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.COPY_DST,
    })
    const quadUv = new PIXI.Buffer({
      data: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.COPY_DST,
    })
    this.instanceBuffer = new PIXI.Buffer({
      data: this.instanceData,
      usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.COPY_DST,
    })
    const quadIndices = new PIXI.Buffer({
      data: new Uint32Array([0, 1, 2, 0, 2, 3]),
      usage: PIXI.BufferUsage.INDEX | PIXI.BufferUsage.COPY_DST,
    })

    this.geometry = new PIXI.Geometry({
      label: 'arcanum-vfx-instanced-geometry',
      attributes: {
        aPosition: { buffer: quadPos, format: 'float32x2', stride: 8, offset: 0, instance: false },
        aUV: { buffer: quadUv, format: 'float32x2', stride: 8, offset: 0, instance: false },
        iTransform: {
          buffer: this.instanceBuffer,
          format: 'float32x4',
          stride: INSTANCE_STRIDE_BYTES,
          offset: 0,
          instance: true,
        },
        iParams: {
          buffer: this.instanceBuffer,
          format: 'float32x4',
          stride: INSTANCE_STRIDE_BYTES,
          offset: 16,
          instance: true,
        },
        iColorA: {
          buffer: this.instanceBuffer,
          format: 'float32x4',
          stride: INSTANCE_STRIDE_BYTES,
          offset: 32,
          instance: true,
        },
        iColorB: {
          buffer: this.instanceBuffer,
          format: 'float32x4',
          stride: INSTANCE_STRIDE_BYTES,
          offset: 48,
          instance: true,
        },
      },
      indexBuffer: quadIndices,
      instanceCount: 0,
    })

    const programs = getSharedInstancedPrograms()
    this.batchUniforms = new PIXI.UniformGroup({
      uGlobals: { value: this.globalsArray, type: 'vec4<f32>' },
    })
    const shader = new PIXI.Shader({
      ...(programs.glProgram ? { glProgram: programs.glProgram } : {}),
      gpuProgram: programs.gpuProgram,
      resources: { vfxUniforms: this.batchUniforms },
    })
    this.batchMesh = new PIXI.Mesh({ geometry: this.geometry, shader })
    this.batchMesh.blendMode = 'add'
    this.batchMesh.visible = false
    this.container.addChild(this.batchMesh)
    parent.addChild(this.container)
  }

  /** Updates world-space camera frustum bounds so offscreen VFX instances skip vertex buffer packing & GPU draw. */
  setViewportBounds(minX: number, minY: number, maxX: number, maxY: number): void {
    if (Number.isFinite(minX) && Number.isFinite(minY) && Number.isFinite(maxX) && Number.isFinite(maxY) && maxX > minX && maxY > minY) {
      this.hasViewportBounds = true
      this.viewMinX = minX
      this.viewMinY = minY
      this.viewMaxX = maxX
      this.viewMaxY = maxY
    } else {
      this.hasViewportBounds = false
    }
  }

  getStats(): SpellVfxTelemetry {
    return {
      activeCount: this.activeCount,
      visibleCount: this.visibleCount,
      culledCount: this.culledCount,
      peakActiveCount: this.peakActiveCount,
      totalSpawned: this.totalSpawned,
      drawCallsPerFrame: this.visibleCount > 0 ? 1 : 0,
      lastTickCpuMs: Number(this.lastTickCpuMs.toFixed(4)),
      maxCapacity: MAX_VFX_INSTANCES,
    }
  }

  private allocateSlot(): number {
    if (this.freeTop > 0) {
      const slot = this.freeSlots[--this.freeTop]!
      this.activeSlots[this.activeCount++] = slot
      if (this.activeCount > this.peakActiveCount) this.peakActiveCount = this.activeCount
      this.totalSpawned++
      return slot
    }
    // Pool full (512 concurrent effects!): evict oldest non-persistent transient slot in O(1) scan
    for (let i = 0; i < this.activeCount; i++) {
      const cand = this.activeSlots[i]!
      if (this.slotPersistent[cand] === 0) {
        this.totalSpawned++
        return cand
      }
    }
    this.totalSpawned++
    return this.activeSlots[0]!
  }

  private writeSlot(
    slot: number,
    archetype: VfxArchetype,
    worldX: number,
    worldY: number,
    scaleX: number,
    scaleY: number,
    rotation: number,
    colorA: string | number,
    colorB: string | number,
    durationMs: number,
    persistent: boolean,
    delayMs = 0,
    gain = 1,
  ): void {
    this.slotAlive[slot] = 1
    this.slotPersistent[slot] = persistent ? 1 : 0
    this.slotArchetype[slot] = archetype
    this.slotWorldX[slot] = worldX
    this.slotWorldY[slot] = worldY
    this.slotScaleX[slot] = scaleX
    this.slotScaleY[slot] = scaleY
    this.slotRotation[slot] = rotation
    this.slotSeed[slot] = (this.seedSeq++ * 1.37) % 97.0
    this.slotElapsedMs[slot] = 0
    this.slotDurationMs[slot] = Math.max(1, durationMs)
    this.slotDelayMs[slot] = Math.max(0, delayMs)
    this.slotGain[slot] = gain
    this.slotRgbA[slot] = parseHexRgb24(colorA)
    this.slotRgbB[slot] = parseHexRgb24(colorB)
  }

  /** Spawns an expanding procedural burst/explosion/pillar/frost/spike/dome at isometric world `(x, y)`. */
  spawnBurst(
    worldX: number,
    worldY: number,
    radiusPx: number,
    colorA: string | number,
    colorB: string | number,
    durationMs = 520,
    archetype: VfxArchetype = VfxArchetype.Burst,
    delayMs = 0,
    gain = 1,
  ): void {
    const slot = this.allocateSlot()
    const scaleY = archetype === VfxArchetype.DivinePillar ? radiusPx * 2.8 : radiusPx * 2
    const offsetY = archetype === VfxArchetype.DivinePillar ? worldY - radiusPx * 0.55 : worldY
    this.writeSlot(slot, archetype, worldX, offsetY, radiusPx * 2, scaleY, 0, colorA, colorB, durationMs, false, delayMs, gain)
  }

  /** Spawns a travelling GPU shader bolt or jagged lightning arc from `(fromX, fromY)` to `(toX, toY)`. */
  spawnProjectile(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    colorA: string | number,
    colorB: string | number,
    durationMs = 280,
    thicknessPx = 38,
    archetype: VfxArchetype = VfxArchetype.Bolt,
  ): void {
    const dx = toX - fromX
    const dy = toY - fromY
    const len = Math.max(24, Math.hypot(dx, dy))
    const slot = this.allocateSlot()
    const effThick = archetype === VfxArchetype.Lightning ? Math.max(46, thicknessPx * 1.35) : thicknessPx
    this.writeSlot(
      slot,
      archetype,
      (fromX + toX) * 0.5,
      (fromY + toY) * 0.5,
      len,
      effThick,
      Math.atan2(dy, dx),
      colorA,
      colorB,
      durationMs,
      false,
    )
  }

  /** Spawns a full 3-stage Arcanum college spell cast (caster rune/flash + bolt/lightning + delayed impact). */
  spawnSpellCast(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    college: string | undefined,
    spellName: string,
    colorA: string | number,
    colorB: string | number,
    options?: { readonly aoe?: boolean; readonly selfOnly?: boolean },
  ): SpellArchetypeProfile {
    const profile = resolveSpellVfxArchetypeProfile(college, spellName)
    this.spawnBurst(fromX, fromY, 44, colorA, colorB, 360, profile.casterArchetype)
    const dist = Math.hypot(toX - fromX, toY - fromY)
    const hasFlight = !options?.selfOnly && dist >= 16
    const flightMs = profile.projectileArchetype === VfxArchetype.Lightning ? 220 : 280
    if (hasFlight) {
      this.spawnProjectile(
        fromX,
        fromY,
        toX,
        toY,
        colorA,
        colorB,
        flightMs,
        options?.aoe ? 50 : 38,
        profile.projectileArchetype,
      )
    }
    const impactDelay = hasFlight ? Math.round(flightMs * 0.62) : 0
    this.spawnBurst(
      toX,
      toY,
      options?.aoe ? 124 : 70,
      colorA,
      colorB,
      options?.aoe ? 680 : 500,
      profile.impactArchetype,
      impactDelay,
      options?.aoe ? 1.15 : 1.0,
    )
    return profile
  }

  /** Spawns a persistent ground-plane hazard (Wall of Fire, Wall of Stone, Entangle, Poison Vapours). */
  spawnGroundHazard(
    id: string,
    worldX: number,
    worldY: number,
    radiusPx: number,
    colorA: string | number,
    colorB: string | number,
    durationMs = 8000,
    archetype: VfxArchetype = VfxArchetype.GroundHazard,
  ): void {
    this.removeKeyed(id)
    const slot = this.allocateSlot()
    this.writeSlot(slot, archetype, worldX, worldY, radiusPx * 2.2, radiusPx * 1.45, 0, colorA, colorB, durationMs, false)
    this.keyedSlots.set(id, slot)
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
    let slot = this.keyedSlots.get(id)
    if (slot === undefined || this.slotAlive[slot] === 0) {
      slot = this.allocateSlot()
      this.writeSlot(slot, VfxArchetype.RuneAura, worldX, worldY, radiusPx * 2, radiusPx * 1.25, 0, colorA, colorB, 1000, true)
      this.keyedSlots.set(id, slot)
      return
    }
    this.slotWorldX[slot] = worldX
    this.slotWorldY[slot] = worldY
    this.slotScaleX[slot] = radiusPx * 2
    this.slotScaleY[slot] = radiusPx * 1.25
    this.slotRgbA[slot] = parseHexRgb24(colorA)
    this.slotRgbB[slot] = parseHexRgb24(colorB)
  }

  clearAura(id: string): void {
    this.removeKeyed(id)
  }

  private removeKeyed(id: string): void {
    const slot = this.keyedSlots.get(id)
    if (slot === undefined) return
    this.keyedSlots.delete(id)
    if (this.slotAlive[slot] === 0) return
    this.slotAlive[slot] = 0
    this.slotPersistent[slot] = 0
    for (let i = 0; i < this.activeCount; i++) {
      if (this.activeSlots[i] === slot) {
        this.activeSlots[i] = this.activeSlots[--this.activeCount]!
        this.freeSlots[this.freeTop++] = slot
        break
      }
    }
  }

  /** Advances all active VFX slots, frustum-culls, packs interleaved GPU instance data, and uploads in 1 call. */
  tick(dtMs: number): void {
    const span = rendererProfile.begin('renderer', 'VFX shader batch')
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
    try {
      const safeDt = Number.isFinite(dtMs) ? Math.min(100, Math.max(0, dtMs)) : 16.67
      this.clockSec += safeDt / 1000

      if (this.activeCount === 0) {
        this.visibleCount = 0
        this.culledCount = 0
        this.geometry.instanceCount = 0
        this.batchMesh.visible = false
        return
      }

      this.globalsArray[0] = this.clockSec
      this.batchUniforms.update()

      const data = this.instanceData
      const checkBounds = this.hasViewportBounds
      const minX = this.viewMinX
      const minY = this.viewMinY
      const maxX = this.viewMaxX
      const maxY = this.viewMaxY

      let visible = 0
      let culled = 0
      let i = 0
      while (i < this.activeCount) {
        const slot = this.activeSlots[i]!
        if (this.slotAlive[slot] === 0) {
          this.activeSlots[i] = this.activeSlots[--this.activeCount]!
          continue
        }

        // Delayed impact staging (e.g. projectile in flight before impact burst detonates)
        const remDelay = this.slotDelayMs[slot]!
        if (remDelay > 0) {
          if (remDelay > safeDt) {
            this.slotDelayMs[slot] = remDelay - safeDt
            i++
            continue
          }
          this.slotDelayMs[slot] = 0
        }

        let progress = 0.5
        if (this.slotPersistent[slot] === 0) {
          const nextElapsed = this.slotElapsedMs[slot]! + safeDt
          const dur = this.slotDurationMs[slot]!
          if (nextElapsed >= dur) {
            this.slotAlive[slot] = 0
            this.activeSlots[i] = this.activeSlots[--this.activeCount]!
            this.freeSlots[this.freeTop++] = slot
            if (this.keyedSlots.size > 0) {
              for (const [k, v] of this.keyedSlots) {
                if (v === slot) {
                  this.keyedSlots.delete(k)
                  break
                }
              }
            }
            continue
          }
          this.slotElapsedMs[slot] = nextElapsed
          progress = nextElapsed / dur
        }

        const wx = this.slotWorldX[slot]!
        const wy = this.slotWorldY[slot]!
        const sx = this.slotScaleX[slot]!
        const sy = this.slotScaleY[slot]!

        if (checkBounds) {
          const halfSpan = Math.max(sx, sy) * 0.65
          if (wx + halfSpan < minX || wx - halfSpan > maxX || wy + halfSpan < minY || wy - halfSpan > maxY) {
            culled++
            i++
            continue
          }
        }

        const base = visible * FLOATS_PER_INSTANCE
        data[base] = wx
        data[base + 1] = wy
        data[base + 2] = sx
        data[base + 3] = sy
        data[base + 4] = this.slotRotation[slot]!
        data[base + 5] = progress
        data[base + 6] = this.slotArchetype[slot]!
        data[base + 7] = this.slotSeed[slot]!

        const rgbA = this.slotRgbA[slot]!
        data[base + 8] = ((rgbA >> 16) & 255) / 255
        data[base + 9] = ((rgbA >> 8) & 255) / 255
        data[base + 10] = (rgbA & 255) / 255
        data[base + 11] = this.slotGain[slot]!

        const rgbB = this.slotRgbB[slot]!
        data[base + 12] = ((rgbB >> 16) & 255) / 255
        data[base + 13] = ((rgbB >> 8) & 255) / 255
        data[base + 14] = (rgbB & 255) / 255
        data[base + 15] = 1.0

        visible++
        i++
      }

      this.visibleCount = visible
      this.culledCount = culled
      this.geometry.instanceCount = visible
      if (visible > 0) {
        this.batchMesh.visible = true
        this.instanceBuffer.update()
      } else {
        this.batchMesh.visible = false
      }
    } finally {
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
      this.lastTickCpuMs = Math.max(0, t1 - t0)
      rendererProfile.end(span)
    }
  }

  destroy(): void {
    this.activeCount = 0
    this.visibleCount = 0
    this.keyedSlots.clear()
    this.batchMesh.destroy({ children: true })
    this.geometry.destroy(true)
    this.container.destroy({ children: true })
  }
}
