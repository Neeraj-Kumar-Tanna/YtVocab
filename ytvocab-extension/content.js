// YtVocab — YouTube Content Script
// Observes live YouTube captions, detects difficult words, and shows a draggable, resizable, customizable popup.
(function () {
  "use strict";

  const { LOCAL_DICTIONARY, normalizeWord, isDifficultWord } = window.YtVocabWords;

  const MIN_WIDTH = 220;
  const MIN_HEIGHT = 110;
  const EDGE_MARGIN = 8;

  const state = {
    enabled: true,
    level: "medium",
    autoHideMs: 8000,
    pauseOnHover: false,
    popupOpacity: 92,
    popupFontSize: 13.5,
    popupTheme: "indigo",
    showPhonetic: true,
    showExample: true,
    popupRect: null, // { leftRatio, topRatio, width, height }
    savedWords: new Set(),
    savedItems: [],
    recentItems: [],
    sessionSeen: new Set(),
    pendingLookups: new Set(),
    history: [],
    historyIndex: -1,
    currentVideoId: null,
    observer: null,
    observedTarget: null,
    resizeObserver: null,
    scanTimer: null,
    pollTimer: null,
    hideTimer: null,
    lastScanAt: 0,
    isHovered: false,
    isInteracting: false,
    pausedByUs: false,
    lastCaptionText: "",
    popupEl: null,
    els: {}
  };

  init();

  async function init() {
    await loadSettings();
    listenToStorageChanges();
    listenToRuntimeMessages();
    watchNavigation();
    startWatchingPlayer();
    startPollingCaptions();
    window.addEventListener("resize", clampPopupToPlayer);
    document.addEventListener("fullscreenchange", () => {
      setTimeout(applyGeometry, 120);
    });
  }

  function listenToRuntimeMessages() {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg?.type === "SHOW_TEST_POPUP") {
        const player = document.querySelector("#movie_player") || document.body;
        if (!player) {
          sendResponse({ ok: false });
          return;
        }
        ensurePopupMounted(player);
        showEntry({
          word: "ubiquitous",
          pos: "adjective",
          phonetic: "/juːˈbɪkwɪtəs/",
          def: "Present, appearing, or found everywhere. (Test popup — drag header to move, drag bottom-right corner to resize!)",
          example: "Smartphones have become ubiquitous in modern life."
        });
        sendResponse({ ok: true });
      }
    });
  }

  function startPollingCaptions() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    // Reliable fallback polling every 650ms so progress-bar mutations can NEVER starve scanning
    state.pollTimer = setInterval(() => {
      if (!state.enabled) return;
      ensureCaptionObserverAttached();
      scanCaptions();
    }, 650);
  }

  function scheduleThrottledScan() {
    if (!state.enabled) return;
    const now = Date.now();
    // Throttle (NOT debounce): fire at most once every 300ms and never reset an already-queued timer
    if (now - state.lastScanAt >= 300) {
      state.lastScanAt = now;
      scanCaptions();
    } else if (!state.scanTimer) {
      state.scanTimer = setTimeout(() => {
        state.scanTimer = null;
        state.lastScanAt = Date.now();
        scanCaptions();
      }, 300 - (now - state.lastScanAt));
    }
  }

  async function loadSettings() {
    const data = await chrome.storage.local.get([
      "enabled",
      "level",
      "autoHideMs",
      "pauseOnHover",
      "popupOpacity",
      "popupFontSize",
      "popupTheme",
      "showPhonetic",
      "showExample",
      "popupRect",
      "savedWords",
      "recentWords"
    ]);
    state.enabled = data.enabled !== undefined ? data.enabled : true;
    state.level = data.level || "medium";
    state.autoHideMs = data.autoHideMs !== undefined ? data.autoHideMs : 8000;
    state.pauseOnHover = Boolean(data.pauseOnHover);
    state.popupOpacity = data.popupOpacity !== undefined ? Number(data.popupOpacity) : 92;
    state.popupFontSize = data.popupFontSize !== undefined ? Number(data.popupFontSize) : 13.5;
    state.popupTheme = data.popupTheme || "indigo";
    state.showPhonetic = data.showPhonetic !== undefined ? Boolean(data.showPhonetic) : true;
    state.showExample = data.showExample !== undefined ? Boolean(data.showExample) : true;
    state.popupRect = data.popupRect || null;
    state.savedItems = Array.isArray(data.savedWords) ? data.savedWords : [];
    state.savedWords = new Set(state.savedItems.map((i) => i.word.toLowerCase()));
    state.recentItems = Array.isArray(data.recentWords) ? data.recentWords : [];
  }

  function listenToStorageChanges() {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if (changes.enabled) {
        state.enabled = changes.enabled.newValue;
        if (!state.enabled) hidePopup();
      }
      if (changes.level) {
        state.level = changes.level.newValue;
        // Re-evaluate the current caption line immediately with the new difficulty level
        state.lastCaptionText = "";
        scanCaptions();
      }
      if (changes.autoHideMs) state.autoHideMs = changes.autoHideMs.newValue;
      if (changes.pauseOnHover) state.pauseOnHover = Boolean(changes.pauseOnHover.newValue);
      if (changes.popupOpacity) {
        state.popupOpacity = Number(changes.popupOpacity.newValue);
        applyAppearance();
      }
      if (changes.popupFontSize) {
        state.popupFontSize = Number(changes.popupFontSize.newValue);
        applyAppearance();
      }
      if (changes.popupTheme) {
        state.popupTheme = changes.popupTheme.newValue || "indigo";
        applyAppearance();
      }
      if (changes.showPhonetic) {
        state.showPhonetic = Boolean(changes.showPhonetic.newValue);
        rerenderCurrentIfAny();
      }
      if (changes.showExample) {
        state.showExample = Boolean(changes.showExample.newValue);
        rerenderCurrentIfAny();
      }
      if (changes.popupRect) {
        state.popupRect = changes.popupRect.newValue || null;
        if (!state.isInteracting) {
          applyGeometry();
        }
      }
      if (changes.savedWords) {
        state.savedItems = Array.isArray(changes.savedWords.newValue)
          ? changes.savedWords.newValue
          : [];
        state.savedWords = new Set(state.savedItems.map((i) => i.word.toLowerCase()));
        updateSaveButtonState();
      }
      if (changes.recentWords) {
        state.recentItems = Array.isArray(changes.recentWords.newValue)
          ? changes.recentWords.newValue
          : [];
      }
    });
  }

  function rerenderCurrentIfAny() {
    if (state.historyIndex >= 0 && state.history[state.historyIndex]) {
      renderEntry(state.history[state.historyIndex]);
    }
  }

  function getVideoId() {
    const url = new URL(location.href);
    return url.searchParams.get("v") || url.pathname;
  }

  function watchNavigation() {
    state.currentVideoId = getVideoId();
    window.addEventListener("yt-navigate-finish", () => {
      const nextId = getVideoId();
      if (nextId !== state.currentVideoId) {
        state.currentVideoId = nextId;
        state.sessionSeen.clear();
        state.pendingLookups.clear();
        state.history = [];
        state.historyIndex = -1;
        state.lastCaptionText = "";
        hidePopup();
      }
      startWatchingPlayer();
    });
  }

  function ensureCaptionObserverAttached() {
    const captionContainer = document.querySelector(".ytp-caption-window-container");
    const target = captionContainer || document.querySelector("#movie_player");
    if (!target || target === state.observedTarget) return;

    if (state.observer) state.observer.disconnect();
    state.observedTarget = target;
    state.observer = new MutationObserver(() => {
      scheduleThrottledScan();
    });
    state.observer.observe(target, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  function startWatchingPlayer() {
    const attach = () => {
      const player = document.querySelector("#movie_player");
      if (!player) return false;

      ensurePopupMounted(player);
      ensureCaptionObserverAttached();

      if (state.resizeObserver) state.resizeObserver.disconnect();
      if (typeof ResizeObserver !== "undefined") {
        state.resizeObserver = new ResizeObserver(() => {
          if (!state.isInteracting) applyGeometry();
        });
        state.resizeObserver.observe(player);
      }

      return true;
    };

    if (!attach()) {
      const retry = setInterval(() => {
        if (attach()) clearInterval(retry);
      }, 1000);
      setTimeout(() => clearInterval(retry), 20000);
    }
  }

  function scanCaptions() {
    if (!state.enabled) return;
    if (!location.pathname.startsWith("/watch") && !location.pathname.startsWith("/shorts")) {
      return;
    }

    const segments = document.querySelectorAll(".ytp-caption-segment, .caption-window span");
    if (!segments.length) return;

    const captionText = Array.from(segments)
      .map((el) => el.textContent || "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (!captionText || captionText === state.lastCaptionText) return;
    state.lastCaptionText = captionText;

    const tokens = captionText.split(/\s+/);
    const candidates = [];
    for (const token of tokens) {
      const cleaned = normalizeWord(token);
      if (!cleaned) continue;
      if (state.sessionSeen.has(cleaned) || state.pendingLookups.has(cleaned)) continue;
      if (isDifficultWord(token, state.level)) {
        candidates.push(cleaned);
      }
    }

    if (candidates.length === 0) return;

    candidates.sort((a, b) => {
      const aLocal = LOCAL_DICTIONARY[a] ? 1 : 0;
      const bLocal = LOCAL_DICTIONARY[b] ? 1 : 0;
      if (aLocal !== bLocal) return bLocal - aLocal;
      return b.length - a.length;
    });

    processWord(candidates[0]);
  }

  async function processWord(word) {
    state.sessionSeen.add(word);

    if (LOCAL_DICTIONARY[word]) {
      const local = LOCAL_DICTIONARY[word];
      showEntry({
        word,
        pos: local.pos || "",
        phonetic: local.phonetic || "",
        def: local.def,
        example: local.example || ""
      });
      return;
    }

    state.pendingLookups.add(word);
    try {
      const response = await chrome.runtime.sendMessage({
        type: "LOOKUP_WORD",
        word
      });
      if (response?.ok && response.data && response.data.def) {
        if (state.enabled) {
          showEntry(response.data);
        }
      }
    } catch (_err) {
      // ignore on context reload
    } finally {
      state.pendingLookups.delete(word);
    }
  }

  function showEntry(entry, fromHistory = false) {
    const player = document.querySelector("#movie_player");
    if (!player) return;
    ensurePopupMounted(player);

    if (!fromHistory) {
      state.history.push(entry);
      if (state.history.length > 25) state.history.shift();
      state.historyIndex = state.history.length - 1;
      recordRecentWord(entry);
    }

    renderEntry(entry);
    state.popupEl.classList.add("ytv-visible");
    applyGeometry();
    startAutoHideTimer();
  }

  function renderEntry(entry) {
    const { wordEl, phoneticEl, posEl, defEl, exampleEl, prevBtn, nextBtn, counterEl } = state.els;

    wordEl.textContent = entry.word;
    phoneticEl.textContent = entry.phonetic || "";
    phoneticEl.style.display = state.showPhonetic && entry.phonetic ? "inline" : "none";

    posEl.textContent = entry.pos || "";
    posEl.style.display = entry.pos ? "inline-flex" : "none";

    defEl.textContent = entry.def;

    if (state.showExample && entry.example) {
      exampleEl.textContent = `"${entry.example}"`;
      exampleEl.style.display = "block";
    } else {
      exampleEl.style.display = "none";
    }

    const total = state.history.length;
    const idx = state.historyIndex;
    prevBtn.disabled = idx <= 0;
    nextBtn.disabled = idx >= total - 1;
    counterEl.textContent = total > 1 ? `${idx + 1}/${total}` : "";

    updateSaveButtonState();
  }

  function applyAppearance() {
    const card = state.popupEl;
    if (!card) return;
    card.dataset.theme = state.popupTheme;
    const alpha = Math.min(1, Math.max(0.5, state.popupOpacity / 100));
    card.style.setProperty("--ytv-bg-alpha", alpha.toFixed(2));
    card.style.setProperty("--ytv-font-size", `${state.popupFontSize}px`);
  }

  function applyGeometry() {
    const card = state.popupEl;
    const player = card?.parentNode;
    if (!card || !player) return;

    const pRect = player.getBoundingClientRect();
    if (!pRect.width || !pRect.height) return;

    if (!state.popupRect) {
      // Reset to default top-right position and automatic height
      card.style.left = "";
      card.style.top = "18px";
      card.style.right = "18px";
      card.style.width = "310px";
      card.style.height = "";
      return;
    }

    const maxW = Math.max(MIN_WIDTH, pRect.width - EDGE_MARGIN * 2);
    const maxH = Math.max(MIN_HEIGHT, pRect.height - EDGE_MARGIN * 2);

    const w = state.popupRect.width
      ? clamp(state.popupRect.width, MIN_WIDTH, maxW)
      : 310;
    card.style.width = `${Math.round(w)}px`;

    if (state.popupRect.height) {
      const h = clamp(state.popupRect.height, MIN_HEIGHT, maxH);
      card.style.height = `${Math.round(h)}px`;
    } else {
      card.style.height = "";
    }

    if (
      typeof state.popupRect.leftRatio === "number" &&
      typeof state.popupRect.topRatio === "number"
    ) {
      const cHeight = card.offsetHeight || 130;
      const maxLeft = Math.max(EDGE_MARGIN, pRect.width - w - EDGE_MARGIN);
      const maxTop = Math.max(EDGE_MARGIN, pRect.height - cHeight - EDGE_MARGIN);
      const left = clamp(state.popupRect.leftRatio * pRect.width, EDGE_MARGIN, maxLeft);
      const top = clamp(state.popupRect.topRatio * pRect.height, EDGE_MARGIN, maxTop);
      card.style.right = "auto";
      card.style.left = `${Math.round(left)}px`;
      card.style.top = `${Math.round(top)}px`;
    }
  }

  function clampPopupToPlayer() {
    if (!state.isInteracting) {
      applyGeometry();
    }
  }

  function savePopupRectFromCurrent() {
    const card = state.popupEl;
    const player = card?.parentNode;
    if (!card || !player) return;

    const pRect = player.getBoundingClientRect();
    if (!pRect.width || !pRect.height) return;

    const cRect = card.getBoundingClientRect();
    const leftPx = cRect.left - pRect.left;
    const topPx = cRect.top - pRect.top;

    const nextRect = {
      leftRatio: Number((leftPx / pRect.width).toFixed(4)),
      topRatio: Number((topPx / pRect.height).toFixed(4)),
      width: Math.round(cRect.width),
      height: state.popupRect?.height ? Math.round(cRect.height) : null
    };

    state.popupRect = nextRect;
    chrome.storage.local.set({ popupRect: nextRect });
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function updateSaveButtonState() {
    if (!state.els.saveBtn || state.historyIndex < 0) return;
    const current = state.history[state.historyIndex];
    if (!current) return;
    const isSaved = state.savedWords.has(current.word.toLowerCase());
    state.els.saveBtn.classList.toggle("ytv-saved", isSaved);
    state.els.saveBtn.title = isSaved ? "Remove from saved words" : "Save word";
    state.els.saveBtn.textContent = isSaved ? "★" : "☆";
  }

  async function toggleSaveCurrent() {
    const current = state.history[state.historyIndex];
    if (!current) return;
    const key = current.word.toLowerCase();

    let nextSaved;
    if (state.savedWords.has(key)) {
      nextSaved = state.savedItems.filter((i) => i.word.toLowerCase() !== key);
    } else {
      nextSaved = [
        {
          word: current.word,
          pos: current.pos || "",
          phonetic: current.phonetic || "",
          def: current.def,
          example: current.example || "",
          savedAt: Date.now()
        },
        ...state.savedItems
      ].slice(0, 200);
    }

    await chrome.storage.local.set({ savedWords: nextSaved });
  }

  async function recordRecentWord(entry) {
    const key = entry.word.toLowerCase();
    const filtered = state.recentItems.filter((i) => i.word.toLowerCase() !== key);
    const updated = [
      {
        word: entry.word,
        pos: entry.pos || "",
        phonetic: entry.phonetic || "",
        def: entry.def,
        example: entry.example || "",
        seenAt: Date.now()
      },
      ...filtered
    ].slice(0, 30);

    state.recentItems = updated;
    try {
      await chrome.storage.local.set({ recentWords: updated });
    } catch (_err) {
      // ignore
    }
  }

  function startAutoHideTimer() {
    clearTimeout(state.hideTimer);
    const bar = state.els.progressBar;
    if (!bar) return;

    bar.style.transition = "none";
    bar.style.width = "100%";

    if (state.autoHideMs <= 0 || state.isHovered || state.isInteracting) {
      return;
    }

    void bar.offsetWidth;
    bar.style.transition = `width ${state.autoHideMs}ms linear`;
    bar.style.width = "0%";

    state.hideTimer = setTimeout(() => {
      if (!state.isHovered && !state.isInteracting) {
        hidePopup();
      }
    }, state.autoHideMs);
  }

  function hidePopup() {
    clearTimeout(state.hideTimer);
    if (state.popupEl) {
      state.popupEl.classList.remove("ytv-visible");
    }
  }

  function attachDragBehavior(header, card) {
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;
    let dragging = false;

    header.addEventListener("pointerdown", (e) => {
      // Only primary mouse button / touch, and ignore clicks on action buttons
      if (e.button !== 0 || e.target.closest("button")) return;
      const player = card.parentNode;
      if (!player) return;

      e.stopPropagation();
      e.preventDefault();
      dragging = true;
      state.isInteracting = true;
      clearTimeout(state.hideTimer);
      card.classList.add("ytv-interacting");

      const pRect = player.getBoundingClientRect();
      const cRect = card.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startLeft = cRect.left - pRect.left;
      startTop = cRect.top - pRect.top;

      // Switch from `right` positioning to explicit `left`/`top`
      card.style.right = "auto";
      card.style.left = `${Math.round(startLeft)}px`;
      card.style.top = `${Math.round(startTop)}px`;

      header.setPointerCapture(e.pointerId);
    });

    header.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const player = card.parentNode;
      if (!player) return;

      e.stopPropagation();
      const pRect = player.getBoundingClientRect();
      const cRect = card.getBoundingClientRect();
      const maxLeft = Math.max(EDGE_MARGIN, pRect.width - cRect.width - EDGE_MARGIN);
      const maxTop = Math.max(EDGE_MARGIN, pRect.height - cRect.height - EDGE_MARGIN);

      const nextLeft = clamp(startLeft + (e.clientX - startX), EDGE_MARGIN, maxLeft);
      const nextTop = clamp(startTop + (e.clientY - startY), EDGE_MARGIN, maxTop);

      card.style.left = `${Math.round(nextLeft)}px`;
      card.style.top = `${Math.round(nextTop)}px`;
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      state.isInteracting = false;
      card.classList.remove("ytv-interacting");
      try {
        header.releasePointerCapture(e.pointerId);
      } catch (_err) {
        // ignore
      }
      savePopupRectFromCurrent();
      startAutoHideTimer();
    };

    header.addEventListener("pointerup", endDrag);
    header.addEventListener("pointercancel", endDrag);

    // Double-click header to quickly reset position & size
    header.addEventListener("dblclick", (e) => {
      if (e.target.closest("button")) return;
      e.stopPropagation();
      state.popupRect = null;
      chrome.storage.local.set({ popupRect: null });
      applyGeometry();
    });
  }

  function attachResizeBehavior(handle, card) {
    let startX = 0;
    let startY = 0;
    let startW = 0;
    let startH = 0;
    let startLeft = 0;
    let startTop = 0;
    let resizing = false;

    handle.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const player = card.parentNode;
      if (!player) return;

      e.stopPropagation();
      e.preventDefault();
      resizing = true;
      state.isInteracting = true;
      clearTimeout(state.hideTimer);
      card.classList.add("ytv-interacting");

      const pRect = player.getBoundingClientRect();
      const cRect = card.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startW = cRect.width;
      startH = cRect.height;
      startLeft = cRect.left - pRect.left;
      startTop = cRect.top - pRect.top;

      // Anchor top-left during resize so bottom-right moves under the cursor
      card.style.right = "auto";
      card.style.left = `${Math.round(startLeft)}px`;
      card.style.top = `${Math.round(startTop)}px`;
      card.style.width = `${Math.round(startW)}px`;
      card.style.height = `${Math.round(startH)}px`;

      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener("pointermove", (e) => {
      if (!resizing) return;
      const player = card.parentNode;
      if (!player) return;

      e.stopPropagation();
      const pRect = player.getBoundingClientRect();
      const maxW = Math.max(MIN_WIDTH, pRect.width - startLeft - EDGE_MARGIN);
      const maxH = Math.max(MIN_HEIGHT, pRect.height - startTop - EDGE_MARGIN);

      const nextW = clamp(startW + (e.clientX - startX), MIN_WIDTH, maxW);
      const nextH = clamp(startH + (e.clientY - startY), MIN_HEIGHT, maxH);

      card.style.width = `${Math.round(nextW)}px`;
      card.style.height = `${Math.round(nextH)}px`;
    });

    const endResize = (e) => {
      if (!resizing) return;
      resizing = false;
      state.isInteracting = false;
      card.classList.remove("ytv-interacting");
      try {
        handle.releasePointerCapture(e.pointerId);
      } catch (_err) {
        // ignore
      }

      const player = card.parentNode;
      if (player) {
        const pRect = player.getBoundingClientRect();
        const cRect = card.getBoundingClientRect();
        const nextRect = {
          leftRatio: Number(((cRect.left - pRect.left) / pRect.width).toFixed(4)),
          topRatio: Number(((cRect.top - pRect.top) / pRect.height).toFixed(4)),
          width: Math.round(cRect.width),
          height: Math.round(cRect.height)
        };
        state.popupRect = nextRect;
        chrome.storage.local.set({ popupRect: nextRect });
      }
      startAutoHideTimer();
    };

    handle.addEventListener("pointerup", endResize);
    handle.addEventListener("pointercancel", endResize);
  }

  function ensurePopupMounted(player) {
    if (state.popupEl && state.popupEl.parentNode === player) return;
    if (state.popupEl) state.popupEl.remove();

    const card = document.createElement("div");
    card.id = "ytvocab-popup-card";
    card.setAttribute("role", "status");
    card.setAttribute("aria-live", "polite");

    ["click", "mousedown", "dblclick"].forEach((evtName) => {
      card.addEventListener(evtName, (e) => e.stopPropagation());
    });

    card.addEventListener("mouseenter", () => {
      state.isHovered = true;
      clearTimeout(state.hideTimer);
      if (state.els.progressBar) {
        state.els.progressBar.style.transition = "none";
        state.els.progressBar.style.width = "100%";
      }
      if (state.pauseOnHover && !state.isInteracting) {
        const video = player.querySelector("video");
        if (video && !video.paused) {
          video.pause();
          state.pausedByUs = true;
        }
      }
    });

    card.addEventListener("mouseleave", () => {
      state.isHovered = false;
      if (state.pausedByUs) {
        const video = player.querySelector("video");
        if (video && video.paused) {
          video.play().catch(() => {});
        }
        state.pausedByUs = false;
      }
      if (card.classList.contains("ytv-visible") && !state.isInteracting) {
        startAutoHideTimer();
      }
    });

    // Header (drag handle)
    const header = document.createElement("div");
    header.className = "ytv-header";
    header.title = "Drag to move • Double-click to reset";

    const brandWrap = document.createElement("div");
    brandWrap.className = "ytv-brand-wrap";

    const dragDots = document.createElement("span");
    dragDots.className = "ytv-drag-dots";
    dragDots.textContent = "⋮⋮";

    const brand = document.createElement("div");
    brand.className = "ytv-brand";
    brand.textContent = "YtVocab";

    brandWrap.append(dragDots, brand);

    const actions = document.createElement("div");
    actions.className = "ytv-actions";

    const counterEl = document.createElement("span");
    counterEl.className = "ytv-counter";

    const prevBtn = document.createElement("button");
    prevBtn.className = "ytv-icon-btn";
    prevBtn.type = "button";
    prevBtn.title = "Previous word";
    prevBtn.textContent = "‹";
    prevBtn.addEventListener("click", () => {
      if (state.historyIndex > 0) {
        state.historyIndex--;
        showEntry(state.history[state.historyIndex], true);
      }
    });

    const nextBtn = document.createElement("button");
    nextBtn.className = "ytv-icon-btn";
    nextBtn.type = "button";
    nextBtn.title = "Next word";
    nextBtn.textContent = "›";
    nextBtn.addEventListener("click", () => {
      if (state.historyIndex < state.history.length - 1) {
        state.historyIndex++;
        showEntry(state.history[state.historyIndex], true);
      }
    });

    const saveBtn = document.createElement("button");
    saveBtn.className = "ytv-icon-btn ytv-save-btn";
    saveBtn.type = "button";
    saveBtn.title = "Save word";
    saveBtn.textContent = "☆";
    saveBtn.addEventListener("click", toggleSaveCurrent);

    const closeBtn = document.createElement("button");
    closeBtn.className = "ytv-icon-btn ytv-close-btn";
    closeBtn.type = "button";
    closeBtn.title = "Dismiss";
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", hidePopup);

    actions.append(counterEl, prevBtn, nextBtn, saveBtn, closeBtn);
    header.append(brandWrap, actions);

    // Scrollable body
    const body = document.createElement("div");
    body.className = "ytv-body";

    const wordRow = document.createElement("div");
    wordRow.className = "ytv-word-row";

    const wordEl = document.createElement("span");
    wordEl.className = "ytv-word";

    const phoneticEl = document.createElement("span");
    phoneticEl.className = "ytv-phonetic";

    const posEl = document.createElement("span");
    posEl.className = "ytv-pos";

    wordRow.append(wordEl, phoneticEl, posEl);

    const defEl = document.createElement("p");
    defEl.className = "ytv-def";

    const exampleEl = document.createElement("p");
    exampleEl.className = "ytv-example";

    body.append(wordRow, defEl, exampleEl);

    // Resize handle
    const resizeHandle = document.createElement("div");
    resizeHandle.className = "ytv-resize-handle";
    resizeHandle.title = "Drag to resize width & height";

    // Auto-hide progress bar
    const progressWrap = document.createElement("div");
    progressWrap.className = "ytv-progress-wrap";
    const progressBar = document.createElement("div");
    progressBar.className = "ytv-progress-bar";
    progressWrap.appendChild(progressBar);

    card.append(header, body, resizeHandle, progressWrap);
    player.appendChild(card);

    state.popupEl = card;
    state.els = {
      wordEl,
      phoneticEl,
      posEl,
      defEl,
      exampleEl,
      prevBtn,
      nextBtn,
      saveBtn,
      counterEl,
      progressBar
    };

    applyAppearance();
    applyGeometry();
    attachDragBehavior(header, card);
    attachResizeBehavior(resizeHandle, card);
  }
})();
