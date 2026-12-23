import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {addedEvidence} from "../dist/src/coverage.js";
import {cityChanges} from "../dist/src/changes.js";
import {matrix} from "../dist/src/matrix.js";
import {recordDetails} from "../dist/src/details.js";

const data = name => JSON.parse(readFileSync(new URL("../dist/data/"+name+".json",import.meta.url)));
const {records,meta} = data("collection");
const details = data("details");
const all = records.filter(r=>r.point);
const strict = all.filter(r=>r.scope===meta.scopes[0]);
const changes = cityChanges(strict,all,"count");
const ids = html=>[...html.matchAll(/data-act="inspect" data-value="([^"]+)"/g)].map(m=>m[1].split(","));
for (const row of changes) {
  const added = row.b.filter(r=>!row.a.includes(r));
  const note = addedEvidence(changes,row.city,meta.scopes);
  assert.deepEqual((ids(note)[0]||[]).sort(),added.map(r=>r.id).sort());
  if(!added.length) continue;
  const ref = note.match(/data-act="detail" data-value="([^"]+)"/)[1];
  const sample = added.find(r=>r.id===ref);
  assert(sample);
  assert.match(recordDetails(sample,details[ref],true),/字段级来源证据/);
}
const note=addedEvidence(changes,"洛阳市",meta.scopes);
assert.deepEqual(ids(note).map(v=>v.length),[41,25,16,40,1]);
assert.match(note,/杨乾墓志/);
assert.match(note,/城市级代表点/);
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
