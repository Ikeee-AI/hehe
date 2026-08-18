(() => {
  "use strict";

  /* ----------------------------------------------------------
     DATA
     ---------------------------------------------------------- */
  const VENUE_NAMES = {
    SM: "SM City Bacolod",
    Ayala: "Ayala Malls Capitol Central"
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
      blurb: "Zombies, chaos, occasional dramatic slow-mo walking.",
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
    schedule: {},          // movieId -> { date: "yyyy-mm-dd", time: "HH:MM" } or { tbc: true }
    transport: null
  };
  let noCount = 0;

  /* ----------------------------------------------------------
     HELPERS
     ---------------------------------------------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function showScreen(name) {
    $$(".screen").forEach(s => s.classList.toggle("active", s.dataset.screen === name));
    const punchcard = $("#punchcard");
    if (STEP_ORDER.includes(name)) {
      punchcard.hidden = false;
      updatePunchcard(name);
    } else {
      punchcard.hidden = true;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updatePunchcard(current) {
    const currentIndex = STEP_ORDER.indexOf(current);
    $$(".punch").forEach(p => {
      const idx = STEP_ORDER.indexOf(p.dataset.step);
      p.classList.toggle("done", idx < currentIndex);
      p.classList.toggle("active", idx === currentIndex);
    });
  }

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

  function relocateNoButton() {
    noBtn.classList.add("dodging");
    const stageRect = stage.getBoundingClientRect();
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

  $("#btn-yes").addEventListener("click", () => proceedToPlanning());
  $("#btn-please-yes").addEventListener("click", () => {
    closePleaseModal();
    proceedToPlanning();
  });
  $("#btn-please-no").addEventListener("click", () => {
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
     VENUE
     ---------------------------------------------------------- */
  $$(".venue-grid .option-card").forEach(card => {
    card.addEventListener("click", () => {
      $$(".venue-grid .option-card").forEach(c => c.classList.remove("selected"));
      card.classList.add("selected");
      state.venue = card.dataset.venue;
      $("#btn-venue-next").disabled = false;
    });
  });
  $("#btn-venue-next").addEventListener("click", () => {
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
    card.className = "movie-card";
    card.dataset.movieId = movie.id;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", "false");
    card.innerHTML = `
      <span class="movie-poster" style="background:${movie.color}">${movie.icon}</span>
      <span class="movie-info">
        <h3>${movie.title}</h3>
        <p class="movie-meta">${movie.genre}</p>
        <p class="movie-status" hidden></p>
        <p class="movie-blurb">${movie.blurb}</p>
        <a class="movie-link" href="#" target="_blank" rel="noopener" hidden>View showtimes ↗</a>
      </span>
      <span class="movie-check">✓</span>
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
    }
    card.addEventListener("click", (e) => {
      if (e.target.closest("a")) return; // let the showtimes link work normally
      toggleCard();
    });
    card.addEventListener("keydown", (e) => {
      if (e.target.closest("a")) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleCard();
      }
    });
    moviesGrid.appendChild(card);
  });

  function updateMovieCount() {
    const n = state.movies.size;
    $("#movie-count").textContent = n === 0 ? "0 selected" : `${n} movie${n > 1 ? "s" : ""} selected`;
    $("#btn-movies-next").disabled = n === 0;
  }

  $("#btn-movies-next").addEventListener("click", () => {
    renderScheduleScreen();
    showScreen("schedule");
  });

  /* ----------------------------------------------------------
     SCHEDULE (each selected movie gets its own date + showtime,
     same as booking them as separate outings)
     ---------------------------------------------------------- */
  const scheduleList = $("#schedule-list");
  const todayISO = new Date().toISOString().split("T")[0];

  function renderScheduleScreen() {
    $("#schedule-venue-name").textContent = VENUE_NAMES[state.venue] || "cinema";
    scheduleList.innerHTML = "";

    selectedMovies().forEach(movie => {
      const times = movie.schedules[state.venue] || [];
      const note = movie.unavailableNote && movie.unavailableNote[state.venue];
      const block = document.createElement("div");
      block.className = "schedule-block";

      if (times.length) {
        const existing = state.schedule[movie.id] && !state.schedule[movie.id].tbc
          ? state.schedule[movie.id]
          : {};
        block.innerHTML = `
          <h3>${movie.title}</h3>
          <label class="field field-date-inline">
            <span>Date</span>
            <input type="date" class="schedule-date" data-movie="${movie.id}" min="${todayISO}" value="${existing.date || ""}">
          </label>
          <div class="time-row">
            ${times.map(t => `<button type="button" class="time-pill" data-movie="${movie.id}" data-time="${t}">${formatTime(t)}</button>`).join("")}
          </div>
        `;
        const dateField = $(".schedule-date", block);
        dateField.addEventListener("change", () => {
          state.schedule[movie.id] = { ...(state.schedule[movie.id] || {}), date: dateField.value };
          checkScheduleReady();
        });
        $$(".time-pill", block).forEach(pill => {
          if (existing.time === pill.dataset.time) pill.classList.add("selected");
          pill.addEventListener("click", () => {
            state.schedule[movie.id] = { ...(state.schedule[movie.id] || {}), time: pill.dataset.time };
            $$(".time-pill", block).forEach(p => p.classList.remove("selected"));
            pill.classList.add("selected");
            checkScheduleReady();
          });
        });
      } else {
        state.schedule[movie.id] = { tbc: true };
        block.innerHTML = `
          <h3>${movie.title}</h3>
          <p class="schedule-tbc">🕰️ ${note || "Showtime not yet announced — we'll lock this in closer to the date."}</p>
        `;
      }

      scheduleList.appendChild(block);
    });

    checkScheduleReady();
  }

  function checkScheduleReady() {
    const ready = selectedMovies().every(m => {
      const s = state.schedule[m.id];
      if (!s) return false;
      if (s.tbc) return true;
      return !!(s.date && s.time);
    });
    $("#btn-schedule-next").disabled = !ready;
  }

  $("#btn-schedule-next").addEventListener("click", () => showScreen("transport"));

  /* ----------------------------------------------------------
     TRANSPORT
     ---------------------------------------------------------- */
  $$(".transport-grid .option-card").forEach(card => {
    card.addEventListener("click", () => {
      $$(".transport-grid .option-card").forEach(c => c.classList.remove("selected"));
      card.classList.add("selected");
      state.transport = card.dataset.transport;
      $("#btn-transport-next").disabled = false;
    });
  });
  $("#btn-transport-next").addEventListener("click", () => {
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
      const value = s.tbc
        ? "Showtime TBC — we'll confirm closer to the date"
        : `${formatDate(s.date)} · ${formatTime(s.time)}`;
      return ["🎬", m.title, value];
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

  $("#btn-confirm").addEventListener("click", () => {
    buildRecap("#recap-final");
    showScreen("celebrate");
    launchConfetti();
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
     INIT
     ---------------------------------------------------------- */
  paintMarquees();
})();