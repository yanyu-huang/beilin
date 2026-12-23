import { attr, btn, empty, escape } from "./ui.js";
import { pct, shortCategory } from "./model.js";
import { chartGroups } from "./research-model.js";
import { choices } from "./spatial.js";

const dimensions = { category: "石刻类别", period: "历史时期", scope: "地点依据" };
const shortCity = city => city.replace(/市$/, "");

// Use the same filtered, located pool for both cities. Every record belongs
// to one row, including composite periods and unknown dates.
export function regionRows(groups, field, meta) {
  const lookup = groups.map(group => new Map(chartGroups(group, field)));
  const labels = new Set(lookup.flatMap(items => [...items.keys()]));
  const order = field === "period" ? [...meta.periods, "跨时期复合"] : meta.scopes;
  const rows = [...labels].map(label => {
    const parts = lookup.map(items => items.get(label) || []);
    return { label, parts, total: parts[0].length + parts[1].length };
  });
  return rows.sort((a, b) => field === "category"
    ? b.total - a.total || a.label.localeCompare(b.label, "zh-CN")
    : order.indexOf(a.label) - order.indexOf(b.label));
}

function headline(rows, cities, sizes, share) {
  const missing = cities.filter((_, i) => !sizes[i]);
  if (missing.length) return missing.join("、") + "没有符合条件的入图记录，请调整筛选或更换城市。";
  if (Math.min(...sizes) < 5) return "至少一座城市的样本不足 5 项，请结合实际项数读图。";
  const results = rows.map(({ label, parts }) => {
    const [a, b] = parts.map((group, i) => group.length / (share ? sizes[i] : 1));
    return { label, gap: b - a };
  }).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  const { label, gap } = results[0];
  const tied = results.filter(row => Math.abs(Math.abs(row.gap) - Math.abs(gap)) < 1e-9).length;
  const metric = share ? "占比" : "数量";
  if (!gap) return "两地各项" + metric + "相同。";
  const [high, low] = gap > 0 ? [1, 0] : [0, 1];
  const amount = share ? (Math.abs(gap) * 100).toFixed(1) + " 个百分点" : Math.abs(gap) + " 项";
  const lead = tied === 1 ? shortCategory(label) + metric + "差异最大，" :
    tied + " 项" + metric + "差异并列最大。以" + shortCategory(label) + "为例，";
  return lead +
    shortCity(cities[high]) + "比" + shortCity(cities[low]) + (share ? "高 " : "多 ") + amount + "。";
}

export function regionComparison(mapped, cityList, meta, state) {
  const { cities, regionField: field, regionUnit: unit } = state;
  const share = unit === "share";
  const groups = cities.map(city => mapped.filter(r => r.city === city));
  const sizes = groups.map(group => group.length);
  const rows = regionRows(groups, field, meta);
  const scale = Math.max(1, ...rows.flatMap(row => row.parts.map(part => part.length)));
  const selectors = cities.map((city, i) => {
    const options = cityList.filter(name => name !== cities[1-i]).map(name =>
      `<option ${name === city ? "selected" : ""}>${escape(name)}</option>`).join("");
    const size = sizes[i] ? btn(sizes[i] + " 项", "inspect", groups[i].map(r => r.id).join(","), "text-action") : "0 项";
    return `<div class="region-pick tone-${i}"><select data-viz="region" data-side="${i}"
      aria-label="选择第${i+1}座城市">${options}</select><span>${size}</span></div>`;
  });
  const bars = rows.map(({label, parts}) => {
    const tracks = parts.map((part, i) => {
      const n = part.length;
      const ratio = pct(n, sizes[i]);
      const width = 100 * n / (share ? sizes[i] || 1 : scale);
      const value = share ? ratio : n + " 项";
      const title = cities[i] + " · " + label + " · " + n + " 项";
      return `<button type="button" class="region-bar tone-${i}" data-act="inspect"
        data-value="${attr(part.map(r => r.id).join(","))}" ${n ? "" : "disabled"}
        aria-label="${attr(title)}，占比 ${ratio}" title="${attr(title)}">
        <span>${escape(shortCity(cities[i]))}</span>
        <span class="region-track"><i style="width:${width}%"></i></span>
        <b>${value}</b><small>${share ? n + " 项" : ratio}</small>
      </button>`;
    }).join("");
    return `<div class="region-row"><h3>${escape(shortCategory(label))}</h3><div>${tracks}</div></div>`;
  }).join("");
  const note = field === "period" ? "跨时期记录单列，每项只计一次。" :
    field === "scope" ? "代用地点提供来源线索，不能据此确定原立地。" : "";
  return `<section class="panel regions" aria-label="地域比较">
    <div class="region-toolbar">
      <div class="region-picks">${selectors.join('<span class="region-vs">与</span>')}</div>
      ${choices(dimensions, "region-field", field)}
      ${choices({share:"城内占比", count:"数量"}, "region-unit", unit)}
    </div>
    ${rows.length ? `<h2 aria-live="polite">${escape(headline(rows, cities, sizes, share))}</h2>` : ""}
    ${bars || empty("两地都没有符合条件的记录，请调整筛选或更换城市。")}
    ${bars ? `<p class="panel-note">${share ? "每座城市以本市入图项数为分母，满格为 100%。" : "两市共用数量刻度，满格为 " + scale + " 项。"}${note}点击条形查看文物。</p>` : ""}
  </section>`;
}
