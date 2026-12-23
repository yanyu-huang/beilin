import { attr, btn, escape, head, link } from "./ui.js";
import { eventCard } from "./views.js";

const field = (name, value) => `<div><dt>${escape(name)}</dt><dd>${escape(value || "未查得")}</dd></div>`;
const fields = (raw, names) => `<dl class="detail-fields">${names.map((name) => field(name, raw[name])).join("")}</dl>`;
const urls = (value, label) => (value || "").split(" | ").map((url) => link(url, label)).join(" ");

export function recordDetails(record, data, mapped, membership = null) {
  const { people, images, events, evidence, sources } = data;
  const raw = { ...data.raw, ...data.updates };
  const orderedEvents = [...events].sort((a, b) => Number(a["公元起年"] || Infinity) - Number(b["公元起年"] || Infinity));
  const sourceCoordinates = [urls(raw["坐标来源URL"], "坐标来源 ↗"), urls(raw["地名对应依据URL"], "地名归属依据 ↗"),
    urls(raw["选址来源URL"], "选址史料 ↗")].filter(Boolean).join("");
  const validImages = images.filter((im) => /^https?:\/\//i.test(im["图像URL"] || ""));
  return `<header class="drawer-header">
    <div class="drawer-title"><span class="record-id">${record.id}</span><h2 id="detail-title">${escape(record.name)}</h2>
    <div class="drawer-tags"><span class="tag">${escape(record.category)}</span><span class="tag">${escape(record.dynasty)}</span>
      <span class="tag ${record.point ? "positive" : ""}">${record.point ? record.precision : record.status}</span></div></div>
    <button type="button" class="close-dialog" aria-label="关闭文物详情" data-act="close">×</button>
  </header>
  <div class="drawer-scroll">
    <div class="drawer-actions">${record.point ? btn("定位地图代表点", "locate", record.id, "accent-button") :
      `<span class="tag">坐标留空</span>`}
      <a href="#record-events">事件</a><a href="#record-evidence">字段证据</a><a href="#record-images">图像</a>
    </div>
    ${Object.keys(data.updates || {}).length ? `<section class="detail-section"><p class="callout">该记录有史料核定补丁，变更前值随数据版本保留。</p></section>` : ""}
    <section class="detail-section">
      ${head("年代与版本")}
      ${fields(raw, ["别名", "对象口径", "朝代", "原作或初刻年代原文", "刻立年代原文", "版本说明", "出土时间原文", "迁入碑林时间原文"])}
      <dl class="detail-fields">${field("现存刻立公元年", record.years[0] !== null ? `${record.years[0]}${record.years[1] !== record.years[0] ? "–" + record.years[1] : ""} · ${record.datePrecision}` : "")}
      ${field("刻立至迁入", span(record.creationLag))}${field("出土至迁入", span(record.discoveryLag))}</dl>
    </section>
    <section class="detail-section">
      ${head("原址与定位")}
      ${fields(raw, ["原立地", "墓主葬地", "出土地", "旧藏地", "选定原址", "原址采用口径", "定位状态", "定位地名", "坐标点含义", "定位方法"])}
      ${record.point ? `<dl class="detail-fields">${field("WGS84 经度、纬度", record.point.join("，"))}
        ${field("代表点至碑林", `${record.km.toFixed(1)} km · ${record.region}`)}${membership ? field("对照地图",membership.join("、") || "两组均未入图") : field("原址分布图", mapped ? "已入图" : "当前筛选或口径未纳入")}</dl>` : ""}
      ${raw["定位说明"] ? `<p class="callout">${escape(raw["定位说明"])}</p>` : ""}
      ${raw["选址依据"] ? `<p>${escape(raw["选址依据"])}</p>` : ""}
      <div class="detail-links">${sourceCoordinates}</div>
    </section>
    <section class="detail-section">
      ${head("形制与人物")}
      ${fields(raw, ["尺寸原文", "尺寸说明", "材质", "书体", "撰文者", "书写者", "刻工", "捐赠者", "展厅"])}
      <dl class="detail-fields">${field("高宽比", record.ratio?.toFixed(2))}${field("碑面近似面积", record.area === null ? "" : `${record.area.toFixed(2)} m²`)}</dl>
      ${people.length ? `<ul class="people">${people.map((p) =>
        `<li><strong>${escape(p["姓名原文"])}</strong> <span>${escape(p["角色"])}</span> ${link(p["来源URL"], "人物证据 ↗")}</li>`).join("")}</ul>` : ""}
    </section>
    <section id="record-events" class="detail-section">
      ${head("发现与迁移事件", `${events.length} 条记录`)}
      ${raw["迁移信息说明"] ? `<p class="muted">${escape(raw["迁移信息说明"])}</p>` : ""}
      ${orderedEvents.length ? orderedEvents.map((ev) => eventCard(ev)).join("") : '<p class="muted">附表暂无该文物的事件记录。</p>'}
    </section>
    <section id="record-evidence" class="detail-section">
      ${head("字段级来源证据", `${evidence.length} 条 · 保留字段、摘录、核对方式和原始来源`)}
      ${evidence.length ? `<div class="evidence-list">${evidence.map((e) =>
        `<article class="evidence"><div><strong>${escape(e["主表对应字段"] || e["字段"])}</strong>
        <span>${escape(e["提取方式"] || "")}</span></div><p>${escape(e["值"] || "")}</p>
        ${e["依据摘录"] ? `<blockquote>${escape(e["依据摘录"])}</blockquote>` : ""}
        <div class="source-line">${escape(e["来源记录ID"] || "")} ${link(e["来源URL"])}</div></article>`).join("")}</div>`
        : '<p class="muted">附表暂无字段级证据。可回查下方资料目录。</p>'}
      <details><summary>资料目录与主表来源</summary><ul class="sources">
        ${sources.map((s) => `<li>${escape(s["来源类型"])} · ${escape(s["来源记录ID"])}
          ${link(s["来源URL"], "来源 ↗")}${!link(s["来源URL"]) ? " · 课程内部来源" : ""}</li>`).join("")}</ul>
        <div class="detail-links">${urls(raw["资料URL"], "主表资料 ↗")}</div></details>
    </section>
    <section id="record-images" class="detail-section">
      ${head("图像与原图链接", "图像由各来源网站托管，预览按需加载。")}
      ${validImages.length ? validImages.map((im, index) => `<div class="image-row">
        <strong>${escape(im["图注原文"] || `图像 ${index + 1}`)}</strong>
        <div class="detail-links">${btn("加载预览", "image", im["图像URL"], "quiet")}${link(im["图像URL"], "打开原图 ↗")}${link(im["来源页面URL"], "来源页面 ↗")}</div>
        <div class="image-preview" aria-live="polite"></div>
      </div>`).join("") : urls(raw["图像URL"], "打开原图 ↗") || '<p class="muted">暂无可用图像链接。</p>'}
    </section>
  </div>`;
}

function span(value) {
  return value ? `${value[0]}${value[1] !== value[0] ? " 至 " + value[1] : ""} 年` : "";
}

export function preview(button, url) {
  if (!/^https?:\/\//i.test(url)) return;
  const holder = button.closest(".image-row").querySelector(".image-preview");
  holder.textContent = "正在从来源网站加载…";
  button.disabled = true;
  const img = document.createElement("img");
  img.alt = button.closest(".image-row").querySelector("strong").textContent;
  img.referrerPolicy = "no-referrer";
  const fallback = () => {
    clearTimeout(timeout);
    img.onload = img.onerror = null;
    holder.textContent = "图像暂不可用，可通过上方原图链接或来源页面回查。";
    button.disabled = false;
  };
  const timeout = setTimeout(fallback, 7000);
  img.onload = () => {
    clearTimeout(timeout);
    holder.replaceChildren(img);
  };
  img.onerror = fallback;
  img.src = url;
}
