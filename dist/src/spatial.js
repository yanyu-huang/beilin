import { counts, pct, shortCategory } from "./model.js";
import { attr, btn, escape, head, empty } from "./ui.js";
import { makeMap, mapLegend } from "./map.js";
import { chartGroups, cohort, colour, colours, dimensionNames } from "./research-model.js";

export const mapModes = { scale: "来源规模", category: "类别构成", scope: "口径构成", era: "历史时期" };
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
    ${mode === "era" ? selectControl("刻立或归属时期", "mapEra", meta.periods, state.mapEra, "", "所有时期") : ""}
    ${btn("同期小多图 ↗", "tab", "periods", "quiet")}</div>`;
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

const pack = ([label, rows]) => [label, rows.length];
const country = (rows) => chartGroups(rows, "city");
const ids = (rows) => rows.map((r) => r.id).join(",");
const groupBtn = (label, rows) => btn(label, "inspect", ids(rows), "text-action");

function compareTable(left, right) {
  const groups = Array.from(new Map([...country(left), ...country(right)]).keys());
  const a = new Map(country(left)), b = new Map(country(right));
  const sorted = groups.sort((x, y) => (b.get(y)?.length || 0) + (a.get(y)?.length || 0)
    - (b.get(x)?.length || 0) - (a.get(x)?.length || 0));
  if (!sorted.length) return empty("两个群组均无符合口径的坐标。");
  return `<div class="table-wrap"><table class="delta"><thead><tr><th>定位城市</th><th>A 组</th><th>B 组</th>
    <th>差值 B − A</th></tr></thead><tbody>${sorted.map((city) => {
      const l = a.get(city) || [], r = b.get(city) || [], change = r.length - l.length;
      return `<tr data-city="${attr(city)}"><td>${btn(city, "pair-city", city, "text-action")}</td>
        <td>${l.length ? groupBtn(l.length, l) : "0"}</td><td>${r.length ? groupBtn(r.length, r) : "0"}</td>
        <td class="${change > 0 ? "delta-up" : ""}">${change > 0 ? "+" : ""}${change}</td></tr>`;
    }).join("")}</tbody></table></div>`;
}

function bands(a, b, key, field, option) {
  const source = [a, b].map((group) => chartGroups(group, field));
  const entries = [...new Set(source.flatMap((dim) => dim.map(([name]) => name)))];
  const max = Math.max(1, a.length, b.length);
  return `<section class="panel">${head(key, `有效样本 A ${a.length} · B ${b.length} · ${option === "share" ? "各组占比" : "同一数量尺度"}`)}
    ${source.map((groups, i) => `<div class="band-row"><b>${i ? "B" : "A"}</b><div class="band-track">
      ${groups.map(([value, rows]) => `<button type="button" data-act="inspect" data-value="${ids(rows)}"
        aria-label="${attr(value)}，${rows.length} 项" title="${attr(value)} · ${rows.length} 项 · ${pct(rows.length, i ? b.length : a.length)}"
        style="width:${100 * rows.length / (option === "share" ? (i ? b.length : a.length) : max)}%;background:${colour(field, value, entries.indexOf(value))}"></button>`).join("")}</div></div>`).join("")}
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
  return `<section class="panel compact-chart">${head(label, `有效样本 A ${sets[0].length} · B ${sets[1].length} · ${unit}`)}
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
  const luoyang = [a, b].map((group) => group.spatial.filter((r) => r.city === "洛阳市").length);
  compareSelect = onPoint;
  container.innerHTML = `<section class="panel comparison">
    ${head("同一地理范围下比较两个群组", "继承全局文物属性。各组独立设置地图口径，任一地图平移或缩放都会同步另一幅。")}
    <div class="section-tools">${choices(pairModes, "pair-preset", state.pairPreset)}
      ${choices({ count: "数量", share: "组内比例" }, "pair-display", mode)}</div>
    ${state.pairPreset === "scope" ? `<div class="pair-insight">${btn(`洛阳市 · ${luoyang[0]} → ${luoyang[1]} 项`, "pair-city", "洛阳市", "text-action")}
      <span>B 组纳入三类代用口径。点击洛阳可同步聚焦并查阅文物。</span></div>` : ""}
    <div class="paired-maps">${[a, b].map((data, i) => `<section class="pair-pane">
      <div class="pair-title"><strong class="group-letter series-${i}">${i ? "B" : "A"}</strong><div>
        <b>${data.spatial.length} 项入图 / ${data.attributes.length} 项群组</b>
        <small>入图覆盖 ${pct(data.spatial.length, data.attributes.length)} · 同坐标气泡面积按地图项数</small></div></div>
      ${pairSelection(options, meta, state.pair[i], i)}
      <div class="pair-map" data-compare-map="${i}"></div>
      ${data.spatial.length ? "" : "<p class='panel-note'>此群组无符合所选口径的坐标。</p>"}</section>`).join("")}</div>
    ${mapLegend()}
    ${chosen ? `<div class="compare-focus"><strong>所选地点 · ${escape(selected.flat()[0]?.place || chosen)}</strong>
      ${selected.map((matches, i) => matches.length ? groupBtn(`${i ? "B" : "A"} 组 ${matches.length} 项 →`, matches)
      : `<span>${i ? "B" : "A"} 组 0 项</span>`).join(" ")}
      ${btn("清除地点", "pair-city", "", "quiet")}</div>` : ""}
  </section>
  <section class="panel">${head("城市数量差值", "B − A 为两个查询结果的项数差。点击城市同步定位，点击数量查阅样本。")}
    ${compareTable(a.spatial, b.spatial)}</section>
  <div class="dashboard-grid">
    ${bands(a.attributes, b.attributes, "文物类别构成", "category", mode)}
    ${bands(a.attributes, b.attributes, "年代构成", "period", mode)}
    ${bands(a.spatial, b.spatial, "入图原址口径", "scope", mode)}
    ${distribution(a.spatial, b.spatial, "距碑林距离", (r) => r.km, "km", mode)}
    ${distribution(a.attributes, b.attributes, "形制高宽比", (r) => r.ratio, "高 / 宽", mode)}
    ${distribution(a.attributes, b.attributes, "碑面近似面积", (r) => r.area, "m²", mode)}
    ${distribution(a.attributes, b.attributes, "刻立至入藏年数", (r) => r.creationLag?.[1], "年 · 区间跨度上界", mode)}
    ${distribution(a.attributes, b.attributes, "出土至入藏年数", (r) => r.discoveryLag?.[1], "年", mode)}
    ${distribution(a.attributes, b.attributes, "资料完备程度", (r) => r.coreCount, "项非空核心字段", mode)}
  </div>`;
  [a, b].forEach((data, i) => {
    comparisonMaps[i].mount(container.querySelector(`[data-compare-map="${i}"]`), base, data.spatial, chosen, null, { factor: 5.4 });
  });
}

export function focusPair(coordinate) {
  if (!coordinate) return;
  const first = comparisonMaps[0];
  first.focus(coordinate, 105);
  comparisonMaps[1].focus(coordinate, 105);
}

const epochs = [
  ["汉与魏晋", ["汉", "魏晋十六国"]], ["南北朝", ["南北朝"]], ["隋", ["隋"]], ["唐", ["唐"]],
  ["宋", ["宋"]], ["明及明清之际", ["明及明清之际"]], ["清", ["清"]],
];

export function multiples(container, rows, base, state) {
  const samples = epochs.map(([name, periods]) => {
    const attributes = rows.filter((r) => r.periods.some((p) => periods.includes(p)));
    return { name, attributes, located: attributes.filter((r) => r.point && state.scope.includes(r.scope)) };
  });
  container.innerHTML = `<section class="panel">
    ${head("同一地图范围下的七个时期", "地图口径沿用侧栏。复合标签可出现在多个时期，同一幅图内按研究 ID 去重。")}
    <div class="section-tools">${choices({ count: "数量", share: "占该期入图比例" }, "small-scale", state.smallScale)}</div>
    <div class="small-grid">${samples.map(({ name, attributes, located }, i) => `<article class="small-panel">
      <h3>${name}</h3><p>入图 ${located.length}/${attributes.length} · 覆盖 ${pct(located.length, attributes.length)}</p>
      <div data-mini="${i}"></div>
      <div class="small-foot">${located.length ? chartGroups(located, "city").slice(0, 2).map(([city, set]) =>
      groupBtn(`${city} ${set.length}`, set)).join(" · ") : "该时期无入图记录"}</div></article>`).join("")}</div>
    <p class="panel-note">面积在小多图之间共用尺度。比例模式以各时期的入图项数为分母。时期指刻立或归属时期，空间位置采用 v9 所选的来源。</p>
    ${mapLegend()}</section>`;
  samples.forEach(({ located }, i) => makeMap((key) => container.dispatchEvent(new CustomEvent("research-inspect", {
    bubbles: true, detail: located.filter((r) => r.coord === key),
  }))).mount(container.querySelector(`[data-mini="${i}"]`), base, located, "", null,
    { compact: true, static: true, factor: state.smallScale === "count" ? 5.7 : 4.3,
      denominator: state.smallScale === "share" ? located.length : 0 }));
}
