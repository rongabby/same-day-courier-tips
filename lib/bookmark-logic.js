/** How long a browser must be away before the next visit counts as a return. */
export const RETURN_GAP_MS = 30 * 60 * 1000;

/** localStorage key. Holds only timestamps and a visit count for this browser. */
export const VISIT_STORAGE_KEY = "sdt-visit";

/** sessionStorage key so one tab session is not counted as a medallion view twice. */
export const SHOWN_SESSION_KEY = "sdt-shown";

const COUNT_KEYS = ["shown", "used", "returns", "shareOpens"];

const EVENT_FIELDS = {
  shown: "shown",
  used: "used",
  return: "returns",
  share: "shareOpens",
};

export function emptyCounts() {
  return {
    shown: 0,
    used: 0,
    returns: 0,
    shareOpens: 0,
    updatedAt: null,
  };
}

export function normalizeCounts(value) {
  const counts = emptyCounts();
  if (!value || typeof value !== "object") return counts;
  for (const key of COUNT_KEYS) {
    const n = Number(value[key]);
    counts[key] = Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), 1_000_000_000) : 0;
  }
  if (typeof value.updatedAt === "string" && value.updatedAt.length <= 40) {
    counts.updatedAt = value.updatedAt;
  }
  return counts;
}

export function eventField(event) {
  return EVENT_FIELDS[event] || null;
}

export function applyEvent(counts, event, now = new Date()) {
  const field = eventField(event);
  if (!field) return null;
  const next = normalizeCounts(counts);
  next[field] += 1;
  next.updatedAt = now.toISOString();
  return next;
}

export function readVisitState(value) {
  if (!value || typeof value !== "object") return null;
  const first = Number(value.first);
  const last = Number(value.last);
  const n = Number(value.n);
  if (!Number.isFinite(first) || !Number.isFinite(last)) return null;
  return {
    first,
    last,
    n: Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), 1_000_000_000) : 1,
  };
}

/**
 * Record a page open in this browser.
 * A return is a later open after RETURN_GAP_MS. It suggests a bookmark or a
 * saved page, and it is also what history or a typed address would do.
 */
export function noteVisit(previous, now, gapMs = RETURN_GAP_MS) {
  const prior = readVisitState(previous);
  if (!prior) {
    return { state: { first: now, last: now, n: 1 }, returned: false };
  }
  const returned = now - prior.last >= gapMs;
  return {
    state: {
      first: prior.first,
      last: now,
      n: prior.n + (returned ? 1 : 0),
    },
    returned,
  };
}

export function isAllowedOrigin(origin, host) {
  if (!origin) return true;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Honest bookmark help for this browser. Pages cannot create the bookmark.
 * @param {object} nav navigator-like object
 */
export function detectBookmarkHelp(nav = {}) {
  const ua = String(nav.userAgent || "");
  const platform = String((nav.userAgentData && nav.userAgentData.platform) || nav.platform || "");
  const touch = Number(nav.maxTouchPoints || 0);
  const mobileHint = Boolean(nav.userAgentData && nav.userAgentData.mobile);
  const ipad = /iPad/.test(ua) || (platform === "MacIntel" && touch > 1);
  const iphone = /iPhone|iPod/.test(ua);

  if (iphone || ipad) {
    return {
      id: "ios",
      mobile: true,
      seal: "Share menu",
      help: "Tap Share, then Add Bookmark. This page cannot add the bookmark for you.",
      steps:
        "Tap the Share button, then tap Add Bookmark. In Safari, Share is a square with an arrow. This page cannot add the bookmark for you, and it cannot tell whether you saved one.",
    };
  }

  if (/Android/i.test(ua) || (mobileHint && !/mac|win|linux/i.test(platform))) {
    return {
      id: "android",
      mobile: true,
      seal: "Menu star",
      help: "Open the browser menu, then tap the star. This page cannot add the bookmark for you.",
      steps:
        "Open the browser menu (usually three dots) and tap the star or Bookmark. A share menu can send the link, and it includes a bookmark only when that choice is listed. This page cannot add the bookmark for you, and it cannot tell whether you saved one.",
    };
  }

  const mac = /Mac/i.test(platform) || /Mac OS X/i.test(ua);
  if (mac && !mobileHint) {
    return {
      id: "mac",
      mobile: false,
      seal: "⌘D",
      help: "Press Command and D. This page cannot add the bookmark for you.",
      steps:
        "Press ⌘D (Command and D). You can also click the star in the address bar. Your browser will ask you to confirm. This page cannot add the bookmark for you, and it cannot tell whether you saved one.",
    };
  }

  return {
    id: "desktop",
    mobile: false,
    seal: "Ctrl+D",
    help: "Press Control and D. This page cannot add the bookmark for you.",
    steps:
      "Press Ctrl+D (Control and D). You can also click the star in the address bar. Your browser will ask you to confirm. This page cannot add the bookmark for you, and it cannot tell whether you saved one.",
  };
}
