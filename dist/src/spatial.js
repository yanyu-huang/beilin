import { addedEvidence } from "./coverage.js";
import { cityChanges, changeChart, differenceNote } from "./changes.js";
import { counts, pct, shortCategory } from "./model.js";
import { attr, btn, escape, head, empty } from "./ui.js";
import { makeMap, mapLegend } from "./map.js";
import { chartGroups, cohort, colour, colours, dimensionNames } from "./research-model.js";

export const mapModes = { scale: "项数", category: "石刻类别", scope: "地点依据" };
export const pairModes = { scope: "严格原立地 / 全部口径", era: "南北朝、隋 / 唐、清", category: "碑刻 / 墓志", case: "洛阳墓志 / 西安碑刻" };

export function choices(items, action, current) {
  return `<div class="viz-choices">${Object.entries(items).map(([key, label]) =>
    `<button type="button" data-act="${action}" data-value="${attr(key)}" aria-pressed="${key === current}">${escape(label)}</button>`).join("")}</div>`;
}

export function legend(entries, field) {
  return `<div class="viz-legend">${entries.map(([item, label], i) =>
    `<span><i style="background:${colour(field, item, i)}"></i>${escape(label)}</span>`).join("")}</div>`;
}

export function selectControl(label, field, choices, chosen, scope, all = "不限") {
  const items = choices.map((c) => Array.isArray(c) ? c : [c, c]);
  return `<label class="viz-select"><span>${escape(label)}</span><select data-viz="${field}" data-side="${scope}">
    ${all ? `<option value="">${all}</option>` : ""}${items.map(([value, text]) =>
    `<option value="${attr(value)}" ${value === chosen ? "selected" : ""}>${escape(text)}</option>`).join("")}</select></label>`;
}

export function mapToolbar(state, meta) {
  const mode = state.mapMode;
  return `<div class="map-toolbar">${choices(mapModes, "map-mode", mode)}
</div>`;
}

export function mapModeLegend(rows, mode) {
  const extras = colours[mode] ? legend(Object.entries(colours[mode]).filter(([key]) =>
    rows.some((r) => r[mode] === key)).map(([key]) => [key, shortCategory(key)]), mode)
    + '<p class="panel-note mode-hint">外圈扇区为组内构成。浅心为城市级，深心为场所级。</p>' : "";
  return mapLegend() + extras;
}

const pairSelection = (options, meta, side, i) => {
  const optionsList = [
    ["城市", "city", options.city], ["类别", "category", options.category], ["捐赠者", "donor", options.donor],
  ];
  const extra = side.scopes.length === meta.scopes.length ? "all" : side.scopes.length ? "strict" : "none";
  return `<div class="pair-controls">
    ${optionsList.map(([label, key, values]) => selectControl(label, key, values, side[key], i)).join("")}
    ${selectControl("地图口径", "pairScope", [["all", "全部有效口径"], ["strict", "严格原立地"], ["none", "全部关闭"]], extra, i, "")}
    <details class="period-control"><summary>历史时期 · ${escape(side.periods.join("、") || "不限")}</summary>
      <div>${meta.periods.map((p) => `<label><input type="checkbox" data-viz="pairPeriod" data-side="${i}" value="${attr(p)}"
        ${side.periods.includes(p) ? "checked" : ""}>${escape(p)}</label>`).join("")}</div></details>
  </div>`;
};

const ids = (rows) => rows.map((r) => r.id).join(",");
const groupBtn = (label, rows) => btn(label, "inspect", ids(rows), "text-action");

function bands(a, b, key, field, option) {
  const source = [a, b].map((group) => chartGroups(group, field));
  const entries = [...new Set(source.flatMap((dim) => dim.map(([name]) => name)))];
  for (const groups of source) groups.sort((a,b) => entries.indexOf(a[0]) - entries.indexOf(b[0]));
  const max = Math.max(1, a.length, b.length);
  return `<section class="panel">${head(key, `有效样本 A ${a.length} · B ${b.length} · ${option === "share" ? "各组占比" : "同一数量尺度"}`)}
    ${source.map((groups, i) => `<div class="band-row"><b>${i ? "B" : "A"}</b><div class="band-track">
      ${groups.map(([value, rows]) => `<button type="button" data-act="inspect" data-value="${ids(rows)}"
        aria-label="${attr(value)}，${rows.length} 项" title="${attr(value)} · ${rows.length} 项 · ${pct(rows.length, i ? b.length : a.length)}"
        style="width:${100 * rows.length / (option === "share" ? (i ? b.length : a.length) : max)}%;background:${colour(field, value, entries.indexOf(value))}"></button>`).join("")}</div></div>`).join("")}
    ${!entries.length ? empty("没有可比较的记录。") : ""}
    ${legend(entries.map((entry) => [entry, shortCategory(entry)]), field)}</section>`;
}

export function distribution(a, b, label, accessor, unit, option) {
  const sets = [a, b].map((rows) => rows.flatMap((r) => {
    const value = accessor(r);
    return value == null ? [] : [{ r, value }];
  }));
  const all = sets.flat().map((point) => point.value);
  if (!all.length) return `<section class="panel">${head(label, "有效样本 A 0 · B 0")}${empty("没有可比较的数值。")}</section>`;
  const requested = [Math.min(0, ...all), Math.max(1, ...all)];
  const magnitude = 10 ** Math.floor(Math.log10((requested[1] - requested[0]) / 6));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * magnitude).find((n) => n >= (requested[1] - requested[0]) / 7);
  const lo = Math.floor(requested[0] / step) * step;
  const hi = Math.ceil(requested[1] / step) * step;
  const n = Math.round((hi - lo) / step);
  const bins = sets.map((set) => Array.from({ length: n }, (_, i) => set.filter(({ value }) => value >= lo + step * i
    && (i === n - 1 ? value <= hi : value < lo + step * (i + 1))).map(({ r }) => r)));
  const metric = (rows, i) => option === "share" ? (rows.length * 100 / (sets[i].length || 1)) : rows.length;
  const max = Math.max(1, ...bins.flatMap((row, i) => row.map((group) => metric(group, i))));
  const x = (i) => 46 + i * 360 / n;
  const h = 128, y = 159;
  return `<section class="panel compact-chart">${head(label, `有效样本 A ${sets[0].length} · B ${sets[1].length} · ${unit} · ${option === "share" ? "组内比例" : "数量"}`)}
    <svg class="research-chart" viewBox="0 0 430 207" role="group" aria-label="${attr(label)}直方图">
      ${[0, .5, 1].map((tick) => `<path d="M46 ${y - tick * h}H406" class="chart-grid"/><text x="40" y="${y - tick * h + 4}" text-anchor="end">
        ${(max * tick).toFixed(max * tick % 1 ? 1 : 0)}${option === "share" ? "%" : ""}</text>`).join("")}
      ${bins.map((row, set) => row.map((members, i) => {
        if (!members.length) return "";
        const bh = metric(members, set) / max * h;
        const w = 360 / n * .39;
        const phrase = `${set ? "B" : "A"} · ${lo + step * i}–${lo + step * (i + 1)} ${unit} · ${members.length} 项`;
        return `<rect role="button" tabindex="0" class="series-${set}" data-act="inspect" data-value="${ids(members)}"
          aria-label="${attr(phrase)}" x="${x(i) + 3 + w * set}" y="${y - bh}" width="${w}" height="${bh}"><title>${escape(phrase)}</title></rect>`;
      }).join("")).join("")}
      ${Array.from({ length: n + 1 }, (_, i) => `<text x="${x(i)}" y="180" text-anchor="middle">${Number((lo + i * step).toFixed(2))}</text>`).join("")}
      <text x="405" y="198" text-anchor="end">${escape(unit)}</text>
    </svg></section>`;
}

const comparisonMaps = [
  makeMap((key) => compareSelect(key), (camera) => comparisonMaps[1].setCamera(camera)),
  makeMap((key) => compareSelect(key), (camera) => comparisonMaps[0].setCamera(camera)),
];
let compareSelect;
export const pairMapFor = (el) => comparisonMaps[Number(el.closest("[data-compare-map]")?.dataset.compareMap || 0)];

export function comparison(container, rows, base, meta, state, options, onPoint) {
  const [a, b] = state.pair.map((o) => cohort(rows, o));
  const chosen = state.pairPlace;
  const selected = [a, b].map(({ spatial }) => spatial.filter((r) => r.coord === chosen || r.city === chosen));
  const mode = state.pairDisplay;
  const [first, second] = [a, b].map(c => state.pairSample === "all" ? c.attributes : c.spatial);
  const share = mode === "share";
  const changes = cityChanges(a.spatial, b.spatial, mode);
  const city = changes.find(row => row.city === chosen);
  const selectedTitle = city?.city || selected.flat()[0]?.place;
  compareSelect = onPoint;
  const evidence = state.pairPreset === "scope" ? addedEvidence(changes,chosen,meta.scopes) : "";
  const describe = (side) => [side.city,side.category,side.donor,side.periods.join("、"),
    side.scopes.length===meta.scopes.length ? "含代用地点" : side.scopes.length ? "仅原立地" : "未选口径"].filter(Boolean).join(" · ");
  const open = key=>state.extraOpen?.[key] ? "open" : "";
  container.innerHTML = `<section class="panel comparison" id="pair-maps">
    <div class="section-tools pair-primary">${choices(pairModes, "pair-preset", state.pairPreset)}
      ${choices({ count: "数量", share: "组内比例" }, "pair-display", mode)}</div>
    <details class="pair-config" data-keep="config" ${open("config")}><summary>自定义 A、B 组</summary>
      <div class="paired-maps">${state.pair.map((side,i)=>`<div><h3>${i?"B":"A"} 组条件</h3>${pairSelection(options,meta,side,i)}</div>`).join("")}</div>
    </details>
    <div class="pair-insight" aria-live="polite">${differenceNote(changes, share)}
      ${btn("查看城市差值 ↓", "see-changes", "", "quiet")}</div>
    <div class="paired-maps">${[a, b].map((data, i) => `<section class="pair-pane">
      <div class="pair-title"><strong class="group-letter series-${i}">${i ? "B" : "A"}</strong><div>
        <b>${escape(describe(state.pair[i]))}</b>
        <small>入图 ${data.spatial.length} / ${data.attributes.length} 项 · ${pct(data.spatial.length, data.attributes.length)}</small></div></div>
      <div class="pair-map" data-compare-map="${i}"></div>
      ${data.spatial.length ? "" : "<p class='panel-note'>此群组无符合所选口径的坐标。</p>"}</section>`).join("")}</div>
    ${mapLegend(share)}
    ${selectedTitle ? `<div class="compare-focus"><strong>${city ? "全市汇总" : "所选代表点"} · ${escape(selectedTitle)}</strong>
      ${selected.map((matches, i) => matches.length ? groupBtn(`${i ? "B" : "A"} 组 ${matches.length} 项 →`, matches)
      : `<span>${i ? "B" : "A"} 组 0 项</span>`).join(" ")}
      ${btn("清除地点", "pair-city", "", "quiet")}</div>` : ""}
  </section>
  <section id="city-changes" class="panel" tabindex="-1">
    ${head(share ? "各城市占比之差（百分点）" : "各城市入图项数之差", "按差值绝对值排列。点击城市查看两图中的位置。")}
    <div class="change-layout">${changeChart(changes, share, chosen, a.spatial.length, b.spatial.length)}${evidence}</div>
  </section>
  <details class="more-views" data-keep="profiles" ${open("profiles")}><summary>深入比较 · 类别、年代、距离与形制</summary>
  <div class="sample-switch">
    <div><h2>两组石刻有什么不同？</h2><p>${state.pairSample === "all" ? "包含未定位和未纳入地图口径的石刻。原址口径和距离仍仅统计入图项。" : "沿用上方两幅地图的入图记录。"}每张图单独排除缺失值，按有效样本计算。</p></div>
    ${choices({ spatial: "仅入图记录", all: "全部组内记录" }, "pair-sample", state.pairSample)}
  </div>
  <div class="dashboard-grid">
    ${bands(first, second, "文物类别构成", "category", mode)}
    ${bands(first, second, "年代构成", "period", mode)}
    ${bands(a.spatial, b.spatial, "入图原址口径", "scope", mode)}
    ${distribution(a.spatial, b.spatial, "距碑林距离", (r) => r.km, "km", mode)}
    ${distribution(first, second, "形制高宽比", (r) => r.ratio, "高 / 宽", mode)}
    ${distribution(first, second, "碑面近似面积", (r) => r.area, "m²", mode)}
    ${distribution(first, second, "刻立至入藏年数", (r) => r.creationLag?.[1], "年 · 区间跨度上界", mode)}
    ${distribution(first, second, "出土至入藏年数", (r) => r.discoveryLag?.[1], "年", mode)}
    ${distribution(first, second, "资料完备程度", (r) => r.coreCount, "项非空核心字段", mode)}
  </div></details>`;
  [a, b].forEach((data, i) => {
    comparisonMaps[i].mount(container.querySelector(`[data-compare-map="${i}"]`), base, data.spatial, chosen, null, { factor: 5.4, denominator: share ? data.spatial.length : 0 });
  });
}

export function focusPair(coordinate) {
  if (!coordinate) { comparisonMaps[0].scene("sources"); return; }
  const first = comparisonMaps[0];
  first.focus(coordinate, 105);
  comparisonMaps[1].focus(coordinate, 105);
}

export function multiples(container, rows, base, state, meta) {
  const groups = new Map(chartGroups(rows,"period"));
  const periods = meta ? [...meta.periods, "跨时期复合"] : [...groups.keys()];
  const samples = periods.filter(name=>groups.has(name)).map(name=>{
    const attributes=groups.get(name);
    return { name, attributes, located: attributes.filter(r=>r.point && state.scope.includes(r.scope)) };
  });
  if (!samples.length) { container.innerHTML=empty("当前条件没有记录。");return; }
  container.innerHTML = `<section class="panel">
    ${head("各时期的原址分布", "同一视野、同一面积尺度。多标签记录归入跨时期复合，每项只计一次。")}
    <div class="section-tools">${choices({ count: "数量", share: "占该期入图比例" }, "small-scale", state.smallScale)}</div>
    <div class="small-grid">${samples.map(({ name, attributes, located }, i) => `<article class="small-panel">
      <h3>${name}</h3><p>入图 ${located.length}/${attributes.length} · 覆盖 ${pct(located.length, attributes.length)}</p>
      <div data-mini="${i}"></div>
      <div class="small-foot">${located.length ? chartGroups(located, "city").slice(0, 2).map(([city, set]) =>
      groupBtn(`${city} ${set.length}`, set)).join(" · ") : "该时期无入图记录"}</div></article>`).join("")}</div>
    <p class="panel-note">比例模式以各时期入图项数为分母。小样本即使只有一项，也可能占到 100%。</p>
    ${mapLegend(state.smallScale === "share")}</section>`;
  samples.forEach(({ located }, i) => makeMap((key) => container.dispatchEvent(new CustomEvent("research-inspect", {
    bubbles: true, detail: located.filter((r) => r.coord === key),
  }))).mount(container.querySelector(`[data-mini="${i}"]`), base, located, "", null,
    { compact: true, static: true, factor: state.smallScale === "count" ? 5.7 : 4.3,
      denominator: state.smallScale === "share" ? located.length : 0 }));
}
