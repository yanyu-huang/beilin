import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {coverage} from '../dist/src/coverage.js';
import {derive,initialState} from '../dist/src/model.js';
const {records,meta:{scopes}}=JSON.parse(readFileSync(new URL('../dist/data/collection.json', import.meta.url)));
let checks=0;
for(const city of new Set(["","无结果",...records.map(r=>r.city)])){
 for(let mask=0;mask<16;mask++){
 const state=initialState(scopes);
 state.scope=scopes.filter((s,i)=>mask&(1<<i));
 if(city)state.filters.city=city;
 const {filtered,mapped}=derive(records,state);
 const html=coverage(filtered,mapped,scopes);
 const ids=[...html.matchAll(/data-value="([^"]*)"/g)].map(m=>m[1].split(',').filter(Boolean));
 assert.deepEqual(ids.slice(0,3).flat().sort(),filtered.map(r=>r.id).sort());
 assert.deepEqual(ids[0]||[],mapped.map(r=>r.id));
 if(!city && mask===1){
 assert.deepEqual(ids.map(x=>x.length),[59,93,342,2,25,16]);
 assert.match(html,/洛阳市为何从 2 项增至 43 项/);
 }
 checks++;
 }}
console.log(checks,'cases passed');
