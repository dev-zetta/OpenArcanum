#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Install pinned official Google Perfetto trace_processor_shell inside local-data/tools."""
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
PERFETTO_DIR = ROOT / 'local-data/tools/perfetto'
VERSION = 'v59.1'

MANIFEST = {
    ('linux', 'x86_64'): {
        'url': f'https://commondatastorage.googleapis.com/perfetto-luci-artifacts/{VERSION}/linux-amd64/trace_processor_shell',
        'sha256': '2434129a3af4dc9e2034a476f7b76447b490975213e301769310d3bd0d5d6458',
        'size': 15885448,
    },
    ('linux', 'aarch64'): {
        'url': f'https://commondatastorage.googleapis.com/perfetto-luci-artifacts/{VERSION}/linux-arm64/trace_processor_shell',
        'sha256': 'a08e4836171c87be3ba5834eef3489aa8803476d35f292ed7feaccae252747d0',
        'size': 14859080,
    },
    ('darwin', 'arm64'): {
        'url': f'https://commondatastorage.googleapis.com/perfetto-luci-artifacts/{VERSION}/mac-arm64/trace_processor_shell',
        'sha256': '8488edbefadfc4be152cda1d42d9bfcede8547638295eb85eb3bad8cd148fdf4',
        'size': 14376168,
    },
    ('darwin', 'x86_64'): {
        'url': f'https://commondatastorage.googleapis.com/perfetto-luci-artifacts/{VERSION}/mac-amd64/trace_processor_shell',
        'sha256': 'df38039845244c353c399994748599345cf08f740491b5832e7feb9a4dbcc476',
        'size': 15741720,
    },
}


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open('rb') as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    key = (platform.system().lower(), platform.machine().lower())
    if key not in MANIFEST:
        raise RuntimeError(f'Unsupported host platform for pinned Perfetto binary: {key}')
    spec = MANIFEST[key]
    PERFETTO_DIR.mkdir(parents=True, exist_ok=True)
    binary = PERFETTO_DIR / 'trace_processor_shell'
    provenance_path = PERFETTO_DIR / 'provenance.json'

    if binary.is_file() and os.access(binary, os.X_OK) and sha256_file(binary) == spec['sha256']:
        ver = subprocess.run([str(binary), '--version'], capture_output=True, text=True, check=True)
        print(json.dumps({
            'status': 'already-installed',
            'version': VERSION,
            'binary': str(binary),
            'sha256': spec['sha256'],
            'reportedVersion': ver.stdout.strip() or ver.stderr.strip(),
        }, indent=2))
        return

    fd, tmp_str = tempfile.mkstemp(prefix='trace_processor_shell.', dir=str(PERFETTO_DIR))
    os.close(fd)
    tmp_path = Path(tmp_str)
    try:
        subprocess.run(
            ['curl', '--fail', '--location', '--retry', '3', '--silent', '--show-error', spec['url'], '-o', str(tmp_path)],
            check=True,
        )
        actual_hash = sha256_file(tmp_path)
        if actual_hash != spec['sha256']:
            raise RuntimeError(f'SHA-256 mismatch for Perfetto {VERSION}: expected {spec["sha256"]}, got {actual_hash}')
        os.chmod(tmp_path, 0o755)
        tmp_path.replace(binary)
    finally:
        if tmp_path.exists():
            tmp_path.unlink()

    ver = subprocess.run([str(binary), '--version'], capture_output=True, text=True, check=True)
    provenance = {
        'tool': 'perfetto-trace-processor',
        'version': VERSION,
        'url': spec['url'],
        'sha256': spec['sha256'],
        'binary': str(binary),
        'installedAt': datetime.now(timezone.utc).isoformat(),
        'reportedVersion': ver.stdout.strip() or ver.stderr.strip(),
    }
    provenance_path.write_text(json.dumps(provenance, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'status': 'installed', **provenance}, indent=2))


if __name__ == '__main__':
    main()
