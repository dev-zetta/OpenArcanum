import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, click, clearRender, settled } from '@ember/test-helpers'
import { hbs } from 'ember-cli-htmlbars'
import type { RenderingTestContext } from '@ember/test-helpers'
import type { NewspaperReading } from '../../../@openarcanum/agate/src/client/NewspaperReading'
function reading(): NewspaperReading {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  return {
    itemId: 'owned-paper',
    scriptEpoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    images: [{ rowId: 1033, width: 1, height: 1, src: canvas.toDataURL('image/png') }],
    document: {
      profile: 'original-newspaper-reading-v1',
      articleId: 1030,
      edition: 'tarantian',
      elements: [0, 1, 2, 3, 4, 5].map(rowId => ({
        rowId,
        font: rowId === 1 ? 490 : 489,
        alignment: 'center',
        x: 0,
        y: 0,
        text: rowId === 1 ? '[ OWNED WORKSHOP ]' : rowId === 4 ? 'An authored motto' : 'Owned text',
      })),
      headline: { rowId: 1030, font: 492, alignment: 'center', text: 'A readable workshop headline' },
      paragraphs: [
        { rowId: 1031, font: 489, alignment: 'left', text: '<script>window.untrustedNewspaper=true</script>' },
        { rowId: 1032, font: 489, alignment: 'left', text: 'An authored body paragraph.' },
        { rowId: 1033, font: 488, alignment: 'center', text: '6' },
      ],
      headlineRect: { x: 0, y: 0, width: 300, height: 60 },
      columns: [
        { x: 0, y: 60, width: 140, height: 300 },
        { x: 160, y: 60, width: 140, height: 300 },
      ],
      filler: {
        count: 1,
        startRowId: 10,
        repeatFrom: 0,
        rows: [{ rowId: 10, font: 489, alignment: 'left', text: 'One finite filler traversal.' }],
      },
    },
  }
}
module('Integration | newspaper reader', function (hooks) {
  setupRenderingTest(hooks)
  test('modal displays escaped readable rows and a local illustration with one finite filler traversal', async function (this: RenderingTestContext, assert) {
    let closed = 0
    this.set('reading', reading())
    this.set('close', () => {
      closed++
    })
    await render(hbs`<NewspaperReader @reading={{this.reading}} @onClose={{this.close}} />`)
    const dialog = this.element.querySelector('dialog')!
    assert.true(dialog.open)
    assert.true(dialog.matches(':modal'))
    assert.dom('#newspaper-reader-title').hasText('[ OWNED WORKSHOP ]')
    assert.dom('header small').hasText('Owned text')
    assert.dom('header p').hasText('An authored motto')
    assert.dom('[data-newspaper-headline]').hasText('A readable workshop headline')
    assert.dom('[data-newspaper-row="1031"]').hasText('<script>window.untrustedNewspaper=true</script>')
    assert.dom('script').doesNotExist()
    assert.dom('[data-newspaper-row="1033"] img').hasAttribute('alt', 'Newspaper illustration')
    assert.dom('[data-newspaper-filler]').exists({ count: 1 })
    assert.dom('[data-newspaper-row="10"]').hasText('One finite filler traversal.')
    assert.true(dialog.contains(document.activeElement), 'keyboard focus enters the modal')
    await click('[data-action="close-newspaper"]')
    assert.strictEqual(closed, 1)
    const cancel = new Event('cancel', { cancelable: true })
    dialog.dispatchEvent(cancel)
    await settled()
    assert.true(cancel.defaultPrevented)
    assert.strictEqual(closed, 2)
  })
  test('reader isolates game hotkeys and restores focus after closing', async function (this: RenderingTestContext, assert) {
    const button = document.createElement('button')
    document.body.append(button)
    button.focus()
    this.set('reading', reading())
    this.set('close', () => {})
    let globalKeys = 0
    const listener = () => {
      globalKeys++
    }
    document.addEventListener('keydown', listener)
    try {
      await render(hbs`<NewspaperReader @reading={{this.reading}} @onClose={{this.close}} />`)
      this.element.querySelector('dialog')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', bubbles: true }))
      assert.strictEqual(globalKeys, 0)
      await clearRender()
      assert.strictEqual(document.activeElement, button)
    } finally {
      document.removeEventListener('keydown', listener)
      button.remove()
    }
  })
})
