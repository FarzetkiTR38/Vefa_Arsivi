"""Elle giriş: kitap, albüm, PDF ve kurum yanıtından hazırlanan CSV. Kaynak künyesi zorunludur.

Sütunlar: anahtar, ad, soyad, rutbe, kurum, birlik, gorev_yeri, dogum_tarihi, dogum_yeri, memleket,
sehadet_tarihi, sehadet_yeri, defin_yeri, olay, sayfa. Zorunlu: anahtar, ad, kurum, sayfa.
"""

import csv
import io
import re
from pathlib import Path

from vefa_collector.ag import Istemci, Yanit
from vefa_collector.metin import tarih_oku, temizle
from vefa_collector.sozlesme import Kayit

_METIN = (
    "ad",
    "soyad",
    "rutbe",
    "kurum",
    "birlik",
    "gorev_yeri",
    "dogum_yeri",
    "memleket",
    "sehadet_yeri",
    "defin_yeri",
    "olay",
)
_TARIH = {"dogum_tarihi": "dogum", "sehadet_tarihi": "sehadet"}
_SUTUNLAR = {"anahtar", "sayfa", *_METIN, *_TARIH}
_ZORUNLU = ("anahtar", "ad", "kurum", "sayfa")


class CsvHatasi(Exception):
    """İleti satır numarası ve sütun adı içerir, hücre içeriği içermez."""


class ElleCsv:
    kok = "https://elle.invalid/"
    izinli_yollar = ()
    surum = "elle-1"
    zorunlu = frozenset({"ad", "kurum"})

    def __init__(self, kod: str, dosya: Path, kunye: str) -> None:
        if not re.fullmatch(r"elle_[a-z0-9_]{2,40}", kod):
            raise CsvHatasi("kaynak kodu elle_ ile başlamalı (küçük harf, rakam, _)")
        self.kunye = temizle(kunye)
        if len(self.kunye) < 10:
            raise CsvHatasi("künye zorunlu: yazar/kurum, eser adı, yıl")
        self.kod = kod
        self._dosya = dosya

    def topla(self, istemci: Istemci) -> list[Yanit]:
        return [Yanit("", 200, "text/csv", self._dosya.read_bytes())]

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        try:
            metin = yanit.govde.decode("utf-8-sig")
        except UnicodeDecodeError:
            raise CsvHatasi("dosya UTF-8 değil (Excel: CSV UTF-8 olarak kaydet)") from None
        ilk = metin.split("\n", 1)[0]
        okur = csv.DictReader(io.StringIO(metin), delimiter=";" if ilk.count(";") > ilk.count(",") else ",")
        sutunlar = [temizle(s) for s in okur.fieldnames or []]
        okur.fieldnames = sutunlar
        if fazla := set(sutunlar) - _SUTUNLAR:
            raise CsvHatasi(f"{len(fazla)} tanınmayan sütun; izinli: {', '.join(sorted(_SUTUNLAR))}")
        if eksik := [z for z in _ZORUNLU if z not in sutunlar]:
            raise CsvHatasi("eksik sütun: " + ", ".join(eksik))
        if len(set(sutunlar)) != len(sutunlar):
            raise CsvHatasi("aynı sütun iki kez")
        return [self._satir(i, s) for i, s in enumerate(okur, 2)]

    def _satir(self, no: int, satir: dict[str, str]) -> Kayit:
        if None in satir or None in satir.values():
            raise CsvHatasi(f"satır {no}: sütun sayısı tutmuyor")
        h = {a: temizle(d) for a, d in satir.items()}
        if bos := [z for z in _ZORUNLU if not h[z]]:
            raise CsvHatasi(f"satır {no}: boş zorunlu alan: {', '.join(bos)}")
        alanlar: dict[str, object] = {a: h[a] for a in _METIN if h.get(a)}
        alintilar = {a: f"s. {h['sayfa']}: {h[a]}" for a in (*_METIN, *_TARIH) if h.get(a)}
        for alan, tur in _TARIH.items():
            if not h.get(alan):
                continue
            tarih = tarih_oku(h[alan], tur)
            if tarih is None:
                raise CsvHatasi(f"satır {no}: {alan} okunamadı")
            alanlar[alan] = tarih
        return Kayit(h["anahtar"], alanlar, alintilar)
