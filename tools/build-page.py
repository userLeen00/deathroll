#!/usr/bin/env python3
"""Writes site/index.html. All the words on the site live here.
Run from the project folder:  python3 tools/build-page.py
Photos are always shown whole: every <img> gets its real width and height, and nothing is cropped."""
import pathlib, re, struct, html

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = ROOT / 'site'
PH = SITE / 'assets/photos'


def dims(p):
    b = p.read_bytes()[:40]
    kind = b[12:16]
    if kind == b'VP8 ':
        w, h = struct.unpack('<HH', b[26:30]); return w & 0x3fff, h & 0x3fff
    if kind == b'VP8L':
        n = struct.unpack('<I', b[21:25])[0]; return (n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1
    return int.from_bytes(b[24:27], 'little') + 1, int.from_bytes(b[27:30], 'little') + 1


def img(name, alt, sizes='(max-width: 760px) 92vw, 46vw', lazy=True, extra=''):
    w, h = dims(PH / f'{name}.webp'); sw, _ = dims(PH / f'{name}-s.webp')
    return (f'<img src="assets/photos/{name}.webp" srcset="assets/photos/{name}-s.webp {sw}w, assets/photos/{name}.webp {w}w" '
            f'sizes="{sizes}" width="{w}" height="{h}" alt="{html.escape(alt)}"{" loading=lazy" if lazy else ""} decoding="async"{extra}>')


def pic(name, alt, cap='', cls='', sizes='(max-width: 760px) 92vw, 34vw'):
    w, h = dims(PH / f'{name}.webp')
    c = f'<figcaption>{cap}</figcaption>' if cap else ''
    return (f'<figure class="pic {cls}" style="--ar:{w / h:.4f}"><button class="zoom" data-full="assets/photos/{name}.webp" data-cap="{html.escape(cap or alt)}" '
            f'aria-label="Open photo: {html.escape(alt)}">{img(name, alt, sizes)}</button>{c}</figure>')


def clip(name, alt, cap='', w=720, h=1280):
    c = f'<figcaption>{cap}</figcaption>' if cap else ''
    return (f'<figure class="pic" style="--ar:{w / h:.4f}"><video src="assets/video/{name}.mp4" poster="assets/video/{name}.webp" width="{w}" height="{h}" '
            f'muted loop playsinline preload="none" aria-label="{html.escape(alt)}"></video>{c}</figure>')


# big floating title: every line gets its own red shadow behind it (drawn in style.css)
def deep(*lines, tag='h2', cls='h'):
    return f'<{tag} class="{cls} slam">' + ' '.join(f'<span class="deep" data-t="{l}">{l}</span>' for l in lines) + f'</{tag}>'


# ───────────── the film: name, alt, line, small line, text behind the people? ─────────────
SHOTS = [
    # pictures in the shot (phones show the first), big line, small line
    ([('team-main', 'The DeathRoll team in the HTU Hackerspace workshop, pointing at the drum')], 'Six people, one drum.', 'HTU Hackerspace, Amman'),
    ([('team-trophy', 'The team with the RoboFight trophy and the drum')], 'A trophy, after a lot of late nights.', 'Back in the workshop'),
    ([('runner-up-cheques', 'The team with the HTU flag and the RoboFight prize cheques')], 'And then it paid off.', 'RoboFight 2026, 3 April'),
    ([('v:lathe', 'The aluminium drum turning on a lathe over a pile of shavings')], 'Raw metal goes in.', 'The work'),
    ([('robot-stand', 'DeathRoll finished, resting on its wooden stand'), ('drum-bare', 'The bare drum with its steel teeth')], 'This comes out.', 'The robot'),
    ([('v:pit-a', 'Two team members repairing DeathRoll on the arena floor'), ('v:pit-b', 'Two team members checking DeathRoll inside the cage')], 'Fix it. Fast.', 'Between rounds'),
    ([('red-cage', 'DeathRoll throwing sparks in the red-lit RoboFight cage')], 'Lights down. Drum up.', 'The cage'),
    ([('v:hit', 'One hit from the drum launches a steel part to the top of the test box'), ('v:leap', 'DeathRoll throwing itself into the air inside the RoboFight cage')], 'One hit.', 'Slowed down'),
]
shots = ''
for i, (pics, line, small) in enumerate(SHOTS):
    plates, total, first = '', 0, 0
    for j, (n, alt) in enumerate(pics):
        if n.startswith('v:'):
            n = n[2:]; w, h, amb = 720, 1280, f'assets/video/{n}.webp'
            media = f'<video src="assets/video/{n}.mp4" poster="assets/video/{n}.webp" width="720" height="1280" muted loop playsinline preload="none" aria-label="{html.escape(alt)}"></video>'
        else:
            w, h = dims(PH / f'{n}.webp'); amb = f'assets/photos/{n}-b.webp'
            media = img(n, alt, '(max-width: 760px) 100vw, 70vw', i > 1)
        if n == 'team-main':
            media += '<span class="behind" aria-hidden="true"><b>THE</b><b>TEAM</b></span>' + img('team-main-people', '', '(max-width: 760px) 100vw, 70vw', False, ' class="people"')
        if j == 0: first, ambient = w / h, amb
        total += w / h
        plates += f'<div class="plate" style="--a:{w / h:.4f}">{media}</div>'
    shots += f'''
    <figure class="shot" style="--ar:{total:.4f};--ar1:{first:.4f};--gaps:{len(pics) - 1}" data-ambient="{ambient}" data-snd="{'strike' if 'hit.mp4' in plates else 'leap' if 'red-cage' in plates else 'shutter'}">
      <div class="plates">{plates}</div>
      <figcaption><b>{line}</b><span>{small}</span></figcaption>
    </figure>'''

# ───────────── credits ─────────────
def fighter(slug, name, role, cls='', folder='people'):
    parts = name.split(' ', 1)
    nm = f'<span>{parts[0]}</span>' + (f' <span>{parts[1]}</span>' if len(parts) > 1 else '')
    w, h = dims(SITE / f'assets/{folder}/{slug}.webp')
    return f'''
    <article class="credit {cls}" data-reveal>
      <img class="who" src="assets/{folder}/{slug}.webp" width="{w}" height="{h}" alt="" loading="lazy" decoding="async">
      <div class="cr-text"><h3>{nm}</h3><p>{role}</p></div>
    </article>'''

SUPER, YOUSEF, LEEN, MOHAMMAD = 'Abedalrahman Ameen Yousef', 'Yousef Khreim', 'Leen Shannak', 'Mohammad Ola'      # Ola: Leen wrote it in Arabic (علا), English spelling to confirm
credits = ('<div class="squad">' + fighter('leen', LEEN, 'Marketing and video editing', folder='team')      # left to right, the order Leen gave
           + fighter('omar', 'Omar Musa', 'Mechanical', folder='team')
           + fighter('yousef', YOUSEF, 'Mechanical', folder='team')
           + fighter('abedalrahman', SUPER, 'Supervisor', folder='team')
           + fighter('mohammad', MOHAMMAD, 'Electrical', folder='team')
           + fighter('lina', 'Lina', 'Public relations', folder='team') + '</div>')

# ───────────── support team ───────────── hooded figures stand in until there are real cut-outs: put them in assets/team/ under the same names
support = ('<div class="quad">' + fighter('hood-right', 'Maria Khawaldeh', 'Support team', 'side', 'team')
           + fighter('hood-center', 'Eng. Ezz Manasra', 'Runs the HTU Hackerspace', 'lead', 'team')
           + fighter('hood-aybak', 'Aybak Al-Daamsa', 'Support team', 'lead', 'team')
           + fighter('hood-left', 'Osama Bdour', 'Support team', 'side', 'team') + '</div>')

# ───────────── the opening line-up ───────────── slug, name, role, then place in the picture: x, y, width (computer) and x, y, width (phone), hit area (left, width in %), layer
MATES = [('leen', LEEN, 'Marketing and video editing', (0, -20, 430), (10, 0, 430), (18, 64), 3),
         ('omar', 'Omar Musa', 'Mechanical', (345, 44, 330), (440, 90, 350), (8, 84), 2),
         ('yousef', YOUSEF, 'Mechanical', (540, -20, 480), (745, 0, 480), (22, 50), 1),
         ('abedalrahman', SUPER, 'Supervisor', (889, -20, 410), (20, 450, 410), (18, 66), 4),
         ('mohammad', MOHAMMAD, 'Electrical', (1200, 20, 445), (395, 480, 440), (5, 72), 5),
         ('lina', 'Lina', 'Public relations', (1558, -20, 460), (790, 450, 450), (30, 60), 4)]
LW, LH, PW, PH2 = 2020, 520, 1240, 1000
lineup = ''
for slug, name, role, (x, y, w), (px, py, pw), (hl, hw), z in MATES:
    iw, ih = dims(SITE / f'assets/people/{slug}.webp')
    lineup += (f'<button type="button" class="mate" style="--x:{x / LW * 100:.3f}%;--y:{y / LH * 100:.3f}%;--w:{w / LW * 100:.3f}%;--px:{px / PW * 100:.3f}%;--py:{py / PH2 * 100:.3f}%;--pw:{pw / PW * 100:.3f}%;--ar:{iw / ih:.4f};--hl:{hl}%;--hw:{hw}%;z-index:{z}">'
               f'<img src="assets/people/{slug}.webp" width="{iw}" height="{ih}" alt="" decoding="async"><span class="tag"><b>{name}</b><i>{role}</i></span></button>')

# ───────────── the route ─────────────
P = pic
LEVELS = [
    ('vision', 'It started with a vision', 'And a hard rejection. Even some of our own team thought the idea was too far from real. So the nights got longer, and we set out to prove it could be built.', 'keys', 'Hear the late shift',
     [P('lab-late-night', 'The team in the lab late at night with a laptop and the robot', 'Late nights in the lab')]),
    ('insisted', 'A team that insisted', 'They said it was too far. We came back the next day, and the day after that. No shortcut, just the same people doing the hard work until it ran.', 'zap', 'Hear it power up',
     [P('wiring-hands', 'Hands wiring the inside of the robot on a crowded bench', 'Wiring it by hand'), P('controller-briefing', 'Three team members checking the controller', 'Checking everything twice')]),
    ('cad', 'Then a CAD file', 'Every part was drawn in Autodesk Inventor before any metal was cut.', 'tick', 'Hear a click',
     [P('cad-inventor', 'The drum shell as a CAD model on a screen', 'The shell, before it was real')]),
    ('metal', 'Metal, cut to size', 'Sawn, turned on the lathe, then milled. In this sport, weight is everything, so nothing extra stays on.', 'grind', 'Hear the grinder',
     [P('tube-saw', 'A thick metal tube being cut on a red bandsaw', 'The first cut'), clip('lathe', 'The drum turning on the lathe', 'On the lathe'), P('milling-wheel', 'A wheel being milled from solid aluminium', 'On the mill')]),
    ('packed', 'Packed tight, built to hit', 'Batteries in the blue holder, the motor in the middle, a hub on each end, and circlips to lock it all in place.', 'open', 'Hear it close',
     [P('internals-1', 'The blue battery holder and motor between two aluminium hubs', 'The core'), P('chassis-bench', 'The robot on its wheels without the drum shell', 'On its own wheels')]),
    ('spin', 'First drive, first spin', 'It drove with no shell at all. Then the drum went on, strapped to the floor for the first spin-up.', 'real:spin', 'Hear the real drum',
     [P('walk-test', 'The robot driving across the workshop floor without its shell', 'First drive'), clip('spin', 'The drum spinning up, strapped to the workshop floor', 'First spin, strapped down')]),
    ('fight', 'RoboFight 2026', 'The cage, the crowd, repairs between rounds. On 3 April DeathRoll fought its way to second place.', 'crowd', 'Hear the crowd',
     [P('arena-cage', 'DeathRoll in the blue-lit cage', 'In the cage'), clip('pit-b', 'Two team members checking the robot inside the cage', 'Last checks')]),
    ('trunk', 'Two robots in the trunk', 'Second place, a trophy, and both robots packed in the back of the car.', 'trunk', 'Slam the trunk',
     [P('road-trip', 'Two team members beside a car trunk with both robots inside', 'Heading home')]),
]
levels = ''
for i, (id_, title, text, sfx, lab, pics) in enumerate(LEVELS):
    side = 'left' if i % 2 == 0 else 'right'
    total = sum(float(re.search(r'--ar:([\d.]+)', p).group(1)) for p in pics)
    tall = ' tall' if len(pics) == 1 and total < 1 else ''
    x = 0.56 if side == 'left' else -0.56
    levels += f'''
    <article class="level {side}{' fight' if id_ == 'fight' else ''}" id="lv-{id_}" data-bot='{{"x":{x},"y":0,"s":0.46,"rx":0.16,"ry":{-0.35 if side == 'left' else 0.35},"auto":0,"spin":0.2,"hop":0.34,"roll":{(i + 1) * 6.2832:.4f}}}' data-bot-m='{{"o":0}}'>
      <div class="lv-card{tall}" style="--sum:{total:.3f}">
        <p class="lv-n">Level {i + 1}</p>
        <h3>{title}</h3>
        <p class="lv-t">{text}</p>
        <button class="sfx" data-sfx="{sfx}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>{lab}</button>
        <div class="lv-pics">{''.join(pics)}</div>
      </div>
      <i class="pad" aria-hidden="true"></i>
    </article>'''

MEM = [('arena-pit-repair', 'Pit stop'), ('robot-bench', 'Nearly done'),
       ('drum-bare', 'Fresh off the machine'), ('trio-two-robots', 'Two robots, one trophy'), ('road-trip', 'Heading home'), ('first-drive', 'No shell yet'), ('open-panel', 'A window into the drum'), ('controller-briefing', 'Last checks'), ('runner-up-cheques', 'Flag up')]
memories = ''.join(P(n, c, c, 'mem', '(max-width: 760px) 78vw, 40vw') for n, c in MEM)

EMAIL = 'leenshannak00@gmail.com'      # where sponsors write
# ───────────── sponsors ───────────── file in assets/sponsors, name
SPONSORS = [('htu', 'Al Hussein Technical University'), ('joddb', 'JODDB')]
logos = ''
for f, n in SPONSORS:
    w, h = dims(SITE / f'assets/sponsors/{f}.webp'); logos += f'<li><img src="assets/sponsors/{f}.webp" width="{w}" height="{h}" alt="{n}" loading="lazy"></li>'

IG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r=".6"/></svg>'

# Leen's signature: her name, written by a tiny drum robot that rolls ahead of the letters
SIGN = '''<a class="sign" href="https://userleen00.github.io" target="_blank" rel="noopener" aria-label="Made by Leen Shannak, open her portfolio">
      <span class="sign-by">made by</span><span class="sign-name">Leen Shannak</span>
      <svg class="sign-bot" viewBox="0 0 34 26" aria-hidden="true"><g class="wh"><circle cx="8" cy="18" r="6.6"/><path d="M8 12.5v11M2.5 18h11M4.1 14.1l7.8 7.8M11.9 14.1l-7.8 7.8"/></g><rect class="bd" x="6" y="5" width="22" height="13" rx="6.5"/><g class="wh"><circle cx="26" cy="18" r="6.6"/><path d="M26 12.5v11M20.5 18h11M22.1 14.1l7.8 7.8M29.9 14.1l-7.8 7.8"/></g><g class="ey"><circle cx="14" cy="10.6" r="1.7"/><circle cx="20.4" cy="10.6" r="1.7"/></g><path class="sm" d="M15.4 13.7q1.8 1.5 3.6 0"/></svg>
    </a>'''

NAV = [('film', 'The film'), ('team', 'Team'), ('anatomy', 'Inside'), ('route', 'Route'), ('wins', 'Wins'), ('next', 'Next fight'), ('sponsors', 'Sponsors'), ('find', 'Find us')]
nav = ''.join(f'<a href="#{i}">{t}</a>' for i, t in NAV)

RAIL = [('hero', 'Start'), ('film', 'The film'), ('team', 'Team'), ('support', 'Support team'), ('anatomy', 'Inside'), ('route', 'Route'), ('wins', 'Second place'), ('next', 'Next fight'), ('memories', 'Memories'), ('sponsors', 'Sponsors'), ('find', 'Find us')]
rail = ''.join(f'<a href="#{i}" style="--p:{n / (len(RAIL) - 1):.4f}"><span>{t}</span></a>' for n, (i, t) in enumerate(RAIL))

PAGE = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>DeathRoll · HTU Hackerspace</title>
<meta name="description" content="DeathRoll, the drum-spinner combat robot of HTU Hackerspace. Runner-up at RoboFight 2026, Jordan.">
<meta name="theme-color" content="#08080a">
<meta property="og:title" content="DeathRoll · HTU Hackerspace">
<meta property="og:description" content="The drum spinner from Al Hussein Technical University. 2nd place at RoboFight 2026.">
<meta property="og:image" content="https://userleen00.github.io/deathroll/assets/photos/team-main.jpg">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2308080a'/%3E%3Crect x='5' y='9' width='22' height='14' rx='4' fill='%23e8121d'/%3E%3Cpath d='M10 9v14M14 9v14M18 9v14M22 9v14' stroke='%2308080a' stroke-width='1.8'/%3E%3C/svg%3E">
<link rel="preload" href="assets/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/anton.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
</head>
<body class="locked">

<div id="gate" role="dialog" aria-modal="true" aria-label="Enter the site">
  <div class="stage" aria-hidden="true"><i class="stage-amb"></i><video src="assets/video/cage.mp4" poster="assets/video/cage.webp" width="600" height="1060" muted playsinline preload="auto"></video><i class="stage-dark"></i></div>
  <div class="gate-choose">
    <p class="gate-title"><span class="deep" data-t="Enter">Enter</span> <span class="deep" data-t="the cage">the cage</span></p>
    <p class="gate-sub">The sounds are real: our drum, our hits, our arena. Turn it up.</p>
    <div class="gate-btns"><button id="enterSound" class="btn">Enter with sound</button><button id="enterSilent" class="btn line">Enter silent</button></div>
  </div>
  <div class="lamps" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="gate-count" hidden aria-live="assertive"><span class="deep" data-t=""></span></div>
  <i class="flash" aria-hidden="true"></i>
  <div id="loadbar" aria-hidden="true"><i></i></div>
</div>

<div id="flood" aria-hidden="true"><i class="glow"></i><i class="smoke"></i><i class="smoke s2"></i></div>
<canvas id="bot" aria-hidden="true"></canvas>
<div id="parts" aria-hidden="true"><svg></svg></div>
<nav id="rail" aria-label="Journey through the site"><i class="rl"><b></b></i>{rail}<svg class="runner" viewBox="0 0 30 22" aria-hidden="true"><rect x="5" y="3" width="20" height="16" rx="3"/><path d="M10 3v16M15 3v16M20 3v16"/><rect class="w" x="1" y="0" width="5" height="22" rx="2.5"/><rect class="w" x="24" y="0" width="5" height="22" rx="2.5"/></svg></nav>

<header class="nav">
  <div class="id">
    <a class="brand" href="#hero" aria-label="DeathRoll, back to top">DEATHROLL</a>
    {SIGN}
  </div>
  <nav class="nav-links" aria-label="Sections">{nav}</nav>
  <button id="soundBtn" aria-label="Turn sound on" aria-pressed="false"><b class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></b></button>
  <button id="menuBtn" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><i></i><i></i></button>
</header>
<div id="menu" hidden><nav aria-label="Menu">{nav}</nav></div>

<main>
<!-- ═══ HERO: loose parts slam together into the robot, the lights catch, the team is standing behind it ═══ -->
<section id="hero" data-glow="50 62 .95 .85">
  <i class="wp" style="top:0" data-bot='{{"x":0,"y":-0.4,"s":0.94,"rx":0.24,"ry":-0.36,"auto":0,"spin":0.45}}' data-bot-m='{{"y":-0.37,"s":0.9}}'></i>
  <i class="wp" style="top:60svh" data-bot='{{"x":0,"y":-0.4,"s":0.94,"rx":0.24,"ry":-0.36,"auto":0,"spin":0.45}}' data-bot-m='{{"y":-0.37,"s":0.9}}'></i>
  <i class="wp" style="top:122svh" data-bot='{{"x":0,"y":-0.1,"s":1.6,"rx":0.34,"ry":-0.2,"auto":0,"spin":0.9}}' data-bot-m='{{"y":-0.1,"s":1.15}}'></i>
  <div class="hero-pin">
    <h1 class="hero-t" aria-label="DeathRoll"><span class="deep rd" data-t="DEATH" aria-hidden="true">DEATH</span><span class="deep" data-t="ROLL" aria-hidden="true">ROLL</span></h1>
    <div class="lineup" role="group" aria-label="The team">{lineup}</div>
    <img class="fig f1" src="assets/figures/hub.webp" width="760" height="756" alt="">
    <img class="fig f2" src="assets/figures/drum.webp" width="760" height="750" alt="">
    <img class="fig f3" src="assets/figures/esc.webp" width="615" height="439" alt="">
    <img class="fig f4" src="assets/figures/motor.webp" width="585" height="680" alt="">
    <p class="hero-l">Drum spinner<br>Built in Amman</p>
    <p class="hero-r">Second place<br>RoboFight 2026</p>
    <a class="hero-cue" href="#who"><span class="mouse">Point at a face to meet us</span><span class="touch">Tap a face to meet us</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></a>
    <div class="spark" aria-hidden="true"></div>
  </div>
</section>

<!-- ═══ WHO: one statement that lights up word by word ═══ -->
<section id="who" data-glow="50 96 1 .5" data-bot='{{"x":0.62,"y":-0.05,"s":0.8,"rx":0.2,"ry":0.9,"auto":0.1,"o":0.0}}'>
  <p class="say">We are six people from <u>Al Hussein Technical University</u> with one very <em>loud</em> robot. We designed it. We fabricated it. We programmed it. We controlled it. <u>We drove it.</u></p>
  <div class="backed"><p>Supported by</p><ul class="logos">{logos}</ul><a href="#sponsors">Become a sponsor</a></div>
</section>

<!-- ═══ FILM: photos shown whole, never cropped ═══ -->
<section id="film" data-glow="50 105 .9 .35" style="--n:{len(SHOTS)}" aria-label="Team and robot photos">
  <i class="wp" style="top:0" data-bot='{{"x":0.5,"s":0.6,"o":0}}'></i><i class="wp" style="top:100%" data-bot='{{"x":0.5,"s":0.6,"o":0}}'></i>
  <div class="film-pin"><div class="amb" aria-hidden="true"><i></i><i></i></div>{shots}
    <div class="ticks" aria-hidden="true">{'<i><b></b></i>' * len(SHOTS)}</div>
  </div>
</section>

<!-- ═══ CREDITS ═══ swap a figure: replace assets/team/<name>.webp (cut-out photo, transparent background) ═══ -->
<section id="team" data-glow="50 40 .8 .5">
  <i class="wp" style="top:100%" data-bot='{{"x":0.2,"y":-0.6,"s":0.6,"ry":-0.5,"o":0}}'></i>
  {deep("The people", "behind it")}
  {credits}
</section>

<section id="support" data-glow="50 50 .9 .6">
  <i class="wp" style="top:0" data-bot='{{"x":0.2,"y":-0.6,"s":0.6,"ry":-0.5,"o":0}}'></i><i class="wp" style="top:100%" data-bot='{{"x":0.2,"y":-0.6,"s":0.6,"ry":-0.5,"o":0}}'></i>
  {deep("The support", "team")}
  {support}
</section>

<!-- ═══ CHARGE: DeathRoll comes out of the dark, straight at you ═══ -->
<section id="charge" data-glow="50 62 .5 .5" aria-label="DeathRoll drives straight at the screen">
  <i class="wp" style="top:18%" data-bot='{{"x":0,"y":0.16,"s":0.07,"rx":0.05,"ry":0,"o":0,"auto":0,"spin":0.6}}'></i>
  <i class="wp" style="top:34%" data-bot='{{"x":0,"y":0.1,"s":0.16,"rx":0.06,"ry":0.1,"auto":0,"spin":1}}'></i>
  <i class="wp" style="top:52%" data-bot='{{"x":0,"y":0.02,"s":0.62,"rx":0.1,"ry":-0.08,"auto":0,"spin":1}}'></i>
  <i class="wp" style="top:76%" data-bot='{{"x":0,"y":-0.1,"s":4.2,"rx":0.3,"ry":0,"auto":0,"spin":1}}'></i>
  <i class="wp" style="top:88%" data-bot='{{"x":0,"y":-0.3,"s":5,"rx":0.5,"ry":0,"o":0,"auto":0,"spin":1}}'></i>
  <div class="charge-pin">{deep("Stand", "back", cls="charge-t")}<i class="flash" aria-hidden="true"></i></div>
</section>

<!-- ═══ ANATOMY ═══ -->
<section id="anatomy">
  <div class="step intro" data-glow="66 55 1 .8" data-bot='{{"x":0.3,"y":0.05,"s":1.35,"rx":0.55,"ry":-0.7,"rz":-0.12,"auto":0.05,"spin":0.3}}' data-bot-m='{{"x":0,"y":0.1,"s":1}}'>
    {deep("Piece", "by piece")}
  </div>
  <article class="step" data-glow="26 52 1 .95" data-bot='{{"x":-0.5,"s":0.98,"rx":0.3,"ry":0.5,"rz":-0.06,"auto":0,"spin":1}}' data-bot-m='{{"x":0,"y":0.46,"s":0.86}}'>
    <div class="info">
      <h3>Kinetic energy is our core</h3>
      <p>Everything outside the core turns: the drum, the teeth, the end rings. That spinning mass stores the energy, and one hit lets it go.</p>
      <div class="rpm" aria-label="5,000 turns a minute"><b id="rpm" aria-hidden="true">5,000</b><span aria-hidden="true">RPM</span><i aria-hidden="true"><u id="rpmBar"></u></i></div>
      <dl><div><dt>Spinning mass</dt><dd>15&nbsp;kg</dd></div><div><dt>Every second</dt><dd>83 full turns</dd></div></dl>
      <p>Energy grows with the square of speed. Double the speed and the hit is four times stronger.</p>
    </div>
  </article>
  <article class="step" data-glow="24 55 .85 .7" data-bot='{{"x":-0.5,"s":1.04,"rx":0.5,"ry":-0.55,"rz":0.1,"auto":0.05,"spin":0.5}}' data-bot-m='{{"x":0,"y":0.46,"s":0.86}}'>
    <div class="info">
      <h3>The whole body is the weapon</h3>
      <p>The drum spins around the robot, so it can hit from any side, and it still fights upside down.</p>
      <button class="sfx" data-sfx="real:box"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>Hear the real drum</button>
      {clip('box', 'DeathRoll spinning up inside its glass test box', 'Spinning up in the test box', 1280, 720)}
    </div>
  </article>
  <article class="step doors" data-glow="24 60 .7 .5">
    <i class="wp" style="top:20%" data-bot='{{"x":-0.5,"y":0,"s":1,"rx":0.18,"ry":0.12,"cover":0,"auto":0}}' data-bot-m='{{"x":0,"y":0.46,"s":0.86}}'></i>
    <i class="wp" style="top:38%" data-bot='{{"x":-0.5,"y":0,"s":1.02,"rx":0.18,"ry":0.12,"cover":0.39,"auto":0}}' data-bot-m='{{"x":0,"y":0.46,"s":0.88}}'></i>
    <i class="wp" style="top:52%" data-bot='{{"x":-0.5,"y":0,"s":1.02,"rx":0.18,"ry":0.12,"cover":0.39,"auto":0}}' data-bot-m='{{"x":0,"y":0.46,"s":0.88}}'></i>
    <i class="wp" style="top:74%" data-bot='{{"x":-0.5,"y":0,"s":1.02,"rx":0.18,"ry":-0.12,"cover":1,"auto":0}}' data-bot-m='{{"x":0,"y":0.46,"s":0.88}}'></i>
    <div class="info">
      <h3>Open the doors</h3>
      <p>In a fight the drum is a closed cylinder. Between rounds it opens: one door, half a turn, then the second. The core behind them stays still while the drum spins around it.</p>
      {pic('open-panel', 'The open door in the drum, with the wiring inside', 'Through the open door', '')}
    </div>
  </article>
  <article class="step" data-glow="24 55 .8 .8" data-bot='{{"x":-0.5,"y":0,"s":1.1,"rx":0.18,"ry":-0.16,"cover":1,"auto":0}}' data-bot-m='{{"x":0,"y":0.46,"s":0.98}}'>
    <div class="info">
      <h3>Pull it, and it&rsquo;s off</h3>
      <p>DeathRoll has no off button. It has two loop keys, small plugs that close the circuit. Pull one out and that side is dead. Pull both and the robot is off.</p>
      <ul class="keys"><li><b>Weapon key</b><span>Cuts the power to the drum</span></li><li><b>Drive key</b><span>Cuts the power to the wheels</span></li></ul>
      <button class="sfx" data-sfx="zap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>Hear it power down</button>
    </div>
  </article>
  <article class="step" data-glow="26 50 1 .75" data-bot='{{"x":-0.53,"y":-0.04,"s":0.62,"rx":0.3,"ry":-0.42,"rz":0,"cover":1,"exp":1,"auto":0}}' data-bot-m='{{"x":0,"y":0.44,"s":0.58}}'>
    <div class="info">
      <h3>Every piece, on its own</h3>
      <p>Drum, doors, teeth, end rings, support arms, wheels and tyres. Inside: the motors, the gear and the batteries in their holder. Each one comes off by itself, so a damaged piece can be changed between rounds.</p>
      <div class="row-pics">{pic('bearing-hub', 'Machined bearing hub plate')}{pic('tooth-bar', 'Steel bar held in a hand')}{pic('internals-1', 'The core of the robot on the bench')}</div>
    </div>
  </article>
  <article class="step" data-glow="24 45 .8 .7" data-bot='{{"x":-0.5,"y":0,"s":1.25,"rx":0.2,"ry":-0.86,"rz":0,"cover":0,"auto":0,"spin":0.12,"lit":1}}' data-bot-m='{{"x":0,"y":0.46,"s":0.98}}'>
    <div class="info">
      <h3>Metal only where it works</h3>
      <p>We ran topology optimization on each part. Metal stays where the load travels, and the rest is cut away. Those are the pockets you see in the wheels and the hubs.</p>
      <p>Less weight in the frame leaves more of the weight limit for the drum, and that is where the energy is.</p>
      <div class="row-pics">{pic('milling-wheel', 'A wheel with its pockets being milled from solid aluminium', 'Cutting the pockets')}{pic('drum-bare', 'The drum with the pockets of its end ring and wheel showing', 'The finished pockets')}</div>
    </div>
  </article>
</section>

<!-- ═══ ROUTE: levels, left then right ═══ -->
<section id="route" data-glow="78 50 .7 .5">
  <div class="route-head">{deep("Our route", "so far")}<p>Eight levels done, two to go. Keep scrolling and DeathRoll jumps to the next one.</p></div>
  <svg id="path" aria-hidden="true"><path class="p0"/><path class="p1"/></svg>
  <div class="levels">{levels}
    <article class="level lock left" id="lv-next" data-glow="78 50 .9 .8" data-bot='{{"x":0.56,"y":0,"s":0.46,"rx":0.16,"ry":-0.35,"auto":0,"spin":0.2,"hop":0.34,"roll":{9 * 6.2832:.4f}}}' data-bot-m='{{"o":0}}'>
      <div class="lv-card">
        <p class="lv-n"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9"/></svg>Level 9, locked</p>
        <h3>The world championship</h3>
        <p class="lv-t">RoboNexus 2027, Saudi Arabia. One step left to qualify.</p>
        <a class="btn" href="#next">See the next fight</a>
      </div>
      <i class="pad" aria-hidden="true"></i>
    </article>
    <article class="level lock right" id="lv-goal" data-bot='{{"x":-0.56,"y":0,"s":0.46,"rx":0.16,"ry":0.35,"auto":0,"spin":0.2,"hop":0.34,"roll":{10 * 6.2832:.4f}}}' data-bot-m='{{"o":0}}'>
      <div class="lv-card">
        <p class="lv-n"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9"/></svg>Level 10, the big goal</p>
        <h3>BattleBots</h3>
        <p class="lv-t">The world&rsquo;s most famous robot fights, in Las Vegas. We&rsquo;re not there yet. We&rsquo;re building towards it.</p>
      </div>
      <i class="pad" aria-hidden="true"></i>
    </article>
  </div>
</section>

<!-- ═══ WINS ═══ -->
<section id="wins" data-glow="74 70 1 .85">
  <div class="wins-top" data-bot='{{"x":0.5,"y":-0.46,"s":0.86,"rx":0.22,"ry":-0.35,"spin":0.6,"auto":0.3}}' data-bot-m='{{"x":0,"y":-0.42,"s":0.9}}'>
    {deep("2nd", cls="huge")}
    <p class="wins-l">Runner-up at the RoboFight Championship, Jordan. 3 April 2026, Amman.</p>
  </div>
</section>
<section id="proof" data-glow="30 62 .95 .9">
  <i class="wp" style="top:8%" data-bot='{{"x":-0.28,"y":-0.2,"s":0.9,"rx":0.16,"ry":-0.5,"auto":0,"spin":0.2,"cup":0}}' data-bot-m='{{"x":0.16,"y":-0.05,"s":0.72}}'></i>
  <i class="wp" style="top:50%" data-bot='{{"x":-0.25,"y":-0.34,"s":0.82,"rx":0.12,"ry":-0.36,"auto":0,"spin":0.12,"cup":1}}' data-bot-m='{{"x":0.26,"y":0.2,"s":0.6}}'></i>
  <i class="wp" style="top:96%" data-bot='{{"x":-0.4,"y":-0.3,"s":0.9,"rx":0.16,"ry":-0.3,"o":0,"auto":0,"cup":1}}'></i>
  <div class="prizes"><p class="prize"><strong>5,000 JD</strong><span>for DeathRoll</span></p><p class="prize small"><strong>500 JD</strong><span>for its sister robot, Shreddiator</span></p></div>
</section>

<section id="map-sec" data-glow="70 50 .7 .4" data-bot='{{"x":0.6,"s":0.6,"o":0}}'>
  {deep("Amman to", "Dhahran")}
  <div class="road-grid">
    <div class="mapbox">
      <svg id="mena" viewBox="0 0 1026 900" role="img" aria-label="Map of the Middle East. RoboFight 2026 in Amman is marked with an X. The next fight is RoboNexus 2027 in Dhahran, Saudi Arabia."></svg>
      <div class="tip" aria-live="polite"></div>
    </div>
    <ol class="legs">
      <li class="leg done" data-stop="rf26" tabindex="0"><h3>RoboFight 2026</h3><p>Amman, Jordan</p><p class="leg-r">Second place</p></li>
      <li class="leg next" data-stop="rn27" tabindex="0"><h3>RoboNexus 2027</h3><p>KFUPM, Dhahran, Saudi Arabia</p><p class="leg-r">20 to 22 March. Stay tuned.</p></li>
    </ol>
  </div>
</section>

<!-- ═══ NEXT FIGHT ═══ -->
<section id="next" data-glow="50 46 .9 .75" data-bot='{{"x":0,"y":0.22,"s":0.7,"rx":0.3,"ry":-0.4,"auto":0.3,"spin":0.4}}' data-bot-m='{{"y":0.2,"s":0.66}}'>
  {deep("Next", "fight", cls="next-t")}
  <div class="next-b">
    <p class="next-n">RoboNexus World Championship</p>
    <p class="next-d">20 to 22 March 2027</p>
    <p>King Fahd University of Petroleum and Minerals (KFUPM), Dhahran, Saudi Arabia. We are one step away from qualifying.</p>
  </div>
  <p class="next-c"><b id="daysToGo">&hellip;</b><span>days to go</span></p>
</section>

<!-- ═══ MEMORIES ═══ -->
<section id="memories" data-glow="50 100 1 .5" data-bot='{{"x":-0.6,"s":0.5,"o":0,"ry":0.4}}'>
  <div class="mem-pin">{deep("Off the", "camera roll")}<div class="track" tabindex="0" aria-label="Photo strip">{memories}</div></div>
</section>

<!-- ═══ SPONSORS ═══ -->
<section id="sponsors" data-glow="50 40 .95 .6">
  <i class="wp" style="top:0" data-bot='{{"x":0.6,"s":0.5,"o":0,"ry":0.4}}'></i><i class="wp" style="top:100%" data-bot='{{"x":0.6,"s":0.5,"o":0,"ry":0.4}}'></i>
  {deep("Who has", "our back")}
  <ul class="logos">{logos}</ul>
  <div class="join">
    <div><h3>Become a sponsor</h3><p class="drum-line">Put your name on the drum.</p><p>We&rsquo;re students building for a world championship. Parts, machining, travel or funding: any of it gets us closer. Tell us who you are and we&rsquo;ll answer.</p><p class="mail">Email us at<br><a href="mailto:{EMAIL}?subject=Sponsoring%20Team%20DeathRoll">{EMAIL}</a></p></div>
    <form id="sponsorForm" data-to="{EMAIL}" novalidate>
      <p class="f"><label for="sfN">Your name</label><input id="sfN" name="name" autocomplete="name" required aria-describedby="sfNE"><span class="er" id="sfNE" hidden>Write your name</span></p>
      <p class="f"><label for="sfC">Company</label><input id="sfC" name="company" autocomplete="organization" required aria-describedby="sfCE"><span class="er" id="sfCE" hidden>Write the company name</span></p>
      <p class="f"><label for="sfR">Email or phone</label><input id="sfR" name="contact" required aria-describedby="sfRE"><span class="er" id="sfRE" hidden>Write how we can reach you</span></p>
      <p class="f"><label for="sfM">How would you like to help? (optional)</label><textarea id="sfM" name="message" rows="4"></textarea></p>
      <button class="btn">Write the email</button>
      <div id="sfDone" hidden><p id="sfNote" role="status"></p><textarea id="sfText" rows="7" readonly aria-label="Your message"></textarea><a class="btn" id="sfGo" href="mailto:{EMAIL}">Open my email app</a></div>
    </form>
  </div>
</section>

<!-- ═══ FIND US ═══ -->
<section id="find" data-glow="12 30 .7 .45" data-bot='{{"x":0.6,"s":0.5,"o":0,"ry":0.4}}'>
  <div class="find-l">
    {deep("Where the", "noise is")}
    <div class="loc-tabs" role="tablist" aria-label="Places">
      <button role="tab" aria-selected="true" data-q="Al Hussein Technical University, Amman, Jordan" data-name="HTU Hackerspace" data-note="Al Hussein Technical University, Amman. DeathRoll was designed, built and tested here.">Our garage</button>
      <button role="tab" aria-selected="false" data-q="Amman, Jordan" data-name="RoboFight 2026" data-note="Amman, Jordan. We took second place here.">Last fight</button>
      <button role="tab" aria-selected="false" data-q="King Fahd University of Petroleum and Minerals, Dhahran, Saudi Arabia" data-name="RoboNexus 2027" data-note="KFUPM, Dhahran, Saudi Arabia. 20 to 22 March 2027.">Next fight</button>
    </div>
    <h3 id="locName">HTU Hackerspace</h3>
    <p id="locNote">Al Hussein Technical University, Amman. DeathRoll was designed, built and tested here.</p>
    <a class="btn line" id="mapLink" href="https://www.google.com/maps/search/?api=1&amp;query=Al+Hussein+Technical+University+Amman" target="_blank" rel="noopener">Open in Google Maps</a>
  </div>
  <div class="map"><iframe id="map" title="Map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=Al%20Hussein%20Technical%20University%2C%20Amman%2C%20Jordan&z=15&output=embed"></iframe></div>
</section>
</main>

<footer class="foot" data-glow="50 60 1.1 .9" data-bot='{{"x":0,"y":0.42,"s":0.5,"rx":0.3,"ry":-0.4,"auto":0.25,"spin":0.2}}' data-bot-m='{{"y":0.8,"s":0.46}}'>
  <p class="foot-big" aria-hidden="true"><span class="deep rd" data-t="DEATH">DEATH</span><span class="deep" data-t="ROLL">ROLL</span></p>
  <div class="foot-row">
    <div class="foot-ig"><a href="https://instagram.com/hs_deathroll" target="_blank" rel="noopener">{IG}hs_deathroll</a><a href="https://instagram.com/hs_shreddiator" target="_blank" rel="noopener">{IG}hs_shreddiator</a></div>
    <p>HTU Hackerspace, Al Hussein Technical University, Amman</p>
    <a id="toTop" href="#hero">Back to the top</a>
  </div>
  <p class="sig-line"><a href="https://userleen00.github.io" target="_blank" rel="noopener">Website made by Leen Shannak</a></p>
  <div class="footer-name" aria-hidden="true">Leen Shannak</div>
</footer>

<dialog id="lightbox" aria-label="Photo"><figure><img alt=""><figcaption></figcaption></figure><button class="close" aria-label="Close photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></dialog>
<script type="module" src="app.js"></script>
</body>
</html>
'''
(SITE / 'index.html').write_text(PAGE, encoding='utf-8')
print('wrote site/index.html', len(PAGE))
