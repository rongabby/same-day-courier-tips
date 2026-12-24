import { createReelShow, embedUrl, normalizeConfig, reelView } from "./lib/reels-config.js";

const zone = document.querySelector(".hero-layout");
const root = document.querySelector("#featured-reels");

if (zone && root) {
  boot(zone, root);
}

async function boot(zone, root) {
  root.setAttribute("aria-busy", "true");
  try {
    const response = await fetch(new URL("./site-config.json", import.meta.url));
    if (!response.ok) {
      throw new Error(`The tips config could not be loaded (${response.status}).`);
    }
    const config = normalizeConfig(await response.json());
    startShowcase(zone, root, config);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The tips could not be loaded.";
    const alert = document.querySelector("#reel-error");
    if (alert) {
      alert.hidden = false;
      alert.textContent = message;
    }
  } finally {
    root.setAttribute("aria-busy", "false");
  }
}

function startShowcase(zone, root, config) {
  applyChannel(config);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const show = createReelShow({
    count: config.shorts.length,
    reducedMotion: reducedMotion.matches,
  });
  root.style.setProperty("--reel-ms", `${config.rotationMs}ms`);

  const frame = document.querySelector("#reel-frame");
  const thumb = document.querySelector("#reel-thumb");
  const badge = document.querySelector("#reel-badge");
  const embed = document.querySelector("#reel-embed");
  const count = document.querySelector("#reel-count");
  const title = document.querySelector("#reel-title");
  const watch = document.querySelector("#reel-watch");
  const play = document.querySelector("#reel-play");
  const previous = document.querySelector("#reel-prev");
  const next = document.querySelector("#reel-next");
  const navPrevious = document.querySelector("#reel-nav-prev");
  const navNext = document.querySelector("#reel-nav-next");
  const pause = document.querySelector("#reel-pause");
  const picker = document.querySelector("#reel-picker");
  const pickerLabel = document.querySelector("#reel-picker-label");
  const progress = document.querySelector("#reel-progress-bar");
  const live = document.querySelector("#reel-live");
  const jumpDetail = document.querySelector("#videos-jump-detail");

  if (pickerLabel) pickerLabel.textContent = `Jump to a tip (${config.shorts.length})`;
  if (jumpDetail) {
    jumpDetail.textContent = `${config.shorts.length} short tips from my YouTube channel. The tips are general.`;
  }
  if (picker) buildPicker(picker, show, config, () => sync({ announce: true }));

  let timer = 0;
  let shownIndex = -1;
  const player = embed ? createYouTubePlayer(embed) : { sync() {} };

  function stopTimer() {
    if (timer) window.clearInterval(timer);
    timer = 0;
  }

  function startTimer() {
    stopTimer();
    if (show.isAutoPaused()) return;
    timer = window.setInterval(() => {
      if (!show.tick()) return;
      render();
    }, config.rotationMs);
  }

  function render() {
    const view = reelView(show, config);
    if (count) count.textContent = view.countLabel;
    if (badge) badge.textContent = view.countLabel;
    if (title) title.textContent = view.title;
    if (watch) {
      watch.href = view.watchUrl;
      watch.setAttribute("aria-label", `Watch on YouTube: ${view.title} (opens in a new tab)`);
    }
    if (play) play.setAttribute("aria-label", view.playLabel);
    if (pause) {
      pause.textContent = view.pauseLabel;
      pause.setAttribute("aria-pressed", view.pausePressed ? "true" : "false");
    }
    if (thumb && thumb.dataset.id !== view.id) {
      thumb.dataset.id = view.id;
      loadPoster(thumb, view.id, view.thumbnail);
    }
    if (frame) frame.classList.toggle("is-playing", Boolean(view.embed));
    if (embed) player.sync(view);
    if (picker && shownIndex !== show.index) {
      shownIndex = show.index;
      markCurrent(picker, show, config);
    }
    if (progress) {
      progress.classList.remove("is-running");
      if (!view.autoPaused) {
        void progress.offsetWidth;
        progress.classList.add("is-running");
      }
    }
    return view;
  }

  function sync({ announce = false } = {}) {
    const view = render();
    startTimer();
    if (announce && live) {
      const state = view.embed ? "Playing." : view.pausePressed || view.autoPaused ? "Rotation paused." : "Rotation on.";
      live.textContent = `Tip ${view.countLabel}, ${view.title}. ${state}`;
    }
  }

  function playCurrent(moveFocus) {
    show.play();
    sync({ announce: true });
    if (moveFocus && pause) pause.focus({ preventScroll: true });
  }

  function advance(step) {
    show.advance(step, { play: true });
    sync({ announce: true });
  }

  previous?.addEventListener("click", () => advance(-1));
  next?.addEventListener("click", () => advance(1));
  navPrevious?.addEventListener("click", (event) => {
    event.stopPropagation();
    advance(-1);
  });
  navNext?.addEventListener("click", (event) => {
    event.stopPropagation();
    advance(1);
  });
  pause?.addEventListener("click", () => {
    show.togglePause();
    sync({ announce: true });
  });
  play?.addEventListener("click", (event) => {
    event.stopPropagation();
    playCurrent(true);
  });
  frame?.addEventListener("click", (event) => {
    if (show.playing || event.target.closest(".reel-play, .reel-nav")) return;
    playCurrent(false);
  });

  zone.addEventListener("pointerenter", () => {
    show.setPointerPaused(true);
    sync();
  });
  zone.addEventListener("pointerleave", () => {
    show.setPointerPaused(false);
    sync();
  });
  zone.addEventListener("focusin", () => {
    show.setFocusPaused(true);
    sync();
  });
  zone.addEventListener("focusout", (event) => {
    if (zone.contains(event.relatedTarget)) return;
    show.setFocusPaused(false);
    sync();
  });
  zone.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    event.preventDefault();
    advance(event.key === "ArrowRight" ? 1 : -1);
  });

  document.addEventListener("visibilitychange", () => {
    show.setHiddenPaused(document.hidden);
    sync();
  });
  reducedMotion.addEventListener("change", () => {
    show.setReducedMotion(reducedMotion.matches);
    sync();
  });

  sync();
}

function applyChannel(config) {
  const heading = document.querySelector("#hero-heading");
  if (heading && config.heroHeading) heading.textContent = config.heroHeading;
  const subheading = document.querySelector("#hero-subheading");
  if (subheading) subheading.textContent = config.heroSubheading;
  const cta = document.querySelector("#directory-link");
  if (cta) {
    cta.textContent = config.primaryCta.label;
    cta.href = config.primaryCta.href;
  }
  if (config.disclosure) {
    for (const node of document.querySelectorAll("[data-disclosure]")) {
      node.textContent = config.disclosure;
    }
  }
  if (config.channelUrl) {
    for (const link of document.querySelectorAll("[data-channel-link]")) {
      link.href = config.channelUrl;
    }
  }
  if (config.channelName) {
    for (const node of document.querySelectorAll("[data-channel-name]")) {
      node.textContent = config.channelName;
    }
  }
}

function buildPicker(picker, show, config, onPick) {
  picker.replaceChildren();
  config.shorts.forEach((short, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reel-pick";
    button.dataset.index = String(index);
    button.title = short.title;
    const image = document.createElement("img");
    image.alt = "";
    image.width = 480;
    image.height = 360;
    image.decoding = "async";
    if (index > 3) image.loading = "lazy";
    loadPoster(image, short.id, short.thumbnail);
    const label = document.createElement("span");
    label.className = "reel-pick-title";
    label.textContent = `${index + 1}. ${short.title}`;
    button.append(image, label);
    button.addEventListener("click", () => {
      const keepPlaying = show.playing;
      show.select(index);
      if (keepPlaying) show.play();
      onPick();
    });
    picker.append(button);
  });
}

function markCurrent(picker, show, config) {
  const buttons = [...picker.querySelectorAll(".reel-pick")];
  buttons.forEach((button, index) => {
    const current = index === show.index;
    button.setAttribute("aria-current", current ? "true" : "false");
    button.setAttribute(
      "aria-label",
      `Tip ${index + 1} of ${config.shorts.length}: ${config.shorts[index].title}`,
    );
  });
  const currentButton = buttons[show.index];
  if (!currentButton) return;
  const scrollerRect = picker.getBoundingClientRect();
  const buttonRect = currentButton.getBoundingClientRect();
  const delta = buttonRect.left - scrollerRect.left - (scrollerRect.width - buttonRect.width) / 2;
  picker.scrollLeft += delta;
}

const YOUTUBE_API = "https://www.youtube.com/iframe_api";
let youtubeApiPromise = null;

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;
  youtubeApiPromise = new Promise((resolve) => {
    const finish = (value) => resolve(value || null);
    const timeout = window.setTimeout(() => finish(null), 8000);
    const prior = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      if (typeof prior === "function") prior();
      finish(window.YT);
    };
    if (!document.querySelector(`script[src="${YOUTUBE_API}"]`)) {
      const script = document.createElement("script");
      script.src = YOUTUBE_API;
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        finish(null);
      };
      document.head.append(script);
    }
  });
  return youtubeApiPromise;
}

function playerEmbedUrl(view) {
  try {
    return embedUrl(view.id, window.location.origin);
  } catch {
    return view.embed;
  }
}

function createYouTubePlayer(embed) {
  let player = null;
  let ready = false;
  let pendingId = "";

  function destroy() {
    ready = false;
    pendingId = "";
    if (player && typeof player.destroy === "function") {
      try {
        player.destroy();
      } catch {
        // The iframe may already have been removed.
      }
    }
    player = null;
  }

  function playId(id) {
    pendingId = id;
    if (!ready || !player) return false;
    player.loadVideoById(id);
    player.playVideo();
    pendingId = "";
    return true;
  }

  function attach(iframe) {
    loadYouTubeApi().then((YT) => {
      if (!YT || !iframe.isConnected || player) return;
      player = new YT.Player(iframe, {
        events: {
          onReady() {
            ready = true;
            if (pendingId) playId(pendingId);
            else if (player && typeof player.playVideo === "function") player.playVideo();
          },
        },
      });
    });
  }

  function mount(view) {
    destroy();
    const iframe = document.createElement("iframe");
    iframe.id = "reel-youtube";
    iframe.src = playerEmbedUrl(view);
    iframe.title = view.title;
    iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    embed.replaceChildren(iframe);
    embed.dataset.src = view.embed;
    embed.dataset.id = view.id;
    pendingId = view.id;
    attach(iframe);
  }

  return {
    sync(view) {
      if (!view.embed) {
        if (embed.dataset.src) {
          destroy();
          embed.replaceChildren();
          delete embed.dataset.src;
          delete embed.dataset.id;
        }
        return;
      }
      if (embed.dataset.id === view.id && embed.querySelector("iframe")) {
        const iframe = embed.querySelector("iframe");
        if (iframe) iframe.title = view.title;
        return;
      }
      if (ready && player && embed.querySelector("iframe")) {
        playId(view.id);
        embed.dataset.src = view.embed;
        embed.dataset.id = view.id;
        const iframe = embed.querySelector("iframe");
        if (iframe) iframe.title = view.title;
        return;
      }
      mount(view);
    },
  };
}

function loadPoster(image, id, fallback) {
  image.referrerPolicy = "no-referrer";
  image.src = fallback;
  const crisp = new Image();
  crisp.referrerPolicy = "no-referrer";
  crisp.onload = () => {
    if (crisp.naturalWidth > 200) image.src = crisp.src;
  };
  crisp.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
}
