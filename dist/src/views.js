import { counts, eventsFor, filterValue, pct, quantile, shortCategory } from "./model.js";
import { attr, btn, empty, escape, head, icon, link } from "./ui.js";
import { chartGroups, colour } from "./research-model.js";

export const categoryNames = (records) => counts(records, (r) => r.category).map(([label]) => label);
const palette = ["#933d46", "#416d69", "#aa764a", "#606b8a", "#846377", "#647349", "#786455", "#476987"];
const colorFor = (i) => palette[i % palette.length];

export function bars(values, { action, shorten = (s) => s, scopeMax, format = (n) => n, active, tone = "" } = {}) {
  if (!values.length) return empty();
  const max = scopeMax ?? Math.max(1, ...values.map(([, n]) => n));
  return `<div class="bars ${tone}">${values.map(([label, n]) => {
    const content = `<span class="bar-label" title="${attr(label)}">${escape(shorten(label))}</span>
      <span class="track"><i style="width:${(100 * n / max).toFixed(2)}%"></i></span>
      <strong>${escape(format(n))}</strong>`;
    return action
      ? `<button type="button" class="bar" aria-pressed="${label === active}" aria-label="${attr(label)}，${n} 项"
          data-act="${action}" data-value="${attr(label)}">${content}</button>`
      : `<div class="bar">${content}</div>`;
  }).join("")}</div>`;
}

export function cityPanel(mapped, active, mode) {
  const cityGroups = chartGroups(mapped, "city");
  const cities = cityGroups.map(([city, rows]) => [city, rows.length]);
  const maximum = cities[0]?.[1] || 1;
  const barChart = ["category", "scope"].includes(mode) && cities.length
    ? `<div class="bars">${cityGroups.map(([city, rows]) => {
      const parts = chartGroups(rows, mode);
      return `<button class="bar" data-act="filter-city" data-value="${attr(city)}" aria-pressed="${city === active}"
        title="${attr(parts.map(([label, group]) => label + " " + group.length).join(" · "))}">
        <span class="bar-label">${escape(city.replace(/市$/, ""))}</span><span class="track composition-track">
          ${parts.map(([label, group]) => `<i style="background:${colour(mode, label)};width:${group.length / maximum * 100}%"></i>`).join("")}
        </span><strong>${rows.length}</strong></button>`;
    }).join("")}</div>`
    : bars(cities, { action: "filter-city", active, shorten: (city) => city.replace(/市$/, "") });
  const highlights = (key, label, max = 2) => {
    const entries = counts(mapped, (r) => r[key]).filter(([value]) => value !== "朝代未详" && value).slice(0, max);
    return entries.length ? `<div><dt>${label}</dt><dd>${entries.map(([value, n]) => `${escape(shortCategory(value))} <b>${n}</b>`).join(" · ")}</dd></div>` : "";
  };
  const focus = active && mapped.length ? `<div class="city-focus"><h3>${escape(active)} · 入图构成</h3><dl>
    ${highlights("category", "主要类别")}${highlights("dynasty", "主要朝代")}${highlights("donor", "已知捐赠", 1)}
    </dl>${btn("查看地点构成 ↓", "place-overview", "", "quiet")}</div>` : "";
  return `<section class="panel city-panel">${head("城市排行", `当前入图 · ${mapped.length} 项 · ${cities.length} 市`)}
    <div class="city-scroll">${barChart}</div>
    ${mode === "era" && mapped.length ? `<div class="city-focus"><h3>当前入图类别</h3>
      <div class="composition">${chartGroups(mapped, "category").map(([key, rows]) => `<span>${escape(shortCategory(key))} <b>${rows.length}</b></span>`).join("")}</div></div>` : ""}
    ${focus}<div class="city-note">${icon("pin")} <span>点选城市可聚焦地图并筛选文物。城市汇总含辖区内的场所级代表点。</span></div>
  </section>`;
}

export function overview(filtered, mapped, meta, state, records) {
  const periods = counts(filtered, (r) => r.periods);
  const periodValues = new Map(periods);
  const cats = new Map(counts(filtered, (r) => r.category));
  const groups = [
    ["陕西省内", mapped.filter((r) => r.region === "陕西省内").length],
    ["陕西省外", mapped.filter((r) => r.region === "陕西省外").length],
  ];
  const distances = histogram(mapped.map((r) => r.km), [
    [0, 25, "0–25 km"], [25, 100, "25–100 km"], [100, 300, "100–300 km"],
    [300, 500, "300–500 km"], [500, Infinity, "500 km 及以上"],
  ]);
  const chosen = filtered.filter((r) => r.origin);
  const byScope = meta.scopes.map((s) => [s, chosen.filter((r) => r.scope === s).length, chosen.filter((r) => r.point && r.scope === s).length]);
  return `<div class="dashboard-grid">
    <section class="panel">${head("历史时期分布", `属性筛选 · ${filtered.length} 项。复合标签可归入多个时期。`)}
      ${bars(meta.periods.map((key) => [key, periodValues.get(key) || 0]), { action: "filter-period", active: state.filters.period })}
    </section>
    <section class="panel">${head("八类馆藏石刻", `属性筛选 · ${filtered.length} 项 · 点击类别联动`)}
      ${bars(categoryNames(records).map((key) => [key, cats.get(key) || 0]), { action: "filter-category", shorten: shortCategory, active: state.filters.category, tone: "teal" })}
    </section>
    <section class="panel">${head("省内外与距碑林距离", `当前入图 · 有效样本 ${mapped.length} 项`)}
      ${mapped.length ? `<div class="regions">${groups.map(([label, n]) => `<div><span>${label}</span><b>${n}</b><small>${pct(n, mapped.length)}</small></div>`).join("")}</div>
      ${bars(distances, { tone: "gold" })}<p class="panel-note">代表点至碑林文庙院落的球面距离。区间左闭右开。</p>` : empty()}
    </section>
    <section class="panel">${head("原址口径覆盖", `属性筛选中的选址记录 · ${chosen.length} 项`)}
      <div class="table-wrap"><table><thead><tr><th>原址采用口径</th><th>有选定原址</th><th>已有定位</th><th>当前入图</th></tr></thead>
      <tbody>${byScope.map(([s, chosenN, locatedN]) => `<tr><td>${s}</td><td>${chosenN}</td><td>${locatedN}</td><td>${state.scope.includes(s) ? locatedN : 0}</td></tr>`).join("")}</tbody></table></div>
    </section>
  </div>`;
}

function histogram(values, bins) {
  return bins.map(([min, max, label]) => [label, values.filter((x) => x >= min && x < max).length]);
}

function scatter(rows, cats) {
  if (!rows.length) return empty("当前筛选没有同时具备高度和宽度的记录。");
  const maxX = Math.ceil(Math.max(...rows.map((r) => r.width)) / 25) * 25;
  const maxY = Math.ceil(Math.max(...rows.map((r) => r.height)) / 50) * 50;
  const x = (v) => 61 + v / maxX * 537;
  const y = (v) => 270 - v / maxY * 235;
  const xTicks = Array.from({ length: 6 }, (_, i) => maxX * i / 5);
  const yTicks = Array.from({ length: 6 }, (_, i) => maxY * i / 5);
  const identical = new Map();
  for (const row of rows) {
    const key = `${row.width},${row.height}`;
    if (!identical.has(key)) identical.set(key, []);
    identical.get(key).push(row);
  }
  return `<div class="chart-wrap">
    <svg class="stat-svg" viewBox="0 0 630 320" role="group" aria-label="石刻宽度与高度散点图">
      ${xTicks.map((v) => `<path d="M${x(v)} 35V270"/><text x="${x(v)}" y="289" text-anchor="middle">${v}</text>`).join("")}
      ${yTicks.map((v) => `<path d="M61 ${y(v)}H598"/><text x="53" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("")}
      <text x="61" y="21">高度（cm）</text><text x="597" y="310" text-anchor="end">宽度（cm）</text>
      <line class="equal-line" x1="${x(0)}" y1="${y(0)}" x2="${x(Math.min(maxX, maxY))}" y2="${y(Math.min(maxX, maxY))}"/>
      ${[...identical.values()].map((matches) => {
        const r = matches[0];
        const title = matches.map((entry) => entry.name).join("、") + ` · ${r.width} × ${r.height} cm`;
        const key = matches.length === 1 ? r.id : matches.map((entry) => entry.id).join(",");
        return `<circle role="button" tabindex="0" data-act="${matches.length === 1 ? "detail" : "scatter-group"}" data-value="${attr(key)}"
          aria-label="${attr(title)}" cx="${x(r.width)}" cy="${y(r.height)}" r="${4 + Math.sqrt(matches.length - 1)}"
          fill="${matches.every((entry) => entry.category === r.category) ? colorFor(cats.indexOf(r.category)) : "#423a32"}"><title>${escape(title)}</title></circle>`;
      }).join("")}
    </svg>
    <div class="chart-legend">${cats.filter((cat) => rows.some((r) => r.category === cat)).map((cat) =>
      `<span><i style="background:${colorFor(cats.indexOf(cat))}"></i>${escape(shortCategory(cat))}</span>`).join("")}
      <span><i class="dashed-key"></i>高 = 宽</span>
    </div></div>`;
}

function boxplot(rows, cats, key, unit) {
  if (!rows.length) return empty("当前筛选没有可计算的双轴尺寸。");
  const max = Math.max(1, Math.ceil(Math.max(...rows.map((r) => r[key]))));
  const groups = cats.map((cat) => [cat, rows.filter((r) => r.category === cat).map((r) => r[key]).sort((a, b) => a - b)]);
  const top = 33;
  const rowH = 29;
  const axis = top + rowH * groups.length;
  const scale = (x) => 165 + x / max * 336;
  const ticks = Array.from({ length: 6 }, (_, i) => i * max / 5);
  return `<svg class="stat-svg boxplot" viewBox="0 0 610 ${axis + 42}" role="img" aria-label="${key === "ratio" ? "各类别高宽比分布箱线图" : "各类别近似面积分布箱线图"}">
    ${ticks.map((v) => `<path d="M${scale(v)} 18V${axis}"/><text x="${scale(v)}" y="${axis + 22}" text-anchor="middle">${Number(v.toFixed(2))}</text>`).join("")}
    <text x="579" y="${axis + 22}" text-anchor="end">${escape(unit)}</text>
    ${groups.map(([cat, values], i) => {
      const y = top + i * rowH;
      const summary = [0, .25, .5, .75, 1].map((f) => quantile(values, f));
      const [lo, q1, median, q3, hi] = summary.map(scale);
      return `<g>
        <text x="10" y="${y + 4}">${escape(shortCategory(cat))}</text>
        <text x="595" y="${y + 4}" text-anchor="end">${values.length ? `n=${values.length} · ${summary[2].toFixed(2)}` : "n=0"}</text>
        ${values.length ? `<g class="box" style="--mark:${colorFor(i)}">
          <title>${escape(shortCategory(cat))} · 最小／Q1／中位／Q3／最大：${summary.map((v) => v.toFixed(2)).join(" / ")}</title>
          <line x1="${lo}" y1="${y}" x2="${hi}" y2="${y}"/>
          <path d="M${lo} ${y - 4}v8 M${hi} ${y - 4}v8"/>
          <rect x="${q1}" y="${y - 7}" width="${Math.max(1, q3 - q1)}" height="14"/>
          <line x1="${median}" y1="${y - 9}" x2="${median}" y2="${y + 9}"/>
        </g>` : ""}
      </g>`;
    }).join("")}
  </svg>`;
}

function crossTable(rows, meta, byCategory) {
  if (!rows.length) return empty();
  const cities = counts(rows, (r) => r.city).map(([city]) => city);
  const groups = byCategory ? categoryNames(rows) : meta.periods.filter((p) => rows.some((r) => r.periods.includes(p)));
  return `<div class="table-wrap matrix"><table><thead><tr><th>${byCategory ? "类别" : "时期"}</th>
    ${cities.map((city) => `<th>${escape(city.replace(/市$/, ""))}</th>`).join("")}</tr></thead><tbody>
    ${groups.map((g) => `<tr><th>${escape(shortCategory(g))}</th>${cities.map((city) => {
      const n = rows.filter((r) => r.city === city && (byCategory ? r.category === g : r.periods.includes(g))).length;
      return n ? `<td><button class="matrix-cell" style="--intensity:${Math.min(.52, .1 + n / 70)}"
        data-act="cross" data-value="${attr(JSON.stringify([city, byCategory ? "category" : "period", g]))}"
        aria-label="${attr(city + " " + g + " " + n + " 项")}">${n}</button></td>` : "<td>—</td>";
    }).join("")}</tr>`).join("")}</tbody></table></div>`;
}

export function analysis(filtered, mapped, meta, records, state) {
  const withSize = filtered.filter((r) => r.ratio !== null);
  const dated = filtered.filter((r) => r.years[0] !== null);
  const cats = categoryNames(records);
  const centuries = [];
  if (dated.length) {
    const values = dated.map((r) => r.years[0]);
    for (let year = Math.floor((Math.min(...values) - 1) / 100) * 100 + 1; year <= Math.max(...values); year += 100) {
      centuries.push([year, year + 100, year > 0 ? `${(year + 99) / 100} 世纪` : `${year}–${year + 99}`]);
    }
  }
  const selectedCohorts = state.filters.city === "洛阳市" && state.filters.category === "墓志／圹志"
    ? ["南北朝", "隋"] : state.filters.city === "西安市" && state.filters.category === "碑刻／其他文字石刻" ? ["唐", "清"] : [];
  return `<section class="panel cohort">
    ${head("形制与地域对比", "使用同一组筛选条件比较地域、朝代和形制。")}
    <div class="inline-actions">${btn("洛阳墓志 · 南北朝和隋", "case", "luoyang", "quiet")}
     ${btn("西安碑刻 · 唐和清", "case", "xian", "quiet")}</div>
    ${selectedCohorts.length ? `<div class="table-wrap"><table><thead><tr><th>历史时期</th><th>属性筛选</th><th>入图</th><th>尺寸有效样本</th><th>高宽比中位</th><th>近似面积中位（m²）</th></tr></thead>
    <tbody>${selectedCohorts.map((p) => {
      const members = filtered.filter((r) => r.periods.includes(p));
      const size = members.filter((r) => r.ratio !== null);
      const med = (key) => quantile(size.map((r) => r[key]).sort((a, b) => a - b), .5)?.toFixed(2) ?? "—";
      return `<tr><th>${p}</th><td>${members.length}</td><td>${mapped.filter((r) => r.periods.includes(p)).length}</td><td>${size.length}</td><td>${med("ratio")}</td><td>${med("area")}</td></tr>`;
    }).join("")}</tbody></table></div>` : ""}
  </section>
  <div class="dashboard-grid">
    <section class="panel">${head("高度与宽度", `属性筛选 · 有效尺寸 ${withSize.length} / ${filtered.length} 项 · 点选查看文物`)}
      ${scatter(withSize, cats)}
    </section>
    <section class="panel">${head("现存石刻刻立年代", `公元起年可用 ${dated.length} / ${filtered.length} 项`)}
      ${bars(histogram(dated.map((r) => r.years[0]), centuries), { tone: "gold" })}
      <p class="panel-note">区间记录按起年归入世纪，起年表示已有年代范围的下界。原作时间单独保留。</p>
    </section>
    <section class="panel">${head("类别与高宽比", `属性筛选 · n = ${withSize.length} · 右侧显示样本数与中位数`)}
      ${boxplot(withSize, cats, "ratio", "高 / 宽")}
      <p class="panel-note">箱体为第 25 至 75 百分位，须线覆盖最小值至最大值。</p>
    </section>
    <section class="panel">${head("类别与碑面近似面积", `属性筛选 · n = ${withSize.length} · 高 × 宽`)}
      ${boxplot(withSize, cats, "area", "m²")}
      <p class="panel-note">面积按外接矩形近似，套组尺寸可能来自构件。</p>
    </section>
    <section class="panel span-all">${head("历史时期 × 城市", `当前入图 · ${mapped.length} 项 · 点击单元格交叉筛选`)}${crossTable(mapped, meta, false)}</section>
    <section class="panel span-all">${head("文物类别 × 城市", `当前入图 · ${mapped.length} 项 · 点击单元格交叉筛选`)}${crossTable(mapped, meta, true)}</section>
  </div>`;
}

export function eventCard(event, record) {
  const locations = [event["出发地原文"], event["到达地原文"]].filter(Boolean);
  return `<article class="event-card">
    <div class="event-date"><strong>${escape(event["时间原文"] || "时间未详")}</strong><span>${escape(event["时间精度"] || "")}</span></div>
    <div class="event-body"><span class="tag">${escape(event["事件类型"])}</span>
      ${record ? btn(record.name, "detail", record.id, "text-action event-name") : ""}
      ${locations.length ? `<p>${escape(locations.join(" → "))}</p>` : ""}
      ${event["相关人物"] ? `<p>相关人物 · ${escape(event["相关人物"])}</p>` : ""}
      ${event["依据摘录"] ? `<blockquote>${escape(event["依据摘录"])}</blockquote>` : ""}
      ${event["说明"] ? `<p class="muted">${escape(event["说明"])}</p>` : ""}
      <div class="source-line">${escape(event["核对状态"] || "")} ${link(event["来源URL"], "事件证据 ↗")}</div>
    </div>
  </article>`;
}

export function timeline(filtered, records, state) {
  const events = eventsFor(filtered, state);
  const eventIds = new Set(events.map(({ record }) => record.id));
  const involved = filtered.filter((r) => eventIds.has(r.id));
  const types = [...new Set(records.flatMap((r) => r.events.map((e) => e["事件类型"])))];
  const byYear = new Map();
  for (const { event } of events) {
    const year = event["公元起年"] || "时间未详";
    byYear.set(year, (byYear.get(year) || 0) + 1);
  }
  const creation = filtered.filter((r) => r.creationLag);
  const discovery = filtered.filter((r) => r.discoveryLag);
  const spanLine = (rows, key) => {
    const lows = rows.map((r) => r[key][0]).sort((a, b) => a - b);
    const highs = rows.map((r) => r[key][1]).sort((a, b) => a - b);
    if (!rows.length) return "无有效年份对";
    const lo = quantile(lows, .5);
    const hi = quantile(highs, .5);
    return `n = ${rows.length} · 中位界 ${lo === hi ? lo : `${lo}–${hi}`} 年${lows[0] < 0 ? ` · ${lows.filter((v) => v < 0).length} 项包含负值` : ""}`;
  };
  const batch = byYear.size && [...byYear].filter(([year]) => year !== "时间未详");
  return `<section class="panel">
    ${head("发现、捐藏与迁移", "事件采用来源表的时间和地名，对应文物详情保留原作、现存刻立、出土及迁入的独立字段。")}
    <form id="event-form" class="event-controls">
      <label>事件类型<select name="eventType"><option value="">所有事件类型</option>${types.map((t) => `<option ${t === state.eventType ? "selected" : ""}>${escape(t)}</option>`).join("")}</select></label>
      <label>起年<input type="number" step="1" name="eventFrom" placeholder="不限" value="${attr(state.eventFrom)}"></label>
      <label>止年<input type="number" step="1" name="eventTo" placeholder="不限" value="${attr(state.eventTo)}"></label>
      <button type="submit" class="quiet">应用事件筛选</button>
      ${btn("于右任 · 1938–1939 年捐藏", "case", "donation", "accent-button")}
    </form>
    <p class="panel-note" id="event-total">${events.length} 条事件 · 涉及 ${involved.length} 项研究对象 · ${byYear.get("时间未详") || 0} 条缺少可用起年</p>
  </section>
  <div class="dashboard-grid">
    <section class="panel">${head("事件所涉文物来源城市", `事件筛选 · ${involved.length} 项 · 采用文物的定位城市`)}
      ${bars(counts(involved, (r) => r.city || "城市未核定"), { action: "filter-city", active: state.filters.city })}
    </section>
    <section class="panel">${head("事件所涉文物类别", `事件筛选 · ${involved.length} 项 · 按研究 ID 去重`)}
      ${bars(counts(involved, (r) => r.category), { action: "filter-category", shorten: shortCategory, tone: "teal", active: state.filters.category })}
    </section>
    <section class="panel">${head("事件起年分布", "按事件计数，年份按历史顺序排列。")}
      <div class="bounded">${batch?.length ? bars(batch, { tone: "gold" }) : empty("当前筛选没有可用事件起年。")}</div>
    </section>
    <section class="panel">${head("入藏时间差", "属性筛选 · 主表公元年 · 缺少任一端年份的对象不参与计算")}
      <div class="intervals"><p><strong>现存刻立 → 迁入</strong><span>${spanLine(creation, "creationLag")}</span></p>
      <p><strong>发现／出土 → 迁入</strong><span>${spanLine(discovery, "discoveryLag")}</span></p></div>
      <p class="panel-note">刻立区间保留时间差上下界。早期迁入记录可能是碑林形成前的移置。</p>
    </section>
  </div>
  <section class="panel">${head("事件时间线", "按已知起年排序；无精确起年的事件保留在末尾。")}
    <div class="event-list">${events.length ? events.map(({ event, record }) => eventCard(event, record)).join("") : empty("没有符合条件的事件。")}</div>
  </section>`;
}

export function quality(records, meta, state) {
  const total = records.length;
  const statuses = ["已定位", "待核定位", "无可靠原址"];
  const tallies = statuses.map((s) => [s, records.filter((r) => r.status === s).length]);
  const coverageRow = (title, rows) => {
    const n = rows.filter((r) => r.point).length;
    return `<tr><th>${title}</th><td>${n} / ${rows.length}</td><td><span class="track coverage-track"><i style="width:${rows.length ? 100 * n / rows.length : 0}%"></i></span></td><td>${pct(n, rows.length)}</td></tr>`;
  };
  const sources = [
    ["官网来源（含与其他来源重叠）", (r) => r.sourceTypes.includes("官网")],
    ["仅采购清单", (r) => r.sourceTypes.join() === "采购清单"],
    ["仅一级名录", (r) => r.sourceTypes.join() === "一级名录"],
  ];
  return `<section class="panel quality-intro">${head("定位覆盖与资料偏差", `全馆研究总体 · ${total} 项`)}
    <div class="quality-stats">${tallies.map(([label, n]) => `<div><b>${n}</b><span>${label} · ${pct(n, total)}</span></div>`).join("")}</div>
    <p class="panel-note">定位样本随资料丰富度而变化。重点名单、官网和采购清单的定位覆盖不同，地图只代表已有坐标和当前原址口径下的记录。</p>
    <div class="inline-actions">${btn("查阅未定位文物", "list-mode", "unlocated", "accent-button")}
      ${btn("查阅当前未入图文物", "list-mode", "out", "quiet")}</div>
  </section>
  <div class="dashboard-grid">
    <section class="panel">${head("重点名单与数据来源", "全馆研究总体 · 分母为各组研究对象")}
      <div class="table-wrap"><table><thead><tr><th>对象分组</th><th>定位 / 总数</th><th>覆盖</th><th>比例</th></tr></thead><tbody>
      ${coverageRow("老师重点名单", records.filter((r) => r.teacher))}${coverageRow("其余研究对象", records.filter((r) => !r.teacher))}
      ${sources.map(([title, fn]) => coverageRow(title, records.filter(fn))).join("")}</tbody></table></div>
    </section>
    <section class="panel">${head("各类别的定位覆盖", "全馆研究总体 · 分母为各类别研究对象")}
      <div class="table-wrap"><table><thead><tr><th>类别</th><th>定位 / 总数</th><th>覆盖</th><th>比例</th></tr></thead><tbody>
      ${categoryNames(records).map((cat) => coverageRow(shortCategory(cat), records.filter((r) => r.category === cat))).join("")}</tbody></table></div>
    </section>
    <section class="panel">${head("核心字段非空率", `全馆研究总体 · n = ${total}`)}
      ${bars(meta.core.map((key, index) => [key, records.filter((r) => r.core[index]).length]),
      { scopeMax: total, format: (n) => `${n} · ${pct(n, total)}`, tone: "teal" })}
      <p class="panel-note">朝代未详 ${records.filter((r) => r.dynasty === "朝代未详").length} 项。五字段非空数描述资料覆盖。</p></section>
    <section class="panel">${head("每项文物具备的核心字段数", `全馆研究总体 · n = ${total}`)}
      ${bars(Array.from({ length: 6 }, (_, i) => [`${i} 个字段非空`, records.filter((r) => r.coreCount === i).length]), { tone: "gold" })}
    </section>
    <section class="panel">${head("定位精度分布", "已定位子集 · 城市和场所均为代表点")}
      ${bars(["城市级", "场所级"].map((key) => [key, records.filter((r) => r.precision === key).length]), { action: "filter-precision", active: state.filters.precision })}
      <div class="inline-actions">${btn("在分布地图上查看筛选结果", "tab", "map", "quiet")}</div>
    </section>
  </div>`;
}

const modes = [["all", "属性筛选结果"], ["map", "当前入图"], ["unlocated", "未定位"], ["out", "当前未入图"]];
export function catalogue(filtered, mapped, state) {
  const mapIds = new Set(mapped.map((r) => r.id));
  const sets = { all: filtered, map: mapped, unlocated: filtered.filter((r) => !r.point), out: filtered.filter((r) => !mapIds.has(r.id)) };
  const rows = sets[state.list];
  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(state.page, pages - 1);
  return `<section class="panel catalogue">
    ${head("文物清单", `当前清单 · ${rows.length} 项 · 点击文物名称查阅资料和证据`)}
    <div class="list-modes">${modes.map(([mode, name]) => `<button type="button" data-act="list-mode" data-value="${mode}"
      aria-pressed="${state.list === mode}">${name} <b>${sets[mode].length}</b></button>`).join("")}</div>
    ${rows.length ? `<div class="table-wrap"><table id="catalog-table">
      <thead><tr><th>文物名称 / 研究 ID</th><th>类别</th><th>原始朝代</th><th>选定原址</th><th>地图状态</th></tr></thead>
      <tbody>${rows.slice(page * pageSize, (page + 1) * pageSize).map((r) => `<tr>
        <td>${btn(r.name, "detail", r.id, "text-action item-title")}<small>${r.id}</small></td>
        <td>${escape(shortCategory(r.category))}</td><td>${escape(r.dynasty)}</td><td>${escape(r.origin || "—")}</td>
        <td><span class="tag ${mapIds.has(r.id) ? "positive" : ""}">${mapIds.has(r.id) ? r.precision : r.point ? "口径未开启" : r.status}</span></td>
      </tr>`).join("")}</tbody></table></div>
      <div class="pagination"><button data-act="page" data-value="${page - 1}" ${page === 0 ? "disabled" : ""}>上一页</button>
      <span>第 ${page + 1} / ${pages} 页</span><button data-act="page" data-value="${page + 1}" ${page + 1 >= pages ? "disabled" : ""}>下一页</button></div>`
    : empty("没有符合当前条件的文物。")}
  </section>`;
}
