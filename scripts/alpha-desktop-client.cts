// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import childProcess, {type ChildProcess} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {app, type WebContents} from 'electron'

const {ALPHA_BENCH_WORK: work, ALPHA_BENCH_PROFILE: profile, ALPHA_BENCH_MELEE: meleeMode} = process.env
assert.ok(work)
const root = process.cwd(), engine = path.join(root, '@openarcanum/agate/dist/authority.cjs')
let authority: ChildProcess | undefined
const originalFork = childProcess.fork
childProcess.fork = function(filename, ...args: unknown[]) {
  if (path.resolve(String(filename)) !== engine) return Reflect.apply(originalFork, this, [filename, ...args])
  assert.equal(authority, undefined, 'Expected a single local authority')
  authority = Reflect.apply(originalFork, this, [path.join(work, 'authority.cjs'), ...args]) as ChildProcess
  authority.stderr?.pipe(process.stderr, {end: false})
  return authority
}

app.setPath('userData', path.join(work, 'electron-profile'))
const town = 'Arcanum1-024-fixed', temple = 'Shrouded Hills-Panarii Temple Lev 1'
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')
const entrance = town + '/Sector/1315/1409/Scenery/static-' + hash(JSON.stringify([town, 1409, 1315, 83])) + '.json'
const exit = temple + '/Sector/1/1/Scenery/27848CE5-A764-4660-B979-1A6C6FEC4CC9.json'
const opponent = town + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const errors: string[] = []

interface State {
  click: {x: number; y: number} | null
  error: string | null
  ready: boolean
  frame: number
  map: string
  location: number[]
  epoch: number
  sound: number[] | null
  targets: string[]
}

async function state(contents: WebContents): Promise<State> {
  return contents.executeJavaScript(`(() => {
    const client = globalThis.AGate?._engine?.client, snapshot = client?.authorityState;
    const start = document.querySelector('[data-action="start-game"]:enabled')?.getBoundingClientRect();
    const frame = client?.scene?.frameCount ?? 0;
    return {click: start ? {x: Math.round(start.x + start.width / 2), y: Math.round(start.y + start.height / 2)} : null,
      error: document.querySelector('[role="alert"]')?.textContent ?? null,
      ready: client?.ready === true && !client.mapLoading && !client.mapActivationPending && !!document.querySelector('canvas'),
      frame, map: snapshot?.mapId, location: snapshot?.actors?.find(actor => actor.id === '0')?.location,
      epoch: snapshot?.mapEpoch, sound: snapshot?.soundScheme ? [snapshot.soundScheme.music, snapshot.soundScheme.ambient] : null,
      targets: snapshot?.scriptTargets?.map(target => target.id) ?? []};
  })()`)
}

async function waitFor(contents: WebContents, predicate: (value: State) => boolean, timeout: number) {
  let value
  for (const deadline = Date.now() + timeout; Date.now() < deadline; await delay(200)) {
    value = await state(contents)
    if (value.error) throw new Error(value.error)
    if (predicate(value)) return value
  }
  throw new Error('Timed out waiting for desktop state ' + JSON.stringify(value))
}

async function request(type: 'start' | 'stop') {
  const child = authority
  assert.ok(child)
  const reply = type === 'start' ? 'alpha-bench-started' : 'alpha-bench-samples'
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
    child.send({type: 'alpha-bench-' + type, profile: profile === '1'}, error => {if (error) settle(error)})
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
    capture.uses.push({ackMs: performance.now() - start, path: ack.path});
    return ack;
  };
  const attack = client.authority.attack;
  client.authority.attack = async function(...args) {
    const start = performance.now();
    const ack = await attack.apply(this, args);
    capture.attackAcknowledgements.push(performance.now() - start);
    return ack;
  };
  globalThis.__alphaDesktopCapture = capture;
  requestAnimationFrame(sample);
})()`

type CombatReading = {
  phase: string; backend: string; status: string; target: {id: string; attackable: boolean; reason?: string; vitals: {health: number; fatigue: number}};
  canReady: boolean; canAttack: boolean; poses: number; acknowledgements: number; command?: string; connected: boolean;
  clock?: number; revision?: number;
}

async function readCombat(contents: WebContents): Promise<CombatReading> {
  return contents.executeJavaScript(`(() => {
    const client = globalThis.AGate._engine.client, combat = client.combatState, capture = globalThis.__alphaDesktopCapture;
    return {phase: combat?.phase, backend: combat?.backend, status: combat?.status,
      target: combat?.targets?.find(row => row.id === ${JSON.stringify(opponent)}),
      canReady: !!document.querySelector('[data-action="toggle-combat-mode"]:enabled'),
      canAttack: !!document.querySelector('[data-action="attack-target"]:enabled'),
      poses: capture?.attackPoses?.length ?? 0, acknowledgements: capture?.attackAcknowledgements?.length ?? 0,
      command: client.authorityState.actors.find(actor => actor.id === '0')?.lastCommand?.type,
      clock: client.authorityState.resources?.clockMs, revision: client.authorityState.revision,
      connected: client.authority.socket?.connected === true};
  })()`)
}

async function waitForCombat(contents: WebContents, predicate: (reading: CombatReading) => boolean, timeout = 90_000) {
  let last: CombatReading | undefined
  for (const deadline = Date.now() + timeout; Date.now() < deadline; await delay(100)) {
    last = await readCombat(contents)
    if (!last.connected) throw Error('The desktop authority disconnected during combat')
    if (predicate(last)) return last
  }
  throw new Error('Timed out waiting for desktop combat ' + JSON.stringify(last))
}

async function click(contents: WebContents, point: {x: number; y: number}) {
  contents.sendInputEvent({type: 'mouseMove', ...point})
  contents.sendInputEvent({type: 'mouseDown', button: 'left', clickCount: 1, ...point})
  contents.sendInputEvent({type: 'mouseUp', button: 'left', clickCount: 1, ...point})
}

async function clickCombatButton(contents: WebContents, action: 'toggle-combat-mode' | 'attack-target') {
  const point = await contents.executeJavaScript(`(() => {
    const button = document.querySelector('[data-action="${action}"]:enabled');
    if (!button) return null;
    button.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
    const rect = button.getBoundingClientRect(), x = Math.round(rect.left + rect.width / 2), y = Math.round(rect.top + rect.height / 2);
    return button.contains(document.elementFromPoint(x, y)) ? {x, y} : null;
  })()`)
  assert.ok(point, `Combat button unavailable: ${action}`)
  await click(contents, point)
}

async function fight(contents: WebContents) {
  await contents.executeJavaScript('globalThis.AGate._engine.client.refreshCombat()')
  const initial = await waitForCombat(contents, row => row.backend === 'source-native' && !!row.target && row.canReady, 60_000)
  await clickCombatButton(contents, 'toggle-combat-mode')
  const ready = (row: CombatReading) => row.phase === 'idle' && row.status === 'ready' && row.target?.attackable && row.canAttack
  const before = await waitForCombat(contents, ready)
  await contents.executeJavaScript(startFrames)
  await request('start')
  const attacks = []
  const maxAttacks = process.env.ALPHA_BENCH_MELEE_SEED === undefined ? 6 : 1
  for (let attempt = 0; attempt < maxAttacks; attempt++) {
    const started = performance.now()
    await clickCombatButton(contents, 'attack-target')
    await waitForCombat(contents, row => row.acknowledgements > attempt && row.phase === 'attacking' && row.command === 'attack')
    const after = await waitForCombat(contents, row => row.acknowledgements > attempt && ready(row), 180_000)
    attacks.push({wallMs: performance.now() - started, targetVitals: after.target.vitals})
    if (after.target.vitals.health < before.target.vitals.health && after.target.vitals.fatigue < before.target.vitals.fatigue) {
      assert.ok(after.poses > 0, 'The renderer never observed an attack pose')
      return {supported: true, target: initial.target.id, before: before.target.vitals, after: after.target.vitals, attacks}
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
      const origin = await waitFor(contents, value => value.ready && value.map === town && value.frame > 2, 60_000)
      const manifest = readFileSync(path.join(process.env.OPENARCANUM_DATA_PATH!, 'alpha-world-manifest.json'))
      if (meleeMode === '1') assert.deepEqual(origin.location, JSON.parse(manifest.toString()).melee.spawn)
      const melee = meleeMode === '1' ? await fight(contents) : await contents.executeJavaScript(`(async () => {
        const client = globalThis.AGate._engine.client;
        const combat = await client.refreshCombat();
        return {supported: combat?.supported === true, targets: combat?.targets?.length ?? 0,
          attackButton: !!document.querySelector('[data-action="attack-target"]:enabled')};
      })()`)

      const follow = async (id: string, map: string, epoch: number) => {
        const start = performance.now()
        const [landing] = await Promise.all([
          waitFor(contents, value => value.ready && value.map === map && value.epoch > epoch, 95_000),
          contents.executeJavaScript(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)}).then(() => true)`),
        ])
        return {map, location: landing.location, sound: landing.sound, epoch: landing.epoch, elapsedMs: performance.now() - start}
      }
      const routes = []
      if (meleeMode !== '1') {
        assert.deepEqual(origin.location, [84191, 90237])
        assert.ok(origin.targets.includes(entrance))
        await contents.executeJavaScript(startFrames)
        await request('start')
        const inside = await follow(entrance, temple, origin.epoch)
        assert.deepEqual(inside.location, [83, 98])
        assert.deepEqual(inside.sound, [0, 0])
        const returned = await follow(exit, town, inside.epoch)
        assert.deepEqual(returned.location, [84178, 90220])
        assert.deepEqual(returned.sound, [4, 30])
        routes.push(inside, returned)
      }
      const renderer = await contents.executeJavaScript(`(() => {
        const capture = globalThis.__alphaDesktopCapture, client = globalThis.AGate._engine.client;
        capture.active = false;
        return {...capture, lastFrame: client.scene.frameCount};
      })()`)
      const {profile: cpu, ...samples} = await request('stop')
      writeFileSync(path.join(work, 'samples.json'), JSON.stringify({
        worldSha256: hash(manifest), electron: process.versions.electron, origin, routes, melee, renderer, authority: samples, errors,
      }) + '\n')
      if (cpu) writeFileSync(path.join(work, 'authority.cpuprofile'), JSON.stringify(cpu))
      assert.equal(errors.length, 0, 'Renderer logged errors')
      app.quit()
    })().catch(error => {
      console.error(error)
      app.exit(1)
    })
  })
})

require(path.join(root, 'dist-electron/main.cjs'))
