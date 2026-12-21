#!/usr/bin/env python3
"""Draws the red smoke that drifts behind the site (a seamless tile) -> site/assets/smoke.webp"""
import random, subprocess, tempfile
N = 384; random.seed(7)
def layer(c):
    g = [[random.random() for _ in range(c)] for _ in range(c)]; f = N / c; sm = [((i % f) / f) for i in range(N)]; sm = [t * t * (3 - 2 * t) for t in sm]; ix = [int(i / f) % c for i in range(N)]
    return [[(g[iy][jx] * (1 - tx) + g[iy][(jx + 1) % c] * tx) * (1 - ty) + (g[(iy + 1) % c][jx] * (1 - tx) + g[(iy + 1) % c][(jx + 1) % c] * tx) * ty for jx, tx in zip(ix, sm)] for iy, ty in zip(ix, sm)]
L = [(layer(c), a) for c, a in ((3, .5), (6, .27), (12, .14), (24, .07), (48, .035))]
b = bytearray()
for y in range(N):
    for x in range(N):
        v = sum(l[y][x] * a for l, a in L); v = max(0, min(1, (v - .44) / .34)); v = v * v * (3 - 2 * v)
        b += bytes((int(150 + 80 * v), int(8 + 14 * v), int(14 + 14 * v), int(v * 200)))
with tempfile.TemporaryDirectory() as d:
    open(d + '/s.pam', 'wb').write(f'P7\nWIDTH {N}\nHEIGHT {N}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n'.encode() + b)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', d + '/s.pam', d + '/s.png'], check=True); subprocess.run(['cwebp', '-quiet', '-q', '60', d + '/s.png', '-o', 'site/assets/smoke.webp'], check=True)
