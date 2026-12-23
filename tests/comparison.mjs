import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { regionComparison, regionRows } from '../dist/src/regions.js';
import { multiples } from '../dist/src/spatial.js';

const {records,meta} = JSON.parse(readFileSync(new URL('../dist/data/collection.json',import.meta.url)));
const mapped=records.filter(r=>r.point);
const list=[...new Set(mapped.map(r=>r.city))];
const defaults={cities:['西安市','洛阳市'],regionField:'category',regionUnit:'share'};
const render=(state=defaults,pool=mapped)=>regionComparison(pool,list,meta,state);
assert.match(render(),/洛阳比西安高 75.9 个百分点/);
assert.match(render(),/93.0%/);
assert.match(render(),/70.0%/);
assert.match(render({...defaults,regionUnit:'count'}),/西安比洛阳多 48 项/);
assert.match(render(defaults,[]),/没有符合条件/);
assert.match(render({...defaults,cities:['西安市','上海市']}),/不足 5 项/);
assert.match(render(defaults,mapped.filter(r=>r.city==='西安市')),/洛阳市没有符合条件/);
let cases=0;
for (const first of list) for (const second of list) {
  if(first===second) continue;
  const cities=[first,second];
  const groups=cities.map(city=>mapped.filter(r=>r.city===city));
  for(const regionField of ['category','period','scope']) {
    const rows=regionRows(groups,regionField,meta);
    for(const [i,group] of groups.entries()) {
      assert.deepEqual(rows.flatMap(row=>row.parts[i].map(r=>r.id)).sort(),group.map(r=>r.id).sort());
    }
    for(const regionUnit of ['share','count']) {
      const html=render({cities,regionField,regionUnit});
      assert.doesNotMatch(html,/NaN|undefined|Infinity|A 组|B 组|口径对照/);
      const widths=[...html.matchAll(/style="width:([\d.]+)%"/g)].map(m=>Number(m[1]));
      assert.equal(widths.length,rows.length*2);
      assert(widths.every(w=>w>=0 && w<=100));
      if(regionUnit==='share') for(let i=0;i<2;i++) {
        assert(Math.abs(widths.filter((_,j)=>j%2===i).reduce((a,b)=>a+b,0)-100)<1e-8);
      }
      cases++;
    }
  }
}
function element(){
  const nodes = new Map();
  return { dataset:{},hasAttribute(){return false},isConnected:true,classList:{add(){}},setAttribute(){},addEventListener(){},
    querySelectorAll(){return []}, querySelector(sel){
      if(!nodes.has(sel)) nodes.set(sel,element());
      return nodes.get(sel);
    }};
}
globalThis.document={body:{prepend(){}},createElement:element,querySelector(){return null}};
const el=element();
multiples(el,records,{land:[],boundaries:[],rivers:[]},{scope:meta.scopes,smallScale:'share'});
assert.match(el.innerHTML,/气泡面积表示组内入图占比/);
console.log(cases,'city comparisons passed');
