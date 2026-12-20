import { attr, btn, empty, escape, head, link } from "./ui.js";
import { makeMap } from "./map.js";
import { affiliations, alluvial, chartGroups, colour, dimensionNames, migrations, unique, valuesFor } from "./research-model.js";
import { choices, legend, selectControl } from "./spatial.js";
import { shortCategory } from "./model.js";
import { creationChart, multiTimeline, lifeChart, mountBrush } from "./temporal.js";

const modes = { affiliation: "来源与现藏", network: "史料迁移网络", alluvial: "多维属性流带",
  time: "多轨时间轴", life: "生命周期", donation: "于右任专题" };
const ids = (rows) => unique(rows).map((r) => r.id).join(",");
const inspect = (label, rows) => btn(label, "inspect", ids(rows), "quiet");
const relationMap = makeMap(() => {});
const chronology = "https://beilin-museum.com/index.php?a=index&c=Lists&m=home&tid=86";
const exhibits = "https://www.beilin-museum.com/INDEX.PHP?a=index&aid=2988&c=View&lang=en&m=home";

export function relationCamera() { return relationMap; }

export function flowTabs(state) {
  return `<section class="panel flow-nav"><div class="section-tools">${choices(modes, "flow-mode", state.flowMode)}
    ${btn("于右任 · 1938–1939 年捐藏", "case", "donation", "quiet")}</div></section>`;
}

function attribution(rows, state, museum, asTopic = false) {
  const edges = affiliations(rows, state.flowColor, museum);
  const series = [...new Set(edges.map((edge) => edge.label))];
  const getColour = (label) => colour(state.flowColor, label, series.indexOf(label));
  const overlay = (project) => {
    const [ex, ey] = project(museum);
    const grouped = new Map();
    for (const edge of edges) {
      if (!grouped.has(edge.city)) grouped.set(edge.city, []);
      grouped.get(edge.city).push(edge);
    }
    const paths = [], nodes = [], labels = [];
    const used = [[ex + 8, ey - 25, 78]];
    for (const [city, entries] of grouped) {
      const [x, y] = project(entries[0].point);
      const local = entries[0].local;
      entries.forEach(({ label, records }, i) => {
        const width = 1 + records.length * .38;
        const offset = i * 7 - (entries.length - 1) * 3.5;
        const bend = Math.max(10, Math.abs(ex - x) * .16);
        const length = 21 + i * 5;
        const path = local ? `M${x - length} ${y + 16}a${length} ${length} 0 0 1 ${length * 2} 0` :
          `M${x} ${y} Q${(x + ex) / 2} ${(y + ey) / 2 - bend - offset * 3} ${ex} ${ey}`;
        const desc = `${city} · ${label} · ${records.length} 项`;
        paths.push(`<g class="flow-edge" role="button" tabindex="0" data-act="inspect" data-value="${ids(records)}"
          aria-label="${attr(desc)}"><title>${escape(desc)}</title><path d="${path}" stroke="transparent" stroke-width="${Math.max(10, width)}"/>
          <path d="${path}" stroke="${getColour(label)}" stroke-width="${width}" opacity=".74"/></g>`);
      });
      if (!local) {
        const members = entries.flatMap((e) => e.records);
        const notCity = !members.some((r) => r.precision === "城市级");
        nodes.push(`<g class="flow-node" role="button" tabindex="0" data-act="inspect" data-value="${ids(members)}" transform="translate(${x} ${y})">
          <title>${escape(city)} · ${members.length} 项 · ${notCity ? "场所级" : "城市级"}代表点</title>
          <circle r="5" fill="${notCity ? "#743139" : "#fffdf8"}"/></g>`);
        const name = city.replace(/市$/, "");
        const span = 14 * name.length;
        for (const [a, b] of [[x + 8, y + 4], [x - span - 7, y + 3], [x + 7, y + 17], [x - span, y - 8]]) {
          if (used.some(([l, t, w]) => l < a + span + 4 && l + w + 4 > a && Math.abs(t - b) < 15)) continue;
          used.push([a, b, span]);
          labels.push(`<text x="${a}" y="${b}">${escape(name)}</text>`);
          break;
        }
      }
    }
    return `<g class="flow-overlay">${paths.reverse().join("")}${nodes.join("")}${labels.join("")}
      <g class="flow-museum" transform="translate(${ex} ${ey})" aria-label="现藏西安碑林"><circle r="7"/><text x="9" y="-25">现藏西安碑林</text></g></g>`;
  };
  const local = edges.filter((e) => e.local).flatMap((e) => e.records);
  return {
    overlay,
    html: `<section class="panel flow-region">${head(asTopic ? "捐藏记录的来源与现藏归属" : "历史来源与现藏归属",
      `当前入图 ${rows.length} 项 · 连线宽度编码去重文物数 · 西安市内归属用弧标`)}
      <div class="section-tools">${selectControl("连线着色与分组", "flowColor", Object.entries(dimensionNames)
        .filter(([k]) => ["scope", "category", "period", "donor", "accession"].includes(k)), state.flowColor, "", "")}
        ${local.length ? inspect(`同城归属 ${local.length} 项`, local) : ""}
        ${btn("使用全部原址口径", "scope", "all", "quiet")}
        ${selectControl("迁入年代筛选", "flowAccession", ["1900 年前", "1900–1939", "1940 年及以后", "迁入年代未详"], state.flowAccession, "", "所有年代")}</div>
      <div id="relation-map"></div>
      ${rows.length ? legend(series.map((item) => [item, shortCategory(item)]), state.flowColor) : empty("没有符合所选口径的坐标。")}
      <div class="flow-city-list">${chartGroups(rows, "city").map(([city, group]) => inspect(`${city} ${group.length}`, group)).join("")}</div>
      <div class="line-key"><span>线宽参考</span>${[1, 10, 30].map((n) => `<span><i style="height:${1 + n * .38}px"></i>${n} 项</span>`).join("")}</div>
      <p class="panel-note">连线表达来源代表点与收藏机构之间的归属关系。史料记载的点对点迁移可在「史料迁移网络」查看。</p>
    </section>`,
  };
}

function evidenceNetwork(rows) {
  const edges = migrations(rows);
  const other = unique(rows.filter((r) => r.events.length && !r.events.some((e) => e["出发地原文"] && e["到达地原文"])));
  const nodes = (key) => [...new Set(edges.map(({ event }) => event[key]))];
  const left = nodes("出发地原文"), right = nodes("到达地原文");
  const y = (index, total) => 60 + (index + .5) * 295 / total;
  function endpoint(labels, key, x, anchor) {
    return labels.map((value, i) => {
      const members = edges.filter(({ event }) => event[key] === value).map(({ record }) => record);
      const yy = y(i, labels.length);
      return `<g class="network-node" role="button" tabindex="0" data-act="inspect" data-value="${ids(members)}">
        <title>${escape(value)} · ${unique(members).length} 项</title><circle cx="${x}" cy="${yy}" r="5"/>
        <text x="${x + (anchor === "end" ? -10 : 10)}" y="${yy + 3}" text-anchor="${anchor}">${escape(value)}</text></g>`;
    }).join("");
  }
  const paths = edges.map(({ record, event, index }, i) => {
    const start = y(left.indexOf(event["出发地原文"]), left.length), end = y(right.indexOf(event["到达地原文"]), right.length);
    const q = (i - (edges.length - 1) / 2) * 12;
    const d = `M248 ${start}C355 ${start + q},465 ${end + q},572 ${end}`;
    const title = `${record.name} · ${event["时间原文"] || "时间未详"} · ${event["出发地原文"]} → ${event["到达地原文"]}`;
    return `<g class="network-edge" role="button" tabindex="0" data-act="event-evidence" data-value="${record.id}:${index}" aria-label="${attr(title)}">
      <title>${escape(title)}</title><path class="network-hit" d="${d}"/>
      <path d="${d}" ${event["公元起年"] ? "" : 'stroke-dasharray="5 4"'} marker-end="url(#evidence-arrow)"/>
      <circle cx="410" cy="${(start + end) / 2 + .75 * q}" r="5"/>
    </g>`;
  }).join("");
  return `<section class="panel">${head("史料记载的迁移端点", `本组 ${edges.length} 条双端点事件 · 涉及 ${unique(edges.map(({ record }) => record)).length} 项文物`)}
    ${edges.length ? `<div class="overflow-chart"><svg class="research-chart wide-chart network-chart" viewBox="0 0 820 375" role="group" aria-label="有双端点记录的历史迁移网络">
    <defs><marker id="evidence-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#876346"/></marker></defs>
    <text x="233" y="35" text-anchor="end">出发地原文</text><text x="585" y="35">到达地原文</text>
    ${paths}${endpoint(left, "出发地原文", 248, "end")}${endpoint(right, "到达地原文", 572, "start")}</svg></div>`
    : empty("当前筛选没有双端点事件。")}
    <div class="flow-city-list">${edges.map(({ record, event, index }) =>
      btn(`${event["时间原文"] || "时间未详"} · ${record.name}`, "event-evidence", `${record.id}:${index}`, "quiet")).join("")}
      ${other.length ? inspect(`有事件、无双端点的文物 ${other.length} 项`, other) : ""}</div>
    <p class="panel-note">实线有公元起年，虚线保留时期原文。每条线对应独立事件，地名和关系按史料记载。其他地点记录见单件文物的事件时间线。</p>
  </section>`;
}

function alluvialView(rows, state) {
  const dimensions = state.alluvial;
  const { layers, links, total } = alluvial(rows, dimensions);
  const H = 345, W = 850, width = 12;
  const x = (col) => 39 + 754 * col / (dimensions.length - 1);
  const maxNodes = Math.max(1, ...layers.map((list) => list.length));
  const gap = Math.min(11, 130 / maxNodes);
  const scale = (H - (maxNodes - 1) * gap) / (total || 1);
  const layout = layers.map((layer) => {
    let offset = (H - layer.length * gap - total * scale) / 2 + 58;
    return new Map(layer.map((node) => {
      const first = offset;
      const size = node.records.length * scale;
      offset += size + gap;
      return [node.value, { top: first, size, input: first, output: first }];
    }));
  });
  const ink = (col, value) => colour(dimensions[col], value, [...layout[col].keys()].indexOf(value));
  const ribbons = links.map((list, i) => list.map((edge) => {
    const from = layout[i].get(edge.source), to = layout[i + 1].get(edge.destination);
    const size = edge.records.length * scale;
    const a = from.output, b = to.input;
    from.output += size;
    to.input += size;
    const xx = x(i) + width, yy = x(i + 1), middle = (xx + yy) / 2;
    const d = `M${xx} ${a} C${middle} ${a},${middle} ${b},${yy} ${b} L${yy} ${b + size}
      C${middle} ${b + size},${middle} ${a + size},${xx} ${a + size}Z`;
    const title = `${edge.source} / ${edge.destination} · ${edge.records.length} 项`;
    return `<path class="alluvial-ribbon" role="button" tabindex="0" data-act="inspect" data-value="${ids(edge.records)}"
      aria-label="${attr(title)}" d="${d}" fill="${ink(i, edge.source)}"><title>${escape(title)}</title></path>`;
  }).join("")).join("");
  const columns = layers.map((list, i) => {
    let usedY = 33;
    return `<text class="flow-column" x="${i === layers.length - 1 ? x(i) - 12 : x(i)}" y="26"
      text-anchor="${i === layers.length - 1 ? "end" : "start"}">${escape(dimensionNames[dimensions[i]])}</text>`
      + list.map((node) => {
        const pos = layout[i].get(node.value);
        const target = Math.max(pos.top + pos.size / 2 + 4, usedY + 15);
        usedY = target;
        const title = `${node.value} · ${node.records.length} 项`;
        return `<g class="alluvial-node" role="button" tabindex="0" data-act="inspect" data-value="${ids(node.records)}"
          aria-label="${attr(title)}"><title>${escape(title)}</title>
          <rect x="${x(i)}" y="${pos.top}" width="${width}" height="${pos.size}" fill="${ink(i, node.value)}"/>
          ${target <= 418 ? `<text x="${i === layers.length - 1 ? x(i) - 5 : x(i) + 17}" y="${target}"
            text-anchor="${i === layers.length - 1 ? "end" : "start"}">${escape(shortCategory(node.value))} ${node.records.length}</text>` : ""}
        </g>`;
      }).join("");
  }).join("");
  return `<section class="panel">${head("多维属性流带", `当前属性筛选 ${total} 项 · 流带宽度编码真实项数`)}
    <div class="section-tools">${dimensions.map((value, i) => selectControl(`第 ${i + 1} 列`, "alluvial",
      Object.entries(dimensionNames), value, i, "")).join("")}</div>
    ${total ? `<div class="overflow-chart"><svg class="research-chart wide-chart" viewBox="0 0 ${W} 431"
      role="group" aria-label="多维属性流带">${ribbons}${columns}</svg></div>` : empty()}
    <p class="panel-note">各列展示文物属性关联。复合朝代归入「跨时期复合」，缺失属性独立保留。</p></section>`;
}

export function flowView(container, rows, base, meta, state, onBrush) {
  const mapped = (list) => list.filter((r) => r.point && state.scope.includes(r.scope)
    && (!state.flowAccession || valuesFor.accession(r) === state.flowAccession));
  let flow;
  if (state.flowMode === "affiliation") flow = attribution(mapped(rows), state, meta.museum);
  if (state.flowMode === "donation") {
    const donors = rows.filter((r) => r.donor === "于右任");
    const located = donors.filter((r) => r.point);
    const ly = located.filter((r) => r.city === "洛阳市");
    flow = attribution(mapped(donors), state, meta.museum, true);
    flow.html = `<section class="panel donation-lead">${head("于右任捐藏专题", "以下为 v9 中逐件具名、可回查的收藏记录。")}
      <div class="topic-counts">${[[donors, "具名捐藏"], [located, "已定位"], [ly, "洛阳 · 已定位"]].map(([set, label]) =>
        inspect(`${set.length} 项 · ${label}`, set)).join("")}</div>
      <p class="panel-note">馆方单件藏品页主要记 1938 年，元遥妻梁氏墓志记 1939 年。馆方大事记另将整批赠藏列于 1935 年冬。
        ${link(chronology, "馆方大事记 ↗")} · ${link(exhibits, "墓志展览说明 ↗")} · ${btn("事实核查台账", "tab", "audit", "text-action")}</p>
      <div class="flow-city-list">${chartGroups(donors, "period").map(([label, group]) => inspect(`${label} ${group.length}`, group)).join("")}</div></section>
      ${flow.html}${creationChart(donors, state.creationGroup, "于右任捐藏 · 刻立时间")}${multiTimeline(donors, state)}`;
  }
  if (flow) {
    container.innerHTML = flow.html;
    relationMap.mount(container.querySelector("#relation-map"), base, [], "", null, { overlay: flow.overlay });
  } else {
    const views = { network: () => evidenceNetwork(rows), alluvial: () => alluvialView(rows, state),
      time: () => multiTimeline(rows, state), life: () => lifeChart(rows, state) };
    container.innerHTML = views[state.flowMode]();
  }
  mountBrush(container, onBrush);
}
