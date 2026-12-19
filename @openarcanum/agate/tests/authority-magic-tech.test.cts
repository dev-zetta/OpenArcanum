// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
import type { CreationBuild } from '../dist-types/shared/character/CharacterCreation'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const creationSource = require('../../../examples/creation-workshop/generate.cts') as {
  APPEARANCES: readonly {
    race: number
    gender: 0 | 1
    body: string
    artGender: 'Male' | 'Female'
    artIdentityVersion: 1
  }[]
  PORTRAITS: readonly { id: string; label: string; race: number; gender: 0 | 1; path: string }[]
}
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as MagicTech} from './server/authority/AuthorityMagicTech';
    export {default as Progression} from './server/authority/CharacterProgression'; export {default as Manager} from './shared/entity/Manager';
    export {default as Engine} from './shared/scripting/ScriptEngine'; export {parseMagicTechRules} from './shared/character/MagicTechRules';
    export {parseCharacterSkillsRules} from './shared/character/CharacterSkills'; export {prepareOwnWrites} from './server/authority/InventoryOwnership';
    export {parseCreationRules, creationMagicTechPoints, emptyAllocation} from './shared/character/CharacterCreation';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-magic-tech.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const npcId = 'Owned/Npc/partner.json'
async function fixture(sector = 0, creation = false) {
  const documents: any = {
    900001: {
      Base: { type: 'Pc', prototype: 900001, location: [3, 5], offset: [0, 0], flags: ['Dynamic'] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, progressionSupported: true, flags: [] },
    },
    900002: {
      Base: { type: 'Npc', prototype: 900002, location: [4, 5], offset: [0, 0], flags: ['Dynamic'] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, flags: [] },
      Npc: { flags: [] },
    },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const map: any = { id: 'Owned', width: 2, height: 2, entityManager: manager, world: { events } }
  const player = await manager.newEntity('0', { Base: { prototype: 900001 } }),
    npc = await manager.newEntity('npc', { Base: { prototype: 900002 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = npcId
  player.map = map
  npc.map = map
  const skills = api.parseCharacterSkillsRules({
    format: 'openarcanum-character-skills',
    version: 1,
    profile: 'original-skill-points-v1',
    actorId: '16086.json',
    baseline: { points: Array(16).fill(0), technologyPoints: 0 },
  })
  // Use the actual owned creation catalog, without generating a world or its
  // artwork. Racial raw22/23 effects come from the canonical creation service.
  const creationRules = creation
    ? api.parseCreationRules({
        format: 'openarcanum-character-creation',
        version: 1,
        actorId: '16086.json',
        portraits: creationSource.PORTRAITS.map(row => ({ ...row })),
        appearances: creationSource.APPEARANCES.map(row => ({ ...row })),
      })
    : null
  const progression = new api.Progression(
    player,
    {
      version: 2,
      actorId: '16086.json',
      profile: 'neutral-human',
      baseline: {
        experiencePoints: 0,
        level: 1,
        unspentPoints: 5,
        attributes: {
          strength: 8,
          dexterity: 8,
          constitution: 8,
          beauty: 8,
          intelligence: 8,
          perception: 8,
          willpower: 8,
          charisma: 8,
        },
      },
    },
    creationRules,
    skills,
  )
  progression.bindQuests(new Map())
  const rules = api.parseMagicTechRules({
    format: 'openarcanum-magic-tech',
    version: 1,
    profile: 'original-aptitude-no-spells-v1',
    player: { id: '0', sourcePath: '16086.json', magicPoints: 0 },
    npcs: [{ id: npcId, effectiveMagicPoints: 3, effectiveTechnologyPoints: 1 }],
    sectors: [{ mapId: 'Owned', x: 0, y: 0, adjustment: sector }],
  })
  let magic: any,
    complexity = 50,
    validItem = true,
    complexityReads = 0
  const engine = new api.Engine({
    host: {
      getObject(id: string) {
        const entity = id === '0' ? player : id === npcId ? npc : null
        return entity
          ? { id, type: entity.base.type, mapId: 'Owned', location: [entity.base.location.x, entity.base.location.y] }
          : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      finalizeDraft(draft: ScriptTransactionDraft) {
        progression.finalizeDraft(draft)
        magic.finalizeDraft(draft)
      },
    },
    resolver: { contentIdentity: 'owned-magic-world', resolve() {} },
  })
  magic = new api.MagicTech({
    map,
    player,
    progression,
    rules,
    assertDraft: (draft: ScriptTransactionDraft) => engine.assertDraft(draft),
    itemComplexity(id: string) {
      complexityReads++
      return id === 'potion'
        ? {
            value: complexity,
            validate() {
              assert.equal(validItem, true, 'item source retired')
            },
          }
        : null
    },
  })
  const f: any = {
    map,
    manager,
    player,
    npc,
    progression,
    engine,
    magic,
    rules,
    prepare: (action: (draft: ScriptTransactionDraft) => void) => engine.prepareDraft(action),
    buy(skillId = 'firearms') {
      const write = api.prepareOwnWrites(progression.skillPurchaseWrites(skillId))
      write.apply()
      return write
    },
    create(race: number, gender: 0 | 1) {
      const build: CreationBuild = {
        name: 'Owned aptitude character',
        race,
        gender,
        portraitId: `Owned-${race}-${gender}`,
        backgroundId: 0,
        allocation: api.emptyAllocation(),
      }
      const write = api.prepareOwnWrites(progression.creationWrites(build))
      write.apply()
      progression.validateCurrent()
      return write
    },
    restore(state: unknown) {
      const write = api.prepareOwnWrites(progression.checkpointWrites(state, []))
      write.apply()
      progression.validateCurrent()
      return write
    },
    setComplexity(value: number) {
      complexity = value
    },
    retireItem() {
      validItem = false
    },
    get complexityReads() {
      return complexityReads
    },
    close() {
      engine.dispose()
      magic.clear()
      progression.clear()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      for (const key of Reflect.ownKeys(f)) Reflect.deleteProperty(f, key)
    },
  }
  return f
}

test('world service reads current canonical skill purchases and explicit sector/NPC points', async t => {
  const f = await fixture(2)
  t.after(() => f.close())
  let tx = f.prepare((draft: ScriptTransactionDraft) => {
    assert.equal(f.magic.readStat('0', 16, draft), 2)
    assert.equal(f.magic.readStat(npcId, 16, draft), 11)
    assert.equal(f.magic.effectiveness('potion', '0', draft), 52)
    assert.equal(f.magic.readStat('0', 24, draft), null)
  })
  tx.commit()
  tx.flushEffects()
  f.buy()
  tx = f.prepare((draft: ScriptTransactionDraft) => {
    assert.equal(f.magic.readStat('0', 16, draft), -3)
    assert.equal(f.magic.effectiveness('potion', '0', draft), 46)
  })
  tx.commit()
  tx.flushEffects()
})

test('zero complexity bypasses target lookup while unknown actors and sectors never become neutral', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.setComplexity(0)
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    assert.equal(f.magic.effectiveness('potion', null, draft), 100)
  })
  tx.commit()
  tx.flushEffects()
  f.setComplexity(50)
  assert.throws(
    () => f.prepare((draft: ScriptTransactionDraft) => f.magic.effectiveness('potion', 'unknown', draft)),
    /no declared/,
  )
  f.npc.base.location.x = 65
  assert.throws(
    () => f.prepare((draft: ScriptTransactionDraft) => f.magic.readStat(npcId, 16, draft)),
    /sector aptitude/,
  )
})

test('foreign, copied and expired drafts reject before item source callbacks', async t => {
  const f = await fixture(),
    other = await fixture()
  t.after(() => f.close())
  t.after(() => other.close())
  let retained!: ScriptTransactionDraft,
    touched = 0
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    retained = draft
    const fake = { ...draft }
    Object.defineProperty(fake, 'guard', {
      get() {
        touched++
        throw Error('forged guard')
      },
    })
    assert.throws(() => f.magic.effectiveness('potion', '0', fake), /active draft/)
  })
  tx.rollback()
  assert.throws(() => f.magic.effectiveness('potion', '0', retained), /active draft/)
  other
    .prepare((draft: ScriptTransactionDraft) => {
      assert.throws(() => f.magic.effectiveness('potion', '0', draft), /active draft/)
    })
    .rollback()
  assert.equal(touched, 0)
  assert.equal(f.complexityReads, 0)
})

test('allocation and item proof changes reject commit; cleanup does not retain or restore world poses', async t => {
  const f = await fixture()
  t.after(() => f.close())
  let tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.magic.effectiveness('potion', npcId, draft)
  })
  f.npc.base.location.x++
  assert.throws(() => tx.commit(), /pose changed/)
  assert.equal(f.npc.base.location.x, 5)
  tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.magic.effectiveness('potion', '0', draft)
  })
  f.retireItem()
  assert.throws(() => tx.commit(), /item source retired/)
  assert.equal(Reflect.get(f.magic, 'pending').size, 0)
})

test('worlds are isolated, and late transaction failure rolls back script state without cross-world contamination', async t => {
  const f = await fixture(),
    other = await fixture(17)
  t.after(() => f.close())
  t.after(() => other.close())
  const before = f.engine.snapshot(),
    tx = f.prepare((draft: ScriptTransactionDraft) => {
      assert.equal(f.magic.readStat('0', 16, draft), 0)
      draft.random(1, 100)
      draft.enlist({
        apply() {
          throw Error('late transaction failure')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /late transaction failure/)
  assert.deepEqual(f.engine.snapshot(), before)
  other
    .prepare((draft: ScriptTransactionDraft) => {
      assert.equal(other.magic.readStat('0', 16, draft), 17)
    })
    .commit()
  assert.equal(Reflect.get(f.magic, 'pending').size, 0)
})

function readAptitude(f: any, id = '0'): number {
  let value: number | null = null
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    value = f.magic.readStat(id, 16, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(typeof value, 'number')
  return value!
}

test('all twelve genuine creation choices combine racial points with ordered basic and technical purchases', async t => {
  assert.equal(creationSource.APPEARANCES.length, 12)
  const choices = new Set<string>()
  for (const { race, gender } of creationSource.APPEARANCES)
    await t.test(`${race}/${gender}`, async sub => {
      choices.add(`${race}/${gender}`)
      const f = await fixture(3, true)
      sub.after(() => f.close())
      const actor = f.player,
        lease = f.manager.captureEntityAllocation(actor)
      assert.equal(f.progression.creationRequired, true)
      f.create(race, gender)
      const racial = api.creationMagicTechPoints(race, gender),
        source = f.progression.checkpointState()
      assert.equal(f.player === actor && lease.isCurrent(), true, 'creation retains the genuine actor allocation')
      assert.equal(f.progression.creationRequired, false)
      assert.deepEqual(
        [source.creation.race, source.creation.gender, source.skills.technologyPoints],
        [race, gender, 0],
      )
      assert.equal(readAptitude(f), f.progression.traits().magicTechAptitude + 3)
      assert.equal(readAptitude(f, npcId), 12, 'declared NPC points do not inherit the player race')
      let technical = 0
      const purchases = ['firearms', 'dodge', 'pick-locks', 'disarm-traps']
      for (const skillId of purchases) {
        f.buy(skillId)
        if (skillId !== 'dodge') technical++
        const current = f.progression.checkpointState()
        assert.equal(current.skills.technologyPoints, technical, 'racial effects are not purchased raw technology')
        // This deliberately combines the source-proven raw22/23 effects BEFORE
        // signed division; adding a rounded racial aptitude would fail for elves.
        const expected =
          (Math.trunc((50 * racial.magicPoints - 55 * (racial.technologyPoints + technical)) / 10) || 0) + 3
        assert.equal(readAptitude(f), expected)
      }
      const saved = f.progression.checkpointState()
      assert.equal(saved.unspentPoints, 1)
      assert.deepEqual(
        saved.history,
        purchases.map(skillId => ({ kind: 'skill', skillId })),
      )
      assert.deepEqual(saved.skills.points, [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1])
      assert.equal(Reflect.get(f.player.critter, 'stats'), undefined)
      assert.equal(f.player.spell, undefined)
      assert.equal(Reflect.get(f.magic, 'pending').size, 0)
    })
  assert.equal(choices.size, 12)
})

test('created elf item power and canonical racial skill state survive same-host and fresh checkpoint restore', async t => {
  const f = await fixture(0, true),
    fresh = await fixture(0, true)
  t.after(() => f.close())
  t.after(() => fresh.close())
  const pendingCreation = f.progression.checkpointState()
  f.create(2, 0)
  f.buy('firearms')
  const saved = f.progression.checkpointState()
  assert.equal(saved.skills.technologyPoints, 1)
  assert.equal(readAptitude(f), 9, 'three racial magic points and one raw technology point round together')
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    assert.equal(f.magic.effectiveness('potion', '0', draft), 58)
  })
  tx.commit()
  tx.flushEffects()
  f.restore(pendingCreation)
  assert.equal(f.progression.creationRequired, true)
  f.restore(saved)
  fresh.restore(saved)
  for (const world of [f, fresh]) {
    assert.equal(world.progression.creationRequired, false)
    assert.equal(readAptitude(world), 9)
    assert.deepEqual(world.progression.checkpointState(), saved)
  }
  assert.equal(f.progression.state.skills === fresh.progression.state.skills, false)
  const forged = structuredClone(saved)
  forged.skills.technologyPoints = 0
  assert.throws(() => fresh.restore(forged), /progression could not be safely verified/)
  assert.equal(readAptitude(fresh), 9)
  assert.deepEqual(fresh.progression.checkpointState(), saved)
})

test('a later genuine skill purchase invalidates a prepared racial read without undoing the new purchase', async t => {
  const f = await fixture(0, true)
  t.after(() => f.close())
  f.create(2, 1)
  const scriptBefore = f.engine.snapshot(),
    tx = f.prepare((draft: ScriptTransactionDraft) => {
      assert.equal(f.magic.readStat('0', 16, draft), 15)
      draft.random(1, 100)
    })
  f.buy('firearms')
  const purchased = f.progression.checkpointState()
  assert.throws(() => tx.commit(), /canonical aptitude input changed/)
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
  assert.deepEqual(f.progression.checkpointState(), purchased)
  assert.equal(purchased.skills.technologyPoints, 1)
  assert.equal(readAptitude(f), 9)
  assert.equal(Reflect.get(f.magic, 'pending').size, 0)
})

test('undo of an applied read releases its old racial guard without rewinding a newer canonical build', async t => {
  const f = await fixture(0, true)
  t.after(() => f.close())
  f.create(1, 1)
  const scriptBefore = f.engine.snapshot(),
    tx = f.prepare((draft: ScriptTransactionDraft) => {
      assert.equal(f.magic.readStat('0', 16, draft), -16)
      draft.random(1, 100)
    })
  tx.commit()
  f.buy('firearms')
  const purchased = f.progression.checkpointState()
  tx.rollback()
  assert.deepEqual(f.engine.snapshot(), scriptBefore)
  assert.deepEqual(f.progression.checkpointState(), purchased)
  assert.equal(readAptitude(f), -22)
  assert.equal(Reflect.get(f.magic, 'pending').size, 0)
})

test('different created worlds isolate racial inputs, skill purchases and item-read authority', async t => {
  const elf = await fixture(0, true),
    dwarf = await fixture(7, true)
  t.after(() => elf.close())
  t.after(() => dwarf.close())
  elf.create(2, 1)
  dwarf.create(1, 1)
  const dwarfBefore = dwarf.progression.checkpointState()
  elf.buy('firearms')
  assert.equal(readAptitude(elf), 9)
  assert.equal(readAptitude(dwarf), -9)
  assert.deepEqual(dwarf.progression.checkpointState(), dwarfBefore)
  const beforeReads = dwarf.complexityReads
  const tx = elf.prepare((draft: ScriptTransactionDraft) => {
    assert.throws(() => dwarf.magic.effectiveness('potion', '0', draft), /active draft/)
    assert.equal(elf.magic.readStat('0', 16, draft), 9)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(dwarf.complexityReads, beforeReads)
  dwarf.buy('dodge')
  assert.equal(readAptitude(dwarf), -9, 'a basic rank does not create a raw technology point')
  assert.equal(readAptitude(elf), 9)
  assert.equal(elf.progression.state.skills.technologyPoints, 1)
  assert.equal(dwarf.progression.state.skills.technologyPoints, 0)
})

test('a changed canonical prototype rejects a prepared created-actor read and cannot survive cleanup', async t => {
  const f = await fixture(0, true),
    other = await fixture(0, true)
  t.after(() => f.close())
  t.after(() => other.close())
  f.create(3, 0)
  other.create(0, 1)
  const before = f.engine.snapshot(),
    original = f.manager.prototypes.get('900001'),
    tx = f.prepare((draft: ScriptTransactionDraft) => {
      assert.equal(f.magic.readStat('0', 16, draft), 5)
      draft.random(1, 100)
    })
  f.manager.prototypes.set('900001', other.manager.prototypes.get('900001'))
  try {
    assert.throws(() => tx.commit(), /actor allocation, component or effects changed/)
  } finally {
    f.manager.prototypes.set('900001', original)
  }
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(Reflect.get(f.magic, 'pending').size, 0)
  assert.equal(readAptitude(f), 5)
  assert.equal(readAptitude(other), 0)
})
