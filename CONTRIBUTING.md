# Contributing to OpenArcanum

Thank you for your interest in contributing to OpenArcanum! Please review our
[Code of Conduct](CODE_OF_CONDUCT.md) before participating.

## Legal & Asset Boundaries

- OpenArcanum is licensed under **GPL-3.0-or-later** (see [LICENSE](LICENSE)).
- **Never commit original retail Arcanum game assets**, `.dat` archives, audio,
  artwork, saves, or decompiled retail C output. Keep local retail reference
  files strictly inside git-ignored `local-data/`.
- Reverse-engineering documentation and clean-room TypeScript reimplementations
  are welcome.

## Code Style, Formatting & Linting (Biome + TypeScript 7)

OpenArcanum uses **TypeScript 7** (`strict: true`, no authored `.js` files, no
`@ts-ignore` / `@ts-nocheck`) and **Biome** ([biome.json](biome.json)) as our
unified formatter and linter (the TypeScript equivalent of `clang-format` +
`clang-tidy`), alongside [.editorconfig](.editorconfig).

Run commands through `npm run local -- <cmd>` (or `node scripts/with-local-tmp.mts <cmd>`)
so temporary files stay under disk-backed `local-tmp/` instead of RAM `tmpfs`:

```bash
# Format all authored TypeScript and JSON files
npm run format

# Check formatting without modifying files
npm run format:check

# Run Biome format + lint error gate (enforced in CI)
npm run check:code

# View all Biome lint warnings and suggestions
npm run lint

# Run all 13 strict TypeScript 7 typecheck targets + TS-only source gate
npm run typecheck
```

## Testing & Visual Verification

- **Unit tests:** Run focused tests with memory caps:

  ```bash
  NODE_OPTIONS="--max-old-space-size=512 --max-semi-space-size=8" \
    npm run local -- node --test @openarcanum/agate/tests/hero-carry-over.test.cts
  ```
- **UI tests (Electron QUnit):**

  ```bash
  npm run test:ui
  ```
- **Gameplay, UI & Renderer changes:** Verify changes visually on live WebGPU
  and, where applicable, side-by-side at `800x600` against original
  `Arcanum.exe` using `scripts/playtest/playtest.mts` and
  `scripts/oracle/visual-parity-compare.py`.

## Pull Requests & Commit Messages

- Use [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat(...)`, `fix(...)`, `refactor(...)`, `test(...)`, `docs(...)`, `chore(...)`, `style(...)`).
- Before opening a PR, verify:
  1. `npm run check:code` passes with 0 errors.
  2. `npm run typecheck` passes across all targets.
  3. Relevant unit tests and `npm run test:ui` pass.
  4. No files from `local-data/` or `local-tmp/` are staged.
