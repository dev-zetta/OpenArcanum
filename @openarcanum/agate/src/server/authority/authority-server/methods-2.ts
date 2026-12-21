import type { AuthorityServer } from '../AuthorityServer'
import { loadWorldPhase1 } from './load-world-1'
import { loadWorldPhase2 } from './load-world-2'
import { loadWorldPhase3 } from './load-world-3'
import { loadWorldPhase4 } from './load-world-4'
import { loadWorldPhase5 } from './load-world-5'

export async function _m_loadWorldContent(_self: AuthorityServer) {
  const p1 = await loadWorldPhase1(_self)
  const p2 = await loadWorldPhase2(_self, p1)
  const p3 = await loadWorldPhase3(_self, p1, p2)
  const p4 = await loadWorldPhase4(_self, p1, p2, p3)
  return loadWorldPhase5(_self, p1, p2, p3, p4)
}
