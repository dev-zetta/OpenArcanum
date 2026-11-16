"""Owned PE/INPUT contract tests. Never start Wine or interact with a desktop."""
import importlib.util
import json
from pathlib import Path
import struct
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('win_input_under_test', Path(__file__).with_name('win_input.py'))
native = importlib.util.module_from_spec(spec)
spec.loader.exec_module(native)


def image_sections(image):
    pe, = struct.unpack_from('<I', image, 0x3c)
    assert image[pe:pe + 4] == b'PE\0\0'
    machine, count = struct.unpack_from('<HH', image, pe + 4)
    optional_size, = struct.unpack_from('<H', image, pe + 20)
    sections = {}
    for i in range(count):
        name, size, rva, raw_size, raw, _, _, _, _, flags = struct.unpack_from(
            '<8sIIIIIIHHI', image, pe + 24 + optional_size + 40 * i)
        assert raw + raw_size <= len(image) and size <= raw_size
        sections[name.rstrip(b'\0').decode()] = (rva, image[raw:raw + size], flags)
    return machine, pe + 24, sections


class WinInputTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='openarcanum-win-input-')
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.state = dict(desktop='OpenArcanumOracle', gameSize=[800, 600])
        self.env = dict(DISPLAY=':99', WINEPREFIX='owned-prefix')

    def test_pe_loader_contract_and_only_expected_system_imports(self):
        image = native.helper_bytes(native.mouse_click(), self.root / 'result.bin')
        machine, optional, sections = image_sections(image)
        self.assertEqual(machine, 0x8664)
        self.assertEqual(struct.unpack_from('<H', image, optional)[0], 0x20b)
        self.assertEqual(len(image), 2048)
        self.assertTrue(sections['.text'][2] & 0x20000000)
        self.assertFalse(sections['.data'][2] & 0x20000000)
        self.assertTrue(struct.unpack_from('<H', image, optional + 70)[0] & 0x100)  # NX
        def view(rva):
            for start, data, _ in sections.values():
                if start <= rva < start + len(data):
                    return data[rva - start:]
            self.fail('PE import points outside mapped sections')
        imported = {}
        directory, = struct.unpack_from('<I', image, optional + 120)
        table = view(directory)
        for at in range(0, len(table), 20):
            original, _, _, name, first = struct.unpack_from('<IIIII', table, at)
            if not original:
                break
            dll = view(name).split(b'\0', 1)[0].decode()
            entries, names = view(original), []
            for offset in range(0, len(entries), 8):
                hint, = struct.unpack_from('<Q', entries, offset)
                if not hint:
                    break
                self.assertFalse(hint & (1 << 63))
                names.append(view(hint)[2:].split(b'\0', 1)[0].decode())
            self.assertEqual(view(first)[:8], entries[:8])
            imported[dll] = names
        self.assertEqual(imported, {'user32.dll': ['FindWindowA', 'GetForegroundWindow', 'SendInput'],
            'kernel32.dll': ['Sleep', 'ExitProcess', 'CreateFileA', 'WriteFile', 'CloseHandle']})

    def test_windows_input_alignment_signed_deltas_and_matching_releases(self):
        move = native.mouse_move([-127, 255])
        self.assertEqual(len(move[0][0]), 40)
        self.assertEqual(struct.unpack_from('<I4xiiIII4xQ', move[0][0]), (0, -127, 255, 0, 1, 0, 0))
        click = native.mouse_click()
        self.assertEqual([struct.unpack_from('<I', b, 20)[0] for b, _ in click], [2, 4])
        self.assertGreaterEqual(click[0][1], 200)
        for key, vk, down_flags in [('F7', 0x76, 0), ('Escape', 27, 0), ('Left', 37, 1), ('a', 65, 0)]:
            events = native.key_press(key)
            for (body, _), flags in zip(events, [down_flags, down_flags | 2]):
                self.assertEqual(len(body), 40)
                self.assertEqual(struct.unpack_from('<I4xHHII4xQ8x', body), (1, vk, 0, flags, 0, 0))

    def test_invalid_requests_refuse_before_any_process_or_file(self):
        for delta in ([801, 0], [0, -601], [True, 1], [1.5, 0], [0]):
            with self.subTest(delta=delta), self.assertRaises(ValueError):
                native.mouse_move(delta)
        for key in ('ctrl+a', 'F13', '', 'é', None, []):
            with self.subTest(key=key), self.assertRaises(ValueError):
                native.key_press(key)
        with patch.object(native.subprocess, 'run') as run, self.assertRaises(ValueError):
            native.send_input({'desktop': 'unrelated'}, self.env, native.mouse_click(), self.root, 'wine')
        run.assert_not_called()
        self.assertEqual(list(self.root.iterdir()), [])

    def test_unpaired_buttons_and_mismatched_keys_cannot_generate_a_helper(self):
        click, a, b = native.mouse_click(), native.key_press('a'), native.key_press('b')
        move = native.mouse_move([1, 1])
        for events in ([click[0]], [click[1]], [a[0]], [a[0], b[1]], move + move):
            with self.subTest(events=events), self.assertRaises(ValueError):
                native.helper_bytes(events, self.root / 'result.bin')
        self.assertEqual(list(self.root.iterdir()), [])

    def router(self, code=0, result=True):
        def execute(args, **options):
            self.assertEqual(args[1:3], ['explorer', '/desktop=OpenArcanumOracle,800x600'])
            self.assertIs(options['env'], self.env)
            if result:
                Path(args[-1]).with_name('result.bin').write_bytes(b'OAIP' + struct.pack('<I', code))
            return SimpleNamespace(returncode=0)
        return execute

    def test_native_receipt_required_and_reused_request_cannot_dispatch_again(self):
        with patch.object(native.uuid, 'uuid4', return_value=SimpleNamespace(hex='a' * 32)), \
                patch.object(native.subprocess, 'run', side_effect=self.router()) as run:
            record = native.send_input(self.state, self.env, native.mouse_click(), self.root, 'wine')
            self.assertTrue(record['queued'])
            self.assertEqual(record['nativeStatus'], 0)
            with self.assertRaises(FileExistsError):
                native.send_input(self.state, self.env, native.mouse_click(), self.root, 'wine')
        run.assert_called_once()
        self.assertEqual(json.loads((self.root / ('a' * 32) / 'request.json').read_text()), record)

    def test_wrong_foreground_receipt_is_not_promoted_to_queued_input(self):
        with patch.object(native.subprocess, 'run', side_effect=self.router(code=2)) as run:
            with self.assertRaisesRegex(RuntimeError, 'native status2'):
                native.send_input(self.state, self.env, native.mouse_click(), self.root, 'wine')
        run.assert_called_once()
        request, = self.root.glob('*/request.json')
        record = json.loads(request.read_text())
        self.assertFalse(record['queued'])
        self.assertEqual(record['nativeStatus'], 2)

    def test_missing_receipt_and_router_timeout_never_retry_or_claim_success(self):
        with patch.object(native.subprocess, 'run', side_effect=self.router(result=False)) as run, \
                patch.object(native.time, 'monotonic', side_effect=[0, 11]):
            with self.assertRaisesRegex(RuntimeError, 'no completed native receipt'):
                native.send_input(self.state, self.env, native.mouse_click(), self.root, 'wine')
        run.assert_called_once()
        with patch.object(native.subprocess, 'run', side_effect=subprocess.TimeoutExpired('owned-router', 15)) as run:
            with self.assertRaisesRegex(RuntimeError, 'router timed out'):
                native.send_input(self.state, self.env, native.mouse_click(), self.root, 'wine')
        run.assert_called_once()
        self.assertTrue(all(not json.loads(p.read_text())['queued'] for p in self.root.glob('*/request.json')))


if __name__ == '__main__':
    unittest.main()
