# OpenArcanum asset converter

This private npm workspace is built from the OpenArcanum repository. The
converter code, shared original-format readers and tests are tracked in the
same Git history. Generated original-game data belongs in ignored local storage.

## First alpha conversion

```sh
npm ci
npm run stage:alpha-source -- --game ../Arcanum --out local-tmp/scratch/shrouded-hills-source
npm run convert:alpha-region -- --source local-tmp/scratch/shrouded-hills-source --out local-tmp/scratch/shrouded-hills-town --map town
```

The alpha conversion covers selected map, object and atlas output. Supported
input profiles, the temple command and current limits are documented in the
project. [Alpha import](../../docs/ALPHA_SOURCE_IMPORT.md) · [Format coverage](../../docs/formats/DATA_PIPELINE.md)

## Legacy entry point

From this workspace, `npm start` builds and opens the older converter. Its
entry point also remains available to workspace callers.

```js
const executor = require('@openarcanum/asset-converter').executor;

executor.start(arcanumPath, outputPath);
```
## License

GPLv3 © [Gabriel Max]()

## Contibutors

Sylwester Wróblewski

Marcin Derlukiewicz
