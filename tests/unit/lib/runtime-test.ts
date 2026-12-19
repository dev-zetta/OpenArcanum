import perceptionManifest from '../../../examples/perception-workshop/module.json'
import inventoryManifest from '../../../examples/inventory-workshop/module.json'
import { fixtureRequire } from '../../helpers/gui-types'
import { module, test } from 'qunit'
import { getDataStatus } from 'open-arcanum/lib/runtime'

module('Unit | local data readiness', function () {
  function workshopFixture() {
    const mapId = 'Inventory workshop'
    const files = [
      '16086.json',
      `${mapId}/Map.json`,
      `${mapId}/Sector/0/0/Sector.json`,
      'Prototypes/Pc/900001.json',
      'Prototypes/Container/900002.json',
      'Prototypes/Generic/900003.json',
      'Prototypes/Portal/900004.json',
      `${mapId}/Sector/0/0/Container/owned-workshop-box.json`,
      `${mapId}/Sector/0/0/Generic/owned-workshop-token.json`,
      `${mapId}/Sector/0/0/Portal/owned-workshop-door.json`,
      'Gfx/2D/Tile/tiles.json',
      'Gfx/2D/Tile/tiles.png',
      'archives/Prototypes.zip',
      `archives/${mapId}.zip`,
      'archives/Gfx.zip',
    ]
    for (const base of ['Gfx/2D/Container/Workshop/Box', 'Gfx/2D/Portal/Door/Workshop/0']) {
      files.push(`${base}/Meta.json`, `${base}/0/North/Stage.json`, `${base}/0/North/Sprite.png`)
    }
    for (const animation of ['Stand', 'Walk']) {
      const base = `Gfx/2D/Critter/Workshop/Male/Coat/None/Unarmed/${animation}`
      files.push(`${base}/Meta.json`, `${base}/0/South/Stage.json`, `${base}/0/South/Sprite.png`)
    }
    const manifest = {
      format: 'openarcanum-owned-module',
      version: 1,
      id: 'inventory-workshop',
      mapId,
      data: 'data',
      files,
    }
    const configuration = {
      moduleId: 'inventory-workshop',
      developmentMap: mapId,
      dataPath: '/bundled/data',
      moduleManifestPath: '/bundled/module.json',
      scriptsPath: '/missing/retail-scripts',
    }
    const available = new Set(['/bundled/module.json', ...files.map(name => `/bundled/data/${name}`)])
    const checked: string[] = []
    const requireNode = fixtureRequire((name: string) =>
      name === 'node:path'
        ? { join: (...parts: string[]) => parts.join('/') }
        : {
            existsSync(file: string) {
              checked.push(file)
              return available.has(file)
            },
            readFileSync: () => JSON.stringify(manifest),
            readdirSync() {
              throw new Error('The workshop does not enumerate retail archives')
            },
          },
    )
    return { manifest, configuration, available, checked, requireNode }
  }

  test('authored scripts may live separately from converted game assets', function (assert) {
    const files = new Set([
      '/project/scripts/client/gui',
      '/converted/gui/gui-images.css',
      '/converted/gui/gui-images.json',
      '/converted/archives',
      '/converted/16086.json',
    ])
    const requireNode = fixtureRequire((name: string) =>
      name === 'node:path'
        ? { join: (...parts: string[]) => parts.join('/') }
        : {
            existsSync: (path: string) => files.has(path),
            statSync: () => ({ isDirectory: () => true }),
            readdirSync: () => ['Bates Mansion Lev 2.zip', 'Prototypes.zip', 'Gfx.zip', 'Gfx-tiles.zip'],
          },
    )
    const status = getDataStatus({ dataPath: '/converted', scriptsPath: '/project/scripts' }, requireNode)
    assert.true(status.ready)
    assert.true(
      status.message.includes('have not been validated'),
      'file presence does not claim campaign compatibility',
    )

    files.delete('/converted/gui/gui-images.json')
    const missing = getDataStatus({ dataPath: '/converted', scriptsPath: '/project/scripts' }, requireNode)
    assert.false(missing.ready)
    assert.true(missing.message.includes('gui/gui-images.json'))
    assert.false(missing.message.includes('client/gui'), 'existing authored scripts are not reported missing')
  })

  test('currency workshop validates its declared owned assets without retail GUI files', function (assert) {
    const fixture = workshopFixture(),
      extras = [
        'rules/Gold.json',
        'rules/ScriptBindings.json',
        'rules/ScriptModule.json',
        'Prototypes/Gold/9076.json',
        'Inventory workshop/Sector/0/0/Scenery/owned-workshop-recycler.json',
      ]
    fixture.manifest.id = 'economy-workshop'
    fixture.configuration.moduleId = 'economy-workshop'
    fixture.manifest.files.push(...extras)
    for (const name of extras) fixture.available.add(`/bundled/data/${name}`)
    const status = getDataStatus(fixture.configuration, fixture.requireNode)
    assert.true(status.ready)
    assert.true(status.ownedModule)
    assert.strictEqual(status.moduleId, 'economy-workshop')
    assert.true(status.message.includes('currency workshop'))
    assert.false(
      fixture.checked.some(
        name => name.includes('gui-images') || name.includes('client/gui') || name.includes('Gfx-tiles'),
      ),
    )
    fixture.available.delete('/bundled/data/rules/Gold.json')
    assert.false(
      getDataStatus(fixture.configuration, fixture.requireNode).ready,
      'missing opt-in rules cannot present a ready cashier',
    )
    fixture.manifest.files = fixture.manifest.files.filter(name => name !== 'Prototypes/Gold/9076.json')
    assert.false(
      getDataStatus(fixture.configuration, fixture.requireNode).ready,
      'currency prototype is required by the manifest',
    )
  })

  test('the alpha starts from loose data and the two declared map regions', function (assert) {
    const mapId = 'Arcanum1-024-fixed',
      templeId = 'Shrouded Hills-Panarii Temple Lev 1'
    const dataPath = '/alpha'
    const required = [
      '16086.json',
      'Prototypes/Pc/16086.json',
      'Gfx/2D',
      'rules/Travel.json',
      'rules/OriginalGroundSources.json',
      'rules/ScriptBindings.json',
      'rules/ScriptModule.json',
      'scripts/alpha/manifest.json',
    ]
    const map = JSON.stringify({ width: 1, height: 1, startLocation: [1, 1] })
    const files = new Map(
      Object.entries({
        '/alpha/alpha-world-manifest.json': JSON.stringify({
          format: 'openarcanum-alpha-world',
          version: 1,
          sourceProfile: 'shrouded-hills-reference-1074-v1',
          files: [{ path: '16086.json' }],
        }),
        [`/alpha/${mapId}/Map.json`]: map,
        [`/alpha/${templeId}/Map.json`]: map,
        [`/alpha/${mapId}/Sector/0/0/Sector.json`]: '{}',
        [`/alpha/${templeId}/Sector/0/0/Sector.json`]: '{}',
      }),
    )
    const requireNode = fixtureRequire(name =>
      name === 'node:path'
        ? { join: (...parts: string[]) => parts.join('/') }
        : {
            existsSync: (name: string) => files.has(name) || required.some(part => name === `/alpha/${part}`),
            statSync: (name: string) => ({ isFile: () => files.has(name), size: files.get(name)?.length }),
            readFileSync: (name: string) => files.get(name),
            readdirSync() {
              throw new Error('A loose alpha must not enumerate legacy archives')
            },
          },
    )
    const status = getDataStatus({ dataPath }, requireNode)
    assert.true(status.ready)
    assert.true(status.alphaWorld)
    assert.strictEqual(status.mapId, mapId)
    assert.false(getDataStatus({ dataPath, developmentMap: templeId }, requireNode).ready)
    files.delete(`/alpha/${templeId}/Sector/0/0/Sector.json`)
    const missing = getDataStatus({ dataPath }, requireNode)
    assert.false(missing.ready)
    assert.true(missing.message.includes(`${templeId}/Sector/0/0/Sector.json`))
  })

  test('bundled workshop readiness uses owned manifest assets without retail GUI or game data', function (assert) {
    const fixture = workshopFixture()
    const status = getDataStatus(fixture.configuration, fixture.requireNode)
    assert.true(status.ready)
    assert.true(status.ownedModule)
    assert.strictEqual(status.mapId, 'Inventory workshop')
    assert.true(status.message.includes('No original game data is required'))
    assert.false(
      fixture.checked.some(
        name => name.includes('gui-images') || name.includes('client/gui') || name.includes('Bates'),
      ),
    )
    fixture.available.delete('/bundled/data/Prototypes/Generic/900003.json')
    fixture.available.delete('/bundled/data/Gfx/2D/Tile/tiles.png')
    const missing = getDataStatus(fixture.configuration, fixture.requireNode)
    assert.false(missing.ready)
    assert.true(missing.message.includes('Prototypes/Generic/900003.json'))
    assert.true(missing.message.includes('tiles.png'))
    assert.false(missing.message.includes('Gfx-tiles.zip'), 'the owned graphics archive also contains its tiles')
  })

  test('owned manifests cannot hide essential assets or redirect readiness checks outside their data', function (assert) {
    for (const modify of [
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.id = 'another-module'
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.mapId = 'Another map'
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.version = 2
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.data = '../other'
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.files.push('../escape.json')
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.files.push('/absolute.json')
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.files.push('C:/absolute.json')
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.files.push('scripts/start.js')
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.files.push(manifest.files[0])
      },
      (manifest: ReturnType<typeof workshopFixture>['manifest']) => {
        manifest.files = manifest.files.filter(name => name !== '16086.json')
      },
    ]) {
      const fixture = workshopFixture()
      modify(fixture.manifest)
      const status = getDataStatus(fixture.configuration, fixture.requireNode)
      assert.false(status.ready)
      assert.true(status.message.includes('manifest is missing or invalid'))
      assert.deepEqual(fixture.checked, ['/bundled/module.json'], 'invalid manifests never probe their asset list')
    }
    const fixture = workshopFixture()
    fixture.available.delete('/bundled/module.json')
    assert.false(getDataStatus(fixture.configuration, fixture.requireNode).ready)
  })

  test('the complete equipment workshop manifest fits the bounded readiness catalog', function (assert) {
    const fixture = workshopFixture()
    fixture.manifest.files = [...inventoryManifest.files]
    for (const name of fixture.manifest.files) fixture.available.add(`/bundled/data/${name}`)
    assert.true(fixture.manifest.files.length > 512, 'equipment variants exceed the former workshop limit')
    assert.true(getDataStatus(fixture.configuration, fixture.requireNode).ready, 'the actual bundled module can start')
    fixture.manifest.files = Array.from({ length: 4097 }, (_, index) => `oversized/${index}.json`)
    fixture.checked.length = 0
    assert.false(getDataStatus(fixture.configuration, fixture.requireNode).ready)
    assert.deepEqual(fixture.checked, ['/bundled/module.json'], 'oversized catalogs are rejected before asset probes')
  })

  test('unknown modules fail before file access and the owned workshop still requires desktop access', function (assert) {
    const unknown = getDataStatus(
      { moduleId: '../custom-module' },
      fixtureRequire(() => assert.step('unexpected file access')),
    )
    assert.false(unknown.ready)
    assert.true(unknown.message.includes('Unknown bundled module'))
    assert.verifySteps([])
    const desktop = getDataStatus({ moduleId: 'inventory-workshop' }, null)
    assert.false(desktop.ready)
    assert.true(desktop.ownedModule)
    assert.true(desktop.message.includes('desktop runtime'))
    assert.false(desktop.message.includes('local game data'))
  })
  function perceptionFixture() {
    const manifest = structuredClone(perceptionManifest)
    const configuration = {
      moduleId: 'perception-workshop',
      developmentMap: 'Perception workshop',
      dataPath: '/perception/data',
      moduleManifestPath: '/perception/module.json',
      scriptsPath: '/unrelated/retail-scripts',
    }
    const available = new Set(['/perception/module.json', ...manifest.files.map(name => `/perception/data/${name}`)])
    const checked: string[] = []
    const requireNode = fixtureRequire(name =>
      name === 'node:path'
        ? { join: (...parts: string[]) => parts.join('/') }
        : {
            existsSync(file: string) {
              checked.push(file)
              return available.has(file)
            },
            readFileSync: () => JSON.stringify(manifest),
            readdirSync() {
              throw new Error('Retail archive enumeration is forbidden for this fixture')
            },
          },
    )
    return { manifest, configuration, available, checked, requireNode }
  }

  test('perception workshop validates its real isolated manifest and owned assets without retail scripts', function (assert) {
    const fixture = perceptionFixture(),
      status = getDataStatus(fixture.configuration, fixture.requireNode)
    assert.true(status.ready)
    assert.true(status.ownedModule)
    assert.strictEqual(status.moduleId, 'perception-workshop')
    assert.strictEqual(status.mapId, 'Perception workshop')
    assert.true(status.message.includes('No original game data is required'))
    assert.false(
      fixture.checked.some(
        path => path.includes('retail-scripts') || path.includes('gui-images') || path.includes('Inventory workshop'),
      ),
    )
    fixture.available.delete('/perception/data/Prototypes/Wall/900104.json')
    const missing = getDataStatus(fixture.configuration, fixture.requireNode)
    assert.false(missing.ready)
    assert.true(missing.message.includes('Prototypes/Wall/900104.json'))
  })

  test('perception selection rejects cross-module manifests and escaping asset lists before file probes', function (assert) {
    for (const change of [
      (manifest: typeof perceptionManifest) => {
        manifest.id = 'inventory-workshop'
      },
      (manifest: typeof perceptionManifest) => {
        manifest.files.push('../escape.json')
      },
    ]) {
      const fixture = perceptionFixture()
      change(fixture.manifest)
      assert.false(getDataStatus(fixture.configuration, fixture.requireNode).ready)
      assert.deepEqual(fixture.checked, ['/perception/module.json'])
    }
  })
})
