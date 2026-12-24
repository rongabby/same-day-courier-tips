/**
 * Channel landing config and Featured Reels rotation.
 *
 * site-config.json holds every channel-specific value. This module turns
 * YouTube Shorts URLs into video ids and decides when the showcase may advance.
 * The page script in reels.js applies that result to the hero.
 */

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
export const DEFAULT_ROTATION_MS = 7500;

export function parseYouTubeId(input) {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (YOUTUBE_ID.test(trimmed)) return trimmed;

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") {
    return YOUTUBE_ID.test(parts[0] || "") ? parts[0] : null;
  }

  const youtubeHost =
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com";
  if (!youtubeHost) return null;

  if (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live" || parts[0] === "v") {
    return YOUTUBE_ID.test(parts[1] || "") ? parts[1] : null;
  }

  const videoId = url.searchParams.get("v");
  return videoId && YOUTUBE_ID.test(videoId) ? videoId : null;
}

export function shortsWatchUrl(id) {
  return `https://www.youtube.com/shorts/${id}`;
}

export function embedUrl(id, origin = "") {
  const params = new URLSearchParams({
    autoplay: "1",
    rel: "0",
    playsinline: "1",
    enablejsapi: "1",
  });
  if (typeof origin === "string" && origin) params.set("origin", origin);
  return `https://www.youtube-nocookie.com/embed/${id}?${params}`;
}

export function thumbnailUrl(id) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

function textOr(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function safeHref(value, fallback) {
  const href = textOr(value, fallback);
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  try {
    const url = new URL(href);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    // Ignore values that are not a path or an http(s) URL.
  }
  return fallback;
}

export function normalizeConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("Site config must be a JSON object.");
  }
  if (!Array.isArray(config.shorts) || config.shorts.length === 0) {
    throw new Error("Site config needs a shorts list with at least one YouTube Shorts URL.");
  }

  const shorts = config.shorts.map((entry, index) => {
    const url = typeof entry === "string" ? entry : entry && entry.url;
    const id = parseYouTubeId(typeof url === "string" ? url : "");
    if (!id) {
      throw new Error(
        `Short ${index + 1} must be a YouTube Shorts URL (https://www.youtube.com/shorts/<id>).`,
      );
    }
    const rawTitle = typeof entry === "object" && entry ? entry.title : "";
    const title = typeof rawTitle === "string" && rawTitle.trim() ? rawTitle.trim() : `Short ${index + 1}`;
    return {
      id,
      url: shortsWatchUrl(id),
      title,
      thumbnail: thumbnailUrl(id),
    };
  });

  const requested = Number(config.rotationMs);
  const rotationMs =
    Number.isFinite(requested) && requested >= 3000 && requested <= 60000 ? requested : DEFAULT_ROTATION_MS;
  const cta = config.primaryCta && typeof config.primaryCta === "object" ? config.primaryCta : {};

  return {
    channelName: textOr(config.channelName, "YouTube channel"),
    channelUrl: safeHref(config.channelUrl, ""),
    heroHeading: textOr(config.heroHeading, "Tips"),
    heroSubheading: textOr(config.heroSubheading, ""),
    primaryCta: {
      label: textOr(cta.label, "Continue"),
      href: safeHref(cta.href, "/"),
    },
    disclosure: textOr(config.disclosure, ""),
    rotationMs,
    shorts,
  };
}

/**
 * Rotation state for one showcase.
 * Auto-advance waits while a video is playing, the visitor has paused it,
 * the pointer or keyboard is on the hero, the tab is hidden, or reduced
 * motion asked us to hold. Previous, Next, Play, and the thumbnail strip
 * take over and hold until Resume. Advancing with Previous, Next, or the
 * side arrows can start the new Short immediately so playback continues.
 */
export function createReelShow({ count, reducedMotion = false }) {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error("A reel showcase needs at least one short.");
  }

  const state = {
    index: 0,
    playing: false,
    userPaused: false,
    motionHold: Boolean(reducedMotion),
    pointerPaused: false,
    focusPaused: false,
    hiddenPaused: false,
  };

  function stickyPaused() {
    return state.userPaused || state.motionHold;
  }

  function autoPaused() {
    return state.playing || stickyPaused() || state.pointerPaused || state.focusPaused || state.hiddenPaused;
  }

  function stopPlaying() {
    state.playing = false;
  }

  function holdForControl() {
    stopPlaying();
    state.userPaused = true;
    state.motionHold = false;
  }

  return {
    get index() {
      return state.index;
    },
    get playing() {
      return state.playing;
    },
    get count() {
      return count;
    },
    isStickyPaused: stickyPaused,
    isAutoPaused: autoPaused,
    tick() {
      if (autoPaused()) return false;
      state.index = (state.index + 1) % count;
      return true;
    },
    next() {
      holdForControl();
      state.index = (state.index + 1) % count;
    },
    previous() {
      holdForControl();
      state.index = (state.index - 1 + count) % count;
    },
    advance(step, { play = false } = {}) {
      if (step !== 1 && step !== -1) return;
      holdForControl();
      state.index = (state.index + step + count) % count;
      if (play) {
        state.playing = true;
        state.userPaused = true;
        state.motionHold = false;
      }
    },
    select(index) {
      if (!Number.isInteger(index) || index < 0 || index >= count) return;
      holdForControl();
      state.index = index;
    },
    play() {
      state.playing = true;
      state.userPaused = true;
      state.motionHold = false;
    },
    togglePause() {
      if (stickyPaused()) {
        state.userPaused = false;
        state.motionHold = false;
        stopPlaying();
        return;
      }
      state.userPaused = true;
      stopPlaying();
    },
    setPointerPaused(paused) {
      state.pointerPaused = Boolean(paused);
    },
    setFocusPaused(paused) {
      state.focusPaused = Boolean(paused);
    },
    setHiddenPaused(paused) {
      state.hiddenPaused = Boolean(paused);
    },
    setReducedMotion(reduced) {
      state.motionHold = Boolean(reduced);
    },
  };
}

export function reelView(show, config) {
  const short = config.shorts[show.index];
  const sticky = show.isStickyPaused();
  return {
    id: short.id,
    index: show.index,
    countLabel: `${show.index + 1} of ${config.shorts.length}`,
    title: short.title,
    watchUrl: short.url,
    thumbnail: short.thumbnail,
    embed: show.playing ? embedUrl(short.id) : "",
    pauseLabel: sticky ? "Resume rotation" : "Pause rotation",
    pausePressed: sticky,
    playLabel: `Play: ${short.title}`,
    autoPaused: show.isAutoPaused(),
  };
}
