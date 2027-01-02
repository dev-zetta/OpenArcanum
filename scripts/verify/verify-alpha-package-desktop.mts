// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createReadStream } from 'node:fs'
import { lstat, mkdir, mkdtemp, open, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { readAlphaCampaignCheckpoint } from './alpha-desktop-authority.mts'
import { startAlphaDisplay } from './alpha-desktop-display.mts'
import {
  createAlphaDesktopRoute,
  type AlphaDesktopPage,
  type AlphaDesktopState,
  type CombatReading,
} from './alpha-desktop-route.mts'
import { alphaRegions, alphaSourceProfile } from '../import/alpha-source-profile.mts'

const root = path.dirname(import.meta.dirname)
const { town, temple } = alphaRegions
const hash = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')
const entrance = `${town.name}/Sector/1315/1409/Scenery/static-${hash(JSON.stringify([town.name, 1409, 1315, 83]))}.json`
const exit = `${temple.name}/Sector/1/1/Scenery/27848CE5-A764-4660-B979-1A6C6FEC4CC9.json`
const oldSpace = '--max-old-space-size=512',
  semiSpace = '--max-semi-space-size=8'
const allowedData = 8589934592
const argsHelp =
  'Use --launcher <installed openarcanum> or --appimage <shipped AppImage> with --out <new evidence directory> and either --profile-root <fresh import XDG root> or --data <party-enabled melee-world> [--save-dir <new private directory>]. Use --xvfb for a private display.'

type Preset = { opponent: string; spawn: number[]; dagger: string; sogg: string }
type Vitals = CombatReading['target']['vitals']
type Strike = { commandId: number; frame: number; weapon: number; health: number; fatigue: number }
type Landing = { map: string; location: number[]; sound: number[] | null; epoch: number; scriptEpoch: number }
type CdpEvent = {
  id?: number
  method?: string
  sessionId?: string
  result?: unknown
  error?: { message: string }
  params?: unknown
}
type PackagePayload = {
  launcher: string
  prefix: string
  executable: string
  authority: string
  main: string
  preload: string
  ui: string
}

class CdpConnection {
  #id = 0
  #pending = new Map<number, { accept(reply: CdpEvent): void; reject(error: Error): void }>()
  private readonly socket: WebSocket
  onEvent?: (event: CdpEvent) => void

  constructor(socket: WebSocket) {
    this.socket = socket
    socket.addEventListener('message', event => {
      const message = JSON.parse(String(event.data)) as CdpEvent
      if (message.id !== undefined) this.#pending.get(message.id)?.accept(message)
      else this.onEvent?.(message)
    })
    socket.addEventListener('close', () => {
      for (const request of this.#pending.values())
        request.reject(Error('The installed desktop closed its DevTools connection'))
    })
  }

  async call<T = unknown>(method: string, params = {}, sessionId?: string): Promise<T> {
    const id = ++this.#id
    let timer: ReturnType<typeof setTimeout> | undefined
    const result = await new Promise<CdpEvent>((accept, reject) => {
      timer = setTimeout(() => reject(Error(`Installed desktop timed out during ${method}`)), 15_000)
      this.#pending.set(id, { accept, reject })
      this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    }).finally(() => {
      clearTimeout(timer)
      this.#pending.delete(id)
    })
    if (result.error) throw Error(`${method} failed: ${result.error.message}`)
    return result.result as T
  }

  close() {
    this.socket.close()
  }
}

async function openCdp(endpoint: URL) {
  assert.ok(
    endpoint.protocol === 'ws:' &&
      endpoint.hostname === '127.0.0.1' &&
      Number(endpoint.port) > 0 &&
      endpoint.pathname.startsWith('/devtools/browser/'),
  )
  const socket = new WebSocket(endpoint)
  try {
    await once(socket, 'open', { signal: AbortSignal.timeout(10_000) })
  } catch (error) {
    socket.close()
    throw error
  }
  return new CdpConnection(socket)
}

async function desktopPage(connection: CdpConnection, open: () => void) {
  for (const deadline = Date.now() + 30_000; Date.now() < deadline; await delay(150)) {
    open()
    const { targetInfos } = await connection.call<{ targetInfos: { type: string; url: string; targetId: string }[] }>(
      'Target.getTargets',
    )
    const target = targetInfos.find(row => row.type === 'page' && row.url.startsWith('serve://app/'))
    if (!target) continue
    const { sessionId } = await connection.call<{ sessionId: string }>('Target.attachToTarget', {
      targetId: target.targetId,
      flatten: true,
    })
    const errors: string[] = []
    connection.onEvent = event => {
      if (event.sessionId !== sessionId || errors.length >= 40) return
      if (event.method === 'Runtime.exceptionThrown') errors.push('The installed renderer threw an exception')
      if (event.method === 'Runtime.consoleAPICalled') {
        const log = event.params as { type: string; args: { value?: unknown; description?: string }[] }
        if (log.type === 'error')
          errors.push(
            log.args
              .map(arg => String(arg.value ?? arg.description ?? ''))
              .join(' ')
              .slice(0, 1000),
          )
      }
    }
    await connection.call('Runtime.enable', {}, sessionId)
    const page: AlphaDesktopPage = {
      async executeJavaScript(expression) {
        open()
        assert.deepEqual(errors, [], 'The installed renderer logged errors')
        const { result, exceptionDetails } = await connection.call<{
          result: { value?: unknown }
          exceptionDetails?: { text: string; exception?: { description: string } }
        }>('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)
        if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
        return result.value
      },
      async sendInputEvent(event) {
        const { type, x, y } = event
        const input =
          type === 'mouseMove'
            ? { type: 'mouseMoved', x, y }
            : {
                type: type === 'mouseDown' ? 'mousePressed' : 'mouseReleased',
                x,
                y,
                button: event.button,
                clickCount: event.clickCount,
                buttons: type === 'mouseDown' ? 1 : 0,
              }
        await connection.call('Input.dispatchMouseEvent', input, sessionId)
      },
    }
    return {
      page,
      targetId: target.targetId,
      errors,
      async activateAttack() {
        assert.equal(
          await page.executeJavaScript(`(() => {
        const button = document.querySelector('[data-action="attack-target"]:enabled');
        if (!button) return false;
        button.click();
        return true;
      })()`),
          true,
          'The Attack control became disabled before activation',
        )
      },
      async capture(filename: string) {
        const { data } = await connection.call<{ data: string }>(
          'Page.captureScreenshot',
          { format: 'png', fromSurface: true, captureBeyondViewport: false },
          sessionId,
        )
        await writeFile(filename, Buffer.from(data, 'base64'), { flag: 'wx', mode: 0o600 })
      },
    }
  }
  throw Error('The installed desktop did not open its game page')
}

function within(rootPath: string, filename: string) {
  const relative = path.relative(rootPath, filename)
  return relative !== '' && !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative)
}

async function fileHash(filename: string) {
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(filename)) digest.update(chunk)
  return digest.digest('hex')
}

async function extractAppImage(artifact: string, work: string) {
  const file = await open(artifact, 'r')
  try {
    assert.ok((await file.stat()).isFile(), 'Choose a Type 2 AppImage file')
    const header = Buffer.alloc(11)
    assert.equal((await file.read(header, 0, header.length, 0)).bytesRead, header.length)
    assert.equal(header.subarray(0, 4).toString('hex'), '7f454c46', 'Expected an ELF AppImage')
    assert.equal(header.subarray(8).toString('hex'), '414902', 'Expected a Type 2 AppImage')
  } finally {
    await file.close()
  }
  const sha256 = await fileHash(artifact)
  const env = { ...process.env, PATH: '/usr/bin:/bin' } as NodeJS.ProcessEnv
  for (const key of ['APPIMAGE_EXTRACT_AND_RUN', 'APPIMAGE', 'APPDIR', 'ARGV0']) delete env[key]
  const child = spawn(artifact, ['--appimage-extract'], {
    cwd: work,
    env,
    stdio: ['ignore', 'ignore', 'pipe'],
    timeout: 120_000,
    killSignal: 'SIGKILL',
  })
  let log = ''
  child.stderr.on('data', (bytes: Buffer) => {
    log = (log + bytes.toString()).slice(-4000)
  })
  const [code, signal] = await once(child, 'close')
  assert.equal(code, 0, `AppImage extraction failed (${signal ?? code})${log ? '\n' + log : ''}`)
  assert.equal(await fileHash(artifact), sha256, 'The AppImage changed during extraction')
  const prefix = await realpath(path.join(work, 'squashfs-root'))
  assert.ok(within(work, prefix), 'AppImage extraction escaped project scratch')
  const launcher = path.join(prefix, 'AppRun')
  assert.equal(
    await realpath(launcher),
    path.join(prefix, 'openarcanum'),
    'AppRun does not resolve to the extracted launcher',
  )
  return { launcher, prefix, artifact: { file: artifact, sha256, extraction: 'appimage-extract' } }
}

async function packagePayload(launcher: string, prefix: string): Promise<PackagePayload> {
  const app = path.join(prefix, 'runtime/resources/app')
  const executable = await realpath(path.join(prefix, 'runtime/electron'))
  const authority = await realpath(path.join(app, '@openarcanum/agate/dist/authority.cjs'))
  const main = await realpath(path.join(app, 'dist-electron/main.cjs'))
  const preload = await realpath(path.join(app, 'dist-electron/preload.cjs'))
  const ui = await realpath(path.join(app, 'dist/index.html'))
  assert.ok(
    [await realpath(launcher), executable, authority, main, preload, ui].every(file => within(prefix, file)),
    'A packaged runtime file resolved outside its package',
  )
  return { launcher, prefix, executable, authority, main, preload, ui }
}

async function payloadHashes(payload: PackagePayload) {
  const { launcher, executable, authority, main, preload, ui } = payload
  return {
    launcherSha256: await fileHash(launcher),
    electronSha256: await fileHash(executable),
    authoritySha256: await fileHash(authority),
    mainSha256: await fileHash(main),
    preloadSha256: await fileHash(preload),
    uiSha256: await fileHash(ui),
  }
}

async function processLimits(pid: number) {
  const limits = await readFile(`/proc/${pid}/limits`, 'utf8')
  const data = /^Max data size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits)
  assert.deepEqual(data?.slice(1), [String(allowedData), String(allowedData)])
  return { dataSoftBytes: Number(data![1]), dataHardBytes: Number(data![2]) }
}

async function packageProcesses(
  pid: number,
  authorityPid: number,
  renderer: { pid: number; heapLimitBytes: number },
  payload: PackagePayload,
) {
  const entry = payload.authority
  const executable = await realpath(`/proc/${pid}/exe`)
  const authorityExecutable = await realpath(`/proc/${authorityPid}/exe`)
  const command = (await readFile(`/proc/${authorityPid}/cmdline`, 'utf8')).split('\0')
  assert.equal(executable, payload.executable)
  assert.equal(authorityExecutable, executable)
  const authorityFile = command.find(arg => arg.endsWith('/dist/authority.cjs'))
  assert.ok(authorityFile, 'The running authority did not launch its installed script')
  assert.equal(await realpath(authorityFile), entry)
  assert.ok([oldSpace, semiSpace, '--v8-pool-size=1'].every(switchName => command.includes(switchName)))
  // Chromium may rewrite the process title as one argument containing the
  // complete command line. The renderer's V8 limit independently checks it.
  const rendererCommand = (await readFile(`/proc/${renderer.pid}/cmdline`, 'utf8')).replaceAll('\0', ' ')
  assert.ok(
    rendererCommand.includes(`--js-flags=${oldSpace} ${semiSpace}`),
    'The installed renderer is missing its V8 flags',
  )
  assert.ok(
    renderer.heapLimitBytes > 0 && renderer.heapLimitBytes <= 560 * 1024 * 1024,
    `Renderer V8 heap limit was ${renderer.heapLimitBytes} bytes`,
  )
  return {
    pid,
    authorityPid,
    executable,
    entry,
    electronSha256: await fileHash(`/proc/${pid}/exe`),
    authoritySha256: await fileHash(entry),
    launcherLimits: await processLimits(pid),
    authorityLimits: await processLimits(authorityPid),
    renderer: { ...renderer, limits: await processLimits(renderer.pid) },
  }
}

function checkedLanding(
  reading: AlphaDesktopState,
  map: string,
  position: readonly number[],
  sound: readonly number[],
  opponent: string,
): Landing {
  assert.deepEqual([reading.map, reading.location, reading.sound], [map, position, sound])
  const overlays = reading.overlays
  assert.ok(overlays?.playback)
  assert.deepEqual([overlays.mapId, overlays.mapEpoch, overlays.epoch], [map, reading.epoch, reading.scriptEpoch])
  const playback = overlays.playback
  assert.deepEqual(
    [playback.mapId, playback.mapEpoch, playback.epoch, playback.disposed, playback.error],
    [map, reading.epoch, reading.scriptEpoch, false, null],
  )
  if (map === temple.name) {
    assert.deepEqual(overlays.spellActors, ['0'])
    assert.ok(overlays.laneActors.every(actor => actor === '0'))
  } else assert.ok(overlays.spellActors.includes('0') && overlays.spellActors.includes(opponent))
  return {
    map,
    location: reading.location,
    sound: reading.sound,
    epoch: reading.epoch,
    scriptEpoch: reading.scriptEpoch,
  }
}

async function playPhase(
  phase: 'save' | 'load',
  launch: {
    payload: PackagePayload
    env: NodeJS.ProcessEnv
    output: string
    work: string
    data: string
    checkpoint: string
    software: string[]
  },
  preset: Preset,
) {
  const { payload, env, output, work, data, checkpoint, software } = launch
  const { opponent, dagger, sogg } = preset
  const app = spawn(
    payload.launcher,
    [
      ...software,
      '--remote-debugging-address=127.0.0.1',
      '--remote-debugging-port=0',
      `--user-data-dir=${path.join(work, 'profile')}`,
    ],
    { cwd: work, env, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  const closed = once(app, 'close')
  void closed.catch(() => {})
  let connection: CdpConnection | undefined,
    targetId: string | undefined,
    failure: Error | undefined,
    log = ''
  let completed = false
  const readOutput = (bytes: Buffer) => {
    log = (log + bytes.toString()).slice(-8192)
  }
  app.stdout.on('data', readOutput)
  app.stderr.on('data', readOutput)
  app.on('error', error => {
    failure = error
  })
  const open = () => {
    if (failure) throw failure
    if (app.exitCode !== null || app.signalCode !== null)
      throw Error(`The installed desktop exited (${app.exitCode ?? app.signalCode})`)
  }
  const captures: string[] = []
  try {
    let debuggerEndpoint: URL | undefined
    for (const deadline = Date.now() + 25_000; !debuggerEndpoint && Date.now() < deadline; await delay(100)) {
      open()
      const address = /DevTools listening on (ws:\/\/127\.0\.0\.1:[\d]+\/devtools\/browser\/[a-f0-9-]+)/i.exec(log)?.[1]
      if (address) debuggerEndpoint = new URL(address)
    }
    assert.ok(debuggerEndpoint, 'The installed desktop did not open a loopback DevTools session')
    connection = await openCdp(debuggerEndpoint)
    const desktop = await desktopPage(connection, open)
    const { page } = desktop
    targetId = desktop.targetId
    const route = createAlphaDesktopRoute(preset)
    const {
      state,
      waitFor,
      click,
      clickButton,
      selectOption,
      equipped,
      recruitSogg,
      prepareCampaign,
      clickTravelTarget,
      waitForCombat,
    } = route
    const capture = async (label: string) => {
      const name = `${phase}-${label}.png`
      await desktop.capture(path.join(output, name))
      captures.push(name)
    }
    const entry = await waitFor(page, row => !!row.click, 30_000)
    assert.ok(entry.click)
    await click(page, entry.click)
    const origin = await waitFor(page, row => row.ready && row.map === town.name && row.frame > 2, 100_000)
    assert.deepEqual(origin.location, preset.spawn)
    const runtime =
      (await page.executeJavaScript(`(async () => ({...await window.openArcanumDesktop.getLocalServerState(),
      versions: window.openArcanumDesktop.versions, dataPath: window.openArcanumDesktop.config.dataPath,
      compatibilityMode: window.openArcanumDesktop.compatibilityMode,
      hasRequireNode: typeof globalThis.requireNode !== 'undefined',
      hasNodeProcess: typeof globalThis.process !== 'undefined',
      renderer: {pid: (await window.openArcanumDesktop.getRendererRuntime()).pid,
        heapLimitBytes: performance.memory?.jsHeapSizeLimit ?? 0}}))()`)) as {
        state: string
        pid: number
        versions: { electron: string; node: string }
        dataPath: string
        compatibilityMode: boolean
        hasRequireNode: boolean
        hasNodeProcess: boolean
        renderer: { pid: number; heapLimitBytes: number }
      }
    assert.ok(app.pid && runtime.state === 'running' && runtime.pid > 0)
    assert.equal(
      runtime.compatibilityMode,
      false,
      'Packaged renderer must run with context isolation and sandboxing enabled',
    )
    assert.equal(runtime.hasRequireNode, false, 'Packaged renderer must not expose requireNode')
    assert.equal(runtime.hasNodeProcess, false, 'Packaged renderer must not expose Node process')
    assert.equal(await realpath(runtime.dataPath), data)
    const processes = {
      ...(await packageProcesses(app.pid, runtime.pid, runtime.renderer, payload)),
      versions: runtime.versions,
    }
    console.info(`Installed ${phase} session loaded Shrouded Hills with the packaged authority`)

    const travel = async (
      target: string,
      map: string,
      fromEpoch: number,
      landing: readonly number[],
      sound: readonly number[],
    ) => {
      await clickTravelTarget(page, target)
      const arrived = await waitFor(
        page,
        row => {
          if (row.lastCommand?.targetId === target && row.lastCommand.status === 'interrupted')
            throw Error(row.lastCommand.message ?? 'Travel was interrupted')
          if (row.interaction?.targetId === target && row.interaction.status === 'rejected')
            throw Error(row.interaction.message ?? 'Travel was refused')
          return row.ready && row.map === map && row.epoch > fromEpoch
        },
        300_000,
      )
      return checkedLanding(arrived, map, landing, sound, opponent)
    }
    const pausedCheckpoint = async (action: 'save' | 'load') => {
      await clickButton(page, 'toggle-pause')
      await waitFor(page, row => row.paused, 30_000)
      await clickButton(page, action === 'save' ? 'save-checkpoint' : 'load-checkpoint')
      const reading = await waitFor(
        page,
        row => {
          if (row.checkpoint?.status === 'rejected')
            throw Error(row.checkpoint.message ?? `Checkpoint ${action} was rejected`)
          return (
            row.ready &&
            row.map === temple.name &&
            row.paused &&
            row.checkpoint?.action === action &&
            row.checkpoint.status === 'completed'
          )
        },
        75_000,
      )
      assert.ok(equipped(reading, dagger))
      const landing = checkedLanding(reading, temple.name, temple.start, [0, 0], opponent)
      const placement = reading.party?.placement
      assert.equal(placement?.mapId, town.name)
      const { savedAt } = reading.checkpoint!
      await capture(`${action}-temple`)
      await clickButton(page, 'toggle-pause')
      await waitFor(page, row => !row.paused, 30_000)
      return { landing, placement, savedAt }
    }
    const returnToTown = async (fromEpoch: number) => {
      const landing = await travel(exit, town.name, fromEpoch, [84178, 90220], [4, 30])
      await clickButton(page, 'refresh-character')
      await waitFor(page, row => row.commandReady && row.party?.characterStatus === 'ready', 45_000)
      // Waiting companions no longer have an active party button. The normal
      // owner-only companion read still verifies they do not follow the PC.
      await page.executeJavaScript('globalThis.AGate._engine.client.refreshCompanions().then(() => true)')
      const reading = await waitFor(
        page,
        row =>
          row.commandReady &&
          equipped(row, dagger) &&
          row.party?.characterStatus === 'ready' &&
          row.party.charisma === 9 &&
          row.party.points === 4 &&
          row.party.companionStatus === 'ready' &&
          !row.party.follower &&
          row.party.placement?.mapId === town.name,
        45_000,
      )
      const { charisma, points, placement } = reading.party!
      const vitals = (await page.executeJavaScript(`(async () => {
        const view = await globalThis.AGate._engine.client.refreshCombat();
        return view.targets.find(row => row.id === ${JSON.stringify(opponent)})?.vitals;
      })()`)) as Vitals | undefined
      assert.ok(vitals)
      await capture('town-return')
      return { landing, charisma, points, placement, vitals }
    }
    if (phase === 'load') {
      const resumed = await pausedCheckpoint('load')
      assert.ok(resumed.landing.scriptEpoch > origin.scriptEpoch)
      const returned = await returnToTown(resumed.landing.epoch)
      assert.deepEqual(desktop.errors, [])
      completed = true
      return { processes, resumed, returned, captures }
    }

    await capture('town-start')
    const william = await prepareCampaign(page, dagger, origin, () => capture('william-dialogue'))
    await waitFor(page, row => row.commandReady, 45_000)
    await page.executeJavaScript('globalThis.AGate._engine.client.refreshCombat().then(() => true)')
    await waitForCombat(page, row => row.backend === 'source-native' && !!row.target && row.canReady)
    await selectOption(page, '#combat-target', opponent)
    await clickButton(page, 'toggle-combat-mode')
    await waitFor(page, row => row.commandReady && equipped(row, dagger, true), 45_000)
    const isReady = (row: CombatReading) =>
      row.phase === 'idle' && row.status === 'ready' && row.target?.attackable && row.canAttack
    let before = await waitForCombat(page, isReady),
      impact: Strike | undefined,
      last: CombatReading | undefined
    const combatBefore = before.target.vitals,
      attempts: { before: Vitals; after: Vitals; strikeFrames: Strike[] }[] = []
    // Observe real validated socket snapshots without replacing commands or
    // injecting an RNG seed. The test only submits the visible Attack action.
    await page.executeJavaScript(`(() => {
      const client = globalThis.AGate._engine.client;
      const hits = [], commands = [], observe = () => {
        const snapshot = client.authority.snapshot;
        const pc = snapshot.actors.find(row => row.id === '0'), pose = pc?.sourcePose?.attack;
        if (!pose || pose.weapon !== 2 || pose.frame !== 3 || pc.lastCommand?.type !== 'attack') return;
        const vitals = snapshot.resources?.actors.find(row => row.id === ${JSON.stringify(opponent)});
        if (vitals && hits.length < 512) hits.push({commandId: pc.lastCommand.id,
          weapon: pose.weapon, frame: pose.frame, health: vitals.hitPoints, fatigue: vitals.fatiguePoints});
      };
      const observeCommand = (event, cmd) => {
        if (event === 'authority:command' && ['combat', 'attack'].includes(cmd?.type) && commands.length < 50)
          commands.push({id: cmd.id, type: cmd.type, target: cmd.targetId, revision: cmd.expectedRevision});
      };
      client.authority.socket.on('authority:snapshot', observe);
      client.authority.socket.onAnyOutgoing(observeCommand);
      globalThis.__installedAlphaStrikes = {hits, commands, stop() {
        client.authority.socket.off('authority:snapshot', observe);
        client.authority.socket.offAnyOutgoing(observeCommand);
      }};
    })()`)
    for (let attempt = 0; attempt < 6; attempt++) {
      await waitFor(page, row => row.commandReady, 30_000)
      before = await waitForCombat(page, isReady)
      await desktop.activateAttack()
      const active = await waitForCombat(
        page,
        row => row.command === 'attack' && row.commandId !== before.commandId,
        40_000,
      ).catch(async (error: unknown) => {
        const commands = await page.executeJavaScript('globalThis.__installedAlphaStrikes.commands')
        throw Error(`Installed attack was not confirmed. Combat commands: ${JSON.stringify(commands)}`, {
          cause: error,
        })
      })
      console.info(`Installed authority accepted Attack ${active.commandId}`)
      last = await waitForCombat(page, row => isReady(row) && row.commandId === active.commandId, 180_000)
      const strikeFrames = (
        (await page.executeJavaScript('globalThis.__installedAlphaStrikes.hits')) as Strike[]
      ).filter(row => row.commandId === active.commandId)
      attempts.push({ before: before.target.vitals, after: last.target.vitals, strikeFrames })
      impact = strikeFrames.find(
        row => row.health < before.target.vitals.health && row.fatigue < before.target.vitals.fatigue,
      )
      if (impact) {
        assert.deepEqual([last.target.vitals.health, last.target.vitals.fatigue], [impact.health, impact.fatigue])
        break
      }
      before = last
    }
    await page.executeJavaScript('globalThis.__installedAlphaStrikes.stop()')
    assert.ok(impact && last, `No dagger hit was observed at the strike frame: ${JSON.stringify(attempts)}`)
    const fought = { before: combatBefore, after: last.target.vitals, impact, attempts }
    console.info('Installed dagger dealt damage on the strike frame')
    await clickButton(page, 'toggle-combat-mode')
    await waitFor(page, row => equipped(row, dagger) && row.commandReady, 45_000)
    const party = await recruitSogg(page, sogg, async () => {
      await delay(1_200)
      // An idle Source clock need not publish another snapshot. Wait for a
      // stable mutation revision and a current private dialogue page.
      let mutationRevision = -1,
        changedAt = Date.now()
      const ready = await waitFor(
        page,
        row => {
          if (row.mutationRevision !== mutationRevision) {
            mutationRevision = row.mutationRevision
            changedAt = Date.now()
          }
          return (
            row.dialogue?.status === 'ready' &&
            row.commandReady &&
            (row.dialogue.revision ?? 0) >= mutationRevision &&
            Date.now() - changedAt >= 500
          )
        },
        30_000,
      )
      return ready.revision
    })
    const waiting = (await state(page)).party?.placement
    assert.equal(waiting?.mapId, town.name)
    await capture('sogg-waiting')
    const inside = await travel(entrance, temple.name, origin.epoch, temple.start, [0, 0])
    const saved = await pausedCheckpoint('save')
    const bytes = await readFile(checkpoint)
    const document = JSON.parse(bytes.toString()) as Parameters<typeof readAlphaCampaignCheckpoint>[0] & {
      mapId: string
      actor: { location: number[] }
    }
    assert.deepEqual([document.mapId, document.actor.location], [temple.name, temple.start])
    const records = readAlphaCampaignCheckpoint(document, opponent, sogg)
    const member = records.party?.member
    assert.equal(member?.state, 'waiting')
    assert.ok((member.waitDeadlineGameMs ?? 0) > 0)
    assert.deepEqual(
      [
        member.leaderId,
        records.party?.listed,
        (records.party?.flags ?? 0) & 8,
        records.party?.charisma,
        records.party?.points,
        records.party?.charismaPurchases,
      ],
      ['0', false, 8, 9, 4, 1],
    )
    assert.equal(records.completedDialogue, 1)
    assert.equal((records.dialogueAttachment?.flags ?? 0) & 4, 4)
    assert.equal(records.equipment?.slots.find(row => row.slot === 'weapon')?.itemId, dagger)
    const returned = await returnToTown(saved.landing.epoch)
    assert.deepEqual(returned.placement, waiting)
    assert.deepEqual(saved.placement, waiting)
    assert.deepEqual(
      [returned.vitals.life, returned.vitals.health, returned.vitals.maxHealth, returned.vitals.maxFatigue],
      [fought.after.life, fought.after.health, fought.after.maxHealth, fought.after.maxFatigue],
    )
    assert.ok(
      returned.vitals.fatigue >= fought.after.fatigue && returned.vitals.fatigue <= fought.after.maxFatigue,
      'Unexpected post-hit fatigue recovery',
    )
    assert.deepEqual(desktop.errors, [])
    completed = true
    return { processes, william, fought, party, inside, saved, returned, records, captures }
  } catch (error) {
    await writeFile(path.join(output, `${phase}-failure.log`), log, { flag: 'wx', mode: 0o600 })
    throw error
  } finally {
    const kill = setTimeout(() => app.kill('SIGKILL'), 8_000).unref()
    try {
      if (connection && targetId) await connection.call('Target.closeTarget', { targetId }).catch(() => {})
      else if (app.exitCode === null && app.signalCode === null) app.kill()
      const [code, signal] = await closed
      if (completed) assert.equal(code, 0, `Installed ${phase} desktop did not shut down cleanly (${signal ?? code})`)
    } finally {
      clearTimeout(kill)
      connection?.close()
    }
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      launcher: { type: 'string' },
      appimage: { type: 'string' },
      data: { type: 'string' },
      out: { type: 'string' },
      'profile-root': { type: 'string' },
      'save-dir': { type: 'string' },
      xvfb: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  })
  if (values.help) {
    console.info(argsHelp)
    return
  }
  assert.equal(process.platform, 'linux')
  const profileRoot = values['profile-root'] ? await realpath(values['profile-root']) : undefined
  const explicitData = values.data ?? process.env.OPENARCANUM_DATA_PATH
  assert.ok(
    Boolean(values.launcher) !== Boolean(values.appimage) && (profileRoot || explicitData) && values.out,
    argsHelp,
  )
  assert.ok(
    !profileRoot || (!values.data && !values['save-dir']),
    'Use the imported profile defaults or explicit data and save paths',
  )
  assert.equal(
    process.env.OPENARCANUM_LOCAL_TMP_ROOT,
    path.join(root, 'local-tmp'),
    'Use the project-local temporary directory launcher',
  )
  const scratch = await realpath(tmpdir())
  assert.equal(
    scratch,
    await realpath(path.join(root, 'local-tmp/scratch')),
    'Use project-local scratch for package extraction',
  )
  assert.ok(
    [oldSpace, semiSpace].every(value => process.execArgv.includes(value)),
    'Use the 512 MiB/8 MiB V8 limits for the driver',
  )
  await processLimits(process.pid)
  const packagePath = await realpath(values.appimage ?? values.launcher!)
  const data = await realpath(
      profileRoot ? path.join(profileRoot, 'data/openarcanum/shrouded-hills/melee-world') : explicitData!,
    ),
    output = path.resolve(values.out)
  const manifest = await readFile(path.join(data, 'alpha-world-manifest.json')),
    worldSha256 = hash(manifest)
  const header = JSON.parse(manifest.toString()) as { format: string; sourceProfile: string; melee?: Preset }
  assert.equal(header.format, 'openarcanum-alpha-world')
  assert.equal(header.sourceProfile, alphaSourceProfile)
  assert.ok(
    header.melee?.opponent && header.melee.dagger && header.melee.sogg,
    'Choose the party-enabled alpha campaign',
  )
  await mkdir(path.dirname(output), { recursive: true })
  await mkdir(output, { mode: 0o700 })
  const work = await mkdtemp(path.join(scratch, 'openarcanum-installed-witness-'))
  let display: Awaited<ReturnType<typeof startAlphaDisplay>> | undefined
  try {
    const extracted = values.appimage ? await extractAppImage(packagePath, work) : undefined
    const payload = await packagePayload(
      extracted?.launcher ?? packagePath,
      extracted?.prefix ?? path.dirname(packagePath),
    )
    const hashes = await payloadHashes(payload)
    const saveDirectory = profileRoot
      ? path.join(profileRoot, 'data/openarcanum/saves')
      : values['save-dir']
        ? path.resolve(values['save-dir'])
        : path.join(work, 'saves')
    if (values['save-dir']) {
      await mkdir(path.dirname(saveDirectory), { recursive: true })
      await mkdir(saveDirectory, { mode: 0o700 })
    }
    if (values.xvfb) display = await startAlphaDisplay(root, work)
    const xdg = profileRoot ?? work
    const env: NodeJS.ProcessEnv = {
      ...(display?.env ?? process.env),
      PATH: '/usr/bin:/bin',
      XDG_DATA_HOME: path.join(xdg, 'data'),
      XDG_CONFIG_HOME: path.join(xdg, 'config'),
      XDG_CACHE_HOME: path.join(xdg, 'cache'),
      XDG_STATE_HOME: path.join(xdg, 'state'),
      NODE_OPTIONS: `${oldSpace} ${semiSpace}`,
    }
    for (const key of [
      'ELECTRON_RUN_AS_NODE',
      'OPENARCANUM_DEVELOPMENT_MAP',
      'OPENARCANUM_SCRIPT_MANIFEST',
      'OPENARCANUM_MODULE',
      'OPENARCANUM_DATA_PATH',
      'OPENARCANUM_ALPHA_SAVE_DIR',
    ])
      delete env[key]
    if (!profileRoot) {
      env.OPENARCANUM_DATA_PATH = data
      env.OPENARCANUM_ALPHA_SAVE_DIR = saveDirectory
    }
    const software = display
      ? [
          '--ozone-platform=x11',
          '--force-device-scale-factor=1',
          '--ignore-gpu-blocklist',
          '--use-gl=angle',
          '--use-angle=swiftshader',
          '--enable-unsafe-swiftshader',
        ]
      : []
    const checkpoint = path.join(saveDirectory, `alpha-${worldSha256}.json`)
    if (profileRoot)
      await assert.rejects(
        () => lstat(checkpoint),
        { code: 'ENOENT' },
        'The imported profile already has a route checkpoint',
      )
    const launch = { payload, env, output, work, data, checkpoint, software }
    const saved = await playPhase('save', launch, header.melee)
    assert.ok(saved.saved)
    assert.throws(
      () => process.kill(saved.processes.authorityPid, 0),
      { code: 'ESRCH' },
      'The first authority must exit before restart',
    )
    const checkpointSha256 = await fileHash(checkpoint)
    const loaded = await playPhase('load', launch, header.melee)
    assert.ok(loaded.resumed)
    assert.throws(
      () => process.kill(loaded.processes.authorityPid, 0),
      { code: 'ESRCH' },
      'The fresh authority must exit after returning',
    )
    assert.notEqual(saved.processes.pid, loaded.processes.pid)
    assert.notEqual(saved.processes.authorityPid, loaded.processes.authorityPid)
    for (const phase of [saved, loaded]) {
      assert.equal(phase.processes.electronSha256, hashes.electronSha256)
      assert.equal(phase.processes.authoritySha256, hashes.authoritySha256)
    }
    assert.deepEqual(await payloadHashes(payload), hashes, 'The package payload changed during the route')
    if (extracted)
      assert.equal(await fileHash(packagePath), extracted.artifact.sha256, 'The AppImage changed during the route')
    assert.equal(checkpointSha256, await fileHash(checkpoint), 'Loading changed the checkpoint bytes')
    assert.deepEqual(
      [loaded.resumed.landing.location, loaded.resumed.landing.sound, loaded.resumed.placement, loaded.resumed.savedAt],
      [saved.saved.landing.location, saved.saved.landing.sound, saved.saved.placement, saved.saved.savedAt],
    )
    assert.deepEqual(
      [loaded.returned.charisma, loaded.returned.points, loaded.returned.placement, loaded.returned.vitals],
      [saved.returned.charisma, saved.returned.points, saved.returned.placement, saved.returned.vitals],
    )
    const report = {
      format: 'openarcanum-installed-alpha-desktop',
      version: 1,
      launcher: payload.launcher,
      ...hashes,
      ...(extracted ? { artifact: extracted.artifact } : {}),
      worldSha256,
      checkpointSha256,
      ...(profileRoot ? { profileDefaults: true } : {}),
      ...(values['save-dir'] ? { checkpoint } : {}),
      saved,
      loaded,
    }
    await writeFile(path.join(output, 'receipt.json'), JSON.stringify(report, null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    })
    console.info(`Verified the installed Shrouded Hills route. Evidence saved in ${output}`)
  } finally {
    display?.server.kill()
    await rm(work, { recursive: true, force: true })
  }
}

try {
  await main()
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
