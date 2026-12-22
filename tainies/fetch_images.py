"""Κατεβάζει τις εικόνες των ταινιών από το Wikimedia Commons.

Διαβάζει τα tainies/eNN/media.json και το tainies/posters.json, ζητά από το API
του Commons μικρογραφία έως 1600 px και τη σώζει δίπλα στο αντίστοιχο media.json.
Ξαναελέγχει την άδεια κάθε εικόνας. Όσες υπάρχουν ήδη παραλείπονται.
Συμπληρώνει όπου λείπουν τον δημιουργό και την άδεια στα media.json
(και στα tainies/perioxes/*/media.json).
Τρέχει από το workflow .github/workflows/tainies-images.yml.
"""
import html
import json
import re
import pathlib
import sys
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
UA = "mesi-anatoli-films/1.0 (https://github.com/michalisklepetsanis-afk/mesi-anatoli; educational, non-commercial)"
API = "https://commons.wikimedia.org/w/api.php"
OK = ("public domain", "pd", "cc0", "no restrictions", "pdm", "pdm-owner", "public domain mark")


def get(url, tries=6):
    wait = 10
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:
            print(f"  προσπάθεια {i + 1} απέτυχε: {e}; αναμονή {wait}s", flush=True)
            time.sleep(wait)
            wait *= 2
    raise RuntimeError("απέτυχε: " + url)


def licence_ok(lic):
    l = lic.strip().lower()
    # CC BY / CC BY-SA / FAL: η αναφορά δημιουργού και άδειας υπάρχει στη λεζάντα και στους τίτλους τέλους
    return l in OK or l.startswith("pdm") or l.startswith("cc by ") or l.startswith("cc by-sa ") or l.startswith("fal")


def clean_artist(v):
    v = html.unescape(re.sub(r"<span[^>]*display:\s*none[^>]*>.*?</span>", "", v or "", flags=re.S))
    v = re.sub(r"\(\s*talk[^)]*\)", "", re.sub(r"<[^>]+>", " ", v))
    v = re.sub(r"\s+", " ", v).strip(" ;,·")
    if not v or v.lower().startswith("unknown"):
        return "Άγνωστος δημιουργός"
    return v[:120]


def lic_gr(lic):
    l = lic.strip().lower()
    if l in ("public domain", "pd") or l.startswith("pdm"):
        return "Κοινό κτήμα"
    if l == "fal":
        return "FAL (Free Art License)"
    return lic.strip()


def media_files():
    return sorted(ROOT.glob("e*/media.json")) + sorted(ROOT.glob("perioxes/*/media.json"))


def jobs():
    for mj in sorted(ROOT.glob("e*/media.json")):
        media = json.loads(mj.read_text(encoding="utf-8"))
        for c in media["cards"]:
            for im in ([c["img"]] if c.get("img") else []) + c.get("more", []):
                yield mj.parent / im["file"], im["commons"]
    posters = json.loads((ROOT / "posters.json").read_text(encoding="utf-8"))
    for p in posters.values():
        yield ROOT / p["file"], p["commons"]


def meta(names):
    out = {}
    names = sorted(set(names))
    for i in range(0, len(names), 40):
        q = urllib.parse.urlencode({
            "action": "query", "format": "json", "formatversion": "2", "prop": "imageinfo",
            "iiprop": "extmetadata", "iiextmetadatafilter": "LicenseShortName|Artist",
            "titles": "|".join("File:" + n for n in names[i:i + 40]),
        })
        data = json.loads(get(API + "?" + q))
        norm = {x["to"]: x["from"] for x in data["query"].get("normalized", [])}
        for p in data["query"]["pages"]:
            if "imageinfo" not in p:
                continue
            em = p["imageinfo"][0].get("extmetadata", {})
            t = norm.get(p["title"], p["title"])[5:]
            out[t] = (clean_artist(em.get("Artist", {}).get("value", "")), lic_gr(em.get("LicenseShortName", {}).get("value", "")))
        time.sleep(1)
    return out


def fill_credits():
    files = media_files()
    need = set()
    for mj in files:
        m = json.loads(mj.read_text(encoding="utf-8"))
        for c in m["cards"]:
            for im in ([c["img"]] if c.get("img") else []) + c.get("more", []):
                if not im.get("creator") or not im.get("license"):
                    need.add(im["commons"])
    if not need:
        return
    M = meta(need)
    for mj in files:
        m = json.loads(mj.read_text(encoding="utf-8"))
        ch = False
        for c in m["cards"]:
            for im in ([c["img"]] if c.get("img") else []) + c.get("more", []):
                if im["commons"] in M:
                    cr, lic = M[im["commons"]]
                    if not im.get("creator"):
                        im["creator"] = cr
                        ch = True
                    if not im.get("license"):
                        im["license"] = lic
                        ch = True
        if ch:
            mj.write_text(json.dumps(m, ensure_ascii=False, indent=1 if mj.parent.name.startswith("e") else None), encoding="utf-8")
            print("στοιχεία δημιουργού/άδειας:", mj.relative_to(ROOT))


def main():
    fill_credits()
    missing, n = [], 0
    for dest, name in jobs():
        if dest.exists() and dest.stat().st_size > 0:
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        q = urllib.parse.urlencode({
            "action": "query", "format": "json", "prop": "imageinfo",
            "iiprop": "url|extmetadata", "iiextmetadatafilter": "LicenseShortName",
            "iiurlwidth": "1280", "titles": "File:" + name,
        })
        info = json.loads(get(API + "?" + q))
        page = next(iter(info["query"]["pages"].values()))
        if "imageinfo" not in page:
            print("ΔΕΝ ΒΡΕΘΗΚΕ:", name)
            missing.append(name)
            continue
        ii = page["imageinfo"][0]
        lic = ii.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "")
        if not licence_ok(lic):
            print("ΑΔΕΙΑ ΔΙΑΦΟΡΕΤΙΚΗ (" + lic + "), παραλείπεται:", name)
            missing.append(name)
            continue
        dest.write_bytes(get(ii.get("thumburl") or ii["url"]))
        n += 1
        print("ok", dest.relative_to(ROOT), "·", lic, flush=True)
        time.sleep(1.5)
    print(f"νέες εικόνες: {n} · χωρίς εικόνα: {len(missing)}")
    for m in missing:
        print("  -", m)


if __name__ == "__main__":
    main()
    sys.exit(0)
