#!/usr/bin/env python3
"""Makes a small file that turns one install file into the next.

Usage: make-patch.py <old apk> <new apk> <patch>

bsdiff finds the differences. Its three parts are packed again with gzip,
because Android can't read bzip2. The Java file Patch.java in
modules/small-update applies the result on the phone.
"""
import bz2
import gzip
import os
import struct
import subprocess
import sys
import tempfile


def number(raw):
    """bsdiff keeps the sign in the highest bit."""
    value = int.from_bytes(raw, "little")
    return -(value & ~(1 << 63)) if value >> 63 else value


def main(old, new, target):
    with tempfile.TemporaryDirectory() as folder:
        made = os.path.join(folder, "patch")
        subprocess.run(["bsdiff", old, new, made], check=True)
        with open(made, "rb") as f:
            data = f.read()
    if data[:8] != b"BSDIFF40":
        sys.exit("bsdiff made something else")
    steps_length, add_length, size = (number(data[i : i + 8]) for i in (8, 16, 24))
    steps = bz2.decompress(data[32 : 32 + steps_length])
    add = bz2.decompress(data[32 + steps_length : 32 + steps_length + add_length])
    insert = bz2.decompress(data[32 + steps_length + add_length :])
    steps = [number(steps[i : i + 8]) for i in range(0, len(steps), 8)]
    # bsdiff may read outside the old file. Patch.java refuses that, so find out here.
    at = 0
    for take, _, move in zip(*[iter(steps)] * 3):
        if at < 0 or at + take > os.path.getsize(old):
            sys.exit("A step reads outside the old file")
        at += take + move
    # Java reads the highest byte first.
    steps = struct.pack(f">{len(steps)}q", *steps)
    steps, add, insert = (gzip.compress(part, 9, mtime=0) for part in (steps, add, insert))
    with open(target, "wb") as f:
        f.write(b"MSPATCH1" + struct.pack(">qqq", len(steps), len(add), size) + steps + add + insert)


main(*sys.argv[1:])
