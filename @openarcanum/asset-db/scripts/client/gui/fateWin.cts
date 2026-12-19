import type { WidgetDefinition } from '../../WidgetTypes.cjs'

// Ghidra fate_ui_create (0x0056fc70): docked at (0, 41) directly below IntTop,
// rendering 12 Fate options (18px pitch) from mes\fate_ui.mes.
const definition = {
  type: `window`,
  sprite: `FateBase`,
  position: [0, 41],
  style: { left: `calc(50% - 400px)` },
  visible: false,
  options: {
    title: `Fate Points`,
  },
  components: {},
} satisfies WidgetDefinition

export = definition
