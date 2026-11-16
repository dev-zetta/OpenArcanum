# Written presentation example

An editable server module demonstrating `showBook`, `showPlaque` and `showImage`.
The selected player receives a private, committed presentation. These calls do
not require a held item or invoke item Use hooks. Opening an already open reader
closes it; each entry above is intended as a separate interaction.

This example needs the user's private original written text/art catalogs.
Image816 must be declared in the version2 `OriginalWrittenAssets.json` catalog.
No original artwork or text is included. Bind the desired entry to an owned
interaction, or invoke it from another trusted server script.

Entry3 explicitly installs this owned module as the attachee's Use1 override.
This is a mod binding, not evidence of an original game attachment. Entry4 is a
rollback probe: it stages an image and variable write, then requests creation in
an unavailable map. Neither pending effect may escape that failure.

The original technical manuals are Generic items. Their native Insert/Remove
scripts add and remove stat effects; this presentation example grants no manual
inventory, stat-effect or schematic-learning support.
