import { attr, btn, escape, empty } from "./ui.js";
import { shortCategory, pct } from "./model.js";
import { chartGroups, colour } from "./research-model.js";

// Location evidence and coordinate precision are independent attributes.
const inspect = (label, rows, cls = "evidence-link") =>
  btn(label, "inspect", rows.map(r => r.id).join(","), cls);
const split = (label, rows, color) => [label, rows, color];
const bar = groups => `<div class="origin-scale" aria-hidden="true">${groups.map(([,rows,color]) =>
  rows.length ? `<i style="flex:${rows.length};background:${color}"></i>` : "").join("")}</div>`;
const legend = groups => `<div class="origin-key">${groups.map(([name,rows,color]) =>
  `<button type="button" data-act="inspect" data-value="${attr(rows.map(r=>r.id).join(","))}" ${rows.length ? "" : "disabled"}>
    <i style="background:${color}"></i>${escape(name)} <b>${rows.length}</b></button>`).join("")}</div>`;

export function coverage(filtered, mapped, scopes, total = filtered.length) {
  if (!filtered.length) return `<div class="origin-empty">没有匹配的记录。${btn("重置筛选", "reset", "", "quiet")}</div>`;
  const ids = new Set(mapped.map(r=>r.id));
  const located = filtered.filter(r=>r.point);
  const groups = [
    split("当前入图",mapped,"var(--accent)"),
    split("已定位，未选用",located.filter(r=>!ids.has(r.id)),"var(--teal)"),
    split("未定位",filtered.filter(r=>!r.point),"#d4ccbc")
  ];
  const candidates = located.filter(r=>r.scope!==scopes[0]);
  const [city,added] = chartGroups(candidates,"city")[0] || ["",[]];
  const all = located.filter(r=>r.city===city);
  const parts = scopes.map(name => split(name,all.filter(r=>r.scope===name),colour("scope",name)));
  return `<section class="origin-read panel" aria-label="地图覆盖与来源线索">
    <div class="origin-main">
      <div class="origin-line"><h2>${filtered.length===total ? "研究样本" : "筛选结果"} ${filtered.length} 项</h2>
      <span>已定位 ${located.length} 项 · ${pct(located.length,filtered.length)}</span></div>
      ${bar(groups)}${legend(groups)}
    </div>
    <div class="origin-story">${added.length ? `
      <div class="origin-line"><h2>${escape(city)}为何从 ${parts[0][1].length} 项增至 ${all.length} 项？</h2>
        <button type="button" class="story-link" data-act="compare-scope">看新增记录 →</button></div>
      <p>仅看原立地与纳入全部代用地点的对照</p>
      ${legend(parts.filter(p=>p[1].length))}` :
      `<h2>当前样本没有可补充的代用地点</h2><p>${located.length ? "已定位记录均采用原立地。" : "现有资料不足以把这些记录标在地图上。"}${btn("查看档案","tab","catalogue","text-action")}</p>`}
    </div></section>`;
}

export function addedEvidence(changes, chosen, scopes) {
  const selected = changes.find(r=>r.city===chosen || r.b.some(item=>item.coord===chosen));
  const row = selected || [...changes].sort((p,q)=>(q.b.length-q.a.length)-(p.b.length-p.a.length))[0];
  if (!row || (!selected && row.b.length===row.a.length)) return "";
  const {city,a,b} = row;
  const existing = new Set(a.map(r=>r.id));
  const added = b.filter(r=>!existing.has(r.id));
  if (!added.length) return `<aside class="added-note"><h3>${escape(city)}</h3>${empty("该市没有新增的代用地点记录。")}</aside>`;
  const byScope = scopes.slice(1).map(scope=>split(scope.replace(/代用$/,""),added.filter(r=>r.scope===scope),colour("scope",scope))).filter(p=>p[1].length);
  const cats = chartGroups(added,"category");
  const [cat,top] = cats[0];
  const cities = added.filter(r=>r.precision==="城市级");
  const note = cities.length===added.length ? "均为城市级代表点" : `其中 ${cities.length} 项仅定位到城市`;
  const example = top.find(r=>r.events.some(e=>e["事件类型"]==="发现/出土")) || top[0];
  return `<aside class="added-note">
    <h3>${escape(city)}新增的 ${inspect(added.length+" 项",added)}来自哪里？</h3>
    ${bar(byScope)}${legend(byScope)}
    <p>${cats.length===1 ? "全部" : "其中"} ${inspect(top.length+" 项为"+shortCategory(cat),top)}${cats.slice(1).map(([name,items])=>"，"+inspect(items.length+" 项为"+shortCategory(name),items)).join("")}。</p>
    <p>新增记录${note}。代用地点不能证明石刻最初立在这里。</p>
    <div class="source-sample"><small>单件查证</small>${btn(example.name+" ↗","detail",example.id,"text-action")}<span>${escape(example.scope)} · ${escape(example.origin)}</span></div>
  </aside>`;
}
