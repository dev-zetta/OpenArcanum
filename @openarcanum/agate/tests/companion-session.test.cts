const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const Module = require('node:module') as typeof import('node:module')
const path = require('node:path') as typeof import('node:path')
let CompanionSession, readCompanions
before(async () => {
  const { build } = await import('esbuild')
  const filename = path.resolve(__dirname, '../src/client/CompanionSession.ts')
  const output = await build({
    entryPoints: [filename],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
  })
  const compiled = new Module(filename, module)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(path.dirname(filename))
  compiled._compile(output.outputFiles[0].text, filename)
  CompanionSession = compiled.exports.default
  readCompanions = compiled.exports.readCompanions
})
const orders = ['follow', 'wait', 'patrol']
const view = (order = 'patrol') => ({
  kind: 'companions',
  companions: [
    {
      id: 'workshop/Npc/patroller.json',
      label: 'Workshop patroller',
      ownerId: '0',
      order,
      actions: orders.map(value => ({
        order: value,
        available: value !== order,
        reason: value === order ? 'This order is already active' : null,
      })),
    },
  ],
})
const response = (revision = 1, order = 'patrol') => ({ status: 'completed', revision, result: view(order) })
function fixture() {
  const events = [],
    requests = []
  const client = {
    ready: true,
    stopped: false,
    player: { id: '0' },
    authorityState: { revision: 1, mutationRevision: 1 },
    companionState: null,
    events: {
      emit(name, state) {
        events.push({ name, state })
      },
    },
    assertAuthorityCommandReady(options: { allowPaused?: boolean } = {}) {
      if (session.busy) throw Object.assign(new Error('Busy'), { code: 'BUSY' })
      if (client.paused && !options.allowPaused) throw Object.assign(new Error('Paused'), { code: 'PAUSED' })
    },
    paused: false,
    authority: {
      async companions(actor) {
        requests.push(['read', actor])
        return response()
      },
      async companionOrder(...args) {
        requests.push(['order', ...args])
        return response(2, args[2])
      },
    },
  }
  const session = new CompanionSession(client)
  return { client, session, events, requests }
}
test('private companion capabilities retain stable identities and clone only validated owned rows', () => {
  const raw = view(),
    result = readCompanions(raw, '0')
  assert.deepEqual(result, raw.companions)
  raw.companions[0].label = 'Changed'
  raw.companions[0].actions[0].available = false
  assert.equal(result[0].label, 'Workshop patroller')
  assert.equal(result[0].actions[0].available, true)
  assert.deepEqual(readCompanions({ kind: 'companions', companions: [] }, '0'), [])
})
test('private companion validator rejects foreign ownership, duplicates and malformed action capabilities', () => {
  const malformed = []
  const bad = mutate => {
    const value = view()
    mutate(value.companions[0], value)
    malformed.push(value)
  }
  bad(row => {
    row.ownerId = 'someone-else'
  })
  bad((row, value) => {
    value.companions.push(row)
  })
  bad(row => {
    row.leaderId = '0'
  })
  bad(row => {
    row.label = 'bad\u0000label'
  })
  bad(row => {
    row.order = 'attack'
  })
  bad(row => {
    row.actions.pop()
  })
  bad(row => {
    row.actions[1] = row.actions[0]
  })
  bad(row => {
    row.actions[0].available = 'yes'
  })
  bad(row => {
    row.actions[0].reason = 'available actions cannot have a rejection reason'
  })
  bad(row => {
    row.actions[2].available = true
    row.actions[2].reason = null
  })
  bad(row => {
    row.actions[2].reason = null
  })
  bad(row => {
    row.actions[0].score = 1
  })
  for (const value of malformed) assert.throws(() => readCompanions(value, '0'), { code: 'INVALID_COMPANIONS' })
})
test('private reads work paused, deduplicate and never infer a capability from public NPC poses', async () => {
  const { client, session, requests } = fixture()
  client.paused = true
  let release
  client.authority.companions = actor => {
    requests.push(['read', actor])
    return new Promise(resolve => {
      release = resolve
    })
  }
  const one = session.refresh(),
    two = session.refresh()
  assert.equal(one, two)
  assert.deepEqual(requests, [['read', '0']])
  release(response())
  await one
  assert.equal(client.companionState.status, 'ready')
  assert.equal(client.companionState.companions[0].order, 'patrol')
  assert.deepEqual(client.authorityState, { revision: 1, mutationRevision: 1 })
})
test('orders send only target, enum and live capability revision and change mode only after a validated ACK', async () => {
  const { client, session, requests } = fixture()
  await session.refresh()
  client.authorityState.revision = 20
  session.observe(client.authorityState)
  let release
  client.authority.companionOrder = (...args) => {
    requests.push(['order', ...args])
    return new Promise(resolve => {
      release = resolve
    })
  }
  const ordered = session.order('workshop/Npc/patroller.json', 'follow')
  assert.equal(client.companionState.status, 'pending')
  assert.equal(client.companionState.companions[0].order, 'patrol')
  assert.deepEqual(requests[1], ['order', '0', 'workshop/Npc/patroller.json', 'follow', 1])
  release(response(21, 'follow'))
  await ordered
  assert.equal(client.companionState.companions[0].order, 'follow')
})
test('unavailable and stale orders fail before transport and a refresh recovers after mutation', async () => {
  const { client, session, requests } = fixture()
  await session.refresh()
  await assert.rejects(session.order('workshop/Npc/patroller.json', 'patrol'), { code: 'COMPANION_ORDER_UNAVAILABLE' })
  await assert.rejects(session.order('foreign-npc', 'follow'), { code: 'COMPANION_ORDER_UNAVAILABLE' })
  client.paused = true
  await assert.rejects(session.order('workshop/Npc/patroller.json', 'follow'), { code: 'PAUSED' })
  client.paused = false
  client.authorityState = { revision: 4, mutationRevision: 4 }
  session.observe(client.authorityState)
  assert.equal(client.companionState.status, 'stale')
  await assert.rejects(session.order('workshop/Npc/patroller.json', 'follow'), { code: 'STALE_REVISION' })
  assert.equal(requests.length, 1)
  client.authority.companions = async () => response(4)
  await session.refresh()
  assert.equal(client.companionState.status, 'ready')
})
test('checkpoint epochs and teardown discard late private acknowledgements without restoring capabilities', async () => {
  for (const stopping of [false, true]) {
    const { client, session } = fixture()
    let release
    client.authority.companions = () =>
      new Promise(resolve => {
        release = resolve
      })
    const reading = session.refresh()
    if (stopping) {
      client.stopped = true
      session.dispose()
    } else session.invalidate()
    release(response())
    await assert.rejects(reading, { code: 'COMPANIONS_SUPERSEDED' })
    assert.equal(client.companionState?.status, stopping ? undefined : 'stale')
    assert.equal(client.companionState?.companions.length || 0, 0)
  }
})
test('ACKs below the mutation floor are rejected while a valid ACK ahead of cached snapshots is accepted', async () => {
  const { client, session } = fixture()
  client.authorityState = { revision: 10, mutationRevision: 5 }
  await assert.rejects(session.refresh(), { code: 'COMPANIONS_SUPERSEDED' })
  client.authority.companions = async () => response(11)
  await session.refresh()
  assert.equal(client.companionState.revision, 11)
})
test('a malformed order ACK cannot temporarily emit ready capabilities or retry a possibly committed order', async () => {
  const { client, session, events, requests } = fixture()
  await session.refresh()
  const before = events.length
  client.authority.companionOrder = async (...args) => {
    requests.push(args)
    return response(2, 'wait')
  }
  await assert.rejects(session.order('workshop/Npc/patroller.json', 'follow'), { code: 'INVALID_COMPANIONS' })
  assert.equal(client.companionState.status, 'rejected')
  assert.deepEqual(
    events.slice(before).map(value => value.state.status),
    ['pending', 'rejected'],
  )
  assert.equal(requests.length, 2, 'the command is never retried')
})

test('companion reads bind actual player authority world manager map and epochs before publishing late success or failure', async () => {
  for (const outcome of ['success', 'failure'])
    for (const role of [
      'player',
      'actorId',
      'authority',
      'world',
      'manager',
      'map',
      'mapId',
      'mapEpoch',
      'scriptEpoch',
    ]) {
      const { client, session, events } = fixture(),
        scoped = Object.assign(client, {
          world: { entityManager: {} },
          map: {},
          authorityState: { ...client.authorityState, mapId: 'owned', mapEpoch: 3, scriptEpoch: 4 },
        })
      let resolve, reject
      client.authority.companions = () =>
        new Promise((yes, no) => {
          resolve = yes
          reject = no
        })
      const pending = session.refresh(),
        refused = assert.rejects(pending, { code: 'COMPANIONS_SUPERSEDED' })
      if (role === 'player') scoped.player = { id: '0' }
      if (role === 'actorId') scoped.player.id = 'another-player'
      if (role === 'authority') scoped.authority = { ...scoped.authority }
      if (role === 'world') scoped.world = { entityManager: scoped.world.entityManager }
      if (role === 'manager') scoped.world.entityManager = {}
      if (role === 'map') scoped.map = {}
      if (role === 'mapId') scoped.authorityState.mapId = 'another'
      if (role === 'mapEpoch') scoped.authorityState.mapEpoch++
      if (role === 'scriptEpoch') scoped.authorityState.scriptEpoch++
      const current = { status: 'stale' as const, companions: [], message: 'Current world projection' },
        count = events.length
      client.companionState = current
      if (outcome === 'success') resolve(response())
      else reject(new Error('late old-world network fault'))
      await refused
      assert.equal(client.companionState === current, true, role + '/' + outcome)
      assert.equal(events.length, count, 'neither an old grant nor old failure is published')
      assert.equal(session.busy, false)
      session.dispose()
    }
})

test('companion read publication coalesces reentry and releases synchronous faults without relaxing mutation revision checks', async () => {
  const { client, session, events, requests } = fixture()
  let release, reentered
  client.authority.companions = actor => {
    requests.push(['read', actor])
    return new Promise(resolve => {
      release = resolve
    })
  }
  client.events.emit = (name, state) => {
    events.push({ name, state })
    if (state.status === 'pending') reentered = session.refresh()
  }
  const pending = session.refresh()
  assert.equal(pending === reentered, true)
  assert.deepEqual(requests, [['read', '0']])
  client.authorityState = { revision: 2, mutationRevision: 2 }
  release(response(1))
  await assert.rejects(pending, { code: 'COMPANIONS_SUPERSEDED' })
  assert.equal(client.companionState.status, 'rejected')
  assert.equal(session.busy, false)
  assert.equal(
    events.some(event => event.state.status === 'ready'),
    false,
  )
  client.events.emit = (name, state) => {
    events.push({ name, state })
  }
  client.authority.companions = async () => response(3)
  await session.refresh()
  assert.equal(client.companionState.revision, 3)
  await assert.rejects(session.order('workshop/Npc/patroller.json', 'follow'), { code: 'STALE_REVISION' })
  let thrown = false,
    observed
  client.events.emit = (name, state) => {
    events.push({ name, state })
    if (state.status === 'pending') throw undefined
  }
  try {
    await session.refresh()
  } catch (error) {
    thrown = true
    observed = error
  }
  assert.equal(thrown, true)
  assert.equal(observed, undefined)
  assert.equal(session.busy, false)
  session.dispose()
})

test('ready-event mutation floors revoke read and order projections without retries while revision-only reads remain valid', async () => {
  for (const action of ['read', 'order']) {
    const { client, session, events, requests } = fixture()
    if (action === 'order') await session.refresh()
    const emit = client.events.emit,
      before = requests.length
    let changed = false
    client.events.emit = (name, state) => {
      emit.call(client.events, name, state)
      if (state.status === 'ready' && !changed) {
        changed = true
        client.authorityState = { revision: 3, mutationRevision: 3 }
        session.observe(client.authorityState) // the real pending request defers ordinary observe
      }
    }
    try {
      const pending = action === 'read' ? session.refresh() : session.order('workshop/Npc/patroller.json', 'follow')
      await assert.rejects(pending, { code: 'COMPANIONS_SUPERSEDED' })
      assert.equal(changed, true)
      assert.equal(session.busy, false)
      assert.equal(client.companionState.status, 'rejected')
      assert.deepEqual(
        requests.slice(before),
        action === 'read' ? [['read', '0']] : [['order', '0', 'workshop/Npc/patroller.json', 'follow', 1]],
        'the read or possibly committed order is never retried',
      )
      assert.deepEqual(
        events.slice(-2).map(row => row.state.status),
        ['ready', 'rejected'],
      )
      const after = requests.length
      await assert.rejects(session.order('workshop/Npc/patroller.json', 'follow'), { code: 'STALE_REVISION' })
      assert.equal(requests.length, after, 'the stale private view grants no further order')
      client.events.emit = emit
      client.authority.companions = async actor => {
        requests.push(['read', actor])
        return response(3, action === 'order' ? 'follow' : 'patrol')
      }
      await session.refresh()
      assert.equal(client.companionState.status, 'ready')
      assert.equal(client.companionState.revision, 3)
      assert.equal(requests.length, after + 1, 'recovery requires one explicit fresh private read')
    } finally {
      client.events.emit = emit
      session.dispose()
    }
  }
  const { client, session, events, requests } = fixture(),
    emit = client.events.emit
  client.events.emit = (name, state) => {
    emit.call(client.events, name, state)
    if (state.status === 'ready') {
      client.authorityState = { revision: 2, mutationRevision: 1 }
      session.observe(client.authorityState)
    }
  }
  try {
    await session.refresh()
    assert.equal(client.companionState.status, 'ready')
    assert.equal(client.companionState.revision, 1)
    assert.equal(client.authorityState.revision, 2)
    assert.equal(client.authorityState.mutationRevision, 1)
    assert.equal(session.busy, false)
    assert.deepEqual(requests, [['read', '0']], 'revision-only advances do not stale a valid private read')
  } finally {
    client.events.emit = emit
    session.dispose()
  }
})
