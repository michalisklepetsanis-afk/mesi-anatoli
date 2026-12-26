# Παύσεις αφήγησης για τις ταινίες επεισοδίων (tainies/eXX) και περιοχών (tainies/perioxes/*): ίδιοι κανόνες με τις 8 ταινίες.
import sys
for p in sys.argv[1:]:
    h=open(p,encoding="utf-8").read()
    if "function holdTick" in h:print("ήδη",p);continue
    def R(a,b,n=1):
        global h
        assert h.count(a)==n,(p,a,h.count(a));h=h.replace(a,b)
    R('const QUOTE_DUR=9,CH_DUR=5,TITLE_DUR=6,GAP=0.6;',
      'const PZ=new URLSearchParams(location.search).get("pz")==="0"?0:1; /* ?pz=0: χωρίς τις παύσεις, για σύγκριση */\nconst P_SENT=0.45,P_CUT=1.1,QUOTE_DUR=9,CH_DUR=PZ?6.5:5,TITLE_DUR=6,GAP=PZ?2.0:0.6;')
    R('function retime(){let t=0;for(const s of SC){s.e0=t;s.ed=s.au?s.dur/RATE:s.dur;t+=s.ed}}',
'''function pzList(tim){const a=[];if(!PZ||!tim||tim.length<3)return a;let last=0;
  for(let k=1;k<tim.length-1;k++){const st=tim[k],cut=st-last>=7;if(cut)last=st;a.push({t:st,p:cut?P_CUT:P_SENT})}return a}
const pzBefore=(s,t)=>(s.pz||[]).reduce((a,x)=>a+(x.t<=t?x.p:0),0);
function retime(){let t=0;for(const s of SC){s.e0=t;s.ed=s.au?s.dur/RATE+pzBefore(s,1e9):s.dur;t+=s.ed}}''')
    R('off:c.aoff?c.aoff[l]:0,sent:NARR[l][c.id],tim:TIM[l][c.id]});',
      'off:c.aoff?c.aoff[l]:0,sent:NARR[l][c.id],tim:TIM[l][c.id],pz:pzList(TIM[l][c.id])});')
    R('const d=build(l).reduce((a,s)=>a+s.dur,0)','const d=build(l).reduce((a,s)=>a+s.dur+pzBefore(s,1e9),0)')
    R('showStill(L,SRC(sh.im),sh.preset,(sh.t1-t)/RATE+1.3)','showStill(L,SRC(sh.im),sh.preset,(sh.t1-t)/RATE+1.3+pzBefore(s,sh.t1-.01)-pzBefore(s,t))')
    R('let lastSub="";','''let lastSub="",HOLD=null;
function holdTick(s){
  if(!PZ||!s||!s.au||!s.pz||!s.pz.length||!playing)return;const now=performance.now();
  if(HOLD){if(now>=HOLD.until){HOLD=null;audio.play().catch(()=>{})}return}
  const at=audio.currentTime-(s.off||0);
  while(s.pz[s.pk]&&at>s.pz[s.pk].t+0.15)s.pk++;const x=s.pz[s.pk];if(x&&at>=x.t-0.04){audio.pause();HOLD={until:now+x.p*1000,p:x.p,t0:now};s.pk++}
}
const holdEl=()=>HOLD?Math.min(HOLD.p,((playing?performance.now():HOLD.frozen)-HOLD.t0)/1000):0;''')
    R('  const s=SC[cur];const t=s.au?','  const s=SC[cur];holdTick(s);const t=s.au?')
    R('const g=s.e0+Math.min(s.au?t/RATE:t,s.ed);',
      'const g=s.e0+Math.min(s.au?t/RATE+pzBefore(s,t-0.05)+(HOLD?holdEl()-HOLD.p:0):t,s.ed);')
    R('cur=i;const s=SC[i];audio.pause();render(i);',
      'cur=i;const s=SC[i];audio.pause();HOLD=null;if(s.pz){s.pk=s.pz.findIndex(x=>x.t>offset+0.05);if(s.pk<0)s.pk=s.pz.length}render(i);')
    R('  if(s.au){p?audio.play().catch(()=>{}):audio.pause()}\n  else{',
      '  if(s.au){if(HOLD){if(p){const left=HOLD.until-HOLD.frozen;HOLD.t0+=performance.now()-HOLD.frozen;HOLD.until=performance.now()+left}else HOLD.frozen=performance.now()}else p?audio.play().catch(()=>{}):audio.pause()}\n  else{')
    R('go(i,SC[i].au?Math.max(0,(g-SC[i].e0)*RATE):0)}',
      'const s=SC[i];if(!s.au){go(i,0);return}let x=g-s.e0,t=x*RATE;for(const z of s.pz||[]){if(z.t/RATE+pzBefore(s,z.t-0.01)>=x)break;t=Math.max(z.t,(x-pzBefore(s,z.t))*RATE)}go(i,Math.max(0,t))}')
    R('if(s.au){audio.src=s.au;audio.currentTime=(s.off||0)+offset;',
      'if(s.au){audio.src=s.au;audio.currentTime=(s.off||0)+offset;{const w=(s.off||0)+offset;if(w>0)audio.addEventListener("loadedmetadata",()=>{if(Math.abs(audio.currentTime-w)>0.5)audio.currentTime=w},{once:true})}')
    R('sent:NARR[l].intro,tim:TIM[l].intro});','sent:NARR[l].intro,tim:TIM[l].intro,pz:pzList(TIM[l].intro)});')
    open(p,"w",encoding="utf-8").write(h);print("ok",p)
