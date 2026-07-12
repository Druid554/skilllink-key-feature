/* ============================================================================
 * data.js — SkillLink Voice & Visual Accessibility Suite
 * Mock data only. No network, no backend. Everything is hard-coded here so the
 * prototype runs fully offline (file:// or localhost).
 *
 * Exposed as a single global `APP_DATA` (plain <script>, not a module) so that
 * app.js can read it directly.
 * ==========================================================================*/

const APP_DATA = {
  /* Primary persona used across all three screens (keeps the feature coherent) */
  persona: {
    name: "Amirah Zulkifli",
    role: "Aspiring social-media designer",
    location: "Klang Valley",
    availability: "Part-time",
    segment: "B40",
  },

  /* Pilot framing — the local organisation this feature is built for */
  pilot: {
    org: "University Career Centre",
    banner: "University Career Centre · SkillLink Accessibility Pilot",
  },

  /* --------------------------------------------------------------------------
   * Screen 1 — lesson transcript, read aloud by the Web Speech API.
   * Three language versions so the EN / Bahasa Malaysia / 中文 toggle can switch
   * BOTH the spoken voice AND the on-screen text. Each is an array of paragraphs;
   * app.js splits them into per-word (per-character for 中文) <span>s for
   * boundary-event highlighting.
   * ------------------------------------------------------------------------*/
  lesson: {
    title: "Mobile Design Basics — Lesson 3: Canva poster layout",
    provider: "SOLS Foundation",
    lessonNo: 3,
    transcript: {
      en: [
        "Welcome to Lesson 3. Today we design a simple poster in Canva. A good poster guides the eye in a clear order, and we call this visual hierarchy. The most important message should be the largest and the boldest, so a viewer understands it within three seconds.",
        "Start with one focal point. This is the single element you want people to notice first, usually the headline or a key image. Make it big, give it space, and let everything else support it. If two things shout at once, the poster feels noisy and the message gets lost.",
        "Contrast makes the focal point stand out. Pair a dark, heavy title against a light background, or place a bright brand colour next to calm neutral tones. Contrast is not only colour; it is also size, weight, and shape. Strong contrast helps readers with low vision and reads well on small phone screens.",
        "Finally, use spacing to keep the layout calm. Group related items together and leave generous empty space, called white space, around them. Even margins and consistent gaps make a poster feel trustworthy and easy to scan. Save your work, export as PNG, and you are ready to share.",
      ],
      ms: [
        "Selamat datang ke Pelajaran 3. Hari ini kita reka satu poster ringkas dalam Canva. Poster yang baik memandu mata dalam susunan yang jelas, dan kita panggil ini hierarki visual. Mesej paling penting perlu paling besar dan paling tebal, supaya penonton faham dalam masa tiga saat.",
        "Mulakan dengan satu titik fokus. Ini elemen tunggal yang anda mahu orang perasan dahulu, biasanya tajuk utama atau imej penting. Jadikan ia besar, beri ruang, dan biar yang lain menyokongnya. Jika dua perkara menjerit serentak, poster jadi bising dan mesej hilang.",
        "Kontras menjadikan titik fokus menonjol. Padankan tajuk gelap dan tebal dengan latar belakang cerah, atau letak warna jenama terang di sebelah warna neutral yang tenang. Kontras bukan sahaja warna; ia juga saiz, berat, dan bentuk. Kontras kuat membantu pembaca berpenglihatan rendah dan jelas di skrin telefon kecil.",
        "Akhir sekali, guna ruang untuk mengekalkan susun atur yang tenang. Kumpulkan item berkaitan bersama dan tinggalkan ruang kosong yang luas, dipanggil ruang putih, di sekelilingnya. Margin sekata dan jarak konsisten menjadikan poster terasa boleh dipercayai dan mudah diimbas. Simpan kerja anda, eksport sebagai PNG, dan anda sedia untuk berkongsi.",
      ],
      zh: [
        "欢迎来到第三课。今天我们用 Canva 设计一张简单的海报。好的海报会按清晰的顺序引导视线,我们称之为视觉层次。最重要的信息应该最大、最醒目,让观看者在三秒内就能理解。",
        "先确定一个视觉焦点。它是你希望人们最先注意到的那个元素,通常是标题或一张关键图片。把它放大、留出空间,让其余元素为它服务。如果两个元素同时抢眼,海报就会显得杂乱,信息也会被淹没。",
        "对比能让焦点更突出。让深色、粗重的标题搭配浅色背景,或把明亮的品牌色放在沉静的中性色旁边。对比不只是颜色,也包括大小、粗细和形状。强对比能帮助低视力的读者,在小小的手机屏幕上也清晰易读。",
        "最后,用间距让版面保持从容。把相关的元素归为一组,并在它们周围留出充足的空白,这被称为留白。均匀的边距和一致的间隔会让海报显得可信、易于浏览。保存你的作品,导出为 PNG,就可以分享了。",
      ],
    },
  },

  /* --------------------------------------------------------------------------
   * Screen 1 (AI Support panel) — the AI-generated learning path, read aloud by
   * the same Web Speech + highlight engine as the lesson (EN / BM / 中文).
   * ------------------------------------------------------------------------*/
  learningPath: {
    title: "Your AI learning path — social-media design",
    provider: "AI Support",
    transcript: {
      en: [
        "This is your AI learning path. Based on your goal to become a social-media designer and your low-data connection, the assistant has arranged three steps you can finish on a phone, mostly offline.",
        "Step one is Mobile Design Basics from SOLS Foundation, which you have already started. It teaches poster layout and visual hierarchy, and earns your first verified badge.",
        "Step two unlocks short-form video once that badge is earned, because demand for entry-level social design is rising. Step three applies for a beginner-safe paid gig, so your learning turns into real, verified work.",
      ],
      ms: [
        "Ini laluan pembelajaran AI anda. Berdasarkan matlamat anda untuk menjadi pereka media sosial dan sambungan data rendah anda, pembantu telah menyusun tiga langkah yang boleh anda siapkan pada telefon, kebanyakannya di luar talian.",
        "Langkah pertama ialah Asas Reka Bentuk Mudah Alih daripada SOLS Foundation, yang sudah anda mulakan. Ia mengajar susun atur poster dan hierarki visual, dan memberikan lencana disahkan pertama anda.",
        "Langkah kedua membuka video bentuk pendek setelah lencana itu diperoleh, kerana permintaan untuk reka bentuk sosial peringkat permulaan semakin meningkat. Langkah ketiga memohon kerja bergaji mesra pemula, supaya pembelajaran anda bertukar menjadi kerja sebenar yang disahkan.",
      ],
      zh: [
        "这是你的 AI 学习路径。根据你想成为社交媒体设计师的目标,以及你流量有限的网络,助手为你安排了三个步骤,大多可以在手机上离线完成。",
        "第一步是 SOLS Foundation 的《移动设计基础》,你已经开始学了。它教海报排版和视觉层次,并帮你拿到第一枚已验证徽章。",
        "第二步在你拿到徽章后解锁短视频,因为入门级社交设计的市场需求正在上升。第三步申请一份对新手友好的有偿工作,让你的学习变成真实、可验证的工作。",
      ],
    },
  },

  /* --------------------------------------------------------------------------
   * Screen 2 — gig dataset for the voice/text search.
   * Spread across design / writing / data-entry / video so the NLP-style
   * matcher has real range to rank over.
   * ------------------------------------------------------------------------*/
  gigs: [
    { id: 1, title: "Cafe social post design", org: "KitaKopi Cafe", location: "Petaling Jaya", pay: 35, tags: ["graphic design", "canva", "social media", "poster"], beginnerSafe: true, deadlineDays: 2, category: "design" },
    { id: 2, title: "Translate product captions EN to BM", org: "BumiCraft", location: "Remote", pay: 40, tags: ["translation", "english", "malay", "writing"], beginnerSafe: true, deadlineDays: 3, category: "writing" },
    { id: 3, title: "Event poster for campus fair", org: "University Career Centre", location: "On-campus", pay: 50, tags: ["graphic design", "poster", "canva", "event"], beginnerSafe: true, deadlineDays: 4, category: "design" },
    { id: 4, title: "Instagram Reels for food stall", org: "Nasi Lemak Antarabangsa", location: "Shah Alam", pay: 60, tags: ["short-form video", "video editing", "social media", "reels"], beginnerSafe: false, deadlineDays: 5, category: "video" },
    { id: 5, title: "Product data entry for online store", org: "BorongMurah", location: "Remote", pay: 30, tags: ["data entry", "spreadsheet", "excel", "admin"], beginnerSafe: true, deadlineDays: 2, category: "data-entry" },
    { id: 6, title: "Write five product descriptions", org: "Tania Skincare", location: "Remote", pay: 45, tags: ["copywriting", "writing", "english", "marketing"], beginnerSafe: true, deadlineDays: 3, category: "writing" },
    { id: 7, title: "Festive sale banner set", org: "Pasar Digital", location: "Kuala Lumpur", pay: 55, tags: ["graphic design", "banner", "canva", "social media"], beginnerSafe: true, deadlineDays: 4, category: "design" },
    { id: 8, title: "Short explainer video captions", org: "EduBijak", location: "Remote", pay: 48, tags: ["short-form video", "captions", "translation", "video editing"], beginnerSafe: false, deadlineDays: 6, category: "video" },
  ],

  /* --------------------------------------------------------------------------
   * Screen 3 — skill vs market-demand data for the Canvas radar chart.
   * level  = persona's current self-rated skill (0-100)
   * demand = current market demand (0-100)
   * forecast = projected demand after the 90-day forecast button (0-100)
   * ------------------------------------------------------------------------*/
  skills: [
    { name: "Social Media Design", short: "Social", level: 70, demand: 85, forecast: 97 },
    { name: "Graphic Design", short: "Graphic", level: 65, demand: 72, forecast: 79 },
    { name: "Short-form Video", short: "Video", level: 30, demand: 68, forecast: 84 },
    { name: "Copywriting", short: "Copy", level: 45, demand: 49, forecast: 53 },
    { name: "Data Entry", short: "Data", level: 60, demand: 36, forecast: 31 },
    { name: "Translation", short: "Translate", level: 55, demand: 44, forecast: 48 },
  ],

  forecast: {
    headline: "Entry-level social design demand +18% (90 days)",
    disclaimer: "Forecast is an illustrative estimate from past gig trends, not a guarantee.",
  },

  /* Three example utterances for the "Demo script" rehearsal overlay */
  demoScript: [
    "Find a design gig in Petaling Jaya",
    "I want a beginner writing job, remote",
    "Show me video editing gigs",
  ],
};
