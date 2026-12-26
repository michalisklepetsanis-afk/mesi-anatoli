# Κουμπιά στον player των ταινιών (8 ντοκιμαντέρ, ταινίες επεισοδίων και περιοχών):
# «−10″» και «+10″» (Shift+← / Shift+→), «↺» επανάληψη της ενότητας (R).
import sys
for p in sys.argv[1:]:
    h=open(p,encoding="utf-8").read()
    if 'id="bRep"' in h:print("ήδη",p);continue
    def R(a,b,n=1):
        global h
        assert h.count(a)==n,(p,a[:60],h.count(a));h=h.replace(a,b)
    R('<button id="bPrev" title="Προηγούμενη σκηνή (←)">⏮</button>',
      '<button id="bPrev" title="Προηγούμενη σκηνή (←)">⏮</button><button id="bBack" title="10 δευτερόλεπτα πίσω (Shift+←)" aria-label="10 δευτερόλεπτα πίσω">−10″</button><button id="bRep" title="Ξανά από την αρχή της ενότητας (R)" aria-label="Επανάληψη ενότητας">↺</button><button id="bFwd" title="10 δευτερόλεπτα μπροστά (Shift+→)" aria-label="10 δευτερόλεπτα μπροστά">+10″</button>')
    i=h.index("const g=s.e0+");j=h.index(";",i)+1
    h=h[:j]+"GNOW=g;"+h[j:]
    R('$("bPrev").onclick=prev;','''let GNOW=0;const skip=d=>{const T=total();seekFrac(Math.max(0,Math.min(T-0.5,GNOW+d))/T)};
$("bPrev").onclick=prev;$("bBack").onclick=()=>skip(-10);$("bFwd").onclick=()=>skip(10);$("bRep").onclick=()=>go(cur,0);''')
    R('if(e.key===" "){e.preventDefault();setPlaying(!playing)}else if(e.key==="ArrowRight")next();else if(e.key==="ArrowLeft")prev();',
      'if(e.key===" "){e.preventDefault();setPlaying(!playing)}else if(e.shiftKey&&e.key==="ArrowRight")skip(10);else if(e.shiftKey&&e.key==="ArrowLeft")skip(-10);else if(e.key==="ArrowRight")next();else if(e.key==="ArrowLeft")prev();else if("rRρΡ".includes(e.key)&&!e.ctrlKey&&!e.metaKey)go(cur,0);')
    for a in ('#prog{flex:1;position:relative;height:22px;cursor:pointer;min-width:120px}','#prog{flex:1;position:relative;height:22px;cursor:pointer}'):
        if h.count(a)==1:h=h.replace(a,a+'#bBack,#bRep,#bFwd{padding:6px 7px!important}#bar{flex-wrap:wrap;row-gap:6px}#prog{flex-basis:100%;order:-1}body:not(.idle) #subs{bottom:max(11vh,150px)}#subs{transition:bottom .4s}');break
    else:raise SystemExit("prog "+p)
    open(p,"w",encoding="utf-8").write(h);print("ok",p)
