// 사변적 실천 — 관성 깨기
// 프레임워크 없이, 빌드 없이. 이 파일 하나와 style.css가 전부입니다. 마음껏 뜯어보세요.

document.documentElement.classList.add('js');

const sections = [...document.querySelectorAll('main > section')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── 지금 이 주소 ── */
const here = document.getElementById('here');
if (here && location.protocol.startsWith('http')) {
  here.textContent = (location.host + location.pathname).replace(/\/(index\.html)?$/, '');
}

/* ── 레일(진행 표시) ── */
const rail = document.querySelector('.rail');
const list = rail.querySelector('.rail__list');
const links = sections.map((s) => {
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.href = '#' + s.id;
  a.innerHTML = `<span>${s.dataset.label}</span>`;
  li.append(a);
  list.append(li);
  return a;
});
const progress = Object.assign(document.createElement('div'), { className: 'progress' });
document.body.append(progress);

/* ── 등장 ── */
document.querySelectorAll('.wrap > *').forEach((el, i) => {
  el.classList.add('reveal');
  el.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
});
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

/* ── 스크롤: 현재 섹션, 패럴랙스, 진행 막대 ── */
const decos = [...document.querySelectorAll('.deco')];
let current = 0;
function onScroll() {
  const vh = innerHeight;
  let idx = 0;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top < vh * 0.5) idx = i; });
  if (idx !== current || !links[idx].classList.contains('on')) {
    links.forEach((a, i) => a.classList.toggle('on', i === idx));
    current = idx;
  }
  rail.classList.toggle('hide', idx === 0);
  const fut = document.getElementById('future').getBoundingClientRect();
  rail.classList.toggle('light', fut.top < -vh * 0.25);
  const max = document.documentElement.scrollHeight - vh;
  progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  if (!reduce) {
    decos.forEach((d) => {
      const r = d.parentElement.getBoundingClientRect();
      const p = (r.top + r.height / 2 - vh / 2) / vh; // -1 … 1
      d.style.transform = `translateY(${(p * 80).toFixed(1)}px)`;
    });
  }
}
let ticking = false;
addEventListener('scroll', () => {
  if (!ticking) { requestAnimationFrame(() => { onScroll(); ticking = false; }); ticking = true; }
}, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ── 한 번 밀면 한 섹션: 휠 · 트랙패드 · 터치 · 키보드 모두 같은 동작 ──
   브라우저 기본 스크롤 스냅은 기기마다 판정이 달라서, 입력을 직접 받아 같은 애니메이션으로 옮깁니다.
   - 화면보다 많이 긴 섹션은 그 안에서 한 화면씩 먼저 내려갑니다
   - 트랙패드 관성(손을 뗀 뒤에도 이어지는 휠 이벤트)이 끝날 때까지 다음 입력을 받지 않습니다 */
const DURATION = reduce ? 0 : 700;
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let animating = false;
let quietUntil = 0;              // 이 시각 전의 휠 이벤트는 관성으로 보고 무시

function animateTo(y) {
  const max = document.documentElement.scrollHeight - innerHeight;
  y = Math.max(0, Math.min(max, Math.round(y)));
  const from = scrollY, dist = y - from;
  if (Math.abs(dist) < 2) return;
  if (!DURATION) { scrollTo(0, y); return; }
  animating = true;
  setTimeout(() => { animating = false; }, DURATION + 300);   // rAF가 멈춰도 잠기지 않게
  const t0 = performance.now();
  (function step(now) {
    const t = Math.min(1, (now - t0) / DURATION);
    scrollTo(0, from + dist * ease(t));
    if (t < 1) requestAnimationFrame(step);
    else { animating = false; quietUntil = Math.max(quietUntil, performance.now() + 120); }
  })(t0);
}

function go(dir) {
  // 지금 화면에 가장 가까운 섹션에서 한 칸 이동 (모든 섹션이 한 화면이라 섹션 안 스크롤은 없음)
  const y = scrollY;
  let i = 0, best = Infinity;
  sections.forEach((s, k) => { const d = Math.abs(s.offsetTop - y); if (d < best) { best = d; i = k; } });
  const j = Math.max(0, Math.min(sections.length - 1, i + dir));
  animateTo(sections[j].offsetTop);
}

/* ── 한 화면에 맞추기: 내용이 화면보다 크면 그 섹션 내용만 비율대로 줄임 ── */
function fit() {
  sections.forEach((s) => {
    const w = s.querySelector('.wrap');
    if (!w) return;
    w.style.zoom = '';
    const cs = getComputedStyle(s);
    const room = s.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const need = w.offsetHeight;
    if (need > room) w.style.zoom = Math.max(0.55, room / need).toFixed(3);
  });
}
fit();
addEventListener('load', fit);
document.fonts && document.fonts.ready.then(fit);
let fitTimer;
addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { fit(); go(0); }, 150); });

// 휠 · 트랙패드
let acc = 0;
addEventListener('wheel', (e) => {
  if (e.ctrlKey) return;                      // 핀치 줌은 그대로
  e.preventDefault();
  const now = performance.now();
  if (animating || now < quietUntil) { quietUntil = now + 160; acc = 0; return; }
  const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
  acc += d;
  if (Math.abs(acc) >= 24) { go(Math.sign(acc)); acc = 0; quietUntil = now + 160; }
}, { passive: false });

// 터치 (폰·태블릿)
let touchY = null, touchT = 0;
addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) { touchY = null; return; }
  touchY = e.touches[0].clientY; touchT = performance.now();
}, { passive: true });
addEventListener('touchmove', (e) => {
  if (touchY !== null && e.touches.length === 1) e.preventDefault();   // 두 손가락 줌은 그대로
}, { passive: false });
addEventListener('touchend', (e) => {
  if (touchY === null) return;
  const dy = touchY - e.changedTouches[0].clientY;
  touchY = null;
  if (animating || Math.abs(dy) < 30) return;
  go(Math.sign(dy));
}, { passive: true });

// 발표용 키보드: ↓ / Space / PageDown / → 다음, ↑ / Shift+Space / PageUp / ← 이전
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea/i.test(e.target.tagName)) return;
  const next = ['ArrowDown', 'PageDown', 'ArrowRight'].includes(e.key) || (e.key === ' ' && !e.shiftKey);
  const prev = ['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key) || (e.key === ' ' && e.shiftKey);
  if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); return animateTo(e.key === 'Home' ? 0 : document.documentElement.scrollHeight); }
  if (!next && !prev) return;
  e.preventDefault();
  if (!animating) go(next ? 1 : -1);
});

// 레일 링크 등 페이지 안 링크도 같은 애니메이션으로
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const t = document.querySelector(a.getAttribute('href'));
  if (!t) return;
  e.preventDefault();
  animateTo(t.offsetTop);
});
addEventListener('keydown', (e) => {
  if (e.key === 'f' && !e.metaKey && !e.ctrlKey) {
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  }
});

/* ── 지금: 카파시의 English가 한국어, 日本語로 (참가자 중 한 분이 일본에서 오셨습니다) ── */
(function langs() {
  const box = document.querySelector('.lang');
  if (!box) return;
  const items = [...box.children];
  let cur = items.findIndex((s) => s.classList.contains('on'));
  const size = () => { box.style.width = items[cur].offsetWidth + 'px'; };
  const show = (k) => {
    if (k === cur) return;
    items[cur].classList.remove('on'); items[cur].classList.add('out');
    const prev = items[cur];
    setTimeout(() => prev.classList.remove('out'), 600);
    cur = k;
    items[cur].classList.remove('out'); items[cur].classList.add('on');
    size();
  };
  size();
  document.fonts && document.fonts.ready.then(size);
  addEventListener('resize', size);
  if (reduce) return;
  let timer = null;
  new IntersectionObserver((es) => {
    if (es[0].isIntersecting && !timer) {
      show(0);                                   // 원래 문장(English)에서 시작
      timer = setInterval(() => show((cur + 1) % items.length), 1800);
    } else if (!es[0].isIntersecting && timer) {
      clearInterval(timer); timer = null;
    }
  }, { threshold: 0.5 }).observe(box.closest('section'));
})();

/* ── 미래의 원뿔: 코드로 그리는 다이어그램 ──
   네 원뿔 모두 포스터와 같은 문법: Now 원을 감싸며 뻗어 반투명한 원으로 끝납니다.
   원본 SVG(에셋1)의 비율 — Now 원 r 40.75, 미래의 원 r 423.34, 중심 사이 1058.9.
   ‘바람직한’은 캐러셀 원뿔(P4) 이미지 그대로, 이미지 안 Now 중심(12.3%, 12.6%)·거리(폭의 69.3%)는 실측값. */
(function drawFutures() {
  const svg = document.getElementById('futures');
  if (!svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent = svg) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent.append(n);
    return n;
  };

  const D = 420;                                  // Now에서 미래까지의 거리 (모두 같음)
  const now = { x: 70, y: 330, r: D * 40.75 / 1058.9 };
  const C = { x: now.x + D, y: now.y };           // 세 원뿔이 끝나는 곳
  const prefAngle = 9;                            // 바람직한 미래는 살짝 비켜서
  const rad = prefAngle * Math.PI / 180;
  const P = { x: now.x + D * Math.cos(rad), y: now.y + D * Math.sin(rad), r: D * 423.34 / 1058.9 };

  const outer = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    const base = Math.atan2(dy, dx), beta = Math.acos((a.r - b.r) / d);
    return [base + beta, base - beta].map((t) => ({
      a: { x: a.x + a.r * Math.cos(t), y: a.y + a.r * Math.sin(t) },
      b: { x: b.x + b.r * Math.cos(t), y: b.y + b.r * Math.sin(t) },
    }));
  };
  const conePath = (a, b) => {
    const [t1, t2] = outer(a, b);
    return `M${t1.a.x},${t1.a.y} L${t1.b.x},${t1.b.y} A${b.r},${b.r} 0 1,0 ${t2.b.x},${t2.b.y} L${t2.a.x},${t2.a.y} A${a.r},${a.r} 0 0,0 ${t1.a.x},${t1.a.y} Z`;
  };

  const defs = el('defs', {});
  defs.innerHTML = `
    <linearGradient id="fc-body" gradientUnits="userSpaceOnUse" x1="${now.x}" y1="0" x2="${C.x}" y2="0">
      <stop offset="0" stop-color="#5bb9f5" stop-opacity=".55"/>
      <stop offset=".55" stop-color="#9ad5fa" stop-opacity=".22"/>
      <stop offset="1" stop-color="#d9effd" stop-opacity=".08"/>
    </linearGradient>
    <radialGradient id="fc-bubble" cx=".4" cy=".38" r=".65">
      <stop offset="0" stop-color="#fff" stop-opacity=".75"/>
      <stop offset=".7" stop-color="#eaf6fe" stop-opacity=".45"/>
      <stop offset="1" stop-color="#cbe8fc" stop-opacity=".7"/>
    </radialGradient>
    <filter id="fc-soft" x="-10%" y="-10%" width="120%" height="120%">
      <feGaussianBlur stdDeviation="1.4"/>
    </filter>
    <filter id="fc-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  .9 0 0 0 -.35" result="w"/>
      <feComposite in="w" in2="SourceGraphic" operator="in" result="g"/>
      <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g"/></feMerge>
    </filter>`;

  const art = el('g', { filter: 'url(#fc-grain)' });
  const ja = document.documentElement.lang === 'ja';   // 日本語版(ja.html)
  const rings = [
    { r: 285, ko: ja ? '可能な' : '가능한', en: 'Possible', op: .55 },
    { r: 205, ko: ja ? 'もっともらしい' : '그럴듯한', en: 'Plausible', op: .75 },
    { r: 125, ko: ja ? '起こりそうな' : '그렇게 될 것 같은', en: 'Probable', op: 1 },
  ];
  rings.forEach((g, i) => {
    const c = { ...C, r: g.r };
    const grp = el('g', { opacity: g.op }, el('g', { class: 'fc', style: `--d:${i * 0.25}s` }, art));
    el('path', { d: conePath(now, c), fill: 'url(#fc-body)', filter: 'url(#fc-soft)' }, grp);
    el('circle', { cx: c.x, cy: c.y, r: c.r, fill: 'url(#fc-bubble)' }, grp);
    el('circle', { cx: c.x, cy: c.y, r: c.r - 1, fill: 'none', stroke: '#fff', 'stroke-width': 2.5, opacity: .9 }, grp);
    el('circle', { cx: c.x, cy: c.y, r: c.r + .5, fill: 'none', stroke: '#089cef', 'stroke-opacity': .16 }, grp);
  });

  // 바람직한: 포스터의 원뿔 이미지
  const W = D / 0.693, H = W * 2000 / 1962;
  const pref = el('g', { class: 'fc fc--pref', style: '--d:.9s' });
  el('image', {
    href: 'assets/cone-blue-dots.webp', width: W, height: H,
    transform: `translate(${now.x} ${now.y}) rotate(${prefAngle - 45}) translate(${-W * 0.123} ${-H * 0.1262})`,
  }, pref);
  el('text', { x: P.x, y: P.y + 4, 'text-anchor': 'middle', class: 'lab lab-pref' }, pref).textContent = ja ? '望ましい' : '바람직한';
  el('text', { x: P.x, y: P.y + 24, 'text-anchor': 'middle', class: 'lab-en lab-pref-en' }, pref).textContent = 'Preferable';

  // 라벨: 각 원의 오른쪽 위 가장자리
  rings.forEach((g, i) => {
    const a = -Math.PI * 0.2;
    const x = C.x + g.r * Math.cos(a) + 14, y = C.y + g.r * Math.sin(a);
    const t = el('g', { class: 'fc', style: `--d:${0.3 + i * 0.25}s` });
    el('line', { x1: x - 12, y1: y + 2, x2: x - 2, y2: y - 6, stroke: '#9fb7c7' }, t);
    el('text', { x, y: y - 12, class: 'lab' }, t).textContent = g.ko;
    el('text', { x, y: y + 6, class: 'lab-en' }, t).textContent = g.en;
  });

  // Now
  el('circle', { cx: now.x, cy: now.y, r: now.r, fill: '#fff', stroke: '#111', 'stroke-opacity': .55 });
  el('text', { x: now.x, y: now.y - now.r - 12, 'text-anchor': 'middle', class: 'lab-en' }).textContent = 'Now';
  el('text', { x: C.x, y: 652, 'text-anchor': 'middle', class: 'lab-en' }).textContent = 'Time →';

  new IntersectionObserver((es, o) => {
    if (es[0].isIntersecting) { svg.classList.add('on'); o.disconnect(); }
  }, { threshold: 0.3 }).observe(svg);
})();
