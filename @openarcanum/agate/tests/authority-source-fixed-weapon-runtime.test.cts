// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')

const setting = (name: string) => process.env['OPENARCANUM_FIXED_WEAPON_' + name]

test('reads actual fixed dagger damage and rejects the unlisted weapon', {
  skip: setting('ENABLED') !== '1',
  timeout: 70000,
}, async () => {
  const api = require(path.resolve(setting('API')!))
  const server = api.createAuthorityServer({
    dataPath: path.resolve(setting('DATA')!),
    mapId: 'Arcanum1-024-fixed',
    port: 0,
    tickMs: 1000,
    allowPause: true,
    soundDirectory: path.resolve('local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  try {
    await server.start()
    clearInterval(server.timer)
    server.timer = null
    const daggerId = 'Arcanum1-024-fixed/Sector/1314/1410/Weapon/DDEFCF27-CD72-4EC0-A029-10F3D3321B63.json'
    const dagger = server.ownership.items.get(daggerId)?.entity
    assert.ok(dagger)
    const query = (item: unknown) =>
      api.readOriginalFixedWeaponAttack(
        server.groundSources,
        server.referenceSourceRows,
        server.ownership,
        server.liveReferences,
        item,
      )
    const facts = query(dagger)
    assert.equal(facts.prototypeId, 6049)
    assert.equal(facts.integers.WEAPON_RANGE, 1)
    assert.equal(facts.integers.WEAPON_SPEED_FACTOR, 10)
    assert.deepEqual(facts.damageLower.nativeValues, [1, 0, 0, 0, 1])
    assert.deepEqual(facts.damageUpper.nativeValues, [4, 0, 0, 0, 2])
    assert.equal(server.ownership.isNativeItem(daggerId), false)

    assert.throws(() => query(server.player), /fixed weapon Source/)
    const unlistedId = 'Arcanum1-024-fixed/Sector/1314/1409/Weapon/4F2B970C-22D7-40A8-B803-339469D4B8B6.json'
    const unlisted = [...server.world.entityManager.entities.values()].find((row: any) => row.sourcePath === unlistedId)
    assert.ok(unlisted)
    assert.throws(() => query(unlisted), /Ownership and Reference/)
  } finally {
    await server.stop()
  }
})
