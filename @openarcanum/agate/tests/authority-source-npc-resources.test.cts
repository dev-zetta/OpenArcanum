// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored version119 source fixtures; no retail bytes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: [
        "export {default as Resources} from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export * from './@openarcanum/agate/src/server/authority/AuthorityResources'",
        "export * from './@openarcanum/agate/src/server/authority/OriginalResourceSources'",
        "export {originalConstitutionSavingThrow} from './@openarcanum/agate/src/server/combat/OriginalCriticalEffects'",
        "export * from './@openarcanum/agate/src/server/authority/OriginalSourceNpcCombatProfiles'",
        "export {foldOriginalResourceEffects} from './@openarcanum/agate/src/shared/character/OriginalCritterResources'",
        "export * from './@openarcanum/agate/src/server/authority/OriginalSpellActorState'",
        "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        "export {default as Manager} from './@openarcanum/agate/src/shared/entity/Manager'",
        "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        "export {default as Progression} from './@openarcanum/agate/src/server/authority/CharacterProgression'",
        "export {parseCombatRules} from './@openarcanum/agate/src/shared/combat/Combat'",
        "export * as objects from './@openarcanum/asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from './@openarcanum/asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as social from './@openarcanum/agate/src/server/dialogue/OriginalSocialCatalog'",
        "export {prepareOwnWrites} from './@openarcanum/agate/src/server/authority/InventoryOwnership'",
      ].join('\n'),
      resolveDir: root,
      sourcefile: 'owned-authority-resources-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const NPC = '11111111-2222-4333-8444-555555555555',
  NPC_PATH = `Owned/Sector/0/0/Npc/${NPC}.json`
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
      bytes.writeInt32LE(value)
      return { slot, bytes: bytes.toString('hex'), value: bytes.toString('hex') }
    })
  return { kind: 'sparse-array', elementSize: 4, serializedBitsetId: 17, mask, entries }
}
function sourceObject(
  typeId: 15 | 16,
  storage: 'prototype' | 'mobile',
  fields: Record<string, unknown>,
  npcPrototype = 17106,
) {
  const schema = api.objects.ORIGINAL_OBJECT_SCHEMAS[typeId],
    prototype = typeId === 15 ? 16086 : npcPrototype,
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
    serializedId: storage === 'prototype' ? id('prototype', prototype) : id('guid', NPC),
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
  family: 17106 | 17262 | 17139 | 17208 | 17190 | 17092 | 17256,
  damage = 0,
  fatigueDamage = family === 17262 ? 4 : family === 17139 ? 2 : family === 17208 || family === 17092 ? 4 : 0,
  pcDamage = 0,
  pcResistance?: readonly number[],
  sourceOptions: {
    pcCriticalHitChart?: number
    npcStrength?: number
    critterFlags?: number
    effects?: readonly number[]
    causes?: readonly number[]
    elfText?: string
    npcPerception?: number
    npcDexterity?: number
    npcResistance?: readonly number[]
  } = {},
) {
  const pcStats = [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 5, 0, 0, 0, 20, 1, 0]
  const npcStats =
    family === 17092
      ? [7, 7, 12, 7, 7, 7, 7, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 1875, 0, 0, 2, 6, 0, 0, 20, 1, 0]
      : family === 17190
        ? [8, 8, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 20, 1, 4]
        : family === 17106
          ? [10, 8, 9, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, -300, 0, 0, 0, 0, 0, 20, 1, 0]
          : family === 17139
            ? [10, 8, 8, 8, 12, 14, 9, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 24, 216300, 250, 0, 0, 3, 3, 0, 60, 0, 2]
            : family === 17208
              ? [11, 8, 8, 8, 8, 12, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 25600, 120, 0, 0, 0, 0, 0, 31, 1, 5]
              : [10, 10, 8, 8, 8, 8, 8, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, -150, 0, 0, 0, 0, 0, 20, 1, 7]
  if (family === 17256) npcStats[17] = 2
  if (sourceOptions.npcStrength !== undefined) npcStats[0] = sourceOptions.npcStrength
  if (sourceOptions.npcDexterity !== undefined) npcStats[1] = sourceOptions.npcDexterity
  if (sourceOptions.npcPerception !== undefined) npcStats[5] = sourceOptions.npcPerception
  const common = {
    FLAGS: 16432,
    CURRENT_AID:
      family === 17106 ? 0x28103010 : family === 17139 ? 0x24802020 : family === 17208 ? 0x2a103020 : 0x2b203000,
    CRITTER_BASIC_SKILL_IDX: integers(Array(12).fill(0)),
    CRITTER_TECH_SKILL_IDX: integers(Array(4).fill(0)),
  }
  const player = sourceObject(
    15,
    'prototype',
    {
      ...common,
      CURRENT_AID: 0x28002000,
      HP_DAMAGE: pcDamage,
      CRITTER_CRIT_HIT_CHART: sourceOptions.pcCriticalHitChart ?? 0,
      CRITTER_STAT_BASE_IDX: integers(pcStats),
      CRITTER_EFFECTS_IDX: integers([64]),
      CRITTER_EFFECT_CAUSE_IDX: integers([0]),
      ...(pcResistance ? { RESISTANCE_IDX: integers(pcResistance) } : {}),
    },
    family,
  )
  const prototype = sourceObject(
    16,
    'prototype',
    {
      ...common,
      CRITTER_FLAGS: sourceOptions.critterFlags ?? (family === 17256 ? 0x08000000 : 0),
      NPC_AI_DATA: 2,
      NPC_FLAGS: 66,
      HP_ADJ: family === 17092 ? -4 : family === 17262 ? 4 : family === 17139 ? 5 : family === 17208 ? 4 : 0,
      CRITTER_STAT_BASE_IDX: integers(npcStats),
      CRITTER_EFFECTS_IDX: integers(
        sourceOptions.effects ??
          (family === 17190
            ? [82, 68]
            : family === 17256
              ? [82, 71]
              : family === 17106
                ? [84, 64]
                : family === 17139
                  ? [79, 330, 66]
                  : family === 17208
                    ? [80, 69]
                    : family === 17092
                      ? [77, 64]
                      : [85, 71]),
      ),
      CRITTER_EFFECT_CAUSE_IDX: integers(sourceOptions.causes ?? (family === 17139 ? [2, 9, 0] : [2, 0])),
      ...(sourceOptions.npcResistance ? { RESISTANCE_IDX: integers(sourceOptions.npcResistance) } : {}),
    },
    family,
  )
  const mobile = sourceObject(
    16,
    'mobile',
    { LOCATION: { kind: 'int64', low: 4, high: 5 }, HP_DAMAGE: damage, CRITTER_FATIGUE_DAMAGE: fatigueDamage },
    family,
  )
  const registry = [
    {
      sourcePath: '16086.json',
      mapId: 'Owned',
      type: 'Pc',
      prototype: 16086,
      role: 'controlled-prototype',
      originalId: player.serializedId,
    },
    {
      sourcePath: NPC_PATH,
      mapId: 'Owned',
      type: 'Npc',
      prototype: family,
      role: 'source',
      originalId: mobile.serializedId,
    },
  ]
  const output = api.converter.prepareOriginalSocialCatalog({
    sourceProfile: 'owned-source-npc-resources',
    registry,
    actors: [
      { sourcePath: '16086.json', mapId: 'Owned', record: player, prototype: player },
      { sourcePath: NPC_PATH, mapId: 'Owned', record: mobile, prototype },
    ],
    aiPackets: {
      sourceEntry: 'owned/ai.mes',
      bytes: Buffer.from('{2}{0 1000 1000 20 6 15 2001 2001 2 0 0 2001 2001 0 20 1 1}\n'),
    },
    effectRules: {
      sourceEntry: 'owned/effect.mes',
      bytes: Buffer.from(
        '{64}{}\n{77}{st -2, in +4, cn +2}\n{82}{st +1, in -1}\n{68}{wp +2, haggle +2, badreactionadj +10, cn -2, age +70}\n{71}{st +4, resistdamage +10, be -1, in -4, prowling -2}\n{84}{dx +2, in +1, pe +2}\n{85}{st +2, dx +1, cn +2, ch -1, be -2}\n{79}{in +1, pe +2, wp +2, ch +2}\n{330}{st -1, cn +1}\n{80}{st +2, dx +1, cn +2, pe +1, ch -1}\n{69}{dx +2, prowling +2, dodge +1, crithitchance +5, st -3, age +30}\n{66}{' +
          (sourceOptions.elfText ??
            'wp +1, dx +1, be +1, cn -2, st -1, repair -2, firearms -2, picklock -2, armtrap -2, magicpts +3, age +180') +
          '}\n',
      ),
    },
  })
  return api.social.readOriginalSocialCatalog(
    output.bytes,
    output.descriptor,
    registry.map(({ originalId, ...row }: any) => row),
  )
}
async function fixture(
  t: import('node:test').TestContext,
  family: 17106 | 17262 | 17139 | 17208 | 17190 | 17092 | 17256,
  damage = 0,
  options: {
    pcCriticalHitChart?: number
    npcStrength?: number
    pcDamage?: number
    resting?: boolean
    pcResistance?: 'zero-default' | readonly number[]
    npcResistance?: 'zero-default' | readonly number[]
    progression?: boolean
    npcDexterity?: number
    missingMotionDexterity?: boolean
    missingPerception?: boolean
    missingPcPerception?: boolean
    npcPerception?: number
  } = {},
) {
  // Authored damage is installed in both original PRO bytes and components BEFORE capture.
  const pcDamage = options.pcDamage ?? 0
  let restingRequests = 0,
    restingDue = 0,
    restingResult: ((draft: any) => unknown) | undefined
  const raw =
    family === 17092
      ? {
          strength: 7,
          dexterity: 7,
          constitution: 12,
          beauty: 7,
          intelligence: 7,
          perception: 7,
          willpower: 7,
          charisma: 7,
        }
      : family === 17190
        ? {
            strength: 8,
            dexterity: 8,
            constitution: 8,
            beauty: 8,
            intelligence: 8,
            perception: 8,
            willpower: 8,
            charisma: 8,
          }
        : family === 17106
          ? {
              strength: 10,
              dexterity: 8,
              constitution: 9,
              beauty: 8,
              intelligence: 8,
              perception: 8,
              willpower: 8,
              charisma: 8,
            }
          : family === 17139
            ? {
                strength: 10,
                dexterity: 8,
                constitution: 8,
                beauty: 8,
                intelligence: 12,
                perception: 14,
                willpower: 9,
                charisma: 10,
              }
            : family === 17208
              ? {
                  strength: 11,
                  dexterity: 8,
                  constitution: 8,
                  beauty: 8,
                  intelligence: 8,
                  perception: 12,
                  willpower: 8,
                  charisma: 8,
                }
              : {
                  strength: 10,
                  dexterity: 10,
                  constitution: 8,
                  beauty: 8,
                  intelligence: 8,
                  perception: 8,
                  willpower: 8,
                  charisma: 8,
                }
  if (options.npcStrength !== undefined) raw.strength = options.npcStrength
  if (options.npcDexterity !== undefined) raw.dexterity = options.npcDexterity
  if (options.npcPerception !== undefined) raw.perception = options.npcPerception
  const docs: any = {
    16086: {
      Base: {
        type: 'Pc',
        prototype: 16086,
        location: [3, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 0, adjustment: 0, damage: pcDamage },
      },
      Critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: [],
        fatigue: { points: 0, adjustment: 0, damage: 0 },
        stats: { ...attributes(), level: 1, poisonLevel: 0, race: 'Human' },
      },
      Pc: { background: 0, flags: [] },
      Spell: { flags: [] },
    },
    [family]: {
      Base: {
        type: 'Npc',
        prototype: family,
        location: [4, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: {
          points: 0,
          adjustment: family === 17092 ? -4 : family === 17262 ? 4 : family === 17139 ? 5 : family === 17208 ? 4 : 0,
          damage,
        },
      },
      Critter: {
        inventory: [],
        inventoryIndex: 0,
        inventorySource: 0,
        flags: family === 17256 ? ['NoFlee'] : [],
        fatigue: {
          points: 0,
          adjustment: 0,
          damage: family === 17262 ? 4 : family === 17139 ? 2 : family === 17208 || family === 17092 ? 4 : 0,
        },
        stats: {
          ...raw,
          level:
            family === 17256
              ? 2
              : family === 17190
                ? 12
                : family === 17139
                  ? 24
                  : family === 17208
                    ? 8
                    : family === 17092
                      ? 4
                      : 3,
          poisonLevel: 0,
          race:
            family === 17190
              ? 'Gnome'
              : family === 17106 || family === 17092
                ? 'Human'
                : family === 17139
                  ? 'Elf'
                  : family === 17208
                    ? 'Halfling'
                    : 'HalfOgre',
        },
      },
      Npc: { flags: ['WaypointsDay', 'CheckWield'] },
      Spell: { flags: [] },
    },
  }
  if (options.missingMotionDexterity) delete docs[family].Critter.stats.dexterity
  if (options.missingPerception) delete docs[family].Critter.stats.perception
  if (options.missingPcPerception) delete docs[16086].Critter.stats.perception
  // New reader fixtures opt in before real prototype/allocation capture.
  if (options.pcCriticalHitChart !== undefined) docs[16086].Critter.hitChart = options.pcCriticalHitChart
  if (options.pcResistance) {
    const values = options.pcResistance === 'zero-default' ? [0, 0, 0, 0, 0] : options.pcResistance
    assert.equal(values.length, 5)
    docs[16086].Base.resistance = Object.fromEntries(
      ['damage', 'fire', 'electrical', 'poison', 'magic'].map((key, index) => [key, values[index]]),
    )
  }
  if (options.npcResistance) {
    const values = options.npcResistance === 'zero-default' ? [0, 0, 0, 0, 0] : options.npcResistance
    assert.equal(values.length, 5)
    docs[family].Base.resistance = Object.fromEntries(
      ['damage', 'fire', 'electrical', 'poison', 'magic'].map((key, index) => [key, values[index]]),
    )
  }
  if (options.progression) docs[16086].Critter.progressionSupported = true
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(docs[id])
        },
      },
    })
  for (const id of Object.keys(docs)) await manager.loadPrototype(id, id)
  const map: any = {
    id: 'Owned',
    width: 2,
    height: 2,
    entityManager: manager,
    getTile: () => ({ type: 'Grass' }),
    world: { events },
  }
  const player = await manager.newEntity('0', { Base: { prototype: 16086 } }),
    npc = await manager.newEntity(NPC, { Base: { prototype: family } })
  player.sourcePath = '16086.json'
  npc.sourcePath = NPC_PATH
  player.map = map
  npc.map = map
  const progression = new api.Progression(player, {
    version: 2,
    actorId: '16086.json',
    profile: 'neutral-human',
    baseline: { experiencePoints: 0, level: 1, unspentPoints: 5, attributes: attributes() },
  })
  const quests = new Map()
  progression.bindQuests(quests)
  progression.bindEncounters({}, () => [])
  let resources: any
  const engine = new api.Engine({
    host: {
      getObject(id: string) {
        const actor = [...manager.entities.values()].find((row: any) => row.id === id || row.sourcePath === id) as any
        return actor
          ? {
              id,
              type: actor.base.type,
              prototype: actor.base.prototype,
              mapId: map.id,
              location: [actor.base.location.x, actor.base.location.y],
            }
          : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: any) {
        resources.finalizeDraft(draft)
      },
      ...(options.resting
        ? {
            dispatchHostEvent(event: any, draft: any) {
              engine.assertDraft(draft)
              assert.deepEqual(Object.keys(event).sort(), ['holderId', 'kind', 'nativeType', 'scheduledAtSeconds'])
              assert.equal(event.kind, 'original-resting')
              assert.equal(event.nativeType, 7)
              assert.equal(event.holderId, '0')
              assert.equal(api.readAuthorityResourceActor(resources, player).profile, 'original-pc64')
              restingDue++
            },
          }
        : {}),
    },
    resolver: { contentIdentity: 'owned-source-npc-resources', resolve: () => undefined },
  })
  const source = catalog(
      family,
      damage,
      family === 17262 ? 4 : family === 17139 ? 2 : family === 17208 || family === 17092 ? 4 : 0,
      pcDamage,
      Array.isArray(options.pcResistance) ? options.pcResistance : undefined,
      {
        pcCriticalHitChart: options.pcCriticalHitChart,
        npcStrength: options.npcStrength,
        npcDexterity: options.npcDexterity,
        npcPerception: options.npcPerception,
        npcResistance: Array.isArray(options.npcResistance) ? options.npcResistance : undefined,
      },
    ),
    make = (selectedSource = source) =>
      new api.Resources({
        map,
        player,
        progression,
        retail: { catalog: selectedSource, actorIds: ['0', NPC_PATH], realtime: true },
        assertDraft: (draft: any) => engine.assertDraft(draft),
        publishVitals() {},
        ...(options.resting
          ? {
              requestOriginalResting(actor: any, draft: any) {
                engine.assertDraft(draft)
                assert.equal(actor === player, true)
                assert.equal(api.readAuthorityResourceActor(resources, actor, draft).profile, 'original-pc64')
                restingRequests++
                draft.enqueueHostEvent(
                  {
                    kind: 'original-resting',
                    nativeType: 7,
                    holderId: '0',
                    scheduledAtSeconds: Math.trunc(draft.gameClockMs() / 1000) | 0,
                  },
                  3600000,
                )
                return restingResult?.(draft)
              },
            }
          : {}),
      })
  resources = make()
  t.after(() => {
    engine.dispose()
    resources.clear()
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  return {
    family,
    map,
    manager,
    player,
    npc,
    source,
    resources,
    engine,
    make,
    progression,
    quests,
    restingRequests: () => restingRequests,
    restingDue: () => restingDue,
    setRestingResult(fn: typeof restingResult) {
      restingResult = fn
    },
    prepare: (action: (draft: any) => void) => engine.prepareDraft(action),
  }
}

test('Source PC Perception reads its actual initial projection without resource or RNG writes', async t => {
  const f = await fixture(t, 17190),
    before = f.resources.snapshot(),
    script = f.engine.snapshot()
  const tx = f.prepare(draft =>
    assert.equal(api.readAuthorityResourceSourcePcPerception(f.resources, f.player, draft), 8),
  )
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.resources.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), script)
})
test('Source PC Perception follows canonical purchases while its immutable seed stays unchanged', async t => {
  const f = await fixture(t, 17190, 0, { progression: true }),
    first = api.prepareOwnWrites(f.progression.purchaseWrites('perception'))
  first.apply()
  const read = () => {
    let value = 0
    const tx = f.prepare(draft => {
      value = api.readAuthorityResourceSourcePcPerception(f.resources, f.player, draft)
    })
    tx.commit()
    tx.flushEffects()
    return value
  }
  assert.equal(read(), 9)
  assert.equal(f.player.critter.stats.perception, 8)
  const second = api.prepareOwnWrites(f.progression.purchaseWrites('perception'))
  second.apply()
  assert.equal(read(), 10)
  second.rollback()
  first.rollback()
  assert.equal(read(), 8)
})
test('Source PC Perception refuses a missing intake projection even after a same-value retrofit', async t => {
  const f = await fixture(t, 17190, 0, { missingPcPerception: true }),
    before = f.engine.snapshot()
  assert.throws(
    () => f.prepare(draft => api.readAuthorityResourceSourcePcPerception(f.resources, f.player, draft)),
    /Perception/,
  )
  f.player.critter.stats.perception = 8
  assert.throws(
    () => f.prepare(draft => api.readAuthorityResourceSourcePcPerception(f.resources, f.player, draft)),
    /Perception/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
})
test('Source PC Perception authenticates exact world actor and draft and bypasses public method shadows', async t => {
  const f = await fixture(t, 17190),
    other = await fixture(t, 17190),
    before = f.engine.snapshot()
  for (const actor of [f.npc, other.player, { ...f.player }])
    assert.throws(() => f.prepare(draft => api.readAuthorityResourceSourcePcPerception(f.resources, actor, draft)))
  assert.throws(() => other.prepare(draft => api.readAuthorityResourceSourcePcPerception(f.resources, f.player, draft)))
  f.resources.readSourcePcPerception = () => assert.fail('public method shadow')
  const tx = f.prepare(draft =>
    assert.equal(api.readAuthorityResourceSourcePcPerception(f.resources, f.player, draft), 8),
  )
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.engine.snapshot(), before)
})
test('Source PC Perception rejects a changed seed descriptor before invoking its getter', async t => {
  const f = await fixture(t, 17190),
    prototype = f.manager.prototypes.get('16086').critter.stats,
    before = f.engine.snapshot(),
    descriptor = Object.getOwnPropertyDescriptor(prototype, 'perception')
  assert.ok(descriptor)
  let reads = 0
  Object.defineProperty(prototype, 'perception', {
    configurable: true,
    enumerable: true,
    get() {
      reads++
      return 8
    },
  })
  try {
    assert.throws(() => f.prepare(draft => api.readAuthorityResourceSourcePcPerception(f.resources, f.player, draft)))
    assert.equal(reads, 0)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    Object.defineProperty(prototype, 'perception', descriptor)
  }
})

for (const [family, expected] of [
  [17139, 4000],
  [17208, 5000],
  [17190, 4500],
  [17092, 2500],
] as const)
  test(`Source NPC carrying authenticates original stat8 for family${family}`, async t => {
    const f = await fixture(t, family)
    assert.equal(api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, f.npc), expected)
    const tx = f.prepare(draft =>
      assert.equal(api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, f.npc, draft), expected),
    )
    tx.commit()
    tx.flushEffects()
    assert.equal(tx.publicationErrors.length, 0)
  })
test('Source NPC carrying refuses foreign and retired allocations and bypasses method shadows', async t => {
  const f = await fixture(t, 17190),
    other = await fixture(t, 17190)
  assert.throws(() => api.readAuthorityResourceSourceNpcCarryCapacity({}, f.npc))
  assert.throws(() => api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, other.npc))
  assert.throws(() => api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, f.player))
  assert.throws(() => api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, { ...f.npc }))
  const tx = other.prepare(draft =>
    assert.throws(() => api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, f.npc, draft)),
  )
  tx.rollback()
  f.resources.readSourceNpcCarryCapacity = () => 9999
  assert.equal(api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, f.npc), 4500)
  f.manager.removeEntity(f.npc)
  assert.throws(() => api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, f.npc))
})
test('Source NPC carrying refuses a getter without calling it and poisons a caught draft read', async t => {
  const f = await fixture(t, 17190),
    stats = f.npc.critter.stats,
    before = f.engine.snapshot(),
    descriptor = Object.getOwnPropertyDescriptor(stats, 'strength')
  let calls = 0
  assert.throws(() =>
    f.prepare(draft => {
      draft.random(1, 100)
      Object.defineProperty(stats, 'strength', {
        configurable: true,
        get() {
          calls++
          throw Error('must not run')
        },
      })
      try {
        assert.throws(() => api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, f.npc, draft))
      } finally {
        if (descriptor) Object.defineProperty(stats, 'strength', descriptor)
        else Reflect.deleteProperty(stats, 'strength')
      }
    }),
  )
  assert.equal(calls, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(api.readAuthorityResourceSourceNpcCarryCapacity(f.resources, f.npc), 4500)
})

test('Source NPC resistance terms retain five actual cells and ordered effects across all admitted fixture families', async t => {
  for (const family of [17106, 17262, 17139, 17208] as const) {
    const f = await fixture(t, family, 0, { npcResistance: [1, 2, 3, 4, 5] })
    for (let type = 0; type < 5; type++) {
      const read = api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, type)
      assert.deepEqual(
        [read.profile, read.resistanceType, read.base],
        ['original-source-npc-resistance-source-v1', type, type + 1],
      )
      assert.equal(
        api.foldOriginalResourceEffects(read.base, type, read.effects),
        type === 0 && family === 17262 ? 11 : type + 1,
      )
      assert.equal(
        Object.hasOwn(read, 'constitution'),
        false,
        'the later native CN query must not be pulled into this base/effect read',
      )
      assert.equal(Object.isFrozen(read) && Object.isFrozen(read.effects), true)
    }
    const tx = f.prepare(draft =>
      assert.equal(api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, 1, draft).base, 2),
    )
    tx.commit()
    tx.flushEffects()
    assert.equal(tx.publicationErrors.length, 0)
  }
})
test('Source NPC native null resistance arrays admit projected zeros without granting missing projections later', async t => {
  const zero = await fixture(t, 17208, 0, { npcResistance: 'zero-default' })
  for (let type = 0; type < 5; type++)
    assert.equal(api.readAuthorityResourceSourceNpcResistanceSource(zero.resources, zero.npc, type).base, 0)
  const missing = await fixture(t, 17208)
  assert.throws(
    () => api.readAuthorityResourceSourceNpcResistanceSource(missing.resources, missing.npc, 0),
    /projection is unavailable/,
  )
  Object.defineProperty(missing.npc.base, 'resistance', {
    value: { damage: 0, fire: 0, electrical: 0, poison: 0, magic: 0 },
    configurable: true,
    writable: true,
  })
  assert.throws(
    () => api.readAuthorityResourceSourceNpcResistanceSource(missing.resources, missing.npc, 0),
    /projection is unavailable/,
  )
})
test('Source NPC resistance read rejects foreign owners players invalid types retired actors and method shadows', async t => {
  const f = await fixture(t, 17106, 0, { npcResistance: 'zero-default' }),
    other = await fixture(t, 17106, 0, { npcResistance: 'zero-default' })
  assert.throws(() => api.readAuthorityResourceSourceNpcResistanceSource({}, f.npc, 0))
  assert.throws(() => api.readAuthorityResourceSourceNpcResistanceSource(f.resources, other.npc, 0))
  assert.throws(() => api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.player, 0))
  for (const type of [-1, 5, NaN, 1.5])
    assert.throws(() => api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, type))
  f.resources.readSourceNpcResistanceSource = () => ({ base: 99 })
  assert.equal(api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, 0).base, 0)
  f.manager.removeEntity(f.npc)
  assert.throws(() => api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, 0))
})
test('Source NPC resistance passive recipe refuses injected projection getters without invoking them', async t => {
  const f = await fixture(t, 17208, 0, { npcResistance: [1, 2, 3, 4, 5] }),
    value = f.npc.base.resistance,
    before = Object.getOwnPropertyDescriptor(value, 'fire')
  let calls = 0
  Object.defineProperty(value, 'fire', {
    configurable: true,
    get() {
      calls++
      throw Error('must not run')
    },
  })
  try {
    assert.throws(
      () => api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, 1),
      /DATA|accessor|changed/i,
    )
    assert.equal(calls, 0)
  } finally {
    if (before) Object.defineProperty(value, 'fire', before)
    else Reflect.deleteProperty(value, 'fire')
  }
  assert.equal(api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, 1).base, 2)
})
test('a caught NPC resistance projection failure rolls back staged RNG even after exact Source repair', async t => {
  const f = await fixture(t, 17208, 0, { npcResistance: 'zero-default' }),
    before = f.engine.snapshot(),
    value = f.npc.base.resistance,
    descriptor = Object.getOwnPropertyDescriptor(value, 'fire')
  assert.throws(() =>
    f.prepare(draft => {
      draft.random(1, 100)
      Object.defineProperty(value, 'fire', { value: 1, configurable: true, writable: true, enumerable: true })
      try {
        assert.throws(() => api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, 1, draft))
      } finally {
        if (descriptor) Object.defineProperty(value, 'fire', descriptor)
        else Reflect.deleteProperty(value, 'fire')
      }
    }),
  )
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.prepare(draft =>
    assert.equal(api.readAuthorityResourceSourceNpcResistanceSource(f.resources, f.npc, 1, draft).base, 0),
  )
  retry.commit()
  retry.flushEffects()
  assert.equal(retry.publicationErrors.length, 0)
})

test('genuine source84+64 and85+71 resource/stat profiles preserve raw seeds and exact effective maxima', async t => {
  for (const family of [17106, 17262] as const) {
    const f = await fixture(t, family),
      reading = api.readAuthorityResourceActor(f.resources, f.npc),
      ordinary = api.social.deriveReviewedOriginalOrdinaryStats(f.source, NPC_PATH)
    assert.deepEqual(
      [
        reading.profile,
        reading.hitPoints,
        reading.maxHitPoints,
        reading.fatiguePoints,
        reading.maxFatigue,
        reading.life,
      ],
      family === 17106
        ? ['original-npc84-64', 38, 38, 36, 36, 'conscious']
        : ['original-npc85-71', 54, 54, 34, 38, 'conscious'],
    )
    assert.deepEqual(
      [ordinary.profile, ordinary.stats[0], ordinary.stats[1]],
      family === 17106 ? ['source-human-lukan84-64', 10, 10] : ['source-halfogre-hench85-71', 16, 11],
    )
    assert.equal(f.npc.critter.stats.strength, 10)
    assert.equal(f.npc.critter.fatigue.damage, family === 17262 ? 4 : 0)
  }
})
test('explicit startup resource list requires genuine source selection and never admits copied declarations or PC aliases', async t => {
  const f = await fixture(t, 17106),
    rule = { format: 'openarcanum-original-resource-actors', version: 1, actorIds: [NPC_PATH] }
  const read = (value: any, catalog = f.source, map = 'Owned') => api.readOriginalResourceActorIds(value, catalog, map)
  assert.deepEqual(read(rule), [NPC_PATH])
  assert.equal(Object.isFrozen(read(rule)), true)
  assert.deepEqual(read(undefined), [])
  for (const value of [
    { ...rule, actorIds: [NPC_PATH, NPC_PATH] },
    { ...rule, actorIds: ['0'] },
    { ...rule, actorIds: ['16086.json'] },
    { ...rule, extra: true },
    { ...rule, version: 2 },
    { ...rule, actorIds: [NPC] },
  ])
    assert.throws(() => read(value), /resource|source|actor|catalog/i)
  let called = 0
  assert.throws(
    () =>
      read({
        ...rule,
        get actorIds() {
          called++
          return [NPC_PATH]
        },
      }),
    /DATA/,
  )
  assert.equal(called, 0)
  assert.throws(() => read(rule, { ...f.source }), /captured|catalog/i)
  assert.throws(() => read(rule, f.source, 'Foreign'), /selected/)
})
test('source NPC damage remains canonical through genuine staged heal, rollback, publication and fresh restore', async t => {
  const f = await fixture(t, 17106, 3),
    before = f.resources.snapshot(),
    tx = f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 3, draft))
  tx.commit()
  assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).hitPoints, 38)
  assert.equal(f.npc.base.health.damage, 3)
  tx.rollback()
  assert.deepEqual(f.resources.snapshot(), before)
  const heal = f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 3, draft))
  heal.commit()
  heal.flushEffects()
  const saved = f.resources.snapshot()
  const fresh = await fixture(t, 17106, 3),
    restore = fresh.resources.prepareRestore(saved, 0)
  restore.preflightApply()
  restore.apply()
  restore.publish()
  restore.discard()
  assert.equal(api.readAuthorityResourceActor(fresh.resources, fresh.npc).hitPoints, 38)
  assert.equal(fresh.npc.base.health.damage, 3)
  const beforeNoop = { resources: f.resources.snapshot(), script: f.engine.snapshot() },
    noop = f.prepare((draft: any) => f.resources.healFatigue(NPC_PATH, 1, draft))
  noop.commit()
  noop.flushEffects()
  assert.deepEqual({ resources: f.resources.snapshot(), script: f.engine.snapshot() }, beforeNoop)
})
test('Source NPC nonzero fatigue healing still requires its genuine native setter owner', async t => {
  const f = await fixture(t, 17262),
    before = { resources: f.resources.snapshot(), script: f.engine.snapshot() }
  assert.equal(before.resources.actors.find((row: any) => row.id === NPC_PATH).fatigueDamage, 4)
  assert.throws(() => f.prepare((draft: any) => f.resources.healFatigue(NPC_PATH, 1, draft)), /fatigue writes/)
  assert.deepEqual({ resources: f.resources.snapshot(), script: f.engine.snapshot() }, before)
})
test('source stat/component/flags and canonical prototype drift refuse fresh NPC reads', async t => {
  const f = await fixture(t, 17262),
    strength = f.npc.critter.stats.strength
  f.npc.critter.stats.strength = 11
  assert.throws(() => api.readAuthorityResourceActor(f.resources, f.npc), /source|superseded/)
  f.npc.critter.stats.strength = strength
  f.npc.critter.flags.add('CrippledLegsBoth')
  assert.throws(() => api.readAuthorityResourceActor(f.resources, f.npc), /source|superseded/)
  f.npc.critter.flags.remove('CrippledLegsBoth')
  const original = f.manager.prototypes.get('17262')
  f.manager.prototypes.set('17262', f.manager.prototypes.get('16086'))
  assert.throws(() => api.readAuthorityResourceActor(f.resources, f.npc), /source|prototype|superseded/)
  f.manager.prototypes.set('17262', original)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).fatiguePoints, 34)
})
test('foreign allocations, pooled actor reuse and disposed Resource owners never inherit NPC admission', async t => {
  const f = await fixture(t, 17106),
    other = await fixture(t, 17106)
  assert.throws(() => api.readAuthorityResourceActor(f.resources, other.npc), /allocation/)
  const previous = f.npc,
    id = previous.id
  f.manager.removeEntity(previous)
  const next = await f.manager.newEntity(id, { Base: { prototype: 17106 } })
  next.sourcePath = NPC_PATH
  next.map = f.map
  assert.equal(next === previous, true, 'real pool reuses the same Entity object')
  assert.throws(() => api.readAuthorityResourceActor(f.resources, next), /allocation|superseded/)
  other.resources.clear()
  assert.throws(() => api.readAuthorityResourceActor(other.resources, other.npc), /genuine resource owner required/)
})

test('authored Source PC64 partial healing coalesces one real Resting hour and full healing does not cancel its no-op due event', async t => {
  const f = await fixture(t, 17106, 0, { pcDamage: 10, resting: true }),
    read = () => api.readAuthorityResourceActor(f.resources, f.player)
  assert.deepEqual(
    [read().profile, read().hitPoints, read().maxHitPoints, f.player.base.health.damage],
    ['original-pc64', 20, 30, 10],
  )
  const first = f.prepare((draft: any) => {
    f.resources.healHp('0', 3, draft)
    assert.equal(f.resources.readResources('0', draft).hitPoints, 23)
    assert.equal(read().hitPoints, 20)
  })
  first.commit()
  first.flushEffects()
  const queued = f.engine.snapshot().scheduled[0]
  assert.deepEqual(queued, {
    id: 'call:1',
    dueMs: 3600000,
    event: { kind: 'original-resting', nativeType: 7, holderId: '0', scheduledAtSeconds: 0 },
  })
  const advance = f.engine.prepareAdvance(125)
  advance.commit()
  advance.flushEffects()
  assert.equal(f.engine.clockMs, 1000)
  const second = f.prepare((draft: any) => f.resources.healHp('0', 2, draft))
  second.commit()
  second.flushEffects()
  assert.equal(read().hitPoints, 25)
  assert.equal(f.restingRequests(), 2)
  assert.deepEqual(f.engine.snapshot().scheduled, [queued])
  assert.equal(f.engine.snapshot().nextCall, 2)
  const full = f.prepare((draft: any) => f.resources.healHp('0', 5, draft))
  full.commit()
  full.flushEffects()
  assert.equal(read().hitPoints, 30)
  assert.equal(f.player.base.health.damage, 10)
  assert.equal(f.restingRequests(), 2)
  assert.deepEqual(f.engine.snapshot().scheduled, [queued])
  const resources = f.resources.snapshot(),
    rng = f.engine.snapshot().rng
  let frames = 0
  while (f.engine.clockMs < queued.dueMs - 8) {
    const elapsed = Math.min(250, (queued.dueMs - 8 - f.engine.clockMs) / 8),
      tx = f.engine.prepareAdvance(elapsed)
    tx.commit()
    tx.flushEffects()
    if (++frames % 64 === 0) await new Promise<void>(resolve => setImmediate(resolve))
    assert.ok(frames <= 1800)
  }
  assert.equal(f.engine.clockMs, 3599992)
  assert.equal(f.restingDue(), 0)
  const beforeDue = f.engine.snapshot(),
    due = f.engine.prepareAdvance(1)
  due.commit()
  assert.equal(f.restingDue(), 1)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  assert.equal(f.engine.snapshot().rng, rng)
  assert.deepEqual(f.resources.snapshot(), resources)
  due.rollback()
  assert.deepEqual(f.engine.snapshot(), beforeDue)
  assert.deepEqual(f.resources.snapshot(), resources)
  const retry = f.engine.prepareAdvance(1)
  retry.commit()
  retry.flushEffects()
  assert.equal(f.restingDue(), 2)
  assert.equal(read().hitPoints, 30)
  assert.deepEqual(f.engine.snapshot().scheduled, [])
  assert.equal(f.engine.snapshot().nextCall, 2)
  assert.equal(f.engine.snapshot().rng, rng)
})

test('Source PC64 Resting and partial resources rewind after a late real participant fault and restore to retained and fresh owners', async t => {
  const f = await fixture(t, 17106, 0, { pcDamage: 10, resting: true }),
    before = { resources: f.resources.snapshot(), script: f.engine.snapshot() },
    late = Error('late Resting world fault')
  let reached = false
  f.engine.host.prepareFinalizedWorld = () => ({
    apply() {
      reached = true
      assert.equal(api.readAuthorityResourceActor(f.resources, f.player).hitPoints, 23)
      throw late
    },
    rollback() {},
  })
  const failed = f.prepare((draft: any) => f.resources.healHp('0', 3, draft))
  assert.throws(
    () => failed.commit(),
    (error: unknown) => error === late,
  )
  assert.equal(reached, true)
  assert.deepEqual({ resources: f.resources.snapshot(), script: f.engine.snapshot() }, before)
  assert.equal(f.player.base.health.damage, 10)
  delete f.engine.host.prepareFinalizedWorld
  const retry = f.prepare((draft: any) => f.resources.healHp('0', 3, draft))
  retry.commit()
  retry.flushEffects()
  const saved = { resources: f.resources.snapshot(), script: f.engine.snapshot() }
  assert.equal(saved.resources.actors.find((row: any) => row.id === '0').healthDamage, 7)
  const restore = (target: typeof f) => {
    const resource = target.resources.prepareRestore(saved.resources, saved.resources.clockMs),
      script = target.engine.prepareRestore(saved.script)
    resource.preflightApply()
    script.commit()
    resource.apply()
    resource.publish()
    resource.discard()
    script.flushEffects()
  }
  const healed = f.prepare((draft: any) => f.resources.healHp('0', 7, draft))
  healed.commit()
  healed.flushEffects()
  assert.equal(api.readAuthorityResourceActor(f.resources, f.player).hitPoints, 30)
  restore(f)
  assert.deepEqual({ resources: f.resources.snapshot(), script: f.engine.snapshot() }, saved)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.player).hitPoints, 23)
  const fresh = await fixture(t, 17106, 0, { pcDamage: 10, resting: true })
  restore(fresh)
  assert.deepEqual({ resources: fresh.resources.snapshot(), script: fresh.engine.snapshot() }, saved)
  assert.equal(api.readAuthorityResourceActor(fresh.resources, fresh.player).hitPoints, 23)
  assert.equal(fresh.player.base.health.damage, 10)
  const noHost = await fixture(t, 17106, 0, { pcDamage: 10 })
  assert.throws(
    () => noHost.resources.prepareRestore(saved.resources, saved.resources.clockMs),
    /source|resting|healing/i,
  )
})

test('Source Resting requires its explicit synchronous PC hook and caught hook faults poison both real ledgers', async t => {
  const absent = await fixture(t, 17106, 3, { pcDamage: 10 }),
    absentBefore = { resources: absent.resources.snapshot(), script: absent.engine.snapshot() }
  assert.throws(() => absent.prepare((draft: any) => absent.resources.healHp('0', 1, draft)), /Resting/)
  assert.deepEqual({ resources: absent.resources.snapshot(), script: absent.engine.snapshot() }, absentBefore)
  const f = await fixture(t, 17106, 3, { pcDamage: 10, resting: true }),
    before = { resources: f.resources.snapshot(), script: f.engine.snapshot() }
  assert.throws(() => f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 1, draft)), /Resting/)
  assert.equal(f.restingRequests(), 0)
  const noop = f.prepare((draft: any) => f.resources.healFatigue('0', 1, draft))
  noop.commit()
  noop.flushEffects()
  assert.deepEqual({ resources: f.resources.snapshot(), script: f.engine.snapshot() }, before)
  for (const mode of ['throw-undefined', 'result', 'promise', 'caught-draft'] as const) {
    f.setRestingResult((draft: any) => {
      if (mode === 'throw-undefined') throw undefined
      if (mode === 'result') return 7
      if (mode === 'promise') return Promise.resolve()
      try {
        draft.enqueueHostEvent({ kind: 'original-resting', nativeType: 7, holderId: '0', scheduledAtSeconds: 0 }, 1)
      } catch {}
      return undefined
    })
    let caught = false
    assert.throws(() =>
      f.prepare((draft: any) => {
        try {
          f.resources.healHp('0', 1, draft)
        } catch {
          caught = true
        }
      }),
    )
    assert.equal(caught, mode !== 'caught-draft')
    assert.deepEqual({ resources: f.resources.snapshot(), script: f.engine.snapshot() }, before)
    await Promise.resolve()
  }
  f.setRestingResult(undefined)
  const retry = f.prepare((draft: any) => f.resources.healHp('0', 1, draft))
  retry.commit()
  retry.flushEffects()
  assert.equal(api.readAuthorityResourceActor(f.resources, f.player).hitPoints, 21)
  assert.equal(f.engine.snapshot().scheduled.length, 1)
  assert.equal(f.player.base.health.damage, 10)
})

test('Source PC64 resistance source reads five original defaults and authored cells without granting the final worn-armor fold', async t => {
  const f = await fixture(t, 17106, 0, { pcResistance: 'zero-default' }),
    read = (type: number) => api.readAuthorityResourcePc64ResistanceSource(f.resources, f.player, type),
    before = { resources: f.resources.snapshot(), script: f.engine.snapshot() }
  assert.equal(
    api.social.originalSocialActor(f.source, '16086.json').fields.RESISTANCE_IDX,
    null,
    'native null array supplies five zero defaults',
  )
  for (let type = 0; type < 5; type++) {
    const row = read(type)
    assert.deepEqual(row, {
      profile: 'original-pc64-resistance-source-v1',
      resistanceType: type,
      base: 0,
      effects: [{ cause: 0, changes: [] }],
      ...(type === 3 ? { constitution: 8 } : {}),
    })
    assert.equal(Object.isFrozen(row), true)
    assert.equal(Object.isFrozen(row.effects), true)
    assert.equal(Object.isFrozen(row.effects[0]), true)
    assert.equal(Object.isFrozen(row.effects[0].changes), true)
    assert.equal(
      Object.hasOwn(row, 'armor') || Object.hasOwn(row, 'effective') || Object.hasOwn(row, 'resistance'),
      false,
    )
  }
  assert.deepEqual({ resources: f.resources.snapshot(), script: f.engine.snapshot() }, before)
  const cells = [3, -4, 5, 6, 7],
    g = await fixture(t, 17106, 0, { pcResistance: cells })
  assert.deepEqual(
    api.social
      .originalSocialIntEntries(api.social.originalSocialActor(g.source, '16086.json'), 'RESISTANCE_IDX')
      .map((row: any) => [row.slot, row.value]),
    cells.map((value, index) => [index, value]),
  )
  for (let type = 0; type < 5; type++)
    assert.equal(
      api.readAuthorityResourcePc64ResistanceSource(g.resources, g.player, type).base,
      cells[type],
      'source terms retain signed base before any final clamp',
    )
})

test('Source PC64 poison resistance reads current constitution purchases inside and outside an actual draft and ignores unused shadow dispatch', async t => {
  const f = await fixture(t, 17106, 0, { pcResistance: 'zero-default', progression: true }),
    read = (draft?: any) => api.readAuthorityResourcePc64ResistanceSource(f.resources, f.player, 3, draft),
    before = f.progression.view()
  assert.equal(read().constitution, 8)
  const purchase = api.prepareOwnWrites(f.progression.purchaseWrites('constitution'))
  purchase.apply()
  assert.equal(f.progression.view().attributes.find((row: any) => row.id === 'constitution').value, 9)
  assert.equal(f.player.critter.stats.constitution, 8, 'raw immutable source seed stays unchanged')
  assert.equal(read().constitution, 9)
  const checked = f.prepare((draft: any) => {
    assert.equal(read(draft).constitution, 9)
  })
  checked.commit()
  checked.flushEffects()
  purchase.rollback()
  assert.deepEqual(f.progression.view(), before)
  assert.equal(read().constitution, 8)
  const foreign = await fixture(t, 17106, 0, { pcResistance: 'zero-default' }),
    actor = Object.getOwnPropertyDescriptor(f.progression, 'actor')!
  Object.defineProperty(f.progression, 'actor', { ...actor, value: foreign.player })
  try {
    assert.throws(() => read(), /resource|progression|source|canonical|actor/i)
  } finally {
    Object.defineProperty(f.progression, 'actor', actor)
  }
  const state = Object.getOwnPropertyDescriptor(f.progression, 'state')!,
    value = state.value
  Object.defineProperty(f.progression, 'state', {
    ...state,
    value: { ...value, attributes: { ...value.attributes, constitution: 12 } },
  })
  try {
    assert.throws(() => read(), /resource|progression|source|canonical|state/i)
  } finally {
    Object.defineProperty(f.progression, 'state', state)
  }
  let calls = 0
  Object.defineProperty(f.progression, 'stateForDraft', {
    configurable: true,
    get() {
      calls++
      return () => null
    },
  })
  try {
    assert.equal(read().constitution, 8)
    assert.equal(calls, 0, 'captured owner method does not invoke an unused public shadow')
  } finally {
    delete f.progression.stateForDraft
  }
  assert.equal(read().constitution, 8)
})

test('Source PC64 resistance projection is fresh per query and a missing captured projection never upgrades after repair', async t => {
  const f = await fixture(t, 17106, 0, { pcResistance: 'zero-default' }),
    projection = f.player.base.resistance,
    read = (type = 0) => api.readAuthorityResourcePc64ResistanceSource(f.resources, f.player, type)
  assert.equal(read().base, 0)
  projection.damage = 1
  assert.throws(() => read(1), /resistance|projection|source/i)
  projection.damage = 0
  assert.equal(read(1).base, 0, 'all five cells are rechecked even for another selected type')
  const descriptor = Object.getOwnPropertyDescriptor(projection, 'fire')
  let getters = 0
  Object.defineProperty(projection, 'fire', {
    configurable: true,
    enumerable: descriptor?.enumerable ?? true,
    get() {
      getters++
      return 0
    },
  })
  try {
    assert.throws(() => read(), /resistance|projection|source|data|field/i)
    assert.equal(getters, 0)
  } finally {
    if (descriptor) Object.defineProperty(projection, 'fire', descriptor)
    else Reflect.deleteProperty(projection, 'fire')
  }
  assert.equal(read().base, 0)
  const missing = await fixture(t, 17106),
    readMissing = () => api.readAuthorityResourcePc64ResistanceSource(missing.resources, missing.player, 0)
  assert.equal(
    api.readAuthorityResourceActor(missing.resources, missing.player).hitPoints,
    30,
    'legacy health still admits its original source seed',
  )
  assert.throws(readMissing, /resistance|projection|source|unavailable/i)
  missing.player.base.resistance = { damage: 0, fire: 0, electrical: 0, poison: 0, magic: 0 }
  assert.throws(readMissing, /resistance|projection|source|unavailable/i, 'no retrospective resistance enrollment')
  assert.equal(api.readAuthorityResourceActor(missing.resources, missing.player).hitPoints, 30)
  const replaced = await fixture(t, 17106, 0, { pcResistance: 'zero-default' })
  replaced.player.base.resistance = { damage: 0, fire: 0, electrical: 0, poison: 0, magic: 0 }
  assert.throws(
    () => api.readAuthorityResourcePc64ResistanceSource(replaced.resources, replaced.player, 0),
    /resistance|projection|source/i,
    'equal values do not replace the captured source projection identity',
  )
})

test('Source PC64 resistance terms refuse foreign, NPC, prototype-replaced, pooled-reused and expired owner authority', async t => {
  const f = await fixture(t, 17106, 0, { pcResistance: 'zero-default' }),
    g = await fixture(t, 17106, 0, { pcResistance: 'zero-default' }),
    read = (owner: any, actor: any, type = 0) => api.readAuthorityResourcePc64ResistanceSource(owner, actor, type)
  assert.equal(read(f.resources, f.player).base, 0)
  assert.throws(() => read(f.resources, f.npc), /PC64|source|allocation/i)
  assert.throws(() => read(f.resources, g.player), /PC64|source|allocation/i)
  let unknownGets = 0
  const unknown = new Proxy(
    {},
    {
      get() {
        unknownGets++
        return undefined
      },
    },
  )
  assert.throws(() => read(unknown, f.player), /genuine|resource|owner/i)
  assert.equal(unknownGets, 0)
  for (const type of [-1, 5, 1.5, NaN])
    assert.throws(() => read(f.resources, f.player, type), /resistance|type|source/i)
  const prototype = f.manager.prototypes.get('16086')
  f.manager.prototypes.set('16086', g.manager.prototypes.get('16086'))
  assert.throws(() => read(f.resources, f.player), /source|prototype|allocation|superseded/i)
  f.manager.prototypes.set('16086', prototype)
  assert.equal(read(f.resources, f.player).base, 0)
  const retired = f.manager.captureEntityAllocation(f.player)
  f.manager.removeEntity(f.player)
  assert.equal(retired.isCurrent(), false)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 16086 } })
  replacement.sourcePath = '16086.json'
  replacement.map = f.map
  assert.equal(replacement === f.player, true, 'real Manager reuses the pooled Entity')
  assert.equal(retired.isCurrent(), false)
  assert.throws(
    () => read(f.resources, replacement),
    /source|prototype|allocation|superseded/i,
    'old captured source authority does not revive on pooled identity reuse',
  )
  g.resources.clear()
  assert.throws(() => read(g.resources, g.player), /genuine|resource|owner|expired|disposed/i)
})

test('Source PC64 resistance closes real progression callbacks before returning old constitution, cells or allocation authority', async t => {
  for (const mode of [
    'clear-owner',
    'canonical-constitution',
    'snapshot-alias',
    'source-cell',
    'source-flag',
    'retire-actor',
  ] as const) {
    const f = await fixture(t, 17106, 0, { pcResistance: 'zero-default', progression: true }),
      read = () => api.readAuthorityResourcePc64ResistanceSource(f.resources, f.player, 3)
    assert.equal(read().constitution, 8)
    // Change the committed ledger so the next read builds a fresh detached
    // view instead of reusing the one warmed by the baseline assertion.
    const refresh = mode === 'snapshot-alias' ? api.prepareOwnWrites(f.progression.purchaseWrites('strength')) : null
    refresh?.apply()
    // Prepare the actual canonical purchase before arming the caller-owned
    // quest Map iterator; applying it in the callback needs no recursive read.
    const purchase =
      mode === 'canonical-constitution' || mode === 'snapshot-alias'
        ? api.prepareOwnWrites(f.progression.purchaseWrites('constitution'))
        : null
    const freezeDescriptor = Object.getOwnPropertyDescriptor(Object, 'freeze')!,
      nativeFreeze = Object.freeze
    let snapshot: Record<string, number> | undefined
    if (mode === 'snapshot-alias')
      Object.defineProperty(Object, 'freeze', {
        ...freezeDescriptor,
        value: function (value: any) {
          if (value && Object.getPrototypeOf(value) === Object.prototype) {
            const keys = Object.keys(value),
              expected = { ...attributes(), strength: 9 }
            // Only detached neutral attribute records can remain mutable. The
            // canonical state and already-prepared purchase were frozen earlier.
            if (
              keys.length === 8 &&
              Object.entries(expected).every(([key, amount]) => Object.hasOwn(value, key) && value[key] === amount)
            )
              return value
            const field = Object.getOwnPropertyDescriptor(value, 'attributes'),
              image = field && Object.hasOwn(field, 'value') ? field.value : undefined
            if (
              keys.length === 5 &&
              ['experiencePoints', 'level', 'unspentPoints', 'attributes', 'history'].every(key =>
                Object.hasOwn(value, key),
              ) &&
              image &&
              !Object.isFrozen(image) &&
              image.constitution === 8
            ) {
              snapshot = image
              Object.defineProperty(Object, 'freeze', freezeDescriptor)
            }
          }
          return Reflect.apply(nativeFreeze, Object, [value])
        },
      })
    const previous = Object.getOwnPropertyDescriptor(f.quests, Symbol.iterator),
      native = Map.prototype[Symbol.iterator]
    let calls = 0
    Object.defineProperty(f.quests, Symbol.iterator, {
      configurable: true,
      value: function () {
        if (++calls === 2) {
          if (mode === 'clear-owner') f.resources.clear()
          else if (mode === 'canonical-constitution' || mode === 'snapshot-alias') {
            purchase.apply()
            if (mode === 'snapshot-alias') {
              assert.equal(!!snapshot, true)
              assert.equal(snapshot === f.progression.state.attributes, false)
              snapshot!.constitution = 9
            }
          } else if (mode === 'source-cell') f.player.base.resistance.damage = 1
          else if (mode === 'source-flag') f.player.critter.flags.add('CrippledLegsBoth')
          else f.manager.removeEntity(f.player)
        }
        return Reflect.apply(native, this, [])
      },
    })
    try {
      assert.throws(read)
      assert.equal(calls >= 2, true, 'actual post-validation reaches the genuine quest callback')
    } finally {
      Object.defineProperty(Object, 'freeze', freezeDescriptor)
      if (previous) Object.defineProperty(f.quests, Symbol.iterator, previous)
      else Reflect.deleteProperty(f.quests, Symbol.iterator)
    }
    if (mode === 'clear-owner' || mode === 'retire-actor')
      assert.throws(read, /genuine|resource|owner|expired|disposed|source|allocation|superseded/i)
    else {
      if (mode === 'canonical-constitution' || mode === 'snapshot-alias') {
        assert.equal(f.progression.view().attributes.find((row: any) => row.id === 'constitution').value, 9)
        assert.equal(f.player.critter.stats.constitution, 8)
        if (mode === 'snapshot-alias') {
          assert.ok(snapshot, 'the adversarial read observed a fresh detached snapshot')
          assert.equal(snapshot.constitution, 9)
          assert.equal(Object.isFrozen(snapshot), false)
        }
        purchase.rollback()
        refresh?.rollback()
      } else if (mode === 'source-cell') f.player.base.resistance.damage = 0
      else f.player.critter.flags.remove('CrippledLegsBoth')
      assert.equal(read().constitution, 8, 'same genuine owner is usable after explicit caller repair')
    }
  }
})

// New explicit Gaylin17139 source profile. These are independently authored
// version119 fixtures with native source numbers, not a retail-byte/attack grant.
test('genuine Source17139 ordered79+330+66 Elf resources preserve raw seeds and native maxima', async t => {
  const f = await fixture(t, 17139),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
    read = () => api.readAuthorityResourceActor(f.resources, f.npc)
  assert.deepEqual(read(), {
    profile: 'original-npc79-330-66',
    hitPoints: 85,
    maxHitPoints: 85,
    fatiguePoints: 76,
    maxFatigue: 78,
    life: 'conscious',
    healthSequence: 0,
    fatigueSequence: 0,
  })
  assert.deepEqual(
    [
      f.npc.critter.stats.strength,
      f.npc.critter.stats.constitution,
      f.npc.critter.stats.willpower,
      f.npc.critter.stats.level,
      f.npc.critter.stats.race,
    ],
    [10, 8, 9, 24, 'Elf'],
  )
  assert.deepEqual(
    [f.npc.base.health.points, f.npc.base.health.adjustment, f.npc.base.health.damage, f.npc.critter.fatigue.damage],
    [0, 5, 0, 2],
  )
  assert.deepEqual(
    api.readOriginalResourceActorIds(
      { format: 'openarcanum-original-resource-actors', version: 1, actorIds: [NPC_PATH] },
      f.source,
      'Owned',
    ),
    [NPC_PATH],
  )
  assert.throws(
    () => api.social.deriveReviewedOriginalOrdinaryStats(f.source, NPC_PATH),
    /outside|profile/i,
    'resource admission grants no general ordinary stat profile',
  )
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
})
test('Source17139 canonical resources survive full heal undo and fresh saved restore without rewriting Source damage', async t => {
  const f = await fixture(t, 17139, 3),
    read = () => api.readAuthorityResourceActor(f.resources, f.npc),
    before = f.resources.snapshot()
  assert.equal(read().hitPoints, 82)
  const first = f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 3, draft))
  first.commit()
  assert.equal(read().hitPoints, 85)
  assert.equal(f.npc.base.health.damage, 3)
  first.rollback()
  assert.deepEqual(f.resources.snapshot(), before)
  const second = f.prepare((draft: any) => f.resources.healHp(NPC_PATH, 3, draft))
  second.commit()
  second.flushEffects()
  const saved = f.resources.snapshot(),
    fresh = await fixture(t, 17139, 3),
    restore = fresh.resources.prepareRestore(saved, 0)
  restore.preflightApply()
  restore.apply()
  restore.publish()
  restore.discard()
  assert.equal(api.readAuthorityResourceActor(fresh.resources, fresh.npc).hitPoints, 85)
  assert.equal(fresh.npc.base.health.damage, 3)
  assert.equal(fresh.npc.critter.fatigue.damage, 2)
})
test('Source17139 effects and physical stat flags prototype allocation drift cannot mint resource readiness', async t => {
  const f = await fixture(t, 17139),
    read = () => api.readAuthorityResourceActor(f.resources, f.npc),
    snapshot = f.resources.snapshot()
  for (const source of [
    catalog(17139, 0, 2, 0, undefined, { effects: [79, 66, 330] }),
    catalog(17139, 0, 2, 0, undefined, { causes: [2, 0, 9] }),
    catalog(17139, 0, 2, 0, undefined, {
      elfText:
        'wp +2, dx +1, be +1, cn -2, st -1, repair -2, firearms -2, picklock -2, armtrap -2, magicpts +3, age +180',
    }),
  ])
    assert.throws(() => f.make(source), /effect|source/i)
  f.npc.critter.stats.strength = 9
  assert.throws(read, /source|superseded/i)
  f.npc.critter.stats.strength = 10
  f.npc.critter.flags.add('CrippledLegsBoth')
  assert.throws(read, /source|superseded/i)
  f.npc.critter.flags.remove('CrippledLegsBoth')
  const canonical = f.manager.prototypes.get('17139')
  f.manager.prototypes.set('17139', f.manager.prototypes.get('16086'))
  assert.throws(read, /source|prototype|superseded/i)
  f.manager.prototypes.set('17139', canonical)
  assert.equal(read().hitPoints, 85)
  assert.deepEqual(f.resources.snapshot(), snapshot)
  const previous = f.npc,
    id = previous.id
  f.manager.removeEntity(previous)
  const replacement = await f.manager.newEntity(id, { Base: { prototype: 17139 } })
  replacement.sourcePath = NPC_PATH
  replacement.map = f.map
  assert.equal(replacement === previous, true)
  assert.throws(() => api.readAuthorityResourceActor(f.resources, replacement), /allocation|superseded/i)
})

test('genuine Source17208 ordered80+69 Halfling resources preserve visible bow actor native maxima without combat admission', async t => {
  const f = await fixture(t, 17208),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
    read = () => api.readAuthorityResourceActor(f.resources, f.npc)
  assert.deepEqual(read(), {
    profile: 'original-npc80-69',
    hitPoints: 52,
    maxHitPoints: 52,
    fatiguePoints: 44,
    maxFatigue: 48,
    life: 'conscious',
    healthSequence: 0,
    fatigueSequence: 0,
  })
  assert.deepEqual(
    [
      f.npc.critter.stats.strength,
      f.npc.critter.stats.constitution,
      f.npc.critter.stats.willpower,
      f.npc.critter.stats.level,
      f.npc.critter.stats.race,
    ],
    [11, 8, 8, 8, 'Halfling'],
  )
  assert.deepEqual(
    [f.npc.base.health.points, f.npc.base.health.adjustment, f.npc.base.health.damage, f.npc.critter.fatigue.damage],
    [0, 4, 0, 4],
  )
  assert.deepEqual(
    api.readOriginalResourceActorIds(
      { format: 'openarcanum-original-resource-actors', version: 1, actorIds: [NPC_PATH] },
      f.source,
      'Owned',
    ),
    [NPC_PATH],
  )
  assert.throws(() => api.social.deriveReviewedOriginalOrdinaryStats(f.source, NPC_PATH), /outside|profile/i)
  assert.throws(() => f.make(catalog(17208, 0, 4, 0, undefined, { effects: [69, 80] })), /effect|source/i)
  assert.throws(() => f.make(catalog(17208, 0, 4, 0, undefined, { causes: [0, 2] })), /effect|source/i)
  f.npc.critter.stats.constitution = 9
  assert.throws(read, /source|superseded/i)
  f.npc.critter.stats.constitution = 8
  assert.equal(read().fatiguePoints, 44)
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
})

test('Source melee damage bonus uses effective Strength with original negative division and trait threshold', async t => {
  for (const [raw, expected] of [
    [-1, -4],
    [7, -2],
    [11, 0],
    [12, 0],
    [21, 9],
    [22, 20],
    [0x7fffffff, 20],
  ] as const) {
    const f = await fixture(t, 17092, 0, { npcStrength: raw }),
      before = f.resources.snapshot(),
      tx = f.prepare((draft: any) => {
        assert.equal(api.readAuthorityResourceSourceNpcDamageBonus(f.resources, f.npc, draft), expected)
      })
    tx.rollback()
    assert.deepEqual(f.resources.snapshot(), before)
    assert.throws(
      () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcDamageBonus(f.resources, f.player, draft)),
      /recipe|melee/i,
    )
  }
  const f = await fixture(t, 17208),
    other = await fixture(t, 17208),
    descriptor = Object.getOwnPropertyDescriptor(f.npc.critter.stats, 'strength')
  const tx = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceNpcDamageBonus(f.resources, f.npc, draft), 0),
  )
  tx.rollback()
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcDamageBonus(f.resources, other.npc, draft)),
    /recipe|melee/i,
  )
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        f.npc.critter.stats.strength = 12
        try {
          api.readAuthorityResourceSourceNpcDamageBonus(f.resources, f.npc, draft)
        } finally {
          if (descriptor) Object.defineProperty(f.npc.critter.stats, 'strength', descriptor)
          else Reflect.deleteProperty(f.npc.critter.stats, 'strength')
        }
      }),
    /source|superseded|DATA|changed/i,
  )
})
test('Source17190 melee bonus derives native stat9 from its own Gnome effects and signed truncation', async t => {
  for (const [raw, strength, bonus] of [
    [8, 9, 0],
    [9, 10, 0],
    [11, 12, 2],
  ] as const) {
    const f = await fixture(t, 17190, 0, { npcStrength: raw }),
      before = { script: f.engine.snapshot(), resources: f.resources.snapshot() }
    assert.equal(api.readAuthorityResourceSourceNpcStrength(f.resources, f.npc), strength)
    f.resources.readSourceNpcDamageBonus = () => {
      throw Error('instance shadow cannot supply native stat9')
    }
    const tx = f.prepare((draft: any) =>
      assert.equal(api.readAuthorityResourceSourceNpcDamageBonus(f.resources, f.npc, draft), bonus),
    )
    tx.commit()
    tx.flushEffects()
    assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  }
})
test('Source17190 melee bonus rejects foreign actors proxies and changed source inputs without invoking getters', async t => {
  const f = await fixture(t, 17190),
    foreign = await fixture(t, 17190),
    stats = f.npc.critter.stats,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'strength')
  let calls = 0
  const trap = new Proxy(f.npc, {
    get() {
      calls++
      throw Error('foreign provider')
    },
  })
  for (const actor of [foreign.npc, Object.create(f.npc), trap])
    assert.throws(
      () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcDamageBonus(f.resources, actor, draft)),
      /Source|melee|recipe|allocation/i,
    )
  Object.defineProperty(stats, 'strength', {
    configurable: true,
    get() {
      calls++
      throw Error('changed stat getter')
    },
  })
  try {
    assert.throws(
      () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcDamageBonus(f.resources, f.npc, draft)),
      /Source|source|DATA|accessor|descriptor|changed|superseded/,
    )
  } finally {
    if (descriptor) Object.defineProperty(stats, 'strength', descriptor)
    else Reflect.deleteProperty(stats, 'strength')
  }
  assert.equal(calls, 0)
  const retry = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceNpcDamageBonus(f.resources, f.npc, draft), 0),
  )
  retry.rollback()
})
test('PC melee bonus follows committed character purchases and authenticates its Resource allocation', async t => {
  const f = await fixture(t, 17208, 0, { progression: true }),
    foreign = await fixture(t, 17208, 0, { progression: true })
  f.resources.readSourcePcDamageBonus = () => {
    throw Error('instance shadow is not a damage-bonus capability')
  }
  for (const expected of [-1, 0, 0, 1]) {
    const before = f.resources.snapshot(),
      tx = f.prepare((draft: any) =>
        assert.equal(api.readAuthorityResourceSourcePcDamageBonus(f.resources, f.player, draft), expected),
      )
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(f.resources.snapshot(), before)
    if (expected !== 1) api.prepareOwnWrites(f.progression.purchaseWrites('strength')).apply()
  }
  const snapshot = f.engine.snapshot()
  for (const actor of [f.npc, foreign.player, Object.create(f.player)])
    assert.throws(
      () => f.prepare((draft: any) => api.readAuthorityResourceSourcePcDamageBonus(f.resources, actor, draft)),
      /PC|Source|binding|allocation/,
    )
  assert.deepEqual(f.engine.snapshot(), snapshot, 'rejected readers do not consume RNG')
})
test('Source17092 ordered77+64 Human resource inputs keep class effects separate from raw stats and mutable damage', async t => {
  const f = await fixture(t, 17092),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
    read = () => api.readAuthorityResourceActor(f.resources, f.npc)
  assert.deepEqual(read(), {
    profile: 'original-npc77-64',
    hitPoints: 25,
    maxHitPoints: 25,
    fatiguePoints: 43,
    maxFatigue: 47,
    life: 'conscious',
    healthSequence: 0,
    fatigueSequence: 0,
  })
  assert.deepEqual(
    [
      f.npc.critter.stats.strength,
      f.npc.critter.stats.constitution,
      f.npc.critter.stats.intelligence,
      f.npc.base.health.adjustment,
      f.npc.critter.fatigue.damage,
    ],
    [7, 12, 7, -4, 4],
  )
  assert.equal(api.readAuthorityResourceSourceNpcStrength(f.resources, f.npc), 5)
  const tx = f.prepare((draft: any) => {
    assert.equal(api.readAuthorityResourceSourceNpcConstitution(f.resources, f.npc, draft), 14)
    const skill = api.readAuthorityResourceSourceCombatSkillTerms(f.resources, f.npc, 1, draft)
    assert.deepEqual(
      [skill.rawIntelligence, api.foldOriginalResourceEffects(skill.rawIntelligence, 4, skill.statEffects)],
      [7, 11],
    )
    const aptitude = api.readAuthorityResourceSourceAptitudeTerms(f.resources, f.npc, draft)
    assert.equal(aptitude.magicPoints, 6)
  })
  tx.rollback()
  assert.deepEqual(
    api.readOriginalResourceActorIds(
      { format: 'openarcanum-original-resource-actors', version: 1, actorIds: [NPC_PATH] },
      f.source,
      'Owned',
    ),
    [NPC_PATH],
  )
  assert.throws(() => api.social.deriveReviewedOriginalOrdinaryStats(f.source, NPC_PATH), /outside|profile/i)
  for (const options of [{ effects: [64, 77] }, { effects: [77, 64, 77], causes: [2, 0, 5] }, { causes: [0, 2] }])
    assert.throws(() => f.make(catalog(17092, 0, 4, 0, undefined, options)), /effect|source/i)
  f.npc.critter.flags.add('NoFlee')
  assert.throws(read, /source|superseded/i)
  f.npc.critter.flags.remove('NoFlee')
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
})

test('Source17092 motion terms retain the Human DX cap and both original effect causes without a movement grant', async t => {
  for (const [raw, expected] of [
    [7, 7],
    [20, 20],
    [21, 20],
    [0, 1],
    [-1, 1],
    [0x7fffffff, 20],
  ] as const) {
    const f = await fixture(t, 17092, 0, { npcDexterity: raw }),
      before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
      read = () => api.readAuthorityResourceSourceNpcMotionTerms(f.resources, f.npc),
      a = read(),
      b = read()
    assert.deepEqual(
      [a.profile, a.dexterity, a.minimumSpeed, a.maximumSpeed],
      ['original-source17092-motion-stat-terms-v1', expected, 1, 100],
    )
    assert.deepEqual(a.speedEffects, [
      { cause: 2, changes: [] },
      { cause: 0, changes: [] },
    ])
    assert.equal(
      Object.isFrozen(a) &&
        Object.isFrozen(a.speedEffects) &&
        a.speedEffects.every((row: any) => Object.isFrozen(row) && Object.isFrozen(row.changes)),
      true,
    )
    assert.equal(a === b, false)
    assert.equal(f.npc.critter.stats.dexterity, raw)
    assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  }
})

test('Source17092 motion inputs refuse foreign allocations late projection drift and pooled reincarnations', async t => {
  const f = await fixture(t, 17092),
    other = await fixture(t, 17092),
    read = (actor: any = f.npc, draft?: any) =>
      api.readAuthorityResourceSourceNpcMotionTerms(f.resources, actor, draft),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
    stats = f.npc.critter.stats,
    dx = Object.getOwnPropertyDescriptor(stats, 'dexterity')
  assert.throws(() => read(other.npc), /actual|admitted|allocation/i)
  assert.throws(() => read(f.npc, {}), /draft|transaction/i)
  let caught = false
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        draft.random(1, 100)
        f.npc.critter.stats.dexterity = 8
        try {
          read(f.npc, draft)
        } catch {
          caught = true
        } finally {
          if (dx) Object.defineProperty(stats, 'dexterity', dx)
          else Reflect.deleteProperty(stats, 'dexterity')
        }
      }),
    /DATA|projection|changed|stale/i,
  )
  assert.equal(caught, true)
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  const tx = f.prepare((draft: any) => assert.equal(read(f.npc, draft).dexterity, 7))
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
  const id = f.npc.id,
    previous = f.npc
  f.manager.removeEntity(previous)
  const replacement = await f.manager.newEntity(id, { Base: { prototype: 17092 } })
  replacement.sourcePath = NPC_PATH
  replacement.map = f.map
  assert.equal(previous === replacement, true)
  assert.throws(() => read(replacement), /allocation|superseded/i)
})

test('Source17092 cannot acquire a missing initial DX projection after resource admission', async t => {
  const f = await fixture(t, 17092, 0, { missingMotionDexterity: true }),
    read = () => api.readAuthorityResourceSourceNpcMotionTerms(f.resources, f.npc)
  assert.equal(api.readAuthorityResourceActor(f.resources, f.npc).maxHitPoints, 25)
  assert.throws(read, /projection is unavailable/i)
  Object.defineProperty(f.npc.critter.stats, 'dexterity', {
    value: 7,
    configurable: true,
    writable: true,
    enumerable: true,
  })
  assert.throws(read, /projection is unavailable/i)
})
test('Source combat planning recipes bind exact Human and Halfling effect rows and resource identities', async t => {
  for (const [family, resource, planner] of [
    [17092, 'original-npc77-64', 'source-native-attack17092-planner-fire-v1'],
    [17208, 'original-npc80-69', 'source-native-attack17208-planner-fire-v1'],
  ] as const) {
    const f = await fixture(t, family),
      profile = api.reviewOriginalSourceNpcPlanningProfile(f.source, NPC_PATH)
    assert.deepEqual(profile, { prototypeId: family, resourceProfile: resource, plannerProfile: planner })
    assert.equal(Object.isFrozen(profile), true)
    assert.equal(
      api.originalSourceNpcCombatResourceProfile(family),
      api.readAuthorityResourceActor(f.resources, f.npc).profile,
    )
  }
  for (const options of [{ effects: [64, 77] }, { causes: [0, 2] }, { critterFlags: 0x08000000 }])
    assert.throws(
      () => api.reviewOriginalSourceNpcPlanningProfile(catalog(17092, 0, 4, 0, undefined, options), NPC_PATH),
      /recipe|flags/,
    )
  const elf = await fixture(t, 17139)
  assert.equal(api.originalSourceNpcCombatResourceProfile(17139), 'original-npc79-330-66')
  assert.throws(() => api.reviewOriginalSourceNpcPlanningProfile(elf.source, NPC_PATH), /planning profile/)
  for (const id of [17190, 16086, 0, NaN])
    assert.throws(() => api.originalSourceNpcCombatResourceProfile(id), /unreviewed/)
})

test('Source resource metadata tail authenticates private actor map profile and disposal without Source callbacks', async t => {
  const f = await fixture(t, 17208),
    profile = 'original-npc80-69',
    read = (owner: any = f.resources, map: any = f.map, id: any = NPC_PATH, entity: any = f.npc, kind: any = profile) =>
      api.assertAuthorityResourceSourceMetadata(owner, map, id, entity, kind),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() }
  read()
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  const registry = f.manager.prototypes,
    previous = Object.getOwnPropertyDescriptor(registry, 'get'),
    marker = Error('actual Source prototype lookup')
  let sourceCalls = 0
  try {
    Object.defineProperty(registry, 'get', {
      value() {
        sourceCalls++
        throw marker
      },
      configurable: true,
      writable: true,
    })
    read()
    assert.equal(sourceCalls, 0)
    assert.throws(
      () => api.readAuthorityResourceActor(f.resources, f.npc),
      (error: unknown) => error === marker,
    )
    assert.equal(sourceCalls > 0, true)
  } finally {
    if (previous) Object.defineProperty(registry, 'get', previous)
    else Reflect.deleteProperty(registry, 'get')
  }
  let calls = 0
  const proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('proxy')
        },
      },
    ),
    clone = Object.create(Object.getPrototypeOf(f.resources))
  for (const owner of [{}, clone, proxy]) assert.throws(() => read(owner), /private|resource|receiver|member|read/i)
  assert.throws(() => read(f.resources, { ...f.map }), /metadata|tuple/i)
  assert.throws(() => read(f.resources, f.map, 'foreign'), /metadata|tuple/i)
  assert.throws(() => read(f.resources, f.map, NPC_PATH, proxy), /metadata|tuple/i)
  assert.throws(() => read(f.resources, f.map, NPC_PATH, f.npc, 'original-npc79-330-66'), /metadata|tuple/i)
  assert.equal(calls, 0)
  read()
  f.resources.clear()
  assert.throws(() => read(), /ended|resource/i)
})

test('Source NPC Strength reuses actual ordered effects and native caps without changing raw stats or state', async t => {
  for (const [family, raw, effective] of [
    [17106, 10, 10],
    [17262, 10, 16],
    [17139, 10, 8],
    [17208, 11, 10],
    [17190, 8, 9],
    [17092, 7, 5],
  ] as const) {
    const f = await fixture(t, family),
      before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
      read = (draft?: any) => api.readAuthorityResourceSourceNpcStrength(f.resources, f.npc, draft)
    assert.equal(read(), effective)
    assert.equal(f.npc.critter.stats.strength, raw)
    const tx = f.prepare((draft: any) => {
      assert.equal(read(draft), effective)
      assert.equal(f.npc.critter.stats.strength, raw)
    })
    tx.rollback()
    assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
    if (family !== 17106 && family !== 17262)
      assert.throws(
        () => api.social.deriveReviewedOriginalOrdinaryStats(f.source, NPC_PATH),
        /outside|profile/i,
        'this selected ST getter grants no general ordinary stat profile',
      )
  }
})

test('Source17190 Strength retains its own ordered recipe and rejects later raw stat replacement', async t => {
  const f = await fixture(t, 17190),
    read = () => api.readAuthorityResourceSourceNpcStrength(f.resources, f.npc),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() }
  assert.equal(read(), 9)
  assert.equal(f.npc.critter.stats.strength, 8)
  f.npc.critter.stats.strength = 10
  assert.throws(read, /source|superseded/i)
  f.npc.critter.stats.strength = 8
  assert.equal(read(), 9)
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
})

test('Source NPC Strength authenticates owner actor draft Source and incarnation independently', async t => {
  const f = await fixture(t, 17208),
    foreign = await fixture(t, 17208),
    read = (owner: any = f.resources, entity: any = f.npc, draft?: any) =>
      api.readAuthorityResourceSourceNpcStrength(owner, entity, draft)
  let calls = 0
  const proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('untrusted proxy')
        },
      },
    ),
    clone = Object.create(Object.getPrototypeOf(f.resources))
  for (const owner of [{}, clone, proxy]) assert.throws(() => read(owner), /private|resource|receiver|member|read/i)
  for (const entity of [f.player, foreign.npc, proxy, Object.create(f.npc)])
    assert.throws(() => read(f.resources, entity), /actual|Source|Strength|allocation|path/i)
  assert.equal(calls, 0)
  const registry = f.manager.prototypes,
    previous = Object.getOwnPropertyDescriptor(registry, 'get'),
    marker = Error('genuine Strength Source supplier')
  let sourceCalls = 0
  try {
    Object.defineProperty(registry, 'get', {
      value() {
        sourceCalls++
        throw marker
      },
      configurable: true,
      writable: true,
    })
    assert.throws(() => read(f.resources, f.npc, {}), /draft|transaction/i)
    assert.equal(sourceCalls, 0, 'invalid draft refuses before Source')
    assert.throws(
      () => read(),
      (error: unknown) => error === marker,
    )
    assert.equal(sourceCalls > 0, true, 'genuine read must still reach the real Source supplier')
  } finally {
    if (previous) Object.defineProperty(registry, 'get', previous)
    else Reflect.deleteProperty(registry, 'get')
  }
  assert.equal(read(), 10)
  f.npc.critter.stats.strength = 12
  assert.throws(read, /source|superseded/i)
  f.npc.critter.stats.strength = 11
  assert.equal(read(), 10)
  const previousEntity = f.npc,
    id = previousEntity.id
  f.manager.removeEntity(previousEntity)
  const replacement = await f.manager.newEntity(id, { Base: { prototype: 17208 } })
  replacement.sourcePath = NPC_PATH
  replacement.map = f.map
  assert.equal(replacement === previousEntity, true, 'actual pool reuse is the negative control')
  assert.throws(() => read(f.resources, replacement), /allocation|superseded/i)
})

test('caught Source NPC Strength supplier drift poisons earlier genuine draft RNG and permits explicit repair', async t => {
  const f = await fixture(t, 17208),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
    registry = f.manager.prototypes,
    previous = Object.getOwnPropertyDescriptor(registry, 'get'),
    original = registry.get
  let sourceCalls = 0,
    caught = false
  try {
    Object.defineProperty(registry, 'get', {
      value: function (this: Map<string, unknown>, key: string) {
        const value = Reflect.apply(original, this, [key])
        if (key === '17208' && ++sourceCalls === 1) f.npc.critter.stats.strength = 12
        return value
      },
      configurable: true,
      writable: true,
    })
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          draft.random(1, 100)
          try {
            api.readAuthorityResourceSourceNpcStrength(f.resources, f.npc, draft)
          } catch {
            caught = true
          }
        }),
      /source|superseded/i,
    )
    assert.equal(caught, true)
    assert.equal(sourceCalls > 0, true)
  } finally {
    if (previous) Object.defineProperty(registry, 'get', previous)
    else Reflect.deleteProperty(registry, 'get')
    f.npc.critter.stats.strength = 11
  }
  assert.equal(api.readAuthorityResourceSourceNpcStrength(f.resources, f.npc), 10)
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
})

test('Source17208 motion terms derive genuine fresh DX and ordered Speed inputs without visual or state authority', async t => {
  for (const [raw, effective] of [
    [8, 11],
    [10, 13],
    [18, 21],
    [20, 22],
    [0, 3],
    [-10, 1],
    [0x7fffffff, 1],
  ] as const) {
    const f = await fixture(t, 17208, 0, { npcDexterity: raw }),
      before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
      read = (draft?: any) => api.readAuthorityResourceSourceNpcMotionTerms(f.resources, f.npc, draft),
      value = read()
    assert.deepEqual(value, {
      profile: 'original-source17208-motion-stat-terms-v1',
      dexterity: effective,
      speedEffects: [
        { cause: 2, changes: [] },
        { cause: 0, changes: [] },
      ],
      minimumSpeed: 1,
      maximumSpeed: 100,
    })
    assert.equal(f.npc.critter.stats.dexterity, raw)
    assert.equal(f.npc.critter.stats.race, 'Halfling', 'stat race is not a visual selector')
    assert.equal(
      Object.isFrozen(value) &&
        Object.isFrozen(value.speedEffects) &&
        value.speedEffects.every((row: any) => Object.isFrozen(row) && Object.isFrozen(row.changes)),
      true,
    )
    const tx = f.prepare((draft: any) => {
      assert.deepEqual(read(draft), value)
      draft.random(1, 100)
    })
    tx.rollback()
    assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  }
})

test('Source17208 motion terms refuse fake owner actor draft and unsupported resource profiles before Source providers', async t => {
  const f = await fixture(t, 17208),
    g = await fixture(t, 17208),
    other = await fixture(t, 17139),
    read = (owner: any = f.resources, actor: any = f.npc, draft?: any) =>
      api.readAuthorityResourceSourceNpcMotionTerms(owner, actor, draft)
  let calls = 0
  const proxy = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('untrusted motion proxy')
        },
      },
    ),
    clone = Object.create(Object.getPrototypeOf(f.resources))
  for (const owner of [{}, proxy, clone]) assert.throws(() => read(owner), /private|resource|receiver|member|read/i)
  for (const actor of [f.player, g.npc, proxy, Object.create(f.npc)])
    assert.throws(() => read(f.resources, actor), /Source|NPC|motion|allocation|path/i)
  assert.equal(calls, 0)
  assert.throws(() => read(other.resources, other.npc), /Source17208|motion|admitted/i)
  const registry = f.manager.prototypes,
    previous = Object.getOwnPropertyDescriptor(registry, 'get'),
    marker = Error('real motion Source supplier')
  let suppliers = 0
  try {
    Object.defineProperty(registry, 'get', {
      value() {
        suppliers++
        throw marker
      },
      configurable: true,
      writable: true,
    })
    assert.throws(() => read(f.resources, f.npc, {}), /draft|transaction/i)
    assert.equal(suppliers, 0)
    assert.throws(
      () => read(),
      (error: unknown) => error === marker,
    )
    assert.equal(suppliers > 0, true)
  } finally {
    if (previous) Object.defineProperty(registry, 'get', previous)
    else Reflect.deleteProperty(registry, 'get')
  }
  assert.equal(read().dexterity, 11)
  // Canonical header refusal must not depend on a caller-replaced Array
  // iterator and must occur before the genuine Source prototype supplier.
  const managerHeader = Object.getOwnPropertyDescriptor(f.npc, 'manager')!,
    iterator = Object.getOwnPropertyDescriptor(Array.prototype, Symbol.iterator)!,
    supplier = Object.getOwnPropertyDescriptor(registry, 'get'),
    iterationMarker = Error('unexpected proof-mint iterator')
  let headerGetters = 0,
    sourceHeaders = 0,
    headerFault: unknown
  try {
    Object.defineProperty(f.npc, 'manager', {
      get() {
        headerGetters++
        throw Error('untrusted canonical header getter')
      },
      configurable: true,
    })
    Object.defineProperty(registry, 'get', {
      value() {
        sourceHeaders++
        throw Error('Source must remain unreached')
      },
      configurable: true,
      writable: true,
    })
    Object.defineProperty(Array.prototype, Symbol.iterator, {
      ...iterator,
      value() {
        throw iterationMarker
      },
    })
    try {
      read()
    } catch (error) {
      headerFault = error
    }
  } finally {
    Object.defineProperty(Array.prototype, Symbol.iterator, iterator)
    Object.defineProperty(f.npc, 'manager', managerHeader)
    if (supplier) Object.defineProperty(registry, 'get', supplier)
    else Reflect.deleteProperty(registry, 'get')
  }
  assert.equal(!!headerFault, true)
  assert.equal(headerFault === iterationMarker, false)
  assert.equal(headerGetters, 0)
  assert.equal(sourceHeaders, 0)
  assert.equal(read().dexterity, 11)
})

test('Source17208 motion DX projection is initial-only and rejects getters drift pool reuse and disposal', async t => {
  const missing = await fixture(t, 17208, 0, { missingMotionDexterity: true }),
    readMissing = () => api.readAuthorityResourceSourceNpcMotionTerms(missing.resources, missing.npc)
  assert.equal(api.readAuthorityResourceActor(missing.resources, missing.npc).hitPoints, 52)
  assert.throws(readMissing, /projection|unavailable/i)
  missing.npc.critter.stats.dexterity = 8
  assert.throws(readMissing, /projection|unavailable/i, 'matching late values do not mint the initial DX role')
  const f = await fixture(t, 17208),
    read = () => api.readAuthorityResourceSourceNpcMotionTerms(f.resources, f.npc),
    stats = f.npc.critter.stats,
    dx = Object.getOwnPropertyDescriptor(stats, 'dexterity'),
    restoreDx = () => {
      if (dx) Object.defineProperty(stats, 'dexterity', dx)
      else Reflect.deleteProperty(stats, 'dexterity')
    }
  let getters = 0
  Object.defineProperty(stats, 'dexterity', {
    get() {
      getters++
      return 8
    },
    enumerable: true,
    configurable: true,
  })
  try {
    assert.throws(read, /data|projection|source|changed|descriptor/i)
    assert.equal(getters, 0)
  } finally {
    restoreDx()
  }
  assert.equal(read().dexterity, 11)
  stats.dexterity = 9
  assert.throws(read, /source|projection|changed/i)
  restoreDx()
  assert.equal(read().dexterity, 11)
  const old = f.npc,
    id = old.id
  f.manager.removeEntity(old)
  const reused = await f.manager.newEntity(id, { Base: { prototype: 17208 } })
  reused.sourcePath = NPC_PATH
  reused.map = f.map
  assert.equal(reused === old, true)
  assert.throws(read, /allocation|superseded|source/i)
  const h = await fixture(t, 17208)
  h.resources.clear()
  assert.throws(() => api.readAuthorityResourceSourceNpcMotionTerms(h.resources, h.npc), /ended|resource/i)
})

test('caught late Source17208 motion DX drift poisons earlier real RNG and permits repaired retry', async t => {
  const f = await fixture(t, 17208),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
    registry = f.manager.prototypes,
    previous = Object.getOwnPropertyDescriptor(registry, 'get'),
    original = registry.get,
    stats = f.npc.critter.stats,
    dx = Object.getOwnPropertyDescriptor(stats, 'dexterity')
  let suppliers = 0,
    caught = false
  try {
    Object.defineProperty(registry, 'get', {
      value: function (this: Map<string, unknown>, key: string) {
        const value = Reflect.apply(original, this, [key])
        if (key === '17208' && ++suppliers === 3) f.npc.critter.stats.dexterity = 9
        return value
      },
      configurable: true,
      writable: true,
    })
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          draft.random(1, 100)
          try {
            api.readAuthorityResourceSourceNpcMotionTerms(f.resources, f.npc, draft)
          } catch {
            caught = true
          }
        }),
      /source|projection|changed|descriptor/i,
    )
    assert.equal(caught, true)
    assert.equal(suppliers >= 3, true, 'fault must occur inside the real late Source review')
  } finally {
    if (previous) Object.defineProperty(registry, 'get', previous)
    else Reflect.deleteProperty(registry, 'get')
    if (dx) Object.defineProperty(stats, 'dexterity', dx)
    else Reflect.deleteProperty(stats, 'dexterity')
  }
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  assert.equal(api.readAuthorityResourceSourceNpcMotionTerms(f.resources, f.npc).dexterity, 11)
  const retry = f.prepare((draft: any) => {
    assert.equal(api.readAuthorityResourceSourceNpcMotionTerms(f.resources, f.npc, draft).dexterity, 11)
  })
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.resources.snapshot(), before.resources)
})

test('genuine Source aptitude terms retain PC and NPC raw points and ordered effects without mutating resource state', async t => {
  const f = await fixture(t, 17208),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() }
  const tx = f.prepare((draft: any) => {
    for (const actor of [f.npc, f.player]) {
      const terms = api.readAuthorityResourceSourceAptitudeTerms(f.resources, actor, draft)
      assert.equal(terms.profile, 'original-source-aptitude-terms-v1')
      assert.equal(terms.magicPoints, 0)
      assert.equal(terms.technologyPoints, 0)
      assert.equal(terms.background, 0)
      assert.equal(Object.isFrozen(terms) && Object.isFrozen(terms.effects), true)
    }
    draft.random(1, 100)
  })
  tx.rollback()
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
})
test('Source aptitude rejects forged owners actors drafts and late allocation drift before it can commit earlier RNG', async t => {
  const f = await fixture(t, 17208),
    g = await fixture(t, 17208),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() }
  let calls = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('untrusted Source aptitude')
      },
    },
  )
  for (const owner of [{}, proxy, Object.create(Object.getPrototypeOf(f.resources))])
    assert.throws(() => f.prepare((draft: any) => api.readAuthorityResourceSourceAptitudeTerms(owner, f.npc, draft)))
  assert.throws(() =>
    f.prepare((draft: any) => api.readAuthorityResourceSourceAptitudeTerms(f.resources, proxy, draft)),
  )
  assert.throws(() =>
    f.prepare((draft: any) => api.readAuthorityResourceSourceAptitudeTerms(f.resources, g.npc, draft)),
  )
  assert.equal(calls, 0)
  assert.throws(() =>
    f.prepare((draft: any) => {
      draft.random(1, 100)
      f.npc.critter.stats.race = 'Elf'
      try {
        api.readAuthorityResourceSourceAptitudeTerms(f.resources, f.npc, draft)
      } finally {
        f.npc.critter.stats.race = 'Halfling'
      }
    }),
  )
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  const repaired = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceAptitudeTerms(f.resources, f.npc, draft).race, 5),
  )
  repaired.rollback()
})

test('Source combat terms capture actual NPC packed cells ordered skill effects and initial DX IN without granting PC training', async t => {
  const f = await fixture(t, 17208),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() }
  const tx = f.prepare((draft: any) => {
    for (const skill of [0, 1, 2, 3]) {
      const terms = api.readAuthorityResourceSourceCombatSkillTerms(f.resources, f.npc, skill, draft)
      assert.equal(terms.profile, 'original-source-npc-combat-skill-v1')
      assert.equal(terms.skill, skill)
      assert.equal(terms.packed, 0)
      assert.equal(terms.rawDexterity, 8)
      assert.equal(terms.rawIntelligence, 8)
      assert.equal(terms.rawLevel, 8)
      assert.equal(terms.race, 5)
      assert.deepEqual(terms.skillEffects, [
        { cause: 2, changes: [] },
        {
          cause: 0,
          changes: [
            { id: 6, operator: 0, value: 2 },
            { id: 1, operator: 0, value: 1 },
          ],
        },
      ])
      assert.equal(
        Object.isFrozen(terms) &&
          Object.isFrozen(terms.skillEffects) &&
          terms.skillEffects.every((e: any) => Object.isFrozen(e.changes)),
        true,
      )
    }
  })
  tx.rollback()
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceCombatSkillTerms(f.resources, f.player, 1, draft)),
    /NPC|skill/i,
  )
})
test('Source combat reader refuses fake owners foreign actor and draft before suppliers and missing projection cannot upgrade', async t => {
  const f = await fixture(t, 17208),
    foreign = await fixture(t, 17208),
    missing = await fixture(t, 17208, 0, { missingMotionDexterity: true })
  let calls = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('untrusted skill')
      },
    },
  )
  for (const owner of [{}, proxy, Object.create(Object.getPrototypeOf(f.resources))])
    assert.throws(() =>
      f.prepare((draft: any) => api.readAuthorityResourceSourceCombatSkillTerms(owner, f.npc, 0, draft)),
    )
  for (const actor of [proxy, foreign.npc, Object.create(f.npc)])
    assert.throws(() =>
      f.prepare((draft: any) => api.readAuthorityResourceSourceCombatSkillTerms(f.resources, actor, 0, draft)),
    )
  assert.equal(calls, 0)
  assert.throws(() => api.readAuthorityResourceSourceCombatSkillTerms(f.resources, f.npc, 0, {}), /draft|transaction/i)
  assert.throws(() =>
    f.prepare((draft: any) => api.readAuthorityResourceSourceCombatSkillTerms(f.resources, f.npc, 4, draft)),
  )
  assert.throws(
    () =>
      missing.prepare((draft: any) =>
        api.readAuthorityResourceSourceCombatSkillTerms(missing.resources, missing.npc, 0, draft),
      ),
    /projection/i,
  )
  missing.npc.critter.stats.dexterity = 8
  assert.throws(
    () =>
      missing.prepare((draft: any) =>
        api.readAuthorityResourceSourceCombatSkillTerms(missing.resources, missing.npc, 0, draft),
      ),
    /projection/i,
  )
})
test('late Source combat stat drift poisons earlier genuine RNG and repaired read remains reusable', async t => {
  const f = await fixture(t, 17208),
    before = { script: f.engine.snapshot(), resources: f.resources.snapshot() },
    registry = f.manager.prototypes,
    previous = Object.getOwnPropertyDescriptor(registry, 'get'),
    original = registry.get,
    stats = f.npc.critter.stats,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'intelligence')
  let calls = 0,
    caught = false
  try {
    Object.defineProperty(registry, 'get', {
      value: function (this: Map<string, unknown>, key: string) {
        const value = Reflect.apply(original, this, [key])
        if (key === '17208' && ++calls === 3) stats.intelligence = 9
        return value
      },
      configurable: true,
      writable: true,
    })
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          draft.random(1, 100)
          try {
            api.readAuthorityResourceSourceCombatSkillTerms(f.resources, f.npc, 0, draft)
          } catch {
            caught = true
          }
        }),
      /source|changed|descriptor/i,
    )
    assert.equal(caught, true)
    assert.equal(calls >= 3, true)
  } finally {
    if (previous) Object.defineProperty(registry, 'get', previous)
    else Reflect.deleteProperty(registry, 'get')
    if (descriptor) Object.defineProperty(stats, 'intelligence', descriptor)
    else Reflect.deleteProperty(stats, 'intelligence')
  }
  assert.deepEqual({ script: f.engine.snapshot(), resources: f.resources.snapshot() }, before)
  const retry = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceCombatSkillTerms(f.resources, f.npc, 0, draft).rawIntelligence, 8),
  )
  retry.commit()
  retry.flushEffects()
})

test('Source NPC Perception reads ordered effects and native table bounds from actual private resources', async t => {
  for (const [family, value] of [
    [17106, 10],
    [17262, 8],
    [17139, 16],
    [17208, 13],
  ] as const) {
    const f = await fixture(t, family),
      tx = f.prepare((draft: any) =>
        assert.equal(api.readAuthorityResourceSourceNpcPerception(f.resources, f.npc, draft), value),
      )
    tx.rollback()
  }
  for (const [raw, value] of [
    [-10, 1],
    [25, 20],
  ] as const) {
    const f = await fixture(t, 17208, 0, { npcPerception: raw }),
      tx = f.prepare((draft: any) =>
        assert.equal(api.readAuthorityResourceSourceNpcPerception(f.resources, f.npc, draft), value),
      )
    tx.rollback()
  }
})
test('Source Perception refuses forged owners operands drafts and late projection upgrades before providers', async t => {
  const f = await fixture(t, 17208),
    foreign = await fixture(t, 17208),
    missing = await fixture(t, 17208, 0, { missingPerception: true })
  let calls = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('getter reached')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('descriptor reached')
      },
    },
  )
  for (const owner of [{}, proxy, Object.create(Object.getPrototypeOf(f.resources))])
    assert.throws(() => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcPerception(owner, f.npc, draft)))
  for (const actor of [proxy, foreign.npc, Object.create(f.npc), f.player])
    assert.throws(() =>
      f.prepare((draft: any) => api.readAuthorityResourceSourceNpcPerception(f.resources, actor, draft)),
    )
  assert.equal(calls, 0)
  assert.throws(() => api.readAuthorityResourceSourceNpcPerception(f.resources, f.npc, {}), /draft|transaction/i)
  assert.throws(
    () =>
      missing.prepare((draft: any) =>
        api.readAuthorityResourceSourceNpcPerception(missing.resources, missing.npc, draft),
      ),
    /projection/i,
  )
  missing.npc.critter.stats.perception = 12
  assert.throws(
    () =>
      missing.prepare((draft: any) =>
        api.readAuthorityResourceSourceNpcPerception(missing.resources, missing.npc, draft),
      ),
    /projection/i,
  )
})
test('late Source Perception drift poisons earlier RNG and explicit repair permits a fresh transaction', async t => {
  const f = await fixture(t, 17208),
    before = f.engine.snapshot(),
    registry = f.manager.prototypes,
    previous = Object.getOwnPropertyDescriptor(registry, 'get'),
    original = registry.get,
    stats = f.npc.critter.stats,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'perception')
  let calls = 0,
    caught = false
  try {
    Object.defineProperty(registry, 'get', {
      value: function (this: Map<string, unknown>, key: string) {
        const value = Reflect.apply(original, this, [key])
        if (key === '17208' && ++calls === 3) stats.perception = 13
        return value
      },
      configurable: true,
      writable: true,
    })
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          draft.random(1, 100)
          try {
            api.readAuthorityResourceSourceNpcPerception(f.resources, f.npc, draft)
          } catch {
            caught = true
          }
        }),
      /source|changed|descriptor/i,
    )
    assert.equal(caught, true)
    assert.equal(calls >= 3, true)
  } finally {
    if (previous) Object.defineProperty(registry, 'get', previous)
    else Reflect.deleteProperty(registry, 'get')
    if (descriptor) Object.defineProperty(stats, 'perception', descriptor)
    else Reflect.deleteProperty(stats, 'perception')
  }
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceNpcPerception(f.resources, f.npc, draft), 13),
  )
  retry.commit()
  retry.flushEffects()
})

test('Source critical effects fold actual ordered Special3 and5 through genuine Resource ownership', async t => {
  const f = await fixture(t, 17208, 0, { progression: true })
  let critical: any, failure: any, pc: any, hitEffect: any, missEffect: any, xp: any
  f.resources.readSourceSpecialFold = () => {
    throw Error('instance shadow is not a Resource capability')
  }
  const before = f.resources.snapshot(),
    tx = f.prepare((draft: any) => {
      critical = api.readAuthorityResourceSourceSpecialFold(f.resources, f.npc, 3, 3, draft)
      failure = api.readAuthorityResourceSourceSpecialFold(f.resources, f.npc, 5, 3, draft)
      pc = api.readAuthorityResourceSourceSpecialFold(f.resources, f.player, 3, 9, draft)
      hitEffect = api.readAuthorityResourceSourceSpecialFold(f.resources, f.npc, 4, 7, draft)
      missEffect = api.readAuthorityResourceSourceSpecialFold(f.resources, f.npc, 6, 11, draft)
      xp = api.readAuthorityResourceSourceSpecialFold(f.resources, f.player, 9, 7, draft)
    })
  tx.commit()
  tx.flushEffects()
  assert.equal(critical.value, 8, 'actual Halfling69 crithitchance+5 applies')
  assert.equal(critical.input, 3)
  assert.equal(critical.special, 3)
  assert.equal(critical.ignoreInnate, false)
  assert.deepEqual(
    critical.effects.map((r: any) => r.cause),
    [2, 0],
  )
  assert.equal(
    critical.effects.some((r: any) => r.changes.some((c: any) => c.id === 3 && c.value === 5)),
    true,
  )
  assert.equal(failure.value, 3)
  assert.equal(pc.value, 9)
  assert.equal(Object.isFrozen(critical.effects[1].changes[0]), true)
  assert.equal(hitEffect.special, 4)
  assert.equal(hitEffect.value, 7)
  assert.equal(missEffect.special, 6)
  assert.equal(missEffect.value, 11)
  assert.equal(xp.special, 9)
  assert.equal(xp.value, 7)
  assert.equal(
    xp.effects.every((row: any) => row.changes.every((change: any) => change.id !== 9)),
    true,
  )
  assert.deepEqual(f.resources.snapshot(), before, 'read-only folds do not create resource changes')
})
test('Source critical effect fold rejects foreign recycled invalid and disposed owners without consuming RNG', async t => {
  const f = await fixture(t, 17139),
    foreign = await fixture(t, 17139),
    rng = f.engine.snapshot().rng
  for (const [actor, id, value] of [
    [foreign.npc, 3, 3],
    [f.npc, 7, 3],
    [f.npc, 3, NaN],
  ])
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          api.readAuthorityResourceSourceSpecialFold(f.resources, actor, id, value, draft)
        }),
      /Source|critical|binding/,
    )
  assert.deepEqual(f.engine.snapshot().rng, rng)
  const original = f.npc.base,
    copy = Object.create(original)
  f.npc.base = copy
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        api.readAuthorityResourceSourceSpecialFold(f.resources, f.npc, 3, 3, draft)
      }),
    /source|superseded|allocation/,
  )
  f.npc.base = original
  const entity = f.npc,
    id = entity.id
  f.manager.removeEntity(entity)
  const recycled = await f.manager.newEntity(id, { Base: { prototype: 17139 } })
  recycled.sourcePath = NPC_PATH
  recycled.map = f.map
  assert.equal(recycled === entity, true, 'real pooled entity reuse')
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        api.readAuthorityResourceSourceSpecialFold(f.resources, recycled, 3, 3, draft)
      }),
    /source|superseded|allocation/i,
  )
  f.resources.clear()
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        api.readAuthorityResourceSourceSpecialFold(f.resources, f.npc, 3, 3, draft)
      }),
    /ended|source|resource/i,
  )
})

test('Source NPC Constitution reads its existing resource dependency with original ordered effects', async t => {
  for (const [family, value] of [
    [17106, 9],
    [17262, 10],
    [17139, 7],
    [17208, 10],
  ] as const) {
    const f = await fixture(t, family),
      before = f.resources.snapshot(),
      tx = f.prepare((draft: any) =>
        assert.equal(api.readAuthorityResourceSourceNpcConstitution(f.resources, f.npc, draft), value),
      )
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(f.resources.snapshot(), before)
  }
})
test('Source NPC Level reads the existing effective maximum-resource dependency without changing state', async t => {
  for (const [family, expected] of [
    [17106, 3],
    [17262, 3],
    [17139, 24],
    [17208, 8],
  ] as const) {
    const f = await fixture(t, family),
      before = f.resources.snapshot(),
      tx = f.prepare((draft: any) =>
        assert.equal(api.readAuthorityResourceSourceNpcLevel(f.resources, f.npc, draft), expected),
      )
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(f.resources.snapshot(), before)
  }
})
test('Source NPC Level refuses forged foreign and accessor-bearing projections before invoking suppliers', async t => {
  const f = await fixture(t, 17208),
    foreign = await fixture(t, 17208),
    stats = f.npc.critter.stats,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'level'),
    before = f.engine.snapshot()
  let calls = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('untrusted Level')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('untrusted Level descriptor')
      },
    },
  )
  for (const owner of [{}, proxy, Object.create(Object.getPrototypeOf(f.resources))])
    assert.throws(() => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcLevel(owner, f.npc, draft)))
  for (const actor of [proxy, foreign.npc, Object.create(f.npc), f.player])
    assert.throws(() => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcLevel(f.resources, actor, draft)))
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        draft.random(1, 100)
        Object.defineProperty(stats, 'level', {
          get() {
            calls++
            return 8
          },
          enumerable: true,
          configurable: true,
        })
        try {
          api.readAuthorityResourceSourceNpcLevel(f.resources, f.npc, draft)
        } finally {
          if (descriptor) Object.defineProperty(stats, 'level', descriptor)
          else Reflect.deleteProperty(stats, 'level')
        }
      }),
    /raw|DATA|descriptor|edge/i,
  )
  assert.equal(calls, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceNpcLevel(f.resources, f.npc, draft), 8),
  )
  retry.rollback()
  f.resources.clear()
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcLevel(f.resources, f.npc, draft)),
    /ended|source|resource/i,
  )
})
test('Source NPC Constitution rejects foreign and disposed roles before untrusted suppliers', async t => {
  const f = await fixture(t, 17208),
    foreign = await fixture(t, 17208)
  let calls = 0
  const proxy = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('untrusted Constitution')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('untrusted descriptor')
      },
    },
  )
  for (const owner of [{}, proxy, Object.create(Object.getPrototypeOf(f.resources))])
    assert.throws(() => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcConstitution(owner, f.npc, draft)))
  for (const actor of [proxy, foreign.npc, Object.create(f.npc), f.player])
    assert.throws(() =>
      f.prepare((draft: any) => api.readAuthorityResourceSourceNpcConstitution(f.resources, actor, draft)),
    )
  assert.equal(calls, 0)
  assert.throws(() => api.readAuthorityResourceSourceNpcConstitution(f.resources, f.npc, {}), /draft|transaction/i)
  f.resources.clear()
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcConstitution(f.resources, f.npc, draft)),
    /ended|source|resource/i,
  )
})
test('late Source Constitution drift poisons caught reads and rolls back earlier saved RNG', async t => {
  const f = await fixture(t, 17208),
    before = f.engine.snapshot(),
    registry = f.manager.prototypes,
    previous = Object.getOwnPropertyDescriptor(registry, 'get'),
    original = registry.get,
    stats = f.npc.critter.stats,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'constitution')
  let calls = 0,
    caught = false
  try {
    Object.defineProperty(registry, 'get', {
      value: function (this: Map<string, unknown>, key: string) {
        const value = Reflect.apply(original, this, [key])
        if (key === '17208' && ++calls === 3) stats.constitution = 9
        return value
      },
      configurable: true,
      writable: true,
    })
    assert.throws(
      () =>
        f.prepare((draft: any) => {
          draft.random(1, 100)
          try {
            api.readAuthorityResourceSourceNpcConstitution(f.resources, f.npc, draft)
          } catch {
            caught = true
          }
        }),
      /source|changed|descriptor/i,
    )
    assert.equal(caught, true)
    assert.equal(calls >= 3, true)
  } finally {
    if (previous) Object.defineProperty(registry, 'get', previous)
    else Reflect.deleteProperty(registry, 'get')
    if (descriptor) Object.defineProperty(stats, 'constitution', descriptor)
    else Reflect.deleteProperty(stats, 'constitution')
  }
  assert.deepEqual(f.engine.snapshot(), before)
  const retry = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceNpcConstitution(f.resources, f.npc, draft), 10),
  )
  retry.commit()
  retry.flushEffects()
})
test('Source Constitution refuses a replaced reached accessor before invoking its getter', async t => {
  const f = await fixture(t, 17208),
    stats = f.npc.critter.stats,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'constitution'),
    before = stats.constitution
  let calls = 0
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        Object.defineProperty(stats, 'constitution', {
          get() {
            calls++
            return before
          },
          enumerable: true,
          configurable: true,
        })
        try {
          api.readAuthorityResourceSourceNpcConstitution(f.resources, f.npc, draft)
        } finally {
          if (descriptor) Object.defineProperty(stats, 'constitution', descriptor)
          else Reflect.deleteProperty(stats, 'constitution')
        }
      }),
    /raw|DATA|descriptor|edge/i,
  )
  assert.equal(calls, 0)
  const retry = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceNpcConstitution(f.resources, f.npc, draft), 10),
  )
  retry.rollback()
})
test('Source NPC HealRate uses actual effective Constitution and ordered effects for all admitted families', async t => {
  for (const family of [17106, 17262, 17139, 17208] as const) {
    const f = await fixture(t, family),
      before = f.resources.snapshot()
    // The Elf's ordered Constitution effects are +1 then -2: effective CN 7,
    // so native trunc((CN + 1) / 3) gives 2. Other fixture families heal at 3.
    const tx = f.prepare((draft: any) =>
      assert.equal(api.readAuthorityResourceSourceNpcHealRate(f.resources, f.npc, draft), family === 17139 ? 2 : 3),
    )
    tx.commit()
    tx.flushEffects()
    assert.equal(tx.publicationErrors.length, 0)
    assert.deepEqual(f.resources.snapshot(), before)
  }
})
test('Source NPC HealRate rejects player foreign world and fake owner and ignores public method shadows', async t => {
  const f = await fixture(t, 17106),
    other = await fixture(t, 17106)
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcHealRate(f.resources, f.player, draft)),
    /Source NPC/i,
  )
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcHealRate(other.resources, f.npc, draft)),
    /Source NPC|draft/i,
  )
  assert.throws(
    () => f.prepare((draft: any) => api.readAuthorityResourceSourceNpcHealRate({}, f.npc, draft)),
    /private|class|member/i,
  )
  f.resources.readSourceNpcHealRate = () => 999
  const tx = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceNpcHealRate(f.resources, f.npc, draft), 3),
  )
  tx.rollback()
})
test('Source NPC HealRate refuses an injected Constitution getter before invocation and poisons caught reads', async t => {
  const f = await fixture(t, 17208),
    stats = f.npc.critter.stats,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'constitution'),
    value = stats.constitution,
    before = f.engine.snapshot()
  let calls = 0
  assert.throws(
    () =>
      f.prepare((draft: any) => {
        draft.random(1, 100)
        Object.defineProperty(stats, 'constitution', {
          get() {
            calls++
            return value
          },
          enumerable: true,
          configurable: true,
        })
        try {
          api.readAuthorityResourceSourceNpcHealRate(f.resources, f.npc, draft)
        } catch {
        } finally {
          if (descriptor) Object.defineProperty(stats, 'constitution', descriptor)
          else Reflect.deleteProperty(stats, 'constitution')
        }
      }),
    /raw|DATA|descriptor|edge/i,
  )
  assert.equal(calls, 0)
  assert.deepEqual(f.engine.snapshot(), before)
  const tx = f.prepare((draft: any) =>
    assert.equal(api.readAuthorityResourceSourceNpcHealRate(f.resources, f.npc, draft), 3),
  )
  tx.rollback()
})

// Critical rules consume the genuine PC field, not an unowned default/prototype fallback.
test('Source PC critical-hit chart retains its original value across draft rollback and genuine restore', async t => {
  const f = await fixture(t, 17208, 0, { pcCriticalHitChart: 4 }),
    read = (draft?: any) => api.readAuthorityResourceSourcePcCriticalHitChart(f.resources, f.player, draft),
    before = f.resources.snapshot()
  assert.equal(read(), 4)
  const tx = f.prepare(draft => assert.equal(read(draft), 4))
  tx.commit()
  tx.rollback()
  assert.deepEqual(f.resources.snapshot(), before)
  const fresh = await fixture(t, 17208, 0, { pcCriticalHitChart: 4 }),
    restore = fresh.resources.prepareRestore(before, 0)
  restore.preflightApply()
  restore.apply()
  assert.equal(api.readAuthorityResourceSourcePcCriticalHitChart(fresh.resources, fresh.player), 4)
})
test('Source PC critical-hit chart refuses missing intake fields and late equal additions', async t => {
  const f = await fixture(t, 17208)
  assert.throws(
    () => api.readAuthorityResourceSourcePcCriticalHitChart(f.resources, f.player),
    /chart projection unavailable/,
  )
  Object.defineProperty(f.player.critter, 'hitChart', {
    value: 0,
    writable: true,
    enumerable: true,
    configurable: true,
  })
  assert.throws(
    () => api.readAuthorityResourceSourcePcCriticalHitChart(f.resources, f.player),
    /chart projection unavailable/,
  )
})
test('Source PC critical-hit chart rejects foreign and retired allocations without invoking an accessor', async t => {
  const f = await fixture(t, 17208, 0, { pcCriticalHitChart: 4 }),
    other = await fixture(t, 17208, 0, { pcCriticalHitChart: 4 }),
    read = () => api.readAuthorityResourceSourcePcCriticalHitChart(f.resources, f.player)
  for (const [owner, actor] of [
    [{}, f.player],
    [f.resources, other.player],
    [f.resources, f.npc],
  ])
    assert.throws(() => api.readAuthorityResourceSourcePcCriticalHitChart(owner, actor))
  f.resources.readSourcePcCriticalHitChart = () => 99
  assert.equal(read(), 4, 'fixed defining method ignores caller shadow')
  const target = f.player.critter,
    descriptor = Object.getOwnPropertyDescriptor(target, 'hitChart')
  let calls = 0
  try {
    Object.defineProperty(target, 'hitChart', {
      get() {
        calls++
        return 4
      },
      configurable: true,
      enumerable: true,
    })
    assert.throws(read)
    assert.equal(calls, 0)
  } finally {
    if (descriptor) Object.defineProperty(target, 'hitChart', descriptor)
    else Reflect.deleteProperty(target, 'hitChart')
  }
  assert.equal(read(), 4)
  f.manager.removeEntity(f.player)
  assert.throws(read)
})

test('caught Source PC chart failure rolls back earlier saved RNG and recovers after exact descriptor restoration', async t => {
  const f = await fixture(t, 17208, 0, { pcCriticalHitChart: 4 }),
    before = f.engine.snapshot(),
    critter = f.player.critter,
    descriptor = Object.getOwnPropertyDescriptor(critter, 'hitChart')
  let caught = false
  assert.throws(() =>
    f.prepare(draft => {
      draft.random(1, 100)
      Object.defineProperty(critter, 'hitChart', { value: 5, writable: true, enumerable: true, configurable: true })
      try {
        api.readAuthorityResourceSourcePcCriticalHitChart(f.resources, f.player, draft)
      } catch {
        caught = true
      } finally {
        if (descriptor) Object.defineProperty(critter, 'hitChart', descriptor)
        else Reflect.deleteProperty(critter, 'hitChart')
      }
    }),
  )
  assert.equal(caught, true)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(api.readAuthorityResourceSourcePcCriticalHitChart(f.resources, f.player), 4)
})

test('Source PC Constitution reads current progression and independent original bounds without requiring resistance metadata', async t => {
  const f = await fixture(t, 17208, 0, { progression: true }),
    read = (query: string) => {
      let result: number | undefined
      const tx = f.prepare(draft => {
        result = api.readAuthorityResourceSourcePcConstitution(f.resources, f.player, query, draft)
      })
      tx.commit()
      tx.flushEffects()
      return result
    }
  assert.deepEqual(['current', 'maximum', 'minimum'].map(read), [8, 20, 1])
  const purchase = api.prepareOwnWrites(f.progression.purchaseWrites('constitution'))
  purchase.apply()
  try {
    assert.equal(f.player.critter.stats.constitution, 8)
    assert.deepEqual(['current', 'maximum', 'minimum'].map(read), [9, 20, 1])
  } finally {
    purchase.rollback()
  }
  assert.equal(read('current'), 8)
})
test('Source PC Constitution save uses current max min and saved RNG in original query order', async t => {
  const f = await fixture(t, 17208),
    events: string[] = [],
    before = f.engine.snapshot()
  let roll = 0,
    result = false
  const tx = f.prepare(draft => {
    const read = (query: string) => {
      events.push(query)
      return api.readAuthorityResourceSourcePcConstitution(f.resources, f.player, query, draft)
    }
    result = api.originalConstitutionSavingThrow(
      {
        guard: (body: () => unknown) => draft.guard(body),
        currentConstitution: () => read('current'),
        maximumConstitution: () => read('maximum'),
        minimumConstitution: () => read('minimum'),
        random: (minimum: number, maximum: number) => {
          events.push('rng')
          assert.deepEqual([minimum, maximum], [1, 20])
          roll = draft.random(minimum, maximum)
          return roll
        },
      },
      -5,
    )
  })
  assert.deepEqual(events, ['current', 'maximum', 'minimum', 'rng'])
  assert.equal(result, roll <= 3)
  tx.commit()
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), before)
})
test('Source PC Constitution rejects wrong allocation owner query and draft, and ignores public method shadows', async t => {
  const f = await fixture(t, 17208),
    other = await fixture(t, 17208)
  for (const [owner, actor, query] of [
    [{}, f.player, 'current'],
    [f.resources, other.player, 'current'],
    [f.resources, f.npc, 'current'],
    [f.resources, f.player, 'race'],
  ])
    assert.throws(() =>
      f.prepare(draft => {
        api.readAuthorityResourceSourcePcConstitution(owner, actor, query, draft)
      }),
    )
  assert.throws(() => api.readAuthorityResourceSourcePcConstitution(f.resources, f.player, 'current', {}))
  f.resources.readSourcePcConstitution = () => 99
  const tx = f.prepare(draft =>
    assert.equal(api.readAuthorityResourceSourcePcConstitution(f.resources, f.player, 'current', draft), 8),
  )
  tx.commit()
  tx.flushEffects()
})
test('Source PC Constitution refuses reached stat accessors before invoking them and rolls back caught RNG work', async t => {
  const f = await fixture(t, 17208),
    stats = f.player.critter.stats,
    before = f.engine.snapshot()
  for (const key of ['constitution', 'race', 'poisonLevel']) {
    const descriptor = Object.getOwnPropertyDescriptor(stats, key),
      value = stats[key]
    let calls = 0,
      caught = false
    assert.throws(() =>
      f.prepare(draft => {
        draft.random(1, 100)
        Object.defineProperty(stats, key, {
          get() {
            calls++
            return value
          },
          configurable: true,
          enumerable: true,
        })
        try {
          api.readAuthorityResourceSourcePcConstitution(f.resources, f.player, 'current', draft)
        } catch {
          caught = true
        } finally {
          if (descriptor) Object.defineProperty(stats, key, descriptor)
          else Reflect.deleteProperty(stats, key)
        }
      }),
    )
    assert.equal(caught, true)
    assert.equal(calls, 0)
    assert.deepEqual(f.engine.snapshot(), before)
  }
  const tx = f.prepare(draft =>
    assert.equal(api.readAuthorityResourceSourcePcConstitution(f.resources, f.player, 'current', draft), 8),
  )
  tx.commit()
  tx.flushEffects()
})
test('Source PC Constitution rejects a copied canonical progression state and foreign progression actor', async t => {
  const f = await fixture(t, 17208, 0, { progression: true }),
    other = await fixture(t, 17208),
    state = Object.getOwnPropertyDescriptor(f.progression, 'state')!,
    actor = Object.getOwnPropertyDescriptor(f.progression, 'actor')!
  const read = () =>
    f.prepare(draft => {
      assert.equal(api.readAuthorityResourceSourcePcConstitution(f.resources, f.player, 'maximum', draft), 20)
    })
  try {
    Object.defineProperty(f.progression, 'state', {
      ...state,
      value: { ...state.value, attributes: { ...state.value.attributes, constitution: 12 } },
    })
    assert.throws(read)
  } finally {
    Object.defineProperty(f.progression, 'state', state)
  }
  try {
    Object.defineProperty(f.progression, 'actor', { ...actor, value: other.player })
    assert.throws(read)
  } finally {
    Object.defineProperty(f.progression, 'actor', actor)
  }
  const tx = read()
  tx.commit()
  tx.flushEffects()
})
test('Source PC Constitution survives a genuine checkpoint rejoin and refuses disposed Resources', async t => {
  const f = await fixture(t, 17208),
    saved = f.resources.snapshot(),
    fresh = await fixture(t, 17208),
    restore = fresh.resources.prepareRestore(saved, 0)
  restore.preflightApply()
  restore.apply()
  const tx = fresh.prepare(draft =>
    assert.equal(api.readAuthorityResourceSourcePcConstitution(fresh.resources, fresh.player, 'current', draft), 8),
  )
  tx.commit()
  tx.flushEffects()
  fresh.resources.clear()
  let caught = false
  assert.throws(() =>
    fresh.prepare(draft => {
      try {
        api.readAuthorityResourceSourcePcConstitution(fresh.resources, fresh.player, 'current', draft)
      } catch (error) {
        caught = true
        throw error
      }
    }),
  )
  assert.equal(caught, true)
})

test('Source effect count reads original IDs, including empty effect64, independently of stat changes', async t => {
  const f = await fixture(t, 17208),
    before = f.resources.snapshot(),
    tx = f.prepare(draft => {
      assert.equal(api.readAuthorityResourceSourceEffectCount(f.resources, f.player, 64, draft), 1)
      assert.equal(api.readAuthorityResourceSourceEffectCount(f.resources, f.player, 50, draft), 0)
      assert.equal(api.readAuthorityResourceSourceEffectCount(f.resources, f.npc, 80, draft), 1)
      assert.equal(api.readAuthorityResourceSourceEffectCount(f.resources, f.npc, 69, draft), 1)
      assert.equal(api.readAuthorityResourceSourceEffectCount(f.resources, f.npc, 64, draft), 0)
    })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.resources.snapshot(), before)
})
test('Source effect count refuses foreign, copied, disposed and invalid roles and ignores method shadows', async t => {
  const f = await fixture(t, 17208),
    other = await fixture(t, 17208)
  let calls = 0
  const trap = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('foreign effect supplier')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('foreign effect descriptor')
      },
    },
  )
  assert.throws(() => api.readAuthorityResourceSourceEffectCount({}, trap, trap, trap), TypeError)
  assert.equal(calls, 0)
  for (const [actor, effect] of [
    [other.player, 64],
    [other.npc, 69],
    [{ ...f.player }, 64],
    [f.player, NaN],
    [f.player, 0x80000000],
  ])
    assert.throws(() =>
      f.prepare(draft => {
        api.readAuthorityResourceSourceEffectCount(f.resources, actor, effect, draft)
      }),
    )
  f.resources.readSourceEffectCount = () => 99
  const tx = f.prepare(draft =>
    assert.equal(api.readAuthorityResourceSourceEffectCount(f.resources, f.player, 64, draft), 1),
  )
  tx.commit()
  tx.flushEffects()
  f.resources.clear()
  assert.throws(
    () =>
      f.prepare(draft => {
        api.readAuthorityResourceSourceEffectCount(f.resources, f.player, 64, draft)
      }),
    /ended|source|resource/i,
  )
})
test('Source effect count rejects replaced DATA before invoking a getter and rolls back caught RNG work', async t => {
  const f = await fixture(t, 17208),
    before = f.engine.snapshot(),
    descriptor = Object.getOwnPropertyDescriptor(f.player, 'critter')
  let calls = 0,
    caught = false
  assert.throws(
    () =>
      f.prepare(draft => {
        draft.random(1, 100)
        Object.defineProperty(f.player, 'critter', {
          configurable: true,
          get() {
            calls++
            throw Error('injected effect-count getter')
          },
        })
        try {
          api.readAuthorityResourceSourceEffectCount(f.resources, f.player, 50, draft)
        } catch {
          caught = true
        } finally {
          if (descriptor) Object.defineProperty(f.player, 'critter', descriptor)
          else Reflect.deleteProperty(f.player, 'critter')
        }
      }),
    /descriptor|DATA|changed|source/i,
  )
  assert.equal(calls, 0)
  assert.equal(caught, true)
  assert.deepEqual(f.engine.snapshot(), before)
  const tx = f.prepare(draft =>
    assert.equal(api.readAuthorityResourceSourceEffectCount(f.resources, f.player, 64, draft), 1),
  )
  tx.rollback()
})
test('Source effect count survives a genuine Resource checkpoint rejoin', async t => {
  const f = await fixture(t, 17208),
    saved = f.resources.snapshot(),
    fresh = await fixture(t, 17208),
    restore = fresh.resources.prepareRestore(saved, 0)
  restore.preflightApply()
  restore.apply()
  const tx = fresh.prepare(draft => {
    assert.equal(api.readAuthorityResourceSourceEffectCount(fresh.resources, fresh.player, 64, draft), 1)
    assert.equal(api.readAuthorityResourceSourceEffectCount(fresh.resources, fresh.player, 50, draft), 0)
  })
  tx.commit()
  tx.flushEffects()
})

// Independently authored82/71 rows exercise the follower resource profile.
test('Source Sogg82/71 resources retain NoFlee and tolerate only the three social C2 markers', async t => {
  const f = await fixture(t, 17256),
    read = () => api.readAuthorityResourceActor(f.resources, f.npc)
  assert.equal(read().profile, 'original-npc82-71')
  assert.equal(read().hitPoints, 46)
  assert.equal(read().maxFatigue, 32)
  const before = f.resources.snapshot()
  for (const flag of ['CheckReactionBad', 'CheckAlignGood', 'CheckAlignBad']) {
    f.npc.critter.flags.add(flag)
    assert.equal(read().hitPoints, 46)
  }
  assert.deepEqual(f.resources.snapshot(), before)
  for (const flag of ['CombatModeActive', 'Stunned', 'Paralyzed', 'Sleeping', 'Surrendered']) {
    f.npc.critter.flags.add(flag)
    assert.throws(read, /resource allocation, source input/)
    f.npc.critter.flags.remove(flag)
  }
  f.npc.critter.flags.remove('NoFlee')
  assert.throws(read, /resource allocation, source input/)
  f.npc.critter.flags.add('NoFlee')
  assert.equal(read().hitPoints, 46)
  for (const flag of ['CheckReactionBad', 'CheckAlignGood', 'CheckAlignBad']) f.npc.critter.flags.remove(flag)
  assert.equal(
    api.captureOriginalResourceSources({ map: f.map, player: f.player, catalog: f.source, actorIds: [NPC_PATH] })[0]
      .sourceNpcDamageBonus,
    undefined,
  )
})

for (const family of [17106, 17262, 17139, 17208, 17190, 17092, 17256] as const)
  test('Source dialogue state authenticates current words and canonical life for ' + family, async t => {
    const f = await fixture(t, family, 3),
      before = f.resources.snapshot(),
      state = api.readOriginalSourceActorState(f.resources, f.npc),
      words = api.readAuthorityResourcePhysicalActorWords(f.resources, f.npc)
    assert.deepEqual(words, { critterFlags: family === 17256 ? 0x08000000 : 0, critterFlags2: 0, spellFlags: 0 })
    assert.equal(state.type, 16)
    assert.equal(state.hitPointDamage, 3)
    assert.equal(state.sleeping, false)
    assert.equal(state.dead, false)
    assert.deepEqual(state.location, { low: f.npc.base.location.y, high: f.npc.base.location.x })
    assert.equal(state.critterFlags, words.critterFlags)
    assert.deepEqual(state.resources, api.readAuthorityResourceActor(f.resources, f.npc))
    assert.ok(Object.isFrozen(state))
    assert.ok(Object.isFrozen(words))
    assert.deepEqual(f.resources.snapshot(), before)
    if (family !== 17190)
      assert.throws(
        () => api.readOriginalSpellActorState(f.resources, f.npc),
        /selected genuine source resource profile/,
        'read permission does not widen spell execution admission',
      )
    const pc = api.readOriginalSourceActorState(f.resources, f.player)
    assert.equal(pc.type, 15)
    assert.equal(pc.resources.profile, 'original-pc64')
    assert.equal(pc.critterFlags, 0)
  })
test('Source dialogue state keeps Sogg NoFlee separate from all current Social C2 marker combinations', async t => {
  const f = await fixture(t, 17256),
    before = f.resources.snapshot(),
    flags = ['CheckReactionBad', 'CheckAlignGood', 'CheckAlignBad']
  for (let bits = 0; bits < 8; bits++) {
    flags.forEach((name, index) =>
      bits & (1 << index) ? f.npc.critter.flags.add(name) : f.npc.critter.flags.remove(name),
    )
    const state = api.readOriginalSourceActorState(f.resources, f.npc)
    assert.equal(state.critterFlags, 0x08000000)
    assert.equal(state.critterFlags2, bits << 24)
    assert.equal(state.spellFlags, 0)
  }
  assert.deepEqual(f.resources.snapshot(), before)
})
test('Source physical word input rejects foreign owners allocations and drafts before observing them', async t => {
  const f = await fixture(t, 17256)
  let reads = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign getter')
      },
      getPrototypeOf() {
        reads++
        throw Error('foreign prototype')
      },
    },
  )
  assert.throws(() => api.readAuthorityResourcePhysicalActorWords(foreign, foreign), /genuine resource owner/)
  assert.throws(
    () => api.readAuthorityResourcePhysicalActorWords(f.resources, foreign),
    /admitted Source resource allocation/,
  )
  assert.throws(() => api.readAuthorityResourcePhysicalActorWords(f.resources, f.npc, foreign))
  assert.equal(reads, 0)
  Object.defineProperty(f.resources, 'readPhysicalActorWords', {
    configurable: true,
    get() {
      reads++
      throw Error('shadowed dispatcher')
    },
  })
  assert.equal(api.readAuthorityResourcePhysicalActorWords(f.resources, f.npc).critterFlags, 0x08000000)
  assert.equal(reads, 0)
})
test('Source physical words refuse an injected FlagSet getter before invocation and poison caught draft work', async t => {
  const f = await fixture(t, 17256),
    flags = f.npc.critter.flags,
    descriptor = Object.getOwnPropertyDescriptor(flags, '_set'),
    before = f.resources.snapshot(),
    script = f.engine.snapshot()
  assert.ok(descriptor)
  let reads = 0
  try {
    Object.defineProperty(flags, '_set', {
      configurable: true,
      get() {
        reads++
        throw Error('injected FlagSet')
      },
    })
    assert.throws(() => api.readAuthorityResourcePhysicalActorWords(f.resources, f.npc), /DATA/)
    assert.equal(reads, 0)
  } finally {
    Object.defineProperty(flags, '_set', descriptor)
  }
  assert.throws(() =>
    f.prepare((draft: any) => {
      draft.random(1, 100)
      f.npc.critter.flags.add('Sleeping')
      try {
        assert.throws(() => api.readAuthorityResourcePhysicalActorWords(f.resources, f.npc, draft))
      } finally {
        f.npc.critter.flags.remove('Sleeping')
      }
    }),
  )
  assert.deepEqual(f.resources.snapshot(), before)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.equal(api.readAuthorityResourcePhysicalActorWords(f.resources, f.npc).critterFlags, 0x08000000)
})
test('Source dialogue state refuses replaced object flag and location getters before observing them', async t => {
  const f = await fixture(t, 17256),
    state = api.readOriginalSourceActorState(f.resources, f.npc)
  for (const [owner, key] of [
    [f.npc.base, 'flags'],
    [f.npc.base.location, 'x'],
  ] as const) {
    const before = Object.getOwnPropertyDescriptor(owner, key)
    assert.ok(before)
    let reads = 0
    try {
      Object.defineProperty(owner, key, {
        configurable: true,
        get() {
          reads++
          throw Error('injected Source state')
        },
      })
      assert.throws(() => api.readOriginalSourceActorState(f.resources, f.npc), /DATA/)
      assert.equal(reads, 0)
    } finally {
      Object.defineProperty(owner, key, before)
    }
  }
  assert.deepEqual(api.readOriginalSourceActorState(f.resources, f.npc), state)
  f.npc.scriptOff = true
  assert.equal(api.readOriginalSourceActorState(f.resources, f.npc).objectFlags, state.objectFlags | 2)
  f.npc.scriptOff = false
  assert.equal(api.readOriginalSourceActorState(f.resources, f.npc).objectFlags, state.objectFlags & ~2)
})
test('Source dialogue state cannot survive pooled allocation reuse or a disposed Resource owner', async t => {
  const f = await fixture(t, 17256),
    other = await fixture(t, 17256)
  assert.throws(() => api.readOriginalSourceActorState(f.resources, other.npc), /allocation/)
  const previous = f.npc,
    id = previous.id
  f.manager.removeEntity(previous)
  const next = await f.manager.newEntity(id, { Base: { prototype: 17256 } })
  next.sourcePath = NPC_PATH
  next.map = f.map
  assert.equal(next === previous, true, 'real Entity pool reuse')
  assert.throws(() => api.readOriginalSourceActorState(f.resources, next), /allocation|superseded/)
  other.resources.clear()
  assert.throws(() => api.readOriginalSourceActorState(other.resources, other.npc), /resource owner/)
})

test('Sogg planning life retains NoFlee and current Social flag seeds without granting a flag writer', async t => {
  const f = await fixture(t, 17256),
    flags = f.npc.critter.flags,
    before = f.resources.snapshot()
  assert.equal(flags.has('NoFlee'), true)
  for (const social of [false, true]) {
    if (social) for (const name of ['CheckReactionBad', 'CheckAlignGood', 'CheckAlignBad']) flags.add(name)
    let capture: any, draft: any
    const tx = f.prepare((d: any) => {
      draft = d
      capture = api.captureAuthorityResourcePlanningLife(f.resources, d, [f.player, f.npc])
    })
    assert.deepEqual(
      capture.rows.map((row: any) => row.status),
      ['available', 'available'],
    )
    assert.equal(api.assertAuthorityResourcePlanningLife(capture.proof, f.resources, draft).phase, 'prepared')
    const held = flags._set
    flags._set = new Set(held)
    try {
      api.assertAuthorityResourcePlanningLife(capture.proof, f.resources, draft)
    } finally {
      flags._set = held
    }
    flags._set.add('CheckAlignGood')
    if (!social)
      assert.throws(
        () => api.assertAuthorityResourcePlanningLife(capture.proof, f.resources, draft),
        /semantic flag|raw native flag|changed/i,
      )
    if (!social) flags._set.delete('CheckAlignGood')
    flags._set.add('UnknownOwnedTestFlag')
    try {
      assert.throws(
        () => api.assertAuthorityResourcePlanningLife(capture.proof, f.resources, draft),
        /raw native flag/i,
      )
    } finally {
      flags._set.delete('UnknownOwnedTestFlag')
    }
    api.assertAuthorityResourcePlanningLife(capture.proof, f.resources, draft)
    tx.commit()
    tx.rollback()
    assert.equal(api.reviewAuthorityResourcePlanningLife(capture.proof, f.resources, draft).phase, 'undone')
    api.discardAuthorityResourcePlanningLife(capture.proof, f.resources)
    assert.deepEqual(f.resources.snapshot(), before)
  }
})
