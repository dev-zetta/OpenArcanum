import { setComponentTemplate } from '@ember/component'
import template from './layout.hbs'
import GuiWidget from '../gui-widget'
import { isPromiseLike } from 'open-arcanum/lib/promise-like'
import { preloadImageUrl } from 'open-arcanum/lib/ui-sprite-cache'

import { action } from '@ember/object'

class GuiButton extends GuiWidget {
  bubble = false
  active = false
  disabled = false
  hovered = false
  toggled = false
  baseSpriteKey: string | null = null

  onClick: ((value: unknown) => unknown | Promise<unknown>) | null = null

  didInsertElement(): this {
    super.didInsertElement()
    this.baseSpriteKey = this.getSpriteKey()
    const opts = this.getOptions()
    const mgr = (() => {
      try {
        return this.getManager()
      } catch {
        return null
      }
    })()
    if (mgr) {
      if (this.baseSpriteKey) void preloadImageUrl(mgr.getSprite(this.baseSpriteKey)?.url, true)
      if (opts.hoverSprite) void preloadImageUrl(mgr.getSprite(opts.hoverSprite)?.url, true)
      if (opts.activeSprite) void preloadImageUrl(mgr.getSprite(opts.activeSprite)?.url, true)
    }
    this.element?.classList.add('gui-button')
    this.element?.addEventListener('mouseenter', this.onMouseEnter)
    this.element?.addEventListener('mouseleave', this.onMouseLeave)
    this.element?.addEventListener('mousedown', this.onMouseDown)
    this.element?.addEventListener('mouseup', this.onMouseUp)
    this.syncVisualState('idle')
    return this
  }

  willDestroyElement(): this {
    super.willDestroyElement()
    this.element?.removeEventListener('mouseenter', this.onMouseEnter)
    this.element?.removeEventListener('mouseleave', this.onMouseLeave)
    this.element?.removeEventListener('mousedown', this.onMouseDown)
    this.element?.removeEventListener('mouseup', this.onMouseUp)
    return this
  }

  setActiveState(isActive: boolean): void {
    this.set('toggled', isActive)
    this.set('active', isActive)
    this.syncVisualState(this.hovered ? 'hover' : 'idle')
  }

  setDisabledState(isDisabled: boolean): void {
    this.set('disabled', isDisabled)
    this.syncVisualState('idle')
  }

  private syncVisualState(phase: 'idle' | 'hover' | 'down'): void {
    if (!this.element) return
    this.element.classList.add('gui-button')
    this.element.classList.toggle('active', Boolean(this.active || this.toggled))
    this.element.classList.toggle('disabled', Boolean(this.disabled))
    this.element.classList.toggle('is-hovered', Boolean(this.hovered))
    const opts = this.getOptions()
    const baseKey = this.baseSpriteKey ?? this.getSpriteKey()
    const currentKey = this.sprite?.key ?? this.getSpriteKey()

    if (this.disabled) {
      if (baseKey && currentKey !== baseKey) this.setSprite(baseKey)
      else if (this.sprite) this.sprite.attachToElement(this.getElement())
      const count = this.sprite?.getFrameCount() ?? 0
      if (count >= 4) this.changeFrame(3)
      else this.changeFrame(0)
      return
    }

    if (this.toggled || phase === 'down') {
      if (opts.activeSprite) {
        if (currentKey !== opts.activeSprite) this.setSprite(opts.activeSprite)
        else if (this.sprite) this.sprite.attachToElement(this.getElement())
        const activeCount = this.sprite?.getFrameCount() ?? 0
        this.changeFrame(phase === 'down' && activeCount >= 2 ? 1 : 0)
        return
      }
      if (baseKey && currentKey !== baseKey) this.setSprite(baseKey)
      else if (this.sprite) this.sprite.attachToElement(this.getElement())
      const count = this.sprite?.getFrameCount() ?? 0
      if (count >= 4) this.changeFrame(2)
      else if (count >= 2) this.changeFrame(1)
      else this.changeFrame(0)
      return
    }

    if (phase === 'hover') {
      if (opts.hoverSprite) {
        if (currentKey !== opts.hoverSprite) this.setSprite(opts.hoverSprite)
        else if (this.sprite) this.sprite.attachToElement(this.getElement())
        this.changeFrame(0)
        return
      }
      if (baseKey && currentKey !== baseKey) this.setSprite(baseKey)
      else if (this.sprite) this.sprite.attachToElement(this.getElement())
      const count = this.sprite?.getFrameCount() ?? 0
      if (count >= 4) this.changeFrame(1)
      else if (count === 3) this.changeFrame(2)
      else this.changeFrame(0)
      return
    }

    if (baseKey && currentKey !== baseKey) this.setSprite(baseKey)
    else if (this.sprite) this.sprite.attachToElement(this.getElement())
    this.changeFrame(0)
  }

  @action
  click(e?: MouseEvent) {
    e?.stopPropagation()
    if (this.disabled) return false
    const liveBridge = (
      globalThis as unknown as {
        __oaGuiBridge?: {
          controller?: { receiveAudioCue?: (cue: { version: 53; category: 'ui'; soundId: string }) => unknown }
        }
      }
    ).__oaGuiBridge
    void liveBridge?.controller?.receiveAudioCue?.({ version: 53, category: 'ui', soundId: 'ui:click' })
    super.click()

    const action2 = this.get('onClick')
    if (typeof action2 === 'function') {
      const promise = action2(this.widget?.value)
      if (isPromiseLike(promise) && !this.get('isDestroyed')) {
        this.set('textState', 'pending')
        promise.then(
          () => {
            if (!this.get('isDestroyed')) this.set('textState', 'resolved')
          },
          () => {
            if (!this.get('isDestroyed')) this.set('textState', 'rejected')
          },
        )
      }
      return this.get('bubble')
    }
    return false
  }

  toggle() {
    this.setActiveState(!this.toggled)
  }

  @action
  onMouseEnter() {
    this.set('hovered', true)
    this.syncVisualState('hover')
  }

  @action
  onMouseLeave() {
    this.set('hovered', false)
    this.syncVisualState('idle')
  }

  @action
  onMouseDown() {
    this.syncVisualState('down')
  }

  @action
  onMouseUp() {
    this.syncVisualState(this.hovered ? 'hover' : 'idle')
  }
}

setComponentTemplate(template, GuiButton)
export default GuiButton
