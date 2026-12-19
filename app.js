// Main app logic: settings, run loop and rendering
(function () {
  "use strict";

  const cfg = window.DUC_CONFIG;
  const Gen = window.DUC_Generator;
  const Check = window.DUC_Checker;
  const Exp = window.DUC_Export;

  const STORAGE_KEY = "duc-settings-v1";

  const $ = function (id) { return document.getElementById(id); };

  const ui = {
    length: $("length"),
    useLetters: $("useLetters"),
    useNumbers: $("useNumbers"),
    count: $("count"),
    delay: $("delay"),
    modeDemo: $("modeDemo"),
    modeLive: $("modeLive"),
    workerUrl: $("workerUrl"),
    workerField: $("workerField"),
    modeBadge: $("modeBadge"),
    nowLabel: $("nowLabel"),
    nowName: $("nowName"),
    nowChip: $("nowChip"),
    progressBar: $("progressBar"),
    progressFill: $("progressFill"),
    progressText: $("progressText"),
    progressNote: $("progressNote"),
    startBtn: $("startBtn"),
    stopBtn: $("stopBtn"),
    retryBtn: $("retryBtn"),
    resetBtn: $("resetBtn"),
    statAvailable: $("statAvailable"),
    statTaken: $("statTaken"),
    statPending: $("statPending"),
    statSpeed: $("statSpeed"),
    countAll: $("countAll"),
    countAvailable: $("countAvailable"),
    countTaken: $("countTaken"),
    countPending: $("countPending"),
    list: $("resultList"),
    empty: $("emptyState"),
    tabs: document.querySelectorAll("[data-filter]"),
    copyBtn: $("copyBtn"),
    txtBtn: $("txtBtn"),
    csvBtn: $("csvBtn"),
    jsonBtn: $("jsonBtn"),
    toast: $("toast")
  };

  const settingInputs = [
    ui.length, ui.useLetters, ui.useNumbers, ui.count, ui.delay,
    ui.modeDemo, ui.modeLive, ui.workerUrl
  ];

  const state = {
    running: false,
    controller: null,
    results: [],
    byName: new Map(),
    seen: new Set(),
    retryQueue: [],
    filter: "all",
    target: 0,
    runDone: 0,
    runStartedAt: 0,
    extraDelay: 0,
    currentName: null,
    renderQueued: false
  };

  let toastTimer = null;

  // ---------- Settings ----------

  function clamp(value, min, max, fallback) {
    const n = parseInt(value, 10);
    if (isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function readSettings() {
    const useLetters = ui.useLetters.checked;
    const useNumbers = ui.useNumbers.checked;
    return {
      mode: ui.modeLive.checked ? "live" : "demo",
      workerUrl: ui.workerUrl.value.trim(),
      length: clamp(ui.length.value, 2, 8, 4),
      useLetters: useLetters,
      useNumbers: useNumbers,
      charset: Gen.buildCharset(useLetters, useNumbers),
      count: clamp(ui.count.value, 1, 100000, 200),
      delay: clamp(ui.delay.value, cfg.minDelayMs, 600000, 1500)
    };
  }

  function saveSettings(s) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        mode: s.mode,
        workerUrl: s.workerUrl,
        length: s.length,
        useLetters: s.useLetters,
        useNumbers: s.useNumbers,
        count: s.count,
        delay: s.delay
      }));
    } catch (err) { /* storage can be unavailable, ignore */ }
  }

  function loadSettings() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (err) { saved = {}; }

    ui.length.value = saved.length || 4;
    ui.useLetters.checked = saved.useLetters !== false;
    ui.useNumbers.checked = saved.useNumbers !== false;
    ui.count.value = saved.count || 200;
    ui.delay.value = saved.delay || 1500;
    ui.workerUrl.value = saved.workerUrl || cfg.workerUrl || "";

    const mode = saved.mode || (ui.workerUrl.value ? "live" : "demo");
    ui.modeLive.checked = mode === "live";
    ui.modeDemo.checked = mode !== "live";
  }

  function applyModeUI() {
    const live = ui.modeLive.checked;
    ui.workerField.hidden = !live;
    ui.modeBadge.dataset.mode = live ? "live" : "demo";
    ui.modeBadge.textContent = live ? "Live mode" : "Demo mode";
  }

  // ---------- Small helpers ----------

  function toast(message) {
    ui.toast.textContent = message;
    ui.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { ui.toast.hidden = true; }, 2600);
  }

  function setNote(text) {
    ui.progressNote.textContent = text || "";
  }

  function setRunningUI(running) {
    ui.startBtn.disabled = running;
    ui.stopBtn.disabled = !running;
    ui.retryBtn.disabled = running;
    ui.resetBtn.disabled = running;
    settingInputs.forEach(function (input) { input.disabled = running; });
  }

  function showNow(name, status, label) {
    ui.nowLabel.textContent = label;
    if (name) {
      ui.nowName.textContent = name;
      ui.nowName.classList.remove("idle");
    }
    if (status) {
      ui.nowChip.hidden = false;
      ui.nowChip.textContent = status;
      ui.nowChip.className = "chip chip-" + status.toLowerCase();
    } else {
      ui.nowChip.hidden = true;
    }
  }

  function formatTime(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  // ---------- Rendering ----------

  function scheduleRender() {
    if (state.renderQueued) return;
    state.renderQueued = true;
    requestAnimationFrame(render);
  }

  function buildRow(entry) {
    const li = document.createElement("li");
    li.className = "row";

    const main = document.createElement("div");
    main.className = "row-main";
    const name = document.createElement("span");
    name.className = "row-name";
    name.textContent = entry.username;
    main.appendChild(name);

    const noteText = entry.note || (entry.checkedAt ? formatTime(entry.checkedAt) : "");
    if (noteText) {
      const note = document.createElement("span");
      note.className = "row-note";
      note.textContent = noteText;
      main.appendChild(note);
    }
    li.appendChild(main);

    const chip = document.createElement("span");
    chip.className = "chip chip-" + entry.status.toLowerCase();
    chip.textContent = entry.status;
    li.appendChild(chip);

    if (entry.status === "AVAILABLE") {
      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.className = "row-copy";
      copyButton.dataset.name = entry.username;
      copyButton.textContent = "Copy";
      li.appendChild(copyButton);
    } else {
      const spacer = document.createElement("span");
      spacer.className = "row-spacer";
      li.appendChild(spacer);
    }

    return li;
  }

  function render() {
    state.renderQueued = false;

    let available = 0, taken = 0, pending = 0;
    state.results.forEach(function (r) {
      if (r.status === "AVAILABLE") available++;
      else if (r.status === "TAKEN") taken++;
      else pending++;
    });

    ui.statAvailable.textContent = available;
    ui.statTaken.textContent = taken;
    ui.statPending.textContent = pending;
    ui.countAll.textContent = state.results.length;
    ui.countAvailable.textContent = available;
    ui.countTaken.textContent = taken;
    ui.countPending.textContent = pending;

    // Speed
    if (state.runDone > 0 && state.runStartedAt) {
      const minutes = (Date.now() - state.runStartedAt) / 60000;
      ui.statSpeed.textContent = minutes > 0 ? (state.runDone / minutes).toFixed(1) : "-";
    }

    // Progress
    const percent = state.target > 0 ? Math.min(100, (state.runDone / state.target) * 100) : 0;
    ui.progressFill.style.width = percent + "%";
    ui.progressBar.setAttribute("aria-valuenow", String(Math.round(percent)));
    ui.progressText.textContent = state.runDone + " / " + state.target;

    // Export buttons
    ui.copyBtn.disabled = available === 0;
    ui.txtBtn.disabled = available === 0;
    ui.csvBtn.disabled = state.results.length === 0;
    ui.jsonBtn.disabled = state.results.length === 0;
    ui.retryBtn.disabled = state.running || pending === 0;

    // List (newest first)
    const fragment = document.createDocumentFragment();
    let shown = 0;
    for (let i = state.results.length - 1; i >= 0 && shown < cfg.maxRows; i--) {
      const entry = state.results[i];
      if (state.filter !== "all" && entry.status.toLowerCase() !== state.filter) continue;
      fragment.appendChild(buildRow(entry));
      shown++;
    }
    ui.list.replaceChildren(fragment);

    if (shown === 0) {
      ui.empty.hidden = false;
      ui.empty.textContent = state.results.length === 0
        ? "No results yet. Press Start checking to begin."
        : "Nothing in this tab yet.";
    } else {
      ui.empty.hidden = true;
    }
  }

  // ---------- Run loop ----------

  function nextName(s) {
    if (state.retryQueue.length > 0) return state.retryQueue.shift();
    for (let i = 0; i < 200; i++) {
      const candidate = Gen.randomName(s.length, s.charset);
      if (!state.seen.has(candidate)) return candidate;
    }
    return null;
  }

  // Returns { state, note } or null when stopped
  async function resolveName(name, s, signal) {
    let attempt = 0;
    while (true) {
      let result;
      try {
        result = s.mode === "live"
          ? await Check.live(name, s.workerUrl, signal)
          : await Check.demo(name, signal);
      } catch (err) {
        if (err && err.name === "AbortError") return null;
        result = { state: "ERROR", message: "Network error" };
      }

      if (result.state === "RATE_LIMITED") {
        const wait = Math.ceil(result.retryAfter * 1000) + 500;
        state.extraDelay = Math.min(state.extraDelay + 1000, 10000);
        setNote("Rate limited. Waiting " + Math.ceil(wait / 1000) + "s");
        showNow(name, "PENDING", "Cooling down");
        try { await Check.sleep(wait, signal); } catch (err) { return null; }
        setNote("");
        showNow(name, "PENDING", "Checking");
        continue;
      }

      if (result.state === "ERROR") {
        if (attempt < cfg.maxRetries) {
          attempt++;
          try { await Check.sleep(2000 * attempt, signal); } catch (err) { return null; }
          continue;
        }
        return { state: "PENDING", note: result.message || "Could not verify" };
      }

      return { state: result.state, note: "" };
    }
  }

  async function runLoop(s) {
    const signal = state.controller.signal;
    let aborted = false;

    while (state.running && state.runDone < state.target) {
      const name = nextName(s);
      if (!name) {
        setNote("No unused names left for these settings.");
        break;
      }

      let entry = state.byName.get(name);
      if (!entry) {
        entry = { username: name, status: "PENDING", note: "", checkedAt: null, mode: s.mode };
        state.byName.set(name, entry);
        state.results.push(entry);
        state.seen.add(name);
      } else {
        entry.status = "PENDING";
        entry.note = "";
        entry.mode = s.mode;
      }

      state.currentName = name;
      showNow(name, "PENDING", "Checking");
      scheduleRender();

      const outcome = await resolveName(name, s, signal);

      if (outcome === null) {
        aborted = true;
        entry.note = "Stopped before a result";
        state.retryQueue.push(name);
        break;
      }

      entry.status = outcome.state;
      entry.note = outcome.note;
      entry.checkedAt = new Date().toISOString();
      state.runDone++;
      showNow(name, outcome.state, "Checked");
      scheduleRender();

      if (state.runDone < state.target) {
        try { await Check.sleep(s.delay + state.extraDelay, signal); } catch (err) { aborted = true; break; }
      }
    }

    finishRun(aborted);
  }

  function finishRun(aborted) {
    state.running = false;
    state.controller = null;
    state.currentName = null;
    setRunningUI(false);
    ui.nowLabel.textContent = aborted ? "Stopped" : "Finished";
    if (aborted) setNote("");
    render();
  }

  function start(retryOnly) {
    if (state.running) return;

    const s = readSettings();

    if (!retryOnly && s.charset.length === 0) {
      toast("Pick letters, numbers, or both.");
      return;
    }
    if (s.mode === "live" && !s.workerUrl) {
      toast("Add your Worker URL to use live mode.");
      return;
    }
    if (retryOnly && state.retryQueue.length === 0) {
      toast("No pending names to retry.");
      return;
    }

    saveSettings(s);

    state.target = retryOnly
      ? state.retryQueue.length
      : Math.min(s.count, Math.max(1, Gen.capacity(s.length, s.charset)));
    state.runDone = 0;
    state.runStartedAt = Date.now();
    state.extraDelay = 0;
    state.controller = new AbortController();
    state.running = true;

    ui.statSpeed.textContent = "-";
    setNote("");
    setRunningUI(true);
    render();
    runLoop(s);
  }

  function stop() {
    if (!state.running) return;
    state.running = false;
    if (state.controller) state.controller.abort();
  }

  function retryPending() {
    if (state.running) return;
    state.results.forEach(function (r) {
      if (r.status === "PENDING" && state.retryQueue.indexOf(r.username) === -1) {
        state.retryQueue.push(r.username);
      }
    });
    start(true);
  }

  function resetAll() {
    if (state.running) return;
    if (state.results.length > 0 && !window.confirm("Clear all results?")) return;
    state.results = [];
    state.byName = new Map();
    state.seen = new Set();
    state.retryQueue = [];
    state.target = 0;
    state.runDone = 0;
    ui.nowName.textContent = "a1b2";
    ui.nowName.classList.add("idle");
    ui.nowLabel.textContent = "Ready";
    ui.nowChip.hidden = true;
    ui.statSpeed.textContent = "-";
    setNote("");
    render();
  }

  // ---------- Events ----------

  ui.startBtn.addEventListener("click", function () { start(false); });
  ui.stopBtn.addEventListener("click", stop);
  ui.retryBtn.addEventListener("click", retryPending);
  ui.resetBtn.addEventListener("click", resetAll);

  ui.modeDemo.addEventListener("change", applyModeUI);
  ui.modeLive.addEventListener("change", applyModeUI);

  ui.tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      state.filter = tab.dataset.filter;
      ui.tabs.forEach(function (other) {
        other.setAttribute("aria-pressed", other === tab ? "true" : "false");
      });
      render();
    });
  });

  ui.list.addEventListener("click", async function (event) {
    const button = event.target.closest(".row-copy");
    if (!button) return;
    const ok = await Exp.copy(button.dataset.name);
    toast(ok ? "Copied " + button.dataset.name : "Could not copy");
  });

  ui.copyBtn.addEventListener("click", async function () {
    const text = Exp.availableText(state.results);
    if (!text) return;
    const ok = await Exp.copy(text);
    toast(ok ? "Copied available names" : "Could not copy");
  });

  ui.txtBtn.addEventListener("click", function () {
    const text = Exp.availableText(state.results);
    if (text) Exp.download("available-usernames", "txt", text, "text/plain");
  });

  ui.csvBtn.addEventListener("click", function () {
    if (state.results.length) Exp.download("username-results", "csv", Exp.toCsv(state.results), "text/csv");
  });

  ui.jsonBtn.addEventListener("click", function () {
    if (state.results.length) Exp.download("username-results", "json", Exp.toJson(state.results), "application/json");
  });

  // ---------- Init ----------

  loadSettings();
  applyModeUI();
  setRunningUI(false);
  render();
})();
