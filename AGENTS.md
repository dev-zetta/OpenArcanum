# Local execution

- Use `local-tmp/` for process scratch, temporary fixtures and transient logs.
  `/tmp` is a RAM-backed tmpfs on this host. Do not put test worlds, bundles,
  extraction output or diagnostic logs there.
- Launch commands with `node scripts/with-local-tmp.mts <command> ...`, or
  `npm run local -- <command> ...`. This sets `TMPDIR`, `TMP`, `TEMP` and Java's
  `java.io.tmpdir` for the command and all descendants. For example:
  `npm run local -- npm test` and `npm run local -- npm run build`.
- Root and workspace npm scripts route every command through this launcher;
  direct Electron launches re-enter it too. Keep that automatic routing when
  adding scripts. Other ad hoc commands still need the explicit launcher.
- Store transient logs in `local-tmp/logs/`. Keep durable verification receipts
  in the existing ignored `local-data/test-results/` or `local-data/research/`.
- Run memory-intensive builds, full test suites, Electron sessions and Ghidra
  exports sequentially. Do not start another heavy job while one is live.
- The launcher caps Node heaps at 2 GiB and Linux writable anonymous allocations
  at 8 GiB per process using `prlimit`, inherited by descendants, with core dumps
  disabled. These are per-process limits, not an aggregate job limit. Do not
  bypass them or retry an allocation failure without investigating the cause.
  The 2026-10-16 OOM killed a `MainThread` child with about 87 GiB anonymous RSS;
  moving scratch files alone does not prevent that failure.
- Inspect `local-data/test-results/2026-10-16-memory-diagnostic/report.json`
  before resuming the interrupted source-member test. Its empty log and a
  `timeout` process preceding the OOM victim make that test suspect, but the
  victim's exact command is unconfirmed. Any diagnostic rerun must be isolated,
  bounded by the launcher and `timeout --kill-after=5s`, with small log output.
- Preserve required operating-system IPC paths such as `/tmp/.X11-unix`;
  they are not scratch data to relocate.
- Do not delete or move unrelated `/tmp` contents or active process files.
