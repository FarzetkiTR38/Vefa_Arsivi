"""Testler gerçekten hata yakalıyor mu? Kodu tek tek bozar, testin kırılmasını bekler.

Kullanım: python scripts/mutasyon.py <mutasyonlar.json>
JSON: [{"dosya": "...", "eski": "...", "yeni": "...", "test": "komut"}, ...]
Bozmadan önce her test komutu yeşil olmalı; kırık tabanda sonuç anlamsızdır.
"""

import json
import subprocess
import sys
from pathlib import Path

KOK = Path(__file__).parents[1]


def yesil(komut: str) -> bool:
    return subprocess.run(komut, shell=True, cwd=KOK, capture_output=True).returncode == 0


def main() -> int:
    mutasyonlar = json.loads(Path(sys.argv[1]).read_text("utf-8"))
    for komut in sorted({m["test"] for m in mutasyonlar}):
        if not yesil(komut):
            print(f"TABAN KIRIK, sonuç geçersiz: {komut}")
            return 2
    kacan = 0
    for m in mutasyonlar:
        yol = KOK / m["dosya"]
        asil = yol.read_bytes()
        eski = m["eski"].encode()
        if asil.count(eski) < 1:
            print(f"BULUNAMADI {m['dosya']}: {m['eski'][:70]!r}")
            kacan += 1
            continue
        try:
            yol.write_bytes(asil.replace(eski, m["yeni"].encode(), 1))
            kacti = yesil(m["test"])
        finally:
            yol.write_bytes(asil)
        if kacti:
            print(f"KAÇTI {m['dosya']}: {m['eski'][:70]!r}")
            kacan += 1
    print(f"{len(mutasyonlar) - kacan}/{len(mutasyonlar)} yakalandı")
    return 1 if kacan else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
