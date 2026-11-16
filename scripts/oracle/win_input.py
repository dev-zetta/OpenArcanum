"""Small owned PE64 input helper; no compiler or retail executable changes.

Run on the oracle's named Wine desktop. The helper atomically claims its result
file before doing anything, requires the foreground Arcanum window to initiate
an action, and always attempts its matching release. A receipt proves queue
acceptance, not gameplay behavior.
"""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import time
import uuid


def mouse_move(delta):
    if (len(delta) != 2 or any(type(n) is not int for n in delta)
            or not (-800 <= delta[0] <= 800 and -600 <= delta[1] <= 600)):
        raise ValueError('Win32 relative movement must stay within +/-800x600')
    return [(struct.pack('<I4xiiIII4xQ', 0, *delta, 0, 1, 0, 0), 200)]


def mouse_click():
    return [(struct.pack('<I4xiiIII4xQ', 0, 0, 0, 0, flag, 0, 0), delay)
            for flag, delay in [(2, 500), (4, 100)]]


def key_press(name):
    if not isinstance(name, str):
        raise ValueError('Win32 key name must be text')
    keys = {'Escape': 27, 'Return': 13, 'space': 32, 'Tab': 9,
            'Up': 38, 'Down': 40, 'Left': 37, 'Right': 39}
    keys.update({f'F{i}': 111 + i for i in range(1, 13)})
    if isinstance(name, str) and len(name) == 1 and name.isascii() and name.isalnum():
        vk = ord(name.upper())
    elif name in keys:
        vk = keys[name]
    else:
        raise ValueError('Win32 key must be a letter, digit, F1..F12, arrow, Escape, Return, space or Tab')
    extended = 1 if name in ('Up', 'Down', 'Left', 'Right') else 0
    return [(struct.pack('<I4xHHII4xQ8x', 1, vk, 0, extended | flag, 0, 0), delay)
            for flag, delay in [(0, 200), (2, 100)]]


class Code:
    def __init__(self):
        self.bytes = bytearray()
        self.labels = {}
        self.branches = []

    def emit(self, value):
        self.bytes.extend(value)

    def rip(self, instruction, target, suffix=b''):
        end = 0x1000 + len(self.bytes) + len(instruction) + 4 + len(suffix)
        self.emit(instruction + struct.pack('<i', target - end) + suffix)

    def branch(self, instruction, label):
        self.emit(instruction)
        self.branches.append((len(self.bytes), label))
        self.emit(b'\0' * 4)

    def label(self, name):
        self.labels[name] = len(self.bytes)

    def finish(self):
        for at, label in self.branches:
            struct.pack_into('<i', self.bytes, at, self.labels[label] - at - 4)
        return self.bytes


def helper_bytes(events, result_path, window_title='Arcanum.exe'):
    """Emit Windows x64 ABI calls and INPUT records, never executable strings."""
    if not 1 <= len(events) <= 2 or any(len(b) != 40 or type(ms) is not int or not 0 <= ms <= 500
                                      for b, ms in events):
        raise ValueError('Bounded 40-byte Windows INPUT records required')
    first = events[0][0]
    kind, = struct.unpack_from('<I', first)
    flag_offset = 20 if kind == 0 else 12
    flags, = struct.unpack_from('<I', first, flag_offset)
    if len(events) == 1:
        if kind != 0 or flags != 1:
            raise ValueError('A single input must be a relative mouse move')
    else:
        last = events[1][0]
        release, = struct.unpack_from('<I', last, flag_offset)
        a, b = bytearray(first), bytearray(last)
        a[flag_offset:flag_offset + 4] = b'\0' * 4
        b[flag_offset:flag_offset + 4] = b'\0' * 4
        if a != b or not (kind == 0 and flags == 2 and release == 4
                         or kind == 1 and flags in (0, 1) and release == flags | 2):
            raise ValueError('A held input requires its matching release')
    if not isinstance(window_title, str) or not window_title or '\0' in window_title:
        raise ValueError('A foreground window title is required')
    dos_path = 'Z:' + str(Path(result_path).resolve()).replace('/', '\\')
    data = bytearray()

    def data_alloc(body, alignment=1):
        while len(data) % alignment:
            data.append(0)
        at = 0x3000 + len(data)
        data.extend(body)
        return at

    inputs = [data_alloc(b, 8) for b, _ in events]
    title = data_alloc(window_title.encode('ascii') + b'\0')
    destination = data_alloc(dos_path.encode('ascii') + b'\0')
    receipt = data_alloc(b'OAIP' + b'\0' * 4, 4)
    status = receipt + 4
    written = data_alloc(b'\0' * 4, 4)
    handle = data_alloc(b'\0' * 8, 8)
    expected_window = data_alloc(b'\0' * 8, 8)
    imports, iat = bytearray(60), {}

    def import_alloc(body, alignment=1):
        while len(imports) % alignment:
            imports.append(0)
        at = 0x2000 + len(imports)
        imports.extend(body)
        return at

    tables, ranges = [], []
    for dll, names in [('user32.dll', ['FindWindowA', 'GetForegroundWindow', 'SendInput']),
                       ('kernel32.dll', ['Sleep', 'ExitProcess', 'CreateFileA', 'WriteFile', 'CloseHandle'])]:
        dll_name = import_alloc(dll.encode() + b'\0')
        hints = [import_alloc(b'\0\0' + n.encode() + b'\0', 2) for n in names]
        thunks = b''.join(struct.pack('<Q', n) for n in hints) + b'\0' * 8
        original, first = import_alloc(thunks, 8), import_alloc(thunks, 8)
        ranges.append((first, len(thunks)))
        iat.update({name: first + i * 8 for i, name in enumerate(names)})
        tables.append(struct.pack('<IIIII', original, 0, 0, dll_name, first))
    imports[:40] = b''.join(tables)
    code = Code()
    emit, rip = code.emit, code.rip
    call = lambda name: rip(b'\xff\x15', iat[name])
    set_status = lambda value: rip(b'\xc7\x05', status, struct.pack('<I', value))
    # Entry RSP is 8 mod16. Shadow space and three stack arguments fit in72.
    emit(b'\x48\x83\xec\x48')
    rip(b'\x48\x8d\x0d', destination)
    emit(b'\xba\x00\x00\x00\x40\x41\xb8\x01\x00\x00\x00\x45\x31\xc9')
    emit(b'\xc7\x44\x24\x20\x01\x00\x00\x00')  # CREATE_NEW: replay never sends input.
    emit(b'\xc7\x44\x24\x28\x80\x00\x00\x00\x48\xc7\x44\x24\x30\x00\x00\x00\x00')
    call('CreateFileA')
    emit(b'\x48\x83\xf8\xff')
    code.branch(b'\x0f\x84', 'claim-failed')
    rip(b'\x48\x89\x05', handle)
    emit(b'\x31\xc9')
    rip(b'\x48\x8d\x15', title)
    call('FindWindowA')
    emit(b'\x48\x85\xc0')
    code.branch(b'\x0f\x84', 'wrong-window')
    rip(b'\x48\x89\x05', expected_window)
    for index, (_, delay) in enumerate(events):
        if index == 0:
            call('GetForegroundWindow')
            rip(b'\x48\x3b\x05', expected_window)
            code.branch(b'\x0f\x85', 'wrong-window')
        # A click/key may itself change focus. Release our held input even then;
        # refusing the release would leave a button/key stuck in the prefix.
        emit(b'\xb9\x01\x00\x00\x00')
        rip(b'\x48\x8d\x15', inputs[index])
        emit(b'\x41\xb8\x28\x00\x00\x00')
        call('SendInput')
        emit(b'\x83\xf8\x01')
        code.branch(b'\x0f\x84', f'accepted-{index}')
        set_status(3)  # Still attempt the matching release if the window stays active.
        code.label(f'accepted-{index}')
        emit(b'\xb9' + struct.pack('<I', delay))
        call('Sleep')
    code.branch(b'\xe9', 'report')
    code.label('wrong-window')
    set_status(2)
    code.label('report')
    rip(b'\x48\x8b\x0d', handle)
    rip(b'\x48\x8d\x15', receipt)
    emit(b'\x41\xb8\x08\x00\x00\x00')
    rip(b'\x4c\x8d\x0d', written)
    emit(b'\x48\xc7\x44\x24\x20\x00\x00\x00\x00')
    call('WriteFile')
    rip(b'\x48\x8b\x0d', handle)
    call('CloseHandle')
    rip(b'\x8b\x0d', status)
    call('ExitProcess')
    emit(b'\xcc')
    code.label('claim-failed')
    emit(b'\xb9\x04\x00\x00\x00')
    call('ExitProcess')
    emit(b'\xcc')
    text = code.finish()
    if any(len(section) > 512 for section in (text, imports, data)):
        raise ValueError('Input helper exceeds its fixed section bounds')
    header = bytearray(512)
    header[:2] = b'MZ'
    struct.pack_into('<I', header, 0x3c, 0x80)
    header[0x80:0x84] = b'PE\0\0'
    struct.pack_into('<HHIIIHH', header, 0x84, 0x8664, 3, 0, 0, 0, 240, 0x22)
    def pack(fmt, offset, *values):
        struct.pack_into(fmt, header, 0x98 + offset, *values)
    pack('<HBB', 0, 0x20b, 14, 0)
    pack('<III', 4, 512, 1024, 0)
    pack('<II', 16, 0x1000, 0x1000)
    pack('<Q', 24, 0x140000000)
    pack('<II', 32, 4096, 512)
    pack('<HHHHHH', 40, 6, 0, 0, 0, 6, 0)
    pack('<II', 56, 0x4000, 512)
    pack('<HH', 68, 2, 0x8100)
    pack('<QQQQ', 72, 1048576, 4096, 1048576, 4096)
    pack('<II', 104, 0, 16)
    pack('<II', 120, 0x2000, 60)
    pack('<II', 208, ranges[0][0], ranges[-1][0] + ranges[-1][1] - ranges[0][0])
    for i, (name, rva, body, flags) in enumerate([(b'.text', 0x1000, text, 0x60000020),
            (b'.idata', 0x2000, imports, 0xc0000040), (b'.data', 0x3000, data, 0xc0000040)]):
        struct.pack_into('<8sIIIIIIHHI', header, 0x188 + i * 40,
                         name, len(body), rva, 512, 512 * (i + 1), 0, 0, 0, 0, flags)
    return bytes(header) + bytes(text).ljust(512, b'\0') + bytes(imports).ljust(512, b'\0') + bytes(data).ljust(512, b'\0')


def send_input(state, env, events, root, wine, window_title='Arcanum.exe'):
    if state.get('desktop') != 'OpenArcanumOracle' or state.get('gameSize') != [800, 600]:
        raise ValueError('Win32 input requires the recorded800x600 oracle desktop')
    directory = Path(root) / uuid.uuid4().hex
    result = directory / 'result.bin'
    content = helper_bytes(events, result, window_title)
    directory.mkdir(parents=True, mode=0o700)
    executable = directory / 'input.exe'
    with executable.open('xb') as stream:
        stream.write(content)
    record = dict(executable=str(executable), sha256=hashlib.sha256(content).hexdigest(),
                  result=str(result), windowTitle=window_title, queued=False)
    log = directory / 'wine.log'
    try:
        try:
            with log.open('x') as output:
                router = subprocess.run([str(wine), 'explorer', '/desktop=OpenArcanumOracle,800x600',
                                         str(executable)], env=env, stdout=output, stderr=output, timeout=15)
        except subprocess.TimeoutExpired as error:
            raise RuntimeError(f'Win32 input router timed out; inspect {directory}; do not retry blindly') from error
        record['routerExitCode'] = router.returncode
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            if result.exists() and result.stat().st_size == 8:
                raw = result.read_bytes()
                if raw[:4] != b'OAIP':
                    raise RuntimeError('Win32 input helper returned an invalid receipt')
                code = struct.unpack_from('<I', raw, 4)[0]
                record['nativeStatus'] = code
                if code:
                    raise RuntimeError(f'Win32 input refused: native status{code}; inspect {directory}')
                record['queued'] = True
                return record
            time.sleep(0.05)
        raise RuntimeError(f'Win32 input has no completed native receipt; inspect {directory}; do not retry blindly')
    finally:
        (directory / 'request.json').write_text(json.dumps(record, indent=2) + '\n')
