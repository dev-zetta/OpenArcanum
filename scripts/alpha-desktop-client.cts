// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import childProcess, { type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { app, BrowserWindow, dialog, type WebContents } from 'electron'
import { createAlphaDesktopRoute, type AlphaDesktopState as State, type CombatReading } from './alpha-desktop-route.mts'

const {
  ALPHA_BENCH_WORK: work,
  ALPHA_BENCH_PROFILE: profile,
  ALPHA_BENCH_MELEE: meleeMode,
  ALPHA_BENCH_TRAVEL_RESTART: restartPhase,
  ALPHA_BENCH_DAGGER: dagger,
  ALPHA_BENCH_SOGG: sogg,
  ALPHA_BENCH_MICROPROFILER: microprofiler,
} = process.env
const nativeRestart = meleeMode === '1' && !!restartPhase
assert.ok(work)
const root = process.cwd(),
  engine = path.join(root, '@openarcanum/agate/dist/authority.cjs')
let authority: ChildProcess | undefined
const originalFork = childProcess.fork
childProcess.fork = function (filename, ...args: unknown[]) {
  if (path.resolve(String(filename)) !== engine) return Reflect.apply(originalFork, this, [filename, ...args])
  assert.equal(authority, undefined, 'Expected a single local authority')
  authority = Reflect.apply(originalFork, this, [path.join(work, 'authority.cjs'), ...args]) as ChildProcess
  authority.stderr?.pipe(process.stderr, { end: false })
  return authority
}

app.setPath('userData', path.join(work, 'electron-profile'))
const town = 'Arcanum1-024-fixed',
  temple = 'Shrouded Hills-Panarii Temple Lev 1'
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')
const entrance = town + '/Sector/1315/1409/Scenery/static-' + hash(JSON.stringify([town, 1409, 1315, 83])) + '.json'
const exit = temple + '/Sector/1/1/Scenery/27848CE5-A764-4660-B979-1A6C6FEC4CC9.json'
const opponent = town + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const { waitFor, click, clickButton, equipped, recruitSogg, prepareCampaign, clickTravelTarget, waitForCombat } =
  createAlphaDesktopRoute({ dagger, opponent, sogg })
const errors: string[] = []
let profileDirectory: string | undefined
const profileFiles: {
  name: string
  html: string
  trace: string
  events: number
  collectionP95Ms?: number
  collectionSamples: number
  exportLongTasks: number
}[] = []
if (microprofiler === '1') {
  const showOpenDialog = dialog.showOpenDialog
  dialog.showOpenDialog = ((...args: Parameters<typeof showOpenDialog>) => {
    const options = args.at(-1) as { title?: string }
    if (options.title === 'Save MicroProfiler capture' && profileDirectory)
      return Promise.resolve({ canceled: false, filePaths: [profileDirectory] })
    return Reflect.apply(showOpenDialog, dialog, args)
  }) as typeof showOpenDialog
}

async function waitForProfiler(contents: WebContents, expression: string) {
  for (const deadline = Date.now() + 25_000; Date.now() < deadline; await delay(100)) {
    if (await contents.executeJavaScript(expression)) return
  }
  throw Error('MicroProfiler did not reach the expected state')
}

async function openProfiler(contents: WebContents) {
  if (microprofiler !== '1') return
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'F6',ctrlKey:true}));`)
  await waitForProfiler(
    contents,
    `!!document.querySelector('[data-microprofiler]:not([hidden])[data-profile-state="live"]')`,
  )
  await waitForProfiler(
    contents,
    `!document.querySelector('[data-profile-status]').textContent.includes('Incomplete: authority')`,
  )
  // Leave native game clicks unobscured while collecting the route.
  await contents.executeJavaScript(`document.querySelector('[data-microprofiler]').style.pointerEvents='none'`)
}

async function saveProfiler(contents: WebContents, label: string, expectedEvent?: string) {
  if (microprofiler !== '1') return
  const name = (restartPhase ?? 'desktop') + '-' + label
  profileDirectory = path.join(work!, 'profile-' + name)
  mkdirSync(profileDirectory)
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP',ctrlKey:true}));`)
  await waitForProfiler(contents, `!!document.querySelector('[data-microprofiler][data-profile-state="frozen"]')`)
  await contents.executeJavaScript(`(() => {
    const select=document.querySelector('[data-profile-filter="view"]');
    select.value='timers'; select.dispatchEvent(new Event('change',{bubbles:true}));
    if (!document.querySelector('[data-profile-list] li')) throw Error('Timer view is empty');
    select.value='timeline'; select.dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelector('[data-profile-action="zoom-in"]').click();
    document.querySelector('[data-profile-action="reset"]').click();
    window.__profileExportTasks=[];
    window.__profileExportObserver=new PerformanceObserver(list=>window.__profileExportTasks.push(...list.getEntries().map(row=>row.duration)));
    window.__profileExportObserver.observe({type:'longtask'});
    document.querySelector('[data-profile-action="export"]').click();
  })()`)
  await waitForProfiler(
    contents,
    `document.querySelector('[data-profile-status]').textContent.includes('Saved HTML and Trace JSON')`,
  )
  const exportLongTasks = (await contents.executeJavaScript(
    `window.__profileExportObserver.disconnect(); window.__profileExportTasks.filter(ms=>ms >= 50).length`,
  )) as number
  const [folder] = readdirSync(profileDirectory)
  assert.ok(folder)
  const html = path.join(profileDirectory, folder, 'capture.html'),
    trace = path.join(profileDirectory, folder, 'capture.trace.json')
  assert.match(readFileSync(html, 'utf8'), /OpenArcanum MicroProfiler/)
  const document = JSON.parse(
    readFileSync(trace, 'utf8'),
  ) as import('@openarcanum/agate/microprofiler').ChromeTraceDocument
  const context = document.otherData.contexts as { id: string }[]
  assert.deepEqual(context.map(row => row.id).sort(), ['authority', 'host', 'renderer'])
  assert.deepEqual(document.otherData.incompleteContexts, [])
  if (expectedEvent)
    assert.ok(
      document.traceEvents.some(event => event.name === expectedEvent),
      'Missing MicroProfiler event ' + expectedEvent,
    )
  const collection = document.traceEvents
    .flatMap(event =>
      event.name === 'Refresh work' && typeof event.args?.value === 'number' ? [event.args.value] : [],
    )
    .sort((a, b) => a - b)
  profileFiles.push({
    name,
    html: path.relative(work!, html),
    trace: path.relative(work!, trace),
    events: document.traceEvents.length,
    collectionP95Ms: collection[Math.ceil(collection.length * 0.95) - 1],
    collectionSamples: collection.length,
    exportLongTasks,
  })
  profileDirectory = undefined
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));`)
  await waitForProfiler(contents, `document.querySelector('[data-microprofiler]').hidden`)
}

async function verifyOfflineProfile() {
  const capture = profileFiles.at(-1)
  if (!capture) return
  const viewer = new BrowserWindow({ show: false, webPreferences: { partition: 'microprofiler-offline-verification' } })
  let networkRequests = 0
  viewer.webContents.session.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*'] },
    (_details, callback) => {
      networkRequests++
      callback({ cancel: true })
    },
  )
  try {
    await viewer.loadFile(path.join(work!, capture.html))
    assert.ok(
      await viewer.webContents.executeJavaScript(
        `document.title.includes('OpenArcanum MicroProfiler') && !!document.querySelector('#timers tr')`,
      ),
    )
    assert.equal(networkRequests, 0)
  } finally {
    viewer.destroy()
  }
}

async function request(type: 'start' | 'stop' | 'dialogue') {
  const child = authority
  assert.ok(child)
  const reply =
    type === 'start'
      ? 'alpha-bench-started'
      : type === 'dialogue'
        ? 'alpha-bench-dialogue-state'
        : 'alpha-bench-samples'
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const settle = (error: Error | null, message?: Record<string, unknown>) => {
      child.off('message', onMessage)
      child.off('exit', onExit)
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(message!)
    }
    const onMessage = (message: unknown) => {
      if (!message || typeof message !== 'object' || !('type' in message)) return
      if (message.type === 'alpha-bench-error') settle(new Error(String('error' in message && message.error)))
      if (message.type === reply) settle(null, message as Record<string, unknown>)
    }
    const onExit = () => settle(new Error('The local authority exited during measurement'))
    const timer = setTimeout(() => settle(new Error('The local authority did not confirm measurement')), 10_000)
    child.on('message', onMessage)
    child.once('exit', onExit)
    child.send({ type: 'alpha-bench-' + type, profile: profile === '1' }, error => {
      if (error) settle(error)
    })
  })
}

const startFrames = `(() => {
  const client = globalThis.AGate._engine.client;
  const capture = {active: true, frames: [], uses: [], attackAcknowledgements: [], attackPoses: [], firstFrame: client.scene.frameCount};
  let previous;
  const sample = time => {
    if (!capture.active) return;
    if (previous !== undefined && capture.frames.length < 10000) capture.frames.push(time - previous);
    previous = time;
    const pose = client.authorityState.actors.find(actor => actor.id === '0')?.sourcePose?.attack;
    if (pose && capture.attackPoses.length < 1000) {
      const previousPose = capture.attackPoses.at(-1);
      if (previousPose?.frame !== pose.frame || previousPose?.animation !== pose.animation) capture.attackPoses.push(pose);
    }
    requestAnimationFrame(sample);
  };
  const use = client.authority.use;
  client.authority.use = async function(...args) {
    const start = performance.now();
    const ack = await use.apply(this, args);
    capture.uses.push({targetId: args[1], ackMs: performance.now() - start, path: ack.path});
    return ack;
  };
  const attack = client.authority.attack;
  client.authority.attack = async function(...args) {
    const start = performance.now();
    const ack = await attack.apply(this, args);
    capture.attackAcknowledgements.push(performance.now() - start);
    return ack;
  };
  if (${!!dagger}) {
    const pickup = client.authority.pickup;
    client.authority.pickup = async function(...args) {
      const ack = await pickup.apply(this, args);
      capture.pickupReceipt = ack.result?.inventory?.items?.find(row => row.id === args[1]);
      return ack;
    };
  }
  globalThis.__alphaDesktopCapture = capture;
  requestAnimationFrame(sample);
})()`

async function fight(contents: WebContents, recording: boolean) {
  await contents.executeJavaScript('globalThis.AGate._engine.client.refreshCombat()')
  const initial = await waitForCombat(
    contents,
    row => row.backend === 'source-native' && !!row.target && row.canReady,
    60_000,
  )
  await clickButton(contents, 'toggle-combat-mode')
  const ready = (row: CombatReading) =>
    row.phase === 'idle' && row.status === 'ready' && row.target?.attackable && row.canAttack
  const before = await waitForCombat(contents, ready)
  if (!recording) {
    await contents.executeJavaScript(startFrames)
    await request('start')
  }
  const attacks = []
  const maxAttacks = process.env.ALPHA_BENCH_MELEE_SEED === undefined ? 6 : 1
  for (let attempt = 0; attempt < maxAttacks; attempt++) {
    const started = performance.now()
    await clickButton(contents, 'attack-target')
    await waitForCombat(
      contents,
      row => row.acknowledgements > attempt && row.phase === 'attacking' && row.command === 'attack',
    )
    const after = await waitForCombat(contents, row => row.acknowledgements > attempt && ready(row), 180_000)
    attacks.push({ wallMs: performance.now() - started, targetVitals: after.target.vitals })
    if (
      after.target.vitals.health < before.target.vitals.health &&
      after.target.vitals.fatigue < before.target.vitals.fatigue
    ) {
      assert.ok(after.poses > 0, 'The renderer never observed an attack pose')
      return {
        supported: true,
        target: initial.target.id,
        before: before.target.vitals,
        after: after.target.vitals,
        attacks,
      }
    }
  }
  throw new Error('The desktop attacks produced no HP and fatigue damage: ' + JSON.stringify(attacks))
}

app.once('browser-window-created', (_event, window) => {
  const contents = window.webContents
  contents.setAudioMuted(true)
  contents.on('console-message', details => {
    if (details.level === 'error' && errors.length < 50) errors.push(details.message)
  })
  contents.once('did-finish-load', () => {
    void (async () => {
      const menu = await waitFor(contents, value => !!value.click, 20_000)
      assert.ok(menu.click)
      window.focus()
      await click(contents, menu.click)
      const origin = await waitFor(contents, value => value.ready && value.map === town && value.frame > 2, 90_000)
      const isolation = (await contents.executeJavaScript(`({
        compatibilityMode: window.openArcanumDesktop?.compatibilityMode,
        hasRequireNode: typeof globalThis.requireNode !== 'undefined',
        hasNodeProcess: typeof globalThis.process !== 'undefined',
      })`)) as { compatibilityMode: unknown; hasRequireNode: boolean; hasNodeProcess: boolean }
      assert.equal(
        isolation.compatibilityMode,
        false,
        'Renderer must run with context isolation and sandboxing enabled',
      )
      assert.equal(isolation.hasRequireNode, false, 'Renderer must not expose requireNode')
      assert.equal(isolation.hasNodeProcess, false, 'Renderer must not expose Node process')
      const manifest = readFileSync(path.join(process.env.OPENARCANUM_DATA_PATH!, 'alpha-world-manifest.json'))
      if (meleeMode === '1') assert.deepEqual(origin.location, JSON.parse(manifest.toString()).melee.spawn)
      const measuredFight = meleeMode === '1' && restartPhase !== 'load'
      await openProfiler(contents)
      if (microprofiler === '1' && restartPhase !== 'load') {
        await contents.executeJavaScript(
          `document.querySelector('[data-profile-action="timed"][data-seconds="2"]').click()`,
        )
        await waitForProfiler(
          contents,
          `document.querySelector('[data-profile-status]').textContent.includes('Recording 2 seconds')`,
        )
        await waitForProfiler(contents, `!!document.querySelector('[data-microprofiler][data-profile-state="frozen"]')`)
        await contents.executeJavaScript(
          `window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP',ctrlKey:true}));`,
        )
        await waitForProfiler(contents, `!!document.querySelector('[data-microprofiler][data-profile-state="live"]')`)
      }
      const campaign =
        dagger && measuredFight
          ? await (async () => {
              await contents.executeJavaScript(startFrames)
              await request('start')
              return prepareCampaign(contents, dagger, origin, async () => {
                await saveProfiler(contents, 'walk', 'PC Walk draft')
                await openProfiler(contents)
              })
            })()
          : undefined
      const melee = measuredFight
        ? await fight(contents, !!campaign)
        : nativeRestart
          ? undefined
          : await contents.executeJavaScript(`(async () => {
        const client = globalThis.AGate._engine.client;
        const combat = await client.refreshCombat();
        return {supported: combat?.supported === true, targets: combat?.targets?.length ?? 0,
          attackButton: !!document.querySelector('[data-action="attack-target"]:enabled')};
      })()`)
      if (nativeRestart && measuredFight) {
        await saveProfiler(contents, 'melee', 'Melee and recovery')
        await openProfiler(contents)
        await clickButton(contents, 'toggle-combat-mode')
        await waitForCombat(contents, row => row.phase === 'idle' && !row.canAttack)
      }
      if (dagger && measuredFight) await waitFor(contents, row => equipped(row, dagger) && row.commandReady, 45_000)
      const party =
        sogg && measuredFight
          ? await recruitSogg(contents, sogg, async () => {
              let reading = await request('dialogue')
              for (const deadline = Date.now() + 20_000; reading.turning === true && Date.now() < deadline; )
                reading = await request('dialogue')
              const { revision, turning } = reading
              assert.equal(turning, false, 'Sogg dialogue facing did not settle')
              assert.ok(typeof revision === 'number' && Number.isSafeInteger(revision))
              return revision
            })
          : undefined

      const assertOverlays = (reading: State, map: string) => {
        if (!nativeRestart) return
        assert.ok(reading.overlays)
        assert.deepEqual(
          [reading.overlays.mapId, reading.overlays.mapEpoch, reading.overlays.epoch],
          [map, reading.epoch, reading.scriptEpoch],
        )
        const { playback } = reading.overlays
        assert.ok(playback)
        assert.deepEqual(
          [playback.mapId, playback.mapEpoch, playback.epoch, playback.disposed, playback.error],
          [map, reading.epoch, reading.scriptEpoch, false, null],
        )
        assert.ok(reading.overlays.spellActors.includes('0'))
        if (map === temple) {
          assert.deepEqual(reading.overlays.spellActors, ['0'])
          assert.ok(reading.overlays.laneActors.every(id => id === '0'))
        } else assert.ok(reading.overlays.spellActors.includes(opponent))
      }

      const follow = async (id: string, map: string, epoch: number) => {
        const start = performance.now()
        if (restartPhase) {
          await clickTravelTarget(contents, id)
          await waitFor(
            contents,
            value => (value.map === map && value.epoch > epoch) || value.interaction?.targetId === id,
            15_000,
          )
        }
        const [landing] = await Promise.all([
          waitFor(
            contents,
            value => {
              const command = value.lastCommand
              if (command?.type === 'use' && command.targetId === id && command.status === 'interrupted')
                throw new Error(command.message || `Use of travel sprite ${id} was interrupted`)
              const interaction = value.interaction
              if (interaction?.targetId === id && interaction.status === 'rejected')
                throw new Error(interaction.message || `Use of travel sprite ${id} was rejected`)
              return value.ready && value.map === map && value.epoch > epoch
            },
            nativeRestart ? 270_000 : 95_000,
          ),
          restartPhase
            ? undefined
            : contents.executeJavaScript(
                `globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)}).then(() => true)`,
              ),
        ])
        assertOverlays(landing, map)
        return {
          map,
          location: landing.location,
          sound: landing.sound,
          epoch: landing.epoch,
          overlays: landing.overlays,
          elapsedMs: performance.now() - start,
        }
      }
      const checkpoint = async (action: 'save' | 'load', map: string) => {
        if (nativeRestart) {
          await clickButton(contents, 'toggle-pause')
          await waitFor(contents, value => value.paused, 30_000)
        }
        await clickButton(contents, action === 'save' ? 'save-checkpoint' : 'load-checkpoint')
        const reading = await waitFor(
          contents,
          value => {
            if (value.checkpoint?.status === 'rejected')
              throw new Error(`Checkpoint ${action} rejected: ${value.checkpoint.message || 'No reason given'}`)
            return (
              value.ready &&
              value.map === map &&
              value.checkpoint?.action === action &&
              value.checkpoint.status === 'completed'
            )
          },
          60_000,
        )
        assertOverlays(reading, map)
        if (dagger)
          assert.ok(
            equipped(reading, dagger),
            'The paused checkpoint did not retain the stowed dagger in its weapon slot',
          )
        if (nativeRestart) {
          await clickButton(contents, 'toggle-pause')
          await waitFor(contents, value => !value.paused, 30_000)
        }
        return reading
      }
      const routes = []
      let restart
      if (meleeMode !== '1' || nativeRestart) {
        if (!nativeRestart) assert.deepEqual(origin.location, [84191, 90237])
        assert.ok(origin.targets.includes(entrance))
        const resumed = restartPhase === 'load' ? await checkpoint('load', temple) : undefined
        if (resumed) {
          assert.ok(resumed.scriptEpoch > origin.scriptEpoch, 'Load must activate a new script session')
          assert.deepEqual(resumed.location, [83, 98])
          assert.deepEqual(resumed.sound, [0, 0])
          assert.ok(resumed.targets.includes(exit))
          await saveProfiler(contents, 'checkpoint', 'Install checkpoint')
          await openProfiler(contents)
        }
        if (!measuredFight) {
          await contents.executeJavaScript(startFrames)
          await request('start')
        }
        const inside = resumed ?? (await follow(entrance, temple, origin.epoch))
        if (!resumed) {
          assert.deepEqual(inside.location, [83, 98])
          assert.deepEqual(inside.sound, [0, 0])
          routes.push(inside)
          await saveProfiler(contents, 'travel', 'Prepare map transition')
          await openProfiler(contents)
        }
        const saved = restartPhase === 'save' ? await checkpoint('save', temple) : undefined
        if (saved) {
          assert.deepEqual(saved.location, inside.location)
          if (sogg) {
            const reloaded = await checkpoint('load', temple)
            assert.deepEqual(reloaded.location, saved.location)
            console.info('Alpha party route saved and reloaded the temple checkpoint in the same process')
          }
        }
        if (!saved || nativeRestart) {
          const returned = await follow(exit, town, inside.epoch)
          assert.deepEqual(returned.location, [84178, 90220])
          assert.deepEqual(returned.sound, [4, 30])
          routes.push(returned)
        }
        if (restartPhase) {
          assert.ok(authority?.pid)
          await waitFor(contents, row => row.commandReady, 45_000)
          const returnedVitals = nativeRestart
            ? await contents.executeJavaScript(`(async () => {
            const combat = await globalThis.AGate._engine.client.refreshCombat();
            return combat?.targets?.find(row=>row.id===${JSON.stringify(opponent)})?.vitals;
          })()`)
            : undefined
          if (nativeRestart) assert.ok(returnedVitals, 'The town encounter vanished after travel')
          const returnedEquipment = dagger && (await waitFor(contents, row => equipped(row, dagger), 45_000)).equipment
          let returnedParty
          if (sogg) {
            await clickButton(contents, 'refresh-character')
            await contents.executeJavaScript(
              'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))',
            )
            await waitFor(
              contents,
              row =>
                row.commandReady &&
                row.party?.characterStatus === 'ready' &&
                row.party.charisma === 9 &&
                row.party.points === 4,
              45_000,
            )
            // The HUD only mounts companion controls while someone follows.
            // Read the same owner view directly to inspect the waiting case.
            await contents.executeJavaScript('globalThis.AGate._engine.client.refreshCompanions().then(() => true)')
            const reading = await waitFor(
              contents,
              row =>
                row.party?.characterStatus === 'ready' &&
                row.party.charisma === 9 &&
                row.party.points === 4 &&
                row.party.companionStatus === 'ready' &&
                !row.party.follower &&
                row.party.placement?.mapId === town,
              45_000,
            )
            const { charisma, points, placement } = reading.party!
            returnedParty = { charisma, points, placement }
            console.info('Alpha party route returned to Sogg’s waiting location')
          }
          restart = {
            electronPid: process.pid,
            authorityPid: authority.pid,
            saved,
            resumed,
            returnedVitals,
            returnedEquipment,
            returnedParty,
          }
        }
      }
      const renderer = await contents.executeJavaScript(`(() => {
        const capture = globalThis.__alphaDesktopCapture, client = globalThis.AGate._engine.client;
        capture.active = false;
        return {...capture, lastFrame: client.scene.frameCount};
      })()`)
      const { profile: cpu, ...samples } = await request('stop')
      if (restartPhase === 'load' && microprofiler === '1') await verifyOfflineProfile()
      writeFileSync(
        path.join(work, 'samples.json'),
        JSON.stringify({
          worldSha256: hash(manifest),
          electron: process.versions.electron,
          origin,
          routes,
          melee,
          renderer,
          authority: samples,
          errors,
          ...(restart ? { restart } : {}),
          ...(campaign ? { campaign: { ...campaign, ...(party ? { party } : {}) } } : {}),
          ...(microprofiler === '1' ? { microprofiler: profileFiles } : {}),
        }) + '\n',
      )
      if (cpu) writeFileSync(path.join(work, 'authority.cpuprofile'), JSON.stringify(cpu))
      assert.equal(errors.length, 0, 'Renderer logged errors')
      app.quit()
    })().catch(error => {
      console.error(error)
      if (errors.length) console.error('Renderer console errors:', errors)
      app.exit(1)
    })
  })
})

require(path.join(root, 'dist-electron/main.cjs'))
