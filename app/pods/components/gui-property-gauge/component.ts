import type { WidgetDefinition } from '../../../types/widgets'
import { setComponentTemplate } from '@ember/component'
import template from './layout.hbs'
import GuiWidget from '../gui-widget'

class GuiPropertyGauge extends GuiWidget {
  default: WidgetDefinition = {
    value: 0,
  }

  declare label: import('../../../models/gui-widget').default
  declare counter: import('../../../models/gui-widget').default
  declare gauge: import('../../../models/gui-widget').default
  left = null
  right = null

  setTitle(title: string): void {
    this.label?.set('value', title)
    for (const child of this.children.values()) {
      if (child.widget === this.label) child.setValue(title)
    }
  }

  setSkillId(skillId: string): void {
    const opts = { ...this.getOptions(), skillId }
    this.widget?.set('options', opts)
  }

  setValue(value: unknown): void {
    const num = Number(value) || 0
    super.setValue(num)
    this.gauge?.set('value', num)
    for (const child of this.children.values()) {
      if (child.widget === this.gauge) child.setValue(num)
    }
    this.counter?.set('value', `${Math.round(num / 20)}/5`)
  }

  adjustValue(amount: number) {
    const skillId = this.getOption('skillId')
    if (skillId) {
      this.emitEvent('oa:ui:skillAdjust', skillId, amount)
      return
    }
    const value = Math.max(0, Math.min(100, (Number(this.widget.value) || 0) + amount * 20))
    this.setValue(value)
  }

  getAdvancedPosition(x: number, y: number): [number, number] {
    return [x, y]
  }

  didReceiveAttrs() {
    super.didReceiveAttrs()

    const self = this
    this.createModelsForChildren({
      label: {
        type: `text`,
        position: this.getAdvancedPosition(2, -19),
        size: [190, 19],
        value: this.getOption(`title`),
        options: {
          bitmapFont: `morph15font`,
          bitmapColor: `#ffffff`,
          bitmapAlign: `left`,
        },
        style: { fontSize: `12px`, color: `#ffffff`, overflow: `visible` },
      },

      counter: {
        type: `text`,
        size: [120, 24],
        position: [41, 5],
        value: `0/5`,
        style: {
          zIndex: 2,
          textAlign: `center`,
          fontSize: `11px`,
          color: `#fff2cc`,
        },
      },

      left: {
        type: `button`,
        sprite: `SkilMinusBut`,
        position: this.getAdvancedPosition(0, 0),
        options: {},
        events: {
          click(_event) {
            self.adjustValue(-1)
          },
        },
      },

      gauge: {
        type: `gauge`,
        position: this.getAdvancedPosition(41, 3),
        size: [120, 27],
        sprite: `SkilGauge`,
        value: this.get(`widget.value`) ?? 0,
        style: { overflow: `hidden` },
        options: {
          min: 0,
          max: 100,
          orientation: `horizontal`,
        },
      },

      right: {
        type: `button`,
        sprite: `SkilAddBut`,
        position: this.getAdvancedPosition(174, 0),
        events: {
          click(_event) {
            self.adjustValue(+1)
          },
        },
      },
    })
  }
}

setComponentTemplate(template, GuiPropertyGauge)
export default GuiPropertyGauge
