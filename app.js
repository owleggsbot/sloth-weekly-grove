// Sloth Weekly Grove — fully static, offline-first.
// No external APIs, no keys.

const $ = (id) => document.getElementById(id);

const els = {
  weekOf: $("weekOf"),
  title: $("title"),
  theme: $("theme"),
  density: $("density"),
  top3: $("top3"),
  appointments: $("appointments"),
  meals: $("meals"),
  habits: $("habits"),
  notes: $("notes"),
  canvas: $("planner"),
  canvasWrap: $("canvasWrap"),
  toast: $("toast"),
  btnPng: $("btnPng"),
  btnPrint: $("btnPrint"),
  btnShare: $("btnShare"),
  btnSave: $("btnSave"),
  btnReset: $("btnReset"),
  btnFit: $("btnFit"),
  btnZoom1: $("btnZoom1"),
  btnZoom2: $("btnZoom2"),
  slothTip: $("slothTip"),
  btnInstall: $("btnInstall"),

  // stickers
  btnStickerMode: $("btnStickerMode"),
  btnStickerUndo: $("btnStickerUndo"),
  btnStickerClear: $("btnStickerClear"),
};

const STORAGE_KEY = "sloth-weekly-grove:v1";

const STICKER_LIMIT = 60;
const STICKER_TYPES = ["leaf","star","banana","sloth"]; // keep stable for share links

const stickerState = {
  mode: false,
  selected: "leaf",
  stickers: [],
};

const THEMES = {
  canopy: { ink: "#1b2a1f", accent: "#2e7d4d", accent2: "#d28b2a", paper: "#f6f7f2", leaf: "#2e7d4d" },
  moss: { ink: "#14221b", accent: "#4c8a73", accent2: "#6d88c8", paper: "#f4f6f2", leaf: "#4c8a73" },
  sunset: { ink: "#221b1b", accent: "#a84b35", accent2: "#2c6e91", paper: "#f7f1ec", leaf: "#a84b35" },
  midnight: { ink: "#0d1322", accent: "#5d7cff", accent2: "#18b48d", paper: "#eef2ff", leaf: "#5d7cff" },
};

const SLOTH_TIPS = [
  "Pick one tiny thing you can do in 5 minutes. That’s a whole victory.",
  "Your week doesn’t need to be perfect. It needs to be kind.",
  "If you’re stuck: drink water, stretch once, then decide.",
  "Slow is a speed. Choose it on purpose.",
  "Make space for rest like it’s an appointment.",
];

function toast(msg){
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => els.toast.classList.remove("show"), 1400);
}

function lines(text){
  return (text || "")
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);
}

function fmtDate(iso){
  if(!iso) return "";
  const d = new Date(iso + "T00:00:00Z");
  if(Number.isNaN(d.getTime())) return "";
  const fmt = new Intl.DateTimeFormat(undefined, { year:"numeric", month:"short", day:"2-digit" });
  return fmt.format(d);
}

function clamp(n, a, b){
  if(Number.isNaN(n)) return a;
  return Math.min(b, Math.max(a, n));
}
function clamp01(n){
  return clamp(n, 0, 1);
}

function getState(){
  return {
    weekOf: els.weekOf.value || "",
    title: els.title.value || "",
    theme: els.theme.value || "canopy",
    density: els.density.value || "roomy",
    top3: els.top3.value || "",
    appointments: els.appointments.value || "",
    meals: els.meals.value || "",
    habits: els.habits.value || "",
    notes: els.notes.value || "",

    // stickers are part of the shareable state
    stickers: Array.isArray(stickerState.stickers) ? stickerState.stickers : [],
  };
}

function setState(s){
  const safe = {
    weekOf: s.weekOf || "",
    title: s.title || "",
    theme: THEMES[s.theme] ? s.theme : "canopy",
    density: (s.density === "compact") ? "compact" : "roomy",
    top3: s.top3 || "",
    appointments: s.appointments || "",
    meals: s.meals || "",
    habits: s.habits || "",
    notes: s.notes || "",

    stickers: Array.isArray(s.stickers) ? s.stickers : [],
  };
  els.weekOf.value = safe.weekOf;
  els.title.value = safe.title;
  els.theme.value = safe.theme;
  els.density.value = safe.density;
  els.top3.value = safe.top3;
  els.appointments.value = safe.appointments;
  els.meals.value = safe.meals;
  els.habits.value = safe.habits;
  els.notes.value = safe.notes;

  // stickers
  stickerState.stickers = safe.stickers
    .filter(st => STICKER_TYPES.includes(st?.t))
    .slice(0, STICKER_LIMIT)
    .map(st => ({
      t: st.t,
      x: clamp01(Number(st.x)),
      y: clamp01(Number(st.y)),
      s: clamp(Number(st.s), 0.35, 2.2),
      r: clamp(Number(st.r), -Math.PI, Math.PI),
    }));
}

function encodeState(s){
  // simple, readable, no external libs. Keep URLs reasonable.
  const json = JSON.stringify(s);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
function decodeState(token){
  const padded = token.replace(/-/g,"+").replace(/_/g,"/") + "===".slice((token.length + 3) % 4);
  const json = decodeURIComponent(escape(atob(padded)));
  return JSON.parse(json);
}

function saveLocal(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(getState()));
}

function loadLocal(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(!raw) return null;
  try{ return JSON.parse(raw); }catch{ return null; }
}

function box(ctx, x, y, w, h, title, theme){
  const r = 18;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // title band
  ctx.fillStyle = theme.accent;
  roundRect(ctx, x+14, y+14, Math.min(240, w-28), 34, 12);
  ctx.globalAlpha = 0.12;
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.ink;
  ctx.font = "800 14px ui-sans-serif, system-ui";
  ctx.fillText(title.toUpperCase(), x+22, y+37);

  // subtle corner leaf
  ctx.save();
  ctx.translate(x + w - 32, y + 32);
  ctx.rotate(-0.6);
  ctx.fillStyle = theme.leaf;
  ctx.globalAlpha = 0.12;
  ctx.beginPath();
  ctx.ellipse(0,0,16,8,0,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}

function writeList(ctx, x, y, w, h, items, {bullet, theme, density}){
  const padX = 24;
  const top = y + 62;
  const lineH = (density === "compact") ? 20 : 24;
  const maxLines = Math.floor((h - 80) / lineH);
  const slice = items.slice(0, maxLines);
  ctx.font = "500 15px ui-sans-serif, system-ui";
  ctx.fillStyle = "rgba(0,0,0,0.78)";

  for(let i=0;i<slice.length;i++){
    const yy = top + i*lineH;
    if(bullet === "leaf") drawLeafBullet(ctx, x+padX, yy-5, theme);
    else drawDotBullet(ctx, x+padX, yy-5);
    wrapText(ctx, slice[i], x+padX+18, yy, w - padX*2 - 18, lineH, 1);
  }
}

function writeParagraph(ctx, x, y, w, h, text, theme, density){
  const padX = 24;
  const top = y + 62;
  const lineH = (density === "compact") ? 20 : 24;
  const maxLines = Math.floor((h - 80) / lineH);
  ctx.font = "500 15px ui-sans-serif, system-ui";
  ctx.fillStyle = "rgba(0,0,0,0.78)";
  wrapText(ctx, (text||"").trim(), x+padX, top, w - padX*2, lineH, maxLines);
}

function writeCheckboxList(ctx, x, y, w, h, items, theme, density){
  const padX = 24;
  const top = y + 62;
  const lineH = (density === "compact") ? 22 : 26;
  const maxLines = Math.floor((h - 80) / lineH);
  const slice = items.slice(0, maxLines);

  ctx.font = "600 15px ui-sans-serif, system-ui";
  ctx.fillStyle = "rgba(0,0,0,0.78)";

  for(let i=0;i<slice.length;i++){
    const yy = top + i*lineH;
    // checkbox
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 2;
    roundRect(ctx, x+padX, yy-14, 16, 16, 4);
    ctx.stroke();
    // text
    wrapText(ctx, slice[i], x+padX+24, yy-1, w - padX*2 - 24, lineH, 1);
  }

  // sloth doodle near bottom right
  ctx.save();
  ctx.globalAlpha = 0.11;
  drawTinySloth(ctx, x+w-112, y+h-96, 88, theme);
  ctx.restore();
}

function drawDotBullet(ctx, x, y){
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI*2);
  ctx.fill();
}

function drawLeafBullet(ctx, x, y, theme){
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = theme.leaf;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.ellipse(0,0,6,3.6,0,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r){
  const rr = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+rr, y);
  ctx.arcTo(x+w, y, x+w, y+h, rr);
  ctx.arcTo(x+w, y+h, x, y+h, rr);
  ctx.arcTo(x, y+h, x, y, rr);
  ctx.arcTo(x, y, x+w, y, rr);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines=999){
  if(!text) return;
  const words = String(text).split(/\s+/);
  let line = "";
  let lines = 0;
  for(let n=0;n<words.length;n++){
    const test = line ? (line + " " + words[n]) : words[n];
    if(ctx.measureText(test).width > maxW && line){
      ctx.fillText(line, x, y + lines*lineH);
      lines++;
      line = words[n];
      if(lines >= maxLines) return;
    } else {
      line = test;
    }
  }
  if(lines < maxLines) ctx.fillText(line, x, y + lines*lineH);
}

function drawSlothStamp(ctx, x, y, w, h, theme){
  // a cute stamp-like banner with a sloth face
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = theme.accent;
  ctx.globalAlpha = 0.14;
  roundRect(ctx, x+10, y+10, w-20, 34, 14);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.ink;
  ctx.font = "800 13px ui-sans-serif, system-ui";
  ctx.fillText("SLOW PLANNING CLUB", x+18, y+32);

  // sloth face
  drawSlothFace(ctx, x+w-78, y+56, 56, theme);

  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.font = "600 12px ui-sans-serif, system-ui";
  ctx.fillText("Breathe. Choose 1 thing.", x+16, y+h-18);
  ctx.restore();
}

function drawSlothFace(ctx, x, y, size, theme){
  ctx.save();
  const r = size/2;
  const cx = x + r;
  const cy = y + r;

  // head
  ctx.fillStyle = "#c9b48a";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI*2);
  ctx.fill();

  // mask patches
  ctx.fillStyle = "rgba(0,0,0,0.14)";
  ctx.beginPath();
  ctx.ellipse(cx-10, cy-2, r*0.38, r*0.46, -0.3, 0, Math.PI*2);
  ctx.ellipse(cx+12, cy-2, r*0.38, r*0.46, 0.3, 0, Math.PI*2);
  ctx.fill();

  // eyes
  ctx.fillStyle = theme.ink;
  ctx.beginPath();
  ctx.arc(cx-10, cy-2, 3.2, 0, Math.PI*2);
  ctx.arc(cx+12, cy-2, 3.2, 0, Math.PI*2);
  ctx.fill();

  // nose
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(cx+1, cy+12, 5, 3.6, 0, 0, Math.PI*2);
  ctx.fill();

  // smile
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx+1, cy+18, 10, 0.1*Math.PI, 0.9*Math.PI);
  ctx.stroke();

  ctx.restore();
}

function drawTinySloth(ctx, x, y, size, theme){
  ctx.save();
  // body
  ctx.fillStyle = "rgba(0,0,0,0.08)";
  roundRect(ctx, x, y, size, size*0.62, 20);
  ctx.fill();
  // head
  ctx.fillStyle = "rgba(0,0,0,0.10)";
  ctx.beginPath();
  ctx.arc(x+size*0.26, y+size*0.25, size*0.16, 0, Math.PI*2);
  ctx.fill();
  // little leaf
  ctx.fillStyle = theme.accent;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(x+size*0.78, y+size*0.18, 16, 7, -0.6, 0, Math.PI*2);
  ctx.fill();
  ctx.restore();
}

function drawStickers(ctx, w, h, theme, stickers){
  if(!Array.isArray(stickers) || stickers.length === 0) return;
  const max = Math.min(STICKER_LIMIT, stickers.length);
  for(let i=0; i<max; i++){
    const st = stickers[i];
    const x = clamp01(Number(st.x)) * w;
    const y = clamp01(Number(st.y)) * h;
    const scale = clamp(Number(st.s), 0.35, 2.2);
    const rot = clamp(Number(st.r), -Math.PI, Math.PI);
    drawSticker(ctx, x, y, st.t, {scale, rot, theme});
  }
}

function drawSticker(ctx, x, y, type, {scale=1, rot=0, theme}){
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // A sticker is roughly a 48px icon in planner coordinates.
  const size = 48;

  // soft shadow to feel "stamped"
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(2, 3, size*0.34, size*0.22, 0, 0, Math.PI*2);
  ctx.fill();
  ctx.globalAlpha = 1;

  if(type === "leaf"){
    const c = theme.leaf || theme.accent;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(0, 0, size*0.34, size*0.22, -0.55, 0, Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-size*0.22, 0);
    ctx.quadraticCurveTo(0, -size*0.10, size*0.22, -size*0.02);
    ctx.stroke();
  }else if(type === "star"){
    ctx.fillStyle = "#f6c549";
    starPath(ctx, 0, 0, size*0.26, size*0.12, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }else if(type === "banana"){
    ctx.fillStyle = "#ffd75a";
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 6, size*0.26, -0.15*Math.PI, 1.05*Math.PI, false);
    ctx.arc(0, 6, size*0.16, 1.05*Math.PI, -0.15*Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(size*0.20, -1, 4, 6);
  }else if(type === "sloth"){
    // tiny sloth head + body blob
    ctx.fillStyle = "rgba(95,72,56,0.95)";
    ctx.beginPath();
    ctx.ellipse(0, 4, size*0.22, size*0.18, 0, 0, Math.PI*2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.beginPath();
    ctx.ellipse(0, -8, size*0.22, size*0.18, 0, 0, Math.PI*2);
    ctx.fill();

    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.arc(-6, -10, 2.4, 0, Math.PI*2);
    ctx.arc(6, -10, 2.4, 0, Math.PI*2);
    ctx.fill();

    ctx.strokeStyle = "rgba(0,0,0,0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -6, 6, 0.1*Math.PI, 0.9*Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function starPath(ctx, x, y, rOuter, rInner, points){
  const step = Math.PI / points;
  ctx.beginPath();
  for(let i=0; i<points*2; i++){
    const r = (i % 2 === 0) ? rOuter : rInner;
    const a = i * step - Math.PI/2;
    const px = x + Math.cos(a)*r;
    const py = y + Math.sin(a)*r;
    if(i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawPlanner(state, {ctx, w, h, scale=1}){
  const theme = THEMES[state.theme] || THEMES.canopy;

  // base
  ctx.save();
  ctx.scale(scale, scale);
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = theme.paper;
  ctx.fillRect(0,0,w,h);

  const pad = 54;
  const headerH = 150;
  const gap = (state.density === "compact") ? 18 : 26;

  // decorative gradient top
  const g = ctx.createLinearGradient(0,0,0,headerH);
  g.addColorStop(0, "rgba(46,125,77,0.10)");
  g.addColorStop(1, "rgba(46,125,77,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0,0,w,headerH);

  // header text
  ctx.fillStyle = theme.ink;
  ctx.font = "700 34px ui-sans-serif, system-ui";
  ctx.fillText(state.title?.trim() || "Weekly Grove Plan", pad, 64);

  const weekLabel = state.weekOf ? `Week of ${fmtDate(state.weekOf)}` : "";
  ctx.font = "500 16px ui-sans-serif, system-ui";
  ctx.fillStyle = "rgba(0,0,0,0.62)";
  if(weekLabel) ctx.fillText(weekLabel, pad, 92);

  // sloth stamp
  const stampX = w - pad - 240;
  const stampY = 28;
  drawSlothStamp(ctx, stampX, stampY, 230, 105, theme);

  // grid layout
  const y0 = headerH;
  const usableH = h - y0 - pad;
  const usableW = w - pad*2;

  const leftW = Math.round(usableW*0.56);
  const rightW = usableW - leftW - gap;

  const boxH1 = Math.round(usableH*0.34);
  const boxH2 = Math.round(usableH*0.36);
  const boxH3 = usableH - boxH1 - boxH2 - gap*2;

  // boxes
  const xL = pad;
  const xR = pad + leftW + gap;
  const y1 = y0;
  const y2 = y0 + boxH1 + gap;
  const y3 = y2 + boxH2 + gap;

  box(ctx, xL, y1, leftW, boxH1, "Top 3", theme);
  box(ctx, xL, y2, leftW, boxH2, "Appointments", theme);
  box(ctx, xL, y3, leftW, boxH3, "Notes", theme);

  const rTopH = Math.round(usableH*0.52);
  const rBotH = usableH - rTopH - gap;

  box(ctx, xR, y1, rightW, rTopH, "Meals", theme);
  box(ctx, xR, y1 + rTopH + gap, rightW, rBotH, "Habit Grove", theme);

  // content
  writeList(ctx, xL, y1, leftW, boxH1, lines(state.top3), {bullet:"leaf", theme, density: state.density});
  writeList(ctx, xL, y2, leftW, boxH2, lines(state.appointments), {bullet:"dot", theme, density: state.density});
  writeParagraph(ctx, xL, y3, leftW, boxH3, state.notes || "", theme, state.density);
  writeList(ctx, xR, y1, rightW, rTopH, lines(state.meals), {bullet:"dot", theme, density: state.density});
  writeCheckboxList(ctx, xR, y1 + rTopH + gap, rightW, rBotH, lines(state.habits), theme, state.density);

  // footer
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.font = "500 12px ui-sans-serif, system-ui";
  ctx.fillText("Sloth Weekly Grove • offline planner • owleggsbot.github.io", pad, h - 22);

  // stickers go on top of everything
  drawStickers(ctx, w, h, theme, state.stickers);

  ctx.restore();
}

function render(){
  const state = getState();
  const ctx = els.canvas.getContext("2d");
  drawPlanner(state, {ctx, w: els.canvas.width, h: els.canvas.height, scale:1});
}

function copyShareLink(){
  const state = getState();
  const token = encodeState(state);
  const url = new URL(location.href);
  url.hash = "s=" + token;
  navigator.clipboard.writeText(url.toString());
  toast("Share link copied");
}

function downloadPng(){
  // render at higher res for print
  const state = getState();
  const scale = 2;
  const w = els.canvas.width * scale;
  const h = els.canvas.height * scale;
  const tmp = document.createElement("canvas");
  tmp.width = w; tmp.height = h;
  const ctx = tmp.getContext("2d");
  drawPlanner(state, {ctx, w: els.canvas.width, h: els.canvas.height, scale});
  tmp.toBlob((blob) => {
    if(!blob) return;
    const a = document.createElement("a");
    const safeDate = state.weekOf ? state.weekOf : "week";
    a.download = `sloth-weekly-grove_${safeDate}.png`;
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    toast("PNG downloaded");
  }, "image/png");
}

function printCanvas(){
  // Best-effort: use browser print of the canvas (CSS hides panels in print).
  toast("Opening print…");
  setTimeout(() => window.print(), 50);
}

function resetAll(){
  setState({
    weekOf: "",
    title: "",
    theme: "canopy",
    density: "roomy",
    top3: "1)\n2)\n3)",
    appointments: "",
    meals: "",
    habits: "Water\nMove a little\nOne tiny tidy",
    notes: "",
    stickers: [],
  });
  saveLocal();
  render();
  toast("Reset");
}

function zoom(n){
  els.canvas.style.width = `${Math.round(1240*n)}px`;
  els.canvas.style.height = `${Math.round(1754*n)}px`;
}

function fit(){
  // Fit to wrap width (minus padding)
  const wrapW = els.canvasWrap.clientWidth - 40;
  const n = Math.min(1.2, Math.max(0.55, wrapW / 1240));
  zoom(n);
}

function setupInstallUI(){
  let deferred = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    els.btnInstall.hidden = false;
  });
  els.btnInstall.addEventListener("click", async (e) => {
    e.preventDefault();
    if(!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    els.btnInstall.hidden = true;
  });
}

function setup(){
  // tip
  els.slothTip.textContent = SLOTH_TIPS[Math.floor(Math.random()*SLOTH_TIPS.length)];

  // load from hash (share) or local
  const hash = location.hash || "";
  const m = hash.match(/(?:^#|&)s=([^&]+)/);
  if(m){
    try{
      const state = decodeState(m[1]);
      setState(state);
      toast("Loaded from share link");
    }catch{
      const local = loadLocal();
      if(local) setState(local);
    }
  }else{
    const local = loadLocal();
    if(local) setState(local);
    else resetAll();
  }

  // events
  const inputs = [els.weekOf, els.title, els.theme, els.density, els.top3, els.appointments, els.meals, els.habits, els.notes];
  inputs.forEach(el => el.addEventListener("input", () => { saveLocal(); render(); }));
  els.btnPng.addEventListener("click", downloadPng);
  els.btnPrint.addEventListener("click", printCanvas);
  els.btnShare.addEventListener("click", copyShareLink);
  els.btnSave.addEventListener("click", () => { saveLocal(); toast("Saved locally"); });
  els.btnReset.addEventListener("click", resetAll);

  els.btnFit.addEventListener("click", () => { fit(); toast("Fit"); });
  els.btnZoom1.addEventListener("click", () => zoom(1));
  els.btnZoom2.addEventListener("click", () => zoom(1.4));

  // stickers
  const stickerBtns = Array.from(document.querySelectorAll(".sticker-pick"));

  function stickerChanged(msg){
    saveLocal();
    render();
    if(msg) toast(msg);
  }

  function updateStickerUI(){
    if(els.btnStickerMode){
      els.btnStickerMode.setAttribute("aria-pressed", stickerState.mode ? "true" : "false");
      els.btnStickerMode.textContent = `Place stickers: ${stickerState.mode ? "On" : "Off"}`;
    }
    stickerBtns.forEach(b => {
      const t = b.getAttribute("data-sticker");
      b.classList.toggle("is-active", t === stickerState.selected);
    });
    if(els.btnStickerUndo) els.btnStickerUndo.disabled = stickerState.stickers.length === 0;
    if(els.btnStickerClear) els.btnStickerClear.disabled = stickerState.stickers.length === 0;
  }

  function selectSticker(t){
    if(!STICKER_TYPES.includes(t)) return;
    stickerState.selected = t;
    updateStickerUI();
  }

  function setStickerMode(on){
    stickerState.mode = !!on;
    updateStickerUI();
    toast(stickerState.mode ? "Sticker mode on: tap to place" : "Sticker mode off");
  }

  function canvasPointToRel(ev){
    const rect = els.canvas.getBoundingClientRect();
    const clientX = (ev.touches && ev.touches[0]) ? ev.touches[0].clientX : ev.clientX;
    const clientY = (ev.touches && ev.touches[0]) ? ev.touches[0].clientY : ev.clientY;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    return {x: clamp01(x), y: clamp01(y)};
  }

  function placeSticker(rel){
    if(stickerState.stickers.length >= STICKER_LIMIT){
      toast(`Sticker limit reached (${STICKER_LIMIT})`);
      return;
    }
    const baseRot = { leaf:-0.55, star:0, banana:0.25, sloth:0 }[stickerState.selected] ?? 0;
    stickerState.stickers.push({
      t: stickerState.selected,
      x: clamp01(rel.x),
      y: clamp01(rel.y),
      s: 1,
      r: baseRot,
    });
    stickerChanged();
  }

  if(els.btnStickerMode){
    els.btnStickerMode.addEventListener("click", () => setStickerMode(!stickerState.mode));
  }
  if(els.btnStickerUndo){
    els.btnStickerUndo.addEventListener("click", () => {
      stickerState.stickers.pop();
      stickerChanged("Undone");
      updateStickerUI();
    });
  }
  if(els.btnStickerClear){
    els.btnStickerClear.addEventListener("click", () => {
      if(!confirm("Clear all stickers?")) return;
      stickerState.stickers = [];
      stickerChanged("Stickers cleared");
      updateStickerUI();
    });
  }
  stickerBtns.forEach(b => b.addEventListener("click", () => selectSticker(b.getAttribute("data-sticker"))));

  // place on click/tap
  els.canvas.addEventListener("pointerdown", (ev) => {
    if(!stickerState.mode) return;
    ev.preventDefault();
    placeSticker(canvasPointToRel(ev));
    updateStickerUI();
  });

  updateStickerUI();

  // initial sizing
  fit();
  render();

  // pwa
  if("serviceWorker" in navigator){
    navigator.serviceWorker.register("./sw.js");
  }
  setupInstallUI();
}

setup();
