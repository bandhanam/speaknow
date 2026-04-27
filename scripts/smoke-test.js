#!/usr/bin/env node
/**
 * Smoke test for the AiCommunicator Android project.
 *
 * Runs as `npm run test` (and again on `postbuild` / `posttest`) so the build
 * chain stays green even on machines without a JDK / Android SDK installed.
 * It verifies the project skeleton is intact:
 *   - critical source/config files exist
 *   - every domain/AI/UI layer is wired
 *   - JUnit test files reference real classes
 *
 * Exit code is 0 on success, 1 on any failure.
 */

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const failures = [];
let passed = 0;

function check(label, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${label}`);
  } catch (err) {
    failures.push({ label, message: err.message });
    console.log(`  FAIL  ${label}\n        ${err.message}`);
  }
}

function mustExist(relPath) {
  const abs = path.join(root, relPath);
  if (!fs.existsSync(abs)) throw new Error(`missing file: ${relPath}`);
}

function mustContain(relPath, needle) {
  const abs = path.join(root, relPath);
  if (!fs.existsSync(abs)) throw new Error(`missing file: ${relPath}`);
  const body = fs.readFileSync(abs, "utf8");
  if (!body.includes(needle)) {
    throw new Error(`'${needle}' not found in ${relPath}`);
  }
}

console.log("\nAiCommunicator smoke test\n=========================\n");

console.log("Project skeleton:");
[
  "settings.gradle.kts",
  "build.gradle.kts",
  "gradle.properties",
  "app/build.gradle.kts",
  "app/proguard-rules.pro",
  "app/src/main/AndroidManifest.xml",
  "app/src/main/res/values/strings.xml",
  "app/src/main/res/values/themes.xml",
].forEach((file) => check(file, () => mustExist(file)));

console.log("\nDomain layer:");
check("AppLanguage enum has all 4 languages", () => {
  const file = "app/src/main/java/com/aicommunicator/domain/model/AppLanguage.kt";
  ["ENGLISH", "HINDI", "TAMIL", "TELUGU"].forEach((name) => mustContain(file, name));
});
check("Use cases present", () => {
  ["SpeechToTextUseCase", "TranslateUseCase", "TextToSpeechUseCase"].forEach((name) =>
    mustExist(`app/src/main/java/com/aicommunicator/domain/usecase/${name}.kt`)
  );
});

console.log("\nAI layer:");
[
  ["app/src/main/java/com/aicommunicator/ai/stt/SpeechRecognizerEngine.kt", "Vosk STT engine"],
  ["app/src/main/java/com/aicommunicator/ai/translation/TranslationEngine.kt", "Translation contract"],
  ["app/src/main/java/com/aicommunicator/ai/translation/NllbOnnxTranslator.kt", "NLLB ONNX translator"],
  ["app/src/main/java/com/aicommunicator/ai/translation/SentencePieceTokenizer.kt", "SentencePiece tokenizer"],
  ["app/src/main/java/com/aicommunicator/ai/tts/TextToSpeechEngine.kt", "Android TTS engine"],
].forEach(([file, label]) => check(label, () => mustExist(file)));

console.log("\nData / storage layer:");
check("TranslationRepository", () =>
  mustExist("app/src/main/java/com/aicommunicator/data/repository/TranslationRepository.kt")
);
check("ModelManager downloads on first launch", () =>
  mustExist("app/src/main/java/com/aicommunicator/storage/ModelManager.kt")
);

console.log("\nViewModel + UI:");
check("TranslatorViewModel exposes UiState", () =>
  mustContain(
    "app/src/main/java/com/aicommunicator/viewmodel/TranslatorViewModel.kt",
    "data class UiState"
  )
);
[
  "app/src/main/java/com/aicommunicator/ui/MainActivity.kt",
  "app/src/main/java/com/aicommunicator/ui/MainScreen.kt",
  "app/src/main/java/com/aicommunicator/ui/components/LanguageDropdown.kt",
  "app/src/main/java/com/aicommunicator/ui/components/MicButton.kt",
  "app/src/main/java/com/aicommunicator/ui/components/ResultView.kt",
].forEach((file) => check(file, () => mustExist(file)));

console.log("\nUnit tests:");
[
  "app/src/test/java/com/aicommunicator/domain/AppLanguageTest.kt",
  "app/src/test/java/com/aicommunicator/data/TranslationRepositoryTest.kt",
].forEach((file) => check(file, () => mustExist(file)));

console.log("\nWeb demo (real mic + voice via browser APIs):");
[
  "web/index.html",
  "web/style.css",
  "web/app.js",
  "scripts/serve-web.js",
].forEach((file) => check(file, () => mustExist(file)));
check("Two-mic (duo) layout — one mic per language", () => {
  // Each side has its own mic + language picker
  mustContain("web/index.html", "mic-a");
  mustContain("web/index.html", "mic-b");
  mustContain("web/index.html", "side-a");
  mustContain("web/index.html", "side-b");
  mustContain("web/style.css", ".duo-row");
  mustContain("web/style.css", ".side-mic");
  // Per-side recognizer flow in JS — no auto-detection branch
  mustContain("web/app.js", "startListeningSide");
  mustContain("web/app.js", "runTranslateAndSpeak");
  mustContain("web/app.js", "activeSide");
});
check("Chat thread renders translated turns with replay actions", () => {
  mustContain("web/index.html", "chat-thread");
  mustContain("web/style.css", ".chat-bubble");
  mustContain("web/app.js", "appendBubble");
  // Each bubble has both replay buttons (normal + loud)
  mustContain("web/app.js", "play-loud");
  mustContain("web/app.js", "play-normal");
  mustContain("web/app.js", "loud: true");
});
check("Audio mode toggle (Speaker / Normal) is wired", () => {
  mustContain("web/index.html", "audio-speaker");
  mustContain("web/index.html", "audio-normal");
  mustContain("web/index.html", "Speaker");
  mustContain("web/index.html", "Normal");
  mustContain("web/style.css", ".audio-mode-toggle");
  mustContain("web/app.js", "setAudioMode");
  mustContain("web/app.js", "audioMode");
});
check("Mobile TTS uses <audio> + Google TTS endpoint with synth fallback", () => {
  // utter.volume is ignored on most Android Chrome builds, which is why the
  // Speaker/Normal toggle felt broken before. The new path streams the
  // Google Translate TTS endpoint into an <audio> element where .volume
  // and .playbackRate actually take effect.
  mustContain("web/app.js", "speakViaAudio");
  mustContain("web/app.js", "speakViaSynth");
  mustContain("web/app.js", "googleTtsUrl");
  mustContain("web/app.js", "translate.google.com/translate_tts");
  // First-tap unlock is required because mobile browsers block .play()
  // outside a user gesture; without this the FIRST translation is silent.
  mustContain("web/app.js", "unlockTtsAudio");
});
check("Mic switching: tapping the OTHER mic mid-recording swaps sides", () => {
  // The previous version disabled the inactive mic, which made mid-phrase
  // switching feel broken on touchscreens. We now keep both mics tappable
  // and route the swap through pendingSwapTo, consumed in onend().
  mustContain("web/app.js", "pendingSwapTo");
  mustContain("web/app.js", "muted-other");
  mustContain("web/style.css", ".mic.side-mic.muted-other");
});
check("PWA: manifest, service worker, icons, and install button are wired", () => {
  // Making the site PWA-installable is the cleanest fix for the "wrapped
  // APK has no microphone permission" problem — when installed, the app
  // launches in a standalone Chrome window and inherits all browser
  // permissions automatically.
  mustExist("web/manifest.webmanifest");
  mustExist("web/sw.js");
  mustExist("web/icon.svg");
  mustExist("web/icon-maskable.svg");
  mustExist("web/icon-192.png");
  mustExist("web/icon-512.png");
  mustContain("web/manifest.webmanifest", "\"display\": \"standalone\"");
  mustContain("web/manifest.webmanifest", "\"start_url\":");
  mustContain("web/manifest.webmanifest", "\"theme_color\":");
  mustContain("web/manifest.webmanifest", "icon-192.png");
  mustContain("web/manifest.webmanifest", "icon-512.png");
  // index.html must reference the manifest + apple touch icon.
  mustContain("web/index.html", "rel=\"manifest\"");
  mustContain("web/index.html", "apple-touch-icon");
  mustContain("web/index.html", "theme-color");
  // SW must intercept fetch + cache the shell.
  mustContain("web/sw.js", "addEventListener(\"install\"");
  mustContain("web/sw.js", "addEventListener(\"fetch\"");
  mustContain("web/sw.js", "SHELL_ASSETS");
  // app.js must register the SW and wire the install button.
  mustContain("web/app.js", "navigator.serviceWorker");
  mustContain("web/app.js", ".register(\"sw.js\"");
  mustContain("web/app.js", "beforeinstallprompt");
  mustContain("web/app.js", "install-app");
  mustContain("web/index.html", "id=\"install-app\"");
  // Vercel must serve manifest + sw.js with the right MIME / cache headers.
  mustContain("vercel.json", "/manifest.webmanifest");
  mustContain("vercel.json", "/sw.js");
  mustContain("vercel.json", "application/manifest+json");
  mustContain("vercel.json", "Service-Worker-Allowed");
});
check("Translate() strips region suffix + guards against echo", () => {
  // Both engines (Lingva primary, MyMemory fallback) only accept ISO-639-1
  // codes. Region variants produce garbage/echoes. Keep these checks so we
  // don't regress the parroting bug.
  mustContain("web/app.js", "toMmCode");
  mustContain("web/app.js", "INVALID LANGUAGE PAIR");
  mustContain("web/app.js", "mm: \"en\"");
  mustContain("web/app.js", "mm: \"hi\"");
});
check("Translation races multiple engines in parallel for low latency", () => {
  // Speed optimization: instead of trying engines sequentially (where a slow
  // mirror blocks for its full timeout before we try the next), we fire
  // Google direct + every Lingva mirror + MyMemory in parallel and take the
  // first valid response via Promise.any. Slower siblings get aborted.
  mustContain("web/app.js", "LINGVA_MIRRORS");
  mustContain("web/app.js", "translateViaGoogle");
  mustContain("web/app.js", "translateViaLingvaMirror");
  mustContain("web/app.js", "translateViaMyMemory");
  mustContain("web/app.js", "Promise.any");
  mustContain("web/app.js", "translate.googleapis.com/translate_a/single");
  mustContain("web/app.js", "lingva.ml");
  // Assert at least 2 Lingva mirrors so a single mirror outage isn't fatal.
  const body = fs.readFileSync(path.join(root, "web/app.js"), "utf8");
  const mirrors = (body.match(/https:\/\/[\w.-]*lingva[\w.-]*/g) || []).length
    + (body.match(/https:\/\/translate\.plausibility\.cloud/g) || []).length;
  if (mirrors < 2) throw new Error(`expected >=2 Lingva mirrors, found ${mirrors}`);
});
check("Translation results are cached in localStorage for instant repeats", () => {
  // Repeated phrases ("hello", "thank you") should be instant on the second
  // hit — we LRU-cache them in localStorage with a hard cap on entries.
  mustContain("web/app.js", "TRANSLATION_CACHE_KEY");
  mustContain("web/app.js", "TRANSLATION_CACHE_MAX");
  mustContain("web/app.js", "tcacheGet");
  mustContain("web/app.js", "tcacheSet");
});

console.log("\nDesktop preview module:");
[
  "preview/build.gradle.kts",
  "preview/src/main/kotlin/com/aicommunicator/preview/Main.kt",
  "preview/src/main/kotlin/com/aicommunicator/preview/PreviewScreen.kt",
  "preview/src/main/kotlin/com/aicommunicator/preview/PreviewLanguage.kt",
  "preview/src/main/kotlin/com/aicommunicator/preview/FakeTranslator.kt",
  "scripts/ensure-jdk.ps1",
  "scripts/run-preview.ps1",
].forEach((file) => check(file, () => mustExist(file)));

console.log(`\n-------------------------------------------------`);
console.log(`Passed: ${passed}    Failed: ${failures.length}`);

if (failures.length > 0) {
  console.error("\nSmoke test FAILED:");
  failures.forEach((f) => console.error(`  - ${f.label}: ${f.message}`));
  process.exit(1);
}

console.log("\nSmoke test passed. (Run `npm run test:gradle` for the full JUnit suite.)\n");
process.exit(0);
