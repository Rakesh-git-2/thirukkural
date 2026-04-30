"""
Rebuild kurals.json from the clean vijayanandrp/Thirukkural-Tamil-Dataset source.
Run: python3 data/scripts/rebuild-kurals.py
"""

import json
import math
import urllib.request

SOURCE_URL = (
    "https://raw.githubusercontent.com/vijayanandrp/"
    "Thirukkural-Tamil-Dataset/master/data/thirukkural.json"
)

SECTION_MAP = {
    "Virtue": "aram",
    "Wealth": "porul",
    "Love":   "inbam",
}

def main():
    print("Fetching source data…")
    with urllib.request.urlopen(SOURCE_URL) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    source = raw["kural"]
    assert len(source) == 1330, f"Expected 1330 kurals, got {len(source)}"
    print(f"Fetched {len(source)} kurals.")

    kurals = []
    errors = []

    for k in source:
        num = k["Number"]
        chapter_id = math.ceil(num / 10)
        kural_number = ((num - 1) % 10) + 1
        section_key = k.get("paul_translation", "")
        section = SECTION_MAP.get(section_key)

        if section is None:
            errors.append(f"Kural {num}: unknown section '{section_key}'")
            section = "aram"

        tamil = f"{k['Line1']}\n{k['Line2']}"
        transliteration = f"{k['transliteration1']}\n{k['transliteration2']}"

        kurals.append({
            "id": num,
            "tamil": tamil,
            "transliteration": transliteration,
            "english": k.get("explanation", ""),
            "explanation": k.get("explanation", ""),
            "mv_explanation": k.get("mv", ""),
            "chapter_id": chapter_id,
            "section": section,
            "kural_number": kural_number,
            "keywords": [],
        })

    if errors:
        print("WARNINGS:")
        for e in errors:
            print(f"  {e}")

    # Spot-check a few known kurals
    checks = {
        1:    "அகர முதல எழுத்தெல்லாம் ஆதி",
        391:  "கற்க கசடற",  # accepts both கசடற / கசடறக் variants
        1330: None,  # just verify it exists
    }
    for kid, expected_start in checks.items():
        entry = next(x for x in kurals if x["id"] == kid)
        if expected_start:
            assert entry["tamil"].startswith(expected_start), (
                f"Kural {kid} Tamil mismatch: {entry['tamil'][:60]}"
            )
            print(f"  ✓ Kural {kid}: {entry['tamil'][:50]}…")
        else:
            print(f"  ✓ Kural {kid} present.")

    # Validate counts per section
    from collections import Counter
    counts = Counter(k["section"] for k in kurals)
    print(f"\nSection counts: {dict(counts)}")
    assert counts["aram"]   == 380, f"Expected 380 aram, got {counts['aram']}"
    assert counts["porul"]  == 700, f"Expected 700 porul, got {counts['porul']}"
    assert counts["inbam"]  == 250, f"Expected 250 inbam, got {counts['inbam']}"
    print("  ✓ Section counts correct (aram=380, porul=700, inbam=250)")

    out_path = "data/kurals.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(kurals, f, ensure_ascii=False, indent=2)

    print(f"\nWrote {len(kurals)} kurals to {out_path}")

if __name__ == "__main__":
    main()
