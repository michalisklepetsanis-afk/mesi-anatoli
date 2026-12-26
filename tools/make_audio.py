#!/usr/bin/env python3
"""
Παραγωγή της ηχογραφημένης αφήγησης ενός επεισοδίου με τη φωνή «Νέστορας».

Τι κάνει:
  - διαβάζει το  <επεισόδιο>/narration.json  (προτάσεις ανά βήμα, ίδιες με της σελίδας)·
  - φτιάχνει ένα MP3 ανά βήμα:  audio/short/<id>.mp3, audio/long/<id>.mp3, audio/reg/r-<περιοχή>.mp3·
  - μετρά πότε αρχίζει κάθε πρόταση και γράφει το  audio/timings.js  (για υπότιτλους και ζουμ).

Προϋποθέσεις (μία φορά):
  Windows:  py -m pip install edge-tts
  Mac/Linux: python3 -m pip install edge-tts

Χρήση (από τον φάκελο του αποθετηρίου):
  Windows:  py tools\\make_audio.py e01
  Mac/Linux: python3 tools/make_audio.py e01

Αν διακοπεί, ξανατρέξ' το: κρατά ό,τι έχει ήδη γίνει και φτιάχνει μόνο τα υπόλοιπα
ή όσα βήματα άλλαξαν κείμενο.
"""
import asyncio, hashlib, json, os, sys, time

VOICE = "el-GR-NestorasNeural"
RATE = "+0%"          # ταχύτητα σύνθεσης· η σελίδα έχει και δικό της ρυθμιστή
PARALLEL = 2          # πόσες προτάσεις ζητούνται ταυτόχρονα (λίγες, για να μη μας κόβει η υπηρεσία)
RETRIES = 8

# ---------- λεξικό προφοράς (tools/profora.json) ----------
# Αλλάζει μόνο το κείμενο που διαβάζει ο Νέστορας· οι υπότιτλοι (narration.json) μένουν ίδιοι.
import re
_PROF = []
_pp = os.path.join(os.path.dirname(os.path.abspath(__file__)), "profora.json")
if os.path.exists(_pp):
    _PROF = [(re.compile(a), b) for a, b in json.load(open(_pp, encoding="utf-8"))["rules"]]

def speak(s: str) -> str:
    for rx, rep in _PROF:
        s = rx.sub(rep, s)
    return s

try:
    import edge_tts
except ImportError:
    sys.exit("Λείπει το edge-tts. Τρέξε πρώτα:  py -m pip install edge-tts   (ή python3 -m pip install edge-tts)")

# ---------- διάρκεια MP3 από τα frames ----------
BR = {  # kbps
    (1, 3): [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
    (2, 3): [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
}
SR = {1: [44100, 48000, 32000], 2: [22050, 24000, 16000], 25: [11025, 12000, 8000]}

def mp3_seconds(b: bytes) -> float:
    i, n, total = 0, len(b), 0.0
    if b[:3] == b"ID3" and n > 10:
        size = (b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]
        i = 10 + size
    while i + 4 <= n:
        if b[i] != 0xFF or (b[i + 1] & 0xE0) != 0xE0:
            i += 1
            continue
        vb = (b[i + 1] >> 3) & 3
        layer = (b[i + 1] >> 1) & 3
        bri = (b[i + 2] >> 4) & 15
        sri = (b[i + 2] >> 2) & 3
        pad = (b[i + 2] >> 1) & 1
        if vb == 1 or layer != 1 or bri in (0, 15) or sri == 3:   # μόνο Layer III
            i += 1
            continue
        ver = {3: 1, 2: 2, 0: 25}[vb]
        sr = SR[ver][sri]
        kbps = BR[(1 if ver == 1 else 2, 3)][bri]
        spf = 1152 if ver == 1 else 576
        flen = (144 if ver == 1 else 72) * kbps * 1000 // sr + pad
        if flen < 4:
            i += 1
            continue
        total += spf / sr
        i += flen
    return total

# ---------- σύνθεση ----------
async def tts(text: str) -> bytes:
    last = None
    for k in range(RETRIES):
        try:
            data = bytearray()
            async for ch in edge_tts.Communicate(text, VOICE, rate=RATE).stream():
                if ch["type"] == "audio":
                    data += ch["data"]
            if data:
                return bytes(data)
            last = RuntimeError("κενός ήχος")
        except Exception as e:  # δίκτυο κ.λπ.
            last = e
        await asyncio.sleep(min(90, 3 * 2 ** k))  # 3, 6, 12, 24, 48, 90… δευτ.
    raise RuntimeError(f"Αποτυχία σύνθεσης μετά από {RETRIES} προσπάθειες: {last}\nΚείμενο: {text[:80]}…")

async def build_step(sem, sents):
    async def one(s):
        async with sem:
            return await tts(speak(s))
    parts = await asyncio.gather(*(one(s) for s in sents))
    starts, t = [], 0.0
    for p in parts:
        starts.append(round(t, 3))
        t += mp3_seconds(p)
    starts.append(round(t, 3))
    return b"".join(parts), starts

def h(sents):
    # hash από το κείμενο ομιλίας: όταν το λεξικό δεν αλλάζει μια ενότητα, το hash μένει ίδιο και δεν ξαναγράφεται
    return hashlib.sha1(("\n".join(speak(x) for x in sents) + VOICE + RATE).encode("utf-8")).hexdigest()[:16]

async def main(ep_dir):
    nj = os.path.join(ep_dir, "narration.json")
    if not os.path.exists(nj):
        sys.exit(f"Δεν βρέθηκε το {nj}. Τρέξε το σενάριο από τον φάκελο του αποθετηρίου, π.χ.  py tools\\make_audio.py e01")
    narr = json.load(open(nj, encoding="utf-8"))
    adir = os.path.join(ep_dir, "audio")
    cache_p = os.path.join(adir, "timings.json")
    cache = json.load(open(cache_p, encoding="utf-8")) if os.path.exists(cache_p) else {}
    jobs = []
    for grp in ("short", "long", "reg"):
        for key, sents in narr.get(grp, {}).items():
            fn = os.path.join(adir, grp, (f"r-{key}" if grp == "reg" else key) + ".mp3")
            jobs.append((grp, key, sents, fn))
    todo = [j for j in jobs if not (os.path.exists(j[3]) and cache.get(j[0], {}).get(j[1], {}).get("h") == h(j[2]))]
    print(f"Βήματα: {len(jobs)} · ήδη έτοιμα: {len(jobs) - len(todo)} · για παραγωγή: {len(todo)}")
    sem = asyncio.Semaphore(PARALLEL)
    t0 = time.time()
    for n, (grp, key, sents, fn) in enumerate(todo, 1):
        os.makedirs(os.path.dirname(fn), exist_ok=True)
        data, starts = await build_step(sem, sents)
        with open(fn, "wb") as f:
            f.write(data)
        cache.setdefault(grp, {})[key] = {"h": h(sents), "t": starts}
        with open(cache_p, "w", encoding="utf-8") as f:
            json.dump(cache, f, ensure_ascii=False)
        print(f"[{n}/{len(todo)}] {grp}/{key}: {len(sents)} προτάσεις, {starts[-1]:.1f} δευτ.")
    # timings.js μόνο για όσα υπάρχουν στο narration.json
    out = {g: {k: cache[g][k]["t"] for k in narr.get(g, {}) if k in cache.get(g, {})} for g in ("short", "long", "reg")}
    with open(os.path.join(adir, "timings.js"), "w", encoding="utf-8") as f:
        f.write("/* Παράγεται από το tools/make_audio.py · χρόνοι έναρξης κάθε πρότασης (δευτ.), τελευταίος = συνολική διάρκεια */\n")
        f.write("window.AUDIO_T=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    tot = {g: sum(v[-1] for v in out[g].values()) for g in out}
    print(f"\nΈτοιμο σε {time.time() - t0:.0f} δευτ.")
    print(f"Συνοπτική: {tot['short'] / 60:.1f} λεπτά · Αναλυτική: {tot['long'] / 60:.1f} λεπτά · Εισαγωγές περιοχών: {tot['reg'] / 60:.1f} λεπτά")
    print(f"Ανέβασε στο GitHub τον φάκελο {adir} (χωρίς το timings.json, που χρειάζεται μόνο εδώ).")

if __name__ == "__main__":
    ep = sys.argv[1] if len(sys.argv) > 1 else "e01"
    if sys.platform.startswith("win"):
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(main(ep))
