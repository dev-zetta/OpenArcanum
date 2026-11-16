# Saved written-item state example

This GPL example uses the server SDK to change a Written item's selected document.
Compile it with `scripts/build-game-scripts.mts` into an explicitly composed
module manifest. Retail text and artwork are not included.

Entry0 selects book1050 and returns RunDefault, so the ordinary held-item Read
opens that document in the same transaction. `writtenStart` sees the staged
value immediately. Entry1 demonstrates complete rollback after a later fault;
entry2 explicitly installs this module as an item's Use override.

Runtime text starts belong to their world and original item allocation. They
survive checkpoints without rewriting the converted prototype or its source
bytes. Original Insert hooks and their per-attachment flags remain active.
