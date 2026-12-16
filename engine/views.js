/* Σελίδες «Κατά τόπο» και «Κατά θέμα»: φορτώνει τα δεδομένα και τον ήχο όλων των επεισοδίων,
   κρατά μόνο τα σχετικά γεγονότα και φτιάχνει ένα ενιαίο EP για τη μηχανή (engine.js).
   Ρυθμίσεις: window.VIEWCFG = {kind:"reg"|"tag", code, slug, root, eps:[...], intro:{...}, tagAudio} */
(async function(){
const C=window.VIEWCFG,R=C.root;
const run=(txt)=>{const w={};new Function("window",txt)(w);return w};
async function get(url){try{const r=await fetch(url,{cache:"no-cache"});return r.ok?await r.text():null}catch(e){return null}}
const eps=[];
for(const id of C.eps){
  const t=await get(R+id+"/data.js");if(!t)continue;
  const ep=run(t).EP;const a=await get(R+id+"/audio/timings.js");
  ep._AT=a?run(a).AUDIO_T:null;eps.push(ep);
}
let tagAT=null;if(C.kind==="tag"){const a=await get("../audio/timings.js");tagAT=a?run(a).AUDIO_T:null}

const REFS=new Set(C.refs||[]);
const has=(e,ep)=>C.kind==="reg"?e.reg.includes(C.code):C.kind==="dyn"?REFS.has(ep.id+"/"+e.id):(e.tags||[]).includes(C.code);
const E=[],STEPS=[],NARR={short:{},long:{},reg:{}},RINTRO={};
const AT={short:{},long:{},reg:{}};let anyAT=false;
const last=eps[eps.length-1];
if(C.kind==="tag"){
  NARR.short.intro=C.intro.sents;NARR.long.intro=C.intro.sents;NARR.reg[C.slug]=C.intro.sents;
  if(tagAT&&tagAT.reg&&tagAT.reg[C.slug]){AT.reg[C.slug]=tagAT.reg[C.slug];anyAT=true}
}
eps.forEach((ep,ci)=>{
  const evs=ep.E.filter(e=>has(e,ep));if(!evs.length)return;
  const A=ep._AT;
  if(C.kind==="reg"&&ep.RINTRO&&ep.RINTRO[C.code]){
    const rk=ep.id+":"+C.code;RINTRO[rk]=ep.RINTRO[C.code];NARR.reg[rk]=ep.NARR.reg[C.code]||[];
    if(A&&A.reg&&A.reg[C.code]){AT.reg[rk]=A.reg[C.code];anyAT=true}
    STEPS.push({k:"ri",r:C.code,rk,ep:ep.id,ci,y:evs[0].y,id:ep.id+"-r-"+C.code,rng:ep.range,epn:"Ε"+ep.num,
      au:{g:"reg",k:rk,src:R+ep.id+"/audio/reg/r-"+C.code+".mp3"}});
  }
  evs.forEach(e=>{
    const id=ep.id+"-"+e.id;const ne={...e,id,oid:e.id,ep:ep.id,ch:ci};const i=E.push(ne)-1;
    /* tr: η πρώτη πρόταση είναι φράση μετάβασης του επεισοδίου· εδώ παραλείπεται (κείμενο και χρόνοι ήχου) */
    const sk=e.tr?1:0;
    ["short","long"].forEach(l=>{NARR[l][id]=((ep.NARR[l]||{})[e.id]||[]).slice(sk);if(A&&A[l]&&A[l][e.id]){AT[l][id]=A[l][e.id].slice(sk);anyAT=true}});
    STEPS.push({k:"ev",i,ci,y:e.y,id,au:{g:"lvl",k:id,src:R+ep.id+"/audio/{lvl}/"+e.id+".mp3"}});
  });
});
if(C.kind==="tag"&&E.length){
  STEPS.unshift({k:"in",ci:E[0].ch,y:E[0].y,id:"intro",au:{g:"reg",k:C.slug,src:"../audio/reg/r-"+C.slug+".mp3"}});
}
if(C.kind==="dyn"&&E.length){NARR.short.intro=[];NARR.long.intro=[];STEPS.unshift({k:"in",ci:E[0].ch,y:E[0].y,id:"intro"})}

/* πόλεις: μία ανά id, με πρωτεύουσες και ονόματα από όλα τα επεισόδια */
const byId={};
eps.forEach(ep=>ep.CITIES.forEach(c=>{(byId[c.id]=byId[c.id]||[]).push({ep,c})}));
const CITIES=Object.values(byId).map(vs=>{
  const f=vs[0].c,caps=[];
  vs.forEach(({ep,c})=>{const cp=c.cap;if(!cp)return;
    if(!Array.isArray(cp))caps.push([ep.START,ep.END]);else if(Array.isArray(cp[0]))cp.forEach(r=>caps.push(r));else caps.push(cp)});
  const pick=yr=>(vs.find(({ep})=>yr>=ep.START&&yr<=ep.END)||(yr<vs[0].ep.START?vs[0]:vs[vs.length-1])).c;
  const o={...f,cap:caps.length?caps:undefined,name:yr=>pick(yr).name(yr),
    from:Math.min(...vs.map(({ep,c})=>Math.max(c.from||ep.START,ep.START))),
    to:Math.max(...vs.map(({ep,c})=>Math.min(c.to||ep.END,ep.END))),
    big:vs.some(v=>v.c.big)?1:undefined,minor:vs.every(v=>v.c.minor)?1:undefined,
    alt:[...new Set(vs.flatMap(v=>v.c.alt||[]))]};
  return o});
const uniq=a=>{const s=new Set();return a.filter(x=>{const k=JSON.stringify(x);if(s.has(k))return false;s.add(k);return true})};
const START=eps[0].START,END=last.END;
window.EP={
  num:0,id:C.kind==="reg"?"perioxes-"+C.code:C.kind==="dyn"?"dynasteies-"+C.slug:"themata-"+C.slug,range:C.range||`${START}–${END}`,level:"short",
  AGG:true,ROOT:R,CHLBL:"Επεισόδιο",INKICK:C.kind==="tag"?"Θέμα":C.kind==="dyn"?"Δυναστεία":"Περιοχή",
  EPNAME:Object.fromEntries(eps.map(ep=>[ep.id,"Ε"+ep.num])),
  START,END,TLROWS:eps.map(ep=>[ep.START,ep.END]),
  VIEWS:eps.flatMap(ep=>ep.VIEWS).sort((a,b)=>a.y-b.y),
  BANDS:eps.flatMap(ep=>ep.BANDS),
  ZONES:eps.flatMap(ep=>ep.ZONES.map(z=>({...z,id:ep.id+"-"+z.id}))),
  CITIES,SRC_POS:last.SRC_POS,REGIONS:last.REGIONS,
  G:Object.assign({},...eps.map(ep=>ep.G)),
  REGION_STEMS:uniq(eps.flatMap(ep=>ep.REGION_STEMS||[])),
  REGION_RX:uniq(eps.flatMap(ep=>ep.REGION_RX||[])),
  RLIST:last.RLIST,TAGDEF:last.TAGDEF,
  CH:eps.map(ep=>({n:"Ε"+ep.num,r:ep.range,t:ep.INTRO.t})),
  INTRO:C.kind!=="reg"?C.intro:{t:"",h:"",s:""},
  RINTRO,E,NARR,STEPS0:STEPS
};
window.AUDIO_T=anyAT?AT:null;
if(!E.length){document.getElementById("card").innerHTML="<h2>Σύντομα</h2><p>Δεν υπάρχουν ακόμη γεγονότα σε αυτή τη σελίδα.</p>";return}
const s=document.createElement("script");s.src=R+"engine/engine.js";document.body.appendChild(s);
})();
