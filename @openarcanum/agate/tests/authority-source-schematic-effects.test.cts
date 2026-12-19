// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in genuine Source scenes. Run one named scenario per fresh bounded process.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const job = () => new Promise<void>(resolve => setImmediate(resolve))
const canonical = (v: any): any =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map(k => [k, canonical(v[k])]),
        )
      : v
const sections = (v: any) =>
  Object.fromEntries(
    Object.keys(v)
      .filter(k => k !== 'savedAt')
      .sort()
      .map(k => [
        k,
        crypto
          .createHash('sha256')
          .update(JSON.stringify(canonical(v[k])))
          .digest('hex'),
      ]),
  )
const failure = (e: unknown): unknown =>
  e instanceof Error
    ? { message: e.message, stack: e.stack, ...(e.cause ? { cause: failure(e.cause) } : {}) }
    : String(e)

for (const scenario of ['full-grid', 'destroy-hooks', 'hook-fault', 'restore'])
  test('Source schematic effects ' + scenario, {
    skip: process.env.OPENARCANUM_SOURCE_SCHEMATICS !== '1',
    timeout: 270000,
  }, async t => {
    const report: any = {
        completed: false,
        scope:
          'Genuine Source Pc16086 and original Healing Salve recipe2000. Full native grid and owned hooks on genuine physical ingredient slots. No placed campaign script, all-recipe or Wine presentation parity claim.',
        timings: [],
      },
      diagnostics: string[] = []
    let server: any, client: any, releaseOwned: (() => void) | undefined, temporary: string | undefined
    try {
      const wall = performance.now()
      t.mock.method(performance, 'now', () => wall)
      const api = require(path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_API!)),
        input = process.env.OPENARCANUM_SOURCE_SCHEMATICS_CHECKPOINT
      assert.equal(!!input, scenario === 'restore')
      temporary = fs.mkdtempSync(path.resolve('local-tmp/schematic-effects-'))
      server = api.createAuthorityServer({
        dataPath: path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_DATA!),
        scriptManifestPath: path.resolve(process.env.OPENARCANUM_SOURCE_SCHEMATICS_SCRIPTS!),
        checkpointPath: path.join(temporary, 'checkpoint.json'),
        mapId: 'Arcanum1-024-fixed',
        port: 0,
        tickMs: 1000,
        soundDirectory: path.resolve('local-data/sound-schemes-v2'),
        pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
        nativeCombat: {
          profile: 'declared-source-native-combat-v1',
          actorId: 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json',
        },
      })
      const session = await server.start()
      clearInterval(server.timer)
      server.timer = null
      client = new api.AuthorityClient(
        { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
        {
          onSnapshot() {},
          onError(e: unknown) {
            diagnostics.push(String(e))
          },
        },
      )
      await client.start()
      assert.equal((await client.pause('0')).ok, true)
      await job()
      const timed = <T,>(phase: string, body: () => T): T => {
          const start = process.hrtime.bigint()
          try {
            return body()
          } finally {
            report.timings.push({ phase, ms: Number(process.hrtime.bigint() - start) / 1e6 })
          }
        },
        current = () => timed('snapshot', () => server.createCheckpoint()),
        inventory = async () => {
          const r = await client.inventory('0')
          assert.equal(r.ok, true)
          return r.result
        },
        schematics = async () => {
          const r = await client.schematics('0')
          assert.equal(r.ok, true)
          return r.result
        },
        mutate = async (fn: () => Promise<any>) => {
          await client.resume('0')
          try {
            return await fn()
          } finally {
            await client.pause('0')
            await job()
            server.assertHealthyWorld()
          }
        },
        commit = (body: any) => {
          const tx = server.scripts.engine.prepareDraft(body)
          tx.commit()
          tx.flushEffects()
          assert.deepEqual(tx.publicationErrors, [])
          server.publish()
        },
        restore = async (saved: any) => {
          await server.checkpointStore.write(saved)
          const id = client.socket.id,
            result = await client.load('0')
          assert.equal(result.ok, true)
          assert.equal(result.status, 'completed')
          assert.equal(result.result.kind, 'load')
          assert.equal(client.socket.id, id)
          await job()
          await inventory()
          assert.deepEqual(sections(current()), sections(saved))
          await job()
          report.publicLoadSameConnection = true
        },
        physical = (id: string) => {
          const v = server.ownership.itemView(id)
          assert.ok(v)
          assert.equal(v.entity.sourcePath, id)
          return {
            id,
            parent: v.parent,
            destroyed: v.destroyed,
            prototype: v.entity.base.prototype,
            map: v.entity.map.id,
            location: [v.entity.base.location.x, v.entity.base.location.y],
          }
        },
        at = [server.player.base.location.x, server.player.base.location.y],
        fillerTemplate = server.originalInventoryRecipeContent.templates.find(
          (r: any) =>
            r.type === 'Food' &&
            ![10059, 10061, 10062].includes(r.basicPrototypeId) &&
            r.footprint.columns === 1 &&
            r.footprint.rows === 1 &&
            r.weight.base <= 1 &&
            !r.slots['4']?.scriptId,
        )
      const validate = server.validateCheckpoint,
        apply = server.applyCheckpoint
      server.validateCheckpoint = function (...args: any[]) {
        return timed('validateRestore', () => validate.apply(this, args))
      }
      server.applyCheckpoint = function (...args: any[]) {
        return timed('applyRestore', () => apply.apply(this, args))
      }
      if (input) {
        const saved = JSON.parse(fs.readFileSync(input, 'utf8'))
        await restore(saved)
        report.freshRestoreSections = 54
        // The native ground projection uses template metadata; compare actual
        // retained allocations rather than inferring placement from wire labels.
        const ground = server.ownership.groundItems().filter((r: any) => physical(r.id).prototype === 10079)
        assert.ok(ground.length > 0)
        report.restoredGroundProducts = ground.length
        const held = (await inventory()).items.filter((r: any) => r.prototypeId === 10079)
        assert.equal(ground.length + held.length, 5)
        for (const item of ground) {
          const p = physical(item.id)
          assert.equal(p.parent, null)
          assert.equal(p.destroyed, false)
          assert.deepEqual(p.location, at)
        }
        assert.ok(fillerTemplate)
        const removable = (await inventory()).items.find((r: any) => r.prototypeId === fillerTemplate.prototypeId)
        assert.ok(removable, 'ordinary filler remains available to free inventory cells')
        await mutate(() => client.drop('0', removable.id, server.revision))
        const afterDrop = physical(ground[0].id)
        report.productAfterFreeingCell = afterDrop
        let picked: any
        if (afterDrop.parent === null) picked = await mutate(() => client.pickup('0', ground[0].id, server.revision))
        else {
          // Ordinary466E50 drop can collect nearby loose items into a real junk
          // pile. Follow its actual new holder instead of sending a stale Pickup.
          assert.notEqual(afterDrop.parent, server.player.sourcePath)
          const state = server.ownership.nativeContainerState(afterDrop.parent),
            owner = server.ownership.inventoryOwnerView(afterDrop.parent)
          assert.ok(state && !state.destroyed)
          assert.equal(owner.entity.base.prototype, 3043)
          assert.ok(owner.entries.some((r: any) => r.id === ground[0].id))
          const inspected = await mutate(() => client.inspect('0', afterDrop.parent))
          assert.equal(inspected.ok, true)
          picked = await mutate(() => client.take('0', afterDrop.parent, ground[0].id, server.revision))
          report.nativeDropCollectedGroundProductIntoJunkPile = true
        }
        assert.equal(picked.ok, true)
        assert.equal(physical(ground[0].id).parent, server.player.sourcePath)
        const recovered = (await inventory()).items.filter((r: any) => r.prototypeId === 10079)
        assert.equal(recovered.length, 5)
        assert.equal(new Set(recovered.map((r: any) => r.id)).size, 5)
        report.recoveredProductIds = recovered.map((r: any) => r.id)
        report.freshServerCanRecoverGroundProduct = true
        assert.equal((await schematics()).rows.find((r: any) => r.id === 2000).canCraft, false)
      } else {
        await mutate(() => client.learnDiscipline('0', 'herbology', server.revision))
        const ingredients: string[] = []
        commit((draft: any) => {
          for (const basic of [10061, 10062])
            ingredients.push(server.itemBirths.create(basic, 'Arcanum1-024-fixed', at, draft))
        })
        await job()
        for (const id of ingredients) await mutate(() => client.pickup('0', id, server.revision))
        let fillers: string[] = [],
          refusedId: string | undefined
        if (scenario === 'full-grid') {
          // Populate the actual native grid through real creation and transfer.
          // No forged item rectangles, inventory cells or forced insertion policy.
          assert.ok(fillerTemplate)
          report.fillerBasicPrototype = fillerTemplate.basicPrototypeId
          report.fillerFootprint = fillerTemplate.footprint
          const output = server.originalInventoryRecipeContent.templates.find((r: any) => r.basicPrototypeId === 10059)
          assert.deepEqual(output.footprint, { columns: 1, rows: 1 })
          report.productFootprint = output.footprint
          for (let batch = 0; batch < 16 && !refusedId; batch++) {
            commit((draft: any) => {
              for (let count = 0; count < 8; count++) {
                const id = server.itemBirths.create(fillerTemplate.basicPrototypeId, 'Arcanum1-024-fixed', at, draft),
                  result = server.nativeItemTransfers.transfer(id, server.player.sourcePath, draft, {
                    scriptId: 'owned:schematic-effects-setup',
                    attacheeId: '0',
                    triggererId: '0',
                    playerId: '0',
                  })
                if (!result.ok) {
                  assert.equal(result.reason, 'cannot-insert')
                  assert.equal(result.code, 2)
                  refusedId = id
                  break
                }
                fillers.push(id)
              }
            })
            await job()
          }
          assert.ok(refusedId, 'real native grid must reach a bounded ordinary refusal')
          assert.equal(physical(refusedId!).parent, null)
          report.fillers = fillers.length
          report.fullGridRefusal = true
        } else {
          const engine = server.scripts.engine,
            resolve = engine.resolver.resolve,
            owned = 'owned:schematic-ingredient-hooks'
          let fault = scenario === 'hook-fault'
          const definition = api.defineScript({
            id: owned,
            name: 'Owned ingredient Destroy hooks',
            realm: 'server',
            entryPoints: {
              0: (ctx: any) => {
                if (!ctx.attachment.id.endsWith('#2')) {
                  ctx.game.changeScript(ctx.attachee, 2, owned)
                  return api.flow.runDefault()
                }
                ctx.attachment.counter(0).value++
                if (fault && ctx.attachee.id === ingredients[1]) throw Error('owned second ingredient fault')
                return api.flow.skipDefault()
              },
              1: (ctx: any) => {
                ctx.game.changeScript(ctx.attachee, 2, null)
                return api.flow.runDefault()
              },
            },
          })
          engine.resolver.resolve = function (id: string, ...args: any[]) {
            return id === owned ? definition : resolve.call(this, id, ...args)
          }
          releaseOwned = () => {
            engine.resolver.resolve = resolve
          }
          commit((draft: any) => {
            for (const id of ingredients)
              draft.invoke({ scriptId: owned, entryLine: 0, attacheeId: id, triggererId: '0', playerId: '0' })
          })
          await job()
          const before = current()
          await job()
          if (fault) {
            await assert.rejects(
              mutate(() => client.craft('0', 2000, server.revision)),
              /owned second ingredient fault/,
            )
            assert.deepEqual(sections(current()), sections(before))
            await job()
            report.scriptFaultUndoSections = 54
            fault = false
          }
          report.hookDefinition = owned
        }
        const beforeCharacter = (await client.character('0')).result,
          baseline = current()
        await job()
        assert.equal((await schematics()).rows.find((r: any) => r.id === 2000).canCraft, true)
        const response = await mutate(() => client.craft('0', 2000, server.revision))
        assert.equal(response.result.outputs.length, 5)
        assert.equal(new Set(response.result.outputs).size, 5)
        const products = response.result.outputs.map(physical),
          ground = products.filter((r: any) => r.parent === null),
          held = products.filter((r: any) => r.parent === server.player.sourcePath)
        assert.equal(ground.length + held.length, 5)
        assert.ok(products.every((r: any) => !r.destroyed && r.prototype === 10079 && r.map === 'Arcanum1-024-fixed'))
        assert.deepEqual((await client.character('0')).result, beforeCharacter)
        if (scenario === 'full-grid') {
          assert.ok(ground.length > 0, 'native refusal leaves crafted output on the ground')
          for (const p of ground) assert.deepEqual(p.location, at)
          for (const id of ingredients) assert.equal(physical(id).destroyed, true)
          assert.equal(response.result.inventory.items.filter((r: any) => r.prototypeId === 10079).length, held.length)
          const actualGround = new Set(server.ownership.groundItems().map((r: any) => r.id))
          for (const p of ground) assert.ok(actualGround.has(p.id))
          report.groundProducts = ground.length
          report.heldProducts = held.length
          report.ingredientsDestroyed = 2
        } else {
          for (const id of ingredients) {
            const p = physical(id)
            assert.equal(p.destroyed, false)
            assert.equal(p.parent, server.player.sourcePath)
          }
          assert.equal((await schematics()).rows.find((r: any) => r.id === 2000).canCraft, true)
          // The four native attachment counters are part of the saved physical slot,
          // not mutable prototype data or a discarded direct-call attachment.
          const saved = current()
          await job()
          report.hookCounters = ingredients.map(id => {
            const before = baseline.scripts.engine.attachments[id + '#2'],
              after = saved.scripts.engine.attachments[id + '#2']
            assert.equal(after.scriptId, report.hookDefinition)
            assert.equal(after.flags, before.flags)
            assert.deepEqual(after.counters, [before.counters[0] + 1, ...before.counters.slice(1)])
            return { id, before: before.counters, after: after.counters }
          })
          report.destroyVetoRetainsBothIngredients = true
          report.vetoEffectsCommit = true
        }
        const saved = current()
        await job()
        assert.equal(saved.version, 81)
        assert.equal(Object.keys(sections(saved)).length, 54)
        if (process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT && scenario === 'full-grid') {
          report.checkpoint = process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT.replace(/\.json$/, '.checkpoint.json')
          fs.writeFileSync(report.checkpoint, JSON.stringify(saved, null, 2) + '\n', { flag: 'wx' })
        }
        const beforeProducts = products.map((p: any) => ({ ...p }))
        await restore(saved)
        assert.deepEqual(response.result.outputs.map(physical), beforeProducts)
        report.sameRestoreSections = 54
        report.products = 5
        report.noCharacterPointOrExpertiseDebit = true
      }
      assert.deepEqual(diagnostics, [])
      server.assertHealthyWorld()
      report.completed = true
      report.scenario = scenario
      report.versions = { world: 81, protocol: api.AUTHORITY_PROTOCOL_VERSION, rules: api.CHECKPOINT_RULES_VERSION }
    } catch (e) {
      report.error = failure(e)
      throw e
    } finally {
      client?.close()
      let cleanup: unknown
      try {
        if (server) {
          await server.stop()
          assert.equal(server.world.entityManager.entities.size, 0)
          assert.equal(server.assetLoader.archives.length, 0)
          assert.equal(server.timer, null)
        }
        report.cleanTeardown = true
      } catch (e) {
        cleanup = e
        report.cleanupError = failure(e)
      }
      releaseOwned?.()
      if (temporary) fs.rmSync(temporary, { recursive: true, force: true })
      report.diagnostics = diagnostics
      t.diagnostic(JSON.stringify(report))
      if (process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT)
        fs.writeFileSync(process.env.OPENARCANUM_SOURCE_SCHEMATICS_REPORT, JSON.stringify(report, null, 2) + '\n', {
          flag: 'wx',
        })
      if (cleanup && !report.error) throw cleanup
    }
  })
