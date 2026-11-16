import { setComponentTemplate } from '@ember/component'
import { computed } from '@ember/object'
import { scheduleOnce } from '@ember/runloop'
import { getAGate } from 'open-arcanum/lib/runtime'
import type { GameClient, ResourcesSnapshot } from '../../../types/runtime'
import template from './layout.hbs'
import GuiWidget from '../gui-widget'
import type { WidgetStyle } from '../../../types/widgets'

class GuiGauge extends GuiWidget {
  private resourceClient: GameClient | null = null
  private resourceReading: {ownerId: string; points: number; percent: number} | null | undefined = undefined
  private get resourceKind(): 'health' | 'fatigue' | null {
    return this.widget.id === 'bottomWin.healthBar' ? 'health' : this.widget.id === 'bottomWin.fatigueBar' ? 'fatigue' : null
  }
  private onResourcesUpdated = (snapshot: ResourcesSnapshot | null): void => {
    const client = this.resourceClient, kind = this.resourceKind
    if (!client || !kind || this.isDestroying || this.isDestroyed || getAGate()?.engine?.client !== client) return
    const row = snapshot?.actors.find(actor => actor.id === client.player?.id)
    const points = row ? kind === 'health' ? row.hitPoints : row.fatiguePoints : 0
    const maximum = row ? kind === 'health' ? row.maxHitPoints : row.maxFatigue : 0
    const reading = row ? {ownerId: row.id, points, percent: maximum > 0 ? Math.min(100, Math.max(0, points / maximum * 100)) : 0} : null
    const previous = this.resourceReading
    if (previous === null && reading === null || previous && reading && previous.ownerId === reading.ownerId &&
      previous.points === reading.points && previous.percent === reading.percent) return
    this.resourceReading = reading
    // The canonical reading can arrive before the authored sibling labels exist.
    scheduleOnce('afterRender', this, this.applyResourceReading)
  }
  private applyResourceReading(): void {
    const client = this.resourceClient
    if (!client || this.isDestroying || this.isDestroyed || getAGate()?.engine?.client !== client) return
    const reading = this.resourceReading?.ownerId === client.player?.id ? this.resourceReading : null
    this.setValue(reading?.percent ?? 0)
    const placeholder = this.getOption('placeholder')
    if (placeholder) this.getWidget(placeholder)?.setValue(reading ? reading.points : '—')
  }
  didInsertElement(): this {
    super.didInsertElement()
    if (this.resourceKind) {
      const client = this.resourceClient = this.getClient()
      client.events.on('Player:ResourcesUpdated', this.onResourcesUpdated)
      this.onResourcesUpdated(client.resourceState ?? client.authorityState?.resources ?? null)
    }
    return this
  }
  willDestroyElement(): this {
    this.resourceClient?.events.off('Player:ResourcesUpdated', this.onResourcesUpdated)
    this.resourceClient = null
    this.resourceReading = undefined
    return super.willDestroyElement()
  }
  getMin(): number { return this.getOption('min') ?? 0 }
  getMax(): number { return this.getOption('max') ?? 100 }
  getOrientation() { return this.getOption('orientation') }
  getValue(): number { return this.value }
  setValue(value: unknown): void { this.set('value', Number(value)) }
  @computed('widget', 'sprite') get value(): number { return Number(this.widget.value) || 0 }
  set value(input: number) {
    const min = this.getMin(), max = this.getMax()
    const value = Math.min(max, Math.max(min, input))
    const percent = (max - min) * ((value - min) / 100)
    const style: WidgetStyle = {}
    if (this.sprite) {
      const frame = this.sprite.getFrame()
      if (this.getOrientation() === 'horizontal') style['background-position-x'] = `-${frame.width - frame.width / 100 * percent}px`
      else if (this.getOrientation() === 'vertical') style['background-position-y'] = `${frame.height - frame.height / 100 * percent}px`
      style['background-repeat'] = 'no-repeat'
    }
    this.setStyle(style)
    const placeholder = this.getOption('placeholder')
    if (placeholder && !this.resourceKind) this.getWidget(placeholder)?.setValue(value)
    this.widget.set('value', value)
  }
  click(): boolean { if (!this.resourceKind) this.setValue(Math.floor(Math.random() * this.getMax()) + this.getMin()); return false }
}
setComponentTemplate(template, GuiGauge)
export default GuiGauge
