// SPDX-License-Identifier: GPL-3.0-or-later
// Runtime tests and the playable example consume the same owned source bytes.
const { relocationSources } =
  require('../../../../examples/travel-workshop/byte-source.cts') as import('../../../../examples/travel-workshop/byte-source.cts').RelocationSourcesFixtures
export interface RelocationSourcesFixtures {
  relocationSources: typeof relocationSources
}
module.exports = { relocationSources }
