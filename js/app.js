/* =============================================================
   «معاً نقرأ» — منطق التطبيق
   ============================================================= */
(function () {
  'use strict';

  /* ---------------- التخزين ---------------- */
  const KEY = 'qiraat_kids_v1';
  const DEFAULT_STATE = {
    lettersSeen: [],
    lessons: {},
    badges: [],
    stars: 0,
    spelling: 0,
    sentences: 0,
    passages: [],
    games: {},
    name: '',
    streak: { count: 0, last: null },
    settings: { sound: true, sfx: true, size: 100, theme: null, voice: '', rate: 0.8, online: true, onlineSet: false },
  };

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const s = JSON.parse(raw);
      return Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), s, {
        settings: Object.assign({}, DEFAULT_STATE.settings, s.settings || {}),
        streak: Object.assign({}, DEFAULT_STATE.streak, s.streak || {}),
      });
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* لا شيء */ }
  }

  /* ---------------- أدوات مساعدة ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const todayKey = () => new Date().toISOString().slice(0, 10);

  function findLesson(id) {
    for (const st of CURRICULUM) {
      for (const l of st.lessons) if (l.id === id) return { lesson: l, stage: st };
    }
    return null;
  }

  function totalLessons() { return CURRICULUM.reduce((n, s) => n + s.lessons.length, 0); }
  function doneLessons() { return Object.keys(state.lessons).filter((k) => state.lessons[k].done).length; }
  function overallPercent() {
    const t = totalLessons();
    return t ? Math.round((doneLessons() / t) * 100) : 0;
  }
  function stageProgress(stage) {
    const done = stage.lessons.filter((l) => state.lessons[l.id] && state.lessons[l.id].done).length;
    return { done, total: stage.lessons.length, pct: Math.round((done / stage.lessons.length) * 100) };
  }

  /* ---------------- الوضع الليلي / النهاري ---------------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0a1020' : '#fbf6ec');
    const btn = $('#themeToggle');
    if (btn) btn.setAttribute('aria-label', theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي');
  }
  function initTheme() {
    let t = state.settings.theme;
    if (!t) {
      t = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    applyTheme(t);
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    state.settings.theme = next;
    save();
    applyTheme(next);
  }

  /* ---------------- مشغّل الأصوات المحلّي (ملفات mp3 مرفقة) ---------------- */
  const Player = (function () {
    let current = null;       // عنصر audio الحالي
    let queue = [];           // قائمة معرّفات للاستماع المتتابع
    let qi = 0;
    const cache = {};

    function file(id) { return 'audio/' + id + '.mp3'; }

    function stop() {
      queue = []; qi = 0;
      if (current) { try { current.pause(); current.currentTime = 0; } catch (e) { } current = null; }
    }

    function playId(id, onend) {
      stop();
      if (!id) return null;
      const a = cache[id] || new Audio(file(id));
      cache[id] = a;
      a.currentTime = 0;
      a.play().catch(() => { /* منع المتصفح من الحجب */ });
      if (onend) a.onended = onend;
      current = a;
      return a;
    }

    function playSeq(ids) {
      stop();
      queue = ids.slice(); qi = 0;
      nextInSeq();
    }

    function nextInSeq() {
      if (qi >= queue.length) { current = null; return; }
      const id = queue[qi++];
      const a = cache[id] || new Audio(file(id));
      cache[id] = a;
      a.currentTime = 0;
      a.play().catch(() => { });
      a.onended = () => nextInSeq();
      current = a;
    }

    return { file, playId, playSeq, stop, has: (id) => !!(AUDIO_MAP && id) };
  })();

  /* ---------------- النطق (TTS) ---------------- */
  const Speech = {
    voices: [],
    voice: null,
    ready: false,
    warned: false,

    /* تحميل قائمة الأصوات: بعض المتصفحات لا تُظهرها إلا بعد نطق أول */
    refresh() {
      if (!('speechSynthesis' in window)) return;
      let vs = [];
      try { vs = window.speechSynthesis.getVoices() || []; } catch (e) { vs = []; }
      if (vs.length) {
        this.voices = vs;
        this.pick();
        this.ready = true;
        this.syncUI();
      }
    },

    /* اختيار الصوت: المحفوظ ← ثم أول صوت عربي ← ثم أي صوت */
    pick() {
      const saved = state.settings.voice;
      const chosen = saved && this.voices.find((v) => v.voiceURI === saved || v.name === saved);
      this.voice = chosen || this.voices.find((v) => /^ar/i.test(v.lang)) || null;
    },

    arabic() { return this.voices.filter((v) => /^ar/i.test(v.lang)); },

    /* تفعيل تلقائي للنطق الإلكتروني إن لم يوجد صوت عربي محلي ولم تتوفّر ملفات مضمّنة */
    autoOnline() {
      if (this.arabic().length) return;
      if (state.settings.onlineSet) return;
      if (typeof AUDIO_MAP !== 'undefined' && Object.keys(AUDIO_MAP).length) return;
      if (!state.settings.online) {
        state.settings.online = true;
        save();
        toast('🌐 فُعِّلَ النُّطقُ الإلكتروني حَتَّى تَعْمَلَ الأصواتُ بِدونِ صَوْتٍ عَرَبِيٍّ عَلىَ الجِهاز', true);
      }
      const sw = document.querySelector('#onlSw');
      if (sw) sw.checked = true;
    },

    init() {
      if (!('speechSynthesis' in window)) return;
      this.refresh();
      window.speechSynthesis.onvoiceschanged = () => { this.refresh(); this.autoOnline(); };
      /* خدعة إجبار المتصفح على تحميل الأصوات */
      try {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0; u.rate = 1;
        window.speechSynthesis.speak(u);
      } catch (e) { /* تجاهل */ }
      let tries = 0;
      const poll = setInterval(() => {
        this.refresh();
        if ((this.voices.length && this.arabic().length) || ++tries > 24) {
          clearInterval(poll);
          this.autoOnline();
        }
      }, 250);
      setTimeout(() => { this.refresh(); this.autoOnline(); this.syncUI(); }, 1500);
    },

    /* تحديث عناصر الواجهة المرتبطة بالصوت */
    syncUI() {
      const st = document.querySelector('#voiceStatus');
      if (st) {
        const ar = this.arabic().length;
        const local = (typeof AUDIO_MAP !== 'undefined') ? Object.keys(AUDIO_MAP).length : 0;
        st.className = 'audio-status ' + (local ? 'ok' : (ar ? 'ok' : 'warn'));
        st.innerHTML = local
          ? `✅ <b>${local}</b> مقطعاً صوتياً مضمّناً في الموقع — يعمل بلا إنترنت وبلا إعدادات`
          : (ar ? `✅ <b>${ar}</b> صوتاً عربياً متاحاً على جهازك` : '⚠️ لا يوجد صوت عربي — <a href="#" onclick="openVoiceHelp();return false;">كيف أُضيف صوت عربي؟</a>');
      }
      const sel = document.querySelector('#voiceSel');
      if (sel) this.fillVoiceSelect(sel);
    },

    fillVoiceSelect(sel) {
      if (!sel) return;
      /* نُعيد التعبئة فقط إذا تغيّر عدد الأصوات */
      if (sel.dataset.filled === String(this.voices.length)) return;
      const ar = this.arabic();
      const others = this.voices.filter((v) => !/^ar/i.test(v.lang));
      let html = '<option value="">🎯 تلقائي (أول صوت عربي)</option>';
      if (ar.length) {
        html += '<optgroup label="أصوات عربية">';
        ar.forEach((v) => { html += `<option value="${esc(v.voiceURI)}" ${state.settings.voice === v.voiceURI ? 'selected' : ''}>${esc(v.name)} — ${esc(v.lang)}</option>`; });
        html += '</optgroup>';
      }
      if (others.length) {
        html += '<optgroup label="أصوات أخرى">';
        others.forEach((v) => { html += `<option value="${esc(v.voiceURI)}" ${state.settings.voice === v.voiceURI ? 'selected' : ''}>${esc(v.name)} — ${esc(v.lang)}</option>`; });
        html += '</optgroup>';
      }
      sel.innerHTML = html;
      sel.dataset.filled = String(this.voices.length);
    },

    /* نطق احتياطي عبر الإنترنت (اختياري) عند غياب الصوت العربي */
    onlineSay(text) {
      if (!state.settings.online) return false;
      try {
        const q = encodeURIComponent(stripTashkeel(text));
        const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ar&q=' + q;
        const a = new Audio(url);
        a.volume = 1;
        a.play().catch(() => toast('⚠️ تعذَّرَ تشغيلُ النُّطقِ الإلكتروني — تحقَّقْ مِنَ الاتصال'));
        return true;
      } catch (e) { return false; }
    },

    /* تشغيل نص عبر الملفات المرفقة، أو النطق الرقمي كبديل */
    speakText(text, opts) {
      if (!state.settings.sound) return;
      if (typeof AUDIO_MAP === 'undefined') return false;
      const exact = String(text).trim();
      /* ١) مطابقةٌ تامّة (تستعمل للمقاطع: حرف + حركة) */
      let id = AUDIO_MAP[exact];
      /* ٢) مطابقةٌ بعد إزالة التشكيل (للكلمات والجُمل) */
      if (!id) id = AUDIO_MAP[stripTashkeel(exact).trim()];
      if (!id) return false;
      if (id.indexOf('seq:') === 0) {
        const seq = AUDIO_SEQ[id.slice(4)];
        if (seq && seq.length) { Player.playSeq(seq); return true; }
        return false;
      }
      Player.playId(id);
      return true;
    },

    say(text, opts) {
      if (!state.settings.sound) return;
      /* ١) الملفات المرفقة (تعمل بلا إنترنت وبلا اعتماد على أصوات الجهاز) */
      if (this.speakText(text, opts)) { Speech.stop(); return; }
      /* ٢) النطق الرقمي في المتصفح */
      if (!('speechSynthesis' in window)) { toast('😢 المتصفح لا يدعم النطق الصوتي'); return; }
      if (!this.voice) {
        this.refresh();
        if (!this.voice && !this.warned) {
          this.warned = true;
          if (state.settings.online) {
            toast('ℹ️ لا صوت عربي محلياً — يستخدَمُ النُّطقُ الإلكتروني');
          } else {
            toast('⚠️ لا يتوفّر صوتٌ عربيٌّ هنا — فعِّلِ «النُّطقَ الإلكتروني» من الإعدادات');
          }
        }
      }
      const o = opts || {};
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(stripTashkeel(text));
        u.lang = this.voice ? this.voice.lang : 'ar-SA';
        u.rate = o.rate || (state.settings.rate || 0.8);
        u.pitch = o.pitch || 1.05;
        u.volume = o.volume || 1;
        if (this.voice) u.voice = this.voice;
        window.speechSynthesis.speak(u);
      } catch (e) { /* تجاهل */ }
      if (!this.voice) this.onlineSay(text);
    },

    stop() {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      if (typeof Player !== 'undefined') Player.stop();
    }
  };

  /* ---------------- المؤثرات الصوتية (بلا ملفات) ---------------- */
  const Sfx = (function () {
    let ctx = null;
    function ac() {
      if (!ctx) {
        try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
      }
      if (ctx && ctx.state === 'suspended' && ctx.resume) ctx.resume();
      return ctx;
    }
    function tone(freq, start, dur, type, vol) {
      if (!state.settings.sfx) return;
      const c = ac(); if (!c) return;
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, c.currentTime + start);
        g.gain.setValueAtTime(0.0001, c.currentTime + start);
        g.gain.exponentialRampToValueAtTime(vol || 0.10, c.currentTime + start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
        o.connect(g); g.connect(c.destination);
        o.start(c.currentTime + start);
        o.stop(c.currentTime + start + dur + 0.05);
      } catch (e) { /* تجاهل */ }
    }
    return {
      click() { tone(620, 0, 0.05, 'triangle', 0.045); },
      correct() { tone(784, 0, 0.12, 'sine', 0.10); tone(1046, 0.10, 0.24, 'sine', 0.09); },
      wrong() { tone(233, 0, 0.16, 'sawtooth', 0.05); tone(175, 0.11, 0.22, 'sawtooth', 0.04); },
      star() { [880, 1174, 1568].forEach((f, i) => tone(f, i * 0.07, 0.18, 'sine', 0.075)); },
      finish() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.11, 0.32, 'triangle', 0.085)); },
    };
  })();

  /* ---------------- تنبيه ---------------- */
  let toastTimer = null;
  function toast(msg, win) {
    const t = $('#toast');
    t.innerHTML = msg;
    t.classList.toggle('win', !!win);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ---------------- القصاصات الملوّنة ---------------- */
  const Confetti = (function () {
    const cv = document.getElementById('confetti');
    const ctx = cv.getContext('2d');
    let parts = [], raf = null;
    const colors = ['#e3b64f', '#14b8a6', '#f76707', '#7048e9', '#f03e3e', '#40c057'];

    function resize() { cv.width = innerWidth; cv.height = innerHeight; }
    addEventListener('resize', resize); resize();

    function burst(x, y, n) {
      for (let i = 0; i < (n || 70); i++) {
        parts.push({
          x: x, y: y, vx: (Math.random() - 0.5) * 11, vy: (Math.random() - 0.85) * 11,
          w: 6 + Math.random() * 8, h: 4 + Math.random() * 8,
          c: colors[(Math.random() * colors.length) | 0], a: Math.random() * Math.PI,
          va: (Math.random() - 0.5) * 0.3,
        });
      }
      if (!raf) raf = requestAnimationFrame(loop);
    }
    function loop() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts = parts.filter((p) => p.y < cv.height + 40 && p.x > -40 && p.x < cv.width + 40);
      parts.forEach((p) => {
        p.vy += 0.28; p.x += p.vx; p.y += p.vy; p.a += p.va; p.vx *= 0.995;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.fillStyle = p.c; ctx.globalAlpha = 0.9;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (parts.length) raf = requestAnimationFrame(loop);
      else { raf = null; ctx.clearRect(0, 0, cv.width, cv.height); }
    }
    return { burst };
  })();

  function celebrate(el) {
    const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 3, width: 0 };
    Confetti.burst(r.left + (r.width || 0) / 2, r.top + 20, 80);
  }

  /* ---------------- الأوسمة ---------------- */
  function badgeProgress() {
    return {
      letters: (state.lettersSeen || []).length,
      spelling: state.spelling || 0,
      sentences: state.sentences || 0,
      passages: (state.passages || []).length,
      stars: state.stars || 0,
      lessons: doneLessons(),
    };
  }
  function checkBadges() {
    const p = badgeProgress();
    let earned = null;
    BADGES.forEach((b) => {
      if (state.badges.includes(b.id)) return;
      if ((p[b.need.type] || 0) >= b.need.n) {
        state.badges.push(b.id);
        earned = b;
      }
    });
    if (earned) {
      save();
      Sfx.star();
      setTimeout(() => toast(`🏅 أوسمة جديدة: ${earned.name}!`, true), 700);
    }
  }

  /* ---------------- سلسلة الأيام ---------------- */
  function touchStreak() {
    const k = todayKey();
    if (state.streak.last !== k) {
      const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      state.streak.count = state.streak.last === y ? (state.streak.count || 0) + 1 : 1;
      state.streak.last = k;
      save();
    }
  }

  /* =============================================================
     العرض: الرئيسية
     ============================================================= */
  function viewHome() {
    const pct = overallPercent();
    const R = 74, C = 2 * Math.PI * R;
    const offset = C - (C * pct) / 100;
    const nextStage = CURRICULUM.find((s) => stageProgress(s).pct < 100);
    const daily = PASSAGES[Math.floor(Math.random() * PASSAGES.length)];

    return `
    <div class="hero">
      <div class="hero-main">
        <h1>معاً نَقرأ <span class="gold">العَرَبِيَّة</span></h1>
        <p class="lead">مِنَ الحَرْفِ الواحِدِ… إلى قِراءَةِ المُتْقَنِ. دَرْسٌ بِدَرْسٍ، وَلَعِبٌ وَتَقْوٍى.</p>
        <div class="hero-badges">
          <span>٢٨ حَرْفاً</span><span>٩ مَراحِل</span><span>لُعَبٌ وَتَحَدِّيات</span><span>تَقْدُّمٌ يُحْفَظُ</span>
        </div>
        <div class="hero-cta">
          <button class="btn btn-gold btn-lg" onclick="go('${nextStage ? 'stage/' + nextStage.id : 'awards'}')">
            ${state.lessons && doneLessons() > 0 ? '▶︎ واصِلِ التَّعَلُّم' : '▶︎ ابْدَأْ مِنَ الصِّفْر'}
          </button>
          <button class="btn btn-ghost btn-lg" onclick="go('games')">🎮 الألْعاب</button>
          <button class="btn btn-ghost btn-lg" onclick="speakWelcome()">🔊 اسْمَعْ</button>
        </div>
        <p style="margin-top:12px;font-size:14.5px;opacity:.9;position:relative">💡 اضْغَطْ على أيِّ كَلِمَةٍ في النُّصوصِ لِتَسْمَعَها بِصَوْتٍ واضح.</p>
      </div>
      <div class="ring-card">
        <div class="ring">
          <svg width="168" height="168" viewBox="0 0 168 168">
            <circle class="track" cx="84" cy="84" r="${R}" fill="none" stroke-width="13"></circle>
            <circle class="bar" cx="84" cy="84" r="${R}" fill="none" stroke-width="13"
              stroke-dasharray="${C}" stroke-dashoffset="${offset}"></circle>
          </svg>
          <div class="val"><span dir="ltr">${AR_DIGITS(pct)}%</span><small>مِنَ المَنْهَج</small></div>
        </div>
        <div class="ring-stats">
          <div><i>نُجُوم</i>${AR_DIGITS(state.stars)} ⭐</div>
          <div><i>أَوْسَمَة</i>${AR_DIGITS(state.badges.length)} 🏅</div>
          <div><i>أَيّام</i>${AR_DIGITS(state.streak.count || 0)} 🔥</div>
        </div>
      </div>
    </div>

    <div class="sec-title"><h2>مَراحِلُ التَّعَلُّم</h2><div class="line"></div>
      <a class="more" href="#/settings">⚙︎ الإِعْدادات</a></div>
    <div class="stages">
      ${CURRICULUM.map((s) => {
        const pr = stageProgress(s);
        return `
        <button class="stage-card ${pr.pct === 100 ? 'done' : ''}" onclick="go('stage/${s.id}')">
          <div class="sc-head">
            <div class="sc-ico">${s.icon}</div>
            <div>
              <h3>${esc(s.title)}</h3>
              <div class="sc-sub">${esc(s.subtitle)}</div>
            </div>
          </div>
          <p>${esc(s.desc)}</p>
          <div class="bar ${pr.pct === 100 ? 'gold' : ''}"><i style="width:${pr.pct}%"></i></div>
          <div class="sc-foot">
            <span>${AR_DIGITS(pr.done)} / ${AR_DIGITS(pr.total)} دَرْس</span>
            <b>${AR_DIGITS(pr.pct)}%</b>
          </div>
        </button>`;
      }).join('')}
    </div>

    <div class="sec-title"><h2>كَيْفَ نَتَعَلَّم؟</h2><div class="line"></div></div>
    <div class="stages">
      ${[
        { i: '👂', t: 'نَسْتَمِعُ', d: 'نَسْمَعُ الحَرْفَ وَالكَلِمَةَ أوّلاً، ثُمَّ نُعاوِدُ بِالصَّوْتِ وَالكِتابَةِ.' },
        { i: '👀', t: 'نَنْظُرُ', d: 'نُشاهِدُ الشَّكْلَ في الكَلِمَةِ: في أَوَّلِها أَوْ وَسَطِها أَوْ آخِرِها.' },
        { i: '🗣️', t: 'نَنْطِقُ', d: 'نُنْطِقُ الكَلِمَةَ جِهْراً بِلا تَقَلُّبِ اللِّسان.' },
        { i: '✍️', t: 'نَكْتُبُ', d: 'نَبْنِي الكَلِمَةَ حَرْفاً حَرْفاً حَتَّى تَصِيرَ مَلْكاً لِنا.' },
      ].map((s) => `
        <div class="stage-card" style="cursor:default">
          <div class="sc-head"><div class="sc-ico">${s.i}</div><h3>${s.t}</h3></div>
          <p>${s.d}</p>
        </div>`).join('')}
    </div>

    <div class="sec-title"><h2>نَصُّ اليَوْم</h2><div class="line"></div>
      <a class="more" href="#/lesson/s9l1">📜 كُلُّ النُّصوص</a></div>
    <div class="passage">
      <h4>${daily.emoji} ${esc(daily.title)} <span class="p-level">${esc(daily.level)}</span></h4>
      <div class="p-text">${daily.text.split(' ').map((w) => `<span class="w" onclick="sayWord(this)">${w}</span>`).join(' ')}</div>
      <div class="p-actions">
        <button class="btn btn-primary" onclick="say('${esc(daily.text)}')">🔊 اسْتَمِعْ</button>
        <button class="btn" onclick="go('lesson/s9l1')">📖 اِقْرَأِ النَّصَّ</button>
      </div>
    </div>`;
  }

  /* =============================================================
     العرض: المرحلة
     ============================================================= */
  function viewStage(stageId) {
    const st = CURRICULUM.find((s) => s.id === stageId);
    if (!st) { go(''); return ''; }
    const pr = stageProgress(st);
    return `
    <div class="crumb"><a href="#/">الرئيسِيَّة</a><span class="sep">›</span><span>${esc(st.title)}</span></div>
    <div class="page-head">
      <div class="ph-ico">${st.icon}</div>
      <div>
        <h1>${esc(st.title)}</h1>
        <p>${esc(st.desc)}</p>
      </div>
      <div class="ph-right">
        <div style="text-align:center">
          <div class="bar ${pr.pct === 100 ? 'gold' : ''}" style="width:150px"><i style="width:${pr.pct}%"></i></div>
          <small style="color:var(--muted);font-size:12.5px">${AR_DIGITS(pr.done)} من ${AR_DIGITS(pr.total)}</small>
        </div>
      </div>
    </div>
    <div class="lesson-list">
      ${st.lessons.map((l) => {
        const rec = state.lessons[l.id];
        return `
        <button class="lesson-row ${rec && rec.done ? 'done' : ''}" onclick="go('lesson/${l.id}')">
          <div class="lr-ico">${l.icon || '📘'}</div>
          <div>
            <h4>${esc(l.title)}</h4>
            <p>${esc(l.desc || '')}</p>
          </div>
          <div class="lr-right">
            ${rec && rec.done ? `<span class="stars-mini">${'★'.repeat(rec.stars)}${'☆'.repeat(Math.max(0, 3 - rec.stars))}</span>` : ''}
            <span class="lr-go">←</span>
          </div>
        </button>`;
      }).join('')}
    </div>
    <div style="height:26px"></div>`;
  }

  /* =============================================================
     العرض: الدرس
     ============================================================= */
  function viewLesson(lessonId) {
    const found = findLesson(lessonId);
    if (!found) { go(''); return ''; }
    const { lesson, stage } = found;
    let body = '';
    if (lesson.type === 'gallery') body = renderGallery(lesson);
    else if (lesson.type === 'spelling') body = renderSpelling(lesson);
    else if (lesson.type === 'passage') body = renderPassageLesson(lesson);
    const bodyHtml = body ? `<div class="lesson-card" id="lessonBody">${body}</div>` : '<div id="lessonBody"></div>';

    return `
    <div class="crumb">
      <a href="#/">الرئيسِيَّة</a><span class="sep">›</span>
      <a href="#/stage/${stage.id}">${esc(stage.title)}</a><span class="sep">›</span>
      <span>${esc(lesson.title)}</span>
    </div>
    <div class="page-head">
      <div class="ph-ico">${lesson.icon || stage.icon}</div>
      <div>
        <h1>${esc(lesson.title)}</h1>
        <p>${esc(lesson.desc || '')}</p>
      </div>
      <div class="ph-right"><button class="btn" onclick="go('stage/${stage.id}')">↩︎ رُجوع</button></div>
    </div>
    ${bodyHtml}
    <div id="quizArea"></div>
    <div style="height:30px"></div>`;
  }

  /* ---------------- المعرض ---------------- */
  function renderGallery(lesson) {
    if (lesson.kind === 'letter') {
      return `<h3>الحُروفُ الثَّمانيةُ وَالعِشْرِون</h3>
      <p class="lc-sub">اضْغَطْ عَلى الكُرتِ لِتَنْظُرَ الحَرْفَ وَاسْمَهُ وَصَوْتَهُ، أو اضْغَطْ 🔊 لِتَسْمَعَهُ.</p>
      <div class="gallery">
        ${LETTERS.map((L) => `
          <button class="gcard" onclick="openLetter('${L.ch}')">
            <span class="gc-sound" onclick="event.stopPropagation();say('${esc(L.name)}')">🔊</span>
            <div class="gc-big">${L.ch}</div>
            <div class="gc-name">${esc(L.name)}</div>
            <div class="gc-emoji">${L.emoji}</div>
            <div class="gc-sub">${esc(L.word)}</div>
          </button>`).join('')}
      </div>`;
    }
    if (lesson.kind === 'forms') {
      return `<h3>شَكْلُ الحَرْفِ في أَرْبَعَةِ مَوَاضِع</h3>
      <p class="lc-sub">مُنْفَصٌ (مُفْرَد) ← في أَوَّلِ الكَلِمَةِ ← في وَسَطِها ← في آخِرِها.</p>
      <div class="gallery">
        ${LETTERS.map((L) => `
          <button class="gcard" onclick="openLetter('${L.ch}')">
            <div class="gc-big">${L.ch}</div>
            <div class="gc-name">${esc(L.name)}</div>
            <div class="gc-forms">
              <span>${L.forms.iso}</span><span>${L.forms.init}</span><span>${L.forms.med}</span><span>${L.forms.fin}</span>
            </div>
          </button>`).join('')}
      </div>`;
    }
    if (lesson.kind === 'harakat') {
      return `<h3>الحَرَكاتُ الخَمْس</h3>
      <p class="lc-sub">الحَرَكَةُ هِيَ نَفَسُ الصَّوْتِ — بِها تَتَشَكَّلُ الكَلِمَة.</p>
      <div class="gallery">
        ${HARAKAT.map((h) => `
          <button class="gcard" onclick="openHarakat('${h.mark}')">
            <div class="gc-big" style="color:${h.color}">${h.mark}</div>
            <div class="gc-name">${esc(h.name)}</div>
            <div class="gc-sub"><span class="ar">${esc(h.ex)}</span> · ${esc(h.exWord)}</div>
          </button>`).join('')}
      </div>`;
    }
    if (lesson.kind === 'word') {
      return `<h3>كَلِماتٌ صَغيرَة</h3>
      <p class="lc-sub">كُلِّ الكُرْتاتِ مَعَ مَعْناها — اضْغَطْ 🔊 لِتَسْمَعَ الكَلِمَة.</p>
      <div class="gallery">
        ${WORDS.map((w) => `
          <button class="gcard" onclick="openWord('${esc(w.w)}')">
            <span class="gc-sound" onclick="event.stopPropagation();say('${esc(w.w)}')">🔊</span>
            <div class="gc-emoji">${w.e}</div>
            <div class="gc-big" style="font-size:32px">${esc(w.w)}</div>
            <div class="gc-sub">${esc(w.m)}</div>
          </button>`).join('')}
      </div>`;
    }
    if (lesson.kind === 'madd' || lesson.kind === 'missing') {
      const groups = lesson.kind === 'madd' ? MADD : MISSING;
      return `<h3>${lesson.kind === 'madd' ? 'المُدُود' : 'الحُروفُ النّاقِصَة'}</h3>
      <p class="lc-sub">اضْغَطْ على الكَلِمَةِ لِتَسْمَعَها وَتَتَعَلَّمَ قاعِدَتَها.</p>
      ${groups.map((g) => `
        <div class="passage">
          <h4><span style="font-family:var(--font-read);font-size:26px;color:${g.color}">${g.key}</span> ${esc(g.name)}</h4>
          <p style="color:var(--muted);font-size:14.5px;margin:4px 0 8px">${esc(g.rule)}</p>
          <div class="gallery">
            ${g.words.map((w) => `
              <button class="gcard" onclick="say('${esc(w.w)}')">
                <div class="gc-emoji">${w.e}</div>
                <div class="gc-big" style="font-size:30px">${esc(w.w)}</div>
                <div class="gc-sub">${esc(w.m)}</div>
              </button>`).join('')}
          </div>
        </div>`).join('')}`;
    }
    return '';
  }

  /* ---------------- نوافذ التفاصيل ---------------- */
  function openModal(html) {
    const m = $('#modal');
    m.innerHTML = `<div class="backdrop" onclick="closeModal()"></div><div class="box">
      <button class="close" onclick="closeModal()">✕</button>${html}</div>`;
    m.classList.add('open');
  }
  function closeModal() { $('#modal').classList.remove('open'); Speech.stop(); }

  function openLetter(ch) {
    const L = LETTERS.find((x) => x.ch === ch);
    if (!L) return;
    if (!state.lettersSeen.includes(L.ch)) { state.lettersSeen.push(L.ch); save(); checkBadges(); }
    openModal(`
      <div class="letter-hero">
        <div class="lh-big">${L.ch}</div>
        <div class="lh-name">${esc(L.name)}</div>
        <div class="lh-word">${L.emoji} ${esc(L.word)}</div>
      </div>
      <div class="forms-grid">
        ${POSITIONS.map((p) => `<div><div class="fg-ch">${L.forms[p.key]}</div><div class="fg-lbl">${esc(p.name)}</div></div>`).join('')}
      </div>
      <div class="info-row"><div class="k">الاسْم</div><div class="v">${esc(L.name)}</div></div>
      <div class="info-row"><div class="k">مَثال</div><div class="v">${esc(L.word)} ${L.emoji} — ${esc(L.meaning)}</div></div>
      ${Object.keys(L.ctx || {}).length ? `<div class="info-row"><div class="k">في الكَلِمَة</div><div class="v">${Object.keys(L.ctx).map((k) => esc(L.ctx[k])).join(' &nbsp;•&nbsp; ')}</div></div>` : ''}
      ${L.noJoin ? `<div class="note-box">⚠️ هَذا الحَرْفُ لا يَتَّصِلُ بِما بَعْدَهُ مِنَ اليَمينِ — يُنطَقُ وَحْدَهُ.</div>` : ''}
      <div style="display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="say('${esc(L.name)}')">🔊 اسْمُ الحَرْف</button>
        <button class="btn" onclick="say('${esc(L.word)}')">🗣️ نُطْقُ الكَلِمَة</button>
      </div>`);
  }

  function openHarakat(mark) {
    const h = HARAKAT.find((x) => x.mark === mark);
    if (!h) return;
    openModal(`
      <h3><span style="font-family:var(--font-read);color:${h.color};font-size:32px">${h.mark}</span> ${esc(h.name)}</h3>
      <div class="letter-hero" style="background:var(--grad-brand)">
        <div class="lh-big">${esc(h.ex)}</div>
        <div class="lh-name">${esc(h.exWord)}</div>
      </div>
      <div class="info-row"><div class="k">القاعِدَة</div><div class="v" style="font-family:var(--font-ui);font-size:16px">${esc(h.desc)}</div></div>
      <div style="text-align:center;margin-top:14px">
        <button class="btn btn-primary" onclick="say('${esc(h.exWord)}')">🔊 اسْتَمِعْ</button>
      </div>`);
  }

  function openWord(w) {
    const item = WORDS.find((x) => x.w === w);
    if (!item) return;
    openModal(`
      <div class="letter-hero">
        <div class="lh-emoji">${item.e}</div>
        <div class="lh-big" style="font-size:44px">${esc(item.w)}</div>
        <div class="lh-name">${esc(item.m)}</div>
      </div>
      <div style="text-align:center"><button class="btn btn-primary" onclick="say('${esc(item.w)}')">🔊 اسْتَمِعْ</button></div>`);
  }

  /* =============================================================
     مُشغّل الاختيار من متعدد
     ============================================================= */
  function startQuiz(questions, meta) {
    meta = meta || {};
    const area = $('#quizArea');
    if (!area) return;
    let idx = 0, correct = 0, locked = false;

    function render() {
      if (idx >= questions.length) { finish(); return; }
      const q = questions[idx];
      area.innerHTML = `
        <div class="lesson-card">
          <div class="quiz-top">
            <span class="qcount">سؤال ${AR_DIGITS(idx + 1)} من ${AR_DIGITS(questions.length)}</span>
            <div class="bar ${meta.timed ? 'gold' : ''}"><i style="width:${Math.round(((idx + 1) / questions.length) * 100)}%"></i></div>
            <span class="score-pill">⭐ ${AR_DIGITS(correct)}</span>
          </div>
          <div class="qprompt">
            <div class="qtext">${q.prompt}</div>
            <div class="qbig ${q.bigClass || ''}">${q.big}</div>
            ${q.speak ? `<button class="speak-btn" id="speakBtn" onclick="say('${esc(q.speak)}')">🔊 اسْمَعْ</button>` : ''}
            <div class="options">
              ${q.options.map((o, i) => `<button class="opt" data-i="${i}">${o}</button>`).join('')}
            </div>
          </div>
          <div class="feedback" id="fb"></div>
          <div class="quiz-actions" id="qActions"></div>
        </div>`;

      const btns = $$('.opt', area);
      btns.forEach((b) => b.addEventListener('click', () => choose(parseInt(b.dataset.i, 10))));

      function choose(i) {
        if (locked) return;
        locked = true;
        const ok = i === q.answer;
        btns.forEach((b, k) => {
          b.disabled = true;
          if (k === q.answer) b.classList.add('correct');
        });
        const fb = $('#fb');
        if (ok) {
          correct++;
          Sfx.correct();
          fb.className = 'feedback ok show';
          fb.innerHTML = `<span>🎉</span><div>إجابةٌ صَحيحَة! <span class="fb-hint">${q.hint ? esc(q.hint) : ''}</span></div>`;
          celebrate(btns[i]);
        } else {
          btns[i].classList.add('wrong');
          Sfx.wrong();
          fb.className = 'feedback no show';
          fb.innerHTML = `<span>💪</span><div>لَيْسَ بِهٰذَا مَطْلوب. الصَّحيح: <b class="ar">${q.options[q.answer]}</b>
            <span class="fb-hint">${q.hint ? esc(q.hint) : ''}</span></div>`;
        }
        $('#qActions').innerHTML = `<button class="btn btn-primary btn-lg" onclick="nextQuestion()">
          ${idx === questions.length - 1 ? '🏁 أَنْهِ الدَّرْس' : 'التَّالي ←'}</button>`;
        if (meta.onAnswer) meta.onAnswer(ok);
      }

      function nextQ() {
        idx++; locked = false; render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      if (q.autoSpeak) setTimeout(() => { const b = $('#speakBtn'); if (b) { say(q.speak); b.classList.add('playing'); setTimeout(() => b.classList.remove('playing'), 1600); } }, 350);
      if (meta.onRender) meta.onRender(q);
      area._next = nextQ;
    }

    function finish() {
      const total = questions.length;
      const pct = Math.round((correct / total) * 100);
      let stars = pct >= 90 ? 3 : pct >= 60 ? 2 : pct >= 30 ? 1 : 0;
      if (stars === 0 && correct > 0) stars = 1;
      let msg = pct >= 90 ? 'مُمْتَاز! أَنْتَ قارِئٌ ماهر' : pct >= 60 ? 'جَيّدٌ جِدّاً! وَاصِلْ' : pct >= 30 ? 'أَحْسَنْتَ، تَدَرَّبْ أَكْثَر' : 'لا بَأْس، سَنُعيدُ مَعاً';
      area.innerHTML = `
        <div class="lesson-card result">
          <div class="r-emoji">${pct >= 90 ? '🏆' : pct >= 60 ? '🎉' : '🌱'}</div>
          <h2>${msg}</h2>
          <div class="r-stars">${[0, 1, 2, 3, 4].map((i) => `<span>${i < stars ? '⭐' : '☆'}</span>`).join('')}</div>
          <div class="r-grid">
            <div><b>${AR_DIGITS(correct)}</b><small>إجابةٌ صَحيحَة</small></div>
            <div><b>${AR_DIGITS(total - correct)}</b><small>إجابةٌ خاطِئَة</small></div>
            <div><b>${AR_DIGITS(pct)}%</b><small>النِّتِيجَة</small></div>
          </div>
          <div class="quiz-actions">
            <button class="btn btn-primary" onclick="restartQuiz()">🔄 إِعادَة</button>
            <button class="btn" onclick="go('${meta.back || ''}')">↩︎ رُجوع</button>
          </div>
        </div>`;
      if (meta.onFinish) meta.onFinish(correct, total, stars);
      Sfx.finish();
      celebrate();
    }

    render();
  }

  window.restartQuiz = function () {
    const area = $('#quizArea');
    if (area && area._restart) area._restart();
  };

  window.nextQuestion = function () {
    const area = document.querySelector('#quizArea');
    if (area && area._next) area._next();
  };

  /* =============================================================
     تركيب الكلمة
     ============================================================= */
  function renderSpelling(lesson, opts) {
    opts = opts || {};
    const isWord = lesson.kind !== 'syllable';
    const pool = isWord ? WORDS.map((w) => w.w) : ['بَ', 'بِ', 'بُ', 'بْ', 'تَ', 'تِ', 'سَ', 'سِ', 'كَ', 'كُ', 'مَ', 'مِ'];
    let current = null, tiles = [], filled = 0, checked = false;

    return `
    <div class="lesson-card spell-box" id="spellBox">
      <h3>${isWord ? 'ابْنِ الكَلِمَة' : 'ابْنِ المُقاطِع'}</h3>
      <p class="lc-sub" id="spellHint">اضْغَطْ على الحُروفِ بالترتيبِ لِتَبْنِيَ الكَلِمَة.</p>
      <div class="spell-target" id="spellTarget"></div>
      <div class="tiles" id="spellTiles"></div>
      <div class="quiz-actions">
        <button class="btn btn-primary" onclick="checkSpell()">✅ تَحَقَّقْ</button>
        <button class="btn" onclick="resetSpell()">🔄 مِنَ جديد</button>
        <button class="btn btn-ghost" id="spellSpeak" onclick="sayCurrent()">🔊 اسْمَعْ</button>
      </div>
    </div>`;
  }

  function spellNext(pool) {
    const box = $('#spellBox');
    if (!box) return;
    const cur = pickWord(pool);
    const target = cur.plain;
    const letters = target.split('');
    const shuffled = letters.map((l, i) => ({ l: l, i: i })).sort(() => Math.random() - 0.5);
    box.dataset.target = target;
    box.dataset.pool = JSON.stringify(pool);
    $('#spellTarget').innerHTML = letters.map(() => '<span></span>').join('');
    $('#spellTiles').innerHTML = shuffled.map((o) => `<button class="tile" data-c="${o.l}">${o.l}</button>`).join('');
    $$('#spellTiles .tile').forEach((t) => t.addEventListener('click', () => placeTile(t)));
    $('#spellHint').innerHTML = `المعْنى: <b class="ar">${esc(cur.w)}</b> ${cur.e || ''} — ${esc(cur.m || '')}`;
  }

  function pickWord(pool) {
    const list = Array.isArray(pool) ? pool : SIMPLE_WORDS;
    if (typeof list[0] === 'string') {
      const w = list[Math.floor(Math.random() * list.length)];
      return { w: w, plain: w, m: '', e: '' };
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  function placeTile(tile) {
    if (tile.classList.contains('used')) return;
    const target = $('#spellTarget');
    const slots = $$('#spellTarget span');
    const next = slots.find((s) => !s.dataset.letter);
    if (!next) return;
    next.dataset.letter = tile.dataset.c;
    next.textContent = tile.dataset.c;
    next.classList.add('filled');
    next.classList.remove('good', 'bad');
    tile.classList.add('used');
  }

  window.checkSpell = function () {
    const box = $('#spellBox');
    if (!box) return;
    const target = box.dataset.target || '';
    const slots = $$('#spellTarget span');
    const filled = slots.filter((s) => s.dataset.letter).length;
    if (filled < slots.length) { toast('أكمِلِ الكَلِمَةَ أوّلاً 🙂'); return; }
    const guess = slots.map((s) => s.dataset.letter).join('');
    const ok = guess === target;
    slots.forEach((s) => s.classList.remove('good', 'bad'));
    slots.forEach((s, i) => s.classList.add(guess[i] === target[i] ? 'good' : 'bad'));
    if (ok) {
      state.spelling++;
      save(); checkBadges();
      Sfx.correct();
      toast('🎉 أَحْسَنْتَ! بَنَيْتَ الكَلِمَةَ بِشِكْلِها الصَّحيح', true);
      celebrate($('#spellTiles'));
      setTimeout(() => { spellNext(JSON.parse(box.dataset.pool)); }, 1200);
    } else {
      Sfx.wrong();
      toast('💪 لَيْسَ بِهٰذَا مَطْلوب… أَعِدِ التَّحْقِقْ');
    }
  };

  window.resetSpell = function () {
    const box = $('#spellBox');
    if (!box) return;
    spellNext(JSON.parse(box.dataset.pool));
  };

  window.sayCurrent = function () {
    const box = $('#spellBox');
    if (!box) return;
    say(box.dataset.target || '');
  };

  /* =============================================================
     النصوص والجمل
     ============================================================= */
  function renderPassageLesson(lesson) {
    if (lesson.kind === 'sentences') {
      return `
      <h3>جُمَلٌ قَصيرَة</h3>
      <p class="lc-sub">اضْغَطْ على أيِّ كَلِمَةٍ لِتَسْمَعَها، ثُمَّ اقْرَأَ الجُمْلَةَ جِهْرًا ثُمَّ ضَعْ عَلامَةً.</p>
      <div class="sent-list" id="sentList">
        ${SENTENCES.map((s, i) => `
          <div class="sent-row" data-i="${i}">
            <span class="sr-check">✓</span>
            <div style="flex:1">
              <div class="sr-text">${s.t.split(' ').map((w) => `<span class="w" onclick="sayWord(this)">${w}</span>`).join(' ')}</div>
              <div class="sr-mean">${esc(s.m)}</div>
            </div>
            <button class="icon-btn" onclick="event.stopPropagation();say('${esc(s.t)}')" title="استمع">🔊</button>
            <button class="btn" onclick="event.stopPropagation();markSent(${i})">قَرَأْتُها</button>
          </div>`).join('')}
      </div>`;
    }
    // نصوص الطلاقة
    return `
    <h3>نُصوصٌ للطَّالِعَة</h3>
    <p class="lc-sub">اقْرَأِ النَّصَّ أوّلاً مُفَوَّشاً بِالحَرَكاتِ، ثُمَّ بِلا حَرَكاتٍ — وَأَجِبْ عَنِ الأَسْئِلَة.</p>
    ${PASSAGES.map((p, i) => `
      <div class="passage" id="passage-${p.id}">
        <h4>${p.emoji} ${esc(p.title)} <span class="p-level">${esc(p.level)}</span></h4>
        <div class="p-text" id="pt-${p.id}">${p.text.split(' ').map((w) => `<span class="w" onclick="sayWord(this)">${w}</span>`).join(' ')}</div>
        <div class="p-actions">
          <button class="btn btn-primary" onclick="say('${esc(p.text)}')">🔊 اسْتَمِعْ</button>
          <button class="btn" onclick="togglePlain('${p.id}')">🔁 بِلا حَرَكات</button>
          <button class="btn btn-gold" onclick="passageQuiz(${i})">📝 أَجِبْ عَنِ الأَسْئِلَة</button>
        </div>
      </div>`).join('')}`;
  }

  window.markSent = function (i) {
    const row = $$('#sentList .sent-row')[i];
    if (!row || row.classList.contains('done')) return;
    row.classList.add('done');
    state.sentences++;
    save(); checkBadges();
    toast('✅ أَحْسَنْتَ! قِرْأْتَ جُمْلَةً جَميلَةً', true);
  };

  window.togglePlain = function (id) {
    const p = PASSAGES.find((x) => x.id === id);
    const box = $('#pt-' + id);
    if (!box) return;
    if (box.dataset.mode === 'plain') {
      box.dataset.mode = 'full';
      box.classList.remove('plain');
      box.innerHTML = p.text.split(' ').map((w) => `<span class="w" onclick="sayWord(this)">${w}</span>`).join(' ');
    } else {
      box.dataset.mode = 'plain';
      box.classList.add('plain');
      box.innerHTML = p.plain.split(' ').map((w) => `<span class="w" onclick="sayWord(this)">${w}</span>`).join(' ');
    }
  };

  window.passageQuiz = function (i) {
    const p = PASSAGES[i];
    const questions = p.qs.map((q) => ({
      prompt: q.q,
      big: `<span class="ar">${esc(p.title)}</span>`,
      bigClass: 'big-word',
      options: q.options.map((o) => `<span class="ar">${esc(o)}</span>`),
      answer: q.answer,
      hint: 'عُدْ إلى النَّصِّ وَتَأَمَّلْ',
    }));
    startQuiz(questions, {
      back: 'lesson/s9l1',
      onFinish: (c, t) => {
        if (c >= Math.ceil(t * 0.6)) {
          if (!state.passages.includes(p.id)) {
            state.passages.push(p.id);
            save(); checkBadges();
          }
        }
      },
    });
  };

  /* =============================================================
     الألعاب
     ============================================================= */
  function viewGames() {
    const g = state.games;
    return `
    <div class="page-head">
      <div class="ph-ico">🎮</div>
      <div><h1>الألْعاب</h1><p>تَدْرِيبٌ مَرِحٌ يُثَبِّتُ ما تَعَلَّمْتَهُ — وَيُقاسُ سُرْعَتُكَ.</p></div>
    </div>
    <div class="games">
      <button class="game-card" onclick="gameSpell()">
        <div class="g-ico">🐝</div><h3>نَحْلَةُ الكَلِمات</h3>
        <p>ابْنِ الكَلِمَةَ حَرْفاً حَرْفاً في أَقْصَرِ وَقْتٍ مُمْكِن.</p>
        <div class="g-best">${g.spell ? 'أَفْضَلُ نَتيجَة: ' + AR_DIGITS(g.spell) : 'لم تُلْعَبْ بَعْد'}</div>
      </button>
      <button class="game-card" onclick="gameMatch()">
        <div class="g-ico">🎯</div><h3>صِدْ! صِدِدْ الحَرْف</h3>
        <p>يُعرِضُ الحَرْفَ فَتَخْتَرُ الكَلِمَةَ التّي تَبْدَأُ بِهِ.</p>
        <div class="g-best">${g.match ? 'أَفْضَلُ نَتيجَة: ' + AR_DIGITS(g.match) : 'لم تُلْعَبْ بَعْد'}</div>
      </button>
      <button class="game-card" onclick="gameGap()">
        <div class="g-ico">🧩</div><h3>الحَرْفُ النّاقِص</h3>
        <p>كَلِمَةٌ فيها حَرْفٌ ناقِص — وَأَكمِلْها بِالحَرْفِ الصَّحيح.</p>
        <div class="g-best">${g.gap ? 'أَفْضَلُ نَتيجَة: ' + AR_DIGITS(g.gap) : 'لم تُلْعَبْ بَعْد'}</div>
      </button>
      <button class="game-card" onclick="gameBlitz()">
        <div class="g-ico">⚡</div><h3>تَحَدّي الدَّقيقَة</h3>
        <p>أَكْثَرُ ما تَسْتَطيعُ مِنَ الأَسْئِلَةِ في سِتِّينَ ثانِيَة.</p>
        <div class="g-best">${g.blitz ? 'أَفْضَلُ نَتيجَة: ' + AR_DIGITS(g.blitz) : 'لم تُلْعَبْ بَعْد'}</div>
      </button>
    </div>
    <div class="sec-title"><h2>كَيْفَ تُلْعَب؟</h2><div class="line"></div></div>
    <div class="lesson-card">
      <p style="font-size:16.5px;line-height:2">
        • كُلُّ لُعْبَةٍ تَبدَأُ بِوَقْتٍ مَحْدودٍ — فَكُلَّما أَسْرَعْتَ كَانَ نَتِيجَتُكَ أَفْضَل.<br>
        • أَسْمِعِ الكَلِمَةَ بِالصَّوْتِ قَبْلَ الإِجابَة، وَاسْتَخْدِمْ أَصَابِعَكَ لِلتَّحَدِّث.<br>
        • إِذا أَحْسَنْتَ فَقَدْ تَتَقَنَّتَ المَرْحَلَةَ — بِالْبَدىءِ.
      </p>
    </div>
    <div id="gameArea"></div>`;
  }

  /* ---- 游戏外壳:计时器 ---- */
  function gameShell(title, seconds, onEnd, renderBody) {
    let area = document.querySelector('#gameArea') || document.querySelector('#quizArea');
    if (!area) {
      area = document.createElement('div');
      area.id = 'gameArea';
      (document.querySelector('#app') || document.body).appendChild(area);
    }
    area.innerHTML = `
      <div class="lesson-card" id="gameBox">
        <div class="quiz-top">
          <span class="qcount">${title}</span>
          <div class="bar gold"><i id="gameBar" style="width:100%"></i></div>
          <span class="score-pill" id="gameScore">⭐ 0</span>
          <span class="score-pill" id="gameTime">⏱ ${AR_DIGITS(seconds)}</span>
        </div>
        <div id="gameBody"></div>
        <div class="quiz-actions">
          <button class="btn" onclick="go('games')">↩︎ عُودٌ للألْعاب</button>
        </div>
      </div>`;
    if (area.id === 'gameArea') area.scrollIntoView({ behavior: 'smooth', block: 'start' });
    let left = seconds, score = 0, ended = false;
    const timer = setInterval(() => {
      left--;
      const t = $('#gameTime'); if (!t) { clearInterval(timer); return; }
      t.textContent = '⏱ ' + AR_DIGITS(Math.max(0, left));
      const bar = $('#gameBar');
      bar.style.width = Math.max(0, (left / seconds) * 100) + '%';
      if (left <= 10) bar.parentElement.classList.add('low');
      if (left <= 0) { clearInterval(timer); end(); }
    }, 1000);
    function end() {
      if (ended) return; ended = true;
      $('#gameBody').innerHTML = `
        <div class="result">
          <div class="r-emoji">${score > 0 ? '🏅' : '🌱'}</div>
          <h2>نَتيجَتُكَ: ${AR_DIGITS(score)}</h2>
          <p>${score >= 8 ? 'ما شاءَ الله! أَنْتَ سَرِيعٌ وَدَقِيق.' : 'واصِلِ التَّدْرِيبَ لِتَصِيرَ أَفْضَل!'}</p>
          <div class="quiz-actions">
            <button class="btn btn-primary" onclick="location.reload()">🔄 إِعادَة</button>
            <button class="btn" onclick="go('games')">🎮 الألْعاب</button>
          </div>
        </div>`;
      onEnd && onEnd(score);
    }
    return {
      score: () => score,
      add: (n) => { score += (n === undefined ? 1 : n); const s = $('#gameScore'); if (s) s.textContent = '⭐ ' + AR_DIGITS(score); },
      setBody: (html) => { $('#gameBody').innerHTML = html; },
      stop: () => clearInterval(timer),
    };
  }

  /* ---- لعبة بناء الكلمة ---- */
  function gameSpell() {
    const pool = SIMPLE_WORDS;
    const g = gameShell('🐝 نَحْلَةُ الكَلِمات', 90, (score) => {
      if (!state.games.spell || score > state.games.spell) { state.games.spell = score; save(); }
    });
    let target = '', letters = [];
    function next() {
      const w = pool[Math.floor(Math.random() * pool.length)];
      target = w.plain;
      letters = target.split('');
      const sh = letters.map((l, i) => ({ l, i })).sort(() => Math.random() - 0.5);
      g.setBody(`
        <div class="spell-box">
          <div class="qbig big-word" style="font-size:30px">${w.e} <span class="ar">${esc(w.w)}</span> — ${esc(w.m)}</div>
          <div class="spell-target" id="gTarget">${letters.map(() => '<span></span>').join('')}</div>
          <div class="tiles" id="gTiles">${sh.map((o) => `<button class="tile" data-c="${o.l}">${o.l}</button>`).join('')}</div>
          <div class="quiz-actions"><button class="btn btn-primary" onclick="gCheck()">✅ تَحَقَّقْ</button>
          <button class="btn btn-ghost" onclick="gSay()">🔊 اسْمَعْ</button></div>
        </div>`);
      $$('#gTiles .tile').forEach((t) => t.addEventListener('click', () => {
        if (t.classList.contains('used')) return;
        const slots = $$('#gTarget span');
        const nextSlot = slots.find((s) => !s.dataset.letter);
        if (!nextSlot) return;
        nextSlot.dataset.letter = t.dataset.c; nextSlot.textContent = t.dataset.c;
        nextSlot.classList.add('filled'); t.classList.add('used');
      }));
    }
    window.gSay = () => say(target);
    window.gCheck = () => {
      const slots = $$('#gTarget span');
      const filled = slots.filter((s) => s.dataset.letter).length;
      if (filled < slots.length) { toast('أكمِلِ الكَلِمَةَ 🙂'); return; }
      const guess = slots.map((s) => s.dataset.letter).join('');
      if (guess === target) { g.add(); Sfx.correct(); toast('✅ صَحيح!', true); celebrate($('#gTiles')); state.spelling++; save(); checkBadges(); setTimeout(next, 450); }
      else { Sfx.wrong(); toast('💪 حاوِلْ مَرَّةً أُخْرى'); slots.forEach((s) => { s.classList.remove('good', 'bad'); }); guess.split('').forEach((ch, i) => { slots[i].classList.add(ch === target[i] ? 'good' : 'bad'); }); }
    };
    next();
  }

  /* ---- لعبة صِدّ ---- */
  function gameMatch() {
    const g = gameShell('🎯 صِدِدْ الحَرْف', 90, (score) => {
      if (!state.games.match || score > state.games.match) { state.games.match = score; save(); }
    });
    function next() {
      const L = LETTERS[Math.floor(Math.random() * LETTERS.length)];
      const others = LETTERS.filter((x) => x.ch !== L.ch).sort(() => Math.random() - 0.5).slice(0, 3);
      const opts = [L, ...others].sort(() => Math.random() - 0.5);
      g.setBody(`
        <div class="qprompt">
          <div class="qtext">أَيُّ كَلِمَةٍ تَبْدَأُ بِحَرْفِ «${L.ch}»؟</div>
          <div class="qbig big-letter" style="color:var(--brand)">${L.ch}</div>
          <div class="options">
            ${opts.map((o, i) => `<button class="opt" data-c="${o.ch}" style="font-size:20px">${o.emoji}<br><span class="ar" style="font-size:24px">${esc(o.word)}</span></button>`).join('')}
          </div>
        </div>`);
      $$('#gameBody .opt').forEach((b) => b.addEventListener('click', () => {
        const ok = b.dataset.c === L.ch;
        b.classList.add(ok ? 'correct' : 'wrong');
        if (ok) { g.add(); Sfx.correct(); toast('✅ إجابةٌ صَحيحَة!', true); celebrate(b); setTimeout(next, 500); }
        else { Sfx.wrong(); toast('💪 الإجابة: ' + L.word); setTimeout(next, 900); }
      }));
    }
    next();
  }

  /* ---- لعبة الحرف الناقص ---- */
  function gameGap() {
    const g = gameShell('🧩 الحَرْفُ النّاقِص', 90, (score) => {
      if (!state.games.gap || score > state.games.gap) { state.games.gap = score; save(); }
    });
    function next() {
      const w = SIMPLE_WORDS[Math.floor(Math.random() * SIMPLE_WORDS.length)];
      const letters = w.plain.split('');
      const i = Math.floor(Math.random() * letters.length);
      const target = letters[i];
      const shown = letters.map((l, k) => (k === i ? '؟' : l)).join('');
      const pool = [target];
      while (pool.length < 4) {
        const c = LETTERS[Math.floor(Math.random() * LETTERS.length)].ch;
        if (!pool.includes(c)) pool.push(c);
      }
      const opts = pool.sort(() => Math.random() - 0.5);
      g.setBody(`
        <div class="qprompt">
          <div class="qtext">أَيُّ حَرْفٍ يَنْقُصُ في الكَلِمَة؟</div>
          <div class="qbig big-word">${w.e} <span class="ar">${esc(shown)}</span></div>
          <div class="options">
            ${opts.map((o) => `<button class="opt" data-c="${o}">${o}</button>`).join('')}
          </div>
        </div>`);
      $$('#gameBody .opt').forEach((b) => b.addEventListener('click', () => {
        const ok = b.dataset.c === target;
        b.classList.add(ok ? 'correct' : 'wrong');
        if (ok) { g.add(); Sfx.correct(); toast('✅ إجابةٌ صَحيحَة!', true); celebrate(b); setTimeout(next, 500); }
        else { Sfx.wrong(); toast('💪 الصَّحيح: ' + target); setTimeout(next, 900); }
      }));
    }
    next();
  }

  /* ---- تحدي الدقيقة ---- */
  function gameBlitz() {
    const g = gameShell('⚡ تَحَدّي الدَّقيقَة', 60, (score) => {
      if (!state.games.blitz || score > state.games.blitz) { state.games.blitz = score; save(); }
    });
    const pool = [];
    ['letterIdentify', 'letterHear', 'harakatQuiz', 'wordHear', 'blendQuiz', 'missingQuiz'].forEach((k) => pool.push(...GENERATORS[k](6)));
    let qs = pool.sort(() => Math.random() - 0.5);
    let i = 0;
    function next() {
      if (i >= qs.length) { qs = pool.sort(() => Math.random() - 0.5); i = 0; }
      const q = qs[i++];
      g.setBody(`
        <div class="qprompt">
          <div class="qtext" style="font-size:17px">${q.prompt}</div>
          <div class="qbig ${q.bigClass || ''}" style="font-size:36px">${q.big}</div>
          ${q.speak ? `<button class="speak-btn" onclick="say('${esc(q.speak)}')">🔊 اسْمَعْ</button>` : ''}
          <div class="options" style="grid-template-columns:repeat(2,1fr)">
            ${q.options.map((o, k) => `<button class="opt" data-k="${k}" style="font-size:20px;min-height:56px">${o}</button>`).join('')}
          </div>
        </div>`);
      if (q.autoSpeak) setTimeout(() => say(q.speak), 250);
      $$('#gameBody .opt').forEach((b) => b.addEventListener('click', () => {
        const ok = parseInt(b.dataset.k, 10) === q.answer;
        b.classList.add(ok ? 'correct' : 'wrong');
        if (ok) { g.add(); Sfx.correct(); celebrate(b); setTimeout(next, 320); }
        else { Sfx.wrong(); setTimeout(next, 520); }
      }));
    }
    next();
  }

  window.gameSpell = gameSpell; window.gameMatch = gameMatch; window.gameGap = gameGap; window.gameBlitz = gameBlitz;

  /* =============================================================
     الإنجازات
     ============================================================= */
  function viewAwards() {
    const p = badgeProgress();
    const total = totalLessons();
    const pct = overallPercent();
    const date = new Date().toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' });
    return `
    <div class="page-head">
      <div class="ph-ico">🏅</div>
      <div><h1>الإنْجَازَات</h1><p>نُجُومُكَ وَأَوْسِمَتُكَ — وَشَهادَةُ إِتْقانِكَ.</p></div>
    </div>

    <div class="sec-title"><h2>الأَوْسَمَة</h2><div class="line"></div>
      <span class="more">${AR_DIGITS(state.badges.length)} / ${AR_DIGITS(BADGES.length)}</span></div>
    <div class="badges">
      ${BADGES.map((b) => {
        const got = state.badges.includes(b.id);
        return `
        <div class="badge-card ${got ? 'earned' : ''}">
          <div class="b-ico">${b.icon}</div>
          <div class="b-name">${esc(b.name)}</div>
          <div class="b-desc">${esc(b.desc)}</div>
        </div>`;
      }).join('')}
    </div>

    <div class="sec-title"><h2>إحصائيَّاتِي</h2><div class="line"></div></div>
    <div class="r-grid" style="margin-bottom:20px">
      <div><b>${AR_DIGITS(p.letters)}</b><small>حَرْفاً تَعَرَّفْتُ عَلَيْهِ</small></div>
      <div><b>${AR_DIGITS(p.spelling)}</b><small>كَلِمَةً بَنَيْتُها</small></div>
      <div><b>${AR_DIGITS(p.sentences)}</b><small>جُمْلَةً قَرَأْتُها</small></div>
      <div><b>${AR_DIGITS(p.passages)}</b><small>نَصّاً قَرَأْتُه</small></div>
      <div><b>${AR_DIGITS(p.stars)}</b><small>نَجْمَة</small></div>
      <div><b>${AR_DIGITS(p.lessons)}/${AR_DIGITS(total)}</b><small>دَرْساً</small></div>
      <div><b>${AR_DIGITS(state.streak.count || 0)}</b><small>يَوْماً مُتْتَالِياً 🔥</small></div>
    </div>

    <div class="sec-title"><h2>شَهادَةُ الإِتْقان</h2><div class="line"></div></div>
    <div class="cert">
      <h3>شَهادَةُ إِتْقانِ القِراءَة</h3>
      <p>تشهدُ «مَعاً نَقْرَأ» بِأَنَّ:</p>
      <div class="c-name">${esc(state.name || 'بَطَلُ القِراءَة')}</div>
      <p style="font-weight:700">أَكْمَلَ ${AR_DIGITS(p.lessons)} مِنْ ${AR_DIGITS(total)} دَرْساً فِي مَنْهَجِ القِراءَةِ العَرَبِيَّة،
      وَجَمَعَ ${AR_DIGITS(p.stars)} نَجْمَةً وَ${AR_DIGITS(state.badges.length)} وَسامَةً.</p>
      <div style="margin:14px 0">
        <input class="name-input" id="certName" placeholder="اكْتُبِ اسْمَكَ هنا" value="${esc(state.name || '')}" oninput="state.name=this.value;save()">
      </div>
      <div class="c-foot">
        <span>📅 ${date}</span>
        <span>🌟 ${AR_DIGITS(pct)}% مِنَ المَنْهَج</span>
        <span>✍️ مُعَلِّمُ القِراءَة</span>
      </div>
      <div style="margin-top:14px"><button class="btn btn-gold" onclick="window.print()">🖨️ اطْبَعِ الشَّهادَة</button></div>
    </div>`;
  }

  /* =============================================================
     الإعدادات
     ============================================================= */
  function viewSettings() {
    return `
    <div class="page-head">
      <div class="ph-ico">⚙️</div>
      <div><h1>الإِعْدادات</h1><p>خَصِّصِ التَّجْرِبَةَ لِطفلكِ وَلِوَالدَيكِ.</p></div>
    </div>
    <div class="settings-grid">
      <div class="set-card">
        <h4>📲 تَثْبيتُ التَّطْبِيق</h4>
        <p>أَضِفْ «مَعاً نَقْرَأ» إِلى شاشَتِكَ الرَّئيسِيَّةِ لِيَعْمَلَ كَتَطْبِيقٍ مُسْتَقِلٍّ <b>بِلا إنْتَرنِت</b> وَبِشاشَةٍ كامِلَة.</p>
        <p dir="ltr" style="margin-top:6px;font-size:13px;opacity:.85;text-align:left"><b>FR:</b> Ajoutez « Ma’an Naqra » à votre écran d’accueil pour l’utiliser comme application indépendante, hors ligne et en plein écran.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button class="btn btn-gold" onclick="installApp()">📲 تَثْبيتُ التَّطْبِيق / Installer</button>
        </div>
        <div class="note-box" style="margin-top:10px">💡 يَظْهَرُ تَنْبيهُ التَّثْبيتِ تِلْقائِيّاً عِنْدَ زِيارَتِكَ المَوْقِعَ عَلى الهاتِفِ أَوِ الحاسوب، وَتَجِدُهُ هُنا في أَيِّ وَقْت.
          <div dir="ltr" style="margin-top:6px;font-size:13px;opacity:.9">FR : L’invite d’installation apparaît automatiquement lors de votre visite (téléphone ou ordinateur), et vous pouvez aussi l’ouvrir ici à tout moment.</div>
        </div>
      </div>
      <div class="set-card">
        <h4>🎨 المَظْهَر</h4>
        <p>المَظْهَرُ اليَليُّ مُريحٌ لِلْعَيْنَيْنِ في اللَّيْلِ، وَالنَّهاريُّ أَفْضَلُ في النَّهارِ.</p>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button class="btn" onclick="setTheme('light')">☀️ نَهاري</button>
          <button class="btn" onclick="setTheme('dark')">🌙 لَيْلي</button>
        </div>
      </div>
      <div class="set-card">
        <h4>🔊 الصَّوْتُ</h4>
        <p>نَطْقُ الحُروفِ وَالكَلِماتِ لِتَسْمَعَ الصَّحيحَ قبلَ الرَّدِّ.</p>
        <div class="audio-status" id="voiceStatus">⏳ جارٍ الفَحْصُ عَنِ الأصوات…</div>
        <label class="switch" style="margin-top:10px">
          <input type="checkbox" id="sndSw" ${state.settings.sound ? 'checked' : ''} onchange="setSound(this.checked)">
          <span class="track-sw"></span><span>تَشْغيلُ النُّطق</span>
        </label>
        <label class="switch" style="margin-top:8px;display:block">
          <input type="checkbox" id="sfxSw" ${state.settings.sfx ? 'checked' : ''} onchange="setSfx(this.checked)">
          <span class="track-sw"></span><span>مؤثِّراتُ الصَّوْت (نَقر، إِجابَة، نَجْمَة)</span>
        </label>
        <div style="margin-top:10px">
          <label class="rate-label" for="rateSel">سُرْعَةُ النُّطق: <b id="rateVal">${state.settings.rate || 0.8}</b></label>
          <input type="range" id="rateSel" min="0.4" max="1.2" step="0.05" value="${state.settings.rate || 0.8}" oninput="setRate(this.value)" class="rate-range">
        </div>
        <div style="margin-top:8px">
          <label class="rate-label" for="voiceSel">الصَّوْتُ المُسْتَخْدَم:</label>
          <select id="voiceSel" class="voice-select" onchange="setVoice(this.value)"></select>
        </div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="say('مَرْحَباً بِكَ في مَعاً نَقْرَأ، هَيّا نَتَعَلَّمِ الحُروف')">🎧 جَرِّبِ الصَّوْت</button>
          <button class="btn" onclick="Sfx.correct();Sfx.wrong();Sfx.star();setTimeout(()=>Sfx.finish(),300)">🎵 جَرِّبِ المُؤثِّرات</button>
        </div>
        <label class="switch" style="margin-top:10px;display:block">
          <input type="checkbox" id="onlSw" ${state.settings.online ? 'checked' : ''} onchange="setOnline(this.checked)">
          <span class="track-sw"></span><span>نُطْقٌ إلكترونيٌّ عَبْرَ الإنْتَرنِت لِلْكَلِماتِ خارِجَ الحُزمة</span>
        </label>
        <div class="note-box" style="margin-top:8px">ℹ️ جَمِيعُ الحُروفِ وَالكَلِماتِ وَالجُمَلِ مَضْمُومَةٌ بِصِيغَةِ MP3 داخِلَ الموقع، فَتَعْمَلُ بِدونِ إنْتَرنِت. النُّطقُ الإلكترونيُّ لِلْكَلِماتِ الجَدِيدَةِ فَقَط.</div>
      </div>
      <div class="set-card">
        <h4>🔠 حَجْمُ الخَط</h4>
        <p>كَبِّرْ أو صَغِّرِ الخَطَّ لِتَكونَ القِراءَةُ أَسْهَل.</p>
        <div class="size-btns" style="margin-top:10px">
          <button onclick="setSize(90)">صَغير</button>
          <button onclick="setSize(100)">عادي</button>
          <button onclick="setSize(112)">كَبير</button>
          <button onclick="setSize(126)">كَبيرٌ جِدّاً</button>
        </div>
      </div>
      <div class="set-card">
        <h4>🔁 الصَّيانة</h4>
        <p>يُحْفَظُ التَّقَدُّمُ في هذا المُتَصَحِّحِ مِنَ قَبْلِ، بِدونِ حِسابٍ أَوْ إِنْتَرنِت.</p>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button class="btn" onclick="exportData()">⬇︎ نُسْخَةٌ احْتِياطِيَّة</button>
          <button class="btn" onclick="resetAll()">🗑️ مَحْوُ التَّقَدُّم</button>
        </div>
      </div>
      <div class="set-card">
        <h4>👨‍👩‍👧 لِلْوَالِدَيْن</h4>
        <p>نَصِحَةٌ: اجْلِسْ مَعَ طِفْلِكَ وَاقْرَأْ مَعَهُ بِصَوْتٍ عالٍ — وَدَعْهُ يُعِيدُ بَعْدَك.
        الوَلَدُ مِنَ ٦ إِلَى ٨ سِنِينَ يَبدَأُ بِهٰذَا المَنْهَجِ بِمُفْرَدَاتِه.</p>
      </div>
      <div class="set-card">
        <h4>🕌 نَظَرِيَّة</h4>
        <p>الحَمْدُ للهِ، وهٰذَا المَنْهَجُ مُسْتَعِدٌّ بِالحَمْدِ للهِ، مُبَنًى عَلى قَواعِدِ
        تَعْليمِ القِراءَةِ المَعْرُوفَةِ (نَوْرَانِيَّة، فَتْحَة، تَشْكِيل، مُتَاعِدَة، بَيان).
        وَلِلْوَالِدَيْنِ أَنْ يُراجِعوا المَادَّةَ مَعَ مُعلِّمِ القُرْآنِ المُعَلِّمِ لِلطِفْلِ.</p>
      </div>
    </div>`;
  }

  window.setTheme = function (t) { state.settings.theme = t; save(); applyTheme(t); toast('تمَّ تَحْوِيلُ المَظْهَر'); };
  window.setSound = function (v) {
    state.settings.sound = v; save();
    toast(v ? '🔊 تَشْغيلُ النُّطق' : '🔇 إِيقافُ النُّطق');
    if (v) { Speech.refresh(); say('تَحْقَّقْنا'); }
    else Speech.stop();
  };
  window.setSfx = function (v) { state.settings.sfx = v; save(); toast(v ? '🎵 تَشْغيلُ المُؤثِّرات' : '🔕 إِيقافُ المُؤثِّرات'); if (v) Sfx.star(); };
  window.setOnline = function (v) {
    state.settings.online = v;
    state.settings.onlineSet = true;
    save();
    toast(v ? '🌐 تَشْغيلُ النُّطقِ الإلكتروني' : '📴 إِيقافُ النُّطقِ الإلكتروني');
    if (v) { Speech.warned = false; say('مَرْحَباً بِكَ'); }
  };
  window.setRate = function (v) {
    state.settings.rate = parseFloat(v); save();
    const l = document.querySelector('#rateVal'); if (l) l.textContent = v;
  };
  window.setVoice = function (uri) {
    state.settings.voice = uri; save();
    Speech.pick();
    const v = Speech.voices.find((x) => x.voiceURI === uri);
    toast(v ? `🎙️ الصَّوْتُ: ${v.name}` : '🎯 الصَّوْتُ: تِلْقائِي');
    say('تَحْقَّقْنا');
  };
  window.openVoiceHelp = function () {
    openModal(`
      <h3>🎙️ كَيْفَ تُضيفُ صَوْتاً عربيّاً؟</h3>
      <div class="info-row"><div class="k">ويندوز</div><div class="v" style="font-family:var(--font-ui);font-size:15px">
        الإِعْدادات ← الوُقْت واللُّغَة ← اللُّغَة ← أَضِفْ لُغَةً «العَرَبِيَّة» ← خَيَّرْ «النُّطْق» — ثُمَّ أَعِدْ تَشْغِيلَ المُتَصَحِّح.</div></div>
      <div class="info-row"><div class="k">آيفون / آيباد</div><div class="v" style="font-family:var(--font-ui);font-size:15px">
        الإِعْدادات ← عام ← لُغَةٌ وإِقْلِيم ← لُغات ← العَرَبِيَّة ← أَضِفْ «الصَّوْتُ العَرَبِيّ».</div></div>
      <div class="info-row"><div class="k">أندرويد</div><div class="v" style="font-family:var(--font-ui);font-size:15px">
        الإِعْدادات ← النُّطْق ← مُخْرِجُ النُّطْق ← تَحْقَّقْ مِنْ «Google لُغَةِ العَرَبِيَّة».</div></div>
      <div class="note-box">💡 حَتَّى بِدونِ صَوْتٍ عَرَبِيٍّ يَسْتَطيعُ الطِّفْلُ النُّطْقَ بِغِيرَةِ «القِراءَةِ الجَهْرِيَّة» مِنَ الخَلْفِ، وَمَنافِذُ الصَّوْتِ تَبْقَى مُتاحة.</div>`);
  };
  window.setSize = function (s) { state.settings.size = s; save(); document.documentElement.style.setProperty('--fs', s + 'px'); toast('تمَّ تَحْدِيثُ حَجْمِ الخَط'); };
  window.exportData = function () {
    const data = JSON.stringify(state);
    try {
      navigator.clipboard.writeText(data).then(() => toast('📋 نُسْخَتِ البَيَانَاتُ'), () => toast('تعذَّرَ النُّسْخ'));
    } catch (e) { toast('تعذَّرَ النُّسْخ'); }
  };
  window.resetAll = function () {
    if (!confirm('سَيُماْحُ كُلُّ التَّقَدُّمِ وَالنُّجوم. هَلْ أَنْتَ مُتَأَكِّد؟')) return;
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    save(); initTheme(); applySize(); location.hash = '#/';
    render(); toast('تمَّ مَحْوُ التَّقَدُّم');
  };

  /* =============================================================
     التوجيه (Router)
     ============================================================= */
  const VIEWS = ['home', 'stage', 'lesson', 'games', 'awards', 'settings'];

  function go(path) {
    location.hash = '#/' + path;
  }
  window.go = go;

  function render() {
    const hash = location.hash.replace(/^#\/?/, '');
    const parts = hash.split('/').filter(Boolean);
    let view = parts[0] || 'home';
    if (VIEWS.indexOf(view) === -1) view = 'home';

    Speech.stop();
    const m = $('#modal'); if (m) m.classList.remove('open');
    VIEWS.forEach((v) => { const s = $('#view-' + v); if (s) s.innerHTML = ''; });
    let html = '';
    if (view === 'home') html = viewHome();
    else if (view === 'stage') html = viewStage(parts[1]);
    else if (view === 'lesson') html = viewLesson(parts[1]);
    else if (view === 'games') html = viewGames();
    else if (view === 'awards') html = viewAwards();
    else if (view === 'settings') html = viewSettings();

    const app = $('#view-' + view);
    if (app) app.innerHTML = html;
    VIEWS.forEach((v) => {
      const sec = $('#view-' + v);
      if (sec) sec.classList.toggle('active', v === view);
    });
    $$('.nav a').forEach((a) => {
      const h = a.getAttribute('href').replace('#/', '');
      a.classList.toggle('active', h === view || (h === '' && view === 'home'));
    });
    const tp = $('#topProgress');
    if (tp) tp.style.width = overallPercent() + '%';

    /* مزامنة عناصر الصوت في صفحة الإعدادات */
    if (view === 'settings') {
      Speech.refresh();
      const sel = $('#voiceSel');
      if (sel) { sel.dataset.filled = ''; Speech.fillVoiceSelect(sel); }
      Speech.syncUI();
    }
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });

    if (view === 'lesson' && parts[1]) {
      const found = findLesson(parts[1]);
      if (found) {
        const l = found.lesson;
        if (l.type === 'mcq') {
          const qs = GENERATORS[l.gen](l.count);
          startQuiz(qs, {
            back: 'stage/' + found.stage.id,
            onFinish: (c, t, stars) => {
              const prev = state.lessons[l.id];
              if (!prev || stars > prev.stars || (prev.done && c / t > (prev.score || 0) / t)) {
                state.lessons[l.id] = { done: true, stars: stars, score: c, total: t, at: Date.now() };
                state.stars += stars;
                save(); checkBadges();
                setTimeout(() => toast(`⭐ حَصَلْتَ عَلى ${AR_DIGITS(stars)} نُجومٍ مِنَ دَرْسِ «${l.title}»!`, true), 400);
              }
            },
          });
          const area = $('#quizArea');
          area._restart = () => startQuiz(GENERATORS[l.gen](l.count), {
            back: 'stage/' + found.stage.id,
            onFinish: (c, t, stars) => {
              const prev = state.lessons[l.id];
              const gained = Math.max(0, stars - (prev ? prev.stars : 0));
              if (!prev || stars > prev.stars) {
                state.lessons[l.id] = { done: true, stars: stars, score: c, total: t, at: Date.now() };
                state.stars += gained; save(); checkBadges();
              }
            },
          });
        } else if (l.type === 'spelling') {
          spellNext(l.kind === 'syllable'
            ? ['بَ', 'بِ', 'بُ', 'بْ', 'تَ', 'تِ', 'سَ', 'سِ', 'كَ', 'كُ', 'مَ', 'مِ', 'حَ', 'حِ']
            : SIMPLE_WORDS);
        } else if (l.type === 'exam') {
          const qs = buildFinalExam(20);
          const opts = { back: 'stage/s9', onFinish: (c, t, stars) => {
            const prev = state.lessons[l.id];
            const gained = Math.max(0, stars - (prev ? prev.stars : 0));
            state.lessons[l.id] = { done: true, stars: stars, score: c, total: t, at: Date.now() };
            state.stars += gained; save(); checkBadges();
            if (c / t >= 0.8) toast('🏆 أَحْسَنْتَ! أَنْتَ قارِئٌ مُتْقِن', true);
          }};
          startQuiz(qs, opts);
          const area = $('#quizArea');
          area._restart = () => startQuiz(buildFinalExam(20), opts);
        } else if (l.type === 'gallery' || l.type === 'passage') {
          /* المحتوى معروضٌ داخل lessonBody — لا حاجة لمعاملة إضافية */
        }
      }
    }
  }

  /* ---------------- تثبيت التطبيق (PWA) ---------------- */
  const INSTALL_KEY = 'qk_install_v1';
  let deferredInstallPrompt = null;

  function installStore() {
    try { return JSON.parse(localStorage.getItem(INSTALL_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function installSave(patch) {
    try { localStorage.setItem(INSTALL_KEY, JSON.stringify(Object.assign(installStore(), patch))); } catch (e) { /* تجاهل */ }
  }
  function isStandalone() {
    return !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true);
  }
  function installPlatform() {
    const ua = navigator.userAgent || '';
    const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    const edge = /Edg\//.test(ua);
    const chrome = /Chrome\//.test(ua) && !edge;
    const safari = /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR/.test(ua);
    return { iOS, android, edge, chrome, safari };
  }
  function installStepsHtml() {
    const p = installPlatform();
    const row = (k, v, fr) => `<div class="info-row"><div class="k">${k}</div><div class="v" style="font-family:var(--font-ui);font-size:15px">${v}${fr ? `<div dir="ltr" style="margin-top:6px;font-size:13px;opacity:.85;text-align:left"><b>FR:</b> ${fr}</div>` : ''}</div></div>`;
    if (p.iOS) return row('آيفون / آيباد', 'افتح الموقع في <b>Safari</b>، اضغط زرَّ المشاركة <b>⬆️</b>، ثم اختَرْ <b>«إضافة إلى الشاشة الرئيسية»</b> ← <b>«إضافة»</b>.', 'Ouvrez le site dans <b>Safari</b>, appuyez sur <b>Partager ⬆️</b>, puis choisissez <b>« Sur l’écran d’accueil »</b> → <b>« Ajouter »</b>.');
    if (p.android) return row('أندرويد', 'افتح الموقع في <b>Chrome</b>، اضغط قائمة <b>⋮</b> ثم اختَرْ <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.', 'Ouvrez le site dans <b>Chrome</b>, appuyez sur le menu <b>⋮</b>, puis choisissez <b>« Installer l’application »</b> ou <b>« Ajouter à l’écran d’accueil »</b>.');
    if (p.edge) return row('حاسوب (Edge)', 'اضغط أيقونة <b>⊕</b> في شريط العنوان، أو قائمة <b>…</b> ← <b>«التطبيقات»</b> ← <b>«تثبيت هذا الموقع كتطبيق»</b>.', 'Cliquez sur l’icône <b>⊕</b> dans la barre d’adresse, ou menu <b>…</b> → <b>Applications</b> → <b>Installer ce site en tant qu’application</b>.');
    if (p.safari) return row('حاسوب (Safari)', 'مِنْ قائمة <b>«مشاركة»</b> اختَرْ <b>«إضافة إلى Dock»</b>.', 'Dans le menu <b>Partager</b>, choisissez <b>« Ajouter au Dock »</b>.');
    return row('حاسوب (Chrome)', 'اضغط أيقونة <b>⊕</b> في شريط العنوان، أو قائمة <b>⋮</b> ← <b>«تثبيت»</b> ← <b>«تثبيت»</b>.', 'Cliquez sur l’icône <b>⊕</b> dans la barre d’adresse, ou menu <b>⋮</b> → <b>Installer</b> → <b>Installer</b>.');
  }
  function installModalHtml() {
    const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    const native = !!deferredInstallPrompt;
    return `
      <div style="text-align:center;padding:6px 4px">
        <div style="font-size:54px;line-height:1">📲</div>
        <h2 style="margin:12px 0 8px;font-size:24px">ثَبِّتْ تَطْبِيقَ «مَعاً نَقْرَأ»</h2>
        <p style="opacity:.85;margin:0 0 4px;font-size:15px">أَضِفِ المَوْقِعَ إِلى شاشَتِكَ الرَّئيسِيَّةِ لِيَعْمَلَ كَتَطْبِيقٍ مُسْتَقِلٍّ <b>بِلا إنْتَرنِت</b> وَبِشاشَةٍ كامِلَة.</p>
        <p dir="ltr" style="opacity:.8;margin:0 0 14px;font-size:13px;text-align:center"><b>FR:</b> Ajoutez le site à votre écran d’accueil pour l’utiliser comme application, <b>hors ligne</b> et en plein écran.</p>
        ${native ? '' : installStepsHtml()}
        ${secure ? '' : '<div class="note-box" style="margin-top:10px">⚠️ لِتَثْبيتِ التَّطْبِيقِ افتَحِ المَوْقِعَ مِنْ رابِطِهِ المَنْشورِ <b>(https)</b> لا مِنْ مِلَفٍّ مَحَلِّيّ.<div dir="ltr" style="margin-top:6px;font-size:13px;opacity:.9">FR : Pour installer l’application, ouvrez le site publié en <b>https</b> (pas un fichier local).</div></div>'}
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px">
          ${native ? '<button class="btn btn-gold" id="installAppBtn">📲 تَثْبيتُ الآن / Installer</button>' : ''}
          <button class="btn btn-ghost" id="installSkipBtn" onclick="closeInstallPrompt()">لَاحِقاً / Plus tard</button>
        </div>
      </div>
    `;
  }
  function showInstallPrompt(force) {
    if (!force && isStandalone()) return;
    if (isStandalone()) return;
    const m = $('#modal');
    if (m && m.classList.contains('open')) return;
    openModal(installModalHtml());
    installSave({ seen: Date.now() });
    const btn = $('#installAppBtn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (!deferredInstallPrompt) { closeModal(); return; }
      const prompt = deferredInstallPrompt;
      deferredInstallPrompt = null;
      try { prompt.prompt(); } catch (e) { closeModal(); return; }
      const done = function (res) {
        if (res && res.outcome === 'accepted') {
          installSave({ installed: true, at: Date.now() });
          toast('🎉 رائِع! ثُبِّتَ التَّطْبِيقُ بِنَجاح', true);
        }
        closeModal();
      };
      if (prompt.userChoice && prompt.userChoice.then) prompt.userChoice.then(done).catch(function () { closeModal(); });
      else closeModal();
    });
  }
  window.closeInstallPrompt = closeModal;
  window.installApp = function () { showInstallPrompt(true); };

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    showInstallPrompt(true);
  });

  window.addEventListener('appinstalled', function () {
    deferredInstallPrompt = null;
    installSave({ installed: true, at: Date.now() });
    closeModal();
    toast('🎉 ثُبِّتَ التَّطْبِيقُ — افتَحْهُ مِنْ شاشَتِكَ الرَّئيسِيَّة', true);
  });

  /* إشعارٌ تِلْقائيٌّ لِلزّائِرِ عِنْدَ كُلِّ زِيارَةٍ جَديدَة (مَرَّةً واحِدَةً في الجَلْسَة) */
  setTimeout(function () {
    if (isStandalone()) return;
    const st = installStore();
    if (st.installed) return;
    try {
      if (sessionStorage.getItem('qk_install_shown') === '1') return;
      sessionStorage.setItem('qk_install_shown', '1');
    } catch (e) { /* تجاهل */ }
    showInstallPrompt(true);
  }, 1800);

  /* ---------------- المساعدات العامة ---------------- */
  window.say = function (text) { Speech.say(text); };
  window.speakWelcome = function () {
    Sfx.click();
    say('أَهْلًا وَسَهْلًا بِكَ يا بَطَل! هَيّا نَتَعَلَّمُ الحُروفَ العَرَبِيَّةَ مِنَ الصِّفْرِ');
    setTimeout(() => say('أَلِف'), 1200);
    setTimeout(() => say('بَاء'), 2600);
    setTimeout(() => say('تَاء'), 4000);
  };
  window.sayWord = function (node) {
    if (!node) return;
    const txt = node.textContent.trim();
    Speech.say(txt);
    node.style.background = 'var(--gold2)';
    node.style.color = '#201a10';
    setTimeout(() => { node.style.background = ''; node.style.color = ''; }, 700);
  };
  window.closeModal = closeModal;
  window.Sfx = Sfx;
  window.Speech = Speech;
  window.openLetter = openLetter;
  window.openHarakat = openHarakat;
  window.openWord = openWord;
  window.openModal = openModal;

  function applySize() {
    document.documentElement.style.setProperty('--fs', (state.settings.size || 100) + 'px');
  }

  /* ---------------- الخلفية الطائرة ---------------- */
  function makeSky() {
    const sky = $('#sky');
    const chars = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
    let html = '';
    for (let i = 0; i < 14; i++) {
      const size = 30 + Math.random() * 60;
      html += `<span style="left:${Math.random() * 96}%;font-size:${size}px;animation-duration:${18 + Math.random() * 22}s;animation-delay:-${Math.random() * 20}s">${chars[Math.floor(Math.random() * chars.length)]}</span>`;
    }
    sky.innerHTML = html;
  }

  /* ---------------- التهيئة ---------------- */
  function init() {
    initTheme();
    applySize();
    makeSky();
    Speech.init();
    touchStreak();
    render();

    window.addEventListener('hashchange', render);
    $('#themeToggle').addEventListener('click', toggleTheme);
    $('#soundToggle').addEventListener('click', function () {
      state.settings.sound = !state.settings.sound;
      save();
      this.classList.toggle('off', !state.settings.sound);
      this.classList.toggle('sound-on', state.settings.sound);
      if (state.settings.sound) { Speech.refresh(); say('مَرْحَباً بِكَ في مَعاً نَقْرَأ'); }
      else Speech.stop();
    });
    const stBtn = $('#soundToggle');
    stBtn.classList.toggle('off', !state.settings.sound);
    stBtn.classList.toggle('sound-on', !!state.settings.sound);

    /* المتصفحات تمنع الصوت قبل أول تفاعل — نُهيّئه عند أول نقرة */
    const prime = function () {
      Sfx.click();
      try {
        const c = new (window.AudioContext || window.webkitAudioContext)();
        if (c.state === 'suspended') c.resume();
      } catch (e) { /* تجاهل */ }
      Speech.refresh();
      document.removeEventListener('pointerdown', prime);
      document.removeEventListener('keydown', prime);
    };
    document.addEventListener('pointerdown', prime, { once: true });
    document.addEventListener('keydown', prime, { once: true });

    $('#modal').addEventListener('click', function (e) { if (e.target.id === 'modal') closeModal(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', document.documentElement.getAttribute('data-theme') === 'dark' ? '#0a1020' : '#fbf6ec');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
