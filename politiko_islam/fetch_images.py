"""Κατεβάζει τις εικόνες της ταινίας «Πολιτικό Ισλάμ» από το Wikimedia Commons.
Διαβάζει το politiko_islam/media.json, ζητά μικρογραφία έως 1600 px και τη σώζει στο politiko_islam/img/.
Ξαναελέγχει την άδεια: κοινό κτήμα, CC0, CC BY, CC BY-SA (ο δημιουργός φαίνεται στη λεζάντα).
Όσες υπάρχουν ήδη παραλείπονται. Τρέχει από το workflow .github/workflows/politiko_islam.yml.
"""
import json, pathlib, sys, time, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parent
UA = "mesi-anatoli-politiko_islam/1.0 (https://github.com/michalisklepetsanis-afk/mesi-anatoli; educational, non-commercial)"
API = "https://commons.wikimedia.org/w/api.php"

def get(url, tries=6):
    wait = 10
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                return r.read()
        except Exception as e:
            print(f"  προσπάθεια {i + 1} απέτυχε: {e}; αναμονή {wait}s", flush=True); time.sleep(wait); wait *= 2
    raise RuntimeError("απέτυχε: " + url)

def licence_ok(lic):
    l = lic.strip().lower()
    return l in ("public domain", "pd", "cc0", "no restrictions") or l.startswith("pdm") or l.startswith("cc by ") or l.startswith("cc by-sa ")

def main():
    media = json.loads((ROOT / "media.json").read_text(encoding="utf-8"))
    missing, n = [], 0
    for c in media["cards"]:
        for im in c["imgs"]:
            if not im["file"].startswith("img/"):
                continue  # επαναχρησιμοποιούμενη εικόνα του site
            dest = ROOT / im["file"]
            if dest.exists() and dest.stat().st_size > 0:
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata",
                                        "iiextmetadatafilter": "LicenseShortName", "iiurlwidth": "1600", "titles": "File:" + im["commons"]})
            page = next(iter(json.loads(get(API + "?" + q))["query"]["pages"].values()))
            if "imageinfo" not in page:
                print("ΔΕΝ ΒΡΕΘΗΚΕ:", im["commons"]); missing.append(im["commons"]); continue
            ii = page["imageinfo"][0]
            lic = ii.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "")
            if not licence_ok(lic):
                print("ΑΔΕΙΑ ΔΙΑΦΟΡΕΤΙΚΗ (" + lic + "), παραλείπεται:", im["commons"]); missing.append(im["commons"]); continue
            dest.write_bytes(get(ii.get("thumburl") or ii["url"]))
            n += 1; print("ok", dest.relative_to(ROOT), "·", lic, flush=True); time.sleep(1.5)
    print(f"νέες εικόνες: {n} · χωρίς εικόνα: {len(missing)}")
    for m in missing: print("  -", m)

if __name__ == "__main__":
    main(); sys.exit(0)
