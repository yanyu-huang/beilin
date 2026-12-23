import { pct, shortCategory } from "./model.js";
import { attr, btn, escape, head, empty } from "./ui.js";
import { makeMap, mapLegend } from "./map.js";
import { chartGroups, colour, colours } from "./research-model.js";

export const mapModes = { scale: "项数", category: "石刻类别", scope: "地点依据" };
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

const ids = (rows) => rows.map((r) => r.id).join(",");
const groupBtn = (label, rows) => btn(label, "inspect", ids(rows), "text-action");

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
