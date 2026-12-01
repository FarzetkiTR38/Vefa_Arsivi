"""Kullanım:
  uv run python -m vefa_collector topla <kaynak|hepsi> [--prova]
  uv run python -m vefa_collector yeniden <kaynak>   (son ham belgeyi ağsız yeniden ayrıştırır)
  uv run python -m vefa_collector msb [--prova]      (yalnız kullanıcı; Claude içinden çalışmaz)
  uv run python -m vefa_collector ekle <dosya.csv> --kaynak elle_x --kunye "Yazar, Eser, Yıl"

--prova: alır, ayrıştırır, denetler; veritabanına ve diske yazmaz.
Çıktı yalnız sayı ve hata türü içerir.
"""

import argparse
import sys
from pathlib import Path
from typing import cast

from vefa_collector.ag import Istemci, IzinYokError, KaynakHatasi
from vefa_collector.depo import Depo, veri_dizini
from vefa_collector.elle import CsvHatasi, ElleCsv
from vefa_collector.hat import HamdanOku, YapiBozuldu, calistir, denetle, rapor_yaz
from vefa_collector.kaynaklar import ADAPTORLER
from vefa_collector.msb import Msb, MsbHatasi
from vefa_collector.sozlesme import Adaptor

AGSIZ = cast(Istemci, None)


def _yaz(adaptor: Adaptor, istemci: Istemci) -> None:
    depo = Depo()
    try:
        print(rapor_yaz(calistir(adaptor, istemci, depo, veri_dizini())))
    finally:
        depo.kapat()


def _prova(adaptor: Adaptor, istemci: Istemci) -> None:
    kayitlar = [k for y in adaptor.topla(istemci) for k in adaptor.ayristir(y)]
    denetle(adaptor, kayitlar, 0)
    dolu = sorted({a for k in kayitlar for a in k.alanlar})
    ozet = " ".join(f"{a}:{sum(a in k.alanlar for k in kayitlar)}" for a in dolu)
    print(f"kaynak={adaptor.kod} prova kayit={len(kayitlar)} {ozet}")


def _topla(adaptor: Adaptor, prova: bool) -> bool:
    try:
        with Istemci(adaptor.kok, adaptor.izinli_yollar) as istemci:
            (_prova if prova else _yaz)(adaptor, istemci)
        return True
    except (IzinYokError, KaynakHatasi, YapiBozuldu) as e:
        print(f"kaynak={adaptor.kod} HATA {type(e).__name__}: {e}", file=sys.stderr)
    except Exception as e:
        # Bilinmeyen hatanın iletisi kişi bilgisi taşıyabilir; yalnız türü yazılır.
        print(f"kaynak={adaptor.kod} HATA {type(e).__name__}", file=sys.stderr)
    return False


def _agsiz(adaptor: Adaptor, prova: bool) -> bool:
    try:
        # Önce dene: satır/kart sayısını söyleyen asıl hata kullanıcıya ulaşsın.
        for y in adaptor.topla(AGSIZ):
            adaptor.ayristir(y)
        (_prova if prova else _yaz)(adaptor, AGSIZ)
        return True
    except (CsvHatasi, MsbHatasi, YapiBozuldu, LookupError) as e:
        print(f"kaynak={adaptor.kod} HATA {type(e).__name__}: {e}", file=sys.stderr)
    except Exception as e:
        print(f"kaynak={adaptor.kod} HATA {type(e).__name__}", file=sys.stderr)
    return False


def main() -> int:
    p = argparse.ArgumentParser(prog="vefa_collector")
    alt = p.add_subparsers(dest="komut", required=True)
    t = alt.add_parser("topla")
    t.add_argument("kaynak", choices=[*ADAPTORLER, "hepsi"])
    t.add_argument("--prova", action="store_true")
    y = alt.add_parser("yeniden")
    y.add_argument("kaynak", choices=list(ADAPTORLER))
    b = alt.add_parser("msb")
    b.add_argument("--prova", action="store_true")
    e = alt.add_parser("ekle")
    e.add_argument("dosya", type=Path)
    e.add_argument("--kaynak", required=True)
    e.add_argument("--kunye", required=True)
    e.add_argument("--prova", action="store_true")
    a = p.parse_args()

    if a.komut == "yeniden":
        depo = Depo()
        try:
            return 0 if _agsiz(HamdanOku(ADAPTORLER[a.kaynak], depo, veri_dizini()), False) else 1
        finally:
            depo.kapat()
    if a.komut == "msb":
        return 0 if _agsiz(Msb(veri_dizini() / "gelen" / "msb"), a.prova) else 1
    if a.komut == "ekle":
        try:
            elle = ElleCsv(a.kaynak, a.dosya, a.kunye)
        except CsvHatasi as h:
            print(f"HATA {h}", file=sys.stderr)
            return 1
        return 0 if _agsiz(elle, a.prova) else 1
    secilen = list(ADAPTORLER.values()) if a.kaynak == "hepsi" else [ADAPTORLER[a.kaynak]]
    # Biri bozulsa da diğerleri çalışsın.
    sonuclar = [_topla(ad, a.prova) for ad in secilen]
    return 0 if all(sonuclar) else 1


if __name__ == "__main__":
    sys.exit(main())
