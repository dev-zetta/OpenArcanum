import type { WidgetDefinition } from '../../WidgetTypes.cjs'

// Authentic Arcanum.exe Options Menu (800x600 `optionsmenuback`, matching Wine capture uiaudit-hud.png
// & Ghidra cyclic_ui_control_* 0x0057fa40): Game / Video / Sound / Done tabs + 8 cyclic/slider controls.
const definition = {
  type: `window`,
  sprite: `optionsmenuback`,
  position: `center`,
  visible: false,
  style: { zIndex: 1060 },
  options: {
    title: `Options`,
  },
  components: {},
} satisfies WidgetDefinition

export = definition
