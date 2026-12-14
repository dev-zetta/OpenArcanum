#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeProfileTrace as analyzeBaseProfileTrace,
  type ChromeTraceDocument,
  formatTraceAnalysisText,
} from "@zetta-app/microprofiler";

export function analyzeProfileTrace(trace: ChromeTraceDocument) {
  return analyzeBaseProfileTrace(trace, {
    frameCounterNames: ["Frame interval", "Tick wall time"],
    frameSpanNames: [],
  });
}

async function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const filename = args.find((argument) => argument !== "--json");
  if (!filename) {
    throw new Error("usage: npm run analyze:profile -- <trace.json> [--json]");
  }
  const trace = JSON.parse(await readFile(path.resolve(filename), "utf8")) as ChromeTraceDocument;
  const report = analyzeProfileTrace(trace);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  console.log(
    formatTraceAnalysisText(report, {
      label: "OpenArcanum profile",
      worstFramesTitle: "Worst renderer frames and authority ticks",
    }),
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
