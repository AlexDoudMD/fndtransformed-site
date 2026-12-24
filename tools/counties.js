const fs=require('fs');const tc=require('topojson-client');const ts=require('topojson-simplify');const tsv=require('topojson-server');
let us=JSON.parse(fs.readFileSync('node_modules/us-atlas/counties-10m.json'));
// keep WA (53) counties plus state outlines for WA, ID, OR
const wa=us.objects.counties.geometries.filter(g=>String(g.id).padStart(5,'0').startsWith('53'));
const fc={type:'FeatureCollection',features:wa.map(g=>{const f=tc.feature(us,g);f.properties={name:g.properties.name};delete f.id;return f;})};
let topo=tsv.topology({c:fc},1e5);topo=ts.presimplify(topo);topo=ts.simplify(topo,0.0004);
const out=tc.feature(topo,topo.objects.c);
const r=n=>Math.round(n*1000)/1000;
const rr=c=>typeof c[0]==='number'?[r(c[0]),r(c[1])]:c.map(rr);
out.features.forEach(f=>{f.geometry.coordinates=rr(f.geometry.coordinates)});
fs.writeFileSync('../src/assets/wa-counties.json',JSON.stringify(out));
console.log(out.features.length, fs.statSync('../src/assets/wa-counties.json').size);
