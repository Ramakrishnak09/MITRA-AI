// MITRA AI - frontend logic.
// Talks to the Flask backend (app.py). If the backend is not running, it falls back to built-in demo matching.
const $ = (s) => document.querySelector(s);
const input = $("#userInput"), sendButton = $("#sendButton"), micButton = $("#micButton"), chatBox = $("#chatBox");
const newChatButton = $(".new-chat"), navItems = document.querySelectorAll(".nav-item"), langSel = $("#langSelect");
const pages = { home: $("#homePage"), chat: $("#chatPage"), plan: $("#planPage") };
const S = { step: 0, p: {}, level: 2, recs: [], voice: true, last: "" };
const KEYS = ["edu", "skill", "interest"];

const TEXT = {
  "en-IN": { hi: "Hi! I'm MITRA. Let's find the right skill for you.", q: ["How far did you study?", "What work or skills do you already have?", "What kind of work would you like to do?"], done: "Thanks! I found your best matches.", retry: "I could not hear that. Please try again.", plan: "See my plan", chips: ["10th pass", "12th pass", "Degree", "Stitching", "Mobile repair", "Computers"] },
  "hi-IN": { hi: "नमस्ते! मैं मित्र हूँ। आपके लिए सही काम ढूँढते हैं।", q: ["आपकी पढ़ाई कितनी है?", "आपको कौन-सा काम या हुनर आता है?", "आप कौन-सा काम करना चाहते हैं?"], done: "धन्यवाद! आपके लिए सबसे अच्छे सुझाव मिल गए।", retry: "सुनाई नहीं दिया। कृपया फिर से बोलें।", plan: "मेरा प्लान देखें", chips: ["दसवीं पास", "बारहवीं पास", "सिलाई", "मोबाइल रिपेयर", "कंप्यूटर"] },
  "te-IN": { hi: "నమస్తే! నేను మిత్ర. మీకు సరైన పని కనుక్కుందాం.", q: ["మీ చదువు ఎంత వరకు?", "మీకు ఏ పని లేదా నైపుణ్యం వచ్చు?", "మీరు ఏ పని చేయాలనుకుంటున్నారు?"], done: "ధన్యవాదాలు! మీకు సరిపోయే సూచనలు దొరికాయి.", retry: "వినిపించలేదు. దయచేసి మళ్లీ చెప్పండి.", plan: "నా ప్లాన్ చూడండి", chips: ["పదో తరగతి", "ఇంటర్", "కుట్టు", "మొబైల్ రిపేర్", "కంప్యూటర్"] }
};
const T = () => TEXT[langSel.value];

// Demo course list (used only when the backend is not running). lv = NSQF level, k = keywords.
const COURSES = [
  { n: "Tailoring and Garment Making", s: "Apparel", lv: 3, e: "🧵", k: ["stitch", "tailor", "sewing", "cloth", "सिलाई", "కుట్టు"] },
  { n: "Mobile Phone Repair", s: "Electronics", lv: 4, e: "📱", k: ["mobile", "phone", "repair", "मोबाइल", "మొబైల్"] },
  { n: "Retail Sales Associate", s: "Retail", lv: 4, e: "🛍️", k: ["shop", "sell", "sales", "customer", "दुकान", "దుకాణం"] },
  { n: "Data Entry and Basic Computers", s: "IT", lv: 3, e: "💻", k: ["computer", "typing", "data", "कंप्यूटर", "కంప్యూటర్"] },
  { n: "Electrician Assistant", s: "Power", lv: 4, e: "💡", k: ["electric", "wiring", "bijli", "बिजली", "కరెంట్"] },
  { n: "Beauty Therapist", s: "Beauty", lv: 4, e: "💄", k: ["beauty", "parlour", "makeup", "hair", "ब्यूटी", "బ్యూటీ"] },
  { n: "Solar Panel Installer", s: "Power", lv: 5, e: "☀️", k: ["solar", "panel", "electric", "सोलर", "సోలార్"] },
  { n: "Web Development Basics", s: "IT", lv: 5, e: "🌐", k: ["web", "coding", "website", "computer", "program"] }
];

// ---------- helpers ----------
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2400); }
function show(name) {
  Object.entries(pages).forEach(([k, el]) => el.classList.toggle("active", k === name));
  navItems.forEach((b) => b.classList.toggle("active", b.dataset.page === name));
  if (name === "chat" && !chatBox.children.length) start();
  window.scrollTo(0, 0);
}
function addMsg(who, text, btn) {
  const d = document.createElement("div");
  d.className = "msg " + who; d.textContent = text;
  if (btn) { const b = document.createElement("button"); b.textContent = btn.label; b.onclick = btn.fn; d.appendChild(b); }
  chatBox.appendChild(d); chatBox.scrollTop = chatBox.scrollHeight;
}
function speak(text) {
  if (!S.voice || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = langSel.value; speechSynthesis.speak(u);
}
function bot(text, btn) { addMsg("bot", text, btn); S.last = text; speak(text); }

// ---------- conversation ----------
function setChips() {
  const box = $("#chips"); box.innerHTML = "";
  T().chips.forEach((c) => { const b = document.createElement("button"); b.textContent = c; b.onclick = () => handle(c); box.appendChild(b); });
}
function start() {
  chatBox.innerHTML = ""; S.step = 0; S.p = {}; setChips();
  bot(T().hi + "\n" + T().q[0]);
}
async function post(path, body) {
  const r = await fetch("/api" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error("api");
  return r.json();
}
function localCommand(t) {
  if (/repeat|दोहरा|మళ్ళీ|మళ్లీ/i.test(t)) return "repeat";
  if (/change|बदल|మార్చ/i.test(t)) return "change";
  return null;
}
function setVoice(on) {
  S.voice = on; $("#voiceBtn").textContent = on ? "🔊 Voice on" : "🔇 Voice off";
  $("#voiceBtn").setAttribute("aria-pressed", on); if (!on && "speechSynthesis" in window) speechSynthesis.cancel();
}
function runCommand(a) {
  if (a === "repeat") bot(S.last);
  else if (a === "change") { S.step = Math.max(0, S.step - 1); bot(T().q[S.step]); }
  else if (a === "plan") { S.recs.length ? show("plan") : bot(T().q[S.step]); }
  else if (a === "home") show("home");
  else if (a === "newchat") { show("chat"); start(); }
  else if (a === "download") { S.recs.length ? downloadPlan() : toast("No plan yet"); }
  else if (a === "voice_on") setVoice(true);
  else if (a === "voice_off") setVoice(false);
}
async function handle(text) {
  text = (text || "").trim(); if (!text) return;
  if (pages.chat && !pages.chat.classList.contains("active")) show("chat");
  addMsg("user", text); input.value = "";
  let action;
  try { action = (await post("/command", { text })).action; } catch (e) { action = localCommand(text); }
  if (action) return runCommand(action);
  S.p[KEYS[S.step]] = text; S.step++;
  if (S.step < KEYS.length) return bot(T().q[S.step]);
  finish();
}
function levelOf(t) {
  t = t.toLowerCase();
  if (/degree|graduat|diploma|btech|डिग्री|డిగ్రీ/.test(t)) return 6;
  if (/\b12(th)?\b|inter|twelfth|बारहवीं|ఇంటర్/.test(t)) return 5;
  if (/\b10(th)?\b|tenth|दसवीं|పదో|పదవ/.test(t)) return 4;
  if (/\b8(th)?\b|eighth|आठवीं|ఎనిమిది/.test(t)) return 3;
  return 2;
}
function recommend() {
  S.level = levelOf(S.p.edu || "");
  const said = ((S.p.skill || "") + " " + (S.p.interest || "")).toLowerCase();
  S.recs = COURSES.map((c) => {
    const hits = c.k.filter((w) => said.includes(w));
    const fit = S.level >= c.lv ? 30 : S.level === c.lv - 1 ? 15 : 0;
    const score = Math.min(100, Math.min(70, hits.length * 35) + fit);
    const reason = hits.length
      ? "You mentioned " + hits[0] + ". " + (fit === 30 ? "It fits your level." : fit ? "It is one level above you, so a bridge course helps." : "It is above your level, so start with a foundation course.")
      : "No match with what you said yet. Tell me more about your skills.";
    return { ...c, score, reason };
  }).sort((a, b) => b.score - a.score).slice(0, 3);
}
async function finish() {
  try { const d = await post("/recommend", { ...S.p, lang: langSel.value }); S.level = d.level; S.recs = d.recs; }
  catch (e) { recommend(); }  // backend not running: use the built-in demo matching
  renderPlan();
  bot(T().done, { label: T().plan, fn: () => show("plan") });
}

// ---------- plan ----------
function category(s) { return s >= 70 ? ["Strong match", ""] : s >= 40 ? ["Partial match", "mid"] : ["Low match", "low"]; }
function renderPlan() {
  const box = $("#planBox"); box.innerHTML = "";
  const head = document.createElement("div"); head.className = "plan-head";
  head.innerHTML = "<small>Your starting NSQF level (indicative)</small><h3></h3><small></small>";
  head.querySelector("h3").textContent = "Level " + S.level;
  head.querySelectorAll("small")[1].textContent = "Next step: Level " + Math.min(10, S.level + 1);
  box.appendChild(head);
  S.recs.forEach((r) => {
    const [cat, cls] = category(r.score), d = document.createElement("div"); d.className = "rec";
    d.innerHTML = "<h4></h4><div class='meta'></div><div class='track'><div class='fill " + cls + "'></div></div><div class='score'><span></span><span></span></div><p></p>";
    d.querySelector("h4").textContent = r.e + " " + r.n;
    d.querySelector(".meta").textContent = r.s + " - NSQF Level " + r.lv;
    d.querySelector(".fill").style.width = r.score + "%";
    const sp = d.querySelectorAll(".score span"); sp[0].textContent = cat; sp[1].textContent = r.score + "/100";
    d.querySelector("p").textContent = r.reason;
    box.appendChild(d);
  });
  $("#downloadBtn").hidden = false;
}
function downloadPlan() {
  const lines = ["MITRA AI - My Skill Plan", "Starting NSQF level (indicative): " + S.level, ""];
  S.recs.forEach((r, i) => lines.push((i + 1) + ". " + r.n + " (Level " + r.lv + ") - " + r.score + "/100", "   " + r.reason));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain" }));
  a.download = "my-skill-plan.txt"; a.click(); URL.revokeObjectURL(a.href);
}

// ---------- voice input ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function listen() {
  if (!SR) return toast("Voice input needs Chrome or Edge. You can type instead.");
  const rec = new SR(); rec.lang = langSel.value;
  rec.onstart = () => micButton.classList.add("on");
  rec.onend = () => micButton.classList.remove("on");
  rec.onresult = (e) => handle(e.results[0][0].transcript);
  rec.onerror = () => toast(T().retry);
  try { speechSynthesis.cancel(); rec.start(); } catch (e) { toast(T().retry); }
}

// ---------- events ----------
navItems.forEach((b) => b.addEventListener("click", () => show(b.dataset.page)));
$("#homeMic").addEventListener("click", () => { show("chat"); listen(); });
sendButton.addEventListener("click", () => handle(input.value));
input.addEventListener("keydown", (e) => { if (e.key === "Enter") handle(input.value); });
micButton.addEventListener("click", listen);
newChatButton.addEventListener("click", start);
$("#downloadBtn").addEventListener("click", downloadPlan);
$("#voiceBtn").addEventListener("click", () => setVoice(!S.voice));
langSel.addEventListener("change", () => { if (chatBox.children.length) start(); else setChips(); });
$("#themeBtn").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light"; $("#themeBtn").textContent = dark ? "🌙" : "☀️";
  try { localStorage.setItem("mitra-theme", dark ? "dark" : "light"); } catch (e) {}
});
try { const t = localStorage.getItem("mitra-theme"); if (t) { document.documentElement.dataset.theme = t; $("#themeBtn").textContent = t === "dark" ? "🌙" : "☀️"; } } catch (e) {}
setChips();