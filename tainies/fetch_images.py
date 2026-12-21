"""Κατεβάζει τις εικόνες των ταινιών από το Wikimedia Commons.

Διαβάζει τα tainies/eNN/media.json και το tainies/posters.json, ζητά από το API
του Commons μικρογραφία έως 1600 px και τη σώζει δίπλα στο αντίστοιχο media.json.
Ξαναελέγχει την άδεια κάθε εικόνας. Όσες υπάρχουν ήδη παραλείπονται.
Τρέχει από το workflow .github/workflows/tainies-images.yml.
"""
import json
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
    return l in OK or l.startswith("pdm") or l.startswith("cc by ")  # CC BY: η αναφορά υπάρχει στη λεζάντα


def jobs():
    for mj in sorted(ROOT.glob("e*/media.json")):
        media = json.loads(mj.read_text(encoding="utf-8"))
        for c in media["cards"]:
            for im in ([c["img"]] if c.get("img") else []) + c.get("more", []):
                yield mj.parent / im["file"], im["commons"]
    posters = json.loads((ROOT / "posters.json").read_text(encoding="utf-8"))
    for p in posters.values():
        yield ROOT / p["file"], p["commons"]


def main():
    missing, n = [], 0
    for dest, name in jobs():
        if dest.exists() and dest.stat().st_size > 0:
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        q = urllib.parse.urlencode({
            "action": "query", "format": "json", "prop": "imageinfo",
            "iiprop": "url|extmetadata", "iiextmetadatafilter": "LicenseShortName",
            "iiurlwidth": "1600", "titles": "File:" + name,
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
