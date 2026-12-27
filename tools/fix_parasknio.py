"""Συνεχίζει την αφήγηση όταν η καρτέλα είναι στο παρασκήνιο (requestAnimationFrame σταματά)."""
import sys,re,pathlib
SN='/* παρασκήνιο: όταν η καρτέλα είναι κρυφή, το requestAnimationFrame σταματά· οι παύσεις της αφήγησης και η αλλαγή σκηνής συνεχίζουν με χρονόμετρο */\nsetInterval(()=>{if(!document.hidden||cur<0||!playing)return;try{const s=SC[cur];holdTick(s);musTick(s);if(!s.au){const t=typeof sceneTime==="function"?sceneTime(s):(performance.now()-sceneT0)/1000;if(t>=s.dur)next()}}catch(e){}},200);\n'
files=sys.argv[1:] or [str(x) for x in pathlib.Path('.').rglob('index.html') if 'function holdTick' in x.read_text(encoding='utf-8')]
for f in files:
    s=open(f,encoding='utf-8').read()
    if 'παρασκήνιο: όταν η καρτέλα' in s: print('skip',f);continue
    i=s.rfind('\nrequestAnimationFrame(tick);')
    assert i>0,f
    s=s[:i+1]+SN+s[i+1:]
    open(f,'w',encoding='utf-8').write(s);print('fixed',f)
print('ok')
