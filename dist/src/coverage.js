import { attr, btn, escape } from "./ui.js";
import { pct } from "./model.js";

const split = (label, rows, color) => [label, rows, color];
const bar = groups => `<div class="origin-scale" aria-hidden="true">${groups.map(([,rows,color]) =>
  rows.length ? `<i style="flex:${rows.length};background:${color}"></i>` : "").join("")}</div>`;
const legend = groups => `<div class="origin-key">${groups.map(([name,rows,color]) =>
  `<button type="button" data-act="inspect" data-value="${attr(rows.map(r=>r.id).join(","))}" ${rows.length ? "" : "disabled"}>
    <i style="background:${color}"></i>${escape(name)} <b>${rows.length}</b></button>`).join("")}</div>`;

export function coverage(filtered, mapped, total = filtered.length) {
  if (!filtered.length) return `<div class="origin-empty">没有匹配的记录。${btn("重置筛选", "reset", "", "quiet")}</div>`;
  const ids = new Set(mapped.map(r=>r.id));
  const located = filtered.filter(r=>r.point);
  const groups = [
    split("当前入图",mapped,"var(--accent)"),
    split("已定位，未选用",located.filter(r=>!ids.has(r.id)),"var(--teal)"),
    split("未定位",filtered.filter(r=>!r.point),"#d4ccbc")
  ];
  return `<section class="origin-read" aria-label="地图样本覆盖">
    <div class="origin-line">
      <h2>${filtered.length===total ? "研究样本" : "筛选结果"} ${filtered.length} 项</h2>
      <span>已定位 ${located.length} 项 · ${pct(located.length,filtered.length)}</span>
    </div>
    ${bar(groups)}${legend(groups)}
  </section>`;
}
