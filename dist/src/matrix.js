import { attr, empty, escape, head } from "./ui.js";
import { chartGroups, colour } from "./research-model.js";
import { choices, selectControl } from "./spatial.js";
import { pct, shortCategory } from "./model.js";

export function matrix(rows, meta, state) {
  const kind = state.heatKind;
  const column = kind === "scope" ? "scope" : "city";
  const row = kind === "period" ? "period" : "category";
  const cols = column === "scope" ? meta.scopes : chartGroups(rows, column).map(([value]) => value);
  const groups = chartGroups(rows, row);
  if (row === "period") {
    const present = new Set(groups.map(([name])=>name));
    for(const name of meta.periods) if(!present.has(name)) groups.push([name,[]]);
  }
  const order = [...meta.periods, "跨时期复合"];
  if (state.heatSort === "period") {
    groups.sort(([a], [b]) => row === "period" ? order.indexOf(a) - order.indexOf(b) : a.localeCompare(b, "zh-CN"));
    if (column === "city") cols.sort((a, b) => a.localeCompare(b, "zh-CN"));
  }
  const format = state.heatValue;
  const cells = groups.map(([name, samples]) => [name, samples, cols.map((value) => samples.filter((r) => r[column] === value))]);
  const colTotals = cols.map((key) => rows.filter((r) => r[column] === key).length);
  const maximum = format === "count" ? Math.max(1, ...cells.flatMap(([, , sets]) => sets.map((list) => list.length))) : 1;
  const axes = { period: "时期 × 城市", category: "类别 × 城市", scope: "类别 × 原址口径" };
  const modes = { count: "数量", row: "行内占比", col: "列内占比" };
  const explanation = { count: "颜色越深，项数越多", row: "按行总数归一，回答该类别／时期在各列如何分布",
    col: "按列总数归一，回答该城市／口径包含哪些类别／时期" };
  return `<section class="panel research-matrix">${head("来源分布", `当前入图 ${rows.length} 项 · ${explanation[format]}`)}
    <div class="section-tools">${choices(axes, "heat-kind", kind)}${choices(modes, "heat-value", format)}
    ${selectControl("排序", "heatSort", [["count", "按样本数"], ["period", "历史或名称顺序"]], state.heatSort, "", "")}</div>
    ${rows.length ? `<div class="table-wrap matrix"><table><thead><tr><th>类别／时期</th>
      ${cols.map((k, j) => `<th>${escape(k.replace(/市$/, ""))}<small>n=${colTotals[j]}</small></th>`).join("")}
      </tr></thead><tbody>${cells.map(([label, samples, sets]) => `<tr><th>${escape(shortCategory(label))}<small>n=${samples.length}</small></th>
        ${sets.map((members, j) => {
          const n = members.length;
          const denominator = format === "col" ? colTotals[j] : samples.length;
          const value = format === "count" ? n : n / (denominator || 1);
          const tooltip = `${label} · ${cols[j]} · ${n} 项 · 行 ${pct(n, samples.length)} · 列 ${pct(n, colTotals[j])}`;
          const display = format === "count" ? n : pct(n, denominator);
          return n ? `<td><button class="heat-cell" style="--strength:${.12 + value / maximum * .76};--cell-ink:${value / maximum > .62 ? "#fffaf2" : "#342326"}"
              data-act="inspect" data-value="${members.map((r) => r.id).join(",")}" title="${attr(tooltip)}">${display}</button></td>`
              : `<td class="zero-cell" title="${attr(tooltip)}">${format === "count" ? "0" : denominator ? "0%" : "—"}</td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div>
      <div class="heat-key"><span>0</span><i></i><span>${format === "count" ? maximum + " 项" : "100%"}</span><span>复合时期单列。空行表示本次没有入图记录。点色格查证。</span></div>`
      : empty("当前筛选没有可入图样本。")}</section>`;
}

export function silhouettes(rows) {
  const candidates = rows.filter((r) => r.area !== null).sort((a, b) => b.height - a.height);
  const selected = ["碑刻／其他文字石刻", "墓志／圹志", "刻帖／书法刻石", "图刻"].flatMap((key) => {
    const sizes = candidates.filter((r) => r.category === key);
    return sizes.length ? [sizes[Math.floor(sizes.length / 2)]] : [];
  });
  if (!selected.length) return "";
  const scale = 164 / Math.max(...selected.map((r) => r.height));
  return `<section class="panel">${head("同尺度形制外廓", "以各类高度排序居中的一件做对照。轮廓使用已知高宽绘制外接矩形。")}
    <svg class="research-chart shape-outline" viewBox="0 0 680 235" role="group" aria-label="已测量文物的同尺度形制对照">
      <path d="M20 190H662" class="chart-grid"/>
      ${selected.map((r, i) => {
        const x = 92 + i * 158, w = r.width * scale, h = r.height * scale;
        return `<g tabindex="0" role="button" data-act="detail" data-value="${r.id}" aria-label="${attr(r.name)}">
          <title>${escape(r.name)} · ${r.height} × ${r.width} cm</title>
          <rect x="${x - w / 2}" y="${190 - h}" width="${w}" height="${h}" fill="${colour("category", r.category)}" fill-opacity=".28"
            stroke="${colour("category", r.category)}" stroke-width="1.5"/>
          <text x="${x}" y="208" text-anchor="middle">${escape(shortCategory(r.category))}</text>
          <text x="${x}" y="225" text-anchor="middle">${r.height} × ${r.width} cm</text></g>`;
      }).join("")}</svg></section>`;
}
