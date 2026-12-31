const $ = s => document.querySelector(s);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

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
let last = null, speed = 0, back;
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
  clearTimeout(back);
  dial.setPointerCapture(e.pointerId);
  dial.classList.add("drag");
};
dial.onpointermove = e => {
  if (last === null) return;
  const p = polar(e);
  extra += gap(p.deg, last) * speed;
  last = p.deg;
  clock();
};
dial.onpointerup = dial.onpointercancel = () => { last = null; dial.classList.remove("drag"); goBack(); };
dial.onkeydown = e => {
  const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
  if (!by) return;
  e.preventDefault();
  extra += by;
  clock();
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
  i.src = p.src;
  if (!video) i.alt = p.ten;
  else {
    i.playsInline = true;
    i.preload = "metadata";
    if (big) i.controls = i.autoplay = true; else i.muted = true;
  }
  return i;
}
function show(grid, list) {
  grid.className = "grid" + (list.length === 1 ? " one" : list.length < 6 ? " few" : "");
  grid.replaceChildren(...list.map((p, n) => {
    const b = el("button", "card");
    const media = picture(p);
    if (media.muted) b.classList.add("video");
    b.append(media, el("span", "", p.ten));
    b.onclick = () => openBox(list, n);
    return b;
  }));
}
/* a row of buttons where one is selected; opens the first one */
function choose(row, items, pick) {
  row.replaceChildren(...items.map(it => {
    const b = el("button", "", it.name);
    b.onclick = () => {
      for (const o of row.children) o.setAttribute("aria-pressed", o === b);
      pick(it);
    };
    return b;
  }));
  row.firstChild.onclick();
}
const chapters = [...new Set(NGUOI_YEU.map(p => p.ngay))].map(name => ({ name, list: NGUOI_YEU.filter(p => p.ngay === name) }));
choose($("#us .tabs"), chapters, c => show($("#us .grid"), c.list));
show($("#family .grid"), GIA_DINH);
function friends(box, s) {
  $(box + " .lead").textContent = s.loi;
  choose($(box + " .tabs"), s.muc.map(m => ({ name: m.ten, list: m.anh })), m => {
    show($(box + " .grid"), m.list);
  });
}
/* the first group is the besties, the rest are the RMIT sems */
friends("#besties", BAN_BE[0]);
choose($("#rmit .sets"), BAN_BE.slice(1).map(s => ({ name: s.sem, s })), ({ s }) => friends("#rmit", s));
$("#love").onclick = () => {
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
$("#prev").onclick = () => openBox(cur, at - 1);
$("#next").onclick = () => openBox(cur, at + 1);
$("#close").onclick = () => $("#box").close();
$("#box").onclose = () => $("#box-pic").replaceChildren();
$("#box").onclick = e => { if (e.target === $("#box")) $("#box").close(); };
$("#box").onkeydown = e => { if (e.key === "ArrowLeft") $("#prev").click(); if (e.key === "ArrowRight") $("#next").click(); };

/* ===== BREAK THE SKY ===== */
let hits = 0;
$("#sky").onclick = () => {
  if (++hits > 3) return;
  $("#sky").style.setProperty("--c", [0, 16, 36, 100][hits] + "%");
  $("#hint").textContent = hits < 3 ? `${3 - hits} more to go` : "";
  if (hits === 3) setTimeout(() => { $("#goodbye").classList.add("broken"); party(4); }, 450);
};

/* ===== WISHES ===== */
DIEU_UOC.forEach((text, n) => {
  const b = el("button");
  b.setAttribute("aria-label", `Wish ${n + 1}`);
  b.innerHTML = '<img src="img/star5.webp" alt="">';
  b.onclick = () => {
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
  const colors = ["#f94ea9", "#e7f069", "#fff0d8", "#70b9f5", "#ffd97a"];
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
  for (let i = 0; i < n; i++) setTimeout(() => burst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.2 + Math.random() * 0.35), 60), i * 380);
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
