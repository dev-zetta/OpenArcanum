// SPDX-License-Identifier: GPL-3.0-or-later
// Owned joined route fixture: actual GameMap/Sector acquisition and native bytes. This copies the genuine current-word fixture
// so existing shared fixture defaults remain byte-for-byte unchanged. All source alterations are encoded into
// authored native PRO/MOB bytes BEFORE projection/admission. The NPC MOB owns
// UniqueNpc CURRENT_AID D0302000; its canonical PRO remains Critter2A002000.
// No runtime source/AID relabel, owned Combat/AI or restore/Server grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const { buildArtAtlases } =
  require('../../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../../asset-converter/lib/src/art/ArtAtlas.cjs')
const { createSpellEyeCandyFixture } =
  require('./original-spell-eye-candy.cts') as import('./original-spell-eye-candy.cts').SpellEyeCandyFixtures
export interface OriginalNpcCohortRouteWorldOptions {
  /** Native Reference boundary tests: a genuine empty same-World map before Reference admission. */
  referenceAnnex?: boolean
  /** Fresh true fixed structures for native run tests; real inventory prototypes remain mutable. */
  referenceFixedInitialStructure?: boolean
  /** Native late-getter boundary test: allocate the same controlled PC before Source map loading. */
  referenceControlledFirst?: boolean
  /** Observe the actual Scope receiver; cannot replace its current-map result. */
  observeReferenceScope?: (scope: unknown) => void
  /** Owned native Portal/Scenery/Trap plus actual authored static ART, before admission. */
  routeObjects?: boolean
  /** Effects-only opt-ins; source/MES and RNG profile are selected before load. */
  routeDryTerrain?: boolean
  routeOriginalRandom?: boolean
  routeTriggerableTrap?: boolean
  /** Native Source slot3 before encoding; Engine fixture stays intentionally unbound. */
  routePortalUnlock?: 'bound' | 'zero'
  /** Explicit opt-in private PC word writer; all shared defaults unchanged. */
  pcCurrentAid?: boolean
  /** Owned encoded source Armor+Key, never a runtime inventory injection. */
  npcInventory?: boolean
  /** Planner-only native fields encoded before projection, default unchanged. */
  plannerFire?: boolean
  /** Exact native slot test;0 is carried and1000..1008 is equipment. */
  plannerArmorSlot?: number
  /** First-match test: Key precedes Armor at the same native equipment slot. */
  plannerFirstKey?: boolean
  /** Omitted native cells plus an initial8152; never post-loader relabeling. */
  plannerSparse?: 'partial' | 'empty'
  /** Real private offset dispatch installed before Ground/Light admission. */
  sourceOffset?: (actor: any) => readonly [number, number] | null
  /** Populate actual loaded tile/sector occupancy for physical motion tests. */
  motionOccupancy?: boolean
  /** Only focused native-item tests: use actual Sector tile registration for source held items. */
  motionItemOccupancy?: boolean
  /** Genuine canonical carrying provider for Run-enabled motion tests only. */
  motionRunCarrying?: boolean
  packedBackstab?: number
  initialNpcOverlay?: 'null' | 'zero' | 'occupied'
  initialNpcUnderlay?: 'zero' | 'occupied'
  sourcePool?: boolean
  deferBackend?: boolean
  /** Explicit host public timeline counter, independent of source authority. */
  publicationEpoch?: () => number
  /** Native supplier override BEFORE projection/admission; defaults unchanged. */
  sourceBlitScale?: number
  /** Independent test-owned encounter ledger; never source-game Combat/XP proof. */
  encounters?: { readonly rewards: Readonly<Record<string, number>>; readonly completed: () => readonly string[] }
}
async function createOriginalNpcCohortRouteWorld(
  t: import('node:test').TestContext,
  api: any,
  options: OriginalNpcCohortRouteWorldOptions = {},
) {
  const MAP = 'Arcanum1-024-fixed'
  const SOGG = '66666666-7777-4888-8999-AAAAAAAAAAAA',
    SOGG_PATH = `${MAP}/Sector/1315/1409/Npc/${SOGG}.json`
  const NPC = 'AB557CA0-158F-11D4-8F1D-00E02920220C',
    NPC_PATH = `${MAP}/Sector/1315/1409/Npc/${NPC}.json`
  const ARMOR = '11111111-2222-4333-8444-555555555551',
    KEY = '11111111-2222-4333-8444-555555555552',
    ARMOR2 = '11111111-2222-4333-8444-555555555553'
  const LUKAN = '326EEB5C-FFE5-11D3-8F1D-00E02920220C',
    LUKAN_PATH = `${MAP}/Sector/1315/1409/Npc/${LUKAN}.json`,
    OTHER = '11111111-2222-4333-8444-555555555599',
    OTHER_PATH = `${MAP}/Sector/1315/1409/Npc/${OTHER}.json`
  const attributes = () =>
    Object.fromEntries(
      ['strength', 'dexterity', 'constitution', 'beauty', 'intelligence', 'perception', 'willpower', 'charisma'].map(
        id => [id, 8],
      ),
    )
  function id(kind: 'prototype' | 'blocked' | 'guid', value: number | string) {
    const bytes = Buffer.alloc(24)
    bytes.writeInt16LE(kind === 'prototype' ? 1 : kind === 'blocked' ? -1 : 2)
    if (kind === 'prototype') bytes.writeUInt32LE(value as number, 8)
    if (kind === 'guid') {
      const [a, b, c, d, e] = (value as string).split('-')
      bytes.writeUInt32LE(parseInt(a!, 16), 8)
      bytes.writeUInt16LE(parseInt(b!, 16), 12)
      bytes.writeUInt16LE(parseInt(c!, 16), 14)
      Buffer.from(d! + e!, 'hex').copy(bytes, 16)
    }
    return api.objects.decodeOriginalObjectId(bytes)
  }
  function integers(values: readonly number[]) {
    const mask: number[] = [],
      entries = values.map((value, slot) => {
        while (mask.length <= slot >>> 5) mask.push(0)
        mask[slot >>> 5] = (mask[slot >>> 5]! | (2 ** (slot & 31))) >>> 0
        const bytes = Buffer.alloc(4)
        bytes.writeUInt32LE(value >>> 0)
        return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
      })
    return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 17, mask, entries }
  }
  function missingFire(value: number | undefined) {
    const full = integers(value === undefined ? [] : [value])
    if (value !== undefined) full.mask.push(0) // actual retained bitsets may own trailing zero words
    return full
  }
  function sourceObject(
    typeId: 1 | 3 | 7 | 11 | 15 | 16 | 17,
    storage: 'prototype' | 'mobile',
    fields: Record<string, unknown>,
    selectedPrototype?: number,
    guid = NPC,
  ) {
    const schema = api.objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
      prototype = selectedPrototype ?? (typeId === 15 ? 16086 : 17190),
      all: any = {}
    if (storage === 'prototype')
      for (const section of schema.sections)
        for (const field of section.fields) all[field.name] = field.storage === 'i' ? 0 : null
    Object.assign(all, fields)
    const sections = schema.sections.map((section: any) => {
      const mask = Array.from({ length: Math.ceil(section.fields.length / 32) }, () => 0)
      section.fields.forEach((field: any, index: number) => {
        if (Object.hasOwn(all, field.name)) mask[index >>> 5] = (mask[index >>> 5]! | (2 ** (index & 31))) >>> 0
      })
      return { name: section.name, mask, source: { offset: 0, length: 0 } }
    })
    const record = {
      format: 'openarcanum-original-object',
      storage,
      version: 119,
      sourceEntry: `owned/${prototype}.${storage === 'prototype' ? 'pro' : 'mob'}`,
      sourceSha256: '',
      source: { offset: 0, length: 0 },
      prototype,
      type: schema.name,
      typeId,
      prototypeId: storage === 'prototype' ? id('blocked', 0) : id('prototype', prototype),
      serializedId: storage === 'prototype' ? id('prototype', prototype) : id('guid', guid),
      fieldCount: storage === 'prototype' ? null : Object.keys(all).length,
      sections,
      fields: all,
      fieldSpans: {},
    }
    return api.objects.parseOriginalObject(api.objects.encodeOriginalObject(record), {
      storage,
      sourceEntry: record.sourceEntry,
    })
  }
  function catalog(
    packedBackstab = 0,
    initialNpcOverlay?: 'null' | 'zero' | 'occupied',
    initialNpcUnderlay?: 'zero' | 'occupied',
    sourceBlitScale = 0,
    npcInventory = false,
    plannerFire = false,
    plannerArmorSlot = 1006,
    plannerFirstKey = false,
    plannerSparse?: 'partial' | 'empty',
    routeObjects = false,
    routeTriggerableTrap = false,
    routePortalUnlock?: 'bound' | 'zero',
  ) {
    const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0],
      npcStats = [...pcStats]
    npcStats[17] = 12
    npcStats[27] = 4
    const common = {
      FLAGS: 16432,
      BLIT_SCALE: sourceBlitScale,
      CURRENT_AID: 0x28002000,
      AID: 0x28002000,
      LIGHT_AID: -1,
      OVERLAY_FORE: integers(Array(7).fill(0xffffffff)),
      OVERLAY_BACK: integers(Array(7).fill(0xffffffff)),
      UNDERLAY: integers(Array(4).fill(0xffffffff)),
      OVERLAY_LIGHT_AID: integers([0, 0xffffffff, 0xffffffff, 0xffffffff]),
      OVERLAY_LIGHT_FLAGS: integers([0x24, 0, 0, 0]),
      OVERLAY_LIGHT_COLOR: integers([0, 0, 0, 0]),
      CRITTER_BASIC_SKILL_IDX: integers(Array.from({ length: 12 }, (_, index) => (index === 4 ? packedBackstab : 0))),
      CRITTER_TECH_SKILL_IDX: integers(Array(4).fill(0)),
    }
    const player = sourceObject(15, 'prototype', {
      ...common,
      CRITTER_STAT_BASE_IDX: integers(pcStats),
      CRITTER_EFFECTS_IDX: integers([64]),
      CRITTER_EFFECT_CAUSE_IDX: integers([0]),
    })
    const prototype = sourceObject(16, 'prototype', {
      ...common,
      CURRENT_AID: 0x2a002000,
      AID: 0x2a002000,
      NPC_AI_DATA: 31,
      HP_ADJ: 2,
      CRITTER_STAT_BASE_IDX: integers(npcStats),
      CRITTER_EFFECTS_IDX: integers([82, 68]),
      CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
    })
    const mobile = sourceObject(16, 'mobile', {
      LOCATION: { kind: 'int64', low: 90219, high: 84164 },
      CURRENT_AID: 0xd0302000 | 0,
      HP_DAMAGE: 3,
      ...(initialNpcUnderlay
        ? { UNDERLAY: integers([initialNpcUnderlay === 'zero' ? 0 : 23, ...Array(3).fill(0xffffffff)]) }
        : {}),
      ...(initialNpcOverlay
        ? {
            OVERLAY_FORE:
              initialNpcOverlay === 'null'
                ? null
                : integers([initialNpcOverlay === 'zero' ? 0 : 23, ...Array(6).fill(0xffffffff)]),
          }
        : {}),
    })
    const soggStats = [...pcStats]
    soggStats[0] = 10
    soggStats[1] = 10
    soggStats[17] = 2
    soggStats[18] = 2100
    soggStats[19] = 100
    soggStats[21] = 0
    soggStats[27] = 7
    const soggPrototype = sourceObject(
      16,
      'prototype',
      {
        ...common,
        CRITTER_STAT_BASE_IDX: integers(soggStats),
        CRITTER_FLAGS: 0x08000000,
        NPC_FLAGS: 2,
        NPC_AI_DATA: 31,
        NPC_REACTION_BASE: 50,
        NPC_SOCIAL_CLASS: 7,
        NPC_WAIT: 2,
        CRITTER_EFFECTS_IDX: integers([82, 71]),
        CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
      },
      17256,
    )
    const sogg = sourceObject(16, 'mobile', { LOCATION: { kind: 'int64', low: 90219, high: 84172 } }, 17256, SOGG)
    const lukanStats = [10, 8, 9, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, -300, 0, 0, 0, 0, 0, 20, 1, 0],
      lukanPrototype = sourceObject(
        16,
        'prototype',
        {
          ...common,
          CURRENT_AID: 0x28103010,
          AID: 0x28103010,
          BLIT_SCALE: 100,
          CRITTER_STAT_BASE_IDX: integers(lukanStats),
          NPC_FLAGS: 66,
          NPC_AI_DATA: 2,
          NPC_REACTION_BASE: 50,
          NPC_SOCIAL_CLASS: 9,
          CRITTER_EFFECTS_IDX: integers([84, 64]),
          CRITTER_EFFECT_CAUSE_IDX: integers([2, 0]),
          ...(plannerFire
            ? {
                RESISTANCE_IDX: plannerSparse
                  ? missingFire(plannerSparse === 'partial' ? 0 : undefined)
                  : integers([0, 0, 0, 0, 0]),
              }
            : {}),
        },
        17106,
      ),
      lukan = sourceObject(
        16,
        'mobile',
        {
          LOCATION: { kind: 'int64', low: 90219, high: 84163 },
          NAME: 6428,
          ...(npcInventory
            ? {
                CRITTER_INVENTORY_NUM: plannerSparse ? 3 : 2,
                CRITTER_INVENTORY_LIST_IDX: {
                  kind: 'sparse-array',
                  elementSize: 24,
                  serializedBitsetId: 0,
                  mask: [plannerSparse ? 7 : 3],
                  entries: (plannerSparse ? [ARMOR, ARMOR2, KEY] : plannerFirstKey ? [KEY, ARMOR] : [ARMOR, KEY]).map(
                    (guid, slot) => {
                      const value = id('guid', guid)
                      return { slot, bytes: value.raw, value }
                    },
                  ),
                },
              }
            : {}),
        },
        17106,
        LUKAN,
      )
    // A second actual allocation of the same genuine17106 PRO. Its owned MOB
    // is encoded before catalog/region conversion; no live actor relabel.
    const otherBytes = api.objects.encodeOriginalObject(
        sourceObject(16, 'mobile', { LOCATION: { kind: 'int64', low: 90219, high: 84165 }, NAME: 6428 }, 17106, OTHER),
      ),
      other = api.objects.parseOriginalObject(otherBytes, { storage: 'mobile', sourceEntry: 'owned/' + OTHER + '.mob' })
    // Full native schemas/PROs and MOB parents are authored before conversion.
    // Weight50+1 is intentionally nonempty; this is not campaign loot proof.
    const itemCommon = {
        FLAGS: 0,
        CURRENT_AID: 0x60000042,
        AID: 0x60000042,
        LIGHT_AID: -1,
        OVERLAY_FORE: integers(Array(7).fill(0xffffffff)),
        OVERLAY_BACK: integers(Array(7).fill(0xffffffff)),
        UNDERLAY: integers(Array(4).fill(0xffffffff)),
        OVERLAY_LIGHT_AID: integers([0, 0xffffffff, 0xffffffff, 0xffffffff]),
        OVERLAY_LIGHT_FLAGS: integers([0x24, 0, 0, 0]),
        OVERLAY_LIGHT_COLOR: integers([0, 0, 0, 0]),
        ITEM_WEIGHT: 50,
        ITEM_MAGIC_WEIGHT_ADJ: 0,
      },
      inventoryPrototypes = npcInventory
        ? [
            sourceObject(
              7,
              'prototype',
              {
                ...itemCommon,
                ...(plannerFire
                  ? {
                      ARMOR_RESISTANCE_ADJ_IDX: plannerSparse === 'empty' ? missingFire(10) : integers([0, 3, 0, 0, 0]),
                      ARMOR_MAGIC_RESISTANCE_ADJ_IDX: plannerSparse
                        ? missingFire(undefined)
                        : integers([0, 0, 0, 0, 0]),
                      ITEM_MAGIC_TECH_COMPLEXITY: 0,
                    }
                  : {}),
              },
              8090,
            ),
            sourceObject(
              11,
              'prototype',
              { ...itemCommon, CURRENT_AID: 0x60000006, AID: 0x60000006, ITEM_WEIGHT: 1, KEY_KEY_ID: 3 },
              12080,
            ),
            ...(plannerSparse
              ? [
                  sourceObject(
                    7,
                    'prototype',
                    {
                      ...itemCommon,
                      ITEM_WEIGHT: 1,
                      ITEM_MAGIC_TECH_COMPLEXITY: 0,
                      ARMOR_RESISTANCE_ADJ_IDX: missingFire(plannerSparse === 'partial' ? 0 : undefined),
                      ARMOR_MAGIC_RESISTANCE_ADJ_IDX: missingFire(undefined),
                    },
                    8152,
                  ),
                ]
              : []),
          ]
        : [],
      inventoryMobiles = npcInventory
        ? [
            sourceObject(
              7,
              'mobile',
              {
                LOCATION: { kind: 'int64', low: 90219, high: 84167 },
                FLAGS: 0x1000,
                ITEM_PARENT: id('guid', LUKAN),
                ITEM_INV_LOCATION: plannerArmorSlot,
              },
              8090,
              ARMOR,
            ),
            sourceObject(
              11,
              'mobile',
              {
                LOCATION: { kind: 'int64', low: 90219, high: 84167 },
                FLAGS: 0x1000,
                ITEM_PARENT: id('guid', LUKAN),
                ITEM_INV_LOCATION: plannerFirstKey ? plannerArmorSlot : 0,
              },
              12080,
              KEY,
            ),
            ...(plannerSparse
              ? [
                  sourceObject(
                    7,
                    'mobile',
                    {
                      LOCATION: { kind: 'int64', low: 90219, high: 84167 },
                      FLAGS: 0x1000,
                      ITEM_PARENT: id('guid', LUKAN),
                      ITEM_INV_LOCATION: 0,
                    },
                    8152,
                    ARMOR2,
                  ),
                ]
              : []),
          ]
        : []
    const unlockSlot = () => {
      const bytes = Buffer.alloc(12)
      bytes.writeUInt32LE(0xdeadbeef, 0)
      bytes.set([1, 2, 3, 4], 4)
      bytes.writeInt32LE(routePortalUnlock === 'bound' ? 123 : 0, 8)
      return {
        kind: 'sparse-array',
        elementSize: 12,
        serializedBitsetId: 17,
        mask: [8],
        entries: [{ slot: 3, bytes: bytes.toString('hex'), value: bytes.toString('hex') }],
      }
    }
    const routeGuids = [
        '11111111-2222-4333-8444-555555555601',
        '11111111-2222-4333-8444-555555555602',
        '11111111-2222-4333-8444-555555555603',
      ],
      routeSpecs = routeObjects
        ? [
            {
              type: 1 as const,
              prototype: 2010,
              art: 0x30000400,
              location: [84166, 90219],
              fields: {
                PORTAL_FLAGS: 0,
                PORTAL_KEY_ID: 0,
                ...(routePortalUnlock ? { SCRIPTS_IDX: unlockSlot() } : {}),
              },
            },
            {
              type: 3 as const,
              prototype: 4010,
              art: 0x40000000,
              location: [84167, 90220],
              fields: { SCENERY_FLAGS: 0 },
            },
            {
              type: 17 as const,
              prototype: 18010,
              art: 0x40080000,
              location: [84168, 90221],
              fields: { TRAP_FLAGS: 0, ...(routeTriggerableTrap ? { FLAGS: 0x1000000 } : {}) },
            },
          ]
        : [],
      routePrototypes = routeSpecs.map(row =>
        sourceObject(
          row.type,
          'prototype',
          {
            FLAGS: 0,
            CURRENT_AID: row.art,
            AID: row.art,
            LIGHT_AID: -1,
            BLIT_SCALE: 100,
            OVERLAY_FORE: integers(Array(7).fill(0xffffffff)),
            OVERLAY_BACK: integers(Array(7).fill(0xffffffff)),
            UNDERLAY: integers(Array(4).fill(0xffffffff)),
            OVERLAY_LIGHT_AID: integers([0, 0xffffffff, 0xffffffff, 0xffffffff]),
            OVERLAY_LIGHT_FLAGS: integers([0x24, 0, 0, 0]),
            OVERLAY_LIGHT_COLOR: integers([0, 0, 0, 0]),
            ...row.fields,
          },
          row.prototype,
        ),
      ),
      routeMobiles = routeSpecs.map((row, index) =>
        sourceObject(
          row.type,
          'mobile',
          { LOCATION: { kind: 'int64', low: row.location[1], high: row.location[0] } },
          row.prototype,
          routeGuids[index]!,
        ),
      )
    const registry = [
      {
        sourcePath: '16086.json',
        mapId: MAP,
        type: 'Pc',
        prototype: 16086,
        role: 'controlled-prototype',
        originalId: player.serializedId,
      },
      {
        sourcePath: NPC_PATH,
        mapId: MAP,
        type: 'Npc',
        prototype: 17190,
        role: 'source',
        originalId: mobile.serializedId,
      },
      {
        sourcePath: SOGG_PATH,
        mapId: MAP,
        type: 'Npc',
        prototype: 17256,
        role: 'source',
        originalId: sogg.serializedId,
      },
      {
        sourcePath: LUKAN_PATH,
        mapId: MAP,
        type: 'Npc',
        prototype: 17106,
        role: 'source',
        originalId: lukan.serializedId,
      },
      {
        sourcePath: OTHER_PATH,
        mapId: MAP,
        type: 'Npc',
        prototype: 17106,
        role: 'source',
        originalId: other.serializedId,
      },
      ...[...inventoryMobiles, ...routeMobiles].map(record => ({
        sourcePath: `${MAP}/Sector/1315/1409/${record.type}/${record.serializedId.id}.json`,
        mapId: MAP,
        type: record.type,
        prototype: record.prototype,
        role: 'source',
        originalId: record.serializedId,
      })),
    ]
    const output = api.converter.prepareOriginalSocialCatalog({
      sourceProfile: 'owned-resource-source-v1',
      registry,
      actors: [
        { sourcePath: '16086.json', mapId: MAP, record: player, prototype: player },
        { sourcePath: NPC_PATH, mapId: MAP, record: mobile, prototype },
        { sourcePath: SOGG_PATH, mapId: MAP, record: sogg, prototype: soggPrototype },
        { sourcePath: LUKAN_PATH, mapId: MAP, record: lukan, prototype: lukanPrototype },
        { sourcePath: OTHER_PATH, mapId: MAP, record: other, prototype: lukanPrototype },
      ],
      aiPackets: {
        sourceEntry: 'owned/ai.mes',
        bytes: Buffer.from(
          '{2}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n{31}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n',
        ),
      },
      effectRules: {
        sourceEntry: 'owned/effect.mes',
        bytes: Buffer.from(
          '{64}{}\n{84}{dx +2, in +1, pe +2}\n{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{82}{st +1, in -1}\n{68}{wp +2, haggle +2, badreactionadj +10, cn -2, age +70}\n',
        ),
      },
    })
    const world = registry.map(({ originalId, ...row }: any) => row)
    return {
      player,
      prototype,
      mobile,
      soggPrototype,
      sogg,
      lukanPrototype,
      lukan,
      other,
      inventoryPrototypes,
      inventoryMobiles,
      routePrototypes,
      routeMobiles,
      output,
      world,
      value: api.social.readOriginalSocialCatalog(output.bytes, output.descriptor, world),
    }
  }

  const hash = (bytes: Uint8Array | string) => require('node:crypto').createHash('sha256').update(bytes).digest('hex')
  /** The shared two-frame ART500 fixture is intentionally not the selected
   *13-frame source150/2 timing. Author tiny native ART suppliers BEFORE load,
   * then regenerate and hash their real Meta/Stage/PNG through the converter. */
  function selectedSpellFixture() {
    const f = createSpellEyeCandyFixture({
        castingEntries: true,
        text: 'Art: 373, Palette: 1, Scale: 100%, Blend: Add, Sound: 24070, Flags: overlay_fb | animates',
      }),
      store = (path: string, bytes: Buffer) => {
        f.files.set(path, bytes)
        return { path, sha256: hash(bytes) }
      }
    const names = Buffer.from('{373}{Owned}\n')
    f.files.set(f.document.names.path, names)
    f.document.names.sha256 = hash(names)
    for (const row of f.document.art) {
      const frames = 13,
        raw = Buffer.alloc(132 + 1024 + frames * 28 + frames)
      raw.writeUInt32LE(1, 0)
      raw.writeInt32LE(15, 4)
      raw.writeUInt32LE(8, 8)
      raw.writeUInt32LE(1, 12)
      raw.writeInt32LE(frames, 32)
      raw.writeUInt32LE(0x00112233, 132 + 4)
      for (let frame = 0; frame < frames; frame++) {
        const at = 132 + 1024 + frame * 28
        raw.writeUInt32LE(1, at)
        raw.writeUInt32LE(1, at + 4)
        raw.writeUInt32LE(1, at + 8)
        raw[132 + 1024 + frames * 28 + frame] = 1
      }
      const built = buildArtAtlases(raw, row.source.sourceEntry!, row.resourcePath, { missingPalette: 'fallback-zero' })
      f.files.set(row.source.path, raw)
      row.source.sha256 = hash(raw)
      f.files.set(row.meta.path, Buffer.from(JSON.stringify(built.meta)))
      row.meta.sha256 = hash(f.files.get(row.meta.path)!)
      row.stages = built.sheets.map(sheet => ({
        rotation: ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'].indexOf(
          sheet.direction,
        ),
        palette: sheet.paletteSlot,
        stage: store(
          `Gfx/2D/${row.resourcePath}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`,
          Buffer.from(JSON.stringify(sheet.stage)),
        ),
        texture: store(
          `Gfx/2D/${row.resourcePath}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`,
          Buffer.from(sheet.png),
        ),
      }))
    }
    return f
  }
  async function campaignContent(source: ReturnType<typeof catalog>) {
    const files = new Map<string, Buffer>(),
      put = (name: string, value: unknown) => {
        const bytes = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
        files.set(name, bytes)
        return { path: name, sha256: hash(bytes) }
      }
    const calendarSource = put('source/calendar.mes', Buffer.from('{4}{1885}{5}{15}'))
    const calendar = await api.loadOriginalCalendar(
      {
        format: 'openarcanum-original-calendar',
        version: 1,
        profile: 'source-arcanum-calendar-v1',
        sourceEntry: 'rules/gameinit.mes',
        source: calendarSource,
      },
      { readBytes: async (name: string) => files.get(name) },
    )
    files.set('source/catalog.json', Buffer.from(source.output.bytes))
    const socialModule = put('source/social-module.json', {
        ...source.output.descriptor,
        catalog: 'source/catalog.json',
      }),
      mes = (entry: string, text: string) => ({ sourceEntry: entry, ...put('source/' + entry, Buffer.from(text)) })
    const words = [1, 0, ...Array(21).fill(-1)].join(' ')
    const descriptor = {
      format: 'openarcanum-original-campaign',
      version: 1,
      profile: 'source-arcanum-neutral-pc-campaign-v1',
      statePolicy: 'world-module-shared-v1',
      difficulty: 1,
      calendarIdentity: calendar.identity,
      socialModule,
      sources: {
        quests: mes('rules/gamequest.mes', `{0001}{${words}}`),
        questExperience: mes('rules/xp_quest.mes', '{1}{0}'),
        areas: mes('mes/gamearea.mes', '{0}{1, 2, 0, 0 /Owned Origin/Owned description.}'),
        story: mes('mes/storystate.mes', '{0}{Owned initial story}'),
        rumors: ['m2m', 'm2f', 'f2f', 'f2m', 'm2m_dumb'].map(name =>
          mes(`mes/game_rd_npc_${name}.mes`, '{20020}{Owned log entry}'),
        ),
      },
    }
    return api.loadOriginalCampaignContent(descriptor, {
      world: source.world,
      calendar,
      difficulty: 1,
      readBytes: async (name: string) => files.get(name),
      readJson: async (name: string) => {
        const bytes = files.get(name)
        return bytes && JSON.parse(bytes.toString('utf8'))
      },
    })
  }

  async function fixture(t: import('node:test').TestContext, options: OriginalNpcCohortRouteWorldOptions = {}) {
    const source = catalog(
        options.packedBackstab,
        options.initialNpcOverlay,
        options.initialNpcUnderlay,
        options.sourceBlitScale,
        options.npcInventory,
        options.plannerFire,
        options.plannerArmorSlot,
        options.plannerFirstKey,
        options.plannerSparse,
        options.routeObjects,
        options.routeTriggerableTrap,
        options.routePortalUnlock,
      ),
      prototypes = new Map([
        [16086, source.player],
        [17190, source.prototype],
        [17256, source.soggPrototype],
        [17106, source.lukanPrototype],
        ...[...source.inventoryPrototypes, ...source.routePrototypes].map(
          record => [record.prototype, record] as const,
        ),
      ]),
      mes = new Map([
        [
          'art/unique_npc/unique_npc.mes',
          new Map(Array.from({ length: 40 }, (_, index) => [index, index === 3 ? 'GnomeVillager' : 'fixture' + index])),
        ],
        ...(options.npcInventory
          ? [
              [
                'art/item/item_ground.mes',
                new Map([
                  [2020, 'owned_armor.ART'],
                  [6000, 'owned_key.ART'],
                ]),
              ] as const,
            ]
          : []),
      ]),
      sceneArtFiles = new Map<string, Buffer>(),
      sceneSuppliers: any[] = [],
      sceneBuilt = new Map<string, any>(),
      missingArt = Buffer.alloc(332),
      resolveArt = (raw: number) => {
        const resolved = api.formats.resolveOriginalVisualArt(raw, { mes, missingArt })
        if (!options.routeObjects || ![3, 4].includes(raw >>> 28)) return resolved
        let built = sceneBuilt.get(resolved.sourceEntry)
        if (!built) {
          const frames = raw >>> 28 === 3 ? 7 : 1,
            art = Buffer.alloc(132 + 1024 + frames * 28 + frames)
          art.writeUInt32LE(1, 0)
          art.writeInt32LE(10, 4)
          art.writeUInt32LE(8, 8)
          art.writeUInt32LE(1, 12)
          art.writeInt32LE(frames, 32)
          art.writeUInt32LE(0x00664422, 136)
          for (let frame = 0; frame < frames; frame++) {
            const at = 132 + 1024 + frame * 28
            art.writeUInt32LE(1, at)
            art.writeUInt32LE(1, at + 4)
            art.writeUInt32LE(1, at + 8)
            art[132 + 1024 + frames * 28 + frame] = 1
          }
          built = buildArtAtlases(art, resolved.sourceEntry, resolved.resourcePath)
          sceneBuilt.set(resolved.sourceEntry, built)
          const sourcePath = 'source/route-scene/' + resolved.sourceEntry
          sceneArtFiles.set(sourcePath, art)
          sceneSuppliers.push({
            sourceEntry: resolved.sourceEntry,
            path: sourcePath,
            sha256: hash(art),
            frames,
            rotations: built.meta.stageCount,
          })
          sceneArtFiles.set('Gfx/2D/' + resolved.resourcePath + '/Meta.json', Buffer.from(JSON.stringify(built.meta)))
          for (const sheet of built.sheets) {
            const base = 'Gfx/2D/' + resolved.resourcePath + '/' + sheet.paletteSlot + '/' + sheet.direction
            sceneArtFiles.set(base + '/Stage.json', Buffer.from(JSON.stringify(sheet.stage)))
            sceneArtFiles.set(base + '/Sprite.png', Buffer.from(sheet.png))
          }
        }
        return api.formats.applyOriginalVisualArtPresentation(resolved, {
          sourceFlags: built.source.flags,
          storedRotations: built.meta.stageCount,
          framesPerRotation: built.meta.frameCount,
          paletteSlots: built.meta.paletteSlots,
          sourceSha256: built.source.sha256,
        })
      },
      props = Buffer.alloc(24),
      words = (rows: readonly number[]) => {
        const bytes = Buffer.alloc(rows.length * 4)
        rows.forEach((v, i) => bytes.writeUInt32LE(v >>> 0, i * 4))
        return bytes
      }
    if (options.routeObjects) {
      for (const [name, text] of [
        ['art/portal/portal.mes', '{0}{owneddoor.ART}\n'],
        ['art/scenery/scenery.mes', '{0}{ownedscenery.ART}\n{1}{ownedtrap.ART}\n'],
      ] as const) {
        const bytes = Buffer.from(text)
        mes.set(name, new Map<number, string>(api.formats.parseOriginalMes(bytes)))
        sceneArtFiles.set('source/route-scene/' + name, bytes)
      }
    }
    missingArt.writeUInt32LE(0x37e1, 8)
    props.writeBigInt64LE(90240n, 8)
    props.writeBigInt64LE(84224n, 16)
    const tileAid = api.formats.encodeOriginalGroundArtId({
        type: 0,
        base: 0,
        transition: 0,
        points: 15,
        random: 0,
        outdoor: 1,
        flippableBase: 1,
        flippableTransition: 1,
        palette: 0,
        opaque: 0,
        flip: 0,
      }),
      sector = {
        sourceEntry: `owned/maps/${MAP}/${1409n + (1315n << 26n)}.sec`,
        bytes: (() => {
          const script = Buffer.alloc(12)
          script.writeInt32LE(-1, 8)
          const mask = Buffer.alloc(512)
          mask.writeUInt32LE(1 << (170 & 31), (170 >>> 5) * 4)
          return Buffer.concat([
            words([0]),
            words(Array(4096).fill(tileAid)),
            words([1, 0xaa0004]),
            words([0]),
            script,
            Buffer.alloc(24),
            mask,
            words([0]),
          ])
        })(),
      },
      mobiles = [
        { sourceEntry: `owned/maps/${MAP}/${NPC}.mob`, bytes: api.objects.encodeOriginalObject(source.mobile) },
        { sourceEntry: `owned/maps/${MAP}/${SOGG}.mob`, bytes: api.objects.encodeOriginalObject(source.sogg) },
        { sourceEntry: `owned/maps/${MAP}/${LUKAN}.mob`, bytes: api.objects.encodeOriginalObject(source.lukan) },
        { sourceEntry: `owned/maps/${MAP}/${OTHER}.mob`, bytes: api.objects.encodeOriginalObject(source.other) },
        ...[...source.inventoryMobiles, ...source.routeMobiles].map(record => ({
          sourceEntry: `owned/maps/${MAP}/${record.serializedId.kind === 'guid' ? record.serializedId.id : 'invalid'}.mob`,
          bytes: api.objects.encodeOriginalObject(record),
        })),
      ],
      output = api.writer.prepareOriginalRegion({
        sourceProfile: 'independently-authored-source-salve',
        mapName: MAP,
        registry: api.parseOriginalMapList(`{5000}{${MAP},2,1,Type:START_MAP}`, 'owned/rules/MapList.mes'),
        propertiesSource: { sourceEntry: `owned/maps/${MAP}/map.prp`, bytes: props },
        sectorSources: [sector],
        mobileSources: mobiles,
        expectedMobileEntries: mobiles.map(row => row.sourceEntry),
        includeGroundCensus: true,
        prototypes,
        loadedSectorRegion: { x: 1315, y: 1409, width: 1, height: 1 },
        startLocation: [84163, 90219],
        tileNames: api.formats.parseOriginalTileNames(options.routeDryTerrain ? '{0}{aaa 3}' : '{0}{aaa/i 3}'),
        facadeNames: api.formats.parseOriginalFacadeNames('{0}{FixtureFacade}'),
        resolveArt,
      }),
      files = new Map<string, Buffer>([
        ...[...output.files].map(([name, bytes]: any) => [name, Buffer.from(bytes)] as [string, Buffer]),
        ...sceneArtFiles,
      ]),
      put = (name: string, value: unknown) => {
        const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
        files.set(name, bytes)
        return { path: name, sha256: hash(bytes) }
      },
      pcDoc = api.formats.projectOriginalEntity(source.player, source.player, {
        mapName: MAP,
        resolveArt: (raw: number) => resolveArt(raw).visual,
        prototype: true,
      }).document
    pcDoc.Critter.progressionSupported = true // explicit neutral-PC ledger policy, no Combat/Skills declaration
    const pcRef = put('Prototypes/Pc/16086.json', pcDoc),
      pcInstance = {
        Base: { prototype: 16086, location: [84163, 90219] },
        Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
      },
      controlledRef = put('16086.json', pcInstance)
    const referenceAnnex = options.referenceAnnex
      ? (() => {
          const annexId = MAP + '-reference-annex',
            properties = Buffer.alloc(24)
          properties.writeBigInt64LE(64n, 8)
          properties.writeBigInt64LE(64n, 16)
          // The independent owned census fixture uses this exact no-static SEC tail.
          const annexSector = {
              sourceEntry: `owned/maps/${annexId}/0.sec`,
              bytes: Buffer.concat([words([0]), words(Array(4096).fill(tileAid)), words([1, 0xaa0000]), words([0])]),
            },
            annexOutput = api.writer.prepareOriginalRegion({
              sourceProfile: 'independently-authored-reference-annex',
              mapName: annexId,
              registry: api.parseOriginalMapList(
                `{5000}{${MAP},2,1,Type:START_MAP}{5001}{${annexId},0,0,Type:START_MAP}`,
                'owned/rules/AnnexMapList.mes',
              ),
              propertiesSource: { sourceEntry: `owned/maps/${annexId}/map.prp`, bytes: properties },
              sectorSources: [annexSector],
              mobileSources: [],
              expectedMobileEntries: [],
              includeGroundCensus: true,
              prototypes: new Map(),
              loadedSectorRegion: { x: 0, y: 0, width: 1, height: 1 },
              startLocation: [0, 0],
              tileNames: api.formats.parseOriginalTileNames(options.routeDryTerrain ? '{0}{aaa 3}' : '{0}{aaa/i 3}'),
              facadeNames: api.formats.parseOriginalFacadeNames('{0}{FixtureFacade}'),
              resolveArt,
            })
          assert.deepEqual(
            [
              annexOutput.entities.entities.length,
              annexOutput.groundCensus.objects.length,
              annexOutput.groundCensus.mobiles.length,
              annexOutput.groundCensus.sectors.length,
            ],
            [0, 0, 0, 1],
          )
          for (const [name, bytes] of annexOutput.files) files.set(name, Buffer.from(bytes))
          return { id: annexId, sector: annexSector, output: annexOutput }
        })()
      : null
    const events = new EventEmitter(),
      logger = Object.getOwnPropertyDescriptor(globalThis, 'lll'),
      listing = [...files.keys()],
      assetLoader = {
        async loadJsonFile(name: string) {
          const bytes = files.get(name)
          return bytes ? JSON.parse(bytes.toString()) : null
        },
        async findDirs(prefix: string) {
          return [
            ...new Set(
              listing
                .filter(name => name.startsWith(prefix) && name.slice(prefix.length).includes('/'))
                .map(name => name.slice(prefix.length).split('/')[0]),
            ),
          ]
        },
        async findFiles(prefix: string, extension: string) {
          return listing
            .filter(
              name =>
                name.startsWith(prefix + '/') &&
                !name.slice(prefix.length + 1).includes('/') &&
                name.endsWith(extension),
            )
            .reverse()
        },
      },
      game: any = { options: { headless: true }, events, assetLoader },
      manager = new api.Manager(game),
      acquisition = manager.beginInitialSpatialAcquisition(),
      maps = new Map<string, any>(),
      liveWorld: any = { gameEngine: game, entityManager: manager, events, maps }
    game.world = liveWorld
    Object.defineProperty(globalThis, 'lll', { value: () => {}, configurable: true, writable: true })
    for (const row of output.entities.prototypes)
      await manager.loadPrototype(String(row.document.Base.prototype), row.relativePath)
    await manager.loadPrototype('16086', pcRef.path)
    const map = new api.GameMap(liveWorld, MAP)
    maps.set(MAP, map)
    let player: any
    if (options.referenceControlledFirst) {
      player = await manager.newEntity('0', pcInstance)
      player.sourcePath = '16086.json'
      player.map = map
    }
    await map.load(MAP)
    const sourceEntities = options.referenceControlledFirst
        ? [...manager.entities.values()].filter(entity => entity !== player)
        : [...manager.entities.values()],
      entries: any[] = sourceEntities.map(entity => ({ entity, role: 'source' }))
    if (!options.referenceControlledFirst) {
      player = await manager.newEntity('0', pcInstance)
      player.sourcePath = '16086.json'
      player.map = map
    }
    if (options.referenceControlledFirst) {
      assert.equal(manager.entities.values().next().value === player, true)
      assert.equal(sourceEntities.includes(player), false)
    }
    map.getSectorFromLocation(player.base.location).addEntity(player)
    if (referenceAnnex) {
      const annex = new api.GameMap(liveWorld, referenceAnnex.id)
      maps.set(referenceAnnex.id, annex)
      assert.equal(await annex.load(referenceAnnex.id), true)
      assert.equal(annex.width, 1)
      assert.equal(annex.height, 1)
    }
    api.bindAuthorityWorld(maps, map)
    const npc = entries.find(row => row.entity.sourcePath === NPC_PATH)?.entity,
      sogg = entries.find(row => row.entity.sourcePath === SOGG_PATH)?.entity,
      lukan = entries.find(row => row.entity.sourcePath === LUKAN_PATH)?.entity,
      other = entries.find(row => row.entity.sourcePath === OTHER_PATH)?.entity
    assert.equal(
      !!npc && !!sogg && !!lukan && !!other,
      true,
      'native region selected distinct genuine Source NPC allocations',
    )
    const rawInputs = [
        sector,
        ...mobiles,
        ...[
          source.prototype,
          source.soggPrototype,
          source.lukanPrototype,
          ...source.inventoryPrototypes,
          ...source.routePrototypes,
        ].map(record => ({ sourceEntry: record.sourceEntry, bytes: api.objects.encodeOriginalObject(record) })),
      ],
      groundDescriptor = {
        format: 'openarcanum-original-ground-sources',
        version: 1,
        maps: [
          {
            mapId: MAP,
            sourceDirectory: 'source/editor/mobs',
            census: put(`${MAP}/OriginalGroundCensus.json`, output.groundCensus),
            sources: rawInputs.map((row, index) => ({
              ...put(
                row.sourceEntry.endsWith('.mob')
                  ? 'source/editor/mobs/' + row.sourceEntry.split('/').at(-1)
                  : `source/ground/${index}.bin`,
                row.bytes,
              ),
              sourceEntry: row.sourceEntry,
            })),
          },
          ...(referenceAnnex
            ? [
                {
                  mapId: referenceAnnex.id,
                  sourceDirectory: 'source/editor/reference-annex-mobs',
                  census: put(referenceAnnex.id + '/OriginalGroundCensus.json', referenceAnnex.output.groundCensus),
                  sources: [
                    {
                      ...put('source/ground/reference-annex.sec', referenceAnnex.sector.bytes),
                      sourceEntry: referenceAnnex.sector.sourceEntry,
                    },
                  ],
                },
              ]
            : []),
        ],
      },
      sources = await api.loadOriginalGroundSources(groundDescriptor, {
        world: () => [...entries, { entity: player, role: 'controlled-prototype' }],
        region: referenceAnnex
          ? (id: string) =>
              id === MAP
                ? output.groundCensus.loadedSectorRegion
                : id === referenceAnnex.id
                  ? referenceAnnex.output.groundCensus.loadedSectorRegion
                  : null
          : (id: string) => (id === MAP ? output.groundCensus.loadedSectorRegion : null),
        listFiles: referenceAnnex
          ? async (directory: string) =>
              directory === 'source/editor/reference-annex-mobs'
                ? []
                : mobiles.map(row => 'source/editor/mobs/' + row.sourceEntry.split('/').at(-1))
          : async () => mobiles.map(row => 'source/editor/mobs/' + row.sourceEntry.split('/').at(-1)),
        async readBytes(name: string) {
          return files.get(name)
        },
        async readJson(name: string) {
          const bytes = files.get(name)
          return bytes && JSON.parse(bytes.toString())
        },
      }),
      baseline = api.captureOriginalGroundReferences(sources, manager, [...sourceEntities, player]),
      initial = api.captureOriginalRuntimeReferences(sources, baseline, manager, [...sourceEntities, player]),
      initialRows = api.captureOriginalRuntimeInitialRows(initial),
      history = null,
      initialWorld = api.captureAuthorityReferenceInitialWorld({
        manager,
        maps,
        player,
        sourceRows: initialRows,
        modernInitial: sourceEntities,
        contentIdentity: 'a'.repeat(64),
        ...(options.referenceFixedInitialStructure
          ? {
              fixedInitialStructure: true,
              fixedStructureExcludedPrototypes: source.inventoryPrototypes.map(record => record.prototype),
            }
          : {}),
      }),
      references = new api.References({
        manager,
        maps,
        universe: api.captureAuthorityReferenceUniverse({ initial: initialWorld }),
        initialRows,
        namespace: '7'.repeat(32),
        contentIdentity: 'a'.repeat(64),
        currentMap: options.observeReferenceScope
          ? function (this: unknown) {
              options.observeReferenceScope!(this)
              return { mapId: MAP, nativeMapId: 1 }
            }
          : () => ({ mapId: MAP, nativeMapId: 1 }),
      }),
      pose = { mapId: MAP, location: [84163, 90219] },
      editor = api.captureAuthorityEditorSpatialOrder({ manager, maps, player, sources, initialRows, acquisition }),
      scripts = await api.Scripts.load({
        map,
        player,
        dataPath: '.',
        descriptor: null,
        bindings: null,
        effects() {},
        ...(options.routeOriginalRandom ? { randomProfile: 'original-lcg15-v1' } : {}),
      }),
      engine = scripts.engine,
      progression = new api.Progression(player, {
        version: 2,
        actorId: '16086.json',
        profile: 'neutral-human',
        baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
      })
    progression.bindQuests(new Map())
    progression.bindEncounters(options.encounters?.rewards ?? {}, options.encounters?.completed ?? (() => []))
    const content = await campaignContent(source),
      campaign = new api.Campaign(content),
      readCampaignPlayer = api.Campaign.prototype.player
    progression.bindOriginalQuests(Object.fromEntries(content.quests.map((row: any) => [row.id, row.experience])), () =>
      readCampaignPlayer
        .call(campaign, player.id)
        .quests.filter((row: any) => row.rewarded)
        .map((row: any) => row.id),
    )
    const ownership = new api.Ownership(
        map,
        player,
        options.motionRunCarrying ? { getCarryCapacity: () => progression.carryCapacity() } : {},
      ),
      published: any[] = [],
      services: any = {
        dateTime: () => ({ days: 0, milliseconds: 0 }),
        awardQuestExperience() {
          throw Error('XP unsupported')
        },
        adjustAlignment() {
          throw Error('alignment unsupported')
        },
        trainingChanged() {},
        notify() {
          throw Error('notify unsupported')
        },
      }
    let social: any
    engine.host.finalizeDraft = (draft: any) => {
      ownership.finalizeDraft(draft)
      resources.finalizeDraft(draft)
      social.finalizeDraft(draft)
      campaign.finalizeDraft(draft)
      progression.finalizeDraft(draft)
    }
    services.effectiveBasicSkill = (id: string, skill: number, packed: number, draft: any) =>
      api.originalCampaignBasicSkill(content, id, skill, packed, social.campaignPrimaryStats(draft))
    social = new api.Social({
      map,
      player,
      catalog: source.value,
      progression,
      campaign,
      campaignServices: services,
      targetIds: [SOGG_PATH],
      clockMs: () => engine.clockMs,
      areaId: () => 1,
      npcName: () => 'Fixture source',
      prepareFollowers() {
        throw Error('followers unsupported')
      },
    })
    social.bindScriptEngine(engine)
    const resources = new api.Resources({
        map,
        player,
        progression,
        ownedRules: null,
        retail: { catalog: source.value, actorIds: ['0', NPC_PATH, LUKAN_PATH, OTHER_PATH], realtime: true },
        assertDraft: (draft: any) => engine.assertDraft(draft),
        publishVitals(rows: any[]) {
          published.push(...rows)
        },
      }),
      pcSource = {
        ...put('source/16086.pro', api.objects.encodeOriginalObject(source.player)),
        sourceEntry: source.player.sourceEntry,
      },
      extra = await api.loadOriginalObjectLightContent(
        {
          format: 'openarcanum-original-object-lights',
          version: 1,
          profile: 'native-object-light-fields-v1',
          sectors: [],
          art: null,
          prototypes: [{ source: pcSource, converted: pcRef }],
          owners: [
            {
              mapId: MAP,
              sourcePath: '16086.json',
              kind: 'controlled-prototype',
              source: { kind: 'prototype', prototypeId: 16086 },
              converted: controlledRef,
            },
          ],
        },
        { readBytes: async (name: string) => files.get(name) },
      ),
      lightContent = api.captureOriginalObjectLightContent(sources, extra),
      seeds = new api.Seeds({ content: lightContent, manager, maps, references, sourceRows: initialRows }),
      lights = new api.ObjectLights({
        manager,
        maps,
        player,
        scripts,
        content: lightContent,
        initializeOwners: false,
        ...(options.sourceOffset ? { sourceOffset: options.sourceOffset } : {}),
      })
    const mint = (registration?: any) => api.captureAuthorityReferenceUniverse({ initial: initialWorld, registration }),
      population = (reference: any, draft?: any, followingOperations: readonly any[] = []) => {
        const rows = api.readAuthorityRuntimeReferenceCandidate(
            reference.allocations,
            references,
            manager,
            manager.entities,
          ),
          active = rows.filter((row: any) => row.row.active && row.actor),
          bindings = active.map((row: any) => {
            const pose = {
              mapId: row.actor.map.id,
              location: [row.actor.base.location.x, row.actor.base.location.y],
              offset: options.sourceOffset?.(row.actor) ?? [row.actor.base.offset.x, row.actor.base.offset.y],
            }
            // Population binds the final installed pose, while its operations
            // retain the ordered transition from the genuine current pose.
            for (const operation of followingOperations)
              if (operation.actor === row.actor) {
                if (operation.kind === 'move') {
                  pose.mapId = operation.mapId
                  pose.location = [...operation.location]
                  pose.offset = [operation.offset[0], operation.offset[1]]
                } else if (operation.kind === 'offset') pose.offset = [operation.offset[0], operation.offset[1]]
              }
            return {
              actor: row.actor,
              seed: seeds.capture(row.actor, { allocations: reference.allocations, registry: manager.entities }),
              initialRenderWord: 0,
              ...pose,
            }
          }),
          existing = new Set(lights.snapshot().owners.map((row: any) => row.sourcePath)),
          operations = bindings
            .filter((row: any) => !existing.has(row.actor.sourcePath))
            .map((row: any) => ({ kind: 'admit', actor: row.actor }))
        return lights.preparePopulation({
          references,
          allocations: reference.allocations,
          registry: manager.entities,
          bindings,
          operations: [...operations, ...followingOperations],
          ...(draft ? { draft } : {}),
        })
      }
    const links = (_reference: any) => null
    const reference = references.prepareUniverse(manager.entities, mint()),
      initialLights = api.prepareAuthorityWorldCommit([reference, population(reference)])
    initialLights.preflightApply()
    initialLights.apply()
    initialLights.publish()
    initialLights.discard()
    const refresh = lights.prepareRefresh(player)
    refresh.preflightApply()
    refresh.apply()
    refresh.publish()
    refresh.discard()
    const spatial = api.captureAuthorityInitialSpatialOrder({
        manager,
        maps,
        player,
        initial: initialWorld,
        initialRows,
        editor,
      }),
      insertions = spatial.finish(references),
      order = new api.Ground({
        manager,
        maps,
        player,
        references,
        initialRows,
        editor,
        modernInsertions: insertions,
        ...(options.sourceOffset ? { sourceOffset: options.sourceOffset } : {}),
      }),
      tileNamesBytes = Buffer.from(options.routeDryTerrain ? '{0}{aaa 3}' : '{0}{aaa/i 3}'),
      tileNames = { ...put('source/route-tilename.mes', tileNamesBytes), sourceEntry: 'art/tile/tilename.mes' },
      terrainBirth = await api.loadOriginalItemBirthTerrains(
        {
          format: 'openarcanum-original-item-birth-terrain',
          version: 2,
          profile: 'original-sec-tile-metadata-v1',
          sectors: [{ mapId: MAP, sector: groundDescriptor.maps[0]!.sources[0], tileNames }],
        },
        { readBytes: async (name: string) => files.get(name) },
      ),
      routeTerrain = api.captureOriginalRouteTerrainCatalog(terrainBirth)
    const aid = new api.Aid({
        manager,
        map,
        player,
        target: npc,
        scripts,
        resources,
        content: lightContent,
        ...(options.pcCurrentAid
          ? { pcCurrentAid: { profile: 'selected-source-pc16086-current-aid-v1', maps, lights } }
          : {}),
      }),
      modifiers = new api.Modifiers({
        manager,
        map,
        player,
        engine,
        resources,
        progression,
        social,
        campaign,
        content,
        catalog: source.value,
      }),
      doors = new api.Doors(map),
      admission = new api.EditorAdmission({
        manager,
        map,
        player,
        scripts,
        references,
        sources,
        resources,
        doors,
        geometry: { mode: 'isometric', origin: { x: 0n, y: 0n }, limits: { x: 90240n, y: 84224n }, zoom: 1 },
      }),
      ef = selectedSpellFixture(),
      eyeContent = await api.loadOriginalSpellEyeCandyContent(ef.document, ef.reader)
    assert.equal(
      api.readOriginalSpellEyeCandyNativeFacts(eyeContent).artNumber,
      373,
      'selected rules373 is authenticated before Pool capture',
    )
    assert.equal(eyeContent.definition(150, 2).frameCount, 13)
    assert.equal(eyeContent.definition(150, 2).fps, 15)
    const poolOptions = {
        map,
        actors: [
          { id: '0', entity: player },
          { id: NPC_PATH, entity: npc },
        ],
        spell: eyeContent,
        epoch: options.publicationEpoch ?? (() => 1),
        assertDraft: (draft: any) => engine.assertDraft(draft),
      },
      pool = new api.EyeCandyPool({
        ...poolOptions,
        ...(options.sourcePool === false
          ? {}
          : {
              originalEmptyOverlays: lightContent,
              originalCurrentWords: {
                profile: 'selected-source-salve-current-words-v1',
                maps,
                currentAid: aid,
                resources,
                scripts,
                lights,
              },
            }),
      }),
      retired: number[] = [],
      backendOptions = {
        manager,
        map,
        maps,
        player,
        target: npc,
        scripts,
        resources,
        ownership,
        catalog: source.value,
        social,
        modifiers,
        currentAid: aid,
        admission,
        lightContent,
        overlayLights: lights,
        overlayPool: pool,
        eyeCandyContent: eyeContent,
        realtime: true,
        retired(_parent: any, _target: any, id: number) {
          retired.push(id)
        },
      },
      backend = options.deferBackend ? null : new api.Backend(backendOptions)
    let lateFault = false,
      finalizerJoin = true
    engine.host.prepareFinalizedWorld = (draft: any) => {
      const participants: any[] = []
      if (
        finalizerJoin &&
        (lights.hasOverlayLightOperations(draft) ||
          pool.hasCurrentWordOperations(draft) ||
          (options.pcCurrentAid && aid.hasPcCurrentAidOperations(draft)))
      ) {
        const reference = references.prepareUniverse(manager.entities, mint())
        participants.push(reference, population(reference, draft))
        if (options.pcCurrentAid) {
          const current = aid.preparePcCurrentAidFinalizedWorld(draft)
          if (current) participants.push(current)
        }
        const words = pool.prepareFinalizedWorld(draft)
        if (words) participants.push(words)
      }
      if (lateFault)
        participants.push({
          preflightApply() {},
          apply() {
            throw Error('late genuine source backend fault')
          },
          preflightRollback() {},
          rollback() {},
          publish() {},
          discard() {},
        })
      return participants.length ? api.prepareAuthorityWorldCommit(participants) : undefined
    }
    const q: any = {
      manager,
      map,
      maps,
      player,
      npc,
      sogg,
      lukan,
      other,
      resources,
      ownership,
      progression,
      social,
      campaign,
      source,
      content,
      services,
      engine,
      scripts,
      backend,
      backendOptions,
      aid,
      modifiers,
      lights,
      lightContent,
      pool,
      poolOptions,
      eyeContent,
      admission,
      doors,
      published,
      retired,
      sources,
      extra,
      references,
      order,
      history,
      initialRows,
      initialWorld,
      seeds,
      mint,
      population,
      links,
      editor,
      spatial,
      acquisition,
      routeTerrain,
      terrainBirth,
      sourceEntities,
      sceneArtFiles,
      sceneSuppliers,
      routeObjects: source.routeMobiles.map(record => ({
        id: record.serializedId.id,
        type: record.type,
        prototype: record.prototype,
      })),
      prepare: (action: (draft: any) => void) => engine.prepareDraft(action),
      fault(value = true) {
        lateFault = value
      },
      setFinalizerJoin(value: boolean) {
        finalizerJoin = value
      },
      events: () => pool.drain({ epoch: options.publicationEpoch?.() ?? 1, revision: 1, mapId: MAP }),
      close() {
        order.dispose()
        spatial.dispose()
        editor.dispose()
        manager.disposeInitialSpatialAcquisition(acquisition)
        if (logger) Object.defineProperty(globalThis, 'lll', logger)
        else Reflect.deleteProperty(globalThis, 'lll')
        backend?.dispose()
        aid.dispose()
        modifiers.dispose()
        pool.clear()
        lights.dispose()
        seeds.dispose()
        admission.dispose()
        scripts.dispose()
        resources.clear()
        campaign.dispose()
        references.dispose()
        initialWorld.dispose()
        initial.dispose()
        baseline.dispose()
        eyeContent.dispose()
        ef.files.clear()
        files.clear()
        for (const actor of [...manager.entities.values()]) manager.removeEntity(actor)
        events.removeAllListeners()
      },
    }
    t.after(() => q.close())
    return q
  }
  const value = await fixture(t, options)
  assert.equal(
    value.npc.visual.classes.current.rawId,
    0xd0302000,
    'authored MOB current AID is captured before source owner admission',
  )
  assert.equal(value.npc.visual.classes.current.name, 'GnomeVillager')
  assert.equal(
    value.manager.prototypes.get('17190').visual.classes.current.rawId,
    0x2a002000,
    'canonical PRO remains the distinct native Critter AID',
  )
  return value
}
export interface OriginalNpcCohortRouteWorldFixtures {
  createOriginalNpcCohortRouteWorld: typeof createOriginalNpcCohortRouteWorld
}
module.exports = { createOriginalNpcCohortRouteWorld }
