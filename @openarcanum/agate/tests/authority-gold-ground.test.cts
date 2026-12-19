// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createAuthorityGoldWorld } =
  require('./fixtures/authority-gold-world.cts') as import('./fixtures/authority-gold-world.cts').AuthorityGoldWorldFixtures
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents: `export {default as AuthorityGold} from './server/authority/AuthorityGold';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityOriginalItemDecay} from './server/authority/AuthorityOriginalItemDecay';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement';
    export {captureOriginalItemBirthTerrain} from './server/authority/OriginalItemBirthTerrain';
    export * from './server/trade/OriginalInventoryGrid'; export {default as Manager} from './shared/entity/Manager';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine'; export {flow,defineScript} from './shared/scripting/ScriptApi'; export {default as Location} from './shared/Location';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-native-gold-ground.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext, pendingTravel = false) {
  const f = await createAuthorityGoldWorld(api, {
    sourceGrid: true,
    merchantGold: null,
    ...(pendingTravel
      ? {
          prepareTeleports() {
            assert.fail('mixed Gold must reject before travel preparation')
          },
        }
      : {}),
  })
  const decay = new api.AuthorityOriginalItemDecay({
    ownership: f.ownership,
    lifecycle: f.lifecycle,
    gold: f.gold,
    initialProcessCount: 1,
    editor: false,
    clockIdentity: 'owned-native-gold-ground-zero-origin-v1',
    dateTime(draft: Draft) {
      const ms = draft.gameClockMs()
      return { days: Math.floor(ms / 86400000), milliseconds: ms % 86400000 }
    },
    assertDraft(draft: Draft) {
      f.engine.assertDraft(draft)
    },
  })
  t.after(() => {
    decay.dispose()
    f.engine.dispose()
    f.gold.clear()
    f.ownership.clear()
  })
  const decayHost = (draft: Draft) => ({
    cancelDecay: (id: string) => {
      decay.cancel(id, draft)
    },
    scheduleDecay: (id: string, delay: number) => {
      decay.schedule(id, delay, draft)
    },
  })
  // This owned fixture proves the empty branch against ALL actual registered
  // and journal actors. It does not substitute for the Source7 native query /
  // junk-pile host acceptance. Reached nonempty branches deliberately refuse.
  const groundHost = (draft: Draft) => {
    const actors = () => {
      const rows = new Map<string, any>([...f.manager.entities.values()].map((entity: any) => [entity.id, entity]))
      for (const operation of f.ownership.itemSpatialPlan(draft).operations)
        rows.set(operation.actor.id, operation.actor)
      return [...rows.values()]
    }
    const at = (point: readonly number[], mask: number) =>
      actors()
        .filter(entity => {
          const names = [
            'Wall',
            'Portal',
            'Container',
            'Scenery',
            'Projectile',
            'Weapon',
            'Ammo',
            'Armor',
            'Gold',
            'Food',
            'Scroll',
            'Key',
            'KeyRing',
            'Written',
            'Generic',
            'Pc',
            'Npc',
            'Trap',
          ]
          const type = names.indexOf(entity.base.type),
            view = f.ownership.itemView(entity.sourcePath, draft)
          const location = view?.location ?? [entity.base.location.x, entity.base.location.y]
          return (
            type >= 0 &&
            (mask & (2 ** type)) !== 0 &&
            entity.map === f.map &&
            !(view?.destroyed ?? entity.base.flags.has('Destroyed')) &&
            !(view?.projectedInventory ?? entity.base.flags.has('Inventory')) &&
            location[0] === point[0] &&
            location[1] === point[1]
          )
        })
        .map(entity => entity.sourcePath)
    return {
      mapId: f.map.id,
      executionFlags: () => 0,
      defer() {
        throw Error('owned single-player drop cannot defer')
      },
      queryContainers(point: readonly number[], mask: number) {
        const rows = at(point, mask)
        assert.equal(rows.length, 0)
        return rows
      },
      groundItems(point: readonly number[], mask: number) {
        const rows = at(point, mask)
        assert.equal(rows.length, 0)
        return rows
      },
      basicPrototype() {
        throw Error('owned empty world has no Container')
      },
      freeSlot() {
        throw Error('owned empty world has no Container grid')
      },
      create() {
        throw Error('owned empty world must not create a junk pile')
      },
      directInsert() {
        throw Error('owned empty world has no direct Container insertion')
      },
      transfer() {
        throw Error('owned empty world has no earlier ground items')
      },
      ...decayHost(draft),
    }
  }
  return { ...f, decay, decayHost, groundHost }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}
function queued(f: any) {
  return f.engine
    .snapshot()
    .scheduled.filter((row: any) => row.event.kind === 'original-item-decay')
    .map((row: any) => ({ dueMs: row.dueMs, id: row.event.holderId }))
}

test('native partial Gold drop creates a distinct ground pile and pickup freshly merges into retained source with real decay', async t => {
  const f = await fixture(t)
  let drop: any,
    pickup: any,
    prefix: string[] = []
  const originalGridReview = f.originalGrid.validateOwnership,
    ownerChecks: boolean[] = []
  f.originalGrid.validateOwnership = (
    snapshot: any,
    records: ReadonlyMap<string, any>,
    owners?: ReadonlyMap<string, any>,
  ) => {
    ownerChecks.push(
      owners instanceof Map &&
        owners.get('16086.json')?.entity === f.actor &&
        owners.get('merchant')?.entity === f.merchant,
    )
    return originalGridReview(snapshot, records)
  }
  commit(
    f.prepare((draft: Draft) => {
      drop = f.gold.dropToGround('pc-gold', '0', 3, draft, f.invocation, f.groundHost(draft))
      prefix = f.ownership
        .itemSpatialPlan(draft)
        .operations.filter((row: any) => row.actor.id === drop.droppedId)
        .map((row: any) => row.kind)
    }),
  )
  assert.equal(drop.sourceId, 'pc-gold')
  assert.equal(drop.quantity, 3)
  assert.notEqual(drop.droppedId, 'pc-gold')
  assert.equal(drop.heldId, 'pc-gold')
  assert.equal(f.gold.amount('pc-gold'), 7)
  assert.equal(f.actor.critter.goldId, 'pc-gold')
  assert.deepEqual(f.hooks, [])
  const incoming = f.manager.entities.get(drop.droppedId)!
  assert.equal(incoming.item.parent, null)
  assert.equal(incoming.item.invLocation, 0)
  assert.equal(incoming.base.flags.has('Inventory'), false)
  assert.deepEqual(prefix.slice(-2), ['pickup', 'drop'])
  assert.deepEqual(queued(f), [{ dueMs: 172800000, id: drop.droppedId }])
  // Keep the actual drop's native two-day assertion above. This independent
  // owned short-delay rearm occurs while the pile is LIVE, retaining its ID;
  // it avoids either clock injection or thousands of capped advance calls.
  commit(
    f.prepare((draft: Draft) => {
      f.decay.schedule(drop.droppedId, 1, draft)
    }),
  )
  assert.deepEqual(queued(f), [{ dueMs: 1, id: drop.droppedId }])
  f.setHook((point: number, id: string, draft: Draft) => {
    if (point === 21) {
      assert.equal(id, drop.droppedId)
      assert.equal(f.ownership.itemView(id, draft)!.parent, null)
      assert.equal(f.gold.amount('pc-gold', draft), 10)
    }
    return true
  })
  commit(
    f.prepare((draft: Draft) => {
      pickup = f.gold.pickupFromGround(drop.droppedId, '0', draft, f.invocation, f.decayHost(draft))
    }),
  )
  assert.equal(pickup.ok, true)
  assert.equal(pickup.gold.heldId, 'pc-gold')
  assert.equal(pickup.gold.merged, true)
  assert.equal(pickup.gold.quantity, 3)
  assert.equal(f.gold.amount('0'), 10)
  assert.equal(f.ownership.isDestroyed(drop.droppedId), true)
  assert.equal(f.actor.critter.inventory.length, 1)
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [4, 21, 2],
  )
  // In this no-active-animation fixture468010 ignores Destroyed and the merge
  // left parent NULL, so468110 does NOT cancel the already retained ID timer.
  assert.deepEqual(queued(f), [{ dueMs: 1, id: drop.droppedId }])
  const afterMerge = f.save()
  commit(f.engine.prepareAdvance(0.125)) // Actual scheduler: one game millisecond.
  assert.equal(f.engine.snapshot().clockMs, 1)
  assert.deepEqual(queued(f), [])
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [4, 21, 2],
    'the due tombstone timer consumes without a second Destroy2',
  )
  assert.deepEqual(f.save(), afterMerge)
  assert.equal(ownerChecks.length > 0, true)
  assert.equal(ownerChecks.every(Boolean), true)
})
test('full native drop and merge preserve both high-level Destroy2 veto fallthroughs without conserving-policy rejection', async t => {
  const f = await fixture(t)
  let drop: any, pickup: any
  f.setHook((point: number) => point !== 2)
  commit(
    f.prepare((draft: Draft) => {
      drop = f.gold.dropToGround('pc-gold', '0', 10, draft, f.invocation, f.groundHost(draft))
    }),
  )
  assert.equal(drop.heldId, 'pc-gold')
  assert.equal(drop.source.destroyed, false)
  assert.equal(f.gold.amount('pc-gold'), 10)
  assert.equal(f.gold.amount(drop.droppedId), 10)
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [2],
  )
  f.hooks.length = 0
  commit(
    f.prepare((draft: Draft) => {
      pickup = f.gold.pickupFromGround(drop.droppedId, '0', draft, f.invocation, f.decayHost(draft))
    }),
  )
  assert.equal(pickup.gold.merged, true)
  assert.equal(f.gold.amount('pc-gold'), 20)
  assert.equal(f.ownership.isDestroyed(drop.droppedId), false)
  assert.equal(f.ownership.itemView(drop.droppedId)!.parent, null)
  assert.equal(f.gold.amount(drop.droppedId), 10)
  assert.equal(f.manager.entities.get(drop.droppedId)!.item.invLocation, 0)
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [4, 21, 2],
  )
  assert.deepEqual(
    queued(f),
    [{ dueMs: 172800000, id: drop.droppedId }],
    'eligible veto survivor retains its real timer',
  )
})
test('full native drop clears cache before Remove28 and no-stack pickup maps the new identity; fresh Gold restore retains it', async t => {
  const f = await fixture(t)
  let drop: any, pickup: any
  f.setHook((point: number, _id: string, draft: Draft) => {
    if (point === 28) assert.equal(f.gold.recipientPile('0', draft), null)
    return true
  })
  commit(
    f.prepare((draft: Draft) => {
      drop = f.gold.dropToGround('pc-gold', '0', 10, draft, f.invocation, f.groundHost(draft))
    }),
  )
  assert.equal(f.actor.critter.goldId, null)
  assert.equal(f.ownership.isDestroyed('pc-gold'), true)
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [2, 28],
  )
  const groundSave = f.save(),
    freshGround = await fixture(t)
  freshGround.restore(groundSave)
  assert.equal(freshGround.ownership.itemView(drop.droppedId)!.parent, null)
  assert.equal(freshGround.gold.amount(drop.droppedId), 10)
  f.hooks.length = 0
  commit(
    f.prepare((draft: Draft) => {
      pickup = f.gold.pickupFromGround(drop.droppedId, '0', draft, f.invocation, f.decayHost(draft))
    }),
  )
  assert.equal(pickup.gold.merged, false)
  assert.equal(pickup.gold.heldId, drop.droppedId)
  assert.equal(f.actor.critter.goldId, drop.droppedId)
  assert.deepEqual(
    f.actor.critter.inventory.map((row: any) => ({ id: row.id, slot: row.slot })),
    [{ id: drop.droppedId, slot: 0 }],
  )
  assert.deepEqual(
    f.hooks.map(row => row.point),
    [4, 21],
  )
  assert.deepEqual(queued(f), [])
  const saved = f.save(),
    fresh = await fixture(t)
  fresh.restore(saved)
  assert.equal(fresh.actor.critter.goldId, drop.droppedId)
  assert.equal(fresh.gold.amount('0'), 10)
  assert.equal(fresh.ownership.isDestroyed('pc-gold'), true)
  assert.deepEqual(fresh.save(), saved)
})
test('native Gold late failure rolls registration, currency, ownership, spatial flags and decay back before exact retry', async t => {
  const f = await fixture(t),
    before = f.save(),
    script = f.engine.snapshot(),
    registry = f.manager.entities,
    pools = f.poolUsed()
  let rejected: any, drop: any
  const tx = f.prepare((draft: Draft) => {
    drop = f.gold.dropToGround('pc-gold', '0', 4, draft, f.invocation, f.groundHost(draft))
    rejected = f.ownership.itemView(drop.droppedId, draft)!.entity
  }, true)
  assert.throws(() => tx.commit(), /late Gold integration failure/)
  assert.equal(f.manager.entities === registry, true)
  assert.equal(f.gold.sourceMember(rejected), null)
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.deepEqual(f.poolUsed(), pools)
  assert.equal(f.notifications.length, 0)
  commit(
    f.prepare((draft: Draft) => {
      drop = f.gold.dropToGround('pc-gold', '0', 4, draft, f.invocation, f.groundHost(draft))
    }),
  )
  assert.equal(f.gold.amount('0'), 6)
  assert.equal(f.gold.amount(drop.droppedId), 4)
  assert.equal(f.ownership.itemView(drop.droppedId)!.parent, null)
  assert.equal(queued(f).length, 1)
})
test('native Gold requires the bound actual selected pile and real decay capabilities before any birth can publish', async t => {
  const f = await fixture(t),
    before = f.save(),
    pools = f.poolUsed()
  assert.throws(
    () =>
      f.prepare((draft: Draft) => {
        f.gold.dropToGround('wrong-pile', '0', 1, draft, f.invocation, f.groundHost(draft))
      }),
    /requested UI Gold/,
  )
  assert.throws(
    () =>
      f.prepare((draft: Draft) => {
        f.gold.dropToGround('pc-gold', '0', 1, draft, f.invocation, {
          ...f.groundHost(draft),
          scheduleDecay: undefined,
        })
      }),
    /complete ground\/decay host/,
  )
  assert.deepEqual(f.save(), before)
  assert.deepEqual(f.poolUsed(), pools)
  assert.equal(queued(f).length, 0)
})
test('native Gold ownership continuations reject reciprocal held items and unminted Container enrollment', async t => {
  const f = await fixture(t),
    before = f.save()
  assert.throws(
    () =>
      f.prepare((draft: Draft) => {
        f.ownership.finishPickedItemDrop('pc-gold', '0', { mapId: f.map.id, location: [5, 5] }, draft)
      }),
    /picked Gold continuation/,
  )
  assert.throws(
    () =>
      f.prepare((draft: Draft) => {
        f.ownership.stageNativeGoldInsertion('pc-gold', '16086.json', 0, draft)
      }),
    /exact detached prefix/,
  )
  assert.throws(
    () =>
      f.prepare((draft: Draft) => {
        f.ownership.stageNativeGoldContainerRecipient('merchant', draft)
      }),
    /Unreviewed native Gold Container/,
  )
  assert.equal(f.ownership.isNativeContainerOwner('merchant'), false)
  assert.throws(
    () => f.ownership.isNativeContainerOwner('merchant', { nativeOwners: {}, owners: f.ownership.owners }),
    /Unreviewed native Container universe/,
  )
  assert.deepEqual(f.save(), before)
})

test('native Gold birth and merge reject actual hook-enqueued same-draft holder travel without publishing old-pose writes', async t => {
  for (const point of [2, 28, 4])
    await t.test(`reached hook${point}`, async child => {
      const f = await fixture(child, true)
      f.definitions.set(
        'owned:gold-travel',
        api.defineScript({
          id: 'owned:gold-travel',
          name: 'owned Gold mixed travel',
          realm: 'server',
          entryPoints: {
            0(ctx: import('../dist-types/shared/scripting/ScriptApi').ServerScriptContext) {
              ctx.game.teleport(ctx.attachee!, f.map.id, [6, 5])
            },
          },
        }),
      )
      let droppedId: string | undefined
      if (point === 4)
        commit(
          f.prepare((draft: Draft) => {
            droppedId = f.gold.dropToGround('pc-gold', '0', 3, draft, f.invocation, f.groundHost(draft)).droppedId
          }),
        )
      const before = f.save(),
        script = f.engine.snapshot(),
        registry = f.manager.entities,
        pools = f.poolUsed(),
        notices = f.notifications.length
      let reached = 0
      f.setHook((attachmentPoint: number, _id: string, draft: Draft) => {
        if (attachmentPoint === point) {
          reached++
          draft.invoke({ scriptId: 'owned:gold-travel', attacheeId: '0', playerId: '0' })
        }
        return true
      })
      assert.throws(
        () =>
          f.prepare((draft: Draft) => {
            if (point === 4) f.gold.pickupFromGround(droppedId!, '0', draft, f.invocation, f.decayHost(draft))
            else f.gold.dropToGround('pc-gold', '0', 10, draft, f.invocation, f.groundHost(draft))
          }),
        /current pose without pending travel/,
      )
      assert.equal(reached, 1)
      assert.equal(f.manager.entities === registry, true)
      assert.deepEqual(f.save(), before)
      assert.deepEqual(f.engine.snapshot(), script)
      assert.deepEqual(f.poolUsed(), pools)
      assert.equal(f.notifications.length, notices)
      assert.deepEqual([f.actor.base.location.x, f.actor.base.location.y], [5, 5])
    })
})
