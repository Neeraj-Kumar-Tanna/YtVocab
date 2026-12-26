// YtVocab — Toolbar Popup Script
document.addEventListener("DOMContentLoaded", async () => {
  const enabledToggle = document.getElementById("enabledToggle");
  const levelSelect = document.getElementById("levelSelect");
  const autoHideSelect = document.getElementById("autoHideSelect");
  const pauseOnHoverToggle = document.getElementById("pauseOnHoverToggle");

  const themeSwatches = document.querySelectorAll(".swatch");
  const fontSizeRange = document.getElementById("fontSizeRange");
  const fontSizeValue = document.getElementById("fontSizeValue");
  const opacityRange = document.getElementById("opacityRange");
  const opacityValue = document.getElementById("opacityValue");
  const showPhoneticToggle = document.getElementById("showPhoneticToggle");
  const showExampleToggle = document.getElementById("showExampleToggle");
  const rectStatus = document.getElementById("rectStatus");
  const resetRectBtn = document.getElementById("resetRectBtn");

  const recentList = document.getElementById("recentList");
  const savedList = document.getElementById("savedList");
  const recentCount = document.getElementById("recentCount");
  const savedCount = document.getElementById("savedCount");
  const clearRecentBtn = document.getElementById("clearRecentBtn");
  const clearSavedBtn = document.getElementById("clearSavedBtn");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const testPopupBtn = document.getElementById("testPopupBtn");
  const testStatus = document.getElementById("testStatus");

  // Tabs
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");
    });
  });

  // Load state
  const data = await chrome.storage.local.get([
    "enabled",
    "level",
    "autoHideMs",
    "pauseOnHover",
    "popupTheme",
    "popupFontSize",
    "popupOpacity",
    "showPhonetic",
    "showExample",
    "popupRect",
    "recentWords",
    "savedWords"
  ]);

  enabledToggle.checked = data.enabled !== undefined ? data.enabled : true;
  levelSelect.value = data.level || "medium";
  autoHideSelect.value = String(data.autoHideMs !== undefined ? data.autoHideMs : 8000);
  pauseOnHoverToggle.checked = Boolean(data.pauseOnHover);

  const activeTheme = data.popupTheme || "indigo";
  setActiveSwatch(activeTheme);

  const fontSize = data.popupFontSize !== undefined ? Number(data.popupFontSize) : 13.5;
  fontSizeRange.value = fontSize;
  fontSizeValue.textContent = `${fontSize}px`;

  const opacity = data.popupOpacity !== undefined ? Number(data.popupOpacity) : 92;
  opacityRange.value = opacity;
  opacityValue.textContent = `${opacity}%`;

  showPhoneticToggle.checked = data.showPhonetic !== undefined ? Boolean(data.showPhonetic) : true;
  showExampleToggle.checked = data.showExample !== undefined ? Boolean(data.showExample) : true;
  updateRectStatus(data.popupRect);

  let recentWords = Array.isArray(data.recentWords) ? data.recentWords : [];
  let savedWords = Array.isArray(data.savedWords) ? data.savedWords : [];

  renderLists();

  // Setting change handlers
  enabledToggle.addEventListener("change", () => {
    chrome.storage.local.set({ enabled: enabledToggle.checked });
  });

  levelSelect.addEventListener("change", () => {
    chrome.storage.local.set({ level: levelSelect.value });
  });

  autoHideSelect.addEventListener("change", () => {
    chrome.storage.local.set({ autoHideMs: Number(autoHideSelect.value) });
  });

  pauseOnHoverToggle.addEventListener("change", () => {
    chrome.storage.local.set({ pauseOnHover: pauseOnHoverToggle.checked });
  });

  // Style customization handlers
  themeSwatches.forEach((btn) => {
    btn.addEventListener("click", () => {
      const theme = btn.dataset.theme;
      setActiveSwatch(theme);
      chrome.storage.local.set({ popupTheme: theme });
    });
  });

  fontSizeRange.addEventListener("input", () => {
    const val = Number(fontSizeRange.value);
    fontSizeValue.textContent = `${val}px`;
    chrome.storage.local.set({ popupFontSize: val });
  });

  opacityRange.addEventListener("input", () => {
    const val = Number(opacityRange.value);
    opacityValue.textContent = `${val}%`;
    chrome.storage.local.set({ popupOpacity: val });
  });

  showPhoneticToggle.addEventListener("change", () => {
    chrome.storage.local.set({ showPhonetic: showPhoneticToggle.checked });
  });

  showExampleToggle.addEventListener("change", () => {
    chrome.storage.local.set({ showExample: showExampleToggle.checked });
  });

  resetRectBtn.addEventListener("click", async () => {
    await chrome.storage.local.set({ popupRect: null });
    updateRectStatus(null);
  });

  testPopupBtn.addEventListener("click", () => {
    testStatus.textContent = "";
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) {
        testStatus.textContent = "Open a YouTube video tab first.";
        return;
      }
      chrome.tabs.sendMessage(tab.id, { type: "SHOW_TEST_POPUP" }, (res) => {
        if (chrome.runtime.lastError || !res?.ok) {
          testStatus.textContent = "Refresh your YouTube tab and try again.";
        } else {
          testStatus.textContent = "Test popup shown on YouTube!";
        }
      });
    });
  });

  function setActiveSwatch(theme) {
    themeSwatches.forEach((b) => {
      b.classList.toggle("active", b.dataset.theme === theme);
    });
  }

  function updateRectStatus(rect) {
    if (!rect) {
      rectStatus.textContent = "Position & size: Default";
      return;
    }
    const w = rect.width ? `${rect.width}w` : "auto";
    const h = rect.height ? `${rect.height}h` : "auto";
    rectStatus.textContent = `Custom (${w} × ${h})`;
  }

  clearRecentBtn.addEventListener("click", async () => {
    recentWords = [];
    await chrome.storage.local.set({ recentWords: [] });
    renderLists();
  });

  clearSavedBtn.addEventListener("click", async () => {
    savedWords = [];
    await chrome.storage.local.set({ savedWords: [] });
    renderLists();
  });

  exportCsvBtn.addEventListener("click", () => {
    if (!savedWords.length) return;
    const header = "Word,Part of Speech,Phonetic,Definition,Example";
    const rows = savedWords.map((w) =>
      [w.word, w.pos, w.phonetic, w.def, w.example]
        .map((val) => `"${String(val || "").replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ytvocab-saved-words.csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  function renderLists() {
    recentCount.textContent = recentWords.length;
    savedCount.textContent = savedWords.length;
    const savedSet = new Set(savedWords.map((w) => w.word.toLowerCase()));

    renderWordContainer(recentList, recentWords, savedSet, "recent");
    renderWordContainer(savedList, savedWords, savedSet, "saved");
  }

  function renderWordContainer(container, items, savedSet, mode) {
    container.textContent = "";
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        mode === "recent"
          ? "No words detected yet. Open a YouTube video and turn on CC (Captions)."
          : "No saved words yet. Click ☆ on any popup card to bookmark a word.";
      container.appendChild(empty);
      return;
    }

    for (const item of items) {
      const row = document.createElement("div");
      row.className = "word-item";

      const head = document.createElement("div");
      head.className = "word-item-header";

      const title = document.createElement("div");
      title.className = "word-item-title";

      const name = document.createElement("span");
      name.className = "word-item-name";
      name.textContent = item.word;

      const pos = document.createElement("span");
      pos.className = "word-item-pos";
      pos.textContent = item.pos || "";

      title.append(name, pos);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "item-btn";

      const isSaved = savedSet.has(item.word.toLowerCase());
      if (mode === "recent") {
        btn.textContent = isSaved ? "★" : "☆";
        btn.title = isSaved ? "Remove from saved" : "Save word";
        if (isSaved) btn.classList.add("saved");
        btn.addEventListener("click", () => toggleSave(item));
      } else {
        btn.textContent = "×";
        btn.title = "Remove saved word";
        btn.addEventListener("click", () => toggleSave(item));
      }

      head.append(title, btn);

      const def = document.createElement("p");
      def.className = "word-item-def";
      def.textContent = item.def;

      row.append(head, def);
      container.appendChild(row);
    }
  }

  async function toggleSave(item) {
    const key = item.word.toLowerCase();
    const exists = savedWords.some((w) => w.word.toLowerCase() === key);
    if (exists) {
      savedWords = savedWords.filter((w) => w.word.toLowerCase() !== key);
    } else {
      savedWords = [
        {
          word: item.word,
          pos: item.pos || "",
          phonetic: item.phonetic || "",
          def: item.def,
          example: item.example || "",
          savedAt: Date.now()
        },
        ...savedWords
      ].slice(0, 200);
    }
    await chrome.storage.local.set({ savedWords });
    renderLists();
  }
});
