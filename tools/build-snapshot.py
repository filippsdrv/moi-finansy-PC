"""Rebuild the embedded gzip snapshot in index.html (<script id="__phone_src">).

The snapshot is a copy of index.html used by the desktop "phone preview" frame.
It is compressed with gzip and stored as base64 inside the page itself, so it
has to be regenerated whenever the markup changes:

    python tools/build-snapshot.py
"""

import base64
import gzip
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / 'index.html'

PAYLOAD_RE = re.compile(
    r'(<script type="text/plain" id="__phone_src">)(.*?)(</script>)', re.S
)


def main() -> int:
    html = INDEX.read_text(encoding='utf-8')
    if not PAYLOAD_RE.search(html):
        print('index.html: __phone_src block not found', file=sys.stderr)
        return 1

    # Compress the page with an empty payload so the snapshot does not nest itself.
    empty = PAYLOAD_RE.sub(r'\1\3', html)
    packed = gzip.compress(empty.encode('utf-8'), compresslevel=9, mtime=0)
    payload = base64.b64encode(packed).decode('ascii')

    updated = PAYLOAD_RE.sub(lambda m: m.group(1) + payload + m.group(3), html, count=1)
    INDEX.write_text(updated, encoding='utf-8', newline='')

    print(f'snapshot: {len(empty)} chars -> {len(packed)} bytes gzip -> {len(payload)} chars base64')
    return 0


if __name__ == '__main__':
    sys.exit(main())
