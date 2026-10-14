// SPDX-License-Identifier: GPL-3.0-or-later
import Component from './Component'

/** Serialized sparse key identities. This does not grant standalone-key access. */
export default class KeyRing extends Component {
  declare keys: { slot: number; keyId: number }[]
}
