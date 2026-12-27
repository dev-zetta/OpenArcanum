// SPDX-License-Identifier: GPL-3.0-or-later

export type EditorTileBiome = 'grass' | 'dirt' | 'stone' | 'wood' | 'indoor' | 'water' | 'snow-sand' | 'facade' | 'void'

export interface HumanizedCatalogAsset {
  readonly title: string
  readonly code: string
  readonly subtitle: string
  readonly biome?: EditorTileBiome
}

interface TileMaterialSpec {
  readonly label: string
  readonly biome: EditorTileBiome
}

const TILE_MATERIAL_BY_PREFIX: Readonly<Record<string, TileMaterialSpec>> = {
  grs: { label: 'Grass', biome: 'grass' },
  sod: { label: 'Sod Grass', biome: 'grass' },
  jgr: { label: 'Jungle Grass', biome: 'grass' },
  dir: { label: 'Dirt', biome: 'dirt' },
  drt: { label: 'Packed Dirt', biome: 'dirt' },
  tdt: { label: 'Tilled Dirt', biome: 'dirt' },
  jdt: { label: 'Jungle Dirt', biome: 'dirt' },
  dis: { label: 'Dry Soil', biome: 'dirt' },
  cf1: { label: 'Cave Floor 1', biome: 'stone' },
  cf2: { label: 'Cave Floor 2', biome: 'stone' },
  dks: { label: 'Dark Stone', biome: 'stone' },
  dn1: { label: 'Dungeon Stone', biome: 'stone' },
  dg1: { label: 'Dungeon Flagstone', biome: 'stone' },
  dwr: { label: 'Dwarven Stone', biome: 'stone' },
  st1: { label: 'City Stone', biome: 'stone' },
  std: { label: 'Dressed Stone', biome: 'stone' },
  ts1: { label: 'Tarant Paving', biome: 'stone' },
  ts2: { label: 'Tarant Cobble', biome: 'stone' },
  rck: { label: 'Rocky Ground', biome: 'stone' },
  rok: { label: 'Craggy Rock', biome: 'stone' },
  sew: { label: 'Sewer Brick', biome: 'stone' },
  jin: { label: 'Jungle Ruin Stone', biome: 'stone' },
  wk1: { label: 'Brick Walkway 1', biome: 'stone' },
  wk2: { label: 'Brick Walkway 2', biome: 'stone' },
  vwk: { label: 'Victorian Sidewalk', biome: 'stone' },
  vdr: { label: 'Victorian Road', biome: 'stone' },
  wd1: { label: 'Wood Plank 1', biome: 'wood' },
  wd2: { label: 'Wood Plank 2', biome: 'wood' },
  wd3: { label: 'Wood Parquet', biome: 'wood' },
  wod: { label: 'Rough Timber', biome: 'wood' },
  wi1: { label: 'Wood Interior', biome: 'wood' },
  vfl: { label: 'Victorian Floor', biome: 'indoor' },
  fl1: { label: 'Checkered Tile', biome: 'indoor' },
  tla: { label: 'Tulla Marble', biome: 'indoor' },
  prh: { label: 'Temple Marble', biome: 'indoor' },
  bog: { label: 'Swamp Bog', biome: 'water' },
  bg1: { label: 'Marsh Mud 1', biome: 'water' },
  bg2: { label: 'Marsh Mud 2', biome: 'water' },
  sw1: { label: 'Shallow Water', biome: 'water' },
  sw2: { label: 'Mid Water', biome: 'water' },
  sw3: { label: 'Deep Water', biome: 'water' },
  swr: { label: 'River Current', biome: 'water' },
  sxw: { label: 'Murky Water', biome: 'water' },
  ice: { label: 'Ice Sheet', biome: 'snow-sand' },
  snw: { label: 'Snow Drift', biome: 'snow-sand' },
  ssd: { label: 'Desert Sand', biome: 'snow-sand' },
  blk: { label: 'Black Void', biome: 'void' },
  fog: { label: 'Fog Shroud', biome: 'void' },
  ill: { label: 'Illusion Void', biome: 'void' },
}

const ROOF_STYLE_BY_CODE: Readonly<Record<string, string>> = {
  bb1: 'Brick Building Slate',
  br2: 'Brown Shingle 2',
  br3: 'Brown Shingle 3',
  gb0: 'Gable Slate 0',
  gb1: 'Gable Slate 1',
  jng: 'Jungle Thatch Canopy',
  sea: 'Coastal Pier Timber',
  sh1: 'Shrouded Hills Shingle',
  snw: 'Snow-Covered Timber',
  tul: 'Tulla Arcane Stone',
  tre: 'Elven Tree Canopy',
  vl1: 'Village Thatch 1',
  vl2: 'Village Thatch 2',
  vt1: 'Victorian Tarant Slate',
}

const WALL_STYLE_BY_PREFIX: Readonly<Record<string, string>> = {
  bb1: 'Brick Building',
  bb2: 'Brick Industrial',
  br1: 'Brown Timber',
  br2: 'Brown Shingle Wall',
  br3: 'Rustic Timber',
  ca1: 'Castle Masonry',
  cv1: 'Cavern Rock',
  cv2: 'Deep Cave Wall',
  dn1: 'Dungeon Masonry',
  dw1: 'Dwarven Hall',
  dw2: 'Dwarven Forge Wall',
  el1: 'Elven Living Wood',
  fc1: 'Iron Fence',
  fc2: 'Wood Palisade',
  gb1: 'Gable Stone',
  in1: 'Plaster Interior 1',
  in2: 'Plaster Interior 2',
  in3: 'Wood Panel Interior',
  in4: 'Wallpaper Interior',
  in5: 'Ornate Interior 5',
  jn1: 'Jungle Temple Stone',
  pr1: 'Panarii Temple Wall',
  ru1: 'Ruined Masonry',
  se1: 'Sewer Brick Wall',
  sh1: 'Cottage Stone',
  st1: 'City Dressed Stone',
  tu1: 'Tulla Arcane Wall',
  vl1: 'Village Wattle Wall',
  vt1: 'Victorian Brick',
  vt2: 'Victorian Mansion',
}

export const ARCANUM_ROOF_PIECE_OPTIONS: ReadonlyArray<{ readonly value: number; readonly label: string }> =
  Object.freeze([
    { value: 8, label: '#8 — Full Center Roof' },
    { value: 0, label: '#0 — North Slope Edge' },
    { value: 1, label: '#1 — East Slope Edge' },
    { value: 2, label: '#2 — South Slope Edge' },
    { value: 3, label: '#3 — West Slope Edge' },
    { value: 4, label: '#4 — NW Outer Corner' },
    { value: 5, label: '#5 — NE Outer Corner' },
    { value: 6, label: '#6 — SE Outer Corner' },
    { value: 7, label: '#7 — SW Outer Corner' },
    { value: 9, label: '#9 — NW Inner Valley' },
    { value: 10, label: '#10 — NE Inner Valley' },
    { value: 11, label: '#11 — SE Inner Valley' },
    { value: 12, label: '#12 — SW Inner Valley' },
  ])

function splitIdentifierWords(raw: string): string {
  return raw
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b[a-z]/g, ch => ch.toUpperCase())
}

export function humanizeArcanumTileName(rawCode: string, isFacade = false): HumanizedCatalogAsset {
  const code = rawCode.trim()
  if (isFacade) {
    const title = splitIdentifierWords(code) || code
    return {
      title,
      code,
      subtitle: `Facade · ${code}`,
      biome: 'facade',
    }
  }

  // Pattern 1: <MatA:3>bse0<variant:a-z> (e.g. CF1bse0a -> Cave Floor 1 · Base A)
  const baseMatch = code.match(/^([A-Za-z0-9]{3})bse0?([A-Za-z0-9]+)$/i)
  if (baseMatch) {
    const prefix = baseMatch[1]!.toLowerCase()
    const variant = baseMatch[2]!.toUpperCase()
    const spec = TILE_MATERIAL_BY_PREFIX[prefix]
    if (spec) {
      return {
        title: `${spec.label} · Base ${variant}`,
        code,
        subtitle: `${code} · ${spec.biome}`,
        biome: spec.biome,
      }
    }
  }

  // Pattern 2: <MatA:3><MatB:3><edge:1-9><variant:a-z> (e.g. snwICE1a -> Snow Drift -> Ice Sheet · 1A)
  const blendMatch = code.match(/^([A-Za-z0-9]{3})([A-Za-z0-9]{3})(\d[A-Za-z]?)$/)
  if (blendMatch) {
    const pA = blendMatch[1]!.toLowerCase()
    const pB = blendMatch[2]!.toLowerCase()
    const edge = blendMatch[3]!.toUpperCase()
    const specA = TILE_MATERIAL_BY_PREFIX[pA]
    const specB = TILE_MATERIAL_BY_PREFIX[pB]
    if (specA && specB) {
      return {
        title: `${specA.label} → ${specB.label} (${edge})`,
        code,
        subtitle: `${code} · Blend`,
        biome: specA.biome,
      }
    }
    if (specA) {
      return {
        title: `${specA.label} Edge (${edge})`,
        code,
        subtitle: code,
        biome: specA.biome,
      }
    }
  }

  // Fallback prefix check
  const p3 = code.slice(0, 3).toLowerCase()
  const fallbackSpec = TILE_MATERIAL_BY_PREFIX[p3]
  if (fallbackSpec) {
    return {
      title: `${fallbackSpec.label} (${code.slice(3)})`,
      code,
      subtitle: code,
      biome: fallbackSpec.biome,
    }
  }

  return {
    title: splitIdentifierWords(code) || code,
    code,
    subtitle: code,
    biome: 'stone',
  }
}

export function humanizeArcanumRoofName(rawCode: string): HumanizedCatalogAsset {
  const code = rawCode.trim()
  const known = ROOF_STYLE_BY_CODE[code.toLowerCase()]
  return {
    title: known ? `${known} Roof` : `${splitIdentifierWords(code)} Roof`,
    code,
    subtitle: `4×4 Roof Set · ${code}`,
  }
}

export const SAFE_XYWH_VIEW_BOX_PATTERN = /^xywh\(\d+px \d+px \d+px \d+px\)$/
const SAFE_CATALOG_RESOURCE_PATH_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/_-]{1,159}$/

export function isSafeCatalogResourcePath(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  const trimmed = raw.trim()
  if (!trimmed || trimmed.includes('..') || trimmed.includes('//')) return false
  return SAFE_CATALOG_RESOURCE_PATH_PATTERN.test(trimmed)
}

export function buildSafeSpriteThumbnailUrl(resourcePath: unknown): string | undefined {
  if (!isSafeCatalogResourcePath(resourcePath)) return undefined
  return `asset://Gfx/2D/${resourcePath.trim()}/0/North/Sprite.png`
}

export function buildSafeViewBoxCss(viewBox?: string): string {
  return viewBox && SAFE_XYWH_VIEW_BOX_PATTERN.test(viewBox) ? `object-view-box:${viewBox};` : ''
}

export function humanizeArcanumLightName(rawCode: string): HumanizedCatalogAsset {
  const code = rawCode.trim()
  const diskMatch = code.match(/^disk(\d+x\d+)$/i)
  if (diskMatch) {
    return {
      title: `Point Light Halo (${diskMatch[1]!.replace(/x/i, '×')})`,
      code,
      subtitle: `Radial Light · ${code}`,
    }
  }
  const dirMap: Readonly<Record<string, string>> = {
    ul: 'Corner Spotlight (Upper-Left)',
    ur: 'Corner Spotlight (Upper-Right)',
    ll: 'Corner Spotlight (Lower-Left)',
    lr: 'Corner Spotlight (Lower-Right)',
    lightflicker: 'Flickering Torch / Brazier',
    largelight: 'Large Streetlamp Halo',
    'stained-glass': 'Cathedral Stained Glass',
    'object-shadow': 'Soft Object Shadow Mask',
  }
  const mapped = dirMap[code.toLowerCase()]
  return {
    title: mapped ?? splitIdentifierWords(code),
    code,
    subtitle: `Light Mask · ${code}`,
  }
}

export function humanizeWallResourceStem(stem: string, protoId?: number): string {
  const p3 = stem.slice(0, 3).toLowerCase()
  const style = WALL_STYLE_BY_PREFIX[p3] ?? splitIdentifierWords(p3)
  const rolePart = stem.slice(3, 6).toLowerCase()
  const roleMap: Readonly<Record<string, string>> = {
    bse: 'Straight Segment',
    bcl: 'Left Corner',
    bcr: 'Right Corner',
    btj: 'T-Junction',
    bcx: 'Cross Pillar',
    win: 'Window Wall',
    dor: 'Door Frame',
    end: 'End Pillar',
    pil: 'Column',
  }
  const role = roleMap[rolePart] ?? stem.slice(3)
  return protoId !== undefined ? `${style} · ${role}` : `${style} (${stem})`
}

export function resolveCritterFallbackThumbnail(race?: string, gender?: string): string {
  const r = (race ?? '').toLowerCase()
  const isFemale = (gender ?? '').toLowerCase() === 'female'
  if (r.includes('dwarf')) return 'asset://gui/portraits/dwm1.png'
  if (r.includes('half-elf') || r.includes('halfelf')) {
    return isFemale ? 'asset://gui/portraits/elf1.png' : 'asset://gui/portraits/elm1.png'
  }
  if (r.includes('elf')) {
    return isFemale ? 'asset://gui/portraits/elf1.png' : 'asset://gui/portraits/elm1.png'
  }
  if (r.includes('gnome')) return 'asset://gui/portraits/gnm1.png'
  if (r.includes('halfling')) return 'asset://gui/portraits/ham1.png'
  if (r.includes('half-orc') || r.includes('halforc')) return 'asset://gui/portraits/hom1.png'
  if (r.includes('ogre')) return 'asset://gui/portraits/hgm1.png'
  if (r.includes('human')) {
    return isFemale ? 'asset://gui/portraits/huf1.png' : 'asset://gui/portraits/hum1.png'
  }
  return 'asset://gui/sprites/racehumanicon.png'
}

export function humanizeFallbackResourceName(
  resourcePath: string | undefined,
  subType: string,
  protoId?: number,
): string {
  if (!resourcePath) return protoId !== undefined ? `${subType} #${protoId}` : subType
  const stem = resourcePath.split('/').pop() ?? resourcePath
  if (subType === 'Wall') {
    return humanizeWallResourceStem(stem, protoId)
  }
  const cleaned = stem.replace(/^[gi]_/, '')
  return splitIdentifierWords(cleaned) || (protoId !== undefined ? `${subType} #${protoId}` : stem)
}
