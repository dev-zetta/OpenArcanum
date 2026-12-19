// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

type Point = { x: number; y: number }
export interface AlphaDesktopPage {
  executeJavaScript(code: string): Promise<unknown>
  sendInputEvent(
    event: Point & ({ type: 'mouseMove' } | { type: 'mouseDown' | 'mouseUp'; button: 'left'; clickCount: 1 }),
  ): void | Promise<void>
}

export interface AlphaDesktopState {
  click: { x: number; y: number } | null
  error: string | null
  ready: boolean
  frame: number
  map: string
  location: number[]
  epoch: number
  scriptEpoch: number
  revision: number
  mutationRevision: number
  sound: number[] | null
  targets: string[]
  paused: boolean
  overlays: {
    mapId: string
    mapEpoch: number
    epoch: number
    spellActors: string[]
    laneActors: string[]
    playback: { mapId: string; mapEpoch: number; epoch: number; disposed: boolean; error: string | null } | null
  } | null
  checkpoint: { action?: string; status?: string; message?: string; savedAt?: string } | null
  lastCommand?: { type: string; targetId?: string; status: string; message?: string }
  interaction?: { targetId?: string; status: string; message?: string }
  commandReady: boolean
  commandBlock?: string
  equipment: {
    weapon: string | null
    drawn: boolean
    owned: boolean
    ground: boolean
    inventoryStatus?: string
    inventoryMessage?: string
    groundStatus?: string
    groundMessage?: string
  } | null
  dialogue?: {
    status: string
    targetId?: string
    nodeId?: string
    speaker?: string
    message?: string
    revision?: number
    options: string[]
  }
  party?: {
    charisma: number | null
    points: number | null
    characterStatus: string | null
    follower: { id: string; ownerId: string; order: string } | null
    companionStatus: string | null
    placement: { mapId: string; location: number[] } | null
  }
  pickupReceipt?: unknown
}

export type CombatReading = {
  phase: string
  backend: string
  status: string
  target: {
    id: string
    attackable: boolean
    reason?: string
    vitals: { life: string; health: number; maxHealth: number; fatigue: number; maxFatigue: number }
  }
  canReady: boolean
  canAttack: boolean
  poses: number
  acknowledgements: number
  command?: string
  commandId?: number
  connected: boolean
  clock?: number
  revision?: number
  mutationRevision?: number
  viewRevision?: number
  message?: string
}

export function createAlphaDesktopRoute({
  dagger,
  opponent,
  sogg,
}: {
  dagger?: string
  opponent: string
  sogg?: string
}) {
  async function state(contents: AlphaDesktopPage): Promise<AlphaDesktopState> {
    return contents.executeJavaScript(`(() => {
      const client = globalThis.AGate?._engine?.client, snapshot = client?.authorityState;
      const start = document.querySelector('[data-action="start-game"]:enabled')?.getBoundingClientRect();
      const canvas = document.querySelector('#render2d');
      const dagger = ${JSON.stringify(dagger)}, sogg = ${JSON.stringify(sogg)}, conversation = client?.conversationState;
      const follower = sogg && client?.companionState?.companions?.find(row => row.id === sogg);
      const placement = sogg && snapshot?.managedNpcs?.objects.find(row => row.id === sogg);
      const numberFrom = selector => {
        const value = document.querySelector(selector)?.textContent?.trim();
        return value ? Number(value) : null;
      };
      const frame = client?.scene?.frameCount ?? 0;
      let commandBlock;
      try {client?.assertAuthorityCommandReady()} catch (error) {commandBlock = error.message}
      return {click: start ? {x: Math.round(start.x + start.width / 2), y: Math.round(start.y + start.height / 2)} : null,
        error: document.querySelector('[role="alert"]')?.textContent || client?.runtimeError || null,
        ready: client?.ready === true && !client.mapLoading && !client.mapActivationPending && !!canvas && !canvas.hidden,
        frame, map: snapshot?.mapId, location: snapshot?.actors?.find(actor => actor.id === '0')?.location,
        epoch: snapshot?.mapEpoch, scriptEpoch: snapshot?.scriptEpoch, revision: snapshot?.revision, mutationRevision: snapshot?.mutationRevision,
        sound: snapshot?.soundScheme ? [snapshot.soundScheme.music, snapshot.soundScheme.ambient] : null,
        paused: snapshot?.pause?.paused === true,
        overlays: snapshot?.originalOverlays ? {mapId: snapshot.originalOverlays.mapId, mapEpoch: snapshot.originalOverlays.mapEpoch,
          epoch: snapshot.originalOverlays.epoch, spellActors: snapshot.spellEyeCandy.actors.map(row=>row.id),
          laneActors: snapshot.originalOverlays.lanes.map(row=>row.actorId), playback: client.spellEyeCandySnapshot()} : null,
        lastCommand: snapshot?.actors?.find(actor=>actor.id==='0')?.lastCommand,
        interaction: client?.interactionState,
        commandReady: !!client && commandBlock === undefined, commandBlock,
        equipment: dagger ? {
          weapon: document.querySelector('[data-equipment-slot="weapon"]')?.getAttribute('data-equipment-item-id') || null,
          drawn: document.querySelector('[data-equipment-panel] [data-action="toggle-combat-mode"]')?.getAttribute('aria-pressed') === 'true',
          owned: !!client?.inventoryState?.items?.some(row => row.id === dagger),
          ground: !!snapshot?.groundItems?.some(row => row.id === dagger) || !!snapshot?.nativePickupTargets?.some(row => row.id === dagger),
          inventoryStatus: client?.inventoryState?.status, inventoryMessage: client?.inventoryState?.message,
          groundStatus: client?.groundState?.status, groundMessage: client?.groundState?.message,
        } : null,
        dialogue: dagger && conversation ? {status: conversation.status, targetId: conversation.targetId, nodeId: conversation.nodeId,
          speaker: conversation.speaker, message: conversation.message, revision: conversation.revision,
          options: conversation.options?.map(row => row.id) ?? []} : undefined,
        party: sogg ? {
          charisma: numberFrom('[data-attribute-id="charisma"] [data-attribute-value]'),
          points: numberFrom('[data-character-points]'),
          characterStatus: client?.characterState?.status ?? null,
          follower: follower ? {id: follower.id, ownerId: follower.ownerId, order: follower.order} : null,
          companionStatus: client?.companionState?.status ?? null,
          placement: placement ? {mapId: placement.mapId, location: placement.location} : null,
        } : undefined,
        pickupReceipt: dagger && client?.groundState?.status === 'rejected' ? globalThis.__alphaDesktopCapture?.pickupReceipt : undefined,
        targets: snapshot?.scriptTargets?.map(target => target.id) ?? [], checkpoint: client?.checkpointState ?? null};
    })()`) as Promise<AlphaDesktopState>
  }

  async function waitFor(
    contents: AlphaDesktopPage,
    predicate: (value: AlphaDesktopState) => boolean,
    timeout: number,
  ) {
    let value
    for (const deadline = Date.now() + timeout; Date.now() < deadline; await delay(200)) {
      value = await state(contents)
      if (value.error) throw new Error(value.error)
      if (predicate(value)) return value
    }
    throw new Error('Timed out waiting for desktop state ' + JSON.stringify(value))
  }

  async function readCombat(contents: AlphaDesktopPage): Promise<CombatReading> {
    return contents.executeJavaScript(`(() => {
      const client = globalThis.AGate._engine.client, combat = client.combatState, actor = client.authorityState.actors.find(actor => actor.id === '0'), capture = globalThis.__alphaDesktopCapture;
      return {phase: combat?.phase, backend: combat?.backend, status: combat?.status,
        target: combat?.targets?.find(row => row.id === ${JSON.stringify(opponent)}),
        canReady: !!document.querySelector('[data-action="toggle-combat-mode"]:enabled'),
        canAttack: !!document.querySelector('[data-action="attack-target"]:enabled'),
        poses: capture?.attackPoses?.length ?? 0, acknowledgements: capture?.attackAcknowledgements?.length ?? 0,
        command: actor?.lastCommand?.type, commandId: actor?.lastCommand?.id,
        clock: client.authorityState.resources?.clockMs, revision: client.authorityState.revision,
        mutationRevision: client.authorityState.mutationRevision, viewRevision: combat?.revision,
        message: document.querySelector('[data-combat-status]')?.textContent?.trim(),
        connected: client.authority.socket?.connected === true};
    })()`) as Promise<CombatReading>
  }

  async function waitForCombat(
    contents: AlphaDesktopPage,
    predicate: (reading: CombatReading) => boolean,
    timeout = 90_000,
  ) {
    let last: CombatReading | undefined
    for (const deadline = Date.now() + timeout; Date.now() < deadline; await delay(100)) {
      last = await readCombat(contents)
      if (!last.connected) throw Error('The desktop authority disconnected during combat')
      if (predicate(last)) return last
    }
    throw new Error('Timed out waiting for desktop combat ' + JSON.stringify(last))
  }

  async function click(contents: AlphaDesktopPage, point: { x: number; y: number }) {
    await contents.sendInputEvent({ type: 'mouseMove', ...point })
    await contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    await contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }

  async function clickButton(
    contents: AlphaDesktopPage,
    action: string,
    attribute?: { name: 'item-id' | 'option-id' | 'stat-id'; value: string },
  ) {
    const selector = `[data-action="${action}"]${attribute ? `[data-${attribute.name}=${JSON.stringify(attribute.value)}]` : ''}`
    let reason = 'unavailable'
    for (const deadline = Date.now() + 30_000; Date.now() < deadline; await delay(100)) {
      const button = (await contents.executeJavaScript(`(async () => {
        const error = document.querySelector('[role="alert"]')?.textContent;
        if (error) return {error};
        const button = document.querySelector(${JSON.stringify(selector)});
        if (!button) return {reason: 'absent'};
        if (button.disabled) return {reason: 'disabled'};
        button.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
        await new Promise(resolve => {
          const timer = setTimeout(resolve, 100);
          requestAnimationFrame(() => requestAnimationFrame(() => {clearTimeout(timer); resolve();}));
        });
        if (!button.isConnected) return {reason: 'absent'};
        if (button.disabled) return {reason: 'disabled'};
        const rect = button.getBoundingClientRect(), x = Math.round(rect.left + rect.width / 2), y = Math.round(rect.top + rect.height / 2);
        return button.contains(document.elementFromPoint(x, y)) ? {point: {x, y}} : {reason: 'obscured'};
      })()`)) as { point: { x: number; y: number } } | { reason: string } | { error: string }
      if ('error' in button) throw new Error(button.error)
      if ('point' in button) {
        await click(contents, button.point)
        return
      }
      reason = button.reason
    }
    throw new Error(`Desktop button unavailable: ${selector} (${reason})`)
  }

  async function selectOption(contents: AlphaDesktopPage, selector: string, value: string) {
    await waitFor(contents, state => state.ready && state.commandReady, 30_000)
    let reason: unknown
    for (const deadline = Date.now() + 30_000; Date.now() < deadline; await delay(150)) {
      reason = await contents.executeJavaScript(`(() => {
        const selected = document.querySelector(${JSON.stringify(selector)}), value = ${JSON.stringify(value)};
        if (!selected?.options) return {reason: 'absent', targets: globalThis.AGate?._engine?.client?.authorityState?.conversationTargets?.map(row=>row.id)};
        if (selected.disabled) return {reason: 'disabled'};
        if (![...selected.options].some(row => row.value === value)) return {reason: 'missing option', options: [...selected.options].map(row=>row.value)};
        if (selected.value !== value) {
          selected.value = value;
          selected.dispatchEvent(new Event('change', {bubbles: true}));
        }
        return null;
      })()`)
      if (!reason) return
    }
    throw new Error(`Desktop choice unavailable: ${selector} ${value} ${JSON.stringify(reason)}`)
  }

  function equipped(reading: AlphaDesktopState, item: string, drawn = false) {
    return (
      reading.equipment?.weapon === item &&
      reading.equipment.owned &&
      !reading.equipment.ground &&
      reading.equipment.drawn === drawn
    )
  }

  function waitForDialogue(contents: AlphaDesktopPage, targetId: string, node?: string, timeout = 45_000) {
    return waitFor(
      contents,
      row => {
        if (row.dialogue?.status === 'rejected') throw new Error('Dialogue rejected: ' + JSON.stringify(row))
        return (
          row.commandReady &&
          (node
            ? row.dialogue?.status === 'ready' && row.dialogue.targetId === targetId && row.dialogue.nodeId === node
            : row.dialogue?.status === 'closed')
        )
      },
      timeout,
    )
  }

  async function recruitSogg(contents: AlphaDesktopPage, id: string, facingRevision: () => Promise<number>) {
    const talk = async (node: string) => {
      await selectOption(contents, '#conversation-target', id)
      await clickButton(contents, 'begin-conversation')
      const reading = await waitForDialogue(contents, id, node, 240_000)
      assert.equal(reading.dialogue?.speaker, 'Sogg Mead Mug')
      return reading
    }
    const reply = async (option: string, node?: string) => {
      try {
        // Wait for the ordinary Talk facing turns to finish. The private page
        // can arrive before the renderer has seen those authority revisions.
        const revision = await facingRevision()
        await waitFor(
          contents,
          row => {
            if (row.dialogue?.status === 'rejected') throw new Error(row.dialogue.message)
            return (
              row.revision >= revision &&
              row.commandReady &&
              row.dialogue?.status === 'ready' &&
              row.dialogue.targetId === id &&
              row.dialogue.options.includes(option)
            )
          },
          20_000,
        )
        await clickButton(contents, 'reply-conversation', { name: 'option-id', value: option })
        return await waitForDialogue(contents, id, node)
      } catch (error) {
        throw new Error(`Sogg reply ${option} failed`, { cause: error })
      }
    }

    await talk('1')
    for (const [option, node] of [
      ['2', '27'],
      ['29', '41'],
      ['43', '60'],
      ['62', '76'],
      ['78', undefined],
    ] as const)
      await reply(option, node)
    await clickButton(contents, 'refresh-character')
    const initial = await waitFor(
      contents,
      row => row.party?.characterStatus === 'ready' && row.party.charisma === 8 && row.party.points === 5,
      45_000,
    )
    await clickButton(contents, 'increase-attribute', { name: 'stat-id', value: 'charisma' })
    const purchased = await waitFor(
      contents,
      row => row.party?.characterStatus === 'ready' && row.party.charisma === 9 && row.party.points === 4,
      45_000,
    )
    console.info('Alpha party route verified the refusal and the Charisma purchase')

    await talk('1')
    await reply('3', '41')
    await reply('44', '73')
    await reply('74')
    await clickButton(contents, 'refresh-companions')
    const joined = await waitFor(
      contents,
      row => row.party?.companionStatus === 'ready' && row.party.follower?.order === 'follow',
      45_000,
    )
    assert.deepEqual(joined.party?.follower, { id, ownerId: '0', order: 'follow' })

    await talk('79')
    await reply('82', '190')
    await reply('195', '211')
    await reply('212')
    console.info('Alpha party route recruited Sogg and asked him to wait in Shrouded Hills')
    return {
      id,
      initialCharisma: initial.party!.charisma,
      purchasedCharisma: purchased.party!.charisma,
      points: purchased.party!.points,
      joined: joined.party!.follower,
    }
  }

  async function prepareCampaign(
    contents: AlphaDesktopPage,
    item: string,
    origin: AlphaDesktopState,
    onWilliamArrived?: () => Promise<void>,
  ) {
    assert.ok(
      origin.equipment?.ground && !origin.equipment.owned && !origin.equipment.weapon,
      'Expected the original dagger on the ground',
    )
    await selectOption(contents, '#ground-target', item)
    await clickButton(contents, 'pickup-ground-item')
    const picked = await waitFor(
      contents,
      row => {
        if (row.equipment?.groundStatus === 'rejected')
          throw new Error('Dagger pickup rejected: ' + JSON.stringify(row))
        return !!row.equipment?.owned && !row.equipment.ground && row.commandReady
      },
      45_000,
    )
    await clickButton(contents, 'equip-item', { name: 'item-id', value: item })
    const armed = await waitFor(
      contents,
      row => {
        if (row.equipment?.inventoryStatus === 'rejected')
          throw new Error('Dagger equip rejected: ' + JSON.stringify(row))
        return equipped(row, item) && row.commandReady
      },
      45_000,
    )
    console.info('Alpha route picked up and equipped the original dagger')

    await selectOption(contents, '#conversation-target', opponent)
    await clickButton(contents, 'begin-conversation')
    const opening = await waitForDialogue(contents, opponent, '1', 600_000)
    await onWilliamArrived?.()
    assert.equal(opening.dialogue?.speaker, 'William Radcliffe')
    assert.deepEqual(opening.dialogue?.options, ['2', '3', '4'])
    assert.ok(equipped(opening, item))
    const nodes = [opening.dialogue!.nodeId]
    for (const [reply, node] of [
      ['2', '13'],
      ['14', '17'],
      ['18', '38'],
      ['39', undefined],
    ] as const) {
      await clickButton(contents, 'reply-conversation', { name: 'option-id', value: reply })
      nodes.push((await waitForDialogue(contents, opponent, node)).dialogue!.nodeId)
    }
    console.info('Alpha route completed the original William Radcliffe dialogue')
    return {
      item,
      pickup: picked.location,
      equipped: armed.equipment,
      speaker: opening.dialogue?.speaker,
      conversationAt: opening.location,
      nodes: nodes.slice(0, -1),
      closed: true,
    }
  }

  async function clickTravelTarget(contents: AlphaDesktopPage, id: string) {
    // Pan the viewport for the witness, then send input to the actual sprite.
    // The test driver never sends an authority Use command in restart mode.
    const target = `[...client.world.entityManager.entities.values()].find(row => row.sourcePath === ${JSON.stringify(id)})`
    await contents.executeJavaScript(`(() => {
      const client = globalThis.AGate._engine.client, entity = ${target};
      if (!entity) throw new Error('Travel sprite is absent');
      client.scene.setCameraLocation(entity.base.location);
    })()`)
    const point = (await contents.executeJavaScript(`(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const client = globalThis.AGate._engine.client, entity = ${target};
      const sprite = entity?.visual?.classes?.current?.sprite?.iso, canvas = client.scene.pixi.canvas;
      if (!sprite || !canvas) return null;
      const bounds = sprite.getBounds(), rect = canvas.getBoundingClientRect(), screen = client.scene.pixi.screen;
      const stage = client.scene.pixi.stage;
      const boundary = new client.scene.pixi.renderer.events.rootBoundary.constructor(stage);
      for (const y of [.5, .35, .65, .2, .8]) for (const x of [.5, .35, .65, .2, .8]) {
        const px = bounds.x + bounds.width * x, py = bounds.y + bounds.height * y;
        if (px < 0 || px >= screen.width || py < 0 || py >= screen.height) continue;
        const point = {x: Math.round(rect.left + px * rect.width / screen.width), y: Math.round(rect.top + py * rect.height / screen.height)};
        if (document.elementFromPoint(point.x, point.y) !== canvas) continue;
        for (let node = boundary.hitTest(px, py); node; node = node.parent) if (node === sprite) return point;
      }
      return null;
    })()`)) as { x: number; y: number } | null
    assert.ok(point, `No clickable point for the rendered travel target ${id}`)
    await waitFor(contents, value => value.ready && value.commandReady, 30_000)
    await click(contents, point)
  }

  return {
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
  }
}
