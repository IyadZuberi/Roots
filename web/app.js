// Roots kiosk: polls the backend, draws the story tree, mirrors the dial on the keyboard.
const $ = (id) => document.getElementById(id);
const SVG = "http://www.w3.org/2000/svg";
const Y0 = 1930, Y1 = 2025, TOP = 120, BOT = 900, CX = 600;
const yOf = (y) => BOT - ((y - Y0) / (Y1 - Y0)) * (BOT - TOP);

let stories = new Map();
let lastId = 0, fails = 0, cardTimer = null, openId = null, prevState = "";

const api = async (path, opts = {}) => {
  const r = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!r.ok && r.status !== 204) throw new Error(r.status);
  return r.status === 204 ? null : r.json();
};
const sim = (body) => api("/api/sim", { method: "POST", body: JSON.stringify(body) }).then(render).catch(() => {});

function el(tag, attrs = {}, parent) {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

// Deterministic per-id randomness so leaves never jump between reloads.
function rnd(id, salt) {
  let h = (id * 2654435761 + salt * 40503) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return (h % 1000) / 1000;
}

function drawTrunk() {
  const t = $("tree");
  t.innerHTML = "";
  const roots = el("g", {}, t);
  for (const [dx, w] of [[-260, 6], [-150, 5], [140, 5], [250, 6], [-40, 4], [60, 4]])
    el("path", { class: "root", d: `M${CX} ${BOT} C ${CX + dx * .3} ${BOT + 30}, ${CX + dx * .7} ${BOT + 40}, ${CX + dx} ${BOT + 75}`, "stroke-width": w }, roots);
  // soft canopy washes behind the tree, like watercolour on album paper
  const canopy = el("g", { class: "canopy" }, t);
  for (const [cx, cy, rx, ry] of [[600, 330, 420, 260], [430, 470, 260, 200], [780, 450, 270, 210], [600, 190, 300, 150]])
    el("ellipse", { cx, cy, rx, ry }, canopy);
  el("path", { class: "ground", d: `M120 ${BOT + 6} Q ${CX} ${BOT - 26}, 1080 ${BOT + 6}` }, t);
  el("path", { class: "trunk", d: `M${CX} ${BOT + 10} C ${CX - 14} ${BOT - 250}, ${CX + 16} ${TOP + 300}, ${CX} ${TOP - 30}`, "stroke-width": 34 }, t);
  for (let d = 1930; d <= 2020; d += 10) {
    el("line", { class: "ring", x1: CX - 22, x2: CX + 22, y1: yOf(d), y2: yOf(d) }, t);
    const lab = el("text", { class: "decade", x: 30, y: yOf(d) + 7 }, t);
    lab.textContent = `${d}s`;
  }
  el("g", { id: "leaves" }, t);
}

// Every story grows its own twig from the trunk at its year; the leaf sits at the twig tip.
function leafPos(s) {
  const side = s.id % 2 ? 1 : -1;
  const ty = yOf(s.year);
  const len = 170 + rnd(s.id, 1) * 260;
  const lift = 30 + rnd(s.id, 2) * 70;
  return { side, ty, x: CX + side * len, y: ty - lift,
           rot: side > 0 ? -20 - rnd(s.id, 3) * 35 : 200 + rnd(s.id, 3) * 35 };
}

function drawLeaf(s, isNew) {
  const layer = $("leaves");
  const { side, ty, x, y, rot } = leafPos(s);
  const kind = s.safe ? s.kind : "review";
  el("path", { class: "twig", d: `M${CX + side * 14} ${ty} Q ${CX + (x - CX) * 0.55} ${ty - 6}, ${x} ${y}` }, layer);
  const place = el("g", { transform: `translate(${x} ${y})` }, layer);
  const g = el("g", { class: `leaf ${kind}${isNew ? " grow new" : ""}`, tabindex: 0, role: "button", "data-id": s.id,
    "aria-label": `${s.year}, ${s.title}, ${s.safe ? (s.kind === "world" ? "the world" : "own story") : "waiting for a person to read"}` }, place);
  el("circle", { class: "halo", r: 18, cx: 0, cy: 0 }, g);
  const sway = el("g", { class: "sway", style: `animation-delay:${(-rnd(s.id, 4) * 6).toFixed(2)}s` }, g);
  const blade = el("g", { transform: `rotate(${rot})` }, sway);
  el("path", { d: "M0 0 C 22 -26, 70 -32, 104 0 C 70 32, 22 26, 0 0 Z" }, blade);
  el("path", { class: "vein", d: "M6 0 Q 52 -3, 96 0" }, blade);
  if (s.shared) el("circle", { class: "shared", r: 7, cx: 0, cy: 0 }, g);
  const tip = el("title", {}, g); tip.textContent = `${s.year} · ${s.title}`;
  g.addEventListener("click", () => openCard(s.id, false));
  g.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.stopPropagation(); openCard(s.id, false); } });
}

function redrawLeaves(newId) {
  $("leaves").innerHTML = "";
  for (const s of stories.values()) drawLeaf(s, s.id === newId);
  $("empty").hidden = stories.size > 0;
}

async function loadStories(full) {
  const list = await api(`/api/stories?since=${full ? 0 : lastId}`);
  if (full) stories = new Map();
  let newest = null;
  for (const s of list) { stories.set(s.id, s); if (!full) newest = s.id; lastId = Math.max(lastId, s.id); }
  redrawLeaves(newest);
  if (newest) openCard(newest, true);
}

function openCard(id, auto) {
  const s = stories.get(id); if (!s) return;
  openId = id;
  $("card-meta").textContent = `${s.year} · ${s.persona} · ${s.theme} · ${s.kind === "world" ? "the world" : "own story"}`;
  $("card-title").textContent = s.title;
  $("card-lesson").textContent = s.lesson ? `“${s.lesson}”` : "";
  $("card-transcript").textContent = s.transcript;
  $("card-note").textContent = s.source === "backup" ? "(backup recording)" : s.source === "seed" ? "(example story)" : "";
  $("card-review").hidden = s.safe;
  $("card-review").textContent = s.safe ? "" : `Needs review by a coordinator: ${s.review_reason}`;
  $("card-share").checked = s.shared;
  $("card-share").disabled = !s.safe;
  resetDelete();
  $("scrim").hidden = false;
  $("card").focus();
  clearTimeout(cardTimer);
  if (auto) cardTimer = setTimeout(closeCard, 8000);
}
function closeCard() { $("scrim").hidden = true; openId = null; clearTimeout(cardTimer); }
function resetDelete() {
  $("del-wrap").innerHTML = '<button id="card-del" class="ghost">Delete story</button>';
  $("card-del").onclick = () => {
    $("del-wrap").innerHTML = 'Delete this story? <button id="del-yes" class="ghost">Yes</button> <button id="del-no">No</button>';
    $("del-yes").onclick = async () => { await api(`/api/stories/${openId}`, { method: "DELETE" }); stories.delete(openId); closeCard(); redrawLeaves(); };
    $("del-no").onclick = resetDelete;
  };
}
$("card-share").addEventListener("change", async (e) => {
  clearTimeout(cardTimer);
  const s = await api(`/api/stories/${openId}/share`, { method: "POST", body: JSON.stringify({ shared: e.target.checked }) });
  stories.set(s.id, s); redrawLeaves();
});
$("card-close").onclick = closeCard;
$("scrim").addEventListener("click", (e) => { if (e.target.id === "scrim") closeCard(); });

const HINTS = (y) => [`A song from ${y}`, "A lesson worth keeping", "Something hard then, and what helped you through"];

function render(st) {
  if (!st) return;
  const idle = st.state === "idle";
  $("year").textContent = idle ? "Turn the dial" : st.year;
  $("year").classList.toggle("idle", idle);
  $("eyebrow").textContent = idle ? "Roots" : { year_selected: "Click the dial to choose this year",
    fact: "Press the light button and tell it", listening: "Recording — press the light button to stop",
    transcribing: "Writing it down", structuring: "Growing a leaf", leaf: "A new leaf grew", video: "" }[st.state] || "";
  $("choose").hidden = st.state !== "choose";
  document.querySelector(".choose .cy").textContent = st.year;
  document.querySelectorAll(".opt").forEach((o) => o.classList.toggle("on", o.dataset.m === st.mode));
  if (st.state === "choose") $("eyebrow").textContent = "Whose story is it?";
  const showFact = st.fact && st.mode === "world" && ["fact", "listening", "transcribing", "structuring"].includes(st.state);
  $("fact").hidden = !showFact;
  if (showFact) {
    $("fact-text").textContent = st.fact.text;
    let host = ""; try { host = new URL(st.fact.url).hostname.replace("www.", ""); } catch {}
    $("fact-src").textContent = `Source: ${st.fact.source_title}${host ? " — " + host : ""}`;
  }
  $("prompt").textContent = ["fact", "listening"].includes(st.state) ? st.prompt : idle ? "Every year has a story. Whose will you tell?" : "";
  $("hints").innerHTML = st.state === "fact" ? HINTS(st.year).map((h) => `<li>${h}</li>`).join("") : "";

  const order = { listening: 0, transcribing: 1, structuring: 1, leaf: 3 };
  const at = order[st.state];
  document.querySelectorAll("#pipeline li").forEach((li, i) => {
    li.classList.toggle("active", at === i);
    li.classList.toggle("done", at !== undefined && i < at);
  });
  $("meter").hidden = st.state !== "listening";
  $("meter-fill").style.transform = `scaleX(${Math.min(1, st.listening_s / st.max_talk_s)})`;
  $("persona-chip").textContent = `Telling: ${st.persona}`;
  $("device-chip").textContent = st.device_online ? "Dial connected" : "Dial offline — keyboard active";
  $("device-chip").classList.toggle("on", st.device_online);

  if (st.error && st.error !== render.lastErr) toast(st.error);
  render.lastErr = st.error;
  if (st.last_story_id > lastId) loadStories(false).catch(() => {});
  const v = $("video");
  if (st.state === "video" && v.hidden) { v.src = "/static/video/roots.mp4"; v.hidden = false; v.play().catch(() => {}); }
  if (st.state !== "video" && !v.hidden) { v.pause(); v.hidden = true; }
  prevState = st.state;
}
$("video").addEventListener("ended", () => sim({ ev: "press" }));

function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 6000);
}

async function poll() {
  try { render(await api("/api/state")); fails = 0; $("reconnect").hidden = true; }
  catch { if (++fails >= 3) $("reconnect").hidden = false; }
  setTimeout(poll, 500);
}

// Keyboard mirrors the dial (and the IR remote), so the demo survives a dead cable.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") return closeCard();
  if (!$("scrim").hidden) return;
  if (e.repeat) return e.preventDefault();
  const step = e.shiftKey ? 10 : 1;
  if (e.key === "ArrowRight" || e.key === "ArrowUp") sim({ ev: "turn", d: step });
  else if (e.key === "ArrowLeft" || e.key === "ArrowDown") sim({ ev: "turn", d: -step });
  else if (e.key === "Enter") sim({ ev: "press" });
  else if (e.code === "Space") { e.preventDefault(); sim({ ev: "talk", on: 1 }); }
  else if ("1234".includes(e.key)) sim({ ev: "persona", name: ["Guest", "Nan", "Grandad", "Aunt"][+e.key - 1] });
  else if (e.key === "b" || e.key === "B") sim({ ev: "backup" });
  else if (e.key === "v" || e.key === "V") sim({ ev: "video" });
});
document.addEventListener("keyup", (e) => { if (e.code === "Space" && $("scrim").hidden) sim({ ev: "talk", on: 0 }); });

drawTrunk();
loadStories(true).catch(() => {}).finally(poll);
