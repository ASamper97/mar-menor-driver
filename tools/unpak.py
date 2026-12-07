#!/usr/bin/env python3
"""Desempaqueta los ficheros .bin (formato PAK1) que genera tools/fetch-*.html: nombre y contenido de cada fichero."""
import sys, os, struct
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read()
assert b[:4] == b'PAK1', 'no es un paquete PAK1'
n = struct.unpack('<I', b[4:8])[0]; o = 8
for _ in range(n):
    ln, sz = struct.unpack('<HI', b[o:o + 6]); o += 6
    name = b[o:o + ln].decode(); o += ln
    path = os.path.join(dst, name); os.makedirs(os.path.dirname(path) or dst, exist_ok=True)
    open(path, 'wb').write(b[o:o + sz]); o += sz
print(n, 'ficheros en', dst)
