// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in recording layout of existing DOM controls. No game object, state or camera access.
import type { WebContents } from 'electron'
const { BrowserWindow, screen, app } = require('electron') as typeof import('electron')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
export type PresentationView =
  | 'world'
  | 'conversation'
  | 'ground'
  | 'inventory'
  | 'inventory-details'
  | 'attributes'
  | 'disciplines'
  | 'recipe'
  | 'checkpoint'
  | 'companions'
  | 'pause'
  | 'doors'
export interface PresentationMeasurement {
  width: number
  height: number
  devicePixelRatio: number
  view: string
  styleSha256?: string
  zoomFactor?: number
  canvas?: { width: number; height: number; cssWidth: number; cssHeight: number }
  panel: null | {
    x: number
    y: number
    width: number
    height: number
    clientWidth: number
    clientHeight: number
    scrollWidth: number
    scrollHeight: number
  }
  overflow: { tag: string; label: string; horizontal: number; vertical: number }[]
}
const selectors: Record<PresentationView, string> = {
  world: '',
  conversation: '[data-conversation-panel]',
  ground: '[data-ground-panel]',
  inventory: '[data-inventory-panel]',
  'inventory-details': '[data-inventory-panel]',
  attributes: '[data-character-panel]',
  disciplines: '[data-character-panel]',
  recipe: '[data-schematics-panel]',
  checkpoint: '[data-checkpoint-panel]',
  companions: '[data-companion-panel]',
  pause: '.pause-panel',
  doors: '[data-interaction-panel]',
}
const css = String.raw`
html[data-devlog-presentation] .game-render .interaction-stack,
html[data-devlog-presentation] .game-render .inventory-panel {position:static;inset:auto;width:auto;max-height:none;overflow:visible;margin:0;padding:0;border:0;display:contents;pointer-events:none}
html[data-devlog-presentation] .game-render :where(.interaction-stack>section,.inventory-panel>*,.checkpoint-panel,.pause-panel) {display:none}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] {
 display:block;position:fixed;left:1216px;top:96px;right:auto;bottom:auto;width:640px;max-width:none;height:auto;max-height:none;
 box-sizing:border-box;margin:0;padding:18px 22px;border:1px solid #a38642;border-radius:8px;background:rgba(35,31,27,.97);
 overflow:visible;pointer-events:auto;color:#f4ead7;font:22px/30px Arial,sans-serif;text-shadow:none;z-index:10001;
}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] * {box-sizing:border-box;min-width:0;text-shadow:none;max-width:100%}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] h2,
html[data-devlog-presentation] .game-render [data-devlog-active-panel] h3 {font-size:26px;line-height:34px;margin:0 0 10px}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] h4 {font-size:22px;line-height:28px;margin:10px 0 6px}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] p {font-size:22px;line-height:30px;margin:8px 0;white-space:pre-wrap;overflow-wrap:break-word}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [role=status] {min-height:0}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] label {display:block;font-size:22px;line-height:30px;margin:6px 0}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] select,
html[data-devlog-presentation] .game-render [data-devlog-active-panel] button {font:22px/28px Arial,sans-serif;min-height:42px;padding:6px 10px;margin:4px 0 6px;white-space:normal;overflow-wrap:break-word}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] select {width:100%}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] ul {list-style:none;padding:0;margin:8px 0}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] li {display:block;min-width:0;overflow:visible}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [data-conversation-options] {display:grid;gap:4px}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [data-conversation-options] button {display:block;width:100%;text-align:left}
html[data-devlog-presentation] .game-render [data-conversation-panel]:has([data-conversation-content])>label,
html[data-devlog-presentation] .game-render [data-conversation-panel]:has([data-conversation-content])>select,
html[data-devlog-presentation] .game-render [data-conversation-panel]:has([data-conversation-content])>[data-action=begin-conversation] {display:none}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [data-inventory-items]>ul {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [data-inventory-items] li {display:flex;align-items:start;justify-content:start;flex-wrap:wrap;gap:3px 8px;padding:8px 0;margin:0;border-top:1px solid #6a5731}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [data-inventory-items] li>span {flex:0 0 100%;font-size:22px}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] small {font-size:18px;line-height:24px}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [data-inventory-items] button {font-size:18px;line-height:24px;min-height:36px;padding:4px 8px}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [data-technical-expertise] dl {display:grid;grid-template-columns:1fr auto 1fr auto;gap:2px 12px;font-size:18px;line-height:24px}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] [data-technical-expertise] dd {margin:0}
html[data-devlog-presentation] .game-render [data-inventory-panel][data-devlog-active-panel]>* {display:block}
html[data-devlog-presentation] .game-render [data-inventory-panel][data-devlog-active-panel]>section:not([data-technical-expertise]) {display:none}
html[data-devlog-presentation][data-devlog-view=inventory] .game-render [data-inventory-panel]>:is([data-carrying-state],[data-carrying-unavailable],[data-technical-expertise],label[for=item-use-target],[data-item-use-target],[data-item-use-unavailable]),
html[data-devlog-presentation][data-devlog-view=inventory] .game-render [data-inventory-items] :is(label:has([data-gold-drop-amount]),[data-action=drop-gold-amount]),
html[data-devlog-presentation][data-devlog-view=inventory-details] .game-render [data-inventory-items] li:not(:has([data-gold-drop-amount])) {display:none}
html[data-devlog-presentation][data-devlog-view=inventory-details] .game-render [data-inventory-items]>ul {grid-template-columns:1fr}
html[data-devlog-presentation] .game-render [data-character-panel][data-devlog-active-panel]>[data-character-skills],
html[data-devlog-presentation] .game-render [data-character-panel][data-devlog-active-panel]>[data-character-derived] {display:none}
html[data-devlog-presentation] .game-render [data-character-panel][data-devlog-active-panel]>h4:not(:has(+[data-character-attributes])):not(:has(+[data-character-disciplines])) {display:none}
html[data-devlog-presentation] .game-render [data-character-panel][data-devlog-active-panel]>p:has([data-character-technology-points]) {display:none}
html[data-devlog-presentation] .game-render [data-character-values] {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 16px;font-size:18px;line-height:24px;margin:8px 0}
html[data-devlog-presentation] .game-render [data-character-values]>div {display:flex;justify-content:space-between;gap:8px;margin:0}
html[data-devlog-presentation] .game-render [data-character-attributes] {display:grid;gap:0}
html[data-devlog-presentation] .game-render [data-character-attributes]>li {display:grid;grid-template-columns:160px minmax(0,1fr);gap:8px;padding:5px 0;border-top:1px solid #6a5731}
html[data-devlog-presentation] .game-render [data-character-attributes] .attribute-value {display:flex;justify-content:space-between;gap:6px}
html[data-devlog-presentation] .game-render [data-character-attributes] .attribute-purchase {display:flex;gap:8px;align-items:center;margin:0;font-size:18px;line-height:24px}
html[data-devlog-presentation] .game-render [data-character-attributes] .attribute-purchase>span {flex:1}
html[data-devlog-presentation] .game-render [data-character-attributes] .attribute-purchase>button {font-size:18px;line-height:24px;min-height:36px;width:88px;margin:0;padding:4px 6px}
html[data-devlog-presentation] .game-render [data-character-attributes] [data-attribute-reason] {grid-column:1/-1;font-size:18px;line-height:24px}
html[data-devlog-presentation] .game-render [data-character-disciplines] {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 16px}
html[data-devlog-presentation][data-devlog-view=disciplines] .game-render [data-character-disciplines] {grid-template-columns:1fr}
html[data-devlog-presentation] .game-render [data-character-disciplines]>li {display:block;padding:4px 0;border-top:1px solid #6a5731;font-size:18px;line-height:24px}
html[data-devlog-presentation] .game-render [data-discipline-id][data-devlog-inactive-discipline] {display:none}
html[data-devlog-presentation] .game-render [data-character-disciplines]>li>span:first-child {display:block;font-size:22px;line-height:28px}
html[data-devlog-presentation] .game-render [data-character-disciplines]>li>span:not(:first-child) {display:block;font-size:18px;line-height:24px}
html[data-devlog-presentation] .game-render [data-character-disciplines] button {font-size:18px;line-height:24px;min-height:36px;padding:4px 6px}
html[data-devlog-presentation][data-devlog-view=attributes] .game-render [data-character-disciplines],
html[data-devlog-presentation][data-devlog-view=attributes] .game-render h4:has(+[data-character-disciplines]),
html[data-devlog-presentation][data-devlog-view=disciplines] .game-render [data-character-attributes],
html[data-devlog-presentation][data-devlog-view=disciplines] .game-render h4:has(+[data-character-attributes]) {display:none}
html[data-devlog-presentation] .game-render [data-schematic-id] {display:block;margin:0;padding:0}
html[data-devlog-presentation] .game-render [data-schematic-component] {display:list-item;list-style:disc;margin:6px 0 6px 24px;white-space:normal;overflow-wrap:break-word}
html[data-devlog-presentation] .game-render [data-schematic-id][data-devlog-inactive-recipe] {display:none}
html[data-devlog-presentation] .game-render [data-schematic-discipline]:not(:has([data-schematic-id]:not([data-devlog-inactive-recipe]))) {display:none}
html[data-devlog-presentation] .game-render [data-devlog-active-panel] summary {font-size:22px;line-height:30px;padding:4px 0}
#devlog-presentation-views {position:fixed;left:16px;top:50px;right:16px;z-index:20002;display:flex;align-items:center;gap:6px;pointer-events:auto;font:18px/24px Arial,sans-serif}
#devlog-presentation-views button,#devlog-presentation-views select {font:18px/24px Arial,sans-serif;min-height:34px;padding:3px 9px;border:1px solid #a38642;border-radius:4px;background:#2b241c;color:#f4ead7}
#devlog-presentation-views button[aria-pressed=true] {background:#78603a}
#devlog-presentation-views select {max-width:290px}
`
export const PRESENTATION_STYLE_SHA256 = createHash('sha256').update(css).digest('hex')
const viewportConfigurations = new WeakMap<
  WebContents,
  { screenPosition: 'desktop'; viewSize: { width: number; height: number }; deviceScaleFactor: number; scale: number }
>()
export function assertPresentationMeasurement(value: PresentationMeasurement): void {
  if (value.width !== 1920 || value.height !== 1080 || value.devicePixelRatio !== 1)
    throw Error(
      `Recording requires actual 1920x1080 CSS/DPR 1; observed ${value.width}x${value.height}/DPR ${value.devicePixelRatio}`,
    )
  const panel = value.panel
  if (value.view !== 'world' && !panel) throw Error('The actual selected recording panel is absent')
  if (
    panel &&
    (panel.x < 1215 ||
      panel.x + panel.width > 1857 ||
      panel.y < 95 ||
      panel.y + panel.height > 842 ||
      panel.scrollWidth > panel.clientWidth + 2 ||
      panel.scrollHeight > panel.clientHeight + 2)
  )
    throw Error(`Active recording panel does not fully fit640x744: ${JSON.stringify(panel)}`)
  if (value.overflow.length)
    throw Error(`Actual recording content overflows: ${JSON.stringify(value.overflow.slice(0, 5))}`)
}
export async function installRecordingPresentation(contents: WebContents): Promise<PresentationMeasurement> {
  const window = BrowserWindow.fromWebContents(contents)
  if (!window || window.isDestroyed()) throw Error('Recording window is unavailable')
  if (window.isMaximized()) window.unmaximize()
  if (window.isMinimized()) window.restore()
  contents.setZoomFactor(1)
  window.setContentSize(1920, 1080)
  const area = screen.getDisplayMatching(window.getBounds()).workArea
  if (window.getBounds().width > area.width || window.getBounds().height > area.height)
    throw Error('Actual display cannot contain the required full1920x1080 recording window')
  window.setPosition(area.x, area.y)
  window.show()
  window.focus()
  // Settle the backend's real display notification before game initialization.
  await new Promise(resolve => setTimeout(resolve, 350))
  if ((await contents.executeJavaScript('devicePixelRatio')) !== 1) {
    const configuration = {
      screenPosition: 'desktop' as const,
      screenSize: { width: 1920, height: 1080 },
      viewPosition: { x: 0, y: 0 },
      viewSize: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      scale: 1,
    }
    contents.enableDeviceEmulation(configuration)
    viewportConfigurations.set(contents, configuration)
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  if (!(await contents.executeJavaScript(`!!document.getElementById('devlog-presentation-views')`))) {
    await contents.insertCSS(css)
    await contents.executeJavaScript(`(()=>{
      const selectors=${JSON.stringify(selectors)},labels={world:'World',conversation:'Dialogue',ground:'Pickups',inventory:'Items','inventory-details':'Item details',attributes:'Attributes',disciplines:'Disciplines',recipe:'Recipes',checkpoint:'Saves',companions:'Party',pause:'Game',doors:'Doors'},nav=document.createElement('nav');
      nav.id='devlog-presentation-views';nav.setAttribute('aria-label','Presentation views');
      const recipe=document.createElement('select'),discipline=document.createElement('select');recipe.setAttribute('aria-label','Recipe shown');discipline.setAttribute('aria-label','Discipline shown');let signature='',disciplineSignature='';
      const select=(view)=>{document.documentElement.dataset.devlogView=view;document.querySelectorAll('[data-devlog-active-panel]').forEach(e=>e.removeAttribute('data-devlog-active-panel'));const panel=selectors[view]&&document.querySelector(selectors[view]);if(panel)panel.setAttribute('data-devlog-active-panel','');for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.view===view));if(view==='recipe'&&document.querySelector('[data-schematic-id="2000"]'))recipe.value='2000';if(view==='disciplines'&&document.querySelector('[data-discipline-id="herbology"]'))discipline.value='herbology';updateRecipes()};
      const updateRecipes=()=>{
        const view=document.documentElement.dataset.devlogView,active=selectors[view]&&document.querySelector(selectors[view]);if(active)active.setAttribute('data-devlog-active-panel','');
        const rows=[...document.querySelectorAll('[data-schematic-id]')],next=rows.map(e=>e.dataset.schematicId+':'+e.querySelector('h4')?.textContent).join('|');
        if(next!==signature){const previous=recipe.value;recipe.replaceChildren();for(const row of rows){const option=document.createElement('option');option.value=row.dataset.schematicId;option.textContent=row.querySelector('h4')?.textContent||option.value;recipe.append(option)}recipe.value=rows.some(e=>e.dataset.schematicId===previous)?previous:(rows.some(e=>e.dataset.schematicId==='2000')?'2000':rows[0]?.dataset.schematicId||'');signature=next}
        for(const row of rows)row.toggleAttribute('data-devlog-inactive-recipe',row.dataset.schematicId!==recipe.value);recipe.hidden=view!=='recipe';
        const cards=[...document.querySelectorAll('[data-discipline-id]')],nextCards=cards.map(e=>e.dataset.disciplineId+':'+e.querySelector('span')?.textContent).join('|');
        if(nextCards!==disciplineSignature){const previous=discipline.value;discipline.replaceChildren();for(const card of cards){const option=document.createElement('option');option.value=card.dataset.disciplineId;option.textContent=card.querySelector('span')?.textContent||option.value;discipline.append(option)}discipline.value=cards.some(e=>e.dataset.disciplineId===previous)?previous:(cards.some(e=>e.dataset.disciplineId==='herbology')?'herbology':cards[0]?.dataset.disciplineId||'');disciplineSignature=nextCards}
        for(const card of cards)card.toggleAttribute('data-devlog-inactive-discipline',view==='disciplines'&&card.dataset.disciplineId!==discipline.value);discipline.hidden=view!=='disciplines';
      };
      for(const [view,label]of Object.entries(labels)){const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.view=view;button.addEventListener('click',()=>select(view));nav.append(button)}nav.append(recipe,discipline);recipe.addEventListener('change',updateRecipes);discipline.addEventListener('change',updateRecipes);document.body.append(nav);document.documentElement.dataset.devlogPresentation='wide-v1';select('world');
      const observer=new MutationObserver(updateRecipes);observer.observe(document.querySelector('.game-render')||document.body,{childList:true,subtree:true});
      return true
    })()`)
  }
  return selectRecordingPresentation(contents, 'world')
}
export async function selectRecordingPresentation(
  contents: WebContents,
  view: PresentationView,
): Promise<PresentationMeasurement> {
  await contents.executeJavaScript(
    `(()=>{const button=document.querySelector('#devlog-presentation-views button[data-view="${view}"]');if(!button)throw Error('Recording presentation was not installed');button.click()})()`,
  )
  await contents.executeJavaScript(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`)
  const value = await contents.executeJavaScript(
    `(()=>{const p=document.querySelector('[data-devlog-active-panel]'),r=p?.getBoundingClientRect(),canvas=document.querySelector('#render2d'),rect=canvas?.getBoundingClientRect(),visible=e=>!!e.getClientRects().length&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden';return{width:innerWidth,height:innerHeight,devicePixelRatio,view:document.documentElement.dataset.devlogView,canvas:canvas?{width:canvas.width,height:canvas.height,cssWidth:rect.width,cssHeight:rect.height}:null,panel:p?{x:r.x,y:r.y,width:r.width,height:r.height,clientWidth:p.clientWidth,clientHeight:p.clientHeight,scrollWidth:p.scrollWidth,scrollHeight:p.scrollHeight}:null,overflow:p?[...p.querySelectorAll('*')].filter(e=>visible(e)&&e.clientWidth>0&&e.clientHeight>0&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2)).map(e=>({tag:e.tagName,label:e.textContent.trim().slice(0,80),horizontal:e.scrollWidth-e.clientWidth,vertical:e.scrollHeight-e.clientHeight})):[]}})()`,
  )
  value.styleSha256 = PRESENTATION_STYLE_SHA256
  value.zoomFactor = contents.getZoomFactor()
  value.viewportConfiguration = viewportConfigurations.get(contents) ?? null
  const window = BrowserWindow.fromWebContents(contents)
  if (window)
    value.window = {
      bounds: window.getBounds(),
      contentBounds: window.getContentBounds(),
      displayScaleFactor: screen.getDisplayMatching(window.getBounds()).scaleFactor,
      ozonePlatform: app.commandLine.getSwitchValue('ozone-platform'),
      forcedDeviceScaleFactor: app.commandLine.getSwitchValue('force-device-scale-factor'),
    }
  if (value.zoomFactor !== 1) throw Error('Recording zoom must remain100%')
  try {
    assertPresentationMeasurement(value)
  } catch (error) {
    throw Error(`${error instanceof Error ? error.message : String(error)}; actual metrics: ${JSON.stringify(value)}`)
  }
  return value
}
