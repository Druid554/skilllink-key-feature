# SkillLink — Voice & Visual Accessibility Suite

A runnable, **frontend-only** high-fidelity alpha of SkillLink's **Voice & Visual
Accessibility** module. It lets students with low literacy, low vision, or low-end
phones use the SkillLink platform through voice and audio, using only **standard
browser APIs** — Web Speech, Web Audio and Canvas 2D.

Built for the **University Career Centre · SkillLink Accessibility Pilot**.

Everything runs client-side with mock data in `data.js` — no server, database, login,
build step, npm packages, or online CDNs.

---

## How to run

### A) Double-click `index.html` (file://)
Opens in your default browser — use **Chrome or Edge** for the voice features. Works immediately:
- ✅ Text-to-speech read-aloud + synced word highlighting (Screen 1)
- ✅ Canvas equaliser, waveform, and radar chart
- ✅ Oscillator skill chimes (Screen 3)
- ✅ Typed gig search with the full ranking pipeline (Screen 2)
- ⚠️ Live **microphone** voice search and the **service worker** are disabled —
  `file://` is not a secure context, so the app automatically falls back to a typed
  search and a synthetic demo waveform. No broken state, just a friendly hint.

### B) Local server (recommended for the full demo)

**macOS / Linux:**
```bash
cd key-feature
python3 -m http.server 8000
```

**Windows** — `python3` is usually not a command; use the `py` launcher (or `python`):
```bat
cd key-feature
py -m http.server 8000
```

Then open **http://localhost:8000** in Chrome or Edge. (No Python? Any static server works, e.g. `npx serve -p 8000`.)

`localhost` counts as a secure context, so you additionally get:
- 🎤 Live microphone voice search (real `getUserMedia` waveform + speech recognition)
- 📦 Service worker — the app shell is cached and works **offline** after the first load

Install as a PWA from Chrome's address-bar install icon if you like.

---

## The three screens & the standard APIs they use

| Screen | What it does | Visual technique | Audio technique | Standard API(s) |
|---|---|---|---|---|
| **1 · Voice Learning Assistant** | Reads the SOLS Foundation Lesson 3 transcript aloud; the spoken word is highlighted live; EN / Bahasa Malaysia / 中文 toggle; rate & pitch; large-text low-literacy mode; an **AI Support** panel also reads your AI learning path aloud | Canvas 2D **equaliser** that animates only while speaking + synced **word highlighting** | **Text-to-speech** read-aloud (`SpeechSynthesisUtterance` + `boundary` event) | **Web Speech API** (`speechSynthesis`), **Canvas 2D API** |
| **2 · Voice Gig Search** | Speak (or type) a request; live transcript; NLP-style ranking over 8 gigs; tap **Listen** on any result to hear it | Real-time **microphone waveform** drawn on Canvas | **Voice input** + **tap-to-listen** results (pausable) | **Web Speech API** (`SpeechRecognition`), **Web Audio API** (`getUserMedia` → `AnalyserNode`), `speechSynthesis`, **Canvas 2D API** |
| **3 · Skill Radar + Audio Feedback** | Radar of your level vs market demand; tap a skill for an audio cue; 90-day forecast animation | Animated Canvas **radar / spider chart** (two overlaid polygons) | **Sonification** — each skill plays a chime whose pitch maps to demand; rising tone on forecast | **Canvas 2D API**, **Web Audio API** (`OscillatorNode` + `GainNode`) |

The fixed footer chip on each screen names the standard APIs it is currently using.

### Why these APIs
They are browser-native, vendor-neutral standard APIs — `Canvas 2D` for GPU-backed 2D
drawing, `Web Audio` for low-level audio synthesis/analysis, and `Web Speech` for speech
I/O. All ship in the platform, so the prototype needs no third-party libraries and runs
offline.

---

## Browser support matrix

| Capability | Chrome / Edge | Safari | Firefox |
|---|---|---|---|
| Text-to-speech (`speechSynthesis`) | ✅ | ✅ | ✅ |
| Word-boundary highlighting | ✅ | ⚠️ partial | ✅ |
| Voice search (`SpeechRecognition`) | ✅ | ⚠️ limited (`webkit`) | ❌ → **typed fallback** |
| Microphone waveform (`getUserMedia` + `AnalyserNode`) | ✅ | ✅ | ✅ |
| Oscillator chimes (`OscillatorNode`) | ✅ | ✅ | ✅ |
| Canvas 2D | ✅ | ✅ | ✅ |
| Service worker / offline | ✅ (https/localhost) | ✅ | ✅ |

**Graceful degradation is built in everywhere.** If `SpeechRecognition` is missing
(Firefox), the mic is denied, or the page is opened from `file://`, the typed search
runs the *exact same* ranking pipeline and a synthetic waveform keeps the screen alive.
A small hint explains that voice needs Chrome + a microphone — the app never looks broken.

---

## Files

| File | Purpose |
|---|---|
| `index.html` | Phone-frame markup, three screens, nav, footer API chip, demo overlay |
| `styles.css` | Design system (matches the Penpot tokens exactly) |
| `app.js` | All behaviour: TTS, speech recognition, Web Audio, Canvas drawing, ranking, fallbacks |
| `data.js` | Mock data: persona, trilingual transcript (EN/BM/中文), gigs, skill/demand figures |
| `manifest.webmanifest` | PWA metadata (teal theme, standalone, inline SVG icon) |
| `sw.js` | App-shell service worker for offline use |

Each standard API is named in an inline code comment where it is used (search `Web Speech`,
`Web Audio`, `Canvas` in `app.js`).

---

## Demo script (also in-app via the **?** button)

On the **Search** screen, say or type:
1. "Find a design gig in Petaling Jaya"
2. "I want a beginner writing job, remote"
3. "Show me video editing gigs"

Persona: **Amirah Zulkifli**, aspiring social-media designer, Klang Valley, part-time (B40).
