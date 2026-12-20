import { attr, btn, empty, escape, head } from "./ui.js";
import { chartGroups, colour, overlaps, unique } from "./research-model.js";
import { choices, distribution, legend, selectControl } from "./spatial.js";
import { shortCategory } from "./model.js";

const tracks = ["原作或初刻", "现存石刻刻立", "出土或发现", "迁移", "捐赠", "入藏或迁入"];
const inks = ["#92779a", "#9a434b", "#b27a41", "#667da4", "#437970", "#384647"];
const domains = { full: [-250, 2020], modern: [1850, 2000], early: [700, 1450] };
const x = (year, [lo, hi]) => 126 + (year - lo) / (hi - lo) * 698;
const ids = (rows) => unique(rows).map((r) => r.id).join(",");
const numeric = (s) => s == null || s === "" ? null : Number(s);

export function timeEntries(rows) {
  return rows.flatMap((r) => {
    const result = [];
    const add = (track, start, end, label, action = "detail", value = r.id) =>
      result.push({ track, start, end, label, action, value, r });
    if (r.originalText) add(0, ...r.originalYears, r.originalText);
    if (r.years[0] !== null || r.dateLabel) add(1, ...r.years, r.dateLabel);
    const seen = new Set();
    r.events.forEach((event, index) => {
      const track = { "发现/出土": 2, "迁移": 3, "捐藏": 4, "入藏/迁入": 5 }[event["事件类型"]];
      if (track == null) return;
      const start = numeric(event["公元起年"]), end = numeric(event["公元止年"]) ?? start;
      if (start !== null) seen.add(`${track}:${start}`);
      add(track, start, end, event["时间原文"], "event-evidence", `${r.id}:${index}`);
    });
    for (const [track, year] of [[2, r.discoveryYear], [5, r.accessionYear]]) {
      if (year !== null && !seen.has(`${track}:${year}`)) add(track, year, year, `主表 · ${year}`);
    }
    return result;
  });
}

function glyph(entry, range, y, radius) {
  const { track, start, end } = entry;
  const a = x(Math.max(range[0], start), range), b = x(Math.min(range[1], end), range), c = inks[track];
  if (end > start) return `<rect x="${a}" y="${y - radius * .5}" width="${Math.max(3, b - a)}" height="${radius}" rx="2" fill="${c}"/>`;
  if (track === 0 || track === 4) return `<path d="M${a} ${y - radius}l${radius} ${radius}l-${radius} ${radius}l-${radius} -${radius}z" fill="${c}"/>`;
  if (track === 3 || track === 5) return `<rect x="${a - radius}" y="${y - radius}" width="${radius * 2}" height="${radius * 2}" rx="1" fill="${c}"/>`;
  return `<circle cx="${a}" cy="${y}" r="${radius}" fill="${c}"/>`;
}

function axis(range, top, bottom) {
  const span = range[1] - range[0];
  const step = span > 1000 ? 250 : span > 190 ? 100 : 25;
  const ticks = Array.from({ length: Math.floor(range[1] / step) - Math.ceil(range[0] / step) + 1 },
    (_, i) => (i + Math.ceil(range[0] / step)) * step);
  return ticks.map((year) => `<path class="chart-grid" d="M${x(year, range)} ${top}V${bottom}"/>
    <text x="${x(year, range)}" y="${bottom + 17}" text-anchor="middle">${year < 0 ? "前" + -year : year}</text>`).join("");
}

function pinned(rows, state) {
  return state.timeRecords.length ? rows.filter((r) => state.timeRecords.includes(r.id)) : rows;
}

function controls(rows, state) {
  const names = rows.filter((r) => r.years[0] !== null || r.events.length).map((r) => [r.id, r.name]);
  return `<div class="section-tools">${choices({ full: "全历史", early: "碑林早期", modern: "近现代 1850–2000" }, "time-window", state.timeWindow)}
    ${selectControl("加入文物对照", "timePin", names, "", "", "选择文物")}
    ${state.timeBrush ? btn("清除时间刷选", "clear-brush", "", "quiet") : ""}</div>
    ${state.timeRecords.length ? `<div class="flow-city-list">${pinned(rows, state).map((r) =>
      btn(r.name + " ×", "time-remove", r.id, "chip")).join("")}${btn("清除所选文物", "time-clear", "", "quiet")}</div>` : ""}`;
}

function mark(e, values, range, y, dim = false) {
  const title = values.length === 1 ? `${e.r.name} · ${e.label || e.start}` :
    `${tracks[e.track]} · ${e.start}${e.end !== e.start ? "–" + e.end : ""} · ${values.length} 条`;
  return `<g role="button" tabindex="0" class="time-mark${dim ? " outside-brush" : ""}"
    data-act="${values.length === 1 ? e.action : "inspect"}" data-value="${values.length === 1 ? e.value : ids(values.map(({ r }) => r))}"
    aria-label="${attr(title)}"><title>${escape(title)}</title>
    ${glyph(e, range, y, Math.min(10, 4 + Math.sqrt(values.length)))}</g>`;
}

export function multiTimeline(rows, state) {
  const selected = pinned(rows, state);
  const entries = timeEntries(selected);
  const range = domains[state.timeWindow], brush = state.timeBrush || range;
  const dated = entries.filter((e) => overlaps(e.start, e.end, ...range));
  const active = dated.filter((e) => overlaps(e.start, e.end, ...brush));
  const unknown = entries.filter((e) => e.start === null || e.end === null);
  const stacked = new Map();
  for (const e of dated) {
    const key = [e.track, e.start, e.end].join("/");
    if (!stacked.has(key)) stacked.set(key, []);
    stacked.get(key).push(e);
  }
  const visible = unique(active.map((e) => e.r));
  return `<section class="panel">${head("石刻生命周期的六条时间轨", `当前 ${selected.length} 项文物 · ${brush[0]} 至 ${brush[1]} 年内 ${active.length} 条时间记录、${visible.length} 项文物`)}
    ${controls(rows, state)}
    <div class="overflow-chart"><svg class="research-chart wide-chart" viewBox="0 0 850 310" data-time-brush
      data-low="${range[0]}" data-high="${range[1]}" role="group" aria-label="可刷选的多轨年表">
      ${tracks.map((label, i) => `<rect x="126" y="${31 + i * 39}" width="698" height="30" fill="${i % 2 ? "#f8f2e8" : "#f4eee3"}"/>
        <text x="112" y="${50 + i * 39}" text-anchor="end">${label}</text>`).join("")}
      ${axis(range, 26, 279)}
      <rect class="brush-control" x="126" y="27" width="698" height="250"/>
      <rect class="time-brush" x="${x(brush[0], range)}" y="27" width="${state.timeBrush ? Math.max(2, x(brush[1], range) - x(brush[0], range)) : 0}" height="250"/>
      ${[...stacked.values()].map((group) => mark(group[0], group, range, 47 + group[0].track * 39,
        !overlaps(group[0].start, group[0].end, ...brush))).join("")}
    </svg></div>
    <div class="flow-city-list">${visible.length ? btn(`查阅当前区间 · ${visible.length} 项`, "inspect", ids(visible), "quiet") : ""}
      ${unknown.length ? btn(`年代未详 · ${unknown.length} 条记录`, "unknown-time", "", "quiet") : ""}</div>
    <p class="panel-note">拖动轨道空白处刷选年份。区间用横条表示。点选事件可查看时间依据，同年叠放标记可查看相关文物。</p></section>`;
}

export function lifeChart(rows, state) {
  const selected = (state.timeRecords.length ? pinned(rows, state) : rows.filter((r) => r.creationLag && r.discoveryLag)
    .sort((a, b) => a.accessionYear - b.accessionYear).slice(0, 6)).slice(0, 8);
  const range = domains[state.timeWindow];
  const bottom = selected.length * 39 + 27;
  const a = rows.filter((r) => r.donor === "于右任"), b = rows.filter((r) => r.donor !== "于右任");
  return `<section class="panel">${head("多件文物的生命周期对照", "每行一件文物。同一横轴对应各自的时间标记，默认展示具备全部三个主要时间节点的六件文物。")}
    ${controls(rows, state)}
    ${selected.length ? `<div class="overflow-chart"><svg class="research-chart wide-chart" viewBox="0 0 850 ${bottom + 36}" role="group" aria-label="多件文物的生命周期">
      ${axis(range, 28, bottom)}${selected.map((r, i) => {
        const y = 44 + i * 39;
        const entries = timeEntries([r]).filter((point) => overlaps(point.start, point.end, ...range));
        return `<path d="M126 ${y}H824" class="chart-grid"/>
          <text role="button" tabindex="0" data-act="detail" data-value="${r.id}" x="117" y="${y + 3}" text-anchor="end">
            <title>${escape(r.name)}</title>${escape(r.name.length > 9 ? r.name.slice(0, 8) + "…" : r.name)}</text>
          ${entries.map((e) => mark(e, [e], range, y + (e.track - 2.5) * 4)).join("")}`;
      }).join("")}</svg></div>` : empty("当前筛选没有可呈现的生命周期。")}
    <div class="viz-legend">${tracks.map((name, i) => `<span><i style="background:${inks[i]}"></i>${name}</span>`).join("")}</div></section>
    <section class="panel">${head("入藏相隔多久？", "A 为于右任捐藏，B 为其余研究对象。按当前文物属性筛选获得有效样本。")}</section>
    <div class="dashboard-grid">
      ${distribution(a, b, "刻立至迁入", (r) => r.creationLag?.[1], "年 · 区间跨度上界", "share")}
      ${distribution(a, b, "出土至迁入", (r) => r.discoveryLag?.[1], "年", "share")}
    </div>`;
}

export function undatedPoints(rows, state) {
  return timeEntries(pinned(rows, state)).filter((e) => e.start === null || e.end === null);
}

export function mountBrush(container, onSelect) {
  const svg = container.querySelector("[data-time-brush]");
  if (!svg) return;
  const low = Number(svg.dataset.low), high = Number(svg.dataset.high);
  const rect = svg.querySelector(".time-brush");
  const position = (event) => {
    const bounds = svg.getBoundingClientRect();
    return Math.max(126, Math.min(824, (event.clientX - bounds.left) * 850 / bounds.width));
  };
  let first;
  svg.addEventListener("pointerdown", (event) => {
    if (!event.target.classList.contains("brush-control")) return;
    first = position(event);
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener("pointermove", (event) => {
    if (first === undefined) return;
    const now = position(event);
    rect.setAttribute("x", Math.min(first, now));
    rect.setAttribute("width", Math.abs(first - now));
  });
  svg.addEventListener("pointerup", (event) => {
    if (first === undefined) return;
    const second = position(event);
    const year = (a) => Math.round(low + (a - 126) / 698 * (high - low));
    const selected = [year(Math.min(first, second)), year(Math.max(first, second))];
    first = undefined;
    onSelect(selected);
  });
  svg.addEventListener("pointercancel", () => { first = undefined; });
}

export function creationChart(rows, field, title = "连续年代分布") {
  const dated = rows.filter((r) => r.years[0] !== null);
  const groups = chartGroups(dated, field);
  const chosen = groups.slice(0, 6);
  if (groups.length > 6) chosen.push(["其他分组", groups.slice(6).flatMap(([, members]) => members)]);
  const ticks = Array.from({ length: 20 }, (_, i) => i * 100);
  const bins = ticks.map((year) => chosen.map(([name, members]) => [name, members.filter((r) =>
    r.years[0] >= year && r.years[0] < year + 100)]));
  const max = Math.max(1, ...bins.map((parts) => parts.reduce((n, [, members]) => n + members.length, 0)));
  const xx = (i) => 46 + i * 37.5;
  return `<section class="panel">${head(title, `刻立或区间起年可用 ${dated.length}/${rows.length} · 每 100 公元年一格`)}
    <div class="section-tools">${selectControl("按属性着色", "creationGroup", [["category", "文物类别"], ["city", "定位城市"], ["scope", "原址口径"]], field, "", "")}</div>
    ${dated.length ? `<div class="overflow-chart"><svg class="research-chart wide-chart" viewBox="0 0 820 241" role="group" aria-label="刻立起年堆叠分布">
      ${[0, .5, 1].map((v) => `<path d="M46 ${192 - v * 161}H796" class="chart-grid"/><text x="41" y="${196 - v * 161}" text-anchor="end">${Number((v * max).toFixed(1))}</text>`).join("")}
      ${bins.map((parts, i) => {
        let y = 192;
        return parts.map(([name, members], j) => {
          const h = members.length / max * 161;
          y -= h;
          return h ? `<rect x="${xx(i) + 2}" y="${y}" width="33" height="${h}" fill="${colour(field, name, j)}"
            data-act="inspect" data-value="${ids(members)}" tabindex="0" role="button" aria-label="${attr(name)} ${members.length} 项">
            <title>${ticks[i]}–${ticks[i] + 99} · ${escape(name)} · ${members.length} 项</title></rect>` : "";
        }).join("");
      }).join("")}
      ${ticks.filter((n) => n % 200 === 0).map((n, i) => `<text x="${xx(i * 2)}" y="213">${n}</text>`).join("")}
      <text x="795" y="229" text-anchor="end">公元年</text>
    </svg></div>${legend(chosen.map(([name]) => [name, shortCategory(name)]), field)}` : empty("当前筛选没有可用的刻立起年。")}
    <p class="panel-note">区间按下界分箱，缺少起年的记录留在分母。分组超过六类时合并尾部，点击色块可查阅对象。</p></section>`;
}
