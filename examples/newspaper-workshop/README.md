# Editable newspaper scripts

These owned GPL3 examples demonstrate original newspaper construction, the
physical Use slot, RunDefault/SkipDefault and transactional rollback. They ship
no retail scripts, text, fonts or game assets.

| Spawner entry | Result                                                           |
| ------------- | ---------------------------------------------------------------- |
| 0             | Article1030; normal reading, including its original illustration |
| 1             | Article1080; explicitly attach original `arcanum:1530` Use code  |
| 2             | Article5000; attach the owned SkipDefault example                |
| 3             | Article5000; attach the owned fault/rollback example             |

Run the spawner on the authoritative server with the current player/attachee
context. It creates the real item at that object's existing map/tile. The player
then picks it up and chooses **Read** in inventory. This does not move the player
or give a client permission to spawn objects.

`ctx.game.createNewspaper(articleId, mapId, location)` returns a ScriptObject.
The instance retains its signed article ID independently of the original PRO's
zero seed. `ctx.game.changeScript(paper, 1, scriptId)` installs a Use hook, using
the actual admitted native-null slot header and the same transaction as creation.
The hook receives the paper as attachee and the reader as triggerer/player.
No-target item Use has a null extra object.

Compile with the ordinary script builder:

```sh
node scripts/with-local-tmp.mts node scripts/build-game-scripts.mts \
  --source examples/newspaper-workshop --output local-tmp/newspaper-workshop/scripts
```

A session using original content must compose these three entries with its own
private original manifest and preserve the original symbol table. Verify every
source/module hash and include all entries in the session content identity.
These examples intentionally require an admitted original newspaper template
(basic14064, serialized14084), its byte-backed light metadata and artwork, and
`OriginalNewspapers.json`. They are not a standalone redistributable game.

Entry1's binding to1530 is an authored mod choice, **not** a recovered MOB
attachment claim. Entry3 deliberately fails after staging a variable and message;
those effects must roll back. The Source opt-in regression exercises these actual
compiled files through the server's loaded manifest, public pickup/Use, private
ACKs and fresh-server restoration. See
[engine behavior and limits](../../docs/re/ORIGINAL_NEWSPAPERS.md).
