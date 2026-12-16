import {
  SHOWN_SESSION_KEY,
  VISIT_STORAGE_KEY,
  detectBookmarkHelp,
  noteVisit,
  readVisitState,
} from "./lib/bookmark-logic.js";

const button = document.querySelector("#bookmark-medallion");
const shortcut = document.querySelector("#bookmark-shortcut");
const helpText = document.querySelector("#bookmark-help");
const dialog = document.querySelector("#bookmark-dialog");
const steps = document.querySelector("#bookmark-dialog-steps");
const statusEl = document.querySelector("#bookmark-dialog-status");
const copyButton = document.querySelector("#bookmark-copy");
const closeButton = document.querySelector("#bookmark-close");

if (button && shortcut && helpText && dialog && steps && statusEl && copyButton && closeButton) {
  const help = detectBookmarkHelp(navigator);
  shortcut.textContent = help.seal;
  helpText.textContent = help.help;
  steps.textContent = help.steps;

  rememberVisit();
  watchShown(button);

  button.addEventListener("click", () => {
    postEvent("used");
    if (help.mobile && typeof navigator.share === "function") {
      const payload = { title: document.title, url: location.href };
      let canShare = true;
      try {
        if (typeof navigator.canShare === "function") canShare = navigator.canShare(payload);
      } catch {
        canShare = false;
      }
      if (canShare) {
        let pending = null;
        try {
          pending = navigator.share(payload);
        } catch {
          pending = null;
        }
        if (pending && typeof pending.then === "function") {
          postEvent("share");
          pending.then(
            () => {
              openDialog(
                "The share menu closed after a choice. This page cannot tell whether a bookmark was saved. If you chose Add Bookmark, your browser has it.",
              );
            },
            (error) => {
              const cancelled = error && error.name === "AbortError";
              openDialog(
                cancelled
                  ? "The share menu was closed. You can try again, or use the steps below."
                  : "The share menu did not open. The steps below still work.",
              );
            },
          );
          return;
        }
      }
    }

    const legacy = tryLegacyBookmark();
    openDialog(
      legacy
        ? "If a bookmark prompt opened, confirm it in the browser. If nothing opened, use the steps below. This page cannot tell whether a bookmark was saved."
        : "",
    );
  });

  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      statusEl.textContent = "Link copied. You can paste it into a bookmark. This page still has not added one.";
    } catch {
      statusEl.textContent = "Copy did not work in this browser. The address is already in the address bar.";
    }
  });

  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    button.setAttribute("aria-expanded", "false");
    button.focus();
  });
}

function openDialog(message) {
  statusEl.textContent = message || "";
  if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
  button.setAttribute("aria-expanded", "true");
  dialog.focus();
}

function postEvent(event) {
  fetch("/api/bookmark-stats", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-sdt-event": "1",
    },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {});
}

function rememberVisit() {
  let previous = null;
  try {
    previous = readVisitState(JSON.parse(localStorage.getItem(VISIT_STORAGE_KEY) || "null"));
  } catch {
    previous = null;
  }
  const { state, returned } = noteVisit(previous, Date.now());
  try {
    localStorage.setItem(VISIT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    return;
  }
  if (returned) postEvent("return");
}

function watchShown(target) {
  let sent = false;
  const send = () => {
    if (sent) return;
    sent = true;
    try {
      if (sessionStorage.getItem(SHOWN_SESSION_KEY) === "1") return;
      sessionStorage.setItem(SHOWN_SESSION_KEY, "1");
    } catch {
      // Count this page load when session storage is blocked.
    }
    postEvent("shown");
  };

  if (typeof IntersectionObserver !== "function") {
    send();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        send();
        observer.disconnect();
      }
    },
    { threshold: 0.6 },
  );
  observer.observe(target);
}

function tryLegacyBookmark() {
  const url = location.href;
  const title = document.title;
  try {
    if (window.external && typeof window.external.AddFavorite === "function") {
      window.external.AddFavorite(url, title);
      return true;
    }
  } catch {
    // The old Internet Explorer method is gone in current browsers.
  }
  try {
    if (window.sidebar && typeof window.sidebar.addPanel === "function") {
      window.sidebar.addPanel(title, url, "");
      return true;
    }
  } catch {
    // The old Firefox method is gone in current browsers.
  }
  return false;
}
