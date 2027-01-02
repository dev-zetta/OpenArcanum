// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')

/** Real Electron/authority/loose-BMP witness. Visible runs open the pane with
 * native pointer input; this is not Wine/pixel parity. Checkpoints are isolated. */
interface TownmapRequest {
  url: string
  method: string
  status: number | null
}
interface TownmapRequestSnapshot {
  rows: TownmapRequest[]
  overflow: boolean
}
async function runTownmapSmoke(
  contents: WebContents,
  {
    screenshotPath,
    testInput = false,
    readTownmapRequests,
  }: {
    screenshotPath?: string
    testInput?: boolean
    readTownmapRequests?: () => TownmapRequestSnapshot
  } = {},
) {
  const report: Record<string, any> = { ok: false, nativeInput: testInput },
    started = Date.now()
  const evaluate = (source: string) => contents.executeJavaScript(source)
  const read = () =>
    evaluate(`(() => {
    const client = globalThis.AGate._engine.client, state = client.townmapState;
    return {state, player: [...client.getDevelopmentState().player.location],
      pane: (() => {const pane=document.querySelector('[data-townmap-pane]'); if(!pane)return null;
        const box=pane.getBoundingClientRect(),style=getComputedStyle(pane),hit=document.elementFromPoint(box.left+20,box.top+20);
        return {width:box.width,height:box.height,display:style.display,visibility:style.visibility,onTop:!!hit&&pane.contains(hit)};})(),
      canvas: (() => {const e=document.querySelector('[data-townmap-canvas]'); return e ? [e.offsetWidth,e.offsetHeight] : null;})(),
      images: Array.from(document.querySelectorAll('[data-townmap-cell]')).map(image => ({index:Number(image.dataset.townmapCell),src:image.getAttribute('src'),currentSrc:image.currentSrc,complete:image.complete,width:image.naturalWidth,height:image.naturalHeight})),
      visibility:document.visibilityState,frames:client.scene.frameCount};
  })()`)
  function check(value: unknown, message: string): asserts value {
    if (!value) throw Error(message)
  }
  function canonical(name: string) {
    const url = new URL(name)
    url.hostname = url.hostname.toLowerCase()
    return url.href
  }
  function checkImages(value: any) {
    const expected = value.state.view.selected.cells.map((cell: any) => ({
      index: cell.index,
      src: canonical(cell.assetPath),
    }))
    const actual = value.images.map((image: any) => ({ index: image.index, src: canonical(image.currentSrc) }))
    check(
      JSON.stringify(actual) === JSON.stringify(expected),
      'Displayed townmap cells differ from the authoritative indices or URLs',
    )
  }
  async function ready() {
    for (let i = 0; i < 150; i++) {
      const value = await read()
      if (
        value.state?.status === 'ready' &&
        (!value.state.view?.selected ||
          (value.images.length === value.state.view.selected.cells.length &&
            value.images.every(
              (image: any) => image.complete && image.currentSrc && image.width > 0 && image.height > 0,
            )))
      )
        return value
      if (value.state?.status === 'rejected') throw Error(value.state.message)
      await delay(30)
    }
    throw Error('Townmap pane or source images did not become ready')
  }
  try {
    report.frameProbe = await Promise.race([
      evaluate(
        'new Promise(resolve=>{const timestamps=[];function frame(time){timestamps.push(time);if(timestamps.length===3)resolve(timestamps);else requestAnimationFrame(frame)}requestAnimationFrame(frame)})',
      ),
      delay(3000).then(() => {
        throw Error('Native display did not deliver independent animation frames')
      }),
    ])
    if (testInput) {
      const point =
        await evaluate(`(() => {const button=document.querySelector('[data-action="open-townmap"]'); if(!button||button.disabled)return null;
        const box=button.getBoundingClientRect(),x=Math.round(box.left+box.width/2),y=Math.round(box.top+box.height/2);
        return box.width&&box.height&&document.elementFromPoint(x,y)===button?{x,y}:null;})()`)
      check(point, 'Townmap button is unavailable for native input')
      contents.sendInputEvent({ type: 'mouseMove', ...point })
      contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
      contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
      report.openButton = point
    } else
      check(
        await evaluate(`(() => {
      const button = document.querySelector('[data-action="open-townmap"]');
      if (button && !button.disabled) { button.click(); return true; }
      const client = globalThis.AGate?._engine?.client;
      if (client?.emitUI) { client.emitUI('oa:ui:mapToggleLocal'); return true; }
      return false;
    })()`),
        'Townmap button is unavailable',
      )
    const initial = await ready()
    if (!initial.state.view?.supported) {
      report.ok = true
      report.supported = false
      return report
    }
    check(
      initial.pane?.width > 0 &&
        initial.pane.height > 0 &&
        initial.pane.visibility === 'visible' &&
        initial.pane.display !== 'none' &&
        initial.pane.onTop &&
        initial.state.view.selected?.id === 38,
      'Expected the visible source-backed Bates townmap',
    )
    const selected = initial.state.view.selected
    check(
      JSON.stringify(initial.canvas) === '[1280,640]' &&
        selected.geometry.tileWidth === 64 &&
        selected.geometry.tileHeight === 32,
      'Townmap raster grid differs from native geometry',
    )
    check(
      initial.images.length > 0 && initial.images.every((image: any) => image.width === 64 && image.height === 32),
      'Original loose BMP tile did not decode at native dimensions',
    )
    checkImages(initial)
    await evaluate(
      `Promise.all(Array.from(document.querySelectorAll('[data-townmap-cell]')).map(image=>image.decode()))`,
    )
    const allowed = new Set(selected.cells.map((cell: any) => canonical(cell.assetPath)))
    const observed = readTownmapRequests?.()
    report.initial = {
      mapId: selected.id,
      indices: selected.cells.map((cell: any) => cell.index),
      currentCell: selected.currentCell,
      canvas: initial.canvas,
      images: initial.images,
      requests: observed?.rows ?? [],
      requestOverflow: observed?.overflow ?? null,
      pane: initial.pane,
      visibility: initial.visibility,
      frames: initial.frames,
    }
    check(observed && !observed.overflow, 'A complete protocol-request observation is required')
    check(
      observed.rows.every(row => allowed.has(canonical(row.url))),
      'An undiscovered bitmap was requested',
    )
    check(
      observed.rows.every(row => row.method === 'GET' && row.status !== null && row.status >= 200 && row.status < 300),
      'A townmap bitmap request did not complete successfully',
    )
    check(
      initial.images.every((image: any) =>
        observed.rows.some(row => canonical(row.url) === canonical(image.currentSrc)),
      ),
      'A displayed bitmap was absent from the protocol-request observation',
    )
    if (screenshotPath) {
      await Promise.race([
        evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))'),
        delay(3000).then(() => {
          throw Error('Townmap capture did not receive a painted frame')
        }),
      ])
      await fs.mkdir(path.dirname(path.resolve(screenshotPath)), { recursive: true })
      await fs.writeFile(
        screenshotPath,
        (await contents.capturePage(undefined, { stayHidden: true, stayAwake: true })).toPNG(),
        { flag: 'wx' },
      )
      report.screenshotPath = path.resolve(screenshotPath)
    }
    await evaluate('globalThis.AGate._engine.client.saveCheckpoint()')
    await evaluate('globalThis.AGate._engine.client.movePlayerTo([97,97])')
    await evaluate('globalThis.AGate._engine.client.refreshTownmap()')
    const moved = await ready(),
      indices = moved.state.view.selected.cells.map((cell: any) => cell.index)
    checkImages(moved)
    const newIndices = indices.filter((index: number) => !report.initial.indices.includes(index))
    check(
      newIndices.length > 0 &&
        newIndices.every((index: number) => moved.images.some((image: any) => image.index === index)),
      'Real movement did not discover and render another source bitmap',
    )
    report.moved = { player: moved.player, indices, newIndices }
    await evaluate('globalThis.AGate._engine.client.loadCheckpoint()')
    await evaluate('globalThis.AGate._engine.client.refreshTownmap()')
    const restored = await ready(),
      restoredIndices = restored.state.view.selected.cells.map((cell: any) => cell.index)
    checkImages(restored)
    check(
      JSON.stringify(restored.player) === JSON.stringify(initial.player) &&
        JSON.stringify(restoredIndices) === JSON.stringify(report.initial.indices),
      'Checkpoint did not rewind townmap discovery and actor placement',
    )
    check(
      newIndices.every((index: number) => !restored.images.some((image: any) => image.index === index)),
      'Rewound townmap tiles remained in the pane',
    )
    report.restored = { player: restored.player, indices: restoredIndices }
    report.supported = true
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
  } finally {
    await evaluate(
      `(() => {const button=document.querySelector('[data-action="close-townmap"]');button?.click();})()`,
    ).catch(() => {})
  }
  report.elapsedMs = Date.now() - started
  return report
}
module.exports = { runTownmapSmoke }
