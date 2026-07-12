/* ============================================================================
 * app.js — SkillLink Voice & Visual Accessibility Suite
 *
 * Standard browser APIs used:
 *   • Web Speech API · SpeechSynthesis  — Screen 1 read-aloud + Screen 2 per-result listen
 *   • Web Speech API · SpeechRecognition — Screen 2 voice gig search
 *   • Web Audio API   · AnalyserNode     — Screen 2 live microphone waveform
 *   • Web Audio API   · OscillatorNode   — Screen 3 skill sonification / chimes
 *   • Canvas 2D API                      — Screen 1 equaliser, Screen 2 waveform,
 *                                          Screen 3 radar chart
 *
 * Everything degrades gracefully: no SpeechRecognition / denied mic / insecure
 * file:// context all fall back to a typed search + synthetic waveform so the
 * UI never looks broken.
 * ==========================================================================*/
(function () {
  "use strict";

  /* ---------- tiny helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const TTS_OK = "speechSynthesis" in window;
  const SR_CTOR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const SECURE = window.isSecureContext === true; // localhost & https = true, file:// = false

  /* ---------- DOM refs ---------- */
  const phone = $("#phone");
  const toastEl = $("#toast");
  const apiTags = $("#apiTags");

  // Screen 1
  const transcriptEl = $("#transcript");
  const listenBtn = $("#listenBtn");
  const pauseBtn = $("#pauseBtn");
  const stopBtn = $("#stopBtn");
  const langToggle = $("#langToggle");
  const langNote = $("#langNote");
  const rateInput = $("#rate");
  const pitchInput = $("#pitch");
  const rateVal = $("#rateVal");
  const pitchVal = $("#pitchVal");
  const largeText = $("#largeText");
  const eqCanvas = $("#eqCanvas");
  const eqState = $("#eqState");
  const sourceToggle = $("#sourceToggle");
  const courseTitle = $("#courseTitle");
  const providerPill = $("#providerPill");
  const lessonPill = $("#lessonPill");

  // Screen 2
  const waveCanvas = $("#waveCanvas");
  const micBtn = $("#micBtn");
  const interimEl = $("#interim");
  const micHint = $("#micHint");
  const searchInput = $("#searchInput");
  const searchBtn = $("#searchBtn");
  const resultsLabel = $("#resultsLabel");
  const resultsEl = $("#results");

  // Screen 3
  const radarCanvas = $("#radarCanvas");
  const skillList = $("#skillList");
  const forecastBtn = $("#forecastBtn");

  // Demo overlay + nav
  const demoBtn = $("#demoBtn");
  const demoOverlay = $("#demoOverlay");
  const demoList = $("#demoList");
  const demoClose = $("#demoClose");

  /* ---------- generic UI utilities ---------- */
  let toastTimer;
  function toast(msg, ms = 2400) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastEl.hidden = true), ms);
  }

  // performance.now()-based tween (browser API; not the workflow sandbox)
  function animate(duration, onFrame, onDone) {
    const start = performance.now();
    const ease = (p) => 1 - Math.pow(1 - p, 3); // easeOutCubic
    (function step(now) {
      const p = clamp((now - start) / duration, 0, 1);
      onFrame(ease(p), p);
      if (p < 1) requestAnimationFrame(step);
      else if (onDone) onDone();
    })(performance.now());
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Size a canvas crisply for the device pixel ratio, then draw in CSS pixels.
  function sizeCanvas(c, cssH) {
    const dpr = window.devicePixelRatio || 1;
    const cssW = c.clientWidth || (c.parentElement && c.parentElement.clientWidth) || 326;
    c.width = Math.round(cssW * dpr);
    c.height = Math.round(cssH * dpr);
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    c._ctx = ctx;
    c._w = cssW;
    c._h = cssH;
  }
  const getCtx = (c) => {
    // Lazily size the canvas if it hasn't been sized yet (e.g. a control is used
    // before the ResizeObserver has run), so drawing never hits an undefined ctx.
    if (!c._ctx) sizeCanvas(c, parseInt(c.getAttribute("height"), 10) || 84);
    return { ctx: c._ctx, w: c._w, h: c._h };
  };

  /* ========================================================================
   * NAVIGATION + footer API chip
   * ======================================================================*/
  const SCREENS = ["learn", "gigs", "skills"];
  let currentScreen = "learn";
  let radarShown = false;

  const API_TAGS = {
    learn: [["Web Speech", "SpeechSynthesis"], ["Canvas 2D", "Equaliser"]],
    gigs: [["Web Speech", "SpeechRecognition"], ["Web Audio", "AnalyserNode"], ["Canvas 2D", "Waveform"]],
    skills: [["Canvas 2D", "Radar chart"], ["Web Audio", "OscillatorNode"]],
  };
  function renderApiChip(name) {
    apiTags.innerHTML = API_TAGS[name]
      .map(([a, b]) => `<span class="api-tag"><b>${a}</b>${b}</span>`)
      .join("");
  }

  function showScreen(name) {
    if (!SCREENS.includes(name)) return;
    SCREENS.forEach((s) => {
      const el = $("#screen-" + s);
      const on = s === name;
      el.classList.toggle("active", on);
      el.hidden = !on;
    });
    $$(".seg").forEach((b) => {
      const on = b.dataset.screen === name;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    $$(".tab").forEach((b) => b.classList.toggle("active", b.dataset.screen === name));
    renderApiChip(name);

    // Stop any audio that belongs to the screen we are leaving
    if (name !== "learn") stopSpeak();
    if (name !== "gigs") {
      stopMic();
      stopGigSpeak();
    }

    // Per-screen canvas setup / draw
    if (name === "learn") {
      sizeCanvas(eqCanvas, 84);
      drawEqIdle();
    } else if (name === "gigs") {
      sizeCanvas(waveCanvas, 96);
      drawWaveIdle();
    } else if (name === "skills") {
      sizeCanvas(radarCanvas, 300);
      if (!radarShown) {
        animate(750, (t) => drawRadar(t, demandState));
        radarShown = true;
      } else {
        drawRadar(1, demandState);
      }
    }
    currentScreen = name;
  }

  function bindNav() {
    $$(".seg").forEach((b) => (b.onclick = () => showScreen(b.dataset.screen)));
    $$(".tab").forEach((b) => {
      b.onclick = () => {
        if (b.dataset.screen) showScreen(b.dataset.screen);
        else toast((b.dataset.nav === "home" ? "Home" : "Mentor") + " lives in the full SkillLink app.");
      };
    });
  }

  /* ========================================================================
   * SCREEN 1 — Voice Learning Assistant
   * Web Speech API · SpeechSynthesis + Canvas 2D equaliser
   * ======================================================================*/
  let voices = [];
  let currentLang = "en";
  let currentSource = "lesson"; // 'lesson' | 'path' — what the AI Support panel reads aloud
  const activeContent = () => (currentSource === "path" ? APP_DATA.learningPath : APP_DATA.lesson);
  let allWords = []; // flat: [{ el }]
  let segData = []; // per paragraph: { text, words:[{start,end,gi}] }
  let lastGi = -1;
  let keepAlive = null;

  // Build per-word <span>s so the utterance `boundary` event can highlight them.
  function buildTranscript(lang) {
    transcriptEl.innerHTML = "";
    transcriptEl.classList.toggle("cjk", lang === "zh"); // tight per-character spans for 中文
    allWords = [];
    segData = [];
    activeContent().transcript[lang].forEach((para) => {
      const p = document.createElement("p");
      const segWords = [];
      let segText = "";
      // EN/BM split on whitespace; 中文 has no spaces, so split per character.
      (lang === "zh" ? Array.from(para) : para.split(/(\s+)/)).forEach((tok) => {
        if (!tok) return;
        if (/^\s+$/.test(tok)) {
          p.appendChild(document.createTextNode(tok));
          segText += tok;
        } else {
          const span = document.createElement("span");
          span.className = "w";
          span.textContent = tok;
          const gi = allWords.length;
          const start = segText.length;
          segText += tok;
          segWords.push({ start, end: segText.length, gi });
          allWords.push({ el: span });
          p.appendChild(span);
        }
      });
      transcriptEl.appendChild(p);
      segData.push({ text: segText, words: segWords });
    });
    lastGi = -1;
  }

  function clearHighlight() {
    allWords.forEach((w) => w.el.classList.remove("spoken", "read"));
    lastGi = -1;
  }

  function setSpoken(gi) {
    if (gi === lastGi || gi < 0 || gi >= allWords.length) return;
    if (lastGi >= 0) {
      allWords[lastGi].el.classList.remove("spoken");
      allWords[lastGi].el.classList.add("read");
    }
    for (let i = Math.max(0, lastGi + 1); i < gi; i++) allWords[i].el.classList.add("read");
    allWords[gi].el.classList.remove("read");
    allWords[gi].el.classList.add("spoken");
    lastGi = gi;
    scrollWordIntoView(gi);
  }

  function scrollWordIntoView(gi) {
    const el = allWords[gi].el;
    const er = el.getBoundingClientRect();
    const cr = transcriptEl.getBoundingClientRect();
    if (er.top < cr.top + 4 || er.bottom > cr.bottom - 4) {
      transcriptEl.scrollTop += er.top - cr.top - transcriptEl.clientHeight / 2;
    }
  }

  // Map a paragraph-local charIndex (from boundary event) to a global word span.
  function highlightInSeg(si, charIndex) {
    const sw = segData[si].words;
    let gi = -1;
    for (let k = 0; k < sw.length; k++) {
      if (charIndex >= sw[k].start && charIndex < sw[k].end) {
        gi = sw[k].gi;
        break;
      }
      if (sw[k].start > charIndex) {
        gi = sw[k].gi;
        break;
      }
    }
    if (gi < 0 && sw.length) gi = sw[sw.length - 1].gi;
    if (gi >= 0) setSpoken(gi);
  }

  function loadVoices() {
    if (!TTS_OK) return;
    voices = speechSynthesis.getVoices();
    updateLangNote();
  }

  function pickVoice(lang) {
    if (!voices.length) voices = speechSynthesis.getVoices();
    const code = lang === "ms" ? "ms" : lang === "zh" ? "zh" : "en";
    let v = voices.find((x) => x.lang.toLowerCase().startsWith(code));
    if (!v && (lang === "ms" || lang === "zh")) v = voices.find((x) => x.lang.toLowerCase().startsWith("en")); // BM / 中文 fallback
    if (!v) v = voices.find((x) => x.default) || voices[0] || null;
    return v;
  }

  function updateLangNote() {
    if (currentLang === "ms") {
      const hasMs = voices.some((v) => v.lang.toLowerCase().startsWith("ms"));
      langNote.hidden = hasMs;
      if (!hasMs)
        langNote.textContent =
          "No Bahasa Malaysia voice is installed on this device — reading the BM text with an English voice.";
    } else if (currentLang === "zh") {
      const hasZh = voices.some((v) => v.lang.toLowerCase().startsWith("zh"));
      langNote.hidden = hasZh;
      if (!hasZh)
        langNote.textContent =
          "No Chinese voice is installed on this device — showing the 中文 text; install a Chinese voice to hear it read aloud.";
    } else {
      langNote.hidden = true;
    }
  }

  function setSpeakUI(state) {
    // state: 'idle' | 'speaking' | 'paused'
    pauseBtn.disabled = state !== "speaking";
    stopBtn.disabled = state === "idle";
    listenBtn.querySelector("span").textContent =
      state === "paused" ? "Resume" : state === "speaking" ? "Listening" : "Listen";
    eqState.textContent = state === "speaking" ? "Speaking" : state === "paused" ? "Paused" : "Idle";
    eqState.classList.toggle("speaking", state === "speaking");
  }

  function startKeepAlive() {
    // Chrome silently cuts long utterances (~15s). A periodic pause/resume resets it.
    stopKeepAlive();
    keepAlive = setInterval(() => {
      if (speechSynthesis.speaking && !speechSynthesis.paused) {
        speechSynthesis.pause();
        speechSynthesis.resume();
      }
    }, 9000);
  }
  function stopKeepAlive() {
    if (keepAlive) {
      clearInterval(keepAlive);
      keepAlive = null;
    }
  }

  function speakAll() {
    if (!TTS_OK) {
      toast("This browser has no speech synthesis.");
      return;
    }
    speechSynthesis.cancel();
    clearHighlight();
    const voice = pickVoice(currentLang);
    const rate = +rateInput.value;
    const pitch = +pitchInput.value;

    segData.forEach((seg, si) => {
      // Web Speech API · SpeechSynthesisUtterance — one per paragraph
      const u = new SpeechSynthesisUtterance(seg.text);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : currentLang === "ms" ? "ms-MY" : currentLang === "zh" ? "zh-CN" : "en-US";
      u.rate = rate;
      u.pitch = pitch;
      u.onboundary = (e) => {
        if (e.charIndex != null) highlightInSeg(si, e.charIndex);
      };
      if (si === 0)
        u.onstart = () => {
          setSpeakUI("speaking");
          startKeepAlive();
          startEqLoop();
        };
      if (si === segData.length - 1) u.onend = onSpeakEnd;
      speechSynthesis.speak(u);
    });
  }

  function onSpeakEnd() {
    stopKeepAlive();
    setSpeakUI("idle");
    // leave the last word lit briefly, then clear
    setTimeout(clearHighlight, 600);
  }

  function stopSpeak() {
    if (!TTS_OK) return;
    speechSynthesis.cancel();
    stopKeepAlive();
    setSpeakUI("idle");
    if (eqRAF) {
      cancelAnimationFrame(eqRAF);
      eqRAF = null;
    }
    drawEqIdle();
    clearHighlight();
  }

  /* ----- Canvas equaliser (animates only while speechSynthesis.speaking) ----- */
  let eqRAF = null;
  let eqPhase = 0;

  function startEqLoop() {
    if (eqRAF) return;
    (function loop() {
      drawEq();
      if (speechSynthesis.speaking && !speechSynthesis.paused) {
        eqRAF = requestAnimationFrame(loop);
      } else {
        eqRAF = null;
        drawEqIdle(); // freeze flat when paused / stopped
      }
    })();
  }

  function drawEq() {
    const { ctx, w, h } = getCtx(eqCanvas);
    ctx.clearRect(0, 0, w, h);
    const bars = 26,
      gap = 4;
    const bw = (w - (bars - 1) * gap) / bars;
    eqPhase += 0.18;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#0F9F8F");
    g.addColorStop(1, "#7FE9DC");
    ctx.fillStyle = g;
    for (let i = 0; i < bars; i++) {
      const amp = 0.22 + 0.78 * Math.abs(Math.sin(eqPhase * 0.5 + i * 0.6)) * (0.55 + 0.45 * Math.random());
      const bh = Math.max(3, amp * (h - 8));
      roundRect(ctx, i * (bw + gap), (h - bh) / 2, bw, bh, bw / 2);
      ctx.fill();
    }
  }

  function drawEqIdle() {
    const { ctx, w, h } = getCtx(eqCanvas);
    ctx.clearRect(0, 0, w, h);
    const bars = 26,
      gap = 4;
    const bw = (w - (bars - 1) * gap) / bars;
    ctx.fillStyle = "#D9E2EC";
    for (let i = 0; i < bars; i++) {
      roundRect(ctx, i * (bw + gap), (h - 4) / 2, bw, 4, 2);
      ctx.fill();
    }
  }

  function bindLearn() {
    if (!TTS_OK) {
      listenBtn.disabled = true;
      toast("Speech synthesis unavailable — transcript shown read-only.");
    }
    listenBtn.onclick = () => {
      if (speechSynthesis.paused && speechSynthesis.speaking) {
        speechSynthesis.resume();
        setSpeakUI("speaking");
        startEqLoop();
      } else {
        speakAll();
      }
    };
    pauseBtn.onclick = () => {
      if (speechSynthesis.speaking && !speechSynthesis.paused) {
        speechSynthesis.pause();
        setSpeakUI("paused");
      }
    };
    stopBtn.onclick = stopSpeak;

    langToggle.querySelectorAll("button").forEach((b) => {
      b.onclick = () => {
        currentLang = b.dataset.lang;
        langToggle.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
        stopSpeak();
        buildTranscript(currentLang);
        updateLangNote();
      };
    });

    // AI Support panel: switch between reading the lesson and the AI learning path.
    if (sourceToggle)
      sourceToggle.querySelectorAll("button").forEach((b) => {
        b.onclick = () => {
          currentSource = b.dataset.src;
          sourceToggle.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
          const isPath = currentSource === "path";
          if (courseTitle) courseTitle.textContent = activeContent().title;
          if (providerPill) providerPill.textContent = isPath ? "AI Support" : "SOLS Foundation";
          if (lessonPill) lessonPill.textContent = isPath ? "Learning path" : "Lesson 3";
          stopSpeak();
          buildTranscript(currentLang);
        };
      });

    rateInput.oninput = () => (rateVal.textContent = (+rateInput.value).toFixed(1) + "×");
    pitchInput.oninput = () => (pitchVal.textContent = (+pitchInput.value).toFixed(1));

    largeText.onchange = () => phone.classList.toggle("large-text", largeText.checked);
  }

  /* ========================================================================
   * SCREEN 2 — Voice Gig Search
   * Web Speech (SpeechRecognition) + Web Audio (AnalyserNode) + Canvas waveform
   * ======================================================================*/
  let micState = "idle"; // 'idle' | 'live' | 'synth'
  let recog = null;
  let micStream = null;
  let audioCtx = null;
  let analyser = null;
  let dataArr = null;
  let waveRAF = null;
  let wavePhase = 0;

  function setMicUI(on) {
    micBtn.classList.toggle("live", on);
    interimEl.classList.toggle("listening", on);
  }

  function showMicHint(kind) {
    micHint.hidden = false;
    if (kind === "unsupported")
      micHint.textContent = "Voice search needs Chrome or Edge. The text box below works everywhere.";
    else if (kind === "insecure")
      micHint.textContent = "Microphone needs a secure context — open this page over http://localhost (a local server) instead of a file. Type below meanwhile.";
    else micHint.textContent = "Microphone permission was blocked. Use the text box below — it ranks gigs the same way.";
  }

  function setupAnalyser() {
    // Web Audio API: AudioContext → MediaStreamAudioSourceNode → AnalyserNode
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(micStream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    dataArr = new Uint8Array(analyser.fftSize);
  }

  function drawWave() {
    const { ctx, w, h } = getCtx(waveCanvas);
    ctx.clearRect(0, 0, w, h);
    const mid = h / 2;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = micState === "synth" ? "#F97352" : "#0F9F8F";
    ctx.beginPath();
    if (micState === "live" && analyser) {
      analyser.getByteTimeDomainData(dataArr); // Web Audio · time-domain samples
      const step = Math.max(1, Math.floor(dataArr.length / w));
      for (let x = 0; x < w; x++) {
        const v = (dataArr[x * step] - 128) / 128; // -1..1
        const y = mid + v * (h * 0.42);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
    } else {
      // synthetic fallback so the screen still looks alive for screenshots
      wavePhase += 0.2;
      for (let x = 0; x < w; x++) {
        const env = Math.sin((x / w) * Math.PI); // taper the ends
        const v = Math.sin(x * 0.06 + wavePhase) * 0.5 + Math.sin(x * 0.13 - wavePhase * 1.3) * 0.3;
        const y = mid + v * env * (h * 0.34) * (0.6 + 0.4 * Math.random());
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  function drawWaveIdle() {
    const { ctx, w, h } = getCtx(waveCanvas);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "#D9E2EC";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
  }

  function loopWave() {
    drawWave();
    waveRAF = requestAnimationFrame(loopWave);
  }

  async function startRealMic() {
    micState = "live";
    setMicUI(true);
    micHint.hidden = true;
    interimEl.textContent = "Listening…";
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      // mic denied → synthetic waveform + hint, keep text box usable
      micState = "idle";
      setMicUI(false);
      showMicHint("denied");
      startSynthMic();
      return;
    }
    setupAnalyser();
    loopWave();
    startRecognition();
  }

  function startRecognition() {
    try {
      recog = new SR_CTOR(); // Web Speech API · SpeechRecognition
      recog.lang = "en-US";
      recog.interimResults = true;
      recog.continuous = false;
      recog.maxAlternatives = 1;
      recog.onresult = onRecogResult;
      recog.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") showMicHint("denied");
        else if (e.error === "no-speech") toast("Didn’t catch that — try again.");
      };
      recog.onend = () => {
        if (micState === "live") stopMic();
      };
      recog.start();
    } catch (err) {
      /* start may throw if already running; ignore */
    }
  }

  function onRecogResult(e) {
    let interim = "";
    let final = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) final += t;
      else interim += t;
    }
    if (interim) interimEl.textContent = "“" + interim + "”";
    if (final) {
      interimEl.textContent = "“" + final.trim() + "”";
      runSearch(final.trim());
    }
  }

  function startSynthMic() {
    micState = "synth";
    setMicUI(true);
    interimEl.textContent = "Listening… (demo waveform)";
    loopWave();
  }

  function stopMic() {
    const was = micState;
    micState = "idle";
    setMicUI(false);
    if (recog) {
      try {
        recog.stop();
      } catch (e) {}
      recog = null;
    }
    if (waveRAF) {
      cancelAnimationFrame(waveRAF);
      waveRAF = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
      analyser = null;
    }
    drawWaveIdle();
    if (was === "synth") interimEl.textContent = "Tap the mic and say what you want.";
  }

  function bindSearch() {
    micBtn.onclick = () => {
      if (micState !== "idle") {
        stopMic();
        return;
      }
      if (SR_CTOR && SECURE) startRealMic();
      else {
        showMicHint(SR_CTOR ? "insecure" : "unsupported");
        startSynthMic();
      }
    };
    searchBtn.onclick = () => runSearch(searchInput.value.trim());
    searchInput.onkeydown = (e) => {
      if (e.key === "Enter") runSearch(searchInput.value.trim());
    };
  }

  /* ----- Lightweight NLP-style matcher over the gig dataset ----- */
  const STOP = new Set(
    "a an the find want need looking for in at near around me show please give get some i to of with that this gig gigs job jobs work".split(
      " "
    )
  );
  // query token → gig keywords it should also match
  const SYN = {
    design: ["graphic design", "canva", "poster", "banner", "social media"],
    designer: ["graphic design", "canva", "social media"],
    graphic: ["graphic design"],
    poster: ["poster", "graphic design"],
    logo: ["graphic design", "canva"],
    write: ["copywriting", "writing"],
    writing: ["copywriting", "writing"],
    writer: ["copywriting", "writing"],
    copy: ["copywriting"],
    caption: ["captions", "copywriting", "social media"],
    translate: ["translation"],
    translation: ["translation"],
    video: ["short-form video", "video editing", "reels"],
    editing: ["video editing"],
    reels: ["reels", "short-form video"],
    data: ["data entry", "spreadsheet", "excel"],
    entry: ["data entry"],
    spreadsheet: ["spreadsheet", "excel"],
    social: ["social media"],
    media: ["social media"],
    remote: ["remote"],
  };

  function tokenize(s) {
    return s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1 && !STOP.has(t));
  }

  function rankGigs(query) {
    const tokens = tokenize(query);
    const ql = query.toLowerCase();
    const wantBeginner = /\b(beginner|easy|safe|start|first|new)\b/.test(ql);
    const wantRemote = /\bremote\b|from home|work from/.test(ql);

    return APP_DATA.gigs
      .map((g) => {
        let score = 0;
        const hits = new Set();
        const title = g.title.toLowerCase();
        const loc = g.location.toLowerCase();
        tokens.forEach((tok) => {
          // expand query token through synonyms
          const targets = [tok].concat(SYN[tok] || []);
          targets.forEach((target) => {
            g.tags.forEach((tag) => {
              if (tag.includes(target) || target.includes(tag)) {
                score += 3;
                hits.add(tag);
              }
            });
            if (title.includes(target)) score += 2;
            if (g.category.includes(target)) score += 2;
          });
          if (loc.includes(tok)) score += 5; // location is a strong signal
        });
        if (wantBeginner && g.beginnerSafe) score += 2;
        if (wantRemote && loc.includes("remote")) score += 4;
        return { gig: g, score, hits: Array.from(hits) };
      })
      .sort((a, b) => b.score - a.score || b.gig.pay - a.gig.pay);
  }

  function runSearch(query) {
    if (!query) {
      toast("Say or type the gig you want.");
      return;
    }
    const ranked = rankGigs(query);
    const matched = ranked.filter((r) => r.score > 0);
    const hasMatch = matched.length > 0;

    resultsLabel.hidden = false;
    resultsLabel.textContent = hasMatch
      ? `${matched.length} match${matched.length > 1 ? "es" : ""} for “${query}”`
      : `No strong match for “${query}” — browse all gigs`;

    renderResults(hasMatch ? matched : ranked.map((r) => ({ ...r, hits: [] })), hasMatch);
    // Read-aloud is no longer automatic — each result has its own pausable Listen button.
  }

  function renderResults(list, hasMatch) {
    stopGigSpeak(); // a fresh render cancels any in-progress read-aloud
    resultsEl.innerHTML = "";
    gigBtns = [];
    list.forEach((r, idx) => {
      const g = r.gig;
      const isTop = hasMatch && idx === 0;
      const card = document.createElement("div");
      card.className = "gig-card" + (isTop ? " top" : "");
      const tags = g.tags
        .map((t) => `<span class="tag${r.hits.includes(t) ? " hit" : ""}">${t}</span>`)
        .join("");
      card.innerHTML = `
        ${isTop ? '<span class="top-flag">★ Top match</span>' : ""}
        <div class="gig-top">
          <h3 class="gig-title">${g.title}</h3>
          ${hasMatch ? `<span class="match">${matchPct(r.score, list)}%</span>` : ""}
        </div>
        <p class="gig-org">${g.org} · ${g.location}</p>
        <div class="gig-tags">${tags}</div>
        <div class="gig-foot">
          <span class="pay">RM${g.pay}</span>
          ${g.beginnerSafe ? '<span class="badge-safe">Beginner-safe</span>' : ""}
          <span class="deadline">in ${g.deadlineDays} days</span>
        </div>
        <button class="gig-listen" type="button" aria-label="Listen to ${g.title}"></button>`;
      resultsEl.appendChild(card);
      const btn = card.querySelector(".gig-listen");
      setGigBtn(btn, "listen");
      btn.onclick = () => toggleGigSpeak(idx, g, btn);
      gigBtns[idx] = btn;
    });
  }

  // Display-only confidence: scale the top score to ~100% for a friendly badge.
  function matchPct(score, list) {
    const max = Math.max.apply(null, list.map((r) => r.score)) || 1;
    return clamp(Math.round((score / max) * 100), 35, 99);
  }

  /* ----- Per-result read-aloud — a SEPARATE, pausable control -----------------
   * Search itself no longer speaks. Each result card has its own Listen button
   * that cycles play → pause → resume. Web Speech API · SpeechSynthesis.
   * --------------------------------------------------------------------------*/
  let gigSpeakIdx = -1; // index of the result currently spoken / paused (-1 = none)
  let gigSpeakState = "idle"; // 'idle' | 'speaking' | 'paused' — tracked explicitly,
  //   because speechSynthesis.paused/speaking update asynchronously and mis-read on quick taps
  let gigBtns = []; // listen-button element per rendered result

  const GL_ICONS = {
    listen:
      '<svg class="gl-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5.5a8 8 0 0 1 0 13"/></svg>',
    pause:
      '<svg class="gl-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    resume:
      '<svg class="gl-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7 5 19 12 7 19 7 5"/></svg>',
  };
  const GL_LABEL = { listen: "Listen", pause: "Pause", resume: "Resume" };

  function setGigBtn(btn, state) {
    btn.innerHTML = GL_ICONS[state] + '<span class="gl-label">' + GL_LABEL[state] + "</span>";
    btn.classList.toggle("playing", state !== "listen");
  }

  function resetGigBtns() {
    gigBtns.forEach((b) => b && setGigBtn(b, "listen"));
  }

  function stopGigSpeak() {
    if (!TTS_OK) return;
    speechSynthesis.cancel();
    gigSpeakIdx = -1;
    gigSpeakState = "idle";
    resetGigBtns();
  }

  function gigText(g) {
    return `${g.title}, at ${g.org} in ${g.location}. Pay ${g.pay} ringgit${
      g.beginnerSafe ? ", beginner safe" : ""
    }. Due in ${g.deadlineDays} days.`;
  }

  // play → pause → resume on the same button; starting one cancels any other.
  function toggleGigSpeak(idx, g, btn) {
    if (!TTS_OK) {
      toast("This browser has no speech synthesis.");
      return;
    }
    if (gigSpeakIdx === idx) {
      // toggle on the SAME result, driven by our own state flag
      if (gigSpeakState === "speaking") {
        speechSynthesis.pause();
        gigSpeakState = "paused";
        setGigBtn(btn, "resume");
      } else if (gigSpeakState === "paused") {
        speechSynthesis.resume();
        gigSpeakState = "speaking";
        setGigBtn(btn, "pause");
      }
      return;
    }
    speechSynthesis.cancel(); // stop a different result that may be playing
    resetGigBtns();
    const u = new SpeechSynthesisUtterance(gigText(g)); // Web Speech API · SpeechSynthesis
    u.lang = "en-US";
    u.rate = 1;
    u.voice = pickVoice("en");
    u.onend = () => {
      if (gigSpeakIdx === idx) {
        gigSpeakIdx = -1;
        gigSpeakState = "idle";
        setGigBtn(btn, "listen");
      }
    };
    gigSpeakIdx = idx;
    gigSpeakState = "speaking";
    setGigBtn(btn, "pause");
    speechSynthesis.speak(u);
  }

  /* ========================================================================
   * SCREEN 3 — Skill Radar + Audio feedback
   * Canvas 2D radar + Web Audio · OscillatorNode (sonification)
   * ======================================================================*/
  const N = APP_DATA.skills.length;
  let demandState = APP_DATA.skills.map((s) => s.demand); // mutable (forecast updates it)
  let activeSkill = -1;
  let toneCtx = null;

  function toneAudio() {
    if (!toneCtx) toneCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (toneCtx.state === "suspended") toneCtx.resume();
    return toneCtx;
  }

  // Web Audio API · OscillatorNode + GainNode envelope. Pitch maps to demand.
  function playChime(demand) {
    let ctx;
    try {
      ctx = toneAudio();
    } catch (e) {
      return;
    }
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220 + (demand / 100) * 660, t); // 220–880 Hz
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  function playRisingTone() {
    let ctx;
    try {
      ctx = toneAudio();
    } catch (e) {
      return;
    }
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(330, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.5);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  function angleOf(i) {
    return -Math.PI / 2 + i * ((2 * Math.PI) / N);
  }

  function drawPolygon(ctx, cx, cy, R, vals, t, stroke, fill) {
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const a = angleOf(i);
      const r = R * (vals[i] / 100) * t;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = stroke;
    for (let i = 0; i < N; i++) {
      const a = angleOf(i);
      const r = R * (vals[i] / 100) * t;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.5, 0, 7);
      ctx.fill();
    }
  }

  function drawRadar(t, dArr) {
    const { ctx, w, h } = getCtx(radarCanvas);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2 + 4;
    const R = Math.min(w, h) / 2 - 40;

    // concentric rings
    ctx.strokeStyle = "#E6ECF3";
    ctx.lineWidth = 1;
    for (let ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const a = angleOf(i % N);
        const rr = (R * ring) / 4;
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // axes + labels
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    for (let i = 0; i < N; i++) {
      const a = angleOf(i);
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      ctx.strokeStyle = i === activeSkill ? "#0F9F8F" : "#E6ECF3";
      ctx.lineWidth = i === activeSkill ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();
      const c = Math.cos(a);
      ctx.textAlign = Math.abs(c) < 0.3 ? "center" : c > 0 ? "left" : "right";
      ctx.fillStyle = i === activeSkill ? "#0F9F8F" : "#627D98";
      ctx.fillText(APP_DATA.skills[i].short, cx + Math.cos(a) * (R + 20), cy + Math.sin(a) * (R + 14));
    }

    // demand first (blue), then level on top (teal)
    drawPolygon(ctx, cx, cy, R, dArr, t, "#2F6FED", "rgba(47,111,237,.14)");
    drawPolygon(ctx, cx, cy, R, APP_DATA.skills.map((s) => s.level), t, "#0F9F8F", "rgba(15,159,143,.20)");
  }

  function buildSkillList() {
    skillList.innerHTML = "";
    APP_DATA.skills.forEach((s, i) => {
      const row = document.createElement("button");
      row.className = "skill-row";
      row.dataset.i = i;
      row.innerHTML = `
        <span class="skill-name">
          <svg class="spk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>
          ${s.name}
        </span>
        <span class="skill-demand" data-demand>${demandState[i]}</span>
        <span class="skill-bars">
          <span class="bar-track"><span class="bar-fill level" style="width:${s.level}%"></span></span>
          <span class="bar-track"><span class="bar-fill demand" data-dbar style="width:${demandState[i]}%"></span></span>
        </span>`;
      row.onclick = () => selectSkill(i);
      skillList.appendChild(row);
    });
  }

  function selectSkill(i) {
    activeSkill = i;
    $$(".skill-row").forEach((r) => r.classList.toggle("active", +r.dataset.i === i));
    drawRadar(1, demandState);
    playChime(demandState[i]); // audio feedback / sonification
    const s = APP_DATA.skills[i];
    toast(`${s.name}: you ${s.level} · market ${demandState[i]}`);
  }

  function updateSkillBars() {
    $$(".skill-row").forEach((row, i) => {
      row.querySelector("[data-demand]").textContent = demandState[i];
      row.querySelector("[data-dbar]").style.width = demandState[i] + "%";
    });
  }

  function bindRadar() {
    buildSkillList();
    radarCanvas.onclick = (e) => {
      const rect = radarCanvas.getBoundingClientRect();
      const { w, h } = getCtx(radarCanvas);
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const a = Math.atan2(my - (h / 2 + 4), mx - w / 2);
      let best = 0,
        bd = 99;
      for (let i = 0; i < N; i++) {
        const d = Math.abs(Math.atan2(Math.sin(a - angleOf(i)), Math.cos(a - angleOf(i))));
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      selectSkill(best);
    };

    let applied = false;
    forecastBtn.onclick = () => {
      if (applied) return;
      applied = true;
      playRisingTone();
      const start = demandState.slice();
      const targets = APP_DATA.skills.map((s) => s.forecast);
      animate(800, (t) => {
        for (let i = 0; i < N; i++) demandState[i] = Math.round(start[i] + (targets[i] - start[i]) * t);
        drawRadar(1, demandState);
        updateSkillBars();
      });
      forecastBtn.querySelector("span").textContent = "Forecast applied";
      forecastBtn.disabled = true;
      toast(APP_DATA.forecast.headline, 3200);
    };
  }

  /* ========================================================================
   * Demo script overlay
   * ======================================================================*/
  function bindDemo() {
    demoList.innerHTML = APP_DATA.demoScript.map((s) => `<li>${s}</li>`).join("");
    demoList.querySelectorAll("li").forEach((li, i) => {
      li.onclick = () => {
        demoOverlay.hidden = true;
        showScreen("gigs");
        searchInput.value = APP_DATA.demoScript[i];
        toast("Loaded into search — tap Search or the mic.");
      };
    });
    demoBtn.onclick = () => (demoOverlay.hidden = false);
    demoClose.onclick = () => (demoOverlay.hidden = true);
    demoOverlay.onclick = (e) => {
      if (e.target === demoOverlay) demoOverlay.hidden = true;
    };
  }

  /* ========================================================================
   * Service worker (only in a secure context; silent no-op on file://)
   * ======================================================================*/
  function registerSW() {
    if ("serviceWorker" in navigator && location.protocol !== "file:" && SECURE) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  /* ========================================================================
   * Init
   * ======================================================================*/
  // Canvas buffer size must track the CSS box. A ResizeObserver re-sizes each
  // canvas whenever its layout box changes — initial paint, font reflow, screen
  // switch, window resize — which is robust to first-load timing where
  // clientWidth can briefly read the wrong value before layout settles.
  function setupCanvasObservers() {
    const observe = (canvas, cssH, redraw) => {
      if (typeof ResizeObserver === "undefined") {
        sizeCanvas(canvas, cssH);
        redraw();
        return;
      }
      let lastW = 0;
      new ResizeObserver(() => {
        const w = canvas.clientWidth;
        if (w > 0 && w !== lastW) {
          lastW = w;
          sizeCanvas(canvas, cssH);
          redraw();
        }
      }).observe(canvas);
    };
    observe(eqCanvas, 84, () => {
      if (!eqRAF) drawEqIdle();
    });
    observe(waveCanvas, 96, () => {
      if (!waveRAF) drawWaveIdle();
    });
    observe(radarCanvas, 300, () => drawRadar(1, demandState));
  }

  function init() {
    window.__SL_VER = 2; // build marker (verification only)
    // hydrate static copy from data.js (single source of truth)
    $("#courseTitle").textContent = APP_DATA.lesson.title;
    $("#personaName").textContent = APP_DATA.persona.name;
    $("#pilotBannerText").textContent = APP_DATA.pilot.banner;
    $("#forecastDisclaimer").textContent = APP_DATA.forecast.disclaimer;

    buildTranscript("en");
    bindNav();
    bindLearn();
    bindSearch();
    bindRadar();
    bindDemo();

    if (TTS_OK) {
      loadVoices();
      speechSynthesis.onvoiceschanged = loadVoices; // voices load asynchronously
    }

    renderApiChip("learn");
    setupCanvasObservers();

    registerSW();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
