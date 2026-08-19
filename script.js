(() => {
  "use strict";

  /* ----------------------------------------------------------
     DATA
     ---------------------------------------------------------- */
  const VENUE_NAMES = {
    SM: "SM City Bacolod",
    Ayala: "Ayala Malls Capitol Central"
  };

  const SCREEN_TITLES = {
    intro: "Hypothetically Speaking 🎟️",
    question: "The Pitch — Hypothetically Speaking",
    sad: "That's okay — Hypothetically Speaking",
    venue: "Pick a mall — Hypothetically Speaking",
    movies: "Build the lineup — Hypothetically Speaking",
    schedule: "Lock the schedule — Hypothetically Speaking",
    transport: "Getting there — Hypothetically Speaking",
    summary: "Here's the plan — Hypothetically Speaking",
    celebrate: "It's a date! 🎉 — Hypothetically Speaking"
  };

  // Showtimes are representative sample slots (typical PH cinema spacing/
  // format), not a live feed — this is a static frontend with no backend,
  // and these exact titles won't always be in current rotation. Swap the
  // times below for the real listing once one is up. Format: 24h "HH:MM".
  const MOVIES = [
    {
      id: "insidious",
      title: "Insidious: Out of the Further",
      genre: "Horror",
      icon: "👻",
      color: "linear-gradient(135deg,#B4507A,#5A2C46)",
      glow: "#D46E93",
      blurb: "Screams guaranteed. Bring a hand to hold.",
      links: {
        SM: "https://www.smcinema.com/films/Insidious-Out-of-the-Further/HO00001584",
        Ayala: "https://www.ayalaallaccess.com/films/Insidious-Out-Of-The-Further/HO00000106"
      },
      schedules: {
        SM: ["11:00", "13:45", "16:30", "19:15", "22:00"],
        Ayala: ["12:00", "16:40", "20:00"]
      }
    },
    {
      id: "resident",
      title: "Resident Evil",
      genre: "Horror · Action",
      icon: "🧟",
      color: "linear-gradient(135deg,#7A9E6E,#33482C)",
      glow: "#8FBE81",
      blurb: "Zach Cregger's reboot — after Barbarian and Weapons, expect it to hit different.",
      schedules: {
        SM: ["12:00", "14:45", "17:30", "20:15"],
        Ayala: null
      },
      unavailableNote: {
        Ayala: "TBC — only confirmed at SM for now"
      }
    },
    {
      id: "yourname",
      title: "Your Name — 4K Remastered",
      genre: "Animation · Romance",
      icon: "🌌",
      color: "linear-gradient(135deg,#8B7FD1,#453B7A)",
      glow: "#A99AE8",
      blurb: "The tear-jerker. Palate cleanser after two horror flicks.",
      schedules: {
        SM: null,
        Ayala: null
      },
      unavailableNote: {
        SM: "Not yet announced — kept here just in case",
        Ayala: "Not yet announced — kept here just in case"
      }
    }
  ];

  const STEP_ORDER = ["venue", "movies", "schedule", "transport", "summary"];
  const MAX_DODGES = 5;

  /* ----------------------------------------------------------
     STATE
     ---------------------------------------------------------- */
  const state = {
    venue: null,           // "SM" | "Ayala"
    movies: new Set(),     // movie ids
    schedule: {},          // movieId -> { date: "yyyy-mm-dd", time: "HH:MM" } — each movie stands alone, wide open
    transport: null
  };
  let noCount = 0;

  /* ----------------------------------------------------------
     HELPERS
     ---------------------------------------------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // "locked" mirrors the look of :disabled but stays clickable, so a click
  // on an unfulfilled step can shake the button and explain what's missing
  // instead of just doing nothing.
  function setLocked(btn, locked) {
    btn.classList.toggle("locked", locked);
    btn.setAttribute("aria-disabled", String(locked));
  }
  function nudge(btn, msg) {
    btn.classList.remove("nudge");
    void btn.offsetWidth; // restart the shake
    btn.classList.add("nudge");
    showToast(msg);
    playTone(220, 0.14, "sine", 0.05);
  }

  /* ----------------------------------------------------------
     SOUND — tiny WebAudio-synthesized UI tones, no external
     assets. Muted state persists across visits.
     ---------------------------------------------------------- */
  let audioCtx = null;
  let soundMuted = localStorage.getItem("hs-muted") === "true";

  function getAudioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", peakGain = 0.08, delay = 0) {
    if (soundMuted) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  const playClick = () => playTone(680, 0.07, "sine", 0.05);
  const playChime = () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.32, "sine", 0.065, i * 0.09));

  const soundToggle = $("#sound-toggle");
  function refreshSoundToggle() {
    if (!soundToggle) return;
    soundToggle.textContent = soundMuted ? "🔇" : "🔊";
    soundToggle.setAttribute("aria-pressed", String(soundMuted));
    soundToggle.setAttribute("aria-label", soundMuted ? "Unmute sound" : "Mute sound");
  }
  if (soundToggle) {
    refreshSoundToggle();
    soundToggle.addEventListener("click", () => {
      soundMuted = !soundMuted;
      localStorage.setItem("hs-muted", String(soundMuted));
      refreshSoundToggle();
      if (!soundMuted) playClick();
    });
  }
  // One delegated listener covers every interactive surface instead of
  // wiring a tone call into each individual click handler.
  document.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    if (e.target.closest(".btn, .option-card, .movie-card, .time-pill, .punch.done, #mini-summary")) playClick();
  });

  function showScreen(name) {
    const current = $(".screen.active");
    const next = document.querySelector(`.screen[data-screen="${name}"]`);
    if (!next || next === current) return;

    if (current) {
      current.classList.remove("active");
      current.classList.add("leaving");
      setTimeout(() => current.classList.remove("leaving"), 240);
    }
    next.classList.add("active");
    if (SCREEN_TITLES[name]) document.title = SCREEN_TITLES[name];

    const punchcard = $("#punchcard");
    if (STEP_ORDER.includes(name)) {
      punchcard.hidden = false;
      updatePunchcard(name);
    } else {
      punchcard.hidden = true;
    }
    updateMiniSummary();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ----------------------------------------------------------
     MINI SUMMARY — a small persistent chip that builds up as
     the plan comes together, shown only during the step flow
     ---------------------------------------------------------- */
  function updateMiniSummary() {
    const widget = $("#mini-summary");
    if (!widget) return;
    const current = $(".screen.active");
    const onStepScreen = current && STEP_ORDER.includes(current.dataset.screen);
    if (!onStepScreen || !state.venue) {
      widget.hidden = true;
      return;
    }
    const parts = [VENUE_NAMES[state.venue] || state.venue];
    if (state.movies.size) parts.push(`${state.movies.size} movie${state.movies.size > 1 ? "s" : ""}`);
    if (state.transport) parts.push(state.transport === "pickup" ? "pickup" : "meet there");
    widget.textContent = parts.join(" · ");
    widget.hidden = false;

    const movies = selectedMovies();
    const allScheduled = movies.length && movies.every(m => state.schedule[m.id] && state.schedule[m.id].date && state.schedule[m.id].time);
    const complete = !!(state.venue && state.movies.size && allScheduled && state.transport);
    widget.classList.toggle("ready", complete);
  }

  $("#mini-summary").addEventListener("click", () => {
    if ($("#mini-summary").classList.contains("ready")) showScreen("summary");
  });

  /* ----------------------------------------------------------
     MOOD TINT — the page's ambient glow leans toward whichever
     movie was picked most recently, instead of staying gold
     ---------------------------------------------------------- */
  function updateMoodTint() {
    const movies = selectedMovies();
    if (movies.length) {
      document.documentElement.style.setProperty("--mood", movies[movies.length - 1].glow);
    } else {
      document.documentElement.style.removeProperty("--mood");
    }
  }

  function updatePunchcard(current) {
    const currentIndex = STEP_ORDER.indexOf(current);
    $$(".punch").forEach(p => {
      const idx = STEP_ORDER.indexOf(p.dataset.step);
      const isDone = idx < currentIndex;
      p.classList.toggle("done", isDone);
      p.classList.toggle("active", idx === currentIndex);
      p.setAttribute("tabindex", isDone ? "0" : "-1");
      p.setAttribute("role", isDone ? "button" : "presentation");
      if (isDone) p.setAttribute("aria-label", `Back to ${p.dataset.step}`);
      else p.removeAttribute("aria-label");
    });
    const fill = $(".punchcard-fill");
    if (fill) {
      const progress = currentIndex / (STEP_ORDER.length - 1);
      fill.style.transform = `scaleX(${progress})`;
    }
  }

  // Completed steps can be jumped back to — forward steps stay
  // decorative since their prerequisite data may not exist yet.
  $$(".punch").forEach(p => {
    p.addEventListener("click", () => {
      if (p.classList.contains("done")) showScreen(p.dataset.step);
    });
    p.addEventListener("keydown", (e) => {
      if (p.classList.contains("done") && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        showScreen(p.dataset.step);
      }
    });
  });

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  }

  function formatTime(t) {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const h12 = ((h + 11) % 12) + 1;
    return `${h12}:${String(m).padStart(2, "0")} ${period}`;
  }

  function selectedMovies() {
    return MOVIES.filter(m => state.movies.has(m.id));
  }

  /* ----------------------------------------------------------
     MARQUEE / SPARKLE STRAND
     ---------------------------------------------------------- */
  function paintMarquees() {
    $$(".marquee-lights").forEach(el => {
      if (el.dataset.painted) return;
      el.dataset.painted = "true";
      const count = 16;
      for (let i = 0; i < count; i++) {
        const isHeart = i % 5 === 4;
        const bulb = document.createElement("span");
        bulb.className = isHeart ? "bulb bulb--heart" : "bulb";
        if (isHeart) bulb.textContent = "♥";
        bulb.style.animationDelay = `${(i % 8) * 0.18}s`;
        el.appendChild(bulb);
      }
    });
  }

  /* ----------------------------------------------------------
     INTRO -> QUESTION
     ---------------------------------------------------------- */
  $("#btn-intro-next").addEventListener("click", () => showScreen("question"));

  /* ----------------------------------------------------------
     THE DODGING "NO" BUTTON
     ---------------------------------------------------------- */
  const stage = $("#choice-stage");
  const noBtn = $("#btn-no");
  const dodgeCaption = $("#dodge-caption");

  const DODGE_MESSAGES = [
    "Oops, missed me!",
    "Nice try 😏",
    "So close!",
    "You're persistent, I like that.",
    "Okay okay, last chance…"
  ];

  function spawnDodgeSparkles(x, y) {
    for (let i = 0; i < 6; i++) {
      const spark = document.createElement("span");
      spark.className = "dodge-spark";
      spark.textContent = "✦";
      const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      const dist = 26 + Math.random() * 18;
      spark.style.left = `${x}px`;
      spark.style.top = `${y}px`;
      spark.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      spark.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
      stage.appendChild(spark);
      spark.addEventListener("animationend", () => spark.remove());
    }
  }

  function relocateNoButton() {
    const stageRect = stage.getBoundingClientRect();
    const beforeRect = noBtn.getBoundingClientRect();
    spawnDodgeSparkles(
      beforeRect.left - stageRect.left + beforeRect.width / 2,
      beforeRect.top - stageRect.top + beforeRect.height / 2
    );
    noBtn.classList.add("dodging");
    const btnRect = noBtn.getBoundingClientRect();
    const maxX = Math.max(stageRect.width - btnRect.width - 8, 0);
    const maxY = Math.max(stageRect.height - btnRect.height - 8, 0);
    const x = Math.random() * maxX;
    const y = Math.random() * maxY;
    noBtn.style.left = `${x}px`;
    noBtn.style.top = `${y}px`;
  }

  function handleNoAttempt() {
    if (noCount < MAX_DODGES) {
      noCount++;
      relocateNoButton();
      dodgeCaption.textContent = DODGE_MESSAGES[noCount - 1];
    } else {
      openPleaseModal();
    }
  }

  noBtn.addEventListener("click", handleNoAttempt);

  function spawnParticleBurst(x, y, pieces, upward = true) {
    const count = 10;
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("span");
      piece.className = "heart-burst";
      piece.textContent = pieces[Math.floor(Math.random() * pieces.length)];
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const dist = 55 + Math.random() * 50;
      const yBias = upward ? -40 : 35;
      piece.style.left = `${x}px`;
      piece.style.top = `${y}px`;
      piece.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      piece.style.setProperty("--dy", `${Math.sin(angle) * dist + yBias}px`);
      document.body.appendChild(piece);
      piece.addEventListener("animationend", () => piece.remove());
    }
  }

  function burstFrom(el, pieces = ["💛", "✨", "🎬"], upward = true) {
    const rect = el.getBoundingClientRect();
    spawnParticleBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, pieces, upward);
  }

  $("#btn-yes").addEventListener("click", (e) => {
    burstFrom(e.currentTarget);
    proceedToPlanning();
  });
  $("#btn-please-yes").addEventListener("click", (e) => {
    burstFrom(e.currentTarget);
    closePleaseModal();
    proceedToPlanning();
  });
  $("#btn-please-no").addEventListener("click", (e) => {
    burstFrom(e.currentTarget, ["💔", "🕯️"], false);
    closePleaseModal();
    showScreen("sad");
  });
  $("#btn-reconsider").addEventListener("click", () => {
    noCount = 0;
    noBtn.classList.remove("dodging");
    noBtn.style.left = "";
    noBtn.style.top = "";
    dodgeCaption.textContent = "No pressure. Truly.";
    showScreen("question");
  });

  function openPleaseModal() {
    $("#modal-please").hidden = false;
  }
  function closePleaseModal() {
    $("#modal-please").hidden = true;
  }

  function proceedToPlanning() {
    showScreen("venue");
  }

  /* ----------------------------------------------------------
     BACK BUTTONS (generic)
     ---------------------------------------------------------- */
  $$("[data-back]").forEach(btn => {
    btn.addEventListener("click", () => showScreen(btn.dataset.back));
  });

  /* ----------------------------------------------------------
     ROVING ARROW-KEY NAVIGATION — arrow keys hop focus between
     sibling cards in the same grid; Home/End jump to the ends
     ---------------------------------------------------------- */
  document.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const card = e.target.closest(".option-card, .movie-card");
    if (!card) return;
    const grid = card.parentElement;
    const siblings = Array.from(grid.children).filter(el => el.matches(".option-card, .movie-card"));
    const idx = siblings.indexOf(card);
    if (idx === -1) return;
    let nextIdx = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") nextIdx = (idx + 1) % siblings.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") nextIdx = (idx - 1 + siblings.length) % siblings.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = siblings.length - 1;
    if (nextIdx !== idx) {
      e.preventDefault();
      siblings[nextIdx].focus();
    }
  });

  /* ----------------------------------------------------------
     VENUE
     ---------------------------------------------------------- */
  $$(".venue-grid .option-card").forEach(card => {
    card.addEventListener("click", () => {
      $$(".venue-grid .option-card").forEach(c => c.classList.remove("selected"));
      card.classList.add("selected");
      state.venue = card.dataset.venue;
      setLocked($("#btn-venue-next"), false);
      updateMiniSummary();
    });
  });
  $("#btn-venue-next").addEventListener("click", (e) => {
    if (!state.venue) { nudge(e.currentTarget, "Pick a mall first 🏬"); return; }
    renderMoviesForVenue();
    showScreen("movies");
  });

  function renderMoviesForVenue() {
    MOVIES.forEach(movie => {
      const card = $(`.movie-card[data-movie-id="${movie.id}"]`);
      const badge = $(".movie-status", card);
      const note = movie.unavailableNote && movie.unavailableNote[state.venue];
      if (note) {
        badge.textContent = `🕰️ ${note}`;
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }

      const link = $(".movie-link", card);
      const href = movie.links && movie.links[state.venue];
      if (href) {
        link.href = href;
        link.hidden = false;
      } else {
        link.hidden = true;
      }
    });
  }

  /* ----------------------------------------------------------
     MOVIES
     ---------------------------------------------------------- */
  const moviesGrid = $("#movies-grid");
  MOVIES.forEach(movie => {
    // Using a div (not a button) because it contains a nested <a> showtimes
    // link — buttons can't legally contain interactive children.
    const card = document.createElement("div");
    card.className = "movie-card spotlight";
    card.dataset.movieId = movie.id;
    card.style.setProperty("--glow", movie.glow);
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", "false");
    card.innerHTML = `
      <div class="movie-card-inner">
        <div class="movie-card-face movie-card-front">
          <span class="movie-photo">
            <span class="movie-poster" style="background:${movie.color}">${movie.icon}</span>
          </span>
          <span class="movie-info">
            <h3>${movie.title}</h3>
            <p class="movie-meta">${movie.genre}</p>
            <p class="movie-status" hidden></p>
            <p class="movie-blurb">${movie.blurb}</p>
            <a class="movie-link" href="#" target="_blank" rel="noopener" hidden>View showtimes ↗</a>
          </span>
          <button type="button" class="movie-info-btn" aria-label="Why this one?">ⓘ</button>
          <span class="movie-check">✓</span>
        </div>
        <div class="movie-card-face movie-card-back">
          <p class="movie-back-title">${movie.title}</p>
          <p class="movie-back-genre">${movie.genre}</p>
          <p class="movie-back-blurb">${movie.blurb}</p>
          <button type="button" class="movie-back-close">← back</button>
        </div>
      </div>
    `;
    function toggleCard() {
      const selected = card.classList.toggle("selected");
      card.setAttribute("aria-pressed", String(selected));
      if (selected) state.movies.add(movie.id);
      else {
        state.movies.delete(movie.id);
        delete state.schedule[movie.id];
      }
      updateMovieCount();
      updateMoodTint();
      updateMiniSummary();
    }
    card.addEventListener("click", (e) => {
      if (e.target.closest("a")) return; // let the showtimes link work normally
      if (e.target.closest(".movie-info-btn, .movie-back-close")) {
        card.classList.toggle("flipped");
        return;
      }
      toggleCard();
    });
    card.addEventListener("keydown", (e) => {
      if (e.target.closest("a, .movie-info-btn, .movie-back-close")) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleCard();
      }
    });
    moviesGrid.appendChild(card);
  });

  function updateMovieCount() {
    const n = state.movies.size;
    const el = $("#movie-count");
    const isFullHouse = n === MOVIES.length;
    const wasFullHouse = el.dataset.full === "true";
    el.textContent = n === 0
      ? "0 selected"
      : `${n} movie${n > 1 ? "s" : ""} selected${isFullHouse ? " — full house! 🎉" : ""}`;
    el.classList.remove("pop");
    void el.offsetWidth; // restart the pop animation
    el.classList.add("pop");
    if (isFullHouse && !wasFullHouse) burstFrom(el, ["🎉", "✨", "🍿"], true);
    el.dataset.full = String(isFullHouse);
    setLocked($("#btn-movies-next"), n === 0);
  }

  $("#btn-movies-next").addEventListener("click", (e) => {
    if (state.movies.size === 0) { nudge(e.currentTarget, "Pick at least one movie 🎬"); return; }
    renderScheduleScreen();
    showScreen("schedule");
  });

  /* ----------------------------------------------------------
     SCHEDULE (each movie is its own standalone outing — own date,
     wide-open time; suggestion chips are quick-fill only, not a
     hard constraint)
     ---------------------------------------------------------- */
  const scheduleList = $("#schedule-list");
  const todayISO = new Date().toISOString().split("T")[0];

  // Countdown text lives here (used by the per-movie schedule chip); the
  // day-math itself is daysUntil(), defined further down with its sibling
  // buildCountdownBadge() — function declarations hoist, so this is safe.
  function describeCountdown(dateStr) {
    if (!dateStr) return null;
    const days = daysUntil(dateStr);
    if (days > 1) return `📅 ${days} days`;
    if (days === 1) return "📅 Tomorrow";
    if (days === 0) return "📅 Today";
    return null;
  }

  function renderScheduleScreen() {
    $("#schedule-venue-name").textContent = VENUE_NAMES[state.venue] || "cinema";
    scheduleList.innerHTML = "";

    selectedMovies().forEach(movie => {
      const times = movie.schedules[state.venue] || [];
      const note = movie.unavailableNote && movie.unavailableNote[state.venue];
      const existing = state.schedule[movie.id] || {};
      const block = document.createElement("div");
      block.className = "schedule-block spotlight";

      block.innerHTML = `
        <div class="schedule-block-head">
          <h3>${movie.title}</h3>
          <span class="schedule-countdown" hidden></span>
          <span class="schedule-ready" hidden>✓ Set</span>
          ${note ? `<span class="schedule-flag">🕰️ ${note}</span>` : ""}
        </div>
        <div class="schedule-fields">
          <label class="field field-date-inline">
            <span>Date</span>
            <input type="date" class="schedule-date" data-movie="${movie.id}" min="${todayISO}" value="${existing.date || ""}">
          </label>
          <label class="field field-time-inline">
            <span>Time</span>
            <input type="time" class="schedule-time" data-movie="${movie.id}" value="${existing.time || ""}">
          </label>
        </div>
        ${times.length ? `
          <div class="time-suggestions">
            <span class="time-suggestions-label">Tap to fill in</span>
            <div class="time-row">
              ${times.map(t => `<button type="button" class="time-pill" data-movie="${movie.id}" data-time="${t}">${formatTime(t)}</button>`).join("")}
            </div>
          </div>
        ` : ""}
      `;

      const dateField = $(".schedule-date", block);
      const timeField = $(".schedule-time", block);
      const readyBadge = $(".schedule-ready", block);
      const countdownBadge = $(".schedule-countdown", block);
      const refreshReady = () => {
        const s = state.schedule[movie.id];
        readyBadge.hidden = !(s && s.date && s.time);
        const desc = s && describeCountdown(s.date);
        countdownBadge.hidden = !desc;
        if (desc) countdownBadge.textContent = desc;
      };
      dateField.addEventListener("change", () => {
        state.schedule[movie.id] = { ...(state.schedule[movie.id] || {}), date: dateField.value };
        refreshReady();
        checkScheduleReady();
      });
      timeField.addEventListener("change", () => {
        state.schedule[movie.id] = { ...(state.schedule[movie.id] || {}), time: timeField.value };
        $$(".time-pill", block).forEach(p => p.classList.toggle("selected", p.dataset.time === timeField.value));
        refreshReady();
        checkScheduleReady();
      });
      $$(".time-pill", block).forEach(pill => {
        if (existing.time === pill.dataset.time) pill.classList.add("selected");
        pill.addEventListener("click", () => {
          timeField.value = pill.dataset.time;
          state.schedule[movie.id] = { ...(state.schedule[movie.id] || {}), time: pill.dataset.time };
          $$(".time-pill", block).forEach(p => p.classList.remove("selected"));
          pill.classList.add("selected");
          refreshReady();
          checkScheduleReady();
        });
      });
      refreshReady();

      scheduleList.appendChild(block);
    });

    checkScheduleReady();
  }

  function checkScheduleReady() {
    const ready = selectedMovies().every(m => {
      const s = state.schedule[m.id];
      return !!(s && s.date && s.time);
    });
    setLocked($("#btn-schedule-next"), !ready);
    updateMiniSummary();
  }

  $("#btn-schedule-next").addEventListener("click", (e) => {
    const ready = selectedMovies().every(m => {
      const s = state.schedule[m.id];
      return !!(s && s.date && s.time);
    });
    if (!ready) { nudge(e.currentTarget, "Set a date and time for each pick 🗓️"); return; }
    showScreen("transport");
  });

  /* ----------------------------------------------------------
     TRANSPORT
     ---------------------------------------------------------- */
  $$(".transport-grid .option-card").forEach(card => {
    card.addEventListener("click", () => {
      $$(".transport-grid .option-card").forEach(c => c.classList.remove("selected"));
      card.classList.add("selected");
      state.transport = card.dataset.transport;
      setLocked($("#btn-transport-next"), false);
      updateMiniSummary();
    });
  });
  $("#btn-transport-next").addEventListener("click", (e) => {
    if (!state.transport) { nudge(e.currentTarget, "How are we getting there? 🚗"); return; }
    buildRecap("#recap");
    showScreen("summary");
  });

  /* ----------------------------------------------------------
     SUMMARY
     ---------------------------------------------------------- */
  function buildRecap(targetSel) {
    const target = $(targetSel);
    const movies = selectedMovies();
    const transportLabel = state.transport === "pickup" ? "I'll pick you up 🚗" : "We meet at the mall 📍";

    const movieRows = movies.map(m => {
      const s = state.schedule[m.id] || {};
      return ["🎬", m.title, `${formatDate(s.date)} · ${formatTime(s.time)}`];
    });

    const rows = [
      ["🏬", "Venue", VENUE_NAMES[state.venue] || state.venue],
      ...movieRows,
      ["🚗", "Transport", transportLabel]
    ];

    target.innerHTML = rows.map(([icon, label, value]) => `
      <div class="recap-row">
        <span class="recap-icon">${icon}</span>
        <div>
          <dt class="recap-label">${label}</dt>
          <dd class="recap-value">${value}</dd>
        </div>
      </div>
    `).join("");
  }

  /* ----------------------------------------------------------
     CONFIRMATION EMAIL — fired once, when the date gets confirmed.
     Static site, no backend: FormSubmit.co relays the POST straight
     to an inbox without any server-side code or API key. The very
     first submission triggers a one-time activation email to that
     inbox; every submission after that lands silently.
     ---------------------------------------------------------- */
  const CONFIRMATION_EMAIL = "sidelinearigorat@gmail.com";

  function buildEmailPayload() {
    const movies = selectedMovies();
    const payload = {
      _subject: "🎬 It's a date! Hypothetically Speaking — plan confirmed",
      _template: "table",
      _captcha: "false",
      "Venue": VENUE_NAMES[state.venue] || state.venue,
      "Transport": state.transport === "pickup" ? "I'll pick you up 🚗" : "We meet at the mall 📍",
      "Confirmed at": new Date().toLocaleString()
    };
    movies.forEach((m, i) => {
      const s = state.schedule[m.id] || {};
      payload[`Movie ${i + 1}`] = m.title;
      payload[`Movie ${i + 1} — when`] = `${formatDate(s.date)} · ${formatTime(s.time)}`;
    });
    return payload;
  }

  // FormSubmit answers with HTTP 200 even when it refuses the request (e.g.
  // "page opened as a local file, not through a web server") — the failure
  // is only visible in the JSON body, so a plain fetch().catch() never sees
  // it. Check `success` explicitly, and fall back to a mailto: with the
  // full plan pre-filled so a confirmation goes out one way or another.
  function sendConfirmationEmail() {
    const payload = buildEmailPayload();
    fetch(`https://formsubmit.co/ajax/${CONFIRMATION_EMAIL}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        if (!data || data.success === "false" || data.success === false) {
          throw new Error((data && data.message) || "FormSubmit rejected the request");
        }
      })
      .catch(err => {
        console.warn("Confirmation email via FormSubmit didn't send, opening a mailto fallback instead:", err);
        openMailtoFallback(payload);
      });
  }

  function openMailtoFallback(payload) {
    const subject = payload._subject;
    const body = Object.entries(payload)
      .filter(([key]) => !key.startsWith("_"))
      .map(([key, value]) => `${key}: ${value}`)
      .join("\n");
    window.location.href = `mailto:${CONFIRMATION_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function triggerFlash() {
    const flash = $(".flash-overlay");
    if (!flash) return;
    flash.classList.remove("flash-active");
    void flash.offsetWidth; // restart the animation
    flash.classList.add("flash-active");
  }

  function daysUntil(dateStr) {
    const target = new Date(dateStr + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target - today) / 86400000);
  }

  function buildCountdownBadge() {
    const badge = $("#countdown-badge");
    if (!badge) return;
    const dates = selectedMovies().map(m => state.schedule[m.id] && state.schedule[m.id].date).filter(Boolean).sort();
    if (!dates.length) { badge.hidden = true; return; }
    const days = daysUntil(dates[0]);
    badge.textContent = days > 1 ? `📅 ${days} days to go`
      : days === 1 ? "📅 Tomorrow!"
      : days === 0 ? "📅 Today!"
      : "📅 Locked in";
    badge.hidden = false;
  }

  function buildShareText() {
    const lines = [
      `🏬 ${VENUE_NAMES[state.venue] || state.venue}`,
      ...selectedMovies().map(m => {
        const s = state.schedule[m.id] || {};
        return `🎬 ${m.title} — ${formatDate(s.date)} · ${formatTime(s.time)}`;
      }),
      state.transport === "pickup" ? "🚗 I'll pick you up" : "📍 We meet at the mall"
    ];
    return lines.join("\n");
  }

  function showToast(msg) {
    let toast = $(".share-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "share-toast";
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  $("#btn-share").addEventListener("click", async () => {
    const text = buildShareText();
    if (navigator.share) {
      try {
        await navigator.share({ title: "Hypothetically Speaking 🎟️", text });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return; // user cancelled the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied the plan to your clipboard ✓");
    } catch (err) {
      showToast("Couldn't copy — screenshot it instead!");
    }
  });

  $("#btn-confirm").addEventListener("click", () => {
    triggerFlash();
    buildRecap("#recap-final");
    buildCountdownBadge();
    showScreen("celebrate");
    launchConfetti();
    playChime();
    sendConfirmationEmail();
    const stamp = $("#confirm-stamp");
    if (stamp) {
      stamp.classList.remove("stamp-in");
      void stamp.offsetWidth; // restart the animation
      stamp.classList.add("stamp-in");
    }
  });

  /* ----------------------------------------------------------
     CONFETTI
     ---------------------------------------------------------- */
  function launchConfetti() {
    const field = $("#confetti-field");
    field.innerHTML = "";
    const pieces = ["🎬", "🍿", "🎟️", "❤️", "✨", "💌"];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const total = reduced ? 0 : 45;
    for (let i = 0; i < total; i++) {
      const span = document.createElement("span");
      span.className = "confetti-piece";
      span.textContent = pieces[Math.floor(Math.random() * pieces.length)];
      span.style.left = `${Math.random() * 100}vw`;
      span.style.animationDuration = `${3 + Math.random() * 2.5}s`;
      span.style.animationDelay = `${Math.random() * 1.2}s`;
      span.style.fontSize = `${0.9 + Math.random() * 1}rem`;
      field.appendChild(span);
    }
  }

  /* ----------------------------------------------------------
     POINTER TRACKING — spotlight, tilt, starfield parallax,
     cursor glow, and the celebrate-screen trail all read the
     same pointermove event, merged into one delegated listener
     instead of five separate ones each re-querying the DOM.
     Gated to fine pointers only: on touch devices, pointermove
     also fires during ordinary scroll drags, which was leaving
     cards stuck mid-tilt with no matching pointerout to reset
     them — touch gets its own tap-driven interactions instead.
     ---------------------------------------------------------- */
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointerFine = window.matchMedia("(pointer: fine)").matches;
  const starfield = $(".starfield");
  const celebrateScreen = document.querySelector('.screen[data-screen="celebrate"]');
  let lastTrailTime = 0;

  let cursorGlow = null;
  if (!reduceMotion && pointerFine && window.matchMedia("(hover: hover)").matches) {
    cursorGlow = document.createElement("div");
    cursorGlow.className = "cursor-glow";
    document.body.appendChild(cursorGlow);
    document.addEventListener("pointerleave", () => { cursorGlow.style.opacity = "0"; });
  }

  if (pointerFine) {
    document.addEventListener("pointermove", (e) => {
      const spot = e.target.closest(".spotlight");
      if (spot) {
        const rect = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        spot.style.setProperty("--my", `${e.clientY - rect.top}px`);
        if (!reduceMotion && (spot.classList.contains("option-card") || spot.classList.contains("movie-card"))) {
          const px = (e.clientX - rect.left) / rect.width - 0.5;
          const py = (e.clientY - rect.top) / rect.height - 0.5;
          spot.style.transform = `perspective(700px) rotateX(${(-py * 8).toFixed(2)}deg) rotateY(${(px * 8).toFixed(2)}deg) translateY(-3px) scale(1.015)`;
        } else if (!reduceMotion && spot.classList.contains("ticket--solo")) {
          // A much gentler tilt on the solo tickets — enough to feel like
          // glass catching light, not so much it distracts from reading.
          const px = (e.clientX - rect.left) / rect.width - 0.5;
          const py = (e.clientY - rect.top) / rect.height - 0.5;
          spot.style.transform = `perspective(1400px) rotateX(${(-py * 3).toFixed(2)}deg) rotateY(${(px * 3).toFixed(2)}deg)`;
        }
      }

      if (reduceMotion) return;

      const x = (e.clientX / window.innerWidth - 0.5) * 18;
      const y = (e.clientY / window.innerHeight - 0.5) * 18;
      if (starfield) starfield.style.transform = `translate(${x}px, ${y}px)`;
      if (cursorGlow) {
        cursorGlow.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
        cursorGlow.style.opacity = "1";
      }
      if (celebrateScreen && celebrateScreen.classList.contains("active")) {
        const now = Date.now();
        if (now - lastTrailTime >= 70) {
          lastTrailTime = now;
          const trail = document.createElement("span");
          trail.className = "cursor-trail";
          trail.textContent = ["✦", "✨", "·"][Math.floor(Math.random() * 3)];
          trail.style.left = `${e.clientX}px`;
          trail.style.top = `${e.clientY}px`;
          document.body.appendChild(trail);
          trail.addEventListener("animationend", () => trail.remove());
        }
      }
    });

    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest(".option-card, .movie-card, .ticket--solo");
      if (!el || el.contains(e.relatedTarget)) return;
      el.style.transform = "";
    });
  }

  /* ----------------------------------------------------------
     TOUCH SPOTLIGHT — since hover doesn't exist on touch, a tap
     lights the glow briefly at the touch point instead
     ---------------------------------------------------------- */
  if (window.matchMedia("(pointer: coarse)").matches) {
    document.addEventListener("touchstart", (e) => {
      const el = e.target.closest(".spotlight");
      if (!el) return;
      const touch = e.touches[0];
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${touch.clientX - rect.left}px`);
      el.style.setProperty("--my", `${touch.clientY - rect.top}px`);
      el.classList.add("spotlight-tap");
      clearTimeout(el._spotlightTapTimer);
      el._spotlightTapTimer = setTimeout(() => el.classList.remove("spotlight-tap"), 500);
    }, { passive: true });
  }

  /* ----------------------------------------------------------
     SWIPE NAVIGATION — a horizontal swipe moves between steps
     on touch devices: right to go back, left to go forward (only
     when the current step's own Next button would allow it)
     ---------------------------------------------------------- */
  if (!pointerFine) {
    let swipeStartX = 0;
    let swipeStartY = 0;
    document.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      swipeStartX = e.touches[0].clientX;
      swipeStartY = e.touches[0].clientY;
    }, { passive: true });

    document.addEventListener("touchend", (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - swipeStartX;
      const dy = e.changedTouches[0].clientY - swipeStartY;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

      const current = $(".screen.active");
      if (!current) return;
      const idx = STEP_ORDER.indexOf(current.dataset.screen);
      if (idx === -1) return; // swiping only moves between the numbered steps

      if (dx > 0 && idx > 0) {
        showScreen(STEP_ORDER[idx - 1]);
      } else if (dx < 0 && idx < STEP_ORDER.length - 1) {
        const forwardBtn = current.querySelector(".nav-row .btn-primary");
        if (forwardBtn && !forwardBtn.disabled) showScreen(STEP_ORDER[idx + 1]);
      }
    }, { passive: true });
  }

  /* ----------------------------------------------------------
     RIPPLE — a quick expanding ring of light on click
     ---------------------------------------------------------- */
  document.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    const el = e.target.closest(".btn-primary, .option-card, .movie-card");
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    ripple.style.left = `${e.clientX - rect.left}px`;
    ripple.style.top = `${e.clientY - rect.top}px`;
    el.appendChild(ripple);
    ripple.addEventListener("animationend", () => ripple.remove());
  });

  /* ----------------------------------------------------------
     POSTER POKE — a little bounce when a movie poster gets tapped
     ---------------------------------------------------------- */
  document.addEventListener("click", (e) => {
    const poster = e.target.closest(".movie-poster");
    if (!poster) return;
    poster.classList.remove("poked");
    void poster.offsetWidth; // restart the animation
    poster.classList.add("poked");
  });

  /* ----------------------------------------------------------
     CURTAIN RISE — clean up the one-time reveal panels once
     they've slid clear, so they can't catch stray clicks
     ---------------------------------------------------------- */
  $$(".curtain").forEach(c => c.addEventListener("animationend", () => c.remove()));

  /* ----------------------------------------------------------
     INIT
     ---------------------------------------------------------- */
  paintMarquees();
})();