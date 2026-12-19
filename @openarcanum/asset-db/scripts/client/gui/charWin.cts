import type { WidgetDefinition } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `PDoll`,
  position: `center`,
  style: { marginLeft: `calc(50% - 400px)`, marginRight: `auto` },
  visible: false,
  options: {
    title: `Character Paperdoll`,
  },

  components: {
    lens2: {
      type: `image`,
      position: [11, 9],
      sprite: `lnspapr`,
      style: { pointerEvents: `none` },
    },
    attackIcon: {
      type: `icon`,
      position: [27, 320],
      sprite: `TotalAttack`,
    },
    defenseIcon: {
      type: `icon`,
      position: [255, 320],
      sprite: `TotalDefens`,
    },

    gauntletSlot: {
      type: `inventory-slot`,
      visible: false,
      position: [55, 107],
      sprite: `CVRGauntlet`,
    },
    helmetSlot: {
      type: `inventory-slot`,
      visible: false,
      position: [152, 107],
      sprite: `CVRHelmet`,
    },
    rintSlot: {
      type: `inventory-slot`,
      visible: false,
      position: [247, 107],
      sprite: `CVRRing1`,
    },
    ringSlot2: {
      type: `inventory-slot`,
      visible: false,
      position: [279, 107],
      sprite: `CVRRing2`,
    },
    medalionSlot: {
      type: `inventory-slot`,
      visible: false,
      position: [247, 139],
      sprite: `CVRMedalion`,
    },
    weaponSlot: {
      type: `inventory-slot`,
      visible: false,
      position: [23, 170],
      sprite: `CVRWeapon`,
    },
    armorSlot: {
      type: `inventory-slot`,
      visible: false,
      position: [119, 171],
      sprite: `CVRArmor`,
    },
    shieldSlot: {
      type: `inventory-slot`,
      visible: false,
      position: [247, 171],
      sprite: `CVRShield`,
    },
    bootSlot: {
      type: `inventory-slot`,
      visible: false,
      position: [150, 331],
      sprite: `CVRBoot`,
    },
  },
} satisfies WidgetDefinition

export = definition
