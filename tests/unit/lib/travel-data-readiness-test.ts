import manifest from '../../../examples/travel-workshop/module.json'
import { fixtureRequire } from '../../helpers/gui-types'
import { module, test } from 'qunit'
import { getDataStatus } from 'open-arcanum/lib/runtime'

module('Unit | owned travel world readiness', function() {
  function fixture() {
    const current = structuredClone(manifest)
    const configuration = { moduleId: 'travel-workshop', developmentMap: 'Travel camp', dataPath: '/travel/data', moduleManifestPath: '/travel/module.json' }
    const available = new Set(['/travel/module.json', ...current.files.map(name => `/travel/data/${name}`)])
    const checked: string[] = []
    const requireNode = fixtureRequire((name: string) => name === 'node:path' ? { join: (...parts: string[]) => parts.join('/') } : {
      existsSync(file: string) { checked.push(file); return available.has(file) },
      readFileSync() { return JSON.stringify(current) },
      readdirSync() { throw new Error('Owned travel never enumerates retail archives') }
    })
    return { current, configuration, available, checked, requireNode }
  }
  test('a complete two-map owned module is ready without retail data', function(assert) {
    const f = fixture(), status = getDataStatus(f.configuration, f.requireNode)
    assert.true(status.ready); assert.true(status.ownedModule)
    assert.strictEqual(status.moduleId, 'travel-workshop'); assert.strictEqual(status.mapId, 'Travel camp')
    assert.true(status.message.includes('No original game data'))
    assert.false(f.checked.some(name => name.includes('Bates') || name.includes('gui-images')))
  })
  test('missing destination archives and source data block readiness before starting the world', function(assert) {
    const f = fixture()
    f.available.delete('/travel/data/archives/Travel expedition.zip')
    f.available.delete('/travel/data/Travel expedition/Map.json')
    const status = getDataStatus(f.configuration, f.requireNode)
    assert.false(status.ready)
    assert.true(status.message.includes('Travel expedition.zip'))
    assert.true(status.message.includes('Travel expedition/Map.json'))
  })
  test('a manifest cannot conceal the second map or the world travel rules', function(assert) {
    for (const omitted of ['Travel expedition/Map.json', 'rules/Travel.json']) {
      const f = fixture(); f.current.files = f.current.files.filter(name => name !== omitted)
      assert.false(getDataStatus(f.configuration, f.requireNode).ready)
      assert.deepEqual(f.checked, ['/travel/module.json'])
    }
  })
})
