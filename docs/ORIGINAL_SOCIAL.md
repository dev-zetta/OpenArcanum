# Original social state and dialogue services

The source adapters preserve object IDs, field presence, sparse arrays, source
spans and input hashes. They recover the world actor registry, AI packets,
effect rows, leader/follower references and ten reaction-memory slots without
turning absent schema fields into neutral defaults. Runtime PC `0` has an
explicit binding to the original `16086.json` template.

`OriginalReaction` owns one immutable ledger per world. Slot zero belongs to
the current encounter; slots one through nine establish whether the NPC has
met the PC. Begin, adjustment and close run in reversible drafts. Retention
uses the original distance from reaction 50; it is not a last-used cache.
Beauty, racial reaction, reputation and effect facts require reviewed inputs.
The caller explicitly projects its authority clock to the original DWORD
timestamp representation; this does not establish original calendar parity.

`OriginalDialogueText` resolves declared private MES data and original dialogue
overrides. Gender, dumbness, social class, reaction, attire and reputation are
explicit facts. Original CURRENT_AID controls the clothing branch. Overrides
retain their original text-copy behavior, and random selection uses the saved
script RNG. Unsupported or missing source text reports a fault. Proprietary
text and generated catalogs remain private.

`OriginalAreas` uses original MapList identities and coordinates. Explicit map
areas take precedence; the start map's area-zero case uses the nearest area
origin and matching nonzero sector townmap metadata. Missing sector evidence
is distinct from a declared zero. The authority must explicitly transpose
runtime coordinates rather than infer areas from map names.

`PartyMembership.draft()` lets ordered dialogue effects read pending membership
before one prepared transition commits. Admission refusal is a normal outcome;
invalid operations poison the draft. Original IDs, temporary waiting leaders,
forced membership, jilt state and deadlines remain separate from NPC objects.

`AuthorityAi` can register an existing original NPC with the explicitly named
`engine-hybrid-follow-v1` policy. A prepared party transition enables Follow,
Wait or inactive membership on the same instance. Inactive registrations do
not patrol. Dynamic follower checkpoints use AI schema 5 and require the
matching candidate party; ordinary authored AI retains schema 4. Direct orders
cannot bypass a required party transition.

The staged transfer API preserves identity and cancels old navigation, but
does not perform placement or establish cross-map checkpoint orchestration.
Follower travel, original movement timing, full reputation/effect simulation,
party combat and campaign-wide dialogue coverage remain unfinished.

The social, area, text, reaction, party-draft and RNG kernels have 101 focused
owned tests. Local supplied-content witnesses additionally check the recovered
658-object/20-actor registry, Sogg's effective stats and reaction, original
generated text and area identity. These checks do not claim live recruitment
or reference-game gameplay parity; host integration has its own acceptance
requirements.
