# Original Native running fatigue

The declared Native actor now pays running fatigue through its authoritative
Resource ledger and recovers through the original event-8 queue while idle.
This covers the conscious running branch. Automatic tactical retreat and
unconscious/fall/GetUp transitions still need their remaining adapters.

## Running charge

The existing `430FC0` kernel increments the selected movement frame's `90h`
counter when the actor qualifies for running fatigue. Original flag-dependent
thresholds are retained. The verified actor reaches its threshold on the fifth
tile crossing, resets that counter and adds one to fatigue damage.

`45D550` reads current canonical damage rather than the immutable imported
Source seed. `45D5A0` returns the resulting clamped damage, not a success
boolean. The crossing, counter reset, Resource notification and timer request
share the actual movement transaction. A failed transaction undoes them all.

`AuthorityNativeRunningFatigue` belongs to the actual Server, World, Native
payload, actor allocation, Source metadata, Resource ledger and Calendar.
The World accepts only the private claim created by the selected Native
movement callback, including its observed damage and signed increment. A
caller cannot turn a detached number, copied coordinator or LOCATION into
Resource authority. This owner cannot write HP or poison, and saved HP must
retain that actor's imported baseline and untouched health sequence.

The Native actor and the Source defender keep separate services and pose
owners. Existing Source NPC script damage and controlled-PC damage continue
through their own coordinators. Running does not manufacture a TakingDamage
hook, combat decision or writable script damage capability.

## Recovery queue

The original `45E820` request schedules type 8, subtype 0, after 80,000 game
milliseconds. An already pending event for that actor and subtype is retained,
including its ID, deadline and Calendar timestamp. Repeated running charges
do not postpone recovery or consume another timer sequence.

On actual host-event dispatch, the fatigue owner authenticates the event and
uses `45E610`'s calculation: signed elapsed Calendar seconds, arithmetic shift
by 3, then signed division by 10, with at least one recovery interval. Damage
subtracts effective HealRate times that interval count with original signed
32-bit arithmetic, then clamps negative results to zero.

A positive remainder schedules a successor after the consumed event. Recovery
to zero leaves no successor. Pausing freezes the simulation and its deadlines.
The checkpoint includes the Resource damage, notification sequence, original
Calendar, Native running counter and typed event queue. Imported initial
fatigue without an original setter call does not acquire an invented timer.

## Witnessed behavior

Real-data checks load actual Server/World/Native owners, await normal simulation
frames and yield jobs between committed animation boundaries. They use a
512 MiB Node heap and 8 MiB semi-space under the project launcher's limits.

- A six-tile run reaches its fifth crossing at native clock 830096. Fatigue
  damage changes 4 to 5, the selected counter resets and event 8 is due at
  910096. Public Save/Load preserves all 15 captured state views.
- A subsequent real run supplies a saved counter-4 prefix. The selected
  `4305D0` callback at 903376 changes damage 5 to 6 and retains the existing
  recovery event. Undo restores all 15 views; the same event's retry matches
  the independently published reference. This controlled animation test
  makes no whole-world checkpoint claim after its isolated clock advancement.
- Normal frames finish the first route and enter the actor's own Native goal
  2. At 910096 the actual timer reduces damage 5 to 2 using HealRate 3 and
  schedules its successor for 990096. Public Save/Load preserves all 15 views.
- A fresh World loads that public save. At 990096 the successor recovers
  damage 2 to 0, retires its timer and leaves the actor centered in goal 2.
  Another public save and restore preserves all 15 views.
- Paused advancement leaves those views unchanged. A save altered to give the
  fatigue-only actor HP damage is rejected before installation, preserving
  every captured view. The original valid save remains loadable.

The scenes emit no diagnostics and release their entities, archives and timers
on teardown. Named regressions separately exercise numeric rules, timer
coalescing, dispatch identity, rollback, actor isolation and forged owners.
Strict TS7 and engine-build verification are recorded with the private receipt.
Retail scripts, symbol tables, original executable exports and captures remain
private. Cached byte-matched Ghidra exports supply the original routines; no
new Wine behavior, client pixels or real-time performance claim is made here.

## Remaining work

Connect the actual tactical-retreat decision and its request-time planning to
the run-to producer. Keep that planning scope distinct from a selected animation
callback. Fatigue crossing into unconsciousness must eventually invoke its
original status, fall, interruption and GetUp services; the current supported
branch rejects it atomically instead of committing partial effects.
