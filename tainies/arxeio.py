"""Αρχειακά φιλμ για τις ταινίες (Wikimedia Commons).
python tainies/arxeio.py tiles : κατεβάζει κάθε φιλμ του arxeio.json και φτιάχνει φύλλα καρέ
                                 (ένα καρέ ανά 2″, 30 καρέ = 60″ ανά φύλλο) στο tainies/_fylla/.
python tainies/arxeio.py cut   : κόβει τα αποσπάσματα του arxeio_cuts.json σε MP4 (H.264, χωρίς ήχο)
                                 στο tainies/<επεισόδιο>/video/.
Ξαναελέγχει την άδεια κάθε αρχείου (κοινό κτήμα, CC0, CC BY, CC BY-SA)."""
import json, pathlib, subprocess, sys, time, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parent
UA = "mesi-anatoli-films/1.0 (https://github.com/michalisklepetsanis-afk/mesi-anatoli; educational, non-commercial)"
API = "https://commons.wikimedia.org/w/api.php"
TMP = pathlib.Path("/tmp/arx"); TMP.mkdir(exist_ok=True)

def get(url, dest=None, tries=6):
    wait = 10
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=300) as r:
                data = r.read()
            if dest: dest.write_bytes(data)
            return data
        except Exception as e:
            print(f"  προσπάθεια {i + 1} απέτυχε: {e}; αναμονή {wait}s", flush=True); time.sleep(wait); wait *= 2
    raise RuntimeError("απέτυχε: " + url)

def ok(lic):
    l = lic.strip().lower()
    return l in ("public domain", "pd", "cc0", "no restrictions") or l.startswith(("pdm", "cc by ", "cc by-sa "))

def fetch(name):
    dest = TMP / (str(abs(hash(name))) + pathlib.Path(name).suffix)
    if dest.exists(): return dest
    q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata",
                                "iiextmetadatafilter": "LicenseShortName", "titles": "File:" + name})
    page = next(iter(json.loads(get(API + "?" + q))["query"]["pages"].values()))
    ii = page["imageinfo"][0]; lic = ii["extmetadata"]["LicenseShortName"]["value"]
    if not ok(lic): raise RuntimeError("άδεια " + lic)
    print("λήψη", name, "·", lic, flush=True); get(ii["url"], dest); time.sleep(2)
    return dest

def name_step(v):
    # τιμή: «όνομα αρχείου» (ένα καρέ ανά 2″) ή {"f": όνομα, "step": δευτερόλεπτα ανά καρέ}
    return (v["f"], int(v.get("step", 2))) if isinstance(v, dict) else (v, 2)

def tiles():
    out = ROOT / "_fylla"; out.mkdir(exist_ok=True)
    # Τα φύλλα των φιλμ που έχουν ήδη κοπεί δεν χρειάζονται πια: σβήνονται για να μη πιάνουν χώρο.
    cuts = json.loads((ROOT / "arxeio_cuts.json").read_text(encoding="utf-8"))
    for f in {c["film"] for c in cuts}:
        for p in out.glob(f + "_*.jpg"): p.unlink()
    for key, v in json.loads((ROOT / "arxeio.json").read_text(encoding="utf-8")).items():
        if key in {c["film"] for c in cuts} or list(out.glob(key + "_*.jpg")): continue
        name, step = name_step(v)
        try: src = fetch(name)
        except Exception as e: print("ΠΑΡΑΛΕΙΨΗ", key, e); continue
        # όνομα φύλλου: key_NN.jpg (2″) ή key_s<step>_NN.jpg· καρέ j του φύλλου n: t = (n-1)·30·step + j·step
        pat = key + ("_%02d.jpg" if step == 2 else "_s%d_%%02d.jpg" % step)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vf", "fps=1/%d,scale=200:-2,tile=6x5" % step,
                        "-q:v", "5", str(out / pat)], check=False)
        print("φύλλα", key, len(list(out.glob(key + "_*.jpg"))), flush=True)

def cut():
    films = json.loads((ROOT / "arxeio.json").read_text(encoding="utf-8"))
    for c in json.loads((ROOT / "arxeio_cuts.json").read_text(encoding="utf-8")):
        dest = ROOT / c["out"]
        if dest.exists() and dest.stat().st_size > 0: continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        src = fetch(name_step(films[c["film"]])[0])
        vf = "scale='min(960,iw)':-2,setsar=1"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(c["t0"]), "-i", str(src), "-t", str(c["t1"] - c["t0"]), "-an",
                        "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p",
                        "-movflags", "+faststart", str(dest)], check=True)
        print("ok", c["out"], flush=True)

if __name__ == "__main__":
    {"tiles": tiles, "cut": cut}[sys.argv[1]]()
