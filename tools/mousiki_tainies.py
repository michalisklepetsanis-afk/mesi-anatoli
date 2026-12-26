# Μουσική στις ταινίες επεισοδίων (tainies/eXX) και περιοχών (tainies/perioxes/*): κοινό mousiki/mousiki.json,
# κύριο κομμάτι + 1–2 συνοδευτικά που εναλλάσσονται ανά κεφάλαιο, χαμήλωμα κάτω από τη φωνή, σιωπή στις ενότητες quiet,
# κουμπί «♪ Μουσική» (Μ), ?m=0 χωρίς μουσική, αναφορά στους τίτλους τέλους.
import sys
for p in sys.argv[1:]:
    h=open(p,encoding="utf-8").read()
    if "function musInit" in h:print("ήδη",p);continue
    def R(a,b,n=1):
        global h
        assert h.count(a)==n,(p,a[:60],h.count(a));h=h.replace(a,b)
    R('<button id="bSubs"','<button id="bMus" aria-pressed="true" title="Μουσική (Μ)" hidden>♪ Μουσική</button>\n  <button id="bSubs"')
    R('/* ---------- playback ---------- */','''/* ---------- μουσική ---------- */
const MROOT=location.pathname.slice(0,location.pathname.indexOf("/tainies/")+1)+"mousiki/";
const MKEY=(()=>{const m=location.pathname.match(/\\/tainies\\/(?:perioxes\\/([a-z]+?)2?|(e\\d\\d))\\//);return m?(m[1]||m[2]):""})();
const MUSON=new URLSearchParams(location.search).get("m")!=="0",MUS_VOICE=0.22,MUS_GAP=0.45,MUS_CARD=0.7,MUS_FADE=2.5;
let MUSJ=null,MSET=null,ACX=null,MDUCK=null,MMASTER=null,MEL=[],MACT=-1,MSRC=null,MLVL=-1,MUSERON=true;
async function musLoad(){try{MUSJ=await fetch(MROOT+"mousiki.json").then(r=>r.json());const k=MUSJ.map[MKEY];MSET=k?MUSJ.sets[k]:null}catch(e){MSET=null}}
function musQuiet(c){if(!MUSJ||!c)return false;const q=MUSJ.quiet||{},m=/^(e\\d\\d)-(.+)$/.exec(c.id);return m?(q[m[1]]||[]).includes(m[2]):(q[MKEY]||[]).includes(c.id)}
function musInit(){
  if(ACX||!MUSON||!MSET)return;
  try{
    ACX=new (window.AudioContext||window.webkitAudioContext)();
    MMASTER=ACX.createGain();MMASTER.connect(ACX.destination);MDUCK=ACX.createGain();MDUCK.gain.value=0;MDUCK.connect(MMASTER);
    for(let k=0;k<2;k++){const a=new Audio();a.preload="auto";const g=ACX.createGain();g.gain.value=0;ACX.createMediaElementSource(a).connect(g);g.connect(MDUCK);
      const e={a,g,looped:false};MEL.push(e);
      a.addEventListener("timeupdate",()=>{if(k===MACT&&playing&&!e.looped&&a.duration&&a.duration-a.currentTime<MUS_FADE+0.5){e.looped=true;musPlay(MSRC,true)}})}
  }catch(err){ACX=null}
}
function musFor(s){if(!MSET||!s)return null;const n=MSET.length;
  if(s.k==="card")return MSET[s.c.ch%n];
  if(s.k==="chapter")return MSET[Math.max(0,M.chapters.indexOf(s.ch))%n];
  if(s.k==="quote")return MSRC||MSET[0];
  return MSET[0]}
function musPlay(src,again){
  if(!ACX||!src||(!again&&src===MSRC))return;MSRC=src;
  const t=ACX.currentTime,o=MEL[MACT],nx=(MACT+1)%2,n=MEL[nx];
  if(o){o.g.gain.cancelScheduledValues(t);o.g.gain.setValueAtTime(o.g.gain.value,t);o.g.gain.linearRampToValueAtTime(0,t+MUS_FADE);
    setTimeout(()=>{if(MEL[MACT]!==o)o.a.pause()},MUS_FADE*1000+200)}
  n.looped=false;n.a.src=MROOT+src+".mp3";n.a.currentTime=0;
  n.g.gain.cancelScheduledValues(t);n.g.gain.setValueAtTime(0,t);n.g.gain.linearRampToValueAtTime(1,t+MUS_FADE);
  if(playing)n.a.play().catch(()=>{});MACT=nx;
}
function musPause(p){if(!ACX)return;if(p){ACX.resume&&ACX.resume();const e=MEL[MACT];if(e)e.a.play().catch(()=>{})}else MEL.forEach(e=>e.a.pause())}
function musTick(s){
  if(!ACX||!s)return;let L=MUS_CARD;
  if(s.k==="card"||s.k==="intro")L=(s.k==="card"&&musQuiet(s.c))?0:(s.au&&!audio.paused)?MUS_VOICE:MUS_GAP;
  if(L!==MLVL){MLVL=L;MDUCK.gain.setTargetAtTime(L,ACX.currentTime,L<MUS_GAP?0.25:0.7)}
}
function musCredits(){if(!MSET)return"";const by={};for(const f of new Set(MSET)){const[a,n]=f.split("_");const nm=a==="ikoliks"?"ikoliks_aj":a;(by[nm]=by[nm]||[]).push(n)}
  const names=Object.keys(by);return`<h3>Μουσική</h3><p>${esc(names.join(", ").replace(/, ([^,]*)$/," και $1"))}, μέσω Pixabay · Άδεια Περιεχομένου Pixabay</p><p class="s">Κομμάτια αρ. ${esc(names.map(k=>by[k].join(", ")+" ("+k+")").join(" · "))}</p>`}
/* ---------- playback ---------- */''')
    R('  const s=SC[cur];holdTick(s);','  const s=SC[cur];holdTick(s);musTick(s);')
    R('render(i);lastSub="\\u0000";','render(i);musPlay(musFor(s));lastSub="\\u0000";')
    R('  document.querySelectorAll("#stage video").forEach(v=>p?v.play().catch(()=>{}):v.pause());\n',
      '  musPause(p);\n  document.querySelectorAll("#stage video").forEach(v=>p?v.play().catch(()=>{}):v.pause());\n')
    R('  playing=true;go(0);\n}','  musInit();if(ACX){$("bMus").hidden=false}\n  playing=true;go(0);\n}')
    R('$("bFull").onclick=','$("bMus").onclick=()=>{MUSERON=!MUSERON;if(MMASTER)MMASTER.gain.setTargetAtTime(MUSERON?1:0,ACX.currentTime,0.2);$("bMus").setAttribute("aria-pressed",MUSERON)};\n$("bFull").onclick=')
    R('else if(e.key==="y"||e.key==="Y"||e.key==="υ"||e.key==="Υ")$("bSubs").click()',
      'else if(e.key==="y"||e.key==="Y"||e.key==="υ"||e.key==="Υ")$("bSubs").click();else if("mMμΜ".includes(e.key))$("bMus").click()')
    R('  h+=`<h3>Αφήγηση</h3>','  h+=musCredits();\n  h+=`<h3>Αφήγηση</h3>')
    R('load().then(initMap)','load().then(()=>{musLoad();return initMap()})')
    open(p,"w",encoding="utf-8").write(h);print("ok",p)
