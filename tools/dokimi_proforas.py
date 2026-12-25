#!/usr/bin/env python3
"""Δοκιμή προφοράς του Νέστορα: κάθε όνομα σε τρεις εκδοχές (α: όπως τώρα, β: αγγλική γραφή, γ: προσαρμοσμένη ελληνική),
και δοκιμές για π.Χ., ό,τι και %. Βγάζει dokimi/dokimi_proforas.mp3 και dokimi/katalogos.txt."""
import asyncio, os, edge_tts
VOICE = "el-GR-NestorasNeural"
NAMES = [  # (α όπως τώρα, β αγγλικά, γ προσαρμοσμένα ελληνικά)
 ("Σαγίντ Κουτμπ", "Sayyid Qutb", "Σάγιντ Κούτουμπ"),
 ("Αμπουλ Άλα Μαουντουντί", "Abul Ala Maududi", "Αμπούλ Αλά Μαουντουντί"),
 ("Χασάν αλ-Μπάνα", "Hassan al-Banna", "Χασάν αλ Μπάννα"),
 ("Αμπντάλα Αζάμ", "Abdullah Azzam", "Αμπντουλλάχ Αζζάμ"),
 ("Χεζμπολάχ", "Hezbollah", "Χεζμπολλάχ"),
 ("Αμπού Μπακρ αλ-Μπαγκντάντι", "Abu Bakr al-Baghdadi", "Αμπού Μπάκρ αλ Μπαγκντάντι"),
 ("Ρασίντ Ρίντα", "Rashid Rida", "Ρασίντ Ρίντα"),
 ("Τζαμάλ αντ-Ντιν αλ-Αφγανί", "Jamal al-Din al-Afghani", "Τζαμάλ ελ Ντιν ελ Αφγανί"),
 ("Μοχάμαντ Αμπντούχ", "Muhammad Abduh", "Μοχάμμαντ Άμπντου"),
 ("Ιμπν Αμπντ αλ-Ουαχάμπ", "Ibn Abd al-Wahhab", "Ίμπν Άμπντ αλ Ουαχχάμπ"),
 ("Ιμπν Σαούντ", "Ibn Saud", "Ίμπν Σαούντ"),
 ("Μοσαντέκ", "Mossadegh", "Μοσαντέκ"),
 ("Αχμάντ αλ-Σαράα", "Ahmed al-Sharaa", "Άχμεντ ας Σαράα"),
 ("Χαφέζ αλ-Άσαντ", "Hafez al-Assad", "Χάφεζ αλ Άσαντ"),
 ("Χασάν Νασράλα", "Hassan Nasrallah", "Χασάν Νασραλλάχ"),
 ("Ρετζέπ Ταγίπ Ερντογάν", "Recep Tayyip Erdogan", "Ρετζέπ Ταγίπ Ερντογάν"),
]
OTHER = [  # (περιγραφή, τρέχουσα, διορθωμένη)
 ("π.Χ.", "Το 559 π.Χ. ο Κύρος ιδρύει την αυτοκρατορία.", "Το 559 προ Χριστού ο Κύρος ιδρύει την αυτοκρατορία."),
 ("μ.Χ.", "Το 651 μ.Χ. πέφτουν οι Σασσανίδες.", "Το 651 μετά Χριστόν πέφτουν οι Σασσανίδες."),
 ("ό,τι", "Κράτησαν ό,τι είχε απομείνει.", "Κράτησαν ότι είχε απομείνει."),
 ("%", "Πήρε το 40% των ψήφων.", "Πήρε το 40 τοις εκατό των ψήφων."),
]
async def tts(t):
    for k in range(6):
        try:
            b = bytearray()
            async for ch in edge_tts.Communicate(t, VOICE).stream():
                if ch["type"] == "audio": b += ch["data"]
            if b: return bytes(b)
        except Exception as e: print("ξανά", e)
        await asyncio.sleep(3 * 2 ** k)
    raise SystemExit("αποτυχία: " + t)
async def main():
    os.makedirs("dokimi", exist_ok=True); parts = []; cat = []
    for n, (a, b, c) in enumerate(NAMES, 1):
        s = f"Όνομα {n}. Πρώτη εκδοχή: Ο {a}. Δεύτερη εκδοχή: Ο {b}. Τρίτη εκδοχή: Ο {c}."
        parts.append(await tts(s)); cat.append(f"{n:2}. α) {a}   β) {b}   γ) {c}")
    for n, (d, x, y) in enumerate(OTHER, 1):
        s = f"Δοκιμή {d}. Όπως τώρα: {x} Διορθωμένο: {y}"
        parts.append(await tts(s)); cat.append(f"Δοκιμή {d}: τώρα «{x}» · διορθωμένο «{y}»")
    open("dokimi/dokimi_proforas.mp3", "wb").write(b"".join(parts))
    open("dokimi/katalogos.txt", "w", encoding="utf-8").write("\n".join(cat) + "\n")
    print("\n".join(cat))
asyncio.run(main())
