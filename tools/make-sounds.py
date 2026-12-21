#!/usr/bin/env python3
"""Packs every sound on the site into two files: assets/audio/sfx.m4a (one after another) and assets/audio/theme.m4a (the music).
Run from the project folder: python3 tools/make-sounds.py
Real robot sounds come from the team's own phone videos. The others are CC0 recordings in sound-source/ (no credit needed)."""
import json, pathlib, subprocess, tempfile, wave
R = pathlib.Path('../../02_Videos/Themes/_TEMPLATE/1_Raw'); Q = pathlib.Path('sound-source'); OUT = pathlib.Path('site/assets/audio'); OUT.mkdir(exist_ok=True)
SONG = R / 'ES_SIT DOWN - Tigerblood Jewel.mp3'
# name: (file, start, length, loudest peak in dB, extra filter)
CUT = {
  'slam': (Q/'door-slam.wav', 0, 3.2, -2, 'bass=g=6:f=80'), 'seismic': (Q/'seismic.wav', 0, 2.4, -2, ''), 'metal': (Q/'metal-hit.wav', 0, 1.9, -4, ''),
  'boom': (Q/'boom.wav', 0, 3.4, -2, ''), 'heart': (Q/'heart.wav', 0, 1.2, -5, ''), 'door': (Q/'cell-door.wav', .35, 3.1, -5, ''),
  'scrape': (Q/'scrape.wav', 4.1, 2.3, -9, 'highpass=f=120'), 'arc': (Q/'arc.wav', 5.9, 1.5, -8, ''), 'cheer': (Q/'crowd.wav', 0, 3, -7, ''),
  'strike': (R/'PPT_one-hit.mp4', 0, 1.02, -2, 'apad=pad_dur=1.4,aecho=.9:.5:90|170|260:.35|.22|.12'),
  'leap': (R/'CAGE_leap.mp4', 7.7, 3.2, -3, ''), 'arena': (R/'PPT_red-arena.mp4', 21, 4.2, -5, ''), 'lathe': (R/'IMG_3819.mov', 0, 2.3, -6, 'highpass=f=90'),
  'drum': (R/'IMG_4317.mov', 5.0, 2.6, -5, ''), 'click': (Q/'click.wav', 0, .3, -20, ''), 'lamp': (Q/'lamp.wav', 0, .8, -5, 'bass=g=5:f=120'), 'shutter': (Q/'shutter.wav', 0, .5, -14, ''),
  'whoosh': (Q/'whoosh_deep.wav', 0, 2, -9, ''), 'whoosh2': (Q/'whoosh_dark.wav', 0, 2, -9, ''), 'swish': (Q/'whoosh_short.wav', 0, 1, -14, ''),
  **{f'key{i}': (Q/f'key{i}.wav', 0, .16, -13, '') for i in range(1, 6)},
}
SR = 44100
def ff(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, a)], check=True)
with tempfile.TemporaryDirectory() as d:
    pcm, at = bytearray(int(SR * .1) * 4), {}
    for n, (f, ss, t, pk, af) in CUT.items():
        w = f'{d}/{n}.wav'; ff('-ss', ss, '-t', t, '-i', f, '-vn', '-af', (af + ',' if af else '') + 'afade=t=in:d=0.006', '-ac', 2, '-ar', SR, w)
        with wave.open(w) as x: b = x.readframes(x.getnframes())
        import array; a = array.array('h', b); g = 10 ** (pk / 20) * 32767 / max(1, max(map(abs, a))); N = len(a); fade = int(min(.35, t * .25) * SR) * 2 if n != 'drum' else 0
        a = array.array('h', (max(-32767, min(32767, int(v * g * (min(1, (N - i) / fade) if fade else 1)))) for i, v in enumerate(a)))
        at[n] = [round(len(pcm) / 4 / SR, 4), round(N / 2 / SR, 4)]; pcm += a.tobytes() + bytes(int(SR * .12) * 4)
    with wave.open(f'{d}/all.wav', 'wb') as x: x.setnchannels(2); x.setsampwidth(2); x.setframerate(SR); x.writeframes(bytes(pcm))
    ff('-i', f'{d}/all.wav', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', OUT / 'sfx.m4a')
pathlib.Path('src/sfx.json').write_text(json.dumps(at))
ff('-ss', 5, '-t', 55.6, '-i', SONG, '-af', 'loudnorm=I=-15:TP=-1.5', '-ar', SR, '-c:a', 'aac', '-b:a', '104k', '-movflags', '+faststart', OUT / 'theme.m4a')
print(sum(v[1] for v in at.values()), 'seconds of effects')
