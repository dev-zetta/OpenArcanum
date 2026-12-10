// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')

interface Rc1HudSmokeOptions {
  readonly timeout?: number
  readonly screenshotPath?: string
}

async function waitForSelector(contents: WebContents, selector: string, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const state = await contents.executeJavaScript(`({
      found: Boolean(document.querySelector(${JSON.stringify(selector)})),
      alert: document.querySelector('[role="alert"]')?.textContent?.trim() ?? ''
    })`) as { found: boolean; alert: string }
    if (state.found) return
    if (state.alert) throw new Error(`App reported error while waiting for ${selector}: ${state.alert}`)
    await new Promise(resolve => setTimeout(resolve, 120))
  }
  throw new Error(`Timed out waiting for selector: ${selector}`)
}

async function waitForText(contents: WebContents, selector: string, pattern: string, timeoutMs = 10000): Promise<string> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const text = await contents.executeJavaScript(`document.querySelector(${JSON.stringify(selector)})?.textContent?.trim() ?? ''`) as string
    if (text.includes(pattern)) return text
    await new Promise(resolve => setTimeout(resolve, 120))
  }
  throw new Error(`Timed out waiting for text "${pattern}" in ${selector}`)
}

async function saveShot(contents: WebContents, outDir: string | null, filename: string): Promise<string | null> {
  if (!outDir) return null
  await new Promise(resolve => setTimeout(resolve, 350))
  const file = path.join(outDir, filename)
  fs.mkdirSync(outDir, { recursive: true })
  const png = (await contents.capturePage()).toPNG()
  fs.writeFileSync(file, png)
  return file
}

async function runRc1HudSmoke(contents: WebContents, options: Rc1HudSmokeOptions = {}) {
  const outDir = options.screenshotPath ? path.resolve(options.screenshotPath) : null
  const screenshots: Record<string, string | null> = {}

  // 1. Verify startup launcher + retail streaming status + Co-op Host/Join panels
  await waitForSelector(contents, '[data-action="start-game"]')
  await waitForSelector(contents, '[data-coop-lobby]')
  await waitForSelector(contents, '[data-coop-join]')
  await waitForSelector(contents, '[data-retail-streaming-panel]')
  const retailMessage = await contents.executeJavaScript(`document.querySelector('[data-retail-message]')?.textContent?.trim() ?? ''`) as string
  await contents.executeJavaScript(`
    document.querySelectorAll('details.arcanum-coop-lobby').forEach(el => { el.open = true })
  `)
  await new Promise(resolve => setTimeout(resolve, 600))
  screenshots.launcher = await saveShot(contents, outDir, 'rc1-launcher.png')

  // 2. Start live workshop game and wait for canvas + Victorian bottom HUD
  await contents.executeJavaScript(`document.querySelector('[data-action="start-game"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-bottom-bar]', 25000)
  await waitForSelector(contents, '[data-arcanum-clock]', 10000)
  await new Promise(resolve => setTimeout(resolve, 700))
  screenshots.ingame = await saveShot(contents, outDir, 'rc1-hud-ingame.png')

  // 3. Test hotkey 'w' -> Overland World Map + 8 Train/Ship Fast Travel routes
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', bubbles: true }))`)
  await waitForSelector(contents, '[data-arcanum-window="overland"]')
  await waitForSelector(contents, '[data-arcanum-fast-travel-routes]')
  const fastTravelCount = await contents.executeJavaScript(`document.querySelectorAll('[data-fast-travel-route]').length`) as number
  screenshots.overland = await saveShot(contents, outDir, 'rc1-hud-overland.png')

  // 4. Test hotkey 's' -> 16-College Spellbook + Quickslot binding (+Slot)
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true }))`)
  await waitForSelector(contents, '[data-arcanum-window="spells"]')
  await contents.executeJavaScript(`document.querySelector('[data-action="arcanum-bind-spell"]')?.click()`)
  await new Promise(resolve => setTimeout(resolve, 200))
  const slot0Label = await contents.executeJavaScript(`document.querySelector('[data-hotbar-slot="0"]')?.textContent?.trim() ?? ''`) as string
  screenshots.spells = await saveShot(contents, outDir, 'rc1-hud-spells.png')

  // 5. Test hotkey 'l' -> Logbook -> Target NPC -> Open Co-op Dialogue Voting modal
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true }))`)
  await waitForSelector(contents, '[data-arcanum-window="records"]')
  await waitForSelector(contents, '[data-action="arcanum-target-npc"]')
  await contents.executeJavaScript(`document.querySelector('[data-action="arcanum-target-npc"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-target-bar]')
  await contents.executeJavaScript(`document.querySelector('[data-action="arcanum-talk-coop"]')?.click()`)
  await waitForSelector(contents, '[data-arcanum-window="dialogue"]')
  const dialoguePrompt = await waitForText(contents, '[data-coop-dialogue-prompt]', 'Negotiating with')
  screenshots.dialogue = await saveShot(contents, outDir, 'rc1-hud-dialogue.png')

  // 6. Close dialogue cleanly
  await contents.executeJavaScript(`document.querySelector('[data-action="arcanum-end-dialogue"]')?.click()`)
  await new Promise(resolve => setTimeout(resolve, 250))

  return {
    ok: true,
    retailMessage,
    fastTravelCount,
    slot0Label,
    dialoguePrompt,
    screenshots,
  }
}

module.exports = { runRc1HudSmoke }
