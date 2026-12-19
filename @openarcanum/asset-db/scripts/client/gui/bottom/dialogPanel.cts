import type { WidgetDefinition } from '../../../WidgetTypes.cjs'

const definition = {
  parent: `bottomWin`,
  type: `group`,
  position: [196, 52],
  visible: true,
  sprite: `DialogueWindow`,

  components: {
    currentIcon: {
      type: `icon`,
      position: [18, 21],
      size: [64, 64],
      sprite: `ExclaimationIcon`,
    },

    name: {
      type: `text`,
      position: [100, 14],
      value: `Game Loaded Successfully.`,
      style: { fontSize: `13px`, color: `#f5f0e1` },
    },

    reaction: {
      type: `text`,
      position: [100, 32],
      value: ``,
      style: { fontSize: `11px`, color: `#d6c292` },
    },

    healthBarBg2: {
      type: `image`,
      visible: false,
      position: [100, 52],
      sprite: `MesHealthBarEmpty`,
    },
    healthBarFill2: {
      type: `image`,
      visible: false,
      position: [100, 52],
      sprite: `MesHealthBarFull`,
    },

    fatigueBarBg2: {
      type: `image`,
      visible: false,
      position: [100, 72],
      sprite: `MesFatigueBarEmpty`,
    },
    fatigueBarFill2: {
      type: `image`,
      visible: false,
      position: [100, 72],
      sprite: `MesFatigueBarFull`,
    },

    level: {
      type: `text`,
      visible: false,
      position: [346, 30],
      value: ``,
      style: { fontSize: `11px`, color: `#f0dca0` },
    },

    healthPoints2: {
      type: `text`,
      visible: false,
      position: [346, 49],
      value: ``,
      style: { fontSize: `11px`, color: `#f4c8c8` },
    },

    fatiguePoints2: {
      type: `text`,
      visible: false,
      position: [346, 69],
      value: ``,
      style: { fontSize: `11px`, color: `#c4d8ff` },
    },
  },
} satisfies WidgetDefinition

export = definition
