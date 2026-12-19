import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, click, clearRender, settled } from '@ember/test-helpers'
import { hbs } from 'ember-cli-htmlbars'
import type { RenderingTestContext } from '@ember/test-helpers'
import type { WrittenReading } from '../../../@openarcanum/agate/src/client/WrittenReading'

function reading(page = 0): WrittenReading {
  const canvas = document.createElement('canvas')
  canvas.width = 668
  canvas.height = 400
  const context = canvas.getContext('2d')!
  context.fillStyle = '#ddbb88'
  context.fillRect(0, 0, 668, 400)
  return {
    itemId: 'owned-book',
    scriptEpoch: 1,
    mapId: 'Owned',
    mapEpoch: 1,
    page,
    pages: 2,
    src: canvas.toDataURL('image/png'),
    text: '<script>window.untrustedWritten=true</script>',
    document: {
      profile: 'original-written-reading-v1',
      kind: 'book',
      subtype: 0,
      startLine: 1000,
      background: 477,
      paragraphs: [{ rowId: 1000, font: 497, alignment: 'left', text: 'An independently authored book.' }],
      separator: '',
      columns: [
        { x: 227, y: 57, width: 200, height: 290 },
        { x: 476, y: 57, width: 200, height: 290 },
      ],
      elements: [],
      footer: null,
    },
  }
}
module('Integration | written reader', function (hooks) {
  setupRenderingTest(hooks)
  test('modal displays a real canvas image, escaped transcript, page boundaries and close controls', async function (this: RenderingTestContext, assert) {
    let closed = 0,
      previous = 0,
      next = 0
    this.set('reading', reading())
    this.set('close', () => {
      closed++
    })
    this.set('previous', () => {
      previous++
    })
    this.set('next', () => {
      next++
    })
    await render(
      hbs`<WrittenReader @reading={{this.reading}} @onClose={{this.close}} @onPrevious={{this.previous}} @onNext={{this.next}} />`,
    )
    const dialog = this.element.querySelector('dialog')!,
      image = this.element.querySelector<HTMLImageElement>('[data-written-bitmap]')!
    assert.true(dialog.open)
    assert.true(dialog.matches(':modal'))
    assert.true(dialog.contains(document.activeElement))
    await image.decode()
    assert.strictEqual(image.naturalWidth, 668)
    assert.strictEqual(image.naturalHeight, 400)
    assert.dom('#written-reader-title').hasText('Book')
    assert.dom('.written-reader-transcript').hasText('<script>window.untrustedWritten=true</script>')
    assert.dom('script').doesNotExist()
    assert.dom('[data-written-page]').hasText('Pages 1–2 of 4')
    assert.dom('[data-action="written-previous"]').isDisabled()
    assert.dom('[data-action="written-next"]').isNotDisabled()
    await click('[data-action="written-next"]')
    assert.strictEqual(next, 1)
    this.set('reading', reading(1))
    await settled()
    assert.dom('[data-written-page]').hasText('Pages 3–4 of 4')
    assert.dom('[data-action="written-next"]').isDisabled()
    await click('[data-action="written-previous"]')
    assert.strictEqual(previous, 1)
    await click('[data-action="close-written"]')
    assert.strictEqual(closed, 1)
    const cancel = new Event('cancel', { cancelable: true })
    dialog.dispatchEvent(cancel)
    await settled()
    assert.true(cancel.defaultPrevented)
    assert.strictEqual(closed, 2)
  })
  test('image mode shows a single illustration with disabled page controls', async function (this: RenderingTestContext, assert) {
    this.set('reading', {
      ...reading(),
      pages: 1,
      text: 'Illustration',
      document: { profile: 'original-written-image-v1', kind: 'image', imageId: 788 },
    })
    this.set('close', () => {})
    this.set('previous', () => assert.ok(false))
    this.set('next', () => assert.ok(false))
    await render(
      hbs`<WrittenReader @reading={{this.reading}} @onClose={{this.close}} @onPrevious={{this.previous}} @onNext={{this.next}} />`,
    )
    assert.dom('#written-reader-title').hasText('Illustration')
    assert.dom('[data-written-kind="image"]').exists()
    assert.dom('[data-written-page]').hasText('Illustration')
    assert.dom('[data-action="written-previous"]').isDisabled()
    assert.dom('[data-action="written-next"]').isDisabled()
    const image = this.element.querySelector<HTMLImageElement>('[data-written-bitmap]')!
    await image.decode()
    assert.strictEqual(image.naturalWidth, 668)
  })
  test('page keys respect bounds, isolate game hotkeys and restore focus', async function (this: RenderingTestContext, assert) {
    const button = document.createElement('button')
    document.body.append(button)
    button.focus()
    let previous = 0,
      next = 0,
      globalKeys = 0
    const listener = () => {
      globalKeys++
    }
    document.addEventListener('keydown', listener)
    this.set('reading', reading())
    this.set('close', () => {})
    this.set('previous', () => {
      previous++
    })
    this.set('next', () => {
      next++
    })
    try {
      await render(
        hbs`<WrittenReader @reading={{this.reading}} @onClose={{this.close}} @onPrevious={{this.previous}} @onNext={{this.next}} />`,
      )
      const dialog = this.element.querySelector('dialog')!
      for (const key of ['ArrowLeft', 'PageUp', 'ArrowRight', 'PageDown', 'i'])
        dialog.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      assert.strictEqual(previous, 0)
      assert.strictEqual(next, 2)
      assert.strictEqual(globalKeys, 0)
      this.set('reading', reading(1))
      await settled()
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
      assert.strictEqual(next, 2)
      assert.strictEqual(previous, 1)
      await clearRender()
      assert.strictEqual(document.activeElement, button)
    } finally {
      document.removeEventListener('keydown', listener)
      button.remove()
    }
  })
})
