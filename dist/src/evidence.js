import { attr, btn, empty, escape, head, link } from "./ui.js";
import { selectControl } from "./spatial.js";

const status = ["已得到来源支持", "存在部分支持", "存在不同记载", "来源不可访问", "尚无充分证据", "已发现需要更正的问题"];

export function evidenceCards(facts, summaries = false) {
  return facts.map((fact) => `<article class="fact-entry"><header>
      <span class="tag ${fact["是否存在冲突"] === "是" ? "fact-conflict" : ""}">${escape(fact["核查结果"])}</span>
      <strong>${escape(fact["待核查命题"])}</strong>
      <small>${escape(fact["核查编号"])} · ${escape(fact["核查日期"])}</small>
    </header><p>${escape(fact["有关依据"])}</p>
    ${summaries ? "" : `<p class="muted">v9 · ${escape(fact["原始数据值"])}。 ${escape(fact["处理方式"])}</p>`}
    <div class="source-line">${escape(fact["作者或发布机构"])} · ${escape(fact["具体出处"])}
      ${link(fact["来源URL"], fact["来源名称"] + " ↗")}</div></article>`).join("");
}

export function checkPage(meta, state, filtered) {
  const belongs = new Set(filtered.map((r) => r.id));
  const facts = meta.factChecks.filter((fact) => !fact["相关研究ID"] || fact["相关研究ID"].split("|").some((id) => belongs.has(id)));
  const shown = facts.filter((fact) => (!state.auditStatus || fact["核查结果"] === state.auditStatus)
    && (!state.auditKind || fact["核查编号"].startsWith(state.auditKind)));
  const audit = meta.audit;
  return `<section class="panel">${head("史料事实核查台账", `当前可查 ${shown.length} 条 · 全台账 ${meta.factChecks.length} 条`)}
    <div class="fact-summary"><span>事件 <b>${audit.events}</b> 条 / <b>${audit.eventObjects}</b> 项</span>
      <span>有起年 <b>${audit.datedEvents}</b> 条</span><span>双端点 <b>${audit.pairedEndpoints}</b> 条</span>
      <span>正式数据补丁 <b>${audit.appliedCorrections}</b> 条</span></div>
    <div class="section-tools">
      ${selectControl("结果", "auditStatus", status, state.auditStatus, "", "全部结果")}
      ${selectControl("题类", "auditKind", [["H", "历史叙事"], ["D", "逐件捐藏"], ["M", "双端点移置"], ["P", "待核地点"], ["C", "场所点出处"]],
        state.auditKind, "", "全部题类")}
      <a href="./data/fact_checks.csv" download>下载 CSV 台账</a></div>
    <div class="fact-list">${shown.map((fact) => evidenceCards([fact]) +
      (fact["相关研究ID"] ? btn("查阅相关文物 →", "inspect", fact["相关研究ID"].split("|").join(","), "text-action fact-open") : "")).join("") ||
      empty("没有符合条件的台账记录。")}</div></section>`;
}

export const factsFor = (facts, id) => facts.filter((fact) => fact["相关研究ID"].split("|").includes(id));
