import type { WidgetDefinition, WidgetInstance } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `MapMain`,
  position: `center`,
  visible: false,
  options: {
    title: `World & Town Map`,
  },

  components: {
    pcLens: {
      type: `image`,
      position: [25, 24],
      sprite: `pcwincvr`,
      style: { pointerEvents: `none` },
    },

    compassRose: {
      type: `image`,
      visible: false,
      position: [688, 22],
      sprite: `CompassN`,
      style: { pointerEvents: `none` },
    },

    travelBtn: {
      type: `button`,
      position: [698, 312],
      sprite: `MapTravelBut`,
      options: { tooltip: `Embark / Travel to Selected Destination` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:mapTravel`)
        },
      },
    },

    zoomBtn: {
      type: `button`,
      position: [20, 165],
      sprite: `MapZoomBut`,
      options: { tooltip: `Zoomed 2000×2000 Continent Map (Drag to Pan)` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:mapSetZoomMode`, `zoomed`)
        },
      },
    },

    wholeBtn: {
      type: `button`,
      position: [19, 267],
      sprite: `MapWholeBut`,
      options: { tooltip: `Whole Arcanum Continent Overview` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:mapSetZoomMode`, `whole`)
        },
      },
    },

    navCvr: {
      type: `image`,
      position: [294, 341],
      size: [207, 35],
      sprite: `navcvr`,
      style: { zIndex: 1024, pointerEvents: `none` },
    },

    navBtn: {
      type: `button`,
      position: [375, 347],
      sprite: `NavButton`,
      style: { zIndex: 1025 },
      options: { tooltip: `Switch Between World Map & Local Townmap` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:mapToggleLocal`)
        },
      },
    },

    mapView: {
      type: `group`,
      position: [150, 11],
      size: [501, 365],
      style: { overflow: `hidden` },
    },
  },
} satisfies WidgetDefinition

export = definition
