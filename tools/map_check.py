"""Draw the hand-typed continents (engine/src/scenes/three/detail/continents.json) as a flat map, to check
their shapes before they go on the globe. Usage: python3 tools/map_check.py out.png"""
import json, struct, sys, zlib
from pathlib import Path

data = json.loads((Path(__file__).parent.parent / "engine/src/scenes/three/detail/continents.json").read_text())

def inside(lon, lat, poly):
    hit = False
    for i in range(len(poly)):
        x1, y1 = poly[i]
        x2, y2 = poly[i - 1]
        if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit

W, H = 1080, 540
rows = []
for j in range(H):
    lat = 90 - (j + 0.5) * 180 / H
    row = bytearray([0])
    for i in range(W):
        lon = -180 + (i + 0.5) * 360 / W
        land = any(inside(lon, lat, p) for p in data["land"].values()) and not any(inside(lon, lat, p) for p in data["water"].values())
        c = (90, 160, 74) if land else (47, 111, 179)
        if abs(lat % 30) < 0.25 or abs(lon % 30) < 0.25:
            c = tuple(min(255, v + 50) for v in c)
        row += bytes(c)
    rows.append(bytes(row))

def chunk(tag, body):
    return struct.pack(">I", len(body)) + tag + body + struct.pack(">I", zlib.crc32(tag + body) & 0xFFFFFFFF)

png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(b"".join(rows), 6)) + chunk(b"IEND", b"")
Path(sys.argv[1]).write_bytes(png)
print("wrote", sys.argv[1])
