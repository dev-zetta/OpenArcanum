#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Generate a 3-panel side-by-side visual parity sheet and UI chrome alignment report
comparing an 800x600 Wine Arcanum.exe Oracle capture against an 800x600 OpenArcanum WebGPU capture.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageStat

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
CAPTURES_DIR = REPO_ROOT / 'local-data' / 'reference' / 'oracle' / 'captures'

CANONICAL_ORACLE_REFERENCES: dict[str, str] = {
    'mainmenu': '20261212T233706285200Z-parity-mainmenu-ready.png',
    'loadgame': '20261212T234005736761Z-parity-loadgame.png',
    'saves': '20261212T234005736761Z-parity-loadgame.png',
    'newchar': '20261212T234051885862Z-parity-newchar.png',
    'hud': '20261212T234239249381Z-parity-hud-live.png',
    'inventory': '20261212T234258470448Z-parity-inventory.png',
    'character': '20261212T234327926623Z-parity-char-open.png',
    'tech': '20261212T234405552242Z-parity-char-tech.png',
    'spells': '20261212T234448977902Z-parity-char-spells.png',
    'logbook': '20261212T160129026160Z-uiaudit4-logbook.png',
    'records': '20261212T160129026160Z-uiaudit4-logbook.png',
    'schematics': '20261212T160135886565Z-uiaudit4-schematics.png',
    'pause': '20261212T160132428366Z-uiaudit4-worldmap.png',
    'sleep': '20261212T234553524475Z-parity-sleep.png',
    'rest': '20261212T234553524475Z-parity-sleep.png',
    'skills-drum': '20261212T234649363268Z-parity-drum-skills-settled.png',
    'spells-drum': '20261212T234804508226Z-parity-drum-spells.png',
    'schematics-drum': '20261212T234851163107Z-parity-drum-schematics.png',
}

# Chrome bounding boxes (x, y, w, h) on 800x600 screens excluding dynamic world tiles / text boxes
CHROME_BOXES_BY_SCREEN: dict[str, list[tuple[int, int, int, int]]] = {
    'hud': [(0, 0, 800, 38), (0, 444, 800, 156)],
    'skills-drum': [(0, 0, 800, 38), (0, 444, 800, 156)],
    'spells-drum': [(0, 0, 800, 38), (0, 444, 800, 156)],
    'schematics-drum': [(0, 0, 800, 38), (0, 444, 800, 156)],
    'inventory': [(0, 0, 800, 38), (0, 44, 800, 400), (0, 444, 800, 156)],
    'character': [(0, 0, 800, 38), (0, 44, 800, 400), (0, 444, 800, 156)],
    'tech': [(0, 0, 800, 38), (0, 44, 800, 400), (0, 444, 800, 156)],
    'spells': [(0, 0, 800, 38), (0, 44, 800, 400), (0, 444, 800, 156)],
    'logbook': [(0, 0, 800, 38), (0, 44, 800, 400), (0, 444, 800, 156)],
    'records': [(0, 0, 800, 38), (0, 44, 800, 400), (0, 444, 800, 156)],
    'schematics': [(0, 0, 800, 38), (0, 44, 800, 400), (0, 444, 800, 156)],
    'pause': [(0, 0, 800, 600)],
    'mainmenu': [(0, 0, 800, 600)],
    'newchar': [(0, 0, 800, 600)],
    'loadgame': [(0, 0, 800, 600)],
    'saves': [(0, 0, 800, 600)],
    'sleep': [(0, 0, 800, 38), (118, 82, 564, 324), (0, 444, 800, 156)],
    'rest': [(0, 0, 800, 38), (118, 82, 564, 324), (0, 444, 800, 156)],
}


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def resolve_reference(screen: str, explicit_ref: str | None) -> Path:
    if explicit_ref:
        p = Path(explicit_ref).resolve()
        if not p.is_file():
            raise FileNotFoundError(f'Reference PNG not found: {p}')
        return p
    fname = CANONICAL_ORACLE_REFERENCES.get(screen)
    if not fname:
        raise ValueError(f'No canonical Oracle reference mapped for screen "{screen}". Pass --reference explicitly.')
    p = CAPTURES_DIR / fname
    if not p.is_file():
        raise FileNotFoundError(f'Canonical Oracle reference capture missing at {p}')
    return p


def compute_region_metrics(a: Image.Image, b: Image.Image, boxes: list[tuple[int, int, int, int]], threshold: int) -> dict[str, float]:
    total_px = 0
    changed_px = 0
    weighted_mae = [0.0, 0.0, 0.0]
    for (x, y, w, h) in boxes:
        ca = a.crop((x, y, x + w, y + h))
        cb = b.crop((x, y, x + w, y + h))
        diff = ImageChops.difference(ca, cb)
        r, g, bl = diff.split()
        mx = ImageChops.lighter(ImageChops.lighter(r, g), bl)
        chg = mx.point(lambda v: 255 if v > threshold else 0).histogram()[255]
        px = w * h
        total_px += px
        changed_px += chg
        means = ImageStat.Stat(diff).mean
        for idx in range(3):
            weighted_mae[idx] += means[idx] * px
    if total_px == 0:
        return {'totalPixels': 0, 'changedPixels': 0, 'matchPercent': 100.0, 'meanAbsRgbError': 0.0}
    avg_rgb = sum(m / total_px for m in weighted_mae) / 3.0
    match_pct = max(0.0, (1.0 - (changed_px / total_px)) * 100.0)
    return {
        'totalPixels': total_px,
        'changedPixels': changed_px,
        'matchPercent': round(match_pct, 2),
        'meanAbsRgbError': round(avg_rgb, 2),
    }


def build_heatmap(diff: Image.Image, threshold: int) -> Image.Image:
    r, g, b = diff.split()
    mx = ImageChops.lighter(ImageChops.lighter(r, g), b)
    heat = Image.new('RGB', diff.size, (10, 12, 18))
    src = mx.load()
    dst = heat.load()
    w, h = diff.size
    for yy in range(h):
        for xx in range(w):
            v = src[xx, yy]
            if v <= threshold:
                dst[xx, yy] = (14, 24, 18)
            elif v < 48:
                dst[xx, yy] = (54, 130, 210)
            elif v < 110:
                dst[xx, yy] = (235, 182, 46)
            else:
                dst[xx, yy] = (235, 52, 42)
    return heat


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--screen', default='character', help='Canonical screen id (hud, inventory, character, tech, spells, sleep, skills-drum, spells-drum, schematics-drum, saves, mainmenu)')
    parser.add_argument('--implementation', required=True, type=Path, help='Path to 800x600 OpenArcanum PNG')
    parser.add_argument('--reference', help='Optional explicit path to 800x600 Wine Arcanum.exe PNG')
    parser.add_argument('--out-triptych', required=True, type=Path, help='Output path for 3-panel side-by-side comparison PNG')
    parser.add_argument('--threshold', type=int, default=16, help='Per-channel RGB delta threshold (default 16)')
    parser.add_argument('--run-oracle-compare', action='store_true', help='Also run oracle.py compare to record official receipt')
    args = parser.parse_args()

    ref_path = resolve_reference(args.screen, args.reference)
    impl_path = args.implementation.resolve()
    if not impl_path.is_file():
        raise FileNotFoundError(f'Implementation PNG not found: {impl_path}')

    with Image.open(ref_path) as ref_im, Image.open(impl_path) as impl_im:
        a = ref_im.convert('RGB')
        b = impl_im.convert('RGB')

    if a.size != (800, 600):
        a = a.crop((0, 0, min(800, a.width), min(600, a.height)))
    if b.size != a.size:
        raise ValueError(f'Matched 800x600 frame required: reference={a.size}, implementation={b.size}')

    full_diff = ImageChops.difference(a, b)
    full_metrics = compute_region_metrics(a, b, [(0, 0, a.width, a.height)], args.threshold)
    chrome_boxes = CHROME_BOXES_BY_SCREEN.get(args.screen, [(0, 0, a.width, a.height)])
    chrome_metrics = compute_region_metrics(a, b, chrome_boxes, args.threshold)
    heatmap = build_heatmap(full_diff, args.threshold)

    pad = 12
    hdr_h = 38
    sheet_w = a.width * 3 + pad * 4
    sheet_h = a.height + hdr_h + pad * 2
    sheet = Image.new('RGB', (sheet_w, sheet_h), (18, 14, 10))
    draw = ImageDraw.Draw(sheet)

    panels = [
        (pad, f'Original Arcanum.exe 1.0.7.4 (Wine Oracle 800x600) [{args.screen}]', a),
        (pad * 2 + a.width, f'OpenArcanum WebGPU Reimplementation (800x600) [{args.screen}]', b),
        (
            pad * 3 + a.width * 2,
            f'Pixel Diff Heatmap (UI Chrome Match: {chrome_metrics["matchPercent"]}% | MAE: {chrome_metrics["meanAbsRgbError"]})',
            heatmap,
        ),
    ]
    for x0, title, img in panels:
        draw.rectangle([x0 - 1, hdr_h - 1, x0 + a.width, hdr_h + a.height], outline=(182, 146, 73), width=1)
        draw.text((x0 + 4, 12), title, fill=(244, 210, 88))
        sheet.paste(img, (x0, hdr_h))

    out_triptych = args.out_triptych.resolve()
    out_triptych.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_triptych)

    oracle_receipt = None
    if args.run_oracle_compare:
        cmd = [
            sys.executable,
            str(SCRIPT_DIR / 'oracle.py'),
            'compare',
            str(ref_path),
            str(impl_path),
            '--threshold',
            str(args.threshold),
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode == 0:
            try:
                oracle_receipt = json.loads(proc.stdout)
            except json.JSONDecodeError:
                oracle_receipt = {'raw': proc.stdout.strip()}

    report = {
        'ok': True,
        'screen': args.screen,
        'size': [a.width, a.height],
        'threshold': args.threshold,
        'referencePath': str(ref_path),
        'referenceSha256': sha256_file(ref_path),
        'implementationPath': str(impl_path),
        'implementationSha256': sha256_file(impl_path),
        'triptychPath': str(out_triptych),
        'chromeMetrics': chrome_metrics,
        'fullFrameMetrics': full_metrics,
        'oracleCompareReceipt': oracle_receipt,
    }
    print(json.dumps(report, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
