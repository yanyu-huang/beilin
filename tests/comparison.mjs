import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pairPreset, cohort } from '../dist/src/research-model.js';
import { cityChanges, changeChart, differenceNote } from '../dist/src/changes.js';
import { comparison, multiples } from '../dist/src/spatial.js';

const {records,meta} = JSON.parse(readFileSync(new URL('../dist/data/collection.json',import.meta.url)));
const data = pairPreset("scope",meta.scopes).map(x=>cohort(records,x).spatial);
const counts = cityChanges(...data,"count"), shares = cityChanges(...data,"share");
assert.equal(counts[0].city,"洛阳市");
assert.deepEqual([counts[0].x,counts[0].y,counts[0].diff],[2,43,41]);
assert.equal(shares[0].city,"西安市");
assert.equal(shares[0].diff.toFixed(1),"-31.9");
assert.equal(cityChanges([],data[1],"share")[0].diff,null);
assert.equal(cityChanges(data[0],[],"count")[0].diff,-46);
assert.match(differenceNote(shares,true), /百分点/);
assert.match(changeChart(shares,true,"西安市",59,152), /selected/);

// Minimal element stubs to verify generated chart markup without a browser.
function element(){
  const nodes = new Map();
  return { dataset:{},hasAttribute(){return false},isConnected:true,classList:{add(){}},setAttribute(){},addEventListener(){},
    querySelectorAll(){return []}, querySelector(sel){
      if(!nodes.has(sel)) nodes.set(sel,element());
      return nodes.get(sel);
    }};
}
globalThis.document={body:{prepend(){}},createElement:element,querySelector(){return null}};
const options = {city:[],category:[],donor:[]},base={land:[],boundaries:[],rivers:[]};
let cases=0;
for(const pool of [records,[],...meta.periods.map(period=>records.filter(r=>r.periods.includes(period)))]) {
 for(const key of ['scope','category','era','case']){
  const pair=pairPreset(key,meta.scopes);
  for(const mode of ['share','count']){
   const sides=pair.map(o=>cohort(pool,o));
   const [a,b]=sides.map(o=>o.spatial);
   const cities=cityChanges(a,b,mode);
   assert.equal(cities.reduce((s,r)=>s+r.a.length,0),a.length);
   assert.equal(cities.reduce((s,r)=>s+r.b.length,0),b.length);
   if(mode==='share'&&a.length&&b.length) assert(Math.abs(cities.reduce((s,r)=>s+r.diff,0))<1e-8);
   for(const sample of ['spatial','all']){
    const el=element();
    comparison(el,pool,base,meta,{pair,pairPreset:key,pairPlace:'',pairDisplay:mode,pairSample:sample},options,()=>{});
    assert.doesNotMatch(el.innerHTML,/NaN|undefined|Infinity/);
    const ns=sides.map(o=>sample==='all'?o.attributes.length:o.spatial.length);
    assert(el.innerHTML.includes('文物类别构成</h2><p>有效样本 A '+ns[0]+' · B '+ns[1]));
    for(const i of [0,1]){
     const markup=el.querySelector('[data-compare-map="'+i+'"]').querySelector('.geo').querySelector('.markers').innerHTML;
     const sum=[...markup.matchAll(/data-weight="([^"]+)"/g)].reduce((s,r)=>s+Number(r[1]),0);
     const n=sides[i].spatial.length;
     assert(Math.abs(sum-(mode==='share'&&n?100:n))<1e-8);
    }
    cases++;
   }
  }
 }
}
const el=element();
multiples(el,records,base,{scope:meta.scopes,smallScale:'share'});
assert.match(el.innerHTML,/气泡面积表示组内入图占比/);
console.log(cases,'comparison cases passed');
