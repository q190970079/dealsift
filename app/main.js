// DealSift: a Black Friday deal finder that runs from its own files.
// The deals live in data.js, so the site needs no network to show them;
// each deal links out to its store.
//
// Routes (hash, so the page works from any static host):
//   #/                 the board, with search and filters
//   #/?q=&cat=&store=&min=&verdict=&sort=   a filtered board, shareable
//   #/deal/<id>        one deal, with its verdict and cross-store compare
//
// window.__shotReady is false while a page renders and true once it is
// on screen, so a screenshot script knows when to capture.

import { deals } from "./data.js";
import {
  applyFilters,
  cards,
  detail,
  filters,
  method,
  missing,
} from "./views.js";

const app = document.getElementById("app");

const DEFAULTS = { q: "", cat: "", store: "", min: "0", verdict: "", sort: "discount" };

function readState() {
  const hash = location.hash.replace(/^#\/?/, "");
  const params = new URLSearchParams(hash.startsWith("?") ? hash.slice(1) : "");
  const state = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS)) {
    const value = params.get(key);
    if (value !== null) state[key] = value;
  }
  return state;
}

function writeState(state) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) {
    if (value !== "" && value !== DEFAULTS[key]) params.set(key, value);
  }
  const query = params.toString();
  history.replaceState(null, "", query === "" ? "#/" : `#/?${query}`);
}

function renderBoard() {
  const state = readState();
  app.innerHTML = filters(state) + `<div id="results"></div>` + method();
  const results = document.getElementById("results");
  const count = document.getElementById("count");

  const refresh = () => {
    const list = applyFilters(state);
    results.innerHTML = cards(list);
    count.textContent = `Showing ${list.length} of ${deals.length} deals.`;
  };

  for (const [id, key] of [
    ["q", "q"],
    ["cat", "cat"],
    ["store", "store"],
    ["min", "min"],
    ["verdict", "verdict"],
    ["sort", "sort"],
  ]) {
    const control = document.getElementById(id);
    control.addEventListener("input", () => {
      state[key] = control.value;
      writeState(state);
      refresh();
    });
    control.addEventListener("change", () => {
      state[key] = control.value;
      writeState(state);
      refresh();
    });
  }
  refresh();
  document.title = "DealSift — Black Friday deals worth your money";
}

function render() {
  window.__shotReady = false;
  const match = location.hash.match(/^#\/deal\/([^/?]+)/);
  if (match) {
    const found = deals.find((d) => d.id === decodeURIComponent(match[1]));
    document.title = `${found ? found.title : "Not found"} | DealSift`;
    app.innerHTML = found ? detail(found) : missing();
  } else {
    renderBoard();
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

window.addEventListener("hashchange", render);
render();
