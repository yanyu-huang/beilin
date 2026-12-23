import { coverage } from "./coverage.js";
import { counts, derive, filterValue, initialState, labels, pct, shortCategory } from "./model.js";
import { attr, btn, empty, escape, head, icon } from "./ui.js";
import { makeMap, placeDetails } from "./map.js";
import { analysis, catalogue, categoryNames, cityPanel, eventCard, overview, quality, timeline } from "./views.js";
import { preview, recordDetails } from "./details.js";
import { choices, comparison, focusPair, mapModeLegend, mapToolbar, multiples, pairMapFor } from "./spatial.js";
import { pairPreset, cohort } from "./research-model.js";
import { flowTabs, flowView, relationCamera } from "./flows.js";
import { creationChart, undatedPoints } from "./temporal.js";
import { checkPage, evidenceCards, factsFor } from "./evidence.js";
import { matrix, silhouettes } from "./matrix.js";

const app = document.querySelector("#app");
const nav = document.querySelector("#navigation");
const detail = document.querySelector("#detail");
const tabs = [
  ["map", "原址分布", "map"], ["compare", "口径对照", "layers"], ["periods", "朝代比较", "chart"],
  ["events", "收藏流转", "clock"], ["catalogue", "资料库", "archive"]
];
const libraryTabs = { catalogue: "文物清单", analysis: "年代与形制", quality: "数据质量", audit: "史料核查" };
const headings = {
  map: ["西安碑林的石刻从哪里来？", "原立地指最初立碑之处。出土地、墓主葬地和旧藏地可补充来源线索。"],
  compare: ["选址依据如何改变城市分布？", "对照两组记录，点城市看差异，点数字查证据。"],
  periods: ["不同朝代的石刻集中在哪里？", "按刻立或归属时期分组。各朝代时长和资料覆盖不同，数量不能直接代表年均产量。"],
  analysis: ["形制与地域", "联查石刻的年代、来源和形制，比较不同类别的高宽比与碑面面积。"],
  events: ["收藏流转", "查阅发现、出土、捐藏和迁移的事件记录及其史料。"],
  catalogue: ["文物检索", "使用文物名称、别名或研究 ID 查阅馆藏记录。"],
  audit: ["史料与方法", "查阅独立来源、历史异说和数据处理。"],
  quality: ["数据质量", "了解定位覆盖、资料缺失及原址样本的代表性。"],
};
let records, meta, base, index, state, subset, detailsRequest, reference, activeDetail, options, modalReturn;
let renderSerial = 0;
const mapper = makeMap(selectPoint);
const load = async (name) => {
  const response = await fetch(`./data/${name}.json`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response.json();
};

async function start() {
  try {
    const [collection, basemap] = await Promise.all([load("collection"), load("basemap")]);
    ({ records, meta } = collection);
    base = basemap;
    state = createState();
    index = new Map(records.map((r) => [r.id, r]));
    options = {
      period: meta.periods.filter((period) => records.some((r) => r.periods.includes(period))),
      dynasty: [...new Set(records.map((r) => r.dynasty))].sort((a, b) => a.localeCompare(b, "zh-CN")),
      category: categoryNames(records),
      precision: ["城市级", "场所级", "未定位"],
      teacher: ["老师重点名单", "其余研究对象"],
      donor: [...new Set(records.map((r) => filterValue(r, "donor")))],
      city: [...counts(records.filter((r) => r.city), (r) => r.city).map(([city]) => city), "城市未核定"],
    };
    app.innerHTML = `
      <section class="page-top">
        <div id="page-heading"></div>
        <div class="search-wrap">
          <label class="search-box">${icon("search")}<input id="search" type="search" autocomplete="off" aria-label="检索文物"
            placeholder="搜索文物名称、别名或研究 ID" aria-controls="search-suggestions" aria-expanded="false" role="combobox"
            aria-autocomplete="list"><kbd>↵</kbd></label>
          <div id="search-suggestions" class="suggestions" role="listbox" aria-label="检索结果" hidden></div>
        </div>
      </section>
      <div id="subnav"></div>
      <div id="metrics" class="metrics"></div>
      <div class="controls-line"><div id="chips" class="active-filters" aria-live="polite"></div>
        <button type="button" class="mobile-filters quiet" data-act="show-filters" aria-controls="filters">展开筛选器</button></div>
      <div class="workspace">
        <aside id="filters" class="filters panel" aria-label="筛选器"></aside>
        <div id="content" class="content"></div>
      </div>`;
    app.setAttribute("aria-busy", "false");
    render();
  } catch (error) {
    app.setAttribute("aria-busy", "false");
    app.innerHTML = `<div class="panel load-error">${head("数据读取失败", "请通过本地 HTTP 服务打开应用。")}${btn("重新加载", "reload", "", "quiet")}</div>`;
    console.error(error);
  }
}

function createState() {
  return { ...initialState(meta.scopes), periodView: "matrix", extraOpen: {}, mapMode: "scale", smallScale: "count",
    pairPreset: "scope", pair: pairPreset("scope", meta.scopes), pairDisplay: "count", pairSample: "spatial", filtersOpen: false, pairPlace: "",
    flowMode: "affiliation", flowColor: "scope", flowAccession: "", alluvial: ["city", "scope", "category", "donor"],
    creationGroup: "category", timeWindow: "full", timeBrush: null, timeRecords: [],
    heatKind: "period", heatValue: "count", heatSort: "period", auditStatus: "", auditKind: "" };
}

function sidebar() {
  const select = (key) => `<label class="attribute-field"><span>${labels[key]}</span>
    <select data-filter="${key}" name="${key}"><option value="">全部</option>
    ${options[key].map((val) => `<option value="${attr(val)}" ${state.filters[key] === val ? "selected" : ""}>${escape(val)}</option>`).join("")}
    </select></label>`;
  return `<div class="filter-heading"><h2>${icon("filter")} 文物筛选</h2>${btn("清空", "clear-attributes", "", "reset")}</div>
    <section class="filter-section">
    ${["period", "dynasty", "category", "city", "precision", "teacher", "donor"].map(select).join("")}
    </section>`;
}

function fold(key,label,html) {
  return `<details data-keep="${key}" class="more-views" ${state.extraOpen[key] ? "open" : ""}><summary>${label}</summary>${html}</details>`;
}
document.addEventListener("toggle", ({target})=>{
  if (target.dataset?.keep && target.isConnected) state.extraOpen[target.dataset.keep] = target.open;
}, true);

function render(restoreSelector = "") {
  const serial = ++renderSerial;
  subset = derive(records, state);
  const { filtered, mapped } = subset;
  const total = records.length;
  const researchCities = new Set(mapped.map((r) => r.city)).size;
  const pointN = new Set(mapped.map((r) => r.coord)).size;
  const [title, subtitle] = headings[state.tab];
  app.dataset.tab = state.tab;
  const inLibrary = Object.hasOwn(libraryTabs, state.tab);
  const active = inLibrary ? "catalogue" : state.tab;
  nav.innerHTML = tabs.map(([key, label, emblem],i) => `<button type="button" data-act="tab" data-value="${key}"
    ${key === active ? 'aria-current="page"' : ""}>${i<4 ? '<small>0'+(i+1)+'</small>' : icon(emblem)}${label}</button>`).join("");
  document.querySelector("#page-heading").innerHTML = `<h1>${title}</h1><p>${subtitle}</p>`;
  document.querySelector("#subnav").innerHTML = inLibrary ? choices(libraryTabs,"tab",state.tab) : "";
  const metrics = document.querySelector("#metrics");
  metrics.className = "origin-header";
  metrics.hidden = state.tab !== "map";
  metrics.innerHTML = state.tab === "map" ? coverage(filtered, mapped, meta.scopes, total) : "";
  document.querySelector(".search-wrap").hidden = state.tab === "quality";
  const tokens = Object.entries(state.filters).map(([key, value]) => {
    const display = key === "coord" ? records.find((r) => r.coord === value)?.place : value;
    return btn(`${labels[key]} · ${display} ×`, "remove-filter", key, "chip");
  });

  if (state.query.trim()) tokens.push(btn(`检索 · ${state.query.trim()} ×`, "remove-query", "", "chip"));
  for (const [key, label] of [["eventType", "事件"], ["eventFrom", "事件起年"], ["eventTo", "事件止年"]]) {
    if (state.tab === "events" && state[key] !== "") tokens.push(btn(`${label} · ${state[key]} ×`, "remove-event", key, "chip"));
  }
  const showScope = ["map","periods","analysis","catalogue"].includes(state.tab) ||
    (state.tab==="events" && ["affiliation","donation"].includes(state.flowMode));
  const chips = document.querySelector("#chips");
  const scopeSelection = state.scope.length===meta.scopes.length ? "all" :
    state.scope.length===1 && state.scope[0]===meta.scopes[0] ? "strict" : "";
  chips.hidden = state.tab === "quality";
  chips.innerHTML = `${showScope ? `<div class="basis">
    ${choices({strict:"仅原立地",all:"含代用地点"},"scope",scopeSelection)}
    <details class="custom-scope" ${state.extraOpen.scope ? "open" : ""} data-keep="scope">
      <summary>${scopeSelection ? "自选依据" : "已选 "+state.scope.length+" 类"}</summary>
      <div>${meta.scopes.map(name=>`<label><input type="checkbox" data-scope="${attr(name)}" ${state.scope.includes(name)?"checked":""}>${escape(name)}</label>`).join("")}</div>
    </details></div>` : ""}
    ${!scopeSelection && showScope ? `<span>${escape(state.scope.join("、") || "未选择地点依据")}</span>` : ""}
    ${tokens.join("")}
    ${state.tab==="map" || state.tab==="catalogue" ? "" : `<span class="muted">筛选 ${filtered.length} 项</span>`}
    ${tokens.length ? btn("重置全部","reset","","text-action") : ""}`;
  const toggle = document.querySelector(".mobile-filters");
  toggle.hidden = state.tab==="quality";
  document.querySelector(".workspace").dataset.expanded = String(state.filtersOpen);
  toggle.textContent = state.filtersOpen ? "收起筛选 ↑" : "筛选文物 ↓";
  toggle.setAttribute("aria-expanded", String(state.filtersOpen));
  document.querySelector("#filters").hidden = state.tab==="quality";
  document.querySelector("#filters").innerHTML = sidebar();
  const content = document.querySelector("#content");
  if (state.tab === "map") {
    const sites = mapped.filter(r => r.precision === "场所级").length;

    content.innerHTML = `<div class="map-layout">
      <section class="panel map-panel">${head("馆藏原址分布", `城市级 ${mapped.length-sites} 项 · 场所级 ${sites} 项 · 同坐标合并为一点`, `<span class="live-dot">${researchCities} 市 · ${pointN} 个代表点</span>`)}
        ${mapToolbar(state, meta)}
        <div id="geo-map"></div>
        ${mapModeLegend(mapped, state.mapMode)}
        <p class="panel-note map-reading">数字按坐标点合计，城市排行按市汇总。代表点只表示现代城市或场所。</p>

        ${mapped.length ? "" : '<p class="panel-note empty-map">当前条件下无入图记录，可调整筛选或查阅资料库。</p>'}
        ${reference ? `<p class="panel-note">当前定位参考 · ${escape(reference.name)}${mapped.some((r) => r.id === reference.id) ? "" : " · 该文物当前未纳入口径或筛选结果"}</p>` : ""}
      </section>
      ${cityPanel(mapped, state.filters.city, state.mapMode)}
    </div>
    ${placeDetails(mapped, state.filters)}
    ${fold("overview","样本分布与定位覆盖", overview(filtered, mapped, meta, state, records))}`;
    mapper.mount(content.querySelector("#geo-map"), base, mapped, state.filters.coord, reference, { mode: state.mapMode });
  } else if (state.tab === "compare") {
    comparison(content, filtered, base, meta, state, options, (key) => selectPairPlace(key));
  } else if (state.tab === "periods") {
    content.innerHTML = `<div class="section-tools period-switch">${choices({matrix:"热力矩阵",maps:"并排地图"},"period-view",state.periodView)}</div>
      <div class="period-body">${state.periodView==="matrix" ? matrix(mapped,meta,state) : ""}</div>`;
    if (state.periodView==="maps") multiples(content.querySelector(".period-body"), filtered, base, state, meta);
  } else if (state.tab === "analysis") {
    content.innerHTML = creationChart(filtered, state.creationGroup)
      + analysis(filtered, mapped, meta, records, state) + silhouettes(filtered);
  } else if (state.tab === "events") {
    content.innerHTML = flowTabs(state) + '<div id="research-flow" class="content"></div>' + fold("events","事件检索与时间线", timeline(filtered, records, state));
    flowView(content.querySelector("#research-flow"), filtered, base, meta, state, (brush) => {
      state.timeBrush = brush;
      render();
    });
  } else if (state.tab === "audit") {
    content.innerHTML = checkPage(meta, state, filtered);
  } else if (state.tab === "quality") {
    content.innerHTML = quality(records, meta, state);
  } else {
    content.innerHTML = catalogue(filtered, mapped, state);
  }
  if (restoreSelector) requestAnimationFrame(() => {
    if (serial === renderSerial) document.querySelector(restoreSelector)?.focus({ preventScroll: true });
  });
}

function setFilter(key, value, toggle = true) {
  if (key === "city") {
    delete state.filters.coord;
    if (value && value !== state.filters.city && state.tab === "map") {
      const r = records.find((row) => row.city === value && row.precision === "城市级") || records.find((row) => row.city === value);
      mapper.focus(r?.point, 62);
    }
  }
  if (!value || (toggle && state.filters[key] === value)) delete state.filters[key];
  else state.filters[key] = value;
  state.page = 0;
  reference = null;
}

function selectPoint(key) {
  const r = records.find((row) => row.coord === key);
  if (!r) return;
  if (state.filters.city && state.filters.city !== r.city) delete state.filters.city;
  setFilter("coord", key);
  if (state.filters.coord) mapper.focus(r.point, 160);
  else mapper.scene("sources");
  render(`[data-point="${CSS.escape(key)}"]`);
}

function navigate(tab) {
  state.tab = tab;
  state.extraOpen.scope=false;
  state.page = 0;
  render(`#navigation [data-value="${tab}"]`);
  window.scrollTo({ top: 0, behavior: "instant" });
}

function locate(record) {
  reference = record;
  mapper.focus(record.point, 115);
}

async function openRecord(id) {
  const r = index.get(id);
  if (!r) return;
  const suggestions = document.querySelector("#search-suggestions");
  suggestions.hidden = true;
  document.querySelector("#search").setAttribute("aria-expanded", "false");
  if (!detail.open) modalReturn = document.activeElement;
  activeDetail = id;
  detail.innerHTML = `<header class="drawer-header"><div><h2 id="detail-title">${escape(r.name)}</h2>
    <p>正在读取文物资料…</p></div><button data-act="close" class="close-dialog" aria-label="关闭文物详情">×</button></header>`;
  if (!detail.open) detail.showModal();
  if (r.point && state.tab === "map") {
    locate(r);
    render();
  }
  try {
    detailsRequest ??= load("details").catch((error) => { detailsRequest = null; throw error; });
    const details = await detailsRequest;
    if (!detail.open || activeDetail !== id) return;
    const membership = state.tab === "compare" ? state.pair.flatMap((side,i) =>
      cohort(subset.filtered,side).spatial.some(item=>item.id===id) ? [i ? "B 组" : "A 组"] : []) : null;
    detail.innerHTML = recordDetails(r, details[id], subset.mapped.some((row) => row.id === id), membership);
    const facts = factsFor(meta.factChecks, id);
    if (facts.length) detail.querySelector(".drawer-actions").insertAdjacentHTML("beforeend", '<a href="#record-facts">独立核查</a>');
    detail.querySelector(".drawer-scroll").insertAdjacentHTML("beforeend", facts.length
      ? `<section id="record-facts" class="detail-section">${head("独立史料核查")}${evidenceCards(facts)}</section>` : "");
    detail.querySelector(".close-dialog").focus();
  } catch (error) {
    if (detail.open && activeDetail === id) {
      detail.querySelector("p").textContent = "文物资料暂时无法加载。";
      detail.insertAdjacentHTML("beforeend", btn("重新读取", "detail", id, "quiet"));
    }
    console.error(error);
  }
}

detail.addEventListener("close", () => {
  activeDetail = null;
  if (modalReturn instanceof HTMLElement && modalReturn.isConnected) modalReturn.focus({ preventScroll: true });
});
detail.addEventListener("click", (e) => {
  if (e.target === detail) {
    const rect = detail.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) detail.close();
  }
});

function activateCase(value) {
  state = createState();
  state.scope = [...meta.scopes];
  state.tab = value === "donation" ? "events" : "analysis";
  document.querySelector("#search").value = "";
  updateSuggestions(false);
  reference = null;
  if (value === "donation") {
    state.flowMode = "donation";
    state.timeWindow = "modern";
    state.filters.donor = "于右任";
    state.eventType = "捐藏";
    state.eventFrom = "1938";
    state.eventTo = "1939";
  } else {
    state.filters = value === "luoyang" ? { city: "洛阳市", category: "墓志／圹志" } :
      { city: "西安市", category: "碑刻／其他文字石刻" };
  }
  navigate(state.tab);
}

function selectPairPlace(key) {
  state.pairPlace = key === state.pairPlace ? "" : key;
  const target = state.pairPlace;
  const coordinate = target && (records.find(r => r.coord === target || (r.city === target && r.precision === "城市级"))
    || records.find(r => r.city === target && r.point))?.point;
  focusPair(coordinate);
  render();
  if (target) {
    const note = document.querySelector(".added-note");
    (note || document.querySelector("#pair-maps > .paired-maps"))?.scrollIntoView({block: "nearest"});
  }
}

function showEvidence(title, html) {
  if (!detail.open) modalReturn = document.activeElement;
  activeDetail = null;
  detail.innerHTML = `<header class="drawer-header"><h2 id="detail-title">${escape(title)}</h2>
    <button class="close-dialog" data-act="close" aria-label="关闭文物详情">×</button></header>
    <div class="drawer-scroll">${html}</div>`;
  if (!detail.open) detail.showModal();
}

function inspect(matches, title = "样本文物与证据") {
  if (!detail.open) modalReturn = document.activeElement;
  activeDetail = null;
  detail.innerHTML = `<header class="drawer-header"><div><h2 id="detail-title">${escape(title)}</h2>
    <p>${matches.length} 项研究对象</p></div><button class="close-dialog" data-act="close" aria-label="关闭文物详情">×</button></header>
    <div class="drawer-scroll"><div class="match-list">${matches.map((r) => `<article class="sample-ref">
      ${btn(r.name, "detail", r.id, "text-action")}<small>${escape(r.id)} · ${escape(r.origin || "原址未详")} · ${escape(r.precision || r.status)}</small>
    </article>`).join("")}</div></div>`;
  if (!detail.open) detail.showModal();
}

document.addEventListener("research-inspect", (event) => inspect(event.detail));

function cameraFor(node) {
  if (node.closest("[data-compare-map]")) return pairMapFor(node);
  return node.closest("#relation-map") ? relationCamera() : mapper;
}

const acts = {
  reload: () => location.reload(),
  tab: navigate,
  "period-view"(key) { state.periodView=key; render(); },
  "clear-attributes"() {
    state.filters = {}; state.query = ""; state.page=0; reference=null;
    document.querySelector("#search").value = "";
    mapper.scene("sources");
    render();
  },
  reset() {
    state = createState();
    reference = null;
    document.querySelector("#search").value = "";
    updateSuggestions(false);
    mapper.scene("sources");
    navigate("map");
  },
  scope(value) {
    state.extraOpen.scope=false;
    state.scope = value === "strict" ? [meta.scopes[0]] : [...meta.scopes];
    state.page = 0;
    render(`[data-act=scope][data-value=${value}]`);
  },
  "remove-filter"(key) {
    setFilter(key, "");
    if (key === "city" || key === "coord") mapper.scene("sources");
    render();
  },
  "remove-query"() {
    state.query = "";
    state.page = 0;
    document.querySelector("#search").value = "";
    updateSuggestions(false);
    render();
  },
  "remove-event"(key) { state[key] = ""; render(); },
  "map-scene"(key, node) { cameraFor(node).scene(key); },
  "map-zoom"(key, node) { cameraFor(node).zoom(key === "in" ? 1.55 : 1 / 1.55); },
  "map-mode"(key) { state.mapMode = key; render(); },
  "small-scale"(key) { state.smallScale = key; render(); },
  "show-filters"() {
    state.filtersOpen = !state.filtersOpen;
    render(".mobile-filters");
  },
  "compare-scope"() {
    state.pair = pairPreset("scope", meta.scopes);
    state.pairPreset = "scope";
    state.extraOpen.config = false;
    state.pairPlace = "";
    state.pairDisplay = "count";
    state.pairSample = "spatial";
    navigate("compare");
    focusPair(null);
  },
  "see-changes"() {
    const chart = document.querySelector("#city-changes");
    chart.focus({ preventScroll: true });
    chart.scrollIntoView({block:"start"});
  },
  "pair-sample"(key) { state.pairSample = key; render(`[data-act="pair-sample"][data-value="${key}"]`); },
  "pair-display"(key,node) {
    state.pairDisplay = key;
    const parent = "#pair-maps";
    render(`${parent} [data-act="pair-display"][data-value="${key}"]`);
  },
  "pair-preset"(key) {
    focusPair(null);
    state.extraOpen.config=false;
    state.pairPreset = key;
    state.pair = pairPreset(key, meta.scopes);
    state.pairPlace = "";
    render();
  },
  "pair-city": selectPairPlace,
  "flow-mode"(key) { state.flowMode = key; render(); },
  "heat-kind"(key) { state.heatKind = key; render(); },
  "heat-value"(key) { state.heatValue = key; render(); },
  "time-window"(key) { state.timeWindow = key; state.timeBrush = null; render(); },
  "clear-brush"() { state.timeBrush = null; render(); },
  "time-remove"(id) { state.timeRecords = state.timeRecords.filter((key) => key !== id); render(); },
  "time-clear"() { state.timeRecords = []; render(); },
  "unknown-time"() {
    const subsetRows = state.flowMode === "donation" ? subset.filtered.filter((r) => r.donor === "于右任") : subset.filtered;
    const points = undatedPoints(subsetRows, state);
    showEvidence("年代未详的记录", `<div class="match-list">${points.map((e) =>
      `<article class="sample-ref">${btn(e.r.name, e.action, e.value, "text-action")}<small>${escape(e.label || "原文年代未详")}</small></article>`).join("")}</div>`);
  },
  "event-evidence"(key) {
    const [id, i] = key.split(":");
    const r = index.get(id);
    const event = r?.events[Number(i)];
    if (!event) return;
    const facts = factsFor(meta.factChecks, id).filter((fact) => fact["核查编号"].startsWith(event["事件类型"] === "捐藏" ? "D-" : "M-"));
    showEvidence("事件原文与来源", eventCard(event, r) + `<div class="flow-city-list">${btn("打开文物详情 →", "detail", id, "quiet")}</div>`
      + (facts.length ? `<div class="detail-section">${head("独立核查")}${evidenceCards(facts, true)}</div>` : ""));
  },
  inspect(value) { inspect(value.split(",").map((id) => index.get(id)).filter(Boolean)); },
  point: selectPoint,
  "place-overview"() { document.querySelector("#location")?.scrollIntoView({ block: "start", behavior: "smooth" }); },
  close: () => detail.close(),
  detail: openRecord,
  locate(value) { detail.close(); locate(index.get(value)); navigate("map"); },
  image(value, node) { preview(node, value); },
  case: activateCase,
  "list-mode"(mode) { state.list = mode; navigate("catalogue"); },
  page(value) {
    state.page = Number(value);
    render(`[data-act=page][data-value="${Number(value) + 1}"]:enabled`);
    document.querySelector("#catalog-table")?.scrollIntoView({ block: "start" });
  },
  cross(value) {
    const [city, field, group] = JSON.parse(value);
    setFilter("city", city, false);
    setFilter(field, group, false);
    render();
  },
  "scatter-group"(ids) {
    activeDetail = null;
    modalReturn = document.activeElement;
    detail.innerHTML = `<header class="drawer-header"><h2 id="detail-title">共享同一尺寸的文物</h2>
      <button class="close-dialog" data-act="close" aria-label="关闭文物详情">×</button></header>
      <div class="drawer-scroll"><div class="match-list">${ids.split(",").map((id) =>
        btn(index.get(id).name, "detail", id, "text-action")).join("")}</div></div>`;
    detail.showModal();
  },
};

document.addEventListener("click", (event) => {
  const picker = document.querySelector(".custom-scope");
  if (picker?.open && !event.target.closest(".custom-scope")) {
    picker.open = false;
    state.extraOpen.scope = false;
  }
  const node = event.target.closest("[data-act]");
  if (!node || node.disabled) return;
  const { act, value } = node.dataset;
  if (node.matches("a[data-act]")) event.preventDefault();
  if (act.startsWith("filter-")) {
    const key = act.slice(7);
    setFilter(key, value);
    render(`[data-act="${act}"][data-value="${CSS.escape(value)}"]`);
  } else {
    acts[act]?.(value, node);
  }
});

document.addEventListener("change", (event) => {
  const { scope, filter, viz, side } = event.target.dataset;
  const target = event.target;
  if (viz) {
    if (["flowColor", "flowAccession", "creationGroup", "heatSort", "auditStatus", "auditKind"].includes(viz)) state[viz] = target.value;
    else if (viz === "timePin") {
      if (target.value && !state.timeRecords.includes(target.value)) state.timeRecords = [...state.timeRecords.slice(-7), target.value];
    } else if (viz === "alluvial") state.alluvial[Number(side)] = target.value;
    else if (side !== "") {
      state.extraOpen.config=true;
      const group = state.pair[Number(side)];
      if (viz === "pairScope") group.scopes = { all: meta.scopes, strict: [meta.scopes[0]], none: [] }[target.value];
      else if (viz === "pairPeriod") {
        group.periods = target.checked ? [...group.periods, target.value] : group.periods.filter((p) => p !== target.value);
      } else group[viz] = target.value;
      state.pairPreset = "";
      if (state.pairPlace) focusPair(null);
      state.pairPlace = "";
    }
    render();
    if (viz === "pairPeriod") document.querySelectorAll(".period-control")[Number(side)]?.setAttribute("open", "");
    return;
  }
  if (scope) {
    state.extraOpen.scope = true;
    const next = new Set(state.scope);
    if (event.target.checked) next.add(scope);
    else next.delete(scope);
    state.scope = meta.scopes.filter((s) => next.has(s));
    state.page = 0;
    render(`[data-scope="${CSS.escape(scope)}"]`);
  }
  if (filter) {
    setFilter(filter, event.target.value, false);
    render(`[data-filter=${filter}]`);
  }
});

document.addEventListener("submit", (event) => {
  if (event.target.id !== "event-form") return;
  event.preventDefault();
  const fields = new FormData(event.target);
  for (const key of ["eventFrom", "eventTo", "eventType"]) state[key] = String(fields.get(key));
  render("#event-form button[type=submit]");
});

function updateSuggestions(show = true) {
  const dropdown = document.querySelector("#search-suggestions");
  const input = document.querySelector("#search");
  const text = state.query.trim().toLocaleLowerCase();
  dropdown.hidden = !show || !text;
  input.setAttribute("aria-expanded", String(!dropdown.hidden));
  if (dropdown.hidden) return [];
  const rank = (r) => r.id.toLocaleLowerCase() === text ? 0 : r.name.toLocaleLowerCase() === text ? 1 :
    r.aliases.some((a) => a.toLocaleLowerCase() === text) ? 2 : r.name.includes(text) ? 3 : 4;
  const matches = [...subset.filtered].sort((a, b) => rank(a) - rank(b)).slice(0, 7);
  dropdown.innerHTML = matches.length ? matches.map((r) =>
    `<button type="button" role="option" aria-selected="false" data-act="detail" data-value="${r.id}"><strong>${escape(r.name)}</strong>
    <span>${escape(shortCategory(r.category))} · ${r.id}${!r.point ? " · " + r.status : ""}</span></button>`).join("") : empty("没有符合当前条件的文物。");
  return matches;
}

document.addEventListener("input", (event) => {
  if (event.target.id !== "search") return;
  state.query = event.target.value;
  state.page = 0;
  reference = null;
  render();
  updateSuggestions();
});

document.addEventListener("focusin", (event) => {
  if (event.target.id === "search") updateSuggestions();
  else if (state && !event.target.closest(".search-wrap")) updateSuggestions(false);
});

document.addEventListener("keydown", (event) => {
  if (event.target.id === "search") {
    if (event.key === "Enter") {
      event.preventDefault();
      const [match] = updateSuggestions();
      if (match) openRecord(match.id);
      else navigate("catalogue");
    } else if (event.key === "Escape") updateSuggestions(false);
    else if (event.key === "ArrowDown") {
      event.preventDefault();
      updateSuggestions();
      document.querySelector("#search-suggestions button")?.focus();
    }
  } else if (event.target.closest(".suggestions") && ["ArrowDown", "ArrowUp", "Escape"].includes(event.key)) {
    event.preventDefault();
    const next = event.key === "ArrowDown" ? event.target.nextElementSibling : event.target.previousElementSibling;
    if (event.key !== "Escape" && next) next.focus();
    else document.querySelector("#search").focus();
    if (event.key === "Escape") updateSuggestions(false);
  } else if (event.target instanceof SVGElement && event.target.matches("[data-act]") && ["Enter", " "].includes(event.key)) {
    event.preventDefault();
    acts[event.target.dataset.act]?.(event.target.dataset.value, event.target);
  }
});

start();
