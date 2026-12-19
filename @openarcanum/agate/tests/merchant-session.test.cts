// SPDX-License-Identifier: GPL-3.0-or-later
import type MerchantSession from '../dist-types/client/MerchantSession'
import type ConversationSession from '../dist-types/client/ConversationSession'
import type AuthorityClient from '../dist-types/client/network/AuthorityClient'
import type { MerchantPage } from '../dist-types/shared/trade/Merchant'
import type { MerchantState, SessionClient, SessionActor } from '../dist-types/client/SessionTypes'
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Merchant: typeof MerchantSession, Conversation: typeof ConversationSession, Client: typeof AuthorityClient
let readPage: (value: unknown) => MerchantPage
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Merchant} from './client/MerchantSession'; export {default as Conversation} from './client/ConversationSession'; export {default as Client} from './client/network/AuthorityClient'; export {readMerchantPage} from './shared/trade/Merchant';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'merchant-session.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  Merchant = compiled.exports.Merchant
  Conversation = compiled.exports.Conversation
  Client = compiled.exports.Client
  readPage = compiled.exports.readMerchantPage
})
const TARGET = 'Owned/Npc/merchant.json',
  STOCK = 'Owned/Container/stock.json',
  TOKEN = 'owned-merchant-1'
const OFFER = 'd'.repeat(32),
  NEXT_TOKEN = 'owned-merchant-2'
const SALE = 'e'.repeat(32)
type OpenPage = Extract<MerchantPage, { closed: false }>
function page(): OpenPage {
  return {
    kind: 'merchant',
    closed: false,
    targetId: TARGET,
    sessionId: TOKEN,
    stockId: STOCK,
    speaker: 'Owned merchant',
    merchantGold: 417,
    items: [
      {
        id: 'owned-food',
        type: 'Food',
        prototypeId: 2000,
        label: 'Owned food',
        inventoryLocation: 0,
        footprint: { columns: 2, rows: 1 },
        identified: true,
        inventoryArt: {
          rawId: 0x60001000,
          sourceEntry: 'owned-food-inventory.art',
          sha256: 'a'.repeat(64),
          rotation: 0,
          frame: 0,
          width: 64,
          height: 32,
        },
      },
      {
        id: 'owned-gold',
        type: 'Gold',
        prototypeId: 2001,
        label: 'Gold',
        inventoryLocation: 4,
        footprint: { columns: 1, rows: 1 },
        identified: true,
        inventoryArt: { rawId: 0x60001001, sourceSha256: 'b'.repeat(64), width: 32, height: 32 },
        quantity: 83,
      },
    ],
  }
}
const response = (revision = 1, result: MerchantPage = page()) => ({ status: 'completed', revision, result })
const closed = (sessionId = TOKEN): MerchantPage => ({ kind: 'merchant', closed: true, targetId: TARGET, sessionId })
function offeredPage(): OpenPage {
  return { ...page(), offers: [{ offerId: OFFER, itemId: 'owned-food', price: 10 }], pcGold: 400 }
}
function purchasedPage(): OpenPage {
  return {
    ...page(),
    sessionId: NEXT_TOKEN,
    items: page().items.filter(item => item.id !== 'owned-food'),
    offers: [],
    pcGold: 390,
    merchantGold: 427,
  }
}
function sellingPage(price = 0): OpenPage {
  return {
    ...offeredPage(),
    merchantGold: price === 0 ? 0 : 417,
    pcItems: [{ ...page().items[0]!, id: 'owned-pc-food', label: 'Owned PC food', inventoryLocation: 6 }],
    sellOffers: [{ offerId: SALE, itemId: 'owned-pc-food', price }],
  }
}
function soldPage(price = 0): OpenPage {
  const before = sellingPage(price)
  return {
    ...before,
    sessionId: NEXT_TOKEN,
    pcGold: 400 + price,
    merchantGold: before.merchantGold - price,
    items: [...before.items, ...before.pcItems!],
    pcItems: [],
    sellOffers: [],
    offers: [{ offerId: 'f'.repeat(32), itemId: 'owned-food', price: 10 }],
  }
}
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
type TestClient = SessionClient & {
  merchantState: MerchantState | null
  authority: SessionClient['authority'] & {
    closeMerchant(actorId: string, targetId: string, sessionId: string): Promise<unknown>
  }
}
function fixture() {
  let merchant: MerchantSession, conversation: ConversationSession
  const events: Array<{ name: string; value: unknown }> = [],
    calls: Array<{ type: string; args: unknown[] }> = [],
    guards: unknown[] = []
  const client: TestClient = {
    stopped: false,
    ready: true,
    player: { id: '0' },
    merchantState: null,
    conversationState: null,
    characterState: null,
    journalState: null,
    characterRequest: null,
    conversationRequest: null,
    journalRequest: null,
    authorityState: {
      revision: 1,
      mutationRevision: 1,
      mapId: 'Owned',
      mapEpoch: 3,
      scriptEpoch: 2,
      conversationTargets: [{ id: TARGET, kind: 'conversation', label: 'Owned merchant', location: [1, 1] }],
    },
    events: {
      emit: (name, value) => {
        events.push({ name, value })
      },
    },
    authority: {
      nextId: 1,
      character: async () => null,
      buyAttribute: async () => null,
      buySkill: async () => assert.fail('Merchant fixture does not purchase skills'),
      talk: async (...args) => {
        calls.push({ type: 'talk', args })
        client.authority.nextId++
        return dialogue()
      },
      reply: async (...args) => {
        calls.push({ type: 'reply', args })
        client.authority.nextId++
        return response()
      },
      closeConversation: async (...args) => {
        calls.push({ type: 'close-conversation', args })
        client.authority.nextId++
        return dialogue(true)
      },
      closeMerchant: async (...args) => {
        calls.push({ type: 'close-merchant', args })
        client.authority.nextId++
        return response(client.authorityState.revision, closed())
      },
      buyMerchant: async (...args) => {
        calls.push({ type: 'buy-merchant', args })
        client.authority.nextId++
        return response(2, purchasedPage())
      },
      sellMerchant: async (...args) => {
        calls.push({ type: 'sell-merchant', args })
        client.authority.nextId++
        return response(2, soldPage())
      },
      journal: async (...args) => {
        calls.push({ type: 'journal', args })
        return {
          status: 'completed',
          revision: client.authorityState.revision,
          result: { kind: 'journal', entries: [], character: { kind: 'character', supported: false } },
        }
      },
    },
    assertAuthorityCommandReady(options = {}) {
      guards.push(options)
      if (client.stopped || !client.ready) throw new Error('not ready')
      if (client.conversationRequest || merchant?.busy) throw Object.assign(new Error('busy'), { code: 'BUSY' })
    },
    invalidateConversation: () => conversation.invalidate(),
    invalidateMerchant: () => merchant.invalidate(),
    getMerchantSession: () => merchant,
    clearContainerInspection() {},
    useTarget: async () => undefined,
    getCharacterSession: () => ({ apply: () => null }),
  }
  function dialogue(isClosed = false) {
    return {
      status: 'completed',
      revision: client.authorityState.revision,
      result: {
        kind: 'conversation',
        targetId: TARGET,
        closed: isClosed,
        conversationId: 'owned-dialogue-1',
        nodeId: 'source-line-1',
        speaker: 'Owned merchant',
        text: 'Would you like to browse?',
        options: [{ id: 'source-barter', text: 'Show me your goods.' }],
        journal: { entries: [] },
        character: { kind: 'character', supported: false },
      },
    }
  }
  merchant = new Merchant(client)
  conversation = new Conversation(client)
  const open = (value = response()) => merchant.acceptOpen(value, TARGET, 1)
  const observe = (revision: number, lastCommand?: SessionActor['lastCommand']) => {
    client.authorityState = { ...client.authorityState, revision, mutationRevision: revision }
    merchant.observe(client.authorityState, { lastCommand })
    conversation.observe(client.authorityState, { lastCommand })
  }
  return { client, merchant, conversation, events, calls, guards, open, observe }
}

test('private merchant page preserves source inventory proof variants and ordered detached source rows', () => {
  const raw = page(),
    accepted = readPage(raw)
  assert.deepEqual(accepted, raw)
  raw.items[0]!.label = 'Changed'
  raw.items[0]!.footprint.columns = 1
  raw.items[0]!.inventoryArt.width = 1
  assert.equal(accepted.closed, false)
  if (accepted.closed) return assert.fail('expected an open page')
  assert.equal(accepted.items[0]!.label, 'Owned food')
  assert.equal(accepted.items[0]!.footprint.columns, 2)
  assert.equal(accepted.items[0]!.inventoryArt.width, 64)
  assert.deepEqual(readPage(closed()), closed())
  assert.deepEqual(readPage({ ...page(), items: [] }).closed, false)
})

test('private merchant validation rejects extra capabilities, unproved icons, malformed quantities and grid facts', () => {
  const invalid: unknown[] = []
  const bad = (change: (value: any) => void) => {
    const value = page()
    change(value)
    invalid.push(value)
  }
  bad(value => {
    value.buy = true
  })
  bad(value => {
    value.merchantGold = -1
  })
  bad(value => {
    value.merchantGold = 0x80000000
  })
  bad(value => {
    value.items[0].price = 1
  })
  bad(value => {
    value.items[0].inventoryArt.url = 'invented.png'
  })
  bad(value => {
    value.items[0].inventoryArt.rawId = 0x60000000
  })
  bad(value => {
    value.items[0].inventoryArt.sha256 = 'not-source-proof'
  })
  bad(value => {
    value.items[0].inventoryArt = value.items[1].inventoryArt
  })
  bad(value => {
    value.items[0].footprint.columns = 1
  })
  bad(value => {
    value.items[0].inventoryLocation = 9
  })
  bad(value => {
    value.items[1].inventoryLocation = 1
  })
  bad(value => {
    value.items[1].id = value.items[0].id
  })
  bad(value => {
    value.items[0].quantity = 2
  })
  bad(value => {
    value.items[1].quantity = 0
  })
  bad(value => {
    value.items[1].quantity = 1.5
  })
  bad(value => {
    value.items[1].type = 'Npc'
  })
  bad(value => {
    value.sessionId = 'token with whitespace'
  })
  bad(value => {
    value.items = Array(961).fill(value.items[0])
  })
  bad(value => {
    value.items = [, value.items[1]]
  })
  invalid.push({ ...closed(), items: [] }, { ...closed(), merchantGold: 417 })
  for (const value of invalid) assert.throws(() => readPage(value), { code: 'INVALID_MERCHANT' })
})

test('private merchant validation never invokes field, item-index or array-length serializer getters', () => {
  let reads = 0
  const getter = () => {
    reads++
    return undefined
  }
  const raw = page()
  Object.defineProperty(raw.items[0]!, 'label', { enumerable: true, get: getter })
  assert.throws(() => readPage(raw), { code: 'INVALID_MERCHANT' })
  const indexed = page()
  Object.defineProperty(indexed.items, '1', { enumerable: true, get: getter })
  assert.throws(() => readPage(indexed), { code: 'INVALID_MERCHANT' })
  const serialized = page()
  Object.defineProperty(serialized.items, 'toJSON', { enumerable: true, value: getter })
  assert.throws(() => readPage(serialized), { code: 'INVALID_MERCHANT' })
  assert.equal(reads, 0)
})

test('offered B reply hands the private ACK to the merchant and consumes dialogue without close or source 82', async () => {
  const f = fixture()
  await f.conversation.begin(TARGET)
  await f.conversation.reply('source-barter')
  assert.equal(f.client.conversationState!.status, 'closed')
  assert.equal(f.client.merchantState!.status, 'ready')
  assert.equal(f.client.merchantState!.items[0]!.label, 'Owned food')
  assert.deepEqual(
    f.calls.map(call => call.type),
    ['talk', 'reply'],
  )
  await f.conversation.close()
  assert.deepEqual(
    f.calls.map(call => call.type),
    ['talk', 'reply'],
  )
  assert.equal(f.client.merchantState!.status, 'ready')
  await assert.rejects(f.conversation.reply('source-barter'), { code: 'STALE_CONVERSATION' })
})

test('unoffered and malformed merchant replies grant no page or transport backdoor', async () => {
  const f = fixture()
  await f.conversation.begin(TARGET)
  await assert.rejects(f.conversation.reply('open-any-stock'), { code: 'STALE_CONVERSATION' })
  assert.deepEqual(
    f.calls.map(call => call.type),
    ['talk'],
  )
  f.client.authority.reply = async () => response(1, { ...page(), targetId: 'foreign-target' })
  await assert.rejects(f.conversation.reply('source-barter'), { code: 'INVALID_MERCHANT' })
  assert.equal(f.client.merchantState, null)
})

test('own source reply mutation before ACK permits handoff; a foreign mutation or world replacement cannot revive stock', async () => {
  for (const kind of ['own', 'foreign', 'world'] as const) {
    const f = fixture()
    await f.conversation.begin(TARGET)
    const ack = deferred<unknown>(),
      id = f.client.authority.nextId
    f.client.authority.reply = () => {
      f.client.authority.nextId++
      return ack.promise
    }
    const replying = f.conversation.reply('source-barter')
    if (kind === 'world') {
      f.client.authorityState.scriptEpoch = 3
      f.conversation.invalidate()
      f.merchant.revoke()
    } else f.observe(2, { id: kind === 'own' ? id : 99, type: 'reply', status: 'completed' })
    ack.resolve(response(2))
    if (kind === 'own') {
      await replying
      assert.equal(f.client.merchantState!.status, 'ready')
    } else {
      await assert.rejects(replying, { code: 'CONVERSATION_SUPERSEDED' })
      assert.equal(f.client.merchantState, null)
    }
  }
})

test('pending B replies bind their player, map and script identity even before an invalidation event arrives', async () => {
  for (const changed of ['actor', 'map', 'script', 'speaker'] as const) {
    const f = fixture()
    await f.conversation.begin(TARGET)
    const ack = deferred<unknown>()
    f.client.authority.reply = () => ack.promise
    const replying = f.conversation.reply('source-barter')
    if (changed === 'actor') f.client.player.id = 'replacement-pc'
    if (changed === 'map') f.client.authorityState.mapEpoch = 4
    if (changed === 'script') f.client.authorityState.scriptEpoch = 3
    if (changed === 'speaker') f.client.authorityState.conversationTargets = []
    ack.resolve(response())
    await assert.rejects(replying, { code: changed === 'speaker' ? 'MERCHANT_SUPERSEDED' : 'CONVERSATION_SUPERSEDED' })
    assert.equal(f.client.merchantState, null)
  }
})

test('stale private stock and Gold are erased immediately while the exact lease can still be closed', async () => {
  const f = fixture()
  f.open()
  f.observe(2, { id: 99, type: 'save', status: 'completed' })
  assert.equal(f.client.merchantState!.status, 'stale')
  assert.deepEqual(f.client.merchantState!.items, [])
  assert.equal(f.client.merchantState!.merchantGold, undefined)
  await f.merchant.close()
  assert.deepEqual(f.calls, [{ type: 'close-merchant', args: ['0', TARGET, TOKEN] }])
  assert.equal(f.client.merchantState!.status, 'closed')
  assert.deepEqual(f.guards, [{ allowPaused: true, allowCombatAction: true, allowUnable: true }])
})

test('merchant close waits for its exact private ACK, tolerates its own mutation and rejects concurrent close', async () => {
  const f = fixture()
  f.open()
  const ack = deferred<unknown>(),
    id = f.client.authority.nextId
  f.client.authority.closeMerchant = (...args) => {
    f.calls.push({ type: 'close-merchant', args })
    f.client.authority.nextId++
    return ack.promise
  }
  const closing = f.merchant.close()
  assert.equal(f.client.merchantState!.status, 'pending')
  assert.deepEqual(f.client.merchantState!.items, [])
  assert.throws(() => f.merchant.close(), { code: 'BUSY' })
  f.observe(2, { id, type: 'close-merchant', status: 'completed' })
  assert.equal(f.client.merchantState!.status, 'pending')
  ack.resolve(response(2, closed()))
  await closing
  assert.equal(f.client.merchantState!.status, 'closed')
  assert.equal(f.merchant.busy, false)
  assert.equal(f.calls.length, 1)
})

test('closing an already stale lease ignores repeated pose snapshots but rejects a new foreign mutation', async () => {
  for (const foreign of [false, true]) {
    const f = fixture()
    f.open()
    f.observe(2, { id: 99, type: 'save', status: 'completed' })
    const ack = deferred<unknown>()
    f.client.authority.closeMerchant = () => ack.promise
    const closing = f.merchant.close()
    f.observe(foreign ? 3 : 2, { id: 99, type: 'save', status: 'completed' })
    ack.resolve(response(3, closed()))
    if (foreign) {
      await assert.rejects(closing, { code: 'MERCHANT_SUPERSEDED' })
      assert.equal(f.client.merchantState!.status, 'stale')
    } else {
      await closing
      assert.equal(f.client.merchantState!.status, 'closed')
    }
  }
})

test('movement and loss of the supported speaker revoke private stock even without a mutation revision', async () => {
  for (const cause of ['moving', 'speaker'] as const) {
    const f = fixture()
    f.open()
    if (cause === 'speaker') f.client.authorityState.conversationTargets = []
    f.merchant.observe(f.client.authorityState, cause === 'moving' ? { movement: { accepted: true } } : {})
    assert.equal(f.client.merchantState!.status, 'stale')
    assert.deepEqual(f.client.merchantState!.items, [])
    f.client.authority.closeMerchant = async () => assert.fail('Unavailable speaker lease was revoked')
    await f.merchant.close()
    assert.equal(f.client.merchantState!.status, 'closed')
  }
})

test('lost merchant ACK is never retried or made optimistic; explicit expiry dismisses only that exact lease', async () => {
  const f = fixture()
  f.open()
  let count = 0
  f.client.authority.closeMerchant = async () => {
    count++
    throw count === 1
      ? new Error('ACK timed out')
      : Object.assign(new Error('Lease ended'), { code: 'MERCHANT_EXPIRED' })
  }
  await assert.rejects(f.merchant.close(), /timed out/)
  await Promise.resolve()
  assert.equal(count, 1)
  assert.equal(f.client.merchantState!.status, 'rejected')
  assert.deepEqual(f.client.merchantState!.items, [])
  await f.merchant.close()
  assert.equal(count, 2)
  assert.equal(f.client.merchantState!.status, 'closed')
  await f.merchant.close()
  assert.equal(count, 2)
})

test('mismatched close token, open page, stale revision or malformed close never replaces the active capability', async () => {
  for (const ack of [
    response(1, closed('foreign-token')),
    response(),
    response(0, closed()),
    response(1, { ...closed(), items: [] } as any),
  ]) {
    const f = fixture()
    f.open()
    f.client.authority.closeMerchant = async () => ack
    await assert.rejects(f.merchant.close())
    assert.equal(f.client.merchantState!.status, 'rejected')
    assert.deepEqual(f.client.merchantState!.items, [])
    f.client.authority.closeMerchant = async (...args) => {
      f.calls.push({ type: 'close-merchant', args })
      return response(1, closed())
    }
    await f.merchant.close()
    assert.deepEqual(f.calls[0]!.args, ['0', TARGET, TOKEN])
  }
})

test('map, script and actor generation changes revoke the capability and discard late acknowledgements', async () => {
  for (const changed of ['map', 'script', 'actor', 'stop'] as const) {
    const f = fixture()
    f.open()
    const ack = deferred<unknown>()
    f.client.authority.closeMerchant = () => ack.promise
    const closing = f.merchant.close()
    if (changed === 'map') f.client.authorityState.mapEpoch = 4
    if (changed === 'script') f.client.authorityState.scriptEpoch = 3
    if (changed === 'actor') f.client.player.id = 'replacement-pc'
    if (changed === 'stop') {
      f.client.stopped = true
      f.merchant.dispose()
    } else f.merchant.observe(f.client.authorityState, {})
    ack.resolve(response(1, closed()))
    await assert.rejects(closing, { code: 'MERCHANT_SUPERSEDED' })
    assert.equal(f.client.merchantState?.items.length ?? 0, 0)
    if (changed === 'stop') assert.equal(f.client.merchantState, null)
    else {
      f.client.authority.closeMerchant = async () => assert.fail('A revoked generation cannot be sent again')
      await f.merchant.close()
      assert.equal(f.client.merchantState!.status, 'closed')
    }
  }
})

test('merchant transport sends exact target and opaque lease without stock, price, revision or dialogue continuation', async () => {
  const client = new Client({ protocolVersion: AUTHORITY_PROTOCOL_VERSION } as any, { onSnapshot() {}, onError() {} }),
    sent: unknown[] = []
  client.socket = {
    connected: true,
    timeout: () => ({
      emitWithAck: async (name: string, intention: Record<string, unknown>) => {
        sent.push({ name, intention })
        return { ok: true, version: AUTHORITY_PROTOCOL_VERSION, id: intention.id, status: 'completed' }
      },
    }),
  } as any
  await client.closeMerchant('0', TARGET, TOKEN)
  assert.deepEqual(sent, [
    {
      name: 'authority:command',
      intention: {
        version: AUTHORITY_PROTOCOL_VERSION,
        id: 1,
        actorId: '0',
        type: 'close-merchant',
        targetId: TARGET,
        sessionId: TOKEN,
      },
    },
  ])
})

test('private purchase offers require a wallet, current non-Gold items, unique opaque identities and positive bounded prices', () => {
  const raw = offeredPage(),
    parsed = readPage(raw)
  assert.equal(parsed.closed, false)
  if (parsed.closed) return assert.fail('expected an open offer page')
  raw.offers![0]!.price = 999
  assert.equal(parsed.offers![0]!.price, 10)
  assert.equal(parsed.pcGold, 400)
  assert.equal((readPage({ ...offeredPage(), offers: [], pcGold: 0 }) as OpenPage).pcGold, 0)
  const bad: unknown[] = [
    { ...page(), pcGold: 400 },
    { ...page(), offers: [] },
  ]
  const reject = (change: (value: any) => void) => {
    const value = offeredPage()
    change(value)
    bad.push(value)
  }
  reject(value => {
    value.pcGold = -1
  })
  reject(value => {
    value.pcGold = 0x80000000
  })
  for (const price of [0, -1, 1.5, 0x80000000])
    reject(value => {
      value.offers[0].price = price
    })
  reject(value => {
    value.offers[0].itemId = 'missing'
  })
  reject(value => {
    value.offers[0].itemId = 'owned-gold'
  })
  reject(value => {
    value.offers[0].offerId = 'not-opaque'
  })
  reject(value => {
    value.offers[0].quantity = 1
  })
  reject(value => {
    value.offers.push({ ...value.offers[0], offerId: 'e'.repeat(32) })
  })
  reject(value => {
    value.offers.push({ ...value.offers[0] })
  })
  reject(value => {
    value.offers = [, value.offers[0]]
  })
  let reads = 0
  reject(value => {
    Object.defineProperty(value.offers[0], 'price', {
      enumerable: true,
      get() {
        reads++
        return 10
      },
    })
  })
  for (const value of bad) assert.throws(() => readPage(value), { code: 'INVALID_MERCHANT' })
  assert.equal(reads, 0)
})

test('buy sends only the current offer and accepts its own publication followed by a replacement private lease', async () => {
  const f = fixture(),
    pending = deferred<unknown>()
  f.open(response(1, offeredPage()))
  f.client.authority.buyMerchant = async (...args) => {
    f.calls.push({ type: 'buy-merchant', args })
    f.client.authority.nextId++
    return pending.promise
  }
  const buying = f.merchant.buy(OFFER)
  assert.equal(f.client.merchantState!.status, 'pending')
  assert.equal(f.client.merchantState!.items.length, 0)
  assert.equal(f.client.merchantState!.offers, undefined)
  assert.equal(f.client.merchantState!.pcGold, undefined)
  assert.throws(() => f.merchant.buy(OFFER), { code: 'BUSY' })
  assert.throws(() => f.merchant.close(), { code: 'BUSY' })
  assert.deepEqual(f.calls, [{ type: 'buy-merchant', args: ['0', TARGET, TOKEN, OFFER, 1] }])
  f.observe(2, { id: 1, type: 'buy-merchant', status: 'completed' })
  pending.resolve(response(2, purchasedPage()))
  await buying
  // Read after the async transition without retaining the asserted pending
  // discriminant from before the acknowledgement.
  const current = (): MerchantState | null => f.client.merchantState
  const ready = current()
  assert.ok(ready)
  assert.equal(ready.status, 'ready')
  assert.equal(ready.sessionId, NEXT_TOKEN)
  assert.equal(ready.pcGold, 390)
  assert.equal(ready.merchantGold, 427)
  assert.equal(ready.offers!.length, 0)
  assert.equal(
    ready.items.some(item => item.id === 'owned-food'),
    false,
  )
  assert.throws(() => f.merchant.buy(OFFER), { code: 'INVALID_MERCHANT_OFFER' })
  f.client.authority.closeMerchant = async (...args) => {
    f.calls.push({ type: 'close-merchant', args })
    return response(2, closed(NEXT_TOKEN))
  }
  await f.merchant.close()
  assert.deepEqual(f.calls[1]!.args, ['0', TARGET, NEXT_TOKEN])
})

test('unrelated mutations and a later mutation retaining the own purchase command cannot revive stock with a late ACK', async () => {
  for (const variant of ['other-id', 'other-type', 'later-mutation'] as const) {
    const f = fixture(),
      pending = deferred<unknown>()
    f.open(response(1, offeredPage()))
    f.client.authority.buyMerchant = async () => {
      f.client.authority.nextId++
      return pending.promise
    }
    const buying = f.merchant.buy(OFFER)
    const own = { id: 1, type: 'buy-merchant', status: 'completed' }
    f.observe(
      2,
      variant === 'other-id' ? { ...own, id: 99 } : variant === 'other-type' ? { ...own, type: 'take' } : own,
    )
    if (variant === 'later-mutation') f.observe(3, own)
    assert.equal(f.client.merchantState!.status, 'stale', variant)
    pending.resolve(response(2, purchasedPage()))
    await assert.rejects(buying, { code: 'MERCHANT_SUPERSEDED' })
    assert.equal(f.client.merchantState!.items.length, 0)
    assert.equal(f.client.merchantState!.offers, undefined)
    assert.equal(f.merchant.busy, false)
  }
})

test('only an explicit validated unchanged rejection preserves the current purchase page and requires a manual retry', async () => {
  const f = fixture()
  f.open(response(1, offeredPage()))
  let calls = 0
  f.client.authority.buyMerchant = async () => {
    calls++
    throw Object.assign(new Error('Not enough Gold.'), { merchantUnchanged: true, revision: 1 })
  }
  await assert.rejects(f.merchant.buy(OFFER), /Not enough Gold/)
  assert.equal(calls, 1)
  assert.equal(f.client.merchantState!.status, 'ready')
  assert.equal(f.client.merchantState!.items.length, 2)
  assert.equal(f.client.merchantState!.offers![0]!.offerId, OFFER)
  assert.equal(f.client.merchantState!.pcGold, 400)
  assert.equal(f.client.merchantState!.message, 'Not enough Gold.')
  f.client.authority.buyMerchant = async () => {
    calls++
    return response(2, purchasedPage())
  }
  await f.merchant.buy(OFFER)
  assert.equal(calls, 2)
  assert.equal(f.client.merchantState!.sessionId, NEXT_TOKEN)
})

test('uncertain purchase clears goods, offers and both balances without resubmission while retaining exact Close', async () => {
  const f = fixture()
  f.open(response(1, offeredPage()))
  let calls = 0
  f.client.authority.buyMerchant = async () => {
    calls++
    throw new Error('ACK timed out')
  }
  await assert.rejects(f.merchant.buy(OFFER), /ACK timed out/)
  assert.equal(calls, 1)
  assert.equal(f.client.merchantState!.status, 'rejected')
  assert.equal(f.client.merchantState!.items.length, 0)
  assert.equal(f.client.merchantState!.offers, undefined)
  assert.equal(f.client.merchantState!.merchantGold, undefined)
  assert.equal(f.client.merchantState!.pcGold, undefined)
  assert.throws(() => f.merchant.buy(OFFER), { code: 'MERCHANT_SUPERSEDED' })
  assert.equal(calls, 1)
  await f.merchant.close()
  assert.equal(f.client.merchantState!.status, 'closed')
})

test('invalid purchase acknowledgements and a departed generation never install a replacement private page', async () => {
  for (const change of [
    (value: any) => {
      value.sessionId = TOKEN
    },
    (value: any) => {
      value.stockId = 'other-stock'
    },
    (value: any) => {
      value.targetId = 'other-speaker'
    },
    (value: any) => {
      value.items = page().items
    },
    (value: any) => {
      delete value.offers
      delete value.pcGold
    },
    (value: any) => {
      value.items.push({ ...page().items[0], id: 'owned-other', inventoryLocation: 8 })
      value.offers = [{ offerId: OFFER, itemId: 'owned-other', price: 10 }]
    },
  ]) {
    const f = fixture()
    f.open(response(1, offeredPage()))
    const result = purchasedPage()
    change(result)
    f.client.authority.buyMerchant = async () => response(2, result)
    await assert.rejects(f.merchant.buy(OFFER), { code: 'INVALID_MERCHANT' })
    assert.equal(f.client.merchantState!.items.length, 0)
    assert.equal(f.client.merchantState!.offers, undefined)
  }
  for (const reason of ['dispose', 'map', 'scripts', 'actor'] as const) {
    const f = fixture(),
      pending = deferred<unknown>()
    f.open(response(1, offeredPage()))
    f.client.authority.buyMerchant = async () => pending.promise
    const buying = f.merchant.buy(OFFER)
    if (reason === 'dispose') f.merchant.dispose()
    else {
      if (reason === 'map') f.client.authorityState.mapEpoch!++
      if (reason === 'scripts') f.client.authorityState.scriptEpoch!++
      if (reason === 'actor') f.client.player.id = 'other-player'
      f.merchant.observe(f.client.authorityState, {})
    }
    pending.resolve(response(2, purchasedPage()))
    await assert.rejects(buying, { code: 'MERCHANT_SUPERSEDED' })
    assert.equal(f.client.merchantState?.status === 'ready', false)
    assert.equal(f.client.merchantState?.offers, undefined)
  }
})

test('buy transport contains no price, item ID, quantity or stock and trusts only matching unchanged rejection envelopes', async () => {
  const sent: Record<string, unknown>[] = [],
    client = new Client({ protocolVersion: AUTHORITY_PROTOCOL_VERSION } as any, { onSnapshot() {}, onError() {} })
  let reply: any = {
    ok: false,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 1,
    code: 'MERCHANT_REJECTED',
    message: 'No room.',
    revision: 1,
    merchantUnchanged: true,
  }
  client.socket = {
    connected: true,
    timeout: () => ({
      emitWithAck: async (_name: string, intention: Record<string, unknown>) => {
        sent.push(intention)
        return reply
      },
    }),
  } as any
  await assert.rejects(
    client.buyMerchant('0', TARGET, TOKEN, OFFER, 1),
    (error: any) => error.merchantUnchanged === true && error.revision === 1,
  )
  assert.deepEqual(sent[0], {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 1,
    actorId: '0',
    type: 'buy-merchant',
    targetId: TARGET,
    sessionId: TOKEN,
    offerId: OFFER,
    expectedRevision: 1,
  })
  for (const malformed of [
    { ...reply, id: 1 },
    { ...reply, id: 3, version: 8 },
    { ...reply, id: 4, revision: undefined },
  ]) {
    reply = malformed
    await assert.rejects(
      client.buyMerchant('0', TARGET, TOKEN, OFFER, 1),
      (error: any) => error.merchantUnchanged !== true,
    )
  }
  client.snapshot = { mapId: 'Owned', mapEpoch: 3 } as any
  reply = {
    ok: false,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 5,
    code: 'MERCHANT_REJECTED',
    message: 'No room.',
    revision: 1,
    merchantUnchanged: true,
    mapId: 'Other',
    mapEpoch: 4,
  }
  await assert.rejects(
    client.buyMerchant('0', TARGET, TOKEN, OFFER, 1),
    (error: any) => error.merchantUnchanged !== true,
  )
  reply = { ...reply, id: 6, mapId: 'Owned', mapEpoch: 3 }
  await assert.rejects(
    client.buyMerchant('0', TARGET, TOKEN, OFFER, 1),
    (error: any) => error.merchantUnchanged === true,
  )
})

test('private sale pages detach PC rows and zero-price offers without sharing the stock grid', () => {
  const raw = sellingPage(),
    parsed = readPage(raw)
  if (parsed.closed !== false) return assert.fail('expected an open sale page')
  assert.equal(parsed.sellOffers![0]!.price, 0)
  assert.equal(parsed.merchantGold, 0)
  assert.equal(parsed.pcItems![0]!.id, 'owned-pc-food')
  raw.pcItems![0]!.label = 'Mutated ACK'
  raw.pcItems![0]!.inventoryArt.width = 1
  raw.sellOffers![0]!.price = 90
  assert.equal(parsed.pcItems![0]!.label, 'Owned PC food')
  assert.equal(parsed.pcItems![0]!.inventoryArt.width, 64)
  assert.equal(parsed.sellOffers![0]!.price, 0)
  const edge = sellingPage()
  edge.pcItems![0]!.inventoryLocation = 118
  assert.equal((readPage(edge) as OpenPage).pcItems![0]!.inventoryLocation, 118)
  const overlapAcrossOwners = sellingPage()
  overlapAcrossOwners.pcItems![0]!.inventoryLocation = 0
  assert.equal(
    (readPage(overlapAcrossOwners) as OpenPage).pcItems![0]!.inventoryLocation,
    0,
    'independent owner grids may use the same cells',
  )
})

test('sale validation rejects unpaired lists, cross-owner references, duplicate capabilities and invalid PC grids without getters', () => {
  const bad: unknown[] = []
  const reject = (change: (value: any) => void) => {
    const value = sellingPage()
    change(value)
    bad.push(value)
  }
  reject(value => {
    delete value.pcItems
  })
  reject(value => {
    delete value.sellOffers
  })
  reject(value => {
    delete value.offers
    delete value.pcGold
  })
  reject(value => {
    value.pcItems[0].id = 'owned-food'
    value.sellOffers[0].itemId = 'owned-food'
  })
  reject(value => {
    value.sellOffers[0].itemId = 'owned-food'
  })
  reject(value => {
    value.offers[0].itemId = 'owned-pc-food'
  })
  reject(value => {
    value.sellOffers[0].offerId = OFFER
  })
  reject(value => {
    value.sellOffers.push({ ...value.sellOffers[0] })
  })
  reject(value => {
    value.sellOffers.push({ ...value.sellOffers[0], offerId: 'f'.repeat(32) })
  })
  reject(value => {
    value.pcItems[0] = { ...page().items[1], id: 'owned-pc-gold' }
    value.sellOffers[0].itemId = 'owned-pc-gold'
  })
  for (const price of [-1, 0.5, NaN, 0x80000000])
    reject(value => {
      value.sellOffers[0].price = price
    })
  for (const location of [119, 120, 1000])
    reject(value => {
      value.pcItems[0].inventoryLocation = location
    })
  reject(value => {
    value.pcItems.push({ ...value.pcItems[0], id: 'other-pc-item' })
  })
  reject(value => {
    value.pcItems = [, value.pcItems[0]]
  })
  reject(value => {
    value.sellOffers[0].quantity = 1
  })
  let reads = 0
  reject(value => {
    Object.defineProperty(value, 'pcItems', {
      enumerable: true,
      get() {
        reads++
        return []
      },
    })
  })
  reject(value => {
    Object.defineProperty(value.pcItems, '0', {
      enumerable: true,
      get() {
        reads++
        return {}
      },
    })
  })
  reject(value => {
    Object.defineProperty(value.sellOffers[0], 'price', {
      enumerable: true,
      get() {
        reads++
        return 0
      },
    })
  })
  for (const value of bad) assert.throws(() => readPage(value), { code: 'INVALID_MERCHANT' })
  assert.equal(reads, 0)
})

test('zero-cash Sell sends only its offer, waits for its own publication and permits the retained item to enter stock', async () => {
  const f = fixture(),
    pending = deferred<unknown>(),
    current = () => f.client.merchantState
  f.open(response(1, sellingPage()))
  assert.throws(() => f.merchant.sell(OFFER), { code: 'INVALID_MERCHANT_OFFER' })
  assert.throws(() => f.merchant.buy(SALE), { code: 'INVALID_MERCHANT_OFFER' })
  f.client.authority.sellMerchant = async (...args) => {
    f.calls.push({ type: 'sell-merchant', args })
    f.client.authority.nextId++
    return pending.promise
  }
  const selling = f.merchant.sell(SALE)
  assert.equal(current()!.status, 'pending')
  assert.equal(current()!.items.length, 0)
  for (const key of ['pcItems', 'offers', 'sellOffers', 'pcGold', 'merchantGold'] as const)
    assert.equal(current()![key], undefined)
  assert.throws(() => f.merchant.buy(OFFER), { code: 'BUSY' })
  assert.throws(() => f.merchant.sell(SALE), { code: 'BUSY' })
  assert.throws(() => f.merchant.close(), { code: 'BUSY' })
  assert.deepEqual(f.calls, [{ type: 'sell-merchant', args: ['0', TARGET, TOKEN, SALE, 1] }])
  f.observe(2, { id: 1, type: 'sell-merchant', status: 'completed' })
  const ack = soldPage()
  pending.resolve(response(2, ack))
  await selling
  assert.equal(current()!.status, 'ready')
  assert.equal(current()!.sessionId, NEXT_TOKEN)
  assert.equal(current()!.pcGold, 400)
  assert.equal(current()!.merchantGold, 0)
  assert.equal(current()!.pcItems!.length, 0)
  assert.equal(current()!.sellOffers!.length, 0)
  assert.equal(
    current()!.items.some(item => item.id === 'owned-pc-food'),
    true,
  )
  ack.items[0]!.label = 'Mutated late ACK'
  ack.pcItems!.push(sellingPage().pcItems![0]!)
  assert.equal(current()!.items[0]!.label, 'Owned food')
  assert.equal(current()!.pcItems!.length, 0)
  assert.throws(() => f.merchant.sell(SALE), { code: 'INVALID_MERCHANT_OFFER' })
  f.client.authority.closeMerchant = async (...args) => {
    f.calls.push({ type: 'close-merchant', args })
    return response(2, closed(NEXT_TOKEN))
  }
  await f.merchant.close()
  assert.deepEqual(f.calls[1]!.args, ['0', TARGET, NEXT_TOKEN])
})

test('buying from a two-sided page preserves separately validated PC rows and sale capabilities', async () => {
  const f = fixture()
  f.open(response(1, sellingPage()))
  f.client.authority.buyMerchant = async () =>
    response(2, { ...purchasedPage(), pcItems: sellingPage().pcItems, sellOffers: sellingPage().sellOffers })
  await f.merchant.buy(OFFER)
  assert.equal(f.client.merchantState!.pcItems![0]!.id, 'owned-pc-food')
  assert.equal(f.client.merchantState!.sellOffers![0]!.price, 0)
  assert.equal(
    f.client.merchantState!.items.some(item => item.id === 'owned-food'),
    false,
  )
})

test('a sale cannot adopt a buy or close publication, or a later mutation retaining its own command', async () => {
  for (const variant of ['buy', 'close', 'other-id', 'later'] as const) {
    const f = fixture(),
      pending = deferred<unknown>()
    f.open(response(1, sellingPage()))
    f.client.authority.sellMerchant = async () => {
      f.client.authority.nextId++
      return pending.promise
    }
    const selling = f.merchant.sell(SALE),
      own = { id: 1, type: 'sell-merchant', status: 'completed' }
    f.observe(
      2,
      variant === 'buy' || variant === 'close'
        ? { ...own, type: `${variant}-merchant` }
        : variant === 'other-id'
          ? { ...own, id: 99 }
          : own,
    )
    if (variant === 'later') f.observe(3, own)
    pending.resolve(response(2, soldPage()))
    await assert.rejects(selling, { code: 'MERCHANT_SUPERSEDED' })
    assert.equal(f.client.merchantState!.status, 'stale', variant)
    assert.equal(f.client.merchantState!.items.length, 0)
    assert.equal(f.client.merchantState!.pcItems, undefined)
    assert.equal(f.client.merchantState!.sellOffers, undefined)
    assert.equal(f.merchant.busy, false)
  }
})

test('only fresh authoritative unchanged rejection preserves both private sale and stock lists for manual retry', async () => {
  const f = fixture()
  f.open(response(1, sellingPage(10)))
  let calls = 0
  f.client.authority.sellMerchant = async () => {
    calls++
    throw Object.assign(new Error('Sale refused.'), { merchantUnchanged: true, revision: 1 })
  }
  await assert.rejects(f.merchant.sell(SALE), /Sale refused/)
  assert.equal(calls, 1)
  assert.equal(f.client.merchantState!.status, 'ready')
  assert.equal(f.client.merchantState!.items.length, 2)
  assert.equal(f.client.merchantState!.pcItems!.length, 1)
  assert.equal(f.client.merchantState!.sellOffers![0]!.price, 10)
  assert.equal(f.client.merchantState!.pcGold, 400)
  f.client.authority.sellMerchant = async () => {
    calls++
    return response(2, soldPage(10))
  }
  await f.merchant.sell(SALE)
  assert.equal(calls, 2)
  assert.equal(f.client.merchantState!.pcGold, 410)
  assert.equal(f.client.merchantState!.merchantGold, 407)
})

test('uncertain zero-price sale clears both sides and balances without retry and leaves only exact Close', async () => {
  const f = fixture()
  f.open(response(1, sellingPage()))
  let calls = 0
  f.client.authority.sellMerchant = async () => {
    calls++
    throw new Error('Sale ACK timed out')
  }
  await assert.rejects(f.merchant.sell(SALE), /Sale ACK timed out/)
  assert.equal(calls, 1)
  assert.equal(f.client.merchantState!.status, 'rejected')
  assert.equal(f.client.merchantState!.items.length, 0)
  for (const key of ['pcItems', 'offers', 'sellOffers', 'pcGold', 'merchantGold'] as const)
    assert.equal(f.client.merchantState![key], undefined)
  assert.throws(() => f.merchant.sell(SALE), { code: 'MERCHANT_SUPERSEDED' })
  assert.equal(calls, 1)
  await f.merchant.close()
  assert.deepEqual(f.calls[0]!.args, ['0', TARGET, TOKEN])
})

test('invalid sale ACKs and departed owner generations cannot restore PC rows or a consumed offer', async () => {
  for (const change of [
    (value: any) => {
      value.sessionId = TOKEN
    },
    (value: any) => {
      value.stockId = 'other-stock'
    },
    (value: any) => {
      value.targetId = 'other-speaker'
    },
    (value: any) => {
      value.pcItems = sellingPage().pcItems
      value.items = page().items
    },
    (value: any) => {
      delete value.pcItems
      delete value.sellOffers
    },
    (value: any) => {
      value.offers = [{ offerId: SALE, itemId: 'owned-pc-food', price: 1 }]
    },
  ]) {
    const f = fixture(),
      ack = soldPage()
    change(ack)
    f.open(response(1, sellingPage()))
    f.client.authority.sellMerchant = async () => response(2, ack)
    await assert.rejects(f.merchant.sell(SALE), { code: 'INVALID_MERCHANT' })
    assert.equal(f.client.merchantState!.items.length, 0)
    assert.equal(f.client.merchantState!.pcItems, undefined)
  }
  for (const kind of ['dispose', 'map', 'scripts', 'actor', 'mutation-marker'] as const) {
    const f = fixture(),
      pending = deferred<unknown>()
    f.open(response(1, sellingPage()))
    f.client.authority.sellMerchant = async () => pending.promise
    const selling = f.merchant.sell(SALE)
    if (kind === 'dispose') f.merchant.dispose()
    else if (kind === 'mutation-marker') f.observe(2)
    else {
      if (kind === 'map') f.client.authorityState.mapEpoch!++
      if (kind === 'scripts') f.client.authorityState.scriptEpoch!++
      if (kind === 'actor') f.client.player.id = 'departed-player'
      f.merchant.observe(f.client.authorityState, {})
    }
    if (kind === 'mutation-marker')
      pending.reject(Object.assign(new Error('Stale failure'), { merchantUnchanged: true, revision: 2 }))
    else pending.resolve(response(2, soldPage()))
    await assert.rejects(selling)
    assert.equal(f.client.merchantState?.status === 'ready', false)
    assert.equal(f.client.merchantState?.pcItems, undefined)
    assert.equal(f.client.merchantState?.sellOffers, undefined)
  }
})

test('sell transport submits only opaque intention and rejects old-protocol, mismatched-map and replayed unchanged markers', async () => {
  const sent: Record<string, unknown>[] = [],
    client = new Client({ protocolVersion: AUTHORITY_PROTOCOL_VERSION } as any, { onSnapshot() {}, onError() {} })
  client.snapshot = { mapId: 'Owned', mapEpoch: 3 } as any
  let reply: any
  client.socket = {
    connected: true,
    timeout: () => ({
      emitWithAck: async (_name: string, intention: Record<string, unknown>) => {
        sent.push(intention)
        return reply
      },
    }),
  } as any
  const rejection = () => ({
    ok: false,
    version: AUTHORITY_PROTOCOL_VERSION,
    id: client.nextId,
    code: 'MERCHANT_REJECTED',
    message: 'No room.',
    revision: 1,
    merchantUnchanged: true,
    mapId: 'Owned',
    mapEpoch: 3,
  })
  reply = rejection()
  await assert.rejects(
    client.sellMerchant('0', TARGET, TOKEN, SALE, 1),
    (error: any) => error.merchantUnchanged === true,
  )
  assert.deepEqual(sent[0], {
    version: AUTHORITY_PROTOCOL_VERSION,
    id: 1,
    actorId: '0',
    type: 'sell-merchant',
    targetId: TARGET,
    sessionId: TOKEN,
    offerId: SALE,
    expectedRevision: 1,
    mapEpoch: 3,
  })
  for (const changed of [{ version: 10 }, { id: 1 }, { mapId: 'Other' }, { mapEpoch: 4 }, { revision: undefined }]) {
    reply = { ...rejection(), ...changed }
    await assert.rejects(
      client.sellMerchant('0', TARGET, TOKEN, SALE, 1),
      (error: any) => error.merchantUnchanged !== true,
    )
  }
  assert.equal(sent.length, 6, 'each attempt requires an explicit call, never a transport retry')
})

test('announced native Walk and Run revoke an open merchant capability while Stand retains its page', () => {
  for (const mode of ['walk', 'run'] as const) {
    const f = fixture()
    f.open()
    const actor: SessionActor = { movement: null, sourcePose: { direction: 4, screenOffset: [9, -3], animation: null } }
    f.merchant.observe(f.client.authorityState, actor)
    assert.equal(f.client.merchantState?.status, 'ready', 'a standing source offset is not movement')
    actor.sourcePose = {
      direction: 4,
      screenOffset: [9, -3],
      animation: { mode, frame: 1, frameDurationMs: 58, elapsedFrameMs: 0 },
    }
    f.merchant.observe(f.client.authorityState, actor)
    const after = f.client.merchantState as MerchantState
    assert.equal(after.status, 'stale')
    assert.equal(after.sessionId, undefined)
    assert.deepEqual(after.items, [])
    assert.equal(f.calls.length, 0, 'motion invalidation sends no automatic merchant command')
    f.merchant.dispose()
  }
})
