// Sloth Weekly Grove — fully static, offline-first.
// No external APIs, no keys.

const $ = (id) => document.getElementById(id);

const els = {
  weekOf: $("weekOf"),
  title: $("title"),
  theme: $("theme"),
  density: $("density"),
  layoutMode: $("layoutMode"),
  top3: $("top3"),
  appointments: $("appointments"),
  weekdayEntries: $("weekdayEntries"),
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
};

const STORAGE_KEY = "sloth-weekly-grove:v1";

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

function getState(){
  return {
    weekOf: els.weekOf.value || "",
    title: els.title.value || "",
    theme: els.theme.value || "canopy",
    density: els.density.value || "roomy",
    layout: els.layoutMode?.value || "sections",
    top3: els.top3.value || "",
    appointments: els.appointments.value || "",
    weekdayEntries: els.weekdayEntries.value || "",
    meals: els.meals.value || "",
    habits: els.habits.value || "",
    notes: els.notes.value || "",
  };
}

function setState(s){
  const safe = {
    weekOf: s.weekOf || "",
    title: s.title || "",
    theme: THEMES[s.theme] ? s.theme : "canopy",
    density: (s.density === "compact") ? "compact" : "roomy",
    layout: (s.layout === "weekday") ? "weekday" : "sections",
    top3: s.top3 || "",
    appointments: s.appointments || "",
    weekdayEntries: s.weekdayEntries || "",
    meals: s.meals || "",
    habits: s.habits || "",
    notes: s.notes || "",
  };
  els.weekOf.value = safe.weekOf;
  els.title.value = safe.title;
  els.theme.value = safe.theme;
  els.density.value = safe.density;
  els.layoutMode.value = safe.layout;
  els.top3.value = safe.top3;
  els.appointments.value = safe.appointments;
  els.weekdayEntries.value = safe.weekdayEntries;
  els.meals.value = safe.meals;
  els.habits.value = safe.habits;
  els.notes.value = safe.notes;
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

function drawPlanner(state, opts){
  if(state.layout === "weekday") return drawPlannerWeekdayGrid(state, opts);
  return drawPlannerSections(state, opts);
}

function drawPlannerSections(state, {ctx, w, h, scale=1}){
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

  ctx.restore();
}

function parseWeekdayEntries(text){
  const map = { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [], other: [] };
  const dayRe = /^(mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b\s*[:\-–—]?\s*/i;
  for(const raw of lines(text)){
    const m = raw.match(dayRe);
    if(!m){
      map.other.push(raw);
      continue;
    }
    const key = m[1].toLowerCase();
    const norm =
      key.startsWith("mon") ? "mon" :
      key.startsWith("tue") ? "tue" :
      key.startsWith("wed") ? "wed" :
      key.startsWith("thu") ? "thu" :
      key.startsWith("fri") ? "fri" :
      key.startsWith("sat") ? "sat" :
      "sun";
    const rest = raw.replace(dayRe, "").trim();
    if(rest) map[norm].push(rest);
  }
  return map;
}

function drawWeekdayColumn(ctx, {x, y, w, h, label, items, theme, density}){
  const r = 16;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // label band
  ctx.fillStyle = theme.accent;
  roundRect(ctx, x+10, y+10, w-20, 30, 12);
  ctx.globalAlpha = 0.12;
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = theme.ink;
  ctx.font = "800 13px ui-sans-serif, system-ui";
  ctx.fillText(label.toUpperCase(), x+16, y+31);

  const padX = 16;
  const topY = y + 50;
  const lineH = (density === "compact") ? 18 : 22;

  // optional Top 1 micro-slot
  const slotH = (density === "compact") ? 24 : 28;
  ctx.fillStyle = "rgba(0,0,0,0.04)";
  roundRect(ctx, x+10, topY, w-20, slotH, 10);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.48)";
  ctx.font = "800 10px ui-sans-serif, system-ui";
  ctx.fillText("TOP 1", x+padX, topY+16);

  const topItem = items[0] || "";
  ctx.fillStyle = "rgba(0,0,0,0.78)";
  ctx.font = "600 12px ui-sans-serif, system-ui";
  wrapText(ctx, topItem, x+padX+40, topY+16, w - padX*2 - 40, lineH, 1);

  // lined writing area
  const areaY = topY + slotH + 10;
  const areaH = h - (areaY - y) - 16;
  const linesCount = Math.floor(areaH / lineH);
  ctx.strokeStyle = "rgba(0,0,0,0.07)";
  ctx.lineWidth = 1;
  for(let i=1;i<=linesCount;i++){
    const yy = areaY + i*lineH;
    ctx.beginPath();
    ctx.moveTo(x+12, yy);
    ctx.lineTo(x+w-12, yy);
    ctx.stroke();
  }

  // items list (remaining)
  ctx.fillStyle = "rgba(0,0,0,0.78)";
  ctx.font = "500 13px ui-sans-serif, system-ui";
  const remaining = items.slice(1);
  let yy = areaY + lineH - 4;
  const maxLines = linesCount;
  let used = 0;
  for(const item of remaining){
    if(used >= maxLines) break;
    // one wrapped line per item for print readability
    wrapText(ctx, item, x+padX, yy, w - padX*2, lineH, 1);
    yy += lineH;
    used++;
  }
  if(remaining.length > maxLines){
    ctx.fillStyle = "rgba(0,0,0,0.40)";
    ctx.fillText("…", x+w-22, y+h-14);
  }
}

function drawPlannerWeekdayGrid(state, {ctx, w, h, scale=1}){
  const theme = THEMES[state.theme] || THEMES.canopy;

  ctx.save();
  ctx.scale(scale, scale);
  ctx.clearRect(0,0,w,h);
  ctx.fillStyle = theme.paper;
  ctx.fillRect(0,0,w,h);

  const pad = 54;
  const headerH = 150;
  const gap = (state.density === "compact") ? 14 : 20;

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

  // stamp
  const stampX = w - pad - 240;
  const stampY = 28;
  drawSlothStamp(ctx, stampX, stampY, 230, 105, theme);

  const y0 = headerH;
  const usableH = h - y0 - pad;
  const usableW = w - pad*2;

  // bottom utilities
  const bottomH = (state.density === "compact") ? 250 : 290;
  const gridH = usableH - bottomH - gap;

  const colGap = gap;
  const colW = Math.floor((usableW - colGap*6) / 7);
  const gridX = pad;
  const gridY = y0;

  const days = [
    {k:"mon", label:"Mon"},
    {k:"tue", label:"Tue"},
    {k:"wed", label:"Wed"},
    {k:"thu", label:"Thu"},
    {k:"fri", label:"Fri"},
    {k:"sat", label:"Sat"},
    {k:"sun", label:"Sun"},
  ];
  const parsed = parseWeekdayEntries(state.weekdayEntries || "");

  for(let i=0;i<7;i++){
    const x = gridX + i*(colW + colGap);
    const ww = (i===6) ? (pad + usableW - x) : colW; // consume any rounding remainder
    drawWeekdayColumn(ctx, {x, y:gridY, w:ww, h:gridH, label: days[i].label, items: parsed[days[i].k] || [], theme, density: state.density});
  }

  // Notes + Habit boxes at bottom
  const botY = gridY + gridH + gap;
  const notesW = Math.round(usableW*0.68);
  const habitsW = usableW - notesW - gap;

  box(ctx, pad, botY, notesW, bottomH, "Notes", theme);
  box(ctx, pad + notesW + gap, botY, habitsW, bottomH, "Habit Grove", theme);

  const extraNotes = parsed.other.length ? ("\n\n(Weekday entries without a day label)\n" + parsed.other.join("\n")) : "";
  writeParagraph(ctx, pad, botY, notesW, bottomH, (state.notes || "") + extraNotes, theme, state.density);
  writeCheckboxList(ctx, pad + notesW + gap, botY, habitsW, bottomH, lines(state.habits), theme, state.density);

  // footer
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.font = "500 12px ui-sans-serif, system-ui";
  ctx.fillText("Sloth Weekly Grove • offline planner • owleggsbot.github.io", pad, h - 22);

  ctx.restore();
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
    layout: "sections",
    top3: "1)\n2)\n3)",
    appointments: "",
    weekdayEntries: "Mon: \nTue: \nWed: \nThu: \nFri: \nSat: \nSun: ",
    meals: "",
    habits: "Water\nMove a little\nOne tiny tidy",
    notes: "",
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
  const inputs = [
    els.weekOf,
    els.title,
    els.theme,
    els.density,
    els.layoutMode,
    els.top3,
    els.appointments,
    els.weekdayEntries,
    els.meals,
    els.habits,
    els.notes,
  ];
  inputs.forEach(el => el.addEventListener("input", () => { saveLocal(); render(); }));
  els.btnPng.addEventListener("click", downloadPng);
  els.btnPrint.addEventListener("click", printCanvas);
  els.btnShare.addEventListener("click", copyShareLink);
  els.btnSave.addEventListener("click", () => { saveLocal(); toast("Saved locally"); });
  els.btnReset.addEventListener("click", resetAll);

  els.btnFit.addEventListener("click", () => { fit(); toast("Fit"); });
  els.btnZoom1.addEventListener("click", () => zoom(1));
  els.btnZoom2.addEventListener("click", () => zoom(1.4));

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
