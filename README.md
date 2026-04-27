# AI Communicator

Offline **speech → translate → speech** Android app.

- **STT** — [Vosk](https://alphacephei.com/vosk/) (small acoustic models per language)
- **MT** — [NLLB-200 distilled-600M](https://huggingface.co/facebook/nllb-200-distilled-600M) exported to ONNX + INT8 quantized
- **TTS** — Android `android.speech.tts.TextToSpeech`
- **UI** — Jetpack Compose, Material 3
- **Architecture** — MVVM + clean layers (UI → ViewModel → UseCase → Repository → Engine)
- **Privacy** — 100% on-device. No network calls after model download.

---

## Project layout

```
app/
  src/main/java/com/aicommunicator/
    ai/          # STT, translation, TTS engines
    data/        # Repositories
    di/          # Hand-rolled DI graph (AppContainer)
    domain/      # Models + use cases (pure Kotlin)
    storage/     # ModelManager (download + unzip)
    ui/          # Compose screens + components
    viewmodel/   # TranslatorViewModel
  src/test/      # JVM unit tests (JUnit4 + coroutines-test)
scripts/
  smoke-test.js  # Project-skeleton smoke test (`npm run test`)
```

---

## Run it locally on Windows (one command)

**Prerequisites** (install once):

1. **JDK 17** — `winget install Microsoft.OpenJDK.17`
   Then `setx JAVA_HOME "C:\Program Files\Microsoft\jdk-17.0.x.x-hotspot"` and reopen the terminal.
2. **Android Studio** (Hedgehog or newer) — installs the SDK to `%LOCALAPPDATA%\Android\Sdk` automatically.
3. Inside Android Studio → **Device Manager** → create a Pixel 6 / API 34 emulator and start it
   (or plug in a physical phone with USB debugging on).

**Then, from the repo root:**

```powershell
npm run run:local
```

That single command:

- writes `local.properties` pointing at your Android SDK,
- bootstraps the Gradle wrapper jar (one-time, ~60 KB download),
- builds the debug APK (`app\build\outputs\apk\debug\app-debug.apk`),
- installs and launches it on the first attached device/emulator.

### Manual / piecewise

```powershell
npm run build           # just build the APK
npm run install:debug   # install on attached device
npm run test            # repo skeleton smoke test (no JDK needed)
npm run test:gradle     # full JUnit suite (needs JDK 17 + Android SDK)
```

Or call Gradle directly:

```powershell
.\gradlew.bat :app:assembleDebug
.\gradlew.bat :app:installDebug
.\gradlew.bat test
```

### Repo smoke test (no JDK required)

```bash
npm run test
```

This runs `scripts/smoke-test.js`, which validates that every required source file
exists and that the layer wiring is intact. It also runs automatically as a
`posttest`/`postbuild` hook, so any subsequent build or test invocation
re-checks the project skeleton. Exit code 0 means green.

To run the full JUnit suite against an actual JDK + Android SDK:

```bash
npm run test:gradle
```

---

## Model setup

Models are **never bundled in the APK**. They're fetched on first launch by
`ModelManager` into `filesDir/models/`.

### 1. Vosk STT models

`ModelManager` downloads the small Vosk model per language directly from
[alphacephei.com](https://alphacephei.com/vosk/models):

| Language | Model name |
|----------|------------|
| English  | `vosk-model-small-en-us` |
| Hindi    | `vosk-model-small-hi`    |
| Tamil    | `vosk-model-small-ta`    |
| Telugu   | `vosk-model-small-te`    |

### 2. NLLB-200 translation model (one-off conversion)

```bash
# 1. Export to ONNX
pip install "optimum[exporters]" sentencepiece
optimum-cli export onnx \
  --model facebook/nllb-200-distilled-600M \
  --task text2text-generation \
  nllb-onnx/

# 2. Quantize encoder + decoder to INT8 (~250 MB total)
python - <<'PY'
from onnxruntime.quantization import quantize_dynamic, QuantType
for f in ("encoder", "decoder"):
    quantize_dynamic(
        f"nllb-onnx/{f}_model.onnx",
        f"nllb-onnx/{f}.onnx",
        weight_type=QuantType.QInt8,
    )
PY

# 3. Upload encoder.onnx, decoder.onnx and tokenizer.model
#    to the CDN referenced by ModelManager.nllbUrl(...).
```

Update `ModelManager.nllbUrl(...)` with your CDN base URL.

---

## Architecture flow

```
User taps mic
   |
   v
SpeechToTextUseCase  ── Vosk (offline)
   |
   v   text
TranslateUseCase     ── NLLB-200 ONNX (offline)
   |
   v   translated text
TextToSpeechUseCase  ── Android TTS
   |
   v
UI updates via Compose state
```

Each layer is unit-testable in isolation: the ViewModel takes use cases, use
cases take engines, and engines hide all native code.

---

## Roadmap

- **Phase 1 (this MVP)** — 4 languages, single-screen UI, full offline pipeline.
- **Phase 2** — Auto language detection, downloadable language packs, chat-style
  history (Room).
- **Phase 3** — 20+ languages, beam search + KV cache for the decoder, NNAPI /
  GPU execution providers, custom neural TTS voices.

---

## Web demo

The `web/` folder is a self-contained static demo of the same flow using
browser APIs (SpeechRecognition + MyMemory + SpeechSynthesis).

### Run locally

```
npm run web
# open http://localhost:5173
```

### Deploy to Vercel

The repo ships with `vercel.json` and `.vercelignore` at the root, so
**you don't need to configure anything** in the Vercel dashboard:

1. Import the repo at <https://vercel.com/new>.
2. Click **Deploy** — leave all settings at their defaults.

What `vercel.json` does for you:
- `outputDirectory: "web"` — Vercel serves the contents of `web/` as the
  static site (no build step).
- `Permissions-Policy: microphone=(self)` — browsers allow `getUserMedia`
  / `SpeechRecognition` on the deployed URL.
- `cleanUrls`, sane caching headers (long cache for images, no-cache for
  HTML/JS/CSS so updates ship instantly).

`.vercelignore` keeps the Android app, Gradle wrappers, and scripts out
of the deploy upload — only `web/` ends up at the edge.

### Install on phone (PWA)

The deployed web demo is now a **fully installable Progressive Web App**.
That solves the most common pain point with web → APK converter sites:
those wrappers run a barebones WebView with no microphone permission, so
the mic appears to do nothing. PWAs sidestep the issue entirely — when
"installed", the app launches in a standalone Chrome window and inherits
**all of Chrome's permissions automatically** (mic, audio output, voices).

#### Android (Chrome / Edge)

1. Open the deployed site in Chrome.
2. Tap the **Install app** button at the top of the translator card —
   _or_ open the ⋮ menu → **Install app** / **Add to Home Screen**.
3. Launch from the home-screen icon. Mic + audio just work.

#### iPhone / iPad (Safari)

1. Open the deployed site in Safari (Chrome on iOS uses Safari's engine
   under the hood, so mic permissions still apply).
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Launch from the home-screen icon. Safari grants mic permission on the
   first tap inside the standalone PWA.

#### Distribute as an APK (optional)

If you want a real `.apk` file to share on WhatsApp / sideload:

1. Visit <https://www.pwabuilder.com/>
2. Paste your Vercel URL.
3. Click **Build** → **Android** → **Download Package**.

PWABuilder generates a Trusted Web Activity (TWA), which is literally
Chrome rendering your URL — meaning the same mic / audio / voices that
work in the browser work in the APK with **zero extra permission code**.
This is the recommended path; "free web-to-apk converter" sites generally
ship a plain WebView with no mic permission and break voice features.

What makes it installable (already wired in this repo):

- `web/manifest.webmanifest` — name, icons, standalone display mode,
  theme/background colors.
- `web/sw.js` — service worker (cache-first shell, network-only for
  translation calls so we never serve stale translations).
- `web/icon.svg` / `icon-maskable.svg` / `icon-192.png` / `icon-512.png` —
  required by Chrome for the install prompt.
- `vercel.json` — serves `manifest.webmanifest` with the correct
  `application/manifest+json` Content-Type and `sw.js` with
  `Service-Worker-Allowed: /`.

---

## Licensing notes

- Vosk models — Apache 2.0
- NLLB-200 — CC-BY-NC 4.0 (verify license suitability before commercial release)
- ONNX Runtime — MIT
