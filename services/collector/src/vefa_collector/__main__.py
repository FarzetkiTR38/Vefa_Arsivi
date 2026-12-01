"""Kullanım: uv run python -m vefa_collector topla <kaynak|hepsi> [--prova]
          uv run python -m vefa_collector ekle <dosya.csv> --kaynak elle_x --kunye "Yazar, Eser, Yıl"

--prova: ağdan alır, ayrıştırır, denetler; veritabanına ve diske yazmaz.
Çıktı yalnız sayı ve hata türü içerir.
"""

import argparse
import sys
from pathlib import Path
from typing import cast

from vefa_collector.ag import Istemci, IzinYokError, KaynakHatasi
from vefa_collector.depo import Depo, veri_dizini
from vefa_collector.elle import CsvHatasi, ElleCsv
from vefa_collector.hat import YapiBozuldu, calistir, denetle, rapor_yaz
from vefa_collector.kaynaklar import ADAPTORLER
from vefa_collector.sozlesme import Adaptor


def _topla(adaptor: Adaptor, prova: bool) -> bool:
    try:
        with Istemci(adaptor.kok, adaptor.izinli_yollar) as istemci:
            if prova:
                kayitlar = [k for y in adaptor.topla(istemci) for k in adaptor.ayristir(y)]
                denetle(adaptor, kayitlar, 0)
                dolu = sorted({a for k in kayitlar for a in k.alanlar})
                ozet = " ".join(f"{a}:{sum(a in k.alanlar for k in kayitlar)}" for a in dolu)
                print(f"kaynak={adaptor.kod} prova kayit={len(kayitlar)} {ozet}")
                return True
            depo = Depo()
            try:
                print(rapor_yaz(calistir(adaptor, istemci, depo, veri_dizini())))
            finally:
                depo.kapat()
            return True
    except (IzinYokError, KaynakHatasi, YapiBozuldu) as e:
        print(f"kaynak={adaptor.kod} HATA {type(e).__name__}: {e}", file=sys.stderr)
        return False


def _ekle(dosya: Path, kaynak: str, kunye: str) -> int:
    try:
        adaptor = ElleCsv(kaynak, dosya, kunye)
        depo = Depo()
        try:
            # Ağ kullanılmaz; CSV hatası satır ve sütunu söyler.
            adaptor.ayristir(adaptor.topla(cast(Istemci, None))[0])
            print(rapor_yaz(calistir(adaptor, cast(Istemci, None), depo, veri_dizini())))
        finally:
            depo.kapat()
    except (CsvHatasi, YapiBozuldu, LookupError) as h:
        print(f"HATA {type(h).__name__}: {h}", file=sys.stderr)
        return 1
    return 0


def main() -> int:
    p = argparse.ArgumentParser(prog="vefa_collector")
    alt = p.add_subparsers(dest="komut", required=True)
    t = alt.add_parser("topla")
    t.add_argument("kaynak", choices=[*ADAPTORLER, "hepsi"])
    t.add_argument("--prova", action="store_true")
    e = alt.add_parser("ekle")
    e.add_argument("dosya", type=Path)
    e.add_argument("--kaynak", required=True)
    e.add_argument("--kunye", required=True)
    a = p.parse_args()
    if a.komut == "ekle":
        return _ekle(a.dosya, a.kaynak, a.kunye)
    secilen = list(ADAPTORLER.values()) if a.kaynak == "hepsi" else [ADAPTORLER[a.kaynak]]
    # Biri bozulsa da diğerleri çalışsın.
    sonuclar = [_topla(ad, a.prova) for ad in secilen]
    return 0 if all(sonuclar) else 1


if __name__ == "__main__":
    sys.exit(main())
