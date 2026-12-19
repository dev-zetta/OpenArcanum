import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import type { WrittenReading } from '../../../../@openarcanum/agate/src/client/WrittenReading'
import template from './layout.hbs'
class WrittenReader extends Component {
  declare reading: WrittenReading
  declare onClose: () => void
  declare onPrevious: () => void
  declare onNext: () => void
  private previousFocus: HTMLElement | null = null
  didInsertElement() {
    super.didInsertElement()
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    this.element!.querySelector<HTMLDialogElement>('dialog')!.showModal()
    return this
  }
  willDestroyElement() {
    this.element?.querySelector<HTMLDialogElement>('dialog')?.close()
    this.previousFocus?.focus()
    this.previousFocus = null
    super.willDestroyElement()
    return this
  }
  @computed('reading.document.kind') get title() {
    return { book: 'Book', note: 'Note', telegram: 'Telegram', plaque: 'Plaque', image: 'Illustration' }[
      this.reading.document.kind
    ]
  }
  @computed('reading.page') get previousDisabled() {
    return this.reading.page === 0
  }
  @computed('reading.page', 'reading.pages') get nextDisabled() {
    return this.reading.page + 1 >= this.reading.pages
  }
  @computed('reading.page', 'reading.pages', 'reading.document.kind') get pageLabel() {
    return this.reading.document.kind === 'book'
      ? `Pages ${this.reading.page * 2 + 1}–${this.reading.page * 2 + 2} of ${this.reading.pages * 2}`
      : this.title
  }
  @action cancel(event: Event) {
    event.preventDefault()
    this.onClose()
  }
  @action keyDown(event: KeyboardEvent) {
    event.stopPropagation()
    if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
      event.preventDefault()
      if (!this.previousDisabled) this.onPrevious()
    }
    if (event.key === 'ArrowRight' || event.key === 'PageDown') {
      event.preventDefault()
      if (!this.nextDisabled) this.onNext()
    }
  }
}
export default setComponentTemplate(template, WrittenReader)
