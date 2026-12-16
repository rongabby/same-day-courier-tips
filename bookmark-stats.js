import { VISIT_STORAGE_KEY, readVisitState } from "./lib/bookmark-logic.js";

const shown = document.querySelector("#count-shown");
const used = document.querySelector("#count-used");
const share = document.querySelector("#count-share");
const returns = document.querySelector("#count-returns");
const storageNote = document.querySelector("#storage-note");
const updatedNote = document.querySelector("#updated-note");
const localNote = document.querySelector("#local-note");
const refresh = document.querySelector("#refresh-counts");

const storageCopy = {
  blob: "Saved on this site in a private Vercel Blob file. The file holds only these four totals and the time they last changed.",
  file: "Saved in a local file on this computer. A Vercel deployment saves the same totals in a private Blob store once that store is connected to the project.",
  unconfigured:
    "This deployment is not saving site-wide counts yet. In the Vercel project, create a private Blob store and connect it to Production and Preview. The Hobby plan includes Blob within its free allowance, and this uses one small file. No separate analytics product is added.",
};

function showLocal() {
  let state = null;
  try {
    state = readVisitState(JSON.parse(localStorage.getItem(VISIT_STORAGE_KEY) || "null"));
  } catch {
    state = null;
  }
  if (!state) {
    localNote.textContent = "This browser has no saved note yet. Open the tips page once, and a later visit can be counted here after 30 minutes.";
    return;
  }
  const first = formatWhen(state.first);
  const last = formatWhen(state.last);
  localNote.textContent = `This browser first opened the tips page ${first}. The latest open was ${last}. Visits counted in this browser: ${state.n}. A repeat is counted only after 30 minutes away.`;
}

function formatWhen(ms) {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

async function loadCounts() {
  storageNote.textContent = "Loading counts.";
  try {
    const response = await fetch("/api/bookmark-stats", { headers: { accept: "application/json" }, cache: "no-store" });
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();
    shown.textContent = String(data.shown ?? 0);
    used.textContent = String(data.used ?? 0);
    share.textContent = String(data.shareOpens ?? 0);
    returns.textContent = String(data.returns ?? 0);
    storageNote.textContent = storageCopy[data.storage] || "Counts loaded.";
    updatedNote.textContent = data.updatedAt ? `Last change: ${formatWhen(data.updatedAt)}.` : "No counts have been saved yet.";
  } catch {
    storageNote.textContent = "The counts could not be loaded. The tips page still works without them.";
    updatedNote.textContent = "";
  }
}

refresh?.addEventListener("click", () => {
  loadCounts();
  showLocal();
});

showLocal();
loadCounts();
