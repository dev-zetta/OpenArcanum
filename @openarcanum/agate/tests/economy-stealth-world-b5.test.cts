// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const serverSrc = path.join(root, '@openarcanum/agate/src/server')

let tradeMod: typeof import('../dist-types/server/trade/MerchantServicesAndGambling')
let stealthMod: typeof import('../dist-types/server/stealth/StealthThievingAndTraps')
let worldMod: typeof import('../dist-types/server/world/WorldTimeAndOverlandTravel')

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export * as tradeMod from './trade/MerchantServicesAndGambling.ts';
        export * as stealthMod from './stealth/StealthThievingAndTraps.ts';
        export * as worldMod from './world/WorldTimeAndOverlandTravel.ts';
      `,
      resolveDir: serverSrc,
      sourcefile: 'economy-stealth-world-b5-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(path.join(__dirname, 'economy-stealth-world-b5-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'economy-stealth-world-b5-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  tradeMod = compiled.exports.tradeMod
  stealthMod = compiled.exports.stealthMod
  worldMod = compiled.exports.worldMod
})

test('Merchant barter enforces category rules, Haggle/Master pricing, atomic stock and Gambling for unique items', () => {
  const merchant = {
    merchantId: 'npc:ristezze',
    name: 'Ristezze',
    acceptedCategories: ['junk', 'supply'] as const,
    openHour: 8,
    closeHour: 20,
    gold: 500,
    lastRestockDay: 1,
    stock: new Map([
      [
        'item:camera',
        {
          itemId: 'item:camera',
          name: 'Bessie Camera',
          category: 'junk' as const,
          basePriceGold: 100,
          unique: true,
          quantity: 1,
        },
      ],
    ]),
  }

  // Non-Expert cannot sell weapon to junk dealer; Master Haggle gets full base price.
  assert.throws(
    () =>
      tradeMod.sellToMerchant({
        merchant,
        item: { itemId: 'w1', name: 'Sword', category: 'weapon', basePriceGold: 80, unique: false },
        haggleSkillRank: 8,
        haggleTrainingTier: 1,
        reaction: 50,
      }),
    { code: 'FORBIDDEN_GOODS' },
  )
  const sold = tradeMod.sellToMerchant({
    merchant,
    item: { itemId: 'w1', name: 'Sword', category: 'weapon', basePriceGold: 80, unique: false },
    haggleSkillRank: 20,
    haggleTrainingTier: 3,
    reaction: 50,
  })
  assert.equal(sold.payoutGold, 80)

  // Gambling for unique item requires Master Gambling and awards the exact unique item once.
  assert.throws(
    () =>
      tradeMod.resolveGamblingWager({
        merchant,
        wagerGold: 50,
        playerGold: 200,
        gamblingSkillRank: 12,
        gamblingTrainingTier: 2,
        targetItemId: 'item:camera',
        roll0to99: 1,
      }),
    { code: 'TRAINING_REQUIRED' },
  )
  const won = tradeMod.resolveGamblingWager({
    merchant,
    wagerGold: 50,
    playerGold: 200,
    gamblingSkillRank: 20,
    gamblingTrainingTier: 3,
    targetItemId: 'item:camera',
    roll0to99: 1,
  })
  assert.equal(won.won, true)
  assert.equal(won.wonItemId, 'item:camera')
  assert.equal(merchant.stock.has('item:camera'), false)
})

test('Stealth, Lockpicking, Pickpocketing, Backstab and hidden Traps preserve anti-leak privacy', () => {
  // Lockpicking jams on bad roll without Expert; Unlocking Cantrip bypasses jammed lock.
  const lock = { targetId: 'door-1', difficulty: 60, keyId: 7001, locked: true, jammed: false }
  const jammed = stealthMod.attemptLockpick({
    lock,
    hasLockpicks: true,
    pickLocksSkillRank: 2,
    pickLocksTrainingTier: 0,
    roll0to99: 95,
  })
  assert.equal(jammed.jammedNow, true)
  assert.throws(
    () =>
      stealthMod.attemptLockpick({
        lock,
        hasLockpicks: true,
        pickLocksSkillRank: 2,
        pickLocksTrainingTier: 0,
        roll0to99: 1,
      }),
    { code: 'LOCK_JAMMED' },
  )
  const magicked = stealthMod.attemptLockpick({
    lock,
    hasLockpicks: false,
    pickLocksSkillRank: 0,
    pickLocksTrainingTier: 0,
    viaUnlockingCantrip: true,
    roll0to99: 99,
  })
  assert.equal(magicked.unlocked, true)

  // Unstealthed follower exposes prowling player.
  assert.equal(
    stealthMod.evaluateProwlingDetection({
      prowlingSkillRank: 20,
      prowlingTrainingTier: 3,
      lightLevel: 0,
      armorNoisePenalty: 0,
      moving: false,
      observerPerception: 5,
      unstealthedFollowerNearby: true,
      roll0to99: 0,
    }).exposedByFollower,
    true,
  )

  // Backstab allows sword at Expert tier.
  assert.equal(
    stealthMod.evaluateBackstab({
      attackerHiddenOrFlanking: true,
      weaponClass: 'sword',
      backstabSkillRank: 12,
      backstabTrainingTier: 1,
    }).eligible,
    false,
  )
  assert.equal(
    stealthMod.evaluateBackstab({
      attackerHiddenOrFlanking: true,
      weaponClass: 'sword',
      backstabSkillRank: 12,
      backstabTrainingTier: 2,
    }).eligible,
    true,
  )

  // Hidden traps never leak to unaware actors; magickal traps refuse ordinary disarm.
  const traps = new stealthMod.default()
  traps.registerTrap({
    trapId: 'trap-mag-1',
    mapId: 'Temple',
    location: [10, 10],
    kind: 'magickal',
    difficulty: 30,
    damage: 25,
  })
  assert.equal(traps.visibleTrapsForActor('0', 'Temple').length, 0)
  assert.equal(traps.attemptSpotTrap('0', 'trap-mag-1', 16, 1, 1), false) // needs Expert Spot Traps
  assert.equal(traps.attemptSpotTrap('0', 'trap-mag-1', 16, 2, 1), true)
  assert.equal(traps.visibleTrapsForActor('0', 'Temple').length, 1)
  assert.equal(traps.visibleTrapsForActor('pc-2', 'Temple').length, 0) // isolated per actor!
  assert.throws(
    () =>
      traps.attemptDisarmTrap({
        actorId: '0',
        trapId: 'trap-mag-1',
        disarmSkillRank: 12,
        disarmTrainingTier: 2,
        roll0to99: 1,
      }),
    { code: 'MAGICKAL_TRAP_REQUIRES_DISPEL' },
  )
  assert.equal(
    traps.attemptDisarmTrap({
      actorId: '0',
      trapId: 'trap-mag-1',
      disarmSkillRank: 0,
      disarmTrainingTier: 0,
      viaDispelMagick: true,
      roll0to99: 99,
    }).disarmed,
    true,
  )
})

test('WorldClock enforces co-op ready-check resting, danger blocking, shop hours and Overland discovery fog', () => {
  assert.equal(worldMod.ambientLightLevelAtHour(12, false), 100)
  assert.equal(worldMod.ambientLightLevelAtHour(2, false), 20)
  assert.equal(worldMod.isShopOpenAtHour(10), true)
  assert.equal(worldMod.isShopOpenAtHour(23), false)

  const coopClock = new worldMod.WorldClockAndRestService('coop-ready-check', 1, 15, 0)
  assert.throws(
    () =>
      coopClock.requestRest({
        actorId: '0',
        kind: '1-hour',
        hostilesNearby: true,
        affectedPlayerActorIds: ['0', 'pc-2'],
      }),
    { code: 'IN_DANGER' },
  )
  const proposed = coopClock.requestRest({
    actorId: '0',
    kind: 'until-morning',
    hostilesNearby: false,
    affectedPlayerActorIds: ['0', 'pc-2'],
  })
  assert.equal(proposed.executed, false)
  assert.ok(proposed.proposalId)
  const confirmed = coopClock.confirmCoopRest(proposed.proposalId!, 'pc-2')
  assert.equal(confirmed.executed, true)
  assert.equal(confirmed.calendar.day, 2)
  assert.equal(confirmed.calendar.hour, 7)

  // Multi-hour explicit sleep choices (2h / 4h / 8h) advance exact requested hours
  const soloClock = new worldMod.WorldClockAndRestService('singleplayer', 1, 9, 0)
  const rest4 = soloClock.requestRest({
    actorId: '0',
    kind: '4-hours',
    hostilesNearby: false,
    affectedPlayerActorIds: ['0'],
  })
  assert.equal(rest4.executed, true)
  assert.equal(rest4.hoursAdvanced, 4)
  assert.equal(rest4.calendar.hour, 13)

  const persistent = new worldMod.WorldClockAndRestService('persistent-continuous')
  assert.throws(
    () =>
      persistent.requestRest({ actorId: '0', kind: '1-hour', hostilesNearby: false, affectedPlayerActorIds: ['0'] }),
    { code: 'TIME_SKIP_DISABLED' },
  )

  const overland = new worldMod.OverlandWorldMapService()
  assert.throws(
    () =>
      overland.planOverlandJourney({
        actorId: '0',
        fromLocationId: 'loc:shrouded-hills',
        toLocationId: 'loc:tarant',
        encounterRoll0to99: 99,
      }),
    { code: 'LOCATION_UNDISCOVERED' },
  )
  overland.discoverLocation('0', 'loc:tarant')
  assert.equal(
    overland.visibleLocationsForActor('pc-2').some(l => l.id === 'loc:tarant'),
    false,
  ) // per-player fog!
  const trip = overland.planOverlandJourney({
    actorId: '0',
    fromLocationId: 'loc:shrouded-hills',
    toLocationId: 'loc:tarant',
    encounterRoll0to99: 99,
  })
  assert.equal(trip.destination.name, 'Tarant')
  assert.ok(trip.travelHours >= 1)
})
