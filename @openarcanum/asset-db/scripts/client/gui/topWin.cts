import type { WidgetDefinition, WidgetInstance } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `IntTop`,
  position: `center-top`,
  visible: true,
  style: { borderRadius: `0px` },

  components: {
    characterBtn: {
      type: `button`,
      position: [4, 2],
      sprite: `CharBut`,
      options: { tooltip: `Character Sheet (C)`, activeSprite: `CharON` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `character`)
        },
      },
    },
    logbookBtn: {
      type: `button`,
      position: [41, 2],
      sprite: `LogBut`,
      options: { tooltip: `Logbook & Quests (L)`, activeSprite: `LogON` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `records`)
        },
      },
    },
    mapBtn: {
      type: `button`,
      position: [78, 2],
      sprite: `TMapBut`,
      options: { tooltip: `World & Town Map (W / M)`, activeSprite: `TMapON` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `overland`)
        },
      },
    },
    inventoryBtn: {
      type: `button`,
      position: [115, 2],
      sprite: `InvnBut`,
      options: { tooltip: `Inventory & Paperdoll (I)`, activeSprite: `InvnON` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `inventory`)
        },
      },
    },
    fateBtn: {
      type: `button`,
      position: [154, 7],
      sprite: `tinybutt`,
      options: { tooltip: `Fate Points` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `fate`)
        },
      },
    },
    fatePoints: {
      type: `text`,
      position: [188, 14],
      size: [28, 18],
      value: `00`,
      options: {
        bitmapFont: `cloister18font`,
        zeroPad: 2,
        bitmapAlign: `center`,
      },
      style: { textAlign: `center`, fontSize: `13px`, color: `#ffffff`, zIndex: 12, overflow: `visible` },
    },

    plugSlots: {
      type: `group`,
      position: [281, 3],
      size: [215, 35],
    },

    sleepBtn: {
      type: `button`,
      position: [602, 7],
      sprite: `tinybutt`,
      options: { tooltip: `Sleep / Pass Time (R)` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `rest`)
        },
      },
    },
    timeGauge: {
      type: `gauge`,
      position: [648, 4],
      sprite: `Clktimestrip`,
      size: [128, 29],
      style: { overflow: `hidden`, borderRadius: `0px` },
      orientation: `horizontal`,
      value: 50,
      options: {
        tooltip: `Time of Day`,
        orientation: `horizontal`,
        scrollStrip: true,
        max: 100,
        min: 0,
      },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:toggleWindow`, `saves`)
        },
      },
    },
    timeNeedle: {
      type: `image`,
      position: [710, 4],
      sprite: `TimePnts`,
      style: { pointerEvents: `none` },
    },
  },
} satisfies WidgetDefinition

export = definition
