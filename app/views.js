// HTML for DealSift's pages, built from the deal data. Every value is
// escaped before it goes into the page, so a deal's text can never break
// the markup.

import { CHECKED_DAY, deals, sameProduct } from "./data.js";

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const usd = (n) =>
  `$${Number(n).toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

export const percentOff = (d) => Math.round((1 - d.price / d.was) * 100);
export const saved = (d) => Math.round((d.was - d.price) * 100) / 100;

const day = (iso) =>
  new Date(iso).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }) + " UTC";

const VERDICT_LABEL = {
  "new-low": "New low",
  strong: "Strong deal",
  routine: "Routine sale",
};

export const categories = [...new Set(deals.map((d) => d.category))].sort();
export const stores = [...new Set(deals.map((d) => d.store))].sort();

export function boardStats(list) {
  const totalSaved = list.reduce((sum, d) => sum + (d.was - d.price), 0);
  const avgOff =
    list.length === 0
      ? 0
      : Math.round(list.reduce((sum, d) => sum + percentOff(d), 0) / list.length);
  return { totalSaved: Math.round(totalSaved), avgOff };
}

function verdictBadge(d) {
  return `<span class="verdict verdict-${escape(d.verdict)}">${escape(
    VERDICT_LABEL[d.verdict],
  )}</span>`;
}

function card(d) {
  return `<article class="card">
  <div class="card-top"><span class="store">${escape(d.store)}</span><span class="cat">${escape(
    d.category,
  )}</span></div>
  <h3><a href="#/deal/${encodeURIComponent(d.id)}">${escape(d.title)}</a></h3>
  <p class="price"><strong>${usd(d.price)}</strong> <s>${usd(d.was)}</s>
    <span class="off">${percentOff(d)}% off</span></p>
  <p class="save">You save ${usd(saved(d))}</p>
  <p class="verdict-line">${verdictBadge(d)} <span class="evidence">${escape(
    d.evidence,
  )}</span></p>
  <p class="meta">Checked ${day(d.checked)} &middot; ${escape(d.source)}</p>
  <p class="actions"><a class="store-link" href="${escape(d.url)}" rel="noopener" target="_blank">View at ${escape(
    d.store,
  )} &rarr;</a> <a class="details-link" href="#/deal/${encodeURIComponent(
    d.id,
  )}">Details</a></p>
</article>`;
}

export function cards(list) {
  if (list.length === 0) {
    return `<p class="empty">No deal matches those filters. Loosen the discount or clear the search and try again.</p>`;
  }
  return `<div class="grid">${list.map(card).join("")}</div>`;
}

function option(value, label, current) {
  return `<option value="${escape(value)}"${value === current ? " selected" : ""}>${escape(
    label,
  )}</option>`;
}

export function filters(state) {
  const stats = boardStats(deals);
  return `<section class="hero">
  <h1>Black Friday deals worth your money</h1>
  <p class="lede">${deals.length} real deals, checked on ${escape(
    CHECKED_DAY,
  )} at Amazon, Best Buy, Target, Walmart and more. Every price was read at the store or in a deals source that names the store, and every deal carries an honest verdict: a new low, a strong deal, or a routine sale.</p>
  <p class="stats"><strong>${deals.length} deals</strong> &middot; average <strong>${
    stats.avgOff
  }% off</strong> &middot; <strong>${usd(
    stats.totalSaved,
  )}</strong> total savings if you bought one of each</p>
</section>
<form class="filters" id="filters">
  <label>Search <input type="search" id="q" value="${escape(
    state.q,
  )}" placeholder="Search deals&hellip;"></label>
  <label>Category <select id="cat">
    ${option("", "All categories", state.cat)}
    ${categories.map((c) => option(c, c, state.cat)).join("")}
  </select></label>
  <label>Store <select id="store">
    ${option("", "All stores", state.store)}
    ${stores.map((s) => option(s, s, state.store)).join("")}
  </select></label>
  <label>Discount <select id="min">
    ${option("0", "Any discount", state.min)}
    ${option("25", "25% off or more", state.min)}
    ${option("40", "40% off or more", state.min)}
    ${option("50", "50% off or more", state.min)}
  </select></label>
  <label>Verdict <select id="verdict">
    ${option("", "Any verdict", state.verdict)}
    ${option("new-low", "New lows only", state.verdict)}
    ${option("strong", "Strong deals only", state.verdict)}
    ${option("routine", "Routine sales only", state.verdict)}
  </select></label>
  <label>Sort by <select id="sort">
    ${option("discount", "Biggest discount", state.sort)}
    ${option("saving", "Biggest saving ($)", state.sort)}
    ${option("price", "Lowest price", state.sort)}
    ${option("name", "Name A to Z", state.sort)}
  </select></label>
</form>
<p class="count" id="count"></p>`;
}

export function applyFilters(state) {
  const q = state.q.trim().toLowerCase();
  const min = Number(state.min) || 0;
  let list = deals.filter(
    (d) =>
      (state.cat === "" || d.category === state.cat) &&
      (state.store === "" || d.store === state.store) &&
      (state.verdict === "" || d.verdict === state.verdict) &&
      percentOff(d) >= min &&
      (q === "" ||
        `${d.title} ${d.store} ${d.category}`.toLowerCase().includes(q)),
  );
  const by = {
    discount: (a, b) => percentOff(b) - percentOff(a) || saved(b) - saved(a),
    saving: (a, b) => saved(b) - saved(a),
    price: (a, b) => a.price - b.price,
    name: (a, b) => a.title.localeCompare(b.title),
  };
  list = [...list].sort(by[state.sort] || by.discount);
  return list;
}

function compareRows(d) {
  const others = sameProduct[d.id] || [];
  if (others.length === 0) return "";
  const rowsHtml = others
    .map((o) => {
      const other = deals.find((x) => x.id === o.id);
      const gap = Math.round((d.price - o.price) * 100) / 100;
      const note =
        gap < 0
          ? `${usd(Math.abs(gap))} cheaper here`
          : gap > 0
            ? `${usd(gap)} cheaper at ${escape(o.store)}`
            : "Same price";
      return `<tr><td>${escape(o.store)}</td><td>${usd(o.price)}</td><td>${note}</td><td><a href="#/deal/${encodeURIComponent(
        o.id,
      )}">See it</a></td></tr>`;
    })
    .join("");
  return `<h2>Same product, other stores</h2>
<table class="compare"><thead><tr><th>Store</th><th>Price</th><th>Compare</th><th></th></tr></thead>
<tbody><tr><td>${escape(d.store)} (this deal)</td><td>${usd(d.price)}</td><td>&mdash;</td><td></td></tr>${rowsHtml}</tbody></table>`;
}

export function detail(d) {
  return `<p class="back"><a href="#/">&larr; All deals</a></p>
<article class="detail">
  <p class="card-top"><span class="store">${escape(d.store)}</span><span class="cat">${escape(
    d.category,
  )}</span></p>
  <h1>${escape(d.title)}</h1>
  <p class="price big"><strong>${usd(d.price)}</strong> <s>${usd(d.was)}</s>
    <span class="off">${percentOff(d)}% off</span></p>
  <p class="save">You save ${usd(saved(d))} off the usual ${usd(d.was)}.</p>
  <p class="verdict-line big">${verdictBadge(d)} <span class="evidence">${escape(
    d.evidence,
  )}</span></p>
  ${d.note ? `<p class="note">${escape(d.note)}</p>` : ""}
  <dl>
    <dt>Store</dt><dd>${escape(d.store)}</dd>
    <dt>Category</dt><dd>${escape(d.category)}</dd>
    <dt>Price checked</dt><dd>${day(d.checked)}</dd>
    <dt>Read in</dt><dd>${escape(d.source)}</dd>
  </dl>
  <p><a class="store-link big-link" href="${escape(d.url)}" rel="noopener" target="_blank">Buy it at ${escape(
    d.store,
  )} &rarr;</a></p>
  ${compareRows(d)}
  <p class="fine">Prices move all day on Black Friday. This price was read on ${day(
    d.checked,
  )} in ${escape(d.source)}; the store page has the final word at checkout.</p>
</article>`;
}

export function missing() {
  return `<h1>Not found</h1>
<p>There is no deal at this address. <a href="#/">See all deals</a>.</p>`;
}

export function method() {
  return `<section class="method">
  <h2>How these deals were checked</h2>
  <p>Every deal on this board was found and checked by the maker on ${escape(
    CHECKED_DAY,
  )}, reading the price at the named store or in a deals source that names the store. Each card shows when its price was checked and where it was read.</p>
  <p><strong>New low</strong> means the best price seen for that product. <strong>Strong deal</strong> means a real cut worth acting on. <strong>Routine sale</strong> means a small cut, or a price another store beats &mdash; including the two on this board that say so plainly. A discount is only counted from the product's usual price, never from an inflated one.</p>
  <p>Black Friday runs through Cyber Monday, 30 Nov 2026. Prices and stock move fast, so check the price at checkout before you buy.</p>
</section>`;
}
