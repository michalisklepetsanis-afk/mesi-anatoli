"""Αντιγράφει στο mesi-anatoli τα αρχεία που ετοιμάστηκαν στο mesi-anatoli-2/staging (manifest.json: όνομα → διαδρομή)."""
import json, pathlib, urllib.request
BASE = "https://raw.githubusercontent.com/michalisklepetsanis-afk/mesi-anatoli-2/main/staging/"
ROOT = pathlib.Path(__file__).resolve().parent.parent
def get(n):
    with urllib.request.urlopen(BASE + urllib.request.quote(n), timeout=60) as r: return r.read()
man = json.loads(get("manifest.json"))
for n, p in man.items():
    data = get(n); json.loads(data)  # έλεγχος ότι είναι έγκυρο JSON
    (ROOT / p).write_bytes(data); print("ok", p)
