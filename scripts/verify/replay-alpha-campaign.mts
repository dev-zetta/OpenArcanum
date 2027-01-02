// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { fork, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'
import type { AuthoritySnapshot, CommandAck } from '../../@openarcanum/agate/dist-types/client/ClientTypes'
import {
  authorityArgs,
  meleeSeed,
  serve,
  tickMs,
  type AuthorityRequest,
  type AuthorityReply,
} from './alpha-campaign-headless-authority.mts'
import { alphaRegions, alphaSourceProfile } from '../import/alpha-source-profile.mts'

const { town, temple } = alphaRegions
const owner = '0',
  approachStepMs = 100
const root = path.dirname(import.meta.dirname)
const hash = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex')
const entrance = `${town.name}/Sector/1315/1409/Scenery/static-${hash(JSON.stringify([town.name, 1409, 1315, 83]))}.json`
const exit = `${temple.name}/Sector/1/1/Scenery/27848CE5-A764-4660-B979-1A6C6FEC4CC9.json`
type Preset = { opponent: string; spawn: number[]; dagger: string; sogg: string }
type Entry = {
  AuthorityClient: typeof import('../../@openarcanum/agate/dist-types/client/network/AuthorityClient').default
  readCharacterView: typeof import('../../@openarcanum/agate/dist-types/client/CharacterSession').readCharacterView
  readCombatView: typeof import('../../@openarcanum/agate/dist-types/client/ClientCombatTypes').readCombatView
  readCompanions: typeof import('../../@openarcanum/agate/dist-types/client/CompanionSession').readCompanions
  privateItems: typeof import('../../@openarcanum/agate/dist-types/client/PrivateInventory').privateItems
  readEquipmentView: typeof import('../../@openarcanum/agate/dist-types/client/PrivateInventory').readEquipmentView
}
type Phase = 'save' | 'load'

async function runPhase(
  phase: Phase,
  data: string,
  checkpoint: string,
  serverBundle: string,
  clientBundle: string,
  preset: Preset,
) {
  const api = createRequire(import.meta.url)(clientBundle) as Entry
  // Match the desktop authority's Node runtime without starting Electron's GUI.
  const electronNode = createRequire(import.meta.url)('electron') as string
  const authority = fork(import.meta.filename, ['--authority', serverBundle, data, checkpoint], {
    execPath: electronNode,
    execArgv: authorityArgs,
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  })
  const stopped = once(authority, 'exit')
  void stopped.catch(() => {})
  const request = async (input: AuthorityRequest): Promise<AuthorityReply> => {
    assert.ok(authority.connected, 'The headless authority is disconnected')
    const pending = new AbortController()
    const timer = setTimeout(() => pending.abort(Error(`Headless authority timed out during ${input.type}`)), 60_000)
    try {
      const event = once(authority, 'message', { signal: pending.signal })
      const exited = once(authority, 'exit', { signal: pending.signal }).then(([code, signal]) => {
        throw Error(`Authority exited (${signal ?? code})`)
      })
      const sent = new Promise<never>((_resolve, reject) =>
        authority.send(input, error => {
          if (error) reject(error)
        }),
      )
      const [reply] = (await Promise.race([event, exited, sent])) as [AuthorityReply]
      if (reply.error) throw Error(reply.error)
      return reply
    } finally {
      clearTimeout(timer)
      pending.abort()
    }
  }
  let ticks = 0
  const errors: string[] = []
  const { opponent, dagger, sogg } = preset
  let connection: InstanceType<Entry['AuthorityClient']> | undefined
  let succeeded = false
  try {
    const ready = await request({ type: 'start' })
    assert.ok(ready.connection && ready.runtime)
    const client = (connection = new api.AuthorityClient(ready.connection, {
      onSnapshot() {},
      onPosition() {},
      onScriptEyeCandy() {},
      onSpellEyeCandy() {},
      onEyeCandyRemoval() {},
      onOriginalFloatingSpeech() {},
      onError(error) {
        errors.push(error.message)
      },
    }))
    await client.start()
    const state = () => {
      assert.deepEqual(errors, [], 'The headless route logged errors')
      assert.ok(client.snapshot)
      return client.snapshot
    }
    const player = () => state().actors.find(row => row.id === owner)!
    const revision = async (target = state().revision) => {
      for (let attempt = 0; attempt < 100 && state().revision < target; attempt++) await delay(10)
      assert.ok(state().revision >= target, `The socket did not deliver revision ${target}`)
      return state().revision
    }
    const tick = async (elapsedMs = tickMs) => {
      const reply = await request({ type: 'tick', elapsedMs })
      assert.equal(typeof reply.revision, 'number')
      ticks++
      await revision(reply.revision)
    }
    const until = async (
      label: string,
      predicate: () => boolean | Promise<boolean>,
      maxTicks: number,
      elapsedMs = tickMs,
    ) => {
      for (let count = 0; !(await predicate()); count++) {
        assert.ok(count < maxTicks, `${label} did not complete`)
        await tick(elapsedMs)
      }
    }
    const use = async (target: string) => {
      const command = await client.use(owner, target)
      if (command.status === 'accepted')
        await until(
          `Use ${target}`,
          () => {
            const last = player().lastCommand
            if (last?.id !== command.id) return false
            if (last.status === 'interrupted') throw Error(last.message ?? 'Use was interrupted')
            return last.status === 'completed'
          },
          600,
          approachStepMs,
        )
      else assert.equal(command.status, 'completed')
      await revision(command.revision)
    }
    const conversation = async (
      id: string,
      name: string,
      start: string,
      choices: readonly (readonly [string, string | null])[],
    ) => {
      assert.ok(state().conversationTargets?.some(row => row.id === id))
      await use(id)
      let answer = await client.talk(owner, id)
      const verifyPage = (ack: CommandAck, node: string | null) => {
        const result = ack.result as unknown as Record<string, unknown> | undefined
        assert.ok(result)
        assert.equal(result.kind, 'conversation')
        assert.equal(result.targetId, id)
        assert.equal(result.closed, node === null)
        if (node !== null) assert.deepEqual([result.speaker, result.nodeId], [name, node])
        return result
      }
      let page = verifyPage(answer, start)
      for (const [option, node] of choices) {
        await until('Dialogue facing', async () => !(await request({ type: 'facing', actor: id })).turning, 40)
        const { options, conversationId } = page as { options?: { id: string }[]; conversationId?: string }
        assert.ok(conversationId && options?.some(row => row.id === option), `Reply ${option} is unavailable`)
        answer = await client.reply(owner, id, conversationId, option, await revision(answer.revision))
        page = verifyPage(answer, node)
      }
      return { nodes: [start, ...choices.map(([, node]) => node)], replies: choices.map(([option]) => option) }
    }
    const stats = async () => {
      const view = api.readCharacterView((await client.character(owner)).result)
      assert.ok(view.supported)
      const charisma = view.attributes.find(row => row.id === 'charisma')
      assert.ok(charisma)
      return { charisma: charisma.value, points: view.unspentPoints }
    }
    const companions = async () => api.readCompanions((await client.companions(owner)).result, owner)
    const verifyDagger = async (drawn = false) => {
      const view = (await client.inventory(owner)).result as { items?: unknown; equipment?: unknown }
      const items = api.privateItems(view.items)
      const equipment = api.readEquipmentView(view.equipment, items)
      assert.ok(equipment?.supported)
      assert.ok(items.some(item => item.id === dagger))
      assert.equal(equipment.slots.find(row => row.slot === 'weapon')?.itemId, dagger)
      assert.equal(equipment.combatMode, drawn)
    }
    const combat = async () => {
      const view = api.readCombatView((await client.combat(owner)).result, owner)
      assert.ok(view.supported && view.backend === 'source-native')
      const target = view.targets.find(row => row.id === opponent)
      assert.ok(target, 'William became unavailable to the combat view')
      return { phase: view.phase, vitals: target.vitals }
    }
    const landing = (map: string, location: readonly number[], sound: readonly number[]) => {
      const { mapId, soundScheme, originalOverlays, scriptEpoch } = state()
      assert.deepEqual([mapId, player().location, [soundScheme?.music, soundScheme?.ambient]], [map, location, sound])
      assert.equal(originalOverlays?.mapId, map)
      return { map, location, sound, scriptEpoch }
    }
    const waitingPlacement = () => {
      const row = state().managedNpcs.objects.find(row => row.id === sogg)
      assert.ok(row)
      assert.equal(row.mapId, town.name)
      return { map: row.mapId, location: row.location }
    }
    const checkpointImage = async (action: 'save' | 'load') => {
      await client.pause(owner)
      console.info(`Headless route paused for checkpoint ${action}`)
      const ack = await client[action](owner)
      assert.equal(ack.status, 'completed')
      await revision(ack.revision)
      assert.equal(state().pause?.paused, true)
      assert.equal(state().checkpoint?.lastAction, action)
      assert.equal(state().checkpoint?.error, undefined)
      const { records } = await request({ type: 'checkpoint', opponent, sogg })
      assert.ok(records)
      assert.equal(records.party?.member?.state, 'waiting')
      assert.ok((records.party.member.waitDeadlineGameMs ?? 0) > 0)
      assert.deepEqual(
        [
          records.party.member.leaderId,
          records.party.listed,
          (records.party.flags ?? 0) & 8,
          records.party.charisma,
          records.party.points,
          records.party.charismaPurchases,
        ],
        [owner, false, 8, 9, 4, 1],
      )
      assert.equal(records.completedDialogue, 1)
      assert.equal((records.dialogueAttachment?.flags ?? 0) & 4, 4)
      const location = landing(temple.name, temple.start, [0, 0])
      const placement = waitingPlacement()
      await verifyDagger()
      await revision((await client.resume(owner)).revision)
      return { records, location, placement }
    }
    const returnToTown = async () => {
      await use(exit)
      await revision()
      const location = landing(town.name, [84178, 90220], [4, 30])
      assert.deepEqual(await stats(), { charisma: 9, points: 4 })
      assert.deepEqual(await companions(), [])
      await verifyDagger()
      return { location, placement: waitingPlacement(), vitals: (await combat()).vitals }
    }
    assert.deepEqual([state().mapId, player().location], [town.name, preset.spawn])
    const runtime = { ...ready.runtime, clientPid: process.pid }
    if (phase === 'load') {
      const loaded = await checkpointImage('load')
      const returned = await returnToTown()
      succeeded = true
      return { runtime, loaded, returned, ticks }
    }

    assert.ok(
      state().groundItems?.some(item => item.id === dagger) ||
        state().nativePickupTargets?.some(item => item.id === dagger),
    )
    await revision((await client.pickup(owner, dagger, await revision())).revision)
    await revision((await client.equip(owner, dagger, 'weapon', await revision())).revision)
    assert.ok(
      !state().groundItems?.some(item => item.id === dagger) &&
        !state().nativePickupTargets?.some(item => item.id === dagger),
    )
    await verifyDagger()
    console.info('Headless route equipped the dagger and is walking to William')
    const william = await conversation(opponent, 'William Radcliffe', '1', [
      ['2', '13'],
      ['14', '17'],
      ['18', '38'],
      ['39', null],
    ])
    const before = (await combat()).vitals
    await client.combatMode(owner, true, await revision())
    await verifyDagger(true)
    await client.attack(owner, opponent, await revision())
    await until('Dagger wind-up', () => player().sourcePose?.attack?.frame === 2, 400)
    await request({ type: 'seed' })
    await until('Dagger strike', () => player().sourcePose?.attack?.frame === 3, 80)
    assert.equal(player().sourcePose?.attack?.weapon, 2)
    const strike = (await combat()).vitals
    await until('Attack recovery', () => !player().sourcePose?.attack, 150)
    const after = (await combat()).vitals
    assert.deepEqual([before.health, strike.health, before.fatigue, strike.fatigue], [55, 53, 50, 49])
    assert.deepEqual(after, strike)
    await client.combatMode(owner, false, await revision())
    await verifyDagger()
    console.info('Headless route completed William’s dialogue and verified damage on the dagger strike frame')

    assert.deepEqual(await stats(), { charisma: 8, points: 5 })
    const refusal = await conversation(sogg, 'Sogg Mead Mug', '1', [
      ['2', '27'],
      ['29', '41'],
      ['43', '60'],
      ['62', '76'],
      ['78', null],
    ])
    assert.deepEqual(await companions(), [])
    await client.buyAttribute(owner, 'charisma', await revision())
    assert.deepEqual(await stats(), { charisma: 9, points: 4 })
    const recruitment = await conversation(sogg, 'Sogg Mead Mug', '1', [
      ['3', '41'],
      ['44', '73'],
      ['74', null],
    ])
    assert.deepEqual(
      (await companions()).map(({ id, ownerId, order }) => [id, ownerId, order]),
      [[sogg, owner, 'follow']],
    )
    const wait = await conversation(sogg, 'Sogg Mead Mug', '79', [
      ['82', '190'],
      ['195', '211'],
      ['212', null],
    ])
    assert.deepEqual(await companions(), [])
    const { waitDurationMs } = await request({ type: 'wait', actor: sogg })
    assert.equal(waitDurationMs, 2 * 60 * 60 * 1000)
    const placement = waitingPlacement()
    console.info('Headless route recruited Sogg at Charisma 9 and asked him to wait')
    await use(entrance)
    console.info('Headless route arrived in the temple')
    const saved = await checkpointImage('save')
    const reloaded = await checkpointImage('load')
    assert.deepEqual(reloaded.records, saved.records)
    assert.deepEqual(saved.placement, placement)
    console.info('Headless route saved and reloaded the temple checkpoint in the first authority')
    const returned = await returnToTown()
    assert.deepEqual(returned.placement, placement)
    // The native timer restores one point of fatigue during the long walk.
    assert.deepEqual(returned.vitals, { ...after, fatigue: after.maxFatigue })
    console.info('Headless route returned to Shrouded Hills with Sogg still waiting')
    succeeded = true
    return {
      runtime,
      william,
      combat: { before, strike, after, seed: meleeSeed },
      sogg: { refusal, recruitment, wait, waitDurationMs },
      saved,
      reloaded,
      returned,
      ticks,
    }
  } finally {
    connection?.close()
    try {
      if (succeeded) await request({ type: 'stop' })
    } finally {
      const kill = setTimeout(() => authority.kill('SIGKILL'), 8_000)
      if (!succeeded && authority.connected) authority.disconnect()
      try {
        const [code] = await stopped
        if (succeeded) assert.equal(code, 0, 'Authority cleanup failed')
      } finally {
        clearTimeout(kill)
      }
    }
    assert.deepEqual(errors, [], 'The headless route logged errors')
  }
}

async function main() {
  const { values } = parseArgs({
    options: { data: { type: 'string' }, out: { type: 'string' }, help: { type: 'boolean' } },
  })
  const usage = 'npm run replay:alpha-campaign -- --data <campaign melee-world> --out <new receipt.json>'
  if (values.help) {
    console.info(usage)
    return
  }
  assert.ok(values.data && values.out, usage)
  const data = path.resolve(values.data)
  const manifest = await readFile(path.join(data, 'alpha-world-manifest.json'))
  const header = JSON.parse(manifest.toString()) as { format: string; sourceProfile: string; melee?: Preset }
  assert.equal(header.format, 'openarcanum-alpha-world')
  assert.equal(header.sourceProfile, alphaSourceProfile)
  assert.ok(
    header.melee?.opponent && header.melee.dagger && header.melee.sogg,
    'Choose the party-enabled alpha campaign',
  )
  const work = await mkdtemp(path.join(tmpdir(), 'alpha-campaign-replay-'))
  const output = path.resolve(values.out)
  await mkdir(path.dirname(output), { recursive: true })
  try {
    const serverBundle = path.join(work, 'authority.cjs'),
      clientBundle = path.join(work, 'client.cjs')
    const buildOptions = {
      absWorkingDir: root,
      bundle: true,
      format: 'cjs' as const,
      platform: 'node' as const,
      target: 'node24',
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' as const },
    }
    await build({
      ...buildOptions,
      entryPoints: ['@openarcanum/agate/src/server/authority/AuthorityServer.ts'],
      outfile: serverBundle,
    })
    await build({
      ...buildOptions,
      stdin: {
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        contents: `
      export { default as AuthorityClient } from '../client/network/AuthorityClient'
      export { readCharacterView } from '../client/CharacterSession'
      export { readCombatView } from '../client/ClientCombatTypes'
      export { readCompanions } from '../client/CompanionSession'
      export { privateItems, readEquipmentView } from '../client/PrivateInventory'
    `,
      },
      outfile: clientBundle,
    })
    const checkpoint = path.join(work, 'checkpoint.json')
    const run = async (phase: Phase) => {
      const file = path.join(work, `${phase}.json`)
      const args = [
        ...authorityArgs,
        import.meta.filename,
        '--phase',
        phase,
        data,
        checkpoint,
        serverBundle,
        clientBundle,
        JSON.stringify(header.melee),
        file,
      ]
      const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit', timeout: 1_100_000 })
      await new Promise<void>((resolve, reject) => {
        child.once('error', reject)
        child.once('close', (code, signal) =>
          code === 0 ? resolve() : reject(Error(`${phase} process exited (${signal ?? code})`)),
        )
      })
      return JSON.parse(await readFile(file, 'utf8')) as Awaited<ReturnType<typeof runPhase>>
    }
    const initial = await run('save')
    const bytes = await readFile(checkpoint)
    const fresh = await run('load')
    assert.ok(initial.saved && initial.reloaded && fresh.loaded)
    assert.notEqual(fresh.runtime.pid, initial.runtime.pid)
    assert.notEqual(fresh.runtime.clientPid, initial.runtime.clientPid)
    assert.deepEqual(initial.reloaded.records, fresh.loaded.records)
    assert.deepEqual(initial.returned.placement, fresh.returned.placement)
    assert.deepEqual(initial.returned.vitals, fresh.returned.vitals)
    assert.equal(hash(await readFile(checkpoint)), hash(bytes), 'Loading rewrote the checkpoint')
    await writeFile(
      output,
      JSON.stringify(
        {
          format: 'openarcanum-alpha-campaign-headless',
          version: 1,
          worldSha256: hash(manifest),
          authoritySha256: hash(await readFile(serverBundle)),
          clientSha256: hash(await readFile(clientBundle)),
          checkpointSha256: hash(bytes),
          clockStepsMs: { default: tickMs, approach: approachStepMs },
          initial,
          fresh,
        },
        null,
        2,
      ) + '\n',
      { flag: 'wx', mode: 0o600 },
    )
    console.info(`Verified both Shrouded Hills campaign phases. Receipt saved to ${output}`)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

const [, , mode, ...args] = process.argv
try {
  if (mode === '--phase') {
    const [phase, data, checkpoint, serverBundle, clientBundle, preset, report] = args
    assert.ok(
      (phase === 'save' || phase === 'load') && data && checkpoint && serverBundle && clientBundle && preset && report,
    )
    const reading = await runPhase(phase, data, checkpoint, serverBundle, clientBundle, JSON.parse(preset) as Preset)
    await writeFile(report, JSON.stringify(reading), { flag: 'wx', mode: 0o600 })
  } else if (mode === '--authority') {
    const [serverBundle, data, checkpoint] = args
    assert.ok(serverBundle && data && checkpoint)
    await serve(serverBundle, data, checkpoint)
  } else await main()
} catch (error) {
  console.error(error)
  if (process.connected) process.disconnect?.()
  process.exitCode = 1
}
