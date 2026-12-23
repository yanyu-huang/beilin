import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {coverage} from '../dist/src/coverage.js';
import {derive,initialState} from '../dist/src/model.js';
const {records,meta:{scopes}}=JSON.parse(readFileSync(new URL('../dist/data/collection.json', import.meta.url)));
const initial = derive(records, initialState(scopes));
assert.deepEqual(initial.mapped, records.filter(r => r.point));
assert.deepEqual(scopes.map(s => initial.mapped.filter(r => r.scope === s).length), [59,45,36,12]);
assert.equal(new Set(initial.mapped.map(r => r.city)).size,12);
assert.equal(initial.mapped.filter(r => r.city === "洛阳市").length,43);
assert.match(coverage(initial.filtered,initial.mapped), /当前入图 <b>152<\/b>/);
let checks=0;
for(const city of new Set(["","无结果",...records.map(r=>r.city)])){
 for(let mask=0;mask<16;mask++){
 const state=initialState(scopes);
 state.scope=scopes.filter((s,i)=>mask&(1<<i));
 if(city)state.filters.city=city;
 const {filtered,mapped}=derive(records,state);
 const html=coverage(filtered,mapped,records.length);
 const ids=[...html.matchAll(/data-value="([^"]*)"/g)].map(m=>m[1].split(',').filter(Boolean));
 assert.deepEqual(ids.flat().sort(),filtered.map(r=>r.id).sort());
 assert.deepEqual(ids[0]||[],mapped.map(r=>r.id));
 if(!city && mask===1){
 assert.deepEqual(ids.map(x=>x.length),[59,93,342]);
 assert.match(html,/研究样本 494 项/);
 assert.match(html,/已定位 152 项 · 30\.8%/);
 assert.doesNotMatch(html,/origin-story|compare-scope/);
 }
 checks++;
 }}
console.log(checks,'cases passed');
