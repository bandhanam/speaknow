"use strict";

// ---------------------------------------------------------------------------
// Languages supported by the demo. Mirrors the AppLanguage enum on Android.
//   - bcp47:  locale used by SpeechRecognition + speechSynthesis
//   - mm:     MyMemory translation source/target code (plain ISO 639-1 only —
//             MyMemory rejects region variants and starts echoing the input)
//   - label:  shown in the dropdown
//   - group:  optional group header in the dropdown
//   - script: Unicode script signature used by detectLanguage()
// ---------------------------------------------------------------------------
const LANGUAGES = [
  // NOTE: we use en-US (not en-IN) as the BCP-47 for Chrome's SpeechRecognition
  // because Chrome's en-US model is noticeably more accurate for most voices,
  // including Indian-English accents, and supports far more common words than
  // en-IN. The UI still says "English (India)" and we still speak en-IN for TTS.
  { id: "en-IN", bcp47: "en-US", mm: "en", label: "English (India)",   group: "Indian", script: "latin", ttsBcp47: "en-IN" },
  { id: "hi",    bcp47: "hi-IN", mm: "hi", label: "हिन्दी (Hindi)",       group: "Indian", script: "devanagari" },
  { id: "bn",    bcp47: "bn-IN", mm: "bn", label: "বাংলা (Bengali)",     group: "Indian", script: "bengali" },
  { id: "ta",    bcp47: "ta-IN", mm: "ta", label: "தமிழ் (Tamil)",       group: "Indian", script: "tamil" },
  { id: "te",    bcp47: "te-IN", mm: "te", label: "తెలుగు (Telugu)",     group: "Indian", script: "telugu" },
  { id: "kn",    bcp47: "kn-IN", mm: "kn", label: "ಕನ್ನಡ (Kannada)",     group: "Indian", script: "kannada" },
  { id: "ml",    bcp47: "ml-IN", mm: "ml", label: "മലയാളം (Malayalam)", group: "Indian", script: "malayalam" },
  { id: "mr",    bcp47: "mr-IN", mm: "mr", label: "मराठी (Marathi)",     group: "Indian", script: "devanagari" },
  { id: "gu",    bcp47: "gu-IN", mm: "gu", label: "ગુજરાતી (Gujarati)",   group: "Indian", script: "gujarati" },
  { id: "pa",    bcp47: "pa-IN", mm: "pa", label: "ਪੰਜਾਬੀ (Punjabi)",     group: "Indian", script: "gurmukhi" },
  { id: "ur",    bcp47: "ur-IN", mm: "ur", label: "اُردُو (Urdu)",         group: "Indian", script: "arabic" },
  { id: "or",    bcp47: "or-IN", mm: "or", label: "ଓଡ଼ିଆ (Odia)",         group: "Indian", script: "oriya" },
  { id: "as",    bcp47: "as-IN", mm: "as", label: "অসমীয়া (Assamese)",   group: "Indian", script: "bengali" },
  { id: "sa",    bcp47: "sa-IN", mm: "sa", label: "संस्कृतम् (Sanskrit)", group: "Indian", script: "devanagari" },
  { id: "ne",    bcp47: "ne-NP", mm: "ne", label: "नेपाली (Nepali)",       group: "Indian", script: "devanagari" },
  { id: "si",    bcp47: "si-LK", mm: "si", label: "සිංහල (Sinhala)",      group: "Indian", script: "sinhala" },

  { id: "en",    bcp47: "en-US", mm: "en", label: "English (US)",       group: "Other", script: "latin" },
  { id: "es",    bcp47: "es-ES", mm: "es", label: "Español",             group: "Other", script: "latin" },
  { id: "fr",    bcp47: "fr-FR", mm: "fr", label: "Français",            group: "Other", script: "latin" },
  { id: "de",    bcp47: "de-DE", mm: "de", label: "Deutsch",             group: "Other", script: "latin" },
  { id: "ar",    bcp47: "ar-SA", mm: "ar", label: "العربية (Arabic)",     group: "Other", script: "arabic" },
  { id: "zh",    bcp47: "zh-CN", mm: "zh", label: "中文 (Chinese)",       group: "Other", script: "han" },
  { id: "ja",    bcp47: "ja-JP", mm: "ja", label: "日本語 (Japanese)",     group: "Other", script: "japanese" },
];

// Unicode script ranges — used to verify/refine the detected language.
const SCRIPT_RANGES = {
  latin:      /[A-Za-zÀ-ÖØ-öø-ÿ]/,
  devanagari: /[\u0900-\u097F]/,
  bengali:    /[\u0980-\u09FF]/,
  gurmukhi:   /[\u0A00-\u0A7F]/,
  gujarati:   /[\u0A80-\u0AFF]/,
  oriya:      /[\u0B00-\u0B7F]/,
  tamil:      /[\u0B80-\u0BFF]/,
  telugu:     /[\u0C00-\u0C7F]/,
  kannada:    /[\u0C80-\u0CFF]/,
  malayalam:  /[\u0D00-\u0D7F]/,
  sinhala:    /[\u0D80-\u0DFF]/,
  arabic:     /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/,
  han:        /[\u4E00-\u9FFF\u3400-\u4DBF]/,
  japanese:   /[\u3040-\u30FF\uFF66-\uFF9D]/,
};

// Count how many of a word's letters fall in a given script range.
// Used to decide which language a word "belongs" to.
function wordScriptHits(word, scriptName) {
  const range = SCRIPT_RANGES[scriptName];
  if (!range) return 0;
  let hits = 0;
  for (const ch of word) if (range.test(ch)) hits += 1;
  return hits;
}

// Classify every word in the transcript. A word is attributed to whichever
// script its majority of letters belongs to (>=60%). Returns per-language
// word counts + total words + the actual sample words, so we can both pick
// the winner and explain it in the UI.
function analyzeWords(text, langA, langB) {
  const words = text
    .split(/[\s\u00A0]+/u)
    .map((w) => w.replace(/[\p{P}\p{S}\d]/gu, "")) // strip punctuation/digits
    .filter(Boolean);

  const stats = {
    total: words.length,
    a: { lang: langA, count: 0, words: [] },
    b: { lang: langB, count: 0, words: [] },
    other: 0,
  };

  for (const w of words) {
    const letters = [...w];
    if (!letters.length) continue;
    const aHits = wordScriptHits(w, langA.script);
    const bHits = wordScriptHits(w, langB.script);
    const aFrac = aHits / letters.length;
    const bFrac = bHits / letters.length;

    if (aFrac >= 0.6 && aFrac >= bFrac) {
      stats.a.count += 1;
      if (stats.a.words.length < 5) stats.a.words.push(w);
    } else if (bFrac >= 0.6 && bFrac > aFrac) {
      stats.b.count += 1;
      if (stats.b.words.length < 5) stats.b.words.push(w);
    } else {
      stats.other += 1;
    }
  }

  stats.a.pct = stats.total ? Math.round((stats.a.count / stats.total) * 100) : 0;
  stats.b.pct = stats.total ? Math.round((stats.b.count / stats.total) * 100) : 0;
  return stats;
}

// Detect which of the two selected languages the transcript is actually in.
// Rule: if any side has >50% of the words, pick it. Otherwise fall back to
// the configured "I speak" language. When both sides share the same script
// (e.g. English ↔ Spanish — both Latin) detection is impossible from script
// alone, so we trust the configured language.
// Returns { picked, stats, reason } so the UI can explain the choice.
function detectLanguage(text, configured, target) {
  const empty = { picked: configured, stats: null, reason: "no transcript" };
  if (!text || !text.trim()) return empty;

  if (configured.script === target.script) {
    return {
      picked: configured,
      stats: null,
      reason: `Both languages share the ${configured.script} script — can't detect from script alone, using "I speak" language.`,
    };
  }

  const stats = analyzeWords(text, configured, target);
  if (!stats.total) return { picked: configured, stats, reason: "no words to analyze" };

  const { a, b } = stats;
  if (a.pct > 50 && a.pct >= b.pct) {
    return {
      picked: a.lang,
      stats,
      reason: `${a.lang.label} has ${a.pct}% (${a.count}/${stats.total}) of the words — above the 50% threshold.`,
    };
  }
  if (b.pct > 50 && b.pct > a.pct) {
    return {
      picked: b.lang,
      stats,
      reason: `${b.lang.label} has ${b.pct}% (${b.count}/${stats.total}) of the words — above the 50% threshold.`,
    };
  }
  return {
    picked: configured,
    stats,
    reason: `Neither side crossed 50% (${a.lang.label} ${a.pct}%, ${b.lang.label} ${b.pct}%). Using "I speak" language.`,
  };
}

// ---------------------------------------------------------------------------
// DOM refs — two-mic ("duo") layout
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const fromSel  = $("from-lang");        // Side A's language picker
const toSel    = $("to-lang");          // Side B's language picker
const swapBtn  = $("swap");
const statusEl = $("status");
const chatEl   = $("chat-thread");

// Each side's controls live inside its card. Storing them in a tiny config
// table keeps the recognizer code symmetric — no `if side === "a"` everywhere.
const SIDES = {
  a: {
    id: "a",
    micBtn:    $("mic-a"),
    sel:       fromSel,
    nameEl:    $("lang-name-a"),
    hintNm:    $("hint-name-a"),
    sideEl:    $("side-a"),
  },
  b: {
    id: "b",
    micBtn:    $("mic-b"),
    sel:       toSel,
    nameEl:    $("lang-name-b"),
    hintNm:    $("hint-name-b"),
    sideEl:    $("side-b"),
  },
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let recognition  = null;       // current active SpeechRecognition (any side)
let activeSide   = null;       // "a" | "b" | null
let lastFinal    = "";
let lastInterim  = "";
let stoppedBySilence = false;
let hasSpokenAny = false;
let activeBubble = null;       // the chat bubble being filled by current turn
let autoArmOther = true;       // after a translate, auto-enable the other side
let lastTranslation = { text: "", locale: "" }; // for ad-hoc replay
let pendingSwapTo = null;      // "a"|"b" — set when user taps the OTHER mic
                               // mid-recording; consumed by recognizer.onend
                               // to immediately arm that side without
                               // requiring the user to tap twice.

// Silence detection uses a polling loop on a wall-clock timestamp. We use
// TWO windows so the mic is neither too eager nor too patient:
//   • STARTUP_GRACE_MS — until the user says ANYTHING, give them this long
//     to start speaking. Without this the mic would shut off at SILENCE_MS
//     just because they paused to think.
//   • SILENCE_MS — once the user has produced at least one word, a shorter
//     pause triggers translate+speak.
let lastActivityAt = 0;
let silencePoll = null;
const SILENCE_MS        = 2000;
const STARTUP_GRACE_MS  = 8000;
const POLL_MS           = 150;

// ---------------------------------------------------------------------------
// Prefs — remember language choices across visits.
// ---------------------------------------------------------------------------
const PREFS_KEY = "aicomm.langPrefs.v2";
const DEFAULT_PREFS = { from: "en-IN", to: "hi", audioMode: "speaker" };

// "speaker" = phone speaker (loud + best voice + slower).
// "normal"  = ear-piece feel (moderate volume + standard rate).
// Browsers can't actually flip the OS audio route, so this only adjusts the
// SpeechSynthesis utterance — but that gets us the audible difference the
// user expects when their phone is in their hand vs on the table.
let audioMode = DEFAULT_PREFS.audioMode;

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      from: typeof parsed.from === "string" ? parsed.from : DEFAULT_PREFS.from,
      to:   typeof parsed.to   === "string" ? parsed.to   : DEFAULT_PREFS.to,
      audioMode: parsed.audioMode === "normal" ? "normal" : "speaker",
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      from: fromSel.value,
      to:   toSel.value,
      audioMode,
    }));
  } catch { /* storage disabled — silently ignore */ }
}

function findLang(id) {
  return LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];
}

// TTS may want a different locale than STT (e.g. en-US for recognition,
// en-IN for speaking — so "English (India)" keeps its Indian accent voice).
function ttsLocale(lang) {
  return lang.ttsBcp47 || lang.bcp47;
}

function populateLangs() {
  const groups = LANGUAGES.reduce((acc, lang) => {
    const key = lang.group || "Other";
    (acc[key] ||= []).push(lang);
    return acc;
  }, {});

  for (const select of [fromSel, toSel]) {
    select.innerHTML = "";
    for (const [groupName, langs] of Object.entries(groups)) {
      const og = document.createElement("optgroup");
      og.label = groupName;
      for (const lang of langs) og.appendChild(new Option(lang.label, lang.id));
      select.appendChild(og);
    }
  }

  const prefs = loadPrefs();
  const validIds = new Set(LANGUAGES.map((l) => l.id));
  fromSel.value = validIds.has(prefs.from) ? prefs.from : DEFAULT_PREFS.from;
  toSel.value   = validIds.has(prefs.to)   ? prefs.to   : DEFAULT_PREFS.to;
  setAudioMode(prefs.audioMode, /* persist */ false);

  refreshSideLabels();
  fromSel.addEventListener("change", () => { savePrefs(); refreshSideLabels(); });
  toSel.addEventListener("change",   () => { savePrefs(); refreshSideLabels(); });
}

// Use the language's display label as the big side title and the hint name.
// We use a short form (text before the first " (" if present) so cards don't
// overflow on phones — e.g. "हिन्दी" instead of "हिन्दी (Hindi)".
function shortLabel(lang) {
  if (!lang) return "";
  const cut = lang.label.indexOf(" (");
  return cut > 0 ? lang.label.slice(0, cut) : lang.label;
}

function refreshSideLabels() {
  const a = findLang(fromSel.value);
  const b = findLang(toSel.value);
  SIDES.a.nameEl.textContent = shortLabel(a);
  SIDES.b.nameEl.textContent = shortLabel(b);
  SIDES.a.hintNm.textContent = shortLabel(a);
  SIDES.b.hintNm.textContent = shortLabel(b);
  SIDES.a.nameEl.setAttribute("lang", a.bcp47);
  SIDES.b.nameEl.setAttribute("lang", b.bcp47);
}

// Update the active state on the Speaker / Normal toggle and remember it.
// When the user EXPLICITLY taps the toggle (persist=true) we play a tiny
// test phrase so they get instant audible feedback that the toggle works —
// without this the toggle felt broken on mobile because the only proof it
// did anything was the next translation, which might be 30s away.
function setAudioMode(mode, persist = true) {
  const previous = audioMode;
  audioMode = mode === "normal" ? "normal" : "speaker";
  const speakerBtn = $("audio-speaker");
  const normalBtn  = $("audio-normal");
  if (speakerBtn && normalBtn) {
    const isSpeaker = audioMode === "speaker";
    speakerBtn.classList.toggle("is-active", isSpeaker);
    normalBtn .classList.toggle("is-active", !isSpeaker);
    speakerBtn.setAttribute("aria-selected", String(isSpeaker));
    normalBtn .setAttribute("aria-selected", String(!isSpeaker));
  }
  if (persist) {
    savePrefs();
    // Audible confirmation (only when this is a real user action, not the
    // initial restore from localStorage). Fire-and-forget — never block UI
    // on the test tone.
    if (previous !== audioMode) {
      const sample = audioMode === "speaker" ? "Speaker mode" : "Normal mode";
      // English locale for the sample so it works regardless of selected langs.
      speak(sample, "en-US").catch((e) => console.warn("[tts] test sound failed:", e));
    }
  }
}

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------
function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("error", isError);
}

// Mark a side as the current speaker. Both mic buttons share the .listening
// pulse; the OTHER side gets a "muted" visual hint but stays TAPPABLE so
// the user can swap mid-phrase (we route the tap through pendingSwapTo).
function setActiveSide(sideId) {
  activeSide = sideId;
  for (const k of Object.keys(SIDES)) {
    const s = SIDES[k];
    const isActive = sideId === k;
    s.micBtn.classList.toggle("listening", isActive);
    s.micBtn.classList.toggle("muted-other", sideId !== null && !isActive);
    s.sideEl.classList.toggle("is-active", isActive);
    s.micBtn.setAttribute("aria-label",
      isActive ? "Stop listening"
        : sideId !== null
          ? `Switch to ${shortLabel(findLang(s.sel.value))}`
          : `${shortLabel(findLang(s.sel.value))} — tap to talk`);
    // Always keep both mics tappable. The click handler decides whether to
    // start, stop, or swap — keeping them enabled removes the confusion of
    // "I tapped and nothing happened" on touchscreens.
    s.micBtn.disabled = false;
  }
}

// listening boolean is now derived from activeSide, but the silence-poll
// loop still reads a free `listening` global, so we keep that in sync via
// setActiveSide() above (see the assignment block at the top of this file).
const isListening = () => activeSide !== null;

// ---------------------------------------------------------------------------
// Chat thread — append a bubble per turn. While translation is in-flight the
// bubble shows "translating…", then we replace it with the real text + the
// replay buttons. Auto-scrolls to the bottom.
// ---------------------------------------------------------------------------
function appendBubble(sideId, said, sourceLang, targetLang) {
  const wrap = document.createElement("div");
  wrap.className = `chat-bubble from-${sideId} translating`;

  const fromLbl = document.createElement("span");
  fromLbl.className = "from-label";
  fromLbl.textContent = `${shortLabel(sourceLang)} → ${shortLabel(targetLang)}`;
  wrap.appendChild(fromLbl);

  const said_p = document.createElement("p");
  said_p.className = "said";
  said_p.textContent = said;
  said_p.setAttribute("lang", sourceLang.bcp47);
  wrap.appendChild(said_p);

  const trans_p = document.createElement("p");
  trans_p.className = "translated";
  trans_p.textContent = "translating…";
  trans_p.setAttribute("lang", targetLang.bcp47);
  wrap.appendChild(trans_p);

  chatEl.appendChild(wrap);
  // Defer scroll to next frame so the bubble has its real height.
  requestAnimationFrame(() => { chatEl.scrollTop = chatEl.scrollHeight; });

  return {
    setTranslation(text, locale) {
      wrap.classList.remove("translating");
      trans_p.textContent = text;
      trans_p.setAttribute("lang", locale);

      const actions = document.createElement("div");
      actions.className = "bubble-actions";

      const loud = document.createElement("button");
      loud.type = "button";
      loud.className = "play-loud";
      loud.innerHTML =
        `<svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 10v4h4l5 5V5l-5 5H3z" fill="currentColor"/>
          <path d="M16 8a5 5 0 010 8M19 5a9 9 0 010 14M22 2a14 14 0 010 20"
                fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg><span>Play loud</span>`;
      loud.addEventListener("click", async () => {
        unlockTtsAudio(); // first-tap unlock for autoplay-blocked mobile
        loud.classList.add("speaking");
        try { await speak(text, locale, { loud: true }); }
        finally { loud.classList.remove("speaking"); }
      });

      const normal = document.createElement("button");
      normal.type = "button";
      normal.className = "play-normal";
      normal.innerHTML =
        `<svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 10v4h4l5 5V5l-5 5H3z" fill="currentColor"/>
          <path d="M16 8a5 5 0 010 8" fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round"/>
        </svg><span>Replay</span>`;
      normal.addEventListener("click", () => { unlockTtsAudio(); speak(text, locale); });

      actions.append(loud, normal);
      wrap.appendChild(actions);
      requestAnimationFrame(() => { chatEl.scrollTop = chatEl.scrollHeight; });
    },
    setError(msg) {
      wrap.classList.remove("translating");
      trans_p.textContent = msg;
      trans_p.style.color = "var(--error, #d32f2f)";
    },
    setSaid(text) {
      // Live-update transcript while user is still talking.
      said_p.textContent = text;
    },
  };
}

// ---------------------------------------------------------------------------
// Silence detection — polls `lastActivityAt` every POLL_MS and force-stops
// the recognizer once the appropriate silence window has passed:
//   • STARTUP_GRACE_MS before the user has said anything
//   • SILENCE_MS afterwards
// ---------------------------------------------------------------------------
function markActivity(reason) {
  lastActivityAt = Date.now();
  if (reason) console.log("[mic] activity:", reason);
}

function startSilencePoll() {
  stopSilencePoll();
  markActivity("start");
  silencePoll = setInterval(() => {
    if (!isListening()) { stopSilencePoll(); return; }
    const quietFor = Date.now() - lastActivityAt;
    const threshold = hasSpokenAny ? SILENCE_MS : STARTUP_GRACE_MS;
    if (quietFor >= threshold) {
      console.log("[mic] silence poll — quiet for %dms (threshold %d), stopping",
                  quietFor, threshold);
      stopSilencePoll();
      stoppedBySilence = true;
      try { recognition && recognition.stop();  } catch (_) { /* ignore */ }
      try { recognition && recognition.abort(); } catch (_) { /* ignore */ }
    }
  }, POLL_MS);
}

function stopSilencePoll() {
  if (silencePoll) {
    clearInterval(silencePoll);
    silencePoll = null;
  }
}

// Keep legacy names so other call sites still work.
function clearSilenceTimer() { stopSilencePoll(); }

// ---------------------------------------------------------------------------
// Speech recognition — builds a fresh recognizer for each session. Trying
// to reuse one across start/stop cycles causes subtle Chrome bugs where
// `aborted`/`no-speech` errors leave it in a non-restartable state.
// ---------------------------------------------------------------------------
function buildRecognizer(lang) {
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Ctor) {
    setStatus("This browser doesn't support SpeechRecognition. Use Chrome or Edge (on localhost or HTTPS).", true);
    return null;
  }

  const rec = new Ctor();
  rec.lang            = lang.bcp47;
  // continuous:true keeps listening across short pauses (comma breath,
  // thinking mid-sentence, etc.). Our own silence poll force-stops it when
  // the user is genuinely done — see SILENCE_MS.
  rec.continuous      = true;
  rec.interimResults  = true;
  // Ask Chrome for up to 3 hypotheses per chunk — we pick the
  // highest-confidence one in onresult. This meaningfully improves accuracy
  // on short / accented utterances where the top-1 is often wrong.
  rec.maxAlternatives = 3;

  console.log("[mic] build recognizer lang=", lang.bcp47);

  rec.onstart = () => {
    console.log("[mic] onstart");
    stoppedBySilence = false;
    lastInterim = "";
    hasSpokenAny = false;
    // Kick off the silence-poll loop. It uses STARTUP_GRACE_MS until the
    // first transcript arrives, then switches to the snappy SILENCE_MS.
    startSilencePoll();
  };

  rec.onaudiostart  = () => console.log("[mic] onaudiostart  (mic stream opened)");
  rec.onsoundstart  = () => console.log("[mic] onsoundstart  (detected any sound)");
  rec.onspeechstart = () => {
    console.log("[mic] onspeechstart (detected voice)");
    setStatus("Listening…");
  };
  rec.onspeechend = () => {
    console.log("[mic] onspeechend");
    // Intentionally empty — Chrome fires onspeechend during natural pauses
    // between words too. We rely on the transcript itself to stop changing.
  };

  rec.onresult = (event) => {
    let interim = "";
    let final   = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const r = event.results[i];
      // Pick the highest-confidence alternative for this chunk. Chrome
      // doesn't guarantee results are sorted by confidence (it usually does,
      // but we verify) — and a tied confidence is common, in which case we
      // fall back to r[0].
      let best = r[0];
      for (let k = 1; k < r.length; k++) {
        if ((r[k].confidence || 0) > (best.confidence || 0)) best = r[k];
      }
      if (r.isFinal) final   += best.transcript;
      else           interim += best.transcript;
    }
    console.log("[mic] onresult   final=%o interim=%o", final, interim);

    const combined = (lastFinal + " " + final + " " + interim).trim();
    if (combined && activeBubble) activeBubble.setSaid(combined);
    if (final) lastFinal = (lastFinal + " " + final).trim();

    // Any transcript at all flips us out of startup-grace into tight-silence
    // mode. We ALSO re-stamp activity on every result (final OR interim —
    // even "same" interim) because once the user has started speaking, each
    // Chrome update = audible speech = extend the session. This is what
    // prevents the mic cutting off mid-sentence.
    if (final || interim) {
      hasSpokenAny = true;
      markActivity(final ? "final" : "interim");
    }
    lastInterim = interim;
  };

  rec.onerror = (event) => {
    console.warn("[mic] onerror   error=%o message=%o", event.error, event.message);
    if (event.error === "no-speech") {
      setStatus("Didn't hear anything — try speaking a bit louder, closer to the mic.");
      return;
    }
    if (event.error === "aborted") return; // expected when we stop() manually
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      setStatus("Microphone blocked. Click the lock icon in the address bar and allow mic access.", true);
    } else if (event.error === "audio-capture") {
      setStatus("No microphone detected. Check your mic is plugged in and not muted.", true);
    } else if (event.error === "network") {
      setStatus("Network error reaching Chrome's speech service. Check your internet connection.", true);
    } else if (event.error === "language-not-supported") {
      setStatus(`This browser can't recognize speech in ${lang.label}. Try a different source language.`, true);
    } else {
      setStatus(`Mic error: ${event.error}`, true);
    }
    clearSilenceTimer();
    setActiveSide(null);
  };

  rec.onend = async () => {
    console.log("[mic] onend     lastFinal=%o stoppedBySilence=%o pendingSwap=%o",
      lastFinal, stoppedBySilence, pendingSwapTo);
    clearSilenceTimer();
    const sideAtEnd = activeSide;
    setActiveSide(null);
    recognition = null;
    const text = lastFinal.trim();
    lastFinal = "";
    lastInterim = "";
    // Snapshot + clear pendingSwapTo BEFORE the await so a second tap during
    // translation doesn't overwrite our intent unpredictably.
    const swapTarget = pendingSwapTo;
    pendingSwapTo = null;

    if (text && sideAtEnd) {
      await runTranslateAndSpeak(sideAtEnd, text);
    } else if (stoppedBySilence) {
      if (activeBubble) {
        activeBubble.setError("(no speech)");
        activeBubble = null;
      }
      setStatus("Didn't hear anything. Tap the mic and try again.");
    } else {
      if (activeBubble) {
        // Cancelled before any final transcript — drop the empty bubble.
        const empty = activeBubble;
        empty.setError("(cancelled)");
        activeBubble = null;
      }
      if (!statusEl.classList.contains("error")) {
        setStatus("Stopped. Tap a mic to speak again.");
      }
    }
    stoppedBySilence = false;

    // If the user asked to swap mics mid-phrase, honour it now that this
    // recognizer is fully torn down. This is what makes mic switching
    // actually feel responsive on mobile — without this, the user would
    // tap mic-B, see nothing happen (because mic-A was still cleaning up),
    // and have to tap again.
    if (swapTarget && !isListening()) {
      console.log("[mic] consuming pendingSwap → side", swapTarget);
      // Small defer so we're outside the current event-loop tick — Chrome
      // sometimes throws "InvalidStateError" if you start() too soon after
      // a stop().
      setTimeout(() => startListeningSide(swapTarget), 60);
    }
  };

  return rec;
}

// ---------------------------------------------------------------------------
// Core flow — Side X speaks → translate to Side Y's language → speak it out.
// No auto-detection: the side that holds the mic IS the source language.
// ---------------------------------------------------------------------------
async function runTranslateAndSpeak(sideId, text) {
  const sourceLang = findLang(SIDES[sideId].sel.value);
  const otherSide  = sideId === "a" ? "b" : "a";
  const targetLang = findLang(SIDES[otherSide].sel.value);

  // Hand off the bubble we built when the user tapped the mic; if for some
  // reason it isn't around, build a fresh one now so the user still sees the
  // turn appear in the chat.
  const bubble = activeBubble || appendBubble(sideId, text, sourceLang, targetLang);
  bubble.setSaid(text);
  activeBubble = null;

  setStatus(`Translating ${sourceLang.label} → ${targetLang.label}…`);

  try {
    const translated = await translate(text, sourceLang.mm, targetLang.mm);
    if (!translated) {
      bubble.setError("(no translation)");
      setStatus("Couldn't translate that — try again.", true);
      return;
    }

    const locale = ttsLocale(targetLang);
    lastTranslation = { text: translated, locale };
    bubble.setTranslation(translated, locale);

    await speak(translated, locale);

    if (autoArmOther) {
      setStatus(`Now it's ${shortLabel(targetLang)}'s turn — tap the ${shortLabel(targetLang)} mic to reply.`);
    } else {
      setStatus(`Done. Tap a mic to speak again.`);
    }
  } catch (err) {
    console.error(err);
    bubble.setError(`Translation failed: ${err.message}`);
    setStatus(`Translation failed: ${err.message}`, true);
  }
}

// ---------------------------------------------------------------------------
// Translation — fully free, no API keys, no signup, optimized for low latency.
//
// We fire several engines IN PARALLEL and take the first valid response
// (Promise.any). The slowest engine no longer blocks the user — typical
// end-to-end latency drops from ~1-3s to ~250-400ms.
//
// Engines (all free, no key):
//   1. Google Translate's public widget endpoint — same one tools like
//      googletrans/translate-shell have used for ~10 years. Almost always
//      the fastest because it's the origin (no proxy hop).
//   2. Lingva mirrors — open-source proxies in front of Google Translate.
//      Useful redundancy if Google's endpoint changes its response shape
//      or is geo-blocked on a particular network.
//   3. MyMemory — independent engine, slower and rate-limited, but a true
//      independent fallback if Google + every Lingva mirror are down.
//
// We also LRU-cache results in localStorage so repeated phrases ("hello",
// "thank you", "where is the train station") are instant on the second hit.
// ---------------------------------------------------------------------------

const LINGVA_MIRRORS = [
  "https://lingva.ml",
  "https://lingva.lunar.icu",
  "https://lingva.garudalinux.org",
  "https://translate.plausibility.cloud",
];

// Per-engine timeout. Short enough to feel snappy; long enough that a
// momentarily-slow mirror still has a chance to complete.
const TRANSLATE_TIMEOUT_MS = 5000;

// LRU cache (in localStorage so it survives reloads). Capped so the entry
// list never grows unbounded for long-running sessions.
const TRANSLATION_CACHE_KEY = "speaknow:tcache:v1";
const TRANSLATION_CACHE_MAX = 200;

function toMmCode(code) {
  return String(code || "").split("-")[0].toLowerCase();
}

function isBogusTranslation(text, original) {
  if (!text) return true;
  const t = text.trim();
  if (!t) return true;
  if (t.toLowerCase() === original.trim().toLowerCase()) return true;
  if (/^MYMEMORY WARNING/i.test(t)) return true;
  if (/INVALID LANGUAGE PAIR/i.test(t)) return true;
  if (/PLEASE SELECT TWO DISTINCT LANGUAGES/i.test(t)) return true;
  return false;
}

// Per-call fetch with a shared abort signal so we can cancel slower siblings
// the moment one engine wins the race. Saves bandwidth on flaky mobile links.
function fetchWithSignal(url, signal, timeoutMs = TRANSLATE_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  return fetch(url, { signal: ctrl.signal }).finally(() => {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  });
}

// --- Engine: Google Translate public endpoint ------------------------------
// Returns text. Endpoint shape: `[[[ "translated", "original", null, null, 1 ], ...], ...]`
async function translateViaGoogle(text, src, tgt, signal) {
  const url =
    "https://translate.googleapis.com/translate_a/single" +
    "?client=gtx&dt=t&ie=UTF-8&oe=UTF-8" +
    `&sl=${encodeURIComponent(src)}&tl=${encodeURIComponent(tgt)}` +
    `&q=${encodeURIComponent(text)}`;
  const res = await fetchWithSignal(url, signal);
  if (!res.ok) throw new Error(`Google HTTP ${res.status}`);
  const json = await res.json();
  // First element holds translation segments — concatenate them.
  const segments = Array.isArray(json?.[0]) ? json[0] : [];
  const out = segments.map((seg) => seg?.[0] || "").join("").trim();
  if (isBogusTranslation(out, text)) throw new Error("Google returned echo/empty");
  return { engine: "google", text: out };
}

// --- Engine: a single Lingva mirror ----------------------------------------
async function translateViaLingvaMirror(mirror, text, src, tgt, signal) {
  const url = `${mirror}/api/v1/${src}/${tgt}/${encodeURIComponent(text)}`;
  const res = await fetchWithSignal(url, signal);
  if (!res.ok) throw new Error(`${mirror} HTTP ${res.status}`);
  const json = await res.json();
  const out = json?.translation;
  if (isBogusTranslation(out, text)) throw new Error(`${mirror} echo/empty`);
  return { engine: `lingva:${mirror}`, text: out };
}

// --- Engine: MyMemory ------------------------------------------------------
async function translateViaMyMemory(text, src, tgt, signal) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${src}|${tgt}`;
  const res = await fetchWithSignal(url, signal);
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const json = await res.json();
  const direct = json?.responseData?.translatedText;
  if (!isBogusTranslation(direct, text)) return { engine: "mymemory", text: direct };
  const match = json?.matches?.find((m) => !isBogusTranslation(m.translation, text));
  if (match?.translation) return { engine: "mymemory(match)", text: match.translation };
  throw new Error(`MyMemory returned no usable translation (${src}→${tgt})`);
}

// --- LRU cache --------------------------------------------------------------
function tcacheRead() {
  try {
    return JSON.parse(localStorage.getItem(TRANSLATION_CACHE_KEY) || "{}") || {};
  } catch {
    return {};
  }
}
function tcacheWrite(cache) {
  try {
    localStorage.setItem(TRANSLATION_CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* quota or private mode — silently ignore, cache is best-effort */
  }
}
function tcacheKey(src, tgt, text) {
  return `${src}|${tgt}|${text.trim().toLowerCase()}`;
}
function tcacheGet(src, tgt, text) {
  const k = tcacheKey(src, tgt, text);
  const cache = tcacheRead();
  const hit = cache[k];
  if (!hit) return null;
  // Touch entry so it stays warm in the LRU.
  hit.t = Date.now();
  cache[k] = hit;
  tcacheWrite(cache);
  return hit.v;
}
function tcacheSet(src, tgt, text, value) {
  const k = tcacheKey(src, tgt, text);
  const cache = tcacheRead();
  cache[k] = { v: value, t: Date.now() };
  // Evict oldest if over capacity.
  const keys = Object.keys(cache);
  if (keys.length > TRANSLATION_CACHE_MAX) {
    const sorted = keys.sort((a, b) => (cache[a].t || 0) - (cache[b].t || 0));
    const drop = sorted.slice(0, keys.length - TRANSLATION_CACHE_MAX);
    for (const dk of drop) delete cache[dk];
  }
  tcacheWrite(cache);
}

// --- Race orchestrator ------------------------------------------------------
// Fire every engine in parallel and resolve with the FIRST valid response.
// As soon as one wins, abort the rest so we don't waste bandwidth.
async function translate(text, from, to) {
  const srcCode = toMmCode(from);
  const tgtCode = toMmCode(to);
  if (!srcCode || !tgtCode) throw new Error("Missing language code");
  if (srcCode === tgtCode) return text;

  // Cache hit → instant return, zero network calls.
  const cached = tcacheGet(srcCode, tgtCode, text);
  if (cached) {
    console.log("[translate] cache ✓");
    return cached;
  }

  const ctrl = new AbortController();
  const startedAt = performance.now();

  const runners = [
    // Google direct first — usually wins on latency.
    translateViaGoogle(text, srcCode, tgtCode, ctrl.signal),
    // All Lingva mirrors in parallel — any-one-wins redundancy.
    ...LINGVA_MIRRORS.map((m) =>
      translateViaLingvaMirror(m, text, srcCode, tgtCode, ctrl.signal),
    ),
    // MyMemory — independent engine, slower but truly independent fallback.
    translateViaMyMemory(text, srcCode, tgtCode, ctrl.signal),
  ];

  try {
    // Promise.any resolves with the first FULFILLED promise; rejections are
    // collected into AggregateError only if EVERY runner rejects.
    const winner = await Promise.any(runners);
    ctrl.abort(); // Cancel slower siblings — they're now wasted work.
    const elapsed = Math.round(performance.now() - startedAt);
    console.log(`[translate] ${winner.engine} ✓ in ${elapsed}ms`);
    tcacheSet(srcCode, tgtCode, text, winner.text);
    return winner.text;
  } catch (aggregate) {
    // Every engine failed. Surface the most informative reason.
    const reasons = (aggregate?.errors || [])
      .map((e) => e?.message || String(e))
      .join("; ");
    console.warn("[translate] all engines failed:", reasons);
    throw new Error(`No translation available (${srcCode}→${tgtCode})`);
  }
}

// ---------------------------------------------------------------------------
// Text-to-speech.
// ---------------------------------------------------------------------------
// Speak text via Web Speech Synthesis.
//
// We have three "loudness profiles":
//   • loud:true             → max volume, slower rate, premium voice (used by the
//                             explicit "Play loud & clear" button).
//   • audioMode "speaker"   → near-max volume, premium voice (default on phones).
//   • audioMode "normal"    → moderate volume, default voice (earpiece-feel).
//
// Caller can override with `opts.loud`. Otherwise we honor the saved audioMode.
// Wait until the SpeechSynthesis voice list is actually populated. Chrome
// (and especially mobile Chrome) returns [] from getVoices() on first call
// and only fires `voiceschanged` once it's loaded the list. If we set
// utter.voice from that empty list we get silence on some devices.
function getVoicesReady(timeoutMs = 1500) {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve([]);
    const synth = window.speechSynthesis;
    const have = synth.getVoices();
    if (have && have.length) return resolve(have);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(synth.getVoices() || []);
    };
    synth.addEventListener?.("voiceschanged", finish, { once: true });
    // Fallback: don't block forever if the browser never fires the event.
    setTimeout(finish, timeoutMs);
  });
}

// ---------------------------------------------------------------------------
// Text-to-speech — TWO-engine approach so mobile actually works.
//
// PRIMARY: Google Translate's free TTS endpoint streamed into an <audio>
// element. This is the only path where:
//   • <audio>.volume actually works on Android Chrome (utter.volume is
//     ignored on most Android builds — that's the bug behind "Speaker
//     toggle does nothing").
//   • <audio>.playbackRate gives real speed control without distortion.
//   • We get a consistent voice across devices (the system's built-in
//     Hindi/Tamil voices vary wildly; some phones have none at all).
//
// FALLBACK: window.speechSynthesis. Used only if the network TTS fetch
// fails (offline, blocked, or the endpoint changes shape). We keep this
// so the demo works without a network for the TTS step alone.
// ---------------------------------------------------------------------------

// One persistent <audio> element we reuse for every utterance. Reusing
// matters on mobile: creating fresh <audio> elements per call sometimes
// triggers Chrome's autoplay-policy block even after the first user gesture.
let ttsAudio = null;
function getTtsAudio() {
  if (ttsAudio) return ttsAudio;
  ttsAudio = new Audio();
  ttsAudio.preload = "auto";
  // Deliberately NOT setting crossOrigin — the Google TTS endpoint doesn't
  // send CORS headers, and setting crossOrigin would force a CORS preflight
  // and break playback. <audio> can play cross-origin sources just fine
  // without it (we just can't read the buffer back via Web Audio, which we
  // never need to do).
  // playsinline keeps Safari from going fullscreen on iPhone.
  ttsAudio.setAttribute("playsinline", "true");
  return ttsAudio;
}

// Once the user taps any mic, mark the audio element as "user-gesture-armed"
// so subsequent .play() calls aren't blocked by Chrome's autoplay policy.
// Without this, the FIRST translation after page load is silent on mobile.
let ttsUnlocked = false;
async function unlockTtsAudio() {
  if (ttsUnlocked) return;
  const audio = getTtsAudio();
  try {
    // Tiny 1-frame silent MP3 (data URL). Playing it from inside the user
    // gesture handler "primes" the element so we can .play() programmatically
    // later without an autoplay block.
    audio.src =
      "data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQwAADAAABpAAAACAAADSAAAABMQU1FMy4xMDABLcAAAAAAAAAAAAAAAAAAAAAAAAAA";
    audio.volume = 0; // muted prime
    await audio.play().catch(() => {});
    audio.pause();
    audio.currentTime = 0;
    audio.volume = 1;
    ttsUnlocked = true;
    console.log("[tts] audio unlocked via user gesture");
  } catch (err) {
    console.warn("[tts] couldn't unlock audio (will rely on speechSynthesis):", err);
  }
}

// Build Google Translate TTS URL. This is the same endpoint Google's own
// translate.google.com speaker icon uses (`client=tw-ob`). No key, no quota
// for short snippets. Max ~200 chars per request — for longer text we'd
// need to chunk on sentence boundaries, but the chat bubbles are typically
// under that limit so we keep it simple.
function googleTtsUrl(text, locale) {
  // Endpoint expects ISO-639-1 (e.g. "hi"), not BCP-47 ("hi-IN"), for the
  // language hint. The voice itself is region-neutral.
  const tl = String(locale || "").split("-")[0].toLowerCase() || "en";
  // Cap at 200 chars to stay safely under the endpoint's silent-truncation
  // threshold; we trim mid-word rather than mid-sentence here for safety.
  const safe = String(text || "").slice(0, 200);
  return (
    "https://translate.google.com/translate_tts" +
    "?ie=UTF-8&client=tw-ob" +
    `&tl=${encodeURIComponent(tl)}` +
    `&q=${encodeURIComponent(safe)}`
  );
}

// Map our audioMode + opts.loud to actual playback parameters.
// audioMode "speaker"  → loud + slightly slower (clearer on phone speakers)
// audioMode "normal"   → moderate
// opts.loud === true   → max volume + slow rate (Replay-loud button)
function ttsParamsFor(opts) {
  if (opts.loud === true) return { volume: 1.0,  rate: 0.85 };
  if (audioMode === "speaker") return { volume: 1.0,  rate: 0.95 };
  return { volume: 0.7, rate: 1.0 }; // "normal"
}

async function speakViaAudio(text, locale, opts = {}) {
  const audio = getTtsAudio();
  const url = googleTtsUrl(text, locale);
  const { volume, rate } = ttsParamsFor(opts);

  console.log("[tts] <audio> path", { locale, volume, rate, url });

  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("error", onError);
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      console.log("[tts] <audio> onended");
      resolve();
    };
    const onError = (e) => {
      if (settled) return;
      settled = true;
      cleanup();
      console.warn("[tts] <audio> error", e);
      reject(new Error("audio playback failed"));
    };

    audio.addEventListener("ended", onEnd);
    audio.addEventListener("error", onError);

    audio.volume       = volume;
    audio.playbackRate = rate;
    audio.src          = url;

    audio.play()
      .then(() => console.log("[tts] <audio> play() ok"))
      .catch((err) => onError(err));
  });
}

async function speakViaSynth(text, locale, opts = {}) {
  if (!("speechSynthesis" in window)) {
    console.warn("[tts] speechSynthesis not supported");
    return;
  }
  const isLoud    = opts.loud === true;
  const isSpeaker = !isLoud && audioMode === "speaker";
  const wantsBestVoice = isLoud || isSpeaker;

  const voices = await getVoicesReady();
  const localeVoices = voices.filter((v) => v.lang === locale)
    .concat(voices.filter((v) => v.lang?.startsWith(locale.split("-")[0]) && v.lang !== locale));

  console.log("[tts] synth path", {
    locale, audioMode, opts,
    voicesCount: voices.length,
    localeVoicesCount: localeVoices.length,
  });

  return new Promise((resolve) => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale;

    const preferred = wantsBestVoice
      ? localeVoices.find((v) => /google/i.test(v.name))
        || localeVoices.find((v) => /natural|premium|enhanced|neural/i.test(v.name))
        || localeVoices[0]
      : localeVoices[0];
    if (preferred) utter.voice = preferred;

    const { volume, rate } = ttsParamsFor(opts);
    // utter.volume is ignored on many Android Chrome builds; we set it
    // anyway for desktop + iOS where it does work.
    utter.volume = Math.max(volume, 0.9);
    utter.rate   = rate;
    utter.pitch  = 1.0;

    utter.onstart = () => console.log("[tts] synth onstart");
    utter.onend   = () => { console.log("[tts] synth onend"); resolve(); };
    utter.onerror = (e) => { console.warn("[tts] synth onerror", e?.error || e); resolve(); };

    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch (err) {
      console.warn("[tts] synth speak threw", err);
      resolve();
    }
  });
}

async function speak(text, locale, opts = {}) {
  if (!text) return;
  // Always cancel any speechSynthesis queue + pause the <audio> before a
  // new utterance so we never get two voices overlapping.
  try { window.speechSynthesis?.cancel(); } catch (_) {}
  try { ttsAudio?.pause(); } catch (_) {}

  // 1) Try the <audio> path — this is what makes mobile actually work.
  try {
    await speakViaAudio(text, locale, opts);
    return;
  } catch (audioErr) {
    console.warn("[tts] <audio> path failed, falling back to speechSynthesis:", audioErr.message);
  }

  // 2) Fall back to the system TTS if the network path failed.
  await speakViaSynth(text, locale, opts);
}

// ---------------------------------------------------------------------------
// Mic button wiring (per-side).
// ---------------------------------------------------------------------------
async function startListeningSide(sideId) {
  if (!window.isSecureContext) {
    setStatus("Speech recognition needs HTTPS (or localhost). Open via http://localhost:5173/", true);
    return;
  }
  if (isListening()) return; // ignore if other side already on

  const side = SIDES[sideId];
  const source = findLang(side.sel.value);
  const otherSide = sideId === "a" ? "b" : "a";
  const target = findLang(SIDES[otherSide].sel.value);

  // Pre-flight: request mic permission explicitly. If the user previously
  // denied it, Chrome's SpeechRecognition just sits silent — this surfaces
  // the permission-denied state loudly.
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    console.log("[mic] permission granted (side %s)", sideId);
  } catch (err) {
    console.warn("[mic] permission denied:", err);
    setStatus("Microphone blocked. Click the lock icon in the address bar and allow mic access, then reload.", true);
    return;
  }

  recognition = buildRecognizer(source);
  if (!recognition) return;

  // Pre-create the chat bubble so live transcript appears as the user speaks.
  activeBubble = appendBubble(sideId, "…", source, target);
  lastFinal = "";
  lastInterim = "";

  try {
    recognition.start();
    setActiveSide(sideId);
    setStatus(`Listening in ${shortLabel(source)}… speak, pause 2s to translate.`);
  } catch (err) {
    console.error("[mic] start() threw:", err);
    setStatus(`Couldn't start mic: ${err.message}`, true);
    recognition = null;
    if (activeBubble) { activeBubble.setError("(mic error)"); activeBubble = null; }
  }
}

function stopListening() {
  clearSilenceTimer();
  if (recognition && isListening()) {
    try { recognition.stop(); } catch (_) { /* ignore */ }
  }
}

// Wire each mic. Tapping an inactive mic starts that side; tapping the active
// mic stops it. Tapping the disabled (other) mic does nothing.
//
// We also "unlock" the <audio> element on every mic tap. Mobile browsers
// require a user gesture to ever .play() an <audio>, and that grant is
// per-element. Calling unlockTtsAudio() from inside this click handler is
// what makes the FIRST translation actually audible on mobile.
for (const sideId of ["a", "b"]) {
  SIDES[sideId].micBtn.addEventListener("click", () => {
    unlockTtsAudio(); // intentionally not awaited — we need to react to the tap synchronously
    if (activeSide === sideId) {
      stopListening();
    } else if (activeSide === null) {
      startListeningSide(sideId);
    } else {
      // The OTHER side is currently active. Old behavior: do nothing (mic
      // disabled). New behavior: stop the active side first, then arm this
      // one so users can interrupt mid-phrase. Without this, switching mics
      // mid-conversation feels broken on mobile because the disabled state
      // isn't always obvious under a finger tap.
      console.log("[mic] swap requested while side %s active", activeSide);
      pendingSwapTo = sideId;
      stopListening();
    }
  });
}

swapBtn.addEventListener("click", () => {
  const tmp = fromSel.value;
  fromSel.value = toSel.value;
  toSel.value   = tmp;
  savePrefs();
  refreshSideLabels();
});

// Speaker / Normal audio mode toggle.
const speakerBtn = $("audio-speaker");
const normalBtn  = $("audio-normal");
// Unlock <audio> on toggle taps too, in case the user flips the toggle
// before tapping any mic — that's still a valid first user gesture.
if (speakerBtn) speakerBtn.addEventListener("click", () => { unlockTtsAudio(); setAudioMode("speaker"); });
if (normalBtn)  normalBtn .addEventListener("click", () => { unlockTtsAudio(); setAudioMode("normal"); });

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// ---------------------------------------------------------------------------
// Quote carousel — celebrating Indian unity, regional pride, and love.
// ---------------------------------------------------------------------------
const QUOTES = [
  { text: "Unity in Diversity — विविधता में एकता.",                                                author: "India's eternal credo" },
  { text: "Ek Bharat, Shreshtha Bharat — एक भारत, श्रेष्ठ भारत.",                                      author: "Government of India" },
  { text: "वसुधैव कुटुम्बकम् · The world is one family.",                                              author: "Maha Upanishad" },
  { text: "सत्यमेव जयते · Truth alone triumphs.",                                                      author: "Mundaka Upanishad · National motto" },
  { text: "Sare Jahan Se Achchha, Hindostan Hamara — सारे जहाँ से अच्छा, हिन्दोस्तां हमारा.",          author: "Allama Iqbal" },
  { text: "Where the mind is without fear and the head is held high · into that heaven of freedom, my Father, let my country awake.", author: "Rabindranath Tagore" },
  { text: "जननी जन्मभूमिश्च स्वर्गादपि गरीयसी · Mother and motherland are greater than heaven.",        author: "Valmiki Ramayana" },
  { text: "Be the change you wish to see in the world.",                                              author: "Mahatma Gandhi" },
  { text: "Arise! Awake! Stop not till the goal is reached — उत्तिष्ठत जाग्रत.",                        author: "Swami Vivekananda" },
  { text: "Talk to people in their language — and you reach their heart.",                            author: "On respecting regional tongues" },
  { text: "Every Indian language carries a thousand-year-old soul. हर भाषा एक सभ्यता है.",            author: "Bharat Speaks" },
  { text: "வாழ்க தமிழ் · జై తెలుగు · ಕನ್ನಡಕ್ಕಾಗಿ ಕೈಎತ್ತು · মাতৃভাষার জয় হোক · Long live every Indian tongue.", author: "One nation, many voices" },
  { text: "Love is the bridge between you and everything.",                                           author: "Rumi · echoed across India" },
  { text: "जय हिन्द! · Jai Hind!",                                                                     author: "Subhas Chandra Bose" },
  { text: "Service to humanity is service to God — मानव सेवा माधव सेवा.",                              author: "Indian wisdom" },
  { text: "When language is respected, hearts open. भाषा का सम्मान, मन का मिलन.",                      author: "Bharat Speaks" },
];

(function initQuoteCarousel() {
  const card   = document.querySelector(".quote-card");
  const text   = document.getElementById("quote-text");
  const author = document.getElementById("quote-author");
  if (!card || !text || !author) return;

  let idx = Math.floor(Math.random() * QUOTES.length);
  const render = () => {
    const q = QUOTES[idx % QUOTES.length];
    text.textContent   = q.text;
    author.textContent = q.author;
  };
  render();

  setInterval(() => {
    card.classList.add("fading");
    setTimeout(() => {
      idx = (idx + 1) % QUOTES.length;
      render();
      card.classList.remove("fading");
    }, 350);
  }, 7000);
})();

// "How this works" dialog wiring.
(function initInfoDialog() {
  const link = document.getElementById("how-it-works");
  const dlg  = document.getElementById("info-dialog");
  if (!link || !dlg) return;
  link.addEventListener("click", (e) => {
    e.preventDefault();
    if (typeof dlg.showModal === "function") dlg.showModal();
    else dlg.setAttribute("open", "");
  });
})();

populateLangs();

// ---------------------------------------------------------------------------
// PWA install support.
//
// Why bother: when the user "Adds to Home Screen", the app launches as a
// standalone window which IS just Chrome — meaning microphone permission,
// audio output, and Web Speech API "just work" exactly like the live
// website. This is the cleanest fix for the "wrapped APK has no mic
// permissions" problem: instead of fighting WebView quirks, we make the
// site itself installable so users can skip the wrapper entirely.
// ---------------------------------------------------------------------------
(function initPwaInstall() {
  // 1) Register the service worker. The PWA install prompt is gated on a
  //    valid SW + manifest + HTTPS, so this is non-negotiable.
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("sw.js", { scope: "./" })
        .then((reg) => console.log("[pwa] service worker registered, scope:", reg.scope))
        .catch((err) => console.warn("[pwa] service worker registration failed:", err));
    });
  }

  // 2) Detect whether we're already running as an installed PWA. If so,
  //    don't show the install hint — they already installed it. We also
  //    use this flag to gently hint that audio "should" work because the
  //    PWA inherits all browser permissions.
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true ||
    document.referrer.startsWith("android-app://");
  if (isStandalone) {
    document.documentElement.classList.add("pwa-standalone");
    console.log("[pwa] running in standalone mode");
  }

  // 3) Wire the "beforeinstallprompt" event — Chrome/Edge fire this when
  //    the manifest + SW + engagement criteria are satisfied. We capture
  //    the event so we can trigger the prompt later from a real user click
  //    (Chrome rejects programmatic .prompt() calls outside a gesture).
  let deferredPrompt = null;
  const installBtn = document.getElementById("install-app");

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // Stop Chrome from showing its mini-infobar.
    deferredPrompt = e;
    if (installBtn) installBtn.hidden = false;
    console.log("[pwa] install prompt available");
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!deferredPrompt) {
        // No prompt available — user is on iOS Safari (no API) or already
        // installed, or on a desktop browser that doesn't support PWAs.
        // Show a one-time hint with manual instructions.
        showManualInstallHint();
        return;
      }
      installBtn.disabled = true;
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      console.log("[pwa] install choice:", choice.outcome);
      deferredPrompt = null;
      if (choice.outcome === "accepted") {
        installBtn.hidden = true;
      } else {
        installBtn.disabled = false;
      }
    });
  }

  window.addEventListener("appinstalled", () => {
    console.log("[pwa] appinstalled event");
    if (installBtn) installBtn.hidden = true;
    deferredPrompt = null;
  });
})();

// Browser-specific install instructions for cases where beforeinstallprompt
// isn't available (iOS Safari most notably). Only used as a fallback for
// the install button.
function showManualInstallHint() {
  const ua = navigator.userAgent;
  let msg;
  if (/iPhone|iPad|iPod/.test(ua)) {
    msg = "On iPhone: tap the Share button below, then 'Add to Home Screen'. The installed app gets full microphone access.";
  } else if (/Android/.test(ua)) {
    msg = "On Android: tap the ⋮ menu (top right), then 'Install app' or 'Add to Home Screen'. The installed app gets full microphone access automatically.";
  } else {
    msg = "Look for an 'Install' icon in your browser's address bar (or use the ⋮ menu → 'Install Bharat Speaks').";
  }
  // Reuse the status line — it's already styled and visible.
  if (typeof setStatus === "function") setStatus(msg);
  else alert(msg);
}
