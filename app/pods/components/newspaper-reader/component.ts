import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import type { NewspaperReading } from '../../../../@openarcanum/agate/src/client/NewspaperReading'
import template from './layout.hbs'
class NewspaperReader extends Component {
  declare reading: NewspaperReading
  declare onClose: () => void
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
  @action cancel(event: Event) {
    event.preventDefault()
    this.onClose()
  }
  @action keyDown(event: KeyboardEvent) {
    event.stopPropagation()
  }
  @computed('reading.document') get title() {
    return this.reading.document.elements[1]?.text || 'Newspaper'
  }
  @computed('reading') get paragraphs() {
    const doc = this.reading.document
    return [...doc.paragraphs, ...doc.filler.rows].map((row, index) => ({
      ...row,
      centered: row.alignment === 'center',
      heading: row.font === 492 || row.font === 486,
      filler: index >= doc.paragraphs.length,
      image: this.reading.images.find(image => image.rowId === row.rowId),
    }))
  }
}
export default setComponentTemplate(template, NewspaperReader)
