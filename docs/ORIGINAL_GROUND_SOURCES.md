# Original ground source census

Native ground queries need every source object that can affect a tile's linked
order. The source census now preserves that information through conversion and
offers optional byte-checked authority startup admission. Physical membership,
later insertion history and native query permission remain separate work.

## Native aggregate profile

`prepareOriginalNativeAggregateRegion` is the separate conversion entry point
for the retained runtime mobile stream. Its input is one original aggregate
supplier, complete selected SEC suppliers and explicit original PRO records.
It does not reconstruct solitary MOB files or reuse editor-MOB fields. Mixing
`mobileSources` or `expectedMobileEntries` into this entry point is rejected.

The native descriptor uses version 2, source profile
`native-mobile-aggregate-v1` and ordering `source-record-census-only`. It retains
the aggregate's whole-file hash, opaque 16-byte header, every record ordinal,
GUID, type, prototype, span and record hash, including records outside the
selected region. Regional converted objects retain their own source record
identity and document hash. Version 1 remains the distinct
`archive-editor-mob-v1` format described below.

The authority's version 2 `rules/OriginalGroundSources.json` uses map entries
containing exactly `mapId`, `census` and `sources`; it has no editor
`sourceDirectory`. The `sources` inventory binds one aggregate and every SEC
and PRO dependency by logical path, original source entry and hash. The
authority reparses that whole aggregate and never discovers editor MOB files
for this profile. A raw aggregate can be delivered as a `.mobs` file under the
module's `source/` namespace while retaining its original basename in
`sourceEntry`. Source records remain private server content.

`verifyOriginalNativeGroundCensusSourceBundle` must reparse the exact aggregate,
SECs and PROs and reproduce the candidate documents before minting its private
proof. A descriptor, raw prototype ID or aggregate ordinal alone grants no
capability. Source stream order remains separate from Find-list prepending,
loaded tile insertion history and authoritative ground membership.

Source declarations select the complete loaded sector rectangle independently
of Travel rules. The authority validates the declaration before loading, then
loads every declared sector within the shared 4,096-sector bound. The initial
render neighborhood alone is insufficient for source admission.

`OriginalGroundOwnership` derives the selected owners' positive inventory-source
IDs and exact reviewed unlisted-item quarantines from the minted proof. It binds
them to the admitted world's original Manager, entity/component/prototype
allocations and source documents before any later startup work. Conflicting
existing source IDs or quarantine aliases reject startup. Compatible reviews
compose; callers cannot mutate the captured source-ID map. This supplies the
ownership baseline without opting into recipe execution, merchant access,
generated children or ground transfer. Worlds retain separate bindings.

Startup also captures [immutable source-reference bindings](ORIGINAL_REFERENCES.md)
and checks selected parent, inventory and cache aliases against their byte-backed
baseline. Native profiles retain complete mobile source identities separately
from the hydrated selection; the editor profile remains selected-scope only.
Unselected targets acquire no world capabilities. Binding identity participates
in content identity only for source-enabled worlds, and its cache expires at
authority teardown. This supplies no mutable reference state, native pool/SEC
ordering or ground membership.

The current headless binding check reuses the unchanged retained v2 candidate:
7,417 mobile allocations, 10,474 reference edges, 3,189 selected source entities
and 7,001 source-only targets. Its 93-owner/303-item ownership baseline remains
valid. All input guards and teardown pass under the unchanged diagnostic caps.
The current receipt is
`local-data/test-results/2026-10-17-native-reference-bindings/run3/verification.json`.
The earlier projection/startup receipts below retain their original scope.

The private installed-data pilot now completes for the declared twelve-sector
region: 3,189 objects, 192 converted prototypes, 3,395 output files and a
complete 7,417-record census. It checks 756 actual ART sources, including the
selected frame and palette availability. Its report is
`local-data/research/original-ground-queries-2026-10-17/native-projection-pilot-attempt4/report.json`,
SHA256 `e30b27e86eab15e6ac8bd7f7dd495fee4b9e33f07c5f368b15d3ee9362255e60`.
The projection report covers the candidate alone. A subsequent private
AuthorityServer startup now admits that unchanged candidate against its actual
raw aggregate, SEC and PRO suppliers. It loads all twelve sectors, mints the
version 2 source proof and verifies 3,189 hydrated source objects plus the
controlled character, with 193 runtime prototypes. The ownership baseline is
valid: 93 owners and 303 listed items. The one reviewed unlisted-item declaration
remains separate from those listed items. The report is
`local-data/research/original-ground-queries-2026-10-17/native-world-startup-attempt2/report.json`,
SHA256 `a4cec6d443e6c544bea3d5ca90423ec108efbe94b8cc708f7f9be4d259da7e74`.
All source/module guards and teardown checks pass. This is a headless startup
without network, ticks or gameplay opt-ins; atlases, rendered/Wine parity,
walking and checkpoint restoration for this candidate remain unwitnessed.
Owned byte fixtures separately exercise the real Manager and AuthorityServer,
including the mixed Food/Generic prototype case and quarantine aliases.

The initial pilot preserves the undeclared ownership mismatch described below.
Attempts 2 and 3 preserve capped-process logs and partial outputs. The phase
trace identifies the 1 GiB data-reservation ceiling, with substantially less
live heap and RSS. Attempt 4 releases already-recorded audit graphs and limits
young-generation reservation to 8 MiB while retaining the 512 MiB
old-generation and 1 GiB data caps. It completes in 50.51 seconds, with
492,364 KiB peak RSS and unchanged source inputs. Trace instrumentation is
private diagnostic code; it does not alter the production converter or its
source acceptance rules.

The first real-world startup attempt stopped at the same data cap with a
`DataCloneError` during proof materialization and shut down cleanly; its report,
trace and inputs remain preserved. The verifier now freezes its privately
parsed source graph directly instead of serializing another complete clone.
All caller buffers are copied before callbacks; returned ART descriptors are
canonicalized and parsed into private data. Regression checks cover input and
callback mutation, deep immutability and shared source/prototype identities.
Startup attempt 2 retains the 512 MiB old-generation, 8 MiB semi-space and
1 GiB data limits, completes in 37.31 seconds and peaks at 488,456 KiB RSS.
The helper also releases its esbuild output before world loading. No caps or
source acceptance rules were relaxed.

## Explicit saved-overlay profile

`prepareOriginalNativeOverlayRegion` is a separate entry point for a base
aggregate plus explicitly supplied `mobile.md`, `mobile.des` and `mobile.mdy`.
It applies their changes before geometry and inventory closure are selected.
It emits census version 3, source profile `native-mobile-overlays-v1`, with
ordering `source-overlay-state-only`. Both text `map.patch` and static sector
differences must explicitly be outside the supplied input scope. A null stage
means omitted input; a present empty supplier remains separately attested.

Original creation records keep their exact hashes and spans. Separate effective
views retain updates, explicit nulls, provenance and allocation epochs. The
descriptor includes every allocation and event, including deleted/unselected
objects, plus hashes of fields and field origins. Deleting and recreating a
GUID creates a new epoch and does not restore previous overrides. See
[mobile state application](ORIGINAL_MOBILE_OVERLAYS.md#applying-differences-to-source-state)
for the supported stage semantics and remaining native-runtime work.

Version 3 `rules/OriginalGroundSources.json` map declarations have the same
`mapId`, `census`, `sources` fields as version 2. Their descriptor and complete
source closure must match version 3. Every present overlay, including a
zero-byte file, needs its own source mapping. No editor-MOB discovery occurs.
The verifier reconstructs final state from the raw aggregate, overlay, PRO and
SEC bytes and reproduces all converted documents before authority startup
admits the real loaded allocations. Captured source identity includes the new
state and distinguishes present-empty from absent stages.

The ownership baseline uses final fields. This can move an item from inventory
to the floor without granting transfer permission. The source profile alone
does not install a ground-order ledger, run recipes or enable merchant access.
Patched unlisted inventory rejects until a lineage-bound review model exists;
unchanged reviewed records retain the existing source-hash policy.

Version 1 and 2 descriptors remain separate and reject cross-profile data.
Their conversion entry points also reject overlay arguments. No checkpoint or
network schema change is required here: source content identity already binds
the admitted baseline and rejects a different content set.

The current eight real authority startup cases use owned byte fixtures. Actual
saved-byte pilots separately apply forty ShopMap MD records and six Arcanum
MDY records to source state: 41 and 7,423 active allocations respectively.
They retain source files, directory observations and exact PRO dependencies.
They do not yet establish v3 admission of the actual region or native runtime
bootstrap. See the [current verification](ORIGINAL_MOBILE_OVERLAYS.md#verification).

## Installed defaults and sector evidence

The retained aggregate contains 7,417 records. Its exact source hash is
`ec43d83db2217ce02a0966b8345a70b3a2cb6ce9f74bd94b8b986966f22aadbb`.
The private `native-defaults-comparison-attempt2/report.json` under
`local-data/research/original-ground-queries-2026-10-17/`, SHA256
`17fa9afe4d916d70d7497f49de18cb50bf000c531ef6c77d29659cd57f3c8991`,
records a completed source comparison with unchanged inputs:

- All 660 mobile-referenced prototype IDs, extended to 685 by the selected
  installed SECs, have unique parsed installed PRO header identities.
- The complete supplied ZIP directory has no regular `.pro` entry anywhere,
  after an independent all-directory extension census. This supersedes
  attempt1's narrower `proto/` lookup; that earlier result alone did not prove
  all-directory absence. ZIP prototype defaults cannot be supplied by a
  guessed namespace or by converted JSON.
- The 12 selected SECs resolve to actual installed suppliers. Five match their
  supplied-ZIP counterparts byte for byte; seven differ. The native profile
  must use and identify its selected installed SEC bytes rather than reuse the
  editor region's static records.
- Of the 685 required identities, 684 have the same instance/prototype type.
  The remaining identity is the Food/Generic case documented below.

The installed PRO census is the complete `game/data/proto` set of 1,427 files;
header identities, not numeric filenames, determine the default record. The
selected SEC suppliers are in `game/modules/Arcanum.dat`. Supplier records,
packed/raw hashes, complete DAT directory hashes and full before/after archive
hashes are retained privately. These particular choices are unambiguous; no
general DAT, patch or multiple-loose-file tie order is inferred. Current
working-oracle sources and the pristine source manifest remain distinct inputs.

The initial native regional ownership plan reports 171 whole-map issues, of
which only one belongs to this selected region. It is the already documented
unlisted Weapon `4F2B970C-22D7-40A8-B803-339469D4B8B6`, prototype 6049,
whose parent is NPC `E15F5BEB-54BF-4531-82DA-84DA2BC623FC`. Its stored
inventory location is 1004; its owner lists seven other items. The native
record hash is
`28e7cbd473e4f989bb57e3fbb9879b3af2e1c05b5443da213a1828bf55940c0c`.
The native candidate must declare this exact source quarantine separately
from the editor hash. It preserves both records and the seven-entry list;
it does not append the Weapon or grant it generated-child status. The other
170 issues remain outside the selected closure and remain in the retained
source audit. Whole-map ownership validity is not implied by regional admission.

## Food instance and Generic prototype fallback

The aggregate has 26 references to serialized prototype 15095: 23 Generic
instances and three Food instances. The installed PRO is Generic/type 14,
SHA256 `891abe1cd55e952c87c38d372a754fe869d748d8e6ddcfbabba50d31a95d2b73`.
The three Food/type 9 records have ordinals 2829, 5512 and 6564. Their raw
FLAGS are `0x1434`: Inventory is set, while Destroyed and Off are clear. They
cannot be dismissed as excluded tombstones or repaired into editor records.
Their explicit spell, mana-store and Item flags also differ from the paired
editor records.

The original executable stores instance TYPE independently of its prototype
reference. The fresh primary exports in
`local-data/research/original-ground-queries-2026-10-17/native-prototype-primary-attempt2/`
are complete at all nine requested entries against EXE SHA256
`a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99`.
The following C/assembly evidence establishes the relevant lookup:

| Entry                  | Primary evidence                                                                                                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `00409AA0`             | Reads the instance TYPE into object offset 0 at `00409B0F`, separately from the prototype ObjectID at offset `0x20`; that TYPE chooses its override bitmap layout.                                                                                                                               |
| `00406CA0`             | Checks the requested field against the instance TYPE at `00406CBD`; TYPE itself returns the instance value at `00406CE9`.                                                                                                                                                                        |
| `0040C260`, `0040C880` | Validate and enumerate the instance's own Base, Item and subtype field groups. Food and Generic retain different field IDs.                                                                                                                                                                      |
| `00408A20`             | Uses an own-field slot when present. Otherwise `00408AE3` obtains the prototype, `00408AF7` gets the requested field's global flat slot, and `00408AFF` addresses that slot in the prototype's data array. It does not revalidate the requested field against the prototype TYPE in this branch. |
| `0040D630`             | Resolves and caches the prototype handle from the stored prototype ObjectID at `0040D650`.                                                                                                                                                                                                       |
| `0040CB40`             | Returns the field metadata's flat slot at `0040CB53`; its object argument does not choose another slot map.                                                                                                                                                                                      |
| `0040A400`             | Saves the common Item slot count at `0040A507`–`0040A50B`, resets subtype groups to that count at `0040A58A`–`0040A58E`, and assigns successive flat slots at `0040A49A`–`0040A49F`.                                                                                                             |
| `004E4180`             | Reads the addressed value according to the requested field's storage metadata; integer, pointer and null representations remain explicit.                                                                                                                                                        |

Combining that slot initialization with the supplied header's field order gives
36 Base slots, 23 common Item slots, then the following zero-based slots. This
is a static derivation of the lookup, not a new native runtime observation.

| Food field requested by the instance | Generic field occupying the prototype slot | Flat slot | Storage                    |
| ------------------------------------ | ------------------------------------------ | --------- | -------------------------- |
| `FOOD_FLAGS`                         | `GENERIC_FLAGS`                            | 59        | INT32                      |
| `FOOD_PAD_I_1`                       | `GENERIC_USAGE_BONUS`                      | 60        | INT32                      |
| `FOOD_PAD_I_2`                       | `GENERIC_USAGE_COUNT_REMAINING`            | 61        | INT32                      |
| `FOOD_PAD_IAS_1`                     | `GENERIC_PAD_IAS_1`                        | 62        | sparse INT32 array pointer |
| `FOOD_PAD_I64AS_1`                   | `GENERIC_PAD_I64AS_1`                      | 63        | sparse INT64 array pointer |

A native projection can therefore preserve the Food instance TYPE and its own
overrides while resolving absent Food fields through these proven prototype
slots. The raw parsed PRO remains Generic, with its original field names,
header bytes, masks and hash. Effective Food field names must not be written
back into that raw record or represented as evidence that the PRO was Food.
Explicit zero, null and empty-array overrides still take precedence.

This proof supports the reviewed Food/Generic layout. It does not approve
arbitrary cross-type inheritance, incompatible pointer widths or prototype
identity changes. The ordinary editor projection remains strict. Successful
source projection would still be separate from live gameplay support for the
objects' spells, inventory operations or script hooks.

The native converter maps only complete matching storage layouts. Its runtime
hydration currently supports the observed Food instance backed by a Generic
prototype. It preserves the canonical numeric prototype in the manager while
allocating independent Base, Visual, Spell, Item and Food components. It does
not append a Generic component or inherit Generic gameplay opt-ins. Partial
cross-type documents and unsupported runtime type pairs fail explicitly.

## Conversion

`prepareOriginalRegion({ ...options, includeGroundCensus: true })` emits
`<map>/OriginalGroundCensus.json` and references it from `Map.json` through
`originalGroundCensus`. Existing conversion output is unchanged when the option
is absent.

The version 1 descriptor records the loaded sector rectangle, every selected
SEC's complete object count, original global and per-type ordinals, source
spans, native type/prototype identities and exact converted paths. Its mobile
input inventory covers the complete original map before regional selection.
Its projected-object list includes reciprocal held inventory, nonspatial
inventory closure, Off and Destroyed objects. Visibility and supported gameplay
operations never select which source records to retain.

Every SEC, MOB and required PRO has a source entry, byte count and hash. Each
projected entity has a canonical document hash. The descriptor identifies its
source profile as `archive-editor-mob-v1` and its ordering as
`source-record-census-only`. Its JSON array order is not a native SEC/MOB
insertion sequence.

`verifyOriginalGroundCensusSourceBundle` copies and hashes actual bytes,
reparses all sources, recomputes the complete regional ownership projection
and compares the actual candidate entity documents before creating a private,
immutable proof. Reading or editing a descriptor does not create that proof.
SEC ordinal, span, type, prototype, relationship or projected-document changes
must agree with the parsed sources; changing a self-declared hash alone cannot
approve changed runtime facts.

## Authority startup

An optional `rules/OriginalGroundSources.json` binds the converted descriptor
and its binary suppliers to logical paths inside the module:

```json
{
  "format": "openarcanum-original-ground-sources",
  "version": 1,
  "maps": [
    {
      "mapId": "Example map",
      "sourceDirectory": "source/ground/Example map",
      "census": {
        "path": "Example map/OriginalGroundCensus.json",
        "sha256": "<descriptor SHA256>"
      },
      "sources": [
        {
          "path": "source/ground/Example map/EXAMPLE.mob",
          "sourceEntry": "Arcanum/maps/Example map/EXAMPLE.mob",
          "sha256": "<original supplier SHA256>"
        }
      ]
    }
  ]
}
```

The `sources` array must contain every SEC/MOB/PRO reference in the descriptor,
without aliases, duplicates or unused entries. This abbreviated example shows
one mapping only. MOB copies preserve the original flat filenames below
`sourceDirectory`; the authority independently lists that directory and
compares the discovered inventory with the descriptor. Omitting a held,
unselected or excluded MOB from both descriptor and mappings therefore fails
while that supplier remains in the complete source directory. Module creation
must copy that directory from the complete original source inventory.

The authority requires the map's exact census reference and loaded rectangle,
then verifies actual source bytes and converted JSON. It compares every source
entity in the declared map against the byte-backed projected document using
the real hydrated component aliases. The controlled character prototype is a
separate role. Additional source objects, missing instances, changed component
families, unexpected gameplay opt-ins and registry replacement fail admission.
The registry and source fields are checked again after asynchronous reads.
Complete MOB discovery is repeated before those final synchronous checks, so
late additions, removals and renames cannot evade the initial inventory check.

Rendering descriptors come from the bound converted JSON suppliers; raw
ordering facts such as CURRENT_AID remain derived from the original object
bytes. This intake does not independently validate ART pixels or grant an ART
compatibility capability.

Admitted proofs contribute to content identity and are released when the
authority stops. Maps without this opt-in retain their existing loading path;
they receive no source proof. In a travel world, an undeclared map remains
unadmitted rather than borrowing another map's proof. No checkpoint or wire
schema changes are introduced by source provenance alone.

## Remaining integration

The next service must bind these source identities to explicit raw ground
membership and already-ordered tile lists. It must record pickup, drop, birth,
movement and removal operations in the authoritative transaction and preserve
linked order in checkpoints. A null parent or a compatibility ECS tile entry
does not prove ground membership. See [native query evidence and
requirements](ORIGINAL_GROUND_QUERIES.md).

The original shipped runtime also loads an aggregate mobile stream. Its record
order, Find-list attachment order, overlays and sector-fold phases need their
own byte-backed admission; editor MOB filename order cannot stand in for them.
The retained-file comparison found 7,417 aggregate records versus 7,399 editor
MOBs, with only 3,014 identical paired records. The installed-aggregate profile
must therefore project its own records rather than borrow editor facts or
attach aggregate ordinals to them. This version 1 census explicitly describes
the editor archive. See the [complete comparison](ORIGINAL_GROUND_QUERIES.md#native-bootstrap-and-the-mobile-aggregate).
Retail gift/drop, pile collapse, saved decay and a Wine comparison remain
unfinished.
