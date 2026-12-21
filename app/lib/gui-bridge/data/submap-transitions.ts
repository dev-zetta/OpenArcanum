// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Sub-map portal & scenery transition catalog.
 * Extracted from AuthoritativeGuiBridge to keep world-transition data isolated
 * from UI rendering and controller logic.
 */

export interface SubMapTransition {
readonly objectName: string
readonly targetMapId: string
readonly tileX: number
readonly tileY: number
readonly label: string
}

export function lookupSubMapTransition(ent: unknown, fallbackMapId = ''): SubMapTransition | null {
  if (!ent || typeof ent !== 'object') return null
  const rec = ent as {
    sourcePath?: string
    id?: string
    map?: { id?: string }
    base?: { type?: string; location?: { x?: number; y?: number } }
  }
  const sp = String(rec.sourcePath ?? rec.id ?? '').toLowerCase()
  const mapId = rec.map?.id ?? fallbackMapId
  const tx = Math.round(rec.base?.location?.x ?? -1)
  const ty = Math.round(rec.base?.location?.y ?? -1)

  if (sp.includes('c0d77f6cacdf') || (mapId === 'Arcanum1-024-fixed' && tx === 65626 && ty === 62102)) {
    return {
      objectName: 'Trap Door',
      targetMapId: 'PSchuylers Lev 1-fixed',
      tileX: 79,
      tileY: 88,
      label: 'P. Schuyler & Sons — Basement Level 1',
    }
  }
  if (sp.includes('736689aef739') || (mapId === 'PSchuylers Lev 1-fixed' && tx === 78 && ty === 86)) {
    return {
      objectName: 'Ladder',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 65629,
      tileY: 62105,
      label: 'P. Schuyler & Sons Jewelers — Tarant',
    }
  }
  if (sp.includes('f56fb327cefd') || (mapId === 'PSchuylers Lev 1-fixed' && tx === 95 && ty === 102)) {
    return {
      objectName: 'Trap Door',
      targetMapId: 'PSchuylers Lev 2-fixed',
      tileX: 94,
      tileY: 83,
      label: 'P. Schuyler & Sons — Catacombs Level 2',
    }
  }
  if (sp.includes('299b73adc8ca') || (mapId === 'PSchuylers Lev 2-fixed' && tx === 95 && ty === 82)) {
    return {
      objectName: 'Ladder',
      targetMapId: 'PSchuylers Lev 1-fixed',
      tileX: 93,
      tileY: 101,
      label: 'P. Schuyler & Sons — Basement Level 1',
    }
  }
  if (sp.includes('870d22cd9f8a') || (mapId === 'PSchuylers Lev 2-fixed' && tx === 111 && ty === 95)) {
    return {
      objectName: 'Trap Door',
      targetMapId: 'PSchuylers Lev 3-fixed',
      tileX: 121,
      tileY: 95,
      label: "P. Schuyler & Sons — Necromancers' Sanctum (Level 3)",
    }
  }
  if (sp.includes('635d6ba7947a') || (mapId === 'PSchuylers Lev 3-fixed' && tx === 123 && ty === 94)) {
    return {
      objectName: 'Ladder',
      targetMapId: 'PSchuylers Lev 2-fixed',
      tileX: 112,
      tileY: 96,
      label: 'P. Schuyler & Sons — Catacombs Level 2',
    }
  }
  if (
    sp.includes('f4b64302491a') ||
    sp.includes('878a1fd09de2') ||
    (mapId === 'Arcanum1-024-fixed' && (tx === 65664 || tx === 65662) && ty === 61974)
  ) {
    return {
      objectName: 'Bates Mansion Front Door',
      targetMapId: 'Bates Mansion Lev 1',
      tileX: 93,
      tileY: 107,
      label: "Gilbert Bates' Mansion — Ground Floor",
    }
  }
  if (
    sp.includes('972c27b76622') ||
    sp.includes('729322735597') ||
    (mapId === 'Bates Mansion Lev 1' && tx >= 92 && tx <= 94 && ty >= 109 && ty <= 110 && rec.base?.type === 'Portal')
  ) {
    return {
      objectName: 'Mansion Exit Door',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 65663,
      tileY: 61977,
      label: "Gilbert Bates' Estate — Tarant",
    }
  }
  if (sp.includes('1ee452ff7e59') || (mapId === 'Bates Mansion Lev 1' && tx === 97 && ty === 101)) {
    return {
      objectName: 'Grand Stairs',
      targetMapId: 'Bates Mansion Lev 2',
      tileX: 93,
      tileY: 98,
      label: "Gilbert Bates' Mansion — Upper Floor",
    }
  }
  if (
    sp.includes('33c5e79e7b42') ||
    sp.includes('c32118eabd7a') ||
    (mapId === 'Bates Mansion Lev 2' && (tx === 92 || tx === 96) && ty === 100)
  ) {
    return {
      objectName: 'Grand Stairs',
      targetMapId: 'Bates Mansion Lev 1',
      tileX: 92,
      tileY: 104,
      label: "Gilbert Bates' Mansion — Ground Floor",
    }
  }
  if (sp.includes('d87a83022af8') || (mapId === 'Arcanum1-024-fixed' && tx === 48173 && ty === 83686)) {
    return {
      objectName: 'Mine Entrance',
      targetMapId: 'BMC',
      tileX: 124,
      tileY: 672,
      label: 'The Black Mountain Mines — Level 1',
    }
  }
  if (sp.includes('29195b42b2c4') || (mapId === 'BMC' && tx === 125 && ty === 678)) {
    return {
      objectName: 'Mine Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 48174,
      tileY: 83690,
      label: 'The Black Mountain Mines — Exterior',
    }
  }
  if (sp.includes('ad8ac993fce2') || (mapId === 'BMC' && tx === 86 && ty === 694)) {
    return {
      objectName: 'Dwarven Stairs Down',
      targetMapId: 'BMC',
      tileX: 68,
      tileY: 440,
      label: 'Black Mountain Mines — Level 2 Tunnels',
    }
  }
  if (sp.includes('7353d877') || (mapId === 'BMC' && tx === 66 && ty === 440)) {
    return {
      objectName: 'Dwarven Stairs Up',
      targetMapId: 'BMC',
      tileX: 88,
      tileY: 694,
      label: 'Black Mountain Mines — Level 1 Cavern',
    }
  }
  if (sp.includes('e6554cee94a0') || (mapId === 'BMC' && tx === 70 && ty === 677)) {
    return {
      objectName: 'Dwarven Stairs Down',
      targetMapId: 'BMC',
      tileX: 68,
      tileY: 358,
      label: 'Black Mountain Mines — Level 2 North',
    }
  }
  if (sp.includes('b42533cda001') || (mapId === 'BMC' && tx === 66 && ty === 359)) {
    return {
      objectName: 'Dwarven Stairs Up',
      targetMapId: 'BMC',
      tileX: 71,
      tileY: 677,
      label: 'Black Mountain Mines — Three-Archway Hub',
    }
  }
  if (sp.includes('55c2ddb9e517') || (mapId === 'BMC' && tx === 70 && ty === 671)) {
    return {
      objectName: 'Dwarven Stairs Down',
      targetMapId: 'BMC',
      tileX: 158,
      tileY: 157,
      label: 'Black Mountain Mines — Deep Dwarven Halls',
    }
  }
  if (sp.includes('7debda20472a') || (mapId === 'BMC' && tx === 162 && ty === 159)) {
    return {
      objectName: 'Dwarven Passage Up',
      targetMapId: 'BMC',
      tileX: 71,
      tileY: 670,
      label: 'Black Mountain Mines — Three-Archway Hub',
    }
  }
  if (sp.includes('c0ca923d6cd0') || (mapId === 'BMC' && tx === 70 && ty === 665)) {
    return {
      objectName: 'Dwarven Stairs Down',
      targetMapId: 'BMC',
      tileX: 79,
      tileY: 577,
      label: 'Black Mountain Mines — Dwarven Quarters',
    }
  }
  if (sp.includes('daf1df671f96') || (mapId === 'BMC' && tx === 78 && ty === 578)) {
    return {
      objectName: 'Dwarven Stairs Up',
      targetMapId: 'BMC',
      tileX: 71,
      tileY: 665,
      label: 'Black Mountain Mines — Three-Archway Hub',
    }
  }
  if (sp.includes('550e9584bde8') || (mapId === 'BMC' && tx === 86 && ty === 650)) {
    return {
      objectName: 'Dwarven Stairs Down',
      targetMapId: 'BMC',
      tileX: 67,
      tileY: 529,
      label: 'Black Mountain Mines — Great Vaults',
    }
  }
  if (sp.includes('1e971d5ce147') || (mapId === 'BMC' && tx === 66 && ty === 530)) {
    return {
      objectName: 'Dwarven Stairs Up',
      targetMapId: 'BMC',
      tileX: 87,
      tileY: 649,
      label: 'Black Mountain Mines — Level 1 North',
    }
  }
  if (sp.includes('10528b16e724') || (mapId === 'Arcanum1-024-fixed' && tx === 42557 && ty === 61039)) {
    return {
      objectName: 'Wheel Clan Hidden Entrance',
      targetMapId: 'Wheel Clan',
      tileX: 96,
      tileY: 696,
      label: 'The Wheel Clan — Entrance Hall',
    }
  }
  if (sp.includes('8aa5aed36b0e') || (mapId === 'Wheel Clan' && tx === 96 && ty === 699)) {
    return {
      objectName: 'Wheel Clan Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 42562,
      tileY: 61050,
      label: 'The Wheel Clan — Mountain Exterior',
    }
  }
  if (sp.includes('13124d2559ba') || (mapId === 'Wheel Clan' && tx === 79 && ty === 646)) {
    return {
      objectName: 'Dwarven Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 75,
      tileY: 479,
      label: 'The Wheel Clan — Residential Plaza',
    }
  }
  if (sp.includes('bb4e6421a615') || (mapId === 'Wheel Clan' && tx === 74 && ty === 478)) {
    return {
      objectName: 'Dwarven Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 80,
      tileY: 647,
      label: 'The Wheel Clan — Entrance Hall',
    }
  }
  if (sp.includes('58abf8f1b90b') || (mapId === 'Wheel Clan' && tx === 111 && ty === 646)) {
    return {
      objectName: 'Dwarven Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 121,
      tileY: 475,
      label: 'The Wheel Clan — Market Tier',
    }
  }
  if (sp.includes('48e563f393c7') || (mapId === 'Wheel Clan' && tx === 121 && ty === 474)) {
    return {
      objectName: 'Dwarven Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 111,
      tileY: 648,
      label: 'The Wheel Clan — Entrance Hall',
    }
  }
  if (sp.includes('11b492c4') || (mapId === 'Wheel Clan' && tx === 98 && ty === 450)) {
    return {
      objectName: 'Dwarven Passage',
      targetMapId: 'Wheel Clan',
      tileX: 224,
      tileY: 634,
      label: 'The Wheel Clan — Upper Halls',
    }
  }
  if (sp.includes('9b16768e') || (mapId === 'Wheel Clan' && tx === 223 && ty === 638)) {
    return {
      objectName: 'Dwarven Passage',
      targetMapId: 'Wheel Clan',
      tileX: 98,
      tileY: 452,
      label: 'The Wheel Clan — Residential Plaza',
    }
  }
  if (sp.includes('3da66a8d2d46') || (mapId === 'Wheel Clan' && tx === 68 && ty === 464)) {
    return {
      objectName: 'Dwarven Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 30,
      tileY: 465,
      label: 'The Wheel Clan — Western Quarters',
    }
  }
  if (sp.includes('0a5424b913d5') || (mapId === 'Wheel Clan' && tx === 29 && ty === 464)) {
    return {
      objectName: 'Dwarven Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 69,
      tileY: 465,
      label: 'The Wheel Clan — Residential Plaza',
    }
  }
  if (sp.includes('f5a6daec3c8d') || (mapId === 'Wheel Clan' && tx === 194 && ty === 602)) {
    return {
      objectName: 'Royal Corridor Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 194,
      tileY: 548,
      label: 'The Wheel Clan — Royal Antechamber',
    }
  }
  if (sp.includes('04800408b25c') || (mapId === 'Wheel Clan' && tx === 193 && ty === 546)) {
    return {
      objectName: 'Royal Corridor Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 193,
      tileY: 605,
      label: 'The Wheel Clan — Upper Halls',
    }
  }
  if (sp.includes('3bb5e3a2d7e8') || (mapId === 'Wheel Clan' && tx === 255 && ty === 602)) {
    return {
      objectName: 'East Gallery Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 254,
      tileY: 548,
      label: 'The Wheel Clan — East Royal Gallery',
    }
  }
  if (sp.includes('8facafd100ab') || (mapId === 'Wheel Clan' && tx === 253 && ty === 546)) {
    return {
      objectName: 'East Gallery Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 254,
      tileY: 605,
      label: 'The Wheel Clan — Upper Halls',
    }
  }
  if (sp.includes('7085e6903168') || (mapId === 'Wheel Clan' && tx === 224 && ty === 524)) {
    return {
      objectName: 'Throne Room Entry',
      targetMapId: 'Wheel Clan',
      tileX: 224,
      tileY: 486,
      label: "The Wheel Clan — Randver's Throne Room",
    }
  }
  if (sp.includes('01060277cd06') || (mapId === 'Wheel Clan' && tx === 224 && ty === 487)) {
    return {
      objectName: 'Throne Room Exit',
      targetMapId: 'Wheel Clan',
      tileX: 223,
      tileY: 525,
      label: 'The Wheel Clan — Royal Antechamber',
    }
  }
  if (
    sp.includes('995b2fd2caa6') ||
    sp.includes('16a264986042') ||
    (mapId === 'Wheel Clan' && (tx === 224 || tx === 220) && ty === 478)
  ) {
    return {
      objectName: 'Secret Stone Passage',
      targetMapId: 'Wheel Clan',
      tileX: 372,
      tileY: 79,
      label: "The Wheel Clan — King Loghaire's Exile Chamber",
    }
  }
  if (sp.includes('57d74d52b2d4') || (mapId === 'Wheel Clan' && tx === 377 && ty === 86)) {
    return {
      objectName: 'Secret Stone Stairs',
      targetMapId: 'Wheel Clan',
      tileX: 224,
      tileY: 481,
      label: "The Wheel Clan — Randver's Throne Room",
    }
  }
  if (sp.includes('42e560fa03b2') || (mapId === 'Wheel Clan' && tx === 197 && ty === 535)) {
    return {
      objectName: 'Dredge Descent',
      targetMapId: 'Wheel Clan',
      tileX: 263,
      tileY: 162,
      label: 'The Wheel Clan — The Dredge',
    }
  }
  if (sp.includes('1506a1212a07') || (mapId === 'Wheel Clan' && tx === 262 && ty === 160)) {
    return {
      objectName: 'Dredge Ascent',
      targetMapId: 'Wheel Clan',
      tileX: 198,
      tileY: 536,
      label: 'The Wheel Clan — Royal Antechamber',
    }
  }
  if (mapId === 'Arcanum1-024-fixed' && Math.abs(tx - 48133) <= 3 && Math.abs(ty - 75983) <= 3) {
    return {
      objectName: 'Stillwater Cave Entrance',
      targetMapId: 'Stillwater Giants Cave',
      tileX: 2095,
      tileY: 2083,
      label: "Stillwater Giant's Cave",
    }
  }
  if (mapId === 'Stillwater Giants Cave' && Math.abs(tx - 2095) <= 4 && Math.abs(ty - 2085) <= 4) {
    return {
      objectName: 'Cave Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 48133,
      tileY: 75986,
      label: 'Stillwater — North Hills',
    }
  }
  if (sp.includes('82b7a6ddd445') || (mapId === 'Qintarra' && tx === 2032 && ty === 2006)) {
    return {
      objectName: 'Qintarra Exit Passage',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 42009,
      tileY: 98910,
      label: 'Glimmering Forest — Qintarra Gate',
    }
  }
  if (sp.includes('4f4cbc942e7f') || (mapId === 'Qintarra' && tx === 2063 && ty === 1974)) {
    return {
      objectName: "Queen's Chambers Door",
      targetMapId: 'Qintarra-Queens Chambers',
      tileX: 99,
      tileY: 100,
      label: "Qintarra — The Silver Lady's Sanctuary",
    }
  }
  if (sp.includes('3a3ec634dd2f') || (mapId === 'Qintarra-Queens Chambers' && tx === 99 && ty === 102)) {
    return {
      objectName: 'Sanctuary Exit',
      targetMapId: 'Qintarra',
      tileX: 2064,
      tileY: 1975,
      label: 'Qintarra — Royal Platform',
    }
  }
  if (sp.includes('ae43f9d2ed8a') || (mapId === 'Arcanum1-024-fixed' && tx === 18912 && ty === 96387)) {
    return {
      objectName: "T'sen-Ang Tree Lift",
      targetMapId: "T'sen-Ang",
      tileX: 2038,
      tileY: 2040,
      label: "T'sen-Ang — Dark Elf Treetop Walkways",
    }
  }
  if (
    sp.includes('2f8155e0c467') ||
    sp.includes('fcb2930c3f9b') ||
    (mapId === "T'sen-Ang" && ((tx === 2038 && ty === 2037) || (tx === 2035 && ty === 2033)))
  ) {
    return {
      objectName: "T'sen-Ang Forest Descent",
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 18909,
      tileY: 96390,
      label: "Glimmering Forest — Beneath T'sen-Ang",
    }
  }
  if (sp.includes('96cd69a77646') || (mapId === "T'sen-Ang" && tx === 2008 && ty === 2006)) {
    return {
      objectName: "M'in Gorad's Chamber Door",
      targetMapId: "T'sen-Ang",
      tileX: 1955,
      tileY: 1939,
      label: "T'sen-Ang — M'in Gorad's Sanctum",
    }
  }
  if (sp.includes('90438db47cb7') || (mapId === "T'sen-Ang" && tx === 1955 && ty === 1942)) {
    return {
      objectName: 'Sanctum Exit',
      targetMapId: "T'sen-Ang",
      tileX: 2008,
      tileY: 2007,
      label: "T'sen-Ang — Upper Canopy",
    }
  }
  if (sp.includes('9fc9ed9364da') || (mapId === 'Arcanum1-024-fixed' && tx === 116817 && ty === 102645)) {
    return {
      objectName: 'First Panarii Temple Entrance',
      targetMapId: 'Caladon-Panarrii Temple',
      tileX: 96,
      tileY: 124,
      label: 'Caladon — First Panarii Temple',
    }
  }
  if (sp.includes('eb047445768f') || (mapId === 'Caladon-Panarrii Temple' && tx === 96 && ty === 127)) {
    return {
      objectName: 'Temple Courtyard Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 116816,
      tileY: 102647,
      label: 'Caladon — Panarii Temple Courtyard',
    }
  }
  if (sp.includes('ed6e98d2d5e4') || (mapId === 'Caladon-Panarrii Temple' && tx === 94 && ty === 46)) {
    return {
      objectName: 'Catacomb Stairs Down',
      targetMapId: 'Caladon-Panarrii Temple',
      tileX: 36,
      tileY: 129,
      label: "First Panarii Temple — Nasrudin's Crypt",
    }
  }
  if (sp.includes('2b5438854d98') || (mapId === 'Caladon-Panarrii Temple' && tx === 34 && ty === 130)) {
    return {
      objectName: 'Catacomb Stairs Up',
      targetMapId: 'Caladon-Panarrii Temple',
      tileX: 93,
      tileY: 47,
      label: 'First Panarii Temple — Inner Hall',
    }
  }
  if (sp.includes('a02455a874f8') || (mapId === 'Caladon-Panarrii Temple' && tx === 78 && ty === 62)) {
    return {
      objectName: 'High Priesthood Stairs',
      targetMapId: 'Caladon-Panarrii Temple',
      tileX: 149,
      tileY: 117,
      label: "First Panarii Temple — K'an Hua's Sanctum",
    }
  }
  if (sp.includes('1691dd896c32') || (mapId === 'Caladon-Panarrii Temple' && tx === 146 && ty === 118)) {
    return {
      objectName: 'High Priesthood Exit',
      targetMapId: 'Caladon-Panarrii Temple',
      tileX: 79,
      tileY: 61,
      label: 'First Panarii Temple — Inner Hall',
    }
  }
  if (sp.includes('c2f688ff825b') || (mapId === 'Arcanum1-024-fixed' && tx === 96651 && ty === 112027)) {
    return {
      objectName: "Mannox's Stone Vault",
      targetMapId: "Mannox's Hole",
      tileX: 89,
      tileY: 163,
      label: 'Roseborough — Hidden Tomb of Saint Mannox',
    }
  }
  if (sp.includes('afc1b06ea7b1') || (mapId === "Mannox's Hole" && tx === 90 && ty === 162)) {
    return {
      objectName: 'Vault Ladder Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 96650,
      tileY: 112028,
      label: 'Roseborough — Coastal Cliffs',
    }
  }
  if (sp.includes('13c1320e') || (mapId === 'Arcanum1-024-fixed' && tx === 31171 && ty === 28376)) {
    return {
      objectName: 'Tulla Sanctum Entrance',
      targetMapId: 'Tulla Interior',
      tileX: 221,
      tileY: 507,
      label: 'Tulla — Great Hall of the Mage-Masters',
    }
  }
  if (sp.includes('5d2d4e13e787') || (mapId === 'Tulla Interior' && tx === 221 && ty === 510)) {
    return {
      objectName: 'Tulla Courtyard Door',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 31171,
      tileY: 28378,
      label: "Tulla — Pelojian's Courtyard",
    }
  }
  if (sp.includes('be855ea13e72') || (mapId === 'Tulla Interior' && tx === 218 && ty === 282)) {
    return {
      objectName: "Simeon Tor's Sanctum Door",
      targetMapId: 'Tulla Interior',
      tileX: 218,
      tileY: 165,
      label: "Tulla — Master Simeon Tor's Sanctum",
    }
  }
  if (sp.includes('5225440e1abf') || (mapId === 'Tulla Interior' && tx === 219 && ty === 169)) {
    return {
      objectName: 'Sanctum Descent Door',
      targetMapId: 'Tulla Interior',
      tileX: 217,
      tileY: 284,
      label: 'Tulla — Hall of Divination',
    }
  }
  if (sp.includes('2fad5cf17e0d') || (mapId === 'Tulla Interior' && tx === 217 && ty === 156)) {
    return {
      objectName: 'Ring of Brodgar Teleporter',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 96793,
      tileY: 111985,
      label: 'Ring of Brodgar — Standing Stones',
    }
  }
  if (sp.includes('90f1db7c2aeb') || (mapId === 'Arcanum1-024-fixed' && tx === 37486 && ty === 19689)) {
    return {
      objectName: 'Vendigroth Subterranean Entrance',
      targetMapId: 'Vendigroth Underground',
      tileX: 2038,
      tileY: 2051,
      label: 'Vendigroth Ruins — Underground Level 1',
    }
  }
  if (sp.includes('f2832b8292a1') || (mapId === 'Vendigroth Underground' && tx === 2038 && ty === 2050)) {
    return {
      objectName: 'Vendigroth Surface Stairs',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 37487,
      tileY: 19689,
      label: 'Vendigroth Wastes — Surface Ruins',
    }
  }
  if (sp.includes('621771e8b4b9') || (mapId === 'Vendigroth Underground' && tx === 1982 && ty === 2094)) {
    return {
      objectName: 'Vendigroth Shaft Down (L2)',
      targetMapId: 'Vendigroth Underground',
      tileX: 2033,
      tileY: 1951,
      label: 'Vendigroth Underground — Level 2',
    }
  }
  if (sp.includes('845bf4588d9c') || (mapId === 'Vendigroth Underground' && tx === 2034 && ty === 1950)) {
    return {
      objectName: 'Vendigroth Shaft Up (L1)',
      targetMapId: 'Vendigroth Underground',
      tileX: 1982,
      tileY: 2094,
      label: 'Vendigroth Underground — Level 1',
    }
  }
  if (sp.includes('04ff3cfe1c12') || (mapId === 'Vendigroth Underground' && tx === 1998 && ty === 1964)) {
    return {
      objectName: 'Vendigroth Shaft Down (L3)',
      targetMapId: 'Vendigroth Underground',
      tileX: 2032,
      tileY: 1803,
      label: 'Vendigroth Underground — Level 3',
    }
  }
  if (sp.includes('a18b3b4d6c8b') || (mapId === 'Vendigroth Underground' && tx === 2032 && ty === 1802)) {
    return {
      objectName: 'Vendigroth Shaft Up (L2)',
      targetMapId: 'Vendigroth Underground',
      tileX: 1998,
      tileY: 1963,
      label: 'Vendigroth Underground — Level 2',
    }
  }
  if (sp.includes('3140188c8623') || (mapId === 'Vendigroth Underground' && tx === 1999 && ty === 1878)) {
    return {
      objectName: 'Vendigroth Shaft Down (L4)',
      targetMapId: 'Vendigroth Underground',
      tileX: 1994,
      tileY: 1708,
      label: 'Vendigroth Underground — Sunken City Plaza (Level 4)',
    }
  }
  if (sp.includes('78d7fe14c550') || (mapId === 'Vendigroth Underground' && tx === 1998 && ty === 1708)) {
    return {
      objectName: 'Vendigroth Shaft Up (L3)',
      targetMapId: 'Vendigroth Underground',
      tileX: 1998,
      tileY: 1882,
      label: 'Vendigroth Underground — Level 3',
    }
  }
  if (sp.includes('7a2dd63b4d6f') || (mapId === 'Vendigroth Underground' && tx === 2019 && ty === 1697)) {
    return {
      objectName: 'Vendigroth Great Laboratory Archway',
      targetMapId: 'Vendigroth Underground',
      tileX: 2008,
      tileY: 1594,
      label: 'Vendigroth Underground — Great Laboratory',
    }
  }
  if (
    sp.includes('b43230fbc42f') ||
    sp.includes('1f9506436bf4') ||
    (mapId === 'Vendigroth Underground' && ((tx === 2009 && ty === 1598) || (tx === 2011 && ty === 1602)))
  ) {
    return {
      objectName: 'Vendigroth Plaza Exit',
      targetMapId: 'Vendigroth Underground',
      tileX: 2020,
      tileY: 1700,
      label: 'Vendigroth Underground — Sunken City Plaza',
    }
  }
  if (sp.includes('5050fc67f27d') || (mapId === 'Vendigroth Underground' && tx === 2007 && ty === 1527)) {
    return {
      objectName: 'Vendigroth Deep Vault Stairs',
      targetMapId: 'Vendigroth Underground',
      tileX: 2042,
      tileY: 1444,
      label: 'Vendigroth Underground — Bottom Vault (Level 5)',
    }
  }
  if (sp.includes('9f5769d1d66a') || (mapId === 'Vendigroth Underground' && tx === 2041 && ty === 1446)) {
    return {
      objectName: 'Vendigroth Laboratory Stairs Up',
      targetMapId: 'Vendigroth Underground',
      tileX: 2008,
      tileY: 1530,
      label: 'Vendigroth Underground — Great Laboratory',
    }
  }
  if (
    sp.includes('707ba1a90444') ||
    sp.includes('9c428924b8af') ||
    (mapId === 'Void' && tx === 1185 && ty === 1050)
  ) {
    return {
      objectName: 'Void Arrival Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('70d8e714f470') || (mapId === 'Void' && tx === 1046 && ty === 1037)) {
    return {
      objectName: "Void Teleporter (Arronax's Prison)",
      targetMapId: 'Void',
      tileX: 1126,
      tileY: 932,
      label: "The Void — Arronax's Prison Island",
    }
  }
  if (sp.includes('de10518c6144') || (mapId === 'Void' && tx === 1037 && ty === 1047)) {
    return {
      objectName: "Void Teleporter (Kryggird's Cave)",
      targetMapId: 'Void',
      tileX: 996,
      tileY: 957,
      label: "The Void — Island of Kryggird's Falchion",
    }
  }
  if (sp.includes('8707d9c1006e') || (mapId === 'Void' && tx === 1039 && ty === 1055)) {
    return {
      objectName: "Void Teleporter (Kerghan's Castle)",
      targetMapId: 'Void',
      tileX: 871,
      tileY: 1052,
      label: "The Void — Kerghan's Fortress Approach",
    }
  }
  if (sp.includes('b7e46c4b570a') || (mapId === 'Void' && tx === 1050 && ty === 1049)) {
    return {
      objectName: 'Void Return Teleporter',
      targetMapId: 'Void',
      tileX: 1180,
      tileY: 1055,
      label: 'The Void — Arrival Island',
    }
  }
  if (
    sp.includes('8574bf7489ac') ||
    sp.includes('dcb47089d72b') ||
    (mapId === 'Void' && ((tx === 1125 && ty === 937) || (tx === 1124 && ty === 933)))
  ) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('91c80a19c553') || (mapId === 'Void' && tx === 982 && ty === 937)) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('647eaa4c5efd') || (mapId === 'Void' && tx === 875 && ty === 1053)) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('9e4198b75dcb') || (mapId === 'Void' && tx === 1127 && ty === 934)) {
    return {
      objectName: "Arronax's Prison Entrance",
      targetMapId: "VOID - Arronax's Interior",
      tileX: 349,
      tileY: 361,
      label: "The Void — Arronax's Prison",
    }
  }
  if (
    sp.includes('505914775b8c') ||
    sp.includes('947596ab0932') ||
    (mapId === "VOID - Arronax's Interior" && tx === 346 && ty === 364)
  ) {
    return {
      objectName: 'Prison Exit Teleporter',
      targetMapId: 'Void',
      tileX: 1126,
      tileY: 932,
      label: "The Void — Arronax's Prison Island",
    }
  }
  if (sp.includes('06cd41f7577c') || (mapId === 'Void' && tx === 997 && ty === 957)) {
    return {
      objectName: "Cave of Kryggird's Falchion Entrance",
      targetMapId: "Void - Cave Of Kriggyrd's Falchion",
      tileX: 379,
      tileY: 435,
      label: "The Void — Cave of Kryggird's Falchion",
    }
  }
  if (sp.includes('3e3f162654e2') || (mapId === "Void - Cave Of Kriggyrd's Falchion" && tx === 379 && ty === 441)) {
    return {
      objectName: 'Cave Exit Passage',
      targetMapId: 'Void',
      tileX: 996,
      tileY: 957,
      label: "The Void — Island of Kryggird's Falchion",
    }
  }
  if (sp.includes('4f54b2b27fe4') || (mapId === 'Void' && tx === 871 && ty === 1051)) {
    return {
      objectName: "Kerghan's Castle Gate",
      targetMapId: 'VOID-Kerghans Castle',
      tileX: 93,
      tileY: 696,
      label: "The Void — Kerghan's Castle",
    }
  }
  if (sp.includes('41870d626309') || (mapId === 'VOID-Kerghans Castle' && tx === 94 && ty === 703)) {
    return {
      objectName: 'Castle Exterior Gate',
      targetMapId: 'Void',
      tileX: 871,
      tileY: 1052,
      label: "The Void — Kerghan's Fortress Approach",
    }
  }
  if (sp.includes('f56f44fcbe35') || (mapId === 'VOID-Kerghans Castle' && tx === 93 && ty === 653)) {
    return {
      objectName: 'Stargate Chamber Teleporter',
      targetMapId: 'VOID-Kerghans Castle',
      tileX: 96,
      tileY: 563,
      label: "Kerghan's Castle — Black Mountain Clan Stargate Chamber",
    }
  }
  if (sp.includes('6dd0d65fa66c') || (mapId === 'VOID-Kerghans Castle' && tx === 96 && ty === 565)) {
    return {
      objectName: 'Castle Entrance Teleporter',
      targetMapId: 'VOID-Kerghans Castle',
      tileX: 93,
      tileY: 656,
      label: "Kerghan's Castle — Entrance Hall",
    }
  }
  if (sp.includes('5c3bdcbe36f4') || (mapId === 'VOID-Kerghans Castle' && tx === 106 && ty === 553)) {
    return {
      objectName: 'Upper Sanctum Teleporter',
      targetMapId: 'VOID-Kerghans Castle',
      tileX: 73,
      tileY: 439,
      label: "Kerghan's Castle — Upper Sanctum Halls",
    }
  }
  if (sp.includes('5b52365f7f09') || (mapId === 'VOID-Kerghans Castle' && tx === 71 && ty === 439)) {
    return {
      objectName: 'Stargate Chamber Teleporter',
      targetMapId: 'VOID-Kerghans Castle',
      tileX: 104,
      tileY: 553,
      label: "Kerghan's Castle — Black Mountain Clan Stargate Chamber",
    }
  }
  if (
    sp.includes('6498c7045b44') ||
    sp.includes('0dc2c0e377af') ||
    sp.includes('9f2d7e537e06') ||
    (mapId === 'VOID-Kerghans Castle' && (tx === 112 || tx === 122) && ty === 428)
  ) {
    return {
      objectName: "Kerghan's Sanctum Teleporter",
      targetMapId: 'VOID-Kerghans Castle',
      tileX: 667,
      tileY: 96,
      label: "Kerghan's Castle — Inner Throne Sanctum",
    }
  }
  if (sp.includes('32ca989c68b1') || (mapId === 'VOID-Kerghans Castle' && tx === 667 && ty === 105)) {
    return {
      objectName: 'Castle Halls Teleporter',
      targetMapId: 'VOID-Kerghans Castle',
      tileX: 109,
      tileY: 426,
      label: "Kerghan's Castle — Upper Sanctum Halls",
    }
  }
  // Void Floating Exile Islands (Gorgoth, Kraka-tur, Bane of Kree, and outer ring)
  if (sp.includes('fc50a52750aa') || (mapId === 'Void' && tx === 1039 && ty === 1039)) {
    return {
      objectName: "Void Teleporter (Gorgoth's Island)",
      targetMapId: 'Void',
      tileX: 843,
      tileY: 942,
      label: "The Void — Gorgoth's Island",
    }
  }
  if (
    sp.includes('4a5619a642de') ||
    sp.includes('7a55f814ab14') ||
    (mapId === 'Void' && ((tx === 843 && ty === 942) || (tx === 876 && ty === 940)))
  ) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('70569ebd203a') || (mapId === 'Void' && tx === 1056 && ty === 1060)) {
    return {
      objectName: "Void Teleporter (Kraka-tur's Island)",
      targetMapId: 'Void',
      tileX: 1060,
      tileY: 1173,
      label: "The Void — Kraka-tur's Island",
    }
  }
  if (
    sp.includes('4efb181dcd30') ||
    sp.includes('8ad5f3e0808e') ||
    (mapId === 'Void' && ((tx === 1060 && ty === 1173) || (tx === 1048 && ty === 1176)))
  ) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('79041b21ae1c') || (mapId === 'Void' && tx === 1047 && ty === 1061)) {
    return {
      objectName: 'Void Teleporter (Bane of Kree)',
      targetMapId: 'Void',
      tileX: 865,
      tileY: 1167,
      label: 'The Void — Island of the Bane of Kree',
    }
  }
  if (
    sp.includes('93add493689a') ||
    sp.includes('40303339c138') ||
    (mapId === 'Void' && ((tx === 865 && ty === 1167) || (tx === 853 && ty === 1167)))
  ) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('c9b3e995eb74') || (mapId === 'Void' && tx === 1055 && ty === 1038)) {
    return {
      objectName: 'Void Teleporter (North Ridge)',
      targetMapId: 'Void',
      tileX: 1100,
      tileY: 947,
      label: 'The Void — North Ridge Island',
    }
  }
  if (
    sp.includes('409ca0796e9e') ||
    sp.includes('2a39c19e4b84') ||
    (mapId === 'Void' && tx === 1100 && (ty === 947 || ty === 938))
  ) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('4e8210564e86') || (mapId === 'Void' && tx === 1062 && ty === 1046)) {
    return {
      objectName: 'Void Teleporter (Beast Hunting Grounds)',
      targetMapId: 'Void',
      tileX: 1166,
      tileY: 1068,
      label: 'The Void — Beast Hunting Grounds',
    }
  }
  if (sp.includes('83ddd1482778') || (mapId === 'Void' && tx === 1166 && ty === 1068)) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  if (sp.includes('6776aef253a6') || (mapId === 'Void' && tx === 1062 && ty === 1055)) {
    return {
      objectName: 'Void Teleporter (Eastern Ruins)',
      targetMapId: 'Void',
      tileX: 1178,
      tileY: 1159,
      label: 'The Void — Eastern Ruins Island',
    }
  }
  if (
    sp.includes('4f47fb707c8d') ||
    sp.includes('67e839997853') ||
    (mapId === 'Void' && ((tx === 1178 && ty === 1159) || (tx === 1165 && ty === 1181)))
  ) {
    return {
      objectName: 'Void Hub Return Teleporter',
      targetMapId: 'Void',
      tileX: 1049,
      tileY: 1049,
      label: 'The Void — Central Nexus Island',
    }
  }
  // Dernholm Castle (5070) & Dernholm Pits (5068)
  if (
    sp.includes('03fc5a269941') ||
    sp.includes('685c7d9d4980') ||
    sp.includes('6bb874b64d1d') ||
    sp.includes('abe4b5abef9c') ||
    (mapId === 'Arcanum1-024-fixed' && tx >= 105618 && tx <= 105621 && ty === 79071 && rec.base?.type === 'Scenery')
  ) {
    return {
      objectName: 'Dernholm Castle Entrance',
      targetMapId: 'Dernholm-Castle',
      tileX: 225,
      tileY: 246,
      label: 'Dernholm Castle — Royal Hall of King Praetor',
    }
  }
  if (sp.includes('cb579df3a120') || (mapId === 'Dernholm-Castle' && tx === 226 && ty === 250)) {
    return {
      objectName: 'Dernholm Castle Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 105620,
      tileY: 79072,
      label: 'Dernholm — Castle Courtyard',
    }
  }
  if (sp.includes('2361a2562721') || (mapId === 'Arcanum1-024-fixed' && tx === 105609 && ty === 79027)) {
    return {
      objectName: 'The Pits of Dernholm',
      targetMapId: 'Dernholm Pits',
      tileX: 360,
      tileY: 414,
      label: 'The Pits of Dernholm — Prison Cavern',
    }
  }
  if (
    sp.includes('672a8386d97d') ||
    sp.includes('ff9639ba1b66') ||
    (mapId === 'Arcanum1-024-fixed' && tx === 105433 && (ty === 79133 || ty === 79134))
  ) {
    return {
      objectName: 'Dernholm Cliff Tunnel',
      targetMapId: 'Dernholm Pits',
      tileX: 279,
      tileY: 435,
      label: 'The Pits of Dernholm — Escape Tunnel',
    }
  }
  if (
    sp.includes('435146b3e5a1') ||
    sp.includes('506f0d55a9fa') ||
    (mapId === 'Dernholm Pits' && tx === 358 && ty === 414)
  ) {
    return {
      objectName: 'Pit Rope Ladder',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 105611,
      tileY: 79029,
      label: 'Dernholm — Pit Rim',
    }
  }
  if (
    sp.includes('a0ecdd8819cb') ||
    sp.includes('c6450e03d0c3') ||
    (mapId === 'Dernholm Pits' && tx === 279 && ty === 433)
  ) {
    return {
      objectName: 'Pit Escape Passage',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 105437,
      tileY: 79134,
      label: 'Dernholm — Western Cliffs',
    }
  }
  // Castle Caladon (5024)
  if (
    sp.includes('3e9554c7-6bb1') ||
    sp.includes('6a9d8ef5-6899') ||
    sp.includes('e3d916f1-a8f4') ||
    sp.includes('f4b0454e-004a') ||
    (mapId === 'Arcanum1-024-fixed' && tx >= 116893 && tx <= 116896 && ty === 102612 && rec.base?.type === 'Scenery')
  ) {
    return {
      objectName: 'Castle Caladon Entrance',
      targetMapId: 'Caladon-Castle Main Floor',
      tileX: 93,
      tileY: 502,
      label: 'Castle Caladon — Royal Palace Hall',
    }
  }
  if (
    sp.includes('106d3628a197') ||
    sp.includes('36d7e1ea5e53') ||
    sp.includes('5992953ca46b') ||
    sp.includes('6cf92c522997') ||
    sp.includes('d64786eab8eb') ||
    (mapId === 'Caladon-Castle Main Floor' && tx >= 93 && tx <= 96 && (ty === 506 || ty === 507))
  ) {
    return {
      objectName: 'Castle Caladon Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 116894,
      tileY: 102613,
      label: 'Caladon — Royal Palace Steps',
    }
  }
  // Ashbury Haunted Castle (5039)
  if (
    sp.includes('04e7c7d35660') ||
    sp.includes('31b5b1ecd93a') ||
    sp.includes('88889bce3215') ||
    sp.includes('bb263ea84853') ||
    (mapId === 'Arcanum1-024-fixed' && tx >= 62366 && tx <= 62369 && ty === 32231 && rec.base?.type === 'Scenery')
  ) {
    return {
      objectName: 'Haunted Castle Entrance',
      targetMapId: 'Ashbury Haunted Castle',
      tileX: 92,
      tileY: 376,
      label: 'Ashbury Haunted Castle — Entrance Hall',
    }
  }
  if (
    sp.includes('3674793623d7') ||
    sp.includes('3846fb9be4a2') ||
    sp.includes('82276f1b1e28') ||
    sp.includes('dbfea28d932f') ||
    (mapId === 'Ashbury Haunted Castle' && tx >= 92 && tx <= 95 && ty === 382)
  ) {
    return {
      objectName: 'Haunted Castle Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 62368,
      tileY: 32233,
      label: 'Ashbury — Castle Courtyard',
    }
  }
  if (
    mapId === 'Ashbury Haunted Castle' &&
    tx >= 66 &&
    tx <= 70 &&
    ty >= 373 &&
    ty <= 378 &&
    rec.base?.type === 'Scenery'
  ) {
    return {
      objectName: 'Castle Stairs Up',
      targetMapId: 'Ashbury Haunted Castle',
      tileX: 68,
      tileY: 120,
      label: 'Ashbury Haunted Castle — Upper Gallery',
    }
  }
  if (
    mapId === 'Ashbury Haunted Castle' &&
    tx >= 66 &&
    tx <= 70 &&
    ty >= 118 &&
    ty <= 123 &&
    rec.base?.type === 'Scenery'
  ) {
    return {
      objectName: 'Castle Stairs Down',
      targetMapId: 'Ashbury Haunted Castle',
      tileX: 68,
      tileY: 376,
      label: 'Ashbury Haunted Castle — Entrance Hall',
    }
  }
  if (
    mapId === 'Ashbury Haunted Castle' &&
    tx >= 114 &&
    tx <= 118 &&
    ty >= 321 &&
    ty <= 327 &&
    rec.base?.type === 'Scenery'
  ) {
    return {
      objectName: 'Castle Crypt Stairs Down',
      targetMapId: 'Ashbury Haunted Castle',
      tileX: 121,
      tileY: 196,
      label: "Ashbury Haunted Castle — Lorderdam's Crypt",
    }
  }
  if (
    mapId === 'Ashbury Haunted Castle' &&
    tx >= 119 &&
    tx <= 124 &&
    ty >= 193 &&
    ty <= 199 &&
    rec.base?.type === 'Scenery'
  ) {
    return {
      objectName: 'Castle Crypt Stairs Up',
      targetMapId: 'Ashbury Haunted Castle',
      tileX: 116,
      tileY: 324,
      label: 'Ashbury Haunted Castle — East Wing',
    }
  }
  // Ancient Temple / Temple of the Derian Ka (5065) & Dungeon of the Dragon Pool (5066)
  if (
    sp.includes('62fa33662a94') ||
    (mapId === 'Arcanum1-024-fixed' &&
      Math.abs(tx - 58734) <= 3 &&
      Math.abs(ty - 49713) <= 3 &&
      rec.base?.type === 'Scenery')
  ) {
    return {
      objectName: 'Ancient Temple Entrance',
      targetMapId: 'Temple of the Derian Ka',
      tileX: 340,
      tileY: 323,
      label: 'Ancient Temple — Hall of the Derian-Ka',
    }
  }
  if (
    sp.includes('68982e5eda0a') ||
    sp.includes('d5c538efc82e') ||
    (mapId === 'Temple of the Derian Ka' && ((tx === 342 && ty === 322) || (tx === 338 && ty === 325)))
  ) {
    return {
      objectName: 'Ancient Temple Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 58716,
      tileY: 49689,
      label: 'Ancient Temple — Ruined Courtyard',
    }
  }
  if (
    sp.includes('546aa826126f') ||
    sp.includes('e20cba6ce581') ||
    (mapId === 'Arcanum1-024-fixed' && tx === 50449 && (ty === 63570 || ty === 63571))
  ) {
    return {
      objectName: 'Dragon Pool Cavern Entrance',
      targetMapId: 'Dungeon of the Dragon Pool',
      tileX: 327,
      tileY: 416,
      label: 'Dungeon of the Dragon Pool — Upper Cavern',
    }
  }
  if (sp.includes('2ac9e9afcd2e') || (mapId === 'Dungeon of the Dragon Pool' && tx === 326 && ty === 416)) {
    return {
      objectName: 'Cavern Surface Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 50452,
      tileY: 63571,
      label: 'Grey Mountains — Dragon Pool Cavern Mouth',
    }
  }
  if (sp.includes('91b4231f8160') || (mapId === 'Dungeon of the Dragon Pool' && tx === 347 && ty === 334)) {
    return {
      objectName: 'Dragon Pool Descent',
      targetMapId: 'Dungeon of the Dragon Pool',
      tileX: 331,
      tileY: 267,
      label: 'Dungeon of the Dragon Pool — Sanctum of the Pool',
    }
  }
  if (sp.includes('4cec1998412c') || (mapId === 'Dungeon of the Dragon Pool' && tx === 331 && ty === 266)) {
    return {
      objectName: 'Dragon Pool Ascent',
      targetMapId: 'Dungeon of the Dragon Pool',
      tileX: 347,
      tileY: 335,
      label: 'Dungeon of the Dragon Pool — Upper Cavern',
    }
  }
  // Vollinger's Basement (5073) & Bessie Toone's Mine (5001)
  if (sp.includes('89f7b20967b2') || (mapId === 'Arcanum1-024-fixed' && tx === 62743 && ty === 78741)) {
    return {
      objectName: "Vollinger's Trap Door",
      targetMapId: 'Vollingers Basement',
      tileX: 155,
      tileY: 163,
      label: "Vollinger's Basement",
    }
  }
  if (
    sp.includes('2c9a9500664f') ||
    sp.includes('eca96aec00ed') ||
    (mapId === 'Vollingers Basement' && tx >= 154 && tx <= 155 && ty >= 158 && ty <= 160)
  ) {
    return {
      objectName: 'Basement Ladder',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 62744,
      tileY: 78738,
      label: "Vollinger's Meeting Place",
    }
  }
  if (
    mapId === 'Arcanum1-024-fixed' &&
    Math.abs(tx - 84096) <= 3 &&
    Math.abs(ty - 90318) <= 3 &&
    rec.base?.type === 'Scenery'
  ) {
    return {
      objectName: "Bessie Toone's Mine Entrance",
      targetMapId: 'BessieToonesMine-fixed',
      tileX: 124,
      tileY: 95,
      label: "Bessie Toone's Mine",
    }
  }
  if (
    mapId === 'BessieToonesMine-fixed' &&
    Math.abs(tx - 124) <= 4 &&
    Math.abs(ty - 95) <= 4 &&
    rec.base?.type === 'Scenery'
  ) {
    return {
      objectName: 'Mine Exit',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 84096,
      tileY: 90318,
      label: 'Shrouded Hills — Mine Entrance',
    }
  }
  return null
}
