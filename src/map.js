// Achievements map: a dot-matrix Middle East with our fights marked on it.
// Outlines are hand-traced and simplified (0.6° dots hide the small errors); they are not survey-accurate.
import {Sound} from './sound.js';

const W = 1026, H = 900, LON0 = 25, LAT1 = 40, KX = 27, KY = 30;
const px = (lon, lat) => [(lon - LON0) * KX, (LAT1 - lat) * KY];

const LAND = [[34.2,31.3],[34.9,32.5],[35.1,33.1],[35.5,33.9],[35.9,34.9],[35.8,35.8],[36.2,36.6],[35,36.8],[34,36.2],[32.5,36.1],[30.6,36.6],[29,36.6],[27.3,37],[26.3,38.3],[26.2,39],[26.4,40],[63,40],[63,25.2],[61.6,25.2],[58.8,25.5],[57.3,25.9],[56.3,27.2],[55,26.7],[54,26.6],[52.5,27.4],[51.5,27.9],[50.8,28.9],[50.3,29.3],[49.5,30],[48.9,30.4],[48,29.9],[48.4,28.5],[48.8,27.6],[49.6,26.8],[50.1,26.2],[50.2,25.6],[50.8,24.75],[50.9,25.6],[51.2,26.1],[51.6,25.3],[51.6,24.6],[52.6,24.2],[54.2,24.3],[55.5,25.4],[56.1,26.1],[56.4,24.9],[57,24],[58.6,23.6],[59.8,22.5],[58.9,21],[57.8,20.2],[57.7,19],[56.8,18.6],[55.3,17.7],[54,17],[52.2,15.6],[49.5,14.6],[48,14],[45.5,13.2],[44,12.7],[43.4,12.7],[42.9,14.8],[42.7,16.4],[41.2,19],[40,20.5],[39.1,21.6],[38.5,23.3],[37.2,25],[36.5,26],[35.2,28],[34.95,29.35],[34.7,29],[34.25,27.75],[33.6,28.3],[32.55,29.95],[32.7,29],[33.5,27.6],[34,26.6],[35.5,24],[36.9,22],[37.3,19.5],[38.5,18],[39.7,15.5],[41.2,14],[42.6,12.6],[43.3,11.9],[44.5,10.4],[47,11.2],[51.2,11.8],[51,10],[25,10],[25,31.6],[29,30.9],[31,31.6],[32.3,31.3]];
const CYPRUS = [[32.3,35.1],[33,35.4],[34.6,35.7],[33.9,34.95],[33,34.6]];
const CASPIAN = [[49,37.5],[50.3,37.1],[51.5,36.8],[53.9,36.9],[54,37.4],[53,39.5],[53.5,40.5],[49.5,40.5],[49.3,39]];
const JORDAN = [[34.96,29.36],[35.15,30],[35.35,30.9],[35.5,31.5],[35.55,32.4],[35.75,32.72],[36.85,32.32],[38.79,33.37],[39.2,32.15],[37,31.5],[38,30.5],[37.67,30.33],[37.5,30],[36.75,29.87],[36.5,29.5],[36.07,29.19]];
const SAUDI = [[34.96,29.36],[36.07,29.19],[36.5,29.5],[36.75,29.87],[37.5,30],[37.67,30.33],[38,30.5],[37,31.5],[39.2,32.15],[40.4,31.9],[42.1,31.1],[44.7,29.2],[46.55,29.1],[47.7,28.5],[48.4,28.55],[48.8,27.6],[49.6,26.8],[50.1,26.2],[50.2,25.6],[50.8,24.75],[51.6,24.25],[52,23],[55,22.6],[55.67,22],[55,20],[52,19],[49,18.6],[47,17],[46.3,17.2],[44,17.4],[43.2,16.7],[42.8,16.4],[41.2,19],[40,20.5],[39.1,21.6],[38.5,23.3],[37.2,25],[36.5,26],[35.2,28],[34.8,28.4]];

function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const path = poly => 'M' + poly.map(([lo, la]) => px(lo, la).map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';

// days from today (local date) to the first of March
function daysToMarch() {
  const t = new Date(), y = t.getMonth() >= 2 ? t.getFullYear() + 1 : t.getFullYear();
  const a = new Date(t.getFullYear(), t.getMonth(), t.getDate()), b = new Date(y, 2, 1);
  return {days: Math.round((b - a) / 864e5), year: y};
}

export function initMap() {
  const svg = document.getElementById('mena'); if (!svg) return;
  const box = svg.parentElement, tip = box.querySelector('.tip');
  const {days, year} = daysToMarch();
  const STOPS = [
    {id: 'rf26', lon: 35.93, lat: 32.05, kind: 'done', label: 'RoboFight 2026', sub: '2nd place',
     title: 'RoboFight 2026', place: 'Applied Science Private University, Amman, Jordan', date: '3 April 2026',
     result: '2nd place · runner-up', extra: '5,000 JD prize for DeathRoll', img: 'assets/photos/runner-up-cheques.jpg'},
    {id: 'zbh', lon: 44.6, lat: 24.6, kind: 'next', label: 'Next stop', sub: 'March ' + year,
     title: 'Zayed bin Hamdan University', place: 'Saudi Arabia', date: 'March ' + year,
     result: 'Stay tuned', extra: days > 0 ? `About ${days} days to go` : 'Coming up', img: null},
  ];

  let dots = '';
  for (let la = LAT1 - 0.3; la > 10; la -= 0.6) for (let lo = LON0 + 0.3; lo < 63; lo += 0.6) {
    const p = [lo, la];
    if (!(inside(p, LAND) || inside(p, CYPRUS)) || inside(p, CASPIAN)) continue;
    const cls = inside(p, JORDAN) ? 'jo' : inside(p, SAUDI) ? 'sa' : '';
    const [x, y] = px(lo, la);
    dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.2"${cls ? ` class="${cls}"` : ''}/>`;
  }
  const [ax, ay] = px(STOPS[0].lon, STOPS[0].lat), [bx, by] = px(STOPS[1].lon, STOPS[1].lat);
  const route = `M${ax} ${ay} Q${(ax + bx) / 2 + 120} ${(ay + by) / 2 - 150} ${bx} ${by}`;
  const lab = (lo, la, t, cls) => { const [x, y] = px(lo, la); return `<text x="${x}" y="${y}" class="${cls}">${t}</text>`; };
  let grid = '';
  for (let lo = 30; lo <= 60; lo += 10) { const [x] = px(lo, 0); grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/><text x="${x + 6}" y="${H - 10}">${lo}°E</text>`; }
  for (let la = 15; la <= 35; la += 10) { const [, y] = px(0, la); grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/><text x="8" y="${y - 6}">${la}°N</text>`; }

  svg.innerHTML = `
    <g class="grid">${grid}</g>
    <g class="dots">${dots}</g>
    <path class="area" data-area="jo" d="${path(JORDAN)}"/><path class="area" data-area="sa" d="${path(SAUDI)}"/>
    ${lab(36.3, 30.2, 'Jordan', 'country')}${lab(41.4, 21.4, 'Saudi Arabia', 'country')}
    ${lab(26.0, 34.4, 'Mediterranean', 'sea')}${lab(36.8, 19.6, 'Red Sea', 'sea')}
    <path id="routeBase" class="route-base" d="${route}"/><path class="route" d="${route}" pathLength="1"/>
    <g class="runner"><rect x="-13" y="-8" width="26" height="16" rx="3"/><path d="M-7 -8v16M-1 -8v16M5 -8v16"/>
      <animateMotion dur="5s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear"><mpath href="#routeBase"/></animateMotion></g>
    <g class="sweep"><rect x="-160" y="0" width="160" height="${H}"/></g>
    ${STOPS.map(s => { const [x, y] = px(s.lon, s.lat); return s.kind === 'done'
      ? `<g class="mk done" data-stop="${s.id}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${s.title}, ${s.result}">
           <circle class="hit" r="34"/><circle class="ring" r="22"/><path class="x" d="M-12 -12L12 12M12 -12L-12 12"/>
           <text class="mk-t" x="-32" y="-6" text-anchor="end">${s.label}</text><text class="mk-s" x="-32" y="16" text-anchor="end">${s.sub}</text></g>`
      : `<g class="mk next" data-stop="${s.id}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${s.title}, ${s.date}">
           <circle class="hit" r="34"/><circle class="pulse" r="14"/><circle class="pulse p2" r="14"/><circle class="ring" r="16"/><circle class="core" r="6"/>
           <text class="mk-t" x="28" y="-6">${s.label}</text><text class="mk-s" x="28" y="16">${s.sub}</text></g>`; }).join('')}
  `;

  const byId = Object.fromEntries(STOPS.map(s => [s.id, s]));
  const legs = [...document.querySelectorAll('.legs [data-stop]')];
  const show = id => {
    const s = byId[id]; if (!s) return;
    const [x, y] = px(s.lon, s.lat);
    tip.innerHTML = `${s.img ? `<img src="${s.img}" alt="">` : '<div class="tip-hz"></div>'}
      <p class="tip-k">${s.kind === 'done' ? 'Fought here' : 'Next fight'}</p><h4></h4><p class="tip-p"></p>
      <ul><li><span>Date</span><b></b></li><li><span>Result</span><b></b></li></ul><p class="tip-x"></p>`;
    tip.querySelector('h4').textContent = s.title; tip.querySelector('.tip-p').textContent = s.place;
    const b = tip.querySelectorAll('b'); b[0].textContent = s.date; b[1].textContent = s.result;
    tip.querySelector('.tip-x').textContent = s.extra;
    tip.className = 'tip on ' + s.kind + (y / H < 0.42 ? ' below' : '');
    tip.style.left = (x / W * 100) + '%'; tip.style.top = (y / H * 100) + '%';
    svg.querySelectorAll('.mk').forEach(m => m.classList.toggle('hot', m.dataset.stop === id));
    legs.forEach(l => l.classList.toggle('hot', l.dataset.stop === id));
    svg.querySelector(`.area[data-area="${s.kind === 'done' ? 'jo' : 'sa'}"]`).classList.add('hot');
    Sound.tick();
  };
  const hide = () => {
    tip.className = 'tip';
    svg.querySelectorAll('.hot').forEach(m => m.classList.remove('hot')); legs.forEach(l => l.classList.remove('hot'));
  };
  svg.querySelectorAll('.mk').forEach(m => {
    m.addEventListener('pointerenter', () => show(m.dataset.stop));
    m.addEventListener('pointerleave', hide);
    m.addEventListener('focus', () => show(m.dataset.stop)); m.addEventListener('blur', hide);
    m.addEventListener('click', () => { show(m.dataset.stop); m.dataset.stop === 'rf26' ? Sound.play('crowd') : Sound.rev(1.2); });
  });
  svg.querySelectorAll('.area').forEach(a => {
    a.addEventListener('pointerenter', () => a.classList.add('hover'));
    a.addEventListener('pointerleave', () => a.classList.remove('hover'));
  });
  legs.forEach(l => {
    l.addEventListener('pointerenter', () => show(l.dataset.stop));
    l.addEventListener('pointerleave', hide);
    l.addEventListener('click', () => show(l.dataset.stop));
  });
  const cd = document.getElementById('daysToGo'); if (cd && days > 0) cd.textContent = days;
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { box.classList.add('drawn'); Sound.whoosh(1, 0.18); o.disconnect(); } }), {threshold: 0.35}).observe(box);
}
