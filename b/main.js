import { PROJECTS } from '../shared/projects.js';
import '../shared/gallery.js';
import { makeLand, ZONES } from './land.js';

// What hangs on the walk for each project: [file, height in % of screen, extra class]
const HANG = {
  playground: [['playground-climb', 50], ['playground-night', 34, 'low'], ['playground-sleep', 46, 'high']],
  woolographic: [['cut-woolo-sun', 58, 'cut'], ['cut-woolo-coast', 50, 'cut high'], ['cut-woolo-night', 58, 'cut']],
  meteoros: [['meteoros-sun', 56], ['cut-meteor', 30, 'cut high'], ['meteoros-wall', 38, 'low']],
  yakumama: [['cut-yakumama', 62, 'cut'], ['yakumama-cloud', 58], ['yakumama-rug', 34, 'low']],
  light: [['light', 58], ['sun-cloud', 44, 'high']],
};
document.querySelector('#portfolio').outerHTML = Object.entries(PROJECTS).map(([k, p], i) => {
  const alt = Object.fromEntries(p.images);
  const works = HANG[k].map(([f, h, c = '']) => `<button type="button" class="work ${c}" data-project="${k}" style="--h:${h}vh"><img src="../img/${f}.webp" alt="${alt[f] || p.title + ', a felted wool piece'}"></button>`);
  return `${i ? '' : '<span id="portfolio"></span>'}<section class="project" id="${k}">${works[0]}<div class="copy"><h2>${p.title}</h2><p>${p.text}</p><button type="button" class="more" data-project="${k}">See ${p.title} pictures</button></div>${works.slice(1).join('')}</section>`;
}).join('');

const $ = s => document.querySelector(s), walk = $('#walk'), track = $('#track'), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let max = 0, cur = 0;
const measure = () => { max = track.scrollWidth - innerWidth; walk.style.height = max + innerHeight + 'px'; };
new ResizeObserver(measure).observe(track); addEventListener('resize', measure); measure();

// Links and keyboard focus have to walk sideways too.
const goTo = (x, smooth = true) => scrollTo({ top: Math.max(0, Math.min(max, x)), behavior: smooth && !calm ? 'smooth' : 'auto' });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); goTo($(a.hash).offsetLeft); history.replaceState(null, '', a.hash); });
track.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; const r = e.target.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth) goTo(cur + r.left + r.width / 2 - innerWidth / 2, false); });
if (location.hash && $(location.hash)) addEventListener('load', () => goTo($(location.hash).offsetLeft, false));

// ---- the landscape: one endless Woolographic piece
const land = makeLand($('#land'));
if (!land) document.body.style.background = 'linear-gradient(#8fdcec,#ffe3d2 60%,#f0476a)';
const draw = (x, t) => land?.(x / innerWidth, t, ZONES.map(z => document.getElementById(z[0]).offsetLeft / innerWidth));

const links = [...document.querySelectorAll('nav a')];
let last = performance.now(), time = 0, drawn = -1, tick = 0;
cur = scrollY;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, .05); last = now; if (document.hidden) return;
  cur += calm ? scrollY - cur : (scrollY - cur) * (1 - Math.exp(-dt * 9)); if (Math.abs(scrollY - cur) < .3) cur = scrollY;
  track.style.transform = `translate3d(${-cur}px,0,0)`;
  if (!calm) time += dt;
  // Full speed while walking, a slow drift when standing still.
  if (cur !== drawn || (!calm && ++tick % 3 === 0)) { draw(cur, time); drawn = cur; }
  root.classList.toggle('inside', cur > innerWidth * .6);
  const at = cur + innerWidth * .5, on = [$('#bio'), $('#portfolio'), $('#contact')].reduce((k, e, i) => e.offsetLeft <= at ? i : k, -1);
  links.forEach((l, i) => i === on ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
}
requestAnimationFrame(frame);
