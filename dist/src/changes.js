import { attr, btn, escape, empty } from "./ui.js";
import { chartGroups } from "./research-model.js";

export function cityChanges(left, right, mode) {
  const groups = [left, right].map(rows => new Map(chartGroups(rows, "city")));
  const cities = new Set(groups.flatMap(g => [...g.keys()]));
  const share = mode === "share";
  const result = [...cities].map(city => {
    const [a, b] = groups.map(g => g.get(city) || []);
    const value = (n, total) => !share ? n : total ? 100 * n / total : null;
    const x = value(a.length, left.length), y = value(b.length, right.length);
    const diff = x === null || y === null ? null : y - x;
    return { city, a, b, x, y, diff };
  });
  return result.sort((p,q) => Math.abs(q.diff) - Math.abs(p.diff) ||
    q.b.length + q.a.length - p.b.length - p.a.length || p.city.localeCompare(q.city, "zh-CN"));
}

const fmt = (n, share) => n == null ? "—" : share ? n.toFixed(1) + "%" : String(n);
const signed = (d, share) => d == null ? "—" : (d > 0 ? "+" : d < 0 ? "−" : "") +
  (share ? Math.abs(d).toFixed(1) : Math.abs(d));
const changeUnit = share => share ? " 个百分点" : " 项";

export function differenceNote(changes, share) {
  const first = changes[0];
  if (first?.diff == null) return "有组别未入图，暂时无法比较。请调整两组筛选条件。";
  if (!first.diff) return "两组在各城市的" + (share ? "占比" : "入图项数") + "相同。";
  const {city,x,y,diff} = first;
  const tied = changes.filter(r => Math.abs(Math.abs(r.diff) - Math.abs(diff)) < 1e-9).length;
  const title = city + (tied > 1 ? "等 " + tied + " 市并列" : "") + "差异最大";
  const explanation = share && (first.b.length - first.a.length) * diff < 0
    ? `<small>${escape(city)}项数从 ${first.a.length} 变为 ${first.b.length}，占比却${diff < 0 ? "下降" : "上升"}。两组入图总数不同。</small>` : "";
  return btn(title, "pair-city", city, "text-action") +
    `<span>${escape(city)}　A 组 ${fmt(x,share)} → B 组 ${fmt(y,share)}（${signed(diff,share)}${changeUnit(share)}）</span>` + explanation;
}

export function changeChart(changes, share, chosen, leftN, rightN) {
  if (!changes.length) return empty("没有入图记录，请调整筛选条件。");
  const max = Math.max(1e-9, ...changes.map(d => Math.abs(d.diff)));
  const cell = (city, side, rows, n) => {
    if (!rows.length) return `<span>${fmt(n,share)}</span>`;
    const title = attr(`${city} · ${side} 组 · ${rows.length} 项 · 查看记录`);
    return `<button type="button" class="delta-count" aria-label="${title}" title="${title}" data-act="inspect"
      data-value="${rows.map(r=>attr(r.id)).join(",")}">${fmt(n,share)}</button>`;
  };
  return `<div class="chart-column"><div class="change-grid">
    <div class="change-row change-header"><span>城市</span><span>A 组</span><span>B 组</span>
      <span class="delta-axis"><span>A 较高</span><b>0</b><span>B 较高</span></span><span>B − A</span></div>
    ${changes.map(({city,a,b,x,y,diff})=>{
      const width = 50 * Math.abs(diff) / max;
      const dir = diff > 0 ? "more" : diff < 0 ? "less" : "";
      return `<div class="change-row ${dir}${city === chosen ? " selected" : ""}">
        <button type="button" class="delta-city" aria-pressed="${city === chosen}" data-act="pair-city" data-value="${attr(city)}">${escape(city.replace(/市$/,""))}</button>
        ${cell(city,"A",a,x)}${cell(city,"B",b,y)}
        <span class="delta-axis" aria-hidden="true"><i style="width:${width}%"></i></span>
        <strong>${signed(diff,share)}</strong></div>`;
    }).join("")}</div>
    <p class="panel-note">${share ?
      `分母分别为 A 组 ${leftN} 项、B 组 ${rightN} 项。差值单位为百分点，按未舍入的比例计算。空组用“—”表示。` :
      "条长表示项数差，左侧为 A 组较多，右侧为 B 组较多。两组可包含同一件石刻。"}</p></div>`;
}
