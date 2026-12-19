import { setComponentTemplate } from '@ember/component'
import { computed } from '@ember/object'
import { type SafeString } from '@ember/template'
import template from './layout.hbs'
import { getAGate, utils as runtimeUtils } from 'open-arcanum/lib/runtime'
import { renderBitmapTextSafe } from 'open-arcanum/lib/arcanum-bitmap-font'
import GuiWidget from '../gui-widget'

const Utils = runtimeUtils

class GuiText extends GuiWidget {
  @computed(
    'widget.value',
    'widget.options.bitmapFont',
    'widget.options.bitmapColor',
    'widget.options.bitmapAlign',
    'widget.options.zeroPad',
  )
  get renderedBitmap(): SafeString | null {
    const fontKey = this.widget?.options?.bitmapFont
    if (!fontKey) return null
    let raw = this.widget?.value == null ? '' : String(this.widget.value)
    const pad = this.widget?.options?.zeroPad
    if (typeof pad === 'number' && pad > 0 && /^\d+$/.test(raw.trim())) {
      raw = raw.trim().padStart(pad, '0')
    }
    const mgr = getAGate()?.engine?.client?.guiManager
    return renderBitmapTextSafe(mgr, fontKey, raw, {
      color: this.widget?.options?.bitmapColor ?? '#ffffff',
      align: this.widget?.options?.bitmapAlign ?? 'center',
      shadow: false,
    })
  }

  setValue(value: unknown) {
    if (Utils.isArray(value)) {
      value = value.join(`\n`)
    }
    const pad = this.widget?.options?.zeroPad
    if (
      typeof pad === 'number' &&
      pad > 0 &&
      ((typeof value === 'number' && value >= 0) || (typeof value === 'string' && /^\d+$/.test(value.trim())))
    ) {
      value = String(Math.round(Number(value))).padStart(pad, '0')
    }
    this.set(`widget.value`, value)
  }

  click() {
    return false
  }
}

setComponentTemplate(template, GuiText)
export default GuiText
