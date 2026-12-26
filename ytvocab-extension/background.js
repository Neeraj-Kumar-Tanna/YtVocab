// YtVocab — Background Service Worker
// Handles Free Dictionary API lookups with local caching & default settings setup.

const DEFAULT_SETTINGS = {
  enabled: true,
  level: "medium",       // "easy" | "medium" | "hard"
  autoHideMs: 8000,      // 5000 | 8000 | 12000 | 0 (manual)
  pauseOnHover: false,
  popupOpacity: 92,      // 50 - 100
  popupFontSize: 13.5,   // 11 - 20 px
  popupTheme: "indigo",  // "indigo" | "blue" | "emerald" | "rose" | "light"
  showPhonetic: true,
  showExample: true,
  popupRect: null,       // { leftRatio, topRatio, width, height } or null for default
  savedWords: [],        // Array of { word, pos, def, phonetic, example, savedAt }
  recentWords: []        // Last 30 shown words
};

const CACHE_PREFIX = "def_cache_";
const MAX_MEM_CACHE = 200;
const memoryCache = new Map();

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
  const toSet = {};
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    if (existing[k] === undefined) {
      toSet[k] = v;
    }
  }
  if (Object.keys(toSet).length > 0) {
    await chrome.storage.local.set(toSet);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "LOOKUP_WORD" && typeof message.word === "string") {
    lookupWord(message.word)
      .then((result) => sendResponse({ ok: true, data: result }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true; // keep channel open for async response
  }
});

function getCandidateStems(word) {
  const list = [word];
  if (word.endsWith("ies") && word.length > 4) list.push(word.slice(0, -3) + "y");
  if (word.endsWith("es") && word.length > 4) list.push(word.slice(0, -2));
  if (word.endsWith("s") && !word.endsWith("ss") && word.length > 4) list.push(word.slice(0, -1));
  if (word.endsWith("ied") && word.length > 4) list.push(word.slice(0, -3) + "y");
  if (word.endsWith("ed") && word.length > 4) {
    list.push(word.slice(0, -2));
    list.push(word.slice(0, -1));
  }
  if (word.endsWith("ing") && word.length > 5) {
    list.push(word.slice(0, -3));
    list.push(word.slice(0, -3) + "e");
  }
  if (word.endsWith("ly") && word.length > 5) {
    list.push(word.slice(0, -2));
  }
  return Array.from(new Set(list));
}

async function fetchDictionaryEntry(word) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = await res.json();
    return parseDictionaryResponse(word, json);
  } catch (_err) {
    clearTimeout(timer);
    return null;
  }
}

async function lookupWord(rawWord) {
  const word = rawWord.toLowerCase().trim();
  if (!word) return null;

  // 1. In-memory cache
  if (memoryCache.has(word)) {
    return memoryCache.get(word);
  }

  // 2. Persistent chrome.storage cache
  const cacheKey = CACHE_PREFIX + word;
  const stored = await chrome.storage.local.get(cacheKey);
  if (stored[cacheKey] !== undefined) {
    rememberInMemory(word, stored[cacheKey]);
    return stored[cacheKey];
  }

  // 3. Free Dictionary API (try word + simple stems if inflected form returns 404)
  const stems = getCandidateStems(word);
  let parsed = null;
  for (const candidate of stems) {
    parsed = await fetchDictionaryEntry(candidate);
    if (parsed) {
      // Keep original word visible if it was a close match
      parsed.word = word;
      break;
    }
  }

  rememberInMemory(word, parsed);
  if (parsed) {
    await chrome.storage.local.set({ [cacheKey]: parsed });
  }
  return parsed;
}

function parseDictionaryResponse(word, json) {
  if (!Array.isArray(json) || json.length === 0) return null;
  const entry = json[0];

  const phonetic =
    entry.phonetic ||
    (Array.isArray(entry.phonetics) &&
      entry.phonetics.find((p) => p && p.text)?.text) ||
    "";

  const meanings = Array.isArray(entry.meanings) ? entry.meanings : [];
  let chosen = null;

  for (const m of meanings) {
    if (m.definitions && m.definitions.length > 0 && m.definitions[0].definition) {
      chosen = {
        word: entry.word || word,
        pos: m.partOfSpeech || "",
        phonetic,
        def: m.definitions[0].definition,
        example: m.definitions[0].example || ""
      };
      break;
    }
  }

  return chosen;
}

function rememberInMemory(word, value) {
  if (memoryCache.size >= MAX_MEM_CACHE) {
    const firstKey = memoryCache.keys().next().value;
    memoryCache.delete(firstKey);
  }
  memoryCache.set(word, value);
}
