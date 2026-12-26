/* Μηχανή επεισοδίου · Μέση Ανατολή
   Προσαρμογή της σελίδας «Από τις φυλές στις αυτοκρατορίες» (v3).
   Δεδομένα: EP (data.js) · ήχος: AUDIO_T (audio/timings.js, προαιρετικό). */
{
const D=window.EP;
const {START,END,TLROWS,BANDS,ZONES,CITIES,REGIONS,G,E,CH,INTRO,RINTRO,RLIST,TAGDEF,VIEWS}=D;
const AT=window.AUDIO_T||null;

/* ---------- φίλτρο περιοχών και βήματα ---------- */
let FILTER=[];           /* κενό = όλες */
let STEPS=[];
function buildSteps(){
  if(D.STEPS0){STEPS=D.STEPS0.map(x=>({...x}));return}
  const out=[];
  if(!FILTER.length){out.push({k:"in",ci:0,y:START,id:"intro"})}
  else{
    const evs=E.map((e,i)=>i).filter(i=>E[i].reg.some(r=>FILTER.includes(r)));
    const y0=evs.length?E[evs[0]].y:START;
    FILTER.forEach(r=>{if(RINTRO[r])out.push({k:"ri",r,ci:evs.length?E[evs[0]].ch:0,y:y0,id:"r-"+r})});
  }
  E.forEach((e,i)=>{if(!FILTER.length||e.reg.some(r=>FILTER.includes(r)))out.push({k:"ev",i,ci:e.ch,y:e.y,id:e.id})});
  STEPS=out;
}
buildSteps();
const stepOfEv=i=>STEPS.findIndex(s=>s.k==="ev"&&s.i===i);
const stepOfId=id=>STEPS.findIndex(s=>s.id===id);

/* ---------- προβολή & όψεις ---------- */
const lerp=(a,b,f)=>({l:a.l+(b.l-a.l)*f,r:a.r+(b.r-a.r)*f,t:a.t+(b.t-a.t)*f,b:a.b+(b.b-a.b)*f});
const ease=f=>f<0?0:f>1?1:f*f*(3-2*f);
function viewAt(y){
  if(y<=VIEWS[0].y)return VIEWS[0].v;
  for(let i=1;i<VIEWS.length;i++){const a=VIEWS[i-1],b=VIEWS[i];if(y<=b.y)return b.fix?a.v:lerp(a.v,b.v,ease((y-a.y)/(b.y-a.y)))}
  return VIEWS[VIEWS.length-1].v;
}

const $=id=>document.getElementById(id);
const svg=$("map"),fig=$("fig"),app=$("app");
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
let year=START,step=0,sel=null,timer=null,proj=null,K=20,anim=null;
const cityById=Object.fromEntries(CITIES.map(c=>[c.id,c]));
const ptOf=a=>typeof a==="string"?(cityById[a]?[cityById[a].lon,cityById[a].lat]:G[a]):a;
const yrOf=y=>Math.floor(y+1e-9);
const eraOf=y=>(BANDS.find(b=>y>=b[0]&&y<b[1])||BANDS[BANDS.length-1])[2];
const activeEv=()=>STEPS[step]&&STEPS[step].k==="ev"?STEPS[step].i:-1;
const evPts=ev=>{const p=[];if(ev.at)p.push(ptOf(ev.at));(ev.ats||[]).forEach(a=>p.push(ptOf(a)));(ev.arrows||[]).forEach(([f,t])=>{p.push(ptOf(f));p.push(ptOf(t))});return p.filter(Boolean)};
const capOn=(c,yr)=>{const cp=c.cap;if(!cp)return false;if(!Array.isArray(cp))return true;if(Array.isArray(cp[0]))return cp.some(r=>yr>=r[0]&&yr<=r[1]);return yr>=cp[0]&&yr<=cp[1]};
const cityVis=c=>(!c.from||year>=c.from)&&(!c.to||year<=c.to);
const evOfCity=id=>E.map((e,i)=>i).filter(i=>{const e=E[i];return e.at===id||(e.ats||[]).includes(id)||(e.arrows||[]).some(a=>a.includes(id))});
const regName=c=>(RLIST.find(r=>r[0]===c)||[c,c])[1];
const tagName=c=>(TAGDEF.find(t=>t[0]===c)||[c,c])[1];
const TSLUG={"ΚΟΥ":"kou","ΑΡΜ":"arm","ΧΑΡ":"charitzites","ΣΟΥ":"soufi","ΟΥΑ":"ouachampites","ΕΒΡ":"evr","ΧΡΙ":"chri","ΣΙΙ":"sii","ΔΡΑ":"dra","ΒΕΡ":"ver","ΧΑΛ":"chal","ΔΟΥ":"dou","ΜΕΤ":"met","ΑΠΟ":"apo","ΣΤΑ":"sta","ΕΘΝ":"ethn","ΠΙΣ":"pis","ΠΕΤ":"pet","ΠΡΟ":"pro"};

let FOCUS=null,SPTS=[],TW=null,lastB=null;
const USER={z:1,dx:0,dy:0,touched:false};
function resetUser(){USER.z=1;USER.dx=0;USER.dy=0;USER.touched=false}
function boxAround(pts,minW,minH){let l=1e9,r=-1e9,t=-1e9,b=1e9;pts.forEach(([lo,la])=>{l=Math.min(l,lo);r=Math.max(r,lo);b=Math.min(b,la);t=Math.max(t,la)});
  const cx=(l+r)/2,cy=(t+b)/2,w=Math.max(minW,(r-l)*1.35+4),h=Math.max(minH,(t-b)*1.35+3);return{l:cx-w/2,r:cx+w/2,t:cy+h/2,b:cy-h/2}}
function eventFocus(i){const st=STEPS[i];if(!st)return null;
  if(st.k==="ri"){const pts=E.filter(e=>e.reg.includes(st.r)).flatMap(evPts);return pts.length?boxAround(pts,13,9):null}
  if(st.k!=="ev")return null;const ev=E[st.i];if(ev.zoom)return{...ev.zoom};const p=evPts(ev);if(!p.length)return null;return boxAround(p,13,9)}
function baseView(){
  const st=STEPS[step];const zz=st&&st.k==="ev"?E[st.i].zoom:null;
  const v=zz&&!sel?{...zz}:{...viewAt(year)};const ev=E[activeEv()];
  if(ev&&!sel){evPts(ev).forEach(([lo,la])=>{v.l=Math.min(v.l,lo-3);v.r=Math.max(v.r,lo+3);v.b=Math.min(v.b,la-2);v.t=Math.max(v.t,la+2)})}
  return v;
}
function curView(){
  const v=(FOCUS&&!sel)?{...FOCUS}:baseView();
  if(USER.z!==1||USER.dx||USER.dy){const cx=(v.l+v.r)/2+USER.dx,cy=(v.t+v.b)/2+USER.dy,w=(v.r-v.l)/USER.z,h=(v.t-v.b)/USER.z;return{l:cx-w/2,r:cx+w/2,t:cy+h/2,b:cy-h/2}}
  return v;
}
function setViewAnimated(mut){const from=lastB;mut();const to=curView();
  if(!from||RM){TW=null;draw();return}
  const t0=performance.now(),dur=950;TW={from,to};
  const f=t=>{if(!TW||TW.to!==to)return;const p=Math.min(1,(t-t0)/dur);TW.cur=lerp(from,to,ease(p));draw();if(p<1)requestAnimationFrame(f);else{TW=null;draw()}};
  requestAnimationFrame(f)}

function draw(){
  const W=fig.clientWidth,H=fig.clientHeight;if(!W||!H)return;
  const wide=innerWidth>900;
  const padL=wide?Math.min(500,W*.42):0,padB=wide?barH()+10:0,padT=wide?60:0;
  const B=TW&&TW.cur?TW.cur:curView();lastB=B;
  const aw=W-padL,ah=H-padB-padT;
  const k=Math.min(aw/((B.r-B.l)*CO),ah/(B.t-B.b));K=k;
  const ox=padL+(aw-(B.r-B.l)*CO*k)/2,oy=padT+(ah-(B.t-B.b)*k)/2;
  proj=(lon,lat)=>[ox+(lon-B.l)*CO*k,oy+(B.t-lat)*k];
  const path=(pts,close=true)=>"M"+pts.map(p=>proj(p[0],p[1]).map(v=>v.toFixed(1)).join(",")).join("L")+(close?"Z":"");
  const fs=W<520?12:14,near=k>=14,yr=yrOf(year);
  const hatchIds={};ZONES.forEach(z=>{if(z.hatch)hatchIds[z.hatch]=`var(--${z.hatch})`});
  const zv=z=>yr>=z.f&&yr<=z.t;
  let s=`<defs>
  <mask id="lm"><rect width="${W}" height="${H}" fill="#fff"/>${WATER.map(w=>`<path d="${path(w)}" fill="#000"/>`).join("")}${ISLES.map(w=>`<path d="${path(w)}" fill="#fff"/>`).join("")}</mask>
  ${Object.entries(hatchIds).map(([id,c])=>`<pattern id="h-${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${c}" fill-opacity=".14"/><line x1="0" y1="0" x2="0" y2="8" stroke="${c}" stroke-width="2.5" stroke-opacity=".85"/></pattern>`).join("")}
  <marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="var(--gold)"/></marker></defs>
  <rect width="${W}" height="${H}" fill="var(--land)"/>
  ${WATER.map(w=>`<path d="${path(w)}" fill="var(--sea)"/>`).join("")}
  ${ISLES.map(w=>`<path d="${path(w)}" fill="var(--land)"/>`).join("")}
  ${RIVERS.map(r=>`<path d="${path(r,false)}" fill="none" stroke="var(--river)" stroke-width="1.5" stroke-linecap="round"/>`).join("")}
  <g mask="url(#lm)">${ZONES.filter(zv).map(z=>`<path d="${path(z.pts)}" fill="${z.hatch?`url(#h-${z.hatch})`:z.c}" fill-opacity="${z.hatch?1:.26}" stroke="${z.c}" stroke-width="1.5" stroke-dasharray="${z.hatch?"2 3":"5 4"}"/>`).join("")}</g>
  ${SEAS.map(([n,lo,la,r])=>{const[x,y]=proj(lo,la);if(x<padL+20||x>W-20||y<12||y>H-padB-8)return"";return`<text x="${x}" y="${y}" font-size="${fs-1}" font-style="italic" fill="var(--sealbl)" stroke="none" text-anchor="middle" ${r?`transform="rotate(${r} ${x} ${y})"`:""}>${n}</text>`}).join("")}
  ${REGIONS.filter(r=>k>=r[4]&&yr>=(r[5]||0)&&yr<=(r[6]||9999)).map(([n,lo,la,f])=>{const[x,y]=proj(lo,la);if(x<30||x>W-30||y<14||y>H-6)return"";return`<text x="${x}" y="${y}" font-size="${W<520?f-2:f}" fill="var(--lbl)" fill-opacity=".72" stroke="var(--land)" stroke-width="3" text-anchor="middle">${n}</text>`}).join("")}
  ${ZONES.filter(z=>z.lbl&&zv(z)&&!(z.small&&k<14)).map(z=>{const[x,y]=proj(...z.lbl);if(x<40||x>W-40||y<14||y>H-6)return"";return`<text x="${x}" y="${y}" font-size="${fs}" font-weight="600" fill="${z.c}" stroke="var(--land)" stroke-width="4" text-anchor="middle">${z.name}</text>`}).join("")}
  <g id="arrows"></g><g id="pulse"></g>`;
  const ev=E[activeEv()],evIds=ev?[ev.at,...(ev.ats||[])].filter(a=>typeof a==="string"):[];
  CITIES.filter(c=>cityVis(c)&&(near||!c.minor||evIds.includes(c.id)||sel===c.id)).forEach(c=>{
    const[x,y]=proj(c.lon,c.lat);const r=c.big?6:4.5;const sd=c.side||"r";const tx=sd==="r"?x+r+5:sd[0]==="l"?x-r-3:x;const ty=sd==="b"||sd==="lb"?y+r+fs+2:sd==="t"?y-r-6:y+fs*.35;const an=sd==="r"?"start":sd[0]==="l"?"end":"middle";
    const nm=c.name(yr);
    const isCap=capOn(c,yr);
    const dot=isCap?`<rect class="dot" x="${x-6}" y="${y-6}" width="12" height="12" transform="rotate(45 ${x} ${y})" fill="${sel===c.id?"var(--gold)":"#1b1d22"}" stroke="var(--land)" stroke-width="2"/>`:`<circle class="dot" cx="${x}" cy="${y}" r="${r}" fill="${sel===c.id?"var(--gold)":"#1b1d22"}" stroke="var(--land)" stroke-width="2"/>`;
    s+=`<g class="city" data-c="${c.id}" tabindex="0" role="button" aria-label="${nm}"><circle cx="${x}" cy="${y}" r="16" fill="transparent"/>${dot}<text x="${tx}" y="${ty}" font-size="${fs}" font-weight="600" fill="#1b1d22" stroke="var(--land)" stroke-width="4" text-anchor="${an}">${nm}</text></g>`;
  });
  svg.innerHTML=s;
  svg.querySelectorAll(".city").forEach(g=>{const open=()=>{sel=g.dataset.c;stop();render()};g.addEventListener("click",open);g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}})});
  let a="",p="";
  if(ev&&!anim){
    (ev.arrows||[]).forEach(ar=>{const[f,t]=ar.map(ptOf).map(q=>proj(q[0],q[1]));const mx=(f[0]+t[0])/2,my=(f[1]+t[1])/2,dx=t[0]-f[0],dy=t[1]-f[1],L=Math.hypot(dx,dy)||1,bend=Math.min(50,L*.25);
      const cx=mx-dy/L*bend,cy=my+dx/L*bend,sh=Math.min(.3,8/L);
      a+=`<path d="M${f[0]},${f[1]} Q${cx},${cy} ${t[0]-dx*sh},${t[1]-dy*sh}" fill="none" stroke="var(--gold)" stroke-width="3" stroke-dasharray="7 5" marker-end="url(#ah)"/>`});
    [ev.at,...(ev.ats||[])].filter(Boolean).forEach(at=>{const q=ptOf(at);if(!q)return;const[x,y]=proj(...q);
      p+=`<circle cx="${x}" cy="${y}" r="12" fill="none" stroke="var(--gold)" stroke-width="3"/><circle class="pulse" cx="${x}" cy="${y}" r="12" fill="none" stroke="var(--gold)" stroke-width="2"><animate attributeName="r" values="12;28" dur="1.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1.6s" repeatCount="indefinite"/></circle>`});
  }
  if(VO.on&&SPTS.length&&!anim)SPTS.forEach(([lo,la])=>{const[x,y]=proj(lo,la);p+=`<circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 4" opacity=".95"/>`});
  $("arrows").innerHTML=a;$("pulse").innerHTML=p;
}

/* ---------- κάρτα ---------- */
function stepTitle(i){const s=STEPS[i];if(!s)return"";return s.k==="in"?"Εισαγωγή":s.k==="ri"?"Εισαγωγή: "+regName(s.r)+(s.epn?" · "+s.epn:""):E[s.i].t}
const esc=t=>String(t).replace(/[<>&"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;"}[c]));
function evList(ids){return`<ul class="evl">${ids.map(i=>`<li><button data-go="${E[i].id}"><b>${E[i].d}</b> ${E[i].t}</button></li>`).join("")}</ul>`}
function renderCard(){
  const card=$("card"),st=STEPS[step],c=CH[st.ci];
  const fl=FILTER.length?` · Φίλτρο: ${FILTER.map(regName).join(", ")}`:"";
  const kick=`<div class="kick"><span>${st.k==="in"?(D.INKICK||"Επεισόδιο "+D.num):`${D.CHLBL||"Κεφάλαιο"} ${c.n} · ${c.r}`}${fl}</span><span>${step+1} / ${STEPS.length}</span></div>`;
  const nav=`<div class="cnav"><button class="nbtn" id="cprev" ${step===0?"disabled":""}>← ${step>0?esc(stepTitle(step-1)):"Αρχή"}</button><button class="nbtn fw" id="cnext" ${step===STEPS.length-1?"disabled":""}>${step<STEPS.length-1?esc(stepTitle(step+1)):"Τέλος"} →</button></div>`;
  if(sel){const ct=cityById[sel],yr=yrOf(year),ids=evOfCity(sel);
    card.innerHTML=`${kick}<h2>${ct.name(yr)}</h2><div class="when">${capOn(ct,yr)?"Πρωτεύουσα":"Πόλη / τόπος"}</div>${ct.html||""}${ids.length?`<h3 class="sm">Γεγονότα αυτού του επεισοδίου</h3>${evList(ids)}`:`<p>Δεν συνδέεται με γεγονός αυτού του επεισοδίου.</p>`}<div class="src">${D.SRC_POS}</div><div class="cnav"><button class="nbtn" id="back">← Επιστροφή στην αφήγηση</button></div>`;
    $("back").onclick=()=>{sel=null;render()};
  }else if(st.k==="in"){
    card.innerHTML=`${kick}<h2>${INTRO.t}</h2><div class="when">${INTRO.when||D.range+" · Εισαγωγή επεισοδίου"}</div>${INTRO.h}${INTRO.q&&INTRO.q.length?`<div class="qs"><h3>Ερωτήματα για συζήτηση</h3><ul>${INTRO.q.map(x=>`<li>${x}</li>`).join("")}</ul></div>`:""}${INTRO.terms&&INTRO.terms.length?`<div class="chips" aria-label="Βασικοί όροι">${INTRO.terms.map(t=>`<span>${t}</span>`).join("")}</div>`:""}${INTRO.list?`<h3 class="sm">${INTRO.list}</h3>${evList(STEPS.filter(x=>x.k==="ev").map(x=>x.i))}`:""}<div class="src">Πηγή: ${INTRO.s}</div>${nav}`;
  }else if(st.k==="ri"){
    const ri=RINTRO[st.rk||st.r],ids=E.map((e,i)=>i).filter(i=>E[i].reg.includes(st.r)&&(!st.ep||E[i].ep===st.ep));
    card.innerHTML=`${kick}<h2>${ri[0]}</h2><div class="when">Εισαγωγή περιοχής · ${st.rng||D.range}</div><p>${ri[1]}</p><h3 class="sm">Τα γεγονότα της περιοχής σε αυτό το επεισόδιο</h3>${evList(ids)}${nav}`;
  }else{const e=E[st.i];
    const hid=D.AGG?e.id:D.id+"-"+e.id,RT=D.ROOT||"../";
    const chips=`<div class="chips meta">${e.reg.map(r=>`<a class="rg" href="${RT}perioxes/${r}/#${hid}" title="${esc(regName(r))}: όλα τα γεγονότα της περιοχής, σε όλα τα επεισόδια">${regName(r)}</a>`).join("")}${(e.tags||[]).map(t=>`<a class="tg" href="${RT}themata/${(TSLUG[t]||t)}/#${hid}" title="${esc(tagName(t))}: όλα τα γεγονότα του θέματος, σε όλα τα επεισόδια">${tagName(t)}</a>`).join("")}${D.AGG&&e.ep?`<a class="epl" href="${RT}${e.ep}/#${e.oid}" title="Άνοιγμα του γεγονότος μέσα στο επεισόδιό του">${D.EPNAME[e.ep]||e.ep} →</a>`:""}</div>`;
    card.innerHTML=`${kick}<h2>${e.t}</h2><div class="when">${e.d}</div>${chips}${e.ix?`<p class="note">${e.ix}</p>`:""}${e.h}<div class="src">Πηγή: ${e.s}</div>${nav}`;
  }
  card.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>{stop();const id=b.dataset.go;let s=stepOfId(id);if(s<0){setFilter([]);s=stepOfId(id)}go(s)});
  if($("cprev")){$("cprev").onclick=()=>{stop();go(step-1)};$("cnext").onclick=()=>{stop();go(step+1)}}
}
function renderRail(){
  const st=STEPS[step];
  document.querySelectorAll(".ch").forEach(li=>li.classList.toggle("on",+li.dataset.ci===st.ci));
  document.querySelectorAll(".evs button,.ch>button").forEach(b=>b.classList.toggle("cur",+b.dataset.s===step&&!sel));
  document.querySelectorAll(".evs button").forEach(b=>b.classList.toggle("on",+b.dataset.s===step&&!sel));
  const on=document.querySelector(".ch.on");
  if(on&&innerWidth<=900){const strip=$("chs");strip.scrollLeft=on.offsetLeft-strip.offsetLeft-12}
}
function buildRail(){
  const lead=STEPS.filter(s=>s.k!=="ev").map(s=>({s:STEPS.indexOf(s),t:s.k==="in"?(D.AGG?"Εισαγωγή":"Εισαγωγή επεισοδίου"):"Εισαγωγή: "+regName(s.r)}));
  const html=CH.map((c,ci)=>{const evs=STEPS.map((s,i)=>s.k==="ev"&&s.ci===ci?i:-1).filter(i=>i>=0);
    const leads=D.AGG?lead.filter(l=>STEPS[l.s].ci===ci):ci===CH.findIndex((_,cj)=>STEPS.some(s=>s.k==="ev"&&s.ci===cj))?lead:[];
    if(!evs.length&&!leads.length)return"";const first=leads.length?leads[0].s:evs[0];
    return`<li class="ch" data-ci="${ci}"><button data-s="${first}"><span class="rn">${c.n}</span><span><span class="ry">${c.r}</span><span class="rt">${c.t}</span></span></button><ul class="evs">${leads.map(l=>`<li><button data-s="${l.s}"><b>·</b>${l.t}</button></li>`).join("")}${evs.map(i=>{const e=E[STEPS[i].i];return`<li><button data-s="${i}"><b>${e.ld||e.d}</b>${e.t}</button></li>`}).join("")}</ul></li>`}).join("");
  $("chs").innerHTML=html;
  document.querySelectorAll("#chs button").forEach(b=>b.onclick=()=>{stop();go(+b.dataset.s)});
}
/* ---------- κουμπιά περιοχών ---------- */
function buildRegBar(){
  if(D.AGG){$("regs").hidden=true;return}
  const has=new Set(E.flatMap(e=>e.reg));
  $("regs").innerHTML=`<button class="rbtn" data-r="" aria-pressed="${!FILTER.length}">Όλες</button>`+RLIST.map(([c,n])=>`<button class="rbtn" data-r="${c}" aria-pressed="${FILTER.includes(c)}" ${has.has(c)?"":`disabled title="Χωρίς γεγονότα σε αυτό το επεισόδιο"`}>${n}</button>`).join("");
  $("regs").querySelectorAll(".rbtn").forEach(b=>b.onclick=()=>{const r=b.dataset.r;
    let f=r?(FILTER.includes(r)?FILTER.filter(x=>x!==r):[...FILTER,r]):[];
    f=RLIST.map(x=>x[0]).filter(x=>f.includes(x));setFilter(f,true)});
}
function setFilter(f,keep){
  const cur=STEPS[step],was=VO.on&&!VO.paused;
  FILTER=f;buildSteps();buildRegBar();buildRail();
  let s=0;
  if(keep&&cur&&cur.k==="ev"){const t=stepOfEv(cur.i);if(t>=0&&!FILTER.length)s=t}
  sel=null;
  if(was){VO.auto=false}
  step=-1;go(s,true);
}
function render(){
  const yr=yrOf(year);
  $("yr").textContent=yr;$("era").textContent=eraOf(yr);
  drawTL();
  if(!anim){renderCard();renderRail()}
  draw();
}
function setHash(){const id=STEPS[step]&&STEPS[step].id;if(!id)return;const h="#"+id;if(location.hash!==h){try{history.replaceState(null,"",h)}catch(e){}}}
function go(s,force){
  if(s<0||s>=STEPS.length)return;
  sel=null;const from=year,to=STEPS[s].y;step=s;resetUser();FOCUS=null;SPTS=[];TW=null;narrStepChanged();setHash();
  if(anim){cancelAnimationFrame(anim);anim=null}
  const fr=$("card");fr.scrollTop=0;
  if(document.hidden||RM||from===to||Math.abs(to-from)>140||force){year=to;render();return}
  renderCard();renderRail();
  const t0=performance.now(),dur=Math.min(1400,300+Math.abs(to-from)*12);
  const f=t=>{const p=Math.min(1,(t-t0)/dur);year=from+(to-from)*ease(p);if(p<1){anim=requestAnimationFrame(f);render()}else{anim=null;year=to;render()}};
  anim=requestAnimationFrame(f);
}
function setYear(y){if(anim){cancelAnimationFrame(anim);anim=null}year=y;sel=null;let s=0;STEPS.forEach((st,i)=>{if(st.y<=y)s=i});const ch=s!==step;step=s;if(ch){resetUser();FOCUS=null;SPTS=[];TW=null;narrStepChanged();setHash()}render()}
/* η «Αυτόματη ροή» αφαιρέθηκε (04/12/2026): τη ροή την κάνει η αφήγηση με «Συνεχής» */
function stop(){if(timer){clearInterval(timer);timer=null}}

/* ---------- γραμμή χρόνου «ζιγκ-ζαγκ» με σειρές ορισμένες από το επεισόδιο ---------- */
const barH=()=>{const b=document.querySelector(".bar");return b?b.offsetHeight:150};
const RH=46,TPAD=27;
let tlGeo=null;
/* σύμπτυξη γραμμών χρόνου (14/12/2026): δείχνει μόνο τη σειρά του τρέχοντος έτους */
let TLC=(()=>{try{const v=localStorage.getItem("tlCompact");if(v!==null)return v==="1"}catch(e){}return TLROWS.length>4})();
let TLV=null;
const visR=r=>TLV?TLV.indexOf(r):r;
function rowOf(y){for(let r=0;r<TLROWS.length;r++)if(y<TLROWS[r][1])return r;return TLROWS.length-1}
function tlPos(y){const g=tlGeo;let r=rowOf(y);const[a,b]=TLROWS[r];let f=(y-a)/(b-a);f=Math.max(0,Math.min(1,f));return[g.x0+f*(g.x1-g.x0),g.top+Math.max(0,visR(r))*RH+TPAD,r]}
function tlYear(px,py){const g=tlGeo;let r=Math.floor((py-g.top)/RH);r=Math.max(0,Math.min((TLV?TLV.length:TLROWS.length)-1,r));if(TLV)r=TLV[r];const[a,b]=TLROWS[r];let f=(px-g.x0)/(g.x1-g.x0);f=Math.max(0,Math.min(1,f));return Math.round(a+f*(b-a))}
const niceStep=(span,narrow)=>{const want=span/(narrow?4:8);return[1,2,5,10,20,25,50,100,200].find(v=>v>=want)||200};
function drawTL(){
  const s=$("tl");const W=s.clientWidth;if(!W)return;
  TLV=TLC&&TLROWS.length>1?[rowOf(Math.min(year,END))]:null;
  const rows=TLV?1:TLROWS.length,H=rows*RH+6;s.style.height=H+"px";
  {const b=$("tlbtn");if(b){b.hidden=TLROWS.length<2;b.textContent=TLC?"▴ Όλες οι γραμμές χρόνου":"▾ Σύμπτυξη γραμμών χρόνου";b.setAttribute("aria-pressed",TLC?"true":"false")}}
  tlGeo={rows,x0:30,x1:W-30,top:0};
  const yr=yrOf(year),ae=activeEv(),narrow=W<520;
  const o=[];
  for(let r=0;r<rows-1;r++){const ya=r*RH+TPAD,yb=(r+1)*RH+TPAD,xa=tlGeo.x1,xb=tlGeo.x0;
    o.push(`<path d="M${xa},${ya} L${xa+14},${ya} L${xb-14},${yb} L${xb},${yb}" fill="none" stroke="#3b4b5e" stroke-width="3" stroke-dasharray="6 5" stroke-linejoin="round" stroke-linecap="round"/>`,
      `<path d="M${xb-4},${yb-5} L${xb+3},${yb} L${xb-4},${yb+5}" fill="none" stroke="#6b7a8c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`)}
  TLROWS.forEach(([rs,re],r)=>{
    if(TLV&&!TLV.includes(r))return;
    BANDS.forEach(b=>{const a=Math.max(b[0],rs),e=Math.min(b[1],re);if(e<=a)return;
      const xa=tlGeo.x0+(a-rs)/(re-rs)*(tlGeo.x1-tlGeo.x0),xe=tlGeo.x0+(e-rs)/(re-rs)*(tlGeo.x1-tlGeo.x0),w=xe-xa,y=visR(r)*RH+TPAD-7;
      o.push(`<rect x="${xa}" y="${y}" width="${Math.max(1,w)}" height="14" fill="${b[3]}"><title>${b[2]}</title></rect>`);
      const lab=b[4];if(lab&&w>lab.length*6.4+10)o.push(`<text x="${xa+w/2}" y="${y+10.5}" font-size="11" font-weight="600" fill="#fff" text-anchor="middle" pointer-events="none">${lab}</text>`)});
    const stp=niceStep(re-rs,narrow);
    for(let y=Math.ceil(rs/stp)*stp;y<re-stp*.4;y+=stp){const x=tlGeo.x0+(y-rs)/(re-rs)*(tlGeo.x1-tlGeo.x0),ty=visR(r)*RH+TPAD;o.push(`<text x="${x}" y="${ty+21}" font-size="11" fill="#a9b3c0" text-anchor="middle" pointer-events="none">${y}</text>`)}
    {const ty=visR(r)*RH+TPAD;o.push(`<text x="${tlGeo.x1}" y="${ty+21}" font-size="11" font-weight="600" fill="#e9e2d0" text-anchor="middle" pointer-events="none">${re}</text>`)}
  });
  const lv={};const inF=new Set(STEPS.filter(s=>s.k==="ev").map(s=>s.i));
  E.forEach((e,i)=>{const[x,ty,r]=tlPos(e.y);if(TLV&&!TLV.includes(r))return;lv[r]=lv[r]||[];let L=0;while(L<2&&lv[r][L]!==undefined&&Math.abs(x-lv[r][L])<11)L++;if(L===2)L=0;lv[r][L]=x;
    const off=!inF.has(i),fill=i===ae?"var(--gold)":off?"#3b4b5e":e.y<=year?"#e9e2d0":"#6b7a8c",rr=i===ae?6.5:off?3.5:4.5,cy=ty-14-L*9;
    o.push(`<g class="pn" data-i="${i}"><circle cx="${x}" cy="${cy}" r="9" fill="transparent"/><circle cx="${x}" cy="${cy}" r="${rr}" fill="${fill}" stroke="#14202e" stroke-width="1.5"/><title>${e.d}: ${e.t}${off?" (εκτός φίλτρου)":""}</title></g>`)});
  {const[x,ty]=tlPos(Math.min(year,END));o.push(`<rect x="${x-5}" y="${ty-12}" width="10" height="24" rx="3" fill="var(--gold)" stroke="#14202e" stroke-width="2" pointer-events="none"/>`)}
  s.innerHTML=o.join("");
  s.setAttribute("aria-valuenow",yr);s.setAttribute("aria-valuetext",`${yr} · ${eraOf(yr)}`);
  s.querySelectorAll(".pn").forEach(g=>{g.addEventListener("pointerdown",ev=>ev.stopPropagation());g.addEventListener("click",ev=>{ev.stopPropagation();stop();const i=+g.dataset.i;let st=stepOfEv(i);if(st<0){setFilter([]);st=stepOfEv(i)}go(st)})});
  document.documentElement.style.setProperty("--barh",(barH()+10)+"px");
}
{const s=$("tl");let drag=false;
 const at=ev=>{const r=s.getBoundingClientRect();return tlYear(ev.clientX-r.left,ev.clientY-r.top)};
 s.addEventListener("pointerdown",ev=>{drag=true;try{s.setPointerCapture(ev.pointerId)}catch(e){}stop();setYear(at(ev))});
 s.addEventListener("pointermove",ev=>{if(drag)setYear(at(ev))});
 s.addEventListener("pointerup",()=>{drag=false});s.addEventListener("pointercancel",()=>{drag=false});
 s.addEventListener("keydown",ev=>{const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[ev.key];
  if(d){ev.preventDefault();ev.stopPropagation();stop();setYear(Math.max(START,Math.min(END,yrOf(year)+d*(ev.shiftKey?10:1))))}
  else if(ev.key==="Home"){ev.preventDefault();ev.stopPropagation();stop();setYear(START)}else if(ev.key==="End"){ev.preventDefault();ev.stopPropagation();stop();setYear(END)}});
 s.setAttribute("aria-valuemin",START);s.setAttribute("aria-valuemax",END);
}

if($("tlbtn"))$("tlbtn").onclick=()=>{TLC=!TLC;try{localStorage.setItem("tlCompact",TLC?"1":"0")}catch(e){}requestAnimationFrame(()=>{drawTL();draw()})};
$("prev").onclick=()=>{stop();go(step-1)};
$("next").onclick=()=>{stop();go(step+1)};
$("legbtn").onclick=()=>{const l=$("legend"),o=l.classList.toggle("open");$("legbtn").setAttribute("aria-expanded",o)};
/* το κουμπί «Παρουσίαση» αφαιρέθηκε (14/12/2026): η «Λειτουργία Ντοκιμαντέρ» κάνει και την πλήρη οθόνη */
document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement&&app.classList.contains("present")){app.classList.remove("present","doc");if(VO.doc){VO.doc=false;$("docbtn").textContent="Λειτουργία Ντοκιμαντέρ";$("docbtn").setAttribute("aria-pressed","false")}requestAnimationFrame(()=>{drawTL();draw()})}});
document.addEventListener("keydown",e=>{const tg=e.target.tagName;if(tg==="INPUT"||tg==="SELECT"||tg==="TEXTAREA")return;
  if(e.key==="ArrowRight"||e.key==="PageDown"){e.preventDefault();stop();go(step+1)}else if(e.key==="ArrowLeft"||e.key==="PageUp"){e.preventDefault();stop();go(step-1)}});
{const seen=new Set();$("legend").innerHTML=ZONES.filter(z=>{const k=z.lg||z.name;if(z.nolg||seen.has(k))return false;seen.add(k);return true}).map(z=>`<div><i style="background:${z.hatch?`repeating-linear-gradient(45deg,${z.c} 0 3px,transparent 3px 7px)`:z.c}"></i>${z.lg||z.name}</div>`).join("")+`<div><i style="background:#1b1d22;border-radius:50%"></i>Πόλη / τόπος</div><div><i style="background:var(--gold);border-radius:50%"></i>Τόπος του τρέχοντος γεγονότος</div><p style="margin:6px 0 0;color:#5d5a52">Όρια και ζώνες: σχηματικά, εκτός πηγής.</p>`}

const roMap=new ResizeObserver(()=>{drawTL();draw()});roMap.observe(fig);
const roTL=new ResizeObserver(()=>drawTL());roTL.observe($("tl"));

/* ---------- εντοπισμός τόπων στις προτάσεις της αφήγησης ---------- */
const normG=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/ς/g,"σ");
const stemG=n=>{const w=normG(n).split(/[\s\-–]+/).pop();const s=w.replace(/(οσ|ησ|ασ|εσ|ων|α|η|ο|ι|υ|σ)$/,"");return s.length>=4?s:w};
const REGION_STEMS=D.REGION_STEMS||[];
const REGION_RX=(D.REGION_RX||[]).map(([r,id])=>[new RegExp(r),id]);
function placesIn(sent){
  const toks=(sent.match(/[\p{L}]+/gu)||[]).filter(t=>t[0]===t[0].toUpperCase()&&t[0]!==t[0].toLowerCase()).map(normG);
  const yr=yrOf(year),out=[],seen=new Set();
  const add=(id,pt)=>{if(!seen.has(id)&&pt){seen.add(id);out.push(pt)}};
  [...CITIES.filter(cityVis),...CITIES.filter(c=>!cityVis(c))].forEach(c=>{const names=[c.name(yr),...(c.alt||[])];if(c.from)names.push(c.name(Math.max(yr,c.from)));
    names.forEach(n=>{const st=stemG(n);if(toks.some(t=>t.startsWith(st)))add(c.id,[c.lon,c.lat])})});
  const ns=normG(sent);
  REGION_RX.forEach(([rx,id])=>{if(rx.test(ns)&&G[id])add(id,[...G[id],1])});
  REGION_STEMS.forEach(([sts,id])=>{if(G[id]&&toks.some(t=>sts.some(s=>t.startsWith(s))))add(id,[...G[id],1])});
  return out.slice(0,5);
}

/* ---------- αφήγηση: προηχογραφημένος ήχος (MP3) με εφεδρεία τη φωνή του browser ---------- */
const VO={on:false,paused:false,idx:0,sents:[],token:0,voice:null,cont:true,subs:true,rate:1,vol:1,doc:false,boundary:0,level:"short",rec:false};
const CPS=15;
/* παύσεις αφήγησης (ηχογραφημένη φωνή): μικρή ανάμεσα στις προτάσεις, μεγαλύτερη όπου έχουν περάσει ≥7″, ανάσα πριν από το επόμενο γεγονός · ?pz=0 χωρίς */
const PZ=(()=>{try{return new URLSearchParams(location.search).get("pz")==="0"?0:1}catch(e){return 1}})(),PZ_SENT=0.45,PZ_CUT=1.1,PZ_STEP=1.6;
function pzList(t){const a=[];if(!PZ||!t||t.length<3)return a;let last=0;for(let k=1;k<t.length-1;k++){const cut=t[k]-last>=7;if(cut)last=t[k];a.push({t:t[k],p:cut?PZ_CUT:PZ_SENT})}return a}
let PZH=null; /* τρέχον κράτημα: {tk,until} */
const synth=window.speechSynthesis||null;
const audio=new Audio();audio.preload="auto";
const N=D.NARR;
const stepKey=i=>{const s=STEPS[i];return s?s.id:""};
const stepSents=i=>{const s=STEPS[i];if(!s)return[];if(s.k==="ri")return N.reg[s.rk||s.r]||[];return(N[VO.level][s.id])||[]};
const stepAudio=i=>{const s=STEPS[i];if(!s||!AT)return null;
  if(s.au){const g=s.au.g==="lvl"?VO.level:s.au.g;const t=AT[g]&&AT[g][s.au.k];return t?{src:s.au.src.replace("{lvl}",VO.level),t}:null}
  if(s.k==="ri"){const t=AT.reg&&AT.reg[s.r];return t?{src:`audio/reg/r-${s.r}.mp3`,t}:null}
  const t=AT[VO.level]&&AT[VO.level][s.id];return t?{src:`audio/${VO.level}/${s.id}.mp3`,t}:null};
const stepDur=i=>{const a=stepAudio(i);if(VO.rec&&a)return a.t[a.t.length-1];return stepSents(i).join(" ").length/CPS};
const fmt=sec=>{sec=Math.max(0,Math.round(sec));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0")};
function greekVoices(){if(!synth)return[];return synth.getVoices().filter(v=>(v.lang||"").toLowerCase().replace("_","-").startsWith("el"))}
let pickVoice=()=>null;
function fillVoices(){
  const sl=$("vvoice"),gv=greekVoices(),cur=sl.value;
  const nes=gv.find(v=>/nestoras|νέστορ/i.test(v.name)),ath=gv.find(v=>/athina|αθην/i.test(v.name));
  const opts=[];
  if(AT)opts.push(`<option value="rec">Νέστορας · ηχογραφημένη</option>`);
  opts.push(`<option value="nes" ${nes?"":"disabled"}>Νέστορας · browser${nes?"":" (μη διαθέσιμη)"}</option>`);
  opts.push(`<option value="ath" ${ath?"":"disabled"}>Αθηνά · browser${ath?"":" (μη διαθέσιμη)"}</option>`);
  const others=gv.filter(v=>v!==nes&&v!==ath);
  others.forEach((v,i)=>opts.push(`<option value="o${i}">${esc(v.name)}</option>`));
  sl.innerHTML=opts.join("");
  pickVoice=k=>k==="nes"?nes:k==="ath"?ath:(k&&k[0]==="o"?others[+k.slice(1)]:null);
  let want=cur&&(cur==="rec"&&AT||pickVoice(cur))?cur:(AT?"rec":nes?"nes":ath?"ath":others.length?"o0":"");
  sl.value=want;applyVoice(want,false);
  sl.onchange=()=>applyVoice(sl.value,true);
}
function applyVoice(k,restart){
  VO.rec=k==="rec"&&!!AT;VO.voice=VO.rec?null:pickVoice(k)||null;
  const ok=VO.rec||!!VO.voice;$("vplay").disabled=!ok;
  if(VO.failNote&&!VO.rec&&!restart)return updProgress();
  VO.failNote=false;
  $("vmsg").textContent=ok?(VO.rec?"":(/online|natural/i.test(VO.voice.name)?"":"Χρησιμοποιείται τοπική ελληνική φωνή του browser.")):(!synth?"Δεν υπάρχει ηχογραφημένος ήχος και ο browser δεν υποστηρίζει σύνθεση ομιλίας.":"Δεν υπάρχει ακόμη ηχογραφημένος ήχος και δεν βρέθηκε ελληνική φωνή στον browser.");
  if(restart&&VO.on&&!VO.paused){haltOut();speakFrom(VO.idx)}else updProgress();
}
function haltOut(){VO.gap=false;if(synth)synth.cancel();try{audio.pause()}catch(e){}}
function setSub(t){const b=$("subs");if(!VO.subs||!t){b.hidden=true;return}b.hidden=false;b.textContent=t}
function curPos(){/* δευτερόλεπτα μέσα στο τρέχον βήμα */
  const a=stepAudio(step);if(VO.rec&&a){if(VO.on&&audio.src.endsWith(a.src))return audio.currentTime;return a.t[Math.min(VO.idx,a.t.length-1)]}
  let done=0;for(let i=0;i<VO.idx&&i<VO.sents.length;i++)done+=VO.sents[i].length+1;done+=Math.min(VO.boundary,(VO.sents[VO.idx]||"").length);return done/CPS}
function updProgress(){
  const tot=stepDur(step)||1,done=Math.min(tot,curPos()),r=VO.rec?VO.rate:VO.rate;
  const f=Math.min(1,done/tot);
  $("vbar").style.width=(f*100)+"%";$("vprog").setAttribute("aria-valuenow",Math.round(f*100));
  const pre=VO.rec?"":"≈";
  $("vtime").textContent=`${pre}${fmt(done/r)} / ${pre}${fmt(tot/r)}`;
  let rest=tot-done;for(let i=step+1;i<STEPS.length;i++)rest+=stepDur(i);
  $("vrest").textContent=`Υπόλοιπο ${pre}${fmt(rest/r)}`;
}
function sentFocus(i){if(USER.touched)return;const pts=placesIn(VO.sents[i]||"");const ef=eventFocus(step);const big=pts.length&&pts.every(q=>q[2]);const nf=pts.length?boxAround(pts,big?24:10,big?16:7):ef;if(JSON.stringify(nf)!==JSON.stringify(FOCUS)||pts.length!==SPTS.length)setViewAnimated(()=>{SPTS=pts;FOCUS=nf})}
function speakFrom(i){
  const tk=++VO.token;haltOut();VO.idx=i;VO.boundary=0;VO.paused=false;VO.on=true;
  if(i>=VO.sents.length){stepDone(tk);return}
  const a=stepAudio(step);
  if(VO.rec&&a){
    const full=new URL(a.src,location.href).href;
    if(audio.src!==full){audio.src=a.src}
    audio.playbackRate=VO.rate;audio.volume=VO.vol;
    const startAt=()=>{try{audio.currentTime=a.t[i]||0}catch(e){}audio.play().catch(err=>{if(tk!==VO.token)return;if(err&&err.name==="NotAllowedError"){VO.paused=true;setVBtn();$("vmsg").textContent="Πάτησε «Αφήγηση» για να ξεκινήσει ο ήχος."}else recFail(tk)})};
    if(audio.readyState>=1)startAt();else{audio.onloadedmetadata=()=>{audio.onloadedmetadata=null;if(tk===VO.token)startAt()}}
    audio.ontimeupdate=()=>{if(tk!==VO.token)return;const ct=audio.currentTime;let j=0;while(j+1<a.t.length-1&&a.t[j+1]<=ct+0.05)j++;
      if(j!==VO.idx){VO.idx=j;setSub(VO.sents[j]);sentFocus(j)}updProgress()};
    {const pz=pzList(a.t);let pk=pz.findIndex(x=>x.t>(a.t[i]||0)+0.05);if(pk<0)pk=pz.length;PZH=null;
     if(pz.length){const iv=setInterval(()=>{if(tk!==VO.token||!VO.on){clearInterval(iv);if(PZH&&PZH.tk===tk)PZH=null;return}
       if(PZH){if(VO.paused){PZH=null;return}if(performance.now()>=PZH.until){PZH=null;audio.play().catch(()=>{})}return}
       if(VO.paused||audio.paused)return;const ct=audio.currentTime;
       while(pz[pk]&&ct>pz[pk].t+0.15)pk++;const x=pz[pk];
       if(x&&ct>=x.t-0.04){audio.pause();PZH={tk,until:performance.now()+x.p*1000/VO.rate};pk++}},25)}}
    audio.onended=()=>{if(tk!==VO.token)return;VO.idx=VO.sents.length;stepDone(tk)};
    audio.onerror=()=>{if(tk===VO.token)recFail(tk)};
    setSub(VO.sents[i]);sentFocus(i);updProgress();setVBtn();return;
  }
  if(!synth||!VO.voice){VO.on=false;setVBtn();return}
  const u=new SpeechSynthesisUtterance(VO.sents[i]);
  try{u.voice=VO.voice}catch(e){}u.lang=VO.voice.lang||"el-GR";u.rate=VO.rate;u.volume=VO.vol;
  u.onboundary=e=>{if(tk===VO.token){VO.boundary=e.charIndex||0;updProgress()}};
  u.onend=()=>{if(tk!==VO.token)return;VO.boundary=0;VO.idx++;updProgress();
    if(VO.idx<VO.sents.length)setTimeout(()=>{if(tk===VO.token&&VO.on&&!VO.paused)speakFrom(VO.idx)},220);else stepDone(tk)};
  u.onerror=e=>{if(tk!==VO.token||e.error==="interrupted"||e.error==="canceled")return;$("vmsg").textContent="Σφάλμα σύνθεσης ομιλίας: "+e.error;stopNarr()};
  setSub(VO.sents[i]);updProgress();sentFocus(i);
  synth.speak(u);
  setVBtn();
}
function recFail(tk){
  const gv=greekVoices();const v=gv.find(v=>/nestoras|νέστορ/i.test(v.name))||gv[0];
  if(v){$("vmsg").textContent="Το αρχείο ήχου δεν φορτώθηκε· συνεχίζει η φωνή του browser.";VO.failNote=true;VO.rec=false;VO.voice=v;const sl=$("vvoice");const o=[...sl.options].find(o=>o.value!=="rec"&&pickVoice(o.value)===v);if(o)sl.value=o.value;speakFrom(VO.idx)}
  else{$("vmsg").textContent="Το αρχείο ήχου δεν φορτώθηκε και δεν υπάρχει ελληνική φωνή στον browser.";stopNarr()}
}
function stepDone(tk,now){
  if(tk!==VO.token)return;
  setSub("");
  if(!now&&PZ&&VO.rec&&VO.cont&&step<STEPS.length-1){VO.gap=true;setTimeout(()=>{if(tk!==VO.token||!VO.gap)return;if(VO.paused)return;VO.gap=false;stepDone(tk,true)},PZ_STEP*1000/VO.rate);return}
  VO.gap=false;
  if(VO.cont&&step<STEPS.length-1){const nx=step+1;VO.auto=true;go(nx);VO.auto=false;
    if(tk===VO.token&&VO.on&&!VO.paused)startStep();}
  else{VO.on=false;setVBtn();if(step>=STEPS.length-1&&VO.doc)$("vmsg").textContent="Τέλος του επεισοδίου."}
}
function startStep(){VO.sents=stepSents(step);VO.on=true;if("mediaSession" in navigator&&typeof MediaMetadata!=="undefined"){try{navigator.mediaSession.metadata=new MediaMetadata({title:document.title,artist:VO.rec?"Νέστορας · αφήγηση":"Αφήγηση browser",album:VO.level==="long"?"Αναλυτική αφήγηση":"Συνοπτική αφήγηση"})}catch(e){}}if(!USER.touched)setViewAnimated(()=>{FOCUS=eventFocus(step);SPTS=[]});speakFrom(0)}
/* ---------- μουσική (mousiki/mousiki.json · ?m=0 χωρίς) ---------- */
const MUSON=(()=>{try{return new URLSearchParams(location.search).get("m")!=="0"}catch(e){return true}})(),MUS_VOICE=0.22,MUS_GAP=0.45,MUS_FADE=2.5;
const MKEY=(location.pathname.match(/\/(e\d\d)\//)||[])[1]||"";
let MUSJ=null,MSET=null,ACX=null,MDUCK=null,MMASTER=null,MEL=[],MACT=-1,MSRC=null,MLVL=-1,MUSERON=true,MPLAY=false;
const MROOT=(D.ROOT||"../")+"mousiki/",MREGC=D.AGG&&/^perioxes-/.test(D.id||"")?D.id.slice(9):"";
/* set για ένα βήμα: επεισόδιο → εποχή του· σελίδα περιοχής → set της περιοχής (αν υπάρχει) */
function musSetFor(i){if(!MUSJ)return null;const m=MUSJ.map,S=MUSJ.sets;if(!D.AGG){const k=m[MKEY];return k?S[k]:null}
  if(MREGC&&m[MREGC])return S[m[MREGC]];const s=STEPS[i]&&STEPS[i].k==="in"?STEPS[i+1]:STEPS[i];const ep=s&&(s.ep||(/^(e\d\d)-/.exec(s.id||"")||[])[1]);return ep&&m[ep]?S[m[ep]]:null}
if(MUSON)fetch(MROOT+"mousiki.json").then(r=>r.json()).then(j=>{MUSJ=j;MSET=musSetFor(0)||(D.AGG?[].concat(...Object.values(j.sets)):null);if(MSET)musBtn()}).catch(()=>{});
function musBtn(){if($("vmus"))return;const b=document.createElement("button");b.className="cbtn";b.id="vmus";b.setAttribute("aria-pressed","true");
  b.title="Μουσική (Μ) · "+[...new Set(MSET.map(f=>{const[a,n]=f.split("_");return(a==="ikoliks"?"ikoliks_aj":a)}))].join(", ")+", μέσω Pixabay";b.textContent="♪";b.setAttribute("aria-label","Μουσική");
  b.onclick=()=>{MUSERON=!MUSERON;b.setAttribute("aria-pressed",MUSERON);b.style.opacity=MUSERON?"":".45";if(MMASTER)MMASTER.gain.setTargetAtTime(MUSERON?1:0,ACX.currentTime,0.2)};
  const v=$("vreplay");v.parentNode.insertBefore(b,v.nextSibling);
  document.addEventListener("keydown",e=>{if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if("mMμΜ".includes(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey)b.click()})}
function musInit(){
  if(ACX||!MSET)return;
  try{ACX=new (window.AudioContext||window.webkitAudioContext)();
    MMASTER=ACX.createGain();MMASTER.connect(ACX.destination);MDUCK=ACX.createGain();MDUCK.gain.value=0;MDUCK.connect(MMASTER);
    for(let k=0;k<2;k++){const a=new Audio();a.preload="auto";const g=ACX.createGain();g.gain.value=0;ACX.createMediaElementSource(a).connect(g);g.connect(MDUCK);
      const e={a,g,looped:false};MEL.push(e);
      a.addEventListener("timeupdate",()=>{if(k===MACT&&MPLAY&&!e.looped&&a.duration&&a.duration-a.currentTime<MUS_FADE+0.5){e.looped=true;musPlay(MSRC,true)}})}
    setInterval(musTick,200);
  }catch(err){ACX=null}
}
function musPlay(src,again){
  if(!ACX||!src||(!again&&src===MSRC))return;MSRC=src;
  const t=ACX.currentTime,o=MEL[MACT],nx=(MACT+1)%2,n=MEL[nx];
  if(o){o.g.gain.cancelScheduledValues(t);o.g.gain.setValueAtTime(o.g.gain.value,t);o.g.gain.linearRampToValueAtTime(0,t+MUS_FADE);setTimeout(()=>{if(MEL[MACT]!==o)o.a.pause()},MUS_FADE*1000+200)}
  n.looped=false;n.a.src=MROOT+src+".mp3";n.a.currentTime=0;
  n.g.gain.cancelScheduledValues(t);n.g.gain.setValueAtTime(0,t);n.g.gain.linearRampToValueAtTime(1,t+MUS_FADE);
  if(MPLAY)n.a.play().catch(()=>{});MACT=nx;
}
function musTick(){
  if(!ACX)return;const on=VO.on&&!VO.paused;
  if(on!==MPLAY){MPLAY=on;if(on){ACX.resume&&ACX.resume();const e=MEL[MACT];if(e)e.a.play().catch(()=>{})}else MEL.forEach(e=>e.a.pause())}
  if(!on)return;
  const set=musSetFor(step);if(set)musPlay(set[((STEPS[step]&&STEPS[step].ci)||0)%set.length]);
  const id=stepKey(step),qm=/^(e\d\d)-(.+)$/.exec(id),q=qm?((MUSJ.quiet||{})[qm[1]]||[]).includes(qm[2]):((MUSJ.quiet||{})[MKEY]||[]).includes(id);
  const L=q?0:((VO.rec&&!audio.paused)||(!VO.rec&&synth&&synth.speaking))?MUS_VOICE:MUS_GAP;
  if(L!==MLVL){MLVL=L;MDUCK.gain.setTargetAtTime(L,ACX.currentTime,L<MUS_GAP?0.25:0.7)}
}
function playNarr(){musInit();if(!VO.rec&&!VO.voice)return;stop();
  if(VO.on&&VO.paused&&VO.gap){VO.paused=false;VO.gap=false;setVBtn();stepDone(VO.token,true);return}
  if(VO.on&&VO.paused){if(VO.rec&&stepAudio(step)&&audio.src&&audio.currentTime>0){VO.paused=false;const tk=VO.token;audio.play().catch(()=>recFail(tk));setVBtn();return}speakFrom(VO.idx);return}
  if(VO.on&&!VO.paused){pauseNarr();return}
  startStep()}
function pauseNarr(){VO.paused=true;if(VO.rec){try{audio.pause()}catch(e){}}else{VO.token++;if(synth)synth.cancel()}setVBtn()}
function stopNarr(){VO.on=false;VO.paused=false;VO.token++;VO.idx=0;VO.boundary=0;haltOut();setSub("");if(FOCUS||SPTS.length)setViewAnimated(()=>{FOCUS=null;SPTS=[]});VO.sents=stepSents(step);updProgress();setVBtn()}
function setVBtn(){if("mediaSession" in navigator){try{navigator.mediaSession.playbackState=VO.on?(VO.paused?"paused":"playing"):"none"}catch(e){}}const b=$("vplay");b.innerHTML=VO.on&&!VO.paused?'❚❚<span class="pl"> Παύση</span>':'▶<span class="pl"> '+(VO.on?"Συνέχεια":"Αφήγηση")+'</span>';b.setAttribute("aria-label",VO.on&&!VO.paused?"Παύση αφήγησης":"Έναρξη αφήγησης")}
function narrStepChanged(){if(VO.auto)return;const was=VO.on&&!VO.paused;VO.token++;haltOut();VO.on=false;VO.paused=false;VO.idx=0;setSub("");VO.sents=stepSents(step);updProgress();setVBtn();
  if(was){VO.on=true;const tk=VO.token;setTimeout(()=>{if(tk===VO.token&&VO.on&&!VO.paused)startStep()},0)}}
function docMode(on){
  VO.doc=on;$("docbtn").textContent=on?"Έξοδος ντοκιμαντέρ":"Λειτουργία Ντοκιμαντέρ";$("docbtn").setAttribute("aria-pressed",on);
  if(on){app.classList.add("present","doc");VO.cont=true;$("vcont").checked=true;VO.subs=true;$("vsubs").checked=true;
    try{if(document.documentElement.requestFullscreen&&!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>{})}catch(e){}
    requestAnimationFrame(()=>{drawTL();draw();if(!VO.on)playNarr()})}
  else{app.classList.remove("present","doc");stopNarr();try{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}catch(e){}requestAnimationFrame(()=>{drawTL();draw()})}
}
$("vplay").onclick=playNarr;
$("vstop").onclick=stopNarr;
$("vreplay").onclick=()=>{stop();VO.sents=stepSents(step);VO.on=true;speakFrom(0)};
$("vrate").onchange=e=>{VO.rate=+e.target.value;audio.playbackRate=VO.rate;updProgress();if(!VO.rec&&VO.on&&!VO.paused)speakFrom(VO.idx)};
$("vvol").oninput=e=>{VO.vol=+e.target.value;audio.volume=VO.vol};
$("vvol").onchange=()=>{if(!VO.rec&&VO.on&&!VO.paused)speakFrom(VO.idx)};
$("vcont").onchange=e=>{VO.cont=e.target.checked};
$("vsubs").onchange=e=>{VO.subs=e.target.checked;setSub(VO.subs&&VO.on?VO.sents[VO.idx]:"")};
$("docbtn").onclick=()=>docMode(!VO.doc);
$("vlevel").onchange=e=>{VO.level=e.target.value==="long"?"long":"short";const was=VO.on&&!VO.paused;VO.token++;haltOut();VO.idx=0;VO.boundary=0;VO.sents=stepSents(step);if(was){speakFrom(0)}else{VO.on=false;VO.paused=false;setSub("")}updProgress();setVBtn()};
{let lv="long";try{const q=new URLSearchParams(location.search).get("a");if(q==="long"||q==="short")lv=q}catch(e){}if(lv==="long"){VO.level="long";$("vlevel").value="long"}}
fillVoices();if(synth){if("onvoiceschanged" in synth)synth.addEventListener("voiceschanged",fillVoices);setTimeout(fillVoices,800);setTimeout(fillVoices,2500)}
if("mediaSession" in navigator){
   const handlers={play:()=>{if(!VO.on||VO.paused)playNarr()},pause:()=>{if(VO.on&&!VO.paused)pauseNarr()},stop:stopNarr,nexttrack:()=>{if(step<STEPS.length-1)go(step+1,true)},previoustrack:()=>{if(step>0)go(step-1,true)}};
   Object.entries(handlers).forEach(([action,fn])=>{try{navigator.mediaSession.setActionHandler(action,fn)}catch(e){}});
 }
 document.addEventListener("visibilitychange",()=>{
   if(anim){cancelAnimationFrame(anim);anim=null;year=STEPS[step].y}
   if(TW)TW=null;
   if(!document.hidden){render();if(VO.on&&VO.rec&&stepAudio(step)){const a=stepAudio(step);if(audio.src.endsWith(a.src)){let j=0;while(j+1<a.t.length-1&&a.t[j+1]<=audio.currentTime+0.05)j++;VO.idx=j;setSub(VO.sents[j]);sentFocus(j)}}updProgress()}
 });
 window.addEventListener("beforeunload",haltOut);

/* ---------- χειροκίνητο ζουμ ---------- */
$("zin").onclick=()=>setViewAnimated(()=>{USER.z=Math.min(10,USER.z*1.6);USER.touched=true});
$("zout").onclick=()=>setViewAnimated(()=>{USER.z=Math.max(.5,USER.z/1.6);USER.touched=true});
$("zreset").onclick=()=>setViewAnimated(()=>{resetUser()});
fig.addEventListener("wheel",e=>{e.preventDefault();TW=null;USER.z=Math.max(.5,Math.min(10,USER.z*(e.deltaY<0?1.2:1/1.2)));USER.touched=true;draw()},{passive:false});
{let drag=null,moved=false;
 svg.addEventListener("pointerdown",e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY};moved=false});
 svg.addEventListener("pointermove",e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!moved&&Math.hypot(dx,dy)<5)return;
   if(!moved){moved=true;try{svg.setPointerCapture(e.pointerId)}catch(_){};svg.classList.add("panning")}
   TW=null;USER.dx-=dx/(K*CO);USER.dy+=dy/K;USER.touched=true;drag={x:e.clientX,y:e.clientY};draw()});
 const end=()=>{drag=null;svg.classList.remove("panning")};
 svg.addEventListener("pointerup",end);svg.addEventListener("pointercancel",end);
 svg.addEventListener("click",e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false}},true);
}

/* ---------- εκκίνηση ---------- */
buildRegBar();buildRail();
function fromHash(){const h=decodeURIComponent(location.hash.slice(1));if(!h)return false;let s=stepOfId(h);
  if(s<0&&/^r-/.test(h)&&RINTRO[h.slice(2)]){FILTER=[h.slice(2)];buildSteps();buildRegBar();buildRail();s=stepOfId(h)}
  if(s<0&&FILTER.length){FILTER=[];buildSteps();buildRegBar();buildRail();s=stepOfId(h)}
  if(s>=0&&s!==step){stop();go(s,true);return true}return false}
window.addEventListener("hashchange",fromHash);
year=STEPS[0].y;VO.sents=stepSents(0);updProgress();setVBtn();
if(!fromHash())render();
window.__mea={get STEPS(){return STEPS},E,VO,stepSents,go,setFilter,get FILTER(){return FILTER},CITIES,G,get year(){return year},placesIn,USER,END,START,get step(){return step},get lastB(){return lastB},get FOCUS(){return FOCUS},get SPTS(){return SPTS},audio,AT,get MUS(){return[MSRC,MLVL,MPLAY]}};
}
