import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {matrix} from "../dist/src/matrix.js";
import {recordDetails} from "../dist/src/details.js";

const data = name => JSON.parse(readFileSync(new URL("../dist/data/"+name+".json",import.meta.url)));
const {records,meta} = data("collection");
const details = data("details");
const all = records.filter(r=>r.point);
const strict = all.filter(r=>r.scope===meta.scopes[0]);
const ids = html=>[...html.matchAll(/data-act="inspect" data-value="([^"]+)"/g)].map(m=>m[1].split(","));
for (const city of new Set(all.map(r => r.city))) {
  const sample = all.find(r => r.city === city);
  const html = recordDetails(sample, details[sample.id], true);
  assert.match(html, /字段级来源证据/);
  assert.match(html, /已入图/);
}
const yang = all.find(r => r.name === "杨乾墓志");
assert.equal(yang.city, "洛阳市");
assert.equal(yang.scope, "出土地代用");
assert.match(recordDetails(yang, details[yang.id], true), /1929年洛阳出土/);
for(const rows of [all,strict]){
  for(const heatKind of ["period","category","scope"]){
    for(const heatValue of ["count","row","col"]){
      const html=matrix(rows,meta,{heatKind,heatValue,heatSort:"period"});
      assert.deepEqual(ids(html).flat().sort(),rows.map(r=>r.id).sort());
      assert.doesNotMatch(html,/NaN|Infinity/);
    }
  }
}
console.log("Checked 12 cities, sample detail evidence and 18 matrix combinations");
