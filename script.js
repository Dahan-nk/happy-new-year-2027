const $ = s => document.querySelector(s);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/* ===== SOUNDS (made by the browser, no files) ===== */
let ac = null, sound = true;
try { sound = localStorage.getItem("sound") !== "off"; } catch (e) {}
/* the browser only allows sound after a first click, tap or key */
function wake() {
  if (!sound) return;
  const A = window.AudioContext || window.webkitAudioContext;
  if (!ac && A) ac = new A();
  if (ac && ac.state !== "running") ac.resume().catch(() => {});
}
addEventListener("pointerdown", wake, true);
addEventListener("pointerup", wake, true);
addEventListener("keydown", wake, true);
function out(when, long, loud) {
  const v = ac.createGain();
  v.gain.setValueAtTime(0.0001, when);
  v.gain.exponentialRampToValueAtTime(loud, when + 0.006);
  v.gain.exponentialRampToValueAtTime(0.0001, when + long);
  v.connect(ac.destination);
  return v;
}
/* one note: from and to are pitches in Hz */
function note(from, to, long, loud, wait = 0, type = "sine") {
  if (!sound || !ac) return;
  const o = ac.createOscillator(), t = ac.currentTime + wait;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + long);
  o.connect(out(t, long, loud));
  o.start(t);
  o.stop(t + long);
}
/* a short hiss, for paper and breaking glass */
function hiss(pitch, long, loud, wait = 0) {
  if (!sound || !ac) return;
  const b = ac.createBuffer(1, ac.sampleRate * long, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime + wait;
  s.buffer = b;
  f.type = "bandpass";
  f.frequency.value = pitch;
  s.connect(f);
  f.connect(out(t, long, loud));
  s.start(t);
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
const play = {
  tap: () => note(520, 760, 0.09, 0.12),
  open: () => { note(330, 660, 0.14, 0.14); hiss(2600, 0.12, 0.08); },
  flip: () => hiss(3200, 0.13, 0.16),
  close: () => note(600, 300, 0.13, 0.12),
  tick: () => note(1900, 1300, 0.03, 0.07, 0, "square"),
  hour: () => { note(1047, 1047, 0.7, 0.12); note(2094, 2094, 0.4, 0.04); },
  love: () => [0, 2, 3, 5].forEach((k, i) => note(SCALE[k], SCALE[k], 0.45, 0.13, i * 0.08)),
  crack: n => { hiss(1800 + n * 500, 0.16, 0.4); note(210, 70, 0.18, 0.25, 0, "triangle"); },
  smash: () => { hiss(3400, 0.7, 0.4); for (let i = 0; i < 9; i++) note(1500 + Math.random() * 2200, 1200, 0.3, 0.05, i * 0.05); },
  wish: n => { note(SCALE[n], SCALE[n], 0.8, 0.14); note(SCALE[n + 2], SCALE[n + 2], 0.8, 0.09, 0.09); },
  pop: () => { hiss(900, 0.14, 0.2); note(260, 90, 0.16, 0.14); }
};
function showSound() {
  $("#sound").textContent = sound ? "Sound on" : "Sound off";
  $("#sound").setAttribute("aria-pressed", sound);
}
$("#sound").onclick = () => {
  sound = !sound;
  try { localStorage.setItem("sound", sound ? "on" : "off"); } catch (e) {}
  showSound();
  wake();
  play.tap();
};
showSound();

/* ===== THEME MUSIC ===== */
const theme = $("#theme");
let music = true;
try { music = localStorage.getItem("music") !== "off"; } catch (e) {}
/* the browser blocks music until the first click, so it starts there */
function startMusic(e) {
  if (!music || !theme.paused || document.hidden) return;
  if (e && e.target.closest && e.target.closest("#music")) return; /* the button handles itself */
  if ($("#box video")) return; /* let the video be heard */
  theme.play().catch(() => {});
}
for (const t of ["pointerdown", "click", "keydown"]) addEventListener(t, startMusic, true);
theme.onplay = theme.onpause = () => {
  $("#music").textContent = theme.paused ? "Music off" : "Music on";
  $("#music").setAttribute("aria-pressed", !theme.paused);
};
theme.onpause();
$("#music").onclick = () => {
  music = theme.paused;
  try { localStorage.setItem("music", music ? "on" : "off"); } catch (e) {}
  if (music) startMusic(); else theme.pause();
  play.tap();
};
/* quiet while a video plays in the viewer or the page is hidden */
addEventListener("play", e => { if (e.target.closest("#box")) theme.pause(); }, true);
$("#box").addEventListener("close", () => setTimeout(startMusic));
document.addEventListener("visibilitychange", () => { if (document.hidden) theme.pause(); else startMusic(); });
document.querySelectorAll("nav a").forEach(a => a.addEventListener("click", play.tap));

/* ===== REAL CLOCK + COUNTDOWN ===== */
const NEW_YEAR = new Date(2027, 0, 1);
let waiting = Date.now() < NEW_YEAR;
let extra = 0; /* minutes added by turning the hands */
function clock() {
  const d = new Date(), t = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 + extra;
  /* original drawing: hour hand points to 12, minute hand to 3 */
  $("#hh").style.transform = `rotate(${t / 2}deg)`;
  $("#mh").style.transform = `rotate(${t * 6 - 90}deg)`;
  const m = ((Math.floor(t) % 720) + 720) % 720;
  $("#dial").setAttribute("aria-valuenow", m);
  $("#dial").setAttribute("aria-valuetext", `${Math.floor(m / 60) || 12}:${String(m % 60).padStart(2, "0")}`);
  return t;
}

/* drag a hand to turn it, the other one follows; 3 seconds after letting go it goes back to the real time */
let last = null, speed = 0, back, notch = 0;
/* a tick for every 5 minutes turned, a bell when passing a full hour */
function turned(t) {
  const now = Math.floor(t / 5);
  if (now === notch) return;
  if (Math.floor(now / 12) !== Math.floor(notch / 12)) play.hour(); else play.tick();
  notch = now;
}
const dial = $("#dial");
const gap = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
function polar(e) {
  const r = dial.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
  return { deg: Math.atan2(x, -y) * 180 / Math.PI, far: Math.hypot(x, y) / (r.width / 2) };
}
function goBack() {
  clearTimeout(back);
  back = setTimeout(function step() {
    extra = Math.abs(extra) < 0.3 || calm ? 0 : extra * 0.9;
    clock();
    if (extra) back = setTimeout(step, 16);
  }, 3000);
}
dial.onpointerdown = e => {
  const p = polar(e), t = clock();
  const minute = p.far > 0.62 || Math.abs(gap(p.deg, t * 6)) <= Math.abs(gap(p.deg, t / 2));
  speed = minute ? 1 / 6 : 2; /* minutes for each degree */
  last = p.deg;
  notch = Math.floor(t / 5);
  clearTimeout(back);
  dial.setPointerCapture(e.pointerId);
  dial.classList.add("drag");
};
dial.onpointermove = e => {
  if (last === null) return;
  const p = polar(e);
  extra += gap(p.deg, last) * speed;
  last = p.deg;
  turned(clock());
};
dial.onpointerup = dial.onpointercancel = () => { last = null; dial.classList.remove("drag"); goBack(); };
dial.onkeydown = e => {
  const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
  if (!by) return;
  e.preventDefault();
  notch = Math.floor(clock() / 5);
  extra += by;
  turned(clock());
  goBack();
};

function tick() {
  if (last === null) clock();
  const left = Math.ceil((NEW_YEAR - Date.now()) / 1000), p = n => String(n).padStart(2, "0");
  if (left > 0) $("#count").textContent = `${p(Math.floor(left / 3600))}:${p(Math.floor(left / 60) % 60)}:${p(left % 60)} to go`;
  else {
    $("#count").textContent = "Hello, new year.";
    if (waiting) { waiting = false; party(6); }
  }
}

/* ===== PHOTOS ===== */
/* a photo, or a video when the file is .mp4 (big = inside the viewer) */
function picture(p, big) {
  const video = /\.mp4$|^data:video/.test(p.src), i = el(video ? "video" : "img");
  if (!video) {
    i.alt = p.ten;
    if (!big) i.loading = "lazy"; /* before src, or it loads at once */
  }
  else {
    if (p.poster) i.poster = p.poster;
    i.playsInline = true;
    i.preload = "metadata";
    if (big) i.controls = i.autoplay = true; else i.muted = true;
  }
  i.src = p.src;
  return i;
}
/* photo cards in columns: each photo goes to the shortest column (r = height / width) */
const phone = matchMedia("(max-width: 700px)"), shown = new Map();
function show(grid, list, tag) {
  shown.set(grid, [list, tag]);
  const count = Math.min(list.length, phone.matches ? 2 : list.length <= 6 || list.length === 9 ? 3 : 4);
  const cols = Array.from({ length: count }, (_, k) => ({ box: el("div"), late: k % 2 * 0.2, high: 0 }));
  list.forEach((p, n) => {
    const b = el("button", "card pin"), bar = el("span", "bar"), media = picture(p);
    bar.append(el("span", "num", String(n + 1).padStart(2, "0")), el("span", "", p.ten));
    media.style.aspectRatio = `1 / ${p.r || 1.3}`;
    b.append(bar, media, el("span", "note", media.muted ? "Play video" : tag));
    b.onclick = () => { play.open(); openBox(list, n); };
    const col = cols.reduce((a, c) => c.high < a.high - 0.01 ? c : a);
    col.box.append(b);
    if (!col.high) col.high = col.late;
    col.high += (p.r || 1.3) + 0.4;
  });
  grid.classList.toggle("one", count === 1);
  grid.replaceChildren(...cols.map(c => c.box));
}
phone.addEventListener("change", () => shown.forEach(([list, tag], grid) => show(grid, list, tag)));
/* a row of buttons where one is selected; opens the first one */
function choose(row, items, pick) {
  row.replaceChildren(...items.map(it => {
    const b = el("button", "", it.name);
    b.onclick = e => {
      if (e) play.tap(); /* silent when the page opens the first one */
      for (const o of row.children) o.setAttribute("aria-pressed", o === b);
      pick(it);
    };
    return b;
  }));
  row.firstChild.onclick();
}
const chapters = [...new Set(NGUOI_YEU.map(p => p.ngay))].map(name => ({ name, list: NGUOI_YEU.filter(p => p.ngay === name) }));
choose($("#us .tabs"), chapters, c => show($("#us .grid"), c.list, c.name));
choose($("#me .tabs"), ME.map(m => ({ name: m.ten, list: m.anh })), m => show($("#me .grid"), m.list, m.name));
show($("#flowers .grid"), HOA, "Flowers");
choose($("#family .tabs"), [{ name: "All of us", list: GIA_DINH }, { name: "Tet 2026", list: TET }, { name: "The cats", list: MEO }], g => show($("#family .grid"), g.list, g.name));
function friends(box, s) {
  $(box + " .lead").textContent = s.loi;
  choose($(box + " .tabs"), s.muc.map(m => ({ name: m.ten, list: m.anh })), m => {
    show($(box + " .grid"), m.list, m.name);
  });
}
/* the first group is the besties, the rest are the RMIT sems */
friends("#besties", BAN_BE[0]);
choose($("#rmit .sets"), BAN_BE.slice(1).map(s => ({ name: s.sem, s })), ({ s }) => friends("#rmit", s));
friends("#more", KHAC);
$("#love").onclick = () => {
  play.love();
  const q = $("#love").getBoundingClientRect();
  burst(q.left + 32, q.top + q.height / 2, 60);
};

/* ===== PHOTO VIEWER ===== */
let cur = [], at = 0;
function openBox(list, n) {
  cur = list;
  at = (n + list.length) % list.length;
  $("#box-n").textContent = `${at + 1} / ${list.length}`;
  $("#box-pic").replaceChildren(picture(list[at], true));
  $("#box-t").textContent = list[at].ten;
  $("#box-p").textContent = list[at].note;
  if (!$("#box").open) $("#box").showModal();
}
$("#prev").onclick = () => { play.flip(); openBox(cur, at - 1); };
$("#next").onclick = () => { play.flip(); openBox(cur, at + 1); };
$("#close").onclick = () => $("#box").close();
$("#box").onclose = () => { play.close(); $("#box-pic").replaceChildren(); };
$("#box").onclick = e => { if (e.target === $("#box")) $("#box").close(); };
$("#box").onkeydown = e => { if (e.key === "ArrowLeft") $("#prev").click(); if (e.key === "ArrowRight") $("#next").click(); };

/* ===== BREAK THE SKY ===== */
let hits = 0;
$("#sky").onclick = () => {
  if (++hits > 3) return;
  play.crack(hits);
  $("#sky").style.setProperty("--c", [0, 16, 36, 100][hits] + "%");
  $("#hint").textContent = hits < 3 ? `${3 - hits} more to go` : "";
  if (hits === 3) setTimeout(() => { $("#goodbye").classList.add("broken"); play.smash(); party(4); }, 450);
};

/* ===== WISHES ===== */
DIEU_UOC.forEach((text, n) => {
  const b = el("button");
  b.setAttribute("aria-label", `Wish ${n + 1}`);
  b.innerHTML = '<img src="img/star5.webp" alt="">';
  b.onclick = () => {
    play.wish(n);
    for (const o of $("#stars").children) o.classList.toggle("on", o === b);
    $("#wish").textContent = text;
  };
  $("#stars").append(b);
});

/* ===== STAR CONFETTI (requestAnimationFrame) ===== */
const cv = $("#fx"), g = cv.getContext("2d");
let bits = [], running = false;
function burst(x, y, n) {
  if (calm) return;
  if (!running) { cv.width = innerWidth; cv.height = innerHeight; }
  const colors = ["#e8659f", "#f6b9d3", "#ffffff", "#2e1517", "#ffd97a"];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = 2 + Math.random() * 7;
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, s: 4 + Math.random() * 9, r: a, t: 1, c: colors[i % 5] });
  }
  if (!running) { running = true; requestAnimationFrame(draw); }
}
function draw() {
  g.clearRect(0, 0, cv.width, cv.height);
  bits = bits.filter(b => b.t > 0);
  for (const b of bits) {
    b.x += b.vx; b.y += b.vy; b.vx *= 0.98; b.vy = b.vy * 0.98 + 0.11; b.r += 0.06; b.t -= 0.012;
    g.globalAlpha = Math.max(b.t, 0);
    g.fillStyle = b.c;
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const q = k % 2 ? b.s * 0.32 : b.s, a = b.r + k * Math.PI / 4;
      g.lineTo(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q);
    }
    g.fill();
  }
  if (bits.length) requestAnimationFrame(draw); else running = false;
}
function party(n) {
  for (let i = 0; i < n; i++) setTimeout(() => {
    play.pop();
    burst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.2 + Math.random() * 0.35), 60);
  }, i * 380);
}

/* ===== MENU: highlight current section ===== */
const spy = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) document.querySelectorAll("nav a").forEach(a => {
    const on = a.hash === "#" + e.target.id;
    a.classList.toggle("on", on);
    if (on) $("nav").scrollTo({ left: a.offsetLeft - 60, behavior: "smooth" });
  });
}), { rootMargin: "-50% 0px -50% 0px" });
document.querySelectorAll("section").forEach(s => spy.observe(s));

tick();
setInterval(tick, 1000);
